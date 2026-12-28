---
sidebar_position: 7
id: "ru/titan/di/middleware"
slug: "/ru/docs/titan/di/middleware"
title: "Middleware для DI"
description: "Оборачивайте само разрешение зависимостей в контейнере — повторные попытки, кэширование, ограничение частоты запросов, circuit breaker, логирование, валидация и транзакции."
locale: "ru"
canonicalId: "titan/di/middleware"
canonicalSha256: "2c2b58316a4fa4aa"
---

# Middleware для DI {#di-middleware}

DI-middleware оборачивает **разрешение зависимостей в контейнере**. Оно выполняется на этапе создания экземпляра, а не при вызове его методов. Используйте его, чтобы добавлять сквозную логику к процессу создания провайдеров, а не к вызовам их методов.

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

> **DI-middleware ≠ Netron-middleware.** На этой странице описано оборачивание процесса разрешения провайдеров. О том, как оборачивать каждый вызов при диспетчеризации RPC, читайте в разделе [Middleware в Netron](../netron/middleware.md).

## Интерфейс `Middleware` {#the-middleware-interface}

```typescript
interface Middleware<T = unknown> {
  name:     string;
  execute:  (context: MiddlewareContext<T>, next: () => T | Promise<T>) => T | Promise<T>;
  priority?: number;
  condition?: (context: MiddlewareContext<T>) => boolean;
  onError?:   (error: Error, context: MiddlewareContext<T>) => void;
}
```

`context` содержит:

- `token` — разрешаемый токен.
- `scope` — текущая область видимости разрешения.
- `parent` — разрешение, которое инициировало текущее (для отслеживания глубины и циклов).

`next()` разрешает провайдер; вызывайте эту функцию ровно один раз и возвращайте полученное значение.

## Встроенные middleware {#built-in-middleware}

```mermaid
flowchart LR
  Resolve[container.resolve]
  Resolve --> M1[Logging]
  M1 --> M2[Retry]
  M2 --> M3[Caching]
  M3 --> M4[CircuitBreaker]
  M4 --> M5[Provider executes]
```

| Middleware                 | Назначение                                                |
| -------------------------- | --------------------------------------------------------- |
| `RetryMiddleware`          | Повторно выполняет создание экземпляра при выбросе исключения |
| `LoggingMiddleware`        | Логирует каждое разрешение с замером времени (использует `createNullLogger()` — не выводит ничего, пока не заменено пользовательским middleware для логирования) |
| `CachingMiddleware`        | Кэширует разрешённые экземпляры по имени токена, если к `(container as any).__middlewareCache` прикреплён `Map` (в противном случае ничего не делает) |
| `RateLimitMiddleware`      | Отклоняет разрешения, превышающие пороговое значение (**асинхронное** — требует `resolveAsync()`) |
| `ValidationMiddleware`     | Проверяет разрешённый экземпляр на соответствие схеме     |
| `TransactionMiddleware`    | Оборачивает разрешение в транзакцию (для контекстов с поддержкой БД) |
| `CircuitBreakerMiddleware` | Размыкает цепь (circuit breaker) после серии последовательных сбоев разрешения |

Они представлены в двух вариантах. `LoggingMiddleware`, `CachingMiddleware`, `RetryMiddleware`, `ValidationMiddleware` и `TransactionMiddleware` — это **готовые объекты middleware** (`export const … = createMiddleware(…)`), которые можно добавлять напрямую. `CircuitBreakerMiddleware` и `RateLimitMiddleware` — это **классы**, экземпляры которых создаются через `new` (например, `new RateLimitMiddleware(100, 60000)`).

## Применение middleware {#applying-middleware}

Middleware добавляются по одному с помощью `container.addMiddleware()`, который возвращает сам контейнер для построения цепочки вызовов:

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

> **Синхронные и асинхронные middleware:** любое middleware, чья функция `execute` возвращает `Promise` (включая `RateLimitMiddleware` и любые пользовательские `async`-middleware), может выполняться только через `await container.resolveAsync(token)`. Вызов синхронного `container.resolve(token)` при зарегистрированном асинхронном middleware приведёт к исключению `TitanError('Middleware async/sync mismatch: ...')`. Пишите синхронные функции `execute`, если вызывающий код использует `container.resolve()`.

Порядок выполнения определяется полем `priority` каждого middleware (более высокий приоритет выполняется раньше); контейнер сортирует их при добавлении. Порядок по позиции в массиве не используется — задавайте `priority` явно, когда последовательность имеет значение.

## Пользовательские middleware через `createMiddleware` {#custom-middleware-via-createmiddleware}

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

## Композиция middleware {#composing-middleware}

`composeMiddleware(...middlewares)` принимает middleware в качестве остаточных аргументов и объединяет их в одно составное middleware. Это удобно, чтобы сгруппировать связанные middleware в единый блок и добавить их одним вызовом `addMiddleware()`.

`MiddlewarePipeline` — это класс, который управляет выполнением; контейнер создаёт его внутри себя, но вы можете создать экземпляр самостоятельно, если нужно протестировать middleware в изоляции.

## Условное выполнение {#conditional-execution}

Middleware можно выборочно отключать для отдельных разрешений с помощью `condition`:

```typescript
const ExpensiveMiddleware: Middleware = {
  name: 'expensive',
  condition: (ctx) => ctx.token === MY_TOKEN,
  execute: async (ctx, next) => { /* … */ return next(); },
};
```

Когда `condition(ctx)` возвращает `false`, middleware пропускается для данного разрешения и напрямую выполняется `next()`.

## Middleware для отдельных токенов {#per-token-middleware}

В Nexus нет ни встроенного фильтра `tokens` в конструкторах middleware, ни поля `middleware:` в определениях провайдеров. Ограничивайте действие middleware конкретными токенами с помощью `condition: (ctx) => ctx.token === MY_TOKEN` (или `condition: (ctx) => TARGET_TOKENS.has(ctx.token)`), как показано выше.

## Когда стоит писать DI-middleware {#when-to-write-di-middleware}

Пользовательские DI-middleware требуются *редко*. Встроенные варианты покрывают большинство задач. Пишите собственные middleware, когда вам нужны:

- **Телеметрия для конкретного проекта** — отправка данных в систему метрик, о которой не знают встроенные middleware.
- **Сквозная валидация** — проверка того, что каждый разрешённый провайдер соответствует схеме.
- **Инструментация трассировки** — прикрепление спана к каждому разрешению.
- **Middleware только для тестов** — сбор графа разрешений для проверок в тестах.

Большинству прикладного кода DI-middleware вообще не нужны.

## Антипаттерны {#anti-patterns}

- **Размещение бизнес-логики в DI-middleware.** Оно выполняется на этапе создания экземпляра, а не при каждом вызове. Логика на уровне вызовов методов относится к Netron-middleware.
- **Побочные эффекты в middleware.** Middleware должно наблюдать и декорировать, а не изменять состояние приложения. Middleware, которое регистрирует дополнительные провайдеры, — плохой признак.
- **Асинхронная работа, которой место в `onStart`.** Тяжёлая инициализация должна находиться в хуках жизненного цикла, где фреймворк может выстроить её в нужную последовательность.
