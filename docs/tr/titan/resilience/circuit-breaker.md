---
sidebar_position: 3
id: "tr/titan/resilience/circuit-breaker"
slug: "/tr/docs/titan/resilience/circuit-breaker"
title: "Devre Kesici"
description: "Hata veren bir bağımlılığı çağırmayı durdurun. Soğumasını bekleyin. Kademeli olarak devam edin."
locale: "tr"
canonicalId: "titan/resilience/circuit-breaker"
canonicalSha256: "9084f4a78415b111"
---

# Devre Kesici {#circuit-breaker}

`CircuitBreaker`, `@omnitron-dev/titan/utils` paketinden gelen bir sınıftır.
`@CircuitBreaker` dekoratörü yoktur — sınıfı örnekleyin ve korumak
istediğiniz işlemin etrafında `.execute()` kullanın.

## Durumlar {#states}

```typescript
enum CircuitState {
  Closed   = 'closed',
  Open     = 'open',
  HalfOpen = 'half-open',
}
```

| Durum        | Davranış                                                             |
| ------------ | -------------------------------------------------------------------- |
| **Closed**   | Çağrılar geçer. Hatalar eşik değerine doğru sayılır.                 |
| **Open**     | Çağrılar anında başarısız olur. Arka uca istek gitmez.               |
| **HalfOpen** | Tek bir yoklama çağrısı geçer. Başarı → Closed. Başarısızlık → Open. |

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
yer alır. Yaygın ayarlar (kesin liste için kaynak koda başvurun):

- `name` — hata mesajlarına dahil edilen isteğe bağlı tanımlayıcı.
- `failureThreshold` — devre açılmadan önceki ardışık hata sayısı (varsayılan
  `5`; tek bir başarılı sonuç bile `failureCount` değerini `0` olarak sıfırlar).
- `resetTimeout` — `Open` durumundan `HalfOpen` durumuna geçmeden
  önce beklenecek milisaniye (ms) süresi (varsayılan `30000`).
- `successThreshold` — `Closed` durumuna dönmeden önce `HalfOpen`
  durumunda gerçekleşmesi gereken başarılı yoklama sayısı (varsayılan `1`).
  `HalfOpen` durumunda aynı anda yalnızca bir yoklama çalıştırılır;
  eşzamanlı çağıranlar hızlıca reddedilir (`'... is testing recovery'`).
- `volumeThreshold` — kayan penceredeki minimum toplam çağrı sayısı
  (varsayılan `10`), hata sayıları değerlendirilmeden önce kontrol edilir —
  ayarlanmadan bırakılırsa 5 hatanın devreyi açabilmesi için en az 10 çağrı gerekir.
- `slidingWindowSize` — kayan çağrı penceresinin boyutu (varsayılan `100`).
- `failureRateThreshold` — mutlak bir sayı yerine, kayan pencere üzerindeki
  hata *oranı* (0–100) bu değeri aştığında devre açılır.
- `requestTimeout` — `execute()` içinde uygulanan isteğe bağlı çağrı başına
  zaman aşımı süresi (ms) (çözümlendiğinde veya reddedildiğinde zamanlayıcısı
  anında temizlenir).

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
PayPal erişilebilir kalmaya devam eder.

## Gözlemlenebilirlik {#observability}

`CircuitBreaker`, `EventEmitter` sınıfından türetilmiştir. Yayınlanan
olaylar `stateChange`, `success`, `failure`, `rejected` ve `reset`
olaylarıdır — ayrı `open` / `close` / `halfOpen` olayları yoktur.
`stateChange` olayını dinleyin ve yeni duruma göre dallanma yapın:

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

Zorunlu geçiş kontrolleri ve manuel operatör geçersiz kılmaları için
devre kesici ayrıca `isOpen()`, `recordSuccess()`, `recordFailure()`,
`forceOpen()`, `forceClosed()` ve `reset()` metotlarını da sunar.

## Yeniden deneme ile birleştirme {#composing-with-retry}

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Devre kesici dışarıda, yeniden deneme içeride olur. Devre açıkken yeniden
denemeler çalışmaz — devre kesici, `retry()` çağrılmadan önce isteği reddeder.

## Kaçınılması gereken yaklaşımlar {#anti-patterns}

- **Eşik değerinin çok düşük olması.** İlk hatada açılan bir devre kesici
  sürekli açılıp kapanır. `failureThreshold` değerini `volumeThreshold`
  (veya pencere başına sayımlar) ile birlikte kullanın.
- **`timeout` süresinin çok kısa olması.** Bağımlılık henüz toparlanmamıştır;
  yoklama başarısız olur; devre yeniden açılır. Gerçek toparlanma saniyeler
  ile dakikalar arasında sürer.
- **İlişkisiz bağımlılıklar için aynı devre kesiciyi kullanmak.** Bir servisteki
  hata başka bir servisin devresini açar. Her bağımlılık için ayrı bir devre
  kesici kullanın.
- **Yedek plan (fallback) olmaması.** Her devre kesicinin "devre açıkken
  ne yapacağız" planı olmalıdır. Önbelleğe alınmış bir değer mi? Varsayılan
  değer mi? Kullanıcıya hata mı? Buna açıkça karar verin.
