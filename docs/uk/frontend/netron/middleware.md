---
sidebar_position: 5
id: "uk/frontend/netron/middleware"
slug: "/uk/docs/frontend/netron/middleware"
title: "Проміжне ПЗ"
description: "Трьохетапний конвеєр проміжного ПЗ, вбудовані модулі та власне проміжне ПЗ."
locale: "uk"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "dac719923927a666"
---

# Проміжне ПЗ {#middleware}

Конвеєр проміжного ПЗ виконується навколо кожного RPC-виклику —
автентифікація, логування, вимірювання часу, перетворення помилок, CSRF, власні хуки.
Три етапи з пріоритезацією всередині кожного.

Проміжне ПЗ в `@omnitron-dev/netron-browser` — це **фабричні
функції, які повертають `MiddlewareFunction`** — класів
проміжного ПЗ немає. Ви реєструєте їх в `HttpClient` або
`WebSocketClient` (не в `NetronClient` — див.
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
| ----- | -------- | ---- | ------------ |
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | Перед викликом транспорту | Додавання заголовка автентифікації, додавання CSRF-токена, старт вимірювання часу |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | Після успішного виклику транспорту | Логування/вимірювання відповіді, зчитування заголовків відповіді |
| `error` | `MiddlewareStage.ERROR` | Після викидання помилки транспортом | Оновлення токена та повторна спроба (автентифікація), перетворення помилок |

У межах етапу проміжне ПЗ із меншим значенням `priority` виконується першим (за замовчуванням `100`). `HttpClient` і
`WebSocketClient` виконують `PRE_REQUEST`, виклик транспорту, `POST_RESPONSE`
та `ERROR` як **окремі** проходи конвеєра — проміжне ПЗ етапу `PRE_REQUEST` не
обгортає мережевий запит у `try { await next(); } catch`, а на етапі
`ERROR` поле `ctx.error` уже заповнене, тоді як `next()` не викидає винятків
(винятки, викинуті всередині проміжного ПЗ етапу `ERROR`, перехоплює `HttpClient`,
щоб зберегти початкову помилку транспорту). На HTTP-транспорті проміжне ПЗ етапу `ERROR`, яке сигналізує про повторну спробу автентифікації,
запускає щонайбільше **одне** повторне надсилання запиту, якщо сесія `auth:revision`
не змінилася **і** або сервер повернув явну обгортку Titan
401 до RPC (без `id`, `success` чи `data`), або виклик було позначено як
`idempotent: true`. Порожня відповідь HTTP 401 або збій RPC вимагають
`idempotent: true`, а помилка, викинута в проміжному ПЗ етапу `POST_RESPONSE`, ніколи
не відтворює повторно успішний RPC-виклик (див.
[`createAuthErrorMiddleware`](#createautherrormiddleware)).

> Повторні спроби, кешування та запобіжник (circuit-breaking) **не** є
> проміжним ПЗ у цьому пакеті — див. [Не проміжне ПЗ](#not-middleware).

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

Конфігурація для конкретного проміжного ПЗ, що передається до `client.use(mw, config?, stage?)`, має тип
`Partial<MiddlewareConfig>` (усі поля, включно з `name`, є необов'язковими):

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
і повертає `this` (підтримує ланцюжкові виклики). Доступний в `HttpClient` і
`WebSocketClient`. За замовчуванням `stage` має значення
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

Або сформуйте конвеєр заздалегідь і передайте його під час створення. Опція `middleware`
приймає **один** об'єкт `IMiddlewareManager` (екземпляр `MiddlewarePipeline`)
— **не масив**:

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

**`createClient()` / `NetronClient` не мають опції для проміжного ПЗ.**
Високорівневий API `createClient()` / `NetronClient` **не** надає
опції для проміжного ПЗ. Щоб зареєструвати проміжне ПЗ, створіть
`HttpClient` або `WebSocketClient` безпосередньо та використайте `.use(...)` (або
опцію конвеєра `middleware`, описану вище).

## Вбудоване проміжне ПЗ {#built-in-middleware}

Більшість фабрик можна імпортувати з кореня пакета
(`@omnitron-dev/netron-browser`). Два допоміжні модулі **помилок** автентифікації
доступні лише на підшляху `/middleware` — це зазначено безпосередньо в тексті.

### `createAuthMiddleware` {#createauthmiddleware}

Додає токен автентифікації до вихідних запитів на етапі **pre-request**.
Параметр `tokenProvider` є обов'язковим; усе інше — необов'язкове.
Стратегію `transport` (bearer / cookie / hybrid) можна передати
для режиму cookie згідно з T#176; якщо її не вказано, bearer-транспорт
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
| ------ | ------- | ----- |
| `tokenProvider` | — | **Обов'язковий.** `{ getToken(): string \| null \| Promise<string \| null>; getTokenType?(): string }` |
| `transport` | bearer (синтезований) | Стратегія `IClientTokenTransport`; режими cookie/hybrid встановлюють `credentials: 'include'` |
| `headerName` | `'Authorization'` | Застаріла опція лише для bearer; ігнорується, якщо передано `transport` |
| `tokenPrefix` | `'Bearer '` | Застаріла опція лише для bearer; ігнорується, якщо передано `transport` |
| `skipServices` | `[]` | Імена сервісів, які слід пропускати |
| `skipMethods` | `[]` | Пари `service.method`, які слід пропускати |

Допоміжні провайдери токенів:

- `SimpleTokenProvider(token | () => string | null)` — обгортає
  статичний рядок або функцію-геттер.
- `StorageTokenProvider(storage, key)` — зчитує токен із
  `localStorage` / `sessionStorage`.

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> Імпортуйте з **підшляху `/middleware`** —
> `@omnitron-dev/netron-browser/middleware`. Ці два допоміжні модулі
> не реекспортуються з кореня пакета.

Проміжне ПЗ етапу **error**, яке обробляє помилки автентифікації: при отриманні 401
воно перевіряє, що `auth:revision` усе ще відповідає `authClient.getSessionRevision()`
як до, так і після `refreshToken()` (щоб застаріла помилка 401 з попередньої сесії
ніколи не очищала нову сесію та не запускала повторні спроби в ній), і сигналізує про повторну спробу. HTTP-транспорт
надсилає запит повторно один раз лише тоді, коли збій був явною обгорткою Titan 401
до RPC або виклик має `idempotent: true` (порожні відповіді HTTP 401
та помилки RPC вимагають `idempotent: true`, а збої `POST_RESPONSE` ніколи не
відтворюють уже виконаний виклик). Помилки 403 і 429 передаються через колбеки (із використанням
розпізнаного інтервалу `retryAfterMs` / `Retry-After` для 429/503). Реєструйте його на
етапі `ERROR`.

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
| ------ | ------- | ----- |
| `authClient` | — | **Обов'язковий.** `AuthenticationClient`, що використовується для оновлення |
| `onSessionExpired` | — | Викликається при 401, коли оновлення не вдалося |
| `onAccessDenied` | — | Викликається при 403 з `{ service, method, userId?, requiredPermissions?, details? }` |
| `onRateLimited` | — | Викликається при 429 зі значенням `retryAfter` у секундах |
| `maxRetries` | `1` | Максимальна кількість спроб оновлення та повтору |
| `retryStatusCodes` | `[401]` | Коди, що запускають оновлення + повтор |
| `emitEvents` | `true` | Генерувати події в клієнті автентифікації |

Також є скорочений варіант:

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
(`errorStatus` та `isAuthError` також реекспортуються з
`@omnitron-dev/prism/netron`), а також константи імен подій `AuthErrorEvents`,
які генеруються, коли `emitEvents: true`.

### `createLoggingMiddleware` {#createloggingmiddleware}

Логує метадані запитів, відповіді або помилки залежно від етапу, на якому його
зареєстровано. Оскільки `PRE_REQUEST`, відправлення транспортом, `POST_RESPONSE` і
`ERROR` виконуються як окремі проходи конвеєра, реєстрація в `PRE_REQUEST` логує
перед надсиланням (і не охоплює затримку транспорту); реєструйте окремі
обробники або передавайте його в `POST_RESPONSE` / `ERROR` за потреби.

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
| ------ | ------- | ----- |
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

Вимірює виконання етапу проміжного ПЗ за допомогою `performance` API, записує до
колектора та може позначати повільні тривалості. Оскільки виконання транспорту відбувається між
проходами `PRE_REQUEST` і `POST_RESPONSE`, а не всередині
`next()` етапу `PRE_REQUEST`, використовуйте `ctx.timing.start` в обробнику `POST_RESPONSE` для вимірювання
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
| ------ | ------- | ----- |
| `collector` | — | `MetricsCollector`; надається `InMemoryMetricsCollector` |
| `onMeasure` | — | `(metrics: PerformanceMetrics) => void` для кожного виклику |
| `slowThreshold` | — | Поріг у мс для колбеку повільного виклику |
| `onSlowRequest` | console.warn | Викликається, коли `duration > slowThreshold` |
| `skipServices` / `skipMethods` | `[]` | Списки винятків |

Також експортуються: типи `MetricsCollector` / `PerformanceMetrics` та
`InMemoryMetricsCollector` (корінь пакета). Для спостереження за створеними
записами `performance.measure` також є `createPerformanceObserver(cb)`,
який експортується лише з підшляху `/middleware`
(`@omnitron-dev/netron-browser/middleware`), а не з кореня пакета.

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

Допоміжний модуль етапу **error**, який нормалізує помилки до узгодженої
структури `NormalizedError` і (опціонально) зіставляє коди зі зрозумілими користувачеві повідомленнями.
Реєструйте його на етапі `MiddlewareStage.ERROR` (зверніть увагу, що `HttpClient` і
`WebSocketClient` запускають `ERROR` як окремий прохід, де `ctx.error` уже встановлено,
замість викидання з `next()`, тому перевіряйте `ctx.error` безпосередньо під час
написання власного проміжного ПЗ етапу помилок):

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

| Опція | За замовчуванням | Примітки |
| ------ | ------- | ----- |
| `transformer` | `defaultErrorTransformer` | `(error, { service, method, transport }) => NormalizedError \| Error` |
| `onError` | — | Викликається з нормалізованою помилкою |
| `includeStack` | `true` | Включати `error.stack` |
| `includeContext` | `true` | Включати `service` / `method` |
| `errorMessages` | `{}` | Відображення код помилки → повідомлення |
| `skipServices` / `skipMethods` | `[]` | Списки винятків |

Також експортуються: `defaultErrorTransformer`, `CommonErrorMessages`,
а також предикати-захисники `isRetryableError`, `isClientError`,
`isServerError`.

### `createCsrfMiddleware` {#createcsrfmiddleware}

Проміжне ПЗ етапу pre-request для автентифікації в режимі cookie (T#176). Зчитує
CSRF-cookie та дублює його в заголовку `X-CSRF-Token`
(double-submit). Не виконує жодних дій поза браузером або до встановлення
cookie.

```typescript
import { createCsrfMiddleware } from '@omnitron-dev/netron-browser';

client.use(createCsrfMiddleware({
  // cookieName: 'omni_csrf',   // default
  // headerName: 'X-CSRF-Token', // default
  skipMethods: ['auth@1.0.0.signin', 'auth@1.0.0.refresh'],
}));
```

| Опція | За замовчуванням | Примітки |
| ------ | ------- | ----- |
| `cookieName` | `'omni_csrf'` | CSRF-cookie для зчитування |
| `headerName` | `'X-CSRF-Token'` | Заголовок для дублювання значення |
| `skipMethods` | `[]` | Пари `service.method`, звільнені сервером |

Реєструйте його разом із `createAuthMiddleware` під час використання
транспорту токенів через cookie; у режимі bearer воно не потрібне.

## Власне проміжне ПЗ {#custom-middleware}

Підійде будь-яка функція `(ctx, next)`. Зчитуйте або змінюйте `ctx.request.headers`
перед `next()`; перевіряйте `ctx.response` / `ctx.error` після.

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

**Тегування помилок для Sentry** (зареєструйте на етапі `ERROR` і перевіряйте
`ctx.error` безпосередньо — помилки транспорту передаються через `ctx.error`, а не
викидаються з `next()`):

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
коротким іменем методу `ctx.method`, а не з `service.method`):

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /^(create|update|delete)$/,
});
```

## Правила впорядкування {#ordering-rules}

У межах етапу проміжне ПЗ із меншим значенням `priority` виконується першим (за замовчуванням `100`).
Проміжне ПЗ рівня сервісів і методів об'єднується з глобальним
проміжним ПЗ, і весь набір повторно сортується за пріоритетом. Типовий
порядок:

| Етап | Пріоритет | Проміжне ПЗ | Призначення |
| ----- | -------- | ---------- | --- |
| pre-request | 10 | Auth | Додавання токена перед транспортом |
| pre-request | 20 | CSRF | Додавання CSRF-заголовка (режим cookie) |
| pre-request | 30 | Timing (start) | Позначення початку виклику |
| pre-request | 50 | Tenant / context | Інші атрибути запиту |
| post-response | 30 | Logging | Підсумковий запис у лог |
| post-response | 50 | Timing (record) | Фіксація затримки |
| error | 10 | Auth error handler | Оновлення + повтор при 401 |
| error | 100 | Error transform | Нормалізація викинутої помилки |
| error | 200 | Sentry | Надсилання звіту та повторне викидання |

## Не є middleware {#not-middleware}

Деякі можливості, що *виглядають* як middleware, налаштовуються
в інших місцях цього пакета — не шукайте для них фабрики
middleware.

### Повторні спроби — опція `HttpClient` {#retry--an-httpclient-option}

Повторні спроби запитів — це **не** middleware. Це вбудована
опція `HttpClient`: встановіть `retry: true` і `maxRetries`, а також позначте кожен
придатний до повтору виклик за допомогою `{ idempotent: true }` (`HttpClient` ніколи не повторює
неідемпотентний виклик автоматично). Затримка зростає експоненційно
(`2^n × 1000ms`), враховує заголовок HTTP `429` / `503` `Retry-After` (`retryAfterMs`)
і застосовується **лише до HTTP-транспорту**.

```typescript
const client = new HttpClient({
  url: 'https://api.example.com',
  retry: true,
  maxRetries: 3,   // default 3 when retry is enabled
});

// Only calls marked idempotent are retried on transient failures:
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

Повний перелік опцій клієнта див. у розділі [Браузерний клієнт](./browser.md).

### Запобіжник та кешування — плинний HTTP-інтерфейс {#circuit-breaking--caching--the-fluent-http-interface}

Запобіжник (circuit breaking) і кешування відповідей знаходяться в **розширеному
плинному HTTP-інтерфейсі** (`HttpRemotePeer` / `FluentInterface`,
та сама поверхня API, що й у `@omnitron-dev/netron-http-core`), а не в
конвеєрі middleware:

- **Кешування** — `HttpCacheManager`, `CacheOptions` (і плинний
  конструктор `.cache({ ... })` на рівні окремого виклику).
- **Запобіжник (circuit breaking)** — `CircuitBreakerOptions`.
- **Повторні спроби в плинному інтерфейсі** — `RetryOptions` із полем `attempts`
  (наприклад, `.retry({ attempts: 3 })`). Зверніть увагу, що це поле `attempts` є
  опцією *плинних* повторних спроб — воно не пов'язане з
  опціями `retry`/`maxRetries` у `HttpClient` вище, і middleware
  для повторних спроб не існує.

Вони експортуються з кореня пакета для розширеного використання
(`HttpCacheManager`, `RetryManager`, `FluentInterface`,
`CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`). Їх
задокументовано разом із плинним інтерфейсом, а не тут.

## Найкращі практики {#best-practices}

- **Завжди викликайте `await next()`.** Режим «вистрілив і забув» порушує порядок виконання та
  призводить до втрати відповіді або помилки.
- **Ініціалізуйте `ctx.request.headers` перед записом.** Обидва значення можуть бути
  `undefined` (`ctx.request ??= {}; ctx.request.headers ??= {}`).
- **Повторно прокидайте помилку в error middleware**, якщо ви насправді не відновлюєте виконання —
  проковтування помилки приховує збої.
- **Надавайте імена вашим middleware.** `config.name` відображається в
  метриках конвеєра для кожного middleware (`getMetrics()`).
- **Не логуйте корисні навантаження в продакшені.** Тримайте `logRequestPayload`
  вимкненим або використовуйте `skipServices` / `skipMethods` для чутливих викликів.

## Див. також {#see-also}

- [Браузерний клієнт](./browser.md) — опції `HttpClient`, зокрема `retry` / `maxRetries`
- [Автентифікація](./auth.md) — `AuthenticationClient`, транспорти токенів, режим cookie
- [Обробка помилок](./errors.md) — типи та коди помилок
- [Транспорти](./transports.md) — що саме обгортає middleware
