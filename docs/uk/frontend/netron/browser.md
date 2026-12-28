---
sidebar_position: 3
id: "uk/frontend/netron/browser"
slug: "/uk/docs/frontend/netron/browser"
title: "Клієнт netron-browser"
description: "Оптимізований для браузера RPC-клієнт Netron — HTTP / WebSocket / мультибекенд."
locale: "uk"
canonicalId: "frontend/netron/browser"
canonicalSha256: "160e9def2ac419a2"
---

# Клієнт netron-browser {#netron-browser}

`@omnitron-dev/netron-browser` — це **незалежний від фреймворку
браузерний RPC-клієнт** для сервісів Titan. Подвійний транспорт
(HTTP + WebSocket), типізовані проксі сервісів, конвеєр проміжного
ПЗ (автентифікація / логування / вимірювання часу / перетворення
помилок / CSRF), опційний гнучкий (fluent) HTTP-інтерфейс для
кешування, повторних спроб і запобіжника (circuit breaking),
`AuthenticationClient` із синхронізацією між вкладками та пул
мультибекендів для взаємодії з кількома серверами Netron.

> **Працює з будь-яким фронтендом.** Vanilla JS, Vue, Svelte, Solid,
> Angular, Lit, React, Web Workers, рендерери Electron —
> скрізь, де можна використати `import` для ES-модуля. Без прив'язки
> до React. Про React-специфічні хуки, провайдери та інтеграцію з кешем
> читайте в [netron-react](./react.md) — це **опційний** шар поверх
> цього пакета.
>
> **Серверна частина** міститься в Titan за адресою
> `@omnitron-dev/titan/netron` (з усіма чотирма транспортами).
> Використовуйте цей клієнт у парі з цим сервером.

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

> Кешування, розширені повторні спроби та запобіжник **не** входять до
> конвеєра викликів — вони містяться в опційному [гнучкому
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

`createClient` за замовчуванням обирає HTTP. Оберіть `'websocket'` для
бінарного слухача Netron. У будь-якому разі передайте абсолютний базовий URL.

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

Прямий HTTP-клієнт повторює мережевий збій лише тоді, коли на клієнті
увімкнено повторні спроби й конкретний виклик оголошує `idempotent: true`.
Скасування та закінчення граничного терміну завершують виклик. Коли сервер
відповідає статусом HTTP `429` або `503`, `HttpClient` розбирає числовий або
RFC-UTC-датований заголовок `Retry-After` і додає `retryAfterMs?: number` до
викинутої помилки `RefusalError`. Як `HttpClient`, так і `WebSocketClient`
фіксують поточну ревізію сесії `AuthenticationClient` перед `PRE_REQUEST` і
переривають запит із `DOMException('Session changed', 'AbortError')`, якщо
сесія змінюється до передавання. Повторне підключення WebSocket відкриває нове
з'єднання; виклики, що досі очікували відповіді на закритому сокеті,
відхиляються.

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

Дивіться [Транспорти](./transports.md) щодо формату передавання даних,
рукостискання, подій повторного підключення та політик повторних спроб. Для
кешування та дедуплікації окремих читань дивіться [гнучкий
HTTP-інтерфейс](#fluent-http-interface--caching-retry-circuit-breaking).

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

Проксі — це `Proxy`, який перетворює будь-яке звернення до властивості
на RPC-виклик до іменованого сервісу. Генерація коду не потрібна —
достатньо вашого спільного файлу `.d.ts`.

Щоб не повторювати рядкові назви сервісів і дженерики на сервері та
клієнті, передайте спільний `ServiceDescriptor.of<T>(name, version?)` із
`@omnitron-dev/netron-protocol` безпосередньо до `client.service(desc)` або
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

Корисно для побудови універсальних інтерфейсів користувача, що
інспектують сервіс під час виконання.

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

Кожен компонент проміжного ПЗ має `priority` — менше значення
виконується раніше в межах свого етапу.

### Вбудоване проміжне ПЗ {#built-in-middleware}

Усі вбудовані компоненти проміжного ПЗ є **фабричними функціями** (`create*`):

| Проміжне ПЗ | Етап | Призначення |
| ---------- | ----- | ------- |
| `createAuthMiddleware` | pre | Додає `Authorization: Bearer ...` від провайдера токенів |
| `createLoggingMiddleware` | pre + post + error | Структуроване логування запитів і відповідей |
| `createTimingMiddleware` | pre + post | Метрики тривалості кожного виклику |
| `createErrorTransformMiddleware` | error | Нормалізує транспортні помилки до узгодженої форми |
| `createCsrfMiddleware` | pre | Додає заголовок подвійного подання CSRF (режим cookie) |

> **Немає** проміжного ПЗ для повторних спроб, кешу чи запобіжника.
> Повторні спроби — це параметр `HttpClient`; кешування та запобіжник
> містяться в [гнучкому
> HTTP-інтерфейсі](#fluent-http-interface--caching-retry-circuit-breaking).
> Дивіться [Проміжне ПЗ → Що не є проміжним ПЗ](./middleware.md#not-middleware).

> `createClient(...)` повертає `NetronClient`, який **не** надає `.use()`.
> Реєструйте проміжне ПЗ безпосередньо в `HttpClient` або `WebSocketClient`.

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

### Власне проміжне ПЗ {#custom-middleware}

Проміжне ПЗ — це звичайна функція `(ctx, next) => Promise<void>`;
зареєструйте її за допомогою `http.use(fn, config?, stage?)` (або `ws.use(...)`):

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

Дивіться [Проміжне ПЗ](./middleware.md) щодо повної структури контексту,
етапів і правил реєстрації.

## Гнучкий HTTP-інтерфейс — кешування, повторні спроби, запобіжник {#fluent-http-interface--caching-retry-circuit-breaking}

Для викликів через HTTP-транспорт ви можете підключити **гнучкий
інтерфейс**, який додає кешування на рівні окремого виклику, повторні
спроби, дедуплікацію, тайм-аут тощо — не змінюючи конвеєр проміжного ПЗ.
Доступ до нього здійснюється через `queryFluentInterface<T>(...)`
HTTP-піра (лише HTTP-транспорт; недоступно через WebSocket):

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

Кожен ланцюжковий метод (`.cache()`, `.retry()`, `.timeout()`,
`.priority()`, `.dedupe()`, `.transform()`, `.fallback()`, …)
повертає налаштовуваний проксі; зверніться до методу через `.api`
(або викличте його безпосередньо на проксі) для виконання. Налаштування
застосовується до цього конкретного виклику.

> Гнучкі примітиви (`FluentInterface`, `HttpCacheManager`,
> `RetryManager`, `QueryBuilder`, `CircuitBreakerOptions`,
> `CacheOptions`, `RetryOptions`) повторно експортуються з кореня
> пакета та є спільними з `@omnitron-dev/netron-http-core`.

### Кешування {#caching}

Кешування забезпечується `HttpCacheManager` гнучкого інтерфейсу,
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

Спільний `HttpCacheManager` можна приєднати до піра, щоб кожен
створений ним гнучкий інтерфейс використовував той самий кеш і
статистику — і щоб ви могли інвалідувати кеш за **тегом** (масивна
форма `invalidate()` зіставляє теги, а не ключі):

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **Примітка:** Параметри `http.caching` / `http.cacheTTL` у
> `createClient` наразі неактивні — базовий `HttpClient` не
> кешує. Для кешування відповідей використовуйте гнучкий інтерфейс
> (або кеш запитів `netron-react` — дивіться [Кешування](./caching.md)).

`LRUCache` (з `@omnitron-dev/netron-browser/utils`) — це
універсальна утиліта обмеженого кешу, а не проміжне ПЗ
кешування запитів.

### Повторні спроби та запобіжник {#retry--circuit-breaking}

Гнучкий `.retry(...)` приймає `RetryOptions`:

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

Коли запобіжник розімкнений, виклики швидко завершуються з помилкою
`TitanError` (`code: ErrorCode.SERVICE_UNAVAILABLE`, повідомлення
`"Circuit breaker is open"`), доки не мине час очікування; після
цього виконується один пробний запит, і в разі успіху запобіжник
замикається. Окремого класу `CircuitOpenError` немає — перевіряйте
`e.code === ErrorCode.SERVICE_UNAVAILABLE`.

## Автентифікація {#authentication}

Справжній клас — **`AuthenticationClient`** (із
`@omnitron-dev/netron-browser`), класу `AuthManager` не існує.
Створіть екземпляр, приєднайте його до транспортного клієнта, а далі
керуйте ним за допомогою `setAuth()` / `clearAuth()` / `logout()`:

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
- **Автооновлення та ізоляція сесії** — планує оновлення до закінчення
  терміну дії через `refreshConfig`; `refreshToken()` об'єднує виклики
  на один токен оновлення та перериває застарілі оновлення при зміні
  сесії (`getSessionRevision()`).
- **Відстеження області дії** — `watchAuthScope(auth, onChange)` сповіщає
  власників кешу, коли змінюються ефективна ідентичність або дозволи,
  ігноруючи рутинні оновлення в межах тієї самої області.
- **Синхронізація між вкладками** — вхід / вихід в одній вкладці
  поширюється на всі відкриті вкладки (через подію `storage`).
- **Тайм-аут неактивності** — автоматичний виклик `clearAuth()` після N мс
  без активності (`inactivityConfig`).
- **Події** — `auth.on('authenticated' | 'token-refreshed' |
  'unauthenticated' | 'error' | 'inactivity', cb)`.

Зчитуйте поточний токен за допомогою `auth.getToken()` (синхронно,
`string | undefined`) і перевіряйте статус через
`auth.isAuthenticated()`. Повну довідку — бекенди сховища, транспорти
токенів, режим cookie — дивіться в [Автентифікація](./auth.md).

## Мультибекенд-клієнт {#multi-backend-client}

Коли застосунок взаємодіє з кількома серверами Netron — наприклад, один
для ідентифікації, один для медіа, один для аналітики — обгорніть кожен
у `BackendClient` та об'єднайте їх у пул:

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

Рядковий шаблон зіставляється за префіксом, а не як glob; для складніших
умов використовуйте `RegExp`. Виклик, який не підпадає під жодне правило,
спрямовується до `defaultBackend`, а не викидає помилку.
`MultiBackendClient` і `BackendPool` також надають
`getQueryScopeRevision()` та `onQueryScopeChange(listener)` — вони
автоматично відстежують налаштовані екземпляри `AuthenticationClient`
через `watchAuthScope` та збільшують ревізію при оновленні або
видаленні бекендів.

### Перевірки працездатності {#health-checks}

`enableHealthChecks` (вимкнено за замовчуванням) і `healthCheckInterval`
(30 с) змушують пул опитувати свої бекенди. Жодної перемаршрутизації від
непрацездатного бекенду немає — карти резервного перемикання чи політики
`onUnhealthy` не існує; виклик до недоступного бекенду завершується
помилкою, як і будь-який інший виклик.

→ [Мультибекенд](./multi-backend.md) щодо маршрутизації, автентифікації
для кожного бекенду та React-провайдера.

## Помилки {#errors}

Серверні підкласи `TitanError` надходять на клієнт як той самий клас —
формат передавання даних зберігає ім'я конструктора та `code`:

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

→ Дивіться [Titan / Каталог помилок](../../titan/modules/errors-catalog.mdx)
для повного довідника кодів.

## Підшляхи {#subpaths}

| Підшлях | Вміст |
| ------- | -------- |
| `@omnitron-dev/netron-browser` | Усе, включно з `AuthenticationClient`, сховищем токенів і допоміжними засобами транспорту |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | Лише `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | Лише `WebSocketClient` |
| `@omnitron-dev/netron-browser/middleware` | Усе вбудоване проміжне ПЗ |
| `@omnitron-dev/netron-browser/packet` | Допоміжні засоби формату передавання даних (рідко використовуються безпосередньо) |
| `@omnitron-dev/netron-browser/errors` | Дзеркало ієрархії `TitanError` |
| `@omnitron-dev/netron-browser/utils` | Розбір URL, нормалізація заголовків, `LRUCache` |
| `@omnitron-dev/netron-browser/types` | Усі публічні типи |

Підшляхів `/core`, `/core-tasks`, `/transport` або `/routing` не існує — ці
рядки описували структуру, якої пакет не має, і імпорт за будь-яким із них
не зможе бути розпізнаний. Те, що вони позначали, міститься в корені або в
`/client`. Так само `AuthenticationClient` міститься в корені, а не за
підшляхом `/auth`.

## Характеристики продуктивності {#performance-characteristics}

| Операція | Витрати |
| --------- | ---- |
| HTTP RPC у локальній мережі | 0.5–2 мс |
| WebSocket RPC після підключення | 0.1–0.5 мс |
| Повторне підключення WS із холодного стану | 100 мс – 1 с (залежить від затримки повторної спроби) |
| Кешований виклик (влучання в LRU) | ~0.01 мс (без мережевого запиту) |
| Накладні витрати проміжного ПЗ на виклик | ~0.05 мс на кожен зареєстрований компонент |
| Звернення до проксі | ~0.01 мс на кожне читання властивості |

Розмір бандла: ~20–30 кБ у gzip для кореневого імпорту. Імпорт підшляхів
дозволяє включати до збірки лише той транспорт, який ви використовуєте
(лише HTTP: ~12 кБ).

## Приклади {#examples}

Пакет містить готові до запуску приклади в
`packages/netron-browser/examples/`, що охоплюють:

- Базове використання HTTP
- Підписки WebSocket
- Потік автентифікації
- Маршрутизацію між кількома бекендами
- Власне проміжне ПЗ

## Найкращі практики {#best-practices}

- **Використовуйте проксі сервісів, а не сирий `invoke`.** Типи зберігаються наскрізь;
  рефакторинг залишається безпечним.
- **Один клієнт на один бекенд.** Не перестворюйте його під час кожного рендеру —
  ставтеся до клієнта як до довгоживучого синглтона.
- **Підключайте `AuthenticationClient` один раз.** Синхронізація між вкладками потребує
  єдиного екземпляра для спільного використання стану через подію `storage`.
- **Кешуйте ідемпотентні читання, а не записи.** Мутації мають
  інвалідувати кеш за тегом, а не кешуватися.
- **Запобіжник перед повторною спробою.** `RetryManager`, налаштований
  із `circuitBreaker`, перевіряє запобіжник перед кожною спробою,
  тому спрацьований запобіжник не дає циклу повторних спроб перевантажувати
  непрацюючий бекенд.
- **Задавайте `timeout`** явно. Налаштування браузерного fetch за замовчуванням
  фактично не мають тайм-ауту; обробляйте їх як `TimeoutError` для охайного
  клієнтського UX.
- **Обмежене перепідключення.** `maxReconnectAttempts` запобігає нескінченним
  спробам вкладок підключитися після постійного збою.

## Антипатерни {#anti-patterns}

- **Зберігання токенів у cookies + localStorage.** Оберіть один варіант. Міжсайтові
  контексти краще працюють із HttpOnly cookies; односайтові
  застосунки краще працюють із localStorage + `AuthenticationClient`.
- **Новий клієнт на кожен виклик.** Зводить нанівець кешування, ламає перепідключення WS,
  марнує з'єднання.
- **Загальне перехоплення `Error`.** Втрачається типізований `code`;
  завжди перевіряйте `instanceof TitanError`.
- **Поєднання опції `retry` у `HttpClient` із ланцюжковим
  `.retry(...)`.** Подвійні повторні спроби посилюють навантаження під час збоїв; оберіть один
  рівень.
- **`maxReconnectAttempts: Infinity`.** Насправді непрацюючий сервер
  матиме відкриті з'єднання з кожної вкладки назавжди.

## Див. також {#see-also}

- [netron-react](./react.md) — React-хуки, побудовані на основі цього клієнта
- [Titan / Netron](../../titan/netron.md) — серверна сторона
- [Titan / Каталог помилок](../../titan/modules/errors-catalog.mdx) — типізовані помилки
- [Prism](../prism/index.md) — UI-компоненти, що працюють у парі з цим клієнтом
