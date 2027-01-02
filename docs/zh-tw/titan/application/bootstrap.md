---
sidebar_position: 1
id: "zh-tw/titan/application/bootstrap"
slug: "/zh-tw/docs/titan/application/bootstrap"
title: "啟動引導"
description: "深入解析 Application.create 與 start 的實際執行流程。"
locale: "zh-tw"
canonicalId: "titan/application/bootstrap"
canonicalSha256: "e0ab2ddf1214640a"
---

# 啟動引導 {#bootstrap}

啟動引導（Bootstrap）是連結「我寫好了一個類別」與「我擁有一個正在執行的服務」之間的橋樑。依序分為三個步驟。

```mermaid
sequenceDiagram
  participant Code as Your code
  participant App as Application
  participant Cont as Container
  participant Mods as Modules
  participant Prov as Providers
  participant Net as Netron / Transports

  Code->>App: Application.create({ modules: [AppModule] })
  App->>Cont: new Container()
  App->>Mods: register core + AppModule + transitive imports
  Mods->>Cont: register providers
  Cont->>Cont: analyse graph, detect cycles
  App->>Prov: eagerly init singletons
  App-->>Code: Application (state: Created)

  Code->>App: app.start()
  App->>Prov: onInit (dep order)
  App->>Prov: onStart (dep order)
  App->>Net: bind transports (if configured)
  App-->>Code: state: Started
```

## 步驟 1 — `Application.create(...)` {#step-1--applicationcreate}

提供兩個多載（Overload）：

```typescript
// Form 1: module-first.
Application.create(AppModule, options?)

// Form 2: options-only — matches the canonical README example.
Application.create({ modules: [AppModule], ...otherOptions })
```

相關輔助函式：

```typescript
import { createApp, createAndStartApp } from '@omnitron-dev/titan';

createApp           // sync new Application(options) — constructor only;
                    // core/extra modules register lazily on start()
createAndStartApp   // create + start in one call (see Step 2)
```

> **`createApp` 並不等同於 `Application.create`。** 套件根目錄與
> `@omnitron-dev/titan/application` 皆匯出了這個對建構函式（`new Application(options)`）的輕量同步包裝函式 `createApp`。它**不會**
> 註冊主模組、核心模組或執行自動探索——這些動作是在非同步的 `Application.create` 工廠函式中進行（或在 `start()` 期間延遲執行）。
> 當您希望預先完成完整接線時，請使用 `Application.create({ modules: [...] })`。

`create` 內部執行的流程如下：

1. **應用程式執行個體** — `new Application(options)` 會建立包含容器、生命週期狀態機、模組登錄表與關閉協調器的執行個體。
2. **主模組註冊** — 若您將模組類別作為第一個引數傳入，則會註冊該模組。
3. **核心服務** — 除非設定 `disableCoreModules: true`，否則系統會註冊 `ConfigModule`、`LoggerModule` **以及**單例 `Netron` 執行個體（`NETRON_TOKEN`，依據 `config.netron` 進行設定）。
4. **自動探索** — 若設定 `autoDiscovery: true` 或 `scanPaths`，則會從檔案系統探索模組（預設為關閉）。
5. **額外模組** — 接著會註冊 `options.modules` 中的所有模組；`options.imports` 中的項目則會依 Token 匯入。
6. **根層級提供者** — 若設定 `options.providers`，每個 `[token, providerDef]` 元組會直接註冊至容器中（未使用 `{ override: true }`，因此若與現有模組 Token 衝突，將會擲出 `DuplicateRegistrationError`）。
7. **急切單例初始化** — 執行 `container.eagerlyInitialize()` 並解析急切單例（此時會立即執行其 `@PostConstruct` / `onInit()` 勾點——若急切提供者的 `onInit()` 擲出錯誤，`Application.create()` 本身會在進入 `app.start()` 之前直接拒絕）。

在 `create` 返回後，容器已完成接線且急切提供者已初始化完成，而模組的 `onStart` 勾點尚未觸發。此時應用程式狀態為 `Created`。

## 步驟 2 — `app.start()` {#step-2--appstart}

```typescript
await app.start();
```

依序執行的流程如下：

1. **狀態轉換** — `Created → Starting`。由生命週期狀態機接管控制。
2. **`onInit` 階段（提供者）** — 急切單例提供者已於 `Application.create()` 的 `eagerlyInitialize()` 期間，依照**相依順序**執行快速失敗（fail-fast）的 `onInit` / `@PostConstruct`；在 `start()` 結束時，`container.initialize()` 會透過 `Promise.all` 並行掃描所有尚未初始化的勾點（擷取並記錄勾點錯誤，但不會中斷啟動流程）。
3. **`onStart` 階段（模組與應用程式勾點）** — 每個已註冊且實作 `onStart(app)` 的 `@Module` 類別會依照模組相依順序執行，接著執行 `app.onStart()` 回呼。（Nexus DI **不會**對個別 `@Injectable()` / `@Service()` 提供者呼叫 `onStart()`——請參閱[生命週期](./lifecycle.md)。）
4. **狀態轉換** — `Starting → Started`。

在 `start` 解析完成後，提供者皆已執行 `onInit`，模組也已執行 `onStart`。應用程式此時已進入**執行中（live）**狀態。

> **實作備註。** 快速失敗、依相依順序執行的提供者 `onInit` / `@PostConstruct` 會在 `Application.create()` 的 `eagerlyInitialize()` 期間執行；而 `start()` 尾端的 `container.initialize()` 掃描則會透過 `Promise.all` 並行呼叫剩餘未初始化的勾點，並記錄錯誤而不中斷啟動。模組的 `onStart(app)` 勾點會在 `start()` 期間依相依順序循序執行。您可以確信的是：急切單例一定會在任何模組的 `onStart` 執行前，依相依順序完成 `onInit`。請勿依賴無關聯提供者各階段在絕對真實時間（wall-clock）上的交錯執行順序。

任何階段發生失敗都會中斷啟動流程，透過 `onStop`（依相反順序）回溯已執行至 `onStart` 的模組、釋放容器資源、轉換至 `Failed` 狀態，並以原始錯誤拒絕（reject）。

## 步驟 3 — 執行中 {#step-3--running}

在 `start` 與 `stop` 之間，應用程式本身幾乎不會主動執行任何額外操作。核心（kernel）會保持等待並監聽以下事件：

- `stop()` 呼叫。
- 已繫結的作業系統訊號（`SIGTERM`、`SIGINT`、`SIGHUP`）。
- 未擷取的例外狀況（uncaught exception）或未處理的拒絕（unhandled rejection）（可設定）。

當其中任一事件觸發時，核心會轉換至 `Stopping` 狀態並執行關閉協調器（請參閱[關閉](./shutdown.md)）。

## 實用變體 {#useful-variants}

### `createAndStartApp` — 同時執行建立與啟動 {#createandstartapp--when-you-want-both-calls-together}

```typescript
import { createAndStartApp } from '@omnitron-dev/titan';

const app = await createAndStartApp({
  name:    'my-app',
  version: '1.0.0',
  modules: [new AppModule()], // IModule instances; for @Module classes/dynamic modules use Application.create({ modules: [AppModule] })
});
```

函式簽章（取自實際原始碼）：

```typescript
createAndStartApp(options?: {
  name?:    string;
  version?: string;
  config?:  any;
  modules?: IModule[];
}): Promise<IApplication>;
```

此函式會呼叫 `createApp(...)`，透過 `app.use()` 註冊清單中的每個 `IModule` 執行個體，然後 await `app.start()`。此處請傳入已具現化的 `IModule` 物件（而非類別建構函式）；若為 `@Module` 裝飾的類別或動態模組（`forRoot()`），請使用 `Application.create({ modules: [AppModule] })`，接著呼叫 `await app.start()`。當您手邊已有 `IModule` 執行個體且不需要中間的 `Created` 狀態時，即可使用 `createAndStartApp`。

### `titan()` — 最簡潔的進入點 {#titan--the-simplest-entry-point}

`@omnitron-dev/titan/application` 中的 Simple API（即 `@omnitron-dev/titan/application` 的預設匯出；套件根目錄 `@omnitron-dev/titan` 並無預設匯出）封裝了所有細節：

```typescript
import titan from '@omnitron-dev/titan/application';

// Either a module…
const app = await titan(AppModule);

// …or shortcut options (normalizes port/redis/db and starts with modules: [] and autoDiscovery: true):
const appFromConfig = await titan({ port: 3000, redis: 'localhost:6379' });
```

智慧預設值：開發環境使用易讀日誌格式（pretty logging）、正式環境使用 JSON、啟用優雅關閉（graceful shutdown），並設定掃描路徑。適合用於原型開發與小型應用程式；對於正式環境堆疊，建議明確使用 `Application.create`，讓組態設定一目了然。

## 啟動診斷 {#bootstrap-diagnostics}

設定 `debug: true` 或 `logging: { level: 'debug' }`，即可在結構化日誌中查看每個階段的詳細資訊。檢視 `phase` 與 `provider` 欄位即可追蹤生命週期順序。

## 反模式 {#anti-patterns}

- **重複呼叫 `start`。** 一旦 `app.state === 'started'`，第二次呼叫 `app.start()` 會擲出 `Conflict`（`409` — `'Application is already started or starting'`）；僅有在應用程式仍處於 `Starting` 狀態時的並行呼叫，才會合併（coalesce）至進行中的啟動 Promise。
- **在建構函式中記錄日誌。** 建構函式會在容器解析期間、`LoggerModule` 尚未完全啟動前執行。請改用 `onInit` 或 `onStart`。
- **在建構函式中開啟連線。** 建構函式應保持輕量。請在 `onStart` 中開啟高成本資源。
- **擷取 `start` 錯誤並繼續執行。** 失敗的 `start` 會使應用程式處於 `Failed` 狀態。請重新擲出錯誤，交由程序監控器（supervisor）重新啟動處理程序。
