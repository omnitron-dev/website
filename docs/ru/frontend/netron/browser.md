---
sidebar_position: 3
id: "ru/frontend/netron/browser"
slug: "/ru/docs/frontend/netron/browser"
title: "Браузерный клиент netron-browser"
description: "Оптимизированный для браузера RPC-клиент Netron — HTTP, WebSocket и работа с несколькими бэкендами."
locale: "ru"
canonicalId: "frontend/netron/browser"
canonicalSha256: "793f21b5d952d238"
---

# Браузерный клиент netron-browser {#netron-browser}

`@omnitron-dev/netron-browser` — это **независимый от фреймворков браузерный RPC-клиент** для сервисов Titan. Он поддерживает два транспорта (HTTP + WebSocket), типобезопасные прокси-объекты сервисов, конвейер промежуточного ПО (аутентификация / логирование / замер времени / преобразование ошибок / CSRF), опциональный текучий HTTP-интерфейс (fluent interface) для кэширования, повторных попыток и автоматического прерывания цепи (circuit breaking), клиент `AuthenticationClient` с синхронизацией между вкладками, а также пул для работы с несколькими бэкендами при взаимодействии более чем с одним сервером Netron.

> **Работает с любым фронтендом.** Vanilla JS, Vue, Svelte, Solid, Angular, Lit, React, Web Workers, рендереры Electron — везде, где можно выполнить `import` ES-модуля. Пакет не привязан к React. Описание специфичных для React хуков, провайдеров и интеграции с кэшем см. в разделе [netron-react](./react.md) — это **опциональный** слой поверх данного пакета.
>
> **Серверная часть** находится внутри Titan в пакете `@omnitron-dev/titan/netron` (со всеми четырьмя транспортами). Используйте этот клиент в паре с данным сервером.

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

> Кэширование, расширенные повторные попытки и автоматическое прерывание цепи (circuit breaking) **не** входят в конвейер вызова — они реализованы в опциональном [текучем HTTP-интерфейсе](#fluent-http-interface--caching-retry-circuit-breaking), доступном через `peer.queryFluentInterface(...)`.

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

По умолчанию `createClient` выбирает HTTP. Для бинарного слушателя Netron выберите `'websocket'`. В обоих случаях передавайте абсолютный базовый URL.

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

Прямой HTTP-клиент повторяет запрос при сетевом сбое только в том случае, если повторные попытки включены на уровне клиента и в данном вызове указано `idempotent: true`. Отмена запроса и истечение крайнего срока (deadline) завершают вызов. Когда сервер отвечает кодом HTTP `429` или `503`, `HttpClient` принимает нескоррелированные отказы шлюза (`{ success: false, error: { code, message, details? } }` без `id`/`data`/`result`), разбирает числовые заголовки `Retry-After` или заголовки в формате даты RFC UTC и добавляет поле `retryAfterMs?: number` к выбрасываемому исключению `HttpRefusalError` (не задаётся, если заголовок `Retry-After` отсутствует или некорректен); смешанные RPC-конверты (например, плоский формат Titan `error: true` в сочетании с `id`, `success`, `data` или `result`) отклоняются с ошибкой `InvalidResponseError`. Как `HttpClient`, так и `WebSocketClient` фиксируют текущую ревизию сессии `AuthenticationClient` перед `PRE_REQUEST` и прерывают выполнение с ошибкой `DOMException('Session changed', 'AbortError')`, если сессия изменилась до отправки запроса. При переподключении WebSocket открывается новое соединение; вызовы, всё ещё ожидающие ответа на закрытом сокете, завершаются с ошибкой.

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

Сведения о формате передачи по сети, рукопожатии, событиях переподключения и политиках повторных попыток см. в разделе [Транспорты](./transports.md). О кэшировании и дедупликации отдельных чтений см. раздел [Текучий HTTP-интерфейс](#fluent-http-interface--caching-retry-circuit-breaking).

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

Этот прокси представляет собой объект `Proxy`, который преобразует любое обращение к свойству в RPC-вызов к указанному сервису. Генерация кода не требуется — достаточно общего файла `.d.ts`.

Чтобы не дублировать строковые имена сервисов и обобщённые типы на сервере и клиенте, передавайте общий дескриптор `ServiceDescriptor.of<T>(name, version?)` из `@omnitron-dev/netron-protocol` напрямую в `client.service(desc)` или `client.invoke(desc, method, args)`:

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

Полезно для создания универсальных пользовательских интерфейсов, которые инспектируют сервис во время выполнения.

## Конвейер промежуточного ПО {#middleware-pipeline}

Промежуточное ПО (middleware) выполняется вокруг каждого вызова. Предусмотрены три этапа:

```mermaid
flowchart LR
  In[Invoke] --> Pre[pre-request stage]
  Pre --> Send[send to transport]
  Send --> Post[post-response stage]
  Post --> Out[Return value]
  Send -. throws .-> Err[error stage]
  Err --> Out
```

У каждого элемента промежуточного ПО есть параметр `priority` — обработчики с меньшим значением выполняются первыми в пределах своего этапа.

### Встроенное промежуточное ПО {#built-in-middleware}

Всё встроенное промежуточное ПО представлено **фабричными функциями** (`create*`):

| Промежуточное ПО | Этап | Назначение |
| ---------- | ----- | ------- |
| `createAuthMiddleware` | pre | Добавление заголовка `Authorization: Bearer ...` от поставщика токенов |
| `createLoggingMiddleware` | pre + post + error | Структурированное логирование запросов и ответов |
| `createTimingMiddleware` | pre + post | Метрики длительности каждого вызова |
| `createErrorTransformMiddleware` | error | Нормализация транспортных ошибок к единому виду |
| `createCsrfMiddleware` | pre | Добавление заголовка CSRF double-submit (режим cookie) |

> В этом слое **нет** промежуточного ПО для повторных попыток, кэширования или автоматического прерывания цепи (circuit breaker). Повторные попытки настраиваются параметром `HttpClient`; кэширование и прерывание цепи реализованы в [текучем HTTP-интерфейсе](#fluent-http-interface--caching-retry-circuit-breaking). См. [Промежуточное ПО → Что не является промежуточным ПО](./middleware.md#not-middleware).

> `createClient(...)` возвращает `NetronClient`, у которого **нет** метода `.use()`. Регистрируйте промежуточное ПО непосредственно в `HttpClient` или `WebSocketClient`.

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

### Пользовательское промежуточное ПО {#custom-middleware}

Промежуточное ПО — это обычная функция `(ctx, next) => Promise<void>`; регистрируйте её с помощью `http.use(fn, config?, stage?)` (или `ws.use(...)`):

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

Полную структуру контекста, описание этапов и правила регистрации см. в разделе [Промежуточное ПО](./middleware.md).

## Текучий HTTP-интерфейс — кэширование, повторные попытки, прерывание цепи {#fluent-http-interface--caching-retry-circuit-breaking}

Для вызовов по транспорту HTTP вы можете задействовать **текучий интерфейс** (fluent interface), который добавляет кэширование, повторные попытки, дедупликацию, таймауты и другие возможности для каждого отдельного вызова — не затрагивая конвейер промежуточного ПО. Доступ к нему осуществляется через метод `queryFluentInterface<T>(...)` HTTP-пира (только для транспорта HTTP; по WebSocket не поддерживается):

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

Каждый метод цепочки (`.cache()`, `.retry()`, `.timeout()`, `.priority()`, `.dedupe()`, `.transform()`, `.fallback()`, …) возвращает настраиваемый прокси; для выполнения обратитесь к методу через `.api` (или вызовите его напрямую на прокси). Конфигурация применяется к этому единственному вызову.

> Примитивы текучего интерфейса (`FluentInterface`, `HttpCacheManager`, `RetryManager`, `QueryBuilder`, `CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`) реэкспортируются из корня пакета и используются совместно с `@omnitron-dev/netron-http-core`.

### Кэширование {#caching}

Кэширование обеспечивается менеджером `HttpCacheManager` текучего интерфейса, а не промежуточным ПО. Настраивайте его для каждого вызова с помощью `.cache(...)`:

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

К пиру можно привязать общий экземпляр `HttpCacheManager`, чтобы каждый создаваемый им текучий интерфейс использовал один и тот же кэш и статистику — а также чтобы вы могли выполнять инвалидацию по **тегам** (форма `invalidate()` с массивом сопоставляет теги, а не ключи):

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **Примечание:** параметры `http.caching` и `http.cacheTTL` функции `createClient` в настоящее время неактивны — базовый `HttpClient` не выполняет кэширование. Для кэширования ответов используйте текучий интерфейс (или кэш запросов netron-react — см. [Кэширование](./caching.md)).

`LRUCache` (из `@omnitron-dev/netron-browser/utils`) — это универсальная утилита ограниченного кэша, а не промежуточное ПО для кэширования запросов.

### Повторные попытки и прерывание цепи {#retry--circuit-breaking}

Метод `.retry(...)` текучего интерфейса принимает `RetryOptions` (политика `shouldRetry` по умолчанию требует `idempotent: true` для HTTP `429`, а также `408`, `5xx`, сбросов соединения и таймаутов; без `idempotent: true` повторяются только сбои до установки соединения, такие как `ECONNREFUSED`/`ENOTFOUND`, причём `TitanError.responseStatus` имеет приоритет над декодированными кодами). `RetryManager` учитывает серверные интервалы `retryAfterMs` / `details.retryAfter` (немедленно завершаясь ошибкой, если требуемое ожидание превышает `maxDelay` или `2_147_483_647` мс), использует скользящее временное окно с одной полуоткрытой (half-open) проверкой для прерывания цепи и изолирует исключения наблюдателей, чтобы ошибки в обработчиках событий никогда не приводили к повторному выполнению уже отправленного вызова:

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

Прерывание цепи (circuit breaking) настраивается в `RetryManager` через `CircuitBreakerOptions` и привязывается к пиру:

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

Когда прерыватель разомкнут, вызовы немедленно завершаются ошибкой `TitanError` (`code: ErrorCode.SERVICE_UNAVAILABLE`, сообщение `"Circuit breaker is open"`), пока не истечёт период восстановления (cooldown); после его истечения выполняется один пробный запрос, и при успехе прерыватель замыкается. Отдельного класса `CircuitOpenError` нет — проверяйте `e.code === ErrorCode.SERVICE_UNAVAILABLE`.

## Аутентификация {#authentication}

Реальным классом является **`AuthenticationClient`** (из `@omnitron-dev/netron-browser`) — класса `AuthManager` не существует. Создайте экземпляр, привяжите его к транспортному клиенту, затем управляйте им с помощью `setAuth()` / `clearAuth()` / `logout()`:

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

- **Хранение токенов** — `LocalTokenStorage` / `SessionTokenStorage` / `MemoryTokenStorage` (по умолчанию) / `NoopTokenStorage` (режим cookie).
- **Автообновление и изоляция сессий** — планирует обновление до истечения срока действия через `refreshConfig`; `refreshToken()` объединяет параллельные вызовы для одного и того же refresh-токена и отменяет устаревшие обновления при смене сессии (`getSessionRevision()`).
- **Отслеживание области действия (scope)** — `watchAuthScope(auth, onChange)` уведомляет владельцев кэша об изменении фактической личности или прав, игнорируя рутинные обновления в пределах той же области.
- **Синхронизация между вкладками** — вход или выход в одной вкладке распространяется на все открытые вкладки (через событие `storage`).
- **Таймаут неактивности** — автоматический вызов `clearAuth()` через N мс бездействия (`inactivityConfig`).
- **События** — `auth.on('authenticated' | 'token-refreshed' | 'unauthenticated' | 'error' | 'inactivity', cb)`.

Получить текущий токен можно через `auth.getToken()` (синхронно, `string | undefined`), а проверить статус — через `auth.isAuthenticated()`. Полный справочник — бэкенды хранения, транспорты токенов, режим cookie — см. в разделе [Аутентификация](./auth.md).

## Клиент для нескольких бэкендов {#multi-backend-client}

Когда приложение взаимодействует с несколькими серверами Netron — например, с одним для идентификации, с другим для медиафайлов, с третьим для аналитики — оберните каждый в `BackendClient` и объедините их в пул:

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

Строковый шаблон выполняет сопоставление по префиксу, а не как glob-шаблон; для более сложных правил используйте `RegExp`. Вызов, не подходящий ни под одно правило, направляется в `defaultBackend`, а не выбрасывает ошибку. `MultiBackendClient` и `BackendPool` также предоставляют методы `getQueryScopeRevision()` и `onQueryScopeChange(listener)` — они автоматически отслеживают настроенные экземпляры `AuthenticationClient` через `watchAuthScope` и увеличивают ревизию при обновлении или удалении бэкендов. Чтобы приостановить новые вызовы к одному именованному бэкенду, позволив уже выполняющимся вызовам завершиться (без перенаправления на другой бэкенд), установите `draining: true` в его конфигурации или вызовите `client.setBackendDraining(name, true)` и проверяйте состояние через `client.getBackendStatus(name)` (`BackendAdmission`: `{ draining, inFlight }`): новые вызовы (включая ранее сохранённые прокси сервисов) немедленно отклоняются с кодом `503` `SERVICE_UNAVAILABLE` (`details: { draining: true }`) и прекращают повторные HTTP-попытки аутентификации и сети.

### Проверки работоспособности {#health-checks}

Параметры `enableHealthChecks` (по умолчанию выключены) и `healthCheckInterval` (30 с) заставляют пул периодически опрашивать свои бэкенды. При отказе одного из них перенаправления на другие бэкенды не происходит — карты аварийного переключения (failover map) и политики `onUnhealthy` нет; вызов к неработающему бэкенду завершается с ошибкой так же, как и любой другой вызов.

→ Подробнее о маршрутизации, аутентификации для отдельных бэкендов и React-провайдере см. в разделе [Работа с несколькими бэкендами](./multi-backend.md).

## Ошибки {#errors}

Подклассы `TitanError` с серверной стороны приходят на клиент в виде того же самого класса — сетевой формат сохраняет имя конструктора и `code`:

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

→ Полный справочник кодов см. в разделе [Titan / Каталог ошибок](../../titan/modules/errors-catalog.mdx).

## Подпути {#subpaths}

| Подпуть | Содержимое |
| ------- | ---------- |
| `@omnitron-dev/netron-browser` | Всё содержимое, включая `AuthenticationClient`, вспомогательные средства хранения токенов и транспорта, `ConnectionManager` (`ConnectionManagerState`, `ManagedConnectionState`, `DEFAULT_CONNECTION_MANAGER_CONFIG` для управления жизненным циклом и переподключением пула WebSocket-соединений) и `calculateBackoff` |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `HttpRefusalError`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | Только `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | Только `WebSocketClient` |
| `@omnitron-dev/netron-browser/client/backend` | Только `BackendClient` (динамически загружает только настроенный транспорт при первом вызове `connect()`/`invoke()`) |
| `@omnitron-dev/netron-browser/client/multi-backend` | `MultiBackendClient`, `createMultiBackendClient`, `MultiBackendClientEvent` (загружает только необходимые транспорты по требованию) |
| `@omnitron-dev/netron-browser/middleware` | Все встроенные middleware |
| `@omnitron-dev/netron-browser/packet` | Вспомогательные средства для сетевого формата (редко используются напрямую) |
| `@omnitron-dev/netron-browser/errors` | Зеркало иерархии `TitanError` |
| `@omnitron-dev/netron-browser/utils` | Разбор URL, нормализация заголовков, `LRUCache`, `calculateBackoff(attempt, baseDelay?, maxDelay?)` |
| `@omnitron-dev/netron-browser/types` | Все публичные типы (включая `BackendAdmission`, `LeaderStatus`) |

Подпутей `/core`, `/core-tasks`, `/transport` или `/routing` не существует — эти строки описывали структуру, которой в пакете нет, и импорт по любому из этих путей завершится ошибкой разрешения модуля. То, на что они ссылались, находится в корне пакета или в `/client`. `AuthenticationClient` также расположен в корне, а не в подпути `/auth`.

## Характеристики производительности {#performance-characteristics}

| Операция | Затраты |
| -------- | ------- |
| HTTP RPC по локальной сети | 0,5–2 мс |
| WebSocket RPC после подключения | 0,1–0,5 мс |
| Холодное переподключение WS | 100 мс – 1 с (зависит от задержки backoff) |
| Кэшированный вызов (попадание в LRU) | ~0,01 мс (без сети) |
| Накладные расходы middleware на вызов | ~0,05 мс на каждое зарегистрированное middleware |
| Доступ через Proxy | ~0,01 мс на чтение свойства |

Размер бандла: ~20–30 КБ после сжатия gzip для корневого импорта. Импорты подпутей позволяют включать только используемый вами транспорт (только HTTP: ~12 КБ).

## Примеры {#examples}

В пакете поставляются готовые к запуску примеры в `packages/netron-browser/examples/`, охватывающие:

- Базовое использование HTTP
- Подписки WebSocket
- Сценарий аутентификации
- Маршрутизация между несколькими бэкендами
- Пользовательские middleware

## Лучшие практики {#best-practices}

- **Используйте прокси сервисов, а не прямой вызов `invoke`.** Типы передаются сквозным образом, а рефакторинг остаётся безопасным.
- **Один клиент на бэкенд.** Не пересоздавайте клиент при каждом рендере — относитесь к нему как к долгоживущему синглтону.
- **Подключайте `AuthenticationClient` один раз.** Синхронизация между вкладками требует наличия одного экземпляра для обмена состоянием через событие `storage`.
- **Кэшируйте идемпотентные операции чтения, а не записи.** Мутации должны выполнять инвалидацию по тегу, а не кэшироваться.
- **Предохранитель (circuit breaker) перед повторной попыткой.** Экземпляр `RetryManager`, настроенный с `circuitBreaker`, проверяет состояние предохранителя перед каждой попыткой, поэтому сработавший предохранитель не даёт циклу повторов перегружать неработающий бэкенд.
- **Задавайте `timeout`** явно. В браузерном fetch по умолчанию фактически нет тайм-аута; выводите превышение времени как `TimeoutError` для предсказуемого UX на клиенте.
- **Ограничивайте число переподключений.** Параметр `maxReconnectAttempts` не даёт вкладкам бесконечно пытаться подключиться при постоянной недоступности сервера.

## Антипаттерны {#anti-patterns}

- **Хранение токенов в cookies + localStorage.** Выберите что-то одно. Для межсайтовых контекстов лучше подходят HttpOnly cookies; для односайтовых приложений — localStorage + `AuthenticationClient`.
- **Создание нового клиента на каждый вызов.** Сводит на нет кэширование, ломает переподключение WS и расходует соединения впустую.
- **Общий перехват `Error`.** Вы теряете типизированный `code`; всегда проверяйте `instanceof TitanError`.
- **Совмещение опции `retry` у `HttpClient` с цепочным вызовом `.retry(...)`.** Двойные повторы усиливают нагрузку при сбоях; выберите один уровень.
- **`maxReconnectAttempts: Infinity`.** При действительно упавшем сервере в каждой вкладке бесконечно остаются открытые попытки подключения.

## Смотрите также {#see-also}

- [netron-react](./react.md) — React-хуки, построенные на базе этого клиента
- [Titan / Netron](../../titan/netron.md) — серверная часть
- [Titan / Каталог ошибок](../../titan/modules/errors-catalog.mdx) — типизированные ошибки
- [Prism](../prism/index.md) — UI-компоненты, работающие в связке с этим клиентом
