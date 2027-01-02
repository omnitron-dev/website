---
sidebar_position: 5
id: "uk/frontend/netron/middleware"
slug: "/uk/docs/frontend/netron/middleware"
title: "Проміжне ПЗ"
description: "Трьохетапний конвеєр проміжного ПЗ, вбудовані фабрики, власне проміжне ПЗ."
locale: "uk"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "763816b799882ae3"
---

# Проміжне ПЗ {#middleware}

Конвеєр проміжного ПЗ (middleware) виконується навколо кожного RPC-виклику —
автентифікація, логування, вимірювання часу, перетворення помилок, CSRF, власні хуки.
Три етапи, пріоритезовані в межах кожного.

Проміжне ПЗ у `@omnitron-dev/netron-browser` — це **фабричні
функції, що повертають `MiddlewareFunction`** — класів
проміжного ПЗ немає. Ви реєструєте їх на `HttpClient` або
`WebSocketClient` (не на `NetronClient` — див.
[Реєстрація проміжного ПЗ](#registering-middleware)).

## Трьохетапний конвеєр {#three-stage-pipeline}

```mermaid
flowchart LR
  Inv["client.invoke(...)"] --> Pre[pre-request stage]
  Pre --> Send[transport.send]
  Send -- ok --> Post[post-response stage]
  Send -- throws --> Err[error stage]
  Post --> Out[return value]
  Err --> Out
```

| Етап | Константа | Коли виконується | Типові сценарії використання |
| ---- | --------- | ---------------- | ---------------------------- |
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | Перед викликом транспорту | Додавання заголовка автентифікації, додавання CSRF-токена, початок відліку часу |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | Після успішного виклику транспорту | Логування/вимірювання відповіді, зчитування заголовків відповіді |
| `error` | `MiddlewareStage.ERROR` | Після того, як транспорт викидає помилку | Оновлення токена та повторна спроба (автентифікація), перетворення помилок |

У межах етапу менше значення `priority` виконується першим (за замовчуванням `100`). `HttpClient` і
`WebSocketClient` виконують `PRE_REQUEST`, виклик транспорту, `POST_RESPONSE`
та `ERROR` як **окремі** проходи конвеєра — проміжне ПЗ на етапі `PRE_REQUEST` не
обгортає мережевий запит у `try { await next(); } catch`, а на етапі
`ERROR` поле `ctx.error` вже заповнене, тоді як `next()` не викидає винятків
(винятки, викинуті всередині проміжного ПЗ на етапі `ERROR`, перехоплюються `HttpClient`, щоб
зберегти початкову помилку транспорту). На HTTP-транспорті проміжне ПЗ етапу `ERROR`, яке сигналізує про повторну спробу автентифікації,
ініціює щонайбільше **одне** повторне надсилання запиту, коли сесія `auth:revision`
не змінилася **і** сервер повернув явну pre-RPC обгортку Titan
401 (без `id`, `success` або `data`), або виклик був позначений як
`idempotent: true`. Порожній HTTP 401 або помилка RPC вимагає
`idempotent: true`, а помилка, викинута у проміжному ПЗ етапу `POST_RESPONSE`, ніколи
не повторює успішний RPC-виклик (див.
[`createAuthErrorMiddleware`](#createautherrormiddleware)).

> Повторні спроби (retry), кешування та автоматичне розмикання кола (circuit-breaking) **не** є проміжним ПЗ у
> цьому пакеті — див. [Що не є проміжним ПЗ](#not-middleware).

## Структура проміжного ПЗ {#middleware-shape}

Проміжне ПЗ — це звичайна функція: `(ctx, next) => …`. Викличте
`await next()`, щоб виконати решту ланцюжка.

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

Конфігурація окремого проміжного ПЗ, що передається у `client.use(mw, config?, stage?)`, має тип
`Partial<MiddlewareConfig>` (кожне поле, включно з `name`, є необов'язковим):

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

## Реєстрація проміжного ПЗ {#registering-middleware}

`client.use(middleware, config?, stage?)` реєструє проміжне ПЗ
і повертає `this` (підтримує ланцюжкові виклики). Доступно на `HttpClient` і
`WebSocketClient`. Значення `stage` за замовчуванням —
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

Або створіть конвеєр заздалегідь і передайте його. Опція `middleware`
— це **один** екземпляр `IMiddlewareManager` (екземпляр `MiddlewarePipeline`),
а **не масив**:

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

**`createClient()` / `NetronClient` не має опції `middleware`.**
Високорівневий API `createClient()` / `NetronClient` **не** надає
опції для проміжного ПЗ. Щоб зареєструвати проміжне ПЗ, створіть
`HttpClient` або `WebSocketClient` напряму та використовуйте `.use(...)` (або
опцію конвеєра `middleware` вище).

## Вбудоване проміжне ПЗ {#built-in-middleware}

Більшість фабрик можна імпортувати з кореня пакета
(`@omnitron-dev/netron-browser`). Два хелпери для **помилок** автентифікації
розташовані лише в підшляху `/middleware` — це зазначено окремо.

### `createAuthMiddleware` {#createauthmiddleware}

Додає токен автентифікації до вихідних запитів на етапі **pre-request**.
`tokenProvider` є обов'язковим; усе інше — необов'язкове.
Стратегію `transport` (bearer / cookie / hybrid) можна передати
для cookie-режиму T#176; якщо її не вказано, bearer-транспорт
синтезується із застарілих опцій `headerName` / `tokenPrefix`.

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

| Опція | За замовчуванням | Примітки |
| ----- | ---------------- | -------- |
| `tokenProvider` | — | **Обов'язково.** `{ getToken(): string \| null \| Promise<string \| null>; getTokenType?(): string }` |
| `transport` | bearer (синтезований) | Стратегія `IClientTokenTransport`; cookie/hybrid встановлюють `credentials: 'include'` |
| `headerName` | `'Authorization'` | Застаріле лише для bearer; ігнорується, якщо задано `transport` |
| `tokenPrefix` | `'Bearer '` | Застаріле лише для bearer; ігнорується, якщо задано `transport` |
| `skipServices` | `[]` | Імена сервісів для пропуску |
| `skipMethods` | `[]` | Пари `service.method` для пропуску |

Хелпери постачальника токенів:

- `SimpleTokenProvider(token | () => string | null)` — обгортає
  статичний рядок або геттер.
- `StorageTokenProvider(storage, key)` — зчитує з
  `localStorage` / `sessionStorage`.

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> Імпортуйте з **підшляху `/middleware`** —
> `@omnitron-dev/netron-browser/middleware`. Ці два хелпери
> не реекспортуються з кореня пакета.

Проміжне ПЗ етапу **error**, яке обробляє помилки автентифікації: при 401
воно перевіряє, чи `auth:revision` досі збігається з `authClient.getSessionRevision()`
і до, і після `refreshToken()` (щоб застаріла відповідь 401 з попередньої сесії
ніколи не очищувала й не повторювала запит у новішій сесії), та сигналізує про повторну спробу. HTTP-транспорт
повторно надсилає запит один раз лише тоді, коли помилка була явною pre-RPC обгорткою Titan 401
або виклик містить `idempotent: true` (порожні відповіді HTTP 401
та помилки RPC вимагають `idempotent: true`, а збої на етапі `POST_RESPONSE` ніколи
не повторюють зафіксований виклик). 403 викликає `onAccessDenied`, а 429 викликає
`onRateLimited` (зчитуючи `error.details?.retryAfter` у секундах або
`ctx.response?.headers?.['retry-after']`, зі значенням за замовчуванням `60` с; не спрацьовує
на `503` і не зчитує `error.retryAfterMs`). Реєструйте його на етапі `ERROR`.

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

| Опція | За замовчуванням | Примітки |
| ----- | ---------------- | -------- |
| `authClient` | — | **Обов'язково.** `AuthenticationClient`, що використовується для оновлення |
| `onSessionExpired` | — | Викликається при 401, коли оновлення не вдалося |
| `onAccessDenied` | — | Викликається при 403 з `{ service, method, userId?, requiredPermissions?, details? }` |
| `onRateLimited` | — | Викликається при 429 із `retryAfter` у секундах |
| `maxRetries` | `1` | Максимальна кількість спроб оновлення та повтору |
| `retryStatusCodes` | `[401]` | Коди, що запускають оновлення та повтор |
| `emitEvents` | `true` | Випромінювати події на клієнті автентифікації |

Також є скорочена форма:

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

Підшлях `/middleware` також експортує хелпери класифікації
`errorStatus(error)` (який перевіряє `TitanError.responseStatus` перед зіставленим
`httpStatus`), `isAuthError(error)` і `isRateLimitError(error)`
(`errorStatus` та `isAuthError` також реекспортуються з
`@omnitron-dev/prism/netron`), а також константи імен подій `AuthErrorEvents`,
що випромінюються при `emitEvents: true`.

### `createLoggingMiddleware` {#createloggingmiddleware}

Логує метадані запитів і відповіді через обгортку навколо `next()` (`try { await
next(); } catch ...`). Оскільки `PRE_REQUEST`, відправка транспортом,
`POST_RESPONSE` та `ERROR` виконуються як окремі проходи конвеєра, реєстрація його в
`PRE_REQUEST` виконує логування перед передачею (і не охоплює затримку транспорту)
та перехоплює лише помилки, викинуті наступним проміжним ПЗ у межах того самого проходу
— воно ніколи не читає `ctx.error`. Щоб логувати збої транспорту або RPC на етапі
`MiddlewareStage.ERROR`, зареєструйте власне проміжне ПЗ для помилок, яке перевіряє
`ctx.error` напряму.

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

| Опція | За замовчуванням | Примітки |
| ----- | ---------------- | -------- |
| `logger` | `new ConsoleLogger()` | Будь-який `Logger` (`debug`/`info`/`warn`/`error`) |
| `requestLogLevel` | `'info'` | `LogLevel` |
| `responseLogLevel` | `'info'` | `LogLevel` |
| `errorLogLevel` | `'error'` | `LogLevel` |
| `logRequestPayload` | `false` | Включати `ctx.args` — уникайте у продакшені |
| `logResponsePayload` | `false` | Включати `ctx.response.data` |
| `skipServices` / `skipMethods` | `[]` | Списки пропуску |

Також експортуються: інтерфейс `Logger`, клас `ConsoleLogger` і
тип `LogLevel`.

### `createTimingMiddleware` {#createtimingmiddleware}

Вимірює виконання етапу проміжного ПЗ через `performance` API, записує дані у
колектор і може позначати повільні запити. Оскільки виконання транспорту відбувається між
проходами `PRE_REQUEST` і `POST_RESPONSE`, а не всередині `next()` етапу `PRE_REQUEST`,
використовуйте `ctx.timing.start` в обробнику `POST_RESPONSE`, коли вимірюєте
наскрізну затримку транспорту.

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

| Опція | За замовчуванням | Примітки |
| ----- | ---------------- | -------- |
| `collector` | — | `MetricsCollector`; надається `InMemoryMetricsCollector` |
| `onMeasure` | — | `(metrics: PerformanceMetrics) => void` для кожного виклику |
| `slowThreshold` | — | Поріг у мс для колбеку повільних викликів |
| `onSlowRequest` | console.warn | Викликається, коли `duration > slowThreshold` |
| `skipServices` / `skipMethods` | `[]` | Списки пропуску |

Також експортуються: типи `MetricsCollector` / `PerformanceMetrics` та
`InMemoryMetricsCollector` (корінь пакета). Для спостереження за випущеними
записами `performance.measure` також існує `createPerformanceObserver(cb)`,
який експортується лише з підшляху `/middleware`
(`@omnitron-dev/netron-browser/middleware`), а не з кореня пакета.

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

Хелпер у стилі обгортки, який нормалізує викинуті помилки всередині `try { return await next(); } catch (error)` до узгодженої структури `NormalizedError` і (за потреби) зіставляє коди з повідомленнями для користувача.

:::warning{title="Лише для конвеєрів у стилі обгортки"}
`createErrorTransformMiddleware` перехоплює помилки, викинуті `next()`, і **не** читає `ctx.error`. Оскільки `HttpClient` і `WebSocketClient` виконують `MiddlewareStage.ERROR` як окремий прохід із уже заповненим `ctx.error` (відкидаючи помилки, викинуті обробниками `ERROR`, і повторно викидаючи початкову помилку транспорту), реєстрація `createErrorTransformMiddleware` на `HttpClient` або `WebSocketClient` нічого не робить. На цих клієнтах напишіть обробник `MiddlewareStage.ERROR`, який напряму читає `ctx.error` (наприклад, для надсилання до Sentry), і викличте `defaultErrorTransformer(ctx.error, { service: ctx.service, method: ctx.method, transport: ctx.transport })`.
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

| Опція | За замовчуванням | Примітки |
| ----- | ---------------- | -------- |
| `transformer` | `defaultErrorTransformer` | `(error, { service, method, transport }) => NormalizedError \| Error` |
| `onError` | — | Викликається з нормалізованою помилкою |
| `includeStack` | `true` | Включати `error.stack` |
| `includeContext` | `true` | Включати `service` / `method` |
| `errorMessages` | `{}` | Мапа код помилки → повідомлення |
| `skipServices` / `skipMethods` | `[]` | Списки пропуску |

Також експортуються: `defaultErrorTransformer`, `CommonErrorMessages`
і предикати `isRetryableError`, `isClientError`,
`isServerError`.

### `createCsrfMiddleware` {#createcsrfmiddleware}

Проміжне ПЗ етапу pre-request для автентифікації в cookie-режимі (T#176). Зчитує
CSRF-cookie і дублює його в заголовку `X-CSRF-Token`
(double-submit). Нічого не робить поза браузером або до того, як cookie
встановлено.

```typescript
import { createCsrfMiddleware } from '@omnitron-dev/netron-browser';

client.use(createCsrfMiddleware({
  // cookieName: 'omni_csrf',   // default
  // headerName: 'X-CSRF-Token', // default
  skipMethods: ['auth@1.0.0.signin', 'auth@1.0.0.refresh'],
}));
```

| Опція | За замовчуванням | Примітки |
| ----- | ---------------- | -------- |
| `cookieName` | `'omni_csrf'` | CSRF-cookie для зчитування |
| `headerName` | `'X-CSRF-Token'` | Заголовок для дублювання значення |
| `skipMethods` | `[]` | Пари `service.method`, які сервер звільнив від перевірки |

Реєструйте це разом із `createAuthMiddleware`, коли використовуєте
cookie-транспорт токенів; для режиму bearer воно не потрібне.

## Власне проміжне ПЗ {#custom-middleware}

Підійде будь-яка функція `(ctx, next)`. Зчитуйте або змінюйте `ctx.request.headers`
до `next()`; перевіряйте `ctx.response` / `ctx.error` після.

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

### Корисні патерни {#useful-patterns}

**Пропуск транспорту при влучанні в кеш** (встановіть `skipRemaining` і
заповніть `ctx.response`):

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

**Тегування помилок для Sentry** (реєструйте на етапі `ERROR` і перевіряйте
`ctx.error` напряму — помилки транспорту передаються через `ctx.error`, а не
викидаються через `next()`):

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

**Обмеження конкретними сервісами/методами** через конфігурацію (`methods` зіставляється з
коротким іменем методу `ctx.method`, а не `service.method`):

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /^(create|update|delete)$/,
});
```

## Правила впорядкування {#ordering-rules}

У межах етапу middleware з нижчим значенням `priority` виконується першим (за замовчуванням `100`). Middleware рівня сервісу та методу об'єднуються з глобальним middleware, після чого весь набір повторно сортується за пріоритетом. Типовий порядок виконання:

| Етап | Пріоритет | Middleware | Призначення |
| ----- | -------- | ---------- | --- |
| pre-request | 10 | Auth | Додати токен перед передачею транспорту |
| pre-request | 20 | CSRF | Додати CSRF-заголовок (режим cookie) |
| pre-request | 30 | Timing (початок) | Задати межі відліку часу виклику |
| pre-request | 50 | Орендар / контекст | Інші атрибути запиту |
| post-response | 30 | Логування | Фінальний запис у лог |
| post-response | 50 | Timing (запис) | Зафіксувати затримку |
| error | 10 | Обробник помилок автентифікації | Оновити токен і повторити запит при 401 |
| error | 100 | Перетворення помилок | Нормалізувати викинуту помилку |
| error | 200 | Sentry | Надіслати звіт, а потім повторно викинути помилку |

## Що не є middleware {#not-middleware}

Деякі можливості, які *виглядають* як middleware, налаштовуються в інших місцях цього пакета — не шукайте для них фабрик middleware.

### Повторні спроби — опція `HttpClient` {#retry--an-httpclient-option}

Повторне виконання запиту (retry) — це **не** middleware. Це вбудована опція `HttpClient`: встановіть `retry: true` та `maxRetries` і позначте кожен виклик, який можна повторювати, параметром `{ idempotent: true }` (`HttpClient` ніколи не повторює неідемпотентний виклик автоматично). `HttpClient` повторює **лише мережеві збої `fetch()`** з експоненційною затримкою (`Math.min(2 ** attempt * 1000, 30_000)` мс); він не повторює запити у відповідь на HTTP-статуси `429`/`503` і не зчитує `retryAfterMs`. Для повторних спроб з урахуванням статусів `429`/`503` та мінімальних затримок `Retry-After` (`retryAfterMs`) використовуйте fluent HTTP-інтерфейс (`RetryManager` / `.retry({ ... })`), описаний нижче.

```typescript
const client = new HttpClient({
  url: 'https://api.example.com',
  retry: true,
  maxRetries: 3,   // default 3 when retry is enabled
});

// Only calls marked idempotent are retried on transient failures:
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

Повний перелік опцій клієнта дивіться в розділі [Браузерний клієнт](./browser.md).

### Запобіжник (circuit breaker) та кешування — fluent HTTP-інтерфейс {#circuit-breaking--caching--the-fluent-http-interface}

Механізм запобіжника (circuit-breaking) та кешування відповідей реалізовані в **розширеному fluent HTTP-інтерфейсі** (`HttpRemotePeer` / `FluentInterface` — той самий API, що й у `@omnitron-dev/netron-http-core`), а не в конвеєрі middleware:

- **Кешування** — `HttpCacheManager`, `CacheOptions` (а також fluent-конструктор `.cache({ ... })` для окремого виклику).
- **Запобіжник (circuit breaking)** — `CircuitBreakerOptions`.
- **Повторні спроби у fluent-інтерфейсі** — `RetryOptions` із полем `attempts` (наприклад, `.retry({ attempts: 3 })`). Зверніть увагу, що це поле `attempts` є опцією *fluent*-повторів — воно не пов'язане з опціями `retry`/`maxRetries` у `HttpClient`, розглянутими вище, і окремого middleware для повторних спроб не існує.

Ці сутності експортуються з кореня пакета для розширеного використання (`HttpCacheManager`, `RetryManager`, `FluentInterface`, `CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`). Вони задокументовані разом із fluent-інтерфейсом, а не в цьому розділі.

## Найкращі практики {#best-practices}

- **Завжди викликайте `await next()`.** Виклик у стилі «fire-and-forget» порушує порядок виконання та призводить до втрати відповіді або помилки.
- **Ініціалізуйте `ctx.request.headers` перед записом.** Обидва поля можуть бути `undefined` (`ctx.request ??= {}; ctx.request.headers ??= {}`).
- **Відстежуйте `ctx.error` на етапі `MiddlewareStage.ERROR`, не розраховуючи на заміну помилки.** `HttpClient` та `WebSocketClient` відкидають помилки, викинуті middleware етапу `ERROR`, і після завершення етапу повторно викидають початкову транспортну помилку.
- **Давайте імена своїм middleware.** Значення `config.name` відображається в метриках конвеєра для кожного окремого middleware (`getMetrics()`).
- **Не логуйте корисні навантаження (payload) у продакшені.** Залишайте `logRequestPayload` вимкненим або використовуйте `skipServices` / `skipMethods` для конфіденційних викликів.

## Дивіться також {#see-also}

- [Браузерний клієнт](./browser.md) — опції `HttpClient`, включно з `retry` / `maxRetries`
- [Автентифікація](./auth.md) — `AuthenticationClient`, транспорти токенів, режим cookie
- [Обробка помилок](./errors.md) — типи та коди помилок
- [Транспорти](./transports.md) — що саме обгортає middleware
