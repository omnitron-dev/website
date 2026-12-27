---
sidebar_position: 8
id: "zh-tw/titan/recipes/oauth-callback"
slug: "/zh-tw/docs/titan/recipes/oauth-callback"
title: "OAuth 回呼"
description: "圍繞 Titan 驗證基礎元件、由應用程式自行管理的 OAuth 狀態與工作階段邊界。"
locale: "zh-tw"
canonicalId: "titan/recipes/oauth-callback"
canonicalSha256: "c2f59dd45203e8f3"
---

# OAuth 回呼 {#oauth-callback}

Titan 提供 JWT 驗證、已簽章的資源權杖、速率限制以及儲存建置區塊，但並未實作完整的 OAuth 用戶端或一次性使用的 OAuth 狀態儲存庫。本頁說明圍繞這些基礎元件所需的應用程式邊界；僅匯入模組並無法建立可正常運作且具備防重放保護的登入流程。

## 整體結構 {#shape}

- 產生隨機的 state 與 PKCE verifier；在授權請求中僅傳送 challenge。
- 將 state 綁定至發起請求的瀏覽器／工作階段，並在檢查過期時間的同時以原子方式消耗它。
- 向已設定的提供者交換授權碼；使用該提供者的金鑰與宣告來驗證身分識別權杖。
- 透過應用程式的工作階段授權機制與選定的 Cookie 政策建立本地工作階段。

`titan-cache` 沒有原子的比較並消耗（compare-and-consume）API。分開呼叫 `get` 與 `delete` 可能會產生競爭條件，且無法將請求綁定至特定瀏覽器。已簽章的資源權杖雖具備過期時間與唯一 ID，但沒有內建的一次性使用消耗儲存庫。

## 架構 {#architecture}

```mermaid
sequenceDiagram
  participant Browser
  participant App
  participant State as Application state store
  participant IDP as Identity provider
  Browser->>App: start login
  App->>State: save state + browser binding + verifier + expiry
  App-->>Browser: provider redirect with state and challenge
  Browser->>IDP: authenticate
  IDP-->>Browser: authorization callback
  Browser->>App: code, state and browser session
  App->>State: atomically validate binding/expiry and consume
  State-->>App: verifier or rejected state
  App->>IDP: exchange code with verifier
  IDP-->>App: provider tokens
  App->>App: verify identity and create local session
  App-->>Browser: session cookie and redirect
```

## 設定 {#setup}

請針對提供者實際使用的演算法、JWKS URL、核發者（issuer）與受眾（audience）來設定 JWT 驗證器。對稱式的本地工作階段密鑰並非外部提供者的驗證金鑰。請勿將單一驗證器設定重複用於不相關的核發者或受眾。

應用程式也必須自行提供具備原子消耗機制的權威狀態儲存庫、HTTP 路由／Cookie、提供者設定、權杖交換以及本地工作階段建立功能。當回呼請求可能會導向至其他複本時，請將狀態持久化儲存在共用儲存空間中。LRU 快取可能會逐出狀態，且無法保證跨複本的消耗一致性。

請將速率限制套用至實際的 HTTP／RPC 處理常式。僅註冊 `TitanRateLimitModule` 並不會保護未套用檢測機制的端點。

## 實作 {#implementation}

PKCE 的產生屬於使用 Node 加密基礎元件的應用程式程式碼：

```typescript
import { createHash, randomBytes } from 'node:crypto';

export function createAuthorizationAttempt() {
  const state = randomBytes(32).toString('base64url');
  const verifier = randomBytes(32).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  return { state, verifier, challenge };
}
```

以下為**由應用程式自行定義的合約**，並非由 Titan 匯出：

```typescript
interface OAuthStateStore {
  save(attempt: {
    state: string;
    browserBinding: string;
    verifier: string;
    expiresAt: number;
  }): Promise<void>;
  // One storage operation: verify browser binding and expiry, then consume.
  // Exactly one competing caller may receive a verifier.
  consume(state: string, browserBinding: string): Promise<string | null>;
}
```

請在選定的資料庫或 Redis 指令碼中實作並測試該原子操作。回呼必須在進行權杖交換前，先拒絕遺失或無效的結果。無論是先執行 `get` 再執行 `delete`，或是使用 `createSignedToken`，都無法實作此合約。

完成權杖交換後，請先驗證提供者的身分識別權杖與應用程式專屬的宣告，再核發本地工作階段。`JWTService.createSignedToken` 用於簽署資源酬載（`resourceId`、`resourcePath`、`operation` 以及選用的 `transform`）；它並非通用的登入／工作階段核發 API。如果應用程式選擇使用引導連結（bootstrap link），就必須額外儲存並以原子方式消耗其一次性授權（one-time grant）。單靠較短的過期時間並無法防止重複使用。

## 跨模組整合注意事項 {#cross-module-wiring-notes}

| 關注項目 | 職責邊界 |
| --- | --- |
| State 與 PKCE | 由應用程式產生、綁定瀏覽器、共用過期時間並以原子方式消耗 |
| 提供者 JWT | 搭配提供者專屬的金鑰／核發者／受眾使用 `JWTService.verify`；完整的 OAuth 用戶端行為仍由應用程式程式碼實作 |
| 狀態快取 | 快取 TTL 與 `get`／`delete` 無法確保一次性使用 |
| 已簽章的資源權杖 | 僅提供簽章與過期機制，而非建立工作階段或防止重放攻擊 |
| 速率限制 | 套用至實際的啟動（start）與回呼（callback）處理常式 |
| 工作階段 | 由應用程式授權機制驗證身分，並建立／撤銷其工作階段 |
| 重新整理權杖 | 保存在應用程式受保護的伺服器端儲存庫中 |

## 正式環境檢查清單 {#production-checklist}

- 測試並行回呼：確保只有一個請求能消耗同一個綁定瀏覽器的 state。
- 拒絕已過期的 state，以及來自不同發起瀏覽器／工作階段的回呼請求。
- 在建立本地工作階段前，驗證所選提供者的身分識別權杖。
- 將重新導向 URI 與提供者端點保存在受信任的應用程式設定中。
- 驗證跨複本與重新啟動情境下的回呼路由與狀態儲存行為。
- 若使用引導授權（bootstrap grant），請將原子消耗與重放拒絕的測試與簽章驗證分開進行。

## 延伸閱讀 {#see-also}

- [`titan-auth`](../modules/auth.mdx) — JWT 與已簽章 URL
- [`titan-cache`](../modules/cache.mdx) — 狀態儲存
- [`titan-ratelimit`](../modules/ratelimit.mdx) — 保護兩個端點
- [API 服務堆疊](./api-service.md) — 使用者通過驗證後執行的流程
