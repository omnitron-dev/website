---
sidebar_position: 3
id: "uk/titan/resilience/circuit-breaker"
slug: "/uk/docs/titan/resilience/circuit-breaker"
title: "Автоматичний вимикач"
description: "Припиніть викликати несправну залежність. Дайте їй час на відновлення. Відновлюйте роботу поступово."
locale: "uk"
canonicalId: "titan/resilience/circuit-breaker"
canonicalSha256: "5b1a070f508ceb0b"
---

# Автоматичний вимикач {#circuit-breaker}

`CircuitBreaker` — це клас із `@omnitron-dev/titan/utils`. Декоратора
`@CircuitBreaker` немає — створіть екземпляр класу та обгорніть
роботу, яку потрібно захистити, за допомогою `.execute()`.

## Стани {#states}

```typescript
enum CircuitState {
  Closed   = 'closed',
  Open     = 'open',
  HalfOpen = 'half-open',
}
```

| Стан         | Поведінка                                                         |
| ------------ | ----------------------------------------------------------------- |
| **Closed**   | Виклики проходять. Збої враховуються для досягнення порогу.       |
| **Open**     | Виклики завершуються помилкою миттєво. Бекенд не отримує запитів. |
| **HalfOpen** | Проходить один пробний виклик. Успіх → Closed. Збій → Open.       |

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

Повна структура `CircuitBreakerConfig` міститься в
`utils/resilience.ts`. Поширені параметри (канонічний перелік дивіться
у вихідному коді):

- `failureThreshold` — кількість збоїв перед відкриттям (за замовчуванням `5`).
- `resetTimeout` — час у мс у стані `Open` перед переходом у `HalfOpen`
  (за замовчуванням `30000`).
- `successThreshold` — кількість успішних пробних викликів у стані
  `HalfOpen` перед поверненням у `Closed` (за замовчуванням `1`).
- `volumeThreshold` — мінімальна кількість викликів, перш ніж поріг
  збоїв почне діяти (за замовчуванням `10`; запобігає спрацьовуванню на
  одиничному невдалому запиті).
- `failureRateThreshold` — відкривати вимикач, коли *частка* збоїв (0–100)
  у ковзному вікні перевищує це значення, замість абсолютної кількості.
- `requestTimeout` — необов’язковий тайм-аут на один виклик (мс), що
  застосовується всередині `execute()` (його таймер дедлайну скидається
  одразу після успішного завершення або відхилення).

## Стан на рівні екземпляра {#per-instance-state}

Кожен екземпляр `CircuitBreaker` має власний стан. Використовуйте
окремий екземпляр для кожної залежності, яку хочете захистити:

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

Збій у `chargeStripe` відкриває *лише* вимикач Stripe;
PayPal залишається доступним.

## Спостережуваність {#observability}

`CircuitBreaker` успадковує `EventEmitter`. Він генерує події
`stateChange`, `success`, `failure`, `rejected` і `reset` — окремих
подій `open` / `close` / `halfOpen` немає. Відстежуйте
`stateChange` і розгалужуйте логіку за новим станом:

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

Для імперативного контролю без `execute()` вимикач також надає
методи `isOpen()`, `recordSuccess()` і `recordFailure()`.

## Композиція з повторними спробами {#composing-with-retry}

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Вимикач зовні, повторні спроби всередині. Коли вимикач відкритий,
повторні спроби не виконуються — вимикач відхиляє виклик ще до того,
як викликається `retry()`.

## Антипатерни {#anti-patterns}

- **Надто низький поріг.** Вимикач, який відкривається після першого
  збою, постійно перемикатиметься туди-сюди. Поєднуйте `failureThreshold`
  із `volumeThreshold` (або підрахунком у межах вікна).
- **Надто короткий `timeout`.** Залежність ще не відновилася; пробний
  виклик завершується збоєм; вимикач знову відкривається. Справжнє
  відновлення триває від секунд до хвилин.
- **Один вимикач для непов’язаних залежностей.** Збій в одному
  сервісі відкриває вимикач для іншого. Використовуйте по одному
  вимикачу на залежність.
- **Відсутність запасного сценарію.** Для кожного вимикача має бути
  план «що робити, коли вимикач відкритий». Кешоване значення? Значення
  за замовчуванням? Помилка для користувача? Визначте це явно.
