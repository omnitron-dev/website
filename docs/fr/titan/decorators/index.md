---
sidebar_position: 1
id: "fr/titan/decorators/index"
slug: "/fr/docs/titan/decorators"
title: "Décorateurs"
description: "Tous les décorateurs fournis par Titan : leur rôle, quand les utiliser et quoi importer."
locale: "fr"
canonicalId: "titan/decorators/index"
canonicalSha256: "238700796648601c"
---

# Décorateurs {#decorators}

Les décorateurs de Titan proviennent de deux emplacements :

| Chemin d'import                        | Surface                                                     |
| -------------------------------------- | ----------------------------------------------------------- |
| `@omnitron-dev/titan`                  | Jeu de base : `Service`, `Injectable`, `Inject`, `Optional`, `Singleton`, `Transient`, `Module`, `PostConstruct`, `PreDestroy` |
| `@omnitron-dev/titan/decorators`       | Jeu complet : tout ce qui précède, plus `Public`, `Auth`, `RateLimit`, `Cache`, `Scoped`, `Request`, `Global`, `Lazy`, `InjectAll`, `InjectMany`, `ConditionalInject`, `Memoize`, `Retry`, `Deprecated`, `Validate`, `Contract`, `NoValidation`, `ValidateInput`, `ValidateOutput`, `WithValidationOptions`, `contract`, `Timeout`, `TimeoutError`, `Retryable`, `Log`, `Monitor`, et les utilitaires pour décorateurs personnalisés (`createDecorator`, `createMethodInterceptor`, `createPropertyInterceptor`, `createParameterizedDecorator`, `combineDecorators`, `getCustomMetadata`, `getAllCustomMetadata`, `hasDecorator`, `getDecoratorOptions`) |

Pour le code courant, importez le jeu de base depuis le point d'entrée principal. Utilisez
le sous-chemin `/decorators` lorsque vous avez besoin des fonctionnalités supplémentaires.

## Niveau classe {#class-level}

### `@Module(options)` {#moduleoptions}

Marque une classe comme un module. Sans ce décorateur, la classe reste invisible pour le
registre des modules.

```typescript
@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

→ [Définir des modules](../modules-system/defining-modules.md)

### `@Injectable(options?)` {#injectableoptions}

Marque une classe comme résoluble par injection de dépendances (DI). Le conteneur peut l'instancier ; les
paramètres de son constructeur sont résolus en tant que dépendances.

```typescript
@Injectable()
export class UsersRepository {
  constructor(private readonly db: Database) {}
}
```

`@Service` implique `@Injectable()`. Utilisez `@Injectable()` pour les
classes auxiliaires qui ne sont pas des services (dépôts, mappeurs, utilitaires internes).

→ [Fournisseurs](../di/providers.md)

### `@Service(options?)` {#serviceoptions}

Marque une classe comme un service RPC Netron.

```typescript
// String form — name + optional version
@Service('users@1.0.0')
class UsersService {}

// Object form
@Service({ name: 'users', version: '1.0.0' })
class UsersService {}

// Just a name (version becomes empty / unversioned)
@Service('users')
class UsersService {}

// Shared ServiceDescriptor form (from @omnitron-dev/netron-protocol)
@Service(UsersDescriptor)
class UsersService {}

// Defaults — derived from class name
@Service()
class UsersService {}
```

L'identifiant qualifié est `name@version`. Le nom doit correspondre à
`/^[a-zA-Z0-9]+(\.[a-zA-Z0-9]+)*$/` — uniquement des lettres latines, des chiffres et des
points (les points servant aux espaces de noms). La version doit respecter le format semver
si elle est fournie.

`@Service` implique `@Injectable()`.

→ [Services Netron](../netron/services.md)

### Raccourcis de portée {#scope-shorthands}

```typescript
import { Singleton, Transient, Scoped, Request } from '@omnitron-dev/titan/decorators';

@Singleton()
class CacheService {}

@Transient()
class RequestBuilder {}

@Request()
class RequestContext {}
```

`Singleton` et `Transient` sont également réexportés depuis le point d'entrée principal ;
`Scoped` et `Request` résident dans `/decorators`.

→ [Portées](../di/scopes.md)

### `@Global()` {#global}

Marque un module comme global — ses exports sont visibles pour chaque module
de l'application sans import explicite.

```typescript
@Global()
@Module({
  providers: [LoggerService],
  exports:   [LoggerService],
})
class LoggerModule {}
```

À utiliser avec parcimonie. Réservé à l'infrastructure du framework.

## Niveau méthode — RPC {#method-level--rpc}

### `@Public(options?)` {#publicoptions}

Expose une méthode (ou une propriété) via Netron. L'objet d'options peut
contenir `auth`, `transports`, `readonly`, `holds`, ainsi que des emplacements purement dédiés aux métadonnées
(`rateLimit`, `cache`, `audit`, `prefetch`). Les méthodes dépourvues de `@Public` sont
visibles dans le processus, mais ne peuvent pas être appelées via RPC.

> **Champs appliqués à l'exécution vs métadonnées uniquement :** À l'exécution, Netron applique `auth`,
> `transports`, `readonly` et `holds` (`holds: true` exclut la durée d'attente du long-poll
> des fenêtres de latence HTTP). Les champs `rateLimit`, `cache`, `audit` et
> `prefetch` enregistrent uniquement des métadonnées Reflect — Titan/Netron n'applique **pas**
> automatiquement la limitation de débit, la mise en cache des réponses, l'audit ou le préchargement à partir de ces
> champs. Utilisez `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit`,
> `@omnitron-dev/titan-cache` ou un middleware Netron lorsque vous avez besoin d'une application effective à l'exécution.

```typescript
@Service('users@1.0.0')
class UsersService {
  // Plain exposure.
  @Public()
  async findById(id: string) { /* … */ }

  // Enforced RPC options:
  @Public({
    auth:       { roles: ['admin'] },
    transports: ['ws', 'tcp'],
    holds:      false,
  })
  async heavyMethod(query: string) { /* … */ }

  private internalHelper() { /* not exposed */ }
}
```

`@Public` repose sur un principe d'**inclusion explicite** (*opt-in*). Le comportement par défaut est interne — des méthodes qui
conviennent à l'intérieur du processus ne doivent pas devenir silencieusement appelables par RPC
sans décision explicite.

La liste `transports` d'un membre restreint la liste propre au service ; elle ne peut pas l'élargir.
Si elle est omise, il n'y a aucune restriction, et `[]` refuse tous les transports distants. La même
règle s'applique aux méthodes et aux propriétés, aux transports HTTP comme aux transports persistants. Voir
[limites de transport](../netron/transports.md#configuring-transports).
`@Public({ transports: [...] })` et un décorateur `@Auth(...)` distinct se composent quel que soit
l'ordre des décorateurs ; les options de transport n'effacent jamais les exigences d'autorisation.

### `@Auth(config)` {#authconfig}

Configure l'authentification et l'autorisation pour une méthode. Utilisez-le
en complément de `@Public()` pour une séparation plus nette des responsabilités. La structure
de `AuthConfig` :

```typescript
@Public()
@Auth({
  roles:       ['admin'],          // ANY role grants access
  permissions: ['users:read'],     // ALL permissions required
  scopes:      ['user.read'],      // ALL OAuth2 scopes required
  policies:    ['policy.name'],    // or { all: [...] } / { any: [...] } / expression
  allowAnonymous: false,
  inherit:        true,
  override:       false,
})
async findById(id: string) { /* … */ }
```

Le framework de politiques (voir `BuiltInPolicies` dans
`@omnitron-dev/titan/netron/auth`) fournit des politiques réutilisables telles que
`requireRole`, `requireAnyRole`, `requireAllRoles`,
`requirePermission`, et d'autres similaires.

→ [Authentification Netron](../netron/authentication.md)

### `@RateLimit(config)` {#ratelimitconfig}

Enregistre des métadonnées Reflect de limitation de débit (`method:rateLimit`) sur une méthode à l'aide de
`RateLimitConfig` depuis `@omnitron-dev/titan/netron/auth` :

```typescript
@Public()
@RateLimit({
  defaultTier: { name: 'free', limit: 10, burst: 20 },
  tiers: {
    premium: { name: 'premium', limit: 100, burst: 150 },
  },
  window: 60_000,
})
async searchDocuments(query: string) { /* … */ }
```

`RateLimitConfig` ne possède pas de propriété `limit` de premier niveau — les limites sont configurées via
`defaultTier` et `tiers` (chaque `RateLimitTier` requiert `name: string`).

> **Métadonnées uniquement :** `@RateLimit` de `@omnitron-dev/titan/decorators` se contente
> d'attacher des métadonnées Reflect ; Netron ne l'applique **pas** automatiquement lors de la
> distribution des requêtes. Pour appliquer des limites de débit à l'exécution, utilisez `TransportRequestLimiter` sur
> le transport, le middleware HTTP de limitation de débit de Netron, ou le décorateur enveloppant `@RateLimit`
> exporté depuis `@omnitron-dev/titan-ratelimit` (qui accepte `windowMs`
> au lieu de `window`).

→ [titan-ratelimit](../modules/ratelimit.mdx)

### `@Cache(config)` {#cacheconfig}

Enregistre des métadonnées Reflect de cache (`method:cache`) sur une méthode :

```typescript
@Public()
@Cache({
  ttl:          30_000,                          // ms
  keyGenerator: (args) => `user:${args[0]}`,     // optional
  invalidateOn: ['user:updated'],                // optional
  maxSize:      1_000,
})
async findById(id: string) { /* … */ }
```

> **Métadonnées uniquement :** `@Cache` de `@omnitron-dev/titan/decorators` n'enveloppe
> **pas** et ne met pas en cache l'appel de méthode lui-même — il stocke uniquement des métadonnées pour des
> intercepteurs ou outils personnalisés. Pour une mise en cache réelle, injectez `CacheService` depuis
> `@omnitron-dev/titan-cache` ou utilisez `@Memoize()` pour une mémoïsation en mémoire par instance.

→ [titan-cache](../modules/cache.mdx)

### `@Validate({ input, output })` et `@Contract(contract)` {#validateschema-options-and-contractcontract}

Valide les données d'entrée (et éventuellement de sortie) par rapport à des schémas Zod.

```typescript
import { z } from '@omnitron-dev/titan/validation';
import { Validate, ValidateInput } from '@omnitron-dev/titan/decorators';

@Public()
@Validate({ input: CreateUserSchema })
async create(input: z.infer<typeof CreateUserSchema>) {
  // input is parsed and trusted here.
}

// Input-only shorthand — equivalent to @Validate({ input: schema })
@Public()
@ValidateInput(CreateUserSchema)
async createAlt(input: z.infer<typeof CreateUserSchema>) { /* … */ }

@Public()
@Validate({ input: FindByIdInput, output: UserSchema })
async findById(input: { id: string }) { /* input and output validated */ }
```

`@Validate` est un décorateur de **méthode**. Il accepte un objet d'options `MethodContract`
(`{ input?, output?, errors?, stream?, options? }`) composé de
schémas Zod — et non un schéma nu, ni un décorateur de paramètre.

Autres exports de validation depuis `@omnitron-dev/titan/decorators` : `ValidateInput`,
`ValidateOutput`, `NoValidation`, `WithValidationOptions`, `Contract`
(décorateur de niveau classe), `contract` (constructeur) et `Contracts` (espace de noms regroupant des
modèles de contrats tels que `Contracts.crud(...)`).

→ [Validation](../validation/overview.md)

## Niveau méthode — utilitaires {#method-level--utilities}

### `@Memoize()` {#memoize}

Mémoïsation par instance des résultats d'une méthode, indexée par `JSON.stringify`
des arguments. En mémoire uniquement ; sa durée de vie est celle de l'instance.

```typescript
@Memoize()
private computeHash(input: string) { /* … */ }
```

### `@Retry({ attempts?, delay? })` {#retry-attempts-delay-}

Réessaie la méthode en cas d'échec avec un délai **fixe** entre les
tentatives. `attempts` vaut 3 par défaut, et `delay` 1000 ms.

```typescript
@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() { /* … */ }
```

Pour disposer directement d'un délai exponentiel (*exponential backoff*) et d'un filtrage par prédicat en tant que décorateur, utilisez
`@Retryable({ attempts?, delay?, maxDelay?, backoff?, retryOn? })` depuis
`@omnitron-dev/titan/decorators`, ou combinez `computeBackoff` depuis
`@omnitron-dev/titan/utils` avec votre propre boucle de nouvelle tentative. Voir
[Résilience / Retry](../resilience/retry.md).

### `@Deprecated({ message?, version? })` {#deprecated-message-version-}

Marque la méthode comme obsolète et **journalise un avertissement à chaque appel** (via
`logger` / `_logger` / `log` de l'instance, ou à défaut via un avertissement dans la console).

```typescript
@Deprecated({ message: 'Use findById instead', version: '2.0.0' })
async getUser(id: string) { /* … */ }
```

### `@Timeout({ ms })`, `@Retryable(...)`, `@Log({...})`, `@Monitor({...})` {#timeout-ms--retryable-log-monitor}

Intercepteurs utilitaires de méthode supplémentaires (ainsi que `TimeoutError`) exportés depuis
`@omnitron-dev/titan/decorators`. Contrairement aux décorateurs RPC à métadonnées uniquement, ceux-ci
enveloppent `descriptor.value` à l'exécution.

## Niveau paramètre {#parameter-level}

### `@Inject(token)` {#injecttoken}

Spécifie le jeton DI pour ce paramètre. Requis pour les jetons de type symbole
et les multi-jetons ; facultatif pour les jetons de classe (détecté automatiquement
à partir des métadonnées du constructeur).

```typescript
constructor(
  @Inject(LOGGER_TOKEN) private readonly logger: ILogger,
  private readonly db: Database,                            // class token; @Inject not needed
) {}
```

### `@Optional()` {#optional}

Rend la dépendance facultative. Si aucun fournisseur n'est enregistré, le
paramètre reçoit `undefined`.

```typescript
constructor(
  @Optional() @Inject(METRICS_TOKEN) private readonly metrics?: IMetrics,
) {}
```

### `@InjectAll(token)`, `@InjectMany(token)` {#injectalltoken-injectmanytoken}

Injecte tous les fournisseurs enregistrés sous un multi-jeton.

### `@ConditionalInject(token, condition, fallback?)` {#conditionalinject}

Injecte conditionnellement `token` lorsque `condition(context)` est vérifié, et se rabat sinon
sur `fallback`.

### `@Value(path, default?)`, `@InjectEnv(key, default?)`, `@InjectConfig(path)` {#valuepath-default-injectenvkey-default-injectconfigpath}

Injecte des valeurs depuis des sources de configuration. `@Value` résout via une
arborescence de configuration ; `@InjectEnv` lit `process.env` ; `@InjectConfig` lit
via `ConfigService` (voir [Configuration](../configuration/overview.md)).

## Niveau propriété {#property-level}

### `@Lazy(tokenFactory)` {#lazytokenfactory}

**Décorateur de propriété** (et non décorateur de paramètre de constructeur) qui définit un
accesseur paresseux (*lazy getter*) sur la propriété de la classe et résout la dépendance au premier accès.
Utilisé pour rompre les dépendances circulaires.

→ [Dépendances circulaires](../di/circular-dependencies.md)

## Décorateurs de cycle de vie {#lifecycle-decorators}

### `@PostConstruct()`, `@PreDestroy()` {#postconstruct-predestroy}

Marquent les méthodes exécutées pendant les phases de cycle de vie `onInit` / `onDestroy`.

```typescript
@PostConstruct()
async warm() { /* … */ }

@PreDestroy()
async drain() { /* … */ }
```

Équivalent à l'implémentation des interfaces `OnInit` / `OnDestroy`. Voir
[Décorateurs de cycle de vie](./lifecycle.md).

## Ordre des décorateurs {#decorator-order}

Distinguez les **décorateurs de métadonnées** des **intercepteurs enveloppants** :

- `@Public`, `@Auth`, `@RateLimit`, `@Cache` et `@Validate` appellent uniquement
  `Reflect.defineMetadata(...)`. Les empiler dans n'importe quel ordre produit exactement les
  mêmes métadonnées ; l'ordre d'exécution au moment de l'appel est déterminé par le pipeline de
  requêtes de Netron, et non par l'ordre de déclaration.
- Les intercepteurs enveloppants construits avec `createMethodInterceptor` (`@Memoize`,
  `@Retry`, `@Retryable`, `@Timeout`, `@Log`, `@Monitor`, `@Deprecated`) enveloppent
  `descriptor.value`, de sorte que l'enveloppe la plus externe s'exécute en premier à l'entrée et en dernier au
  retour.

```typescript
@Public()
@Auth({ roles: ['admin'] })
@Validate({ input: InputSchema })
@Timeout({ ms: 5_000 })
async dangerousOp(input: Input) { /* … */ }
```

→ Voir [Traits de méthode](./method-traits.md) pour des conseils sur l'empilement.

## Anti-modèles {#anti-patterns}

- **Décorer des méthodes privées avec `@Public`.** Les méthodes privées
  ne sont pas destinées à être appelées de l'extérieur ; les rendre appelables par RPC
  constitue un risque de sécurité.
- **S'attendre à ce que `@RateLimit` ou `@Cache` de `@omnitron-dev/titan/decorators`
  appliquent des limites ou une mise en cache à l'exécution.** Ils écrivent uniquement des métadonnées Reflect ; utilisez
  `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit` et
  `@omnitron-dev/titan-cache` pour une application à l'exécution.
- **Utiliser `@Memoize` pour une mise en cache entre instances.** La mémoïsation est
  propre à chaque instance. Pour une mise en cache partagée entre appels et instances, injectez
  `CacheService` depuis `@omnitron-dev/titan-cache`.
- **Décorer des constructeurs.** Les décorateurs sur les constructeurs n'ont
  aucun effet dans Titan — le framework lit les décorateurs au niveau de la classe,
  et non au niveau du constructeur. Déplacez les métadonnées sur la classe.
