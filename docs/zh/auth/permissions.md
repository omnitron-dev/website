---
sidebar_position: 1
id: "zh/auth/permissions"
slug: "/zh/docs/auth/permissions"
title: "权限"
description: "了解权限模式在共享访问核心中的匹配方式，以及应用程序需要在何处强制执行匹配结果。"
locale: "zh"
canonicalId: "auth/permissions"
canonicalSha256: "1daaac829243e36b"
---

# 权限 {#permissions}

权限匹配实现于[共享访问核心](./access-policy.md)中。Netron 的 `@Auth({ permissions })` 使用**显式**匹配。应用策略可以选择**层级**匹配，这也是 `access/permissions` 的默认模式。本页示例描述的是传输层门控与应用目录；supervisor 的操作员角色仍遵循独立策略。

## 语法 {#grammar}

```
<scope>.<resource>[.<action>][.<sub>]
```

| 词元        | 示例                                      | 说明                                          |
|-------------|-------------------------------------------|-----------------------------------------------|
| `scope`     | `admin`、`site`、`commerce`、`org`        | 顶级域                                        |
| `resource`  | `users`、`shops`、`employees`             | 作用域内的实体                                |
| `action`    | `list`、`view`、`create`、`edit`、`delete`| 对资源执行的操作动词                          |
| `sub`       | `own`、`assigned`                         | 可选细分限定（例如 `posts.edit.own`）         |

应用所属注册表中的示例键名：

```
admin.users.list
admin.users.ban
admin.users.permissions
admin.orgs.recovery
site.posts.edit.own
org.shops.create
org.employees.invite
```

## 通配符 {#wildcards}

授予通配符即授权所有匹配该前缀的权限键。

| 已授予权限           | 授权范围                                                            |
|----------------------|---------------------------------------------------------------------|
| `*`                  | 所有作用域中的全部权限（保留给 owner 角色）                         |
| `admin.*`            | 所有以 `admin.` 开头的权限键（`admin.users.list`、`admin.users.ban` 等） |
| `admin.users.*`      | `admin.users.list`、`admin.users.ban` 等                            |

末尾的 `.*` 是显式的（也是唯一的）通配符形式：已授予条目必须以 `.*` 结尾，前缀展开才会生效。在**显式模式**下，不带星号的裸前缀（`admin.users`）**仅**授权精确匹配的 `admin.users` 键本身——不会隐式授予其下方的子键。当你的意图是“此路径下的所有权限”时，请明确写出 `.*`。

## 组合 {#composition}

在 `@Auth({permissions})` 中列出两个权限的方法默认要求*同时具备这两个权限*：

```ts
@Auth({ permissions: ['admin.orders.view', 'admin.users.view'] })
```

若要实现*满足其一即可*的语义，请在 `PolicyEngine` 上注册 `BuiltInPolicies.requireAnyPermission`，并通过其生成的名称进行引用。`@Auth` 的 `policies` 字段接收策略**名称字符串**（或由这些名称组成的 `{ all } / { any }` / `and|or|not` 表达式），绝不直接传入内联策略对象：

```ts
// bootstrap
policyEngine.registerPolicy(
  BuiltInPolicies.requireAnyPermission(['admin.orders.view', 'admin.users.view']),
);

// service — the factory names itself `permission:any:admin.orders.view,admin.users.view`
@Auth({ policies: ['permission:any:admin.orders.view,admin.users.view'] })
```

有关更丰富的组合方式（and / or / not、时段限制、MFA 门控），请参阅 [ABAC 条件](./abac-conditions.md)。

## 匹配器 {#matcher}

在以下情况中，`permissionMatches(granted, required)` 返回 true：

1. `granted === '*'`（全量通配符）
2. `granted === required`（精确匹配）
3. `granted` 以 `.*` 结尾，且 `required` 以该前缀开头（例如 `admin.users.*` 覆盖 `admin.users.ban`）

```ts
permissionMatches('admin.*', 'admin.users.ban')          // true
permissionMatches('admin.users.*', 'admin.users.ban')    // true
permissionMatches('admin.users', 'admin.users.ban')      // false (no trailing .*)
permissionMatches('admin.users.list', 'admin.users.ban') // false
permissionMatches('admin.*', 'site.posts.create')        // false
```

该匹配器位于[`@omnitron-dev/titan/netron/auth`](../titan/netron/authentication.md)（`netron/auth/utils.ts`）中。`hasPermission(grantedPermissions, required)` 会将其应用于已授予权限集合（只要集合中任意条目覆盖 `required`，即返回 true）。`@Auth({ permissions })` 要求满足所列的**全部**权限，且每个权限都会通过该匹配器进行解析。

## 作用域 {#scopes}

:::caution{title="应用自有模式"}
`@omnitron-dev/access` 和 `@omnitron-dev/titan` 提供了权限匹配器（`permissionMatches`、`hasPermission`、`isValidPermissionKey`）以及 Netron 的 `@Auth({ permissions, policies })` 门控。特定于作用域的装饰器（`@RequirePlatformPermission`、`@RequireOrgPermission`）、角色表以及目录常量（`PLATFORM_PERMISSIONS`）均属于你在这些原语之上自行定义的**应用层模式**——它们并非预打包的导出项。
:::

常见多租户布局会定义两个应用作用域，二者共享相同的匹配器、注册表结构和覆盖机制，仅在各自授权的存储位置上有所不同：

| 作用域      | 典型应用存储位置                                    | 自定义装饰器示例                 |
|-------------|-----------------------------------------------------|----------------------------------|
| `platform`  | `users.platformRole` + `users.customPermissions`    | `@RequirePlatformPermission(p)`  |
| `org`       | `employees.roleIds[]` + `employees.customPermissions` | `@RequireOrgPermission(p)`     |

在应用中实现组织（org）作用域装饰器时，建议让其接受一个 `OrgIdResolver`，从而使单个权限键能够限定到从调用参数中提取出的组织范围：

```ts
// Example application-defined decorators (not built-in exports):
@RequireOrgPermission('org.shops.create')                          // default: args[0].organizationId
@RequireOrgPermission('org.shops.update', { argIndex: 0, field: 'orgId' })
@RequireOrgPermission('org.disputes.respond', (args) => args[0].dispute.organizationId)
```

## 校验 {#validation}

使用 `@omnitron-dev/access/permissions` 中的 `isValidPermissionKey`，对照应用自身的权限目录校验应用角色变更中所引用的每一个权限键：

```ts
import { isValidPermissionKey } from '@omnitron-dev/access/permissions';

isValidPermissionKey('admin.users.ban', APP_PERMISSIONS) // true
isValidPermissionKey('admin.users.*',   APP_PERMISSIONS) // true (wildcard, at least one key under it)
isValidPermissionKey('admin.users.lban', APP_PERMISSIONS) // false — typo refused
```

一旦发现任何未知键，应在应用服务中拒绝整个角色创建或角色更新变更——权限目录是唯一可信数据源，这样可以确保拼写错误绝不会被持久化。

## 另请参阅 {#see-also}

- [按用户覆盖](./overrides.md) — 在不提升用户角色的情况下为单个用户追加授权。
- [ABAC 条件](./abac-conditions.md) — 非权限门控（时间窗口、MFA、IP）。
- [心智模型](./mental-model.md) — 各层如何组合协作。
