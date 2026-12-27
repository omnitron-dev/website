---
id: "zh/auth/access-policy"
slug: "/zh/docs/auth/access-policy"
title: "共享访问策略"
description: "由签发方、服务端和界面共享的轻量、可移植角色与权限模型。"
locale: "zh"
canonicalId: "auth/access-policy"
canonicalSha256: "0fe572dc00beb837"
---

# 共享访问策略 {#shared-access-policy}

`@omnitron-dev/access` 是已实现的无依赖策略核心，可在浏览器、服务端和 Worker 中运行。你可以使用自己的角色词汇表和权限目录，也可以导入可选的平台预设。身份认证、持久化、资源所有权和基础设施仍保持为独立选择。

本指南基于当前源码工作区编写。对于已包含该包的仓库（registry）发布版本，可按常规方式安装：

```bash
pnpm add @omnitron-dev/access
```

在该版本发布之前，请从框架工作区构建并打包该包，然后将生成的归档文件添加到你的应用中并提交其 lockfile：

```bash
pnpm --filter @omnitron-dev/access build
pnpm --filter @omnitron-dev/access pack --pack-destination /tmp/access-package
# In the consuming application:
mkdir -p vendor
cp /tmp/access-package/omnitron-dev-access-0.3.1.tgz vendor/
pnpm add ./vendor/omnitron-dev-access-0.3.1.tgz
```

为了实现可复现的检出（checkout），可将归档文件复制到应用的 `vendor/` 目录并使用相对路径依赖 `file:vendor/...tgz`。框架工作区与已安装的仓库版本可能存在差异；在采用新的入口点之前，请先核实已安装包的 `exports`。

## 按需精确选择 {#choose-exactly-what-you-need}

| 入口点 | 包含内容 |
| --- | --- |
| `@omnitron-dev/access` | 角色工厂和权限原语 |
| `@omnitron-dev/access/roles` | `createRoleHierarchy`、`RoleDefinition`、`RoleHierarchy` |
| `@omnitron-dev/access/permissions` | 匹配、编译后校验、目录辅助函数与类型 |
| `@omnitron-dev/access/platform` | 可选的 `user` → `superadmin` 预设 |
| `@omnitron-dev/titan-auth/access` | 面向核心与平台预设的兼容门面（facade） |

该包提供 ESM 产物及声明文件，并声明了 `sideEffects: false`。它不导入任何 Node 内置模块、JWT 库、Titan 容器、React 或网络客户端。细粒度子路径导入和从根入口进行具名导入均支持 tree shaking。导入权限辅助函数不会构造平台角色层级。

## 定义角色策略 {#define-a-role-policy}

```ts
import { createRoleHierarchy } from '@omnitron-dev/access/roles';

export const rolePolicy = createRoleHierarchy({
  reader: { level: 0 },
  author: { level: 10, inherits: ['reader'] },
  reviewer: { level: 20, inherits: ['reader'] },
  editor: { level: 30, inherits: ['author', 'reviewer'] },
  owner: { level: 40, inherits: ['editor'], assignable: false },
});

rolePolicy.expandRoles('reviewer'); // ['reader', 'reviewer']
rolePolicy.canSeeRole(['editor'], 'editor'); // true: visible peers
rolePolicy.canModerateRole(['editor'], 'editor'); // false: strictly higher rank required
rolePolicy.assignableRolesFor(['owner'], ['reader', 'editor', 'owner']);
// ['reader', 'editor']; nonassignable roles stay out of selection lists
```

等级（rank）与继承（inheritance）解决不同的问题。`level` 决定可见性、管理权限和分配次序；`inherits` 显式累加能力。审阅者（reviewer）的等级高于作者（author），但并不继承作者权限。同等级的研究角色和客户角色可以保持相互独立。继承关系必须无环；未知的父级、无效的等级以及空定义都会在构造阶段失败。

定义会被复制，且继承展开结果会预先计算。返回的数组无法修改策略本身。相互独立的应用可以复用相同的角色名称，无需全局配置或共享状态。

| 操作 | 契约 |
| --- | --- |
| `rolePriority(role)` | 已知等级；对于未知值、null 或 undefined 返回 `-1` |
| `effectiveLevel(roles)` | 已识别的最高等级；若不存在则返回 `-1` |
| `canSeeRole(actorRoles, targetRole)` | 已知目标且等级不高于操作者等级 |
| `canModerateRole(actorRoles, targetRole)` | 已知目标且等级严格低于操作者等级 |
| `visibleRolesFor(actorRoles, candidates)` | 按可见性规则过滤候选角色 |
| `assignableRolesFor(actorRoles, candidates, currentRole?)` | 等级范围内的已知可分配候选角色；排除传入的当前角色 |
| `expandRoles(role)` / `expandRoleSet(roles)` | 稳定且去重的继承展开结果 |
| `priorities` | 冻结、无原型的查找表，适用于 SQL 生成等适配器 |

未知角色永远不会成为可见性、管理或分配的目标。展开操作会为拥有独立角色的应用保留未知声明（claim）；但保留字符串本身并不代表授予其权限。在调用策略前务必先对主体进行身份认证，并对照你的目录校验持久化保存的授权记录。

## 共享权限目录 {#share-a-permission-catalog}

```ts
import {
  definePermission, isValidPermissionKey, createPermissionChecker, resolvePermissions,
} from '@omnitron-dev/access/permissions';

export const catalog = [
  definePermission('workspace.documents.read', 'workspace', 'documents', 'content',
    'Read documents', 'Read documents in the current workspace'),
  definePermission('workspace.documents.edit', 'workspace', 'documents', 'content',
    'Edit documents', 'Change documents in the current workspace', 'high'),
];

isValidPermissionKey('workspace.documents.*', catalog); // true
const allows = createPermissionChecker(['workspace.documents.*'], 'explicit');
allows('workspace.documents.edit'); // true
resolvePermissions(['workspace.documents.*'], catalog, 'explicit');
// ['workspace.documents.read', 'workspace.documents.edit']
```

`PermissionDefinition<Scope>` 保留了应用的作用域（scope）词汇表。`domain`、`category`、`label`、`description` 和 `risk` 用于支撑管理界面，不会改变匹配行为。在校验新的授权前，请先将目录限定到对应的作用域。校验器接受 `*`，因此需要单独控制谁可以委托该权限。

## 显式选择匹配语义 {#select-matching-semantics-explicitly}

| 授权 → 所需权限 | `explicit` | `hierarchical`（默认） |
| --- | --- | --- |
| `documents.read` → `documents.read` | true | true |
| `documents` → `documents.read` | false | true |
| `documents.*` → `documents.read` | true | true |
| `documents.*` → `documents` | false | false |
| `documents.*` → `documents.` | true，用于传输层兼容性 | false |
| `document` → `documents.read` | false | false |
| `research` → `research:read` | false | false |
| `*` → 任意键 | true | true |

点号（`.`）用于定义层级结构，冒号仅作为普通字面字符处理。这里没有通用的 glob 或正则表达式语法。只有完整的 `*` 和后缀 `.*` 才具有通配符含义。应用目录中应优先使用经过校验的非空具体键名。

`permissionGrants` 用于比对单条授权。`hasPermission` 会扫描列表以检查单个所需权限键。`createPermissionChecker` 会对授权列表生成一次快照，使用精确的 Set 查找并按所需键的点号边界进行探测。因此，重复检查不会每次都扫描全部授权。变更主体或授权后请重新构建检查器；切勿跨请求保留全局检查器。

`hasAllPermissions` 和 `hasAnyPermission` 每次调用仅编译一次。空需求列表满足“全部满足（all-of）”条件，但不满足“任一满足（any-of）”条件。`resolvePermissions` 会按目录顺序返回已识别的有效权限键。`expandWildcards` 是一个兼容辅助函数：它会展开通配符，但原样保留具体的授权项（包括未在目录中注册的项）。

## 组合身份认证与策略执行 {#compose-authentication-and-enforcement}

- 若使用不透明会话（opaque session），从你的会话适配器加载账号与授权信息，然后评估纯策略即可，无需使用 JWT 和 Titan Auth。
- 若使用 [共享会话预设](../titan/modules/shared-session.md)，请传入 `roleExpander: rolePolicy.expandRoleSet`。在令牌签发和验证阶段使用同一份角色定义，并将签发方（issuer）、会话命名空间和吊销策略保留在认证适配器中。
- 在 Netron 的 `@Auth` 门控中，权限匹配保持 **explicit** 模式。其现有辅助函数现已委托给该核心库，同时不改变原有的传输层契约。
- 在 UI 中，使用相同的目录和匹配器来决定展示哪些操作。但每次变更操作仍须在服务端基于当前权限做出决策。

在分配角色之前，请检查操作者是否有权管理目标用户当前的角色，对照允许的选项校验所请求的角色，并强制执行自编辑（self-edit）与租户规则。仅靠下拉框的选项限制并不能充当访问门控。在进行 SQL 过滤时，应先拒绝未知的目标等级，再比较等级大小：单独使用 `-1 <= 3` 会错误地暴露未知角色。当策略查找失败时，应拒绝访问；空的排除列表等同于无限制授权。

服务身份独立于人类用户的角色等级。名为 `service_role` 的声明本身既不能完成机器身份认证，也不能绕过资源策略。只有可信的身份认证边界才能确立该身份。

## 可选平台预设与迁移 {#optional-platform-preset-and-migration}

该预设导出了 `PLATFORM_ROLES`、`PlatformRole`、`ROLE_PRIORITY`、`rolePriority`、`effectiveLevel`、`canSeeUserWithRole`、`canModerateUserWithRole`、`visibleRolesFor`、`assignableRolesFor`、`expandRoles` 和 `expandRoleSet`。

其等级定义为 `user: 0`、`moderator: 1`、`security: 2`、`admin: 3`、`superadmin: 4`。`security` 仅继承 `user`；`admin` 同时结合了审核（moderation）与安全（security）能力。已退役的 `boss` 声明出于兼容目的会展开为 `user`，但不具备独立等级或可分配性。未知声明在展开时会透传保留，但不会成为可分配的平台角色。

现有的 `titan-auth/access` 导入方式仍继续受支持。新的前后端共享策略应直接导入 `access/permissions` 以及 `access/roles` 或 `access/platform`。此次主要的行为收紧在于会拒绝未知的目标角色。现有有效的平台角色和权限模式保持原有行为不变。在迁移时，请注意明确区分 Netron 的 explicit 模式与应用的 hierarchical 模式。

## 验证与构建预算 {#verification-and-build-budget}

在源码工作区中运行 `pnpm --filter @omnitron-dev/access test` 和 `pnpm --filter @omnitron-dev/access check:bundle`。打包检查会编译浏览器 ESM 产物、拒绝外部运行时模块及非预期的角色预设，并对每个被测入口强制执行压缩后不超过 8 KiB 的体积预算。在 esbuild 0.28.2 下，权限检查器（permission-checker）测试固件压缩后为 328 字节 / gzip 后 242 字节；角色工厂（role-factory）测试固件为 1,651 / 797 字节。这些均为隔离的测试固件指标，并非完整应用的打包体积或延迟测量值。

回归测试套件覆盖了独立角色层级、循环继承、原型风格的名称（prototype-shaped names）、未知角色、不可变快照，以及两种模式下编译后匹配与单条授权匹配之间的穷举一致性。使用方测试还必须覆盖租户所有权、令牌/会话吊销以及数据库层面的策略执行。
