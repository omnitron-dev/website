---
sidebar_position: 3
id: "ru/frontend/netron/browser"
slug: "/ru/docs/frontend/netron/browser"
title: "Браузерный клиент netron-browser"
description: "Оптимизированный для браузера RPC-клиент Netron — HTTP / WebSocket / мультибэкенд."
locale: "ru"
canonicalId: "frontend/netron/browser"
canonicalSha256: "532689123ac67d99"
---

# Браузерный клиент netron-browser {#netron-browser}

`@omnitron-dev/netron-browser` — это **не зависящий от фреймворка браузерный RPC-клиент** для сервисов Titan. Он включает двойной транспорт (HTTP + WebSocket), типобезопасные прокси сервисов, конвейер middleware (аутентификация / логирование / замер времени / преобразование ошибок / CSRF), опциональный fluent-интерфейс HTTP для кэширования, повторных попыток и circuit breaker, клиент `AuthenticationClient` с синхронизацией между вкладками и пул мультибэкендов для работы с несколькими серверами Netron.

> **Работает с любым фронтендом.** Vanilla JS, Vue, Svelte, Solid,
> Angular, Lit, React, Web Workers, рендереры Electron —
> везде, где можно выполнить `import` ES-модуля. Без привязки к React.
> Для хуков, провайдеров и интеграции с кэшем под React обратитесь к
> [netron-react](./react.md) — это **опциональный** слой поверх
> данного пакета.
>
> **Серверная часть** находится внутри Titan в
> `@omnitron-dev/titan/netron` (со всеми четырьмя транспортами). Используйте
> этот клиент в паре с данным сервером.

Проверено по `packages/netron-browser/src/`.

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

> Кэширование, расширенные повторные попытки и circuit breaker **не входят** в
> конвейер вызовов — они расположены в опциональном [fluent-интерфейсе
> HTTP](#fluent-http-interface--caching-retry-circuit-breaking),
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

`createClient` по умолчанию выбирает HTTP. Выберите `'websocket'` для бинарного
обработчика Netron. В обоих случаях укажите абсолютный базовый URL.

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

Прямой HTTP-клиент повторяет сетевой сбой только в том случае, если повторные попытки включены для клиента и в конкретном вызове указано `idempotent: true`. Отмена и истечение срока действия (`deadline`) завершают вызов. Когда сервер отвечает HTTP `429` или `503`, `HttpClient` принимает некоррелированные отказы шлюза (`{ success: false, error: { code, message, details? } }` без `id`/`data`/`result`), разбирает числовые заголовки `Retry-After` или заголовки в формате даты RFC UTC и прикрепляет `retryAfterMs?: number` к выбрасываемому исключению `HttpRefusalError` (не задаётся, если `Retry-After` отсутствует или некорректен); смешанные RPC-конверты (например, плоский формат Titan `error: true` в сочетании с `id`, `success`, `data` или `result`) отклоняются с ошибкой `InvalidResponseError`. И `HttpClient`, и `WebSocketClient` фиксируют текущую ревизию сессии `AuthenticationClient` до этапа `PRE_REQUEST` и прерывают выполнение с `DOMException('Session changed', 'AbortError')`, если сессия изменилась до передачи запроса. Переподключение WebSocket открывает новое соединение; вызовы, всё ещё ожидающие ответа на закрытом сокете, отклоняются.

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

Подробности о формате передачи по сети, рукопожатии, событиях переподключения и политиках повторных попыток смотрите в разделе [Транспорты](./transports.md). О кэшировании и дедупликации на уровне отдельных чтений читайте в разделе [fluent-интерфейс HTTP](#fluent-http-interface--caching-retry-circuit-breaking).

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

Прокси представляет собой `Proxy`, который преобразует обращение к любому свойству в RPC-вызов `invoke(...)`, возвращающий `Promise` к указанному сервису (он не возвращает `AsyncIterable` — для серверных подписок поверх WebSocket используйте `WebSocketClient.runTask(CORE_TASK_SUBSCRIBE, ...)`, `WebSocketPeer` или `useSubscription` из `@omnitron-dev/netron-react`). Генерация кода не требуется — достаточно вашего общего `.d.ts`.

Чтобы не дублировать строковые имена сервисов и дженерики на сервере и клиенте, передавайте общий `ServiceDescriptor.of<T>(name, version?)` из `@omnitron-dev/netron-protocol` напрямую в `client.service(desc)` или `client.invoke(desc, method, args)`:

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

Полезно для создания универсальных пользовательских интерфейсов, которые инспектируют сервис во время выполнения.

## Конвейер middleware {#middleware-pipeline}

Middleware выполняется вокруг каждого вызова. Три этапа:

```mermaid
flowchart LR
  In[Invoke] --> Pre[pre-request stage]
  Pre --> Send[send to transport]
  Send --> Post[post-response stage]
  Post --> Out[Return value]
  Send -. throws .-> Err[error stage]
  Err --> Out
```

У каждого middleware есть `priority` — меньшее значение выполняется раньше в пределах своего этапа.

### Встроенные middleware {#built-in-middleware}

Все встроенные middleware являются **фабричными функциями** (`create*`):

| Middleware | Этап | Назначение |
| ---------- | ---- | ---------- |
| `createAuthMiddleware` | pre | Добавление `Authorization: Bearer ...` от провайдера токенов |
| `createLoggingMiddleware` | pre + post + error | Структурированное логирование запросов и ответов |
| `createTimingMiddleware` | pre + post | Метрики длительности по каждому вызову |
| `createErrorTransformMiddleware` | error | Нормализация транспортных ошибок к единому виду |
| `createCsrfMiddleware` | pre | Добавление заголовка двойной отправки CSRF (режим cookie) |

> Middleware для повторных попыток, кэша или circuit breaker **не существует**.
> Повторные попытки — это параметр `HttpClient`; кэширование и circuit breaker
> находятся во [fluent-интерфейсе
> HTTP](#fluent-http-interface--caching-retry-circuit-breaking).
> См. [Middleware → Что не является middleware](./middleware.md#not-middleware).

> `createClient(...)` возвращает `NetronClient`, у которого **нет** метода `.use()`.
> Регистрируйте middleware напрямую в `HttpClient` или `WebSocketClient`.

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

Полную структуру контекста, этапы и правила регистрации смотрите в разделе [Middleware](./middleware.md).

## Fluent-интерфейс HTTP — кэширование, повторы, circuit breaker {#fluent-http-interface--caching-retry-circuit-breaking}

Для вызовов через HTTP-транспорт вы можете подключить **fluent-интерфейс**,
который добавляет кэширование на уровне отдельного вызова, повторные попытки, дедупликацию, таймаут и
другие возможности — не затрагивая конвейер middleware. Он доступен
через `queryFluentInterface<T>(...)` HTTP-пира (только для HTTP-транспорта;
недоступен поверх WebSocket):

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

Каждый цепочечный метод (`.cache()`, `.retry()`, `.timeout()`,
`.priority()`, `.dedupe()`, `.transform()`, `.fallback()`, …)
возвращает настраиваемый прокси; обратитесь к методу через `.api`
(или вызовите его напрямую на прокси) для выполнения. Настройка
применяется к этому единственному вызову.

> Примитивы fluent-интерфейса (`FluentInterface`, `HttpCacheManager`,
> `RetryManager`, `QueryBuilder`, `CircuitBreakerOptions`,
> `CacheOptions`, `RetryOptions`) реэкспортируются из корня
> пакета и разделяются с `@omnitron-dev/netron-http-core`.

### Кэширование {#caching}

Кэширование обеспечивается классом `HttpCacheManager` из fluent-интерфейса,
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
  .api.findById('u_42');

// Invalidate by cache-key pattern (string = exact/prefix, or a RegExp):
users.invalidate('user:u_42*');
users.clearCache();
```

К пиру можно прикрепить общий `HttpCacheManager`, чтобы каждый
создаваемый им fluent-интерфейс использовал единый кэш и статистику — а также
чтобы вы могли инвалидировать записи по **тегу** (аргумент-массив в `invalidate()`
сопоставляется с тегами, а не с ключами):

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **Примечание:** В `NetronClientOptions.http` (`createClient`) нет встроенных
> параметров кэширования (только `{ redirect?, retry?, maxRetries? }`); лишь в мультибэкендном
> `HttpBackendOptions` сохраняются неактивные устаревшие поля `caching`/`cacheTTL`/`batching`.
> Для кэширования ответов используйте fluent-интерфейс (`HttpCacheManager`) или кэш запросов
> `netron-react` (см. [Кэширование](./caching.md)).

`LRUCache` (из `@omnitron-dev/netron-browser/utils`) — это
универсальная утилита ограниченного кэша, а не middleware кэширования
запросов.

### Повторные попытки и circuit breaker {#retry--circuit-breaking}

Метод `.retry(...)` fluent-интерфейса принимает `RetryOptions` (по умолчанию `shouldRetry`
требует `idempotent: true` для HTTP `429`, а также `408`, `5xx`, сбросов соединения и
таймаутов; без `idempotent: true` повторяются только ошибки до установки соединения вроде `ECONNREFUSED`/`ENOTFOUND`, а `TitanError.responseStatus` имеет приоритет
над декодированными кодами). `RetryManager` учитывает серверные окна `retryAfterMs` /
`details.retryAfter` (немедленно завершая вызов ошибкой, если требуемое ожидание превышает
`maxDelay` или `2_147_483_647` мс), использует скользящее временное окно с
одиночной полуоткрытой проверкой (half-open probe) для circuit breaker и изолирует исключения наблюдателей,
чтобы ошибки в обработчиках никогда не приводили к повторному выполнению уже подтверждённого вызова:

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

Circuit breaker настраивается в `RetryManager` через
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

Когда предохранитель (circuit breaker) разомкнут, вызовы немедленно завершаются ошибкой `TitanError`
(`code: ErrorCode.SERVICE_UNAVAILABLE`, сообщение
`"Circuit breaker is open"`), пока не истечёт период охлаждения (cooldown); после
охлаждения выполняется один пробный запрос, и успех замыкает предохранитель. Отдельного класса
`CircuitOpenError` нет — проверяйте `e.code === ErrorCode.SERVICE_UNAVAILABLE`.

## Аутентификация {#authentication}

Настоящий класс называется **`AuthenticationClient`** (из
`@omnitron-dev/netron-browser`) — класса `AuthManager` не существует.
Создайте экземпляр, прикрепите его к транспортному клиенту и управляйте им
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

Возможности `AuthenticationClient`:

- **Хранение токенов** — `LocalTokenStorage` / `SessionTokenStorage`
  / `MemoryTokenStorage` (по умолчанию) / `NoopTokenStorage` (режим
  cookie).
- **Автообновление и изоляция сессий** — планирует обновление до истечения срока через
  `refreshConfig`; `refreshToken()` объединяет параллельные вызовы по одному refresh-токену и прерывает
  устаревшие обновления при смене сессии (`getSessionRevision()`).
- **Отслеживание области видимости (scope)** — `watchAuthScope(auth, onChange)` уведомляет владельцев кэша
  об изменении эффективной идентичности или прав, игнорируя рутинные
  обновления в рамках той же области.
- **Синхронизация между вкладками** — вход и выход в одной вкладке распространяются
  на все открытые вкладки (через событие `storage`).
- **Таймаут неактивности** — автоматический вызов `clearAuth()` после N мс отсутствия
  активности (`inactivityConfig`).
- **События** — `auth.on('authenticated' | 'token-refreshed' | 'unauthenticated' | 'error' | 'inactivity', cb)`.

Считывайте текущий токен с помощью `auth.getToken()` (синхронно,
`string | undefined`) и проверяйте статус через
`auth.isAuthenticated()`. Полный справочник — бэкенды хранения,
транспорты токенов, режим cookie — смотрите в разделе
[Аутентификация](./auth.md).

## Мультибэкендный клиент {#multi-backend-client}

Когда приложение взаимодействует с несколькими серверами Netron — например, одним для
идентификации, другим для медиа и третьим для аналитики — оберните каждый в
`BackendClient` и объедините их в пул:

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

Строковый шаблон сопоставляется по префиксу, а не как glob; для более сложной логики
используйте `RegExp`. Вызов, не подходящий ни под одно правило, направляется в
`defaultBackend`, а не выбрасывает ошибку. `MultiBackendClient` и `BackendPool`
также предоставляют `getQueryScopeRevision()` и `onQueryScopeChange(listener)` — они
автоматически отслеживают настроенные экземпляры `AuthenticationClient` через
`watchAuthScope` и увеличивают ревизию при обновлении или удалении бэкендов. Чтобы приостановить отправку новых вызовов к одному из именованных бэкендов, позволив выполняющимся запросам завершиться (никогда не перенаправляя их на другой бэкенд), укажите `draining: true` в его конфигурации или вызовите `client.setBackendDraining(name, true)` и проверяйте состояние через `client.getBackendStatus(name)` (`BackendAdmission`: `{ draining, inFlight }`): новые вызовы (включая сохранённые прокси сервисов) немедленно отклоняются с кодом `503` `SERVICE_UNAVAILABLE` (`details: { draining: true }`) и прекращают повторные HTTP-попытки аутентификации и сети.

### Проверки состояния {#health-checks}

Параметры `enableHealthChecks` (по умолчанию выключено) и `healthCheckInterval`
(30 с) заставляют пул опрашивать свои бэкенды. При отказе бэкенда запросы на другие не перенаправляются — карты отказоустойчивости (failover map) и политики `onUnhealthy` нет; вызов к недоступному бэкенду завершается ошибкой так же, как любой другой вызов.

→ Подробнее о маршрутизации, аутентификации для каждого бэкенда и React-провайдере смотрите в [Мультибэкенд](./multi-backend.md).

## Ошибки {#errors}

Формат ошибок зависит от используемого транспортного уровня:

- **`HttpClient` по умолчанию** (`createClient({ transport: 'http' })`, `NetronReactClient({ transport: 'http' })` и HTTP-режим `MultiBackendClient`) при отклонениях со стороны сервера выбрасывает обычный `Error`, типизированный как интерфейс `HttpRefusalError` (`{ status?, code?, details?, retryAfterMs? }`, экспортируется только как тип — это не класс времени выполнения), а при тайм-аутах клиента и сетевых сбоях — обычный `Error` с `code: 'TIMEOUT'` или `code: 'NETWORK_ERROR'`. Поверх HTTP RPC поле `code` представляет собой либо строковый HTTP-статус (`'404'`, `'401'`), либо бизнес-код `details.errorCode`.
- **Бинарный `WebSocketClient`** и более низкоуровневый текучий API **`HttpRemotePeer` / `HttpConnection`** восстанавливают экземпляры `TitanError` (с числовым `ErrorCode`) и выбрасывают `NetworkError` / `TimeoutError`.

Используйте `errorStatus(e)` из `@omnitron-dev/netron-browser/middleware` (или проверяйте `(e as HttpRefusalError).status` наряду с `e instanceof TitanError`), чтобы код работал с обоими транспортами — HTTP и WebSocket:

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
| ------- | -------- |
| `@omnitron-dev/netron-browser` | Всё содержимое пакета, включая `AuthenticationClient`, хранилище токенов и вспомогательные средства транспорта, `ConnectionManager` (`ConnectionManagerState`, `ManagedConnectionState`, `DEFAULT_CONNECTION_MANAGER_CONFIG` для управления жизненным циклом и переподключением пула WebSocket-соединений) и `calculateBackoff` |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `HttpRefusalError`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | Только `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | Только `WebSocketClient` |
| `@omnitron-dev/netron-browser/client/backend` | Только `BackendClient` (динамически загружает лишь настроенный транспорт при первом вызове `connect()`/`invoke()`) |
| `@omnitron-dev/netron-browser/client/multi-backend` | `MultiBackendClient`, `createMultiBackendClient`, `MultiBackendClientEvent` (загружает только нужные транспорты по мере необходимости) |
| `@omnitron-dev/netron-browser/middleware` | Все встроенные middleware |
| `@omnitron-dev/netron-browser/packet` | Вспомогательные функции проводного формата (редко используются напрямую) |
| `@omnitron-dev/netron-browser/errors` | Зеркало иерархии `TitanError` |
| `@omnitron-dev/netron-browser/utils` | Разбор URL, нормализация заголовков, `LRUCache`, `calculateBackoff(attempt, baseDelay?, maxDelay?)` |
| `@omnitron-dev/netron-browser/types` | Все публичные типы (включая `BackendAdmission`, `LeaderStatus`) |

Подпутей `/core`, `/core-tasks`, `/transport` и `/routing` не существует — эти
строки описывали структуру, которой у пакета нет, и импорт по любому
из них завершится ошибкой разрешения модуля. То, на что они ссылались, находится в корне пакета или в `/client`.
Класс `AuthenticationClient` также расположен в корне, а не в подпути `/auth`.

## Характеристики производительности {#performance-characteristics}

| Операция | Затраты |
| --------- | ---- |
| HTTP RPC по LAN | 0,5–2 мс |
| WebSocket RPC после подключения | 0,1–0,5 мс |
| Холодное переподключение WS | 100 мс – 1 с (зависит от задержки backoff) |
| Кэшированный вызов (попадание в LRU) | ~0,01 мс (без обращения к сети) |
| Накладные расходы middleware на вызов | ~0,05 мс на каждое зарегистрированное middleware |
| Доступ через прокси | ~0,01 мс на чтение свойства |

Размер бандла: ~20–30 КБ (gzip) для корневого импорта. Импорты подпутей
позволяют включить в сборку только используемый транспорт (только HTTP: ~12 КБ).

## Примеры {#examples}

Файл `packages/netron-browser/examples/readable-stream-example.ts` демонстрирует
чтение бинарного `ReadableStream` через WebSocket; рецепты для HTTP,
аутентификации и маршрутизации см. в разделах [Транспорты](./transports.md),
[Аутентификация](./auth.md), [Мультибэкенд](./multi-backend.md) и
[Middleware](./middleware.md).

## Рекомендуемые практики {#best-practices}

- **Используйте прокси-объекты сервисов, а не прямой `invoke`.** Типы сохраняются по всей цепочке,
  а рефакторинг остаётся безопасным.
- **Один клиент на бэкенд.** Не пересоздавайте клиент при каждом рендере —
  относитесь к нему как к долгоживущему синглтону.
- **Подключайте `AuthenticationClient` один раз.** Синхронизация между вкладками требует
  единого экземпляра для обмена состоянием через событие `storage`.
- **Кэшируйте идемпотентные чтения, а не записи.** Мутации должны
  инвалидировать кэш по тегу, а не кэшироваться.
- **Предохранитель (circuit breaker) перед повторными попытками.** Менеджер `RetryManager`, настроенный
  с `circuitBreaker`, проверяет состояние предохранителя перед каждой попыткой,
  поэтому сработавший предохранитель не даёт циклу повторов перегружать
  недоступный бэкенд.
- **Явно задавайте `timeout`.** У браузерного `fetch` по умолчанию тайм-аут фактически отсутствует;
  преобразуйте его в `TimeoutError` для предсказуемого UX на клиенте.
- **Ограничивайте число переподключений.** Параметр `maxReconnectAttempts` не даёт вкладкам
  бесконечно пытаться подключиться при постоянном сбое.

## Антипаттерны {#anti-patterns}

- **Хранение токенов одновременно в cookie и `localStorage`.** Выберите что-то одно. Для межсайтовых
  контекстов лучше подходят HttpOnly-cookie; для односайтовых приложений
  удобнее `localStorage` + `AuthenticationClient`.
- **Создание нового клиента на каждый вызов.** Это сводит на нет кэширование, ломает переподключение WS
  и тратит соединения впустую.
- **Общий перехват `Error`.** Вы теряете типизированный `code`;
  всегда проверяйте `instanceof TitanError`.
- **Наложение опции `retry` у `HttpClient` и текучего вызова `.retry(...)`.** Двойные повторы
  усиливают нагрузку при сбоях; выберите один уровень.
- **`maxReconnectAttempts: Infinity`.** При действительно упавшем сервере
  каждая вкладка будет держать попытки подключения открытыми бесконечно.

## См. также {#see-also}

- [netron-react](./react.md) — React-хуки на базе этого клиента
- [Titan / Netron](../../titan/netron.md) — серверная часть
- [Titan / Каталог ошибок](../../titan/modules/errors-catalog.mdx) — типизированные ошибки
- [Prism](../prism/index.md) — UI-компоненты, работающие в паре с этим клиентом
