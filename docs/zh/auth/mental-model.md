---
sidebar_position: 6
id: "zh/auth/mental-model"
slug: "/zh/docs/auth/mental-model"
title: "心智模型"
description: "将拟议的应用访问决策从已认证的主体追踪至权限与资源。"
locale: "zh"
canonicalId: "auth/mental-model"
canonicalSha256: "50b7a311ca757997"
---

# 心智模型 {#mental-model}

:::caution{title="设计 RFC"}
本页描述的是目标授权模型。Omnitron 目前仅提供基础认证接口；下文所示的角色/权限/条件/RLS 分层架构仅供设计参考。
:::

```mermaid
flowchart TB
  Token["Verified JWT: sub, roles, permissions, pv, sid, cnf.fp"]
  Counter[("Permission version in Redis")]
  Invocation["Netron invocation wrapper"]
  Context["Admitted AuthContext"]
  Token --> Invocation
  Counter -->|Check permission version| Invocation
  Invocation -->|Admit request| Context
  Context --> Gate["Authorization gate"]
  Context --> RLS["Kysera row-level policies"]
  Context --> Policy["Organization policy"]
  Context --> Service["Service permission checks"]
  Gate --> Audit["Privileged-action audit"]
  RLS --> Audit
  Policy --> Audit
  Service --> Audit
```

共分为四层。它们共享**同一**身份标识（由 JWT 解析得到的 `AuthContext`）、**同一**权限匹配器（`netron/auth/utils.ts` 中的 `permissionMatches` / `hasPermission`）、**同一**计数器（`perm-v:{userId}`）以及**同一**审计接收器（`audit_logs`）。

## 第 1 层 — 角色 {#layer-1--roles}

每个用户拥有一个或多个角色，每个角色对应一组默认权限集合。角色粒度较粗——平台级角色通常少于十个，每个组织内部也仅需数个。层级判断谓词（`canModerateUserWithRole`）位于 `@yourorg/auth-utils/role-hierarchy`，并且是角色优先级数值的唯一消费者；关注具体能力的门控检查的是**权限**，而非角色。

## 第 2 层 — 权限 {#layer-2--permissions}

权限是规范注册表中的字符串，由 `permissionMatches` 进行匹配，并在签发时嵌入 JWT。`.*` 通配符会展开为其前缀下的所有键集合（不带星号的裸前缀*并非*层级授权——它仅匹配精确的键）。该匹配器是判断“该已授予权限集合是否授权了所需权限？”的**唯一事实来源**——在平台和组织作用域、服务端 `@Auth` 装饰器、@kysera/rls 策略上下文（ctx）以及前端 `<PermissionGuard>` / `usePermission()` 中均保持一致使用。

## 第 3 层 — ABAC 条件 {#layer-3--abac-conditions}

当“角色 + 权限”不足以覆盖场景时，`PolicyDefinition` 可附加属性校验条件：时间窗口、近期增强多因素认证（step-up MFA）、请求 IP、特性开关或速率限制。内置工厂函数覆盖了常见形态；自定义策略则是注册到 `PolicyEngine` 上的普通对象，并可通过 `{and|or|not}` 进行组合。

## 第 4 层 — RLS {#layer-4--rls}

@kysera/rls 策略会在每次数据库查询时触发，并消费与应用侧门控完全相同的 `AuthContext`。STRICT 级别表（`audit_logs`、`platform_roles`、`users`、`user_sessions`、`organization_roles`）在缺少认证上下文时会采用默认拒绝（fail closed）策略——未携带上下文的原生 SQL 无法绕过并读取数据。其他表则对匿名读取保持宽松模式。

## 实时传播 {#live-propagation}

对用户有效权限集合的每一次变更都会递增 `perm-v:{userId}`。调用包装器会在每次调用时将 JWT 中的 `pv` 快照与实时计数器进行比对；若不匹配 ⇒ 触发刷新令牌流程 ⇒ 签发包含最新权限集合的新 JWT。权限变更的传播窗口以单次 RPC 往返为上限——无需重新登录。

## 为何采用统一的心智模型？ {#why-one-mental-model}

在统一之前：

- 平台作用域匹配器（`shared/permissions.ts`）仅支持 `.*` 通配符。
- 组织作用域匹配器（`dynamic-policy.service.ts`）既会遍历分段通配符，又支持层级前缀授权。
- 两个注册表（`shared/permissions.ts` 与组织角色 JSON）可能出现不一致。
- 前端存在三份 `ADMIN_ROLES = ['admin','superadmin']` 副本且彼此产生漂移。
- `audit_logs` 使用了直通式（pass-through）RLS 策略。
- `/admin` 路由依赖硬编码的角色集合进行门控，静默排除了版主（moderator）与安全层级角色。

上述每一项都曾是真实存在的缺陷。上述架构通过让各层共享同一套底层基础设施来消除这些问题——当出现意外的授权成功（或授权失败）时，只需排查这唯一的一处机制即可。

## 另请参阅 {#see-also}

- [权限](./permissions.md) — 语法、匹配器与注册表。
- [单用户覆盖](./overrides.md) — 增量授予与实时传播。
- [ABAC 条件](./abac-conditions.md) — 非权限门控。
- [RLS 桥接](./rls-bridge.md) — 数据库层强制执行与 permVer 接线。
- [审计追踪](./audit-trail.md) — 问责层。
