---
sidebar_position: 2
id: "ru/titan/resilience/retry"
slug: "/ru/docs/titan/resilience/retry"
title: "Повторные попытки"
description: "Функция retry(), декоратор @Retry и вспомогательные функции задержки (backoff)."
locale: "ru"
canonicalId: "titan/resilience/retry"
canonicalSha256: "29ac66d39ac77f95"
---

# Повторные попытки {#retry}

Три интерфейса для повторных попыток — от самого простого к самому гибкому.

## Декоратор `@Retry` (самый простой) {#the-retry-decorator-simplest}

Повторные вызовы метода с фиксированной задержкой. По умолчанию выполняется три
попытки с интервалом 1000 мс между ними.

```typescript
import { Retry } from '@omnitron-dev/titan/decorators';

@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

| Параметр   | По умолчанию | Эффект                               |
| ---------- | ------------ | ------------------------------------ |
| `attempts` | `3`          | Общее число попыток (включая первую) |
| `delay`    | `1000`       | Задержка между попытками (в мс)      |

`@Retry` повторяет вызов при **любом** выброшенном исключении — в декораторе
нет классификатора ошибок. Если нужно повторять попытки только при определённых
(временных) ошибках, оберните вызов вручную с помощью функции `retry()`,
описанной ниже.

## Функция `retry()` (гибкий вариант) {#the-retry-function-flexible}

Из пакета `@omnitron-dev/titan/utils`:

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

Полная структура `RetryOptions` находится в `utils/resilience.ts`. Основные
параметры (обратите внимание на точные имена полей):

- `maxRetries` — максимальное число повторных попыток (в дополнение к первой). По умолчанию `3`.
- `initialDelay` / `maxDelay` — границы задержки (в мс). По умолчанию `100` / `30_000`.
- `backoffMultiplier` — множитель для экспоненциальной задержки. По умолчанию `2`.
- `jitterFactor` — случайный разброс в диапазоне `0..1`, применяемый к задержке. По умолчанию `0.1`.
- `backoffStrategy` — `BackoffStrategy.Fixed | .Linear | .Exponential | .ExponentialWithJitter`. По умолчанию `.Exponential`.
- `shouldRetry(error, attempt)` — предикат-классификатор; по умолчанию повторяет все ошибки.
- `onRetry(error, attempt, delay)` — коллбэк, вызываемый на каждой попытке.

## Вспомогательная функция `computeBackoff` {#the-computebackoff-helper}

Для собственных циклов повтора, когда `retry()` не подходит:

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

`IBackoffOptions` описывает экспоненциальную задержку со случайным разбросом (jitter) —
ту же математику, которую `retry()` использует внутри.

## Реестр стратегий повтора {#retry-strategies-registry}

Модуль `utils/retry.ts` предоставляет расширенное семейство именованных стратегий:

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
Используйте его, когда хотите подключать стратегию по имени из конфигурации.

## Когда НЕ стоит повторять попытки {#when-not-to-retry}

- **Ошибки валидации.** При повторной попытке они снова завершатся ошибкой.
- **Ошибки аутентификации и авторизации (401, 403).** Повторная попытка ничего не изменит.
- **Неидемпотентные операции.** Запрос POST, создающий ресурс, не следует
  повторять, если у вас нет ключа идемпотентности.

Значение по умолчанию `shouldRetry: (e) => isOperationalError(e)` обрабатывает
первые два случая. Третий случай — ваша зона ответственности: снабжайте
чувствительные к идемпотентности вызовы ключом идемпотентности, который учитывает ваш бэкенд.

## Совместное использование с автоматическим выключателем (circuit breaker) {#compose-with-a-circuit-breaker}

Повторные попытки без circuit breaker способны перегрузить сбоящий бэкенд:

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Когда цепь разомкнута, повторные попытки завершаются мгновенно — обращения
к бэкенду не происходит, поэтому лавинообразного накопления запросов не возникает.

## Антипаттерны {#anti-patterns}

- **Бесконечные повторы.** Всегда ограничивайте число попыток с помощью `maxRetries`.
- **Повтор при любой ошибке.** Используйте предикат `shouldRetry`
  (безопасное значение по умолчанию — `isOperationalError`).
- **Отсутствие задержки.** Немедленный повтор создаёт эффект «громоподобного стада» (thundering herd).
  Используйте одну из именованных стратегий.
- **Отсутствие случайного разброса (jitter).** Синхронизированные повторы от множества
  клиентов создают всплески нагрузки. Задайте ненулевой `jitterFactor` (например, `0.3`)
  или используйте `BackoffStrategy.ExponentialWithJitter`.
