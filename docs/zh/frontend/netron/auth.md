---
sidebar_position: 7
id: "zh/frontend/netron/auth"
slug: "/zh/docs/frontend/netron/auth"
title: "认证客户端"
description: "AuthenticationClient —— 令牌存储、自动刷新、跨标签页同步与非活跃超时。"
locale: "zh"
canonicalId: "frontend/netron/auth"
canonicalSha256: "6cfb556ff018bfde"
---

# 认证客户端 {#auth-client}

:::info
关于整个框架范围的授权模型（权限字符串、ABAC、RLS 桥接），请先参阅[认证与授权](../../auth/index.md)。本页是浏览器端的**令牌生命周期**参考文档。
:::

`AuthenticationClient`（来自 `@omnitron-dev/netron-browser`）负责管理浏览器端的认证状态：令牌存放在何处、何时刷新、如何在多个标签页之间传播登录/登出状态，以及何时使空闲会话超时。

你可以将它挂载到传输客户端（HTTP 或 WebSocket）上，这样每次 RPC 调用都会携带令牌，并且在返回 401 时自动触发刷新。在 React 应用中，它通常由 netron-react 的 [`AuthProvider`](./react.md#authentication) 封装——但该客户端本身也可独立使用。

已对照 `packages/netron-browser/src/auth/` 验证。

## 接入配置 {#wiring}

将 `AuthenticationClient` 传入传输客户端。客户端会在每次请求中附加令牌，内置的 `auth-error-handler` 中间件会在收到 401 时执行刷新并重试请求：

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

> `AuthenticationClient` 才是真实的类——不存在 `AuthManager`、`setTokens` 或 `clear()`。请使用 `setAuth()` / `clearAuth()` / `logout()` 和 `getToken()`。

## 构造函数选项 {#constructor-options}

`new AuthenticationClient(options: AuthOptions)` —— 所有字段均为可选：

| 选项 | 默认值 | 说明 |
| ---- | ------ | ---- |
| `storage` | `new MemoryTokenStorage()` | 一个 `TokenStorage` 实例（见下文）。**默认安全**——存于内存，而非 localStorage。 |
| `storageKey` | `'netron_auth_token'` | 便捷配置：若省略 `storage` 但设置了 `storageKey`，则会自动创建 `LocalTokenStorage(storageKey)` |
| `autoRefresh` | `true` | 在过期前定时调度刷新 |
| `refreshThreshold` | `5 * 60_000` | 在 `expiresAt` 之前提前多少毫秒刷新 |
| `autoAttach` | `true` | 自动将令牌附加到发出的请求 |
| `refreshConfig` | — | `{ endpoint, method?, headers?, buildBody? }` |
| `logoutConfig` | — | `{ endpoint, method?, headers?, includeToken? }` |
| `inactivityConfig` | `{ timeout: 30*60_000, events: ['click','keypress','mousemove'] }` | 空闲自动登出 |
| `crossTabSync` | `{ enabled: true, syncKey: 'netron_auth_sync' }` | 跨标签页同步登录/登出状态 |
| `transport` | — | 令牌传输策略（Bearer / Cookie / Hybrid —— 见下文） |

## 存储后端 {#storage-backends}

`storage` 接收一个 `TokenStorage` **实例**（而非字符串）。`@omnitron-dev/netron-browser` 内置了四种实现：

| 类 | 持久范围 | 适用场景 |
| -- | -------- | -------- |
| `MemoryTokenStorage` | 不持久化（刷新页面即清除） | **默认。** 安全性最高；用户刷新页面后需重新认证 |
| `LocalTokenStorage(key?)` | 跨标签页关闭与页面刷新 | 长生命周期会话；适用于大多数应用 |
| `SessionTokenStorage(key?)` | 跨页面刷新（仅限当前标签页） | “未勾选记住我”场景 |
| `NoopTokenStorage` | — | Cookie 模式——浏览器持有 HttpOnly Cookie，客户端不存储任何内容 |

```typescript
import { LocalTokenStorage, MemoryTokenStorage, NoopTokenStorage }
  from '@omnitron-dev/netron-browser';

new AuthenticationClient({ storage: new LocalTokenStorage('myapp:token') });
```

`TokenStorage` 接口包含 `getToken() / setToken() / removeToken() / hasToken()`，以及通用的 `getValue() / setValue() / removeValue()`（客户端会随令牌一起持久化序列化后的上下文）。

### 令牌传输策略（Bearer / Cookie / Hybrid） {#token-transports-bearer--cookie--hybrid}

令牌如何发送到服务端由可插拔的 `IClientTokenTransport`（T#176）决定。通过 `transport` 传入其中一种策略：

| 传输策略 | 发送内容 | 用途 |
| -------- | -------- | ---- |
| `BearerClientTokenTransport` | `Authorization: Bearer <token>` 请求头（在 WS 上额外附加 `?token=`） | 默认的 Bearer 令牌模型 |
| `CookieClientTokenTransport` | 不附加令牌——设置 `credentials: 'include'` 以使浏览器自动发送 HttpOnly Cookie | Cookie 模式认证（需搭配 `NoopTokenStorage`） |
| `HybridClientTokenTransport` | 两者兼有——Cookie 凭证 + Bearer 请求头 | 迁移期 / 双模式 |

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

完成认证后，你需要将一个 `AuthResult`（即服务端认证任务返回的数据结构）交给客户端：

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

`setAuth(result)` 会从 `metadata.accessToken` 读取访问令牌、从 `metadata.refreshToken` 读取刷新令牌，并使用 `context.token.expiresAt` 进行主动刷新。如果只有裸令牌（没有完整结果对象），请使用 `setToken(token, context?)`。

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

主动刷新（`autoRefresh` + `refreshThreshold`）用于应对时钟偏差和慢速网络；被动响应式的 `auth-error-handler` 中间件则用于兜底处理在请求中途发生令牌过期触发的刷新。

### 并发请求去重 {#concurrent-request-deduplication}

`refreshToken()` 会通过单个共享的 `refreshPromise` 合并并发调用——当多个请求同时收到 401 时，它们会共享同一次刷新请求，而不会同时向刷新端点发起多次请求。

## 跨标签页同步 {#cross-tab-sync}

启用 `crossTabSync: { enabled: true }` 后，某一个标签页中的登录/登出操作会通过存储的 `storage` 事件传播到其他标签页（客户端会向 `crossTabSync.syncKey` 写入一条记录）：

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

（`enableCrossTabSync()` / `disableCrossTabSync()` 可在运行时动态开关该功能。）跨标签页认证同步使用的是 `storage` 事件，与独立的多标签页 WebSocket 主节点选举特性无关。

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

超时到期时，客户端会触发 `'inactivity'` 事件，调用 `onInactivity`（若已提供），随后执行 `clearAuth()`。在你的应用中订阅该事件以作出响应：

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

netron-react 的 `AuthProvider` 封装了认证生命周期并暴露 `useAuth()`。登录通过 Provider 的 `onLogin` 处理函数执行；组件中调用 `login` / `logout`（完整 Provider API 请参阅 [netron-react 认证章节](./react.md#authentication)）：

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

`<AuthGuard>` 在已认证时渲染子组件，否则渲染其 `fallback`（也可配置 `redirectTo`）；`<GuestGuard>` 则恰好相反。`<RoleGuard role="…">` / `<PermissionGuard permission="…">` 用于基于 RBAC 控制访问。

### 基于角色控制的内容 {#role-gated-content}

```tsx
import { useAuth } from '@omnitron-dev/netron-react/auth';

function AdminPanel() {
  const { hasRole } = useAuth();
  if (!hasRole('admin')) return null;
  return <DestructiveOperations />;
}
```

`hasRole(role)` 检查上下文中的 `roles`；`hasAnyRole(roles)` / `hasAllRoles(roles)` 用于数组多角色判断场景。

## 带 2FA 的登录流程 {#sign-in-flow-with-2fa}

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

两步式流程可以在不需要时不展示 2FA 输入框，使其与密码表单分离。（在 React 中，建议优先使用 `useAuth().login(values)` —— 它会运行 Provider 的 `onLogin` 并自动为你调用 `setAuth`。）

## 使用 WebAuthn / 通行密钥的登录流程 {#sign-in-flow-with-webauthn--passkey}

```typescript
const challenge  = await client.invoke('auth', 'getWebAuthnChallenge', [{ email }]);
const credential = await navigator.credentials.get({ publicKey: challenge });
const result     = await client.invoke('auth', 'verifyWebAuthn', [{ credential }]);
auth.setAuth(result);
```

客户端不关心认证来源——无论采用何种方式，`setAuth` 都以相同的方式存储结果。

## 编程方式访问令牌（高级） {#programmatic-token-access-advanced}

```typescript
const token   = auth.getToken();              // string | undefined (synchronous)
const isAuth  = auth.isAuthenticated();
const context = auth.getContext();            // AuthContext | undefined (userId, roles, …)
const session = auth.getSessionMetadata();    // { sessionId, loginTime, … } | undefined
const headers = auth.getAuthHeaders();        // e.g. { Authorization: 'Bearer …' }
```

适用于在 RPC 客户端之外直接调用 `fetch`（如文件上传、第三方 SDK）的场景——将 `getAuthHeaders()` 合并进你的请求即可。

## 自定义刷新 {#custom-refresh}

`refreshConfig` 用于定制刷新请求——当刷新接口不是普通的 `POST { refreshToken }` 时，可以使用 `buildBody` / `headers` / `method`：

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

## 安全注意事项 {#security-considerations}

- **默认存储为内存** —— 默认即安全。仅在确实需要跨页面刷新持久化时才选择 `LocalTokenStorage`，并且务必了解存放在 localStorage 中的令牌可被同源下的任何脚本读取（一旦发生 XSS 即会导致令牌泄露）。
- **HttpOnly Cookie** 可免疫 XSS，但需要配合 CSRF 防护——请使用 `CookieClientTokenTransport` + `NoopTokenStorage` 搭配 `csrf` 中间件（`createCsrfMiddleware`）。请选定一种模型并始终保持一致。
- **切勿记录令牌日志。** 即使在 `debug` 级别也不要记录。
- **非活跃超时**对于共享/公共计算机尤为重要——默认 30 分钟；对于管理后台界面建议设置得更短。
- **令牌轮换钩子**（`auth.on('token-refreshed', …)`）可用于在安全仪表盘中展示会话轮换情况。

## 最佳实践 {#best-practices}

- **每个应用仅创建一个 `AuthenticationClient` 实例**，并在发出任何 RPC 调用前完成接入。
- **将其挂载到传输客户端**（`new HttpClient({ url, auth })`），以便令牌自动流转；同时添加 `createAuthErrorMiddleware` 以支持 401 自动刷新。
- **提供真实的 `expiresAt`**（通过返回结果的 `context.token.expiresAt`），使 `autoRefresh` 能够提前主动刷新，而不是每个周期都先失败一次请求再刷新。
- **保持启用 `crossTabSync: { enabled: true }`**，除非你有明确的不启用理由。

## 反模式 {#anti-patterns}

- **同时在 Cookie 和 localStorage 中存储令牌。** 请只选择一种传输模型；混合方案会导致刷新和清除状态时出现缺陷。
- **尝试调用 `AuthManager` / `setTokens`。** 这些 API 并不存在——应使用 `AuthenticationClient` 以及 `setAuth` / `clearAuth`。

## 另请参阅 {#see-also}

- [netron-react 认证](./react.md#authentication) —— React Provider 与守卫组件
- [中间件](./middleware.md) —— `createAuthMiddleware`、`createAuthErrorMiddleware`、`createCsrfMiddleware`
- [Cookie 模式认证](../../auth/index.md) —— 封闭平台的 Cookie 模型
