---
sidebar_position: 3
id: "tr/titan/netron/middleware"
slug: "/tr/docs/titan/netron/middleware"
title: "RPC Ara Katmanı"
description: "Kesişen sorumluluklar için çağrı başına sarmalama."
locale: "tr"
canonicalId: "titan/netron/middleware"
canonicalSha256: "dcd77b3bb2a25a96"
---

# RPC Ara Katmanı {#rpc-middleware}

RPC ara katmanı, HTTP üzerinden yapılan Netron çağrılarını sarmalar. Sunucu
tarafında, çağrı dağıtımı (dispatch) çevresinde çalışır. Kimlik doğrulama
kontrolleri, hız sınırlama (rate limiting), izleme (tracing), günlükleme (logging)
ve metrikler gibi her yerde tekdüze uygulanan kesişen sorumluluklar için kullanın.

Ara katman **bir HTTP aktarımı (HTTP-transport) özelliğidir**. İş hattı
`netron/transport/http/middleware/` dizininde yer alır ve asıl arayüz
`MiddlewarePipeline` sınıfıdır (`netron/transport/http/middleware/pipeline.ts`
içindeki `MiddlewarePipeline`) — `INetronMiddleware` arayüzü ya da
`netron.use()` metodu yoktur. Kalıcı aktarım katmanları (WebSocket / TCP / Unix)
bu iş hattını **oluşturmaz**. Bunun yerine, paket dağıtımı sırasında HTTP kimlik
doğrulama ara katmanının kullandığı aynı çağrı yetkilendirme fonksiyonunu
çağırırlar: kayıtlı ACL'ler, tanımlı metot gereksinimleri ve isteğe bağlı
varsayılan reddetme (default-deny). Çağrı sarmalayıcısı (invocation wrapper)
bunun sonucunda oluşan yetki bağlamını alır. Dolayısıyla bu sayfadaki kalıplar
HTTP üzerinden hizmet verdiğinizde geçerlidir. (Aşağıda kullanılan aktarımdan
bağımsız *bağlam* türü `NetronMiddlewareContext`,
`netron/transport/http/middleware/types.ts` içindeki `NetronMiddlewareContext`
konumunda bir kez tanımlanır ve HTTP'ye özgü uzantı tarafından yeniden kullanılır.)

> Kapsayıcı çözümlemesini sarmalayan **DI ara katmanı** ile karıştırmayın.
> Aradaki fark için [DI Ara Katmanı](../di/middleware.md) sayfasına bakın.

## Ara katman fonksiyonu {#the-middleware-function}

Bir ara katman, `handle()` metoduna sahip bir sınıf değil, düz bir fonksiyondur:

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
- `input` — çağrı girdisi; `result` — dönüş değeri (`next()` etrafında ayarlanır).
- `error` — dağıtım sırasında hata fırlatıldıysa ayarlanır.
- `metadata` — çağrı başına veriler için `Map<string, unknown>`; kimlik
  doğrulama bağlamı ve yetkilendirme başlığı burada tutulur
  (`ctx.metadata.get('authContext')`).
- `timing` — `{ start, middlewareTimes }`.
- `skipRemaining` — aşamanın geri kalanını kısa devre yapmak için `true` olarak ayarlanır.

HTTP'ye özgü `HttpMiddlewareContext`, bunu `request`, `response`, `route`,
`params`, `query`, `body`, `cookies` alanlarıyla genişletir.

`next()` bir sonraki ara katmanı (veya dağıtımı) çağırır. `Promise<void>`
döndürür — döndürülecek bir sonuç yoktur; bunun yerine `ctx.result` alanını
okuyup yazın.

## Ara katman kaydetme {#registering-middleware}

Ara katman, `Netron` üzerine değil HTTP sunucusunun `MiddlewarePipeline`
nesnesine kaydedilir. İş hattı şunları sunar:

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

Her kayıt isteğe bağlı bir `MiddlewareConfig`
(`{ name, priority?, condition?, onError?, services?, methods? }`) ve bir
`MiddlewareStage` alır. Pratikte HTTP sunucusu kendi varsayılanlarını
(request-id, token çıkarma, `NetronAuthMiddleware`) kendisi bağlar; uygulama
başlatma (bootstrap) kodu ise aktarım katmanını oluşturduğu yerde özel ara
katmanları ekler.

## Aşamalar ve sıralama {#stages-and-order}

İş hattı beş **aşama** (`MiddlewareStage`) halinde çalışır ve bir aşama
içinde ara katmanlar `priority` değerine göre sıralanır (düşük olan önce
çalışır, varsayılan `100`):

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — en erken aşamadır; HTTP sunucusu request-id ve token
  çıkarma işlemlerini buraya kaydeder.
- **`PRE_INVOKE`** — metot çalışmadan önce; kimlik doğrulama/yetkilendirme
  (`NetronAuthMiddleware`), hız sınırlama ve doğrulama buraya aittir.
- **`POST_INVOKE` / `POST_PROCESS`** — dağıtımdan sonra; yanıt biçimlendirme,
  sıkıştırma, günlükleme.
- **`ERROR`** — bir aşama hata fırlattığında çalışır.

Daha düşük bir `priority` vererek ucuz kontrolleri pahalı olanların önüne koyun
(örneğin ağır bir ayrıştırma işleminden önce hız sınırı sorgusu).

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

Titan ayrıca `NetronBuiltinMiddleware` ve `HttpBuiltinMiddleware`
(`@omnitron-dev/titan/netron/transport/http`) üzerinde hazır ara katman
fabrikaları sunar:

| Ad Alanı | Hazır ara katman yardımcıları |
| --- | --- |
| `NetronBuiltinMiddleware` | `requestId`, `logging`, `metrics`, `tracingMiddleware`, `validationMiddleware`, `rateLimit`, `circuitBreaker`, `timeoutMiddleware`, `retryMiddleware`, `cachingMiddleware` |
| `HttpBuiltinMiddleware` | `cors`, `compression`, `bodyParserMiddleware`, `securityHeadersMiddleware`, `requestIdMiddleware`, `requestLoggingMiddleware` |

## Dekoratörler aracılığıyla metot başına ilke {#per-method-policy-via-decorators}

Metot dekoratörleri (`@Auth`, `@RateLimit`, `@Cache`) ara katman sınıfları
**değildir** — bunlar metoda `reflect-metadata` işler (`decorators/core.ts`,
`:805`, `:822` içindeki `Auth` dekoratörü; `METHOD_AUTH` / `METHOD_RATE_LIMIT` /
`METHOD_CACHE` değerlerini saklar). Kimlik doğrulama ara katmanı (ve WS/TCP
üzerinde satır içi dağıtım yolu) bu üstveriyi okur ve uygular:

```typescript
@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, window: 60_000 })
async dangerousOp() { /* … */ }
```

Aynı ilke doğrudan `@Public` üzerinde satır içi olarak da ifade edilebilir
(`@Public({ auth: { roles: ['admin'] }, rateLimit: { limit: 5, window: 60_000 } })`);
bağımsız dekoratörler yalnızca sorumlulukları görsel olarak ayrı tutar.

Her iki durumda da uygulama, iş hattının kimlik doğrulama/hız sınırlama
adımının *içinde* (veya WS/TCP üzerinde satır içi olarak) çalışır — metot başına
ayrı bir ara katman örneği yoktur. Ağır işi (token doğrulama, kullanıcı
çözümleme) küresel adım yapar; dekoratör üstverisi ise ilgili ilkeyi sağlar.

## Ara katmanı belirli metotlarla sınırlandırma {#scoping-middleware-to-specific-methods}

`@Skip` dekoratörü yoktur. Bir ara katmanı sınırlandırmak (veya hariç tutmak)
için `MiddlewareConfig` üzerindeki kayıt filtrelerini — `services` /
`methods` (dize listesi veya `RegExp`) ve `condition` — kullanın:

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

Yerleşik kimlik doğrulama ara katmanı (`createAuthMiddleware` /
`NetronAuthMiddleware`) ayrıca `skipServices` / `skipMethods` seçeneklerini
(`AuthMiddlewareOptions`) kabul eder ve herhangi bir ara katman bulunduğu
aşamanın geri kalanını kısa devre yapmak için `ctx.skipRemaining` değerini
ayarlayabilir (iş hattı tarafından `MiddlewarePipeline` içindeki
`ctx.skipRemaining` noktasında dikkate alınır).

## İsteği değiştirme {#modifying-the-request}

Ara katman, `next()` çağrısından önce `ctx.input` üzerinde değişiklik
yapabilir — örneğin girdiyi normalleştirmek veya türetilmiş veri enjekte
etmek için:

```typescript
const trim: MiddlewareFunction = async (ctx, next) => {
  if (Array.isArray(ctx.input)) {
    ctx.input = ctx.input.map(a => typeof a === 'string' ? a.trim() : a);
  }
  await next();
};
```

Değişiklikleri ölçülü yapın. İçerik kuralları için metot başına doğrulama daha
uygundur; ara katman ise kesişen dönüşümleri (normalleştirme, kırpma, kanonik
biçime dönüştürme) üstlenmelidir.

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

Yanıt zarfları (response envelopes), sürüm damgalama ve gizli veri maskeleme
(redaction) için kullanışlıdır.

## Hata yakalama {#error-interception}

Dağıtım hataları `next()` çağrısından fırlatılan bir hata olarak yüzeye çıkar
(ve ayrıca `ctx.error` üzerine de atanır). Yaygın kalıp:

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

## Anti-desenler {#anti-patterns}

- **`next()` fonksiyonunu birden fazla kez çağırmak.** Sonuç tanımsızdır.
  Zincirdeki bazı ara katmanlar iki kez çalışır; istemci iki yanıt veya bozuk
  bir yanıt alabilir.
- **Bir koşula bağlı olarak `next()` çağrısını atlamak.** Metodu atlarsanız bir
  dönüş değeri üretmelisiniz. Atlama, önbellekleme ara katmanı için doğru
  kalıptır (önbelleğe alınmış değeri döndürün); koruyucular (guards) için ise
  bunun yerine hata fırlatın.
- **Uzun süren eşzamansız (async) işler.** Her ara katman çağrı süresini
  uzatır. Ara katmanları hızlı tutun veya `next()` döndükten sonra eşzamansız
  olarak çalıştırın (ör. eşzamansız günlükleme).
- **Ara katmanlar arasında küresel değişkenler üzerinden durum paylaşmak.**
  `ctx.metadata` kullanın — çağrı başına ve izoledir.
