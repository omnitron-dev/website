---
sidebar_position: 3
id: "id/utilities/cuid"
slug: "/id/docs/utilities/cuid"
title: "Utilitas cuid"
description: "ID unik yang aman untuk URL dan tahan terhadap kolisi untuk sistem terdistribusi."
locale: "id"
canonicalId: "utilities/cuid"
canonicalSha256: "22b98ec642620ff1"
---

# @omnitron-dev/cuid {#omnitron-dev-cuid}

```bash
pnpm add @omnitron-dev/cuid
```

Generator pengidentifikasi unik yang cepat dan tahan terhadap kolisi. Aman untuk URL,
dapat diurutkan secara monotonik, dan cocok untuk sistem terdistribusi yang memerlukan
pembuatan ID tanpa koordinasi.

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

- `cuid()` — menghasilkan sebuah ID (default 16 karakter).
- `isCuid(id)` — pemeriksaan validitas yang ringan (karakter pertama `a-z`, sisanya `[a-z0-9]`, panjang 2–32).
- `createOptimizedCuid({ length?, fingerprint?, initialCount? })` — mengembalikan closure
  yang menghasilkan ID dengan panjang / fingerprint / seed counter kustom.

## Properti {#properties}

| Properti | Nilai |
| -------- | ----- |
| Panjang | 16 karakter (default; dapat dikonfigurasi melalui `createOptimizedCuid`) |
| Alfabet | `[a-z0-9]` (aman untuk URL, tidak peka huruf besar/kecil) |
| Berbasis waktu | Ya — `Date.now()` + counter per proses menjadi masukan hash, tetapi keluarannya adalah digest SHA3-512, **bukan** prefiks waktu literal |
| Tahan kolisi | Hash dari waktu + salt per panggilan + counter monotonik + fingerprint per proses |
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
dalam basis 36 dari stempel waktu, salt per panggilan, counter monotonik, dan
fingerprint per proses. **Tidak ada** substring waktu/counter literal yang dapat Anda
urai kembali — kemampuan pengurutan bersifat perkiraan, bukan leksikal.

## Kapan menggunakan cuid {#when-to-use-cuid}

- **Primary key terdistribusi** — buat di sisi klien, kirim ke
  server, tanpa perlu bolak-balik koordinasi.
- **ID yang terekspos ke publik** — cukup singkat untuk URL, cukup buram
  sehingga tidak membocorkan informasi urutan atau skala.
- **Pengidentifikasi buram tanpa koordinasi** — buat di mana saja
  tanpa pengalokasi terpusat serta tanpa membocorkan jumlah baris atau
  urutan penyisipan.

## Kapan TIDAK menggunakan cuid {#when-not-to-use-cuid}

- **Keacakan kriptografis** — cuid tahan terhadap kolisi, tetapi
  tidak acak secara kriptografis. Untuk token sesi / kunci API,
  gunakan `crypto.randomBytes`.
- **Kunci yang dapat diurutkan menurut waktu secara leksikal** — keluarannya adalah hash dengan salt,
  bukan prefiks waktu yang dapat diurutkan. Mengurutkan berdasarkan cuid **tidak** memberikan
  urutan kronologis. Gunakan skema snowflake/ULID jika Anda membutuhkannya.
- **ID numerik** — cuid berupa string. Jika Anda memerlukan primary key
  bertipe integer, gunakan skema bergaya snowflake.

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

### Kunci idempotensi {#idempotency-keys}

```typescript
async function chargeOnce(amount: number) {
  const idempotencyKey = cuid();
  return paymentProvider.charge({ amount, idempotencyKey });
}
```

Klien menghasilkan sebuah kunci, mencoba ulang saat terjadi kesalahan jaringan menggunakan
kunci yang sama — server melakukan deduplikasi.

### Nilai default database {#database-default}

```typescript
// titan-database / Kysera repository
class UsersTable {
  id:        Generated<string>;   // defaults via cuid()
  email:     string;
  createdAt: Generated<Date>;
}
```

Sebagian besar repositori menjadikan cuid sebagai default untuk kolom ID; Anda hampir tidak pernah
membuatnya secara manual saat melakukan operasi insert.

## Performa {#performance}

| Skenario | Throughput |
| -------- | ---------- |
| CPU modern single-thread | ~3 juta ID/detik |
| Di dalam hot loop (tanpa I/O) | ~5 juta+ ID/detik |
| Lintas proses (counter per proses direset) | linear, tanpa kontensi |

Generator bersifat stateless dari sudut pandang pemanggil — tidak ada
kontensi kunci antarpanggilan.

## Di mana digunakan dalam stack {#where-its-used-in-the-stack}

- **`titan-database`** — default untuk primary key repositori.
- **Omnitron** — ID permintaan internal, ID proses, ID eksekusi.
- **`titan-pm`** — ID worker pool.
- **`titan-events`** — ID pesan.

## Lihat juga {#see-also}

- [common](./common.md) — utilitas terkait (predikat, promise, …)
- [titan-database](../titan/modules/database.mdx) — kasus penggunaan utama untuk cuid
- [`crypto.randomUUID`](https://nodejs.org/api/crypto.html#cryptorandomuuidoptions) —
  alternatif kriptografis ketika ketahanan terhadap kolisi saja tidak cukup
