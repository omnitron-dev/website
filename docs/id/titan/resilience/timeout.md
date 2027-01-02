---
sidebar_position: 4
id: "id/titan/resilience/timeout"
slug: "/id/docs/titan/resilience/timeout"
title: "Batas waktu"
description: "Panggilan terbatas — setiap dependensi eksternal memerlukan tenggat waktu."
locale: "id"
canonicalId: "titan/resilience/timeout"
canonicalSha256: "ddee2a96557903d7"
---

# Batas waktu {#timeout}

Setiap panggilan ke dependensi eksternal harus memiliki batas waktu. Panggilan
tanpa batas waktu dapat menggantung selamanya, menahan slot permintaan, koneksi,
maupun thread pekerja.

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

`TimeoutOptions` adalah `{ timeout: number; errorMessage?: string }`
(lihat `utils/resilience.ts`; gunakan `createTimeoutError(operation, timeoutMs)` untuk
membuat error batas waktu yang sesuai secara manual). Saat batas waktu habis, `withTimeout` menolak (reject) dengan
`Error` yang memiliki `name` bernilai `'TimeoutError'` (periksa `e instanceof Error && isTimeoutError(e)`).
Timer tenggat waktu internalnya langsung dibersihkan segera setelah
promise input selesai (resolve) atau ditolak (reject), sehingga panggilan cepat tidak meninggalkan timer yang masih aktif.

Operasi yang mendasarinya **tidak** dibatalkan secara otomatis — lihat
"Pembatalan" di bawah.

## `@Timeout` — dekorator {#timeout--the-decorator}

`@omnitron-dev/titan/decorators` mengekspor interceptor metode `Timeout`
(default `ms: 5_000`, melempar kelas `TimeoutError` dari `@omnitron-dev/titan/decorators`
saat kedaluwarsa):

```typescript
import { Timeout } from '@omnitron-dev/titan/decorators';

@Timeout({ ms: 5_000 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

Membungkus isi metode dalam batas waktu. Seperti `withTimeout`, dekorator ini tidak
membatalkan operasi yang mendasarinya.

## Pembatalan {#cancellation}

Batas waktu yang tidak membatalkan operasi yang mendasarinya hanya
*mengabaikan* hasilnya — operasi tersebut terus berjalan dan menahan
sumber daya. Untuk pembatalan kooperatif, teruskan `AbortSignal`:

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

Untuk pustaka tanpa dukungan pembatalan, operasi berjalan hingga
selesai di latar belakang. Metode Anda tetap mengembalikan error batas waktu.

## Memilih batas waktu {#choosing-a-timeout}

Batas waktu harus lebih lama daripada latensi terburuk yang sah yang Anda
harapkan, ditambah margin:

| Operasi                                    | Rentang yang wajar |
| ------------------------------------------ | ------------------ |
| Pencarian cache                            | 100 ms             |
| RPC dalam klaster                          | 1–5 detik          |
| API HTTP eksternal                         | 5–30 detik         |
| Upstream yang berjalan lama                | 60 detik+          |

Terlalu singkat → batas waktu palsu pada jalur lambat yang sah.
Terlalu lama → kehabisan sumber daya ketika dependensi menggantung.

Ukur terlebih dahulu; pilih batas waktu pada p99.9 × 2.

## Batas waktu berantai {#cascading-timeouts}

Batas waktu pada sebuah rantai (layanan Anda → A → B → C) adalah nilai *minimum*
di sepanjang rantai tersebut. Jika C di bagian dalam memiliki batas waktu 30 detik dan layanan Anda
memiliki batas waktu 10 detik, pengguna melihat 10 detik dan Anda melihat C masih berjalan
di latar belakang.

Pola: teruskan tenggat waktu ke bawah. Buat batas waktu bagian dalam lebih pendek daripada
bagian luar, dengan sedikit margin.

## Mendeteksi batas waktu {#detecting-timeouts}

```typescript
import { isTimeoutError } from '@omnitron-dev/titan/utils';

catch (e) {
  // isTimeoutError expects an Error instance, not `unknown`
  if (e instanceof Error && isTimeoutError(e)) {
    // handle timeout specifically
  }
}
```

## Anti-pola {#anti-patterns}

- **Tidak ada batas waktu pada panggilan keluar.** Bug produksi yang paling umum
  dalam sistem terdistribusi.
- **Batas waktu yang sama di mana-mana.** Batas waktu 30 detik pada pencarian cache itu
  tidak masuk akal; batas waktu 5 detik pada unggahan panjang pasti bermasalah. Sesuaikan dengan
  operasinya.
- **Ada batas waktu tetapi tanpa pembatalan.** Framework mengembalikan respons;
  operasi tetap berjalan. Sumber daya menumpuk. Gunakan sinyal pembatalan (abort signal).
- **Menangkap `TimeoutError` lalu melanjutkan.** Operasi yang kehabisan batas waktu
  mungkin masih selesai di latar belakang. Menangkapnya dapat menghasilkan
  efek samping ganda ketika kedua jalur berjalan.

→ Kembali ke [Ikhtisar Ketahanan](./overview.md).
