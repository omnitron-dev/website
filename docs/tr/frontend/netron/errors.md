---
sidebar_position: 9
id: "tr/frontend/netron/errors"
slug: "/tr/docs/frontend/netron/errors"
title: "Hata yönetimi"
description: "Ağ üzerinden tipli hatalar, yeniden deneme sınıflandırması ve kurtarma desenleri."
locale: "tr"
canonicalId: "frontend/netron/errors"
canonicalSha256: "7a62a57e6b259680"
---

# Hata yönetimi {#error-handling}

Uzak hatalar `TitanError` ve kararlı bir sayısal `code` kullanır. İkili (binary) RPC kayıtlı bir yapıcıyı (constructor) geri yükleyebilir; HTTP istemcileri ise sunucu tarafındaki özgün alt sınıfı garanti etmez. Dallanmayı yapıcı adına veya mesaja göre değil, `code` değerine göre yapın.

## TitanError {#titanerror}

`TitanError` ve `ErrorCode` paket kökünden değil, `/errors` alt yolundan gelir. Kök; istemcinin kendisi tarafından fırlatılan taşıma katmanı hatalarını (`NetronError`, `ConnectionError`, `TimeoutError`, …) dışa aktarırken, `/errors` ise `ErrorCode`, `Errors` fabrikası ve `toTitanError` dahil olmak üzere sunucunun gönderdiklerini taşır.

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

Tam `ErrorCode` numaralandırması HTTP durum kodlarını yansıtır — eksiksiz başvuru için [Titan / Hata kataloğu](../../titan/modules/errors-catalog.mdx) belgesine bakın.

## HTTP hata sözleşmesi {#http-error-contract}

Node ve tarayıcı HTTP istemcileri `netron-protocol` içindeki çözücüyü (`decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs`) paylaşır. Eş (peer), bağlantı ve istek başına ipucu (per-request-hint) yolları; sayısal kodları, ondalık kod dizelerini ve `FORBIDDEN` gibi paylaşılan sembolik kodları korur. Uygulamaya özgü semboller `details.errorCode` içinde kalır; sayısal kategorileri HTTP durumundan gelir. `TitanError.responseStatus`, gerçek HTTP taşıma durumunu eşlenmiş `httpStatus` değerinden ayrı olarak kaydeder (bir HTTP 503 yükü içindeki hız sınırı kodunun yürütme öncesi bir 429 reddi gibi görünmesini önlemek için RPC aktarım zarflarından çıkarılır). HTTP `429` ve `503` yanıtlarında `decodeHttpError`, `Retry-After` başlığını `parseRetryAfterMs` ile ayrıştırır ve daha uzun pencereyi `details.retryAfter` içine birleştirir; `retryDelayFloorMs(error)` birleşik milisaniye alt sınırını hesaplar (yeniden deneme çağıranlarının asla anlık bir zamanlayıcı planlamaması için hatalı biçimlendirilmiş veya negatif değerlerde `Infinity` döndürür) ve `TitanError.getRetryStrategy()`, `2_147_483_647` ms üzerindeki gecikmeleri reddeder. `HttpClient` ayrıca `HttpRefusalError` sınıfını (`@omnitron-dev/netron-browser` ve `/client` üzerinden) dışa aktarır; bu sınıf isteğe bağlı `retryAfterMs` ile ilişkisiz HTTP `429`/`503` ağ geçidi retlerini (`id`/`data`/`result` içermeyen `{ success: false, error }`) kabul ederken karma RPC zarflarını `InvalidResponseError` ile kesin olarak reddeder.
Hatalı biçimlendirilmiş kodlar bir hata kategorisine geri düşer; asla `NaN` veya başarı durumuna dönüşmez.
`X-Request-Id`, `X-Correlation-Id`, `X-Trace-Id` ve `X-Span-Id`, kimlik doğrulama ve hız sınırı hataları dahil olmak üzere tanılama için hata nesnesi üzerinde erişilebilir kalır.

İzin reddi 403 olarak kalır; yetki kesintisi 503 olarak kalır. Bu ayrım hem bir operatöre gösterilen mesajı hem de bir ajanın alabileceği kararı belirler. Reddedilen bir mutasyonu tekrarlamayın veya bir zaman aşımını iptal kanıtı olarak yorumlamayın. İstek son süresi yalnızca başlıkların alınmasını değil, gövdenin okunmasını da kapsar; süresi dolan bir istek aynı bağlantı üzerindeki başka bir isteği iptal etmez.

## Taşıma katmanı hataları {#transport-level-errors}

Sunucunun `TitanError` sisteminden gelmeyen hatalar:

| Sınıf | Ne zaman | Kurtarılabilir mi? |
| ----- | -------- | :----------------: |
| `NetworkError` | DNS hatası, bağlantı reddedildi, tarayıcı çevrimdışı | ✓ (genellikle) |
| `TimeoutError` | İstek `timeout` süresini aştı | ⚠ (bazen) |
| `ConnectionError` | WS yükseltmesi başarısız; HTTP sertifikası geçersiz | ✗ |
| `TransportError` | Genel taşıma katmanı hatası | ⚠ |

Bunlar, diğer Netron hata sınıflarıyla (`NetronError`, `ProtocolError`, `ServiceError`, `MethodNotFoundError`, `InvalidArgumentsError`, `SerializationError`) birlikte paket kökünden dışa aktarılır.

> `CircuitOpenError` diye bir sınıf **yoktur**. Akıcı (fluent) HTTP arayüzünün devre kesicisi açık olduğunda `code: ErrorCode.SERVICE_UNAVAILABLE` (mesaj `"Circuit breaker is open"`) içeren bir `TitanError` fırlatır — sınıfı değil, kodu kontrol edin.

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

## `useQuery` / `useMutation` içinde hatalar {#errors-in-usequery--usemutation}

Hatalar `error` üzerine düşer:

```tsx
const { data, error, isError } = users.getUser.useQuery([id]);

if (isError) {
  if (error instanceof TitanError && error.code === ErrorCode.NOT_FOUND) {
    return <NotFoundCard />;
  }
  return <ErrorCard error={error} onRetry={() => refetch()} />;
}
```

Mutasyonlar için:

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

## Sunucu tarafı doğrulama hataları {#server-side-validation-errors}

Sunucudaki `@Validate({ input: schema })` reddettiğinde, hata alan düzeyinde ayrıntılar taşır:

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
  if (e instanceof TitanError && e.code === ErrorCode.VALIDATION_ERROR) {
    for (const err of e.details?.errors ?? []) {
      form.setError(err.path as any, { type: 'server', message: err.message });
    }
    return;
  }
  form.setError('root', { message: 'Something went wrong' });
}
```

Hata, tıpkı istemci tarafı hataları gibi eşleşen `<Field>` altında görünür — özel bir kullanıcı arayüzü yolu gerekmez.

## Yeniden deneme sınıflandırması {#retry-classification}

Akıcı (fluent) HTTP arayüzünün yeniden deneme mekanizması (`.retry({ ... })` aracılığıyla `RetryOptions`), hataları isteğin sunucuya hiç ulaşmadığının kanıtlanabilir olup olmadığına göre işlenmiş olabileceği *belirsiz* (ambiguous) bir hatadan ayıran varsayılan bir `shouldRetry` işleviyle gelir. Belirsiz hatalar **yalnızca çağrıyı `idempotent: true` olarak işaretlediğinizde** yeniden denenir; böylece bir mutasyon asla sessizce yeniden yürütülmez:

| Hata | Varsayılan olarak yeniden denenir mi? | Neden |
| ---- | :-----------------------------------: | ----- |
| Bağlantı reddedildi / DNS / erişilemez | ✓ | İstek kanıtlanabilir şekilde sunucuya hiç ulaşmadı |
| `429 TOO_MANY_REQUESTS` | yalnızca `idempotent` ise | Bir işleyici veya çağrı sonrası kanca (post-invocation hook), yazma işlemini tamamladıktan sonra `429` döndürebilir; `Retry-After` değerine uyar (`retryDelayFloorMs`) |
| Bağlantı sıfırlandı / zaman aşımı | yalnızca `idempotent` ise | Belirsiz — işlenmiş olabilir |
| `5xx` (sunucu) / `408` | yalnızca `idempotent` ise | Belirsiz |
| `SERVICE_UNAVAILABLE` / `REQUEST_TIMEOUT` / `INTERNAL_ERROR` | yalnızca `idempotent` ise | Belirsiz |
| Diğer `4xx` (`400`/`403`/`404`/`409`/`422`) | ✗ | Deterministik istemci hatası — değişmeyecektir |
| `TypeError` / `ReferenceError` | ✗ | Programlama hatası |
| `401 UNAUTHORIZED` | özel | Bir kimlik doğrulama hatası ara yazılımı belirteci yeniler ve çağrıyı bir kez yeniden çalıştırır (yeniden denemeden ayrıdır) |

Mevcut olduğunda taşıma katmanı `responseStatus` değeri, yeniden denemeleri sınıflandırırken çözümlenen hata kodlarına göre öncelik kazanır; `maxDelay` veya `2_147_483_647` ms değerini aşan herhangi bir `Retry-After` gecikmesi ise süresiz olarak beklemek yerine hemen reddedilir.

Özel bir `shouldRetry` işlevi kapıyı tamamen geçersiz kılar — karar sizin sorumluluğunuzdadır (imza: `(error, attempt) => boolean | Promise<boolean>`):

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

## Devre kesici entegrasyonu {#circuit-breaker-integration}

Devre kesici bir ara yazılım **değildir** — `CircuitBreakerOptions` ile yapılandırılmış bir `RetryManager` (akıcı HTTP arayüzü) üzerinde bulunur:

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

Kesici **her denemeden önce** kontrol edilir: açık olduğu sürece çağrılar hızlı başarısız olur — `RetryManager`, isteği denemeden `code: ErrorCode.SERVICE_UNAVAILABLE` (mesaj `"Circuit breaker is open"`) içeren bir `TitanError` fırlatır. `cooldownTime` süresinden sonra tek bir yoklama (probe) çalıştırılır; başarı kesiciyi kapatır. `CircuitOpenError` diye bir sınıf yoktur — kodu eşleştirin.

## Hata arayüzü desenleri {#error-ui-patterns}

### Satır içi form hataları (mutasyonlar) {#inline-form-errors-mutations}

`FormAlert` mesajı **children** olarak alır — `error` prop'u yoktur. Bu ayrım göründüğünden daha önemlidir: bileşen bağlantısını kesmek (unmount) yerine boş alt öğelerle işlenir (böylece koşullu bir yuva düzen kaymasına yol açmaz) ve kendisini `role="alert"`, `aria-live="assertive"` ve `aria-atomic="true"` ile duyurur. Bu nedenle hata nesnesini var olmayan bir prop'a geçirmek, ekran okuyucunun boş olarak duyurduğu bir uyarı üretir — hatanın olması gereken yerde sessizlik oluşur.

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

### Toast bildirimi (arka plan hatası) {#toast-background-failure}

```tsx
const save = useMutation({
  onError: (error) => {
    toast.error(`Save failed: ${error instanceof TitanError ? error.message : 'unknown'}`);
  },
});
```

**Arka plan olayları** (otomatik kaydetme başarısız oldu, webhook hata verdi) için toast bildirimleri; birincil içerik için sayfa düzeyinde kartlar; form gönderimleri için ise satır içi uyarılar kullanın.

## Hata sınırları {#error-boundaries}

Eşzamanlı işleme (render) hataları için (düzgün veri çekme ile nadir görülür):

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

Sınır yalnızca **işleme zamanı** hatalarını yakalar — eşzamansız hatalar standart `useQuery` `error` akışından geçer.

## Genel hata yönetimi {#global-error-handling}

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

Ölçülü kullanın — hataların çoğu bağlamın daha zengin olduğu çağrı noktasında ele alınmalıdır.

## Sentry'ye bildirme {#reporting-to-sentry}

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

Gürültüyü filtreleyin — `NOT_FOUND` veya `UNAUTHORIZED` hatalarını bildirmeyin, bunlar yazılım hatası değildir.

## Anti-desenler {#anti-patterns}

- **`Error` türünü genel olarak yakalamak.** Tipli kimliği kaybeder; her zaman `instanceof TitanError` kontrolü yapın.
- **Her hatayı "Bir şeyler ters gitti" mesajına eşlemek.** Kullanıcılar eyleme geçirilebilir bilgi alamaz; `code` değerini kontrol edip buna göre yönlendirin.
- **`4xx` durumlarında yeniden deneme yapmak.** İşe yaramaz; kullanıcının tüm sabrını tüketir.
- **İstemci tarafında tüm `TitanError` ayrıntılarını günlüğe kaydetmek.** Sunucu ayrıntıları hassas olabilir; `code` + `message` kaydedin.
- **Özel hata sınıflarını kaydetmeden fırlatmak.** Aktarım biçimi yalnızca alıcının bildiği sınıfları korur; uygulamaya özgü hatalar için `TitanError` sınıfını genişletin ve her iki tarafın da aynı tanımı içe aktardığından emin olun.
- **`useQuery` için hata arayüzü sunmamak.** Kullanıcılar arka uç hatasında sonsuz bir yükleme göstergesi görür; her zaman `isError` durumunu ele alın.

## En iyi uygulamalar {#best-practices}

- **`message` yerine `code` üzerinde dallanın.** Mesajlar insan tarafından okunabilir; kodlar ise kararlıdır.
- **Alan düzeyindeki hataları alanların yanında**, form düzeyindeki hataları formun üstünde, geçici/arka plan hatalarını ise toast bildirimlerinde gösterin.
- **Genel raporlama için `sentryMiddleware` ara yazılımını bir kez bağlayın**; kullanıcı arayüzünü çağrı noktalarının ele almasına izin verin.
- **Yeniden denemeyi devre kesiciyle eşleştirin.** Yeniden denemelerin sağlıksız bir arka uç üzerindeki hata yükünü artırmaması için `RetryManager` bileşenini `circuitBreaker` ile yapılandırın.
- **İdempotent çağrıları `idempotent: true` olarak işaretleyin.** Varsayılan akıcı yeniden deneme, belirsiz hataları (`429`, `5xx`, `408`, sıfırlama, zaman aşımı) yalnızca idempotent çağrılar için yeniden dener — mutasyonlar güvende kalır.
- **`TOO_MANY_REQUESTS` yanıtlarında `Retry-After` değerine uyun** — akıcı `RetryManager` bunu otomatik olarak okur; kendi yeniden deneme döngünüzü yazıyorsanız bunu elle yapın.

## Ayrıca bakınız {#see-also}

- [Titan / Hata kataloğu](../../titan/modules/errors-catalog.mdx) — sunucu tarafı hata başvuru rehberinin tamamı
- [Tarayıcı istemcisi / Akıcı HTTP arayüzü](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — akıcı yeniden deneme ve devre kesme
- [Ara yazılım / Ara yazılım olmayanlar](./middleware.md#not-middleware) — yeniden deneme/önbellek/devre kesmenin neden ara yazılım olmadığı
- [Kimlik doğrulama / 401 yönetimi](./auth.md#auto-refresh-flow)
