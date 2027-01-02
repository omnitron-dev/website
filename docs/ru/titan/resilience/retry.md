---
sidebar_position: 2
id: "ru/titan/resilience/retry"
slug: "/ru/docs/titan/resilience/retry"
title: "Повторные попытки"
description: "Функция retry(), декоратор @Retry и вспомогательные функции для расчёта задержки."
locale: "ru"
canonicalId: "titan/resilience/retry"
canonicalSha256: "4e9cbae4dc2097b5"
---

# Повторные попытки {#retry}

Три способа организации повторных попыток — от простейшего к наиболее гибкому.

## Декоратор `@Retry` (простейший) {#the-retry-decorator-simplest}

Повторный вызов метода с фиксированной задержкой. По умолчанию выполняется три попытки с интервалом 1000 мс.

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
| `delay`    | `1000`       | Задержка между попытками (в мс)         |

`@Retry` повторяет вызов при **любой** выброшенной ошибке с фиксированной задержкой. Если в декораторе нужны экспоненциальная задержка и фильтрация ошибок, используйте `@Retryable` из того же подпути `@omnitron-dev/titan/decorators`:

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

Когда требуется управление на уровне конкретного вызова, композиция с автоматическим выключателем (circuit breaker) или колбэки повторных попыток, оберните операцию в функцию `retry()`, описанную ниже.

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
    onRetry:          (error, attempt, delay) => log.warn({ attempt, delay }, 'retry'),
  },
);
```

Актуальное определение `RetryOptions` находится в `utils/resilience.ts`. Основные параметры (обратите внимание на точные имена полей):

- `maxRetries` — максимальное количество повторных попыток (помимо первой). По умолчанию `3`.
- `initialDelay` / `maxDelay` — границы задержки (в мс). По умолчанию `100` / `30_000`.
- `backoffMultiplier` — множитель для экспоненциального увеличения задержки. По умолчанию `2`.
- `jitterFactor` — случайный разброс `0..1`, применяемый к задержке. По умолчанию `0.1` (то есть `BackoffStrategy.Exponential` уже добавляет джиттер ±10%, если вы явно не задали `jitterFactor: 0`).
- `backoffStrategy` — `BackoffStrategy.Fixed | .Linear | .Exponential | .ExponentialWithJitter`. По умолчанию `.Exponential`.
- `shouldRetry(error, attempt)` — предикат-классификатор; по умолчанию повторяет попытку при любой ошибке.
- `onRetry(error, attempt, delay)` — колбэк, вызываемый перед каждой повторной попыткой.

## Вспомогательная функция `computeBackoff` {#the-computebackoff-helper}

Для пользовательских циклов повтора, где функция `retry()` не подходит:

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

`IBackoffOptions` также принимает `jitterMode` (`'additive' | 'centered'`), `minMs` и `random` (для детерминированного тестирования).

`computeBackoff` также предоставляет вторую унифицированную перегрузку, общую с `@omnitron-dev/titan-pm`: `computeBackoff(attempt: number, config?: BackoffConfig): number` (`attempt` с нумерацией от 1, возвращает целое число миллисекунд; `BackoffConfig` принимает `type: 'fixed' | 'linear' | 'exponential'` [по умолчанию `'exponential'`], `initial` [по умолчанию `300` мс], `max` [по умолчанию `30_000` мс], `factor` [по умолчанию `2` для экспоненциальной стратегии и `1` для линейной] и симметричный `jitter` [по умолчанию `0`]).

## Реестр стратегий повторных попыток {#retry-strategies-registry}

`utils/retry.ts` предоставляет семейство именованных фабрик стратегий:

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

`RetryStrategies` содержит именованные фабричные методы (`aggressive`, `conservative`, `immediate`, `linear`, `fibonacci`, `none`, `exponential`), которые возвращают объекты `RetryStrategyConfig` — передайте полученную конфигурацию в `createRetryDelayFn()` или `calculateStrategyDelay()`.

## Когда НЕ следует повторять попытки {#when-not-to-retry}

- **Ошибки валидации.** При повторе они завершатся неудачей снова.
- **Ошибки аутентификации и авторизации (401, 403).** Повторный запрос не изменит результат.
- **Неидемпотентные операции.** Запрос POST, создающий ресурс, не следует повторять, если у вас нет ключа идемпотентности.

По умолчанию `retry()` устанавливает `shouldRetry = () => true`, поэтому повторяет попытку при **любой** выброшенной ошибке, если вы не передали предикат. Всегда передавайте `shouldRetry: isOperationalError` (из `@omnitron-dev/titan/utils`), чтобы немедленно останавливаться при ошибках валидации и авторизации, а операции записи, чувствительные к идемпотентности, защищайте ключом идемпотентности, который поддерживает ваш бэкенд.

## Композиция с автоматическим выключателем {#compose-with-a-circuit-breaker}

Повторные попытки без автоматического выключателя (circuit breaker) могут перегрузить сбоящий бэкенд:

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Когда выключатель разомкнут, повторные попытки завершаются мгновенным отказом — они даже не обращаются к бэкенду, что исключает лавинообразное накопление запросов.

## Антипаттерны {#anti-patterns}

- **Неограниченное число повторов.** Всегда задавайте ограничение через `maxRetries`.
- **Повтор при любой ошибке.** Всегда передавайте предикат `shouldRetry` (рекомендуется использовать `isOperationalError`, так как поведение по умолчанию повторяет все ошибки).
- **Отсутствие задержки (backoff).** Мгновенные повторы создают эффект «громового стада» (thundering herd). Используйте одну из именованных стратегий.
- **Отсутствие джиттера.** Синхронизированные повторы от множества клиентов вызывают всплески нагрузки. Задайте ненулевой `jitterFactor` (например, `0.3`) или используйте `BackoffStrategy.ExponentialWithJitter`.
