---
sidebar_position: 6
id: "id/titan/identifiers"
slug: "/id/docs/titan/identifiers"
title: "Pengenal"
description: "Generator ID mana yang harus dipilih, dan mengapa pilihan bawaannya diurutkan berdasarkan waktu."
locale: "id"
canonicalId: "titan/identifiers"
canonicalSha256: "a6d40fd7ca7ac7f2"
---

# Pengenal {#identifiers}

`@omnitron-dev/titan/utils` menyediakan delapan generator ID. Semuanya berbeda dalam hal jaminannya, dan perbedaan tersebut paling berpengaruh saat ID digunakan sebagai kunci basis data.

```typescript
import { generateUuidV7 } from '@omnitron-dev/titan/utils';
```

## `generateUuidV7()` — bawaan untuk baris tersimpan {#generateuuidv7--the-default-for-stored-rows}

UUIDv7 sesuai RFC 9562: stempel waktu milidetik 48-bit, lalu penghitung 12-bit, lalu keacakan 74-bit. Dua sifat pun mengikutinya, dan keduanya sangat berharga.

**Terurut berdasarkan waktu pembuatan sebagai string.** `01a07bd1-66a7-7c7a-…` — hex terdepan adalah stempel waktunya, sehingga urutan leksikal merupakan urutan kronologis. B-tree yang berkunci pada nilai ini menambahkan data ke satu sisi alih-alih menulis ke halaman acak, yang menjadi pembeda antara leaf page yang aktif dan indeks yang tersebar. Kunci utama UUIDv4 mengorbankan lokalitas tersebut tanpa imbalan apa pun.

**Monotonik di dalam satu proses.** Pada milidetik yang sama, penghitung bertambah (4096 per ms). Saat penghitung meluap, stempel waktu maju satu langkah alih-alih berulang — sehingga pengurutan tetap terjaga bahkan saat lonjakan lebih cepat daripada detak jam.

Terukur, bukan sekadar disimpulkan: 20.000 pemanggilan berturut-turut keluar dalam keadaan sudah terurut, tanpa duplikat.

Keacakannya berasal dari `node:crypto`, diambil dari pool 640-byte yang diisi ulang setiap ~64 ID, sehingga suatu lonjakan hanya memakan satu syscall alih-alih enam puluh empat.

`generateUuid()` adalah alias untuk fungsi ini. Sebaiknya gunakan nama eksplisitnya — `Uuid` saja terbaca sebagai "v4" bagi kebanyakan orang, padahal versinya adalah inti utamanya.

## Lainnya {#the-rest}

| Fungsi                      | Bentuk                         | Untuk                                      |
| --------------------------- | ------------------------------ | ------------------------------------------ |
| `generateResolutionId()`    | `res_` + 32 hex (dari v7)      | satu resolusi DI — juga terurut waktu      |
| `generateConnectionId()`    | `conn_` + 16 hex               | sebuah koneksi transport                   |
| `generateTraceId()`         | 32 hex                         | trace-id W3C Trace Context                 |
| `generateSpanId()`          | 16 hex                         | span-id W3C Trace Context                  |
| `generateLockValue()`       | 32 hex                         | nilai fencing dari kunci terdistribusi     |
| `generatePrefixedId(prefix)`| `<prefix>_` + 16 hex           | hal lain yang membutuhkan tag mudah dibaca |

Lebar trace dan span bukanlah pilihan gaya: W3C Trace Context menetapkannya pada 16 dan 8 byte, sehingga nilai dengan panjang selain itu akan ditolak oleh setiap konsumen header tersebut.

`generateLockValue()` sengaja dibuat acak alih-alih diurutkan berdasarkan waktu. Nilai kunci dibandingkan kesetaraannya saat dilepaskan — intinya tidak seorang pun dapat menebak atau merekonstruksinya, dan pengurutan justru akan mengundang upaya untuk mencobanya.

## Memilih {#choosing}

Gunakan `generateUuidV7()` untuk apa pun yang masuk ke dalam tabel. Gunakan ID hex berawalan untuk hal-hal yang berada di memori atau di baris log, di mana manusia yang membacanya terbantu dengan melihat jenis entitasnya. Gunakan helper trace dan span hanya untuk protokolnya.

Untuk ID yang aman untuk URL dan lebih pendek daripada UUID — tautan berbagi, handle publik — lihat [`@omnitron-dev/cuid`](../utilities/cuid.md): 16 karakter base36 dibandingkan 36 karakter UUID, tanpa tanda hubung yang perlu di-escape atau terpotong saat diklik dua kali.

Yang Anda korbankan adalah pengurutannya, dan penting untuk memahami alasannya secara tepat. Sebuah cuid MEMANG menyematkan stempel waktu base36 — tetapi di belakang huruf awal yang acak, sehingga ID berturut-turut tidak terurut secara kronologis. Terukur: 5.000 berturut-turut keluar dalam keadaan tidak terurut, sedangkan 20.000 UUIDv7 keluar dalam keadaan sudah terurut.

Anda juga mengorbankan *formatnya*: kolom `uuid` di Postgres, serta setiap alat yang mengenali bentuk tersebut.

Jadi: gunakan cuid di tempat ID dibaca atau diketik oleh manusia, dan `generateUuidV7()` di tempat ia menjadi kunci.
