---
sidebar_position: 3
id: "uk/frontend/netron/browser"
slug: "/uk/docs/frontend/netron/browser"
title: "Клієнт netron-browser"
description: "Оптимізований для браузера RPC-клієнт Netron — HTTP / WebSocket / мультибекенд."
locale: "uk"
canonicalId: "frontend/netron/browser"
canonicalSha256: "433ff43a3a30ae14"
---

# Клієнт netron-browser {#netron-browser}

`@omnitron-dev/netron-browser` — це **незалежний від фреймворку
браузерний RPC-клієнт** для сервісів Titan. Подвійний транспорт
(HTTP + WebSocket), типізовані проксі сервісів, конвеєр
middleware (автентифікація / логування / вимірювання часу / перетворення помилок / CSRF),
опційний плинний HTTP-інтерфейс для кешування / повторних спроб / запобіжника (circuit breaking),
`AuthenticationClient` із синхронізацією між вкладками та
пул мультибекендів для взаємодії з кількома серверами Netron.

> **Працює з будь-яким фронтендом.** Vanilla JS, Vue, Svelte, Solid,
> Angular, Lit, React, Web Workers, рендерери Electron —
> будь-де, де можна виконати `import` ES-модуля. Без прив’язки до React.
> Специфічні для React хуки / провайдери / інтеграцію кешу дивіться в
> [netron-react](./react.md) — **опційному** шарі поверх
> цього пакета.
>
> **Серверна частина** міститься в Titan у
> `@omnitron-dev/titan/netron` (з усіма чотирма транспортами). Використовуйте
> цей клієнт у парі з цим сервером.

Перевірено за кодом у `packages/netron-browser/src/`.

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

> Кешування, розширені повторні спроби та запобіжник **не** входять до
> конвеєра викликів — вони містяться в опційному [плинному HTTP-інтерфейсі](#fluent-http-interface--caching-retry-circuit-breaking),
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

`createClient` за замовчуванням обирає HTTP. Оберіть `'websocket'` для бінарного
слухача Netron. У будь-якому разі передавайте абсолютний базовий URL.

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
повторні спроби, а сам виклик оголошує `idempotent: true`. Скасування та завершення
дедлайну припиняють виконання виклику. Коли сервер відповідає HTTP-статусом `429` або `503`, `HttpClient` приймає
некорельовані відмови шлюзу (`{ success: false, error: { code, message, details? } }`
без `id`/`data`/`result`), розбирає числові або RFC-UTC-датні заголовки `Retry-After`
і додає `retryAfterMs?: number` до викинутої помилки `HttpRefusalError`
(не встановлюється, якщо `Retry-After` відсутній або некоректний); змішані RPC-конверти (наприклад,
плоске поле Titan `error: true` у поєднанні з `id`, `success`, `data` або
`result`) відхиляються з `InvalidResponseError`. І `HttpClient`, і
`WebSocketClient` фіксують поточну ревізію сесії `AuthenticationClient`
перед `PRE_REQUEST` і переривають виклик із `DOMException('Session changed', 'AbortError')`,
якщо сесія змінюється до передачі запиту. Повторне підключення WebSocket відкриває нове
з’єднання; виклики, які все ще очікують на закритому сокеті, відхиляються.

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

Дивіться [Транспорти](./transports.md) щодо формату передачі даних, рукостискання, подій
повторного підключення та політик повторних спроб. Щодо кешування на рівні окремого читання та дедуплікації дивіться
[плинний HTTP-інтерфейс](#fluent-http-interface--caching-retry-circuit-breaking).

## Проксі сервісів — типізований RPC {#service-proxies--typed-rpc}

```typescript
interface UserService {
  findById(id: string):      Promise<User>;
  list(filter: UserFilter):  Promise<User[]>;
  create(input: CreateUser): Promise<User>;
}

const users = client.service<UserService>('users');

await users.findById('u_42');           // Promise<User>
await users.create({ email: '...' });   // Promise<User>
```

Проксі — це `Proxy`, який перетворює будь-яке звернення до властивості на
RPC-виклик `invoke(...)`, що повертає `Promise` до іменованого сервісу
(він не повертає `AsyncIterable` — для підписок із серверним надсиланням через
WebSocket використовуйте `WebSocketClient.runTask(CORE_TASK_SUBSCRIBE, ...)`,
`WebSocketPeer` або `useSubscription` із `@omnitron-dev/netron-react`). Жодної
кодогенерації не потрібно — достатньо вашого спільного файлу `.d.ts`.

Щоб не повторювати рядкові імена сервісів і дженерики на сервері та клієнті,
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
// desc.name, desc.version, desc.methods
```

Корисно для побудови універсальних UI, які інспектують сервіс під час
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

Кожен middleware має `priority` — менше значення виконується першим у межах свого
етапу.

### Вбудовані middleware {#built-in-middleware}

Усі вбудовані middleware є **фабричними функціями** (`create*`):

| Middleware | Етап | Призначення |
| ---------- | ---- | ----------- |
| `createAuthMiddleware` | pre | Додає `Authorization: Bearer ...` від провайдера токенів |
| `createLoggingMiddleware` | pre + post + error | Структуроване логування запитів/відповідей |
| `createTimingMiddleware` | pre + post | Метрики тривалості кожного виклику |
| `createErrorTransformMiddleware` | error | Нормалізує транспортні помилки до узгодженої форми |
| `createCsrfMiddleware` | pre | Додає заголовок CSRF double-submit (режим cookie) |

> **Немає** middleware для повторних спроб, кешу чи запобіжника.
> Повторні спроби — це параметр `HttpClient`; кешування та запобіжник
> містяться в [плинному HTTP-інтерфейсі](#fluent-http-interface--caching-retry-circuit-breaking).
> Дивіться [Middleware → Не є middleware](./middleware.md#not-middleware).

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
реєструйте її через `http.use(fn, config?, stage?)` (або `ws.use(...)`):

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

Дивіться [Middleware](./middleware.md) для повної структури контексту,
етапів і правил реєстрації.

## Плинний HTTP-інтерфейс — кешування, повторні спроби, запобіжник {#fluent-http-interface--caching-retry-circuit-breaking}

Для викликів через HTTP-транспорт ви можете задіяти **плинний інтерфейс**,
який додає покрокове кешування, повторні спроби, дедуплікацію, тайм-аут тощо —
без втручання в конвеєр middleware. Доступ до нього здійснюється
через `queryFluentInterface<T>(...)` HTTP-піра (лише HTTP-транспорт;
недоступно через WebSocket):

```typescript
import { HttpRemotePeer } from '@omnitron-dev/netron-browser';

// `peer` is the HttpRemotePeer for an HTTP connection.
const users = await peer.queryFluentInterface<UserService>('users@1.0.0');

// Chainable per-call configuration, then invoke the method directly on the proxy:
const user = await users
  .cache(60_000)              // cache for 60s (number → { maxAge })
  .retry({ attempts: 5 })     // fluent RetryOptions
  .timeout(3_000)
  .findById('u_42');
```

Кожен ланцюжковий метод (`.cache()`, `.retry()`, `.timeout()`,
`.priority()`, `.dedupe()`, `.transform()`, `.fallback()`, …)
повертає `ConfigurableProxy`; викликайте метод сервісу безпосередньо на
поверненому проксі для виконання (не додавайте `.api` після
ланцюжка викликів — `.api` існує лише на `FluentInterface` для
неналаштованих викликів; у строгому TypeScript звузьте тип налаштованого
проксі або використайте `QueryBuilder`). Конфігурація застосовується до одного
цього виклику.

> Примітиви плинного інтерфейсу (`FluentInterface`, `HttpCacheManager`,
> `RetryManager`, `QueryBuilder`, `CircuitBreakerOptions`,
> `CacheOptions`, `RetryOptions`) реекспортуються з кореня пакета
> та є спільними з `@omnitron-dev/netron-http-core`.

### Кешування {#caching}

Кешування забезпечується `HttpCacheManager` плинного інтерфейсу,
а не middleware. Налаштовуйте його для кожного виклику за допомогою `.cache(...)`:

```typescript
// CacheOptions:
//   { maxAge, staleWhileRevalidate?, tags?, cacheOnError?, key? }
const user = await users
  .cache({
    maxAge:               60_000,
    staleWhileRevalidate: 10_000,        // serve stale up to 10s while refreshing
    tags:                 ['user:u_42', 'tier:pro'],
  })
  .findById('u_42');

// Invalidate by cache-key pattern (string = exact/prefix, or a RegExp):
users.invalidate('user:u_42*');
users.clearCache();
```

Спільний `HttpCacheManager` можна приєднати до піра, щоб кожен
створений ним плинний інтерфейс використовував той самий кеш і статистику — а також
щоб ви могли інвалідувати кеш за **тегом** (масивна форма `invalidate()`
звіряє теги, а не ключі):

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **Примітка:** `NetronClientOptions.http` (`createClient`) не має вбудованих
> параметрів кешування (лише `{ redirect?, retry?, maxRetries? }`); тільки мультибекендний
> `HttpBackendOptions` зберігає інертні застарілі поля `caching`/`cacheTTL`/`batching`.
> Використовуйте плинний інтерфейс (`HttpCacheManager`) або кеш запитів `netron-react`
> (див. [Кешування](./caching.md)) для кешування відповідей.

`LRUCache` (із `@omnitron-dev/netron-browser/utils`) — це
утиліта обмеженого кешу загального призначення, а не middleware для кешування
запитів.

### Повторні спроби та запобіжник {#retry--circuit-breaking}

Плинний `.retry(...)` приймає `RetryOptions` (стандартний `shouldRetry`
вимагає `idempotent: true` для HTTP `429`, а також `408`, `5xx`, скидань і
тайм-аутів; лише збої до встановлення з’єднання, як-от `ECONNREFUSED`/`ENOTFOUND`, повторюються
без `idempotent: true`, і `TitanError.responseStatus` має пріоритет
над декодованими кодами). `RetryManager` дотримується серверних вікон `retryAfterMs` /
`details.retryAfter` (завершуючись негайною помилкою, якщо потрібне очікування перевищує
`maxDelay` або `2_147_483_647` мс), використовує ковзне часове вікно з
єдиним напіввідкритим зондом для запобіжника та ізолює винятки спостерігачів,
щоб помилки слухачів ніколи не відтворювали повторно вже зафіксований виклик:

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
  .findById('u_42');
```

Запобіжник налаштовується на `RetryManager` через
`CircuitBreakerOptions` і приєднується до піра:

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
цього запобіжник переходить у стан `half-open` і закривається після
`successThreshold` послідовних успішних зондів (за замовчуванням `3`). Класу
`CircuitOpenError` не існує — перевіряйте `e.code ===
ErrorCode.SERVICE_UNAVAILABLE`.

## Автентифікація {#authentication}

Справжній клас — це **`AuthenticationClient`** (із
`@omnitron-dev/netron-browser`) — класу `AuthManager` не існує.
Створіть його екземпляр, приєднайте до транспортного клієнта, а потім керуйте ним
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

- **Сховище токенів** — `LocalTokenStorage` / `SessionTokenStorage`
  / `MemoryTokenStorage` (за замовчуванням) / `NoopTokenStorage` (режим
  cookie).
- **Автооновлення та ізоляція сесій** — планує оновлення до закінчення терміну дії через
  `refreshConfig`; `refreshToken()` об’єднує виклики на один токен оновлення та перериває
  застарілі оновлення, коли сесія змінюється (`getSessionRevision()`).
- **Спостереження за областю дії** — `watchAuthScope(auth, onChange)` сповіщає власників кешу,
  коли змінюється ефективна ідентичність або права доступу, ігноруючи рутинні оновлення в межах тієї ж області дії.
- **Синхронізація між вкладками** — вхід / вихід в одній вкладці поширюється
  на всі відкриті вкладки (через подію `storage`).
- **Тайм-аут неактивності** — автоматичний виклик `clearAuth()` після N мс без
  активності (`inactivityConfig`).
- **Події** — `auth.on('authenticated' | 'token-refreshed' |
  'unauthenticated' | 'error' | 'inactivity', cb)`.

Зчитуйте поточний токен через `auth.getToken()` (синхронно,
`string | undefined`) і перевіряйте статус через
`auth.isAuthenticated()`. Повний довідник — бекенди сховищ,
транспорти токенів, режим cookie — дивіться в
[Автентифікація](./auth.md).

## Мультибекенд-клієнт {#multi-backend-client}

Коли застосунок взаємодіє з кількома серверами Netron — наприклад, один для
ідентифікації, один для медіа, один для аналітики — обгорніть кожен у
`BackendClient` і об’єднайте їх у пул:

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

Рядковий шаблон зіставляється за префіксом, а не як glob; для будь-чого складнішого
використовуйте `RegExp`. Виклик, який не відповідає жодному правилу, спрямовується до
`defaultBackend`, а не викидає помилку. `MultiBackendClient` і `BackendPool`
також надають `getQueryScopeRevision()` та `onQueryScopeChange(listener)` — вони
автоматично відстежують налаштовані екземпляри `AuthenticationClient` через
`watchAuthScope` та збільшують ревізію при оновленні або видаленні
бекендів. Щоб призупинити нові виклики до одного іменованого бекенда, дозволивши активним викликам
завершитися (ніколи не перенаправляючи на інший бекенд), установіть `draining: true` у його конфігурації
або викличте `client.setBackendDraining(name, true)` і перевіряйте
`client.getBackendStatus(name)` (`BackendAdmission`: `{ draining, inFlight }`):
нові виклики (включно з утримуваними проксі сервісів) негайно відхиляються зі статусом `503`
`SERVICE_UNAVAILABLE` (`details: { draining: true }`) і зупиняють повторні спроби HTTP-автентифікації/мережі.

### Перевірки стану {#health-checks}

`enableHealthChecks` (вимкнено за замовчуванням) і `healthCheckInterval`
(30 с) змушують пул опитувати свої бекенди. Ніщо не перенаправляє запити
від непрацездатного бекенда — немає карти відмовостійкості (failover map) і немає
політики `onUnhealthy`; виклик до недоступного бекенда завершується помилкою, як і
будь-який інший виклик.

→ [Мультибекенд](./multi-backend.md) щодо маршрутизації, побекендної
автентифікації та React-провайдера.

## Помилки {#errors}

Формат помилок залежить від транспортного рівня, який ви використовуєте:

- **Типовий `HttpClient`** (`createClient({ transport: 'http' })`, `NetronReactClient({ transport: 'http' })` та HTTP `MultiBackendClient`) викидає звичайний `Error`, типізований як інтерфейс `HttpRefusalError` (`{ status?, code?, details?, retryAfterMs? }`, експортується лише як тип — не як клас часу виконання) у разі відмов сервера, і звичайний `Error` з `code: 'TIMEOUT'` або `code: 'NETWORK_ERROR'` у разі тайм-аутів клієнта та мережевих збоїв. У HTTP RPC `code` є або рядковим HTTP-статусом (`'404'`, `'401'`), або бізнес-кодом `details.errorCode`.
- **Бінарний `WebSocketClient`** і низькорівневі fluent-класи **`HttpRemotePeer` / `HttpConnection`** відтворюють екземпляри `TitanError` (з числовим `ErrorCode`) та викидають `NetworkError` / `TimeoutError`.

Використовуйте `errorStatus(e)` з `@omnitron-dev/netron-browser/middleware` (або перевіряйте `(e as HttpRefusalError).status` поряд з `e instanceof TitanError`), щоб код працював як для HTTP-, так і для WebSocket-транспорту:

```typescript
import { ErrorCode } from '@omnitron-dev/netron-browser/errors';
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

try {
  await users.findById('missing');
} catch (e) {
  switch (errorStatus(e)) {
    case ErrorCode.NOT_FOUND:         return null;
    case ErrorCode.UNAUTHORIZED:      return triggerReauth();
    case ErrorCode.TOO_MANY_REQUESTS: return scheduleRetry(e);
    default:                          throw e;
  }
}
```

→ Повний довідник кодів див. у розділах [Обробка помилок](./errors.md) та [Titan / Каталог помилок](../../titan/modules/errors-catalog.mdx).

## Підшляхи {#subpaths}

| Підшлях | Вміст |
| ------- | ----- |
| `@omnitron-dev/netron-browser` | Усе, зокрема `AuthenticationClient`, сховище токенів + допоміжні утиліти транспорту, `ConnectionManager` (`ConnectionManagerState`, `ManagedConnectionState`, `DEFAULT_CONNECTION_MANAGER_CONFIG` для керування життєвим циклом і перепідключенням пулу WebSocket), `LeaderStatus` і `calculateBackoff` |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `HttpRefusalError`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | Лише `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | Лише `WebSocketClient` |
| `@omnitron-dev/netron-browser/client/backend` | Лише `BackendClient` (динамічно завантажує лише налаштований транспорт під час першого виклику `connect()`/`invoke()`) |
| `@omnitron-dev/netron-browser/client/multi-backend` | `MultiBackendClient`, `createMultiBackendClient`, `MultiBackendClientEvent` (завантажує лише потрібні транспорти за вимогою) |
| `@omnitron-dev/netron-browser/middleware` | Усі вбудовані middleware |
| `@omnitron-dev/netron-browser/packet` | Допоміжні утиліти дротового формату (рідко використовуються напряму) |
| `@omnitron-dev/netron-browser/errors` | Дзеркало ієрархії `TitanError` |
| `@omnitron-dev/netron-browser/utils` | Парсинг URL, нормалізація заголовків, `LRUCache`, `calculateBackoff(attempt, baseDelay?, maxDelay?)` |
| `@omnitron-dev/netron-browser/types` | Усі публічні типи (включно з `BackendAdmission`) |

Підшляхів `/core`, `/core-tasks`, `/transport` чи `/routing` немає — ці рядки описували структуру, якої пакет не має, і імпорт за будь-яким із них не розв'яжеться. Усе, що вони називали, міститься в корені або в `/client`. `AuthenticationClient` так само розташований у корені, а не під підшляхом `/auth`.

## Характеристики продуктивності {#performance-characteristics}

| Операція | Витрати |
| -------- | ------- |
| HTTP RPC через LAN | 0.5–2 мс |
| WebSocket RPC після підключення | 0.1–0.5 мс |
| Холодне перепідключення WS | 100 мс – 1 с (залежить від backoff) |
| Кешований виклик (влучання в LRU) | ~0.01 мс (без мережі) |
| Накладні витрати middleware на виклик | ~0.05 мс на кожен зареєстрований middleware |
| Доступ через проксі | ~0.01 мс на читання властивості |

Бандл: ~20–30 КБ у gzip для кореневого імпорту. Імпорти підшляхів дозволяють включати лише той транспорт, який ви використовуєте (лише HTTP: ~12 КБ).

## Приклади {#examples}

`packages/netron-browser/examples/readable-stream-example.ts` демонструє споживання бінарного WebSocket `ReadableStream`; рецепти для HTTP, автентифікації та маршрутизації див. у розділах [Транспорти](./transports.md), [Автентифікація](./auth.md), [Кілька бекендів](./multi-backend.md) та [Middleware](./middleware.md).

## Найкращі практики {#best-practices}

- **Використовуйте проксі сервісів, а не сирий `invoke`.** Типи проходять наскрізно, а рефакторинг залишається безпечним.
- **Один клієнт на бекенд.** Не створюйте його заново на кожному рендері — ставтеся до клієнта як до довгоживучого синглтона.
- **Підключайте `AuthenticationClient` один раз.** Міжвкладкова синхронізація потребує єдиного екземпляра для спільного використання стану через подію `storage`.
- **Кешуйте ідемпотентні читання, а не записи.** Мутації мають інвалідувати за тегом, а не кешувати.
- **Автоматичний вимикач (circuit breaker) перед повторними спробами.** `RetryManager`, налаштований із `circuitBreaker`, перевіряє вимикач перед кожною спробою, тому спрацьований вимикач не дає циклу повторів перевантажувати неробочий бекенд.
- **Задавайте `timeout` явно.** У `HttpClient` усталене значення `timeout` дорівнює `30_000` мс; у разі перевищення часу очікування або транспортної відмови він відхиляє запит зі звичайним `Error` (`code: 'TIMEOUT'`) або `HttpRefusalError` (`WebSocketClient` та `HttpRemotePeer` відтворюють `TitanError` / `TimeoutError`). Налаштовуйте тайм-аути для кожного ендпойнта для передбачуваного клієнтського UX.
- **Обмежуйте перепідключення.** `maxReconnectAttempts` запобігає нескінченним спробам вкладок підключитися після остаточного збою.

## Антипатерни {#anti-patterns}

- **Зберігання токенів одночасно в cookies і localStorage.** Оберіть один варіант. Міжсайтові контексти краще працюють з HttpOnly cookies; односайтові застосунки — з localStorage + `AuthenticationClient`.
- **Новий клієнт на кожен виклик.** Нівелює кешування, ламає перепідключення WS і марнує з'єднання.
- **Узагальнене перехоплення `Error`.** Втрата типізованих кодів або HTTP-статусів приховує збої, на які можна реагувати; перевіряйте `instanceof TitanError` (і `errorStatus(e)` / `HttpRefusalError` під час прямих викликів `HttpClient`).
- **Поєднання опції `retry` у `HttpClient` з fluent-методом `.retry(...)`.** Подвійні повтори підсилюють навантаження під час збою; оберіть один рівень.
- **`maxReconnectAttempts: Infinity`.** Справді непрацюючий сервер матиме відкриті з'єднання з кожної вкладки назавжди.

## Див. також {#see-also}

- [netron-react](./react.md) — React-хуки, побудовані на цьому клієнті
- [Titan / Netron](../../titan/netron.md) — серверна сторона
- [Titan / Каталог помилок](../../titan/modules/errors-catalog.mdx) — типізовані помилки
- [Prism](../prism/index.md) — UI-компоненти, що поєднуються з цим клієнтом
