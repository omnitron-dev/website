---
sidebar_position: 5
id: "zh/auth/audit-trail"
slug: "/zh/docs/auth/audit-trail"
title: "审计追踪"
description: "用于记录谁授权了应用操作以及如何将其追溯至审计条目的设计方案。"
locale: "zh"
canonicalId: "auth/audit-trail"
canonicalSha256: "cf930197cb3c40dd"
---

# 审计追踪 {#audit-trail}

:::caution{title="设计 RFC"}
此处描述的结构化 `audit_logs` + 从 JWT 提取操作者的规范属于规划中的认证栈。当前的 Omnitron 仅将操作员活动输出到守护进程日志中；下方的类型化审计表和辅助函数均为参考设计。
:::

每一项与授权相关的变更都会写入平台的 `audit_logs` 表。审计追踪是平台的问责基础——没有它，在封闭、匿名的平台上就无法进行事后溯源重建。

## 结构 {#shape}

```ts
interface NewAuditLog {
  actorId?: string;          // user.id (always from JWT — never from request body)
  actorType: 'user' | 'organization' | 'system' | 'admin';
  action: string;            // dot-separated event name
  targetType?: string;       // 'user' | 'employee' | 'organization' | 'shop' | …
  targetId?: string;
  details?: Record<string, unknown>;
  userAgent?: string;
}
```

平台通过机制保护以下两条不变量：

1. **`actorId` 始终取自经过验证的 JWT**
   （`@yourorg/auth-utils` 中的 `actorId()` 辅助函数）。它绝不从请求 DTO 中读取。这堵住了操作者伪造类的漏洞（伪造 DTO，从而将他人的名字挂在你的操作名下）。
2. **`audit_logs` 表处于 STRICT RLS 层级**
   （`requireContext: true, allowUnfilteredQueries: false`）。未携带已认证上下文的原始 `sql\`SELECT …\`` 查询会被拒绝返回任何行——唯一合法的写入方是在真实 JWT 下运行的服务层代码路径，或 `'system'` 逃生通道（迁移脚本、工作进程）。

## 记录内容 {#what-gets-logged}

| 接口面 | 操作前缀 |
|-----------------------------------------------|------------------------------------------|
| 用户停用 / 封禁 / 角色变更 | `admin.user.statusChanged`, `admin.user.roleChanged` |
| 角色增删改查（平台级） | `admin.role.created`, `admin.role.updated`, `admin.role.deleted` |
| 按用户的平台权限覆盖 | `admin.user.permissionGranted`, `admin.user.permissionRevoked`, `admin.user.permissionsReplaced` |
| 按员工的组织权限覆盖 | `org.employee.permissionGranted`, `org.employee.permissionRevoked`, `org.employee.permissionsReplaced` |
| 强制转移组织所有权（管理员恢复） | `admin.org.ownership.forceTransferred` |
| 组织生命周期（审批 / 停用 / 封禁 / 认证） | `org.approved`, `org.suspended`, `org.banned`, `org.verificationUpdated` |
| 店铺审核管理 | `shop.approved`, `shop.suspended`, `shop.banned`, `commerce.shop.*` |
| 争议处理 | `dispute.moderatorAssigned`, `dispute.resolved` |
| 认证（针对用户的特权操作） | `auth.password.reset`, `auth.totp.disabled`, `auth.pgp.disabled`, `auth.sessions.revoked` |

每一个变更特权资源的管理端 RPC 方法，要么直接通过 `AuditLogRepository.log()` 写入，要么委托给执行此操作的服务（[按用户覆盖](./overrides.md)中的按权限服务即为标准模板）。

## 恢复与操作者捕获不变量 {#recovery--actor-capture-invariant}

管理员恢复接口（`OrganizationsService.forceTransferOwnership`）要求操作员提供 `reason`（至少 8 个字符），并将其连同执行恢复的管理员 ID 一并记录到审计日志中：

```ts
{
  actorId,                  // recovering admin (from JWT)
  actorType: 'admin',
  action: 'admin.org.ownership.forceTransferred',
  targetType: 'organization',
  targetId: orgId,
  details: { fromUserId, toUserId, reason },
}
```

同样的模式也适用于其他恢复类操作；该原因在 RPC-zod schema 层面强制校验，因此绝不会因约定俗成而变成可选项。

## 读取接口 {#read-surface}

管理后台界面通过 `Audit` RPC 服务进行读取：

- `/admin/audit` — 全局信息流，支持按 `action`、`targetType`、`targetId` 和日期范围过滤。
- 按用户 / 按组织的审计标签页 — 使用相同的查询，但作用域限定在对应实体。

读取路径本身受 `admin.audit.view` 权限门控，并受到 `audit_logs` 上 STRICT RLS 策略的双重保护：

```ts
audit_logs: {
  policies: [
    allow('read', (ctx) => hasPermission(ctx.auth.permissions ?? [], 'admin.audit.view'), { name: 'adminAuditRead' }),
    deny(['create', 'update', 'delete'], undefined, { name: 'systemOnlyWrite' }),
  ],
  skipFor: ['system'],
  defaultDeny: true,
}
```

`@kysera/rls` 中的 `deny(op, condition)` 会在条件为真时拦截操作；不传条件调用时则**始终**拒绝。结合 `skipFor: ['system']`，除 `'system'` 外的每个角色都会被拒绝执行写操作，因此审计条目只能通过经过授权的服务层路径写入——绝不能通过客户端直接发起的原始 INSERT 写入。

## 脱敏处理 {#redaction}

自由格式的 `details` 数据块会按原样写入。需遵守以下两条规则：

1. **绝不包含密码、密钥或令牌。**
   惯用的数据结构为 `{ field: 'password', changed: true }`——仅记录该字段发生了变更，而不记录其具体值。
2. **对于自由文本字段**（例如 `reason`），保留操作员输入时的原始内容。审计日志仅限平台管理员内部使用。

对历史条目进行批量脱敏清理是一项独立的批处理任务——具体流程请参阅安全检查清单。

## 另请参阅 {#see-also}

- [权限](./permissions.md) — `admin.audit.view` 及其所在的权限注册表。
- [RLS 桥接](./rls-bridge.md) — `audit_logs` 上的 STRICT 层级保障。
- [心智模型](./mental-model.md) — 审计如何将这四个层级串联在一起。
