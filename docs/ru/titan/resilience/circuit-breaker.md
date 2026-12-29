---
sidebar_position: 3
id: "ru/titan/resilience/circuit-breaker"
slug: "/ru/docs/titan/resilience/circuit-breaker"
title: "Автоматический выключатель"
description: "Прекратите вызовы сбойной зависимости. Дайте ей остыть. Возобновляйте работу постепенно."
locale: "ru"
canonicalId: "titan/resilience/circuit-breaker"
canonicalSha256: "5b1a070f508ceb0b"
---

# Автоматический выключатель {#circuit-breaker}

`CircuitBreaker` — это класс из `@omnitron-dev/titan/utils`. Декоратора `@CircuitBreaker` не существует — создайте экземпляр класса и оберните защищаемую операцию вызовом `.execute()`.

## Состояния {#states}

```typescript
enum CircuitState {
  Closed   = 'closed',
  Open     = 'open',
  HalfOpen = 'half-open',
}
```

| Состояние    | Поведение                                                                  |
| ------------ | -------------------------------------------------------------------------- |
| **Closed**   | Вызовы проходят. Сбои учитываются при подсчёте порога.                     |
| **Open**     | Вызовы завершаются ошибкой немедленно. Обращения к бэкенду не происходит.  |
| **HalfOpen** | Проходит один пробный вызов. Успех → Closed. Сбой → Open.                 |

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

Полная структура `CircuitBreakerConfig` находится в `utils/resilience.ts`. Основные параметры (канонический список смотрите в исходном коде):

- `failureThreshold` — количество сбоев до размыкания (по умолчанию `5`).
- `resetTimeout` — время в мс в состоянии `Open` до перехода в `HalfOpen` (по умолчанию `30000`).
- `successThreshold` — количество успешных пробных вызовов в состоянии `HalfOpen` до возврата в `Closed` (по умолчанию `1`).
- `volumeThreshold` — минимальное количество вызовов, после которого начинает действовать порог сбоев (по умолчанию `10`; предотвращает срабатывание на единичной неудачной выборке).
- `failureRateThreshold` — размыкать при превышении этой *доли* сбоев (0–100) в скользящем окне вместо абсолютного количества.
- `requestTimeout` — необязательный таймаут на вызов (в мс), применяемый внутри `execute()` (его таймер дедлайна очищается сразу при разрешении или отклонении промиса).

## Состояние на уровне экземпляра {#per-instance-state}

Каждый экземпляр `CircuitBreaker` хранит собственное состояние. Используйте по одному экземпляру для каждой зависимости, которую хотите защитить:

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

`CircuitBreaker` наследуется от `EventEmitter`. Генерируются события `stateChange`, `success`, `failure`, `rejected` и `reset` — отдельных событий `open` / `close` / `halfOpen` нет. Отслеживайте `stateChange` и обрабатывайте переходы по новому состоянию:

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

Для императивного управления без `execute()` выключатель также предоставляет методы `isOpen()`, `recordSuccess()` и `recordFailure()`.

## Композиция с повторными попытками {#composing-with-retry}

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Выключатель снаружи, повторные попытки внутри. Когда цепь разомкнута, повторные попытки не выполняются — выключатель отклоняет вызов ещё до запуска `retry()`.

## Антипаттерны {#anti-patterns}

- **Слишком низкий порог.** Выключатель, срабатывающий при первом же сбое, постоянно переключается туда-обратно. Используйте `failureThreshold` в паре с `volumeThreshold` (или с подсчётом по скользящему окну).
- **Слишком короткий `timeout`.** Зависимость ещё не восстановилась; пробный вызов завершается сбоем; цепь снова размыкается. Реальное восстановление занимает от секунд до минут.
- **Один выключатель для несвязанных зависимостей.** Сбой в одном сервисе размыкает цепь для другого. Используйте отдельный выключатель для каждой зависимости.
- **Отсутствие запасного варианта.** Для каждого выключателя должен быть план действий на случай разомкнутой цепи. Кэшированное значение? Значение по умолчанию? Ошибка для пользователя? Определите это явно.
