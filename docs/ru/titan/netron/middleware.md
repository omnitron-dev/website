---
sidebar_position: 3
id: "ru/titan/netron/middleware"
slug: "/ru/docs/titan/netron/middleware"
title: "Промежуточное ПО RPC"
description: "Обёртка на уровне каждого вызова для сквозной функциональности."
locale: "ru"
canonicalId: "titan/netron/middleware"
canonicalSha256: "1850507527fd9815"
---

# Промежуточное ПО RPC {#rpc-middleware}

Промежуточное ПО (middleware) RPC оборачивает вызовы Netron по HTTP. Оно выполняется на стороне сервера вокруг диспетчеризации. Используйте его для сквозной функциональности, которая применяется единообразно — проверки аутентификации, ограничения частоты запросов (rate limiting), трассировки, логирования и сбора метрик.

Промежуточное ПО — это **функция HTTP-транспорта**. Конвейер (pipeline) расположен в `netron/transport/http/middleware/`, а его реальный программный интерфейс представляет собой класс `MiddlewarePipeline` (`MiddlewarePipeline` в `netron/transport/http/middleware/pipeline.ts`) — интерфейса `INetronMiddleware` и метода `netron.use()` не существует. Постоянные транспорты (WebSocket / TCP / Unix) **не** создают экземпляр этого конвейера. При диспетчеризации пакетов они вызывают ту же функцию авторизации вызова, что и промежуточное ПО аутентификации HTTP: зарегистрированные списки ACL, объявленные требования методов и необязательный запрет по умолчанию (default-deny). Обёртка вызова получает результирующий контекст полномочий. Таким образом, описанные на этой странице шаблоны применимы при обслуживании запросов по HTTP. (Не зависящий от транспорта тип *контекста*, используемый ниже, `NetronMiddlewareContext`, определяется один раз как `NetronMiddlewareContext` в `netron/transport/http/middleware/types.ts` и повторно используется в расширении для HTTP.)

> Не путайте с **промежуточным ПО DI**, которое оборачивает разрешение зависимостей в контейнере. Подробнее о различиях см. в разделе [Промежуточное ПО DI](../di/middleware.md).

## Функция промежуточного ПО {#the-middleware-function}

Промежуточное ПО — это обычная функция, а не класс с методом `handle()`:

```typescript
import {
  type MiddlewareFunction,
  type NetronMiddlewareContext,
  MiddlewareStage,
} from '@omnitron-dev/titan/netron/transport/http/middleware';

const timing: MiddlewareFunction = async (ctx, next) => {
  const t0 = performance.now();
  await next();                       // returns void; result lives on ctx.result
  record(ctx.serviceName, ctx.methodName, performance.now() - t0);
};
```

`ctx` (`NetronMiddlewareContext`) содержит:

- `peer` — `LocalPeer | RemotePeer`, обрабатывающий вызов.
- `serviceName` / `methodName` — имя вызываемого сервиса и метода.
- `input` — входные данные вызова; `result` — возвращаемое значение (устанавливается вокруг вызова `next()`).
- `error` — устанавливается, если диспетчеризация выбросила исключение.
- `metadata` — коллекция `Map<string, unknown>` для данных отдельного вызова; здесь хранятся контекст аутентификации и заголовок авторизации (`ctx.metadata.get('authContext')`).
- `timing` — `{ start, middlewareTimes }`.
- `signal` / `deadline` — необязательные `AbortSignal` и локальный крайний срок вызова по `performance.now()`, разделяемые с `getCurrentInvocationContext()`.
- `skipRemaining` — установите `true`, чтобы досрочно завершить оставшуюся часть этапа.

Специфичный для HTTP тип `HttpMiddlewareContext` расширяет этот контекст полями `request`, `response`, `route`, `params`, `query`, `body`, `cookies`.

`next()` вызывает следующее промежуточное ПО (или переходит к диспетчеризации). Эта функция возвращает `Promise<void>` — возвращаемого результата нет; вместо этого читайте и записывайте значение в `ctx.result`.

## Регистрация промежуточного ПО {#registering-middleware}

Промежуточное ПО регистрируется в конвейере `MiddlewarePipeline` HTTP-сервера (`httpServer.globalPipeline`), а не в `Netron`. Конвейер предоставляет следующие методы:

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

Каждая регистрация принимает необязательную конфигурацию `MiddlewareConfig` (`{ name, priority?, condition?, onError?, services?, methods? }`) и этап `MiddlewareStage`. На практике HTTP-сервер сам подключает обработчики по умолчанию (request-id, извлечение токена, `NetronAuthMiddleware`), а код инициализации приложения добавляет пользовательское промежуточное ПО там, где конструируется транспорт.

## Этапы и порядок выполнения {#stages-and-order}

Конвейер выполняется в пять **этапов** (`MiddlewareStage`), а внутри каждого этапа промежуточное ПО упорядочивается по `priority` (меньшее значение выполняется раньше, по умолчанию `100`):

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — самый ранний этап; HTTP-сервер регистрирует здесь генерацию request-id и извлечение токена.
- **`PRE_INVOKE`** — перед запуском метода; сюда относятся аутентификация/авторизация (`NetronAuthMiddleware`), ограничение частоты запросов (rate limiting) и валидация.
- **`POST_INVOKE` / `POST_PROCESS`** — после диспетчеризации; формирование ответа, сжатие, логирование.
- **`ERROR`** — выполняется, когда на одном из этапов возникает исключение.

Размещайте более дешёвые проверки перед ресурсоёмкими (например, проверку лимита запросов перед тяжёлым разбором данных), задавая им меньшее значение `priority`.

## Пользовательское промежуточное ПО — замер времени {#a-custom-middleware--timing}

```typescript
import { type MiddlewareFunction, MiddlewareStage } from '@omnitron-dev/titan/netron/transport/http/middleware';

const timingMiddleware: MiddlewareFunction = async (ctx, next) => {
  const t0 = performance.now();
  try {
    await next();
    metrics.recordTyped('histogram', 'rpc_duration_ms', {
      app:     'my-api',
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'ok',
    }, performance.now() - t0);
  } catch (e) {
    metrics.recordTyped('histogram', 'rpc_duration_ms', {
      app:     'my-api',
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'error',
    }, performance.now() - t0);
    throw e;
  }
};

pipeline.use(timingMiddleware, { name: 'timing', priority: 5 }, MiddlewareStage.PRE_INVOKE);
```

Titan также поставляет готовые фабрики промежуточного ПО в `NetronBuiltinMiddleware` и `HttpBuiltinMiddleware` (`@omnitron-dev/titan/netron/transport/http`):

| Пространство имён | Готовые вспомогательные функции промежуточного ПО |
| --- | --- |
| `NetronBuiltinMiddleware` | `requestId`, `logging`, `metrics`, `tracingMiddleware`, `validationMiddleware`, `rateLimit`, `circuitBreaker`, `timeoutMiddleware`, `retryMiddleware`, `cachingMiddleware`, `authenticationMiddleware`, `authorizationMiddleware`, `compressionMiddleware` (а также псевдонимы `*Middleware`) |
| `HttpBuiltinMiddleware` | `cors`, `compression`, `bodyParserMiddleware`, `securityHeadersMiddleware`, `requestIdMiddleware`, `requestLoggingMiddleware` |

## Политики для отдельных методов через декораторы {#per-method-policy-via-decorators}

Декораторы методов (`@Auth`, `@RateLimit`, `@Cache`) из `@omnitron-dev/titan/decorators` **не** являются классами промежуточного ПО — они записывают метаданные `reflect-metadata` в сам метод (`METHOD_AUTH`, `METHOD_RATE_LIMIT`, `METHOD_CACHE`).

- **`@Auth` (и `@Public({ auth })`)** применяются автоматически промежуточным ПО аутентификации HTTP в Netron, а также встроенным контуром диспетчеризации для WebSocket / TCP / Unix.
- **`@RateLimit` и `@Cache` из `@omnitron-dev/titan/decorators`** в версии `v0.4.48` лишь прикрепляют метаданные — диспетчер Netron **не** применяет их автоматически. Для ограничения частоты запросов на уровне метода используйте `@RateLimit` из [`@omnitron-dev/titan-ratelimit`](../modules/ratelimit.mdx) или `BuiltInPolicies.rateLimit` внутри `@Auth({ policies })`; для общих бюджетов запросов на уровне слушателя (listener) настройте `TransportRequestLimiter` / `options.rateLimit` на транспортном сервере.

```typescript
import { Public, Auth } from '@omnitron-dev/titan/decorators';
import { RateLimit } from '@omnitron-dev/titan-ratelimit';

@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, windowMs: 60_000 })
async dangerousOp() { /* … */ }
```

Политику авторизации также можно задать непосредственно в самом `@Public` (`@Public({ auth: { roles: ['admin'], scopes: ['write:users'] } })`).

## Ограничение области действия на конкретные методы {#scoping-middleware-to-specific-methods}

Декоратора `@Skip` нет. Чтобы ограничить (или исключить) действие промежуточного ПО, используйте фильтры регистрации в `MiddlewareConfig` — `services` / `methods` (список строк или `RegExp`) и `condition`:

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

Встроенное промежуточное ПО аутентификации (`createAuthMiddleware` / `NetronAuthMiddleware`) также принимает параметры `skipServices` / `skipMethods` (`AuthMiddlewareOptions`), и любое промежуточное ПО может установить `ctx.skipRemaining`, чтобы досрочно завершить оставшуюся часть текущего этапа (конвейер учитывает `ctx.skipRemaining` в `MiddlewarePipeline`).

## Изменение запроса {#modifying-the-request}

Промежуточное ПО может изменять `ctx.input` перед вызовом `next()` — например, для нормализации входных данных или добавления производных значений:

```typescript
const trim: MiddlewareFunction = async (ctx, next) => {
  if (Array.isArray(ctx.input)) {
    ctx.input = ctx.input.map(a => typeof a === 'string' ? a.trim() : a);
  }
  await next();
};
```

Вносите изменения осмотрительно. Для правил проверки содержимого лучше подходит валидация на уровне метода; промежуточное ПО должно выполнять сквозные преобразования (нормализацию, обрезку пробелов, приведение к каноническому виду).

## Изменение ответа {#modifying-the-response}

`next()` запускает диспетчеризацию и заполняет `ctx.result`; преобразуйте результат после этого вызова:

```typescript
const stamp: MiddlewareFunction = async (ctx, next) => {
  await next();
  if (typeof ctx.result === 'object' && ctx.result !== null) {
    ctx.result = { ...ctx.result, _serverTimeMs: Date.now() };
  }
};
```

Это удобно для обёрток ответов (envelopes), добавления метаданных версии и маскирования конфиденциальных данных.

## Перехват ошибок {#error-interception}

Ошибки диспетчеризации проявляются как исключение, выбрасываемое из `next()` (а также записываются в `ctx.error`). Типичный шаблон:

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

const mapErrors: MiddlewareFunction = async (ctx, next) => {
  try {
    await next();
  } catch (e) {
    if (e instanceof TitanError && e.code === ErrorCode.NOT_FOUND) {
      // Convert framework NOT_FOUND error to project-specific shape.
      throw new ProjectNotFoundError(e.message, { /* … */ });
    }
    throw e;
  }
};
```

Избегайте подавления ошибок. Ошибки, которые промежуточное ПО скрывает, превращаются в незаметные сбои: клиент получает успешный ответ без реального результата.

## Антипаттерны {#anti-patterns}

- **Повторный вызов `next()`.** Результат такого поведения не определён. Часть промежуточного ПО в цепочке выполнится дважды; клиент может получить два ответа или некорректно сформированный ответ.
- **Пропуск `next()` по условию.** Если вы обходите вызов метода, вы обязаны сформировать возвращаемое значение. Такой обход уместен для кэширующего промежуточного ПО (возврат значения из кэша); для проверок доступа (guards) вместо этого выбрасывайте ошибку.
- **Длительная асинхронная работа.** Каждое промежуточное ПО увеличивает длительность вызова. Старайтесь делать обработчики быстрыми либо запускайте асинхронные операции после возврата из `next()` (например, асинхронное логирование).
- **Обмен состоянием между промежуточными обработчиками через глобальные переменные.** Используйте `ctx.metadata` — эти данные привязаны к конкретному вызову и изолированы.
