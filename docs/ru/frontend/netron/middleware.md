---
sidebar_position: 5
id: "ru/frontend/netron/middleware"
slug: "/ru/docs/frontend/netron/middleware"
title: "Промежуточные обработчики (Middleware)"
description: "Трёхэтапный конвейер промежуточных обработчиков, встроенные решения и пользовательские обработчики."
locale: "ru"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "924548cf75b1793b"
---

# Промежуточные обработчики {#middleware}

Конвейер промежуточных обработчиков (middleware) оборачивает каждый вызов RPC — аутентификацию, логирование, замер времени, преобразование ошибок, CSRF, пользовательские хуки. Три этапа с приоритетами внутри каждого.

Промежуточные обработчики в `@omnitron-dev/netron-browser` представляют собой **фабричные функции, возвращающие `MiddlewareFunction`** — классов middleware здесь нет. Вы регистрируете их на экземпляре `HttpClient` или `WebSocketClient` (не на `NetronClient` — см. [Регистрация middleware](#registering-middleware)).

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
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | До транспортного вызова | Добавление заголовка авторизации, CSRF-токена, запуск таймера |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | После успешного транспортного вызова | Логирование/замер ответа, чтение заголовков ответа |
| `error` | `MiddlewareStage.ERROR` | После выброса ошибки транспортом | Обновление токена и повтор (auth), преобразование ошибок |

Внутри этапа обработчик с меньшим значением `priority` выполняется раньше (по умолчанию `100`). На этапе ошибок запускаются ваши error-middleware; на HTTP-транспорте обработчик, сигнализирующий о повторе авторизации, запускает ровно **один** повторный запрос (см. [`createAuthErrorMiddleware`](#createautherrormiddleware)).

> Повторные попытки (retry), кеширование и предохранитель (circuit-breaking) в этом пакете **не** являются middleware — см. [Что не является middleware](#not-middleware).

## Структура middleware {#middleware-shape}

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

Конфигурация отдельного middleware (`MiddlewareConfig`, все поля необязательны, кроме `name`):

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

`client.use(middleware, config?, stage?)` регистрирует middleware и возвращает `this` (поддерживает цепочку вызовов). Доступно в `HttpClient` и `WebSocketClient`. По умолчанию `stage` равен `MiddlewareStage.PRE_REQUEST`.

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

Либо соберите конвейер заранее и передайте его при создании. Опция `middleware` — это **один** экземпляр `IMiddlewareManager` (экземпляр `MiddlewarePipeline`), а **не массив**:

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

**В `createClient()` / `NetronClient` нет опции middleware.** Высокоуровневый API `createClient()` / `NetronClient` **не** предоставляет опцию middleware. Чтобы зарегистрировать middleware, создайте `HttpClient` или `WebSocketClient` напрямую и используйте `.use(...)` (или опцию конвейера `middleware` выше).

## Встроенные middleware {#built-in-middleware}

Большинство фабрик можно импортировать из корня пакета (`@omnitron-dev/netron-browser`). Два вспомогательных обработчика **ошибок** аутентификации находятся только в подпути `/middleware` — это отмечено ниже по тексту.

### `createAuthMiddleware` {#createauthmiddleware}

Добавляет токен аутентификации к исходящим запросам на этапе **pre-request**. Параметр `tokenProvider` обязателен; всё остальное необязательно. Можно передать стратегию `transport` (bearer / cookie / hybrid) для cookie-режима T#176; если она не указана, bearer-транспорт синтезируется из устаревших опций `headerName` / `tokenPrefix`.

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
| `transport` | bearer (синтезированный) | Стратегия `IClientTokenTransport`; cookie/hybrid задают `credentials: 'include'` |
| `headerName` | `'Authorization'` | Устаревшая опция только для bearer; игнорируется при передаче `transport` |
| `tokenPrefix` | `'Bearer '` | Устаревшая опция только для bearer; игнорируется при передаче `transport` |
| `skipServices` | `[]` | Имена сервисов, которые нужно пропустить |
| `skipMethods` | `[]` | Пары `service.method`, которые нужно пропустить |

Вспомогательные провайдеры токенов:

- `SimpleTokenProvider(token | () => string | null)` — оборачивает статическую строку или функцию-геттер.
- `StorageTokenProvider(storage, key)` — читает токен из `localStorage` / `sessionStorage`.

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> Импортируйте из **подпути `/middleware`** — `@omnitron-dev/netron-browser/middleware`. Эти два помощника не реэкспортируются из корня пакета.

Middleware этапа **error**, обрабатывающий сбои аутентификации: при коде 401 он обновляет токен через `AuthenticationClient` и сигнализирует о повторе (HTTP-транспорт отправляет запрос повторно один раз); коды 403 и 429 передаются через колбэки. Регистрируйте его на этапе `ERROR`.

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
| `onSessionExpired` | — | Вызывается при 401, если обновление не удалось |
| `onAccessDenied` | — | Вызывается при 403 с `{ service, method, userId?, requiredPermissions?, details? }` |
| `onRateLimited` | — | Вызывается при 429 с параметром `retryAfter` (в секундах) |
| `maxRetries` | `1` | Макс. число попыток обновления и повтора |
| `retryStatusCodes` | `[401]` | Коды состояния, запускающие обновление и повтор |
| `emitEvents` | `true` | Генерировать события на клиенте аутентификации |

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

Подпуть `/middleware` также экспортирует вспомогательные функции классификации `isAuthError(error)` и `isRateLimitError(error)`, а также константы имён событий `AuthErrorEvents`, генерируемых при `emitEvents: true`.

### `createLoggingMiddleware` {#createloggingmiddleware}

Логирует запросы, ответы и ошибки. Оборачивает все три этапа вокруг `next()`.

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
| `logRequestPayload` | `false` | Включать `ctx.args` — избегайте в продакшене |
| `logResponsePayload` | `false` | Включать `ctx.response.data` |
| `skipServices` / `skipMethods` | `[]` | Списки исключений |

Также экспортируются: интерфейс `Logger`, класс `ConsoleLogger` и тип `LogLevel`.

### `createTimingMiddleware` {#createtimingmiddleware}

Измеряет длительность вызова через API `performance`, записывает данные в коллектор и может отмечать медленные вызовы.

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
| `slowThreshold` | — | Порог в мс для колбэка медленного вызова |
| `onSlowRequest` | console.warn | Вызывается при `duration > slowThreshold` |
| `skipServices` / `skipMethods` | `[]` | Списки исключений |

Также экспортируются: типы `MetricsCollector` / `PerformanceMetrics` и `InMemoryMetricsCollector` (корень пакета). Для отслеживания создаваемых записей `performance.measure` также есть `createPerformanceObserver(cb)`, который экспортируется только из подпути `/middleware` (`@omnitron-dev/netron-browser/middleware`), а не из корня пакета.

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

Middleware этапа **error**, который нормализует выброшенные ошибки в единый формат `NormalizedError` и (опционально) сопоставляет коды с понятными пользователю сообщениями.

```typescript
import {
  createErrorTransformMiddleware,
  CommonErrorMessages,
} from '@omnitron-dev/netron-browser';

client.use(createErrorTransformMiddleware({
  errorMessages: CommonErrorMessages,
  includeStack:  false,
  onError: (normalized) => Sentry.captureException(normalized),
}));
```

| Опция | По умолчанию | Примечания |
| ----- | ------------ | ---------- |
| `transformer` | `defaultErrorTransformer` | `(error, { service, method, transport }) => NormalizedError \| Error` |
| `onError` | — | Вызывается с нормализованной ошибкой |
| `includeStack` | `true` | Включать `error.stack` |
| `includeContext` | `true` | Включать `service` / `method` |
| `errorMessages` | `{}` | Словарь: код ошибки → сообщение |
| `skipServices` / `skipMethods` | `[]` | Списки исключений |

Также экспортируются: `defaultErrorTransformer`, `CommonErrorMessages` и предикаты `isRetryableError`, `isClientError`, `isServerError`.

### `createCsrfMiddleware` {#createcsrfmiddleware}

Middleware этапа pre-request для cookie-аутентификации (T#176). Читает CSRF-cookie и дублирует его в заголовке `X-CSRF-Token` (double-submit). Ничего не делает вне браузера или до установки cookie.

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
| `cookieName` | `'omni_csrf'` | Имя читаемого CSRF-cookie |
| `headerName` | `'X-CSRF-Token'` | Заголовок для дублирования токена |
| `skipMethods` | `[]` | Пары `service.method`, освобождённые сервером от проверки |

Регистрируйте его вместе с `createAuthMiddleware` при использовании cookie-транспорта токенов; в режиме bearer он не нужен.

## Пользовательские middleware {#custom-middleware}

Подойдёт любая функция `(ctx, next)`. Читайте и изменяйте `ctx.request.headers` до `next()`; проверяйте `ctx.response` / `ctx.error` после.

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

**Пропуск транспорта при попадании в кеш** (установите `skipRemaining` и заполните `ctx.response`):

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

**Тегирование ошибок для Sentry** (регистрируйте на этапе `ERROR`):

```typescript
import { MiddlewareStage } from '@omnitron-dev/netron-browser';

const sentryMiddleware: MiddlewareFunction = async (ctx, next) => {
  try {
    await next();
  } catch (error) {
    Sentry.withScope((scope) => {
      scope.setTag('rpc.service', ctx.service);
      scope.setTag('rpc.method',  ctx.method);
      scope.setContext('rpc', { args: ctx.args });
      Sentry.captureException(error);
    });
    throw error;                   // re-throw
  }
};

client.use(sentryMiddleware, { name: 'sentry', priority: 200 }, MiddlewareStage.ERROR);
```

**Ограничение по конкретным сервисам или методам** через конфигурацию:

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /\.(create|update|delete)$/,
});
```

## Правила упорядочивания {#ordering-rules}

Внутри одного этапа обработчик с меньшим `priority` выполняется раньше (по умолчанию `100`). Middleware уровня сервиса и метода объединяются с глобальными middleware, после чего весь набор заново сортируется по приоритету. Типичный порядок:

| Этап | Приоритет | Middleware | Зачем |
| ---- | --------- | ---------- | ----- |
| pre-request | 10 | Auth | Добавить токен до транспорта |
| pre-request | 20 | CSRF | Добавить заголовок CSRF (cookie-режим) |
| pre-request | 30 | Timing (start) | Зафиксировать начало вызова |
| pre-request | 50 | Tenant / context | Прочие атрибуты запроса |
| post-response | 30 | Logging | Итоговая запись в лог |
| post-response | 50 | Timing (record) | Записать задержку |
| error | 10 | Auth error handler | Обновление и повтор при 401 |
| error | 100 | Error transform | Нормализовать выброшенную ошибку |
| error | 200 | Sentry | Отправить отчёт, затем пробросить дальше |

## Что не является middleware {#not-middleware}

Некоторые возможности, *похожие* на middleware, настраиваются в других частях этого пакета — не ищите для них фабрики middleware.

### Повторные попытки — опция `HttpClient` {#retry--an-httpclient-option}

Повтор запроса (retry) — это **не** middleware. Это встроенная опция `HttpClient`: задайте `retry: true` и `maxRetries`. Задержка растёт экспоненциально (`2^n × 1000ms`) и применяется **только к HTTP-транспорту**.

```typescript
const client = new HttpClient({
  url: 'https://api.example.com',
  retry: true,
  maxRetries: 3,   // default 3 when retry is enabled
});
```

Полный список опций клиента см. в разделе [Браузерный клиент](./browser.md).

### Предохранитель (circuit-breaking) и кеширование — fluent HTTP-интерфейс {#circuit-breaking--caching--the-fluent-http-interface}

Предохранитель (circuit-breaking) и кеширование ответов находятся в **продвинутом fluent HTTP-интерфейсе** (`HttpRemotePeer` / `FluentInterface`, та же поверхность API, что и в `@omnitron-dev/netron-http-core`), а не в конвейере middleware:

- **Кеширование** — `HttpCacheManager`, `CacheOptions` (и построитель для конкретного вызова `.cache({ ... })`).
- **Предохранитель (circuit breaking)** — `CircuitBreakerOptions`.
- **Fluent-повторы** — `RetryOptions` с полем `attempts` (например, `.retry({ attempts: 3 })`). Обратите внимание, что это поле `attempts` относится к *fluent*-опции повтора — оно не связано с опциями `retry`/`maxRetries` у `HttpClient` выше, и отдельного middleware для повторов нет.

Эти сущности экспортируются из корня пакета для продвинутых сценариев (`HttpCacheManager`, `RetryManager`, `FluentInterface`, `CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`). Они документированы в разделе про fluent-интерфейс, а не здесь.

## Лучшие практики {#best-practices}

- **Всегда вызывайте `await next()`.** Запуск без ожидания (fire-and-forget) нарушает порядок выполнения и приводит к потере ответа или ошибки.
- **Инициализируйте `ctx.request.headers` перед записью.** Оба свойства могут быть `undefined` (`ctx.request ??= {}; ctx.request.headers ??= {}`).
- **Пробрасывайте ошибку повторно в error-middleware**, если только вы действительно не восстановились после неё — проглатывание ошибки скрывает сбои.
- **Давайте имена своим middleware.** Поле `config.name` отображается в метриках конвейера по каждому middleware (`getMetrics()`).
- **Не логируйте полезную нагрузку в продакшене.** Держите `logRequestPayload` выключенным или используйте `skipServices` / `skipMethods` для конфиденциальных вызовов.

## См. также {#see-also}

- [Браузерный клиент](./browser.md) — опции `HttpClient`, включая `retry` / `maxRetries`
- [Аутентификация](./auth.md) — `AuthenticationClient`, транспорты токенов, cookie-режим
- [Обработка ошибок](./errors.md) — типы и коды ошибок
- [Транспорты](./transports.md) — то, что оборачивают middleware
