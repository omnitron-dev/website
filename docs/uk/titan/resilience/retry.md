---
sidebar_position: 2
id: "uk/titan/resilience/retry"
slug: "/uk/docs/titan/resilience/retry"
title: "Повторні спроби"
description: "Функція retry(), декоратор @Retry та допоміжні утиліти затримки (backoff)."
locale: "uk"
canonicalId: "titan/resilience/retry"
canonicalSha256: "29ac66d39ac77f95"
---

# Повторні спроби {#retry}

Три способи організації повторних спроб — від найпростішого до найгнучкішого.

## Декоратор `@Retry` (найпростіший) {#the-retry-decorator-simplest}

Повторні спроби з фіксованою затримкою для методу. За замовчуванням три спроби з інтервалом 1000 мс.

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
| `delay`    | `1000`           | Інтервал у мс між спробами                   |

`@Retry` повторює спробу при **будь-якій** викинутій помилці — у декораторі немає класифікатора. Якщо потрібно повторювати спроби лише при певних (тимчасових) помилках, обгорніть виконання самостійно за допомогою функції `retry()`, описаної нижче.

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
    onRetry:          (error, attempt, delay) => log.warn('retry', { attempt, delay }),
  },
);
```

Актуальна структура `RetryOptions` міститься у файлі `utils/resilience.ts`. Основні параметри (зверніть увагу на точні назви полів):

- `maxRetries` — максимальна кількість повторних спроб (на додачу до першої спроби). За замовчуванням `3`.
- `initialDelay` / `maxDelay` — межі затримки (мс). За замовчуванням `100` / `30_000`.
- `backoffMultiplier` — множник для експоненційної затримки. За замовчуванням `2`.
- `jitterFactor` — випадкове відхилення `0..1`, що додається до затримки. За замовчуванням `0.1`.
- `backoffStrategy` — `BackoffStrategy.Fixed | .Linear | .Exponential | .ExponentialWithJitter`. За замовчуванням `.Exponential`.
- `shouldRetry(error, attempt)` — предикат-класифікатор; за замовчуванням повторює спробу при всіх помилках.
- `onRetry(error, attempt, delay)` — функція зворотного виклику для кожної спроби.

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

`IBackoffOptions` описує експоненційну затримку з джитером — ту саму математику, яку `retry()` використовує всередині.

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

`RetryStrategies` — це реєстр іменованих функцій затримки (експоненційна, лінійна, фіксована, Фібоначчі, власна). Використовуйте його, коли потрібно підключити стратегію за назвою з конфігурації.

## Коли НЕ варто повторювати спробу {#when-not-to-retry}

- **Помилки валідації.** При повторній спробі вони виникнуть знову.
- **Помилки автентифікації та авторизації (401, 403).** Повторна спроба їх не виправить.
- **Небезпечні для ідемпотентності операції.** Запит POST, що створює ресурс, не слід повторювати, якщо у вас немає ключа ідемпотентності.

Значення за замовчуванням `shouldRetry: (e) => isOperationalError(e)` обробляє перші два випадки. Третій — ваша відповідальність: супроводжуйте чутливі до ідемпотентності виклики ключем ідемпотентності, який підтримує ваш бекенд.

## Комбінування з автоматичним вимикачем {#compose-with-a-circuit-breaker}

Повторні спроби без автоматичного вимикача можуть перевантажити несправний бекенд:

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Коли вимикач розімкнено, повторні спроби миттєво завершуються з помилкою — вони навіть не викликають бекенд, тому експоненційного накопичення запитів не відбувається.

## Антипатерни {#anti-patterns}

- **Необмежені повторні спроби.** Завжди обмежуйте їх параметром `maxRetries`.
- **Повторна спроба при кожній помилці.** Використовуйте предикат `shouldRetry` (`isOperationalError` — безпечний вибір за замовчуванням).
- **Відсутність затримки (backoff).** Негайна повторна спроба створює ефект «громового стада» (thundering herd). Використовуйте одну з іменованих стратегій.
- **Відсутність джитеру.** Синхронізовані повторні спроби від багатьох клієнтів створюють піки навантаження. Задайте ненульовий `jitterFactor` (наприклад, `0.3`) або використовуйте `BackoffStrategy.ExponentialWithJitter`.
