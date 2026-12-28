---
sidebar_position: 14
id: "zh/omnitron/auth-rbac"
slug: "/zh/docs/omnitron/auth-rbac"
title: "身份认证与 RBAC"
description: "身份认证、会话、JWT、RBAC 角色以及 RLS 上下文传播。"
locale: "zh"
canonicalId: "omnitron/auth-rbac"
canonicalSha256: "d8ef9c175d1aee3d"
---

# 身份认证与 RBAC {#auth-rbac}

:::info
本页面涵盖**面向运维人员**的认证平面
（CLI、Web 应用、MCP、服务间通信）。如需了解与框架无关的
授权原语（权限语法、每用户覆盖规则、ABAC 条件、RLS 桥接、
审计日志），请从[身份认证与授权](../auth/index.md)开始阅读。
:::

Omnitron 在控制平面上对人类运维人员和机器身份进行身份认证。[控制台访问](./access.md)记录了由 Web 应用和 CLI 共享的已实现账号管理流程。下文关于终端用户身份的示例属于应用集成模式，而非额外的控制台登录方式。

## 三个身份平面 {#three-identity-surfaces}

| 平面 | 信任来源 | 认证流程 |
| ---- | -------- | -------- |
| 本地 CLI | 操作系统级文件权限（Unix 套接字 `0o600`） | 隐式管理员——无需 JWT |
| Web 应用 / 远程 CLI | 由 `OmnitronAuth.signIn` 签发的 JWT | 基于令牌的对等端；每次调用均检查当前权限 |
| 服务间通信（集群、车队、同步） | 通过已注册 SSH 连接获取的节点专用签名密钥 | 已认证对等端上的短期 `service_role` JWT |

您生态系统中的应用会引入**第四个**平面——终端用户向您的某个应用进行身份认证。推荐的模式（生产参考实现所采用）如下：

| 您的平面 | 信任来源 | 认证流程 |
| -------- | -------- | -------- |
| 终端用户 HTTP / WS 调用 | 由*您的*身份应用签发的 JWT | 扇出链路中的每个应用均验证同一个 JWT |

## 三个 RBAC 角色 {#three-rbac-roles}

| 角色 | 继承 | 可执行的操作 |
| ---- | ---- | ------------ |
| `viewer` | — | 只读：list / inspect / status / metrics / health / logs |
| `operator` | `viewer` | Viewer + 生命周期：start / stop / restart / reload / scale |
| `admin` | `operator`、`viewer` | Operator + 任意执行、SSH、自动化、shutdown / reloadConfig / secrets / setMetricsEnabled |

复制数据摄取与发件箱确认需要管理员或服务权限。操作员（operator）可以查看诊断信息，但不能伪造持久化凭据或释放排队记录。

方法通过 `VIEWER_ROLES`、`OPERATOR_ROLES` 和 `ADMIN_ROLES` 显式声明角色列表。`@omnitron-dev/access/roles` 中的共享层级还支持在账号和终端边界进行实时主体检查。未知角色不会获得任何隐式授权。

主节点上的人类令牌校验会从 PostgreSQL 读取当前账号角色。旧 JWT 中的角色声明无法保留已被降级的角色。`OmnitronAccess.describe()` 会根据运行中服务的装饰器和 Titan 授权规则派生出 UI 目录。参见[吊销行为](./access.md#change-roles-and-revoke-sessions)。

```typescript
// From the daemon RPC service:
@Public({ auth: { roles: VIEWER_ROLES } })   // ['admin','operator','viewer']
async list(): Promise<ProcessInfoDto[]> { /* ... */ }

@Public({ auth: { roles: OPERATOR_ROLES } }) // ['admin','operator']
async startApp(...) { /* ... */ }

@Public({ auth: { roles: ADMIN_ROLES } })    // ['admin']
async shutdown(...) { /* ... */ }

@Public({ auth: { allowAnonymous: true } })  // no token required
async ping() { /* ... */ }
```

→ 完整的方法级角色映射表请参阅[守护进程 / RPC 接口](./daemon.md#rpc-surface--omnitrondaemon-service)。

## 跨扇出应用的共享 JWT {#shared-jwt-across-fan-out-apps}

由一个身份归属方签发用户令牌；每个后端验证其签名，并向该归属方查询当前会话与授权。仅凭签名有效并不足以证明当前仍拥有权限。请将人类凭证与服务凭证置于显式的签发方控制之下，并按信任边界隔离签名密钥。

```mermaid
sequenceDiagram
  participant U as User
  participant App as Application backend
  participant Auth as Session authority
  participant DB as Canonical database
  U->>App: Request with access token
  App->>App: Verify signature, issuer and expiry
  App->>Auth: Authenticated session and subject lookup
  Auth->>DB: One consistent session, account and grants snapshot
  DB-->>Auth: Current authority
  Auth-->>App: Live session and permissions
  App->>App: Enforce role, permission and resource policy
  App-->>U: Response
```

## 共享认证工厂模式 {#shared-auth-factory-pattern}

使用内置的 [shared-session 预设](../titan/modules/shared-session.md)，并提供由应用自己实现的 `sessionAuthority(sessionId, userId)` 适配器。归属方直接读取其数据库；其他后端则调用受保护的 `SessionAuthority` 服务。将引导装配逻辑共享在同一个工作区包中，同时将策略定义保留在可安全运行于浏览器的 Access 层。

注册表兼容模式支持 `sessionRedis` 和 `sessionLookup`，但绝不会自动恢复缓存条目。缓存恢复与吊销必须共享同一套序列化协议。Redis 缓存命中并不能证明数据库中较新的吊销操作或权限修改已经传播到位。

## 无需重复策略引擎的应用权限判定 {#application-authority-without-duplicate-policy-engines}

保持三项职责相互分离：

- **Access** 负责评估权限键、系统角色层级以及会话策略。
- **Titan / Titan Auth** 负责校验凭证、解析当前权限、隔离调用上下文并强制执行传输层与方法层准入控制。
- **应用本身** 拥有其账号、角色分配和资源记录。其规范适配器读取一致的数据库快照并使用共享的谓词函数；CLI 和浏览器端控件均消费该权限判定结果。

可复用的应用权限角色应当引用某项定义，而不是将其授权复制到每个账号中。请将系统职级与这类定义分开：重命名自定义角色绝不能创建出服务身份或管理层级。对适用的授权取并集，但要求满足**所有**适用的会话策略。若缺少已分配的定义，必须拒绝访问，而不能静默移除限制。

对敏感的分配变更，应将当前操作者、目标对象和角色定义一起串行化处理。在同一个 [Titan 数据库事务](../titan/modules/database.mdx)中校验委派上限并提交审计记录。表单应当携带其所编辑内容的版本号或当前分配状态，以便在发生并发修改时返回冲突，而不是覆盖另一位管理员的操作。

刷新令牌轮换、会话续期和访问令牌签发也属于同一个事务。签名或权限存储失败时，必须保留所提交的刷新凭证。仓储（Repository）加入 Titan 的事务上下文（该上下文将事务/保存点行为委托给 Kysera）；它们绝不能在该操作内部开启独立事务。请在事务提交后再更新兼容缓存，并确保缓存不参与授权决策。

以上均为应用集成要求。`shared-session` 预设不会自动创建应用的角色分配表结构、刷新令牌存储或编辑器。

## 激活授权更新 {#activate-an-authorization-update}

请将控制器、常驻执行归属方和应用运行时视为相互独立的产物。成功的后端交接会更新控制器，但不会替换执行归属方或应用已经加载的代码。在宣布安全发布完成之前，请检查每一个产物。重启执行归属方需要应用维护窗口；不要从 `handoffSupported` 推断归属方支持无暂停升级。

对于共享会话权限，请先应用兼容的增量表结构变更，然后再更新权限服务、其消费方以及账号管理 UI。显式配置权限服务端点。为同时连接的 Netron 客户端分配唯一的路由身份；共享的诊断标签不是身份标识。在启动产物之前，请验证其引导适配器与应用解析的是同一个 Titan 运行时。

将 `omnitron access show --json` 的输出与控制台的 **Access** 页面进行对比，但要考虑两者的身份差异：仅限归属方访问的本地套接字会授予本地管理权限，而浏览器持有的是当前已登录账号的角色。请通过真实的令牌传输链路验证 `viewer` 和 `operator`，包括直接调用被拒绝的方法。仅隐藏导航项并不是权限检查。在保持连接的状态下修改测试账号的角色并验证会话吊销；验证完成后移除临时账号及其会话。

在代码回滚期间保留增量新增的数据库列。一旦使用了新的权限分配或会话限制，即使旧版产物能够读取该表结构，它由于会忽略这些新约束而不再是安全的回滚目标。在恢复旧版本之前，请同时检查数据兼容性与授权语义。

## 令牌缓存 {#token-cache}

`shared-session` 预设和 Omnitron 守护进程会禁用认证结果缓存。签名验证可以独立缓存。Netron 会在每次调用前重新校验持久化且基于令牌的对等端，因此实时的角色变更无需重连即可生效至方法准入网关。当其他应用显式启用缓存时，过期时间也会对缓存结果施加边界约束。

权限存储故障仍将返回 503，绝不会放行过期的授权结果。正在执行中的操作会保留其准入时的上下文；关键变更操作还必须在事务级别执行所有权和权限检查。

## 通过 `cnf.fp` 实现令牌绑定 {#token-binding-via-cnffp}

标准 JWT 认证存在一个弱点：被盗的短期令牌在过期前一直有效。**`cnf.fp` 将 JWT 绑定到一条刷新链**——如果该刷新链发生轮换或被吊销，即使尚未过期，JWT 也会立即失效。

工作原理如下：

1. 身份应用签发一个刷新令牌，并记录其 ID `rtid`。
2. 在铸造访问 JWT 时，将 `cnf.fp = HMAC(secret, rtid)` 写入 JWT 声明中。
3. 每个后端在校验签名与会话后，还会执行以下步骤：
   a. 从规范权限快照中查询该会话**当前活跃的**刷新令牌 ID。
   b. 计算 `HMAC(secret, currentRtid)`。
   c. 若 `cnf.fp` 不匹配 → 返回 401 拒绝请求。

结果：一旦刷新链发生轮换（用户在别处登录）或被吊销（用户修改了密码），该 JWT 无需等待 `exp` 过期即可立即失效。

```typescript
createJwtAuthManager({
  // ...
  cnfHmacSecret: process.env.JWT_SECRET,  // typically the same JWT signing key
});
```

按照惯例，该 HMAC 密钥与 JWT 签名密钥相同——由 `kid` 机制统一处理单一轮换面。

## 刷新令牌轮换 {#refresh-token-rotation}

```mermaid
sequenceDiagram
  participant Client
  participant Auth as identity app

  Client->>Auth: POST /sign-in
  Auth-->>Client: { access: JWT(short), refresh: rtid_1 }
  Note over Client: rtid_1 stored in HttpOnly cookie

  loop access expires
    Client->>Auth: POST /refresh (rtid_1)
    Auth->>Auth: mark rtid_1 used<br/>create rtid_2
    Auth-->>Client: { access: JWT(cnf.fp = HMAC(rtid_2)), refresh: rtid_2 }
    Note over Client: rtid_1 now used<br/>only rtid_2 is presentable
  end

  Note over Client: token stolen and used after refresh
  Note over Auth: stolen JWT carries cnf.fp(rtid_1)<br/>session's<br/>currently-active is rtid_2 → mismatch → 401
```

刷新令牌是**一次性使用**的——使用 `rtid_N` 会使其失效并生成 `rtid_N+1`。旧刷新令牌被重复使用是令牌失窃的强烈信号。

## 多密钥 JWT 验证（无停机轮换） {#multi-key-jwt-verification-rotation-without-downtime}

```typescript
JwtModule.forRoot({
  algorithm: 'HS256',
  jwtSecret: 'current-key',                  // legacy / fallback
  verificationKeys: {
    'k2025-01': 'older-key-still-valid',
    'k2025-04': 'current-key',
    'k2025-07': 'next-key',
  },
});
```

签发令牌时，在 JWT 头部设置 `kid: 'k2025-04'`。验证方根据 `kid` 选取对应的密钥。轮换步骤如下：

1. 使用新的 `kid` 添加新密钥。
2. 开始使用新的 `kid` 进行签名（全面协同部署）。
3. 等待所有旧密钥签发的令牌过期（`exp`）。
4. 从 `verificationKeys` 中移除旧密钥。

全程零停机，零强制退出登录。

## RLS 上下文传播 {#rls-context-propagation}

Netron 认证管理器会在调用元数据中填充 `authContext`；**调用封装器（invocation wrapper）**会将其映射为 kysera RLS 作用域，从而使 Postgres 策略看到正确的会话变量。

```typescript
// Shared wrapper:
import { mapAuthToRLSContext } from '@omnitron-dev/titan/netron/auth';
import { rlsContext }          from '@omnitron-dev/titan-database/rls';

export function createRlsInvocationWrapper() {
  return async (metadata: Map<string, unknown>, fn: () => Promise<unknown>) => {
    const authCtx = metadata.get('authContext') as AuthContext | undefined;
    if (authCtx) {
      const rlsCtx = mapAuthToRLSContext(authCtx);
      return rlsContext.runAsync(rlsCtx, fn);
    }
    return fn();
  };
}

// Supply this object as the auth option in the application's Netron configuration.
const auth = {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper(),
};
```

经过认证的调用会在其持续期间安装 RLS 上下文。配置了 Kysera RLS 插件的仓储会读取该上下文。对于没有认证上下文的调用，该封装器会直接放行，交由应用的公开方法及数据库策略处理。

:::note{title="一个封装器，两处应用位置"}
`transport/http/server.ts` 按请求应用该封装器。每一种套接字传输——
WebSocket、TCP、Unix——都会通过 `remote-peer.ts` 进行分发，它在 `CALL` 分支上按每次调用应用该封装器，并构建形状完全相同的元数据映射，因此针对 HTTP 编写的封装器无需修改即可直接复用。

直到最近，系统还只存在 HTTP 这一半实现，导致通过 WebSocket 到达的调用在运行时**没有 RLS 上下文**。这种缺陷表现为默认拒绝（fail-closed）而非默认放行——kysera 会为 `SELECT` 附加一个永假谓词，并使 `UPDATE` / `DELETE` 无法影响任何行——因此外在表现只是一个毫无报错的空白实时页面，这也正是该问题潜伏已久的原因：错误的结果看起来像“没有数据”，而不是报错。
:::

## 面向终端用户 RBAC 的角色层级模式 {#role-hierarchy-patterns-for-end-user-rbac}

对于您应用自身的角色体系（独立于上述运维角色），可以声明一套角色层级并交由库函数处理优先级关系：

```typescript
// packages/auth-utils/src/role-hierarchy.ts
export const ROLE_PRIORITY = {
  guest:     0,
  user:      10,
  contributor: 20,
  moderator: 50,
  admin:     100,
} as const;

export type RoleName = keyof typeof ROLE_PRIORITY;

export function effectiveLevel(roles: readonly RoleName[]): number {
  return Math.max(0, ...roles.map(r => ROLE_PRIORITY[r] ?? 0));
}

export function canModerateUserWithRole(
  actor: readonly RoleName[],
  target: readonly RoleName[],
): boolean {
  return effectiveLevel(actor) > effectiveLevel(target);
}

export function visibleRolesFor(viewerRoles: readonly RoleName[]): RoleName[] {
  const cap = effectiveLevel(viewerRoles);
  return (Object.keys(ROLE_PRIORITY) as RoleName[]).filter(r => ROLE_PRIORITY[r] <= cap);
}
```

集中式的层级定义意味着无需在各个功能中编写临时的权限判断。分级可见性（搜索结果、个人资料查看）和分级管理（谁可以封禁谁）均基于这些原语组合而成。

## 匿名与服务间端点 {#anonymous-and-service-to-service-endpoints}

每个方法有三种认证形态：

```typescript
// 1. Public — anyone with socket access
@Public({ auth: { allowAnonymous: true } })
async ping() { /* ... */ }

// 2. Authenticated user — any logged-in user
@Public({ auth: { roles: ['user', 'admin'] } })
async getProfile() { /* ... */ }

// 3. Recipient protocol — authenticated machine only
@Public({ auth: { roles: ['service_role'] } })
async prepareNodeStackStop(data: NodeStackStopRequest) { /* ... */ }
```

主节点到节点的路径实现于 `cluster/mesh-link.ts` 和 `cluster/slave-connector.ts`。它使用节点已注册的 SSH 连接获取该节点的签名密钥，签发一个签发者为 `omnitron`、角色为 `service_role`（默认有效期五分钟）的 HS256 JWT，然后认证该持久对等连接。每个 RPC 必须显式允许该身份。`CONTROL_PLANE_ROLES` 和 `CONTROL_PLANE_READ_ROLES` 使这种区分可以复用。

机器身份位于人类角色层级之外。它不授予账户管理权限或交互式 SSH 权限。不要使用 `service_role` 创建人类账户、将 Console 会话复用作机器凭据，或根据角色等级推断机器访问权限。

## API 密钥模式（用于无头集成） {#api-key-pattern-for-headless-integrations}

对于不应经过交互式登录的 CI 代理、合作伙伴集成或脚本化客户端：

```typescript
// In your identity app:
async createApiKey(userId: string, scopes: string[], expiresAt?: Date) {
  const apiKey = `pk_${crypto.randomBytes(32).toString('base64url')}`;
  const hash   = await argon2.hash(apiKey);
  await db.insertInto('api_keys').values({ userId, hash, scopes, expiresAt }).execute();
  return apiKey;     // returned ONCE; not stored in plaintext anywhere
}

async verifyApiKey(presented: string): Promise<AuthContext | null> {
  // Look up by prefix (first 8 chars) for fast filter
  const candidates = await db.selectFrom('api_keys')
    .where('hashPrefix', '=', presented.slice(3, 11))
    .selectAll().execute();
  for (const row of candidates) {
    if (await argon2.verify(row.hash, presented)) {
      return buildAuthContext(row.userId, row.scopes);
    }
  }
  return null;
}
```

然后在你的认证管理器中，同时接受 JWT 或 API 密钥：

```typescript
if (token.startsWith('pk_')) return verifyApiKey(token);
return verifyJwt(token);
```

API 密钥携带各自的作用域列表（比 JWT 角色更窄），因此即便密钥泄露，也只会打开你已授予它的权限之门。

## TOTP / WebAuthn 第二因素 {#totp--webauthn-second-factor}

对于人类用户（尤其是管理员），在登录时要求第二因素：

```typescript
async signIn({ email, password, totpCode }) {
  const user = await this.users.verifyPassword(email, password);
  if (!user) throw Errors.unauthorized('invalid credentials');

  if (user.totpEnabled) {
    if (!totpCode) return { requires2fa: true };
    const ok = await verifyTotp(user.totpSecret, totpCode, /* window */ 1);
    if (!ok) throw Errors.unauthorized('invalid 2FA code');
  }

  return this.createSession(user);
}
```

WebAuthn / 通行密钥（passkey）更安全；流程形态相同。

Console 目前没有 MFA 注册或验证流程。已存储的 `totpEnabled` / `pgpEnabled` 字段并未实现任何 MFA 流程。`requiresMfa` 也不是受强制执行的 Titan RPC 选项。未来的第二因素关卡必须在服务端验证凭证、将其绑定到当前会话并在共享授权路径中强制执行，之后 UI 才能将其作为可用功能展示。

## 以安装所有者身份恢复配对账户 {#installation-owner-recovery}

*协议 v1（Omnitron 0.4.17+）。* 一位预先注册的安装所有者在失去应用访问权限后，可以替换参与该协议的应用中已配对账户的密码。与普通密码修改不同，仅凭守护进程角色或本地 Unix 套接字无法确立此身份。

### 部署授权安装环境 {#commissioning-owner-recovery}

1. **创建所有者通行密钥：** 在 Console HTTPS 源上打开 `/auth/owner-recovery/enroll`，创建一个需用户验证的 ES256 通行密钥，并导出 `id`、`publicKey`（SPKI PEM）和 `userHandle`。将离线 Ed25519 授权密钥保存在配置主机上。
2. **离线签名清单：** 设置不可变的安装/所有者/主体 ID、正数代次、精确的 HTTPS 源、控制器和接收方公钥、导出的通行密钥描述符，以及 `enrollmentTokenHash`（私下交付给所有者的随机 32 字节 base64url 注册令牌的小写 SHA-256 哈希）：

   ```bash
   omnitron access sign-owner-recovery manifest.json \
     --key-file offline-key.pem \
     --output signed-manifest.json
   ```

3. **配置独立的双存储：** 在各自独立备份/恢复策略的独立 `0700` 目录中，创建两个由守护进程拥有的空 `0600` 常规文件（`databasePath` 和 `continuityPath`）。SQLite 使用跨两个文件的回滚超级日志（super-journal）来检测单存储快照回滚。
4. **配置控制器：** 编写一个由守护进程拥有的 `0600` 权限授权 JSON 文件，其中包含 `commissioningPublicKey`、`signingPrivateKey`（PKCS#8 PEM）、`databasePath`、`continuityPath` 和 `commission`（已签名清单），并在主节点的 `~/.omnitron/config.json` 中设置 `ownerRecovery.authorityFile`。从节点绝不暴露该授权服务。
5. **在仍处于登录状态时配对：** 所有者从其活跃的应用会话发起配对，在 Console 上提交注册令牌并验证通行密钥。`OmnitronOwnerRecovery.enroll` 会一次性返回 **8 个单次使用的 128 位离线恢复码**——请将它们与认证器分开存放。授权服务将待处理的审核上限设为 `64`，并将离线恢复码尝试次数限制为每 5 分钟 `8` 次。

### 五步运行时恢复协议 {#owner-recovery-runtime-protocol}

1. **开始（Begin）：** 应用后端通过已认证的 Netron 调用 `OmnitronOwnerRecovery@1.0.0.begin`，将意图摘要和 5 分钟截止时间绑定到一个私有的可过期浏览器会话。
2. **批准（Approve）：** 在控制器已注册的 HTTPS 源（`/auth/owner-recovery`）上，所有者验证 WebAuthn 断言并向 `approve` 提交一个离线恢复码，以原子方式消耗该恢复码并获取主体锁。
3. **返回（Return）：** 控制器仅向提供证明的浏览器释放一个短期、单次使用的延续令牌，该浏览器通过同浏览器会话校验将其回传至应用已注册的 HTTPS 回调。
4. **认领并应用（Claim & apply）：** 所有者在应用源上输入新密码；应用调用 `claim` 获取域隔离授权，并运行 `ApplicationOwnerRecovery@1.replaceOwnPassword`，在单个事务中更新密码验证器、推进会话吊销纪元并写入已签名回执。
5. **确认 / 对账（Acknowledge / reconcile）：** 应用将已签名回执递交至 `acknowledge`。如果回复在 `claim` 之后丢失，副本可通过 `status`、`receipt` 和 `fence` 进行对账（`cancel` 仅关闭未被认领的操作；重试无法仅凭操作 ID 重新签发授权）。

[应用集成](../titan/modules/auth.mdx#owner-recovery-protocol) · [授权部署与恢复协议](https://github.com/omnitron-dev/omni/blob/v0.4.41/apps/omnitron/OWNER-ACCESS-RECOVERY.md)

## WebSocket 中的认证 {#auth-in-websockets}

WS 认证仅在**升级请求**时验证：

```typescript
ws.on('upgrade', async (req) => {
  const token = extractBearer(req) ?? extractCookieToken(req);
  if (!token) return ws.reject(401);
  const authCtx = await authManager.verify(token);
  ws.context = authCtx;
});
```

升级完成后，Netron 会私密保留该凭据，并在每次调用前重新验证其权限。变更后的角色会传递到方法门控；已吊销或已过期的凭据会被拒绝。认证凭据绝不会暴露在序列化上下文中。

当套接字处于打开状态时进行令牌轮换：客户端收到 `token.expiring-soon` 推送，通过 HTTP 刷新令牌，然后重新连接 WS。应用也可以使用显式启用的认证任务；仅使用 HTTP Cookie 的应用应保留其既有的刷新流程。

## 私有运行时存储 {#private-runtime-storage}

在 POSIX 系统上，运行时目录会被密封为 `0700` 权限，状态、备份和日志文件则密封为 `0600` 权限。密封操作在不跟随末端符号链接的情况下打开目标，检查其类型和所有者，更改该打开文件的权限并验证结果。共享硬链接文件和不兼容的所有者会被拒绝。权限更改失败即视为操作失败，而不会产生一个不安全的成功备份。

主文件必须存在。允许缺少可选的 SQLite `-wal`/`-shm` 伴随文件；其他访问错误会向上传播。不要使用符号链接替代私有运行时文件。这些检查特定于 POSIX；Windows 部署需要等效的仅限所有者的 ACL 策略。这些检查不会将可写的父目录变成能抵御本地特权进程的沙箱。

## 审计日志 {#audit-logging}

守护进程通过 `AuditService` 存储控制平面事件。当前的传输字段为 `action`、`resourceType`、`resourceId` 和 `details`；操作者身份来自请求上下文。可通过 Console 的 **Audit** 页面或 `omnitron audit` 读取事件。

账户创建、角色变更和会话吊销会将其审计行与变更操作写入同一个 PostgreSQL 事务中。审计失败会导致事务回滚。交互式 SSH 要求在主机信任变更或会话打开之前成功写入审计；生命周期完成记录则采用尽力而为（best-effort）策略。许多较早的操作路径仍使用尽力而为审计以保持可用性。这些保障级别各不相同，不应被描述为通用的故障关闭（fail-closed）审计策略。

令牌、密码、SSH 密钥、命令和终端记录已从新版账户/终端审计详情中排除。数据库审计追踪并非防篡改的外部归档；需要此特性的部署需要单独受控的审计接收端（sink）。

## 反模式 {#anti-patterns}

- **自定义 HTTP 路由中的认证检查弱于 RPC 接口。** 务必从两条路径调用相同的访问谓词（`assertAccess`、`requireRole`）。
- **在 URL 中传递令牌。** 令牌会出现在代理日志、浏览器历史记录和 Referer 请求头中。务必使用 `Authorization: Bearer`。
- **在高价值操作上未使用 `cnf.fp`。** 15 分钟的 JWT 适用于读取类 API；对于破坏性操作，优先使用令牌绑定（token-binding），以便在轮换时立即失效。
- **为“内部”服务跳过 RLS。** 内部调用方也携带自己的 AuthContext；即使是身份认证应用自身的查询，也能受益于作为纵深防御的 RLS。
- **不带作用域的 API 密钥。** 没有作用域的 API 密钥本质上是伪装成密钥的全权限凭据。务必强制要求提供作用域列表。
- **一把密钥用于所有场景。** 为每个集成单独签发密钥，以便实现细粒度的轮换与吊销。
- **记录令牌日志。** 即使在调试级别，日志中的 JWT 也会让任何有权访问日志的人冒充用户。失败时仅记录 `kid` + `code`，绝不要记录完整令牌。
- **在变更类端点上设置 `allowAnonymous: true`。** 请保持显式声明；只读的自动发现可以匿名，但任何写入状态的操作都应要求认证。

## 另请参阅 {#see-also}

- [守护进程 / 认证流程](./daemon.md#auth-flow) — 守护进程自身的认证
- [Console 访问控制](./access.md) — 账户管理与有效权限
- [SSH 工作区](./terminal.md) — 固定终端与所有权
- [服务参考](./services-reference.md) — `OmnitronAuth`、`OmnitronAccess` 与终端方法
- [最佳实践 / 跨应用共享认证](./best-practices.md#shared-authentication-across-apps)
- [`titan-auth`](../titan/modules/auth.mdx) — JWT 模块参考
- [`titan-database`](../titan/modules/database.mdx) — RLS 插件
