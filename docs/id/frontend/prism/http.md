---
id: "id/frontend/prism/http"
slug: "/id/docs/frontend/prism/http"
title: "Klien HTTP"
description: "Permintaan REST bertipe, pembatalan, interceptor, dan percobaan ulang eksplisit."
locale: "id"
canonicalId: "frontend/prism/http"
canonicalSha256: "3a435ec791ebd255"
---

# Klien HTTP {#http-client}

`@omnitron-dev/prism/http` menyediakan `createHttpClient` dan instans `http`
bersama untuk API HTTP biasa. Paket ini terpisah dari klien RPC Netron.
Gunakan paket ini untuk endpoint REST dan pengunduhan; gunakan
[binding Netron milik Prism](./index.md#netron-integration--omnitron-devprismnetron)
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
`headers` (dinormalisasi ke kunci huruf kecil), dan `config` asli. Tipe generik
tersebut mendeskripsikan payload yang diharapkan; tipe ini tidak memvalidasi JSON saat runtime. Validasi
payload yang tidak tepercaya pada batas aplikasi.

`data` permintaan selalu diserialisasi dengan `JSON.stringify` — `FormData`, `Blob`,
`URLSearchParams`, dan body string mentah tidak diteruskan secara verbatim (gunakan
`fetch` bawaan untuk unggahan multipart atau body permintaan biner). Pemeriksaan
`Content-Type: application/json` otomatis menguji `headers['content-type']` berhuruf kecil.
Ketika `responseType` bernilai `'json'`, body respons yang tidak dapat dibaca atau bukan JSON kini
akan ditolak dengan `HttpError` yang membawa status HTTP (tidak pernah mengembalikan
`data: null` secara diam-diam dan tidak pernah memutar ulang respons 2xx).

## Permukaan permintaan {#request-surface}

| Metode | Argumen |
| --- | --- |
| `get`, `delete`, `head`, `options` | URL dan konfigurasi permintaan opsional |
| `post`, `put`, `patch` | URL, body, dan konfigurasi permintaan opsional |
| `request` | `HttpRequestConfig` yang lengkap |
| `extend` | Membuat klien lain dengan konfigurasi yang digabungkan |
| `getConfig` | Membaca konfigurasi klien saat ini |

`createHttpClient` menerima `baseUrl`, `headers`, `timeout` (default `30_000` ms),
`retry`, `withCredentials` (default `false`, memetakan ke `credentials: 'same-origin'`),
serta `requestInterceptors`, `responseInterceptors`, dan `errorInterceptors` awal.
Konfigurasi per permintaan (`HttpRequestConfig`) menambahkan `params` untuk parameter kueri,
`headers`, `responseType` (`json`, `text`, `blob`, atau `arraybuffer`),
`rawResponse` (melewati penguraian respons), dan `tags` (metadata pemanggil). Konfigurasikan
kebijakan CORS dan CSRF server setiap kali `withCredentials: true` melintasi suatu
origin. `extend()` mengambil snapshot interceptor induk saat ini dan menggabungkan secara dangkal (shallow-merge)
`headers` (metode ini tidak menggabungkan secara mendalam opsi `retry` bersarang).

## Membatalkan pekerjaan saat disposal {#cancel-work-on-disposal}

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

`HttpError` adalah antarmuka TypeScript, bukan kelas runtime (persempit nilai yang tertangkap
dengan `err instanceof Error && err.name === 'HttpError'`), yang mengekspos
bidang opsional `status`, `statusText`, `data`, `headers`, `cancelled`, dan `timeout`,
ditambah `config` permintaan. Baik `signal` maupun `timeout` tetap aktif
saat membaca body respons dan selama jeda backoff percobaan ulang. Kegagalan jaringan mungkin tidak memiliki status HTTP.
Persempit nilai yang tertangkap sebelum membaca properti tersebut.

## Interceptor dan percobaan ulang {#interceptors-and-retries}

`addRequestInterceptor`, `addResponseInterceptor`, dan `addErrorInterceptor`
mengembalikan fungsi penghapusan. Pasang interceptor jangka panjang sekali saja; hapus
interceptor sementara ketika pemiliknya di-dispose. Interceptor permintaan dijalankan ulang pada setiap
upaya percobaan ulang; interceptor error hanya berjalan setelah semua percobaan ulang habis dan
selalu melempar ulang error (interceptor ini tidak dapat menggantikan dengan respons pemulihan).

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

Konfigurasi percobaan ulang menerima `maxRetries` (default `0`), `retryDelay`
(default backoff eksponensial `Math.min(1000 * 2 ** attempt, 30_000)` ms), dan
`retryCondition(error, attempt)`. Ketika percobaan ulang diaktifkan,
`retryCondition` default **hanya mencoba ulang metode HTTP yang aman (`GET`, `HEAD`, `OPTIONS`)**
pada error jaringan, `5xx`, dan `429` (tidak pernah mencoba ulang permintaan yang dibatalkan atau kehabisan waktu,
kegagalan penguraian body 2xx, atau kegagalan interceptor respons). Operasi tulis
(`POST`, `PUT`, `PATCH`, `DELETE`) memerlukan `retryCondition` eksplisit dari pemanggil
dan dukungan idempotensi sisi server sebelum pemutaran ulang aman dilakukan.
`timeout` permintaan default adalah `30_000` ms.

Klien ini menyediakan mekanisme transport, bukan cache React. Gunakan
[hook kueri Netron](../netron/react.md) untuk state server Netron, atau biarkan
aplikasi yang mengonsumsinya mengelola caching dan invalidasi untuk API REST.
