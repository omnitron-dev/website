---
sidebar_position: 9
id: "id/frontend/netron/errors"
slug: "/id/docs/frontend/netron/errors"
title: "Penanganan error"
description: "Error bertipe di seluruh jalur komunikasi, klasifikasi percobaan ulang, dan pola pemulihan."
locale: "id"
canonicalId: "frontend/netron/errors"
canonicalSha256: "7a62a57e6b259680"
---

# Penanganan error {#error-handling}

Kegagalan jarak jauh menggunakan `TitanError` dan `code` numerik yang stabil. RPC biner dapat
memulihkan konstruktor terdaftar; klien HTTP tidak menjamin subkelas asli
dari sisi server. Lakukan percabangan berdasarkan `code`, bukan berdasarkan nama konstruktor atau pesan.

## TitanError {#titanerror}

`TitanError` dan `ErrorCode` berasal dari subpath `/errors`, bukan
dari root paket. Root mengekspor error tingkat transport
(`NetronError`, `ConnectionError`, `TimeoutError`, …) — yaitu error yang
dimunculkan oleh klien itu sendiri — sementara `/errors` membawa apa yang
dikirim oleh server, termasuk `ErrorCode`, factory `Errors`, dan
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

Klien HTTP Node dan browser berbagi dekoder di `netron-protocol`
(`decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs`). Jalur peer,
koneksi, dan petunjuk per-permintaan mempertahankan kode numerik, string kode desimal,
serta kode simbolik bersama seperti `FORBIDDEN`. Simbol khusus aplikasi tetap berada
di `details.errorCode`; kategori numeriknya berasal dari status HTTP.
`TitanError.responseStatus` mencatat status transport HTTP yang sebenarnya secara terpisah
dari `httpStatus` yang dipetakan (field ini dihilangkan dari envelope wire RPC sehingga
kode batas laju di dalam payload HTTP 503 tidak dapat menyamar sebagai penolakan
429 pra-eksekusi). Pada respons HTTP `429` dan `503`, `decodeHttpError` mengurai
`Retry-After` melalui `parseRetryAfterMs` dan menggabungkan jendela waktu yang lebih panjang ke dalam
`details.retryAfter`; `retryDelayFloorMs(error)` menghitung batas bawah gabungan dalam
milidetik (mengembalikan `Infinity` untuk nilai yang cacat atau negatif sehingga pemanggil percobaan ulang tidak pernah
menjadwalkan timer langsung), dan `TitanError.getRetryStrategy()` menolak jeda
di atas `2_147_483_647` ms. `HttpClient` juga mengekspor `HttpRefusalError` (dari
`@omnitron-dev/netron-browser` dan `/client`), yang menerima penolakan gateway HTTP
`429`/`503` yang tidak berkorelasi (`{ success: false, error }` tanpa
`id`/`data`/`result`) dengan `retryAfterMs` opsional sambil secara ketat menolak
envelope RPC campuran dengan `InvalidResponseError`.
Kode yang cacat akan jatuh ke kategori kegagalan, bukan `NaN` atau status sukses.
`X-Request-Id`, `X-Correlation-Id`, `X-Trace-Id`, dan `X-Span-Id` tetap tersedia pada
error untuk diagnostik, termasuk kegagalan autentikasi dan pembatasan laju.

Penolakan izin tetap 403; gangguan otoritas tetap 503. Perbedaan ini
mengendalikan baik pesan yang ditampilkan kepada operator maupun keputusan yang dapat diambil oleh agen.
Jangan mengulangi mutasi yang ditolak atau menafsirkan timeout sebagai bukti pembatalan.
Batas waktu permintaan mencakup pembacaan body, bukan hanya penerimaan header-nya;
satu permintaan yang kedaluwarsa tidak membatalkan permintaan lain pada koneksi yang sama.

## Error tingkat transport {#transport-level-errors}

Error yang tidak berasal dari sistem `TitanError` server:

| Kelas | Kapan | Dapat dipulihkan? |
| ----- | ---- | :----------: |
| `NetworkError` | Kegagalan DNS, koneksi ditolak, browser offline | ✓ (sering) |
| `TimeoutError` | Permintaan melebihi `timeout` | ⚠ (terkadang) |
| `ConnectionError` | Upgrade WS gagal; sertifikat HTTP tidak valid | ✗ |
| `TransportError` | Kegagalan lapisan transport umum | ⚠ |

Semua ini diekspor dari root paket bersama kelas error
Netron lainnya (`NetronError`, `ProtocolError`,
`ServiceError`, `MethodNotFoundError`, `InvalidArgumentsError`,
`SerializationError`).

> **Tidak ada** kelas `CircuitOpenError`. Ketika circuit breaker
> pada antarmuka HTTP fluent terbuka, ia melemparkan `TitanError`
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

Error berakhir pada `error`:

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

Ketika `@Validate({ input: schema })` di server menolak permintaan, error tersebut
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

Petakan ini ke field formulir:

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

Error muncul di bawah `<Field>` yang sesuai persis seperti
error sisi klien — tanpa jalur UI khusus.

## Klasifikasi percobaan ulang {#retry-classification}

Percobaan ulang pada antarmuka HTTP fluent (`RetryOptions`, melalui
`.retry({ ... })`) menyertakan `shouldRetry` bawaan yang mengklasifikasikan
kegagalan berdasarkan apakah permintaan tersebut terbukti tidak pernah mencapai
server vs. kegagalan *ambigu* di mana permintaan mungkin sudah
diproses. Kegagalan ambigu dicoba ulang **hanya jika Anda menandai
pemanggilan dengan `idempotent: true`**, sehingga mutasi tidak pernah
dieksekusi ulang secara diam-diam:

| Kegagalan | Dicoba ulang secara default? | Alasan |
| ------- | :-----------------: | --- |
| Koneksi ditolak / DNS / tidak terjangkau | ✓ | Permintaan terbukti tidak pernah mencapai server |
| `429 TOO_MANY_REQUESTS` | hanya jika `idempotent` | Handler atau hook pasca-pemanggilan dapat mengembalikan `429` setelah melakukan commit penulisan; mematuhi `Retry-After` (`retryDelayFloorMs`) |
| Koneksi di-reset / timeout | hanya jika `idempotent` | Ambigu — mungkin sudah diproses |
| `5xx` (server) / `408` | hanya jika `idempotent` | Ambigu |
| `SERVICE_UNAVAILABLE` / `REQUEST_TIMEOUT` / `INTERNAL_ERROR` | hanya jika `idempotent` | Ambigu |
| `4xx` lainnya (`400`/`403`/`404`/`409`/`422`) | ✗ | Error klien deterministik — tidak akan berubah |
| `TypeError` / `ReferenceError` | ✗ | Bug pemrograman |
| `401 UNAUTHORIZED` | khusus | Middleware error autentikasi menyegarkan token dan memanggil ulang satu kali (terpisah dari percobaan ulang) |

`responseStatus` transport (bila ada) diutamakan dibandingkan kode error
yang didekodekan saat mengklasifikasikan percobaan ulang, dan jeda `Retry-After` apa pun yang melebihi `maxDelay`
atau `2_147_483_647` ms langsung ditolak alih-alih menunggu tanpa batas waktu.

`shouldRetry` kustom menimpa gerbang tersebut sepenuhnya — Anda memegang kendali atas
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
  .api.findById(id);
```

## Integrasi circuit breaker {#circuit-breaker-integration}

Circuit breaker **bukanlah** middleware — ia berada di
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

Breaker diperiksa **sebelum setiap percobaan**: selama dalam kondisi terbuka,
pemanggilan langsung gagal cepat — `RetryManager` melemparkan `TitanError` dengan
`code: ErrorCode.SERVICE_UNAVAILABLE` (pesan `"Circuit breaker
is open"`) tanpa mencoba mengirim permintaan. Setelah `cooldownTime`
satu probe dijalankan; keberhasilan akan menutup breaker tersebut. Tidak ada
kelas `CircuitOpenError` — lakukan pencocokan berdasarkan kodenya.

## Pola UI error {#error-ui-patterns}

### Error formulir sebaris (mutasi) {#inline-form-errors-mutations}

`FormAlert` menerima pesan sebagai **children** — tidak ada
prop `error`. Perbedaan ini lebih penting dari yang terlihat: komponen
ini di-render dengan children kosong alih-alih di-unmount (sehingga
slot kondisional tidak menyebabkan pergeseran tata letak), dan ia mengumumkan
dirinya dengan `role="alert"`, `aria-live="assertive"`, dan
`aria-atomic="true"`. Dengan demikian, meneruskan objek error ke prop yang
tidak ada akan menghasilkan peringatan yang diumumkan oleh pembaca layar
sebagai kosong — hening di tempat yang seharusnya menampilkan kegagalan.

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

Toast untuk **kejadian latar belakang** (penyimpanan otomatis gagal, webhook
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

Boundary hanya menangkap error **saat render** — kegagalan asinkron
melewati alur `error` `useQuery` standar.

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

Gunakan secukupnya — sebagian besar error sebaiknya ditangani di titik pemanggilan
karena konteksnya lebih kaya.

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

Saring kebisingan — jangan laporkan `NOT_FOUND` atau `UNAUTHORIZED`,
keduanya bukan bug.

## Anti-pola {#anti-patterns}

- **Menangkap `Error` secara umum.** Menghilangkan identitas bertipe;
  selalu periksa `instanceof TitanError`.
- **Memetakan setiap error menjadi "Something went wrong".** Pengguna tidak
  mendapat informasi yang dapat ditindaklanjuti; periksa `code` dan arahkan sesuai kondisi.
- **Mencoba ulang pada `4xx`.** Tidak akan membantu; membuat pengguna kehilangan
  seluruh kesabaran.
- **Mencatat detail lengkap `TitanError` di sisi klien.** Detail
  server bisa bersifat sensitif; catat `code` + `message`.
- **Melempar kelas error kustom tanpa mendaftarkannya.**
  Format wire hanya mempertahankan kelas yang diketahui oleh penerima;
  untuk error khusus aplikasi, perluas `TitanError` dan pastikan kedua
  sisi mengimpor definisi yang sama.
- **Tidak ada UI error untuk `useQuery`.** Pengguna melihat spinner tanpa henti
  saat backend gagal; selalu tangani `isError`.

## Praktik terbaik {#best-practices}

- **Lakukan switch pada `code`, bukan `message`.** Pesan ditujukan
  agar terbaca manusia; kode bersifat stabil.
- **Tampilkan error tingkat field di sebelah field**; error tingkat
  formulir di atas formulir; error sementara/latar belakang di toast.
- **Pasang `sentryMiddleware` sekali saja** untuk pelaporan global; biarkan
  titik pemanggilan menangani UI.
- **Pasangkan percobaan ulang dengan circuit breaker.** Konfigurasikan
  `RetryManager` dengan `circuitBreaker` agar percobaan ulang tidak memperparah
  beban kegagalan pada backend yang bermasalah.
- **Tandai pemanggilan idempoten dengan `idempotent: true`.** Percobaan ulang
  fluent default hanya mencoba ulang kegagalan ambigu (`429`, `5xx`, `408`,
  reset, timeout) untuk pemanggilan idempoten — mutasi tetap aman.
- **Patuhi `Retry-After`** pada `TOO_MANY_REQUESTS` — `RetryManager`
  fluent membacanya secara otomatis; lakukan secara manual jika Anda
  menulis loop percobaan ulang sendiri.

## Lihat juga {#see-also}

- [Titan / Katalog error](../../titan/modules/errors-catalog.mdx) — referensi error sisi server lengkap
- [Klien browser / Antarmuka HTTP fluent](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — percobaan ulang & pemutusan sirkuit fluent
- [Middleware / Bukan middleware](./middleware.md#not-middleware) — mengapa percobaan ulang/cache/circuit-breaking bukanlah middleware
- [Auth / Penanganan 401](./auth.md#auto-refresh-flow)
