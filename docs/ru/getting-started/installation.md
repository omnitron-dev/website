---
sidebar_position: 1
id: "ru/getting-started/installation"
slug: "/ru/docs/getting-started/installation"
title: "Установка"
description: "Устанавливайте только то, что вам нужно. Серверная часть Netron поставляется внутри Titan; браузерный клиент — это отдельный пакет."
locale: "ru"
canonicalId: "getting-started/installation"
canonicalSha256: "56d6e5a4e729b5ac"
---

# Установка {#installation}

[Настройте реестр проекта](./package-registry.md#project) на `https://registry.omnitron.dev/`. Он отдаёт пакеты Omnitron и проксирует сторонние зависимости. Вы можете устанавливать их без входа в систему.

Выберите нужный пакет ниже или пройдите [быстрый старт](./quickstart.md).

| Задача | Пакет | Что вы получаете |
| --- | --- | --- |
| Запуск сервиса | `@omnitron-dev/titan` | Серверная часть Netron поверх HTTP, WebSocket, TCP и Unix-сокетов |
| Вызов из браузера | `@omnitron-dev/netron-browser` | Клиент, совместимый с любым UI-фреймворком |
| Добавление хуков React | `@omnitron-dev/netron-react` | Провайдеры, хуки и интеграция кэша для браузерного клиента |
| Управление процессами и стеками | `@omnitron-dev/omnitron` | CLI и демон |

## Предварительные требования {#prerequisites}

| Инструмент | Версия | Назначение |
| ---- | ------- | --- |
| **Node.js для Titan** | 22+ | Запускает базовые сервисы Titan в быстром старте. |
| **Node.js для Lumen, `netron-react` и `testing`** | 22.12+ | В пакетах Lumen, `titan-lumen`, `netron-react` и `@omnitron-dev/testing` указано `engines.node: ">=22.12.0"`. |
| **Node.js для Omnitron** | 22.14+ в ветке 22.x, 23.6+ в ветке 23.x или 24+ | Демон и CLI используют SQLite через нативную привязку Node-API 10. |
| **pnpm** | 12.31.0 | Используйте версию, закреплённую в `packageManager` рабочего дерева платформы. У сайта документации собственная закреплённая версия. В быстром старте используется npm. |
| **TypeScript** | нативный компилятор 7.x | Сборка из исходников использует нативный `tsc`. Библиотеки, обращающиеся к Compiler API, используют закреплённый пакет совместимости TypeScript 6. |
| **Bun** (опционально) | 1.2+ | Приложения Titan (`engines.bun: ">=1.2.0"`) могут работать на Bun; для демона Omnitron требуется Node |
| **Deno** (опционально) | 2.x | Приложения Titan могут работать на Deno; для демона Omnitron требуется Node |
| **Docker** (опционально) | последняя | Требуется для развёртывания инфраструктуры с помощью `omnitron infra` |

## Бэкенд — `@omnitron-dev/titan` {#backend--omnitron-devtitan}

Бэкенд-фреймворк. **Это единственный пакет, необходимый для
создания сервиса Titan.** Серверная часть Netron — включая все
транспорты — уже входит в состав.

```bash
pnpm add @omnitron-dev/titan
```

Импорты по подпутям (используйте любой из них — все они являются
частью единого пакета `@omnitron-dev/titan`):

```typescript
// Core framework:
import { Application, Module, Service, Injectable }
  from '@omnitron-dev/titan';

// Lifecycle interfaces. The root exports OnInit and OnDestroy only;
// the other two come from the application subpath:
import { OnInit, OnDestroy }   from '@omnitron-dev/titan';
import { OnStart, OnStop }     from '@omnitron-dev/titan/application';

// Server-side Netron API. The auth managers live under their own
// subpath — `netron` itself does not re-export them:
import { Netron } from '@omnitron-dev/titan/netron';
import { AuthenticationManager, AuthorizationManager }
  from '@omnitron-dev/titan/netron/auth';

// Per-transport server (each can be enabled independently):
import { HttpTransport }      from '@omnitron-dev/titan/netron/transport/http';
import { WebSocketTransport } from '@omnitron-dev/titan/netron/transport/websocket';
import { TcpTransport }       from '@omnitron-dev/titan/netron/transport/tcp';
import { UnixTransport }      from '@omnitron-dev/titan/netron/transport/unix';

// Server-side HTTP middleware. Authentication is a factory, and the
// built-ins (rate limiting among them) are static methods on one class:
import { createAuthMiddleware, NetronBuiltinMiddleware }
  from '@omnitron-dev/titan/netron/transport/http/middleware';

// Multi-backend (server-side):
import { MultiBackendClient, createMultiBackendClient }
  from '@omnitron-dev/titan/netron/multi-backend';

// Built-in modules:
import { ConfigModule } from '@omnitron-dev/titan/module/config';
import { LoggerModule } from '@omnitron-dev/titan/module/logger';

// DI container primitives (advanced):
import { Container, createToken } from '@omnitron-dev/titan/nexus';

// Validation (`@Validate` is a decorator — see below):
import { z, Contract } from '@omnitron-dev/titan/validation';

// Typed errors:
import { Errors, ErrorCode, TitanError } from '@omnitron-dev/titan/errors';

// Decorators. The root re-exports only the nine DI ones; every
// other decorator — @Public, @Validate, @Auth, @Cache,
// @RateLimit, @Memoize, @Retry — is available ONLY from here:
import { Public, Validate, Memoize, Retry, Timeout }
  from '@omnitron-dev/titan/decorators';
```

Для дескриптора, используемого совместно с браузерными или React-клиентами, добавьте `@omnitron-dev/netron-protocol` в пакет контрактов и импортируйте из него `ServiceDescriptor`. Дескриптор связывает сетевое имя и версию с интерфейсом сервиса. [Контракты сервисов](../titan/netron/services.md)

Публичные точки входа Titan включают следующие подпути.

| Подпуть | Содержимое |
| ------- | -------- |
| `@omnitron-dev/titan` | `Application`, `startApp` / `createApp` / `createModule` / `defineModule` / `createToken` и ровно девять декораторов, реэкспортированных из `/decorators`: `Service`, `Injectable`, `Inject`, `Optional`, `Singleton`, `Transient`, `Module`, `PostConstruct`, `PreDestroy`. **Не** является корневым импортом для всего подряд — `@Public`, `@Validate`, `@Auth`, `@Cache`, `@RateLimit`, `@Memoize` и остальные находятся только в `/decorators` |
| `@omnitron-dev/titan/application` | `Application.create` и интерфейсы `OnInit` / `OnStart` / `OnStop` / `OnDestroy` |
| `@omnitron-dev/titan/lifecycle` | *Механизм* жизненного цикла: `LifecycleController`, `LifecycleTimeoutError`, `PreparedWork`, `PreparedOperation`, `bucketOf`, `LifecyclePhase`. Интерфейсы, которые вы реализуете, находятся в `/application` |
| `@omnitron-dev/titan/decorators` | Все основные декораторы (`@Service`, `@Public`, `@Validate`, `@Memoize` и др.) |
| `@omnitron-dev/titan/netron` | **Серверный API Netron** — узлы (peers), сервисы, дескрипторы |
| `@omnitron-dev/titan/netron/transport/http` | Серверный транспорт HTTP |
| `@omnitron-dev/titan/netron/transport/websocket` | Серверный транспорт WebSocket |
| `@omnitron-dev/titan/netron/transport/tcp` | Серверный транспорт TCP |
| `@omnitron-dev/titan/netron/transport/unix` | Серверный транспорт для Unix-сокетов |
| `@omnitron-dev/titan/netron/transport/http/middleware` | Промежуточное ПО (middleware) для транспорта HTTP (аутентификация, ограничение частоты запросов, …) |
| `@omnitron-dev/titan/netron/auth` | `AuthenticationManager`, проверка JWT, сопоставление контекста RLS |
| `@omnitron-dev/titan/netron/multi-backend` | Серверная маршрутизация между несколькими бэкендами |
| `@omnitron-dev/titan/nexus` | Примитивы DI-контейнера |
| `@omnitron-dev/titan/validation` | реэкспорт zod (`z`), `Contract` / `contract` / `ContractBuilder`, `checkResponseCompatibility`, `ValidationEngine`, `ValidationMiddleware`. `@Validate` находится в `/decorators` |
| `@omnitron-dev/titan/module/config` | `ConfigModule` (встроенный) |
| `@omnitron-dev/titan/module/logger` | `LoggerModule` (встроенный) |
| `@omnitron-dev/titan/module/rls` | Декораторы RLS |
| `@omnitron-dev/titan/errors` | Фабрики `Errors` + `TitanError` |
| `@omnitron-dev/titan/diagnostics` | Диагностические снимки времени выполнения и вспомогательные функции инспекции |
| `@omnitron-dev/titan/types` | Публичные экспорты только типов |
| `@omnitron-dev/titan/utils` | Внутренние утилиты |
| `@omnitron-dev/titan/tracing` | Примитивы трассировки в стиле OpenTelemetry |

Tree-shaking работает для каждого подпути. Продакшн-сборки импортируют
минимально необходимую область кода.

## Опциональные модули бэкенда {#backend-modules-optional-14-packages}

Установите модули, которые использует ваше приложение, и поддерживайте их на том же релизе, что и Titan. Например, приложение, предоставляющее проверки готовности (readiness probes) и записывающее временные ряды, может установить модули health и metrics вместе.

```bash
pnpm add @omnitron-dev/titan-health @omnitron-dev/titan-metrics
```

В [каталоге модулей Titan](../titan/modules) перечислены опубликованные пакеты, их точки интеграции и все дополнительные драйверы, которые им требуются.

## Браузерный клиент — `@omnitron-dev/netron-browser` {#browser-client--omnitron-devnetron-browser}

**Независимый от фреймворка RPC-клиент для браузера.** Работает с
любым фронтендом — чистым JS, React, Vue, Svelte, Solid, Angular,
Lit, обычным JS в Web Worker, Electron renderer и т. д.

```bash
pnpm add @omnitron-dev/netron-browser
```

Прямое использование (без фреймворка):

```typescript
import { createClient } from '@omnitron-dev/netron-browser';

const client = createClient({
  url:       'https://api.example.com',
  transport: 'http',                       // 'http' | 'websocket'
});

await client.connect();

// Type-safe service proxy (type from your shared types package):
import type { UsersService } from '@your-app/contracts';
const users = client.service<UsersService>('users');
const user  = await users.findById('u_42');
```

Включает в себя:

- Транспорты HTTP + WebSocket с автоматическим переподключением.
- Конвейер middleware (аутентификация, ошибки аутентификации, CSRF, логирование, замер времени, преобразование ошибок).
- `AuthenticationClient` с обновлением токенов и синхронизацией между вкладками.
- `BackendPool` для маршрутизации между несколькими бэкендами.
- LRU-кэш со стратегией stale-while-revalidate.
- Типизированные ошибки, которые передаются с сервера и обратно без потери структуры.

Подпути:

| Подпуть | Содержимое |
| ------- | -------- |
| `@omnitron-dev/netron-browser` | Корень — `createClient`, `watchAuthScope`, `AuthenticationClient`, хранилище токенов и транспорты |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `HttpRefusalError`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/backend` | `BackendClient` с ленивой загрузкой транспортов |
| `@omnitron-dev/netron-browser/client/multi-backend` | `MultiBackendClient` и `createMultiBackendClient` с ленивой загрузкой транспортов |
| `@omnitron-dev/netron-browser/client/http` | `HttpClient` — автономный клиент транспорта HTTP |
| `@omnitron-dev/netron-browser/client/websocket` | `WebSocketClient` — автономный клиент транспорта WebSocket |
| `@omnitron-dev/netron-browser/middleware` | Все встроенные middleware и `errorStatus` |
| `@omnitron-dev/netron-browser/errors` | Иерархия типизированных ошибок (`NetronError`, `TitanError`, `ErrorCode`, `Errors`, `toTitanError`; `HttpRefusalError` экспортируется как тип из корня и `/client`) |
| `@omnitron-dev/netron-browser/packet` | Кодеры/декодеры сетевых пакетов и типы |
| `@omnitron-dev/netron-browser/types` | TypeScript-типы для клиента, аутентификации, транспортов и работы с несколькими бэкендами |
| `@omnitron-dev/netron-browser/utils` | Вспомогательные функции браузерного клиента |

→ Полный справочник: [netron-browser](../frontend/netron/browser.md).

### Когда этот пакет не нужен {#when-youd-skip-this}

- Ваш клиент — не браузер. Внутри другого приложения Titan (Node /
  Bun / Deno) используйте `@omnitron-dev/titan/netron` напрямую —
  серверный API и API клиента для Node имеют одинаковую структуру.

## Привязки для React — `@omnitron-dev/netron-react` (только для React-приложений) {#react-bindings--omnitron-devnetron-react-only-for-react-apps}

**React-хуки, провайдеры и интеграция кэша поверх
`netron-browser`.** Устанавливайте **только** если ваш фронтенд использует
React.

```bash
pnpm add @omnitron-dev/netron-react
```

`@omnitron-dev/netron-react` объявляет `@omnitron-dev/netron-browser` как прямую
зависимость (а `react` / `react-dom` `>=18.0.0 || >=19.0.0` как peer-зависимости).
Добавьте `@omnitron-dev/netron-browser` также и в ваш собственный `package.json`,
если ваше приложение импортирует из него напрямую (например,
`AuthenticationClient` или подпути транспортов).

```tsx
import { NetronReactClient, NetronProvider, useService }
  from '@omnitron-dev/netron-react';

const client = new NetronReactClient({ url: 'https://api.example.com' });

function App() {
  return <NetronProvider client={client}>...</NetronProvider>;
}

function UserCard({ id }: { id: string }) {
  const users = useService<UsersService>('users');
  const { data, isLoading } = users.findById.useQuery([id]);
  return isLoading ? <Skeleton /> : <div>{data?.email}</div>;
}
```

Предоставляет:

- `useQuery` / `useMutation` / `useSubscription` /
  `useInfiniteQuery` / `useQueries` / `useService`
- `<NetronProvider>` / `<MultiBackendProvider>`
- `<AuthProvider>` + `<AuthGuard>` + `<GuestGuard>` + `useAuth` (экспортируются из `@omnitron-dev/netron-react/auth`)
- `<NetronDevtools>` (в настоящее время заглушка, возвращающая `null`, экспортируется из `@omnitron-dev/netron-react/devtools`)
- `TestNetronProvider` для тестирования (экспортируется из `@omnitron-dev/netron-react/test`)

→ Полный справочник: [netron-react](../frontend/netron/react.md).

### Для Vue / Svelte / Solid / Angular / Lit {#for-vue--svelte--solid--angular--lit}

Используйте `@omnitron-dev/netron-browser` напрямую. Объект клиента
имеет одинаковые методы независимо от фреймворка — оберните их в
примитивы реактивности вашего фреймворка (например, `reactive` во Vue,
хранилища Svelte, сигналы Solid).

Пакеты сообщества `netron-vue` / `netron-svelte` могут в точности
повторять API `netron-react`. Пока они не выпущены, прямой API из
`netron-browser` работает в любом фреймворке.

## Дизайн-система — `@omnitron-dev/prism` (опционально, React) {#design-system--omnitron-devprism-optional-react}

Более 50 компонентов MUI v9, формы с поддержкой схем, тема оформления. **Только для React**,
поскольку MUI v9 основан на React.

```bash
pnpm add @omnitron-dev/prism
```

→ Полный справочник: [Prism](../frontend/prism).

## Публикация документации — Lumen (опционально) {#documentation-publishing--lumen}

```bash
pnpm add @omnitron-dev/lumen @omnitron-dev/lumen-ast @omnitron-dev/lumen-ui
# Optional Docusaurus migration CLI and Titan-hosted document services:
pnpm add -D @omnitron-dev/lumen-migrate
pnpm add @omnitron-dev/titan-lumen
```

→ Полный справочник: [Обзор Lumen](../lumen/overview.md).

## Утилиты (опционально) {#utilities-optional}

Шесть независимых от фреймворка пакетов, используемых внутри платформы и пригодных для повторного использования:

```bash
pnpm add @omnitron-dev/access         # dependency-free roles, permission catalogs and compiled checks
pnpm add @omnitron-dev/common         # type predicates, promise helpers, data structures
pnpm add @omnitron-dev/cuid           # collision-resistant URL-safe IDs
pnpm add @omnitron-dev/eventemitter   # async event emitter (parallel/serial/reduce)
pnpm add @omnitron-dev/msgpack        # MessagePack + native JS types (Date, Map, Set, …)
pnpm add @omnitron-dev/kb             # knowledge-base framework (server-side)
```

→ Полный справочник: [Утилиты](../utilities).

## Утилиты для тестирования (только для разработки) {#testing-utilities-dev-only}

```bash
pnpm add -D @omnitron-dev/testing
```

Кросс-рантаймовые примитивы тестирования — Node + Bun + Deno из одного
исходного кода. → [Тестирование](../testing).

## Супервизор (опционально) — `@omnitron-dev/omnitron` {#supervisor-opt-in--omnitron-devomnitron}

Супервизор приложений + CLI + веб-консоль + MCP-сервер.
**Опционально.** Устанавливайте только тогда, когда перерастёте одно приложение
Titan — см.
[Titan и Omnitron](../foundations/titan-vs-omnitron.md).

Для локального CLI в рамках проекта установите пакет в настроенное рабочее пространство (workspace). Проверьте версию перед запуском любых сервисов.

```bash
pnpm add -D @omnitron-dev/omnitron
pnpm exec omnitron --version
```

Для глобальной команды укажите реестр явно.

```bash
npm install -g @omnitron-dev/omnitron --registry=https://registry.omnitron.dev/
omnitron --version
```

→ Полный справочник: [Omnitron](../omnitron/overview.md).

## Матрицы установки — типовые конфигурации {#install-matrices--common-setups}

### Только бэкенд-сервис (RPC-сервер, без фронтенда) {#backend-only-service-rpc-server-no-frontend}

```bash
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth
```

Серверная часть Netron с транспортами HTTP + WS + TCP + Unix уже
находится внутри `titan` — дополнительная установка не требуется.

### Бэкенд + браузерный клиент (любой фронтенд-фреймворк) {#backend--browser-client-any-frontend-framework}

```bash
# Backend:
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth

# Browser (works for Vue / Svelte / Solid / Angular / Lit / vanilla):
pnpm add @omnitron-dev/netron-browser
```

### Бэкенд + фронтенд на React {#backend--react-frontend}

```bash
# Backend:
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth

# Frontend (React-specific):
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react @omnitron-dev/prism
```

### Полная платформа под управлением супервизора {#full-operator-supervised-platform}

```bash
pnpm add -D @omnitron-dev/omnitron
```

### Межсервисное взаимодействие (одно приложение Titan вызывает другое) {#service-to-service-one-titan-app-calling-another}

Отдельный клиентский пакет не нужен. Используйте `@omnitron-dev/titan/netron`
напрямую в вызывающем сервисе — API тот же:

```typescript
import { Netron } from '@omnitron-dev/titan/netron';
import { createNullLogger } from '@omnitron-dev/titan/module/logger';

// A logger is required; `create` also starts it, which `connect` needs.
const netron = await Netron.create(createNullLogger());
const peer   = await netron.connect('tcp://other-service:4001');
const users  = await peer.queryInterface<UsersService>('users@1.0.0');
```

## Проверка {#verify}

```bash
pnpm list @omnitron-dev/titan --depth 0
node --input-type=module -e "import { Application } from '@omnitron-dev/titan'; console.log(Application.name)"
```

Для Omnitron:

```bash
omnitron --version
omnitron ping
```
