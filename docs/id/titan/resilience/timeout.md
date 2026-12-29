---
sidebar_position: 4
id: "id/titan/resilience/timeout"
slug: "/id/docs/titan/resilience/timeout"
title: "Batas Waktu"
description: "Panggilan terbatas — setiap dependensi eksternal membutuhkan tenggat waktu."
locale: "id"
canonicalId: "titan/resilience/timeout"
canonicalSha256: "b858bcb9484c719a"
---

# Batas Waktu {#timeout}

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
(lihat `utils/resilience.ts`; gunakan `createTimeoutError(message)` untuk membuat
error batas waktu yang sesuai secara manual). Saat batas waktu habis, `withTimeout` melakukan reject dengan
`Error` yang memiliki `name` bernilai `'TimeoutError'` (periksa `e instanceof Error && isTimeoutError(e)`).
Timer tenggat waktu internalnya segera dibersihkan begitu
promise input selesai (resolve atau reject), sehingga panggilan yang cepat tidak meninggalkan timer tertunda
yang tetap aktif.

Operasi yang mendasarinya **tidak** dibatalkan secara otomatis — lihat
"Pembatalan" di bawah ini.

## `@Timeout` — dekorator {#timeout--the-decorator}

`@omnitron-dev/titan/decorators` mengekspor pencegat metode `Timeout`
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
*mengabaikan* hasilnya — operasi tetap berjalan sambil menahan
sumber daya. Untuk pembatalan kooperatif, teruskan sebuah `AbortSignal`:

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

Untuk pustaka tanpa dukungan pembatalan, operasi tetap berjalan hingga
selesai di latar belakang. Metode Anda tetap mengembalikan error batas waktu.

## Memilih batas waktu {#choosing-a-timeout}

Batas waktu harus lebih lama daripada latensi wajar terburuk yang Anda
perkirakan, ditambah margin:

| Operasi                                    | Rentang yang wajar |
| ------------------------------------------ | ------------------ |
| Pencarian cache                            | 100 ms             |
| RPC dalam klaster                          | 1–5 dtk            |
| API HTTP eksternal                         | 5–30 dtk           |
| Upstream berdurasi panjang                 | 60 dtk+            |

Terlalu singkat → batas waktu palsu pada jalur lambat yang sah.
Terlalu lama → kehabisan sumber daya ketika dependensi menggantung.

Ukur terlebih dahulu; pilih batas waktu pada p99.9 × 2.

## Batas waktu berantai {#cascading-timeouts}

Batas waktu pada sebuah rantai (layanan Anda → A → B → C) adalah nilai *minimum*
di sepanjang rantai tersebut. Jika C di bagian dalam memiliki batas waktu 30 detik dan layanan Anda
memiliki batas waktu 10 detik, pengguna melihat 10 detik sementara Anda melihat C masih berjalan
di latar belakang.

Polanya: teruskan tenggat waktu ke bawah. Buat batas waktu bagian dalam lebih singkat daripada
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
  pada sistem terdistribusi.
- **Batas waktu yang sama di mana-mana.** Batas waktu 30 detik pada pencarian cache tidak
  masuk akal; batas waktu 5 detik pada unggahan panjang akan gagal. Sesuaikan dengan
  operasinya.
- **Ada batas waktu tetapi tanpa pembatalan.** Framework langsung mengembalikan respons;
  operasi tetap berjalan. Sumber daya menumpuk. Gunakan abort
  signal.
- **Menangkap `TimeoutError` lalu melanjutkan.** Operasi yang kehabisan waktu
  masih dapat selesai di latar belakang. Menangkapnya dapat menimbulkan
  efek samping ganda ketika kedua jalur berjalan.

→ Kembali ke [Ikhtisar Ketahanan](./overview.md).
