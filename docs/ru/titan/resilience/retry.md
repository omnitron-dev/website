---
sidebar_position: 2
id: "ru/titan/resilience/retry"
slug: "/ru/docs/titan/resilience/retry"
title: "Повторные попытки"
description: "Функция retry(), декоратор @Retry и хелперы задержки (backoff)."
locale: "ru"
canonicalId: "titan/resilience/retry"
canonicalSha256: "38da7ddb533280e0"
---

# Повторные попытки {#retry}

Три интерфейса для повторных попыток — от самого простого к наиболее гибкому.

## Декоратор `@Retry` (самый простой) {#the-retry-decorator-simplest}

Повторный вызов метода с фиксированной задержкой. По умолчанию выполняется три
попытки с интервалом 1000 мс между ними.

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

`@Retry` повторяет вызов при **любой** выброшенной ошибке с фиксированной задержкой.
Чтобы использовать декоратор с экспоненциальной задержкой и фильтрацией ошибок,
возьмите `@Retryable` из того же подпути `@omnitron-dev/titan/decorators`:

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

Когда вам нужен контроль на уровне отдельного вызова, композиция с автоматическим
выключателем (circuit breaker) или колбэки повторных попыток, оберните операцию в
функцию `retry()`, описанную ниже.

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

Актуальная структура `RetryOptions` находится в `utils/resilience.ts`. Основные
настройки (обратите внимание на точные имена полей):

- `maxRetries` — максимальное количество повторных попыток (помимо первой). По умолчанию `3`.
- `initialDelay` / `maxDelay` — границы задержки (в мс). По умолчанию `100` / `30_000`.
- `backoffMultiplier` — множитель для экспоненциального роста задержки. По умолчанию `2`.
- `jitterFactor` — случайный разброс (`0..1`), применяемый к задержке. По умолчанию `0.1`
  (то есть `BackoffStrategy.Exponential` уже применяет джиттер ±10%, если вы явно
  не задали `jitterFactor: 0`).
- `backoffStrategy` — `BackoffStrategy.Fixed | .Linear | .Exponential |
  .ExponentialWithJitter`. По умолчанию `.Exponential`.
- `shouldRetry(error, attempt)` — предикат-классификатор; по умолчанию повторяет все ошибки.
- `onRetry(error, attempt, delay)` — колбэк, вызываемый на каждой повторной попытке.

## Хелпер `computeBackoff` {#the-computebackoff-helper}

Для собственных циклов повторных попыток, когда `retry()` не подходит:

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

`IBackoffOptions` также принимает `jitterMode` (`'additive' | 'centered'`),
`minMs` и `random` (для детерминированного тестирования).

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

`RetryStrategies` предоставляет именованные фабричные методы (`aggressive`, `conservative`,
`immediate`, `linear`, `fibonacci`, `none`, `exponential`), которые возвращают
объекты `RetryStrategyConfig` — передайте полученную конфигурацию в
`createRetryDelayFn()` или `calculateStrategyDelay()`.

## Когда НЕ следует повторять попытку {#when-not-to-retry}

- **Ошибки валидации.** При повторной попытке они завершатся той же ошибкой.
- **Ошибки аутентификации и авторизации (401, 403).** Повторный запрос ничего не изменит.
- **Неидемпотентные операции.** Запрос POST, создающий ресурс, не следует
  повторять, если у вас нет ключа идемпотентности.

По умолчанию `retry()` задаёт `shouldRetry = () => true`, поэтому повторяет
**каждую** выброшенную ошибку, если вы не передали предикат. Всегда передавайте
`shouldRetry: isOperationalError` (из `@omnitron-dev/titan/utils`), чтобы
немедленно останавливаться при ошибках валидации и авторизации, и защищайте
чувствительные к идемпотентности операции записи ключом идемпотентности,
который поддерживает ваш бэкенд.

## Композиция с автоматическим выключателем (circuit breaker) {#compose-with-a-circuit-breaker}

Повторные попытки без автоматического выключателя могут перегрузить сбоящий бэкенд:

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Когда выключатель разомкнут (open), повторные попытки завершаются с ошибкой
мгновенно — они вообще не вызывают бэкенд, поэтому экспоненциального
лавинообразного роста нагрузки не происходит.

## Антипаттерны {#anti-patterns}

- **Неограниченное число повторов.** Всегда ограничивайте его с помощью `maxRetries`.
- **Повтор при любой ошибке.** Всегда задавайте предикат `shouldRetry`
  (рекомендуемый вариант — `isOperationalError`, поскольку поведение по
  умолчанию повторяет все ошибки).
- **Отсутствие задержки (backoff).** Мгновенный повтор создаёт эффект
  «громоподобного стада». Используйте одну из именованных стратегий.
- **Отсутствие джиттера (jitter).** Синхронизированные повторы от множества
  клиентов создают пики нагрузки. Задайте ненулевой `jitterFactor` (например,
  `0.3`) или используйте `BackoffStrategy.ExponentialWithJitter`.
