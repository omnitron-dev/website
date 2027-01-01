---
sidebar_position: 4
id: "it/titan/modules-system/authoring-modules"
slug: "/it/docs/titan/modules-system/authoring-modules"
title: "Creare un modulo"
description: "Come creare, pacchettizzare e pubblicare un modulo Titan da condividere con la community."
locale: "it"
canonicalId: "titan/modules-system/authoring-modules"
canonicalSha256: "55a4b1dbad4d9ab9"
---

# Creare un modulo {#authoring-a-module}

Questa è la guida canonica per realizzare un modulo Titan. Ogni
pacchetto ufficiale `titan-*` è costruito a partire da questo modello,
e qualsiasi modulo della community degno di essere adottato segue la
stessa struttura.

L'obiettivo è **un modulo che appaia e si comporti come un modulo ufficiale**:
opzioni `forRoot` tipizzate, servizi consapevoli del ciclo di vita, token
esportati, documentato nella stessa forma, pronto per essere integrato in
un'applicazione esistente senza sorprese.

## Cosa significa "un modulo" in Titan {#what-a-module-means-in-titan}

Un modulo è una classe decorata con `@Module` che:

1. **Dichiara i provider** — i servizi che fornisce al container.
2. **Dichiara gli export** — i provider visibili ai moduli che lo importano.
3. **Opzionalmente fornisce un metodo factory statico `forRoot` (e `forRootAsync`)**
   che restituisce un `DynamicModule`, configurando i propri provider
   a partire dalle opzioni passate dal chiamante.

Questo pattern permette a ciascuna applicazione Titan di comporre il proprio
insieme di moduli con la configurazione necessaria — stesso codice,
binding diversi.

## Scheletro del pacchetto {#package-skeleton}

Parti da questa struttura:

:::filetree{title="my-titan-foo/"}
- `src/`
  - `foo.module.ts` — la classe @Module + forRoot
  - `foo.service.ts` — il servizio principale esposto ai consumer
  - `foo.types.ts` — i tipi pubblici (opzioni, interfacce)
  - `foo.tokens.ts` — i token DI per ogni export
  - `foo.decorators.ts` — opzionale: decoratori se necessari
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

Dichiara **sempre** `@omnitron-dev/titan` come `peerDependency` —
mai come dipendenza normale. Altrimenti il consumer si ritrova con
due copie del framework e la DI smette di funzionare silenziosamente.

## Passo 1 — definire l'interfaccia delle opzioni {#step-1--define-the-options-interface}

Il metodo `forRoot` di ogni modulo accetta un singolo oggetto di opzioni.
Inserisci l'interfaccia in `*.types.ts`:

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

export interface IFooModuleAsyncOptions {
  imports?: any[];
  useFactory?: (...args: any[]) => Promise<IFooModuleOptions> | IFooModuleOptions;
  inject?: any[];
  isGlobal?: boolean;
}
```

Convenzioni di nomenclatura:

- Nome dell'interfaccia = `I` + nome del modulo + `ModuleOptions`
- Variante asincrona = lo stesso + `Async`
- Ogni campo documentato con JSDoc
- I campi opzionali terminano con `?`; quelli obbligatori no

## Passo 2 — definire i token DI {#step-2--define-the-di-tokens}

```typescript
// src/foo.tokens.ts

import { createToken } from '@omnitron-dev/titan/nexus';
import type { FooService } from './foo.service.js';
import type { IFooModuleOptions } from './foo.types.js';

export const FOO_SERVICE_TOKEN = createToken<FooService>('FooService');
export const FOO_OPTIONS_TOKEN = createToken<IFooModuleOptions>('FooOptions');
```

I token vanno in un file dedicato, così i consumer possono importarli
senza trascinare con sé l'implementazione.

## Passo 3 — scrivere il servizio {#step-3--write-the-service}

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
      this.logger.debug('fetch', { path });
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
- Inietta il bundle delle opzioni tramite il token dedicato; **non**
  iniettare mai `IFooModuleOptions` direttamente.
- Inietta il logger così che i consumer possano vedere cosa sta facendo il tuo modulo.
- Implementa gli hook del ciclo di vita del provider (`OnInit`, `OnDestroy` / `dispose`)
  sui tuoi servizi se gestiscono risorse, e gli hook del modulo (`onStart`, `onStop`)
  sulla tua classe `@Module` (`IModule`) quando il modulo gestisce cicli di vita esterni.

## Passo 4 — scrivere la classe del modulo {#step-4--write-the-module-class}

```typescript
// src/foo.module.ts

import { Module, type DynamicModule } from '@omnitron-dev/titan';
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
   * Configure FooModule with async options — resolves options via
   * a factory that can inject other providers.
   */
  static forRootAsync(options: IFooModuleAsyncOptions): DynamicModule {
    return {
      module: TitanFooModule,
      global: options.isGlobal,
      imports: options.imports,
      providers: [
        {
          provide:    FOO_OPTIONS_TOKEN,
          useFactory: options.useFactory!,
          inject:     options.inject ?? [],
        },
        { provide: FOO_SERVICE_TOKEN, useClass: FooService },
      ],
      exports: [FOO_SERVICE_TOKEN],
    };
  }
}
```

**`@Module({})` è intenzionalmente vuoto** sulla classe — i metodi
`forRoot`/`forRootAsync` producono al momento della chiamata un `DynamicModule`
che contiene l'elenco effettivo dei provider.

## Passo 5 — scrivere il barrel pubblico {#step-5--write-the-public-barrel}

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

Esporta solo ciò che è realmente pubblico. Gli helper interni restano non esportati.

## Passo 6 — scrivere il README rivolto ai consumer {#step-6--write-the-consumer-facing-readme}

Il README è il contratto pubblico. Usa questo scheletro (la stessa
struttura usata da ogni modulo ufficiale):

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

## Opzionale — pattern per opzioni asincrone {#optional--async-options-patterns}

Per i moduli le cui opzioni devono essere caricate da `ConfigModule` o
da un'altra sorgente asincrona, `forRootAsync` supporta diverse factory:

### `useFactory` (il più comune) {#usefactory-most-common}

```typescript
TitanFooModule.forRootAsync({
  imports: [ConfigModule],
  useFactory: (config: ConfigService) => ({
    apiKey: config.get('foo.apiKey'),
  }),
  inject: [ConfigService],
})
```

### `useClass` — per factory con dipendenze proprie {#useclass--for-factories-with-their-own-dependencies}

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

### `useExisting` — quando la classe factory è già fornita {#useexisting--when-the-factory-class-is-already-provided}

```typescript
TitanFooModule.forRootAsync({
  useExisting: SomeExistingFactory,
})
```

## Opzionale — decoratori {#optional--decorators}

Se il tuo modulo beneficia di un decoratore (es. `@FooCache`,
`@FooLog`), inseriscilo in `src/foo.decorators.ts`:

```typescript
// src/foo.decorators.ts

import { Inject } from '@omnitron-dev/titan';
import { FOO_SERVICE_TOKEN } from './foo.tokens.js';

export const InjectFoo = () => Inject(FOO_SERVICE_TOKEN);
```

Oppure, per decoratori a livello di metodo, segui il pattern
`createMethodInterceptor` di `@omnitron-dev/titan/decorators`.

## Opzionale — health indicator {#optional--health-indicator}

Se il tuo modulo comunica con una dipendenza esterna, includi un health
indicator così che i consumer possano registrarlo con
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

## Checklist delle convenzioni per i moduli {#module-conventions-checklist}

Quando il tuo modulo è pronto per essere condiviso, verifica che:

- [ ] `@omnitron-dev/titan` sia una `peerDependency` (non una `dependency`)
- [ ] La classe del modulo si chiami `TitanFooModule` (coerente con la nomenclatura ufficiale)
- [ ] `forRoot(options)` restituisca un `DynamicModule` con
  `providers` / `exports` espliciti
- [ ] `forRootAsync(options)` esista se le opzioni possono provenire da un altro modulo
- [ ] Ogni export pubblico si trovi in `index.ts`; nulla trapeli tramite deep
  import
- [ ] Ogni token DI sia tipizzato (`createToken<T>(name)`)
- [ ] Il servizio principale sia decorato con `@Injectable()`
- [ ] Gli hook del ciclo di vita (`onInit` / `onDestroy` sui provider; `onStart` /
  `onStop` sulle classi `@Module`) siano implementati dove lo stato lo richiede
- [ ] L'interfaccia delle opzioni sia completamente documentata con JSDoc
- [ ] Il README segua la struttura dei moduli ufficiali
- [ ] L'health indicator sia esportato se il modulo gestisce una dipendenza esterna
- [ ] La suite di test copra il caso nominale, il ciclo di vita e i casi di errore

## Pubblicazione {#publishing}

Ispeziona il contenuto del pacchetto prima di pubblicare il tuo modulo. Scegli un registry di cui controlli lo scope. I [lettori di Omnitron](../../getting-started/package-registry.md#access) dispongono solo dell'accesso in download.

```bash
pnpm build
npm pack --dry-run
```

Per l'inclusione nella documentazione di Titan:

1. Aggiungi una voce in [Moduli della community](../modules/community.mdx)
   con l'URL del pacchetto e una descrizione su una riga del suo scopo.
2. Apri una PR su `omnitron-dev/omni` facendo riferimento al tuo repository,
   all'impegno di manutenzione e ai link a documentazione e test.

## Esempio completo — `titan-foo` {#worked-example--complete-titan-foo}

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

Lato consumer:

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

Un consumer che utilizza il tuo modulo non dovrebbe riuscire a distinguere
se sia ufficiale o della community. Questo è il livello di qualità atteso.

## Vedi anche {#see-also}

- [Sistema dei moduli / Definire i moduli](./defining-modules.md) — fondamenti
  dei moduli
- [Sistema dei moduli / Moduli dinamici](./dynamic-modules.md) —
  pattern forRoot / forRootAsync
- [Moduli della community](../modules/community.mdx) — come registrare
  il tuo modulo nel catalogo
- [Testing / Moduli](../testing/modules.md) — scrivere test per il tuo
  modulo su cui i consumer possano fare affidamento
