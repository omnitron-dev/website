---
sidebar_position: 4
id: "fr/titan/modules-system/authoring-modules"
slug: "/fr/docs/titan/modules-system/authoring-modules"
title: "Créer un module"
description: "Comment concevoir, empaqueter et publier un module Titan pour le partager avec la communauté."
locale: "fr"
canonicalId: "titan/modules-system/authoring-modules"
canonicalSha256: "48270133ead9aeb2"
---

# Créer un module {#authoring-a-module}

Voici la méthode de référence pour concevoir un module Titan. Chaque
paquet officiel `titan-*` est bâti sur ce modèle, et tout module
communautaire digne d'être adopté suit la même structure.

L'objectif est d'obtenir **un module qui ressemble à un module officiel et
se comporte comme tel** : des options `forRoot` typées, des services
sensibles au cycle de vie, des jetons exportés, le tout documenté selon
le même format et prêt à être intégré dans une application existante sans
mauvaise surprise.

## Ce que signifie « un module » dans Titan {#what-a-module-means-in-titan}

Un module est une classe munie d'un décorateur `@Module` qui :

1. **Déclare des fournisseurs (`providers`)** — les services qu'il
   apporte au conteneur.
2. **Déclare des exports (`exports`)** — les fournisseurs visibles par
   les modules qui l'importent.
3. **Fournit éventuellement une méthode statique `forRoot` (et
   `forRootAsync`)** qui retourne un `DynamicModule`, configurant ses
   fournisseurs à partir d'options passées par l'appelant.

Ce modèle permet à chaque application Titan de composer son ensemble de
modules avec la configuration dont elle a besoin — même code, liaisons
différentes.

## Squelette du paquet {#package-skeleton}

Partez de cette arborescence :

:::filetree{title="my-titan-foo/"}
- `src/`
  - `foo.module.ts` — la classe @Module + forRoot
  - `foo.service.ts` — le service principal exposé aux consommateurs
  - `foo.types.ts` — les types publics (options, interfaces)
  - `foo.tokens.ts` — les jetons d'injection de dépendances pour chaque export
  - `foo.decorators.ts` — optionnel : les décorateurs si nécessaire
  - `index.ts` — le fichier barrel public
- `package.json`
- `tsconfig.json`
- `README.md`
:::

### L'essentiel de `package.json` {#packagejson-essentials}

```json
{
  "name": "@your-scope/titan-foo",
  "version": "0.1.0",
  "type": "module",
  "main": "dist/index.js",
  "types": "dist/index.d.ts",
  "exports": {
    ".": { "types": "./dist/index.d.ts", "default": "./dist/index.js" }
  },
  "peerDependencies": {
    "@omnitron-dev/titan": "^0.1.0"
  },
  "scripts": {
    "build": "tsc -p tsconfig.json"
  }
}
```

Déclarez **toujours** `@omnitron-dev/titan` en tant que `peerDependency` —
jamais en tant que dépendance classique. Sinon, le consommateur se
retrouve avec deux exemplaires du framework et l'injection de dépendances
échoue silencieusement.

## Étape 1 — définir l'interface d'options {#step-1--define-the-options-interface}

La méthode `forRoot` de chaque module accepte un unique objet d'options.
Placez cette interface dans `*.types.ts` :

```typescript
// src/foo.types.ts

export interface IFooModuleOptions {
  /** Required: API key for the upstream service */
  apiKey: string;

  /** Optional: request timeout in milliseconds */
  timeoutMs?: number;

  /** Optional: enable verbose logging */
  debug?: boolean;

  /** Optional: make module global */
  isGlobal?: boolean;
}

import type { ModuleAsyncOptions, AsyncOptionsFactory } from '@omnitron-dev/titan/nexus';

export interface IFooOptionsFactory extends AsyncOptionsFactory<IFooModuleOptions> {
  createOptions(): Promise<IFooModuleOptions> | IFooModuleOptions;
}

export interface IFooModuleAsyncOptions extends ModuleAsyncOptions<IFooModuleOptions, IFooOptionsFactory> {}
```

Conventions de nommage :

- Nom de l'interface = `I` + nom du module + `ModuleOptions`
- Variante asynchrone = même nom + `Async`
- Chaque champ documenté avec JSDoc
- Les champs optionnels se terminent par `?` ; les champs obligatoires n'en ont pas

## Étape 2 — définir les jetons d'injection de dépendances {#step-2--define-the-di-tokens}

```typescript
// src/foo.tokens.ts

import { createToken } from '@omnitron-dev/titan/nexus';
import type { FooService } from './foo.service.js';
import type { IFooModuleOptions } from './foo.types.js';

export const FOO_SERVICE_TOKEN = createToken<FooService>('FooService');
export const FOO_OPTIONS_TOKEN = createToken<IFooModuleOptions>('FooOptions');
```

Les jetons sont placés dans leur propre fichier afin que les
consommateurs puissent les importer sans embarquer l'implémentation.

## Étape 3 — écrire le service {#step-3--write-the-service}

```typescript
// src/foo.service.ts

import { Injectable, Inject } from '@omnitron-dev/titan';
import { LOGGER_SERVICE_TOKEN, type ILoggerModule }
  from '@omnitron-dev/titan/module/logger';
import { FOO_OPTIONS_TOKEN } from './foo.tokens.js';
import type { IFooModuleOptions } from './foo.types.js';

@Injectable()
export class FooService {
  private readonly logger;

  constructor(
    @Inject(FOO_OPTIONS_TOKEN)        private readonly options: IFooModuleOptions,
    @Inject(LOGGER_SERVICE_TOKEN)     loggerModule: ILoggerModule,
  ) {
    this.logger = loggerModule.child({ context: 'FooService' });
  }

  async fetch(path: string): Promise<unknown> {
    if (this.options.debug) {
      this.logger.debug({ path }, 'fetch');
    }
    // …actual work using this.options.apiKey, this.options.timeoutMs
    return { path };
  }

  // Lifecycle hooks — implement if the service holds external state
  async onInit(): Promise<void> {
    // E.g. validate credentials before serving traffic
  }

  async onDestroy(): Promise<void> {
    // E.g. close connections / drain queues
  }
}
```

**Conventions clés :**

- `@Injectable()` pour que le conteneur puisse le résoudre.
- Injectez le groupe d'options via le jeton dédié ; n'injectez
  **jamais** `IFooModuleOptions` directement.
- Injectez le logger afin que les consommateurs puissent suivre ce que
  fait votre module.
- Implémentez les hooks de cycle de vie des fournisseurs (`OnInit`,
  `OnDestroy` / `dispose`) sur vos services s'ils détiennent des
  ressources, ainsi que les hooks de module (`onStart`, `onStop`) sur
  votre classe `@Module` (`IModule`) lorsque le module gère des cycles de
  vie externes.

## Étape 4 — écrire la classe du module {#step-4--write-the-module-class}

```typescript
// src/foo.module.ts

import { Module, type DynamicModule } from '@omnitron-dev/titan';
import { createAsyncOptionsProvider } from '@omnitron-dev/titan/nexus';
import { FOO_SERVICE_TOKEN, FOO_OPTIONS_TOKEN } from './foo.tokens.js';
import { FooService } from './foo.service.js';
import type { IFooModuleOptions, IFooModuleAsyncOptions } from './foo.types.js';

@Module({})
export class TitanFooModule {
  /**
   * Configure FooModule with static options.
   */
  static forRoot(options: IFooModuleOptions): DynamicModule {
    return {
      module: TitanFooModule,
      global: options.isGlobal,
      providers: [
        { provide: FOO_OPTIONS_TOKEN, useValue: options },
        { provide: FOO_SERVICE_TOKEN, useClass: FooService },
      ],
      exports: [FOO_SERVICE_TOKEN],
    };
  }

  /**
   * Configure FooModule with async options — supports `useFactory`,
   * `useClass`, and `useExisting` via `createAsyncOptionsProvider`.
   */
  static forRootAsync(options: IFooModuleAsyncOptions): DynamicModule {
    return {
      module: TitanFooModule,
      global: options.isGlobal,
      imports: options.imports,
      providers: [
        ...createAsyncOptionsProvider(FOO_OPTIONS_TOKEN, options),
        { provide: FOO_SERVICE_TOKEN, useClass: FooService },
      ],
      exports: [FOO_SERVICE_TOKEN],
    };
  }
}
```

**`@Module({})` est volontairement vide** sur la classe — les méthodes
`forRoot`/`forRootAsync` produisent un `DynamicModule` au moment de
l'appel, contenant la liste effective des fournisseurs.

## Étape 5 — écrire le fichier barrel public {#step-5--write-the-public-barrel}

```typescript
// src/index.ts

export { TitanFooModule } from './foo.module.js';
export { FooService } from './foo.service.js';
export type {
  IFooModuleOptions,
  IFooModuleAsyncOptions,
} from './foo.types.js';
export {
  FOO_SERVICE_TOKEN,
  FOO_OPTIONS_TOKEN,
} from './foo.tokens.js';

// Decorators, if any:
// export { Foo } from './foo.decorators.js';
```

N'exportez que ce qui est réellement public. Les utilitaires internes
restent non exportés.

## Étape 6 — rédiger le README destiné aux utilisateurs {#step-6--write-the-consumer-facing-readme}

Le README constitue le contrat public. Utilisez ce squelette (le même
format que celui utilisé par tous les modules officiels) :

```markdown
# @your-scope/titan-foo

> One-sentence description.

## Install

\`\`\`bash
pnpm add @your-scope/titan-foo @omnitron-dev/titan
\`\`\`

## Quickstart

\`\`\`typescript
import { TitanFooModule } from '@your-scope/titan-foo';

@Module({
  imports: [TitanFooModule.forRoot({ apiKey: env.FOO_API_KEY })],
})
class AppModule {}
\`\`\`

## Options

| Option       | Type     | Default | Description |
| ------------ | -------- | ------- | ----------- |
| `apiKey`     | string   | —       | …           |
| `timeoutMs`  | number   | 5000    | …           |

## Services

| Class         | Token                  | Purpose |
| ------------- | ---------------------- | ------- |
| `FooService`  | `FOO_SERVICE_TOKEN`    | …       |

## Lifecycle

…

## Anti-patterns

…
```

## Optionnel — modèles d'options asynchrones {#optional--async-options-patterns}

Pour les modules dont les options doivent être chargées depuis
`ConfigModule` ou une autre source asynchrone, `forRootAsync` prend en
charge plusieurs fabriques :

### `useFactory` (le plus courant) {#usefactory-most-common}

```typescript
TitanFooModule.forRootAsync({
  imports: [ConfigModule],
  useFactory: (config: ConfigService) => ({
    apiKey: config.get('foo.apiKey'),
  }),
  inject: [ConfigService],
})
```

### `useClass` — pour les fabriques ayant leurs propres dépendances {#useclass--for-factories-with-their-own-dependencies}

```typescript
@Injectable()
export class FooOptionsFactory implements IFooOptionsFactory {
  constructor(private readonly config: ConfigService) {}

  createOptions(): IFooModuleOptions {
    return { apiKey: this.config.get('foo.apiKey') };
  }
}

TitanFooModule.forRootAsync({
  imports: [ConfigModule],
  useClass: FooOptionsFactory,
})
```

### `useExisting` — lorsque la classe de fabrique est déjà fournie {#useexisting--when-the-factory-class-is-already-provided}

```typescript
TitanFooModule.forRootAsync({
  useExisting: SomeExistingFactory,
})
```

## Optionnel — décorateurs {#optional--decorators}

Si votre module tire parti d'un décorateur (par exemple `@FooCache`,
`@FooLog`), placez-le dans `src/foo.decorators.ts` :

```typescript
// src/foo.decorators.ts

import { Inject } from '@omnitron-dev/titan';
import { FOO_SERVICE_TOKEN } from './foo.tokens.js';

export const InjectFoo = () => Inject(FOO_SERVICE_TOKEN);
```

Ou pour des décorateurs au niveau des méthodes, suivez le modèle
`createMethodInterceptor` issu de `@omnitron-dev/titan/decorators`.

## Optionnel — indicateur de santé {#optional--health-indicator}

Si votre module communique avec une dépendance externe, fournissez un
indicateur de santé afin que les consommateurs puissent l'enregistrer
avec [`titan-health`](../modules/health.mdx) :

```typescript
// src/foo.health.ts

import { Injectable } from '@omnitron-dev/titan';
import type { IHealthIndicator, HealthIndicatorResult }
  from '@omnitron-dev/titan-health';

@Injectable()
export class FooHealthIndicator implements IHealthIndicator {
  name = 'foo';

  constructor(private readonly foo: FooService) {}

  async check(): Promise<HealthIndicatorResult> {
    try {
      await this.foo.ping();
      return { status: 'healthy' };
    } catch (e) {
      return { status: 'unhealthy', message: String(e) };
    }
  }
}
```

Exportez-le sous le nom `FooHealthIndicator` + `FOO_HEALTH_INDICATOR_TOKEN`.

## Liste de vérification des conventions de module {#module-conventions-checklist}

Lorsque votre module est prêt à être partagé, vérifiez les points suivants :

- [ ] `@omnitron-dev/titan` est une `peerDependency` (et non une `dependency`)
- [ ] La classe du module s'appelle `TitanFooModule` (conforme au nommage officiel)
- [ ] `forRoot(options)` retourne un `DynamicModule` avec des `providers` /
  `exports` explicites
- [ ] `forRootAsync(options)` existe si les options peuvent provenir d'un autre module
- [ ] Chaque export public figure dans `index.ts` ; rien ne fuite via des
  imports profonds
- [ ] Chaque jeton d'injection de dépendances est typé (`createToken<T>(name)`)
- [ ] Le service principal est décoré avec `@Injectable()`
- [ ] Les hooks de cycle de vie (`onInit` / `onDestroy` sur les fournisseurs ;
  `onStart` / `onStop` sur les classes `@Module`) sont implémentés là où l'état l'exige
- [ ] L'interface d'options est entièrement documentée avec JSDoc
- [ ] Le README respecte la structure d'un module officiel
- [ ] Un indicateur de santé est exporté si le module gère une dépendance externe
- [ ] La suite de tests couvre le cas nominal + le cycle de vie + les cas d'erreur

## Publication {#publishing}

Inspectez le contenu du paquet avant de publier votre propre module.
Choisissez un registre dont vous contrôlez le scope. Les [lecteurs Omnitron](../../getting-started/package-registry.md#access)
disposent uniquement d'un accès en téléchargement.

```bash
pnpm build
npm pack --dry-run
```

Pour figurer dans la documentation Titan :

1. Ajoutez une entrée dans [Modules communautaires](../modules/community.mdx)
   avec l'URL du paquet et son rôle en une ligne.
2. Ouvrez une PR sur `omnitron-dev/omni` en mentionnant votre dépôt,
   l'engagement de maintenance ainsi que des liens vers la documentation
   et les tests.

## Exemple complet — `titan-foo` {#worked-example--complete-titan-foo}

En assemblant le tout :

```typescript
// src/index.ts (final state)

export { TitanFooModule }       from './foo.module.js';
export { FooService }           from './foo.service.js';
export { FooHealthIndicator }   from './foo.health.js';

export {
  FOO_SERVICE_TOKEN,
  FOO_OPTIONS_TOKEN,
  FOO_HEALTH_INDICATOR_TOKEN,
} from './foo.tokens.js';

export type {
  IFooModuleOptions,
  IFooModuleAsyncOptions,
} from './foo.types.js';

export { InjectFoo } from './foo.decorators.js';
```

Côté consommateur :

```typescript
import { TitanFooModule, InjectFoo, type FooService } from '@your-scope/titan-foo';

@Module({
  imports: [TitanFooModule.forRoot({ apiKey: env.FOO_API_KEY })],
  providers: [MyService],
})
class AppModule {}

@Injectable()
class MyService {
  constructor(@InjectFoo() private readonly foo: FooService) {}

  async fetchSomething() {
    return this.foo.fetch('/data');
  }
}
```

Un consommateur utilisant votre module ne devrait pas pouvoir faire la
différence entre un module officiel et un module communautaire. C'est le
niveau d'exigence attendu.

## Voir aussi {#see-also}

- [Système de modules / Définir des modules](./defining-modules.md) — les
  fondamentaux des modules
- [Système de modules / Modules dynamiques](./dynamic-modules.md) — les
  modèles `forRoot` / `forRootAsync`
- [Modules communautaires](../modules/community.mdx) — comment référencer
  votre module dans le catalogue
- [Tests / Modules](../testing/modules.md) — écrire des tests pour votre
  module sur lesquels les consommateurs peuvent compter
