---
sidebar_position: 2
id: "id/titan/logging/transports"
slug: "/id/docs/titan/logging/transports"
title: "Transpor Log"
description: "Ke mana catatan log dikirim — stdout asinkron, stream tujuan tambahan, dan sink ITransport asinkron."
locale: "id"
canonicalId: "titan/logging/transports"
canonicalSha256: "442f9fed5844dcca"
---

# Transpor Log {#log-transports}

Logger Titan adalah Pino. Setiap baris log dikirim ke stdout (secara asinkron, atau melalui `multistream` ketika ada sink tambahan). Selain itu, Anda memiliki **dua** cara untuk menyalurkan catatan log ke tempat lain:

- **`destinations`** — stream Pino mentah. Masing-masing menerima baris JSON yang telah diserialisasi sebagai `Buffer`/chunk dan dihubungkan langsung ke `multistream` milik Pino.
- **`transports`** (`ITransport`) — objek yang method `write(log)`-nya menerima setiap **catatan yang telah diserialisasi penuh dan di-parse kembali menjadi objek**, dikirim **di luar** hot path Pino serta **terisolasi** dalam blok try/catch. `flush()` ditunggu oleh `LoggerService.flush()`.

Keduanya siap digunakan. Halaman ini membahas jalur penulisan, lalu `destinations`, kemudian `transports`, dan terakhir kapan harus menggunakan masing-masingnya.

## Jalur penulisan yang sebenarnya: stream Pino asinkron {#the-real-write-path-async-pino-streams}

Saat modul dimulai (`LoggerModule.forRoot(...)`), `LoggerService` membangun root logger Pino dalam salah satu bentuk berikut:

- **Tanpa `destinations`, tanpa `transports`, output JSON** — Pino menulis ke **tujuan stdout asinkron** (`pino.destination({ dest: 1, sync: false })`). Pemanggilan log tidak memblokir event loop pada syscall `write()`. Ini adalah perilaku bawaan untuk hampir setiap aplikasi produksi.
- **Output pretty, tanpa sink tambahan** — Pino menulis melalui stream `pino-pretty` langsung ke stdout (lihat [Format output](./overview.md)).
- **`destinations` dan/atau `transports` dikonfigurasi** — Pino menulis melalui `multistream` ke stream stdout **ditambah** setiap stream `destinations` **ditambah** (ketika ada transpor yang terdaftar) satu stream fan-out yang menggerakkan sink `ITransport`. Setiap stream `destinations` yang diberikan pengguna dibungkus dalam forwarder asinkron sehingga konsumen yang lambat atau sepenuhnya sinkron tidak dapat menghambat hot path Pino maupun stream saudaranya.

Sumber: cabang pemilihan stream di `LoggerService.initialize`
(`packages/titan/src/modules/logger/logger.service.ts`) dan forwarder `wrapAsyncStream` di file yang sama.

### Menyalurkan ke stream tambahan dengan `destinations` {#fanning-out-to-extra-streams-with-destinations}

`destinations` adalah cara berbasis stream mentah untuk mengirim baris log JSON yang sama ke tempat selain stdout — file, socket, atau sink kedua. Setiap entri berupa `WritableStream` mentah atau `{ stream, level }`, dan menerima JSON berformat Pino sebagai chunk:

```typescript
import { createWriteStream } from 'node:fs';

LoggerModule.forRoot({
  destinations: [
    { stream: createWriteStream('/var/log/myapp/app.log'), level: 'info' },
  ],
})
```

Stream stdout selalu disertakan sebagai stream pertama; entri Anda ditambahkan bersamanya. Gunakan `pino.destination()` atau `fs.createWriteStream()` untuk target file. Opsi ini bertipe pada `ILoggerModuleOptions.destinations` (`ILoggerModuleOptions.destinations` di `logger.types.ts`).

### Stdout asinkron dan shutdown {#async-stdout-and-shutdown}

Ketika stdout menjadi tujuan asinkron, baris yang masih berada di buffer dapat hilang jika proses dihentikan paksa. Untuk menyelamatkan sebanyak mungkin data saat keluar secara bersih, `LoggerService` memasang hook flush berskala proses pada `beforeExit`, `SIGTERM`, dan `SIGINT` yang memanggil `flushSync()` pada setiap tujuan asinkron yang terdaftar (`LoggerService.installFlushOnExit`). `SIGKILL` tetap akan menghilangkan data yang belum di-flush — tidak ada pemulihan di ruang pengguna untuk itu.

Hook flush dipasang **sekali per proses** dan melacak tujuan setiap instance `LoggerService` dalam sebuah `Set` bersama, sehingga inisialisasi berulang (pengujian, hot-reload) tidak melewatkan proses flush maupun melakukan flush ganda.

## Antarmuka `ITransport` {#the-itransport-interface}

```typescript
interface ITransport {
  name: string;
  write(log: any): void | Promise<void>;
  flush?(): Promise<void>;
}
```

Hanya `name` dan `write` yang wajib ada; `flush` bersifat opsional. Tidak ada method `dispose()`, tidak ada hook `filter`, dan tidak ada opsi `bufferSize`/`flushEveryMs`. (Definisi: antarmuka `ITransport` di `logger.types.ts`.)

### Bagaimana `write()` dijalankan {#how-write-is-driven}

Method `write()` milik transpor yang terdaftar **dipanggil untuk setiap baris log**, dengan jaminan berikut (`LoggerService.createTransportFanout`):

- **Menerima catatan yang telah diserialisasi penuh, lalu di-parse kembali menjadi objek.** Stream fan-out berada di dalam `multistream` milik Pino, sehingga menerima persis apa yang dikeluarkan Pino — JSON, yang di-`JSON.parse` oleh layanan sebelum memanggil `write(record)`. (Jika suatu baris kebetulan bukan JSON yang valid, string mentahnya yang akan diteruskan.)
- **Setelah prosesor, setelah filter level.** Catatan tiba setelah [pipeline prosesor](./processors.md) mengubah atau membuangnya, dan hanya untuk log yang lolos filter level.
- **Di luar hot path.** Pengiriman ditunda satu macrotask (`setImmediate`), sehingga `transport.write` yang lambat atau sinkron tidak pernah dapat memblokir hot path Pino (`setImmediate` di `createTransportFanout`).
- **Terisolasi dari error.** Setiap transpor berjalan di dalam blok try/catch miliknya sendiri, dan promise yang ditolak akan ditangani secara diam-diam — transpor yang melempar error atau mengalami rejection tidak akan pernah merusak logging atau memengaruhi transpor saudaranya (try/catch per transpor di `createTransportFanout`).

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

`LoggerService.flush()` menunggu `flush()` di setiap transpor terdaftar yang mendefinisikannya (`LoggerService.flush`). Panggil method ini saat shutdown untuk mengosongkan apa pun yang telah di-buffer oleh transpor.

### Catatan penting: konfigurasikan transpor pada `forRoot` {#caveat-configure-transports-at-forroot}

Stream fan-out yang menggerakkan transpor dibuat **saat inisialisasi**, dan hanya jika setidaknya satu transpor terdaftar pada saat itu — cabang multistream itulah yang menghubungkannya (cabang multistream pada `LoggerService.initialize`). Konsekuensinya:

- **Konfigurasikan transpor pada `forRoot`** (atau melalui konstruktor) untuk menjamin pengiriman. Daftar `this.transports` yang aktif dibaca pada setiap penulisan, sehingga semua transpor yang ditambahkan saat inisialisasi menerima catatan.
- **`addTransport()` setelah inisialisasi** dipatuhi **hanya jika logger diinisialisasi dengan setidaknya satu transpor** (itulah yang membuat stream fan-out; daftar aktif yang dibacanya kemudian mencakup transpor baru tersebut). Jika logger dimulai dengan **nol** transpor, tidak ada stream fan-out, sehingga pemanggilan `addTransport()` di kemudian hari memang akan menambahkan transpor (dan `flush()`-nya tetap berjalan), tetapi `write()`-nya tidak akan menerima catatan. Jika ragu, daftarkan transpor sejak awal.

## Transpor bawaan {#built-in-transport}

### `ConsoleTransport` {#consoletransport}

Satu-satunya transpor contoh yang dibundel. Konstruktornya menerima `ILogger` **opsional** (posisional — tidak ada objek opsi, dan tidak ada opsi `pretty`/`stderr`/`filter`), serta `write(log)` meneruskannya ke `logger?.info({ log }, 'Console transport log')`. Tanpa logger, transpor ini tidak melakukan apa pun (no-op). (Sumber: `ConsoleTransport` di `logger.module.ts`.)

```typescript
import { ConsoleTransport } from '@omnitron-dev/titan/module/logger';

// Registered at forRoot, its write() receives every record off the hot path:
LoggerModule.forRoot({ transports: [new ConsoleTransport(myLogger)] });
```

Ini lebih merupakan implementasi referensi daripada sink produksi — untuk output rutin Anda tidak memerlukan transpor sama sekali (stdout adalah bawaannya, dan `destinations` mencakup stream mentah tambahan). **Tidak ada `FileTransport`** dan tidak ada rotasi bawaan: gunakan `destinations` dengan stream tulis berotasi, atau (pilihan produksi yang umum) tulis JSON ke stdout dan biarkan log shipper di tingkat OS menangani file dan rotasi.

## `destinations` vs `transports`: mana yang digunakan {#destinations-vs-transports-which-to-use}

Keduanya menyalurkan catatan keluar; perbedaannya terletak pada apa yang diterima dan cara berjalannya:

| | `destinations` | `transports` (`ITransport`) |
| --- | --- | --- |
| Menerima | chunk JSON mentah yang telah diserialisasi (`Buffer`) | **objek** catatan yang telah di-parse |
| Pengkabelan | cabang `multistream` Pino | stream fan-out → `write(record)` |
| Penjadwalan | multistream Pino (stream pengguna dibungkus asinkron) | selalu ditunda satu macrotask |
| Penanganan error | `_write` yang melempar error muncul sebagai stream error | try/catch terisolasi per transpor |
| Siklus hidup | `flushSync()` saat keluar (khusus stdout asinkron) | `flush()` ditunggu oleh `LoggerService.flush()` |
| Penambahan dinamis | tidak berlaku (diatur di `forRoot`) | `addTransport()` berfungsi **jika dan hanya jika** ≥1 transpor saat inisialisasi |
| Paling cocok untuk | sink byte mentah ber-throughput tinggi (file, socket) | sink terstruktur yang membutuhkan objek ter-parse + isolasi error |

Aturan praktis: pilih **`destinations`** ketika Anda menginginkan byte JSON mentah pada sebuah stream (rotasi file, socket, OS shipper); pilih **`transports`** ketika Anda menginginkan objek catatan yang telah di-parse, menginginkan pengiriman yang terisolasi dari hot path dan dari sink saudara, atau membutuhkan hook siklus hidup `flush()`.

## Anti-pola {#anti-patterns}

- **Menambahkan transpor pertama setelah inisialisasi.** Dengan nol transpor pada `forRoot`, tidak ada stream fan-out yang dibuat, sehingga `addTransport()` di kemudian hari tidak akan memanggil `write()`. Daftarkan setidaknya satu transpor sejak awal.
- **Pekerjaan sinkron yang berat di `write()`.** Pengiriman memang berada di luar hot path, tetapi transpor yang memblokir tetap mengikat event loop pada macrotask-nya. Lakukan batch dan kirim secara asinkron (lihat `flush()`).
- **Penulisan file sinkron di stream `destinations`.** Hal itu memblokir event loop. Lebih baik gunakan stream asinkron ditambah log shipper di tingkat OS.
- **Menulis catatan terstruktur sebagai teks.** Sink yang melakukan `String(log)` menghilangkan manfaat logging terstruktur. Pertahankan JSON / objek tetap utuh.
- **Mengandalkan `FileTransport` / rotasi bawaan.** Fitur tersebut tidak tersedia. Gunakan `destinations` dengan stream berotasi, atau kirimkan stdout.
