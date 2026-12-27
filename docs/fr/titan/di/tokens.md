---
sidebar_position: 4
id: "fr/titan/di/tokens"
slug: "/fr/docs/titan/di/tokens"
title: "Jetons"
description: "Classe, symbole, multi-, différé, asynchrone, optionnel, configuration, flux — la famille des jetons."
locale: "fr"
canonicalId: "titan/di/tokens"
canonicalSha256: "b2d4b07cb53edce3"
---

# Jetons {#tokens}

Un jeton est la clé utilisée par le conteneur pour rechercher un fournisseur. Nexus fournit une riche famille de constructeurs de jetons adaptés à différents cas d'usage.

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

## Interface d'un jeton {#token-interface}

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

La propriété fantôme `type?: T` porte le type de la valeur pour la vérification à la compilation ; à l'exécution, les jetons sont comparés par égalité de référence (identité = symbole `id`).

## Types de jetons {#token-kinds}

### Jeton de classe — la classe elle-même {#class-token--the-class-itself}

```typescript
@Service({ name: 'users' })
class UsersService {}

container.resolve(UsersService);    // class is the token
```

Lorsque vous disposez d'une classe concrète, la classe **est** le jeton. C'est la forme idiomatique pour les classes de service.

### Jeton symbole — `createToken<T>(name)` {#symbol-token--createtokentname}

```typescript
interface ILogger { info(msg: string): void; }
const LOGGER = createToken<ILogger>('Logger');

container.register(LOGGER, { useClass: ConsoleLogger });
const logger = container.resolve(LOGGER);  // ILogger
```

Le nom sert à la fois d'étiquette de débogage **et** de clé de registre : `createToken` met en cache par nom dans un registre global au processus, si bien que deux appels à `createToken('Logger')` (sans métadonnées) retournent la **même** instance de jeton. Les jetons restent comparés par identité de `symbol` à l'exécution — le registre garantit simplement que cette identité est partagée pour un nom donné.

À utiliser pour : les interfaces, les groupes de configuration, les types tiers.

### Multi-jeton — `createMultiToken<T>(name)` {#multi-token--createmultitokentname}

```typescript
const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator,    multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator, multi: true });

container.resolve(VALIDATORS);  // IValidator[]
```

À utiliser pour : l'enregistrement de plugins, les chaînes de middlewares, les validateurs. Voir
[Injection multiple](./multi-injection.md).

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

### Jeton différé — `createLazyToken<T>(name, metadata?)` {#lazy-token--createlazytokentname-metadata}

```typescript
const AUTH = createLazyToken<AuthService>('Auth');
```

Marque le jeton comme différé (`isLazy: true`) ; associez-le à
`container.resolveLazy(AUTH)` pour reporter la construction jusqu'à la première utilisation.
Utile pour casser les graphes d'imports circulaires. Voir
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

Un jeton typé dédié aux groupes de configuration. Le module
`@omnitron-dev/titan/module/config` les utilise en interne.

### Jeton de flux — `createStreamToken<T>(name)` {#stream-token--createstreamtokentname}

Un jeton destiné aux valeurs en flux (itérables asynchrones). Utilisé dans des schémas
avancés où le fournisseur produit des données en continu.

### Jeton à portée — `createScopedToken<T>(name, scope)` {#scoped-token--createscopedtokentname-scope}

Intègre une portée par défaut dans le jeton ; les fournisseurs enregistrés avec ce
jeton héritent de cette portée, sauf surcharge explicite.

## Utilitaire classe → jeton {#class--token-helper}

```typescript
const token = tokenFromClass(UsersService);
// Equivalent to using UsersService directly as the token,
// but returns the canonical Token<UsersService> object.
```

Pratique lorsque vous devez faire circuler le jeton (journaux, messages d'erreur)
sans le dériver à nouveau depuis la classe.

## Injecter des jetons {#injecting-tokens}

Dans une classe, utilisez `@Inject(TOKEN)` pour les jetons qui ne sont pas des classes :

```typescript
import { Inject } from '@omnitron-dev/titan';

@Service({ name: 'users' })
class UsersService {
  constructor(
    @Inject(LOGGER)     private readonly logger:     ILogger,
    @Inject(VALIDATORS) private readonly validators: IValidator[],
    @Inject(Database) private readonly db: Database,  // class token
  ) {}
}
```

Les jetons de classe ne nécessitent pas `@Inject` — Titan exploite les métadonnées de
constructeur émises par TypeScript. Les jetons basés sur des symboles nécessitent toujours `@Inject`,
car TypeScript ne peut pas les émettre.

## Unicité des jetons {#token-uniqueness}

Les jetons sont comparés par identité de `symbol` à l'exécution, et `createToken`
s'appuie sur un registre global au processus indexé par nom : deux appels à
`createToken('Logger')` (sans métadonnées) retournent le **même** jeton.
Passer des métadonnées contourne le cache et produit un nouveau jeton
non mis en cache.

Par souci de clarté, déclarez tout de même un jeton partagé une seule fois dans un module partagé et
importez-le partout, plutôt que de compter sur le registre par nom pour
réconcilier des jetons créés indépendamment.

## Conventions de nommage des jetons {#token-naming-conventions}

| Convention          | Exemple                               |
| ------------------- | ------------------------------------- |
| `SCREAMING_SNAKE`   | `LOGGER`, `API_KEY`, `DB_POOL`        |
| Nom descriptif      | `'Logger'`, `'DatabasePool'`          |
| Suffixe `_TOKEN`    | `LOGGER_TOKEN` (modules de l'écosystème) |
| Suffixe `_OPTIONS`  | `LOGGER_OPTIONS`, `CACHE_OPTIONS`     |

Les modules de l'écosystème (`titan-cache`, `titan-redis`, etc.) utilisent
systématiquement le suffixe `_TOKEN` pour leurs jetons exportés.

## Anti-patrons {#anti-patterns}

- **Jetons sous forme de chaînes.** Certains frameworks d'injection de dépendances acceptent `'logger'` comme
  jeton ; ce n'est pas le cas de Nexus. Utilisez `createToken` pour disposer d'une identité typée.
- **Jetons déclarés dans le fichier d'implémentation.** Un consommateur qui
  injecte `LOGGER` ne devrait pas avoir à importer l'implémentation
  juste pour obtenir le jeton. Placez les jetons dans un fichier séparé (ou un
  fichier barrel `*.tokens.ts`) que l'implémentation importe également.
- **Recréer des jetons aux points d'utilisation.** Bien que `createToken`
  réconcilie les noms simples via son registre global, redériver un
  jeton à chaque appel reste fragile (une faute de frappe, ou tout argument de métadonnées,
  brise l'identité). Importez toujours la même instance de jeton.
