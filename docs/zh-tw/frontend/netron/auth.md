---
sidebar_position: 7
id: "zh-tw/frontend/netron/auth"
slug: "/zh-tw/docs/frontend/netron/auth"
title: "驗證用戶端"
description: "AuthenticationClient — 權杖儲存、自動重新整理、跨分頁同步、閒置逾時。"
locale: "zh-tw"
canonicalId: "frontend/netron/auth"
canonicalSha256: "6cfb556ff018bfde"
---

# 驗證用戶端 {#auth-client}

:::info
若要了解整個框架的授權模型（權限字串、ABAC、RLS 橋接），請從[驗證與授權](../../auth/index.md)開始閱讀。本頁為瀏覽器端**權杖生命週期**的參考文件。
:::

`AuthenticationClient`（來自 `@omnitron-dev/netron-browser`）負責管理瀏覽器端的驗證狀態：權杖儲存的位置、何時重新整理、如何在分頁之間傳遞登入／登出狀態，以及何時將閒置工作階段設為逾時。

將它掛載至傳輸用戶端（HTTP 或 WebSocket）後，每次 RPC 呼叫都會自動攜帶權杖，並在收到 401 回應時自動觸發重新整理。在 React 應用程式中，它通常會由 netron-react 的 [`AuthProvider`](./react.md#authentication) 進行封裝——但此用戶端亦可獨立運作。

已針對 `packages/netron-browser/src/auth/` 進行驗證。

## 連接配置 {#wiring}

將 `AuthenticationClient` 傳入傳輸用戶端。該用戶端會將權杖附加到每個請求中，而內建的 `auth-error-handler` 中介軟體則會在收到 401 時重新整理並重試請求：

```typescript
import { HttpClient } from '@omnitron-dev/netron-browser';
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

// Refresh-then-retry on 401 (and surface 403 / 429):
client.use(createAuthErrorMiddleware({
  authClient:        auth,
  onSessionExpired:  () => location.assign('/sign-in?reason=expired'),
}));

// On sign-in success (an AuthResult from your authenticate call):
auth.setAuth(result);

// On sign-out:
await auth.logout();   // POSTs logoutConfig.endpoint if set, then clearAuth()
```

> `AuthenticationClient` 才是實際的類別——並不存在 `AuthManager`、`setTokens` 或 `clear()`。請使用 `setAuth()` / `clearAuth()` / `logout()` 以及 `getToken()`。

## 建構函式選項 {#constructor-options}

`new AuthenticationClient(options: AuthOptions)` — 所有欄位皆為選填：

| 選項 | 預設值 | 說明 |
| ---- | ------ | ---- |
| `storage` | `new MemoryTokenStorage()` | `TokenStorage` 執行個體（見下文）。**預設安全（Secure-by-default）** —— 儲存於記憶體中，而非 localStorage。 |
| `storageKey` | `'netron_auth_token'` | 便利選項：若省略 `storage` 但設定了 `storageKey`，則會自動建立 `LocalTokenStorage(storageKey)` |
| `autoRefresh` | `true` | 在權杖過期前排程執行重新整理 |
| `refreshThreshold` | `5 * 60_000` | 在 `expiresAt` 前多少毫秒觸發重新整理 |
| `autoAttach` | `true` | 將權杖附加至送出的請求 |
| `refreshConfig` | — | `{ endpoint, method?, headers?, buildBody? }` |
| `logoutConfig` | — | `{ endpoint, method?, headers?, includeToken? }` |
| `inactivityConfig` | `{ timeout: 30*60_000, events: ['click','keypress','mousemove'] }` | 閒置自動登出設定 |
| `crossTabSync` | `{ enabled: true, syncKey: 'netron_auth_sync' }` | 在分頁之間同步登入／登出狀態 |
| `transport` | — | 權杖傳輸策略（Bearer / Cookie / Hybrid —— 見下文） |

## 儲存後端 {#storage-backends}

`storage` 接收一個 `TokenStorage` **執行個體**（而非字串）。`@omnitron-dev/netron-browser` 內建四種實作：

| 類別 | 保留範圍 | 使用情境 |
| ---- | -------- | -------- |
| `MemoryTokenStorage` | 無（重新載入即清除） | **預設值。**安全性最高；使用者重新載入頁面時須重新驗證 |
| `LocalTokenStorage(key?)` | 關閉分頁與重新載入後仍保留 | 長效工作階段；多數應用程式適用 |
| `SessionTokenStorage(key?)` | 關閉分頁即清除（依分頁隔離） | 「取消勾選記住我」的情境 |
| `NoopTokenStorage` | — | Cookie 模式 —— 由瀏覽器持有 HttpOnly cookie，用戶端不儲存任何資料 |

```typescript
import { LocalTokenStorage, MemoryTokenStorage, NoopTokenStorage }
  from '@omnitron-dev/netron-browser';

new AuthenticationClient({ storage: new LocalTokenStorage('myapp:token') });
```

`TokenStorage` 介面提供 `getToken() / setToken() / removeToken() / hasToken()`，以及通用的 `getValue() / setValue() / removeValue()`（用戶端會在權杖旁一併持久化序列化後的情境物件）。

### 權杖傳輸策略（Bearer / Cookie / Hybrid） {#token-transports-bearer--cookie--hybrid}

權杖送達伺服器的方式由可插拔的 `IClientTokenTransport`（T#176）決定。請將其中一個實作作為 `transport` 傳入：

| 傳輸方式 | 傳送內容 | 用途 |
| -------- | -------- | ---- |
| `BearerClientTokenTransport` | `Authorization: Bearer <token>` 標頭（於 WS 上附加 `?token=`） | 預設的 Bearer 權杖模型 |
| `CookieClientTokenTransport` | 不傳送額外權杖 —— 設定 `credentials: 'include'` 讓瀏覽器自動帶上 HttpOnly cookie | Cookie 模式驗證（搭配 `NoopTokenStorage` 使用） |
| `HybridClientTokenTransport` | 兩者皆送 —— cookie 憑證與 Bearer 標頭 | 系統移轉／雙模式過渡 |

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

完成驗證後，請將 `AuthResult`（伺服器驗證任務所回傳的資料結構）交給用戶端：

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

`setAuth(result)` 會從 `metadata.accessToken` 讀取存取權杖、從 `metadata.refreshToken` 讀取重新整理權杖，並使用 `context.token.expiresAt` 進行主動重新整理。若僅有純權杖（無完整結果物件），請使用 `setToken(token, context?)`。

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

主動機制（`autoRefresh` + `refreshThreshold`）可應對時鐘偏移與網路延遲；而被動的 `auth-error-handler` 中介軟體則能處理請求進行中途才觸發的權杖更新。

### 並行請求去重 {#concurrent-request-deduplication}

`refreshToken()` 會透過單一共用的 `refreshPromise` 合併並行呼叫 —— 當多個請求同時收到 401 時，它們會共用同一筆重新整理呼叫，而不會全部重複打向端點。

## 跨分頁同步 {#cross-tab-sync}

當設定 `crossTabSync: { enabled: true }` 時，某個分頁中的登入／登出動作會透過 storage 的 `storage` 事件傳遞至其他分頁（用戶端會將一筆紀錄寫入 `crossTabSync.syncKey`）：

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

（可使用 `enableCrossTabSync()` / `disableCrossTabSync()` 在執行時期切換開關。）跨分頁驗證同步使用的是 `storage` 事件；這與另一項獨立的多分頁 WebSocket 領導者選舉（leader-election）功能無關。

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

當逾時時間到期時，用戶端會發出 `'inactivity'` 事件、呼叫 `onInactivity`（若有提供），接著執行 `clearAuth()`。可在應用程式中訂閱此事件以做出回應：

```typescript
auth.on('inactivity', () => navigate('/sign-in?reason=timeout'));
```

## 事件訂閱 {#event-subscriptions}

使用 `on(event, handler)` 訂閱事件，並使用 `off(event, handler)` 取消訂閱。共有六種事件類型：

```typescript
auth.on('authenticated',   ({ context })      => { /* signed in */ });
auth.on('unauthenticated', ()                 => { /* signed out / cleared */ });
auth.on('token-refreshed', ({ context })      => { /* token rotated */ });
auth.on('error',           ({ error, context })=> { /* refresh/logout failed */ });
auth.on('inactivity',      ({ lastActivity }) => { /* idle timeout */ });
auth.on('cross-tab-sync',  ({ type })         => { /* another tab changed auth */ });
```

## React 整合 {#react-integration}

netron-react 的 `AuthProvider` 封裝了驗證生命週期並提供 `useAuth()`。登入流程透過 Provider 的 `onLogin` 處理函式執行；元件則呼叫 `login` / `logout`（完整 Provider API 請參閱 [netron-react 驗證章節](./react.md#authentication)）：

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

`<AuthGuard>` 會在通過驗證時渲染子元件，否則渲染其 `fallback`（並可設定 `redirectTo`）；`<GuestGuard>` 則為其反向守衛。`<RoleGuard role="…">` / `<PermissionGuard permission="…">` 則依據 RBAC 進行閘控。

### 角色閘控內容 {#role-gated-content}

```tsx
import { useAuth } from '@omnitron-dev/netron-react/auth';

function AdminPanel() {
  const { hasRole } = useAuth();
  if (!hasRole('admin')) return null;
  return <DestructiveOperations />;
}
```

`hasRole(role)` 會檢查情境中的 `roles`；`hasAnyRole(roles)` / `hasAllRoles(roles)` 則用於處理角色陣列的情境。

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

兩階段流程能避免在密碼表單中過早顯示 2FA 輸入欄位，直到實際需要時再呈現。（若透過 React 使用，建議優先使用 `useAuth().login(values)` —— 它會自動執行 Provider 的 `onLogin` 並為您呼叫 `setAuth`。）

## 含 WebAuthn / 通行金鑰的登入流程 {#sign-in-flow-with-webauthn--passkey}

```typescript
const challenge  = await client.invoke('auth', 'getWebAuthnChallenge', [{ email }]);
const credential = await navigator.credentials.get({ publicKey: challenge });
const result     = await client.invoke('auth', 'verifyWebAuthn', [{ credential }]);
auth.setAuth(result);
```

用戶端並不關心權杖來源 —— 無論採用何種驗證方式，`setAuth` 都會以相同方式儲存結果。

## 程式化權杖存取（進階） {#programmatic-token-access-advanced}

```typescript
const token   = auth.getToken();              // string | undefined (synchronous)
const isAuth  = auth.isAuthenticated();
const context = auth.getContext();            // AuthContext | undefined (userId, roles, …)
const session = auth.getSessionMetadata();    // { sessionId, loginTime, … } | undefined
const headers = auth.getAuthHeaders();        // e.g. { Authorization: 'Bearer …' }
```

這在 RPC 用戶端之外直接呼叫 `fetch`（例如檔案上傳、第三方 SDK）時非常實用 —— 只需將 `getAuthHeaders()` 合併至請求標頭即可。

## 自訂重新整理 {#custom-refresh}

`refreshConfig` 用於設定重新整理請求的格式 —— 當重新整理端點不是單純的 `POST { refreshToken }` 時，可使用 `buildBody` / `headers` / `method`：

```typescript
new AuthenticationClient({
  refreshConfig: {
    endpoint:  '/auth/refresh',
    method:    'POST',
    headers:   { 'X-CSRF-Token': readCsrfCookie() },
    buildBody: (refreshToken) => JSON.stringify({ refreshToken }),
  },
});
```

## 安全性考量 {#security-considerations}

- **預設儲存機制為記憶體** —— 預設即安全（secure-by-default）。僅在需要跨重新載入保留登入狀態時才選用 `LocalTokenStorage`，並請理解存放在 localStorage 的權杖可被同源（origin）上的任何指令碼存取（發生 XSS 即代表權杖外洩）。
- **HttpOnly cookie** 可免於 XSS 攻擊，但需要 CSRF 防護 —— 請搭配使用 `CookieClientTokenTransport` + `NoopTokenStorage` 以及 `csrf` 中介軟體（`createCsrfMiddleware`）。請選定單一模型並貫徹使用。
- **切勿記錄權杖。** 即使在 `debug` 層級亦然。
- **閒置逾時**對於共用／公用電腦至關重要 —— 預設為 30 分鐘；管理介面請設定更短的時間。
- **權杖輪替掛鉤**（`auth.on('token-refreshed', …)`）可用於在安全性儀表板中呈現工作階段輪替狀態。

## 最佳實踐 {#best-practices}

- **每個應用程式只建立一個 `AuthenticationClient`**，並在任何 RPC 呼叫發出前完成連接配置。
- **將其掛載至傳輸用戶端**（`new HttpClient({ url, auth })`），讓權杖能自動隨請求傳送；並加入 `createAuthErrorMiddleware` 以支援 401 自動重新整理。
- **使用真實的 `expiresAt`**（透過結果中的 `context.token.expiresAt`），讓 `autoRefresh` 能主動觸發更新，而非每個週期都先失敗一次請求。
- **維持 `crossTabSync: { enabled: true }`**，除非您有特定理由需要停用。

## 反模式 {#anti-patterns}

- **同時將權杖儲存在 cookie 與 localStorage 中。** 請選擇單一傳輸模型；混用方式會導致重新整理或清除狀態時產生錯誤。
- **嘗試尋找 `AuthManager` / `setTokens`。** 這些 API 並不存在 —— 請使用 `AuthenticationClient` + `setAuth` / `clearAuth`。

## 延伸閱讀 {#see-also}

- [netron-react 驗證](./react.md#authentication) —— React Provider 與守衛元件
- [中介軟體](./middleware.md) —— `createAuthMiddleware`、`createAuthErrorMiddleware`、`createCsrfMiddleware`
- [Cookie 模式驗證](../../auth/index.md) —— 封閉平台的 Cookie 模型
