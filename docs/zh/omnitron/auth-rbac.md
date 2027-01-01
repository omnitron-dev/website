---
sidebar_position: 14
id: "zh/omnitron/auth-rbac"
slug: "/zh/docs/omnitron/auth-rbac"
title: "认证与 RBAC"
description: "认证、会话、JWT、RBAC 角色与 RLS 上下文传播。"
locale: "zh"
canonicalId: "omnitron/auth-rbac"
canonicalSha256: "a7c03224e10ead38"
---

# 认证与 RBAC {#auth-rbac}

:::info
本页介绍**面向运维人员的**认证面（CLI、Web 应用、MCP、服务间通信）。有关框架无关的授权原语（权限语法、单用户覆写、ABAC 条件、RLS 桥接、审计日志），请先参阅[认证与授权](../auth/index.md)。
:::

Omnitron 在控制平面上对人工运维人员与机器身份进行认证。[Console 访问](./access.md)文档说明了 Web 应用与 CLI 共用的已实现账号管理流程。下文关于终端用户身份的示例属于应用集成模式，并非额外的 Console 登录方式。

## 三种身份面 {#three-identity-surfaces}

| 入口面 | 信任来源 | 认证流程 |
| ------- | ------------ | --------- |
| 本地 CLI | 操作系统级文件权限（Unix 套接字 `0o600`） | 隐式管理员——无需 JWT |
| Web 应用 / 远程 CLI | 由 `OmnitronAuth.signIn` 签发的 JWT | 基于令牌的对端；每次调用都会校验当前权限 |
| 服务间通信（cluster、fleet、sync） | 通过已注册 SSH 连接获取的节点专属签名密钥 | 已认证对端上的短期 `service_role` JWT |

您生态中的应用还会引入**第四种**身份面——面向您的某个应用进行认证的终端用户。推荐的模式（亦为生产参考实现所采用）如下：

| 您的入口面 | 信任来源 | 认证流程 |
| ------------ | ------------ | --------- |
| 终端用户 HTTP / WS 调用 | 由*您的*身份应用签发的 JWT | 扇出链路中的每个应用均验证同一份 JWT |

## 三种 RBAC 角色 {#three-rbac-roles}

| 角色 | 继承自 | 允许的操作 |
| ---- | -------- | ---------------- |
| `viewer` | — | 只读：list / inspect / status / metrics / health / logs |
| `operator` | `viewer` | 具备 `viewer` 权限并包含生命周期操作：start / stop / restart / reload / scale |
| `admin` | `operator`, `viewer` | 具备 `operator` 权限并包含任意命令执行、SSH、自动化操作、shutdown / reloadConfig / secrets / setMetricsEnabled |

复制数据摄取与发件箱（outbox）确认需要管理员或服务权限。运维人员可以查看诊断信息，但无法伪造持久化凭证或释放排队中的记录。

方法通过 `VIEWER_ROLES`、`OPERATOR_ROLES` 和 `ADMIN_ROLES` 显式声明角色列表。`@omnitron-dev/access/roles` 中的共享层级体系也支持在账号与终端边界处进行实时主体校验。未知角色不会获得任何隐式授权。

主节点在校验人类用户令牌时会从 PostgreSQL 读取当前账号角色。旧 JWT 中的角色声明无法保留已被降级的角色。`OmnitronAccess.describe()` 会根据运行中服务的装饰器和 Titan 授权规则推导 UI 目录。请参阅[吊销行为](./access.md#change-roles-and-revoke-sessions)。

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

→ 完整的逐方法角色映射表请参阅[守护进程 / RPC 接口](./daemon.md#rpc-surface--omnitrondaemon-service)。

## 跨扇出应用的共享 JWT {#shared-jwt-across-fan-out-apps}

由单一身份拥有者签发用户令牌；各后端服务验证其签名，并向该拥有者查询当前会话与授权。仅凭签名有效并不能确立当前权限。请将人类用户凭证与服务凭证置于明确的签发方控制之下，并按信任边界隔离签名凭证。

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

请使用内置的 [shared-session 预设](../titan/modules/shared-session.md)，并提供由应用拥有的 `sessionAuthority(sessionId, userId)` 适配器。身份拥有者直接读取其数据库；其他后端则调用受保护的 `SessionAuthority` 服务。引导装配逻辑可在单个工作区包中共享，同时将策略定义保留在浏览器安全的 Access 层中。

注册表兼容模式支持 `sessionRedis` 和 `sessionLookup`，但绝不会自动恢复缓存条目。缓存恢复与吊销必须共享同一序列化协议。Redis 命中并不能证明数据库中较新的吊销操作或权限修改已经传播生效。

## 避免重复策略引擎的应用权限设计 {#application-authority-without-duplicate-policy-engines}

请将以下三项职责分离：

- **Access** 负责评估权限键、系统角色层级及会话策略。
- **Titan / Titan Auth** 负责校验凭证、解析当前权限、隔离调用上下文并强制执行传输层与方法层准入控制。
- **应用自身**负责管理账号、角色分配及资源记录。其权威适配器读取一致的数据库快照并使用共享谓词；CLI 和浏览器端控件均消费该权限输出。

可复用的应用权限角色应当引用角色定义，而不是将其授权项复制到每个账号中。系统等级应与这类定义保持分离：重命名自定义角色绝不能生成服务身份或管理员层级。对适用的授权取并集，但必须满足**所有**适用的会话策略。若已分配的角色定义缺失，必须拒绝访问，而非静默移除限制。

将敏感的角色分配变更与当前操作者、目标对象及角色定义一同串行化处理。在同一个 [Titan 数据库事务](../titan/modules/database.mdx)中校验委派上限并提交审计记录。表单应携带其编辑时的版本号或分配快照，从而使并发修改返回冲突错误，而非覆盖其他管理员的操作。

刷新令牌轮换、会话续期与访问令牌签发同样应置于同一事务内。签名或权限存储失败时，必须保留当前提交的刷新凭证。仓储层加入 Titan 的事务上下文（由 Kysera 代理事务与保存点行为）；不得在操作内部开启独立事务。请在事务提交后再更新兼容性缓存，并避免将其用于授权决策。

以上均为应用集成要求。shared-session 预设不会自动创建应用的角色分配表结构、刷新令牌存储或编辑器。

## 激活授权更新 {#activate-an-authorization-update}

应将控制器、常驻执行宿主（execution owner）以及应用运行时视为彼此独立的交付产物。后端平滑交接成功后只会更新控制器，不会替换已被执行宿主或应用加载的代码。在宣布安全发布完成之前，请逐一检查每项产物。重启执行宿主需要安排应用维护窗口；切勿根据 `handoffSupported` 推断执行宿主可以无停顿升级。

对于共享会话权限中心，应先应用兼容的增量表结构变更，再依次更新权限中心、其消费方以及账号管理 UI。请显式配置权限中心端点。为同时在线的 Netron 客户端分配唯一的路由身份；共享的诊断标签不能作为身份标识。在启动产物之前，请验证其引导适配器与应用解析到的是同一个 Titan 运行时。

将 `omnitron access show --json` 的输出与 Console 中的 **Access** 进行对比，但需注意二者身份的差异：仅限宿主的本地套接字会授予本地管理权限，而浏览器端仅拥有已登录账号对应的角色。请通过真实的令牌传输链路分别验证 viewer 与 operator 角色，包括直接调用被拒绝的方法。仅隐藏导航菜单项并不构成权限校验。在保持连接的状态下修改测试账号的角色并验证会话吊销效果；校验完成后请删除该临时账号及其会话。

代码回滚期间请保留新增列。一旦启用了新的权限分配或会话限制，即使旧版本产物能够读取新表结构，只要它会忽略这些限制，就不再是安全的回滚目标。恢复旧版本前，请同时核查数据兼容性与授权语义。

## 令牌缓存 {#token-cache}

shared-session 预设与 Omnitron 守护进程均禁用了认证结果缓存。签名验证可以独立缓存。Netron 会在每次调用前重新校验基于令牌的持久连接对端，因此实时的角色变更无需重连即可在方法入口门禁生效。当其他应用显式启用缓存时，过期时间也会对缓存结果形成约束。

权限存储故障仍将返回 503，绝不允许退化为使用过期授权。进行中的操作会保留其准入时的上下文；关键变更操作还必须额外执行事务级的所有权与权限校验。

## 通过 `cnf.fp` 绑定令牌 {#token-binding-via-cnffp}

标准 JWT 认证存在一个弱点：被窃取的短期令牌在过期前始终有效。**`cnf.fp` 将 JWT 绑定到刷新令牌链**——一旦该链路发生轮换或被吊销，即使尚未到期，该 JWT 也会立即失效。

工作原理如下：

1. 身份应用签发刷新令牌，并记录其 ID `rtid`。
2. 生成访问 JWT 时，将 `cnf.fp = HMAC(secret, rtid)` 写入 JWT 声明中。
3. 每个后端在校验签名与会话之后，还会：
   a. 从权威权限快照中查询该会话**当前处于激活状态**的刷新令牌 ID。
   b. 计算 `HMAC(secret, currentRtid)`。
   c. 若 `cnf.fp` 不匹配 → 返回 401 拒绝请求。

结果：当刷新令牌链发生轮换（例如用户在别处登录）或被吊销（例如用户修改密码）时，该 JWT 会立即失效，无需等待 `exp` 到期。

```typescript
createJwtAuthManager({
  // ...
  cnfHmacSecret: process.env.JWT_SECRET,  // typically the same JWT signing key
});
```

按照惯例，HMAC 密钥与 JWT 签名密钥相同——两者共享同一轮换面，由 `kid` 机制统一管理。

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

刷新令牌为**一次性使用**——使用 `rtid_N` 会使其立即失效并生成 `rtid_N+1`。旧刷新令牌被重复使用是令牌遭窃取的强烈信号。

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

签发时，在 JWT 头部设置 `kid: 'k2025-04'`。验证方根据 `kid` 选取匹配的密钥。按以下步骤执行轮换：

1. 在新的 `kid` 下添加新密钥。
2. 开始使用新 `kid` 进行签名（全链路协同部署）。
3. 等待所有使用旧密钥签发的令牌过期（`exp`）。
4. 从 `verificationKeys` 中移除旧密钥。

零停机时间，零强制登出。

## RLS 上下文传播 {#rls-context-propagation}

Netron 认证管理器会在调用元数据中填充 `authContext`；**调用包装器**将其映射为 kysera RLS 作用域，从而使 Postgres 策略能够读取到正确的会话变量。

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

已认证的调用会在本次调用期间安装其 RLS 上下文。配置了 Kysera RLS 插件的仓储层会读取该上下文。对于不带认证上下文的调用，该包装器会将其透传至应用的公共方法及数据库策略处理。

:::note{title="一个包装器，两处应用位置"}
`transport/http/server.ts` 按请求应用该包装器。所有套接字传输（WebSocket、TCP、Unix）均通过 `remote-peer.ts` 进行分发，后者会在 `CALL` 分支上按次调用应用该包装器，并构建结构相同的元数据映射，因此针对 HTTP 编写的包装器无需修改即可复用。

直到不久前，系统中还只实现了 HTTP 这一半逻辑，导致通过 WebSocket 到达的调用在运行时**没有 RLS 上下文**。这种故障表现为“默认拒绝”而非“默认放行”——kysera 会为 `SELECT` 注入永假谓词，并使 `UPDATE` / `DELETE` 无法命中任何行——因此外在现象只是实时页面显示为空白，这也正是该问题长期未被察觉的原因：错误的结果看起来像“暂无数据”，而不是报错。
:::

## 面向终端用户 RBAC 的角色层级模式 {#role-hierarchy-patterns-for-end-user-rbac}

对于您应用自身的角色体系（独立于上述运维角色），可声明一套角色层级并交由库函数处理优先级关系：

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

集中式层级管理意味着无需在每个功能中编写零散的临时校验。分级可见性（如搜索结果、个人资料查看）与分级风控权限（如谁可以封禁谁）均可基于这些原语组合构建。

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

主节点到工作节点（master-to-node）的路径实现在 `cluster/mesh-link.ts` 和 `cluster/slave-connector.ts` 中。它利用节点已注册的 SSH 连接获取该节点的签名密钥，签发一个签发方为 `omnitron`、角色为 `service_role`（默认有效期 5 分钟）的 HS256 JWT，随后对持久对等连接进行认证。每个 RPC 都必须显式允许该身份。`CONTROL_PLANE_ROLES` 与 `CONTROL_PLANE_READ_ROLES` 使这一区分可复用。

机器身份独立于人工角色层级之外，不授予账户管理权限或交互式 SSH 访问权限。切勿创建带有 `service_role` 的人工账户、将 Console 会话复用作机器凭据，或根据角色等级推断机器访问权限。

## API 密钥模式（用于无头集成） {#api-key-pattern-for-headless-integrations}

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

然后在认证管理器中同时接受 JWT 或 API 密钥：

```typescript
if (token.startsWith('pk_')) return verifyApiKey(token);
return verifyJwt(token);
```

API 密钥自身携带作用域（scope）列表——权限粒度比 JWT 角色更窄——因此即使密钥泄露，攻击者也只能访问你为其授予的那部分权限。

## TOTP / WebAuthn 双因素认证 {#totp--webauthn-second-factor}

对于人工用户（尤其是管理员），应在登录时要求提供第二认证因素：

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

Console 目前尚未提供 MFA 注册或验证流程，已存储的 `totpEnabled` / `pgpEnabled` 字段并未实际实现该功能，`requiresMfa` 也不是强制执行的 Titan RPC 选项。在 UI 可以对外展示此能力之前，未来的双因素拦截机制必须在服务端验证凭证、将其绑定到当前会话，并在共享授权路径中强制执行。

## 以安装所有者身份恢复已配对账户 {#installation-owner-recovery}

*协议 v1（Omnitron 0.4.17+）。* 预先注册的唯一安装所有者在失去应用访问权限后，可以更换参与协议的应用中已配对账户的密码。与普通密码修改不同，仅凭守护进程角色或本地 Unix 套接字无法确立此身份。

### 初始化配置安装 {#commissioning-owner-recovery}

1. **创建所有者通行密钥：** 在 Console 的 HTTPS 源站上打开 `/auth/owner-recovery/enroll`，创建经过用户验证的 ES256 通行密钥并导出 `id`、`publicKey`（SPKI PEM）和 `userHandle`。将离线 Ed25519 调试签名密钥保留在预配主机（provisioning host）上。
2. **离线签名清单：** 设置不可变的安装/所有者/主体 ID、正数代次（generation）、精确的 HTTPS 源站、控制器与接收方公钥、导出的通行密钥描述符，以及 `enrollmentTokenHash`（私下交付给所有者的 32 字节随机 base64url 注册令牌的小写 SHA-256 哈希）：

   ```bash
   omnitron access sign-owner-recovery manifest.json \
     --key-file offline-key.pem \
     --output signed-manifest.json
   ```

3. **预配独立双存储：** 在两个独立的 `0700` 目录中创建两个归属于守护进程的 `0600` 权限空常规文件（`databasePath` 与 `continuityPath`），并分别制定独立的备份/恢复策略。SQLite 会跨这两个文件使用回滚超级日志（rollback super-journal），以检测单存储快照回滚。
4. **配置控制器：** 编写一个归属于守护进程的 `0600` 权限授权机构 JSON 文件，其中包含 `commissioningPublicKey`、`signingPrivateKey`（PKCS#8 PEM）、`databasePath`、`continuityPath` 和 `commission`（已签名清单），并在主节点的 `~/.omnitron/config.json` 中设置 `ownerRecovery.authorityFile`。从节点（slave）绝不暴露该授权服务。
5. **在保持登录状态下配对：** 所有者从其活跃的应用会话发起配对，在 Console 上提交注册令牌并验证通行密钥。`OmnitronOwnerRecovery.enroll` 会一次性返回 **8 个一次性使用的 128 位离线恢复码**——请将它们与认证器分开存放。授权机构将待处理审批上限设为 `64`，并将离线恢复码尝试次数限制为每 5 分钟 `8` 次。

### 五步运行时恢复协议 {#owner-recovery-runtime-protocol}

1. **发起（Begin）：** 应用后端通过已认证的 Netron 调用 `OmnitronOwnerRecovery@1.0.0.begin`，将意图摘要和 5 分钟截止时间绑定到一个可过期的私有浏览器会话。
2. **批准（Approve）：** 在控制器已注册的 HTTPS 源站（`/auth/owner-recovery`）上，所有者验证 WebAuthn 断言并向 `approve` 提交一个离线恢复码，原子性地消耗该恢复码并获取主体锁。
3. **返回（Return）：** 控制器仅向完成证明的浏览器签发一个短时效、一次性的延续凭据，该浏览器将其回传至应用注册的 HTTPS 回调地址并执行同浏览器会话校验。
4. **认领并应用（Claim & apply）：** 所有者在应用源站上输入新密码；应用调用 `claim` 获取域隔离授权，并执行 `ApplicationOwnerRecovery@1.replaceOwnPassword`，在同一个事务中更新密码验证器、推进会话吊销纪元（revocation epoch）并写入已签名回执。
5. **确认 / 对账（Acknowledge / reconcile）：** 应用将已签名回执投递至 `OmnitronOwnerRecovery.acknowledge`。如果在 `claim` 之后丢失了响应，`OmnitronOwnerRecovery.status` 和 `cancel` 会返回已签名的 `receipt-query` / `fence` 授权，应用会针对自身的 `ApplicationOwnerRecovery@1` 服务执行这些授权（`cancel` 仅关闭尚未认领的操作；重试无法仅凭操作 ID 重新签发授权）。

[应用集成](../titan/modules/auth.mdx#owner-recovery-protocol) · [初始化与恢复协议](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/OWNER-ACCESS-RECOVERY.md)

## WebSocket 中的认证 {#auth-in-websockets}

WS 认证仅在**升级请求（upgrade request）**期间进行验证：

```typescript
ws.on('upgrade', async (req) => {
  const token = extractBearer(req) ?? extractCookieToken(req);
  if (!token) return ws.reject(401);
  const authCtx = await authManager.verify(token);
  ws.context = authCtx;
});
```

连接升级之后，Netron 会私密保留该凭据，并在每次调用前重新校验其权限。角色变更会立即生效至方法门控；已吊销或过期的凭据会被拒绝。认证凭据绝不会暴露在序列化上下文中。

要在套接字保持打开期间轮换令牌：客户端会收到 `token.expiring-soon` 推送，通过 HTTP 刷新令牌后重新建立 WS 连接。应用也可以使用显式启用的认证任务；仅使用 HTTP Cookie 的应用应继续沿用既有的刷新流程。

## 私有运行时存储 {#private-runtime-storage}

在 POSIX 系统上，运行时目录会被封闭为 `0700` 权限，状态、备份和日志文件则封闭为 `0600` 权限。封闭操作会在不跟随末端符号链接的情况下打开目标、检查其类型和所有者、修改该已打开文件的权限并验证结果。共享的硬链接文件和不兼容的所有者会被拒绝。权限修改失败将导致操作失败，而不会产生一个不安全的“成功备份”。

主文件必须存在。缺失可选的 SQLite `-wal`/`-shm` 伴随文件是允许的；其他访问错误则会向上传播。切勿使用符号链接替代私有运行时文件。这些检查特定于 POSIX 系统；Windows 部署需要配置等效的仅限所有者的 ACL 策略。它们并不能将可写的父目录变成能防范本地特权进程的沙箱。

## 审计日志 {#audit-logging}

守护进程通过 `AuditService` 存储控制平面事件。当前的传输字段包括 `action`、`resourceType`、`resourceId` 和 `details`；操作者身份来自请求上下文。可通过 Console 的 **Audit** 页面或 `omnitron audit` 读取事件。

账户创建、角色变更和会话吊销会与数据变更在同一 PostgreSQL 事务中写入审计行，一旦审计写入失败，变更将随之回滚。交互式 SSH 要求在变更主机信任关系或开启会话之前必须成功写入审计记录；生命周期结束记录则采用尽力而为（best-effort）模式。许多较旧的操作路径为保障可用性仍采用尽力而为审计。这些保障级别各有不同，不应将其表述为普遍适用的故障关闭（fail-closed）审计策略。

新的账户/终端审计详情中不会记录令牌、密码、SSH 密钥、命令及终端会话记录。数据库审计追踪并非防篡改的外部归档；有此要求的部署环境需要配置独立受控的审计接收器（audit sink）。

## 反模式 {#anti-patterns}

- **自定义 HTTP 路由中的认证检查弱于 RPC 接口层。** 务必在两条路径中调用相同的访问谓词（`assertAccess`、`requireRole`）。
- **在 URL 中传递令牌。** 这会暴露在代理日志、浏览器历史记录和 Referer 请求头中。请始终使用 `Authorization: Bearer`。
- **高价值操作未使用 `cnf.fp`。** 15 分钟有效期的 JWT 适用于只读 API；但对于破坏性操作，应优先使用令牌绑定（token-binding），以便在轮换时立即失效。
- **对“内部”服务跳过 RLS。** 内部调用方同样携带各自的 AuthContext；即使是身份应用自身的查询，也能从 RLS 的纵深防御中受益。
- **没有作用域的 API 密钥。** 不带作用域的 API 密钥本质上就是全权限凭据。务必强制要求提供作用域列表。
- **所有场景共用同一把密钥。** 为每个集成单独分配密钥，以便实现细粒度的轮换与吊销。
- **记录令牌日志。** 即使在调试级别，日志中的 JWT 也会让任何有日志访问权限的人得以冒充用户。失败时应记录 `kid` 和 `code`，切勿记录完整令牌。
- **在变更型端点上设置 `allowAnonymous: true`。** 请保持明确；只读的自动发现可以匿名访问，但任何写入状态的操作都应当要求认证。

## 另请参阅 {#see-also}

- [守护进程 / 认证流程](./daemon.md#auth-flow) — 守护进程自身的认证机制
- [Console 访问控制](./access.md) — 账户管理与有效权限
- [SSH 工作区](./terminal.md) — 固定终端与所有权
- [服务参考](./services-reference.md) — `OmnitronAuth`、`OmnitronAccess` 及终端方法
- [最佳实践 / 跨应用共享认证](./best-practices.md#shared-authentication-across-apps)
- [`titan-auth`](../titan/modules/auth.mdx) — JWT 模块参考
- [`titan-database`](../titan/modules/database.mdx) — RLS 插件
