---
sidebar_position: 5
id: "uk/frontend/netron/middleware"
slug: "/uk/docs/frontend/netron/middleware"
title: "Проміжне програмне забезпечення"
description: "Триетапний конвеєр проміжного ПЗ, вбудовані та власні обробники."
locale: "uk"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "18ff2a1c752fa0cf"
---

# Проміжне програмне забезпечення {#middleware}

Конвеєр проміжного ПЗ (middleware) виконується навколо кожного RPC-виклику —
автентифікація, логування, вимірювання часу, перетворення помилок, CSRF, власні хуки.
Передбачено три етапи з пріоритезацією всередині кожного.

Проміжні обробники в `@omnitron-dev/netron-browser` — це **фабричні
функції, що повертають `MiddlewareFunction`** — класів проміжного ПЗ
немає. Ви реєструєте їх на `HttpClient` або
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
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | До виклику транспорту | Додавання заголовка автентифікації, додавання CSRF-токена, початок вимірювання часу |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | Після успішного виклику транспорту | Логування/вимірювання відповіді, зчитування заголовків відповіді |
| `error` | `MiddlewareStage.ERROR` | Після викиду винятку транспортом | Оновлення токена і повтор (автентифікація), перетворення помилок |

У межах етапу першим виконується обробник із меншим значенням `priority` (типово `100`).
На етапі помилок виконуються ваші проміжні обробники помилок; у HTTP-транспорті
обробник, який сигналізує про повторну спробу автентифікації, ініціює рівно **одне**
повторне надсилання запиту (див.
[`createAuthErrorMiddleware`](#createautherrormiddleware)).

> Повторні спроби (retry), кешування та автоматичне розмикання кола (circuit-breaking) **не є** проміжним ПЗ у
> цьому пакеті — див. [Що не є проміжним ПЗ](#not-middleware).

## Структура проміжного обробника {#middleware-shape}

Проміжний обробник — це звичайна функція: `(ctx, next) => …`. Викличте
`await next()`, щоб передати керування решті ланцюжка.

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

Конфігурація окремого проміжного обробника (`MiddlewareConfig`, усі поля необов'язкові, крім
`name`):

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

`client.use(middleware, config?, stage?)` реєструє проміжний обробник
і повертає `this` (підтримує ланцюжкові виклики). Доступно в `HttpClient` та
`WebSocketClient`. Значення `stage` типово дорівнює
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

Або створіть конвеєр заздалегідь і передайте його в опціях. Параметр `middleware` —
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

**`createClient()` / `NetronClient` не має параметра `middleware`.**
Високорівневий API `createClient()` / `NetronClient` **не надає**
параметра для проміжного ПЗ. Щоб зареєструвати проміжне ПЗ, створіть
`HttpClient` або `WebSocketClient` напряму та скористайтеся `.use(...)` (або
параметром конвеєра `middleware`, показаним вище).

## Вбудоване проміжне ПЗ {#built-in-middleware}

Більшість фабрик імпортуються з кореня пакета
(`@omnitron-dev/netron-browser`). Два допоміжні обробники **помилок** автентифікації
доступні лише за підшляхом `/middleware` — це зазначено безпосередньо в їхніх описах.

### `createAuthMiddleware` {#createauthmiddleware}

Додає токен автентифікації до вихідних запитів на етапі **pre-request**.
`tokenProvider` є обов'язковим; усе інше — необов'язкове.
Стратегію `transport` (bearer / cookie / hybrid) можна передати
для режиму cookie (T#176); якщо її не вказано, транспорт bearer
синтезується із застарілих параметрів `headerName` / `tokenPrefix`.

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

| Параметр | Типово | Примітки |
| -------- | ------ | -------- |
| `tokenProvider` | — | **Обов'язковий.** `{ getToken(): string \| null \| Promise<string \| null>; getTokenType?(): string }` |
| `transport` | bearer (синтезований) | Стратегія `IClientTokenTransport`; cookie/hybrid встановлюють `credentials: 'include'` |
| `headerName` | `'Authorization'` | Застарілий лише для bearer; ігнорується, якщо передано `transport` |
| `tokenPrefix` | `'Bearer '` | Застарілий лише для bearer; ігнорується, якщо передано `transport` |
| `skipServices` | `[]` | Назви сервісів, які потрібно пропустити |
| `skipMethods` | `[]` | Пари `service.method`, які потрібно пропустити |

Допоміжні провайдери токенів:

- `SimpleTokenProvider(token | () => string | null)` — обгортає
  статичний рядок або функцію-геттер.
- `StorageTokenProvider(storage, key)` — зчитує токен із
  `localStorage` / `sessionStorage`.

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> Імпортуйте з **підшляху `/middleware`** —
> `@omnitron-dev/netron-browser/middleware`. Ці два допоміжні обробники
> не реекспортуються з кореня пакета.

Проміжний обробник етапу **error**, що опрацьовує помилки автентифікації: при 401
він оновлює токен через `AuthenticationClient` і сигналізує
про повторну спробу (HTTP-транспорт повторює запит один раз); 403 і 429 передаються
через зворотні виклики (callbacks). Реєструйте його на етапі `ERROR`.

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

| Параметр | Типово | Примітки |
| -------- | ------ | -------- |
| `authClient` | — | **Обов'язковий.** `AuthenticationClient`, який використовується для оновлення токена |
| `onSessionExpired` | — | Викликається при 401, коли оновлення не вдалося |
| `onAccessDenied` | — | Викликається при 403 з `{ service, method, userId?, requiredPermissions?, details? }` |
| `onRateLimited` | — | Викликається при 429 із `retryAfter` у секундах |
| `maxRetries` | `1` | Максимальна кількість спроб оновлення й повтору |
| `retryStatusCodes` | `[401]` | Коди статусу, що запускають оновлення й повтор |
| `emitEvents` | `true` | Генерувати події в клієнті автентифікації |

Також є скорочена форма запису:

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
`errorStatus(error)`, `isAuthError(error)` та `isRateLimitError(error)`
(`errorStatus` та `isAuthError` також реекспортуються з
`@omnitron-dev/prism/netron`), а також константи назв подій `AuthErrorEvents`,
які генеруються за умови `emitEvents: true`.

### `createLoggingMiddleware` {#createloggingmiddleware}

Логує запити, відповіді та помилки. Обгортає всі три етапи
навколо `next()`.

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

| Параметр | Типово | Примітки |
| -------- | ------ | -------- |
| `logger` | `new ConsoleLogger()` | Будь-який `Logger` (`debug`/`info`/`warn`/`error`) |
| `requestLogLevel` | `'info'` | `LogLevel` |
| `responseLogLevel` | `'info'` | `LogLevel` |
| `errorLogLevel` | `'error'` | `LogLevel` |
| `logRequestPayload` | `false` | Включати `ctx.args` — уникайте в production |
| `logResponsePayload` | `false` | Включати `ctx.response.data` |
| `skipServices` / `skipMethods` | `[]` | Списки виключень |

Також експортуються: інтерфейс `Logger`, клас `ConsoleLogger` та
тип `LogLevel`.

### `createTimingMiddleware` {#createtimingmiddleware}

Вимірює тривалість виклику через `performance` API, записує дані до
колектора й може позначати повільні виклики.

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

| Параметр | Типово | Примітки |
| -------- | ------ | -------- |
| `collector` | — | `MetricsCollector`; надається `InMemoryMetricsCollector` |
| `onMeasure` | — | `(metrics: PerformanceMetrics) => void` для кожного виклику |
| `slowThreshold` | — | Поріг у мс для виклику при повільному запиті |
| `onSlowRequest` | console.warn | Викликається, коли `duration > slowThreshold` |
| `skipServices` / `skipMethods` | `[]` | Списки виключень |

Також експортуються: типи `MetricsCollector` / `PerformanceMetrics` та
`InMemoryMetricsCollector` (корінь пакета). Для спостереження за створеними
записами `performance.measure` також існує `createPerformanceObserver(cb)`,
який експортується лише з підшляху `/middleware`
(`@omnitron-dev/netron-browser/middleware`), а не з кореня пакета.

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

Проміжний обробник етапу **error**, який нормалізує викинуті помилки до
узгодженої форми `NormalizedError` і (необов'язково) зіставляє коди зі
зрозумілими для користувача повідомленнями.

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

| Параметр | Типово | Примітки |
| -------- | ------ | -------- |
| `transformer` | `defaultErrorTransformer` | `(error, { service, method, transport }) => NormalizedError \| Error` |
| `onError` | — | Викликається з нормалізованою помилкою |
| `includeStack` | `true` | Включати `error.stack` |
| `includeContext` | `true` | Включати `service` / `method` |
| `errorMessages` | `{}` | Словник «код помилки → повідомлення» |
| `skipServices` / `skipMethods` | `[]` | Списки виключень |

Також експортуються: `defaultErrorTransformer`, `CommonErrorMessages`
та захисники типів `isRetryableError`, `isClientError`,
`isServerError`.

### `createCsrfMiddleware` {#createcsrfmiddleware}

Проміжний обробник етапу pre-request для автентифікації в режимі cookie (T#176). Зчитує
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

| Параметр | Типово | Примітки |
| -------- | ------ | -------- |
| `cookieName` | `'omni_csrf'` | CSRF-cookie, який потрібно зчитати |
| `headerName` | `'X-CSRF-Token'` | Заголовок, у який потрібно його продублювати |
| `skipMethods` | `[]` | Пари `service.method`, звільнені сервером від перевірки |

Реєструйте цей обробник разом із `createAuthMiddleware`, коли використовуєте
токен-транспорт у режимі cookie; у режимі bearer він не потрібен.

## Власне проміжне ПЗ {#custom-middleware}

Підійде будь-яка функція виду `(ctx, next)`. Читайте або змінюйте `ctx.request.headers`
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

### Корисні шаблони {#useful-patterns}

**Пропустити транспорт у разі влучання в кеш** (встановіть `skipRemaining` та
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

**Тегування помилок для Sentry** (реєструйте на етапі `ERROR`):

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

**Обмеження для окремих сервісів або методів** через конфігурацію:

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /\.(create|update|delete)$/,
});
```

## Правила впорядкування {#ordering-rules}

У межах етапу першим виконується обробник із меншим значенням `priority` (типово `100`).
Проміжні обробники на рівні сервісу та методу об'єднуються з глобальним
проміжним ПЗ, і весь набір повторно сортується за пріоритетом. Типовий
порядок виконання:

| Етап | Пріоритет | Проміжний обробник | Призначення |
| ---- | --------- | ------------------ | ----------- |
| pre-request | 10 | Auth | Додати токен перед транспортом |
| pre-request | 20 | CSRF | Додати заголовок CSRF (режим cookie) |
| pre-request | 30 | Timing (start) | Зафіксувати початок виклику |
| pre-request | 50 | Tenant / context | Інші атрибути запиту |
| post-response | 30 | Logging | Підсумковий запис у журнал |
| post-response | 50 | Timing (record) | Записати затримку |
| error | 10 | Auth error handler | Оновлення токена + повтор при 401 |
| error | 100 | Error transform | Нормалізація викинутої помилки |
| error | 200 | Sentry | Надіслати звіт, а потім повторно викинути помилку |

## Що не є проміжним ПЗ {#not-middleware}

Деякі можливості, що *виглядають* як проміжне ПЗ, налаштовуються
в інших частинах цього пакета — не шукайте для них фабрик
проміжних обробників.

### Повторні спроби — параметр `HttpClient` {#retry--an-httpclient-option}

Повторне надсилання запиту **не є** проміжним ПЗ. Це вбудований
параметр `HttpClient`: вкажіть `retry: true` та `maxRetries`. Затримка
зростає експоненційно (`2^n × 1000ms`) і застосовується **лише до HTTP-транспорту**.

```typescript
const client = new HttpClient({
  url: 'https://api.example.com',
  retry: true,
  maxRetries: 3,   // default 3 when retry is enabled
});
```

Повний перелік параметрів клієнта див. у [Клієнт для браузера](./browser.md).

### Автоматичне розмикання кола та кешування — плинний HTTP-інтерфейс {#circuit-breaking--caching--the-fluent-http-interface}

Автоматичне розмикання кола (circuit-breaking) та кешування відповідей реалізовані в **розширеному
плинному HTTP-інтерфейсі** (`HttpRemotePeer` / `FluentInterface`,
тій самій поверхні API, що й у `@omnitron-dev/netron-http-core`), а не в
конвеєрі проміжного ПЗ:

- **Кешування** — `HttpCacheManager`, `CacheOptions` (а також
  плинний метод `.cache({ ... })` на рівні окремого виклику).
- **Автоматичне розмикання кола** — `CircuitBreakerOptions`.
- **Плинні повторні спроби** — `RetryOptions` із полем `attempts`
  (наприклад, `.retry({ attempts: 3 })`). Зверніть увагу, що це поле `attempts` є
  параметром *плинних* повторних спроб — воно не пов'язане з
  параметрами `HttpClient` `retry`/`maxRetries`, описаними вище, а
  проміжного ПЗ для повторних спроб не існує.

Ці сутності експортуються з кореня пакета для розширеного використання
(`HttpCacheManager`, `RetryManager`, `FluentInterface`,
`CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`). Вони
задокументовані разом із плинним інтерфейсом, а не тут.

## Найкращі практики {#best-practices}

- **Завжди викликайте `await next()`.** Запуск без очікування (fire-and-forget) порушує порядок виконання та
  втрачає відповідь або помилку.
- **Ініціалізуйте `ctx.request.headers` перед записом.** Обидва поля можуть бути
  `undefined` (`ctx.request ??= {}; ctx.request.headers ??= {}`).
- **Повторно викидайте помилку в обробнику помилок**, якщо ви справді її не виправляєте —
  поглинання помилки приховує збої.
- **Називайте свої проміжні обробники.** `config.name` відображається в
  метриках конвеєра для кожного окремого обробника (`getMetrics()`).
- **Не логуйте корисне навантаження в production.** Тримайте `logRequestPayload`
  вимкненим або використовуйте `skipServices` / `skipMethods` для чутливих викликів.

## Див. також {#see-also}

- [Клієнт для браузера](./browser.md) — параметри `HttpClient`, зокрема `retry` / `maxRetries`
- [Автентифікація](./auth.md) — `AuthenticationClient`, транспорти токенів, режим cookie
- [Обробка помилок](./errors.md) — типи та коди помилок
- [Транспорти](./transports.md) — те, що обгортає проміжне ПЗ
