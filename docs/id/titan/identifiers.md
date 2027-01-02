---
sidebar_position: 6
id: "id/titan/identifiers"
slug: "/id/docs/titan/identifiers"
title: "Pengenal"
description: "Generator ID mana yang harus dipilih, dan mengapa default-nya berurutan berdasarkan waktu."
locale: "id"
canonicalId: "titan/identifiers"
canonicalSha256: "37700843c917e017"
---

# Pengenal {#identifiers}

`@omnitron-dev/titan/utils` menyediakan delapan generator ID. Semuanya berbeda dalam hal apa yang dijamin, dan perbedaan tersebut paling berpengaruh saat ID menjadi kunci basis data.

```typescript
import { generateUuidV7 } from '@omnitron-dev/titan/utils';
```

## `generateUuidV7()` — default untuk baris tersimpan {#generateuuidv7--the-default-for-stored-rows}

UUIDv7 RFC 9562: stempel waktu milidetik 48-bit, versi 4-bit, penghitung 12-bit, varian 2-bit, dan keacakan 62 bit (total 128 bit). Dua properti mengikutinya, dan keduanya layak untuk dimiliki.

**Terurut berdasarkan waktu pembuatan sebagai string.** `01a07bd1-66a7-7c7a-…` — hex awal adalah stempel waktu, sehingga urutan leksikal merupakan urutan kronologis. B-tree yang berkunci padanya menambahkan data ke satu sisi alih-alih menulis ke halaman acak, yang menjadi pembeda antara halaman daun panas (*hot leaf page*) dan indeks yang tersebar. Kunci utama UUIDv4 mengorbankan lokalitas tersebut secara sia-sia.

**Bersifat monotonik di dalam satu proses.** Pada milidetik yang sama, penghitung akan bertambah (4096 per ms). Saat penghitung meluap (*overflow*), stempel waktu maju satu angka alih-alih mengulang — sehingga pengurutan tetap terjaga bahkan di bawah lonjakan yang lebih cepat daripada jam sistem.

Diukur, bukan disimpulkan: 20 000 pemanggilan berturut-turut keluar dalam keadaan sudah terurut, tanpa duplikat.

Keacakannya berasal dari `node:crypto`, diambil dari pool 640-byte yang diisi ulang setiap ~64 ID, sehingga satu lonjakan hanya membayar satu syscall alih-alih enam puluh empat.

`generateUuid()` adalah alias untuk fungsi ini. Sebaiknya gunakan nama eksplisitnya — `Uuid` saja terbaca sebagai "v4" bagi kebanyakan orang, padahal versinya adalah inti dari semuanya.

## Generator lainnya {#the-rest}

| Fungsi                      | Bentuk                         | Untuk                                                   |
| --------------------------- | ------------------------------ | ------------------------------------------------------- |
| `generateResolutionId()`    | `res_` + 32 hex (dari v7)      | satu resolusi DI — juga berurutan berdasarkan waktu     |
| `generateConnectionId()`    | `conn_` + 16 hex               | koneksi transport                                       |
| `generateTraceId()`         | 32 hex                         | trace-id W3C Trace Context                              |
| `generateSpanId()`          | 16 hex                         | span-id W3C Trace Context                               |
| `generateLockValue()`       | 32 hex                         | nilai fencing dari kunci terdistribusi                  |
| `generatePrefixedId(prefix)`| `<prefix>_` + 16 hex           | hal lain yang menginginkan tag yang mudah dibaca        |

Lebar trace dan span bukanlah pilihan gaya: W3C Trace Context menetapkannya pada 16 dan 8 byte, sehingga nilai dengan panjang lain akan ditolak oleh setiap konsumen header tersebut.

`generateLockValue()` sengaja dibuat acak alih-alih berurutan berdasarkan waktu. Nilai kunci dibandingkan kesetaraannya saat dilepaskan — intinya adalah agar tidak ada yang bisa menebak atau merekonstruksinya, dan pengurutan justru akan mengundang upaya tersebut.

## Memilih generator {#choosing}

Gunakan `generateUuidV7()` untuk apa pun yang masuk ke dalam tabel. Gunakan ID hex berprefiks untuk hal-hal yang berada di memori atau di baris log, di mana manusia yang membacanya terbantu dengan melihat jenis objeknya. Gunakan helper trace dan span hanya untuk protokolnya.

Untuk ID yang aman untuk URL dan lebih pendek dari UUID — tautan berbagi, handle publik — lihat [`@omnitron-dev/cuid`](../utilities/cuid.md): 16 karakter base36 dibandingkan dengan 36 karakter UUID, tanpa tanda hubung yang perlu di-escape atau hilang saat diklik ganda.

Yang Anda korbankan adalah pengurutannya, dan ada baiknya memahami alasan pastinya. `cuid()` memasukkan `Date.now()` (bersama dengan salt, penghitung, dan sidik jari host) ke dalam SHA3-512 dan menghasilkan huruf awal acak diikuti oleh potongan base36 dari ringkasan hash tersebut — tidak ada substring stempel waktu yang disematkan dalam ID, sehingga ID berturut-turut tidak terurut secara kronologis. Terukur: 5 000 ID berturut-turut keluar tidak terurut, sedangkan 20 000 UUIDv7 keluar dalam keadaan sudah terurut.

Anda juga mengorbankan *formatnya*: kolom `uuid` di Postgres, serta setiap alat yang mengenali bentuk tersebut.

Jadi: gunakan cuid saat ID dibaca atau diketik oleh manusia, dan `generateUuidV7()` saat ID tersebut menjadi kunci.
