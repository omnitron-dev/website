---
sidebar_position: 5
id: "uk/frontend/netron/middleware"
slug: "/uk/docs/frontend/netron/middleware"
title: "Проміжне ПЗ"
description: "Триетапний конвеєр проміжного ПЗ, вбудовані рішення та власне проміжне ПЗ."
locale: "uk"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "01f93642297bb9e7"
---

# Проміжне ПЗ {#middleware}

Конвеєр проміжного ПЗ виконується навколо кожного RPC-виклику —
автентифікація, логування, вимірювання часу, перетворення помилок, CSRF, власні хуки.
Три етапи, впорядковані за пріоритетом у межах кожного.

Проміжне ПЗ у `@omnitron-dev/netron-browser` — це **фабричні
функції, що повертають `MiddlewareFunction`**; класів проміжного ПЗ
тут немає. Ви реєструєте їх на екземплярі `HttpClient` або
`WebSocketClient` (не на `NetronClient` — див.
[Реєстрація проміжного ПЗ](#registering-middleware)).

## Триетапний конвеєр {#three-stage-pipeline}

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
| `post-response` | `MiddlewareStage.POST_RESPONSE` | Після успішного виклику транспорту | Логування/вимірювання відповіді, читання заголовків відповіді |
| `error` | `MiddlewareStage.ERROR` | Після того як транспорт викидає помилку | Оновлення токена й повторна спроба (автентифікація), перетворення помилок |

У межах етапу першим виконується проміжне ПЗ з меншим значенням `priority` (за замовчуванням `100`). `HttpClient` і
`WebSocketClient` виконують `PRE_REQUEST`, транспортний виклик, `POST_RESPONSE`
і `ERROR` як **окремі** проходи конвеєра — проміжне ПЗ на етапі `PRE_REQUEST` не
обгортає мережевий запит у `try { await next(); } catch`, а на етапі
`ERROR` поле `ctx.error` уже заповнене, тоді як `next()` не викидає винятку
(винятки, викинуті всередині проміжного ПЗ на етапі `ERROR`, перехоплюються в `HttpClient`, щоб
зберегти вихідну транспортну помилку). На HTTP-транспорті проміжне ПЗ етапу `ERROR`, яке сигналізує про повторну спробу автентифікації,
ініціює щонайбільше **одне** повторне надсилання запиту, якщо сесія `auth:revision`
не змінилася **і** сервер повернув явну пре-RPC обгортку Titan
401 (без `id`, `success` або `data`) або виклик був позначений як
`idempotent: true`. Порожня відповідь HTTP 401 або збій RPC вимагають
`idempotent: true`, а помилка, викинута в проміжному ПЗ на етапі `POST_RESPONSE`, ніколи
не повторює успішний RPC-виклик (див.
[`createAuthErrorMiddleware`](#createautherrormiddleware)).

> Повторні спроби, кешування та розривання ланцюга (circuit-breaking) у цьому пакеті **не є** проміжним ПЗ —
> див. [Що не є проміжним ПЗ](#not-middleware).

## Структура проміжного ПЗ {#middleware-shape}

Проміжне ПЗ — це звичайна функція: `(ctx, next) => …`. Викличте
`await next()`, щоб виконати решту ланцюга.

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
і повертає `this` (підтримує ланцюжкові виклики). Доступно в `HttpClient` і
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

Або створіть конвеєр заздалегідь і передайте його під час ініціалізації. Опція `middleware` —
це **єдиний** об'єкт `IMiddlewareManager` (екземпляр `MiddlewarePipeline`),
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

**`createClient()` / `NetronClient` не мають опції для проміжного ПЗ.** Високорівневий
API `createClient()` / `NetronClient` **не надає**
опції `middleware`. Щоб зареєструвати проміжне ПЗ, створіть
`HttpClient` або `WebSocketClient` напряму та скористайтеся `.use(...)` (або
опцією конвеєра `middleware`, показаною вище).

## Вбудоване проміжне ПЗ {#built-in-middleware}

Більшість фабрик можна імпортувати з кореня пакета
(`@omnitron-dev/netron-browser`). Два допоміжні обробники **помилок** автентифікації
містяться лише в підшляху `/middleware` — це зазначено безпосередньо в їхньому описі.

### `createAuthMiddleware` {#createauthmiddleware}

Додає токен автентифікації до вихідних запитів на етапі **pre-request**.
Параметр `tokenProvider` є обов'язковим; усе інше — необов'язкове.
Можна передати стратегію `transport` (bearer / cookie / hybrid)
для режиму cookie згідно з T#176; якщо її не вказано, транспорт типу bearer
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
| `tokenProvider` | — | **Обов'язкова.** `{ getToken(): string \| null \| Promise<string \| null>; getTokenType?(): string }` |
| `transport` | bearer (синтезований) | Стратегія `IClientTokenTransport`; режими cookie/hybrid встановлюють `credentials: 'include'` |
| `headerName` | `'Authorization'` | Застаріла опція лише для bearer; ігнорується, якщо передано `transport` |
| `tokenPrefix` | `'Bearer '` | Застаріла опція лише для bearer; ігнорується, якщо передано `transport` |
| `skipServices` | `[]` | Імена сервісів, які потрібно пропускати |
| `skipMethods` | `[]` | Пари `service.method`, які потрібно пропускати |

Допоміжні провайдери токенів:

- `SimpleTokenProvider(token | () => string | null)` — обгортає
  статичний рядок або функцію-гетер.
- `StorageTokenProvider(storage, key)` — зчитує токен із
  `localStorage` / `sessionStorage`.

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> Імпортуйте з **підшляху `/middleware`** —
> `@omnitron-dev/netron-browser/middleware`. Ці два допоміжні методи
> не реекспортуються з кореня пакета.

Проміжне ПЗ етапу **error**, яке обробляє збої автентифікації: у разі коду 401
воно перевіряє, чи `auth:revision` досі збігається з `authClient.getSessionRevision()`
як до, так і після `refreshToken()` (щоб застарілий 401 із попередньої сесії
ніколи не очищав новішу сесію і не повторював запит у її межах), і сигналізує про повторну спробу. HTTP-транспорт
повторює запит лише один раз і тільки тоді, коли збій був явною пре-RPC обгорткою Titan 401
або виклик має `idempotent: true` (порожні відповіді HTTP 401
та помилки RPC вимагають `idempotent: true`, а збої на етапі `POST_RESPONSE` ніколи
не повторюють уже зафіксований виклик). Код 403 викликає `onAccessDenied`, а 429 —
`onRateLimited` (зчитуючи `error.details?.retryAfter` у секундах або
`ctx.response?.headers?.['retry-after']`, за замовчуванням `60` с; не спрацьовує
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
| `authClient` | — | **Обов'язкова.** `AuthenticationClient`, що використовується для оновлення токена |
| `onSessionExpired` | — | Викликається при 401, якщо оновлення токена не вдалося |
| `onAccessDenied` | — | Викликається при 403 з `{ service, method, userId?, requiredPermissions?, details? }` |
| `onRateLimited` | — | Викликається при 429 із значенням `retryAfter` у секундах |
| `maxRetries` | `1` | Максимальна кількість спроб оновлення й повтору |
| `retryStatusCodes` | `[401]` | Коди статусу, які запускають оновлення + повтор |
| `emitEvents` | `true` | Генерувати події в клієнті автентифікації |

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

Підшлях `/middleware` також експортує допоміжні функції класифікації
`errorStatus(error)` (яка перевіряє `TitanError.responseStatus` перед зіставленим
`httpStatus`), `isAuthError(error)` та `isRateLimitError(error)`
(`errorStatus` і `isAuthError` також реекспортуються з
`@omnitron-dev/prism/netron`), а також константи імен подій `AuthErrorEvents`,
що генеруються, коли `emitEvents: true`.

### `createLoggingMiddleware` {#createloggingmiddleware}

Логує метадані запитів, відповіді або помилки залежно від етапу, на якому
зареєстровано це проміжне ПЗ. Оскільки `PRE_REQUEST`, відправлення транспортом, `POST_RESPONSE` і
`ERROR` виконуються як окремі проходи конвеєра, реєстрація на етапі `PRE_REQUEST` виконує логування
до передачі запиту (і не охоплює затримку транспорту); за потреби реєструйте окремі
обробники або передайте його до `POST_RESPONSE` / `ERROR`.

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
| `logRequestPayload` | `false` | Включати `ctx.args` — уникайте в production |
| `logResponsePayload` | `false` | Включати `ctx.response.data` |
| `skipServices` / `skipMethods` | `[]` | Списки винятків |

Також експортуються: інтерфейс `Logger`, клас `ConsoleLogger` і
тип `LogLevel`.

### `createTimingMiddleware` {#createtimingmiddleware}

Вимірює час виконання етапу проміжного ПЗ через API `performance`, записує дані до
колектора та може позначати повільні виклики. Оскільки виконання транспорту відбувається між
проходами `PRE_REQUEST` і `POST_RESPONSE`, а не всередині `next()` етапу `PRE_REQUEST`,
використовуйте `ctx.timing.start` в обробнику `POST_RESPONSE` для вимірювання
наскрізної затримки транспорту.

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
| `slowThreshold` | — | Поріг у мс для зворотного виклику повільного запиту |
| `onSlowRequest` | console.warn | Викликається, коли `duration > slowThreshold` |
| `skipServices` / `skipMethods` | `[]` | Списки винятків |

Також експортуються: типи `MetricsCollector` / `PerformanceMetrics` і
`InMemoryMetricsCollector` (корінь пакета). Для спостереження за згенерованими
записами `performance.measure` також існує функція `createPerformanceObserver(cb)`,
яка експортується лише з підшляху `/middleware`
(`@omnitron-dev/netron-browser/middleware`), а не з кореня пакета.

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

Допоміжний засіб у стилі обгортки, що нормалізує викинуті помилки всередині `try { return await next(); } catch (error)` до узгодженої структури `NormalizedError` і (необов'язково) зіставляє коди зі зрозумілими для користувача повідомленнями.

:::warning{title="Лише для конвеєрів у стилі обгортки"}
`createErrorTransformMiddleware` перехоплює помилки, викинуті викликом `next()`, і **не** зчитує `ctx.error`. Оскільки `HttpClient` і `WebSocketClient` виконують `MiddlewareStage.ERROR` як окремий прохід із уже заповненим `ctx.error` (відкидаючи помилки, викинуті обробниками `ERROR`, і повторно викидаючи вихідну транспортну помилку), реєстрація `createErrorTransformMiddleware` на `HttpClient` або `WebSocketClient` не дає жодного ефекту. На таких клієнтах напишіть обробник `MiddlewareStage.ERROR`, який напряму зчитує `ctx.error` (наприклад, для надсилання звіту в Sentry), і викличте `defaultErrorTransformer(ctx.error, { service: ctx.service, method: ctx.method, transport: ctx.transport })`.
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
| `errorMessages` | `{}` | Мапа «код помилки → повідомлення» |
| `skipServices` / `skipMethods` | `[]` | Списки винятків |

Також експортуються: `defaultErrorTransformer`, `CommonErrorMessages`
і захисники типів `isRetryableError`, `isClientError`,
`isServerError`.

### `createCsrfMiddleware` {#createcsrfmiddleware}

Проміжне ПЗ етапу pre-request для cookie-режиму автентифікації (T#176). Зчитує
CSRF-cookie та дублює його в заголовку `X-CSRF-Token`
(double-submit). Нічого не робить поза браузером або до того, як cookie
буде встановлено.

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

Реєструйте це проміжне ПЗ разом із `createAuthMiddleware`, коли використовуєте
cookie-транспорт токенів; для режиму bearer воно не потрібне.

## Власне проміжне ПЗ {#custom-middleware}

Підійде будь-яка функція вигляду `(ctx, next)`. Зчитуйте й записуйте `ctx.request.headers`
до виклику `next()`; перевіряйте `ctx.response` / `ctx.error` після нього.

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

### Корисні шаблони {#useful-patterns}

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
`ctx.error` напряму — транспортні помилки передаються через `ctx.error`, а не
викидаються викликом `next()`):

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

**Обмеження для конкретних сервісів/методів** через конфігурацію (`methods` зіставляється з
простою назвою методу `ctx.method`, а не з `service.method`):

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /^(create|update|delete)$/,
});
```

## Правила впорядкування {#ordering-rules}

У межах одного етапу першим виконується middleware з меншим значенням `priority` (за замовчуванням `100`).
Middleware рівня сервісу та методу об'єднуються з глобальними
middleware, після чого весь набір повторно сортується за пріоритетом. Типовий
порядок:

| Етап | Пріоритет | Middleware | Призначення |
| ---- | --------- | ---------- | ----------- |
| pre-request | 10 | Автентифікація | Додати токен перед передачею транспортом |
| pre-request | 20 | CSRF | Додати заголовок CSRF (режим cookie) |
| pre-request | 30 | Вимірювання часу (початок) | Зафіксувати межі виклику |
| pre-request | 50 | Орендар / контекст | Інші атрибути запиту |
| post-response | 30 | Логування | Фінальний запис у лог |
| post-response | 50 | Вимірювання часу (запис) | Зафіксувати затримку |
| error | 10 | Обробник помилок автентифікації | Оновити токен і повторити при 401 |
| error | 100 | Трансформація помилки | Нормалізувати викинуту помилку |
| error | 200 | Sentry | Надіслати звіт і повторно викинути помилку |

## Що не є middleware {#not-middleware}

Деякі можливості, які *виглядають* як middleware, налаштовуються
в інших частинах цього пакета — не шукайте для них фабрик
middleware.

### Повторні спроби — параметр `HttpClient` {#retry--an-httpclient-option}

Повторне виконання запиту — це **не** middleware. Це вбудований
параметр `HttpClient`: укажіть `retry: true` та `maxRetries` і позначте кожен
виклик, придатний до повторення, за допомогою `{ idempotent: true }` (`HttpClient` ніколи не повторює
неідемпотентний виклик автоматично). `HttpClient` повторює **лише збої
`fetch()` мережевого рівня** з експоненційною затримкою (`Math.min(2 ** attempt * 1000, 30_000)` мс);
він не повторює відповіді HTTP `429`/`503` і не зчитує `retryAfterMs`. Для
повторних спроб з урахуванням статусів `429`/`503` і мінімальних затримок `Retry-After` (`retryAfterMs`) використовуйте
гнучкий HTTP-інтерфейс (`RetryManager` / `.retry({ ... })`), описаний нижче.

```typescript
const client = new HttpClient({
  url: 'https://api.example.com',
  retry: true,
  maxRetries: 3,   // default 3 when retry is enabled
});

// Only calls marked idempotent are retried on transient failures:
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

Повний перелік параметрів клієнта дивіться в розділі [Браузерний клієнт](./browser.md).

### Запобіжник та кешування — гнучкий HTTP-інтерфейс {#circuit-breaking--caching--the-fluent-http-interface}

Механізм запобіжника (circuit breaking) і кешування відповідей реалізовані в **розширеному
гнучкому HTTP-інтерфейсі** (`HttpRemotePeer` / `FluentInterface` —
той самий API, що й у `@omnitron-dev/netron-http-core`), а не в
конвеєрі middleware:

- **Кешування** — `HttpCacheManager`, `CacheOptions` (і
  покликовий гнучкий конструктор `.cache({ ... })`).
- **Запобіжник (circuit breaking)** — `CircuitBreakerOptions`.
- **Гнучкі повторні спроби** — `RetryOptions` із полем `attempts`
  (наприклад, `.retry({ attempts: 3 })`). Зауважте, що це поле `attempts` є
  параметром *гнучкого* механізму повторних спроб — воно не пов'язане з
  параметрами `retry`/`maxRetries` клієнта `HttpClient`, наведеними вище, а окремого
  middleware для повторних спроб не існує.

Ці сутності експортуються з кореня пакета для розширеного використання
(`HttpCacheManager`, `RetryManager`, `FluentInterface`,
`CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`). Вони
задокументовані разом із гнучким інтерфейсом, а не тут.

## Найкращі практики {#best-practices}

- **Завжди викликайте `await next()`.** Запуск без очікування порушує порядок виконання та
  призводить до втрати відповіді або помилки.
- **Ініціалізуйте `ctx.request.headers` перед записом.** Обидва поля можуть бути
  `undefined` (`ctx.request ??= {}; ctx.request.headers ??= {}`).
- **Спостерігайте за `ctx.error` у `MiddlewareStage.ERROR`, не очікуючи заміни помилки.**
  `HttpClient` та `WebSocketClient` відкидають помилки, викинуті middleware етапу `ERROR`,
  і повторно викидають початкову транспортну помилку після завершення етапу.
- **Надавайте імена своїм middleware.** Значення `config.name` відображається в
  метриках конвеєра для кожного middleware (`getMetrics()`).
- **Не логуйте корисне навантаження в продакшені.** Залишайте `logRequestPayload`
  вимкненим або використовуйте `skipServices` / `skipMethods` для конфіденційних викликів.

## Дивіться також {#see-also}

- [Браузерний клієнт](./browser.md) — параметри `HttpClient`, зокрема `retry` / `maxRetries`
- [Автентифікація](./auth.md) — `AuthenticationClient`, транспорти токенів, режим cookie
- [Обробка помилок](./errors.md) — типи та коди помилок
- [Транспорти](./transports.md) — що саме обгортає middleware
