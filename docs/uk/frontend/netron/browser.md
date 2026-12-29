---
sidebar_position: 3
id: "uk/frontend/netron/browser"
slug: "/uk/docs/frontend/netron/browser"
title: "Клієнт netron-browser"
description: "Оптимізований для браузера RPC-клієнт Netron — HTTP / WebSocket / мультибекенд."
locale: "uk"
canonicalId: "frontend/netron/browser"
canonicalSha256: "dd62e7df2871113a"
---

# Клієнт netron-browser {#netron-browser}

`@omnitron-dev/netron-browser` — це **незалежний від фреймворку
браузерний RPC-клієнт** для сервісів Titan. Подвійний транспорт
(HTTP + WebSocket), типізовані проксі сервісів, конвеєр
проміжного ПЗ (автентифікація / логування / вимірювання часу / перетворення помилок / CSRF),
опційний плинний HTTP-інтерфейс для кешування / повторних спроб / запобіжника,
клієнт `AuthenticationClient` із синхронізацією між вкладками та
мультибекендний пул для взаємодії з кількома серверами Netron.

> **Працює з будь-яким фронтендом.** Vanilla JS, Vue, Svelte, Solid,
> Angular, Lit, React, Web Workers, рендерери Electron —
> скрізь, де можна виконати `import` ES-модуля. Не прив’язаний до React.
> Інформацію про специфічні для React хуки / провайдери / інтеграцію з кешем дивіться в
> [netron-react](./react.md) — **опційному** шарі поверх
> цього пакета.
>
> **Серверна частина** розміщена всередині Titan у
> `@omnitron-dev/titan/netron` (з усіма чотирма транспортами). Використовуйте
> цей клієнт у парі з цим сервером.

Перевірено відповідно до `packages/netron-browser/src/`.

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
> конвеєра викликів — вони реалізовані в опційному [плинному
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

Прямий HTTP-клієнт повторює мережевий збій лише тоді, коли на клієнті ввімкнено
повторні спроби і цей виклик оголошує `idempotent: true`. Скасування та завершення
дедлайну припиняють виклик. Коли сервер відповідає статусом HTTP `429` або `503`,
`HttpClient` розбирає числові заголовки `Retry-After` або дати у форматі RFC-UTC і додає
`retryAfterMs?: number` до викинутої помилки `RefusalError`. І `HttpClient`, і
`WebSocketClient` фіксують поточну ревізію сесії `AuthenticationClient`
перед `PRE_REQUEST` і переривають виклик із `DOMException('Session changed', 'AbortError')`,
якщо сесія змінюється до передачі запиту. Повторне підключення WebSocket відкриває нове
з’єднання; виклики, що досі очікують на закритому сокеті, відхиляються.

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

Дивіться [Транспорти](./transports.md), щоб дізнатися про формат передачі, рукостискання, події
перепідключення та політики повторних спроб. Щодо кешування окремих читань і дедуплікації дивіться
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
RPC-виклик до вказаного сервісу. Генерація коду не потрібна —
достатньо вашого спільного файлу `.d.ts`.

Щоб не дублювати рядкові назви сервісів і узагальнені типи між сервером та клієнтом,
передайте спільний `ServiceDescriptor.of<T>(name, version?)` з
`@omnitron-dev/netron-protocol` безпосередньо у `client.service(desc)` або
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

Корисно для побудови універсальних інтерфейсів користувача, які інспектують сервіс під час
виконання.

## Конвеєр проміжного ПЗ {#middleware-pipeline}

Проміжне ПЗ виконується навколо кожного виклику. Три етапи:

```mermaid
flowchart LR
  In[Invoke] --> Pre[pre-request stage]
  Pre --> Send[send to transport]
  Send --> Post[post-response stage]
  Post --> Out[Return value]
  Send -. throws .-> Err[error stage]
  Err --> Out
```

Кожне проміжне ПЗ має параметр `priority` — менше значення виконується першим у межах свого
етапу.

### Вбудоване проміжне ПЗ {#built-in-middleware}

Усе вбудоване проміжне ПЗ є **фабричними функціями** (`create*`):

| Проміжне ПЗ | Етап | Призначення |
| ---------- | ----- | ------- |
| `createAuthMiddleware` | pre | Додає `Authorization: Bearer ...` від провайдера токенів |
| `createLoggingMiddleware` | pre + post + error | Структуроване логування запитів і відповідей |
| `createTimingMiddleware` | pre + post | Метрики тривалості для кожного виклику |
| `createErrorTransformMiddleware` | error | Нормалізує транспортні помилки до узгодженої форми |
| `createCsrfMiddleware` | pre | Додає заголовок подвійної подачі CSRF (режим cookie) |

> Проміжного ПЗ для повторних спроб, кешування або запобіжника **не існує**.
> Повторні спроби — це параметр `HttpClient`; кешування та запобіжник
> реалізовані в [плинному HTTP-інтерфейсі](#fluent-http-interface--caching-retry-circuit-breaking).
> Дивіться [Проміжне ПЗ → Що не є проміжним ПЗ](./middleware.md#not-middleware).

> `createClient(...)` повертає `NetronClient`, який **не** надає метод `.use()`.
> Реєструйте проміжне ПЗ безпосередньо на `HttpClient` або `WebSocketClient`.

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

### Користувацьке проміжне ПЗ {#custom-middleware}

Проміжне ПЗ — це звичайна функція `(ctx, next) => Promise<void>`;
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

Дивіться [Проміжне ПЗ](./middleware.md) для повної структури контексту,
етапів і правил реєстрації.

## Плинний HTTP-інтерфейс — кешування, повторні спроби, запобіжник {#fluent-http-interface--caching-retry-circuit-breaking}

Для викликів через HTTP-транспорт ви можете підключити **плинний інтерфейс**,
який додає кешування, повторні спроби, дедуплікацію, тайм-аут та інші можливості для окремого виклику —
без втручання в конвеєр проміжного ПЗ. Доступ до нього здійснюється
через `queryFluentInterface<T>(...)` HTTP-піра (лише для HTTP-транспорту;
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
повертає налаштовуваний проксі; зверніться до методу через `.api`
(або викличте його безпосередньо на проксі) для виконання. Конфігурація
застосовується до цього конкретного виклику.

> Плинні примітиви (`FluentInterface`, `HttpCacheManager`,
> `RetryManager`, `QueryBuilder`, `CircuitBreakerOptions`,
> `CacheOptions`, `RetryOptions`) реекспортуються з кореня пакета
> та є спільними з `@omnitron-dev/netron-http-core`.

### Кешування {#caching}

Кешування забезпечується `HttpCacheManager` плинного інтерфейсу,
а не проміжним ПЗ. Налаштовуйте його для кожного виклику за допомогою `.cache(...)`:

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

Спільний екземпляр `HttpCacheManager` можна прикріпити до піра, щоб кожен
створений ним плинний інтерфейс використовував той самий кеш і статистику — а також щоб
ви могли інвалідувати записи за **тегом** (масивна форма `invalidate()`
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
> дивіться [Кешування](./caching.md)) для кешування відповідей.

`LRUCache` (з `@omnitron-dev/netron-browser/utils`) — це
універсальна утиліта обмеженого кешу, а не проміжне ПЗ кешування
запитів.

### Повторні спроби та запобіжник {#retry--circuit-breaking}

Плинний `.retry(...)` приймає `RetryOptions` (стандартна функція `shouldRetry`
вимагає `idempotent: true` для HTTP `429`, а також для `408`, `5xx`, скидань з’єднання та
тайм-аутів; без `idempotent: true` повторюються лише збої до встановлення з’єднання, як-от `ECONNREFUSED`/`ENOTFOUND`, і `TitanError.responseStatus` має пріоритет
над декодованими кодами). `RetryManager` дотримується серверних вікон `retryAfterMs` /
`details.retryAfter` (негайно завершуючи виклик із помилкою, якщо потрібне очікування перевищує
`maxDelay` або `2_147_483_647` мс), використовує ковзне вікно часових міток з однією
напіввідкритою перевіркою для запобіжника та ізолює винятки спостерігачів,
щоб помилки слухачів ніколи не повторювали вже зафіксований виклик:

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
`CircuitBreakerOptions` і прикріплюється до піра:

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

Коли запобіжник відкритий, виклики миттєво завершуються з помилкою `TitanError`
(`code: ErrorCode.SERVICE_UNAVAILABLE`, повідомлення
`"Circuit breaker is open"`), доки не мине час охолодження; після
охолодження запускається одна пробна перевірка, і успіх закриває запобіжник. Окремого
класу `CircuitOpenError` немає — перевіряйте `e.code ===
ErrorCode.SERVICE_UNAVAILABLE`.

## Автентифікація {#authentication}

Справжній клас — **`AuthenticationClient`** (з
`@omnitron-dev/netron-browser`) — класу `AuthManager` не існує.
Створіть екземпляр, прикріпіть його до транспортного клієнта, а потім керуйте ним
через `setAuth()` / `clearAuth()` / `logout()`:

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
  `refreshConfig`; `refreshToken()` об’єднує виклики в межах одного токена оновлення та перериває
  застарілі оновлення, коли сесія змінюється (`getSessionRevision()`).
- **Спостереження за областю дії** — `watchAuthScope(auth, onChange)` сповіщає власників кешу,
  коли змінюється ефективна ідентичність або дозволи, ігноруючи рутинні оновлення
  в тій самій області дії.
- **Синхронізація між вкладками** — вхід / вихід в одній вкладці поширюється
  на всі відкриті вкладки (через подію `storage`).
- **Тайм-аут неактивності** — автоматично викликає `clearAuth()` через N мс без
  активності (`inactivityConfig`).
- **Події** — `auth.on('authenticated' | 'token-refreshed' |
  'unauthenticated' | 'error' | 'inactivity', cb)`.

Зчитуйте поточний токен за допомогою `auth.getToken()` (синхронний метод,
`string | undefined`) і перевіряйте статус через
`auth.isAuthenticated()`. Повний довідник — сховища токенів,
транспорти токенів, режим cookie — дивіться в
[Автентифікація](./auth.md).

## Мультибекендний клієнт {#multi-backend-client}

Коли застосунок взаємодіє з кількома серверами Netron — наприклад, одним для
ідентифікації, іншим для медіа, третім для аналітики — обгорніть кожен у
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

Рядковий шаблон зіставляється за префіксом, а не як glob; для складніших випадків використовуйте
`RegExp`. Виклик, що не підпадає під жодне правило, спрямовується до
`defaultBackend`, а не викидає виняток. `MultiBackendClient` і `BackendPool`
також надають `getQueryScopeRevision()` та `onQueryScopeChange(listener)` — вони
автоматично відстежують налаштовані екземпляри `AuthenticationClient` через
`watchAuthScope` і збільшують ревізію під час оновлення або видалення
бекендів.

### Перевірки справності {#health-checks}

`enableHealthChecks` (вимкнено за замовчуванням) і `healthCheckInterval`
(30с) змушують пул опитувати свої бекенди. Ніщо не перенаправляє трафік
від несправного бекенду — немає ні карти відмовостійкості, ні
політики `onUnhealthy`; виклик до недоступного бекенду завершується помилкою, як і
будь-який інший виклик.

→ Дивіться [Мультибекенд](./multi-backend.md) щодо маршрутизації, автентифікації для кожного
бекенду та провайдера React.

## Помилки {#errors}

Серверні підкласи `TitanError` приходять на клієнт як той самий клас —
формат передачі зберігає ім’я конструктора та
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

→ Повний довідник кодів дивіться в [Titan / Каталог помилок](../../titan/modules/errors-catalog.mdx).

## Підшляхи {#subpaths}

| Підшлях | Вміст |
| ------- | -------- |
| `@omnitron-dev/netron-browser` | Усе, включно з `AuthenticationClient` та допоміжними засобами зберігання й транспорту токенів |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | Лише `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | Лише `WebSocketClient` |
| `@omnitron-dev/netron-browser/client/backend` | Лише `BackendClient` (динамічно завантажує лише налаштований транспорт під час першого `connect()`/`invoke()`) |
| `@omnitron-dev/netron-browser/client/multi-backend` | `MultiBackendClient`, `createMultiBackendClient`, `MultiBackendClientEvent` (динамічно завантажує лише потрібні транспорти на вимогу) |
| `@omnitron-dev/netron-browser/middleware` | Усе вбудоване проміжне ПЗ |
| `@omnitron-dev/netron-browser/packet` | Допоміжні функції формату передачі (рідко використовуються безпосередньо) |
| `@omnitron-dev/netron-browser/errors` | Дзеркало ієрархії `TitanError` |
| `@omnitron-dev/netron-browser/utils` | Розбір URL, нормалізація заголовків, `LRUCache` |
| `@omnitron-dev/netron-browser/types` | Усі публічні типи |

Підшляхів `/core`, `/core-tasks`, `/transport` або `/routing` не існує — ці
рядки описували структуру, якої пакет не має, тож імпорт за будь-яким
із них не вдасться розв’язати. Усе, що в них зазначалося, міститься в корені або в `/client`.
Так само `AuthenticationClient` розміщений у корені, а не за підшляхом `/auth`.

## Характеристики продуктивності {#performance-characteristics}

| Операція | Витрати |
| --------- | ---- |
| HTTP RPC у локальній мережі (LAN) | 0,5–2 мс |
| WebSocket RPC після підключення | 0,1–0,5 мс |
| Повторне підключення WS з холодного стану | 100 мс – 1 с (залежить від затримки перед повтором) |
| Кешований виклик (влучання в LRU) | ~0,01 мс (без мережевого запиту) |
| Накладні витрати middleware на виклик | ~0,05 мс на кожен зареєстрований middleware |
| Доступ через проксі | ~0,01 мс на кожне читання властивості |

Розмір бандлу: ~20–30 кБ у стисненому вигляді (gzip) для кореневого імпорту. Імпорти підшляхів дозволяють постачати лише той транспорт, який ви використовуєте (лише HTTP: ~12 кБ).

## Приклади {#examples}

Пакет містить приклади для запуску в каталозі
`packages/netron-browser/examples/`, які охоплюють:

- Базове використання HTTP
- Підписки через WebSocket
- Процес автентифікації
- Маршрутизацію між кількома бекендами
- Користувацькі middleware

## Найкращі практики {#best-practices}

- **Використовуйте сервісні проксі, а не низькорівневий `invoke`.** Типи передаються наскрізно; рефакторинг залишається безпечним.
- **Один клієнт на бекенд.** Не створюйте його заново на кожному рендері — ставтеся до клієнта як до довгоживучого синглтона.
- **Налаштуйте `AuthenticationClient` один раз.** Синхронізація між вкладками вимагає єдиного екземпляра для обміну станом через подію `storage`.
- **Кешуйте ідемпотентні операції читання, а не запису.** Мутації повинні інвалідувати кеш за тегом, а не кешуватися.
- **Запобіжник (circuit breaker) перед повторними спробами.** `RetryManager`, налаштований із `circuitBreaker`, перевіряє стан запобіжника перед кожною спробою, тому спрацьований запобіжник запобігає перевантаженню непрацездатного бекенда циклом повторних спроб.
- **Вказуйте `timeout` явно.** Налаштування `fetch` у браузері за замовчуванням фактично не мають тайм-ауту; відображайте перевищення часу очікування як `TimeoutError` для чистого UX на клієнті.
- **Обмежене повторне підключення.** `maxReconnectAttempts` запобігає нескінченним спробам підключення з вкладок після остаточного збою.

## Антипатерни {#anti-patterns}

- **Зберігання токенів одночасно в cookies і в localStorage.** Оберіть щось одне. Для міжсайтових контекстів краще підходять HttpOnly cookies; для застосунків у межах одного сайту — localStorage + `AuthenticationClient`.
- **Створення нового клієнта на кожен виклик.** Зводить нанівець кешування, ламає повторне підключення WS і марнує з'єднання.
- **Загальне перехоплення `Error`.** Ви втрачаєте типізований `code`; завжди перевіряйте `instanceof TitanError`.
- **Поєднання опції `retry` у `HttpClient` із ланцюжковим `.retry(...)`.** Подвійні повторні спроби підсилюють навантаження при збоях; оберіть один рівень.
- **`maxReconnectAttempts: Infinity`.** Справді непрацюючий сервер матиме відкриті з'єднання з кожної вкладки назавжди.

## Дивіться також {#see-also}

- [netron-react](./react.md) — React-хуки, побудовані на цьому клієнті
- [Titan / Netron](../../titan/netron.md) — серверна частина
- [Titan / Каталог помилок](../../titan/modules/errors-catalog.mdx) — типізовані помилки
- [Prism](../prism/index.md) — UI-компоненти, що поєднуються з цим клієнтом
