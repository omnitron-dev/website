---
sidebar_position: 2
id: "id/titan/logging/transports"
slug: "/id/docs/titan/logging/transports"
title: "Transport Log"
description: "Ke mana catatan log dikirim — stdout asinkron, stream tujuan tambahan, dan sink ITransport asinkron."
locale: "id"
canonicalId: "titan/logging/transports"
canonicalSha256: "15646c48b678a3eb"
---

# Transport Log {#log-transports}

Logger Titan adalah Pino. Setiap baris log dikirim ke stdout (secara asinkron, atau melalui `multistream` jika ada sink tambahan). Selain itu, Anda memiliki **dua** cara untuk meneruskan catatan log ke tempat lain:

- **`destinations`** — stream Pino mentah. Masing-masing menerima baris JSON yang telah diserialisasi sebagai `Buffer`/chunk dan dihubungkan langsung ke `multistream` milik Pino.
- **`transports`** (`ITransport`) — objek yang method `write(log)`-nya menerima setiap **catatan yang telah diserialisasi penuh lalu di-parse kembali menjadi objek**, dikirim **di luar** jalur panas (hot path) Pino dan **terisolasi** di dalam blok try/catch. `flush()` ditunggu oleh `LoggerService.flush()`.

Keduanya fungsional. Halaman ini membahas jalur penulisan, lalu `destinations`, kemudian `transports`, dan terakhir kapan harus menggunakan masing-masingnya.

## Jalur penulisan yang sebenarnya: stream Pino asinkron {#the-real-write-path-async-pino-streams}

Saat modul dimulai (`LoggerModule.forRoot(...)`), `LoggerService` membangun root logger Pino dalam salah satu bentuk berikut:

- **Tanpa `destinations`, tanpa `transports`, output JSON** — Pino menulis ke **destinasi stdout asinkron** (`pino.destination({ dest: 1, sync: false })`). Pemanggilan log tidak memblokir event loop pada syscall `write()`. Ini adalah bawaan untuk hampir setiap aplikasi produksi.
- **Output pretty, tanpa sink tambahan** — Pino menulis melalui stream `pino-pretty` langsung ke stdout (lihat [Format output](./overview.md)).
- **`destinations` dan/atau `transports` dikonfigurasi** — Pino menulis melalui `multistream` ke stream stdout **ditambah** setiap stream `destinations` **ditambah** (ketika ada transport yang terdaftar) satu stream fan-out yang menggerakkan sink `ITransport`. Setiap stream `destinations` yang diberikan pengguna dibungkus dalam **`LogSinkGuard`** (`packages/titan/src/modules/logger/sink-guard.ts`), yang mendukung `delivery?: 'sync' | 'async'`, membatasi data buffer yang tertunda hingga **1 MiB** (`MAX_PENDING_BYTES`), menerapkan batas waktu konfirmasi penulisan **30 detik**, dan mengisolasi error stream sehingga sink yang lambat atau gagal tidak pernah membuat wrapper masuk ke status error `Writable` atau menghambat stream lain yang sejajar.

Sumber: cabang pemilihan stream di `LoggerService.initialize` (`packages/titan/src/modules/logger/logger.service.ts`) dan `LogSinkGuard` (`packages/titan/src/modules/logger/sink-guard.ts`).

### Meneruskan ke stream tambahan dengan `destinations` {#fanning-out-to-extra-streams-with-destinations}

`destinations` adalah cara berbasis stream mentah untuk mengirim baris log JSON yang sama ke tempat selain stdout — file, soket, atau sink kedua. Setiap entri berupa `WritableStream` mentah atau `{ stream, level?, delivery?: 'sync' | 'async' }`, dan menerima JSON berformat Pino sebagai chunk:

```typescript
import { createWriteStream } from 'node:fs';

LoggerModule.forRoot({
  destinations: [
    { stream: createWriteStream('/var/log/myapp/app.log'), level: 'info', delivery: 'async' },
  ],
})
```

Periksa buffering, drop, dan error per sink saat runtime melalui `loggerService.getSinkHealth(): LogSinkHealth[]`.

Stream stdout selalu disertakan sebagai stream pertama; entri Anda ditambahkan bersamanya. Gunakan `pino.destination()` atau `fs.createWriteStream()` untuk target file. Opsi ini didefinisikan tipenya pada `ILoggerModuleOptions.destinations` (`ILoggerModuleOptions.destinations` di `logger.types.ts`).

### Stdout asinkron dan shutdown {#async-stdout-and-shutdown}

Ketika stdout menjadi destinasi asinkron, baris yang masih berada di buffer dapat hilang jika proses dihentikan secara paksa. Untuk menyelamatkan data sebanyak mungkin saat proses berhenti secara bersih, `LoggerService` memasang hook flush tingkat proses pada `beforeExit`, `SIGTERM`, dan `SIGINT` yang memanggil `flushSync()` pada setiap destinasi asinkron yang terdaftar (`LoggerService.installFlushOnExit`). `SIGKILL` tetap akan menghilangkan data yang belum di-flush — tidak ada pemulihan di ruang pengguna (user-space) untuk itu.

Hook flush dipasang **sekali per proses** dan melacak destinasi setiap instance `LoggerService` di dalam sebuah `Set` bersama, sehingga inisialisasi berulang (pengujian, hot-reload) tidak akan melewatkan proses flush maupun melakukan flush ganda.

## Antarmuka `ITransport` {#the-itransport-interface}

```typescript
interface ITransport {
  name: string;
  write(log: any): void | Promise<void>;
  flush?(): Promise<void>;
}
```

Hanya `name` dan `write` yang wajib; `flush` bersifat opsional. Tidak ada method `dispose()`, tidak ada hook `filter`, dan tidak ada opsi `bufferSize`/`flushEveryMs`. (Definisi: antarmuka `ITransport` di `logger.types.ts`.)

### Bagaimana `write()` dijalankan {#how-write-is-driven}

Method `write()` milik transport yang terdaftar **dipanggil untuk setiap baris log**, dengan jaminan berikut (`LoggerService.createTransportFanout`):

- **Menerima catatan yang telah diserialisasi penuh, di-parse kembali menjadi objek.** Stream fan-out berada di dalam `multistream` milik Pino, sehingga menerima persis apa yang dikeluarkan Pino — JSON, yang di-`JSON.parse` oleh layanan sebelum memanggil `write(record)`. (Jika suatu baris kebetulan bukan JSON yang valid, string mentahnya yang akan diteruskan.)
- **Setelah processor, setelah filter level.** Catatan tiba setelah [pipeline processor](./processors.md) mentransformasi/membuangnya, dan hanya untuk log yang lolos filter level.
- **Di luar jalur panas (hot path).** Pengiriman ditunda satu macrotask (`setImmediate`), sehingga `transport.write` yang lambat atau sinkron tidak akan pernah memblokir jalur panas Pino (`setImmediate` di `createTransportFanout`).
- **Terbatas & terisolasi dari error.** Setiap transport berjalan melalui `deliverTransport()` di dalam try/catch miliknya sendiri dengan batas waktu konfirmasi **5 detik** (membuang penulisan selama jendela in-flight/backoff daripada menumbuhkan antrean tanpa batas); promise yang ditolak (rejected) dicatat pada kesehatan sink tanpa membuat logging crash atau memengaruhi transport lain yang sejajar.

```typescript
import type { ITransport } from '@omnitron-dev/titan/module/logger';

class HttpSinkTransport implements ITransport {
  name = 'http-sink';
  private buf: any[] = [];
  constructor(private readonly url: string) {}

  write(record: any) {
    // record is a parsed object: { level, time, msg, ...fields }
    this.buf.push(record);
    if (this.buf.length >= 100) return this.drain();
  }

  async flush() { await this.drain(); }   // awaited by LoggerService.flush()

  private async drain() {
    if (this.buf.length === 0) return;
    const batch = this.buf.splice(0);
    await fetch(this.url, { method: 'POST', body: JSON.stringify(batch) });
  }
}

LoggerModule.forRoot({
  transports: [new HttpSinkTransport('https://logs.example/ingest')],
})
```

### `flush()` {#flush}

`LoggerService.flush()` mengonfirmasi semua `destinations` yang dijaga dan menunggu `flush()` pada setiap transport terdaftar yang mendefinisikannya (`LoggerService.flush`). Jika ada destinasi atau transport yang memiliki byte yang belum dikonfirmasi, byte yang terbuang, atau error pengiriman yang tercatat, **`flush()` melemparkan `AggregateError`** alih-alih berhasil secara diam-diam. Periksa penghitung sink kapan saja melalui `loggerService.getSinkHealth(): LogSinkHealth[]`.

### Catatan penting: konfigurasikan transport di `forRoot` {#caveat-configure-transports-at-forroot}

Stream fan-out yang menggerakkan transport dibuat **saat inisialisasi**, dan hanya jika setidaknya satu transport telah terdaftar pada saat itu — cabang multistream-lah yang menghubungkannya (cabang multistream pada `LoggerService.initialize`). Konsekuensinya:

- **Konfigurasikan transport di `forRoot`** (atau melalui konstruktor) untuk menjamin pengiriman. Daftar aktif `this.transports` dibaca pada setiap penulisan, sehingga semua transport yang ditambahkan saat inisialisasi menerima catatan log.
- **`addTransport()` setelah inisialisasi** hanya akan bekerja **jika logger diinisialisasi dengan setidaknya satu transport** (hal itulah yang membuat stream fan-out; daftar aktif yang dibacanya kemudian akan mencakup transport yang baru). Jika logger dimulai dengan **nol** transport, tidak ada stream fan-out, sehingga pemanggilan `addTransport()` belakangan akan tetap menyimpan transport tersebut (dan `flush()`-nya tetap berjalan) tetapi `write()`-nya tidak akan menerima catatan log. Jika ragu, daftarkan transport sejak awal.

## Transport bawaan {#built-in-transport}

### `ConsoleTransport` {#consoletransport}

Satu-satunya transport contoh yang disertakan. Konstruktornya menerima `ILogger` yang bersifat **opsional** (posisional — tidak ada objek opsi, dan tidak ada opsi `pretty`/`stderr`/`filter`), dan `write(log)` meneruskan ke `logger?.info({ log }, 'Console transport log')`. Tanpa logger, transport ini tidak melakukan apa pun (no-op). (Sumber: `ConsoleTransport` di `logger.module.ts`.)

```typescript
import { ConsoleTransport } from '@omnitron-dev/titan/module/logger';

// Registered at forRoot, its write() receives every record off the hot path:
LoggerModule.forRoot({ transports: [new ConsoleTransport(myLogger)] });
```

Transport ini lebih merupakan implementasi referensi daripada sink produksi — untuk output rutin Anda tidak memerlukan transport sama sekali (stdout adalah bawaannya, dan `destinations` menangani stream mentah tambahan). **Tidak ada `FileTransport`** dan tidak ada rotasi bawaan: gunakan `destinations` dengan stream penulisan yang mendukung rotasi, atau (pilihan umum di produksi) tulis JSON ke stdout dan biarkan shipper tingkat OS yang menangani file dan rotasi.

## `destinations` vs `transports`: mana yang digunakan {#destinations-vs-transports-which-to-use}

Keduanya sama-sama meneruskan catatan log keluar; perbedaannya terletak pada apa yang diterima dan cara berjalannya:

| | `destinations` | `transports` (`ITransport`) |
| --- | --- | --- |
| Yang diterima | chunk JSON mentah yang telah diserialisasi (`Buffer`) | **objek** catatan yang telah di-parse |
| Pengkabelan | cabang `multistream` Pino | stream fan-out → `write(record)` |
| Penjadwalan | `multistream` Pino yang dibungkus dalam `LogSinkGuard` (`delivery?: 'sync' \| 'async'`, batas 1 MiB, batas waktu konfirmasi 30 detik) | Macrotask yang ditunda dengan batas waktu konfirmasi 5 detik dan pembuangan saat in-flight/backoff |
| Penanganan error | Diisolasi oleh `LogSinkGuard` (tidak pernah masuk ke status error `Writable`; dilacak di `getSinkHealth()`) | Diisolasi per transport dengan try/catch (dilacak di `getSinkHealth()`) |
| Siklus hidup | `flushSync()` saat keluar (stdout asinkron) + dikonfirmasi oleh `LoggerService.flush()` (melempar `AggregateError` jika ada drop/error) | `flush()` ditunggu oleh `LoggerService.flush()` (melempar `AggregateError` jika ada drop/error) |
| Penambahan dinamis | tidak berlaku (diatur di `forRoot`) | `addTransport()` berfungsi **jika dan hanya jika** ≥1 transport saat inisialisasi |
| Paling cocok untuk | sink byte mentah berthroughput tinggi (file, soket) | sink terstruktur yang membutuhkan objek hasil parse + isolasi error |

Aturan praktisnya: pilih **`destinations`** ketika Anda menginginkan byte JSON mentah pada sebuah stream (rotasi file, soket, atau shipper OS); pilih **`transports`** ketika Anda menginginkan objek catatan yang telah di-parse, menginginkan pengiriman terisolasi dari jalur panas serta dari sink lain yang sejajar, atau membutuhkan hook siklus hidup `flush()`.

## Anti-pola {#anti-patterns}

- **Menambahkan transport pertama setelah inisialisasi.** Dengan nol transport di `forRoot`, tidak ada stream fan-out yang dibuat, sehingga pemanggilan `addTransport()` belakangan tidak akan mengirimkan ke `write()`. Daftarkan setidaknya satu transport sejak awal.
- **Pekerjaan sinkron yang berat di dalam `write()`.** Pengiriman memang berada di luar jalur panas, tetapi transport yang memblokir tetap akan menahan event loop pada macrotask-nya. Lakukan batching dan kirim secara asinkron (lihat `flush()`).
- **Penulisan file secara sinkron di stream `destinations`.** Hal ini memblokir event loop. Lebih baik gunakan stream asinkron ditambah log shipper tingkat OS.
- **Menulis catatan terstruktur sebagai teks.** Sink yang melakukan `String(log)` menghilangkan manfaat structured logging. Pertahankan JSON / objek tetap utuh.
- **Mengandalkan `FileTransport` / rotasi bawaan.** Fitur tersebut tidak tersedia. Gunakan `destinations` dengan stream yang mendukung rotasi, atau kirim melalui stdout.
