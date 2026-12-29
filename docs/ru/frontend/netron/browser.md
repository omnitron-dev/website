---
sidebar_position: 3
id: "ru/frontend/netron/browser"
slug: "/ru/docs/frontend/netron/browser"
title: "Браузерный клиент netron-browser"
description: "Оптимизированный для браузера RPC-клиент Netron — HTTP / WebSocket / несколько бэкендов."
locale: "ru"
canonicalId: "frontend/netron/browser"
canonicalSha256: "dd62e7df2871113a"
---

# Браузерный клиент netron-browser {#netron-browser}

`@omnitron-dev/netron-browser` — это **независимый от фреймворков
браузерный RPC-клиент** для сервисов Titan. Двойной транспорт
(HTTP + WebSocket), типобезопасные прокси сервисов, конвейер
middleware (аутентификация / логирование / замер времени / преобразование ошибок / CSRF),
опциональный текучий HTTP-интерфейс для кэширования / повторов / размыкания
цепи, `AuthenticationClient` с синхронизацией между вкладками и
мультибэкендный пул для взаимодействия с несколькими серверами Netron.

> **Работает с любым фронтендом.** Vanilla JS, Vue, Svelte, Solid,
> Angular, Lit, React, Web Workers, рендереры Electron —
> везде, где можно использовать `import` ES-модуля. Пакет не привязан к React.
> Хуки, провайдеры и интеграцию с кэшем для React см. в
> [netron-react](./react.md) — **опциональном** слое поверх
> этого пакета.
>
> **Серверная часть** находится в составе Titan по пути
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

> Кэширование, расширенные повторы и размыкание цепи **не** входят в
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
слушателя Netron. В обоих случаях укажите абсолютный базовый URL.

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

Прямой HTTP-клиент повторяет сетевой сбой только в том случае, если на клиенте
включены повторы и сам вызов объявляет `idempotent: true`. Отмена и истечение
срока выполнения завершают вызов. Когда сервер отвечает HTTP `429` или `503`,
`HttpClient` разбирает числовые заголовки `Retry-After` или заголовки с датой в формате RFC-UTC и добавляет
`retryAfterMs?: number` к выбрасываемой ошибке `RefusalError`. И `HttpClient`, и
`WebSocketClient` фиксируют текущую ревизию сессии `AuthenticationClient`
до этапа `PRE_REQUEST` и прерывают вызов с `DOMException('Session changed', 'AbortError')`,
если сессия меняется до отправки. Переподключение WebSocket открывает новое
соединение; вызовы, всё ещё ожидающие ответа на закрытом сокете, отклоняются.

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

См. [Транспорты](./transports.md) для описания формата передачи данных, рукопожатия,
событий переподключения и политик повторов. Кэширование и дедупликация отдельных чтений описаны в разделе
[Текучий HTTP-интерфейс](#fluent-http-interface--caching-retry-circuit-breaking).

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

Прокси представляет собой объект `Proxy`, который преобразует любое обращение к свойству в
RPC-вызов соответствующего сервиса. Генерация кода не требуется —
достаточно вашего общего файла `.d.ts`.

Чтобы не дублировать строковые имена сервисов и дженерики на сервере и клиенте,
передавайте общий `ServiceDescriptor.of<T>(name, version?)` из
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

Полезно для создания универсальных интерфейсов, которые инспектируют сервис во
время выполнения.

## Конвейер middleware {#middleware-pipeline}

Middleware выполняются вокруг каждого вызова. Три этапа:

```mermaid
flowchart LR
  In[Invoke] --> Pre[pre-request stage]
  Pre --> Send[send to transport]
  Send --> Post[post-response stage]
  Post --> Out[Return value]
  Send -. throws .-> Err[error stage]
  Err --> Out
```

Каждый middleware имеет `priority` — меньшее значение выполняется раньше в пределах своего
этапа.

### Встроенные middleware {#built-in-middleware}

Все встроенные middleware являются **фабричными функциями** (`create*`):

| Middleware | Этап | Назначение |
| ---------- | ---- | ---------- |
| `createAuthMiddleware` | pre | Добавляет `Authorization: Bearer ...` от провайдера токенов |
| `createLoggingMiddleware` | pre + post + error | Структурированное логирование запросов и ответов |
| `createTimingMiddleware` | pre + post | Метрики длительности отдельных вызовов |
| `createErrorTransformMiddleware` | error | Нормализует транспортные ошибки к единому формату |
| `createCsrfMiddleware` | pre | Добавляет CSRF-заголовок двойной отправки (режим cookie) |

> Встроенных middleware для повторов, кэширования или размыкания цепи **нет**.
> Повторы — это параметр `HttpClient`; кэширование и размыкание цепи
> находятся в [текучем HTTP-интерфейсе](#fluent-http-interface--caching-retry-circuit-breaking).
> См. [Middleware → Не middleware](./middleware.md#not-middleware).

> `createClient(...)` возвращает `NetronClient`, который **не** предоставляет `.use()`.
> Регистрируйте middleware напрямую на `HttpClient` или `WebSocketClient`.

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

Полную структуру контекста, этапы и правила регистрации см. в [Middleware](./middleware.md).

## Текучий HTTP-интерфейс — кэширование, повторы, размыкание цепи {#fluent-http-interface--caching-retry-circuit-breaking}

Для вызовов через HTTP-транспорт вы можете подключить **текучий интерфейс**,
который добавляет кэширование на уровне вызова, повторы, дедупликацию, таймаут и
другие возможности — не затрагивая конвейер middleware. Доступ к нему осуществляется
через метод `queryFluentInterface<T>(...)` HTTP-пира (только HTTP-транспорт;
недоступно поверх WebSocket):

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

Каждый метод цепочки (`.cache()`, `.retry()`, `.timeout()`,
`.priority()`, `.dedupe()`, `.transform()`, `.fallback()`, …)
возвращает настраиваемый прокси; обратитесь к методу через `.api`
(или вызовите его напрямую на прокси) для выполнения. Конфигурация
применяется только к этому одному вызову.

> Текучие примитивы (`FluentInterface`, `HttpCacheManager`,
> `RetryManager`, `QueryBuilder`, `CircuitBreakerOptions`,
> `CacheOptions`, `RetryOptions`) реэкспортируются из корня
> пакета и являются общими с `@omnitron-dev/netron-http-core`.

### Кэширование {#caching}

Кэширование обеспечивается классом `HttpCacheManager` текучего интерфейса,
а не middleware. Настраивайте его для конкретного вызова через `.cache(...)`:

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

Общий `HttpCacheManager` можно прикрепить к пиру, чтобы каждый
создаваемый им текучий интерфейс использовал один и тот же кэш и статистику — а также чтобы
вы могли выполнять инвалидацию по **тегу** (форма `invalidate()` с массивом
сопоставляет теги, а не ключи):

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **Примечание:** параметры `http.caching` / `http.cacheTTL` функции `createClient`
> в настоящее время неактивны — базовый `HttpClient` не
> выполняет кэширование. Для кэширования ответов используйте текучий интерфейс (или кэш запросов `netron-react` —
> см. [Кэширование](./caching.md)).

`LRUCache` (из `@omnitron-dev/netron-browser/utils`) — это
универсальная утилита ограниченного кэша, а не middleware для кэширования
запросов.

### Повторы и размыкание цепи {#retry--circuit-breaking}

Текучий метод `.retry(...)` принимает `RetryOptions` (функция `shouldRetry` по умолчанию
требует `idempotent: true` для HTTP `429`, а также для `408`, `5xx`, сбросов соединения и
таймаутов; только ошибки до установки соединения вроде `ECONNREFUSED`/`ENOTFOUND` повторяются
без `idempotent: true`, а `TitanError.responseStatus` имеет приоритет
над декодированными кодами). `RetryManager` учитывает серверные интервалы `retryAfterMs` /
`details.retryAfter` (немедленно завершаясь с ошибкой, если требуемое ожидание превышает
`maxDelay` или `2_147_483_647` мс), использует скользящее окно временных меток с
единственной пробной проверкой в полуоткрытом состоянии для размыкания цепи и изолирует исключения наблюдателей,
чтобы ошибки слушателей никогда не приводили к повторному выполнению уже отправленного вызова:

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

Размыкание цепи настраивается в `RetryManager` через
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

Когда размыкатель цепи открыт, вызовы мгновенно завершаются с ошибкой `TitanError`
(`code: ErrorCode.SERVICE_UNAVAILABLE`, сообщение
`"Circuit breaker is open"`) до истечения периода охлаждения; после
охлаждения выполняется одна пробная проверка, и при успехе цепь замыкается. Отдельного
класса `CircuitOpenError` нет — проверяйте `e.code ===
ErrorCode.SERVICE_UNAVAILABLE`.

## Аутентификация {#authentication}

Реальный класс называется **`AuthenticationClient`** (из
`@omnitron-dev/netron-browser`) — класса `AuthManager` не существует.
Создайте его экземпляр, прикрепите к транспортному клиенту, а затем управляйте им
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
  `refreshConfig`; `refreshToken()` объединяет вызовы для одного refresh-токена и прерывает
  устаревшие обновления при смене сессии (`getSessionRevision()`).
- **Отслеживание области видимости** — `watchAuthScope(auth, onChange)` уведомляет владельцев кэша
  при изменении фактической личности или прав доступа, игнорируя обычные
  обновления в рамках той же области видимости.
- **Синхронизация между вкладками** — вход / выход в одной вкладке распространяется
  на все открытые вкладки (через событие `storage`).
- **Таймаут неактивности** — автоматический вызов `clearAuth()` через N мс без
  активности (`inactivityConfig`).
- **События** — `auth.on('authenticated' | 'token-refreshed' |
  'unauthenticated' | 'error' | 'inactivity', cb)`.

Прочитать текущий токен можно через `auth.getToken()` (синхронно,
`string | undefined`), а проверить статус — через
`auth.isAuthenticated()`. Полный справочник — бэкенды хранения,
транспорты токенов, режим cookie — см. в
[Аутентификация](./auth.md).

## Мультибэкендный клиент {#multi-backend-client}

Когда приложение обращается к нескольким серверам Netron — например, к одному для
идентификации, ко второму для медиа и к третьему для аналитики — оберните каждый в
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

Строковый шаблон сопоставляется по префиксу, а не как glob; для более сложных случаев
используется `RegExp`. Вызов, не подходящий ни под одно правило, отправляется на
`defaultBackend`, а не выбрасывает ошибку. `MultiBackendClient` и `BackendPool`
также предоставляют `getQueryScopeRevision()` и `onQueryScopeChange(listener)` — они
автоматически отслеживают настроенные экземпляры `AuthenticationClient` через
`watchAuthScope` и увеличивают ревизию при обновлении или удалении
бэкендов.

### Проверки состояния {#health-checks}

`enableHealthChecks` (по умолчанию выключено) и `healthCheckInterval`
(30 с) заставляют пул опрашивать свои бэкенды. При этом маршрутизация от нездорового
бэкенда не перенаправляется — нет ни карты переключения при отказе, ни политики
`onUnhealthy`; вызов к недоступному бэкенду завершается с ошибкой, как и
любой другой вызов.

→ См. [Мультибэкендный клиент](./multi-backend.md) о маршрутизации, аутентификации по отдельным бэкендам
и провайдере для React.

## Ошибки {#errors}

Серверные подклассы `TitanError` приходят на клиент в виде того же класса —
формат передачи сохраняет имя конструктора и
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

→ Полный справочник кодов см. в [Titan / Каталог ошибок](../../titan/modules/errors-catalog.mdx).

## Подпути {#subpaths}

| Подпуть | Содержимое |
| ------- | ---------- |
| `@omnitron-dev/netron-browser` | Всё, включая `AuthenticationClient`, а также хранилища токенов и транспортные вспомогательные утилиты |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | Только `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | Только `WebSocketClient` |
| `@omnitron-dev/netron-browser/client/backend` | Только `BackendClient` (динамически загружает только настроенный транспорт при первом `connect()`/`invoke()`) |
| `@omnitron-dev/netron-browser/client/multi-backend` | `MultiBackendClient`, `createMultiBackendClient`, `MultiBackendClientEvent` (загружает только нужные транспорты по требованию) |
| `@omnitron-dev/netron-browser/middleware` | Все встроенные middleware |
| `@omnitron-dev/netron-browser/packet` | Вспомогательные функции формата передачи (редко используются напрямую) |
| `@omnitron-dev/netron-browser/errors` | Зеркало иерархии `TitanError` |
| `@omnitron-dev/netron-browser/utils` | Разбор URL, нормализация заголовков, `LRUCache` |
| `@omnitron-dev/netron-browser/types` | Все публичные типы |

Подпутей `/core`, `/core-tasks`, `/transport` или `/routing` не существует — эти
строки описывали структуру, которой нет в пакете, и импорт по любому из них
не сможет разрешиться. Всё, что они называли, находится в корне или в `/client`.
`AuthenticationClient` также находится в корне, а не в подпути `/auth`.

## Характеристики производительности {#performance-characteristics}

| Операция | Затраты |
| --------- | ---- |
| HTTP RPC по локальной сети | 0,5–2 мс |
| WebSocket RPC после подключения | 0,1–0,5 мс |
| Повторное подключение WS с холодного старта | 100 мс – 1 с (зависит от задержки повтора) |
| Кэшированный вызов (попадание в LRU) | ~0,01 мс (без сети) |
| Накладные расходы middleware на вызов | ~0,05 мс на каждый зарегистрированный middleware |
| Обращение через прокси | ~0,01 мс на чтение свойства |

Размер бандла: ~20–30 КБ после сжатия gzip для корневого импорта. Импорты из подпутей
позволяют включать только используемый вами транспорт (только HTTP: ~12 КБ).

## Примеры {#examples}

Пакет поставляется с готовыми к запуску примерами в
`packages/netron-browser/examples/`, охватывающими:

- Базовое использование HTTP
- Подписки WebSocket
- Процесс аутентификации
- Маршрутизация между несколькими бэкендами
- Пользовательские middleware

## Лучшие практики {#best-practices}

- **Используйте прокси сервисов, а не прямой вызов `invoke`.** Типы передаются автоматически;
  рефакторинг остаётся безопасным.
- **Один клиент на бэкенд.** Не пересоздавайте его при каждом рендере —
  относитесь к клиенту как к долгоживущему синглтону.
- **Подключайте `AuthenticationClient` один раз.** Межвкладочная синхронизация требует
  единого экземпляра для обмена состоянием через событие `storage`.
- **Кэшируйте идемпотентные операции чтения, а не записи.** Мутации должны
  инвалидировать кэш по тегу, а не кэшироваться.
- **Предохранитель (circuit breaker) перед повторными попытками.** `RetryManager`, настроенный
  с `circuitBreaker`, проверяет предохранитель перед каждой попыткой,
  поэтому сработавший предохранитель не даёт циклу повторов перегружать
  неработающий бэкенд.
- **Задавайте `timeout` явно.** Браузерный `fetch` по умолчанию
  фактически не имеет таймаута; возвращайте `TimeoutError` для предсказуемого
  и удобного клиентского UX.
- **Ограничивайте повторные подключения.** Параметр `maxReconnectAttempts` предотвращает
  бесконечные попытки вкладок подключиться после окончательного сбоя.

## Антипаттерны {#anti-patterns}

- **Хранение токенов одновременно в cookie и localStorage.** Выберите один вариант.
  Кросс-сайтовые контексты лучше работают с HttpOnly cookie; приложения на одном сайте
  лучше работают с localStorage + `AuthenticationClient`.
- **Создание нового клиента на каждый вызов.** Это сводит на нет кэширование, ломает повторное подключение WS
  и впустую расходует соединения.
- **Перехват обобщённого `Error`.** Теряется типизированный `code`;
  всегда проверяйте `instanceof TitanError`.
- **Совмещение опции `retry` в `HttpClient` с цепочечным
  `.retry(...)`.** Двойные повторы усиливают нагрузку при сбоях; выберите один
  уровень.
- **`maxReconnectAttempts: Infinity`.** На по-настоящему недоступный сервер
  будут бесконечно поступать соединения из каждой открытой вкладки.

## См. также {#see-also}

- [netron-react](./react.md) — React-хуки, построенные поверх этого клиента
- [Titan / Netron](../../titan/netron.md) — серверная часть
- [Titan / Каталог ошибок](../../titan/modules/errors-catalog.mdx) — типизированные ошибки
- [Prism](../prism/index.md) — UI-компоненты, работающие в паре с этим клиентом
