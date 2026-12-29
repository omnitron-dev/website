---
sidebar_position: 4
id: "zh/auth/rls-bridge"
slug: "/zh/docs/auth/rls-bridge"
title: "RLS 桥接"
description: "将应用层权限传递至 PostgreSQL 行级安全策略的设计方案。"
locale: "zh"
canonicalId: "auth/rls-bridge"
canonicalSha256: "a77bcb064481429e"
---

# RLS 桥接 {#rls-bridge}

:::caution{title="已交付原语与应用架构"}
底层的 RLS 桥接原语**已随包提供**于
`@omnitron-dev/titan/netron/auth` 和 `@omnitron-dev/titan-database/rls` 中：
`mapAuthToRLSAuthContext`、`mapAuthToRLSContext`、`withAuthRLSContext`、
`withSystemRLSContext`、`getCurrentRLSAuthContext`，以及守卫装饰器
`@RequireRlsContext`、`@RequireUser`、`@RequireTenant`、`@RequireRole`、
`@RequirePermission`、`@RequireAdmin`、`@RlsProtected` 和 `RlsGuardError`
（注意：`@RequireRlsContext({ permissions })` 通过 `.some(...)` 检查是否满足**任意一项（ANY-of）**权限，
这与 Netron 的 `@Auth({ permissions })` 检查**全部（ALL-of）**权限不同）。
下文展示的更高层应用包装器（`createRlsInvocationWrapper`、Redis
`permVer` 强制校验以及 `touchUserActivity` 刷写器）是供您在自有应用鉴权包中组合使用的参考架构。
:::

上文所述的鉴权层用于拦截**调用**，而 `@kysera/rls` 用于拦截**数据行**。
两者使用相同的身份信息——用户的
`AuthContext`——通过 Netron 调用包装器将其桥接至
@kysera RLS 的 AsyncLocalStorage 作用域中。

本页介绍该包装器、策略编写形式，以及共享该包装器热路径的
逐请求权限版本（`permVer`）强制校验机制。

## 共享包装器 {#the-shared-wrapper}

集群中的每个后端服务（例如 `main`、`accounting`、`storage`、
`messaging`、`analytics`）都会接入来自 `@yourorg/auth-utils` 的同一个
`createRlsInvocationWrapper`。该包装器在每次已认证的 RPC 调用中会执行**四项**操作：

```ts
// packages/auth-utils/src/rls-invocation-wrapper.ts
export function createRlsInvocationWrapper(options) {
  return async (metadata, fn) => {
    const authCtx = metadata.get('authContext');
    if (!authCtx) return fn();                               // 1. anon → no RLS scope

    // 2. permVer check (stale-permissions defence)
    if (options.permVerRedis) {
      const tokenPv = authCtx.metadata?.pv ?? 0;
      const currentPv = parseInt(await options.permVerRedis.get(`perm-v:${authCtx.userId}`) ?? '0', 10);
      if (currentPv > tokenPv) {
        throw Object.assign(new Error('Permission version stale'), {
          code: 'PERMISSION_VERSION_STALE',
          statusCode: 401,
        });
      }
    }

    // 3. User-activity touch — debounced Redis marker that
    //    the flusher worker in `main` batches into
    //    `users.last_active_at`. Fire-and-forget; a Redis
    //    hiccup must never delay the request.
    if (options.activityRedis) {
      void touchUserActivity(options.activityRedis, authCtx.userId).catch(() => undefined);
    }

    // 4. RLS context propagation
    const rlsCtx = mapAuthToRLSContext(authCtx, { defaultTenantId: authCtx.metadata?.tenantId ?? 'default' });
    return rlsContext.runAsync(rlsCtx, fn);
  };
}
```

在 `bootstrap.ts` 中：

```ts
auth: {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper({
    permVerRedis: deferredPermVerRedis.ref,
    activityRedis: deferredPermVerRedis.activityRef,
  }),
}
```

`deferredPermVerRedis` 引用会在 `afterCreate` 阶段、
DI 容器可以解析出 Redis 实例后被填充；同一个底层客户端
同时用于 permVer 查询与活动时间戳（activity-touch）写入。

### 用户活动 {#user-activity}

`touchUserActivity` 辅助函数会执行一次原子操作
`SET omni:activity:dirty:{userId} <iso-now> NX EX 60` —— 无论五个后端的请求量有多大，
每个用户每 60 秒最多只会产生一次 Redis 写入。`main` 服务中专门运行的
`UserActivityFlusherService` 每隔 30 秒扫描（SCAN）一次脏标记命名空间，
使用带 `GREATEST()` 钳位约束的 UPDATE FROM VALUES 语句（具备单调性与幂等性）
批量更新 `users.last_active_at`，随后通过 UNLINK 删除这些键。

从“用户执行操作”到“`users.last_active_at`
推进更新”的最坏延迟为 `windowSeconds + flushIntervalMs` ≈ 90 秒。
这不会产生任何额外的跨后端 RPC 流量——各后端各自写入
共享的 Redis 命名空间，仅由 `main` 服务负责读取。

## RLS 策略 {#rls-policies}

策略是针对每张表的允许（allow）/ 拒绝（deny）/ 过滤（filter）规则，会在插件内部于
每次 SELECT / INSERT / UPDATE / DELETE 执行之前运行。
`defineRLSSchema`、`allow`、`deny`、`filter` 构建器均为真实的 `@kysera/rls` API，
由 `@omnitron-dev/titan-database/rls` 重新导出。条件函数
接收一个 `PolicyEvaluationContext`：其中 `ctx.auth` 表示身份信息，
`ctx.row`（用于读取/更新/删除）或 `ctx.data`（用于创建）表示待评估的记录：

```ts
// rls-schema.ts
import { defineRLSSchema, allow } from '@omnitron-dev/titan-database/rls';

export const platformRLSSchema = defineRLSSchema<Database>({
  users: {
    policies: [
      allow('read', () => true, { name: 'publicProfiles' }),
      allow('update', (ctx) => ctx.auth.userId === ctx.row?.id, { name: 'ownUpdate' }),
      allow('update', (ctx) => {
        const targetRole = (ctx.row?.platformRole as string) ?? 'user';
        return canModerateUserWithRole(ctx.auth.roles, targetRole);
      }, { name: 'tieredAdminUpdate' }),
    ],
    skipFor: ['system'],
    defaultDeny: false,
  },
  // …
});
```

`ctx.auth`（类型为 `RLSAuthContext`）包含 `userId`、`roles`、
`permissions`、`tenantId`、`attributes` 和 `isSystem` ——
桥接层会从应用的 `AuthContext` 填充这些字段，从而确保
数据库层看到的身份信息与调用端守卫所校验的身份完全一致。

## STRICT 与 PERMISSIVE 插件层级 {#strict-vs-permissive-plugin-tiers}

以往使用单一插件实例并配置 `allowUnfilteredQueries: true`，
会让 RLS 退化为仅具建议性质的提示。现在通过两个插件实例将
Schema 划分为两个层级：

```ts
// modules/rbac/rls-plugins.ts
const strict = rlsPlugin({
  schema: platformRLSSchema,
  bypassRoles: ['superadmin'],
  requireContext: true,         // fail closed on missing context
  allowUnfilteredQueries: false, // fail closed on missing filters
});

const permissive = rlsPlugin({
  schema: platformRLSSchema,
  bypassRoles: ['superadmin'],
  requireContext: false,         // anonymous reads OK
  allowUnfilteredQueries: true,
});

for (const t of STRICT_RLS_TABLES) registerTablePlugins(t, […existing, strict]);
for (const t of PERMISSIVE_RLS_TABLES) registerTablePlugins(t, […existing, permissive]);
```

| 层级 | 数据表 | 行为 |
|---|---|---|
| STRICT | `audit_logs`, `platform_roles`, `users`, `user_sessions`, `organization_roles` | 无鉴权上下文的查询 → 返回 0 行 / 拒绝执行。支持 `'system'` 逃生通道。 |
| PERMISSIVE | `posts`, `comments`, `organizations`, `employees`, `shops`, `products`, `orders`, `notifications`, `disputes` | 允许匿名公开读取。策略仅对已认证调用方生效。 |

每条策略中都内置了 `'system'` 的 skipFor 规则，作为数据库迁移、
后台 Worker 以及显式服务层事务的合法逃生通道。

## permVer 计数器 {#permver-counter}

任何会变更用户有效权限集的代码路径都会递增 `perm-v:{userId}` Redis 键：

```ts
authService.bumpPermissionVersion(userId)     // single bump (INCR + EXPIRE)
authService.bumpPermissionVersionMany(userIds) // batched pipeline
```

递增触发点（生产环境）：

| 权限变更操作 | 调用方 |
|---|---|
| 平台角色变更（`adminUpdateRole`） | `UsersService.adminUpdateRole` |
| 单用户平台级权限覆盖授予 / 撤销 | `UserPermissionService.{grant,revoke,replaceAll}` |
| 单员工组织级权限覆盖授予 / 撤销 | `EmployeePermissionService.{grant,revoke,replaceAll}` |
| 强制转移组织所有权 | `OrganizationsService.forceTransferOwnership` |

JWT 在 `pv` 声明中携带该版本号的快照。每个后端的
调用包装器会在每次请求时查询实时计数器——
若版本不匹配 ⇒ 返回 `PERMISSION_VERSION_STALE`（401） ⇒ 客户端刷新后
重新签发包含最新权限集的 JWT。

## Redis 故障放行（Fail-open） {#redis-fail-open}

permVer 校验采用尽力而为（best-effort）策略：当 Redis 在执行 GET 时发生故障，
系统会以故障放行（fail-open）方式通过，并记录 `auth.permver.fail_open` 日志标签，
这与 `auth.session.fail_open`（MED-2）的行为保持一致。数据库侧的会话撤销路径
仍然是权威的熔断开关（kill switch）。

## 另请参阅 {#see-also}

- [用户级权限覆盖](./overrides.md) — 了解哪些操作会触发版本递增。
- [审计追踪](./audit-trail.md) — 每次版本递增都会随触发它的变更操作
  一同写入审计日志。
- `@kysera/rls` 上游文档 — 上述桥接之外的
  Schema 编写细节。
