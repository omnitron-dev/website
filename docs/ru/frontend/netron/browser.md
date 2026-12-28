---
sidebar_position: 3
id: "ru/frontend/netron/browser"
slug: "/ru/docs/frontend/netron/browser"
title: "Браузерный клиент netron-browser"
description: "Оптимизированный для браузера RPC-клиент Netron — HTTP, WebSocket и работа с несколькими бэкендами."
locale: "ru"
canonicalId: "frontend/netron/browser"
canonicalSha256: "160e9def2ac419a2"
---

# Браузерный клиент netron-browser {#netron-browser}

`@omnitron-dev/netron-browser` — это **независимый от фреймворков браузерный RPC-клиент** для сервисов Titan. Он поддерживает два транспорта (HTTP и WebSocket), типобезопасные прокси сервисов, конвейер middleware (аутентификация, логирование, замер времени, преобразование ошибок, CSRF), опциональный fluent HTTP-интерфейс для кэширования, повторных попыток и предохранителя (circuit breaker), клиент `AuthenticationClient` с синхронизацией между вкладками, а также пул для работы с несколькими серверами Netron.

> **Работает с любым фронтендом.** Vanilla JS, Vue, Svelte, Solid, Angular, Lit, React, Web Workers, рендереры Electron — везде, где можно выполнить `import` ES-модуля. Клиент не привязан к React. Для хуков, провайдеров и интеграции с кэшем под React обратитесь к [netron-react](./react.md) — это **опциональный** слой поверх данного пакета.
>
> **Серверная часть** находится в составе Titan в пакете `@omnitron-dev/titan/netron` (со всеми четырьмя транспортами). Используйте этот клиент в паре с данным сервером.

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

> Кэширование, расширенные повторные попытки и предохранитель (circuit breaker) **не входят** в конвейер вызовов — они находятся в опциональном [fluent HTTP-интерфейсе](#fluent-http-interface--caching-retry-circuit-breaking), доступном через `peer.queryFluentInterface(...)`.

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

По умолчанию `createClient` выбирает HTTP. Укажите `'websocket'` для бинарного обработчика Netron. В обоих случаях передавайте абсолютный базовый URL.

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

Прямой HTTP-клиент повторяет запрос при сетевом сбое только в том случае, если в клиенте включены повторы и сам вызов объявлен как `idempotent: true`. Отмена запроса и истечение дедлайна завершают вызов. Когда сервер отвечает кодом HTTP `429` или `503`, `HttpClient` разбирает числовой заголовок `Retry-After` или дату в формате RFC-UTC и прикрепляет `retryAfterMs?: number` к выбрасываемой ошибке `RefusalError`. Как `HttpClient`, так и `WebSocketClient` фиксируют текущую ревизию сессии `AuthenticationClient` перед `PRE_REQUEST` и прерывают выполнение с `DOMException('Session changed', 'AbortError')`, если сессия изменилась до отправки. Переподключение WebSocket открывает новое соединение; вызовы, всё ещё ожидающие ответа на закрытом сокете, отклоняются.

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

См. [Транспорты](./transports.md) для описания формата передачи данных, рукопожатия, событий переподключения и политик повторных попыток. О кэшировании и дедупликации отдельных операций чтения см. раздел [fluent HTTP-интерфейс](#fluent-http-interface--caching-retry-circuit-breaking).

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

Прокси представляет собой объект `Proxy`, который преобразует любое обращение к свойству в RPC-вызов к указанному сервису. Кодогенерация не требуется — достаточно общего `.d.ts`-файла.

Чтобы не дублировать строковые имена сервисов и дженерики на сервере и клиенте, передайте общий `ServiceDescriptor.of<T>(name, version?)` из `@omnitron-dev/netron-protocol` напрямую в `client.service(desc)` или `client.invoke(desc, method, args)`:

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

Полезно при создании универсальных пользовательских интерфейсов, которые инспектируют сервис во время выполнения.

## Конвейер middleware {#middleware-pipeline}

Middleware выполняется вокруг каждого вызова и состоит из трёх этапов:

```mermaid
flowchart LR
  In[Invoke] --> Pre[pre-request stage]
  Pre --> Send[send to transport]
  Send --> Post[post-response stage]
  Post --> Out[Return value]
  Send -. throws .-> Err[error stage]
  Err --> Out
```

У каждого middleware есть `priority` — обработчики с меньшим значением запускаются раньше в пределах своего этапа.

### Встроенное middleware {#built-in-middleware}

Все встроенные middleware представляют собой **фабричные функции** (`create*`):

| Middleware | Этап | Назначение |
| ---------- | ---- | ---------- |
| `createAuthMiddleware` | pre | Добавляет `Authorization: Bearer ...` от провайдера токенов |
| `createLoggingMiddleware` | pre + post + error | Структурированное логирование запросов и ответов |
| `createTimingMiddleware` | pre + post | Метрики длительности каждого вызова |
| `createErrorTransformMiddleware` | error | Нормализует транспортные ошибки к единому виду |
| `createCsrfMiddleware` | pre | Добавляет заголовок CSRF для защиты double-submit (в режиме cookie) |

> Встроенных middleware для повторных попыток, кэширования или предохранителя **не существует**. Повторные попытки настраиваются через параметры `HttpClient`, а кэширование и предохранитель находятся во [fluent HTTP-интерфейсе](#fluent-http-interface--caching-retry-circuit-breaking). Подробнее см. [Middleware → Что не является middleware](./middleware.md#not-middleware).

> `createClient(...)` возвращает `NetronClient`, который **не** предоставляет метод `.use()`. Регистрируйте middleware напрямую на `HttpClient` или `WebSocketClient`.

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

### Пользовательское middleware {#custom-middleware}

Middleware — это обычная функция вида `(ctx, next) => Promise<void>`; она регистрируется с помощью `http.use(fn, config?, stage?)` (или `ws.use(...)`):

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

Полную структуру контекста, этапы и правила регистрации см. в разделе [Middleware](./middleware.md).

## Fluent HTTP-интерфейс — кэширование, повторы и предохранитель {#fluent-http-interface--caching-retry-circuit-breaking}

Для вызовов по HTTP-транспорту вы можете использовать **fluent-интерфейс**, который добавляет кэширование, повторные попытки, дедупликацию, таймауты и другие возможности на уровне отдельного вызова — без вмешательства в конвейер middleware. Доступ к нему осуществляется через метод HTTP-пира `queryFluentInterface<T>(...)` (только для HTTP-транспорта; недоступно через WebSocket):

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

Каждый метод цепочки (`.cache()`, `.retry()`, `.timeout()`, `.priority()`, `.dedupe()`, `.transform()`, `.fallback()`, …) возвращает настраиваемый прокси; обратитесь к методу через `.api` (или вызовите его напрямую на прокси) для выполнения. Настройка применяется только к этому конкретному вызову.

> Примитивы fluent-интерфейса (`FluentInterface`, `HttpCacheManager`, `RetryManager`, `QueryBuilder`, `CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`) повторно экспортируются из корня пакета и являются общими с `@omnitron-dev/netron-http-core`.

### Кэширование {#caching}

Кэширование обеспечивается классом `HttpCacheManager` из fluent-интерфейса, а не middleware. Настраивайте его для каждого вызова с помощью `.cache(...)`:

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

К пиру можно привязать общий экземпляр `HttpCacheManager`, чтобы каждый создаваемый fluent-интерфейс использовал единый кэш и статистику — а также чтобы вы могли сбрасывать записи по **тегу** (формат массива в `invalidate()` сопоставляется с тегами, а не с ключами):

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **Примечание:** параметры `http.caching` / `http.cacheTTL` в `createClient` на данный момент неактивны — базовый `HttpClient` не выполняет кэширование. Для кэширования ответов используйте fluent-интерфейс (или кэш запросов из `netron-react` — см. [Кэширование](./caching.md)).

`LRUCache` (из `@omnitron-dev/netron-browser/utils`) — это универсальная утилита ограниченного по размеру кэша, а не middleware для кэширования запросов.

### Повторные попытки и предохранитель {#retry--circuit-breaking}

Метод `.retry(...)` во fluent-интерфейсе принимает объект `RetryOptions`:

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

Предохранитель (circuit breaker) настраивается в `RetryManager` через `CircuitBreakerOptions` и привязывается к пиру:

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

Когда предохранитель разомкнут, вызовы мгновенно завершаются ошибкой `TitanError` (`code: ErrorCode.SERVICE_UNAVAILABLE`, сообщение `"Circuit breaker is open"`) до истечения времени восстановления; по завершении паузы выполняется один пробный запрос, и при успехе предохранитель замыкается. Отдельного класса `CircuitOpenError` нет — проверяйте условие `e.code === ErrorCode.SERVICE_UNAVAILABLE`.

## Аутентификация {#authentication}

Фактическим классом является **`AuthenticationClient`** (из `@omnitron-dev/netron-browser`) — класса `AuthManager` не существует. Создайте экземпляр, привяжите его к транспортному клиенту, а затем управляйте состоянием через `setAuth()` / `clearAuth()` / `logout()`:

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

- **Хранилище токенов** — `LocalTokenStorage` / `SessionTokenStorage` / `MemoryTokenStorage` (по умолчанию) / `NoopTokenStorage` (для режима cookie).
- **Автообновление и изоляция сессий** — планирует обновление до истечения срока действия через `refreshConfig`; `refreshToken()` объединяет параллельные вызовы для одного refresh-токена и отменяет устаревшие обновления при смене сессии (`getSessionRevision()`).
- **Отслеживание области прав** — `watchAuthScope(auth, onChange)` уведомляет владельцев кэша при изменении действующей личности или прав доступа, игнорируя рутинные обновления токена в рамках той же области.
- **Синхронизация между вкладками** — вход и выход в одной вкладке распространяются на все открытые вкладки (через событие `storage`).
- **Таймаут неактивности** — автоматически вызывает `clearAuth()` после N мс отсутствия активности (`inactivityConfig`).
- **События** — `auth.on('authenticated' | 'token-refreshed' | 'unauthenticated' | 'error' | 'inactivity', cb)`.

Текущий токен можно прочитать синхронно с помощью `auth.getToken()` (`string | undefined`), а статус проверить через `auth.isAuthenticated()`. Полный справочник по бэкендам хранения, способам передачи токенов и режиму cookie см. в разделе [Аутентификация](./auth.md).

## Клиент для нескольких бэкендов {#multi-backend-client}

Когда приложение взаимодействует с несколькими серверами Netron — например, один отвечает за идентификацию, другой за медиа, а третий за аналитику — оберните каждый из них в `BackendClient` и объедините в пул:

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

Строковый шаблон выполняет сопоставление по префиксу, а не как glob-выражение; для более сложных правил используйте `RegExp`. Вызов, не подходящий ни под одно правило, направляется в `defaultBackend`, а не выбрасывает ошибку. `MultiBackendClient` и `BackendPool` также предоставляют методы `getQueryScopeRevision()` и `onQueryScopeChange(listener)` — они автоматически отслеживают настроенные экземпляры `AuthenticationClient` через `watchAuthScope` и увеличивают номер ревизии при обновлении или удалении бэкендов.

### Проверки работоспособности {#health-checks}

Параметры `enableHealthChecks` (по умолчанию выключен) и `healthCheckInterval` (30 с) заставляют пул периодически опрашивать свои бэкенды. Маршрутизация при этом не переключается с нерабочего бэкенда — карты резервирования (failover) и политики `onUnhealthy` нет; вызов к недоступному бэкенду завершится ошибкой, как и любой другой вызов.

→ См. [Несколько бэкендов](./multi-backend.md) для подробностей о маршрутизации, аутентификации для каждого бэкенда и React-провайдере.

## Ошибки {#errors}

Серверные подклассы `TitanError` приходят на клиент в виде того же самого класса — сетевой формат сохраняет имя конструктора и `code`:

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

→ Полный справочник кодов ошибок см. в разделе [Titan / Каталог ошибок](../../titan/modules/errors-catalog.mdx).

## Подпути импорта {#subpaths}

| Подпуть | Содержимое |
| ------- | ---------- |
| `@omnitron-dev/netron-browser` | Всё целиком, включая `AuthenticationClient`, хранилища токенов и транспортные вспомогательные модули |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | Только `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | Только `WebSocketClient` |
| `@omnitron-dev/netron-browser/middleware` | Все встроенные middleware |
| `@omnitron-dev/netron-browser/packet` | Вспомогательные функции сетевого формата (редко используются напрямую) |
| `@omnitron-dev/netron-browser/errors` | Зеркало иерархии `TitanError` |
| `@omnitron-dev/netron-browser/utils` | Разбор URL, нормализация заголовков, `LRUCache` |
| `@omnitron-dev/netron-browser/types` | Все публичные типы |

Подпутей `/core`, `/core-tasks`, `/transport` или `/routing` не существует — такие записи описывали структуру, которой нет в пакете, и импорт по любому из них завершится ошибкой разрешения модуля. Всё, что в них упоминалось, находится в корне пакета или в `/client`. Аналогично, `AuthenticationClient` экспортируется из корня, а не из подпути `/auth`.

## Характеристики производительности {#performance-characteristics}

| Операция | Затраты |
| -------- | ------- |
| HTTP RPC в локальной сети (LAN) | 0,5–2 мс |
| WebSocket RPC после подключения | 0,1–0,5 мс |
| Холодное переподключение WS | 100 мс – 1 с (зависит от задержки повтора) |
| Кэшированный вызов (попадание в LRU) | ~0,01 мс (без сети) |
| Накладные расходы middleware на вызов | ~0,05 мс на каждое зарегистрированное middleware |
| Обращение к прокси | ~0,01 мс на чтение свойства |

Размер бандла: ~20–30 КБ в сжатом виде (gzip) при импорте из корня. Импорт подпутей позволяет включать в сборку только используемый транспорт (только HTTP: ~12 КБ).

## Примеры {#examples}

Вместе с пакетом поставляются готовые к запуску примеры в директории `packages/netron-browser/examples/`, охватывающие:

- Базовое использование HTTP
- Подписки WebSocket
- Процесс аутентификации
- Маршрутизацию между несколькими бэкендами
- Пользовательское middleware

## Лучшие практики {#best-practices}

- **Используйте прокси сервисов, а не прямой вызов `invoke`.** Типы
  передаются сквозным образом, а рефакторинг остаётся безопасным.
- **Один клиент на бэкенд.** Не пересоздавайте его при каждом
  рендере — относитесь к клиенту как к долгоживущему синглтону.
- **Подключайте `AuthenticationClient` один раз.** Для синхронизации
  между вкладками требуется единый экземпляр, обменивающийся
  состоянием через событие `storage`.
- **Кэшируйте идемпотентные операции чтения, а не записи.** Мутации
  должны выполнять инвалидацию по тегу, а не кэшировать результат.
- **Автоматический выключатель (circuit breaker) перед повторной попыткой.**
  Экземпляр `RetryManager`, настроенный с `circuitBreaker`, проверяет
  выключатель перед каждой попыткой, поэтому сработавший выключатель
  не даёт циклу повторов перегружать недоступный бэкенд.
- **Задавайте `timeout`** явно. Значения по умолчанию для fetch в
  браузере фактически не ограничивают время ожидания; явный таймаут
  позволяет возвращать `TimeoutError` для аккуратного UX на клиенте.
- **Ограничивайте переподключения.** Параметр `maxReconnectAttempts`
  не даёт вкладкам бесконечно пытаться подключиться после
  окончательного сбоя.

## Антипаттерны {#anti-patterns}

- **Хранение токенов в cookie + localStorage.** Выберите один вариант.
  Для кросс-доменных контекстов лучше подходят HttpOnly cookie;
  для приложений в пределах одного сайта — localStorage + `AuthenticationClient`.
- **Создание нового клиента на каждый вызов.** Сводит на нет
  кэширование, нарушает переподключение WebSocket и расходует
  соединения.
- **Общий перехват `Error`.** Вы теряете типизированное поле `code`;
  всегда проверяйте `instanceof TitanError`.
- **Совмещение опции `retry` в `HttpClient` с цепочным вызовом
  `.retry(...)`.** Двойные повторные попытки усиливают нагрузку при
  сбое; выберите один уровень.
- **`maxReconnectAttempts: Infinity`.** При действительно недоступном
  сервере каждая вкладка будет бесконечно держать открытые попытки
  подключения.

## Смотрите также {#see-also}

- [netron-react](./react.md) — React-хуки, построенные поверх этого клиента
- [Titan / Netron](../../titan/netron.md) — серверная сторона
- [Titan / Каталог ошибок](../../titan/modules/errors-catalog.mdx) — типизированные ошибки
- [Prism](../prism/index.md) — UI-компоненты, работающие в паре с этим клиентом
