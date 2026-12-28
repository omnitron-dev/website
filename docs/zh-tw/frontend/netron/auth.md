---
sidebar_position: 7
id: "zh-tw/frontend/netron/auth"
slug: "/zh-tw/docs/frontend/netron/auth"
title: "驗證用戶端"
description: "AuthenticationClient —— 權杖儲存、自動重新整理、跨分頁同步與閒置逾時。"
locale: "zh-tw"
canonicalId: "frontend/netron/auth"
canonicalSha256: "e097f5be95bfaffe"
---

# 驗證用戶端 {#auth-client}

:::info
關於整個框架的授權模型（權限字串、ABAC、RLS 橋接），請從[驗證與授權](../../auth/index.md)開始閱讀。
本頁為瀏覽器端**權杖生命週期**的參考文件。
:::

`AuthenticationClient`（來自 `@omnitron-dev/netron-browser`）負責管理瀏覽器端的驗證狀態：權杖儲存的位置、何時重新整理、如何在分頁之間傳播登入與登出狀態，以及何時將閒置工作階段逾時登出。

您可以將它附加到傳輸用戶端（HTTP 或 WebSocket），讓每次 RPC 呼叫都攜帶權杖，並在收到 401 時自動觸發重新整理。在 React 應用程式中，它通常會由 netron-react 的 [`AuthProvider`](./react.md#authentication) 包裝——但此用戶端也可獨立運作。

已依 `packages/netron-browser/src/auth/` 驗證。

## 接線設定 {#wiring}

將 `AuthenticationClient` 傳遞給傳輸用戶端。用戶端會在每次請求中附加權杖，且內建的 `auth-error-handler` 中介軟體會在收到 401 時重新整理並重試請求：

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
await auth.logout();   // POSTs logoutConfig.endpoint if set, then clearAuth()
```

> `AuthenticationClient` 才是實際存在的類別——並沒有 `AuthManager`、`setTokens` 或 `clear()`。請使用 `setAuth()` / `clearAuth()` / `logout()` 與 `getToken()`。

## 建構函式選項 {#constructor-options}

`new AuthenticationClient(options: AuthOptions)` —— 所有欄位皆為選填：

| 選項 | 預設值 | 說明 |
| ------ | ------- | ----- |
| `storage` | `new MemoryTokenStorage()` | 一個 `TokenStorage` 執行個體（見下文）。**預設即安全**——使用記憶體，而非 localStorage。 |
| `storageKey` | `'netron_auth_token'` | 便利選項：若省略 `storage` 但設定了 `storageKey`，則會建立一個 `LocalTokenStorage(storageKey)` |
| `autoRefresh` | `true` | 在過期前排程重新整理 |
| `refreshThreshold` | `5 * 60_000` | 在 `expiresAt` 前提前多少毫秒進行重新整理 |
| `autoAttach` | `true` | 將權杖附加到連出請求 |
| `refreshConfig` | — | `{ endpoint, method?, headers?, buildBody? }` |
| `logoutConfig` | — | `{ endpoint, method?, headers?, includeToken? }` |
| `inactivityConfig` | `{ timeout: 30*60_000, events: ['click','keypress','mousemove'] }` | 閒置自動登出 |
| `crossTabSync` | `{ enabled: true, syncKey: 'netron_auth_sync' }` | 跨分頁同步登入與登出狀態 |
| `transport` | — | 權杖傳輸策略（Bearer / Cookie / Hybrid —— 見下文） |

## 儲存後端 {#storage-backends}

`storage` 接受一個 `TokenStorage` **執行個體**（而非字串）。`@omnitron-dev/netron-browser` 隨附四種實作：

| 類別 | 保留範圍 | 使用情境 |
| ----- | -------- | -------- |
| `MemoryTokenStorage` | 不保留（重新載入即清除） | **預設。**最高安全性；使用者重新載入時需重新驗證 |
| `LocalTokenStorage(key?)` | 關閉分頁後與重新載入後皆保留 | 長期有效的工作階段；多數應用程式適用 |
| `SessionTokenStorage(key?)` | 關閉分頁即清除（每個分頁獨立） | 「不記住我」模式 |
| `NoopTokenStorage` | — | Cookie 模式——瀏覽器持有 HttpOnly cookie，用戶端不儲存任何資料 |

```typescript
import { LocalTokenStorage, MemoryTokenStorage, NoopTokenStorage }
  from '@omnitron-dev/netron-browser';

new AuthenticationClient({ storage: new LocalTokenStorage('myapp:token') });
```

`TokenStorage` 介面包含 `getToken() / setToken() / removeToken() / hasToken()`，以及通用的 `getValue() / setValue() / removeValue()`（用戶端會在權杖旁保留序列化後的內容物件）。

### 權杖傳輸方式（Bearer / Cookie / Hybrid） {#token-transports-bearer--cookie--hybrid}

權杖如何傳送至伺服器是由可插拔的 `IClientTokenTransport`（T#176）決定的。請將其中一個傳入 `transport`：

| 傳輸方式 | 傳送內容 | 用途 |
| --------- | ----- | --- |
| `BearerClientTokenTransport` | `Authorization: Bearer <token>` 標頭（於 WS 上另加 `?token=`） | 預設的 Bearer 權杖模型 |
| `CookieClientTokenTransport` | 不額外傳送——設定 `credentials: 'include'` 讓瀏覽器自動送出 HttpOnly cookie | Cookie 模式驗證（搭配 `NoopTokenStorage`） |
| `HybridClientTokenTransport` | 兩者皆送——cookie 憑證與 Bearer 標頭 | 移轉期間 / 雙模式 |

```typescript
import { AuthenticationClient, NoopTokenStorage } from '@omnitron-dev/netron-browser';
import { CookieClientTokenTransport } from '@omnitron-dev/netron-browser';

// HttpOnly-cookie auth: no client-side token, browser sends the cookie.
const auth = new AuthenticationClient({
  storage:   new NoopTokenStorage(),
  transport: new CookieClientTokenTransport(),
});
```

## 權杖與結果結構 {#token--result-shapes}

驗證成功後，您會將一個 `AuthResult`（即伺服器端驗證任務回傳的結構）交給用戶端：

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

`setAuth(result)` 會從 `metadata.accessToken` 讀取存取權杖、從 `metadata.refreshToken` 讀取重新整理權杖，並使用 `context.token.expiresAt` 進行主動重新整理。若僅有純權杖（無完整結果），請使用 `setToken(token, context?)`；呼叫 `setToken` 會捨棄先前所有的重新整理權杖，並在使用者或不透明權杖變更時輪替 `sessionId`。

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

主動重新整理（`autoRefresh` + `refreshThreshold`）可應對時鐘偏差與緩慢網路；被動的 `auth-error-handler` 中介軟體則能處理請求進行中途才觸發重新整理的狀況。

### 並行請求去重與工作階段隔離 {#concurrent-request-deduplication}

`refreshToken()` 僅會在並行呼叫共用**相同的重新整理權杖**時將其合併。若在重新整理進行期間發生登出、工作階段替換（`setAuth` / `clearAuth`）或權杖變更，`AuthenticationClient` 會中止被取代的 `fetch`，並讓舊重新整理的呼叫端以 `{ success: false, error: 'Token refresh superseded' }` 結束。

每次工作階段轉換都會遞增 `auth.getSessionRevision()`（同一使用者的常規重新整理則會維持修訂版號不變）。`HttpClient`、`WebSocketClient` 與 `createAuthErrorMiddleware` 會在分派請求前擷取 `auth:revision`：若工作階段在送出前發生變更，該呼叫會以 `AbortError`（`'Session changed'`）中止，且來自先前工作階段的過時 `401` 絕不會清除或重試進入較新的工作階段。

### 監聽驗證範圍變更（`watchAuthScope`） {#watching-auth-scope-changes}

使用 `watchAuthScope(auth, onChange)`（由 `@omnitron-dev/netron-browser` 匯出），在有效身分或授權範圍變更時清除應用程式或快取狀態，同時避免在同範圍的例行權杖重新整理時重設：

```typescript
import { AuthenticationClient, watchAuthScope } from '@omnitron-dev/netron-browser';

const auth = new AuthenticationClient();
const stopWatching = watchAuthScope(auth, () => {
  // Runs when sessionId, userId, roles, permissions, scopes, token
  // type/issuer/audience change, or when tokens are opaque / carry metadata
});
```

`watchAuthScope` 會訂閱 `'authenticated'`、`'unauthenticated'` 與 `'cross-tab-sync'`，比較 `[sessionId, userId, roles, permissions, scopes, token.type, token.issuer, token.audience]`，並在遇到不透明權杖（缺少 `sessionId` 或 `userId`）或非空的 `context.metadata` 時保守地觸發。`NetronReactClient` 與 `MultiBackendClient` 會自動接線 `watchAuthScope`。

## 跨分頁同步 {#cross-tab-sync}

啟用 `crossTabSync: { enabled: true }` 後，在單一分頁的登入或登出動作會透過儲存體的 `storage` 事件傳播到其他分頁（用戶端會將一筆紀錄寫入 `crossTabSync.syncKey`）：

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

（可於執行時期透過 `enableCrossTabSync()` / `disableCrossTabSync()` 切換。）收到跨分頁同步事件時，接收端分頁會先將本地狀態重設為未驗證，再從儲存體還原並重設閒置計時器。跨分頁驗證同步使用的是 `storage` 事件；與獨立的多分頁 WebSocket 主導者選舉功能無關。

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

當逾時到期時，用戶端會發出 `'inactivity'` 事件、呼叫 `onInactivity`（若有提供），然後執行 `clearAuth()`。可在您的應用程式中訂閱以作出反應：

```typescript
auth.on('inactivity', () => navigate('/sign-in?reason=timeout'));
```

## 事件訂閱 {#event-subscriptions}

使用 `on(event, handler)` 訂閱，並使用 `off(event, handler)` 取消訂閱。共六種事件類型：

```typescript
auth.on('authenticated',   ({ context })      => { /* signed in */ });
auth.on('unauthenticated', ()                 => { /* signed out / cleared */ });
auth.on('token-refreshed', ({ context })      => { /* token rotated */ });
auth.on('error',           ({ error, context })=> { /* refresh/logout failed */ });
auth.on('inactivity',      ({ lastActivity }) => { /* idle timeout */ });
auth.on('cross-tab-sync',  ({ type })         => { /* another tab changed auth */ });
```

## React 整合 {#react-integration}

netron-react 的 `AuthProvider` 封裝了驗證生命週期並提供 `useAuth()`。登入會透過提供者的 `onLogin` 處理函式執行；元件則呼叫 `login` / `logout`（完整的提供者 API 請參閱 [netron-react 驗證章節](./react.md#authentication)）：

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

`useAuth()` 會回傳 `{ isAuthenticated, user, login, logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole, hasAllRoles }`。

### 路由守衛 {#route-guards}

```tsx
import { AuthGuard, GuestGuard } from '@omnitron-dev/netron-react/auth';

<Routes>
  <Route element={<GuestGuard redirectTo="/"><AuthLayout /></GuestGuard>}>
    <Route path="/sign-in" element={<SignInPage />} />
  </Route>
  <Route element={<AuthGuard redirectTo="/sign-in"><DashboardLayout /></AuthGuard>}>
    <Route path="/" element={<Dashboard />} />
  </Route>
</Routes>
```

`<AuthGuard>` 會在已驗證時算繪子元件，否則算繪其 `fallback`（且可設定 `redirectTo`）；`<GuestGuard>` 則為其反向。`<RoleGuard role="…">` / `<PermissionGuard permission="…">` 依據 RBAC 進行存取控制。

### 依角色控制的內容 {#role-gated-content}

```tsx
import { useAuth } from '@omnitron-dev/netron-react/auth';

function AdminPanel() {
  const { hasRole } = useAuth();
  if (!hasRole('admin')) return null;
  return <DestructiveOperations />;
}
```

`hasRole(role)` 會檢查內容中的 `roles`；`hasAnyRole(roles)` / `hasAllRoles(roles)` 則用於陣列判斷情境。

## 含雙重驗證（2FA）的登入流程 {#sign-in-flow-with-2fa}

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

兩步驟流程可將雙重驗證輸入欄位保留在密碼表單之外，直到真正需要時才顯示。（若透過 React，建議使用 `useAuth().login(values)`——它會為您執行提供者的 `onLogin` 並呼叫 `setAuth`。）

## 含 WebAuthn / 通行金鑰的登入流程 {#sign-in-flow-with-webauthn--passkey}

```typescript
const challenge  = await client.invoke('auth', 'getWebAuthnChallenge', [{ email }]);
const credential = await navigator.credentials.get({ publicKey: challenge });
const result     = await client.invoke('auth', 'verifyWebAuthn', [{ credential }]);
auth.setAuth(result);
```

用戶端不在意來源為何——不論採用何種方法，`setAuth` 都會以相同方式儲存結果。

## 程式化存取權杖（進階） {#programmatic-token-access-advanced}

```typescript
const token    = auth.getToken();              // string | undefined (synchronous)
const isAuth   = auth.isAuthenticated();
const revision = auth.getSessionRevision();    // monotonic session counter (stable across same-user refresh)
const context  = auth.getContext();            // AuthContext | undefined (userId, roles, …)
const session  = auth.getSessionMetadata();    // { sessionId, loginTime, … } | undefined
const headers  = auth.getAuthHeaders();        // e.g. { Authorization: 'Bearer …' }
```

適用於在 RPC 用戶端之外直接呼叫 `fetch`（例如檔案上傳、第三方 SDK）——將 `getAuthHeaders()` 合併進您的請求即可。

## 自訂重新整理 {#custom-refresh}

`refreshConfig` 用於塑形重新整理請求——當重新整理不是單純的 `POST { refreshToken }` 時，請使用 `buildBody` / `headers` / `method`：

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

- **預設儲存為記憶體**——預設即安全。僅在需要跨越重新載入保留狀態時才選用 `LocalTokenStorage`，並請了解同來源上的任何指令碼皆可讀取 localStorage 中的權杖（XSS 即代表權杖外洩）。
- **HttpOnly cookie** 可免疫 XSS，但需要 CSRF 防護——請使用 `CookieClientTokenTransport` + `NoopTokenStorage` 並搭配 `csrf` 中介軟體（`createCsrfMiddleware`）。請選定一種模型並貫徹使用。
- **切勿記錄權杖。** 即使在 `debug` 層級也不可記錄。
- **閒置逾時**對於共用或公共電腦至關重要——預設為 30 分鐘；管理介面請設定較短的時間。
- **權杖輪替勾點**（`auth.on('token-refreshed', …)`）可在安全性儀表板中呈現工作階段輪替狀態。

## 最佳實務 {#best-practices}

- **每個應用程式只建立一個 `AuthenticationClient`**，並在發出任何 RPC 呼叫前完成接線。
- **將它附加到傳輸層**（`new HttpClient({ url, auth })`），讓權杖自動流動；並加上 `createAuthErrorMiddleware` 以在 401 時重新整理。
- **使用真實的 `expiresAt`**（透過結果中的 `context.token.expiresAt`），使 `autoRefresh` 能在到期前主動觸發，而非每個週期都先失敗一次請求。
- **啟用 `crossTabSync: { enabled: true }`**，除非您有明確的理由停用。

## 反模式 {#anti-patterns}

- **同時將權杖儲存在 cookie 與 localStorage 中。** 請選擇單一傳輸模型；混合做法會導致重新整理與清除時出現臭蟲。
- **嘗試尋找 `AuthManager` / `setTokens`。** 這些並不存在——正確的是 `AuthenticationClient` + `setAuth` / `clearAuth`。

## 延伸閱讀 {#see-also}

- [netron-react 驗證](./react.md#authentication) —— React 提供者與守衛元件
- [中介軟體](./middleware.md) —— `createAuthMiddleware`、`createAuthErrorMiddleware`、`createCsrfMiddleware`
- [Cookie 模式驗證](../../auth/index.md) —— 封閉式平台的 cookie 模型
