---
sidebar_position: 7
id: "vi/frontend/netron/auth"
slug: "/vi/docs/frontend/netron/auth"
title: "Client xác thực"
description: "AuthenticationClient — lưu trữ token, tự động làm mới, đồng bộ giữa các tab, hết thời gian không hoạt động."
locale: "vi"
canonicalId: "frontend/netron/auth"
canonicalSha256: "ac2e09d3fc88d51f"
---

# Client xác thực {#auth-client}

:::info
Đối với mô hình phân quyền trên toàn framework (chuỗi quyền,
ABAC, cầu nối RLS), hãy bắt đầu từ [Xác thực & Phân quyền](../../auth/index.md).
Trang này là tài liệu tham chiếu về **vòng đời token** phía trình duyệt.
:::

`AuthenticationClient` (từ `@omnitron-dev/netron-browser`)
quản lý trạng thái xác thực phía trình duyệt: nơi lưu trữ token,
thời điểm làm mới, cách lan truyền đăng nhập/đăng xuất giữa các tab và
thời điểm kết thúc phiên không hoạt động.

Bạn gắn nó vào một transport client (HTTP hoặc WebSocket) để mọi
lời gọi RPC đều mang theo token, và quá trình làm mới tự động kích hoạt khi
gặp lỗi 401. Trong các ứng dụng React, nó thường được bọc bởi
[`AuthProvider`](./react.md#authentication) của netron-react — nhưng client
vẫn hoạt động độc lập.

Đã kiểm chứng đối chiếu với `packages/netron-browser/src/auth/`.

## Kết nối {#wiring}

Truyền một `AuthenticationClient` vào transport client. Client
sẽ đính kèm token vào mọi yêu cầu và middleware tích hợp sẵn
`auth-error-handler` sẽ làm mới + thử lại khi gặp mã 401:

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

> `AuthenticationClient` là lớp thực tế — không có
> `AuthManager`, không có `setTokens`, không có `clear()`. Hãy sử dụng `setAuth()` /
> `clearAuth()` / `logout()` và `getToken()`.

## Tùy chọn hàm khởi tạo {#constructor-options}

`new AuthenticationClient(options: AuthOptions)` — mọi trường đều không bắt buộc:

| Tùy chọn | Mặc định | Ghi chú |
| -------- | -------- | ------- |
| `storage` | `new MemoryTokenStorage()` | Một thực thể `TokenStorage` (xem bên dưới). **Bảo mật theo mặc định** — lưu trong bộ nhớ, không phải localStorage. |
| `storageKey` | `'netron_auth_token'` | Tiện ích: nếu bỏ qua `storage` nhưng đặt `storageKey`, một `LocalTokenStorage(storageKey)` sẽ được tạo |
| `autoRefresh` | `true` | Lên lịch làm mới trước khi hết hạn |
| `refreshThreshold` | `5 * 60_000` | Làm mới trước `expiresAt` từng này ms |
| `autoAttach` | `true` | Đính kèm token vào các yêu cầu gửi đi |
| `refreshConfig` | — | `{ endpoint, method?, headers?, buildBody? }` |
| `logoutConfig` | — | `{ endpoint, method?, headers?, includeToken? }` |
| `inactivityConfig` | `{ timeout: 30*60_000, events: ['click','keypress','mousemove'] }` | Tự động đăng xuất khi không hoạt động |
| `crossTabSync` | `{ enabled: true, syncKey: 'netron_auth_sync' }` | Đồng bộ đăng nhập/đăng xuất giữa các tab |
| `transport` | — | Chiến lược truyền token (Bearer / Cookie / Hybrid — xem bên dưới) |

## Backend lưu trữ {#storage-backends}

`storage` nhận một **thực thể** `TokenStorage` (không phải chuỗi).
Bốn triển khai được cung cấp từ `@omnitron-dev/netron-browser`:

| Lớp | Tồn tại qua | Trường hợp sử dụng |
| --- | ----------- | ------------------ |
| `MemoryTokenStorage` | không (tải lại trang sẽ xóa) | **Mặc định.** Bảo mật cao nhất; người dùng xác thực lại khi tải lại trang |
| `LocalTokenStorage(key?)` | đóng tab + tải lại trang | Phiên dài hạn; hầu hết ứng dụng |
| `SessionTokenStorage(key?)` | đóng tab (theo từng tab) | Khi tắt "Ghi nhớ đăng nhập" |
| `NoopTokenStorage` | — | Chế độ cookie — trình duyệt giữ cookie HttpOnly, không lưu gì ở phía client |

```typescript
import { LocalTokenStorage, MemoryTokenStorage, NoopTokenStorage }
  from '@omnitron-dev/netron-browser';

new AuthenticationClient({ storage: new LocalTokenStorage('myapp:token') });
```

Giao diện `TokenStorage` gồm `getToken() / setToken() /
removeToken() / hasToken()` cùng các phương thức tổng quát `getValue() / setValue()
/ removeValue()` (client lưu bền vững một ngữ cảnh đã tuần tự hóa
cùng với token). `LocalTokenStorage` và `SessionTokenStorage` hoạt động theo cơ chế
cố gắng tối đa (best-effort): lỗi ghi bộ nhớ (như giới hạn của chế độ duyệt web riêng tư hoặc
vượt quá hạn mức) được bỏ qua âm thầm thay vì ném ngoại lệ.

### Cơ chế truyền token (Bearer / Cookie / Hybrid) {#token-transports-bearer--cookie--hybrid}

Cách token được gửi tới máy chủ thông qua một `IClientTokenTransport`
có thể thay thế linh hoạt (T#176). Truyền một thực thể vào `transport`:

| Transport | Gửi đi | Tùy chọn / Cách dùng |
| --------- | ------ | -------------------- |
| `BearerClientTokenTransport` | Header `Authorization: Bearer <token>` (+ `?token=` trên WS) | Mô hình bearer-token mặc định; nhận `{ headerName?, tokenPrefix?, wsQueryParam? }` |
| `CookieClientTokenTransport` | không gửi gì — đặt `credentials: 'include'` để trình duyệt gửi cookie HttpOnly | Xác thực chế độ cookie (kết hợp với `NoopTokenStorage`); nhận `{ credentials? }` |
| `HybridClientTokenTransport` | cả hai — thông tin xác thực cookie + header bearer | Chuyển đổi / chế độ kép; nhận `{ bearer?, cookie? }` |

```typescript
import { AuthenticationClient, NoopTokenStorage } from '@omnitron-dev/netron-browser';
import { CookieClientTokenTransport } from '@omnitron-dev/netron-browser';

// HttpOnly-cookie auth: no client-side token, browser sends the cookie.
const auth = new AuthenticationClient({
  storage:   new NoopTokenStorage(),
  transport: new CookieClientTokenTransport(),
});
```

:::warning{title="Lưu ý về làm mới và đăng xuất ở chế độ cookie"}
Trong `v0.4.51`, các lời gọi `fetch()` tích hợp sẵn của `refreshConfig` và `logoutConfig`
trong `AuthenticationClient` **không** chuyển tiếp `credentials: 'include'` của `transport`, và
`refreshToken()` trả về ngay `{ success: false, error: 'No refresh token available' }`
khi không có `refreshToken` nào được giữ ở phía client (điều này luôn xảy ra với
`NoopTokenStorage`). Ở chế độ cookie HttpOnly, hãy thực hiện làm mới và đăng xuất thông qua
một lời gọi `fetch(..., { credentials: 'include' })` hoặc RPC tường minh, sau đó gọi
`auth.setAuth(result)` / `auth.clearAuth()`.
:::

## Cấu trúc token và kết quả {#token--result-shapes}

Sau khi xác thực, bạn truyền cho client một `AuthResult` (cấu trúc
mà tác vụ authenticate trên máy chủ của bạn trả về):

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

`setAuth(result)` sẽ âm thầm không làm gì nếu `!result.success || !result.context`;
ngược lại nó lấy access token từ `metadata.accessToken`, dự phòng sang
`metadata.token` và `context.metadata.token`, đọc `metadata.refreshToken`,
và dùng `context.token.expiresAt` để làm mới chủ động. Đối với token thuần túy (không có
kết quả đầy đủ), hãy dùng `setToken(token, context?)`: truyền vào chuỗi rỗng sẽ gọi
`clearAuth()`, cập nhật cùng một người dùng sẽ giữ nguyên `refreshToken` và
`sessionId` hiện có, còn thay đổi người dùng hoặc token mờ (opaque token) sẽ hủy bỏ
`refreshToken` trước đó và xoay vòng `sessionId`.

## Luồng tự động làm mới {#auto-refresh-flow}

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

Cơ chế chủ động (`autoRefresh` + `refreshThreshold`) xử lý độ lệch đồng hồ
và mạng chậm; middleware phản ứng `auth-error-handler`
xử lý trường hợp cần làm mới phát sinh ngay giữa một yêu cầu.

### Gộp yêu cầu đồng thời và cô lập phiên {#concurrent-request-deduplication}

`refreshToken()` chỉ gộp các lời gọi đồng thời khi chúng dùng chung **cùng một
refresh token**. Nếu đăng xuất, thay thế phiên (`setAuth` / `clearAuth`), hoặc thay đổi
token xảy ra trong khi một lượt làm mới đang thực thi, `AuthenticationClient` sẽ hủy
lời gọi `fetch` đã bị thay thế và giải quyết các lời gọi làm mới cũ với
`{ success: false, error: 'Token refresh superseded' }`.

Mỗi lần chuyển đổi phiên sẽ tăng `auth.getSessionRevision()` (các lượt làm mới thông thường
của cùng một người dùng giữ nguyên giá trị revision). `HttpClient`, `WebSocketClient`,
và `createAuthErrorMiddleware` ghi nhận `auth:revision` trước khi gửi một
yêu cầu: nếu phiên thay đổi trước khi gửi, lời gọi sẽ hủy với một
`AbortError` (`'Session changed'`), và một phản hồi `401` cũ từ phiên trước
sẽ không bao giờ xóa hoặc thử lại vào phiên mới hơn.

### Theo dõi thay đổi phạm vi xác thực (`watchAuthScope`) {#watching-auth-scope-changes}

Sử dụng `watchAuthScope(auth, onChange)` (được export từ
`@omnitron-dev/netron-browser`) để xóa trạng thái ứng dụng hoặc bộ nhớ đệm khi
danh tính hiệu lực hoặc phạm vi cấp quyền thay đổi mà không đặt lại trong các lần làm mới
token thông thường có cùng phạm vi:

```typescript
import { AuthenticationClient, watchAuthScope } from '@omnitron-dev/netron-browser';

const auth = new AuthenticationClient();
const stopWatching = watchAuthScope(auth, () => {
  // Runs when sessionId, userId, roles, permissions, scopes, token
  // type/issuer/audience change, or when tokens are opaque / carry metadata
});
```

`watchAuthScope` đăng ký theo dõi `'authenticated'`, `'unauthenticated'`, và
`'cross-tab-sync'`, so sánh `[sessionId, userId, roles, permissions, scopes,
token.type, token.issuer, token.audience]`, và kích hoạt một cách thận trọng đối với
token mờ (thiếu `sessionId` hoặc `userId`) hoặc `context.metadata` không rỗng.
`NetronReactClient` và `MultiBackendClient` tự động kết nối `watchAuthScope`.

## Đồng bộ giữa các tab {#cross-tab-sync}

Với `crossTabSync: { enabled: true }`, việc đăng nhập / đăng xuất ở một
tab sẽ lan truyền sang các tab khác thông qua sự kiện `storage` của bộ nhớ lưu trữ
(client ghi một bản ghi vào `crossTabSync.syncKey`):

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

(`enableCrossTabSync()` / `disableCrossTabSync()` bật/tắt tính năng này tại
thời điểm chạy.) Khi có sự kiện đồng bộ giữa các tab, tab nhận sẽ đặt lại trạng thái cục bộ về
chưa xác thực trước khi khôi phục từ bộ nhớ lưu trữ và đặt lại bộ đếm không hoạt động.
Đồng bộ xác thực giữa các tab sử dụng các sự kiện `storage`; tính năng bầu chọn leader
WebSocket đa tab tách biệt không liên quan tới cơ chế này.

## Hết thời gian không hoạt động {#inactivity-timeout}

```typescript
new AuthenticationClient({
  inactivityConfig: {
    timeout: 30 * 60_000,
    events:  ['click', 'keypress', 'mousemove'],   // activity resets the timer
    onInactivity: () => { /* optional callback */ },
  },
});
```

Khi hết thời gian chờ, client phát sự kiện `'inactivity'`, gọi
`onInactivity` (nếu có), rồi gọi `clearAuth()`. Đăng ký để phản hồi
trong ứng dụng của bạn:

```typescript
auth.on('inactivity', () => navigate('/sign-in?reason=timeout'));
```

## Đăng ký sự kiện {#event-subscriptions}

Đăng ký bằng `on(event, handler)` / hủy đăng ký bằng
`off(event, handler)`. Sáu loại sự kiện:

```typescript
auth.on('authenticated',   ({ context })      => { /* signed in */ });
auth.on('unauthenticated', ()                 => { /* signed out / cleared */ });
auth.on('token-refreshed', ({ context })      => { /* token rotated */ });
auth.on('error',           ({ error, context })=> { /* refresh/logout failed */ });
auth.on('inactivity',      ({ lastActivity }) => { /* idle timeout */ });
auth.on('cross-tab-sync',  ({ type })         => { /* another tab changed auth */ });
```

## Tích hợp React {#react-integration}

`AuthProvider` của netron-react bọc vòng đời xác thực và
cung cấp `useAuth()`. Việc đăng nhập chạy qua hàm xử lý
`onLogin` của provider; các component gọi `login` / `logout` (xem
[mục xác thực netron-react](./react.md#authentication) để biết đầy đủ
API của provider):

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

`useAuth()` trả về `{ isAuthenticated, isLoading, user, token, error, login,
logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole,
hasAllRoles }`.

Truyền một `AuthenticationClient` có sẵn qua prop `client` của `AuthProvider` khi
chia sẻ xác thực với `NetronReactClient` hoặc khi cấu hình
`CookieClientTokenTransport`, `HybridClientTokenTransport`, `inactivityConfig`,
hay `crossTabSync` (`AuthConfig` chỉ chuyển tiếp `storage: 'local' | 'session' | 'memory'`,
`autoRefresh`, `refreshThreshold`, `refreshEndpoint`, và `logoutEndpoint`).
`AuthProvider` cũng nhận các callback `onAuthenticated`, `onLogout`, và `onError`.
Các export đi kèm từ `@omnitron-dev/netron-react/auth` bao gồm
`useAuthRequired`, `useUser`, `useIsAuthenticated`, `<Show>`, và `<Hide>`.

### Bộ bảo vệ route {#route-guards}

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

`<AuthGuard>` render các component con khi đã xác thực, ngược lại sẽ render trạng thái `fallback` hoặc
`loading`, đồng thời chấp nhận các prop RBAC/tùy chỉnh tích hợp sẵn (`roles`,
`allRoles`, `permissions`, `allPermissions`, `authorize`); `<GuestGuard>` là
ngược lại. `<RoleGuard role="…">` và `<PermissionGuard permission="…">`
cung cấp các cổng RBAC chuyên biệt. Lưu ý rằng `redirectTo` trên `AuthGuard` và
`GuestGuard` điều hướng thông qua `window.location.href = redirectTo` (tải lại toàn bộ
trang thay vì điều hướng bằng SPA router).

### Nội dung phân quyền theo vai trò {#role-gated-content}

```tsx
import { useAuth } from '@omnitron-dev/netron-react/auth';

function AdminPanel() {
  const { hasRole } = useAuth();
  if (!hasRole('admin')) return null;
  return <DestructiveOperations />;
}
```

`hasRole(role)` kiểm tra `roles` trong ngữ cảnh; `hasAnyRole(roles)`
/ `hasAllRoles(roles)` xử lý các trường hợp mảng.

## Luồng đăng nhập với 2FA {#sign-in-flow-with-2fa}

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

Luồng hai bước giữ ô nhập 2FA tách khỏi biểu mẫu mật khẩu
cho đến khi cần thiết. (Qua React, nên ưu tiên `useAuth().login(values)` —
hàm này chạy `onLogin` của provider và tự động gọi `setAuth` cho bạn.)

## Luồng đăng nhập với WebAuthn / passkey {#sign-in-flow-with-webauthn--passkey}

```typescript
const challenge  = await client.invoke('auth', 'getWebAuthnChallenge', [{ email }]);
const credential = await navigator.credentials.get({ publicKey: challenge });
const result     = await client.invoke('auth', 'verifyWebAuthn', [{ credential }]);
auth.setAuth(result);
```

Client không quan tâm đến nguồn gốc — `setAuth` lưu trữ
kết quả theo cùng một cách bất kể phương thức đăng nhập nào.

## Truy cập token theo lập trình (nâng cao) {#programmatic-token-access-advanced}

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

Dùng `auth.setRefreshToken(token, expiresAt?)` để cập nhật trực tiếp một refresh
token, và gọi `auth.destroy()` khi hủy bỏ một thực thể client để gỡ bỏ
các trình lắng nghe `window` storage/activity và bộ định thời của nó. Hữu ích cho các lời gọi `fetch`
trực tiếp bên ngoài RPC client (tải tệp lên, SDK bên thứ ba) — gộp
`getAuthHeaders()` và `getRequestCredentials()` vào yêu cầu của bạn.

## Làm mới tùy chỉnh {#custom-refresh}

`refreshConfig` định hình yêu cầu làm mới — dùng `buildBody` /
`headers` / `method` khi việc làm mới không phải là một yêu cầu
`POST { refreshToken }` đơn thuần:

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

## Lưu ý bảo mật {#security-considerations}

- **Bộ nhớ lưu trữ mặc định là memory** — bảo mật theo mặc định. Chỉ chọn
  `LocalTokenStorage` khi bạn cần duy trì trạng thái qua các lần tải lại
  trang, và hiểu rằng token trong localStorage có thể bị truy cập
  bởi bất kỳ script nào trên cùng origin (XSS = lộ token).
- **Cookie HttpOnly** miễn nhiễm với XSS nhưng cần cơ chế chống
  CSRF — dùng `CookieClientTokenTransport` + `NoopTokenStorage`
  và middleware `csrf` (`createCsrfMiddleware`). Chọn một
  mô hình và tuân thủ nhất quán.
- **Không ghi log token.** Ngay cả ở mức `debug`.
- **Thời gian hết hạn khi không hoạt động** rất quan trọng đối với máy tính dùng chung / công cộng —
  mặc định 30 phút; hãy giữ ngắn hơn cho các giao diện quản trị.
- **Các hook xoay vòng token** (`auth.on('token-refreshed', …)`) có thể
  hiển thị sự kiện xoay vòng phiên trên bảng điều khiển bảo mật.

## Thực hành tốt nhất {#best-practices}

- **Một `AuthenticationClient` cho mỗi ứng dụng**, được kết nối trước khi bất kỳ lệnh gọi RPC nào được thực thi.
- **Gắn nó vào lớp truyền tải** (`new HttpClient({ url, auth })`) để token được truyền tự động; thêm `createAuthErrorMiddleware` để tự động làm mới khi gặp lỗi 401.
- **Sử dụng giá trị `expiresAt` thực tế** (thông qua `context.token.expiresAt` của kết quả) để `autoRefresh` kích hoạt chủ động thay vì phải chịu một yêu cầu thất bại trong mỗi chu kỳ.
- **`crossTabSync: { enabled: true }`** trừ khi bạn có lý do cụ thể để không bật.

## Các mẫu cần tránh {#anti-patterns}

- **Lưu token ở cả cookie và localStorage.** Hãy chọn một mô hình truyền tải duy nhất; việc trộn lẫn cả hai cách sẽ gây ra lỗi khi làm mới hoặc xóa token.
- **Tìm dùng `AuthManager` / `setTokens`.** Những thành phần này không tồn tại — thay vào đó hãy dùng `AuthenticationClient` + `setAuth` / `clearAuth`.

## Xem thêm {#see-also}

- [Xác thực với netron-react](./react.md#authentication) — React provider + các guard
- [Middleware](./middleware.md) — `createAuthMiddleware`, `createAuthErrorMiddleware`, `createCsrfMiddleware`
- [Xác thực chế độ cookie](../../auth/index.md) — mô hình cookie cho nền tảng đóng
