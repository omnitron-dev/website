---
sidebar_position: 3
id: "uk/titan/resilience/circuit-breaker"
slug: "/uk/docs/titan/resilience/circuit-breaker"
title: "Автоматичний вимикач"
description: "Припиніть викликати несправну залежність. Дайте їй охолонути. Відновлюйте навантаження поступово."
locale: "uk"
canonicalId: "titan/resilience/circuit-breaker"
canonicalSha256: "eb843eba3538cef6"
---

# Автоматичний вимикач {#circuit-breaker}

`CircuitBreaker` — це клас із `@omnitron-dev/titan/utils`. Декоратора `@CircuitBreaker` не існує — створіть екземпляр класу та обгорніть роботу, яку потрібно захистити, у виклик `.execute()`.

## Стани {#states}

```typescript
enum CircuitState {
  Closed   = 'closed',
  Open     = 'open',
  HalfOpen = 'half-open',
}
```

| Стан         | Поведінка                                                                 |
| ------------ | ------------------------------------------------------------------------- |
| **Closed**   | Виклики проходять без перешкод. Помилки враховуються для досягнення порогу. |
| **Open**     | Виклики негайно завершуються з помилкою. Бекенд не отримує запитів.       |
| **HalfOpen** | Пропускається один пробний виклик. Успіх → Closed. Помилка → Open.        |

Переходи:

```mermaid
stateDiagram-v2
  [*] --> Closed
  Closed --> Open: N consecutive failures
  Open --> HalfOpen: timeout elapsed
  HalfOpen --> Closed: probe success
  HalfOpen --> Open: probe failure
```

## Базове використання {#basic-usage}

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

Повна структура `CircuitBreakerConfig` міститься у файлі `utils/resilience.ts`. Основні параметри (повний канонічний перелік дивіться у вихідному коді):

- `failureThreshold` — кількість помилок перед розмиканням (за замовчуванням `5`).
- `resetTimeout` — час у мс у стані `Open` перед переходом у `HalfOpen` (за замовчуванням `30000`).
- `successThreshold` — кількість успішних пробних викликів у стані `HalfOpen` перед поверненням до `Closed` (за замовчуванням `1`).
- `volumeThreshold` — мінімальна кількість викликів, перш ніж почне діяти поріг помилок (за замовчуванням `10`; запобігає спрацьовуванню через один невдалий виклик).
- `failureRateThreshold` — розмикати ланцюг, коли *частка* помилок (0–100) у ковзному вікні перевищує це значення, замість абсолютної кількості.
- `requestTimeout` — необов'язковий таймаут на один виклик (мс), що застосовується всередині `execute()`.

## Окремий стан для кожного екземпляра {#per-instance-state}

Кожен екземпляр `CircuitBreaker` має власний стан. Використовуйте по одному екземпляру на кожну залежність, яку хочете захистити:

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

Помилка в `chargeStripe` розмикає *лише* вимикач для Stripe; PayPal залишається доступним.

## Спостережуваність {#observability}

`CircuitBreaker` наслідує `EventEmitter`. Він генерує події `stateChange`, `success`, `failure`, `rejected` та `reset` — окремих подій `open` / `close` / `halfOpen` немає. Відстежуйте `stateChange` і розгалужуйте логіку залежно від нового стану:

```typescript
breaker.on('stateChange', ({ previousState, newState }) => {
  if (newState === CircuitState.Open)     metrics.counter('breaker.open').inc();
  if (newState === CircuitState.Closed)   metrics.counter('breaker.close').inc();
  if (newState === CircuitState.HalfOpen) log.info('probing recovery');
});

breaker.on('rejected', () => metrics.counter('breaker.rejected').inc());
```

## Читання стану {#reading-state}

```typescript
breaker.getState()             // CircuitState (state is private — use the getter)
breaker.getMetrics()           // CircuitBreakerMetrics — total calls, failures, etc.
```

Для імперативної перевірки без `execute()` вимикач також надає методи `isOpen()`, `recordSuccess()` та `recordFailure()`.

## Комбінування з повторними спробами {#composing-with-retry}

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Вимикач ззовні, повторні спроби всередині. Коли вимикач розімкнено, повторні спроби не виконуються — вимикач відхиляє запит ще до виклику `retry()`.

## Антипатерни {#anti-patterns}

- **Занадто низький поріг.** Вимикач, що розмикається на першій помилці, постійно перемикатиметься туди-сюди. Поєднуйте `failureThreshold` із `volumeThreshold` (або підрахунком у вікні).
- **Занадто короткий `timeout`.** Залежність ще не відновилася; пробний виклик завершується помилкою; вимикач знову розмикається. Реальне відновлення триває від секунд до хвилин.
- **Один вимикач для непов'язаних залежностей.** Помилка в одному сервісі розмикає вимикач для іншого. Використовуйте окремий вимикач для кожної залежності.
- **Відсутність резервного сценарію (fallback).** Кожен вимикач повинен мати план «що ми робимо, коли ланцюг розімкнено». Кешоване значення? Значення за замовчуванням? Помилка користувачеві? Визначте це явно.
