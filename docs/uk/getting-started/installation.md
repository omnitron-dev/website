---
sidebar_position: 1
id: "uk/getting-started/installation"
slug: "/uk/docs/getting-started/installation"
title: "Встановлення"
description: "Встановлюйте лише те, що вам потрібно. Серверна частина Netron постачається всередині Titan; браузерний клієнт — це окремий пакет."
locale: "uk"
canonicalId: "getting-started/installation"
canonicalSha256: "5f273109719e1ae2"
---

# Встановлення {#installation}

[Налаштуйте реєстр проєкту](./package-registry.md#project) на `https://registry.omnitron.dev/`. Він обслуговує пакети Omnitron і проксує сторонні залежності. Ви можете встановлювати їх без входу в систему.

Оберіть пакет нижче або запустіть [швидкий старт](./quickstart.md).

| Завдання | Пакет | Що ви отримуєте |
| --- | --- | --- |
| Запустити сервіс | `@omnitron-dev/titan` | Серверний Netron поверх HTTP, WebSocket, TCP і Unix-сокетів |
| Викликати його з браузера | `@omnitron-dev/netron-browser` | Клієнт, сумісний із будь-яким UI-фреймворком |
| Додати React-хуки | `@omnitron-dev/netron-react` | Провайдери, хуки та інтеграція кешу для браузерного клієнта |
| Керувати процесами та стеками | `@omnitron-dev/omnitron` | CLI та демон |

## Передумови {#prerequisites}

| Інструмент | Версія | Призначення |
| ---- | ------- | --- |
| **Node.js для Titan** | 22+ | Запускає базові сервіси Titan у швидкому старті. |
| **Node.js для Lumen, `netron-react` і `testing`** | 22.12+ | Задеклароване поле `engines.node: ">=22.12.0"` у пакетах Lumen, `titan-lumen`, `netron-react` і `@omnitron-dev/testing`. |
| **Node.js для Omnitron** | 22.14+ на 22.x, 23.6+ на 23.x або 24+ | Демон і CLI використовують SQLite через нативну прив'язку Node-API 10. |
| **pnpm** | 12.31.0 | Використовуйте зафіксоване значення `packageManager` з репозиторію платформи. Сайт документації має власну фіксацію. У швидкому старті використовується npm. |
| **TypeScript** | Нативний компілятор 7.x | Збірки з вихідного коду використовують нативний `tsc`. Бібліотеки, що працюють із Compiler API, використовують зафіксований пакет сумісності TypeScript 6. |
| **Bun** (опціонально) | 1.2+ | Застосунки Titan (`engines.bun: ">=1.2.0"`) можуть працювати на Bun; демону Omnitron потрібен Node |
| **Deno** (опціонально) | 2.x | Застосунки Titan можуть працювати на Deno; демону Omnitron потрібен Node |
| **Docker** (опціонально) | latest | Потрібен для розгортання інфраструктури через `omnitron infra` |

## Бекенд — `@omnitron-dev/titan` {#backend--omnitron-devtitan}

Бекенд-фреймворк. **Це єдиний пакет, необхідний для
створення сервісу Titan.** Серверний Netron — включно з усіма
транспортами — вже вбудований у нього.

```bash
pnpm add @omnitron-dev/titan
```

Імпорти підшляхів (використовуйте будь-який із них — усі вони є частиною
єдиного пакета `@omnitron-dev/titan`):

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

Для дескриптора, спільного з браузерними або React-клієнтами, додайте `@omnitron-dev/netron-protocol` до пакета контрактів та імпортуйте з нього `ServiceDescriptor`. Дескриптор пов'язує мережеве ім'я та версію з інтерфейсом сервісу. [Контракти сервісів](../titan/netron/services.md)

Публічні точки входу Titan включають наведені нижче.

| Підшлях | Вміст |
| ------- | -------- |
| `@omnitron-dev/titan` | `Application`, `startApp` / `createApp` / `createModule` / `defineModule` / `createToken` та рівно дев'ять декораторів, реекспортованих із `/decorators`: `Service`, `Injectable`, `Inject`, `Optional`, `Singleton`, `Transient`, `Module`, `PostConstruct`, `PreDestroy`. Це **не** кореневий імпорт для всього — `@Public`, `@Validate`, `@Auth`, `@Cache`, `@RateLimit`, `@Memoize` та решта доступні лише в `/decorators` |
| `@omnitron-dev/titan/application` | `Application.create` та інтерфейси `OnInit` / `OnStart` / `OnStop` / `OnDestroy` |
| `@omnitron-dev/titan/lifecycle` | *Механізм* життєвого циклу: `LifecycleController`, `LifecycleTimeoutError`, `PreparedWork`, `PreparedOperation`, `bucketOf`, `LifecyclePhase`. Інтерфейси, які ви реалізуєте, розташовані в `/application` |
| `@omnitron-dev/titan/decorators` | Усі основні декоратори (`@Service`, `@Public`, `@Validate`, `@Memoize` тощо) |
| `@omnitron-dev/titan/netron` | **Серверний API Netron** — вузли (peers), сервіси, дескриптори |
| `@omnitron-dev/titan/netron/transport/http` | Серверний HTTP-транспорт |
| `@omnitron-dev/titan/netron/transport/websocket` | Серверний WebSocket-транспорт |
| `@omnitron-dev/titan/netron/transport/tcp` | Серверний TCP-транспорт |
| `@omnitron-dev/titan/netron/transport/unix` | Серверний транспорт на Unix-сокетах |
| `@omnitron-dev/titan/netron/transport/http/middleware` | Проміжне ПЗ HTTP-транспорту (автентифікація, обмеження частоти запитів тощо) |
| `@omnitron-dev/titan/netron/auth` | `AuthenticationManager`, перевірка JWT, зіставлення контексту RLS |
| `@omnitron-dev/titan/netron/multi-backend` | Серверна маршрутизація між кількома бекендами |
| `@omnitron-dev/titan/nexus` | Примітиви DI-контейнера |
| `@omnitron-dev/titan/validation` | Реекспорт zod (`z`), `Contract` / `contract` / `ContractBuilder`, `checkResponseCompatibility`, `ValidationEngine`, `ValidationMiddleware`. `@Validate` розташований у `/decorators` |
| `@omnitron-dev/titan/module/config` | `ConfigModule` (вбудований) |
| `@omnitron-dev/titan/module/logger` | `LoggerModule` (вбудований) |
| `@omnitron-dev/titan/module/rls` | Декоратори RLS |
| `@omnitron-dev/titan/errors` | Фабрики `Errors` + `TitanError` |
| `@omnitron-dev/titan/diagnostics` | Знімки діагностики середовища виконання та допоміжні утиліти інспекції |
| `@omnitron-dev/titan/types` | Публічні експорти лише для типів |
| `@omnitron-dev/titan/utils` | Внутрішні утиліти |
| `@omnitron-dev/titan/tracing` | Примітиви трасування у стилі OpenTelemetry |

Tree-shaking працює для кожного підшляху. Продакшн-збірки імпортують
лише мінімально необхідну область коду.

## Додаткові модулі бекенду {#backend-modules-optional-14-packages}

Встановлюйте модулі, які використовує ваш застосунок, та тримайте їх на тому самому релізі, який обрано для Titan. Наприклад, застосунок, що надає перевірки готовності (readiness probes) і записує часові ряди, може встановити модулі health та metrics разом.

```bash
pnpm add @omnitron-dev/titan-health @omnitron-dev/titan-metrics
```

[Каталог модулів Titan](../titan/modules) містить список опублікованих пакетів, їхні точки інтеграції та будь-які додаткові драйвери, що для них потрібні.

## Браузерний клієнт — `@omnitron-dev/netron-browser` {#browser-client--omnitron-devnetron-browser}

**Незалежний від фреймворку RPC-клієнт для браузера.** Працює з
будь-яким фронтендом — чистим JS, React, Vue, Svelte, Solid, Angular,
Lit, звичайним JS у Web Worker, рендерером Electron тощо.

```bash
pnpm add @omnitron-dev/netron-browser
```

Використання напряму (без фреймворку):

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

Включає:

- Транспорти HTTP + WebSocket з автоматичним перепідключенням.
- Конвеєр проміжного ПЗ (автентифікація, повторні спроби, кеш, circuit breaker, трасування).
- `AuthenticationClient` з оновленням токенів та синхронізацією між вкладками.
- `BackendPool` для маршрутизації між кількома бекендами.
- LRU-кеш із політикою stale-while-revalidate.
- Типізовані помилки, що проходять шлях від сервера й назад без втрати структури.

Підшляхи:

| Підшлях | Вміст |
| ------- | -------- |
| `@omnitron-dev/netron-browser` | Корінь — `createClient`, `watchAuthScope`, `AuthenticationClient`, сховище токенів і транспорти |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `HttpRefusalError`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/backend` | `BackendClient` із відкладеним завантаженням для кожного транспорту |
| `@omnitron-dev/netron-browser/client/multi-backend` | `MultiBackendClient` і `createMultiBackendClient` із відкладеним завантаженням для кожного транспорту |
| `@omnitron-dev/netron-browser/client/http` | Автономний клієнт HTTP-транспорту `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | Автономний клієнт WebSocket-транспорту `WebSocketClient` |
| `@omnitron-dev/netron-browser/middleware` | Усе вбудоване проміжне ПЗ та `errorStatus` |
| `@omnitron-dev/netron-browser/errors` | Ієрархія типізованих помилок (`RefusalError`, `NetronError`, `TitanError`, `ErrorCode`) |
| `@omnitron-dev/netron-browser/packet` | Кодери/декодери мережевих пакетів і типи |
| `@omnitron-dev/netron-browser/types` | TypeScript-типи для клієнта, автентифікації, транспорту та роботи з кількома бекендами |
| `@omnitron-dev/netron-browser/utils` | Допоміжні утиліти браузерного клієнта |

→ Повний довідник: [netron-browser](../frontend/netron/browser.md).

### Коли це можна пропустити {#when-youd-skip-this}

- Ваш клієнт — не браузер. Усередині іншого застосунку Titan (Node /
  Bun / Deno) використовуйте `@omnitron-dev/titan/netron` напряму —
  серверний API та Node-клієнтський API мають однакову форму.

## Прив'язки до React — `@omnitron-dev/netron-react` (лише для React-застосунків) {#react-bindings--omnitron-devnetron-react-only-for-react-apps}

**React-хуки, провайдери та інтеграція кешу поверх
`netron-browser`.** Встановлюйте **лише**, якщо ваш фронтенд використовує
React.

```bash
pnpm add @omnitron-dev/netron-react
```

`@omnitron-dev/netron-react` декларує `@omnitron-dev/netron-browser` як пряму
залежність (а `react` / `react-dom` `>=18.0.0 || >=19.0.0` — як peer-залежності).
Додайте `@omnitron-dev/netron-browser` також і до вашого власного `package.json`,
щоразу коли ваш застосунок імпортує з нього напряму (наприклад,
`AuthenticationClient` або підшляхи транспортів).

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

Надає:

- `useQuery` / `useMutation` / `useSubscription` /
  `useInfiniteQuery` / `useQueries` / `useService`
- `<NetronProvider>` / `<MultiBackendProvider>`
- `<AuthProvider>` + `<AuthGuard>` + `<GuestGuard>` + `useAuth`
- `<NetronDevtools>` (панель у стилі React DevTools)
- `TestNetronProvider` для тестування

→ Повний довідник: [netron-react](../frontend/netron/react.md).

### Для Vue / Svelte / Solid / Angular / Lit {#for-vue--svelte--solid--angular--lit}

Використовуйте `@omnitron-dev/netron-browser` напряму. Об'єкт клієнта
має ідентичні методи незалежно від фреймворку — обгорніть їх у
примітиви реактивності вашого фреймворку (наприклад, `reactive` у Vue,
сховища Svelte, сигнали Solid).

Пакети спільноти `netron-vue` / `netron-svelte` можуть точно відтворювати
API `netron-react`. Поки вони не вийшли, прямий API з
`netron-browser` працює в будь-якому фреймворку.

## Дизайн-система — `@omnitron-dev/prism` (опціонально, React) {#design-system--omnitron-devprism-optional-react}

50+ компонентів MUI v9, форми на основі схем, теми оформлення. **Лише для React**,
оскільки MUI v9 — це React-бібліотека.

```bash
pnpm add @omnitron-dev/prism
```

→ Повний довідник: [Prism](../frontend/prism).

## Публікація документації — Lumen (опціонально) {#documentation-publishing--lumen}

```bash
pnpm add @omnitron-dev/lumen @omnitron-dev/lumen-ast @omnitron-dev/lumen-ui
# Optional Docusaurus migration CLI and Titan-hosted document services:
pnpm add -D @omnitron-dev/lumen-migrate
pnpm add @omnitron-dev/titan-lumen
```

→ Повний довідник: [Огляд Lumen](../lumen/overview.md).

## Утиліти (опціонально) {#utilities-optional}

Шість незалежних від фреймворку пакетів, що використовуються всередині платформи та придатні для повторного використання:

```bash
pnpm add @omnitron-dev/access         # dependency-free roles, permission catalogs and compiled checks
pnpm add @omnitron-dev/common         # type predicates, promise helpers, data structures
pnpm add @omnitron-dev/cuid           # collision-resistant URL-safe IDs
pnpm add @omnitron-dev/eventemitter   # async event emitter (parallel/serial/reduce)
pnpm add @omnitron-dev/msgpack        # MessagePack + native JS types (Date, Map, Set, …)
pnpm add @omnitron-dev/kb             # knowledge-base framework (server-side)
```

→ Повний довідник: [Утиліти](../utilities).

## Утиліти для тестування (лише для розробки) {#testing-utilities-dev-only}

```bash
pnpm add -D @omnitron-dev/testing
```

Крос-рантаймні примітиви тестування — Node + Bun + Deno з єдиного
джерела. → [Тестування](../testing).

## Супервізор (опціонально) — `@omnitron-dev/omnitron` {#supervisor-opt-in--omnitron-devomnitron}

Супервізор застосунків + CLI + вебконсоль + MCP-сервер.
**Опціонально.** Встановлюйте лише тоді, коли ви переросли один
застосунок Titan — див.
[Titan проти Omnitron](../foundations/titan-vs-omnitron.md).

Для локального CLI проєкту встановіть пакет у налаштований робочий простір. Перевірте версію перед запуском будь-яких сервісів.

```bash
pnpm add -D @omnitron-dev/omnitron
pnpm exec omnitron --version
```

Для глобальної команди вкажіть реєстр явно.

```bash
npm install -g @omnitron-dev/omnitron --registry=https://registry.omnitron.dev/
omnitron --version
```

→ Повний довідник: [Omnitron](../omnitron/overview.md).

## Матриці встановлення — типові конфігурації {#install-matrices--common-setups}

### Лише бекенд-сервіс (RPC-сервер, без фронтенду) {#backend-only-service-rpc-server-no-frontend}

```bash
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth
```

Серверний Netron із транспортами HTTP + WS + TCP + Unix уже
вбудований у `titan` — додаткове встановлення не потрібне.

### Бекенд + браузерний клієнт (будь-який фронтенд-фреймворк) {#backend--browser-client-any-frontend-framework}

```bash
# Backend:
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth

# Browser (works for Vue / Svelte / Solid / Angular / Lit / vanilla):
pnpm add @omnitron-dev/netron-browser
```

### Бекенд + React-фронтенд {#backend--react-frontend}

```bash
# Backend:
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth

# Frontend (React-specific):
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react @omnitron-dev/prism
```

### Повна платформа під керуванням супервізора {#full-operator-supervised-platform}

```bash
pnpm add -D @omnitron-dev/omnitron
```

### Сервіс-до-сервісу (один Titan-застосунок викликає інший) {#service-to-service-one-titan-app-calling-another}

Клієнтський пакет не потрібен. Використовуйте `@omnitron-dev/titan/netron`
напряму на стороні, що викликає — API той самий:

```typescript
import { Netron } from '@omnitron-dev/titan/netron';
import { createNullLogger } from '@omnitron-dev/titan/module/logger';

// A logger is required; `create` also starts it, which `connect` needs.
const netron = await Netron.create(createNullLogger());
const peer   = await netron.connect('tcp://other-service:4001');
const users  = await peer.queryInterface<UsersService>('users@1.0.0');
```

## Перевірка {#verify}

```bash
pnpm list @omnitron-dev/titan --depth 0
node --input-type=module -e "import { Application } from '@omnitron-dev/titan'; console.log(Application.name)"
```

Для Omnitron:

```bash
omnitron --version
omnitron ping
```
