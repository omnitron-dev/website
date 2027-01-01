---
sidebar_position: 2
id: "zh-tw/titan/application/lifecycle"
slug: "/zh-tw/docs/titan/application/lifecycle"
title: "生命週期"
description: "OnInit、OnStart、OnStop、OnDestroy —— 各自的觸發時機、執行順序，以及應包含的邏輯。"
locale: "zh-tw"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "fec13d8a70aa1a8c"
---

# 生命週期 {#lifecycle}

提供者（Provider）與模組透過不同的勾點（Hook）合約參與應用程式生命週期：

- **提供者（`@Injectable()` / `@Service()`）** — Nexus DI 會在初始化時呼叫 `onInit()` / `initialize()` / `@PostConstruct`，並在卸載銷毀時呼叫 `onDestroy()` / `dispose()` / `@PreDestroy`（若提供者同時定義了 `dispose()` 與 `onDestroy()`，**僅會執行 `dispose()`**）。Nexus DI **不會**在提供者上呼叫 `onStart()` 或 `onStop()`。
- **模組（`@Module` / `IModule`）與 `Application`** — Titan 會在已註冊的 `@Module` 類別上呼叫 `onRegister(app)`、`onStart(app)` 與 `onStop(app)`，並呼叫透過 `app.onStart()` 與 `app.onStop()` 註冊的回呼函式。

## 四種勾點 {#the-four-hooks}

| 介面 / 勾點 | 方法 | 所屬對象 | 觸發時機 |
| ---------------- | ------ | ----- | ---------- |
| `OnInit` | `onInit()` / `initialize()` | 提供者（`@Injectable` / `@Service`） | 在容器解析提供者之後（積極載入的單例會於 `Application.create()` 期間執行）；於模組 `onStart` 之前 |
| `IModule`（`OnStart`） | `onStart(app)` | `@Module` 類別與 `app.onStart()` | 在 `app.start()` 期間依模組相依性順序循序執行（`onRegister(app)` 會於更早的註冊階段執行） |
| `OnDestroy` | `onDestroy()` / `dispose()` | 提供者（`@Injectable` / `@Service`） | 在 `app.stop()` 期間**早於**模組 `onStop` / `onDestroy` 執行（使提供者能在模組擁有的連線池仍保持開啟時完成排空） |
| `IModule`（`OnStop`） | `onStop(app)` | `@Module` 類別與 `app.onStop()` | 在 `app.stop()` 期間**晚於**提供者釋放（`destroyInstances()`）執行，依模組相依性的**反向**順序循序執行，隨後執行 Netron 停止與清理作業 |

下圖呈現各勾點階段與公開 `ApplicationState` 狀態軸（`created → starting → started → stopping → stopped`，以及 `failed`）的對應關係。積極載入的提供者 `onInit` 會在 `Application.create()` 期間執行（其餘尚未初始化的項目則會在 `start()` 期間一併完成初始化）；而在 `stop()` 期間，Titan 會依序執行 `app.onStop` 勾點 → 關機任務 → 提供者 `onDestroy` / `dispose` → 模組 `onStop` / `onDestroy` → Netron 停止 → 清理作業：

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

只需實作您需要的勾點即可。沒有任何勾點的提供者完全沒問題——它仍會被建構與使用，只是不會執行任何生命週期程式碼。

## 各勾點的使用時機 {#when-to-use-which}

- **`onInit`（提供者）** — 用於產生*依賴此建構函式的使用端*所需的狀態，例如快取預熱、結構驗證、解碼器預先編譯。會在任何相依於您的提供者完成*其自身* `onInit` 之前執行。
- **`onStart`（`@Module` / `app.onStart`）** — 在 DI 接線完成後，開啟外部資源或啟動背景活動的工作，例如資料庫連線池、Redis 用戶端、排程工作註冊、檔案監看器。
- **`onStop`（`@Module` / `app.onStop`）** — 關閉在 `onStart` 中開啟的資源、排空進行中的工作，並取消計時器。
- **`onDestroy` / `dispose`（提供者）** — 容器釋放期間的最終資源清理，例如清空緩衝區、關閉控制代碼。**切勿在此啟動新的工作。**

## 勾點簽章 {#hook-signatures}

提供者實作 `onInit()` / `onDestroy()`（或 `@PostConstruct` / `@PreDestroy`）：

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

所有勾點方法皆可為 `async`，框架會逐一 `await` 等待其完成。提供者勾點不接收任何引數；模組的 `onRegister` / `onStart` / `onStop` 勾點則會接收 `IApplication` 執行個體。

## 以裝飾器標記的勾點 {#decorator-marked-hooks}

與 `OnInit` 和 `OnDestroy` 等價的裝飾器分別為 `@PostConstruct` 與 `@PreDestroy`：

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

`@PostConstruct` 等同於 `OnInit.onInit()`；`@PreDestroy` 等同於 `OnDestroy.onDestroy()`（請記住：若提供者定義了 `dispose()`，Nexus DI 會呼叫 `dispose()` 而非 `onDestroy()`）。針對模組的啟動／停止階段，請在您的 `@Module` 類別上實作 `onStart(app)` / `onStop(app)`（或註冊 `app.onStart()` / `app.onStop()`）——這些階段沒有對應的裝飾器，且 Nexus DI 不會呼叫 `@Injectable()` 或 `@Service()` 提供者上的 `onStart` / `onStop`。

## 相依順序保證 {#dependency-order-guarantees}

假設相依關係如下：

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

生命週期執行順序如下：

| 階段 | 順序 |
| --------- | -------------------------------------------------------------- |
| `onInit`（提供者） | 拓撲相依順序（先 `A`，接著於 `A` 之後執行 `B` 與 `D`，最後於 `B` 之後執行 `C`） |
| `onStart`（模組） | **循序**的拓撲模組順序（`A`，接著 `B`、`D`、`C`） |
| `onDestroy` / `dispose`（提供者） | **早於**模組 `onStop` 執行，使正在排空的提供者仍可使用模組擁有的連線池 |
| `onStop` / `onDestroy`（模組） | **循序**的反向拓撲模組順序（`C`、`D`、`B`，最後 `A`） |

**保證：** 在您建構函式所相依的每一個提供者都完成 `onInit` 之前，您的提供者的 `onInit` 不會被呼叫。在關機期間，DI 提供者會在模組依反向相依順序執行 `onStop` 之前完成釋放，且模組勾點會循序執行（絕不會與同層模組產生競態）。

## 失敗語意 {#failure-semantics}

- **`onInit` 或 `onStart` 發生失敗** — 啟動會立即中止。已完成 `onStart` 的模組會依反向順序透過各自的 `onStop` 回滾、容器會被釋放、應用程式狀態會轉換為 `Failed`，且 `start()` 會以原始錯誤進行 reject（模組失敗會連同模組名稱與失敗階段一併包裝）。
- **`onStop` 發生失敗** — 關機流程會繼續進行。系統會記錄失敗提供者的名稱與錯誤訊息，並繼續執行下一個提供者的 `onStop`。單一失敗的 `onStop` 不應導致其他提供者所持有的資源遭到擱置而無法釋放。
- **`onDestroy` 發生失敗** — 行為與 `onStop` 相同。無論如何，分階段關機都設有強制逾時機制；請參閱[關機流程](./shutdown.md)。

## 應用程式層級生命週期勾點 {#application-level-lifecycle-hooks}

`IApplication` 介面亦公開了簡潔的註冊方法，用於註冊臨時性的勾點（不綁定至特定提供者）：

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

這些勾點非常適合用於不屬於任何單一模組的應用程式層級設定（例如繫結第三方 SDK）。

## 反模式 {#anti-patterns}

- **在生命週期勾點中使用休眠迴圈。** 如果您發現自己寫出 `while (!this.ready) await sleep(100)`，代表您把相依方向搞反了。請將負責產生就緒狀態的元件設為此提供者的相依項目，框架便會自動為您安排執行順序。
- **在 `onInit` 中存取跨提供者狀態。** 在 `onInit` 期間讀取另一個提供者的狀態屬於未定義行為——該提供者可能尚未完成自身的 `onInit`。若確實需要存取跨提供者狀態，請改用 `onStart`。
- **針對可重試狀況直接拋出錯誤。** 拋出錯誤會導致啟動中止。如果資料庫在開機時短暫無法連線，您應該在 `onStart` 中搭配退避重試（可使用 `@omnitron-dev/titan/utils` 中的 `computeBackoff` 輔助函式），而非讓處理程序崩潰。
- **獨立的關機協調。** 若要在 `Application` 之外執行背景工作程式（Worker），請直接使用來自 `@omnitron-dev/titan/lifecycle` 的 `LifecycleController`——請參閱[優雅關機](./shutdown.md#standalone-lifecycle-controller)。
- **遺漏 `onStop`。** 所有在 `onStart` 中開啟的資源都必須在 `onStop` 中關閉。框架無法替您釋放檔案描述子、Socket 或計時器控制代碼。
