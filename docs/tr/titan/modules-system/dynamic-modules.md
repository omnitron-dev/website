---
sidebar_position: 2
id: "tr/titan/modules-system/dynamic-modules"
slug: "/tr/docs/titan/modules-system/dynamic-modules"
title: "Dinamik Modüller"
description: "Yapılandırma alan modüller — forRoot, forFeature, asenkron fabrikalar."
locale: "tr"
canonicalId: "titan/modules-system/dynamic-modules"
canonicalSha256: "284b7e07cbc9ec47"
---

# Dinamik Modüller {#dynamic-modules}

Dinamik modül, bir fonksiyon tarafından üretilen modüldür. Modülün
sağlayıcıları (providers) çağıran tarafın verdiği yapılandırmaya bağlı
olduğunda dinamik modülleri kullanın.

## Yapı {#the-shape}

Bir dinamik modül, `DynamicModule` tanımlayıcısı döndürür:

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
`@Module({})` dekoratörü yalnızca sınıfın bir modül olarak tanınması
için oradadır.

## `forRoot` ve `forFeature` {#forroot-vs-forfeature}

Yaygın olarak izlenen bir uzlaşı:

- **`forRoot(options)`** — uygulama başına bir kez, kök modülde
  çağrılır. Modülü global olarak yapılandırır.
- **`forFeature(options)`** — birden fazla kez çağrılır. İçe aktaran
  modül kapsamıyla sınırlandırılmış, özelliğe özgü bir dilim döndürür.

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

Her dinamik modülün ikisine birden ihtiyacı yoktur. Çoğu durum için
yalnızca `forRoot` yeterlidir.

## Asenkron dinamik modüller — `forRootAsync` {#async-dynamic-modules--forrootasync}

Yapılandırmanın kendisi asenkron kaynaklardan (uzak bir yapılandırma
servisi, bir gizli anahtar yöneticisi, ortama özgü bir dosya)
geldiğinde kullanın:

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

`useFactory`, önyükleme sırasında çözümlenen `inject` bağımlılıklarıyla
bir kez çağrılır. Döndürdüğü değer ne olursa olsun `CACHE_OPTIONS`
token'ına bağlanan değer haline gelir.

## Global modüller {#global-modules}

Bir `DynamicModule` üzerinde `global: true` ayarlamak, dışa aktardıklarını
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
(`ConfigModule`, `LoggerModule`). Alan (domain) modülleri açık
içe aktarmalar gerektirmelidir.

## `forRoot` çağrıları arasında seçenekleri birleştirme {#composing-options-across-forroot-calls}

Bazı modüller adlandırılmış kaynakları `forRoot` içinde birlikte bildirir
ve özellik dilimlerini `forFeature` içinde bağlar. `DatabaseModule` için
birden fazla adlandırılmış bağlantı `forRoot({ connections })` içinde
bildirilir (desteklenen diyalektler `'postgres'`, `'mysql'` ve `'sqlite'`
şeklindedir), `forFeature([...])` ise `@Repository` sınıflarını bu
bağlantılara kaydeder:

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

- `forRoot`, bağlantı kayıt defterine *varsayılan* bağlantıyı (ve
  adlandırılmış tüm bağlantıları) kaydeder.
- `forFeature`, kayıt defterine *ek* bir bağlantı kaydeder ve bunu
  kullanan özellik kapsamlı bir servis sunar.

## Dinamik modül yazma {#authoring-a-dynamic-module}

Kanonik bir şablon:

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

Bu şablon iyi ölçeklenir: `@omnitron-dev/titan-*` içindeki her ekosistem
modülü aynı iskelet üzerine kuruludur.

> **Tip güvenli sağlayıcı ve modül yardımcıları:** `@omnitron-dev/titan/nexus`
> ayrıca manuel tekrar eden kodlar olmadan güçlü tipli sağlayıcı dizileri ve
> dinamik modüller oluşturmak için `defineFactory`, `defineClass`, `defineValue`,
> `defineExisting`, `defineProviders`, `createAsyncOptionsProvider`,
> `createServiceProvider`, `createAliasProvider` ve `ModuleBuilder` /
> `moduleBuilder` yardımcılarını dışa aktarır.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Modül düzeyindeki sabitlerde yapılandırma.** Modülünüz dosya yükleme
  sırasında `process.env.X` okuyorsa, dinamik modüllerin size sunduğu
  yapılandırılabilirliği kaybetmişsiniz demektir. Yapılandırmayı
  `forRoot` içinde (böylece çağıran taraf geçersiz kılabilir) veya
  `ConfigService` üzerinden okuyun.
- **`forRoot` sonrasında seçenekleri mutasyona uğratma.** Seçenekler bir
  `useValue` sağlayıcısına dönüşür; kayıt anında dondurulurlar.
  Yapılandırmayı değiştirmek için [Yapılandırma](../configuration/overview.md)
  modülünün çalışırken yeniden yükleme (hot-reload) özelliğini kullanın.
- **`forRoot` ve `forFeature` semantiğini karıştırma.** Modülünüzün
  özellik kapsamlı yapılandırmaya ihtiyacı yoksa, yapay bir `forFeature`
  icat etmeyin — hiçbir fayda sağlamadan API yüzeyini genişletir.
