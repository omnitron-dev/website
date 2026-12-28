---
sidebar_position: 9
id: "id/frontend/netron/errors"
slug: "/id/docs/frontend/netron/errors"
title: "Penanganan error"
description: "Error bertipe melalui jaringan, klasifikasi percobaan ulang, pola pemulihan."
locale: "id"
canonicalId: "frontend/netron/errors"
canonicalSha256: "ebaf3bbaf26bf607"
---

# Penanganan error {#error-handling}

Kegagalan jarak jauh menggunakan `TitanError` dan `code` numerik yang stabil. RPC biner dapat
memulihkan konstruktor yang terdaftar; klien HTTP tidak menjanjikan subkelas asli
di sisi server. Lakukan percabangan berdasarkan `code`, bukan nama konstruktor atau pesan.

## TitanError {#titanerror}

`TitanError` dan `ErrorCode` berasal dari subpath `/errors`, bukan
dari root paket. Root mengekspor error tingkat transport
(`NetronError`, `ConnectionError`, `TimeoutError`, …) — yaitu error yang
dimunculkan oleh klien itu sendiri — sedangkan `/errors` membawa apa yang
dikirimkan oleh server, termasuk `ErrorCode`, factory `Errors`, dan
`toTitanError`.

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/netron-browser/errors';

try {
  await users.findById('missing');
} catch (e) {
  if (!(e instanceof TitanError)) throw e;

  switch (e.code) {
    case ErrorCode.NOT_FOUND:         return null;
    case ErrorCode.UNAUTHORIZED:      return reauth();
    case ErrorCode.FORBIDDEN:         return showAccessDenied();
    case ErrorCode.TOO_MANY_REQUESTS: return scheduleRetry(e);
    case ErrorCode.VALIDATION_ERROR:  return showFieldErrors(e.details?.errors);
    case ErrorCode.SERVICE_UNAVAILABLE: return showOutage();
    case ErrorCode.REQUEST_TIMEOUT:   return showTimeout();
    default:                          throw e;
  }
}
```

Enum `ErrorCode` lengkap mencerminkan kode status HTTP — lihat
[Titan / Katalog error](../../titan/modules/errors-catalog.mdx)
untuk referensi lengkapnya.

## Kontrak error HTTP {#http-error-contract}

Klien HTTP Node dan browser berbagi dekoder di `netron-protocol`. Jalur peer,
koneksi, dan petunjuk per permintaan mempertahankan kode numerik, string kode desimal,
dan kode simbolik bersama seperti `FORBIDDEN`. Simbol khusus aplikasi tetap berada
di `details.errorCode`; kategori numeriknya berasal dari status HTTP.
Kode yang formatnya rusak akan jatuh kembali ke kategori kegagalan, tidak pernah `NaN` atau status sukses.
`X-Request-Id`, `X-Correlation-Id`, `X-Trace-Id`, dan `X-Span-Id` tetap tersedia pada
error untuk diagnostik, termasuk kegagalan autentikasi dan pembatasan laju (rate-limit).

Penolakan izin tetap bernilai 403; gangguan otoritas tetap bernilai 503. Pembedaan ini
mengontrol pesan yang ditampilkan kepada operator maupun keputusan yang dapat diambil oleh agen.
Jangan mengulangi mutasi yang ditolak atau menafsirkan timeout sebagai bukti pembatalan.
Batas waktu permintaan mencakup pembacaan body, bukan hanya penerimaan header-nya;
satu permintaan yang kedaluwarsa tidak membatalkan permintaan lain pada koneksi yang sama.

## Error tingkat transport {#transport-level-errors}

Error yang tidak berasal dari sistem `TitanError` milik server:

| Kelas | Kapan | Dapat dipulihkan? |
| ----- | ----- | :---------------: |
| `NetworkError` | Kegagalan DNS, koneksi ditolak, browser luring (offline) | ✓ (sering) |
| `TimeoutError` | Permintaan melampaui `timeout` | ⚠ (terkadang) |
| `ConnectionError` | Upgrade WS gagal; sertifikat HTTP tidak valid | ✗ |
| `TransportError` | Kegagalan lapisan transport umum | ⚠ |

Kelas-kelas ini diekspor dari root paket bersama kelas error
Netron lainnya (`NetronError`, `ProtocolError`,
`ServiceError`, `MethodNotFoundError`, `InvalidArgumentsError`,
`SerializationError`).

> **Tidak ada** kelas `CircuitOpenError`. Saat circuit breaker pada antarmuka
> HTTP fluent terbuka, ia melempar `TitanError`
> dengan `code: ErrorCode.SERVICE_UNAVAILABLE` (pesan
> `"Circuit breaker is open"`) — periksa kodenya, bukan kelasnya.

```typescript
import { NetworkError, TimeoutError, ConnectionError }
  from '@omnitron-dev/netron-browser';
import { TitanError, ErrorCode } from '@omnitron-dev/netron-browser/errors';

try {
  await users.findById(id);
} catch (e) {
  if (e instanceof NetworkError) {
    return showOfflineBanner();
  }
  if (e instanceof TimeoutError) {
    return showSlowNetworkWarning();
  }
  // Circuit breaker open (fluent HTTP interface):
  if (e instanceof TitanError && e.code === ErrorCode.SERVICE_UNAVAILABLE) {
    return showServiceUnavailable();
  }
  throw e;
}
```

## Error pada `useQuery` / `useMutation` {#errors-in-usequery--usemutation}

Error akan masuk ke `error`:

```tsx
const { data, error, isError } = users.getUser.useQuery([id]);

if (isError) {
  if (error instanceof TitanError && error.code === ErrorCode.NOT_FOUND) {
    return <NotFoundCard />;
  }
  return <ErrorCard error={error} onRetry={() => refetch()} />;
}
```

Untuk mutasi:

```tsx
const invite = users.invite.useMutation({
  onError: (error) => {
    if (error instanceof TitanError && error.code === ErrorCode.VALIDATION_ERROR) {
      for (const fieldErr of error.details?.errors ?? []) {
        form.setError(fieldErr.path, { type: 'server', message: fieldErr.message });
      }
    } else {
      toast.error('Could not send invite');
    }
  },
});
```

## Error validasi sisi server {#server-side-validation-errors}

Ketika `@Validate({ input: schema })` di server menolak masukan, error tersebut
membawa detail tingkat field:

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

Petakan detail tersebut ke field formulir:

```tsx
catch (e) {
  if (e instanceof TitanError && e.code === ErrorCode.VALIDATION_ERROR) {
    for (const err of e.details?.errors ?? []) {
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

Mekanisme percobaan ulang (retry) pada antarmuka HTTP fluent (`RetryOptions`, melalui
`.retry({ ... })`) dilengkapi `shouldRetry` bawaan yang mengklasifikasikan
kegagalan berdasarkan apakah permintaan terbukti tidak pernah mencapai
server dibandingkan dengan kegagalan *ambigu* yang mungkin saja telah
diproses. Kegagalan ambigu dicoba ulang **hanya jika Anda menandai
panggilan dengan `idempotent: true`**, sehingga mutasi tidak akan pernah
dieksekusi ulang secara diam-diam:

| Kegagalan | Dicoba ulang secara bawaan? | Alasan |
| --------- | :-------------------------: | ------ |
| Koneksi ditolak / DNS / tidak dapat dijangkau | ✓ | Permintaan terbukti tidak pernah mencapai server |
| `429 TOO_MANY_REQUESTS` | ✓ | Server menolak tanpa memproses; mematuhi `Retry-After` |
| Koneksi direset / timeout | hanya jika `idempotent` | Ambigu — mungkin telah diproses |
| `5xx` (server) / `408` | hanya jika `idempotent` | Ambigu |
| `SERVICE_UNAVAILABLE` / `REQUEST_TIMEOUT` / `INTERNAL_ERROR` | hanya jika `idempotent` | Ambigu |
| `4xx` lainnya (`400`/`403`/`404`/`409`/`422`) | ✗ | Error klien yang deterministik — tidak akan berubah |
| `TypeError` / `ReferenceError` | ✗ | Bug pemrograman |
| `401 UNAUTHORIZED` | khusus | Middleware error autentikasi memperbarui token dan memanggil ulang satu kali (terpisah dari percobaan ulang) |

`shouldRetry` kustom menggantikan gerbang tersebut sepenuhnya — Anda memegang kendali
atas keputusannya (signature `(error, attempt) => boolean | Promise<boolean>`):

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

Circuit breaker **bukan** middleware — ia berada di dalam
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

Breaker diperiksa **sebelum setiap percobaan**: selama terbuka,
panggilan akan langsung gagal (fail fast) — `RetryManager` melempar `TitanError` dengan
`code: ErrorCode.SERVICE_UNAVAILABLE` (pesan `"Circuit breaker
is open"`) tanpa mencoba mengirim permintaan. Setelah `cooldownTime`,
satu probe dijalankan; keberhasilan akan menutup breaker. Tidak ada
kelas `CircuitOpenError` — cocokkan berdasarkan kodenya.

## Pola UI error {#error-ui-patterns}

### Error formulir sebaris (mutasi) {#inline-form-errors-mutations}

`FormAlert` menerima pesan sebagai **children** — tidak ada
prop `error`. Perbedaan ini lebih penting dari yang terlihat:
komponen me-render dengan children kosong alih-alih di-unmount (sehingga
slot kondisional tidak menyebabkan pergeseran tata letak / layout shift), dan ia mengumumkan
dirinya dengan `role="alert"`, `aria-live="assertive"`, serta
`aria-atomic="true"`. Oleh karena itu, meneruskan objek error ke prop yang
tidak ada akan menghasilkan peringatan yang dibacakan oleh pembaca layar (screen reader)
sebagai kosong — hening di tempat yang seharusnya menyampaikan kegagalan.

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
if (error instanceof TitanError && error.code === ErrorCode.NOT_FOUND) {
  return <EmptyContent
    illustration="error-404"
    title="Not found"
    description="The thing you're looking for doesn't exist."
    action={<Button onClick={() => navigate('/')}>Home</Button>}
  />;
}

if (error) {
  return <EmptyContent
    illustration="error-500"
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
    toast.error(`Save failed: ${error instanceof TitanError ? error.message : 'unknown'}`);
  },
});
```

Toast untuk **peristiwa latar belakang** (simpan otomatis gagal, webhook
mengalami error); kartu tingkat halaman untuk konten utama; peringatan sebaris
untuk pengiriman formulir.

## Error boundary {#error-boundaries}

Untuk error render sinkron (jarang terjadi jika pengambilan data sudah tepat):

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
melalui alur `error` `useQuery` standar.

## Penanganan error global {#global-error-handling}

```typescript
client.on('error', (error, ctx) => {
  if (error instanceof TitanError && error.code === ErrorCode.UNAUTHORIZED) {
    auth.clearAuth();
    navigate('/sign-in');
    return;
  }
  reportToSentry(error, { service: ctx.service, method: ctx.method });
});
```

Gunakan seperlunya saja — sebagian besar error sebaiknya ditangani di titik pemanggilan
di mana konteksnya lebih lengkap.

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

Saring gangguan (noise) — jangan laporkan `NOT_FOUND` atau `UNAUTHORIZED`,
keduanya bukan bug.

## Anti-pola {#anti-patterns}

- **Menangkap `Error` secara umum.** Menghilangkan identitas bertipe;
  selalu periksa `instanceof TitanError`.
- **Memetakan setiap error menjadi "Terjadi kesalahan".** Pengguna tidak mendapatkan
  informasi yang dapat ditindaklanjuti; periksa `code` dan arahkan sebagaimana mestinya.
- **Mencoba ulang pada `4xx`.** Tidak akan membantu; hanya akan menghabiskan
  kesabaran pengguna.
- **Mencatat detail lengkap `TitanError` di sisi klien.** Detail dari server
  mungkin bersifat sensitif; catat `code` + `message` saja.
- **Melempar kelas error kustom tanpa mendaftarkannya.**
  Format wire hanya mempertahankan kelas yang diketahui penerima;
  untuk error khusus aplikasi, perluas `TitanError` dan pastikan kedua
  pihak mengimpor definisi yang sama.
- **Tidak ada UI error untuk `useQuery`.** Pengguna akan melihat spinner tanpa henti
  saat backend gagal; selalu tangani `isError`.

## Praktik terbaik {#best-practices}

- **Lakukan percabangan pada `code`, bukan `message`.** Pesan ditujukan
  agar mudah dibaca manusia; kode bersifat stabil.
- **Tampilkan error tingkat field di sebelah field**; error tingkat
  formulir di atas formulir; error sementara/latar belakang di dalam toast.
- **Pasang `sentryMiddleware` satu kali** untuk pelaporan global; biarkan
  titik pemanggilan menangani UI.
- **Pasangkan retry dengan circuit breaker.** Konfigurasikan
  `RetryManager` dengan `circuitBreaker` agar percobaan ulang tidak memperbesar
  beban kegagalan pada backend yang bermasalah.
- **Tandai panggilan idempoten dengan `idempotent: true`.** Retry fluent
  bawaan hanya mencoba ulang kegagalan ambigu (5xx / reset /
  timeout) untuk panggilan idempoten — mutasi tetap aman.
- **Patuhi `Retry-After`** pada `TOO_MANY_REQUESTS` — `RetryManager` fluent
  membacanya secara otomatis; lakukan secara manual jika Anda
  menulis loop percobaan ulang sendiri.

## Lihat juga {#see-also}

- [Titan / Katalog error](../../titan/modules/errors-catalog.mdx) — referensi lengkap error sisi server
- [Klien browser / Antarmuka HTTP fluent](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — percobaan ulang fluent & circuit breaking
- [Middleware / Bukan middleware](./middleware.md#not-middleware) — mengapa retry/cache/circuit-breaking bukan merupakan middleware
- [Autentikasi / Penanganan 401](./auth.md#auto-refresh-flow)
