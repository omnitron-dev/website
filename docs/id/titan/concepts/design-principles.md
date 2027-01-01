---
sidebar_position: 1
id: "id/titan/concepts/design-principles"
slug: "/id/docs/titan/concepts/design-principles"
title: "Prinsip Desain"
description: "Tujuh keputusan rekayasa yang membentuk setiap API di Titan."
locale: "id"
canonicalId: "titan/concepts/design-principles"
canonicalSha256: "c26af7e112795a5f"
---

# Prinsip Desain {#design-principles}

Setiap framework memiliki beberapa keputusan mendasar yang menopang seluruh arsitekturnya. Titan memiliki tujuh keputusan tersebut. Keputusan ini tidak dapat ditawar di dalam framework — begitulah cara framework ini dirancang, alasan mengapa API-nya berbentuk seperti sekarang, dan hal yang berubah saat Anda membangun di atasnya.

## 1. Eksplisit daripada magis {#1-explicitness-over-magic}

Daftarkan provider dan impor aplikasi secara eksplisit:

```typescript
import { Module } from '@omnitron-dev/titan';

@Module({ providers: [UsersService] })
export class AppModule {}
```

Beberapa API juga menggunakan penemuan otomatis (discovery) dan konvensi: dekorator penjadwal/event memindai provider yang terdaftar, penemuan modul dapat memuat path yang dikonfigurasi, dan dekorator metode tertentu membaca field instance konvensional atau fallback ambien. Periksa kontrak pengkabelan masing-masing dekorator alih-alih berasumsi bahwa injeksi konstruktor adalah satu-satunya sumber dependensi.

## 2. Bayar hanya untuk yang Anda gunakan {#2-pay-only-for-what-you-use}

Modul Titan adalah paket workspace yang terpisah, tetapi inti Titan sudah bergantung pada Pino, Zod, dukungan WebSocket, dan pustaka runtime lainnya. Config dan Logger dimuat secara default kecuali modul inti dinonaktifkan. Integrasi yang tidak digunakan dapat menghindari inisialisasi tanpa menghapus paketnya dari grafik instalasi.

Gunakan [inventaris dependensi modul](../modules/module-map.mdx#install-footprint) dan manifes paket untuk memahami biaya instalasi. Pemisahan paket saja tidak menghasilkan jejak runtime yang lebih kecil atau kompatibilitas versi yang independen.

## 3. Primitif yang sama mengoperasikan sistem {#3-the-same-primitives-operate-the-system}

Omnitron dibangun di atas siklus hidup Titan, DI, dan Netron RPC. CLI dan Console menggunakan layanan daemon yang dipublikasikan. Layanan Titan yang berdiri sendiri tetap memerlukan pengkabelan, autentikasi, dan instrumentasinya sendiri; layanan tersebut tidak memperoleh server metrik HTTP daemon atau jembatan orkestrator dengan mengimpor sebuah modul.

RPC kesehatan dan probe HTTP merupakan titik masuk yang berbeda. Telusuri rute atau metode layanan aktual yang digunakan oleh operator sebelum mengaitkan perilakunya pada suatu modul.

## 4. Kontrak adalah tipe TypeScript {#4-the-contract-is-a-typescript-type}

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

Perubahan tanda tangan pada server akan menggagalkan build pada setiap pemanggil dalam pemanggilan `tsc` yang sama. Ketidaksesuaian kontrak (drift) adalah kesalahan kompilasi, bukan panggilan darurat produksi pada pukul 3 pagi.

## 5. Error adalah nilai {#5-errors-are-values}

Metode layanan yang dapat gagal melempar error bertipe (`TitanError` dan subkelasnya), masing-masing membawa status bergaya HTTP, payload `details` yang terstruktur, dan `code` yang stabil. Klien menerima error bertipe yang sama dengan payload yang sama.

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

Melalui transport **HTTP**, instance `Error` bawaan yang muncul keluar dari kode Anda dikonversi melalui `toTitanError` menjadi `ErrorCode.INTERNAL_ERROR` (status `500`) dan dicatat di server. Melalui **transport Netron biner** (WebSocket, TCP, Unix), subkelas `Error` standar diserialisasi melalui msgpack ext `126` dengan identitas kelas dan pesannya tetap utuh (stack trace dihilangkan secara default). Lempar instance `TitanError` secara eksplisit dengan pesan yang disengaja untuk error yang ditujukan ke klien alih-alih membiarkan pesan `Error` mentah melintasi jaringan.

## 6. Siklus hidup dapat diamati {#6-lifecycle-is-observable}

Provider mendeklarasikan `onInit` dan `onDestroy` (atau `@PostConstruct` / `@PreDestroy`), sedangkan kelas `@Module` mendeklarasikan `onStart(app)` dan `onStop(app)`. Titan menjalankan start dan stop modul sesuai urutan dependensi / kebalikan urutan dependensi dan membuang instance provider DI sebelum pembongkaran modul. Kegagalan saat startup membatalkan transisi dan melakukan rollback pada modul yang sudah dimulai sehingga tidak ada status berjalan yang "setengah terinisialisasi".

```typescript
@Service('users@1.0.0')
export class UsersService implements OnInit, OnDestroy {
  async onInit() { await this.cache.warm(); }
  async onDestroy() { await this.queue.flush(); }
}
```

Shutdown menjalankan hook siklus hidup dalam urutan terbalik dengan watchdog `gracefulShutdownTimeout` global. Hard exit menjamin tidak ada proses zombie.

## 7. Container adalah satu-satunya sumber kebenaran {#7-the-container-is-the-single-source-of-truth}

Setiap objek yang dikelola Titan dimiliki oleh container Nexus. Container menyelesaikan dependensi, mengelola cakupan (scope), menerapkan middleware, dan memicu hook siklus hidup. Tiga konsekuensi logisnya:

- **Tanpa global.** "Layanan global" adalah provider bercakupan singleton di dalam container.
- **Tanpa kebocoran instance.** Pengujian menginstansiasi container baru untuk setiap pengujian; tidak ada yang terbawa antar pengujian.
- **Satu tempat untuk memeriksa.** Ketika Anda bertanya "apa saja isi aplikasi ini?", jawabannya adalah "semua yang disimpan oleh container, dalam topologi yang dideklarasikan oleh modul."

## Bentuk yang dihasilkan oleh keputusan ini {#the-shape-these-decisions-produce}

Aplikasi Titan, jika dilihat dari luar, adalah:

- Satu objek `Application` tunggal yang memiliki segalanya.
- Sebuah pohon modul dengan impor / ekspor / provider yang dideklarasikan.
- Sekumpulan layanan yang diekspos melalui Netron.
- Sekumpulan modul ekosistem opsional (config, logger, db, cache, dll.).
- Nol status ambien.

Aplikasi Titan, jika dilihat dari dalam metode layanan, adalah:

- `this` adalah instance layanan, dengan dependensinya diinjeksikan melalui konstruktor.
- Argumen input divalidasi secara otomatis ketika `@Contract` tingkat kelas dideklarasikan di atas `@Service` (atau validasi input/output penuh melalui `ValidationMiddleware`).
- Saat dikabelkan di middleware ingress (`extractTraceparent` + `withTrace`), konteks trace W3C tetap terikat ke cakupan asinkron saat ini melalui `@omnitron-dev/titan/tracing`.
- Logging terstruktur diinjeksikan melalui `LOGGER_TOKEN` (`ILogger`) atau `@Logger()`.
- Error yang dilempar menjadi respons terstruktur di jaringan (`TitanError` di semua transport; HTTP membungkus `Error` biasa sebagai `500 INTERNAL_ERROR`).

Itulah keseluruhan framework ini. Lanjutkan membaca untuk memahami mekanismenya.
