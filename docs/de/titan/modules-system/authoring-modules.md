---
sidebar_position: 4
id: "de/titan/modules-system/authoring-modules"
slug: "/de/docs/titan/modules-system/authoring-modules"
title: "Ein Modul erstellen"
description: "Wie Sie ein Titan-Modul erstellen, paketieren und veröffentlichen, um es mit der Community zu teilen."
locale: "de"
canonicalId: "titan/modules-system/authoring-modules"
canonicalSha256: "3680136bef8e7c38"
---

# Ein Modul erstellen {#authoring-a-module}

Dies ist das kanonische Rezept für die Erstellung eines Titan-Moduls. Jedes
offizielle `titan-*`-Paket basiert auf dieser Vorlage, und jedes
Community-Modul, das sich zur Übernahme eignet, folgt derselben Struktur.

Das Ziel ist **ein Modul, das aussieht und sich verhält wie ein offizielles**:
typisierte `forRoot`-Optionen, Lifecycle-fähige Services, exportierte Tokens,
im selben Format dokumentiert und ohne Überraschungen sofort in einer
bestehenden Anwendung einsetzbar.

## Was „ein Modul“ in Titan bedeutet {#what-a-module-means-in-titan}

Ein Modul ist eine Klasse mit einem `@Module`-Decorator, die:

1. **Provider deklariert** — Services, die sie zum Container beiträgt.
2. **Exporte deklariert** — Provider, die für importierende Module sichtbar sind.
3. **Optional eine statische Factory `forRoot` (und `forRootAsync`) bereitstellt**,
   die ein `DynamicModule` zurückgibt und ihre Provider anhand der vom
   Aufrufer übergebenen Optionen konfiguriert.

Dieses Muster ermöglicht es jeder Titan-Anwendung, ihre Module mit der
jeweils benötigten Konfiguration zusammenzustellen — derselbe Code,
unterschiedliche Bindings.

## Paket-Grundgerüst {#package-skeleton}

Beginnen Sie mit dieser Struktur:

:::filetree{title="my-titan-foo/"}
- `src/`
  - `foo.module.ts` — die @Module-Klasse + forRoot
  - `foo.service.ts` — der für Konsumenten bereitgestellte Haupt-Service
  - `foo.types.ts` — öffentliche Typen (Optionen, Interfaces)
  - `foo.tokens.ts` — DI-Tokens für jeden Export
  - `foo.decorators.ts` — optional: Decorators bei Bedarf
  - `index.ts` — öffentliches Barrel
- `package.json`
- `tsconfig.json`
- `README.md`
:::

### Grundlagen der `package.json` {#packagejson-essentials}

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

Deklarieren Sie `@omnitron-dev/titan` **immer** als `peerDependency` —
niemals als reguläre Dependency. Andernfalls erhält der Konsument zwei
Kopien des Frameworks und die DI schlägt stillschweigend fehl.

## Schritt 1 — Das Options-Interface definieren {#step-1--define-the-options-interface}

Die Methode `forRoot` jedes Moduls akzeptiert ein einzelnes Options-Objekt.
Legen Sie das Interface in `*.types.ts` ab:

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

Namenskonventionen:

- Interface-Name = `I` + Modulname + `ModuleOptions`
- Async-Variante = derselbe Name + `Async`
- Jedes Feld mit JSDoc dokumentiert
- Optionale Felder enden auf `?`; Pflichtfelder nicht

## Schritt 2 — Die DI-Tokens definieren {#step-2--define-the-di-tokens}

```typescript
// src/foo.tokens.ts

import { createToken } from '@omnitron-dev/titan/nexus';
import type { FooService } from './foo.service.js';
import type { IFooModuleOptions } from './foo.types.js';

export const FOO_SERVICE_TOKEN = createToken<FooService>('FooService');
export const FOO_OPTIONS_TOKEN = createToken<IFooModuleOptions>('FooOptions');
```

Tokens gehören in eine eigene Datei, damit Konsumenten sie importieren
können, ohne die Implementierung mitzuladen.

## Schritt 3 — Den Service schreiben {#step-3--write-the-service}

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

**Wichtige Konventionen:**

- `@Injectable()`, damit der Container ihn auflösen kann.
- Injizieren Sie das Options-Objekt über das dedizierte Token; injizieren
  Sie **niemals** `IFooModuleOptions` direkt.
- Injizieren Sie den Logger, damit Konsumenten nachvollziehen können, was
  Ihr Modul tut.
- Implementieren Sie Provider-Lifecycle-Hooks (`OnInit`, `OnDestroy` / `dispose`)
  in Ihren Services, wenn diese Ressourcen halten, sowie Modul-Hooks
  (`onStart`, `onStop`) in Ihrer `@Module`-Klasse (`IModule`), wenn das Modul
  externe Lifecycles verwaltet.

## Schritt 4 — Die Modul-Klasse schreiben {#step-4--write-the-module-class}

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

**`@Module({})` ist in der Klasse absichtlich leer** — die Methoden
`forRoot`/`forRootAsync` erzeugen zum Aufrufzeitpunkt ein `DynamicModule`,
das die eigentliche Provider-Liste enthält.

## Schritt 5 — Das öffentliche Barrel schreiben {#step-5--write-the-public-barrel}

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

Exportieren Sie nur das, was wirklich öffentlich ist. Interne
Hilfsfunktionen bleiben unexportiert.

## Schritt 6 — Die README für Konsumenten schreiben {#step-6--write-the-consumer-facing-readme}

Die README ist der öffentliche Vertrag. Verwenden Sie dieses Grundgerüst
(dieselbe Struktur, die jedes offizielle Modul nutzt):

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

## Optional — Muster für asynchrone Optionen {#optional--async-options-patterns}

Für Module, deren Optionen aus dem `ConfigModule` oder einer anderen
asynchronen Quelle geladen werden müssen, unterstützt `forRootAsync`
mehrere Factories:

### `useFactory` (am häufigsten) {#usefactory-most-common}

```typescript
TitanFooModule.forRootAsync({
  imports: [ConfigModule],
  useFactory: (config: ConfigService) => ({
    apiKey: config.get('foo.apiKey'),
  }),
  inject: [CONFIG_SERVICE_TOKEN],
})
```

### `useClass` — für Factories mit eigenen Abhängigkeiten {#useclass--for-factories-with-their-own-dependencies}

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

### `useExisting` — wenn die Factory-Klasse bereits bereitgestellt wird {#useexisting--when-the-factory-class-is-already-provided}

```typescript
TitanFooModule.forRootAsync({
  useExisting: SomeExistingFactory,
})
```

## Optional — Decorators {#optional--decorators}

Wenn Ihr Modul von einem Decorator profitiert (z. B. `@FooCache`,
`@FooLog`), legen Sie ihn in `src/foo.decorators.ts` ab:

```typescript
// src/foo.decorators.ts

import { Inject } from '@omnitron-dev/titan';
import { FOO_SERVICE_TOKEN } from './foo.tokens.js';

export const InjectFoo = () => Inject(FOO_SERVICE_TOKEN);
```

Oder folgen Sie bei Methoden-Decorators dem `createMethodInterceptor`-Muster
aus `@omnitron-dev/titan/decorators`.

## Optional — Health-Indikator {#optional--health-indicator}

Wenn Ihr Modul mit einer externen Abhängigkeit kommuniziert, liefern Sie
einen Health-Indikator mit, damit Konsumenten ihn bei
[`titan-health`](../modules/health.mdx) registrieren können:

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

Exportieren Sie ihn als `FooHealthIndicator` + `FOO_HEALTH_INDICATOR_TOKEN`.

## Checkliste für Modul-Konventionen {#module-conventions-checklist}

Wenn Ihr Modul bereit zur Veröffentlichung ist, prüfen Sie:

- [ ] `@omnitron-dev/titan` ist eine `peerDependency` (keine `dependency`)
- [ ] Die Modul-Klasse heißt `TitanFooModule` (entspricht der offiziellen Namenskonvention)
- [ ] `forRoot(options)` gibt ein `DynamicModule` mit expliziten
  `providers` / `exports` zurück
- [ ] `forRootAsync(options)` ist vorhanden, falls Optionen aus einem anderen Modul stammen können
- [ ] Jeder öffentliche Export befindet sich in `index.ts`; nichts dringt über
  Deep-Imports nach außen
- [ ] Jedes DI-Token ist typisiert (`createToken<T>(name)`)
- [ ] Der Haupt-Service ist mit `@Injectable()` annotiert
- [ ] Lifecycle-Hooks (`onInit` / `onDestroy` auf Providern; `onStart` /
  `onStop` auf `@Module`-Klassen) sind dort implementiert, wo der Zustand es erfordert
- [ ] Das Options-Interface ist vollständig mit JSDoc dokumentiert
- [ ] Die README folgt dem Aufbau offizieller Module
- [ ] Ein Health-Indikator wird exportiert, falls das Modul eine externe Abhängigkeit verwaltet
- [ ] Die Test-Suite deckt Happy Path, Lifecycle und Fehlerfälle ab

## Veröffentlichung {#publishing}

Prüfen Sie den Paketinhalt, bevor Sie Ihr eigenes Modul veröffentlichen. Wählen Sie eine Registry, bei der Sie den Scope kontrollieren. [Omnitron-Leser](../../getting-started/package-registry.md#access) haben nur Download-Zugriff.

```bash
pnpm build
npm pack --dry-run
```

Für die Aufnahme in die Titan-Dokumentation:

1. Fügen Sie einen Eintrag unter [Community-Module](../modules/community.mdx)
   mit Paket-URL und einzeiligem Einsatzzweck hinzu.
2. Öffnen Sie einen PR gegen `omnitron-dev/omni` mit Verweis auf Ihr
   Repository, der Wartungszusage sowie Links zu Dokumentation und Tests.

## Durchgearbeitetes Beispiel — vollständiges `titan-foo` {#worked-example--complete-titan-foo}

Alles zusammengefügt:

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

Konsument:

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

Ein Konsument, der Ihr Modul verwendet, sollte nicht unterscheiden können,
ob es ein offizielles oder ein Community-Modul ist. Das ist der Maßstab.

## Siehe auch {#see-also}

- [Modulsystem / Module definieren](./defining-modules.md) — Grundlagen zu
  Modulen
- [Modulsystem / Dynamische Module](./dynamic-modules.md) —
  forRoot- / forRootAsync-Muster
- [Community-Module](../modules/community.mdx) — wie Sie Ihr Modul im
  Katalog registrieren
- [Testing / Module](../testing/modules.md) — Tests für Ihr Modul schreiben,
  auf die sich Konsumenten verlassen können
