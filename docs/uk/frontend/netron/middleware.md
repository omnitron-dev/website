---
sidebar_position: 5
id: "uk/frontend/netron/middleware"
slug: "/uk/docs/frontend/netron/middleware"
title: "Проміжне ПЗ"
description: "Триетапний конвеєр проміжного ПЗ, вбудовані та власні обробники."
locale: "uk"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "924548cf75b1793b"
---

# Проміжне ПЗ {#middleware}

Конвеєр проміжного ПЗ виконується навколо кожного виклику RPC —
автентифікація, логування, вимірювання часу, перетворення помилок, CSRF, власні хуки.
Передбачено три етапи з пріоритезацією всередині кожного з них.

Проміжні обробники в `@omnitron-dev/netron-browser` — це **фабричні
функції, що повертають `MiddlewareFunction`** — класів проміжного ПЗ
тут немає. Ви реєструєте їх у `HttpClient` або
`WebSocketClient` (не в `NetronClient` — див.
[Реєстрація проміжних обробників](#registering-middleware)).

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

| Етап | Константа | Коли виконується | Типові сценарії |
| ----- | -------- | ---- | ------------ |
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | До виклику транспорту | Додавання заголовка автентифікації, CSRF-токена, старт таймера |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | Після успішного виклику транспорту | Логування/вимірювання відповіді, читання заголовків відповіді |
| `error` | `MiddlewareStage.ERROR` | Після викидання помилки транспортом | Оновлення токена й повторна спроба (автентифікація), перетворення помилок |

У межах етапу обробник із меншим значенням `priority` виконується першим (за замовчуванням `100`).
Етап помилок запускає ваші обробники помилок; на HTTP-транспорті обробник,
який сигналізує про повторну спробу автентифікації, ініціює рівно **одне**
повторне надсилання запиту (див.
[`createAuthErrorMiddleware`](#createautherrormiddleware)).

> Повторні спроби, кешування та запобіжник (circuit breaking) **не є** проміжним ПЗ
> у цьому пакеті — див. [Що не є проміжним ПЗ](#not-middleware).

## Структура проміжного обробника {#middleware-shape}

Проміжний обробник — це звичайна функція: `(ctx, next) => …`. Викличте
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

Конфігурація окремого проміжного обробника (`MiddlewareConfig`, усі поля необов'язкові, окрім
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

## Реєстрація проміжних обробників {#registering-middleware}

`client.use(middleware, config?, stage?)` реєструє проміжний обробник
і повертає `this` (можна викликати ланцюжком). Доступно в `HttpClient` і
`WebSocketClient`. Параметр `stage` за замовчуванням дорівнює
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

Або створіть конвеєр заздалегідь і передайте його під час ініціалізації. Параметр `middleware`
є **одиночним** екземпляром `IMiddlewareManager` (екземпляром `MiddlewarePipeline`),
а **не масивом**:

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
Високорівневий API `createClient()` / `NetronClient` **не** надає
параметра для проміжного ПЗ. Щоб зареєструвати проміжні обробники, створіть
`HttpClient` або `WebSocketClient` напряму та скористайтеся `.use(...)` (або
параметром конвеєра `middleware`, описаним вище).

## Вбудовані проміжні обробники {#built-in-middleware}

Більшість фабрик можна імпортувати з кореня пакета
(`@omnitron-dev/netron-browser`). Два допоміжні обробники **помилок** автентифікації
доступні лише за підшляхом `/middleware` — це зазначено окремо в тексті.

### `createAuthMiddleware` {#createauthmiddleware}

Додає токен автентифікації до вихідних запитів на етапі **pre-request**.
Параметр `tokenProvider` є обов'язковим; усе інше — необов'язкове.
Стратегію `transport` (bearer / cookie / hybrid) можна передати
для режиму cookie (T#176); якщо її не вказано, bearer-транспорт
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

| Параметр | За замовчуванням | Примітки |
| ------ | ------- | ----- |
| `tokenProvider` | — | **Обов'язковий.** `{ getToken(): string \| null \| Promise<string \| null>; getTokenType?(): string }` |
| `transport` | bearer (синтезований) | Стратегія `IClientTokenTransport`; cookie/hybrid встановлюють `credentials: 'include'` |
| `headerName` | `'Authorization'` | Застарілий параметр лише для bearer; ігнорується, якщо передано `transport` |
| `tokenPrefix` | `'Bearer '` | Застарілий параметр лише для bearer; ігнорується, якщо передано `transport` |
| `skipServices` | `[]` | Імена сервісів, які потрібно пропустити |
| `skipMethods` | `[]` | Пари `service.method`, які потрібно пропустити |

Допоміжні провайдери токенів:

- `SimpleTokenProvider(token | () => string | null)` — обгортка над
  статичним рядком або функцією-геттером.
- `StorageTokenProvider(storage, key)` — зчитування з
  `localStorage` / `sessionStorage`.

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> Імпортуйте з **підшляху `/middleware`** —
> `@omnitron-dev/netron-browser/middleware`. Ці два допоміжні засоби
> не реекспортуються з кореня пакета.

Проміжний обробник етапу **error**, який обробляє помилки автентифікації: при 401
він оновлює токен через `AuthenticationClient` і сигналізує про
повторну спробу (HTTP-транспорт надсилає запит повторно один раз); коди 403 і 429 передаються
через зворотні виклики. Реєструйте його на етапі `ERROR`.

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
| `authClient` | — | **Обов'язковий.** `AuthenticationClient`, що використовується для оновлення |
| `onSessionExpired` | — | Викликається при 401, коли оновлення не вдалося |
| `onAccessDenied` | — | Викликається при 403 з `{ service, method, userId?, requiredPermissions?, details? }` |
| `onRateLimited` | — | Викликається при 429 із параметром `retryAfter` (у секундах) |
| `maxRetries` | `1` | Максимальна кількість спроб оновлення й повторного запиту |
| `retryStatusCodes` | `[401]` | Коди стану, що запускають оновлення + повторну спробу |
| `emitEvents` | `true` | Генерувати події на клієнті автентифікації |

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

Підшлях `/middleware` також експортує допоміжні функції класифікації `isAuthError(error)`
та `isRateLimitError(error)`, а також константи імен подій `AuthErrorEvents`,
що генеруються при `emitEvents: true`.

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

| Параметр | За замовчуванням | Примітки |
| ------ | ------- | ----- |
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

Вимірює тривалість виклику через API `performance`, записує дані в
колектор і може позначати повільні виклики.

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
| `slowThreshold` | — | Поріг у мс для зворотного виклику повільного запиту |
| `onSlowRequest` | console.warn | Викликається, коли `duration > slowThreshold` |
| `skipServices` / `skipMethods` | `[]` | Списки виключень |

Також експортуються: типи `MetricsCollector` / `PerformanceMetrics` та
`InMemoryMetricsCollector` (корінь пакета). Для спостереження за створеними
записами `performance.measure` також доступний `createPerformanceObserver(cb)`,
який експортується лише з підшляху `/middleware`
(`@omnitron-dev/netron-browser/middleware`), а не з кореня пакета.

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

Проміжний обробник етапу **error**, який нормалізує викинуті помилки до
узгодженої форми `NormalizedError` і (за бажанням) зіставляє коди з
повідомленнями для користувача.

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

| Параметр | За замовчуванням | Примітки |
| ------ | ------- | ----- |
| `transformer` | `defaultErrorTransformer` | `(error, { service, method, transport }) => NormalizedError \| Error` |
| `onError` | — | Викликається з нормалізованою помилкою |
| `includeStack` | `true` | Включати `error.stack` |
| `includeContext` | `true` | Включати `service` / `method` |
| `errorMessages` | `{}` | Мапа код помилки → повідомлення |
| `skipServices` / `skipMethods` | `[]` | Списки виключень |

Також експортуються: `defaultErrorTransformer`, `CommonErrorMessages`,
а також перевірки (guards) `isRetryableError`, `isClientError`,
`isServerError`.

### `createCsrfMiddleware` {#createcsrfmiddleware}

Проміжний обробник етапу pre-request для автентифікації в режимі cookie (T#176). Зчитує
CSRF-cookie та дублює його в заголовку `X-CSRF-Token`
(схема double-submit). Нічого не робить поза браузером або до того, як cookie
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
| `cookieName` | `'omni_csrf'` | Назва CSRF-cookie для читання |
| `headerName` | `'X-CSRF-Token'` | Заголовок для дублювання значення |
| `skipMethods` | `[]` | Пари `service.method`, звільнені сервером від перевірки |

Реєструйте його разом із `createAuthMiddleware`, коли використовуєте
транспорт токенів через cookie; у режимі bearer він не потрібен.

## Власні проміжні обробники {#custom-middleware}

Підійде будь-яка функція `(ctx, next)`. Читайте або змінюйте `ctx.request.headers`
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

**Обмеження дії конкретними сервісами/методами** через конфігурацію:

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /\.(create|update|delete)$/,
});
```

## Правила впорядкування {#ordering-rules}

У межах одного етапу обробник із меншим значенням `priority` виконується першим (за замовчуванням `100`).
Обробники рівня сервісу та методу об'єднуються з глобальними
обробниками, після чого весь набір повторно сортується за пріоритетом. Типовий
порядок:

| Етап | Пріоритет | Проміжний обробник | Причина |
| ----- | -------- | ---------- | --- |
| pre-request | 10 | Auth | Додати токен перед транспортом |
| pre-request | 20 | CSRF | Додати CSRF-заголовок (режим cookie) |
| pre-request | 30 | Timing (старт) | Зафіксувати початок виклику |
| pre-request | 50 | Tenant / контекст | Інші атрибути запиту |
| post-response | 30 | Logging | Фінальний запис у лог |
| post-response | 50 | Timing (запис) | Зафіксувати затримку |
| error | 10 | Обробник помилок Auth | Оновлення токена + повтор при 401 |
| error | 100 | Перетворення помилок | Нормалізувати викинуту помилку |
| error | 200 | Sentry | Надіслати звіт і повторно викинути помилку |

## Що не є проміжним ПЗ {#not-middleware}

Деякі можливості, що *схожі* на проміжне ПЗ, налаштовуються
в інших місцях цього пакета — не шукайте для них фабрики
проміжних обробників.

### Повторні спроби — параметр `HttpClient` {#retry--an-httpclient-option}

Повторне надсилання запиту **не є** проміжним ПЗ. Це вбудований
параметр `HttpClient`: задайте `retry: true` та `maxRetries`. Затримка
зростає експоненційно (`2^n × 1000ms`) і застосовується **лише до HTTP-транспорту**.

```typescript
const client = new HttpClient({
  url: 'https://api.example.com',
  retry: true,
  maxRetries: 3,   // default 3 when retry is enabled
});
```

Повний перелік параметрів клієнта див. у розділі [Браузерний клієнт](./browser.md).

### Запобіжник і кешування — плинний HTTP-інтерфейс {#circuit-breaking--caching--the-fluent-http-interface}

Запобіжник (circuit breaking) і кешування відповідей реалізовані в **розширеному
плинному HTTP-інтерфейсі** (`HttpRemotePeer` / `FluentInterface`,
той самий API, що й у `@omnitron-dev/netron-http-core`), а не в
конвеєрі проміжного ПЗ:

- **Кешування** — `HttpCacheManager`, `CacheOptions` (а також плинний
  метод для окремого виклику `.cache({ ... })`).
- **Запобіжник (circuit breaking)** — `CircuitBreakerOptions`.
- **Повторні спроби у плинно-ланцюжковому API** — `RetryOptions` із полем `attempts`
  (наприклад, `.retry({ attempts: 3 })`). Зверніть увагу, що це поле `attempts` є
  параметром *плинного* інтерфейсу повторних спроб — воно не пов'язане з
  параметрами `retry`/`maxRetries` у `HttpClient` вище, а окремого
  проміжного обробника для повторних спроб не існує.

Вони експортуються з кореня пакета для розширеного використання
(`HttpCacheManager`, `RetryManager`, `FluentInterface`,
`CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`). Їхня документація
наведена разом із плинним інтерфейсом, а не тут.

## Найкращі практики {#best-practices}

- **Завжди викликайте `await next()`.** Запуск без очікування порушує порядок
  виконання та призводить до втрати відповіді або помилки.
- **Ініціалізуйте `ctx.request.headers` перед записом.** Обидва об'єкти можуть бути
  `undefined` (`ctx.request ??= {}; ctx.request.headers ??= {}`).
- **Повторно викидайте помилку в обробнику помилок**, якщо ви справді її не відновлюєте —
  поглинання помилки приховує збої.
- **Давайте імена своїм проміжним обробникам.** `config.name` відображається в
  метриках конвеєра для кожного обробника (`getMetrics()`).
- **Не логуйте корисне навантаження в production.** Тримайте `logRequestPayload`
  вимкненим або використовуйте `skipServices` / `skipMethods` для чутливих викликів.

## Дивіться також {#see-also}

- [Браузерний клієнт](./browser.md) — параметри `HttpClient`, включно з `retry` / `maxRetries`
- [Автентифікація](./auth.md) — `AuthenticationClient`, транспорти токенів, режим cookie
- [Обробка помилок](./errors.md) — типи й коди помилок
- [Транспорти](./transports.md) — що саме обгортає проміжне ПЗ
