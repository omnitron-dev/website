---
id: "zh/auth/access-policy"
slug: "/zh/docs/auth/access-policy"
title: "共享访问策略"
description: "供签发方、服务端与界面共享的轻量、可移植角色与权限核心。"
locale: "zh"
canonicalId: "auth/access-policy"
canonicalSha256: "d0a2dde153e8d4b2"
---

# 共享访问策略 {#shared-access-policy}

`@omnitron-dev/access` 是已实现且零依赖的策略核心，可在浏览器、服务端及 Worker 环境中运行。您可以使用自定义的角色词汇表与权限目录，也可以导入可选的平台预设。身份认证、持久化、资源所有权及基础设施仍可独立选型。

从 [Omnitron 包注册表](../getting-started/package-registry.md) 安装：

```bash
pnpm add @omnitron-dev/access
```

## 按需精确选择导入项 {#choose-exactly-what-you-need}

| 入口点 | 包含内容 |
| --- | --- |
| `@omnitron-dev/access` | 角色工厂与权限原语 |
| `@omnitron-dev/access/roles` | `createRoleHierarchy`、`RoleDefinition`、`RoleHierarchy` |
| `@omnitron-dev/access/permissions` | 匹配、编译校验、目录辅助工具与类型 |
| `@omnitron-dev/access/platform` | 可选的 `user` → `superadmin` 预设 |
| `@omnitron-dev/access/session-policy` | `evaluateSessionPolicy`、`SessionPolicy`、`SessionFacts`、`SessionPolicyDecision` |
| `@omnitron-dev/titan-auth/access` | 面向核心与平台预设的兼容门面 |

该包提供带有 `sideEffects: false` 声明的 ESM 模块与类型声明文件，不导入任何 Node 内置模块、JWT 库、Titan 容器、React 或网络客户端。细粒度子路径导入和根入口的具名导入均支持 Tree-Shaking。导入权限辅助函数不会构造平台角色层级。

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

职级与继承解决的是不同的问题。`level` 用于排列可见性、管理权限与分配顺序；`inherits` 则显式叠加能力。审阅者（reviewer）的职级高于作者（author），但并不继承创作权限；同级的研究角色与客户角色也可以保持彼此独立。继承关系必须无环；未知父角色、无效职级以及空定义都会在构造阶段直接报错失败。

角色定义会被复制，继承展开也会预先计算。返回的数组无法修改策略本身。彼此独立的应用可以复用相同的角色名称，而无需全局配置或共享状态。

| 操作 | 契约说明 |
| --- | --- |
| `rolePriority(role)` | 返回已知职级；对于未知角色、null 或 undefined 返回 `-1` |
| `effectiveLevel(roles)` | 返回已识别的最高职级；若均不存在则返回 `-1` |
| `canSeeRole(actorRoles, targetRole)` | 已知目标角色且其职级低于或等于操作者职级 |
| `canModerateRole(actorRoles, targetRole)` | 已知目标角色且其职级严格低于操作者职级 |
| `visibleRolesFor(actorRoles, candidates)` | 按可见性过滤候选角色 |
| `assignableRolesFor(actorRoles, candidates, currentRole?)` | 职级范围内已知且可分配的候选角色；排除传入的当前角色 |
| `expandRoles(role)` / `expandRoleSet(roles)` | 稳定且去重的继承展开结果 |
| `priorities` | 供 SQL 生成等适配器使用的冻结、无原型查询映射表 |

未知角色绝不会成为可见性、管理或分配的目标。对于拥有独立角色体系的应用，继承展开会保留未知声明；但保留字符串本身并不代表授予其权限。在调用策略前请先对主体完成认证，并依据您的权限目录校验持久化保存的授权。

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

`PermissionDefinition<Scope>` 会保留应用自身的作用域词汇表。`domain`、`category`、`label`、`description` 与 `risk` 用于支撑管理界面展示，不会影响权限匹配逻辑。在校验新授权前，应先将权限目录限定到相关的作用域。校验器接受 `*`，因此必须单独管控谁有权限委派该通配符。

## 显式选择匹配语义 {#select-matching-semantics-explicitly}

| 授权 → 所需权限 | `explicit` | `hierarchical`（默认） |
| --- | --- | --- |
| `documents.read` → `documents.read` | true | true |
| `documents` → `documents.read` | false | true |
| `documents.*` → `documents.read` | true | true |
| `documents.*` → `documents` | false | false |
| `documents.*` → `documents.` | true（传输层兼容） | false |
| `document` → `documents.read` | false | false |
| `research` → `research:read` | false | false |
| `*` → 任意键 | true | true |

点号（`.`）用于划分层级，冒号（`:`）仅作为普通字面字符处理。这里没有通用的 glob 或正则表达式语法，仅完整的 `*` 与后缀 `.*` 具有通配符含义。应用目录中应优先使用经过校验的非空具体权限键。

`permissionGrants` 用于比对单条授权；`hasPermission` 会在授权列表中扫描查找单个所需权限键；`createPermissionChecker` 则一次性为授权创建快照，使用精确的 Set 查找并沿所需权限键的点号边界逐级探测。因此，重复校验时无需遍历全部授权。当主体或授权发生变化时应重建检查器，切勿跨请求持有全局检查器实例。

`hasAllPermissions` 与 `hasAnyPermission` 每次调用仅编译一次。当权限要求为空时，“全部满足”（all-of）判定通过，而“任一满足”（any-of）判定不通过。`resolvePermissions` 按目录顺序返回已识别的有效权限键。`expandWildcards` 是一个兼容辅助函数：它会展开通配符，但原样保留具体的授权条目，包括未在目录中注册的授权。

## 组合认证与策略执行 {#compose-authentication-and-enforcement}

- 若使用不透明会话（opaque session），从会话适配器加载账户与授权，再对纯策略进行求值，无需引入 JWT 与 Titan Auth。
- 若使用 [共享会话预设](../titan/modules/shared-session.md)，请传入 `roleExpander: rolePolicy.expandRoleSet`。在令牌签发与验证阶段使用同一份角色定义，并将签发方、会话命名空间及吊销策略保留在认证适配器中。
- 在 Netron 的 `@Auth` 门控中，权限匹配保持 **explicit**（显式）模式。其现有辅助函数现已委托给该核心实现，同时保持原有传输契约不变。
- 在前端界面中，使用相同的权限目录和匹配器来决定展示哪些操作；但每次变更操作仍需由服务端依据当前权限进行最终裁决。

在分配角色之前，请检查操作者是否有权管理目标用户当前的角色、依据允许的选项校验所请求的角色，并强制执行自编辑及租户规则。仅仅限制下拉菜单的选项并不能充当访问控制门控。在执行 SQL 过滤时，应在比较职级前先拒绝未知的目标职级：单独判断 `-1 <= 3` 会错误地暴露未知角色。当策略查找失败时，应拒绝访问；空的排除列表等同于无限制授权。

服务身份独立于人类用户的角色职级。名为 `service_role` 的声明本身既不能认证机器身份，也无法绕过资源策略；只有受信任的认证边界才能确立该身份。

## 评估会话策略约束 {#evaluate-session-policy}

使用 `@omnitron-dev/access/session-policy`，可以在已完成认证的会话上强制执行与传输和存储无关的约束条件：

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

当遇到未知键、无效时长、格式错误的时间窗口（最多支持 64 个窗口，须使用有效的 IANA 时区名称）或未来的 `createdAt` 时间戳时，`evaluateSessionPolicy` 会以默认拒绝（fail-closed）的方式处理。跨夜时间窗口（`startHour > endHour`）按该窗口所属时区计算，从所列每一天的 `startHour` 持续到次日的 `endHour`。显式传入 `null` 则允许该会话通过且不附加额外约束。

## 可选平台预设与迁移 {#optional-platform-preset-and-migration}

该预设导出了 `PLATFORM_ROLES`、`PlatformRole`、`ROLE_PRIORITY`、`rolePriority`、`effectiveLevel`、`canSeeUserWithRole`、`canModerateUserWithRole`、`visibleRolesFor`、`assignableRolesFor`、`expandRoles` 和 `expandRoleSet`。

其职级定义为 `user: 0`、`moderator: 1`、`security: 2`、`admin: 3`、`superadmin: 4`。安全角色（security）仅继承普通用户（user）；管理员（admin）则组合了管理与安全能力。已弃用的 `boss` 声明出于兼容目的会展开为 `user`，但不具备独立职级，也不可被分配。未知声明在展开过程中会直接透传，而不会成为可分配的平台角色。

现有的 `titan-auth/access` 导入方式仍受支持。新的界面/服务端共享策略应直接导入 `access/permissions`，并根据需要导入 `access/roles` 或 `access/platform`。此次调整最核心的收紧在于会直接拒绝未知的目标角色；现有有效的平台角色与权限模式则保持原有行为不变。在迁移时，请明确区分并保持 Netron 的显式模式与应用的层级模式。

## 验证与构建预算 {#verification-and-build-budget}

在源码工作区中运行 `pnpm --filter @omnitron-dev/access test` 与 `pnpm --filter @omnitron-dev/access check:bundle`。打包检查会编译浏览器 ESM 产物，拒绝外部运行时模块及非预期的角色预设，并对每个被测入口强制执行压缩后不超过 8 KiB 的体积预算。使用 esbuild 0.28.2 时，权限检查器测试夹具的体积为压缩后 328 字节 / gzip 242 字节；角色工厂测试夹具为 1,651 / 797 字节。以上均为隔离环境下的夹具测量值，并非实际应用的包体积或延迟指标。

回归测试套件覆盖了独立角色层级、循环继承、原型链形态的名称、未知角色、不可变快照，以及两种模式下编译匹配与单条授权匹配之间的穷举一致性。使用方的测试还必须覆盖租户归属权、令牌/会话吊销以及数据库层面的权限强制执行。
