---
sidebar_position: 7
id: "zh/frontend/netron/auth"
slug: "/zh/docs/frontend/netron/auth"
title: "认证客户端"
description: "AuthenticationClient — 令牌存储、自动刷新、跨标签页同步与空闲超时。"
locale: "zh"
canonicalId: "frontend/netron/auth"
canonicalSha256: "fe1837192dab7ab0"
---

# 认证客户端 {#auth-client}

:::info
关于框架级的授权模型（权限字符串、ABAC、RLS 桥接），请先参阅[认证与授权](../../auth/index.md)。本页是浏览器端的**令牌生命周期**参考文档。
:::

`AuthenticationClient`（来自 `@omnitron-dev/netron-browser`）负责管理浏览器端的认证状态：令牌存储位置、何时刷新、如何在多个标签页之间传播登录/登出状态，以及何时使空闲会话超时失效。

将其关联到传输客户端（HTTP 或 WebSocket）后，每次 RPC 调用都会携带令牌，并在遇到 401 时自动触发刷新。在 React 应用中，它通常由 netron-react 的 [`AuthProvider`](./react.md#authentication) 封装——但该客户端也可独立使用。

已针对 `packages/netron-browser/src/auth/` 验证。

## 接入配置 {#wiring}

将 `AuthenticationClient` 传入传输客户端。客户端会自动为每个请求附加令牌，内置的 `auth-error-handler` 中间件则会在返回 401 时执行刷新并重试请求：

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

> `AuthenticationClient` 才是实际存在的类——没有 `AuthManager`、没有 `setTokens`，也没有 `clear()`。请使用 `setAuth()` / `clearAuth()` / `logout()` 和 `getToken()`。

## 构造函数选项 {#constructor-options}

`new AuthenticationClient(options: AuthOptions)` —— 所有字段均为可选：

| 选项 | 默认值 | 说明 |
| ------ | ------- | ----- |
| `storage` | `new MemoryTokenStorage()` | 一个 `TokenStorage` 实例（见下文）。**默认安全**——使用内存而非 localStorage。 |
| `storageKey` | `'netron_auth_token'` | 便捷选项：若省略 `storage` 但设置了 `storageKey`，则会自动创建 `LocalTokenStorage(storageKey)` |
| `autoRefresh` | `true` | 在过期前定时调度刷新 |
| `refreshThreshold` | `5 * 60_000` | 在 `expiresAt` 之前多少毫秒触发刷新 |
| `autoAttach` | `true` | 为出站请求附加令牌 |
| `refreshConfig` | — | `{ endpoint, method?, headers?, buildBody? }` |
| `logoutConfig` | — | `{ endpoint, method?, headers?, includeToken? }` |
| `inactivityConfig` | `{ timeout: 30*60_000, events: ['click','keypress','mousemove'] }` | 空闲自动登出 |
| `crossTabSync` | `{ enabled: true, syncKey: 'netron_auth_sync' }` | 跨标签页同步登录/登出状态 |
| `transport` | — | 令牌传输策略（Bearer / Cookie / Hybrid —— 见下文） |

## 存储后端 {#storage-backends}

`storage` 接收的是 `TokenStorage` **实例**（而非字符串）。`@omnitron-dev/netron-browser` 内置提供四种实现：

| 类 | 持久性 | 使用场景 |
| ----- | -------- | -------- |
| `MemoryTokenStorage` | 不持久化（刷新页面即清除） | **默认值。**最高安全性；用户刷新页面后需重新认证 |
| `LocalTokenStorage(key?)` | 关闭标签页及刷新页面后仍保留 | 长生命周期会话；适用于大多数应用 |
| `SessionTokenStorage(key?)` | 关闭标签页后失效（按标签页隔离） | “关闭记住我”模式 |
| `NoopTokenStorage` | — | Cookie 模式 —— 浏览器持有 HttpOnly Cookie，客户端不存储任何内容 |

```typescript
import { LocalTokenStorage, MemoryTokenStorage, NoopTokenStorage }
  from '@omnitron-dev/netron-browser';

new AuthenticationClient({ storage: new LocalTokenStorage('myapp:token') });
```

`TokenStorage` 接口包含 `getToken() / setToken() / removeToken() / hasToken()`，以及通用的 `getValue() / setValue() / removeValue()`（客户端会在存储令牌的同时持久化序列化后的上下文）。`LocalTokenStorage` 和 `SessionTokenStorage` 采用尽力而为（best-effort）策略：存储写入失败（例如隐私浏览限制或超出配额）会被静默忽略，而不会抛出异常。

### 令牌传输方式（Bearer / Cookie / Hybrid） {#token-transports-bearer--cookie--hybrid}

令牌如何发送到服务端由可插拔的 `IClientTokenTransport`（T#176）控制。请通过 `transport` 传入实例：

| 传输方式 | 发送内容 | 选项 / 用途 |
| --------- | ----- | --- |
| `BearerClientTokenTransport` | `Authorization: Bearer <token>` 请求头（WS 上为 `?token=`） | 默认的 Bearer 令牌模型；接收 `{ headerName?, tokenPrefix?, wsQueryParam? }` |
| `CookieClientTokenTransport` | 不直接附加令牌 —— 设置 `credentials: 'include'`，由浏览器发送 HttpOnly Cookie | Cookie 模式认证（配合 `NoopTokenStorage` 使用）；接收 `{ credentials? }` |
| `HybridClientTokenTransport` | 两者兼有 —— Cookie 凭据 + Bearer 请求头 | 迁移期 / 双模式；接收 `{ bearer?, cookie? }` |

```typescript
import { AuthenticationClient, NoopTokenStorage } from '@omnitron-dev/netron-browser';
import { CookieClientTokenTransport } from '@omnitron-dev/netron-browser';

// HttpOnly-cookie auth: no client-side token, browser sends the cookie.
const auth = new AuthenticationClient({
  storage:   new NoopTokenStorage(),
  transport: new CookieClientTokenTransport(),
});
```

:::warning{title="Cookie 模式下的刷新与登出注意事项"}
在 `v0.4.48` 中，`AuthenticationClient` 内置的 `refreshConfig` 和 `logoutConfig` 所发起的 `fetch()` 调用**不会**转发 `transport` 的 `credentials: 'include'`；且当客户端未持有 `refreshToken` 时（使用 `NoopTokenStorage` 时始终如此），`refreshToken()` 会立即返回 `{ success: false, error: 'No refresh token available' }`。在 HttpOnly Cookie 模式下，请通过显式的 `fetch(..., { credentials: 'include' })` 或 RPC 调用执行刷新和登出，然后再调用 `auth.setAuth(result)` / `auth.clearAuth()`。
:::

## 令牌与认证结果结构 {#token--result-shapes}

认证完成后，向客户端传入一个 `AuthResult`（即服务端认证任务返回的数据结构）：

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

如果 `!result.success || !result.context`，`setAuth(result)` 将静默无操作；否则它会从 `metadata.accessToken` 解析访问令牌（依次回退至 `metadata.token` 和 `context.metadata.token`），读取 `metadata.refreshToken`，并使用 `context.token.expiresAt` 进行主动刷新。若仅需设置裸令牌（没有完整结果对象），请使用 `setToken(token, context?)`：传入空字符串会调用 `clearAuth()`；同一用户的更新会保留现有的 `refreshToken` 和 `sessionId`，而切换用户或使用不透明令牌（opaque token）则会丢弃之前的 `refreshToken` 并轮换 `sessionId`。

## 自动刷新流程 {#auto-refresh-flow}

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

主动刷新（`autoRefresh` + `refreshThreshold`）用于应对时钟偏差和慢速网络；被动的 `auth-error-handler` 中间件则用于处理请求途中恰好发生的过期刷新。

### 并发请求去重与会话隔离 {#concurrent-request-deduplication}

`refreshToken()` 仅在并发调用共享**同一个刷新令牌**时才会合并去重。若在刷新进行期间发生登出、会话替换（`setAuth` / `clearAuth`）或令牌变更，`AuthenticationClient` 会中止被取代的 `fetch` 请求，并使旧刷新的调用方以 `{ success: false, error: 'Token refresh superseded' }` 解析完成。

每次会话切换都会递增 `auth.getSessionRevision()`（同一用户的常规刷新会保持该版本号不变）。`HttpClient`、`WebSocketClient` 和 `createAuthErrorMiddleware` 会在派发请求前捕获 `auth:revision`：若会话在发送前发生变化，调用会以 `AbortError`（`'Session changed'`）中止；来自上一会话的过期 `401` 响应也绝不会清除或重试新会话中的状态。

### 监听认证作用域变更（`watchAuthScope`） {#watching-auth-scope-changes}

使用 `watchAuthScope(auth, onChange)`（从 `@omnitron-dev/netron-browser` 导出），可以在有效身份或授权作用域发生变化时清理应用或缓存状态，同时避免在同作用域的常规令牌刷新时重置：

```typescript
import { AuthenticationClient, watchAuthScope } from '@omnitron-dev/netron-browser';

const auth = new AuthenticationClient();
const stopWatching = watchAuthScope(auth, () => {
  // Runs when sessionId, userId, roles, permissions, scopes, token
  // type/issuer/audience change, or when tokens are opaque / carry metadata
});
```

`watchAuthScope` 会订阅 `'authenticated'`、`'unauthenticated'` 和 `'cross-tab-sync'` 事件，对比 `[sessionId, userId, roles, permissions, scopes, token.type, token.issuer, token.audience]`，并在遇到不透明令牌（缺少 `sessionId` 或 `userId`）或非空 `context.metadata` 时采取保守策略触发回调。`NetronReactClient` 和 `MultiBackendClient` 会自动接入 `watchAuthScope`。

## 跨标签页同步 {#cross-tab-sync}

启用 `crossTabSync: { enabled: true }` 后，某一标签页中的登录/登出操作会通过存储的 `storage` 事件传播到其他标签页（客户端会向 `crossTabSync.syncKey` 写入一条记录）：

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

（可通过 `enableCrossTabSync()` / `disableCrossTabSync()` 在运行时切换。）收到跨标签页同步事件时，接收方标签页会先将本地状态重置为未认证，再从存储中恢复状态，并重置空闲计时器。跨标签页认证同步使用 `storage` 事件；它与另一项多标签页 WebSocket 主节点选举（leader-election）功能无关。

## 空闲超时 {#inactivity-timeout}

```typescript
new AuthenticationClient({
  inactivityConfig: {
    timeout: 30 * 60_000,
    events:  ['click', 'keypress', 'mousemove'],   // activity resets the timer
    onInactivity: () => { /* optional callback */ },
  },
});
```

超时触发时，客户端会触发 `'inactivity'` 事件，调用 `onInactivity`（如果已配置），然后执行 `clearAuth()`。在应用中订阅以做出响应：

```typescript
auth.on('inactivity', () => navigate('/sign-in?reason=timeout'));
```

## 事件订阅 {#event-subscriptions}

使用 `on(event, handler)` 订阅，使用 `off(event, handler)` 取消订阅。共有六种事件类型：

```typescript
auth.on('authenticated',   ({ context })      => { /* signed in */ });
auth.on('unauthenticated', ()                 => { /* signed out / cleared */ });
auth.on('token-refreshed', ({ context })      => { /* token rotated */ });
auth.on('error',           ({ error, context })=> { /* refresh/logout failed */ });
auth.on('inactivity',      ({ lastActivity }) => { /* idle timeout */ });
auth.on('cross-tab-sync',  ({ type })         => { /* another tab changed auth */ });
```

## React 集成 {#react-integration}

netron-react 的 `AuthProvider` 封装了认证生命周期并暴露了 `useAuth()`。登录通过 Provider 的 `onLogin` 处理函数执行；组件内部调用 `login` / `logout`（完整 Provider API 请参阅 [netron-react 认证章节](./react.md#authentication)）：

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

`useAuth()` 返回 `{ isAuthenticated, isLoading, user, token, error, login, logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole, hasAllRoles }`。

当需要与 `NetronReactClient` 共享认证状态，或需要配置 `CookieClientTokenTransport`、`HybridClientTokenTransport`、`inactivityConfig` 或 `crossTabSync` 时，请通过 `AuthProvider` 的 `client` 属性传入现有的 `AuthenticationClient` 实例（`AuthConfig` 仅转发 `storage: 'local' | 'session' | 'memory'`、`autoRefresh`、`refreshThreshold`、`refreshEndpoint` 和 `logoutEndpoint`）。`AuthProvider` 还支持 `onAuthenticated`、`onLogout` 和 `onError` 回调。`@omnitron-dev/netron-react/auth` 提供的配套导出还包括 `useAuthRequired`、`useUser`、`useIsAuthenticated`、`<Show>` 和 `<Hide>`。

### 路由守卫 {#route-guards}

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

`<AuthGuard>` 在已认证时渲染子元素，否则渲染其 `fallback` 或 `loading` 状态，同时还支持内置的 RBAC/自定义属性（`roles`、`allRoles`、`permissions`、`allPermissions`、`authorize`）；`<GuestGuard>` 则与之相反。`<RoleGuard role="…">` 和 `<PermissionGuard permission="…">` 提供专用的 RBAC 门控。请注意，`AuthGuard` 和 `GuestGuard` 上的 `redirectTo` 通过 `window.location.href = redirectTo` 进行跳转（即整页刷新跳转，而非 SPA 路由导航）。

### 基于角色的内容控制 {#role-gated-content}

```tsx
import { useAuth } from '@omnitron-dev/netron-react/auth';

function AdminPanel() {
  const { hasRole } = useAuth();
  if (!hasRole('admin')) return null;
  return <DestructiveOperations />;
}
```

`hasRole(role)` 检查上下文中的 `roles`；`hasAnyRole(roles)` / `hasAllRoles(roles)` 用于数组场景的检查。

## 含 2FA 的登录流程 {#sign-in-flow-with-2fa}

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

两步式流程可以让 2FA 输入框在需要时才显示，避免一开始就混在密码表单中。（在 React 中，建议优先使用 `useAuth().login(values)` —— 它会运行 Provider 的 `onLogin` 并自动为你调用 `setAuth`。）

## 含 WebAuthn / 通行密钥的登录流程 {#sign-in-flow-with-webauthn--passkey}

```typescript
const challenge  = await client.invoke('auth', 'getWebAuthnChallenge', [{ email }]);
const credential = await navigator.credentials.get({ publicKey: challenge });
const result     = await client.invoke('auth', 'verifyWebAuthn', [{ credential }]);
auth.setAuth(result);
```

客户端不关心凭证来源 —— 无论采用哪种登录方式，`setAuth` 都会以相同方式存储结果。

## 编程式令牌访问（高级） {#programmatic-token-access-advanced}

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

使用 `auth.setRefreshToken(token, expiresAt?)` 可直接更新刷新令牌；在销毁客户端实例时请调用 `auth.destroy()`，以移除其 `window` 存储/活动监听器及定时器。适用于 RPC 客户端之外的直接 `fetch` 调用（如文件上传、第三方 SDK）—— 只需将 `getAuthHeaders()` 和 `getRequestCredentials()` 合并到你的请求中即可。

## 自定义刷新 {#custom-refresh}

`refreshConfig` 用于定制刷新请求 —— 当刷新不是简单的 `POST { refreshToken }` 时，可使用 `buildBody` / `headers` / `method`：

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

## 安全注意事项 {#security-considerations}

- **默认存储为内存** —— 默认即安全。仅在确实需要跨页面刷新持久化时才选择 `LocalTokenStorage`，并需了解同源下的任何脚本都能读取 localStorage 中的令牌（发生 XSS 即意味着令牌泄露）。
- **HttpOnly Cookie** 可免疫 XSS，但需要 CSRF 防护 —— 请搭配使用 `CookieClientTokenTransport` + `NoopTokenStorage` 以及 `csrf` 中间件（`createCsrfMiddleware`）。请选定一种模型并保持一致。
- **切勿记录令牌日志。** 即使在 `debug` 级别下也不可以。
- **空闲超时**对于共享或公共计算机尤为重要 —— 默认为 30 分钟；管理后台界面应将超时设得更短。
- **令牌轮换钩子**（`auth.on('token-refreshed', …)`）可用于在安全仪表盘中展示会话轮换情况。

## 最佳实践 {#best-practices}

- **每个应用一个 `AuthenticationClient`**，在发起任何 RPC
  调用之前完成配置与连接。
- **将其附加到传输层**（`new HttpClient({ url, auth })`），
  使令牌能够自动传递；并添加 `createAuthErrorMiddleware`
  以在返回 401 时触发刷新。
- **使用真实的 `expiresAt`**（通过返回结果的
  `context.token.expiresAt`），让 `autoRefresh` 主动提前触发，
  而不是在每个周期都先经历一次失败请求。
- **启用 `crossTabSync: { enabled: true }`**，除非你有
  明确的理由不启用它。

## 反模式 {#anti-patterns}

- **同时在 Cookie 和 localStorage 中存储令牌。** 请选择单一的
  传输模型；混用会导致刷新或清除令牌时出现缺陷。
- **尝试调用 `AuthManager` / `setTokens`。** 这些 API
  并不存在——正确的用法是 `AuthenticationClient` + `setAuth` / `clearAuth`。

## 另请参阅 {#see-also}

- [netron-react 认证](./react.md#authentication) — React Provider 与路由守卫
- [中间件](./middleware.md) — `createAuthMiddleware`、`createAuthErrorMiddleware`、`createCsrfMiddleware`
- [Cookie 模式认证](../../auth/index.md) — 封闭平台 Cookie 模型
