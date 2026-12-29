---
sidebar_position: 4
id: "id/titan/resilience/timeout"
slug: "/id/docs/titan/resilience/timeout"
title: "Batas Waktu"
description: "Panggilan yang terukur — setiap dependensi eksternal memerlukan tenggat waktu."
locale: "id"
canonicalId: "titan/resilience/timeout"
canonicalSha256: "e4ed363ab17f2ab5"
---

# Batas Waktu {#timeout}

Setiap panggilan ke dependensi eksternal harus memiliki batas waktu. Panggilan
tanpa batas waktu dapat menggantung selamanya, menahan slot permintaan, koneksi,
dan worker thread.

## `withTimeout()` — fungsi {#withtimeout--the-function}

```typescript
import { withTimeout } from '@omnitron-dev/titan/utils';

// withTimeout takes a Promise (already-invoked), and either a number
// of milliseconds or a { timeout, errorMessage } object.
const result = await withTimeout(fetch(url), 5_000);

// With a custom message:
const result2 = await withTimeout(
  fetch(url),
  { timeout: 5_000, errorMessage: 'upstream fetch timed out' },
);
```

`TimeoutOptions` berbentuk `{ timeout: number; errorMessage?: string }`
(lihat `utils/resilience.ts`). Saat batas waktu habis, `withTimeout` melakukan
reject dengan `Error` yang memiliki `name` bernilai `'TimeoutError'` (gunakan
`isTimeoutError(e)` untuk memeriksanya). Timer batas waktu internalnya langsung
dibersihkan segera setelah promise input melakukan resolve atau reject, sehingga
panggilan yang cepat tidak meninggalkan timer aktif yang tertunda.

Operasi di baliknya **tidak** dibatalkan secara otomatis — lihat
bagian "Pembatalan" di bawah.

## `@Timeout` — dekorator {#timeout--the-decorator}

`@omnitron-dev/titan/decorators` mengekspor interceptor metode `Timeout`:

```typescript
import { Timeout } from '@omnitron-dev/titan/decorators';

@Timeout({ ms: 5_000 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

Membungkus isi metode dalam batas waktu. Seperti `withTimeout`, tidak
membatalkan operasi di baliknya.

## Pembatalan {#cancellation}

Batas waktu yang tidak membatalkan operasi di baliknya hanya
*mengabaikan* hasilnya — operasi tersebut tetap berjalan dan terus menahan
sumber daya. Untuk pembatalan secara kooperatif, kirimkan `AbortSignal`:

```typescript
async function fetchWithDeadline(url: string, signal: AbortSignal) {
  return fetch(url, { signal });
}

const controller = new AbortController();
setTimeout(() => controller.abort(), 5_000);

try {
  await fetchWithDeadline(url, controller.signal);
} catch (e) {
  if (e.name === 'AbortError') {
    // cleanly aborted
  }
}
```

Untuk pustaka yang tidak mendukung abort, operasi akan tetap berjalan
hingga selesai di latar belakang. Metode Anda tetap mengembalikan error
batas waktu.

## Memilih batas waktu {#choosing-a-timeout}

Batas waktu harus lebih lama daripada latensi terburuk yang masih wajar
Anda harapkan, ditambah margin:

| Operasi                    | Rentang yang wajar |
| -------------------------- | ------------------ |
| Pencarian cache            | 100 ms             |
| RPC dalam kluster          | 1–5 detik          |
| API HTTP eksternal         | 5–30 detik         |
| Upstream berdurasi panjang | 60 detik+          |

Terlalu singkat → timeout palsu pada jalur lambat yang sebenarnya wajar.
Terlalu lama → kehabisan sumber daya saat dependensi mengalami hang.

Lakukan pengukuran terlebih dahulu; pilih batas waktu pada p99.9 × 2.

## Batas waktu berjenjang {#cascading-timeouts}

Batas waktu pada sebuah rantai panggilan (layanan Anda → A → B → C) adalah nilai
*minimum* di sepanjang rantai tersebut. Jika C di bagian dalam memiliki batas waktu
30 detik dan layanan Anda memiliki batas waktu 10 detik, pengguna akan melihat
10 detik sementara C masih terus berjalan di latar belakang.

Polanya: teruskan tenggat waktu ke hilir. Buat batas waktu di bagian dalam
lebih singkat daripada di bagian luar, dengan selisih margin tertentu.

## Mendeteksi batas waktu {#detecting-timeouts}

```typescript
import { isTimeoutError } from '@omnitron-dev/titan/utils';

catch (e) {
  if (isTimeoutError(e)) {
    // handle timeout specifically
  }
}
```

## Anti-pola {#anti-patterns}

- **Tidak ada batas waktu pada panggilan keluar.** Bug produksi yang paling
  umum dalam sistem terdistribusi.
- **Batas waktu yang sama di semua tempat.** Batas waktu 30 detik untuk pencarian
  cache tidak ada gunanya; batas waktu 5 detik untuk unggahan berukuran besar akan
  gagal. Sesuaikan dengan jenis operasinya.
- **Ada batas waktu tetapi tanpa pembatalan.** Framework langsung kembali;
  operasi tetap berjalan. Sumber daya terus menumpuk. Gunakan abort
  signal.
- **Menangkap `TimeoutError` lalu melanjutkan.** Operasi yang melewati batas
  waktu mungkin masih selesai di latar belakang. Menangkap error ini dapat
  menimbulkan efek samping ganda ketika kedua jalur berjalan.

→ Kembali ke [Ikhtisar Ketahanan](./overview.md).
