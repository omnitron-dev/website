---
sidebar_position: 5
id: "uk/frontend/netron/middleware"
slug: "/uk/docs/frontend/netron/middleware"
title: "Проміжне ПЗ"
description: "Триетапний конвеєр проміжного ПЗ, вбудовані обробники, власне проміжне ПЗ."
locale: "uk"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "d075576522ac8521"
---

# Проміжне ПЗ {#middleware}

Конвеєр проміжного ПЗ виконується навколо кожного виклику RPC —
автентифікація, логування, вимірювання часу, перетворення помилок, CSRF, власні хуки.
Три етапи з пріоритетами всередині кожного з них.

Проміжне ПЗ у `@omnitron-dev/netron-browser` — це **фабричні
функції, що повертають `MiddlewareFunction`** — класів
проміжного ПЗ тут немає. Ви реєструєте їх в `HttpClient` або
`WebSocketClient` (не в `NetronClient` — див.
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
| ----- | -------- | ---- | ------------ |
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | Перед транспортним викликом | Додати заголовок автентифікації, додати CSRF-токен, почати відлік часу |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | Після успішного транспортного виклику | Залогувати/виміряти відповідь, прочитати заголовки відповіді |
| `error` | `MiddlewareStage.ERROR` | Після викиду винятку транспортом | Оновити токен і повторити запит (автентифікація), перетворити помилки |

У межах одного етапу нижчий `priority` виконується першим (за замовчуванням `100`). `HttpClient` і
`WebSocketClient` виконують `PRE_REQUEST`, транспортний виклик, `POST_RESPONSE`
та `ERROR` як **окремі** проходи конвеєра — проміжне ПЗ на етапі `PRE_REQUEST` не
обгортає мережевий запит у `try { await next(); } catch`, а на етапі
`ERROR` поле `ctx.error` вже заповнене, тоді як `next()` не викидає винятків
(винятки, викинуті всередині проміжного ПЗ етапу `ERROR`, перехоплюються в `HttpClient`, щоб
зберегти початкову транспортну помилку). На HTTP-транспорті проміжне ПЗ етапу `ERROR`,
яке сигналізує про повторну спробу автентифікації, ініціює рівно **одне** повторне надсилання
запиту, якщо сесія `auth:revision` не змінилася (див.
[`createAuthErrorMiddleware`](#createautherrormiddleware)).

> Повторні спроби (retry), кешування та автоматичне розмикання кола (circuit-breaking) у цьому пакеті **не** є проміжним ПЗ — див. [Що не є проміжним ПЗ](#not-middleware).

## Форма проміжного ПЗ {#middleware-shape}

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

Конфігурація окремого проміжного ПЗ, яка передається у `client.use(mw, config?, stage?)`, має тип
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
і повертає `this` (можна об'єднувати в ланцюжок викликів). Доступно в `HttpClient` та
`WebSocketClient`. Для `stage` за замовчуванням використовується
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

Або створіть конвеєр заздалегідь і передайте його. Параметр `middleware` —
це **один** екземпляр `IMiddlewareManager` (екземпляр `MiddlewarePipeline`),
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

**`createClient()` / `NetronClient` не має параметра middleware.** Високорівневий
API `createClient()` / `NetronClient` **не** надає параметра для проміжного ПЗ.
Щоб зареєструвати проміжне ПЗ, створіть екземпляр `HttpClient` або `WebSocketClient`
напряму та скористайтеся `.use(...)` (або передайте конвеєр через параметр `middleware`, як показано вище).

## Вбудоване проміжне ПЗ {#built-in-middleware}

Більшість фабрик можна імпортувати з кореня пакета
(`@omnitron-dev/netron-browser`). Два допоміжні обробники **помилок** автентифікації
розташовані лише в підшляху `/middleware` — це зазначено окремо.

### `createAuthMiddleware` {#createauthmiddleware}

Додає токен автентифікації до вихідних запитів на етапі **pre-request**.
`tokenProvider` є обов'язковим; усе інше — необов'язкове.
Для cookie-режиму T#176 можна передати стратегію `transport` (bearer / cookie / hybrid);
якщо її не вказано, bearer-транспорт синтезується із застарілих параметрів
`headerName` / `tokenPrefix`.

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

| Параметр | За замовчуванням | Примітки |
| ------ | ------- | ----- |
| `tokenProvider` | — | **Обов'язковий.** `{ getToken(): string \| null \| Promise<string \| null>; getTokenType?(): string }` |
| `transport` | bearer (синтезований) | Стратегія `IClientTokenTransport`; для cookie/hybrid встановлює `credentials: 'include'` |
| `headerName` | `'Authorization'` | Застарілий параметр лише для bearer; ігнорується, якщо передано `transport` |
| `tokenPrefix` | `'Bearer '` | Застарілий параметр лише для bearer; ігнорується, якщо передано `transport` |
| `skipServices` | `[]` | Імена сервісів, які слід пропускати |
| `skipMethods` | `[]` | Пари `service.method`, які слід пропускати |

Допоміжні провайдери токенів:

- `SimpleTokenProvider(token | () => string | null)` — обгортка для
  статичного рядка або геттера.
- `StorageTokenProvider(storage, key)` — зчитування з
  `localStorage` / `sessionStorage`.

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> Імпортуйте з **підшляху `/middleware`** —
> `@omnitron-dev/netron-browser/middleware`. Ці два допоміжні методи
> не реекспортуються з кореня пакета.

Проміжне ПЗ етапу **error**, яке обробляє збої автентифікації: при 401
воно перевіряє, що `auth:revision` досі збігається з `authClient.getSessionRevision()`
як до, так і після `refreshToken()` (щоб застаріла відповідь 401 від попередньої сесії
ніколи не очищала й не повторювала запит у новішій сесії), та сигналізує про повторну спробу (HTTP-транспорт
повторно надсилає запит один раз); 403 і 429 передаються через колбеки (із використанням
розібраного вікна `retryAfterMs` / `Retry-After` для 429/503). Реєструйте його на етапі
`ERROR`.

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

| Параметр | За замовчуванням | Примітки |
| ------ | ------- | ----- |
| `authClient` | — | **Обов'язковий.** `AuthenticationClient`, що використовується для оновлення токена |
| `onSessionExpired` | — | Викликається при 401, якщо оновлення не вдалося |
| `onAccessDenied` | — | Викликається при 403 з `{ service, method, userId?, requiredPermissions?, details? }` |
| `onRateLimited` | — | Викликається при 429 зі значенням `retryAfter` у секундах |
| `maxRetries` | `1` | Максимальна кількість спроб оновлення та повтору |
| `retryStatusCodes` | `[401]` | Коди статусу, які запускають оновлення і повтор |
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
`errorStatus(error)`, `isAuthError(error)` і `isRateLimitError(error)`
(`errorStatus` і `isAuthError` також реекспортуються з
`@omnitron-dev/prism/netron`), а також константи імен подій `AuthErrorEvents`,
що генеруються, коли `emitEvents: true`.

### `createLoggingMiddleware` {#createloggingmiddleware}

Логує метадані запиту, відповіді або помилки залежно від етапу, на якому його
зареєстровано. Оскільки `PRE_REQUEST`, відправлення транспортом, `POST_RESPONSE` та
`ERROR` виконуються як окремі проходи конвеєра, реєстрація на етапі `PRE_REQUEST` виконує логування
до передачі (і не охоплює затримку транспорту); за потреби зареєструйте окремі
обробники або передайте його в `POST_RESPONSE` / `ERROR`.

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

| Параметр | За замовчуванням | Примітки |
| ------ | ------- | ----- |
| `logger` | `new ConsoleLogger()` | Будь-який `Logger` (`debug`/`info`/`warn`/`error`) |
| `requestLogLevel` | `'info'` | `LogLevel` |
| `responseLogLevel` | `'info'` | `LogLevel` |
| `errorLogLevel` | `'error'` | `LogLevel` |
| `logRequestPayload` | `false` | Включати `ctx.args` — уникайте в продакшені |
| `logResponsePayload` | `false` | Включати `ctx.response.data` |
| `skipServices` / `skipMethods` | `[]` | Списки виключень |

Також експортуються: інтерфейс `Logger`, клас `ConsoleLogger` та
тип `LogLevel`.

### `createTimingMiddleware` {#createtimingmiddleware}

Вимірює виконання етапу проміжного ПЗ через API `performance`, записує метрики в
колектор і може позначати повільні виклики. Оскільки виконання транспорту відбувається між
проходами `PRE_REQUEST` і `POST_RESPONSE`, а не всередині `next()` етапу `PRE_REQUEST`,
використовуйте `ctx.timing.start` в обробнику `POST_RESPONSE`, коли потрібно виміряти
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

| Параметр | За замовчуванням | Примітки |
| ------ | ------- | ----- |
| `collector` | — | `MetricsCollector`; надається `InMemoryMetricsCollector` |
| `onMeasure` | — | `(metrics: PerformanceMetrics) => void` для кожного виклику |
| `slowThreshold` | — | Поріг у мс для колбека повільного виклику |
| `onSlowRequest` | console.warn | Викликається, коли `duration > slowThreshold` |
| `skipServices` / `skipMethods` | `[]` | Списки виключень |

Також експортуються: типи `MetricsCollector` / `PerformanceMetrics` та
`InMemoryMetricsCollector` (корінь пакета). Для спостереження за згенерованими
записами `performance.measure` також є функція `createPerformanceObserver(cb)`,
яка експортується лише з підшляху `/middleware`
(`@omnitron-dev/netron-browser/middleware`), а не з кореня пакета.

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

Допоміжне проміжне ПЗ етапу **error**, яке нормалізує помилки до узгодженої
форми `NormalizedError` і (за потреби) зіставляє коди зі зрозумілими для користувача повідомленнями.
Реєструйте його на етапі `MiddlewareStage.ERROR` (зверніть увагу, що `HttpClient` і
`WebSocketClient` запускають `ERROR` як окремий прохід із уже встановленим `ctx.error`,
а не через викид винятку з `next()`, тож під час написання власного проміжного ПЗ етапу error перевіряйте `ctx.error` напряму):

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

| Параметр | За замовчуванням | Примітки |
| ------ | ------- | ----- |
| `transformer` | `defaultErrorTransformer` | `(error, { service, method, transport }) => NormalizedError \| Error` |
| `onError` | — | Викликається з нормалізованою помилкою |
| `includeStack` | `true` | Включати `error.stack` |
| `includeContext` | `true` | Включати `service` / `method` |
| `errorMessages` | `{}` | Мапа «код помилки → повідомлення» |
| `skipServices` / `skipMethods` | `[]` | Списки виключень |

Також експортуються: `defaultErrorTransformer`, `CommonErrorMessages`
та тайпґарди `isRetryableError`, `isClientError`,
`isServerError`.

### `createCsrfMiddleware` {#createcsrfmiddleware}

Проміжне ПЗ етапу pre-request для автентифікації в cookie-режимі (T#176). Зчитує
CSRF-cookie та дублює його в заголовку `X-CSRF-Token`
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

| Параметр | За замовчуванням | Примітки |
| ------ | ------- | ----- |
| `cookieName` | `'omni_csrf'` | CSRF-cookie, який потрібно зчитати |
| `headerName` | `'X-CSRF-Token'` | Заголовок, у який потрібно його продублювати |
| `skipMethods` | `[]` | Пари `service.method`, для яких сервер зробив виняток |

Реєструйте його разом із `createAuthMiddleware` під час використання
cookie-транспорту токенів; для режиму bearer воно не потрібне.

## Власне проміжне ПЗ {#custom-middleware}

Підійде будь-яка функція `(ctx, next)`. Читайте або записуйте `ctx.request.headers`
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
`ctx.error` напряму — транспортні помилки передаються через `ctx.error`, а не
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

**Обмеження для певних сервісів/методів** через конфігурацію (`methods` зіставляється з
коротким ім'ям методу `ctx.method`, а не `service.method`):

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /^(create|update|delete)$/,
});
```

## Правила впорядкування {#ordering-rules}

У межах етапу нижчий `priority` виконується першим (за замовчуванням `100`).
Проміжне ПЗ з областю дії сервісу та методу об'єднується з глобальним
проміжним ПЗ, і весь набір повторно сортується за пріоритетом. Типовий
порядок:

| Етап | Пріоритет | Проміжне ПЗ | Чому |
| ----- | -------- | ---------- | --- |
| pre-request | 10 | Auth | Додати токен перед транспортом |
| pre-request | 20 | CSRF | Додати заголовок CSRF (cookie-режим) |
| pre-request | 30 | Timing (start) | Зафіксувати початок виклику |
| pre-request | 50 | Tenant / context | Інші атрибути запиту |
| post-response | 30 | Logging | Фінальний запис у лог |
| post-response | 50 | Timing (record) | Записати затримку |
| error | 10 | Auth error handler | Оновити токен і повторити при 401 |
| error | 100 | Error transform | Нормалізувати викинуту помилку |
| error | 200 | Sentry | Надіслати звіт і викинути помилку далі |

## Що не є проміжним ПЗ {#not-middleware}

Деякі можливості, які *виглядають* як проміжне ПЗ, налаштовуються
в інших місцях цього пакета — не шукайте для них фабрик проміжного ПЗ.

### Повторні спроби — параметр `HttpClient` {#retry--an-httpclient-option}

Повторна спроба запиту **не є** проміжним ПЗ. Це вбудований
параметр `HttpClient`: установіть `retry: true` і `maxRetries`, а кожен
виклик, придатний для повтору, позначте за допомогою `{ idempotent: true }` (`HttpClient` ніколи не повторює
неідемпотентний виклик автоматично). Затримка є експоненційною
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

Повний перелік параметрів клієнта див. у розділі [Браузерний клієнт](./browser.md).

### Розмикач кола та кешування — плинний HTTP-інтерфейс {#circuit-breaking--caching--the-fluent-http-interface}

Розмикання кола (circuit-breaking) і кешування відповідей реалізовані в **розширеному
плинному HTTP-інтерфейсі** (`HttpRemotePeer` / `FluentInterface`,
той самий API, що й у `@omnitron-dev/netron-http-core`), а не в
конвеєрі проміжного ПЗ:

- **Кешування** — `HttpCacheManager`, `CacheOptions` (а також
  плинний конструктор `.cache({ ... })` для окремого виклику).
- **Розмикання кола** — `CircuitBreakerOptions`.
- **Повторні спроби у плинному інтерфейсі** — `RetryOptions` із полем `attempts`
  (наприклад, `.retry({ attempts: 3 })`). Зверніть увагу, що це поле `attempts` є
  параметром *плинного* механізму повторних спроб — воно не пов’язане з
  параметрами `retry`/`maxRetries` клієнта `HttpClient` вище, і
  проміжного ПЗ для повторних спроб не існує.

Вони експортуються з кореня пакета для розширеного використання
(`HttpCacheManager`, `RetryManager`, `FluentInterface`,
`CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`). Їхню документацію
наведено в описі плинного інтерфейсу, а не тут.

## Найкращі практики {#best-practices}

- **Завжди викликайте `await next()`.** Запуск без очікування порушує порядок виконання і
  втрачає відповідь або помилку.
- **Ініціалізуйте `ctx.request.headers` перед записом.** Обидва об’єкти можуть бути
  `undefined` (`ctx.request ??= {}; ctx.request.headers ??= {}`).
- **Прокидайте помилку далі в проміжному ПЗ обробки помилок**, якщо ви справді не відновлюєте виконання —
  приховування помилки маскує збої.
- **Давайте імена проміжному ПЗ.** Значення `config.name` відображається в
  метриках конвеєра для кожного проміжного ПЗ (`getMetrics()`).
- **Не журналюйте корисне навантаження в продакшені.** Залишайте `logRequestPayload`
  вимкненим або використовуйте `skipServices` / `skipMethods` для чутливих викликів.

## Див. також {#see-also}

- [Браузерний клієнт](./browser.md) — параметри `HttpClient`, зокрема `retry` / `maxRetries`
- [Автентифікація](./auth.md) — `AuthenticationClient`, транспорти токенів, режим cookie
- [Обробка помилок](./errors.md) — типи та коди помилок
- [Транспорти](./transports.md) — те, що обгортає проміжне ПЗ
