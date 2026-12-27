---
sidebar_position: 1
id: "tr/titan/resilience/overview"
slug: "/tr/docs/titan/resilience/overview"
title: "Dayanıklılık"
description: "Kısmi hatalara karşı savunma — yeniden deneme, devre kesici, zaman aşımı, bekleme artışı."
locale: "tr"
canonicalId: "titan/resilience/overview"
canonicalSha256: "69f3c095ba27c78f"
---

# Dayanıklılık {#resilience}

Titan, `@omnitron-dev/titan/utils` içinde küçük bir dayanıklılık
ilkelleri (primitives) seti sunar. Bunlar dekoratör değil, **fonksiyonlar
ve sınıflardır** — çağrı sınırında servis metotlarınızın içinde
birleştirilmek üzere tasarlanmıştır.

| İlkel                 | Ne yapar                                              | Sayfa                             |
| --------------------- | ----------------------------------------------------- | --------------------------------- |
| `computeBackoff`      | Denemeler arasındaki bekleme süresini hesaplar        | [Yeniden Deneme](./retry.md) içinde paylaşılır |
| `retry()`             | Başarısız bir işlemi yeniden dener                    | [Yeniden Deneme](./retry.md)      |
| `CircuitBreaker` sınıfı | Hatalardan sonra arka ucu çağırmayı durdurur        | [Devre Kesici](./circuit-breaker.md) |
| `withTimeout()`       | Çok uzun süren bir çağrıyı yarıda keser               | [Zaman Aşımı](./timeout.md)       |
| `FailureTracker`      | Kayan pencereli hata sayımı                           | kaynak: `utils/failure-tracker.ts` |
| `ResilientHandle`     | Kararsız bir harici kaynağa kendi kendini onaran önbellekli tutamaç (ölümcül hatada otomatik yeniden oluşturma) | kaynak: `utils/resilience.ts` |

Ayrıca bir metotta basit sabit gecikmeli yeniden deneme için
`@omnitron-dev/titan/decorators` içinde bir `@Retry` dekoratörü de
vardır — ancak bu bilinçli olarak minimal tutulmuştur (üstel bekleme
artışı veya sınıflandırıcı yoktur). Gelişmiş dayanıklılık için `utils/`
altındaki ilkeleri kullanın.

## Her birine ne zaman ihtiyacınız olur {#when-you-need-each}

- **Yeniden deneme (Retry)** — geçici hatalar için: ağ hataları,
  503'ler, zaman aşımları. Sınıflandırmak için `isOperationalError(e)`
  kullanın.
- **Devre kesici (Circuit breaker)** — hata veren bir bağımlılığı
  yeniden denemek sorunu daha da kötüleştirdiğinde. Devreyi açın;
  toparlanması için süre tanıyın.
- **Zaman aşımı (Timeout)** — her harici çağrı için. Zaman aşımı olmayan
  bir çağrı sonsuza kadar askıda kalabilir ve beraberinde bir istek
  yuvasını da meşgul tutar.
- **FailureTracker** — özel mantık için kayan pencereli bir hata
  sayımına ihtiyacınız olduğunda (ör. son hata oranına dayalı dinamik
  hız sınırlama).

Bunlar birleştirilebilir. Tipik bir "giden çağrı" kalıbı:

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
- Sonra devre kesici — açıksa hızla hata ver (yeniden deneme yok).
- Yeniden deneme — geçici hatalarda tekrar dene.

İlkeleri doğrudan birleştirin (aşağıdaki örnekte olduğu gibi).
`ResilientHandle`'ın bir yeniden deneme+devre kesici+zaman aşımı
paketi **olmadığını** unutmayın — bir çağrı ölümcül bir hata
fırlattığında bir `factory` aracılığıyla örneği yeniden oluşturan,
tek bir harici kaynak (bir Redis istemcisi, esbuild sidecar'ı, bir
gRPC kanalı) için kendi kendini onaran bir önbellektir. API'si için
`utils/resilience.ts` dosyasına bakın.

## Minimal örnek {#the-minimal-example}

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

- [Yeniden Deneme](./retry.md) — bekleme artışı stratejileri, `retry()`
  fonksiyonu, `@Retry` dekoratörü.
- [Devre Kesici](./circuit-breaker.md) — `CircuitBreaker` sınıfı
  semantiği.
- [Zaman Aşımı](./timeout.md) — `withTimeout()`, iptal sinyalleri.
