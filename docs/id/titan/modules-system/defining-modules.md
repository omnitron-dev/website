---
sidebar_position: 1
id: "id/titan/modules-system/defining-modules"
slug: "/id/docs/titan/modules-system/defining-modules"
title: "Mendefinisikan Modul"
description: "Unit komposisi dalam Titan — apa itu modul, bagaimana cara menyusunnya, dan bagaimana merancangnya dengan baik."
locale: "id"
canonicalId: "titan/modules-system/defining-modules"
canonicalSha256: "3d04a36975e5d779"
---

# Mendefinisikan Modul {#defining-modules}

Sebuah modul adalah unit komposisi dalam Titan. Modul merupakan sebuah kelas dengan dekorator `@Module` yang mendeklarasikan tiga himpunan:

- **`providers`** — apa yang *disumbangkan* modul ini ke container.
- **`imports`** — apa yang *dibutuhkan* modul ini dari modul lain.
- **`exports`** — apa yang *diekspos* modul ini kepada pengimpornya.

```typescript
@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

Itulah keseluruhan permukaan bagi sebagian besar modul.

## Aturan visibilitas {#the-visibility-rule}

Sebuah provider terlihat oleh:

1. **Provider lain dalam modul yang sama** — selalu.
2. **Provider dalam modul yang mengimpor modul ini** — hanya jika provider tersebut tercantum dalam `exports`.

Sebuah provider yang ada di `providers` tetapi tidak di `exports` bersifat **privat untuk modul**. Provider tersebut dapat diinjeksikan oleh layanan di dalam modul ini, tetapi modul lain yang mengimpor modul ini tidak dapat melihatnya.

```typescript
@Module({
  providers: [
    UsersService,         // exported below — public
    UsersRepository,      // not exported — private to this module
    UsersValidator,       // not exported — private
  ],
  exports: [UsersService],
})
export class UsersModule {}
```

Ini adalah aturan enkapsulasi yang sama seperti yang diberikan oleh modul di sistem modular mana pun. Gunakanlah aturan ini. Modul yang mengekspor segalanya lebih sulit untuk di-refactor dibandingkan modul yang hanya mengekspor permukaan publiknya.

## Aturan komposisi {#the-composition-rule}

`imports` bersifat transitif satu arah: jika `A` mengimpor `B`, maka `A` dapat menggunakan ekspor milik `B`. Sifat ini **tidak** transitif melintasi modul — jika `A` mengimpor `B` dan `B` mengimpor `C`, maka `A` tidak secara otomatis melihat ekspor milik `C`, kecuali `B` mengekspornya kembali.

```typescript
@Module({
  imports: [LoggerModule, ConfigModule],
  exports: [LoggerModule],   // re-export so importers of MyModule see LoggerModule too
})
export class MyModule {}
```

Lakukan ekspor ulang ketika Anda ingin *membundel* suatu dependensi ke dalam kontrak publik Anda. Jika tidak, pengimpor sebaiknya mengimpor langsung apa yang mereka butuhkan.

## Contoh lengkap {#a-complete-example}

```typescript
import { Module, Service, Injectable, Inject } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { LoggerModule, type LoggerService } from '@omnitron-dev/titan/module/logger';
import { ConfigModule, type ConfigService } from '@omnitron-dev/titan/module/config';

@Injectable()
class UsersRepository {
  constructor(private readonly config: ConfigService) {}
  async findById(id: string) { /* … */ }
}

@Service('users@1.0.0')
class UsersService {
  constructor(
    private readonly repo: UsersRepository,
    private readonly logger: LoggerService,
  ) {}

  @Public()
  async findById(id: string) {
    this.logger.info('findById', { id });
    return this.repo.findById(id);
  }
}

@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

Baca strukturnya dari atas ke bawah:

- `UsersRepository` bersifat privat untuk modul. Ia menyimpan `ConfigService` yang diinjeksikan (terlihat karena kita mengimpor `ConfigModule`).
- `UsersService` diekspor. Ia bergantung pada `UsersRepository` (modul yang sama) dan `LoggerService` (diimpor).
- `UsersModule` mengekspor `UsersService` sehingga modul lain yang mengimpor `UsersModule` dapat menginjeksikannya.

## Modul akar {#the-root-module}

Ada satu modul yang istimewa: modul yang Anda teruskan ke `Application.create`. Modul ini disebut **root**. `imports` transitif dari modul akar membentuk keseluruhan container.

Modul akar biasanya tidak memiliki provider sendiri — ia hanya menyusun modul-modul lainnya:

```typescript
@Module({
  imports: [
    AuthModule.forRoot({ jwt: { secret: env.JWT_SECRET } }),
    DatabaseModule.forRoot({ url: env.DATABASE_URL }),
    UsersModule,
    OrdersModule,
    PaymentsModule,
  ],
})
export class AppModule {}

const app = await Application.create(AppModule);
```

Ini adalah konvensi yang kuat. Artinya, modul akar adalah "manifes" aplikasi Anda — buka `AppModule` dan Anda dapat melihat komponen apa saja yang membentuk aplikasi tersebut.

## Modul statis vs dinamis {#static-vs-dynamic-modules}

Contoh di atas adalah **modul statis** — strukturnya bersifat tetap dan dideklarasikan pada saat definisi kelas. Sebagian besar modul dalam codebase Anda akan bersifat statis.

Sebuah **modul dinamis** dibuat oleh metode statis `forRoot()` / `forFeature()` yang mengembalikan `DynamicModule`. Modul dinamis menerima konfigurasi:

```typescript
DatabaseModule.forRoot({ url: env.DATABASE_URL, dialect: 'postgres' })
```

Lihat [Modul Dinamis](./dynamic-modules.md) untuk detailnya.

## Identitas modul {#module-identity}

Modul diidentifikasi berdasarkan **referensi kelas**, bukan berdasarkan nama. Mengimpor kelas modul yang sama dua kali merupakan no-op; framework akan melakukan deduplikasi. Mengimpor dua kelas yang *berbeda* yang sama-sama mengekspor kelas provider yang sama adalah sebuah konflik — container akan melempar galat saat registrasi dengan pesan error yang jelas.

Artinya, Anda tidak dapat memiliki dua `UsersModule` dalam aplikasi yang sama. Jika Anda ingin menyusun dua layanan yang tidak saling terkait yang sama-sama mengelola "users", berilah nama yang berbeda untuk masing-masing modul.

## Merancang dengan baik {#designing-well}

Beberapa aturan praktis yang sangat bermanfaat seiring berkembangnya codebase:

### Satu modul per bounded context {#one-module-per-bounded-context}

Kelompokkan layanan berdasarkan konsep domain yang dilayaninya, bukan berdasarkan lapisan teknisnya. `UsersModule` berisi `UsersService`, `UsersRepository`, dan `UsersValidator`. Ia **tidak** berisi `EmailService` meskipun modul pengguna mengirimkan email selamat datang — itu ditempatkan di `NotificationsModule`, yang kemudian diimpor oleh `UsersModule`.

Modul yang berkembang melebihi 5–10 provider biasanya merupakan dua modul yang menyamar sebagai satu modul. Pisahkanlah.

### Jaga agar `exports` tetap minimal {#keep-exports-minimal}

Jika sebuah provider tidak perlu terlihat di luar modul, jangan mengekspornya. Permukaan ekspor yang lebih kecil lebih mudah untuk di-refactor.

### Hindari impor sirkular {#avoid-circular-imports}

Jika `A` mengimpor `B` dan `B` mengimpor `A`, kedua modul tersebut perlu ditata ulang. Framework akan mendeteksi hal ini saat boot dan melempar galat beserta jalur siklus yang jelas. Perbaikan yang umum dilakukan:

- Ekstrak modul ketiga yang menjadi dependensi bagi `A` dan `B`.
- Gunakan antarmuka bersama dalam modul terpisah yang diimplementasikan oleh keduanya.

Lihat [Dependensi Sirkular](../di/circular-dependencies.md).

### Bundel modul infrastruktur terkait dengan `forRoot` {#bundle-related-infra-modules-with-forroot}

`AuthModule.forRoot({ jwt: { … } })` lebih baik daripada meminta setiap pemanggil merangkai `JwtSigner` dan `JwtVerifier` sendiri. Sediakan titik masuk tingkat tinggi yang menyusun provider tingkat rendah tersebut.
