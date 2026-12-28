---
id: "id/frontend/prism/http"
slug: "/id/docs/frontend/prism/http"
title: "Klien HTTP"
description: "Permintaan REST bertipe, pembatalan, interceptor, dan percobaan ulang eksplisit."
locale: "id"
canonicalId: "frontend/prism/http"
canonicalSha256: "249a24d7607e2dd4"
---

# Klien HTTP {#http-client}

`@omnitron-dev/prism/http` menyediakan `createHttpClient` dan instance `http`
bersama untuk API HTTP biasa. Modul ini terpisah dari klien RPC Netron.
Gunakan untuk endpoint REST dan unduhan; gunakan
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
`headers`, dan `config` asli. Generik tersebut mendeskripsikan payload
yang diharapkan; ia tidak memvalidasi JSON saat runtime. Validasi payload
yang tidak tepercaya di batas aplikasi.

## Permukaan permintaan {#request-surface}

| Metode | Argumen |
| --- | --- |
| `get`, `delete`, `head`, `options` | URL dan konfigurasi permintaan opsional |
| `post`, `put`, `patch` | URL, body, dan konfigurasi permintaan opsional |
| `request` | `HttpRequestConfig` lengkap |
| `extend` | Membuat klien lain dengan konfigurasi yang digabungkan |
| `getConfig` | Membaca konfigurasi klien saat ini |

Gunakan `params` untuk parameter kueri, `headers` untuk header per permintaan,
dan `responseType` untuk `json`, `text`, `blob`, atau `arraybuffer`.
`withCredentials` mengontrol kredensial cookie; konfigurasikan juga kebijakan
CORS dan CSRF server saat kredensial melintasi origin.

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

`HttpError` mengekspos field opsional `status`, `data`, `headers`, `cancelled`,
dan `timeout`, ditambah `config` permintaan. Kegagalan jaringan mungkin tidak
memiliki status HTTP. Persempit tipe (narrow) nilai yang tertangkap sebelum
membaca properti-properti tersebut.

## Interceptor dan percobaan ulang {#interceptors-and-retries}

`addRequestInterceptor`, `addResponseInterceptor`, dan `addErrorInterceptor`
mengembalikan fungsi penghapusan. Pasang interceptor berumur panjang sekali saja;
hapus interceptor sementara saat pemiliknya di-dispose.

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

Konfigurasi percobaan ulang menerima `maxRetries` (default `0`), `retryDelay`
(default backoff eksponensial `Math.min(1000 * 2 ** attempt, 30_000)` ms),
dan `retryCondition(error, attempt)` (default mencoba ulang error jaringan,
`5xx`, dan `429`, sementara tidak pernah mencoba ulang permintaan yang
dibatalkan atau mengalami timeout). `timeout` permintaan default adalah
`30_000` ms. Tetapkan kebijakan percobaan ulang secara eksplisit untuk
operasi terkait: memutar ulang permintaan pembayaran atau pembuatan dapat
menduplikasi efek samping. Kunci idempotensi dan dukungan server diperlukan
sebelum permintaan semacam itu aman untuk dicoba ulang.

Klien ini menyediakan mekanisme transport, bukan cache React. Gunakan
[hook kueri Netron](../netron/react.md) untuk state server Netron, atau biarkan
aplikasi pengguna yang mengelola caching dan invalidasi untuk API REST.
