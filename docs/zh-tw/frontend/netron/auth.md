---
sidebar_position: 7
id: "zh-tw/frontend/netron/auth"
slug: "/zh-tw/docs/frontend/netron/auth"
title: "驗證用戶端"
description: "AuthenticationClient — 權杖儲存、自動重新整理、跨分頁同步與閒置逾時。"
locale: "zh-tw"
canonicalId: "frontend/netron/auth"
canonicalSha256: "39df1be61120f185"
---

# 驗證用戶端 {#auth-client}

:::info
若要了解跨框架的授權模型（權限字串、ABAC、RLS 橋接），請從[驗證與授權](../../auth/index.md)開始閱讀。本頁為瀏覽器端的**權杖生命週期（token-lifecycle）**參考文件。
:::

`AuthenticationClient`（來自 `@omnitron-dev/netron-browser`）負責管理瀏覽器端的驗證狀態：權杖的儲存位置、何時重新整理、如何在分頁之間傳播登入／登出狀態，以及何時讓閒置的工作階段逾時。

將它附加到傳輸用戶端（HTTP 或 WebSocket）後，每次 RPC 呼叫都會夾帶權杖，並在收到 401 時自動觸發重新整理。在 React 應用程式中，它通常會由 netron-react 的 [`AuthProvider`](./react.md#authentication) 封裝——但此用戶端也可以獨立運作。

已針對 `packages/netron-browser/src/auth/` 進行驗證。

## 接線與設定 {#wiring}

將 `AuthenticationClient` 傳遞給傳輸用戶端。用戶端會將權杖附加到每個請求中，而內建的 `auth-error-handler` 中介軟體則會在收到 401 時進行重新整理並重試：

```typescript
import { HttpClient, MiddlewareStage } from '@omnitron-dev/netron-browser';
import { AuthenticationClient, LocalTokenStorage } from '@omnitron-dev/netron-browser';
import { createAuthErrorMiddleware } from '@omnitron-dev/netron-browser/middleware';

const auth = new AuthenticationClient({
  storage:          new LocalTokenStorage('platform:token'),
  autoRefresh:      true,
  refreshThreshold: 5 * 60_000,                 // refresh 5 min before expiry
  refreshConfig:    { endpoint: '/auth/refresh' },
  inactivityConfig: { timeout: 30 * 60_000 },   // 30 min
  crossTabSync:     { enabled: true },
});

const client = new HttpClient({ url: 'https://api.example.com', auth });

// Refresh-then-retry on 401 (and surface 403 / 429) — must run in ERROR stage:
client.use(
  createAuthErrorMiddleware({
    authClient:        auth,
    onSessionExpired:  () => location.assign('/sign-in?reason=expired'),
  }),
  undefined,
  MiddlewareStage.ERROR,
);

// On sign-in success (an AuthResult from your authenticate call):
auth.setAuth(result);

// On sign-out:
try {
  await auth.logout(); // POSTs logoutConfig.endpoint if set, then calls clearAuth()
} finally {
  auth.clearAuth();    // guarantees local sign-out if logoutConfig fetch throws or returns !ok
}
```

> `AuthenticationClient` 才是實際的類別——並不存在 `AuthManager`、`setTokens` 或 `clear()`。請使用 `setAuth()` / `clearAuth()` / `logout()` 與 `getToken()`。

## 建構函式選項 {#constructor-options}

`new AuthenticationClient(options: AuthOptions)` —— 所有欄位皆為選填：

| 選項 | 預設值 | 說明 |
| ---- | ------ | ---- |
| `storage` | `new MemoryTokenStorage()` | 一個 `TokenStorage` 執行個體（見下文）。**預設安全**——使用記憶體，而非 localStorage。 |
| `storageKey` | `'netron_auth_token'` | 便利設定：若省略 `storage` 但設定了 `storageKey`，則會自動建立一個 `LocalTokenStorage(storageKey)` |
| `autoRefresh` | `true` | 在過期前排程重新整理 |
| `refreshThreshold` | `5 * 60_000` | 在 `expiresAt` 之前提前多少毫秒進行重新整理 |
| `autoAttach` | `true` | 將權杖附加到外送請求中 |
| `refreshConfig` | — | `{ endpoint, method?, headers?, buildBody? }` |
| `logoutConfig` | — | `{ endpoint, method?, headers?, includeToken? }` |
| `inactivityConfig` | `{ timeout: 30*60_000, events: ['click','keypress','mousemove'] }` | 閒置自動登出 |
| `crossTabSync` | `{ enabled: true, syncKey: 'netron_auth_sync' }` | 跨分頁同步登入／登出狀態 |
| `transport` | — | 權杖傳輸策略（Bearer / Cookie / Hybrid —— 見下文） |

## 儲存後端 {#storage-backends}

`storage` 接收的是 `TokenStorage` **執行個體**（而非字串）。`@omnitron-dev/netron-browser` 內建四種實作：

| 類別 | 保留範圍 | 使用情境 |
| ---- | -------- | -------- |
| `MemoryTokenStorage` | 不保留（重新載入即清除） | **預設值。**安全性最高；使用者重新載入頁面後需重新驗證 |
| `LocalTokenStorage(key?)` | 關閉分頁後與重新載入後皆保留 | 長期有效的工作階段；適用於大多數應用程式 |
| `SessionTokenStorage(key?)` | 關閉分頁即清除（依分頁隔離） | 「不勾選記住我」的情境 |
| `NoopTokenStorage` | — | Cookie 模式——瀏覽器持有 HttpOnly Cookie，用戶端不儲存任何資料 |

```typescript
import { LocalTokenStorage, MemoryTokenStorage, NoopTokenStorage }
  from '@omnitron-dev/netron-browser';

new AuthenticationClient({ storage: new LocalTokenStorage('myapp:token') });
```

`TokenStorage` 介面包含 `getToken() / setToken() / removeToken() / hasToken()`，以及通用的 `getValue() / setValue() / removeValue()`（用戶端會將序列化後的內容與權杖一同持久化儲存）。`LocalTokenStorage` 與 `SessionTokenStorage` 採用盡力而為（best-effort）策略：儲存寫入失敗（例如私密瀏覽限制或超過配額）會被靜默忽略，而不會拋出例外。

### 權杖傳輸方式（Bearer / Cookie / Hybrid） {#token-transports-bearer--cookie--hybrid}

權杖送達伺服器的方式由可插拔的 `IClientTokenTransport`（T#176）決定。請透過 `transport` 傳入其中一種實作：

| 傳輸方式 | 傳送內容 | 選項／用途 |
| -------- | -------- | ---------- |
| `BearerClientTokenTransport` | `Authorization: Bearer <token>` 標頭（於 WS 上加上 `?token=`） | 預設的 Bearer 權杖模型；接受 `{ headerName?, tokenPrefix?, wsQueryParam? }` |
| `CookieClientTokenTransport` | 不額外傳送——設定 `credentials: 'include'` 讓瀏覽器自動傳送 HttpOnly Cookie | Cookie 模式驗證（需搭配 `NoopTokenStorage`）；接受 `{ credentials? }` |
| `HybridClientTokenTransport` | 兩者皆有——同時包含 Cookie 憑證與 Bearer 標頭 | 遷移／雙模式過渡期；接受 `{ bearer?, cookie? }` |

```typescript
import { AuthenticationClient, NoopTokenStorage } from '@omnitron-dev/netron-browser';
import { CookieClientTokenTransport } from '@omnitron-dev/netron-browser';

// HttpOnly-cookie auth: no client-side token, browser sends the cookie.
const auth = new AuthenticationClient({
  storage:   new NoopTokenStorage(),
  transport: new CookieClientTokenTransport(),
});
```

:::warning{title="Cookie 模式下的重新整理與登出注意事項"}
在 `v0.4.46` 中，`AuthenticationClient` 內建的 `refreshConfig` 與 `logoutConfig` `fetch()` 呼叫**不會**轉發 `transport` 的 `credentials: 'include'`；且當用戶端未持有 `refreshToken` 時（使用 `NoopTokenStorage` 時一律如此），`refreshToken()` 會立即回傳 `{ success: false, error: 'No refresh token available' }`。在 HttpOnly Cookie 模式下，請透過明確的 `fetch(..., { credentials: 'include' })` 或 RPC 呼叫來執行重新整理與登出，接著再呼叫 `auth.setAuth(result)` / `auth.clearAuth()`。
:::

## 權杖與結果結構 {#token--result-shapes}

驗證完成後，你會將一個 `AuthResult`（即伺服器端驗證任務回傳的資料結構）交給用戶端：

```typescript
interface AuthResult {
  success:   boolean;
  context?:  AuthContext;            // user identity + roles/permissions
  error?:    string;
  metadata?: Record<string, any>;    // tokens live here: { accessToken, refreshToken, refreshTokenExpiresAt }
}

interface AuthContext {
  userId:       string;
  roles:        string[];
  permissions:  string[];
  scopes?:      string[];
  token?:       { type: 'bearer' | 'mac' | 'custom'; expiresAt?: Date; issuer?: string; audience?: string[] };
  metadata?:    Record<string, any>;
}
```

若 `!result.success || !result.context`，`setAuth(result)` 會靜默略過不執行任何操作；否則它會從 `metadata.accessToken` 解析存取權杖（若無則依序退回 `metadata.token` 與 `context.metadata.token`），讀取 `metadata.refreshToken`，並使用 `context.token.expiresAt` 進行主動式重新整理。若只有純權杖（沒有完整的結果物件），請使用 `setToken(token, context?)`：傳入空字串會呼叫 `clearAuth()`；同一使用者的更新會保留現有的 `refreshToken` 與 `sessionId`；而更換使用者或使用不透明權杖（opaque token）時，則會捨棄先前的 `refreshToken` 並輪換 `sessionId`。

## 自動重新整理流程 {#auto-refresh-flow}

```mermaid
sequenceDiagram
  participant App
  participant MW as auth-error-handler
  participant Auth as AuthenticationClient
  participant Server

  App->>Auth: getAuthHeaders()  (attached to every call)
  Note over Auth: a timer fires refreshToken() ~refreshThreshold before expiry
  Auth->>Server: POST refreshConfig.endpoint(refreshToken)
  Server-->>Auth: AuthResult { metadata.accessToken' }
  Auth->>Auth: setAuth(...)  → emits 'token-refreshed'
  App->>Server: invoke with Authorization
  alt 401 from server
    Server--xMW: 401 Unauthorized
    MW->>Auth: refreshToken()
    Auth->>Server: POST refreshConfig.endpoint
    Server-->>Auth: AuthResult { accessToken' }
    MW->>Server: retry invoke
    Server-->>App: 200
  else 200
    Server-->>App: result
  end
```

主動式重新整理（`autoRefresh` + `refreshThreshold`）可應對時鐘偏移與慢速網路；被動式的 `auth-error-handler` 中介軟體則能處理在請求進行中才觸發重新整理的情況。

### 並行請求去重與工作階段隔離 {#concurrent-request-deduplication}

`refreshToken()` 僅在多個並行呼叫共用**同一個重新整理權杖（refresh token）**時才會將它們合併。如果在重新整理進行期間發生登出、工作階段替換（`setAuth` / `clearAuth`）或權杖變更，`AuthenticationClient` 會中止被取代的 `fetch`，並以 `{ success: false, error: 'Token refresh superseded' }` 解析舊重新整理請求的呼叫端。

每次工作階段轉換都會遞增 `auth.getSessionRevision()`（同一使用者的一般重新整理則會維持修訂版號不變）。`HttpClient`、`WebSocketClient` 與 `createAuthErrorMiddleware` 會在分派請求前擷取 `auth:revision`：若在送出前工作階段發生變更，該呼叫會以 `AbortError`（`'Session changed'`）中止，而來自先前工作階段的過時 `401` 回應也絕不會清除或重試到新的工作階段中。

### 監聽驗證範圍變更（`watchAuthScope`） {#watching-auth-scope-changes}

使用 `watchAuthScope(auth, onChange)`（由 `@omnitron-dev/netron-browser` 匯出），在有效身分或授權範圍變更時清除應用程式或快取狀態，同時避免在例行性的同範圍權杖重新整理時重設狀態：

```typescript
import { AuthenticationClient, watchAuthScope } from '@omnitron-dev/netron-browser';

const auth = new AuthenticationClient();
const stopWatching = watchAuthScope(auth, () => {
  // Runs when sessionId, userId, roles, permissions, scopes, token
  // type/issuer/audience change, or when tokens are opaque / carry metadata
});
```

`watchAuthScope` 會訂閱 `'authenticated'`、`'unauthenticated'` 與 `'cross-tab-sync'` 事件，比較 `[sessionId, userId, roles, permissions, scopes, token.type, token.issuer, token.audience]`，並對不透明權杖（缺少 `sessionId` 或 `userId`）或非空的 `context.metadata` 採取保守策略觸發回呼。`NetronReactClient` 與 `MultiBackendClient` 會自動接線 `watchAuthScope`。

## 跨分頁同步 {#cross-tab-sync}

啟用 `crossTabSync: { enabled: true }` 後，某個分頁中的登入／登出操作會透過儲存空間的 `storage` 事件傳播到其他分頁（用戶端會將一筆紀錄寫入 `crossTabSync.syncKey`）：

```mermaid
sequenceDiagram
  participant Tab1
  participant LS as localStorage (storage event)
  participant Tab2

  Tab1->>Tab1: setAuth(...)
  Tab1->>LS: write syncKey record
  LS-->>Tab2: 'storage' event
  Tab2->>Tab2: re-read state → emit 'cross-tab-sync'

  Note over Tab1: user signs out
  Tab1->>Tab1: clearAuth()
  Tab1->>LS: write syncKey record
  LS-->>Tab2: 'storage' event
  Tab2->>Tab2: clear local state
```

（可在執行時期透過 `enableCrossTabSync()` / `disableCrossTabSync()` 切換開關。）收到跨分頁同步事件時，接收端分頁會先將本地狀態重設為未驗證，再從儲存空間還原狀態並重設閒置計時器。跨分頁驗證同步使用的是 `storage` 事件；與獨立的多分頁 WebSocket 領袖選舉（leader-election）功能無關。

## 閒置逾時 {#inactivity-timeout}

```typescript
new AuthenticationClient({
  inactivityConfig: {
    timeout: 30 * 60_000,
    events:  ['click', 'keypress', 'mousemove'],   // activity resets the timer
    onInactivity: () => { /* optional callback */ },
  },
});
```

當逾時到期時，用戶端會發出 `'inactivity'` 事件、呼叫 `onInactivity`（若有提供），然後執行 `clearAuth()`。在應用程式中訂閱此事件以做出回應：

```typescript
auth.on('inactivity', () => navigate('/sign-in?reason=timeout'));
```

## 事件訂閱 {#event-subscriptions}

使用 `on(event, handler)` 訂閱，並以 `off(event, handler)` 取消訂閱。共有六種事件類型：

```typescript
auth.on('authenticated',   ({ context })      => { /* signed in */ });
auth.on('unauthenticated', ()                 => { /* signed out / cleared */ });
auth.on('token-refreshed', ({ context })      => { /* token rotated */ });
auth.on('error',           ({ error, context })=> { /* refresh/logout failed */ });
auth.on('inactivity',      ({ lastActivity }) => { /* idle timeout */ });
auth.on('cross-tab-sync',  ({ type })         => { /* another tab changed auth */ });
```

## React 整合 {#react-integration}

netron-react 的 `AuthProvider` 封裝了驗證生命週期並提供 `useAuth()`。登入會透過 Provider 的 `onLogin` 處理常式執行；元件則呼叫 `login` / `logout`（完整的 Provider API 請參閱 [netron-react 驗證章節](./react.md#authentication)）：

```tsx
import { AuthProvider, useAuth } from '@omnitron-dev/netron-react/auth';

<AuthProvider
  config={{ refreshEndpoint: '/auth/refresh', storage: 'local', autoRefresh: true }}
  onLogin={(credentials) => client.invoke('auth', 'signIn', [credentials])}
>
  <Outlet />
</AuthProvider>

function UserMenu() {
  const { user, isAuthenticated, login, logout } = useAuth();

  if (!isAuthenticated) {
    return <Button onClick={() => login(credentials)}>Sign in</Button>;
  }
  return (
    <Menu>
      <MenuItem disabled>{user?.id}</MenuItem>
      <MenuDivider />
      <MenuItem onClick={() => logout()}>Sign out</MenuItem>
    </Menu>
  );
}
```

`useAuth()` 會回傳 `{ isAuthenticated, isLoading, user, token, error, login, logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole, hasAllRoles }`。

當需要與 `NetronReactClient` 共用驗證狀態，或需要設定 `CookieClientTokenTransport`、`HybridClientTokenTransport`、`inactivityConfig` 或 `crossTabSync` 時，請透過 `AuthProvider` 的 `client` prop 傳入現有的 `AuthenticationClient`（`AuthConfig` 僅會轉發 `storage: 'local' | 'session' | 'memory'`、`autoRefresh`、`refreshThreshold`、`refreshEndpoint` 與 `logoutEndpoint`）。`AuthProvider` 也接受 `onAuthenticated`、`onLogout` 與 `onError` 回呼函式。`@omnitron-dev/netron-react/auth` 亦匯出其他配套工具，包含 `useAuthRequired`、`useUser`、`useIsAuthenticated`、`<Show>` 與 `<Hide>`。

### 路由守衛 {#route-guards}

```tsx
import { AuthGuard, GuestGuard } from '@omnitron-dev/netron-react/auth';

<Routes>
  <Route element={<GuestGuard redirectTo="/"><AuthCenteredLayout><Outlet /></AuthCenteredLayout></GuestGuard>}>
    <Route path="/sign-in" element={<SignInPage />} />
  </Route>
  <Route element={<AuthGuard redirectTo="/sign-in"><DashboardLayout /></AuthGuard>}>
    <Route path="/" element={<Dashboard />} />
  </Route>
</Routes>
```

`<AuthGuard>` 會在已驗證時算繪子元件，否則顯示其 `fallback` 或 `loading` 狀態，同時也支援內建的 RBAC／自訂 props（`roles`、`allRoles`、`permissions`、`allPermissions`、`authorize`）；`<GuestGuard>` 則為其反向元件。`<RoleGuard role="…">` 與 `<PermissionGuard permission="…">` 提供專用的 RBAC 閘門。請注意，`AuthGuard` 與 `GuestGuard` 上的 `redirectTo` 是透過 `window.location.href = redirectTo` 進行導覽（完整重新載入頁面，而非 SPA 路由器導覽）。

### 依角色限制的內容 {#role-gated-content}

```tsx
import { useAuth } from '@omnitron-dev/netron-react/auth';

function AdminPanel() {
  const { hasRole } = useAuth();
  if (!hasRole('admin')) return null;
  return <DestructiveOperations />;
}
```

`hasRole(role)` 會檢查 Context 的 `roles`；`hasAnyRole(roles)` / `hasAllRoles(roles)` 則涵蓋陣列判斷情境。

## 雙因素驗證（2FA）登入流程 {#sign-in-flow-with-2fa}

```tsx
async function handleSignIn(values: { email: string; password: string; totpCode?: string }) {
  try {
    const result = await client.invoke('auth', 'signIn', [values]);   // returns AuthResult

    if (result.metadata?.requires2fa) {
      setPendingMfa(true);                  // show 2FA input, call signIn again with totpCode
      return;
    }

    auth.setAuth(result);                   // stores token + context, emits 'authenticated'
    navigate('/');
  } catch (e) {
    form.setError('root', { message: (e as Error).message });
  }
}
```

兩步驟流程可讓密碼表單在確實需要前保持簡潔，不顯示 2FA 輸入欄位。（在 React 中，建議優先使用 `useAuth().login(values)` ——它會為你執行 Provider 的 `onLogin` 並呼叫 `setAuth`。）

## WebAuthn / Passkey 登入流程 {#sign-in-flow-with-webauthn--passkey}

```typescript
const challenge  = await client.invoke('auth', 'getWebAuthnChallenge', [{ email }]);
const credential = await navigator.credentials.get({ publicKey: challenge });
const result     = await client.invoke('auth', 'verifyWebAuthn', [{ credential }]);
auth.setAuth(result);
```

用戶端並不在意驗證來源——不論使用哪種方式，`setAuth` 都會以相同的方式儲存結果。

## 程式化權杖存取（進階） {#programmatic-token-access-advanced}

```typescript
const state    = auth.getState();              // full AuthState snapshot
const token    = auth.getToken();              // string | undefined (synchronous)
const refresh  = auth.getRefreshToken();       // string | undefined
const isAuth   = auth.isAuthenticated();
const expired  = auth.isTokenExpired();        // plus isRefreshTokenExpired(), needsRefresh()
const revision = auth.getSessionRevision();    // monotonic session counter (stable across same-user refresh)
const context  = auth.getContext();            // AuthContext | undefined (userId, roles, …)
const session  = auth.getSessionMetadata();    // { sessionId, loginTime, … } | undefined
const headers  = auth.getAuthHeaders();        // e.g. { Authorization: 'Bearer …' }
const creds    = auth.getRequestCredentials(); // fetch RequestCredentials from transport
const transport = auth.getTransport();         // configured IClientTokenTransport
```

使用 `auth.setRefreshToken(token, expiresAt?)` 可直接更新重新整理權杖；在處置用戶端執行個體時，請呼叫 `auth.destroy()` 以卸載其 `window` 的儲存／活動監聽器與計時器。這對於在 RPC 用戶端之外直接發起的 `fetch` 呼叫（例如檔案上傳、第三方 SDK）非常實用——只需將 `getAuthHeaders()` 與 `getRequestCredentials()` 合併至你的請求中即可。

## 自訂重新整理 {#custom-refresh}

`refreshConfig` 用於塑造重新整理請求的格式——當重新整理並非單純的 `POST { refreshToken }` 時，請使用 `buildBody` / `headers` / `method`：

```typescript
new AuthenticationClient({
  refreshConfig: {
    endpoint:  '/auth/refresh',
    method:    'POST',
    headers:   { 'X-CSRF-Token': readCsrfCookie() },
    buildBody: (refreshToken) => ({ refreshToken }), // plain object; AuthenticationClient serializes to JSON
  },
});
```

## 安全性考量 {#security-considerations}

- **預設儲存為記憶體**——秉持預設安全原則。僅當需要跨重新載入保留登入狀態時才選用 `LocalTokenStorage`，並請了解儲存於 localStorage 的權杖可被同源上的任何腳本讀取（發生 XSS 即代表權杖外洩）。
- **HttpOnly Cookie** 可免於 XSS 攻擊，但需要 CSRF 防護——請搭配使用 `CookieClientTokenTransport` + `NoopTokenStorage` 以及 `csrf` 中介軟體（`createCsrfMiddleware`）。請擇一模型並貫徹使用。
- **切勿記錄權杖。**即使在 `debug` 層級也不行。
- **閒置逾時**對共用／公用電腦至關重要——預設為 30 分鐘；針對管理介面請保持較短的逾時時間。
- **權杖輪換掛鉤**（`auth.on('token-refreshed', …)`）可用於在安全性儀表板中呈現工作階段輪換狀態。

## 最佳實務 {#best-practices}

- **每個應用程式只建立一個 `AuthenticationClient`**，並在任何 RPC 呼叫觸發之前完成連接設定。
- **將其附加到傳輸層**（`new HttpClient({ url, auth })`），讓權杖能自動傳遞；並加入 `createAuthErrorMiddleware`，以在收到 401 回應時重新整理權杖。
- **使用真實的 `expiresAt`**（透過結果中的 `context.token.expiresAt`），讓 `autoRefresh` 能主動觸發，而不是每個週期都得先失敗一次請求。
- **啟用 `crossTabSync: { enabled: true }`**，除非有特定理由不使用。

## 反模式 {#anti-patterns}

- **同時將權杖儲存在 cookie 與 localStorage 中。**請選擇單一傳輸模型；混用做法會導致重新整理或清除權杖時產生錯誤。
- **嘗試使用 `AuthManager` / `setTokens`。**這些 API 並不存在——正確應使用 `AuthenticationClient` 搭配 `setAuth` / `clearAuth`。

## 延伸閱讀 {#see-also}

- [netron-react 驗證](./react.md#authentication) — React provider 與路由守衛
- [中介軟體](./middleware.md) — `createAuthMiddleware`、`createAuthErrorMiddleware`、`createCsrfMiddleware`
- [Cookie 模式驗證](../../auth/index.md) — 封閉式平台的 cookie 模型
