---
sidebar_position: 9
id: "id/frontend/netron/errors"
slug: "/id/docs/frontend/netron/errors"
title: "Penanganan error"
description: "Error bertipe lintas jaringan, klasifikasi percobaan ulang, dan pola pemulihan."
locale: "id"
canonicalId: "frontend/netron/errors"
canonicalSha256: "7b51dcb9d11dec28"
---

# Penanganan error {#error-handling}

Bentuk error jarak jauh berbeda antara `HttpClient` browser bawaan dan transport biner/peer:

- **`HttpClient` bawaan** (`createClient({ transport: 'http' })`, `NetronReactClient({ transport: 'http' })`, HTTP `MultiBackendClient`) melemparkan `Error` biasa yang cocok dengan antarmuka `HttpRefusalError` (`{ status?, code?, details?, retryAfterMs? }`, diekspor sebagai **tipe saja**, bukan kelas runtime) untuk penolakan server, dengan `code` berupa string (string status HTTP seperti `'404'` atau `details.errorCode` bisnis). Timeout dan kegagalan fetch melemparkan `Error` biasa dengan `code: 'TIMEOUT'` atau `code: 'NETWORK_ERROR'`.
- **`WebSocketClient` biner** serta **`HttpRemotePeer` / `HttpConnection`** tingkat lebih rendah merekonstruksi instance `TitanError` (membawa `ErrorCode` numerik) dan memunculkan `NetworkError` / `TimeoutError`.

Lakukan percabangan berdasarkan status HTTP (`errorStatus(e)` dari `@omnitron-dev/netron-browser/middleware`) atau periksa `code`, alih-alih mengasumsikan `instanceof TitanError` pada klien HTTP.

## TitanError dan `errorStatus` {#titanerror}

`TitanError` dan `ErrorCode` berasal dari subpath `/errors`, bukan
root paket. Root mengekspor error tingkat transport
(`NetronError`, `ConnectionError`, `TimeoutError`, …) yang digunakan oleh
`WebSocketClient` dan `HttpRemotePeer`, sedangkan `/errors` membawa
`TitanError`, `ErrorCode`, factory `Errors`, dan `toTitanError`.

Menggunakan `errorStatus(e)` bekerja secara identik baik pada `HttpClient`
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
[Titan / Katalog error](../../titan/modules/errors-catalog.mdx)
untuk referensi lengkap.

## Kontrak error HTTP {#http-error-contract}

Klien HTTP Node dan browser berbagi dekoder di `netron-protocol`
(`decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs`). Jalur peer,
koneksi, dan petunjuk per permintaan mempertahankan kode numerik, string kode desimal,
dan kode simbolis bersama seperti `FORBIDDEN`. Simbol khusus aplikasi tetap berada
di `details.errorCode`; kategori numeriknya berasal dari status HTTP.
`TitanError.responseStatus` mencatat status transport HTTP aktual secara terpisah
dari `httpStatus` yang dipetakan (atribut ini dihilangkan dari amplop RPC wire sehingga
kode batas laju di dalam payload HTTP 503 tidak dapat menyamar sebagai penolakan 429
pra-eksekusi). Pada respons HTTP `429` dan `503`, `decodeHttpError` mengurai
`Retry-After` melalui `parseRetryAfterMs` dan menggabungkan jendela waktu yang lebih panjang ke dalam
`details.retryAfter`; `retryDelayFloorMs(error)` menghitung batas bawah milidetik gabungan
(mengembalikan `Infinity` pada nilai yang tidak valid atau negatif agar pemanggil retry tidak pernah
menjadwalkan timer langsung), dan `TitanError.getRetryStrategy()` menolak penundaan
di atas `2_147_483_647` ms. `HttpClient` juga mengekspor antarmuka TypeScript `HttpRefusalError` (dari
`@omnitron-dev/netron-browser` dan `/client`), yang merepresentasikan penolakan `Error` biasa
termasuk penolakan gateway HTTP `429`/`503` yang tidak berkorelasi
(`{ success: false, error }` tanpa `id`/`data`/`result`) dengan `retryAfterMs` opsional
sambil menolak secara ketat amplop RPC campuran dengan
`InvalidResponseError`.
Kode yang formatnya salah akan jatuh kembali ke kategori kegagalan, tidak pernah `NaN` atau status sukses.
`X-Request-Id`, `X-Correlation-Id`, `X-Trace-Id`, dan `X-Span-Id` tetap tersedia pada
error untuk diagnostik, termasuk kegagalan autentikasi dan pembatasan laju.

Penolakan izin tetap 403; gangguan otoritas tetap 503. Pembedaan ini
mengendalikan baik pesan yang ditampilkan kepada operator maupun keputusan yang dapat diambil oleh agen.
Jangan mengulang mutasi yang ditolak atau menafsirkan timeout sebagai bukti pembatalan.
Batas waktu permintaan mencakup pembacaan body, bukan hanya penerimaan header-nya;
satu permintaan yang kedaluwarsa tidak membatalkan permintaan lain pada koneksi yang sama.

## Error tingkat transport {#transport-level-errors}

Error yang tidak berasal dari sistem `TitanError` milik server:

| Kelas | Kapan | Dapat dipulihkan? |
| ----- | ----- | :---------------: |
| `NetworkError` | Kegagalan DNS, koneksi ditolak, browser offline | ✓ (sering kali) |
| `TimeoutError` | Permintaan melampaui `timeout` | ⚠ (terkadang) |
| `ConnectionError` | Upgrade WS gagal; sertifikat HTTP tidak valid | ✗ |
| `TransportError` | Kegagalan lapisan transport umum | ⚠ |

Ini diekspor dari root paket bersama kelas
error Netron lainnya (`NetronError`, `ProtocolError`,
`ServiceError`, `MethodNotFoundError`, `InvalidArgumentsError`,
`SerializationError`).

> **Tidak ada** kelas `CircuitOpenError`. Ketika circuit breaker
> antarmuka HTTP fluent terbuka, ia melemparkan `TitanError`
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

## Error di `useQuery` / `useMutation` {#errors-in-usequery--usemutation}

Error masuk ke `error`:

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
(`422`), error membawa detail tingkat bidang di bawah `details.errors` (perhatikan bahwa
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

Petakan ini ke bidang formulir:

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

Error muncul di bawah `<Field>` yang sesuai persis seperti
error sisi klien — tanpa jalur UI khusus.

## Klasifikasi percobaan ulang {#retry-classification}

Retry antarmuka HTTP fluent (`RetryOptions`, melalui
`.retry({ ... })`) menyertakan `shouldRetry` bawaan yang mengklasifikasikan
kegagalan berdasarkan apakah permintaan terbukti tidak pernah mencapai
server vs. kegagalan *ambigu* di mana permintaan mungkin telah
diproses. Kegagalan ambigu diulang **hanya jika Anda menandai
panggilan dengan `idempotent: true`**, sehingga mutasi tidak pernah
dieksekusi ulang secara diam-diam:

| Kegagalan | Diulang secara bawaan? | Mengapa |
| --------- | :--------------------: | ------- |
| Koneksi ditolak / DNS / tidak terjangkau | ✓ | Permintaan terbukti tidak pernah mencapai server |
| `429 TOO_MANY_REQUESTS` | hanya jika `idempotent` | Handler atau hook pasca-pemanggilan dapat mengembalikan `429` setelah melakukan commit penulisan; mematuhi `Retry-After` (`retryDelayFloorMs`) |
| Koneksi direset / timeout | hanya jika `idempotent` | Ambigu — mungkin sudah diproses |
| `5xx` (server) / `408` | hanya jika `idempotent` | Ambigu |
| `SERVICE_UNAVAILABLE` / `REQUEST_TIMEOUT` / `INTERNAL_ERROR` | hanya jika `idempotent` | Ambigu |
| `4xx` lainnya (`400`/`403`/`404`/`409`/`422`) | ✗ | Error klien deterministik — tidak akan berubah |
| `TypeError` / `ReferenceError` | ✗ | Bug pemrograman |
| `401 UNAUTHORIZED` | khusus | Middleware auth-error menyegarkan token dan memanggil ulang sekali (terpisah dari retry) |

`responseStatus` transport (jika ada) didahulukan daripada kode error yang didekodekan
saat mengklasifikasikan retry, dan setiap penundaan `Retry-After` yang melebihi `maxDelay`
atau `2_147_483_647` ms langsung ditolak alih-alih menunggu tanpa batas.

`shouldRetry` kustom menimpa gerbang tersebut sepenuhnya — Anda memegang kendali
keputusan (signature `(error, attempt) => boolean | Promise<boolean>`):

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
  .api.findById(id);
```

## Integrasi circuit breaker {#circuit-breaker-integration}

Circuit breaker **bukanlah** sebuah middleware — ia berada pada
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
await users.retry({ attempts: 3 }).api.findById(id);
```

Breaker diperiksa **sebelum setiap percobaan**: selama breaker terbuka,
panggilan gagal cepat — `RetryManager` melemparkan `TitanError` dengan
`code: ErrorCode.SERVICE_UNAVAILABLE` (pesan `"Circuit breaker
is open"`) tanpa mencoba mengirim permintaan. Setelah `cooldownTime`,
satu probe dijalankan; keberhasilan akan menutup breaker. Tidak ada
kelas `CircuitOpenError` — lakukan pencocokan berdasarkan kodenya.

## Pola UI error {#error-ui-patterns}

### Error formulir sebaris (mutasi) {#inline-form-errors-mutations}

`FormAlert` menerima pesan sebagai **children** — tidak ada
prop `error`. Pembedaan ini lebih penting daripada kelihatannya: komponen
dirender dengan children kosong alih-alih melakukan unmount (sehingga
slot kondisional tidak menyebabkan pergeseran tata letak), dan ia mengumumkan
dirinya dengan `role="alert"`, `aria-live="assertive"`, dan
`aria-atomic="true"`. Oleh karena itu, meneruskan objek error ke prop yang
tidak ada akan menghasilkan peringatan yang diumumkan oleh pembaca layar
sebagai kosong — keheningan di tempat yang seharusnya menampilkan kegagalan.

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

### Error tingkat halaman (kegagalan kueri) {#page-level-error-query-failure}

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

Toast untuk **peristiwa latar belakang** (penyimpanan otomatis gagal, webhook
mengalami error); kartu tingkat halaman untuk konten utama; peringatan sebaris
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

Boundary hanya menangkap error **waktu render** — kegagalan asinkron
mengalir melalui alur `error` standar `useQuery`.

## Penanganan error global {#global-error-handling}

`NetronClient` dan `HttpClient` tidak mengekspos listener `.on('error', ...)`
(dan `WebSocketClient` / `NetronReactClient` memancarkan `'error'` hanya untuk error koneksi
soket tanpa konteks RPC). Untuk mengamati kegagalan RPC secara global di seluruh
semua panggilan, daftarkan handler `MiddlewareStage.ERROR` (atau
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

Gunakan secara hemat — sebagian besar error sebaiknya ditangani di tempat pemanggilan
di mana konteksnya lebih kaya.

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

- **Menangkap `Error` secara umum tanpa memeriksa status/kode.** Gunakan `errorStatus(e)` (atau periksa `e instanceof TitanError` pada transport biner/peer dan `(e as HttpRefusalError).status` pada `HttpClient`) agar 401/403/404/422/503 dirutekan secara akurat.
- **Memetakan setiap error ke "Something went wrong".** Pengguna tidak
  mendapatkan informasi yang dapat ditindaklanjuti; periksa `code` dan rutekan sebagaimana mestinya.
- **Melakukan retry pada `4xx`.** Tidak akan membantu; hanya menghabiskan
  kesabaran pengguna.
- **Mencatat detail `TitanError` lengkap di sisi klien.** Detail
  server mungkin bersifat sensitif; catat `code` + `message`.
- **Melemparkan kelas error kustom tanpa mendaftarkannya.**
  Format wire hanya mempertahankan kelas yang diketahui oleh penerima;
  untuk error khusus aplikasi, perluas `TitanError` dan pastikan kedua
  sisi mengimpor definisi yang sama.
- **Tidak ada UI error untuk `useQuery`.** Pengguna melihat spinner tanpa akhir
  saat backend gagal; selalu tangani `isError`.

## Praktik terbaik {#best-practices}

- **Lakukan percabangan pada `code`, bukan `message`.** Pesan bersifat
  mudah dibaca manusia; kode bersifat stabil.
- **Tampilkan error tingkat bidang di samping bidangnya**; error tingkat
  formulir di atas formulir; error sementara/latar belakang di dalam toast.
- **Pasang `sentryMiddleware` sekali** untuk pelaporan global; biarkan
  tempat pemanggilan menangani UI.
- **Pasangkan retry dengan circuit breaker.** Konfigurasikan
  `RetryManager` dengan `circuitBreaker` agar percobaan ulang tidak memperparah
  beban kegagalan pada backend yang bermasalah.
- **Tandai panggilan idempoten dengan `idempotent: true`.** Retry fluent
  bawaan hanya mengulang kegagalan ambigu (`429`, `5xx`, `408`,
  reset, timeout) untuk panggilan idempoten — mutasi tetap aman.
- **Patuhi `Retry-After`** pada `TOO_MANY_REQUESTS` — `RetryManager` fluent
  membacanya secara otomatis; lakukan secara manual jika Anda
  menulis loop retry sendiri.

## Lihat juga {#see-also}

- [Titan / Katalog error](../../titan/modules/errors-catalog.mdx) — referensi lengkap error sisi server
- [Klien browser / Antarmuka HTTP fluent](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — retry fluent & pemutusan sirkuit
- [Middleware / Bukan middleware](./middleware.md#not-middleware) — mengapa retry/cache/circuit-breaking bukan merupakan middleware
- [Auth / Penanganan 401](./auth.md#auto-refresh-flow)
