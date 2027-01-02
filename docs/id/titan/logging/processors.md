---
sidebar_position: 3
id: "id/titan/logging/processors"
slug: "/id/docs/titan/logging/processors"
title: "Pemroses Log"
description: "Pipeline ILogProcessor (transformasi / pembuangan, diwarisi oleh child logger) dan hubungannya dengan fitur redact bawaan Pino."
locale: "id"
canonicalId: "titan/logging/processors"
canonicalSha256: "e57ce9fba9181bb2"
---

# Pemroses Log {#log-processors}

Baca ini terlebih dahulu: **pemroses adalah pipeline fungsional pada jalur panas (*hot path*).**
Setiap `ILogProcessor` yang terdaftar berjalan pada setiap baris log — melalui
hook `logMethod` milik Pino, yang diwarisi oleh root logger **dan**
semua child logger. Setiap pemroses akan **mentransformasi** rekaman
(mengembalikan objek yang telah dimodifikasi) atau **membuang** log sepenuhnya (mengembalikan
`null`/`undefined`). Penyensoran memiliki dua jalur yang berfungsi: opsi
`redact` bawaan Pino (direkomendasikan untuk penyensoran path sederhana) dan
`RedactionProcessor` (untuk logika transformasi/pembuangan yang bebas).

## Cara pipeline berjalan {#how-the-pipeline-runs}

`LoggerService` memasang pipeline sebagai hook `logMethod` milik Pino saat
membangun root logger
(hook `logMethod` di `LoggerService.initialize`,
`packages/titan/src/modules/logger/logger.service.ts`). Karena
hook tersebut berada pada root logger, **setiap child logger mewarisinya** —
pemroses berlaku di mana saja, bukan hanya pada root.

Untuk setiap pemanggilan log, layanan membangun rekaman yang dilihat oleh pemroses,
menjalankan setiap pemroses secara berurutan, lalu membuang log atau meneruskan
field (yang mungkin telah ditransformasi) kembali ke Pino
(`LoggerService.runProcessors`). Bentuk rekamannya adalah:

```typescript
{
  level: '<string label>',   // e.g. 'info' — pino-managed, re-emitted by pino
  time:  1715800000000,      // ms epoch — pino-managed, re-emitted by pino
  ...childBindings,          // bindings from base / setContext / child()
  ...perCallFields,          // the object you passed: logger.info({ id }, …)
  msg:   'the message',      // present when a message was passed
  // err: <Error>            // present only for a top-level Error argument
}
```

Setelah pipeline, `level`/`time`/`msg` dihapus sebelum pemanggilan
karena ketiganya **dikelola oleh Pino** — Pino memancarkan ulang nilainya sendiri
(di `runProcessors`). `Error` tingkat atas dipertahankan sebagai
objek asli agar serialiser error bawaan Pino tetap berlaku
(juga di `runProcessors`).

**Jalur cepat.** Jika tidak ada pemroses yang terdaftar, hook tersebut hanyalah sebuah
pemeriksaan panjang tunggal dan passthrough (*early return* `processors.length === 0` di dalam hook), sehingga
kasus umum tetap mempertahankan overhead bawaan Pino — tanpa biaya tambahan.

**Pendaftaran dinamis.** Daftar pemroses dibaca **berdasarkan referensi pada
setiap log**, sehingga `LoggerService.addProcessor()` setelah inisialisasi langsung berlaku
pada baris log berikutnya (`LoggerService.addProcessor`, dengan daftar yang dikonsumsi di dalam
`runProcessors`). Anda juga dapat mendaftarkannya saat startup melalui
`LoggerModule.forRoot({ processors })`.

```typescript
import type { ILogProcessor } from '@omnitron-dev/titan/module/logger';

// Transform: enrich every line with a static field
const RegionProcessor: ILogProcessor = {
  process(record) {
    record.region = process.env.REGION ?? 'unknown';
    return record;            // return the (modified) record to keep it
  },
};

// Drop: suppress health-check noise entirely
const DropHealthChecks: ILogProcessor = {
  process(record) {
    if (record.path === '/healthz') return null;  // null/undefined → log dropped
    return record;
  },
};

LoggerModule.forRoot({ processors: [RegionProcessor, DropHealthChecks] });
```

## Antarmuka `ILogProcessor` {#the-ilogprocessor-interface}

```typescript
interface ILogProcessor {
  process(log: any): any | null;
}
```

Sebuah pemroses berupa satu metode `process(log)` yang mengembalikan
objek log yang telah ditransformasi, atau `null`/`undefined` untuk membuang rekaman tersebut
(antarmuka `ILogProcessor` di `logger.types.ts`). Pemroses berjalan sesuai urutan pendaftaran;
pemroses pertama yang mengembalikan `null`/`undefined` akan menghentikan sisanya (*short-circuit*) dan
tidak memancarkan apa pun (`runProcessors`).

## Penyensoran {#redaction}

Penyensoran memiliki dua jalur yang berfungsi — pilih sesuai kebutuhan:

- **Opsi `redact` (direkomendasikan untuk penyensoran path sederhana).** Penyensoran
  milik Pino sendiri, yang dikonfigurasi pada opsi modul, berjalan di dalam
  serialisasi Pino pada jalur panas (*hot path*). Opsi ini dioptimalkan untuk Pino dan mendukung
  wildcard `*` serta notasi kurung siku. Lihat di bawah.
- **Pemroses (untuk logika transformasi/pembuangan yang bebas).** Gunakan
  pipeline `ILogProcessor` ketika Anda membutuhkan penyensoran bersyarat,
  logika lintas-field, nilai terhitung, atau pembuangan log.
  `RedactionProcessor` bawaan (di bawah) adalah contoh kasus sederhananya.

### `redact` (bawaan Pino) {#redact-pino-native}

Atur opsi modul `redact`. `LoggerService` meneruskannya langsung ke
Pino saat membangun root logger (`redact` di `LoggerService.initialize`):

```typescript
LoggerModule.forRoot({
  redact: ['password', 'token', 'apiKey', 'headers.authorization', '*.creditCard'],
})
```

Ini adalah penyensoran milik Pino sendiri, sehingga:

- Opsi ini menggunakan **sintaks path Pino**, termasuk wildcard `*` dan notasi
  kurung siku (`headers["x-api-key"]`).
- Nilai yang cocok diganti dengan `[Redacted]` secara default. Pada
  `ILoggerModuleOptions`, `redact` bertipe `string[]` — gunakan
  `ILogProcessor` kustom jika Anda memerlukan penyensoran atau penghapusan key khusus (meneruskan bentuk objek
  `{ paths, censor, remove }` milik Pino memerlukan *type cast* eksplisit).
- Opsi ini berjalan di dalam serialisasi Pino, pada jalur panas (*hot path*) yang sebenarnya, untuk
  setiap baris log — termasuk child logger.

Anda juga dapat menyediakan daftar tersebut melalui `ConfigService` di bawah
key `logger.redact`, yang dibaca oleh `LoggerService` saat startup
(di `LoggerService.getConfiguration`). **Atur daftar per aplikasi** — Titan tidak menyensor
apa pun secara default (`redact: config.redact || []` di
`LoggerService.initialize`), karena apa yang dianggap sensitif
bersifat spesifik untuk tiap proyek.

> **Penyensoran adalah pertahanan berlapis (*defence-in-depth*), bukan kontrol utama.** Fitur ini menangkap
> field yang terlanjur lolos; ini bukan izin untuk mencatat rahasia ke dalam log.
> Jangan pernah memasukkan kredensial ke dalam pemanggilan log sejak awal.

### `RedactionProcessor` {#redactionprocessor}

`RedactionProcessor` diekspor dan mengimplementasikan `ILogProcessor`.
Konstruktornya menerima `string[]` path bertitik secara **posisional** (bukan
objek opsi), dan `process()` menelusuri setiap path lalu mengganti
daun (*leaf*) yang cocok dengan string literal `'[REDACTED]'`. Path hanya berupa
segmen bertitik literal — **tidak ada dukungan wildcard `*`** pada kelas ini
(sumber: `RedactionProcessor` di `logger.module.ts`):

```typescript
import { RedactionProcessor } from '@omnitron-dev/titan/module/logger';

const p = new RedactionProcessor(['password', 'token', 'headers.authorization']);
p.process({ password: 'hunter2' }); // → { password: '[REDACTED]' }

// Registered as a processor, it now redacts every line on the log path:
LoggerModule.forRoot({ processors: [p] });
```

Didaftarkan melalui `forRoot({ processors })`, pemroses ini **benar-benar** menyensor log Anda —
ia berjalan pada jalur panas (*hot path*) seperti pemroses lainnya. Pilih opsi `redact`
Pino untuk penyensoran path biasa (dioptimalkan untuk Pino dan mendukung
wildcard / sensor kustom); gunakan pemroses ketika Anda membutuhkan
kemampuan ekstra dari pipeline pemroses (logika bersyarat, pembuangan log).

## Mekanisme pembentukan lainnya {#other-shaping-mechanisms}

- **Untuk memperkaya** setiap baris dengan field statis, Anda juga dapat menggunakan `base`
  (`forRoot({ base: { region, version } })`) atau `setContext(...)`,
  keduanya masuk ke binding Pino — lebih ringkas dibandingkan
  pemroses ketika field-nya konstan.
- **Untuk menambahkan konteks per permintaan** (trace ID, user ID), ikat sebuah **child
  logger** — lihat [Child Logger](./child-loggers.md). Ini adalah
  cara idiomatis untuk melampirkan field per cakupan (*per-scope*).
- **Untuk memfilter berdasarkan level**, atur levelnya (`forRoot({ level })` atau
  `setLevel`); Pino membuang rekaman di bawah ambang batas sebelum melakukan serialisasi —
  lebih hemat daripada pemroses pembuang untuk pemotongan level murni.

## Output rapi {#pretty-output}

Output pengembangan yang mudah dibaca manusia adalah urusan Pino, bukan pemroses. Lihat
[Ringkasan Logging](./overview.md) untuk penanganan *pretty-print* modul ini
(melalui pino-pretty) serta cara pemilihan antara JSON dan pretty.

## Anti-pola {#anti-patterns}

- **Pemroses pembuang padahal pemotongan level sudah cukup.** Untuk menekan
  seluruh level, atur `level` — Pino membuang rekaman di bawah ambang batas sebelum
  melakukan serialisasi, lebih hemat dibandingkan menjalankan pemroses yang mengembalikan `null`.
- **Pekerjaan berat di dalam `process()`.** Metode ini berjalan pada setiap baris log (setelah
  filter level). Jaga agar tetap ringan; serahkan pengiriman yang mahal ke
  [transport](./transports.md), yang berjalan di luar jalur panas (*hot path*).
- **Penyensoran sebagai satu-satunya penjaga privasi.** Itu adalah pertahanan berlapis (*defence-in-depth*).
  Jangan mencatat rahasia ke dalam log sejak awal.
- **Pemroses untuk field konstan.** Nilai statis tempatnya di
  `base` atau `setContext`; nilai per cakupan (*per-scope*) tempatnya di child logger,
  bukan transformasi global.
