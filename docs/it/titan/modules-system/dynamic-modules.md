---
sidebar_position: 2
id: "it/titan/modules-system/dynamic-modules"
slug: "/it/docs/titan/modules-system/dynamic-modules"
title: "Moduli dinamici"
description: "Moduli che accettano configurazione — forRoot, forFeature, factory asincrone."
locale: "it"
canonicalId: "titan/modules-system/dynamic-modules"
canonicalSha256: "9cd1e09fcb47e308"
---

# Moduli dinamici {#dynamic-modules}

Un modulo dinamico è un modulo prodotto da una funzione. Usali quando
i provider del modulo dipendono dalla configurazione fornita dal chiamante.

## La struttura {#the-shape}

Un modulo dinamico restituisce un descrittore `DynamicModule`:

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

Un `DynamicModule` è un valore a runtime; il decoratore statico `@Module({})`
sulla classe serve solo affinché la classe venga riconosciuta come
modulo.

## `forRoot` vs `forFeature` {#forroot-vs-forfeature}

Una convenzione ampiamente seguita:

- **`forRoot(options)`** — chiamato una volta per app, nel modulo radice.
  Configura il modulo globalmente.
- **`forFeature(options)`** — chiamato più volte. Restituisce una
  porzione specifica per la funzionalità, con ambito limitato al modulo che la importa.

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

Non tutti i moduli dinamici hanno bisogno di entrambi. `forRoot` da solo va bene nella maggior parte dei
casi.

## Moduli dinamici asincroni — `forRootAsync` {#async-dynamic-modules--forrootasync}

Usalo quando la configurazione stessa proviene da sorgenti asincrone (un servizio di
configurazione remoto, un secret manager, un file specifico per ambiente):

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

Lato chiamante:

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

La `useFactory` viene chiamata una volta durante il bootstrap con le dipendenze
`inject` risolte. Qualunque cosa restituisca diventa il valore associato
a `CACHE_OPTIONS`.

## Moduli globali {#global-modules}

Impostare `global: true` su un `DynamicModule` rende le sue esportazioni visibili
a ogni modulo dell'applicazione, senza richiedere `imports`:

```typescript
return {
  module: ConfigModule,
  providers: [ConfigService],
  exports: [ConfigService],
  global: true,
};
```

Usali con parsimonia — i moduli globali sono infrastruttura del framework
(`ConfigModule`, `LoggerModule`). I moduli di dominio dovrebbero richiedere
import espliciti.

## Composizione delle opzioni tra chiamate `forRoot` {#composing-options-across-forroot-calls}

Alcuni moduli richiedono composizione (ad es. più segreti JWT, più
connessioni al database). Il pattern è `forRoot` una volta, `forFeature`
più volte:

```typescript
DatabaseModule.forRoot({ default: 'postgres' })

DatabaseModule.forFeature({ name: 'analytics', dialect: 'clickhouse' })
DatabaseModule.forFeature({ name: 'reports',   dialect: 'sqlite'     })
```

Di solito l'implementazione:

- `forRoot` registra la connessione *predefinita* e il registro delle
  connessioni.
- `forFeature` registra una connessione *aggiuntiva* nel registro
  ed espone un servizio con ambito di funzionalità che la utilizza.

## Creazione di un modulo dinamico {#authoring-a-dynamic-module}

Un template canonico:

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

Questo template scala bene: ogni modulo dell'ecosistema in `@omnitron-dev/titan-*`
è costruito sullo stesso scheletro.

> **Helper type-safe per provider e moduli:** `@omnitron-dev/titan/nexus` esporta
> anche `defineFactory`, `defineClass`, `defineValue`, `defineExisting`,
> `defineProviders`, `createAsyncOptionsProvider`, `createServiceProvider`,
> `createAliasProvider` e `ModuleBuilder` / `moduleBuilder` per costruire
> array di provider e moduli dinamici fortemente tipizzati senza boilerplate manuale.

## Anti-pattern {#anti-patterns}

- **Configurazione in costanti a livello di modulo.** Se il tuo modulo legge
  `process.env.X` al momento del caricamento del file, hai perso la configurabilità
  offerta dai moduli dinamici. Leggi la configurazione dentro `forRoot` (così il
  chiamante può sovrascriverla) o tramite `ConfigService`.
- **Mutare le opzioni dopo `forRoot`.** Le opzioni diventano un provider
  `useValue`; vengono congelate al momento della registrazione. Per modificare la configurazione,
  usa l'hot-reload del modulo [Configurazione](../configuration/overview.md).
- **Mescolare le semantiche di `forRoot` e `forFeature`.** Se il tuo modulo
  non ha bisogno di una configurazione con ambito di funzionalità, non inventare un
  `forFeature` — aggiunge superficie API senza alcun beneficio.
