---
sidebar_position: 7
id: "ru/titan/di/middleware"
slug: "/ru/docs/titan/di/middleware"
title: "Middleware для DI"
description: "Оберните сам процесс разрешения зависимостей в контейнере — повторные попытки, кэширование, ограничение частоты запросов, circuit-breaker, логирование, валидация и транзакции."
locale: "ru"
canonicalId: "titan/di/middleware"
canonicalSha256: "264a7e3a70fa8598"
---

# Middleware для DI {#di-middleware}

Middleware для DI оборачивает **разрешение зависимостей в контейнере**. Оно
выполняется на этапе создания экземпляров, а не при вызове их методов.
Используйте его для добавления сквозной логики к процессу конструирования
провайдеров, а не к вызовам их методов.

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

> **Middleware для DI ≠ middleware для Netron.** На этой странице описано
> оборачивание процесса разрешения провайдеров. О том, как оборачивать
> обработку каждого RPC-вызова, читайте в разделе
> [Middleware для Netron](../netron/middleware.md).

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
- `parent` — родительский процесс разрешения, который вызвал текущий
  (для отслеживания глубины и циклов).

Функция `next()` разрешает провайдер; вызовите её ровно один раз и верните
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

| Middleware                 | Назначение                                                            |
| -------------------------- | --------------------------------------------------------------------- |
| `RetryMiddleware`          | Повторяет создание экземпляра при возникновении исключения            |
| `LoggingMiddleware`        | Логирует каждое разрешение зависимости с указанием времени выполнения |
| `CachingMiddleware`        | Кэширует разрешённые экземпляры по токену и контексту                 |
| `RateLimitMiddleware`      | Отклоняет разрешения, превышающие заданный порог                      |
| `ValidationMiddleware`     | Проверяет разрешённый экземпляр на соответствие схеме                 |
| `TransactionMiddleware`    | Оборачивает разрешение в транзакцию (для контекстов с поддержкой БД)  |
| `CircuitBreakerMiddleware` | Размыкает цепь после серии последовательных сбоев разрешения          |

Они представлены в двух вариантах. `LoggingMiddleware`, `CachingMiddleware`,
`RetryMiddleware`, `ValidationMiddleware` и `TransactionMiddleware` —
это **готовые объекты middleware** (`export const … = createMiddleware(…)`),
добавляйте их напрямую. `CircuitBreakerMiddleware` и
`RateLimitMiddleware` — это **классы**, экземпляры которых нужно создавать
через `new` (например, `new RateLimitMiddleware(100, 60000)`).

## Применение middleware {#applying-middleware}

Middleware добавляются по одному с помощью метода `container.addMiddleware()`,
который возвращает контейнер для построения цепочки вызовов:

```typescript
const container = createContainer();

container.addMiddleware(LoggingMiddleware);
container.addMiddleware(CachingMiddleware);
container.addMiddleware(new CircuitBreakerMiddleware({ threshold: 5 }));
container.addMiddleware(new RateLimitMiddleware(100, 60000)); // 100/min
```

Порядок выполнения определяется полем `priority` каждого middleware
(чем выше приоритет, тем раньше оно выполняется); контейнер сортирует
их при добавлении. Упорядочивания по позиции в массиве нет — явно
задавайте `priority`, когда порядок имеет значение.

## Пользовательские middleware с помощью `createMiddleware` {#custom-middleware-via-createmiddleware}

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

## Композиция middleware {#composing-middleware}

Функция `composeMiddleware(...middlewares)` принимает middleware в виде
остаточных параметров (rest-аргументов) и создаёт единое middleware, объединяющее
их в цепочку. Это удобно для группировки связанных middleware в один блок
с последующим добавлением всей группы одним вызовом `addMiddleware()`.

`MiddlewarePipeline` — это класс, управляющий выполнением цепочки;
контейнер создаёт его внутри себя, но вы можете создать экземпляр
самостоятельно, если нужно протестировать middleware в изоляции.

## Условное выполнение {#conditional-execution}

Middleware может пропускать отдельные операции разрешения с помощью `condition`:

```typescript
const ExpensiveMiddleware: Middleware = {
  name: 'expensive',
  condition: (ctx) => ctx.token === MY_TOKEN,
  execute: async (ctx, next) => { /* … */ return next(); },
};
```

Когда `condition(ctx)` возвращает false, middleware пропускается для данного
разрешения, и `next()` вызывается напрямую.

## Middleware для отдельных токенов {#per-token-middleware}

Некоторые наборы middleware поддерживают применение к отдельным токенам.
Проверьте в конкретном встроенном middleware, принимает ли оно фильтр
`tokens`, а в определении провайдера — наличие поля `middleware:`. Точный
интерфейс может различаться и задокументирован в исходном коде каждого
middleware.

## Когда стоит писать middleware для DI {#when-to-write-di-middleware}

Пользовательские middleware для DI требуются *редко*. Встроенные решения
покрывают большинство сценариев. Пишите собственное middleware, когда вам нужны:

- **Специфичная для проекта телеметрия** — отправка данных в бэкенд метрик,
  о котором встроенные middleware не знают.
- **Сквозная валидация** — проверка того, что каждый разрешённый провайдер
  соответствует схеме.
- **Инструментирование трассировки** — прикрепление спана (span) к каждому
  разрешению зависимости.
- **Middleware только для тестов** — перехват графа зависимостей для
  проверок в тестах.

Большинству прикладного кода middleware для DI не нужны вовсе.

## Антипаттерны {#anti-patterns}

- **Размещение бизнес-логики в DI middleware.** Оно выполняется на этапе
  конструирования, а не при каждом вызове. Логика вызовов методов относится
  к middleware в Netron.
- **Побочные эффекты в middleware.** Middleware должно наблюдать и
  декорировать, а не изменять состояние приложения. Middleware, которое
  регистрирует дополнительные провайдеры, — это плохой признак (code smell).
- **Асинхронная работа, которой место в `onStart`.** Тяжёлая инициализация
  должна находиться в хуках жизненного цикла, где фреймворк может
  выстраивать её в правильной последовательности.
