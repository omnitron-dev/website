---
sidebar_position: 2
id: "uk/titan/resilience/retry"
slug: "/uk/docs/titan/resilience/retry"
title: "Повторні спроби"
description: "Функція retry(), декоратор @Retry та допоміжні утиліти затримки (backoff)."
locale: "uk"
canonicalId: "titan/resilience/retry"
canonicalSha256: "38da7ddb533280e0"
---

# Повторні спроби {#retry}

Три інтерфейси повторних спроб — від найпростішого до найгнучкішого.

## Декоратор `@Retry` (найпростіший) {#the-retry-decorator-simplest}

Повторні спроби виклику методу з фіксованою затримкою. Типово виконуються три спроби з інтервалом 1000 мс.

```typescript
import { Retry } from '@omnitron-dev/titan/decorators';

@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

| Параметр   | Типово  | Дія                                        |
| ---------- | ------- | ------------------------------------------ |
| `attempts` | `3`     | Загальна кількість спроб (разом із першою) |
| `delay`    | `1000`  | Затримка між спробами (мс)                 |

`@Retry` повторює виконання при **будь-якій** викинутій помилці з фіксованою затримкою. Для експоненційної затримки та фільтрації помилок на основі декораторів використовуйте `@Retryable` з того самого підшляху `@omnitron-dev/titan/decorators`:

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

Коли вам потрібен контроль на рівні окремого виклику, поєднання із запобіжником (circuit breaker) або функції зворотного виклику для повторних спроб, обгорніть операцію у функцію `retry()`, описану нижче.

## Функція `retry()` (гнучка) {#the-retry-function-flexible}

З `@omnitron-dev/titan/utils`:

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

Справжня структура `RetryOptions` описана у `utils/resilience.ts`. Основні параметри (зверніть увагу на точні імена полів):

- `maxRetries` — максимальна кількість повторних спроб (на додачу до першої спроби). Типово `3`.
- `initialDelay` / `maxDelay` — межі затримки (мс). Типово `100` / `30_000`.
- `backoffMultiplier` — множник для експоненційної затримки. Типово `2`.
- `jitterFactor` — випадкове відхилення `0..1`, що застосовується до затримки. Типово `0.1`
  (тож `BackoffStrategy.Exponential` уже застосовує ±10% джитеру, якщо не встановити
  `jitterFactor: 0`).
- `backoffStrategy` — `BackoffStrategy.Fixed | .Linear | .Exponential |
  .ExponentialWithJitter`. Типово `.Exponential`.
- `shouldRetry(error, attempt)` — предикат-класифікатор; типово повторює спроби при будь-якій помилці.
- `onRetry(error, attempt, delay)` — функція зворотного виклику на кожній спробі.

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

`IBackoffOptions` також приймає `jitterMode` (`'additive' | 'centered'`),
`minMs` та `random` (для детермінованого тестування).

## Реєстр стратегій повторних спроб {#retry-strategies-registry}

`utils/retry.ts` надає набір іменованих фабрик стратегій:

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

`RetryStrategies` надає іменовані фабричні методи (`aggressive`, `conservative`,
`immediate`, `linear`, `fibonacci`, `none`, `exponential`), які повертають
об'єкти `RetryStrategyConfig` — передайте отриману конфігурацію в
`createRetryDelayFn()` або `calculateStrategyDelay()`.

## Коли НЕ варто повторювати спроби {#when-not-to-retry}

- **Помилки валідації.** Вони знову завершаться помилкою під час повторної спроби.
- **Помилки автентифікації та авторизації (401, 403).** Повторна спроба не змінить результат.
- **Операції, небезпечні щодо ідемпотентності.** Запит POST, який створює ресурс,
  не слід повторювати, якщо у вас немає ключа ідемпотентності.

Типово `retry()` встановлює `shouldRetry = () => true`, тому повторює виконання при **кожній**
викинутій помилці, якщо не передано власний предикат. Завжди передавайте
`shouldRetry: isOperationalError` (з `@omnitron-dev/titan/utils`), щоб негайно зупинятися
на помилках валідації та доступу, а чутливі до ідемпотентності операції запису
супроводжуйте ключем ідемпотентності, який підтримує ваш бекенд.

## Поєднання із запобіжником {#compose-with-a-circuit-breaker}

Повторні спроби без запобіжника (circuit breaker) можуть перевантажити бекенд, що відмовляє:

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Коли ланцюг розімкнено, повторні спроби завершуються помилкою миттєво — вони взагалі не звертаються
до бекенда, тому експоненційного накопичення запитів не відбувається.

## Антипатерни {#anti-patterns}

- **Необмежені повторні спроби.** Завжди обмежуйте кількість спроб за допомогою `maxRetries`.
- **Повтор при кожній помилці.** Завжди передавайте предикат `shouldRetry`
  (рекомендується `isOperationalError`, оскільки вбудована типова поведінка
  повторює всі помилки).
- **Відсутність затримки.** Негайне повторення створює ефект «громового стада» (thundering herd).
  Використовуйте одну з іменованих стратегій.
- **Відсутність джитеру.** Синхронізовані повторні спроби від багатьох клієнтів спричиняють
  пікові сплески навантаження. Встановіть ненульове значення `jitterFactor` (наприклад, `0.3`)
  або використовуйте `BackoffStrategy.ExponentialWithJitter`.
