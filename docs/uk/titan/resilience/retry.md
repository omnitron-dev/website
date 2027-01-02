---
sidebar_position: 2
id: "uk/titan/resilience/retry"
slug: "/uk/docs/titan/resilience/retry"
title: "Повторні спроби"
description: "Функція retry(), декоратор @Retry та допоміжні засоби затримки (backoff)."
locale: "uk"
canonicalId: "titan/resilience/retry"
canonicalSha256: "4e9cbae4dc2097b5"
---

# Повторні спроби {#retry}

Три способи організації повторних спроб — від найпростішого до найгнучкішого.

## Декоратор `@Retry` (найпростіший) {#the-retry-decorator-simplest}

Повторне виконання методу з фіксованою затримкою. Типово три спроби з інтервалом 1000 мс між ними.

```typescript
import { Retry } from '@omnitron-dev/titan/decorators';

@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

| Параметр   | Типово | Дія                                        |
| ---------- | ------ | ------------------------------------------ |
| `attempts` | `3`    | Загальна кількість спроб (разом із першою) |
| `delay`    | `1000` | Інтервал між спробами в мс                 |

`@Retry` повторює виклик із фіксованою затримкою у разі **будь-якої** викинутої помилки. Для експоненційної затримки на основі декоратора та фільтрації помилок використовуйте `@Retryable` з того самого підшляху `@omnitron-dev/titan/decorators`:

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

Коли вам потрібен контроль на рівні окремого виклику, поєднання із запобіжником (circuit breaker) або зворотні виклики повторних спроб, обгорніть роботу функцією `retry()`, описаною нижче.

## Функція `retry()` (гнучка) {#the-retry-function-flexible}

Із `@omnitron-dev/titan/utils`:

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

Фактична структура `RetryOptions` міститься в `utils/resilience.ts`. Основні параметри (зверніть увагу на точні назви полів):

- `maxRetries` — максимальна кількість повторних спроб (окрім першої). Типово `3`.
- `initialDelay` / `maxDelay` — межі затримки (мс). Типово `100` / `30_000`.
- `backoffMultiplier` — множник для експоненційної затримки. Типово `2`.
- `jitterFactor` — випадкове відхилення `0..1`, що застосовується до затримки. Типово `0.1` (тож `BackoffStrategy.Exponential` уже додає ±10% джитеру, якщо ви не задали `jitterFactor: 0`).
- `backoffStrategy` — `BackoffStrategy.Fixed | .Linear | .Exponential | .ExponentialWithJitter`. Типово `.Exponential`.
- `shouldRetry(error, attempt)` — предикат-класифікатор; типово повторює спроби для всіх помилок.
- `onRetry(error, attempt, delay)` — функція зворотного виклику для кожної спроби.

## Допоміжна функція `computeBackoff` {#the-computebackoff-helper}

Для власних циклів повторних спроб, де `retry()` не підходить:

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

`IBackoffOptions` також приймає `jitterMode` (`'additive' | 'centered'`), `minMs` та `random` (для детермінованого тестування).

`computeBackoff` також надає уніфіковане друге перевантаження, спільне з `@omnitron-dev/titan-pm`: `computeBackoff(attempt: number, config?: BackoffConfig): number` (нумерація `attempt` починається з `1`, повертає ціле число мілісекунд; `BackoffConfig` приймає `type: 'fixed' | 'linear' | 'exponential'` [типово `'exponential'`], `initial` [типово `300` мс], `max` [типово `30_000` мс], `factor` [типово `2` для експоненційної та `1` для лінійної стратегії] і симетричний `jitter` [типово `0`]).

## Реєстр стратегій повторних спроб {#retry-strategies-registry}

`utils/retry.ts` надає сімейство іменованих фабрик стратегій:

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

`RetryStrategies` надає іменовані фабричні методи (`aggressive`, `conservative`, `immediate`, `linear`, `fibonacci`, `none`, `exponential`), які повертають об'єкти `RetryStrategyConfig` — передайте отриману конфігурацію в `createRetryDelayFn()` або `calculateStrategyDelay()`.

## Коли НЕ варто повторювати спроби {#when-not-to-retry}

- **Помилки валідації.** Вони знову завершаться невдачею під час повторної спроби.
- **Помилки автентифікації та авторизації (401, 403).** Повторна спроба нічого не змінить.
- **Операції, небезпечні з погляду ідемпотентності.** Запит POST, який створює ресурс, не слід повторювати, якщо у вас немає ключа ідемпотентності.

Типово `retry()` встановлює `shouldRetry = () => true`, тому повторює **кожну** викинуту помилку, якщо ви не передасте власний предикат. Завжди передавайте `shouldRetry: isOperationalError` (із `@omnitron-dev/titan/utils`), щоб негайно зупинятися у разі помилок валідації та автентифікації, а чутливі до ідемпотентності операції запису супроводжуйте ключем ідемпотентності, який підтримує ваш бекенд.

## Поєднання із запобіжником (circuit breaker) {#compose-with-a-circuit-breaker}

Повторні спроби без запобіжника можуть перевантажити бекенд, який уже зазнає збоїв:

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Коли запобіжник розімкнено, повторні спроби завершуються негайною відмовою (fail fast) — вони взагалі не викликають бекенд, тож експоненційного накопичення запитів не відбувається.

## Антипатерни {#anti-patterns}

- **Необмежена кількість повторних спроб.** Завжди обмежуйте її за допомогою `maxRetries`.
- **Повтор у разі будь-якої помилки.** Завжди передавайте предикат `shouldRetry` (рекомендований вибір — `isOperationalError`, оскільки вбудована типова поведінка повторює всі помилки).
- **Відсутність затримки (backoff).** Негайні повторні спроби створюють ефект «лавини запитів» (thundering herd). Використовуйте одну з іменованих стратегій.
- **Відсутність джитеру.** Синхронізовані повторні спроби від багатьох клієнтів створюють пікові навантаження. Задайте ненульовий `jitterFactor` (наприклад, `0.3`) або використовуйте `BackoffStrategy.ExponentialWithJitter`.
