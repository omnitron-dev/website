---
sidebar_position: 5
id: "tr/frontend/netron/middleware"
slug: "/tr/docs/frontend/netron/middleware"
title: "Ara Katman Yazılımı"
description: "Üç aşamalı ara katman hattı, yerleşik yardımcılar ve özel ara katman yazılımları."
locale: "tr"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "d075576522ac8521"
---

# Ara Katman Yazılımı {#middleware}

Ara katman hattı her RPC çağrısının etrafında çalışır —
kimlik doğrulama, günlük kaydı, zamanlama, hata dönüştürme, CSRF, özel kancalar.
Üç aşamadan oluşur ve her aşama kendi içinde önceliklendirilir.

`@omnitron-dev/netron-browser` içindeki ara katmanlar,
**`MiddlewareFunction` döndüren fabrika fonksiyonlarıdır** —
ara katman sınıfı yoktur. Bunları bir `HttpClient` veya
`WebSocketClient` üzerinde kaydedersiniz (`NetronClient` üzerinde değil — bkz.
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
| ----- | -------- | ---- | ------------ |
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | Taşıyıcı çağrısından önce | Kimlik doğrulama başlığı ekle, CSRF belirteci ekle, zamanlamayı başlat |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | Başarılı taşıyıcı çağrısından sonra | Yanıtı günlüğe kaydet/ölç, yanıt başlıklarını oku |
| `error` | `MiddlewareStage.ERROR` | Taşıyıcı hata fırlattıktan sonra | Belirteci yenile ve yeniden dene (kimlik doğrulama), hataları dönüştür |

Bir aşama içinde daha düşük `priority` değeri önce çalışır (varsayılan `100`). `HttpClient` ve
`WebSocketClient`; `PRE_REQUEST`, taşıyıcı çağrısı, `POST_RESPONSE`
ve `ERROR` adımlarını **ayrı** hat geçişleri olarak yürütür — bir `PRE_REQUEST` ara katmanı
ağ isteğini `try { await next(); } catch` içine sarmaz ve
`ERROR` aşamasında `ctx.error` önceden doldurulmuşken `next()` hata fırlatmaz
(`ERROR` ara katmanı içinde fırlatılan istisnalar, özgün taşıyıcı hatasını korumak için
`HttpClient` tarafından yakalanır). HTTP taşıyıcısında, kimlik doğrulama yeniden denemesi bildiren
bir `ERROR` aşaması ara katmanı, `auth:revision` oturumu değişmediği sürece isteğin
tam olarak **bir** kez yeniden gönderilmesini tetikler (bkz.
[`createAuthErrorMiddleware`](#createautherrormiddleware)).

> Yeniden deneme, önbelleğe alma ve devre kesici bu pakette
> ara katman **değildir** — bkz. [Ara katman olmayanlar](#not-middleware).

## Ara katman yapısı {#middleware-shape}

Bir ara katman düz bir fonksiyondur: `(ctx, next) => …`.
Zincirin geri kalanını çalıştırmak için `await next()` çağrısı yapın.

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

`client.use(mw, config?, stage?)` metoduna geçirilen ara katmana özgü yapılandırma
`Partial<MiddlewareConfig>` türündedir (`name` dahil her alan isteğe bağlıdır):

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

`client.use(middleware, config?, stage?)` bir ara katman kaydeder
ve `this` döndürür (zincirlenebilir). `HttpClient` ve
`WebSocketClient` üzerinde kullanılabilir. `stage` varsayılan olarak
`MiddlewareStage.PRE_REQUEST` değerindedir.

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

Alternatif olarak hattı önceden oluşturup parametre olarak geçirebilirsiniz. `middleware`
seçeneği **tek** bir `IMiddlewareManager` (bir `MiddlewarePipeline`
örneğidir) — **dizi değildir**:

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

**`createClient()` / `NetronClient` üzerinde ara katman seçeneği yoktur.** Üst düzey
`createClient()` / `NetronClient` API'si **hiçbir** ara katman seçeneği sunmaz.
Ara katman kaydetmek için doğrudan bir `HttpClient` veya `WebSocketClient`
oluşturun ve `.use(...)` (ya da yukarıdaki `middleware` hat seçeneğini) kullanın.

## Yerleşik ara katmanlar {#built-in-middleware}

Fabrikaların çoğu paket kökünden (`@omnitron-dev/netron-browser`) içe aktarılabilir.
İki kimlik doğrulama **hata** yardımcısı yalnızca `/middleware` alt yolunda bulunur —
bunlar ilgili bölümde belirtilmiştir.

### `createAuthMiddleware` {#createauthmiddleware}

**pre-request** aşamasında giden isteklere kimlik doğrulama belirtecini ekler.
`tokenProvider` zorunludur; diğer tüm alanlar isteğe bağlıdır.
T#176 çerez modu için bir `transport` stratejisi (bearer / cookie / hybrid) sağlanabilir;
belirtilmezse eski `headerName` / `tokenPrefix` seçeneklerinden bir bearer taşıyıcısı
oluşturulur.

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
| ------ | ------- | ----- |
| `tokenProvider` | — | **Zorunlu.** `{ getToken(): string \| null \| Promise<string \| null>; getTokenType?(): string }` |
| `transport` | bearer (otomatik oluşturulan) | `IClientTokenTransport` stratejisi; cookie/hybrid modları `credentials: 'include'` ayarlar |
| `headerName` | `'Authorization'` | Yalnızca eski bearer modu içindir; `transport` verildiğinde yoksayılır |
| `tokenPrefix` | `'Bearer '` | Yalnızca eski bearer modu içindir; `transport` verildiğinde yoksayılır |
| `skipServices` | `[]` | Atlanacak servis adları |
| `skipMethods` | `[]` | Atlanacak `service.method` çiftleri |

Belirteç sağlayıcı yardımcıları:

- `SimpleTokenProvider(token | () => string | null)` — statik bir
  dizeyi veya alıcı fonksiyonu sarar.
- `StorageTokenProvider(storage, key)` — `localStorage` / `sessionStorage`
  üzerinden okuma yapar.

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> **`/middleware` alt yolundan** içe aktarın —
> `@omnitron-dev/netron-browser/middleware`. Bu iki yardımcı
> paket kökünden yeniden dışa aktarılmaz.

Kimlik doğrulama hatalarını işleyen bir **error** aşaması ara katmanıdır: 401 durumunda
`refreshToken()` öncesinde ve sonrasında `auth:revision` değerinin hâlâ
`authClient.getSessionRevision()` ile eşleştiğini doğrular (böylece önceki bir oturumdan
kalan eski bir 401 yanıtı daha yeni bir oturumu asla temizlemez veya o oturumda yeniden deneme yapmaz)
ve yeniden deneme sinyali verir (HTTP taşıyıcısı isteği bir kez yeniden gönderir); 403 ve 429
durumları geri çağrılar üzerinden iletilir (429/503 için ayrıştırılmış
`retryAfterMs` / `Retry-After` süresi kullanılır). Bu ara katmanı `ERROR` aşamasına kaydedin.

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
| ------ | ------- | ----- |
| `authClient` | — | **Zorunlu.** Yenileme için kullanılan `AuthenticationClient` |
| `onSessionExpired` | — | Yenileme başarısız olduğunda 401 durumunda çağrılır |
| `onAccessDenied` | — | 403 durumunda `{ service, method, userId?, requiredPermissions?, details? }` ile çağrılır |
| `onRateLimited` | — | 429 durumunda `retryAfter` saniye değeriyle çağrılır |
| `maxRetries` | `1` | En fazla yenileme ve yeniden deneme sayısı |
| `retryStatusCodes` | `[401]` | Yenileme+yeniden denemeyi tetikleyen durum kodları |
| `emitEvents` | `true` | Kimlik doğrulama istemcisinde olay yay |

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
`isRateLimitError(error)` sınıflandırma yardımcılarını (`errorStatus` ve `isAuthError`,
`@omnitron-dev/prism/netron` üzerinden de yeniden dışa aktarılır) ve
`emitEvents: true` olduğunda yayılan `AuthErrorEvents` olay adı sabitlerini dışa aktarır.

### `createLoggingMiddleware` {#createloggingmiddleware}

Kaydedildiği aşamaya bağlı olarak istek meta verilerini, yanıtları veya hataları günlüğe kaydeder.
`PRE_REQUEST`, taşıyıcı gönderimi, `POST_RESPONSE` ve `ERROR` ayrı hat geçişleri
olarak çalıştığından, `PRE_REQUEST` aşamasına kaydetmek iletimden önce kayıt oluşturur
(ve taşıyıcı gecikmesini kapsamaz); gerektiğinde ayrı işleyiciler kaydedin veya
`POST_RESPONSE` / `ERROR` aşamalarına ekleyin.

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
| ------ | ------- | ----- |
| `logger` | `new ConsoleLogger()` | Herhangi bir `Logger` (`debug`/`info`/`warn`/`error`) |
| `requestLogLevel` | `'info'` | `LogLevel` |
| `responseLogLevel` | `'info'` | `LogLevel` |
| `errorLogLevel` | `'error'` | `LogLevel` |
| `logRequestPayload` | `false` | `ctx.args` içeriğini dahil et — üretim ortamında kaçının |
| `logResponsePayload` | `false` | `ctx.response.data` içeriğini dahil et |
| `skipServices` / `skipMethods` | `[]` | Atlama listeleri |

Ayrıca dışa aktarılanlar: `Logger` arayüzü, `ConsoleLogger` sınıfı ve
`LogLevel` türü.

### `createTimingMiddleware` {#createtimingmiddleware}

Ara katman aşaması yürütme süresini `performance` API'si üzerinden ölçer, bir toplayıcıya
kaydeder ve yavaş süreleri işaretleyebilir. Taşıyıcı yürütmesi, `PRE_REQUEST` içindeki
`next()` çağrısı sırasında değil `PRE_REQUEST` ile `POST_RESPONSE` geçişleri arasında
çalıştığından, uçtan uca taşıyıcı gecikmesini ölçmek için bir `POST_RESPONSE` işleyicisinde
`ctx.timing.start` kullanın.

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
| ------ | ------- | ----- |
| `collector` | — | `MetricsCollector`; `InMemoryMetricsCollector` sağlanmıştır |
| `onMeasure` | — | Çağrı başına `(metrics: PerformanceMetrics) => void` |
| `slowThreshold` | — | Yavaş çağrı geri çağrısı için ms eşiği |
| `onSlowRequest` | console.warn | `duration > slowThreshold` olduğunda çağrılır |
| `skipServices` / `skipMethods` | `[]` | Atlama listeleri |

Ayrıca dışa aktarılanlar: `MetricsCollector` / `PerformanceMetrics` türleri ve
`InMemoryMetricsCollector` (paket kökü). Üretilen `performance.measure` girdilerini
gözlemlemek için `createPerformanceObserver(cb)` de bulunur; bu yardımcı paket kökünden değil,
yalnızca `/middleware` alt yolundan (`@omnitron-dev/netron-browser/middleware`) dışa aktarılır.

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

Hataları tutarlı bir `NormalizedError` yapısına dönüştüren ve (isteğe bağlı olarak)
kodları kullanıcıya yönelik mesajlarla eşleyen bir **error** aşaması yardımcısıdır.
`MiddlewareStage.ERROR` aşamasına kaydedin (`HttpClient` ve `WebSocketClient`,
`ERROR` aşamasını `next()` içinden hata fırlatmak yerine `ctx.error` önceden ayarlanmış
ayrı bir geçiş olarak çalıştırır; bu nedenle özel error aşaması ara katmanı yazarken
doğrudan `ctx.error` alanını inceleyin):

```typescript
import {
  createErrorTransformMiddleware,
  CommonErrorMessages,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser';

client.use(
  createErrorTransformMiddleware({
    errorMessages: CommonErrorMessages,
    includeStack:  false,
    onError: (normalized) => Sentry.captureException(normalized),
  }),
  undefined,
  MiddlewareStage.ERROR,
);
```

| Seçenek | Varsayılan | Notlar |
| ------ | ------- | ----- |
| `transformer` | `defaultErrorTransformer` | `(error, { service, method, transport }) => NormalizedError \| Error` |
| `onError` | — | Normalleştirilmiş hata ile çağrılır |
| `includeStack` | `true` | `error.stack` alanını dahil et |
| `includeContext` | `true` | `service` / `method` bilgisini dahil et |
| `errorMessages` | `{}` | Hata kodu → mesaj eşlemesi |
| `skipServices` / `skipMethods` | `[]` | Atlama listeleri |

Ayrıca dışa aktarılanlar: `defaultErrorTransformer`, `CommonErrorMessages`
ve `isRetryableError`, `isClientError`, `isServerError` koruma fonksiyonları.

### `createCsrfMiddleware` {#createcsrfmiddleware}

Çerez modlu kimlik doğrulama (T#176) için istek öncesi ara katman.
CSRF çerezini okur ve `X-CSRF-Token` başlığında geri yansıtır
(çift gönderim). Tarayıcı dışında veya çerez henüz ayarlanmadan önce
hiçbir işlem yapmaz.

```typescript
import { createCsrfMiddleware } from '@omnitron-dev/netron-browser';

client.use(createCsrfMiddleware({
  // cookieName: 'omni_csrf',   // default
  // headerName: 'X-CSRF-Token', // default
  skipMethods: ['auth@1.0.0.signin', 'auth@1.0.0.refresh'],
}));
```

| Seçenek | Varsayılan | Notlar |
| ------ | ------- | ----- |
| `cookieName` | `'omni_csrf'` | Okunacak CSRF çerezi |
| `headerName` | `'X-CSRF-Token'` | Çerezin yansıtılacağı başlık |
| `skipMethods` | `[]` | Sunucunun muaf tuttuğu `service.method` çiftleri |

Çerez belirteç taşıyıcısını kullanırken bunu `createAuthMiddleware` ile birlikte
kaydedin; bearer modunda buna gerek yoktur.

## Özel ara katmanlar {#custom-middleware}

Herhangi bir `(ctx, next)` fonksiyonu çalışır. `next()` çağrısından önce
`ctx.request.headers` alanını okuyup yazın; sonrasında `ctx.response` / `ctx.error`
alanlarını inceleyin.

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

**Önbellek isabetinde taşıyıcıyı atlama** (`skipRemaining` ayarlayın ve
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

**Sentry için hata etiketleme** (`ERROR` aşamasına kaydedin ve doğrudan `ctx.error`
alanını inceleyin — taşıyıcı hataları `next()` tarafından fırlatılmaz, `ctx.error`
üzerinden iletilir):

```typescript
import { MiddlewareStage } from '@omnitron-dev/netron-browser';

const sentryMiddleware: MiddlewareFunction = async (ctx, next) => {
  if (ctx.error) {
    Sentry.withScope((scope) => {
      scope.setTag('rpc.service', ctx.service);
      scope.setTag('rpc.method',  ctx.method);
      scope.setContext('rpc', { args: ctx.args });
      Sentry.captureException(ctx.error);
    });
  }
  await next();
};

client.use(sentryMiddleware, { name: 'sentry', priority: 200 }, MiddlewareStage.ERROR);
```

**Yapılandırma ile belirli servislerle/metotlarla sınırlandırma** (`methods`,
`service.method` biçimini değil yalın metot adı olan `ctx.method` değerini eşleştirir):

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /^(create|update|delete)$/,
});
```

## Sıralama kuralları {#ordering-rules}

Bir aşama içinde daha düşük `priority` değeri önce çalışır (varsayılan `100`).
Servis ve metot kapsamlı ara katmanlar genel ara katmanlarla birleştirilir
ve tüm küme önceliğe göre yeniden sıralanır. Tipik bir sıralama:

| Aşama | Öncelik | Ara katman | Neden |
| ----- | -------- | ---------- | --- |
| pre-request | 10 | Kimlik doğrulama | Taşıyıcı çağrısından önce belirteç ekler |
| pre-request | 20 | CSRF | CSRF başlığı ekler (çerez modu) |
| pre-request | 30 | Zamanlama (başlangıç) | Çağrının başlangıcını işaretler |
| pre-request | 50 | Kiracı / bağlam | Diğer istek öznitelikleri |
| post-response | 30 | Günlük kaydı | Son günlük kaydı |
| post-response | 50 | Zamanlama (kayıt) | Gecikmeyi kaydeder |
| error | 10 | Kimlik doğrulama hata işleyicisi | 401 durumunda yeniler ve yeniden dener |
| error | 100 | Hata dönüştürme | Fırlatılan hatayı normalleştirir |
| error | 200 | Sentry | Raporlar ve ardından hatayı yeniden fırlatır |

## Ara katman olmayan özellikler {#not-middleware}

Ara katman gibi *görünen* bazı özellikler bu paketin başka yerlerinde
yapılandırılır — bunlar için ara katman fabrika fonksiyonları aramayın.

### Yeniden deneme — bir `HttpClient` seçeneği {#retry--an-httpclient-option}

İsteklerin yeniden denenmesi bir ara katman **değildir**. Bu özellik
yerleşik bir `HttpClient` seçeneğidir: `retry: true` ve `maxRetries`
seçeneklerini ayarlayın ve yeniden denenebilir her çağrıyı
`{ idempotent: true }` ile işaretleyin (`HttpClient`, idempotent olmayan
bir çağrıyı asla otomatik olarak yeniden denemez). Üstel geri çekilme
(`2^n × 1000ms`) kullanır, HTTP `429` / `503` `Retry-After`
(`retryAfterMs`) değerini dikkate alır ve **yalnızca HTTP taşıma katmanı**
için geçerlidir.

```typescript
const client = new HttpClient({
  url: 'https://api.example.com',
  retry: true,
  maxRetries: 3,   // default 3 when retry is enabled
});

// Only calls marked idempotent are retried on transient failures:
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

Tüm istemci seçenekleri için [Tarayıcı istemcisi](./browser.md) sayfasına bakın.

### Devre kesme ve önbellekleme — akıcı HTTP arayüzü {#circuit-breaking--caching--the-fluent-http-interface}

Devre kesme (circuit breaking) ve yanıt önbellekleme, ara katman işlem
hattında değil, **gelişmiş akıcı HTTP arayüzünde** (`HttpRemotePeer` /
`FluentInterface`, `@omnitron-dev/netron-http-core` ile aynı yüzey) yer
alır:

- **Önbellekleme** — `HttpCacheManager`, `CacheOptions` (ve çağrı bazlı
  `.cache({ ... })` akıcı oluşturucusu).
- **Devre kesme** — `CircuitBreakerOptions`.
- **Akıcı yeniden deneme** — `attempts` alanına sahip `RetryOptions`
  (ör. `.retry({ attempts: 3 })`). Bu `attempts` alanının *akıcı* yeniden
  deneme seçeneği olduğunu unutmayın — yukarıdaki `HttpClient`
  `retry`/`maxRetries` seçenekleriyle ilgisi yoktur ve bir yeniden deneme
  ara katmanı bulunmaz.

Bunlar gelişmiş kullanım için paket kökünden dışa aktarılır
(`HttpCacheManager`, `RetryManager`, `FluentInterface`,
`CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`). Burada değil,
akıcı arayüzle birlikte belgelenmiştir.

## En iyi uygulamalar {#best-practices}

- **Her zaman `await next()` kullanın.** Çağrıyı beklemeden devam etmek
  yürütme düzenini aksatır ve yanıt ya da hatanın kaybolmasına yol açar.
- **Yazmadan önce `ctx.request.headers` alanını başlatın.** Her ikisi de
  `undefined` olabilir (`ctx.request ??= {}; ctx.request.headers ??= {}`).
- **Durumu gerçekten kurtarmıyorsanız hata ara katmanında hatayı yeniden fırlatın** —
  hatayı yutmak arızaları gizler.
- **Ara katmanlarınıza ad verin.** `config.name`, işlem hattının ara katman
  bazlı metriklerinde (`getMetrics()`) görünür.
- **Üretim ortamında veri yüklerini günlüğe kaydetmeyin.** `logRequestPayload`
  seçeneğini kapalı tutun veya hassas çağrılar için `skipServices` /
  `skipMethods` kullanın.

## Ayrıca bakın {#see-also}

- [Tarayıcı istemcisi](./browser.md) — `retry` / `maxRetries` dahil `HttpClient` seçenekleri
- [Kimlik doğrulama](./auth.md) — `AuthenticationClient`, jeton taşıyıcıları, çerez modu
- [Hata yönetimi](./errors.md) — hata türleri ve kodları
- [Taşıma katmanları](./transports.md) — ara katmanın sarmaladığı yapılar
