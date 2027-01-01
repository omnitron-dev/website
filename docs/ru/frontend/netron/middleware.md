---
sidebar_position: 5
id: "ru/frontend/netron/middleware"
slug: "/ru/docs/frontend/netron/middleware"
title: "Промежуточное ПО"
description: "Трёхэтапный конвейер промежуточного ПО, встроенные модули, пользовательское промежуточное ПО."
locale: "ru"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "01f93642297bb9e7"
---

# Промежуточное ПО {#middleware}

Конвейер промежуточного ПО выполняется вокруг каждого вызова RPC —
аутентификация, логирование, замер времени, преобразование ошибок, CSRF, пользовательские хуки.
Три этапа с приоритетами внутри каждого из них.

Промежуточное ПО в `@omnitron-dev/netron-browser` представляет собой **фабричные
функции, которые возвращают `MiddlewareFunction`** — классов
промежуточного ПО здесь нет. Вы регистрируете их в `HttpClient` или
`WebSocketClient` (не в `NetronClient` — см.
[Регистрация промежуточного ПО](#registering-middleware)).

## Трёхэтапный конвейер {#three-stage-pipeline}

```mermaid
flowchart LR
  Inv["client.invoke(...)"] --> Pre[pre-request stage]
  Pre --> Send[transport.send]
  Send -- ok --> Post[post-response stage]
  Send -- throws --> Err[error stage]
  Post --> Out[return value]
  Err --> Out
```

| Этап | Константа | Когда выполняется | Типичные сценарии использования |
| ---- | --------- | ----------------- | ------------------------------- |
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | Перед вызовом транспорта | Добавление заголовка авторизации, добавление CSRF-токена, запуск замера времени |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | После успешного вызова транспорта | Логирование/замер ответа, чтение заголовков ответа |
| `error` | `MiddlewareStage.ERROR` | После выброса исключения транспортом | Обновление токена и повторный запрос (авторизация), преобразование ошибок |

Внутри этапа обработчики с меньшим значением `priority` выполняются раньше (по умолчанию `100`). `HttpClient` и
`WebSocketClient` выполняют `PRE_REQUEST`, транспортный вызов, `POST_RESPONSE`
и `ERROR` как **отдельные** проходы конвейера — middleware этапа `PRE_REQUEST` не
оборачивает сетевой запрос в `try { await next(); } catch`, а на этапе
`ERROR` поле `ctx.error` уже заполнено, при этом `next()` не выбрасывает исключение
(исключения, выброшенные внутри middleware этапа `ERROR`, перехватываются `HttpClient`, чтобы
сохранить исходную ошибку транспорта). В HTTP-транспорте middleware этапа `ERROR`, сигнализирующее о повторе авторизации,
инициирует не более **одной** повторной отправки запроса, если сессия `auth:revision`
не изменилась **и** либо сервер вернул явную пред-RPC-обёртку Titan
401 (без `id`, `success` или `data`), либо вызов был помечен как
`idempotent: true`. Пустой ответ HTTP 401 или ошибка RPC требуют
`idempotent: true`, а ошибка, выброшенная в middleware этапа `POST_RESPONSE`, никогда не
повторяет успешный RPC-вызов (см.
[`createAuthErrorMiddleware`](#createautherrormiddleware)).

> Повторные попытки, кэширование и автоматическое размыкание цепи (circuit-breaking) **не** являются промежуточным ПО в
> этом пакете — см. [Что не относится к промежуточному ПО](#not-middleware).

## Формат промежуточного ПО {#middleware-shape}

Промежуточное ПО — это обычная функция: `(ctx, next) => …`. Вызовите
`await next()`, чтобы запустить остальную часть цепочки.

```typescript
import type {
  MiddlewareFunction,
  ClientMiddlewareContext,
} from '@omnitron-dev/netron-browser';

// type MiddlewareFunction =
//   (ctx: ClientMiddlewareContext, next: () => Promise<void>)
//     => Promise<void> | void;

const myMiddleware: MiddlewareFunction = async (ctx, next) => {
  // ...before
  await next();
  // ...after
};
```

Контекст (`ClientMiddlewareContext`):

```typescript
interface ClientMiddlewareContext {
  service: string;
  method: string;
  args: any[];

  request?: {
    headers?: Record<string, string>;
    timeout?: number;
    metadata?: Record<string, any>;
    credentials?: RequestCredentials; // cookie/hybrid mode → 'include'
  };

  response?: {
    data?: any;
    headers?: Record<string, string>;
    metadata?: Record<string, any>;
  };

  error?: Error;                       // populated in the error stage

  timing: {
    start: number;
    end?: number;
    middlewareTimes: Map<string, number>;
  };

  metadata: Map<string, any>;          // shared state across middleware
  skipRemaining?: boolean;             // set to short-circuit the chain
  transport: 'http' | 'websocket';
}
```

Конфигурация для отдельного middleware, передаваемая в `client.use(mw, config?, stage?)`, имеет тип
`Partial<MiddlewareConfig>` (все поля, включая `name`, необязательны):

```typescript
interface MiddlewareConfig {
  name: string;                                       // for metrics/debug
  priority?: number;                                  // default 100; lower runs first
  condition?: (ctx: ClientMiddlewareContext) => boolean;
  onError?: (error: Error, ctx: ClientMiddlewareContext) => void;
  services?: string[] | RegExp;                       // restrict to services
  methods?: string[] | RegExp;                        // restrict to methods
}
```

## Регистрация промежуточного ПО {#registering-middleware}

`client.use(middleware, config?, stage?)` регистрирует промежуточное ПО
и возвращает `this` (поддерживается цепочка вызовов). Доступно в `HttpClient` и
`WebSocketClient`. По умолчанию `stage` равен
`MiddlewareStage.PRE_REQUEST`.

```typescript
import { HttpClient } from '@omnitron-dev/netron-browser/client';
import {
  createAuthMiddleware,
  createLoggingMiddleware,
  StorageTokenProvider,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser';

const client = new HttpClient({ url: 'https://api.example.com' });

client
  .use(createAuthMiddleware({
    tokenProvider: new StorageTokenProvider(localStorage, 'token'),
  }))
  .use(createLoggingMiddleware({ logRequestPayload: true }));
```

Либо соберите конвейер заранее и передайте его при создании. Параметр `middleware`
представляет собой **один** объект `IMiddlewareManager` (экземпляр `MiddlewarePipeline`) — **а не массив**:

```typescript
import {
  MiddlewarePipeline,
  createLoggingMiddleware,
  createTimingMiddleware,
} from '@omnitron-dev/netron-browser';

const pipeline = new MiddlewarePipeline();
pipeline.use(createLoggingMiddleware());
pipeline.use(createTimingMiddleware());

const client = new HttpClient({
  url: 'https://api.example.com',
  middleware: pipeline,
});
```

**У `createClient()` / `NetronClient` нет параметра `middleware`.** Высокоуровневый
API `createClient()` / `NetronClient` **не** предоставляет параметра
`middleware`. Чтобы зарегистрировать промежуточное ПО, создайте
`HttpClient` или `WebSocketClient` напрямую и используйте `.use(...)` (или
параметр конвейера `middleware` выше).

## Встроенное промежуточное ПО {#built-in-middleware}

Большинство фабрик можно импортировать из корня пакета
(`@omnitron-dev/netron-browser`). Два вспомогательных обработчика **ошибок** авторизации
находятся только в подпути `/middleware` — это отмечено в соответствующих разделах.

### `createAuthMiddleware` {#createauthmiddleware}

Прикрепляет токен аутентификации к исходящим запросам на этапе **pre-request**.
Параметр `tokenProvider` обязателен; всё остальное необязательно.
Стратегия `transport` (bearer / cookie / hybrid) может быть передана
для cookie-режима T#176; если она не указана, на основе устаревших параметров `headerName` / `tokenPrefix` синтезируется bearer-транспорт.

```typescript
import {
  createAuthMiddleware,
  StorageTokenProvider,
  SimpleTokenProvider,
} from '@omnitron-dev/netron-browser';

client.use(createAuthMiddleware({
  tokenProvider: new StorageTokenProvider(localStorage, 'access_token'),
  // headerName:  'Authorization',  // default
  // tokenPrefix: 'Bearer ',        // default
  skipServices: ['public'],
  skipMethods:  ['auth@1.0.0.signin'],
}));
```

| Параметр | По умолчанию | Примечания |
| -------- | ------------ | ---------- |
| `tokenProvider` | — | **Обязательный.** `{ getToken(): string \| null \| Promise<string \| null>; getTokenType?(): string }` |
| `transport` | bearer (синтезированный) | Стратегия `IClientTokenTransport`; для cookie/hybrid устанавливает `credentials: 'include'` |
| `headerName` | `'Authorization'` | Устаревший параметр только для bearer; игнорируется при передаче `transport` |
| `tokenPrefix` | `'Bearer '` | Устаревший параметр только для bearer; игнорируется при передаче `transport` |
| `skipServices` | `[]` | Имена сервисов, которые нужно пропустить |
| `skipMethods` | `[]` | Пары `service.method`, которые нужно пропустить |

Вспомогательные классы провайдера токенов:

- `SimpleTokenProvider(token | () => string | null)` — обёртка над
  статической строкой или функцией-геттером.
- `StorageTokenProvider(storage, key)` — чтение из
  `localStorage` / `sessionStorage`.

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> Импортируйте из **подпути `/middleware`** —
> `@omnitron-dev/netron-browser/middleware`. Эти два вспомогательных модуля
> не реэкспортируются из корня пакета.

Промежуточное ПО этапа **error**, обрабатывающее сбои аутентификации: при коде 401
оно проверяет, что `auth:revision` по-прежнему совпадает с `authClient.getSessionRevision()`
как до, так и после вызова `refreshToken()` (благодаря чему устаревшая ошибка 401 от предыдущей сессии
никогда не очистит и не перезапустит запрос в новой сессии), и сигнализирует о повторе. HTTP-транспорт
повторяет отправку один раз только в том случае, если сбой представлял собой явную пред-RPC-обёртку Titan 401
или вызов имеет флаг `idempotent: true` (пустые ответы HTTP 401
и ошибки RPC требуют `idempotent: true`, а сбои `POST_RESPONSE` никогда не
повторяют уже выполненный вызов). Код 403 вызывает `onAccessDenied`, а 429 вызывает
`onRateLimited` (читая `error.details?.retryAfter` в секундах или
`ctx.response?.headers?.['retry-after']`, по умолчанию `60` с; не срабатывает
при `503` и не читает `error.retryAfterMs`). Регистрируйте его на этапе `ERROR`.

```typescript
import { AuthenticationClient } from '@omnitron-dev/netron-browser';
import {
  createAuthErrorMiddleware,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser/middleware';

const authClient = new AuthenticationClient({ autoRefresh: true });

client.use(
  createAuthErrorMiddleware({
    authClient,
    onSessionExpired: () => { window.location.href = '/login'; },
    onAccessDenied:   (details) => showNotification(details),
    onRateLimited:    (retryAfter) => warn(`Retry after ${retryAfter}s`),
    maxRetries: 1,
  }),
  { name: 'auth-error-handler', priority: 10 },
  MiddlewareStage.ERROR,
);
```

| Параметр | По умолчанию | Примечания |
| -------- | ------------ | ---------- |
| `authClient` | — | **Обязательный.** `AuthenticationClient`, используемый для обновления токена |
| `onSessionExpired` | — | Вызывается при 401, если обновление не удалось |
| `onAccessDenied` | — | Вызывается при 403 с `{ service, method, userId?, requiredPermissions?, details? }` |
| `onRateLimited` | — | Вызывается при 429 со значением `retryAfter` в секундах |
| `maxRetries` | `1` | Максимальное число попыток обновления и повтора |
| `retryStatusCodes` | `[401]` | Коды состояния, запускающие обновление и повтор |
| `emitEvents` | `true` | Генерировать события в клиенте аутентификации |

Также существует сокращённая версия:

```typescript
import { createSimpleAuthErrorMiddleware } from '@omnitron-dev/netron-browser/middleware';

client.use(
  createSimpleAuthErrorMiddleware(authClient, {
    onSessionExpired: () => { window.location.href = '/login'; },
  }),
  undefined,
  MiddlewareStage.ERROR,
);
```

Подпуть `/middleware` также экспортирует функции классификации
`errorStatus(error)` (которая проверяет `TitanError.responseStatus` до сопоставленного
`httpStatus`), `isAuthError(error)` и `isRateLimitError(error)`
(`errorStatus` и `isAuthError` также реэкспортируются из
`@omnitron-dev/prism/netron`), а также константы имён событий `AuthErrorEvents`,
генерируемых при `emitEvents: true`.

### `createLoggingMiddleware` {#createloggingmiddleware}

Логирует метаданные запроса, ответы или ошибки в зависимости от этапа, на котором
зарегистрировано. Поскольку `PRE_REQUEST`, отправка через транспорт, `POST_RESPONSE` и
`ERROR` выполняются как отдельные проходы конвейера, регистрация на этапе `PRE_REQUEST` записывает лог
до передачи по сети (и не охватывает задержку транспорта); при необходимости зарегистрируйте отдельные
обработчики или передайте его на этапы `POST_RESPONSE` / `ERROR`.

```typescript
import {
  createLoggingMiddleware,
  ConsoleLogger,
} from '@omnitron-dev/netron-browser';

client.use(createLoggingMiddleware({
  logger: new ConsoleLogger('[netron]'),
  logRequestPayload:  true,
  logResponsePayload: false,
}));
```

| Параметр | По умолчанию | Примечания |
| -------- | ------------ | ---------- |
| `logger` | `new ConsoleLogger()` | Любой `Logger` (`debug`/`info`/`warn`/`error`) |
| `requestLogLevel` | `'info'` | `LogLevel` |
| `responseLogLevel` | `'info'` | `LogLevel` |
| `errorLogLevel` | `'error'` | `LogLevel` |
| `logRequestPayload` | `false` | Включать `ctx.args` — избегайте в production |
| `logResponsePayload` | `false` | Включать `ctx.response.data` |
| `skipServices` / `skipMethods` | `[]` | Списки исключений |

Также экспортируются: интерфейс `Logger`, класс `ConsoleLogger` и
тип `LogLevel`.

### `createTimingMiddleware` {#createtimingmiddleware}

Измеряет выполнение этапа промежуточного ПО через API `performance`, записывает данные в
сборщик метрик и может отмечать медленные вызовы. Поскольку транспортный вызов выполняется между
проходами `PRE_REQUEST` и `POST_RESPONSE`, а не внутри `next()` этапа `PRE_REQUEST`,
используйте `ctx.timing.start` в обработчике `POST_RESPONSE` при замере
сквозной задержки транспорта.

```typescript
import {
  createTimingMiddleware,
  InMemoryMetricsCollector,
} from '@omnitron-dev/netron-browser';

const collector = new InMemoryMetricsCollector(1000);

client.use(createTimingMiddleware({
  collector,
  slowThreshold: 1000,
  onSlowRequest: (m) => console.warn('slow', m.service, m.method, m.duration),
  onMeasure:     (m) => analytics.record(m),
}));

collector.getAverageDuration('users', 'findById');
collector.getSlowestCalls(10);
```

| Параметр | По умолчанию | Примечания |
| -------- | ------------ | ---------- |
| `collector` | — | `MetricsCollector`; предоставляется `InMemoryMetricsCollector` |
| `onMeasure` | — | `(metrics: PerformanceMetrics) => void` для каждого вызова |
| `slowThreshold` | — | Порог в мс для обратного вызова медленных запросов |
| `onSlowRequest` | console.warn | Вызывается при `duration > slowThreshold` |
| `skipServices` / `skipMethods` | `[]` | Списки исключений |

Также экспортируются: типы `MetricsCollector` / `PerformanceMetrics` и
`InMemoryMetricsCollector` (из корня пакета). Для наблюдения за создаваемыми
записями `performance.measure` также существует `createPerformanceObserver(cb)`,
который экспортируется только из подпути `/middleware`
(`@omnitron-dev/netron-browser/middleware`), а не из корня пакета.

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

Вспомогательный модуль в стиле обёртки, который нормализует ошибки, выброшенные внутри `try { return await next(); } catch (error)`, к единому формату `NormalizedError` и (опционально) сопоставляет коды с понятными пользователю сообщениями.

:::warning{title="Только для конвейеров в стиле обёртки"}
`createErrorTransformMiddleware` перехватывает ошибки, выброшенные `next()`, и **не** читает `ctx.error`. Поскольку `HttpClient` и `WebSocketClient` выполняют `MiddlewareStage.ERROR` как отдельный проход с уже заполненным `ctx.error` (отбрасывая ошибки, выброшенные обработчиками `ERROR`, и повторно выбрасывая исходную ошибку транспорта), регистрация `createErrorTransformMiddleware` в `HttpClient` или `WebSocketClient` не даёт никакого эффекта. В этих клиентах напишите обработчик `MiddlewareStage.ERROR`, который читает `ctx.error` напрямую (например, для отправки отчёта в Sentry), и вызовите `defaultErrorTransformer(ctx.error, { service: ctx.service, method: ctx.method, transport: ctx.transport })`.
:::

```typescript
import {
  defaultErrorTransformer,
  CommonErrorMessages,
  MiddlewareStage,
  type MiddlewareFunction,
} from '@omnitron-dev/netron-browser';

const reportNormalizedError: MiddlewareFunction = async (ctx, next) => {
  if (ctx.error) {
    const normalized = defaultErrorTransformer(ctx.error, {
      service: ctx.service,
      method: ctx.method,
      transport: ctx.transport,
    });
    Sentry.captureException(normalized);
  }
  await next();
};

client.use(reportNormalizedError, { name: 'error-report', priority: 100 }, MiddlewareStage.ERROR);
```

| Параметр | По умолчанию | Примечания |
| -------- | ------------ | ---------- |
| `transformer` | `defaultErrorTransformer` | `(error, { service, method, transport }) => NormalizedError \| Error` |
| `onError` | — | Вызывается с нормализованной ошибкой |
| `includeStack` | `true` | Включать `error.stack` |
| `includeContext` | `true` | Включать `service` / `method` |
| `errorMessages` | `{}` | Словарь соответствия код ошибки → сообщение |
| `skipServices` / `skipMethods` | `[]` | Списки исключений |

Также экспортируются: `defaultErrorTransformer`, `CommonErrorMessages`
и защитники типов `isRetryableError`, `isClientError`,
`isServerError`.

### `createCsrfMiddleware` {#createcsrfmiddleware}

Промежуточное ПО этапа pre-request для cookie-режима аутентификации (T#176). Считывает
CSRF-cookie и дублирует его в заголовке `X-CSRF-Token`
(double-submit). Ничего не делает вне браузера или до установки cookie.

```typescript
import { createCsrfMiddleware } from '@omnitron-dev/netron-browser';

client.use(createCsrfMiddleware({
  // cookieName: 'omni_csrf',   // default
  // headerName: 'X-CSRF-Token', // default
  skipMethods: ['auth@1.0.0.signin', 'auth@1.0.0.refresh'],
}));
```

| Параметр | По умолчанию | Примечания |
| -------- | ------------ | ---------- |
| `cookieName` | `'omni_csrf'` | CSRF-cookie для чтения |
| `headerName` | `'X-CSRF-Token'` | Заголовок для дублирования значения |
| `skipMethods` | `[]` | Пары `service.method`, для которых сервер сделал исключение |

Регистрируйте это промежуточное ПО вместе с `createAuthMiddleware` при использовании
cookie-транспорта токенов; в режиме bearer оно не требуется.

## Пользовательское промежуточное ПО {#custom-middleware}

Подойдёт любая функция `(ctx, next)`. Читайте и изменяйте `ctx.request.headers`
до `next()`; проверяйте `ctx.response` / `ctx.error` после.

```typescript
import type { MiddlewareFunction } from '@omnitron-dev/netron-browser';

const tenantMiddleware: MiddlewareFunction = async (ctx, next) => {
  if (!ctx.request) ctx.request = {};
  if (!ctx.request.headers) ctx.request.headers = {};
  ctx.request.headers['X-Tenant-ID'] = getCurrentTenant();
  await next();
};

client.use(tenantMiddleware, { name: 'tenant', priority: 50 });
```

### Полезные шаблоны {#useful-patterns}

**Пропуск транспорта при попадании в кэш** (установите `skipRemaining` и
заполните `ctx.response`):

```typescript
const cacheReadMiddleware: MiddlewareFunction = async (ctx, next) => {
  const key = `${ctx.service}.${ctx.method}:${JSON.stringify(ctx.args)}`;
  const hit = memoryCache.get(key);
  if (hit !== undefined) {
    ctx.response = { data: hit };
    ctx.skipRemaining = true;     // short-circuits the chain
    return;                        // do not call next()
  }
  await next();
};
```

**Добавление тегов к ошибкам для Sentry** (зарегистрируйте на этапе `ERROR` и проверяйте
`ctx.error` напрямую — ошибки транспорта передаются через `ctx.error`, а не
выбрасываются из `next()`):

```typescript
import { MiddlewareStage } from '@omnitron-dev/netron-browser';

const sentryMiddleware: MiddlewareFunction = async (ctx, next) => {
  if (ctx.error) {
    Sentry.withScope((scope) => {
      scope.setTag('rpc.service', ctx.service);
      scope.setTag('rpc.method',  ctx.method);
      scope.setContext('rpc', { args: ctx.args });
      Sentry.captureException(ctx.error);
    });
  }
  await next();
};

client.use(sentryMiddleware, { name: 'sentry', priority: 200 }, MiddlewareStage.ERROR);
```

**Ограничение конкретными сервисами/методами** через конфигурацию (`methods` сопоставляется с
чистым именем метода `ctx.method`, а не `service.method`):

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /^(create|update|delete)$/,
});
```

## Правила упорядочивания {#ordering-rules}

Внутри этапа первыми выполняются middleware с меньшим значением `priority` (по умолчанию `100`).
Middleware уровня сервиса и метода объединяются с глобальными
middleware, и весь набор повторно сортируется по приоритету. Типичный
порядок выполнения:

| Этап | Приоритет | Middleware | Зачем |
| ----- | -------- | ---------- | --- |
| pre-request | 10 | Auth | Прикрепить токен перед передачей в транспорт |
| pre-request | 20 | CSRF | Добавить заголовок CSRF (режим cookie) |
| pre-request | 30 | Timing (start) | Зафиксировать начало вызова |
| pre-request | 50 | Tenant / context | Остальные атрибуты запроса |
| post-response | 30 | Logging | Итоговое логирование |
| post-response | 50 | Timing (record) | Записать задержку |
| error | 10 | Auth error handler | Обновить токен и повторить при 401 |
| error | 100 | Error transform | Нормализовать выброшенную ошибку |
| error | 200 | Sentry | Отправить отчёт и повторно выбросить ошибку |

## Что не является middleware {#not-middleware}

Некоторые возможности, которые *выглядят* как middleware, настраиваются
в другом месте этого пакета — не ищите для них фабрики middleware.

### Повторные попытки — параметр `HttpClient` {#retry--an-httpclient-option}

Повторная отправка запросов — это **не** middleware. Это встроенный
параметр `HttpClient`: задайте `retry: true` и `maxRetries`, а также пометьте каждый
допускающий повтор вызов флагом `{ idempotent: true }` (`HttpClient` никогда не повторяет
неидемпотентный вызов автоматически). `HttpClient` повторяет **только сбои `fetch()`
на уровне сети** с экспоненциальной задержкой (`Math.min(2 ** attempt * 1000, 30_000)` мс);
он не повторяет ответы HTTP `429`/`503` и не учитывает `retryAfterMs`. Для
повторных попыток с учётом статусов `429`/`503` и минимальной задержки `Retry-After` (`retryAfterMs`) используйте
fluent-интерфейс HTTP (`RetryManager` / `.retry({ ... })`), описанный ниже.

```typescript
const client = new HttpClient({
  url: 'https://api.example.com',
  retry: true,
  maxRetries: 3,   // default 3 when retry is enabled
});

// Only calls marked idempotent are retried on transient failures:
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

Полный список параметров клиента смотрите в разделе [Клиент для браузера](./browser.md).

### Предохранитель (circuit breaker) и кэширование — fluent-интерфейс HTTP {#circuit-breaking--caching--the-fluent-http-interface}

Механизм circuit-breaking и кэширование ответов находятся в **расширенном
fluent-интерфейсе HTTP** (`HttpRemotePeer` / `FluentInterface`,
тот же программный интерфейс, что и в `@omnitron-dev/netron-http-core`), а не в
конвейере middleware:

- **Кэширование** — `HttpCacheManager`, `CacheOptions` (и построитель
  `.cache({ ... })` во fluent-интерфейсе для отдельных вызовов).
- **Circuit breaking** — `CircuitBreakerOptions`.
- **Повторные попытки во fluent-интерфейсе** — `RetryOptions` с полем `attempts`
  (например, `.retry({ attempts: 3 })`). Обратите внимание, что поле `attempts` — это
  параметр повторных попыток именно *fluent-интерфейса*: оно не связано с
  параметрами `retry`/`maxRetries` в `HttpClient` выше, а отдельного
  middleware для повторных попыток не существует.

Эти сущности экспортируются из корня пакета для расширенного использования
(`HttpCacheManager`, `RetryManager`, `FluentInterface`,
`CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`). Они
документированы в разделе fluent-интерфейса, а не здесь.

## Рекомендации {#best-practices}

- **Всегда вызывайте `await next()`.** Запуск без ожидания (fire-and-forget) нарушает порядок выполнения и
  приводит к потере ответа или ошибки.
- **Инициализируйте `ctx.request.headers` перед записью.** Оба свойства могут иметь значение
  `undefined` (`ctx.request ??= {}; ctx.request.headers ??= {}`).
- **Отслеживайте `ctx.error` на этапе `MiddlewareStage.ERROR`, не рассчитывая на подмену ошибки.**
  `HttpClient` и `WebSocketClient` отбрасывают ошибки, выброшенные middleware на этапе `ERROR`,
  и после завершения этапа повторно выбрасывают исходную транспортную ошибку.
- **Давайте имена своим middleware.** Значение `config.name` отображается в
  метриках конвейера для каждого middleware (`getMetrics()`).
- **Не логируйте полезную нагрузку в продакшене.** Держите `logRequestPayload`
  отключённым или используйте `skipServices` / `skipMethods` для конфиденциальных вызовов.

## Смотрите также {#see-also}

- [Клиент для браузера](./browser.md) — параметры `HttpClient`, включая `retry` и `maxRetries`
- [Аутентификация](./auth.md) — `AuthenticationClient`, транспорты токенов, режим cookie
- [Обработка ошибок](./errors.md) — типы и коды ошибок
- [Транспорты](./transports.md) — что именно оборачивают middleware
