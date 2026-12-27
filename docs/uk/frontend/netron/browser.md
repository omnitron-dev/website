---
sidebar_position: 3
id: "uk/frontend/netron/browser"
slug: "/uk/docs/frontend/netron/browser"
title: "Браузерний клієнт netron-browser"
description: "Оптимізований для браузера RPC-клієнт Netron — HTTP / WebSocket / мультибекенд."
locale: "uk"
canonicalId: "frontend/netron/browser"
canonicalSha256: "af0dd6a4989e9318"
---

# netron-browser {#netron-browser}

`@omnitron-dev/netron-browser` — це **незалежний від фреймворку
браузерний RPC-клієнт** для сервісів Titan. Подвійний транспорт
(HTTP + WebSocket), типізовані проксі сервісів, конвеєр проміжного ПЗ
(автентифікація / логування / вимірювання часу / трансформація помилок / CSRF),
опційний текучий HTTP-інтерфейс для кешування / повторних спроб /
запобіжника, `AuthenticationClient` із міжвкладковою синхронізацією та
мультибекенд-пул, коли ви взаємодієте з кількома серверами Netron.

> **Працює з будь-яким фронтендом.** Vanilla JS, Vue, Svelte, Solid,
> Angular, Lit, React, Web Workers, рендерери Electron —
> скрізь, де можна виконати `import` ES-модуля. Не прив'язаний до React.
> Щодо хуків, провайдерів та інтеграції з кешем саме для React див.
> [netron-react](./react.md) — **опційний** шар поверх
> цього пакета.
>
> **Серверна частина** міститься в Titan за адресою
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
> конвеєра викликів — вони містяться в опційному [текучому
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
слухача Netron. В обох випадках передайте абсолютний базовий URL.

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

Прямий HTTP-клієнт повторює спробу в разі мережевого збою лише тоді, коли на
клієнті ввімкнено повторні спроби й цей виклик оголошує `idempotent: true`.
Скасування та закінчення граничного строку завершують виклик. Повторне
підключення WebSocket відкриває нове з'єднання; виклики, що досі очікували на
закритому сокеті, відхиляються.

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

Див. [Транспорти](./transports.md) для ознайомлення з дротовим форматом,
рукостисканням, подіями перепідключення та політиками повторних спроб. Щодо
кешування та дедуплікації окремих читань див. [текучий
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

Проксі — це `Proxy`, який перетворює будь-яке звернення до властивості на
RPC-виклик до іменованого сервісу. Генерація коду не потрібна —
достатньо вашого спільного файлу `.d.ts`.

### Дескриптор сервісу {#service-descriptor}

```typescript
const desc = await client.getServiceDescriptor('users');
// desc.methods, desc.subscriptions, desc.types, ...
```

Корисно для побудови універсальних інтерфейсів користувача, що інспектують сервіс
під час виконання.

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

Кожне проміжне ПЗ має `priority` — менше значення виконується першим у межах
свого етапу.

### Вбудоване проміжне ПЗ {#built-in-middleware}

Усе вбудоване проміжне ПЗ є **фабричними функціями** (`create*`):

| Проміжне ПЗ | Етап | Призначення |
| ----------- | ---- | ----------- |
| `createAuthMiddleware` | pre | Додає `Authorization: Bearer ...` від провайдера токенів |
| `createLoggingMiddleware` | pre + post + error | Структуроване логування запитів і відповідей |
| `createTimingMiddleware` | pre + post | Метрики тривалості для кожного виклику |
| `createErrorTransformMiddleware` | error | Нормалізує транспортні помилки до узгодженої форми |
| `createCsrfMiddleware` | pre | Додає заголовок подвійної передачі CSRF (режим cookie) |

> Проміжного ПЗ для повторних спроб, кешу чи запобіжника **не існує**.
> Повторні спроби є параметром `HttpClient`; кешування та запобіжник
> містяться в [текучому
> HTTP-інтерфейсі](#fluent-http-interface--caching-retry-circuit-breaking).
> Див. [Проміжне ПЗ → Що не є проміжним ПЗ](./middleware.md#not-middleware).

```typescript
import {
  createAuthMiddleware,
  createLoggingMiddleware,
} from '@omnitron-dev/netron-browser';

client.use(createAuthMiddleware({ tokenProvider: { getToken: () => localStorage.getItem('token') } }));
client.use(createLoggingMiddleware({ logRequestPayload: false }));
```

### Власне проміжне ПЗ {#custom-middleware}

Проміжне ПЗ — це звичайна функція `(ctx, next) => Promise<void>`;
зареєструйте її за допомогою `client.use(fn, config?, stage?)`:

```typescript
import {
  type MiddlewareFunction,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser';

const timingMiddleware: MiddlewareFunction = async (ctx, next) => {
  const start = performance.now();
  try {
    await next();
  } finally {
    console.debug(`${ctx.service}.${ctx.method}`, performance.now() - start, 'ms');
  }
};

client.use(timingMiddleware, { name: 'timing', priority: 100 }, MiddlewareStage.POST_RESPONSE);
```

Див. [Проміжне ПЗ](./middleware.md) для повної структури контексту,
етапів та правил реєстрації.

## Текучий HTTP-інтерфейс — кешування, повторні спроби, запобіжник {#fluent-http-interface--caching-retry-circuit-breaking}

Для викликів через HTTP-транспорт ви можете задіяти **текучий інтерфейс**,
який додає кешування для кожного виклику, повторні спроби, дедуплікацію,
тайм-аут тощо — не торкаючись конвеєра проміжного ПЗ. Доступ до нього
здійснюється через `queryFluentInterface<T>(...)` HTTP-піра (лише для
HTTP-транспорту; недоступний через WebSocket):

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
повертає конфігурований проксі; зверніться до методу через `.api`
(або викличте його безпосередньо на проксі) для виконання. Налаштування
застосовується лише до цього одного виклику.

> Текучі примітиви (`FluentInterface`, `HttpCacheManager`,
> `RetryManager`, `QueryBuilder`, `CircuitBreakerOptions`,
> `CacheOptions`, `RetryOptions`) повторно експортуються з кореня
> пакета та є спільними з `@omnitron-dev/netron-http-core`.

### Кешування {#caching}

Кешування забезпечується через `HttpCacheManager` текучого інтерфейсу,
а не через проміжне ПЗ. Налаштовуйте його для кожного виклику за допомогою `.cache(...)`:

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
створений ним текучий інтерфейс використовував той самий кеш і статистику —
а також щоб ви могли виконувати інвалідацію за **тегом** (масивна форма
`invalidate()` зіставляє теги, а не ключі):

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **Примітка:** параметри `http.caching` / `http.cacheTTL` у `createClient`
> наразі неактивні — базовий `HttpClient` не кешує. Для кешування відповідей
> використовуйте текучий інтерфейс (або кеш запитів у netron-react —
> див. [Кешування](./caching.md)).

`LRUCache` (з `@omnitron-dev/netron-browser/utils`) — це утиліта
обмеженого кешу загального призначення, а не проміжне ПЗ для кешування
запитів.

### Повторні спроби та запобіжник {#retry--circuit-breaking}

Текучий метод `.retry(...)` приймає `RetryOptions`:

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

Коли запобіжник розімкнений, виклики швидко завершуються помилкою `TitanError`
(`code: ErrorCode.SERVICE_UNAVAILABLE`, повідомлення
`"Circuit breaker is open"`), доки не сплине час охолодження; після
охолодження виконується одна пробна перевірка, й у разі успіху запобіжник
замикається. Окремого класу `CircuitOpenError` немає — перевіряйте
`e.code === ErrorCode.SERVICE_UNAVAILABLE`.

## Автентифікація {#authentication}

Справжній клас — це **`AuthenticationClient`** (з
`@omnitron-dev/netron-browser`) — класу `AuthManager` не існує.
Створіть екземпляр, приєднайте його до транспортного клієнта, а далі керуйте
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
- **Автоматичне оновлення** — планує оновлення до закінчення строку дії через
  `refreshConfig`; `refreshToken()` об'єднує одночасні виклики.
- **Міжвкладкова синхронізація** — вхід або вихід в одній вкладці поширюється
  на всі відкриті вкладки (через подію `storage`).
- **Тайм-аут неактивності** — автоматичний виклик `clearAuth()` після N мс
  без активності (`inactivityConfig`).
- **Події** — `auth.on('authenticated' | 'token-refreshed' |
  'unauthenticated' | 'error' | 'inactivity', cb)`.

Зчитуйте поточний токен за допомогою `auth.getToken()` (синхронно,
`string | undefined`) і перевіряйте статус за допомогою
`auth.isAuthenticated()`. Повний довідник — сховища,
способи передачі токенів, режим cookie — див. у розділі
[Автентифікація](./auth.md).

## Мультибекенд-клієнт {#multi-backend-client}

Коли застосунок взаємодіє з кількома серверами Netron — наприклад, один для
ідентичності, один для медіа, один для аналітики — обгорніть кожен у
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

Рядковий шаблон зіставляється за префіксом, а не як glob; для будь-чого
складнішого використовуйте `RegExp`. Виклик, який не відповідає жодному правилу,
спрямовується до `defaultBackend`, а не викидає помилку.

### Перевірки працездатності {#health-checks}

`enableHealthChecks` (вимкнено за замовчуванням) та `healthCheckInterval`
(30s) змушують пул опитувати свої бекенди. Ніщо не перенаправляє трафік
від непрацездатного бекенду — немає карти резервування й немає політики
`onUnhealthy`; виклик до недоступного бекенду завершується помилкою, як і
будь-який інший виклик.

→ Див. [Мультибекенд](./multi-backend.md) щодо маршрутизації, автентифікації
для кожного бекенду та React-провайдера.

## Помилки {#errors}

Серверні підкласи `TitanError` надходять на клієнт як той самий клас —
дротовий формат зберігає ім'я конструктора та `code`:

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
| `@omnitron-dev/netron-browser` | Усе, включно з `AuthenticationClient`, сховищами токенів і допоміжними засобами транспорту |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | Лише `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | Лише `WebSocketClient` |
| `@omnitron-dev/netron-browser/middleware` | Усе вбудоване проміжне ПЗ |
| `@omnitron-dev/netron-browser/packet` | Допоміжні засоби дротового формату (рідко використовуються напряму) |
| `@omnitron-dev/netron-browser/errors` | Дзеркало ієрархії `TitanError` |
| `@omnitron-dev/netron-browser/utils` | Розбір URL, нормалізація заголовків, `LRUCache` |
| `@omnitron-dev/netron-browser/types` | Усі публічні типи |

Підшляхів `/core`, `/core-tasks`, `/transport` або `/routing` не існує — ці
рядки описували структуру, якої пакет не має, і будь-який імпорт за ними
не зможе розв'язатися. Те, що вони позначали, міститься в корені або в `/client`.
Так само `AuthenticationClient` знаходиться в корені, а не за підшляхом `/auth`.

## Характеристики продуктивності {#performance-characteristics}

| Операція | Витрати |
| -------- | ------- |
| HTTP RPC у локальній мережі (LAN) | 0,5–2 мс |
| WebSocket RPC після підключення | 0,1–0,5 мс |
| Перепідключення WS із холодного стану | 100 мс – 1 с (залежить від затримки повторних спроб) |
| Кешований виклик (влучання в LRU) | ~0,01 мс (без мережевого запиту) |
| Накладні витрати проміжного ПЗ на виклик | ~0,05 мс на кожне зареєстроване проміжне ПЗ |
| Звернення через проксі | ~0,01 мс на кожне зчитування властивості |

Бандл: ~20–30 kB у стисненому вигляді (gzip) для кореневого імпорту. Імпорти
за підшляхами дозволяють включати до збірки лише потрібний транспорт (лише HTTP: ~12 kB).

## Приклади {#examples}

У пакеті постачаються готові до запуску приклади за адресою
`packages/netron-browser/examples/`, які охоплюють:

- Базове використання HTTP
- Підписки WebSocket
- Потік автентифікації
- Мультибекенд-маршрутизацію
- Власне проміжне ПЗ

## Найкращі практики {#best-practices}

- **Використовуйте проксі сервісів, а не сирий `invoke`.** Типи проходять крізь
  усе дерево викликів; рефакторинг залишається безпечним.
- **Один клієнт на бекенд.** Не перестворюйте його при кожному рендері —
  ставтеся до клієнта як до довгоживучого синглтона.
- **Підключайте `AuthenticationClient` один раз.** Міжвкладкова синхронізація
  вимагає єдиного екземпляра для спільного використання стану через подію `storage`.
- **Кешуйте ідемпотентні читання, а не записи.** Мутації повинні
  інвалідувати кеш за тегом, а не кешуватися.
- **Запобіжник перед повторними спробами.** `RetryManager`, налаштований
  із `circuitBreaker`, перевіряє запобіжник перед кожною спробою,
  тож спрацьований запобіжник не дає циклу повторних спроб навантажувати
  непрацездатний бекенд.
- **Встановлюйте `timeout`** явно. Стандартна поведінка `fetch` у браузері
  фактично не має тайм-ауту; відображайте його як `TimeoutError` для охайного
  клієнтського UX.
- **Обмежуйте повторні підключення.** `maxReconnectAttempts` запобігає
  нескінченним спробам підключення з вкладок після остаточного збою.

## Антипатерни {#anti-patterns}

- **Зберігання токенів у cookie + localStorage.** Оберіть щось одне. Для
  міжсайтових контекстів краще підходять HttpOnly-cookie; для застосунків у
  межах одного сайту — localStorage + `AuthenticationClient`.
- **Новий клієнт для кожного виклику.** Руйнує кешування, ламає перепідключення
  WS і марнує з'єднання.
- **Загальне перехоплення `Error`.** Ви втрачаєте типізований `code`;
  завжди перевіряйте `instanceof TitanError`.
- **Поєднання параметра `retry` у `HttpClient` із текучим
  `.retry(...)`.** Подвійні повторні спроби підсилюють навантаження під час
  збою; оберіть один рівень.
- **`maxReconnectAttempts: Infinity`.** Сервер, який справді не працює,
  матиме відкриті спроби підключення з кожної вкладки вічно.

## Див. також {#see-also}

- [netron-react](./react.md) — React-хуки, побудовані на основі цього клієнта
- [Titan / Netron](../../titan/netron.md) — серверна сторона
- [Titan / Каталог помилок](../../titan/modules/errors-catalog.mdx) — типізовані помилки
- [Prism](../prism/index.md) — компоненти інтерфейсу, що працюють у парі з цим клієнтом
