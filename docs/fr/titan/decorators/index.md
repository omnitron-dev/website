---
sidebar_position: 1
id: "fr/titan/decorators/index"
slug: "/fr/docs/titan/decorators"
title: "Décorateurs"
description: "Tous les décorateurs fournis par Titan : leur rôle, quand les utiliser et quoi importer."
locale: "fr"
canonicalId: "titan/decorators/index"
canonicalSha256: "f3f8f07f288bd5f0"
---

# Décorateurs {#decorators}

Les décorateurs de Titan proviennent de deux emplacements :

| Chemin d'import                        | Périmètre                                                   |
| -------------------------------------- | ----------------------------------------------------------- |
| `@omnitron-dev/titan`                  | Jeu principal : `Service`, `Injectable`, `Inject`, `Optional`, `Singleton`, `Transient`, `Module`, `PostConstruct`, `PreDestroy` |
| `@omnitron-dev/titan/decorators`       | Jeu complet : tous ceux ci-dessus, plus `Public`, `Auth`, `RateLimit`, `Cache`, `Scoped`, `Request`, `Global`, `Memoize`, `Retry`, `Deprecated`, `Validate`, `Contract`, `NoValidation`, `ValidateInput`, `ValidateOutput`, `contract`, `Timeout`, `Retryable`, `Log`, `Monitor` |

Pour le code courant, importez le jeu principal depuis le point d'entrée
principal. Utilisez le sous-chemin `/decorators` lorsque vous avez besoin des
décorateurs supplémentaires.

## Niveau classe {#class-level}

### `@Module(options)` {#moduleoptions}

Marque une classe comme module. Sans ce décorateur, la classe reste invisible
pour le registre des modules.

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

Marque une classe comme résoluble par injection de dépendances (DI). Le
conteneur peut l'instancier ; les paramètres de son constructeur sont résolus en
tant que dépendances.

```typescript
@Injectable()
export class UsersRepository {
  constructor(private readonly db: Database) {}
}
```

`@Service` implique `@Injectable()`. Utilisez `@Injectable()` pour les classes
utilitaires qui ne sont pas des services (dépôts, mappeurs, utilitaires
internes).

→ [Fournisseurs](../di/providers.md)

### `@Service(options?)` {#serviceoptions}

Marque une classe comme service RPC Netron.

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

// Defaults — derived from class name
@Service()
class UsersService {}
```

L'identifiant qualifié est `name@version`. Le nom doit correspondre à
`/^[a-zA-Z0-9]+(\.[a-zA-Z0-9]+)*$/` — uniquement des lettres latines, des
chiffres et des points (les points servent à la structuration par espaces de
noms). S'il est fourni, `version` doit être une version SemVer valide.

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

`Singleton` et `Transient` sont également réexportés depuis le point d'entrée
principal ; `Scoped` et `Request` résident dans `/decorators`.

→ [Portées](../di/scopes.md)

### `@Global()` {#global}

Marque un module comme global : ses exports sont visibles par tous les modules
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
contenir la configuration `auth`, `rateLimit`, `cache`, `audit`, `prefetch`,
`transports` et `readonly`. Les méthodes sans `@Public` restent visibles au sein
du processus mais ne peuvent pas être appelées par RPC.

```typescript
@Service('users@1.0.0')
class UsersService {
  // Plain exposure.
  @Public()
  async findById(id: string) { /* … */ }

  // Inline configuration of everything @Public knows about.
  @Public({
    auth:      { roles: ['admin'] },
    rateLimit: { limit: 100, window: 60_000 },
    cache:     { ttl: 30_000 },
    transports: ['ws', 'tcp'],
  })
  async heavyMethod(query: string) { /* … */ }

  private internalHelper() { /* not exposed */ }
}
```

`@Public` est **opt-in**. Par défaut, l'accès reste interne : des méthodes qui
semblent anodines au sein du processus ne doivent pas devenir appelables par RPC
silencieusement sans décision explicite.

La liste `transports` d'un membre restreint celle du service ; elle ne peut
jamais l'élargir. Omise, elle n'impose aucune restriction ; `[]` refuse tous les
transports distants. La même règle s'applique aux méthodes et aux propriétés,
ainsi qu'aux transports HTTP et persistants. Consultez les
[limites de transport](../netron/transports.md#configuring-transports).
`@Public({ transports: [...] })` et un `@Auth(...)` distinct se composent quel
que soit l'ordre des décorateurs ; les options de transport n'effacent jamais les
exigences d'autorisation.

### `@Auth(config)` {#authconfig}

Configure l'authentification et l'autorisation pour une méthode. Utilisez-le aux
côtés de `@Public()` pour une séparation des préoccupations plus nette. La forme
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
`@omnitron-dev/titan/netron/auth`) fournit des politiques réutilisables telles
que `requireRole`, `requireAnyRole`, `requireAllRoles`, `requirePermission` et
d'autres politiques similaires.

→ [Authentification Netron](../netron/authentication.md)

### `@RateLimit(config)` {#ratelimitconfig}

Configure la limitation de débit. La forme de base :

```typescript
@Public()
@RateLimit({ limit: 100, window: 60_000 })   // 100 requests per minute
async searchDocuments(query: string) { /* … */ }
```

Forme avancée (basée sur des paliers) :

```typescript
@Public()
@RateLimit({
  defaultTier: { name: 'free',    limit: 10,  burst: 20  },
  tiers:       { premium:        { limit: 100, burst: 150 } },
  window:      60_000,
})
async searchDocuments(query: string) { /* … */ }
```

La définition réelle de `RateLimitConfig` se trouve dans
`@omnitron-dev/titan/netron/auth/rate-limiter.ts`.

Ce décorateur ENREGISTRE la limite : il écrit des métadonnées que la couche
d'autorisation de Netron lit. Un second décorateur portant le même nom, exporté
par `@omnitron-dev/titan-ratelimit`, ENVELOPPE la méthode et applique lui-même
la limite. On les distingue par leur chemin d'import et par leurs options —
`window` ici, `windowMs` là-bas — de sorte qu'une pile qui les mélange compile
tout en produisant un comportement différent de ce qu'elle laisse penser à la
lecture.

→ [titan-ratelimit](../modules/ratelimit.mdx)

### `@Cache(config)` {#cacheconfig}

Met en cache le résultat de la méthode. La forme :

```typescript
@Public()
@Cache({
  ttl:          30_000,                          // ms
  keyGenerator: (args) => `user:${args[0]}`,     // optional; default uses args hash
  invalidateOn: ['user:updated'],                // events that bust this cache
  maxSize:      1_000,
})
async findById(id: string) { /* … */ }
```

→ [titan-cache](../modules/cache.mdx)

### `@Validate({ input, output })` et `@Contract(contract)` {#validateschema-options-and-contractcontract}

Valident les entrées (et éventuellement les sorties) à l'aide de schémas Zod.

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

`@Validate` est un décorateur de **méthode**. Il attend un objet d'options
`MethodContract` (`{ input?, output?, errors?, stream?, options? }`) composé de
schémas Zod — pas un schéma brut, et ce n'est pas un décorateur de paramètre.

Autres décorateurs de validation : `ValidateInput`, `ValidateOutput`,
`NoValidation`, `Contracts` (au niveau de la classe), `contract` (constructeur).

→ [Validation](../validation/overview.md)

## Niveau méthode — utilitaires {#method-level--utilities}

### `@Memoize()` {#memoize}

Mémoïsation par instance des résultats d'une méthode, indexée par
`JSON.stringify` des arguments. Uniquement en mémoire ; sa durée de vie suit
celle de l'instance.

```typescript
@Memoize()
private computeHash(input: string) { /* … */ }
```

### `@Retry({ attempts?, delay? })` {#retry-attempts-delay-}

Réessaie d'exécuter la méthode en cas d'échec avec un délai **fixe** entre les
tentatives. `attempts` vaut `3` par défaut, et `delay` `1000` ms.

```typescript
@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() { /* … */ }
```

Pour un délai exponentiel et des décisions guidées par un classifieur, utilisez
l'utilitaire `computeBackoff` dans `@omnitron-dev/titan/utils` avec votre
propre boucle de reprise. Consultez
[Résilience / Nouvelles tentatives](../resilience/retry.md).

### `@Deprecated({ message?, version? })` {#deprecated-message-version-}

Marque la méthode comme dépréciée. Métadonnée uniquement ; le framework n'émet
pas d'avertissement dans les journaux.

```typescript
@Deprecated({ message: 'Use findById instead', version: '2.0.0' })
async getUser(id: string) { /* … */ }
```

### `@Timeout({ ms })`, `@Retryable(...)`, `@Log({...})`, `@Monitor({...})` {#timeout-ms--retryable-log-monitor}

Intercepteurs utilitaires supplémentaires dans
`@omnitron-dev/titan/decorators/utility.ts`. Moins utilisés ; consultez le code
source pour connaître les signatures actuelles.

## Niveau paramètre {#parameter-level}

### `@Inject(token)` {#injecttoken}

Spécifie le jeton DI pour ce paramètre. Requis pour les jetons symboliques et
les multi-jetons ; facultatif pour les jetons de classe (détectés
automatiquement à partir des métadonnées du constructeur).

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

Injectent tous les fournisseurs enregistrés sous un multi-jeton.

### `@Value(path, default?)`, `@InjectEnv(key, default?)`, `@InjectConfig(path)` {#valuepath-default-injectenvkey-default-injectconfigpath}

Injectent des valeurs depuis des sources de configuration. `@Value` résout via
un arbre de configuration ; `@InjectEnv` lit `process.env` ; `@InjectConfig` lit
via `ConfigService` (voir [Configuration](../configuration/overview.md)).

### `@Lazy(tokenFactory)` {#lazytokenfactory}

Injecte un jeton résolu de manière paresseuse lors de sa première utilisation.
Sert à rompre les dépendances circulaires.

→ [Dépendances circulaires](../di/circular-dependencies.md)

## Décorateurs de cycle de vie {#lifecycle-decorators}

### `@PostConstruct()`, `@PreDestroy()` {#postconstruct-predestroy}

Marquent les méthodes exécutées pendant les phases de cycle de vie `onInit` /
`onDestroy`.

```typescript
@PostConstruct()
async warm() { /* … */ }

@PreDestroy()
async drain() { /* … */ }
```

Équivalent à l'implémentation des interfaces `OnInit` / `OnDestroy`. Consultez
[Décorateurs de cycle de vie](./lifecycle.md).

## Ordre des décorateurs {#decorator-order}

Lors de l'empilement de décorateurs, l'ordre de déclaration va **de l'extérieur
vers l'intérieur** ; à l'appel, l'exécution s'effectue **de l'intérieur vers
l'extérieur** :

```typescript
@Public()                                              //  ← outer
@Auth({ roles: ['admin'] })                            //
@RateLimit({ limit: 10, window: 60_000 })              //
@Validate({ input: InputSchema })                      //  ← inner, runs first
async dangerousOp(input: Input) { /* … */ }
```

→ Consultez [Traits de méthode](./method-traits.md) pour les bonnes pratiques
d'empilement.

## Anti-patterns {#anti-patterns}

- **Décorer des méthodes privées avec `@Public`.** Les méthodes privées ne sont
  pas destinées à être appelées de l'extérieur ; les rendre appelables par RPC
  constitue un risque de sécurité.
- **Configuration en ligne ou décorateurs séparés.** `@Public({ auth: …,
  rateLimit: …, cache: … })` équivaut à empiler `@Public() @Auth(…)
  @RateLimit(…) @Cache(…)`. Choisissez un style par projet et tenez-vous-y.
- **Utiliser `@Memoize` pour du cache partagé entre instances.** La
  mémoïsation est propre à chaque instance. Pour un cache partagé entre appels
  et clients, utilisez `@Cache`.
- **Décorer des constructeurs.** Les décorateurs placés sur les constructeurs ne
  font rien dans Titan : le framework lit les décorateurs de niveau classe, pas
  ceux de niveau constructeur. Déplacez les métadonnées sur la classe.
