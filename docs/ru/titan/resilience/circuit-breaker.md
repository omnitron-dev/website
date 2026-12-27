---
sidebar_position: 3
id: "ru/titan/resilience/circuit-breaker"
slug: "/ru/docs/titan/resilience/circuit-breaker"
title: "Предохранитель (Circuit Breaker)"
description: "Прекратите вызывать сбойную зависимость. Дайте ей остыть. Возобновляйте вызовы постепенно."
locale: "ru"
canonicalId: "titan/resilience/circuit-breaker"
canonicalSha256: "eb843eba3538cef6"
---

# Предохранитель (Circuit Breaker) {#circuit-breaker}

`CircuitBreaker` — это класс из пакета `@omnitron-dev/titan/utils`. Декоратора
`@CircuitBreaker` нет: создайте экземпляр класса и оборачивайте защищаемую
операцию в вызов `.execute()`.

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
| **Closed**   | Вызовы проходят. Ошибки учитываются при подсчёте порога срабатывания.   |
| **Open**     | Вызовы завершаются ошибкой немедленно. Бэкенд не вызывается.            |
| **HalfOpen** | Пропускается один пробный вызов. Успех → Closed. Ошибка → Open.         |

Переходы:

```mermaid
stateDiagram-v2
  [*] --> Closed
  Closed --> Open: N consecutive failures
  Open --> HalfOpen: timeout elapsed
  HalfOpen --> Closed: probe success
  HalfOpen --> Open: probe failure
```

## Базовое использование {#basic-usage}

```typescript
import { CircuitBreaker, CircuitState } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({
  failureThreshold: 5,             // 5 failures opens the circuit
  resetTimeout:     60_000,        // ms in Open before allowing a probe
  // …additional knobs in CircuitBreakerConfig
});

// Use it to wrap calls.
try {
  const result = await breaker.execute(() => callStripe(req));
} catch (e) {
  // If the circuit is open, .execute throws immediately.
}
```

Полная структура `CircuitBreakerConfig` описана в файле
`utils/resilience.ts`. Основные параметры (канонический список смотрите в
исходном коде):

- `failureThreshold` — количество ошибок до размыкания цепи (по умолчанию `5`).
- `resetTimeout` — время в миллисекундах в состоянии `Open` перед переходом в `HalfOpen`
  (по умолчанию `30000`).
- `successThreshold` — количество успешных пробных вызовов в состоянии `HalfOpen`
  перед возвратом в `Closed` (по умолчанию `1`).
- `volumeThreshold` — минимальное число вызовов, после которого начинает действовать
  порог ошибок (по умолчанию `10`; предотвращает срабатывание на единичной
  неудачной выборке).
- `failureRateThreshold` — размыкание при превышении *процента* ошибок (0–100)
  в скользящем окне вместо абсолютного количества.
- `requestTimeout` — необязательный таймаут на один вызов (в мс), применяемый
  внутри `execute()`.

## Состояние на уровне экземпляра {#per-instance-state}

Каждый экземпляр `CircuitBreaker` хранит собственное состояние. Используйте
отдельный экземпляр для каждой зависимости, которую хотите защитить:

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

Сбой в `chargeStripe` разомкнёт цепь *только* для Stripe — PayPal
останется доступным.

## Наблюдаемость {#observability}

`CircuitBreaker` наследует `EventEmitter`. Он генерирует события
`stateChange`, `success`, `failure`, `rejected` и `reset` — отдельных
событий `open` / `close` / `halfOpen` нет. Подпишитесь на `stateChange`
и обрабатывайте новое состояние:

```typescript
breaker.on('stateChange', ({ previousState, newState }) => {
  if (newState === CircuitState.Open)     metrics.counter('breaker.open').inc();
  if (newState === CircuitState.Closed)   metrics.counter('breaker.close').inc();
  if (newState === CircuitState.HalfOpen) log.info('probing recovery');
});

breaker.on('rejected', () => metrics.counter('breaker.rejected').inc());
```

## Чтение состояния {#reading-state}

```typescript
breaker.getState()             // CircuitState (state is private — use the getter)
breaker.getMetrics()           // CircuitBreakerMetrics — total calls, failures, etc.
```

Для императивного управления без `execute()` предохранитель также
предоставляет методы `isOpen()`, `recordSuccess()` и `recordFailure()`.

## Композиция с повторными попытками {#composing-with-retry}

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Предохранитель снаружи, повторные попытки внутри. Когда цепь разомкнута,
повторные попытки не выполняются — предохранитель отклоняет вызов до того,
как будет вызвана функция `retry()`.

## Антипаттерны {#anti-patterns}

- **Слишком низкий порог.** Предохранитель, который размыкает цепь при первой же
  ошибке, будет постоянно переключаться туда-обратно. Используйте `failureThreshold`
  в паре с `volumeThreshold` (или со счётчиками на временном окне).
- **Слишком короткий `timeout`.** Зависимость ещё не успела восстановиться;
  пробный вызов завершается ошибкой; цепь снова размыкается. Реальное
  восстановление занимает от секунд до минут.
- **Один предохранитель для несвязанных зависимостей.** Сбой в одном сервисе
  разомкнёт цепь для другого. Используйте по одному предохранителю на
  каждую зависимость.
- **Отсутствие запасного варианта (fallback).** У каждого предохранителя должен
  быть план действий на случай, когда цепь разомкнута. Кэшированное значение?
  Значение по умолчанию? Ошибка пользователю? Примите это решение явно.
