---
sidebar_position: 2
id: "tr/titan/resilience/retry"
slug: "/tr/docs/titan/resilience/retry"
title: "Yeniden Deneme"
description: "retry() fonksiyonu, @Retry dekoratörü ve bekleme artışı yardımcıları."
locale: "tr"
canonicalId: "titan/resilience/retry"
canonicalSha256: "54a398a445cda470"
---

# Yeniden Deneme {#retry}

En basitten en esneğe doğru üç yeniden deneme yüzeyi.

## `@Retry` dekoratörü (en basit) {#the-retry-decorator-simplest}

Bir metot üzerinde sabit gecikmeli yeniden deneme. Varsayılan olarak aralarında
1000 ms bulunan üç deneme.

```typescript
import { Retry } from '@omnitron-dev/titan/decorators';

@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

| Seçenek    | Varsayılan | Etki                                    |
| ---------- | ---------- | --------------------------------------- |
| `attempts` | `3`        | Toplam deneme sayısı (ilk deneme dahil) |
| `delay`    | `1000`     | Denemeler arasındaki süre (ms)          |

`@Retry`, fırlatılan **herhangi bir** hatada sabit bir gecikmeyle yeniden dener.
Dekoratör tabanlı üstel bekleme artışı (exponential backoff) ve hata filtreleme için
aynı `@omnitron-dev/titan/decorators` alt yolundaki `@Retryable` dekoratörünü kullanın:

```typescript
import { Retryable } from '@omnitron-dev/titan/decorators';
import { isOperationalError } from '@omnitron-dev/titan/utils';

@Retryable({
  attempts: 4,
  delay:    100,
  maxDelay: 5_000,
  backoff:  2,
  retryOn:  (err) => isOperationalError(err),
})
async fetchUpstream() {
  return await fetch(this.url);
}
```

Çağrı bazlı kontrole, devre kesici (circuit breaker) ile birleştirmeye veya yeniden
deneme geri çağırmalarına (callback) ihtiyaç duyduğunuzda, işlemi aşağıda açıklanan
`retry()` fonksiyonu ile sarmalayın.

## `retry()` fonksiyonu (esnek) {#the-retry-function-flexible}

`@omnitron-dev/titan/utils` modülünden:

```typescript
import { retry, BackoffStrategy } from '@omnitron-dev/titan/utils';
import { isOperationalError } from '@omnitron-dev/titan/utils';

await retry(
  () => fetch(url),
  {
    maxRetries:       3,
    initialDelay:     100,
    maxDelay:         5_000,
    backoffMultiplier: 2,
    jitterFactor:     0.1,
    backoffStrategy:  BackoffStrategy.Exponential,
    shouldRetry:      (error) => isOperationalError(error),
    onRetry:          (error, attempt, delay) => log.warn('retry', { attempt, delay }),
  },
);
```

`RetryOptions` türünün gerçek yapısı `utils/resilience.ts` dosyasında yer alır.
Yaygın ayarlar (tam alan adlarına dikkat edin):

- `maxRetries` — azami yeniden deneme sayısı (ilk denemeye ek olarak). Varsayılan `3`.
- `initialDelay` / `maxDelay` — sınırlar (ms). Varsayılanlar `100` / `30_000`.
- `backoffMultiplier` — üstel bekleme artışı çarpanı. Varsayılan `2`.
- `jitterFactor` — gecikmeye uygulanan `0..1` arası rastgele sapma (jitter). Varsayılan `0.1`
  (dolayısıyla `jitterFactor: 0` olarak ayarlamadığınız sürece
  `BackoffStrategy.Exponential` zaten ±%10 sapma uygular).
- `backoffStrategy` — `BackoffStrategy.Fixed | .Linear | .Exponential |
  .ExponentialWithJitter`. Varsayılan `.Exponential`.
- `shouldRetry(error, attempt)` — sınıflandırıcı koşul fonksiyonu; varsayılan olarak her şeyi yeniden dener.
- `onRetry(error, attempt, delay)` — her denemede çalıştırılan geri çağırma (callback).

## `computeBackoff` yardımcısı {#the-computebackoff-helper}

`retry()` fonksiyonunun uygun olmadığı özel yeniden deneme döngüleri için:

```typescript
import { delay } from '@omnitron-dev/common';
import { computeBackoff } from '@omnitron-dev/titan/utils';

let attempt = 0;
while (true) {
  try {
    return await fetch(url);
  } catch (e) {
    const delayMs = computeBackoff({
      attempt,            // 0-indexed (0 on first retry, 1 on second, …)
      baseMs: 100,
      maxMs:  5_000,
      factor: 2,          // exponential growth factor (not `multiplier`)
      jitter: 0.25,       // 0..1 fraction (optional `jitterMode`: 'additive' | 'centered')
    });
    if (++attempt >= 3) throw e;
    await delay(delayMs);
  }
}
```

`IBackoffOptions` ayrıca `jitterMode` (`'additive' | 'centered'`),
`minMs` ve (deterministik testler için) `random` seçeneklerini de kabul eder.

`computeBackoff`, `@omnitron-dev/titan-pm` ile paylaşılan birleşik bir ikinci
aşırı yükleme (overload) de sunar: `computeBackoff(attempt: number, config?: BackoffConfig): number`
(1 tabanlı `attempt` alır ve tam milisaniye döndürür; `BackoffConfig` şu alanları kabul eder:
`type: 'fixed' | 'linear' | 'exponential'` [varsayılan `'exponential'`],
`initial` [varsayılan `300` ms], `max` [varsayılan `30_000` ms], `factor` [üstel için varsayılan `2`,
doğrusal için `1`] ve simetrik `jitter` [varsayılan `0`]).

## Yeniden deneme stratejileri kayıt defteri {#retry-strategies-registry}

`utils/retry.ts` adlandırılmış strateji fabrikalarından (factory) oluşan bir aile sunar:

```typescript
import {
  RetryStrategies,
  calculateStrategyDelay,
  createRetryDelayFn,
  addJitter,
  getFibonacciDelay,
} from '@omnitron-dev/titan/utils';

const nextDelay = createRetryDelayFn(RetryStrategies.aggressive());
```

`RetryStrategies`, `RetryStrategyConfig` nesneleri döndüren adlandırılmış fabrika metotları
(`aggressive`, `conservative`, `immediate`, `linear`, `fibonacci`, `none`, `exponential`)
sağlar — döndürülen yapılandırmayı `createRetryDelayFn()` veya
`calculateStrategyDelay()` fonksiyonuna iletin.

## Ne zaman yeniden DENENMEMELİ {#when-not-to-retry}

- **Doğrulama hataları.** Yeniden denendiğinde tekrar başarısız olacaktır.
- **Kimlik doğrulama/yetkilendirme hataları (401, 403).** Yeniden denemekle değişmeyecektir.
- **Eşgüçlülük (idempotency) açısından güvenli olmayan işlemler.** Bir kaynak oluşturan
  bir POST isteği, bir eşgüçlülük anahtarınız (idempotency key) olmadığı sürece
  yeniden denenmemelidir.

Varsayılan olarak `retry()`, `shouldRetry = () => true` ayarını yapar; bu nedenle bir
koşul fonksiyonu geçirmediğiniz sürece fırlatılan **her** hatayı yeniden dener. Doğrulama ve
kimlik doğrulama/yetkilendirme hatalarında hemen durmak için her zaman
`shouldRetry: isOperationalError` (`@omnitron-dev/titan/utils` modülünden) geçirin ve
eşgüçlülüğe duyarlı yazma işlemlerini arka ucunuzun (backend) dikkate aldığı bir
eşgüçlülük anahtarı ile sarmalayın.

## Devre kesici (circuit breaker) ile birleştirme {#compose-with-a-circuit-breaker}

Devre kesici olmadan yapılan yeniden deneme, başarısız olan bir arka ucu (backend) aşırı yükleyebilir:

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Devre açıkken yeniden denemeler hızlıca başarısız olur — arka ucu hiç
çağırmazlar, dolayısıyla üstel bir yığılma yaşanmaz.

## Kaçınılması gereken kalıplar (anti-pattern'ler) {#anti-patterns}

- **Sınırsız yeniden denemeler.** Her zaman `maxRetries` ile sınırlandırın.
- **Her hatada yeniden deneme.** Her zaman bir `shouldRetry` koşul fonksiyonu sağlayın
  (yerleşik varsayılan tüm hataları yeniden denediği için `isOperationalError`
  önerilen seçimdir).
- **Bekleme artışı olmaması.** Anında yeniden deneme izdiham (thundering herd) etkisine yol açar.
  Adlandırılmış stratejilerden birini kullanın.
- **Sapma (jitter) olmaması.** Birçok istemciden gelen senkronize yeniden denemeler
  ani yük sıçramaları oluşturur. Sıfırdan farklı bir `jitterFactor` (ör. `0.3`)
  ayarlayın veya `BackoffStrategy.ExponentialWithJitter` kullanın.
