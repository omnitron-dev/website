---
sidebar_position: 3
id: "tr/titan/netron/middleware"
slug: "/tr/docs/titan/netron/middleware"
title: "RPC Ara Yazılımı"
description: "Kesişen ilgiler için çağrı başına sarmalama."
locale: "tr"
canonicalId: "titan/netron/middleware"
canonicalSha256: "e85bbfabd38ec128"
---

# RPC Ara Yazılımı {#rpc-middleware}

RPC ara yazılımı (middleware), HTTP üzerinden yapılan Netron çağrılarını sarmalar. Sunucu
tarafında, çağrı yönlendirmesi (dispatch) çevresinde çalışır. Kimlik doğrulama kontrolleri,
hız sınırlama, izleme (tracing), günlükleme ve metrikler gibi her yerde tekdüze
uygulanan kesişen ilgiler (cross-cutting concerns) için kullanılır.

Ara yazılım **bir HTTP aktarım (transport) özelliğidir**. İşlem hattı (pipeline)
`netron/transport/http/middleware/` içinde yer alır ve asıl arayüz
`MiddlewarePipeline` sınıfıdır (`netron/transport/http/middleware/pipeline.ts` içindeki `MiddlewarePipeline`) —
`INetronMiddleware` arayüzü veya `netron.use()` metodu yoktur. Kalıcı aktarımlar
(WebSocket / TCP / Unix) bu işlem hattını **oluşturmaz**. Bunun yerine paket
yönlendirmesi sırasında HTTP kimlik doğrulama ara yazılımının kullandığı aynı çağrı
yetkilendirme işlevini çağırırlar: kayıtlı ACL'ler, bildirilen metot gereksinimleri ve
isteğe bağlı varsayılan reddetme (default-deny). Çağrı sarmalayıcısı (invocation wrapper)
ortaya çıkan yetki bağlamını (authority context) alır. Dolayısıyla bu sayfadaki kalıplar
HTTP üzerinden hizmet verdiğinizde geçerlidir. (Aşağıda kullanılan aktarımdan bağımsız *bağlam* türü olan
`NetronMiddlewareContext`, `netron/transport/http/middleware/types.ts` içinde
`NetronMiddlewareContext` olarak bir kez tanımlanır ve HTTP'ye özgü uzantı tarafından
yeniden kullanılır.)

> Kapsayıcı (container) çözümlemesini sarmalayan **DI ara yazılımı** ile
> karıştırmayın. Aradaki fark için [DI Ara Yazılımı](../di/middleware.md)
> sayfasına bakın.

## Ara yazılım işlevi {#the-middleware-function}

Bir ara yazılım, `handle()` metoduna sahip bir sınıf değil, düz bir işlevdir:

```typescript
import {
  type MiddlewareFunction,
  type NetronMiddlewareContext,
  MiddlewareStage,
} from '@omnitron-dev/titan/netron/transport/http/middleware';

const timing: MiddlewareFunction = async (ctx, next) => {
  const t0 = performance.now();
  await next();                       // returns void; result lives on ctx.result
  record(ctx.serviceName, ctx.methodName, performance.now() - t0);
};
```

`ctx` (`NetronMiddlewareContext`) şunları taşır:

- `peer` — çağrıyı işleyen `LocalPeer | RemotePeer`.
- `serviceName` / `methodName` — çağrılan servis ve metot.
- `input` — çağrı girdisi; `result` — dönüş değeri (`next()` çevresinde ayarlanır).
- `error` — yönlendirme hata fırlatırsa ayarlanır.
- `metadata` — çağrı başına veriler için bir `Map<string, unknown>`; kimlik
  doğrulama bağlamı ve yetkilendirme başlığı burada bulunur
  (`ctx.metadata.get('authContext')`).
- `timing` — `{ start, middlewareTimes }`.
- `signal` / `deadline` — `getCurrentInvocationContext()` ile paylaşılan
  isteğe bağlı `AbortSignal` ve yerel `performance.now()` çağrı bitiş süresi (deadline).
- `skipRemaining` — aşamanın geri kalanını kısa devre yapmak (atlamak) için `true` olarak ayarlanır.

HTTP'ye özgü `HttpMiddlewareContext` bunu `request`, `response`, `route`,
`params`, `query`, `body`, `cookies` alanlarıyla genişletir.

`next()` yalnızca **aynı aşama** içindeki bir sonraki ara yazılımı çağırır —
`HttpServer`, `PRE_PROCESS`, `PRE_INVOKE`, metot yönlendirmesi,
`POST_INVOKE`, `POST_PROCESS` ve `ERROR` adımlarını ayrı işlem hattı geçişleri olarak yürütür, bu nedenle
`next()` hiçbir zaman metot yönlendirmesini sarmalamaz. `Promise<void>` döndürür (HTTP
yanıt yükleri için `HttpServer`, `ctx.result` yerine `(ctx as { output?: unknown }).output`
değerini serileştirir).

## Ara yazılım kaydetme {#registering-middleware}

Ara yazılım, `Netron` üzerine değil, HTTP sunucusunun `MiddlewarePipeline`
örneğine (`httpServer.globalPipeline`) kaydedilir. İşlem hattı şu metotları sunar:

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

Her kayıt isteğe bağlı bir `MiddlewareConfig`
(`{ name, priority?, condition?, onError?, services?, methods? }`) ve
bir `MiddlewareStage` alır. Pratikte HTTP sunucusu kendi
varsayılanlarını (request-id, token çıkarma, `NetronAuthMiddleware`) bağlar;
uygulama başlatma (bootstrap) kodu ise aktarımı oluşturduğu yerde özel ara yazılımları ekler.

## Aşamalar ve sıralama {#stages-and-order}

İşlem hattı beş **aşama** (`MiddlewareStage`) halinde çalışır ve bir
aşama içinde ara yazılımlar `priority` değerine göre sıralanır (düşük olan önce çalışır, varsayılan
`100`):

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — en erken aşama; HTTP sunucusu request-id
  ve token çıkarma işlemlerini buraya kaydeder.
- **`PRE_INVOKE`** — metot çalışmadan önce; kimlik doğrulama/yetkilendirme
  (`NetronAuthMiddleware`), hız sınırlama ve doğrulama buraya aittir.
- **`POST_INVOKE` / `POST_PROCESS`** — yönlendirmeden sonra; yanıt
  şekillendirme, sıkıştırma, günlükleme.
- **`ERROR`** — bir aşama hata fırlattığında çalışır.

Daha düşük `priority` vererek ucuz kontrolleri maliyetli olanlardan önce (örneğin
ağır bir ayrıştırma işleminden önce hız sınırı kontrolünü) yerleştirin.

## Özel bir ara yazılım — zamanlama {#a-custom-middleware--timing}

```typescript
import { type MiddlewareFunction, MiddlewareStage } from '@omnitron-dev/titan/netron/transport/http/middleware';

// Because each MiddlewareStage runs as a separate pass (next() does not wrap
// dispatch), measure end-to-end call duration using ctx.timing.start across
// POST_INVOKE (success) and ERROR (failure):
const recordSuccessTiming: MiddlewareFunction = async (ctx, next) => {
  metrics.recordTyped('histogram', 'rpc_duration_ms', {
    app:     'my-api',
    service: ctx.serviceName,
    method:  ctx.methodName,
    outcome: 'ok',
  }, performance.now() - ctx.timing.start);
  await next();
};

const recordErrorTiming: MiddlewareFunction = async (ctx, next) => {
  metrics.recordTyped('histogram', 'rpc_duration_ms', {
    app:     'my-api',
    service: ctx.serviceName,
    method:  ctx.methodName,
    outcome: 'error',
  }, performance.now() - ctx.timing.start);
  await next();
};

pipeline.use(recordSuccessTiming, { name: 'timing-ok', priority: 5 }, MiddlewareStage.POST_INVOKE);
pipeline.use(recordErrorTiming,   { name: 'timing-err', priority: 5 }, MiddlewareStage.ERROR);
```

Titan ayrıca `NetronBuiltinMiddleware` ve `HttpBuiltinMiddleware`
(`@omnitron-dev/titan/netron/transport/http`) üzerinde hazır ara yazılım fabrikaları sunar:

| Ad Alanı | Hazır ara yazılım yardımcıları |
| --- | --- |
| `NetronBuiltinMiddleware` | `requestId`, `logging`, `metrics`, `tracingMiddleware`, `validationMiddleware`, `rateLimit`, `circuitBreaker`, `timeoutMiddleware`, `retryMiddleware`, `cachingMiddleware`, `authenticationMiddleware`, `authorizationMiddleware`, `compressionMiddleware` (ve `*Middleware` takma adları) |
| `HttpBuiltinMiddleware` | `cors`, `compression`, `bodyParserMiddleware`, `securityHeadersMiddleware`, `requestIdMiddleware`, `requestLoggingMiddleware` |

## Dekoratörler aracılığıyla metot bazlı ilke {#per-method-policy-via-decorators}

`@omnitron-dev/titan/decorators` içindeki metot dekoratörleri (`@Auth`, `@RateLimit`, `@Cache`)
ara yazılım sınıfları **değildir** — metot üzerine `reflect-metadata`
işlerler (`METHOD_AUTH`, `METHOD_RATE_LIMIT`, `METHOD_CACHE`).

- **`@Auth` (ve `@Public({ auth })`)**, Netron'ın HTTP kimlik doğrulama ara yazılımı
  ve WebSocket / TCP / Unix üzerindeki satır içi yönlendirme yolu tarafından otomatik olarak uygulanır.
- **`@omnitron-dev/titan/decorators` içindeki `@RateLimit` ve `@Cache`** `v0.4.48` sürümünde
  yalnızca meta veri ekler — Netron yönlendiricisi bunları otomatik olarak
  **uygulamaz**. Metot bazlı hız sınırlama için [`@omnitron-dev/titan-ratelimit`](../modules/ratelimit.mdx)
  paketindeki `@RateLimit` dekoratörünü veya `@Auth({ policies })` içinde `BuiltInPolicies.rateLimit`
  ilkesini kullanın; dinleyici genelindeki istek kotaları için ise aktarım sunucusunda
  `TransportRequestLimiter` / `options.rateLimit` ayarlarını yapılandırın.

```typescript
import { Public, Auth } from '@omnitron-dev/titan/decorators';
import { RateLimit } from '@omnitron-dev/titan-ratelimit';

@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, windowMs: 60_000 })
async dangerousOp() { /* … */ }
```

Yetkilendirme ilkesi doğrudan `@Public` üzerinde satır içi olarak da ifade edilebilir
(`@Public({ auth: { roles: ['admin'], scopes: ['write:users'] } })`).

## Ara yazılımı belirli metotlarla sınırlandırma {#scoping-middleware-to-specific-methods}

`@Skip` dekoratörü yoktur. Ara yazılımı sınırlandırmak (veya hariç tutmak) için
`MiddlewareConfig` üzerindeki kayıt filtrelerini — `services` /
`methods` (dize listesi veya `RegExp`) ve `condition` — kullanın:

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

Yerleşik kimlik doğrulama ara yazılımı (`createAuthMiddleware` /
`NetronAuthMiddleware`) ayrıca
`skipServices` / `skipMethods` seçeneklerini (`AuthMiddlewareOptions`) kabul eder ve herhangi bir
ara yazılım kendi aşamasının geri kalanını kısa devre yapmak için `ctx.skipRemaining` değerini ayarlayabilir
(bu değer `MiddlewarePipeline` içindeki `ctx.skipRemaining` noktasında işlem hattı tarafından dikkate alınır).

## İsteği değiştirme {#modifying-the-request}

`v0.4.48` sürümünde `HttpServer.invokeMethod`, `PRE_PROCESS` ve `PRE_INVOKE`
aşamalarından sonra `message.input` değerini doğrular, `ctx.input` alanının üzerine yazar ve doğrulanmış
yükü servis işleyicisine iletir — bu nedenle ara yazılımda `ctx.input` nesnesini değiştirmek
servis metoduna **ulaşmaz**. Türetilmiş istek bazlı verileri işlem hattında aşağı taşımak için
bunları `ctx.metadata` üzerine ekleyin; RPC argümanlarını normalleştirmek veya kırpmak için
sözleşme üzerinde bir Zod `.transform(...)` şeması uygulayın ya da işleyici içinde
normalleştirin:

```typescript
const attachRequestMeta: MiddlewareFunction = async (ctx, next) => {
  ctx.metadata.set('receivedAt', Date.now());
  await next();
};

pipeline.use(attachRequestMeta, { name: 'request-meta' }, MiddlewareStage.PRE_INVOKE);
```

## Yanıtı değiştirme {#modifying-the-response}

Yanıt şekillendirme ara yazılımını `MiddlewareStage.POST_INVOKE` (veya
`POST_PROCESS`) aşamasına kaydedin. `HttpServer`, HTTP yanıtına
(`ctx.result` yerine) `(ctx as { output?: unknown }).output` değerini serileştirir:

```typescript
const stamp: MiddlewareFunction = async (ctx, next) => {
  const httpCtx = ctx as { output?: unknown };
  if (typeof httpCtx.output === 'object' && httpCtx.output !== null) {
    httpCtx.output = { ...httpCtx.output, _serverTimeMs: Date.now() };
  }
  await next();
};

pipeline.use(stamp, { name: 'stamp' }, MiddlewareStage.POST_INVOKE);
```

Yanıt zarfları, sürüm damgalama ve hassas veri maskeleme (redaction) için kullanışlıdır.

## Hata yakalama {#error-interception}

`PRE_INVOKE` yönlendirmeden önce tamamlandığı için `PRE_INVOKE` içindeki `try { await next(); } catch`
bloğu işleyiciden fırlatılan hataları yakalamaz. Bunun yerine `HttpServer`,
yakalanan `TitanError` hatasını `ctx.error` alanına atar ve günlükleme, metrikler
ve uyarılar için `MiddlewareStage.ERROR` aşamasını çalıştırır (`v0.4.48` sürümünde HTTP yanıtı hâlâ
yakalanan özgün `TitanError` üzerinden biçimlendirilir, dolayısıyla `MiddlewareStage.ERROR`
yanıt gövdesini yeniden eşlemek yerine hataları gözlemler):

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

const observeErrors: MiddlewareFunction = async (ctx, next) => {
  if (ctx.error instanceof TitanError && ctx.error.code === ErrorCode.NOT_FOUND) {
    logger.warn({ service: ctx.serviceName, method: ctx.methodName }, ctx.error.message);
  }
  await next();
};

pipeline.use(observeErrors, { name: 'observe-errors' }, MiddlewareStage.ERROR);
```

## Anti-kalıplar {#anti-patterns}

- **`next()` işlevini birden fazla kez çağırmak.** Sonuç tanımsızdır.
  Zincirdeki bazı ara yazılımlar iki kez çalışır; istemci iki
  yanıt veya bozuk bir yanıt alabilir.
- **Bir koşula bağlı olarak `next()` çağrısını atlamak.** Metodu
  atlarsanız bir dönüş değeri üretmeniz gerekir. Atlama, önbellekleme
  ara yazılımı için doğru kalıptır (önbelleğe alınmış değeri döndürün);
  koruyucular (guards) için bunun yerine hata fırlatın.
- **Uzun süren eşzamansız işlemler.** Her ara yazılım çağrı
  süresini uzatır. Ara yazılımı hızlı tutun veya `next()` döndükten sonra
  eşzamansız olarak çalıştırın (örneğin eşzamansız günlükleme).
- **Ara yazılımlar arasında global değişkenler üzerinden durum paylaşmak.**
  `ctx.metadata` kullanın — çağrı başına özeldir ve yalıtılmıştır.
