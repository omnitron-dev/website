---
sidebar_position: 9
id: "tr/frontend/netron/errors"
slug: "/tr/docs/frontend/netron/errors"
title: "Hata yönetimi"
description: "Ağ üzerinden tiplendirilmiş hatalar, yeniden deneme sınıflandırması ve kurtarma kalıpları."
locale: "tr"
canonicalId: "frontend/netron/errors"
canonicalSha256: "7906363a7db07ca6"
---

# Hata yönetimi {#error-handling}

Uzak hata yapıları, varsayılan tarayıcı `HttpClient` istemcisi ile ikili (binary) / eş (peer) iletimler arasında farklılık gösterir:

- **Varsayılan `HttpClient`** (`createClient({ transport: 'http' })`, `NetronReactClient({ transport: 'http' })`, HTTP `MultiBackendClient`), sunucu retleri için string `code` (örneğin `'404'` gibi HTTP durum kodu dizesi veya iş mantığına ait `details.errorCode`) içeren ve `HttpRefusalError` arayüzüyle (`{ status?, code?, details?, retryAfterMs? }`, çalışma zamanı sınıfı değil **yalnızca tip** olarak dışa aktarılır) eşleşen düz bir `Error` fırlatır. Zaman aşımları ve fetch başarısızlıkları ise `code: 'TIMEOUT'` veya `code: 'NETWORK_ERROR'` ile düz `Error` fırlatır.
- **İkili `WebSocketClient`** ve daha alt seviyedeki **`HttpRemotePeer` / `HttpConnection`**, (sayısal `ErrorCode` taşıyan) `TitanError` örneklerini yeniden oluşturur ve `NetworkError` / `TimeoutError` fırlatır.

HTTP istemcilerinde `instanceof TitanError` varsayımı yapmak yerine HTTP durumuna göre dallanın (`@omnitron-dev/netron-browser/middleware` içinden `errorStatus(e)`) veya `code` alanını kontrol edin.

## TitanError ve `errorStatus` {#titanerror}

`TitanError` ve `ErrorCode` paket kökünden değil, `/errors` alt yolundan gelir. Paket kökü, `WebSocketClient` ve `HttpRemotePeer` tarafından kullanılan iletim katmanı hatalarını (`NetronError`, `ConnectionError`, `TimeoutError`, …) dışa aktarırken `/errors` alt yolu `TitanError`, `ErrorCode`, `Errors` fabrikasını ve `toTitanError` işlevini sağlar.

`errorStatus(e)` kullanımı hem `HttpClient` (`HttpRefusalError`) hem de `WebSocketClient` / `HttpRemotePeer` (`TitanError`) üzerinde birebir aynı şekilde çalışır:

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

Tam `ErrorCode` enum'ı HTTP durum kodlarını birebir yansıtır — eksiksiz başvuru için [Titan / Hata kataloğu](../../titan/modules/errors-catalog.mdx) sayfasına bakın.

## HTTP hata sözleşmesi {#http-error-contract}

Node ve tarayıcı HTTP istemcileri `netron-protocol` içindeki çözücüyü (`decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs`) paylaşır. Eş (peer), bağlantı ve istek bazlı ipucu yolları; sayısal kodları, ondalık kod dizelerini ve `FORBIDDEN` gibi paylaşılan sembolik kodları korur. Uygulamaya özgü semboller `details.errorCode` içinde kalır; sayısal kategorileri ise HTTP durum kodundan gelir.
`TitanError.responseStatus`, gerçek HTTP iletim durumunu eşlenen `httpStatus` değerinden ayrı olarak kaydeder (HTTP 503 yükü içindeki bir hız sınırı kodunun yürütme öncesi 429 reddi gibi görünmesini önlemek için RPC aktarım zarflarından hariç tutulur). HTTP `429` ve `503` yanıtlarında `decodeHttpError`, `Retry-After` başlığını `parseRetryAfterMs` ile ayrıştırır ve daha uzun süreli pencereyi `details.retryAfter` içine birleştirir; `retryDelayFloorMs(error)` birleşik milisaniye tabanını hesaplar (yeniden deneme çağırıcılarının anında zamanlayıcı kurmasını önlemek için bozuk veya negatif değerlerde `Infinity` döndürür) ve `TitanError.getRetryStrategy()`, `2_147_483_647` ms üzerindeki gecikmeleri reddeder. `HttpClient` ayrıca `@omnitron-dev/netron-browser` ve `/client` üzerinden `HttpRefusalError` TypeScript arayüzünü dışa aktarır; bu arayüz, isteğe bağlı `retryAfterMs` içeren ilişkilendirilmemiş HTTP `429`/`503` ağ geçidi retleri (`id`/`data`/`result` olmadan `{ success: false, error }`) dahil düz `Error` retlerini temsil ederken, karma RPC zarflarını `InvalidResponseError` ile kesin olarak reddeder.
Bozuk kodlar asla `NaN` veya başarı durumuna düşmez; bir başarısızlık kategorisine geri döner.
Kimlik doğrulama ve hız sınırı hataları dahil olmak üzere tanılama için `X-Request-Id`, `X-Correlation-Id`, `X-Trace-Id` ve `X-Span-Id` başlıkları hata üzerinde erişilebilir kalır.

İzin reddi 403 olarak kalır; yetki servisi kesintisi 503 olarak kalır. Bu ayrım hem operatöre gösterilen mesajı hem de bir ajanın verebileceği kararı belirler.
Reddedilen bir mutasyonu tekrarlamayın veya bir zaman aşımını iptal kanıtı olarak yorumlamayın.
İstek zaman aşımı süresi yalnızca başlıkların alınmasını değil, gövdenin okunmasını da kapsar; süresi dolan bir istek aynı bağlantıdaki başka bir isteği iptal etmez.

## İletim katmanı hataları {#transport-level-errors}

Sunucunun `TitanError` sisteminden gelmeyen hatalar:

| Sınıf | Ne zaman | Kurtarılabilir mi? |
| ----- | ---- | :----------: |
| `NetworkError` | DNS hatası, bağlantı reddedildi, tarayıcı çevrimdışı | ✓ (genellikle) |
| `TimeoutError` | İstek `timeout` süresini aştı | ⚠ (bazen) |
| `ConnectionError` | WS yükseltmesi başarısız oldu; HTTP sertifikası geçersiz | ✗ |
| `TransportError` | Genel iletim katmanı hatası | ⚠ |

Bunlar diğer Netron hata sınıflarıyla (`NetronError`, `ProtocolError`, `ServiceError`, `MethodNotFoundError`, `InvalidArgumentsError`, `SerializationError`) birlikte paket kökünden dışa aktarılır.

> `CircuitOpenError` adında bir sınıf **yoktur**. Akıcı (fluent) HTTP arayüzünün devre kesicisi açık olduğunda `code: ErrorCode.SERVICE_UNAVAILABLE` (mesaj: `"Circuit breaker is open"`) içeren bir `TitanError` fırlatır — bir sınıfı değil, kodu kontrol edin.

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

## `useQuery` / `useMutation` içinde hatalar {#errors-in-usequery--usemutation}

Hatalar `error` üzerine düşer:

```tsx
const { data, error, isError } = users.getUser.useQuery([id]);

if (isError) {
  if (errorStatus(error) === ErrorCode.NOT_FOUND) {
    return <NotFoundCard />;
  }
  return <ErrorCard error={error} onRetry={() => refetch()} />;
}
```

Mutasyonlar için:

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

## Sunucu tarafı doğrulama hataları {#server-side-validation-errors}

`ValidationMiddleware` ile sarmalanmış bir servis `ValidationError` (`422`) ile reddettiğinde, hata `details.errors` altında alan düzeyinde ayrıntılar taşır (`ValidationMiddleware` olmadan yerleşik Netron `@Contract` girdi doğrulamasının asgari bir mesajla `400 INVALID_ARGUMENT` döndürdüğünü unutmayın — bkz. [Titan / Doğrulama](../../titan/validation/overview.md)):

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

Bunları form alanlarına eşleyin:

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

Hata, tıpkı istemci tarafı hatalar gibi eşleşen `<Field>` altında görünür — özel bir arayüz yolu gerekmez.

## Yeniden deneme sınıflandırması {#retry-classification}

Akıcı HTTP arayüzünün yeniden deneme mekanizması (`.retry({ ... })` üzerinden `RetryOptions`), başarısızlıkları isteğin sunucuya hiç ulaşmadığının kanıtlanabilir olup olmadığına göre işlenmiş olabileceği *belirsiz* bir başarısızlıktan ayıran varsayılan bir `shouldRetry` ile gelir. Belirsiz başarısızlıklar **yalnızca çağrıyı `idempotent: true` olarak işaretlediğinizde** yeniden denenir; böylece bir mutasyon asla sessizce yeniden çalıştırılmaz:

| Başarısızlık | Varsayılan olarak yeniden denenir mi? | Neden |
| ------- | :-----------------: | --- |
| Bağlantı reddedildi / DNS / erişilemez | ✓ | İsteğin sunucuya hiç ulaşmadığı kesindir |
| `429 TOO_MANY_REQUESTS` | yalnızca `idempotent` ise | Bir işleyici veya çağrı sonrası kanca (post-invocation hook), yazma işlemini kesinleştirdikten sonra `429` döndürebilir; `Retry-After` değerine uyar (`retryDelayFloorMs`) |
| Bağlantı sıfırlama / zaman aşımı | yalnızca `idempotent` ise | Belirsiz — işlenmiş olabilir |
| `5xx` (sunucu) / `408` | yalnızca `idempotent` ise | Belirsiz |
| `SERVICE_UNAVAILABLE` / `REQUEST_TIMEOUT` / `INTERNAL_ERROR` | yalnızca `idempotent` ise | Belirsiz |
| Diğer `4xx` (`400`/`403`/`404`/`409`/`422`) | ✗ | Deterministik istemci hatası — değişmeyecektir |
| `TypeError` / `ReferenceError` | ✗ | Programlama hatası |
| `401 UNAUTHORIZED` | özel | Bir kimlik doğrulama hatası ara yazılımı belirteci (token) yeniler ve bir kez yeniden çağırır (yeniden denemeden ayrıdır) |

İletim `responseStatus` değeri (mevcut olduğunda), yeniden denemeleri sınıflandırırken çözümlenen hata kodlarına göre önceliklidir ve `maxDelay` veya `2_147_483_647` ms değerini aşan herhangi bir `Retry-After` gecikmesi süresiz beklemek yerine anında reddedilir.

Özel bir `shouldRetry`, bu geçidi tamamen geçersiz kılar — karar tamamen size aittir (imza: `(error, attempt) => boolean | Promise<boolean>`):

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

## Devre kesici entegrasyonu {#circuit-breaker-integration}

Devre kesici bir ara yazılım **değildir** — `CircuitBreakerOptions` ile yapılandırılmış bir `RetryManager` (akıcı HTTP arayüzü) üzerinde yaşar:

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

Devre kesici **`execute()` başlamadan önce** kontrol edilir (devam eden yeniden denemeler, başka bir çağrının devre kesiciyi tetikleyip tetiklemediğini algılamak için `circuitRevision` değerini kontrol eder): açıkken çağrılar hızlıca başarısız olur — `RetryManager`, isteği denemeden `code: ErrorCode.SERVICE_UNAVAILABLE` (mesaj: `"Circuit breaker is open"`) içeren bir `TitanError` fırlatır. `cooldownTime` sonrasında devre kesici `half-open` durumuna geçer ve ardışık `successThreshold` (varsayılan `3`) yoklama başarısından sonra kapanır.
`CircuitOpenError` sınıfı yoktur — kod üzerinden eşleştirme yapın.

## Hata arayüzü kalıpları {#error-ui-patterns}

### Satır içi form hataları (mutasyonlar) {#inline-form-errors-mutations}

`FormAlert`, mesajı **children** olarak alır — `error` prop'u yoktur. Bu ayrım göründüğünden daha önemlidir: bileşen, DOM'dan kaldırılmak yerine boş children ile render edilir (böylece koşullu bir yuva düzen kaymasına neden olmaz) ve kendisini `role="alert"`, `aria-live="assertive"` ve `aria-atomic="true"` ile duyurur. Bu nedenle hata nesnesini var olmayan bir prop'a geçirmek, ekran okuyucunun boş olarak duyurduğu bir uyarı üretir — başarısızlığın duyurulması gereken yerde sessizlik oluşur.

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

### Sayfa düzeyinde hata (sorgu başarısızlığı) {#page-level-error-query-failure}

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

### Toast bildirimi (arka plan başarısızlığı) {#toast-background-failure}

```tsx
const save = useMutation({
  onError: (error) => {
    toast.error(`Save failed: ${error instanceof Error ? error.message : 'unknown'}`);
  },
});
```

**Arka plan olayları** (otomatik kaydetme başarısız oldu, webhook hata verdi) için toast bildirimleri; birincil içerik için sayfa düzeyinde kartlar; form gönderimleri için satır içi uyarılar kullanın.

## Hata sınırları {#error-boundaries}

Eşzamanlı render hataları için (doğru veri getirme ile nadiren görülür):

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

Hata sınırı yalnızca **render zamanı** hatalarını yakalar — asenkron başarısızlıklar standart `useQuery` `error` akışından geçer.

## Genel hata yönetimi {#global-error-handling}

`NetronClient` ve `HttpClient` bir `.on('error', ...)` dinleyicisi sunmaz (ve `WebSocketClient` / `NetronReactClient` yalnızca RPC bağlamı olmayan soket bağlantı hataları için `'error'` yayar). Tüm çağrılarda RPC başarısızlıklarını genel olarak gözlemlemek için bir `MiddlewareStage.ERROR` işleyicisi (veya 401/403/429 yönetimi için `createAuthErrorMiddleware`) kaydedin:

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

İdareli kullanın — çoğu hata, bağlamın daha zengin olduğu çağrı noktasında yönetilmelidir.

## Sentry'ye raporlama {#reporting-to-sentry}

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

Gürültüyü filtreleyin — `NOT_FOUND` veya `UNAUTHORIZED` hatalarını raporlamayın, bunlar yazılım hatası değildir.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Durumu/kodu incelemeden genel olarak `Error` yakalamak.** 401/403/404/422/503 hatalarının doğru yönlendirilmesi için `errorStatus(e)` kullanın (veya ikili/eş iletimlerde `e instanceof TitanError` ve `HttpClient` üzerinde `(e as HttpRefusalError).status` kontrolü yapın).
- **Her hatayı "Bir şeyler ters gitti" mesajına eşlemek.** Kullanıcılar eyleme geçirilebilir hiçbir bilgi alamaz; `code` alanını kontrol edin ve buna göre yönlendirin.
- **`4xx` hatalarında yeniden deneme yapmak.** İşe yaramaz; kullanıcının tüm sabrını tüketir.
- **İstemci tarafında tüm `TitanError` ayrıntılarını günlüğe kaydetmek.** Sunucu ayrıntıları hassas olabilir; `code` + `message` kaydedin.
- **Özel hata sınıflarını kaydetmeden fırlatmak.** İletim biçimi (wire-format) yalnızca alıcının bildiği sınıfları korur; uygulamaya özgü hatalar için `TitanError` sınıfını genişletin ve her iki tarafın da aynı tanımı içe aktardığından emin olun.
- **`useQuery` için hata arayüzü bulunmaması.** Kullanıcılar arka uç başarısızlığında sonsuz bir yükleme göstergesi görür; her zaman `isError` durumunu ele alın.

## En iyi uygulamalar {#best-practices}

- **`message` yerine `code` üzerinden dallanın.** Mesajlar insan tarafından okunabilir metinlerdir; kodlar ise kararlıdır.
- **Alan düzeyindeki hataları alanların yanında**, form düzeyindeki hataları formun üstünde, geçici/arka plan hatalarını ise toast bildirimlerinde gösterin.
- **Genel raporlama için `sentryMiddleware`'i bir kez bağlayın**; arayüz yönetimini çağrı noktalarına bırakın.
- **Yeniden denemeyi devre kesici ile eşleştirin.** Yeniden denemelerin sorunlu bir arka uç üzerindeki başarısızlık yükünü artırmaması için `RetryManager` bileşenini `circuitBreaker` ile yapılandırın.
- **Eşgüçlü (idempotent) çağrıları `idempotent: true` olarak işaretleyin.** Varsayılan akıcı yeniden deneme yalnızca eşgüçlü çağrılar için belirsiz başarısızlıkları (`429`, `5xx`, `408`, sıfırlama, zaman aşımı) yeniden dener — mutasyonlar güvende kalır.
- **`TOO_MANY_REQUESTS` üzerinde `Retry-After` değerine uyun** — akıcı `RetryManager` bunu otomatik olarak okur; kendi yeniden deneme döngünüzü yazarsanız bunu manuel olarak uygulayın.

## Ayrıca bkz. {#see-also}

- [Titan / Hata kataloğu](../../titan/modules/errors-catalog.mdx) — eksiksiz sunucu tarafı hata başvurusu
- [Tarayıcı istemcisi / Akıcı HTTP arayüzü](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — akıcı yeniden deneme ve devre kesme
- [Ara yazılım / Ara yazılım olmayanlar](./middleware.md#not-middleware) — yeniden deneme/önbellek/devre kesmenin neden ara yazılım olmadığı
- [Kimlik doğrulama / 401 yönetimi](./auth.md#auto-refresh-flow)
