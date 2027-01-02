---
sidebar_position: 1
id: "uk/getting-started/installation"
slug: "/uk/docs/getting-started/installation"
title: "Встановлення"
description: "Встановлюйте лише те, що вам потрібно. Серверний Netron постачається всередині Titan; браузерний клієнт — це окремий пакет."
locale: "uk"
canonicalId: "getting-started/installation"
canonicalSha256: "56d6e5a4e729b5ac"
---

# Встановлення {#installation}

[Налаштуйте реєстр проєкту](./package-registry.md#project) на `https://registry.omnitron.dev/`. Він обслуговує пакети Omnitron і проксує сторонні залежності. Ви можете встановлювати їх без входу в обліковий запис.

Оберіть пакет нижче або пройдіть [швидкий старт](./quickstart.md).

| Завдання | Пакет | Що ви отримуєте |
| --- | --- | --- |
| Запустити сервіс | `@omnitron-dev/titan` | Серверний Netron поверх HTTP, WebSocket, TCP та Unix-сокетів |
| Викликати його з браузера | `@omnitron-dev/netron-browser` | Клієнт, сумісний із будь-яким UI-фреймворком |
| Додати хуки React | `@omnitron-dev/netron-react` | Провайдери, хуки та інтеграція кешу для браузерного клієнта |
| Керувати процесами та стеками | `@omnitron-dev/omnitron` | CLI та демон |

## Попередні вимоги {#prerequisites}

| Інструмент | Версія | Навіщо |
| ---- | ------- | --- |
| **Node.js для Titan** | 22+ | Запускає основні сервіси Titan у швидкому старті. |
| **Node.js для Lumen, `netron-react` і `testing`** | 22.12+ | Зазначено `engines.node: ">=22.12.0"` у пакетах Lumen, `titan-lumen`, `netron-react` та `@omnitron-dev/testing`. |
| **Node.js для Omnitron** | 22.14+ на 22.x, 23.6+ на 23.x або 24+ | Демон і CLI використовують SQLite через нативну прив'язку Node-API 10. |
| **pnpm** | 12.31.0 | Використовуйте зафіксовану версію `packageManager` із робочої копії платформи. Сайт документації має власну фіксацію версії. У швидкому старті використовується npm. |
| **TypeScript** | нативний компілятор 7.x | Збірки з вихідного коду використовують нативний `tsc`. Бібліотеки, що працюють із Compiler API, використовують зафіксований пакет сумісності TypeScript 6. |
| **Bun** (необов'язково) | 1.2+ | Застосунки Titan (`engines.bun: ">=1.2.0"`) можуть працювати на Bun; демону Omnitron потрібен Node |
| **Deno** (необов'язково) | 2.x | Застосунки Titan можуть працювати на Deno; демону Omnitron потрібен Node |
| **Docker** (необов'язково) | остання (latest) | Потрібен для розгортання інфраструктури через `omnitron infra` |

## Бекенд — `@omnitron-dev/titan` {#backend--omnitron-devtitan}

Бекенд-фреймворк. **Це єдиний пакет, необхідний для створення сервісу Titan.** Серверний Netron — включно з усіма транспортами — уже всередині.

```bash
pnpm add @omnitron-dev/titan
```

Імпорти підшляхів (використовуйте будь-який із них — усі вони є частиною єдиного пакета `@omnitron-dev/titan`):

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

Для дескриптора, спільного з браузерними або React-клієнтами, додайте `@omnitron-dev/netron-protocol` до пакета контрактів та імпортуйте `ServiceDescriptor` з нього. Дескриптор пов'язує мережеву назву та версію з інтерфейсом сервісу. [Контракти сервісів](../titan/netron/services.md)

Публічні точки входу Titan включають перелічені нижче.

| Підшлях | Вміст |
| ------- | -------- |
| `@omnitron-dev/titan` | `Application`, `startApp` / `createApp` / `createModule` / `defineModule` / `createToken` та рівно дев'ять декораторів, реекспортованих із `/decorators`: `Service`, `Injectable`, `Inject`, `Optional`, `Singleton`, `Transient`, `Module`, `PostConstruct`, `PreDestroy`. Це **не** кореневий імпорт для всього — `@Public`, `@Validate`, `@Auth`, `@Cache`, `@RateLimit`, `@Memoize` та інші доступні лише в `/decorators` |
| `@omnitron-dev/titan/application` | `Application.create`, а також інтерфейси `OnInit` / `OnStart` / `OnStop` / `OnDestroy` |
| `@omnitron-dev/titan/lifecycle` | *Механізми* життєвого циклу: `LifecycleController`, `LifecycleTimeoutError`, `PreparedWork`, `PreparedOperation`, `bucketOf`, `LifecyclePhase`. Інтерфейси, які ви реалізуєте, розташовані в `/application` |
| `@omnitron-dev/titan/decorators` | Усі основні декоратори (`@Service`, `@Public`, `@Validate`, `@Memoize` тощо) |
| `@omnitron-dev/titan/netron` | **Серверний API Netron** — вузли (peers), сервіси, дескриптори |
| `@omnitron-dev/titan/netron/transport/http` | Серверний HTTP-транспорт |
| `@omnitron-dev/titan/netron/transport/websocket` | Серверний WebSocket-транспорт |
| `@omnitron-dev/titan/netron/transport/tcp` | Серверний TCP-транспорт |
| `@omnitron-dev/titan/netron/transport/unix` | Серверний транспорт на Unix-сокетах |
| `@omnitron-dev/titan/netron/transport/http/middleware` | Проміжне ПЗ (middleware) HTTP-транспорту (автентифікація, обмеження частоти запитів, …) |
| `@omnitron-dev/titan/netron/auth` | `AuthenticationManager`, перевірка JWT, зіставлення контексту RLS |
| `@omnitron-dev/titan/netron/multi-backend` | Серверна маршрутизація між кількома бекендами |
| `@omnitron-dev/titan/nexus` | Примітиви DI-контейнера |
| `@omnitron-dev/titan/validation` | Реекспорт zod (`z`), `Contract` / `contract` / `ContractBuilder`, `checkResponseCompatibility`, `ValidationEngine`, `ValidationMiddleware`. `@Validate` розташований у `/decorators` |
| `@omnitron-dev/titan/module/config` | `ConfigModule` (вбудований) |
| `@omnitron-dev/titan/module/logger` | `LoggerModule` (вбудований) |
| `@omnitron-dev/titan/module/rls` | Декоратори RLS |
| `@omnitron-dev/titan/errors` | Фабрики `Errors` + `TitanError` |
| `@omnitron-dev/titan/diagnostics` | Знімки діагностики часу виконання та допоміжні засоби інспекції |
| `@omnitron-dev/titan/types` | Публічні експорти лише типів |
| `@omnitron-dev/titan/utils` | Внутрішні утиліти |
| `@omnitron-dev/titan/tracing` | Примітиви трасування в стилі OpenTelemetry |

Tree-shaking працює для кожного підшляху. Продакшн-бандли імпортують лише мінімально необхідний обсяг коду.

## Додаткові модулі бекенду {#backend-modules-optional-14-packages}

Встановіть модулі, які використовує ваш застосунок, і підтримуйте їх на версії релізу, обраній для Titan. Наприклад, застосунок, що надає перевірки готовності (readiness probes) і записує часові ряди, може встановити модулі перевірки стану та метрик разом.

```bash
pnpm add @omnitron-dev/titan-health @omnitron-dev/titan-metrics
```

У [каталозі модулів Titan](../titan/modules) перелічено опубліковані пакети, їхні точки інтеграції та будь-які додаткові драйвери, які їм потрібні.

## Браузерний клієнт — `@omnitron-dev/netron-browser` {#browser-client--omnitron-devnetron-browser}

**Незалежний від фреймворку RPC-клієнт для браузера.** Працює з будь-яким фронтендом — чистим JS, React, Vue, Svelte, Solid, Angular, Lit, звичайним JS у Web Worker, процесі рендерингу Electron тощо.

```bash
pnpm add @omnitron-dev/netron-browser
```

Використовуйте напряму (без фреймворку):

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

Містить:

- Транспорти HTTP + WebSocket з автоматичним перепідключенням.
- Конвеєр проміжного ПЗ (автентифікація, помилки автентифікації, CSRF, логування, вимірювання часу, перетворення помилок).
- `AuthenticationClient` з оновленням токенів та синхронізацією між вкладками.
- `BackendPool` для маршрутизації між кількома бекендами.
- LRU-кеш із політикою stale-while-revalidate.
- Типізовані помилки, що передаються із сервера та повертаються без втрати структури.

Підшляхи:

| Підшлях | Вміст |
| ------- | -------- |
| `@omnitron-dev/netron-browser` | Корінь — `createClient`, `watchAuthScope`, `AuthenticationClient`, сховище токенів і транспорти |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `HttpRefusalError`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/backend` | `BackendClient` із лінивим завантаженням окремих транспортів |
| `@omnitron-dev/netron-browser/client/multi-backend` | `MultiBackendClient` і `createMultiBackendClient` із лінивим завантаженням окремих транспортів |
| `@omnitron-dev/netron-browser/client/http` | `HttpClient` — автономний клієнт HTTP-транспорту |
| `@omnitron-dev/netron-browser/client/websocket` | `WebSocketClient` — автономний клієнт WebSocket-транспорту |
| `@omnitron-dev/netron-browser/middleware` | Усе вбудоване проміжне ПЗ та `errorStatus` |
| `@omnitron-dev/netron-browser/errors` | Ієрархія типізованих помилок (`NetronError`, `TitanError`, `ErrorCode`, `Errors`, `toTitanError`; `HttpRefusalError` експортується як тип із кореня та `/client`) |
| `@omnitron-dev/netron-browser/packet` | Кодери/декодери мережевих пакетів і типи |
| `@omnitron-dev/netron-browser/types` | TypeScript-типи клієнта, автентифікації, транспорту та мультибекенд-маршрутизації |
| `@omnitron-dev/netron-browser/utils` | Допоміжні функції браузерного клієнта |

→ Повний довідник: [netron-browser](../frontend/netron/browser.md).

### Коли це можна пропустити {#when-youd-skip-this}

- Ваш клієнт — не браузер. Усередині іншого застосунку Titan (Node / Bun / Deno) використовуйте `@omnitron-dev/titan/netron` напряму — серверний API та API Node-клієнта мають однакову структуру.

## Прив'язки для React — `@omnitron-dev/netron-react` (лише для React-застосунків) {#react-bindings--omnitron-devnetron-react-only-for-react-apps}

**React-хуки, провайдери та інтеграція кешу поверх `netron-browser`.** Встановлюйте **лише** якщо ваш фронтенд використовує React.

```bash
pnpm add @omnitron-dev/netron-react
```

`@omnitron-dev/netron-react` оголошує `@omnitron-dev/netron-browser` як пряму залежність (а `react` / `react-dom` `>=18.0.0 || >=19.0.0` — як однорангові залежності, peer dependencies). Додавайте `@omnitron-dev/netron-browser` також і до власного `package.json`, щоразу коли ваш застосунок імпортує щось із нього напряму (наприклад, `AuthenticationClient` або підшляхи транспортів).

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

- `useQuery` / `useMutation` / `useSubscription` / `useInfiniteQuery` / `useQueries` / `useService`
- `<NetronProvider>` / `<MultiBackendProvider>`
- `<AuthProvider>` + `<AuthGuard>` + `<GuestGuard>` + `useAuth` (експортується з `@omnitron-dev/netron-react/auth`)
- `<NetronDevtools>` (наразі заглушка, що повертає `null`, експортується з `@omnitron-dev/netron-react/devtools`)
- `TestNetronProvider` для тестування (експортується з `@omnitron-dev/netron-react/test`)

→ Повний довідник: [netron-react](../frontend/netron/react.md).

### Для Vue / Svelte / Solid / Angular / Lit {#for-vue--svelte--solid--angular--lit}

Використовуйте `@omnitron-dev/netron-browser` напряму. Об'єкт клієнта має однакові методи незалежно від фреймворку — обгорніть їх у примітиви реактивності вашого фреймворку (наприклад, `reactive` у Vue, сховища у Svelte, сигнали у Solid).

Пакети спільноти `netron-vue` / `netron-svelte` можуть точно відтворювати API `netron-react`. Доки вони не вийшли, прямий API з `netron-browser` працює в будь-якому фреймворку.

## Дизайн-система — `@omnitron-dev/prism` (необов'язково, React) {#design-system--omnitron-devprism-optional-react}

Понад 50 компонентів MUI v9, форми з урахуванням схем, тема. **Лише для React**, оскільки MUI v9 працює на React.

```bash
pnpm add @omnitron-dev/prism
```

→ Повний довідник: [Prism](../frontend/prism).

## Публікація документації — Lumen (необов'язково) {#documentation-publishing--lumen}

```bash
pnpm add @omnitron-dev/lumen @omnitron-dev/lumen-ast @omnitron-dev/lumen-ui
# Optional Docusaurus migration CLI and Titan-hosted document services:
pnpm add -D @omnitron-dev/lumen-migrate
pnpm add @omnitron-dev/titan-lumen
```

→ Повний довідник: [Огляд Lumen](../lumen/overview.md).

## Утиліти (необов'язково) {#utilities-optional}

Шість незалежних від фреймворку пакетів, що використовуються всередині платформи та придатні до повторного використання:

```bash
pnpm add @omnitron-dev/access         # dependency-free roles, permission catalogs and compiled checks
pnpm add @omnitron-dev/common         # type predicates, promise helpers, data structures
pnpm add @omnitron-dev/cuid           # collision-resistant URL-safe IDs
pnpm add @omnitron-dev/eventemitter   # async event emitter (parallel/serial/reduce)
pnpm add @omnitron-dev/msgpack        # MessagePack + native JS types (Date, Map, Set, …)
pnpm add @omnitron-dev/kb             # knowledge-base framework (server-side)
```

→ Повний довідник: [Утиліти](../utilities).

## Утиліти тестування (лише для розробки) {#testing-utilities-dev-only}

```bash
pnpm add -D @omnitron-dev/testing
```

Кросплатформні примітиви тестування для різних середовищ виконання — Node + Bun + Deno з одного коду. → [Тестування](../testing).

## Супервізор (за бажанням) — `@omnitron-dev/omnitron` {#supervisor-opt-in--omnitron-devomnitron}

Супервізор застосунків + CLI + вебконсоль + MCP-сервер. **Необов'язково.** Встановлюйте лише тоді, коли переростете один застосунок Titan — дивіться [Titan проти Omnitron](../foundations/titan-vs-omnitron.md).

Щоб використовувати локальний CLI проєкту, встановіть пакет у налаштованому робочому просторі (workspace). Перевірте версію перед запуском будь-яких сервісів.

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

### Сервіс лише з бекендом (RPC-сервер, без фронтенду) {#backend-only-service-rpc-server-no-frontend}

```bash
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth
```

Серверний Netron із транспортами HTTP + WS + TCP + Unix уже є всередині `titan` — додаткове встановлення не потрібне.

### Бекенд + браузерний клієнт (будь-який фронтенд-фреймворк) {#backend--browser-client-any-frontend-framework}

```bash
# Backend:
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth

# Browser (works for Vue / Svelte / Solid / Angular / Lit / vanilla):
pnpm add @omnitron-dev/netron-browser
```

### Бекенд + фронтенд на React {#backend--react-frontend}

```bash
# Backend:
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth

# Frontend (React-specific):
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react @omnitron-dev/prism
```

### Повна платформа під керуванням оператора {#full-operator-supervised-platform}

```bash
pnpm add -D @omnitron-dev/omnitron
```

### Взаємодія між сервісами (один застосунок Titan викликає інший) {#service-to-service-one-titan-app-calling-another}

Клієнтський пакет не потрібен. Використовуйте `@omnitron-dev/titan/netron` напряму в сервісі-викликачі — той самий API:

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
