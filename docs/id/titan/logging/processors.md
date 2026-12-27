---
sidebar_position: 3
id: "id/titan/logging/processors"
slug: "/id/docs/titan/logging/processors"
title: "Prosesor Log"
description: "Pipeline ILogProcessor (transformasi / pembuangan, diwarisi oleh child logger) dan kaitannya dengan fitur redact bawaan Pino."
locale: "id"
canonicalId: "titan/logging/processors"
canonicalSha256: "3786fea705daab24"
---

# Prosesor Log {#log-processors}

Baca ini terlebih dahulu: **prosesor adalah pipeline fungsional pada hot-path.**
Setiap `ILogProcessor` yang terdaftar berjalan pada setiap baris log — melalui
hook `logMethod` Pino, yang diwarisi oleh root logger **dan**
semua child logger. Setiap prosesor dapat **mentransformasi** catatan log
(mengembalikan objek yang telah dimodifikasi) atau **membuang** log sepenuhnya (mengembalikan
`null`/`undefined`). Redaksi memiliki dua jalur kerja: opsi
`redact` bawaan Pino (direkomendasikan untuk redaksi jalur sederhana) dan
`RedactionProcessor` (untuk logika transformasi/pembuangan yang fleksibel).

## Cara kerja pipeline {#how-the-pipeline-runs}

`LoggerService` memasang pipeline sebagai hook `logMethod` Pino saat
membangun root logger
(hook `logMethod` di `LoggerService.initialize`,
`packages/titan/src/modules/logger/logger.service.ts`). Karena
hook tersebut berada di root logger, **setiap child logger mewarisinya** —
prosesor berlaku di mana saja, bukan hanya pada root.

Untuk setiap pemanggilan log, layanan ini membangun catatan yang dilihat oleh prosesor,
menjalankan setiap prosesor secara berurutan, lalu membuang log tersebut atau meneruskan
field (yang mungkin telah ditransformasi) kembali ke Pino
(`LoggerService.runProcessors`). Bentuk catatannya adalah:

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
karena ketiganya **dikelola oleh pino** — pino memancarkan ulang nilainya sendiri
(di `runProcessors`). `Error` tingkat atas dipertahankan sebagai
objek aslinya sehingga serializer error bawaan Pino tetap berlaku
(juga di `runProcessors`).

**Jalur cepat (fast path).** Jika tidak ada prosesor yang terdaftar, hook hanya berupa satu
pemeriksaan panjang array dan passthrough (early return `processors.length === 0` di dalam hook), sehingga
kasus umum tetap mempertahankan overhead bawaan Pino — tanpa biaya tambahan.

**Pendaftaran dinamis.** Daftar prosesor dibaca **berdasarkan referensi pada
setiap log**, sehingga `LoggerService.addProcessor()` setelah inisialisasi langsung berlaku
pada baris log berikutnya (`LoggerService.addProcessor`, dengan daftar yang digunakan di dalam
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

Prosesor adalah sebuah metode tunggal `process(log)` yang mengembalikan
objek log hasil transformasi, atau `null`/`undefined` untuk membuang catatan tersebut
(antarmuka `ILogProcessor` di `logger.types.ts`). Prosesor berjalan sesuai urutan pendaftaran;
prosesor pertama yang mengembalikan `null`/`undefined` langsung menghentikan prosesor sisanya dan
tidak memancarkan apa pun (`runProcessors`).

## Redaksi {#redaction}

Redaksi memiliki dua jalur kerja — pilih sesuai kebutuhan:

- **Opsi `redact` (direkomendasikan untuk redaksi jalur sederhana).** Redaksi
  milik Pino sendiri, yang dikonfigurasi pada opsi modul, berjalan di dalam
  serialisasi Pino pada hot-path. Opsi ini dioptimalkan oleh pino serta mendukung
  wildcard `*` dan notasi kurung siku. Lihat di bawah.
- **Prosesor (untuk logika transformasi/pembuangan yang fleksibel).** Gunakan
  pipeline `ILogProcessor` saat Anda membutuhkan redaksi kondisional,
  logika lintas-field, nilai komputasi, atau pembuangan log. `RedactionProcessor`
  bawaan (di bawah) adalah contoh kasus sederhananya.

### `redact` (bawaan Pino) {#redact-pino-native}

Atur opsi modul `redact`. `LoggerService` meneruskannya langsung ke
Pino saat membangun root logger (`redact` di `LoggerService.initialize`):

```typescript
LoggerModule.forRoot({
  redact: ['password', 'token', 'apiKey', 'headers.authorization', '*.creditCard'],
})
```

Ini adalah redaksi milik Pino sendiri, sehingga:

- Menggunakan **sintaks jalur Pino**, termasuk wildcard `*` dan notasi
  kurung siku (`headers["x-api-key"]`).
- Nilai yang cocok diganti dengan `[Redacted]` secara default; Pino juga
  mendukung penyensoran dengan nilai kustom atau penghapusan key sepenuhnya melalui
  bentuk objek (`{ paths, censor, remove }`).
- Berjalan di dalam serialisasi Pino, tepat pada hot-path, untuk
  setiap baris log — termasuk child logger.

Anda juga dapat menyuplai daftar tersebut melalui `ConfigService` di bawah
key `logger.redact`, yang dibaca `LoggerService` saat startup
(di `LoggerService.getConfiguration`). **Atur daftar ini per aplikasi** — Titan tidak meredaksi
apa pun secara default (`redact: config.redact || []` di
`LoggerService.initialize`), karena apa yang dianggap sensitif bersifat
spesifik untuk tiap proyek.

> **Redaksi adalah pertahanan berlapis (defence-in-depth), bukan kontrol utama.** Redaksi menangkap
> field yang lolos; bukan izin untuk mencatat rahasia ke dalam log.
> Jangan masukkan kredensial ke dalam pemanggilan log sejak awal.

### `RedactionProcessor` {#redactionprocessor}

`RedactionProcessor` diekspor dan mengimplementasikan `ILogProcessor`.
Konstruktornya menerima `string[]` **posisional** berupa jalur bertitik (bukan
objek opsi), dan `process()` menelusuri setiap jalur lalu mengganti
leaf yang cocok dengan string literal `'[REDACTED]'`. Jalur hanya berupa
segmen bertitik literal — **tidak ada dukungan wildcard `*`** pada kelas ini
(sumber: `RedactionProcessor` di `logger.module.ts`):

```typescript
import { RedactionProcessor } from '@omnitron-dev/titan/module/logger';

const p = new RedactionProcessor(['password', 'token', 'headers.authorization']);
p.process({ password: 'hunter2' }); // → { password: '[REDACTED]' }

// Registered as a processor, it now redacts every line on the log path:
LoggerModule.forRoot({ processors: [p] });
```

Ketika didaftarkan melalui `forRoot({ processors })`, kelas ini **benar-benar** meredaksi log Anda —
berjalan pada hot-path seperti prosesor lainnya. Utamakan opsi `redact`
Pino untuk redaksi jalur biasa (opsi ini dioptimalkan oleh pino dan mendukung
wildcard / sensor kustom); gunakan prosesor saat Anda membutuhkan
kemampuan tambahan dari pipeline prosesor (logika kondisional, pembuangan log).

## Mekanisme pembentukan log lainnya {#other-shaping-mechanisms}

- **Untuk memperkaya** setiap baris dengan field statis, Anda juga dapat menggunakan `base`
  (`forRoot({ base: { region, version } })`) atau `setContext(...)`,
  yang keduanya mengalir ke dalam binding Pino — lebih ringkas daripada
  prosesor saat field-nya konstan.
- **Untuk menambahkan konteks per permintaan** (trace ID, user ID), ikat sebuah **child
  logger** — lihat [Child Logger](./child-loggers.md). Ini adalah cara
  idiomatis untuk melampirkan field per cakupan.
- **Untuk memfilter berdasarkan level**, atur levelnya (`forRoot({ level })` atau
  `setLevel`); Pino membuang catatan di bawah ambang batas sebelum melakukan serialisasi —
  lebih murah dibandingkan prosesor pembuang untuk pemotongan level murni.

## Output rapi (pretty output) {#pretty-output}

Output pengembangan yang mudah dibaca manusia adalah tanggung jawab Pino, bukan prosesor. Lihat
[Ringkasan Logging](./overview.md) untuk penanganan pretty-print modul
(melalui pino-pretty) dan bagaimana JSON vs pretty dipilih.

## Anti-pola {#anti-patterns}

- **Prosesor pembuang ketika pemotongan level sudah cukup.** Untuk menekan
  seluruh level, atur `level` — Pino membuang catatan di bawah ambang batas sebelum
  serialisasi, jauh lebih murah daripada menjalankan prosesor yang mengembalikan `null`.
- **Pekerjaan berat di dalam `process()`.** Metode ini berjalan pada setiap baris log (setelah
  filter level). Jaga agar tetap ringan; alihkan pengiriman yang mahal ke
  [transport](./transports.md), yang berjalan di luar hot-path.
- **Redaksi sebagai satu-satunya penjaga privasi.** Redaksi hanyalah pertahanan berlapis.
  Jangan mencatat rahasia ke dalam log sejak awal.
- **Prosesor untuk field konstan.** Nilai statis seharusnya ditempatkan di
  `base` atau `setContext`; nilai per cakupan seharusnya berada di child logger,
  bukan transformasi global.
