---
sidebar_position: 8
id: "zh-tw/auth/token-issuance"
slug: "/zh-tw/docs/auth/token-issuance"
title: "權杖核發與傳輸方式"
description: "選擇已簽章的權杖如何傳遞至 Netron 用戶端，以及伺服器如何在後續請求中進行驗證。"
locale: "zh-tw"
canonicalId: "auth/token-issuance"
canonicalSha256: "0ee3ed5b01221e26"
---

# 權杖核發與傳輸方式 {#token-issuance-transports}

登入成功後權杖要傳往何處，屬於**傳輸（transport）**層級的決定，而非服務層級的責任。無論權杖是透過回應本文（response body）傳遞給用戶端自行儲存，還是透過用戶端無法存取的 `HttpOnly` Cookie 傳送，同一份 `signin` 處理常式都能運作。

服務程式碼負責決定*核發什麼*；所設定的 `ITokenTransport` 則決定*如何*將其送達用戶端。

```typescript
import {
  issueTokens,
  clearTokens,
  issueCookie,
  clearCookie,
  readRequestCookie,
  readRequestOrigin,
  createCsrfMiddleware,
  createOriginMiddleware,
} from '@omnitron-dev/titan/netron/auth';
```

對於使用 `@omnitron-dev/titan-auth` 的應用程式設定，該套件亦匯出 `createOmniCookieTransport` 與 `createOmniCompositeCookieBearer`（若在正式環境中設定 `secure: false` 會立即失敗，並在僅限主機的 HTTPS 正式環境模式下自動套用 `__Host-` 前綴——即 `__Host-omni_access` / `__Host-omni_refresh`）。如需處理非權杖類的輔助 Cookie，請使用 `issueCookie` 與 `clearCookie`；若要在處理常式內檢查連入請求的來源，請使用 `readRequestOrigin`。

## 核發權杖 {#issuing}

```typescript
@Public()
async signin(dto: SigninDto) {
  const { user, accessToken, refreshToken } = await this.svc.signin(dto);
  issueTokens({ access: accessToken, refresh: refreshToken });
  return { user, accessToken, refreshToken };
}
```

即使在 Cookie 模式下，仍應依照上述寫法在回應本文中回傳權杖。**Cookie 模式會在序列化之前將這些權杖從回應本文中移除**；Bearer 模式則會原封不動保留回應本文。只需撰寫一次處理常式即可同時支援兩種模式，正是這項設計的核心所在——省略回傳權杖的處理常式無法切換為 Bearer 模式，而省略呼叫 `issueTokens` 的處理常式則無法切換為 Cookie 模式。

`issueTokens` 具有冪等性：單一請求中最後一次的呼叫結果會生效。

## 清除權杖 {#clearing}

```typescript
@Public()
async signout() {
  await this.svc.revokeSession(...);
  clearTokens();
}
```

Cookie 模式會對所有已註冊的 Cookie 送出 `Max-Age=0`。Bearer 模式則不執行任何動作（no-op）——由用戶端自行清除其儲存空間。

## 讀回 Cookie {#reading-a-cookie-back}

`readRequestCookie(name)` 會從**目前請求的 `Cookie` 標頭**中讀取資料，並在標頭或該 Cookie 不存在時回傳 `null`。這是服務程式碼取得用戶端未放入請求本文中之數值的唯一受支援方式：

```typescript
// Note: when using `createOmniCookieTransport()` in HTTPS host-only production
// mode, cookies are prefixed `__Host-omni_refresh` / `__Host-omni_access`.
const refresh =
  request.refreshToken ??
  readRequestCookie('__Host-omni_refresh') ??
  readRequestCookie('omni_refresh');
```

此備援讀取順序是刻意設計的。明確傳入的請求本文數值會優先採用，使同一份處理常式能服務 Bearer 用戶端；而當 Cookie 模式的用戶端未在請求本文中攜帶任何資料時，則由 Cookie 提供該數值。

## 如何取得執行內容 {#how-the-context-is-found}

這兩個輔助函式皆透過 `AsyncLocalStorage` 取得目前請求的中繼資料，因此 `@Public` 方法**不需要**接收框架的執行內容（context）引數。HTTP 傳輸層會在每次呼叫處理常式時自動建立該執行框架。

若在該框架之外呼叫——例如單元測試直接呼叫該輔助函式，或中介軟體本身持有執行內容——請明確傳入執行內容：

```typescript
issueTokens(ctx, { access, refresh });   // ctx: Pick<NetronMiddlewareContext, 'metadata'>
clearTokens(ctx);
```

若在既無環境執行框架、也未明確傳入執行內容的情況下呼叫這兩個函式，將會**擲出例外**並說明這兩種解決方式，而不會靜默地忽略不執行——否則在登出情境下，會導致使用者以為工作階段已關閉，實際上卻仍維持有效。

## 傳輸方式 {#the-transports}

`Netron.tokenTransport` 預設為 `BearerTokenTransport`。

| 傳輸方式 | `usesCookies` | `extract` 讀取來源 | `issue` 寫入內容 |
| ----------- | ------------- | ----------------------- | ------------------------------------ |
| `bearer` | `false` | `Authorization` 標頭 | 無——由回應本文攜帶權杖 |
| `cookie` | `true` | `Cookie` 標頭 | `Set-Cookie`，並從回應本文中移除權杖 |
| `composite` | `true`（當任一成員使用 Cookie 時） | 依每次請求讀取 Cookie 或 Bearer | 透過 `isBrowserRequest(req)` 為每次請求選擇**單一**通道：瀏覽器請求（帶有 `Origin` 或 `Sec-Fetch-Site`，或 `req === undefined`）僅取得 Cookie `Set-Cookie` 且移除回應本文中的權杖；非瀏覽器用戶端（CLI、行動裝置、伺服器對伺服器）僅取得 Bearer 回應本文且不設定 Cookie |

`usesCookies` 並非裝飾性屬性：**有兩個中介軟體會依據此值決定是否啟用**——`createCsrfMiddleware`（CSRF 雙重提交檢查）與 `createOriginMiddleware`（來源允許清單檢查）。當該值為 `false` 時，兩者皆會略過檢查，理由是 Bearer 用戶端不會自動附加任何憑證，因此不會被惡意網頁誘導執行操作。相對地，若某個傳輸方式實際攜帶了 Cookie 卻未宣告 `usesCookies`，就會在毫無警告的情況下關閉這兩項防護機制。

`CompositeTokenTransport` 適用於在**同一個端點上同時透過 Cookie 服務瀏覽器、並透過 Bearer 服務非瀏覽器用戶端（CLI、行動裝置、背景服務）**——而非用於遷移既有的瀏覽器 Bearer 頁面（瀏覽器請求一律會走 Cookie 分支，並將權杖從回應本文中移除）。只要任一成員使用 Cookie，它就會回報 `usesCookies: true`，以確保 CSRF 與來源防護維持啟用。

## CSRF 防護包含兩個部分，且兩者皆為選用 {#csrf-is-two-pieces-and-both-are-optional}

Cookie 模式本身不會自動開啟 CSRF 防護。必須設定以下兩項要素，且兩者預設皆為未設定：

1. 在 `CookieTokenTransport` 上設定 `csrf` 管理員，使 `issue()` 在每次登入與重新整理權杖時發出 CSRF Cookie（與驗證 Cookie 不同，此 Cookie 可由用戶端 JS 讀取），並在登出時將其清除；
2. 在伺服器上安裝 `createCsrfMiddleware(...)`，對受保護的 RPC 強制執行雙重提交（double-submit）驗證。

| 傳輸層 `csrf` | 中介軟體 | 結果 |
| --- | --- | --- |
| 已設定 | 已安裝 | 受到防護 |
| 已設定 | 未安裝 | 會發出沒有任何檢查機制驗證的 CSRF Cookie |
| 未設定 | 已安裝 | **所有使用 Cookie 驗證的請求都會被拒絕**——因為從未核發可供提交的 Cookie，所以驗證永遠失敗 |
| 未設定 | 未安裝 | **完全沒有 CSRF 防護**，且系統不會發出任何提示 |

第三列的情況會立即且明確地失敗，這反而是較理想的情況。第四列才是需要特別留意的情境：同時缺少這兩項設定的 Cookie 模式部署，在日常運作下看似一切正常，直到有人利用惡意網頁對其發動攻擊為止。

此中介軟體本身的判斷採用預設拒絕（fail-closed）策略，但有兩個設定細節必須由您明確串接：

1. **在正式環境中務必對齊 `accessCookieName`：** `createCsrfMiddleware` 預設將 `accessCookieName` 設為 `'omni_access'`，而 `createOmniCookieTransport()` 在僅限主機的 HTTPS 正式環境模式下，會將該 Cookie 加上前綴命名為 `'__Host-omni_access'`。若 `accessCookieName` 與傳輸層實際設定的 Cookie 名稱不一致，`hasAccessCookie` 就會評估為 `false`，導致中介軟體將每個請求都視為不含 Cookie——**進而對所有請求靜默繞過 CSRF 檢查**。請務必將傳輸層確切的存取 Cookie 名稱傳入 `createCsrfMiddleware({ accessCookieName, ... })`。
2. **明確宣告 `exempt`：** `exempt` 預設為 `[]`（預設沒有任何方法獲得豁免）。若未經驗證卻會核發 Cookie 的方法（例如登入、重新整理權杖與登出）必須在 CSRF Cookie 尚未存在時即接受請求，請明確將其列入 `exempt` 清單。

若請求缺少 `Request` 物件，系統會給予一組空標頭而非直接放行；驗證失敗時會擲出 `FORBIDDEN`，並記錄包含來源資訊但不含任何權杖位元組的 `auth.csrf_violation` 日誌。此驗證僅會略過 Bearer 傳輸方式、明確列於 `exempt` 的方法，以及未夾帶相符存取 Cookie 的請求（例如 Bearer 或匿名呼叫端）。

## 各模式對用戶端的前提假設 {#what-each-mode-assumes-of-the-client}

Cookie 模式代表瀏覽器持有 JavaScript 無法讀取的憑證——`localStorage` 中沒有可供竊取的權杖，應用程式也無需手動附加權杖。相對地，請求需要搭配 CSRF 防護，因為瀏覽器現在會自動附加這些憑證。

Bearer 模式則是相反的權衡：用戶端必須自行負責儲存權杖並隨請求傳送標頭，同時因為沒有任何憑證會被自動附加，所以不需要進行 CSRF 檢查。
