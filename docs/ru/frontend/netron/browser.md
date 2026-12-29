---
sidebar_position: 3
id: "ru/frontend/netron/browser"
slug: "/ru/docs/frontend/netron/browser"
title: "Браузерный клиент netron-browser"
description: "Оптимизированный для браузера RPC-клиент Netron — HTTP, WebSocket и поддержка нескольких бэкендов."
locale: "ru"
canonicalId: "frontend/netron/browser"
canonicalSha256: "77feb15a449c9a08"
---

# netron-browser {#netron-browser}

`@omnitron-dev/netron-browser` — это **независимый от фреймворков
браузерный RPC-клиент** для сервисов Titan. Он включает два
транспорта (HTTP + WebSocket), типобезопасные прокси сервисов,
конвейер middleware (аутентификация / логирование / замер времени /
преобразование ошибок / CSRF), опциональный fluent HTTP-интерфейс
для кэширования, повторных попыток и предохранителя (circuit breaker),
`AuthenticationClient` с синхронизацией между вкладками и пул
клиентов для взаимодействия более чем с одним сервером Netron.

> **Работает с любым фронтендом.** Vanilla JS, Vue, Svelte, Solid,
> Angular, Lit, React, Web Workers, рендереры Electron — везде, где
> можно выполнить `import` ES-модуля. Пакет не привязан к React.
> Для интеграции с React (хуки, провайдеры, работа с кэшем) см.
> [netron-react](./react.md) — **опциональный** слой поверх
> этого пакета.
>
> **Серверная часть** находится в Titan по пути
> `@omnitron-dev/titan/netron` (со всеми четырьмя транспортами).
> Используйте этот клиент в паре с данным сервером.

Проверено по исходному коду в `packages/netron-browser/src/`.

```bash
pnpm add @omnitron-dev/netron-browser
```

## Архитектура {#architecture}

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

> Кэширование, расширенные повторные попытки и предохранитель
> **не** входят в конвейер вызова — они находятся в опциональном
> [fluent HTTP-интерфейсе](#fluent-http-interface--caching-retry-circuit-breaking),
> доступном через `peer.queryFluentInterface(...)`.

## Быстрый старт {#quick-start}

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

## Параметры клиента {#client-options}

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

## Транспорты {#transports}

По умолчанию `createClient` выбирает HTTP. Укажите `'websocket'` для
бинарного обработчика Netron. В обоих случаях передавайте абсолютный
базовый URL.

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

Прямой HTTP-клиент повторяет запрос при сетевом сбое только в том случае,
если в клиенте включены повторы и сам вызов объявляет `idempotent: true`.
Отмена и истечение крайнего срока (deadline) завершают вызов. Когда сервер
отвечает кодом HTTP `429` или `503`, `HttpClient` разбирает числовой
заголовок `Retry-After` или заголовок с датой в формате RFC-UTC и прикрепляет
`retryAfterMs?: number` к выбрасываемому исключению `RefusalError`. И `HttpClient`,
и `WebSocketClient` фиксируют текущую ревизию сессии `AuthenticationClient`
до этапа `PRE_REQUEST` и прерывают выполнение с ошибкой
`DOMException('Session changed', 'AbortError')`, если сессия изменилась до
отправки запроса. Переподключение WebSocket открывает новое соединение;
вызовы, всё ещё ожидающие ответа на закрытом сокете, отклоняются (reject).

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

Подробнее о формате передачи данных, рукопожатии, событиях переподключения
и политиках повторов см. в разделе [Транспорты](./transports.md). Для
кэширования и дедупликации отдельных запросов чтения используйте
[fluent HTTP-интерфейс](#fluent-http-interface--caching-retry-circuit-breaking).

## Прокси сервисов — типизированный RPC {#service-proxies--typed-rpc}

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

Прокси представляет собой объект `Proxy`, который преобразует любое
обращение к свойству в RPC-вызов к указанному сервису. Кодогенерация
не требуется — достаточно вашего общего файла `.d.ts`.

Чтобы не дублировать строковые имена сервисов и дженерики на сервере и
клиенте, передавайте общий `ServiceDescriptor.of<T>(name, version?)` из
`@omnitron-dev/netron-protocol` напрямую в `client.service(desc)` или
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

### Дескриптор сервиса {#service-descriptor}

```typescript
const desc = await client.getServiceDescriptor('users');
// desc.methods, desc.subscriptions, desc.types, ...
```

Полезно для создания универсальных интерфейсов, инспектирующих сервис
во время выполнения.

## Конвейер middleware {#middleware-pipeline}

Middleware выполняется вокруг каждого вызова. Есть три этапа:

```mermaid
flowchart LR
  In[Invoke] --> Pre[pre-request stage]
  Pre --> Send[send to transport]
  Send --> Post[post-response stage]
  Post --> Out[Return value]
  Send -. throws .-> Err[error stage]
  Err --> Out
```

У каждого middleware задан параметр `priority` — меньшее значение
выполняется раньше внутри своего этапа.

### Встроенные middleware {#built-in-middleware}

Все встроенные middleware являются **функциями-фабриками** (`create*`):

| Middleware | Этап | Назначение |
| ---------- | ---- | ---------- |
| `createAuthMiddleware` | pre | Добавляет `Authorization: Bearer ...` от провайдера токенов |
| `createLoggingMiddleware` | pre + post + error | Структурированное логирование запросов и ответов |
| `createTimingMiddleware` | pre + post | Метрики длительности каждого вызова |
| `createErrorTransformMiddleware` | error | Нормализует транспортные ошибки к единому виду |
| `createCsrfMiddleware` | pre | Добавляет заголовок двойной отправки CSRF (режим cookie) |

> Встроенных middleware для повторных попыток, кэширования или
> предохранителя **не существует**. Повторы настраиваются через параметры
> `HttpClient`; кэширование и предохранитель находятся во [fluent
> HTTP-интерфейсе](#fluent-http-interface--caching-retry-circuit-breaking).
> См. [Middleware → Что не является middleware](./middleware.md#not-middleware).

> `createClient(...)` возвращает `NetronClient`, у которого **нет** метода `.use()`.
> Регистрируйте middleware непосредственно на экземплярах `HttpClient` или `WebSocketClient`.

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

### Пользовательские middleware {#custom-middleware}

Middleware — это обычная функция `(ctx, next) => Promise<void>`;
регистрируйте её с помощью `http.use(fn, config?, stage?)` (или `ws.use(...)`):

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

Полную структуру контекста, этапы и правила регистрации см. в разделе
[Middleware](./middleware.md).

## Fluent HTTP-интерфейс — кэширование, повторы, предохранитель (circuit breaker) {#fluent-http-interface--caching-retry-circuit-breaking}

Для вызовов по HTTP-транспорту вы можете использовать **fluent-интерфейс**,
который добавляет кэширование на уровне отдельного вызова, повторные попытки,
дедупликацию, таймаут и другие возможности — не затрагивая конвейер middleware.
Доступ к нему осуществляется через метод `queryFluentInterface<T>(...)` на
HTTP-пире (только для HTTP-транспорта; недоступно по WebSocket):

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

Каждый метод в цепочке (`.cache()`, `.retry()`, `.timeout()`,
`.priority()`, `.dedupe()`, `.transform()`, `.fallback()`, …)
возвращает настраиваемый прокси; для выполнения обратитесь к методу
через `.api` (или вызовите его напрямую на прокси). Конфигурация
применяется только к этому конкретному вызову.

> Примитивы fluent-интерфейса (`FluentInterface`, `HttpCacheManager`,
> `RetryManager`, `QueryBuilder`, `CircuitBreakerOptions`,
> `CacheOptions`, `RetryOptions`) реэкспортируются из корня пакета
> и являются общими с `@omnitron-dev/netron-http-core`.

### Кэширование {#caching}

Кэширование обеспечивается классом `HttpCacheManager` из fluent-интерфейса,
а не middleware. Настраивайте его для конкретного вызова с помощью `.cache(...)`:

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

Общий экземпляр `HttpCacheManager` можно прикрепить к пиру, чтобы каждый
создаваемый им fluent-интерфейс использовал единый кэш и статистику, а
также чтобы вы могли инвалидировать записи по **тегу** (форма `invalidate()`
с массивом сопоставляет теги, а не ключи):

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **Примечание:** Параметры `http.caching` / `http.cacheTTL` функции `createClient`
> в настоящее время неактивны — базовый `HttpClient` не кэширует ответы.
> Используйте fluent-интерфейс (или кэш запросов из netron-react —
> см. [Кэширование](./caching.md)) для кэширования ответов.

`LRUCache` (из `@omnitron-dev/netron-browser/utils`) — это универсальная
утилита ограниченного кэша, а не middleware для кэширования запросов.

### Повторные попытки и предохранитель (circuit breaker) {#retry--circuit-breaking}

Метод `.retry(...)` во fluent-интерфейсе принимает `RetryOptions`
(стандартный `shouldRetry` требует `idempotent: true` для HTTP `429`, а
также для `408`, `5xx`, сбросов соединения и таймаутов; без `idempotent: true`
повторяются только сбои до установки соединения, такие как `ECONNREFUSED` /
`ENOTFOUND`, при этом `TitanError.responseStatus` имеет приоритет над
декодированными кодами). `RetryManager` учитывает интервалы ожидания
сервера `retryAfterMs` / `details.retryAfter` (немедленно завершаясь ошибкой,
если требуемое время ожидания превышает `maxDelay` или `2_147_483_647` мс),
использует скользящее окно временных меток с единственной полуоткрытой
проверкой (half-open probe) для предохранителя и изолирует исключения в
наблюдателях, чтобы ошибки в обработчиках событий никогда не приводили
к повторному воспроизведению уже выполненного вызова:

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

Предохранитель (circuit breaker) настраивается в `RetryManager` через
`CircuitBreakerOptions` и прикрепляется к пиру:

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

Когда предохранитель разомкнут (open), вызовы немедленно завершаются ошибкой
`TitanError` (`code: ErrorCode.SERVICE_UNAVAILABLE`, сообщение
`"Circuit breaker is open"`), пока не истечёт время восстановления (cooldown);
после него выполняется одна пробная попытка, и при её успехе предохранитель
замыкается. Отдельного класса `CircuitOpenError` не существует — проверяйте
`e.code === ErrorCode.SERVICE_UNAVAILABLE`.

## Аутентификация {#authentication}

Настоящий класс называется **`AuthenticationClient`** (из
`@omnitron-dev/netron-browser`) — класса `AuthManager` не существует.
Создайте экземпляр, прикрепите его к транспортному клиенту, а затем
управляйте состоянием с помощью `setAuth()` / `clearAuth()` / `logout()`:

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

Возможности `AuthenticationClient`:

- **Хранилище токенов** — `LocalTokenStorage` / `SessionTokenStorage`
  / `MemoryTokenStorage` (по умолчанию) / `NoopTokenStorage` (режим
  cookie).
- **Автообновление и изоляция сессий** — планирует обновление до истечения
  срока действия через `refreshConfig`; `refreshToken()` объединяет
  параллельные вызовы для одного refresh-токена и прерывает устаревшие
  обновления при смене сессии (`getSessionRevision()`).
- **Отслеживание области прав** — `watchAuthScope(auth, onChange)` уведомляет
  владельцев кэша об изменении фактической идентичности или прав доступа,
  игнорируя рутинные обновления токена в пределах той же области.
- **Синхронизация между вкладками** — вход и выход в одной вкладке
  распространяются на все открытые вкладки (через событие `storage`).
- **Таймаут неактивности** — автоматический вызов `clearAuth()` после N мс
  отсутствия активности (`inactivityConfig`).
- **События** — `auth.on('authenticated' | 'token-refreshed' |
  'unauthenticated' | 'error' | 'inactivity', cb)`.

Текущий токен можно прочитать синхронно с помощью `auth.getToken()`
(`string | undefined`), а статус проверить через `auth.isAuthenticated()`.
Полное описание — бэкенды хранения, способы передачи токенов, режим
cookie — см. в разделе [Аутентификация](./auth.md).

## Клиент для нескольких бэкендов {#multi-backend-client}

Когда приложение общается с несколькими серверами Netron — например, один
для идентификации, другой для медиа, третий для аналитики — оберните
каждый в `BackendClient` и объедините их в пул:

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

Строковый шаблон выполняет сопоставление по префиксу, а не как glob; для
более сложных правил используйте `RegExp`. Вызов, не подходящий ни под
одно правило, направляется в `defaultBackend`, а не выбрасывает ошибку.
`MultiBackendClient` и `BackendPool` также предоставляют методы
`getQueryScopeRevision()` и `onQueryScopeChange(listener)` — они автоматически
отслеживают настроенные экземпляры `AuthenticationClient` через `watchAuthScope`
и увеличивают ревизию при обновлении или удалении бэкендов.

### Проверки состояния {#health-checks}

Параметры `enableHealthChecks` (по умолчанию выключен) и `healthCheckInterval`
(30 с) заставляют пул периодически опрашивать свои бэкенды. Клиент не
перенаправляет трафик в обход нездорового бэкенда — здесь нет карты
аварийного переключения (failover) и политики `onUnhealthy`; вызов к
недоступному бэкенду завершается ошибкой так же, как и любой другой вызов.

→ Подробнее о маршрутизации, аутентификации для каждого бэкенда и
провайдере React см. в разделе [Несколько бэкендов](./multi-backend.md).

## Ошибки {#errors}

Серверные подклассы `TitanError` приходят на клиент в виде того же
класса — формат передачи сохраняет имя конструктора и `code`:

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

→ Полный справочник кодов см. в разделе
[Titan / Каталог ошибок](../../titan/modules/errors-catalog.mdx).

## Подпути импорта {#subpaths}

| Подпуть | Содержимое |
| ------- | ---------- |
| `@omnitron-dev/netron-browser` | Всё, включая `AuthenticationClient`, хранилища токенов и транспортные хелперы, `ConnectionManager` (`ConnectionManagerState`, `ManagedConnectionState`, `DEFAULT_CONNECTION_MANAGER_CONFIG` для управления жизненным циклом и переподключением пула WebSocket) и `calculateBackoff` |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | Только `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | Только `WebSocketClient` |
| `@omnitron-dev/netron-browser/client/backend` | Только `BackendClient` (динамически загружает только настроенный транспорт при первом вызове `connect()`/`invoke()`) |
| `@omnitron-dev/netron-browser/client/multi-backend` | `MultiBackendClient`, `createMultiBackendClient`, `MultiBackendClientEvent` (динамически загружает только необходимые транспорты по требованию) |
| `@omnitron-dev/netron-browser/middleware` | Все встроенные middleware |
| `@omnitron-dev/netron-browser/packet` | Хелперы формата передачи данных (редко используются напрямую) |
| `@omnitron-dev/netron-browser/errors` | Зеркало иерархии `TitanError` |
| `@omnitron-dev/netron-browser/utils` | Разбор URL, нормализация заголовков, `LRUCache`, `calculateBackoff(attempt, baseDelay?, maxDelay?)` |
| `@omnitron-dev/netron-browser/types` | Все публичные типы |

В пакете нет подпутей `/core`, `/core-tasks`, `/transport` или `/routing` —
эти строки описывали структуру, которой у пакета нет, и импорт по любому из
них не разрешится. То, что в них упоминалось, находится в корне пакета или
в `/client`. `AuthenticationClient` аналогичным образом экспортируется из
корня, а не из подпути `/auth`.

## Характеристики производительности {#performance-characteristics}

| Операция | Затраты |
| --------- | ---- |
| HTTP RPC по локальной сети (LAN) | 0.5–2 мс |
| WebSocket RPC после подключения | 0.1–0.5 мс |
| Повторное подключение WS с нуля | 100 мс – 1 с (зависит от задержки повтора) |
| Кэшированный вызов (попадание в LRU) | ~0.01 мс (без обращения к сети) |
| Накладные расходы middleware на вызов | ~0.05 мс на каждое зарегистрированное middleware |
| Обращение через прокси | ~0.01 мс на чтение свойства |

Размер бандла: ~20–30 КБ (gzip) для корневого импорта. Импорты подпутей
позволяют включить только используемый вами транспорт (только HTTP: ~12 КБ).

## Примеры {#examples}

Пакет поставляется с готовыми к запуску примерами в каталоге
`packages/netron-browser/examples/`, охватывающими:

- Базовое использование HTTP
- Подписки WebSocket
- Сценарий аутентификации
- Маршрутизацию между несколькими бэкендами
- Пользовательское middleware

## Лучшие практики {#best-practices}

- **Используйте прокси сервисов, а не прямой вызов `invoke`.** Типы
  передаются сквозным образом; рефакторинг остаётся безопасным.
- **Один клиент на бэкенд.** Не пересоздавайте его при каждом рендере —
  относитесь к клиенту как к долгоживущему синглтону.
- **Подключайте `AuthenticationClient` один раз.** Для синхронизации между
  вкладками требуется единый экземпляр, обменивающийся состоянием через событие `storage`.
- **Кэшируйте идемпотентные операции чтения, а не записи.** Мутации
  должны выполнять инвалидацию по тегу, а не кэшироваться.
- **Автоматический выключатель (circuit breaker) до повторных попыток.** Экземпляр `RetryManager`,
  настроенный с помощью `circuitBreaker`, проверяет выключатель перед каждой попыткой,
  поэтому сработавший выключатель не даёт циклу повторов
  перегружать неработающий бэкенд.
- **Задавайте `timeout`** явно. Настройки fetch в браузере по умолчанию
  фактически не имеют таймаута; возвращайте `TimeoutError` для аккуратного
  UX на стороне клиента.
- **Ограничивайте переподключения.** Параметр `maxReconnectAttempts` не даёт
  вкладкам пытаться подключаться бесконечно после постоянного сбоя.

## Антипаттерны {#anti-patterns}

- **Хранение токенов в cookies + localStorage.** Выберите что-то одно. Для межсайтовых
  контекстов лучше подходят HttpOnly cookies; для приложений на одном сайте
  лучше работают localStorage + `AuthenticationClient`.
- **Создание нового клиента на каждый вызов.** Сводит на нет кэширование, ломает
  переподключение WS и расходует соединения впустую.
- **Перехват общего класса `Error`.** Теряется типизированный `code`;
  всегда проверяйте `instanceof TitanError`.
- **Совмещение опции `retry` у `HttpClient` со связываемым методом
  `.retry(...)`.** Двойные повторные попытки усиливают нагрузку при сбоях; выберите
  один уровень.
- **`maxReconnectAttempts: Infinity`.** При действительно неработающем сервере
  открытые соединения будут висеть из каждой вкладки бесконечно.

## Смотрите также {#see-also}

- [netron-react](./react.md) — React-хуки, построенные на основе этого клиента
- [Titan / Netron](../../titan/netron.md) — серверная часть
- [Titan / Каталог ошибок](../../titan/modules/errors-catalog.mdx) — типизированные ошибки
- [Prism](../prism/index.md) — UI-компоненты, работающие в паре с этим клиентом
