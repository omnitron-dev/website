---
sidebar_position: 6
id: "fr/titan/recipes/multi-tenant-saas"
slug: "/fr/docs/titan/recipes/multi-tenant-saas"
title: "SaaS multi-locataire"
description: "Base de données isolée par locataire (RLS), injection contextuelle par locataire, limites de débit par locataire."
locale: "fr"
canonicalId: "titan/recipes/multi-tenant-saas"
canonicalSha256: "e1566a15fcddf516"
---

# SaaS multi-locataire {#multi-tenant-saas}

Un backend SaaS dans lequel un seul processus dessert plusieurs locataires et **ne doit pas** laisser fuiter de données entre eux. Trois primitives structurantes rendent cela sûr et ergonomique :

1. **Sécurité au niveau des lignes dans la base de données.** Chaque requête est automatiquement restreinte au locataire courant.
2. **Injection contextuelle dans le conteneur DI.** Un même jeton de service peut résoudre différents fournisseurs par locataire sans que votre code en ait connaissance.
3. **Limites de débit par locataire.** Des paliers Free / Pro / Enterprise par locataire, et non par processus.

Cette recette prolonge la [pile de service d'API](./api-service.md) — lisez celle-ci en premier ; les différences présentées ici concernent les schémas d'isolation par locataire qui viennent s'y superposer.

## Vue d'ensemble {#shape}

- **Identité → locataire.** Le JWT transporte `tenantId` ; le middleware d'authentification le définit dans le contexte de la requête.
- **RLS sur chaque requête.** `@Policy`, `@Filter`, `@Allow`, `@Deny` sur les dépôts restreignent les résultats par `tenantId`.
- **Résolution par locataire.** Un jeton `STORAGE` se résout vers S3 pour les locataires Enterprise et vers le disque local pour l'offre gratuite — même code, backend différent.
- **Limites par palier.** La limite de débit de chaque locataire reflète son forfait.
- **Clés de cache par locataire.** Les clés de cache incluent le préfixe du locataire afin que les lectures ne traversent jamais les frontières entre locataires.

## Architecture {#architecture}

```mermaid
flowchart LR
  Req[Incoming request<br/>JWT with tenantId]
  Req --> Auth[titan-auth<br/>validate JWT]
  Auth --> Ctx[ContextManager<br/>set TENANT_ID]
  Ctx --> Strat[ResolutionStrategy<br/>per-tenant provider selection]
  Strat --> Service[Your @Service classes]
  Service --> RLS[titan-database<br/>RLS-enforced query]
  Service --> Cache[titan-cache<br/>key prefixed with tenantId]
  Service --> RL[titan-ratelimit<br/>tier from tenant plan]
  RLS --> PG[(PostgreSQL)]
  Cache -.L2.-> Redis[(Redis)]
  RL --> Redis
```

## Définir le contexte du locataire {#setting-the-tenant-context}

Étape personnalisée du middleware d'authentification qui, après vérification du JWT, inscrit `tenantId` dans le contexte de la requête :

```typescript
import { Injectable, Inject } from '@omnitron-dev/titan';
import { getContextManager, createContextKey }
  from '@omnitron-dev/titan/nexus';
import { JWTService, JWT_SERVICE_TOKEN } from '@omnitron-dev/titan-auth';

export const TENANT_ID = createContextKey<string>('tenant.id');
export const USER_TIER = createContextKey<string>('user.tier');

@Injectable()
class TenantContextMiddleware {
  constructor(
    @Inject(JWT_SERVICE_TOKEN) private readonly jwt: JWTService,
  ) {}

  async handle(request: { headers: Record<string, string> }, next: () => Promise<unknown>) {
    const token = request.headers['authorization']?.replace(/^Bearer /, '');
    const ctxMgr = getContextManager();
    const scoped = ctxMgr.createScopedContext();
    if (token) {
      // IJWTPayload uses snake_case `tenant_id`; `tier` is a custom claim.
      const claims = await this.jwt.verify(token);
      // Always populate a per-request scoped context (never mutate globalContext).
      scoped.set(TENANT_ID, claims.tenant_id as string);
      scoped.set(USER_TIER, claims.tier as string);
    }
    return ctxMgr.runWithContext(scoped, () => next());
  }
}
```

Branchez-le en tant que middleware Netron (ou dans votre adaptateur de transport), afin qu'il s'exécute avant chaque méthode `@Service`.

## DI par locataire — fournisseurs contextuels {#per-tenant-di--contextual-providers}

L'objectif : un unique jeton `STORAGE` se résout vers S3 pour les locataires Enterprise et vers le disque local pour l'offre gratuite — même code de service, backend différent, sans aucune instruction `if` qui fuite dans la logique métier.

Enregistrez `STORAGE` dans Nexus en tant que **fournisseur fabrique `Scope.Request`** qui lit `USER_TIER` depuis le contexte actif (un `Scope.Singleton` mettrait en cache le backend du premier locataire pour tout le monde) :

```typescript
import { createToken, getContextManager, Scope }
  from '@omnitron-dev/titan/nexus';

const STORAGE = createToken<IStorage>('Storage');

const storageProvider = {
  provide: STORAGE,
  scope:   Scope.Request,
  useFactory: () => {
    const tier = getContextManager().getCurrentContext().get(USER_TIER);
    return tier === 'enterprise' ? new S3Storage() : new LocalDiskStorage();
  },
};
```

> **`createContextAwareProvider` vs fournisseurs `Container` de Nexus :**
> `createContextAwareProvider` (issu de `@omnitron-dev/titan/nexus`) construit un
> objet `ContextAwareProvider` (`{ provide(context), canProvide?(context) }`)
> destiné à `ContextManager.selectProvider(...)` et aux classes `ResolutionStrategy`
> (`TenantStrategy`, etc.), plutôt que d'être passé directement comme définition
> de fournisseur à `Container`. Lorsque vous utilisez `createContextAwareProvider` avec
> `ContextManager.createResolutionContext()`, lisez `USER_TIER` via
> `getContextManager().getCurrentContext().get(USER_TIER)` (et non via une clé
> non typée `'tenant'`) depuis le contexte actif. Consultez
> [DI / Injection contextuelle](../di/contextual-injection.md) pour le modèle complet
> des fournisseurs contextuels, `@InjectContext` et l'écriture d'une
> `ResolutionStrategy` personnalisée.

## RLS sur chaque dépôt {#rls-on-every-repository}

```typescript
import { BaseRepository, Repository, Policy, Filter, BypassRLS }
  from '@omnitron-dev/titan-database';
import { rlsContext } from '@kysera/rls';

@Repository<Order>({ table: 'orders' })
@Policy({ skipFor: ['admin', 'service_role'] })       // these roles bypass RLS
// BaseRepository is an alias of @kysera/repository's ContextAwareRepository,
// which takes two parameters: the DB schema and the table name. The row type
// comes from Database['orders'] — there is no third parameter.
class OrdersRepository extends BaseRepository<Database, 'orders'> {
  // Filter: auto-adds a WHERE clause to reads. The context is the
  // @kysera/rls auth context (ctx.auth), NOT the DI ContextManager.
  @Filter({ operations: ['select', 'update', 'delete'] })
  tenantFilter(ctx: { auth: { tenantId: string } }) {
    return { tenant_id: ctx.auth.tenantId };
  }

  @BypassRLS()
  async adminListAllAcrossTenants() {
    // Reserved for admin / system flows
    return this.findAll();
  }
}
```

Le contexte RLS est établi avec `rlsContext.runAsync(...)` (issu de
`@kysera/rls`) autour de la requête — branchez-le depuis votre middleware d'authentification afin que
chaque requête s'exécute dans le contexte de son locataire :

```typescript
import { rlsContext } from '@kysera/rls';

return rlsContext.runAsync(
  { auth: { userId, tenantId, roles, isSystem: false }, timestamp: new Date() },
  async () => this.ordersRepo.findAll(),   // automatically filtered by tenant_id
);
```

Chaque requête standard passant par `OrdersRepository` est alors restreinte au
locataire présent dans le contexte RLS actif. `@BypassRLS` est la porte de sortie
explicite pour les opérations inter-locataires — chaque utilisation doit faire
l'objet d'un audit.

> L'application du RLS nécessite que le plugin Kysera `rlsPlugin` soit actif sur la
> connexion (ajoutez-le à `kysera.plugins`). Les décorateurs `@Policy`/`@Filter`/
> `@Allow`/`@Deny` déclarent les règles ; le plugin les applique.

## Clés de cache par locataire {#tenant-scoped-cache-keys}

Les fonctions de rappel `keyGenerator`/`tags` de `@Cacheable` reçoivent les **arguments
de la méthode** (`(...args)`), et non un contexte ambiant. Le `tenantId` qui
préfixe la clé doit donc être accessible depuis ces arguments — le contrat le plus simple
consiste à le passer explicitement :

```typescript
import { Inject, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/netron';
import {
  Cacheable,
  CacheInvalidate,
  CACHE_SERVICE_TOKEN,
  type ICacheService,
} from '@omnitron-dev/titan-cache';

@Service('users@1.0.0')
class UsersService {
  constructor(
    private readonly repo: UsersRepository,
    // @Cacheable and @CacheInvalidate read the cache off `this.cacheService`
    @Inject(CACHE_SERVICE_TOKEN) private readonly cacheService: ICacheService,
  ) {}

  @Public()
  @Cacheable({
    cacheName:    'users',
    keyGenerator: (tenantId: string, id: string) => `${tenantId}:u:${id}`,
    ttl:          60,
    tags:         (tenantId: string, id: string) => [`tenant:${tenantId}:user:${id}`],
  })
  async findById(tenantId: string, id: string) {
    return this.repo.find(id);            // RLS applies inside the repo
  }

  @CacheInvalidate({
    cacheName: 'users',
    tags:      (tenantId: string, input: { id: string }) => [`tenant:${tenantId}:user:${input.id}`],
  })
  async update(tenantId: string, input: { id: string; patch: Partial<User> }) {
    return this.repo.update(input.id, input.patch);
  }
}
```

Les clés de cache sont préfixées par `tenantId` ; une entrée en cache pour le locataire A
**ne peut pas** être renvoyée au locataire B. (Si vous préférez dériver le
locataire depuis le contexte de requête plutôt que d'un paramètre, lisez-le depuis
le `ContextManager` de Nexus dans le corps de la méthode et construisez la clé
avec `keyPrefix` + un gestionnaire de cache par appel plutôt que `keyGenerator`.)

## Limites de débit par palier de locataire {#tenant-tier-rate-limits}

```typescript
TitanRateLimitModule.forRoot({
  storageType: 'redis',
  strategy:    'sliding-window',
  defaultTier: { name: 'free', limit: 100, windowMs: 60_000 },
  tiers: {                                          // each tier needs a `name`
    free:       { name: 'free',       limit: 100,     windowMs: 60_000 },
    pro:        { name: 'pro',        limit: 1_000,   windowMs: 60_000 },
    enterprise: { name: 'enterprise', limit: 100_000, windowMs: 60_000 },
  },
})
```

Dans votre service, `@RateLimit` accepte uniquement un objet d'options ; `keyGenerator`
reçoit les arguments de la méthode (et non un contexte), et `tier` est une chaîne
de nom de palier. Passez le locataire (et son palier résolu) en arguments :

```typescript
@Public()
@RateLimit({
  tier:         'pro',                              // tier name from this tenant's plan
  keyGenerator: (tenantId: string) => `tenant:${tenantId}`,
})
async create(tenantId: string, input: CreateInput) { /* … */ }
```

> `@RateLimit` vérifie d'abord `this.__rateLimitService__` et se rabat sur le
> `RateLimitService` ambiant publié par `TitanRateLimitModule` (injecter
> `@Inject(RATE_LIMIT_SERVICE_TOKEN) private readonly __rateLimitService__`
> rend la dépendance explicite et est requis lors d'une exécution en dehors de
> `TitanRateLimitModule`).

## Notes de câblage inter-modules {#cross-module-wiring-notes}

| Sujet | Détail de câblage |
| -------------------------------- | --------------------------------------------------------------------------------------------------- |
| Propagation du contexte | Deux contextes distincts : le `ContextManager` de Nexus (défini dans le middleware) alimente `ResolutionStrategy` + la DI par locataire ; le contexte d'authentification `@kysera/rls` (défini via `rlsContext.runAsync`) alimente les règles RLS `@Filter`/`@Allow`. Les clés de cache et de limite de débit proviennent des arguments de méthode |
| Contournement RLS | `@BypassRLS` est structurel — chaque cas d'usage nécessite une justification écrite ; associez-le à un journal d'audit |
| Préfixe de clé de cache | Intégrez toujours le locataire dans le `keyGenerator` (depuis un argument de méthode) — n'utilisez jamais un identifiant brut comme clé |
| Base de données par locataire (avancé) | Pour une isolation physique, enregistrez plusieurs connexions nommées (`TitanDatabaseModule.forRoot({ connections: { tenantA, tenantB }})`) et laissez le fournisseur contextuel sélectionner la bonne |
| Clé de limite de débit | Une clé propre au locataire empêche qu'un locataire épuise le quota d'un autre |
| Revendications JWT | `tenantId` et `tier` doivent être des revendications signées dans le JWT — elles ne peuvent pas être fournies par le client |
| Pureté de la stratégie | Les méthodes `applies`/`select` d'une `ResolutionStrategy` (ainsi que `provide` d'un fournisseur) doivent être des fonctions pures du contexte — les effets de bord les rendent impossibles à tester et dépendantes de l'ordre d'exécution |

## Liste de vérification pour la production {#production-checklist}

- [ ] **Le JWT transporte `tenantId` et `tier` en tant que revendications signées** (non fournies via des en-têtes)
- [ ] **Chaque dépôt dispose d'un `@Filter` pour la portée du locataire** OU d'un `@BypassRLS` justifié
- [ ] **Chaque clé de cache inclut le préfixe du locataire** — aucune exception
- [ ] **Les clés de limite de débit incluent le préfixe du locataire** — même règle
- [ ] **`STORAGE` (ou tout autre fournisseur dépendant du locataire) est résolu par requête** (portée par requête) — un `Singleton` mettrait en cache l'instance du premier locataire pour tout le monde
- [ ] **Les requêtes inter-locataires (flux d'administration) sont auditées** — chaque appel à `@BypassRLS` est journalisé
- [ ] **Les clés de contexte `TENANT_ID` et `USER_TIER` sont définies en un seul endroit** et importées partout — des fautes de frappe dans les clés rompent silencieusement l'isolation
- [ ] **Les tests d'intégration couvrent les tentatives inter-locataires** — vérifiez que les tentatives de fuite obtiennent des résultats vides, et non un accès

## Anti-patrons spécifiques au multi-locataire {#anti-patterns-specific-to-multi-tenant}

- **Mettre en cache sans préfixe de locataire.** Une entrée en cache pour le locataire A
  renvoyée au locataire B. Facile à manquer lors d'une revue de code ; détectez-le avec une règle de lint
  qui exige `keyGenerator` sur `@Cacheable`.
- **Fournisseurs contextuels `Singleton`.** L'instance du premier locataire reste
  en cache indéfiniment. Utilisez toujours `Scope.Request`.
- **Connexions de base de données par locataire sans limites de pool.** Un pod
  avec 100 locataires × un pool max de 20 = 2 000 connexions ; Postgres
  rejette au-delà de quelques centaines.
- **`@BypassRLS` sans piste d'audit.** Utilisez un décorateur d'audit par méthode
  qui journalise chaque appel de contournement.
- **`tenantId` issu d'un en-tête.** Facilement falsifiable. Dérivez-le toujours depuis
  des revendications JWT signées.

## Voir aussi {#see-also}

- [Pile de service d'API](./api-service.md) — la base que cette recette prolonge
- [DI / Injection contextuelle](../di/contextual-injection.md) — le schéma sous-jacent
- [RLS `titan-database`](../modules/database.mdx#row-level-security) — `@Policy`, `@Filter`, `@Allow`, `@Deny`, `@BypassRLS`
- [`titan-cache`](../modules/cache.mdx) — `keyGenerator` pour les clés par locataire
- [`titan-ratelimit`](../modules/ratelimit.mdx) — forfaits par paliers
