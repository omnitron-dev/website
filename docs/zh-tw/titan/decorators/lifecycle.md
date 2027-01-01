---
sidebar_position: 2
id: "zh-tw/titan/decorators/lifecycle"
slug: "/zh-tw/docs/titan/decorators/lifecycle"
title: "生命週期裝飾器"
description: "PostConstruct、PreDestroy，以及何時應優先使用介面。"
locale: "zh-tw"
canonicalId: "titan/decorators/lifecycle"
canonicalSha256: "4af71983f1b328a7"
---

# 生命週期裝飾器 {#lifecycle-decorators}

宣告生命週期作業有兩種方式：實作 `OnInit` / `OnDestroy`（從 `@omnitron-dev/titan` 與 `@omnitron-dev/titan/application` 匯出）以及 `OnStart` / `OnStop`（從 `@omnitron-dev/titan/application` 匯出，而非根進入點）介面，或是使用 `@PostConstruct` / `@PreDestroy` 裝飾方法。

框架對這兩種方式的處理完全相同，請依據設計意圖來選擇。

## `@PostConstruct()` {#postconstruct}

會在容器建構實例之後，於依賴順序的 `onInit` 階段執行。等同於實作 `OnInit.onInit()`。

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

單一類別上的多個 `@PostConstruct` 方法會依照宣告順序執行。

## `@PreDestroy()` {#predestroy}

會在關閉期間於 `onDestroy` 階段執行。等同於實作 `OnDestroy.onDestroy()`。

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

單一類別上的多個 `@PreDestroy` 方法會依照宣告順序執行。（*跨實例／模組*的釋放順序才是反向的——相依者會在其依賴項目之前被拆解——而非單一類別內的多個 `@PreDestroy` 方法。）

## 何時優先使用介面形式 {#when-to-prefer-the-interface-form}

介面形式（`implements OnInit`）建議用於以下情況：

- **單一用途的生命週期作業**——每個階段對應一個方法，並由型別系統強制規範簽章。
- **公開 API**——類別會在其型別簽章中明確宣告參與生命週期，讓閱讀程式碼的人一目了然。
- **工具支援**——IDE 與框架能夠偵測該介面，並提供更佳的自動完成與快速修正功能。

```typescript
import { Module, Service, type OnInit, type OnDestroy } from '@omnitron-dev/titan';
import type { IApplication } from '@omnitron-dev/titan/application';
import type { IModule } from '@omnitron-dev/titan/nexus';

// Providers run OnInit / OnDestroy (or @PostConstruct / @PreDestroy):
@Service('users@1.0.0')
class UsersService implements OnInit, OnDestroy {
  async onInit()    { await this.cache.warm(); }
  async onDestroy() { await this.queue.drain(); }
}

// Modules (and app.onStart / app.onStop) run onStart / onStop:
@Module({ providers: [UsersService] })
class UsersModule implements IModule {
  readonly name = 'UsersModule';
  async onStart(_app: IApplication) { /* open listeners or background loops */ }
  async onStop(_app: IApplication)  { /* stop accepting work */ }
}
```

> **Provider 不會執行 `onStart` / `onStop`：** Nexus DI 只會在 `@Service` 與 `@Injectable` provider 上呼叫 `onInit()` / `initialize()` / `@PostConstruct` 以及 `dispose()` / `onDestroy()` / `@PreDestroy`。請將 `onStart` / `onStop` 放在 `@Module` 類別（`IModule`）上，或透過 `app.onStart()` / `app.onStop()` 進行註冊。

## 何時優先使用裝飾器 {#when-to-prefer-decorators}

裝飾器形式適合以下情況：

- **多個同類型的生命週期方法**——你希望在 `onInit` 階段執行兩件事，並將它們分開以提升可讀性：

  ```typescript
  @PostConstruct()
  async warmCache() { await this.cache.warm(); }

  @PostConstruct()
  async loadDictionary() { await this.dict.load(); }
  ```

- **Mixin 模式**——基底類別希望擁有生命週期行為，同時不強迫子類別實作介面。

## 與生命週期階段的對應關係 {#mapping-to-lifecycle-phases}

| 裝飾器 | 等效介面 | 擁有者 | 階段 |
| ----------------- | -------------------- | ----- | ----- |
| `@PostConstruct` | `OnInit.onInit()` | Provider（`@Injectable` / `@Service`） | `onInit` |
| — | `IModule.onStart(app)` / `app.onStart()` | `@Module` 類別與 `Application` | `onStart` |
| — | `IModule.onStop(app)` / `app.onStop()` | `@Module` 類別與 `Application` | `onStop` |
| `@PreDestroy` | `OnDestroy.onDestroy()` / `dispose()` | Provider（`@Injectable` / `@Service`） | `onDestroy` |

`onStart` / `onStop` 沒有對應的裝飾器，因為這些掛鉤屬於 `@Module` 類別（`IModule`）與 `Application`（`app.onStart` / `app.onStop`），而非個別的 DI provider。請在模組類別上實作 `IModule`，或註冊 `app.onStart()` / `app.onStop()` 掛鉤。

## 反模式 {#anti-patterns}

- **在同一個類別上混用裝飾器與介面。** 就初始化階段而言，這兩者*不會*疊加生效：如果類別上存在任何 `@PostConstruct` 方法，容器就會執行這些方法並**略過** `onInit()`。請勿依賴兩者同時觸發——每個類別請只選用一種風格。
- **在私有方法上使用生命週期裝飾器。** 這雖然能運作，但意圖不夠明確。即使該方法是私有的，生命週期作業依然屬於類別公開契約的一部分。
- **在一般方法中執行生命週期作業。** 在建構函式或延遲的 `setImmediate` 中呼叫 `await this.warmCache()` 會繞過框架的執行順序保證，請使用正確的掛鉤。
