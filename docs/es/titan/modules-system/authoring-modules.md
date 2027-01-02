---
sidebar_position: 4
id: "es/titan/modules-system/authoring-modules"
slug: "/es/docs/titan/modules-system/authoring-modules"
title: "Creación de un módulo"
description: "Cómo construir, empaquetar y publicar un módulo de Titan para compartirlo con la comunidad."
locale: "es"
canonicalId: "titan/modules-system/authoring-modules"
canonicalSha256: "3680136bef8e7c38"
---

# Creación de un módulo {#authoring-a-module}

Esta es la receta canónica para construir un módulo de Titan. Cada paquete oficial `titan-*` se construye a partir de esta plantilla, y cualquier módulo de la comunidad que valga la pena adoptar sigue la misma estructura.

El objetivo es **un módulo que se vea y se comporte como uno oficial**: opciones `forRoot` tipadas, servicios conscientes del ciclo de vida, tokens exportados, documentado con la misma estructura y listo para integrarse en una aplicación existente sin sorpresas.

## Qué significa «un módulo» en Titan {#what-a-module-means-in-titan}

Un módulo es una clase con un decorador `@Module` que:

1. **Declara proveedores** — servicios que aporta al contenedor.
2. **Declara exportaciones** — proveedores visibles para quienes lo importan.
3. **Opcionalmente proporciona una fábrica estática `forRoot` (y `forRootAsync`)** que devuelve un `DynamicModule`, configurando sus proveedores a partir de las opciones suministradas por quien lo invoca.

Este patrón permite que cada aplicación de Titan componga su conjunto de módulos con la configuración que necesita: el mismo código, distintos enlaces.

## Esqueleto del paquete {#package-skeleton}

Comienza a partir de esta estructura:

:::filetree{title="my-titan-foo/"}
- `src/`
  - `foo.module.ts` — la clase @Module + forRoot
  - `foo.service.ts` — servicio principal expuesto a los consumidores
  - `foo.types.ts` — tipos públicos (opciones, interfaces)
  - `foo.tokens.ts` — tokens de DI para cada exportación
  - `foo.decorators.ts` — opcional: decoradores si son necesarios
  - `index.ts` — barril público
- `package.json`
- `tsconfig.json`
- `README.md`
:::

### Aspectos esenciales de `package.json` {#packagejson-essentials}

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

**Siempre** declara `@omnitron-dev/titan` como una `peerDependency`, nunca como una dependencia regular. De lo contrario, el consumidor terminará con dos copias del framework y la inyección de dependencias (DI) fallará de forma silenciosa.

## Paso 1 — definir la interfaz de opciones {#step-1--define-the-options-interface}

El método `forRoot` de cada módulo acepta un único objeto de opciones. Coloca la interfaz en `*.types.ts`:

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

Convenciones de nomenclatura:

- Nombre de la interfaz = `I` + nombre del módulo + `ModuleOptions`
- Variante asíncrona = igual + `Async`
- Cada campo documentado con JSDoc
- Los campos opcionales terminan en `?`; los obligatorios no

## Paso 2 — definir los tokens de DI {#step-2--define-the-di-tokens}

```typescript
// src/foo.tokens.ts

import { createToken } from '@omnitron-dev/titan/nexus';
import type { FooService } from './foo.service.js';
import type { IFooModuleOptions } from './foo.types.js';

export const FOO_SERVICE_TOKEN = createToken<FooService>('FooService');
export const FOO_OPTIONS_TOKEN = createToken<IFooModuleOptions>('FooOptions');
```

Los tokens van en su propio archivo para que los consumidores puedan importarlos sin arrastrar la implementación.

## Paso 3 — escribir el servicio {#step-3--write-the-service}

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

**Convenciones clave:**

- `@Injectable()` para que el contenedor pueda resolverlo.
- Inyecta el paquete de opciones mediante el token dedicado; **nunca** inyectes `IFooModuleOptions` directamente.
- Inyecta el logger para que los consumidores puedan ver qué está haciendo tu módulo.
- Implementa hooks del ciclo de vida del proveedor (`OnInit`, `OnDestroy` / `dispose`) en tus servicios si mantienen recursos, y hooks de módulo (`onStart`, `onStop`) en tu clase `@Module` (`IModule`) cuando el módulo gestiona ciclos de vida externos.

## Paso 4 — escribir la clase del módulo {#step-4--write-the-module-class}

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

**`@Module({})` está vacío intencionalmente** en la clase: los métodos `forRoot`/`forRootAsync` generan un `DynamicModule` en tiempo de invocación que contiene la lista real de proveedores.

## Paso 5 — escribir el barril público {#step-5--write-the-public-barrel}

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

Exporta únicamente lo que es verdaderamente público. Los helpers internos permanecen sin exportar.

## Paso 6 — escribir el README orientado al consumidor {#step-6--write-the-consumer-facing-readme}

El README es el contrato público. Usa este esqueleto (la misma estructura que utiliza cada módulo oficial):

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

## Opcional — patrones de opciones asíncronas {#optional--async-options-patterns}

Para módulos cuyas opciones deban cargarse desde `ConfigModule` u otra fuente asíncrona, `forRootAsync` admite varias fábricas:

### `useFactory` (el más común) {#usefactory-most-common}

```typescript
TitanFooModule.forRootAsync({
  imports: [ConfigModule],
  useFactory: (config: ConfigService) => ({
    apiKey: config.get('foo.apiKey'),
  }),
  inject: [CONFIG_SERVICE_TOKEN],
})
```

### `useClass` — para fábricas con sus propias dependencias {#useclass--for-factories-with-their-own-dependencies}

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

### `useExisting` — cuando la clase fábrica ya está provista {#useexisting--when-the-factory-class-is-already-provided}

```typescript
TitanFooModule.forRootAsync({
  useExisting: SomeExistingFactory,
})
```

## Opcional — decoradores {#optional--decorators}

Si tu módulo se beneficia de un decorador (p. ej., `@FooCache`, `@FooLog`), colócalo en `src/foo.decorators.ts`:

```typescript
// src/foo.decorators.ts

import { Inject } from '@omnitron-dev/titan';
import { FOO_SERVICE_TOKEN } from './foo.tokens.js';

export const InjectFoo = () => Inject(FOO_SERVICE_TOKEN);
```

O, para decoradores a nivel de método, sigue el patrón `createMethodInterceptor` de `@omnitron-dev/titan/decorators`.

## Opcional — indicador de salud {#optional--health-indicator}

Si tu módulo se comunica con una dependencia externa, incluye un indicador de salud para que los consumidores puedan registrarlo con [`titan-health`](../modules/health.mdx):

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

Expórtalo como `FooHealthIndicator` + `FOO_HEALTH_INDICATOR_TOKEN`.

## Lista de verificación de convenciones del módulo {#module-conventions-checklist}

Cuando tu módulo esté listo para compartirse, verifica lo siguiente:

- [ ] `@omnitron-dev/titan` es una `peerDependency` (no una `dependency`)
- [ ] La clase del módulo se llama `TitanFooModule` (coincide con la nomenclatura oficial)
- [ ] `forRoot(options)` devuelve un `DynamicModule` con `providers` / `exports` explícitos
- [ ] `forRootAsync(options)` existe si las opciones pueden provenir de otro módulo
- [ ] Cada exportación pública está en `index.ts`; nada se filtra mediante importaciones profundas
- [ ] Cada token de DI está tipado (`createToken<T>(name)`)
- [ ] El servicio principal tiene `@Injectable()`
- [ ] Los hooks de ciclo de vida (`onInit` / `onDestroy` en proveedores; `onStart` / `onStop` en clases `@Module`) están implementados donde el estado lo requiere
- [ ] La interfaz de opciones está completamente documentada con JSDoc
- [ ] El README sigue la estructura de los módulos oficiales
- [ ] Se exporta un indicador de salud si el módulo posee una dependencia externa
- [ ] La suite de pruebas cubre el camino feliz + ciclo de vida + casos de error

## Publicación {#publishing}

Inspecciona el contenido del paquete antes de publicar tu propio módulo. Elige un registro donde controles el alcance (`scope`). Los [lectores de Omnitron](../../getting-started/package-registry.md#access) solo tienen acceso de descarga.

```bash
pnpm build
npm pack --dry-run
```

Para incluirlo en la documentación de Titan:

1. Añade una entrada en [Módulos de la comunidad](../modules/community.mdx) con la URL del paquete y una descripción de su propósito en una línea.
2. Abre un PR contra `omnitron-dev/omni` haciendo referencia a tu repositorio, el compromiso de mantenimiento y enlaces a la documentación / pruebas.

## Ejemplo práctico — `titan-foo` completo {#worked-example--complete-titan-foo}

Uniéndolo todo:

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

Consumidor:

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

Un consumidor que utilice tu módulo no debería poder distinguir si es oficial o de la comunidad. Ese es el estándar.

## Véase también {#see-also}

- [Sistema de módulos / Definición de módulos](./defining-modules.md) — fundamentos de los módulos
- [Sistema de módulos / Módulos dinámicos](./dynamic-modules.md) — patrones forRoot / forRootAsync
- [Módulos de la comunidad](../modules/community.mdx) — cómo registrar tu módulo en el catálogo
- [Pruebas / Módulos](../testing/modules.md) — escribe pruebas para tu módulo en las que los consumidores puedan confiar
