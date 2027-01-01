---
sidebar_position: 1
id: "tr/titan/resilience/overview"
slug: "/tr/docs/titan/resilience/overview"
title: "Dayanıklılık"
description: "Kısmi hatalara karşı koruma — yeniden deneme, devre kesici, zaman aşımı, artan bekleme."
locale: "tr"
canonicalId: "titan/resilience/overview"
canonicalSha256: "71115f2637b13ed6"
---

# Dayanıklılık {#resilience}

Titan, `@omnitron-dev/titan/utils` içinde küçük bir dayanıklılık temelleri
seti sunar. Bunlar dekoratör değil **fonksiyonlar ve sınıflardır** — çağrı
sınırında servis metotlarınızın içinde birleştirilmek üzere tasarlanmıştır.

| Temel Bileşen   | Ne işe yarar                                          | Sayfa                                   |
| --------------- | ----------------------------------------------------- | --------------------------------------- |
| `computeBackoff` | Denemeler arasındaki gecikmeyi hesaplar              | [Yeniden Deneme](./retry.md) sayfasında paylaşılır |
| `retry()`       | Başarısız bir işlemi yeniden dener                    | [Yeniden Deneme](./retry.md)            |
| `CircuitBreaker` sınıfı | Hatalardan sonra arka uç çağrılarını durdurur | [Devre Kesici](./circuit-breaker.md)    |
| `withTimeout()` | Çok uzun süren bir çağrıyı yarıda keser               | [Zaman Aşımı](./timeout.md)             |
| `FailureTracker` | Günlük (log) kirliliğini bastırmak için ardışık hata serisi durum makinesi (`first` / `continuing` / `persistent` / `suppress` / `recovery`) | kaynak: `utils/failure-tracker.ts` |
| `PeriodicProbe` | Sınırlı yaşam döngüsüne sahip zamanlanmış arka plan sağlık / durum yoklaması | kaynak: `utils/periodic-probe.ts` |
| `ResilientHandle` | Kararsız bir dış kaynağa yönelik kendi kendini onaran önbellekli tutamaç (ölümcül hatada otomatik yeniden oluşturur) | kaynak: `utils/resilience.ts` |

`@omnitron-dev/titan/decorators` ayrıca iki metot dekoratörü dışa aktarır: basit
sabit gecikmeli yeniden denemeler için `@Retry`, ve hata sınıflandırıcı ile üstel
bekleme (exponential backoff) için `@Retryable({ attempts?, delay?, maxDelay?, backoff?, retryOn? })`.
Birleştirilebilir yeniden deneme + devre kesici + zaman aşımı zincirleri için
`@omnitron-dev/titan/utils` içindeki temel bileşenleri kullanın.

> **Diğer `@omnitron-dev/titan/utils` dışa aktarımları:** Dayanıklılık temellerinin
> ötesinde, aynı alt yol `LRUCache`, `WheelTimer` / `HierarchicalWheelTimer` /
> `createCacheWheelTimer`, `dependencyBatches` / `DependencyGraphError`,
> `getAvailablePort` / `isPortAvailable` / `waitForPort`, `safeJsonParse*` /
> `tryJsonParse` / `safeJsonStringify*`, `isProcessAlive` ve `fallbackLog` öğelerini de
> dışa aktarır.

## Hangisine ne zaman ihtiyacınız olur {#when-you-need-each}

- **Yeniden Deneme (Retry)** — geçici hatalar için: ağ hataları, 503 yanıtları,
  zaman aşımları. Sınıflandırmak için `isOperationalError(e)` kullanın.
- **Devre Kesici (Circuit breaker)** — başarısız olan bir bağımlılığı yeniden denemek
  sorunu daha da kötüleştirdiğinde. Devreyi açın; soğumasına izin verin.
- **Zaman Aşımı (Timeout)** — tüm dış çağrılar için. Zaman aşımı olmayan bir çağrı
  sonsuza dek asılı kalabilir ve beraberinde bir istek yuvasını (slot) meşgul edebilir.
- **FailureTracker** — tekrarlayan bir arka plan işlemi art arda başarısız olabildiğinde
  ve günlük (log) kirliliğini önlemek için yapılandırılmış seri geçişleri (`first`, `continuing`,
  `persistent`, `suppress`, `recovery`) istediğinizde.

Bunlar birleştirilebilir. Tipik bir "giden çağrı" (outbound call) deseni:

```mermaid
flowchart LR
  Call[Outbound call]
  Call --> T{withTimeout}
  T --> CB{CircuitBreaker}
  CB -- closed --> R{retry}
  R --> Op[the actual operation]
  CB -- open --> Fail1[fail fast]
  T -. deadline elapsed .-> Fail2[TimeoutError]
  Op -- success --> Result[result]
  Op -- transient err --> R
  R -- exhausted --> Fail3[last error]
```

- En dışta zaman aşımı — yeniden denemeler bile son süreyi uzatmamalıdır.
- Sonra devre kesici — açıksa hızlı hata verin (yeniden deneme yapılmaz).
- Yeniden deneme — geçici hatalarda işlemi tekrarlayın.

Temel bileşenleri doğrudan birleştirin (aşağıdaki örnekte olduğu gibi).
`ResilientHandle`'ın bir yeniden deneme + devre kesici + zaman aşımı paketi
**olmadığını** unutmayın — bu, bir çağrı ölümcül hata fırlattığında örneği
bir `factory` aracılığıyla yeniden oluşturan, tek bir dış kaynak için (bir Redis
istemcisi, esbuild sidecar veya bir gRPC kanalı) kendi kendini onaran bir
önbellektir. API'si için `utils/resilience.ts` dosyasına bakın.

## En basit örnek {#the-minimal-example}

```typescript
import { retry, withTimeout, CircuitBreaker } from '@omnitron-dev/titan/utils';

@Service({ name: 'Payments' })
class PaymentsService {
  private readonly stripeBreaker = new CircuitBreaker({
    failureThreshold: 5,
    resetTimeout:     60_000,   // ms in Open before a probe
  });

  @Public()
  async charge(req: ChargeRequest) {
    // withTimeout takes a Promise (not a thunk) and a number of ms
    // (or { timeout, errorMessage }).
    return withTimeout(
      this.stripeBreaker.execute(() =>
        retry(() => this.stripe.charge(req), { maxRetries: 3 })
      ),
      5_000,
    );
  }
}
```

## Devamını okuyun {#read-on}

- [Yeniden Deneme](./retry.md) — bekleme stratejileri, `retry()` fonksiyonu,
  `@Retry` dekoratörü.
- [Devre Kesici](./circuit-breaker.md) — `CircuitBreaker` sınıfının
  çalışma semantiği.
- [Zaman Aşımı](./timeout.md) — `withTimeout()`, iptal sinyalleri (abort signals).
