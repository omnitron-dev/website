---
sidebar_position: 6
id: "fr/titan/recipes/multi-tenant-saas"
slug: "/fr/docs/titan/recipes/multi-tenant-saas"
title: "SaaS multi-locataire"
description: "Base de données isolée par locataire (RLS), injection contextuelle par locataire, limites de débit par locataire."
locale: "fr"
canonicalId: "titan/recipes/multi-tenant-saas"
canonicalSha256: "6045c30932867097"
---

# SaaS multi-locataire {#multi-tenant-saas}

Un backend SaaS où un seul processus sert de nombreux locataires et **ne doit pas** laisser fuiter de données entre eux. Trois primitives structurantes rendent cela sûr et ergonomique :

1. **Sécurité au niveau des lignes (RLS) sur la base de données.** Chaque requête est automatiquement restreinte au locataire courant.
2. **Injection contextuelle dans le conteneur d'injection de dépendances (DI).** Un même jeton de service peut résoudre différents fournisseurs selon le locataire sans que votre code n'ait à le savoir.
3. **Limites de débit par locataire.** Des paliers gratuit / pro / entreprise par locataire, et non par processus.

Cette recette étend [la pile de service API](./api-service.md) — lisez-la d'abord ; les différences présentées ici concernent les modèles d'isolation des locataires ajoutés par-dessus.

## Vue d'ensemble {#shape}

- **Identité → locataire.** Le JWT transporte `tenantId` ; le middleware d'authentification le définit sur le contexte de requête.
- **RLS sur chaque requête.** `@Policy`, `@Filter`, `@Allow`, `@Deny` sur les dépôts restreignent les résultats par `tenantId`.
- **Résolution par locataire.** Un jeton `STORAGE` se résout vers S3 pour les locataires entreprise et vers le disque local pour le palier gratuit — même code, backend différent.
- **Limites par palier.** La limite de débit de chaque locataire reflète son forfait.
- **Clés de cache par locataire.** Les clés de cache incluent le préfixe du locataire afin que les lectures ne se croisent jamais entre locataires.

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

Étape personnalisée du middleware d'authentification qui, après vérification du JWT, inscrit `tenantId` dans le contexte de requête :

```typescript
import { Injectable, Inject } from '@omnitron-dev/titan';
import { ContextManager, createContextKey }
  from '@omnitron-dev/titan/nexus';
import { JWTService, JWT_SERVICE_TOKEN } from '@omnitron-dev/titan-auth';

export const TENANT_ID = createContextKey<string>('tenant.id');
export const USER_TIER = createContextKey<string>('user.tier');

@Injectable()
class TenantContextMiddleware {
  constructor(
    @Inject(JWT_SERVICE_TOKEN) private readonly jwt:     JWTService,
    private readonly context:                            ContextManager,
  ) {}

  async handle(request: { headers: Record<string, string> }, next: () => Promise<unknown>) {
    const token = request.headers['authorization']?.replace(/^Bearer /, '');
    if (token) {
      // IJWTPayload uses snake_case `tenant_id`; `tier` is a custom claim.
      const claims = await this.jwt.verify(token);
      // `set` lives on the ContextProvider, not on the manager: the manager
      // selects and scopes providers, the provider holds the values.
      const ctx = this.context.getCurrentContext();
      ctx.set(TENANT_ID, claims.tenant_id as string);
      ctx.set(USER_TIER, claims.tier as string);
    }
    return next();
  }
}
```

Branchez-la en tant que middleware Netron (ou dans votre adaptateur de transport), afin qu'elle s'exécute avant chaque méthode `@Service`.

## DI par locataire — fournisseurs contextuels {#per-tenant-di--contextual-providers}

L'objectif : un seul jeton `STORAGE` se résout vers S3 pour les locataires entreprise et vers le disque local pour le palier gratuit — même code de service, backend différent, aucune instruction `if` ne fuitant dans la logique métier.

`createContextAwareProvider` est un assistant d'identité autour de l'interface `ContextAwareProvider` — un objet unique doté d'une méthode `provide(context)` et d'une garde optionnelle `canProvide(context)` (`createContextAwareProvider` dans `packages/titan/src/nexus/context.ts`). Il n'y a **ni** tableau `strategies` **ni** clé `factory` ; le branchement réside dans `provide`, et le locataire est lu depuis le champ `metadata` du contexte de résolution :

```typescript
import { createContextAwareProvider, createToken }
  from '@omnitron-dev/titan/nexus';

const STORAGE = createToken<IStorage>('Storage');

const storageProvider = createContextAwareProvider<IStorage>({
  // `context` is the active ResolutionContext; read tenant from its metadata.
  provide(context) {
    const tenant = context.metadata?.['tenant'] as { id: string; tier: string } | undefined;
    return tenant?.tier === 'enterprise' ? new S3Storage() : new LocalDiskStorage();
  },
});
```

Le locataire arrive dans `context.metadata` parce que `ContextManager.createResolutionContext` fusionne le `ContextProvider` actif dans `metadata` (ainsi, le `TENANT_ID` défini par votre middleware, ainsi que la clé intégrée `ContextKeys.Tenant`, y sont visibles). Les classes intégrées `ResolutionStrategy` (`TenantStrategy`, etc.) constituent un mécanisme **distinct** — `ContextManager.selectProvider()` les utilise pour choisir parmi *plusieurs* fournisseurs enregistrés ; elles ne sont pas passées à `createContextAwareProvider`.

Résolvez `storageProvider` avec **`Scope.Request`** afin que le rappel `provide` s'exécute à nouveau à chaque requête (un `Singleton` mettrait en cache le backend du premier locataire pour tout le monde). Consultez [DI / Injection contextuelle](../di/contextual-injection.md) pour le modèle complet de fournisseur contextuel, `@InjectContext` et l'écriture d'une `ResolutionStrategy` personnalisée.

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

Le contexte RLS est établi avec `rlsContext.runAsync(...)` (provenant de `@kysera/rls`) autour de la requête — branchez-le depuis votre middleware d'authentification afin que chaque requête s'exécute dans le contexte de son locataire :

```typescript
import { rlsContext } from '@kysera/rls';

return rlsContext.runAsync(
  { auth: { userId, tenantId, roles, isSystem: false }, timestamp: new Date() },
  async () => this.ordersRepo.findAll(),   // automatically filtered by tenant_id
);
```

Chaque requête standard passant par `OrdersRepository` est alors restreinte au locataire présent dans le contexte RLS actif. `@BypassRLS` est la porte de sortie explicite pour les opérations inter-locataires — chaque utilisation doit être auditée.

> L'application de la RLS nécessite que le plugin Kysera `rlsPlugin` soit actif sur la connexion (ajoutez-le à `kysera.plugins`). Les décorateurs `@Policy`/`@Filter`/`@Allow`/`@Deny` déclarent les règles ; le plugin les applique.

## Clés de cache par locataire {#tenant-scoped-cache-keys}

Les rappels `keyGenerator`/`tags` de `@Cacheable` reçoivent les **arguments de la méthode** (`(...args)`), et non un contexte ambiant. Le `tenantId` servant de préfixe à la clé doit donc être accessible depuis les arguments — le contrat le plus simple consiste à le passer explicitement :

```typescript
import { Cacheable, CacheInvalidate } from '@omnitron-dev/titan-cache';

@Service('users@1.0.0')
class UsersService {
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

Les clés de cache sont préfixées par `tenantId` ; une entrée en cache pour le locataire A **ne peut pas** être renvoyée au locataire B. (Si vous préférez déduire le locataire du contexte de requête plutôt que d'un paramètre, lisez-le depuis le `ContextManager` nexus à l'intérieur du corps de la méthode et construisez la clé avec `keyPrefix` + un gestionnaire de cache par appel plutôt qu'avec `keyGenerator`.)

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

Dans votre service, `@RateLimit` accepte uniquement un objet d'options ; `keyGenerator` reçoit les arguments de la méthode (et non un contexte), et `tier` est une chaîne correspondant au nom du palier. Passez le locataire (et son palier résolu) en arguments :

```typescript
@Public()
@RateLimit({
  tier:         'pro',                              // tier name from this tenant's plan
  keyGenerator: (tenantId: string) => `tenant:${tenantId}`,
})
async create(tenantId: string, input: CreateInput) { /* … */ }
```

> Le décorateur nécessite également que le limiteur soit injecté en tant que `__rateLimitService__` (`@Inject(RATE_LIMIT_SERVICE_TOKEN)`) — voir la pile de service API — sinon il autorise silencieusement chaque requête.

## Notes de câblage inter-modules {#cross-module-wiring-notes}

| Sujet                            | Détail de câblage                                                                                       |
| -------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Propagation du contexte          | Deux contextes distincts : le `ContextManager` nexus (défini dans le middleware) alimente `ResolutionStrategy` + la DI par locataire ; le contexte d'authentification `@kysera/rls` (défini via `rlsContext.runAsync`) alimente les règles RLS `@Filter`/`@Allow`. Les clés de cache et de limitation de débit proviennent des arguments de méthode |
| Contournement RLS                | `@BypassRLS` est structurel — chaque cas d'utilisation requiert une justification écrite ; associez-le à un journal d'audit |
| Préfixe de clé de cache          | Intégrez toujours le locataire dans `keyGenerator` (à partir d'un argument de méthode) — n'indexez jamais sur un identifiant brut |
| Base de données par locataire (avancé) | Pour une isolation physique, enregistrez plusieurs connexions nommées (`TitanDatabaseModule.forRoot({ connections: { tenantA, tenantB }})`) + un fournisseur contextuel choisit la bonne |
| Clé de limitation de débit       | Une clé propre au locataire empêche un locataire d'épuiser le quota d'un autre                          |
| Revendications JWT               | `tenantId` et `tier` doivent être des revendications signées dans le JWT — elles ne peuvent pas être fournies par le client |
| Pureté des stratégies            | Les méthodes `applies`/`select` d'une `ResolutionStrategy` (et `provide` d'un fournisseur) doivent être des fonctions pures du contexte — les effets de bord les rendent intestables et dépendantes de l'ordre |

## Liste de contrôle pour la production {#production-checklist}

- [ ] **Le JWT transporte `tenantId` et `tier` en tant que revendications signées** (non fournies par en-tête)
- [ ] **Chaque dépôt dispose de `@Filter` pour la portée du locataire** OU d'un `@BypassRLS` justifié
- [ ] **Chaque clé de cache inclut le préfixe du locataire** — aucune exception
- [ ] **Les clés de limitation de débit incluent le préfixe du locataire** — même règle
- [ ] **`STORAGE` (ou d'autres fournisseurs conditionnels au locataire) est résolu par requête** (portée par requête) — un `Singleton` mettrait en cache l'instance du premier locataire pour tout le monde
- [ ] **Les requêtes inter-locataires (flux d'administration) sont auditées** — chaque appel `@BypassRLS` est journalisé
- [ ] **Les clés de contexte `TENANT_ID` et `USER_TIER` sont définies à un seul endroit** et importées partout — des fautes de frappe dans les clés rompent silencieusement l'isolation
- [ ] **Les tests d'intégration couvrent les tentatives d'accès inter-locataires** — vérifiez que les tentatives de fuite obtiennent des résultats vides, et non un accès

## Anti-modèles spécifiques au multi-locataire {#anti-patterns-specific-to-multi-tenant}

- **Mettre en cache sans préfixe de locataire.** Une entrée de cache du locataire A est renvoyée au locataire B. Facile à manquer en revue de code ; détectez-le avec une règle de lint exigeant `keyGenerator` sur `@Cacheable`.
- **Fournisseurs contextuels en `Singleton`.** L'instance du premier locataire est mise en cache indéfiniment. Utilisez toujours `Scope.Request`.
- **Connexions de base de données par locataire sans limites de pool.** Un pod avec 100 locataires × un pool max de 20 = 2 000 connexions ; Postgres rejette au-delà de quelques centaines.
- **`@BypassRLS` sans piste d'audit.** Utilisez un décorateur d'audit par méthode qui journalise chaque appel de contournement.
- **`tenantId` issu d'un en-tête.** Facilement falsifiable. Déduisez-le toujours de revendications JWT signées.

## Voir aussi {#see-also}

- [La pile de service API](./api-service.md) — la base étendue par cette recette
- [DI / Injection contextuelle](../di/contextual-injection.md) — le modèle sous-jacent
- [`titan-database` RLS](../modules/database.mdx#row-level-security) — `@Policy`, `@Filter`, `@Allow`, `@Deny`, `@BypassRLS`
- [`titan-cache`](../modules/cache.mdx) — `keyGenerator` pour les clés par locataire
- [`titan-ratelimit`](../modules/ratelimit.mdx) — forfaits par paliers
