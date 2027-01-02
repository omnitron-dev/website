---
sidebar_position: 5
id: "ru/frontend/netron/middleware"
slug: "/ru/docs/frontend/netron/middleware"
title: "Промежуточное ПО (Middleware)"
description: "Трёхэтапный конвейер middleware, встроенные и пользовательские обработчики."
locale: "ru"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "763816b799882ae3"
---

# Промежуточное ПО (Middleware) {#middleware}

Конвейер middleware выполняется вокруг каждого вызова RPC — он отвечает
за аутентификацию, логирование, замер времени, преобразование ошибок, CSRF и пользовательские хуки.
В конвейере три этапа, с приоритизацией внутри каждого из них.

Middleware в `@omnitron-dev/netron-browser` представляют собой **фабричные
функции, возвращающие `MiddlewareFunction`** — классов middleware здесь
нет. Вы регистрируете их на `HttpClient` или `WebSocketClient` (не на
`NetronClient` — подробнее см. в разделе
[Регистрация middleware](#registering-middleware)).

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

| Этап | Константа | Когда выполняется | Типичные сценарии |
| ---- | --------- | ----------------- | ----------------- |
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | Перед вызовом транспорта | Добавление заголовка авторизации, добавление CSRF-токена, старт замера времени |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | После успешного вызова транспорта | Логирование и измерение ответа, чтение заголовков ответа |
| `error` | `MiddlewareStage.ERROR` | После выброса исключения транспортом | Обновление токена и повторный запрос (аутентификация), преобразование ошибок |

Внутри этапа обработчик с меньшим значением `priority` выполняется первым (по умолчанию `100`). `HttpClient` и
`WebSocketClient` выполняют `PRE_REQUEST`, транспортный вызов, `POST_RESPONSE`
и `ERROR` как **отдельные** проходы конвейера — middleware этапа `PRE_REQUEST` не
оборачивает сетевой запрос в `try { await next(); } catch`, а на этапе
`ERROR` поле `ctx.error` уже заполнено, при этом `next()` не выбрасывает исключение
(исключения, выброшенные внутри middleware этапа `ERROR`, перехватываются в `HttpClient`, чтобы
сохранить исходную ошибку транспорта). В HTTP-транспорте middleware этапа `ERROR`, сигнализирующее о повторе аутентификации,
запускает не более **одной** повторной отправки запроса, если сессия `auth:revision`
не изменилась **и** сервер вернул явную конвертную ошибку Titan 401 до RPC (без `id`, `success` и `data`) либо вызов был помечен как
`idempotent: true`. Пустой ответ HTTP 401 или сбой RPC требует
`idempotent: true`, а ошибка, выброшенная в middleware этапа `POST_RESPONSE`, никогда
не повторяет успешный RPC (см.
[`createAuthErrorMiddleware`](#createautherrormiddleware)).

> Повторные попытки (retry), кэширование и circuit-breaking в этом пакете **не**
> реализованы как middleware — см. [Что не является middleware](#not-middleware).

## Форма middleware {#middleware-shape}

Middleware — это обычная функция: `(ctx, next) => …`. Вызовите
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

Конфигурация конкретного middleware, передаваемая в `client.use(mw, config?, stage?)`, имеет тип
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

## Регистрация middleware {#registering-middleware}

Метод `client.use(middleware, config?, stage?)` регистрирует middleware
и возвращает `this` (поддерживает цепочку вызовов). Доступен в `HttpClient` и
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

Либо можно собрать конвейер заранее и передать его при создании. Опция `middleware`
принимает **один** экземпляр `IMiddlewareManager` (экземпляр `MiddlewarePipeline`) —
**не массив**:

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

**У `createClient()` / `NetronClient` нет опции middleware.** Высокоуровневый
API `createClient()` / `NetronClient` **не** предоставляет опции
middleware. Чтобы зарегистрировать middleware, создайте
`HttpClient` или `WebSocketClient` напрямую и используйте `.use(...)` (или
опцию конвейера `middleware`, показанную выше).

## Встроенные middleware {#built-in-middleware}

Большинство фабрик можно импортировать из корня пакета
(`@omnitron-dev/netron-browser`). Два вспомогательных средства для **ошибок** аутентификации
расположены только в подпути `/middleware` — это отмечено далее в тексте.

### `createAuthMiddleware` {#createauthmiddleware}

Добавляет токен аутентификации к исходящим запросам на этапе **pre-request**.
Параметр `tokenProvider` обязателен; все остальные необязательны.
Для режима cookie (T#176) можно передать стратегию `transport`
(bearer / cookie / hybrid); если она не указана, bearer-транспорт
синтезируется из устаревших опций `headerName` / `tokenPrefix`.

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
| ----- | ------------ | ---------- |
| `tokenProvider` | — | **Обязательно.** `{ getToken(): string \| null \| Promise<string \| null>; getTokenType?(): string }` |
| `transport` | bearer (синтезируется) | Стратегия `IClientTokenTransport`; cookie/hybrid устанавливают `credentials: 'include'` |
| `headerName` | `'Authorization'` | Устаревшая опция только для bearer; игнорируется при передаче `transport` |
| `tokenPrefix` | `'Bearer '` | Устаревшая опция только для bearer; игнорируется при передаче `transport` |
| `skipServices` | `[]` | Имена сервисов, которые нужно пропускать |
| `skipMethods` | `[]` | Пары `service.method`, которые нужно пропускать |

Помощники для провайдера токенов:

- `SimpleTokenProvider(token | () => string | null)` — обёртка над
  статической строкой или функцией-геттером.
- `StorageTokenProvider(storage, key)` — чтение из
  `localStorage` / `sessionStorage`.

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> Импортируйте из **подпути `/middleware`** —
> `@omnitron-dev/netron-browser/middleware`. Эти два помощника
> не реэкспортируются из корня пакета.

Middleware этапа **error**, обрабатывающее сбои аутентификации: при коде 401
оно проверяет, что `auth:revision` по-прежнему совпадает с `authClient.getSessionRevision()`
как до, так и после `refreshToken()` (поэтому устаревший ответ 401 из прошлой сессии
никогда не сбросит и не повторит запрос в новой сессии), и сигнализирует о повторе. HTTP-транспорт
выполняет повторную отправку только один раз и лишь в том случае, если сбой был явной конвертной ошибкой Titan 401 до RPC
или у вызова указано `idempotent: true` (пустые ответы HTTP 401
и ошибки RPC требуют `idempotent: true`, а сбои на этапе `POST_RESPONSE` никогда
не повторяют уже выполненный вызов). Код 403 вызывает `onAccessDenied`, а 429 вызывает
`onRateLimited` (читая `error.details?.retryAfter` в секундах или
`ctx.response?.headers?.['retry-after']`, по умолчанию `60` с; не срабатывает
на `503` и не читает `error.retryAfterMs`). Регистрируйте его на этапе `ERROR`.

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
| ----- | ------------ | ---------- |
| `authClient` | — | **Обязательно.** `AuthenticationClient`, используемый для обновления токена |
| `onSessionExpired` | — | Вызывается при 401, если обновление токена не удалось |
| `onAccessDenied` | — | Вызывается при 403 с `{ service, method, userId?, requiredPermissions?, details? }` |
| `onRateLimited` | — | Вызывается при 429 со значением `retryAfter` в секундах |
| `maxRetries` | `1` | Максимум попыток обновления токена и повтора |
| `retryStatusCodes` | `[401]` | Коды, запускающие обновление и повторный запрос |
| `emitEvents` | `true` | Отправлять события в клиент аутентификации |

Также есть сокращённый вариант:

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
`errorStatus(error)` (которая проверяет `TitanError.responseStatus` перед сопоставленным
`httpStatus`), `isAuthError(error)` и `isRateLimitError(error)`
(`errorStatus` и `isAuthError` также реэкспортируются из
`@omnitron-dev/prism/netron`), а также константы имён событий `AuthErrorEvents`,
генерируемые при `emitEvents: true`.

### `createLoggingMiddleware` {#createloggingmiddleware}

Логирует метаданные запросов и ответы с помощью обёртки вокруг `next()` (`try { await
next(); } catch ...`). Поскольку `PRE_REQUEST`, отправка по транспорту,
`POST_RESPONSE` и `ERROR` выполняются как отдельные проходы конвейера, регистрация в
`PRE_REQUEST` логирует до передачи (и не охватывает задержку транспорта)
и перехватывает только ошибки, выброшенные нижележащими middleware в том же проходе
— оно никогда не читает `ctx.error`. Чтобы логировать ошибки транспорта или RPC в
`MiddlewareStage.ERROR`, зарегистрируйте собственное middleware ошибок, которое обращается к
`ctx.error` напрямую.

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
| ----- | ------------ | ---------- |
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

Измеряет время выполнения этапа middleware через `performance` API, записывает данные в
сборщик метрик и может отмечать медленные вызовы. Поскольку выполнение транспорта происходит между
проходами `PRE_REQUEST` и `POST_RESPONSE`, а не внутри `next()` этапа `PRE_REQUEST`,
используйте `ctx.timing.start` в обработчике `POST_RESPONSE`, если хотите измерить
сквозную задержку транспорта.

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
| ----- | ------------ | ---------- |
| `collector` | — | `MetricsCollector`; предоставляется `InMemoryMetricsCollector` |
| `onMeasure` | — | `(metrics: PerformanceMetrics) => void` для каждого вызова |
| `slowThreshold` | — | Порог в мс для колбэка медленных вызовов |
| `onSlowRequest` | console.warn | Вызывается, когда `duration > slowThreshold` |
| `skipServices` / `skipMethods` | `[]` | Списки исключений |

Также экспортируются: типы `MetricsCollector` / `PerformanceMetrics` и
`InMemoryMetricsCollector` (корень пакета). Для наблюдения за создаваемыми
записями `performance.measure` также предусмотрена функция `createPerformanceObserver(cb)`,
которая экспортируется только из подпути `/middleware`
(`@omnitron-dev/netron-browser/middleware`), а не из корня пакета.

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

Вспомогательная функция в стиле обёртки, которая нормализует ошибки, выброшенные внутри `try { return await next(); } catch (error)`, к единому формату `NormalizedError` и (опционально) сопоставляет коды с пользовательскими сообщениями.

:::warning{title="Только для конвейеров с обёрткой"}
`createErrorTransformMiddleware` перехватывает ошибки, выброшенные из `next()`, и **не** читает `ctx.error`. Поскольку `HttpClient` и `WebSocketClient` выполняют `MiddlewareStage.ERROR` как отдельный проход с уже заполненным `ctx.error` (отбрасывая ошибки, выброшенные обработчиками `ERROR`, и повторно выбрасывая исходную ошибку транспорта), регистрация `createErrorTransformMiddleware` на `HttpClient` или `WebSocketClient` не даёт никакого эффекта. В этих клиентах напишите обработчик `MiddlewareStage.ERROR`, который читает `ctx.error` напрямую (например, для отправки в Sentry) и вызывает `defaultErrorTransformer(ctx.error, { service: ctx.service, method: ctx.method, transport: ctx.transport })`.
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

| Опция | По умолчанию | Примечания |
| ----- | ------------ | ---------- |
| `transformer` | `defaultErrorTransformer` | `(error, { service, method, transport }) => NormalizedError \| Error` |
| `onError` | — | Вызывается с нормализованной ошибкой |
| `includeStack` | `true` | Включать `error.stack` |
| `includeContext` | `true` | Включать `service` / `method` |
| `errorMessages` | `{}` | Словарь «код ошибки → сообщение» |
| `skipServices` / `skipMethods` | `[]` | Списки исключений |

Также экспортируются: `defaultErrorTransformer`, `CommonErrorMessages`
и предикаты `isRetryableError`, `isClientError`,
`isServerError`.

### `createCsrfMiddleware` {#createcsrfmiddleware}

Middleware этапа pre-request для cookie-режима аутентификации (T#176). Читает
CSRF-cookie и дублирует его в заголовке `X-CSRF-Token`
(схема double-submit). Ничего не делает вне браузера или до установки
cookie.

```typescript
import { createCsrfMiddleware } from '@omnitron-dev/netron-browser';

client.use(createCsrfMiddleware({
  // cookieName: 'omni_csrf',   // default
  // headerName: 'X-CSRF-Token', // default
  skipMethods: ['auth@1.0.0.signin', 'auth@1.0.0.refresh'],
}));
```

| Опция | По умолчанию | Примечания |
| ----- | ------------ | ---------- |
| `cookieName` | `'omni_csrf'` | CSRF-cookie для чтения |
| `headerName` | `'X-CSRF-Token'` | Заголовок, в который он дублируется |
| `skipMethods` | `[]` | Пары `service.method`, освобождённые сервером от проверки |

Регистрируйте его вместе с `createAuthMiddleware` при использовании
cookie-транспорта токенов; в режиме bearer оно не требуется.

## Пользовательские middleware {#custom-middleware}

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

### Полезные паттерны {#useful-patterns}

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

**Тегирование ошибок для Sentry** (регистрируйте на этапе `ERROR` и обращайтесь к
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

**Ограничение по конкретным сервисам/методам** через конфигурацию (`methods` сопоставляется с
коротким именем метода `ctx.method`, а не с `service.method`):

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /^(create|update|delete)$/,
});
```

## Правила упорядочивания {#ordering-rules}

В пределах этапа первым выполняется middleware с меньшим значением `priority` (по умолчанию `100`).
Middleware уровня сервиса и метода объединяются с глобальными middleware, после чего весь набор повторно сортируется по приоритету. Типичный порядок выполнения:

| Этап | Приоритет | Middleware | Назначение |
| ----- | -------- | ---------- | --- |
| pre-request | 10 | Auth | Добавление токена перед передачей по транспорту |
| pre-request | 20 | CSRF | Добавление заголовка CSRF (режим cookie) |
| pre-request | 30 | Замер времени (начало) | Определение границ вызова |
| pre-request | 50 | Тенант / контекст | Прочие атрибуты запроса |
| post-response | 30 | Логирование | Итоговая запись в лог |
| post-response | 50 | Замер времени (запись) | Фиксация задержки |
| error | 10 | Обработчик ошибок Auth | Обновление токена и повтор при 401 |
| error | 100 | Преобразование ошибок | Нормализация выброшенной ошибки |
| error | 200 | Sentry | Отправка отчёта, затем повторный выброс |

## Что не является middleware {#not-middleware}

Некоторые возможности, которые *выглядят* как middleware, настраиваются в других частях этого пакета — не ищите для них фабрики middleware.

### Повторные попытки — опция `HttpClient` {#retry--an-httpclient-option}

Повторная отправка запроса **не является** middleware. Это встроенная опция `HttpClient`: задайте `retry: true` и `maxRetries` и пометьте каждый допускающий повтор вызов параметром `{ idempotent: true }` (`HttpClient` никогда не повторяет неидемпотентные вызовы автоматически). `HttpClient` повторяет **только сбои `fetch()` сетевого уровня** с экспоненциальной задержкой (`Math.min(2 ** attempt * 1000, 30_000)` мс); он не повторяет запросы при HTTP-ответах `429`/`503` и не считывает `retryAfterMs`. Для повторов с учётом кодов состояния `429`/`503` и нижних границ `Retry-After` (`retryAfterMs`) используйте fluent HTTP-интерфейс (`RetryManager` / `.retry({ ... })`), описанный ниже.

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

### Предохранитель (circuit breaking) и кэширование — fluent HTTP-интерфейс {#circuit-breaking--caching--the-fluent-http-interface}

Механизмы предохранителя (circuit breaking) и кэширования ответов реализованы в **расширенном fluent HTTP-интерфейсе** (`HttpRemotePeer` / `FluentInterface`, та же поверхность API, что и в `@omnitron-dev/netron-http-core`), а не в конвейере middleware:

- **Кэширование** — `HttpCacheManager`, `CacheOptions` (и fluent-конструктор `.cache({ ... })` для отдельного вызова).
- **Предохранитель (circuit breaking)** — `CircuitBreakerOptions`.
- **Повторные попытки во fluent-интерфейсе** — `RetryOptions` с полем `attempts` (например, `.retry({ attempts: 3 })`). Обратите внимание, что поле `attempts` относится к опциям повтора *fluent-интерфейса* — оно не связано с описанными выше опциями `retry`/`maxRetries` клиента `HttpClient`, а отдельного retry middleware не существует.

Эти сущности экспортируются из корня пакета для расширенного использования (`HttpCacheManager`, `RetryManager`, `FluentInterface`, `CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`). Они описаны в документации по fluent-интерфейсу, а не здесь.

## Рекомендации {#best-practices}

- **Всегда используйте `await next()`.** Запуск в режиме «выстрелил и забыл» нарушает порядок выполнения и приводит к потере ответа или ошибки.
- **Инициализируйте `ctx.request.headers` перед записью.** Оба свойства могут иметь значение `undefined` (`ctx.request ??= {}; ctx.request.headers ??= {}`).
- **Считывайте `ctx.error` на этапе `MiddlewareStage.ERROR`, не рассчитывая на подмену ошибки.** `HttpClient` и `WebSocketClient` игнорируют ошибки, выброшенные middleware на этапе `ERROR`, и после завершения этапа повторно выбрасывают исходную ошибку транспорта.
- **Давайте имена своим middleware.** Значение `config.name` отображается в метриках конвейера для каждого middleware (`getMetrics()`).
- **Не логируйте полезную нагрузку в продакшене.** Держите `logRequestPayload` выключенным или используйте `skipServices` / `skipMethods` для конфиденциальных вызовов.

## См. также {#see-also}

- [Браузерный клиент](./browser.md) — опции `HttpClient`, включая `retry` / `maxRetries`
- [Аутентификация](./auth.md) — `AuthenticationClient`, транспорты токенов, режим cookie
- [Обработка ошибок](./errors.md) — типы и коды ошибок
- [Транспорты](./transports.md) — что оборачивают middleware
