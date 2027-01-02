---
sidebar_position: 4
id: "it/titan/modules-system/authoring-modules"
slug: "/it/docs/titan/modules-system/authoring-modules"
title: "Creare un modulo"
description: "Come realizzare, pacchettizzare e pubblicare un modulo Titan da condividere con la community."
locale: "it"
canonicalId: "titan/modules-system/authoring-modules"
canonicalSha256: "3680136bef8e7c38"
---

# Creare un modulo {#authoring-a-module}

Questa è la ricetta canonica per realizzare un modulo Titan. Ogni
pacchetto `titan-*` ufficiale viene costruito a partire da questo modello
e qualsiasi modulo della community degno di essere adottato segue la stessa struttura.

L'obiettivo è **un modulo che abbia l'aspetto e il comportamento di un modulo ufficiale**:
opzioni `forRoot` tipizzate, servizi consapevoli del ciclo di vita, token esportati,
documentato nella stessa forma e pronto per essere inserito in un'applicazione
esistente senza sorprese.

## Cosa significa "un modulo" in Titan {#what-a-module-means-in-titan}

Un modulo è una classe con un decoratore `@Module` che:

1. **Dichiara i provider** — i servizi che fornisce al container.
2. **Dichiara gli export** — i provider visibili a chi importa il modulo.
3. **Opzionalmente fornisce un metodo factory statico `forRoot` (e `forRootAsync`)**
   che restituisce un `DynamicModule`, configurando i propri provider
   a partire dalle opzioni passate dal chiamante.

Questo pattern consente a ciascuna applicazione Titan di comporre il proprio insieme di moduli
con la configurazione necessaria — stesso codice, binding diversi.

## Scheletro del pacchetto {#package-skeleton}

Parti da questa struttura:

:::filetree{title="my-titan-foo/"}
- `src/`
  - `foo.module.ts` — la classe @Module + forRoot
  - `foo.service.ts` — il servizio principale esposto ai consumer
  - `foo.types.ts` — i tipi pubblici (opzioni, interfacce)
  - `foo.tokens.ts` — i token DI per ogni export
  - `foo.decorators.ts` — opzionale: decoratori, se necessari
  - `index.ts` — barrel pubblico
- `package.json`
- `tsconfig.json`
- `README.md`
:::

### Elementi essenziali di `package.json` {#packagejson-essentials}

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

**Dichiara sempre** `@omnitron-dev/titan` come `peerDependency` —
mai come dipendenza normale. Altrimenti il consumer si ritrova con
due copie del framework e la DI si rompe in modo silenzioso.

## Passaggio 1 — definire l'interfaccia delle opzioni {#step-1--define-the-options-interface}

Il metodo `forRoot` di ogni modulo accetta un singolo oggetto di opzioni. Inserisci
l'interfaccia in `*.types.ts`:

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

Convenzioni di denominazione:

- Nome dell'interfaccia = `I` + nome del modulo + `ModuleOptions`
- Variante asincrona = stesso nome + `Async`
- Ogni campo documentato con JSDoc
- I campi opzionali terminano con `?`; quelli obbligatori no

## Passaggio 2 — definire i token DI {#step-2--define-the-di-tokens}

```typescript
// src/foo.tokens.ts

import { createToken } from '@omnitron-dev/titan/nexus';
import type { FooService } from './foo.service.js';
import type { IFooModuleOptions } from './foo.types.js';

export const FOO_SERVICE_TOKEN = createToken<FooService>('FooService');
export const FOO_OPTIONS_TOKEN = createToken<IFooModuleOptions>('FooOptions');
```

I token vanno in un file dedicato in modo che i consumer possano importarli
senza trascinare l'implementazione.

## Passaggio 3 — scrivere il servizio {#step-3--write-the-service}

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

**Convenzioni principali:**

- `@Injectable()` in modo che il container possa risolverlo.
- Inietta il bundle delle opzioni tramite il token dedicato; **non iniettare
  mai** `IFooModuleOptions` direttamente.
- Inietta il logger in modo che i consumer possano vedere cosa sta facendo il tuo modulo.
- Implementa gli hook del ciclo di vita dei provider (`OnInit`, `OnDestroy` / `dispose`) sui
  tuoi servizi se gestiscono risorse, e gli hook di modulo (`onStart`, `onStop`)
  sulla tua classe `@Module` (`IModule`) quando il modulo gestisce cicli di vita esterni.

## Passaggio 4 — scrivere la classe del modulo {#step-4--write-the-module-class}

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

**`@Module({})` è intenzionalmente vuoto** sulla classe — i metodi
`forRoot`/`forRootAsync` producono a runtime un `DynamicModule` che contiene
l'effettiva lista di provider.

## Passaggio 5 — scrivere il barrel pubblico {#step-5--write-the-public-barrel}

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

Esporta solo ciò che è davvero pubblico. Gli helper interni rimangono non esportati.

## Passaggio 6 — scrivere il README per i consumer {#step-6--write-the-consumer-facing-readme}

Il README è il contratto pubblico. Usa questo scheletro (la stessa
struttura adottata da tutti i moduli ufficiali):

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

## Opzionale — pattern per le opzioni asincrone {#optional--async-options-patterns}

Per i moduli le cui opzioni devono essere caricate da `ConfigModule` o
da un'altra sorgente asincrona, `forRootAsync` supporta diverse factory:

### `useFactory` (il più comune) {#usefactory-most-common}

```typescript
TitanFooModule.forRootAsync({
  imports: [ConfigModule],
  useFactory: (config: ConfigService) => ({
    apiKey: config.get('foo.apiKey'),
  }),
  inject: [CONFIG_SERVICE_TOKEN],
})
```

### `useClass` — per factory con proprie dipendenze {#useclass--for-factories-with-their-own-dependencies}

```typescript
@Injectable()
export class FooOptionsFactory implements IFooOptionsFactory {
  constructor(@Inject(CONFIG_SERVICE_TOKEN) private readonly config: ConfigService) {}

  createOptions(): IFooModuleOptions {
    return { apiKey: this.config.get('foo.apiKey') };
  }
}

TitanFooModule.forRootAsync({
  imports: [ConfigModule],
  useClass: FooOptionsFactory,
})
```

### `useExisting` — quando la classe factory è già fornita {#useexisting--when-the-factory-class-is-already-provided}

```typescript
TitanFooModule.forRootAsync({
  useExisting: SomeExistingFactory,
})
```

## Opzionale — decoratori {#optional--decorators}

Se il tuo modulo trae vantaggio da un decoratore (es. `@FooCache`,
`@FooLog`), inseriscilo in `src/foo.decorators.ts`:

```typescript
// src/foo.decorators.ts

import { Inject } from '@omnitron-dev/titan';
import { FOO_SERVICE_TOKEN } from './foo.tokens.js';

export const InjectFoo = () => Inject(FOO_SERVICE_TOKEN);
```

Oppure, per decoratori a livello di metodo, segui il pattern `createMethodInterceptor`
da `@omnitron-dev/titan/decorators`.

## Opzionale — health indicator {#optional--health-indicator}

Se il tuo modulo comunica con una dipendenza esterna, includi un health
indicator in modo che i consumer possano registrarlo con
[`titan-health`](../modules/health.mdx):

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

Esportalo come `FooHealthIndicator` + `FOO_HEALTH_INDICATOR_TOKEN`.

## Checklist delle convenzioni del modulo {#module-conventions-checklist}

Quando il tuo modulo è pronto per essere condiviso, verifica:

- [ ] `@omnitron-dev/titan` è una `peerDependency` (non `dependency`)
- [ ] La classe del modulo si chiama `TitanFooModule` (corrisponde alla denominazione ufficiale)
- [ ] `forRoot(options)` restituisce `DynamicModule` con `providers` / `exports` espliciti
- [ ] `forRootAsync(options)` esiste se le opzioni possono provenire da un altro modulo
- [ ] Ogni export pubblico è in `index.ts`; nulla trapela tramite import profondi
- [ ] Ogni token DI è tipizzato (`createToken<T>(name)`)
- [ ] Il servizio principale è `@Injectable()`
- [ ] Gli hook del ciclo di vita (`onInit` / `onDestroy` sui provider; `onStart` / `onStop` sulle classi `@Module`) sono implementati dove lo stato lo richiede
- [ ] L'interfaccia delle opzioni è completamente documentata con JSDoc
- [ ] Il README segue la struttura dei moduli ufficiali
- [ ] L'health indicator è esportato se il modulo possiede una dipendenza esterna
- [ ] La suite di test copre il percorso nominale + ciclo di vita + casi di errore

## Pubblicazione {#publishing}

Ispeziona il contenuto del pacchetto prima di pubblicare il tuo modulo. Scegli un registry su cui controlli lo scope. I [lettori di Omnitron](../../getting-started/package-registry.md#access) hanno solo accesso in download.

```bash
pnpm build
npm pack --dry-run
```

Per l'inclusione nella documentazione di Titan:

1. Aggiungi una voce in [Moduli della community](../modules/community.mdx)
   con l'URL del pacchetto e una descrizione di una riga del suo scopo.
2. Apri una PR verso `omnitron-dev/omni` indicando il tuo repository,
   l'impegno alla manutenzione e i link a documentazione / test.

## Esempio pratico — `titan-foo` completo {#worked-example--complete-titan-foo}

Mettendo tutto insieme:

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

Consumer:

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

Un consumer che utilizza il tuo modulo non dovrebbe riuscire a distinguere se sia
ufficiale o della community. Questo è il livello di qualità atteso.

## Vedi anche {#see-also}

- [Sistema dei moduli / Definire i moduli](./defining-modules.md) — fondamentali
  dei moduli
- [Sistema dei moduli / Moduli dinamici](./dynamic-modules.md) —
  pattern forRoot / forRootAsync
- [Moduli della community](../modules/community.mdx) — come registrare
  il tuo modulo nel catalogo
- [Testing / Moduli](../testing/modules.md) — scrivere test per il tuo
  modulo su cui i consumer possano fare affidamento
