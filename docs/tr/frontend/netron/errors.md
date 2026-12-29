---
sidebar_position: 9
id: "tr/frontend/netron/errors"
slug: "/tr/docs/frontend/netron/errors"
title: "Hata yönetimi"
description: "Ağ üzerinden aktarılan tipli hatalar, yeniden deneme sınıflandırması ve kurtarma örüntüleri."
locale: "tr"
canonicalId: "frontend/netron/errors"
canonicalSha256: "29a9f9e65955be99"
---

# Hata yönetimi {#error-handling}

Uzak hatalar `TitanError` ve kararlı bir sayısal `code` kullanır. İkili RPC kayıtlı bir kurucuyu (constructor) geri yükleyebilir; HTTP istemcileri ise orijinal sunucu tarafı alt sınıfını garanti etmez. Bir kurucu adına veya mesajına göre değil, `code` değerine göre dallanın.

## TitanError {#titanerror}

`TitanError` ve `ErrorCode`, paket kökünden değil `/errors` alt yolundan gelir. Kök modül aktarım katmanı hatalarını (`NetronError`, `ConnectionError`, `TimeoutError`, …) — yani istemcinin kendisi tarafından fırlatılanları — dışa aktarırken, `/errors` alt yolu `ErrorCode`, `Errors` fabrikası ve `toTitanError` dahil olmak üzere sunucunun gönderdiklerini taşır.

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

Tam `ErrorCode` enum'u HTTP durum kodlarını yansıtır — eksiksiz referans için bkz.
[Titan / Hata kataloğu](../../titan/modules/errors-catalog.mdx).

## HTTP hata sözleşmesi {#http-error-contract}

Node ve tarayıcı HTTP istemcileri `netron-protocol` içindeki çözücüyü
(`decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs`) paylaşır. Eş (peer),
bağlantı ve istek bazlı ipucu yolları sayısal kodları, ondalık kod dizelerini
ve `FORBIDDEN` gibi ortak sembolik kodları korur. Uygulamaya özgü semboller
`details.errorCode` içinde kalır; sayısal kategorileri ise HTTP durumundan gelir.
`TitanError.responseStatus`, gerçek HTTP aktarım durumunu eşlenen `httpStatus` değerinden
ayrı olarak kaydeder (HTTP 503 yükü içindeki bir hız sınırı kodunun yürütme öncesi
429 reddi gibi görünmesini önlemek için RPC aktarım zarflarından çıkarılır). HTTP `429` ve `503` yanıtlarında `decodeHttpError`,
`Retry-After` başlığını `parseRetryAfterMs` ile ayrıştırır ve daha uzun pencereyi
`details.retryAfter` içine birleştirir; `retryDelayFloorMs(error)` birleşik milisaniye
tabanını hesaplar (yeniden deneme çağıranlarının asla anlık zamanlayıcı planlamaması için
hatalı biçimlendirilmiş veya negatif değerlerde `Infinity` döndürür) ve `TitanError.getRetryStrategy()`
`2_147_483_647` ms üzerindeki gecikmeleri reddeder.
Hatalı biçimlendirilmiş kodlar asla `NaN` veya başarı durumuna değil, bir hata kategorisine geri döner.
`X-Request-Id`, `X-Correlation-Id`, `X-Trace-Id` ve `X-Span-Id`, kimlik doğrulama ve hız sınırı hataları dahil olmak üzere tanılama için hata nesnesi üzerinde erişilebilir kalır.

Bir izin reddi 403 olarak kalır; bir yetki kesintisi 503 olarak kalır. Bu ayrım
hem operatöre gösterilen mesajı hem de bir ajanın verebileceği kararı belirler.
Reddedilen bir mutasyonu tekrarlamayın veya bir zaman aşımını iptal kanıtı olarak yorumlamayın.
İstek son tarihi yalnızca başlıkları almayı değil gövdeyi okumayı da kapsar;
süresi dolan bir istek aynı bağlantıdaki başka bir isteği iptal etmez.

## Aktarım katmanı hataları {#transport-level-errors}

Sunucunun `TitanError` sisteminden gelmeyen hatalar:

| Sınıf | Ne zaman | Kurtarılabilir mi? |
| ----- | -------- | :----------------: |
| `NetworkError` | DNS hatası, bağlantı reddi, tarayıcı çevrimdışı | ✓ (genellikle) |
| `TimeoutError` | İstek `timeout` süresini aştı | ⚠ (bazen) |
| `ConnectionError` | WS yükseltmesi başarısız; HTTP sertifikası geçersiz | ✗ |
| `TransportError` | Genel aktarım katmanı hatası | ⚠ |

Bunlar, diğer Netron hata sınıflarıyla (`NetronError`, `ProtocolError`,
`ServiceError`, `MethodNotFoundError`, `InvalidArgumentsError`,
`SerializationError`) birlikte paket kökünden dışa aktarılır.

> `CircuitOpenError` diye bir sınıf **yoktur**. Akıcı HTTP
> arayüzünün devre kesicisi açık olduğunda `code: ErrorCode.SERVICE_UNAVAILABLE`
> (mesaj `"Circuit breaker is open"`) içeren bir `TitanError` fırlatır —
> sınıfı değil kodu kontrol edin.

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

Sunucunun `@Validate({ input: schema })` dekoratörü reddettiğinde, hata
alan düzeyinde ayrıntılar taşır:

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

Hata, tıpkı istemci tarafı hatalar gibi eşleşen `<Field>` altında görünür — özel bir UI yolu gerekmez.

## Yeniden deneme sınıflandırması {#retry-classification}

Akıcı HTTP arayüzünün yeniden deneme mekanizması (`.retry({ ... })` üzerinden `RetryOptions`),
hataları isteğin sunucuya hiç ulaşmadığının kanıtlanabilir olması ile işlenmiş olabileceği
*belirsiz* bir hata arasında sınıflandıran varsayılan bir `shouldRetry` ile gelir.
Belirsiz hatalar **yalnızca çağrıyı `idempotent: true` olarak işaretlediğinizde** yeniden denenir;
böylece bir mutasyon asla sessizce yeniden yürütülmez:

| Hata | Varsayılan olarak yeniden denenir mi? | Neden |
| ---- | :-----------------------------------: | ----- |
| Bağlantı reddi / DNS / erişilemez | ✓ | İstek kanıtlanabilir biçimde sunucuya hiç ulaşmadı |
| `429 TOO_MANY_REQUESTS` | yalnızca `idempotent` ise | Bir işleyici veya çağrı sonrası kanca yazma işlemini onayladıktan sonra `429` döndürebilir; `Retry-After` (`retryDelayFloorMs`) değerine uyar |
| Bağlantı sıfırlama / zaman aşımı | yalnızca `idempotent` ise | Belirsiz — işlenmiş olabilir |
| `5xx` (sunucu) / `408` | yalnızca `idempotent` ise | Belirsiz |
| `SERVICE_UNAVAILABLE` / `REQUEST_TIMEOUT` / `INTERNAL_ERROR` | yalnızca `idempotent` ise | Belirsiz |
| Diğer `4xx` (`400`/`403`/`404`/`409`/`422`) | ✗ | Deterministik istemci hatası — değişmeyecektir |
| `TypeError` / `ReferenceError` | ✗ | Programlama hatası |
| `401 UNAUTHORIZED` | özel | Bir kimlik doğrulama hatası ara katmanı belirteci yeniler ve bir kez yeniden çağırır (yeniden denemeden ayrıdır) |

Aktarım `responseStatus` değeri (mevcut olduğunda), yeniden denemeleri sınıflandırırken
çözümlenen hata kodlarına göre önceliklidir ve `maxDelay` veya `2_147_483_647` ms değerini aşan
herhangi bir `Retry-After` gecikmesi süresiz beklemek yerine hemen reddedilir.

Özel bir `shouldRetry` geçidi tamamen geçersiz kılar — karar tamamen size aittir
(imza `(error, attempt) => boolean | Promise<boolean>`):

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

Devre kesici bir ara katman (middleware) **değildir** — `CircuitBreakerOptions` ile
yapılandırılmış bir `RetryManager` (akıcı HTTP arayüzü) üzerinde yaşar:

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

Kesici **her denemeden önce** kontrol edilir: açık olduğu sürece
çağrılar hızlı başarısız olur — `RetryManager`, isteği denemeden
`code: ErrorCode.SERVICE_UNAVAILABLE` (mesaj `"Circuit breaker is open"`)
ile bir `TitanError` fırlatır. `cooldownTime` sonrasında tek bir yoklama çalışır;
başarı kesiciyi kapatır. `CircuitOpenError` diye bir sınıf yoktur — koda göre eşleştirin.

## Hata UI örüntüleri {#error-ui-patterns}

### Satır içi form hataları (mutasyonlar) {#inline-form-errors-mutations}

`FormAlert` mesajı **children** olarak alır — bir `error` prop'u yoktur.
Bu ayrım göründüğünden daha önemlidir: bileşen bağlantısını kesmek (unmount) yerine
boş children ile render olur (böylece koşullu bir yuva düzen kaymasına yol açmaz) ve
kendisini `role="alert"`, `aria-live="assertive"` ve `aria-atomic="true"` ile duyurur.
Bu nedenle hata nesnesini var olmayan bir prop'a geçirmek, ekran okuyucunun boş olarak
duyurduğu bir uyarı üretir — hatanın olması gereken yerde sessizlik oluşur.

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

### Sayfa düzeyinde hata (sorgu hatası) {#page-level-error-query-failure}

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

### Bildirim / Toast (arka plan hatası) {#toast-background-failure}

```tsx
const save = useMutation({
  onError: (error) => {
    toast.error(`Save failed: ${error instanceof TitanError ? error.message : 'unknown'}`);
  },
});
```

**Arka plan olayları** (otomatik kaydetme başarısız oldu, webhook hata verdi) için toast'ları;
birincil içerik için sayfa düzeyinde kartları; form gönderimleri için satır içi uyarıları kullanın.

## Hata sınırları {#error-boundaries}

Senkron render hataları için (düzgün veri çekme ile nadirdir):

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

Sınır yalnızca **render zamanı** hatalarını yakalar — asenkron hatalar
standart `useQuery` `error` akışından geçer.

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

Ölçülü kullanın — çoğu hata bağlamın daha zengin olduğu çağrı noktasında ele alınmalıdır.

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

Gürültüyü filtreleyin — `NOT_FOUND` veya `UNAUTHORIZED` hatalarını raporlamayın,
bunlar yazılım hatası değildir.

## Karşıt örüntüler {#anti-patterns}

- **`Error`'ı genel olarak yakalamak.** Tipli kimliği kaybeder;
  her zaman `instanceof TitanError` kontrolü yapın.
- **Her hatayı "Something went wrong" mesajına eşlemek.** Kullanıcılar
  eyleme geçirilebilir bilgi alamaz; `code` değerini kontrol edin ve buna göre yönlendirin.
- **`4xx` üzerinde yeniden deneme yapmak.** İşe yaramaz; kullanıcının tüm
  sabrını tüketir.
- **İstemci tarafında tam `TitanError` ayrıntılarını günlüğe kaydetmek.** Sunucu
  ayrıntıları hassas olabilir; `code` + `message` kaydedin.
- **Kayıt etmeden özel hata sınıfları fırlatmak.**
  Aktarım biçimi yalnızca alıcının bildiği sınıfları korur;
  uygulamaya özgü hatalar için `TitanError`'ı genişletin ve her iki
  tarafın da aynı tanımı içe aktardığından emin olun.
- **`useQuery` için hata UI'ı olmaması.** Kullanıcılar arka uç hatasında
  sonsuz bir yükleme göstergesi görür; her zaman `isError` durumunu ele alın.

## En iyi uygulamalar {#best-practices}

- **`message` üzerinde değil `code` üzerinde dallanın.** Mesajlar
  insanlar tarafından okunabilir; kodlar ise kararlıdır.
- **Alan düzeyindeki hataları alanların yanında**, form düzeyindeki
  hataları formun üzerinde, geçici/arka plan hatalarını toast'larda gösterin.
- **Genel raporlama için `sentryMiddleware`'i bir kez bağlayın**;
  UI'ı çağrı noktalarının yönetmesine izin verin.
- **Yeniden denemeyi devre kesici ile eşleştirin.** Yeniden denemelerin
  sorunlu bir arka uçtaki hata yükünü artırmaması için `RetryManager`'ı
  `circuitBreaker` ile yapılandırın.
- **İdempotent çağrıları `idempotent: true` olarak işaretleyin.** Varsayılan
  akıcı yeniden deneme, belirsiz hataları (`429`, `5xx`, `408`, sıfırlama,
  zaman aşımı) yalnızca idempotent çağrılar için yeniden dener — mutasyonlar güvende kalır.
- **`TOO_MANY_REQUESTS` üzerinde `Retry-After` başlığına uyun** — akıcı
  `RetryManager` bunu otomatik olarak okur; kendi yeniden deneme döngünüzü
  yazıyorsanız bunu manuel olarak yapın.

## Ayrıca bkz. {#see-also}

- [Titan / Hata kataloğu](../../titan/modules/errors-catalog.mdx) — eksiksiz sunucu tarafı hata referansı
- [Tarayıcı istemcisi / Akıcı HTTP arayüzü](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — akıcı yeniden deneme ve devre kesme
- [Ara katman / Ara katman değil](./middleware.md#not-middleware) — yeniden deneme/önbellek/devre kesmenin neden ara katman olmadığı
- [Kimlik doğrulama / 401 işleme](./auth.md#auto-refresh-flow)
