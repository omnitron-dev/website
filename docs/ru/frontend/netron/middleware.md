---
sidebar_position: 5
id: "ru/frontend/netron/middleware"
slug: "/ru/docs/frontend/netron/middleware"
title: "Промежуточное ПО"
description: "Трёхэтапный конвейер middleware, встроенные фабрики и пользовательские обработчики."
locale: "ru"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "18ff2a1c752fa0cf"
---

# Промежуточное ПО {#middleware}

Конвейер middleware выполняется вокруг каждого RPC-вызова — аутентификация, логирование, замер времени, преобразование ошибок, CSRF, пользовательские хуки. Три этапа, с приоритезацией внутри каждого.

Middleware в `@omnitron-dev/netron-browser` представляют собой **фабричные функции, возвращающие `MiddlewareFunction`** — классов middleware здесь нет. Вы регистрируете их на `HttpClient` или `WebSocketClient` (не на `NetronClient` — см. раздел [Регистрация middleware](#registering-middleware)).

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
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | До транспортного вызова | Добавить заголовок аутентификации, добавить CSRF-токен, запустить таймер |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | После успешного транспортного вызова | Логировать/измерить ответ, прочитать заголовки ответа |
| `error` | `MiddlewareStage.ERROR` | После выброса исключения транспортом | Обновить токен и повторить запрос (auth), преобразовать ошибки |

Внутри этапа раньше выполняется middleware с меньшим значением `priority` (по умолчанию `100`). Этап `error` запускает ваши обработчики ошибок; в HTTP-транспорте middleware, сигнализирующее о повторе аутентификации, запускает ровно **один** повторный запрос (см. [`createAuthErrorMiddleware`](#createautherrormiddleware)).

> Повторные попытки (retry), кеширование и circuit-breaking **не являются** middleware в этом пакете — см. [Что не является middleware](#not-middleware).

## Структура middleware {#middleware-shape}

Middleware — это обычная функция: `(ctx, next) => …`. Вызовите `await next()`, чтобы запустить остальную часть цепочки.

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

Конфигурация отдельного middleware (`MiddlewareConfig`, все поля необязательные, кроме `name`):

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

Метод `client.use(middleware, config?, stage?)` регистрирует middleware и возвращает `this` (поддерживает цепочку вызовов). Доступен на `HttpClient` и `WebSocketClient`. По умолчанию `stage` имеет значение `MiddlewareStage.PRE_REQUEST`.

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

Либо соберите конвейер заранее и передайте его при создании клиента. Опция `middleware` принимает **один** экземпляр `IMiddlewareManager` (экземпляр `MiddlewarePipeline`) — **не массив**:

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

**`createClient()` / `NetronClient` не имеет опции `middleware`.** Высокоуровневый API `createClient()` / `NetronClient` **не** предоставляет опцию для middleware. Чтобы зарегистрировать middleware, создайте `HttpClient` или `WebSocketClient` напрямую и используйте `.use(...)` (или опцию конвейера `middleware`, показанную выше).

## Встроенные middleware {#built-in-middleware}

Большинство фабрик можно импортировать из корня пакета (`@omnitron-dev/netron-browser`). Два хелпера для **ошибок** аутентификации находятся только в подпути `/middleware` — они отмечены отдельно.

### `createAuthMiddleware` {#createauthmiddleware}

Добавляет токен аутентификации к исходящим запросам на этапе **pre-request**. Параметр `tokenProvider` обязателен; всё остальное необязательно. Для режима cookie (T#176) можно передать стратегию `transport` (bearer / cookie / hybrid); если она не указана, bearer-транспорт синтезируется из устаревших опций `headerName` / `tokenPrefix`.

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
| `transport` | bearer (синтезируемый) | Стратегия `IClientTokenTransport`; cookie/hybrid устанавливают `credentials: 'include'` |
| `headerName` | `'Authorization'` | Устаревшая опция только для bearer; игнорируется, если задан `transport` |
| `tokenPrefix` | `'Bearer '` | Устаревшая опция только для bearer; игнорируется, если задан `transport` |
| `skipServices` | `[]` | Имена сервисов, которые нужно пропускать |
| `skipMethods` | `[]` | Пары `service.method`, которые нужно пропускать |

Хелперы для провайдеров токенов:

- `SimpleTokenProvider(token | () => string | null)` — оборачивает статическую строку или геттер.
- `StorageTokenProvider(storage, key)` — читает токен из `localStorage` / `sessionStorage`.

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> Импортируйте из **подпути `/middleware`** — `@omnitron-dev/netron-browser/middleware`. Эти два хелпера не реэкспортируются из корня пакета.

Middleware этапа **error**, обрабатывающее ошибки аутентификации: при коде 401 оно обновляет токен через `AuthenticationClient` и сигнализирует о повторе (HTTP-транспорт отправляет запрос повторно один раз); коды 403 и 429 передаются через коллбэки. Регистрируйте его на этапе `ERROR`.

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
| `onAccessDenied` | — | Вызывается при 403 с объектом `{ service, method, userId?, requiredPermissions?, details? }` |
| `onRateLimited` | — | Вызывается при 429 со значением `retryAfter` в секундах |
| `maxRetries` | `1` | Максимальное число попыток обновления и повтора |
| `retryStatusCodes` | `[401]` | Коды состояния, запускающие обновление и повтор |
| `emitEvents` | `true` | Генерировать события на клиенте аутентификации |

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

Подпуть `/middleware` также экспортирует хелперы классификации `errorStatus(error)`, `isAuthError(error)` и `isRateLimitError(error)` (`errorStatus` и `isAuthError` также реэкспортируются из `@omnitron-dev/prism/netron`), а также константы имён событий `AuthErrorEvents`, генерируемых при `emitEvents: true`.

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
| `logRequestPayload` | `false` | Включать `ctx.args` — избегайте в production |
| `logResponsePayload` | `false` | Включать `ctx.response.data` |
| `skipServices` / `skipMethods` | `[]` | Списки пропуска |

Также экспортируются: интерфейс `Logger`, класс `ConsoleLogger` и тип `LogLevel`.

### `createTimingMiddleware` {#createtimingmiddleware}

Измеряет длительность вызова через `performance` API, записывает данные в коллектор и может отмечать медленные вызовы.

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
| `slowThreshold` | — | Порог в мс для коллбэка медленных вызовов |
| `onSlowRequest` | console.warn | Вызывается при `duration > slowThreshold` |
| `skipServices` / `skipMethods` | `[]` | Списки пропуска |

Также экспортируются: типы `MetricsCollector` / `PerformanceMetrics` и класс `InMemoryMetricsCollector` (из корня пакета). Для наблюдения за генерируемыми записями `performance.measure` также доступна функция `createPerformanceObserver(cb)`, которая экспортируется только из подпути `/middleware` (`@omnitron-dev/netron-browser/middleware`), а не из корня пакета.

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

Middleware этапа **error**, которое нормализует выброшенные ошибки в единую структуру `NormalizedError` и (опционально) сопоставляет коды с понятными пользователю сообщениями.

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
| `errorMessages` | `{}` | Словарь соответствия: код ошибки → сообщение |
| `skipServices` / `skipMethods` | `[]` | Списки пропуска |

Также экспортируются: `defaultErrorTransformer`, `CommonErrorMessages` и предикаты-ограничители типов `isRetryableError`, `isClientError`, `isServerError`.

### `createCsrfMiddleware` {#createcsrfmiddleware}

Middleware этапа pre-request для аутентификации в режиме cookie (T#176). Читает CSRF-cookie и дублирует его значение в заголовке `X-CSRF-Token` (паттерн double-submit). Ничего не делает вне браузера или до установки cookie.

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
| `cookieName` | `'omni_csrf'` | Имя CSRF-cookie для чтения |
| `headerName` | `'X-CSRF-Token'` | Заголовок, в который дублируется значение |
| `skipMethods` | `[]` | Пары `service.method`, для которых сервер сделал исключение |

Регистрируйте это middleware вместе с `createAuthMiddleware` при использовании cookie-транспорта токена; в режиме bearer оно не требуется.

## Пользовательские middleware {#custom-middleware}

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

**Ограничение конкретными сервисами/методами** через конфигурацию:

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /\.(create|update|delete)$/,
});
```

## Правила порядка выполнения {#ordering-rules}

Внутри этапа раньше выполняется middleware с меньшим значением `priority` (по умолчанию `100`). Middleware, привязанные к сервисам и методам, объединяются с глобальными middleware, после чего весь набор заново сортируется по приоритету. Типичный порядок:

| Этап | Приоритет | Middleware | Зачем |
| ---- | --------- | ---------- | ----- |
| pre-request | 10 | Auth | Добавить токен до вызова транспорта |
| pre-request | 20 | CSRF | Добавить CSRF-заголовок (режим cookie) |
| pre-request | 30 | Timing (старт) | Обрамить вызов замером времени |
| pre-request | 50 | Tenant / контекст | Остальные атрибуты запроса |
| post-response | 30 | Logging | Итоговая запись в лог |
| post-response | 50 | Timing (запись) | Зафиксировать задержку |
| error | 10 | Обработчик ошибок Auth | Обновить токен и повторить при 401 |
| error | 100 | Преобразование ошибок | Нормализовать выброшенную ошибку |
| error | 200 | Sentry | Отправить отчёт, затем пробросить ошибку дальше |

## Что не является middleware {#not-middleware}

Некоторые возможности, которые *выглядят* как middleware, настраиваются в других частях этого пакета — не ищите для них фабрики middleware.

### Повторные попытки — опция `HttpClient` {#retry--an-httpclient-option}

Повторная отправка запросов — это **не** middleware. Это встроенная опция `HttpClient`: задайте `retry: true` и `maxRetries`. Задержка растёт экспоненциально (`2^n × 1000ms`), и механизм применяется **только к HTTP-транспорту**.

```typescript
const client = new HttpClient({
  url: 'https://api.example.com',
  retry: true,
  maxRetries: 3,   // default 3 when retry is enabled
});
```

Полный список опций клиента см. в разделе [Браузерный клиент](./browser.md).

### Circuit-breaking и кеширование — fluent HTTP-интерфейс {#circuit-breaking--caching--the-fluent-http-interface}

Circuit-breaking и кеширование ответов находятся в **продвинутом fluent HTTP-интерфейсе** (`HttpRemotePeer` / `FluentInterface` — та же поверхность API, что и в `@omnitron-dev/netron-http-core`), а не в конвейере middleware:

- **Кеширование** — `HttpCacheManager`, `CacheOptions` (и построитель для отдельного вызова `.cache({ ... })`).
- **Circuit breaking** — `CircuitBreakerOptions`.
- **Fluent-повторы** — `RetryOptions` с полем `attempts` (например, `.retry({ attempts: 3 })`). Обратите внимание, что поле `attempts` относится к *fluent*-опции повторов — оно не связано с опциями `HttpClient` `retry`/`maxRetries` выше, а отдельного retry-middleware не существует.

Эти сущности экспортируются из корня пакета для продвинутых сценариев (`HttpCacheManager`, `RetryManager`, `FluentInterface`, `CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`). Они документированы вместе с fluent-интерфейсом, а не здесь.

## Рекомендации {#best-practices}

- **Всегда вызывайте `await next()`.** Запуск без ожидания (fire-and-forget) ломает порядок выполнения и приводит к потере ответа или ошибки.
- **Инициализируйте `ctx.request.headers` перед записью.** Оба поля могут быть `undefined` (`ctx.request ??= {}; ctx.request.headers ??= {}`).
- **Пробрасывайте ошибку повторно в error-middleware**, если только вы действительно не восстановились после неё — проглатывание ошибки скрывает сбои.
- **Давайте имена вашим middleware.** Значение `config.name` отображается в метриках конвейера по каждому middleware (`getMetrics()`).
- **Не логируйте полезную нагрузку в production.** Держите `logRequestPayload` выключенным или используйте `skipServices` / `skipMethods` для конфиденциальных вызовов.

## Смотрите также {#see-also}

- [Браузерный клиент](./browser.md) — опции `HttpClient`, включая `retry` / `maxRetries`
- [Аутентификация](./auth.md) — `AuthenticationClient`, транспорты токенов, режим cookie
- [Обработка ошибок](./errors.md) — типы и коды ошибок
- [Транспорты](./transports.md) — что именно оборачивают middleware
