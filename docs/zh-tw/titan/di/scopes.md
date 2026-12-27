---
sidebar_position: 3
id: "zh-tw/titan/di/scopes"
slug: "/zh-tw/docs/titan/di/scopes"
title: "範疇"
description: "Transient、Singleton、Scoped、Request —— Nexus 如何決定何時重複使用實例。"
locale: "zh-tw"
canonicalId: "titan/di/scopes"
canonicalSha256: "262ad769fe9bf46b"
---

# 範疇 {#scopes}

範疇（scope）是容器用來決定「何時該建立新實例」的機制。
Nexus 提供四種範疇：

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

| 範疇 | 建立新實例的時機 | 適用場景 |
| --- | --- | --- |
| `Singleton` | 每個容器（整個應用程式共用一個） | 無狀態服務、基礎設施（日誌記錄器、資料庫連線池） |
| `Transient` | 每次呼叫 `resolve()` | 輕量值物件（value object）、建構器（builder） |
| `Scoped` | 每個子容器範疇 | 單一功能模組狀態、感知請求的工廠（factory） |
| `Request` | 每個請求範疇 | 單次請求資料 —— 目前使用者、請求 ID |

`Singleton` 為預設範疇。

## Singleton 範疇 {#singleton}

在容器的整個生命週期中僅建立一個實例。容器會快取首次呼叫 `resolve()` 的結果，並在後續每次呼叫時直接回傳該實例。

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,        // default; can omit
});
```

**適用場景**：無狀態服務、持有共用基礎設施（連線池、用戶端、註冊表）的服務，以及建構成本高昂的服務。

**避免用於**：持有單次請求狀態（目前使用者、交易控制代碼）的服務。請改用 `Request`。

## Transient 範疇 {#transient}

每次容器解析該 token 時，都會建立一個全新的實例。

```typescript
container.register(REQUEST_BUILDER, {
  useClass: RequestBuilder,
  scope:    Scope.Transient,
});

const a = container.resolve(REQUEST_BUILDER);
const b = container.resolve(REQUEST_BUILDER);
a === b;  // false
```

**適用場景**：實例化成本低廉的輕量值物件（建構器、格式化器、短生命週期計算器）。

**避免用於**：會配置資源的服務（檔案控制代碼、socket、大型快取）。除非明確釋放，否則每個實例都會造成資源洩漏。

## Scoped 範疇 {#scoped}

每個子容器範疇對應一個實例。用於隔離特定功能模組或請求處理常式的狀態。

```typescript
container.register(FEATURE_STATE, {
  useClass: FeatureState,
  scope:    Scope.Scoped,
});
```

在日常的 Titan 程式碼中，`Scoped` 的用途與模組層級的封裝有所重疊；通常只要在擁有該範疇的模組中宣告提供者（provider）且不將其匯出，就能達到相同的隔離效果。

## Request 範疇 {#request}

每個請求範疇對應一個實例。容器會為每次請求建立一個子範疇（通常對應一次 Netron 呼叫）；處於 `Request` 範疇中的提供者，其生命週期與該請求範疇完全一致。

```typescript
container.register(REQUEST_CONTEXT, {
  useClass: RequestContext,
  scope:    Scope.Request,
});
```

**適用場景**：
- 保存目前使用者資訊（由驗證中介軟體設定，並由商業邏輯讀取）。
- 在單次請求內跨處理常式傳遞追蹤（trace）上下文。
- 資料庫模組中用於單次請求的交易控制代碼。

**避免用於**：共用的基礎設施。將資料庫連線池設為 `Request` 範疇會導致每次請求都建立新連線——這正是連線池原本要避免的情況。

## 混用範疇 —— 「窄範疇注入寬範疇」規則 {#mixing-scopes--the-narrower-into-wider-rule}

較寬範疇的提供者**絕不可**依賴較窄範疇的提供者。這會觸發 `ScopeMismatchError`：

```typescript
@Service({ name: 'users' })                 // Singleton (wider)
class UsersService {
  constructor(private ctx: RequestContext) {}   // Request (narrower) — invalid
}
```

原因在於：單例（singleton）會在整個應用程式的存活期間內持續存在。如果它捕獲了請求範疇的物件，該物件的存活時間就會超過其應有的範疇，導致後續請求讀到過時的資料。

修正方式：注入一個能依需求解析較窄範疇的*工廠（factory）*，或使用 `Lazy`（請參閱 [Tokens（權杖）](./tokens.md)）。

## 各範疇的生命週期 {#lifetime-by-scope}

| 範疇 | 建立時機 | 釋放時機 |
| --- | --- | --- |
| `Singleton` | 首次解析時 | 呼叫 `container.dispose()` 時 |
| `Transient` | 每次解析時 | 不會自動釋放（由呼叫端負責） |
| `Scoped` | 在該範疇首次解析時 | 釋放子範疇時 |
| `Request` | 在該請求首次解析時 | 請求結束時 |

容器不會追蹤 `Transient` 實例。如果它們持有資源，必須由呼叫端自行釋放。

## 反模式 {#anti-patterns}

- **將 `Singleton` 用於單次請求狀態。** 這是常見錯誤；通常的修正方式是將狀態封裝在一個注入了 `Request` 範疇上下文的服務中。
- **將 `Transient` 用於持有資源的服務。** 每個實例都會造成資源洩漏。請改用 `Singleton` 或明確的資源池（pooling）機制。
- **將 `Request` 用於無狀態計算器。** 這會造成資源浪費——每次請求都建立新實例卻沒有任何好處。
