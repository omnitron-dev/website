---
sidebar_position: 5
id: "ru/frontend/netron/middleware"
slug: "/ru/docs/frontend/netron/middleware"
title: "Промежуточное ПО"
description: "Трёхэтапный конвейер промежуточного ПО, встроенные модули и пользовательские обработчики."
locale: "ru"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "3e036e78e9d56e14"
---

# Промежуточное ПО {#middleware}

Конвейер промежуточного ПО выполняется вокруг каждого RPC-вызова — он отвечает за аутентификацию, логирование, замер времени, преобразование ошибок, защиту от CSRF и пользовательские хуки. Конвейер состоит из трёх этапов с приоритетами внутри каждого из них.

Промежуточное ПО в `@omnitron-dev/netron-browser` представляет собой **функции-фабрики, возвращающие `MiddlewareFunction`**, — классов промежуточного ПО здесь нет. Вы регистрируете их на экземпляре `HttpClient` или `WebSocketClient` (не на `NetronClient` — подробнее см. в разделе [Регистрация промежуточного ПО](#registering-middleware)).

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
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | До транспортного вызова | Добавление заголовка аутентификации, добавление CSRF-токена, запуск замера времени |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | После успешного транспортного вызова | Логирование или измерение ответа, чтение заголовков ответа |
| `error` | `MiddlewareStage.ERROR` | После исключения в транспорте | Обновление токена и повторный запрос (аутентификация), преобразование ошибок |

Внутри этапа обработчики с меньшим значением `priority` выполняются раньше (по умолчанию `100`). На этапе ошибок запускаются ваши обработчики ошибок; в HTTP-транспорте обработчик, сигнализирующий о повторной попытке аутентификации, инициирует ровно **одну** повторную отправку запроса (см. [`createAuthErrorMiddleware`](#createautherrormiddleware)).

> Повторные попытки, кэширование и предохранитель (circuit breaking) **не** являются промежуточным ПО в этом пакете — см. раздел [Что не является промежуточным ПО](#not-middleware).

## Структура промежуточного обработчика {#middleware-shape}

Промежуточный обработчик — это обычная функция: `(ctx, next) => …`. Вызовите `await next()`, чтобы запустить оставшуюся часть цепочки.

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

Конфигурация отдельного обработчика (`MiddlewareConfig`, все поля необязательные, кроме `name`):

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

Метод `client.use(middleware, config?, stage?)` регистрирует промежуточный обработчик и возвращает `this` (поддерживает цепочку вызовов). Доступен на `HttpClient` и `WebSocketClient`. По умолчанию `stage` равен `MiddlewareStage.PRE_REQUEST`.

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

Либо соберите конвейер заранее и передайте его при создании клиента. Параметр `middleware` представляет собой **один** экземпляр `IMiddlewareManager` (объект `MiddlewarePipeline`), а **не массив**:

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

**У `createClient()` / `NetronClient` нет параметра `middleware`.** Высокоуровневый API `createClient()` / `NetronClient` **не** предоставляет опцию настройки промежуточного ПО. Чтобы зарегистрировать промежуточные обработчики, создайте `HttpClient` или `WebSocketClient` напрямую и используйте `.use(...)` (или параметр конвейера `middleware`, показанный выше).

## Встроенное промежуточное ПО {#built-in-middleware}

Большинство фабрик можно импортировать из корня пакета (`@omnitron-dev/netron-browser`). Два вспомогательных обработчика **ошибок** аутентификации находятся только в подпути `/middleware` — это отмечено по тексту.

### `createAuthMiddleware` {#createauthmiddleware}

Добавляет токен аутентификации к исходящим запросам на этапе **pre-request**. Параметр `tokenProvider` обязателен; всё остальное необязательно. Можно передать стратегию `transport` (`bearer` / `cookie` / `hybrid`) для режима cookie из T#176; если она не указана, bearer-транспорт синтезируется из устаревших параметров `headerName` / `tokenPrefix`.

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
| `transport` | bearer (синтезируемый) | Стратегия `IClientTokenTransport`; для `cookie`/`hybrid` устанавливается `credentials: 'include'` |
| `headerName` | `'Authorization'` | Устаревший параметр только для bearer; игнорируется при указании `transport` |
| `tokenPrefix` | `'Bearer '` | Устаревший параметр только для bearer; игнорируется при указании `transport` |
| `skipServices` | `[]` | Имена сервисов, которые нужно пропускать |
| `skipMethods` | `[]` | Пары `service.method`, которые нужно пропускать |

Вспомогательные провайдеры токенов:

- `SimpleTokenProvider(token | () => string | null)` — оборачивает статическую строку или функцию-геттер.
- `StorageTokenProvider(storage, key)` — считывает токен из `localStorage` / `sessionStorage`.

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> Импортируйте из **подпути `/middleware`** — `@omnitron-dev/netron-browser/middleware`. Эти два вспомогательных модуля не реэкспортируются из корня пакета.

Промежуточный обработчик этапа **error**, обрабатывающий сбои аутентификации: при коде `401` он обновляет токен через `AuthenticationClient` и сигнализирует о повторной попытке (HTTP-транспорт отправляет запрос повторно один раз); коды `403` и `429` передаются через колбэки. Регистрируйте его на этапе `ERROR`.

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
| `onSessionExpired` | — | Вызывается при `401`, если обновление не удалось |
| `onAccessDenied` | — | Вызывается при `403` с `{ service, method, userId?, requiredPermissions?, details? }` |
| `onRateLimited` | — | Вызывается при `429` с параметром `retryAfter` в секундах |
| `maxRetries` | `1` | Максимум попыток обновления и повтора |
| `retryStatusCodes` | `[401]` | Коды состояния, запускающие обновление и повтор |
| `emitEvents` | `true` | Отправлять события на клиенте аутентификации |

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

### `createLoggingMiddleware` {#createloggingmiddleware}

Логирует запросы, ответы и ошибки. Оборачивает все три этапа вокруг вызова `next()`.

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
| `skipServices` / `skipMethods` | `[]` | Списки пропуска |

Также экспортируются: интерфейс `Logger`, класс `ConsoleLogger` и тип `LogLevel`.

### `createTimingMiddleware` {#createtimingmiddleware}

Измеряет длительность вызова через API `performance`, записывает данные в сборщик метрик и может отмечать медленные вызовы.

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
| `slowThreshold` | — | Порог в мс для колбэка медленного вызова |
| `onSlowRequest` | console.warn | Вызывается, когда `duration > slowThreshold` |
| `skipServices` / `skipMethods` | `[]` | Списки пропуска |

Также экспортируются: типы `MetricsCollector` / `PerformanceMetrics` и класс `InMemoryMetricsCollector` (из корня пакета). Для наблюдения за создаваемыми записями `performance.measure` также предусмотрена функция `createPerformanceObserver(cb)`, которая экспортируется только из подпути `/middleware` (`@omnitron-dev/netron-browser/middleware`), а не из корня пакета.

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

Промежуточный обработчик этапа **error**, который нормализует выброшенные ошибки к единому формату `NormalizedError` и (при необходимости) сопоставляет коды с понятными пользователю сообщениями.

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

| Параметр | По умолчанию | Примечания |
| -------- | ------------ | ---------- |
| `transformer` | `defaultErrorTransformer` | `(error, { service, method, transport }) => NormalizedError \| Error` |
| `onError` | — | Вызывается с нормализованной ошибкой |
| `includeStack` | `true` | Включать `error.stack` |
| `includeContext` | `true` | Включать `service` / `method` |
| `errorMessages` | `{}` | Сопоставление «код ошибки → сообщение» |
| `skipServices` / `skipMethods` | `[]` | Списки пропуска |

Также экспортируются: `defaultErrorTransformer`, `CommonErrorMessages` и защитные функции `isRetryableError`, `isClientError`, `isServerError`.

### `createCsrfMiddleware` {#createcsrfmiddleware}

Промежуточный обработчик этапа pre-request для аутентификации в режиме cookie (T#176). Считывает CSRF-cookie и дублирует его в заголовке `X-CSRF-Token` (double-submit). Ничего не делает вне браузера или до установки cookie.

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
| `cookieName` | `'omni_csrf'` | Имя считываемого CSRF-cookie |
| `headerName` | `'X-CSRF-Token'` | Заголовок, в который дублируется токен |
| `skipMethods` | `[]` | Пары `service.method`, освобождённые сервером от проверки |

Регистрируйте этот обработчик вместе с `createAuthMiddleware` при использовании cookie-транспорта токенов; в режиме bearer он не требуется.

## Пользовательское промежуточное ПО {#custom-middleware}

Подойдёт любая функция `(ctx, next)`. Читайте и изменяйте `ctx.request.headers` до вызова `next()`; проверяйте `ctx.response` / `ctx.error` после.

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

## Правила упорядочивания {#ordering-rules}

Внутри каждого этапа обработчики с меньшим значением `priority` выполняются раньше (по умолчанию `100`). Обработчики уровня сервиса и метода объединяются с глобальными, после чего весь набор заново сортируется по приоритету. Типичный порядок выполнения:

| Этап | Приоритет | Обработчик | Назначение |
| ---- | --------- | ---------- | ---------- |
| pre-request | 10 | Auth | Добавить токен до вызова транспорта |
| pre-request | 20 | CSRF | Добавить CSRF-заголовок (режим cookie) |
| pre-request | 30 | Timing (старт) | Засечь время вокруг вызова |
| pre-request | 50 | Tenant / context | Прочие атрибуты запроса |
| post-response | 30 | Logging | Итоговая запись в лог |
| post-response | 50 | Timing (запись) | Зафиксировать задержку |
| error | 10 | Auth error handler | Обновление токена и повтор при 401 |
| error | 100 | Error transform | Нормализовать выброшенную ошибку |
| error | 200 | Sentry | Отправить отчёт и повторно выбросить ошибку |

## Что не является промежуточным ПО {#not-middleware}

Некоторые возможности, которые *выглядят* как промежуточное ПО, настраиваются в другом месте этого пакета — не ищите для них фабрики промежуточного ПО.

### Повторные попытки — параметр `HttpClient` {#retry--an-httpclient-option}

Повторная отправка запроса **не** является промежуточным ПО. Это встроенный параметр `HttpClient`: задайте `retry: true` и `maxRetries`. Задержка растёт экспоненциально (`2^n × 1000ms`) и применяется **только к HTTP-транспорту**.

```typescript
const client = new HttpClient({
  url: 'https://api.example.com',
  retry: true,
  maxRetries: 3,   // default 3 when retry is enabled
});
```

Полный список параметров клиента см. в разделе [Браузерный клиент](./browser.md).

### Предохранитель и кэширование — текучий HTTP-интерфейс {#circuit-breaking--caching--the-fluent-http-interface}

Предохранитель (circuit breaking) и кэширование ответов находятся в **продвинутом текучем HTTP-интерфейсе** (`HttpRemotePeer` / `FluentInterface` — та же поверхность API, что и в `@omnitron-dev/netron-http-core`), а не в конвейере промежуточного ПО:

- **Кэширование** — `HttpCacheManager`, `CacheOptions` (и построитель `.cache({ ... })` для отдельного вызова).
- **Предохранитель** — `CircuitBreakerOptions`.
- **Текучий повтор запросов** — `RetryOptions` с полем `attempts` (например, `.retry({ attempts: 3 })`). Обратите внимание, что поле `attempts` относится к параметрам *текучего* повтора — оно не связано с параметрами `retry`/`maxRetries` у `HttpClient`, описанными выше, и отдельного промежуточного обработчика для повторов не существует.

Эти символы экспортируются из корня пакета для продвинутых сценариев (`HttpCacheManager`, `RetryManager`, `FluentInterface`, `CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`). Они описаны в документации к текучему интерфейсу, а не здесь.

## Лучшие практики {#best-practices}

- **Всегда вызывайте `await next()`.** Запуск без ожидания («fire-and-forget») нарушает порядок выполнения и приводит к потере ответа или ошибки.
- **Инициализируйте `ctx.request.headers` перед записью.** Оба поля могут быть `undefined` (`ctx.request ??= {}; ctx.request.headers ??= {}`).
- **Повторно выбрасывайте ошибку в обработчике ошибок**, если только вы действительно не восстановились после неё — проглатывание ошибки скрывает сбои.
- **Давайте имена своим обработчикам.** Значение `config.name` отображается в метриках конвейера для каждого обработчика (`getMetrics()`).
- **Не логируйте полезную нагрузку в production.** Держите `logRequestPayload` отключённым или используйте `skipServices` / `skipMethods` для чувствительных вызовов.

## См. также {#see-also}

- [Браузерный клиент](./browser.md) — параметры `HttpClient`, включая `retry` / `maxRetries`
- [Аутентификация](./auth.md) — `AuthenticationClient`, транспорты токенов, режим cookie
- [Обработка ошибок](./errors.md) — типы и коды ошибок
- [Транспорты](./transports.md) — то, что оборачивает промежуточное ПО
