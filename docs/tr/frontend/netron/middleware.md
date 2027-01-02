---
sidebar_position: 5
id: "tr/frontend/netron/middleware"
slug: "/tr/docs/frontend/netron/middleware"
title: "Ara Katman"
description: "Üç aşamalı ara katman işlem hattı, yerleşik ara katmanlar ve özel ara katmanlar."
locale: "tr"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "763816b799882ae3"
---

# Ara Katman {#middleware}

Ara katman işlem hattı her RPC çağrısının etrafında çalışır — kimlik doğrulama,
günlükleme (logging), zamanlama, hata dönüştürme, CSRF ve özel kancalar (hooks).
Üç aşamadan oluşur ve her aşama kendi içinde önceliklendirilir.

`@omnitron-dev/netron-browser` paketindeki ara katmanlar **`MiddlewareFunction`
döndüren fabrika işlevleridir**; ara katman sınıfları yoktur. Bunları bir
`HttpClient` veya `WebSocketClient` üzerine kaydedersiniz (`NetronClient` üzerine
değil — bkz. [Ara katman kaydetme](#registering-middleware)).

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

| Aşama | Sabit | Çalışma zamanı | Tipik kullanımlar |
| ----- | ----- | -------------- | ----------------- |
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | Aktarım (transport) çağrısından önce | Kimlik doğrulama başlığı ekleme, CSRF belirteci ekleme, zamanlamayı başlatma |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | Başarılı aktarım çağrısından sonra | Yanıtı günlükleme/ölçme, yanıt başlıklarını okuma |
| `error` | `MiddlewareStage.ERROR` | Aktarım hata fırlattıktan sonra | Belirteç yenileme ve yeniden deneme (kimlik doğrulama), hata dönüştürme |

Bir aşama içinde daha düşük `priority` değerine sahip olanlar önce çalışır
(varsayılan `100`). `HttpClient` ve `WebSocketClient`; `PRE_REQUEST`, aktarım
çağrısı, `POST_RESPONSE` ve `ERROR` adımlarını **ayrı** işlem hattı geçişleri
biçiminde yürütür: Bir `PRE_REQUEST` ara katmanı ağ isteğini
`try { await next(); } catch` içine sarmaz ve `ERROR` aşamasında `ctx.error`
zaten doldurulmuş olurken `next()` hata fırlatmaz (`ERROR` ara katmanı içinde
fırlatılan istisnalar, özgün aktarım hatasını korumak için `HttpClient` tarafından
yakalanır). HTTP aktarımında, kimlik doğrulama yeniden denemesi işaret eden bir
`ERROR` aşaması ara katmanı; `auth:revision` oturumu değişmediğinde **ve**
sunucu açık bir RPC öncesi Titan 401 zarfı (`id`, `success` veya `data` alanları
olmadan) döndürdüğünde ya da çağrı `idempotent: true` ile işaretlendiğinde isteğin
en fazla **bir** kez yeniden gönderilmesini tetikler. Boş bir HTTP 401 yanıtı
veya bir RPC hatası `idempotent: true` gerektirir; ayrıca `POST_RESPONSE` ara
katmanında fırlatılan bir hata başarılı bir RPC'yi hiçbir zaman yeniden oynatmaz
(bkz. [`createAuthErrorMiddleware`](#createautherrormiddleware)).

> Yeniden deneme (retry), önbellekleme ve devre kesici (circuit-breaking) bu
> pakette ara katman **değildir** — bkz. [Ara katman olmayanlar](#not-middleware).

## Ara katman yapısı {#middleware-shape}

Bir ara katman düz bir işlevdir: `(ctx, next) => …`. Zincirin geri kalanını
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

`client.use(mw, config?, stage?)` çağrısına geçirilen ara katman başına
yapılandırma `Partial<MiddlewareConfig>` türündedir (`name` dahil tüm alanlar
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

`client.use(middleware, config?, stage?)` bir ara katman kaydeder ve `this`
döndürür (zincirlenebilir). `HttpClient` ve `WebSocketClient` üzerinde
kullanılabilir. `stage` parametresinin varsayılan değeri
`MiddlewareStage.PRE_REQUEST` olur.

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

İsterseniz önceden bir işlem hattı oluşturup doğrudan geçirebilirsiniz.
`middleware` seçeneği bir **dizi değil**, **tek bir** `IMiddlewareManager`
(bir `MiddlewarePipeline` örneği) bekler:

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

**`createClient()` / `NetronClient` ara katman seçeneğine sahip değildir.** Üst
düzey `createClient()` / `NetronClient` API'si herhangi bir ara katman seçeneği
sunmaz. Ara katman kaydetmek için doğrudan bir `HttpClient` veya
`WebSocketClient` oluşturup `.use(...)` yöntemini (ya da yukarıdaki `middleware`
işlem hattı seçeneğini) kullanın.

## Yerleşik ara katmanlar {#built-in-middleware}

Çoğu fabrika işlevi paket kökünden (`@omnitron-dev/netron-browser`) içe
aktarılabilir. İki kimlik doğrulama **hata** yardımcısı yalnızca `/middleware`
alt yolunda bulunur ve satır içinde ayrıca belirtilmiştir.

### `createAuthMiddleware` {#createauthmiddleware}

Kimlik doğrulama belirtecini **istek öncesi** (`pre-request`) aşamada giden
isteklere ekler. `tokenProvider` zorunludur; diğer tüm seçenekler isteğe
bağlıdır. T#176 çerez modu için bir `transport` stratejisi (bearer / cookie /
hybrid) sağlanabilir; belirtilmezse eski `headerName` / `tokenPrefix`
seçeneklerinden bir bearer aktarımı sentezlenir.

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
| `transport` | bearer (sentezlenir) | `IClientTokenTransport` stratejisi; cookie/hybrid modları `credentials: 'include'` ayarlar |
| `headerName` | `'Authorization'` | Eski yalnızca bearer ayarı; `transport` verildiğinde yok sayılır |
| `tokenPrefix` | `'Bearer '` | Eski yalnızca bearer ayarı; `transport` verildiğinde yok sayılır |
| `skipServices` | `[]` | Atlanacak servis adları |
| `skipMethods` | `[]` | Atlanacak `service.method` çiftleri |

Belirteç sağlayıcı (token-provider) yardımcıları:

- `SimpleTokenProvider(token | () => string | null)` — sabit bir dizeyi veya
  getter işlevini sarmalar.
- `StorageTokenProvider(storage, key)` — `localStorage` / `sessionStorage`
  üzerinden okuma yapar.

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> **`/middleware` alt yolundan** içe aktarın:
> `@omnitron-dev/netron-browser/middleware`. Bu iki yardımcı paket kökünden
> yeniden dışa aktarılmaz.

Kimlik doğrulama hatalarını işleyen bir **hata** (`error`) aşaması ara
katmanıdır: 401 yanıtında `refreshToken()` çağrısından hem önce hem sonra
`auth:revision` değerinin hâlâ `authClient.getSessionRevision()` ile eşleştiğini
doğrular (böylece önceki bir oturumdan kalan eski bir 401, daha yeni bir oturumu
asla temizlemez veya o oturumda yeniden deneme başlatmaz) ve yeniden deneme
sinyali verir. HTTP aktarımı, isteği yalnızca hata açık bir RPC öncesi Titan
401 zarfı olduğunda veya çağrı `idempotent: true` taşıdığında bir kez yeniden
gönderir (boş HTTP 401 yanıtları ve RPC hataları `idempotent: true` gerektirir;
`POST_RESPONSE` hataları ise işlenmiş bir çağrıyı hiçbir zaman yeniden oynatmaz).
403 durumunda `onAccessDenied`, 429 durumunda ise `onRateLimited` çağrılır
(`error.details?.retryAfter` değerini saniye cinsinden veya
`ctx.response?.headers?.['retry-after']` başlığını okur; varsayılan `60`
saniyedir; `503` durumunda tetiklenmez ve `error.retryAfterMs` alanını okumaz).
Bu ara katmanı `ERROR` aşamasına kaydedin.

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
| `onSessionExpired` | — | Yenileme başarısız olduğunda 401 üzerinde çağrılır |
| `onAccessDenied` | — | 403 üzerinde `{ service, method, userId?, requiredPermissions?, details? }` ile çağrılır |
| `onRateLimited` | — | 429 üzerinde saniye cinsinden `retryAfter` ile çağrılır |
| `maxRetries` | `1` | En fazla yenileme ve yeniden deneme sayısı |
| `retryStatusCodes` | `[401]` | Yenileme ve yeniden denemeyi tetikleyen durum kodları |
| `emitEvents` | `true` | Kimlik doğrulama istemcisinde olay (event) yayımla |

Bir kısayol işlevi de vardır:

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
`errorStatus(error)` (eşlenmiş `httpStatus` alanından önce
`TitanError.responseStatus` değerini inceler), `isAuthError(error)` ve
`isRateLimitError(error)` (`errorStatus` ve `isAuthError`,
`@omnitron-dev/prism/netron` üzerinden de yeniden dışa aktarılır). Bunlara ek
olarak `emitEvents: true` olduğunda yayımlanan `AuthErrorEvents` olay adı
sabitlerini dışa aktarır.

### `createLoggingMiddleware` {#createloggingmiddleware}

İstek üst verilerini ve yanıtları `next()` etrafındaki bir sarmalayıcıyla
(`try { await next(); } catch ...`) günlüğe kaydeder. `PRE_REQUEST`, aktarım
gönderimi, `POST_RESPONSE` ve `ERROR` ayrı işlem hattı geçişleri biçiminde
çalıştığı için bu ara katmanı `PRE_REQUEST` aşamasına kaydetmek yalnızca iletim
öncesinde günlük yazar (aktarım gecikmesini kapsamaz) ve yalnızca aynı geçiş
içindeki sonraki ara katmanların fırlattığı hataları yakalar; `ctx.error` alanını
asla okumaz. Aktarım veya RPC hatalarını `MiddlewareStage.ERROR` aşamasında
günlüğe kaydetmek için doğrudan `ctx.error` alanını inceleyen özel bir hata ara
katmanı kaydedin.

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
| `logRequestPayload` | `false` | `ctx.args` alanını dahil eder — üretim ortamında kaçının |
| `logResponsePayload` | `false` | `ctx.response.data` alanını dahil eder |
| `skipServices` / `skipMethods` | `[]` | Atlama listeleri |

Ayrıca dışa aktarılanlar: `Logger` arayüzü, `ConsoleLogger` sınıfı ve
`LogLevel` türü.

### `createTimingMiddleware` {#createtimingmiddleware}

`performance` API'si ile ara katman aşaması yürütme süresini ölçer, bir
toplayıcıya kaydeder ve yavaş süreleri işaretleyebilir. Aktarım yürütmesi
`PRE_REQUEST` içindeki `next()` çağrısının içinde değil `PRE_REQUEST` ile
`POST_RESPONSE` geçişleri arasında çalıştığından, uçtan uca aktarım gecikmesini
ölçerken bir `POST_RESPONSE` işleyicisinde `ctx.timing.start` değerini kullanın.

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
| `slowThreshold` | — | Yavaş çağrı geri çağırımı için ms eşiği |
| `onSlowRequest` | console.warn | `duration > slowThreshold` olduğunda çağrılır |
| `skipServices` / `skipMethods` | `[]` | Atlama listeleri |

Ayrıca dışa aktarılanlar: `MetricsCollector` / `PerformanceMetrics` türleri ve
`InMemoryMetricsCollector` (paket kökü). Yayımlanan `performance.measure`
girdilerini gözlemlemek için paket kökünden değil yalnızca `/middleware` alt
yolundan (`@omnitron-dev/netron-browser/middleware`) dışa aktarılan
`createPerformanceObserver(cb)` işlevi de mevcuttur.

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

Fırlatılan hataları `try { return await next(); } catch (error)` içinde tutarlı
bir `NormalizedError` yapısına normalleştiren ve (isteğe bağlı olarak) hata
kodlarını kullanıcıya yönelik iletilerle eşleyen sarmalayıcı tarzı bir
yardımcıdır.

:::warning{title="Yalnızca sarmalayıcı tarzı işlem hatları"}
`createErrorTransformMiddleware`, `next()` tarafından fırlatılan hataları yakalar
ve `ctx.error` alanını **okumaz**. `HttpClient` ve `WebSocketClient`,
`MiddlewareStage.ERROR` aşamasını `ctx.error` zaten doldurulmuş olarak ayrı bir
geçiş biçiminde yürüttüğü için (`ERROR` işleyicilerinin fırlattığı hatalar yok
sayılır ve özgün aktarım hatası yeniden fırlatılır),
`createErrorTransformMiddleware` işlevini `HttpClient` veya `WebSocketClient`
üzerine kaydetmek hiçbir etki yaratmaz (no-op). Bu istemcilerde doğrudan
`ctx.error` alanını okuyan bir `MiddlewareStage.ERROR` işleyicisi yazın (örneğin
Sentry'ye bildirmek için) ve
`defaultErrorTransformer(ctx.error, { service: ctx.service, method: ctx.method, transport: ctx.transport })`
çağrısını yapın.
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
| `includeStack` | `true` | `error.stack` alanını dahil eder |
| `includeContext` | `true` | `service` / `method` bilgilerini dahil eder |
| `errorMessages` | `{}` | Hata kodu → ileti eşlemesi |
| `skipServices` / `skipMethods` | `[]` | Atlama listeleri |

Ayrıca dışa aktarılanlar: `defaultErrorTransformer`, `CommonErrorMessages` ve
`isRetryableError`, `isClientError`, `isServerError` koruyucu (guard) işlevleri.

### `createCsrfMiddleware` {#createcsrfmiddleware}

Çerez modu kimlik doğrulaması (T#176) için istek öncesi ara katmandır. CSRF
çerezini okur ve `X-CSRF-Token` başlığında geri yansıtır (double-submit).
Tarayıcı dışında veya çerez henüz ayarlanmadan önce işlem yapmaz (no-op).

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
| `headerName` | `'X-CSRF-Token'` | Çerez değerinin yansıtılacağı başlık |
| `skipMethods` | `[]` | Sunucunun muaf tuttuğu `service.method` çiftleri |

Çerez belirteç aktarımını kullanırken bunu `createAuthMiddleware` ile birlikte
kaydedin; bearer modunda buna gerek yoktur.

## Özel ara katman {#custom-middleware}

Herhangi bir `(ctx, next)` işlevi çalışır. `next()` çağrısından önce
`ctx.request.headers` alanını okuyun veya yazın; sonrasında `ctx.response` ile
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

### Yararlı kalıplar {#useful-patterns}

**Önbellek isabetinde aktarımı atlama** (`skipRemaining` değerini ayarlayın ve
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
`ctx.error` alanını inceleyin — aktarım hataları `next()` tarafından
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

**Yapılandırma ile belirli servis/yöntemlerle sınırlandırma** (`methods` alanı
`service.method` yerine yalın yöntem adı olan `ctx.method` ile eşleşir):

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /^(create|update|delete)$/,
});
```

## Sıralama kuralları {#ordering-rules}

Aynı aşama içinde daha düşük `priority` değerine sahip katman önce çalışır (varsayılan `100`).
Hizmet ve yöntem kapsamlı ara katmanlar genel ara katmanlarla birleştirilir
ve tüm küme önceliğe göre yeniden sıralanır. Tipik bir sıralama:

| Aşama | Öncelik | Ara katman | Neden |
| ----- | -------- | ---------- | --- |
| istek öncesi | 10 | Kimlik doğrulama | Aktarım öncesinde belirteç ekle |
| istek öncesi | 20 | CSRF | CSRF başlığını ekle (çerez kipi) |
| istek öncesi | 30 | Süre ölçümü (başlangıç) | Çağrı süresinin başlangıcını işaretle |
| istek öncesi | 50 | Kiracı / bağlam | Diğer istek öznitelikleri |
| yanıt sonrası | 30 | Günlükleme | Son günlük kaydı |
| yanıt sonrası | 50 | Süre ölçümü (kayıt) | Gecikme süresini kaydet |
| hata | 10 | Kimlik doğrulama hata işleyicisi | 401 durumunda yenile ve yeniden dene |
| hata | 100 | Hata dönüştürme | Fırlatılan hatayı normalleştir |
| hata | 200 | Sentry | Raporla, ardından yeniden fırlat |

## Ara katman olmayan özellikler {#not-middleware}

Ara katman *gibi görünen* bazı yetenekler bu paketin başka
yerlerinde yapılandırılır; bunlar için ara katman fabrikaları
aramayın.

### Yeniden deneme — bir `HttpClient` seçeneği {#retry--an-httpclient-option}

İstek yeniden denemesi bir ara katman **değildir**. Yerleşik bir
`HttpClient` seçeneğidir: `retry: true` ve `maxRetries` değerlerini ayarlayın,
yeniden denenebilecek her çağrıyı `{ idempotent: true }` ile işaretleyin
(`HttpClient`, idempotent olmayan bir çağrıyı asla otomatik olarak yeniden denemez).
`HttpClient` **yalnızca ağ düzeyindeki `fetch()` hatalarını** üstel geri çekilme
(`Math.min(2 ** attempt * 1000, 30_000)` ms) ile yeniden dener; HTTP `429`/`503`
yanıtlarını yeniden denemez ve `retryAfterMs` değerini okumaz. Durum koduna
duyarlı `429`/`503` yeniden denemeleri ve `Retry-After` (`retryAfterMs`) alt
sınırları için aşağıdaki akıcı HTTP arayüzünü (`RetryManager` / `.retry({ ... })`)
kullanın.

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

Devre kesme ve yanıt önbellekleme, ara katman hattında değil,
**gelişmiş akıcı HTTP arayüzünde** (`HttpRemotePeer` / `FluentInterface`;
`@omnitron-dev/netron-http-core` ile aynı yüzey) yer alır:

- **Önbellekleme** — `HttpCacheManager`, `CacheOptions` (ve çağrı
  başına akıcı `.cache({ ... })` oluşturucusu).
- **Devre kesme** — `CircuitBreakerOptions`.
- **Akıcı yeniden deneme** — `attempts` alanına sahip `RetryOptions`
  (ör. `.retry({ attempts: 3 })`). Bu `attempts` alanının *akıcı*
  yeniden deneme seçeneği olduğunu unutmayın; yukarıdaki `HttpClient`
  `retry`/`maxRetries` seçenekleriyle ilişkisi yoktur ve bir yeniden
  deneme ara katmanı bulunmaz.

Bunlar gelişmiş kullanım için paket kökünden dışa aktarılır
(`HttpCacheManager`, `RetryManager`, `FluentInterface`,
`CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`). Bu
arayüzler burada değil, akıcı arayüz belgelerinde anlatılır.

## En iyi uygulamalar {#best-practices}

- **Her zaman `await next()` çağırın.** Sonucu beklemeden sürdürmek yürütme sırasını
  aksatır; yanıt ve hata bilgisini kaybetmenize yol açar.
- **Yazmadan önce `ctx.request.headers` nesnesini ilklendirin.** Her ikisi de
  `undefined` olabilir (`ctx.request ??= {}; ctx.request.headers ??= {}`).
- **`MiddlewareStage.ERROR` içinde `ctx.error` değerini yenisiyle değiştirilmesini beklemeden gözlemleyin.**
  `HttpClient` ve `WebSocketClient`, `ERROR` ara katmanının fırlattığı hataları yok sayar
  ve aşama tamamlandıktan sonra özgün aktarım hatasını yeniden fırlatır.
- **Ara katmanlarınıza ad verin.** `config.name`, hattın ara katman
  başına metriklerinde (`getMetrics()`) görünür.
- **Üretim ortamında yük verilerini günlüğe yazmayın.** `logRequestPayload`
  seçeneğini kapalı tutun; hassas çağrılar içinse `skipServices` / `skipMethods` kullanın.

## Ayrıca bakınız {#see-also}

- [Tarayıcı istemcisi](./browser.md) — `retry` / `maxRetries` dahil `HttpClient` seçenekleri
- [Kimlik doğrulama](./auth.md) — `AuthenticationClient`, belirteç aktarım yöntemleri, çerez kipi
- [Hata yönetimi](./errors.md) — hata türleri ve kodları
- [Aktarım katmanları](./transports.md) — ara katmanın sarmaladığı yapılar
