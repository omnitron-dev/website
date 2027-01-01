---
sidebar_position: 4
id: "zh/auth/rls-bridge"
slug: "/zh/docs/auth/rls-bridge"
title: "RLS 桥接"
description: "用于将应用权限传递至 PostgreSQL 行级安全策略的设计方案。"
locale: "zh"
canonicalId: "auth/rls-bridge"
canonicalSha256: "44ca43323cde0b20"
---

# RLS 桥接 {#rls-bridge}

:::caution{title="已内置原语与参考应用架构"}
底层 RLS 桥接原语**已内置于**
`@omnitron-dev/titan/netron/auth` 和 `@omnitron-dev/titan-database/rls` 中：
`mapAuthToRLSAuthContext`、`mapAuthToRLSContext`、`withAuthRLSContext`、
`withSystemRLSContext`，以及 `getCurrentRLSAuthContext`（仅从
`@omnitron-dev/titan/netron/auth` 导出）和守卫装饰器
`@RequireRlsContext`、`@RequireUser`、`@RequireTenant`、`@RequireRole`、
`@RequirePermission`、`@RequireAdmin`、`@RlsProtected` 与 `RlsGuardError`
（注意：`@RequireRlsContext({ permissions })` 通过 `.some(...)` 检查**任意一项**权限，
而 Netron 的 `@Auth({ permissions })` 则检查**全部**权限）。
下文展示的更高层应用包装器（`createRlsInvocationWrapper`、Redis
`permVer` 校验及 `touchUserActivity` 刷盘器）属于参考架构，
您需要在自己的应用鉴权包中进行组合实现。
:::

上层鉴权层用于管控**调用**，`@kysera/rls` 则用于管控**数据行**。
两者共用同一身份信息——即用户的 `AuthContext`——通过 Netron 调用包装器
桥接到 @kysera RLS 的 AsyncLocalStorage 作用域中。

本页介绍该包装器、策略编写形式，以及共享该包装器热路径的
按请求权限版本（`permVer`）校验机制。

## 共享包装器 {#the-shared-wrapper}

集群中的每个后端服务（例如 `main`、`accounting`、`storage`、
`messaging`、`analytics`）都会接入来自 `@yourorg/auth-utils` 的同一个
`createRlsInvocationWrapper`。该包装器在每次已认证的 RPC 调用中
执行**四项**操作：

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

`deferredPermVerRedis` 引用会在 `afterCreate` 阶段当 Redis 可从
DI 容器解析时完成填充；同一个底层客户端同时用作 permVer 查询与
活跃度标记（activity-touch）的写入端。

### 用户活跃度 {#user-activity}

`touchUserActivity` 辅助函数会执行原子操作
`SET omni:activity:dirty:{userId} <iso-now> NX EX 60`——无论
五个后端的请求量有多大，每个用户每 60 秒最多只触发一次 Redis 写入。
`main` 服务中专用的 `UserActivityFlusherService` 每 30 秒运行一次，
扫描脏数据命名空间，通过受 `GREATEST()` 约束的 UPDATE FROM
VALUES（单调递增且幂等）批量更新 `users.last_active_at`，随后执行
UNLINK 删除这些键。

从“用户执行操作”到“`users.last_active_at` 推进更新”的最坏延迟为
`windowSeconds + flushIntervalMs` ≈ 90 秒。
这不会引入新的跨后端 RPC 流量——各后端各自写入共享的 Redis 命名空间，
仅由 `main` 负责读取。

## RLS 策略 {#rls-policies}

策略是针对单张表的允许（allow）/拒绝（deny）/过滤（filter）规则，
在每次 SELECT / INSERT / UPDATE / DELETE 执行之前由插件内部运行。
`defineRLSSchema`、`allow`、`deny`、`filter` 构建器是真正的
`@kysera/rls` API，由 `@omnitron-dev/titan-database/rls` 重新导出。
条件函数接收一个 `PolicyEvaluationContext`：其中 `ctx.auth` 表示身份信息，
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
`permissions`、`tenantId`、`attributes` 和 `isSystem`——桥接层会从
应用的 `AuthContext` 中填充这些字段，使数据库层看到的身份与调用侧守卫
校验的身份保持一致。

## STRICT 与 PERMISSIVE 插件层级 {#strict-vs-permissive-plugin-tiers}

从以往实践来看，若仅使用开启 `allowUnfilteredQueries: true` 的单个插件实例，
RLS 就会退化为一种建议性提示。因此我们通过两个插件实例将 Schema 拆分为两个层级：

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

| 层级        | 数据表                                                                     | 行为                                                                     |
|-------------|----------------------------------------------------------------------------|--------------------------------------------------------------------------|
| STRICT      | `audit_logs`, `platform_roles`, `users`, `user_sessions`, `organization_roles` | 缺少鉴权上下文的查询 → 返回 0 行 / 被拒绝。提供 `'system'` 逃生通道。   |
| PERMISSIVE  | `posts`, `comments`, `organizations`, `employees`, `shops`, `products`, `orders`, `notifications`, `disputes` | 允许匿名公开读取。策略仅对已认证的调用方生效。                           |

每条策略中都内置了 `'system'` skipFor 规则，作为数据库迁移、
后台 Worker 以及显式服务层事务的合法逃生通道。

## permVer 计数器 {#permver-counter}

任何变更用户有效权限集的代码路径都会递增 `perm-v:{userId}` Redis 键：

```ts
authService.bumpPermissionVersion(userId)     // single bump (INCR + EXPIRE)
authService.bumpPermissionVersionMany(userIds) // batched pipeline
```

递增位置（生产环境）：

| 变更操作                                          | 调用方                                            |
|---------------------------------------------------|---------------------------------------------------|
| 平台角色变更（`adminUpdateRole`）                 | `UsersService.adminUpdateRole`                    |
| 单用户平台级覆盖权限授予 / 撤销                   | `UserPermissionService.{grant,revoke,replaceAll}` |
| 单员工组织级覆盖权限授予 / 撤销                   | `EmployeePermissionService.{grant,revoke,replaceAll}` |
| 强制转移组织所有权                                | `OrganizationsService.forceTransferOwnership`     |

JWT 在 `pv` 声明（claim）中携带该版本号快照。每个后端的调用包装器
在每次调用时都会查询实时计数器——若版本不匹配 ⇒ 返回
`PERMISSION_VERSION_STALE` (401) ⇒ 客户端刷新令牌并签发包含最新权限集的新 JWT。

## Redis 故障开放（fail-open） {#redis-fail-open}

permVer 校验采用尽力而为（best-effort）策略：当 GET 操作遇到 Redis 故障时，
系统会以故障开放方式放行，并记录 `auth.permver.fail_open` 日志标签，
这与 `auth.session.fail_open`（MED-2）的设计保持一致。数据库侧的
会话撤销路径依然是最终的权威熔断开关（kill switch）。

## 另请参阅 {#see-also}

- [单用户覆盖权限](./overrides.md) — 哪些操作会触发版本号递增。
- [审计追踪](./audit-trail.md) — 每次版本号递增都会随同触发它的变更操作
  一并记入审计日志。
- `@kysera/rls` 上游文档 — 除上述桥接机制之外的 Schema 编写细节。
