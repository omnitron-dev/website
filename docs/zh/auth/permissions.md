---
sidebar_position: 1
id: "zh/auth/permissions"
slug: "/zh/docs/auth/permissions"
title: "权限"
description: "了解共享访问核心如何匹配权限模式，以及应用程序必须在何处强制执行匹配结果。"
locale: "zh"
canonicalId: "auth/permissions"
canonicalSha256: "371150379e38a1c6"
---

# 权限 {#permissions}

权限匹配在[共享访问核心](./access-policy.md)中实现。
Netron 的 `@Auth({ permissions })` 使用**显式**匹配。应用策略可以选择**层级**匹配，这也是 `access/permissions` 的默认模式。
本页中的示例描述了传输网关和应用目录；
supervisor 的操作员角色仍为独立策略。

## 语法 {#grammar}

```
<scope>.<resource>[.<action>][.<sub>]
```

| 标识（Token） | 示例                                       | 说明                                          |
|---------------|--------------------------------------------|-----------------------------------------------|
| `scope`       | `admin`, `site`, `commerce`, `org`         | 顶级作用域                                    |
| `resource`    | `users`, `shops`, `employees`              | 作用域内的实体                                |
| `action`      | `list`, `view`, `create`, `edit`, `delete` | 作用于资源的动词                              |
| `sub`         | `own`, `assigned`                          | 可选的细化限定（例如 `posts.edit.own`）       |

应用程序自有注册表的权限键示例：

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

授予通配符即会授权所有匹配该前缀的权限键。

| 已授予          | 授权范围                                                                  |
|-----------------|---------------------------------------------------------------------------|
| `*`             | 所有作用域中的全部权限（保留给所有者角色）                                |
| `admin.*`       | 所有以 `admin.` 开头的权限键（`admin.users.list`、`admin.users.ban` 等） |
| `admin.users.*` | `admin.users.list`、`admin.users.ban` 等                                  |

末尾的 `.*` 是显式（也是唯一）的通配符形式：已授予的条目必须以 `.*` 结尾，前缀展开才会生效。在**显式模式**下，不带星号的纯前缀（`admin.users`）**仅**授权精确匹配的键 `admin.users`——不会隐式授予其下的子键。当你想表达“该层级下的所有权限”时，请明确写出 `.*`。

## 组合 {#composition}

在 `@Auth({permissions})` 中列出两个权限的方法默认要求**同时具备**这两项权限：

```ts
@Auth({ permissions: ['admin.orders.view', 'admin.users.view'] })
```

若需*任一满足*语义，请在 `PolicyEngine` 上注册 `BuiltInPolicies.requireAnyPermission`，并通过其生成的名称进行引用。`@Auth` 的 `policies` 字段接收策略**名称字符串**（或由其构成的 `{ all } / { any }` / `and|or|not` 表达式），绝不能传入内联策略对象：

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

当满足以下任一条件时，`permissionMatches(granted, required)` 返回 true：

1. `granted === '*'`（全通配符）
2. `granted === required`（精确匹配）
3. `granted` 以 `.*` 结尾且 `required` 以该前缀开头（例如 `admin.users.*` 覆盖 `admin.users.ban`）

```ts
permissionMatches('admin.*', 'admin.users.ban')          // true
permissionMatches('admin.users.*', 'admin.users.ban')    // true
permissionMatches('admin.users', 'admin.users.ban')      // false (no trailing .*)
permissionMatches('admin.users.list', 'admin.users.ban') // false
permissionMatches('admin.*', 'site.posts.create')        // false
```

该匹配器位于 [`@omnitron-dev/titan/netron/auth`](../titan/netron/authentication.md)（`netron/auth/utils.ts`）中。`hasPermission(grantedPermissions, required)` 会将其应用到已授予的权限集合上（只要任意一条已授予条目覆盖 `required` 即返回 true）。`@Auth({ permissions })` 要求具备列出的**全部**权限，且每项权限均通过该匹配器进行解析。

## 作用域 {#scopes}

系统开箱即用地提供了两种作用域；两者共享相同的匹配器、注册表结构和覆盖机制——唯一的区别在于权限授予的存储位置。

| 作用域     | 存储位置                                              | 装饰器                          |
|------------|-------------------------------------------------------|---------------------------------|
| `platform` | `users.platformRole` + `users.customPermissions`      | `@RequirePlatformPermission(p)` |
| `org`      | `employees.roleIds[]` + `employees.customPermissions` | `@RequireOrgPermission(p)`      |

org 作用域装饰器接受一个 `OrgIdResolver`，从而使单个权限能够应用于从调用参数中提取的特定组织：

```ts
@RequireOrgPermission('org.shops.create')                          // default: args[0].organizationId
@RequireOrgPermission('org.shops.update', { argIndex: 0, field: 'orgId' })
@RequireOrgPermission('org.disputes.respond', (args) => args[0].dispute.organizationId)
```

## 校验 {#validation}

角色定义中引用的每一个权限键都会在写入时根据注册表进行校验：

```ts
isValidPermissionKey('admin.users.ban', PLATFORM_PERMISSIONS) // true
isValidPermissionKey('admin.users.*',   PLATFORM_PERMISSIONS) // true (wildcard, at least one key under it)
isValidPermissionKey('admin.users.lban', PLATFORM_PERMISSIONS) // false — typo refused
```

只要存在任何未知权限键，`createRole` / `updateRole` 就会拒绝整个变更操作——注册表是唯一事实来源，拼写错误绝不会进入持久层。

## 另请参阅 {#see-also}

- [单用户覆盖](./overrides.md) — 无需提升用户角色即可为单个用户叠加授权。
- [ABAC 条件](./abac-conditions.md) — 非权限类门控（时间窗口、MFA、IP）。
- [心智模型](./mental-model.md) — 各层级如何组合。
