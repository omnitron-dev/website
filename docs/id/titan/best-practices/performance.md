---
sidebar_position: 4
id: "id/titan/best-practices/performance"
slug: "/id/docs/titan/best-practices/performance"
title: "Performa"
description: "Di mana aplikasi Titan memperoleh atau kehilangan latensi dan throughput."
locale: "id"
canonicalId: "titan/best-practices/performance"
canonicalSha256: "aa17cdc578ce6dee"
---

# Performa {#performance}

Biaya framework Titan tergolong kecil. Sebagian besar masalah performa berasal dari kode Anda atau dependensi Anda. Halaman ini membahas apa yang menjadi kontribusi framework — dan apa yang menjadi tanggung jawab Anda.

## Di mana framework menghabiskan waktu {#where-the-framework-spends-time}

Untuk setiap panggilan Netron, framework menambahkan:

| Langkah                        | Biaya tipikal     |
| ------------------------------ | ----------------- |
| Penerimaan transport + dekode  | 5–15 µs           |
| Pencarian deskriptor layanan   | <1 µs             |
| Validasi (skema tipikal)       | 1–5 µs            |
| Pengiriman metode (dispatch)   | <1 µs             |
| Enkode hasil + kirim transport | 5–15 µs           |

Total overhead framework per panggilan: kira-kira 15–40 µs.

Untuk metode yang menjalankan satu kueri basis data, basis datalah yang menjadi bottleneck — overhead framework tidak akan terasa. Untuk metode yang tidak melakukan apa pun (misalnya pemeriksaan kesehatan), overhead framework yang mendominasi. Jangan mengoptimalkan lapisan yang salah.

## Yang menjadi tanggung jawab Anda {#whats-on-you}

### Kueri basis data {#database-queries}

Masalah performa yang paling sering ditemui. Polanya antara lain:

- **N+1.** Memuat sebuah daftar lalu menjalankan satu kueri untuk setiap item. Gunakan join atau batch load.
- **Indeks yang hilang.** Kueri lambat pada tabel besar. Lakukan profiling dan tambahkan indeks untuk jalur panas (hot path).
- **Over-fetching.** Melakukan SELECT * pada tabel lebar padahal Anda hanya memerlukan tiga kolom. Lakukan proyeksi kolom secara eksplisit.

Framework tidak membantu di bagian ini. `titan-database` mengekspos Kysely; tulislah kueri yang efisien.

### Overhead validasi {#validation-overhead}

Validator yang dikompilasi sebelumnya memang cepat (1–5 µs), tetapi tidak gratis. Untuk jalur yang sangat padat:

- Jaga agar skema tetap kecil.
- Hindari refinement yang mahal (`z.string().refine(asyncCheck)`).
- Untuk panggilan internal yang tepercaya, lewati `@Validate` (TypeScript sudah menegakkan tipe data).

### Pencatatan log {#logging}

Setiap baris log membutuhkan biaya:

- ~1 µs untuk pemformatan (dengan pino).
- ~5–10 µs untuk penulisan ke transport.
- Lebih lama lagi jika ada prosesor yang berjalan.

Dalam loop yang ketat, 1.000 baris log per detik masih wajar; 1 juta tidak. Naikkan level logging loop ke `trace` (nonaktif di produksi) atau gunakan sampling.

### Penggunaan cache {#cache}

Keuntungan tunggal terbesar untuk layanan yang dominan pembacaan (read-heavy). `titan-cache` dengan tingkat LRU:

```typescript
@Public()
@Cacheable({ keyPrefix: 'user', keyGenerator: (id) => `${id}`, ttl: 30 })
async findById(id: string) { /* … */ }
```

`@Cacheable` menerima `ttl` dalam **detik** (bukan milidetik) dan `keyGenerator` untuk kunci cache. Tingkat cache hit 95% memangkas beban basis data Anda hingga 20×. Sebanding dengan usaha penyiapannya.

## Pengukuran {#measuring}

Anda tidak dapat mengoptimalkan apa yang tidak Anda ukur.

### Latensi per metode {#per-method-latency}

Ketika sebuah metode layanan diberi anotasi `@TrackMetrics` dari `@omnitron-dev/titan-metrics`, `titan-metrics` memancarkan histogram `rpc_request_duration_seconds` (berlabel `method`) bersama `rpc_requests_total`. Perhatikan p99 / p99.9 — nilai rata-rata menyembunyikan perilaku ekor (tail behaviour).

### Profiling per panggilan {#per-call-profiling}

Untuk metode spesifik yang lambat, bungkus sub-operasi ke dalam child span agar konteks trace diteruskan ke masing-masing sub-operasi:

```typescript
import { startSpan, withTrace } from '@omnitron-dev/titan/tracing';

@Public()
async findById(id: string) {
  const user = await withTrace(startSpan(), () => this.repo.findById(id));
  await withTrace(startSpan(), () => this.cache.set(id, user));
  return user;
}
```

`startSpan(parent?)` mengembalikan child `TraceContext`; `withTrace` memasangnya untuk pekerjaan yang dibungkus. Lapisan tracing Titan hanya bersifat propagasi — pengukuran waktu span dan ekspor berasal dari lapisan telemetri (modul relay atau OTel sink) yang berada di atasnya, yang akan menunjukkan ke mana waktu dihabiskan.

### Profiling tingkat proses {#process-level-profiling}

Node.js memiliki profiling CPU bawaan:

```bash
node --prof src/main.js
```

Gunakan untuk menemukan fungsi panas (hot function) di seluruh aplikasi. Kombinasikan dengan `--prof-process` untuk keluaran yang mudah dibaca manusia.

Untuk profiling yang aman di produksi, gunakan `clinic.js` atau `0x`.

## Penskalaan vertikal vs horizontal {#scaling-vertically-vs-horizontally}

Satu aplikasi Titan dapat menangani beberapa ribu panggilan per detik dengan nyaman pada mesin berspesifikasi sedang. Saat Anda membutuhkan lebih banyak kapasitas:

- **Secara vertikal.** Mesin yang lebih besar, lebih banyak worker melalui `titan-pm`.
- **Secara horizontal.** Lebih banyak instans di belakang load balancer.

Keduanya tidak masalah. Framework bersifat stateless secara bawaan (singleton menyimpan infrastruktur, bukan state permintaan); penskalaan horizontal adalah jalur yang paling mudah.

## Anti-pola {#anti-patterns}

- **Optimasi prematur.** Jangan menyetel apa yang belum Anda ukur.
- **Meng-cache segalanya.** Menambah kompleksitas dan bug invalidasi cache. Cache hanya pada jalur panas.
- **Threading di dalam Node.** Gunakan worker thread melalui `titan-pm` untuk pekerjaan yang benar-benar terikat CPU (CPU-bound). Jangan gunakan `Worker` mentah di kode layanan.
- **Satu state Singleton raksasa.** Cache 1 GB di dalam singleton berarti heap sebesar 1 GB. Gunakan cache eksternal (tingkat Redis) atau LRU yang dibatasi ukurannya.

## Baca juga {#read-also}

- [titan-cache](../modules/cache) — strategi caching.
- [titan-pm](../modules/pm) — worker pool untuk pekerjaan CPU.
- [Ketahanan / Timeout](../resilience/timeout.md) — panggilan eksternal yang dibatasi.

[Praktik terbaik](/id/docs/titan/best-practices) mengelompokkan panduan mengenai struktur layanan, kesalahan, observabilitas, dan performa.
