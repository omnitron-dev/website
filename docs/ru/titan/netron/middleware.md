---
sidebar_position: 3
id: "ru/titan/netron/middleware"
slug: "/ru/docs/titan/netron/middleware"
title: "Middleware для RPC"
description: "Обёртка для каждого вызова, решающая сквозные задачи."
locale: "ru"
canonicalId: "titan/netron/middleware"
canonicalSha256: "3a3abdba5158666a"
---

# Middleware для RPC {#rpc-middleware}

Middleware для RPC оборачивает вызовы Netron поверх HTTP. Оно выполняется на серверной стороне вокруг диспетчеризации вызовов. Используйте его для сквозных задач, которые применяются единообразно: проверки аутентификации, ограничения частоты запросов (rate limiting), трассировки, логирования и сбора метрик.

Middleware — это **возможность HTTP-транспорта**. Конвейер находится в `netron/transport/http/middleware/`, а реальный программный интерфейс представлен классом `MiddlewarePipeline` (`MiddlewarePipeline` в `netron/transport/http/middleware/pipeline.ts`) — интерфейса `INetronMiddleware` и метода `netron.use()` не существует. Постоянные транспорты (WebSocket / TCP / Unix) **не** создают экземпляр этого конвейера. При диспетчеризации пакетов они вызывают ту же функцию авторизации вызова, которую использует HTTP-middleware аутентификации: зарегистрированные ACL, объявленные требования методов и необязательный запрет по умолчанию (default-deny). Обёртка вызова получает итоговый контекст полномочий. Таким образом, описанные на этой странице шаблоны применяются при работе поверх HTTP. (Используемый ниже транспортно-независимый тип *контекста*, `NetronMiddlewareContext`, определён однократно в `NetronMiddlewareContext` в `netron/transport/http/middleware/types.ts` и переиспользуется HTTP-расширением.)

> Не путайте с **middleware для DI**, которое оборачивает разрешение зависимостей в контейнере. Подробнее о различиях см. в разделе [Middleware для DI](../di/middleware.md).

## Функция middleware {#the-middleware-function}

Middleware — это обычная функция, а не класс с методом `handle()`:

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

- `peer` — экземпляр `LocalPeer | RemotePeer`, обрабатывающий вызов.
- `serviceName` / `methodName` — имена вызываемого сервиса и метода.
- `input` — входные данные вызова; `result` — возвращаемое значение (устанавливается вокруг `next()`).
- `error` — устанавливается, если при диспетчеризации возникло исключение.
- `metadata` — `Map<string, unknown>` для данных уровня вызова; здесь хранятся контекст аутентификации и заголовок авторизации (`ctx.metadata.get('authContext')`).
- `timing` — `{ start, middlewareTimes }`.
- `signal` / `deadline` — необязательный `AbortSignal` и локальный крайний срок вызова по `performance.now()`, разделяемый с `getCurrentInvocationContext()`.
- `skipRemaining` — установите `true`, чтобы досрочно завершить оставшуюся часть этапа.

Специфичный для HTTP тип `HttpMiddlewareContext` расширяет этот контекст полями `request`, `response`, `route`, `params`, `query`, `body` и `cookies`.

Функция `next()` вызывает следующее middleware только в рамках **того же этапа** — `HttpServer` выполняет `PRE_PROCESS`, `PRE_INVOKE`, диспетчеризацию метода, `POST_INVOKE`, `POST_PROCESS` и `ERROR` как отдельные проходы конвейера, поэтому `next()` никогда не оборачивает саму диспетчеризацию метода. Она возвращает `Promise<void>` (для тела HTTP-ответа `HttpServer` сериализует `(ctx as { output?: unknown }).output`, а не `ctx.result`).

## Регистрация middleware {#registering-middleware}

Middleware регистрируется в `MiddlewarePipeline` HTTP-сервера (`httpServer.globalPipeline`), а не в `Netron`. Конвейер предоставляет следующие методы:

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

Каждая регистрация принимает необязательный объект `MiddlewareConfig` (`{ name, priority?, condition?, onError?, services?, methods? }`) и этап `MiddlewareStage`. На практике HTTP-сервер подключает собственные обработчики по умолчанию (request-id, извлечение токена, `NetronAuthMiddleware`); код инициализации приложения добавляет пользовательские middleware там, где создаётся транспорт.

## Этапы и порядок выполнения {#stages-and-order}

Конвейер выполняется в пять **этапов** (`MiddlewareStage`), а внутри каждого этапа middleware упорядочиваются по значению `priority` (меньшее значение выполняется раньше, по умолчанию `100`):

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — самый ранний этап; HTTP-сервер регистрирует здесь генерацию request-id и извлечение токена.
- **`PRE_INVOKE`** — перед выполнением метода; сюда относятся аутентификация и авторизация (`NetronAuthMiddleware`), ограничение частоты запросов и валидация.
- **`POST_INVOKE` / `POST_PROCESS`** — после диспетчеризации; формирование ответа, сжатие, логирование.
- **`ERROR`** — выполняется, когда на одном из этапов возникает исключение.

Размещайте более дешёвые проверки перед ресурсоёмкими (например, проверку лимита запросов перед тяжёлым разбором данных), задавая им меньшее значение `priority`.

## Пользовательское middleware — замер времени {#a-custom-middleware--timing}

```typescript
import { type MiddlewareFunction, MiddlewareStage } from '@omnitron-dev/titan/netron/transport/http/middleware';

// Because each MiddlewareStage runs as a separate pass (next() does not wrap
// dispatch), measure end-to-end call duration using ctx.timing.start across
// POST_INVOKE (success) and ERROR (failure):
const recordSuccessTiming: MiddlewareFunction = async (ctx, next) => {
  metrics.recordTyped('histogram', 'rpc_duration_ms', {
    app:     'my-api',
    service: ctx.serviceName,
    method:  ctx.methodName,
    outcome: 'ok',
  }, performance.now() - ctx.timing.start);
  await next();
};

const recordErrorTiming: MiddlewareFunction = async (ctx, next) => {
  metrics.recordTyped('histogram', 'rpc_duration_ms', {
    app:     'my-api',
    service: ctx.serviceName,
    method:  ctx.methodName,
    outcome: 'error',
  }, performance.now() - ctx.timing.start);
  await next();
};

pipeline.use(recordSuccessTiming, { name: 'timing-ok', priority: 5 }, MiddlewareStage.POST_INVOKE);
pipeline.use(recordErrorTiming,   { name: 'timing-err', priority: 5 }, MiddlewareStage.ERROR);
```

Titan также поставляет готовые фабрики middleware в `NetronBuiltinMiddleware` и `HttpBuiltinMiddleware` (`@omnitron-dev/titan/netron/transport/http`):

| Пространство имён | Готовые вспомогательные функции middleware |
| --- | --- |
| `NetronBuiltinMiddleware` | `requestId`, `logging`, `metrics`, `tracingMiddleware`, `validationMiddleware`, `rateLimit`, `circuitBreaker`, `timeoutMiddleware`, `retryMiddleware`, `cachingMiddleware`, `authenticationMiddleware`, `authorizationMiddleware`, `compressionMiddleware` (а также псевдонимы `*Middleware`) |
| `HttpBuiltinMiddleware` | `cors`, `compression`, `bodyParserMiddleware`, `securityHeadersMiddleware`, `requestIdMiddleware`, `requestLoggingMiddleware` |

## Политики уровня метода через декораторы {#per-method-policy-via-decorators}

Декораторы методов (`@Auth`, `@RateLimit`, `@Cache`) из `@omnitron-dev/titan/decorators` **не** являются классами middleware — они записывают метаданные `reflect-metadata` в метод (`METHOD_AUTH`, `METHOD_RATE_LIMIT`, `METHOD_CACHE`).

- **`@Auth` (и `@Public({ auth })`)** применяются автоматически HTTP-middleware аутентификации Netron и встроенным путём диспетчеризации в WebSocket / TCP / Unix.
- **`@RateLimit` и `@Cache` из `@omnitron-dev/titan/decorators`** в версии `v0.4.49` только прикрепляют метаданные — диспетчер Netron **не** применяет их автоматически. Для ограничения частоты запросов на уровне метода используйте `@RateLimit` из [`@omnitron-dev/titan-ratelimit`](../modules/ratelimit.mdx) или `BuiltInPolicies.rateLimit` внутри `@Auth({ policies })`; для общих бюджетов запросов на уровне слушателя настройте `TransportRequestLimiter` / `options.rateLimit` на транспортном сервере.

```typescript
import { Public, Auth } from '@omnitron-dev/titan/decorators';
import { RateLimit } from '@omnitron-dev/titan-ratelimit';

@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, windowMs: 60_000 })
async dangerousOp() { /* … */ }
```

Политику авторизации можно также указать непосредственно в самом `@Public` (`@Public({ auth: { roles: ['admin'], scopes: ['write:users'] } })`).

## Ограничение области действия middleware для отдельных методов {#scoping-middleware-to-specific-methods}

Декоратора `@Skip` не существует. Чтобы ограничить (или исключить) действие middleware, используйте фильтры регистрации в `MiddlewareConfig` — `services` / `methods` (список строк или `RegExp`) и `condition`:

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

Встроенное middleware аутентификации (`createAuthMiddleware` / `NetronAuthMiddleware`) также принимает опции `skipServices` / `skipMethods` (`AuthMiddlewareOptions`), а любое middleware может установить `ctx.skipRemaining`, чтобы досрочно завершить оставшуюся часть своего этапа (это проверяется конвейером по `ctx.skipRemaining` в `MiddlewarePipeline`).

## Модификация запроса {#modifying-the-request}

В `v0.4.49` метод `HttpServer.invokeMethod` валидирует `message.input` после этапов `PRE_PROCESS` и `PRE_INVOKE`, перезаписывает `ctx.input` и передаёт провалидированные данные обработчику сервиса — поэтому изменение `ctx.input` в middleware **не** доходит до метода сервиса. Чтобы передать вычисленные данные запроса дальше по конвейеру, прикрепите их к `ctx.metadata`; чтобы нормализовать или обрезать пробелы в аргументах RPC, примените схему Zod `.transform(...)` в контракте или выполните нормализацию внутри обработчика:

```typescript
const attachRequestMeta: MiddlewareFunction = async (ctx, next) => {
  ctx.metadata.set('receivedAt', Date.now());
  await next();
};

pipeline.use(attachRequestMeta, { name: 'request-meta' }, MiddlewareStage.PRE_INVOKE);
```

## Модификация ответа {#modifying-the-response}

Регистрируйте middleware для формирования ответа на этапе `MiddlewareStage.POST_INVOKE` (или `POST_PROCESS`). `HttpServer` сериализует в HTTP-ответ поле `(ctx as { output?: unknown }).output` (а не `ctx.result`):

```typescript
const stamp: MiddlewareFunction = async (ctx, next) => {
  const httpCtx = ctx as { output?: unknown };
  if (typeof httpCtx.output === 'object' && httpCtx.output !== null) {
    httpCtx.output = { ...httpCtx.output, _serverTimeMs: Date.now() };
  }
  await next();
};

pipeline.use(stamp, { name: 'stamp' }, MiddlewareStage.POST_INVOKE);
```

Это удобно для обёрток ответа (response envelopes), добавления версии и маскирования конфиденциальных данных.

## Перехват ошибок {#error-interception}

Поскольку этап `PRE_INVOKE` завершается до диспетчеризации, конструкция `try { await next(); } catch` в `PRE_INVOKE` не перехватывает исключения, выброшенные обработчиком. Вместо этого `HttpServer` записывает перехваченную ошибку `TitanError` в `ctx.error` и запускает этап `MiddlewareStage.ERROR` для логирования, сбора метрик и оповещений (HTTP-ответ по-прежнему формируется из исходной перехваченной ошибки `TitanError`, поэтому в `v0.4.49` этап `MiddlewareStage.ERROR` лишь наблюдает за ошибками, а не подменяет тело ответа):

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

const observeErrors: MiddlewareFunction = async (ctx, next) => {
  if (ctx.error instanceof TitanError && ctx.error.code === ErrorCode.NOT_FOUND) {
    logger.warn({ service: ctx.serviceName, method: ctx.methodName }, ctx.error.message);
  }
  await next();
};

pipeline.use(observeErrors, { name: 'observe-errors' }, MiddlewareStage.ERROR);
```

## Антипаттерны {#anti-patterns}

- **Повторный вызов `next()`.** Результат не определён. Некоторые middleware в цепочке выполнятся дважды; клиент может получить два ответа или некорректный ответ.
- **Пропуск `next()` по условию.** Если вы обходите выполнение метода, необходимо сформировать возвращаемое значение. Такой обход уместен для кеширующего middleware (возврат значения из кеша); для защитных проверок (guards) вместо этого следует выбрасывать исключение.
- **Длительные асинхронные операции.** Каждое middleware увеличивает длительность вызова. Старайтесь делать middleware быстрыми или выполняйте долгую работу асинхронно после возврата из `next()` (например, асинхронное логирование).
- **Передача состояния между middleware через глобальные переменные.** Используйте `ctx.metadata` — оно привязано к конкретному вызову и изолировано.
