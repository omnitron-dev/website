---
sidebar_position: 2
id: "zh-tw/titan/decorators/lifecycle"
slug: "/zh-tw/docs/titan/decorators/lifecycle"
title: "生命週期裝飾器"
description: "PostConstruct、PreDestroy —— 以及何時優先選擇介面。"
locale: "zh-tw"
canonicalId: "titan/decorators/lifecycle"
canonicalSha256: "2d3d86a0072e66b8"
---

# 生命週期裝飾器 {#lifecycle-decorators}

生命週期工作可以透過兩種方式宣告：實作 `OnInit` / `OnDestroy`（從 `@omnitron-dev/titan` 與 `@omnitron-dev/titan/application` 匯出）及 `OnStart` / `OnStop`（從 `@omnitron-dev/titan/application` 匯出，而非根進入點）介面，或是以 `@PostConstruct` / `@PreDestroy` 裝飾方法。

框架對兩者的處理方式完全相同。請依據意圖選擇。

## `@PostConstruct()` {#postconstruct}

在容器建構執行個體之後，於依相依性排序的 `onInit` 階段執行。相當於實作 `OnInit.onInit()`。

```typescript
import { Service, PostConstruct } from '@omnitron-dev/titan';

@Service('users@1.0.0')
class UsersService {
  @PostConstruct()
  async warm() {
    await this.cache.warm();
  }
}
```

同一個類別中的多個 `@PostConstruct` 方法會依照宣告順序執行。

## `@PreDestroy()` {#predestroy}

在關閉期間的 `onDestroy` 階段執行。相當於實作 `OnDestroy.onDestroy()`。

```typescript
import { Service, PreDestroy } from '@omnitron-dev/titan';

@Service('users@1.0.0')
class UsersService {
  @PreDestroy()
  async drain() {
    await this.queue.drain();
  }
}
```

同一個類別中的多個 `@PreDestroy` 方法會依照宣告順序執行。（反轉的是*跨執行個體／模組之間*的處置順序——相依方會在其相依項目之前被卸除——而非單一類別內的多個 `@PreDestroy` 方法。）

## 何時優先使用介面形式 {#when-to-prefer-the-interface-form}

介面形式（`implements OnInit`）建議用於以下情境：

- **單一用途的生命週期工作** —— 每個階段一個方法，並由型別系統強制規範簽章。
- **公開 API** —— 類別在其型別簽章中宣告參與生命週期，對閱讀程式碼的人更加明確。
- **工具支援** —— IDE 與框架能夠偵測介面，進而提供更好的自動補全與快速修復功能。

```typescript
import { Service, type OnInit, type OnDestroy } from '@omnitron-dev/titan';
import type { OnStart, OnStop } from '@omnitron-dev/titan/application';

@Service('users@1.0.0')
class UsersService implements OnInit, OnStart, OnStop, OnDestroy {
  async onInit()    { await this.cache.warm(); }
  async onStart()   { /* open listeners or background loops */ }
  async onStop()    { /* stop accepting work */ }
  async onDestroy() { await this.queue.drain(); }
}
```

## 何時優先使用裝飾器 {#when-to-prefer-decorators}

裝飾器形式適用於以下情境：

- **同一種類的多個生命週期方法** —— 當你希望在 `onInit` 時執行兩件事，並為了可讀性將它們分開：

  ```typescript
  @PostConstruct()
  async warmCache() { await this.cache.warm(); }

  @PostConstruct()
  async loadDictionary() { await this.dict.load(); }
  ```

- **Mixin 模式** —— 基底類別需要具備生命週期行為，但不想強迫子類別實作介面。

## 生命週期階段對應 {#mapping-to-lifecycle-phases}

| 裝飾器            | 對應介面                | 階段        |
| ----------------- | ----------------------- | ----------- |
| `@PostConstruct`  | `OnInit.onInit()`       | `onInit`    |
| —                 | `OnStart.onStart()`     | `onStart`   |
| —                 | `OnStop.onStop()`       | `onStop`    |
| `@PreDestroy`     | `OnDestroy.onDestroy()` | `onDestroy` |

`onStart` / `onStop` 沒有對應的裝飾器，因為 `onInit`/`onStart` 與 `onStop`/`onDestroy` 之間的區別在語意上相當重要——框架希望你依照階段做出選擇，而介面形式能強制落實這項選擇。

若要執行 `onStart` / `onStop` 工作，請實作對應的介面。

## 反模式 {#anti-patterns}

- **在同一個類別上混用裝飾器與介面。** 在初始化階段，兩者並*不會*疊加：如果類別有任何 `@PostConstruct` 方法，容器只會執行這些方法並**略過** `onInit()`。請勿指望兩者都會觸發——每個類別只選用一種風格。
- **在私有方法上使用生命週期裝飾器。** 這樣雖然能運作，但意圖不明確。即使方法本身是私有的，生命週期工作依然屬於類別公開契約的一部分。
- **在一般方法中執行生命週期工作。** 從建構函式或延遲的 `setImmediate` 中呼叫 `await this.warmCache()` 會繞過框架的執行順序保證。請使用正確的掛鉤。
