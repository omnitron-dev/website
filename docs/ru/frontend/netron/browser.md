---
sidebar_position: 3
id: "ru/frontend/netron/browser"
slug: "/ru/docs/frontend/netron/browser"
title: "Клиент netron-browser"
description: "Оптимизированный для браузера RPC-клиент Netron — HTTP / WebSocket / мультибэкенд."
locale: "ru"
canonicalId: "frontend/netron/browser"
canonicalSha256: "467472481e7dc56a"
---

# Клиент netron-browser {#netron-browser}

`@omnitron-dev/netron-browser` — это **независимый от фреймворка браузерный RPC-клиент** для сервисов Titan. Он включает двойной транспорт (HTTP + WebSocket), типобезопасные прокси сервисов, конвейер middleware (аутентификация / логирование / замер времени / преобразование ошибок / CSRF), опциональный fluent HTTP-интерфейс для кэширования / повторов / circuit breaker, клиент `AuthenticationClient` с синхронизацией между вкладками и пул мультибэкендов для работы с несколькими серверами Netron.

> **Работает с любым фронтендом.** Vanilla JS, Vue, Svelte, Solid, Angular, Lit, React, Web Workers, рендереры Electron — везде, где можно выполнить `import` ES-модуля. Пакет не привязан к React. Для хуков, провайдеров и интеграции кэша, специфичных для React, смотрите [netron-react](./react.md) — **опциональный** слой поверх этого пакета.
>
> **Серверная часть** находится внутри Titan в `@omnitron-dev/titan/netron` (со всеми четырьмя транспортами). Используйте этот клиент в паре с данным сервером.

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

> Кэширование, расширенные повторы и circuit breaker **не** входят в конвейер вызова — они находятся в опциональном [fluent HTTP-интерфейсе](#fluent-http-interface--caching-retry-circuit-breaking), доступном через `peer.queryFluentInterface(...)`.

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

`createClient` по умолчанию выбирает HTTP. Выберите `'websocket'` для бинарного слушателя Netron. В обоих случаях передайте абсолютный базовый URL.

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

Прямой HTTP-клиент повторяет запрос при сетевом сбое только в том случае, если повторы включены на клиенте и конкретный вызов объявляет `idempotent: true`. Отмена и истечение крайнего срока завершают вызов. Переподключение WebSocket открывает новое соединение; вызовы, всё ещё ожидающие ответа на закрытом сокете, отклоняются.

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

Подробности о формате передачи данных, рукопожатии, событиях переподключения и политиках повторов смотрите в разделе [Транспорты](./transports.md). Для кэширования и дедупликации отдельных чтений используйте [fluent HTTP-интерфейс](#fluent-http-interface--caching-retry-circuit-breaking).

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

Прокси представляет собой `Proxy`, который преобразует любое обращение к свойству в RPC-вызов к указанному сервису. Генерация кода не требуется — достаточно вашего общего файла `.d.ts`.

Чтобы не дублировать строковые имена сервисов и дженерики на сервере и клиенте, передавайте общий дескриптор `ServiceDescriptor.of<T>(name, version?)` из `@omnitron-dev/netron-protocol` напрямую в `client.service(desc)` или `client.invoke(desc, method, args)`:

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

Удобно для создания универсальных интерфейсов, которые инспектируют сервис во время выполнения.

## Конвейер middleware {#middleware-pipeline}

Middleware выполняется вокруг каждого вызова. Предусмотрено три этапа:

```mermaid
flowchart LR
  In[Invoke] --> Pre[pre-request stage]
  Pre --> Send[send to transport]
  Send --> Post[post-response stage]
  Post --> Out[Return value]
  Send -. throws .-> Err[error stage]
  Err --> Out
```

У каждого middleware есть `priority` — обработчики с меньшим значением выполняются раньше в рамках своего этапа.

### Встроенные middleware {#built-in-middleware}

Все встроенные middleware являются **фабричными функциями** (`create*`):

| Middleware | Этап | Назначение |
| ---------- | ---- | ---------- |
| `createAuthMiddleware` | pre | Добавляет заголовок `Authorization: Bearer ...` от провайдера токенов |
| `createLoggingMiddleware` | pre + post + error | Структурированное логирование запросов и ответов |
| `createTimingMiddleware` | pre + post | Метрики длительности каждого вызова |
| `createErrorTransformMiddleware` | error | Нормализует транспортные ошибки к единому формату |
| `createCsrfMiddleware` | pre | Добавляет CSRF-заголовок двойной отправки (режим cookie) |

> Middleware для повторов, кэширования или circuit breaker **не существует**. Повторы настраиваются в параметрах `HttpClient`, а кэширование и circuit breaker находятся во [fluent HTTP-интерфейсе](#fluent-http-interface--caching-retry-circuit-breaking). Подробнее см. [Middleware → Что не является middleware](./middleware.md#not-middleware).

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

### Пользовательские middleware {#custom-middleware}

Middleware — это обычная функция `(ctx, next) => Promise<void>`; её регистрируют с помощью `http.use(fn, config?, stage?)` (или `ws.use(...)`):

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

## Fluent HTTP-интерфейс — кэширование, повторы, circuit breaker {#fluent-http-interface--caching-retry-circuit-breaking}

Для вызовов через HTTP-транспорт можно использовать **fluent-интерфейс**, который добавляет кэширование на уровне вызова, повторы, дедупликацию, таймаут и другие возможности — не затрагивая конвейер middleware. Доступ к нему осуществляется через метод HTTP-пира `queryFluentInterface<T>(...)` (только для HTTP-транспорта; недоступно через WebSocket):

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

Каждый цепной метод (`.cache()`, `.retry()`, `.timeout()`, `.priority()`, `.dedupe()`, `.transform()`, `.fallback()`, …) возвращает настраиваемый прокси; для выполнения обратитесь к методу через `.api` (или вызовите его напрямую на прокси). Конфигурация применяется только к этому конкретному вызову.

> Примитивы fluent-интерфейса (`FluentInterface`, `HttpCacheManager`, `RetryManager`, `QueryBuilder`, `CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`) реэкспортируются из корня пакета и используются совместно с `@omnitron-dev/netron-http-core`.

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

К пиру можно привязать общий экземпляр `HttpCacheManager`, чтобы каждый создаваемый им fluent-интерфейс использовал один и тот же кэш и статистику — а также чтобы вы могли выполнять инвалидацию по **тегу** (форма `invalidate()` с массивом сопоставляет теги, а не ключи):

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **Примечание:** Параметры `http.caching` / `http.cacheTTL` в `createClient` в настоящее время неактивны — базовый `HttpClient` не выполняет кэширование. Для кэширования ответов используйте fluent-интерфейс (или кэш запросов `netron-react` — см. [Кэширование](./caching.md)).

`LRUCache` (из `@omnitron-dev/netron-browser/utils`) — это универсальная утилита ограниченного кэша, а не middleware кэширования запросов.

### Повторы и circuit breaker {#retry--circuit-breaking}

Метод `.retry(...)` во fluent-интерфейсе принимает `RetryOptions`:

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

Механизм circuit breaker настраивается в `RetryManager` через `CircuitBreakerOptions` и привязывается к пиру:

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

Когда размыкатель открыт, вызовы немедленно завершаются с ошибкой `TitanError` (`code: ErrorCode.SERVICE_UNAVAILABLE`, сообщение `"Circuit breaker is open"`), пока не истечёт время ожидания (cooldown); после этого выполняется один пробный запрос, и при его успехе размыкатель закрывается. Отдельного класса `CircuitOpenError` нет — проверяйте `e.code === ErrorCode.SERVICE_UNAVAILABLE`.

## Аутентификация {#authentication}

Актуальный класс — **`AuthenticationClient`** (из `@omnitron-dev/netron-browser`), класса `AuthManager` не существует. Создайте экземпляр, привяжите его к транспортному клиенту, а затем управляйте состоянием через `setAuth()` / `clearAuth()` / `logout()`:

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

- **Хранилище токенов** — `LocalTokenStorage` / `SessionTokenStorage` / `MemoryTokenStorage` (по умолчанию) / `NoopTokenStorage` (режим cookie).
- **Автообновление** — планирует обновление до истечения срока действия через `refreshConfig`; `refreshToken()` объединяет параллельные вызовы в один.
- **Синхронизация между вкладками** — вход или выход в одной вкладке распространяется на все открытые вкладки (через событие `storage`).
- **Таймаут неактивности** — автоматический вызов `clearAuth()` после N мс отсутствия активности (`inactivityConfig`).
- **События** — `auth.on('authenticated' | 'token-refreshed' | 'unauthenticated' | 'error' | 'inactivity', cb)`.

Текущий токен можно прочитать с помощью `auth.getToken()` (синхронный метод, возвращает `string | undefined`), а статус проверить через `auth.isAuthenticated()`. Полное описание — бэкенды хранения, транспорты токенов, режим cookie — смотрите в разделе [Аутентификация](./auth.md).

## Мультибэкенд-клиент {#multi-backend-client}

Когда приложение взаимодействует с несколькими серверами Netron — например, с одним для аутентификации, с другим для медиа и с третьим для аналитики — оберните каждый в `BackendClient` и объедините их в пул:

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

Строковый шаблон сопоставляется по префиксу, а не как glob; для более сложных правил используйте `RegExp`. Вызов, не подходящий ни под одно правило, направляется в `defaultBackend`, а не выбрасывает ошибку.

### Проверки работоспособности {#health-checks}

`enableHealthChecks` (по умолчанию выключено) и `healthCheckInterval` (30 с) заставляют пул периодически опрашивать бэкенды. Маршрутизация не переключается автоматически с нерабочего бэкенда — таблицы аварийного переключения (failover) и политики `onUnhealthy` нет; вызов к недоступному бэкенду завершается ошибкой, как и любой другой вызов.

→ Подробнее о маршрутизации, аутентификации для каждого бэкенда и React-провайдере см. в [Мультибэкенд](./multi-backend.md).

## Ошибки {#errors}

Серверные подклассы `TitanError` приходят на клиент в виде того же класса — формат передачи сохраняет имя конструктора и `code`:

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

→ Полный справочник кодов смотрите в разделе [Titan / Каталог ошибок](../../titan/modules/errors-catalog.mdx).

## Подпути импорта {#subpaths}

| Подпуть | Содержимое |
| ------- | ---------- |
| `@omnitron-dev/netron-browser` | Всё целиком, включая `AuthenticationClient`, хранилища токенов и вспомогательные функции транспорта |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | Только `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | Только `WebSocketClient` |
| `@omnitron-dev/netron-browser/middleware` | Все встроенные middleware |
| `@omnitron-dev/netron-browser/packet` | Вспомогательные функции формата передачи данных (редко используются напрямую) |
| `@omnitron-dev/netron-browser/errors` | Зеркало иерархии `TitanError` |
| `@omnitron-dev/netron-browser/utils` | Разбор URL, нормализация заголовков, `LRUCache` |
| `@omnitron-dev/netron-browser/types` | Все публичные типы |

Подпутей `/core`, `/core-tasks`, `/transport` и `/routing` не существует — эти строки описывали структуру, которой в пакете нет, поэтому импорт по любому из них завершится ошибкой разрешения модуля. То, к чему они относились, находится в корне пакета или в `/client`. `AuthenticationClient` также экспортируется из корня, а не из подпути `/auth`.

## Характеристики производительности {#performance-characteristics}

| Операция | Затраты |
| -------- | ------- |
| HTTP RPC по локальной сети | 0.5–2 мс |
| WebSocket RPC после подключения | 0.1–0.5 мс |
| Холодное переподключение WS | 100 мс – 1 с (зависит от задержки повтора) |
| Кэшированный вызов (попадание в LRU) | ~0.01 мс (без сети) |
| Накладные расходы middleware на вызов | ~0.05 мс на каждый зарегистрированный middleware |
| Обращение к прокси | ~0.01 мс на чтение свойства |

Размер бандла: ~20–30 кБ в gzip при импорте из корня. Импорт через подпути позволяет включить в сборку только используемый транспорт (только HTTP: ~12 кБ).

## Примеры {#examples}

Вместе с пакетом поставляются запускаемые примеры в `packages/netron-browser/examples/`:

- Базовое использование HTTP
- Подписки WebSocket
- Сценарий аутентификации
- Мультибэкенд-маршрутизация
- Пользовательские middleware

## Лучшие практики {#best-practices}

- **Используйте прокси сервисов вместо сырого `invoke`.** Типы проходят сквозным образом, а рефакторинг остаётся безопасным.
- **Один клиент на бэкенд.** Не пересоздавайте клиент при каждом рендере — относитесь к нему как к долгоживущему синглтону.
- **Подключайте `AuthenticationClient` один раз.** Для синхронизации между вкладками требуется единый экземпляр, разделяющий состояние через событие `storage`.
- **Кэшируйте идемпотентные чтения, а не операции записи.** Мутации должны инвалидировать кэш по тегу, а не кэшироваться.
- **Circuit breaker перед повторами.** `RetryManager` с настроенным `circuitBreaker` проверяет состояние размыкателя перед каждой попыткой, поэтому сработавший размыкатель не даёт циклу повторов перегружать неработающий бэкенд.
- **Явно задавайте `timeout`.** Стандартный `fetch` в браузере фактически не имеет таймаута; преобразуйте превышение ожидания в `TimeoutError` для предсказуемого UX на клиенте.
- **Ограничивайте переподключения.** `maxReconnectAttempts` предотвращает бесконечные попытки подключения во вкладках после необратимого сбоя.

## Антипаттерны {#anti-patterns}

- **Хранение токенов одновременно в cookie и `localStorage`.** Выберите один способ. Кросс-сайтовые контексты лучше работают с HttpOnly cookie; односайтовые приложения — с `localStorage` и `AuthenticationClient`.
- **Создание нового клиента на каждый вызов.** Это делает кэширование бессмысленным, ломает переподключение WS и расходует соединения.
- **Перехват обобщённого `Error`.** Вы теряете типизированный `code`; всегда проверяйте `instanceof TitanError`.
- **Совмещение параметра `retry` в `HttpClient` с методом `.retry(...)` во fluent-интерфейсе.** Двойные повторы многократно увеличивают нагрузку при сбоях; выберите только один уровень.
- **`maxReconnectAttempts: Infinity`.** Действительно упавший сервер будет бесконечно получать открытые соединения от каждой вкладки.

## Смотрите также {#see-also}

- [netron-react](./react.md) — React-хуки, построенные поверх этого клиента
- [Titan / Netron](../../titan/netron.md) — серверная часть
- [Titan / Каталог ошибок](../../titan/modules/errors-catalog.mdx) — типизированные ошибки
- [Prism](../prism/index.md) — UI-компоненты, работающие в паре с этим клиентом
