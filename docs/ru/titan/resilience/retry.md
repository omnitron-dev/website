---
sidebar_position: 2
id: "ru/titan/resilience/retry"
slug: "/ru/docs/titan/resilience/retry"
title: "Повторные попытки"
description: "Функция retry(), декоратор @Retry и вспомогательные средства для расчёта задержек (backoff)."
locale: "ru"
canonicalId: "titan/resilience/retry"
canonicalSha256: "6e53d1c69345ab35"
---

# Повторные попытки {#retry}

Три интерфейса для повторных попыток — от самого простого к самому гибкому.

## Декоратор `@Retry` (самый простой) {#the-retry-decorator-simplest}

Повторный вызов метода с фиксированной задержкой. По умолчанию выполняется три
попытки с интервалом 1000 мс.

```typescript
import { Retry } from '@omnitron-dev/titan/decorators';

@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

| Параметр   | По умолчанию | Назначение                              |
| ---------- | ------------ | --------------------------------------- |
| `attempts` | `3`          | Общее число попыток (включая первую)    |
| `delay`    | `1000`       | Задержка между попытками в мс           |

`@Retry` повторяет вызов при **любом** выброшенном исключении — в декораторе
нет классификатора ошибок. Если нужно повторять попытки только для определённых
(временных) ошибок, оберните операцию вручную с помощью функции `retry()`,
описанной ниже.

## Функция `retry()` (гибкая) {#the-retry-function-flexible}

Из `@omnitron-dev/titan/utils`:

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

Полная структура `RetryOptions` определена в `utils/resilience.ts`. Основные
параметры (обратите внимание на точные имена полей):

- `maxRetries` — максимальное количество повторных попыток (помимо первой попытки). По умолчанию `3`.
- `initialDelay` / `maxDelay` — границы задержки (мс). По умолчанию `100` / `30_000`.
- `backoffMultiplier` — множитель для экспоненциального роста задержки (backoff). По умолчанию `2`.
- `jitterFactor` — случайное отклонение `0..1`, применяемое к задержке. По умолчанию `0.1`.
- `backoffStrategy` — `BackoffStrategy.Fixed | .Linear | .Exponential |
  .ExponentialWithJitter`. По умолчанию `.Exponential`.
- `shouldRetry(error, attempt)` — предикат-классификатор; по умолчанию повторяются все ошибки.
- `onRetry(error, attempt, delay)` — обратный вызов (callback) на каждой попытке.

## Вспомогательная функция `computeBackoff` {#the-computebackoff-helper}

Для пользовательских циклов повторов, где `retry()` не подходит:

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

`IBackoffOptions` охватывает экспоненциальную задержку с джиттером — ту же
математику, которую `retry()` использует внутри.

## Реестр стратегий повторных попыток {#retry-strategies-registry}

`utils/retry.ts` предоставляет расширенное семейство именованных стратегий:

```typescript
import {
  RetryStrategies,
  calculateStrategyDelay,
  createRetryDelayFn,
  addJitter,
  getFibonacciDelay,
} from '@omnitron-dev/titan/utils';
```

`RetryStrategies` — это реестр именованных функций задержки
(экспоненциальная, линейная, фиксированная, Фибоначчи, пользовательская).
Используйте его, когда нужно подключить стратегию по имени из конфигурации.

## Когда НЕ следует повторять попытки {#when-not-to-retry}

- **Ошибки валидации.** При повторной попытке они снова завершатся ошибкой.
- **Ошибки аутентификации и авторизации (401, 403).** При повторе результат не изменится.
- **Неидемпотентные операции.** Запрос POST, создающий ресурс, не следует
  повторять без ключа идемпотентности.

По умолчанию `retry()` задаёт `shouldRetry = () => true`, поэтому повторяет
**каждое** выброшенное исключение, если не передать предикат. Всегда передавайте
`shouldRetry: isOperationalError` (из `@omnitron-dev/titan/utils`), чтобы
немедленно останавливаться при ошибках валидации и авторизации, а операции
записи, чувствительные к идемпотентности, защищайте ключом идемпотентности,
который поддерживает ваш бэкенд.

## Совместное использование с автоматическим выключателем (circuit breaker) {#compose-with-a-circuit-breaker}

Повторные попытки без автоматического выключателя могут перегрузить сбоящий бэкенд:

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Когда цепь разомкнута, повторные попытки завершаются мгновенным отказом — они
вообще не вызывают бэкенд, исключая экспоненциальное накопление нагрузки.

## Антипаттерны {#anti-patterns}

- **Неограниченное число повторов.** Всегда ограничивайте его с помощью `maxRetries`.
- **Повторы при любой ошибке.** Всегда передавайте предикат `shouldRetry`
  (рекомендуется `isOperationalError`, так как встроенное значение по умолчанию
  повторяет все ошибки).
- **Отсутствие задержки (backoff).** Немедленные повторы вызывают эффект
  «громового стада» (thundering herd). Используйте одну из именованных стратегий.
- **Отсутствие джиттера (jitter).** Синхронизированные повторы от множества
  клиентов создают всплески нагрузки. Задайте ненулевой `jitterFactor`
  (например, `0.3`) или используйте `BackoffStrategy.ExponentialWithJitter`.
