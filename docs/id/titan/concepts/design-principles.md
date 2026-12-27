---
sidebar_position: 1
id: "id/titan/concepts/design-principles"
slug: "/id/docs/titan/concepts/design-principles"
title: "Prinsip Desain"
description: "Tujuh keputusan rekayasa yang membentuk setiap API di Titan."
locale: "id"
canonicalId: "titan/concepts/design-principles"
canonicalSha256: "f03494cb9d62041c"
---

# Prinsip Desain {#design-principles}

Setiap framework memiliki beberapa keputusan mendasar yang menopang seluruh arsitekturnya. Titan memiliki tujuh keputusan. Keputusan-keputusan tersebut tidak dapat dinegosiasikan di dalam framework — begitulah cara framework ini dirancang, alasan mengapa API-nya terlihat seperti sekarang, dan apa yang berubah saat Anda membangun di atasnya.

## 1. Kejelasan lebih diutamakan daripada perilaku implisit {#1-explicitness-over-magic}

Daftarkan provider dan impor aplikasi secara eksplisit:

```typescript
import { Module } from '@omnitron-dev/titan';

@Module({ providers: [UsersService] })
export class AppModule {}
```

Beberapa API juga menggunakan penemuan (discovery) dan konvensi: decorator scheduler/event memindai provider yang terdaftar, penemuan modul dapat memuat path yang dikonfigurasi, dan decorator metode tertentu membaca field instance konvensional atau fallback ambien. Periksa kontrak pengkabelan (wiring) setiap decorator daripada berasumsi bahwa injeksi konstruktor adalah satu-satunya sumber dependensi.

## 2. Bayar hanya untuk apa yang Anda gunakan {#2-pay-only-for-what-you-use}

Modul Titan adalah paket workspace terpisah, tetapi inti Titan sudah bergantung pada Pino, Zod, dukungan WebSocket, dan pustaka runtime lainnya. Config dan Logger dimuat secara default kecuali modul inti dinonaktifkan. Integrasi yang tidak digunakan dapat menghindari inisialisasi tanpa menghapus paketnya dari graf instalasi.

Gunakan [inventaris dependensi modul](../modules/module-map.mdx#install-footprint) dan manifes paket untuk memahami biaya instalasi. Pemisahan paket saja tidak menjamin jejak runtime yang lebih kecil atau kompatibilitas versi yang independen.

## 3. Primitif yang sama mengoperasikan sistem {#3-the-same-primitives-operate-the-system}

Omnitron dibangun di atas siklus hidup (lifecycle), DI, dan Netron RPC milik Titan. CLI dan Console menggunakan layanan daemon yang dipublikasikan. Layanan Titan mandiri tetap memerlukan pengkabelan (wiring), autentikasi, dan instrumentasinya sendiri; layanan tersebut tidak otomatis mendapatkan server metrik HTTP milik daemon atau bridge orkestrator hanya dengan mengimpor sebuah modul.

RPC kesehatan (health RPC) dan probe HTTP adalah titik masuk yang berbeda. Telusuri rute atau metode layanan aktual yang digunakan oleh operator sebelum mengaitkan perilakunya pada suatu modul.

## 4. Kontraknya adalah tipe TypeScript {#4-the-contract-is-a-typescript-type}

Kontrak wire antara server dan pemanggil mana pun — browser, seluler, layanan-ke-layanan, CLI — adalah **antarmuka layanan TypeScript itu sendiri**. Tidak ada langkah codegen. Tidak ada spesifikasi OpenAPI yang harus terus disinkronkan. Tidak ada kompilasi protobuf.

```typescript
// Server — the contract is the class.
@Service('users@1.0.0')
export class UsersService {
  @Public()
  async findById(id: string): Promise<User | null> { … }
}

// Client — the same type, imported from a shared package.
const users = await client.queryInterface<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');
//    ^? User | null   — the *server's* return type
```

Perubahan signature di server akan menggagalkan build pada setiap pemanggil dalam pemanggilan `tsc` yang sama. Ketidakselarasan (drift) menjadi error kompilasi, bukan panggilan darurat produksi pukul 3 pagi.

## 5. Error adalah nilai {#5-errors-are-values}

Metode layanan yang dapat gagal melempar error bertipe (`TitanError` dan subkelasnya), yang masing-masing membawa status bergaya HTTP, payload `details` terstruktur, dan `code` yang stabil. Klien menerima error bertipe yang sama dengan payload yang sama.

```typescript
// Server — typed failure.
import { Errors, ErrorCode, TitanError } from '@omnitron-dev/titan/errors';

class Users {
  @Public()
  async findById(id: string): Promise<User> {
    const user = await usersRepo.findById(id);
    if (!user) throw Errors.notFound('user', id);
    return user;
  }
}

// Client — discriminate by code (or by class for AuthError /
// PermissionError / RateLimitError subclasses).
try {
  await users.findById('missing');
} catch (e) {
  if (e instanceof TitanError && e.code === ErrorCode.NOT_FOUND) {
    /* handle */
  }
}
```

Instance `Error` bawaan yang muncul keluar dari kode Anda akan dibungkus dengan `ErrorCode.INTERNAL_ERROR` (status 500) dan dicatat di server bersama stack trace aslinya. Klien tidak akan pernah melihat 500 yang buram tanpa struktur.

## 6. Siklus hidup dapat diamati {#6-lifecycle-is-observable}

Setiap layanan dapat mendeklarasikan `onInit`, `onStart`, `onStop`, `onDestroy`. Kontainer memanggilnya dalam **urutan dependensi** — layanan dengan lebih banyak dependensi diinisialisasi setelah dependensinya, dan dimatikan sebelum dependensinya. Kegagalan di fase mana pun membatalkan transisi terkait dengan error bertipe. Tidak ada kondisi "setengah terinisialisasi" di mana sebagian layanan siap dan sebagian lagi tidak.

```typescript
@Service('users@1.0.0')
export class UsersService implements OnInit, OnStop {
  async onInit() { await this.cache.warm(); }
  async onStop() { await this.queue.flush(); }
}
```

Proses shutdown menjalankan hook siklus hidup dalam urutan terbalik dengan watchdog global `gracefulShutdownTimeout`. Penghentian paksa (hard exit) menjamin tidak ada proses zombie.

## 7. Kontainer adalah satu-satunya sumber kebenaran {#7-the-container-is-the-single-source-of-truth}

Setiap objek yang dikelola Titan dimiliki oleh kontainer Nexus. Kontainer menyelesaikan dependensi, mengelola cakupan (scope), menerapkan middleware, dan memicu hook siklus hidup. Tiga konsekuensi logisnya:

- **Tanpa variabel global.** "Layanan global" adalah provider bercakupan singleton di dalam kontainer.
- **Tanpa kebocoran instance.** Pengujian menginstansiasi kontainer baru per pengujian; tidak ada yang terbawa antar pengujian.
- **Satu tempat untuk memeriksa.** Saat Anda bertanya "apa saja yang ada di aplikasi ini?", jawabannya adalah "segala sesuatu yang disimpan kontainer, dalam topologi yang dideklarasikan oleh modul."

## Bentuk yang dihasilkan dari keputusan ini {#the-shape-these-decisions-produce}

Sebuah aplikasi Titan, jika dilihat dari luar, adalah:

- Satu objek `Application` tunggal yang memiliki segalanya.
- Pohon modul dengan imports / exports / providers yang dideklarasikan.
- Sekumpulan layanan yang diekspos melalui Netron.
- Sekumpulan modul ekosistem opsional (config, logger, db, cache, dll.).
- Nol state ambien.

Sebuah aplikasi Titan, jika dilihat dari dalam metode layanan, adalah:

- `this` adalah instance layanan, yang menerima dependensinya melalui injeksi konstruktor.
- Parameter metode divalidasi terhadap skema yang Anda deklarasikan.
- Konteks trace terpasang ke cakupan asinkron (async scope) saat ini.
- Logger yang dapat diakses melalui `this.logger` terikat pada nama layanan.
- Error yang dilempar menjadi respons bertipe di jaringan.

Itulah keseluruhan framework ini. Lanjutkan membaca untuk memahami mekanismenya.
