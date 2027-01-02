---
sidebar_position: 1
id: "id/titan/modules-system/defining-modules"
slug: "/id/docs/titan/modules-system/defining-modules"
title: "Mendefinisikan Modul"
description: "Unit komposisi dalam Titan — apa itu modul, bagaimana cara menyusunnya, dan bagaimana merancangnya dengan baik."
locale: "id"
canonicalId: "titan/modules-system/defining-modules"
canonicalSha256: "b2c522c391b4f57d"
---

# Mendefinisikan Modul {#defining-modules}

Modul adalah unit komposisi dalam Titan. Modul merupakan sebuah kelas dengan
dekorator `@Module` yang mendeklarasikan tiga himpunan:

- **`providers`** — apa yang *dikontribusikan* modul ini ke container.
- **`imports`** — apa yang *dibutuhkan* modul ini dari modul lain.
- **`exports`** — apa yang *diekspos* modul ini kepada pengimpor.

```typescript
@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

Itulah keseluruhan antarmuka untuk sebagian besar modul.

## Aturan visibilitas {#the-visibility-rule}

Sebuah provider terlihat oleh:

1. **Provider lain dalam modul yang sama** — selalu terlihat.
2. **Provider dalam modul yang mengimpor modul ini** — hanya jika
   provider tersebut tercantum dalam `exports`.

Provider yang berada di dalam `providers` tetapi tidak di dalam `exports` bersifat **privat terhadap modul** (module-private).
Provider tersebut dapat diinjeksi oleh layanan dalam modul ini, tetapi modul lain
yang mengimpor modul ini tidak dapat melihatnya.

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

Ini adalah aturan enkapsulasi yang sama seperti yang diberikan oleh modul dalam sistem modular
mana pun. Manfaatkan aturan ini. Modul yang mengekspor semuanya lebih sulit untuk di-refactor
daripada modul yang hanya mengekspor antarmuka publiknya.

## Aturan komposisi {#the-composition-rule}

`imports` bersifat transitif dalam satu arah: jika `A` mengimpor `B`, maka `A`
dapat menggunakan ekspor milik `B`. Sifat ini **tidak** bersifat transitif lintas tingkat — jika `A`
mengimpor `B` dan `B` mengimpor `C`, maka `A` tidak secara otomatis melihat
ekspor milik `C` kecuali jika `B` mengekspornya kembali (re-export).

```typescript
@Module({
  imports: [LoggerModule, ConfigModule],
  exports: [LoggerModule],   // re-export so importers of MyModule see LoggerModule too
})
export class MyModule {}
```

Lakukan re-export saat Anda ingin *membundel* suatu dependensi ke dalam kontrak publik
Anda. Jika tidak, pengimpor sebaiknya mengimpor apa yang mereka butuhkan secara langsung.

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
    this.logger.info({ id }, 'findById');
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

- `UsersRepository` bersifat privat terhadap modul. Kelas ini menyimpan
  `ConfigService` yang diinjeksi (terlihat karena kita mengimpor `ConfigModule`).
- `UsersService` diekspor. Layanan ini bergantung pada `UsersRepository` (modul yang
  sama) dan `LoggerService` (diimpor).
- `UsersModule` mengekspor `UsersService` sehingga modul lain yang mengimpor
  `UsersModule` dapat menginjeksikannya.

## Modul root {#the-root-module}

Ada satu modul yang istimewa: modul yang Anda teruskan ke `Application.create`. Modul ini
disebut **root**. `imports` transitif dari modul root membentuk keseluruhan
container.

Modul root biasanya tidak memiliki provider sendiri — modul ini hanya menyusun
modul-modul lainnya:

```typescript
@Module({
  imports: [
    AuthModule.forRoot({ jwtSecret: env.JWT_SECRET }),
    DatabaseModule.forRoot({
      connection: { dialect: 'postgres', connection: env.DATABASE_URL },
    }),
    UsersModule,
    OrdersModule,
    PaymentsModule,
  ],
})
export class AppModule {}

const app = await Application.create(AppModule);
```

Ini adalah konvensi yang kuat. Artinya, modul root adalah
"manifes" dari aplikasi Anda — buka `AppModule` dan Anda langsung melihat komponen
penyusun aplikasi tersebut.

## Modul statis vs dinamis {#static-vs-dynamic-modules}

Contoh di atas adalah **modul statis** — modul ini memiliki struktur tetap
yang dideklarasikan saat definisi kelas. Sebagian besar modul di dalam codebase Anda akan
bersifat statis.

**Modul dinamis** dibuat oleh metode statis `forRoot()` /
`forFeature()` yang mengembalikan `DynamicModule`. Modul dinamis
menerima konfigurasi:

```typescript
DatabaseModule.forRoot({
  connection: { dialect: 'postgres', connection: env.DATABASE_URL },
})
```

Lihat [Modul Dinamis](./dynamic-modules.md) untuk detailnya.

## Identitas modul {#module-identity}

Modul diidentifikasi berdasarkan **referensi kelas**, bukan berdasarkan nama. Mengimpor
kelas modul yang sama dua kali merupakan no-op; framework akan melakukan deduplikasi.
Mengimpor dua kelas *berbeda* yang keduanya mengekspor kelas provider yang sama
merupakan konflik — container akan melempar error yang jelas pada saat registrasi.

Ini berarti Anda tidak dapat memiliki dua `UsersModule` dalam aplikasi yang
sama. Jika Anda ingin menyusun dua layanan yang tidak saling terkait yang keduanya
mengelola "users", berilah nama yang berbeda pada masing-masing modul.

## Merancang dengan baik {#designing-well}

Beberapa aturan praktis yang sangat bermanfaat seiring pertumbuhan codebase:

### Satu modul per bounded context {#one-module-per-bounded-context}

Kelompokkan layanan berdasarkan konsep domain yang dilayaninya, bukan berdasarkan lapisan
teknis. `UsersModule` berisi `UsersService`, `UsersRepository`, dan
`UsersValidator`. Modul ini **tidak** berisi `EmailService` meskipun
modul pengguna mengirimkan email selamat datang — layanan tersebut ditempatkan di `NotificationsModule`,
yang kemudian diimpor oleh `UsersModule`.

Modul yang berkembang melebihi 5–10 provider biasanya adalah dua modul
yang menyamar sebagai satu modul. Pisahkan.

### Pertahankan `exports` seminimal mungkin {#keep-exports-minimal}

Jika suatu provider tidak perlu terlihat di luar modul, jangan
ekspor provider tersebut. Antarmuka ekspor yang lebih kecil lebih mudah untuk di-refactor.

### Hindari impor sirkular {#avoid-circular-imports}

Jika `A` mengimpor `B` dan `B` mengimpor `A`, kedua modul tersebut perlu
direstrukturisasi. Framework akan mendeteksi hal ini saat boot dan melempar error dengan
jalur siklus yang jelas. Perbaikan yang umum dilakukan:

- Ekstrak modul ketiga yang menjadi dependensi bagi `A` dan `B`.
- Gunakan antarmuka bersama di modul terpisah yang diimplementasikan oleh keduanya.

Lihat [Dependensi Sirkular](../di/circular-dependencies.md).

### Bundel modul infrastruktur terkait dengan `forRoot` {#bundle-related-infra-modules-with-forroot}

`AuthModule.forRoot({ jwtSecret: env.JWT_SECRET })` lebih baik daripada meminta setiap
pemanggil merangkai `JwtSigner` dan `JwtVerifier` sendiri. Sediakan
titik masuk tingkat tinggi yang menyusun provider tingkat rendah.
