---
sidebar_position: 4
id: "zh/titan/netron/authentication"
slug: "/zh/docs/titan/netron/authentication"
title: "认证"
description: "AuthenticationManager、AuthorizationManager、BuiltInPolicies 与 AuthConfig 参考。"
locale: "zh"
canonicalId: "titan/netron/authentication"
canonicalSha256: "0c81f0ef39b8f233"
---

# 认证 {#authentication}

:::info
本页是 `AuthConfig`、PolicyEngine 与 `BuiltInPolicies` 库的 Netron 层参考文档。如需了解端到端的授权体系（权限语法、按用户覆盖、RLS 桥接、审计），请从[认证与授权](../../auth/index.md)开始阅读。如需了解最终会编译为下文 `@Auth({policies})` 形式的高层门面装饰器，请参见[权限 → 作用域](../../auth/permissions.md#scopes)。
:::

Netron 将**认证**（调用方是谁？）与**授权**（该调用方是否被允许执行此操作？）分离开来。两个管理器、一个共享策略引擎，以及可组合的策略。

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
| ------------------------ | ----------------------------------------------------------- |
| `AuthenticationManager` | 校验凭据并生成认证上下文 |
| `AuthorizationManager` | 根据认证上下文评估策略 |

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

在应用启动时，将认证管理器与授权管理器传入 `netron.configureAuth`。[会话教程](../../tutorial/03-auth.md#wire-the-module)会将共享会话预设连接到 PostgreSQL，并在 HTTP 监听器启动前挂载这两个管理器。

## 跨传输层的统一调用决策 {#one-invocation-decision-across-transports}

HTTP 与持久化的 Netron 传输层使用相同的授权决策流程：先检查已注册的服务 ACL，再检查声明的方法要求，最后检查可选的 `authDefaultDeny`。缺少认证或授权管理器绝不会使显式受保护的方法失效。请配置所需的身份与策略提供方；权限不足的请求会在方法执行前被拒绝。

启用 `authDefaultDeny: true` 时，公开的方法必须具备 ACL 或显式的授权声明。单独使用 `@Public()` 仅表示暴露方法，并不代表授予权限。有意开放的匿名访问必须显式声明。服务实例不可用或缺少授权元数据时，系统会返回服务不可用错误，而不是跳过检查。HTTP 管道在配置阶段需要传入对等方日志记录器（peer logger），以便失败的检查能够走正常的诊断路径。

服务选择在授权之前进行。ACL 与策略评估使用精确的已发布服务标识，批量 HTTP 调用也是如此。选择某个版本绝不会评估另一个版本的权限。

## 通过网关转发 {#forwarding-through-a-gateway}

在另一个 Netron 端点上发布远程 `Interface` 会建立一道委托边界。请在该网关处为转发的服务或方法注册 `AuthorizationManager` ACL。Netron 会在转发前根据该 ACL 校验实际的传入调用方；网关自身的认证上游凭据不会向其客户端授予访问权限。缺少 ACL 时请求将被拒绝，包括匿名请求和 HTTP 认证豁免请求。ACL 撤销会立即作用于现有连接上的后续调用及属性操作。

上游服务仍会执行其自身的守卫。接口定义只携带传输限制，不携带可执行的授权策略，因此网关必须声明自己的委托策略。通过接口进行的受信任本地调用会保留其进程内契约。建议优先使用细粒度的方法授权和显式的服务版本。

## 认证上下文 {#auth-context}

每次经过认证的调用都会携带一个包含以下字段的认证上下文：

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

`AuthConfig` 策略正是基于这些字段进行匹配的。（其中 `userId`、`roles` 和 `permissions` 为必填项；`scopes`、`claims`、`token` 和 `metadata` 为可选项。）

## `@Auth(config)` —— 配置方法认证 {#authconfig--configuring-a-method}

`AuthConfig`（来自 `@omnitron-dev/titan/decorators`）：

```typescript
interface AuthConfig {
  roles?:        string[];     // ANY role grants access
  permissions?:  string[];     // ALL required
  scopes?:       string[];     // ALL OAuth2 scopes required
  policies?:     string[] | { all: string[] } | { any: string[] } | PolicyExpression;
  allowAnonymous?: boolean;
  inherit?:      boolean;      // declared on type; not evaluated at runtime in v0.4.49
  override?:     boolean;      // declared on type; not evaluated at runtime in v0.4.49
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

每个项目建议统一选用一种风格。

## `BuiltInPolicies` —— 可复用的策略定义 {#builtinpolicies--reusable-policy-definitions}

`BuiltInPolicies` 命名空间用于生成可注册到策略引擎中的策略定义：

```typescript
import { BuiltInPolicies } from '@omnitron-dev/titan/netron/auth';

const policies = [
  BuiltInPolicies.requireRole('admin'),
  BuiltInPolicies.requireAnyRole(['admin', 'support']),
  BuiltInPolicies.requireAllRoles(['user', 'verified']),
  BuiltInPolicies.requirePermission('users:read'),
  // 21 built-in helpers in v0.4.49: requireAuth, requireAnyPermission,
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

策略名称遵循辅助函数中展示的约定（`role:admin`、`role:any:admin,support` 等）—— 注册时会根据辅助函数的逻辑确定名称。

## 自定义策略 {#custom-policies}

一条策略即是一个 `PolicyDefinition`：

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

传入 `evaluate` 的上下文是一个 `ExecutionContext`（`{ auth?, service?, method?: { name, args }, resource?, environment?, request? }`）。请注意，上下文中**没有** `context.args`（请改用 `context.method?.args`），也**没有** DI 钩子——请在闭包中捕获策略所需的依赖项。在任何 `@Public()` 服务方法内部，都可以通过 `@omnitron-dev/titan/netron` 提供的 `getCurrentInvocationContext()` 读取当前调用经验证的认证信息与请求元数据。

## 审计日志、会话、Origin 校验与 WebSocket 认证 {#audit-sessions-origin-and-ws-auth}

除策略引擎外，`@omnitron-dev/titan/netron/auth` 与 `@omnitron-dev/titan/netron/transport/websocket` 还导出了配套的安全构建模块：

| 导出项 | 入口路径 | 作用 |
| --- | --- | --- |
| `AuditLogger` / `FileAuditAdapter` / `MemoryAuditAdapter` | `@omnitron-dev/titan/netron/auth` | 基于文件或内存接收器的结构化认证/RPC 审计日志 |
| `SessionManager` | `@omnitron-dev/titan/netron/auth` | 服务端会话跟踪与撤销检查 |
| `createOriginMiddleware` / `readRequestOrigin` | `@omnitron-dev/titan/netron/auth` | 针对使用 Cookie 认证的浏览器请求的精确 `Origin` 校验 |
| `createCompositeCookieBearer` / `CompositeTokenTransport` | `@omnitron-dev/titan/netron/auth` | 同时支持 HTTP-only Cookie 与 `Authorization: Bearer` 令牌 |
| `WebSocketAuthHandler` / `createWebSocketAuthHandler` | `@omnitron-dev/titan/netron/transport/websocket` | 认证升级握手并按次重新校验 WebSocket 调用凭据 |
| `Netron.setTransportAuthContext(transportName, context)` | `@omnitron-dev/titan/netron` | 为受信任的本地传输层（例如 `0600` 权限的 Unix 套接字）绑定固定的环境 `AuthContext` |
| `@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`, `@RequirePermission`, `@RequireAdmin`, `@RlsProtected`, `RlsGuardError`, `withSystemRLSContext`, `mapAuthToRLSContext`, `mapAuthToRLSAuthContext` | `@omnitron-dev/titan/netron/auth` & `@omnitron-dev/titan/module/rls` | RLS 守卫装饰器以及认证上下文到 RLS 上下文的映射器 |

## 服务级 ACL 与方法级 `@Auth` {#class-level-vs-method-level}

:::warning{title="在 `v0.4.49` 中，`@Auth` 仅支持方法级"}
请**不要**将 `@Auth(...)` 标注在 `@Service` 类声明上：`@Auth` 的类型定义为方法装饰器，且 Netron 的授权器仅检查方法级的 `METHOD_AUTH` 元数据（它绝不会读取类级的 `@Auth` 或 `AuthConfig.inherit` / `override`）。
:::

若希望为服务中的所有方法强制应用默认策略，同时允许对个别方法进行覆盖，请在 `AuthorizationManager` 上注册服务 ACL（在方法 ACL 上设置 `__override: true` 以替换服务默认策略），并在 `NetronOptions` 中启用 `authDefaultDeny: true` —— 可通过 `new Netron(logger, { authDefaultDeny: true })` 或 `Application.create({ config: { netron: { authDefaultDeny: true } } })` 配置（注意：`netron.configureAuth(...)` 仅接受 `{ tokenTransport?, allowedOrigins?, httpSecurity? }`，不接受 `authDefaultDeny`）。对于在 `Netron` 之外进行的独立 ACL 检查，请直接将 `{ authDefaultDeny: true }` 传入 `new AuthorizationManager(logger, { authDefaultDeny: true })`（要求在超级管理员旁路生效前必须匹配到 ACL；独立使用的 `AuthorizationManager` 不会检查方法装饰器）：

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

## 在开始监听前安装 HTTP 权限校验 {#install-http-authority-before-listening}

请在启动 HTTP 传输层之前配置原生认证与 Cookie 安全策略。不要在 `afterStart` 钩子中去修改传输层的私有中间件管道：此时套接字已经可以接收请求了。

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

HTTP 服务器会在对等方绑定阶段（即 `listen` 之前）为单次调用和批量调用安装这些校验门控。传输层启动后再配置 HTTP 安全策略将被拒绝。免除首次登录的双重提交 CSRF 校验，并不会同时免除其 Origin 校验门控。

`httpSecurity.authenticateEndpoint` 用于控制内置的 `/netron/authenticate` 端点。为了兼容现有客户端，其默认值为 `'enabled'`。拥有独立原生登录服务的应用应将其设置为 `'disabled'`：此后内置路由会直接返回 404，既不会执行凭据提供方，也不会返回认证上下文。启用该端点时，即使请求未携带 Cookie，也会强制执行已配置的 Origin 策略。RPC CSRF 豁免列表不会豁免该端点的 Origin 校验。

对于声明长度或流式传输请求体超过 `maxRequestSize` 的请求，Node HTTP 传输层会在调用服务之前直接返回 HTTP 413 拒绝请求。拒绝过程不得抛出异常逃逸出 Node 请求回调或导致服务器终止。客户端断开连接时也会取消待处理的响应流，包括响应在连接关闭后才准备就绪的情况。

凭据校验器可以根据数据库解析不透明会话令牌（opaque session），并不强制使用 JWT。`AuthenticationManager` 默认会缓存已校验的令牌（TTL 为 `60_000` ms，容量为 `10_000` 条），在每次准入时对 `AuthContext` 执行浅拷贝（`bindToken`），使共享同一主体的两个令牌或设备在 `contextTokens` 中保持相互独立；它会使用原始令牌字符串调用 `validateToken(token)`，若缓存失效操作与正在进行的校验发生竞态，则会返回 `AuthenticationUnavailableError`（HTTP `503`）。在源端撤销会话后，请务必在**每一个**提供服务的实例上使本地缓存失效（调用 `netron.revokeToken` / `netron.revokeUserSessions`，且先提交源端变更再执行失效操作）—— 或者如果撤销操作必须在下一次 HTTP 或活跃 WebSocket 调用时立即生效且无法跨实例同步失效，则应禁用认证令牌缓存。涉及敏感状态变更时，应在修改凭据的同一事务内重新校验会话归属权。

`issueTokens` 与 `clearTokens` 会通过原生请求作用域下发 Cookie。切勿信任或接收来自客户端的令牌签发元数据或 `authContext`。HTTP 传输层会根据已校验的凭据重新构建权限上下文。使用 `withAuthRLSContext` 的服务可以通过 `getCurrentRLSAuthContext()` 读取当前服务端作用域；匿名调用必须获得各自独立的空作用域，而不能继承外层的执行主体。

## 凭据校验失败与服务故障的区别 {#verification-failure-versus-service-failure}

凭据被拒绝与凭据校验器不可用具有不同的语义。对于校验器成功检查后予以拒绝的令牌，应返回普通的无效凭据结果。对于数据库、身份提供方或同类校验基础设施发生的故障，则应抛出 `AuthenticationUnavailableError`。原生认证超时同样采用这种不可用结果。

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

校验器不可用时，系统会返回带有稳定错误码 `authentication_unavailable` 的 HTTP 503 响应；此时既不会执行匿名处理器，也不会清除 Cookie。这一区分在单次请求以及顺序和并行批量请求中均会保留。这使编辑器能够在服务中断期间保留草稿，同时又不会依据缓存的浏览器身份授予权限。公开响应中会省略底层的数据库或提供方错误细节。

## 失败语义 {#failure-semantics}

Netron 策略执行路径抛出的是携带错误**代码**（code）的普通 `TitanError`（而非 `AuthError`/`PermissionError` 子类）：

| 失败原因 | 抛出类型 | 错误码 / 状态码 |
| --- | --- | --- |
| 缺少凭据 | `TitanError` | `UNAUTHORIZED` / 401 |
| 令牌无效 | `TitanError` | `UNAUTHORIZED` / 401 |
| 已通过认证但被策略拒绝 | `TitanError` | `FORBIDDEN` / 403 |

请根据错误**代码**而非异常类来区分错误——例如对比 `err.code === ErrorCode.UNAUTHORIZED` 与 `ErrorCode.FORBIDDEN`（或 401/403 HTTP 状态码）。错误模块中确实存在 `AuthError` / `PermissionError` 类（两者均继承自 `HttpError`，后者又继承自 `TitanError`），但认证层并不会实例化它们，因此 `instanceof AuthError` 无法匹配抛出的认证错误。

## 反模式 {#anti-patterns}

- **在方法体中编写认证检查。** 这会架空策略框架。请使用 `@Auth(...)`。内联检查不仅会重复策略逻辑，还会逐渐与代码库其余部分脱节。
- **单一超级权限范围（`'admin'`）。** 扁平的权限范围模型在业务增长后会迅速失控。应优先采用层级权限范围（`orders:*`、`orders:read`、`orders:write`），以便按最小权限原则进行授权。
- **将认证作为唯一检查。** 认证只决定*谁*可以调用，并不决定*输入是否有效*或*资源是否处于正确状态*。请结合 `@Validate` 与领域校验一并使用。
