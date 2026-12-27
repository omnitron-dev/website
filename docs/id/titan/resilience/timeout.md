---
sidebar_position: 4
id: "id/titan/resilience/timeout"
slug: "/id/docs/titan/resilience/timeout"
title: "Batas Waktu (Timeout)"
description: "Panggilan terbatas — setiap dependensi eksternal memerlukan tenggat waktu."
locale: "id"
canonicalId: "titan/resilience/timeout"
canonicalSha256: "d797467ef22d7695"
---

# Batas Waktu {#timeout}

Setiap panggilan ke dependensi eksternal harus memiliki batas waktu (*timeout*). Panggilan tanpa batas waktu dapat menggantung selamanya, menahan slot permintaan, koneksi, dan *worker thread*.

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

`TimeoutOptions` adalah `{ timeout: number; errorMessage?: string }` (lihat `utils/resilience.ts`). Saat melewati batas waktu, `withTimeout` melakukan *reject* dengan `Error` yang `name`-nya adalah `'TimeoutError'` (gunakan `isTimeoutError(e)` untuk memeriksa).

Operasi yang mendasarinya **tidak** dibatalkan secara otomatis — lihat bagian "Pembatalan" di bawah.

## `@Timeout` — dekorator {#timeout--the-decorator}

`@omnitron-dev/titan/decorators` mengekspor *interceptor* metode `Timeout`:

```typescript
import { Timeout } from '@omnitron-dev/titan/decorators';

@Timeout({ ms: 5_000 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

Membungkus isi metode dalam sebuah batas waktu. Seperti `withTimeout`, dekorator ini tidak membatalkan operasi yang mendasarinya.

## Pembatalan {#cancellation}

Batas waktu yang tidak membatalkan operasi yang mendasarinya hanya *mengabaikan* hasilnya — operasi tersebut tetap berjalan dan menahan sumber daya. Untuk pembatalan kooperatif, teruskan `AbortSignal`:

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

Untuk pustaka tanpa dukungan pembatalan (*abort*), operasi akan berjalan hingga selesai di latar belakang. Metode Anda tetap mengembalikan galat batas waktu.

## Memilih batas waktu {#choosing-a-timeout}

Batas waktu harus lebih lama daripada latensi wajar terburuk yang Anda perkirakan, ditambah margin:

| Operasi                                    | Rentang wajar     |
| ------------------------------------------ | ----------------- |
| Pencarian cache                            | 100 ms            |
| RPC dalam klaster                          | 1–5 detik         |
| API HTTP eksternal                         | 5–30 detik        |
| Upstream yang berjalan lama                | 60 detik+         |

Terlalu singkat → batas waktu palsu pada jalur lambat yang sah.
Terlalu lama → kehabisan sumber daya ketika dependensi menggantung.

Ukur terlebih dahulu; pilih batas waktu pada p99.9 × 2.

## Batas waktu berjenjang {#cascading-timeouts}

Batas waktu pada suatu rantai panggilan (layanan Anda → A → B → C) adalah nilai *minimum* di sepanjang rantai tersebut. Jika C di bagian dalam memiliki batas waktu 30 detik dan layanan Anda memiliki batas waktu 10 detik, pengguna melihat 10 detik dan Anda mendapati C masih berjalan di latar belakang.

Polanya: teruskan tenggat waktu ke bawah. Buat batas waktu di bagian dalam lebih pendek daripada di bagian luar, dengan margin tertentu.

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

- **Tidak ada batas waktu pada panggilan keluar.** Bug produksi paling umum dalam sistem terdistribusi.
- **Batas waktu yang sama di mana-mana.** Batas waktu 30 detik pada pencarian cache tidak masuk akal; batas waktu 5 detik pada unggahan panjang akan bermasalah. Sesuaikan dengan operasinya.
- **Ada batas waktu tetapi tanpa pembatalan.** Kerangka kerja mengembalikan respons; operasi tetap berjalan. Sumber daya menumpuk. Gunakan sinyal pembatalan (*abort signal*).
- **Menangkap `TimeoutError` dan melanjutkan.** Operasi yang melewati batas waktu mungkin masih selesai di latar belakang. Menangkapnya dapat menghasilkan efek samping ganda ketika kedua jalur berjalan.

→ Kembali ke [Ringkasan Ketahanan](./overview.md).
