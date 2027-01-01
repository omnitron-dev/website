---
sidebar_position: 6
id: "id/titan/identifiers"
slug: "/id/docs/titan/identifiers"
title: "Pengenal"
description: "Generator ID mana yang perlu Anda gunakan, dan mengapa bawaannya berurutan berdasarkan waktu."
locale: "id"
canonicalId: "titan/identifiers"
canonicalSha256: "6bdf5d9e12963497"
---

# Pengenal {#identifiers}

`@omnitron-dev/titan/utils` menyediakan delapan generator ID. Semuanya berbeda dalam hal jaminan yang diberikan, dan perbedaan tersebut paling berpengaruh ketika ID digunakan sebagai kunci basis data.

```typescript
import { generateUuidV7 } from '@omnitron-dev/titan/utils';
```

## `generateUuidV7()` — bawaan untuk baris tersimpan {#generateuuidv7--the-default-for-stored-rows}

UUIDv7 sesuai RFC 9562: stempel waktu milidetik 48-bit, versi 4-bit, pencacah 12-bit, varian 2-bit, dan keacakan 62-bit (total 128 bit). Ada dua properti yang dihasilkan, dan keduanya sangat berguna.

**Terurut berdasarkan waktu pembuatan sebagai string.** `01a07bd1-66a7-7c7a-…` — heksadesimal terdepan adalah stempel waktu, sehingga urutan leksikal sama dengan urutan kronologis. B-tree yang menjadikannya kunci akan menambahkan data ke satu sisi alih-alih menulis ke halaman acak, yang menjadi pembeda antara leaf page yang terpusat dan indeks yang tersebar. Kunci utama UUIDv4 mengorbankan lokalitas tersebut secara sia-sia.

**Bersifat monotonik dalam satu proses.** Pada milidetik yang sama, pencacah bertambah (4096 per ms). Saat pencacah meluap, stempel waktu maju satu langkah alih-alih berulang — sehingga pengurutan tetap terjaga bahkan saat terjadi lonjakan permintaan yang lebih cepat dari resolusi jam.

Terukur, bukan sekadar asumsi: 20.000 pemanggilan berturut-turut keluar dalam keadaan sudah terurut, tanpa duplikat.

Keacakannya berasal dari `node:crypto`, diambil dari pool berukuran 640 byte yang diisi ulang setiap ~64 ID, sehingga lonjakan permintaan hanya memerlukan satu syscall alih-alih enam puluh empat.

`generateUuid()` adalah alias untuk fungsi ini. Sebaiknya gunakan nama yang eksplisit — `Uuid` saja sering dianggap sebagai "v4" oleh kebanyakan orang, padahal versinya justru merupakan inti utamanya.

## Generator lainnya {#the-rest}

| Fungsi                       | Bentuk                          | Kegunaan                                                  |
| ---------------------------- | ------------------------------- | --------------------------------------------------------- |
| `generateResolutionId()`     | `res_` + 32 hex (dari v7)       | satu resolusi DI — juga berurutan berdasarkan waktu       |
| `generateConnectionId()`     | `conn_` + 16 hex                | satu koneksi transport                                    |
| `generateTraceId()`          | 32 hex                          | trace-id W3C Trace Context                                |
| `generateSpanId()`           | 16 hex                          | span-id W3C Trace Context                                 |
| `generateLockValue()`        | 32 hex                          | nilai fencing dari distributed lock                       |
| `generatePrefixedId(prefix)` | `<prefix>_` + 16 hex            | hal lain yang memerlukan tag yang mudah dibaca            |

Lebar trace dan span bukan pilihan gaya penulisan: W3C Trace Context menetapkannya pada 16 dan 8 byte, sehingga nilai dengan panjang lain akan ditolak oleh setiap konsumen header tersebut.

`generateLockValue()` sengaja dibuat acak alih-alih berurutan berdasarkan waktu. Nilai lock dibandingkan kesamaannya saat dilepaskan — tujuannya agar tidak ada yang dapat menebak atau merekonstruksinya, dan pengurutan justru akan mengundang upaya tersebut.

## Memilih generator {#choosing}

Gunakan `generateUuidV7()` untuk apa pun yang disimpan di dalam tabel. Gunakan ID heksadesimal berawalan untuk hal-hal yang berada di memori atau di baris log, di mana pembaca manusia terbantu dengan melihat jenis objeknya. Gunakan helper trace dan span hanya untuk protokolnya.

Untuk ID yang aman bagi URL dan lebih pendek dari UUID — seperti tautan berbagi atau handle publik — lihat [`@omnitron-dev/cuid`](../utilities/cuid.md): 16 karakter base36 dibandingkan 36 karakter pada UUID, tanpa tanda hubung yang perlu di-escape atau terpotong saat diklik dua kali.

Yang Anda korbankan adalah keterurutan, dan penting untuk memahami alasannya secara tepat. Sebuah cuid MEMANG menyematkan stempel waktu base36 — tetapi berada di belakang huruf awal yang acak, sehingga ID berturut-turut tidak terurut secara kronologis. Terukur: 5.000 ID berturut-turut keluar dalam keadaan tidak terurut, sementara 20.000 UUIDv7 keluar dalam keadaan sudah terurut.

Anda juga mengorbankan *format*: kolom `uuid` di Postgres, serta setiap alat yang mengenali bentuk tersebut.

Jadi: gunakan cuid ketika ID dibaca atau diketik oleh manusia, dan `generateUuidV7()` ketika ID berfungsi sebagai kunci.
