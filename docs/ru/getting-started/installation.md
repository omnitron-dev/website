---
sidebar_position: 1
id: "ru/getting-started/installation"
slug: "/ru/docs/getting-started/installation"
title: "Установка"
description: "Устанавливайте только то, что вам нужно. Серверный Netron уже входит в Titan; браузерный клиент поставляется отдельным пакетом."
locale: "ru"
canonicalId: "getting-started/installation"
canonicalSha256: "14a05e9d7cccf1b4"
---

# Установка {#installation}

[Настройте реестр проекта](./package-registry.md#project) на `https://registry.omnitron.dev/`. Он обслуживает пакеты Omnitron и проксирует сторонние зависимости. Устанавливать их можно без авторизации.

Выберите нужный пакет ниже или пройдите [быстрый старт](./quickstart.md).

| Задача | Пакет | Что вы получаете |
| --- | --- | --- |
| Запуск сервиса | `@omnitron-dev/titan` | Серверный Netron поверх HTTP, WebSocket, TCP и Unix-сокетов |
| Вызов из браузера | `@omnitron-dev/netron-browser` | Клиент, совместимый с любым UI-фреймворком |
| Добавление хуков React | `@omnitron-dev/netron-react` | Провайдеры, хуки и интеграция кэша для браузерного клиента |
| Управление процессами и стеками | `@omnitron-dev/omnitron` | CLI и демон |

## Предварительные требования {#prerequisites}

| Инструмент | Версия | Назначение |
| ---- | ------- | --- |
| **Node.js для Titan** | 22+ | Запускает сервис в быстром старте. |
| **Node.js для Omnitron** | 22.14+ для 22.x, 23.6+ для 23.x или 24+ | Демон и CLI используют SQLite через нативную привязку Node-API 10. |
| **pnpm** | 12.16.1 | Используйте версию из `packageManager` в рабочей копии платформы. У сайта документации собственная зафиксированная версия. В быстром старте используется npm. |
| **TypeScript** | Нативный компилятор 7.x | Для сборки из исходников используется нативный `tsc`. Библиотеки, обращающиеся к Compiler API, используют зафиксированный пакет совместимости TypeScript 6. |
| **Bun** (опционально) | 1.x | Приложения Titan могут работать на Bun; демону Omnitron требуется Node |
| **Deno** (опционально) | 2.x | Приложения Titan могут работать на Deno; демону Omnitron требуется Node |
| **Docker** (опционально) | latest | Требуется для развёртывания инфраструктуры через `omnitron infra` |

## Бэкенд — `@omnitron-dev/titan` {#backend--omnitron-devtitan}

Фреймворк для бэкенда. **Это единственный пакет, необходимый для
создания сервиса на Titan.** Серверный Netron — включая все
транспорты — уже находится внутри.

```bash
pnpm add @omnitron-dev/titan
```

Импорты из подпутей (используйте любой из них — все они входят в
единый пакет `@omnitron-dev/titan`):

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

Для дескриптора, который используется совместно с браузерными или React-клиентами, добавьте `@omnitron-dev/netron-protocol` в пакет контрактов и импортируйте из него `ServiceDescriptor`. Дескриптор связывает сетевое имя и версию с интерфейсом сервиса. [Сервисные контракты](../titan/netron/services.md)

Публичные точки входа Titan включают следующие подпути:

| Подпуть | Содержимое |
| ------- | -------- |
| `@omnitron-dev/titan` | `Application`, `startApp` / `createApp` / `createModule` / `defineModule` / `createToken`, а также ровно девять декораторов, реэкспортированных из `/decorators`: `Service`, `Injectable`, `Inject`, `Optional`, `Singleton`, `Transient`, `Module`, `PostConstruct`, `PreDestroy`. **Не** является корневым импортом для всего подряд — `@Public`, `@Validate`, `@Auth`, `@Cache`, `@RateLimit`, `@Memoize` и остальные находятся только в `/decorators` |
| `@omnitron-dev/titan/application` | `Application.create` и интерфейсы `OnInit` / `OnStart` / `OnStop` / `OnDestroy` |
| `@omnitron-dev/titan/lifecycle` | *Механика* жизненного цикла: `LifecycleController`, `LifecycleTimeoutError`, `bucketOf`, `LifecyclePhase`. Интерфейсы, которые вы реализуете, находятся в `/application` |
| `@omnitron-dev/titan/decorators` | Все основные декораторы (`@Service`, `@Public`, `@Validate`, `@Memoize` и др.) |
| `@omnitron-dev/titan/netron` | **Серверный API Netron** — пиры, сервисы, дескрипторы |
| `@omnitron-dev/titan/netron/transport/http` | Серверный HTTP-транспорт |
| `@omnitron-dev/titan/netron/transport/websocket` | Серверный WebSocket-транспорт |
| `@omnitron-dev/titan/netron/transport/tcp` | Серверный TCP-транспорт |
| `@omnitron-dev/titan/netron/transport/unix` | Серверный транспорт поверх Unix-сокетов |
| `@omnitron-dev/titan/netron/transport/http/middleware` | Middleware для HTTP-транспорта (аутентификация, ограничение частоты запросов, …) |
| `@omnitron-dev/titan/netron/auth` | `AuthenticationManager`, проверка JWT, сопоставление контекста RLS |
| `@omnitron-dev/titan/netron/multi-backend` | Серверная маршрутизация между несколькими бэкендами |
| `@omnitron-dev/titan/nexus` | Примитивы DI-контейнера |
| `@omnitron-dev/titan/validation` | Реэкспорт zod (`z`), `Contract` / `contract` / `ContractBuilder`, `ValidationEngine`, `ValidationMiddleware`. Декоратор `@Validate` находится в `/decorators` |
| `@omnitron-dev/titan/module/config` | `ConfigModule` (встроенный) |
| `@omnitron-dev/titan/module/logger` | `LoggerModule` (встроенный) |
| `@omnitron-dev/titan/module/rls` | Декораторы RLS |
| `@omnitron-dev/titan/errors` | Фабрики `Errors` + `TitanError` |
| `@omnitron-dev/titan/types` | Публичные экспорты только типов |
| `@omnitron-dev/titan/utils` | Внутренние утилиты |
| `@omnitron-dev/titan/tracing` | Примитивы трассировки в стиле OpenTelemetry |

Tree-shaking работает для каждого подпути. Продакшн-сборки импортируют
минимально необходимую область кода.

## Дополнительные модули бэкенда {#backend-modules-optional-14-packages}

Устанавливайте те модули, которые использует ваше приложение, и поддерживайте их на той же версии релиза, что выбрана для Titan. Например, приложение, которое предоставляет пробы готовности и записывает временные ряды, может установить модули health и metrics вместе.

```bash
pnpm add @omnitron-dev/titan-health @omnitron-dev/titan-metrics
```

В [каталоге модулей Titan](../titan/modules) перечислены опубликованные пакеты, точки их интеграции и любые дополнительные драйверы, которые им требуются.

## Браузерный клиент — `@omnitron-dev/netron-browser` {#browser-client--omnitron-devnetron-browser}

**Независимый от фреймворка RPC-клиент для браузера.** Работает с
любым фронтендом — чистым JS, React, Vue, Svelte, Solid, Angular,
Lit, обычным JS в Web Worker, рендерером Electron и т. д.

```bash
pnpm add @omnitron-dev/netron-browser
```

Прямое использование (без фреймворка):

```typescript
import { createClient } from '@omnitron-dev/netron-browser';

const client = createClient({
  url:       'https://api.example.com',
  transport: 'http',                       // 'http' | 'websocket' | 'auto'
});

await client.connect();

// Type-safe service proxy (type from your shared types package):
import type { UsersService } from '@your-app/contracts';
const users = client.service<UsersService>('users');
const user  = await users.findById('u_42');
```

Включает:

- Транспорты HTTP и WebSocket с автоматическим переподключением.
- Конвейер middleware (аутентификация, повторные попытки, кэш, предохранитель circuit breaker, трассировка).
- `AuthenticationClient` с обновлением токенов и синхронизацией между вкладками.
- `BackendPool` для маршрутизации между несколькими бэкендами.
- LRU-кэш с поддержкой stale-while-revalidate.
- Типизированные ошибки, которые передаются от сервера и обратно без потери структуры.

Подпути:

| Подпуть | Содержимое |
| ------- | -------- |
| `@omnitron-dev/netron-browser` | Корневой модуль — `createClient`, а также `AuthenticationClient`, хранилище токенов и транспорты |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/middleware` | Все встроенные middleware |
| `@omnitron-dev/netron-browser/errors` | Иерархия типизированных ошибок |

→ Полный справочник: [netron-browser](../frontend/netron/browser.md).

### Когда этот пакет не нужен {#when-youd-skip-this}

- Ваш клиент работает не в браузере. Внутри другого приложения Titan (Node /
  Bun / Deno) используйте напрямую `@omnitron-dev/titan/netron` —
  API сервера и Node-клиента имеют одинаковую форму.

## Привязки для React — `@omnitron-dev/netron-react` (только для приложений на React) {#react-bindings--omnitron-devnetron-react-only-for-react-apps}

**Хуки React, провайдеры и интеграция кэша поверх
`netron-browser`.** Устанавливайте **только**, если ваш фронтенд использует
React.

```bash
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react
```

Пакет `netron-react` зависит от `netron-browser` как от
peer-зависимости — установите оба.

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
- `<AuthProvider>` + `<AuthGuard>` + `<GuestGuard>` + `useAuth`
- `<NetronDevtools>` (панель в стиле React DevTools)
- `TestNetronProvider` для тестирования

→ Полный справочник: [netron-react](../frontend/netron/react.md).

### Для Vue / Svelte / Solid / Angular / Lit {#for-vue--svelte--solid--angular--lit}

Используйте `@omnitron-dev/netron-browser` напрямую. Объект клиента
имеет одинаковые методы независимо от фреймворка — оберните их в
примитивы реактивности вашего фреймворка (например, `reactive` во Vue,
хранилища Svelte, сигналы Solid).

Пакеты сообщества `netron-vue` / `netron-svelte` могут в точности повторять
API `netron-react`. Пока они не выпущены, прямой API
из `netron-browser` работает в любом фреймворке.

## Дизайн-система — `@omnitron-dev/prism` (опционально, React) {#design-system--omnitron-devprism-optional-react}

Более 50 компонентов MUI v9, формы на основе схем и тема оформления. **Только для React**,
поскольку MUI v9 работает на React.

```bash
pnpm add @omnitron-dev/prism
```

→ Полный справочник: [Prism](../frontend/prism).

## Утилиты (опционально) {#utilities-optional}

Пять независимых от фреймворка пакетов, которые используются внутри платформы и подходят для повторного использования:

```bash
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

Кросс-рантаймовые примитивы тестирования — Node, Bun и Deno из одного
источника. → [Тестирование](../testing).

## Супервизор (опционально) — `@omnitron-dev/omnitron` {#supervisor-opt-in--omnitron-devomnitron}

Супервизор приложений + CLI + веб-консоль + MCP-сервер.
**Опционально.** Устанавливайте только тогда, когда вы переросли одно приложение
Titan — подробнее см. в разделе
[Titan и Omnitron](../foundations/titan-vs-omnitron.md).

Для локального проектного CLI установите пакет в настроенном рабочем пространстве. Проверьте версию перед запуском любых сервисов.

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

### Сервис только с бэкендом (RPC-сервер, без фронтенда) {#backend-only-service-rpc-server-no-frontend}

```bash
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth
```

Серверный Netron с транспортами HTTP + WS + TCP + Unix уже
входит в `titan` — дополнительная установка не требуется.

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

Клиентский пакет не нужен. Используйте `@omnitron-dev/titan/netron`
напрямую на вызывающей стороне — API полностью совпадает:

```typescript
import { Netron } from '@omnitron-dev/titan/netron';
import { createNullLogger } from '@omnitron-dev/titan/module/logger';

// A logger is required; `create` also starts it, which `connect` needs.
const netron = await Netron.create(createNullLogger());
const peer   = await netron.connect('tcp://other-service:4001');
const users  = await peer.queryInterface<UsersService>('users@1.0.0');
```

## Проверка установки {#verify}

```bash
pnpm list @omnitron-dev/titan --depth 0
node --input-type=module -e "import { Application } from '@omnitron-dev/titan'; console.log(Application.name)"
```

Для Omnitron:

```bash
omnitron --version
omnitron ping
```
