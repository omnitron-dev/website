---
sidebar_position: 2
id: "uk/titan/resilience/retry"
slug: "/uk/docs/titan/resilience/retry"
title: "Повторні спроби"
description: "Функція retry(), декоратор @Retry та допоміжні засоби для розрахунку затримок (backoff)."
locale: "uk"
canonicalId: "titan/resilience/retry"
canonicalSha256: "6e53d1c69345ab35"
---

# Повторні спроби {#retry}

Три підходи до повторних спроб — від найпростішого до найгнучкішого.

## Декоратор `@Retry` (найпростіший варіант) {#the-retry-decorator-simplest}

Повторні спроби з фіксованою затримкою для методу. За замовчуванням — три спроби з інтервалом 1000 мс між ними.

```typescript
import { Retry } from '@omnitron-dev/titan/decorators';

@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

| Параметр   | За замовчуванням | Дія                                          |
| ---------- | ---------------- | -------------------------------------------- |
| `attempts` | `3`              | Загальна кількість спроб (включно з першою)  |
| `delay`    | `1000`           | Затримка між спробами у мс                   |

`@Retry` повторює виконання при **будь-якій** викинутій помилці — у декораторі немає класифікатора помилок. Якщо вам потрібно повторювати спроби лише для певних (тимчасових) помилок, обгорніть відповідну дію функцією `retry()`, описаною нижче.

## Функція `retry()` (гнучкий варіант) {#the-retry-function-flexible}

З пакета `@omnitron-dev/titan/utils`:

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

Реальна структура `RetryOptions` міститься у `utils/resilience.ts`. Основні параметри (зверніть увагу на точні назви полів):

- `maxRetries` — максимальна кількість повторних спроб (на додачу до першої). За замовчуванням `3`.
- `initialDelay` / `maxDelay` — межі затримки (мс). За замовчуванням `100` / `30_000`.
- `backoffMultiplier` — множник для експоненційної затримки. За замовчуванням `2`.
- `jitterFactor` — випадкове відхилення у діапазоні `0..1`, що застосовується до затримки. За замовчуванням `0.1`.
- `backoffStrategy` — `BackoffStrategy.Fixed | .Linear | .Exponential |
  .ExponentialWithJitter`. За замовчуванням `.Exponential`.
- `shouldRetry(error, attempt)` — предикат-класифікатор; за замовчуванням повторює спроби для всіх помилок.
- `onRetry(error, attempt, delay)` — зворотний виклик для кожної спроби.

## Допоміжна функція `computeBackoff` {#the-computebackoff-helper}

Для власних циклів повторних спроб, де `retry()` не підходить:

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

`IBackoffOptions` охоплює експоненційну затримку з джитером — ту саму математику, яку `retry()` використовує всередині.

## Реєстр стратегій повторних спроб {#retry-strategies-registry}

`utils/retry.ts` надає ширше сімейство іменованих стратегій:

```typescript
import {
  RetryStrategies,
  calculateStrategyDelay,
  createRetryDelayFn,
  addJitter,
  getFibonacciDelay,
} from '@omnitron-dev/titan/utils';
```

`RetryStrategies` — це реєстр іменованих функцій затримки (exponential, linear, fixed, fibonacci, custom). Використовуйте його, коли потрібно підключити стратегію за назвою з конфігурації.

## Коли НЕ варто повторювати спроби {#when-not-to-retry}

- **Помилки валідації.** Під час повторної спроби вони знову завершаться помилкою.
- **Помилки автентифікації та авторизації (401, 403).** Повторна спроба не змінить результат.
- **Операції, небезпечні з погляду ідемпотентності.** Запит POST, який створює ресурс, не слід повторювати, якщо у вас немає ключа ідемпотентності.

За замовчуванням `retry()` задає `shouldRetry = () => true`, тому повторює **кожну** викинуту помилку, доки ви не передасте предикат. Завжди передавайте `shouldRetry: isOperationalError` (із `@omnitron-dev/titan/utils`), щоб негайно зупинятися на помилках валідації та автентифікації, і захищайте чутливі до ідемпотентності операції запису ключем ідемпотентності, який підтримує ваш бекенд.

## Комбінування із запобіжником (circuit breaker) {#compose-with-a-circuit-breaker}

Повторні спроби без запобіжника можуть перевантажити бекенд, що вже зазнає збоїв:

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Коли ланцюг розімкнений, повторні спроби завершуються помилкою миттєво — вони взагалі не викликають бекенд, тому експоненційного накопичення навантаження не відбувається.

## Антипатерни {#anti-patterns}

- **Необмежена кількість повторних спроб.** Завжди обмежуйте їх через `maxRetries`.
- **Повторна спроба для кожної помилки.** Завжди передавайте предикат `shouldRetry` (рекомендований вибір — `isOperationalError`, оскільки вбудована поведінка за замовчуванням повторює всі помилки).
- **Відсутність затримки (backoff).** Негайні повторні спроби спричиняють ефект «лавини запитів» (thundering herd). Використовуйте одну з іменованих стратегій.
- **Відсутність джитеру (jitter).** Синхронізовані повторні спроби від багатьох клієнтів створюють пікові сплески навантаження. Задайте ненульовий `jitterFactor` (наприклад, `0.3`) або використовуйте `BackoffStrategy.ExponentialWithJitter`.
