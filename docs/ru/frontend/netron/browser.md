---
sidebar_position: 3
id: "ru/frontend/netron/browser"
slug: "/ru/docs/frontend/netron/browser"
title: "Клиент netron-browser"
description: "Оптимизированный для браузера RPC-клиент Netron — HTTP / WebSocket / мультибэкенд."
locale: "ru"
canonicalId: "frontend/netron/browser"
canonicalSha256: "af0dd6a4989e9318"
---

# netron-browser {#netron-browser}

`@omnitron-dev/netron-browser` — это **независимый от фреймворка
браузерный RPC-клиент** для сервисов Titan. Двойной транспорт
(HTTP + WebSocket), типобезопасные прокси сервисов, конвейер
middleware (аутентификация / логирование / замер времени / преобразование ошибок / CSRF),
опциональный fluent HTTP-интерфейс для кэширования / повторов /
circuit breaking, клиент `AuthenticationClient` с межвкладочной синхронизацией и
пул мультибэкенда для взаимодействия с несколькими серверами Netron.

> **Работает с любым фронтендом.** Vanilla JS, Vue, Svelte, Solid,
> Angular, Lit, React, Web Workers, рендереры Electron —
> везде, где можно выполнить `import` ES-модуля. Не привязан к React.
> Хуки, провайдеры и интеграция с кэшем для React описаны в
> [netron-react](./react.md) — **опциональном** слое поверх
> этого пакета.
>
> **Серверная часть** находится внутри Titan в
> `@omnitron-dev/titan/netron` (со всеми четырьмя транспортами). Используйте
> этот клиент в паре с этим сервером.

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

> Кэширование, расширенные повторы и circuit breaking **не** входят в
> конвейер вызовов — они находятся в опциональном [fluent HTTP-интерфейсе](#fluent-http-interface--caching-retry-circuit-breaking),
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

`createClient` по умолчанию выбирает HTTP. Укажите `'websocket'` для бинарного
слушателя Netron. В обоих случаях передайте абсолютный базовый URL.

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

Прямой HTTP-клиент повторяет сетевой сбой только в том случае, если клиент разрешает
повторы и данный вызов объявлен с `idempotent: true`. Отмена и истечение дедлайна
завершают вызов. Переподключение WebSocket открывает новое соединение;
вызовы, всё ещё ожидающие ответа на закрытом сокете, отклоняются.

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

Подробнее о формате передачи, рукопожатии, событиях переподключения
и политиках повторов читайте в разделе [Транспорты](./transports.md). О кэшировании и дедупликации отдельных чтений см.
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

Прокси — это объект `Proxy`, который преобразует любое обращение к свойству в
RPC-вызов к указанному сервису. Генерация кода не требуется —
достаточно общего `.d.ts`.

### Дескриптор сервиса {#service-descriptor}

```typescript
const desc = await client.getServiceDescriptor('users');
// desc.methods, desc.subscriptions, desc.types, ...
```

Полезно для создания универсальных интерфейсов, инспектирующих сервис во время
выполнения.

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

У каждого middleware есть `priority` — меньшее значение выполняется раньше в пределах своего
этапа.

### Встроенные middleware {#built-in-middleware}

Все встроенные middleware представляют собой **фабричные функции** (`create*`):

| Middleware | Этап | Назначение |
| ---------- | ---- | ---------- |
| `createAuthMiddleware` | pre | Добавляет `Authorization: Bearer ...` от поставщика токенов |
| `createLoggingMiddleware` | pre + post + error | Структурированное логирование запросов и ответов |
| `createTimingMiddleware` | pre + post | Метрики длительности каждого вызова |
| `createErrorTransformMiddleware` | error | Нормализует транспортные ошибки к единому виду |
| `createCsrfMiddleware` | pre | Добавляет заголовок CSRF double-submit (режим cookie) |

> Middleware для повторов, кэширования или circuit breaker **отсутствуют**.
> Повторы — это параметр `HttpClient`; кэширование и circuit breaking
> находятся в [fluent HTTP-интерфейсе](#fluent-http-interface--caching-retry-circuit-breaking).
> См. [Middleware → Что не является middleware](./middleware.md#not-middleware).

```typescript
import {
  createAuthMiddleware,
  createLoggingMiddleware,
} from '@omnitron-dev/netron-browser';

client.use(createAuthMiddleware({ tokenProvider: { getToken: () => localStorage.getItem('token') } }));
client.use(createLoggingMiddleware({ logRequestPayload: false }));
```

### Пользовательские middleware {#custom-middleware}

Middleware — это обычная функция `(ctx, next) => Promise<void>`;
зарегистрируйте её с помощью `client.use(fn, config?, stage?)`:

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

Полную структуру контекста, этапы и правила регистрации см. в разделе [Middleware](./middleware.md).

## Fluent HTTP-интерфейс — кэширование, повторы, circuit breaking {#fluent-http-interface--caching-retry-circuit-breaking}

Для вызовов через HTTP-транспорт вы можете использовать **fluent-интерфейс**,
который добавляет кэширование на уровне вызова, повторы, дедупликацию, таймаут и
другие возможности — не затрагивая конвейер middleware. Он доступен
через `queryFluentInterface<T>(...)` HTTP-пира (только HTTP-транспорт;
недоступен через WebSocket):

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
(или вызовите его напрямую на прокси) для выполнения. Настройка
применяется к этому конкретному вызову.

> Примитивы fluent-интерфейса (`FluentInterface`, `HttpCacheManager`,
> `RetryManager`, `QueryBuilder`, `CircuitBreakerOptions`,
> `CacheOptions`, `RetryOptions`) реэкспортируются из корня пакета
> и используются совместно с `@omnitron-dev/netron-http-core`.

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

Общий `HttpCacheManager` можно прикрепить к пиру, чтобы каждый
создаваемый им fluent-интерфейс использовал один и тот же кэш и статистику — а также
чтобы вы могли инвалидировать записи по **тегу** (форма `invalidate()` с массивом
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
> кэширует. Используйте fluent-интерфейс (или кэш запросов netron-react —
> см. [Кэширование](./caching.md)) для кэширования ответов.

`LRUCache` (из `@omnitron-dev/netron-browser/utils`) — это
утилита ограниченного кэша общего назначения, а не middleware кэширования
запросов.

### Повторы и circuit breaking {#retry--circuit-breaking}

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

Circuit breaking настраивается в `RetryManager` через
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

Когда прерыватель разомкнут (open), вызовы немедленно завершаются ошибкой `TitanError`
(`code: ErrorCode.SERVICE_UNAVAILABLE`, сообщение
`"Circuit breaker is open"`), пока не истечёт период охлаждения (cooldown); после
охлаждения выполняется один пробный запрос, и успех закрывает прерыватель. Отдельного класса
`CircuitOpenError` нет — проверяйте `e.code === ErrorCode.SERVICE_UNAVAILABLE`.

## Аутентификация {#authentication}

Фактическим классом является **`AuthenticationClient`** (из
`@omnitron-dev/netron-browser`) — класса `AuthManager` не существует.
Создайте экземпляр, прикрепите его к транспортному клиенту, затем управляйте им
с помощью `setAuth()` / `clearAuth()` / `logout()`:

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
  / `MemoryTokenStorage` (по умолчанию) / `NoopTokenStorage` (режим cookie).
- **Автообновление** — планирует обновление до истечения срока действия через
  `refreshConfig`; `refreshToken()` объединяет конкурентные вызовы.
- **Межвкладочная синхронизация** — вход / выход в одной вкладке распространяется
  на все открытые вкладки (через событие `storage`).
- **Таймаут неактивности** — автоматический вызов `clearAuth()` после N мс отсутствия
  активности (`inactivityConfig`).
- **События** — `auth.on('authenticated' | 'token-refreshed' | 'unauthenticated' | 'error' | 'inactivity', cb)`.

Текущий токен можно прочитать с помощью `auth.getToken()` (синхронно,
`string | undefined`), а статус проверить с помощью
`auth.isAuthenticated()`. Полный справочник — хранилища,
транспорты токенов, режим cookie — см. в разделе
[Аутентификация](./auth.md).

## Мультибэкенд-клиент {#multi-backend-client}

Когда приложение общается с несколькими серверами Netron — например, один для
идентификации, один для медиа, один для аналитики — оберните каждый в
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
используется `RegExp`. Вызов, не подходящий ни под одно правило, отправляется в
`defaultBackend`, а не выбрасывает ошибку.

### Проверки работоспособности {#health-checks}

`enableHealthChecks` (по умолчанию выключено) и `healthCheckInterval`
(30с) заставляют пул опрашивать свои бэкенды. Маршрутизация не переключается
с нездорового бэкенда автоматически — карты отказоустойчивости (failover map) и
политики `onUnhealthy` нет; вызов к недоступному бэкенду завершается ошибкой, как и
любой другой вызов.

→ [Мультибэкенд](./multi-backend.md) — маршрутизация, аутентификация для каждого бэкенда
и React-провайдер.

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
| `@omnitron-dev/netron-browser` | Всё, включая `AuthenticationClient` и вспомогательные средства хранения + транспорта токенов |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | Только `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | Только `WebSocketClient` |
| `@omnitron-dev/netron-browser/middleware` | Все встроенные middleware |
| `@omnitron-dev/netron-browser/packet` | Помощники формата передачи (редко используются напрямую) |
| `@omnitron-dev/netron-browser/errors` | Зеркало иерархии `TitanError` |
| `@omnitron-dev/netron-browser/utils` | Разбор URL, нормализация заголовков, `LRUCache` |
| `@omnitron-dev/netron-browser/types` | Все публичные типы |

Подпутей `/core`, `/core-tasks`, `/transport` или `/routing` не существует — эти
строки описывали структуру, которой нет в пакете, и импорт по любому
из них не разрешится. То, к чему они относились, находится в корне или в `/client`.
`AuthenticationClient` также находится в корне, а не в подпути `/auth`.

## Характеристики производительности {#performance-characteristics}

| Операция | Затраты |
| -------- | ------- |
| HTTP RPC по LAN | 0.5–2 мс |
| WebSocket RPC после подключения | 0.1–0.5 мс |
| Холодное переподключение WS | 100 мс – 1 с (зависит от backoff) |
| Кэшированный вызов (попадание в LRU) | ~0.01 мс (без сети) |
| Накладные расходы middleware на вызов | ~0.05 мс на каждое зарегистрированное middleware |
| Обращение к прокси | ~0.01 мс на чтение свойства |

Размер бандла: ~20–30 кБ в gzip для корневого импорта. Импорты из подпутей
позволяют включать только используемый транспорт (только HTTP: ~12 кБ).

## Примеры {#examples}

В пакете поставляются готовые к запуску примеры в
`packages/netron-browser/examples/`, охватывающие:

- Базовое использование HTTP
- Подписки WebSocket
- Сценарий аутентификации
- Маршрутизацию мультибэкенда
- Пользовательские middleware

## Лучшие практики {#best-practices}

- **Используйте прокси сервисов, а не сырой `invoke`.** Типы проходят насквозь;
  рефакторинг остаётся безопасным.
- **Один клиент на бэкенд.** Не пересоздавайте клиент при каждом рендере —
  относи́тесь к клиенту как к долгоживущему синглтону.
- **Подключайте `AuthenticationClient` один раз.** Межвкладочная синхронизация требует
  единого экземпляра для обмена состоянием через событие `storage`.
- **Кэшируйте идемпотентные чтения, а не записи.** Мутации должны
  инвалидировать кэш по тегу, а не кэшироваться.
- **Circuit breaker перед повторами.** `RetryManager`, настроенный
  с `circuitBreaker`, проверяет прерыватель перед каждой попыткой,
  поэтому сработавший прерыватель не даёт циклу повторов перегружать
  неработающий бэкенд.
- **Задавайте `timeout` явно.** Настройки `fetch` в браузере по умолчанию
  фактически не имеют таймаута; преобразуйте его в `TimeoutError` для предсказуемого
  клиентского UX.
- **Ограничивайте переподключения.** `maxReconnectAttempts` предотвращает бесконечные
  попытки подключения вкладок после постоянного сбоя.

## Антипаттерны {#anti-patterns}

- **Хранение токенов в cookies + localStorage.** Выберите что-то одно. Межсайтовые
  контексты лучше работают с HttpOnly-куками; односайтовые
  приложения лучше работают с localStorage + `AuthenticationClient`.
- **Новый клиент на каждый вызов.** Сводит на нет кэширование, ломает переподключение WS,
  тратит соединения впустую.
- **Общий перехват `Error`.** Вы теряете типизированный `code`;
  всегда проверяйте `instanceof TitanError`.
- **Совмещение параметра `retry` в `HttpClient` с fluent `.retry(...)`.** Двойные повторы усиливают нагрузку при сбоях; выберите один
  слой.
- **`maxReconnectAttempts: Infinity`.** Действительно неработающий сервер
  будет бесконечно удерживать открытые соединения из каждой вкладки.

## Смотрите также {#see-also}

- [netron-react](./react.md) — React-хуки, построенные поверх этого клиента
- [Titan / Netron](../../titan/netron.md) — серверная часть
- [Titan / Каталог ошибок](../../titan/modules/errors-catalog.mdx) — типизированные ошибки
- [Prism](../prism/index.md) — UI-компоненты, работающие в паре с этим клиентом
