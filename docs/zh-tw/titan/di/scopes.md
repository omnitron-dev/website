---
sidebar_position: 3
id: "zh-tw/titan/di/scopes"
slug: "/zh-tw/docs/titan/di/scopes"
title: "作用域"
description: "Transient、Singleton、Scoped、Request —— Nexus 如何決定何時重複使用實例。"
locale: "zh-tw"
canonicalId: "titan/di/scopes"
canonicalSha256: "605aed8b6f093a03"
---

# 作用域 {#scopes}

作用域是容器用來回答「何時應該建立新實例？」的機制。
Nexus 共有四種作用域：

```typescript
import { Scope } from '@omnitron-dev/titan/nexus';

Scope.Transient   // 'transient'
Scope.Singleton   // 'singleton'  (default)
Scope.Scoped      // 'scoped'
Scope.Request     // 'request'
```

```mermaid
flowchart LR
  Resolve[container.resolve]
  Resolve --> CheckScope{Scope?}
  CheckScope -->|Singleton| GlobalCache[(Global instance cache)]
  CheckScope -->|Transient| New[Construct fresh]
  CheckScope -->|Scoped| ChildCache[(Child-container cache)]
  CheckScope -->|Request| ReqCache[(Per-request cache)]
  GlobalCache --> Return
  New --> Return
  ChildCache --> Return
  ReqCache --> Return
```

| 作用域 | 建立新實例的時機 | 適用場景 |
| ------------- | -------------------------------------------------- | ------------------------------------------------ |
| `Singleton` | 每個容器（整個應用程式共一個） | 無狀態服務、基礎設施（logger、資料庫連線池） |
| `Transient` | 每次呼叫 `resolve()` | 輕量級值物件（value objects）、建構器（builders） |
| `Scoped` | 每個子容器作用域 | 個別功能狀態、感知請求的工廠（factories） |
| `Request` | 每個請求作用域 | 每次請求的資料 —— 目前使用者、請求 ID |

預設作用域為 `Singleton`。作用域優先順序為：明確指定的 provider `scope` > 類別裝飾器中繼資料（metadata） > 註冊選項（`useValue` 永遠會回傳其提供的值）。並行非同步解析會依據 `(scopeId, registration)` 區隔進行中的 Promise，因此不同的作用域絕對不會共用等待中的 Promise。

## Singleton 作用域 {#singleton}

在容器的生命週期內只會建立一個實例。容器會快取第一次 `resolve()` 的結果，並在後續每次呼叫時回傳該實例。

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,        // default; can omit
});
```

**適用於**：無狀態服務、持有共用基礎設施（連線池、用戶端、登錄表）的服務，以及建構成本高昂的服務。

**避免用於**：持有每次請求狀態（目前使用者、交易控制代碼）的服務。請改用 `Request`。

## Transient 作用域 {#transient}

每次容器解析該權杖（token）時，都會建立一個新的實例。

```typescript
container.register(REQUEST_BUILDER, {
  useClass: RequestBuilder,
  scope:    Scope.Transient,
});

const a = container.resolve(REQUEST_BUILDER);
const b = container.resolve(REQUEST_BUILDER);
a === b;  // false
```

**適用於**：實例化成本低廉的輕量級值物件（建構器、格式化器、短生命週期計算器）。

**避免用於**：會配置資源（檔案控制代碼、socket、大型快取）的服務。除非明確釋放，否則每個實例都會造成資源洩漏。

## Scoped 作用域 {#scoped}

每個子容器作用域只會建立一個實例。用於隔離特定功能或請求處理常式的狀態。

```typescript
container.register(FEATURE_STATE, {
  useClass: FeatureState,
  scope:    Scope.Scoped,
});
```

在日常的 Titan 程式碼中，`Scoped` 與模組層級的封裝有所重疊；通常你只要將該 provider 宣告在擁有該作用域的模組中且不將其匯出，就能達成相同的隔離效果。

## Request 作用域 {#request}

每個請求作用域只會建立一個實例。容器會為每次請求建立一個子作用域（通常對應每次 Netron 呼叫）；位於 `Request` 作用域的 provider 生命週期與該作用域完全一致。

```typescript
container.register(REQUEST_CONTEXT, {
  useClass: RequestContext,
  scope:    Scope.Request,
});
```

**適用於**：
- 保存目前使用者（由驗證中介軟體設定，並由商業邏輯讀取）。
- 在單次請求內跨處理常式傳遞追蹤脈絡（trace context）。
- 資料庫模組中每次請求獨立的交易控制代碼（transaction handles）。

**避免用於**：共用基礎設施。設定為 `Request` 作用域的資料庫連線池會為每次請求建立新的連線 —— 這正好與連線池的設計目的背道而馳。

## 混用作用域——「由窄入寬」原則 {#mixing-scopes--the-narrower-into-wider-rule}

較寬作用域的 provider **不應該**相依於較窄作用域的 provider（例如在單例中注入請求作用域的物件）：

```typescript
@Service({ name: 'users' })                 // Singleton (wider)
class UsersService {
  constructor(private ctx: RequestContext) {}   // Request (narrower) — avoid
}
```

原因在於：單例會在整個應用程式期間持續存活。如果它擷取了請求作用域的物件，該物件的存活時間就會超出原本的作用域，導致後續的請求讀取到過時的資料。

> **強制執行說明：** 雖然 `@omnitron-dev/titan/nexus` 有匯出 `ScopeMismatchError`，但容器目前在執行時期**不會**偵測或在單例相依於請求作用域 provider 時拋出此錯誤。請透過程式碼審查與測試來確保此邊界。

解決方式：改為注入一個能在需要時才解析較窄作用域的*工廠（factory）*，或使用 `@Lazy`（請參閱[權杖](./tokens.md)）。

## 各作用域的生命週期 {#lifetime-by-scope}

| 作用域 | 建立時機 | 釋放時機 |
| ------------- | ----------------------------- | --------------------------------------------------- |
| `Singleton` | 首次解析時 | 呼叫 `container.dispose()` 時 |
| `Transient` | 每次解析時 | 永不自動釋放（由呼叫端負責） |
| `Scoped` | 在該作用域內首次解析時 | 子作用域釋放時 |
| `Request` | 在該請求內首次解析時 | 請求結束時 |

`Transient` 實例不會由容器追蹤。如果它們持有資源，必須由呼叫端自行釋放。

## 反模式 {#anti-patterns}

- **將 `Singleton` 用於每次請求的狀態。** 這是常見的錯誤；通常可透過將狀態包裝在一個注入了 `Request` 作用域脈絡的服務中來修正。
- **將 `Transient` 用於持有資源的服務。** 每個實例都會造成資源洩漏。請改用 `Singleton` 或明確的資源池機制。
- **將 `Request` 用於無狀態計算器。** 這會造成浪費 —— 每次請求都會建立新實例，卻沒有任何好處。
