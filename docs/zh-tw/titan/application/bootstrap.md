---
sidebar_position: 1
id: "zh-tw/titan/application/bootstrap"
slug: "/zh-tw/docs/titan/application/bootstrap"
title: "啟動引導"
description: "Application.create 與 start 實際的運作方式。"
locale: "zh-tw"
canonicalId: "titan/application/bootstrap"
canonicalSha256: "889eca110e40f07d"
---

# 啟動引導 {#bootstrap}

啟動引導是連接「我有一個類別」與「我有一個正在運作的服務」之間的橋樑。依序包含三個步驟。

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

兩種多載形式：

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

> **`createApp` 並不是 `Application.create`。** 套件根目錄與
> `@omnitron-dev/titan/application` 皆匯出同一個對建構函式（`new Application(options)`）
> 所做的輕量同步 `createApp` 包裝函式。它**不會**註冊主模組、核心模組，
> 也不會執行自動探索——這些作業是在非同步的 `Application.create` 工廠函式內
> （或在 `start()` 期間延遲）進行。當你希望預先完成所有相依性接線時，
> 請使用 `Application.create({ modules: [...] })`。

`create` 內部會執行以下步驟：

1. **應用程式實例** — `new Application(options)` 會建立應用程式實例，
   並同時建置其容器、生命週期狀態機、模組註冊表與關機協調器。
2. **主模組註冊** — 如果你將某個模組類別作為第一個引數傳入，
   該模組會在此註冊。
3. **核心模組** — 除非設定 `disableCoreModules: true`，否則會註冊
   `ConfigModule` 與 `LoggerModule`。
4. **自動探索** — 如果設定了 `autoDiscovery: true` 或 `scanPaths`，
   會從檔案系統探索模組（預設為關閉）。
5. **額外模組** — 接著會註冊 `options.modules` 中的所有模組；
   而 `options.imports` 中的項目則會依據權杖（token）匯入。
6. **根層級提供者** — 如果設定了 `options.providers`，
   系統會以一個合成的根模組將它們包裝起來，並逐一註冊至容器中。
7. **單例即時初始化** — 執行 `container.eagerlyInitialize()`，
   確保當生命週期勾點觸發時，跨模組的相依性皆可順利解析。

當 `create` 返回後，容器已完成完整接線，但**尚未觸發任何生命週期勾點**。
此時狀態為 `Created`。

## 步驟 2 — `app.start()` {#step-2--appstart}

```typescript
await app.start();
```

依序會發生以下流程：

1. **狀態轉換** — `Created → Starting`。由生命週期狀態機接手控制。
2. **`onInit` 階段（提供者）** — 每個實作 `OnInit`（或具有 `@PostConstruct` 方法）
   的提供者，會依照**相依性順序**執行。
3. **`onStart` 階段（模組與應用程式勾點）** — 每個已註冊且實作 `onStart(app)` 的
   `@Module` 類別會依照模組相依性順序執行，接著執行 `app.onStart()` 回呼函式。
   （Nexus DI **不會**對個別的 `@Injectable()` / `@Service()` 提供者呼叫
   `onStart()` —— 詳見[生命週期](./lifecycle.md)。）
4. **狀態轉換** — `Starting → Started`。

在 `start` 解析完成後，所有提供者皆已執行過 `onInit`，且所有模組皆已執行過
`onStart`。應用程式已正式**上線運作**。

> **實作備註。** 上述階段是框架所保證的*契約*，而非 `_doStart` 內部呼叫順序的
> 字面一對一對應。實務上，Nexus 容器會在 `Application.create` 內部執行的
> 單例即時初始化期間觸發大多數提供者的 `onInit` / `@PostConstruct` 勾點
> （並在 `start` 的尾端進行最後一次 `container.initialize()` 掃描），而模組的
> `onStart` 勾點則會在 `start` 期間執行。你可以依賴的保證是：每個提供者的
> `onInit` 會在它自己的 `onStart` 之前完成，且兩者皆遵循相依性順序。
> 請勿依賴彼此無關的提供者在階段執行上的絕對時間交錯順序。

任何階段若發生失敗，都會中止啟動流程，透過 `onStop`（以相反順序）
回滾已進入 `onStart` 的模組，處置（dispose）容器、將狀態轉換為
`Failed`，並以原始錯誤拒絕該 Promise。

## 步驟 3 — 執行中 {#step-3--running}

在 `start` 與 `stop` 之間，應用程式本身幾乎不會主動執行其他事務。
核心會處於等待狀態，監聽以下事件：

- `stop()` 呼叫。
- 已繫結的作業系統訊號（`SIGTERM`、`SIGINT`、`SIGHUP`）。
- 未捕捉的例外（uncaught exception）或未處理的 Promise 拒絕（可設定）。

當上述任一事件觸發時，核心會將狀態轉換為 `Stopping` 並執行關機協調器
（詳見[關機流程](./shutdown.md)）。

## 實用變體 {#useful-variants}

### `createAndStartApp` — 當你想一次完成兩個呼叫時 {#createandstartapp--when-you-want-both-calls-together}

```typescript
import { createAndStartApp } from '@omnitron-dev/titan';

const app = await createAndStartApp({
  name:    'my-app',
  version: '1.0.0',
  modules: [AppModule],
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

此函式會呼叫 `createApp(...)`，透過 `app.use()` 註冊清單中的所有模組，
然後等待 `app.start()` 完成。當你不需要中途的 `Created` 狀態時即可使用。

### `titan()` — 最簡單的進入點 {#titan--the-simplest-entry-point}

`@omnitron-dev/titan/application` 中的簡易 API（即 `@omnitron-dev/titan/application`
的預設匯出；套件根目錄 `@omnitron-dev/titan` 並無預設匯出）將所有流程包裝在一起：

```typescript
import titan from '@omnitron-dev/titan/application';

// Either a module…
const app = await titan(AppModule);

// …or a bare config, which builds the module for you:
const appFromConfig = await titan({ port: 3000, redis: 'localhost:6379' });
```

內建智慧預設值：開發環境採用美化格式日誌、正式環境採用 JSON 格式、
啟用優雅關機（graceful shutdown），並設定好掃描路徑。適合用於原型開發與
小型應用程式；對於正式環境的應用程式堆疊，請明確使用 `Application.create`，
讓組態設定保持清晰可見。

## 啟動引導診斷 {#bootstrap-diagnostics}

設定 `debug: true` 或 `logging: { level: 'debug' }`，即可在結構化日誌中
檢視每個階段。請查看 `phase` 與 `provider` 欄位以追蹤生命週期順序。

## 反模式 {#anti-patterns}

- **呼叫 `start` 兩次。** 在首次成功啟動後再次呼叫不會產生任何作用（no-op），
  但依賴冪等性會掩蓋程式中的錯誤。
- **在建構函式中記錄日誌。** 建構函式會在容器解析期間執行，早於
  `LoggerModule` 完全啟動的時間點。請改用 `onInit` 或 `onStart`。
- **在建構函式中開啟連線。** 建構函式應該保持輕量且低開銷。
  請在 `onStart` 中開啟高成本的資源。
- **捕捉 `start` 錯誤後繼續執行。** 失敗的 `start` 會使應用程式處於
  `Failed` 狀態。請重新拋出該錯誤，並交由行程管理員（supervisor）重新啟動行程。
