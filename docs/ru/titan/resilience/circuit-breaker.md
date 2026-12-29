---
sidebar_position: 3
id: "ru/titan/resilience/circuit-breaker"
slug: "/ru/docs/titan/resilience/circuit-breaker"
title: "Прерыватель цепи"
description: "Перестаньте обращаться к сбойной зависимости. Дайте ей остыть. Возобновляйте работу постепенно."
locale: "ru"
canonicalId: "titan/resilience/circuit-breaker"
canonicalSha256: "9084f4a78415b111"
---

# Прерыватель цепи {#circuit-breaker}

`CircuitBreaker` — это класс из пакета `@omnitron-dev/titan/utils`. Декоратора
`@CircuitBreaker` нет — создайте экземпляр класса и оборачивайте вызовы, которые
нужно защитить, с помощью `.execute()`.

## Состояния {#states}

```typescript
enum CircuitState {
  Closed   = 'closed',
  Open     = 'open',
  HalfOpen = 'half-open',
}
```

| Состояние    | Поведение                                                               |
| ------------ | ----------------------------------------------------------------------- |
| **Closed**   | Вызовы проходят. Сбои учитываются при подсчёте до достижения порога.    |
| **Open**     | Вызовы завершаются ошибкой немедленно. Бэкенд не вызывается.            |
| **HalfOpen** | Проходит один пробный вызов. Успех → Closed. Сбой → Open.               |

Переходы:

```mermaid
stateDiagram-v2
  [*] --> Closed
  Closed --> Open: volumeThreshold met & failures >= threshold
  Open --> HalfOpen: resetTimeout elapsed
  HalfOpen --> Closed: probe success
  HalfOpen --> Open: probe failure
```

## Базовое использование {#basic-usage}

```typescript
import { CircuitBreaker, CircuitState } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({
  failureThreshold: 5,             // consecutive failures needed to open
  volumeThreshold:  5,             // min calls in window (default is 10 — set <= failureThreshold if opening on 5 calls)
  resetTimeout:     60_000,        // ms in Open before allowing a probe
  // …additional knobs in CircuitBreakerConfig
});

// Use it to wrap calls.
try {
  const result = await breaker.execute(() => callStripe(req));
} catch (e) {
  // If the circuit is open (or a HalfOpen probe is already in flight),
  // .execute throws a plain Error immediately (not a TitanError).
}
```

Полная структура `CircuitBreakerConfig` описана в `utils/resilience.ts`. Основные
параметры (актуальный список смотрите в исходном коде):

- `name` — необязательный идентификатор, включаемый в сообщения об ошибках.
- `failureThreshold` — количество последовательных сбоев до размыкания цепи
  (по умолчанию `5`; любой единичный успех сбрасывает `failureCount` в `0`).
- `resetTimeout` — время в миллисекундах в состоянии `Open` до перехода в
  `HalfOpen` (по умолчанию `30000`).
- `successThreshold` — количество успешных пробных вызовов в состоянии `HalfOpen`
  до возврата в `Closed` (по умолчанию `1`). В `HalfOpen` одновременно выполняется
  только один пробный вызов; параллельные вызовы немедленно завершаются ошибкой
  (`'... is testing recovery'`).
- `volumeThreshold` — минимальное общее число вызовов в скользящем окне
  (по умолчанию `10`), проверяемое до оценки количества сбоев — если этот параметр
  не задан, потребуется минимум 10 вызовов, прежде чем 5 сбоев смогут разомкнуть цепь.
- `slidingWindowSize` — размер скользящего окна вызовов (по умолчанию `100`).
- `failureRateThreshold` — размыкание цепи при превышении заданной *доли* сбоев
  (0–100) в скользящем окне вместо абсолютного числа.
- `requestTimeout` — необязательный таймаут на один вызов (в мс), применяемый
  внутри `execute()` (его таймер дедлайна очищается сразу при успешном завершении
  или отклонении).

## Состояние для каждого экземпляра {#per-instance-state}

Каждый экземпляр `CircuitBreaker` хранит собственное состояние. Используйте по
одному экземпляру на каждую зависимость, которую хотите защитить:

```typescript
@Service({ name: 'Payments' })
class PaymentsService {
  private readonly stripeBreaker  = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });
  private readonly paypalBreaker  = new CircuitBreaker({ failureThreshold: 3, resetTimeout: 30_000 });

  @Public()
  async chargeStripe(req: ChargeRequest) {
    return this.stripeBreaker.execute(() => this.stripe.charge(req));
  }

  @Public()
  async chargePaypal(req: ChargeRequest) {
    return this.paypalBreaker.execute(() => this.paypal.charge(req));
  }
}
```

Сбой в `chargeStripe` разомкнёт *только* цепь Stripe; PayPal останется доступным.

## Наблюдаемость {#observability}

`CircuitBreaker` наследуется от `EventEmitter`. Он генерирует события
`stateChange`, `success`, `failure`, `rejected` и `reset` — отдельных событий
`open` / `close` / `halfOpen` нет. Отслеживайте `stateChange` и ветвите логику
по новому состоянию:

```typescript
breaker.on('stateChange', ({ previousState, newState }) => {
  if (newState === CircuitState.Open)     metrics.recordTyped('counter', 'breaker_open_total', { app: 'my-api' }, 1);
  if (newState === CircuitState.Closed)   metrics.recordTyped('counter', 'breaker_close_total', { app: 'my-api' }, 1);
  if (newState === CircuitState.HalfOpen) log.info('probing recovery');
});

breaker.on('rejected', () => metrics.recordTyped('counter', 'breaker_rejected_total', { app: 'my-api' }, 1));
```

## Чтение состояния {#reading-state}

```typescript
breaker.getState()             // CircuitState (state is private — use the getter)
breaker.getMetrics()           // CircuitBreakerMetrics — total calls, failures, etc.
```

Для императивного управления и ручного переопределения оператором прерыватель
также предоставляет методы `isOpen()`, `recordSuccess()`, `recordFailure()`,
`forceOpen()`, `forceClosed()` и `reset()`.

## Композиция с повторными попытками {#composing-with-retry}

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Прерыватель снаружи, повторные попытки внутри. Когда цепь разомкнута, повторные
попытки не запускаются — прерыватель отклоняет вызов ещё до вызова `retry()`.

## Антипаттерны {#anti-patterns}

- **Слишком низкий порог.** Прерыватель, который размыкается при первом же сбое,
  будет постоянно переключаться туда-сюда. Комбинируйте `failureThreshold` с
  `volumeThreshold` (или подсчётом в окне).
- **Слишком короткий `timeout`.** Зависимость ещё не восстановилась, пробный вызов
  падает, цепь снова размыкается. Реальное восстановление занимает от секунд до
  минут.
- **Один прерыватель для несвязанных зависимостей.** Сбой в одном сервисе
  размыкает цепь для другого. Используйте отдельный прерыватель для каждой
  зависимости.
- **Отсутствие резервного плана (fallback).** У каждого прерывателя должен быть
  план на случай разомкнутой цепи. Кэшированное значение? Значение по умолчанию?
  Ошибка пользователю? Примите решение явно.
