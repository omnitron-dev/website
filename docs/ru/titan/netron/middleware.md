---
sidebar_position: 3
id: "ru/titan/netron/middleware"
slug: "/ru/docs/titan/netron/middleware"
title: "Middleware для RPC"
description: "Оборачивание каждого вызова для сквозных задач."
locale: "ru"
canonicalId: "titan/netron/middleware"
canonicalSha256: "a5b6c4846798488b"
---

# Middleware для RPC {#rpc-middleware}

RPC-middleware оборачивает вызовы Netron по протоколу HTTP. Оно выполняется на стороне сервера вокруг диспетчеризации. Используйте его для сквозных задач, которые применяются единообразно — проверок аутентификации и авторизации, ограничения частоты запросов (rate limiting), трассировки, логирования и сбора метрик.

Middleware — это **функция HTTP-транспорта**. Конвейер находится в `netron/transport/http/middleware/`, а реальный API представлен классом `MiddlewarePipeline` (`MiddlewarePipeline` в `netron/transport/http/middleware/pipeline.ts`) — интерфейса `INetronMiddleware` и метода `netron.use()` не существует. Постоянные транспорты (WebSocket / TCP / Unix) **не** создают экземпляр этого конвейера. При диспетчеризации пакета они вызывают ту же функцию авторизации вызова, что и HTTP-middleware аутентификации: зарегистрированные ACL, объявленные требования к методу и необязательный запрет по умолчанию (default-deny). Обёртка вызова получает результирующий контекст полномочий. Таким образом, паттерны на этой странице применяются при обслуживании запросов по HTTP. (Независимый от транспорта тип *контекста*, используемый ниже — `NetronMiddlewareContext` — определён один раз как `NetronMiddlewareContext` в `netron/transport/http/middleware/types.ts` и повторно используется HTTP-расширением.)

> Не путайте с **DI-middleware**, которое оборачивает разрешение зависимостей контейнера. Подробнее о различиях см. в разделе [Middleware в DI](../di/middleware.md).

## Функция middleware {#the-middleware-function}

Middleware представляет собой обычную функцию, а не класс с методом `handle()`:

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

Объект `ctx` (`NetronMiddlewareContext`) содержит:

- `peer` — `LocalPeer | RemotePeer`, обрабатывающий вызов.
- `serviceName` / `methodName` — имя вызываемого сервиса и метода.
- `input` — входные данные вызова; `result` — возвращаемое значение (устанавливается вокруг `next()`).
- `error` — заполняется, если при диспетчеризации было выброшено исключение.
- `metadata` — `Map<string, unknown>` для данных конкретного вызова; здесь хранятся контекст аутентификации и заголовок авторизации (`ctx.metadata.get('authContext')`).
- `timing` — `{ start, middlewareTimes }`.
- `skipRemaining` — установите `true`, чтобы досрочно завершить выполнение оставшихся middleware на текущем этапе.

Специфичный для HTTP контекст `HttpMiddlewareContext` расширяет этот интерфейс полями `request`, `response`, `route`, `params`, `query`, `body`, `cookies`.

Функция `next()` вызывает следующее middleware (или переходит к диспетчеризации). Она возвращает `Promise<void>` — возвращаемого результата у неё нет; вместо этого считывайте и записывайте `ctx.result`.

## Регистрация middleware {#registering-middleware}

Middleware регистрируется в `MiddlewarePipeline` HTTP-сервера (`httpServer.globalPipeline`), а не в `Netron`. Конвейер предоставляет следующие методы:

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

При каждой регистрации передаётся необязательный объект `MiddlewareConfig` (`{ name, priority?, condition?, onError?, services?, methods? }`) и этап `MiddlewareStage`. На практике HTTP-сервер подключает собственные middleware по умолчанию (идентификатор запроса, извлечение токена, `NetronAuthMiddleware`); код инициализации приложения добавляет пользовательские middleware там, где конструируется транспорт.

## Этапы и порядок выполнения {#stages-and-order}

Конвейер выполняется в пять **этапов** (`MiddlewareStage`), а внутри каждого этапа middleware упорядочиваются по `priority` (меньшее значение выполняется раньше, по умолчанию `100`):

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — самый ранний этап; здесь HTTP-сервер регистрирует генерацию request-id и извлечение токена.
- **`PRE_INVOKE`** — перед выполнением метода; сюда относятся аутентификация/авторизация (`NetronAuthMiddleware`), ограничение частоты запросов и валидация.
- **`POST_INVOKE` / `POST_PROCESS`** — после диспетчеризации; формирование ответа, сжатие, логирование.
- **`ERROR`** — выполняется при возникновении исключения на одном из этапов.

Размещайте более дешёвые проверки перед ресурсоёмкими (например, проверку лимита запросов перед тяжёлым разбором данных), задавая им меньшее значение `priority`.

## Пользовательское middleware — замер времени {#a-custom-middleware--timing}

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

Titan также поставляет готовые фабрики middleware в `NetronBuiltinMiddleware` и `HttpBuiltinMiddleware` (`@omnitron-dev/titan/netron/transport/http`):

| Пространство имён | Готовые вспомогательные функции middleware |
| --- | --- |
| `NetronBuiltinMiddleware` | `requestId`, `logging`, `metrics`, `tracingMiddleware`, `validationMiddleware`, `rateLimit`, `circuitBreaker`, `timeoutMiddleware`, `retryMiddleware`, `cachingMiddleware`, `authenticationMiddleware`, `authorizationMiddleware`, `compressionMiddleware` (плюс псевдонимы `*Middleware`) |
| `HttpBuiltinMiddleware` | `cors`, `compression`, `bodyParserMiddleware`, `securityHeadersMiddleware`, `requestIdMiddleware`, `requestLoggingMiddleware` |

## Политика на уровне метода через декораторы {#per-method-policy-via-decorators}

Декораторы методов (`@Auth`, `@RateLimit`, `@Cache`) из `@omnitron-dev/titan/decorators` **не** являются классами middleware — они записывают метаданные `reflect-metadata` на метод (`METHOD_AUTH`, `METHOD_RATE_LIMIT`, `METHOD_CACHE`).

- **`@Auth` (и `@Public({ auth })`)** применяются автоматически HTTP-middleware аутентификации Netron и встроенным путём диспетчеризации в WebSocket / TCP / Unix.
- **`@RateLimit` и `@Cache` из `@omnitron-dev/titan/decorators`** в версии `v0.4.43` только прикрепляют метаданные — диспетчер Netron **не** применяет их автоматически. Для ограничения частоты запросов на уровне метода используйте `@RateLimit` из [`@omnitron-dev/titan-ratelimit`](../modules/ratelimit.mdx) или `BuiltInPolicies.rateLimit` внутри `@Auth({ policies })`; для ограничений на уровне всего прослушивателя настройте `TransportRequestLimiter` / `options.rateLimit` на транспортном сервере.

```typescript
import { Public, Auth } from '@omnitron-dev/titan/decorators';
import { RateLimit } from '@omnitron-dev/titan-ratelimit';

@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, windowMs: 60_000 })
async dangerousOp() { /* … */ }
```

Политику авторизации можно также задать непосредственно в самом декораторе `@Public` (`@Public({ auth: { roles: ['admin'], scopes: ['write:users'] } })`).

## Ограничение области действия middleware отдельными методами {#scoping-middleware-to-specific-methods}

Декоратора `@Skip` не существует. Чтобы ограничить (или исключить) действие middleware, используйте фильтры регистрации в `MiddlewareConfig` — `services` / `methods` (список строк или `RegExp`) и `condition`:

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

Встроенное middleware аутентификации (`createAuthMiddleware` / `NetronAuthMiddleware`) также принимает опции `skipServices` / `skipMethods` (`AuthMiddlewareOptions`), а любое middleware может установить `ctx.skipRemaining`, чтобы досрочно завершить оставшуюся часть своего этапа (это проверяется конвейером по `ctx.skipRemaining` в `MiddlewarePipeline`).

## Изменение запроса {#modifying-the-request}

Middleware может изменять `ctx.input` перед вызовом `next()` — например, для нормализации входных данных или добавления производных значений:

```typescript
const trim: MiddlewareFunction = async (ctx, next) => {
  if (Array.isArray(ctx.input)) {
    ctx.input = ctx.input.map(a => typeof a === 'string' ? a.trim() : a);
  }
  await next();
};
```

Используйте мутацию умеренно. Для правил проверки содержимого лучше подходит валидация на уровне метода; middleware должно отвечать за сквозные преобразования (нормализацию, обрезку пробелов, приведение к канонической форме).

## Изменение ответа {#modifying-the-response}

Вызов `next()` запускает диспетчеризацию и заполняет `ctx.result`; вы можете преобразовать его после этого:

```typescript
const stamp: MiddlewareFunction = async (ctx, next) => {
  await next();
  if (typeof ctx.result === 'object' && ctx.result !== null) {
    ctx.result = { ...ctx.result, _serverTimeMs: Date.now() };
  }
};
```

Это удобно для обёрток ответа, добавления версии или сокрытия чувствительных данных.

## Перехват ошибок {#error-interception}

Ошибки диспетчеризации проявляются как исключение из `next()` (а также записываются в `ctx.error`). Типичный шаблон:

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

Не подавляйте ошибки молча. Ошибки, скрытые в middleware, превращаются в незаметные сбои: клиент получает успешный ответ без реального результата.

## Антипаттерны {#anti-patterns}

- **Вызов `next()` более одного раза.** Результат не определён. Часть middleware в цепочке выполнится дважды; клиент может получить два ответа или некорректный ответ.
- **Пропуск `next()` по условию.** Если вы обходите вызов метода, необходимо сформировать возвращаемое значение. Обход уместен в middleware кэширования (возврат кэшированного значения); для защитных проверок (guards) вместо этого выбрасывайте ошибку.
- **Длительная асинхронная работа.** Каждое middleware увеличивает длительность вызова. Старайтесь, чтобы middleware работали быстро, либо выполняйте работу асинхронно после возврата из `next()` (например, асинхронное логирование).
- **Обмен состоянием между middleware через глобальные переменные.** Используйте `ctx.metadata` — этот объект привязан к конкретному вызову и изолирован.
