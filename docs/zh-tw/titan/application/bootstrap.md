---
sidebar_position: 1
id: "zh-tw/titan/application/bootstrap"
slug: "/zh-tw/docs/titan/application/bootstrap"
title: "啟動引導"
description: "Application.create 與 start 實際的執行方式。"
locale: "zh-tw"
canonicalId: "titan/application/bootstrap"
canonicalSha256: "0fa8ebb009e6c831"
---

# 啟動引導 {#bootstrap}

啟動引導是從「我有一個類別」到「我有一個執行中的服務」之間的橋樑。依序包含三個步驟：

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

兩種多載：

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

> **`createApp` 並非 `Application.create`。** 從套件根目錄匯出的
> `createApp` 只是建構函式（`new Application(options)`）的輕量同步包裝函式。
> 它**不會**註冊主模組、核心模組或執行自動探索 — 這些步驟只會在非同步的
> `Application.create` 工廠函式內部進行（或在 `start()` 期間延遲執行）。
> 當你想在啟動前就完成所有相依性接線時，請使用 `Application.create({ modules: [...] })`。
> （`@omnitron-dev/titan/application` 的 Simple API 中另有一個綁定至
> `Application.create` 的 `createApp`，但套件根目錄 barrel 匯出的版本是同步的。）

在 `create` 內部會依序發生以下事項：

1. **應用程式實例** — `new Application(options)` 會建立應用程式實例，
   並初始化其容器、生命週期狀態機、模組註冊表以及關閉協調器。
2. **主模組註冊** — 若你將模組類別作為第一個參數傳入，系統會註冊該模組。
3. **核心模組** — 除非設定了 `disableCoreModules: true`，
   否則會自動註冊 `ConfigModule` 與 `LoggerModule`。
4. **自動探索** — 若設定了 `autoDiscovery: true` 或 `scanPaths`，
   系統會從檔案系統探索模組（預設為關閉）。
5. **額外模組** — 接著會註冊 `options.modules` 中的所有模組；
   `options.imports` 中的項目則會透過 token 匯入。
6. **根層級提供者** — 若設定了 `options.providers`，
   系統會以一個合成的根模組將它們包裝起來，並逐一註冊至容器中。
7. **單例提前初始化** — 執行 `container.eagerlyInitialize()`，
   確保生命週期掛鉤觸發時，跨模組的相依項目皆已可解析。

在 `create` 回傳後，容器已完成所有接線，但**尚未觸發任何生命週期掛鉤**。
此時的狀態為 `Created`。

## 步驟 2 — `app.start()` {#step-2--appstart}

```typescript
await app.start();
```

依序會發生以下事項：

1. **狀態轉換** — `Created → Starting`。生命週期狀態機接管流程。
2. **`onInit` 階段** — 每個實作 `OnInit`（或具有 `@PostConstruct` 方法）
   的提供者，會依**相依順序**執行。
3. **`onStart` 階段** — 每個實作 `OnStart` 的提供者會依相依順序執行。
   大多數模組會在此階段開啟外部連線。
4. **狀態轉換** — `Starting → Started`。

在 `start` 完成（resolve）後，所有提供者的 `onInit` 與 `onStart` 皆已呼叫完畢。
此時應用程式正式進入**執行中**狀態。

> **實作備註。** 上述階段是框架保證的*契約*，而非 `_doStart` 內部呼叫順序的
> 逐字 1:1 對應。實務上，Nexus 容器會在 `Application.create` 內部執行的
> 單例提前初始化期間觸發大多數提供者的 `onInit` / `@PostConstruct` 掛鉤
> （並在 `start` 尾聲進行最後一次 `container.initialize()` 掃描），而模組的
> `onStart` 掛鉤則在 `start` 期間執行。你可以依賴的保證是：單一提供者的
> `onInit` 一定會在它自己的 `onStart` 之前完成，且兩者都會遵守相依順序。
> 切勿依賴彼此無關的提供者在各階段之間的絕對執行時間穿插順序。

任何階段發生失敗都會中止啟動流程，並透過 `onStop`（以相反順序）回滾已執行到
`onStart` 的模組、釋放容器資源、將狀態轉換為 `Failed`，最後以原始錯誤拒絕該 Promise。

## 步驟 3 — 執行中 {#step-3--running}

在 `start` 與 `stop` 之間，應用程式核心本身幾乎不做任何事，
而是處於等待狀態並監聽以下事件：

- 一次 `stop()` 呼叫。
- 已綁定的作業系統訊號（`SIGTERM`、`SIGINT`、`SIGHUP`）。
- 未捕捉的例外或未處理的 Promise 拒絕（可設定）。

當上述任一事件觸發時，核心會將狀態轉換為 `Stopping`，
並執行關閉協調器（請參閱[關閉程序](./shutdown.md)）。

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
然後等待 `app.start()` 完成。當你不需要中間的 `Created` 狀態時即可使用。

### `titan()` — 最簡潔的進入點 {#titan--the-simplest-entry-point}

位於 `@omnitron-dev/titan/application` 的 Simple API（亦作為該套件的預設匯出重新匯出）
將所有流程包裝在一起：

```typescript
import titan from '@omnitron-dev/titan/application';

// Either a module…
const app = await titan(AppModule);

// …or a bare config, which builds the module for you:
const appFromConfig = await titan({ port: 3000, redis: 'localhost:6379' });
```

智慧預設值：開發環境使用易讀格式日誌、正式環境使用 JSON 格式、啟用優雅關閉，
並已設定掃描路徑。適合用於原型開發與小型應用程式；對於正式環境堆疊，
請明確使用 `Application.create`，讓組態設定一目了然。

## 啟動引導診斷 {#bootstrap-diagnostics}

設定 `debug: true` 或 `logging: { level: 'debug' }`，即可在結構化日誌中檢視每個階段。
請查看 `phase` 與 `provider` 欄位以追蹤生命週期執行順序。

## 反模式 {#anti-patterns}

- **重複呼叫 `start`。** 在第一次成功啟動後再次呼叫不會產生任何作用（no-op），
  但依賴這種冪等性容易掩蓋潛在的程式錯誤。
- **在建構函式中輸出日誌。** 建構函式會在容器解析階段執行，
  早於 `LoggerModule` 完全啟動之前。請改用 `onInit` 或 `onStart`。
- **在建構函式中建立連線。** 建構函式的執行開銷應該盡可能低。
  請在 `onStart` 中開啟高成本的資源。
- **捕捉 `start` 錯誤後繼續執行。** 啟動失敗會使應用程式處於 `Failed` 狀態。
  請重新拋出錯誤，交由程序監控器（supervisor）重新啟動程序。
