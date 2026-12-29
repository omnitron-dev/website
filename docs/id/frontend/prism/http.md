---
id: "id/frontend/prism/http"
slug: "/id/docs/frontend/prism/http"
title: "Klien HTTP"
description: "Permintaan REST bertipe, pembatalan, interceptor, dan percobaan ulang eksplisit."
locale: "id"
canonicalId: "frontend/prism/http"
canonicalSha256: "3623bf3da928200c"
---

# Klien HTTP {#http-client}

`@omnitron-dev/prism/http` menyediakan `createHttpClient` dan instans `http`
bersama untuk API HTTP biasa. Modul ini terpisah dari klien RPC Netron.
Gunakan untuk endpoint REST dan unduhan; gunakan
[binding Netron Prism](./index.md#netron-integration--omnitron-devprismnetron)
untuk layanan RPC bernama.

## Membuat permintaan {#make-a-request}

```typescript
import { createHttpClient } from '@omnitron-dev/prism/http';

const api = createHttpClient({
  baseUrl: '/api',
  timeout: 10_000,
  retry: { maxRetries: 0 },
});

interface Profile { id: string; displayName: string }
const response = await api.get<Profile>('/profile');
console.log(response.data.displayName, response.status);
```

Hasilnya adalah `HttpResponse<T>` dengan `data`, `status`, `statusText`,
`headers` (dinormalisasi ke kunci huruf kecil), dan `config` asli. Generik
tersebut mendeskripsikan payload yang diharapkan; ia tidak memvalidasi JSON saat
runtime. Validasi payload yang tidak tepercaya pada batas aplikasi.

Permintaan `data` selalu diserialisasi dengan `JSON.stringify` — `FormData`,
`Blob`, `URLSearchParams`, dan isi string mentah tidak diteruskan secara
verbatim (gunakan `fetch` bawaan untuk unggahan multipart atau isi permintaan
biner). Pemeriksaan otomatis `Content-Type: application/json` menguji
`headers['content-type']` dalam huruf kecil. Saat `responseType` bernilai
`'json'`, isi respons non-JSON akan diselesaikan secara diam-diam dengan
`data: null` alih-alih melempar error.

## Antarmuka permintaan {#request-surface}

| Metode | Argumen |
| --- | --- |
| `get`, `delete`, `head`, `options` | URL dan konfigurasi permintaan opsional |
| `post`, `put`, `patch` | URL, isi permintaan, dan konfigurasi permintaan opsional |
| `request` | `HttpRequestConfig` yang lengkap |
| `extend` | Membuat klien lain dengan konfigurasi yang digabungkan |
| `getConfig` | Membaca konfigurasi klien saat ini |

`createHttpClient` menerima `baseUrl`, `headers`, `timeout` (default `30_000` ms),
`retry`, `withCredentials` (default `false`, dipetakan ke `credentials: 'same-origin'`),
serta `requestInterceptors`, `responseInterceptors`, dan `errorInterceptors` awal.
Konfigurasi per permintaan (`HttpRequestConfig`) menambahkan `params` untuk parameter
kueri, `headers`, `responseType` (`json`, `text`, `blob`, atau `arraybuffer`),
`rawResponse` (melewati penguraian respons), dan `tags` (metadata pemanggil).
Konfigurasikan kebijakan CORS dan CSRF server setiap kali `withCredentials: true`
melintasi origin. `extend()` mengambil snapshot interceptor induk saat ini dan
melakukan shallow-merge pada `headers` (tidak melakukan deep-merge pada opsi
`retry` bersarang).

## Batalkan pekerjaan saat pelepasan {#cancel-work-on-disposal}

```typescript
const controller = new AbortController();
const pending = api.get('/reports', { signal: controller.signal });
// On navigation or component cleanup:
controller.abort();
try {
  await pending;
} catch (error) {
  // Distinguish cancellation from an actionable request failure.
}
```

`HttpError` adalah antarmuka TypeScript, bukan kelas runtime (persempit nilai
yang tertangkap dengan `err instanceof Error && err.name === 'HttpError'`), yang
mengekspos bidang opsional `status`, `statusText`, `data`, `headers`,
`cancelled`, dan `timeout`, serta `config` permintaan. Kegagalan jaringan
mungkin tidak memiliki status HTTP. Persempit tipe nilai yang tertangkap
sebelum membaca properti tersebut.

## Interceptor dan percobaan ulang {#interceptors-and-retries}

`addRequestInterceptor`, `addResponseInterceptor`, dan `addErrorInterceptor`
mengembalikan fungsi penghapus. Pasang interceptor berumur panjang sekali saja;
hapus interceptor sementara saat pemiliknya dilepas. Interceptor permintaan
berjalan ulang pada setiap percobaan ulang; interceptor error hanya berjalan
setelah seluruh percobaan ulang habis dan selalu melempar ulang error (tidak
dapat menggantikannya dengan respons pemulihan).

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

Konfigurasi percobaan ulang menerima `maxRetries` (default `0`), `retryDelay`
(backoff eksponensial default `Math.min(1000 * 2 ** attempt, 30_000)` ms), dan
`retryCondition(error, attempt)` (secara default mencoba ulang error jaringan,
`5xx`, dan `429`, sementara tidak pernah mencoba ulang permintaan yang
dibatalkan atau melewati batas waktu). Batas waktu (`timeout`) permintaan
default adalah `30_000` ms. Tetapkan kebijakan percobaan ulang secara eksplisit
untuk operasi terkait: memutar ulang permintaan pembayaran atau pembuatan data
dapat menduplikasi efek samping. Kunci idempotensi dan dukungan server
diperlukan sebelum permintaan semacam itu aman untuk dicoba ulang.

Klien ini menyediakan mekanisme transport, bukan cache React. Gunakan
[hook kueri Netron](../netron/react.md) untuk state server Netron, atau
biarkan aplikasi pengonsumsi mengelola caching dan invalidasi untuk API REST.
