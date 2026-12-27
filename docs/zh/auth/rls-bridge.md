---
sidebar_position: 4
id: "zh/auth/rls-bridge"
slug: "/zh/docs/auth/rls-bridge"
title: "RLS 桥接"
description: "用于将应用权限传递至 PostgreSQL 行级安全策略的设计方案。"
locale: "zh"
canonicalId: "auth/rls-bridge"
canonicalSha256: "6d0b5a60e9e4e0dc"
---

# RLS 桥接 {#rls-bridge}

:::caution{title="设计 RFC"}
此处记录的 RLS 桥接技术栈（包装器、`permVer` 强制校验、通用策略投影）属于规划中的架构，并非 Omnitron 当前已交付的功能。请将文中的代码片段视为您需在自身 auth-utils 包中实现的参考结构。
:::

上层鉴权层拦截**调用**，而 `@kysera/rls` 拦截**行数据**。二者使用相同的身份标识——用户的 `AuthContext`——通过 Netron 调用包装器桥接至 @kysera RLS AsyncLocalStorage 作用域中。

本页介绍该包装器、策略编写结构，以及共享该包装器热路径的逐请求权限版本（`permVer`）强制校验机制。

## 共享包装器 {#the-shared-wrapper}

集群中的每个后端服务（例如 `main`、`accounting`、`storage`、`messaging`、`analytics`）均接入来自 `@yourorg/auth-utils` 的同一个 `createRlsInvocationWrapper`。该包装器在每次已认证的 RPC 调用中执行**四项**操作：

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

当可从 DI 容器解析出 Redis 时，`deferredPermVerRedis` 引用会在 `afterCreate` 中被填充；同一个底层客户端同时承担 permVer 查询与活跃度更新写入（activity-touch sink）两项职责。

### 用户活跃度 {#user-activity}

`touchUserActivity` 辅助函数会执行原子命令 `SET omni:activity:dirty:{userId} <iso-now> NX EX 60`——无论全部五个后端的请求量多大，每位用户每 60 秒最多触发一次 Redis 写入。`main` 中专设的 `UserActivityFlusherService` 每隔 30 秒运行一次，负责对脏键（dirty）命名空间执行 SCAN，通过带 `GREATEST()` 约束的 UPDATE FROM VALUES 语句（具备单调性与幂等性）批量更新 `users.last_active_at`，随后对这些键执行 UNLINK。

从“用户执行操作”到“`users.last_active_at` 推进”的最坏延迟为 `windowSeconds + flushIntervalMs` ≈ 90 秒。该机制不会产生新的跨后端 RPC 流量——各后端仅向共享 Redis 命名空间写入，仅由 `main` 读取。

## RLS 策略 {#rls-policies}

策略是针对每张表的 allow/deny/filter 规则，在每次 SELECT / INSERT / UPDATE / DELETE 执行之前于插件内部运行。`defineRLSSchema`、`allow`、`deny`、`filter` 构建器均为真实的 `@kysera/rls` API，由 `@omnitron-dev/titan-database/rls` 重新导出。条件函数接收一个 `PolicyEvaluationContext`：其中 `ctx.auth` 表示身份信息，`ctx.row`（读取/更新/删除）或 `ctx.data`（创建）表示待评估的记录：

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

`ctx.auth`（类型为 `RLSAuthContext`）携带 `userId`、`roles`、`permissions`、`tenantId`、`attributes` 和 `isSystem`——桥接层会从应用的 `AuthContext` 中填充这些字段，从而使数据库层能够感知与调用侧守卫校验完全一致的身份信息。

## STRICT 与 PERMISSIVE 插件层级 {#strict-vs-permissive-plugin-tiers}

过去，将单一插件实例配置为 `allowUnfilteredQueries: true` 会使 RLS 退化为仅作参考的提示。因此，我们通过两个插件实例将 schema 划分为两个层级：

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

| 层级        | 表                                                                         | 行为                                                                     |
|-------------|----------------------------------------------------------------------------|--------------------------------------------------------------------------|
| STRICT      | `audit_logs`, `platform_roles`, `users`, `user_sessions`, `organization_roles` | 无认证上下文的查询 → 返回 0 行 / 拒绝执行。提供 `'system'` 逃生通道。 |
| PERMISSIVE  | `posts`, `comments`, `organizations`, `employees`, `shops`, `products`, `orders`, `notifications`, `disputes` | 允许匿名公开读取。对已认证调用方应用策略。    |

每条策略均内置了 `'system'` skipFor 规则，作为数据库迁移、后台任务及显式服务层事务的合法逃生通道。

## permVer 计数器 {#permver-counter}

任何变更用户有效权限集的代码路径都会递增 `perm-v:{userId}` Redis 键：

```ts
authService.bumpPermissionVersion(userId)     // single bump (INCR + EXPIRE)
authService.bumpPermissionVersionMany(userIds) // batched pipeline
```

递增触发点（生产环境）：

| 变更操作                                          | 调用方                                            |
|---------------------------------------------------|---------------------------------------------------|
| 平台角色变更（`adminUpdateRole`）                 | `UsersService.adminUpdateRole`                    |
| 单用户平台级权限覆写授予 / 撤销                   | `UserPermissionService.{grant,revoke,replaceAll}` |
| 单员工组织级权限覆写授予 / 撤销                   | `EmployeePermissionService.{grant,revoke,replaceAll}` |
| 强制转移组织所有权                                | `OrganizationsService.forceTransferOwnership`     |

JWT 在 `pv` 声明中携带该版本号快照。每个后端的调用包装器会在每次调用时查询实时计数器——若不匹配，则抛出 `PERMISSION_VERSION_STALE`（401）⇒ 客户端刷新并签发包含最新权限集的新 JWT。

## Redis 故障开放（Fail-Open） {#redis-fail-open}

permVer 校验采用尽力而为（best-effort）策略：当 GET 请求遇到 Redis 故障时将自动故障开放（fail-open），并记录 `auth.permver.fail_open` 日志标签，这与 `auth.session.fail_open`（MED-2）保持一致。数据库侧的会话吊销路径依然是权威的紧急熔断开关。

## 另请参阅 {#see-also}

- [单用户权限覆写](./overrides.md) — 哪些操作会触发版本递增。
- [审计追踪](./audit-trail.md) — 每次递增都会随同触发它的变更操作一并记入审计日志。
- `@kysera/rls` 上游文档 — 上述桥接之外的 schema 编写细节。
