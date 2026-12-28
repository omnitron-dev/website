---
sidebar_position: 7
id: "tr/titan/di/middleware"
slug: "/tr/docs/titan/di/middleware"
title: "DI Ara Katmanı"
description: "Konteyner çözümlemesinin kendisini sarmalayın — yeniden deneme, önbellekleme, hız sınırlama, devre kesici, günlükleme, doğrulama, işlemler."
locale: "tr"
canonicalId: "titan/di/middleware"
canonicalSha256: "2c2b58316a4fa4aa"
---

# DI Ara Katmanı {#di-middleware}

DI ara katmanı **konteyner çözümlemesini** sarmalar. Çağrı anında değil,
oluşturma anında çalışır. Sağlayıcıların metotlarının nasıl
çağrıldığına değil, nasıl oluşturulduğuna kesişen (cross-cutting)
davranışlar eklemek için kullanın.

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

> **DI ara katmanı ≠ Netron ara katmanı.** Bu sayfa sağlayıcıların
> çözümlemesini sarmalamayı ele alır. Çağrı başına RPC dağıtımını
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
- `scope` — mevcut çözümleme kapsamı.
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
| `RetryMiddleware`          | Hata fırlatması durumunda oluşturmayı yeniden dener       |
| `LoggingMiddleware`        | Her çözümlemeyi zamanlama bilgisiyle günlüğe kaydeder (`createNullLogger()` kullanır — özel günlükleme ara katmanı ile değiştirilmedikçe sessizdir) |
| `CachingMiddleware`        | `(container as any).__middlewareCache` üzerine bir `Map` eklendiğinde çözümlenen örnekleri token adına göre önbelleğe alır (aksi halde işlem yapmaz) |
| `RateLimitMiddleware`      | Eşiği aşan çözümlemeleri reddeder (**async** — `resolveAsync()` gerektirir) |
| `ValidationMiddleware`     | Çözümlenen örneği bir şemaya karşı doğrular              |
| `TransactionMiddleware`    | Çözümlemeyi bir işlem (transaction) içine sarmalar (veritabanı farkında bağlamlar) |
| `CircuitBreakerMiddleware` | Ardışık çözümleme hatalarından sonra devreyi açar         |

Bunlar iki biçimde gelir. `LoggingMiddleware`, `CachingMiddleware`,
`RetryMiddleware`, `ValidationMiddleware` ve `TransactionMiddleware`
**önceden oluşturulmuş ara katman nesneleridir** (`export const … = createMiddleware(…)`)
— doğrudan ekleyin. `CircuitBreakerMiddleware` ve
`RateLimitMiddleware` ise `new` ile örneğini oluşturduğunuz **sınıflardır**
(ör. `new RateLimitMiddleware(100, 60000)`).

## Ara katman uygulama {#applying-middleware}

Ara katmanlar, zincirleme kullanım için konteyneri döndüren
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
> döndüren herhangi bir ara katman (`RateLimitMiddleware` ve tüm `async`
> özel ara katmanlar dahil) yalnızca `await container.resolveAsync(token)`
> altında çalışabilir. Asenkron bir ara katman kayıtlıyken senkron
> `container.resolve(token)` çağırmak
> `TitanError('Middleware async/sync mismatch: ...')` fırlatır. Çağıranlar
> `container.resolve()` kullanıyorsa senkron `execute` fonksiyonları yazın.

Yürütme sırası her ara katmanın `priority` alanı tarafından belirlenir
(yüksek öncelik önce çalışır); konteyner ekleme sırasında sıralama yapar.
Dizi konumuna göre sıralama yoktur — sıra önemli olduğunda `priority`
değerini açıkça belirtin.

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

`composeMiddleware(...middlewares)` ara katmanları rest argümanları olarak
alır ve bunları zincirleyen tek bir ara katman üretir. İlgili ara katmanları
tek bir birim olarak gruplayıp ardından tek bir `addMiddleware()` çağrısıyla
bileşimi eklemek için kullanışlıdır.

`MiddlewarePipeline`, yürütmeyi yöneten sınıftır; konteyner dahili olarak
bir tane oluşturur, ancak ara katmanları yalıtılmış olarak test etmeniz
gerekirse kendiniz de bir tane oluşturabilirsiniz.

## Koşullu yürütme {#conditional-execution}

Ara katman, `condition` aracılığıyla çözümleme başına devre dışı kalabilir:

```typescript
const ExpensiveMiddleware: Middleware = {
  name: 'expensive',
  condition: (ctx) => ctx.token === MY_TOKEN,
  execute: async (ctx, next) => { /* … */ return next(); },
};
```

`condition(ctx)` false döndürdüğünde ara katman o çözümleme için atlanır
ve doğrudan `next()` çalışır.

## Token başına ara katman {#per-token-middleware}

Nexus, ne ara katman kurucularında yerleşik bir `tokens` filtresine ne de
sağlayıcı tanımlarında bir `middleware:` alanına sahiptir. Yukarıda
gösterildiği gibi `condition: (ctx) => ctx.token === MY_TOKEN` (veya
`condition: (ctx) => TARGET_TOKENS.has(ctx.token)`) kullanarak bir ara
katmanı belirli token'lara kapsamlandırın.

## Ne zaman DI ara katmanı yazılmalı {#when-to-write-di-middleware}

Özel DI ara katmanı *nadirdir*. Yerleşik olanlar çoğu durumu kapsar.
Yalnızca şunlara ihtiyacınız olduğunda kendinizinkini yazın:

- **Projeye özgü telemetri** — yerleşik ara katmanların bilmediği bir
  metrik arka ucuna veri gönderme.
- **Kesişen doğrulama** — çözümlenen her sağlayıcının bir şemayla
  eşleştiğini doğrulama.
- **İzleme (tracing) enstrümantasyonu** — her çözümlemeye bir span ekleme.
- **Yalnızca test amaçlı ara katman** — bir test doğrulaması için
  çözümleme grafiğini yakalama.

Uygulama kodlarının çoğu hiç DI ara katmanına ihtiyaç duymaz.

## Anti-pattern'ler {#anti-patterns}

- **İş mantığını DI ara katmanına koymak.** Çağrı başına değil,
  oluşturma anında çalışır. Metot çağrısı sorumlulukları Netron ara
  katmanına aittir.
- **Ara katmanda yan etkiler.** Ara katman uygulamayı değiştirmemeli,
  gözlemlemeli ve dekore etmelidir. Daha fazla sağlayıcı kaydeden bir
  ara katman kötü bir tasarım kokusudur.
- **`onStart` içinde olması gereken asenkron işler.** Ağır kurulum
  işlemleri, çerçevenin sıralayabileceği yaşam döngüsü kancalarına
  aittir.
