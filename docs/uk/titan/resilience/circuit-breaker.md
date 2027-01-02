---
sidebar_position: 3
id: "uk/titan/resilience/circuit-breaker"
slug: "/uk/docs/titan/resilience/circuit-breaker"
title: "Автоматичний вимикач"
description: "Припиніть викликати несправну залежність. Дайте їй час на відновлення. Відновлюйте роботу поступово."
locale: "uk"
canonicalId: "titan/resilience/circuit-breaker"
canonicalSha256: "10a197e230f2a300"
---

# Автоматичний вимикач {#circuit-breaker}

`CircuitBreaker` — це клас із `@omnitron-dev/titan/utils`. Декоратора
`@CircuitBreaker` немає — створіть екземпляр класу та обгорніть
роботу, яку потрібно захистити, викликом `.execute()`.

## Стани {#states}

```typescript
enum CircuitState {
  Closed   = 'closed',
  Open     = 'open',
  HalfOpen = 'half-open',
}
```

| Стан         | Поведінка                                                                     |
| ------------ | ----------------------------------------------------------------------------- |
| **Closed**   | Виклики проходять. Збої підраховуються для досягнення порогу.                 |
| **Open**     | Виклики негайно завершуються помилкою. Звернення до бекенду не відбувається.  |
| **HalfOpen** | Проходить один пробний виклик. Успіх → Closed. Збій → Open.                   |

Переходи:

```mermaid
stateDiagram-v2
  [*] --> Closed
  Closed --> Open: volumeThreshold met & failures >= threshold
  Open --> HalfOpen: resetTimeout elapsed
  HalfOpen --> Closed: probe success
  HalfOpen --> Open: probe failure
```

## Базове використання {#basic-usage}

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

Повна структура `CircuitBreakerConfig` міститься у файлі
`utils/resilience.ts`. Основні параметри (канонічний перелік дивіться
у вихідному коді):

- `name` — необов'язковий ідентифікатор, що додається до повідомлень про помилки.
- `failureThreshold` — кількість послідовних збоїв перед розмиканням (типово `5`;
  будь-який один успішний виклик скидає `failureCount` до `0`).
- `resetTimeout` — час у мс у стані `Open` перед переходом до `HalfOpen`
  (типово `30000`).
- `successThreshold` — кількість успішних пробних викликів у стані `HalfOpen`
  перед поверненням до `Closed` (типово `1`). У стані `HalfOpen` одночасно
  виконується лише один пробний виклик; паралельні виклики негайно
  завершуються помилкою (`'... is testing recovery'`).
- `volumeThreshold` — мінімальна загальна кількість викликів у ковзному вікні
  (типово `10`), що перевіряється перед оцінкою кількості збоїв — якщо не змінювати
  це значення, знадобиться щонайменше 10 викликів, перш ніж 5 збоїв зможуть
  розімкнути ланцюг.
- `slidingWindowSize` — розмір ковзного вікна викликів (типово `100`).
- `failureRateThreshold` — розмикання відбувається, коли *частка* збоїв (0–100)
  у ковзному вікні перевищує це значення, замість абсолютної кількості.
- `requestTimeout` — необов'язковий таймаут для кожного виклику (у мс), що
  застосовується всередині `execute()` (його таймер дедлайну очищається
  негайно після виконання або відхилення).

## Стан на рівні екземпляра {#per-instance-state}

Кожен екземпляр `CircuitBreaker` має власний стан. Використовуйте окремий
екземпляр для кожної залежності, яку хочете захистити:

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

Збій у `chargeStripe` розмикає *лише* ланцюг Stripe;
PayPal залишається доступним.

## Спостережуваність {#observability}

`CircuitBreaker` успадковує `EventEmitter`. Він генерує події
`stateChange`, `success`, `failure`, `rejected` і `reset` — окремих
подій `open` / `close` / `halfOpen` немає. Відстежуйте
`stateChange` та розгалужуйте логіку за новим станом:

```typescript
breaker.on('stateChange', ({ previousState, newState }) => {
  if (newState === CircuitState.Open)     metrics.recordTyped('counter', 'breaker_open_total', { app: 'my-api' }, 1);
  if (newState === CircuitState.Closed)   metrics.recordTyped('counter', 'breaker_close_total', { app: 'my-api' }, 1);
  if (newState === CircuitState.HalfOpen) log.info('probing recovery');
});

breaker.on('rejected', () => metrics.recordTyped('counter', 'breaker_rejected_total', { app: 'my-api' }, 1));
```

## Читання стану {#reading-state}

```typescript
breaker.getState()             // CircuitState (state is private — use the getter)
breaker.getMetrics()           // CircuitBreakerMetrics — total calls, failures, etc.
```

Для імперативного керування доступом і ручного перевизначення оператором вимикач
також надає методи `isOpen()`, `recordSuccess()`, `recordFailure()`,
`forceOpen()`, `forceClosed()` та `reset()`.

## Компонування з повторними спробами {#composing-with-retry}

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Вимикач зовні, повторні спроби всередині. Коли ланцюг розімкнений, повторні
спроби не виконуються — вимикач відхиляє виклик ще до того, як буде викликано `retry()`.

## Антипатерни {#anti-patterns}

- **Надто низький поріг.** Вимикач, який спрацьовує після першого ж збою,
  постійно перемикається туди-сюди. Поєднуйте `failureThreshold` із `volumeThreshold`
  (або лічильниками за вікном).
- **Надто короткий `resetTimeout`.** Залежність ще не відновилася; пробний
  виклик завершується збоєм; ланцюг знову розмикається. Реальне відновлення
  триває від секунд до хвилин.
- **Один вимикач для непов'язаних залежностей.** Збій в одному сервісі
  розмикає ланцюг для іншого. Використовуйте по одному вимикачу на кожну
  залежність.
- **Відсутність резервного сценарію.** Кожен вимикач повинен мати план дій
  на випадок, «що робити, коли ланцюг розімкнений». Кешоване значення?
  Типове значення? Помилка користувачеві? Визначте це явно.
