---
sidebar_position: 5
id: "tr/frontend/netron/middleware"
slug: "/tr/docs/frontend/netron/middleware"
title: "Ara Katman (Middleware)"
description: "Üç aşamalı ara katman hattı, yerleşik ara katmanlar ve özel ara katmanlar."
locale: "tr"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "18ff2a1c752fa0cf"
---

# Ara Katman (Middleware) {#middleware}

Ara katman hattı, her RPC çağrısının etrafında çalışır —
kimlik doğrulama, günlükleme, zamanlama, hata dönüştürme, CSRF, özel kancalar.
Üç aşamadan oluşur ve her aşama kendi içinde önceliklendirilir.

`@omnitron-dev/netron-browser` içindeki ara katmanlar, **`MiddlewareFunction` döndüren
fabrika fonksiyonlarıdır** — ara katman sınıfları yoktur. Bunları bir `HttpClient` veya
`WebSocketClient` üzerine kaydedersiniz (`NetronClient` üzerine değil — bkz.
[Ara katman kaydetme](#registering-middleware)).

## Üç aşamalı hat {#three-stage-pipeline}

```mermaid
flowchart LR
  Inv["client.invoke(...)"] --> Pre[pre-request stage]
  Pre --> Send[transport.send]
  Send -- ok --> Post[post-response stage]
  Send -- throws --> Err[error stage]
  Post --> Out[return value]
  Err --> Out
```

| Aşama | Sabit | Çalışma zamanı | Tipik kullanımlar |
| ----- | ----- | -------------- | ----------------- |
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | Taşıma çağrısından önce | Kimlik doğrulama başlığı ekleme, CSRF belirteci ekleme, zamanlamayı başlatma |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | Başarılı taşıma çağrısından sonra | Yanıtı günlükleme/ölçme, yanıt başlıklarını okuma |
| `error` | `MiddlewareStage.ERROR` | Taşıma katmanı hata fırlattıktan sonra | Belirteç yenileyip yeniden deneme (kimlik doğrulama), hataları dönüştürme |

Bir aşama içinde daha düşük `priority` değeri önce çalışır (varsayılan `100`).
`error` aşaması hata ara katmanlarınızı çalıştırır; HTTP taşıma katmanında,
kimlik doğrulama yeniden denemesi sinyali veren bir ara katman
isteğin tam olarak **bir** kez yeniden gönderilmesini tetikler (bkz.
[`createAuthErrorMiddleware`](#createautherrormiddleware)).

> Yeniden deneme (retry), önbellekleme (caching) ve devre kesici (circuit-breaking)
> bu pakette ara katman **değildir** — bkz. [Ara katman olmayanlar](#not-middleware).

## Ara katman yapısı {#middleware-shape}

Bir ara katman sade bir fonksiyondur: `(ctx, next) => …`. Zincirin geri
kalanını çalıştırmak için `await next()` çağrısı yapın.

```typescript
import type {
  MiddlewareFunction,
  ClientMiddlewareContext,
} from '@omnitron-dev/netron-browser';

// type MiddlewareFunction =
//   (ctx: ClientMiddlewareContext, next: () => Promise<void>)
//     => Promise<void> | void;

const myMiddleware: MiddlewareFunction = async (ctx, next) => {
  // ...before
  await next();
  // ...after
};
```

Bağlam (`ClientMiddlewareContext`):

```typescript
interface ClientMiddlewareContext {
  service: string;
  method: string;
  args: any[];

  request?: {
    headers?: Record<string, string>;
    timeout?: number;
    metadata?: Record<string, any>;
    credentials?: RequestCredentials; // cookie/hybrid mode → 'include'
  };

  response?: {
    data?: any;
    headers?: Record<string, string>;
    metadata?: Record<string, any>;
  };

  error?: Error;                       // populated in the error stage

  timing: {
    start: number;
    end?: number;
    middlewareTimes: Map<string, number>;
  };

  metadata: Map<string, any>;          // shared state across middleware
  skipRemaining?: boolean;             // set to short-circuit the chain
  transport: 'http' | 'websocket';
}
```

Ara katman bazlı yapılandırma (`MiddlewareConfig`, `name` dışında tümü isteğe bağlıdır):

```typescript
interface MiddlewareConfig {
  name: string;                                       // for metrics/debug
  priority?: number;                                  // default 100; lower runs first
  condition?: (ctx: ClientMiddlewareContext) => boolean;
  onError?: (error: Error, ctx: ClientMiddlewareContext) => void;
  services?: string[] | RegExp;                       // restrict to services
  methods?: string[] | RegExp;                        // restrict to methods
}
```

## Ara katman kaydetme {#registering-middleware}

`client.use(middleware, config?, stage?)` bir ara katman kaydeder ve
`this` döndürür (zincirlenebilir). `HttpClient` ve `WebSocketClient` üzerinde
kullanılabilir. `stage` varsayılan olarak `MiddlewareStage.PRE_REQUEST` değerini alır.

```typescript
import { HttpClient } from '@omnitron-dev/netron-browser/client';
import {
  createAuthMiddleware,
  createLoggingMiddleware,
  StorageTokenProvider,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser';

const client = new HttpClient({ url: 'https://api.example.com' });

client
  .use(createAuthMiddleware({
    tokenProvider: new StorageTokenProvider(localStorage, 'token'),
  }))
  .use(createLoggingMiddleware({ logRequestPayload: true }));
```

Alternatif olarak hattı önceden oluşturup parametre olarak geçebilirsiniz.
`middleware` seçeneği **tek** bir `IMiddlewareManager` (`MiddlewarePipeline`
örneği) alır — **bir dizi değildir**:

```typescript
import {
  MiddlewarePipeline,
  createLoggingMiddleware,
  createTimingMiddleware,
} from '@omnitron-dev/netron-browser';

const pipeline = new MiddlewarePipeline();
pipeline.use(createLoggingMiddleware());
pipeline.use(createTimingMiddleware());

const client = new HttpClient({
  url: 'https://api.example.com',
  middleware: pipeline,
});
```

**`createClient()` / `NetronClient` üzerinde `middleware` seçeneği yoktur.**
Üst düzey `createClient()` / `NetronClient` API'si **hiçbir** `middleware` seçeneği
sunmaz. Ara katman kaydetmek için doğrudan bir `HttpClient` veya `WebSocketClient`
oluşturun ve `.use(...)` (veya yukarıdaki `middleware` hat seçeneğini) kullanın.

## Yerleşik ara katmanlar {#built-in-middleware}

Fabrikaların çoğu paket kökünden (`@omnitron-dev/netron-browser`) içe aktarılabilir.
İki kimlik doğrulama **hata** yardımcısı yalnızca `/middleware` alt yolunda bulunur —
bunlar ilgili bölümlerde belirtilmiştir.

### `createAuthMiddleware` {#createauthmiddleware}

**pre-request** aşamasında giden isteklere kimlik doğrulama belirtecini ekler.
`tokenProvider` zorunludur; diğer tüm seçenekler isteğe bağlıdır.
T#176 çerez modu için bir `transport` stratejisi (bearer / cookie / hybrid)
sağlanabilir; belirtilmezse eski `headerName` / `tokenPrefix` seçeneklerinden
bir bearer taşıma stratejisi sentezlenir.

```typescript
import {
  createAuthMiddleware,
  StorageTokenProvider,
  SimpleTokenProvider,
} from '@omnitron-dev/netron-browser';

client.use(createAuthMiddleware({
  tokenProvider: new StorageTokenProvider(localStorage, 'access_token'),
  // headerName:  'Authorization',  // default
  // tokenPrefix: 'Bearer ',        // default
  skipServices: ['public'],
  skipMethods:  ['auth@1.0.0.signin'],
}));
```

| Seçenek | Varsayılan | Notlar |
| ------- | ---------- | ------ |
| `tokenProvider` | — | **Zorunlu.** `{ getToken(): string \| null \| Promise<string \| null>; getTokenType?(): string }` |
| `transport` | bearer (sentezlenir) | `IClientTokenTransport` stratejisi; cookie/hybrid `credentials: 'include'` ayarlar |
| `headerName` | `'Authorization'` | Eski yalnızca-bearer ayarı; `transport` verildiğinde yoksayılır |
| `tokenPrefix` | `'Bearer '` | Eski yalnızca-bearer ayarı; `transport` verildiğinde yoksayılır |
| `skipServices` | `[]` | Atlanacak servis adları |
| `skipMethods` | `[]` | Atlanacak `service.method` çiftleri |

Belirteç sağlayıcı yardımcıları:

- `SimpleTokenProvider(token | () => string | null)` — statik bir string veya
  getter fonksiyonunu sarmalar.
- `StorageTokenProvider(storage, key)` — `localStorage` / `sessionStorage` üzerinden okur.

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> **`/middleware` alt yolundan** içe aktarın —
> `@omnitron-dev/netron-browser/middleware`. Bu iki yardımcı paket kökünden
> yeniden dışa aktarılmaz.

Kimlik doğrulama hatalarını ele alan bir **error** aşaması ara katmanıdır: 401
durumunda `AuthenticationClient` aracılığıyla belirteci yeniler ve yeniden deneme
sinyali verir (HTTP taşıma katmanı isteği bir kez yeniden gönderir); 403 ve 429
durumları geri çağrılar (callback) üzerinden yüzeye çıkarılır. Bunu `ERROR` aşamasına kaydedin.

```typescript
import { AuthenticationClient } from '@omnitron-dev/netron-browser';
import {
  createAuthErrorMiddleware,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser/middleware';

const authClient = new AuthenticationClient({ autoRefresh: true });

client.use(
  createAuthErrorMiddleware({
    authClient,
    onSessionExpired: () => { window.location.href = '/login'; },
    onAccessDenied:   (details) => showNotification(details),
    onRateLimited:    (retryAfter) => warn(`Retry after ${retryAfter}s`),
    maxRetries: 1,
  }),
  { name: 'auth-error-handler', priority: 10 },
  MiddlewareStage.ERROR,
);
```

| Seçenek | Varsayılan | Notlar |
| ------- | ---------- | ------ |
| `authClient` | — | **Zorunlu.** Yenileme için kullanılan `AuthenticationClient` |
| `onSessionExpired` | — | 401 durumunda yenileme başarısız olduğunda çağrılır |
| `onAccessDenied` | — | 403 durumunda `{ service, method, userId?, requiredPermissions?, details? }` ile çağrılır |
| `onRateLimited` | — | 429 durumunda `retryAfter` saniye değeriyle çağrılır |
| `maxRetries` | `1` | Maksimum yenile-ve-yeniden-dene deneme sayısı |
| `retryStatusCodes` | `[401]` | Yenileme + yeniden denemeyi tetikleyen durum kodları |
| `emitEvents` | `true` | Kimlik doğrulama istemcisinde olay yayınla |

Ayrıca bir kısayol da mevcuttur:

```typescript
import { createSimpleAuthErrorMiddleware } from '@omnitron-dev/netron-browser/middleware';

client.use(
  createSimpleAuthErrorMiddleware(authClient, {
    onSessionExpired: () => { window.location.href = '/login'; },
  }),
  undefined,
  MiddlewareStage.ERROR,
);
```

`/middleware` alt yolu ayrıca `errorStatus(error)`, `isAuthError(error)` ve
`isRateLimitError(error)` sınıflandırma yardımcılarını (`errorStatus` ve
`isAuthError`, `@omnitron-dev/prism/netron` paketinden de yeniden dışa aktarılır)
ve `emitEvents: true` olduğunda yayınlanan `AuthErrorEvents` olay adı sabitlerini
dışa aktarır.

### `createLoggingMiddleware` {#createloggingmiddleware}

İstekleri, yanıtları ve hataları günlüğe kaydeder. `next()` etrafındaki her üç
aşamayı da sarar.

```typescript
import {
  createLoggingMiddleware,
  ConsoleLogger,
} from '@omnitron-dev/netron-browser';

client.use(createLoggingMiddleware({
  logger: new ConsoleLogger('[netron]'),
  logRequestPayload:  true,
  logResponsePayload: false,
}));
```

| Seçenek | Varsayılan | Notlar |
| ------- | ---------- | ------ |
| `logger` | `new ConsoleLogger()` | Herhangi bir `Logger` (`debug`/`info`/`warn`/`error`) |
| `requestLogLevel` | `'info'` | `LogLevel` |
| `responseLogLevel` | `'info'` | `LogLevel` |
| `errorLogLevel` | `'error'` | `LogLevel` |
| `logRequestPayload` | `false` | `ctx.args` değerini dahil eder — üretim ortamında kaçının |
| `logResponsePayload` | `false` | `ctx.response.data` değerini dahil eder |
| `skipServices` / `skipMethods` | `[]` | Atlama listeleri |

Ayrıca dışa aktarılanlar: `Logger` arayüzü, `ConsoleLogger` sınıfı ve
`LogLevel` türü.

### `createTimingMiddleware` {#createtimingmiddleware}

`performance` API'si aracılığıyla çağrı süresini ölçer, bir toplayıcıya
kaydeder ve yavaş çağrıları işaretleyebilir.

```typescript
import {
  createTimingMiddleware,
  InMemoryMetricsCollector,
} from '@omnitron-dev/netron-browser';

const collector = new InMemoryMetricsCollector(1000);

client.use(createTimingMiddleware({
  collector,
  slowThreshold: 1000,
  onSlowRequest: (m) => console.warn('slow', m.service, m.method, m.duration),
  onMeasure:     (m) => analytics.record(m),
}));

collector.getAverageDuration('users', 'findById');
collector.getSlowestCalls(10);
```

| Seçenek | Varsayılan | Notlar |
| ------- | ---------- | ------ |
| `collector` | — | `MetricsCollector`; `InMemoryMetricsCollector` sağlanmıştır |
| `onMeasure` | — | Her çağrı için `(metrics: PerformanceMetrics) => void` |
| `slowThreshold` | — | Yavaş çağrı geri çağrısı için ms cinsinden eşik değeri |
| `onSlowRequest` | console.warn | `duration > slowThreshold` olduğunda çağrılır |
| `skipServices` / `skipMethods` | `[]` | Atlama listeleri |

Ayrıca dışa aktarılanlar: `MetricsCollector` / `PerformanceMetrics` türleri ve
`InMemoryMetricsCollector` (paket kökü). Yayınlanan `performance.measure`
kayıtlarını gözlemlemek için `createPerformanceObserver(cb)` fonksiyonu da mevcuttur;
ancak paket kökünden değil yalnızca `/middleware` alt yolundan
(`@omnitron-dev/netron-browser/middleware`) dışa aktarılır.

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

Fırlatılan hataları tutarlı bir `NormalizedError` yapısına dönüştüren ve
(isteğe bağlı olarak) hata kodlarını kullanıcıya yönelik mesajlarla eşleyen bir
**error** aşaması ara katmanıdır.

```typescript
import {
  createErrorTransformMiddleware,
  CommonErrorMessages,
} from '@omnitron-dev/netron-browser';

client.use(createErrorTransformMiddleware({
  errorMessages: CommonErrorMessages,
  includeStack:  false,
  onError: (normalized) => Sentry.captureException(normalized),
}));
```

| Seçenek | Varsayılan | Notlar |
| ------- | ---------- | ------ |
| `transformer` | `defaultErrorTransformer` | `(error, { service, method, transport }) => NormalizedError \| Error` |
| `onError` | — | Normalleştirilmiş hata ile çağrılır |
| `includeStack` | `true` | `error.stack` bilgisini dahil et |
| `includeContext` | `true` | `service` / `method` bilgisini dahil et |
| `errorMessages` | `{}` | Hata kodu → mesaj eşlemesi |
| `skipServices` / `skipMethods` | `[]` | Atlama listeleri |

Ayrıca dışa aktarılanlar: `defaultErrorTransformer`, `CommonErrorMessages`
ve `isRetryableError`, `isClientError`, `isServerError` tür koruyucuları.

### `createCsrfMiddleware` {#createcsrfmiddleware}

Çerez modu kimlik doğrulaması (T#176) için istek öncesi (pre-request) ara katmanıdır.
CSRF çerezini okur ve `X-CSRF-Token` başlığında yansıtır (double-submit).
Tarayıcı dışında veya çerez ayarlanmadan önce işlem yapmaz (no-op).

```typescript
import { createCsrfMiddleware } from '@omnitron-dev/netron-browser';

client.use(createCsrfMiddleware({
  // cookieName: 'omni_csrf',   // default
  // headerName: 'X-CSRF-Token', // default
  skipMethods: ['auth@1.0.0.signin', 'auth@1.0.0.refresh'],
}));
```

| Seçenek | Varsayılan | Notlar |
| ------- | ---------- | ------ |
| `cookieName` | `'omni_csrf'` | Okunacak CSRF çerezi |
| `headerName` | `'X-CSRF-Token'` | Yansıtılacağı başlık |
| `skipMethods` | `[]` | Sunucunun muaf tuttuğu `service.method` çiftleri |

Çerez belirteç taşıma stratejisini kullanırken bunu `createAuthMiddleware` ile
birlikte kaydedin; bearer modunda buna gerek yoktur.

## Özel ara katmanlar {#custom-middleware}

Her `(ctx, next)` fonksiyonu çalışır. `next()` öncesinde `ctx.request.headers`
üzerinden okuma/yazma yapın; sonrasında `ctx.response` / `ctx.error` değerlerini inceleyin.

```typescript
import type { MiddlewareFunction } from '@omnitron-dev/netron-browser';

const tenantMiddleware: MiddlewareFunction = async (ctx, next) => {
  if (!ctx.request) ctx.request = {};
  if (!ctx.request.headers) ctx.request.headers = {};
  ctx.request.headers['X-Tenant-ID'] = getCurrentTenant();
  await next();
};

client.use(tenantMiddleware, { name: 'tenant', priority: 50 });
```

### Yararlı kalıplar {#useful-patterns}

**Önbellek isabetinde taşıma katmanını atlama** (`skipRemaining` ayarlayın ve
`ctx.response` alanını doldurun):

```typescript
const cacheReadMiddleware: MiddlewareFunction = async (ctx, next) => {
  const key = `${ctx.service}.${ctx.method}:${JSON.stringify(ctx.args)}`;
  const hit = memoryCache.get(key);
  if (hit !== undefined) {
    ctx.response = { data: hit };
    ctx.skipRemaining = true;     // short-circuits the chain
    return;                        // do not call next()
  }
  await next();
};
```

**Sentry için hata etiketleme** (`ERROR` aşamasına kaydedin):

```typescript
import { MiddlewareStage } from '@omnitron-dev/netron-browser';

const sentryMiddleware: MiddlewareFunction = async (ctx, next) => {
  try {
    await next();
  } catch (error) {
    Sentry.withScope((scope) => {
      scope.setTag('rpc.service', ctx.service);
      scope.setTag('rpc.method',  ctx.method);
      scope.setContext('rpc', { args: ctx.args });
      Sentry.captureException(error);
    });
    throw error;                   // re-throw
  }
};

client.use(sentryMiddleware, { name: 'sentry', priority: 200 }, MiddlewareStage.ERROR);
```

**Yapılandırma üzerinden belirli servislerle/metotlarla sınırlandırma**:

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /\.(create|update|delete)$/,
});
```

## Sıralama kuralları {#ordering-rules}

Bir aşama içinde daha düşük `priority` değeri önce çalışır (varsayılan `100`).
Servis ve metot kapsamlı ara katmanlar küresel ara katmanlarla birleştirilir ve
tüm küme önceliğe göre yeniden sıralanır. Tipik bir sıralama:

| Aşama | Öncelik | Ara katman | Nedeni |
| ----- | ------- | ---------- | ------ |
| pre-request | 10 | Auth | Taşıma çağrısından önce belirteç ekle |
| pre-request | 20 | CSRF | CSRF başlığı ekle (çerez modu) |
| pre-request | 30 | Timing (start) | Çağrıyı zaman aralığına al |
| pre-request | 50 | Tenant / context | Diğer istek öznitelikleri |
| post-response | 30 | Logging | Son günlük kaydı |
| post-response | 50 | Timing (record) | Gecikmeyi kaydet |
| error | 10 | Auth error handler | 401 durumunda yenile + yeniden dene |
| error | 100 | Error transform | Fırlatılan hatayı normalleştir |
| error | 200 | Sentry | Raporla, ardından hatayı yeniden fırlat |

## Ara katman olmayanlar {#not-middleware}

Ara katman gibi *görünen* bazı yetenekler bu paketin başka yerlerinde
yapılandırılır — bunlar için ara katman fabrikaları aramayın.

### Yeniden deneme (Retry) — bir `HttpClient` seçeneği {#retry--an-httpclient-option}

İstek yeniden denemesi ara katman **değildir**. Bu, yerleşik bir `HttpClient`
seçeneğidir: `retry: true` ve `maxRetries` ayarlarını yapın. Geri çekilme (backoff)
üsteldir (`2^n × 1000ms`) ve yalnızca **HTTP taşıma katmanı** için geçerlidir.

```typescript
const client = new HttpClient({
  url: 'https://api.example.com',
  retry: true,
  maxRetries: 3,   // default 3 when retry is enabled
});
```

Tüm istemci seçenekleri için [Tarayıcı istemcisi](./browser.md) belgesine bakın.

### Devre kesici (Circuit-breaking) ve önbellekleme — akıcı (fluent) HTTP arayüzü {#circuit-breaking--caching--the-fluent-http-interface}

Devre kesici ve yanıt önbellekleme, ara katman hattında değil **gelişmiş akıcı
HTTP arayüzünde** (`HttpRemotePeer` / `FluentInterface`, `@omnitron-dev/netron-http-core`
ile aynı yüzey) yer alır:

- **Önbellekleme** — `HttpCacheManager`, `CacheOptions` (ve çağrı bazlı `.cache({ ... })`
  akıcı oluşturucusu).
- **Devre kesici** — `CircuitBreakerOptions`.
- **Akıcı yeniden deneme** — `attempts` alanına sahip `RetryOptions`
  (ör. `.retry({ attempts: 3 })`). Bu `attempts` alanının *akıcı* yeniden deneme
  seçeneği olduğunu unutmayın — yukarıdaki `HttpClient` `retry`/`maxRetries`
  seçenekleriyle ilgisizdir ve bir yeniden deneme ara katmanı yoktur.

Bunlar gelişmiş kullanım için paket kökünden dışa aktarılır (`HttpCacheManager`,
`RetryManager`, `FluentInterface`, `CircuitBreakerOptions`, `CacheOptions`,
`RetryOptions`). Burada değil, akıcı arayüz bölümünde belgelenmişlerdir.

## En iyi uygulamalar {#best-practices}

- **Her zaman `await next()` çağırın.** İşlemi beklemeden sürdürmek yürütme düzenini aksatır; yanıt veya hata bilgisi kaybolur.
- **Yazmadan önce `ctx.request.headers` alanını başlatın.** Her ikisi de `undefined` olabilir (`ctx.request ??= {}; ctx.request.headers ??= {}`).
- **Gerçekten kurtarmıyorsanız hata ara katmanlarında hatayı yeniden fırlatın** — hatayı yutmak arızaları gizler.
- **Ara katmanlarınıza ad verin.** `config.name`, hattın ara katman bazlı metriklerinde (`getMetrics()`) görünür.
- **Üretim ortamında yük (payload) verilerini günlüğe kaydetmeyin.** `logRequestPayload` seçeneğini kapalı tutun veya hassas çağrılar için `skipServices` / `skipMethods` kullanın.

## Ayrıca bakınız {#see-also}

- [Tarayıcı istemcisi](./browser.md) — `retry` / `maxRetries` dahil `HttpClient` seçenekleri
- [Kimlik doğrulama](./auth.md) — `AuthenticationClient`, belirteç taşıyıcıları, çerez modu
- [Hata yönetimi](./errors.md) — hata türleri ve kodları
- [Taşıma katmanları](./transports.md) — ara katmanın sarmaladığı yapılar
