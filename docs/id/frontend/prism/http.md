---
id: "id/frontend/prism/http"
slug: "/id/docs/frontend/prism/http"
title: "Klien HTTP"
description: "Permintaan REST bertipe, pembatalan, interceptor, dan percobaan ulang eksplisit."
locale: "id"
canonicalId: "frontend/prism/http"
canonicalSha256: "428a0fce9842bb7c"
---

# Klien HTTP {#http-client}

`@omnitron-dev/prism/http` menyediakan `createHttpClient` dan instance bersama
`http` untuk API HTTP biasa. Ini terpisah dari klien RPC Netron. Gunakan
untuk endpoint REST dan unduhan; gunakan
[ikatan Netron Prism](./index.md#netron-integration--omnitron-devprismnetron)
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
`headers`, dan `config` asli. Tipe generik mendeskripsikan payload yang
diharapkan; tipe tersebut tidak memvalidasi JSON pada waktu proses. Validasi
payload yang tidak tepercaya pada batas aplikasi.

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

## Membatalkan pekerjaan saat pembersihan {#cancel-work-on-disposal}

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
dan `timeout`, beserta `config` permintaan. Kegagalan jaringan mungkin tidak
memiliki status HTTP. Persempit tipe nilai yang tertangkap sebelum membaca
properti tersebut.

## Interceptor dan percobaan ulang {#interceptors-and-retries}

`addRequestInterceptor`, `addResponseInterceptor`, dan `addErrorInterceptor`
mengembalikan fungsi penghapusan. Pasang interceptor jangka panjang sekali;
hapus interceptor sementara saat pemiliknya dibersihkan.

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

Konfigurasi percobaan ulang menerima `maxRetries`, `retryDelay`, dan
`retryCondition(error, attempt)`. Tetapkan kebijakan percobaan ulang secara
eksplisit untuk operasi tersebut: mengulang permintaan pembayaran atau pembuatan
data dapat menduplikasi efek samping. Kunci idempotensi dan dukungan server
diperlukan sebelum permintaan semacam itu aman untuk dicoba ulang.

Klien ini menyediakan mekanisme transport, bukan cache React. Gunakan
[hook kueri Netron](../netron/react.md) untuk state server Netron, atau biarkan
aplikasi pengonsumsi mengelola caching dan invalidasi untuk API REST.
