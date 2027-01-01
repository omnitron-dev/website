---
sidebar_position: 7
id: "tr/titan/di/middleware"
slug: "/tr/docs/titan/di/middleware"
title: "DI Ara Katmanı"
description: "Container çözümlemesinin kendisini sarmalayın — yeniden deneme, önbellekleme, hız sınırlama, devre kesici, günlükleme, doğrulama, işlemler."
locale: "tr"
canonicalId: "titan/di/middleware"
canonicalSha256: "8e3aeea84facba20"
---

# DI Ara Katmanı {#di-middleware}

DI ara katmanı, **container çözümlemesini** sarmalar. Çağrı zamanında değil,
oluşturma zamanında çalışır. Bunu, sağlayıcı metotlarının nasıl çağrıldığına
değil, sağlayıcıların nasıl oluşturulduğuna kesişen (cross-cutting) davranışlar
eklemek için kullanın.

```typescript
import {
  type Middleware,
  type MiddlewareFunction,
  type MiddlewareNext,
  type MiddlewareResult,
  createMiddleware,
  composeMiddleware,
  MiddlewarePipeline,
  // Built-ins
  RetryMiddleware,
  LoggingMiddleware,
  CachingMiddleware,
  RateLimitMiddleware,
  ValidationMiddleware,
  TransactionMiddleware,
  CircuitBreakerMiddleware,
} from '@omnitron-dev/titan/nexus';
```

> **DI ara katmanı ≠ Netron ara katmanı.** Bu sayfa, sağlayıcıların
> çözümlemesini sarmalamayı ele alır. Çağrı bazlı RPC dağıtımını (dispatch)
> sarmalamak için bkz. [Netron Ara Katmanı](../netron/middleware.md).

## `Middleware` arayüzü {#the-middleware-interface}

```typescript
interface Middleware<T = unknown> {
  name:     string;
  execute:  (context: MiddlewareContext<T>, next: () => T | Promise<T>) => T | Promise<T>;
  priority?: number;
  condition?: (context: MiddlewareContext<T>) => boolean;
  onError?:   (error: Error, context: MiddlewareContext<T>) => void;
}
```

`context` şunları taşır:

- `token` — çözümlenen token.
- `scope` — geçerli çözümleme kapsamı (scope).
- `parent` — bu çözümlemeyi tetikleyen üst çözümleme (derinlik +
  döngü takibi).

`next()` sağlayıcıyı çözümler; tam olarak bir kez çağırın ve değeri
döndürün.

## Yerleşik ara katmanlar {#built-in-middleware}

```mermaid
flowchart LR
  Resolve[container.resolve]
  Resolve --> M1[Logging]
  M1 --> M2[Retry]
  M2 --> M3[Caching]
  M3 --> M4[CircuitBreaker]
  M4 --> M5[Provider executes]
```

| Ara Katman                 | Amaç                                                      |
| -------------------------- | --------------------------------------------------------- |
| `RetryMiddleware`          | Oluşturma hata fırlatırsa yeniden dene                    |
| `LoggingMiddleware`        | Her çözümlemeyi zamanlama bilgisiyle logla (`createNullLogger()` kullanır — özel bir günlükleme ara katmanı ile değiştirilmedikçe sessizdir) |
| `CachingMiddleware`        | `(container as any).__middlewareCache` üzerine bir `Map` eklendiğinde çözümlenen örnekleri token adına göre önbelleğe al (aksi halde işlem yapmaz) |
| `RateLimitMiddleware`      | Belirli bir eşiği aşan çözümlemeleri reddet (**async** — `resolveAsync()` gerektirir) |
| `ValidationMiddleware`     | Çözümlenen örneği bir şemaya göre doğrula                 |
| `TransactionMiddleware`    | Çözümlemeyi bir transaction içine al (veritabanı farkındalığına sahip bağlamlar) |
| `CircuitBreakerMiddleware` | Ardışık çözümleme hatalarından sonra devreyi aç           |

Bunlar iki farklı biçimde sunulur. `LoggingMiddleware`, `CachingMiddleware`,
`RetryMiddleware`, `ValidationMiddleware` ve `TransactionMiddleware`
**önceden oluşturulmuş ara katman nesneleridir** (`export const … = createMiddleware(…)`)
— bunları doğrudan ekleyin. `CircuitBreakerMiddleware` ve
`RateLimitMiddleware` ise `new` ile örneklendirdiğiniz **sınıflardır**
(ör. `new RateLimitMiddleware(100, 60000)`).

## Ara katman uygulama {#applying-middleware}

Ara katmanlar, zincirleme kullanım için container'ı döndüren
`container.addMiddleware()` aracılığıyla tek tek eklenir:

```typescript
const container = createContainer();

container.addMiddleware(LoggingMiddleware);
container.addMiddleware(CachingMiddleware);
container.addMiddleware(new CircuitBreakerMiddleware({ threshold: 5 }));
// Note: RateLimitMiddleware is async — once added, resolve tokens with
// `await container.resolveAsync(token)` (sync `container.resolve()` throws
// `Middleware async/sync mismatch`).
container.addMiddleware(new RateLimitMiddleware(100, 60000)); // 100/min
```

> **Senkron ve asenkron ara katman:** `execute` fonksiyonu bir `Promise`
> döndüren herhangi bir ara katman (`RateLimitMiddleware` ve tüm `async` özel
> ara katmanlar dahil) yalnızca `await container.resolveAsync(token)` altında
> çalışabilir. Asenkron bir ara katman kayıtlıyken senkron
> `container.resolve(token)` çağrısı yapmak
> `TitanError('Middleware async/sync mismatch: ...')` hatası fırlatır.
> Çağıranlar `container.resolve()` kullanıyorsa senkron `execute` fonksiyonları
> yazın.

Çalıştırma sırası, her ara katmanın `priority` alanına göre belirlenir
(yüksek öncelikli olan önce çalışır); container ekleme sırasında sıralama
yapar. Dizi konumuna (array-position) dayalı sıralama yoktur — sıra
önemli olduğunda `priority` değerini açıkça ayarlayın.

## `createMiddleware` ile özel ara katman {#custom-middleware-via-createmiddleware}

```typescript
import { createMiddleware, getTokenName } from '@omnitron-dev/titan/nexus';

// Async middleware — invoke resolutions via `await container.resolveAsync(...)`
const InstrumentationMiddleware = createMiddleware({
  name:    'instrumentation',
  execute: async (ctx, next) => {
    const t0 = performance.now();
    try {
      const instance = await next();
      // `ctx.token` is a ServiceIdentifier: a class, a string, a symbol or a
      // Token. Only two of those have `.name`, so use the exported helper.
      metrics.histogram('di.resolve.ms', { token: getTokenName(ctx.token) })
        .observe(performance.now() - t0);
      return instance;
    } catch (e) {
      metrics.counter('di.resolve.errors', { token: getTokenName(ctx.token) }).inc();
      throw e;
    }
  },
});

container.addMiddleware(InstrumentationMiddleware);
```

## Ara katmanları birleştirme {#composing-middleware}

`composeMiddleware(...middlewares)` ara katmanları rest argümanları olarak alır
ve bunları birbirine zincirleyen tek bir ara katman üretir. İlgili ara
katmanları tek bir birim olarak gruplayıp ardından bileşik yapıyı tek bir
`addMiddleware()` çağrısıyla eklemek için kullanışlıdır. `composeMiddleware`
işlevinin her zaman **`async`** bir ara katman döndürdüğünü unutmayın — bir
container'a eklendikten sonra çağıranların token'ları
`await container.resolveAsync(token)` ile çözümlemesi gerekir (senkron
`container.resolve()` çağrısı `Middleware async/sync mismatch` hatası fırlatır).

`MiddlewarePipeline`, yürütmeyi yöneten sınıftır; container dahili olarak
bir tane oluşturur, ancak ara katmanları izole biçimde test etmeniz
gerekirse kendiniz de bir tane oluşturabilirsiniz.

## Koşullu çalıştırma {#conditional-execution}

Ara katmanlar `condition` aracılığıyla çözümleme başına devre dışı kalabilir:

```typescript
const ExpensiveMiddleware: Middleware = {
  name: 'expensive',
  condition: (ctx) => ctx.token === MY_TOKEN,
  execute: async (ctx, next) => { /* … */ return next(); },
};
```

`condition(ctx)` `false` döndürdüğünde ara katman o çözümleme için atlanır
ve doğrudan `next()` çalışır.

## Token bazlı ara katman {#per-token-middleware}

Nexus'ta ne ara katman yapıcıları (constructor) üzerinde yerleşik bir
`tokens` filtresi ne de sağlayıcı tanımlarında bir `middleware:` alanı vardır.
Bir ara katmanı belirli token'larla sınırlandırmak için yukarıda gösterildiği
gibi `condition: (ctx) => ctx.token === MY_TOKEN` (veya
`condition: (ctx) => TARGET_TOKENS.has(ctx.token)`) kullanın.

## Ne zaman DI ara katmanı yazılmalı {#when-to-write-di-middleware}

Özel DI ara katmanı *nadiren* gerekir. Yerleşik olanlar çoğu senaryoyu kapsar.
Yalnızca şunlara ihtiyacınız olduğunda kendinizinkini yazın:

- **Projeye özgü telemetri** — yerleşiklerin bilmediği bir metrik arka ucuna
  veri gönderme.
- **Kesişen doğrulama (cross-cutting validation)** — çözümlenen her
  sağlayıcının bir şemayla eşleştiğini doğrulama.
- **İzleme (tracing) enstrümantasyonu** — her çözümlemeye bir span ekleme.
- **Yalnızca test amaçlı ara katman** — bir test doğrulaması (assertion)
  için çözümleme grafiğini yakalama.

Uygulama kodlarının çoğunda DI ara katmanına hiç ihtiyaç duyulmaz.

## Anti-kalıplar {#anti-patterns}

- **DI ara katmanına iş mantığı koymak.** Çağrı başına değil, oluşturma
  zamanında çalışır. Metot çağrısıyla ilgili konular Netron ara katmanına
  aittir.
- **Ara katmanda yan etkiler (side effects) oluşturmak.** Ara katman
  uygulamayı değiştirmemeli, yalnızca gözlemlemeli ve dekore etmelidir.
  Daha fazla sağlayıcı kaydeden bir ara katman kötü bir tasarım işaretidir
  (code smell).
- **`onStart` içinde olması gereken asenkron işler.** Ağır kurulum işleri,
  çatının (framework) sıralayabileceği yaşam döngüsü kancalarına (lifecycle hooks)
  aittir.
