---
sidebar_position: 2
id: "zh-tw/titan/decorators/lifecycle"
slug: "/zh-tw/docs/titan/decorators/lifecycle"
title: "生命週期裝飾器"
description: "PostConstruct、PreDestroy，以及何時應優先使用介面。"
locale: "zh-tw"
canonicalId: "titan/decorators/lifecycle"
canonicalSha256: "0e22b7c69adee179"
---

# 生命週期裝飾器 {#lifecycle-decorators}

生命週期相關工作可以透過兩種方式宣告：實作 `OnInit` / `OnStart` / `OnStop` / `OnDestroy` 介面，或是使用 `@PostConstruct` / `@PreDestroy` 裝飾器來裝飾方法。

框架對這兩種方式的處理完全相同。請依據意圖選擇適合的方式。

## `@PostConstruct()` {#postconstruct}

在容器建構實體之後，於依相依性順序執行的 `onInit` 階段運作。等同於實作 `OnInit.onInit()`。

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

同一個類別上的多個 `@PostConstruct` 方法會依照宣告順序執行。

## `@PreDestroy()` {#predestroy}

在關閉期間的 `onDestroy` 階段執行。等同於實作 `OnDestroy.onDestroy()`。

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

同一個類別上的多個 `@PreDestroy` 方法會依照宣告順序執行。（會反轉的是*跨實體／跨模組*的處置順序——相依方會在它們所依賴的相依性之前卸載——而非單一類別內的多個 `@PreDestroy` 方法。）

## 何時應優先使用介面形式 {#when-to-prefer-the-interface-form}

介面形式（`implements OnInit`）建議用於以下情況：

- **單一用途的生命週期工作** — 每個階段只有一個方法，且具有型別系統強制規範的簽章。
- **公開 API** — 類別會在其型別簽章中宣告參與生命週期，讓閱讀者一目了然。
- **工具支援** — IDE 與框架可以偵測該介面，進而提供更好的自動完成／快速修復建議。

```typescript
import { Service, type OnInit, type OnDestroy } from '@omnitron-dev/titan';

@Service('users@1.0.0')
class UsersService implements OnInit, OnDestroy {
  async onInit()    { await this.cache.warm(); }
  async onDestroy() { await this.queue.drain(); }
}
```

## 何時應優先使用裝飾器 {#when-to-prefer-decorators}

裝飾器形式在以下情況相當實用：

- **多個同類型的生命週期方法** — 你希望在 `onInit` 階段執行兩件事，並將它們分開以提升可讀性：

  ```typescript
  @PostConstruct()
  async warmCache() { await this.cache.warm(); }

  @PostConstruct()
  async loadDictionary() { await this.dict.load(); }
  ```

- **Mixin 模式** — 基底類別希望具備生命週期行為，但不想強迫子類別實作介面。

## 與生命週期階段的對應關係 {#mapping-to-lifecycle-phases}

| 裝飾器 | 等效介面 | 階段 |
| ----------------- | -------------------- | ----------- |
| `@PostConstruct` | `OnInit.onInit()` | `onInit` |
| — | `OnStart.onStart()` | `onStart` |
| — | `OnStop.onStop()` | `onStop` |
| `@PreDestroy` | `OnDestroy.onDestroy()` | `onDestroy` |

`onStart` / `onStop` 沒有對應的裝飾器，因為 `onInit`/`onStart` 與 `onStop`/`onDestroy` 之間的區別在語意上十分重要——框架希望你依據階段來選擇，而介面能強制你做出明確的選擇。

對於 `onStart` / `onStop` 的工作，請實作對應的介面。

## 反模式 {#anti-patterns}

- **在同一個類別中混用裝飾器與介面。** 在初始化階段，這兩者**並非**疊加執行：如果類別中存在任何 `@PostConstruct` 方法，容器只會執行這些方法並**跳過** `onInit()`。切勿依賴兩者都會觸發——每個類別請只選用一種風格。
- **將生命週期裝飾器套用至私有方法。** 這樣雖然能運作，但意圖不明確。即使方法本身是私有的，生命週期工作仍屬於類別公開契約的一部分。
- **在一般方法中執行生命週期工作。** 從建構函式或延遲的 `setImmediate` 呼叫 `await this.warmCache()`，會繞過框架的執行順序保證。請使用正確的生命週期掛鉤。
