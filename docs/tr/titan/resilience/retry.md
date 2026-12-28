---
sidebar_position: 2
id: "tr/titan/resilience/retry"
slug: "/tr/docs/titan/resilience/retry"
title: "Yeniden Deneme"
description: "retry() fonksiyonu, @Retry dekoratörü ve geri çekilme yardımcıları."
locale: "tr"
canonicalId: "titan/resilience/retry"
canonicalSha256: "6e53d1c69345ab35"
---

# Yeniden Deneme {#retry}

En basitinden en esneğine üç yeniden deneme yüzeyi.

## `@Retry` dekoratörü (en basit) {#the-retry-decorator-simplest}

Bir metot üzerinde sabit gecikmeli yeniden deneme. Varsayılan olarak üç deneme, aralarında 1000 ms bekleme süresi.

```typescript
import { Retry } from '@omnitron-dev/titan/decorators';

@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

| Seçenek    | Varsayılan | Etki                                          |
| ---------- | ---------- | --------------------------------------------- |
| `attempts` | `3`        | Toplam deneme sayısı (ilk deneme dahil)       |
| `delay`    | `1000`     | Denemeler arasındaki ms cinsinden süre        |

`@Retry`, fırlatılan **herhangi bir** hatada yeniden dener — dekoratörde
bir sınıflandırıcı yoktur. Yalnızca belirli hatalarda (geçici hatalar)
yeniden denemek istiyorsanız, işi aşağıda açıklanan `retry()` fonksiyonu
ile kendiniz sarmalayın.

## `retry()` fonksiyonu (esnek) {#the-retry-function-flexible}

`@omnitron-dev/titan/utils` içinden:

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

`RetryOptions` yapısının gerçek tanımı `utils/resilience.ts` dosyasında yer alır. Yaygın
ayarlar (tam alan adlarına dikkat edin):

- `maxRetries` — maksimum yeniden deneme sayısı (ilk denemeye ek olarak). Varsayılan `3`.
- `initialDelay` / `maxDelay` — sınırlar (ms). Varsayılanlar `100` / `30_000`.
- `backoffMultiplier` — üstel geri çekilme (exponential backoff) çarpanı. Varsayılan `2`.
- `jitterFactor` — gecikmeye uygulanan `0..1` aralığında rastgele sapma. Varsayılan `0.1`.
- `backoffStrategy` — `BackoffStrategy.Fixed | .Linear | .Exponential |
  .ExponentialWithJitter`. Varsayılan `.Exponential`.
- `shouldRetry(error, attempt)` — sınıflandırıcı koşul fonksiyonu; varsayılan olarak her şeyi yeniden dener.
- `onRetry(error, attempt, delay)` — her denemede çağrılan geri çağırım fonksiyonu.

## `computeBackoff` yardımcısı {#the-computebackoff-helper}

`retry()` fonksiyonunun uymadığı özel yeniden deneme döngüleri için:

```typescript
import { computeBackoff } from '@omnitron-dev/titan/utils';

let attempt = 0;
while (true) {
  try {
    return await fetch(url);
  } catch (e) {
    if (++attempt >= 3) throw e;
    const delayMs = computeBackoff({
      attempt,            // 0-indexed
      baseMs: 100,
      maxMs:  5_000,
      factor: 2,          // exponential growth factor (not `multiplier`)
      jitter: 0.25,       // 0..1 fraction, additive by default
    });
    await sleep(delayMs);
  }
}
```

`IBackoffOptions`, titreşimli üstel geri çekilmeyi (exponential backoff with jitter) kapsar — `retry()`
fonksiyonunun dahili olarak kullandığı matematiğin aynısıdır.

## Yeniden deneme stratejileri kayıt defteri {#retry-strategies-registry}

`utils/retry.ts` daha zengin bir adlandırılmış strateji ailesi sunar:

```typescript
import {
  RetryStrategies,
  calculateStrategyDelay,
  createRetryDelayFn,
  addJitter,
  getFibonacciDelay,
} from '@omnitron-dev/titan/utils';
```

`RetryStrategies`, adlandırılmış gecikme fonksiyonlarından oluşan bir kayıt defteridir
(exponential, linear, fixed, fibonacci, custom). Yapılandırmadan ada göre bir
strateji takmak istediğinizde kullanın.

## Ne zaman yeniden DENENMEMELİ {#when-not-to-retry}

- **Doğrulama hataları.** Yeniden denemede yine başarısız olurlar.
- **Kimlik doğrulama ve yetkilendirme hataları (401, 403).** Yeniden denemeyle değişmezler.
- **Idempotency açısından güvenli olmayan işlemler.** Bir kaynak oluşturan bir POST isteği,
  bir idempotency anahtarınız yoksa yeniden denenmemelidir.

Varsayılan olarak `retry()`, `shouldRetry = () => true` ayarlar; bu nedenle bir koşul
fonksiyonu geçirmediğiniz sürece fırlatılan **her** hatada yeniden dener. Doğrulama ve
yetkilendirme hatalarında hemen durmak için her zaman
`shouldRetry: isOperationalError` (`@omnitron-dev/titan/utils` içinden) geçirin ve
idempotency'ye duyarlı yazma işlemlerini arka ucunuzun tanıdığı bir idempotency
anahtarı ile sarmalayın.

## Devre kesici ile birleştirme {#compose-with-a-circuit-breaker}

Devre kesici (circuit breaker) olmadan yapılan yeniden denemeler, arızalı bir arka ucu boğabilir:

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Devre açık olduğunda, yeniden denemeler hızlı başarısız olur — arka ucu hiç
çağırmazlar, dolayısıyla üstel yığılma yaşanmaz.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Sınırsız yeniden denemeler.** Her zaman `maxRetries` ile sınırlandırın.
- **Her hatada yeniden deneme.** Her zaman bir `shouldRetry` koşul fonksiyonu
  sağlayın (yerleşik varsayılan tüm hatalarda yeniden denediği için
  `isOperationalError` önerilen tercihtir).
- **Geri çekilme (backoff) olmaması.** Anında yeniden deneme bir izdiham (thundering herd) etkisine yol açar. Adlandırılmış
  stratejilerden birini kullanın.
- **Titreşim (jitter) olmaması.** Birçok istemciden gelen eşzamanlı yeniden denemeler
  ani yük patlamaları yaratır. Sıfır olmayan bir `jitterFactor` (örneğin `0.3`) ayarlayın veya
  `BackoffStrategy.ExponentialWithJitter` kullanın.
