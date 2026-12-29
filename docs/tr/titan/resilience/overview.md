---
sidebar_position: 1
id: "tr/titan/resilience/overview"
slug: "/tr/docs/titan/resilience/overview"
title: "Dayanıklılık"
description: "Kısmi arızalara karşı savunma — yeniden deneme, devre kesici, zaman aşımı, bekleme süresi."
locale: "tr"
canonicalId: "titan/resilience/overview"
canonicalSha256: "eefc46a29748e286"
---

# Dayanıklılık {#resilience}

Titan, `@omnitron-dev/titan/utils` içinde küçük bir dayanıklılık temelleri
seti sunar. Bunlar dekoratör değil, **fonksiyon ve sınıflardır** — servis
metotlarınızın içinde çağrı sınırında bir araya getirilmek üzere tasarlanmıştır.

| Temel Yapı       | Ne yapar                                          | Sayfa                              |
| --------------- | ----------------------------------------------------- | --------------------------------- |
| `computeBackoff` | Denemeler arasındaki gecikmeyi hesaplar                       | [Yeniden Deneme](./retry.md) içinde paylaşılır     |
| `retry()`       | Başarısız olan bir işlemi yeniden dener                         | [Yeniden Deneme](./retry.md)               |
| `CircuitBreaker` sınıfı | Hataların ardından bir arka uca çağrı yapmayı durdurur          | [Devre Kesici](./circuit-breaker.md) |
| `withTimeout()` | Çok uzun süren bir çağrıyı yarıda keser (son teslim yarışları için `raceWithDeadline`) | [Zaman Aşımı](./timeout.md) |
| `FailureTracker` | Günlük (log) kirliliğini bastırmak için ardışık hata serisi durum makinesi (`first` / `continuing` / `persistent` / `suppress` / `recovery`) | kaynak: `utils/failure-tracker.ts` |
| `PeriodicProbe` | Sınırlı yaşam döngüsüne sahip zamanlanmış arka plan sağlık / durum yoklaması | kaynak: `utils/periodic-probe.ts` |
| `ResilientHandle` | Kararsız bir harici kaynağa yönelik kendi kendini onaran önbelleğe alınmış tutamaç (ölümcül hatada otomatik yeniden oluşturur) | kaynak: `utils/resilience.ts` |

`@omnitron-dev/titan/decorators` ayrıca iki metot dekoratörü dışa aktarır:
basit sabit gecikmeli yeniden denemeler için `@Retry` ve hata sınıflandırıcılı
üstel bekleme (exponential backoff) için
`@Retryable({ attempts?, delay?, maxDelay?, backoff?, retryOn? })`.
Birleştirilebilir yeniden deneme + devre kesici + zaman aşımı zincirleri için
`@omnitron-dev/titan/utils` içindeki temel yapıları kullanın.

## Hangisine ne zaman ihtiyacınız olur {#when-you-need-each}

- **Yeniden Deneme (Retry)** — geçici arızalar için: ağ hataları, 503
  yanıtları, zaman aşımları. Sınıflandırmak için `isOperationalError(e)` kullanın.
- **Devre Kesici (Circuit breaker)** — arızalı bir bağımlılığı yeniden denemek
  sorunu daha da kötüleştirdiğinde. Devreyi açın; soğumasına izin verin.
- **Zaman Aşımı (Timeout)** — her türlü harici çağrı için. Zaman aşımı olmayan
  bir çağrı sonsuza kadar asılı kalabilir ve beraberinde bir istek yuvasını da
  meşgul tutabilir.
- **FailureTracker** — tekrarlayan bir arka plan işlemi art arda başarısız
  olabildiğinde ve log kirliliğini önlemek için yapılandırılmış seri geçişleri
  (`first`, `continuing`, `persistent`, `suppress`, `recovery`) istediğinizde.

Bunlar birbiriyle birleştirilebilir. Tipik bir "dışa giden çağrı" kalıbı:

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

- Zaman aşımı en dışta — yeniden denemeler bile son süreyi uzatmamalıdır.
- Devre kesici bir sonraki katmanda — açıksa hızlı başarısız olur (yeniden deneme yapılmaz).
- Yeniden deneme — geçici arızalarda tekrar dener.

Temel yapıları doğrudan birleştirin (aşağıdaki örnekte olduğu gibi).
`ResilientHandle` yapısının bir yeniden deneme+devre kesici+zaman aşımı paketi
**olmadığını** unutmayın — bir çağrı ölümcül bir hata fırlattığında örneği bir
`factory` aracılığıyla yeniden oluşturan, tek bir harici kaynak (bir Redis
istemcisi, esbuild sidecar'ı, bir gRPC kanalı) için kendi kendini onaran bir
önbellektir. API'si için `utils/resilience.ts` dosyasına bakın.

## En sade örnek {#the-minimal-example}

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

## Okumaya devam edin {#read-on}

- [Yeniden Deneme](./retry.md) — bekleme (backoff) stratejileri, `retry()`
  fonksiyonu, `@Retry` dekoratörü.
- [Devre Kesici](./circuit-breaker.md) — `CircuitBreaker` sınıfı semantiği.
- [Zaman Aşımı](./timeout.md) — `withTimeout()`, iptal sinyalleri (abort signals).
