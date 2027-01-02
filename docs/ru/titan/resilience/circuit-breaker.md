---
sidebar_position: 3
id: "ru/titan/resilience/circuit-breaker"
slug: "/ru/docs/titan/resilience/circuit-breaker"
title: "Предохранитель (Circuit Breaker)"
description: "Прекратите обращаться к сбоящей зависимости. Дайте ей восстановиться. Возобновляйте работу постепенно."
locale: "ru"
canonicalId: "titan/resilience/circuit-breaker"
canonicalSha256: "10a197e230f2a300"
---

# Предохранитель (Circuit Breaker) {#circuit-breaker}

`CircuitBreaker` — это класс из `@omnitron-dev/titan/utils`. Декоратора `@CircuitBreaker` не существует: создайте экземпляр класса и оборачивайте вызовы, которые хотите защитить, с помощью `.execute()`.

## Состояния {#states}

```typescript
enum CircuitState {
  Closed   = 'closed',
  Open     = 'open',
  HalfOpen = 'half-open',
}
```

| Состояние    | Поведение                                                       |
| ------------ | --------------------------------------------------------------- |
| **Closed**   | Вызовы проходят. Ошибки учитываются при подсчёте порога.        |
| **Open**     | Вызовы завершаются ошибкой немедленно. Бэкенд не затрагивается. |
| **HalfOpen** | Пропускается один пробный вызов. Успех → Closed. Ошибка → Open. |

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

Полная структура `CircuitBreakerConfig` находится в `utils/resilience.ts`. Основные параметры (канонический список смотрите в исходном коде):

- `name` — необязательный идентификатор, включаемый в сообщения об ошибках.
- `failureThreshold` — количество последовательных ошибок до размыкания (по умолчанию `5`; любой одиночный успех сбрасывает `failureCount` в `0`).
- `resetTimeout` — время в миллисекундах в состоянии `Open` до перехода в `HalfOpen` (по умолчанию `30000`).
- `successThreshold` — количество успешных пробных вызовов в состоянии `HalfOpen` до возврата в `Closed` (по умолчанию `1`). В состоянии `HalfOpen` одновременно выполняется только одна проба; параллельные вызывающие стороны завершаются ошибкой немедленно (`'... is testing recovery'`).
- `volumeThreshold` — минимальное общее число вызовов в скользящем окне (по умолчанию `10`), проверяемое до оценки счётчика ошибок: если оставить параметр неуказанным, потребуется не менее 10 вызовов, прежде чем 5 ошибок смогут разомкнуть цепь.
- `slidingWindowSize` — размер скользящего окна вызовов (по умолчанию `100`).
- `failureRateThreshold` — размыкает цепь, когда *доля* ошибок (0–100) в скользящем окне превышает это значение, вместо использования абсолютного количества.
- `requestTimeout` — необязательный тайм-аут для отдельного вызова (в мс), применяемый внутри `execute()` (его таймер дедлайна очищается немедленно при разрешении или отклонении промиса).

## Состояние на уровне экземпляра {#per-instance-state}

У каждого экземпляра `CircuitBreaker` собственное состояние. Используйте по одному экземпляру для каждой зависимости, которую хотите защитить:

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

Сбой в `chargeStripe` размыкает *только* цепь Stripe; PayPal остаётся доступным.

## Наблюдаемость {#observability}

`CircuitBreaker` расширяет `EventEmitter`. Он генерирует события `stateChange`, `success`, `failure`, `rejected` и `reset` — отдельных событий `open` / `close` / `halfOpen` нет. Отслеживайте `stateChange` и ветвите логику по новому состоянию:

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

Для императивного управления доступом и ручного переопределения оператором предохранитель также предоставляет методы `isOpen()`, `recordSuccess()`, `recordFailure()`, `forceOpen()`, `forceClosed()` и `reset()`.

## Композиция с повторными попытками {#composing-with-retry}

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Предохранитель снаружи, повторные попытки внутри. Когда цепь разомкнута, повторные попытки не выполняются — предохранитель отклоняет вызов ещё до обращения к `retry()`.

## Антипаттерны {#anti-patterns}

- **Слишком низкий порог.** Предохранитель, который размыкается при первой же ошибке, будет постоянно переключаться. Сочетайте `failureThreshold` с `volumeThreshold` (или с подсчётом в окне).
- **Слишком короткий `resetTimeout`.** Зависимость ещё не восстановилась, пробный вызов падает, и цепь снова размыкается. Реальное восстановление занимает от секунд до минут.
- **Один предохранитель для несвязанных зависимостей.** Сбой в одном сервисе размыкает цепь для другого. Используйте по одному предохранителю на каждую зависимость.
- **Отсутствие резервного сценария (fallback).** У каждого предохранителя должен быть план «что делать, когда цепь разомкнута». Кэшированное значение? Значение по умолчанию? Ошибка пользователю? Определите это явно.
