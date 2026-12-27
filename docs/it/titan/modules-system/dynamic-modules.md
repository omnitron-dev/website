---
sidebar_position: 2
id: "it/titan/modules-system/dynamic-modules"
slug: "/it/docs/titan/modules-system/dynamic-modules"
title: "Moduli dinamici"
description: "Moduli che accettano una configurazione — forRoot, forFeature, factory asincrone."
locale: "it"
canonicalId: "titan/modules-system/dynamic-modules"
canonicalSha256: "e9197e46911211b8"
---

# Moduli dinamici {#dynamic-modules}

Un modulo dinamico è un modulo prodotto da una funzione. Usali quando
i provider del modulo dipendono da una configurazione fornita dal chiamante.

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

Un `DynamicModule` è un valore a runtime; il decoratore statico
`@Module({})` sulla classe serve soltanto affinché la classe venga
riconosciuta come modulo.

## `forRoot` vs `forFeature` {#forroot-vs-forfeature}

Una convenzione ampiamente seguita:

- **`forRoot(options)`** — chiamato una sola volta per app, nel modulo radice.
  Configura il modulo globalmente.
- **`forFeature(options)`** — chiamato più volte. Restituisce una porzione
  specifica per la funzionalità, con visibilità limitata al modulo importatore.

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

Non ogni modulo dinamico ha bisogno di entrambi. Nella maggior parte dei casi
`forRoot` da solo è sufficiente.

## Moduli dinamici asincroni — `forRootAsync` {#async-dynamic-modules--forrootasync}

Usalo quando la configurazione stessa proviene da sorgenti asincrone (un servizio
di configurazione remoto, un secret manager, un file specifico per ambiente):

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

La `useFactory` viene chiamata una sola volta durante il bootstrap con le
dipendenze `inject` risolte. Qualunque cosa restituisca diventa il valore
associato a `CACHE_OPTIONS`.

## Moduli globali {#global-modules}

Impostare `global: true` su un `DynamicModule` rende i suoi export visibili
a ogni modulo dell'applicazione, senza necessità di `imports`:

```typescript
return {
  module: ConfigModule,
  providers: [ConfigService],
  exports: [ConfigService],
  global: true,
};
```

Usalo con parsimonia — i moduli globali sono infrastruttura del framework
(`ConfigModule`, `LoggerModule`). I moduli di dominio dovrebbero richiedere
importazioni esplicite.

## Comporre opzioni tra chiamate `forRoot` {#composing-options-across-forroot-calls}

Alcuni moduli richiedono composizione (ad es. più segreti JWT, più
connessioni al database). Il pattern è `forRoot` una volta, `forFeature`
molte volte:

```typescript
DatabaseModule.forRoot({ default: 'postgres' })

DatabaseModule.forFeature({ name: 'analytics', dialect: 'clickhouse' })
DatabaseModule.forFeature({ name: 'reports',   dialect: 'sqlite'     })
```

Tipicamente l'implementazione:

- `forRoot` registra la connessione *predefinita* e il registro delle connessioni.
- `forFeature` registra una connessione *aggiuntiva* nel registro ed espone
  un servizio con scope limitato alla funzionalità che la utilizza.

## Scrivere un modulo dinamico {#authoring-a-dynamic-module}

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
è costruito a partire dallo stesso scheletro.

## Anti-pattern {#anti-patterns}

- **Configurazione in costanti a livello di modulo.** Se il tuo modulo legge
  `process.env.X` al momento del caricamento del file, hai perso la
  configurabilità offerta dai moduli dinamici. Leggi la configurazione dentro
  `forRoot` (in modo che il chiamante possa sovrascriverla) oppure tramite
  `ConfigService`.
- **Mutare le opzioni dopo `forRoot`.** Le opzioni diventano un provider
  `useValue`; vengono congelate al momento della registrazione. Per modificare
  la configurazione, usa il ricaricamento a caldo (hot-reload) del modulo di
  [Configurazione](../configuration/overview.md).
- **Mescolare la semantica di `forRoot` e `forFeature`.** Se il tuo modulo
  non ha bisogno di una configurazione con scope per funzionalità, non
  inventare un `forFeature` — aggiunge superficie API senza alcun beneficio.
