---
sidebar_position: 4
id: "zh/titan/netron/authentication"
slug: "/zh/docs/titan/netron/authentication"
title: "身份认证"
description: "AuthenticationManager、AuthorizationManager、BuiltInPolicies 与 AuthConfig 参考。"
locale: "zh"
canonicalId: "titan/netron/authentication"
canonicalSha256: "8db9496d94a979fd"
---

# 身份认证 {#authentication}

:::info
本页是 Netron 层中关于 `AuthConfig`、PolicyEngine 以及 `BuiltInPolicies` 库的参考文档。如需了解端到端的授权体系（权限语法、用户级覆盖、RLS 桥接、审计），请先参阅[身份认证与授权](../../auth/index.md)。如需了解可编译为下文 `@Auth({policies})` 形式的高层门面装饰器，请参阅[权限 → 作用域](../../auth/permissions.md#scopes)。
:::

Netron 将**身份认证**（调用方是谁？）与**授权**（该调用方是否被允许执行此操作？）分离。两个管理器，一个共享的策略引擎，以及可组合的策略。

导入路径：

```typescript
import {
  AuthenticationManager,
  AuthorizationManager,
  PolicyEngine,
  BuiltInPolicies,
} from '@omnitron-dev/titan/netron/auth';
```

## 两个管理器 {#the-two-managers}

| 管理器                   | 职责                                                         |
| ------------------------ | ------------------------------------------------------------ |
| `AuthenticationManager`  | 验证凭据，生成认证上下文                                     |
| `AuthorizationManager`   | 根据认证上下文评估策略                                       |

```mermaid
flowchart LR
  Req[Incoming RPC call]
  Req --> Authn[AuthenticationManager<br/>validate JWT / token]
  Authn -->|valid| Ctx[AuthContext<br/>userId, roles, scopes]
  Authn -->|invalid| F1[TitanError<br/>UNAUTHORIZED / 401]
  Ctx --> Authz[AuthorizationManager<br/>evaluate policies]
  Authz -->|allowed| Method[Method body]
  Authz -->|denied| F2[TitanError<br/>FORBIDDEN / 403]
```

在应用启动时，将身份认证管理器和授权管理器传递给 `netron.configureAuth`。[会话教程](../../tutorial/03-auth.md#wire-the-module)将共享会话预设连接到 PostgreSQL，并在 HTTP 监听器启动之前挂载这两个管理器。

## 跨传输层的统一调用决策 {#one-invocation-decision-across-transports}

HTTP 与持久化的 Netron 传输层使用相同的授权决策流程：先检查已注册的服务 ACL，再检查声明的方法要求，最后应用可选的 `authDefaultDeny`。缺少身份认证或授权管理器绝不会禁用已显式受保护的方法。请配置所需的身份和策略提供程序；权限不足的请求会在方法执行前被拒绝。

当 `authDefaultDeny: true` 时，已发布的方法必须具有 ACL 或显式的授权声明。单独的 `@Public()` 仅表示暴露接口，并不代表允许访问。请显式声明有意的匿名访问。不可用的服务实例或缺失的授权元数据会产生服务不可用错误，而不会绕过检查。HTTP 管道在配置期间需要传入对端日志记录器（peer logger），以便失败的检查走正常的诊断路径。

服务选择发生在授权之前。系统会使用精确的已发布服务标识来执行 ACL 和策略评估，包括批量 HTTP 调用。选择某个版本绝不会评估另一个版本的权限。

## 通过网关转发 {#forwarding-through-a-gateway}

在另一个 Netron 端点上发布远程 `Interface` 会创建一个委派边界。请在该网关上为转发的服务或方法注册 `AuthorizationManager` ACL。Netron 会在转发前针对该 ACL 检查实际的传入调用方；网关的上游凭据不会授予其客户端访问权限。缺少 ACL 将拒绝请求，包括匿名请求和 HTTP 身份认证豁免请求。ACL 吊销对现有连接上的后续调用和属性操作同样生效。

上游服务仍会应用其自身的守卫。接口定义仅携带传输限制，而非可执行的授权策略，因此网关必须声明其自身的委派策略。通过接口进行的受信任本地调用会保留其进程内契约。建议优先使用细粒度的方法授权和显式的服务版本。

## 认证上下文 {#auth-context}

每次通过身份认证的调用都会携带一个包含以下字段的认证上下文：

```typescript
{
  userId:       string;
  roles:        string[];
  permissions:  string[];
  scopes?:      string[];                // optional
  claims?:      Record<string, unknown>; // optional token claims
  token?:       { /* … */ };             // optional, integration extras
  metadata?:    Record<string, any>;     // optional
}
```

这就是 `AuthConfig` 策略进行匹配的对象。（`userId`、`roles` 和 `permissions` 为必填项；`scopes`、`claims`、`token` 和 `metadata` 为可选项。）

## `@Auth(config)` —— 配置方法 {#authconfig--configuring-a-method}

`AuthConfig`（来自 `@omnitron-dev/titan/decorators`）：

```typescript
interface AuthConfig {
  roles?:        string[];     // ANY role grants access
  permissions?:  string[];     // ALL required
  scopes?:       string[];     // ALL OAuth2 scopes required
  policies?:     string[] | { all: string[] } | { any: string[] } | PolicyExpression;
  allowAnonymous?: boolean;
  inherit?:      boolean;      // declared on type; not evaluated at runtime in v0.4.48
  override?:     boolean;      // declared on type; not evaluated at runtime in v0.4.48
}
```

用法：

```typescript
import { Public, Auth } from '@omnitron-dev/titan/decorators';

@Service('orders@1.0.0')
class OrdersService {
  @Public()
  @Auth({ scopes: ['orders:read'] })
  async list() { /* … */ }

  @Public()
  @Auth({ roles: ['admin'] })
  async deleteAll() { /* … */ }

  @Public()
  @Auth({ allowAnonymous: true })          // explicit anonymous
  async ping() { /* … */ }

  @Public()
  @Auth({ policies: { any: ['policy:admin', 'policy:resource-owner'] } })
  async modifyResource(id: string) { /* … */ }
}
```

相同的配置也可以通过 `@Public` 内联传入：

```typescript
@Public({ auth: { scopes: ['orders:read'] } })
async list() { /* … */ }
```

每个项目请统一选择一种风格。

## `BuiltInPolicies` —— 可复用的策略定义 {#builtinpolicies--reusable-policy-definitions}

`BuiltInPolicies` 命名空间用于生成可注册到策略引擎中的策略定义：

```typescript
import { BuiltInPolicies } from '@omnitron-dev/titan/netron/auth';

const policies = [
  BuiltInPolicies.requireRole('admin'),
  BuiltInPolicies.requireAnyRole(['admin', 'support']),
  BuiltInPolicies.requireAllRoles(['user', 'verified']),
  BuiltInPolicies.requirePermission('users:read'),
  // 21 built-in helpers in v0.4.48: requireAuth, requireAnyPermission,
  // requirePermissionPattern, requireScope, requireAnyScope,
  // requireResourceOwner, requireTenantIsolation, requireAttribute,
  // requireEnvironment, requireFeatureFlag, requireIP, requireIPRange,
  // blockIP, requireTimeWindow, requireBusinessHours, rateLimit, …
];

// Register them with the engine:
policyEngine.registerPolicies(policies);   // array form; single: registerPolicy(p)
```

在 `AuthConfig` 中按名称引用：

```typescript
@Auth({ policies: ['role:admin'] })
async deleteAll() { /* … */ }
```

策略名称遵循辅助函数所示的命名约定（`role:admin`、`role:any:admin,support` 等）——注册时会根据辅助函数的逻辑设置名称。

## 自定义策略 {#custom-policies}

一个策略就是一个 `PolicyDefinition`：

```typescript
import type { PolicyDefinition } from '@omnitron-dev/titan/netron/auth';

const IsResourceOwner: PolicyDefinition = {
  name:        'resource:owner',
  description: 'Caller must own the resource referenced by the first argument',
  evaluate: async (context) => {
    const resourceId = context.method?.args?.[0];      // method args live here
    const userId = context.auth?.userId;
    if (!userId || typeof resourceId !== 'string') return { allowed: false, reason: 'Missing identity or resource' };
    const resource = await ordersRepo.findById(resourceId);
    const allowed = resource?.userId === userId;
    return {
      allowed,
      reason: allowed ? 'Owner' : 'Not owner',
    };
  },
};

policyEngine.registerPolicies([IsResourceOwner]);

class Orders {
  @Public()
  @Auth({ policies: ['resource:owner'] })
  async getOrder(orderId: string) { return ordersRepo.findById(orderId); }
}
```

传递给 `evaluate` 的上下文是一个 `ExecutionContext`（`{ auth?, service?, method?: { name, args }, resource?, environment?, request? }`）。请注意，上下文中**没有** `context.args`（请使用 `context.method?.args`），也**没有** DI 钩子——请通过闭包捕获策略所需的依赖项。在任何 `@Public()` 服务方法内部，可通过 `@omnitron-dev/titan/netron` 提供的 `getCurrentInvocationContext()` 读取当前调用经验证的认证信息和请求元数据。

## 审计日志、会话、Origin 校验与 WebSocket 认证 {#audit-sessions-origin-and-ws-auth}

除策略引擎外，`@omnitron-dev/titan/netron/auth` 和 `@omnitron-dev/titan/netron/transport/websocket` 还导出了配套的安全构建模块：

| 导出项 | 入口路径 | 作用 |
| --- | --- | --- |
| `AuditLogger` / `FileAuditAdapter` / `MemoryAuditAdapter` | `@omnitron-dev/titan/netron/auth` | 基于文件或内存接收器的结构化认证/RPC 审计日志 |
| `SessionManager` | `@omnitron-dev/titan/netron/auth` | 服务端会话跟踪与吊销检查 |
| `createOriginMiddleware` / `readRequestOrigin` | `@omnitron-dev/titan/netron/auth` | 针对使用 Cookie 认证的浏览器请求进行精确的 `Origin` 验证 |
| `createCompositeCookieBearer` / `CompositeTokenTransport` | `@omnitron-dev/titan/netron/auth` | 同时支持仅限 HTTP 访问的 Cookie（HttpOnly Cookie）或 `Authorization: Bearer` 令牌 |
| `WebSocketAuthHandler` / `createWebSocketAuthHandler` | `@omnitron-dev/titan/netron/transport/websocket` | 对升级握手进行身份认证，并在每次 WebSocket 调用时重新验证凭据 |
| `Netron.setTransportAuthContext(transportName, context)` | `@omnitron-dev/titan/netron` | 将固定的环境 `AuthContext` 绑定到受信任的本地传输（例如 `0600` 权限的 Unix 套接字） |
| `@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`, `@RequirePermission`, `@RequireAdmin`, `@RlsProtected`, `RlsGuardError`, `withSystemRLSContext`, `mapAuthToRLSContext`, `mapAuthToRLSAuthContext` | `@omnitron-dev/titan/netron/auth` & `@omnitron-dev/titan/module/rls` | RLS 守卫装饰器以及认证上下文到 RLS 上下文的映射器 |

## 服务级 ACL 与方法级 `@Auth` {#class-level-vs-method-level}

:::warning{title="`@Auth` 在 `v0.4.48` 中仅适用于方法级别"}
**切勿**将 `@Auth(...)` 放置在 `@Service` 类声明上：`@Auth` 被类型定义为方法装饰器，且 Netron 的授权器仅检查方法级别的 `METHOD_AUTH` 元数据（它绝不会读取类级别的 `@Auth` 或 `AuthConfig.inherit` / `override`）。
:::

若要在服务的每个方法上强制执行默认策略，同时允许覆盖单个方法，请在 `AuthorizationManager` 上注册服务 ACL（在方法 ACL 上使用 `__override: true` 以替换服务默认策略），并在 `NetronOptions` 中启用 `authDefaultDeny: true`——可通过 `new Netron(logger, { authDefaultDeny: true })` 或 `Application.create({ config: { netron: { authDefaultDeny: true } } })` 进行配置（注意：`netron.configureAuth(...)` 仅接受 `{ tokenTransport?, allowedOrigins?, httpSecurity? }`，不接受 `authDefaultDeny`）。若要在 `Netron` 之外执行独立的 ACL 检查，请直接将 `{ authDefaultDeny: true }` 传递给 `new AuthorizationManager(logger, { authDefaultDeny: true })`（要求在超级管理员绕过之前必须存在匹配的 ACL；独立的 `AuthorizationManager` 不会检查方法装饰器）：

```typescript
authorizationManager.registerServiceACL('orders@1.0.0', {
  scopes: ['orders:*'],
  methods: {
    listPublic: { allowAnonymous: true, __override: true },
    deleteAll:  { roles: ['admin'],     __override: true },
  },
});

@Service('orders@1.0.0')
class OrdersService {
  @Public()
  async list() { /* covered by service ACL */ }

  @Public()
  @Auth({ allowAnonymous: true })
  async listPublic() { /* explicit anonymous */ }

  @Public()
  @Auth({ roles: ['admin'] })
  async deleteAll() { /* requires admin role */ }
}
```

## 在监听前安装 HTTP 权限校验 {#install-http-authority-before-listening}

请在启动 HTTP 传输层之前配置原生身份认证和 Cookie 安全选项。不要在 `afterStart` 钩子中去修改传输层的私有中间件管道：此时套接字已经可以接收请求了。

```typescript
import { CookieTokenTransport, CsrfManager } from '@omnitron-dev/titan/netron/auth';

const csrf = new CsrfManager({
  headerName: 'X-CSRF-Token',
  cookie: { name: 'app_csrf', path: '/', secure: true, sameSite: 'Lax' },
});
netron.configureAuth(authenticationManager, authorizationManager, {
  tokenTransport: new CookieTokenTransport({
    accessCookie: { name: 'app_session', path: '/', httpOnly: true, secure: true, sameSite: 'Lax' },
    csrf,
  }),
  httpSecurity: {
    authenticateEndpoint: 'disabled', // Auth.login owns the application's sign-in flow
    origin: { allowedOrigins: ['https://app.example'], alwaysEnforce: true },
    csrf: { csrf, accessCookieName: 'app_session', exempt: ['Auth.login'] },
  },
});
```

HTTP 服务器会在对端绑定阶段（即 `listen` 之前）为单次调用和批量调用安装这些守卫。在传输层启动后再配置 HTTP 安全选项将会被拒绝。对初次登录豁免双提交（double-submit）CSRF 校验，并不意味着豁免其 Origin 校验。

`httpSecurity.authenticateEndpoint` 控制内置的 `/netron/authenticate` 端点。为兼容现有客户端，其默认值为 `'enabled'`。拥有自定义原生登录服务的应用程序应将其设置为 `'disabled'`：此时内置路由将返回 404，既不会执行凭据提供程序，也不会返回认证上下文。当启用该端点时，即使未发送 Cookie，它也会强制执行所配置的 Origin 策略。RPC CSRF 豁免列表不会豁免该端点的 Origin 验证。

在调用服务之前，Node HTTP 传输层会以 HTTP 413 拒绝声明大小或流式传输大小超过 `maxRequestSize` 的请求体。该拒绝处理不得逃逸出 Node 请求回调或导致服务器终止。此外，客户端断开连接也会取消挂起的响应流，包括当响应在连接已关闭后才就绪的情况。

凭据验证器可以针对数据库解析不透明会话（opaque session）；并不强制要求使用 JWT。`AuthenticationManager` 默认会缓存已验证的令牌（`60_000` 毫秒 TTL，`10_000` 条目），并在每次准入时浅克隆 `AuthContext`（`bindToken`），使共享同一主体的两个令牌或设备在 `contextTokens` 中保持独立；针对限定方法作用域的服务令牌，它会将服务端解析的 `{ transport, serviceName, methodName }` 传递给 `validateToken(token, target)`；如果缓存失效操作与正在进行的检查发生竞态，则返回 `AuthenticationUnavailableError`（HTTP `503`）。在源端吊销会话后，请在**每一个**服务实例上使本地缓存失效（调用 `netron.revokeToken` / `netron.revokeUserSessions`，并在使缓存失效前先提交源端变更）——或者如果吊销必须在下一次 HTTP 或实时 WebSocket 调用上立即生效而无需跨实例失效通知，请禁用身份认证令牌缓存。敏感的状态变更应在修改凭据的同一事务内重新检查会话归属权。

`issueTokens` 和 `clearTokens` 通过原生请求作用域发布 Cookie。绝不要接受来自客户端的令牌签发元数据或 `authContext`。HTTP 传输层会根据已验证的凭据重建权限。使用 `withAuthRLSContext` 的服务可以通过 `getCurrentRLSAuthContext()` 读取当前服务端作用域；匿名调用必须获得各自独立的空作用域，而不能继承外层调用方的身份。

## 验证失败与服务故障的区别 {#verification-failure-versus-service-failure}

凭据被拒绝与凭据验证器不可用具有不同的语义。对于验证器成功检查但拒绝的令牌，应返回常规的无效凭据结果。对于数据库、身份提供程序或同类验证基础设施故障，请抛出 `AuthenticationUnavailableError`。原生身份认证超时也使用相同的不可用结果。

```typescript
import { AuthenticationUnavailableError } from '@omnitron-dev/titan/netron/auth';

async function validateToken(token: string) {
  let session;
  try { session = await sessions.resolve(token); }
  catch (cause) {
    throw new AuthenticationUnavailableError(cause instanceof Error ? cause : undefined);
  }
  if (!session) throw new Error('invalid_session');
  return session.authContext;
}
```

不可用的验证器会返回带有稳定错误码 `authentication_unavailable` 的 HTTP 503 响应；它不会执行匿名处理程序，也不会清除 Cookie。这一区分在单次请求以及顺序和并行批处理请求中均会保留。这使编辑器能够在服务中断期间保留草稿，同时又不会基于缓存的浏览器身份授予权限。公开响应中会省略底层的数据库或提供程序错误信息。

## 失败语义 {#failure-semantics}

Netron 的执行校验路径会抛出携带错误**代码**的普通 `TitanError`（而非 `AuthError`/`PermissionError` 子类）：

| 失败情况                           | 抛出异常                                     | 错误代码 / 状态码            |
| ---------------------------------- | -------------------------------------------- | ---------------------------- |
| 缺少凭据                           | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| 令牌无效                           | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| 已认证但策略拒绝                   | `TitanError`                                 | `FORBIDDEN` / 403            |

请根据**错误代码**而非异常类进行区分——例如比较 `err.code === ErrorCode.UNAUTHORIZED` 与 `ErrorCode.FORBIDDEN`（或 401/403 HTTP 状态码）。错误模块中确实存在 `AuthError` / `PermissionError` 类（两者均继承自 `HttpError`，而 `HttpError` 又继承自 `TitanError`），但认证层不会实例化它们，因此 `instanceof AuthError` 无法匹配抛出的认证错误。

## 反模式 {#anti-patterns}

- **在方法体中进行认证检查。** 这会破坏策略框架的作用。
  请使用 `@Auth(...)`。内联检查不仅会重复定义策略，还会与代码库其余部分逐渐脱节。
- **单一超级作用域（`'admin'`）。** 扁平的作用域模型在业务增长时会难以维护。
  请优先使用层级作用域（`orders:*`、`orders:read`、`orders:write`），以便授予最小权限。
- **将认证作为唯一检查。** 认证只决定*谁*可以调用，并不决定*输入是否有效*或*资源是否处于正确状态*。
  请结合 `@Validate` 与领域校验一起使用。
