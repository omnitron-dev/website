---
sidebar_position: 4
id: "de/titan/modules-system/authoring-modules"
slug: "/de/docs/titan/modules-system/authoring-modules"
title: "Ein Modul erstellen"
description: "So erstellen, paketieren und veröffentlichen Sie ein Titan-Modul, um es mit der Community zu teilen."
locale: "de"
canonicalId: "titan/modules-system/authoring-modules"
canonicalSha256: "48270133ead9aeb2"
---

# Ein Modul erstellen {#authoring-a-module}

Dies ist die kanonische Anleitung zum Erstellen eines Titan-Moduls. Jedes
offizielle `titan-*`-Paket wird nach dieser Vorlage erstellt, und jedes
empfehlenswerte Community-Modul folgt demselben Aufbau.

Das Ziel ist **ein Modul, das wie ein offizielles aussieht und sich auch so
verhält**: typisierte `forRoot`-Optionen, Lifecycle-fähige Services, exportierte
Tokens, im selben Stil dokumentiert und bereit, ohne Überraschungen in eine
bestehende Anwendung integriert zu werden.

## Was „ein Modul“ in Titan bedeutet {#what-a-module-means-in-titan}

Ein Modul ist eine Klasse mit einem `@Module`-Decorator, die:

1. **Provider deklariert** — Services, die es zum Container beiträgt.
2. **Exporte deklariert** — Provider, die für importierende Module sichtbar sind.
3. **Optional eine statische Factory `forRoot` (und `forRootAsync`)**
   bereitstellt, die ein `DynamicModule` zurückgibt und dessen Provider anhand
   der vom Aufrufer übergebenen Optionen konfiguriert.

Dieses Muster ermöglicht es jeder Titan-Anwendung, ihre Module mit der jeweils
benötigten Konfiguration zusammenzustellen — derselbe Code, unterschiedliche
Bindings.

## Paketstruktur {#package-skeleton}

Beginnen Sie mit folgender Struktur:

:::filetree{title="my-titan-foo/"}
- `src/`
  - `foo.module.ts` — die @Module-Klasse + forRoot
  - `foo.service.ts` — der Haupt-Service für Konsumenten
  - `foo.types.ts` — öffentliche Typen (Optionen, Interfaces)
  - `foo.tokens.ts` — DI-Tokens für jeden Export
  - `foo.decorators.ts` — optional: Decorators bei Bedarf
  - `index.ts` — öffentliches Barrel
- `package.json`
- `tsconfig.json`
- `README.md`
:::

### Wesentliches in der `package.json` {#packagejson-essentials}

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
niemals als reguläre Dependency. Andernfalls erhält der Konsument zwei Kopien
des Frameworks und die DI funktioniert stillschweigend nicht mehr.

## Schritt 1 — Das Options-Interface definieren {#step-1--define-the-options-interface}

Die `forRoot`-Methode jedes Moduls akzeptiert ein einzelnes Options-Objekt.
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
- Asynchrone Variante = derselbe Name + `Async`
- Jedes Feld wird mit JSDoc dokumentiert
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

Tokens gehören in eine eigene Datei, damit Konsumenten sie importieren können,
ohne die Implementierung mit einzubinden.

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

- `@Injectable()`, damit der Container den Service auflösen kann.
- Injizieren Sie das Options-Paket über das dedizierte Token; injizieren Sie
  `IFooModuleOptions` **niemals** direkt.
- Injizieren Sie den Logger, damit Konsumenten sehen können, was Ihr Modul tut.
- Implementieren Sie Provider-Lifecycle-Hooks (`OnInit`, `OnDestroy` / `dispose`)
  in Ihren Services, wenn diese Ressourcen halten, sowie Modul-Hooks (`onStart`,
  `onStop`) in Ihrer `@Module`-Klasse (`IModule`), wenn das Modul externe
  Lifecycles verwaltet.

## Schritt 4 — Die Modulklasse schreiben {#step-4--write-the-module-class}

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

**`@Module({})` ist an der Klasse bewusst leer** — die Methoden
`forRoot`/`forRootAsync` erzeugen zur Aufrufzeit ein `DynamicModule`, das die
eigentliche Provider-Liste enthält.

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

Exportieren Sie nur das, was wirklich öffentlich ist. Interne Hilfsfunktionen
bleiben unexportiert.

## Schritt 6 — Die README für Konsumenten schreiben {#step-6--write-the-consumer-facing-readme}

Die README ist der öffentliche Vertrag. Verwenden Sie dieses Grundgerüst
(denselben Aufbau nutzen auch alle offiziellen Module):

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

Für Module, deren Optionen aus dem `ConfigModule` oder einer anderen asynchronen
Quelle geladen werden müssen, unterstützt `forRootAsync` verschiedene Factories:

### `useFactory` (am häufigsten) {#usefactory-most-common}

```typescript
TitanFooModule.forRootAsync({
  imports: [ConfigModule],
  useFactory: (config: ConfigService) => ({
    apiKey: config.get('foo.apiKey'),
  }),
  inject: [ConfigService],
})
```

### `useClass` — für Factories mit eigenen Dependencies {#useclass--for-factories-with-their-own-dependencies}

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

Oder folgen Sie für Decorators auf Methodenebene dem
`createMethodInterceptor`-Muster aus `@omnitron-dev/titan/decorators`.

## Optional — Health-Indikator {#optional--health-indicator}

Wenn Ihr Modul mit einer externen Abhängigkeit kommuniziert, liefern Sie einen
Health-Indikator mit, damit Konsumenten ihn bei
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

## Checkliste für Modulkonventionen {#module-conventions-checklist}

Wenn Ihr Modul bereit zum Teilen ist, überprüfen Sie folgende Punkte:

- [ ] `@omnitron-dev/titan` ist eine `peerDependency` (keine reguläre `dependency`)
- [ ] Die Modulklasse heißt `TitanFooModule` (entspricht der offiziellen Namensgebung)
- [ ] `forRoot(options)` gibt ein `DynamicModule` mit expliziten
  `providers` / `exports` zurück
- [ ] `forRootAsync(options)` ist vorhanden, falls Optionen aus einem anderen Modul stammen können
- [ ] Jeder öffentliche Export befindet sich in `index.ts`; nichts dringt über
  Deep-Imports nach außen
- [ ] Jedes DI-Token ist typisiert (`createToken<T>(name)`)
- [ ] Der Haupt-Service ist mit `@Injectable()` dekoriert
- [ ] Lifecycle-Hooks (`onInit` / `onDestroy` bei Providern; `onStart` /
  `onStop` bei `@Module`-Klassen) sind dort implementiert, wo der Zustand es erfordert
- [ ] Das Options-Interface ist vollständig mit JSDoc dokumentiert
- [ ] Die README folgt dem Aufbau offizieller Module
- [ ] Ein Health-Indikator wird exportiert, falls das Modul eine externe Abhängigkeit verwaltet
- [ ] Die Test-Suite deckt den regulären Ablauf (Happy Path), den Lifecycle und Fehlerfälle ab

## Veröffentlichen {#publishing}

Überprüfen Sie den Paketinhalt, bevor Sie Ihr eigenes Modul veröffentlichen. Wählen Sie eine Registry, bei der Sie die Kontrolle über den Scope haben. [Omnitron-Leser](../../getting-started/package-registry.md#access) besitzen ausschließlich Download-Rechte.

```bash
pnpm build
npm pack --dry-run
```

Für die Aufnahme in die Titan-Dokumentation:

1. Fügen Sie unter [Community-Module](../modules/community.mdx) einen Eintrag
   mit der Paket-URL und einer einzeiligen Beschreibung des Zwecks hinzu.
2. Öffnen Sie einen PR gegen `omnitron-dev/omni` mit Verweis auf Ihr Repository,
   Ihrer Wartungszusage sowie Links zur Dokumentation und den Tests.

## Praxisbeispiel — vollständiges `titan-foo` {#worked-example--complete-titan-foo}

Alles zusammengenommen:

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

Ein Konsument, der Ihr Modul verwendet, sollte nicht erkennen können, ob es sich
um ein offizielles Modul oder ein Community-Modul handelt. Das ist der Maßstab.

## Siehe auch {#see-also}

- [Modulsystem / Module definieren](./defining-modules.md) — Grundlagen zu
  Modulen
- [Modulsystem / Dynamische Module](./dynamic-modules.md) —
  forRoot- / forRootAsync-Muster
- [Community-Module](../modules/community.mdx) — So registrieren Sie
  Ihr Modul im Katalog
- [Testing / Module](../testing/modules.md) — Tests für Ihr Modul schreiben,
  auf die sich Konsumenten verlassen können
