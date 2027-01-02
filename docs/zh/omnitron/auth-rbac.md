---
sidebar_position: 14
id: "zh/omnitron/auth-rbac"
slug: "/zh/docs/omnitron/auth-rbac"
title: "认证与 RBAC"
description: "身份认证、会话、JWT、RBAC 角色以及 RLS 上下文传播。"
locale: "zh"
canonicalId: "omnitron/auth-rbac"
canonicalSha256: "78ae48de9c20d3e5"
---

# 认证与 RBAC {#auth-rbac}

:::info
本页介绍**面向运维人员**的认证平面（CLI、Web 应用、MCP、服务间通信）。如需了解与框架无关的授权原语（权限语法、逐用户覆盖、ABAC 条件、RLS 桥接、审计日志），请从[认证与授权](../auth/index.md)开始阅读。
:::

Omnitron 在控制平面上对人工运维人员和机器身份进行认证。[Console 访问](./access.md)记录了 Web 应用与 CLI 共用的已实现账号管理流程。下文关于终端用户身份的示例属于应用集成模式，并非额外的 Console 登录方式。

## 三种身份平面 {#three-identity-surfaces}

| 身份平面 | 信任来源 | 认证流程 |
| -------- | -------- | -------- |
| 本地 CLI | 操作系统级文件权限（Unix 套接字 `0o600`） | 隐式管理员——无需 JWT |
| Web 应用 / 远程 CLI | 由 `OmnitronAuth.signIn` 签发的 JWT | 基于令牌的对等端；每次调用时都会检查当前权限 |
| 服务间（集群、机群、同步） | 通过已注册 SSH 连接获取的节点专用签名密钥 | 已认证对等端上的短生命周期 `service_role` JWT |

你生态系统中的应用会引入**第四种**身份平面——针对你某一个应用进行认证的终端用户。推荐模式（生产环境参考实现所采用）如下：

| 你的身份平面 | 信任来源 | 认证流程 |
| ------------ | -------- | -------- |
| 终端用户 HTTP / WS 调用 | 由*你的*身份应用签发的 JWT | 扇出链路中的每个应用均验证同一个 JWT |

## 三种 RBAC 角色 {#three-rbac-roles}

| 角色 | 继承关系 | 可执行操作 |
| ---- | -------- | ---------- |
| `viewer` | — | 只读：list / inspect / status / metrics / health / logs |
| `operator` | `viewer` | 拥有 Viewer 权限 + 生命周期管理：start / stop / restart / reload / scale |
| `admin` | `operator`, `viewer` | 拥有 Operator 权限 + 任意执行、SSH、自动化、shutdown / reloadConfig / secrets / setMetricsEnabled |

复制数据摄取和发件箱确认需要管理员或服务权限。运维人员可以查看诊断信息，但不能伪造持久化凭证或释放排队记录。

各个方法通过 `VIEWER_ROLES`、`OPERATOR_ROLES` 和 `ADMIN_ROLES` 声明显式的角色列表。`@omnitron-dev/access/roles` 中的共享层级结构还支持在账号和终端边界上进行实时主体检查。未知角色不会获得任何隐式授权。

主节点上的人类用户令牌校验会从 PostgreSQL 读取当前账号角色。旧 JWT 中的角色声明无法保留已被降级的角色。`OmnitronAccess.describe()` 会根据运行中服务的装饰器和 Titan 授权规则派生出 UI 目录。参见[吊销行为](./access.md#change-roles-and-revoke-sessions)。

```typescript
// From the daemon RPC service:
@Public({ auth: { roles: CONTROL_PLANE_READ_ROLES } }) // ['admin','operator','viewer','service_role']
async list(): Promise<ProcessInfoDto[]> { /* ... */ }

@Public({ auth: { roles: OPERATOR_ROLES } }) // ['admin','operator']
async startApp(...) { /* ... */ }

@Public({ auth: { roles: ADMIN_ROLES } })    // ['admin']
async shutdown(...) { /* ... */ }

@Public({ auth: { allowAnonymous: true } })  // no token required
async ping() { /* ... */ }
```

→ 完整的方法级角色映射请参阅[守护进程 / RPC 接口](./daemon.md#rpc-surface--omnitrondaemon-service)。

## 跨扇出应用共享 JWT {#shared-jwt-across-fan-out-apps}

由一个身份所有方签发用户令牌；每个后端验证其签名，并向该所有方查询当前会话与授权。仅凭签名有效并不能确立当前权限。请将人类用户凭证与服务凭证置于显式的签发方控制之下，并按信任边界隔离签名密钥。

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

使用随附的 [shared-session 预设](../titan/modules/shared-session.md)，并提供一个由应用持有的 `sessionAuthority(sessionId, userId)` 适配器。所有方直接读取其数据库；其他后端则调用受保护的 `SessionAuthority` 服务。将引导装配共享在同一个工作区包中，同时将策略定义保留在可安全运行于浏览器的 Access 层。

注册表兼容模式支持 `sessionRedis` 和 `sessionLookup`，但绝不会自动恢复缓存条目。缓存恢复与吊销必须共用同一套序列化协议。Redis 命中并不能证明较新的数据库吊销或权限编辑已经传播到位。

## 避免重复策略引擎的应用权限治理 {#application-authority-without-duplicate-policy-engines}

保持三项职责相互分离：

- **Access** 负责求值权限键、系统角色层级和会话策略。
- **Titan / Titan Auth** 负责校验凭证、解析当前权限、隔离调用上下文并强制执行传输层/方法级准入控制。
- **应用本身**拥有其账号、分配关系和资源记录。其规范适配器读取一致的数据库快照并使用共享谓词；CLI 和浏览器控件均消费这一权威权限源。

可复用的应用权限角色应当引用某项定义，而不是把它的授权复制到每个账号中。请将系统职级与此类定义分开：重命名自定义角色绝不能创建出服务身份或管理层级。对适用的授权取并集，但要求满足**所有**适用的会话策略。当所分配的定义缺失时，必须拒绝访问，而不能静默移除限制。

使用当前操作者、目标和角色定义来串行化敏感的分配变更。在同一个 [Titan 数据库事务](../titan/modules/database.mdx)中校验委派上限并提交审计记录。表单应携带其所编辑的版本号或分配关系，从而在发生并发修改时返回冲突，而不是覆盖另一位管理员的工作。

刷新令牌轮换、会话续期以及访问令牌签发同样属于同一个事务。签名或权威存储失败必须保留所提交的刷新凭证。仓储层加入 Titan 的事务上下文，该上下文将事务/保存点行为委托给 Kysera；它们绝不能在操作内部启动独立事务。请在事务提交后再更新兼容性缓存，并避免将其用于授权决策。

以上均为应用集成要求。shared-session 预设不会创建应用的角色分配模式、刷新令牌存储或编辑器。

## 激活授权更新 {#activate-an-authorization-update}

将控制器、常驻执行所有方和应用运行时视为独立的构建产物。一次成功的后端交接只会更新控制器；它不会替换执行所有方或应用已经加载的代码。在宣布一次安全发布完成之前，请检查每一个构建产物。重启执行所有方需要一个应用维护窗口；不要从 `handoffSupported` 推断出执行所有方支持无停顿升级。

对于共享会话权威服务，请先应用兼容的增量式模式变更，再更新权威服务本身、其消费方以及账号管理 UI。显式配置权威服务端点。为同时连接的 Netron 客户端分配唯一的路由身份；共享的诊断标签不是身份标识。在启动构建产物之前，请验证其引导适配器与应用程序解析到同一个 Titan 运行时。

将 `omnitron access show --json` 与 Console 的 **Access** 进行对比，但需考虑两者的身份差异：仅限所有方使用的本地套接字会授予本地管理权限，而浏览器具备的是已登录账号的角色。通过真实的令牌传输通道验证 `viewer` 和 `operator`，包括直接调用被拒绝的方法。仅隐藏导航项并不是权限校验。在连接保持期间修改测试账号的角色并验证会话吊销；检查结束后移除该临时账号及其会话。

在代码回滚期间保留增量列。一旦新的权限分配或会话限制已经投入使用，即使较旧的构建产物能够读取该数据库模式，只要它会忽略这些限制，就不是安全的回滚目标。在恢复旧版本之前，请同时检查数据兼容性与授权语义。

## 令牌缓存 {#token-cache}

shared-session 预设和 Omnitron 守护进程均禁用了认证结果缓存。签名验证可以独立缓存。Netron 会在每次调用前重新验证持久化的基于令牌的对等端，因此实时角色变更无需重连即可生效于方法门禁。当其他应用显式启用缓存时，过期时间也会限制缓存结果的生命周期。

权威存储故障仍返回 503，绝不允许使用过期授权。正在执行中的操作保留其准入时的上下文；关键变更操作还必须额外使用事务级所有权和权限校验。

## 通过 `cnf.fp` 实现令牌绑定 {#token-binding-via-cnffp}

标准 JWT 认证存在一个弱点：被盗取的短生命周期令牌在过期前依然有效。**`cnf.fp` 将 JWT 绑定到刷新链**——一旦该刷新链发生轮换或吊销，即使尚未到达过期时间，JWT 也会立即失效。

其工作原理如下：

1. 身份应用签发刷新令牌，并记录其 id `rtid`。
2. 在铸造访问 JWT 时，将 `cnf.fp = HMAC(secret, rtid)` 写入 JWT 声明中。
3. 每个后端在验证签名和会话后，还会：
   a. 从规范权威快照中查找该会话**当前有效**的刷新令牌 id。
   b. 计算 `HMAC(secret, currentRtid)`。
   c. 若 `cnf.fp` 不匹配 → 以 401 拒绝请求。

结果：如果刷新链发生轮换（用户在其他位置登录）或被吊销（用户修改了密码），该 JWT 会立即失效，无需等待 `exp` 到期。

```typescript
import { createSharedSessionAuthManager } from '@omnitron-dev/titan-auth/preset/shared-session';

const authManager = createSharedSessionAuthManager({
  logger,
  jwtService,
  sessionAuthority,
  cnfHmacSecret: process.env.JWT_SECRET,  // typically the same JWT signing key
});
```

按照惯例，HMAC 密钥与 JWT 签名密钥相同——由 `kid` 机制统一处理这同一套轮换表面。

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

刷新令牌为**一次性使用**——使用 `rtid_N` 会使其失效并生成 `rtid_N+1`。旧刷新令牌被再次使用是令牌失窃的强烈信号。

## 多密钥 JWT 验证（零停机轮换） {#multi-key-jwt-verification-rotation-without-downtime}

```typescript
import { TitanAuthModule } from '@omnitron-dev/titan-auth';

TitanAuthModule.forRoot({
  algorithm: 'HS256',
  jwtSecret: 'current-key',                  // legacy / fallback
  verificationKeys: {
    'k2025-01': 'older-key-still-valid',
    'k2025-04': 'current-key',
    'k2025-07': 'next-key',
  },
});
```

签发时，在 JWT 头部中设置 `kid: 'k2025-04'`。验证方根据 `kid` 选择匹配的密钥。按以下步骤轮换：

1. 在新的 `kid` 下添加新密钥。
2. 开始使用新的 `kid` 进行签名（全链路协同部署）。
3. 等待所有旧密钥签发的令牌过期（`exp`）。
4. 从 `verificationKeys` 中移除旧密钥。

零停机，零强制登出。

## RLS 上下文传播 {#rls-context-propagation}

Netron 认证管理器会在调用元数据中填充 `authContext`；**调用包装器**将其映射为 kysera RLS 作用域，使 Postgres 策略能够读取正确的会话变量。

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

已认证的调用会在本次调用期间安装其 RLS 上下文。配置了 Kysera RLS 插件的仓储层会读取该上下文。对于没有认证上下文的调用，该包装器会直接放行至应用的公共方法及数据库策略。

:::note{title="一个包装器，两处应用位置"}
`transport/http/server.ts` 按请求应用该包装器。每一种套接字传输——WebSocket、TCP、Unix——都通过 `remote-peer.ts` 进行分发，后者在 `CALL` 分支上按调用应用该包装器，并构建相同结构的元数据映射，因此针对 HTTP 编写的包装器无需修改即可正常工作。

直到最近，还只存在 HTTP 那一半实现，通过 WebSocket 到达的调用会在**没有任何 RLS 上下文**的情况下运行。这种失效模式是故障关闭而非故障开放——kysera 会给 `SELECT` 注入一个不可能满足的谓词，并使 `UPDATE` / `DELETE` 无法影响任何行——因此它表现为一个完全空白的实时页面，这正是该问题长期未被察觉的原因：错误的结果看起来像“没有数据”，而不是报错。
:::

## 面向终端用户 RBAC 的角色层级模式 {#role-hierarchy-patterns-for-end-user-rbac}

对于你应用自身的角色系统（独立于上述运维人员角色），只需声明一套层级结构，让库函数处理优先级即可：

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

集中式层级结构意味着不再需要按功能编写零散的临时校验。分级可见性（搜索结果、个人资料查看）与分级审核（谁可以封禁谁）都可以由这些原语组合而成。

## 匿名与服务间端点 {#anonymous-and-service-to-service-endpoints}

每种方法有三种认证形态：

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

主节点到工作节点（master-to-node）的路径在 `cluster/mesh-link.ts` 和 `cluster/slave-connector.ts` 中实现。它使用节点已注册的 SSH 连接获取该节点的签名密钥，签发一个签发者为 `omnitron`、角色为 `service_role` 的 HS256 JWT（默认有效期为五分钟），然后对持久化对等连接进行认证。每个 RPC 都必须显式允许该身份。`CONTROL_PLANE_ROLES` 和 `CONTROL_PLANE_READ_ROLES` 使这一区分可以复用。

机器身份独立于人类角色层级之外，不授予账户管理权限或交互式 SSH 权限。请勿使用 `service_role` 创建人类账户、将 Console 会话复用作机器凭证，或根据角色等级推断机器访问权限。

## API 密钥模式（适用于无头集成） {#api-key-pattern-for-headless-integrations}

对于不应经过交互式登录的 CI 代理、合作伙伴集成或脚本客户端：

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

然后，在认证管理器中同时支持 JWT 或 API 密钥：

```typescript
if (token.startsWith('pk_')) return verifyApiKey(token);
return verifyJwt(token);
```

API 密钥带有自身的作用域（scope）列表——比 JWT 角色粒度更细——因此即使密钥泄露，也仅会暴露你所授予的权限范围。

## TOTP / WebAuthn 双因素认证 {#totp--webauthn-second-factor}

对于人类用户（尤其是管理员），在登录时要求进行双因素认证：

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

WebAuthn / 通行密钥（passkey）安全性更强，流程形态相同。

Console 目前尚未提供 MFA 注册或验证流程。已存储的 `totpEnabled` / `pgpEnabled` 字段并未实现该流程，`requiresMfa` 也不是强制执行的 Titan RPC 选项。未来的双因素校验关卡必须在服务端验证凭证、将其绑定到当前会话，并在共享授权路径中强制执行，之后 UI 才能对外提供该功能。

## 以安装所有者身份恢复已配对账户 {#installation-owner-recovery}

*协议 v1（Omnitron 0.4.17+）。* 预先注册的安装所有者在失去应用访问权限后，可以替换参与应用内已配对账户的密码。与普通密码修改不同，仅凭守护进程角色或本地 Unix 套接字无法确立此身份。

### 初始化配置安装实例 {#commissioning-owner-recovery}

1. **创建所有者通行密钥：** 在 Console HTTPS 源上打开 `/auth/owner-recovery/enroll`，创建一个支持用户验证的 ES256 通行密钥并导出 `id`、`publicKey`（SPKI PEM 格式）和 `userHandle`。将离线 Ed25519 调试密钥保存在预配主机上。
2. **离线签名清单：** 设置不可变的安装/所有者/主体 ID、正整数代次、精确的 HTTPS 源、控制器与接收方公钥、导出的通行密钥描述符以及 `enrollmentTokenHash`（私下交付给所有者的随机 32 字节 base64url 注册令牌的小写 SHA-256 哈希值）：

   ```bash
   omnitron access sign-owner-recovery manifest.json \
     --key-file offline-key.pem \
     --output signed-manifest.json
   ```

3. **配置独立双存储：** 在各自独立的 `0700` 目录中创建两个由守护进程所有的空 `0600` 普通文件（`databasePath` 和 `continuityPath`），并配置独立的备份与恢复策略。SQLite 会跨这两个文件使用回滚超级日志（rollback super-journal），以检测单存储快照回滚。
4. **配置控制器：** 编写一个由守护进程所有的 `0600` 权限授权 JSON 文件，其中包含 `commissioningPublicKey`、`signingPrivateKey`（PKCS#8 PEM 格式）、`databasePath`、`continuityPath` 以及 `commission`（已签名的清单），并在主节点的 `~/.omnitron/config.json` 中设置 `ownerRecovery.authorityFile`。从节点（slave）永远不会暴露该授权服务。
5. **在仍处于登录状态时完成配对：** 所有者从其活动的应用会话发起配对，在 Console 上提交注册令牌并验证通行密钥。`OmnitronOwnerRecovery.enroll` 会一次性返回 **8 个单次使用的 128 位离线恢复码**——请将其与认证器分开存放。授权服务将待处理的审核数量限制为 `64`，并将离线恢复码的尝试次数限制为每 5 分钟 `8` 次。

### 五步运行时恢复协议 {#owner-recovery-runtime-protocol}

1. **发起：** 应用后端通过经过认证的 Netron 调用 `OmnitronOwnerRecovery@1.0.0.begin`，将意图摘要和 5 分钟截止时间绑定到私有的限时浏览器会话。
2. **批准：** 在控制器已注册的 HTTPS 源（`/auth/owner-recovery`）上，所有者验证 WebAuthn 断言并向 `approve` 提交一个离线恢复码，以原子方式消耗该恢复码并获取主体锁。
3. **返回：** 控制器仅向完成验证的浏览器下发一个短生命周期、单次使用的延续凭证（continuation），该浏览器随后通过同浏览器会话校验将其 POST 回应用已注册的 HTTPS 回调地址。
4. **认领并应用：** 所有者在应用源中输入新密码；应用调用 `claim` 获取域隔离的授权许可，并运行 `ApplicationOwnerRecovery@1.replaceOwnPassword`，在同一个事务中更新密码验证器、推进会话吊销纪元并写入已签名的回执。
5. **确认与对账：** 应用将已签名的回执递交给 `OmnitronOwnerRecovery.acknowledge`。如果在 `claim` 之后响应丢失，`OmnitronOwnerRecovery.status` 和 `cancel` 会返回已签名的 `receipt-query` / `fence` 授权，应用随后针对自身的 `ApplicationOwnerRecovery@1` 服务执行这些授权（`cancel` 仅会关闭尚未认领的操作；仅凭操作 ID 重试无法重新签发授权）。

[应用集成](../titan/modules/auth.mdx#owner-recovery-protocol) · [初始化与恢复协议](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/OWNER-ACCESS-RECOVERY.md)

## WebSocket 中的认证 {#auth-in-websockets}

WS 认证仅在**升级请求**时进行验证：

```typescript
ws.on('upgrade', async (req) => {
  const token = extractBearer(req) ?? extractCookieToken(req);
  if (!token) return ws.reject(401);
  const authCtx = await authManager.verify(token);
  ws.context = authCtx;
});
```

升级完成后，Netron 会私密保留凭证，并在每次调用前重新验证其权限。变更后的角色会同步到达方法校验关卡；被吊销或过期的凭证会被拒绝。认证凭证永远不会暴露在序列化上下文中。

在连接保持开启期间轮换令牌时：客户端会收到一条 `token.expiring-soon` 推送，通过 HTTP 刷新令牌，然后重新连接 WS。应用也可以使用显式启用的认证任务；仅使用 HTTP Cookie 的应用则应保留其既有的刷新流程。

## 私有运行时存储 {#private-runtime-storage}

在 POSIX 系统上，运行时目录的权限会封闭为 `0700`，而状态、备份和日志文件的权限会封闭为 `0600`。封闭操作会在不跟随末端符号链接的情况下打开目标，检查其类型与所有者，在该已打开的文件上修改权限并验证结果。共享硬链接文件以及不匹配的所有者均会被拒绝。权限修改失败将导致操作失败，而不是产生一个不安全的成功备份。

主文件必须存在。缺失可选的 SQLite `-wal`/`-shm` 伴随文件是允许的；其他访问错误会向上传播。请勿使用符号链接替代私有运行时文件。这些检查仅针对 POSIX 系统；Windows 部署需要配置等效的仅所有者访问的 ACL 策略。它们不会将可写父目录转变为能防范本地特权进程的沙箱。

## 审计日志 {#audit-logging}

守护进程通过 `AuditService` 存储控制平面事件。当前的传输字段为 `action`、`resourceType`、`resourceId` 和 `details`；操作者身份来自请求上下文。可以通过 Console 的 **Audit** 页面或 `omnitron audit` 查看事件。

账户创建、角色变更和会话吊销会与数据变更在同一个 PostgreSQL 事务中写入审计记录。审计写入失败会导致整个事务回滚。交互式 SSH 在主机信任变更或打开会话之前需要成功写入审计记录；生命周期结束事件则采用尽力而为机制。许多较早的操作路径仍使用尽力而为的审计方式以保证可用性。这些保证等级各有不同，不应将其描述为全局统一的 fail-closed 审计策略。

新账户与终端审计详情中不会包含令牌、密码、SSH 密钥、命令及终端记录。数据库审计轨迹并非防篡改的外部归档；需要该特性的部署环境应配置独立受控的审计接收端。

## 反模式 {#anti-patterns}

- **自定义 HTTP 路由中的认证检查弱于 RPC 接口。** 务必在两条路径中调用相同的访问断言（`assertAccess`、`requireRole`）。
- **在 URL 中传递令牌。** 令牌会出现在代理日志、浏览器历史记录和 Referer 请求头中。请始终使用 `Authorization: Bearer`。
- **高价值操作缺少 `cnf.fp`。** 对于只读 API，15 分钟的 JWT 可以接受；但对于破坏性操作，应优先使用令牌绑定（token-binding），以便密钥轮换后立即失效。
- **对“内部”服务跳过 RLS。** 内部调用方同样带有各自的 AuthContext；即使是身份应用自身的查询，也能从 RLS 的纵深防御中受益。
- **没有作用域的 API 密钥。** 缺少作用域的 API 密钥本质上是一个变相的全权凭证。请始终要求配置作用域列表。
- **所有场景共用一把密钥。** 为每个集成单独分配密钥，以便实现细粒度的轮换与吊销。
- **记录令牌日志。** 即使仅在调试级别记录，日志中的 JWT 也会让任何有日志访问权限的人得以冒充用户。失败时仅记录 `kid` + `code`，切勿记录完整令牌。
- **在变更状态的端点上设置 `allowAnonymous: true`。** 权限设置务必显式明确；只读的自动发现可以匿名访问，但任何写入状态的操作都必须要求认证。

## 另请参阅 {#see-also}

- [守护进程 / 认证流程](./daemon.md#auth-flow) — 守护进程自身的认证
- [Console 访问控制](./access.md) — 账户管理与有效权限
- [SSH 工作区](./terminal.md) — 固定终端与所有权
- [服务参考](./services-reference.md) — `OmnitronAuth`、`OmnitronAccess` 与终端方法
- [最佳实践 / 跨应用共享认证](./best-practices.md#shared-authentication-across-apps)
- [`titan-auth`](../titan/modules/auth.mdx) — JWT 模块参考
- [`titan-database`](../titan/modules/database.mdx) — RLS 插件
