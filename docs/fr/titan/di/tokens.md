---
sidebar_position: 4
id: "fr/titan/di/tokens"
slug: "/fr/docs/titan/di/tokens"
title: "Jetons"
description: "Classe, symbole, multi-, paresseux, asynchrone, optionnel, configuration, flux — la famille des jetons."
locale: "fr"
canonicalId: "titan/di/tokens"
canonicalSha256: "9765d2fbebc03952"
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

## Interface des jetons {#token-interface}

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

### Jeton de symbole — `createToken<T>(name)` {#symbol-token--createtokentname}

```typescript
interface ILogger { info(msg: string): void; }
const LOGGER = createToken<ILogger>('Logger');

container.register(LOGGER, { useClass: ConsoleLogger });
const logger = container.resolve(LOGGER);  // ILogger
```

Le nom sert à la fois d'étiquette de débogage **et** de clé de registre : `createToken` met en cache par nom dans un registre global au processus, de sorte que deux appels à `createToken('Logger')` (sans métadonnées) renvoient la **même** instance de jeton. Les jetons restent comparés par identité de `symbol` à l'exécution — le registre garantit simplement que cette identité est partagée pour un nom donné.

À utiliser pour : les interfaces, les ensembles de configuration, les types tiers.

### Multi-jeton — `createMultiToken<T>(name)` {#multi-token--createmultitokentname}

```typescript
const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator }, { multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator }, { multi: true });

const validators = container.resolveAll(VALIDATORS);  // IValidator[]
```

Utilisez `resolveAll(token)` (ou `@InjectAll(token)` depuis `@omnitron-dev/titan/decorators`) — `container.resolve(VALIDATORS)` ne renvoie que le premier fournisseur. À utiliser pour : l'enregistrement de greffons, les chaînes de middlewares, les validateurs. Voir [Multi-injection](./multi-injection.md).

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

Marque le jeton comme paresseux (`isLazy: true`) ; associez-le à `container.resolveLazy(AUTH)` pour différer la construction jusqu'à la première utilisation. Utile pour briser les graphes d'importations circulaires. Voir [Dépendances circulaires](./circular-dependencies.md).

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

Un jeton typé dédié aux ensembles de configuration, transportant les métadonnées optionnelles `validate` et `defaults` pour les consommateurs qui lisent les définitions de jetons de configuration.

### Jeton de flux — `createStreamToken<T>(name)` {#stream-token--createstreamtokentname}

Un jeton destiné aux flux de valeurs (itérables asynchrones). Utilisé dans les modèles avancés où le fournisseur produit des données en continu.

### Jeton à portée — `createScopedToken<T>(name, scope)` {#scoped-token--createscopedtokentname-scope}

Attache un champ de métadonnées `scope` au jeton à des fins de documentation et d'inspection (`RegistrationService` n'applique pas `token.scope` automatiquement — définissez `scope` sur la définition du fournisseur, via `@Injectable({ scope })` ou dans les options d'enregistrement pour imposer une portée de cycle de vie).

## Utilitaire classe → jeton {#class--token-helper}

```typescript
const token = tokenFromClass(UsersService);
// Equivalent to using UsersService directly as the token,
// but returns the canonical Token<UsersService> object.
```

Utile lorsque vous devez transmettre le jeton (journaux, messages d'erreur) sans le dériver à nouveau de la classe.

## Injection de jetons {#injecting-tokens}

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

Les jetons de classe ne nécessitent pas `@Inject` — Titan utilise les métadonnées de constructeur émises par TypeScript. Les jetons basés sur des symboles nécessitent toujours `@Inject`, car TypeScript ne peut pas les émettre.

## Unicité des jetons {#token-uniqueness}

Les jetons sont comparés par identité de `symbol` à l'exécution, et `createToken` adosse cette identité à un registre global au processus indexé par nom : deux appels à `createToken('Logger')` (sans métadonnées) renvoient le **même** jeton. Le passage de métadonnées contourne le cache et produit un jeton neuf, non mis en cache.

Par souci de clarté, déclarez tout de même un jeton partagé une seule fois dans un module partagé et importez-le partout, plutôt que de compter sur le registre par nom pour réconcilier des jetons créés indépendamment.

## Conventions de nommage des jetons {#token-naming-conventions}

| Convention          | Exemple                                     |
| ------------------- | ------------------------------------------- |
| `SCREAMING_SNAKE`   | `LOGGER`, `API_KEY`, `DB_POOL`              |
| Nom descriptif      | `'Logger'`, `'DatabasePool'`                |
| Suffixe `_TOKEN`    | `LOGGER_TOKEN` (modules de l'écosystème)    |
| Suffixe `_OPTIONS`  | `LOGGER_OPTIONS`, `CACHE_OPTIONS`           |

Les modules de l'écosystème (`titan-cache`, `titan-redis`, etc.) utilisent systématiquement le suffixe `_TOKEN` pour leurs jetons exportés.

## Anti-patrons {#anti-patterns}

- **Jetons sous forme de chaîne ou de symbole nu.** Bien que `ServiceIdentifier<T>` accepte les jetons `string` et `symbol` bruts à la compilation et à l'exécution, les chaînes nues ne portent aucun type de valeur fantôme et favorisent les collisions silencieuses dues aux fautes de frappe. Privilégiez `createToken<T>(name)` pour disposer d'une identité typée.
- **Jetons déclarés dans le fichier d'implémentation.** Un consommateur qui injecte `LOGGER` ne devrait pas avoir à importer l'implémentation uniquement pour obtenir le jeton. Placez les jetons dans un fichier séparé (ou un fichier baril `*.tokens.ts`) que l'implémentation importe également.
- **Recréation de jetons sur les sites de consommation.** Bien que `createToken` réconcilie les noms nus via son registre global, dériver à nouveau un jeton à chaque point d'appel est fragile (une faute de frappe ou tout argument de métadonnées brise l'identité). Importez toujours la même instance de jeton.
