---
sidebar_position: 3
id: "tr/titan/netron/middleware"
slug: "/tr/docs/titan/netron/middleware"
title: "RPC Ara Yazılımı"
description: "Kesişen sorumluluklar için çağrı başına sarmalama."
locale: "tr"
canonicalId: "titan/netron/middleware"
canonicalSha256: "a5b6c4846798488b"
---

# RPC Ara Yazılımı {#rpc-middleware}

RPC ara yazılımı (middleware), HTTP üzerinden yapılan Netron çağrılarını sarmalar. Sunucu tarafında, dağıtım (dispatch) işleminin çevresinde çalışır. Kimlik doğrulama/yetkilendirme kontrolleri, hız sınırlama (rate limiting), izleme (tracing), günlükleme (logging) ve metrikler gibi her yerde tutarlı şekilde uygulanan kesişen sorumluluklar için kullanılır.

Ara yazılım, **bir HTTP aktarım (transport) özelliğidir**. İşlem hattı (pipeline) `netron/transport/http/middleware/` dizininde yer alır ve asıl arayüz `MiddlewarePipeline` sınıfıdır (`netron/transport/http/middleware/pipeline.ts` içindeki `MiddlewarePipeline`) — `INetronMiddleware` arayüzü veya `netron.use()` metodu bulunmaz. Kalıcı aktarımlar (WebSocket / TCP / Unix) bu işlem hattını **oluşturmaz**. Bunun yerine, paket dağıtımı sırasında HTTP kimlik doğrulama ara yazılımının kullandığı aynı çağrı yetkilendirme fonksiyonunu çağırırlar: kayıtlı ACL'ler, bildirilen metot gereksinimleri ve isteğe bağlı varsayılan reddetme (default-deny). Çağrı sarmalayıcısı (invocation wrapper) ortaya çıkan yetki bağlamını (authority context) alır. Dolayısıyla bu sayfadaki kalıplar, HTTP üzerinden hizmet verdiğinizde geçerlidir. (Aşağıda kullanılan aktarımdan bağımsız *bağlam* türü olan `NetronMiddlewareContext`, `netron/transport/http/middleware/types.ts` dosyasında bir kez tanımlanır ve HTTP'ye özgü uzantı tarafından yeniden kullanılır.)

> Kapsayıcı (container) çözümlemesini sarmalayan **DI ara yazılımı** ile karıştırmayın. Aradaki fark için [DI Ara Yazılımı](../di/middleware.md) sayfasına bakın.

## Ara yazılım fonksiyonu {#the-middleware-function}

Bir ara yazılım, `handle()` metoduna sahip bir sınıf değil, düz bir fonksiyondur:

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
- `serviceName` / `methodName` — neyin çağrıldığı.
- `input` — çağrı girdisi; `result` — dönüş değeri (`next()` etrafında ayarlanır).
- `error` — dağıtım (dispatch) hata fırlatırsa ayarlanır.
- `metadata` — çağrı başına veriler için bir `Map<string, unknown>`; kimlik doğrulama bağlamı ve yetkilendirme başlığı burada tutulur (`ctx.metadata.get('authContext')`).
- `timing` — `{ start, middlewareTimes }`.
- `skipRemaining` — aşamanın geri kalanını kısa devre yapmak (short-circuit) için `true` olarak ayarlanır.

HTTP'ye özgü `HttpMiddlewareContext` bunu `request`, `response`, `route`, `params`, `query`, `body`, `cookies` alanlarıyla genişletir.

`next()`, bir sonraki ara yazılımı (veya dağıtımı) çağırır. `Promise<void>` döndürür — döndürülecek bir sonuç yoktur; bunun yerine `ctx.result` üzerinden okuma/yazma yapın.

## Ara yazılım kaydetme {#registering-middleware}

Ara yazılım `Netron` üzerine değil, HTTP sunucusunun `MiddlewarePipeline` (`httpServer.globalPipeline`) örneğine kaydedilir. İşlem hattı şunları sunar:

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

Her kayıt, isteğe bağlı bir `MiddlewareConfig` (`{ name, priority?, condition?, onError?, services?, methods? }`) ve bir `MiddlewareStage` alır. Pratikte HTTP sunucusu kendi varsayılanlarını (request-id, token çıkarımı, `NetronAuthMiddleware`) bağlar; uygulama başlatma (bootstrap) kodu ise aktarımı oluşturduğu yerde özel ara yazılımları ekler.

## Aşamalar ve sıralama {#stages-and-order}

İşlem hattı beş **aşama** (`MiddlewareStage`) halinde çalışır ve bir aşama içinde ara yazılımlar `priority` değerine göre sıralanır (düşük değer daha önce çalışır, varsayılan `100`):

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — en erken aşamadır; HTTP sunucusu request-id ve token çıkarımını burada kaydeder.
- **`PRE_INVOKE`** — metot çalışmadan önce; kimlik doğrulama/yetkilendirme (`NetronAuthMiddleware`), hız sınırlama ve doğrulama buraya aittir.
- **`POST_INVOKE` / `POST_PROCESS`** — dağıtımdan sonra; yanıt biçimlendirme, sıkıştırma, günlükleme.
- **`ERROR`** — bir aşama hata fırlattığında çalışır.

Daha düşük bir `priority` vererek ucuz kontrolleri pahalı olanlardan önceye koyun (örneğin ağır bir ayrıştırma işleminden önce hız sınırı sorgusu).

## Özel bir ara yazılım — zamanlama {#a-custom-middleware--timing}

```typescript
import { type MiddlewareFunction, MiddlewareStage } from '@omnitron-dev/titan/netron/transport/http/middleware';

const timingMiddleware: MiddlewareFunction = async (ctx, next) => {
  const t0 = performance.now();
  try {
    await next();
    metrics.recordTyped('histogram', 'rpc_duration_ms', {
      app:     'my-api',
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'ok',
    }, performance.now() - t0);
  } catch (e) {
    metrics.recordTyped('histogram', 'rpc_duration_ms', {
      app:     'my-api',
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'error',
    }, performance.now() - t0);
    throw e;
  }
};

pipeline.use(timingMiddleware, { name: 'timing', priority: 5 }, MiddlewareStage.PRE_INVOKE);
```

Titan ayrıca `NetronBuiltinMiddleware` ve `HttpBuiltinMiddleware` (`@omnitron-dev/titan/netron/transport/http`) üzerinde hazır ara yazılım fabrikaları da sunar:

| Ad Alanı | Hazır ara yazılım yardımcıları |
| --- | --- |
| `NetronBuiltinMiddleware` | `requestId`, `logging`, `metrics`, `tracingMiddleware`, `validationMiddleware`, `rateLimit`, `circuitBreaker`, `timeoutMiddleware`, `retryMiddleware`, `cachingMiddleware`, `authenticationMiddleware`, `authorizationMiddleware`, `compressionMiddleware` (ayrıca `*Middleware` takma adları) |
| `HttpBuiltinMiddleware` | `cors`, `compression`, `bodyParserMiddleware`, `securityHeadersMiddleware`, `requestIdMiddleware`, `requestLoggingMiddleware` |

## Dekoratörler aracılığıyla metot başına ilke {#per-method-policy-via-decorators}

`@omnitron-dev/titan/decorators` içindeki metot dekoratörleri (`@Auth`, `@RateLimit`, `@Cache`) ara yazılım sınıfları **değildir** — metot üzerine `reflect-metadata` damgalarlar (`METHOD_AUTH`, `METHOD_RATE_LIMIT`, `METHOD_CACHE`).

- **`@Auth` (ve `@Public({ auth })`)**, Netron'un HTTP kimlik doğrulama ara yazılımı ve WebSocket / TCP / Unix üzerindeki satır içi dağıtım yolu tarafından otomatik olarak **uygulanır**.
- **`@omnitron-dev/titan/decorators` içindeki `@RateLimit` ve `@Cache`**, `v0.4.43` sürümünde yalnızca meta veri ekler — Netron dağıtıcısı bunları otomatik olarak **uygulamaz**. Metot başına hız sınırlama için [`@omnitron-dev/titan-ratelimit`](../modules/ratelimit.mdx) paketindeki `@RateLimit` dekoratörünü veya `@Auth({ policies })` içinde `BuiltInPolicies.rateLimit` kullanın; dinleyici genelindeki istek bütçeleri için ise aktarım sunucusunda `TransportRequestLimiter` / `options.rateLimit` yapılandırın.

```typescript
import { Public, Auth } from '@omnitron-dev/titan/decorators';
import { RateLimit } from '@omnitron-dev/titan-ratelimit';

@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, windowMs: 60_000 })
async dangerousOp() { /* … */ }
```

Yetkilendirme ilkesi doğrudan `@Public` üzerinde satır içi olarak da ifade edilebilir (`@Public({ auth: { roles: ['admin'], scopes: ['write:users'] } })`).

## Ara yazılımı belirli metotlarla sınırlandırma {#scoping-middleware-to-specific-methods}

`@Skip` dekoratörü yoktur. Bir ara yazılımı sınırlandırmak (veya hariç tutmak) için `MiddlewareConfig` üzerindeki kayıt filtrelerini — `services` / `methods` (string listesi veya `RegExp`) ve `condition` — kullanın:

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

Yerleşik kimlik doğrulama ara yazılımı (`createAuthMiddleware` / `NetronAuthMiddleware`) ayrıca `skipServices` / `skipMethods` seçeneklerini (`AuthMiddlewareOptions`) kabul eder ve herhangi bir ara yazılım, kendi aşamasının geri kalanını kısa devre yapmak için `ctx.skipRemaining` değerini ayarlayabilir (işlem hattı bunu `MiddlewarePipeline` içindeki `ctx.skipRemaining` noktasında uygular).

## İsteği değiştirme {#modifying-the-request}

Ara yazılım, `next()` çağrısından önce `ctx.input` üzerinde değişiklik yapabilir — örneğin girdiyi normalleştirmek veya türetilmiş veriler eklemek için:

```typescript
const trim: MiddlewareFunction = async (ctx, next) => {
  if (Array.isArray(ctx.input)) {
    ctx.input = ctx.input.map(a => typeof a === 'string' ? a.trim() : a);
  }
  await next();
};
```

Değişikliği ölçülü yapın. İçerik kuralları için metot başına doğrulama daha uygundur; ara yazılım ise kesişen dönüşümleri (normalleştirme, kırpma, kanonik biçime dönüştürme) üstlenmelidir.

## Yanıtı değiştirme {#modifying-the-response}

`next()` dağıtımı çalıştırır ve `ctx.result` alanını doldurur; sonrasında bunu dönüştürün:

```typescript
const stamp: MiddlewareFunction = async (ctx, next) => {
  await next();
  if (typeof ctx.result === 'object' && ctx.result !== null) {
    ctx.result = { ...ctx.result, _serverTimeMs: Date.now() };
  }
};
```

Yanıt zarfları (envelopes), sürüm damgalama ve veri gizleme (redaction) için kullanışlıdır.

## Hata yakalama {#error-interception}

Dağıtım hataları `next()` çağrısından fırlatılan bir hata olarak yüzeye çıkar (ve ayrıca `ctx.error` üzerine yazılır). Yaygın kalıp şudur:

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

const mapErrors: MiddlewareFunction = async (ctx, next) => {
  try {
    await next();
  } catch (e) {
    if (e instanceof TitanError && e.code === ErrorCode.NOT_FOUND) {
      // Convert framework NOT_FOUND error to project-specific shape.
      throw new ProjectNotFoundError(e.message, { /* … */ });
    }
    throw e;
  }
};
```

Hataları yutmaktan kaçının. Ara yazılımın bastırdığı hatalar sessiz başarısızlıklara dönüşür; istemci gerçek bir sonucu olmayan başarılı bir yanıt görür.

## Anti-pattern'ler {#anti-patterns}

- **`next()` fonksiyonunu birden fazla kez çağırmak.** Sonuç tanımsızdır. Zincirdeki bazı ara yazılımlar iki kez çalışır; istemci iki yanıt veya bozuk bir yanıt alabilir.
- **Bir koşula bağlı olarak `next()` çağrısını atlamak.** Metodu atlarsanız bir dönüş değeri üretmeniz gerekir. Atlama, önbellekleme ara yazılımı için doğru kalıptır (önbellekteki değeri döndürün); koruyucular (guards) için bunun yerine bir hata fırlatın.
- **Uzun süren asenkron işler.** Her ara yazılım çağrı süresini uzatır. Ara yazılımları hızlı tutun veya `next()` döndükten sonra asenkron olarak çalıştırın (örneğin asenkron günlükleme).
- **Ara yazılımlar arasında global değişkenler üzerinden durum paylaşmak.** `ctx.metadata` kullanın — çağrı başına özeldir ve izoledir.
