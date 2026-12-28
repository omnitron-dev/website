---
sidebar_position: 3
id: "ru/titan/netron/middleware"
slug: "/ru/docs/titan/netron/middleware"
title: "Промежуточные обработчики RPC"
description: "Обёртка для каждого вызова при решении сквозных задач."
locale: "ru"
canonicalId: "titan/netron/middleware"
canonicalSha256: "dcd77b3bb2a25a96"
---

# Промежуточные обработчики RPC {#rpc-middleware}

Промежуточные обработчики (middleware) RPC оборачивают вызовы Netron поверх HTTP. Они выполняются на стороне сервера вокруг диспетчеризации. Используйте их для сквозных задач, которые применяются единообразно — проверки аутентификации, ограничения частоты запросов, трассировки, логирования и сбора метрик.

Промежуточные обработчики — это **возможность HTTP-транспорта**. Конвейер расположен в `netron/transport/http/middleware/`, а реальный программный интерфейс представляет собой класс `MiddlewarePipeline` (`MiddlewarePipeline` в `netron/transport/http/middleware/pipeline.ts`) — интерфейса `INetronMiddleware` и метода `netron.use()` не существует. Постоянные транспорты (WebSocket / TCP / Unix) **не** создают экземпляр этого конвейера. При диспетчеризации пакетов они вызывают ту же функцию авторизации вызова, которую использует промежуточный обработчик аутентификации HTTP: зарегистрированные ACL, объявленные требования к методам и опциональный запрет по умолчанию (default-deny). Обёртка вызова получает результирующий контекст полномочий. Поэтому описанные на этой странице шаблоны применяются при обслуживании поверх HTTP. (Используемый ниже независимый от транспорта тип *контекста* `NetronMiddlewareContext` определён один раз как `NetronMiddlewareContext` в `netron/transport/http/middleware/types.ts` и повторно используется в расширении для HTTP.)

> Не путайте с **промежуточными обработчиками DI**, которые оборачивают разрешение зависимостей в контейнере. Различия описаны в разделе [Промежуточные обработчики DI](../di/middleware.md).

## Функция промежуточного обработчика {#the-middleware-function}

Промежуточный обработчик — это обычная функция, а не класс с методом `handle()`:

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

- `peer` — экземпляр `LocalPeer | RemotePeer`, обрабатывающий вызов.
- `serviceName` / `methodName` — имя вызываемого сервиса и метода.
- `input` — входные данные вызова; `result` — возвращаемое значение (устанавливается вокруг `next()`).
- `error` — устанавливается, если при диспетчеризации возникло исключение.
- `metadata` — объект `Map<string, unknown>` для данных в рамках одного вызова; здесь хранятся контекст аутентификации и заголовок авторизации (`ctx.metadata.get('authContext')`).
- `timing` — `{ start, middlewareTimes }`.
- `skipRemaining` — установите `true`, чтобы досрочно завершить оставшуюся часть этапа.

Специфичный для HTTP тип `HttpMiddlewareContext` расширяет этот контекст полями `request`, `response`, `route`, `params`, `query`, `body`, `cookies`.

`next()` вызывает следующий промежуточный обработчик (или диспетчеризацию). Она возвращает `Promise<void>` — возвращаемого результата нет; вместо этого читайте и записывайте `ctx.result`.

## Регистрация промежуточных обработчиков {#registering-middleware}

Промежуточные обработчики регистрируются в `MiddlewarePipeline` HTTP-сервера, а не в `Netron`. Конвейер предоставляет следующие методы:

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

Каждая регистрация принимает необязательный параметр `MiddlewareConfig` (`{ name, priority?, condition?, onError?, services?, methods? }`) и этап `MiddlewareStage`. На практике HTTP-сервер подключает собственные обработчики по умолчанию (идентификатор запроса, извлечение токена, `NetronAuthMiddleware`); код инициализации приложения добавляет пользовательские промежуточные обработчики там, где создаётся транспорт.

## Этапы и порядок выполнения {#stages-and-order}

Конвейер выполняется в пять **этапов** (`MiddlewareStage`), а внутри каждого этапа промежуточные обработчики упорядочиваются по `priority` (меньшее значение выполняется раньше, по умолчанию `100`):

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — самый ранний этап; HTTP-сервер регистрирует здесь идентификатор запроса и извлечение токена.
- **`PRE_INVOKE`** — перед запуском метода; здесь размещаются аутентификация/авторизация (`NetronAuthMiddleware`), ограничение частоты запросов и валидация.
- **`POST_INVOKE` / `POST_PROCESS`** — после диспетчеризации; формирование ответа, сжатие, логирование.
- **`ERROR`** — выполняется, когда на одном из этапов возникает исключение.

Размещайте более дешёвые проверки перед ресурсоёмкими (например, проверку ограничения частоты запросов перед тяжёлым разбором данных), задавая им меньшее значение `priority`.

## Пользовательский промежуточный обработчик — замер времени {#a-custom-middleware--timing}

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

Titan также поставляет готовые фабрики промежуточных обработчиков в `NetronBuiltinMiddleware` и `HttpBuiltinMiddleware` (`@omnitron-dev/titan/netron/transport/http`):

| Пространство имён | Готовые вспомогательные обработчики |
| --- | --- |
| `NetronBuiltinMiddleware` | `requestId`, `logging`, `metrics`, `tracingMiddleware`, `validationMiddleware`, `rateLimit`, `circuitBreaker`, `timeoutMiddleware`, `retryMiddleware`, `cachingMiddleware` |
| `HttpBuiltinMiddleware` | `cors`, `compression`, `bodyParserMiddleware`, `securityHeadersMiddleware`, `requestIdMiddleware`, `requestLoggingMiddleware` |

## Политика на уровне метода через декораторы {#per-method-policy-via-decorators}

Декораторы методов (`@Auth`, `@RateLimit`, `@Cache`) **не** являются классами промежуточных обработчиков — они записывают метаданные `reflect-metadata` на сам метод (декоратор `Auth` в `decorators/core.ts`, `:805`, `:822`, сохраняя `METHOD_AUTH` / `METHOD_RATE_LIMIT` / `METHOD_CACHE`). Промежуточный обработчик аутентификации (а для WS/TCP — встроенный путь диспетчеризации) считывает эти метаданные и применяет политику:

```typescript
@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, window: 60_000 })
async dangerousOp() { /* … */ }
```

Ту же политику можно задать прямо в `@Public` (`@Public({ auth: { roles: ['admin'] }, rateLimit: { limit: 5, window: 60_000 } })`); отдельные декораторы просто позволяют визуально разделить аспекты.

В любом случае применение политики выполняется *внутри* шага аутентификации или ограничения частоты запросов в конвейере (либо встроенно в WS/TCP) — отдельного экземпляра промежуточного обработчика для каждого метода нет. Глобальный шаг берёт на себя основную работу (проверку токена, определение пользователя), а метаданные декоратора задают конкретную политику.

## Ограничение области действия на конкретные методы {#scoping-middleware-to-specific-methods}

Декоратора `@Skip` не существует. Чтобы ограничить (или исключить) промежуточный обработчик, используйте фильтры регистрации в `MiddlewareConfig` — `services` / `methods` (список строк или `RegExp`) и `condition`:

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

Встроенный промежуточный обработчик аутентификации (`createAuthMiddleware` / `NetronAuthMiddleware`) также принимает опции `skipServices` / `skipMethods` (`AuthMiddlewareOptions`), а любой промежуточный обработчик может установить `ctx.skipRemaining`, чтобы досрочно завершить оставшуюся часть своего этапа (это проверяется конвейером по `ctx.skipRemaining` в `MiddlewarePipeline`).

## Изменение запроса {#modifying-the-request}

Промежуточный обработчик может изменять `ctx.input` до вызова `next()` — например, для нормализации входных данных или добавления производных значений:

```typescript
const trim: MiddlewareFunction = async (ctx, next) => {
  if (Array.isArray(ctx.input)) {
    ctx.input = ctx.input.map(a => typeof a === 'string' ? a.trim() : a);
  }
  await next();
};
```

Изменяйте данные умеренно. Для правил содержимого лучше подходит валидация на уровне метода; промежуточные обработчики должны выполнять сквозные преобразования (нормализацию, обрезку пробелов, приведение к каноническому виду).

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

Это удобно для обёрток ответа (response envelopes), проставления версии и скрытия конфиденциальных полей.

## Перехват ошибок {#error-interception}

Ошибки диспетчеризации проявляются как исключения, выбрасываемые из `next()` (а также записываются в `ctx.error`). Распространённый шаблон:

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

Не подавляйте ошибки бесследно. Ошибки, скрытые промежуточным обработчиком, превращаются в тихие сбои; клиент получает успешный ответ без реального результата.

## Антипаттерны {#anti-patterns}

- **Вызов `next()` более одного раза.** Результат не определён. Некоторые промежуточные обработчики в цепочке выполнятся дважды; клиент может получить два ответа или некорректный ответ.
- **Пропуск `next()` по условию.** Если вы обходите вызов метода, вы обязаны сформировать возвращаемое значение. Такой обход подходит для кэширующего промежуточного обработчика (возврат значения из кэша); для защитных проверок (guards) вместо этого выбрасывайте ошибку.
- **Длительная асинхронная работа.** Каждый промежуточный обработчик увеличивает длительность вызова. Делайте обработчики быстрыми либо запускайте тяжёлую работу асинхронно после возврата из `next()` (например, асинхронное логирование).
- **Совместное использование состояния через глобальные переменные.** Используйте `ctx.metadata` — эти данные изолированы и привязаны к конкретному вызову.
