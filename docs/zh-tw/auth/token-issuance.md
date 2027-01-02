---
sidebar_position: 8
id: "zh-tw/auth/token-issuance"
slug: "/zh-tw/docs/auth/token-issuance"
title: "權杖核發與傳輸方式"
description: "選擇已簽署的權杖如何傳送至 Netron 用戶端，以及伺服器在後續請求中如何驗證該權杖。"
locale: "zh-tw"
canonicalId: "auth/token-issuance"
canonicalSha256: "a59c08b76f487a0a"
---

# 權杖核發與傳輸方式 {#token-issuance-transports}

登入成功後權杖的傳遞去向屬於**傳輸層（transport）**的決策，而非服務層的決策。無論權杖是透過回應主體傳遞給用戶端儲存，或是置於用戶端無法讀取的 `HttpOnly` Cookie 中，同一份 `signin` 處理函式都能正常運作。

服務程式碼只決定要核發*什麼*；而設定好的 `ITokenTransport` 則決定*如何*將其傳送給用戶端。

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

針對使用 `@omnitron-dev/titan-auth` 的應用程式設定，該套件也匯出了 `createOmniCookieTransport` 與 `createOmniCompositeCookieBearer`，兩者皆會回傳 `{ transport, csrf, accessCookieName }`（若在正式環境中設定 `secure: false` 會立即失敗，並在僅限主機的 HTTPS 正式環境模式下自動套用 `__Host-` 前綴 — `__Host-omni_access` / `__Host-omni_refresh`）。輔助性的非權杖 Cookie 請使用 `issueCookie` 與 `clearCookie`，並使用 `readRequestOrigin` 在處理函式內部檢查傳入請求的來源（origin）。

## 核發 {#issuing}

```typescript
@Public()
async signin(dto: SigninDto) {
  const { user, accessToken, refreshToken } = await this.svc.signin(dto);
  issueTokens({ access: accessToken, refresh: refreshToken });
  return { user, accessToken, refreshToken };
}
```

請如上方所示在回應主體中回傳權杖，即使在 Cookie 模式下也是如此。**Cookie 模式會在序列化之前將權杖從回應主體中移除**；Bearer 模式則會保持回應主體原封不動。如此一來只需撰寫一次處理函式即可同時支援兩種模式 — 省略回傳權杖的處理函式將無法切換為 Bearer 模式，而省略 `issueTokens` 的處理函式則無法切換為 Cookie 模式。

`issueTokens` 具備冪等性（idempotent）：在同一個請求中以最後一次呼叫為準。

## 清除 {#clearing}

```typescript
@Public()
async signout() {
  await this.svc.revokeSession(...);
  clearTokens();
}
```

Cookie 模式會為每一個已註冊的 Cookie 發出 `Max-Age=0`。Bearer 模式則為無操作（no-op）— 用戶端會自行清除其儲存空間。

## 讀取回傳的 Cookie {#reading-a-cookie-back}

`readRequestCookie(name)` 會從**目前請求的 `Cookie` 標頭**讀取資料，並在標頭或該 Cookie 不存在時回傳 `null`。這是服務程式碼讀取用戶端未放入請求主體之數值的唯一受支援方式：

```typescript
// Note: when using `createOmniCookieTransport()` in HTTPS host-only production
// mode, cookies are prefixed `__Host-omni_refresh` / `__Host-omni_access`.
const refresh =
  request.refreshToken ??
  readRequestCookie('__Host-omni_refresh') ??
  readRequestCookie('omni_refresh');
```

這樣的後備順序是刻意設計的。明確傳入的請求主體值會優先採用，好讓同一個處理函式能服務 Bearer 用戶端；而當 Cookie 模式的用戶端未在主體中攜帶任何資料時，則由 Cookie 提供該值。

## 情境如何取得 {#how-the-context-is-found}

這兩個輔助函式皆使用 `AsyncLocalStorage` 來存取目前請求的中繼資料，因此 `@Public` 方法**不需要**接收框架情境（context）參數。HTTP 傳輸層會在每次呼叫處理函式時開啟該執行框架（frame）。

在此框架之外（例如直接呼叫輔助函式的單元測試，或自行持有情境的中介軟體），請明確傳入情境：

```typescript
issueTokens(ctx, { access, refresh });   // ctx: Pick<NetronMiddlewareContext, 'metadata'>
clearTokens(ctx);
```

在沒有環境框架且未傳入明確情境的情況下呼叫這兩個函式都會**拋出例外**，並說明這兩種解決方式。它們不會靜默地不做任何事，因為對登出操作而言，那將意味著使用者以為工作階段已關閉但實際上卻未關閉。

## 傳輸機制 {#the-transports}

`Netron.tokenTransport` 預設為 `BearerTokenTransport`。

| 傳輸方式 | `usesCookies` | `extract` 讀取來源 | `issue` 寫入內容 |
| ----------- | ------------- | ----------------------- | ------------------------------------ |
| `bearer` | `false` | `Authorization` 標頭 | 無 — 由回應主體攜帶權杖 |
| `cookie` | `true` | `Cookie` 標頭 | `Set-Cookie`，並移除回應主體中的權杖 |
| `composite` | `true`（當任一成員使用 Cookie 時） | 依請求使用 Cookie 或 Bearer | 透過 `isBrowserRequest(req)` 為每個請求選擇**單一**通道：瀏覽器請求（存在 `Origin` 或 `Sec-Fetch-Site`，或 `req === undefined`）僅設定 Cookie `Set-Cookie` 並移除回應主體中的權杖；非瀏覽器用戶端（CLI、行動裝置、伺服器對伺服器）僅在回應主體中回傳 Bearer 權杖且不設定 Cookie |

`usesCookies` 並非裝飾性屬性：**有兩個中介軟體會依據它來把關** — `createCsrfMiddleware`（CSRF 雙重提交檢查）與 `createOriginMiddleware`（來源允許清單檢查）。當它為 false 時兩者皆會略過檢查，理由是 Bearer 用戶端不會自動附加任何憑證，因此不會被惡意網頁誘導執行操作。相對地，一個會攜帶 Cookie 卻未宣告 `usesCookies` 的傳輸層，將會在毫無警訊的情況下同時關閉這兩項保護機制。

`CompositeTokenTransport` 的用途是在**同一個端點上同時透過 Cookie 服務瀏覽器、並透過 Bearer 服務非瀏覽器用戶端（CLI、行動裝置、微服務）** — 並非用來遷移現有的瀏覽器 Bearer 頁面（瀏覽器請求一律會走 Cookie 分支，且權杖會從回應主體中移除）。只要有任何成員使用 Cookie，它就會回報 `usesCookies: true`，確保 CSRF 與來源保護保持啟用狀態。

## CSRF 包含兩個部分，且兩者皆為選用 {#csrf-is-two-pieces-and-both-are-optional}

Cookie 模式本身並不會自動開啟 CSRF 保護。必須設定以下兩項要素，且兩者預設皆為未設定：

1. 在 `CookieTokenTransport` 上設定 `csrf` 管理員，使 `issue()` 在每次登入與重新整理（refresh）時發出一個 CSRF Cookie（與驗證 Cookie 不同，此 Cookie 可由用戶端 JS 讀取），並在登出時將其清除；
2. 在伺服器上安裝 `createCsrfMiddleware(...)`，對受保護的 RPC 強制執行雙重提交（double-submit）驗證。

| 傳輸層 `csrf` | 中介軟體 | 結果 |
| --- | --- | --- |
| 已設定 | 已安裝 | 受保護 |
| 已設定 | 未設定 | 核發了無人檢查的 CSRF Cookie |
| 未設定 | 已安裝 | **所有經由 Cookie 驗證的請求都會被拒絕** — 由於從未核發可供提交的 Cookie，驗證永遠會失敗 |
| 未設定 | 未設定 | **沒有 CSRF 保護**，且不會有任何提示 |

第三種情況會立即且明確地失敗，這是較理想的狀況。第四種情況則是需要特別留意的陷阱：兩者皆未設定的 Cookie 模式部署在平時運作完全正常，直到有人將惡意網頁指向它為止。

中介軟體本身的決策採用失敗關閉（fail-closed）原則，且有兩個設定細節必須由您明確串接：

1. **在正式環境中一致設定 `accessCookieName`（適用於 CSRF 與 Origin 兩個中介軟體）：**
   `createCsrfMiddleware` 與 `createOriginMiddleware` 預設皆將 `accessCookieName` 設為 `'omni_access'`，而 `createOmniCookieTransport()` 與 `createOmniCompositeCookieBearer()` 在僅限主機的 HTTPS 正式環境模式下則會為 Cookie 加上前綴成為 `'__Host-omni_access'`。若 `accessCookieName` 與傳輸層實際設定的 Cookie 名稱不一致，兩個中介軟體都會將每個請求視為無 Cookie — **進而靜默繞過 CSRF 與 Origin 的強制檢查**。請務必從工廠函式解構取得 `{ transport, csrf, accessCookieName }`，並將相同的 `accessCookieName` 傳入兩個中介軟體：

   ```typescript
   import { createOmniCookieTransport } from '@omnitron-dev/titan-auth';
   import { createCsrfMiddleware, createOriginMiddleware } from '@omnitron-dev/titan/netron/auth';

   const { transport, csrf, accessCookieName } = createOmniCookieTransport({
     secure: true,
   });

   const csrfMiddleware = createCsrfMiddleware({
     csrf: csrf!,
     accessCookieName,
     exempt: ['auth@1.0.0.signin', 'auth@1.0.0.refresh'],
   });
   const originMiddleware = createOriginMiddleware({
     allowedOrigins: ['https://app.example.com'],
     accessCookieName,
     exempt: ['auth@1.0.0.signin'],
   });
   ```

   `createOriginMiddleware` 接受 `OriginMiddlewareOptions`：
   `allowedOrigins: true | string[]`、`exempt?: string[]`、`accessCookieName?: string`（預設為 `'omni_access'`）以及 `alwaysEnforce?: boolean`；當經由 Cookie 驗證的瀏覽器請求缺少 `Origin` 時，它會以失敗關閉處理。
2. **明確宣告 `exempt`：** `exempt` 預設為 `[]`（預設沒有任何方法獲得豁免）。對於必須在 CSRF Cookie 存在前接受請求的未驗證 Cookie 核發方法（例如登入、重新整理與登出），請明確將其列入其中。

在預設 `alwaysEnforce: false` 的情況下，若請求缺少 `Request` 物件，系統會取得一組空的標頭（因此找不到相符的存取 Cookie），進而與 Bearer 及匿名呼叫端一樣走非 Cookie 的略過路徑；若設定 `alwaysEnforce: true`，則在缺少 `Request` 時會以 `FORBIDDEN` 失敗關閉，並記錄 `auth.csrf_violation`（包含來源資訊，但不含任何權杖位元組）。當存在存取 Cookie（或設定了 `alwaysEnforce: true`）時，驗證失敗將會拋出 `FORBIDDEN`，且僅略過 Bearer 傳輸層與明確列於 `exempt` 中的方法。

## 各模式對用戶端的前提假設 {#what-each-mode-assumes-of-the-client}

Cookie 模式意味著由瀏覽器保管 JavaScript 無法讀取的憑證 — `localStorage` 中沒有可供竊取的權杖，應用程式也無須手動附加權杖。相對地，請求需要 CSRF 保護，因為此時瀏覽器會自動附加憑證。

Bearer 模式則是相反的權衡：由用戶端負責儲存並自行傳送標頭，且因為不會自動附加任何憑證，故不需要 CSRF 檢查。
