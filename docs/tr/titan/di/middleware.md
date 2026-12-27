---
sidebar_position: 7
id: "tr/titan/di/middleware"
slug: "/tr/docs/titan/di/middleware"
title: "DI Ara Katmanı"
description: "Konteyner çözümlemesinin kendisini sarmalayın — yeniden deneme, önbellekleme, hız sınırlama, devre kesici, günlükleme, doğrulama ve işlemler."
locale: "tr"
canonicalId: "titan/di/middleware"
canonicalSha256: "264a7e3a70fa8598"
---

# DI Ara Katmanı {#di-middleware}

DI ara katmanı **konteyner çözümlemesini** sarmalar. Çağrı zamanında
değil, oluşturma zamanında çalışır. Sağlayıcıların metotlarının nasıl
çağrıldığına değil, nasıl oluşturulduğuna kesişen davranışlar eklemek
için kullanın.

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
> sarmalamak için [Netron Ara Katmanı](../netron/middleware.md)
> sayfasına bakın.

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

- `token` — çözümlenmekte olan token.
- `scope` — geçerli çözümleme kapsamı.
- `parent` — bu çözümlemeyi tetikleyen çözümleme (derinlik +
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

| Ara Katman                 | Amaç                                                                      |
| -------------------------- | ------------------------------------------------------------------------- |
| `RetryMiddleware`          | Hata fırlatırsa oluşturmayı yeniden dener                                 |
| `LoggingMiddleware`        | Her çözümlemeyi zamanlamayla birlikte günlüğe kaydeder                    |
| `CachingMiddleware`        | Çözümlenmiş örnekleri token + bağlama göre önbelleğe alır                 |
| `RateLimitMiddleware`      | Belirli bir eşiği aşan çözümlemeleri reddeder                             |
| `ValidationMiddleware`     | Çözümlenmiş örneği bir şemaya göre doğrular                               |
| `TransactionMiddleware`    | Çözümlemeyi bir işlem içine alır (veritabanı farkındalıklı bağlamlar)     |
| `CircuitBreakerMiddleware` | Ardışık çözümleme hatalarından sonra devreyi açar                         |

Bunlar iki biçimde gelir. `LoggingMiddleware`, `CachingMiddleware`,
`RetryMiddleware`, `ValidationMiddleware` ve `TransactionMiddleware`
**önceden oluşturulmuş ara katman nesneleridir** (`export const … = createMiddleware(…)`)
— bunları doğrudan ekleyin. `CircuitBreakerMiddleware` ve
`RateLimitMiddleware` ise `new` ile örneklediğiniz **sınıflardır**
(ör. `new RateLimitMiddleware(100, 60000)`).

## Ara katman uygulama {#applying-middleware}

Ara katmanlar, zincirleme kullanım için konteyneri döndüren
`container.addMiddleware()` aracılığıyla tek tek eklenir:

```typescript
const container = createContainer();

container.addMiddleware(LoggingMiddleware);
container.addMiddleware(CachingMiddleware);
container.addMiddleware(new CircuitBreakerMiddleware({ threshold: 5 }));
container.addMiddleware(new RateLimitMiddleware(100, 60000)); // 100/min
```

Yürütme sırası her ara katmanın `priority` alanına göre belirlenir
(yüksek öncelikli olan önce çalışır); konteyner ekleme sırasında sıralama
yapar. Dizi konumuna dayalı bir sıralama yoktur — sıra önemli olduğunda
`priority` değerini açıkça ayarlayın.

## `createMiddleware` ile özel ara katman {#custom-middleware-via-createmiddleware}

```typescript
import { createMiddleware, getTokenName } from '@omnitron-dev/titan/nexus';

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

`composeMiddleware(...middlewares)`, ara katmanları rest argümanları
olarak alır ve bunları birbirine zincirleyen tek bir ara katman üretir.
İlgili ara katmanları tek bir birim olarak gruplamak ve ardından bu
bileşimi tek bir `addMiddleware()` çağrısıyla eklemek için kullanışlıdır.

`MiddlewarePipeline` yürütmeyi yöneten sınıftır; konteyner dahili
olarak bir tane oluşturur, ancak ara katmanları yalıtılmış olarak test
etmeniz gerekirse kendiniz de bir tane oluşturabilirsiniz.

## Koşullu yürütme {#conditional-execution}

Ara katman, `condition` aracılığıyla çözümleme başına devre dışı
kalabilir:

```typescript
const ExpensiveMiddleware: Middleware = {
  name: 'expensive',
  condition: (ctx) => ctx.token === MY_TOKEN,
  execute: async (ctx, next) => { /* … */ return next(); },
};
```

`condition(ctx)` false döndürdüğünde ara katman o çözümleme için
atlanır ve doğrudan `next()` çalışır.

## Token başına ara katman {#per-token-middleware}

Bazı ara katman paketleri token başına uygulamayı destekler. Bir `tokens`
filtresi kabul edip etmediğini görmek için ilgili yerleşik ara katmanı,
`middleware:` alanı için ise sağlayıcı tanımını kontrol edin. Kesin
arayüz değişiklik gösterir ve her ara katmanın kaynak kodunda
belgelenmiştir.

## Ne zaman DI ara katmanı yazılmalı {#when-to-write-di-middleware}

Özel DI ara katmanı *nadiren* gerekir. Yerleşik ara katmanlar çoğu
durumu kapsar. Yalnızca şu durumlarda kendi ara katmanınızı yazın:

- **Projeye özgü telemetri** — yerleşik ara katmanların bilmediği bir
  metrik arka ucuna veri gönderme.
- **Kesişen doğrulama** — çözümlenen her sağlayıcının bir şemayla
  eşleştiğini doğrulama.
- **İzleme enstrümantasyonu** — her çözümlemeye bir span ekleme.
- **Yalnızca test için ara katman** — bir test doğrulaması için
  çözümleme grafiğini yakalama.

Çoğu uygulama kodu hiç DI ara katmanına ihtiyaç duymaz.

## Anti-kalıplar {#anti-patterns}

- **İş mantığını DI ara katmanına koymak.** Çağrı başına değil,
  oluşturma zamanında çalışır. Metot çağrısı sorumlulukları Netron ara
  katmanına aittir.
- **Ara katmanda yan etkiler.** Ara katman uygulamayı değiştirmemeli,
  gözlemlemeli ve süslemelidir. Daha fazla sağlayıcı kaydeden bir ara
  katman kötü bir tasarım işaretidir.
- **Aslında `onStart` içinde olması gereken eşzamansız işler.** Ağır
  kurulum işlemleri, çatının sıralayabileceği yaşam döngüsü kancalarına
  aittir.
