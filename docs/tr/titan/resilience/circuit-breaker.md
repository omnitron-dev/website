---
sidebar_position: 3
id: "tr/titan/resilience/circuit-breaker"
slug: "/tr/docs/titan/resilience/circuit-breaker"
title: "Devre Kesici"
description: "Hata veren bir bağımlılığı çağırmayı durdurun. Soğumasını bekleyin. Kademeli olarak devam edin."
locale: "tr"
canonicalId: "titan/resilience/circuit-breaker"
canonicalSha256: "10a197e230f2a300"
---

# Devre Kesici {#circuit-breaker}

`CircuitBreaker`, `@omnitron-dev/titan/utils` paketinden bir sınıftır.
`@CircuitBreaker` dekoratörü yoktur — sınıfı örnekleyin ve korumak
istediğiniz işi `.execute()` ile sarmalayın.

## Durumlar {#states}

```typescript
enum CircuitState {
  Closed   = 'closed',
  Open     = 'open',
  HalfOpen = 'half-open',
}
```

| Durum        | Davranış                                                            |
| ------------ | ------------------------------------------------------------------- |
| **Closed**   | Çağrılar geçer. Hatalar eşik değerine doğru sayılır.                |
| **Open**     | Çağrılar anında başarısız olur. Arka uç çağrılmaz.                  |
| **HalfOpen** | Tek bir yoklama çağrısı geçer. Başarı → Closed. Hata → Open.        |

Geçişler:

```mermaid
stateDiagram-v2
  [*] --> Closed
  Closed --> Open: volumeThreshold met & failures >= threshold
  Open --> HalfOpen: resetTimeout elapsed
  HalfOpen --> Closed: probe success
  HalfOpen --> Open: probe failure
```

## Temel kullanım {#basic-usage}

```typescript
import { CircuitBreaker, CircuitState } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({
  failureThreshold: 5,             // consecutive failures needed to open
  volumeThreshold:  5,             // min calls in window (default is 10 — set <= failureThreshold if opening on 5 calls)
  resetTimeout:     60_000,        // ms in Open before allowing a probe
  // …additional knobs in CircuitBreakerConfig
});

// Use it to wrap calls.
try {
  const result = await breaker.execute(() => callStripe(req));
} catch (e) {
  // If the circuit is open (or a HalfOpen probe is already in flight),
  // .execute throws a plain Error immediately (not a TitanError).
}
```

Tam `CircuitBreakerConfig` yapısı `utils/resilience.ts` dosyasında
yer alır. Yaygın ayarlar (kesin liste için kaynak koda bakın):

- `name` — hata mesajlarına dahil edilen isteğe bağlı tanımlayıcı.
- `failureThreshold` — devre açılmadan önceki ardışık hata sayısı (varsayılan `5`; tek
  bir başarı bile `failureCount` değerini `0`'a sıfırlar).
- `resetTimeout` — `HalfOpen` durumuna geçmeden önce `Open` durumunda kalınacak ms süresi
  (varsayılan `30000`).
- `successThreshold` — `Closed` durumuna dönmeden önce `HalfOpen` durumunda
  gereken başarılı yoklama sayısı (varsayılan `1`). `HalfOpen` durumunda aynı anda yalnızca bir yoklama
  çalıştırılır; eşzamanlı çağrılar hızlı şekilde başarısız olur (`'... is testing recovery'`).
- `volumeThreshold` — kayan penceredeki minimum toplam çağrı sayısı (varsayılan `10`),
  hata sayıları değerlendirilmeden önce kontrol edilir — ayarlanmadan bırakıldığında
  devrenin 5 hatayla açılabilmesi için en az 10 çağrı gerekir.
- `slidingWindowSize` — kayan çağrı penceresi boyutu (varsayılan `100`).
- `failureRateThreshold` — mutlak bir sayı yerine, kayan penceredeki
  hata *oranı* (0–100) bu değeri aştığında devreyi açar.
- `requestTimeout` — `execute()` içinde uygulanan isteğe bağlı çağrı başına zaman aşımı süresi (ms)
  (son tarih zamanlayıcısı resolve veya reject olduğunda hemen temizlenir).

## Örnek başına durum {#per-instance-state}

Her `CircuitBreaker` örneğinin kendi durumu vardır. Korumak istediğiniz
her bağımlılık için bir örnek kullanın:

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

`CircuitBreaker`, `EventEmitter` sınıfından türer. Yayılan olaylar
`stateChange`, `success`, `failure`, `rejected` ve `reset` şeklindedir — ayrı
`open` / `close` / `halfOpen` olayları yoktur. `stateChange` olayını
izleyin ve yeni duruma göre dallanın:

```typescript
breaker.on('stateChange', ({ previousState, newState }) => {
  if (newState === CircuitState.Open)     metrics.recordTyped('counter', 'breaker_open_total', { app: 'my-api' }, 1);
  if (newState === CircuitState.Closed)   metrics.recordTyped('counter', 'breaker_close_total', { app: 'my-api' }, 1);
  if (newState === CircuitState.HalfOpen) log.info('probing recovery');
});

breaker.on('rejected', () => metrics.recordTyped('counter', 'breaker_rejected_total', { app: 'my-api' }, 1));
```

## Durumu okuma {#reading-state}

```typescript
breaker.getState()             // CircuitState (state is private — use the getter)
breaker.getMetrics()           // CircuitBreakerMetrics — total calls, failures, etc.
```

Zorunlu geçiş kontrolü ve manuel operatör geçersiz kılmaları için devre kesici ayrıca
`isOpen()`, `recordSuccess()`, `recordFailure()`, `forceOpen()`,
`forceClosed()` ve `reset()` metotlarını sunar.

## Yeniden deneme ile birleştirme {#composing-with-retry}

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Devre kesici dışta, yeniden deneme içte. Devre açık olduğunda yeniden
denemeler çalışmaz — devre kesici `retry()` çağrılmadan önce isteği reddeder.

## Anti-kalıplar {#anti-patterns}

- **Eşiğin çok düşük olması.** İlk hatada açılan bir devre kesici
  sürekli açılıp kapanır. `failureThreshold` ayarını `volumeThreshold`
  (veya pencere başına sayımlar) ile birlikte kullanın.
- **`resetTimeout` süresinin çok kısa olması.** Bağımlılık henüz toparlanmamıştır;
  yoklama başarısız olur; devre yeniden açılır. Gerçek toparlanma saniyeler
  ile dakikalar arasında sürer.
- **İlişkisiz bağımlılıklar için aynı devre kesiciyi kullanmak.** Bir
  servisteki hata başka bir servisin devresini açar. Bağımlılık başına
  bir devre kesici kullanın.
- **Geri dönüş (fallback) planının olmaması.** Her devre kesicinin "devre açık
  olduğunda ne yapacağız" planı olmalıdır. Önbellekten değer mi? Varsayılan değer mi?
  Kullanıcıya hata mı? Açıkça karar verin.
