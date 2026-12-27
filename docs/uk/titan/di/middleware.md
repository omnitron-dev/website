---
sidebar_position: 7
id: "uk/titan/di/middleware"
slug: "/uk/docs/titan/di/middleware"
title: "Проміжне ПЗ DI"
description: "Обгортайте безпосередньо процес розв’язання в контейнері — повторні спроби, кешування, обмеження частоти, запобіжник, логування, валідація, транзакції."
locale: "uk"
canonicalId: "titan/di/middleware"
canonicalSha256: "264a7e3a70fa8598"
---

# Проміжне ПЗ DI {#di-middleware}

Проміжне ПЗ DI обгортає **процес розв’язання в контейнері**. Воно виконується під час конструювання, а не під час виклику. Використовуйте його, щоб додавати наскрізну поведінку до способу конструювання провайдерів, а не до того, як викликаються їхні методи.

```typescript
import {
  type Middleware,
  type MiddlewareFunction,
  type MiddlewareNext,
  type MiddlewareResult,
  createMiddleware,
  composeMiddleware,
  MiddlewarePipeline,
  // Built-ins
  RetryMiddleware,
  LoggingMiddleware,
  CachingMiddleware,
  RateLimitMiddleware,
  ValidationMiddleware,
  TransactionMiddleware,
  CircuitBreakerMiddleware,
} from '@omnitron-dev/titan/nexus';
```

> **Проміжне ПЗ DI ≠ проміжне ПЗ Netron.** На цій сторінці розглядається обгортання
> розв’язання провайдерів. Щодо обгортання диспетчеризації RPC для кожного виклику
> див. [Проміжне ПЗ Netron](../netron/middleware.md).

## Інтерфейс `Middleware` {#the-middleware-interface}

```typescript
interface Middleware<T = unknown> {
  name:     string;
  execute:  (context: MiddlewareContext<T>, next: () => T | Promise<T>) => T | Promise<T>;
  priority?: number;
  condition?: (context: MiddlewareContext<T>) => boolean;
  onError?:   (error: Error, context: MiddlewareContext<T>) => void;
}
```

`context` містить:

- `token` — токен, який розв’язується.
- `scope` — поточна область видимості розв’язання.
- `parent` — розв’язання, яке ініціювало поточне (відстеження глибини та циклів).

`next()` розв’язує провайдер; викличте її рівно один раз і поверніть значення.

## Вбудоване проміжне ПЗ {#built-in-middleware}

```mermaid
flowchart LR
  Resolve[container.resolve]
  Resolve --> M1[Logging]
  M1 --> M2[Retry]
  M2 --> M3[Caching]
  M3 --> M4[CircuitBreaker]
  M4 --> M5[Provider executes]
```

| Проміжне ПЗ                | Призначення                                                          |
| -------------------------- | -------------------------------------------------------------------- |
| `RetryMiddleware`          | Повторити конструювання, якщо воно викидає виняток                   |
| `LoggingMiddleware`        | Логувати кожне розв’язання разом із часом виконання                  |
| `CachingMiddleware`        | Кешувати розв’язані екземпляри за токеном і контекстом               |
| `RateLimitMiddleware`      | Відхиляти розв’язання, що перевищують заданий поріг                  |
| `ValidationMiddleware`     | Валідувати розв’язаний екземпляр за схемою                           |
| `TransactionMiddleware`    | Обгортати розв’язання в транзакцію (для контекстів із підтримкою БД) |
| `CircuitBreakerMiddleware` | Розмикати ланцюг після серії послідовних збоїв розв’язання           |

Вони бувають двох видів. `LoggingMiddleware`, `CachingMiddleware`,
`RetryMiddleware`, `ValidationMiddleware` і `TransactionMiddleware` —
це **готові об’єкти проміжного ПЗ** (`export const … = createMiddleware(…)`)
— додавайте їх безпосередньо. `CircuitBreakerMiddleware` і
`RateLimitMiddleware` — це **класи**, екземпляри яких створюються через `new`
(наприклад, `new RateLimitMiddleware(100, 60000)`).

## Застосування проміжного ПЗ {#applying-middleware}

Проміжне ПЗ додається по одному за допомогою `container.addMiddleware()`,
який повертає контейнер для ланцюжкових викликів:

```typescript
const container = createContainer();

container.addMiddleware(LoggingMiddleware);
container.addMiddleware(CachingMiddleware);
container.addMiddleware(new CircuitBreakerMiddleware({ threshold: 5 }));
container.addMiddleware(new RateLimitMiddleware(100, 60000)); // 100/min
```

Порядок виконання визначається полем `priority` кожного проміжного ПЗ
(вищий пріоритет виконується першим); контейнер виконує сортування під час вставки.
Впорядкування за позицією в масиві немає — задавайте `priority` явно, коли порядок має значення.

## Власне проміжне ПЗ через `createMiddleware` {#custom-middleware-via-createmiddleware}

```typescript
import { createMiddleware, getTokenName } from '@omnitron-dev/titan/nexus';

const InstrumentationMiddleware = createMiddleware({
  name:    'instrumentation',
  execute: async (ctx, next) => {
    const t0 = performance.now();
    try {
      const instance = await next();
      // `ctx.token` is a ServiceIdentifier: a class, a string, a symbol or a
      // Token. Only two of those have `.name`, so use the exported helper.
      metrics.histogram('di.resolve.ms', { token: getTokenName(ctx.token) })
        .observe(performance.now() - t0);
      return instance;
    } catch (e) {
      metrics.counter('di.resolve.errors', { token: getTokenName(ctx.token) }).inc();
      throw e;
    }
  },
});

container.addMiddleware(InstrumentationMiddleware);
```

## Композиція проміжного ПЗ {#composing-middleware}

`composeMiddleware(...middlewares)` приймає проміжне ПЗ як rest-аргументи
та створює єдине проміжне ПЗ, яке об’єднує їх у ланцюжок. Це корисно для групування
пов’язаного проміжного ПЗ в один модуль із подальшим додаванням композиту одним
викликом `addMiddleware()`.

`MiddlewarePipeline` — це клас, який керує виконанням; контейнер створює його
всередині, але ви можете створити власний екземпляр, якщо потрібно протестувати
проміжне ПЗ ізольовано.

## Умовне виконання {#conditional-execution}

Проміжне ПЗ може пропускати окремі розв’язання за допомогою `condition`:

```typescript
const ExpensiveMiddleware: Middleware = {
  name: 'expensive',
  condition: (ctx) => ctx.token === MY_TOKEN,
  execute: async (ctx, next) => { /* … */ return next(); },
};
```

Коли `condition(ctx)` повертає false, проміжне ПЗ для цього
розв’язання пропускається, і `next()` виконується напряму.

## Проміжне ПЗ для окремих токенів {#per-token-middleware}

Деякі набори проміжного ПЗ підтримують застосування до окремих токенів. Перевірте
в конкретному вбудованому проміжному ПЗ, чи приймає воно фільтр `tokens`, а у визначенні
провайдера — наявність поля `middleware:`. Точний інтерфейс різниться та описаний у
початковому коді кожного проміжного ПЗ.

## Коли варто писати проміжне ПЗ DI {#when-to-write-di-middleware}

Власне проміжне ПЗ DI потрібне *рідко*. Вбудовані рішення покривають більшість сценаріїв.
Пишіть власне, коли вам потрібно:

- **Телеметрія, специфічна для проєкту** — надсилання даних до бекенду метрик, про який
  не знають вбудовані модулі.
- **Наскрізна валідація** — перевірка, що кожен розв’язаний провайдер відповідає схемі.
- **Інструментування трасування** — прикріплення спану до кожного розв’язання.
- **Проміжне ПЗ лише для тестів** — захоплення графа розв’язання для перевірок у тестах.

Переважній більшості коду застосунку проміжне ПЗ DI взагалі не потрібне.

## Антипатерни {#anti-patterns}

- **Розміщення бізнес-логіки в проміжному ПЗ DI.** Воно виконується під час
  конструювання, а не під час кожного виклику. Задачі рівня виклику методів належать
  проміжному ПЗ Netron.
- **Побічні ефекти в проміжному ПЗ.** Проміжне ПЗ має спостерігати й декорувати,
  а не змінювати стан застосунку. Проміжне ПЗ, яке реєструє додаткові провайдери, —
  це погана ознака.
- **Асинхронна робота, яка має бути в `onStart`.** Складна ініціалізація належить
  хукам життєвого циклу, де фреймворк може впорядкувати її виконання.
