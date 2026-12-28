---
sidebar_position: 7
id: "vi/frontend/netron/auth"
slug: "/vi/docs/frontend/netron/auth"
title: "Client xác thực"
description: "AuthenticationClient — lưu trữ token, tự động làm mới, đồng bộ giữa các tab, thời gian chờ không hoạt động."
locale: "vi"
canonicalId: "frontend/netron/auth"
canonicalSha256: "e097f5be95bfaffe"
---

# Client xác thực {#auth-client}

:::info
Đối với mô hình phân quyền trên toàn framework (chuỗi quyền,
ABAC, cầu nối RLS), hãy bắt đầu tại [Xác thực & Phân quyền](../../auth/index.md).
Trang này là tài liệu tham chiếu về **vòng đời token** ở phía trình duyệt.
:::

`AuthenticationClient` (từ `@omnitron-dev/netron-browser`)
quản lý trạng thái xác thực phía trình duyệt: nơi lưu trữ token,
thời điểm làm mới, cách lan truyền trạng thái đăng nhập/đăng xuất giữa các tab, và
thời điểm hết hạn phiên khi không hoạt động.

Bạn gắn nó vào một transport client (HTTP hoặc WebSocket) để mọi
lệnh gọi RPC đều mang theo token, và quá trình làm mới tự động kích hoạt khi
gặp lỗi 401. Trong các ứng dụng React, nó thường được bọc bởi
[`AuthProvider`](./react.md#authentication) của netron-react — nhưng client này
vẫn hoạt động độc lập.

Đã xác minh đối chiếu với `packages/netron-browser/src/auth/`.

## Kết nối và cấu hình {#wiring}

Truyền một `AuthenticationClient` vào transport client. Client
sẽ đính kèm token vào mọi request và middleware tích hợp sẵn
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
await auth.logout();   // POSTs logoutConfig.endpoint if set, then clearAuth()
```

> `AuthenticationClient` là lớp thực tế — không có
> `AuthManager`, không có `setTokens`, không có `clear()`. Hãy dùng `setAuth()` /
> `clearAuth()` / `logout()` và `getToken()`.

## Tùy chọn hàm khởi tạo {#constructor-options}

`new AuthenticationClient(options: AuthOptions)` — mọi trường đều là tùy chọn:

| Tùy chọn | Mặc định | Ghi chú |
| -------- | -------- | ------- |
| `storage` | `new MemoryTokenStorage()` | Một thực thể `TokenStorage` (xem bên dưới). **Bảo mật theo mặc định** — lưu trong bộ nhớ, không dùng localStorage. |
| `storageKey` | `'netron_auth_token'` | Tiện ích: nếu bỏ qua `storage` nhưng thiết lập `storageKey`, một `LocalTokenStorage(storageKey)` sẽ được tạo |
| `autoRefresh` | `true` | Lên lịch làm mới trước khi hết hạn |
| `refreshThreshold` | `5 * 60_000` | Làm mới trước `expiresAt` số mili-giây này |
| `autoAttach` | `true` | Đính kèm token vào các request gửi đi |
| `refreshConfig` | — | `{ endpoint, method?, headers?, buildBody? }` |
| `logoutConfig` | — | `{ endpoint, method?, headers?, includeToken? }` |
| `inactivityConfig` | `{ timeout: 30*60_000, events: ['click','keypress','mousemove'] }` | Tự động đăng xuất khi nhàn rỗi |
| `crossTabSync` | `{ enabled: true, syncKey: 'netron_auth_sync' }` | Đồng bộ đăng nhập/đăng xuất giữa các tab |
| `transport` | — | Chiến lược truyền tải token (Bearer / Cookie / Hybrid — xem bên dưới) |

## Các backend lưu trữ {#storage-backends}

`storage` nhận vào một **thực thể** `TokenStorage` (không phải chuỗi).
Bốn triển khai được cung cấp sẵn từ `@omnitron-dev/netron-browser`:

| Lớp | Tồn tại qua | Trường hợp sử dụng |
| --- | ----------- | ------------------ |
| `MemoryTokenStorage` | không gì cả (tải lại trang sẽ xóa) | **Mặc định.** Bảo mật cao nhất; người dùng xác thực lại khi tải lại trang |
| `LocalTokenStorage(key?)` | đóng tab + tải lại trang | Phiên dài hạn; hầu hết các ứng dụng |
| `SessionTokenStorage(key?)` | đóng tab (theo từng tab) | Tắt "Ghi nhớ đăng nhập" |
| `NoopTokenStorage` | — | Chế độ cookie — trình duyệt giữ cookie HttpOnly, không lưu gì ở phía client |

```typescript
import { LocalTokenStorage, MemoryTokenStorage, NoopTokenStorage }
  from '@omnitron-dev/netron-browser';

new AuthenticationClient({ storage: new LocalTokenStorage('myapp:token') });
```

Giao diện `TokenStorage` gồm `getToken() / setToken() /
removeToken() / hasToken()` cùng các phương thức tổng quát `getValue() / setValue()
/ removeValue()` (client lưu bền vững một ngữ cảnh đã tuần tự hóa
cùng với token).

### Phương thức truyền tải token (Bearer / Cookie / Hybrid) {#token-transports-bearer--cookie--hybrid}

Cách token đến được máy chủ là một `IClientTokenTransport` có thể thay thế được
(T#176). Truyền một triển khai vào `transport`:

| Transport | Gửi đi | Cách dùng |
| --------- | ------ | --------- |
| `BearerClientTokenTransport` | Header `Authorization: Bearer <token>` (+ `?token=` trên WS) | Mô hình bearer-token mặc định |
| `CookieClientTokenTransport` | không gì cả — đặt `credentials: 'include'` để trình duyệt gửi cookie HttpOnly | Xác thực chế độ cookie (kết hợp với `NoopTokenStorage`) |
| `HybridClientTokenTransport` | cả hai — cookie credentials + bearer header | Di chuyển hệ thống / chế độ kép |

```typescript
import { AuthenticationClient, NoopTokenStorage } from '@omnitron-dev/netron-browser';
import { CookieClientTokenTransport } from '@omnitron-dev/netron-browser';

// HttpOnly-cookie auth: no client-side token, browser sends the cookie.
const auth = new AuthenticationClient({
  storage:   new NoopTokenStorage(),
  transport: new CookieClientTokenTransport(),
});
```

## Cấu trúc token và kết quả {#token--result-shapes}

Sau khi xác thực, bạn truyền cho client một `AuthResult` (cấu trúc
mà tác vụ authenticate của máy chủ trả về):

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

`setAuth(result)` đọc access token từ
`metadata.accessToken` và refresh token từ
`metadata.refreshToken`, đồng thời sử dụng `context.token.expiresAt` cho việc
làm mới chủ động. Với token đơn thuần (không có đối tượng kết quả đầy đủ), hãy dùng
`setToken(token, context?)`; việc gọi `setToken` sẽ loại bỏ mọi refresh token trước đó
và xoay vòng `sessionId` khi người dùng hoặc opaque token thay đổi.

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
xử lý trường hợp cần làm mới phát sinh giữa chừng khi đang gửi request.

### Khử trùng lặp request đồng thời và cô lập phiên {#concurrent-request-deduplication}

`refreshToken()` chỉ gộp các lệnh gọi đồng thời khi chúng dùng chung **cùng một
refresh token**. Nếu việc đăng xuất, thay thế phiên (`setAuth` / `clearAuth`), hoặc
thay đổi token xảy ra trong khi quá trình làm mới đang thực thi, `AuthenticationClient` sẽ hủy
`fetch` đã lỗi thời và trả về cho các bên gọi yêu cầu làm mới cũ giá trị
`{ success: false, error: 'Token refresh superseded' }`.

Mỗi lần chuyển đổi phiên sẽ tăng `auth.getSessionRevision()` (các lần làm mới thông thường
của cùng một người dùng giữ nguyên giá trị revision). `HttpClient`, `WebSocketClient`,
và `createAuthErrorMiddleware` ghi lại `auth:revision` trước khi gửi một
request: nếu phiên thay đổi trước khi gửi, lệnh gọi sẽ hủy với một
`AbortError` (`'Session changed'`), và một mã `401` cũ từ phiên trước
không bao giờ xóa hoặc thử lại vào một phiên mới hơn.

### Theo dõi thay đổi phạm vi xác thực (`watchAuthScope`) {#watching-auth-scope-changes}

Sử dụng `watchAuthScope(auth, onChange)` (được xuất từ
`@omnitron-dev/netron-browser`) để xóa trạng thái ứng dụng hoặc bộ nhớ đệm khi
danh tính hiệu lực hoặc phạm vi cấp quyền thay đổi mà không đặt lại khi
làm mới token định kỳ trong cùng phạm vi:

```typescript
import { AuthenticationClient, watchAuthScope } from '@omnitron-dev/netron-browser';

const auth = new AuthenticationClient();
const stopWatching = watchAuthScope(auth, () => {
  // Runs when sessionId, userId, roles, permissions, scopes, token
  // type/issuer/audience change, or when tokens are opaque / carry metadata
});
```

`watchAuthScope` đăng ký lắng nghe `'authenticated'`, `'unauthenticated'`, và
`'cross-tab-sync'`, so sánh `[sessionId, userId, roles, permissions, scopes,
token.type, token.issuer, token.audience]`, và kích hoạt một cách thận trọng đối với
opaque token (thiếu `sessionId` hoặc `userId`) hoặc `context.metadata` không rỗng.
`NetronReactClient` và `MultiBackendClient` tự động kết nối `watchAuthScope`.

## Đồng bộ giữa các tab {#cross-tab-sync}

Với `crossTabSync: { enabled: true }`, thao tác đăng nhập / đăng xuất trên một
tab sẽ lan truyền sang các tab khác thông qua sự kiện `storage` (client
ghi một bản ghi vào `crossTabSync.syncKey`):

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
chưa xác thực trước khi khôi phục từ storage và đặt lại bộ đếm thời gian không hoạt động.
Đồng bộ xác thực giữa các tab sử dụng sự kiện `storage`; tính năng bầu chọn leader WebSocket
đa tab tách biệt không liên quan đến cơ chế này.

## Thời gian chờ không hoạt động {#inactivity-timeout}

```typescript
new AuthenticationClient({
  inactivityConfig: {
    timeout: 30 * 60_000,
    events:  ['click', 'keypress', 'mousemove'],   // activity resets the timer
    onInactivity: () => { /* optional callback */ },
  },
});
```

Khi hết thời gian chờ, client phát ra sự kiện `'inactivity'`, gọi
`onInactivity` (nếu được cung cấp), sau đó gọi `clearAuth()`. Đăng ký lắng nghe để phản ứng
trong ứng dụng của bạn:

```typescript
auth.on('inactivity', () => navigate('/sign-in?reason=timeout'));
```

## Đăng ký lắng nghe sự kiện {#event-subscriptions}

Đăng ký bằng `on(event, handler)` / hủy đăng ký bằng
`off(event, handler)`. Sáu loại sự kiện gồm:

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
cung cấp `useAuth()`. Quá trình đăng nhập chạy thông qua trình xử lý
`onLogin` của provider; các component gọi `login` / `logout` (xem
[phần xác thực của netron-react](./react.md#authentication) để biết đầy đủ
API của provider):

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

`useAuth()` trả về `{ isAuthenticated, user, login, logout,
refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole,
hasAllRoles }`.

### Bộ bảo vệ định tuyến {#route-guards}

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

`<AuthGuard>` render các phần tử con khi đã xác thực, nếu không sẽ render
`fallback` của nó (và có thể `redirectTo`); `<GuestGuard>` hoạt động ngược lại.
`<RoleGuard role="…">` / `<PermissionGuard permission="…">` kiểm soát truy cập
dựa trên RBAC.

### Nội dung giới hạn theo vai trò {#role-gated-content}

```tsx
import { useAuth } from '@omnitron-dev/netron-react/auth';

function AdminPanel() {
  const { hasRole } = useAuth();
  if (!hasRole('admin')) return null;
  return <DestructiveOperations />;
}
```

`hasRole(role)` kiểm tra `roles` của ngữ cảnh; `hasAnyRole(roles)`
/ `hasAllRoles(roles)` xử lý các trường hợp dạng mảng.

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

Luồng hai bước giúp tách ô nhập 2FA khỏi biểu mẫu mật khẩu
cho đến khi cần thiết. (Qua React, hãy ưu tiên `useAuth().login(values)` —
nó chạy `onLogin` của provider và gọi `setAuth` thay cho bạn.)

## Luồng đăng nhập với WebAuthn / passkey {#sign-in-flow-with-webauthn--passkey}

```typescript
const challenge  = await client.invoke('auth', 'getWebAuthnChallenge', [{ email }]);
const credential = await navigator.credentials.get({ publicKey: challenge });
const result     = await client.invoke('auth', 'verifyWebAuthn', [{ credential }]);
auth.setAuth(result);
```

Client không quan tâm đến nguồn gốc — `setAuth` lưu trữ
kết quả theo cùng một cách bất kể phương thức đăng nhập.

## Truy cập token theo lập trình (nâng cao) {#programmatic-token-access-advanced}

```typescript
const token    = auth.getToken();              // string | undefined (synchronous)
const isAuth   = auth.isAuthenticated();
const revision = auth.getSessionRevision();    // monotonic session counter (stable across same-user refresh)
const context  = auth.getContext();            // AuthContext | undefined (userId, roles, …)
const session  = auth.getSessionMetadata();    // { sessionId, loginTime, … } | undefined
const headers  = auth.getAuthHeaders();        // e.g. { Authorization: 'Bearer …' }
```

Hữu ích cho các lệnh gọi `fetch` trực tiếp bên ngoài RPC client (tải tệp
lên, SDK bên thứ ba) — hợp nhất `getAuthHeaders()` vào request
của bạn.

## Làm mới tùy chỉnh {#custom-refresh}

`refreshConfig` định hình request làm mới — hãy dùng `buildBody` /
`headers` / `method` khi yêu cầu làm mới không phải là một
`POST { refreshToken }` thông thường:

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

- **Lưu trữ mặc định là bộ nhớ (memory)** — bảo mật theo mặc định. Chỉ chọn
  `LocalTokenStorage` khi bạn cần duy trì trạng thái qua các lần tải lại trang,
  và lưu ý rằng token trong localStorage có thể bị truy cập bởi
  bất kỳ script nào trên cùng origin (XSS = lộ token).
- **Cookie HttpOnly** miễn nhiễm với XSS nhưng cần bảo vệ
  chống CSRF — hãy dùng `CookieClientTokenTransport` + `NoopTokenStorage`
  và middleware `csrf` (`createCsrfMiddleware`). Hãy chọn một
  mô hình và nhất quán với nó.
- **Không ghi log token.** Ngay cả ở mức `debug`.
- **Thời gian chờ không hoạt động** rất quan trọng với máy tính dùng chung / công cộng —
  mặc định là 30 phút; hãy đặt ngắn hơn cho các giao diện quản trị.
- **Hook xoay vòng token** (`auth.on('token-refreshed', …)`) có thể
  hiển thị hoạt động xoay vòng phiên trong bảng điều khiển bảo mật.

## Thực hành tốt nhất {#best-practices}

- **Một `AuthenticationClient` cho mỗi ứng dụng**, được kết nối trước khi bất kỳ lệnh gọi RPC
  nào được thực thi.
- **Gắn nó vào transport** (`new HttpClient({ url, auth })`)
  để token được luân chuyển tự động; thêm `createAuthErrorMiddleware`
  cho cơ chế làm mới khi gặp 401.
- **Sử dụng `expiresAt` thực tế** (thông qua
  `context.token.expiresAt` của kết quả) để `autoRefresh` kích hoạt chủ động
  thay vì để xảy ra một request thất bại mỗi chu kỳ.
- **Bật `crossTabSync: { enabled: true }`** trừ khi bạn có
  lý do cụ thể để tắt.

## Các mẫu cần tránh {#anti-patterns}

- **Lưu trữ token ở cả cookie và localStorage.** Hãy chọn một
  mô hình truyền tải; cách tiếp cận hỗn hợp gây ra lỗi làm mới / xóa phiên.
- **Tìm kiếm `AuthManager` / `setTokens`.** Chúng không
  tồn tại — hãy dùng `AuthenticationClient` + `setAuth` / `clearAuth`.

## Xem thêm {#see-also}

- [Xác thực netron-react](./react.md#authentication) — React provider + các guard
- [Middleware](./middleware.md) — `createAuthMiddleware`, `createAuthErrorMiddleware`, `createCsrfMiddleware`
- [Xác thực chế độ cookie](../../auth/index.md) — mô hình cookie cho nền tảng đóng
