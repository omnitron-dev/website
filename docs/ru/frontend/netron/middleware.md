---
sidebar_position: 5
id: "ru/frontend/netron/middleware"
slug: "/ru/docs/frontend/netron/middleware"
title: "Промежуточное ПО"
description: "Трёхэтапный конвейер промежуточного ПО, встроенные решения и пользовательское промежуточное ПО."
locale: "ru"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "d075576522ac8521"
---

# Промежуточное ПО {#middleware}

Конвейер промежуточного ПО (middleware) выполняется вокруг каждого RPC-вызова — он отвечает за аутентификацию, логирование, замеры времени, преобразование ошибок, CSRF-защиту и пользовательские хуки. Конвейер состоит из трёх этапов с приоритизацией внутри каждого из них.

Промежуточное ПО в `@omnitron-dev/netron-browser` представляет собой **функции-фабрики, возвращающие `MiddlewareFunction`** — классов промежуточного ПО здесь нет. Вы регистрируете их в `HttpClient` или `WebSocketClient` (не в `NetronClient` — см. [Регистрация промежуточного ПО](#registering-middleware)).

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
| ----- | -------- | ---- | ------------ |
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | До транспортного вызова | Добавление заголовка аутентификации, добавление CSRF-токена, старт замера времени |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | После успешного транспортного вызова | Логирование или замер ответа, чтение заголовков ответа |
| `error` | `MiddlewareStage.ERROR` | После того как транспорт выбросил ошибку | Обновление токена и повторный запрос (аутентификация), преобразование ошибок |

Внутри этапа сначала выполняются обработчики с меньшим значением `priority` (по умолчанию `100`). `HttpClient` и `WebSocketClient` выполняют `PRE_REQUEST`, транспортный вызов, `POST_RESPONSE` и `ERROR` как **отдельные** проходы конвейера — промежуточное ПО этапа `PRE_REQUEST` не оборачивает сетевой запрос в `try { await next(); } catch`, а на этапе `ERROR` поле `ctx.error` уже заполнено, при этом `next()` не выбрасывает исключение (исключения, выброшенные внутри промежуточного ПО этапа `ERROR`, перехватываются `HttpClient`, чтобы сохранить исходную транспортную ошибку). В HTTP-транспорте промежуточное ПО этапа `ERROR`, сигнализирующее о необходимости повтора аутентификации, запускает ровно **одну** повторную отправку запроса, если сессия `auth:revision` не изменилась (см. [`createAuthErrorMiddleware`](#createautherrormiddleware)).

> Повторные попытки (retry), кэширование и circuit breaking **не** реализованы как промежуточное ПО в этом пакете — см. [Что не является промежуточным ПО](#not-middleware).

## Форма промежуточного ПО {#middleware-shape}

Промежуточное ПО — это обычная функция: `(ctx, next) => …`. Вызовите `await next()`, чтобы запустить остальную часть цепочки.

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

Конфигурация отдельного промежуточного ПО, передаваемая в `client.use(mw, config?, stage?)`, имеет тип `Partial<MiddlewareConfig>` (каждое поле, включая `name`, необязательно):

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

`client.use(middleware, config?, stage?)` регистрирует промежуточное ПО и возвращает `this` (поддерживается цепочка вызовов). Метод доступен в `HttpClient` и `WebSocketClient`. По умолчанию `stage` имеет значение `MiddlewareStage.PRE_REQUEST`.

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

Либо соберите конвейер заранее и передайте его при создании клиента. Опция `middleware` принимает **один** объект `IMiddlewareManager` (экземпляр `MiddlewarePipeline`) — **не массив**:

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

**`createClient()` / `NetronClient` не имеют опции `middleware`.** Высокоуровневый API `createClient()` / `NetronClient` **не** предоставляет опцию промежуточного ПО. Чтобы зарегистрировать промежуточное ПО, создайте `HttpClient` или `WebSocketClient` напрямую и используйте `.use(...)` (или опцию конвейера `middleware` выше).

## Встроенное промежуточное ПО {#built-in-middleware}

Большинство фабрик можно импортировать из корня пакета (`@omnitron-dev/netron-browser`). Два вспомогательных обработчика **ошибок** аутентификации находятся только в подпути `/middleware` — они отмечены отдельно.

### `createAuthMiddleware` {#createauthmiddleware}

Добавляет токен аутентификации к исходящим запросам на этапе **pre-request**. Параметр `tokenProvider` обязателен; всё остальное необязательно. Для cookie-режима T#176 можно передать стратегию `transport` (bearer / cookie / hybrid); если она не указана, bearer-транспорт синтезируется из устаревших опций `headerName` / `tokenPrefix`.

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

| Опция | По умолчанию | Примечания |
| ------ | ------- | ----- |
| `tokenProvider` | — | **Обязательно.** `{ getToken(): string \| null \| Promise<string \| null>; getTokenType?(): string }` |
| `transport` | bearer (синтезируется) | Стратегия `IClientTokenTransport`; режимы cookie/hybrid задают `credentials: 'include'` |
| `headerName` | `'Authorization'` | Устаревшая опция только для bearer; игнорируется, если передан `transport` |
| `tokenPrefix` | `'Bearer '` | Устаревшая опция только для bearer; игнорируется, если передан `transport` |
| `skipServices` | `[]` | Имена сервисов, которые нужно пропускать |
| `skipMethods` | `[]` | Пары `service.method`, которые нужно пропускать |

Вспомогательные провайдеры токенов:

- `SimpleTokenProvider(token | () => string | null)` — обёртка над статической строкой или функцией-геттером.
- `StorageTokenProvider(storage, key)` — чтение из `localStorage` / `sessionStorage`.

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> Импортируйте из **подпути `/middleware`** — `@omnitron-dev/netron-browser/middleware`. Эти два вспомогательных обработчика не реэкспортируются из корня пакета.

Промежуточное ПО этапа **error** для обработки сбоев аутентификации: при коде 401 оно проверяет, что `auth:revision` по-прежнему совпадает с `authClient.getSessionRevision()` как до, так и после `refreshToken()` (благодаря чему устаревший ответ 401 от предыдущей сессии никогда не сбросит более новую сессию и не выполнит повторный запрос в ней), и сигнализирует о необходимости повтора (HTTP-транспорт повторяет запрос один раз); коды 403 и 429 обрабатываются через колбэки (с использованием разобранного окна `retryAfterMs` / `Retry-After` при 429/503). Регистрируйте его на этапе `ERROR`.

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

| Опция | По умолчанию | Примечания |
| ------ | ------- | ----- |
| `authClient` | — | **Обязательно.** `AuthenticationClient`, используемый для обновления токена |
| `onSessionExpired` | — | Вызывается при 401, если обновление токена завершилось неудачей |
| `onAccessDenied` | — | Вызывается при 403 с аргументом `{ service, method, userId?, requiredPermissions?, details? }` |
| `onRateLimited` | — | Вызывается при 429 с параметром `retryAfter` в секундах |
| `maxRetries` | `1` | Максимальное число попыток обновления и повтора |
| `retryStatusCodes` | `[401]` | Коды состояния, запускающие обновление и повтор |
| `emitEvents` | `true` | Генерировать события в клиенте аутентификации |

Также существует сокращённый вариант:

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

Подпуть `/middleware` также экспортирует функции классификации ошибок `errorStatus(error)`, `isAuthError(error)` и `isRateLimitError(error)` (`errorStatus` и `isAuthError` также реэкспортируются из `@omnitron-dev/prism/netron`), а также константы имён событий `AuthErrorEvents`, генерируемых при `emitEvents: true`.

### `createLoggingMiddleware` {#createloggingmiddleware}

Логирует метаданные запросов, ответы или ошибки в зависимости от того, на каком этапе зарегистрировано промежуточное ПО. Поскольку `PRE_REQUEST`, отправка через транспорт, `POST_RESPONSE` и `ERROR` выполняются как отдельные проходы конвейера, регистрация на этапе `PRE_REQUEST` выполняет логирование до отправки (и не охватывает время выполнения транспорта); при необходимости регистрируйте отдельные обработчики или передавайте их на этапы `POST_RESPONSE` / `ERROR`.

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

| Опция | По умолчанию | Примечания |
| ------ | ------- | ----- |
| `logger` | `new ConsoleLogger()` | Любой `Logger` (`debug`/`info`/`warn`/`error`) |
| `requestLogLevel` | `'info'` | `LogLevel` |
| `responseLogLevel` | `'info'` | `LogLevel` |
| `errorLogLevel` | `'error'` | `LogLevel` |
| `logRequestPayload` | `false` | Включать `ctx.args` — избегайте в продакшене |
| `logResponsePayload` | `false` | Включать `ctx.response.data` |
| `skipServices` / `skipMethods` | `[]` | Списки исключений |

Также экспортируются: интерфейс `Logger`, класс `ConsoleLogger` и тип `LogLevel`.

### `createTimingMiddleware` {#createtimingmiddleware}

Измеряет время выполнения этапов промежуточного ПО через API `performance`, записывает метрики в коллектор и может отмечать медленные вызовы. Поскольку выполнение транспорта происходит между проходами `PRE_REQUEST` и `POST_RESPONSE`, а не внутри `next()` этапа `PRE_REQUEST`, используйте `ctx.timing.start` в обработчике `POST_RESPONSE` для измерения сквозной транспортной задержки.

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

| Опция | По умолчанию | Примечания |
| ------ | ------- | ----- |
| `collector` | — | `MetricsCollector`; предоставляется встроенный `InMemoryMetricsCollector` |
| `onMeasure` | — | `(metrics: PerformanceMetrics) => void` для каждого вызова |
| `slowThreshold` | — | Порог в мс для колбэка медленных вызовов |
| `onSlowRequest` | console.warn | Вызывается, когда `duration > slowThreshold` |
| `skipServices` / `skipMethods` | `[]` | Списки исключений |

Также экспортируются: типы `MetricsCollector` / `PerformanceMetrics` и `InMemoryMetricsCollector` (из корня пакета). Для наблюдения за создаваемыми записями `performance.measure` также предусмотрена функция `createPerformanceObserver(cb)`, которая экспортируется только из подпути `/middleware` (`@omnitron-dev/netron-browser/middleware`), а не из корня пакета.

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

Вспомогательное промежуточное ПО этапа **error**, которое нормализует ошибки к единой структуре `NormalizedError` и (опционально) сопоставляет коды с понятными пользователю сообщениями. Регистрируйте его на этапе `MiddlewareStage.ERROR` (обратите внимание, что `HttpClient` и `WebSocketClient` запускают `ERROR` как отдельный проход с уже заполненным `ctx.error`, а не выбрасывают исключение из `next()`, поэтому при написании собственного промежуточного ПО для этапа ошибок проверяйте `ctx.error` напрямую):

```typescript
import {
  createErrorTransformMiddleware,
  CommonErrorMessages,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser';

client.use(
  createErrorTransformMiddleware({
    errorMessages: CommonErrorMessages,
    includeStack:  false,
    onError: (normalized) => Sentry.captureException(normalized),
  }),
  undefined,
  MiddlewareStage.ERROR,
);
```

| Опция | По умолчанию | Примечания |
| ------ | ------- | ----- |
| `transformer` | `defaultErrorTransformer` | `(error, { service, method, transport }) => NormalizedError \| Error` |
| `onError` | — | Вызывается с нормализованной ошибкой |
| `includeStack` | `true` | Включать `error.stack` |
| `includeContext` | `true` | Включать `service` / `method` |
| `errorMessages` | `{}` | Словарь «код ошибки → сообщение» |
| `skipServices` / `skipMethods` | `[]` | Списки исключений |

Также экспортируются: `defaultErrorTransformer`, `CommonErrorMessages` и функции-предикаты `isRetryableError`, `isClientError`, `isServerError`.

### `createCsrfMiddleware` {#createcsrfmiddleware}

Промежуточное ПО этапа pre-request для аутентификации в cookie-режиме (T#176). Считывает CSRF-cookie и дублирует его в заголовке `X-CSRF-Token` (double-submit). Ничего не делает вне браузера или до установки cookie.

```typescript
import { createCsrfMiddleware } from '@omnitron-dev/netron-browser';

client.use(createCsrfMiddleware({
  // cookieName: 'omni_csrf',   // default
  // headerName: 'X-CSRF-Token', // default
  skipMethods: ['auth@1.0.0.signin', 'auth@1.0.0.refresh'],
}));
```

| Опция | По умолчанию | Примечания |
| ------ | ------- | ----- |
| `cookieName` | `'omni_csrf'` | Имя CSRF-cookie для чтения |
| `headerName` | `'X-CSRF-Token'` | Заголовок, в который дублируется значение |
| `skipMethods` | `[]` | Пары `service.method`, для которых сервер отключил проверку |

Регистрируйте это промежуточное ПО вместе с `createAuthMiddleware` при использовании cookie-транспорта токенов; в режиме bearer оно не требуется.

## Пользовательское промежуточное ПО {#custom-middleware}

Подойдёт любая функция `(ctx, next)`. Читайте и изменяйте `ctx.request.headers` до вызова `next()`; проверяйте `ctx.response` / `ctx.error` после него.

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

### Полезные паттерны {#useful-patterns}

**Пропуск транспорта при попадании в кэш** (установите `skipRemaining` и заполните `ctx.response`):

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

**Добавление тегов к ошибкам для Sentry** (регистрируйте на этапе `ERROR` и проверяйте `ctx.error` напрямую — транспортные ошибки передаются через `ctx.error`, а не выбрасываются из `next()`):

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

**Ограничение областью конкретных сервисов/методов** через конфигурацию (`methods` сопоставляется с коротким именем метода `ctx.method`, а не с `service.method`):

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /^(create|update|delete)$/,
});
```

## Правила упорядочивания {#ordering-rules}

Внутри этапа сначала выполняются обработчики с меньшим значением `priority` (по умолчанию `100`). Промежуточное ПО, ограниченное сервисом или методом, объединяется с глобальным промежуточным ПО, после чего весь набор повторно сортируется по приоритету. Типичный порядок:

| Этап | Приоритет | Промежуточное ПО | Назначение |
| ----- | -------- | ---------- | --- |
| pre-request | 10 | Auth | Добавление токена до транспортного вызова |
| pre-request | 20 | CSRF | Добавление CSRF-заголовка (cookie-режим) |
| pre-request | 30 | Timing (start) | Начало отсчёта времени вызова |
| pre-request | 50 | Tenant / context | Остальные атрибуты запроса |
| post-response | 30 | Logging | Итоговая запись в лог |
| post-response | 50 | Timing (record) | Фиксация задержки |
| error | 10 | Auth error handler | Обновление токена и повтор при 401 |
| error | 100 | Error transform | Нормализация выброшенной ошибки |
| error | 200 | Sentry | Отправка отчёта и повторный выброс ошибки |

## Что не является middleware {#not-middleware}

Некоторые возможности, которые *выглядят* как middleware, настраиваются
в других частях этого пакета — не ищите для них фабрики
middleware.

### Повторные попытки — опция `HttpClient` {#retry--an-httpclient-option}

Повторная отправка запросов **не** является middleware. Это встроенная
опция `HttpClient`: задайте `retry: true` и `maxRetries`, а каждый вызов,
допускающий повтор, пометьте флагом `{ idempotent: true }` (`HttpClient` никогда не повторяет
неидемпотентные вызовы автоматически). Задержка между попытками растёт экспоненциально
(`2^n × 1000ms`), учитывает заголовок HTTP `429` / `503` `Retry-After` (`retryAfterMs`)
и применяется **только к HTTP-транспорту**.

```typescript
const client = new HttpClient({
  url: 'https://api.example.com',
  retry: true,
  maxRetries: 3,   // default 3 when retry is enabled
});

// Only calls marked idempotent are retried on transient failures:
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

Полный список опций клиента см. в разделе [Браузерный клиент](./browser.md).

### Механизм circuit-breaking и кэширование — fluent-интерфейс HTTP {#circuit-breaking--caching--the-fluent-http-interface}

Механизм circuit-breaking и кэширование ответов находятся в **расширенном
fluent-интерфейсе HTTP** (`HttpRemotePeer` / `FluentInterface`,
тот же API, что и в `@omnitron-dev/netron-http-core`), а не в конвейере
middleware:

- **Кэширование** — `HttpCacheManager`, `CacheOptions` (а также
  fluent-построитель для отдельных вызовов `.cache({ ... })`).
- **Circuit breaking** — `CircuitBreakerOptions`.
- **Повторные попытки во fluent-интерфейсе** — `RetryOptions` с полем `attempts`
  (например, `.retry({ attempts: 3 })`). Обратите внимание, что это поле `attempts`
  относится именно к *fluent*-опции повтора — оно не связано с описанными выше
  опциями `retry`/`maxRetries` в `HttpClient`, и отдельного
  middleware для повторных попыток не существует.

Эти сущности экспортируются из корня пакета для расширенных сценариев использования
(`HttpCacheManager`, `RetryManager`, `FluentInterface`,
`CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`). Они
описаны в документации по fluent-интерфейсу, а не здесь.

## Лучшие практики {#best-practices}

- **Всегда используйте `await next()`.** Вызов без ожидания (fire-and-forget) нарушает порядок выполнения и
  приводит к потере ответа или ошибки.
- **Инициализируйте `ctx.request.headers` перед записью.** Оба свойства могут иметь значение
  `undefined` (`ctx.request ??= {}; ctx.request.headers ??= {}`).
- **Повторно выбрасывайте ошибку в middleware обработки ошибок**, если только вы действительно не восстанавливаете работу после сбоя —
  подавление ошибки скрывает неисправности.
- **Давайте имена своим middleware.** Значение `config.name` отображается в
  метриках конвейера для каждого middleware (`getMetrics()`).
- **Не логируйте полезную нагрузку в продакшене.** Держите `logRequestPayload`
  выключенным или используйте `skipServices` / `skipMethods` для чувствительных вызовов.

## См. также {#see-also}

- [Браузерный клиент](./browser.md) — опции `HttpClient`, включая `retry` / `maxRetries`
- [Аутентификация](./auth.md) — `AuthenticationClient`, транспорты токенов, режим cookie
- [Обработка ошибок](./errors.md) — типы и коды ошибок
- [Транспорты](./transports.md) — что именно оборачивают middleware
