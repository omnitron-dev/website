---
sidebar_position: 7
id: "zh-tw/frontend/netron/auth"
slug: "/zh-tw/docs/frontend/netron/auth"
title: "驗證用戶端"
description: "AuthenticationClient —— 權杖儲存、自動重新整理、跨分頁同步與閒置逾時。"
locale: "zh-tw"
canonicalId: "frontend/netron/auth"
canonicalSha256: "0444dc99cf668f0d"
---

# 驗證用戶端 {#auth-client}

:::info
若想了解框架層級的授權模型（權限字串、ABAC、RLS 橋接），請先參閱[驗證與授權](../../auth/index.md)。
本頁為瀏覽器端**權杖生命週期**的參考文件。
:::

`AuthenticationClient`（來自 `@omnitron-dev/netron-browser`）負責管理瀏覽器端的驗證狀態：權杖儲存於何處、何時重新整理、如何在分頁之間傳遞登入／登出狀態，以及閒置工作階段何時逾時。

將它附加到傳輸用戶端（HTTP 或 WebSocket）後，每次 RPC 呼叫都會夾帶權杖，並在收到 401 時自動觸發重新整理。在 React 應用程式中，它通常會由 netron-react 的 [`AuthProvider`](./react.md#authentication) 包裝——但該用戶端本身亦可獨立運作。

已針對 `packages/netron-browser/src/auth/` 進行驗證。

## 連接設定 {#wiring}

將 `AuthenticationClient` 傳入傳輸用戶端。用戶端會在每次請求時附加權杖，且內建的 `auth-error-handler` 中介軟體會在收到 401 時執行重新整理並重試請求：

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
| ------ | ------- | ----- |
| `storage` | `new MemoryTokenStorage()` | 一個 `TokenStorage` 執行個體（見下文）。**預設即安全**——使用記憶體而非 localStorage。 |
| `storageKey` | `'netron_auth_token'` | 便利選項：若省略 `storage` 但設定了 `storageKey`，將會建立 `LocalTokenStorage(storageKey)` |
| `autoRefresh` | `true` | 在過期前排程重新整理 |
| `refreshThreshold` | `5 * 60_000` | 在 `expiresAt` 之前多少毫秒執行重新整理 |
| `autoAttach` | `true` | 將權杖附加到對外請求 |
| `refreshConfig` | — | `{ endpoint, method?, headers?, buildBody? }` |
| `logoutConfig` | — | `{ endpoint, method?, headers?, includeToken? }` |
| `inactivityConfig` | `{ timeout: 30*60_000, events: ['click','keypress','mousemove'] }` | 閒置自動登出 |
| `crossTabSync` | `{ enabled: true, syncKey: 'netron_auth_sync' }` | 跨分頁同步登入／登出狀態 |
| `transport` | — | 權杖傳輸策略（Bearer / Cookie / 混合模式——見下文） |

## 儲存後端 {#storage-backends}

`storage` 接收的是一個 `TokenStorage` **執行個體**（而非字串）。
`@omnitron-dev/netron-browser` 內建四種實作：

| 類別 | 保留範圍 | 使用情境 |
| ----- | -------- | -------- |
| `MemoryTokenStorage` | 不保留（重新整理頁面即清除） | **預設值。** 最高安全性；使用者重新整理頁面時須重新驗證 |
| `LocalTokenStorage(key?)` | 關閉分頁與重新整理頁面後仍保留 | 長效工作階段；多數應用程式 |
| `SessionTokenStorage(key?)` | 重新整理頁面後保留，關閉分頁即清除（依分頁隔離） | 「取消勾選記住我」 |
| `NoopTokenStorage` | — | Cookie 模式——由瀏覽器持有 HttpOnly Cookie，用戶端不儲存任何資料 |

```typescript
import { LocalTokenStorage, MemoryTokenStorage, NoopTokenStorage }
  from '@omnitron-dev/netron-browser';

new AuthenticationClient({ storage: new LocalTokenStorage('myapp:token') });
```

`TokenStorage` 介面包含 `getToken() / setToken() / removeToken() / hasToken()`，以及通用的 `getValue() / setValue() / removeValue()`（用戶端會在儲存權杖的同時，持久化一份序列化的上下文資訊）。`LocalTokenStorage` 與 `SessionTokenStorage` 採用盡力而為（best-effort）策略：儲存寫入失敗（例如無痕瀏覽限制或超出配額）時會靜默忽略，而不會拋出例外。

### 權杖傳輸方式（Bearer / Cookie / 混合模式） {#token-transports-bearer--cookie--hybrid}

權杖如何傳送至伺服器是透過可插拔的 `IClientTokenTransport`（T#176）實作。可透過 `transport` 傳入下列任一種策略：

| 傳輸方式 | 傳送內容 | 選項／用途 |
| --------- | ----- | --- |
| `BearerClientTokenTransport` | `Authorization: Bearer <token>` 標頭（WS 連線則加上 `?token=`） | 預設的 Bearer 權杖模型；接受 `{ headerName?, tokenPrefix?, wsQueryParam? }` |
| `CookieClientTokenTransport` | 不額外傳送標頭——設定 `credentials: 'include'`，讓瀏覽器自動傳送 HttpOnly Cookie | Cookie 模式驗證（需搭配 `NoopTokenStorage`）；接受 `{ credentials? }` |
| `HybridClientTokenTransport` | 兩者皆傳送——Cookie 憑證加上 Bearer 標頭 | 遷移期／雙模式；接受 `{ bearer?, cookie? }` |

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
在 `v0.4.49` 中，`AuthenticationClient` 內建的 `refreshConfig` 與 `logoutConfig` 所發出的 `fetch()` 呼叫**不會**轉傳 `transport` 的 `credentials: 'include'`；且當用戶端未持有 `refreshToken` 時（使用 `NoopTokenStorage` 時必然如此），`refreshToken()` 會立即回傳 `{ success: false, error: 'No refresh token available' }`。在 HttpOnly Cookie 模式下，請透過明確的 `fetch(..., { credentials: 'include' })` 或 RPC 呼叫來執行重新整理與登出，隨後再呼叫 `auth.setAuth(result)` / `auth.clearAuth()`。
:::

## 權杖與結果結構 {#token--result-shapes}

驗證完成後，您需要將 `AuthResult`（即伺服器端驗證任務回傳的資料結構）交給用戶端：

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

若 `!result.success || !result.context`，`setAuth(result)` 會靜默略過不執行任何動作；否則它會從 `metadata.accessToken` 解析存取權杖（若無則依序退回 `metadata.token` 與 `context.metadata.token`），讀取 `metadata.refreshToken`，並使用 `context.token.expiresAt` 來進行主動式重新整理。若僅有單純的權杖（無完整結果物件），請使用 `setToken(token, context?)`：傳入空字串會呼叫 `clearAuth()`；同一使用者的更新會保留既有的 `refreshToken` 與 `sessionId`；而更換使用者或傳入不透明權杖（opaque token）則會捨棄先前的 `refreshToken` 並輪替 `sessionId`。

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

主動式（`autoRefresh` + `refreshThreshold`）可應對時鐘偏移與慢速網路；而被動式的 `auth-error-handler` 中介軟體則能處理請求進行中途才觸發的權杖重新整理。

### 並行請求去重與工作階段隔離 {#concurrent-request-deduplication}

`refreshToken()` 僅在並行呼叫共用**同一個重新整理權杖**時才會將請求合併。若在重新整理進行期間發生登出、工作階段替換（`setAuth` / `clearAuth`）或權杖變更，`AuthenticationClient` 會中止已被取代的 `fetch`，並使舊重新整理流程的呼叫端以 `{ success: false, error: 'Token refresh superseded' }` 解析完成。

每次工作階段轉換都會遞增 `auth.getSessionRevision()`（同一使用者的例行重新整理則會維持修訂版號不變）。`HttpClient`、`WebSocketClient` 與 `createAuthErrorMiddleware` 在分派請求前皆會擷取 `auth:revision`：若在發送前工作階段已變更，呼叫會以 `AbortError`（`'Session changed'`）中止，且來自先前工作階段的過時 `401` 永遠不會清除或重試到較新的工作階段中。

### 監聽驗證範圍變更（`watchAuthScope`） {#watching-auth-scope-changes}

使用 `watchAuthScope(auth, onChange)`（由 `@omnitron-dev/netron-browser` 匯出），即可在實際身分或授權範圍變更時清除應用程式或快取狀態，而不會在同範圍的例行權杖重新整理時誤觸發重設：

```typescript
import { AuthenticationClient, watchAuthScope } from '@omnitron-dev/netron-browser';

const auth = new AuthenticationClient();
const stopWatching = watchAuthScope(auth, () => {
  // Runs when sessionId, userId, roles, permissions, scopes, token
  // type/issuer/audience change, or when tokens are opaque / carry metadata
});
```

`watchAuthScope` 會訂閱 `'authenticated'`、`'unauthenticated'` 與 `'cross-tab-sync'` 事件，比較 `[sessionId, userId, roles, permissions, scopes, token.type, token.issuer, token.audience]`，並在遇到不透明權杖（缺少 `sessionId` 或 `userId`）或非空的 `context.metadata` 時採取保守策略直接觸發。`NetronReactClient` 與 `MultiBackendClient` 會自動接線 `watchAuthScope`。

## 跨分頁同步 {#cross-tab-sync}

啟用 `crossTabSync: { enabled: true }` 後，單一分頁中的登入／登出操作會透過儲存體的 `storage` 事件傳播至其他分頁（用戶端會將一筆紀錄寫入 `crossTabSync.syncKey`）：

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

（可在執行時期透過 `enableCrossTabSync()` / `disableCrossTabSync()` 切換此功能。）收到跨分頁同步事件時，接收端分頁會在從儲存體還原狀態前，先將本地狀態重設為未驗證，並重設閒置計時器。跨分頁驗證同步使用的是 `storage` 事件；另外的多分頁 WebSocket 領導者選舉（leader-election）功能與此無關。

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

當逾時到期時，用戶端會發出 `'inactivity'` 事件、呼叫 `onInactivity`（若有提供），接著執行 `clearAuth()`。您可以在應用程式中訂閱該事件以做出反應：

```typescript
auth.on('inactivity', () => navigate('/sign-in?reason=timeout'));
```

## 事件訂閱 {#event-subscriptions}

使用 `on(event, handler)` 訂閱／使用 `off(event, handler)` 取消訂閱。共有六種事件類型：

```typescript
auth.on('authenticated',   ({ context })      => { /* signed in */ });
auth.on('unauthenticated', ()                 => { /* signed out / cleared */ });
auth.on('token-refreshed', ({ context })      => { /* token rotated */ });
auth.on('error',           ({ error, context })=> { /* refresh/logout failed */ });
auth.on('inactivity',      ({ lastActivity }) => { /* idle timeout */ });
auth.on('cross-tab-sync',  ({ type })         => { /* another tab changed auth */ });
```

## React 整合 {#react-integration}

netron-react 的 `AuthProvider` 封裝了驗證生命週期並提供 `useAuth()`。登入流程會透過 Provider 的 `onLogin` 處理函式執行；元件則呼叫 `login` / `logout`（完整的 Provider API 請參閱 [netron-react 驗證章節](./react.md#authentication)）：

```tsx
import { AuthenticationClient, LocalTokenStorage } from '@omnitron-dev/netron-browser';
import { NetronReactClient, NetronProvider } from '@omnitron-dev/netron-react';
import { AuthProvider, useAuth } from '@omnitron-dev/netron-react/auth';

// Share one AuthenticationClient between NetronReactClient and AuthProvider
// so outgoing RPC calls attach tokens and cache scope clears on auth changes.
const auth = new AuthenticationClient({
  refreshConfig: { endpoint: '/auth/refresh' },
  storage: new LocalTokenStorage(),
  autoRefresh: true,
});
const client = new NetronReactClient({
  url: 'https://api.example.com',
  transport: 'http',
  auth: { client: auth },
});

<NetronProvider client={client}>
  <AuthProvider
    client={auth}
    onLogin={(credentials) => client.invoke('auth', 'signIn', [credentials])}
  >
    <Outlet />
  </AuthProvider>
</NetronProvider>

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

當需要與 `NetronReactClient` 共用驗證狀態，或需設定 `CookieClientTokenTransport`、`HybridClientTokenTransport`、`inactivityConfig` 或 `crossTabSync` 時，請透過 `AuthProvider` 的 `client` 屬性傳入既有的 `AuthenticationClient` 執行個體（`AuthConfig` 僅會轉傳 `storage: 'local' | 'session' | 'memory'`、`autoRefresh`、`refreshThreshold`、`refreshEndpoint` 與 `logoutEndpoint`）。`AuthProvider` 亦接受 `onAuthenticated`、`onLogout` 與 `onError` 回呼函式。來自 `@omnitron-dev/netron-react/auth` 的配套匯出還包含 `useAuthRequired`、`useUser`、`useIsAuthenticated`、`<Show>` 與 `<Hide>`。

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

`<AuthGuard>` 會在已驗證時渲染子元件，否則顯示其 `fallback` 或 `loading` 狀態，同時也接受內建的 RBAC／自訂屬性（`roles`、`allRoles`、`permissions`、`allPermissions`、`authorize`）；`<GuestGuard>` 則為其反向守衛。`<RoleGuard role="…">` 與 `<PermissionGuard permission="…">` 則提供專用的 RBAC 閘道。請注意，`AuthGuard` 與 `GuestGuard` 上的 `redirectTo` 是透過 `window.location.href = redirectTo` 進行導覽（即完整頁面重新載入，而非 SPA 路由器導覽）。

### 角色控制內容 {#role-gated-content}

```tsx
import { useAuth } from '@omnitron-dev/netron-react/auth';

function AdminPanel() {
  const { hasRole } = useAuth();
  if (!hasRole('admin')) return null;
  return <DestructiveOperations />;
}
```

`hasRole(role)` 會檢查上下文中的 `roles`；`hasAnyRole(roles)` / `hasAllRoles(roles)` 則涵蓋陣列判斷的情境。

## 含 2FA 的登入流程 {#sign-in-flow-with-2fa}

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

兩步驟流程能讓 2FA 輸入框在真正需要前不需出現在密碼表單中。（若透過 React 使用，建議優先呼叫 `useAuth().login(values)`——它會執行 Provider 的 `onLogin` 並自動為您呼叫 `setAuth`。）

## 含 WebAuthn／Passkey 的登入流程 {#sign-in-flow-with-webauthn--passkey}

```typescript
const challenge  = await client.invoke('auth', 'getWebAuthnChallenge', [{ email }]);
const credential = await navigator.credentials.get({ publicKey: challenge });
const result     = await client.invoke('auth', 'verifyWebAuthn', [{ credential }]);
auth.setAuth(result);
```

用戶端並不在意驗證來源——無論採用何種驗證方式，`setAuth` 都會以相同的方式儲存結果。

## 程式化存取權杖（進階） {#programmatic-token-access-advanced}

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

使用 `auth.setRefreshToken(token, expiresAt?)` 可直接更新重新整理權杖；在處置用戶端執行個體時，請呼叫 `auth.destroy()` 以卸載其 `window` 儲存體／活動監聽器與計時器。這在需要於 RPC 用戶端之外直接呼叫 `fetch` 的情境（如檔案上傳、第三方 SDK）時相當實用——只需將 `getAuthHeaders()` 與 `getRequestCredentials()` 合併至您的請求中即可。

## 自訂重新整理 {#custom-refresh}

`refreshConfig` 用於塑形重新整理請求——當重新整理並非單純的 `POST { refreshToken }` 時，可使用 `buildBody` / `headers` / `method`：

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

- **預設儲存體為記憶體** —— 預設即具備安全性。僅在需要跨重新整理保留狀態時才選用 `LocalTokenStorage`，並請了解同源下的任何指令碼皆可存取 localStorage 中的權杖（發生 XSS 即代表權杖外洩）。
- **HttpOnly Cookie** 可免疫 XSS 攻擊，但需要 CSRF 防護——請搭配使用 `CookieClientTokenTransport` + `NoopTokenStorage` 以及 `csrf` 中介軟體（`createCsrfMiddleware`）。請擇一模型並貫徹使用。
- **切勿記錄權杖。** 即使在 `debug` 層級亦然。
- **閒置逾時**對於共用／公用電腦至關重要——預設為 30 分鐘；管理介面請將其設定得更短。
- **權杖輪替掛鉤**（`auth.on('token-refreshed', …)`）可用於在安全性儀表板中呈現工作階段輪替狀態。

## 最佳實務 {#best-practices}

- **每個應用程式一個 `AuthenticationClient`**，在任何 RPC
  呼叫觸發之前完成連接。
- **將其附加至傳輸層**（`new HttpClient({ url, auth })`），
  讓權杖自動傳遞；加入 `createAuthErrorMiddleware`
  以在收到 401 時重新整理權杖。
- **使用真實的 `expiresAt`**（透過結果的
  `context.token.expiresAt`），讓 `autoRefresh` 主動觸發，
  而非每個週期都先出現一次失敗的請求。
- **`crossTabSync: { enabled: true }`**，除非你有特定理由
  不這麼做。

## 反模式 {#anti-patterns}

- **同時將權杖儲存在 Cookie 與 localStorage 中。** 請選擇一種
  傳輸模型；混用方式會導致重新整理或清除權杖時發生錯誤。
- **試圖使用 `AuthManager` / `setTokens`。** 這些並不存在——
  正確的用法是 `AuthenticationClient` + `setAuth` / `clearAuth`。

## 延伸閱讀 {#see-also}

- [netron-react 驗證](./react.md#authentication) — React Provider 與守衛
- [中介軟體](./middleware.md) — `createAuthMiddleware`、`createAuthErrorMiddleware`、`createCsrfMiddleware`
- [Cookie 模式驗證](../../auth/index.md) — 封閉式平台的 Cookie 模型
