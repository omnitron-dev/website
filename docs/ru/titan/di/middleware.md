---
sidebar_position: 7
id: "ru/titan/di/middleware"
slug: "/ru/docs/titan/di/middleware"
title: "Middleware для DI"
description: "Оборачивайте само разрешение зависимостей в контейнере — повторы, кэширование, ограничение частоты, автоматический предохранитель, логирование, валидация и транзакции."
locale: "ru"
canonicalId: "titan/di/middleware"
canonicalSha256: "8e3aeea84facba20"
---

# Middleware для DI {#di-middleware}

Middleware для DI оборачивает **само разрешение зависимостей в контейнере**. Оно выполняется на этапе конструирования, а не во время вызова. Используйте его, чтобы добавить сквозную логику к тому, как создаются провайдеры, а не к тому, как вызываются их методы.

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

> **DI-middleware ≠ Netron middleware.** Эта страница посвящена обёртыванию
> разрешения провайдеров. Об обёртывании диспетчеризации RPC для каждого вызова
> см. [Middleware в Netron](../netron/middleware.md).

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

Объект `context` содержит:

- `token` — разрешаемый токен.
- `scope` — текущая область видимости (scope) разрешения.
- `parent` — разрешение, которое инициировало текущее (отслеживание
  глубины и циклов).

`next()` разрешает провайдер; вызовите её ровно один раз и верните
полученное значение.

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

| Middleware                 | Назначение                                                   |
| -------------------------- | --------------------------------------------------------- |
| `RetryMiddleware`          | Повторить конструирование при выбрасывании исключения     |
| `LoggingMiddleware`        | Логировать каждое разрешение с замером времени (использует `createNullLogger()` — не выводит сообщения, пока не заменено пользовательским middleware логирования) |
| `CachingMiddleware`        | Кэшировать разрешённые экземпляры по имени токена, если к `(container as any).__middlewareCache` прикреплён `Map` (иначе ничего не делает) |
| `RateLimitMiddleware`      | Отклонять разрешения, превышающие порог (**асинхронное** — требует `resolveAsync()`) |
| `ValidationMiddleware`     | Проверять разрешённый экземпляр на соответствие схеме     |
| `TransactionMiddleware`    | Оборачивать разрешение в транзакцию (контексты с поддержкой БД) |
| `CircuitBreakerMiddleware` | Размыкать цепь после серии последовательных сбоев разрешения |

Они представлены в двух вариантах. `LoggingMiddleware`, `CachingMiddleware`,
`RetryMiddleware`, `ValidationMiddleware` и `TransactionMiddleware` —
это **готовые объекты middleware** (`export const … = createMiddleware(…)`)
— добавляйте их напрямую. `CircuitBreakerMiddleware` и
`RateLimitMiddleware` — это **классы**, экземпляры которых вы создаёте с помощью `new`
(например, `new RateLimitMiddleware(100, 60000)`).

## Применение middleware {#applying-middleware}

Middleware добавляется по одному через `container.addMiddleware()`,
который возвращает контейнер для цепочечных вызовов:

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

> **Синхронные и асинхронные middleware:** любое middleware, чья функция `execute` возвращает
> `Promise` (включая `RateLimitMiddleware` и любое пользовательское `async`
> middleware), может выполняться только через `await container.resolveAsync(token)`. Вызов
> синхронного `container.resolve(token)` при зарегистрированном асинхронном middleware
> выбрасывает `TitanError('Middleware async/sync mismatch: ...')`. Пишите
> синхронные функции `execute`, когда вызывающий код использует `container.resolve()`.

Порядок выполнения определяется полем `priority` каждого middleware
(более высокий приоритет выполняется первым); контейнер сортирует их при добавлении.
Упорядочивания по позиции в массиве нет — явно задавайте `priority`, когда порядок
имеет значение.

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

`composeMiddleware(...middlewares)` принимает middleware в виде rest-аргументов
и создаёт единое middleware, объединяющее их в цепочку. Это удобно для группировки
связанных middleware в один модуль с последующим добавлением композиции одним
вызовом `addMiddleware()`. Обратите внимание, что `composeMiddleware` всегда возвращает
**`async`** middleware — после добавления в контейнер вызывающий код должен разрешать
токены через `await container.resolveAsync(token)` (синхронный
`container.resolve()` выбрасывает `Middleware async/sync mismatch`).

`MiddlewarePipeline` — это класс, который управляет выполнением;
контейнер создаёт его внутренне, но вы можете создать экземпляр
самостоятельно, если вам нужно протестировать middleware изолированно.

## Условное выполнение {#conditional-execution}

Middleware может пропускать отдельные разрешения с помощью `condition`:

```typescript
const ExpensiveMiddleware: Middleware = {
  name: 'expensive',
  condition: (ctx) => ctx.token === MY_TOKEN,
  execute: async (ctx, next) => { /* … */ return next(); },
};
```

Когда `condition(ctx)` возвращает `false`, middleware пропускается для этого
разрешения и `next()` вызывается напрямую.

## Middleware для отдельных токенов {#per-token-middleware}

У Nexus нет ни встроенного фильтра `tokens` в конструкторах middleware, ни
поля `middleware:` в определениях провайдеров. Ограничивайте действие middleware
конкретными токенами с помощью `condition: (ctx) => ctx.token === MY_TOKEN` (или
`condition: (ctx) => TARGET_TOKENS.has(ctx.token)`), как показано выше.

## Когда стоит писать DI-middleware {#when-to-write-di-middleware}

Пользовательское DI-middleware требуется *редко*. Встроенные варианты покрывают большинство задач.
Пишите собственное middleware, когда вам нужны:

- **Специфическая для проекта телеметрия** — отправка данных в бэкенд метрик, о котором
  встроенные middleware не знают.
- **Сквозная валидация** — проверка того, что каждый разрешённый
  провайдер соответствует схеме.
- **Инструментирование трассировки** — прикрепление спана (span) к каждому разрешению.
- **Middleware только для тестов** — сбор графа разрешений для
  тестовых проверок.

Большинству кода приложений DI-middleware вообще не требуется.

## Антипаттерны {#anti-patterns}

- **Размещение бизнес-логики в DI-middleware.** Оно выполняется на этапе
  конструирования, а не при каждом вызове. Задачи уровня вызова методов относятся к
  Netron middleware.
- **Побочные эффекты в middleware.** Middleware должно наблюдать и
  декорировать, а не изменять состояние приложения. Middleware, которое
  регистрирует дополнительные провайдеры, — плохой признак.
- **Асинхронная работа, которой место в `onStart`.** Тяжёлая инициализация относится
  к хукам жизненного цикла, где фреймворк может корректно выстроить её последовательность.
