---
sidebar_position: 7
id: "uk/titan/di/middleware"
slug: "/uk/docs/titan/di/middleware"
title: "Проміжне ПЗ DI"
description: "Обгортання самого процесу розв’язання в контейнері — повторні спроби, кешування, обмеження частоти, запобіжник, логування, валідація, транзакції."
locale: "uk"
canonicalId: "titan/di/middleware"
canonicalSha256: "2c2b58316a4fa4aa"
---

# Проміжне ПЗ DI {#di-middleware}

Проміжне ПЗ DI обгортає **розв’язання в контейнері**. Воно виконується під час конструювання, а не під час виклику. Використовуйте його, щоб додавати наскрізну поведінку до способу створення провайдерів, а не до виклику їхніх методів.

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

> **Проміжне ПЗ DI ≠ проміжне ПЗ Netron.** На цій сторінці розглянуто обгортання
> розв’язання провайдерів. Щодо обгортання диспетчеризації RPC для кожного виклику
> дивіться [Проміжне ПЗ Netron](../netron/middleware.md).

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

- `token` — токен, що розв’язується.
- `scope` — поточна область видимості (scope) розв’язання.
- `parent` — розв’язання, яке спричинило поточне (відстеження глибини та циклів).

`next()` розв’язує провайдер; викличте його рівно один раз і поверніть значення.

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

| Проміжне ПЗ                | Призначення                                               |
| -------------------------- | --------------------------------------------------------- |
| `RetryMiddleware`          | Повторити спробу конструювання, якщо воно викидає виняток |
| `LoggingMiddleware`        | Логувати кожне розв’язання із заміром часу (використовує `createNullLogger()` — не виводить нічого, доки не буде замінено власним проміжним ПЗ для логування) |
| `CachingMiddleware`        | Кешувати розв’язані екземпляри за іменем токена, коли до `(container as any).__middlewareCache` приєднано `Map` (інакше нічого не робить) |
| `RateLimitMiddleware`      | Відхиляти розв’язання, що перевищують поріг (**асинхронне** — потребує `resolveAsync()`) |
| `ValidationMiddleware`     | Валідувати розв’язаний екземпляр за схемою                |
| `TransactionMiddleware`    | Обгортати розв’язання в транзакцію (контексти з підтримкою БД) |
| `CircuitBreakerMiddleware` | Розмикати ланцюг після послідовних помилок розв’язання    |

Вони доступні у двох варіантах. `LoggingMiddleware`, `CachingMiddleware`,
`RetryMiddleware`, `ValidationMiddleware` та `TransactionMiddleware`
є **готовими об’єктами проміжного ПЗ** (`export const … = createMiddleware(…)`)
— додавайте їх напряму. `CircuitBreakerMiddleware` і
`RateLimitMiddleware` є **класами**, екземпляри яких створюються через `new`
(наприклад, `new RateLimitMiddleware(100, 60000)`).

## Застосування проміжного ПЗ {#applying-middleware}

Проміжне ПЗ додається по одному за допомогою `container.addMiddleware()`,
який повертає контейнер для ланцюжкових викликів:

```typescript
const container = createContainer();

container.addMiddleware(LoggingMiddleware);
container.addMiddleware(CachingMiddleware);
container.addMiddleware(new CircuitBreakerMiddleware({ threshold: 5 }));
// Note: RateLimitMiddleware is async — once added, resolve tokens with
// `await container.resolveAsync(token)` (sync `container.resolve()` throws
// `Middleware async/sync mismatch`).
container.addMiddleware(new RateLimitMiddleware(100, 60000)); // 100/min
```

> **Синхронне та асинхронне проміжне ПЗ:** Будь-яке проміжне ПЗ, функція `execute` якого
> повертає `Promise` (зокрема `RateLimitMiddleware` та будь-яке власне `async`-проміжне ПЗ),
> може виконуватися лише через `await container.resolveAsync(token)`. Виклик
> синхронного `container.resolve(token)`, коли зареєстровано асинхронне проміжне ПЗ,
> викидає `TitanError('Middleware async/sync mismatch: ...')`. Пишіть
> синхронні функції `execute`, якщо викликачі використовують `container.resolve()`.

Порядок виконання визначається полем `priority` кожного проміжного ПЗ
(вищий пріоритет виконується першим); контейнер виконує сортування під час вставки.
Упорядкування за позицією в масиві немає — задавайте `priority` явно, коли порядок
має значення.

## Власне проміжне ПЗ через `createMiddleware` {#custom-middleware-via-createmiddleware}

```typescript
import { createMiddleware, getTokenName } from '@omnitron-dev/titan/nexus';

// Async middleware — invoke resolutions via `await container.resolveAsync(...)`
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

`composeMiddleware(...middlewares)` приймає проміжне ПЗ як решту аргументів
і створює єдине проміжне ПЗ, яке об’єднує їх у ланцюжок. Це корисно для групування
пов’язаного проміжного ПЗ в один блок, щоб додати композицію одним
викликом `addMiddleware()`.

`MiddlewarePipeline` — це клас, який керує виконанням;
контейнер створює його всередині, але ви можете створити екземпляр
самостійно, якщо вам потрібно протестувати проміжне ПЗ ізольовано.

## Умовне виконання {#conditional-execution}

Проміжне ПЗ може відмовитися від виконання для конкретного розв’язання через `condition`:

```typescript
const ExpensiveMiddleware: Middleware = {
  name: 'expensive',
  condition: (ctx) => ctx.token === MY_TOKEN,
  execute: async (ctx, next) => { /* … */ return next(); },
};
```

Коли `condition(ctx)` повертає false, проміжне ПЗ пропускається для цього
розв’язання, і `next()` виконується напряму.

## Проміжне ПЗ для окремих токенів {#per-token-middleware}

Nexus не має ані вбудованого фільтра `tokens` у конструкторах проміжного ПЗ, ані
поля `middleware:` у визначеннях провайдерів. Обмежуйте проміжне ПЗ конкретними
токенами за допомогою `condition: (ctx) => ctx.token === MY_TOKEN` (або
`condition: (ctx) => TARGET_TOKENS.has(ctx.token)`), як показано вище.

## Коли варто писати проміжне ПЗ DI {#when-to-write-di-middleware}

Власне проміжне ПЗ DI потрібне *рідко*. Вбудовані варіанти покривають більшість випадків.
Пишіть власне, коли вам потрібно:

- **Специфічна для проєкту телеметрія** — надсилати дані до бекенду метрик,
  про який не знають вбудовані рішення.
- **Наскрізна валідація** — перевіряти, що кожен розв’язаний
  провайдер відповідає схемі.
- **Інструментування трасування** — прикріплювати спан до кожного розв’язання.
- **Проміжне ПЗ лише для тестів** — фіксувати граф розв’язання для
  перевірки в тестах.

Більшості коду застосунку проміжне ПЗ DI взагалі не потрібне.

## Антипатерни {#anti-patterns}

- **Розміщення бізнес-логіки в проміжному ПЗ DI.** Воно виконується під час
  конструювання, а не при кожному виклику. Задачі, пов’язані з викликом методів,
  належать проміжному ПЗ Netron.
- **Побічні ефекти в проміжному ПЗ.** Проміжне ПЗ має спостерігати та
  декорувати, а не мутувати застосунок. Проміжне ПЗ, яке
  реєструє додаткові провайдери, є поганою ознакою.
- **Асинхронна робота, яка має бути в `onStart`.** Важка ініціалізація належить
  хукам життєвого циклу, де фреймворк може впорядкувати її виконання.
