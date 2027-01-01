---
sidebar_position: 7
id: "uk/titan/di/middleware"
slug: "/uk/docs/titan/di/middleware"
title: "Проміжне ПЗ DI"
description: "Обгортання самого розв'язання в контейнері — повторні спроби, кешування, обмеження частоти запитів, запобіжник, логування, валідація, транзакції."
locale: "uk"
canonicalId: "titan/di/middleware"
canonicalSha256: "8e3aeea84facba20"
---

# Проміжне ПЗ DI {#di-middleware}

Проміжне ПЗ DI обгортає **розв'язання в контейнері**. Воно виконується під час
конструювання, а не під час виклику. Використовуйте його, щоб додати наскрізну
поведінку до способу створення провайдерів, а не до способу виклику їхніх методів.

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

> **Проміжне ПЗ DI ≠ проміжне ПЗ Netron.** На цій сторінці розглядається
> обгортання розв'язання провайдерів. Щодо обгортання диспетчеризації RPC
> на кожен виклик див. [Проміжне ПЗ Netron](../netron/middleware.md).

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

- `token` — токен, що розв'язується.
- `scope` — поточна область видимості розв'язання.
- `parent` — розв'язання, яке ініціювало поточне (відстеження глибини та
  циклів).

`next()` розв'язує провайдер; викличте його рівно один раз і поверніть
значення.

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
| `RetryMiddleware`          | Повторна спроба конструювання у разі винятку              |
| `LoggingMiddleware`        | Логування кожного розв'язання із заміром часу (використовує `createNullLogger()` — нічого не виводить, доки не замінено власним проміжним ПЗ для логування) |
| `CachingMiddleware`        | Кешування розв'язаних екземплярів за іменем токена, коли до `(container as any).__middlewareCache` приєднано `Map` (інакше нічого не робить) |
| `RateLimitMiddleware`      | Відхилення розв'язань, що перевищують поріг (**асинхронне** — вимагає `resolveAsync()`) |
| `ValidationMiddleware`     | Валідація розв'язаного екземпляра за схемою               |
| `TransactionMiddleware`    | Обгортання розв'язання в транзакцію (контексти з підтримкою БД) |
| `CircuitBreakerMiddleware` | Розмикання ланцюга після послідовних збоїв розв'язання    |

Вони бувають двох видів. `LoggingMiddleware`, `CachingMiddleware`,
`RetryMiddleware`, `ValidationMiddleware` і `TransactionMiddleware`
— це **готові об'єкти проміжного ПЗ** (`export const … = createMiddleware(…)`)
— додавайте їх безпосередньо. `CircuitBreakerMiddleware` і
`RateLimitMiddleware` — це **класи**, екземпляри яких створюються через `new`
(наприклад, `new RateLimitMiddleware(100, 60000)`).

## Застосування проміжного ПЗ {#applying-middleware}

Проміжне ПЗ додається по одному через `container.addMiddleware()`,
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
> повертає `Promise` (включно з `RateLimitMiddleware` та будь-яким власним `async`
> проміжним ПЗ), може виконуватися лише через `await container.resolveAsync(token)`. Виклик
> синхронного `container.resolve(token)`, коли зареєстровано асинхронне проміжне ПЗ,
> викидає `TitanError('Middleware async/sync mismatch: ...')`. Пишіть
> синхронні функції `execute`, якщо в місцях виклику використовується `container.resolve()`.

Порядок виконання визначається полем `priority` кожного проміжного ПЗ
(вищий пріоритет виконується першим); контейнер сортує під час додавання.
Упорядкування за позицією в масиві відсутнє — вказуйте `priority` явно, коли
порядок має значення.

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

## Компонування проміжного ПЗ {#composing-middleware}

`composeMiddleware(...middlewares)` приймає проміжне ПЗ як rest-аргументи
та створює єдине проміжне ПЗ, яке об'єднує їх у ланцюжок. Це корисно для
групування пов'язаного проміжного ПЗ в один блок із подальшим додаванням
композиту одним викликом `addMiddleware()`. Зверніть увагу, що `composeMiddleware`
завжди повертає **`async`**-проміжне ПЗ — після додавання до контейнера токени
потрібно розв'язувати через `await container.resolveAsync(token)` (синхронний
`container.resolve()` викидає `Middleware async/sync mismatch`).

`MiddlewarePipeline` — це клас, який керує виконанням; контейнер
створює його всередині себе, але ви можете створити екземпляр
самостійно, якщо потрібно протестувати проміжне ПЗ ізольовано.

## Умовне виконання {#conditional-execution}

Проміжне ПЗ може пропускати окремі розв'язання за допомогою `condition`:

```typescript
const ExpensiveMiddleware: Middleware = {
  name: 'expensive',
  condition: (ctx) => ctx.token === MY_TOKEN,
  execute: async (ctx, next) => { /* … */ return next(); },
};
```

Коли `condition(ctx)` повертає false, проміжне ПЗ для цього розв'язання
пропускається і `next()` виконується напряму.

## Проміжне ПЗ для окремих токенів {#per-token-middleware}

Nexus не має ні вбудованого фільтра `tokens` у конструкторах проміжного ПЗ, ні
поля `middleware:` у визначеннях провайдерів. Обмежуйте дію проміжного ПЗ
конкретними токенами за допомогою `condition: (ctx) => ctx.token === MY_TOKEN` (або
`condition: (ctx) => TARGET_TOKENS.has(ctx.token)`), як показано вище.

## Коли варто писати власне проміжне ПЗ DI {#when-to-write-di-middleware}

Власне проміжне ПЗ DI — *рідкісна* потреба. Вбудовані засоби покривають більшість сценаріїв.
Пишіть власне, коли вам потрібні:

- **Специфічна для проєкту телеметрія** — надсилання даних у бекенд метрик,
  про який не знають вбудовані засоби.
- **Наскрізна валідація** — перевірка того, що кожен розв'язаний
  провайдер відповідає схемі.
- **Інструментування трасування** — прикріплення спану до кожного розв'язання.
- **Проміжне ПЗ лише для тестів** — захоплення графа розв'язань для
  перевірки в тестах.

Більшості коду застосунків проміжне ПЗ DI не потрібне взагалі.

## Антипатерни {#anti-patterns}

- **Розміщення бізнес-логіки в проміжному ПЗ DI.** Воно виконується під час
  конструювання, а не під час кожного виклику. Задачі рівня виклику методів
  належать до проміжного ПЗ Netron.
- **Побічні ефекти в проміжному ПЗ.** Проміжне ПЗ має спостерігати та
  декорувати, а не змінювати стан застосунку. Проміжне ПЗ, яке
  реєструє додаткові провайдери, є поганою практикою.
- **Асинхронна робота, якій місце в `onStart`.** Важке налаштування належить
  до хуків життєвого циклу, де фреймворк може впорядкувати його виконання.
