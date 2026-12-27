---
sidebar_position: 14
id: "zh/omnitron/auth-rbac"
slug: "/zh/docs/omnitron/auth-rbac"
title: "认证与 RBAC"
description: "身份认证、会话、JWT、RBAC 角色与 RLS 上下文传播。"
locale: "zh"
canonicalId: "omnitron/auth-rbac"
canonicalSha256: "bddece20149e2ca4"
---

# 认证与 RBAC {#auth-rbac}

:::info
本页介绍**面向运维人员（operator）**的认证接口
（CLI、Web 应用、MCP、服务间通信）。如需了解框架无关的
授权原语（权限语法、用户级覆盖、ABAC 条件、RLS 桥接、审计
日志），请先阅读[身份认证与授权](../auth/index.md)。
:::

Omnitron 在控制平面上对人类运维人员和机器身份进行认证。[Console 访问](./access.md)介绍了 Web 应用与 CLI 共用的已实现账号管理流程。下文关于终端用户身份的示例属于应用集成模式，并非额外的 Console 登录方式。

## 三种身份接口 {#three-identity-surfaces}

| 接口 | 信任来源 | 认证流程 |
| ---- | -------- | -------- |
| 本地 CLI | 操作系统级文件权限（Unix 套接字 `0o600`） | 隐式管理员——无需 JWT |
| Web 应用 / 远程 CLI | 由 `OmnitronAuth.signIn` 签发的 JWT | 基于令牌的对等端；每次调用时均校验当前权限 |
| 服务间通信（集群、车队、同步） | 通过已注册 SSH 连接访问的节点专属签名密钥 | 已认证对等端上的短期 `service_role` JWT |

您生态系统中的应用会引入**第四种**接口——针对您某个应用进行身份认证的终端用户。推荐的模式（生产参考实现所采用）如下：

| 您的接口 | 信任来源 | 认证流程 |
| -------- | -------- | -------- |
| 终端用户 HTTP / WS 调用 | 由*您的*身份应用签发的 JWT | 扇出链路中的每个应用均验证同一个 JWT |

## 三种 RBAC 角色 {#three-rbac-roles}

| 角色 | 继承 | 可执行的操作 |
| ---- | ---- | ------------ |
| `viewer` | — | 只读：list / inspect / status / metrics / health / logs |
| `operator` | `viewer` | Viewer + 生命周期管理：start / stop / restart / reload / scale |
| `admin` | `operator`, `viewer` | Operator + 任意执行、SSH、自动化、shutdown / reloadConfig / secrets / setMetricsEnabled |

复制数据摄取（replication ingestion）和发件箱确认（outbox acknowledgements）需要管理员或服务权限。运维人员可以查看诊断信息，但不能伪造持久化凭证或释放排队中的记录。

各方法通过 `VIEWER_ROLES`、`OPERATOR_ROLES` 和 `ADMIN_ROLES` 声明明确的角色列表。`@omnitron-dev/access/roles` 中的共享层级结构还支持在账号和终端边界进行实时主体检查。未知角色不会获得任何隐式授权。

主节点上的人类令牌验证会从 PostgreSQL 读取当前账号角色。旧 JWT 中的角色声明无法保留已被降级的角色。`OmnitronAccess.describe()` 会根据运行中服务的装饰器和 Titan 授权规则派生 UI 目录。参见[吊销行为](./access.md#change-roles-and-revoke-sessions)。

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

→ 参见[守护进程 / RPC 接口](./daemon.md#rpc-surface--omnitrondaemon-service)以获取按方法划分的完整角色映射表。

## 跨扇出应用的共享 JWT {#shared-jwt-across-fan-out-apps}

由单一身份所有方签发用户令牌；每个后端验证其签名，并向所有方查询当前会话与授权。仅凭签名有效并不足以确立当前权限。请将人类凭证与服务凭证置于明确的签发方控制之下，并按信任边界隔离签名凭证。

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

使用内置的[共享会话预设](../titan/modules/shared-session.md)，并提供由应用自有的 `sessionAuthority(sessionId, userId)` 适配器。所有方直接读取自身数据库；其他后端则调用受保护的 `SessionAuthority` 服务。在同一个工作区包中共享引导连线（bootstrap wiring），同时将策略定义保留在可安全用于浏览器的 Access 层中。

注册表兼容模式支持 `sessionRedis` 和 `sessionLookup`，但绝不会自动恢复缓存条目。缓存恢复与吊销必须共享同一套序列化协议。Redis 缓存命中并不能证明更新的数据库吊销操作或权限编辑已经传播生效。

## 无重复策略引擎的应用授权 {#application-authority-without-duplicate-policy-engines}

保持三项职责相互分离：

- **Access** 负责评估权限键、系统角色层级以及会话策略。
- **Titan / Titan Auth** 负责验证凭证、解析当前权限、隔离调用上下文，并强制执行传输/方法准入控制。
- **应用程序**拥有其自身的账号、分配关系和资源记录。其规范适配器读取一致性数据库快照并使用共享谓词；CLI 和浏览器控件均消费这一授权结果。

可复用的应用权限角色应当引用定义，而不是将授权项复制到每个账号中。将系统等级（system rank）与此类定义分开：重命名自定义角色绝不能创建出服务身份或管理层级。合并适用的授权项（取并集），但必须满足**所有**适用的会话策略。若缺少已分配的定义，必须拒绝访问，而不能静默移除限制。

对敏感分配关系的变更应与当前操作者、目标和角色定义一起串行化处理。在同一个 [Titan 数据库事务](../titan/modules/database.mdx)中校验委派上限（delegation ceiling）并提交审计记录。表单应当携带其所编辑内容的版本或分配状态，以便并发修改时返回冲突，而不是覆盖另一位管理员的操作。

刷新令牌轮换、会话续期和访问令牌签发也应置于同一事务中。签名或权限存储失败必须保留传入的刷新凭证。仓储（Repository）加入 Titan 的事务上下文（该上下文将事务/保存点行为委托给 Kysera）；它们不得在该操作内部开启独立事务。在提交之后再更新兼容缓存，并确保不将缓存用于授权决策。

以上均属于应用集成要求。共享会话预设不会创建应用的角色分配架构、刷新令牌存储或编辑器。

## 激活授权更新 {#activate-an-authorization-update}

将控制器（controller）、常驻执行所有方（execution owner）以及应用运行时视为彼此独立的构件。成功的后端交接（handoff）会更新控制器，但不会替换所有方或应用已经加载的代码。在宣布安全发布完成之前，请检查每一个构件。重启所有方需要应用维护窗口；切勿根据 `handoffSupported` 推断所有方可以无停顿升级。

对于共享会话授权体系，请先应用兼容的增量架构变更，然后再更新授权方、其消费方以及账号管理 UI。显式配置授权端点。为并发连接的 Netron 客户端赋予唯一的路由身份；共享的诊断标签不是身份标识。启动构件之前，请确认其引导适配器与应用解析的是同一个 Titan 运行时。

将 `omnitron access show --json` 与 Console 的 **Access** 进行对比，但需注意两者的身份差异：仅限所有方的本地套接字会授予本地管理权限，而浏览器持有的是已登录账号的角色。通过真实的令牌传输通道验证 `viewer` 和 `operator`，包括直接调用被拒绝的方法。仅隐藏导航项并不构成权限检查。在保持连接的状态下更改测试账号的角色并验证会话吊销；验证完成后移除该临时账号及其会话。

在代码回滚期间保留增量新增的列。一旦使用了新的权限分配或会话限制，忽略这些内容的旧版构件即使能够读取数据库架构，也不是安全的回滚目标。在恢复旧构件之前，请同时检查数据兼容性与授权语义。

## 令牌缓存 {#token-cache}

共享会话预设与 Omnitron 守护进程会禁用认证结果缓存。签名验证可以独立缓存。Netron 会在每次调用前重新验证持久的基于令牌的对等端，因此实时角色变更无需重新连接即可直达方法门控。当其他应用显式启用缓存时，过期时间也会限制缓存结果的有效期。

权限存储故障仍返回 503，绝不允许使用过期的授权信息。正在进行的（in-flight）操作保留其准入时的上下文；关键变更操作还必须额外使用事务级的所有权与权限检查。

## 通过 `cnf.fp` 实现令牌绑定 {#token-binding-via-cnffp}

标准 JWT 认证存在一个弱点：被窃取的短期令牌在过期前一直有效。**`cnf.fp` 将 JWT 绑定到一条刷新链上**——如果刷新链发生轮换或吊销，即使尚未过期，JWT 也会立即失效。

其工作原理如下：

1. 身份应用签发一个刷新令牌，并记录其 id `rtid`。
2. 铸造访问 JWT 时，将 `cnf.fp = HMAC(secret, rtid)` 写入 JWT 声明（claims）中。
3. 每个后端在验证签名与会话后，还会：
   a. 从规范的权限快照中查找该会话**当前活跃**的刷新令牌 id。
   b. 计算 `HMAC(secret, currentRtid)`。
   c. 如果 `cnf.fp` 不匹配 → 返回 401 拒绝请求。

结果是：如果刷新链发生轮换（用户在别处登录）或被吊销（用户修改了密码），JWT 会立即停止工作，无需等待 `exp` 到期。

```typescript
createJwtAuthManager({
  // ...
  cnfHmacSecret: process.env.JWT_SECRET,  // typically the same JWT signing key
});
```

按照惯例，该 HMAC 密钥与 JWT 签名密钥相同——形成由 `kid` 机制统一处理的单一轮换面。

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

刷新令牌为**一次性使用**——使用 `rtid_N` 会使其失效并生成 `rtid_N+1`。旧刷新令牌被重复使用是令牌失窃的强烈信号。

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

签发时，在 JWT 头部设置 `kid: 'k2025-04'`。验证方根据 `kid` 选取匹配的密钥。按以下步骤进行轮换：

1. 使用新的 `kid` 添加新密钥。
2. 开始使用新 `kid` 进行签名（所有节点——协同部署）。
3. 等待所有旧密钥签发的令牌过期（`exp`）。
4. 从 `verificationKeys` 中移除旧密钥。

零停机时间，零强制退出登录。

## RLS 上下文传播 {#rls-context-propagation}

Netron 认证管理器会在调用元数据中填充 `authContext`；**调用包装器（invocation wrapper）**将其映射为 kysera RLS 作用域，从而使 Postgres 策略看到正确的会话变量。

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

已认证的调用会在本次调用持续期间安装其 RLS 上下文。配置了 Kysera RLS 插件的仓储会读取该上下文。对于没有认证上下文的调用，该包装器会将其透传给应用的公开方法和数据库策略。

:::note{title="一个包装器，两处应用点"}
`transport/http/server.ts` 按请求应用该包装器。每种套接字传输协议——WebSocket、TCP、Unix——都通过 `remote-peer.ts` 分发，后者在 `CALL` 分支上按调用应用该包装器，并构建相同结构的元数据映射，因此针对 HTTP 编写的包装器无需修改即可正常工作。

直到不久前，系统还只有 HTTP 这一半实现，通过 WebSocket 到达的调用会在**没有 RLS 上下文**的情况下运行。这种行为表现为失效关闭（fail closed）而非失效开放——kysera 会为 `SELECT` 注入一个永假谓词，并使 `UPDATE` / `DELETE` 不触及任何行——因此在外在表现为实时页面一片空白，这也是该问题一直未被察觉的原因：错误的结果看起来像是没有数据，而不是报错。
:::

## 面向终端用户 RBAC 的角色层级模式 {#role-hierarchy-patterns-for-end-user-rbac}

对于您应用自身的角色体系（独立于上述运维角色），只需声明一个层级结构，然后交由库函数处理优先级即可：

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

集中化的层级结构 = 无需在每个功能中编写临时性校验逻辑。分层可见性（搜索结果、个人资料查看）和分层审核权限（谁可以封禁谁）均基于这些原语组合而成。

## 匿名与服务间端点 {#anonymous-and-service-to-service-endpoints}

每个方法支持三种认证形式：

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

主节点到工作节点的认证路径在 `cluster/mesh-link.ts` 和 `cluster/slave-connector.ts` 中实现。它通过节点已注册的 SSH 连接获取该节点的签名密钥，签发一个签发者（issuer）为 `omnitron`、角色为 `service_role`（默认有效期为 5 分钟）的 HS256 JWT，随后对持久化的对等连接进行身份认证。每个 RPC 都必须显式允许该身份。`CONTROL_PLANE_ROLES` 和 `CONTROL_PLANE_READ_ROLES` 使这一区分可复用。

机器身份独立于人工角色层级之外，不授予账户管理权限或交互式 SSH 权限。请勿创建带有 `service_role` 的人工账户、将 Console 会话复用作机器凭据，或根据角色等级推断机器访问权限。

## API 密钥模式（用于无头集成） {#api-key-pattern-for-headless-integrations}

对于不应经过交互式登录流程的 CI 代理、合作伙伴集成或脚本客户端：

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

随后在你的认证管理器中，同时支持接受 JWT 或 API 密钥：

```typescript
if (token.startsWith('pk_')) return verifyApiKey(token);
return verifyJwt(token);
```

API 密钥携带各自的作用域（scope）列表——其权限范围比 JWT 角色更窄——因此即使密钥泄露，也只会打开你已授予它的访问入口。

## TOTP / WebAuthn 双因素认证 {#totp--webauthn-second-factor}

对于人工用户（尤其是管理员），在登录时要求提供第二认证因素：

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

WebAuthn / 通行密钥（passkey）安全性更强，流程结构相同。

Console 目前尚未提供 MFA 注册或验证流程。存储的 `totpEnabled` / `pgpEnabled` 字段并未实现该功能。`requiresMfa` 也不是强制执行的 Titan RPC 选项。未来的双因素准入机制必须在服务端验证凭证、将其绑定到当前会话，并在共享鉴权路径中强制执行后，UI 才能对外提供该功能入口。

## 以安装所有者身份恢复已配对账户 {#installation-owner-recovery}

在失去访问权限之前，请先完成安装调试（commission）、配对应用账户，并在 Console 中注册所有者。请将离线恢复码与通行密钥分开保管。恢复功能仅适用于该特定安装实例及已配对账户。

在恢复过程中，所有者需在 Console 中核对账户及操作信息，并使用通行密钥与一个未使用的恢复码进行确认。应用会接收替换密码、吊销该账户的现有会话，并在同一事务中记录结果。若响应丢失，应用副本可读取原始操作的签名回执。取消操作时必须考虑应用已经提交的变更。[应用集成](../titan/modules/auth.mdx#owner-recovery-protocol) · [调试与恢复协议](https://github.com/omnitron-dev/omni/blob/v0.4.41/apps/omnitron/OWNER-ACCESS-RECOVERY.md)

## WebSocket 中的认证 {#auth-in-websockets}

WS 认证仅在 **升级请求（upgrade request）** 阶段进行校验：

```typescript
ws.on('upgrade', async (req) => {
  const token = extractBearer(req) ?? extractCookieToken(req);
  if (!token) return ws.reject(401);
  const authCtx = await authManager.verify(token);
  ws.context = authCtx;
});
```

升级完成后，Netron 会在内部私密保留该凭据，并在每次调用前重新校验其权限。角色变更会实时同步到方法门控；已被吊销或过期的凭据将被拒绝。认证凭据绝不会暴露在序列化上下文中。

当连接处于打开状态且需要轮换令牌时：客户端会收到 `token.expiring-soon` 推送，通过 HTTP 刷新令牌，然后重新建立 WS 连接。应用也可以使用显式启用的认证任务；仅使用 HTTP Cookie 的应用应保留其既有的刷新流程。

## 私有运行时存储 {#private-runtime-storage}

在 POSIX 系统上，运行时目录权限会被收紧为 `0700`，状态、备份及日志文件权限会被收紧为 `0600`。收紧操作会在不跟随末端符号链接（leaf symlink）的情况下打开目标，检查其文件类型和所有者，对已打开的文件修改权限并校验结果。共享硬链接文件及不兼容的所有者会被拒绝。权限修改失败意味着整个操作失败，而不会产生一个不安全却显示成功的备份。

主文件必须存在。缺失可选的 SQLite `-wal`/`-shm` 伴随文件是允许的；其他访问错误则会向上传播。请勿使用符号链接替代私有运行时文件。上述检查仅针对 POSIX 系统；Windows 部署需要配置等效的仅限所有者访问的 ACL 策略。需注意，这些措施并不能将可写的父目录变成足以防范高权限本地进程的沙箱。

## 审计日志 {#audit-logging}

守护进程通过 `AuditService` 存储控制平面事件。当前的传输字段包括 `action`、`resourceType`、`resourceId` 和 `details`；操作者身份来自请求上下文。可通过 Console 的 **Audit** 页面或 `omnitron audit` 查看事件。

账户创建、角色变更与会话吊销会在与变更相同的 PostgreSQL 事务中写入审计记录；若审计写入失败，整个事务将会回滚。交互式 SSH 要求在更改主机信任状态或打开会话前必须成功写入审计日志；生命周期结束阶段的审计则采用尽力而为（best-effort）策略。许多较早的操作路径仍采用尽力而为的审计方式以保障可用性。这些保障级别各不相同，切勿将其笼统视为全局的故障关闭（fail-closed）审计策略。

令牌、密码、SSH 密钥、命令以及终端记录均不会包含在新的账户/终端审计详情中。数据库审计记录并非防篡改的外部归档；有此类合规要求的部署需要配置独立控制的审计接收端（audit sink）。

## 反模式 {#anti-patterns}

- **自定义 HTTP 路由中的认证检查弱于 RPC 接口层。** 务必在两条路径中调用相同的访问判定函数（`assertAccess`、`requireRole`）。
- **在 URL 中传递令牌。** 令牌会出现在代理日志、浏览器历史记录和 Referer 请求头中。请始终使用 `Authorization: Bearer`。
- **在高价值操作中缺少 `cnf.fp`。** 15 分钟有效期的 JWT 适用于只读 API；但对于破坏性操作，建议优先采用令牌绑定（token-binding），以便在轮换时立即使其失效。
- **对“内部”服务跳过 RLS。** 内部调用方同样携带自身的 AuthContext；即使是身份应用自身的查询，也能借助 RLS 实现纵深防御。
- **使用不带作用域的 API 密钥。** 没有作用域限制的 API 密钥本质上就是全权凭据。请务必强制要求指定作用域列表。
- **所有集成共用一个密钥。** 请为每个集成单独签发密钥，以便实现细粒度的轮换与吊销。
- **在日志中记录令牌。** 即使仅在调试级别输出，日志中的 JWT 也会让任何有日志访问权限的人得以冒充用户。失败时仅记录 `kid` + `code`，切勿记录完整令牌。
- **在变更型端点上设置 `allowAnonymous: true`。** 请明确权限边界；只读的自动发现端点允许匿名访问，但任何写入状态的操作都必须进行认证。

## 另请参阅 {#see-also}

- [守护进程 / 认证流程](./daemon.md#auth-flow) — 守护进程自身的认证机制
- [Console 访问控制](./access.md) — 账户管理与有效权限
- [SSH 工作区](./terminal.md) — 固定终端与所有权
- [服务参考](./services-reference.md) — `OmnitronAuth`、`OmnitronAccess` 与终端方法
- [最佳实践 / 共享认证](./best-practices.md#shared-authentication-across-apps)
- [`titan-auth`](../titan/modules/auth.mdx) — JWT 模块参考
- [`titan-database`](../titan/modules/database.mdx) — RLS 插件
