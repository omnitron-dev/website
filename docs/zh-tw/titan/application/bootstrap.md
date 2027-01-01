---
sidebar_position: 1
id: "zh-tw/titan/application/bootstrap"
slug: "/zh-tw/docs/titan/application/bootstrap"
title: "啟動引導"
description: "Application.create 與 start 實際的執行方式。"
locale: "zh-tw"
canonicalId: "titan/application/bootstrap"
canonicalSha256: "03a8dc7481c1acf4"
---

# 啟動引導 {#bootstrap}

啟動引導是從「我有一個類別」到「我有一個執行中的服務」之間的橋樑。依序包含三個步驟。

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

兩個多載（overload）：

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

> **`createApp` 並非 `Application.create`。** 套件根目錄與
> `@omnitron-dev/titan/application` 皆匯出了相同的輕量同步 `createApp`
> 包裝函式，僅對建構函式（`new Application(options)`）進行簡單包裝。它**不會**
> 註冊主模組、核心模組或執行自動探索——這些動作是在非同步的
> `Application.create` 工廠函式內部（或在 `start()` 期間延遲）發生的。
> 當您希望預先完成完整接線時，請使用 `Application.create({ modules: [...] })`。

`create` 內部執行的動作：

1. **應用程式執行個體** — `new Application(options)` 會建立包含其容器、
   生命週期狀態機、模組登錄檔以及關閉協調器的執行個體。
2. **主模組註冊** — 若您將模組類別作為第一個引數傳入，該模組會被註冊。
3. **核心服務** — 除非設定 `disableCoreModules: true`，否則會註冊
   `ConfigModule`、`LoggerModule`，**以及**一個單例 `Netron` 執行個體
   （`NETRON_TOKEN`，依據 `config.netron` 進行設定）。
4. **自動探索** — 若設定了 `autoDiscovery: true` 或 `scanPaths`，系統會從
   檔案系統探索模組（預設為關閉）。
5. **額外模組** — 接著會註冊 `options.modules` 中的所有模組；並依權杖
   匯入 `options.imports` 中的所有項目。
6. **根層級提供者** — 若設定了 `options.providers`，每個 `[token, providerDef]`
   元組（tuple）會直接註冊至容器中（不帶 `{ override: true }`，因此若與現有
   模組權杖衝突，將拋出 `DuplicateRegistrationError`）。
7. **積極單例初始化** — 執行 `container.eagerlyInitialize()` 並解析積極單例
   （在此處立即執行其 `@PostConstruct` / `onInit()` 勾點——若某個積極提供者的
   `onInit()` 拋出錯誤，則 `Application.create()` 本身就會在到達 `app.start()`
   之前拒絕（reject））。

在 `create` 回傳之後，容器已完成接線且積極提供者已初始化，而模組的
`onStart` 勾點尚未觸發。此時狀態為 `Created`。

## 步驟 2 — `app.start()` {#step-2--appstart}

```typescript
await app.start();
```

依序執行的動作：

1. **狀態轉換** — `Created → Starting`。由生命週期狀態機接管。
2. **`onInit` 階段（提供者）** — 每個實作 `OnInit`（或擁有 `@PostConstruct` 方法）
   的提供者會依**相依順序**執行。
3. **`onStart` 階段（模組與應用程式勾點）** — 每個已註冊且實作 `onStart(app)` 的
   `@Module` 類別會依模組相依順序執行，接著執行 `app.onStart()` 回呼函式。
   （Nexus DI **不會**在個別的 `@Injectable()` / `@Service()` 提供者上呼叫
   `onStart()` ——請參閱[生命週期](./lifecycle.md)。）
4. **狀態轉換** — `Starting → Started`。

在 `start` 解析（resolve）之後，提供者已執行 `onInit`，模組也已執行 `onStart`。
應用程式現已**上線運行（live）**。

> **實作備註。** 上述階段是框架所保證的*契約*，並非 `_doStart` 內部呼叫順序的
> 逐一對應。在實務上，Nexus 容器會在 `Application.create` 內部執行的積極單例
> 初始化期間，觸發大多數提供者的 `onInit` / `@PostConstruct` 勾點（並在 `start`
> 尾端進行最後一次 `container.initialize()` 掃描），而模組的 `onStart` 勾點則在
> `start` 期間執行。您可以依賴的是：提供者的 `onInit` 會在它自己的 `onStart`
> 之前完成，且兩者皆遵守相依順序。請勿依賴無關提供者之間各階段的絕對壁鐘時間交錯順序。

任何階段發生失敗都會中止啟動、透過 `onStop`（依相反順序）回滾已到達 `onStart`
的模組、釋放容器、轉換為 `Failed` 狀態，並以原始錯誤拒絕（reject）。

## 步驟 3 — 執行中 {#step-3--running}

在 `start` 與 `stop` 之間，應用程式本身幾乎不做任何事。核心會持續等待，監聽：

- `stop()` 呼叫。
- 已繫結的作業系統訊號（`SIGTERM`、`SIGINT`、`SIGHUP`）。
- 未捕獲的例外狀況（uncaught exception）或未處理的拒絕（unhandled rejection）（可設定）。

當上述任一事件觸發時，核心會轉換為 `Stopping` 狀態，並執行關閉協調器
（請參閱[關閉程序](./shutdown.md)）。

## 實用的變體 {#useful-variants}

### `createAndStartApp` — 當您需要同時執行這兩個呼叫時 {#createandstartapp--when-you-want-both-calls-together}

```typescript
import { createAndStartApp } from '@omnitron-dev/titan';

const app = await createAndStartApp({
  name:    'my-app',
  version: '1.0.0',
  modules: [AppModule],
});
```

簽章（取自實際原始碼）：

```typescript
createAndStartApp(options?: {
  name?:    string;
  version?: string;
  config?:  any;
  modules?: IModule[];
}): Promise<IApplication>;
```

此函式會呼叫 `createApp(...)`，透過 `app.use()` 註冊清單中的所有模組，然後
等待 `app.start()`。當您不需要中間的 `Created` 狀態時即可使用。

### `titan()` — 最簡單的進入點 {#titan--the-simplest-entry-point}

`@omnitron-dev/titan/application` 中的簡易 API（即 `@omnitron-dev/titan/application`
的預設匯出；套件根目錄 `@omnitron-dev/titan` 沒有預設匯出）將所有內容包裝在一起：

```typescript
import titan from '@omnitron-dev/titan/application';

// Either a module…
const app = await titan(AppModule);

// …or a bare config, which builds the module for you:
const appFromConfig = await titan({ port: 3000, redis: 'localhost:6379' });
```

智慧預設值：開發環境使用美化日誌、正式環境使用 JSON 格式、啟用優雅關閉（graceful shutdown），
並設定掃描路徑。適合用於原型開發與小型應用程式；對於正式環境堆疊，請明確使用
`Application.create`，讓組態設定一目了然。

## 啟動引導診斷 {#bootstrap-diagnostics}

設定 `debug: true` 或 `logging: { level: 'debug' }`，即可在結構化日誌中查看
每個階段。請查看 `phase` 與 `provider` 欄位以追蹤生命週期順序。

## 反模式 {#anti-patterns}

- **呼叫 `start` 兩次。** 一旦 `app.state === 'started'`，第二次呼叫
  `app.start()` 會拋出 `Conflict`（`409` —
  `'Application is already started or starting'`）；只有在應用程式仍處於
  `Starting` 狀態時的並行呼叫，才會合併至進行中的啟動 Promise。
- **在建構函式中記錄日誌。** 建構函式是在容器解析期間執行的，此時
  `LoggerModule` 尚未完全啟動。請改用 `onInit` 或 `onStart`。
- **在建構函式中開啟連線。** 建構函式應該保持輕量。請在 `onStart` 中開啟
  昂貴的資源。
- **捕獲 `start` 錯誤並繼續執行。** 失敗的 `start` 會讓應用程式處於 `Failed`
  狀態。請重新拋出錯誤，讓監督程式（supervisor）重新啟動處理程序。
