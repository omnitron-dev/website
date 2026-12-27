---
sidebar_position: 5
id: "tr/frontend/netron/middleware"
slug: "/tr/docs/frontend/netron/middleware"
title: "Ara Yazılım (Middleware)"
description: "Üç aşamalı ara yazılım ardışık düzeni, yerleşik ara yazılımlar ve özel ara yazılım geliştirme."
locale: "tr"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "3e036e78e9d56e14"
---

# Ara Yazılım (Middleware) {#middleware}

Ara yazılım ardışık düzeni (middleware pipeline) her RPC çağrısı etrafında
çalışır — kimlik doğrulama, günlükleme (logging), zamanlama, hata
dönüştürme, CSRF ve özel kancalar (hooks) için kullanılır. Her biri kendi
içinde önceliklendirilmiş üç aşamadan oluşur.

`@omnitron-dev/netron-browser` içindeki ara yazılımlar, **bir
`MiddlewareFunction` döndüren fabrika (factory) işlevleridir** — ara
yazılım sınıfları yoktur. Bunları `HttpClient` veya `WebSocketClient`
üzerine kaydedersiniz (`NetronClient` üzerine değil — bkz.
[Ara yazılım kaydetme](#registering-middleware)).

## Üç aşamalı ardışık düzen {#three-stage-pipeline}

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
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | Aktarım (transport) çağrısından önce | Kimlik doğrulama başlığı ekle, CSRF belirteci ekle, zamanlamayı başlat |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | Başarılı aktarım çağrısından sonra | Yanıtı günlüğe kaydet/ölç, yanıt başlıklarını oku |
| `error` | `MiddlewareStage.ERROR` | Aktarım hata fırlattıktan sonra | Belirteci yenile ve yeniden dene (kimlik doğrulama), hataları dönüştür |

Bir aşama içinde daha düşük `priority` değeri daha önce çalışır (varsayılan
`100`). Hata aşaması hata ara yazılımlarınızı çalıştırır; HTTP aktarımında,
kimlik doğrulama yeniden denemesi sinyali veren bir ara yazılım isteğin
tam olarak **bir** kez yeniden gönderilmesini tetikler (bkz.
[`createAuthErrorMiddleware`](#createautherrormiddleware)).

> Yeniden deneme (retry), önbellekleme ve devre kesme (circuit-breaking) bu
> pakette ara yazılım **değildir** — bkz. [Ara yazılım olmayan özellikler](#not-middleware).

## Ara yazılım yapısı {#middleware-shape}

Bir ara yazılım düz bir işlevdir: `(ctx, next) => …`. Zincirin geri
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

Ara yazılım başına yapılandırma (`MiddlewareConfig`, `name` dışında tümü
isteğe bağlıdır):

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

## Ara yazılım kaydetme {#registering-middleware}

`client.use(middleware, config?, stage?)` bir ara yazılım kaydeder ve
`this` döndürür (zincirlenebilir). `HttpClient` ve `WebSocketClient`
üzerinde kullanılabilir. `stage` varsayılan olarak
`MiddlewareStage.PRE_REQUEST` değerini alır.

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

Alternatif olarak önceden bir ardışık düzen oluşturup parametre olarak
geçebilirsiniz. `middleware` seçeneği **tekil** bir `IMiddlewareManager`
(bir `MiddlewarePipeline` örneği) alır — **bir dizi (array) değildir**:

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

**`createClient()` / `NetronClient` üzerinde ara yazılım seçeneği yoktur.**
Üst düzey `createClient()` / `NetronClient` API'si **hiçbir** ara yazılım
seçeneği sunmaz. Ara yazılım kaydetmek için doğrudan bir `HttpClient`
veya `WebSocketClient` oluşturun ve `.use(...)` (veya yukarıdaki
`middleware` ardışık düzen seçeneğini) kullanın.

## Yerleşik ara yazılımlar {#built-in-middleware}

Fabrika işlevlerinin çoğu paket kökünden (`@omnitron-dev/netron-browser`)
içe aktarılabilir. İki kimlik doğrulama **hata** yardımcısı yalnızca
`/middleware` alt yolunda bulunur — bunlar satır içinde belirtilmiştir.

### `createAuthMiddleware` {#createauthmiddleware}

**pre-request** aşamasında giden isteklere kimlik doğrulama belirtecini
(auth token) ekler. `tokenProvider` zorunludur; diğer her şey isteğe
bağlıdır. T#176 çerez modu (cookie-mode) için bir `transport` stratejisi
(bearer / cookie / hybrid) sağlanabilir; belirtilmezse eski `headerName` /
`tokenPrefix` seçeneklerinden bir bearer aktarımı sentezlenir.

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
| `transport` | bearer (sentezlenmiş) | `IClientTokenTransport` stratejisi; cookie/hybrid `credentials: 'include'` ayarlar |
| `headerName` | `'Authorization'` | Eski yalnızca-bearer ayarı; `transport` verildiğinde yoksayılır |
| `tokenPrefix` | `'Bearer '` | Eski yalnızca-bearer ayarı; `transport` verildiğinde yoksayılır |
| `skipServices` | `[]` | Atlanacak servis adları |
| `skipMethods` | `[]` | Atlanacak `service.method` çiftleri |

Belirteç sağlayıcı (token-provider) yardımcıları:

- `SimpleTokenProvider(token | () => string | null)` — statik bir dizeyi
  veya getter işlevini sarmalar.
- `StorageTokenProvider(storage, key)` — `localStorage` / `sessionStorage`
  üzerinden okur.

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> **`/middleware` alt yolundan** içe aktarın —
> `@omnitron-dev/netron-browser/middleware`. Bu iki yardımcı paket kökünden
> yeniden dışa aktarılmaz.

Kimlik doğrulama hatalarını işleyen bir **error**-aşaması ara yazılımıdır:
401 durumunda `AuthenticationClient` aracılığıyla belirteci yeniler ve
yeniden deneme sinyali verir (HTTP aktarımı isteği bir kez yeniden
gönderir); 403 ve 429 durumları geri çağrılar (callbacks) üzerinden
iletir. Bunu `ERROR` aşamasına kaydedin.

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
| `retryStatusCodes` | `[401]` | Yenileme+yeniden denemeyi tetikleyen durum kodları |
| `emitEvents` | `true` | Kimlik doğrulama istemcisi üzerinde olayları (events) yayınla |

Ayrıca bir kısayol işlevi de vardır:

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

### `createLoggingMiddleware` {#createloggingmiddleware}

İstekleri, yanıtları ve hataları günlüğe kaydeder. `next()` etrafındaki
her üç aşamayı da sarmalar.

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
| `logRequestPayload` | `false` | `ctx.args` içeriğini dahil et — prodüksiyonda kaçının |
| `logResponsePayload` | `false` | `ctx.response.data` içeriğini dahil et |
| `skipServices` / `skipMethods` | `[]` | Atlama listeleri |

Ayrıca `Logger` arayüzü, `ConsoleLogger` sınıfı ve `LogLevel` türü de
dışa aktarılır.

### `createTimingMiddleware` {#createtimingmiddleware}

`performance` API'si üzerinden çağrı süresini ölçer, bir toplayıcıya
(collector) kaydeder ve yavaş çağrıları işaretleyebilir.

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
| `slowThreshold` | — | Yavaş çağrı geri çağrısı için ms eşiği |
| `onSlowRequest` | console.warn | `duration > slowThreshold` olduğunda çağrılır |
| `skipServices` / `skipMethods` | `[]` | Atlama listeleri |

Ayrıca `MetricsCollector` / `PerformanceMetrics` türleri ve
`InMemoryMetricsCollector` (paket kökü) dışa aktarılır. Yayınlanan
`performance.measure` girdilerini gözlemlemek için yalnızca `/middleware`
alt yolundan (`@omnitron-dev/netron-browser/middleware`) dışa aktarılan
`createPerformanceObserver(cb)` işlevi de mevcuttur (paket kökünde yer
almaz).

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

Fırlatılan hataları tutarlı bir `NormalizedError` yapısına dönüştüren ve
(isteğe bağlı olarak) hata kodlarını kullanıcıya dönük mesajlarla
eşleyen bir **error**-aşaması ara yazılımıdır.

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
| `onError` | — | Normalize edilmiş hata ile çağrılır |
| `includeStack` | `true` | `error.stack` bilgisini dahil et |
| `includeContext` | `true` | `service` / `method` bilgisini dahil et |
| `errorMessages` | `{}` | Hata kodu → mesaj eşleme haritası |
| `skipServices` / `skipMethods` | `[]` | Atlama listeleri |

Ayrıca `defaultErrorTransformer`, `CommonErrorMessages` ile
`isRetryableError`, `isClientError` ve `isServerError` koruma (guard)
işlevleri de dışa aktarılır.

### `createCsrfMiddleware` {#createcsrfmiddleware}

Çerez modlu kimlik doğrulama (T#176) için istek öncesi (pre-request) ara
yazılımıdır. CSRF çerezini okur ve `X-CSRF-Token` başlığında yansıtır
(double-submit). Tarayıcı dışında veya çerez henüz ayarlanmadan önce
hiçbir işlem yapmaz (no-op).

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
| `headerName` | `'X-CSRF-Token'` | Değerin yansıtılacağı başlık |
| `skipMethods` | `[]` | Sunucunun muaf tuttuğu `service.method` çiftleri |

Çerez belirteç aktarımını kullanırken bunu `createAuthMiddleware` ile
birlikte kaydedin; bearer modu buna ihtiyaç duymaz.

## Özel ara yazılım {#custom-middleware}

Herhangi bir `(ctx, next)` işlevi çalışır. `next()` öncesinde
`ctx.request.headers` üzerinde okuma/yazma yapın; sonrasında
`ctx.response` / `ctx.error` alanlarını inceleyin.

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

### Faydalı desenler {#useful-patterns}

**Önbellek isabetinde aktarımı atlama** (`skipRemaining` ayarlayın ve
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

**Yapılandırma ile belirli servislere/yöntemlere kısıtlama**:

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /\.(create|update|delete)$/,
});
```

## Sıralama kuralları {#ordering-rules}

Bir aşama içinde daha düşük `priority` değeri daha önce çalışır (varsayılan
`100`). Servis ve yöntem kapsamlı ara yazılımlar küresel ara yazılımlarla
birleştirilir ve tüm küme önceliğe göre yeniden sıralanır. Tipik bir
sıralama:

| Aşama | Öncelik | Ara yazılım | Neden |
| ----- | ------- | ----------- | ----- |
| pre-request | 10 | Auth | Aktarımdan önce belirteci ekle |
| pre-request | 20 | CSRF | CSRF başlığını ekle (çerez modu) |
| pre-request | 30 | Timing (başlat) | Çağrıyı çevreleyerek ölç |
| pre-request | 50 | Tenant / context | Diğer istek öznitelikleri |
| post-response | 30 | Logging | Son günlük kaydı |
| post-response | 50 | Timing (kaydet) | Gecikmeyi kaydet |
| error | 10 | Auth error handler | 401 durumunda yenile + yeniden dene |
| error | 100 | Error transform | Fırlatılan hatayı normalize et |
| error | 200 | Sentry | Raporla, ardından hatayı yeniden fırlat |

## Ara yazılım olmayan özellikler {#not-middleware}

Ara yazılım gibi *görünen* bazı yetenekler bu pakette başka yerlerde
yapılandırılır — bunlar için ara yazılım fabrikaları aramayın.

### Yeniden deneme — bir `HttpClient` seçeneği {#retry--an-httpclient-option}

İstek yeniden denemesi ara yazılım **değildir**. Yerleşik bir
`HttpClient` seçeneğidir: `retry: true` ve `maxRetries` ayarlarını yapın.
Geri çekilme (backoff) üsteldir (`2^n × 1000ms`) ve **yalnızca HTTP
aktarımı** için geçerlidir.

```typescript
const client = new HttpClient({
  url: 'https://api.example.com',
  retry: true,
  maxRetries: 3,   // default 3 when retry is enabled
});
```

Tüm istemci seçenekleri için [Tarayıcı istemcisi](./browser.md) sayfasına
bakın.

### Devre kesme ve önbellekleme — akıcı HTTP arayüzü {#circuit-breaking--caching--the-fluent-http-interface}

Devre kesme (circuit-breaking) ve yanıt önbellekleme, ara yazılım
ardışık düzeninde değil, **gelişmiş akıcı (fluent) HTTP arayüzünde**
(`HttpRemotePeer` / `FluentInterface`, `@omnitron-dev/netron-http-core` ile
aynı yüzey) yer alır:

- **Önbellekleme** — `HttpCacheManager`, `CacheOptions` (ve çağrı başına
  `.cache({ ... })` akıcı oluşturucusu).
- **Devre kesme** — `CircuitBreakerOptions`.
- **Akıcı yeniden deneme** — `attempts` alanına sahip `RetryOptions`
  (ör. `.retry({ attempts: 3 })`). Bu `attempts` alanının *akıcı* yeniden
  deneme seçeneği olduğuna dikkat edin — yukarıdaki `HttpClient`
  `retry`/`maxRetries` seçenekleriyle ilgisizdir ve yeniden deneme ara
  yazılımı yoktur.

Bunlar gelişmiş kullanım için paket kökünden dışa aktarılır
(`HttpCacheManager`, `RetryManager`, `FluentInterface`,
`CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`). Burada değil,
akıcı arayüzle birlikte belgelenirler.

## En iyi uygulamalar {#best-practices}

- **Her zaman `await next()` çağırın.** Beklemeden devam etmek
  (fire-and-forget) yürütme sırasını aksatır ve yanıt ya da hata
  bilgisinin kaybolmasına yol açar.
- **Yazmadan önce `ctx.request.headers` alanını başlatın.** Her ikisi de
  `undefined` olabilir (`ctx.request ??= {}; ctx.request.headers ??= {}`).
- **Gerçekten kurtarmıyorsanız hata ara yazılımında hatayı yeniden fırlatın**
  — hatayı yutmak arızaları gizler.
- **Ara yazılımınıza ad verin.** `config.name`, ardışık düzenin ara
  yazılım başına metriklerinde (`getMetrics()`) görünür.
- **Prodüksiyonda yük (payload) günlüğe kaydetmeyin.** `logRequestPayload`
  seçeneğini kapalı tutun veya hassas çağrılar için `skipServices` /
  `skipMethods` kullanın.

## Ayrıca bkz. {#see-also}

- [Tarayıcı istemcisi](./browser.md) — `retry` / `maxRetries` dahil `HttpClient` seçenekleri
- [Kimlik doğrulama](./auth.md) — `AuthenticationClient`, belirteç aktarımları, çerez modu
- [Hata yönetimi](./errors.md) — hata türleri ve kodları
- [Aktarım katmanları](./transports.md) — ara yazılımın neleri sarmaladığı
