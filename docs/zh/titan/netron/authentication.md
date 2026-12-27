---
sidebar_position: 4
id: "zh/titan/netron/authentication"
slug: "/zh/docs/titan/netron/authentication"
title: "身份认证"
description: "AuthenticationManager、AuthorizationManager、BuiltInPolicies 与 AuthConfig 参考。"
locale: "zh"
canonicalId: "titan/netron/authentication"
canonicalSha256: "c2b89a9f809f6372"
---

# 身份认证 {#authentication}

:::info
本页面是 Netron 层中关于 `AuthConfig`、PolicyEngine 与 `BuiltInPolicies` 库的参考文档。如需了解端到端的授权体系（权限语法、逐用户覆盖、RLS 桥接、审计），请从[身份认证与授权](../../auth/index.md)开始阅读。如需了解编译为下方 `@Auth({policies})` 形式的高层门面装饰器，请参阅[权限 → 作用域](../../auth/permissions.md#scopes)。
:::

Netron 将**身份认证**（调用方是谁？）与**授权**（该调用方是否被允许执行此操作？）分离。两个管理器、一个共享的策略引擎以及可组合的策略。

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
| `AuthenticationManager`  | 校验凭据并生成认证上下文 |
| `AuthorizationManager`   | 根据认证上下文评估策略 |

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

在应用启动时，将身份认证管理器和授权管理器传递给 `netron.configureAuth`。[会话教程](../../tutorial/03-auth.md#wire-the-module)将共享会话预设连接到 PostgreSQL，并在 HTTP 监听器启动前挂载这两个管理器。

## 跨传输层的统一调用决策 {#one-invocation-decision-across-transports}

HTTP 与持久化的 Netron 传输层采用相同的授权决策流程：先检查已注册的服务 ACL，再检查声明的方法要求，最后应用可选的 `authDefaultDeny`。缺少身份认证或授权管理器绝不会使显式受保护的方法失效。请配置所需的身份与策略提供程序；权限不足的请求会在方法执行前被拒绝。

当 `authDefaultDeny: true` 时，已发布的方法必须具有 ACL 或显式的授权声明。单独的 `@Public()` 仅表示暴露接口，并不代表允许访问。有意识的匿名访问需要显式声明。如果服务实例不可用或缺少授权元数据，系统会返回服务不可用错误，而不会绕过检查。HTTP 管道在配置阶段需要 peer logger，以便失败的检查能够走正常的诊断路径。

服务选择发生在授权之前。系统会使用确切的已发布服务标识来评估 ACL 与策略，批量 HTTP 调用也是如此。选择一个版本绝不会评估另一个版本的权限。

## 通过网关转发 {#forwarding-through-a-gateway}

在另一个 Netron 端点发布远程 `Interface` 会形成一个委托边界。请在该网关处为转发的服务或方法注册 `AuthorizationManager` ACL。Netron 会在转发前依据该 ACL 检查实际的传入调用方；网关自身的上游凭据不会授予其客户端访问权限。缺少 ACL 将拒绝请求，包括匿名请求及 HTTP 身份认证豁免请求。ACL 撤销同样适用于现有连接上的后续调用和属性操作。

上游服务仍然会执行其自身的守卫。定义中仅携带传输限制，不包含可执行的授权策略，因此网关必须声明自己的委托策略。通过接口进行的受信任本地调用会保留其进程内契约。建议优先使用细粒度的方法授权和显式的服务版本。

## 认证上下文 {#auth-context}

每次经过认证的调用都会携带一个包含以下字段的认证上下文：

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

`AuthConfig` 策略正是基于这些字段进行匹配的。（`userId`、`roles` 和 `permissions` 为必填项；`scopes` 为可选项。）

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

也可以通过 `@Public` 内联传入相同的配置：

```typescript
@Public({ auth: { scopes: ['orders:read'] } })
async list() { /* … */ }
```

请在每个项目中保持一种风格。

## `BuiltInPolicies` — 可复用的策略定义 {#builtinpolicies--reusable-policy-definitions}

`BuiltInPolicies` 命名空间生成可注册到策略引擎中的策略定义：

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

策略名称遵循辅助函数中所示的约定（`role:admin`、`role:any:admin,support` 等）——注册时会根据辅助函数的逻辑设置名称。

## 自定义策略 {#custom-policies}

策略即一个 `PolicyDefinition`：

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

传递给 `evaluate` 的上下文是一个 `ExecutionContext`（`{ auth?, service?, method?: { name, args }, resource?, environment?, request? }`）。请注意，上下文中**没有** `context.args`（请使用 `context.method?.args`），也**没有** DI 钩子——请通过闭包捕获策略所需的依赖项。确切的类型定义位于 `netron/auth/policy-engine.ts` 和 `netron/auth/types.ts`。

## 类级别与方法级别 {#class-level-vs-method-level}

两者均可使用；针对同一方法，方法级别会覆盖类级别的配置：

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

在精细场景下，可使用 `AuthConfig` 中的 `inherit` / `override` 标志控制组合语义。

## 在监听前安装 HTTP 权限检查 {#install-http-authority-before-listening}

在启动 HTTP 传输层之前配置原生身份认证和 Cookie 安全策略。切勿在 `afterStart` 钩子中侵入传输层的私有中间件管道：此时套接字已经可以接收请求了。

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

HTTP 服务器会在 `listen` 之前的 peer 绑定阶段，为单次调用和批量调用安装这些校验门控。在传输层启动后配置 HTTP 安全策略将被拒绝。免除首次登录的双重提交 CSRF 检查，并不意味着免除其 Origin 检查。

`httpSecurity.authenticateEndpoint` 控制内置的 `/netron/authenticate` 端点。为兼容现有客户端，其默认值为 `'enabled'`。拥有自有原生登录服务的应用应将其设为 `'disabled'`：此时内置路由将直接返回 404，既不执行凭据提供程序，也不返回认证上下文。启用时，即使未发送任何 Cookie，该端点也会强制执行已配置的 Origin 策略。RPC CSRF 豁免列表不会豁免此端点的 Origin 校验。

在调用服务之前，Node HTTP 传输层会对声明大小或流式请求体超过 `maxRequestSize` 的请求直接拒绝并返回 HTTP 413。该拒绝过程绝不能逃逸出 Node 请求回调或导致服务器终止。客户端断开连接也会取消挂起的响应流，包括响应在连接关闭后才就绪的情况。

凭据校验器可以通过数据库解析不透明会话，无需强制使用 JWT。如果角色或会话撤销必须在紧接着的下一次请求中生效，且没有显式的缓存失效协议，请禁用身份认证令牌缓存。敏感状态转换应在修改凭据的同一事务内重新核查会话归属权。

`issueTokens` 和 `clearTokens` 通过原生请求作用域发布 Cookie。绝不要接受来自客户端的令牌签发元数据或 `authContext`。HTTP 传输层会从已验证的凭据重建权限。使用 `withAuthRLSContext` 的服务可以通过 `getCurrentRLSAuthContext()` 读取当前服务器作用域；匿名调用必须接收其自身独立的空作用域，而不能继承外层调用方的上下文。

## 校验失败与服务故障的区别 {#verification-failure-versus-service-failure}

凭据被拒绝与凭据校验器不可用具有不同的语义。对于校验器成功检查并拒绝的令牌，请返回普通的无效凭据结果。对于数据库、身份提供程序或同类验证基础设施故障，请抛出 `AuthenticationUnavailableError`。原生身份认证超时也使用相同的不可用结果。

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

不可用的校验器会返回 HTTP 503 及稳定的错误码 `authentication_unavailable`；它不会执行匿名处理程序，也不会清除 Cookie。该区分在单次请求以及顺序和并行批量请求中均会保留。这使编辑器能够在故障期间保留草稿，同时又不会基于缓存的浏览器身份授予权限。公开响应中会省略底层的数据库或提供程序错误信息。

## 失败语义 {#failure-semantics}

Netron 强制执行路径会抛出一个带有错误**码**的普通 `TitanError`（而非 `AuthError`/`PermissionError` 子类）：

| 失败场景 | 抛出的异常 | 错误码 / 状态码 |
| ---------------------------------- | -------------------------------------------- | ---------------------------- |
| 无凭据 | `TitanError` | `UNAUTHORIZED` / 401 |
| 令牌无效 | `TitanError` | `UNAUTHORIZED` / 401 |
| 已认证但策略拒绝 | `TitanError` | `FORBIDDEN` / 403 |

请根据错误**码**进行区分，而不是异常类——例如 `err.code === ErrorCode.UNAUTHORIZED` 与 `ErrorCode.FORBIDDEN`（或 401/403 HTTP 状态码）。错误模块中确实存在 `AuthError` / `PermissionError` 类（两者均继承自继承了 `TitanError` 的 `HttpError`），但认证层并不会实例化它们，因此 `instanceof AuthError` 无法匹配抛出的认证错误。

## 反模式 {#anti-patterns}

- **在方法体中进行认证检查。** 这会破坏策略框架的作用。请使用 `@Auth(...)`。内联检查会导致策略重复，并逐渐与代码库其余部分产生偏差。
- **单一超级作用域（`'admin'`）。** 扁平的作用域模型在业务增长后会迅速崩溃。建议优先使用分层作用域（`orders:*`、`orders:read`、`orders:write`），以便授予最小权限。
- **将认证作为唯一检查。** 认证只回答*谁*可以调用，并不回答*输入是否有效*或*资源是否处于正确状态*。请结合 `@Validate` 与领域检查共同使用。
