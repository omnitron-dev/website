---
sidebar_position: 2
id: "zh-tw/titan/application/lifecycle"
slug: "/zh-tw/docs/titan/application/lifecycle"
title: "生命週期"
description: "OnInit、OnStart、OnStop、OnDestroy — 各自的觸發時機、執行順序，以及每個階段應負責的工作。"
locale: "zh-tw"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "b5ea167e2bb3a0c1"
---

# 生命週期 {#lifecycle}

容器中的每個提供者都可以選擇性地參與應用程式生命週期。系統提供四個掛鉤介面，並依相依順序觸發，同時具備明確的型別契約。

## 四個掛鉤 {#the-four-hooks}

| 介面 | 方法 | 觸發時機 |
| ------------- | ----------------- | ----------------------------------------------------------------------- |
| `OnInit` | `onInit()` | 容器解析該提供者之後；在 `onStart` 之前 |
| `OnStart` | `onStart()` | 所有 `onInit` 完成之後；當應用程式進入執行狀態時 |
| `OnStop` | `onStop()` | 執行 `app.stop()` 時；依**反向**相依順序 |
| `OnDestroy` | `onDestroy()` | 最終清理階段；在 `onStop` 之後 |

下圖顯示各掛鉤階段與公開 `ApplicationState` 狀態軸（`created → starting → started → stopping → stopped`，以及 `failed`）之間的對應關係。`onInit` 會在 `starting` 轉換期間執行（主要在積極初始化期間——請參閱[啟動引導](./bootstrap.md)）：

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

僅需實作您所需要的介面即可。沒有任何掛鉤的提供者也完全沒問題——它仍會被建構與使用，只是不會執行任何生命週期程式碼。

## 各掛鉤的使用時機 {#when-to-use-which}

- **`onInit`** — 產生供*建構函式的使用端*相依的狀態之工作。例如快取預熱、結構描述驗證、解碼器預先編譯。會在任何相依於您的服務完成*其* `onInit` 之前執行。
- **`onStart`** — 開啟外部資源或啟動背景活動的工作。例如資料庫連線集區、Redis 用戶端、排程工作註冊、檔案監看器。
- **`onStop`** — 關閉 `onStart` 所開啟的資源。排空執行中的工作。取消計時器。
- **`onDestroy`** — 最終清理。排清緩衝區。將最後狀態寫入磁碟。**請勿在此處啟動新的工作。**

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

這四個方法皆可為 `async`。框架會逐一等待其完成。簽章均為 `() => void | Promise<void>`。

## 以裝飾器標記的掛鉤 {#decorator-marked-hooks}

對應於 `OnInit` 與 `OnDestroy` 的裝飾器版本分別為 `@PostConstruct` 與 `@PreDestroy`：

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

`@PostConstruct` 等同於 `OnInit.onInit()`；`@PreDestroy` 等同於 `OnDestroy.onDestroy()`。至於 `OnStart` 與 `OnStop`，請採用介面形式實作——它們沒有對應的裝飾器，這是刻意設計的（啟動／停止邊界在語意上具有明確區隔，而介面形式能強制開發者明確做出選擇）。

## 相依順序保證 {#dependency-order-guarantees}

假設相依關係如下：

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

其生命週期執行順序為：

| 階段 | 順序 |
| --------- | -------------------------------------------------------------- |
| `onInit` | 先執行 `A`，接著平行執行 `B` 與 `D`，最後執行 `C` |
| `onStart` | 與 `onInit` 相同 |
| `onStop` | 先執行 `C`，接著平行執行 `B` 與 `D`，最後執行 `A` |
| `onDestroy` | 反向順序；分階段協調——請參閱[關閉流程](./shutdown.md) |

**保證。** 在您建構函式所相依的每一個提供者都完成 `onInit` 之前，您的 `onInit` 不會被呼叫。而在您建構函式所相依的任何提供者呼叫其 `onStop` 之前，您的 `onStop` 會先被呼叫。

## 失敗語意 {#failure-semantics}

- **`onInit` 或 `onStart` 失敗** — 啟動會立即中止。已經完成 `onStart` 的模組會依反向順序透過其 `onStop` 進行回滾，容器會被釋放，應用程式轉換為 `Failed` 狀態，且 `start()` 會以原始錯誤拒絕（模組失敗會連同模組名稱與失敗階段一併包裝）。
- **`onStop` 失敗** — 關閉流程會繼續執行。系統會記錄失敗的提供者名稱與錯誤資訊，並繼續執行下一個提供者的 `onStop`。單一失敗的 `onStop` 不應導致其他提供者持有的資源無法釋放。
- **`onDestroy` 失敗** — 與 `onStop` 相同。無論如何，分階段關閉都設有硬性逾時限制；請參閱[關閉流程](./shutdown.md)。

## 應用程式層級生命週期掛鉤 {#application-level-lifecycle-hooks}

`IApplication` 介面也公開了簡單的註冊方法，可用於臨時性的掛鉤（不綁定至特定提供者）：

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

這些方法非常適合用於不屬於任何單一模組的應用程式層級設定（例如綁定第三方 SDK）。

## 反模式 {#anti-patterns}

- **在生命週期掛鉤中使用休眠迴圈。** 如果您發現自己在撰寫 `while (!this.ready) await sleep(100)`，代表您反轉了相依方向。請讓產生就緒狀態的元件成為此提供者的相依項目；框架會自動為您安排順序。
- **在 `onInit` 中讀取跨提供者狀態。** 在 `onInit` 期間讀取另一個提供者的狀態屬於未定義行為——該提供者可能尚未完成自己的 `onInit`。若確實需要存取跨提供者狀態，請改用 `onStart`。
- **對可重試的狀況拋出錯誤。** 拋出錯誤會導致啟動中止。如果資料庫在開機時短暫無法連線，您應該在 `onStart` 中搭配退避策略進行重試（請使用 `utils/backoff` 中的 `computeBackoff` 輔助函式），而非讓處理程序崩潰。
- **忘記實作 `onStop`。** 在 `onStart` 中開啟的任何資源都必須在 `onStop` 中關閉。框架無法代您釋放檔案描述元、Socket 或計時器控制代碼。
