---
sidebar_position: 3
id: "zh/auth/abac-conditions"
slug: "/zh/docs/auth/abac-conditions"
title: "ABAC 条件"
description: "用于评估时间窗口、网络条件及近期认证状态等上下文访问规则的设计提案。"
locale: "zh"
canonicalId: "auth/abac-conditions"
canonicalSha256: "07943e4c92523e86"
---

# ABAC 条件 {#abac-conditions}

:::caution{title="设计 RFC"}
ABAC 条件（时段限制、IP 限制、近期 MFA 验证门控）属于规划中的授权技术栈。当前的 Omnitron 暂不评估请求属性谓词；下文中的策略形式为目标设计方案。
:::

当仅靠角色与权限检查不足以满足需求时——即访问控制还取决于调用方的访问**时间**、**来源位置**或**最近一次认证的时间**——就需要编写 ABAC 策略。

`PolicyDefinition` 是一个具名、异步且无副作用的函数，它接收请求的 `ExecutionContext` 并返回一个 `PolicyDecision`。

```ts
interface PolicyDefinition {
  name: string;
  description?: string;
  tags?: string[];
  evaluate: (ctx: ExecutionContext) => Promise<PolicyDecision> | PolicyDecision;
}

interface PolicyDecision {
  allowed: boolean;
  reason?: string;
  metadata?: Record<string, unknown>;
}
```

## 内置策略 {#built-in-policies}

`BuiltInPolicies` 提供了以下常用策略形式：

| 工厂函数 | 用途 |
|---|---|
| `requireAuth()` | 拒绝匿名调用方 |
| `requireRole(role)` | 要求具备指定单一角色 |
| `requireAnyRole([…])` / `requireAllRoles([…])` | 组合多个角色条件 |
| `requirePermission(perm)` | 要求具备指定单一权限（支持通配符） |
| `requireAnyPermission([…])` | 满足任意一项权限即可 |
| `requireResourceOwner()` | 要求 `auth.userId === resource.owner` |
| `requireTimeWindow(start, end, tz?)` | 限制每日可用时间窗口 |
| `requireIP([…])` / `blockIP([…])` | IP 允许列表 / 封禁列表 |
| `requireAttribute(path, value)` | 对 `ExecutionContext` 中的任意点分路径（例如 `auth.metadata.tier`）执行 `=== value` 匹配 |
| `requireScope(scope)` / `requireAnyScope([…])` | OAuth2/OIDC 作用域（scope）校验 |
| `rateLimit(maxRequests, windowMs)` | 按调用方限流（超出配额时策略返回拒绝） |
| `requireTenantIsolation()` | 多租户不变量：操作者的租户 === 资源的租户 |
| `requireEnvironment(env)` | 仅允许在特定部署环境中访问 |
| `requireFeatureFlag(flag, enabled?)` | 通过功能开关（feature flag）控制访问门控 |

## 自定义策略 {#custom-policies}

自定义策略是一个普通对象——将其注册到 PolicyEngine 上，然后通过 `@Auth` 按名称引用即可：

```ts
// my-policies.ts
import type { PolicyDefinition } from '@omnitron-dev/titan/netron/auth';

export const requireRecentMfa = (maxAgeSeconds: number): PolicyDefinition => ({
  name: `recent-mfa:${maxAgeSeconds}s`,
  description: `Caller must have stepped up MFA within the last ${maxAgeSeconds} seconds`,
  tags: ['mfa', 'step-up'],
  evaluate: (ctx) => {
    const stepUpAt = (ctx.auth?.metadata as { stepUpAt?: number } | undefined)?.stepUpAt;
    if (!stepUpAt) return { allowed: false, reason: 'No step-up MFA in session' };
    const ageMs = Date.now() - stepUpAt;
    if (ageMs > maxAgeSeconds * 1000) {
      return { allowed: false, reason: `Step-up MFA expired (${Math.floor(ageMs / 1000)}s ago)` };
    }
    return { allowed: true };
  },
});

// app bootstrap
policyEngine.registerPolicy(requireRecentMfa(300));

class Transfers {
  @Auth({ policies: ['recent-mfa:300s'] })
  async transferLargeAmount(request: TransferRequest) {
    return ledger.submit(request);
  }
}
```

## 策略组合 {#composition}

```ts
// AND (default)
@Auth({ policies: ['role:admin', 'recent-mfa:300s'] })

// OR
@Auth({ policies: { any: ['role:admin', 'role:security'] } })

// NOT
@Auth({ policies: { not: 'block-ip:tor-exits' } })

// Nested
@Auth({
  policies: {
    and: [
      'role:admin',
      { or: ['recent-mfa:300s', 'feature-flag:mfa-bypass'] },
    ],
  },
})
```

引擎会在首个具有决定性结果的分支处短路求值——对于 AND 组合，只要任一叶节点拒绝即立即失败；对于 OR 组合，只要任一叶节点允许即立即成功。

## 失败语义 {#failure-semantics}

`PolicyDecision.reason` 会随 `false` 决策结果一同写入审计日志，以便运维人员查看是哪个门控拒绝了请求以及拒绝原因。可通过同一审计日志界面向管理员展示该原因（参见[审计追踪](./audit-trail.md)）；切勿将其直接回传给调用方——这会造成信息泄露。

## 按调用配置 {#per-call-configuration}

部分内置策略需要接收与具体门控相关的参数。`@Auth({ policies })` 会在 `PolicyEngine` 注册表中解析**策略名称字符串**——它不接受内联策略对象——因此请在启动引导阶段将带参数的工厂函数注册一次，然后通过工厂函数生成的名称来引用它：

```ts
// bootstrap — register the parametrised instances
policyEngine.registerPolicies([
  BuiltInPolicies.rateLimit(100, 60_000),                                   // name: ratelimit:100/60000
  BuiltInPolicies.requireTimeWindow('09:00', '18:00', 'Europe/Berlin'),     // name: time:09:00-18:00:Europe/Berlin
  BuiltInPolicies.requireFeatureFlag('beta-checkout-v2', true),             // name: feature:beta-checkout-v2:true
]);

// service — reference by generated name
@Auth({
  policies: [
    'ratelimit:100/60000',
    'time:09:00-18:00:Europe/Berlin',
    'feature:beta-checkout-v2:true',
  ],
})
```

每个工厂函数都会根据其参数确定性地派生 `name`（参见 `BuiltInPolicies` 源码），从而确保注册的实例与 `@Auth` 中的引用保持一致。

## 另请参阅 {#see-also}

- [权限](./permissions.md) — 更简洁的纯权限门控，可覆盖约 80% 的使用场景。
- [按用户覆盖](./overrides.md) — 在角色派生权限之上进行附加授权。
- [审计追踪](./audit-trail.md) — 每项策略决策都会连同拒绝原因一并记入审计日志。
