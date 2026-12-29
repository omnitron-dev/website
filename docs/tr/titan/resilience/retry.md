---
sidebar_position: 2
id: "tr/titan/resilience/retry"
slug: "/tr/docs/titan/resilience/retry"
title: "Yeniden Deneme"
description: "retry() fonksiyonu, @Retry dekoratörü ve artımlı bekleme yardımcıları."
locale: "tr"
canonicalId: "titan/resilience/retry"
canonicalSha256: "38da7ddb533280e0"
---

# Yeniden Deneme {#retry}

En basitten en esneğe doğru üç yeniden deneme yaklaşımı.

## `@Retry` dekoratörü (en basit) {#the-retry-decorator-simplest}

Bir metot üzerinde sabit gecikmeli yeniden deneme. Varsayılan olarak üç
deneme ve denemeler arasında 1000 ms bekleme uygular.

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
Dekoratör tabanlı üstel artımlı bekleme (exponential backoff) ve hata filtreleme için
aynı `@omnitron-dev/titan/decorators` alt yolundan `@Retryable` kullanın:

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

Çağrı bazında kontrol, bir devre kesici (circuit breaker) ile birleştirme veya
yeniden deneme geri çağrıları (callback) gerektiğinde, işlemi aşağıda açıklanan
`retry()` fonksiyonuyla sarmalayın.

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

- `maxRetries` — maksimum yeniden deneme sayısı (ilk denemeye ek olarak). Varsayılan `3`.
- `initialDelay` / `maxDelay` — sınırlar (ms). Varsayılanlar `100` / `30_000`.
- `backoffMultiplier` — üstel bekleme için çarpan. Varsayılan `2`.
- `jitterFactor` — gecikmeye uygulanan `0..1` aralığında rastgele sapma. Varsayılan `0.1`
  (dolayısıyla `jitterFactor: 0` olarak ayarlamadığınız sürece `BackoffStrategy.Exponential`
  zaten ±%10 jitter uygular).
- `backoffStrategy` — `BackoffStrategy.Fixed | .Linear | .Exponential |
  .ExponentialWithJitter`. Varsayılan `.Exponential`.
- `shouldRetry(error, attempt)` — sınıflandırıcı koşul fonksiyonu; varsayılan olarak her şeyi yeniden dener.
- `onRetry(error, attempt, delay)` — her denemede çalışan geri çağrı (callback).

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

## Yeniden deneme stratejileri kayıt defteri {#retry-strategies-registry}

`utils/retry.ts`, bir dizi adlandırılmış strateji fabrikası sunar:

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

`RetryStrategies`; `RetryStrategyConfig` nesneleri döndüren adlandırılmış fabrika
metotları (`aggressive`, `conservative`, `immediate`, `linear`, `fibonacci`, `none`,
`exponential`) sağlar — döndürülen yapılandırmayı `createRetryDelayFn()` veya
`calculateStrategyDelay()` fonksiyonuna iletin.

## Ne zaman yeniden deneme YAPILMAMALI {#when-not-to-retry}

- **Doğrulama (validation) hataları.** Yeniden denemede de tekrar başarısız olurlar.
- **Kimlik doğrulama ve yetkilendirme hataları (401, 403).** Yeniden denemekle değişmezler.
- **Idempotency açısından güvenli olmayan işlemler.** Kaynak oluşturan bir POST isteği,
  bir idempotency anahtarınız (idempotency key) olmadığı sürece yeniden denenmemelidir.

Varsayılan olarak `retry()`, `shouldRetry = () => true` ayarını kullanır; dolayısıyla
bir koşul fonksiyonu vermediğiniz sürece fırlatılan **her** hatayı yeniden dener.
Doğrulama ve yetkilendirme hatalarında hemen durmak için her zaman
`shouldRetry: isOperationalError` (`@omnitron-dev/titan/utils` modülünden) geçin
ve idempotency açısından hassas yazma işlemlerini arka ucunuzun (backend) dikkate aldığı
bir idempotency anahtarıyla sarmalayın.

## Devre kesici (circuit breaker) ile birleştirme {#compose-with-a-circuit-breaker}

Devre kesici olmadan yapılan yeniden denemeler, başarısız olan bir arka ucu (backend)
istek yağmuruna tutabilir:

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Devre açık (open) olduğunda yeniden denemeler hızlıca başarısız olur (fail fast) —
arka ucu hiç çağırmazlar, böylece üstel bir yığılma yaşanmaz.

## Anti-pattern'ler {#anti-patterns}

- **Sınırsız yeniden denemeler.** Her zaman `maxRetries` ile sınırlandırın.
- **Her hatada yeniden deneme.** Her zaman bir `shouldRetry` koşul fonksiyonu sağlayın
  (yerleşik varsayılan tüm hataları yeniden denediği için `isOperationalError` önerilen
  seçenektir).
- **Bekleme (backoff) olmaması.** Anında yeniden deneme yığılma etkisine (thundering herd)
  yol açar. Adlandırılmış stratejilerden birini kullanın.
- **Jitter olmaması.** Birçok istemciden gelen eşzamanlı yeniden denemeler ani yük
  patlamaları yaratır. Sıfır olmayan bir `jitterFactor` ayarlayın (ör. `0.3`) veya
  `BackoffStrategy.ExponentialWithJitter` kullanın.
