---
sidebar_position: 1
id: "fr/titan/decorators/index"
slug: "/fr/docs/titan/decorators"
title: "Décorateurs"
description: "Tous les décorateurs fournis par Titan — leur rôle, quand les utiliser et quoi importer."
locale: "fr"
canonicalId: "titan/decorators/index"
canonicalSha256: "82f9e70a74cf1979"
---

# Décorateurs {#decorators}

Les décorateurs de Titan proviennent de deux emplacements :

| Chemin d'importation                   | Surface couverte                                            |
| -------------------------------------- | ----------------------------------------------------------- |
| `@omnitron-dev/titan`                  | Jeu principal : `Service`, `Injectable`, `Inject`, `Optional`, `Singleton`, `Transient`, `Module`, `PostConstruct`, `PreDestroy` |
| `@omnitron-dev/titan/decorators`       | Jeu complet : tout ce qui précède, plus `Public`, `Auth`, `RateLimit`, `Cache`, `Scoped`, `Request`, `Global`, `Lazy`, `InjectAll`, `InjectMany`, `ConditionalInject`, `Value`, `InjectEnv`, `InjectConfig`, `Memoize`, `Retry`, `Deprecated`, `Validate`, `Contract`, `NoValidation`, `ValidateInput`, `ValidateOutput`, `WithValidationOptions`, `contract`, `Contracts`, `contractBuilder`, `Timeout`, `TimeoutError`, `Retryable`, `Log`, `Monitor`, ainsi que les assistants pour décorateurs personnalisés (`createDecorator`, `createMethodInterceptor`, `createPropertyInterceptor`, `createParameterizedDecorator`, `combineDecorators`, `getCustomMetadata`, `getAllCustomMetadata`, `hasDecorator`, `getDecoratorOptions` — notez que `CustomDecoratorConfig.hooks.onResolve` n'est pas implémenté à l'exécution dans la version `v0.4.48`) |

Pour le code courant, importez le jeu principal depuis le point d'entrée principal. Utilisez le sous-chemin `/decorators` lorsque vous avez besoin des décorateurs supplémentaires.

## Au niveau des classes {#class-level}

### `@Module(options)` {#moduleoptions}

Marque une classe comme un module. Sans ce décorateur, la classe reste invisible pour le registre des modules.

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

Marque une classe comme résoluble par l'injection de dépendances (DI). Le conteneur peut l'instancier ; les paramètres de son constructeur sont résolus en tant que dépendances.

```typescript
@Injectable()
export class UsersRepository {
  constructor(private readonly db: Database) {}
}
```

`@Service` implique `@Injectable()`. Utilisez `@Injectable()` pour les composants auxiliaires qui ne sont pas des services (dépôts, mappeurs, utilitaires internes).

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

L'identifiant qualifié est `name@version`. Le nom doit correspondre à `/^[a-zA-Z0-9]+(\.[a-zA-Z0-9]+)*$/` — uniquement des lettres latines, des chiffres et des points (les points servant à l'espace de noms). La version doit être au format semver valide si elle est fournie.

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

`Singleton` et `Transient` sont également réexportés depuis le point d'entrée principal ; `Scoped` et `Request` se trouvent dans `/decorators`.

→ [Portées](../di/scopes.md)

### `@Global()` {#global}

Marque un module comme global — ses exports sont visibles par tous les modules de l'application sans importation explicite.

```typescript
@Global()
@Module({
  providers: [LoggerService],
  exports:   [LoggerService],
})
class LoggerModule {}
```

À utiliser avec parcimonie. Réservé à l'infrastructure du framework.

## Au niveau des méthodes — RPC {#method-level--rpc}

### `@Public(options?)` {#publicoptions}

Expose une méthode (ou une propriété) via Netron. L'objet d'options peut contenir `auth`, `transports`, `readonly`, `holds`, ainsi que des emplacements de métadonnées uniquement (`rateLimit`, `cache`, `audit`, `prefetch`). Les méthodes sans `@Public` restent visibles dans le processus mais ne peuvent pas être appelées par RPC.

> **Champs appliqués vs champs de métadonnées uniquement :** À l'exécution, Netron applique `auth`, `transports`, `readonly` et `holds` (`holds: true` exclut la durée d'attente du long-polling des fenêtres de latence HTTP). Les champs `rateLimit`, `cache`, `audit` et `prefetch` enregistrent uniquement des métadonnées Reflect — Titan/Netron n'applique **pas** automatiquement la limitation de débit, la mise en cache des réponses, l'audit ou le préchargement à partir de ces champs. Utilisez `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit`, `@omnitron-dev/titan-cache` ou un middleware Netron lorsque vous avez besoin d'une application effective à l'exécution.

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

`@Public` est **opt-in**. Par défaut, l'accès est interne — les méthodes qui conviennent au sein du processus ne doivent pas devenir silencieusement appelables par RPC sans décision explicite.

La liste `transports` d'un membre restreint celle du service ; elle ne peut pas l'élargir. Omise, elle signifie sans restriction, et `[]` refuse tous les transports distants. La même règle s'applique aux méthodes et aux propriétés, pour les transports HTTP et persistants. Voir [limites de transport](../netron/transports.md#configuring-transports). `@Public({ transports: [...] })` et un décorateur `@Auth(...)` distinct se composent quel que soit l'ordre des décorateurs ; les options de transport n'annulent jamais les exigences d'autorisation.

### `@Auth(config)` {#authconfig}

Configure l'authentification et l'autorisation pour une méthode. Utilisez-le aux côtés de `@Public()` pour une séparation plus claire des responsabilités. Structure de `AuthConfig` :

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

Le framework de politiques (voir `BuiltInPolicies` dans `@omnitron-dev/titan/netron/auth`) fournit des politiques réutilisables : `requireRole`, `requireAnyRole`, `requireAllRoles`, `requirePermission` et d'autres similaires.

→ [Authentification Netron](../netron/authentication.md)

### `@RateLimit(config)` {#ratelimitconfig}

Enregistre des métadonnées Reflect de limitation de débit (`method:rateLimit`) sur une méthode à l'aide de `RateLimitConfig` depuis `@omnitron-dev/titan/netron/auth` :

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

`RateLimitConfig` ne possède pas de propriété `limit` de premier niveau — les limites sont configurées via `defaultTier` et `tiers` (chaque `RateLimitTier` requiert `name: string`).

> **Métadonnées uniquement :** `@RateLimit` issu de `@omnitron-dev/titan/decorators` attache uniquement des métadonnées Reflect ; Netron ne l'applique **pas** automatiquement lors de la distribution des appels. Pour appliquer des limites de débit à l'exécution, utilisez `TransportRequestLimiter` sur le transport, le middleware HTTP de limitation de débit Netron ou le décorateur enveloppant `@RateLimit` exporté depuis `@omnitron-dev/titan-ratelimit` (qui attend `windowMs` au lieu de `window`).

→ [titan-ratelimit](../modules/ratelimit.mdx)

### `@Cache(config)` {#cacheconfig}

Enregistre des métadonnées Reflect de mise en cache (`method:cache`) sur une méthode :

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

> **Métadonnées uniquement :** `@Cache` issu de `@omnitron-dev/titan/decorators` n'enveloppe **pas** et ne met **pas** en cache l'appel de méthode lui-même — il stocke uniquement des métadonnées pour des intercepteurs personnalisés ou de l'outillage. Pour une véritable mise en cache, injectez `CacheService` depuis `@omnitron-dev/titan-cache` ou utilisez `@Memoize()` pour une mémoïsation en mémoire par instance.

→ [titan-cache](../modules/cache.mdx)

### `@Validate({ input, output })` et `@Contract(contract)` {#validateschema-options-and-contractcontract}

Attache des schémas Zod à une classe de service (`@Contract`) ou à des méthodes individuelles (`@Validate`, `@ValidateInput`, `@ValidateOutput`) :

```typescript
import { contract, z } from '@omnitron-dev/titan/validation';
import { Contract, Public, Service, Validate, ValidateInput } from '@omnitron-dev/titan/decorators';

const UsersContract = contract(
  {
    create:   { input: CreateUserSchema },
    findById: { input: FindByIdInput, output: UserSchema },
  },
  { name: 'users', version: '1.0.0' },
);

// Place @Contract ABOVE @Service (or pass @Service({ name, version, contract })).
// Netron RPC dispatch automatically validates `contract.input` (failing with 400 INVALID_ARGUMENT).
@Contract(UsersContract)
@Service('users@1.0.0')
class UsersService {
  @Public()
  async create(input: z.infer<typeof CreateUserSchema>) {
    // input has been validated against UsersContract.methods.create.input.
  }

  // @Validate / @ValidateInput / @ValidateOutput record method metadata;
  // enforce them (and `output` / `stream` schemas, throwing 422 ValidationError)
  // via `new ValidationMiddleware(new ValidationEngine())` (`applyToInstance` / `wrapService` / `wrapMethod`).
  @ValidateInput(CreateUserSchema)
  async createLocal(input: z.infer<typeof CreateUserSchema>) { /* … */ }

  @Validate({ input: FindByIdInput, output: UserSchema })
  async findByIdLocal(input: { id: string }) { /* … */ }
}
```

> **Distribution RPC automatique vs `ValidationMiddleware` :** Dans la version `v0.4.48`, la distribution RPC de Netron applique **uniquement** les schémas `input` de `@Contract(...)` au niveau de la classe (en levant une erreur `TitanError` `400 INVALID_ARGUMENT`). Placez `@Contract` **au-dessus** de `@Service` (ou passez `contract` dans `@Service({ name, version, contract })`) afin que les transports WebSocket / TCP / Unix reçoivent les métadonnées du contrat. Les décorateurs de méthode (`@Validate`, `@ValidateInput`, `@ValidateOutput`, `@NoValidation`, `@WithValidationOptions`) ainsi que les vérifications `output`/`stream` ne s'exécutent que lorsqu'ils sont enveloppés via `new ValidationMiddleware(new ValidationEngine())` (`applyToInstance` / `wrapService` / `wrapMethod`) depuis `@omnitron-dev/titan/validation`.

`@Validate` est un décorateur de **méthode** prenant un objet `MethodContract` (`{ input?, output?, errors?, stream?, options? }`) — ni un schéma nu, ni un décorateur de paramètre. Les autres exports de validation de `@omnitron-dev/titan/decorators` sont : `ValidateInput`, `ValidateOutput`, `NoValidation`, `WithValidationOptions`, `Contract`, `contract`, `contractBuilder` et `Contracts` (espace de noms de modèles tels que `Contracts.crud(...)`).

→ [Validation](../validation/overview.md)

## Au niveau des méthodes — utilitaires {#method-level--utilities}

### `@Memoize()` {#memoize}

Mémoïsation par instance des résultats de méthode, indexée par `JSON.stringify` des arguments. En mémoire uniquement ; dure autant que l'instance.

```typescript
@Memoize()
private computeHash(input: string) { /* … */ }
```

### `@Retry({ attempts?, delay? })` {#retry-attempts-delay-}

Réessaie la méthode en cas d'échec avec un délai **fixe** entre les tentatives. `attempts` vaut 3 par défaut, `delay` 1000 ms.

```typescript
@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() { /* … */ }
```

Pour un backoff exponentiel et un filtrage par prédicat directement sous forme de décorateur, utilisez `@Retryable({ attempts?, delay?, maxDelay?, backoff?, retryOn? })` depuis `@omnitron-dev/titan/decorators`, ou combinez `computeBackoff` depuis `@omnitron-dev/titan/utils` avec votre propre boucle de nouvelle tentative. Voir [Résilience / Nouvelles tentatives](../resilience/retry.md).

### `@Deprecated({ message?, version? })` {#deprecated-message-version-}

Marque la méthode comme obsolète et **journalise un avertissement à chaque appel** (via `logger` / `_logger` / `log` de l'instance, ou un avertissement console de repli).

```typescript
@Deprecated({ message: 'Use findById instead', version: '2.0.0' })
async getUser(id: string) { /* … */ }
```

### `@Timeout({ ms })`, `@Retryable(...)`, `@Log({...})`, `@Monitor({...})` {#timeout-ms--retryable-log-monitor}

Intercepteurs de méthode utilitaires supplémentaires (ainsi que `TimeoutError`) exportés depuis `@omnitron-dev/titan/decorators`. Contrairement aux décorateurs RPC qui ne produisent que des métadonnées, ceux-ci enveloppent `descriptor.value` à l'exécution.

## Au niveau des paramètres {#parameter-level}

### `@Inject(token)` {#injecttoken}

Spécifie le jeton DI pour ce paramètre. Obligatoire pour les jetons symboliques et les multi-jetons ; facultatif pour les jetons de classe (détectés automatiquement à partir des métadonnées du constructeur).

```typescript
constructor(
  @Inject(LOGGER_TOKEN) private readonly logger: ILogger,
  private readonly db: Database,                            // class token; @Inject not needed
) {}
```

### `@Optional()` {#optional}

Rend la dépendance facultative. Si aucun fournisseur n'est enregistré, le paramètre reçoit `undefined`.

```typescript
constructor(
  @Optional() @Inject(METRICS_TOKEN) private readonly metrics?: IMetrics,
) {}
```

### `@InjectAll(token)`, `@InjectMany(token)` {#injectalltoken-injectmanytoken}

Injecte tous les fournisseurs enregistrés pour un multi-jeton.

### `@ConditionalInject(token, condition, fallback?)` {#conditionalinject}

Injecte conditionnellement `token` lorsque le prédicat sans argument `condition(): boolean` retourne `true`, sinon utilise `fallback` par défaut.

### `@Value(path, default?)`, `@InjectEnv(key, default?)`, `@InjectConfig(path)` {#valuepath-default-injectenvkey-default-injectconfigpath}

Injecte à partir de sources de configuration. `@Value` résout via une arborescence de configuration ; `@InjectEnv` lit `process.env` ; `@InjectConfig` lit via `ConfigService` (voir [Configuration](../configuration/overview.md)).

## Au niveau des propriétés {#property-level}

### `@Lazy(tokenFactory)` {#lazytokenfactory}

**Décorateur de propriété** (et non décorateur de paramètre de constructeur) qui définit un accesseur paresseux sur la propriété de classe et résout la dépendance lors du premier accès. Utilisé pour casser les dépendances circulaires.

→ [Dépendances circulaires](../di/circular-dependencies.md)

## Décorateurs de cycle de vie {#lifecycle-decorators}

### `@PostConstruct()`, `@PreDestroy()` {#postconstruct-predestroy}

Marquent les méthodes qui s'exécutent durant les phases de cycle de vie `onInit` / `onDestroy`.

```typescript
@PostConstruct()
async warm() { /* … */ }

@PreDestroy()
async drain() { /* … */ }
```

Équivalent à l'implémentation des interfaces `OnInit` / `OnDestroy`. Voir [Décorateurs de cycle de vie](./lifecycle.md).

## Ordre des décorateurs {#decorator-order}

Distinguez les **décorateurs de métadonnées** des **intercepteurs enveloppants** :

- `@Public`, `@Auth`, `@RateLimit`, `@Cache` et `@Validate` appellent uniquement `Reflect.defineMetadata(...)`. Empiler des décorateurs de métadonnées de méthode dans n'importe quel ordre produit exactement les mêmes métadonnées ; l'ordre d'exécution au moment de l'appel est déterminé par le pipeline de requêtes de Netron, et non par l'ordre de déclaration. (Pour la validation au niveau de la classe, placez `@Contract(...)` **au-dessus** de `@Service(...)` — ou passez `contract` dans `@Service({ name, version, contract })` — car les décorateurs de classe sont évalués de bas en haut et `@Contract` fusionne dans les métadonnées `'netron:service'` existantes.)
- Les intercepteurs enveloppants construits avec `createMethodInterceptor` (`@Memoize`, `@Retry`, `@Retryable`, `@Timeout`, `@Log`, `@Monitor`, `@Deprecated`) enveloppent `descriptor.value`, de sorte que l'enveloppe la plus externe s'exécute en premier à l'entrée et en dernier au retour.

```typescript
@Public()
@Auth({ roles: ['admin'] })
@Validate({ input: InputSchema })
@Timeout({ ms: 5_000 })
async dangerousOp(input: Input) { /* … */ }
```

→ Voir [Traits de méthode](./method-traits.md) pour des conseils sur l'empilement.

## Anti-modèles {#anti-patterns}

- **Décorer des méthodes privées avec `@Public`.** Les méthodes privées ne sont pas censées être appelées de l'extérieur ; les rendre appelables par RPC constitue un risque de sécurité.
- **Attendre de `@RateLimit` ou `@Cache` issus de `@omnitron-dev/titan/decorators` qu'ils appliquent des limites ou une mise en cache à l'exécution.** Ils écrivent uniquement des métadonnées Reflect ; utilisez `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit` et `@omnitron-dev/titan-cache` pour une application à l'exécution.
- **Utiliser `@Memoize` pour une mise en cache inter-instances.** La mémoïsation est par instance. Pour une mise en cache partagée entre appels et instances, injectez `CacheService` depuis `@omnitron-dev/titan-cache`.
- **Décorer des constructeurs.** Les décorateurs sur les constructeurs n'ont aucun effet dans Titan — le framework lit les décorateurs au niveau de la classe, pas au niveau du constructeur. Déplacez les métadonnées sur la classe.
