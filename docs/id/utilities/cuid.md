---
sidebar_position: 3
id: "id/utilities/cuid"
slug: "/id/docs/utilities/cuid"
title: "Generator ID cuid"
description: "ID unik tahan tabrakan dan aman untuk URL bagi sistem terdistribusi."
locale: "id"
canonicalId: "utilities/cuid"
canonicalSha256: "0e7fd10cf9773a35"
---

# @omnitron-dev/cuid {#omnitron-dev-cuid}

```bash
pnpm add @omnitron-dev/cuid
```

Generator pengenal unik yang cepat dan tahan tabrakan. Aman untuk URL,
bersifat buram (opaque), dan tidak terurut, cocok untuk sistem terdistribusi yang
membutuhkan pembuatan ID tanpa koordinasi.

Diverifikasi terhadap `packages/cuid/src/`.

## API {#api}

```typescript
import { cuid, isCuid, createOptimizedCuid } from '@omnitron-dev/cuid';

const id = cuid();             // e.g. 'k3j7v0a8z4m1qp9x'
isCuid(id);                    // true

// Custom-length / pre-seeded factory:
const makeId = createOptimizedCuid({ length: 24 });
const longId = makeId();
```

- `cuid()` — buat sebuah ID (default 16 karakter).
- `isCuid(id)` — pemeriksaan validitas yang ringan (karakter pertama `a-z`, sisanya `[a-z0-9]`, panjang 2–32).
- `createOptimizedCuid({ length?, fingerprint?, initialCount? })` — mengembalikan sebuah closure
  yang menghasilkan ID dengan panjang / fingerprint / seed penghitung kustom. Jaga agar `length`
  berada di rentang `2..32` jika ID yang dihasilkan akan divalidasi dengan `isCuid()` (nilai
  di atas `32` melebihi panjang maksimum `isCuid()`).

## Properti {#properties}

| Properti | Nilai |
| -------- | ----- |
| Panjang | 16 karakter (default; dapat dikonfigurasi melalui `createOptimizedCuid`) |
| Alfabet | `[a-z0-9]` (aman untuk URL, tidak peka huruf besar/kecil) |
| Berbasis seed waktu | Ya — `Date.now()` + penghitung per proses menjadi masukan hash, tetapi keluarannya adalah digest SHA3-512, **bukan** prefiks waktu literal |
| Tahan tabrakan | Hash dari waktu + salt per panggilan + penghitung monotonik + fingerprint per proses |
| Dapat diprediksi | Tidak — keluaran hash dengan salt |
| Kecepatan | ~3 juta ID/detik pada CPU modern |

## Format {#format}

```text
k    3j7v0a8z4m1qp9x
↑    ↑
↑    SHA3-512 digest of (time + salt + counter + fingerprint), base36, sliced
random first letter (a–z)
```

Karakter pertama adalah huruf acak `a–z`; sisanya merupakan digest SHA3-512
dalam base36 dari timestamp, salt per panggilan, penghitung monotonik, dan
fingerprint per proses. **Tidak** ada substring waktu/penghitung literal yang dapat
Anda urai kembali — ID sama sekali tidak terurut.

## Kapan menggunakan cuid {#when-to-use-cuid}

- **Primary key terdistribusi** — hasilkan di klien, kirim ke
  server, tanpa bolak-balik koordinasi.
- **ID yang terbuka untuk publik** — cukup pendek untuk URL, cukup buram
  sehingga tidak membocorkan informasi urutan atau skala.
- **Pengenal buram tanpa koordinasi** — hasilkan di mana saja
  tanpa alokator terpusat dan tanpa membocorkan jumlah baris atau
  urutan penyisipan.

## Kapan TIDAK menggunakan cuid {#when-not-to-use-cuid}

- **Keacakan kriptografis** — cuid tahan tabrakan tetapi
  tidak acak secara kriptografis. Untuk token sesi / kunci API,
  gunakan `crypto.randomBytes`.
- **Kunci yang dapat diurutkan berdasarkan waktu secara leksikal** — keluarannya adalah hash dengan salt,
  bukan prefiks waktu yang dapat diurutkan. Mengurutkan berdasarkan cuid **tidak** menghasilkan
  urutan kronologis. Gunakan skema snowflake/ULID jika Anda membutuhkannya.
- **ID numerik** — cuid adalah string. Jika Anda membutuhkan primary key
  integer, gunakan skema bergaya snowflake.

## Contoh {#examples}

### Membuat ID untuk entitas {#generate-ids-for-entities}

```typescript
import { cuid } from '@omnitron-dev/cuid';

interface User {
  id:    string;
  email: string;
  // ...
}

const user: User = {
  id:    cuid(),
  email: 'a@b.c',
};
```

### ID Permintaan {#request-ids}

```typescript
const requestId = cuid();
logger.info({ requestId }, 'incoming request');
```

### Kunci Idempotensi {#idempotency-keys}

```typescript
async function chargeOnce(amount: number) {
  const idempotencyKey = cuid();
  return paymentProvider.charge({ amount, idempotencyKey });
}
```

Klien menghasilkan sebuah kunci, lalu mencoba ulang saat terjadi galat jaringan
menggunakan kunci yang sama — server melakukan deduplikasi.

### Default basis data {#database-default}

```typescript
// titan-database / Kysera repository
class UsersTable {
  id:        Generated<string>;   // defaults via cuid()
  email:     string;
  createdAt: Generated<Date>;
}
```

Sebagian besar repositori menggunakan cuid sebagai default kolom ID; Anda hampir tidak pernah
perlu membuatnya secara manual untuk operasi insert.

## Performa {#performance}

| Skenario | Throughput |
| -------- | ---------- |
| CPU modern thread tunggal | ~3 juta ID/detik |
| Di dalam hot loop (tanpa I/O) | ~5 juta+ ID/detik |
| Lintas proses (reset penghitung per proses) | linear, tanpa kontensi |

Generator ini bersifat stateless dari sudut pandang pemanggil — tidak ada
kontensi kunci (lock contention) antar-panggilan.

## Di mana digunakan dalam stack {#where-its-used-in-the-stack}

- **`@omnitron-dev/netron-browser`** — korelasi sisi klien dan pengenal
  permintaan (konsumen internal paket pada `v0.4.48`).
- **Kode aplikasi** — ID yang aman untuk URL dan mudah dibagikan manusia (lebih pendek daripada
  UUID 36 karakter). Paket Titan/Omnitron sisi server menggunakan `generateUuidV7()` dari
  `@omnitron-dev/titan/utils` atau UUID `node:crypto` untuk baris yang disimpan dan
  ID internal alih-alih bergantung pada `@omnitron-dev/cuid`.

## Lihat juga {#see-also}

- [common](./common.md) — utilitas pendamping (predikat, promise, …)
- [titan-database](../titan/modules/database.mdx) — kasus penggunaan utama untuk cuid
- [`crypto.randomUUID`](https://nodejs.org/api/crypto.html#cryptorandomuuidoptions) —
  alternatif kriptografis ketika ketahanan tabrakan saja tidak cukup
