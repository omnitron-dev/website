---
sidebar_position: 4
id: "zh/auth/rls-bridge"
slug: "/zh/docs/auth/rls-bridge"
title: "RLS 桥接"
description: "将应用权限传递至 PostgreSQL 行级安全策略的设计方案。"
locale: "zh"
canonicalId: "auth/rls-bridge"
canonicalSha256: "0cd833488be9f571"
---

# RLS 桥接 {#rls-bridge}

:::caution{title="已内置原语与应用架构"}
底层 RLS 桥接原语**已内置**在 `@omnitron-dev/titan/netron/auth` 和 `@omnitron-dev/titan-database/rls` 中：`mapAuthToRLSAuthContext`、`mapAuthToRLSContext`、`withAuthRLSContext`、`withSystemRLSContext`、`getCurrentRLSAuthContext`，以及守卫装饰器 `@RequireRlsContext`、`@RequireUser`、`@RequireTenant`、`@RequireRole`、`@RequirePermission`、`@RequireAdmin`、`@RlsProtected` 和 `RlsGuardError`。
下文展示的更高层应用包装器（`createRlsInvocationWrapper`、Redis `permVer` 校验以及 `touchUserActivity` 刷新器）是一种参考架构，你可以在自己的应用鉴权包中进行组合实现。
:::

上述鉴权层用于拦截**调用**，而 `@kysera/rls` 用于拦截**数据行**。两者使用相同的身份信息——用户的 `AuthContext`——由 Netron 调用包装器桥接至 @kysera RLS 的 AsyncLocalStorage 作用域中。

本页介绍该包装器、策略编写形态，以及共享该包装器热路径的按请求权限版本（`permVer`）强制校验机制。

## 共享包装器 {#the-shared-wrapper}

集群中的每个后端服务（例如 `main`、`accounting`、`storage`、`messaging`、`analytics`）都会接入来自 `@yourorg/auth-utils` 的同一个 `createRlsInvocationWrapper`。该包装器在每次已鉴权的 RPC 请求中执行**四项**操作：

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

一旦可从 DI 容器解析出 Redis，`deferredPermVerRedis` 引用便会在 `afterCreate` 阶段完成赋值；同一个底层客户端既用于 permVer 查询，也用作用户活跃度更新的写入端。

### 用户活跃度 {#user-activity}

`touchUserActivity` 辅助函数会执行一条原子操作 `SET omni:activity:dirty:{userId} <iso-now> NX EX 60` —— 无论所有五个后端的请求量多大，每个用户每 60 秒最多只会触发一次 Redis 写入。`main` 服务中的专用 `UserActivityFlusherService` 每隔 30 秒运行一次，扫描脏数据命名空间，使用受 `GREATEST()` 约束的 UPDATE FROM VALUES（具备单调性与幂等性）批量更新 `users.last_active_at`，然后对这些键执行 UNLINK。

从“用户执行了某项操作”到“`users.last_active_at` 推进更新”的最坏延迟为 `windowSeconds + flushIntervalMs` ≈ 90 秒。不会产生新的后端间 RPC 流量——每个后端只向共享的 Redis 命名空间写入，仅 `main` 负责读取。

## RLS 策略 {#rls-policies}

策略是按表定义的允许（allow）/ 拒绝（deny）/ 过滤（filter）规则，会在每次 SELECT / INSERT / UPDATE / DELETE 执行之前于插件内部运行。`defineRLSSchema`、`allow`、`deny`、`filter` 构建器均是真实的 `@kysera/rls` API，由 `@omnitron-dev/titan-database/rls` 重新导出。条件函数接收一个 `PolicyEvaluationContext`：通过 `ctx.auth` 获取身份信息，并通过 `ctx.row`（读取/更新/删除）或 `ctx.data`（创建）获取待评估的记录：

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

`ctx.auth`（类型为 `RLSAuthContext`）携带 `userId`、`roles`、`permissions`、`tenantId`、`attributes` 和 `isSystem` —— 桥接层会从应用的 `AuthContext` 中填充这些字段，从而确保数据库层看到的身份与调用侧守卫校验的身份完全一致。

## STRICT 与 PERMISSIVE 插件层级 {#strict-vs-permissive-plugin-tiers}

历史上，启用 `allowUnfilteredQueries: true` 的单一插件实例会将 RLS 降级为仅作参考的提示。现在通过两个插件实例将 schema 拆分为两个层级：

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
| STRICT      | `audit_logs`, `platform_roles`, `users`, `user_sessions`, `organization_roles` | 无鉴权上下文的查询 → 返回 0 行 / 拒绝执行。提供 `'system'` 逃生通道。 |
| PERMISSIVE  | `posts`, `comments`, `organizations`, `employees`, `shops`, `products`, `orders`, `notifications`, `disputes` | 允许匿名公开读取。策略仅对已鉴权的调用方生效。 |

每个策略都内置了 `'system'` skipFor 规则，作为数据库迁移、后台 Worker 以及显式服务层事务的合法逃生通道。

## permVer 计数器 {#permver-counter}

任何修改用户有效权限集的代码路径都会递增 `perm-v:{userId}` Redis 键：

```ts
authService.bumpPermissionVersion(userId)     // single bump (INCR + EXPIRE)
authService.bumpPermissionVersionMany(userIds) // batched pipeline
```

递增位置（生产环境）：

| 变更操作                                          | 调用方                                            |
|---------------------------------------------------|---------------------------------------------------|
| 平台角色变更（`adminUpdateRole`）                 | `UsersService.adminUpdateRole`                    |
| 按用户授予 / 撤销平台级权限覆盖                   | `UserPermissionService.{grant,revoke,replaceAll}` |
| 按员工授予 / 撤销组织级权限覆盖                   | `EmployeePermissionService.{grant,revoke,replaceAll}` |
| 强制转移组织所有权                                | `OrganizationsService.forceTransferOwnership`     |

JWT 在 `pv` 声明中携带该版本号快照。每个后端的调用包装器都会在每次调用时查询实时计数器——若不匹配 ⇒ 返回 `PERMISSION_VERSION_STALE`（401） ⇒ 客户端刷新并签发包含最新权限集的新 JWT。

## Redis 故障开放（Fail-Open） {#redis-fail-open}

permVer 校验采用尽力而为（best-effort）策略：当 Redis 在 GET 时发生故障，将采取故障开放（fail-open）模式并记录 `auth.permver.fail_open` 日志标签，这与 `auth.session.fail_open`（MED-2）的设计保持一致。数据库侧的会话撤销路径仍然是权威的终极开关。

## 另请参阅 {#see-also}

- [按用户权限覆盖](./overrides.md) — 了解哪些操作会触发版本递增。
- [审计日志](./audit-trail.md) — 每次版本递增都会连同触发它的变更操作一起记录审计日志。
- `@kysera/rls` 上游文档 — 除上述桥接机制外的 schema 编写详情。
