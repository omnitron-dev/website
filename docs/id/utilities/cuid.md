---
sidebar_position: 3
id: "id/utilities/cuid"
slug: "/id/docs/utilities/cuid"
title: "Generator ID Unik cuid"
description: "ID unik yang aman untuk URL dan tahan terhadap kolisi untuk sistem terdistribusi."
locale: "id"
canonicalId: "utilities/cuid"
canonicalSha256: "7a3d8289f3574e9e"
---

# @omnitron-dev/cuid {#omnitron-dev-cuid}

```bash
pnpm add @omnitron-dev/cuid
```

Generator pengenal unik yang cepat dan tahan terhadap kolisi. Aman untuk URL,
buram (opaque), dan tidak terurut, cocok untuk sistem terdistribusi yang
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

- `cuid()` — membuat sebuah ID (default 16 karakter).
- `isCuid(id)` — pemeriksaan validitas yang ringan (karakter pertama `a-z`, sisanya `[a-z0-9]`, panjang 2–32).
- `createOptimizedCuid({ length?, fingerprint?, initialCount? })` — mengembalikan sebuah closure
  yang menghasilkan ID dengan panjang / fingerprint / seed penghitung khusus. Pertahankan `length`
  dalam rentang `2..32` jika ID yang dihasilkan akan divalidasi dengan `isCuid()` (nilai
  di atas `32` melebihi panjang maksimum `isCuid()`).

## Properti {#properties}

| Properti | Nilai |
| -------- | ----- |
| Panjang | 16 karakter (default; dapat dikonfigurasi melalui `createOptimizedCuid`) |
| Alfabet | `[a-z0-9]` (aman untuk URL, tidak peka huruf besar/kecil) |
| Berbasis waktu | Ya — `Date.now()` + penghitung per-proses menjadi masukan hash, tetapi keluarannya adalah digest SHA3-512, **bukan** awalan waktu literal |
| Tahan kolisi | Hash dari waktu + salt per-panggilan + penghitung monotonik + fingerprint per-proses |
| Dapat diprediksi | Tidak — keluaran hash yang diberi salt |
| Kecepatan | ~3 juta ID/detik pada CPU modern |

## Format {#format}

```text
k    3j7v0a8z4m1qp9x
↑    ↑
↑    SHA3-512 digest of (time + salt + counter + fingerprint), base36, sliced
random first letter (a–z)
```

Karakter pertama adalah huruf acak `a–z`; sisanya adalah digest SHA3-512
dalam basis 36 dari timestamp, salt per-panggilan, penghitung monotonik, dan
fingerprint per-proses. **Tidak ada** substring waktu/penghitung literal yang dapat Anda
urai kembali — ID sepenuhnya tidak terurut.

## Kapan menggunakan cuid {#when-to-use-cuid}

- **Primary key terdistribusi** — buat di sisi klien, kirim ke
  server, tanpa perjalanan bolak-balik koordinasi.
- **ID yang terbuka untuk publik** — cukup singkat untuk URL, cukup buram
  agar tidak membocorkan informasi urutan atau skala.
- **Pengenal yang buram dan bebas koordinasi** — buat di mana saja
  tanpa pengalokasi terpusat dan tanpa membocorkan jumlah baris atau
  urutan penyisipan.

## Kapan TIDAK menggunakan cuid {#when-not-to-use-cuid}

- **Keacakan kriptografis** — cuid tahan terhadap kolisi tetapi
  tidak acak secara kriptografis. Untuk token sesi / kunci API
  gunakan `crypto.randomBytes`.
- **Kunci yang dapat diurutkan secara leksikal berdasarkan waktu** — keluarannya adalah hash dengan salt,
  bukan awalan waktu yang dapat diurutkan. Mengurutkan berdasarkan cuid **tidak** menghasilkan
  urutan kronologis. Gunakan skema snowflake/ULID jika Anda membutuhkannya.
- **ID numerik** — cuid adalah sebuah string. Jika Anda membutuhkan primary key
  bilangan bulat, gunakan skema bergaya snowflake.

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

### ID permintaan {#request-ids}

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

Klien membuat sebuah kunci, lalu mencoba ulang saat terjadi kesalahan jaringan menggunakan
kunci yang sama — server melakukan deduplikasi.

### Default basis data {#database-default}

```typescript
// Application-generated URL-safe string primary key (not built into titan-database)
await db.insertInto('share_links').values({
  id:    cuid(),
  email: 'ada@example.com',
}).execute();
```

`@omnitron-dev/titan-database` tidak bergantung pada `@omnitron-dev/cuid` — helper
ID basis data bawaannya adalah `UUID_V7_DEFAULT` PostgreSQL (`uuid_v7()`)
yang dipasangkan dengan `generateUuidV7()` dari `@omnitron-dev/titan/utils`. Hasilkan
nilai `cuid()` secara eksplisit dalam kode aplikasi saat Anda menginginkan pengenal
string yang singkat dan aman untuk URL.

## Performa {#performance}

| Skenario | Throughput |
| -------- | ---------- |
| CPU modern single-thread | ~3 juta ID/detik |
| Di dalam hot loop (tanpa I/O) | ~5 juta+ ID/detik |
| Lintas proses (penghitung per-proses diatur ulang) | linear, tanpa kontensi |

Generator ini bersifat stateless dari sudut pandang pemanggil — tidak ada
kontensi kunci (lock contention) antar panggilan.

## Di mana ini digunakan dalam stack {#where-its-used-in-the-stack}

- **`@omnitron-dev/netron-browser`** — pengenal korelasi dan permintaan
  di sisi klien (konsumen internal paket ini pada `v0.4.51`).
- **Kode aplikasi** — ID yang aman untuk URL dan mudah dibagikan manusia (lebih pendek dari
  UUID 36 karakter). Paket Titan/Omnitron di sisi server menggunakan `generateUuidV7()` dari
  `@omnitron-dev/titan/utils` atau UUID `node:crypto` untuk baris yang disimpan dan
  ID internal alih-alih bergantung pada `@omnitron-dev/cuid`.

## Lihat juga {#see-also}

- [common](./common.md) — utilitas pendamping (predikat, promise, …)
- [titan-database](../titan/modules/database.mdx) — primary key basis data (menggunakan `UUID_V7_DEFAULT` / `generateUuidV7()`)
- [`crypto.randomUUID`](https://nodejs.org/api/crypto.html#cryptorandomuuidoptions) —
  alternatif kriptografis ketika ketahanan terhadap kolisi tidak cukup
