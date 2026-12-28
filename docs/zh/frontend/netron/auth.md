---
sidebar_position: 7
id: "zh/frontend/netron/auth"
slug: "/zh/docs/frontend/netron/auth"
title: "认证客户端"
description: "AuthenticationClient —— 令牌存储、自动刷新、跨标签页同步与非活跃超时。"
locale: "zh"
canonicalId: "frontend/netron/auth"
canonicalSha256: "e097f5be95bfaffe"
---

# 认证客户端 {#auth-client}

:::info
关于框架级的授权模型（权限字符串、ABAC、RLS 桥接），请从[身份认证与授权](../../auth/index.md)开始阅读。本页是浏览器端**令牌生命周期**参考文档。
:::

`AuthenticationClient`（来自 `@omnitron-dev/netron-browser`）负责管理浏览器端的认证状态：令牌存储位置、何时刷新、如何在标签页之间传播登录/登出状态，以及何时使空闲会话超时。

你可以将其挂载到传输客户端（HTTP 或 WebSocket），从而使每次 RPC 调用都携带令牌，并在遇到 401 时自动触发刷新。在 React 应用中，它通常由 netron-react 的 [`AuthProvider`](./react.md#authentication) 封装——但该客户端也可以独立使用。

已对照 `packages/netron-browser/src/auth/` 完成验证。

## 装配与接入 {#wiring}

将 `AuthenticationClient` 传入传输客户端。客户端会自动为每个请求附带令牌，内置的 `auth-error-handler` 中间件会在收到 401 时刷新并重试请求：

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

> `AuthenticationClient` 是实际的类名——并不存在 `AuthManager`、`setTokens` 或 `clear()`。请使用 `setAuth()` / `clearAuth()` / `logout()` 以及 `getToken()`。

## 构造函数选项 {#constructor-options}

`new AuthenticationClient(options: AuthOptions)` —— 所有字段均为可选：

| 选项 | 默认值 | 说明 |
| ------ | ------- | ----- |
| `storage` | `new MemoryTokenStorage()` | 一个 `TokenStorage` 实例（见下文）。**默认安全**——使用内存而非 localStorage。 |
| `storageKey` | `'netron_auth_token'` | 便捷配置：若省略 `storage` 但设置了 `storageKey`，则会自动创建 `LocalTokenStorage(storageKey)` |
| `autoRefresh` | `true` | 在过期前调度刷新 |
| `refreshThreshold` | `5 * 60_000` | 在 `expiresAt` 前提前多少毫秒触发刷新 |
| `autoAttach` | `true` | 自动为传出请求附带令牌 |
| `refreshConfig` | — | `{ endpoint, method?, headers?, buildBody? }` |
| `logoutConfig` | — | `{ endpoint, method?, headers?, includeToken? }` |
| `inactivityConfig` | `{ timeout: 30*60_000, events: ['click','keypress','mousemove'] }` | 空闲自动登出 |
| `crossTabSync` | `{ enabled: true, syncKey: 'netron_auth_sync' }` | 在标签页之间同步登录/登出状态 |
| `transport` | — | 令牌传输策略（Bearer / Cookie / Hybrid —— 见下文） |

## 存储后端 {#storage-backends}

`storage` 接收一个 `TokenStorage` **实例**（而非字符串）。`@omnitron-dev/netron-browser` 提供了四种内置实现：

| 类 | 持久性 | 适用场景 |
| ----- | -------- | -------- |
| `MemoryTokenStorage` | 不持久化（刷新页面即清除） | **默认。** 安全性最高；用户刷新页面后需重新认证 |
| `LocalTokenStorage(key?)` | 关闭标签页及刷新页面后仍保留 | 长生命周期会话；适用于大多数应用 |
| `SessionTokenStorage(key?)` | 关闭标签页即清除（按标签页隔离） | “关闭记住我”模式 |
| `NoopTokenStorage` | — | Cookie 模式——由浏览器持有 HttpOnly Cookie，客户端不存储任何内容 |

```typescript
import { LocalTokenStorage, MemoryTokenStorage, NoopTokenStorage }
  from '@omnitron-dev/netron-browser';

new AuthenticationClient({ storage: new LocalTokenStorage('myapp:token') });
```

`TokenStorage` 接口包含 `getToken() / setToken() / removeToken() / hasToken()`，以及通用的 `getValue() / setValue() / removeValue()`（客户端会随令牌一同持久化序列化后的上下文）。

### 令牌传输方式（Bearer / Cookie / Hybrid） {#token-transports-bearer--cookie--hybrid}

令牌如何发送至服务端由可插拔的 `IClientTokenTransport`（T#176）决定。通过 `transport` 选项传入对应实例：

| 传输方式 | 发送内容 | 用途 |
| --------- | ----- | --- |
| `BearerClientTokenTransport` | `Authorization: Bearer <token>` 请求头（在 WS 上外加 `?token=`） | 默认的 Bearer 令牌模型 |
| `CookieClientTokenTransport` | 不显式发送令牌——设置 `credentials: 'include'`，由浏览器自动携带 HttpOnly Cookie | Cookie 模式认证（需搭配 `NoopTokenStorage`） |
| `HybridClientTokenTransport` | 两者兼有——Cookie 凭据与 Bearer 请求头 | 迁移期 / 双模式 |

```typescript
import { AuthenticationClient, NoopTokenStorage } from '@omnitron-dev/netron-browser';
import { CookieClientTokenTransport } from '@omnitron-dev/netron-browser';

// HttpOnly-cookie auth: no client-side token, browser sends the cookie.
const auth = new AuthenticationClient({
  storage:   new NoopTokenStorage(),
  transport: new CookieClientTokenTransport(),
});
```

## 令牌与结果结构 {#token--result-shapes}

认证完成后，你需要向客户端传入一个 `AuthResult`（即服务端认证任务返回的数据结构）：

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

`setAuth(result)` 会从 `metadata.accessToken` 读取访问令牌，从 `metadata.refreshToken` 读取刷新令牌，并使用 `context.token.expiresAt` 调度主动刷新。如果只有裸令牌（没有完整的结果对象），请使用 `setToken(token, context?)`；调用 `setToken` 会丢弃之前的刷新令牌，并在用户或不透明令牌发生变化时轮换 `sessionId`。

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

主动刷新（`autoRefresh` + `refreshThreshold`）用于应对时钟偏差和慢速网络；被动的 `auth-error-handler` 中间件则用于处理请求中途触发的刷新。

### 并发请求去重与会话隔离 {#concurrent-request-deduplication}

`refreshToken()` 仅在并发调用共享**同一个刷新令牌**时才会将其合并。如果在刷新请求进行期间发生了登出、会话替换（`setAuth` / `clearAuth`）或令牌变更，`AuthenticationClient` 会中止被取代的 `fetch` 请求，并以 `{ success: false, error: 'Token refresh superseded' }` 兑现旧刷新调用的 Promise。

每次会话切换都会递增 `auth.getSessionRevision()`（同一用户的常规刷新会保持该版本号不变）。`HttpClient`、`WebSocketClient` 和 `createAuthErrorMiddleware` 会在分发请求前捕获 `auth:revision`：若在发送前会话已变更，该调用会以 `AbortError`（`'Session changed'`）中止；来自先前会话的陈旧 `401` 也绝不会清除新会话或在新会话中重试。

### 监听认证作用域变更（`watchAuthScope`） {#watching-auth-scope-changes}

使用 `watchAuthScope(auth, onChange)`（从 `@omnitron-dev/netron-browser` 导出），可以在有效身份或授权范围发生变更时清除应用或缓存状态，同时不会在相同作用域的常规令牌刷新时误触发重置：

```typescript
import { AuthenticationClient, watchAuthScope } from '@omnitron-dev/netron-browser';

const auth = new AuthenticationClient();
const stopWatching = watchAuthScope(auth, () => {
  // Runs when sessionId, userId, roles, permissions, scopes, token
  // type/issuer/audience change, or when tokens are opaque / carry metadata
});
```

`watchAuthScope` 会订阅 `'authenticated'`、`'unauthenticated'` 和 `'cross-tab-sync'` 事件，对比 `[sessionId, userId, roles, permissions, scopes, token.type, token.issuer, token.audience]`，并在遇到不透明令牌（缺少 `sessionId` 或 `userId`）或非空 `context.metadata` 时采取保守策略触发回调。`NetronReactClient` 与 `MultiBackendClient` 会自动接入 `watchAuthScope`。

## 跨标签页同步 {#cross-tab-sync}

启用 `crossTabSync: { enabled: true }` 后，在一个标签页中进行的登录/登出操作会通过存储的 `storage` 事件同步至其他标签页（客户端会将一条记录写入 `crossTabSync.syncKey`）：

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

（可通过 `enableCrossTabSync()` / `disableCrossTabSync()` 在运行时切换开关。）收到跨标签页同步事件时，接收方标签页会在从存储恢复状态前先将本地状态重置为未认证，并重置非活跃计时器。跨标签页认证同步基于 `storage` 事件实现；独立的多标签页 WebSocket 主节点选举特性与此无关。

## 非活跃超时 {#inactivity-timeout}

```typescript
new AuthenticationClient({
  inactivityConfig: {
    timeout: 30 * 60_000,
    events:  ['click', 'keypress', 'mousemove'],   // activity resets the timer
    onInactivity: () => { /* optional callback */ },
  },
});
```

当超时到期时，客户端会触发 `'inactivity'` 事件，调用 `onInactivity`（如已提供），随后执行 `clearAuth()`。在你的应用中订阅该事件以做出响应：

```typescript
auth.on('inactivity', () => navigate('/sign-in?reason=timeout'));
```

## 事件订阅 {#event-subscriptions}

使用 `on(event, handler)` 订阅事件，使用 `off(event, handler)` 取消订阅。共有以下六种事件类型：

```typescript
auth.on('authenticated',   ({ context })      => { /* signed in */ });
auth.on('unauthenticated', ()                 => { /* signed out / cleared */ });
auth.on('token-refreshed', ({ context })      => { /* token rotated */ });
auth.on('error',           ({ error, context })=> { /* refresh/logout failed */ });
auth.on('inactivity',      ({ lastActivity }) => { /* idle timeout */ });
auth.on('cross-tab-sync',  ({ type })         => { /* another tab changed auth */ });
```

## React 集成 {#react-integration}

netron-react 的 `AuthProvider` 封装了认证生命周期并暴露了 `useAuth()`。登录通过 Provider 的 `onLogin` 处理函数执行；组件可调用 `login` / `logout`（完整 Provider API 请参阅 [netron-react 认证章节](./react.md#authentication)）：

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

`useAuth()` 返回 `{ isAuthenticated, user, login, logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole, hasAllRoles }`。

### 路由守卫 {#route-guards}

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

`<AuthGuard>` 在已认证时渲染子组件，否则渲染 `fallback`（并支持通过 `redirectTo` 重定向）；`<GuestGuard>` 则相反。`<RoleGuard role="…">` / `<PermissionGuard permission="…">` 用于基于 RBAC 的访问控制。

### 基于角色的条件内容 {#role-gated-content}

```tsx
import { useAuth } from '@omnitron-dev/netron-react/auth';

function AdminPanel() {
  const { hasRole } = useAuth();
  if (!hasRole('admin')) return null;
  return <DestructiveOperations />;
}
```

`hasRole(role)` 检查上下文中的 `roles`；`hasAnyRole(roles)` / `hasAllRoles(roles)` 用于数组形式的多个角色校验。

## 含双因素认证（2FA）的登录流程 {#sign-in-flow-with-2fa}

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

两步式流程可以在真正需要之前将 2FA 输入框排除在密码表单之外。（在 React 中，建议优先使用 `useAuth().login(values)`——它会自动执行 Provider 的 `onLogin` 并为你调用 `setAuth`。）

## 使用 WebAuthn / 通行密钥（passkey）的登录流程 {#sign-in-flow-with-webauthn--passkey}

```typescript
const challenge  = await client.invoke('auth', 'getWebAuthnChallenge', [{ email }]);
const credential = await navigator.credentials.get({ publicKey: challenge });
const result     = await client.invoke('auth', 'verifyWebAuthn', [{ credential }]);
auth.setAuth(result);
```

客户端不关心认证来源——无论采用何种方式，`setAuth` 都会以相同的方式存储结果。

## 编程方式访问令牌（高级） {#programmatic-token-access-advanced}

```typescript
const token    = auth.getToken();              // string | undefined (synchronous)
const isAuth   = auth.isAuthenticated();
const revision = auth.getSessionRevision();    // monotonic session counter (stable across same-user refresh)
const context  = auth.getContext();            // AuthContext | undefined (userId, roles, …)
const session  = auth.getSessionMetadata();    // { sessionId, loginTime, … } | undefined
const headers  = auth.getAuthHeaders();        // e.g. { Authorization: 'Bearer …' }
```

适用于在 RPC 客户端之外直接发起 `fetch` 调用（如文件上传、第三方 SDK）——只需将 `getAuthHeaders()` 合并到你的请求中即可。

## 自定义刷新 {#custom-refresh}

`refreshConfig` 用于定制刷新请求——当刷新接口不是标准的 `POST { refreshToken }` 时，可以使用 `buildBody` / `headers` / `method`：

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

- **默认存储为内存** —— 遵循默认安全原则。仅在需要跨页面刷新持久化时才选择 `LocalTokenStorage`，并需清楚 localStorage 中的令牌可被同源下的任何脚本读取（发生 XSS 即意味着令牌泄露）。
- **HttpOnly Cookie** 可免疫 XSS，但需要配合 CSRF 防护——请使用 `CookieClientTokenTransport` + `NoopTokenStorage` 以及 `csrf` 中间件（`createCsrfMiddleware`）。请选定一种模型并保持一致。
- **切勿记录令牌日志。** 即使在 `debug` 级别下也不应输出。
- **非活跃超时**对于共享或公共计算机尤为重要——默认值为 30 分钟；对于管理后台页面，应设置更短的超时时间。
- **令牌轮换钩子**（`auth.on('token-refreshed', …)`）可用于在安全面板中展示会话轮换记录。

## 最佳实践 {#best-practices}

- **每个应用维护一个 `AuthenticationClient` 实例**，并在任何 RPC 调用发出前完成装配。
- **将其挂载到传输客户端**（`new HttpClient({ url, auth })`），使令牌自动随请求流转；并添加 `createAuthErrorMiddleware` 以支持遇到 401 时自动刷新。
- **提供真实的 `expiresAt`**（通过认证结果的 `context.token.expiresAt`），使 `autoRefresh` 能够主动提前刷新，而不是每个周期都先经历一次失败请求。
- **保持 `crossTabSync: { enabled: true }`**，除非你有明确理由需要禁用它。

## 反模式 {#anti-patterns}

- **同时在 Cookie 和 localStorage 中存储令牌。** 请只选择一种传输模型；混合使用会导致刷新和清除逻辑出现故障。
- **尝试使用 `AuthManager` / `setTokens`。** 这些 API 并不存在——应使用 `AuthenticationClient` 与 `setAuth` / `clearAuth`。

## 另请参阅 {#see-also}

- [netron-react 认证](./react.md#authentication) —— React Provider 与路由守卫
- [中间件](./middleware.md) —— `createAuthMiddleware`、`createAuthErrorMiddleware`、`createCsrfMiddleware`
- [Cookie 模式认证](../../auth/index.md) —— 封闭平台的 Cookie 认证模型
