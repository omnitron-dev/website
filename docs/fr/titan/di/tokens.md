---
sidebar_position: 4
id: "fr/titan/di/tokens"
slug: "/fr/docs/titan/di/tokens"
title: "Jetons"
description: "Classe, symbole, multi, paresseux, asynchrone, optionnel, configuration, flux : la famille des jetons."
locale: "fr"
canonicalId: "titan/di/tokens"
canonicalSha256: "bef9f4e5b56d1a44"
---

# Jetons {#tokens}

Un jeton est la clé utilisée par le conteneur pour rechercher un fournisseur. Nexus propose une riche famille de constructeurs de jetons adaptés à différents cas d'usage.

```typescript
import {
  createToken,
  createMultiToken,
  createLazyToken,
  createOptionalToken,
  createAsyncToken,
  createConfigToken,
  createScopedToken,
  createStreamToken,
  isToken,
  isMultiToken,
  isOptionalToken,
  tokenFromClass,
  getTokenName,
} from '@omnitron-dev/titan/nexus';
```

## Interface du jeton {#token-interface}

Chaque jeton implémente :

```typescript
interface Token<T = any> {
  readonly id:       symbol;
  readonly name:     string;
  readonly metadata: TokenMetadata;
  readonly type?:    T;
  toString(): string;
}
```

Le type fantôme `type?: T` porte le type de la valeur pour la vérification à la compilation ; à l'exécution, les jetons sont mis en correspondance par égalité de référence (identité = symbole `id`).

## Types de jetons {#token-kinds}

### Jeton de classe — la classe elle-même {#class-token--the-class-itself}

```typescript
@Service({ name: 'users' })
class UsersService {}

container.resolve(UsersService);    // class is the token
```

Lorsque vous disposez d'une classe concrète, la classe **est** le jeton. C'est la forme idiomatique pour les classes de service.

### Jeton de symbole — `createToken<T>(name)` {#symbol-token--createtokentname}

```typescript
interface ILogger { info(msg: string): void; }
const LOGGER = createToken<ILogger>('Logger');

container.register(LOGGER, { useClass: ConsoleLogger });
const logger = container.resolve(LOGGER);  // ILogger
```

Le nom sert à la fois d'étiquette de débogage **et** de clé de registre : `createToken` met en cache par nom dans un registre global au processus, de sorte que deux appels à `createToken('Logger')` (sans métadonnées) renvoient la **même** instance de jeton. Les jetons sont toujours mis en correspondance par identité de `symbol` à l'exécution — le registre garantit simplement que cette identité est partagée pour un nom donné.

Cas d'usage : interfaces, ensembles de configuration, types tiers.

### Multi-jeton — `createMultiToken<T>(name)` {#multi-token--createmultitokentname}

```typescript
const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator }, { multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator }, { multi: true });

const validators = container.resolveAll(VALIDATORS);  // IValidator[]
```

Utilisez `resolveAll(token)` (ou `@InjectAll(token)` depuis `@omnitron-dev/titan/decorators`) — `container.resolve(VALIDATORS)` ne renvoie que le premier fournisseur. Cas d'usage : enregistrement de plugins, chaînes de middlewares, validateurs.
Voir [Injection multiple](./multi-injection.md).

### Jeton optionnel — `createOptionalToken<T>(name)` {#optional-token--createoptionaltokentname}

```typescript
const METRICS = createOptionalToken<IMetrics>('Metrics');

@Service({ name: 'users' })
class UsersService {
  constructor(@Inject(METRICS) private readonly metrics?: IMetrics) {}
  // metrics is undefined if no provider was registered.
}
```

`isOptionalToken(token)` permet de les distinguer à l'exécution.

### Jeton paresseux — `createLazyToken<T>(name, metadata?)` {#lazy-token--createlazytokentname-metadata}

```typescript
const AUTH = createLazyToken<AuthService>('Auth');
```

Marque le jeton comme paresseux (`isLazy: true`) ; associez-le à `container.resolveLazy(AUTH)` pour différer la construction jusqu'à la première utilisation.
Utile pour rompre les graphes d'imports circulaires. Voir
[Dépendances circulaires](./circular-dependencies.md).

### Jeton asynchrone — `createAsyncToken<T>(name)` {#async-token--createasynctokentname}

```typescript
const REMOTE = createAsyncToken<RemoteService>('Remote');

container.register(REMOTE, {
  useFactory: async () => connectRemote(),
  async:      true,
});

const remote = await container.resolveAsync(REMOTE);
```

### Jeton de configuration — `createConfigToken<T>(name, { validate?, defaults? })` {#config-token--createconfigtokentname--validate-defaults-}

Un jeton typé spécialement conçu pour les ensembles de configuration. Le module `@omnitron-dev/titan/module/config` les utilise en interne.

### Jeton de flux — `createStreamToken<T>(name)` {#stream-token--createstreamtokentname}

Un jeton pour les valeurs en flux continu (itérables asynchrones). Utilisé dans des schémas avancés où le fournisseur produit des données en continu.

### Jeton à portée — `createScopedToken<T>(name, scope)` {#scoped-token--createscopedtokentname-scope}

Intègre une portée par défaut dans le jeton ; les fournisseurs enregistrés auprès de lui héritent de cette portée, sauf surcharge explicite.

## Assistant classe → jeton {#class--token-helper}

```typescript
const token = tokenFromClass(UsersService);
// Equivalent to using UsersService directly as the token,
// but returns the canonical Token<UsersService> object.
```

Utile lorsque vous devez transmettre le jeton (journaux, messages d'erreur) sans avoir à le dériver à nouveau de la classe.

## Injecter des jetons {#injecting-tokens}

Dans une classe, utilisez `@Inject(TOKEN)` pour les jetons qui ne sont pas des classes :

```typescript
import { Inject } from '@omnitron-dev/titan';
import { InjectAll } from '@omnitron-dev/titan/decorators';

@Service({ name: 'users' })
class UsersService {
  constructor(
    @Inject(LOGGER)        private readonly logger:     ILogger,
    @InjectAll(VALIDATORS) private readonly validators: IValidator[],
    @Inject(Database)      private readonly db:         Database,  // class token
  ) {}
}
```

Les jetons de classe n'ont pas besoin de `@Inject` — Titan utilise les métadonnées de constructeur émises par TypeScript. Les jetons basés sur des symboles nécessitent toujours `@Inject`, car TypeScript ne peut pas les émettre.

## Unicité des jetons {#token-uniqueness}

Les jetons sont mis en correspondance par identité de `symbol` à l'exécution, et `createToken` adosse cette identité à un registre global au processus indexé par nom : deux appels à `createToken('Logger')` (sans métadonnées) renvoient le **même** jeton. Passer des métadonnées contourne le cache et génère un nouveau jeton non mis en cache.

Pour plus de clarté, déclarez toujours un jeton partagé une seule fois dans un module partagé et importez-le partout, plutôt que de vous reposer sur le registre par nom pour réconcilier des jetons créés indépendamment.

## Conventions de nommage des jetons {#token-naming-conventions}

| Convention          | Exemple                                      |
| ------------------- | -------------------------------------------- |
| `SCREAMING_SNAKE`   | `LOGGER`, `API_KEY`, `DB_POOL`               |
| Nom descriptif      | `'Logger'`, `'DatabasePool'`                 |
| Suffixe `_TOKEN`    | `LOGGER_TOKEN` (modules de l'écosystème)     |
| Suffixe `_OPTIONS`  | `LOGGER_OPTIONS`, `CACHE_OPTIONS`            |

Les modules de l'écosystème (`titan-cache`, `titan-redis`, etc.) utilisent systématiquement le suffixe `_TOKEN` pour leurs jetons exportés.

## Anti-modèles {#anti-patterns}

- **Jetons sous forme de chaîne de caractères ou de symbole brut.** Bien que `ServiceIdentifier<T>` accepte des jetons `string` et `symbol` bruts à la compilation et à l'exécution, les chaînes brutes ne portent aucun type de valeur fantôme et exposent à des collisions silencieuses dues à des fautes de frappe. Préférez `createToken<T>(name)` pour disposer d'une identité typée.
- **Jetons déclarés dans le fichier d'implémentation.** Un consommateur qui injecte `LOGGER` ne devrait pas avoir à importer l'implémentation uniquement pour obtenir le jeton. Placez les jetons dans un fichier séparé (ou un fichier barrel `*.tokens.ts`) que l'implémentation importe également.
- **Recréer des jetons aux points de consommation.** Bien que `createToken` réconcilie les noms bruts via son registre global, dériver à nouveau un jeton à chaque point d'appel est fragile (une faute de frappe ou un argument de métadonnées brise l'identité). Importez toujours la même instance de jeton.
