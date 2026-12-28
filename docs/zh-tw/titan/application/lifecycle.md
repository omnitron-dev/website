---
sidebar_position: 2
id: "zh-tw/titan/application/lifecycle"
slug: "/zh-tw/docs/titan/application/lifecycle"
title: "生命週期"
description: "OnInit、OnStart、OnStop、OnDestroy —— 各自的觸發時機、執行順序，以及應包含的實作內容。"
locale: "zh-tw"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "c0e808edbfef529f"
---

# 生命週期 {#lifecycle}

容器中的每個提供者（provider）都可以選擇參與應用程式的生命週期。系統提供四個具備型別化契約的掛鉤（hook）介面，並依相依性順序觸發。

## 四個生命週期掛鉤 {#the-four-hooks}

| 介面 | 方法 | 觸發時機 |
| ------------- | ----------------- | ----------------------------------------------------------------------- |
| `OnInit` | `onInit()` | 容器解析提供者之後；`onStart` 之前 |
| `OnStart` | `onStart()` | 所有 `onInit` 完成之後；當應用程式進入執行中狀態時 |
| `OnStop` | `onStop()` | 執行 `app.stop()` 時；依**反向**相依順序執行 |
| `OnDestroy` | `onDestroy()` | 最終清理階段；`onStop` 之後 |

下圖顯示了各個掛鉤階段與公開 `ApplicationState` 軸線（`created → starting → started → stopping → stopped`，外加 `failed`）的對應關係。`onInit` 會在 `starting` 轉換期間執行（主要在急切初始化期間 —— 參閱[引導啟動](./bootstrap.md)）：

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

只需實作你需要的掛鉤即可。沒有實作任何掛鉤的提供者也沒有問題 —— 它會照常建構並使用，只是不會執行任何生命週期程式碼。

## 各掛鉤的使用時機 {#when-to-use-which}

- **`onInit`** —— 產生*建構子消費端*所相依狀態的工作，例如快取預熱、結構描述（schema）驗證、解碼器預先編譯。會在任何相依於你的服務完成*其自身*的 `onInit` 之前執行。
- **`onStart`** —— 開啟外部資源或啟動背景活動的工作，例如資料庫連線池、Redis 客戶端、排程工作註冊、檔案監聽器（file watcher）。
- **`onStop`** —— 關閉在 `onStart` 中開啟的資源。排空進行中的工作，並取消計時器。
- **`onDestroy`** —— 最終清理。刷新緩衝區，將最終狀態寫入磁碟。**請勿在此啟動新的工作。**

## 掛鉤簽章 {#hook-signatures}

```typescript
import { Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import type { OnInit, OnStart, OnStop, OnDestroy } from '@omnitron-dev/titan/application';

@Service({ name: 'Users', version: '1.0.0' })
export class UsersService
  implements OnInit, OnStart, OnStop, OnDestroy
{
  async onInit(): Promise<void> {
    await this.cache.warm();
  }

  async onStart(): Promise<void> {
    await this.db.connect();
  }

  async onStop(): Promise<void> {
    await this.db.disconnect();
  }

  async onDestroy(): Promise<void> {
    await this.metricsBuffer.flush();
  }
}
```

這四個方法皆可為 `async`，框架會依序 `await` 每一個方法。其簽章均為 `() => void | Promise<void>`。

## 以裝飾器標記的掛鉤 {#decorator-marked-hooks}

`OnInit` 與 `OnDestroy` 對應的裝飾器分別為 `@PostConstruct` 與 `@PreDestroy`：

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

`@PostConstruct` 等同於 `OnInit.onInit()`；`@PreDestroy` 等同於 `OnDestroy.onDestroy()`。至於 `OnStart` 與 `OnStop`，請務必使用介面形式實作 —— 這兩者故意不提供對應的裝飾器（因為啟動／停止的邊界在語意上截然不同，透過介面能強制開發者明確做出選擇）。

## 相依性順序保證 {#dependency-order-guarantees}

假設有下列相依關係：

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

生命週期執行順序如下：

| 階段 | 順序 |
| --------- | -------------------------------------------------------------- |
| `onInit` | 先執行 `A`，接著平行執行 `B` 與 `D`，最後執行 `C` |
| `onStart` | 與 `onInit` 相同 |
| `onStop` | 先執行 `C`，接著平行執行 `B` 與 `D`，最後執行 `A` |
| `onDestroy` | 反向順序；採分階段協調 —— 參閱[關閉流程](./shutdown.md) |

**保證機制。** 在你建構子所相依的每一個提供者完成 `onInit` 之前，系統不會呼叫你的 `onInit`。而在你建構子所相依的任何提供者被呼叫 `onStop` 之前，系統會先呼叫你的 `onStop`。

## 失敗語意 {#failure-semantics}

- **`onInit` 或 `onStart` 發生失敗** —— 啟動流程將立即中止。已經完成 `onStart` 的模組會依反向順序透過各自的 `onStop` 進行回滾，隨後處置（dispose）容器，應用程式轉換為 `Failed` 狀態，且 `start()` 會以原始錯誤拒絕（模組失敗會被包裝，並附帶模組名稱與失敗的階段）。
- **`onStop` 發生失敗** —— 關閉流程會繼續執行。該失敗會連同失敗提供者的名稱一同記錄，接著執行下一個提供者的 `onStop`。單一 `onStop` 失敗不應導致其他提供者持有的資源遭到遺留而無法釋放。
- **`onDestroy` 發生失敗** —— 行為與 `onStop` 相同。無論如何，分階段關閉皆設有硬性逾時限制；詳見[關閉流程](./shutdown.md)。

## 應用程式層級的生命週期掛鉤 {#application-level-lifecycle-hooks}

`IApplication` 介面也公開了簡單的註冊方法，用於非綁定於特定提供者的臨時（ad-hoc）掛鉤：

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

這在處理不屬於任何單一模組的應用程式層級設定時非常實用（例如繫結第三方 SDK）。

## 反模式 {#anti-patterns}

- **在生命週期掛鉤中使用休眠迴圈。** 如果你發現自己寫出了 `while (!this.ready) await sleep(100)`，代表你把相依關係弄反了。請將產生就緒狀態的對象設為此提供者的相依項目，框架就會自動為你排列執行順序。
- **在 `onInit` 中存取跨提供者狀態。** 在 `onInit` 期間讀取另一個提供者的狀態屬於未定義行為 —— 該提供者可能尚未完成自身的 `onInit`。如果確實需要存取跨提供者狀態，請改在 `onStart` 中進行。
- **針對可重試的條件拋出例外。** 拋出錯誤會導致啟動中止。如果資料庫在開機時短暫無法使用，你應該讓 `onStart` 搭配退避（backoff）策略進行重試（可使用 `@omnitron-dev/titan/utils` 中的 `computeBackoff` 輔助函式），而不是讓整個程序崩潰。
- **獨立運作時的關閉協調。** 當在 `Application` 之外執行工作程序時，請直接使用 `@omnitron-dev/titan/lifecycle` 中的 `LifecycleController` —— 參閱[優雅關閉](./shutdown.md#standalone-lifecycle-controller)。
- **忘記實作 `onStop`。** 任何在 `onStart` 中開啟的資源都必須在 `onStop` 中關閉。框架無法代為釋放檔案描述元、socket 或計時器控制代碼。
