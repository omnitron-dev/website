---
sidebar_position: 1
id: "zh-tw/getting-started/installation"
slug: "/zh-tw/docs/getting-started/installation"
title: "安裝"
description: "只安裝您需要的套件。伺服器端 Netron 內建於 Titan 中；瀏覽器用戶端則是獨立套件。"
locale: "zh-tw"
canonicalId: "getting-started/installation"
canonicalSha256: "a6b76cb4f9a99193"
---

# 安裝 {#installation}

[設定專案登錄檔](./package-registry.md#project)為 `https://registry.omnitron.dev/`。此登錄檔提供 Omnitron 套件並代理第三方相依套件，無需登入即可安裝。

請在下方選擇套件，或執行[快速入門](./quickstart.md)。

| 任務 | 套件 | 提供的功能 |
| --- | --- | --- |
| 執行服務 | `@omnitron-dev/titan` | 支援 HTTP、WebSocket、TCP 與 Unix socket 的伺服器端 Netron |
| 從瀏覽器呼叫服務 | `@omnitron-dev/netron-browser` | 適用於任何 UI 框架的用戶端 |
| 加入 React hooks | `@omnitron-dev/netron-react` | 用於瀏覽器用戶端的 Provider、hooks 與快取整合 |
| 管理程序與堆疊 | `@omnitron-dev/omnitron` | CLI 與背景常駐程式 |

## 事前準備 {#prerequisites}

| 工具 | 版本 | 原因 |
| ---- | ------- | --- |
| **Titan 所需的 Node.js** | 22+ | 在快速入門中執行核心 Titan 服務。 |
| **Lumen、`netron-react` 與 `testing` 所需的 Node.js** | 22.12+ | Lumen 套件、`titan-lumen`、`netron-react` 與 `@omnitron-dev/testing` 上宣告的 `engines.node: ">=22.12.0"`。 |
| **Omnitron 所需的 Node.js** | 22.x 為 22.14+、23.x 為 23.6+，或 24+ | 背景常駐程式與 CLI 透過原生 Node-API 10 綁定使用 SQLite。 |
| **pnpm** | 12.31.0 | 使用平台簽出程式碼的 `packageManager` 鎖定版本。文件網站有其專屬的鎖定版本。快速入門則使用 npm。 |
| **TypeScript** | 7.x 原生編譯器 | 原始碼建置使用原生 `tsc`。取用 Compiler API 的函式庫則使用鎖定的 TypeScript 6 相容套件。 |
| **Bun**（選用） | 1.2+ | Titan 應用程式（`engines.bun: ">=1.2.0"`）可在 Bun 上執行；Omnitron 背景常駐程式則需要 Node |
| **Deno**（選用） | 2.x | Titan 應用程式可在 Deno 上執行；Omnitron 背景常駐程式則需要 Node |
| **Docker**（選用） | latest | 執行 `omnitron infra` 佈建時需要 |

## 後端 — `@omnitron-dev/titan` {#backend--omnitron-devtitan}

後端框架。**這是建置 Titan 服務唯一需要的套件。** 伺服器端 Netron（包含所有傳輸層）已內建於其中。

```bash
pnpm add @omnitron-dev/titan
```

子路徑匯入（可任選以下路徑使用，它們都屬於單一 `@omnitron-dev/titan` 套件的一部分）：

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

若要與瀏覽器或 React 用戶端共用描述元（descriptor），請將 `@omnitron-dev/netron-protocol` 加入合約套件，並從中匯入 `ServiceDescriptor`。描述元會將傳輸層名稱和版本與服務介面配對。[服務合約](../titan/netron/services.md)

公開的 Titan 進入點包含下列項目。

| 子路徑 | 內容 |
| ------- | -------- |
| `@omnitron-dev/titan` | `Application`、`startApp` / `createApp` / `createModule` / `defineModule` / `createToken`，以及從 `/decorators` 重新匯出的正好九個裝飾器：`Service`、`Injectable`、`Inject`、`Optional`、`Singleton`、`Transient`、`Module`、`PostConstruct`、`PreDestroy`。**並非**所有項目的根匯入路徑 — `@Public`、`@Validate`、`@Auth`、`@Cache`、`@RateLimit`、`@Memoize` 及其他裝飾器僅存在於 `/decorators` |
| `@omnitron-dev/titan/application` | `Application.create`，以及 `OnInit` / `OnStart` / `OnStop` / `OnDestroy` 介面 |
| `@omnitron-dev/titan/lifecycle` | 生命週期*核心機制*：`LifecycleController`、`LifecycleTimeoutError`、`PreparedWork`、`PreparedOperation`、`bucketOf`、`LifecyclePhase`。您所實作的介面位於 `/application` |
| `@omnitron-dev/titan/decorators` | 所有核心裝飾器（`@Service`、`@Public`、`@Validate`、`@Memoize` 等） |
| `@omnitron-dev/titan/netron` | **伺服器端 Netron API** — 對等節點（peer）、服務與描述元 |
| `@omnitron-dev/titan/netron/transport/http` | HTTP 伺服器傳輸層 |
| `@omnitron-dev/titan/netron/transport/websocket` | WebSocket 伺服器傳輸層 |
| `@omnitron-dev/titan/netron/transport/tcp` | TCP 伺服器傳輸層 |
| `@omnitron-dev/titan/netron/transport/unix` | Unix socket 伺服器傳輸層 |
| `@omnitron-dev/titan/netron/transport/http/middleware` | HTTP 傳輸層中介軟體（驗證、速率限制等） |
| `@omnitron-dev/titan/netron/auth` | `AuthenticationManager`、JWT 驗證、RLS 內容對應 |
| `@omnitron-dev/titan/netron/multi-backend` | 多後端伺服器端路由 |
| `@omnitron-dev/titan/nexus` | DI 容器基礎元件 |
| `@omnitron-dev/titan/validation` | zod 重新匯出（`z`）、`Contract` / `contract` / `ContractBuilder`、`checkResponseCompatibility`、`ValidationEngine`、`ValidationMiddleware`。`@Validate` 位於 `/decorators` |
| `@omnitron-dev/titan/module/config` | `ConfigModule`（內建） |
| `@omnitron-dev/titan/module/logger` | `LoggerModule`（內建） |
| `@omnitron-dev/titan/module/rls` | RLS 裝飾器 |
| `@omnitron-dev/titan/errors` | `Errors` 工廠函式與 `TitanError` |
| `@omnitron-dev/titan/diagnostics` | 執行時期診斷快照與檢查輔助工具 |
| `@omnitron-dev/titan/types` | 僅包含型別的公開匯出 |
| `@omnitron-dev/titan/utils` | 內部公用程式 |
| `@omnitron-dev/titan/tracing` | OpenTelemetry 風格的追蹤基礎元件 |

每個子路徑皆支援 Tree-shaking。正式環境的打包產物只會匯入其所需的最小範圍。

## 選用後端模組 {#backend-modules-optional-14-packages}

請安裝您的應用程式所使用的模組，並使其與為 Titan 選擇的發行版本保持一致。例如，公開就緒探針（readiness probe）並記錄時間序列資料的應用程式，可以同時安裝 health 與 metrics 模組。

```bash
pnpm add @omnitron-dev/titan-health @omnitron-dev/titan-metrics
```

[Titan 模組目錄](../titan/modules)列出了已發布的套件、它們的整合點以及所需的任何額外驅動程式。

## 瀏覽器用戶端 — `@omnitron-dev/netron-browser` {#browser-client--omnitron-devnetron-browser}

**適用於瀏覽器的框架無關 RPC 用戶端。** 可搭配任何前端使用 — 原生 JS、React、Vue、Svelte、Solid、Angular、Lit、Web Worker 中的純 JS、Electron 轉譯程序等。

```bash
pnpm add @omnitron-dev/netron-browser
```

直接使用（無需框架）：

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

內建功能：

- 具備自動重新連線的 HTTP 與 WebSocket 傳輸層。
- 中介軟體管線（auth、auth-error、CSRF、logging、timing、error-transform）。
- 具備權杖更新與跨分頁同步的 `AuthenticationClient`。
- 用於多後端路由的 `BackendPool`。
- 具備 stale-while-revalidate 策略的 LRU 快取。
- 可從伺服器完整來回傳遞的具型別錯誤。

子路徑：

| 子路徑 | 內容 |
| ------- | -------- |
| `@omnitron-dev/netron-browser` | 根路徑 — `createClient`、`watchAuthScope`、`AuthenticationClient`、權杖儲存區與傳輸層 |
| `@omnitron-dev/netron-browser/client` | `NetronClient`、`HttpClient`、`HttpRefusalError`、`WebSocketClient`、`BackendPool` |
| `@omnitron-dev/netron-browser/client/backend` | 具備依傳輸層延遲載入功能的 `BackendClient` |
| `@omnitron-dev/netron-browser/client/multi-backend` | 具備依傳輸層延遲載入功能的 `MultiBackendClient` 與 `createMultiBackendClient` |
| `@omnitron-dev/netron-browser/client/http` | 獨立的 `HttpClient` HTTP 傳輸層用戶端 |
| `@omnitron-dev/netron-browser/client/websocket` | 獨立的 `WebSocketClient` WebSocket 傳輸層用戶端 |
| `@omnitron-dev/netron-browser/middleware` | 所有內建中介軟體與 `errorStatus` |
| `@omnitron-dev/netron-browser/errors` | 具型別錯誤階層（`NetronError`、`TitanError`、`ErrorCode`、`Errors`、`toTitanError`；`HttpRefusalError` 會以型別形式從根路徑與 `/client` 匯出） |
| `@omnitron-dev/netron-browser/packet` | 傳輸封包編碼器／解碼器與型別 |
| `@omnitron-dev/netron-browser/types` | 用戶端、驗證、傳輸層與多後端 TypeScript 型別 |
| `@omnitron-dev/netron-browser/utils` | 瀏覽器用戶端輔助工具 |

→ 完整參考：[netron-browser](../frontend/netron/browser.md)。

### 何時可以略過此套件 {#when-youd-skip-this}

- 您的用戶端不是瀏覽器。在另一個 Titan 應用程式（Node / Bun / Deno）內部，請直接使用 `@omnitron-dev/titan/netron` — 伺服器與 Node 用戶端 API 具有相同的介面形狀。

## React 綁定 — `@omnitron-dev/netron-react`（僅限 React 應用程式） {#react-bindings--omnitron-devnetron-react-only-for-react-apps}

**建置於 `netron-browser` 之上的 React hooks、Provider 與快取整合。** **僅**在您的前端使用 React 時才需安裝。

```bash
pnpm add @omnitron-dev/netron-react
```

`@omnitron-dev/netron-react` 將 `@omnitron-dev/netron-browser` 宣告為直接相依套件（並將 `react` / `react-dom` `>=18.0.0 || >=19.0.0` 宣告為同儕相依套件（peer dependency））。每當您的應用程式直接從 `@omnitron-dev/netron-browser` 匯入項目（例如 `AuthenticationClient` 或傳輸層子路徑）時，也請將它加入您自己的 `package.json` 中。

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

提供的項目：

- `useQuery` / `useMutation` / `useSubscription` / `useInfiniteQuery` / `useQueries` / `useService`
- `<NetronProvider>` / `<MultiBackendProvider>`
- `<AuthProvider>` + `<AuthGuard>` + `<GuestGuard>` + `useAuth`
- `<NetronDevtools>`（目前是從 `@omnitron-dev/netron-react/devtools` 匯出、回傳 `null` 的預留元件）
- 用於測試的 `TestNetronProvider`

→ 完整參考：[netron-react](../frontend/netron/react.md)。

### 針對 Vue / Svelte / Solid / Angular / Lit {#for-vue--svelte--solid--angular--lit}

請直接使用 `@omnitron-dev/netron-browser`。無論採用哪種框架，用戶端物件都具備完全相同的方法 — 只要將它們包裝在您所用框架的響應式基礎元件中（例如 Vue 的 `reactive`、Svelte store、Solid signal）即可。

社群版的 `netron-vue` / `netron-svelte` 套件可以完全比照 `netron-react` 的 API。在它們推出之前，`netron-browser` 提供的直接 API 即可在任何框架中運作。

## 設計系統 — `@omnitron-dev/prism`（選用，React） {#design-system--omnitron-devprism-optional-react}

50 多個 MUI v9 元件、結構描述感知表單與佈景主題。由於 MUI v9 專屬於 React，因此此套件**僅限 React**。

```bash
pnpm add @omnitron-dev/prism
```

→ 完整參考：[Prism](../frontend/prism)。

## 文件發布 — Lumen（選用） {#documentation-publishing--lumen}

```bash
pnpm add @omnitron-dev/lumen @omnitron-dev/lumen-ast @omnitron-dev/lumen-ui
# Optional Docusaurus migration CLI and Titan-hosted document services:
pnpm add -D @omnitron-dev/lumen-migrate
pnpm add @omnitron-dev/titan-lumen
```

→ 完整參考：[Lumen 概覽](../lumen/overview.md)。

## 公用程式（選用） {#utilities-optional}

內部使用且可重複運用的六個框架無關套件：

```bash
pnpm add @omnitron-dev/access         # dependency-free roles, permission catalogs and compiled checks
pnpm add @omnitron-dev/common         # type predicates, promise helpers, data structures
pnpm add @omnitron-dev/cuid           # collision-resistant URL-safe IDs
pnpm add @omnitron-dev/eventemitter   # async event emitter (parallel/serial/reduce)
pnpm add @omnitron-dev/msgpack        # MessagePack + native JS types (Date, Map, Set, …)
pnpm add @omnitron-dev/kb             # knowledge-base framework (server-side)
```

→ 完整參考：[公用程式](../utilities)。

## 測試公用程式（僅限開發環境） {#testing-utilities-dev-only}

```bash
pnpm add -D @omnitron-dev/testing
```

跨執行時期測試基礎元件 — 單一原始碼即可涵蓋 Node + Bun + Deno。→ [測試](../testing)。

## 監控程式（選用加入） — `@omnitron-dev/omnitron` {#supervisor-opt-in--omnitron-devomnitron}

應用程式監控程式 + CLI + 網頁主控台 + MCP 伺服器。**選用。** 僅在單一 Titan 應用程式已不敷使用時才需安裝 — 請參閱[Titan 與 Omnitron 的比較](../foundations/titan-vs-omnitron.md)。

若要使用專案本機 CLI，請在已設定的工作區中安裝該套件。在啟動任何服務前請先檢查版本。

```bash
pnpm add -D @omnitron-dev/omnitron
pnpm exec omnitron --version
```

若要使用全域指令，請明確指定套件登錄檔。

```bash
npm install -g @omnitron-dev/omnitron --registry=https://registry.omnitron.dev/
omnitron --version
```

→ 完整參考：[Omnitron](../omnitron/overview.md)。

## 安裝矩陣 — 常見配置 {#install-matrices--common-setups}

### 僅後端服務（RPC 伺服器，無前端） {#backend-only-service-rpc-server-no-frontend}

```bash
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth
```

支援 HTTP + WS + TCP + Unix 傳輸層的伺服器端 Netron 已內建於 `titan` 中 — 無需額外安裝。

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

### 完整操作員監控平台 {#full-operator-supervised-platform}

```bash
pnpm add -D @omnitron-dev/omnitron
```

### 服務對服務（一個 Titan 應用程式呼叫另一個） {#service-to-service-one-titan-app-calling-another}

不需要用戶端套件。直接在呼叫端使用 `@omnitron-dev/titan/netron` — 兩者 API 相同：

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
