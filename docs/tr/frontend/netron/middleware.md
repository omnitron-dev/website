---
sidebar_position: 5
id: "tr/frontend/netron/middleware"
slug: "/tr/docs/frontend/netron/middleware"
title: "Ara Katman"
description: "Üç aşamalı ara katman işlem hattı, yerleşik ara katmanlar ve özel ara katman."
locale: "tr"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "01f93642297bb9e7"
---

# Ara Katman {#middleware}

Ara katman işlem hattı her RPC çağrısının çevresinde çalışır —
kimlik doğrulama, günlüğe kaydetme, süre ölçümü, hata dönüştürme, CSRF, özel kancalar.
Üç aşamadan oluşur ve her aşama kendi içinde önceliklendirilir.

`@omnitron-dev/netron-browser` içindeki ara katmanlar, **bir `MiddlewareFunction` döndüren fabrika
fonksiyonlarıdır** — ara katman sınıfı yoktur. Bunları bir `HttpClient` veya
`WebSocketClient` üzerinde kaydedersiniz (`NetronClient` üzerinde değil — bkz.
[Ara katman kaydetme](#registering-middleware)).

## Üç aşamalı işlem hattı {#three-stage-pipeline}

```mermaid
flowchart LR
  Inv["client.invoke(...)"] --> Pre[pre-request stage]
  Pre --> Send[transport.send]
  Send -- ok --> Post[post-response stage]
  Send -- throws --> Err[error stage]
  Post --> Out[return value]
  Err --> Out
```

| Aşama | Sabit | Çalıştığı an | Tipik kullanımlar |
| ----- | ----- | ------------ | ----------------- |
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | Taşıyıcı çağrısından önce | Kimlik doğrulama başlığı ekleme, CSRF belirteci ekleme, süre ölçümünü başlatma |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | Başarılı taşıyıcı çağrısından sonra | Yanıtı günlüğe kaydetme/ölçme, yanıt başlıklarını okuma |
| `error` | `MiddlewareStage.ERROR` | Taşıyıcı hata fırlattıktan sonra | Belirteci yenileyip yeniden deneme (kimlik doğrulama), hataları dönüştürme |

Bir aşama içinde daha düşük `priority` değerine sahip olan önce çalışır (varsayılan `100`). `HttpClient` ve
`WebSocketClient`, `PRE_REQUEST`, taşıyıcı çağrısı, `POST_RESPONSE` ve `ERROR`
adımlarını **ayrı** işlem hattı geçişleri olarak yürütür — bir `PRE_REQUEST` ara katmanı
ağ isteğini `try { await next(); } catch` bloğu içine sarmaz ve `ERROR`
aşamasında `ctx.error` zaten doldurulmuşken `next()` hata fırlatmaz
(`ERROR` ara katmanı içinde fırlatılan istisnalar, özgün taşıyıcı hatasını
korumak amacıyla `HttpClient` tarafından yakalanır). HTTP taşıyıcısında, kimlik doğrulama yeniden denemesi bildiren bir `ERROR` aşaması ara katmanı,
`auth:revision` oturumu değişmediğinde **ve** sunucu açık bir RPC öncesi Titan
401 zarfı döndürdüğünde (`id`, `success` veya `data` içermeyen) ya da çağrı
`idempotent: true` olarak işaretlendiğinde isteğin en fazla **bir** kez yeniden gönderilmesini
tetikler. Boş bir HTTP 401 yanıtı veya bir RPC hatası
`idempotent: true` gerektirir ve `POST_RESPONSE` ara katmanında fırlatılan bir hata
başarılı bir RPC'yi asla yeniden çalıştırmaz (bkz.
[`createAuthErrorMiddleware`](#createautherrormiddleware)).

> Yeniden deneme, önbellekleme ve devre kesme bu pakette ara katman **değildir** —
> bkz. [Ara katman olmayanlar](#not-middleware).

## Ara katman yapısı {#middleware-shape}

Ara katman düz bir fonksiyondur: `(ctx, next) => …`. Zincirin geri kalanını
çalıştırmak için `await next()` çağrısı yapın.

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

Bağlam nesnesi (`ClientMiddlewareContext`):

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

`client.use(mw, config?, stage?)` işlevine aktarılan ara katman başına yapılandırma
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

Ya da baştan bir işlem hattı oluşturup istemciye aktarın. `middleware`
seçeneği **tek** bir `IMiddlewareManager` (bir `MiddlewarePipeline`
örneği) alır — **dizi değildir**:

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

**`createClient()` / `NetronClient` bir ara katman seçeneğine sahip değildir.**
Üst düzey `createClient()` / `NetronClient` API'si **hiçbir**
ara katman seçeneği sunmaz. Ara katman kaydetmek için doğrudan bir
`HttpClient` veya `WebSocketClient` oluşturun ve `.use(...)` (veya
yukarıdaki `middleware` işlem hattı seçeneğini) kullanın.

## Yerleşik ara katmanlar {#built-in-middleware}

Fabrika fonksiyonlarının çoğu paket kökünden
(`@omnitron-dev/netron-browser`) içe aktarılabilir. İki kimlik doğrulama **hata** yardımcısı
yalnızca `/middleware` alt yolunda bulunur — bunlar satır içinde belirtilmiştir.

### `createAuthMiddleware` {#createauthmiddleware}

**İstek öncesi** aşamada giden isteklere kimlik doğrulama belirtecini ekler.
`tokenProvider` zorunludur; diğer tüm seçenekler isteğe bağlıdır.
T#176 çerez modu için bir `transport` stratejisi (bearer / cookie / hybrid)
sağlanabilir; belirtilmezse eski `headerName` / `tokenPrefix` seçeneklerinden
bir bearer taşıyıcısı türetilir.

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
| `transport` | bearer (türetilmiş) | `IClientTokenTransport` stratejisi; cookie/hybrid `credentials: 'include'` ayarlar |
| `headerName` | `'Authorization'` | Yalnızca eski bearer modu için; `transport` verildiğinde yoksayılır |
| `tokenPrefix` | `'Bearer '` | Yalnızca eski bearer modu için; `transport` verildiğinde yoksayılır |
| `skipServices` | `[]` | Atlanacak servis adları |
| `skipMethods` | `[]` | Atlanacak `service.method` çiftleri |

Belirteç sağlayıcı yardımcıları:

- `SimpleTokenProvider(token | () => string | null)` — sabit bir
  dizgeyi veya alıcı fonksiyonu sarmalar.
- `StorageTokenProvider(storage, key)` —
  `localStorage` / `sessionStorage` üzerinden okuma yapar.

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> **`/middleware` alt yolundan** içe aktarın —
> `@omnitron-dev/netron-browser/middleware`. Bu iki yardımcı
> paket kökünden yeniden dışa aktarılmaz.

Kimlik doğrulama hatalarını işleyen bir **hata** aşaması ara katmanıdır: 401 durumunda
`refreshToken()` çağrısından hem önce hem sonra `auth:revision` değerinin hâlâ `authClient.getSessionRevision()`
ile eşleştiğini doğrular (böylece önceki bir oturumdan kalan bayat bir 401 yanıtı
daha yeni bir oturumu asla temizlemez veya o oturumda yeniden deneme yapmaz) ve bir yeniden deneme bildirir. HTTP
taşıyıcısı isteği yalnızca hata açık bir RPC öncesi Titan 401
zarfı olduğunda veya çağrı `idempotent: true` taşıdığında bir kez yeniden gönderir (boş HTTP 401 yanıtları
ve RPC hataları `idempotent: true` gerektirir ve `POST_RESPONSE` hataları
kesinleşmiş bir çağrıyı asla yeniden çalıştırmaz). 403 durumunda `onAccessDenied`, 429 durumunda ise
`onRateLimited` çağrılır (saniye cinsinden `error.details?.retryAfter` veya
`ctx.response?.headers?.['retry-after']` değerini okur, varsayılanı `60` sn'dir;
`503` durumunda tetiklenmez veya `error.retryAfterMs` değerini okumaz). `ERROR` aşamasına kaydedin.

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
| `onSessionExpired` | — | Yenileme başarısız olduğunda 401 durumunda çağrılır |
| `onAccessDenied` | — | 403 durumunda `{ service, method, userId?, requiredPermissions?, details? }` ile çağrılır |
| `onRateLimited` | — | 429 durumunda saniye cinsinden `retryAfter` ile çağrılır |
| `maxRetries` | `1` | En fazla yenileme ve yeniden deneme sayısı |
| `retryStatusCodes` | `[401]` | Yenileme ve yeniden denemeyi tetikleyen durum kodları |
| `emitEvents` | `true` | Kimlik doğrulama istemcisinde olay yayınla |

Ayrıca bir kısayol da vardır:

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

`/middleware` alt yolu ayrıca şu sınıflandırma yardımcılarını dışa aktarır:
`errorStatus(error)` (eşlenmiş `httpStatus` değerinden önce `TitanError.responseStatus`
değerini inceler), `isAuthError(error)` ve `isRateLimitError(error)`
(`errorStatus` ve `isAuthError`, `@omnitron-dev/prism/netron` paketinden de
yeniden dışa aktarılır) ile birlikte `emitEvents: true` olduğunda yayınlanan
`AuthErrorEvents` olay adı sabitleri.

### `createLoggingMiddleware` {#createloggingmiddleware}

Kaydedildiği aşamaya bağlı olarak istek üst verilerini, yanıtları veya hataları
günlüğe kaydeder. `PRE_REQUEST`, taşıyıcı gönderimi, `POST_RESPONSE` ve
`ERROR` ayrı işlem hattı geçişleri olarak çalıştığı için, bunu `PRE_REQUEST` aşamasına kaydetmek
iletim öncesinde kayıt düşer (ve taşıyıcı gecikmesini kapsamaz); gerektiği şekilde
ayrı işleyiciler kaydedin veya `POST_RESPONSE` / `ERROR` aşamalarına aktarın.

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
| `logRequestPayload` | `false` | `ctx.args` içeriğini dahil et — üretimde kaçının |
| `logResponsePayload` | `false` | `ctx.response.data` içeriğini dahil et |
| `skipServices` / `skipMethods` | `[]` | Atlama listeleri |

Ayrıca dışa aktarılanlar: `Logger` arayüzü, `ConsoleLogger` sınıfı ve
`LogLevel` türü.

### `createTimingMiddleware` {#createtimingmiddleware}

`performance` API aracılığıyla ara katman aşaması yürütme süresini ölçer, bir
toplayıcıya kaydeder ve yavaş süreleri işaretleyebilir. Taşıyıcı yürütmesi, `PRE_REQUEST` içindeki
`next()` çağrısında değil `PRE_REQUEST` ile `POST_RESPONSE` geçişleri arasında
gerçekleştiğinden, uçtan uca taşıyıcı gecikmesini ölçerken bir `POST_RESPONSE`
işleyicisinde `ctx.timing.start` kullanın.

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
| `collector` | — | `MetricsCollector`; `InMemoryMetricsCollector` sağlanır |
| `onMeasure` | — | Her çağrı için `(metrics: PerformanceMetrics) => void` |
| `slowThreshold` | — | Yavaş çağrı geri çağrısı için ms eşiği |
| `onSlowRequest` | console.warn | `duration > slowThreshold` olduğunda çağrılır |
| `skipServices` / `skipMethods` | `[]` | Atlama listeleri |

Ayrıca dışa aktarılanlar: `MetricsCollector` / `PerformanceMetrics` türleri ve
`InMemoryMetricsCollector` (paket kökünden). Yayınlanan `performance.measure`
girdilerini gözlemlemek için ayrıca `createPerformanceObserver(cb)` mevcuttur;
bu yardımcı paket kökünden değil yalnızca `/middleware` alt yolundan
(`@omnitron-dev/netron-browser/middleware`) dışa aktarılır.

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

`try { return await next(); } catch (error)` içinde fırlatılan hataları tutarlı bir `NormalizedError` yapısına dönüştüren ve (isteğe bağlı olarak) hata kodlarını kullanıcıya dönük mesajlarla eşleyen sarmalayıcı tarzı bir yardımcıdır.

:::warning{title="Yalnızca sarmalayıcı tarzı işlem hatları"}
`createErrorTransformMiddleware`, `next()` tarafından fırlatılan hataları yakalar ve `ctx.error` alanını **okumaz**. `HttpClient` ve `WebSocketClient`, `MiddlewareStage.ERROR` aşamasını `ctx.error` zaten doldurulmuş olarak ayrı bir geçiş halinde yürüttüğünden (`ERROR` işleyicilerinin fırlattığı hataları yoksayıp özgün taşıyıcı hatasını yeniden fırlattığından), `createErrorTransformMiddleware` işlevini `HttpClient` veya `WebSocketClient` üzerine kaydetmek hiçbir etki yaratmaz. Bu istemcilerde doğrudan `ctx.error` alanını okuyan bir `MiddlewareStage.ERROR` işleyicisi yazın (örneğin Sentry'ye bildirmek için) ve `defaultErrorTransformer(ctx.error, { service: ctx.service, method: ctx.method, transport: ctx.transport })` çağrısı yapın.
:::

```typescript
import {
  defaultErrorTransformer,
  CommonErrorMessages,
  MiddlewareStage,
  type MiddlewareFunction,
} from '@omnitron-dev/netron-browser';

const reportNormalizedError: MiddlewareFunction = async (ctx, next) => {
  if (ctx.error) {
    const normalized = defaultErrorTransformer(ctx.error, {
      service: ctx.service,
      method: ctx.method,
      transport: ctx.transport,
    });
    Sentry.captureException(normalized);
  }
  await next();
};

client.use(reportNormalizedError, { name: 'error-report', priority: 100 }, MiddlewareStage.ERROR);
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
ve `isRetryableError`, `isClientError`,
`isServerError` koruyucu fonksiyonları.

### `createCsrfMiddleware` {#createcsrfmiddleware}

Çerez modlu kimlik doğrulama (T#176) için istek öncesi ara katmandır.
CSRF çerezini okur ve `X-CSRF-Token` başlığında
geri yansıtır (çift gönderim / double-submit). Tarayıcı dışında veya çerez
henüz ayarlanmamışken hiçbir işlem yapmaz.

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
| `headerName` | `'X-CSRF-Token'` | Değerin geri yansıtılacağı başlık |
| `skipMethods` | `[]` | Sunucunun muaf tuttuğu `service.method` çiftleri |

Çerez belirteç taşıyıcısını kullanırken bunu `createAuthMiddleware` ile birlikte
kaydedin; bearer modunda gerekli değildir.

## Özel ara katman {#custom-middleware}

Her `(ctx, next)` fonksiyonu kullanılabilir. `next()` öncesinde
`ctx.request.headers` alanını okuyun/yazın; sonrasında `ctx.response` / `ctx.error` alanlarını inceleyin.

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

### Kullanışlı kalıplar {#useful-patterns}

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

**Sentry için hata etiketleme** (`ERROR` aşamasına kaydedin ve `ctx.error`
alanını doğrudan inceleyin — taşıyıcı hataları `next()` tarafından fırlatılmak yerine
`ctx.error` aracılığıyla iletilir):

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

**Belirli servis/metotlarla sınırlandırma** — yapılandırma aracılığıyla (`methods`,
`service.method` yerine yalın metot adı olan `ctx.method` ile eşleşir):

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /^(create|update|delete)$/,
});
```

## Sıralama kuralları {#ordering-rules}

Bir aşama içinde daha düşük `priority` değerine sahip olan önce çalışır
(varsayılan: `100`). Servis ve metot kapsamlı middleware'ler global
middleware'lerle birleştirilir ve tüm küme önceliğe göre yeniden
sıralanır. Tipik bir sıralama:

| Aşama | Öncelik | Middleware | Neden |
| ----- | ------- | ---------- | ----- |
| pre-request | 10 | Auth | İletimden önce token ekler |
| pre-request | 20 | CSRF | CSRF başlığını ekler (çerez modu) |
| pre-request | 30 | Zamanlama (başlangıç) | Çağrıyı sınırlar (başlangıç noktası) |
| pre-request | 50 | Kiracı / bağlam (Tenant / context) | Diğer istek öznitelikleri |
| post-response | 30 | Günlükleme (Logging) | Son günlük kaydı |
| post-response | 50 | Zamanlama (kayıt) | Gecikmeyi kaydeder |
| error | 10 | Auth hata işleyicisi | 401 durumunda yeniler ve yeniden dener |
| error | 100 | Hata dönüşümü | Fırlatılan hatayı normalleştirir |
| error | 200 | Sentry | Raporlar, sonra yeniden fırlatır |

## Middleware olmayanlar {#not-middleware}

Middleware gibi *görünen* bazı yetenekler bu paketin başka bir
bölümünde yapılandırılır; bunlar için middleware fabrikaları
aramayın.

### Yeniden deneme — bir `HttpClient` seçeneği {#retry--an-httpclient-option}

İstek yeniden deneme mekanizması middleware **değildir**. Yerleşik bir
`HttpClient` seçeneğidir: `retry: true` ile `maxRetries` değerini
ayarlayın ve yeniden denenebilir her çağrıyı `{ idempotent: true }` ile
işaretleyin (`HttpClient`, idempotent olmayan bir çağrıyı asla otomatik
olarak yeniden denemez). `HttpClient`, **yalnızca ağ düzeyindeki
`fetch()` hatalarını** üstel geri çekilme
(`Math.min(2 ** attempt * 1000, 30_000)` ms) ile yeniden dener; HTTP
`429`/`503` yanıtlarını yeniden denemez ve `retryAfterMs` değerini
okumaz. Durum koduna duyarlı `429`/`503` yeniden deneme ve
`Retry-After` (`retryAfterMs`) alt sınırları için aşağıdaki akıcı
(fluent) HTTP arayüzünü (`RetryManager` / `.retry({ ... })`) kullanın.

```typescript
const client = new HttpClient({
  url: 'https://api.example.com',
  retry: true,
  maxRetries: 3,   // default 3 when retry is enabled
});

// Only calls marked idempotent are retried on transient failures:
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

Tüm istemci seçenekleri için [Tarayıcı istemcisi](./browser.md) belgesine bakın.

### Devre kesici ve önbellekleme — akıcı HTTP arayüzü {#circuit-breaking--caching--the-fluent-http-interface}

Devre kesici (circuit-breaking) ve yanıt önbellekleme, middleware
hattında değil, **gelişmiş akıcı (fluent) HTTP arayüzünde**
(`HttpRemotePeer` / `FluentInterface`; `@omnitron-dev/netron-http-core`
ile aynı yüzey) yer alır:

- **Önbellekleme** — `HttpCacheManager`, `CacheOptions` (ve çağrı
  başına `.cache({ ... })` akıcı oluşturucusu).
- **Devre kesici** — `CircuitBreakerOptions`.
- **Akıcı yeniden deneme** — `attempts` alanına sahip `RetryOptions`
  (ör. `.retry({ attempts: 3 })`). Bu `attempts` alanının *akıcı*
  yeniden deneme seçeneği olduğunu unutmayın; yukarıdaki `HttpClient`
  `retry`/`maxRetries` seçenekleriyle ilgisi yoktur ve yeniden deneme
  middleware'i bulunmaz.

Bu öğeler gelişmiş kullanım için paket kökünden dışa aktarılır
(`HttpCacheManager`, `RetryManager`, `FluentInterface`,
`CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`). Burada değil,
akıcı arayüzle birlikte belgelenmiştir.

## En iyi uygulamalar {#best-practices}

- **Her zaman `await next()` kullanın.** Sonucunu beklemeden devam
  etmek (fire-and-forget) yürütme düzenini aksatır; yanıt/hatanın
  yitirilmesine yol açar.
- **Yazmadan önce `ctx.request.headers` alanını başlatın.** İkisi de
  `undefined` olabilir (`ctx.request ??= {}; ctx.request.headers ??= {}`).
- **`MiddlewareStage.ERROR` aşamasında `ctx.error` değerini değiştirilmesini beklemeden gözlemleyin.**
  `HttpClient` ve `WebSocketClient`, `ERROR` middleware'i tarafından
  fırlatılan hataları göz ardı eder ve aşama tamamlandıktan sonra özgün
  iletim hatasını yeniden fırlatır.
- **Middleware bileşenlerinize ad verin.** `config.name`, hattın
  middleware başına metriklerinde (`getMetrics()`) görünür.
- **Üretim ortamında payload verilerini günlüğe yazmayın.**
  `logRequestPayload` ayarını kapalı tutun veya hassas çağrılar için
  `skipServices` / `skipMethods` kullanın.

## Ayrıca bakınız {#see-also}

- [Tarayıcı istemcisi](./browser.md) — `retry` / `maxRetries` dahil `HttpClient` seçenekleri
- [Kimlik doğrulama](./auth.md) — `AuthenticationClient`, token iletimleri, çerez modu
- [Hata işleme](./errors.md) — hata türleri ve kodları
- [İletim katmanları](./transports.md) — middleware'in sarmaladığı katman
