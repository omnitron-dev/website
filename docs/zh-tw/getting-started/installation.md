---
sidebar_position: 1
id: "zh-tw/getting-started/installation"
slug: "/zh-tw/docs/getting-started/installation"
title: "安裝"
description: "僅安裝您所需的套件。伺服器端 Netron 內建於 Titan 中；瀏覽器用戶端則為獨立套件。"
locale: "zh-tw"
canonicalId: "getting-started/installation"
canonicalSha256: "14a05e9d7cccf1b4"
---

# 安裝 {#installation}

[設定專案套件登錄庫](./package-registry.md#project)為 `https://registry.omnitron.dev/`。它提供 Omnitron 套件並代理第三方相依套件，無需登入即可安裝。

請在下方選擇套件，或執行[快速入門](./quickstart.md)。

| 任務 | 套件 | 提供內容 |
| --- | --- | --- |
| 執行服務 | `@omnitron-dev/titan` | 支援 HTTP、WebSocket、TCP 與 Unix Socket 的伺服器端 Netron |
| 從瀏覽器呼叫 | `@omnitron-dev/netron-browser` | 適用於任何 UI 框架的用戶端 |
| 加入 React Hooks | `@omnitron-dev/netron-react` | 用於瀏覽器用戶端的 Provider、Hooks 與快取整合 |
| 管理程序與堆疊 | `@omnitron-dev/omnitron` | CLI 與背景服務（Daemon） |

## 先決條件 {#prerequisites}

| 工具 | 版本 | 用途 |
| ---- | ------- | --- |
| **Titan 使用的 Node.js** | 22+ | 執行快速入門中的服務。 |
| **Omnitron 使用的 Node.js** | 22.x 需 22.14+、23.x 需 23.6+，或 24+ | 背景服務與 CLI 透過原生 Node-API 10 繫結使用 SQLite。 |
| **pnpm** | 12.16.1 | 請使用平台程式碼庫中指定的 `packageManager` 版本。文件網站有各自指定的版本；快速入門則使用 npm。 |
| **TypeScript** | 7.x 原生編譯器 | 原始碼建置使用原生 `tsc`。使用 Compiler API 的函式庫則使用鎖定版本的 TypeScript 6 相容性套件。 |
| **Bun**（選用） | 1.x | Titan 應用程式可在 Bun 上執行；Omnitron 背景服務需要 Node |
| **Deno**（選用） | 2.x | Titan 應用程式可在 Deno 上執行；Omnitron 背景服務需要 Node |
| **Docker**（選用） | 最新版 | 執行 `omnitron infra` 佈建時需要 |

## 後端 — `@omnitron-dev/titan` {#backend--omnitron-devtitan}

後端框架。**這是建置 Titan 服務唯一需要的套件。** 伺服器端 Netron（包含所有傳輸協定）已內建於其中。

```bash
pnpm add @omnitron-dev/titan
```

子路徑匯入（可任選以下項目 — 皆屬於單一 `@omnitron-dev/titan` 套件）：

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

若要與瀏覽器或 React 用戶端共用描述子（Descriptor），請將 `@omnitron-dev/netron-protocol` 加入合約套件，並從中匯入 `ServiceDescriptor`。該描述子會將傳輸名稱與版本對應至服務介面。[服務合約](../titan/netron/services.md)

公開的 Titan 進入點包含以下項目。

| 子路徑 | 包含內容 |
| ------- | -------- |
| `@omnitron-dev/titan` | `Application`、`startApp` / `createApp` / `createModule` / `defineModule` / `createToken`，以及從 `/decorators` 重新匯出的九個裝飾器：`Service`、`Injectable`、`Inject`、`Optional`、`Singleton`、`Transient`、`Module`、`PostConstruct`、`PreDestroy`。**並非**所有項目的根匯入 — `@Public`、`@Validate`、`@Auth`、`@Cache`、`@RateLimit`、`@Memoize` 及其餘項目僅位於 `/decorators` |
| `@omnitron-dev/titan/application` | `Application.create`，以及 `OnInit` / `OnStart` / `OnStop` / `OnDestroy` 介面 |
| `@omnitron-dev/titan/lifecycle` | 生命週期*核心機制*：`LifecycleController`、`LifecycleTimeoutError`、`bucketOf`、`LifecyclePhase`。您所實作的介面位於 `/application` |
| `@omnitron-dev/titan/decorators` | 所有核心裝飾器（`@Service`、`@Public`、`@Validate`、`@Memoize` 等） |
| `@omnitron-dev/titan/netron` | **伺服器端 Netron API** — 對等節點（Peer）、服務、描述子 |
| `@omnitron-dev/titan/netron/transport/http` | HTTP 伺服器傳輸 |
| `@omnitron-dev/titan/netron/transport/websocket` | WebSocket 伺服器傳輸 |
| `@omnitron-dev/titan/netron/transport/tcp` | TCP 伺服器傳輸 |
| `@omnitron-dev/titan/netron/transport/unix` | Unix Socket 伺服器傳輸 |
| `@omnitron-dev/titan/netron/transport/http/middleware` | HTTP 傳輸中介軟體（驗證、速率限制等） |
| `@omnitron-dev/titan/netron/auth` | `AuthenticationManager`、JWT 驗證、RLS 情境對應 |
| `@omnitron-dev/titan/netron/multi-backend` | 多後端伺服器端路由 |
| `@omnitron-dev/titan/nexus` | DI 容器基礎元件 |
| `@omnitron-dev/titan/validation` | zod 重新匯出（`z`）、`Contract` / `contract` / `ContractBuilder`、`ValidationEngine`、`ValidationMiddleware`。`@Validate` 位於 `/decorators` |
| `@omnitron-dev/titan/module/config` | `ConfigModule`（內建） |
| `@omnitron-dev/titan/module/logger` | `LoggerModule`（內建） |
| `@omnitron-dev/titan/module/rls` | RLS 裝飾器 |
| `@omnitron-dev/titan/errors` | `Errors` 工廠函式 + `TitanError` |
| `@omnitron-dev/titan/types` | 僅限公開型別的匯出 |
| `@omnitron-dev/titan/utils` | 內部公用程式 |
| `@omnitron-dev/titan/tracing` | OpenTelemetry 風格的追蹤基礎元件 |

每個子路徑皆支援 Tree-shaking。正式環境建置僅會匯入所需的最小範圍。

## 選用後端模組 {#backend-modules-optional-14-packages}

請安裝應用程式所使用的模組，並使其與 Titan 所選用的版本保持一致。例如，公開就緒狀態探測（Readiness Probe）並記錄時間序列的應用程式可同時安裝健康檢查與指標模組。

```bash
pnpm add @omnitron-dev/titan-health @omnitron-dev/titan-metrics
```

[Titan 模組目錄](../titan/modules)列出了已發佈的套件、其整合點以及任何額外需要的驅動程式。

## 瀏覽器用戶端 — `@omnitron-dev/netron-browser` {#browser-client--omnitron-devnetron-browser}

**與框架無關的瀏覽器端 RPC 用戶端。** 可搭配任何前端使用 — 原生 JS、React、Vue、Svelte、Solid、Angular、Lit、Web Worker 中的純 JS、Electron 算繪程序等。

```bash
pnpm add @omnitron-dev/netron-browser
```

直接使用（無框架）：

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

內建功能：

- 具備自動重連的 HTTP + WebSocket 傳輸。
- 中介軟體管線（驗證、重試、快取、斷路器、追蹤）。
- 支援權杖重新整理與跨分頁同步的 `AuthenticationClient`。
- 用於多後端路由的 `BackendPool`。
- 具備 stale-while-revalidate 策略的 LRU 快取。
- 從伺服器完整來回傳遞的強型別錯誤。

子路徑：

| 子路徑 | 包含內容 |
| ------- | -------- |
| `@omnitron-dev/netron-browser` | 根目錄 — `createClient`，以及 `AuthenticationClient`、權杖儲存與傳輸 |
| `@omnitron-dev/netron-browser/client` | `NetronClient`、`HttpClient`、`WebSocketClient`、`BackendPool` |
| `@omnitron-dev/netron-browser/middleware` | 所有內建中介軟體 |
| `@omnitron-dev/netron-browser/errors` | 強型別錯誤階層 |

→ 完整參考：[netron-browser](../frontend/netron/browser.md)。

### 何時可以略過此套件 {#when-youd-skip-this}

- 您的用戶端並非瀏覽器。在另一個 Titan 應用程式（Node / Bun / Deno）內部，請直接使用 `@omnitron-dev/titan/netron` — 伺服器與 Node 用戶端 API 具有相同介面形式。

## React 繫結 — `@omnitron-dev/netron-react`（僅適用於 React 應用程式） {#react-bindings--omnitron-devnetron-react-only-for-react-apps}

**基於 `netron-browser` 的 React Hooks、Provider 與快取整合。** **僅**在您的前端使用 React 時安裝。

```bash
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react
```

`netron-react` 套件將 `netron-browser` 作為同級相依套件（Peer Dependency）— 請一併安裝兩者。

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

提供功能：

- `useQuery` / `useMutation` / `useSubscription` / `useInfiniteQuery` / `useQueries` / `useService`
- `<NetronProvider>` / `<MultiBackendProvider>`
- `<AuthProvider>` + `<AuthGuard>` + `<GuestGuard>` + `useAuth`
- `<NetronDevtools>`（React DevTools 風格面板）
- 用於測試的 `TestNetronProvider`

→ 完整參考：[netron-react](../frontend/netron/react.md)。

### 適用於 Vue / Svelte / Solid / Angular / Lit {#for-vue--svelte--solid--angular--lit}

請直接使用 `@omnitron-dev/netron-browser`。無論使用何種框架，用戶端物件皆具備相同的方法 — 只需將它們包裝在您框架的響應式基礎元件中（例如 Vue 的 `reactive`、Svelte stores、Solid signals）。

社群的 `netron-vue` / `netron-svelte` 套件可以完全比照 `netron-react` 的 API。在這些套件發佈之前，來自 `netron-browser` 的直接 API 可適用於任何框架。

## 設計系統 — `@omnitron-dev/prism`（選用，React） {#design-system--omnitron-devprism-optional-react}

50+ 個 MUI v9 元件、結構描述感知表單（Schema-aware forms）、佈景主題。**僅限 React**，因為 MUI v9 是基於 React。

```bash
pnpm add @omnitron-dev/prism
```

→ 完整參考：[Prism](../frontend/prism)。

## 工具程式庫（選用） {#utilities-optional}

五個與框架無關的套件，供內部使用並可重複利用：

```bash
pnpm add @omnitron-dev/common         # type predicates, promise helpers, data structures
pnpm add @omnitron-dev/cuid           # collision-resistant URL-safe IDs
pnpm add @omnitron-dev/eventemitter   # async event emitter (parallel/serial/reduce)
pnpm add @omnitron-dev/msgpack        # MessagePack + native JS types (Date, Map, Set, …)
pnpm add @omnitron-dev/kb             # knowledge-base framework (server-side)
```

→ 完整參考：[Utilities](../utilities)。

## 測試工具（僅限開發環境） {#testing-utilities-dev-only}

```bash
pnpm add -D @omnitron-dev/testing
```

跨執行時期測試基礎元件 — 透過單一來源涵蓋 Node + Bun + Deno。→ [測試](../testing)。

## 監控程式（選用） — `@omnitron-dev/omnitron` {#supervisor-opt-in--omnitron-devomnitron}

應用程式監控程式 + CLI + 網頁主控台 + MCP 伺服器。**選用。** 僅在單一 Titan 應用程式已不敷使用時才安裝 — 請參閱[Titan vs Omnitron](../foundations/titan-vs-omnitron.md)。

若要使用專案本地端 CLI，請在已設定的工作區中安裝該套件。啟動任何服務前，請先檢查版本。

```bash
pnpm add -D @omnitron-dev/omnitron
pnpm exec omnitron --version
```

若要使用全域指令，請明確指定套件登錄庫。

```bash
npm install -g @omnitron-dev/omnitron --registry=https://registry.omnitron.dev/
omnitron --version
```

→ 完整參考：[Omnitron](../omnitron/overview.md)。

## 安裝組合矩陣 — 常見配置 {#install-matrices--common-setups}

### 純後端服務（RPC 伺服器，無前端） {#backend-only-service-rpc-server-no-frontend}

```bash
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth
```

支援 HTTP + WS + TCP + Unix 傳輸的伺服器端 Netron 已內建於 `titan` 中 — 無需額外安裝。

### 後端 + 瀏覽器用戶端（任何前端框架） {#backend--browser-client-any-frontend-framework}

```bash
# Backend:
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth

# Browser (works for Vue / Svelte / Solid / Angular / Lit / vanilla):
pnpm add @omnitron-dev/netron-browser
```

### 後端 + React 前端 {#backend--react-frontend}

```bash
# Backend:
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth

# Frontend (React-specific):
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react @omnitron-dev/prism
```

### 完整維運監控平台 {#full-operator-supervised-platform}

```bash
pnpm add -D @omnitron-dev/omnitron
```

### 服務對服務（一個 Titan 應用程式呼叫另一個） {#service-to-service-one-titan-app-calling-another}

無需用戶端套件。直接在呼叫端使用 `@omnitron-dev/titan/netron` — 具備相同的 API：

```typescript
import { Netron } from '@omnitron-dev/titan/netron';
import { createNullLogger } from '@omnitron-dev/titan/module/logger';

// A logger is required; `create` also starts it, which `connect` needs.
const netron = await Netron.create(createNullLogger());
const peer   = await netron.connect('tcp://other-service:4001');
const users  = await peer.queryInterface<UsersService>('users@1.0.0');
```

## 驗證 {#verify}

```bash
pnpm list @omnitron-dev/titan --depth 0
node --input-type=module -e "import { Application } from '@omnitron-dev/titan'; console.log(Application.name)"
```

針對 Omnitron：

```bash
omnitron --version
omnitron ping
```
