---
sidebar_position: 2
id: "zh/auth/overrides"
slug: "/zh/docs/auth/overrides"
title: "用户级权限覆盖"
description: "在角色默认权限之外授予或拒绝单条权限的设计方案。"
locale: "zh"
canonicalId: "auth/overrides"
canonicalSha256: "ec1dfd6e8b4ff9d0"
---

# 用户级权限覆盖 {#per-user-overrides}

:::caution{title="设计 RFC"}
在角色默认权限之上叠加用户级权限覆盖是规划中的授权技术栈的一部分。当前的 Omnitron 仅存储 `(user, role)`；下文的覆盖表和合并规则为目标设计。
:::

用户的**有效权限集**是以下两项的并集：

1. 其所持有的每个角色的默认权限，以及
2. 直接授予其的任何**自定义权限**。

覆盖层是严格增量式的——覆盖只能添加；若要移除源自角色的权限，请更改用户的角色，而不是否定单条权限项。这使得“解析”路径保持为单一的集合并集运算，不会产生意外的减法语义。

## 为什么需要权限覆盖 {#why-overrides-exist}

如果没有权限覆盖，要向某位审核员授予单条额外能力（例如 `admin.security.alerts`），唯一的方法就是将其提升至 `security` 层级，而该层级会附带完整的 `admin.security.*` 权限集合。权限覆盖可以在不产生副作用的情况下表达更精确的授权意图。

## 两种作用域，相同结构 {#two-scopes-identical-shape}

| 作用域 | 存储列 | 服务 |
|--------|--------|------|
| 平台 | `users.customPermissions: string[]` | `UserPermissionService` |
| 组织 | `employees.customPermissions: string[]` | `EmployeePermissionService` |

每个服务都暴露相同的三个操作：

```ts
service.grant(targetId, permission, actorId)
service.revoke(targetId, permission, actorId)
service.replaceAll(targetId, permissions, actorId)
```

每次变更操作都会原子性地完成三件事：

1. 根据规范注册表（`isValidPlatformPermission` / `isValidOrgPermission`）**校验**权限键。拼写错误将被拒绝。
2. **写入一条审计日志记录**（`actorType: 'admin'`、`targetType: 'user'|'employee'`、`details: { permission }`）。
3. **递增目标对象的权限版本号**，使其持有的所有活跃访问令牌在下次请求时失效，从而触发刷新流程重新签发包含最新权限集的令牌。

## 权限解析 {#resolution}

`auth.service.signin` / `refresh` 会同时读取源自角色的权限集与权限覆盖，并将两者的并集写入 JWT：

```ts
const rolePerms = await rbacService.resolvePermissions(user.platformRole);
const overrides = parseUserOverrides(user.customPermissions);
const effective = rbacService.resolveEffectivePermissions(
  user.platformRole,
  overrides,
  rolePerms,
);
const accessToken = await createAccessToken(user.id, user.platformRole, effective, …);
```

在组织作用域中，同样通过 `DynamicPolicyService.loadPermissions` 应用相同的结构。

## 实时传播 {#live-propagation}

每次授予或撤销操作都会触发 `AuthService.bumpPermissionVersion(userId)`，使 Redis 中的 `omni:perm-v:{userId}` 计数器自增。在每次经过身份验证的调用中，调用包装器（[RLS 桥接 → permVer 强制校验](./rls-bridge.md)）都会将 JWT 中的 `pv` 声明与实时计数器进行比较：

- 相等 → 请求继续执行。
- 令牌快照较旧 → 返回 `PERMISSION_VERSION_STALE`（401）。客户端刷新令牌流程会签发包含最新权限集的新 JWT，原请求将自动重试，无需重新登录。

传播延迟窗口最多不超过一次 RPC 往返时间。

## 管理员 RPC 接口 {#admin-rpc-surface}

平台侧端点位于 `UsersService` 上，并受 `admin.users.permissions` 权限控制（该权限在注册表中声明为 `critical`——通用 `admin` 角色默认不会包含它，需由运维人员显式授予）：

```
adminListUserPermissions({ userId }): { permissions: string[] }
adminGrantUserPermission({ userId, permission })
adminRevokeUserPermission({ userId, permission })
adminSetUserPermissions({ userId, permissions: string[] })
```

组织侧端点位于 `Organizations` 上，并使用与角色分配相同的 `org.roles.assign` 权限（在组织内部，员工级权限覆盖与角色分配属于同一权限控制面）：

```
grantEmployeePermission({ employeeId, permission })
revokeEmployeePermission({ employeeId, permission })
setEmployeePermissions({ employeeId, permissions: string[] })
```

## 另请参阅 {#see-also}

- [权限系统](./permissions.md) — 注册表、语法与匹配器。
- [RLS 桥接](./rls-bridge.md) — permVer 计数器与调用包装器。
- [审计日志](./audit-trail.md) — 每次变更操作写入的内容。
