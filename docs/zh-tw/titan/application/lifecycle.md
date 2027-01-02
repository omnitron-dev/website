---
sidebar_position: 2
id: "zh-tw/titan/application/lifecycle"
slug: "/zh-tw/docs/titan/application/lifecycle"
title: "生命週期"
description: "OnInit、OnStart、OnStop、OnDestroy — 各自何時觸發、執行順序為何，以及各階段應放入什麼邏輯。"
locale: "zh-tw"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "ef98fa978c99b539"
---

# 生命週期 {#lifecycle}

提供者（Provider）與模組透過不同的掛鉤契約參與應用程式生命週期：

- **提供者（`@Injectable()` / `@Service()`）** — Nexus DI 會在初始化時呼叫
  `onInit()` / `initialize()` / `@PostConstruct`，並在卸載時呼叫
  `onDestroy()` / `dispose()` / `@PreDestroy`（若提供者同時定義了
  `dispose()` 與 `onDestroy()`，**僅會執行 `dispose()`**）。
  Nexus DI **不會**在提供者上呼叫 `onStart()` 或 `onStop()`。
- **模組（`@Module` / `IModule`）與 `Application`** — Titan 會在已註冊的
  `@Module` 類別上呼叫 `onRegister(app)`、`onStart(app)` 與 `onStop(app)`，
  同時也會呼叫透過 `app.onStart()` 與 `app.onStop()` 註冊的回呼函式。

## 四個生命週期掛鉤 {#the-four-hooks}

| 介面 / 掛鉤 | 方法 | 擁有者 | 觸發時機 |
| ---------------- | ------ | ----- | ---------- |
| `OnInit` | `onInit()` / `initialize()` | 提供者（`@Injectable` / `@Service`） | 容器解析提供者之後（積極單例會在 `Application.create()` 期間執行）；於模組 `onStart` 之前 |
| `IModule` (`OnStart`) | `onStart(app)` | `@Module` 類別與 `app.onStart()` | 在 `app.start()` 期間依模組相依順序循序執行（`onRegister(app)` 會在 `app.start()` 期間緊接於每個模組的 `onStart(app)` 之前執行） |
| `OnDestroy` | `onDestroy()` / `dispose()` | 提供者（`@Injectable` / `@Service`） | 在 `app.stop()` 期間於模組 `onStop` / `onDestroy` **之前**執行（讓提供者在模組擁有的資源池仍開啟時完成排空） |
| `IModule` (`OnStop`) | `onStop(app)` | `@Module` 類別與 `app.onStop()` | 在 `app.stop()` 期間於提供者釋放（`destroyInstances()`）**之後**，依模組相依的**反向**順序循序執行，接著進行 Netron 停止與清理作業 |

下方圖表展示了各掛鉤階段相對於公開 `ApplicationState` 軸線
（`created → starting → started → stopping → stopped`，以及 `failed`）的執行時機。
積極提供者的 `onInit` 會在 `Application.create()` 期間執行（剩餘的初始化作業則會在
`start()` 期間一併掃描執行），而在 `stop()` 期間，Titan 會依序執行
`app.onStop` 掛鉤 → 關閉任務 → 提供者 `onDestroy` / `dispose` → 模組 `onStop` /
`onDestroy` → Netron 停止 → 清理：

```mermaid
stateDiagram-v2
  [*] --> Created: Application.create() (eager onInit)
  Created --> Starting: app.start()
  Starting --> Started: module onStart (dep order) + app.onStart
  Started --> Stopping: app.stop() | signal
  Stopping --> Stopped: app.onStop → provider onDestroy → module onStop (reverse)
  Stopped --> [*]
  Starting --> Failed: hook throws
  Started --> Failed: uncaught
  Failed --> [*]
```

```typescript
import type { OnInit, OnStart, OnStop, OnDestroy } from '@omnitron-dev/titan/application';
```

只需實作您需要的掛鉤即可。沒有任何掛鉤的提供者完全沒有問題 —
它會被正常建構並使用，不會執行任何生命週期程式碼。

## 各掛鉤的使用時機 {#when-to-use-which}

- **`onInit`（提供者）** — 用於產生*建構函式相依方*所仰賴狀態的工作。
  例如快取預熱、結構驗證、解碼器預先編譯。會在任何相依於您的提供者完成*其自身*的
  `onInit` 之前執行。
- **`onStart`（`@Module` / `app.onStart`）** — 用於在 DI 連線完成後，
  開啟外部資源或啟動背景活動的工作。例如資料庫連線池、Redis 用戶端、
  排程工作註冊、檔案監聽器。
- **`onStop`（`@Module` / `app.onStop`）** — 關閉在 `onStart` 中開啟的資源。
  排空進行中的工作。取消計時器。
- **`onDestroy` / `dispose`（提供者）** — 在容器釋放期間進行最終資源清理。
  清除緩衝區、關閉控制代碼。**請勿在此處啟動新的工作。**

## 掛鉤簽章 {#hook-signatures}

提供者實作 `onInit()` / `onDestroy()`（或使用 `@PostConstruct` /
`@PreDestroy`）：

```typescript
import { Module, Service } from '@omnitron-dev/titan';
import type { IApplication, OnInit, OnDestroy } from '@omnitron-dev/titan/application';
import type { IModule } from '@omnitron-dev/titan/nexus';

@Service({ name: 'Users', version: '1.0.0' })
export class UsersService implements OnInit, OnDestroy {
  async onInit(): Promise<void> {
    await this.cache.warm();
  }

  async onDestroy(): Promise<void> {
    await this.metricsBuffer.flush();
  }
}

@Module({ providers: [UsersService] })
export class UsersModule implements IModule {
  readonly name = 'UsersModule';

  async onRegister(_app: IApplication): Promise<void> {
    // optional pre-start module registration hook
  }

  async onStart(_app: IApplication): Promise<void> {
    await this.db.connect();
  }

  async onStop(_app: IApplication): Promise<void> {
    await this.db.disconnect();
  }
}
```

所有掛鉤方法皆可為 `async`。框架會等待每個方法執行完成。提供者掛鉤不接收任何參數；
模組的 `onRegister` / `onStart` / `onStop` 掛鉤則會接收 `IApplication` 執行個體。

## 裝飾器標記的掛鉤 {#decorator-marked-hooks}

與 `OnInit` 和 `OnDestroy` 等效的裝飾器分別為 `@PostConstruct` 與 `@PreDestroy`：

```typescript
import { Service, PostConstruct, PreDestroy } from '@omnitron-dev/titan';

@Service({ name: 'Users' })
export class UsersService {
  @PostConstruct()
  async warm() { /* runs once, after construction */ }

  @PreDestroy()
  async drain() { /* runs once, during destruction */ }
}
```

`@PostConstruct` 等同於 `OnInit.onInit()`；`@PreDestroy`
等同於 `OnDestroy.onDestroy()`（請記住：若提供者定義了 `dispose()`，
Nexus DI 會呼叫 `dispose()` 而非 `onDestroy()`）。對於模組的啟動與停止階段，
請在您的 `@Module` 類別上實作 `onStart(app)` / `onStop(app)`（或註冊
`app.onStart()` / `app.onStop()`）— 這些階段沒有對應的裝飾器，且 Nexus DI
不會呼叫 `@Injectable()` 或 `@Service()` 提供者上的 `onStart` / `onStop`。

## 相依順序保證 {#dependency-order-guarantees}

假設有以下相依關係：

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

生命週期執行順序如下：

| 階段     | 順序                                                          |
| --------- | -------------------------------------------------------------- |
| `onInit`（提供者） | 拓撲相依順序（先執行 `A`，接著在 `A` 之後執行 `B` 與 `D`，最後在 `B` 之後執行 `C`） |
| `onStart`（模組）  | **循序**拓撲模組順序（`A`，接著 `B`、`D`、`C`） |
| `onDestroy` / `dispose`（提供者） | 在模組 `onStop` **之前**執行，使排空中的提供者仍可使用模組擁有的資源池 |
| `onStop` / `onDestroy`（模組） | **循序**反向拓撲模組順序（`C`、`D`、`B`，最後 `A`） |

**保證。**在您建構函式所相依的每一個提供者完成 `onInit` 之前，您的提供者的 `onInit`
絕不會被呼叫。在關閉期間，DI 提供者會在模組依反向相依順序執行 `onStop` 之前進行釋放，
且模組掛鉤皆為循序執行（絕不會與同層模組發生競爭）。

## 失敗語意 {#failure-semantics}

- **`onInit` 或 `onStart` 失敗** — 若積極單例提供者的 `onInit` 在
  `Application.create()` 的 `eagerlyInitialize()` 期間擲出錯誤，將會立即拒絕
  `Application.create()`（相對地，在 `start()` 結束時由 `container.initialize()`
  掃描執行的其餘掛鉤若發生錯誤，則會擷取並記錄錯誤而不會中止啟動）。模組或應用程式
  `onStart` 的失敗會中止啟動流程：已完成 `onStart` 的模組會透過其 `onStop`
  依反向順序回滾、容器會被釋放、應用程式狀態會轉換為 `Failed`，且 `start()`
  會以原始錯誤拒絕（模組失敗會包裝模組名稱與失敗的階段）。
- **`onStop` 失敗** — 在優雅關閉（預設行為）期間，模組 `onStop`
  的失敗會被記錄且關閉流程會繼續執行，避免單一失敗的模組導致其他模組持有的資源無法釋放。
  呼叫 `app.stop({ graceful: false })`（未設定 `force: true`）時，則會重新擲出模組
  `onStop` 的錯誤。
- **`onDestroy` 失敗** — 與優雅模式下的 `onStop` 相同。無論如何，分段式關閉皆有強制逾時限制；請參閱
  [關閉流程](./shutdown.md)。

## 應用程式層級的生命週期掛鉤 {#application-level-lifecycle-hooks}

`IApplication` 介面也提供簡單的註冊方法，用於不綁定至特定提供者的臨時掛鉤：

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

這些方法非常適合不屬於任何單一模組的應用程式層級設定（例如綁定第三方 SDK）。

## 反模式 {#anti-patterns}

- **在生命週期掛鉤中使用休眠迴圈。** 若您發現自己寫出了
  `while (!this.ready) await sleep(100)`，這代表您顛倒了相依關係。
  請將負責產生就緒狀態的物件設為此提供者的相依項目；框架會為您排定執行順序。
- **在 `onInit` 中存取跨提供者狀態。** 在 `onInit` 期間讀取另一個提供者的狀態屬於未定義行為 —
  該提供者可能尚未完成自身的 `onInit`。若必須存取跨提供者狀態，請改用 `onStart`。
- **針對可重試的狀況擲出錯誤。** 擲出錯誤將會中止啟動。若資料庫在啟動時短暫無法連線，
  您應該在 `onStart` 中搭配退避策略進行重試（使用 `@omnitron-dev/titan/utils` 中的
  `computeBackoff` 輔助函式），而非讓處理程序崩潰。
- **獨立的關閉協調機制。** 當您在 `Application` 之外執行背景工作程式時，請直接使用來自
  `@omnitron-dev/titan/lifecycle` 的 `LifecycleController` — 請參閱
  [優雅關閉](./shutdown.md#standalone-lifecycle-controller)。
- **遺漏 `onStop`。** 任何您在 `onStart` 中開啟的資源，都必須在 `onStop` 中關閉。
  框架無法替您釋放檔案描述子、Socket 或計時器控制代碼。
