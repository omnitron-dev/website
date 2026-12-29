---
sidebar_position: 3
id: "id/utilities/cuid"
slug: "/id/docs/utilities/cuid"
title: "Utilitas cuid"
description: "ID unik tahan tabrakan yang aman untuk URL bagi sistem terdistribusi."
locale: "id"
canonicalId: "utilities/cuid"
canonicalSha256: "1486b7ec5b2b02b3"
---

# @omnitron-dev/cuid {#omnitron-dev-cuid}

```bash
pnpm add @omnitron-dev/cuid
```

Generator pengenal unik yang cepat dan tahan tabrakan. Aman untuk URL,
buram (opaque), dan tidak berurutan, sehingga cocok untuk sistem terdistribusi yang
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

- `cuid()` — menghasilkan ID (default 16 karakter).
- `isCuid(id)` — pemeriksaan validitas ringan (karakter pertama `a-z`, sisanya `[a-z0-9]`, panjang 2–32).
- `createOptimizedCuid({ length?, fingerprint?, initialCount? })` — mengembalikan closure
  yang menghasilkan ID dengan panjang / sidik jari / seed penghitung kustom. Jaga `length`
  tetap dalam rentang `2..32` jika ID yang dihasilkan akan divalidasi dengan `isCuid()` (nilai
  di atas `32` melebihi panjang maksimum `isCuid()`).

## Properti {#properties}

| Properti | Nilai |
| -------- | ----- |
| Panjang | 16 karakter (default; dapat dikonfigurasi melalui `createOptimizedCuid`) |
| Alfabet | `[a-z0-9]` (aman untuk URL, tidak peka huruf besar/kecil) |
| Berbasis waktu | Ya — `Date.now()` + penghitung per proses masuk ke hash, tetapi output-nya adalah digest SHA3-512, **bukan** prefiks waktu literal |
| Tahan tabrakan | Hash dari waktu + salt per pemanggilan + penghitung monotonik + sidik jari per proses |
| Dapat diprediksi | Tidak — output hash dengan salt |
| Kecepatan | ~3 juta ID/detik pada CPU modern |

## Format {#format}

```text
k    3j7v0a8z4m1qp9x
↑    ↑
↑    SHA3-512 digest of (time + salt + counter + fingerprint), base36, sliced
random first letter (a–z)
```

Karakter pertamanya adalah huruf acak `a–z`; sisanya merupakan digest SHA3-512
dalam basis36 dari stempel waktu, salt per pemanggilan, penghitung monotonik, dan
sidik jari per proses. **Tidak ada** substring waktu/penghitung literal yang dapat Anda
urai kembali — ID sepenuhnya tidak berurutan.

## Kapan menggunakan cuid {#when-to-use-cuid}

- **Primary key terdistribusi** — buat di sisi klien, kirim ke
  server, tanpa round-trip koordinasi.
- **ID yang diekspos ke publik** — cukup ringkas untuk URL, cukup buram
  sehingga tidak membocorkan informasi urutan maupun skala.
- **Pengenal buram tanpa koordinasi** — buat di mana saja
  tanpa pengalokasi terpusat serta tanpa membocorkan jumlah baris maupun
  urutan penyisipan.

## Kapan TIDAK menggunakan cuid {#when-not-to-use-cuid}

- **Keacakan kriptografis** — cuid tahan terhadap tabrakan tetapi
  tidak acak secara kriptografis. Untuk token sesi / kunci API,
  gunakan `crypto.randomBytes`.
- **Kunci yang dapat diurutkan berdasarkan waktu secara leksikal** — output-nya adalah hash dengan salt,
  bukan prefiks waktu yang dapat diurutkan. Mengurutkan berdasarkan cuid **tidak** menghasilkan
  urutan kronologis. Gunakan skema snowflake/ULID jika Anda membutuhkannya.
- **ID numerik** — cuid adalah string. Jika Anda membutuhkan primary key
  berupa bilangan bulat, gunakan skema bergaya snowflake.

## Contoh {#examples}

### Menghasilkan ID untuk entitas {#generate-ids-for-entities}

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

### Kunci idempotensi {#idempotency-keys}

```typescript
async function chargeOnce(amount: number) {
  const idempotencyKey = cuid();
  return paymentProvider.charge({ amount, idempotencyKey });
}
```

Klien membuat sebuah kunci, lalu mencoba ulang saat terjadi galat jaringan menggunakan
kunci yang sama — server melakukan deduplikasi.

### Default basis data {#database-default}

```typescript
// titan-database / Kysera repository
class UsersTable {
  id:        Generated<string>;   // defaults via cuid()
  email:     string;
  createdAt: Generated<Date>;
}
```

Sebagian besar repositori mengatur kolom ID secara default ke cuid; Anda hampir tidak pernah
perlu membuatnya secara manual untuk operasi penyisipan.

## Performa {#performance}

| Skenario | Throughput |
| -------- | ---------- |
| Satu thread CPU modern | ~3 juta ID/detik |
| Dalam hot loop (tanpa I/O) | ~5 juta+ ID/detik |
| Lintas proses (penghitung per proses direset) | linear, tanpa kontensi |

Generator ini bersifat stateless dari sudut pandang pemanggil — tidak ada
kontensi kunci antar pemanggilan.

## Penggunaan di dalam stack {#where-its-used-in-the-stack}

- **`titan-database`** — default untuk primary key repositori.
- **Omnitron** — ID permintaan internal, ID proses, ID eksekusi (run ID).
- **`titan-pm`** — ID worker pool.
- **`titan-events`** — ID pesan.

## Lihat juga {#see-also}

- [common](./common.md) — utilitas saudara (predikat, promise, …)
- [titan-database](../titan/modules/database.mdx) — kasus penggunaan utama untuk cuid
- [`crypto.randomUUID`](https://nodejs.org/api/crypto.html#cryptorandomuuidoptions) —
  alternatif kriptografis ketika ketahanan terhadap tabrakan saja belum cukup
