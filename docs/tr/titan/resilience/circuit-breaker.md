---
sidebar_position: 3
id: "tr/titan/resilience/circuit-breaker"
slug: "/tr/docs/titan/resilience/circuit-breaker"
title: "Devre Kesici"
description: "Hata veren bir bağımlılığı çağırmayı durdurun. Toparlanması için süre tanıyın. Ardından kademeli olarak devam edin."
locale: "tr"
canonicalId: "titan/resilience/circuit-breaker"
canonicalSha256: "eb843eba3538cef6"
---

# Devre Kesici {#circuit-breaker}

`CircuitBreaker`, `@omnitron-dev/titan/utils` modülünden gelen bir sınıftır.
`@CircuitBreaker` dekoratörü yoktur — sınıfı örnekleyin ve korumak
istediğiniz işin etrafında `.execute()` kullanın.

## Durumlar {#states}

```typescript
enum CircuitState {
  Closed   = 'closed',
  Open     = 'open',
  HalfOpen = 'half-open',
}
```

| Durum        | Davranış                                                        |
| ------------ | --------------------------------------------------------------- |
| **Closed**   | Çağrılar geçer. Hatalar eşik değerine doğru sayılır.            |
| **Open**     | Çağrılar anında başarısız olur. Arka uca istek gitmez.          |
| **HalfOpen** | Tek bir yoklama çağrısı geçer. Başarı → Closed. Hata → Open.    |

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

`CircuitBreakerConfig` yapısının tam tanımı `utils/resilience.ts`
dosyasındadır. Yaygın seçenekler (kanonik liste için kaynak koda
bakın):

- `failureThreshold` — devre açılmadan önceki hata sayısı (varsayılan `5`).
- `resetTimeout` — `HalfOpen` durumuna geçmeden önce `Open` durumunda
  beklenecek milisaniye (varsayılan `30000`).
- `successThreshold` — `Closed` durumuna dönmeden önce `HalfOpen`
  durumundaki başarılı yoklama sayısı (varsayılan `1`).
- `volumeThreshold` — hata eşiğinin devreye girmesi için gereken minimum
  çağrı sayısı (varsayılan `10`; tek bir kötü örnekte devrenin hemen
  açılmasını önler).
- `failureRateThreshold` — mutlak sayı yerine kayan penceredeki hata
  *oranı* (0–100) bu değeri aştığında devreyi açar.
- `requestTimeout` — `execute()` içinde uygulanan isteğe bağlı çağrı
  başına zaman aşımı (ms).

## Örnek başına durum {#per-instance-state}

Her `CircuitBreaker` örneği kendi durumuna sahiptir. Korumak istediğiniz
her bağımlılık için ayrı bir örnek kullanın:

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

`chargeStripe` içindeki bir hata *yalnızca* Stripe devresini açar;
PayPal kullanılabilir kalır.

## Gözlemlenebilirlik {#observability}

`CircuitBreaker`, `EventEmitter` sınıfından türetilmiştir. Yayınlanan
olaylar `stateChange`, `success`, `failure`, `rejected` ve `reset`
olaylarıdır — ayrı `open` / `close` / `halfOpen` olayları yoktur.
`stateChange` olayını dinleyin ve yeni duruma göre dallanın:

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

`execute()` kullanmadan zorunlu (imperative) kontrol için devre kesici
ayrıca `isOpen()`, `recordSuccess()` ve `recordFailure()` metotlarını da
sunar.

## Yeniden deneme ile birleştirme {#composing-with-retry}

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Devre kesici dışta, yeniden deneme içte. Devre açıkken yeniden denemeler
çalışmaz — devre kesici `retry()` çağrılmadan önce isteği reddeder.

## Anti-kalıplar {#anti-patterns}

- **Eşiğin çok düşük olması.** İlk hatada açılan bir devre kesici
  sürekli açılıp kapanır (flap). `failureThreshold` değerini
  `volumeThreshold` (veya pencere başına sayılar) ile eşleştirin.
- **`timeout` süresinin çok kısa olması.** Bağımlılık henüz
  toparlanmamıştır; yoklama başarısız olur; devre yeniden açılır.
  Gerçek toparlanma saniyeler ila dakikalar sürer.
- **İlgisiz bağımlılıklar için aynı devre kesiciyi kullanmak.** Bir
  servisteki hata başka bir servisin devresini açar. Bağımlılık başına
  bir devre kesici kullanın.
- **Yedek plan (fallback) olmaması.** Her devre kesicinin "devre
  açıldığında ne yapacağız" planı olmalıdır. Önbelleklenmiş değer mi?
  Varsayılan değer mi? Kullanıcıya hata mı? Açıkça karar verin.
