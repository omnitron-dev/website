---
sidebar_position: 3
id: "uk/frontend/netron/browser"
slug: "/uk/docs/frontend/netron/browser"
title: "Браузерний клієнт netron-browser"
description: "Оптимізований для браузера RPC-клієнт Netron — HTTP / WebSocket / мультибекенд."
locale: "uk"
canonicalId: "frontend/netron/browser"
canonicalSha256: "793f21b5d952d238"
---

# Браузерний клієнт netron-browser {#netron-browser}

`@omnitron-dev/netron-browser` — це **незалежний від фреймворків
браузерний RPC-клієнт** для сервісів Titan. Подвійний транспорт
(HTTP + WebSocket), типобезпечні проксі сервісів, конвеєр
middleware (автентифікація / логування / вимірювання часу / перетворення помилок / CSRF),
опційний плинний HTTP-інтерфейс для кешування / повторних спроб / запобіжника
(circuit breaking), `AuthenticationClient` із синхронізацією між вкладками та
пул із кількох бекендів, коли ви взаємодієте більше ніж з одним сервером Netron.

> **Працює з будь-яким фронтендом.** Vanilla JS, Vue, Svelte, Solid,
> Angular, Lit, React, Web Workers, рендерери Electron —
> усюди, де можна виконати `import` ES-модуля. Без прив’язки до React.
> Про хуки, провайдери та інтеграцію кешу саме для React див.
> [netron-react](./react.md) — це **опційний** шар поверх
> цього пакета.
>
> **Серверна частина** міститься в Titan у пакеті
> `@omnitron-dev/titan/netron` (з усіма чотирма транспортами). Використовуйте
> цей клієнт у парі з цим сервером.

Перевірено за `packages/netron-browser/src/`.

```bash
pnpm add @omnitron-dev/netron-browser
```

## Архітектура {#architecture}

```mermaid
flowchart TB
  subgraph App["Your app"]
    Code["Code calls client.service(...)"]
  end

  subgraph Client["NetronClient"]
    Proxy[Service proxy]
    MW[Middleware pipeline<br/>auth / logging / timing / CSRF]
    Auth[AuthenticationClient]
    Transport{Transport selector}
  end

  subgraph Transports
    HTTP[HttpClient<br/>fetch + retry option]
    WS[WebSocketClient<br/>persistent + reconnect]
  end

  Code --> Proxy
  Proxy --> MW
  MW --> Auth
  Auth --> Transport
  Transport -- 'http' --> HTTP
  Transport -- 'websocket' --> WS

  HTTP --> Server[(Netron server<br/>HTTP transport)]
  WS --> Server2[(Netron server<br/>WS transport)]
```

> Кешування, розширена логіка повторних спроб і запобіжник **не** входять до
> конвеєра викликів — вони містяться в опційному [плинному
> HTTP-інтерфейсі](#fluent-http-interface--caching-retry-circuit-breaking),
> доступному через `peer.queryFluentInterface(...)`.

## Швидкий старт {#quick-start}

```typescript
import { createClient, WebSocketClient } from '@omnitron-dev/netron-browser';

const client = createClient({
  url:       'http://localhost:3000',
  transport: 'http',
});

await client.connect();

// 1. Direct invocation
const result = await client.invoke('calculator', 'add', [2, 3]);

// 2. Type-safe proxy
interface Calculator {
  add(a: number, b: number): Promise<number>;
}

const calc = client.service<Calculator>('calculator');
const sum  = await calc.add(2, 3);

// 3. Same call over WebSocket
const ws = new WebSocketClient({ url: 'wss://api.example.com/rpc', enableServiceDiscovery: true });
await ws.connect();
try {
  const liveSum = await ws.invoke('calculator@1.0.0', 'add', [2, 3]);
  console.log(liveSum);
} finally {
  await ws.disconnect();
}
```

## Параметри клієнта {#client-options}

```typescript
interface NetronClientOptions {
  url:        string;
  transport?: 'http' | 'websocket';      // default 'http'
  timeout?:   number;                     // ms
  headers?:   Record<string, string>;
  http?: {
    redirect?:   RequestRedirect;
    retry?:      boolean;
    maxRetries?: number;
  };
  websocket?: {
    protocols?:            string | string[];
    reconnect?:            boolean;
    reconnectInterval?:    number;
    maxReconnectAttempts?: number;
  };
}
```

## Транспорти {#transports}

`createClient` типово обирає HTTP. Оберіть `'websocket'` для бінарного
слухача Netron. В обох випадках передайте абсолютну базову URL-адресу.

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

Прямий HTTP-клієнт повторює мережевий збій лише тоді, коли на клієнті ввімкнено
повторні спроби й у виклику оголошено `idempotent: true`. Скасування та завершення
терміну очікування переривають виклик. Коли сервер відповідає статусом HTTP `429` або `503`, `HttpClient` приймає
некорельовані відмови шлюзу (`{ success: false, error: { code, message, details? } }`
без `id`/`data`/`result`), розбирає числові заголовки `Retry-After` або дати у форматі RFC-UTC
і додає `retryAfterMs?: number` до викинутої помилки `HttpRefusalError`
(не задається, якщо `Retry-After` відсутній або некоректний); змішані RPC-конверти (наприклад,
пласке `error: true` у Titan у поєднанні з `id`, `success`, `data` або
`result`) відхиляються з `InvalidResponseError`. І `HttpClient`, і
`WebSocketClient` фіксують поточну ревізію сесії `AuthenticationClient`
перед `PRE_REQUEST` і переривають запит із `DOMException('Session changed', 'AbortError')`,
якщо сесія змінилася до передавання. Повторне підключення WebSocket відкриває нове
з’єднання; виклики, що досі очікували відповіді на закритому сокеті, відхиляються.

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

Див. [Транспорти](./transports.md), щоб дізнатися про формат передавання, рукостискання, події
повторного підключення та політики повторних спроб. Про кешування й дедуплікацію окремих читань див.
[плинний HTTP-інтерфейс](#fluent-http-interface--caching-retry-circuit-breaking).

## Проксі сервісів — типізований RPC {#service-proxies--typed-rpc}

```typescript
interface UserService {
  findById(id: string):                    Promise<User>;
  list(filter: UserFilter):                Promise<User[]>;
  create(input: CreateUser):               Promise<User>;
  subscribe(filter: UserFilter):           AsyncIterable<UserEvent>;
}

const users = client.service<UserService>('users');

await users.findById('u_42');           // Promise<User>
await users.create({ email: '...' });   // Promise<User>

for await (const evt of users.subscribe({ tier: 'pro' })) {
  console.log(evt);                       // streamed over WS
}
```

Проксі — це `Proxy`, який перетворює будь-яке звернення до властивості на
RPC-виклик відповідного іменованого сервісу. Генерація коду не потрібна —
достатньо спільного `.d.ts`.

Щоб не дублювати рядкові імена сервісів і дженерики між сервером і клієнтом,
передайте спільний `ServiceDescriptor.of<T>(name, version?)` із
`@omnitron-dev/netron-protocol` безпосередньо в `client.service(desc)` або
`client.invoke(desc, method, args)`:

```typescript
import { ServiceDescriptor } from '@omnitron-dev/netron-protocol';
import { createClient } from '@omnitron-dev/netron-browser';

interface Catalog {
  read(id: string): Promise<string>;
}

const CatalogDesc = ServiceDescriptor.of<Catalog>('Catalog', '1.0.0');

export async function readCatalogItem(url: string, id: string) {
  const client = createClient({ url, transport: 'http' });
  await client.connect();
  return client.service(CatalogDesc).read(id);
}
```

### Дескриптор сервісу {#service-descriptor}

```typescript
const desc = await client.getServiceDescriptor('users');
// desc.methods, desc.subscriptions, desc.types, ...
```

Корисно для побудови універсальних інтерфейсів, які досліджують сервіс під час
виконання.

## Конвеєр middleware {#middleware-pipeline}

Middleware виконується навколо кожного виклику. Три етапи:

```mermaid
flowchart LR
  In[Invoke] --> Pre[pre-request stage]
  Pre --> Send[send to transport]
  Send --> Post[post-response stage]
  Post --> Out[Return value]
  Send -. throws .-> Err[error stage]
  Err --> Out
```

Кожен middleware має `priority` — у межах свого етапу першим виконується той, у кого
значення менше.

### Вбудовані middleware {#built-in-middleware}

Усі вбудовані middleware — це **фабричні функції** (`create*`):

| Middleware | Етап | Призначення |
| ---------- | ---- | ----------- |
| `createAuthMiddleware` | pre | Додає `Authorization: Bearer ...` від провайдера токенів |
| `createLoggingMiddleware` | pre + post + error | Структуроване логування запитів і відповідей |
| `createTimingMiddleware` | pre + post | Метрики тривалості для кожного виклику |
| `createErrorTransformMiddleware` | error | Нормалізує транспортні помилки до узгодженого формату |
| `createCsrfMiddleware` | pre | Додає заголовок CSRF double-submit (режим cookie) |

> Middleware для повторних спроб, кешу чи запобіжника **немає**.
> Повторні спроби — це параметр `HttpClient`; кешування й запобіжник
> містяться в [плинному HTTP-інтерфейсі](#fluent-http-interface--caching-retry-circuit-breaking).
> Див. [Middleware → Що не є middleware](./middleware.md#not-middleware).

> `createClient(...)` повертає `NetronClient`, який **не** надає `.use()`.
> Реєструйте middleware безпосередньо на `HttpClient` або `WebSocketClient`.

```typescript
import {
  HttpClient,
  createAuthMiddleware,
  createLoggingMiddleware,
} from '@omnitron-dev/netron-browser';

const http = new HttpClient({ url: 'https://api.example.com' });
http.use(createAuthMiddleware({ tokenProvider: { getToken: () => localStorage.getItem('token') } }));
http.use(createLoggingMiddleware({ logRequestPayload: false }));
```

### Власні middleware {#custom-middleware}

Middleware — це звичайна функція `(ctx, next) => Promise<void>`;
реєструйте її за допомогою `http.use(fn, config?, stage?)` (або `ws.use(...)`):

```typescript
import {
  HttpClient,
  type MiddlewareFunction,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser';

const http = new HttpClient({ url: 'https://api.example.com' });

const timingMiddleware: MiddlewareFunction = async (ctx, next) => {
  const start = performance.now();
  try {
    await next();
  } finally {
    console.debug(`${ctx.service}.${ctx.method}`, performance.now() - start, 'ms');
  }
};

http.use(timingMiddleware, { name: 'timing', priority: 100 }, MiddlewareStage.POST_RESPONSE);
```

Див. [Middleware](./middleware.md) для повної структури контексту,
етапів і правил реєстрації.

## Плинний HTTP-інтерфейс — кешування, повторні спроби, запобіжник {#fluent-http-interface--caching-retry-circuit-breaking}

Для викликів через HTTP-транспорт ви можете підключити **плинний інтерфейс**,
який додає кешування на рівні виклику, повторні спроби, дедуплікацію, тайм-аут і
більше — не змінюючи конвеєр middleware. Доступ до нього здійснюється
через метод `queryFluentInterface<T>(...)` HTTP-вузла (лише для HTTP-транспорту;
недоступно через WebSocket):

```typescript
import { HttpRemotePeer } from '@omnitron-dev/netron-browser';

// `peer` is the HttpRemotePeer for an HTTP connection.
const users = await peer.queryFluentInterface<UserService>('users@1.0.0');

// Chainable per-call configuration, then call the method:
const user = await users
  .cache(60_000)              // cache for 60s (number → { maxAge })
  .retry({ attempts: 5 })     // fluent RetryOptions
  .timeout(3_000)
  .api.findById('u_42');
```

Кожен метод у ланцюжку (`.cache()`, `.retry()`, `.timeout()`,
`.priority()`, `.dedupe()`, `.transform()`, `.fallback()`, …)
повертає налаштовуваний проксі; зверніться до методу через `.api`
(або викличте його безпосередньо на проксі) для виконання. Конфігурація
застосовується лише до цього виклику.

> Примітиви плинного інтерфейсу (`FluentInterface`, `HttpCacheManager`,
> `RetryManager`, `QueryBuilder`, `CircuitBreakerOptions`,
> `CacheOptions`, `RetryOptions`) повторно експортуються з кореня пакета
> та є спільними з `@omnitron-dev/netron-http-core`.

### Кешування {#caching}

Кешування забезпечує `HttpCacheManager` плинного інтерфейсу,
а не middleware. Налаштовуйте його для окремого виклику через `.cache(...)`:

```typescript
// CacheOptions:
//   { maxAge, staleWhileRevalidate?, tags?, cacheOnError?, key? }
const user = await users
  .cache({
    maxAge:               60_000,
    staleWhileRevalidate: 10_000,        // serve stale up to 10s while refreshing
    tags:                 ['user:u_42', 'tier:pro'],
  })
  .api.findById('u_42');

// Invalidate by cache-key pattern (string = exact/prefix, or a RegExp):
users.invalidate('user:u_42*');
users.clearCache();
```

Спільний `HttpCacheManager` можна прикріпити до вузла (peer), щоб кожен
створений ним плинний інтерфейс використовував той самий кеш і статистику — і щоб
ви могли інвалідувати кеш за **тегом** (форма `invalidate()` із масивом
зіставляє теги, а не ключі):

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **Примітка:** параметри `http.caching` / `http.cacheTTL` у `createClient`
> наразі неактивні — базовий `HttpClient` не виконує
> кешування. Використовуйте плинний інтерфейс (або кеш запитів netron-react —
> див. [Кешування](./caching.md)) для кешування відповідей.

`LRUCache` (із `@omnitron-dev/netron-browser/utils`) — це
універсальна утиліта обмеженого кешу, а не middleware кешування запитів.

### Повторні спроби та запобіжник {#retry--circuit-breaking}

Метод `.retry(...)` плинного інтерфейсу приймає `RetryOptions` (типова функція `shouldRetry`
вимагає `idempotent: true` для HTTP `429`, а також для `408`, `5xx`, скидань з’єднання та
тайм-аутів; лише помилки до встановлення з’єднання, як-от `ECONNREFUSED`/`ENOTFOUND`, повторюються
без `idempotent: true`, а `TitanError.responseStatus` має пріоритет
над декодованими кодами). `RetryManager` враховує серверні інтервали `retryAfterMs` /
`details.retryAfter` (негайно завершуючись помилкою, якщо потрібне очікування перевищує
`maxDelay` або `2_147_483_647` мс), використовує ковзне часове вікно з одним
напіввідкритим (half-open) пробним запитом для запобіжника та ізолює винятки спостерігачів,
щоб помилки слухачів ніколи не запускали повторно вже зафіксований виклик:

```typescript
// RetryOptions:
//   { attempts, backoff?, initialDelay?, maxDelay?, jitter?,
//     shouldRetry?, onRetry?, attemptTimeout?, factor?, idempotent? }
const user = await users
  .retry({
    attempts:     3,
    backoff:      'exponential',         // 'exponential' | 'linear' | 'constant'
    initialDelay: 500,
    maxDelay:     8_000,
    jitter:       0.1,
    idempotent:   true,                  // allow retrying ambiguous failures
  })
  .api.findById('u_42');
```

Запобіжник налаштовується на `RetryManager` через
`CircuitBreakerOptions` і прикріплюється до вузла:

```typescript
import { RetryManager } from '@omnitron-dev/netron-browser';

// CircuitBreakerOptions:
//   { threshold, windowTime, cooldownTime, successThreshold? }
const retryManager = new RetryManager({
  circuitBreaker: {
    threshold:    5,           // open after 5 failures…
    windowTime:   10_000,      // …within a 10s window
    cooldownTime: 30_000,      // try half-open after 30s
  },
});

peer.setRetryManager(retryManager);
```

Коли запобіжник відкритий, виклики швидко завершуються помилкою `TitanError`
(`code: ErrorCode.SERVICE_UNAVAILABLE`, повідомлення
`"Circuit breaker is open"`), доки не мине час відновлення (cooldown); після
цього виконується один пробний запит, і в разі успіху запобіжник закривається. Окремого
класу `CircuitOpenError` немає — перевіряйте `e.code ===
ErrorCode.SERVICE_UNAVAILABLE`.

## Автентифікація {#authentication}

Справжній клас — **`AuthenticationClient`** (із
`@omnitron-dev/netron-browser`); `AuthManager` не існує.
Створіть його екземпляр, прикріпіть до транспортного клієнта, а потім керуйте ним
за допомогою `setAuth()` / `clearAuth()` / `logout()`:

```typescript
import { HttpClient } from '@omnitron-dev/netron-browser';
import { AuthenticationClient, LocalTokenStorage } from '@omnitron-dev/netron-browser';

const auth = new AuthenticationClient({
  storage:           new LocalTokenStorage('platform:token'),  // or Session/Memory/Noop
  refreshConfig:     { endpoint: '/auth/refresh' },
  inactivityConfig:  { timeout: 30 * 60_000 },                 // 30 min
  crossTabSync:      { enabled: true },                        // storage-event sync
});

// Attach to the transport (HttpClient / WebSocketClient accept `auth`):
const client = new HttpClient({ url: '/api', auth });

// On sign-in — pass the server's AuthResult:
auth.setAuth(result);

// On sign-out:
await auth.logout();   // POSTs logoutConfig.endpoint if set, then clears state
auth.clearAuth();      // local-only clear (no server call)
```

Можливості `AuthenticationClient`:

- **Зберігання токенів** — `LocalTokenStorage` / `SessionTokenStorage`
  / `MemoryTokenStorage` (типово) / `NoopTokenStorage` (режим cookie).
- **Автооновлення та ізоляція сесій** — планує оновлення до закінчення терміну дії через
  `refreshConfig`; `refreshToken()` об’єднує виклики в межах одного refresh-токена й скасовує
  застарілі оновлення в разі зміни сесії (`getSessionRevision()`).
- **Відстеження області дії (scope)** — `watchAuthScope(auth, onChange)` сповіщає власників кешу,
  коли змінюється фактична ідентичність або права доступу, ігноруючи рутинні
  оновлення в межах тієї самої області дії.
- **Синхронізація між вкладками** — вхід і вихід в одній вкладці поширюється
  на всі відкриті вкладки (через подію `storage`).
- **Тайм-аут неактивності** — автоматичний виклик `clearAuth()` після N мс без
  активності (`inactivityConfig`).
- **Події** — `auth.on('authenticated' | 'token-refreshed' |
  'unauthenticated' | 'error' | 'inactivity', cb)`.

Отримуйте поточний токен через `auth.getToken()` (синхронно,
`string | undefined`) і перевіряйте статус за допомогою
`auth.isAuthenticated()`. Повний довідник — бекенди зберігання,
транспорти токенів, режим cookie — див. у
[Автентифікація](./auth.md).

## Мультибекендний клієнт {#multi-backend-client}

Коли застосунок взаємодіє з кількома серверами Netron — наприклад, одним для
ідентифікації, одним для медіа й одним для аналітики — обгорніть кожен у
`BackendClient` та об’єднайте їх у пул:

```typescript
import { createMultiBackendClient } from '@omnitron-dev/netron-browser';

// Backends sit behind one origin, separated by path — a gateway with
// /auth, /media, /analytics under it. One auth client and one middleware
// chain then cover all of them.
const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:      { path: '/auth' },
    media:     { path: '/media' },
    analytics: { path: '/analytics' },
  },
  defaultBackend: 'auth',
  routing: {
    // String patterns match by prefix, not as globs.
    patterns: [
      { pattern: 'objects', backend: 'media' },
      { pattern: 'reports', backend: 'analytics' },
    ],
  },
});

const users = client.service<UserService>('users');
await users.findById('u_42');        // unrouted → defaultBackend, 'auth'
```

Рядковий шаблон зіставляється за префіксом, а не як glob; для складнішої логіки використовуйте `RegExp`. Виклик, що не відповідає жодному правилу, спрямовується на
`defaultBackend`, а не викидає виняток. `MultiBackendClient` і `BackendPool`
також надають `getQueryScopeRevision()` та `onQueryScopeChange(listener)` — вони
автоматично відстежують налаштовані екземпляри `AuthenticationClient` через
`watchAuthScope` і збільшують номер ревізії під час оновлення або видалення бекендів. Щоб призупинити нові виклики до одного іменованого бекенда, дозволяючи вже запущеним викликам
завершитися (без перенаправлення на інший бекенд), установіть `draining: true` у його конфігурації
або викличте `client.setBackendDraining(name, true)` і перевірте
`client.getBackendStatus(name)` (`BackendAdmission`: `{ draining, inFlight }`):
нові виклики (зокрема й через утримувані проксі сервісів) негайно відхиляються зі статусом `503`
`SERVICE_UNAVAILABLE` (`details: { draining: true }`) і зупиняють повторні HTTP-спроби автентифікації/мережі.

### Перевірки працездатності {#health-checks}

Параметри `enableHealthChecks` (типово вимкнено) і `healthCheckInterval`
(30с) змушують пул періодично опитувати свої бекенди. Трафік не перенаправляється
від непрацездатного бекенда — карти резервного переключення (failover) і політики
`onUnhealthy` немає; виклик до недоступного бекенда завершується помилкою, як
і будь-який інший виклик.

→ Див. [Мультибекенд](./multi-backend.md) про маршрутизацію, автентифікацію для кожного бекенда
та React-провайдер.

## Помилки {#errors}

Серверні підкласи `TitanError` приходять на клієнт як той самий клас —
формат передавання зберігає ім’я конструктора та
`code`:

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/netron-browser/errors';

try {
  await users.findById('missing');
} catch (e) {
  if (!(e instanceof TitanError)) throw e;

  switch (e.code) {
    case ErrorCode.NOT_FOUND:        return null;
    case ErrorCode.UNAUTHORIZED:     return triggerReauth();
    case ErrorCode.TOO_MANY_REQUESTS: return scheduleRetry(e);
    default:                          throw e;
  }
}
```

→ Повний довідник кодів див. у [Titan / Каталог помилок](../../titan/modules/errors-catalog.mdx).

## Підшляхи {#subpaths}

| Підшлях | Вміст |
| ------- | ----- |
| `@omnitron-dev/netron-browser` | Усе, включно з `AuthenticationClient`, сховищем токенів + транспортними помічниками, `ConnectionManager` (`ConnectionManagerState`, `ManagedConnectionState`, `DEFAULT_CONNECTION_MANAGER_CONFIG` для керування життєвим циклом/перепідключенням пулу WebSocket) та `calculateBackoff` |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `HttpRefusalError`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | Лише `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | Лише `WebSocketClient` |
| `@omnitron-dev/netron-browser/client/backend` | Лише `BackendClient` (динамічно завантажує лише налаштований транспорт під час першого `connect()`/`invoke()`) |
| `@omnitron-dev/netron-browser/client/multi-backend` | `MultiBackendClient`, `createMultiBackendClient`, `MultiBackendClientEvent` (завантажує лише потрібні транспорти за вимогою) |
| `@omnitron-dev/netron-browser/middleware` | Усі вбудовані проміжні обробники (middleware) |
| `@omnitron-dev/netron-browser/packet` | Допоміжні утиліти дротового формату (рідко використовуються напряму) |
| `@omnitron-dev/netron-browser/errors` | Дзеркало ієрархії `TitanError` |
| `@omnitron-dev/netron-browser/utils` | Парсинг URL, нормалізація заголовків, `LRUCache`, `calculateBackoff(attempt, baseDelay?, maxDelay?)` |
| `@omnitron-dev/netron-browser/types` | Усі публічні типи (включно з `BackendAdmission`, `LeaderStatus`) |

Підшляхів `/core`, `/core-tasks`, `/transport` або `/routing` не існує — ці
рядки описували структуру, якої пакет не має, і імпорт за будь-яким із них
не зможе бути розв'язаний. Те, на що вони посилалися, міститься в корені або в `/client`.
`AuthenticationClient` так само розташований у корені, а не в підшляху `/auth`.

## Характеристики продуктивності {#performance-characteristics}

| Операція | Вартість |
| -------- | -------- |
| HTTP RPC у локальній мережі (LAN) | 0.5–2 мс |
| WebSocket RPC після підключення | 0.1–0.5 мс |
| Перепідключення WS із холодного стану | 100 мс – 1 с (залежить від затримки повторної спроби) |
| Кешований виклик (влучання в LRU) | ~0.01 мс (без мережі) |
| Накладні витрати проміжного обробника на виклик | ~0.05 мс на кожен зареєстрований проміжний обробник |
| Доступ через проксі | ~0.01 мс на кожне читання властивості |

Розмір бандлу: ~20–30 кБ у стисненому вигляді (gzip) для кореневого імпорту. Імпорти підшляхів
дають змогу постачати лише той транспорт, який ви використовуєте (лише HTTP: ~12 кБ).

## Приклади {#examples}

Пакет постачається з виконуваними прикладами в
`packages/netron-browser/examples/`, які охоплюють:

- Базове використання HTTP
- Підписки WebSocket
- Потік автентифікації
- Маршрутизацію між кількома бекендами
- Власні проміжні обробники (middleware)

## Найкращі практики {#best-practices}

- **Використовуйте сервісні проксі, а не сирий `invoke`.** Типи зберігаються наскрізно;
  рефакторинг залишається безпечним.
- **Один клієнт на бекенд.** Не створюйте клієнт наново під час кожного рендеру —
  ставтеся до нього як до довгоживучого синглтона.
- **Підключайте `AuthenticationClient` один раз.** Міжвкладкова синхронізація вимагає
  єдиного екземпляра для спільного використання стану через подію `storage`.
- **Кешуйте ідемпотентні читання, а не записи.** Мутації мають
  інвалідувати кеш за тегом, а не кешуватися.
- **Автоматичний вимикач (circuit breaker) перед повторною спробою.** `RetryManager`, налаштований
  із `circuitBreaker`, перевіряє стан вимикача перед кожною спробою,
  тож спрацьований вимикач не дає циклу повторних спроб перевантажувати
  непрацюючий бекенд.
- **Явно задавайте `timeout`.** У браузерного fetch за замовчуванням
  фактично немає тайм-ауту; повертайте його як `TimeoutError` для чистого
  UX на стороні клієнта.
- **Обмежене перепідключення.** `maxReconnectAttempts` запобігає нескінченним
  спробам підключення з вкладок після постійного збою.

## Антипатерни {#anti-patterns}

- **Зберігання токенів і в cookies, і в localStorage.** Оберіть щось одне. Для міжсайтових (cross-site)
  контекстів краще підходять HttpOnly cookies; для односайтових (same-site)
  застосунків — `localStorage` + `AuthenticationClient`.
- **Новий клієнт на кожен виклик.** Зводить нанівець кешування, ламає перепідключення WS,
  марнує з'єднання.
- **Загальне перехоплення `Error`.** Ви втрачаєте типізований `code`;
  завжди перевіряйте `instanceof TitanError`.
- **Поєднання параметра `retry` у `HttpClient` із ланцюжковим
  `.retry(...)`.** Подвійні повторні спроби посилюють навантаження під час збою; оберіть один
  рівень.
- **`maxReconnectAttempts: Infinity`.** Справді непрацюючий сервер
  матиме відкриті спроби підключення з кожної вкладки назавжди.

## Дивіться також {#see-also}

- [netron-react](./react.md) — React-хуки, побудовані на основі цього клієнта
- [Titan / Netron](../../titan/netron.md) — серверна сторона
- [Titan / Каталог помилок](../../titan/modules/errors-catalog.mdx) — типізовані помилки
- [Prism](../prism/index.md) — UI-компоненти, що працюють у парі з цим клієнтом
