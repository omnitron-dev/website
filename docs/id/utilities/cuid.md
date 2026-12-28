---
sidebar_position: 3
id: "id/utilities/cuid"
slug: "/id/docs/utilities/cuid"
title: "Generator ID cuid"
description: "ID unik aman-URL dan tahan benturan untuk sistem terdistribusi."
locale: "id"
canonicalId: "utilities/cuid"
canonicalSha256: "25cf93fce29bdeb8"
---

# @omnitron-dev/cuid {#omnitron-dev-cuid}

```bash
pnpm add @omnitron-dev/cuid
```

Generator pengenal unik yang cepat dan tahan benturan. Aman untuk URL,
buram (opaque), dan tidak terurut, cocok untuk sistem terdistribusi yang
memerlukan pembuatan ID tanpa koordinasi.

Terverifikasi terhadap `packages/cuid/src/`.

## API {#api}

```typescript
import { cuid, isCuid, createOptimizedCuid } from '@omnitron-dev/cuid';

const id = cuid();             // e.g. 'k3j7v0a8z4m1qp9x'
isCuid(id);                    // true

// Custom-length / pre-seeded factory:
const makeId = createOptimizedCuid({ length: 24 });
const longId = makeId();
```

- `cuid()` — membuat ID (default 16 karakter).
- `isCuid(id)` — pemeriksaan validitas cepat (karakter pertama `a-z`, sisanya `[a-z0-9]`, panjang 2–32).
- `createOptimizedCuid({ length?, fingerprint?, initialCount? })` — mengembalikan closure
  yang menghasilkan ID dengan panjang / fingerprint / seed penghitung khusus.

## Properti {#properties}

| Properti | Nilai |
| -------- | ----- |
| Panjang | 16 karakter (default; dapat dikonfigurasi melalui `createOptimizedCuid`) |
| Alfabet | `[a-z0-9]` (aman untuk URL, tidak peka huruf besar/kecil) |
| Berbasis waktu | Ya — `Date.now()` + penghitung per proses masuk ke hash, tetapi keluarannya adalah digest SHA3-512, **bukan** awalan waktu literal |
| Tahan benturan | Hash dari waktu + salt per panggilan + penghitung monotonik + fingerprint per proses |
| Dapat diprediksi | Tidak — keluaran hash bersalt |
| Kecepatan | ~3 juta ID/detik pada CPU modern |

## Format {#format}

```text
k    3j7v0a8z4m1qp9x
↑    ↑
↑    SHA3-512 digest of (time + salt + counter + fingerprint), base36, sliced
random first letter (a–z)
```

Karakter pertama adalah huruf acak `a–z`; sisanya adalah digest SHA3-512
base36 dari timestamp, salt per panggilan, penghitung monotonik, dan
fingerprint per proses. **Tidak** ada substring waktu/penghitung literal yang dapat
Anda urai kembali — ID sepenuhnya tidak terurut.

## Kapan menggunakan cuid {#when-to-use-cuid}

- **Primary key terdistribusi** — buat di sisi klien, kirim ke
  server, tanpa round-trip koordinasi.
- **ID yang terekspos ke publik** — cukup pendek untuk URL, cukup buram
  agar tidak membocorkan informasi urutan atau skala.
- **Pengenal buram tanpa koordinasi** — buat di mana saja
  tanpa alokator terpusat dan tanpa membocorkan jumlah baris atau
  urutan penyisipan.

## Kapan TIDAK menggunakan cuid {#when-not-to-use-cuid}

- **Keacakan kriptografis** — cuid tahan benturan tetapi
  tidak acak secara kriptografis. Untuk token sesi / kunci API
  gunakan `crypto.randomBytes`.
- **Kunci yang dapat diurutkan secara leksikal berdasarkan waktu** — keluarannya adalah hash bersalt,
  bukan awalan waktu yang dapat diurutkan. Mengurutkan berdasarkan cuid **tidak** memberikan
  urutan kronologis. Gunakan skema snowflake/ULID jika Anda membutuhkannya.
- **ID numerik** — cuid adalah string. Jika Anda memerlukan primary key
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

Klien membuat kunci, mencoba ulang saat terjadi kesalahan jaringan menggunakan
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

Sebagian besar repositori menjadikan cuid sebagai default kolom ID; Anda hampir tidak pernah
membuatnya secara manual untuk operasi insert.

## Performa {#performance}

| Skenario | Throughput |
| -------- | ---------- |
| CPU modern single-thread | ~3 juta ID/detik |
| Di dalam hot loop (tanpa I/O) | ~5 juta+ ID/detik |
| Lintas proses (penghitung per proses di-reset) | linear, tanpa kontensi |

Generator ini bersifat stateless dari sudut pandang pemanggil — tidak ada
kontensi lock di antara pemanggilan.

## Di mana cuid digunakan dalam stack {#where-its-used-in-the-stack}

- **`titan-database`** — default untuk primary key repositori.
- **Omnitron** — ID permintaan internal, ID proses, ID eksekusi.
- **`titan-pm`** — ID worker pool.
- **`titan-events`** — ID pesan.

## Lihat juga {#see-also}

- [common](./common.md) — utilitas terkait (predikat, promise, …)
- [titan-database](../titan/modules/database.mdx) — kasus penggunaan utama untuk cuid
- [`crypto.randomUUID`](https://nodejs.org/api/crypto.html#cryptorandomuuidoptions) —
  alternatif kriptografis ketika ketahanan benturan saja tidak cukup
