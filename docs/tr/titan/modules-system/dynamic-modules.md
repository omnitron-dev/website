---
sidebar_position: 2
id: "tr/titan/modules-system/dynamic-modules"
slug: "/tr/docs/titan/modules-system/dynamic-modules"
title: "Dinamik Modüller"
description: "Yapılandırma alan modüller — forRoot, forFeature, asenkron fabrikalar."
locale: "tr"
canonicalId: "titan/modules-system/dynamic-modules"
canonicalSha256: "9cd1e09fcb47e308"
---

# Dinamik Modüller {#dynamic-modules}

Dinamik modül, bir fonksiyon tarafından üretilen bir modüldür. Modülün
sağlayıcıları (provider) çağıranın sağladığı yapılandırmaya bağlı olduğunda
bunları kullanın.

## Yapısı {#the-shape}

Dinamik bir modül bir `DynamicModule` tanımlayıcısı döndürür:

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

`DynamicModule` bir çalışma zamanı değeridir; sınıf üzerindeki statik
`@Module({})` dekoratörü yalnızca sınıfın bir modül olarak tanınması için
oradadır.

## `forRoot` ve `forFeature` karşılaştırması {#forroot-vs-forfeature}

Yaygın olarak izlenen bir konvansiyon:

- **`forRoot(options)`** — uygulama başına bir kez, kök modülde çağrılır.
  Modülü global olarak yapılandırır.
- **`forFeature(options)`** — birden çok kez çağrılır. İçe aktaran modülün
  kapsamına alınmış, özelliğe özgü bir dilim döndürür.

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

Her dinamik modülün ikisine de ihtiyacı yoktur. Çoğu durumda tek başına
`forRoot` yeterlidir.

## Asenkron dinamik modüller — `forRootAsync` {#async-dynamic-modules--forrootasync}

Yapılandırmanın kendisi asenkron kaynaklardan (uzak bir yapılandırma servisi,
bir gizli bilgi yöneticisi, ortama özgü bir dosya) geldiğinde kullanın:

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

Çağıran tarafı:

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

`useFactory`, önyükleme (bootstrap) sırasında çözümlenmiş `inject`
bağımlılıklarıyla bir kez çağrılır. Döndürdüğü her neyse `CACHE_OPTIONS`
token'ına bağlanan değer olur.

## Global modüller {#global-modules}

Bir `DynamicModule` üzerinde `global: true` ayarlamak, dışa aktarımlarını
`imports` gerektirmeden uygulamadaki her modül için görünür kılar:

```typescript
return {
  module: ConfigModule,
  providers: [ConfigService],
  exports: [ConfigService],
  global: true,
};
```

Ölçülü kullanın — global modüller framework altyapısı içindir
(`ConfigModule`, `LoggerModule`). Alan (domain) modülleri açık `imports`
gerektirmelidir.

## `forRoot` çağrıları arasında seçenekleri birleştirme {#composing-options-across-forroot-calls}

Bazı modüller birleştirmeye (ör. birden çok JWT sırrı, birden çok veritabanı
bağlantısı) ihtiyaç duyar. Örüntü şudur: bir kez `forRoot`, birçok kez
`forFeature`:

```typescript
DatabaseModule.forRoot({ default: 'postgres' })

DatabaseModule.forFeature({ name: 'analytics', dialect: 'clickhouse' })
DatabaseModule.forFeature({ name: 'reports',   dialect: 'sqlite'     })
```

Uygulama genellikle:

- `forRoot`, *varsayılan* bağlantıyı ve bağlantı kayıt defterini (registry)
  kaydeder.
- `forFeature`, kayıt defterine *ek* bir bağlantı kaydeder ve bunu kullanan,
  özelliğe özgü kapsamlı bir servis sunar.

## Dinamik bir modül yazma {#authoring-a-dynamic-module}

Kurallı (canonical) bir şablon:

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

Bu şablon ölçeklenir: `@omnitron-dev/titan-*` içindeki her ekosistem modülü
aynı iskeletten oluşturulur.

> **Tür güvenli sağlayıcı ve modül yardımcıları:** `@omnitron-dev/titan/nexus`
> ayrıca manuel basmakalıp kod olmadan güçlü tiplenmiş sağlayıcı dizileri ve
> dinamik modüller oluşturmak için `defineFactory`, `defineClass`, `defineValue`,
> `defineExisting`, `defineProviders`, `createAsyncOptionsProvider`,
> `createServiceProvider`, `createAliasProvider` ve `ModuleBuilder` / `moduleBuilder`
> yardımcılarını da dışa aktarır.

## Anti-örüntüler {#anti-patterns}

- **Modül düzeyindeki sabitlerde yapılandırma.** Modülünüz dosya yükleme
  zamanında `process.env.X` okuyorsa, dinamik modüllerin size sağladığı
  yapılandırılabilirliği kaybetmişsiniz demektir. Yapılandırmayı `forRoot` içinde
  (çağıranın geçersiz kılabilmesi için) veya `ConfigService` üzerinden okuyun.
- **`forRoot` sonrasında seçenekleri mutasyona uğratma.** Seçenekler bir
  `useValue` sağlayıcısına dönüşür; kayıt zamanında dondurulurlar. Yapılandırmayı
  değiştirmek için [Yapılandırma](../configuration/overview.md) modülünün sıcak
  yeniden yükleme (hot-reload) özelliğini kullanın.
- **`forRoot` ve `forFeature` semantiklerini karıştırma.** Modülünüzün özellik
  kapsamlı yapılandırmaya ihtiyacı yoksa, bir `forFeature` uydurmayın — hiçbir
  fayda sağlamadan API yüzeyini büyütür.
