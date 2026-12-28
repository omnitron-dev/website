---
sidebar_position: 4
id: "zh/titan/netron/authentication"
slug: "/zh/docs/titan/netron/authentication"
title: "身份认证"
description: "Netron 层的 AuthenticationManager、AuthorizationManager、BuiltInPolicies 与 AuthConfig 参考文档。"
locale: "zh"
canonicalId: "titan/netron/authentication"
canonicalSha256: "afb248ee5b81d2e0"
---

# 身份认证 {#authentication}

:::info
本页面是 `AuthConfig`、PolicyEngine 与 `BuiltInPolicies` 库的 Netron 层参考文档。如需了解端到端的授权体系（权限语法、按用户覆盖、RLS 桥接、审计），请从[身份认证与授权](../../auth/index.md)开始阅读。如需了解编译为下文 `@Auth({policies})` 形式的高层门面装饰器，请参阅[权限 → 作用域](../../auth/permissions.md#scopes)。
:::

Netron 将**身份认证**（调用方是谁？）与**授权**（是否允许该调用方执行此操作？）分离：两个管理器，一个共享的策略引擎，以及可组合的策略。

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
| `AuthenticationManager` | 验证凭证，生成认证上下文 |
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

在应用启动时，将认证管理器与授权管理器传入 `netron.configureAuth`。[会话教程](../../tutorial/03-auth.md#wire-the-module)演示了如何在 HTTP 监听器启动前将共享会话预设连接到 PostgreSQL 并挂载这两个管理器。

## 跨传输层的统一调用决策 {#one-invocation-decision-across-transports}

HTTP 和持久化 Netron 传输层使用相同的授权决策流程：先检查已注册的服务 ACL，再检查声明的方法级要求，最后应用可选的 `authDefaultDeny`。缺少认证或授权管理器绝不会使显式受保护的方法失效。请配置所需的身份和策略提供程序；权限不足的请求会在方法执行前被拒绝。

当 `authDefaultDeny: true` 时，已发布的方法需要配置 ACL 或显式的授权声明。单独的 `@Public()` 仅表示暴露接口，并不代表授予权限。如需允许匿名访问，必须显式声明。如果服务实例不可用或缺少授权元数据，系统会返回服务不可用错误，而不会绕过检查。HTTP 管线在配置阶段需要提供对等节点日志记录器，以便失败的检查能够走正常的诊断路径。

服务选择发生在授权之前。ACL 和策略评估使用的是精确的已发布服务标识，批量 HTTP 调用亦然。选择某个服务版本绝不会去评估另一个版本的权限。

## 通过网关转发 {#forwarding-through-a-gateway}

在另一个 Netron 端点上发布远程 `Interface` 会创建一个委托边界。请在该网关上为转发的服务或方法注册一个 `AuthorizationManager` ACL。Netron 会在转发前依据该 ACL 检查实际的传入调用方；网关自身的上游凭证不会向其客户端授予访问权限。缺少 ACL 将拒绝请求，包括匿名请求和豁免 HTTP 认证的请求。ACL 吊销会立即生效于现有连接上的后续调用和属性操作。

上游服务仍然会应用其自身的守卫。定义中仅携带传输层限制，而非可执行的授权策略，因此网关必须声明自己的委托策略。通过接口进行的受信任本地调用仍保留其进程内契约。建议优先使用细粒度的方法授权和显式的服务版本。

## 认证上下文 {#auth-context}

每次经过认证的调用都会携带一个认证上下文，包含以下字段：

```typescript
{
  userId:       string;
  roles:        string[];
  permissions:  string[];
  scopes?:      string[];                // optional
  token?:       { /* … */ };             // optional, integration extras
  metadata?:    Record<string, any>;     // optional
}
```

这正是 `AuthConfig` 策略所匹配的对象。（`userId`、`roles` 和 `permissions` 为必填项；`scopes` 为可选项。）

## `@Auth(config)` — 配置方法 {#authconfig--configuring-a-method}

`AuthConfig`（来自 `@omnitron-dev/titan/decorators`）：

```typescript
interface AuthConfig {
  roles?:        string[];     // ANY role grants access
  permissions?:  string[];     // ALL required
  scopes?:       string[];     // ALL OAuth2 scopes required
  policies?:     string[] | { all: string[] } | { any: string[] } | PolicyExpression;
  allowAnonymous?: boolean;
  inherit?:      boolean;      // inherit class-level policies
  override?:     boolean;      // override class-level policies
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

同样的配置也支持通过 `@Public` 内联传入：

```typescript
@Public({ auth: { scopes: ['orders:read'] } })
async list() { /* … */ }
```

每个项目选择一种风格即可。

## `BuiltInPolicies` — 可复用的策略定义 {#builtinpolicies--reusable-policy-definitions}

`BuiltInPolicies` 命名空间用于生成可注册到策略引擎的策略定义：

```typescript
import { BuiltInPolicies } from '@omnitron-dev/titan/netron/auth';

const policies = [
  BuiltInPolicies.requireRole('admin'),
  BuiltInPolicies.requireAnyRole(['admin', 'support']),
  BuiltInPolicies.requireAllRoles(['user', 'verified']),
  BuiltInPolicies.requirePermission('users:read'),
  // …~18 helpers in the source: requireAnyPermission, requireScope,
  // requireResourceOwner, requireIP, requireRateLimit, …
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

传递给 `evaluate` 的上下文是一个 `ExecutionContext`（`{ auth?, service?, method?: { name, args }, resource?, environment?, request? }`）。注意上下文中**没有** `context.args`（请使用 `context.method?.args`），也**没有** DI 钩子——请通过闭包捕获策略所需的依赖。在任意 `@Public()` 服务方法中，可通过 `@omnitron-dev/titan/netron` 提供的 `getCurrentInvocationContext()` 读取当前调用已验证的认证与请求元数据。

## 审计日志、会话、Origin 校验与 WebSocket 认证 {#audit-sessions-origin-and-ws-auth}

除策略引擎外，`@omnitron-dev/titan/netron/auth` 与 `@omnitron-dev/titan/netron/transport/websocket` 还导出了配套的安全构建模块：

| 导出项 | 入口路径 | 作用 |
| --- | --- | --- |
| `AuditLogger` / `FileAuditAdapter` / `MemoryAuditAdapter` | `@omnitron-dev/titan/netron/auth` | 基于文件或内存接收器的结构化认证/RPC 审计日志 |
| `SessionManager` | `@omnitron-dev/titan/netron/auth` | 服务端会话跟踪与吊销检查 |
| `createOriginMiddleware` / `readRequestOrigin` | `@omnitron-dev/titan/netron/auth` | 针对基于 Cookie 认证的浏览器请求的精确 `Origin` 校验 |
| `createCompositeCookieBearer` / `CompositeTokenTransport` | `@omnitron-dev/titan/netron/auth` | 同时支持 HttpOnly Cookie 或 `Authorization: Bearer` 令牌 |
| `WebSocketAuthHandler` / `createWebSocketAuthHandler` | `@omnitron-dev/titan/netron/transport/websocket` | 认证升级握手并针对每次 WS 调用重新校验凭证 |

## 类级别与方法级别 {#class-level-vs-method-level}

两者均可使用；针对特定方法时，方法级别会覆盖类级别：

```typescript
@Service('orders@1.0.0')
@Auth({ scopes: ['orders:*'] })                     // class-level default
class OrdersService {
  @Public()                                          // inherits class-level
  async list() { /* … */ }

  @Public()
  @Auth({ allowAnonymous: true })                    // override
  async listPublic() { /* … */ }

  @Public()
  @Auth({ roles: ['admin'] })                        // override
  async deleteAll() { /* … */ }
}
```

可使用 `AuthConfig` 中的 `inherit` / `override` 标志来控制细粒度场景下的组合语义。

## 在监听前安装 HTTP 权限校验 {#install-http-authority-before-listening}

请在启动 HTTP 传输层之前配置原生认证和 Cookie 安全性。切勿在 `afterStart` 钩子中去修改传输层的私有中间件管线：此时套接字已经可以接收请求了。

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

HTTP 服务器会在对等节点绑定期间、调用 `listen` 之前，为单次调用和批量调用同时安装这些安全门禁。在传输层启动后再配置 HTTP 安全性将被拒绝。对首次登录豁免双重提交 CSRF 校验，并不意味着同时豁免 Origin 检查。

`httpSecurity.authenticateEndpoint` 用于控制内置的 `/netron/authenticate` 端点。为兼容现有客户端，其默认值为 `'enabled'`。拥有自建原生登录服务的应用应将其设为 `'disabled'`：此时内置路由会直接返回 404，既不会执行凭证提供程序，也不会返回认证上下文。当其启用时，即使请求未携带 Cookie，也会强制执行已配置的 Origin 策略。RPC CSRF 豁免列表不会使该端点豁免于 Origin 校验。

在调用服务之前，Node HTTP 传输层会以 HTTP 413 拒绝声明大小或流式请求体超过 `maxRequestSize` 的请求。此类拒绝绝不能逃逸出 Node 请求回调或导致服务器终止。此外，客户端断开连接也会取消挂起的响应流，包括在连接已关闭之后响应才准备就绪的情况。

凭证验证器可以针对数据库解析不透明会话，而不必使用 JWT。如果角色或会话的吊销必须立即作用于紧随其后的下一个请求，且不存在显式的缓存失效协议，请禁用认证令牌缓存。敏感的状态变更应在修改凭证的同一事务内重新检查会话归属权。

`issueTokens` 和 `clearTokens` 通过原生请求作用域发布 Cookie。切勿信任或接受来自客户端的令牌签发元数据或 `authContext`。HTTP 传输层会根据已验证的凭证重建权限。使用 `withAuthRLSContext` 的服务可以通过 `getCurrentRLSAuthContext()` 读取当前服务端作用域；匿名调用必须接收属于自己的空作用域，而不能继承外层执行者。

## 凭证校验失败与服务故障的区别 {#verification-failure-versus-service-failure}

凭证被拒绝与凭证验证器不可用具有不同的语义。对于验证器成功完成检查但予以拒绝的令牌，应返回常规的无效凭证结果。对于数据库、身份提供程序或同类验证基础设施发生的故障，请抛出 `AuthenticationUnavailableError`。原生认证超时也会产生相同的不可用结果。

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

不可用的验证器会返回 HTTP 503 及稳定的错误码 `authentication_unavailable`；它不会执行匿名处理程序，也不会清除 Cookie。这一区分在单次请求以及顺序和并行批量请求中均得以保留。这使得编辑器在服务中断期间能够保留草稿，同时不会基于缓存的浏览器身份授予任何权限。对外返回的响应会省略底层的数据库或提供程序错误信息。

## 失败语义 {#failure-semantics}

Netron 的执行校验路径会抛出一个携带错误**码**的普通 `TitanError`（而非 `AuthError`/`PermissionError` 子类）：

| 失败场景 | 抛出异常 | 错误码 / 状态码 |
| ---------------------------------- | -------------------------------------------- | ---------------------------- |
| 无凭证 | `TitanError` | `UNAUTHORIZED` / 401 |
| 无效令牌 | `TitanError` | `UNAUTHORIZED` / 401 |
| 已认证但策略拒绝 | `TitanError` | `FORBIDDEN` / 403 |

请根据错误**码**而非类类型进行区分——例如比较 `err.code === ErrorCode.UNAUTHORIZED` 与 `ErrorCode.FORBIDDEN`（或 401/403 HTTP 状态码）。errors 模块中确实存在 `AuthError` / `PermissionError` 类（两者均继承自继承了 `TitanError` 的 `HttpError`），但认证层不会实例化它们，因此 `instanceof AuthError` 无法匹配抛出的认证错误。

## 反模式 {#anti-patterns}

- **在方法体中编写认证检查。** 这会破坏策略框架。请使用 `@Auth(...)`。内联检查会导致策略重复，并逐渐与代码库其余部分产生偏差。
- **使用单一超级作用域（`'admin'`）。** 扁平的作用域模型在业务增长后会迅速崩溃。建议优先采用层级化的作用域（`orders:*`、`orders:read`、`orders:write`），以便授予最小必要权限。
- **将认证作为唯一检查。** 认证只回答*谁*能调用，并不判断*输入是否合法*或*资源是否处于正确状态*。请结合 `@Validate` 和领域校验一同使用。
