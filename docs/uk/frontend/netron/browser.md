---
sidebar_position: 3
id: "uk/frontend/netron/browser"
slug: "/uk/docs/frontend/netron/browser"
title: "Клієнт netron-browser"
description: "Оптимізований для браузера RPC-клієнт Netron — HTTP / WebSocket / мультибекенд."
locale: "uk"
canonicalId: "frontend/netron/browser"
canonicalSha256: "467472481e7dc56a"
---

# Клієнт netron-browser {#netron-browser}

`@omnitron-dev/netron-browser` — це **незалежний від фреймворку
браузерний RPC-клієнт** для сервісів Titan. Подвійний транспорт
(HTTP + WebSocket), типізовані проксі сервісів, конвеєр middleware
(автентифікація / логування / вимірювання часу / перетворення помилок / CSRF),
опційний плинний (fluent) HTTP-інтерфейс для кешування, повторних спроб і
запобіжника (circuit breaking), клієнт `AuthenticationClient` із синхронізацією
між вкладками, а також мультибекендний пул для взаємодії з кількома серверами Netron.

> **Працює з будь-яким фронтендом.** Vanilla JS, Vue, Svelte, Solid,
> Angular, Lit, React, Web Workers, рендерери Electron —
> усюди, де можна зробити `import` ES-модуля. Без прив'язки до React.
> Щодо React-специфічних хуків, провайдерів та інтеграції кешу дивіться
> [netron-react](./react.md) — **опційний** шар поверх
> цього пакета.
>
> **Серверна частина** розташована в Titan за шляхом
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

> Кешування, розширені повторні спроби та запобіжник (circuit breaking) **не** входять до
> конвеєра викликів — вони містяться в опційному [плинному HTTP-інтерфейсі](#fluent-http-interface--caching-retry-circuit-breaking),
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

`createClient` за замовчуванням обирає HTTP. Оберіть `'websocket'` для бінарного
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

Прямий HTTP-клієнт повторює мережевий збій лише тоді, коли в клієнті ввімкнено
повторні спроби й конкретний виклик оголошує `idempotent: true`. Скасування та
завершення дедлайну припиняють виклик. Повторне підключення WebSocket відкриває нове з'єднання;
виклики, що залишаються в очікуванні на закритому сокеті, відхиляються.

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

Дивіться [Транспорти](./transports.md) щодо формату передавання, рукостискання (handshake), подій
повторного підключення та політик повторних спроб. Для кешування окремих читань і дедуплікації дивіться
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

Проксі — це об'єкт `Proxy`, який перетворює будь-який доступ до властивості на
RPC-виклик до іменованого сервісу. Генерація коду не потрібна —
достатньо вашого спільного файлу `.d.ts`.

Щоб не повторювати рядкові назви сервісів і дженерики на сервері та клієнті,
передайте спільний `ServiceDescriptor.of<T>(name, version?)` із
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

Корисно для побудови універсальних інтерфейсів користувача, що інспектують сервіс під час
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

Кожне middleware має параметр `priority` — менше значення виконується першим у межах свого
етапу.

### Вбудовані middleware {#built-in-middleware}

Усі вбудовані middleware — це **фабричні функції** (`create*`):

| Middleware | Етап | Призначення |
| ---------- | ----- | ------- |
| `createAuthMiddleware` | pre | Додає `Authorization: Bearer ...` від провайдера токенів |
| `createLoggingMiddleware` | pre + post + error | Структуроване логування запитів і відповідей |
| `createTimingMiddleware` | pre + post | Метрики тривалості для кожного виклику |
| `createErrorTransformMiddleware` | error | Нормалізує транспортні помилки до узгодженої структури |
| `createCsrfMiddleware` | pre | Додає CSRF-заголовок подвійного надсилання (режим cookie) |

> **Не** існує middleware для повторних спроб, кешу чи запобіжника (circuit-breaker).
> Повторні спроби — це параметр `HttpClient`; кешування та запобіжник
> розташовані в [плинному HTTP-інтерфейсі](#fluent-http-interface--caching-retry-circuit-breaking).
> Дивіться [Middleware → Не є middleware](./middleware.md#not-middleware).

> `createClient(...)` повертає `NetronClient`, який **не** надає метод `.use()`.
> Реєструйте middleware безпосередньо в `HttpClient` або `WebSocketClient`.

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

Дивіться [Middleware](./middleware.md), щоб дізнатися про повну структуру контексту,
етапи та правила реєстрації.

## Плинний HTTP-інтерфейс — кешування, повторні спроби, запобіжник {#fluent-http-interface--caching-retry-circuit-breaking}

Для викликів через HTTP-транспорт ви можете залучити **плинний (fluent) інтерфейс**,
який додає кешування на рівні окремого виклику, повторні спроби, дедуплікацію, тайм-аути тощо —
без втручання в конвеєр middleware. Доступ до нього здійснюється
через метод HTTP-вузла `queryFluentInterface<T>(...)` (лише для HTTP-транспорту;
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
> та використовуються спільно з `@omnitron-dev/netron-http-core`.

### Кешування {#caching}

Кешування забезпечується класом `HttpCacheManager` плинного інтерфейсу,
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
  .api.findById('u_42');

// Invalidate by cache-key pattern (string = exact/prefix, or a RegExp):
users.invalidate('user:u_42*');
users.clearCache();
```

До вузла (peer) можна підключити спільний `HttpCacheManager`, щоб кожен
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
> кешування. Використовуйте плинний інтерфейс (або кеш запитів `netron-react` —
> дивіться [Кешування](./caching.md)) для кешування відповідей.

`LRUCache` (з `@omnitron-dev/netron-browser/utils`) — це
універсальна утиліта обмеженого кешу, а не middleware для кешування
запитів.

### Повторні спроби та запобіжник (circuit breaking) {#retry--circuit-breaking}

Плинний метод `.retry(...)` приймає об'єкт `RetryOptions`:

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

Запобіжник налаштовується на екземплярі `RetryManager` через
`CircuitBreakerOptions` і підключається до вузла:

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

Коли запобіжник розімкнений (open), виклики негайно завершуються помилкою `TitanError`
(`code: ErrorCode.SERVICE_UNAVAILABLE`, повідомлення
`"Circuit breaker is open"`), доки не мине період очікування (cooldown); після
завершення очікування виконується один пробний запит, і в разі успіху запобіжник замикається. Класу
`CircuitOpenError` не існує — перевіряйте `e.code ===
ErrorCode.SERVICE_UNAVAILABLE`.

## Автентифікація {#authentication}

Справжній клас — **`AuthenticationClient`** (із
`@omnitron-dev/netron-browser`); класу `AuthManager` не існує.
Створіть його екземпляр, підключіть до транспортного клієнта, а потім керуйте ним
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

- **Сховище токенів** — `LocalTokenStorage` / `SessionTokenStorage`
  / `MemoryTokenStorage` (за замовчуванням) / `NoopTokenStorage` (режим
  cookie).
- **Автооновлення** — планує оновлення до закінчення терміну дії через
  `refreshConfig`; `refreshToken()` об'єднує одночасні виклики.
- **Синхронізація між вкладками** — вхід або вихід в одній вкладці поширюється
  на всі відкриті вкладки (через подію `storage`).
- **Тайм-аут неактивності** — автоматичний виклик `clearAuth()` після N мс без
  активності (`inactivityConfig`).
- **Події** — `auth.on('authenticated' | 'token-refreshed' |
  'unauthenticated' | 'error' | 'inactivity', cb)`.

Зчитуйте поточний токен за допомогою `auth.getToken()` (синхронно,
`string | undefined`) і перевіряйте статус за допомогою
`auth.isAuthenticated()`. Повний довідник — сховища,
транспорти токенів, режим cookie — дивіться у розділі
[Автентифікація](./auth.md).

## Мультибекендний клієнт {#multi-backend-client}

Коли застосунок взаємодіє з кількома серверами Netron — наприклад, один для
автентифікації, інший для медіа, третій для аналітики — обгорніть кожен у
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
покриває будь-які складніші випадки. Виклик, що не відповідає жодному правилу, спрямовується до
`defaultBackend`, а не викидає помилку.

### Перевірки справності (health checks) {#health-checks}

Параметри `enableHealthChecks` (вимкнено за замовчуванням) і `healthCheckInterval`
(30 с) змушують пул періодично опитувати свої бекенди. Жодного автоматичного перенаправлення
від несправного бекенда не відбувається — карти аварійного перемикання (failover map) і
політики `onUnhealthy` немає; виклик до недоступного бекенда завершується з помилкою, як і
будь-який інший виклик.

→ [Мультибекенд](./multi-backend.md) — маршрутизація, автентифікація для кожного бекенда
та React-провайдер.

## Помилки {#errors}

Серверні підкласи `TitanError` приходять на клієнт як той самий клас —
формат передавання зберігає ім'я конструктора та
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

→ Дивіться [Titan / Каталог помилок](../../titan/modules/errors-catalog.mdx)
для повного довідника кодів.

## Підшляхи імпорту {#subpaths}

| Підшлях | Вміст |
| ------- | -------- |
| `@omnitron-dev/netron-browser` | Усе разом, включно з `AuthenticationClient` та допоміжними засобами сховища й транспорту токенів |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | Лише `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | Лише `WebSocketClient` |
| `@omnitron-dev/netron-browser/middleware` | Усі вбудовані middleware |
| `@omnitron-dev/netron-browser/packet` | Допоміжні засоби формату передавання (рідко використовуються напряму) |
| `@omnitron-dev/netron-browser/errors` | Дзеркало ієрархії `TitanError` |
| `@omnitron-dev/netron-browser/utils` | Розбір URL, нормалізація заголовків, `LRUCache` |
| `@omnitron-dev/netron-browser/types` | Усі публічні типи |

Підшляхів `/core`, `/core-tasks`, `/transport` або `/routing` не існує — ці
рядки описували структуру, якої пакет не має, і імпорт за будь-яким із
них завершиться помилкою розв'язання модуля. Те, що вони позначали, міститься в корені або в `/client`.
`AuthenticationClient` так само розташований у корені, а не за підшляхом `/auth`.

## Характеристики продуктивності {#performance-characteristics}

| Операція | Витрати |
| --------- | ---- |
| HTTP RPC у локальній мережі (LAN) | 0.5–2 мс |
| WebSocket RPC після підключення | 0.1–0.5 мс |
| Повторне підключення WS «з нуля» | 100 мс – 1 с (залежить від затримки повторного підключення) |
| Кешований виклик (попадання в LRU) | ~0.01 мс (без мережевого запиту) |
| Накладні витрати middleware на виклик | ~0.05 мс на кожне зареєстроване middleware |
| Доступ через проксі | ~0.01 мс на зчитування властивості |

Розмір бандла: ~20–30 кБ у gzip для кореневого імпорту. Імпорт через підшляхи
дозволяє включати до бандла лише той транспорт, який ви використовуєте (тільки HTTP: ~12 кБ).

## Приклади {#examples}

Пакет містить придатні для запуску приклади в
`packages/netron-browser/examples/`, які охоплюють:

- Базове використання HTTP
- Підписки WebSocket
- Сценарій автентифікації
- Мультибекендну маршрутизацію
- Користувацькі middleware

## Найкращі практики {#best-practices}

- **Використовуйте проксі сервісів, а не сирий `invoke`.** Типи зберігаються;
  рефакторинг залишається безпечним.
- **Один клієнт на бекенд.** Не створюйте клієнт заново на кожному рендері —
  ставтеся до нього як до довгоживучого синглтона.
- **Підключайте `AuthenticationClient` один раз.** Синхронізація між вкладками потребує
  єдиного екземпляра для спільного використання стану через подію `storage`.
- **Кешуйте ідемпотентні читання, а не записи.** Мутації повинні
  інвалідувати кеш за тегом, а не кешуватися.
- **Запобіжник перед повторними спробами.** `RetryManager`, налаштований
  із `circuitBreaker`, перевіряє стан запобіжника перед кожною спробою,
  тому розімкнений запобіжник не дає циклу повторних спроб перевантажувати
  непрацюючий бекенд.
- **Явно задавайте `timeout`.** Стандартний `fetch` у браузері фактично
  не має тайм-ауту; віддавайте `TimeoutError` для охайного UX
  на клієнті.
- **Обмежуйте повторні підключення.** `maxReconnectAttempts` запобігає нескінченним
  спробам вкладок підключитися після тривалого збою.

## Антипатерни {#anti-patterns}

- **Зберігання токенів одночасно в cookie та `localStorage`.** Оберіть щось одне. Для
  міжсайтових контекстів краще підходять HttpOnly cookie; для односайтових
  застосунків краще працює `localStorage` + `AuthenticationClient`.
- **Новий клієнт для кожного виклику.** Зводить нанівець кешування, ламає повторне підключення WS,
  марно витрачає з'єднання.
- **Перехоплення `Error` у загальному вигляді.** Ви втрачаєте типізований `code`;
  завжди перевіряйте `instanceof TitanError`.
- **Поєднання параметра `retry` у `HttpClient` із плинним
  `.retry(...)`.** Подвійні повторні спроби посилюють навантаження при збоях; оберіть один
  рівень.
- **`maxReconnectAttempts: Infinity`.** Дійсно непрацюючий сервер
  матиме відкриті спроби з'єднання з кожної вкладки вічно.

## Дивіться також {#see-also}

- [netron-react](./react.md) — React-хуки, побудовані на основі цього клієнта
- [Titan / Netron](../../titan/netron.md) — серверна сторона
- [Titan / Каталог помилок](../../titan/modules/errors-catalog.mdx) — типізовані помилки
- [Prism](../prism/index.md) — UI-компоненти, що поєднуються з цим клієнтом
