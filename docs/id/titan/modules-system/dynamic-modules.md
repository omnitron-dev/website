---
sidebar_position: 2
id: "id/titan/modules-system/dynamic-modules"
slug: "/id/docs/titan/modules-system/dynamic-modules"
title: "Modul Dinamis"
description: "Modul yang menerima konfigurasi — forRoot, forFeature, dan factory asinkron."
locale: "id"
canonicalId: "titan/modules-system/dynamic-modules"
canonicalSha256: "284b7e07cbc9ec47"
---

# Modul Dinamis {#dynamic-modules}

Modul dinamis adalah modul yang dihasilkan oleh sebuah fungsi. Gunakan modul ini ketika provider modul bergantung pada konfigurasi yang diberikan oleh pemanggil.

## Struktur {#the-shape}

Sebuah modul dinamis mengembalikan deskriptor `DynamicModule`:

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

`DynamicModule` adalah nilai runtime; dekorator statis `@Module({})` pada kelas hanya ada agar kelas tersebut dikenali sebagai sebuah modul.

## `forRoot` vs `forFeature` {#forroot-vs-forfeature}

Konvensi yang umum diikuti:

- **`forRoot(options)`** — dipanggil sekali per aplikasi, di modul root. Mengonfigurasi modul secara global.
- **`forFeature(options)`** — dipanggil beberapa kali. Mengembalikan bagian khusus fitur, yang cakupannya terbatas pada modul yang mengimpornya.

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

Tidak setiap modul dinamis membutuhkan keduanya. `forRoot` saja sudah cukup untuk sebagian besar kasus.

## Modul dinamis asinkron — `forRootAsync` {#async-dynamic-modules--forrootasync}

Gunakan saat konfigurasi itu sendiri berasal dari sumber asinkron (layanan konfigurasi jarak jauh, pengelola rahasia, atau file khusus lingkungan):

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

Di sisi pemanggil:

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

`useFactory` dipanggil sekali saat bootstrap dengan dependensi `inject` yang telah diselesaikan. Apa pun yang dikembalikannya menjadi nilai yang diikat ke `CACHE_OPTIONS`.

## Modul global {#global-modules}

Menetapkan `global: true` pada `DynamicModule` membuat ekspornya terlihat oleh setiap modul dalam aplikasi, tanpa perlu `imports`:

```typescript
return {
  module: ConfigModule,
  providers: [ConfigService],
  exports: [ConfigService],
  global: true,
};
```

Gunakan seperlunya — modul global adalah infrastruktur kerangka kerja (`ConfigModule`, `LoggerModule`). Modul domain sebaiknya tetap memerlukan impor secara eksplisit.

## Menyusun opsi di beberapa pemanggilan `forRoot` {#composing-options-across-forroot-calls}

Beberapa modul mendeklarasikan sumber daya bernama secara bersamaan di `forRoot` dan mengikat bagian fitur di `forFeature`. Untuk `DatabaseModule`, beberapa koneksi bernama dideklarasikan di `forRoot({ connections })` (dialek yang didukung adalah `'postgres'`, `'mysql'`, dan `'sqlite'`), sementara `forFeature([...])` mendaftarkan kelas `@Repository` ke koneksi tersebut:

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

Implementasinya biasanya:

- `forRoot` mendaftarkan koneksi *default* (serta semua koneksi bernama) di registri koneksi.
- `forFeature` mendaftarkan koneksi *tambahan* di registri dan mengekspos layanan dengan cakupan fitur yang menggunakannya.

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

Templat ini dapat diskalakan: setiap modul ekosistem di `@omnitron-dev/titan-*` dibangun dari kerangka yang sama.

> **Helper provider & modul yang aman secara tipe:** `@omnitron-dev/titan/nexus` juga mengekspor `defineFactory`, `defineClass`, `defineValue`, `defineExisting`, `defineProviders`, `createAsyncOptionsProvider`, `createServiceProvider`, `createAliasProvider`, serta `ModuleBuilder` / `moduleBuilder` untuk membangun array provider bertipe ketat dan modul dinamis tanpa boilerplate manual.

## Anti-pola {#anti-patterns}

- **Konfigurasi dalam konstanta tingkat modul.** Jika modul Anda membaca `process.env.X` saat file dimuat, Anda kehilangan kemampuan konfigurasi yang diberikan oleh modul dinamis. Baca konfigurasi di dalam `forRoot` (agar pemanggil dapat menimpanya) atau melalui `ConfigService`.
- **Memutasi opsi setelah `forRoot`.** Opsi menjadi provider `useValue`; opsi tersebut dibekukan saat pendaftaran. Untuk mengubah konfigurasi, gunakan hot-reload dari modul [Konfigurasi](../configuration/overview.md).
- **Mencampuradukkan semantik `forRoot` dan `forFeature`.** Jika modul Anda tidak membutuhkan konfigurasi dengan cakupan fitur, jangan membuat `forFeature` — hal itu hanya menambah permukaan API tanpa manfaat.
