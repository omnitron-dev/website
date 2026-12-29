---
sidebar_position: 3
id: "uk/frontend/netron/browser"
slug: "/uk/docs/frontend/netron/browser"
title: "Браузерний клієнт netron-browser"
description: "Оптимізований для браузера RPC-клієнт Netron — HTTP / WebSocket / мультибекенд."
locale: "uk"
canonicalId: "frontend/netron/browser"
canonicalSha256: "77feb15a449c9a08"
---

# Браузерний клієнт netron-browser {#netron-browser}

`@omnitron-dev/netron-browser` — це **незалежний від фреймворку
браузерний RPC-клієнт** для сервісів Titan. Подвійний транспорт
(HTTP + WebSocket), типізовані проксі сервісів, конвеєр middleware
(автентифікація / логування / вимірювання часу / трансформація помилок / CSRF),
опціональний fluent HTTP-інтерфейс для кешування / повторних спроб /
запобіжника (circuit breaking), `AuthenticationClient` із міжвкладковою
синхронізацією та мультибекендний пул для взаємодії з кількома серверами Netron.

> **Працює з будь-яким фронтендом.** Vanilla JS, Vue, Svelte, Solid,
> Angular, Lit, React, Web Workers, рендерери Electron —
> усюди, де можна зробити `import` ES-модуля. Не прив'язаний до React.
> Для специфічних для React хуків / провайдерів / інтеграції кешу див.
> [netron-react](./react.md) — **опціональний** шар поверх
> цього пакета.
>
> **Серверна частина** розташована всередині Titan у
> `@omnitron-dev/titan/netron` (з усіма чотирма транспортами). Використовуйте
> цей клієнт у парі з тим сервером.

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

> Кешування, розширені повторні спроби та circuit breaking **не** входять до
> конвеєра викликів — вони містяться в опціональному [fluent
> HTTP-інтерфейсі](#fluent-http-interface--caching-retry-circuit-breaking),
> доступ до якого здійснюється через `peer.queryFluentInterface(...)`.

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

`createClient` за замовчуванням вибирає HTTP. Оберіть `'websocket'` для бінарного
слухача Netron. В обох випадках передавайте абсолютний базовий URL.

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

Прямий HTTP-клієнт повторює мережевий збій лише тоді, коли клієнт увімкнув
повторні спроби, а сам виклик оголошує `idempotent: true`. Скасування та
завершення дедлайну припиняють виклик. Коли сервер відповідає статусом HTTP `429`
або `503`, `HttpClient` розбирає числові або RFC-UTC-датні заголовки `Retry-After`
і додає `retryAfterMs?: number` до викинутої помилки `RefusalError`. Як
`HttpClient`, так і `WebSocketClient` фіксують поточну ревізію сесії
`AuthenticationClient` перед `PRE_REQUEST` і переривають виклик із
`DOMException('Session changed', 'AbortError')`, якщо сесія змінюється до
передавання запиту. Перепідключення WebSocket відкриває нове з'єднання; виклики,
що досі очікували на закритому сокеті, відхиляються.

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

Див. [Транспорти](./transports.md) щодо мережевого формату, рукостискання, подій
перепідключення та політик повторних спроб. Щодо кешування окремих читань та
дедуплікації див. [fluent HTTP-інтерфейс](#fluent-http-interface--caching-retry-circuit-breaking).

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
RPC-виклик до іменованого сервісу. Генерація коду не потрібна —
достатньо вашого спільного файлу `.d.ts`.

Щоб не повторювати рядкові назви сервісів і дженерики на сервері та клієнті,
передавайте спільний `ServiceDescriptor.of<T>(name, version?)` із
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

Корисно для побудови універсальних UI, що інспектують сервіс під час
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

Кожен middleware має `priority` — менше значення виконується раніше в межах свого
етапу.

### Вбудовані middleware {#built-in-middleware}

Усі вбудовані middleware є **фабричними функціями** (`create*`):

| Middleware | Етап | Призначення |
| ---------- | ---- | ----------- |
| `createAuthMiddleware` | pre | Додає `Authorization: Bearer ...` від провайдера токенів |
| `createLoggingMiddleware` | pre + post + error | Структуроване логування запитів і відповідей |
| `createTimingMiddleware` | pre + post | Метрики тривалості для кожного виклику |
| `createErrorTransformMiddleware` | error | Нормалізує транспортні помилки до узгодженої структури |
| `createCsrfMiddleware` | pre | Додає заголовок подвійного надсилання CSRF (режим cookie) |

> Немає **жодного** middleware для повторних спроб, кешу чи запобіжника (circuit-breaker).
> Повторні спроби — це опція `HttpClient`; кешування та circuit breaking
> містяться у [fluent HTTP-інтерфейсі](#fluent-http-interface--caching-retry-circuit-breaking).
> Див. [Middleware → Не є middleware](./middleware.md#not-middleware).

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

### Користувацькі middleware {#custom-middleware}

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
етапів та правил реєстрації.

## Fluent HTTP-інтерфейс — кешування, повторні спроби, circuit breaking {#fluent-http-interface--caching-retry-circuit-breaking}

Для викликів через HTTP-транспорт ви можете залучити **fluent-інтерфейс**,
який додає покадрове для кожного виклику кешування, повторні спроби, дедуплікацію,
таймаут тощо — не торкаючись конвеєра middleware. Доступ до нього
здійснюється через `queryFluentInterface<T>(...)` HTTP-піра (лише HTTP-транспорт;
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

Кожен метод ланцюжка (`.cache()`, `.retry()`, `.timeout()`,
`.priority()`, `.dedupe()`, `.transform()`, `.fallback()`, …)
повертає налаштовуваний проксі; звертайтеся до методу через `.api`
(або викликайте його безпосередньо на проксі) для виконання. Конфігурація
застосовується до цього конкретного виклику.

> Примітиви fluent-інтерфейсу (`FluentInterface`, `HttpCacheManager`,
> `RetryManager`, `QueryBuilder`, `CircuitBreakerOptions`,
> `CacheOptions`, `RetryOptions`) реекспортуються з кореня
> пакета та є спільними з `@omnitron-dev/netron-http-core`.

### Кешування {#caching}

Кешування забезпечується класом `HttpCacheManager` fluent-інтерфейсу,
а не через middleware. Налаштовуйте його для кожного виклику через `.cache(...)`:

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

Спільний `HttpCacheManager` можна прив'язати до піра, щоб кожен
створений ним fluent-інтерфейс використовував той самий кеш і статистику — а також
щоб ви могли інвалідувати записи за **тегом** (масивна форма `invalidate()`
зіставляє теги, а не ключі):

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **Примітка:** параметри `http.caching` / `http.cacheTTL` функції `createClient`
> наразі неактивні — базовий `HttpClient` не кешує. Використовуйте fluent-інтерфейс
> (або кеш запитів `netron-react` — див. [Кешування](./caching.md)) для кешування відповідей.

`LRUCache` (із `@omnitron-dev/netron-browser/utils`) — це
універсальна утиліта обмеженого кешу, а не middleware кешування запитів.

### Повторні спроби та circuit breaking {#retry--circuit-breaking}

Fluent `.retry(...)` приймає `RetryOptions` (стандартний `shouldRetry`
вимагає `idempotent: true` для HTTP `429`, а також для `408`, `5xx`, скидань
з'єднання та таймаутів; без `idempotent: true` повторюються лише помилки до
встановлення з'єднання на кшталт `ECONNREFUSED`/`ENOTFOUND`, а
`TitanError.responseStatus` має пріоритет над декодованими кодами). `RetryManager`
дотримується серверних вікон `retryAfterMs` / `details.retryAfter` (негайно
завершуючись із помилкою, якщо потрібне очікування перевищує `maxDelay` або
`2_147_483_647` мс), використовує ковзне вікно часових міток з єдиною
напіввідкритою (half-open) пробою для circuit breaking та ізолює винятки
спостерігачів, щоб помилки слухачів ніколи не відтворювали повторно вже
підтверджений виклик:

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

Circuit breaking налаштовується на `RetryManager` через
`CircuitBreakerOptions` і прив'язується до піра:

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

Коли запобіжник (breaker) відкритий, виклики миттєво завершуються помилкою `TitanError`
(`code: ErrorCode.SERVICE_UNAVAILABLE`, повідомлення
`"Circuit breaker is open"`), доки не мине час охолодження; після
охолодження виконується одна пробна спроба, і її успіх закриває запобіжник.
Класу `CircuitOpenError` не існує — перевіряйте `e.code ===
ErrorCode.SERVICE_UNAVAILABLE`.

## Автентифікація {#authentication}

Справжній клас — **`AuthenticationClient`** (із
`@omnitron-dev/netron-browser`) — `AuthManager` не існує.
Створіть його екземпляр, прив'яжіть до транспортного клієнта, а далі керуйте
ним через `setAuth()` / `clearAuth()` / `logout()`:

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
  / `MemoryTokenStorage` (за замовчуванням) / `NoopTokenStorage` (режим
  cookie).
- **Автооновлення та ізоляція сесій** — планує оновлення до закінчення терміну дії через
  `refreshConfig`; `refreshToken()` об'єднує паралельні виклики для одного refresh-токена
  та скасовує застарілі оновлення при зміні сесії (`getSessionRevision()`).
- **Відстеження області дії (scope)** — `watchAuthScope(auth, onChange)` сповіщає
  власників кешу, коли змінюється фактична ідентичність або права доступу,
  ігноруючи рутинні оновлення в межах тієї самої області дії.
- **Міжвкладкова синхронізація** — вхід / вихід в одній вкладці поширюється
  на всі відкриті вкладки (через подію `storage`).
- **Таймаут неактивності** — автоматичний виклик `clearAuth()` після N мс без
  активності (`inactivityConfig`).
- **Події** — `auth.on('authenticated' | 'token-refreshed' |
  'unauthenticated' | 'error' | 'inactivity', cb)`.

Зчитуйте поточний токен через `auth.getToken()` (синхронний метод,
`string | undefined`) і перевіряйте статус за допомогою
`auth.isAuthenticated()`. Повний довідник — сховища токенів,
транспорти токенів, режим cookie — див. у [Автентифікація](./auth.md).

## Мультибекендний клієнт {#multi-backend-client}

Коли застосунок взаємодіє з кількома серверами Netron — наприклад, один для
ідентифікації, один для медіа, один для аналітики — обгорніть кожен у
`BackendClient` та об'єднайте їх у пул:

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

Рядковий шаблон зіставляється за префіксом, а не як glob; `RegExp`
покриває складніші випадки. Виклик, що не відповідає жодному правилу, спрямовується
до `defaultBackend`, а не викидає помилку. `MultiBackendClient` та `BackendPool`
також надають `getQueryScopeRevision()` та `onQueryScopeChange(listener)` — вони
автоматично відстежують налаштовані екземпляри `AuthenticationClient` через
`watchAuthScope` та інкрементують ревізію при оновленні або видаленні бекендів.

### Перевірки стану (health checks) {#health-checks}

`enableHealthChecks` (вимкнено за замовчуванням) та `healthCheckInterval`
(30 с) змушують пул опитувати свої бекенди. Ніщо автоматично не перемаршрутизовує
запити в обхід нездорового бекенду — немає карти резервного перемикання (failover)
і немає політики `onUnhealthy`; виклик до бекенду, який не працює, завершується
помилкою так само, як і будь-який інший виклик.

→ [Мультибекенд](./multi-backend.md) щодо маршрутизації, побекендної
автентифікації та провайдера React.

## Помилки {#errors}

Серверні підкласи `TitanError` приходять на клієнт у вигляді того самого класу —
мережевий формат зберігає ім'я конструктора та `code`:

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

→ Див. [Titan / Каталог помилок](../../titan/modules/errors-catalog.mdx)
для повного довідника кодів.

## Підшляхи {#subpaths}

| Підшлях | Вміст |
| ------- | ----- |
| `@omnitron-dev/netron-browser` | Усе разом, зокрема `AuthenticationClient`, сховище токенів + транспортні утиліти, `ConnectionManager` (`ConnectionManagerState`, `ManagedConnectionState`, `DEFAULT_CONNECTION_MANAGER_CONFIG` для керування життєвим циклом/перепідключенням пулу WebSocket), а також `calculateBackoff` |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | Лише `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | Лише `WebSocketClient` |
| `@omnitron-dev/netron-browser/client/backend` | Лише `BackendClient` (динамічно завантажує лише налаштований транспорт під час першого `connect()`/`invoke()`) |
| `@omnitron-dev/netron-browser/client/multi-backend` | `MultiBackendClient`, `createMultiBackendClient`, `MultiBackendClientEvent` (завантажує лише потрібні транспорти за вимогою) |
| `@omnitron-dev/netron-browser/middleware` | Усі вбудовані middleware |
| `@omnitron-dev/netron-browser/packet` | Допоміжні утиліти мережевого формату (рідко використовуються напряму) |
| `@omnitron-dev/netron-browser/errors` | Дзеркало ієрархії `TitanError` |
| `@omnitron-dev/netron-browser/utils` | Парсинг URL, нормалізація заголовків, `LRUCache`, `calculateBackoff(attempt, baseDelay?, maxDelay?)` |
| `@omnitron-dev/netron-browser/types` | Усі публічні типи |

Підшляхів `/core`, `/core-tasks`, `/transport` або `/routing` не існує — ці
рядки описували структуру, якої пакет не має, і імпорт за будь-яким із них
не зможе розв'язатися. Те, що вони позначали, міститься в корені або в `/client`.
`AuthenticationClient` так само розташований у корені, а не за підшляхом `/auth`.

## Характеристики продуктивності {#performance-characteristics}

| Операція | Витрати часу |
| --------- | ---- |
| HTTP RPC через LAN | 0,5–2 мс |
| WebSocket RPC після підключення | 0,1–0,5 мс |
| Повторне підключення WS із холодного стану | 100 мс – 1 с (залежить від затримки backoff) |
| Кешований виклик (влучання в LRU) | ~0,01 мс (без мережі) |
| Накладні витрати middleware на виклик | ~0,05 мс на кожне зареєстроване middleware |
| Доступ через проксі | ~0,01 мс на читання властивості |

Розмір бандлу: ~20–30 КБ у gzip для кореневого імпорту. Імпорти підшляхів
дозволяють включати лише той транспорт, який ви використовуєте (лише HTTP: ~12 КБ).

## Приклади {#examples}

Пакет постачається з готовими до запуску прикладами в
`packages/netron-browser/examples/`, які охоплюють:

- Базове використання HTTP
- Підписки WebSocket
- Потік автентифікації
- Маршрутизацію між кількома бекендами
- Власне middleware

## Найкращі практики {#best-practices}

- **Використовуйте проксі сервісів, а не сирий `invoke`.** Типи зберігаються наскрізно,
  а рефакторинг залишається безпечним.
- **Один клієнт на бекенд.** Не створюйте клієнт заново під час кожного рендеру —
  розглядайте його як довгоживучий синглтон.
- **Підключайте `AuthenticationClient` один раз.** Синхронізація між вкладками потребує
  єдиного екземпляра для спільного використання стану через подію `storage`.
- **Кешуйте ідемпотентні читання, а не записи.** Мутації повинні
  інвалідувати кеш за тегом, а не кешуватися.
- **Запобіжник перед повторними спробами.** `RetryManager`, налаштований
  із `circuitBreaker`, перевіряє стан запобіжника перед кожною спробою,
  тому спрацьований запобіжник не дає циклу повторних спроб перевантажувати
  непрацюючий бекенд.
- **Задавайте `timeout`** явно. За замовчуванням `fetch` у браузері фактично
  не має тайм-ауту; повертайте `TimeoutError` для охайного
  UX на клієнті.
- **Обмежуйте кількість перепідключень.** `maxReconnectAttempts` запобігає тому, щоб вкладки
  намагалися підключитися нескінченно після остаточного збою.

## Антипатерни {#anti-patterns}

- **Зберігання токенів і в cookies, і в localStorage.** Оберіть щось одне. Міжсайтові
  контексти краще працюють із HttpOnly cookies; односайтові
  застосунки — із localStorage + `AuthenticationClient`.
- **Створення нового клієнта на кожен виклик.** Нівелює кешування, ламає перепідключення WS,
  марнує з'єднання.
- **Загальне перехоплення `Error`.** Ви втрачаєте типізований `code`;
  завжди перевіряйте `instanceof TitanError`.
- **Поєднання опції `retry` у `HttpClient` із ланцюжковим викликом
  `.retry(...)`.** Подвійні повторні спроби посилюють навантаження під час збоїв; оберіть один
  рівень.
- **`maxReconnectAttempts: Infinity`.** Справді непрацюючий сервер
  матиме постійні відкриті спроби підключення з кожної вкладки.

## Дивіться також {#see-also}

- [netron-react](./react.md) — React-хуки, побудовані на цьому клієнті
- [Titan / Netron](../../titan/netron.md) — серверна сторона
- [Titan / Каталог помилок](../../titan/modules/errors-catalog.mdx) — типізовані помилки
- [Prism](../prism/index.md) — компоненти інтерфейсу користувача, що працюють у парі з цим клієнтом
