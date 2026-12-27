---
sidebar_position: 2
id: "id/titan/modules-system/dynamic-modules"
slug: "/id/docs/titan/modules-system/dynamic-modules"
title: "Modul Dinamis"
description: "Modul yang menerima konfigurasi — forRoot, forFeature, dan factory asinkron."
locale: "id"
canonicalId: "titan/modules-system/dynamic-modules"
canonicalSha256: "e9197e46911211b8"
---

# Modul Dinamis {#dynamic-modules}

Modul dinamis adalah modul yang dihasilkan oleh sebuah fungsi. Gunakan modul ini ketika
provider modul bergantung pada konfigurasi yang diberikan oleh pemanggil.

## Bentuknya {#the-shape}

Modul dinamis mengembalikan deskriptor `DynamicModule`:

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

`DynamicModule` adalah nilai runtime; dekorator statis `@Module({})`
pada kelas hanya ada agar kelas tersebut dikenali sebagai sebuah
modul.

## `forRoot` vs `forFeature` {#forroot-vs-forfeature}

Konvensi yang banyak diikuti:

- **`forRoot(options)`** — dipanggil sekali per aplikasi, di modul root.
  Mengonfigurasi modul secara global.
- **`forFeature(options)`** — dipanggil beberapa kali. Mengembalikan bagian
  khusus fitur, dengan cakupan terbatas pada modul yang mengimpornya.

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

Tidak semua modul dinamis membutuhkan keduanya. `forRoot` saja sudah cukup
untuk sebagian besar kasus.

## Modul dinamis asinkron — `forRootAsync` {#async-dynamic-modules--forrootasync}

Gunakan ketika konfigurasi itu sendiri berasal dari sumber asinkron (layanan
konfigurasi jarak jauh, pengelola rahasia, atau berkas khusus lingkungan):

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

Sisi pemanggil:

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

`useFactory` dipanggil sekali saat bootstrap dengan dependensi `inject`
yang telah diselesaikan. Apa pun yang dikembalikannya menjadi nilai yang diikat
ke `CACHE_OPTIONS`.

## Modul global {#global-modules}

Menetapkan `global: true` pada `DynamicModule` membuat ekspornya terlihat
oleh setiap modul dalam aplikasi, tanpa memerlukan `imports`:

```typescript
return {
  module: ConfigModule,
  providers: [ConfigService],
  exports: [ConfigService],
  global: true,
};
```

Gunakan seperlunya saja — modul global diperuntukkan bagi infrastruktur framework
(`ConfigModule`, `LoggerModule`). Modul domain sebaiknya mewajibkan impor
secara eksplisit.

## Menyusun opsi di seluruh pemanggilan `forRoot` {#composing-options-across-forroot-calls}

Beberapa modul memerlukan komposisi (misalnya beberapa secret JWT, beberapa
koneksi database). Polanya adalah `forRoot` sekali, dan `forFeature`
berkali-kali:

```typescript
DatabaseModule.forRoot({ default: 'postgres' })

DatabaseModule.forFeature({ name: 'analytics', dialect: 'clickhouse' })
DatabaseModule.forFeature({ name: 'reports',   dialect: 'sqlite'     })
```

Implementasinya biasanya:

- `forRoot` mendaftarkan koneksi *default* dan registri
  koneksi.
- `forFeature` mendaftarkan koneksi *tambahan* di dalam registri
  dan mengekspos layanan bercakupan fitur yang menggunakannya.

## Membuat modul dinamis {#authoring-a-dynamic-module}

Templat kanonis:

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

Templat ini mudah diskalakan: setiap modul ekosistem di `@omnitron-dev/titan-*`
dibangun dari kerangka yang sama.

## Anti-pola {#anti-patterns}

- **Konfigurasi dalam konstanta tingkat modul.** Jika modul Anda membaca
  `process.env.X` saat berkas dimuat, Anda kehilangan kemampuan konfigurasi
  yang diberikan oleh modul dinamis. Baca konfigurasi di dalam `forRoot` (agar
  pemanggil dapat menimpanya) atau melalui `ConfigService`.
- **Mengubah opsi setelah `forRoot`.** Opsi menjadi provider `useValue`;
  nilainya dibekukan saat pendaftaran. Untuk mengubah konfigurasi,
  gunakan hot-reload dari modul [Konfigurasi](../configuration/overview.md).
- **Mencampuradukkan semantik `forRoot` dan `forFeature`.** Jika modul Anda
  tidak memerlukan konfigurasi bercakupan fitur, jangan membuat-buat
  `forFeature` — itu hanya menambah permukaan API tanpa manfaat.
