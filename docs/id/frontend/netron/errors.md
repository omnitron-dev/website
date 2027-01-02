---
sidebar_position: 9
id: "id/frontend/netron/errors"
slug: "/id/docs/frontend/netron/errors"
title: "Penanganan Error"
description: "Error bertipe di seluruh jaringan, klasifikasi percobaan ulang, dan pola pemulihan."
locale: "id"
canonicalId: "frontend/netron/errors"
canonicalSha256: "7906363a7db07ca6"
---

# Penanganan Error {#error-handling}

Bentuk error jarak jauh berbeda antara `HttpClient` browser default dan transpor biner/peer:

- **`HttpClient` default** (`createClient({ transport: 'http' })`, `NetronReactClient({ transport: 'http' })`, HTTP `MultiBackendClient`) melempar `Error` biasa yang cocok dengan antarmuka `HttpRefusalError` (`{ status?, code?, details?, retryAfterMs? }`, diekspor **hanya sebagai tipe**, bukan kelas runtime) untuk penolakan dari server, dengan `code` bertipe string (string status HTTP seperti `'404'` atau `details.errorCode` bisnis). Timeout dan kegagalan fetch melempar `Error` biasa dengan `code: 'TIMEOUT'` atau `code: 'NETWORK_ERROR'`.
- **`WebSocketClient` biner** dan **`HttpRemotePeer` / `HttpConnection`** di level lebih rendah merekonstruksi instance `TitanError` (yang membawa `ErrorCode` numerik) dan memunculkan `NetworkError` / `TimeoutError`.

Lakukan percabangan berdasarkan status HTTP (`errorStatus(e)` dari `@omnitron-dev/netron-browser/middleware`) atau periksa `code`, alih-alih mengasumsikan `instanceof TitanError` pada klien HTTP.

## TitanError dan `errorStatus` {#titanerror}

`TitanError` dan `ErrorCode` berasal dari subpath `/errors`, bukan
root paket. Root mengekspor error tingkat transpor
(`NetronError`, `ConnectionError`, `TimeoutError`, …) yang digunakan oleh
`WebSocketClient` dan `HttpRemotePeer`, sedangkan `/errors` berisi
`TitanError`, `ErrorCode`, factory `Errors`, dan `toTitanError`.

Penggunaan `errorStatus(e)` bekerja secara identik pada `HttpClient`
(`HttpRefusalError`) maupun `WebSocketClient` / `HttpRemotePeer` (`TitanError`):

```typescript
import { ErrorCode } from '@omnitron-dev/netron-browser/errors';
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';
import type { HttpRefusalError } from '@omnitron-dev/netron-browser/client';

try {
  await users.findById('missing');
} catch (e) {
  const details = (e as HttpRefusalError)?.details as { errors?: unknown[] } | undefined;

  switch (errorStatus(e)) {
    case ErrorCode.NOT_FOUND:           return null;
    case ErrorCode.UNAUTHORIZED:        return reauth();
    case ErrorCode.FORBIDDEN:           return showAccessDenied();
    case ErrorCode.TOO_MANY_REQUESTS:   return scheduleRetry(e);
    case ErrorCode.VALIDATION_ERROR:    return showFieldErrors(details?.errors);
    case ErrorCode.SERVICE_UNAVAILABLE: return showOutage();
    case ErrorCode.REQUEST_TIMEOUT:     return showTimeout();
    default:                            throw e;
  }
}
```

Enum `ErrorCode` lengkap mencerminkan kode status HTTP — lihat
[Titan / Katalog Error](../../titan/modules/errors-catalog.mdx)
untuk referensi lengkapnya.

## Kontrak error HTTP {#http-error-contract}

Klien HTTP Node dan browser berbagi dekoder di `netron-protocol`
(`decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs`). Jalur peer,
koneksi, dan petunjuk per-permintaan mempertahankan kode numerik, string kode desimal,
dan kode simbolik bersama seperti `FORBIDDEN`. Simbol khusus aplikasi tetap
berada di `details.errorCode`; kategori numeriknya berasal dari status HTTP.
`TitanError.responseStatus` mencatat status transpor HTTP aktual secara terpisah
dari `httpStatus` yang dipetakan (nilai ini dihilangkan dari amplop wire RPC sehingga
kode batas laju di dalam payload HTTP 503 tidak dapat menyamar sebagai penolakan
429 pra-eksekusi). Pada respons HTTP `429` dan `503`, `decodeHttpError` mengurai
`Retry-After` melalui `parseRetryAfterMs` dan menggabungkan jendela waktu yang lebih panjang ke dalam
`details.retryAfter`; `retryDelayFloorMs(error)` menghitung batas bawah milidetik
gabungan (mengembalikan `Infinity` pada nilai yang tidak valid atau negatif sehingga pemanggil percobaan ulang tidak pernah
menjadwalkan timer langsung), dan `TitanError.getRetryStrategy()` menolak penundaan
di atas `2_147_483_647` ms. `HttpClient` juga mengekspor antarmuka TypeScript `HttpRefusalError` (dari
`@omnitron-dev/netron-browser` dan `/client`), yang merepresentasikan penolakan `Error`
biasa termasuk penolakan gateway HTTP `429`/`503` yang tidak berkorelasi
(`{ success: false, error }` tanpa `id`/`data`/`result`) dengan
`retryAfterMs` opsional sambil menolak secara ketat amplop RPC campuran dengan
`InvalidResponseError`.
Kode yang tidak valid akan kembali ke kategori kegagalan, tidak pernah menjadi `NaN` atau status sukses.
`X-Request-Id`, `X-Correlation-Id`, `X-Trace-Id`, dan `X-Span-Id` tetap tersedia pada
error untuk diagnostik, termasuk kegagalan autentikasi dan pembatasan laju.

Penolakan izin tetap bernilai 403; gangguan otoritas tetap bernilai 503. Perbedaan ini
menentukan pesan yang ditampilkan kepada operator sekaligus keputusan yang dapat diambil oleh agen.
Jangan mengulangi mutasi yang ditolak atau menafsirkan timeout sebagai bukti pembatalan.
Batas waktu permintaan mencakup pembacaan body, bukan hanya penerimaan header-nya;
satu permintaan yang kedaluwarsa tidak membatalkan permintaan lain pada koneksi yang sama.

## Error tingkat transpor {#transport-level-errors}

Error yang tidak berasal dari sistem `TitanError` milik server:

| Kelas | Kapan | Dapat dipulihkan? |
| ----- | ----- | :---------------: |
| `NetworkError` | Kegagalan DNS, koneksi ditolak, browser offline | ✓ (sering kali) |
| `TimeoutError` | Permintaan melebihi `timeout` | ⚠ (terkadang) |
| `ConnectionError` | Upgrade WS gagal; sertifikat HTTP tidak valid | ✗ |
| `TransportError` | Kegagalan umum lapisan transpor | ⚠ |

Semua kelas ini diekspor dari root paket bersama kelas
error Netron lainnya (`NetronError`, `ProtocolError`,
`ServiceError`, `MethodNotFoundError`, `InvalidArgumentsError`,
`SerializationError`).

> **Tidak** ada kelas `CircuitOpenError`. Ketika circuit breaker
> pada antarmuka HTTP fluent terbuka, ia melempar `TitanError`
> dengan `code: ErrorCode.SERVICE_UNAVAILABLE` (pesan
> `"Circuit breaker is open"`) — periksa kodenya, bukan kelasnya.

```typescript
import { NetworkError, TimeoutError } from '@omnitron-dev/netron-browser';
import { ErrorCode } from '@omnitron-dev/netron-browser/errors';
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

try {
  await users.findById(id);
} catch (e) {
  const code = (e as { code?: unknown })?.code;
  if (e instanceof NetworkError || code === 'NETWORK_ERROR') {
    return showOfflineBanner();
  }
  if (e instanceof TimeoutError || code === 'TIMEOUT') {
    return showSlowNetworkWarning();
  }
  // Circuit breaker open (fluent HTTP interface) or 503 outage:
  if (errorStatus(e) === ErrorCode.SERVICE_UNAVAILABLE) {
    return showServiceUnavailable();
  }
  throw e;
}
```

## Error pada `useQuery` / `useMutation` {#errors-in-usequery--usemutation}

Error ditempatkan pada `error`:

```tsx
const { data, error, isError } = users.getUser.useQuery([id]);

if (isError) {
  if (errorStatus(error) === ErrorCode.NOT_FOUND) {
    return <NotFoundCard />;
  }
  return <ErrorCard error={error} onRetry={() => refetch()} />;
}
```

Untuk mutasi:

```tsx
const invite = users.invite.useMutation({
  onError: (error) => {
    const fieldErrors = (error as HttpRefusalError)?.details?.errors as
      | Array<{ path: string; message: string }>
      | undefined;
    if (errorStatus(error) === ErrorCode.VALIDATION_ERROR && fieldErrors) {
      for (const fieldErr of fieldErrors) {
        form.setError(fieldErr.path, { type: 'server', message: fieldErr.message });
      }
    } else {
      toast.error('Could not send invite');
    }
  },
});
```

## Error validasi sisi server {#server-side-validation-errors}

Ketika layanan yang dibungkus dalam `ValidationMiddleware` menolak dengan `ValidationError`
(`422`), error tersebut membawa detail tingkat field di bawah `details.errors` (perhatikan bahwa
validasi input `@Contract` bawaan Netron tanpa `ValidationMiddleware`
mengembalikan `400 INVALID_ARGUMENT` dengan pesan minimal — lihat
[Titan / Validasi](../../titan/validation/overview.md)):

```typescript
{
  code: ErrorCode.VALIDATION_ERROR,
  message: 'Validation failed',
  details: {
    errors: [
      { path: 'email',    message: 'Invalid email format',  expected: 'email', received: 'foo' },
      { path: 'password', message: 'Must be ≥ 8 characters' },
    ],
  },
}
```

Petakan error tersebut ke field formulir:

```tsx
catch (e) {
  const fieldErrors = (e as HttpRefusalError)?.details?.errors as
    | Array<{ path: string; message: string }>
    | undefined;
  if (errorStatus(e) === ErrorCode.VALIDATION_ERROR && fieldErrors) {
    for (const err of fieldErrors) {
      form.setError(err.path as any, { type: 'server', message: err.message });
    }
    return;
  }
  form.setError('root', { message: 'Something went wrong' });
}
```

Error akan muncul di bawah `<Field>` yang sesuai persis seperti
error sisi klien — tanpa jalur UI khusus.

## Klasifikasi percobaan ulang {#retry-classification}

Mekanisme retry pada antarmuka HTTP fluent (`RetryOptions`, melalui
`.retry({ ... })`) menyertakan `shouldRetry` default yang mengklasifikasikan
kegagalan berdasarkan apakah permintaan terbukti tidak pernah mencapai
server vs. kegagalan *ambigu* di mana permintaan mungkin sudah
diproses. Kegagalan ambigu hanya dicoba ulang **jika Anda menandai
panggilan dengan `idempotent: true`**, sehingga mutasi tidak pernah
dieksekusi ulang secara diam-diam:

| Kegagalan | Dicoba ulang secara default? | Mengapa |
| --------- | :--------------------------: | ------- |
| Koneksi ditolak / DNS / tidak terjangkau | ✓ | Permintaan terbukti tidak pernah mencapai server |
| `429 TOO_MANY_REQUESTS` | hanya jika `idempotent` | Handler atau hook pasca-pemanggilan dapat mengembalikan `429` setelah melakukan commit penulisan; mematuhi `Retry-After` (`retryDelayFloorMs`) |
| Koneksi direset / timeout | hanya jika `idempotent` | Ambigu — mungkin sudah diproses |
| `5xx` (server) / `408` | hanya jika `idempotent` | Ambigu |
| `SERVICE_UNAVAILABLE` / `REQUEST_TIMEOUT` / `INTERNAL_ERROR` | hanya jika `idempotent` | Ambigu |
| `4xx` lainnya (`400`/`403`/`404`/`409`/`422`) | ✗ | Error klien deterministik — tidak akan berubah |
| `TypeError` / `ReferenceError` | ✗ | Bug pemrograman |
| `401 UNAUTHORIZED` | khusus | Middleware error autentikasi menyegarkan token dan memanggil ulang sekali (terpisah dari retry) |

`responseStatus` transpor (jika ada) diprioritaskan di atas kode error yang didekodekan
saat mengklasifikasikan percobaan ulang, dan setiap penundaan `Retry-After` yang melebihi `maxDelay`
atau `2_147_483_647` ms langsung ditolak alih-alih menunggu tanpa batas waktu.

`shouldRetry` kustom menggantikan gerbang tersebut sepenuhnya — Anda memegang kendali penuh atas
keputusannya (signature `(error, attempt) => boolean | Promise<boolean>`):

```typescript
const users = await peer.queryFluentInterface<UserService>('users@1.0.0');

await users
  .retry({
    attempts: 3,
    shouldRetry: (error, attempt) => {
      // Cap retries on timeout (it may have succeeded server-side):
      if (error instanceof TimeoutError && attempt >= 2) return false;
      // Retry network failures and 5xx:
      return error instanceof NetworkError ||
             (error instanceof TitanError && error.code >= 500);
    },
  })
  .findById(id);
```

## Integrasi circuit breaker {#circuit-breaker-integration}

Circuit breaker **bukanlah** middleware — ia berada di dalam
`RetryManager` (antarmuka HTTP fluent) yang dikonfigurasi dengan
`CircuitBreakerOptions`:

```typescript
import { RetryManager } from '@omnitron-dev/netron-browser';

const retryManager = new RetryManager({
  circuitBreaker: {
    threshold:    5,         // open after 5 failures…
    windowTime:   10_000,    // …within a 10s window
    cooldownTime: 30_000,    // try half-open after 30s
  },
});

peer.setRetryManager(retryManager);

const users = await peer.queryFluentInterface<UserService>('users@1.0.0');
await users.retry({ attempts: 3 }).findById(id);
```

Breaker diperiksa **sebelum `execute()` dimulai** (percobaan ulang yang sedang berjalan
memeriksa `circuitRevision` untuk mendeteksi apakah panggilan lain telah memicu
breaker): selama kondisinya terbuka, panggilan langsung gagal cepat —
`RetryManager` melempar `TitanError` dengan
`code: ErrorCode.SERVICE_UNAVAILABLE` (pesan `"Circuit breaker
is open"`) tanpa mencoba melakukan permintaan. Setelah `cooldownTime`,
breaker memasuki kondisi `half-open` dan menutup setelah
`successThreshold` percobaan probe berhasil secara berturut-turut (default `3`).
Tidak ada kelas `CircuitOpenError` — lakukan pencocokan berdasarkan kodenya.

## Pola UI untuk error {#error-ui-patterns}

### Error formulir inline (mutasi) {#inline-form-errors-mutations}

`FormAlert` menerima pesan sebagai **children** — tidak ada
prop `error`. Perbedaan ini lebih penting daripada yang terlihat: komponen
melakukan render dengan children kosong alih-alih melakukan unmount (sehingga
slot kondisional tidak menyebabkan pergeseran tata letak), dan mengumumkan
dirinya dengan `role="alert"`, `aria-live="assertive"`, serta
`aria-atomic="true"`. Oleh karena itu, meneruskan objek error ke prop yang
tidak ada akan menghasilkan alert yang diumumkan oleh pembaca layar
sebagai kosong — hening di tempat kegagalan seharusnya terdengar.

```tsx
<form>
  {form.formState.errors.root && (
    <FormAlert title="Couldn't sign in">
      {form.formState.errors.root.message}
    </FormAlert>
  )}
  <Field name="email" />
  <Field name="password" />
</form>
```

### Error tingkat halaman (kegagalan query) {#page-level-error-query-failure}

```tsx
if (errorStatus(error) === ErrorCode.NOT_FOUND) {
  return <EmptyContent
    title="Not found"
    description="The thing you're looking for doesn't exist."
    action={<Button onClick={() => navigate('/')}>Home</Button>}
  />;
}

if (error) {
  return <EmptyContent
    title="Something broke"
    description={error.message}
    action={<Button onClick={() => refetch()}>Try again</Button>}
  />;
}
```

### Toast (kegagalan latar belakang) {#toast-background-failure}

```tsx
const save = useMutation({
  onError: (error) => {
    toast.error(`Save failed: ${error instanceof Error ? error.message : 'unknown'}`);
  },
});
```

Gunakan toast untuk **peristiwa latar belakang** (penyimpanan otomatis gagal, webhook
error); kartu tingkat halaman untuk konten utama; dan alert inline
untuk pengiriman formulir.

## Error boundary {#error-boundaries}

Untuk error render sinkron (jarang terjadi dengan pengambilan data yang tepat):

```tsx
import Button from '@mui/material/Button';
import { EmptyContent, ErrorBoundary } from '@omnitron-dev/prism';

<ErrorBoundary
  fallback={({ error, resetErrorBoundary }) => (
    <EmptyContent
      title="Something broke"
      description={error.message}
      action={<Button onClick={resetErrorBoundary}>Reload section</Button>}
    />
  )}
  onError={(error, info) => recordRenderFailure(error, info)}
>
  <SuspectComponent />
</ErrorBoundary>
```

Boundary hanya menangkap error **saat render** — kegagalan asinkron
tetap melalui alur `error` standar `useQuery`.

## Penanganan error global {#global-error-handling}

`NetronClient` dan `HttpClient` tidak mengekspos listener `.on('error', ...)`
(dan `WebSocketClient` / `NetronReactClient` memancarkan `'error'` hanya untuk error
koneksi soket tanpa konteks RPC). Untuk mengamati kegagalan RPC secara global di seluruh
panggilan, daftarkan handler `MiddlewareStage.ERROR` (atau
`createAuthErrorMiddleware` untuk penanganan 401/403/429):

```typescript
import { MiddlewareStage, type MiddlewareFunction } from '@omnitron-dev/netron-browser';
import { ErrorCode } from '@omnitron-dev/netron-browser/errors';
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

const globalErrorObserver: MiddlewareFunction = async (ctx, next) => {
  if (errorStatus(ctx.error) === ErrorCode.UNAUTHORIZED) {
    auth.clearAuth();
    navigate('/sign-in');
  } else if (ctx.error) {
    reportToSentry(ctx.error, { service: ctx.service, method: ctx.method });
  }
  await next();
};

client.use(globalErrorObserver, { name: 'global-errors', priority: 150 }, MiddlewareStage.ERROR);
```

Gunakan secara hemat — sebagian besar error sebaiknya ditangani di titik pemanggilan
yang memiliki konteks lebih lengkap.

## Pelaporan ke Sentry {#reporting-to-sentry}

```typescript
import {
  type MiddlewareFunction,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser';

const sentryMiddleware: MiddlewareFunction = async (ctx, next) => {
  Sentry.withScope((scope) => {
    scope.setTag('rpc.service', ctx.service);
    scope.setTag('rpc.method',  ctx.method);
    scope.setContext('rpc',     { args: ctx.args });
    Sentry.captureException(ctx.error);   // populated in the error stage
  });
  await next();        // re-throw
};

// Register on the error stage:
client.use(sentryMiddleware, { name: 'sentry', priority: 200 }, MiddlewareStage.ERROR);
```

Saring gangguan yang tidak perlu — jangan laporkan `NOT_FOUND` atau `UNAUTHORIZED`,
keduanya bukan bug.

## Anti-pola {#anti-patterns}

- **Menangkap `Error` secara umum tanpa memeriksa status/kode.** Gunakan `errorStatus(e)` (atau periksa `e instanceof TitanError` pada transpor biner/peer dan `(e as HttpRefusalError).status` pada `HttpClient`) agar 401/403/404/422/503 dirutekan secara akurat.
- **Memetakan setiap error menjadi "Something went wrong".** Pengguna tidak mendapatkan
  informasi yang dapat ditindaklanjuti; periksa `code` dan rutekan sebagaimana mestinya.
- **Melakukan retry pada `4xx`.** Tidak akan membantu; hanya menghabiskan
  kesabaran pengguna.
- **Mencatat detail `TitanError` secara penuh di sisi klien.** Detail server
  bisa bersifat sensitif; catat `code` + `message` saja.
- **Melempar kelas error kustom tanpa mendaftarkannya.**
  Format wire hanya mempertahankan kelas yang dikenal oleh penerima;
  untuk error khusus aplikasi, turunkan dari `TitanError` dan pastikan kedua
  sisi mengimpor definisi yang sama.
- **Tidak ada UI error untuk `useQuery`.** Pengguna akan melihat spinner tanpa henti
  saat backend gagal; selalu tangani `isError`.

## Praktik terbaik {#best-practices}

- **Lakukan switch berdasarkan `code`, bukan `message`.** Pesan bersifat
  mudah dibaca manusia; kode bersifat stabil.
- **Tampilkan error tingkat field di samping field**; error tingkat
  formulir di atas formulir; error sementara/latar belakang dalam toast.
- **Pasang `sentryMiddleware` sekali** untuk pelaporan global; biarkan
  titik pemanggilan menangani UI.
- **Pasangkan retry dengan circuit breaker.** Konfigurasikan
  `RetryManager` dengan `circuitBreaker` agar percobaan ulang tidak memperparah
  beban kegagalan pada backend yang sedang bermasalah.
- **Tandai panggilan idempoten dengan `idempotent: true`.** Retry fluent
  default hanya mencoba ulang kegagalan ambigu (`429`, `5xx`, `408`,
  reset, timeout) untuk panggilan idempoten — mutasi tetap aman.
- **Patuhi `Retry-After`** pada `TOO_MANY_REQUESTS` — `RetryManager` fluent
  membacanya secara otomatis; lakukan secara manual jika Anda
  menulis loop retry sendiri.

## Lihat juga {#see-also}

- [Titan / Katalog Error](../../titan/modules/errors-catalog.mdx) — referensi error sisi server lengkap
- [Klien browser / Antarmuka HTTP fluent](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — retry & circuit breaking fluent
- [Middleware / Bukan middleware](./middleware.md#not-middleware) — mengapa retry/cache/circuit-breaking bukan merupakan middleware
- [Auth / Penanganan 401](./auth.md#auto-refresh-flow)
