---
sidebar_position: 2
id: "tr/titan/resilience/retry"
slug: "/tr/docs/titan/resilience/retry"
title: "Yeniden Deneme"
description: "retry() fonksiyonu, @Retry dekoratörü ve bekleme artışı yardımcıları."
locale: "tr"
canonicalId: "titan/resilience/retry"
canonicalSha256: "29ac66d39ac77f95"
---

# Yeniden Deneme {#retry}

En basitten en esneğe üç yeniden deneme yüzeyi.

## `@Retry` dekoratörü (en basit) {#the-retry-decorator-simplest}

Bir metotta sabit gecikmeli yeniden deneme. Varsayılan olarak üç
deneme, aralarında 1000 ms.

```typescript
import { Retry } from '@omnitron-dev/titan/decorators';

@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

| Seçenek    | Varsayılan | Etki                                         |
| ---------- | ---------- | -------------------------------------------- |
| `attempts` | `3`        | Toplam deneme sayısı (ilk deneme dahil)      |
| `delay`    | `1000`     | Denemeler arasındaki milisaniye              |

`@Retry` fırlatılan **herhangi bir** hatada yeniden dener — dekoratörde
bir sınıflandırıcı yoktur. Yalnızca belirli hatalarda (geçici) yeniden
denemeniz gerekiyorsa, işi aşağıda açıklanan `retry()` fonksiyonu ile
kendiniz sarmalayın.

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

`RetryOptions` yapısının gerçek tanımı `utils/resilience.ts`
dosyasındadır. Yaygın seçenekler (tam alan adlarına dikkat edin):

- `maxRetries` — maksimum yeniden deneme sayısı (ilk denemeye ek olarak). Varsayılan `3`.
- `initialDelay` / `maxDelay` — sınırlar (ms). Varsayılanlar `100` / `30_000`.
- `backoffMultiplier` — üstel bekleme artışı için çarpan. Varsayılan `2`.
- `jitterFactor` — gecikmeye uygulanan `0..1` arası rastgele sapma. Varsayılan `0.1`.
- `backoffStrategy` — `BackoffStrategy.Fixed | .Linear | .Exponential |
  .ExponentialWithJitter`. Varsayılan `.Exponential`.
- `shouldRetry(error, attempt)` — sınıflandırıcı yüklemi; varsayılan olarak her şeyi yeniden dener.
- `onRetry(error, attempt, delay)` — her denemede çağrılan geri çağırma.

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

`IBackoffOptions` rastgele sapmalı (jitter) üstel bekleme artışını
kapsar — `retry()` fonksiyonunun dahili olarak kullandığı aynı matematik.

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

`RetryStrategies`, adlandırılmış gecikme fonksiyonlarının
(exponential, linear, fixed, fibonacci, custom) bir kayıt defteridir.
Yapılandırmadan ada göre bir strateji takmak istediğinizde kullanın.

## Ne zaman yeniden DENEMEMELİ {#when-not-to-retry}

- **Doğrulama hataları.** Yeniden denendiğinde tekrar başarısız olurlar.
- **Yetkilendirme hataları (401, 403).** Yeniden denemeyle değişmezler.
- **Eşgüçlülük (idempotency) açısından güvenli olmayan işlemler.** Bir
  kaynak oluşturan POST isteği, bir eşgüçlülük anahtarınız (idempotency
  key) olmadığı sürece yeniden denenmemelidir.

Varsayılan `shouldRetry: (e) => isOperationalError(e)` ilk ikisini
ele alır. Üçüncüsü sizin sorumluluğunuzdadır — eşgüçlülüğe duyarlı
çağrıları, arka ucunuzun dikkate aldığı bir eşgüçlülük anahtarıyla
sarmalayın.

## Devre kesici ile birleştirme {#compose-with-a-circuit-breaker}

Devre kesicisi olmayan bir yeniden deneme, hata veren bir arka ucu boğabilir:

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Devre açıkken yeniden denemeler hızla başarısız olur — arka ucu asla
çağırmazlar, bu nedenle üstel bir yığılma oluşmaz.

## Anti-kalıplar {#anti-patterns}

- **Sınırsız yeniden denemeler.** Her zaman `maxRetries` ile sınırlandırın.
- **Her hatada yeniden deneme.** Bir `shouldRetry` yüklemi kullanın
  (`isOperationalError` güvenli varsayılandır).
- **Bekleme artışı olmaması.** Anında yeniden deneme, izdiham (thundering
  herd) etkisine yol açar. Adlandırılmış stratejilerden birini kullanın.
- **Sapma (jitter) olmaması.** Birçok istemciden senkronize yeniden
  denemeler ani yük patlamaları yaratır. Sıfır olmayan bir `jitterFactor`
  ayarlayın (ör. `0.3`) veya `BackoffStrategy.ExponentialWithJitter`
  kullanın.
