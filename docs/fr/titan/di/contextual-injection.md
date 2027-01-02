---
sidebar_position: 6
id: "fr/titan/di/contextual-injection"
slug: "/fr/docs/titan/di/contextual-injection"
title: "Injection contextuelle"
description: "Résolvez différents fournisseurs en fonction du contexte d'exécution — utilisateur actuel, environnement, indicateurs de fonctionnalité, locataire."
locale: "fr"
canonicalId: "titan/di/contextual-injection"
canonicalSha256: "2d69dc0e20e33250"
---

# Injection contextuelle {#contextual-injection}

L'injection contextuelle permet à un même jeton de se résoudre vers **différents
fournisseurs** selon le contexte d'exécution — l'utilisateur actuel, le
locataire actif, l'environnement ou un indicateur de fonctionnalité. Même
dépendance, implémentation différente, choisie par requête ou par portée.

L'ensemble du sous-système réside dans
[`packages/titan/src/nexus/context.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.51/packages/titan/src/nexus/context.ts).
Il comporte quatre composants principaux :

- **`ContextProvider`** — un conteneur clé/valeur de valeurs de contexte
  (`get`/`set`/`has`/…), avec héritage chaîné par parent.
- **`ContextManager`** — détient le `ContextProvider` actif
  (isolé par flux asynchrone via `AsyncLocalStorage`) et le registre
  des stratégies de résolution.
- **`ResolutionStrategy`** — `{ name, applies(token, ctx), select(providers, ctx) }` ;
  à partir d'un tableau de fournisseurs candidats et d'un `ResolutionContext`,
  elle en sélectionne un.
- **`ContextAwareProvider`** — `{ provide(ctx), canProvide?(ctx) }` ;
  un fournisseur dont la valeur est calculée à partir du contexte de résolution.

```typescript
import {
  ContextKeys,
  InjectContext,
  TenantStrategy,
  ContextManager,
  createContextKey,
  getContextManager,
  RoleBasedStrategy,
  EnvironmentStrategy,
  FeatureFlagStrategy,
  DefaultContextProvider,
  createContextAwareProvider,
  type ContextKey,
  type ContextProvider,
  type ResolutionStrategy,
  type ContextAwareProvider,
} from '@omnitron-dev/titan/nexus';
```

## Quand l'utiliser {#when-you-need-it}

Trois scénarios qui se résument tous à « cette dépendance dépend de qui
la demande » :

1. **Multi-locataire.** Le locataire A utilise un backend de stockage
   différent de celui du locataire B.
2. **Indicateurs de fonctionnalité.** Les nouveaux utilisateurs reçoivent le nouveau
   processeur de paiement ; les anciens utilisateurs conservent l'ancien.
3. **Comportement par rôle.** Les administrateurs voient des requêtes avec audit ;
   les utilisateurs standard voient des requêtes simples.

Sans injection contextuelle, vous écririez
`if (tenant === 'X') { useA() } else { useB() }` dans chaque consommateur.
L'injection contextuelle déplace la décision dans le conteneur.

## Comment la résolution propage le contexte {#how-resolution-threads-context}

```mermaid
flowchart TD
  Req[Incoming request]
  Set["Middleware: ctx.set(KEY, value)<br/>on the current ContextProvider"]
  Run["runWithContext(ctx, handler)<br/>(AsyncLocalStorage frame)"]
  RC["createResolutionContext(container, scope)<br/>→ folds context values into metadata"]
  Sel["selectProvider(token, providers, rc)<br/>→ runs strategies in order"]
  Resolved[Chosen provider]
  Req --> Set --> Run --> RC --> Sel --> Resolved
```

Deux faits concernant ce flux méritent d'être établis d'emblée :

1. **Les valeurs de contexte résident sur un `ContextProvider`, et non sur le
   `ContextManager`.** `ContextManager.getCurrentContext()` renvoie le
   `ContextProvider` actif, et `get`/`set`/`has`/`delete`/`clear`/
   `keys`/`toObject`/`createChild` sont toutes des méthodes de *cet* objet
   (l'interface `ContextProvider` dans `nexus/context.ts`).
2. **La sélection de stratégie est un appel explicite.** Une stratégie ne s'exécute
   jamais « automatiquement » lors d'un simple `container.resolve(token)`. Le code qui
   dispose de plusieurs fournisseurs candidats pour un jeton appelle
   `ContextManager.selectProvider(token, providers, resolutionContext)`,
   qui parcourt les stratégies enregistrées et renvoie un fournisseur
   (`ContextManager.selectProvider`). Le champ `ResolutionContext.metadata` qu'elle lit est
   construit par `createResolutionContext`, qui aplatit le
   `ContextProvider` actuel en un objet simple via `toObject()`
   (`createResolutionContext`).

Les quatre briques de base :

- **`ContextProvider`** — le conteneur clé/valeur par flux.
- **`ContextKey<T>`** — clé typée pour un élément de contexte.
- **`ResolutionStrategy`** — associe `(candidate providers, context) →
  one provider`.
- **`ContextAwareProvider`** — un fournisseur dont la valeur est calculée à partir
  du contexte de résolution.

## Stratégies intégrées {#built-in-strategies}

| Stratégie               | Ce qu'elle lit                     |
| ----------------------- | ---------------------------------- |
| `TenantStrategy`        | Identifiant du locataire depuis le contexte |
| `RoleBasedStrategy`     | Rôle de l'utilisateur actuel       |
| `EnvironmentStrategy`   | `context.metadata['environment']` (défini via `ContextKeys.Environment` — ne lit pas `process.env.NODE_ENV` automatiquement) |
| `FeatureFlagStrategy`   | Requête d'indicateur de fonctionnalité |

Elles se composent avec le `ContextManager` pour piloter la résolution.

## Définir une clé de contexte {#defining-a-context-key}

```typescript
import { createContextKey } from '@omnitron-dev/titan/nexus';

const TENANT_ID = createContextKey<string>('tenant.id');
const USER_ROLE = createContextKey<string>('user.role');
```

`ContextKeys` est un registre de clés prédéfinies utilisées par le framework
(consultez le code source pour la liste canonique).

## Définir le contexte par requête {#setting-context-per-request}

Le `ContextManager` détient le registre des stratégies et le contexte
actif. Les accesseurs clé/valeur —
`get`/`set`/`has`/`delete`/`clear`/`keys`/`toObject`/`createChild` —
résident sur le **`ContextProvider`** renvoyé par `getCurrentContext()`,
de sorte que le middleware de requête passe par le gestionnaire pour définir les valeurs :

`ContextManager` n'est pas enregistré automatiquement comme fournisseur du conteneur ;
vous devez soit enregistrer une instance explicitement, soit appeler `getContextManager()` depuis
`@omnitron-dev/titan/nexus`.

```typescript
import { ContextManager, ContextKeys } from '@omnitron-dev/titan/nexus';

@Injectable()
class TenantMiddleware {
  constructor(private readonly contextManager: ContextManager) {}

  async handle(ctx: any, next: () => Promise<any>) {
    const tenantId = ctx.headers.get('x-tenant-id');
    // Set on the active ContextProvider, not on the manager itself.
    this.contextManager.getCurrentContext().set(ContextKeys.Tenant, {
      id: tenantId,
      name: tenantId,
    });
    return next();
  }
}
```

Pour lier un contexte à un flux asynchrone — afin que les requêtes concurrentes
ne voient pas les valeurs les unes des autres — enveloppez le gestionnaire de requête dans
`runWithContext`. Le `ContextProvider` actif est stocké dans un
cadre `AsyncLocalStorage`, de sorte que chaque appel à `getCurrentContext()` à l'intérieur
du callback (y compris entre des `await`) voit le même fournisseur
(`ContextManager.runWithContext`) :

```typescript
const requestContext = contextManager.createScopedContext();
requestContext.set(ContextKeys.Tenant, { id: 'acme', name: 'Acme' });

await contextManager.runWithContext(requestContext, async () => {
  // Everything here resolves against the `acme` tenant context.
  await handleRequest();
});
```

> Le `Container` Nexus possède son propre `ContextManager` et un
> `ContextProvider` racine. `container.getContext()` renvoie ce fournisseur et
> `container.withContext(fn)` exécute `fn` à l'intérieur du cadre de contexte
> du conteneur (`Container.getContext` / `Container.withContext`) — pratique lorsque vous câblez
> le contexte en dehors d'une couche HTTP.

## De bout en bout : sélection de fournisseur guidée par le contexte {#end-to-end-context-driven-provider-selection}

Voici la boucle complète, qui reflète le test d'intégration dans
`test/nexus/context/context.spec.ts`. Nous alimentons un contexte de portée
requête, exécutons un gestionnaire à l'intérieur, construisons un `ResolutionContext` et laissons
les stratégies choisir le bon fournisseur parmi un tableau de candidats :

```typescript
import {
  ContextManager,
  ContextKeys,
  Scope,
} from '@omnitron-dev/titan/nexus';

const manager = new ContextManager(); // default strategies pre-registered

// 1. Build the request context and fill it with the facts strategies read.
const requestContext = manager.createScopedContext();
requestContext.set(ContextKeys.User, { id: '1', name: 'Ada', roles: ['admin'] });
requestContext.set(ContextKeys.Tenant, { id: 'tenant1', name: 'Acme' });
requestContext.set(ContextKeys.Environment, 'production');
requestContext.set(ContextKeys.Features, ['newUI']);

// 2. The candidate providers for one logical token. Each carries the
//    discriminator its strategy looks at (environment / tenant / feature /
//    requiredRole). These are plain descriptors, not container registrations.
const providers = [
  { environment: 'development', value: 'dev-service' },
  { environment: 'production', value: 'prod-service' },
];

// 3. Run the handler inside the context, then select.
const chosen = await manager.runWithContext(requestContext, async () => {
  const resolutionContext = manager.createResolutionContext(
    /* container */ undefined,
    Scope.Request,
  );
  // resolutionContext.metadata now contains { user, tenant, environment,
  // features, ... } flattened from the current ContextProvider.

  return manager.selectProvider(SOME_TOKEN, providers, resolutionContext);
});

chosen.value; // 'prod-service' — EnvironmentStrategy matched 'production'
```

Parcours de `ContextManager.selectProvider` :

- `selectProvider` court-circuite lorsqu'il y a 0 ou 1 candidat.
- Sinon, il itère sur les stratégies **dans l'ordre d'enregistrement**
  (`environment`, puis `feature-flag`, puis `tenant`, puis
  `role-based` par défaut) et appelle `applies(token, ctx)` sur chacune.
- La première stratégie dont `applies` renvoie `true` exécute
  `select(providers, ctx)` ; si cela renvoie un fournisseur non nul, il
  l'emporte. Ici, `EnvironmentStrategy.applies` est vrai (les métadonnées contiennent
  `environment`) et son `select` correspond à `provider.environment ===
  'production'`.
- Si aucune stratégie ne s'applique (ou qu'aucune ne sélectionne), il se rabat sur
  `providers[0]`.

Comme `environment` est enregistrée en premier, elle a la priorité sur
`tenant` lorsque les deux peuvent correspondre — l'ordre d'enregistrement sert à départager.

## Construire un fournisseur sensible au contexte {#building-a-context-aware-provider}

`createContextAwareProvider` est un utilitaire d'identité sur l'interface
`ContextAwareProvider` — `{ provide(context), canProvide?(context) }`
(`createContextAwareProvider` dans `nexus/context.ts`). Il renvoie son argument inchangé ; son seul rôle
est de vous fournir la forme typée. Le callback `provide` reçoit le
`ResolutionContext` actif et renvoie la valeur (ou une `Promise` de celle-ci) ;
l'optionnel `canProvide` permet à un fournisseur de se retirer d'un contexte :

```typescript
import { createContextAwareProvider } from '@omnitron-dev/titan/nexus';

const storageProvider = createContextAwareProvider<IStorage>({
  provide(context) {
    const tenant = context.metadata?.['tenant'];
    return tenant?.tier === 'enterprise' ? new S3Storage() : new LocalStorage();
  },
  canProvide(context) {
    return context.metadata?.['tenant'] !== undefined;
  },
});

const storage = await storageProvider.provide(resolutionContext);
```

Tout le branchement réside dans `provide` ; lisez ce dont vous avez besoin depuis
`context.metadata`, que `createResolutionContext` a rempli à partir du
`ContextProvider` actuel via `toObject()` — ainsi, une clé définie avec
`ContextKeys.Tenant` (nom `'tenant'`) est lisible via
`context.metadata['tenant']`.

Il s'agit d'un mécanisme **distinct** de `ResolutionStrategy`. Un
fournisseur sensible au contexte calcule *une* valeur à partir du contexte ; les
stratégies *choisissent parmi plusieurs* fournisseurs préconstruits. Utilisez un
fournisseur sensible au contexte lorsque la valeur est peu coûteuse à calculer en ligne ; utilisez
les stratégies (+ `selectProvider`) lorsque vous avez plusieurs implémentations
concrètes à départager.

## Composition avec les portées {#composition-with-scopes}

Les fournisseurs contextuels vivent généralement dans la portée `Request` — le contexte
varie par requête, donc la résolution devrait aussi le faire. Un fournisseur
contextuel `Singleton` se résoudrait une seule fois et mettrait le résultat en cache,
ce qui irait à l'encontre de l'objectif.

| Portée        | Comportement avec le contextuel                                               |
| ------------- | ----------------------------------------------------------------------------- |
| `Singleton`   | La stratégie s'exécute une fois à la première résolution ; résultat mis en cache pour toujours |
| `Request`     | La stratégie s'exécute une fois par requête ; résultat mis en cache pour la requête |
| `Transient`   | La stratégie s'exécute à chaque résolution                                    |

`Request` est presque toujours la bonne réponse. (Cela suppose que vous ayez
câblé `selectProvider`/`provide` dans une fabrique enregistrée à cette
portée — la portée régit la fréquence de réexécution de cette fabrique, et c'est dans
la fabrique que la stratégie ou le `provide` sensible au contexte est invoqué.)

## Décorateur `@InjectContext` {#injectcontext-decorator}

`@InjectContext(key)` est un décorateur de **paramètre** qui marque un
paramètre de constructeur (ou de méthode) pour recevoir une seule **valeur**
de contexte, identifiée par sa `ContextKey` — il n'injecte pas le
`ContextManager` :

```typescript
import { InjectContext, ContextKeys } from '@omnitron-dev/titan/nexus';

@Service({ name: 'users' })
class UsersService {
  constructor(
    @InjectContext(ContextKeys.Tenant) private readonly tenant: { id: string; name: string },
  ) {}

  @Public()
  async whoAmI() {
    return this.tenant?.id;
  }
}
```

Sous le capot, le décorateur ne fait qu'enregistrer des métadonnées : il écrit la clé
dans une table `context:inject` indexée par l'indice du paramètre, via
`Reflect.defineMetadata('context:inject', …)` (le décorateur `InjectContext`).
Ni `container.resolve()` ni aucune couche de service Titan intégrée ne lit actuellement
les métadonnées `'context:inject'` automatiquement — consommez-les dans votre propre
fabrique ou résolveur personnalisé, ou appelez directement `getContextManager().getCurrentContext().get(key)`.

Utilisez-le avec parcimonie. Introduire le contexte dans le code métier brouille la frontière
que l'injection contextuelle est censée tracer : idéalement, un service reçoit
directement la bonne *implémentation* et n'inspecte jamais le contexte
lui-même.

## Stratégies personnalisées {#custom-strategies}

Implémentez `ResolutionStrategy` — `{ name, applies(token, ctx), select(providers, ctx) }`
— et enregistrez-la avec `contextManager.registerStrategy(...)` :

```typescript
import type { ResolutionStrategy } from '@omnitron-dev/titan/nexus';

const PaymentTierStrategy: ResolutionStrategy = {
  name: 'payment-tier',
  applies: (_token, ctx) => ctx.metadata?.['user']?.tier !== undefined,
  select: (providers, ctx) => {
    const tier = ctx.metadata?.['user']?.tier;     // 'free' | 'premium' | …
    return providers.find((p) => p.tier === tier) ?? providers[0];
  },
};
```

`select` reçoit le **tableau** de fournisseurs candidats et le
`ResolutionContext`, et renvoie le fournisseur choisi. `applies` détermine
si la stratégie doit s'exécuter pour un jeton et un contexte donnés.

`registerStrategy` indexe les stratégies par `name`, donc enregistrer une
stratégie dont le nom correspond à une stratégie intégrée remplace celle-ci ; utilisez un nouveau
nom pour l'ajouter aux stratégies par défaut, ou `unregisterStrategy('environment')`
pour supprimer une stratégie intégrée. Les stratégies nouvellement enregistrées sont ajoutées à la fin, de sorte
qu'elles sont consultées *après* les quatre stratégies par défaut — l'ordre compte car la
première stratégie qui à la fois s'applique (`applies`) et renvoie un fournisseur l'emporte
(enregistrement de stratégie et `selectProvider`).

## Anti-patrons {#anti-patterns}

- **Utiliser le contextuel pour des décisions statiques.** Si « quel stockage utiliser » est
  décidé au démarrage, utilisez un fournisseur classique (ou
  `EnvironmentStrategy` au moment de l'enregistrement). Le contextuel ajoute
  un coût à l'exécution.
- **Lire le contexte manuellement dans les services.** Le but de
  l'injection contextuelle est de déporter la décision dans une stratégie ou un
  fournisseur sensible au contexte, pas dans la logique métier.
- **Oublier de définir le contexte.** Une stratégie qui lit `tenant` depuis un
  contexte qui n'a jamais été défini n'a rien à faire correspondre, donc
  `selectProvider` se rabat sur `providers[0]`. Assurez-vous que le middleware
  qui définit le contexte s'exécute (dans `runWithContext`) avant que la sélection
  n'ait lieu.
- **Stratégie avec effets de bord.** Les stratégies sont interrogées pendant la
  résolution ; elles doivent être des fonctions pures du contexte.
