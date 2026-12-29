---
sidebar_position: 2
id: "zh-tw/titan/application/lifecycle"
slug: "/zh-tw/docs/titan/application/lifecycle"
title: "生命週期"
description: "OnInit、OnStart、OnStop、OnDestroy — 各自何時觸發、執行順序為何，以及各階段應執行的工作。"
locale: "zh-tw"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "a667f3c504f9638b"
---

# 生命週期 {#lifecycle}

提供者與模組透過各自明確的勾點合約參與應用程式生命週期：

- **提供者（`@Injectable()` / `@Service()`）** — Nexus DI 會在初始化時呼叫 `onInit()` / `initialize()` / `@PostConstruct`，並在卸載時呼叫 `onDestroy()` / `dispose()` / `@PreDestroy`（若提供者同時定義了 `dispose()` 與 `onDestroy()`，**僅會執行 `dispose()`**）。Nexus DI **不會**在提供者上呼叫 `onStart()` 或 `onStop()`。
- **模組（`@Module` / `IModule`）與 `Application`** — Titan 會在已註冊的 `@Module` 類別上呼叫 `onRegister(app)`、`onStart(app)` 與 `onStop(app)`，並呼叫透過 `app.onStart()` 與 `app.onStop()` 註冊的回呼函式。

## 四個生命週期勾點 {#the-four-hooks}

| 介面 / 勾點 | 方法 | 所屬對象 | 觸發時機 |
| ---------------- | ------ | ----- | ---------- |
| `OnInit` | `onInit()` / `initialize()` | 提供者（`@Injectable` / `@Service`） | 容器解析提供者之後；模組 `onStart` 之前 |
| `IModule` (`OnStart`) | `onStart(app)` | `@Module` 類別與 `app.onStart()` | 急切初始化提供者的 `onInit` 之後；應用程式進入執行狀態時（`onRegister(app)` 會在更早的註冊階段執行） |
| `IModule` (`OnStop`) | `onStop(app)` | `@Module` 類別與 `app.onStop()` | 執行 `app.stop()` 時；依模組相依性的**反向**順序執行 |
| `OnDestroy` | `onDestroy()` / `dispose()` | 提供者（`@Injectable` / `@Service`） | DI 容器最終釋放階段；於 `onStop` 之後 |

下圖呈現各勾點階段與公開 `ApplicationState` 時間軸（`created → starting → started → stopping → stopped`，以及 `failed`）的對應關係。`onInit` 會在 `starting` 轉換期間執行（大多數發生在急切初始化階段 — 請參閱[啟動引導](./bootstrap.md)）：

```mermaid
stateDiagram-v2
  [*] --> Created: Application.create()
  Created --> Starting: app.start()
  Starting --> Started: onInit then onStart (dep order)
  Started --> Stopping: app.stop() | signal
  Stopping --> Stopped: onStop (reverse) + onDestroy
  Stopped --> [*]
  Starting --> Failed: hook throws
  Started --> Failed: uncaught
  Failed --> [*]
```

```typescript
import type { OnInit, OnStart, OnStop, OnDestroy } from '@omnitron-dev/titan/application';
```

只需實作您所需要的勾點即可。沒有任何勾點的提供者完全沒問題 — 它會正常建立並供使用，只是不會執行任何生命週期程式碼。

## 各勾點的使用時機 {#when-to-use-which}

- **`onInit`（提供者）** — 用於產生*建構函式使用端*所依賴的狀態，例如快取預熱、結構驗證、解碼器預先編譯。會在任何依賴此提供者的其他提供者完成*其自身*的 `onInit` 之前執行。
- **`onStart`（`@Module` / `app.onStart`）** — 在 DI 相依注入接線完成後，開啟外部資源或啟動背景作業，例如資料庫連線池、Redis 用戶端、排程工作註冊、檔案監聽器。
- **`onStop`（`@Module` / `app.onStop`）** — 關閉在 `onStart` 中開啟的資源、排空執行中的工作，並取消計時器。
- **`onDestroy` / `dispose`（提供者）** — 在容器釋放期間進行最終資源清理，例如排清緩衝區、關閉控制代碼。**請勿在此啟動新的工作。**

## 勾點函式簽章 {#hook-signatures}

提供者會實作 `onInit()` / `onDestroy()`（或使用 `@PostConstruct` / `@PreDestroy`）：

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

## 裝飾器標記的勾點 {#decorator-marked-hooks}

與 `OnInit` 和 `OnDestroy` 對應的裝飾器分別為 `@PostConstruct` 與 `@PreDestroy`：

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

`@PostConstruct` 等同於 `OnInit.onInit()`；`@PreDestroy` 等同於 `OnDestroy.onDestroy()`（請留意：若提供者定義了 `dispose()`，Nexus DI 會改為呼叫 `dispose()` 而非 `onDestroy()`）。至於模組的啟動與停止階段，請在 `@Module` 類別上實作 `onStart(app)` / `onStop(app)`（或透過 `app.onStart()` / `app.onStop()` 註冊）— 這部分沒有對應的裝飾器，且 Nexus DI 也不會在 `@Injectable()` 或 `@Service()` 提供者上呼叫 `onStart` / `onStop`。

## 相依順序保證 {#dependency-order-guarantees}

假設有以下相依關係：

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

其生命週期執行順序如下：

| 階段 | 執行順序 |
| --------- | -------------------------------------------------------------- |
| `onInit`  | 先執行 `A`，接著平行執行 `B` 與 `D`，最後執行 `C` |
| `onStart` | 與 `onInit` 相同 |
| `onStop`  | 先執行 `C`，接著平行執行 `B` 與 `D`，最後執行 `A` |
| `onDestroy` | 反向順序；分階段協調 — 請參閱[關機](./shutdown.md) |

**順序保證。** 在您建構函式所依賴的所有提供者都完成 `onInit` 之前，不會呼叫您的 `onInit`。在您建構函式所依賴的任何提供者被呼叫 `onStop` 之前，會先呼叫您的 `onStop`。

## 失敗處理語意 {#failure-semantics}

- **`onInit` 或 `onStart` 發生失敗** — 啟動會立即中止。已完成 `onStart` 的模組會依反向順序透過其 `onStop` 進行回滾，容器隨後會被釋放，應用程式轉換至 `Failed` 狀態，且 `start()` 會以原始錯誤進行 reject（模組錯誤會包裝附上模組名稱與失敗的階段）。
- **`onStop` 發生失敗** — 關閉流程會繼續進行。系統會記錄失敗提供者的名稱與錯誤訊息，接著執行下一個提供者的 `onStop`。單一 `onStop` 的失敗不應導致其他提供者持有的資源無法釋放。
- **`onDestroy` 發生失敗** — 與 `onStop` 相同。無論如何，分階段關機都設有強制逾時限制；請參閱[關機](./shutdown.md)。

## 應用程式層級生命週期勾點 {#application-level-lifecycle-hooks}

`IApplication` 介面也公開了簡單的註冊方法，供您掛載臨時勾點（不綁定至特定提供者）：

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

這類方法相當適合處理不屬於任何單一模組的應用程式層級設定（例如綁定第三方 SDK）。

## 反模式 {#anti-patterns}

- **在生命週期勾點中使用休眠輪詢迴圈。** 如果您發現自己寫了 `while (!this.ready) await sleep(100)`，這代表您將相依方向搞反了。請將負責產生就緒狀態的元件設為此提供者的相依項目，框架會自動為您安排執行順序。
- **在 `onInit` 中讀取跨提供者狀態。** 在 `onInit` 期間讀取另一個提供者的狀態屬於未定義行為 — 對方可能尚未完成自身的 `onInit`。若確實需要存取跨提供者狀態，請改用 `onStart`。
- **針對可重試的狀況拋出例外。** 拋出錯誤會導致啟動中止。若資料庫在開機時僅是短暫無法連線，您應該在 `onStart` 中搭配退避機制進行重試（可使用 `@omnitron-dev/titan/utils` 中的 `computeBackoff` 輔助函式），而非直接讓處理程序崩潰。
- **獨立工作程序的關機協調。** 當您在 `Application` 之外執行工作程序時，請直接使用來自 `@omnitron-dev/titan/lifecycle` 的 `LifecycleController` — 請參閱[優雅關機](./shutdown.md#standalone-lifecycle-controller)。
- **遺漏實作 `onStop`。** 任何在 `onStart` 中開啟的資源，都必須在 `onStop` 中關閉。框架無法代您釋放檔案描述元、Socket 或計時器控制代碼。
