---
sidebar_position: 3
id: "tr/titan/netron/middleware"
slug: "/tr/docs/titan/netron/middleware"
title: "RPC Ara Katmanı"
description: "Kesişen ilgiler (cross-cutting concerns) için çağrı bazlı sarmalama."
locale: "tr"
canonicalId: "titan/netron/middleware"
canonicalSha256: "ecf71613ca05ed8b"
---

# RPC Ara Katmanı {#rpc-middleware}

RPC ara katmanı (middleware), HTTP üzerinden yapılan Netron çağrılarını sarmalar. Sunucu tarafında, dağıtım (dispatch) işleminin etrafında çalışır. Bunu tüm çağrılara tekdüze biçimde uygulanan kesişen ilgiler — kimlik doğrulama kontrolleri, hız sınırlama (rate limiting), izleme (tracing), günlükleme (logging) ve metrik toplama — için kullanın.

Ara katman, **bir HTTP aktarım (transport) özelliğidir**. İşlem hattı (pipeline) `netron/transport/http/middleware/` altında yer alır ve asıl arayüz `MiddlewarePipeline` sınıfıdır (`netron/transport/http/middleware/pipeline.ts` içindeki `MiddlewarePipeline`) — ne bir `INetronMiddleware` arayüzü ne de bir `netron.use()` metodu vardır. Kalıcı aktarımlar (WebSocket / TCP / Unix) bu işlem hattını **oluşturmaz**. Bunun yerine paket dağıtımı sırasında HTTP kimlik doğrulama ara katmanının kullandığı aynı çağrı yetkilendirme fonksiyonunu çağırırlar: kayıtlı ACL'ler, bildirilen metot gereksinimleri ve isteğe bağlı varsayılan reddetme (default-deny). Çağrı sarmalayıcısı (invocation wrapper) ortaya çıkan yetki bağlamını (authority context) alır. Dolayısıyla bu sayfadaki kalıplar yalnızca HTTP üzerinden hizmet verdiğinizde geçerlidir. (Aşağıda kullanılan aktarımdan bağımsız *bağlam* türü olan `NetronMiddlewareContext`, `netron/transport/http/middleware/types.ts` içindeki `NetronMiddlewareContext` konumunda bir kez tanımlanır ve HTTP'ye özgü uzantı tarafından yeniden kullanılır.)

> Konteyner çözümlemesini sarmalayan **DI ara katmanı** ile karıştırmayın. Aradaki fark için [DI Ara Katmanı](../di/middleware.md) sayfasına bakın.

## Ara katman fonksiyonu {#the-middleware-function}

Bir ara katman, `handle()` metoduna sahip bir sınıf değil, sade bir fonksiyondur:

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
- `input` — çağrı girdisi; `result` — dönüş değeri (`next()` çağrısı etrafında ayarlanır).
- `error` — dağıtım sırasında hata fırlatıldıysa ayarlanır.
- `metadata` — çağrı bazlı veriler için bir `Map<string, unknown>`; kimlik doğrulama bağlamı ve yetkilendirme başlığı burada tutulur (`ctx.metadata.get('authContext')`).
- `timing` — `{ start, middlewareTimes }`.
- `skipRemaining` — aşamanın geri kalanını kısa devre yaptırmak (atlamak) için `true` olarak ayarlanır.

HTTP'ye özgü `HttpMiddlewareContext`, bunu `request`, `response`, `route`, `params`, `query`, `body`, `cookies` alanlarıyla genişletir.

`next()`, bir sonraki ara katmanı (veya dağıtımı) çağırır. `Promise<void>` döndürür — döndürülecek bir sonuç yoktur; bunun yerine `ctx.result` üzerinden okuma/yazma yapın.

## Ara katman kaydetme {#registering-middleware}

Ara katman `Netron` üzerine değil, HTTP sunucusunun `MiddlewarePipeline` nesnesine kaydedilir. İşlem hattı şu metotları sunar:

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

Her kayıt, isteğe bağlı bir `MiddlewareConfig` (`{ name, priority?, condition?, onError?, services?, methods? }`) ve bir `MiddlewareStage` alır. Pratikte HTTP sunucusu kendi varsayılanlarını (request-id, token çıkarımı, `NetronAuthMiddleware`) bağlar; uygulama başlatma (bootstrap) kodu ise aktarımı oluşturduğu yerde özel ara katmanları ekler.

## Aşamalar ve sıralama {#stages-and-order}

İşlem hattı beş **aşama** (`MiddlewareStage`) hâlinde çalışır ve bir aşama içinde ara katmanlar `priority` değerine göre sıralanır (düşük değer daha önce çalışır, varsayılan `100`):

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — en erken aşama; HTTP sunucusu request-id ve token çıkarımını buraya kaydeder.
- **`PRE_INVOKE`** — metot çalışmadan önce; kimlik doğrulama/yetkilendirme (`NetronAuthMiddleware`), hız sınırlama ve doğrulama buraya aittir.
- **`POST_INVOKE` / `POST_PROCESS`** — dağıtımdan sonra; yanıt şekillendirme, sıkıştırma, günlükleme.
- **`ERROR`** — bir aşama hata fırlattığında çalışır.

Daha düşük bir `priority` vererek düşük maliyetli kontrolleri maliyetli olanlardan (örneğin ağır bir ayrıştırma işleminden önce hız sınırı kontrolünü) önceye koyun.

## Özel bir ara katman — zamanlama {#a-custom-middleware--timing}

```typescript
import { type MiddlewareFunction, MiddlewareStage } from '@omnitron-dev/titan/netron/transport/http/middleware';

const timingMiddleware: MiddlewareFunction = async (ctx, next) => {
  const t0 = performance.now();
  try {
    await next();
    metrics.histogram('rpc.duration_ms', {
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'ok',
    }).observe(performance.now() - t0);
  } catch (e) {
    metrics.histogram('rpc.duration_ms', {
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'error',
    }).observe(performance.now() - t0);
    throw e;
  }
};

pipeline.use(timingMiddleware, { name: 'timing', priority: 5 }, MiddlewareStage.PRE_INVOKE);
```

Titan ayrıca `NetronBuiltinMiddleware` (metrikler, günlükleme, devre kesici / circuit-breaker, yeniden deneme, önbellekleme, …) ve `HttpBuiltinMiddleware` (CORS, sıkıştırma, gövde ayrıştırma, güvenlik başlıkları) üzerinde hazır fabrika fonksiyonları da sunar.

## Dekoratörler aracılığıyla metot bazlı ilke {#per-method-policy-via-decorators}

Metot dekoratörleri (`@Auth`, `@RateLimit`, `@Cache`) ara katman sınıfları **değildir** — metot üzerine `reflect-metadata` damgalarlar (`decorators/core.ts`, `:805`, `:822` içindeki `Auth` dekoratörü `METHOD_AUTH` / `METHOD_RATE_LIMIT` / `METHOD_CACHE` değerlerini saklar). Kimlik doğrulama ara katmanı (ve WS/TCP üzerinde satır içi dağıtım yolu) bu üstveriyi okur ve uygular:

```typescript
@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, window: 60_000 })
async dangerousOp() { /* … */ }
```

Aynı ilke `@Public` dekoratörünün kendi içinde satır içi olarak da ifade edilebilir (`@Public({ auth: { roles: ['admin'] }, rateLimit: { limit: 5, window: 60_000 } })`); bağımsız dekoratörler yalnızca ilgileri görsel olarak ayrı tutar.

Her iki durumda da uygulama, işlem hattının kimlik doğrulama/hız sınırlama adımının *içinde* (veya WS/TCP üzerinde satır içi olarak) çalışır — metot başına ayrı bir ara katman örneği yoktur. Ağır işi (token doğrulama, kullanıcı çözümleme) küresel adım üstlenir; dekoratör üstverisi ise ilgili ilkeyi sağlar.

## Ara katmanı belirli metotlarla sınırlandırma {#scoping-middleware-to-specific-methods}

`@Skip` dekoratörü yoktur. Bir ara katmanı sınırlandırmak (veya hariç tutmak) için `MiddlewareConfig` üzerindeki kayıt filtrelerini — `services` / `methods` (dize listesi veya `RegExp`) ve `condition` — kullanın:

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

Yerleşik kimlik doğrulama ara katmanı (`createAuthMiddleware` / `NetronAuthMiddleware`) ayrıca `skipServices` / `skipMethods` seçeneklerini (`AuthMiddlewareOptions`) kabul eder ve herhangi bir ara katman, kendi aşamasının geri kalanını kısa devre yaptırmak için `ctx.skipRemaining` değerini ayarlayabilir (bu değer işlem hattı tarafından `MiddlewarePipeline` içindeki `ctx.skipRemaining` noktasında dikkate alınır).

## İsteği değiştirme {#modifying-the-request}

Ara katman, `next()` çağrısından önce `ctx.input` üzerinde değişiklik yapabilir — örneğin girdiyi normalleştirebilir veya türetilmiş veri ekleyebilir:

```typescript
const trim: MiddlewareFunction = async (ctx, next) => {
  if (Array.isArray(ctx.input)) {
    ctx.input = ctx.input.map(a => typeof a === 'string' ? a.trim() : a);
  }
  await next();
};
```

Değişiklikleri ölçülü kullanın. İçerik kuralları için metot bazlı doğrulama daha uygundur; ara katman ise kesişen dönüşümleri (normalleştirme, kırpma, kanonik biçime dönüştürme) ele almalıdır.

## Yanıtı değiştirme {#modifying-the-response}

`next()` dağıtımı çalıştırır ve `ctx.result` alanını doldurur; ardından bunu dönüştürebilirsiniz:

```typescript
const stamp: MiddlewareFunction = async (ctx, next) => {
  await next();
  if (typeof ctx.result === 'object' && ctx.result !== null) {
    ctx.result = { ...ctx.result, _serverTimeMs: Date.now() };
  }
};
```

Yanıt zarfları (response envelopes), sürüm damgalama ve hassas veri maskeleme (redaction) için kullanışlıdır.

## Hata yakalama {#error-interception}

Dağıtım hataları `next()` çağrısından fırlatılan bir hata olarak ortaya çıkar (ve `ctx.error` üzerine de yazılır). Yaygın kalıp şudur:

```typescript
const mapErrors: MiddlewareFunction = async (ctx, next) => {
  try {
    await next();
  } catch (e) {
    if (e instanceof NotFoundError) {
      // Convert framework error to project-specific shape.
      throw new ProjectNotFoundError(e.message, { /* … */ });
    }
    throw e;
  }
};
```

Hataları yutmaktan kaçının. Ara katmanın bastırdığı hatalar sessiz başarısızlıklara dönüşür; istemci gerçek bir sonucu olmayan başarılı bir yanıt görür.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **`next()` fonksiyonunu birden fazla kez çağırmak.** Sonuç tanımsızdır. Zincirdeki bazı ara katmanlar iki kez çalışır; istemci iki yanıt veya bozuk bir yanıt alabilir.
- **Bir koşula bağlı olarak `next()` çağrısını atlamak.** Metodu atlarsanız bir dönüş değeri üretmeniz gerekir. Atlama, önbellekleme ara katmanı için doğru kalıptır (önbellekteki bir değeri döndürürsünüz); koruyucular (guards) için ise bunun yerine bir hata fırlatın.
- **Uzun süren eşzamansız (async) işler.** Her ara katman çağrı süresini uzatır. Ara katmanı hızlı tutun veya `next()` döndükten sonra eşzamansız olarak çalıştırın (ör. eşzamansız günlükleme).
- **Ara katmanlar arasında genel (global) değişkenlerle durum paylaşmak.** `ctx.metadata` kullanın — çağrı bazlıdır ve yalıtılmıştır.
