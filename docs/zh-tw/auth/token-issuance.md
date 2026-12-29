---
sidebar_position: 8
id: "zh-tw/auth/token-issuance"
slug: "/zh-tw/docs/auth/token-issuance"
title: "權杖核發與傳輸方式"
description: "選擇已簽署權杖傳遞至 Netron 用戶端的方式，以及伺服器在後續請求中如何進行驗證。"
locale: "zh-tw"
canonicalId: "auth/token-issuance"
canonicalSha256: "e2772e10970507c0"
---

# 權杖核發與傳輸方式 {#token-issuance-transports}

登入成功後權杖的去向屬於**傳輸層（transport）**的決定，而非服務層的決定。無論權杖是放在回應主體中交由用戶端儲存，還是放在用戶端永遠看不見的 `HttpOnly` Cookie 中，同一個 `signin` 處理程式都能運作。

服務程式碼負責指定要核發*什麼*；而設定好的 `ITokenTransport` 則決定*如何*傳遞給用戶端。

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

針對使用 `@omnitron-dev/titan-auth` 的應用程式設定，該套件亦匯出了 `createOmniCookieTransport` 與 `createOmniCompositeCookieBearer`，兩者皆會回傳 `{ transport, csrf, accessCookieName }`（若在正式環境中設定 `secure: false` 會快速失敗，並在僅限主機的 HTTPS 正式環境模式下自動套用 `__Host-` 前綴——即 `__Host-omni_access` / `__Host-omni_refresh`）。請使用 `issueCookie` 與 `clearCookie` 處理非權杖類型的輔助 Cookie，並使用 `readRequestOrigin` 在處理程式內部檢查傳入請求的來源（origin）。

## 核發權杖 {#issuing}

```typescript
@Public()
async signin(dto: SigninDto) {
  const { user, accessToken, refreshToken } = await this.svc.signin(dto);
  issueTokens({ access: accessToken, refresh: refreshToken });
  return { user, accessToken, refreshToken };
}
```

即使在 Cookie 模式下，也請如上方程式碼所示在回應主體中回傳權杖。**Cookie 模式會在序列化前將其從回應主體中移除**；Bearer 模式則會保留主體不變。關鍵在於只需撰寫一次處理程式即可同時支援兩種模式——省略回應主體權杖的處理程式無法切換為 Bearer 模式，而省略 `issueTokens` 的處理程式則無法切換為 Cookie 模式。

`issueTokens` 具有冪等性（idempotent）：在同一個請求中，以最後一次呼叫為準。

## 清除權杖 {#clearing}

```typescript
@Public()
async signout() {
  await this.svc.revokeSession(...);
  clearTokens();
}
```

Cookie 模式會為每個已註冊的 Cookie 送出 `Max-Age=0`。Bearer 模式則不執行任何操作——由用戶端自行清除其儲存空間。

## 讀取 Cookie 值 {#reading-a-cookie-back}

`readRequestCookie(name)` 會從**目前請求的 `Cookie` 標頭**讀取資料，並在標頭或該 Cookie 不存在時回傳 `null`。這是服務程式碼取得用戶端未放入請求主體之數值的唯一受支援方式：

```typescript
// Note: when using `createOmniCookieTransport()` in HTTPS host-only production
// mode, cookies are prefixed `__Host-omni_refresh` / `__Host-omni_access`.
const refresh =
  request.refreshToken ??
  readRequestCookie('__Host-omni_refresh') ??
  readRequestCookie('omni_refresh');
```

這個備援順序是刻意設計的。明確傳入的請求主體值會優先採用，使同一個處理程式能服務 Bearer 用戶端；而當 Cookie 模式用戶端的請求主體未夾帶任何資料時，則由 Cookie 提供該值。

## 如何取得內容物件 {#how-the-context-is-found}

兩個輔助函式皆透過 `AsyncLocalStorage` 存取目前請求的中繼資料，因此 `@Public` 方法**不需要**接收框架的內容（context）引數。HTTP 傳輸層會在每次呼叫處理程式時建立該執行框架（frame）。

若處於此框架之外——例如單元測試直接呼叫該輔助函式，或中介軟體（middleware）自行持有內容物件——請明確傳入內容物件：

```typescript
issueTokens(ctx, { access, refresh });   // ctx: Pick<NetronMiddlewareContext, 'metadata'>
clearTokens(ctx);
```

若在沒有周圍執行框架且未明確傳入內容物件的情況下呼叫上述任一函式，將會**擲出錯誤**並指出這兩種解決方式。它不會靜默地不執行任何動作，因為若在登出時靜默忽略，會導致使用者以為工作階段已經關閉，但實際上卻未關閉。

## 傳輸方式 {#the-transports}

`Netron.tokenTransport` 預設為 `BearerTokenTransport`。

| 傳輸方式 | `usesCookies` | `extract` 讀取來源 | `issue` 寫入目標 |
| ----------- | ------------- | ----------------------- | ------------------------------------ |
| `bearer` | `false` | `Authorization` 標頭 | 無——由回應主體夾帶權杖 |
| `cookie` | `true` | `Cookie` 標頭 | `Set-Cookie`，並從回應主體移除權杖 |
| `composite` | `true`（當任一成員使用 Cookie 時） | 依每次請求讀取 Cookie 或 Bearer | 透過 `isBrowserRequest(req)` 為每次請求選擇**單一**通道：瀏覽器請求（存在 `Origin` 或 `Sec-Fetch-Site`，或 `req === undefined`）僅取得 Cookie `Set-Cookie` 且主體權杖會被移除；非瀏覽器用戶端（CLI、行動裝置、伺服器對伺服器）僅取得 Bearer 主體且不含任何 Cookie |

`usesCookies` 並非裝飾性屬性：**有兩個中介軟體會依據它來決定是否執行**——`createCsrfMiddleware`（CSRF 雙重提交檢查）與 `createOriginMiddleware`（來源允許清單檢查）。當它為 `false` 時兩者都會略過，原因在於 Bearer 用戶端不會自動附加任何憑證，因此不會被惡意網頁誘導執行操作。若某個傳輸方式實際上夾帶 Cookie 卻未宣告此屬性，就會導致這兩項防護在無聲無息中被關閉。

`CompositeTokenTransport` 適用於在**同一個端點上同時以 Cookie 服務瀏覽器、以 Bearer 服務非瀏覽器用戶端（CLI、行動裝置、其他服務）**的情境——而非用於遷移既有的瀏覽器 Bearer 頁面（瀏覽器請求永遠會走 Cookie 分支，並將權杖從回應主體中移除）。只要任一成員使用 Cookie，它就會回報 `usesCookies: true`，以確保 CSRF 與來源防護維持啟用狀態。

## CSRF 防護分為兩個部分，且皆為選用 {#csrf-is-two-pieces-and-both-are-optional}

Cookie 模式本身並不會自動開啟 CSRF 防護。必須設定以下兩項要素，且兩者預設皆為未啟用：

1. 在 `CookieTokenTransport` 上設定 `csrf` 管理員，使 `issue()` 在每次登入與重新整理權杖時發出 CSRF Cookie（與驗證 Cookie 不同，此 Cookie 可供用戶端 JS 讀取），並在登出時將其清除；
2. 在伺服器上安裝 `createCsrfMiddleware(...)`，對受保護的 RPC 強制執行雙重提交檢查。

| 傳輸層 `csrf` | 中介軟體 | 結果 |
| --- | --- | --- |
| 已設定 | 已安裝 | 受到防護 |
| 已設定 | 未安裝 | 核發了無人檢查的 CSRF Cookie |
| 未設定 | 已安裝 | **所有以 Cookie 驗證的請求都會被拒絕**——因從未核發 Cookie 供提交，驗證必定失敗 |
| 未設定 | 未安裝 | **完全沒有 CSRF 防護**，且不會有任何提示 |

第三列的情況會立即且明確地失敗，這反而是較安全的結果。第四列才是真正需要注意的情況：未設定這兩項要素的 Cookie 模式部署在平時運作一切正常，直到有人將惡意網頁指向該服務為止。

中介軟體本身的判斷機制採用預設拒絕（fail-closed）策略，並且有兩項設定細節必須明確串接：

1. **在正式環境中務必讓 `accessCookieName` 一致（適用於 CSRF 與 Origin 中介軟體）：**
   `createCsrfMiddleware` 與 `createOriginMiddleware` 的 `accessCookieName` 預設值皆為 `'omni_access'`，而 `createOmniCookieTransport()` 與 `createOmniCompositeCookieBearer()` 在僅限主機的 HTTPS 正式環境模式下，會將 Cookie 名稱加上前綴成為 `'__Host-omni_access'`。如果 `accessCookieName` 與傳輸層實際設定的 Cookie 名稱不相符，兩個中介軟體都會將所有請求視為未夾帶 Cookie——**進而無聲地繞過 CSRF 與 Origin 強制檢查**。請務必從工廠函式解構取得 `{ transport, csrf, accessCookieName }`，並將相同的 `accessCookieName` 傳入這兩個中介軟體：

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
   `allowedOrigins: true | string[]`、`exempt?: string[]`、
   `accessCookieName?: string`（預設為 `'omni_access'`），以及
   `alwaysEnforce?: boolean`；當透過 Cookie 驗證的瀏覽器請求缺少 `Origin` 時，該中介軟體會採取預設拒絕策略。
2. **明確宣告 `exempt`：** `exempt` 預設為 `[]`（預設沒有任何方法獲得豁免）。若未經驗證的 Cookie 核發方法（例如登入、重新整理權杖與登出）必須在 CSRF Cookie 存在之前就能接收請求，請將它們明確列入清單中。

若請求缺少 `Request` 物件，系統會給予空的標頭集合而非直接放行；驗證失敗時會擲出 `FORBIDDEN` 並記錄包含來源（origin）但不含任何權杖位元組的 `auth.csrf_violation` 日誌。它只會略過 Bearer 傳輸層、明確列入 `exempt` 的方法，以及未夾帶相符存取 Cookie 的請求（Bearer 或匿名呼叫端）。

## 兩種模式對用戶端的前提假設 {#what-each-mode-assumes-of-the-client}

Cookie 模式代表由瀏覽器保管 JavaScript 無法讀取的憑證——`localStorage` 中沒有可被竊取的權杖，應用程式也無需手動附加權杖。作為交換，請求必須具備 CSRF 防護，因為瀏覽器現在會自動附加憑證。

Bearer 模式則是相反的權衡：由用戶端負責儲存憑證並自行發送標頭，且由於不會自動附加任何憑證，因此不需要進行 CSRF 檢查。
