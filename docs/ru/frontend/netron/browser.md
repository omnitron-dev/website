---
sidebar_position: 3
id: "ru/frontend/netron/browser"
slug: "/ru/docs/frontend/netron/browser"
title: "Клиент netron-browser"
description: "Оптимизированный для браузера RPC-клиент Netron — HTTP / WebSocket / мультибэкенд."
locale: "ru"
canonicalId: "frontend/netron/browser"
canonicalSha256: "433ff43a3a30ae14"
---

# netron-browser {#netron-browser}

`@omnitron-dev/netron-browser` — это **независимый от фреймворков
браузерный RPC-клиент** для сервисов Titan. Двойной транспорт
(HTTP + WebSocket), типобезопасные прокси сервисов, конвейер
middleware (аутентификация / логирование / замер времени / преобразование ошибок / CSRF),
опциональный текучий (fluent) HTTP-интерфейс для кэширования, повторных попыток и
прерывателя цепи (circuit breaker), клиент `AuthenticationClient` с синхронизацией
между вкладками и мультибэкенд-пул для взаимодействия с несколькими серверами Netron.

> **Работает с любым фронтендом.** Vanilla JS, Vue, Svelte, Solid,
> Angular, Lit, React, Web Workers, рендереры Electron —
> везде, где можно выполнить `import` ES-модуля. Клиент не привязан к React.
> Интеграцию с хуками, провайдерами и кэшем для React см. в разделе
> [netron-react](./react.md) — это **опциональный** слой поверх
> данного пакета.
>
> **Серверная часть** находится внутри Titan в модуле
> `@omnitron-dev/titan/netron` (со всеми четырьмя транспортами). Используйте
> этот клиент в паре с данным сервером.

Проверено по исходному коду `packages/netron-browser/src/`.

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

> Кэширование, расширенная логика повторов и circuit breaker **не входят** в
> конвейер вызовов — они реализованы в опциональном [текучем HTTP-интерфейсе](#fluent-http-interface--caching-retry-circuit-breaking),
> доступ к которому осуществляется через `peer.queryFluentInterface(...)`.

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

`createClient` по умолчанию выбирает HTTP. Выберите `'websocket'` для бинарного
обработчика Netron. В обоих случаях передавайте абсолютный базовый URL.

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

Прямой HTTP-клиент повторяет сетевой запрос при сбое только в том случае, если
в клиенте включены повторы и сам вызов объявлен с `idempotent: true`. Отмена
и истечение срока ожидания (deadline) завершают вызов. Когда сервер отвечает кодами
HTTP `429` или `503`, `HttpClient` принимает некоррелированные отказы шлюза
(`{ success: false, error: { code, message, details? } }` без `id`/`data`/`result`),
разбирает числовые заголовки `Retry-After` или даты в формате RFC-UTC и прикрепляет
`retryAfterMs?: number` к выбрасываемой ошибке `HttpRefusalError` (поле не задаётся,
если заголовок `Retry-After` отсутствует или некорректен); смешанные RPC-конверты
(например, плоский формат Titan `error: true` в сочетании с `id`, `success`, `data`
или `result`) отклоняются с ошибкой `InvalidResponseError`. И `HttpClient`, и
`WebSocketClient` фиксируют текущую ревизию сессии `AuthenticationClient` перед
этапом `PRE_REQUEST` и прерывают вызов с ошибкой `DOMException('Session changed', 'AbortError')`,
если сессия изменилась до отправки запроса. Переподключение WebSocket открывает новое
соединение; вызовы, всё ещё ожидающие ответа на закрытом сокете, завершаются с ошибкой.

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

Подробнее о формате передачи, рукопожатии (handshake), событиях переподключения
и политиках повторов см. в разделе [Транспорты](./transports.md). О кэшировании и
дедупликации отдельных операций чтения см. в разделе
[текучий HTTP-интерфейс](#fluent-http-interface--caching-retry-circuit-breaking).

## Прокси сервисов — типизированный RPC {#service-proxies--typed-rpc}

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

Прокси представляет собой объект `Proxy`, который преобразует обращение к любому
свойству в RPC-вызов `invoke(...)`, возвращающий `Promise` к указанному сервису
(он не возвращает `AsyncIterable` — для серверных подписок поверх WebSocket
используйте `WebSocketClient.runTask(CORE_TASK_SUBSCRIBE, ...)`, `WebSocketPeer`
или `useSubscription` из `@omnitron-dev/netron-react`). Генерация кода не требуется —
достаточно общего файла `.d.ts`.

Чтобы не дублировать строковые имена сервисов и дженерики между сервером и клиентом,
передайте общий `ServiceDescriptor.of<T>(name, version?)` из `@omnitron-dev/netron-protocol`
напрямую в `client.service(desc)` или `client.invoke(desc, method, args)`:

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
// desc.name, desc.version, desc.methods
```

Полезно при создании универсальных интерфейсов, которые инспектируют сервис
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

У каждого middleware задан приоритет `priority` — компоненты с меньшим значением
выполняются раньше в рамках своего этапа.

### Встроенные middleware {#built-in-middleware}

Все встроенные middleware являются **фабричными функциями** (`create*`):

| Middleware | Этап | Назначение |
| ---------- | ---- | ---------- |
| `createAuthMiddleware` | pre | Добавляет заголовок `Authorization: Bearer ...` от провайдера токенов |
| `createLoggingMiddleware` | pre + post + error | Структурированное логирование запросов и ответов |
| `createTimingMiddleware` | pre + post | Метрики длительности каждого вызова |
| `createErrorTransformMiddleware` | error | Нормализует ошибки транспорта к единому формату |
| `createCsrfMiddleware` | pre | Добавляет заголовок двойной отправки CSRF (в режиме cookie) |

> Встроенных middleware для повторов, кэширования или circuit breaker **не существует**.
> Повторы настраиваются в параметрах `HttpClient`, а кэширование и circuit breaker
> находятся в [текучем HTTP-интерфейсе](#fluent-http-interface--caching-retry-circuit-breaking).
> См. [Middleware → Что не является middleware](./middleware.md#not-middleware).

> `createClient(...)` возвращает `NetronClient`, который **не** предоставляет метод `.use()`.
> Регистрируйте middleware непосредственно в `HttpClient` или `WebSocketClient`.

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

Middleware — это обычная функция вида `(ctx, next) => Promise<void>`;
регистрируйте её через `http.use(fn, config?, stage?)` (или `ws.use(...)`):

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

## Текучий HTTP-интерфейс — кэширование, повторы и circuit breaker {#fluent-http-interface--caching-retry-circuit-breaking}

Для вызовов поверх HTTP-транспорта вы можете использовать **текучий интерфейс**
(fluent interface), добавляющий кэширование на уровне вызова, повторы, дедупликацию,
таймауты и другие возможности — не затрагивая конвейер middleware. Доступ к нему
осуществляется через метод `queryFluentInterface<T>(...)` HTTP-пира (только для
HTTP-транспорта; недоступно по WebSocket):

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

Каждый метод цепочки (`.cache()`, `.retry()`, `.timeout()`,
`.priority()`, `.dedupe()`, `.transform()`, `.fallback()`, …)
возвращает `ConfigurableProxy`; вызовите метод сервиса непосредственно на
возвращённом прокси для выполнения (не добавляйте `.api` после цепочки —
`.api` существует только на `FluentInterface` для вызовов без дополнительной
настройки; в строгом режиме TypeScript сузьте тип настроенного прокси или
используйте `QueryBuilder`). Настройка применяется только к этому конкретному вызову.

> Текучие примитивы (`FluentInterface`, `HttpCacheManager`,
> `RetryManager`, `QueryBuilder`, `CircuitBreakerOptions`,
> `CacheOptions`, `RetryOptions`) реэкспортируются из корня пакета
> и являются общими с `@omnitron-dev/netron-http-core`.

### Кэширование {#caching}

Кэширование обеспечивается классом `HttpCacheManager` текучего интерфейса,
а не middleware. Настраивайте его для каждого вызова через `.cache(...)`:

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

К пиру можно привязать общий экземпляр `HttpCacheManager`, чтобы каждый создаваемый
им текучий интерфейс использовал один и тот же кэш и статистику — а также чтобы вы
могли выполнять инвалидацию по **тегу** (форма вызова `invalidate()` с массивом
сопоставляет теги, а не ключи):

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **Примечание:** В `NetronClientOptions.http` (`createClient`) нет встроенных
> параметров кэширования (только `{ redirect?, retry?, maxRetries? }`); лишь
> в мультибэкенд-параметрах `HttpBackendOptions` сохранены неактивные устаревшие поля
> `caching`/`cacheTTL`/`batching`. Для кэширования ответов используйте текучий
> интерфейс (`HttpCacheManager`) или кэш запросов `netron-react` (см. [Кэширование](./caching.md)).

`LRUCache` (из `@omnitron-dev/netron-browser/utils`) — это универсальная
утилита ограниченного кэша, а не middleware для кэширования запросов.

### Повторные попытки и circuit breaker {#retry--circuit-breaking}

Метод `.retry(...)` текучего интерфейса принимает `RetryOptions` (политика `shouldRetry`
по умолчанию требует `idempotent: true` для HTTP `429`, а также для `408`, `5xx`,
сбросов соединения и таймаутов; без `idempotent: true` повторяются только ошибки до
установления соединения, такие как `ECONNREFUSED`/`ENOTFOUND`, причём
`TitanError.responseStatus` имеет приоритет над декодированными кодами).
`RetryManager` учитывает серверные интервалы `retryAfterMs` / `details.retryAfter`
(немедленно завершая вызов с ошибкой, если требуемое ожидание превышает `maxDelay`
или `2_147_483_647` мс), использует скользящее окно временных меток с единственной
полуоткрытой (half-open) проверкой для circuit breaker и изолирует исключения
наблюдателей, чтобы ошибки в обработчиках событий никогда не приводили к повторному
воспроизведению уже зафиксированного вызова:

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

Circuit breaker настраивается в `RetryManager` через `CircuitBreakerOptions`
и привязывается к пиру:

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

Когда circuit breaker разомкнут (open), вызовы немедленно завершаются с ошибкой
`TitanError` (`code: ErrorCode.SERVICE_UNAVAILABLE`, сообщение
`"Circuit breaker is open"`) до истечения периода восстановления (cooldown); после
него прерыватель переходит в состояние `half-open` и замыкается после
`successThreshold` последовательных успешных проверочных вызовов (по умолчанию `3`).
Отдельного класса `CircuitOpenError` не существует — проверяйте `e.code ===
ErrorCode.SERVICE_UNAVAILABLE`.

## Аутентификация {#authentication}

Реальный класс — это **`AuthenticationClient`** (из `@omnitron-dev/netron-browser`);
класса `AuthManager` не существует. Создайте экземпляр, привяжите его к клиенту
транспорта и управляйте им с помощью `setAuth()` / `clearAuth()` / `logout()`:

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
  / `MemoryTokenStorage` (по умолчанию) / `NoopTokenStorage` (для режима cookie).
- **Автообновление и изоляция сессий** — планирует обновление до истечения срока
  действия через `refreshConfig`; `refreshToken()` объединяет параллельные вызовы
  для одного refresh-токена и прерывает устаревшие обновления при смене сессии
  (`getSessionRevision()`).
- **Отслеживание области видимости (scope)** — `watchAuthScope(auth, onChange)`
  уведомляет владельцев кэша об изменении фактической учётной записи или прав,
  игнорируя рутинное обновление токена с той же областью видимости.
- **Межвкладочная синхронизация** — вход или выход в одной вкладке распространяется
  на все открытые вкладки (через событие `storage`).
- **Таймаут неактивности** — автоматический вызов `clearAuth()` через N мс без
  активности (`inactivityConfig`).
- **События** — `auth.on('authenticated' | 'token-refreshed' |
  'unauthenticated' | 'error' | 'inactivity', cb)`.

Текущий токен можно прочитать с помощью `auth.getToken()` (синхронно,
`string | undefined`), а статус проверить через `auth.isAuthenticated()`.
Полное описание — бэкенды хранения, передача токенов, режим cookie — см. в
разделе [Аутентификация](./auth.md).

## Мультибэкенд-клиент {#multi-backend-client}

Когда приложение взаимодействует с несколькими серверами Netron — например, с одним
для идентификации, с другим для медиафайлов и с третьим для аналитики — оберните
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

Строковый шаблон сопоставляется по префиксу, а не как glob-выражение; для более
сложных правил используйте `RegExp`. Вызов, не подходящий ни под одно правило,
направляется в `defaultBackend`, а не выбрасывает исключение. `MultiBackendClient`
и `BackendPool` также предоставляют `getQueryScopeRevision()` и
`onQueryScopeChange(listener)` — они автоматически отслеживают настроенные экземпляры
`AuthenticationClient` через `watchAuthScope` и увеличивают номер ревизии при
обновлении или удалении бэкендов. Чтобы приостановить новые вызовы к одному
именованному бэкенду, позволив текущим вызовам завершиться (без перенаправления
на другой бэкенд), установите `draining: true` в его конфигурации или вызовите
`client.setBackendDraining(name, true)` и проверяйте состояние через
`client.getBackendStatus(name)` (`BackendAdmission`: `{ draining, inFlight }`):
новые вызовы (включая ранее сохранённые прокси сервисов) немедленно отклоняются
с кодом `503` `SERVICE_UNAVAILABLE` (`details: { draining: true }`) и прекращают
HTTP-повторы аутентификации и сетевых запросов.

### Проверки состояния {#health-checks}

Параметры `enableHealthChecks` (по умолчанию выключено) и `healthCheckInterval`
(30 с) заставляют пул периодически опрашивать бэкенды. При этом маршрутизация
не переключается с нерабочего бэкенда — карты отказоустойчивости (failover) и
политики `onUnhealthy` нет; вызов к недоступному бэкенду завершается с ошибкой,
как и любой другой вызов.

→ Подробнее о маршрутизации, аутентификации по бэкендам и React-провайдере см. в
разделе [Мультибэкенд](./multi-backend.md).

## Ошибки {#errors}

Формат ошибок зависит от используемого транспортного уровня:

- **По умолчанию `HttpClient`** (`createClient({ transport: 'http' })`, `NetronReactClient({ transport: 'http' })` и HTTP `MultiBackendClient`) выбрасывает обычный `Error`, типизированный как интерфейс `HttpRefusalError` (`{ status?, code?, details?, retryAfterMs? }`, экспортируется только как тип — не класс времени выполнения) при отказах сервера, и обычный `Error` с `code: 'TIMEOUT'` или `code: 'NETWORK_ERROR'` при клиентских таймаутах и сетевых сбоях. Поверх HTTP RPC `code` представляет собой либо строковый HTTP-статус (`'404'`, `'401'`), либо бизнес-код `details.errorCode`.
- **Бинарный `WebSocketClient`** и более низкоуровневый fluent-интерфейс **`HttpRemotePeer` / `HttpConnection`** воссоздают экземпляры `TitanError` (с числовым `ErrorCode`) и выбрасывают `NetworkError` / `TimeoutError`.

Используйте `errorStatus(e)` из `@omnitron-dev/netron-browser/middleware` (или проверяйте `(e as HttpRefusalError).status` наряду с `e instanceof TitanError`), чтобы ваш код работал как с HTTP-, так и с WebSocket-транспортом:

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

→ Полный справочник кодов см. в разделах [Обработка ошибок](./errors.md) и [Titan / Каталог ошибок](../../titan/modules/errors-catalog.mdx).

## Подпути {#subpaths}

| Подпуть | Содержимое |
| ------- | ---------- |
| `@omnitron-dev/netron-browser` | Всё содержимое, включая `AuthenticationClient`, хранилище токенов и транспортные хелперы, `ConnectionManager` (`ConnectionManagerState`, `ManagedConnectionState`, `DEFAULT_CONNECTION_MANAGER_CONFIG` для управления жизненным циклом и переподключением пула WebSocket), `LeaderStatus` и `calculateBackoff` |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `HttpRefusalError`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | Только `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | Только `WebSocketClient` |
| `@omnitron-dev/netron-browser/client/backend` | Только `BackendClient` (динамически загружает только настроенный транспорт при первом вызове `connect()`/`invoke()`) |
| `@omnitron-dev/netron-browser/client/multi-backend` | `MultiBackendClient`, `createMultiBackendClient`, `MultiBackendClientEvent` (загружает только нужные транспорты по требованию) |
| `@omnitron-dev/netron-browser/middleware` | Все встроенные middleware |
| `@omnitron-dev/netron-browser/packet` | Хелперы бинарного формата (редко используются напрямую) |
| `@omnitron-dev/netron-browser/errors` | Зеркало иерархии `TitanError` |
| `@omnitron-dev/netron-browser/utils` | Разбор URL, нормализация заголовков, `LRUCache`, `calculateBackoff(attempt, baseDelay?, maxDelay?)` |
| `@omnitron-dev/netron-browser/types` | Все публичные типы (включая `BackendAdmission`) |

Подпутей `/core`, `/core-tasks`, `/transport` или `/routing` не существует — эти
строки описывали структуру, которой у пакета нет, и импорт по любому из них
завершится ошибкой разрешения модуля. То, что они обозначали, находится в корне
пакета или в `/client`. `AuthenticationClient` также находится в корне, а не по
подпути `/auth`.

## Характеристики производительности {#performance-characteristics}

| Операция | Затраты |
| -------- | ------- |
| HTTP RPC по локальной сети | 0,5–2 мс |
| WebSocket RPC после подключения | 0,1–0,5 мс |
| Холодное переподключение WS | 100 мс – 1 с (зависит от backoff) |
| Кэшированный вызов (попадание в LRU) | ~0,01 мс (без обращения к сети) |
| Накладные расходы middleware на вызов | ~0,05 мс на каждое зарегистрированное middleware |
| Обращение через прокси | ~0,01 мс на чтение свойства |

Размер бандла: ~20–30 кБ в gzip для корневого импорта. Импорт через подпути
позволяет включить в сборку только используемый транспорт (только HTTP: ~12 кБ).

## Примеры {#examples}

Файл `packages/netron-browser/examples/readable-stream-example.ts` демонстрирует
потребление бинарного WebSocket-потока `ReadableStream`; рецепты работы с HTTP,
аутентификацией и маршрутизацией см. в разделах [Транспорты](./transports.md),
[Аутентификация](./auth.md), [Мультибэкенд](./multi-backend.md) и
[Middleware](./middleware.md).

## Лучшие практики {#best-practices}

- **Используйте сервисные прокси, а не сырой `invoke`.** Типы передаются
  сквозным образом, а рефакторинг остаётся безопасным.
- **Один клиент на бэкенд.** Не пересоздавайте клиент при каждом рендере —
  относитесь к нему как к долгоживущему синглтону.
- **Подключайте `AuthenticationClient` один раз.** Межвкладочная синхронизация
  требует единого экземпляра для обмена состоянием через событие `storage`.
- **Кэшируйте идемпотентные чтения, а не записи.** Мутации должны
  инвалидировать кэш по тегу, а не кэшироваться.
- **Circuit breaker перед повторами.** `RetryManager`, настроенный с
  `circuitBreaker`, проверяет предохранитель перед каждой попыткой, поэтому
  сработавший circuit breaker не даёт циклу повторов перегружать упавший
  бэкенд.
- **Задавайте `timeout` явно.** В `HttpClient` по умолчанию `timeout` равен
  `30_000` мс, и при таймауте или транспортных отказах он отклоняет промис
  обычным `Error` (`code: 'TIMEOUT'`) или `HttpRefusalError` (`WebSocketClient` и
  `HttpRemotePeer` воссоздают `TitanError` / `TimeoutError`); настраивайте
  таймауты для каждого эндпоинта, чтобы поведение клиента оставалось
  предсказуемым.
- **Ограничивайте число переподключений.** `maxReconnectAttempts` не позволяет
  вкладкам бесконечно пытаться подключиться при постоянном сбое.

## Антипаттерны {#anti-patterns}

- **Хранение токенов одновременно в cookie и `localStorage`.** Выберите что-то
  одно. Для межсайтовых сценариев лучше подходят HttpOnly-cookie; для
  односайтовых приложений — `localStorage` + `AuthenticationClient`.
- **Создание нового клиента на каждый вызов.** Это обесценивает кэширование,
  ломает переподключение WebSocket и расходует соединения впустую.
- **Общий перехват `Error`.** Потеря типизированных кодов или HTTP-статусов
  скрывает диагностируемые сбои; проверяйте `instanceof TitanError` (а при
  прямых вызовах `HttpClient` — `errorStatus(e)` / `HttpRefusalError`).
- **Совмещение опции `retry` у `HttpClient` с fluent-вызовом `.retry(...)`.**
  Двойные повторы многократно увеличивают нагрузку при сбоях; выберите один
  уровень.
- **`maxReconnectAttempts: Infinity`.** При действительно упавшем сервере
  каждая вкладка будет держать открытые попытки подключения бесконечно.

## Смотрите также {#see-also}

- [netron-react](./react.md) — React-хуки на базе этого клиента
- [Titan / Netron](../../titan/netron.md) — серверная сторона
- [Titan / Каталог ошибок](../../titan/modules/errors-catalog.mdx) — типизированные ошибки
- [Prism](../prism/index.md) — UI-компоненты для работы с этим клиентом
