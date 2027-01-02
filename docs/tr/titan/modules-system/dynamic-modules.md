---
sidebar_position: 2
id: "tr/titan/modules-system/dynamic-modules"
slug: "/tr/docs/titan/modules-system/dynamic-modules"
title: "Dinamik Modüller"
description: "Yapılandırma alan modüller — forRoot, forFeature, asenkron fabrikalar."
locale: "tr"
canonicalId: "titan/modules-system/dynamic-modules"
canonicalSha256: "e82eba5fdb790f86"
---

# Dinamik Modüller {#dynamic-modules}

Dinamik modül, bir fonksiyon tarafından üretilen modüldür. Modülün sağlayıcıları (providers) çağıran tarafın sağladığı yapılandırmaya bağlı olduğunda bunları kullanın.

## Yapısı {#the-shape}

Dinamik bir modül `DynamicModule` tanımlayıcısı döndürür:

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

`DynamicModule` çalışma zamanı (runtime) değeridir; sınıf üzerindeki statik `@Module({})` dekoratörü yalnızca sınıfın bir modül olarak tanınması için oradadır.

## `forRoot` ve `forFeature` Farkı {#forroot-vs-forfeature}

Yaygın olarak izlenen bir kural:

- **`forRoot(options)`** — uygulama başına bir kez, kök modülde çağrılır. Modülü global olarak yapılandırır.
- **`forFeature(options)`** — birden fazla kez çağrılır. İçe aktaran modüle özgü kapsamda (scoped) bir özellik dilimi döndürür.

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

Her dinamik modülün ikisine de ihtiyacı yoktur. Çoğu durumda yalnızca `forRoot` yeterlidir.

## Asenkron dinamik modüller — `forRootAsync` {#async-dynamic-modules--forrootasync}

Yapılandırmanın kendisi asenkron kaynaklardan (uzak yapılandırma servisi, gizli anahtar yöneticisi, ortama özgü dosya) geldiğinde kullanın:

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

Çağıran taraf:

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

`useFactory`, önyükleme (bootstrap) sırasında çözümlenmiş `inject` bağımlılıklarıyla bir kez çağrılır. Döndürdüğü değer `CACHE_OPTIONS` anahtarına bağlanan değer olur.

## Global modüller {#global-modules}

Bir `DynamicModule` üzerinde `global: true` ayarlamak, dışa aktarımlarını uygulamada `imports` gerektirmeden her modüle görünür kılar:

```typescript
return {
  module: ConfigModule,
  providers: [ConfigService],
  exports: [ConfigService],
  global: true,
};
```

İdareli kullanın — global modüller framework altyapısı içindir (`ConfigModule`, `LoggerModule`). Alan (domain) modülleri açık `imports` gerektirmelidir.

## `forRoot` çağrıları arasında seçenekleri birleştirme {#composing-options-across-forroot-calls}

Bazı modüller adlandırılmış kaynakları `forRoot` içinde birlikte bildirir ve özellik dilimlerini `forFeature` içinde bağlar. `DatabaseModule` için birden fazla adlandırılmış bağlantı `forRoot({ connections })` içinde bildirilirken (desteklenen diyalektler `'postgres'`, `'mysql'` ve `'sqlite'` şeklindedir), `forFeature([...])` bu bağlantılara karşı `@Repository` sınıflarını kaydeder:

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

Uygulama genellikle şu şekilde çalışır:

- `forRoot`, *varsayılan* bağlantıyı (ve adlandırılmış tüm bağlantıları) bağlantı kayıt defterine kaydeder.
- `forFeature`, kayıt defterine *ek* bir bağlantı kaydeder ve bunu kullanan özellik kapsamlı (feature-scoped) bir servis sunar.

## Dinamik modül yazma {#authoring-a-dynamic-module}

Standart bir şablon:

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

Bu şablon ölçeklenebilir: `@omnitron-dev/titan-*` içindeki her ekosistem modülü aynı iskeletten oluşturulur.

> **Tür güvenli sağlayıcı ve modül yardımcıları:** `@omnitron-dev/titan/nexus` ayrıca elle basmakalıp kod yazmadan güçlü tür denetimli sağlayıcı dizileri ve dinamik modüller oluşturmak için `defineFactory`, `defineClass`, `defineValue`, `defineExisting`, `defineProviders`, `createAsyncOptionsProvider`, `createServiceProvider`, `createAliasProvider` ve `ModuleBuilder` / `moduleBuilder` yardımcılarını da dışa aktarır.

## Anti-pattern'ler {#anti-patterns}

- **Modül düzeyindeki sabitlerde yapılandırma.** Modülünüz dosya yükleme zamanında `process.env.X` okuyorsa, dinamik modüllerin sağladığı yapılandırılabilirliği kaybetmişsiniz demektir. Yapılandırmayı `forRoot` içinde (çağıranın geçersiz kılabilmesi için) veya `ConfigService` aracılığıyla okuyun.
- **`forRoot` sonrası seçenekleri değiştirme.** Seçenekler bir `useValue` sağlayıcısına dönüşür; kayıt zamanında dondurulurlar. Yapılandırmayı değiştirmek için [Yapılandırma](../configuration/overview.md) modülünün anlık yeniden yükleme (hot-reload) özelliğini kullanın.
- **`forRoot` ve `forFeature` semantiğini karıştırma.** Modülünüzün özellik kapsamlı yapılandırmaya ihtiyacı yoksa, bir `forFeature` uydurmayın — hiçbir fayda sağlamadan API yüzeyini genişletir.
