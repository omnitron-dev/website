---
sidebar_position: 2
id: "de/titan/modules-system/dynamic-modules"
slug: "/de/docs/titan/modules-system/dynamic-modules"
title: "Dynamische Module"
description: "Module, die Konfigurationen entgegennehmen — forRoot, forFeature, asynchrone Factories."
locale: "de"
canonicalId: "titan/modules-system/dynamic-modules"
canonicalSha256: "9cd1e09fcb47e308"
---

# Dynamische Module {#dynamic-modules}

Ein dynamisches Modul ist ein Modul, das von einer Funktion erzeugt wird. Verwenden Sie es, wenn
die Provider des Moduls von einer Konfiguration abhängen, die der Aufrufer bereitstellt.

## Die Struktur {#the-shape}

Ein dynamisches Modul gibt einen `DynamicModule`-Deskriptor zurück:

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

Ein `DynamicModule` ist ein Runtime-Wert; der statische `@Module({})`-Dekorator
an der Klasse dient lediglich dazu, dass die Klasse als
Modul erkannt wird.

## `forRoot` vs. `forFeature` {#forroot-vs-forfeature}

Eine weit verbreitete Konvention:

- **`forRoot(options)`** — wird einmal pro App im Root-Modul aufgerufen.
  Konfiguriert das Modul global.
- **`forFeature(options)`** — wird mehrfach aufgerufen. Gibt einen
  Feature-spezifischen Ausschnitt zurück, der auf das importierende Modul beschränkt ist.

```typescript
@Module({
  imports: [
    DatabaseModule.forRoot({ url: env.DATABASE_URL }),     // once, global
    UsersModule,                                            // imports DatabaseModule.forFeature internally
    OrdersModule,                                           // imports DatabaseModule.forFeature internally
  ],
})
export class AppModule {}

// Inside UsersModule:
@Module({
  imports: [
    DatabaseModule.forFeature({ entities: [User, UserSession] }),
  ],
  providers: [UsersService],
})
export class UsersModule {}
```

Nicht jedes dynamische Modul benötigt beides. `forRoot` allein reicht in den meisten
Fällen aus.

## Asynchrone dynamische Module — `forRootAsync` {#async-dynamic-modules--forrootasync}

Verwenden Sie dies, wenn die Konfiguration selbst aus asynchronen Quellen stammt (einem Remote-Konfigurationsdienst,
einem Secret-Manager oder einer umgebungsspezifischen Datei):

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

Aufruferseite:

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

`useFactory` wird einmal während des Bootstraps mit den aufgelösten
`inject`-Abhängigkeiten aufgerufen. Was immer sie zurückgibt, wird als Wert an
`CACHE_OPTIONS` gebunden.

## Globale Module {#global-modules}

Durch das Setzen von `global: true` auf einem `DynamicModule` werden dessen Exporte
für jedes Modul in der Anwendung sichtbar, ohne dass `imports` erforderlich sind:

```typescript
return {
  module: ConfigModule,
  providers: [ConfigService],
  exports: [ConfigService],
  global: true,
};
```

Setzen Sie dies sparsam ein — globale Module sind für Framework-Infrastruktur
(`ConfigModule`, `LoggerModule`) gedacht. Domänenmodule sollten explizite
Importe erfordern.

## Optionen über mehrere `forRoot`-Aufrufe hinweg zusammensetzen {#composing-options-across-forroot-calls}

Manche Module erfordern eine Zusammensetzung (z. B. mehrere JWT-Secrets, mehrere
Datenbankverbindungen). Das Muster lautet: einmal `forRoot`, mehrmals
`forFeature`:

```typescript
DatabaseModule.forRoot({ default: 'postgres' })

DatabaseModule.forFeature({ name: 'analytics', dialect: 'clickhouse' })
DatabaseModule.forFeature({ name: 'reports',   dialect: 'sqlite'     })
```

Die Implementierung übernimmt üblicherweise Folgendes:

- `forRoot` registriert die *Standard*-Verbindung sowie die
  Verbindungs-Registry.
- `forFeature` registriert eine *zusätzliche* Verbindung in der Registry
  und stellt einen Feature-spezifischen Service bereit, der diese verwendet.

## Ein dynamisches Modul erstellen {#authoring-a-dynamic-module}

Eine kanonische Vorlage:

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

Diese Vorlage skaliert: Jedes Ökosystem-Modul in `@omnitron-dev/titan-*`
basiert auf demselben Grundgerüst.

> **Typsichere Provider- und Modul-Hilfsfunktionen:** `@omnitron-dev/titan/nexus` exportiert außerdem
> `defineFactory`, `defineClass`, `defineValue`, `defineExisting`,
> `defineProviders`, `createAsyncOptionsProvider`, `createServiceProvider`,
> `createAliasProvider` sowie `ModuleBuilder` / `moduleBuilder`, um
> stark typisierte Provider-Arrays und dynamische Module ohne manuellen Boilerplate-Code zu erstellen.

## Anti-Patterns {#anti-patterns}

- **Konfiguration in Konstanten auf Modulebene.** Wenn Ihr Modul
  `process.env.X` bereits beim Laden der Datei liest, geht die Konfigurierbarkeit
  verloren, die dynamische Module bieten. Lesen Sie Konfigurationen innerhalb von `forRoot` (sodass der
  Aufrufer sie überschreiben kann) oder über `ConfigService`.
- **Optionen nach `forRoot` mutieren.** Optionen werden zu einem `useValue`-Provider;
  sie werden zum Zeitpunkt der Registrierung eingefroren. Um Konfigurationen zu ändern,
  verwenden Sie das Hot-Reloading des Moduls [Konfiguration](../configuration/overview.md).
- **Semantik von `forRoot` und `forFeature` vermischen.** Wenn Ihr Modul
  keine Feature-spezifische Konfiguration benötigt, erfinden Sie kein
  `forFeature` — das vergrößert die API-Oberfläche ohne Nutzen.
