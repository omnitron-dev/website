---
sidebar_position: 2
id: "es/titan/modules-system/dynamic-modules"
slug: "/es/docs/titan/modules-system/dynamic-modules"
title: "Módulos dinámicos"
description: "Módulos que aceptan configuración — forRoot, forFeature y fábricas asíncronas."
locale: "es"
canonicalId: "titan/modules-system/dynamic-modules"
canonicalSha256: "284b7e07cbc9ec47"
---

# Módulos dinámicos {#dynamic-modules}

Un módulo dinámico es un módulo producido por una función. Úsalos cuando
los proveedores del módulo dependan de la configuración que suministra el llamador.

## La estructura {#the-shape}

Un módulo dinámico devuelve un descriptor `DynamicModule`:

```typescript
import { type DynamicModule, Module } from '@omnitron-dev/titan';

@Module({})
export class CacheModule {
  static forRoot(options: ICacheOptions): DynamicModule {
    return {
      module: CacheModule,
      providers: [
        { provide: CACHE_OPTIONS, useValue: options },
        CacheService,
      ],
      exports: [CacheService],
      global: false,
    };
  }
}
```

Un `DynamicModule` es un valor en tiempo de ejecución; el decorador estático `@Module({})`
en la clase solo está ahí para que la clase sea reconocida como un
módulo.

## `forRoot` frente a `forFeature` {#forroot-vs-forfeature}

Una convención ampliamente seguida:

- **`forRoot(options)`** — se llama una vez por aplicación, en el módulo raíz.
  Configura el módulo de forma global.
- **`forFeature(options)`** — se llama múltiples veces. Devuelve una
  porción específica de una funcionalidad, con alcance limitado al módulo que la importa.

```typescript
@Module({
  imports: [
    DatabaseModule.forRoot({
      connection: { dialect: 'postgres', connection: env.DATABASE_URL },
    }),                                                     // once, global
    UsersModule,                                            // imports DatabaseModule.forFeature internally
    OrdersModule,                                           // imports DatabaseModule.forFeature internally
  ],
})
export class AppModule {}

// Inside UsersModule:
@Module({
  imports: [
    DatabaseModule.forFeature([UsersRepository]),           // @Repository classes
  ],
  providers: [UsersService],
})
export class UsersModule {}
```

No todo módulo dinámico necesita ambos. Solo `forRoot` es suficiente en la mayoría
de los casos.

## Módulos dinámicos asíncronos — `forRootAsync` {#async-dynamic-modules--forrootasync}

Úsalo cuando la configuración misma provenga de fuentes asíncronas (un servicio
de configuración remoto, un gestor de secretos, un archivo específico de entorno):

```typescript
@Module({})
export class CacheModule {
  static forRootAsync(options: IAsyncCacheOptions): DynamicModule {
    return {
      module: CacheModule,
      imports: options.imports ?? [],
      providers: [
        {
          provide: CACHE_OPTIONS,
          useFactory: options.useFactory,
          inject:     options.inject ?? [],
        },
        CacheService,
      ],
      exports: [CacheService],
    };
  }
}
```

Lado del llamador:

```typescript
@Module({
  imports: [
    CacheModule.forRootAsync({
      imports: [ConfigModule],
      inject:  [ConfigService],
      useFactory: (config: ConfigService) => ({
        tier: config.get('cache.tier'),
        max:  config.get('cache.max'),
      }),
    }),
  ],
})
export class AppModule {}
```

La función `useFactory` se invoca una vez durante el arranque con las dependencias
de `inject` ya resueltas. Lo que devuelva se convierte en el valor vinculado
a `CACHE_OPTIONS`.

## Módulos globales {#global-modules}

Establecer `global: true` en un `DynamicModule` hace que sus exportaciones sean visibles
para cada módulo de la aplicación, sin necesidad de `imports`:

```typescript
return {
  module: ConfigModule,
  providers: [ConfigService],
  exports: [ConfigService],
  global: true,
};
```

Úsalo con moderación — los módulos globales son infraestructura del framework
(`ConfigModule`, `LoggerModule`). Los módulos de dominio deben requerir
importaciones explícitas.

## Composición de opciones entre llamadas a `forRoot` {#composing-options-across-forroot-calls}

Algunos módulos declaran recursos con nombre juntos en `forRoot` y vinculan
porciones de funcionalidad en `forFeature`. En el caso de `DatabaseModule`, se declaran
múltiples conexiones con nombre en `forRoot({ connections })` (los dialectos compatibles
son `'postgres'`, `'mysql'` y `'sqlite'`), mientras que `forFeature([...])`
registra las clases `@Repository` contra esas conexiones:

```typescript
DatabaseModule.forRoot({
  connections: {
    default: { dialect: 'postgres', connection: env.DATABASE_URL },
    reports: { dialect: 'sqlite',   connection: './reports.db' },
  },
})

DatabaseModule.forFeature([UsersRepository])
DatabaseModule.forFeature([ReportsRepository])
```

Por lo general, la implementación funciona así:

- `forRoot` registra la conexión *predeterminada* (y cualquier conexión con nombre)
  en el registro de conexiones.
- `forFeature` registra una conexión *adicional* en el registro
  y expone un servicio con alcance de funcionalidad que la utiliza.

## Creación de un módulo dinámico {#authoring-a-dynamic-module}

Una plantilla canónica:

```typescript
import { Module, type DynamicModule } from '@omnitron-dev/titan';
import { createToken } from '@omnitron-dev/titan/nexus';

export interface IMyModuleOptions {
  apiKey: string;
  timeout?: number;
}

// Hand-write the async-options shape, or use ModuleAsyncOptions from
// '@omnitron-dev/titan/nexus'. There is no IAsyncOptions / createOptionsToken
// export — use createToken<T>(name) for the options token.
export interface IMyModuleAsyncOptions {
  imports?: any[];
  useFactory: (...args: any[]) => IMyModuleOptions | Promise<IMyModuleOptions>;
  inject?: any[];
}

const MY_MODULE_OPTIONS = createToken<IMyModuleOptions>('MyModuleOptions');

@Module({})
export class MyModule {
  static forRoot(options: IMyModuleOptions): DynamicModule {
    return {
      module: MyModule,
      providers: [
        { provide: MY_MODULE_OPTIONS, useValue: options },
        MyService,
      ],
      exports: [MyService],
    };
  }

  static forRootAsync(options: IMyModuleAsyncOptions): DynamicModule {
    return {
      module: MyModule,
      imports: options.imports ?? [],
      providers: [
        {
          provide: MY_MODULE_OPTIONS,
          useFactory: options.useFactory,
          inject:     options.inject ?? [],
        },
        MyService,
      ],
      exports: [MyService],
    };
  }
}

@Injectable()
export class MyService {
  constructor(@Inject(MY_MODULE_OPTIONS) private readonly options: IMyModuleOptions) {}
}
```

Esta plantilla escala bien: cada módulo del ecosistema en `@omnitron-dev/titan-*`
está construido a partir del mismo esqueleto.

> **Asistentes con seguridad de tipos para proveedores y módulos:** `@omnitron-dev/titan/nexus` también
> exporta `defineFactory`, `defineClass`, `defineValue`, `defineExisting`,
> `defineProviders`, `createAsyncOptionsProvider`, `createServiceProvider`,
> `createAliasProvider` y `ModuleBuilder` / `moduleBuilder` para construir
> arreglos de proveedores y módulos dinámicos fuertemente tipados sin código repetitivo manual.

## Antipatrones {#anti-patterns}

- **Configuración en constantes a nivel de módulo.** Si tu módulo lee
  `process.env.X` al cargar el archivo, habrás perdido la capacidad de configuración
  que ofrecen los módulos dinámicos. Lee la configuración dentro de `forRoot` (para que el
  llamador pueda sobrescribirla) o a través de `ConfigService`.
- **Mutar las opciones después de `forRoot`.** Las opciones se convierten en un proveedor
  `useValue`; quedan congeladas en el momento del registro. Para cambiar la configuración,
  usa la recarga en caliente del módulo de [Configuración](../configuration/overview.md).
- **Mezclar las semánticas de `forRoot` y `forFeature`.** Si tu módulo
  no necesita configuración con alcance de funcionalidad, no inventes un
  `forFeature` — solo añade superficie de API sin ningún beneficio.
