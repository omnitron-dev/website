---
sidebar_position: 4
id: "zh/titan/netron/authentication"
slug: "/zh/docs/titan/netron/authentication"
title: "身份认证"
description: "AuthenticationManager、AuthorizationManager、BuiltInPolicies 与 AuthConfig。"
locale: "zh"
canonicalId: "titan/netron/authentication"
canonicalSha256: "fc3e0c30af8d6401"
---

# 身份认证 {#authentication}

:::info
本页是 `AuthConfig`、PolicyEngine 以及 `BuiltInPolicies` 库的 Netron 层参考文档。如需了解端到端的授权体系（权限语法、用户级覆盖、RLS 桥接、审计），请从[身份认证与授权](../../auth/index.md)开始。如需了解编译为下方 `@Auth({policies})` 形式的高层门面装饰器，请参阅[权限 → 作用域](../../auth/permissions.md#scopes)。
:::

Netron 将**身份认证**（调用方是谁？）与**授权**（该调用方是否被允许执行此操作？）分离开来：两个管理器、一个共享的策略引擎，以及可组合的策略。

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
| `AuthenticationManager` | 验证凭据并生成认证上下文 |
| `AuthorizationManager` | 基于认证上下文评估策略 |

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

在应用启动时，将身份认证管理器和授权管理器传给 `netron.configureAuth`。[会话教程](../../tutorial/03-auth.md#wire-the-module)会将共享会话预设连接到 PostgreSQL，并在 HTTP 监听器启动前挂载这两个管理器。

## 跨传输层的统一调用决策 {#one-invocation-decision-across-transports}

HTTP 和持久连接 Netron 传输使用相同的授权决策流程：先检查已注册的服务 ACL，再检查声明的方法要求，最后应用可选的 `authDefaultDeny`。缺少身份认证或授权管理器绝不会禁用显式受保护的方法。请配置所需的身份和策略提供程序；权限不足的请求会在方法执行前被拒绝。

当 `authDefaultDeny: true` 时，已发布的方法必须具有 ACL 或显式的授权声明。单独使用 `@Public()` 仅表示对外暴露，并不代表授予访问权限。如有意允许匿名访问，请显式声明。服务实例不可用或缺少授权元数据时，系统会返回服务不可用错误，而不会跳过检查。HTTP 管道在配置阶段需要传入 peer 日志记录器，以确保检查失败时具有正常的诊断路径。

服务选择在授权之前进行。ACL 和策略评估使用的是精确的已发布服务标识（包括批量 HTTP 调用）。选择某个版本时绝不会评估其他版本的权限。

## 通过网关转发 {#forwarding-through-a-gateway}

在另一个 Netron 端点发布远程 `Interface` 会建立一个委派边界。请在该网关上为转发的服务或方法注册 `AuthorizationManager` ACL。Netron 会在转发前根据该 ACL 检查实际传入的调用方；网关自身的认证上游凭据不会自动授予其客户端访问权限。缺少 ACL 时将拒绝请求，包括匿名请求和豁免 HTTP 身份认证的请求。ACL 撤销会作用于现有连接上的后续调用及属性操作。

上游服务仍会执行其自身的守卫逻辑。接口定义携带的是传输限制，而非可执行的授权策略，因此网关必须声明自己的委派策略。通过接口进行的受信任本地调用仍保留其进程内契约。建议优先采用最小粒度的方法授权和显式的服务版本。

## 认证上下文 {#auth-context}

每次经过身份认证的调用都会携带一个包含以下字段的认证上下文：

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

## `@Auth(config)` — 配置方法 {#authconfig--configuring-a-method}

`AuthConfig`（来自 `@omnitron-dev/titan/decorators`）：

```typescript
interface AuthConfig {
  roles?:        string[];     // ANY role grants access
  permissions?:  string[];     // ALL required
  scopes?:       string[];     // ALL OAuth2 scopes required
  policies?:     string[] | { all: string[] } | { any: string[] } | PolicyExpression;
  allowAnonymous?: boolean;
  inherit?:      boolean;      // declared on type; not evaluated at runtime in v0.4.46
  override?:     boolean;      // declared on type; not evaluated at runtime in v0.4.46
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

每个项目任选一种风格即可。

## `BuiltInPolicies` — 可复用的策略定义 {#builtinpolicies--reusable-policy-definitions}

`BuiltInPolicies` 命名空间会生成可注册到策略引擎的策略定义：

```typescript
import { BuiltInPolicies } from '@omnitron-dev/titan/netron/auth';

const policies = [
  BuiltInPolicies.requireRole('admin'),
  BuiltInPolicies.requireAnyRole(['admin', 'support']),
  BuiltInPolicies.requireAllRoles(['user', 'verified']),
  BuiltInPolicies.requirePermission('users:read'),
  // 21 built-in helpers in v0.4.46: requireAuth, requireAnyPermission,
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

策略名称遵循辅助函数所示的约定（如 `role:admin`、`role:any:admin,support` 等）——注册时会根据辅助函数的逻辑自动设置名称。

## 自定义策略 {#custom-policies}

策略是一个 `PolicyDefinition`：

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

传入 `evaluate` 的上下文是一个 `ExecutionContext`（`{ auth?, service?, method?: { name, args }, resource?, environment?, request? }`）。注意上下文中**没有** `context.args`（请使用 `context.method?.args`），也**没有**依赖注入（DI）钩子——请通过闭包捕获策略所需的依赖项。在任何 `@Public()` 服务方法内部，都可以通过 `@omnitron-dev/titan/netron` 提供的 `getCurrentInvocationContext()` 读取当前调用经验证的认证信息与请求元数据。

## 审计日志、会话、来源检查与 WebSocket 身份认证 {#audit-sessions-origin-and-ws-auth}

除策略引擎外，`@omnitron-dev/titan/netron/auth` 和 `@omnitron-dev/titan/netron/transport/websocket` 还导出了配套的安全构建块：

| 导出项 | 入口点 | 作用 |
| --- | --- | --- |
| `AuditLogger` / `FileAuditAdapter` / `MemoryAuditAdapter` | `@omnitron-dev/titan/netron/auth` | 结构化身份认证/RPC 审计日志记录，支持文件或内存接收端 |
| `SessionManager` | `@omnitron-dev/titan/netron/auth` | 服务端会话跟踪与撤销检查 |
| `createOriginMiddleware` / `readRequestOrigin` | `@omnitron-dev/titan/netron/auth` | 针对使用 Cookie 认证的浏览器请求进行精确的 `Origin` 验证 |
| `createCompositeCookieBearer` / `CompositeTokenTransport` | `@omnitron-dev/titan/netron/auth` | 同时支持仅 HTTP Cookie 或 `Authorization: Bearer` 令牌 |
| `WebSocketAuthHandler` / `createWebSocketAuthHandler` | `@omnitron-dev/titan/netron/transport/websocket` | 对升级握手进行身份认证，并在每次 WS 调用时重新验证凭据 |
| `Netron.setTransportAuthContext(transportName, context)` | `@omnitron-dev/titan/netron` | 为受信任的本地传输（例如权限为 `0600` 的 Unix 套接字）绑定固定的环境 `AuthContext` |
| `@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`, `@RequirePermission`, `@RequireAdmin`, `@RlsProtected`, `RlsGuardError`, `withSystemRLSContext`, `mapAuthToRLSContext`, `mapAuthToRLSAuthContext` | `@omnitron-dev/titan/netron/auth` & `@omnitron-dev/titan/module/rls` | RLS 守卫装饰器以及身份认证到 RLS 上下文的映射器 |

## 服务级 ACL 与方法级 `@Auth` {#class-level-vs-method-level}

:::warning{title="`@Auth` 在 `v0.4.46` 中仅支持方法级"}
请**不要**将 `@Auth(...)` 放置在 `@Service` 类声明上：`@Auth` 的类型定义是方法装饰器，且 Netron 的授权器仅检查方法级的 `METHOD_AUTH` 元数据（不会读取类级的 `@Auth` 或 `AuthConfig.inherit` / `override`）。
:::

若要在服务的所有方法上强制执行默认策略，同时允许对单个方法进行覆盖，请在 `AuthorizationManager` 上注册服务 ACL（在方法 ACL 上使用 `__override: true` 以替换服务默认策略），并在 `netron.configureAuth(...)` 中启用 `authDefaultDeny: true`——或者对于独立的 ACL 检查，直接向 `new AuthorizationManager(logger, { authDefaultDeny: true })` 传入 `{ authDefaultDeny: true }`（要求在超级管理员绕过前存在匹配的 ACL；独立的 `AuthorizationManager` 不会检查方法装饰器）：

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

## 在开始监听前安装 HTTP 权限机制 {#install-http-authority-before-listening}

请在启动 HTTP 传输之前配置原生身份认证和 Cookie 安全策略。切勿在 `afterStart` 钩子中侵入传输的私有中间件管道：此时套接字已经可以接收请求了。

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

HTTP 服务器会在 `listen` 之前的 peer 绑定阶段为单次调用和批量调用安装这些检查闸门。在传输启动后配置 HTTP 安全性会被拒绝。豁免初次登录的双重提交 CSRF 检查并不豁免其 Origin 检查闸门。

`httpSecurity.authenticateEndpoint` 控制内置的 `/netron/authenticate` 端点。为兼容现有客户端，其默认值为 `'enabled'`。拥有自定义原生登录服务的应用应将其设为 `'disabled'`：此时内置路由将直接返回 404，既不会执行凭据提供程序，也不会返回认证上下文。启用该端点时，即使请求未发送 Cookie，它仍会强制执行已配置的 Origin 策略。RPC CSRF 豁免列表不会豁免该端点的 Origin 验证。

对于声明大小或流式传输请求体超过 `maxRequestSize` 的请求，Node HTTP 传输会在调用服务前以 HTTP 413 拒绝。此类拒绝不得逃逸出 Node 请求回调或导致服务器终止。客户端断开连接也会取消挂起的响应流，包括响应在连接关闭之后才准备就绪的情况。

凭据验证器可以针对数据库解析不透明会话，而无需使用 JWT。`AuthenticationManager` 默认会缓存已验证的令牌（`60_000` ms TTL，`10_000` 条目），在每次准入（`bindToken`）时浅克隆 `AuthContext`，以使共享同一主体的两个令牌或设备在 `contextTokens` 中保持独立；对于作用域限定到方法的服务令牌，会向 `validateToken(token, target)` 传入服务端解析出的 `{ transport, serviceName, methodName }`；如果缓存失效与正在进行的检查发生竞态，则返回 `AuthenticationUnavailableError`（HTTP `503`）。在源端撤销会话后，请务必在**每一个**服务实例上使本地缓存失效（先提交源端变更，再调用 `netron.revokeToken` / `netron.revokeUserSessions`）——或者如果要求撤销操作必须在下一次 HTTP 或活动 WebSocket 调用时立即生效且不依赖跨实例失效通知，请禁用身份认证令牌缓存。敏感状态转换应在变更凭据的同一个事务内重新检查会话归属权。

`issueTokens` 和 `clearTokens` 会通过原生请求作用域发布 Cookie。绝不要接受来自客户端的令牌签发元数据或 `authContext`。HTTP 传输会根据已验证的凭据重建权限。使用 `withAuthRLSContext` 的服务可以通过 `getCurrentRLSAuthContext()` 读取当前服务端作用域；匿名调用必须接收其自身独立的空作用域，而不能继承外层执行者。

## 验证失败与服务故障的区分 {#verification-failure-versus-service-failure}

被拒绝的凭据与不可用的凭据验证器具有不同的语义。对于验证器成功检查但予以拒绝的令牌，应返回常规的无效凭据结果。对于数据库、身份提供程序或同等验证基础设施故障，应抛出 `AuthenticationUnavailableError`。原生身份认证超时也使用相同的不可用结果。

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

不可用的验证器会返回 HTTP 503 及稳定的错误码 `authentication_unavailable`；它不会执行匿名处理程序，也不会清除 Cookie。这一区分在单次请求以及顺序和并行批处理中均会保留。这使编辑器能够在服务中断期间保留草稿，同时又不会基于缓存的浏览器身份授予权限。公开响应会省略底层的数据库或提供程序错误信息。

## 失败语义 {#failure-semantics}

Netron 的鉴权执行路径会抛出一个携带错误**代码**（而非 `AuthError`/`PermissionError` 子类）的普通 `TitanError`：

| 失败情况                           | 抛出异常                                     | 错误代码 / 状态码            |
| ---------------------------------- | -------------------------------------------- | ---------------------------- |
| 无凭据                             | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| 令牌无效                           | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| 已认证但策略拒绝                   | `TitanError`                                 | `FORBIDDEN` / 403            |

请依据错误**代码**而非异常类来区分——例如判断 `err.code === ErrorCode.UNAUTHORIZED` 还是 `ErrorCode.FORBIDDEN`（或 401/403 HTTP 状态码）。错误模块中确实存在 `AuthError` / `PermissionError` 类（两者均继承自 `HttpError`，而 `HttpError` 继承自 `TitanError`），但认证层并不会实例化它们，因此 `instanceof AuthError` 无法匹配抛出的认证错误。

## 反模式 {#anti-patterns}

- **在方法体中进行认证检查。** 这会破坏策略框架的作用。请使用 `@Auth(...)`。内联检查会重复策略逻辑，并与代码库中的其余部分产生偏差。
- **单一超级作用域（`'admin'`）。** 扁平的作用域模型在业务扩展后会难以维护。建议采用层级化的作用域（`orders:*`、`orders:read`、`orders:write`），以便按最小权限原则进行授权。
- **仅做认证检查。** 认证只决定了*谁*可以调用，并不能说明*输入是否有效*或*资源是否处于正确状态*。请将其与 `@Validate` 和领域检查结合使用。
