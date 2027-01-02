---
sidebar_position: 2
id: "fr/titan/modules-system/dynamic-modules"
slug: "/fr/docs/titan/modules-system/dynamic-modules"
title: "Modules dynamiques"
description: "Modules acceptant une configuration — forRoot, forFeature, fabriques asynchrones."
locale: "fr"
canonicalId: "titan/modules-system/dynamic-modules"
canonicalSha256: "e82eba5fdb790f86"
---

# Modules dynamiques {#dynamic-modules}

Un module dynamique est un module produit par une fonction. Utilisez-les lorsque les fournisseurs du module dépendent d'une configuration fournie par l'appelant.

## La structure {#the-shape}

Un module dynamique renvoie un descripteur `DynamicModule` :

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

Un `DynamicModule` est une valeur d'exécution ; le décorateur statique `@Module({})` sur la classe n'est là que pour que la classe soit reconnue comme un module.

## `forRoot` face à `forFeature` {#forroot-vs-forfeature}

Une convention largement suivie :

- **`forRoot(options)`** — appelé une seule fois par application, dans le module racine. Configure le module globalement.
- **`forFeature(options)`** — appelé plusieurs fois. Renvoie une tranche spécifique à une fonctionnalité, limitée à la portée du module importateur.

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

Tous les modules dynamiques n'ont pas besoin des deux. `forRoot` seul suffit dans la plupart des cas.

## Modules dynamiques asynchrones — `forRootAsync` {#async-dynamic-modules--forrootasync}

Utilisez cette approche lorsque la configuration provient elle-même de sources asynchrones (un service de configuration distant, un gestionnaire de secrets, un fichier spécifique à l'environnement) :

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

Côté appelant :

```typescript
@Module({
  imports: [
    CacheModule.forRootAsync({
      imports: [ConfigModule],
      inject:  [CONFIG_SERVICE_TOKEN],
      useFactory: (config: ConfigService) => ({
        tier: config.get('cache.tier'),
        max:  config.get('cache.max'),
      }),
    }),
  ],
})
export class AppModule {}
```

La fonction `useFactory` est appelée une fois lors de l'amorçage avec les dépendances `inject` résolues. Tout ce qu'elle renvoie devient la valeur liée à `CACHE_OPTIONS`.

## Modules globaux {#global-modules}

Définir `global: true` sur un `DynamicModule` rend ses exportations visibles pour chaque module de l'application, sans aucun `imports` requis :

```typescript
return {
  module: ConfigModule,
  providers: [ConfigService],
  exports: [ConfigService],
  global: true,
};
```

À utiliser avec parcimonie — les modules globaux relèvent de l'infrastructure du framework (`ConfigModule`, `LoggerModule`). Les modules métier doivent exiger des importations explicites.

## Composer des options entre les appels `forRoot` {#composing-options-across-forroot-calls}

Certains modules déclarent ensemble des ressources nommées dans `forRoot` et lient des tranches fonctionnelles dans `forFeature`. Pour `DatabaseModule`, plusieurs connexions nommées sont déclarées dans `forRoot({ connections })` (les dialectes pris en charge sont `'postgres'`, `'mysql'` et `'sqlite'`), tandis que `forFeature([...])` enregistre les classes `@Repository` auprès de ces connexions :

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

L'implémentation procède généralement ainsi :

- `forRoot` enregistre la connexion *par défaut* (ainsi que toute connexion nommée) dans le registre des connexions.
- `forFeature` enregistre une connexion *supplémentaire* dans le registre et expose un service limité à la fonctionnalité qui l'utilise.

## Écrire un module dynamique {#authoring-a-dynamic-module}

Un modèle canonique :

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

Ce modèle passe à l'échelle : chaque module de l'écosystème dans `@omnitron-dev/titan-*` est construit sur le même squelette.

> **Aides typées pour les fournisseurs et modules :** `@omnitron-dev/titan/nexus` exporte également `defineFactory`, `defineClass`, `defineValue`, `defineExisting`, `defineProviders`, `createAsyncOptionsProvider`, `createServiceProvider`, `createAliasProvider`, ainsi que `ModuleBuilder` / `moduleBuilder` pour construire des tableaux de fournisseurs et des modules dynamiques fortement typés sans code répétitif manuel.

## Anti-modèles {#anti-patterns}

- **Configuration dans des constantes au niveau du module.** Si votre module lit `process.env.X` au chargement du fichier, vous perdez la configurabilité offerte par les modules dynamiques. Lisez la configuration à l'intérieur de `forRoot` (afin que l'appelant puisse la surcharger) ou via `ConfigService`.
- **Modification des options après `forRoot`.** Les options deviennent un fournisseur `useValue` ; elles sont figées au moment de l'enregistrement. Pour modifier la configuration, utilisez le rechargement à chaud du module [Configuration](../configuration/overview.md).
- **Mélange des sémantiques `forRoot` et `forFeature`.** Si votre module n'a pas besoin d'une configuration limitée à une fonctionnalité, n'inventez pas de `forFeature` — cela augmente la surface d'API sans aucun avantage.
