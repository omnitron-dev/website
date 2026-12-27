---
sidebar_position: 50
id: "zh/titan/migrations/auth-1-to-2"
slug: "/zh/docs/titan/migrations/auth-1-to-2"
title: "Auth v1 → v2 迁移指南"
description: "将应用程序迁移至规划授权模型的设计提案。"
locale: "zh"
canonicalId: "titan/migrations/auth-1-to-2"
canonicalSha256: "92fe5050cc5cb8e8"
---

# 迁移：Auth v1 → v2 {#migration-auth-v1-v2}

:::caution{title="设计 RFC"}
此迁移方案配套[认证与授权](../../auth/index.md)中记录的规划授权技术栈。统一权限引擎、`pv` 声明以及 RLS 桥接器均为目标形态——并非当前 Omnitron 构建实际已发布的功能。请将以下步骤视为交付给采用该技术栈的平台团队的升级契约。
:::

Auth 接口新增了统一权限引擎、装饰器外观（façade）、单用户权限覆盖、实时 `permVer` 传播以及更严格的 RLS 分层。传输层 JWT 结构新增了一个声明（`pv`）；其余所有变更均向后兼容或可通过 codemod 自动迁移。

本页列出了现有应用从统一前接口升级时的调用点变更。

## 速览 {#tldr}

| 变更前 | 变更后 |
|-----------------------------------------------------------------|------------------------------------------------------------------------------------|
| `@Public({auth:{roles:['admin','superadmin'], permissions:['admin.users.ban']}})` | `@RequirePlatformPermission('admin.users.ban', { roles: ['admin','superadmin'] })` |
| `@Public({auth:{permissions:['admin.users.list']}})`             | `@RequirePlatformPermission('admin.users.list')`                                   |
| 服务方法 `this.requirePermission(actor, orgId, 'shops.create')` | （逐步迁移为）在 RPC 上使用 `@RequireOrgPermission('org.shops.create')`；保留服务层守卫作为纵深防御 |
| 前端 `user.platformRole === 'admin'`                          | `usePermission('admin.x.y')` / `<PermissionGuard permission="admin.x.y">`           |
| 前端 `<RoleGuard roles={['admin','superadmin']}>`            | `<PermissionGuard anyOf={['admin.users.list', 'admin.audit.view', …]}>`             |
| 在三个文件中内联定义 `ADMIN_ROLES = ['admin','superadmin']`     | `import { ADMIN_ROLES, isAdminRole } from 'src/auth/admin-roles'`                   |

## 权限字符串 {#permission-strings}

权限键名保持不变，但集合有所扩展（新增条目：`admin.users.permissions`、`admin.orgs.*`、`admin.security.impersonate` 以及完整的 `org.*` 注册表）；旧键名仍然有效。匹配器现已在所有作用域保持一致——通配符（`admin.*`）与层级前缀授权（`admin.users` 自动授予 `admin.users.ban`）在平台作用域与组织作用域下的行为完全相同。

## 装饰器外观 {#decorator-façades}

`@RequirePlatformPermission` 和 `@RequireOrgPermission` 装饰器会编译为：

| 装饰器 | 底层实现 |
|-----------------------------------------------|--------------------------------------------------------------|
| `@RequirePlatformPermission(p)`               | `@Public({auth:{permissions:[p]}})`                          |
| `@RequirePlatformPermission(p, { roles })`    | `@Public({auth:{permissions:[p], roles}})`                   |
| `@RequireOrgPermission(p)`                    | `@Public({auth:{policies:[org-permission:p:default]}})`      |
| `@RequireOrgPermission(p, { argIndex, field })` | `@Public({auth:{policies:[org-permission:p:argIdx.field]}})` |
| `@RequireAnyOrgPermission([a, b])`            | `@Public({auth:{policies:[org-permission:any:a,b:default]}})` |
| `@RequirePlatformOrOrgPermission(plat, org)`  | 逻辑或组合（platform || org） |

迁移过程非常机械。预置的 codemod（位于 `scripts/migrate-auth-decorators.mjs`）可处理这两种形式——或者直接搜索 `@Public({ auth: { ` 并手动改写；其中平台变体最为常见。

## `permVer` JWT 声明 {#permver-jwt-claim}

访问令牌新增了一个声明：

```ts
{
  sub: '<userId>',
  roles: [...],
  permissions: [...],
  pv: 7,                  // ← NEW. Snapshot of user's permission-version counter at mint time.
  // ... existing claims
}
```

不校验 `pv` 的验证器可继续正常工作，该字段会被忽略。使用 `@yourorg/auth-utils` 中 `createRlsInvocationWrapper` 的验证器在传入 `permVerRedis` 客户端后，即可开箱即用地获得 `pv` 强制校验。

客户端处理程序应将 `PERMISSION_VERSION_STALE` (401) 视为与 `TOKEN_EXPIRED` 相同——触发刷新流程并重试调用。规范实现只需在 Netron RPC 包装器现有的 401 刷新重试逻辑中新增三行代码。

## 单用户权限覆盖 {#per-user-permission-overrides}

全新接口；现有应用无需执行迁移——接入权限覆盖纯属增量操作。相关组件包括：

- 数据库：`users.customPermissions: jsonb`（迁移 045）。
- 服务：`UserPermissionService.{grant, revoke, replaceAll, list}`。
- RPC：`UsersService` 上的 `adminListUserPermissions` / `adminGrantUserPermission` / `adminRevokeUserPermission` / `adminSetUserPermissions`，受 `admin.users.permissions` 权限控制。
- 通过 `EmployeePermissionService` 在 `employees.customPermissions` 上提供相同的组织作用域形态。

运行时机制参见[单用户权限覆盖](../../auth/overrides.md)。

## RLS 插件拆分 {#rls-plugin-split}

修复前单一的 `rlsPlugin({ allowUnfilteredQueries: true, requireContext: false })` 现拆分为两个插件实例：

```ts
const strict = rlsPlugin({ schema, bypassRoles: ['superadmin'], requireContext: true,  allowUnfilteredQueries: false });
const permissive = rlsPlugin({ schema, bypassRoles: ['superadmin'], requireContext: false, allowUnfilteredQueries: true });

for (const t of STRICT_RLS_TABLES) registerTablePlugins(t, [...existing, strict]);
for (const t of PERMISSIVE_RLS_TABLES) registerTablePlugins(t, [...existing, permissive]);
```

如果你的应用中有后台工作进程或脚本在没有已认证上下文的情况下访问 STRICT 表（`audit_logs`、`platform_roles`、`users`、`user_sessions`、`organization_roles`），它们必须进入 `'system'` 角色上下文——此前因缺少上下文而静默绕过的行为已不复存在。

关于桥接契约及 `'system'` 逃生舱，参见 [RLS 桥接器](../../auth/rls-bridge.md)。

## 前端 {#frontend}

展示层守卫拆分为两个原语：

```tsx
// Capability-based (preferred for new surfaces)
<PermissionGuard permission="admin.users.ban">…</PermissionGuard>

// Any-of (for routes accessible to multiple roles via different perms)
<PermissionGuard anyOf={['admin.users.list', 'admin.audit.view']}>…</PermissionGuard>

// Role-set (kept for the rare legitimate role-set semantics)
<RoleGuard roles={['admin', 'superadmin']}>…</RoleGuard>
```

`/admin` 分区的守卫是最具影响力的迁移点——此前使用硬编码的 `['admin','superadmin']` 角色集将 `moderator` 和 `security` 拒之门外；现在通过带有通用管理员权限 `anyOf` 的 `PermissionGuard`，向至少拥有一项管理员能力的每个层级开放该分区。

## DTO —— 移除的行动者字段 {#dtos--removed-actor-fields}

所有 `admin*` RPC DTO 均移除了 `adminId: string` 字段。`getProfile` / `getProfileByUsername` / `getFollowers` / `getFollowing` 上的 `viewerId` 亦是如此。服务端会通过 `actorId()` 从已验证的 JWT 中推导行动者（actor）——客户端不再能声称以其他管理员身份行事。

如果你的客户端曾发送这些字段，新的 DTO 会在 zod 边界处拒绝请求；只需从调用中删除该字段即可。

## 快速健全性检查 {#quick-sanity-check}

升级完成后，每个后端服务应满足：

1. 通过 omnitron 无错误启动。
2. 在 `/health` 端点返回 `HTTP 200`。
3. 在首次已认证调用时记录日志：正常路径不输出该日志，若 Redis 不可达则输出 `auth.session.fail_open`（即 MED-2 遥测标签）。

角色变更后立即收到 `PERMISSION_VERSION_STALE` (401) 已成为新的正常行为——客户端刷新令牌流程会透明地处理该情况。
