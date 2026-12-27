---
sidebar_position: 5
id: "uk/frontend/netron/middleware"
slug: "/uk/docs/frontend/netron/middleware"
title: "Проміжні обробники"
description: "Триетапний конвеєр проміжних обробників, вбудовані та власні обробники."
locale: "uk"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "3e036e78e9d56e14"
---

# Проміжні обробники {#middleware}

Конвеєр проміжних обробників виконується навколо кожного RPC-виклику —
автентифікація, логування, вимірювання часу, перетворення помилок, CSRF, власні хуки.
Три етапи з пріоритезацією всередині кожного.

Проміжні обробники в `@omnitron-dev/netron-browser` — це **фабричні
функції, які повертають `MiddlewareFunction`** — класів проміжних
обробників тут немає. Ви реєструєте їх на `HttpClient` або
`WebSocketClient` (не на `NetronClient` — див.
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

| Етап | Константа | Коли виконується | Типові сценарії використання |
| ----- | -------- | ---- | ------------ |
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | Перед транспортним викликом | Додавання заголовка автентифікації, додавання CSRF-токена, старт відліку часу |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | Після успішного транспортного виклику | Логування/вимірювання відповіді, зчитування заголовків відповіді |
| `error` | `MiddlewareStage.ERROR` | Після викиду винятку транспортом | Оновлення токена та повторна спроба (автентифікація), перетворення помилок |

У межах одного етапу обробник із меншим значенням `priority` виконується першим (за замовчуванням `100`).
На етапі помилок запускаються ваші обробники помилок; на HTTP-транспорті
проміжний обробник, що сигналізує про повторну спробу автентифікації, ініціює рівно **одне**
повторне надсилання запиту (див.
[`createAuthErrorMiddleware`](#createautherrormiddleware)).

> Повторні спроби, кешування та автоматичне розмикання кола (circuit-breaking) **не є** проміжними обробниками
> в цьому пакеті — див. [Що не є проміжними обробниками](#not-middleware).

## Сигнатура проміжного обробника {#middleware-shape}

Проміжний обробник — це звичайна функція: `(ctx, next) => …`. Викличте
`await next()`, щоб запустити решту ланцюжка.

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

## Реєстрація проміжних обробників {#registering-middleware}

`client.use(middleware, config?, stage?)` реєструє проміжний обробник
і повертає `this` (підтримує ланцюжкові виклики). Доступно в `HttpClient` та
`WebSocketClient`. Значенням `stage` за замовчуванням є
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

Або зберіть конвеєр заздалегідь і передайте його під час створення. Опція `middleware`
приймає **один** `IMiddlewareManager` (екземпляр `MiddlewarePipeline`) —
**не масив**:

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

**`createClient()` / `NetronClient` не мають опції проміжних обробників.**
Високорівневий API `createClient()` / `NetronClient` **не** надає
опції проміжних обробників. Щоб зареєструвати проміжні обробники, створіть
`HttpClient` або `WebSocketClient` напряму та скористайтеся `.use(...)` (або
опцією конвеєра `middleware`, як показано вище).

## Вбудовані проміжні обробники {#built-in-middleware}

Більшість фабрик можна імпортувати з кореня пакета
(`@omnitron-dev/netron-browser`). Два допоміжні обробники **помилок** автентифікації
доступні лише за підшляхом `/middleware` — це зазначено далі в тексті.

### `createAuthMiddleware` {#createauthmiddleware}

Додає токен автентифікації до вихідних запитів на етапі **pre-request**.
Параметр `tokenProvider` є обов'язковим; усі інші — необов'язкові.
Стратегію `transport` (bearer / cookie / hybrid) можна передати
для режиму cookie (T#176); якщо її не вказано, bearer-транспорт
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
| `tokenProvider` | — | **Обов'язкова.** `{ getToken(): string \| null \| Promise<string \| null>; getTokenType?(): string }` |
| `transport` | bearer (синтезований) | Стратегія `IClientTokenTransport`; режими cookie/hybrid встановлюють `credentials: 'include'` |
| `headerName` | `'Authorization'` | Застаріла, лише для bearer; ігнорується, якщо передано `transport` |
| `tokenPrefix` | `'Bearer '` | Застаріла, лише для bearer; ігнорується, якщо передано `transport` |
| `skipServices` | `[]` | Назви сервісів, які потрібно пропустити |
| `skipMethods` | `[]` | Пари `service.method`, які потрібно пропустити |

Допоміжні провайдери токенів:

- `SimpleTokenProvider(token | () => string | null)` — обгортає
  статичний рядок або геттер.
- `StorageTokenProvider(storage, key)` — зчитує токен із
  `localStorage` / `sessionStorage`.

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> Імпортуйте з **підшляху `/middleware`** —
> `@omnitron-dev/netron-browser/middleware`. Ці два допоміжні обробники
> не реекспортуються з кореня пакета.

Проміжний обробник етапу **error**, який обробляє помилки автентифікації: при коді 401
він оновлює токен через `AuthenticationClient` і сигналізує
про повторну спробу (HTTP-транспорт надсилає запит повторно один раз); коди 403 і 429
передаються через зворотні виклики. Реєструйте його на етапі `ERROR`.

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
| `authClient` | — | **Обов'язкова.** `AuthenticationClient`, який використовується для оновлення токена |
| `onSessionExpired` | — | Викликається при 401, якщо оновлення токена не вдалося |
| `onAccessDenied` | — | Викликається при 403 з `{ service, method, userId?, requiredPermissions?, details? }` |
| `onRateLimited` | — | Викликається при 429 із параметром `retryAfter` (у секундах) |
| `maxRetries` | `1` | Максимальна кількість спроб оновлення та повтору |
| `retryStatusCodes` | `[401]` | Коди стану, що запускають оновлення та повтор |
| `emitEvents` | `true` | Генерувати події на клієнті автентифікації |

Також існує скорочена форма:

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

| Опція | За замовчуванням | Примітки |
| ------ | ------- | ----- |
| `logger` | `new ConsoleLogger()` | Будь-який `Logger` (`debug`/`info`/`warn`/`error`) |
| `requestLogLevel` | `'info'` | `LogLevel` |
| `responseLogLevel` | `'info'` | `LogLevel` |
| `errorLogLevel` | `'error'` | `LogLevel` |
| `logRequestPayload` | `false` | Включати `ctx.args` — уникайте в production |
| `logResponsePayload` | `false` | Включати `ctx.response.data` |
| `skipServices` / `skipMethods` | `[]` | Списки виключень |

Також експортуються: інтерфейс `Logger`, клас `ConsoleLogger` і
тип `LogLevel`.

### `createTimingMiddleware` {#createtimingmiddleware}

Вимірює тривалість виклику через API `performance`, записує дані до
колектора та може позначати повільні виклики.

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
| `slowThreshold` | — | Поріг у мс для зворотного виклику повільних запитів |
| `onSlowRequest` | console.warn | Викликається, коли `duration > slowThreshold` |
| `skipServices` / `skipMethods` | `[]` | Списки виключень |

Також експортуються: типи `MetricsCollector` / `PerformanceMetrics` та
`InMemoryMetricsCollector` (корінь пакета). Для спостереження за створеними
записами `performance.measure` також є `createPerformanceObserver(cb)`,
яка експортується лише з підшляху `/middleware`
(`@omnitron-dev/netron-browser/middleware`), а не з кореня пакета.

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

Проміжний обробник етапу **error**, який нормалізує викинуті помилки до
узгодженої структури `NormalizedError` та (опціонально) зіставляє коди зі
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

| Опція | За замовчуванням | Примітки |
| ------ | ------- | ----- |
| `transformer` | `defaultErrorTransformer` | `(error, { service, method, transport }) => NormalizedError \| Error` |
| `onError` | — | Викликається з нормалізованою помилкою |
| `includeStack` | `true` | Включати `error.stack` |
| `includeContext` | `true` | Включати `service` / `method` |
| `errorMessages` | `{}` | Словник код помилки → повідомлення |
| `skipServices` / `skipMethods` | `[]` | Списки виключень |

Також експортуються: `defaultErrorTransformer`, `CommonErrorMessages`,
а також предикати-захисники `isRetryableError`, `isClientError`,
`isServerError`.

### `createCsrfMiddleware` {#createcsrfmiddleware}

Проміжний обробник етапу pre-request для автентифікації в режимі cookie (T#176). Зчитує
CSRF-cookie та дублює його в заголовку `X-CSRF-Token`
(шаблон double-submit). Нічого не робить поза браузером або до того, як cookie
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
| ------ | ------- | ----- |
| `cookieName` | `'omni_csrf'` | CSRF-cookie для зчитування |
| `headerName` | `'X-CSRF-Token'` | Заголовок для дублювання значення |
| `skipMethods` | `[]` | Пари `service.method`, звільнені сервером |

Реєструйте цей обробник разом із `createAuthMiddleware` при використанні
транспорту токенів на основі cookie; для режиму bearer він не потрібен.

## Власні проміжні обробники {#custom-middleware}

Підійде будь-яка функція `(ctx, next)`. Читайте або записуйте `ctx.request.headers`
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

**Обмеження конкретними сервісами/методами** через конфігурацію:

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /\.(create|update|delete)$/,
});
```

## Правила впорядкування {#ordering-rules}

У межах етапу обробник із меншим `priority` виконується першим (за замовчуванням `100`).
Проміжні обробники, обмежені рівнем сервісу або методу, об'єднуються з глобальними
обробниками, після чого весь набір повторно сортується за пріоритетом. Типовий
порядок виконання:

| Етап | Пріоритет | Проміжний обробник | Причина |
| ----- | -------- | ---------- | --- |
| pre-request | 10 | Автентифікація | Додати токен перед транспортом |
| pre-request | 20 | CSRF | Додати заголовок CSRF (режим cookie) |
| pre-request | 30 | Вимірювання часу (старт) | Зафіксувати початок виклику |
| pre-request | 50 | Орендар / контекст | Інші атрибути запиту |
| post-response | 30 | Логування | Фінальний запис у лог |
| post-response | 50 | Вимірювання часу (запис) | Зафіксувати затримку |
| error | 10 | Обробник помилок автентифікації | Оновити токен + повторити при 401 |
| error | 100 | Перетворення помилок | Нормалізувати викинуту помилку |
| error | 200 | Sentry | Надіслати звіт і повторно викинути помилку |

## Що не є проміжними обробниками {#not-middleware}

Деякі можливості, що *виглядають* як проміжні обробники, налаштовуються
в інших місцях цього пакета — не шукайте для них фабрики проміжних
обробників.

### Повторні спроби — опція `HttpClient` {#retry--an-httpclient-option}

Повторна спроба запиту — **не** проміжний обробник. Це вбудована
опція `HttpClient`: встановіть `retry: true` та `maxRetries`. Затримка
є експоненційною (`2^n × 1000ms`) і застосовується **лише до
HTTP-транспорту**.

```typescript
const client = new HttpClient({
  url: 'https://api.example.com',
  retry: true,
  maxRetries: 3,   // default 3 when retry is enabled
});
```

Повний перелік опцій клієнта див. у [Браузерний клієнт](./browser.md).

### Розмикання кола та кешування — fluent HTTP-інтерфейс {#circuit-breaking--caching--the-fluent-http-interface}

Розмикання кола (circuit-breaking) та кешування відповідей реалізовані в **розширеному
fluent HTTP-інтерфейсі** (`HttpRemotePeer` / `FluentInterface`,
така сама поверхня API, як у `@omnitron-dev/netron-http-core`), а не в
конвеєрі проміжних обробників:

- **Кешування** — `HttpCacheManager`, `CacheOptions` (і
  fluent-білдер `.cache({ ... })` для окремого виклику).
- **Розмикання кола** — `CircuitBreakerOptions`.
- **Повторні спроби у fluent API** — `RetryOptions` із полем `attempts`
  (наприклад, `.retry({ attempts: 3 })`). Зверніть увагу, що поле `attempts` є
  опцією *fluent*-повторів — воно не пов'язане з
  опціями `HttpClient` `retry`/`maxRetries`, описаними вище, а проміжного
  обробника для повторних спроб не існує.

Усі вони експортуються з кореня пакета для розширеного використання
(`HttpCacheManager`, `RetryManager`, `FluentInterface`,
`CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`). Вони
документовані разом із fluent-інтерфейсом, а не в цьому розділі.

## Найкращі практики {#best-practices}

- **Завжди викликайте `await next()`.** Запуск без очікування порушує порядок виконання та
  призводить до втрати відповіді або помилки.
- **Ініціалізуйте `ctx.request.headers` перед записом.** Обидва поля можуть бути
  `undefined` (`ctx.request ??= {}; ctx.request.headers ??= {}`).
- **Повторно викидайте помилку в обробниках помилок**, якщо ви не відновлюєте виконання по-справжньому —
  поглинання помилки приховує збої.
- **Давайте назви своїм проміжним обробникам.** Значення `config.name` відображається в
  метриках конвеєра для кожного обробника (`getMetrics()`).
- **Не логуйте корисне навантаження в production.** Тримайте `logRequestPayload`
  вимкненим або використовуйте `skipServices` / `skipMethods` для чутливих викликів.

## Дивіться також {#see-also}

- [Браузерний клієнт](./browser.md) — опції `HttpClient`, включно з `retry` / `maxRetries`
- [Автентифікація](./auth.md) — `AuthenticationClient`, транспорти токенів, режим cookie
- [Обробка помилок](./errors.md) — типи та коди помилок
- [Транспорти](./transports.md) — те, що обгортають проміжні обробники
