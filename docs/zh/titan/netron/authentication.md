---
sidebar_position: 4
id: "zh/titan/netron/authentication"
slug: "/zh/docs/titan/netron/authentication"
title: "身份验证"
description: "AuthenticationManager、AuthorizationManager、BuiltInPolicies 与 AuthConfig 参考。"
locale: "zh"
canonicalId: "titan/netron/authentication"
canonicalSha256: "3b6208d830934c84"
---

# 身份验证 {#authentication}

:::info
本页是 Netron 层关于 `AuthConfig`、PolicyEngine 与 `BuiltInPolicies` 库的参考文档。如需了解端到端的授权体系（权限语法、逐用户覆盖、RLS 桥接、审计），请从[身份验证与授权](../../auth/index.md)开始阅读。关于可编译为下文 `@Auth({policies})` 形式的高层门面装饰器，请参阅[权限 → 作用域](../../auth/permissions.md#scopes)。
:::

Netron 将**身份验证**（调用方是谁？）与**授权**（是否允许该调用方执行此操作？）分离。两个管理器、一个共享的策略引擎以及可组合的策略。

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

| 管理器 | 职责 |
| --- | --- |
| `AuthenticationManager` | 验证凭据，生成鉴权上下文 |
| `AuthorizationManager` | 根据鉴权上下文评估策略 |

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

在应用启动时，将身份验证管理器与授权管理器传入 `netron.configureAuth`。[会话教程](../../tutorial/03-auth.md#wire-the-module)将共享会话预设连接到 PostgreSQL，并在 HTTP 监听器启动前挂载这两个管理器。

## 跨传输层的统一调用决策 {#one-invocation-decision-across-transports}

HTTP 与持久化 Netron 传输层采用相同的授权决策流程：先检查已注册的服务 ACL，再检查声明的方法级要求，最后应用可选的 `authDefaultDeny`。缺少身份验证或授权管理器绝不会使显式受保护的方法失效。请配置所需的身份和策略提供方；权限不足的请求会在方法执行前被拒绝。

启用 `authDefaultDeny: true` 时，已发布的方法必须具备 ACL 或显式的授权声明。单独的 `@Public()` 仅表示对外暴露，并不代表授予权限。有意允许匿名访问时必须显式声明。服务实例不可用或缺少授权元数据时，系统会返回服务不可用错误，而不会绕过检查。HTTP 管道在配置期间需要传入对端日志记录器（peer logger），以便失败的检查走正常的诊断路径。

服务选择发生在授权之前。系统会使用精确的已发布服务标识来评估 ACL 与策略，批量 HTTP 调用亦然。选择某个服务版本时，绝不会去评估另一个版本的权限。

## 通过网关转发 {#forwarding-through-a-gateway}

在另一个 Netron 端点发布远程 `Interface` 会创建一个委派边界。请在该网关上为被转发的服务或方法注册 `AuthorizationManager` ACL。Netron 会在转发前依据该 ACL 检查实际的传入调用方；网关的上游凭据不会向其客户端授予访问权限。缺少 ACL 时会拒绝请求，包括匿名请求和豁免 HTTP 身份验证的请求。ACL 撤销会作用于现有连接上的后续调用和属性操作。

上游服务仍会执行其自身的守卫。接口定义仅携带传输限制，不携带可执行授权策略，因此网关必须声明自己的委派策略。通过接口进行的受信任本地调用会保留其进程内契约。建议优先采用细粒度的方法授权和显式的服务版本。

## 鉴权上下文 {#auth-context}

每次经过身份验证的调用都会携带一个鉴权上下文，包含以下字段：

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

`AuthConfig` 中的策略正是基于此上下文进行匹配的。（`userId`、`roles` 和 `permissions` 为必填项；`scopes`、`claims`、`token` 和 `metadata` 为可选项。）

## `@Auth(config)` —— 配置方法鉴权 {#authconfig--configuring-a-method}

`AuthConfig`（来自 `@omnitron-dev/titan/decorators`）：

```typescript
interface AuthConfig {
  roles?:        string[];     // ANY role grants access
  permissions?:  string[];     // ALL required
  scopes?:       string[];     // ALL OAuth2 scopes required
  policies?:     string[] | { all: string[] } | { any: string[] } | PolicyExpression;
  allowAnonymous?: boolean;
  inherit?:      boolean;      // declared on type; not evaluated at runtime in v0.4.43
  override?:     boolean;      // declared on type; not evaluated at runtime in v0.4.43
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

也可以通过 `@Public` 内联传入相同的配置：

```typescript
@Public({ auth: { scopes: ['orders:read'] } })
async list() { /* … */ }
```

每个项目请统一选择一种写法。

## `BuiltInPolicies` —— 可复用的策略定义 {#builtinpolicies--reusable-policy-definitions}

`BuiltInPolicies` 命名空间会生成可注册到策略引擎的策略定义：

```typescript
import { BuiltInPolicies } from '@omnitron-dev/titan/netron/auth';

const policies = [
  BuiltInPolicies.requireRole('admin'),
  BuiltInPolicies.requireAnyRole(['admin', 'support']),
  BuiltInPolicies.requireAllRoles(['user', 'verified']),
  BuiltInPolicies.requirePermission('users:read'),
  // 21 built-in helpers in v0.4.43: requireAuth, requireAnyPermission,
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

策略名称遵循辅助函数所示的命名约定（`role:admin`、`role:any:admin,support` 等）——注册时会根据辅助函数的逻辑自动设置名称。

## 自定义策略 {#custom-policies}

策略即是一个 `PolicyDefinition`：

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

传入 `evaluate` 的上下文是一个 `ExecutionContext`（`{ auth?, service?, method?: { name, args }, resource?, environment?, request? }`）。请注意上下文中**没有** `context.args`（请使用 `context.method?.args`），也**没有** DI 钩子——请通过闭包捕获策略所需的依赖。在任何 `@Public()` 服务方法内部，可通过 `@omnitron-dev/titan/netron` 提供的 `getCurrentInvocationContext()` 读取当前调用已验证的鉴权信息和请求元数据。

## 审计日志、会话、Origin 检查与 WebSocket 鉴权 {#audit-sessions-origin-and-ws-auth}

除策略引擎外，`@omnitron-dev/titan/netron/auth` 与 `@omnitron-dev/titan/netron/transport/websocket` 还导出了配套的安全构建模块：

| 导出项 | 入口点 | 作用 |
| --- | --- | --- |
| `AuditLogger` / `FileAuditAdapter` / `MemoryAuditAdapter` | `@omnitron-dev/titan/netron/auth` | 基于文件或内存输出的结构化鉴权/RPC 审计日志 |
| `SessionManager` | `@omnitron-dev/titan/netron/auth` | 服务端会话跟踪与撤销检查 |
| `createOriginMiddleware` / `readRequestOrigin` | `@omnitron-dev/titan/netron/auth` | 对基于 Cookie 鉴权的浏览器请求进行精确的 `Origin` 校验 |
| `createCompositeCookieBearer` / `CompositeTokenTransport` | `@omnitron-dev/titan/netron/auth` | 同时支持 HttpOnly Cookie 与 `Authorization: Bearer` 令牌 |
| `WebSocketAuthHandler` / `createWebSocketAuthHandler` | `@omnitron-dev/titan/netron/transport/websocket` | 验证升级握手并按次调用重新校验 WebSocket 凭据 |
| `Netron.setTransportAuthContext(transportName, context)` | `@omnitron-dev/titan/netron` | 为受信任的本地传输层（例如权限为 `0600` 的 Unix 套接字）绑定固定的环境 `AuthContext` |
| `@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`, `@RequirePermission`, `@RequireAdmin`, `@RlsProtected`, `RlsGuardError`, `withSystemRLSContext`, `mapAuthToRLSContext`, `mapAuthToRLSAuthContext` | `@omnitron-dev/titan/netron/auth` & `@omnitron-dev/titan/module/rls` | RLS 守卫装饰器及鉴权上下文到 RLS 上下文的映射器 |

## 服务级 ACL 与方法级 `@Auth` {#class-level-vs-method-level}

:::warning{title="在 `v0.4.43` 中 `@Auth` 仅适用于方法级"}
**切勿**将 `@Auth(...)` 放置在 `@Service` 类声明上：`@Auth` 的类型定义为方法装饰器，且 Netron 的授权器仅检查方法级的 `METHOD_AUTH` 元数据（不会读取类级的 `@Auth` 或 `AuthConfig.inherit` / `override`）。
:::

若要在服务的所有方法上强制执行默认策略，同时允许覆盖个别方法，请在 `AuthorizationManager` 上注册服务 ACL（在方法 ACL 上设置 `__override: true` 以替换服务默认策略），并在 `netron.configureAuth(...)` 中启用 `authDefaultDeny: true`：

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

## 在监听之前安装 HTTP 鉴权机制 {#install-http-authority-before-listening}

请在启动 HTTP 传输层之前配置原生身份验证与 Cookie 安全策略。切勿在 `afterStart` 钩子中去修改传输层的私有中间件管道：此时套接字已经可以接收请求了。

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

HTTP 服务器会在对端绑定期间（即 `listen` 之前）为单次调用和批量调用安装这些安全关卡。传输层启动后再配置 HTTP 安全策略会被拒绝。免除首次登录的双重提交 CSRF 检查，并不代表豁免 Origin 检查关卡。

`httpSecurity.authenticateEndpoint` 控制内置的 `/netron/authenticate` 端点。为兼容现有客户端，其默认值为 `'enabled'`。拥有自有原生登录服务的应用应将其设为 `'disabled'`：此时内置路由将直接返回 404，既不执行凭据提供方，也不返回鉴权上下文。当启用该端点时，即使未发送 Cookie，也会强制执行已配置的 Origin 策略。RPC CSRF 豁免列表不会豁免该端点的 Origin 校验。

在调用服务之前，Node HTTP 传输层会以 HTTP 413 拒绝声明大小或流式传输大小超过 `maxRequestSize` 的请求体。拒绝操作不得逃逸出 Node 请求回调或导致服务器终止。客户端断开连接也会取消挂起的响应流，包括连接关闭后响应才就绪的情况。

凭据验证器可以针对数据库解析不透明会话（opaque session），并不强制使用 JWT。如果角色或会话撤销必须立即在紧接着的下一次请求生效，且没有显式的缓存失效协议，请禁用身份验证令牌缓存。敏感的状态变更应在修改凭据的同一事务内重新检查会话归属。

`issueTokens` 与 `clearTokens` 通过原生请求作用域发布 Cookie。切勿接收来自客户端的令牌签发元数据或 `authContext`。HTTP 传输层会根据已验证的凭据重建权限。使用 `withAuthRLSContext` 的服务可以通过 `getCurrentRLSAuthContext()` 读取当前服务端作用域；匿名调用必须获得各自独立的空作用域，而不能继承外围调用方的作用域。

## 验证失败与服务故障的区分 {#verification-failure-versus-service-failure}

凭据被拒绝与凭据验证器不可用具有不同的语义。对于验证器成功检查并拒绝的令牌，请返回常规的无效凭据结果。对于数据库、身份提供方或等效验证基础设施故障，请抛出 `AuthenticationUnavailableError`。原生身份验证超时也会使用相同的不可用结果。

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

当验证器不可用时，系统会返回 HTTP 503 及稳定的错误码 `authentication_unavailable`；此时不会执行匿名处理器，也不会清除 Cookie。无论在单次请求还是顺序/并行批量请求中，这种区分都会得到保留。这使编辑器能够在故障期间保留草稿，同时不会基于缓存的浏览器身份授予权限。对外公开的响应会省略底层的数据库或提供方错误详情。

## 失败语义 {#failure-semantics}

Netron 的强制执行路径会抛出一个带有错误**代码**的普通 `TitanError`（而非 `AuthError`/`PermissionError` 子类）：

| 失败情况 | 抛出类型 | 错误码 / 状态码 |
| --- | --- | --- |
| 缺少凭据 | `TitanError` | `UNAUTHORIZED` / 401 |
| 无效令牌 | `TitanError` | `UNAUTHORIZED` / 401 |
| 已验证身份但策略拒绝 | `TitanError` | `FORBIDDEN` / 403 |

请根据错误**代码**而非类来进行区分——例如对比 `err.code === ErrorCode.UNAUTHORIZED` 与 `ErrorCode.FORBIDDEN`（或 401/403 HTTP 状态码）。错误模块中确实存在 `AuthError` / `PermissionError` 类（二者均继承自扩展了 `TitanError` 的 `HttpError`），但鉴权层不会实例化它们，因此 `instanceof AuthError` 无法匹配抛出的鉴权错误。

## 反模式 {#anti-patterns}

- **在方法体内编写鉴权检查。** 这会破坏策略框架。请使用 `@Auth(...)`。内联检查不仅会重复策略逻辑，还会逐渐与代码库的其余部分产生偏差。
- **单一超级作用域（`'admin'`）。** 扁平的作用域模型在业务增长时会迅速崩溃。请优先使用分层作用域（`orders:*`、`orders:read`、`orders:write`），以便授予最小必要权限。
- **仅做鉴权检查。** 鉴权只解决*谁*能调用的问题，并不负责校验*输入是否有效*或*资源是否处于正确状态*。请结合 `@Validate` 与领域检查共同使用。
