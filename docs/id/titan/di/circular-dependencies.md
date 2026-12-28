---
sidebar_position: 8
id: "id/titan/di/circular-dependencies"
slug: "/id/docs/titan/di/circular-dependencies"
title: "Dependensi Sirkular"
description: "Deteksi, diagnosis, dan putus siklus dalam grafik DI."
locale: "id"
canonicalId: "titan/di/circular-dependencies"
canonicalSha256: "4b3ec005aa876c7d"
---

# Dependensi Sirkular {#circular-dependencies}

Dependensi sirkular adalah siklus dalam grafik konstruktor: konstruktor A membutuhkan B, dan konstruktor B membutuhkan A. Container tidak dapat membangun salah satunya tanpa yang lain sudah terbangun terlebih dahulu. Nexus mendeteksi hal ini dan melempar `CircularDependencyError`.

```typescript
import { CircularDependencyError, forwardRef } from '@omnitron-dev/titan/nexus';
```

## Apa yang Anda lihat {#what-you-see}

```
CircularDependencyError: Circular dependency detected: UsersService
  The dependency chain forms a cycle:
  UsersService -> SessionService -> AuthService -> UsersService
```

Pesan tersebut (dibuat oleh pemformat kesalahan yang dapat ditindaklanjuti milik Nexus) menyebutkan setiap node dalam siklus secara berurutan, dan mencantumkan perbaikannya — mengekstrak service bersama, menggunakan lazy injection, beralih ke property injection, atau `forwardRef()`.

## Mengapa siklus berdampak buruk {#why-cycles-are-bad}

Selain "container tidak dapat menjalankan tugasnya":

- **Urutan konstruksi tidak terdefinisi.** Jika A dan B dapat dibangun dalam urutan tertentu, urutan tersebut akan memengaruhi semantik runtime. Pengujian bisa lolos pada satu urutan dan gagal pada urutan lainnya.
- **Refactoring menjadi rapuh.** Sebuah metode dipindahkan dari A ke B dan siklusnya tiba-tiba tertutup. Build menjadi gagal dan tidak ada yang tahu alasannya.
- **Indikasi masalah arsitektur (architectural smell).** Dua modul yang saling bergantung biasanya memiliki konsep bersama yang perlu diketahui oleh keduanya. Mengekstrak konsep tersebut hampir selalu merupakan langkah yang tepat.

## Tiga cara memutus siklus {#three-ways-to-break-a-cycle}

### 1. Ekstrak konsep bersama {#1-extract-the-shared-concept}

Sebagian besar siklus menyembunyikan konsep ketiga yang seharusnya menjadi modulnya sendiri.

```typescript
// Before — cycle:
//   UsersService → AuthService
//   AuthService  → UsersService

// After — extract:
class UsersDirectory { /* read-only user lookup */ }

class UsersService { constructor(private dir: UsersDirectory, private auth: AuthService) {} }
class AuthService  { constructor(private dir: UsersDirectory) {} }
// Now AuthService no longer depends on UsersService.
```

Ini adalah perbaikan yang paling bersih. Konsep ketiga tersebut biasanya berupa "directory", "registry", "context", atau "core" dari domain terkait.

### 2. Balikkan arah dependensi {#2-invert-the-dependency}

Jika A dan B benar-benar saling membutuhkan saat runtime, restrukturisasi kode sehingga dependensi konstruktor hanya berjalan satu arah:

```typescript
// Before:
class A { constructor(private b: B) {} foo() { this.b.bar(); } }
class B { constructor(private a: A) {} bar() { this.a.foo(); } }

// After: B publishes a callback, A injects nothing from B.
interface BarHandler { bar(): void; }

class A {
  private barHandler?: BarHandler;
  registerBarHandler(h: BarHandler) { this.barHandler = h; }
  foo() { this.barHandler?.bar(); }
}

class B {
  constructor(private a: A) { a.registerBarHandler(this); }
  bar() { /* … */ }
}
```

### 3. Resolusi lazy dengan `@Lazy` atau `resolveLazy` {#3-lazy-resolution-with-forwardref}

Gunakan **property decorator** `@Lazy(() => Token)` dari `@omnitron-dev/titan/decorators` (atau `container.resolveLazy(token)`) untuk menunda resolusi provider hingga properti diakses untuk pertama kalinya:

```typescript
import { Lazy } from '@omnitron-dev/titan/decorators';

class UsersService {
  @Lazy(() => AuthService)
  private auth!: AuthService;
}
```

> **`forwardRef()` hanya untuk `imports` modul.** Di Nexus,
> `forwardRef(() => OtherModule)` mengembalikan arrow function itu sendiri dan
> hanya dibuka (unwrapped) oleh module loader di dalam `@Module({ imports: [...] })`.
> Meneruskan `forwardRef(() => AuthService)` ke `@Inject(...)` akan mendaftarkan arrow
> function tersebut sebagai token DI literal dan gagal dengan `DependencyNotFoundError` saat
> runtime. Gunakan `@Lazy(() => AuthService)` pada properti atau
> `container.resolveLazy(token)` (dipasangkan dengan `createLazyToken`) untuk siklus
> provider sebagai gantinya.

Gunakan resolusi lazy seperlunya saja — pendekatan ini menyembunyikan wiring dan membuat grafik dependensi lebih sulit diikuti dibandingkan mengekstrak service bersama.

## Siklus antar modul vs siklus antar provider {#cycles-between-modules-vs-cycles-between-providers}

| Kesalahan                  | Lokasi                         | Deteksi                                |
| -------------------------- | ------------------------------ | -------------------------------------- |
| Siklus impor modul         | `@Module({ imports: [...] })`  | Penemuan modul (waktu boot)            |
| Siklus konstruktor provider | Signature konstruktor         | Analisis grafik container              |

Keduanya melempar error saat boot. Keduanya menyebutkan siklusnya. Keduanya memiliki tiga perbaikan yang sama.

## Menghindari siklus dalam desain {#avoiding-cycles-in-design}

### Susun modul secara berlapis {#layer-your-modules}

Urutkan modul ke dalam beberapa lapisan: core (tanpa dependensi domain), domain (bergantung pada core), dan feature (bergantung pada domain). Adanya siklus menandakan pelanggaran lapisan.

| Lapisan | Contoh modul | Arah dependensi |
| --- | --- | --- |
| Feature | `BillingModule`, `UsersModule`, `OrdersModule` | Domain dan core |
| Domain | `AuthModule` | Core |
| Core | `LoggerModule`, `ConfigModule`, `DatabaseModule` | Infrastruktur bersama |

Lapisan yang lebih rendah dapat diimpor oleh lapisan yang lebih tinggi, tidak pernah sebaliknya.

### Tipe domain di modulnya sendiri {#domain-types-in-their-own-module}

Jika `UsersModule` dan `OrdersModule` sama-sama membutuhkan tipe `User`, tempatkan tipe tersebut di `UsersTypesModule` (atau file bersama `domain/users.types` yang mengekspor tipe tanpa provider). Kedua modul dapat mengimpor tipe tersebut tanpa bergantung pada implementasinya.

## Mendiagnosis siklus dalam grafik besar {#diagnosing-a-cycle-in-a-large-graph}

Ketika jalur siklusnya panjang, gunakan [DevTools](./devtools.md) untuk merender grafik container lengkap dan menemukan siklusnya secara visual.
