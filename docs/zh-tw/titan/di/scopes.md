---
sidebar_position: 3
id: "zh-tw/titan/di/scopes"
slug: "/zh-tw/docs/titan/di/scopes"
title: "範疇"
description: "Transient、Singleton、Scoped、Request —— Nexus 如何決定何時重用實例。"
locale: "zh-tw"
canonicalId: "titan/di/scopes"
canonicalSha256: "988d770355a2a23a"
---

# 範疇 {#scopes}

範疇是容器對於「何時建立新實例？」的回答。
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

| 範疇          | 建立新實例的時機 …                                 | 適用對象                                         |
| ------------- | -------------------------------------------------- | ------------------------------------------------ |
| `Singleton`   | 每個容器（整個應用程式僅一個）                     | 無狀態服務、基礎設施（記錄器、資料庫連線池）     |
| `Transient`   | 每次呼叫 `resolve()`                               | 輕量級值物件、建置器                             |
| `Scoped`      | 每個子容器範疇                                     | 個別功能狀態、請求感知工廠                       |
| `Request`     | 每個請求範疇                                       | 每個請求的資料 —— 目前使用者、請求 ID            |

`Singleton` 為預設值。

## Singleton {#singleton}

在容器的整個生命週期中只有一個實例。容器會快取第一次 `resolve()` 的結果，並在後續每次呼叫時回傳該實例。

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,        // default; can omit
});
```

**適用對象**：無狀態服務、持有共用基礎設施的服務（連線池、用戶端、登錄檔），以及建構成本高昂的服務。

**避免用於**：持有每個請求狀態的服務（目前使用者、交易控制代碼）。請改用 `Request`。

## Transient {#transient}

每次容器解析該 Token 時都會建立一個新的實例。

```typescript
container.register(REQUEST_BUILDER, {
  useClass: RequestBuilder,
  scope:    Scope.Transient,
});

const a = container.resolve(REQUEST_BUILDER);
const b = container.resolve(REQUEST_BUILDER);
a === b;  // false
```

**適用對象**：實例化成本低廉的輕量級值物件（建置器、格式化器、短生命週期計算器）。

**避免用於**：會配置資源的服務（檔案控制代碼、Socket、大型快取）。除非明確釋放，否則每個實例都會造成資源洩漏。

## Scoped {#scoped}

每個子容器範疇對應一個實例。用於隔離特定功能或請求處理常式的狀態。

```typescript
container.register(FEATURE_STATE, {
  useClass: FeatureState,
  scope:    Scope.Scoped,
});
```

在日常的 Titan 程式碼中，`Scoped` 與模組層級的封裝有所重疊；通常只要在擁有該範疇的模組中宣告提供者且不將其匯出，就能達成相同的隔離效果。

## Request {#request}

每個請求範疇對應一個實例。容器會為每個請求建立一個子範疇（通常對應每次 Netron 呼叫）；處於 `Request` 範疇的提供者其生命週期與該範疇完全一致。

```typescript
container.register(REQUEST_CONTEXT, {
  useClass: RequestContext,
  scope:    Scope.Request,
});
```

**適用對象**：
- 保存目前使用者（由驗證中介軟體設定，並由商業邏輯讀取）。
- 在單一請求內的多個處理常式之間傳遞追蹤上下文。
- 資料庫模組中每個請求專屬的交易控制代碼。

**避免用於**：共用基礎設施。設定為 `Request` 範疇的資料庫連線池會為每個請求建立新的連線 —— 這正好與連線池的設計初衷背道而馳。

## 混用範疇 ——「由窄入寬」規則 {#mixing-scopes--the-narrower-into-wider-rule}

範疇較寬的提供者**不應該**相依於範疇較窄的提供者（例如，由單例注入一個請求範疇的物件）：

```typescript
@Service({ name: 'users' })                 // Singleton (wider)
class UsersService {
  constructor(private ctx: RequestContext) {}   // Request (narrower) — avoid
}
```

原因：單例的生命週期涵蓋整個應用程式。如果它捕獲了請求範疇的物件，該物件的存活時間將超過其原本的範疇，導致後續請求看到過時的資料。

> **強制執行注意事項：** 雖然 `@omnitron-dev/titan/nexus` 有匯出 `ScopeMismatchError`，但目前當單例相依於請求範疇的提供者時，容器並**不會**在執行時期偵測或拋出此錯誤。請透過程式碼審查與測試來確保此邊界。

解決方法：注入一個能在需要時解析較窄範疇的*工廠*，或使用 `@Lazy`（請參閱[權杖](./tokens.md)）。

## 依範疇劃分的生命週期 {#lifetime-by-scope}

| 範疇          | 建立時機                      | 釋放時機                                            |
| ------------- | ----------------------------- | --------------------------------------------------- |
| `Singleton`   | 首次解析時                    | `container.dispose()`                               |
| `Transient`   | 每次解析時                    | 永不自動釋放（由呼叫端負責）                        |
| `Scoped`      | 在該範疇內首次解析時          | 子範疇釋放時                                        |
| `Request`     | 在該請求內首次解析時          | 請求結束時                                          |

容器不會追蹤 `Transient` 實例。如果這些實例持有資源，呼叫端必須自行釋放它們。

## 反模式 {#anti-patterns}

- **將 `Singleton` 用於每個請求的狀態。** 這是常見的錯誤；通常可以透過將狀態包裝在一個注入 `Request` 範疇上下文的服務中來修正。
- **將 `Transient` 用於持有資源的服務。** 每個實例都會造成資源洩漏。請改用 `Singleton` 或明確的資源池管理。
- **將 `Request` 用於無狀態計算器。** 這是一種浪費 —— 每個請求都建立新實例，卻沒有任何好處。
