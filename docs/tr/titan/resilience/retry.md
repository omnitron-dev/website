---
sidebar_position: 2
id: "tr/titan/resilience/retry"
slug: "/tr/docs/titan/resilience/retry"
title: "Yeniden Deneme"
description: "`retry()` fonksiyonu, `@Retry` dekoratörü ve backoff yardımcıları."
locale: "tr"
canonicalId: "titan/resilience/retry"
canonicalSha256: "4e9cbae4dc2097b5"
---

# Yeniden Deneme {#retry}

En basitten en esneğe üç yeniden deneme yüzeyi.

## `@Retry` dekoratörü (en basit) {#the-retry-decorator-simplest}

Bir metot üzerinde sabit gecikmeli yeniden deneme. Varsayılan olarak
aralarında 1000 ms bulunan üç deneme yapılır.

```typescript
import { Retry } from '@omnitron-dev/titan/decorators';

@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

| Seçenek    | Varsayılan | Etki                                              |
| ---------- | ---------- | ------------------------------------------------- |
| `attempts` | `3`        | Toplam deneme sayısı (ilk deneme dahil)           |
| `delay`    | `1000`     | Denemeler arasındaki ms cinsinden süre            |

`@Retry`, fırlatılan **herhangi bir** hatada sabit gecikmeyle yeniden dener.
Dekoratör tabanlı üstel backoff ve hata filtreleme için aynı
`@omnitron-dev/titan/decorators` alt yolundaki `@Retryable` dekoratörünü kullanın:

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

Çağrı bazında kontrol, bir circuit breaker ile bileşim veya yeniden deneme
geri çağırımları (callback) gerektiğinde, işlemi aşağıda açıklanan `retry()`
fonksiyonu ile sarmalayın.

## `retry()` fonksiyonu (esnek) {#the-retry-function-flexible}

`@omnitron-dev/titan/utils` alt yolundan:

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
    onRetry:          (error, attempt, delay) => log.warn({ attempt, delay }, 'retry'),
  },
);
```

`RetryOptions` yapısının gerçek tanımı `utils/resilience.ts` dosyasında yer
alır. Yaygın seçenekler (tam alan adlarına dikkat edin):

- `maxRetries` — maksimum yeniden deneme sayısı (ilk denemeye ek olarak). Varsayılan `3`.
- `initialDelay` / `maxDelay` — alt ve üst sınırlar (ms). Varsayılanlar `100` / `30_000`.
- `backoffMultiplier` — üstel backoff için çarpan. Varsayılan `2`.
- `jitterFactor` — gecikmeye uygulanan `0..1` aralığında rastgele sapma. Varsayılan `0.1`
  (dolayısıyla `BackoffStrategy.Exponential`, `jitterFactor: 0` olarak ayarlamadığınız
  sürece zaten ±%10 jitter uygular).
- `backoffStrategy` — `BackoffStrategy.Fixed | .Linear | .Exponential |
  .ExponentialWithJitter`. Varsayılan `.Exponential`.
- `shouldRetry(error, attempt)` — sınıflandırıcı koşul fonksiyonu (predicate); varsayılan olarak her hatada yeniden dener.
- `onRetry(error, attempt, delay)` — her denemede çağrılan geri çağırım (callback).

## `computeBackoff` yardımcısı {#the-computebackoff-helper}

`retry()` fonksiyonunun uymadığı özel yeniden deneme döngüleri için:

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
`minMs` ve `random` (deterministik testler için) seçeneklerini de kabul eder.

`computeBackoff` ayrıca `@omnitron-dev/titan-pm` ile paylaşılan birleşik bir
ikinci aşırı yükleme (overload) sunar: `computeBackoff(attempt: number, config?: BackoffConfig): number`
(1 tabanlı `attempt`, tam sayı milisaniye döndürür; `BackoffConfig` şunları kabul eder:
`type: 'fixed' | 'linear' | 'exponential'` [varsayılan `'exponential'`],
`initial` [varsayılan `300` ms], `max` [varsayılan `30_000` ms], `factor` [üstel için
varsayılan `2`, doğrusal için `1`] ve simetrik `jitter` [varsayılan `0`]).

## Yeniden deneme stratejileri kayıt defteri {#retry-strategies-registry}

`utils/retry.ts` bir dizi adlandırılmış strateji fabrikası sunar:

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

`RetryStrategies`, `RetryStrategyConfig` nesneleri döndüren adlandırılmış fabrika
metotları (`aggressive`, `conservative`, `immediate`, `linear`, `fibonacci`, `none`,
`exponential`) sağlar — döndürülen yapılandırmayı `createRetryDelayFn()` veya
`calculateStrategyDelay()` fonksiyonuna geçin.

## Ne zaman yeniden denenMEMELİ {#when-not-to-retry}

- **Doğrulama hataları.** Yeniden denendiğinde yine başarısız olacaktır.
- **Kimlik doğrulama ve yetkilendirme hataları (401, 403).** Yeniden denemekle değişmezler.
- **İdempotency açısından güvenli olmayan işlemler.** Bir kaynak oluşturan POST
  isteği, bir idempotency anahtarınız yoksa yeniden denenmemelidir.

Varsayılan olarak `retry()`, `shouldRetry = () => true` olarak ayarlar; bu nedenle
bir koşul fonksiyonu (predicate) geçmediğiniz sürece fırlatılan **her** hatayı
yeniden dener. Doğrulama ve yetkilendirme hatalarında hemen durmak için her zaman
`shouldRetry: isOperationalError` (`@omnitron-dev/titan/utils` içinden) geçin ve
idempotency'ye duyarlı yazma işlemlerini arka ucunuzun tanıdığı bir idempotency
anahtarıyla sarmalayın.

## Circuit breaker ile bileşim {#compose-with-a-circuit-breaker}

Circuit breaker olmadan yapılan yeniden denemeler, arızalı bir arka ucu aşırı yükleyebilir:

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Devre açıkken yeniden denemeler hızlı başarısız olur — arka ucu hiç
çağırmazlar, böylece üstel bir yığılma oluşmaz.

## Anti-pattern'ler {#anti-patterns}

- **Sınırsız yeniden denemeler.** Her zaman `maxRetries` ile sınırlandırın.
- **Her hatada yeniden deneme.** Her zaman bir `shouldRetry` koşul fonksiyonu (predicate)
  sağlayın (yerleşik varsayılan tüm hataları yeniden denediği için önerilen seçenek
  `isOperationalError` fonksiyonudur).
- **Backoff olmaması.** Beklemeden yeniden deneme, sürü etkisine (thundering herd)
  yol açar. Adlandırılmış stratejilerden birini kullanın.
- **Jitter olmaması.** Birçok istemciden gelen eşzamanlı yeniden denemeler ani yük
  patlamalarına neden olur. Sıfır olmayan bir `jitterFactor` (ör. `0.3`) ayarlayın
  veya `BackoffStrategy.ExponentialWithJitter` kullanın.
