---
sidebar_position: 3
id: "tr/titan/netron/middleware"
slug: "/tr/docs/titan/netron/middleware"
title: "RPC Ara Katmanı"
description: "Kesişen sorumluluklar için çağrı bazlı sarmalama."
locale: "tr"
canonicalId: "titan/netron/middleware"
canonicalSha256: "a079a8ed4c3b3a72"
---

# RPC Ara Katmanı {#rpc-middleware}

RPC ara katmanı, HTTP üzerinden yapılan Netron çağrılarını sarmalar. Sunucu
tarafında, dağıtım (dispatch) aşamasının etrafında çalışır. Kimlik doğrulama
kontrolleri, hız sınırlama (rate limiting), izleme (tracing), günlükleme ve
metrikler gibi tüm çağrılara eşit biçimde uygulanan kesişen sorumluluklar için
kullanın.

Ara katman **bir HTTP aktarım (transport) özelliğidir**. İş hattı (pipeline)
`netron/transport/http/middleware/` dizininde yer alır ve gerçek API yüzeyi
`MiddlewarePipeline` sınıfıdır (`netron/transport/http/middleware/pipeline.ts`
içindeki `MiddlewarePipeline`) — bir `INetronMiddleware` arayüzü veya
`netron.use()` metodu yoktur. Kalıcı aktarımlar (WebSocket / TCP / Unix) bu iş
hattını **oluşturmaz**. Bunun yerine, paket dağıtımı sırasında HTTP kimlik
doğrulama ara katmanının kullandığı çağrı yetkilendirme işlevini doğrudan
çağırırlar: kayıtlı ACL'ler, tanımlanan metot gereksinimleri ve isteğe bağlı
varsayılan reddetme (default-deny). Çağrı sarmalayıcısı ortaya çıkan yetki
bağlamını alır. Dolayısıyla bu sayfadaki kalıplar yalnızca HTTP üzerinden hizmet
verdiğinizde geçerlidir. (Aşağıda kullanılan aktarımdan bağımsız *bağlam* türü
`NetronMiddlewareContext`, `netron/transport/http/middleware/types.ts` dosyasında
tek bir kez tanımlanır ve HTTP'ye özgü genişletme tarafından yeniden kullanılır.)

> Konteyner çözümlemesini sarmalayan **DI ara katmanı** ile karıştırmayın.
> Aradaki fark için [DI Ara Katmanı](../di/middleware.md) sayfasına bakın.

## Ara katman işlevi {#the-middleware-function}

Bir ara katman, `handle()` metoduna sahip bir sınıf değil, düz bir işlevdir:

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
- `error` — dağıtım sırasında bir hata fırlatıldıysa ayarlanır.
- `metadata` — çağrı bazlı veriler için bir `Map<string, unknown>`; kimlik
  doğrulama bağlamı ve yetkilendirme başlığı burada yer alır
  (`ctx.metadata.get('authContext')`).
- `timing` — `{ start, middlewareTimes }`.
- `signal` / `deadline` — `getCurrentInvocationContext()` ile paylaşılan
  isteğe bağlı `AbortSignal` ve yerel `performance.now()` çağrı bitiş süresi.
- `skipRemaining` — aşamanın geri kalanını kısa devre yaparak atlamak için
  `true` olarak ayarlayın.

HTTP'ye özgü `HttpMiddlewareContext`, bunu `request`, `response`, `route`,
`params`, `query`, `body`, `cookies` alanlarıyla genişletir.

`next()` bir sonraki ara katmanı (veya dağıtımı) çağırır. `Promise<void>`
döndürür — döndürülecek bir sonuç yoktur; bunun yerine `ctx.result` üzerinden
okuma/yazma yapın.

## Ara katman kaydetme {#registering-middleware}

Ara katman, `Netron` üzerine değil HTTP sunucusunun `MiddlewarePipeline`
(`httpServer.globalPipeline`) örneği üzerine kaydedilir. İş hattı şunları sunar:

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

Her kayıt isteğe bağlı bir `MiddlewareConfig`
(`{ name, priority?, condition?, onError?, services?, methods? }`) ve bir
`MiddlewareStage` alır. Uygulamada HTTP sunucusu kendi varsayılanlarını
(request-id, token çıkarma, `NetronAuthMiddleware`) bağlar; uygulama başlatma
(bootstrap) kodu ise aktarımı oluşturduğu yerde özel ara katmanları ekler.

## Aşamalar ve sıralama {#stages-and-order}

İş hattı beş **aşama** (`MiddlewareStage`) hâlinde çalışır ve her aşama içinde
ara katmanlar `priority` değerine göre sıralanır (düşük olan önce çalışır,
varsayılan `100`):

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — en erken aşama; HTTP sunucusu request-id ve token
  çıkarmayı buraya kaydeder.
- **`PRE_INVOKE`** — metot çalışmadan önce; kimlik doğrulama/yetkilendirme
  (`NetronAuthMiddleware`), hız sınırlama ve doğrulama buraya aittir.
- **`POST_INVOKE` / `POST_PROCESS`** — dağıtım sonrasında; yanıt şekillendirme,
  sıkıştırma, günlükleme.
- **`ERROR`** — bir aşama hata fırlattığında çalışır.

Daha düşük bir `priority` vererek ucuz kontrolleri maliyetli olanların önüne
koyun (örneğin ağır bir ayrıştırma işleminden önce hız sınırı kontrolü).

## Özel bir ara katman — zamanlama {#a-custom-middleware--timing}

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

Titan ayrıca `NetronBuiltinMiddleware` ve `HttpBuiltinMiddleware`
(`@omnitron-dev/titan/netron/transport/http`) üzerinde hazır ara katman
fabrikaları sunar:

| Ad Alanı | Hazır ara katman yardımcıları |
| --- | --- |
| `NetronBuiltinMiddleware` | `requestId`, `logging`, `metrics`, `tracingMiddleware`, `validationMiddleware`, `rateLimit`, `circuitBreaker`, `timeoutMiddleware`, `retryMiddleware`, `cachingMiddleware`, `authenticationMiddleware`, `authorizationMiddleware`, `compressionMiddleware` (artı `*Middleware` takma adları) |
| `HttpBuiltinMiddleware` | `cors`, `compression`, `bodyParserMiddleware`, `securityHeadersMiddleware`, `requestIdMiddleware`, `requestLoggingMiddleware` |

## Dekoratörler aracılığıyla metot bazlı ilke {#per-method-policy-via-decorators}

`@omnitron-dev/titan/decorators` paketindeki metot dekoratörleri (`@Auth`,
`@RateLimit`, `@Cache`) ara katman sınıfları **değildir** — metot üzerine
`reflect-metadata` verisi işlerler (`METHOD_AUTH`, `METHOD_RATE_LIMIT`,
`METHOD_CACHE`).

- **`@Auth` (ve `@Public({ auth })`)** Netron'un HTTP kimlik doğrulama ara
  katmanı ve WebSocket / TCP / Unix üzerindeki satır içi dağıtım yolu
  tarafından otomatik olarak uygulanır.
- **`@omnitron-dev/titan/decorators` paketindeki `@RateLimit` ve `@Cache`**
  `v0.4.45` sürümünde yalnızca üst veri (metadata) ekler — Netron dağıtıcısı
  bunları otomatik olarak **uygulamaz**. Metot bazlı hız sınırlama için
  [`@omnitron-dev/titan-ratelimit`](../modules/ratelimit.mdx) paketindeki
  `@RateLimit` dekoratörünü veya `@Auth({ policies })` içinde
  `BuiltInPolicies.rateLimit` kullanın; dinleyici genelindeki istek bütçeleri
  için ise aktarım sunucusunda `TransportRequestLimiter` / `options.rateLimit`
  yapılandırın.

```typescript
import { Public, Auth } from '@omnitron-dev/titan/decorators';
import { RateLimit } from '@omnitron-dev/titan-ratelimit';

@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, windowMs: 60_000 })
async dangerousOp() { /* … */ }
```

Yetkilendirme ilkesi doğrudan `@Public` üzerinde satır içi olarak da ifade
edilebilir (`@Public({ auth: { roles: ['admin'], scopes: ['write:users'] } })`).

## Ara katmanı belirli metotlarla sınırlandırma {#scoping-middleware-to-specific-methods}

Bir `@Skip` dekoratörü yoktur. Ara katmanı sınırlandırmak (veya hariç tutmak)
için `MiddlewareConfig` üzerindeki kayıt filtrelerini kullanın — `services` /
`methods` (dize listesi veya `RegExp`) ve `condition`:

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

Yerleşik kimlik doğrulama ara katmanı (`createAuthMiddleware` /
`NetronAuthMiddleware`) ayrıca `skipServices` / `skipMethods` seçeneklerini
(`AuthMiddlewareOptions`) kabul eder ve herhangi bir ara katman, aşamasının
geri kalanını kısa devre yapmak için `ctx.skipRemaining` değerini
ayarlayabilir (bu değer `MiddlewarePipeline` içinde `ctx.skipRemaining`
noktasında iş hattı tarafından dikkate alınır).

## İsteği değiştirme {#modifying-the-request}

Ara katman, `next()` işlevini çağırmadan önce `ctx.input` üzerinde değişiklik
yapabilir — örneğin girdiyi normalleştirebilir veya türetilmiş veri enjekte
edebilir:

```typescript
const trim: MiddlewareFunction = async (ctx, next) => {
  if (Array.isArray(ctx.input)) {
    ctx.input = ctx.input.map(a => typeof a === 'string' ? a.trim() : a);
  }
  await next();
};
```

Değişiklikleri ölçülü yapın. İçerik kuralları için metot bazlı doğrulama daha
uygundur; ara katman ise kesişen dönüşümleri (normalleştirme, boşluk kırpma,
kanonik biçime dönüştürme) üstlenmelidir.

## Yanıtı değiştirme {#modifying-the-response}

`next()` dağıtımı çalıştırır ve `ctx.result` alanını doldurur; sonrasında bunu
dönüştürün:

```typescript
const stamp: MiddlewareFunction = async (ctx, next) => {
  await next();
  if (typeof ctx.result === 'object' && ctx.result !== null) {
    ctx.result = { ...ctx.result, _serverTimeMs: Date.now() };
  }
};
```

Yanıt zarfları, sürüm damgalama ve gizleme/sansürleme (redaction) işlemleri
için kullanışlıdır.

## Hata yakalama {#error-interception}

Dağıtım hataları `next()` çağrısından fırlatılan bir hata olarak yüzeye çıkar
(ve ayrıca `ctx.error` üzerine atanır). Yaygın kalıp:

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

Hataları yutmaktan kaçının. Ara katmanın bastırdığı hatalar sessiz
başarısızlıklara dönüşür; istemci gerçek bir sonucu olmayan başarılı bir yanıt
görür.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **`next()` işlevini birden fazla kez çağırmak.** Sonucu tanımsızdır.
  Zincirdeki bazı ara katmanlar iki kez çalışır; istemci iki yanıt veya bozuk
  bir yanıt alabilir.
- **Bir koşula bağlı olarak `next()` çağrısını atlamak.** Metodu atlarsanız bir
  dönüş değeri üretmelisiniz. Atlamak, önbellekleme ara katmanı için doğru
  kalıptır (önbellekteki değeri döndürün); koruyucular (guards) için ise bunun
  yerine bir hata fırlatın.
- **Uzun süren eşzamansız işlemler.** Her ara katman çağrı süresini uzatır.
  Ara katmanı hızlı tutun veya `next()` döndükten sonra eşzamansız olarak
  çalıştırın (örneğin eşzamansız günlükleme).
- **Global değişkenler üzerinden ara katmanlar arasında durum paylaşmak.**
  `ctx.metadata` kullanın — çağrı bazlıdır ve yalıtılmıştır.
