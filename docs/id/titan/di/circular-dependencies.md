---
sidebar_position: 8
id: "id/titan/di/circular-dependencies"
slug: "/id/docs/titan/di/circular-dependencies"
title: "Dependensi Melingkar"
description: "Deteksi, diagnosis, dan putus siklus pada grafik DI."
locale: "id"
canonicalId: "titan/di/circular-dependencies"
canonicalSha256: "00a038a7791a49a1"
---

# Dependensi Melingkar {#circular-dependencies}

Dependensi melingkar (*circular dependency*) adalah siklus pada grafik konstruktor: konstruktor A membutuhkan B, dan konstruktor B membutuhkan A. Container tidak dapat membangun salah satunya tanpa yang lain sudah dibangun terlebih dahulu. Nexus mendeteksi hal ini dan melempar `CircularDependencyError`.

```typescript
import { CircularDependencyError, forwardRef } from '@omnitron-dev/titan/nexus';
```

## Apa yang Anda lihat {#what-you-see}

```
CircularDependencyError: Circular dependency detected: UsersService
  The dependency chain forms a cycle:
  UsersService -> SessionService -> AuthService -> UsersService
```

Pesan tersebut (yang dibuat oleh pemformat *actionable-error* milik Nexus) menyebutkan setiap node dalam siklus secara berurutan dan mencantumkan opsi perbaikannya — mengekstrak service bersama, menggunakan injeksi lazy, beralih ke injeksi properti, atau `forwardRef()`.

## Mengapa siklus itu buruk {#why-cycles-are-bad}

Selain "container tidak dapat menjalankan tugasnya":

- **Urutan konstruksi tidak terdefinisi.** Jika A maupun B dapat dibangun dalam urutan tertentu, urutan tersebut akan memengaruhi semantik runtime. Pengujian bisa lolos pada satu urutan, tetapi gagal pada urutan lainnya.
- **Refactoring menjadi rapuh.** Satu metode dipindahkan dari A ke B dan siklus tiba-tiba terbentuk. Build rusak dan tidak ada yang tahu alasannya.
- **Indikasi masalah arsitektur (*architectural smell*).** Dua modul yang saling bergantung biasanya memiliki konsep bersama yang perlu diketahui oleh keduanya. Mengekstraknya hampir selalu menjadi langkah yang tepat.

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

Ini adalah perbaikan yang paling bersih. Konsep ketiga tersebut biasanya berupa "direktori", "registri", "konteks", atau "inti" (*core*) dari domain tersebut.

### 2. Balikkan arah dependensi {#2-invert-the-dependency}

Jika A dan B benar-benar saling membutuhkan saat runtime, atur ulang strukturnya agar dependensi konstruktor hanya berjalan satu arah:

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

### 3. Resolusi lazy dengan `forwardRef` {#3-lazy-resolution-with-forwardref}

`forwardRef` menunda resolusi referensi hingga pertama kali digunakan, sehingga memutus siklus pada waktu konstruksi:

```typescript
import { forwardRef } from '@omnitron-dev/titan/nexus';
import { Inject } from '@omnitron-dev/titan';

class UsersService {
  constructor(
    @Inject(forwardRef(() => AuthService)) private auth: AuthService,
  ) {}
}
```

Container melakukan resolusi `AuthService` saat field tersebut pertama kali *diakses*, bukan saat `UsersService` dibangun. Gunakan seperlunya — cara ini menyembunyikan alur pengaitan (*wiring*); pembaca kode di masa depan akan kesulitan menelusuri grafiknya.

Token lazy (`createLazyToken`) memiliki tujuan yang sama dengan API yang berbeda.

## Siklus antar-modul vs siklus antar-provider {#cycles-between-modules-vs-cycles-between-providers}

| Error                        | Lokasi                         | Deteksi                                |
| ---------------------------- | ------------------------------ | -------------------------------------- |
| Siklus impor modul           | `@Module({ imports: [...] })`  | Penemuan modul (waktu boot)            |
| Siklus konstruktor provider  | Signature konstruktor          | Analisis grafik container              |

Keduanya melempar error saat boot. Keduanya menyebutkan siklus yang terjadi. Keduanya memiliki tiga perbaikan yang sama.

## Menghindari siklus dalam desain {#avoiding-cycles-in-design}

### Susun lapisan modul Anda {#layer-your-modules}

Kelompokkan modul ke dalam beberapa lapisan: *core* (tanpa dependensi domain), *domain* (bergantung pada *core*), dan *feature* (bergantung pada *domain*). Adanya siklus menandakan pelanggaran batas lapisan.

| Lapisan | Contoh modul | Arah dependensi |
| --- | --- | --- |
| Feature | `BillingModule`, `UsersModule`, `OrdersModule` | Domain dan core |
| Domain | `AuthModule` | Core |
| Core | `LoggerModule`, `ConfigModule`, `DatabaseModule` | Infrastruktur bersama |

Lapisan yang lebih rendah dapat diimpor oleh lapisan yang lebih tinggi, namun tidak pernah sebaliknya.

### Tipe domain di modulnya sendiri {#domain-types-in-their-own-module}

Jika `UsersModule` dan `OrdersModule` sama-sama membutuhkan tipe `User`, tempatkan tipe tersebut di `UsersTypesModule` (atau file bersama `domain/users.types` yang mengekspor tipe tanpa provider). Kedua modul dapat mengimpor tipe tersebut tanpa bergantung pada implementasinya.

## Mendiagnosis siklus di grafik besar {#diagnosing-a-cycle-in-a-large-graph}

Saat jalur siklus cukup panjang, gunakan [DevTools](./devtools.md) untuk merender grafik container secara lengkap dan menemukan siklusnya secara visual.
