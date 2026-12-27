---
sidebar_position: 4
id: "id/titan/best-practices/performance"
slug: "/id/docs/titan/best-practices/performance"
title: "Performa"
description: "Di mana aplikasi Titan mendapatkan atau kehilangan latensi dan throughput."
locale: "id"
canonicalId: "titan/best-practices/performance"
canonicalSha256: "9e8bf9f14f02c829"
---

# Performa {#performance}

Biaya framework Titan sangat kecil. Sebagian besar masalah performa berada di kode atau dependensi Anda. Halaman ini membahas kontribusi framework — dan apa yang menjadi tanggung jawab Anda.

## Di mana framework menghabiskan waktu {#where-the-framework-spends-time}

Per panggilan Netron, framework menambahkan:

| Tahap                               | Biaya umum        |
| ----------------------------------- | ----------------- |
| Penerimaan transport + decode       | 5–15 µs           |
| Lookup deskriptor layanan           | <1 µs             |
| Validasi (skema umum)               | 1–5 µs            |
| Dispatch metode                     | <1 µs             |
| Encode hasil + pengiriman transport | 5–15 µs           |

Total overhead framework per panggilan: sekitar 15–40 µs.

Untuk metode yang melakukan satu kueri basis data, basis data adalah bottleneck-nya — overhead framework tidak terlihat. Untuk metode yang tidak melakukan apa pun (pemeriksaan kesehatan), overhead framework mendominasi. Jangan mengoptimalkan lapisan yang salah.

## Apa yang menjadi tanggung jawab Anda {#whats-on-you}

### Kueri basis data {#database-queries}

Masalah performa yang paling umum. Pola-polanya:

- **N+1.** Memuat daftar lalu satu kueri per item. Gunakan join atau pemuatan batch.
- **Indeks yang hilang.** Kueri lambat pada tabel besar. Lakukan profiling dan tambahkan indeks untuk hot path.
- **Over-fetching.** SELECT * pada tabel lebar ketika Anda hanya membutuhkan tiga kolom. Lakukan proyeksi kolom secara eksplisit.

Framework tidak membantu di sini. `titan-database` mengekspos Kysely; tulislah kueri yang efisien.

### Overhead validasi {#validation-overhead}

Validator yang telah dikompilasi sebelumnya memang cepat (1–5 µs), tetapi tidak gratis. Untuk hot path yang sangat padat:

- Jaga agar skema tetap kecil.
- Hindari refinement yang mahal (`z.string().refine(asyncCheck)`).
- Untuk panggilan internal yang tepercaya, lewati `@Validate` (TypeScript sudah menegakkan tipenya).

### Logging {#logging}

Setiap baris log memerlukan biaya:

- ~1 µs untuk memformat (dengan pino).
- ~5–10 µs untuk menulis ke transport.
- Lebih banyak lagi jika ada processor yang berjalan.

Dalam loop yang rapat, 1000 baris log/detik masih baik-baik saja; 1 juta tidak. Naikkan level logging di dalam loop ke `trace` (nonaktif di produksi) atau lakukan sampling.

### Cache {#cache}

Keuntungan terbesar bagi layanan yang banyak membaca data (read-heavy). `titan-cache` dengan tier LRU:

```typescript
@Public()
@Cacheable({ keyPrefix: 'user', keyGenerator: (id) => `${id}`, ttl: 30 })
async findById(id: string) { /* … */ }
```

`@Cacheable` menerima `ttl` dalam **detik** (bukan milidetik) dan `keyGenerator` untuk kunci cache. Tingkat cache hit 95% memangkas beban basis data Anda sebesar 20×. Sangat sepadan dengan pengaturannya.

## Pengukuran {#measuring}

Anda tidak bisa mengoptimalkan apa yang tidak Anda ukur.

### Latensi per metode {#per-method-latency}

`titan-metrics` memancarkan histogram `rpc_request_duration_seconds` per metode secara default (diberi label `method`). Perhatikan p99 / p99.9 — nilai rata-rata menyembunyikan perilaku ekor (tail behaviour).

### Profiling per panggilan {#per-call-profiling}

Untuk metode spesifik yang lambat, bungkus sub-operasi ke dalam child span sehingga konteks trace tersebar ke masing-masing sub-operasi:

```typescript
import { startSpan, withTrace } from '@omnitron-dev/titan/tracing';

@Public()
async findById(id: string) {
  const user = await withTrace(startSpan(), () => this.repo.findById(id));
  await withTrace(startSpan(), () => this.cache.set(id, user));
  return user;
}
```

`startSpan(parent?)` mengembalikan `TraceContext` anak; `withTrace` memasangnya untuk pekerjaan yang dibungkus. Lapisan tracing Titan hanya bersifat propagasi — pencatatan waktu dan ekspor span berasal dari lapisan telemetri (modul relay atau sink OTel) yang dilapisi di atasnya, yang menunjukkan ke mana waktu dihabiskan.

### Profiling tingkat proses {#process-level-profiling}

Node.js memiliki profiling CPU bawaan:

```bash
node --prof src/main.js
```

Gunakan untuk menemukan fungsi yang paling sibuk di seluruh aplikasi. Kombinasikan dengan `--prof-process` untuk output yang mudah dibaca manusia.

Untuk profiling yang aman di produksi, gunakan `clinic.js` atau `0x`.

## Penskalaan vertikal vs horizontal {#scaling-vertically-vs-horizontally}

Satu aplikasi Titan dapat dengan nyaman menangani beberapa ribu panggilan/detik pada mesin spesifikasi standar. Ketika Anda membutuhkan lebih banyak:

- **Vertikal.** Mesin yang lebih besar, lebih banyak worker melalui `titan-pm`.
- **Horizontal.** Lebih banyak instans di belakang load balancer.

Keduanya baik-baik saja. Framework ini bersifat stateless secara default (singleton menyimpan infrastruktur, bukan state permintaan); penskalaan horizontal adalah jalur yang mudah.

## Anti-pola {#anti-patterns}

- **Optimasi prematur.** Jangan menyetel apa yang belum Anda ukur.
- **Meng-cache segalanya.** Menambah kompleksitas dan bug invalidasi cache. Cache hot path saja.
- **Threading di dalam Node.** Gunakan worker thread melalui `titan-pm` untuk pekerjaan yang benar-benar CPU-bound. Jangan gunakan `Worker` mentah di dalam kode layanan.
- **Satu state Singleton raksasa.** Cache 1 GB di dalam singleton berarti heap 1 GB. Gunakan cache eksternal (tier Redis) atau LRU yang dibatasi.

## Baca juga {#read-also}

- [titan-cache](../modules/cache) — strategi caching.
- [titan-pm](../modules/pm) — pool worker untuk pekerjaan CPU.
- [Ketahanan / Timeout](../resilience/timeout.md) — panggilan eksternal yang dibatasi.

[Praktik terbaik](/id/docs/titan/best-practices) mengelompokkan panduan mengenai struktur layanan, error, observabilitas, dan performa.
