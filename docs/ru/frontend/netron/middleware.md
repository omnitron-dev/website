---
sidebar_position: 5
id: "ru/frontend/netron/middleware"
slug: "/ru/docs/frontend/netron/middleware"
title: "Промежуточное ПО"
description: "Трёхэтапный конвейер промежуточного ПО, встроенные модули и пользовательские обработчики."
locale: "ru"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "dac719923927a666"
---

# Промежуточное ПО {#middleware}

Конвейер промежуточного ПО выполняется вокруг каждого вызова RPC — аутентификация, логирование, измерение времени, преобразование ошибок, CSRF-защита и пользовательские хуки. Он состоит из трёх этапов с приоритетами внутри каждого из них.

Промежуточное ПО в `@omnitron-dev/netron-browser` представляет собой **фабричные функции, возвращающие `MiddlewareFunction`** — классов промежуточного ПО здесь нет. Вы регистрируете их в `HttpClient` или `WebSocketClient` (но не в `NetronClient` — см. [Регистрация промежуточного ПО](#registering-middleware)).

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
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | Перед транспортным вызовом | Добавление заголовка аутентификации, CSRF-токена, запуск таймера |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | После успешного транспортного вызова | Логирование и измерение параметров ответа, чтение заголовков ответа |
| `error` | `MiddlewareStage.ERROR` | После выброса исключения транспортом | Обновление токена и повторная попытка (аутентификация), преобразование ошибок |

Внутри этапа обработчик с меньшим значением `priority` выполняется раньше (по умолчанию `100`). `HttpClient` и `WebSocketClient` выполняют `PRE_REQUEST`, транспортный вызов, `POST_RESPONSE` и `ERROR` как **отдельные** проходы конвейера: обработчик этапа `PRE_REQUEST` не оборачивает сетевой запрос в `try { await next(); } catch`, а на этапе `ERROR` поле `ctx.error` уже заполнено, при этом `next()` не выбрасывает исключение (исключения, выброшенные внутри обработчика этапа `ERROR`, перехватываются `HttpClient` для сохранения исходной ошибки транспорта). На HTTP-транспорте обработчик этапа `ERROR`, сигнализирующий о повторе аутентификации, запускает не более **одной** повторной отправки запроса, если сессия `auth:revision` не изменилась **и** либо сервер вернул явную предварительную обёртку Titan 401 до начала RPC (без `id`, `success` или `data`), либо вызов был помечен как `idempotent: true`. Пустой ответ HTTP 401 или ошибка RPC требуют `idempotent: true`, а ошибка, выброшенная в обработчике `POST_RESPONSE`, никогда не приводит к повторному выполнению успешного RPC-вызова (см. [`createAuthErrorMiddleware`](#createautherrormiddleware)).

> Повторные попытки, кэширование и предохранители (circuit-breaking) в этом пакете **не** реализованы как промежуточное ПО — см. [Что не является промежуточным ПО](#not-middleware).

## Структура промежуточного ПО {#middleware-shape}

Промежуточный обработчик — это обычная функция: `(ctx, next) => …`. Вызовите `await next()`, чтобы запустить остальную часть цепочки.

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

Конфигурация конкретного обработчика, передаваемая в `client.use(mw, config?, stage?)`, имеет тип `Partial<MiddlewareConfig>` (все поля, включая `name`, необязательны):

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

Метод `client.use(middleware, config?, stage?)` регистрирует обработчик промежуточного ПО и возвращает `this` (поддерживает цепочки вызовов). Он доступен в `HttpClient` и `WebSocketClient`. По умолчанию `stage` равен `MiddlewareStage.PRE_REQUEST`.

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

Либо соберите конвейер заранее и передайте его при создании клиента. Опция `middleware` принимает **один** экземпляр `IMiddlewareManager` (экземпляр `MiddlewarePipeline`), **а не массив**:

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

**У `createClient()` / `NetronClient` нет опции middleware.** Высокоуровневый API `createClient()` / `NetronClient` **не** предоставляет опцию для регистрации промежуточного ПО. Чтобы зарегистрировать обработчики, создайте `HttpClient` или `WebSocketClient` напрямую и используйте `.use(...)` (или опцию конвейера `middleware`, показанную выше).

## Встроенное промежуточное ПО {#built-in-middleware}

Большинство фабрик можно импортировать из корня пакета (`@omnitron-dev/netron-browser`). Две вспомогательные функции для **ошибок** аутентификации находятся только в подпути `/middleware` — они отмечены ниже по тексту.

### `createAuthMiddleware` {#createauthmiddleware}

Добавляет токен аутентификации к исходящим запросам на этапе **pre-request**. Параметр `tokenProvider` обязателен; все остальные параметры необязательны. Для режима cookie (T#176) можно передать стратегию `transport` (bearer / cookie / hybrid); если она не указана, bearer-транспорт формируется автоматически из устаревших опций `headerName` / `tokenPrefix`.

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
| `transport` | bearer (синтезированный) | Стратегия `IClientTokenTransport`; режимы cookie и hybrid устанавливают `credentials: 'include'` |
| `headerName` | `'Authorization'` | Устаревшая опция только для bearer; игнорируется при указании `transport` |
| `tokenPrefix` | `'Bearer '` | Устаревшая опция только для bearer; игнорируется при указании `transport` |
| `skipServices` | `[]` | Имена сервисов, которые нужно пропускать |
| `skipMethods` | `[]` | Пары `service.method`, которые нужно пропускать |

Вспомогательные классы провайдеров токена:

- `SimpleTokenProvider(token | () => string | null)` — оборачивает статическую строку или функцию-геттер.
- `StorageTokenProvider(storage, key)` — считывает токен из `localStorage` / `sessionStorage`.

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> Импортируйте из **подпути `/middleware`** — `@omnitron-dev/netron-browser/middleware`. Эти две вспомогательные функции не реэкспортируются из корня пакета.

Обработчик этапа **error** для обработки сбоев аутентификации: при коде 401 он проверяет, что `auth:revision` по-прежнему совпадает с `authClient.getSessionRevision()` как до, так и после `refreshToken()` (благодаря чему устаревший 401 от предыдущей сессии никогда не сбрасывает и не повторяет запрос в новой сессии), и сигнализирует о повторной попытке. HTTP-транспорт выполняет повторную отправку ровно один раз и только в том случае, если сбой представлял собой явную предварительную обёртку Titan 401 до начала RPC либо вызов имеет флаг `idempotent: true` (пустые ответы HTTP 401 и ошибки RPC требуют `idempotent: true`, а сбои на этапе `POST_RESPONSE` никогда не повторяют уже зафиксированный вызов). Ошибки 403 и 429 передаются через колбэки (с использованием разобранного интервала `retryAfterMs` / `Retry-After` при 429/503). Регистрируйте этот обработчик на этапе `ERROR`.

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
| `onRateLimited` | — | Вызывается при 429 с параметром `retryAfter` в секундах |
| `maxRetries` | `1` | Максимальное число попыток обновления токена и повтора |
| `retryStatusCodes` | `[401]` | Коды состояния, запускающие обновление и повтор |
| `emitEvents` | `true` | Отправлять события через клиент аутентификации |

Также доступна сокращённая запись:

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

Подпуть `/middleware` также экспортирует вспомогательные функции классификации `errorStatus(error)` (проверяет `TitanError.responseStatus` перед сопоставленным `httpStatus`), `isAuthError(error)` и `isRateLimitError(error)` (`errorStatus` и `isAuthError` также реэкспортируются из `@omnitron-dev/prism/netron`), а также константы имён событий `AuthErrorEvents`, отправляемых при `emitEvents: true`.

### `createLoggingMiddleware` {#createloggingmiddleware}

Логирует метаданные запроса, ответы или ошибки в зависимости от этапа, на котором он зарегистрирован. Поскольку `PRE_REQUEST`, отправка через транспорт, `POST_RESPONSE` и `ERROR` выполняются как отдельные проходы конвейера, регистрация в `PRE_REQUEST` выполняет логирование до отправки (и не охватывает задержку транспорта); при необходимости регистрируйте отдельные обработчики или передавайте этот обработчик в `POST_RESPONSE` / `ERROR`.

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

Также экспортируются: интерфейс `Logger`, класс `ConsoleLogger` и тип `LogLevel`.

### `createTimingMiddleware` {#createtimingmiddleware}

Измеряет время выполнения этапов промежуточного ПО через API `performance`, записывает показатели в сборщик метрик и может отмечать медленные вызовы. Поскольку выполнение транспорта происходит между проходами `PRE_REQUEST` и `POST_RESPONSE`, а не внутри `next()` на этапе `PRE_REQUEST`, используйте `ctx.timing.start` в обработчике `POST_RESPONSE` для измерения сквозной задержки транспорта.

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
| `slowThreshold` | — | Порог в мс для вызова колбэка медленного запроса |
| `onSlowRequest` | console.warn | Вызывается, когда `duration > slowThreshold` |
| `skipServices` / `skipMethods` | `[]` | Списки исключений |

Также экспортируются: типы `MetricsCollector` / `PerformanceMetrics` и `InMemoryMetricsCollector` (из корня пакета). Для наблюдения за создаваемыми записями `performance.measure` также предусмотрена функция `createPerformanceObserver(cb)`, которая экспортируется только из подпути `/middleware` (`@omnitron-dev/netron-browser/middleware`), а не из корня пакета.

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

Вспомогательный обработчик этапа **error**, который нормализует ошибки к единому формату `NormalizedError` и (при необходимости) сопоставляет коды ошибок с сообщениями для пользователя. Регистрируйте его на этапе `MiddlewareStage.ERROR` (учтите, что `HttpClient` и `WebSocketClient` запускают `ERROR` как отдельный проход с уже установленным `ctx.error`, а не выбрасывают исключение из `next()`, поэтому при написании собственных обработчиков этапа ошибок проверяйте `ctx.error` напрямую):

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
| ----- | ------------ | ---------- |
| `transformer` | `defaultErrorTransformer` | `(error, { service, method, transport }) => NormalizedError \| Error` |
| `onError` | — | Вызывается с нормализованной ошибкой |
| `includeStack` | `true` | Включать `error.stack` |
| `includeContext` | `true` | Включать `service` / `method` |
| `errorMessages` | `{}` | Таблица соответствия «код ошибки → сообщение» |
| `skipServices` / `skipMethods` | `[]` | Списки исключений |

Также экспортируются: `defaultErrorTransformer`, `CommonErrorMessages` и предикаты `isRetryableError`, `isClientError`, `isServerError`.

### `createCsrfMiddleware` {#createcsrfmiddleware}

Обработчик этапа pre-request для аутентификации в режиме cookie (T#176). Считывает CSRF-cookie и дублирует его значение в заголовке `X-CSRF-Token` (схема double-submit). Ничего не делает вне браузера или до установки cookie.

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
| `cookieName` | `'omni_csrf'` | Имя считываемого CSRF-cookie |
| `headerName` | `'X-CSRF-Token'` | Заголовок, в который передаётся значение |
| `skipMethods` | `[]` | Пары `service.method`, для которых сервер отключил проверку |

Регистрируйте этот обработчик вместе с `createAuthMiddleware` при использовании транспорта токенов на базе cookie; для режима bearer он не нужен.

## Пользовательское промежуточное ПО {#custom-middleware}

Подойдёт любая функция вида `(ctx, next)`. Читайте и изменяйте `ctx.request.headers` до вызова `next()`; проверяйте `ctx.response` / `ctx.error` после него.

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

### Полезные приёмы {#useful-patterns}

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

**Тегирование ошибок для Sentry** (зарегистрируйте на этапе `ERROR` и проверяйте `ctx.error` напрямую — ошибки транспорта передаются через `ctx.error`, а не выбрасываются из `next()`):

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

**Ограничение для конкретных сервисов или методов** через конфигурацию (`methods` сопоставляется с чистым именем метода `ctx.method`, а не с `service.method`):

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /^(create|update|delete)$/,
});
```

## Правила упорядочивания {#ordering-rules}

Внутри этапа обработчики с меньшим `priority` выполняются раньше (по умолчанию `100`). Обработчики уровня сервиса и метода объединяются с глобальными обработчиками, после чего весь набор заново сортируется по приоритету. Типичный порядок выполнения:

| Этап | Приоритет | Промежуточное ПО | Назначение |
| ---- | --------- | ---------------- | ---------- |
| pre-request | 10 | Auth | Добавление токена до вызова транспорта |
| pre-request | 20 | CSRF | Добавление заголовка CSRF (режим cookie) |
| pre-request | 30 | Timing (start) | Замер начала вызова |
| pre-request | 50 | Tenant / context | Прочие атрибуты запроса |
| post-response | 30 | Logging | Итоговая запись в лог |
| post-response | 50 | Timing (record) | Фиксация задержки |
| error | 10 | Auth error handler | Обновление токена + повтор при 401 |
| error | 100 | Error transform | Нормализация выброшенной ошибки |
| error | 200 | Sentry | Отправка отчёта, затем повторный выброс ошибки |

## Что не является middleware {#not-middleware}

Некоторые возможности, которые *выглядят* как middleware, настраиваются в других местах этого пакета — не ищите для них фабрики middleware.

### Повторные попытки — параметр `HttpClient` {#retry--an-httpclient-option}

Повторная отправка запросов — это **не** middleware. Это встроенный параметр `HttpClient`: задайте `retry: true` и `maxRetries`, а также пометьте каждый вызов, допускающий повтор, с помощью `{ idempotent: true }` (`HttpClient` никогда не повторяет неидемпотентные вызовы автоматически). Задержка между попытками экспоненциальная (`2^n × 1000ms`), учитывает заголовок HTTP `429` / `503` `Retry-After` (`retryAfterMs`) и применяется **только к HTTP-транспорту**.

```typescript
const client = new HttpClient({
  url: 'https://api.example.com',
  retry: true,
  maxRetries: 3,   // default 3 when retry is enabled
});

// Only calls marked idempotent are retried on transient failures:
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

Полный список параметров клиента смотрите в разделе [Браузерный клиент](./browser.md).

### Механизм circuit breaking и кэширование — fluent-интерфейс HTTP {#circuit-breaking--caching--the-fluent-http-interface}

Механизм circuit breaking и кэширование ответов находятся в **расширенном fluent-интерфейсе HTTP** (`HttpRemotePeer` / `FluentInterface` — том же API, что и `@omnitron-dev/netron-http-core`), а не в конвейере middleware:

- **Кэширование** — `HttpCacheManager`, `CacheOptions` (и fluent-конструктор `.cache({ ... })` для отдельного вызова).
- **Circuit breaking** — `CircuitBreakerOptions`.
- **Повторные попытки во fluent-интерфейсе** — `RetryOptions` с полем `attempts` (например, `.retry({ attempts: 3 })`). Обратите внимание, что это поле `attempts` относится к параметру повторных попыток во *fluent*-интерфейсе — оно не связано с описанными выше параметрами `retry`/`maxRetries` в `HttpClient`, и middleware для повторных попыток не существует.

Эти сущности экспортируются из корня пакета для расширенного использования (`HttpCacheManager`, `RetryManager`, `FluentInterface`, `CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`). Они документируются вместе с fluent-интерфейсом, а не в этом разделе.

## Лучшие практики {#best-practices}

- **Всегда используйте `await next()`.** Вызов без ожидания (fire-and-forget) нарушает порядок выполнения и приводит к потере ответа или ошибки.
- **Инициализируйте `ctx.request.headers` перед записью.** Оба свойства могут иметь значение `undefined` (`ctx.request ??= {}; ctx.request.headers ??= {}`).
- **Повторно пробрасывайте ошибку в middleware обработки ошибок**, если вы не выполняете полноценное восстановление — подавление ошибки скрывает сбои.
- **Задавайте имена своим middleware.** Значение `config.name` отображается в метриках конвейера для каждого middleware (`getMetrics()`).
- **Не логируйте полезную нагрузку в production.** Оставляйте `logRequestPayload` отключённым или используйте `skipServices` / `skipMethods` для конфиденциальных вызовов.

## Смотрите также {#see-also}

- [Браузерный клиент](./browser.md) — параметры `HttpClient`, включая `retry` / `maxRetries`
- [Аутентификация](./auth.md) — `AuthenticationClient`, транспорты токенов, режим cookie
- [Обработка ошибок](./errors.md) — типы и коды ошибок
- [Транспорты](./transports.md) — что оборачивает middleware
