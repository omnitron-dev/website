---
id: "zh/auth/access-policy"
slug: "/zh/docs/auth/access-policy"
title: "共享访问策略"
description: "供签发方、服务端和界面共享的小巧、可移植的角色与权限方案。"
locale: "zh"
canonicalId: "auth/access-policy"
canonicalSha256: "b823d8583659c913"
---

# 共享访问策略 {#shared-access-policy}

`@omnitron-dev/access` 是已实现的无依赖策略核心，可运行在浏览器、服务端和 Worker 环境中。你可以使用自己的角色词汇表和权限目录，也可以导入可选的平台预设。身份认证、持久化、资源归属和基础设施仍保持为独立选择。

从 [Omnitron 软件包注册表](../getting-started/package-registry.md) 安装：

```bash
pnpm add @omnitron-dev/access
```

## 按需精确选择 {#choose-exactly-what-you-need}

| 入口点 | 包含内容 |
| --- | --- |
| `@omnitron-dev/access` | 角色工厂与权限原语 |
| `@omnitron-dev/access/roles` | `createRoleHierarchy`、`RoleDefinition`、`RoleHierarchy` |
| `@omnitron-dev/access/permissions` | 匹配、编译校验、目录辅助函数及类型 |
| `@omnitron-dev/access/platform` | 可选的 `user` → `superadmin` 预设 |
| `@omnitron-dev/access/session-policy` | `evaluateSessionPolicy`、`SessionPolicy`、`SessionFacts`、`SessionPolicyDecision` |
| `@omnitron-dev/titan-auth/access` | 面向核心与平台预设的兼容门面 |

该包提供 ESM 格式及声明文件，并声明了 `sideEffects: false`。它不导入任何 Node 内置模块、JWT 库、Titan 容器、React 或网络客户端。细粒度子路径导入和根路径命名导入均支持 tree shaking。导入权限辅助函数不会构建平台层级结构。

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

级别（rank）和继承（inheritance）解决不同的问题。`level` 用于规定可见性、管理与分配顺序；`inherits` 用于显式叠加能力。审核员的级别高于作者，但并不继承作者权限；同级别的研究员与客户角色也可以保持彼此独立。继承关系必须无环；未知父角色、无效级别以及空定义都会在构造阶段失败。

定义会在构造时进行复制，展开结果也会预先计算。返回的数组无法修改策略本身。各个独立应用可以复用相同的角色名称，无需全局配置或共享状态。

| 操作 | 契约 |
| --- | --- |
| `rolePriority(role)` | 已知级别；未知、null 或 undefined 时返回 `-1` |
| `effectiveLevel(roles)` | 已识别的最高级别；不存在时返回 `-1` |
| `canSeeRole(actorRoles, targetRole)` | 目标角色已知且级别不高于操作者级别 |
| `canModerateRole(actorRoles, targetRole)` | 目标角色已知且级别严格低于操作者级别 |
| `visibleRolesFor(actorRoles, candidates)` | 按可见性过滤候选角色 |
| `assignableRolesFor(actorRoles, candidates, currentRole?)` | 级别允许范围内已知且可分配的候选角色；排除传入的当前角色 |
| `expandRoles(role)` / `expandRoleSet(roles)` | 稳定且去重的继承展开结果 |
| `priorities` | 已冻结、无原型的查找表，适用于 SQL 生成等适配器 |

未知角色永远不会成为可见性检查、管理或分配的目标。展开操作会为使用独立角色的应用保留未知声明；仅保留字符串本身并不代表授予其权限。在调用策略前务必先对主体进行身份认证，并对照你的权限目录校验持久化的授权记录。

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

`PermissionDefinition<Scope>` 会保留应用自身的作用域词汇表。`domain`、`category`、`label`、`description` 和 `risk` 用于支持管理界面，不会改变匹配行为。在校验新授权之前，请先将目录限定到相关作用域。校验器接受 `*`，因此谁可以委派该通配符需要单独强制控制。

## 显式选择匹配语义 {#select-matching-semantics-explicitly}

| 授予权限 → 所需权限 | `explicit` | `hierarchical`（默认） |
| --- | --- | --- |
| `documents.read` → `documents.read` | true | true |
| `documents` → `documents.read` | false | true |
| `documents.*` → `documents.read` | true | true |
| `documents.*` → `documents` | false | false |
| `documents.*` → `documents.` | true（传输兼容性） | false |
| `document` → `documents.read` | false | false |
| `research` → `research:read` | false | false |
| `*` → 任意键 | true | true |

点号用于定义层级；冒号属于普通字面字符。这里没有通用的 glob 或正则表达式语法。只有完整的 `*` 和后缀 `.*` 具有通配符含义。应用目录中应优先使用经过校验的非空具体权限键。

`permissionGrants` 用于比较单条授权。`hasPermission` 会扫描列表以查找单个所需权限键。`createPermissionChecker` 会一次性为授权建立快照，使用精确的 Set 查找并按点号边界探测所需的权限键，因此重复检查时无需遍历全部授权。变更主体或授权后应重建检查器；切勿跨请求保留全局检查器。

`hasAllPermissions` 和 `hasAnyPermission` 会在每次调用时编译一次。空需求列表满足 all-of 检查，而 any-of 检查则返回失败。`resolvePermissions` 按目录顺序返回已识别的有效权限键。`expandWildcards` 是一个兼容辅助函数：它会展开通配符，但原样保留具体的授权项（包括未注册的授权项）。

## 组合身份认证与权限执行 {#compose-authentication-and-enforcement}

- 对于不透明会话（opaque session），从会话适配器加载账户与授权，然后评估纯策略即可，无需使用 JWT 和 Titan Auth。
- 使用[共享会话预设](../titan/modules/shared-session.md)时，传入 `roleExpander: rolePolicy.expandRoleSet`。在令牌签发与验证阶段使用同一份定义，并将签发方、会话命名空间与吊销策略保留在身份认证适配器中。
- 配合 Netron 的 `@Auth` 门控使用时，权限匹配保持**显式**模式。其现有辅助函数现在会委托给该核心，但不会改变这一传输契约。
- 在 UI 中，使用同一份目录和匹配器来决定展示哪些操作。所有变更操作仍必须由服务端根据当前权限做出最终裁决。

在分配角色前，检查操作者是否有权管理目标用户的当前角色，对照允许的选项校验请求的角色，并强制执行自编辑和租户规则。仅靠下拉框的可选项本身并不能作为访问门控。对于 SQL 过滤，在比较级别之前必须先拒绝未知的目标级别：仅判断 `-1 <= 3` 会错误地暴露未知角色。策略查询失败时应拒绝访问；空的排除列表等同于无限制授权。

服务身份独立于人类用户的角色级别。名为 `service_role` 的声明本身既不能证明机器身份，也不能绕过资源策略；只有可信的身份认证边界才能确立该身份。

## 评估会话策略约束 {#evaluate-session-policy}

使用 `@omnitron-dev/access/session-policy` 对已完成身份认证的会话强制执行与传输和存储无关的约束：

```typescript
import {
  evaluateSessionPolicy,
  type SessionPolicy,
  type SessionFacts,
} from '@omnitron-dev/access/session-policy';

const policy: SessionPolicy = {
  requireMfa: true,
  maxSessionDuration: 480, // absolute age in minutes; token refresh does not reset it
  timeWindows: [
    { days: [1, 2, 3, 4, 5], startHour: 8, endHour: 20, timezone: 'UTC' },
  ],
};

const facts: SessionFacts = {
  hasMfa: true,
  createdAt: Date.now() - 60_000,
};

const decision = evaluateSessionPolicy(policy, facts);
// { allowed: true } or { allowed: false, reason: 'invalid_policy' | 'mfa_required' | 'session_expired' | 'outside_time_window' }
```

当出现未知键、无效时长、格式错误的时间窗口（最多支持 64 个窗口，需使用有效的 IANA 时区名称）或位于未来的 `createdAt` 时间戳（只要设置了 `maxSessionDuration` 就会检查）时，`evaluateSessionPolicy` 会以失效关闭（fail closed）方式拒绝通过。跨夜时间窗口（`startHour > endHour`）会在对应窗口的时区下，从所列每一天的 `startHour` 持续到次日的 `endHour`。显式传入 `null` 表示允许该会话且不附加额外约束。

## 可选平台预设与迁移 {#optional-platform-preset-and-migration}

该预设导出 `PLATFORM_ROLES`、`PlatformRole`、`ROLE_PRIORITY`、`rolePriority`、`effectiveLevel`、`canSeeUserWithRole`、`canModerateUserWithRole`、`visibleRolesFor`、`assignableRolesFor`、`expandRoles` 和 `expandRoleSet`。

其角色级别为 `user: 0`、`moderator: 1`、`security: 2`、`admin: 3`、`superadmin: 4`。security 仅继承 user；admin 结合了审核与安全能力。已退役的 `boss` 声明出于兼容性考虑会展开为 `user`，但不具备独立级别或可分配性。未知声明在展开时会原样透传，但不会成为可分配的平台角色。

现有的 `titan-auth/access` 导入方式仍然受支持。新的共享 UI/服务端策略应直接导入 `access/permissions` 以及 `access/roles` 或 `access/platform`。此次最关键的收紧之处在于未知目标角色会被直接拒绝。现有合法平台角色与权限模式的行为保持不变。迁移时请明确区分并保留 Netron 的显式模式与应用的层级模式。

## 验证与构建预算 {#verification-and-build-budget}

在源码工作区中运行 `pnpm --filter @omnitron-dev/access test` 和 `pnpm --filter @omnitron-dev/access check:bundle`。打包检查会编译浏览器 ESM 产物，拒绝外部运行时模块及非预期的角色预设，并对每个受测入口强制执行 8 KiB 压缩后体积上限。使用 esbuild 0.28.2 时，permission-checker 测试夹具的体积为压缩后 328 字节 / gzip 后 242 字节；role-factory 夹具为 1,651 / 797 字节。这些只是独立测试夹具的数据，不代表实际应用包体积或延迟测量结果。

回归测试套件覆盖了独立层级结构、循环依赖、原型形状的名称、未知角色、不可变快照，以及两种模式下编译匹配与单条授权匹配之间的穷举一致性。使用方测试还必须覆盖租户归属、令牌/会话吊销以及数据库层面的强制执行。
