---
sidebar_position: 5
id: "tr/frontend/netron/middleware"
slug: "/tr/docs/frontend/netron/middleware"
title: "Ara Katman"
description: "Üç aşamalı ara katman hattı, yerleşik ara katmanlar ve özel ara katmanlar."
locale: "tr"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "dac719923927a666"
---

# Ara Katman {#middleware}

Ara katman hattı (middleware pipeline), her RPC çağrısının etrafında
çalışır — kimlik doğrulama, günlükleme, zamanlama, hata dönüştürme,
CSRF ve özel kancalar. Üç aşamadan oluşur ve her aşama içinde
öncelik sırasına göre çalışır.

`@omnitron-dev/netron-browser` içindeki ara katmanlar,
**`MiddlewareFunction` döndüren fabrika işlevleridir** — ara katman
sınıfı yoktur. Bunları bir `HttpClient` veya `WebSocketClient`
üzerine kaydedersiniz (`NetronClient` üzerine değil — bkz.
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
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | İletim çağrısından önce | Kimlik doğrulama başlığı ekle, CSRF belirteci ekle, zamanlamayı başlat |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | Başarılı iletim çağrısından sonra | Yanıtı günlüğe kaydet/ölç, yanıt başlıklarını oku |
| `error` | `MiddlewareStage.ERROR` | İletim hata fırlattıktan sonra | Belirteci yenile ve yeniden dene (kimlik doğrulama), hataları dönüştür |

Bir aşama içinde daha düşük `priority` değeri önce çalışır (varsayılan `100`).
`HttpClient` ve `WebSocketClient`, `PRE_REQUEST`, iletim çağrısı,
`POST_RESPONSE` ve `ERROR` adımlarını **ayrı** hat geçişleri olarak yürütür —
bir `PRE_REQUEST` ara katmanı ağ isteğini `try { await next(); } catch`
içinde sarmalamaz ve `ERROR` aşamasında `ctx.error` önceden doldurulmuş
durumdadır, `next()` ise hata fırlatmaz (`ERROR` ara katmanı içinde
fırlatılan istisnalar, özgün iletim hatasını korumak için `HttpClient`
tarafından yakalanır). HTTP iletiminde, kimlik doğrulama yeniden denemesi
bildiren bir `ERROR` aşaması ara katmanı, `auth:revision` oturumu
değişmemişse **ve** ya sunucu açık bir RPC öncesi Titan 401 zarfı
(`id`, `success` veya `data` içermeyen) döndürmüşse ya da çağrı
`idempotent: true` olarak işaretlenmişse isteğin en fazla **bir** kez
yeniden gönderilmesini tetikler. Boş bir HTTP 401 yanıtı veya bir RPC
hatası `idempotent: true` gerektirir; `POST_RESPONSE` ara katmanında
fırlatılan bir hata ise başarılı bir RPC çağrısını hiçbir zaman yeniden
oynatmaz (bkz. [`createAuthErrorMiddleware`](#createautherrormiddleware)).

> Yeniden deneme, önbellekleme ve devre kesme bu pakette ara katman
> **değildir** — bkz. [Ara katman olmayanlar](#not-middleware).

## Ara katman yapısı {#middleware-shape}

Bir ara katman sade bir işlevdir: `(ctx, next) => …`. Zincirin geri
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

`client.use(mw, config?, stage?)` işlevine aktarılan ara katman bazlı
yapılandırma `Partial<MiddlewareConfig>` türündedir (`name` dahil her alan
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

## Ara katman kaydetme {#registering-middleware}

`client.use(middleware, config?, stage?)` bir ara katman kaydeder ve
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

Ya da baştan bir hat oluşturup doğrudan aktarabilirsiniz. `middleware`
seçeneği **tek bir** `IMiddlewareManager` (`MiddlewarePipeline`
örneği) nesnesidir — **dizi değildir**:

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

**`createClient()` / `NetronClient` için ara katman seçeneği yoktur.**
Üst düzey `createClient()` / `NetronClient` API'si herhangi bir ara
katman seçeneği **sunmaz**. Ara katman kaydetmek için doğrudan bir
`HttpClient` veya `WebSocketClient` örneği oluşturun ve `.use(...)`
yöntemini (ya da yukarıdaki `middleware` hat seçeneğini) kullanın.

## Yerleşik ara katmanlar {#built-in-middleware}

Fabrika işlevlerinin çoğu paket kökünden
(`@omnitron-dev/netron-browser`) içe aktarılabilir. İki kimlik doğrulama
**hata** yardımcısı yalnızca `/middleware` alt yolunda bulunur — bunlar
satır içinde ayrıca belirtilmiştir.

### `createAuthMiddleware` {#createauthmiddleware}

**pre-request** aşamasında giden isteklere kimlik doğrulama belirtecini
ekler. `tokenProvider` zorunludur; diğer tüm seçenekler isteğe bağlıdır.
T#176 çerez modu için bir `transport` stratejisi (bearer / cookie / hybrid)
sağlanabilir; belirtilmezse eski `headerName` / `tokenPrefix`
seçeneklerinden bir bearer iletimi sentezlenir.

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
| `headerName` | `'Authorization'` | Eski salt bearer seçeneği; `transport` verildiğinde yoksayılır |
| `tokenPrefix` | `'Bearer '` | Eski salt bearer seçeneği; `transport` verildiğinde yoksayılır |
| `skipServices` | `[]` | Atlanacak servis adları |
| `skipMethods` | `[]` | Atlanacak `service.method` çiftleri |

Belirteç sağlayıcı yardımcıları:

- `SimpleTokenProvider(token | () => string | null)` — statik bir dizeyi
  veya getter işlevini sarmalar.
- `StorageTokenProvider(storage, key)` — `localStorage` / `sessionStorage`
  üzerinden okuma yapar.

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> **`/middleware` alt yolundan** içe aktarın —
> `@omnitron-dev/netron-browser/middleware`. Bu iki yardımcı paket
> kökünden yeniden dışa aktarılmaz.

Kimlik doğrulama hatalarını işleyen bir **error** aşaması ara katmanıdır:
401 durumunda `refreshToken()` çağrısından hem önce hem sonra
`auth:revision` değerinin hâlâ `authClient.getSessionRevision()` ile
eşleştiğini doğrular (böylece önceki bir oturumdan kalan eski bir 401
yanıtı hiçbir zaman yeni bir oturumu temizlemez veya o oturumda yeniden
deneme başlatmaz) ve yeniden deneme sinyali verir. HTTP iletimi yalnızca
hata açık bir RPC öncesi Titan 401 zarfı olduğunda veya çağrı
`idempotent: true` taşıdığında isteği bir kez yeniden gönderir (boş HTTP
401 yanıtları ve RPC hataları `idempotent: true` gerektirir;
`POST_RESPONSE` hataları ise işlenmiş bir çağrıyı hiçbir zaman yeniden
oynatmaz). 403 ve 429 durumları geri çağrılar aracılığıyla bildirilir
(429/503 yanıtlarındaki ayrıştırılmış `retryAfterMs` / `Retry-After`
penceresi kullanılarak). `ERROR` aşamasına kaydedin.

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
| `onRateLimited` | — | 429 durumunda saniye cinsinden `retryAfter` ile çağrılır |
| `maxRetries` | `1` | En fazla yenile ve yeniden dene girişimi sayısı |
| `retryStatusCodes` | `[401]` | Yenileme ve yeniden denemeyi tetikleyen kodlar |
| `emitEvents` | `true` | Kimlik doğrulama istemcisinde olay yayar |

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

`/middleware` alt yolu ayrıca sınıflandırma yardımcılarını da dışa aktarır:
`errorStatus(error)` (eşlenmiş `httpStatus` değerinden önce
`TitanError.responseStatus` alanını inceler), `isAuthError(error)` ve
`isRateLimitError(error)` (`errorStatus` ve `isAuthError` ayrıca
`@omnitron-dev/prism/netron` paketinden de yeniden dışa aktarılır) ile
`emitEvents: true` olduğunda yayılan `AuthErrorEvents` olay adı sabitleri.

### `createLoggingMiddleware` {#createloggingmiddleware}

Kaydedildiği aşamaya bağlı olarak istek meta verilerini, yanıtları veya
hataları günlüğe kaydeder. `PRE_REQUEST`, iletim gönderimi,
`POST_RESPONSE` ve `ERROR` ayrı hat geçişleri olarak çalıştığından,
`PRE_REQUEST` aşamasına kaydetmek iletimden önce günlükleme yapar (ve
iletim gecikmesini kapsamaz); gerektiğinde ayrı işleyiciler kaydedin veya
bunu `POST_RESPONSE` / `ERROR` aşamasına aktarın.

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
| `logRequestPayload` | `false` | `ctx.args` dahil edilir — üretim ortamında kaçının |
| `logResponsePayload` | `false` | `ctx.response.data` dahil edilir |
| `skipServices` / `skipMethods` | `[]` | Atlama listeleri |

Ayrıca dışa aktarılanlar: `Logger` arayüzü, `ConsoleLogger` sınıfı ve
`LogLevel` türü.

### `createTimingMiddleware` {#createtimingmiddleware}

`performance` API'si aracılığıyla ara katman aşaması yürütmesini ölçer,
bir toplayıcıya kaydeder ve yavaş süreleri işaretleyebilir. İletim
yürütmesi `PRE_REQUEST` içindeki `next()` çağrısının içinde değil,
`PRE_REQUEST` ve `POST_RESPONSE` geçişleri arasında çalıştığı için uçtan
uca iletim gecikmesini ölçerken bir `POST_RESPONSE` işleyicisinde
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
| ------- | ---------- | ------ |
| `collector` | — | `MetricsCollector`; `InMemoryMetricsCollector` sağlanır |
| `onMeasure` | — | Her çağrı için `(metrics: PerformanceMetrics) => void` |
| `slowThreshold` | — | Yavaş çağrı geri çağrısı için ms eşiği |
| `onSlowRequest` | console.warn | `duration > slowThreshold` olduğunda çağrılır |
| `skipServices` / `skipMethods` | `[]` | Atlama listeleri |

Ayrıca dışa aktarılanlar: `MetricsCollector` / `PerformanceMetrics` türleri
ve `InMemoryMetricsCollector` (paket kökü). Yayılan `performance.measure`
girdilerini gözlemlemek için ayrıca `createPerformanceObserver(cb)` da
vardır; bu işlev paket kökünden değil, yalnızca `/middleware` alt yolundan
(`@omnitron-dev/netron-browser/middleware`) dışa aktarılır.

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

Hataları tutarlı bir `NormalizedError` yapısına normalleştiren ve (isteğe
bağlı olarak) kodları kullanıcıya yönelik mesajlarla eşleyen bir **error**
aşaması yardımcısıdır. Bunu `MiddlewareStage.ERROR` aşamasına kaydedin
(`HttpClient` ve `WebSocketClient`, `ERROR` aşamasını `next()` içinden
hata fırlatmak yerine `ctx.error` önceden atanmış ayrı bir geçiş olarak
çalıştırdığından, özel hata aşaması ara katmanları yazarken doğrudan
`ctx.error` alanını inceleyin):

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
| ------- | ---------- | ------ |
| `transformer` | `defaultErrorTransformer` | `(error, { service, method, transport }) => NormalizedError \| Error` |
| `onError` | — | Normalleştirilmiş hata ile çağrılır |
| `includeStack` | `true` | `error.stack` dahil edilir |
| `includeContext` | `true` | `service` / `method` dahil edilir |
| `errorMessages` | `{}` | Hata kodu → mesaj eşlemesi |
| `skipServices` / `skipMethods` | `[]` | Atlama listeleri |

Ayrıca dışa aktarılanlar: `defaultErrorTransformer`, `CommonErrorMessages`
ve `isRetryableError`, `isClientError`, `isServerError` koruyucu
işlevleri.

### `createCsrfMiddleware` {#createcsrfmiddleware}

Çerez modlu kimlik doğrulama (T#176) için istek öncesi ara katman.
CSRF çerezini okur ve `X-CSRF-Token` başlığında geri yansıtır
(double-submit). Tarayıcı dışında veya çerez henüz ayarlanmamışken işlem
yapmaz.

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

Çerez belirteç iletimini kullanırken bunu `createAuthMiddleware` ile
birlikte kaydedin; bearer modunda buna gerek yoktur.

## Özel ara katmanlar {#custom-middleware}

Herhangi bir `(ctx, next)` işlevi kullanılabilir. `next()` öncesinde
`ctx.request.headers` alanını okuyup yazın; sonrasında `ctx.response` /
`ctx.error` alanlarını inceleyin.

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

### Yararlı desenler {#useful-patterns}

**Önbellek isabetinde iletimi atla** (`skipRemaining` ayarlayın ve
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

**Sentry için hata etiketleme** (`ERROR` aşamasına kaydedin ve doğrudan
`ctx.error` alanını inceleyin — iletim hataları `next()` tarafından
fırlatılmaz, `ctx.error` üzerinden iletilir):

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

**Belirli servis/yöntemlerle sınırlandırma** (yapılandırma üzerinden;
`methods` alanı `service.method` biçimini değil, yalnızca yalın yöntem
adını `ctx.method` eşleştirir):

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /^(create|update|delete)$/,
});
```

## Sıralama kuralları {#ordering-rules}

Bir aşama içinde daha düşük `priority` önce çalışır (varsayılan `100`).
Servis ve yöntem kapsamlı ara katmanlar genel ara katmanlarla birleştirilir
ve tüm küme önceliğe göre yeniden sıralanır. Tipik bir sıralama:

| Aşama | Öncelik | Ara katman | Neden |
| ----- | ------- | ---------- | ----- |
| pre-request | 10 | Kimlik doğrulama | İletimden önce belirteç ekle |
| pre-request | 20 | CSRF | CSRF başlığı ekle (çerez modu) |
| pre-request | 30 | Zamanlama (başlangıç) | Çağrıyı çerçevele |
| pre-request | 50 | Kiracı / bağlam | Diğer istek öznitelikleri |
| post-response | 30 | Günlükleme | Son günlük kaydı |
| post-response | 50 | Zamanlama (kayıt) | Gecikmeyi kaydet |
| error | 10 | Kimlik doğrulama hata işleyicisi | 401 durumunda yenile + yeniden dene |
| error | 100 | Hata dönüştürme | Fırlatılan hatayı normalleştir |
| error | 200 | Sentry | Raporla, ardından yeniden fırlat |

## Middleware olmayan özellikler {#not-middleware}

Middleware gibi *görünen* bazı yetenekler bu paketin başka
bölümlerinde yapılandırılır — bunlar için middleware üretici
fonksiyonları aramayın.

### Yeniden deneme — bir `HttpClient` seçeneği {#retry--an-httpclient-option}

İstekleri yeniden deneme (retry) **middleware değildir**. Yerleşik
bir `HttpClient` seçeneğidir: `retry: true` ve `maxRetries` seçeneklerini
ayarlayın ve yeniden denenebilir her çağrıyı `{ idempotent: true }` ile
işaretleyin (`HttpClient`, idempotent olmayan bir çağrıyı asla otomatik
olarak yeniden denemez). Bekleme süresi üstel olarak artar
(`2^n × 1000ms`), HTTP `429` / `503` `Retry-After` (`retryAfterMs`)
başlığına uyar ve **yalnızca HTTP taşıma katmanı** için geçerlidir.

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
ardışık düzeninde değil, **gelişmiş akıcı HTTP arayüzünde**
(`HttpRemotePeer` / `FluentInterface`,
`@omnitron-dev/netron-http-core` ile aynı yüzey) yer alır:

- **Önbellekleme** — `HttpCacheManager`, `CacheOptions` (ve çağrı
  başına `.cache({ ... })` akıcı oluşturucusu).
- **Devre kesici** — `CircuitBreakerOptions`.
- **Akıcı yeniden deneme** — `attempts` alanına sahip `RetryOptions`
  (ör. `.retry({ attempts: 3 })`). Bu `attempts` alanının *akıcı*
  yeniden deneme seçeneği olduğuna dikkat edin; yukarıdaki
  `HttpClient` `retry`/`maxRetries` seçenekleriyle ilgisi yoktur ve
  yeniden deneme middleware'i bulunmaz.

Bu öğeler gelişmiş kullanım için paket kökünden dışa aktarılır
(`HttpCacheManager`, `RetryManager`, `FluentInterface`,
`CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`). Burada değil,
akıcı arayüz ile birlikte belgelenmiştir.

## En iyi uygulamalar {#best-practices}

- **Her zaman `await next()` kullanın.** Çağrıyı beklemeden devam
  etmek (fire-and-forget) işlem sıralamasını aksatır; cevabın ya da
  hatanın kaybolmasına yol açar.
- **Yazmadan önce `ctx.request.headers` alanını başlatın.** Her ikisi
  de `undefined` olabilir (`ctx.request ??= {}; ctx.request.headers ??= {}`).
- **Hata middleware'inde hatayı yeniden fırlatın** (durumu gerçekten
  kurtarmadığınız sürece) — hatayı yutmak arızaları gizler.
- **Middleware'lerinize ad verin.** `config.name`, ardışık düzenin
  middleware başına metriklerinde (`getMetrics()`) görünür.
- **Üretimde veri yüklerini (payload) günlüğe kaydetmeyin.**
  `logRequestPayload` ayarını kapalı tutun veya hassas çağrılar için
  `skipServices` / `skipMethods` kullanın.

## Ayrıca bakın {#see-also}

- [Tarayıcı istemcisi](./browser.md) — `retry` / `maxRetries` dahil `HttpClient` seçenekleri
- [Kimlik doğrulama](./auth.md) — `AuthenticationClient`, token taşıma yöntemleri, çerez modu
- [Hata yönetimi](./errors.md) — hata türleri ve kodları
- [Taşıma katmanları](./transports.md) — middleware'in sarmaladığı katmanlar
