---
sidebar_position: 8
id: "zh-tw/auth/token-issuance"
slug: "/zh-tw/docs/auth/token-issuance"
title: "權杖簽發與傳輸機制"
description: "選擇已簽署權杖如何送達 Netron 用戶端，以及伺服器如何在後續請求中驗證該權杖。"
locale: "zh-tw"
canonicalId: "auth/token-issuance"
canonicalSha256: "1402fbfac8db168c"
---

# 權杖簽發與傳輸機制 {#token-issuance-transports}

登入成功後權杖的去向屬於**傳輸（transport）**決策，而非服務邏輯決策。無論權杖是透過回應主體傳送給用戶端自行儲存，還是透過用戶端永遠看不到的 `HttpOnly` Cookie 傳遞，同一支 `signin` 處理函式都能正常運作。

服務程式碼只負責決定要簽發*什麼內容*；具體*如何*送達用戶端，則由已設定的 `ITokenTransport` 決定。

```typescript
import { issueTokens, clearTokens, readRequestCookie } from '@omnitron-dev/titan/netron/auth';
```

## 簽發 {#issuing}

```typescript
@Public()
async signin(dto: SigninDto) {
  const { user, accessToken, refreshToken } = await this.svc.signin(dto);
  issueTokens({ access: accessToken, refresh: refreshToken });
  return { user, accessToken, refreshToken };
}
```

即使是在 Cookie 模式下，也請如上所示在回應主體中回傳權杖。**Cookie 模式會在序列化之前將權杖從回應主體中剝除**；Bearer 模式則會保留回應主體不變。關鍵在於只需要撰寫一次處理函式，就能同時支援兩種模式——若處理函式省略了回應主體中的權杖，就無法切換為 Bearer 模式；而若省略了 `issueTokens`，就無法切換為 Cookie 模式。

`issueTokens` 具有冪等性：單一請求中最後一次呼叫的結果會生效。

## 清除 {#clearing}

```typescript
@Public()
async signout() {
  await this.svc.revokeSession(...);
  clearTokens();
}
```

Cookie 模式會為每個已註冊的 Cookie 發出 `Max-Age=0`。Bearer 模式則為無操作（no-op）——由用戶端自行清除儲存空間。

## 讀回 Cookie {#reading-a-cookie-back}

`readRequestCookie(name)` 會從**目前請求的 `Cookie` 標頭**讀取資料，若該標頭或該 Cookie 不存在，則回傳 `null`。這是服務程式碼讀取用戶端未放入請求主體中之值的唯一受支援方式：

```typescript
const refresh = request.refreshToken ?? readRequestCookie('omni_refresh');
```

這樣的後備順序是刻意設計的。明確傳入的請求主體值會優先採用，讓同一個處理函式也能服務 Bearer 用戶端；而當 Cookie 模式用戶端的主體未攜帶任何資料時，則由 Cookie 提供該值。

## 如何取得執行內容 {#how-the-context-is-found}

這兩個輔助函式都會透過 `AsyncLocalStorage` 取得目前請求的中繼資料，因此 `@Public` 方法**不**需要接收框架的內容（context）引數。HTTP 傳輸層會在每次處理函式呼叫前後開啟該執行框架。

若在沒有此執行框架的情況下呼叫——例如直接呼叫輔助函式的單元測試，或自行持有內容的中介軟體——請明確傳入該內容物件：

```typescript
issueTokens(ctx, { access, refresh });   // ctx: Pick<NetronMiddlewareContext, 'metadata'>
clearTokens(ctx);
```

若在沒有環境執行框架且未明確傳入內容的情況下呼叫這兩個函式，將會**擲出例外**，並於錯誤訊息中列出上述兩種解決方式。它不會靜默地不執行任何動作，因為若在登出時靜默略過，會導致使用者誤以為工作階段已經關閉。

## 傳輸機制一覽 {#the-transports}

`Netron.tokenTransport` 預設為 `BearerTokenTransport`。

| 傳輸機制 | `usesCookies` | `extract` 讀取來源 | `issue` 寫入內容 |
| ----------- | ------------- | ----------------------- | ------------------------------------ |
| `bearer` | `false` | `Authorization` 標頭 | 無——由回應主體攜帶權杖 |
| `cookie` | `true` | `Cookie` 標頭 | `Set-Cookie`，並剝除回應主體中的權杖 |
| `composite` | 若任一成員為 true | 依序讀取兩者 | 委派處理 |

`usesCookies` 並非單純的裝飾屬性：**有兩個中介軟體會依據它來把關**——分別是 CSRF 雙重提交（double-submit）檢查與來源（origin）檢查。當它為 false 時，兩者都會略過，理由是 Bearer 用戶端不會自動附加任何憑證，因此不會被惡意網頁誘使執行操作。若某個傳輸機制實際上會攜帶 Cookie 卻未如實宣告，就會在毫無警訊的情況下關閉這兩項防護。

`composite` 是為了遷移過渡期而設計的：在用戶端陸續切換期間同時接受兩種方式，待遷移完成後再移除其中一種。只要其任一成員回報 `usesCookies` 為 true，它就會回報 true，如此一來 CSRF 檢查會在整個過渡期間持續啟用，而非僅針對需要它的那一半流量啟用。

## CSRF 防護包含兩個部分，且兩者皆為選用 {#csrf-is-two-pieces-and-both-are-optional}

Cookie 模式本身並不會自動開啟 CSRF 防護。必須設定兩項元件，而這兩項預設皆未啟用：

1. 在 `CookieTokenTransport` 上設定 `csrf` 管理員，讓 `issue()` 在每次登入與重新整理（refresh）時發出一個 CSRF Cookie（與驗證用 Cookie 不同，此 Cookie 可供用戶端 JS 讀取），並在登出時清除它；
2. 在伺服器上安裝 `createCsrfMiddleware(...)`，對受保護的 RPC 強制執行雙重提交檢查。

| transport `csrf` | 中介軟體 | 結果 |
| --- | --- | --- |
| 已設定 | 已安裝 | 受到完整防護 |
| 已設定 | 未安裝 | 會發出 CSRF Cookie，但無人檢查 |
| 未設定 | 已安裝 | **所有透過 Cookie 驗證的請求皆會被拒絕**——因為從未簽發過可供提交的 CSRF Cookie，導致驗證永遠失敗 |
| 未設定 | 未安裝 | **沒有 CSRF 防護**，且系統不會有任何提示 |

第三列的情況會立即且明確地失敗，這反而是較好的結果。第四列才是最需要留意的狀況：在兩者皆未設定的情況下，Cookie 模式的部署看起來會運作得完全正常，直到有人將惡意網頁指向它為止。

該中介軟體本身的所有判斷皆採用失敗關閉（fail-closed）原則。缺少 `Request` 物件的請求會取得空的標頭集合，而不是直接繞過檢查；驗證失敗時會擲出 `FORBIDDEN`，並記錄包含來源（origin）但不包含權杖位元組的 `auth.csrf_violation` 日誌。它只會在不適用 CSRF 的情況下略過檢查：Bearer 傳輸機制、豁免清單（登入、重新整理、登出——這些呼叫尚未持有 Cookie），以及完全未攜帶存取 Cookie 的請求（亦即 Bearer 或匿名請求）。

## 各模式對用戶端的前提假設 {#what-each-mode-assumes-of-the-client}

Cookie 模式代表瀏覽器會保管 JavaScript 無法讀取的憑證——`localStorage` 中沒有可被竊取的權杖，應用程式也無須手動附加權杖。相對地，請求需要 CSRF 防護，因為現在瀏覽器會自動附加憑證。

Bearer 模式則是相反的權衡：由用戶端負責儲存權杖並自行在標頭中傳送，由於系統不會自動附加任何憑證，因此不需要 CSRF 檢查。
