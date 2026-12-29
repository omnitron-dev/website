---
sidebar_position: 3
id: "tr/titan/resilience/circuit-breaker"
slug: "/tr/docs/titan/resilience/circuit-breaker"
title: "Devre Kesici"
description: "Hata veren bir bağımlılığı çağırmayı durdurun. Soğumasına izin verin. Kademeli olarak devam edin."
locale: "tr"
canonicalId: "titan/resilience/circuit-breaker"
canonicalSha256: "5b1a070f508ceb0b"
---

# Devre Kesici {#circuit-breaker}

`CircuitBreaker`, `@omnitron-dev/titan/utils` modülünden gelen bir sınıftır. Bir `@CircuitBreaker` dekoratörü yoktur — sınıfı örnekleyin ve korumak istediğiniz işin etrafında `.execute()` kullanın.

## Durumlar {#states}

```typescript
enum CircuitState {
  Closed   = 'closed',
  Open     = 'open',
  HalfOpen = 'half-open',
}
```

| Durum        | Davranış                                                               |
| ------------ | ---------------------------------------------------------------------- |
| **Closed**   | Çağrılar iletilir. Hatalar eşik değerine doğru sayılır.                |
| **Open**     | Çağrılar anında başarısız olur. Arka uç sunucuya istek gitmez.         |
| **HalfOpen** | Tek bir yoklama çağrısı geçirilir. Başarı → Closed. Hata → Open.      |

Geçişler:

```mermaid
stateDiagram-v2
  [*] --> Closed
  Closed --> Open: N consecutive failures
  Open --> HalfOpen: timeout elapsed
  HalfOpen --> Closed: probe success
  HalfOpen --> Open: probe failure
```

## Temel kullanım {#basic-usage}

```typescript
import { CircuitBreaker, CircuitState } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({
  failureThreshold: 5,             // 5 failures opens the circuit
  resetTimeout:     60_000,        // ms in Open before allowing a probe
  // …additional knobs in CircuitBreakerConfig
});

// Use it to wrap calls.
try {
  const result = await breaker.execute(() => callStripe(req));
} catch (e) {
  // If the circuit is open, .execute throws immediately.
}
```

`CircuitBreakerConfig` yapısının tamamı `utils/resilience.ts` dosyasında yer alır. Yaygın ayarlar (kanonik liste için kaynak koda bakın):

- `failureThreshold` — açılmadan önceki hata sayısı (varsayılan `5`).
- `resetTimeout` — `Open` durumunda `HalfOpen` durumuna geçmeden önce beklenecek ms süresi (varsayılan `30000`).
- `successThreshold` — `Closed` durumuna dönmeden önce `HalfOpen` durumundaki başarılı yoklama sayısı (varsayılan `1`).
- `volumeThreshold` — hata eşiğinin devreye girmesinden önceki minimum çağrı sayısı (varsayılan `10`; tek bir hatalı örnekle devrenin atmasını önler).
- `failureRateThreshold` — mutlak sayı yerine kayan pencere üzerindeki hata *oranı* (0–100) bu değeri aştığında açılır.
- `requestTimeout` — `execute()` içinde uygulanan isteğe bağlı çağrı başına zaman aşımı (ms) (zamanlayıcısı resolve veya reject olduğunda hemen temizlenir).

## Örnek başına durum {#per-instance-state}

Her `CircuitBreaker` örneğinin kendi durumu vardır. Korumak istediğiniz her bağımlılık için bir örnek kullanın:

```typescript
@Service({ name: 'Payments' })
class PaymentsService {
  private readonly stripeBreaker  = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });
  private readonly paypalBreaker  = new CircuitBreaker({ failureThreshold: 3, resetTimeout: 30_000 });

  @Public()
  async chargeStripe(req: ChargeRequest) {
    return this.stripeBreaker.execute(() => this.stripe.charge(req));
  }

  @Public()
  async chargePaypal(req: ChargeRequest) {
    return this.paypalBreaker.execute(() => this.paypal.charge(req));
  }
}
```

`chargeStripe` içindeki bir hata *yalnızca* Stripe devresini açar; PayPal kullanılabilir kalır.

## Gözlemlenebilirlik {#observability}

`CircuitBreaker`, `EventEmitter` sınıfını genişletir. Yayılan olaylar `stateChange`, `success`, `failure`, `rejected` ve `reset` olaylarıdır — ayrı `open` / `close` / `halfOpen` olayları yoktur. `stateChange` olayını izleyin ve yeni duruma göre dallanın:

```typescript
breaker.on('stateChange', ({ previousState, newState }) => {
  if (newState === CircuitState.Open)     metrics.counter('breaker.open').inc();
  if (newState === CircuitState.Closed)   metrics.counter('breaker.close').inc();
  if (newState === CircuitState.HalfOpen) log.info('probing recovery');
});

breaker.on('rejected', () => metrics.counter('breaker.rejected').inc());
```

## Durumu okuma {#reading-state}

```typescript
breaker.getState()             // CircuitState (state is private — use the getter)
breaker.getMetrics()           // CircuitBreakerMetrics — total calls, failures, etc.
```

`execute()` olmadan zorunlu (imperative) denetim için devre kesici ayrıca `isOpen()`, `recordSuccess()` ve `recordFailure()` yöntemlerini sunar.

## Yeniden deneme ile birleştirme {#composing-with-retry}

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Devre kesici dışarıda, yeniden deneme içeride olur. Devre açık olduğunda yeniden denemeler çalışmaz — devre kesici `retry()` çağrılmadan önce isteği reddeder.

## Kaçınılması gerekenler {#anti-patterns}

- **Eşik değerin çok düşük olması.** İlk hatada açılan bir devre kesici sürekli olarak açılıp kapanır (flap). `failureThreshold` değerini `volumeThreshold` (veya pencere bazlı sayımlar) ile eşleştirin.
- **`timeout` süresinin çok kısa olması.** Bağımlılık henüz toparlanmamışken yoklama başarısız olur ve devre yeniden açılır. Gerçek toparlanma saniyeler veya dakikalar sürer.
- **İlişkisiz bağımlılıklar için aynı devre kesiciyi kullanmak.** Bir servisteki hata başka bir servisin devresini açar. Her bağımlılık için bir devre kesici kullanın.
- **Yedek plan (fallback) olmaması.** Her devre kesicinin "devre açıkken ne yapacağız?" sorusuna bir yanıtı olmalıdır. Önbellekteki değer mi? Varsayılan değer mi? Kullanıcıya hata mı? Bunu açıkça belirleyin.
