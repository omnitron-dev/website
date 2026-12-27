---
sidebar_position: 3
id: "ru/titan/netron/middleware"
slug: "/ru/docs/titan/netron/middleware"
title: "Промежуточное ПО RPC"
description: "Обёртка вызовов для сквозной функциональности."
locale: "ru"
canonicalId: "titan/netron/middleware"
canonicalSha256: "ecf71613ca05ed8b"
---

# Промежуточное ПО RPC {#rpc-middleware}

Промежуточное ПО RPC оборачивает вызовы Netron по HTTP. Оно выполняется на серверной стороне вокруг диспетчеризации. Используйте его для сквозной функциональности, которая применяется единообразно — проверки аутентификации, ограничения частоты запросов, трассировки, логирования и сбора метрик.

Промежуточное ПО — это **возможность HTTP-транспорта**. Конвейер находится в `netron/transport/http/middleware/`, а реальным API является класс `MiddlewarePipeline` (`MiddlewarePipeline` в `netron/transport/http/middleware/pipeline.ts`) — интерфейса `INetronMiddleware` и метода `netron.use()` не существует. Постоянные транспорты (WebSocket / TCP / Unix) **не** создают экземпляр этого конвейера. При диспетчеризации пакетов они вызывают ту же функцию авторизации вызова, которую использует промежуточное ПО HTTP-аутентификации: зарегистрированные ACL, объявленные требования методов и опциональный запрет по умолчанию (default-deny). Обёртка вызова получает результирующий контекст полномочий. Таким образом, паттерны на этой странице применимы при обслуживании запросов по HTTP. (Независимый от транспорта тип *контекста*, используемый ниже, `NetronMiddlewareContext`, определяется один раз как `NetronMiddlewareContext` в `netron/transport/http/middleware/types.ts` и переиспользуется HTTP-специфичным расширением.)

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
- `input` — входные данные вызова; `result` — возвращаемое значение (устанавливается вокруг `next()`).
- `error` — устанавливается, если при диспетчеризации было выброшено исключение.
- `metadata` — `Map<string, unknown>` для данных конкретного вызова; здесь хранятся контекст аутентификации и заголовок авторизации (`ctx.metadata.get('authContext')`).
- `timing` — `{ start, middlewareTimes }`.
- `skipRemaining` — установите `true`, чтобы досрочно завершить оставшуюся часть этапа.

HTTP-специфичный `HttpMiddlewareContext` расширяет этот контекст полями `request`, `response`, `route`, `params`, `query`, `body`, `cookies`.

`next()` вызывает следующее промежуточное ПО (или диспетчеризацию). Функция возвращает `Promise<void>` — возвращаемого результата нет; вместо этого читайте и записывайте `ctx.result`.

## Регистрация промежуточного ПО {#registering-middleware}

Промежуточное ПО регистрируется в `MiddlewarePipeline` HTTP-сервера, а не в `Netron`. Конвейер предоставляет:

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

Каждая регистрация принимает необязательный `MiddlewareConfig` (`{ name, priority?, condition?, onError?, services?, methods? }`) и `MiddlewareStage`. На практике HTTP-сервер подключает собственные обработчики по умолчанию (request-id, извлечение токена, `NetronAuthMiddleware`); код инициализации приложения добавляет пользовательское промежуточное ПО там, где конструирует транспорт.

## Этапы и порядок выполнения {#stages-and-order}

Конвейер выполняется в пять **этапов** (`MiddlewareStage`), а внутри этапа промежуточное ПО упорядочивается по `priority` (меньшее значение выполняется раньше, по умолчанию `100`):

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — самый ранний этап; HTTP-сервер регистрирует здесь генерацию request-id и извлечение токена.
- **`PRE_INVOKE`** — перед выполнением метода; сюда относятся аутентификация/авторизация (`NetronAuthMiddleware`), ограничение частоты запросов (rate limiting) и валидация.
- **`POST_INVOKE` / `POST_PROCESS`** — после диспетчеризации; формирование ответа, сжатие, логирование.
- **`ERROR`** — выполняется, если на одном из этапов возникло исключение.

Размещайте более дешёвые проверки перед ресурсоёмкими (например, проверку лимита запросов перед тяжёлым разбором данных), задавая им меньшее значение `priority`.

## Пользовательское промежуточное ПО — замер времени {#a-custom-middleware--timing}

```typescript
import { type MiddlewareFunction, MiddlewareStage } from '@omnitron-dev/titan/netron/transport/http/middleware';

const timingMiddleware: MiddlewareFunction = async (ctx, next) => {
  const t0 = performance.now();
  try {
    await next();
    metrics.histogram('rpc.duration_ms', {
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'ok',
    }).observe(performance.now() - t0);
  } catch (e) {
    metrics.histogram('rpc.duration_ms', {
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'error',
    }).observe(performance.now() - t0);
    throw e;
  }
};

pipeline.use(timingMiddleware, { name: 'timing', priority: 5 }, MiddlewareStage.PRE_INVOKE);
```

Titan также поставляет готовые фабрики в `NetronBuiltinMiddleware` (метрики, логирование, автоматический выключатель circuit-breaker, повторы retry, кэширование, …) и `HttpBuiltinMiddleware` (CORS, сжатие, разбор тела запроса, заголовки безопасности).

## Политика на уровне метода через декораторы {#per-method-policy-via-decorators}

Декораторы методов (`@Auth`, `@RateLimit`, `@Cache`) **не** являются классами промежуточного ПО — они записывают метаданные `reflect-metadata` на метод (декоратор `Auth` в `decorators/core.ts`, `:805`, `:822`, сохраняющий `METHOD_AUTH` / `METHOD_RATE_LIMIT` / `METHOD_CACHE`). Промежуточное ПО аутентификации (а на WS/TCP — встроенный путь диспетчеризации) считывает эти метаданные и применяет их:

```typescript
@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, window: 60_000 })
async dangerousOp() { /* … */ }
```

Ту же политику можно задать встроенно в самом `@Public` (`@Public({ auth: { roles: ['admin'] }, rateLimit: { limit: 5, window: 60_000 } })`); отдельные декораторы просто позволяют визуально разделять аспекты.

В любом случае применение политики выполняется *внутри* шага аутентификации/ограничения частоты запросов конвейера (или встроенно на WS/TCP) — отдельного экземпляра промежуточного ПО для каждого метода не создаётся. Основную работу (проверку токена, определение пользователя) выполняет глобальный шаг, а метаданные декоратора задают конкретную политику.

## Ограничение области действия промежуточного ПО для отдельных методов {#scoping-middleware-to-specific-methods}

Декоратора `@Skip` не существует. Чтобы ограничить (или исключить) промежуточное ПО, используйте фильтры регистрации в `MiddlewareConfig` — `services` / `methods` (список строк или `RegExp`) и `condition`:

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

Встроенное промежуточное ПО аутентификации (`createAuthMiddleware` / `NetronAuthMiddleware`) также принимает опции `skipServices` / `skipMethods` (`AuthMiddlewareOptions`), а любое промежуточное ПО может установить `ctx.skipRemaining`, чтобы досрочно завершить оставшуюся часть своего этапа (учитывается конвейером по `ctx.skipRemaining` в `MiddlewarePipeline`).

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

Изменяйте данные умеренно. Для правил содержимого лучше подходит валидация на уровне метода; промежуточное ПО должно выполнять сквозные преобразования (нормализацию, обрезку пробелов, приведение к канонической форме).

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

Это удобно для обёрток ответов (envelopes), добавления метки версии или сокрытия чувствительных данных.

## Перехват ошибок {#error-interception}

Ошибки диспетчеризации проявляются как исключение из `next()` (и также записываются в `ctx.error`). Типичный паттерн:

```typescript
const mapErrors: MiddlewareFunction = async (ctx, next) => {
  try {
    await next();
  } catch (e) {
    if (e instanceof NotFoundError) {
      // Convert framework error to project-specific shape.
      throw new ProjectNotFoundError(e.message, { /* … */ });
    }
    throw e;
  }
};
```

Избегайте подавления ошибок. Ошибки, скрытые промежуточным ПО, превращаются в тихие сбои: клиент получает успешный ответ без реального результата.

## Антипаттерны {#anti-patterns}

- **Вызов `next()` более одного раза.** Результат не определён. Часть промежуточного ПО в цепочке выполнится дважды; клиент может получить два ответа или некорректный ответ.
- **Пропуск `next()` по условию.** Если вы обходите вызов метода, необходимо сформировать возвращаемое значение. Обход — подходящий паттерн для кэширующего промежуточного ПО (возврат кэшированного значения); для защитных проверок (guards) вместо этого выбрасывайте ошибку.
- **Длительная асинхронная работа.** Каждое промежуточное ПО увеличивает время выполнения вызова. Делайте обработчики быстрыми или запускайте тяжёлые операции асинхронно после возврата из `next()` (например, асинхронное логирование).
- **Обмен состоянием между обработчиками через глобальные переменные.** Используйте `ctx.metadata` — эти данные изолированы и привязаны к конкретному вызову.
