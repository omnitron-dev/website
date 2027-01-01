---
sidebar_position: 3
id: "zh/auth/abac-conditions"
slug: "/zh/docs/auth/abac-conditions"
title: "ABAC 条件"
description: "使用 PolicyEngine 和 @Auth 评估上下文访问策略（时间窗口、IP 规则、速率限制、功能开关和自定义谓词）。"
locale: "zh"
canonicalId: "auth/abac-conditions"
canonicalSha256: "3577fdc22ccf1124"
---

# ABAC 条件 {#abac-conditions}

`PolicyEngine`、`PolicyDefinition`、`BuiltInPolicies` 和 `@Auth({ policies })`
均在 `@omnitron-dev/titan/netron/auth` 中实现并强制执行。当仅靠角色 + 权限检查不够时——即访问控制还取决于调用方的访问**时间**、**来源位置**或**最近一次身份认证的时效**——可以在 `PolicyEngine` 上注册内置或自定义的 ABAC 策略。

`PolicyDefinition` 是一个具名、异步且无副作用的函数，接收请求的 `ExecutionContext` 并返回 `PolicyDecision`。

```ts
interface PolicyDefinition {
  name: string;
  description?: string;
  tags?: string[];
  /** Default true (cached 60s by PolicyEngine); set false for time-sensitive or rate-limit policies. */
  cacheable?: boolean;
  evaluate: (ctx: ExecutionContext) => Promise<PolicyDecision> | PolicyDecision;
  onDestroy?: () => void;
}

interface PolicyDecision {
  allowed: boolean;
  reason?: string;
  metadata?: Record<string, unknown>;
}
```

## 内置策略 {#built-in-policies}

`BuiltInPolicies` 提供了常见的策略工厂：

| 工厂函数 | 生成的策略名称 / 用途 |
|--------------------------------------------------|----------------------------------------------------------------|
| `requireAuth()`                                  | 拒绝匿名调用方 |
| `requireRole(role)`                              | 要求具备单个指定角色 |
| `requireAnyRole([…])` / `requireAllRoles([…])`   | 组合多个角色 |
| `requirePermission(perm)`                        | 要求具备单个指定权限（支持通配符） |
| `requireAnyPermission([…])`                      | 满足任意一项权限即可 |
| `requirePermissionPattern(pattern)`              | 使用 glob 或正则表达式模式匹配调用方权限 |
| `requireResourceOwner()`                         | `auth.userId === resource.owner` |
| `requireTimeWindow(start, end, tz?)`             | 每日时段窗口（`cacheable: false`） |
| `requireBusinessHours(config)`                   | 工作日与工作时间窗口（`cacheable: false`） |
| `requireIP([…])` / `blockIP([…])`                | IP 白名单（`ip:whitelist:...`）/ 黑名单（`ip:blacklist:...`）列表 |
| `requireIPRange(cidr)`                           | 允许位于指定 CIDR 网段内的调用方 |
| `requireAttribute(path, value)`                  | 对 `ExecutionContext` 中的任意点分路径（例如 `auth.metadata.tier`）执行 `=== value` 匹配 |
| `requireScope(scope)` / `requireAnyScope([…])`   | OAuth2/OIDC 作用域（scope） |
| `rateLimit(maxRequests, windowMs)`               | 基于调用方的内存速率限制（`cacheable: false`） |
| `requireRateLimit(logger, config)`               | 支持日志记录的可配置速率限制（`cacheable: false`） |
| `requireTenantIsolation()`                       | 多租户隔离不变量：操作者的租户 === 资源的租户 |
| `requireEnvironment(env)`                        | 仅允许在指定的部署环境中访问 |
| `requireFeatureFlag(flag, enabled?)`             | 基于功能开关进行访问控制（`feature:<flag>:<enabled>`） |

## 自定义策略 {#custom-policies}

自定义策略是一个普通对象——将其注册到 `PolicyEngine` 上，并在 `@Auth` 中按名称引用即可：

```ts
// my-policies.ts
import type { PolicyDefinition } from '@omnitron-dev/titan/netron/auth';

export const requireRecentMfa = (maxAgeSeconds: number): PolicyDefinition => ({
  name: `recent-mfa:${maxAgeSeconds}s`,
  description: `Caller must have stepped up MFA within the last ${maxAgeSeconds} seconds`,
  tags: ['mfa', 'step-up'],
  cacheable: false, // required — PolicyEngine caches decisions for 60s by default!
  evaluate: (ctx) => {
    const stepUpAt = (ctx.auth?.metadata as { stepUpAt?: number } | undefined)?.stepUpAt;
    if (!stepUpAt) return { allowed: false, reason: 'No step-up MFA in session' };
    const ageMs = Date.now() - stepUpAt;
    if (ageMs > maxAgeSeconds * 1000) {
      return {
        allowed: false,
        reason: 'Step-up MFA required',
        metadata: { ageSeconds: Math.floor(ageMs / 1000) },
      };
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

// Direct blacklist — BuiltInPolicies.blockIP(['203.0.113.10']) generates 'ip:blacklist:203.0.113.10'
// (already returns { allowed: !blocked }; do NOT wrap it in `not`, which would allow ONLY the blocked IP!)
@Auth({ policies: ['ip:blacklist:203.0.113.10'] })

// NOT — negate an allow-policy (e.g. deny in production)
@Auth({ policies: { not: 'env:production' } })

// Nested — BuiltInPolicies.requireFeatureFlag('mfa-bypass') generates 'feature:mfa-bypass:true'
@Auth({
  policies: {
    and: [
      'role:admin',
      { or: ['recent-mfa:300s', 'feature:mfa-bypass:true'] },
    ],
  },
})
```

> **请为时间敏感和速率敏感的自定义策略设置 `cacheable: false`。**
> 除非 `policy.cacheable === false`，否则 `PolicyEngine` 默认会将策略决策缓存 60 秒。内置的时间窗口和速率限制工厂会自动设置 `cacheable: false`；如果在自定义的增强型 MFA（step-up MFA）或有时效限制的策略中遗漏该设置，已过期的校验结果可能会在最长 60 秒内继续放行。

`or` / `evaluateAny` 会按顺序求值，一旦有任一分支允许即刻短路返回；`and` / `evaluateAll` 则通过 `Promise.all` 并发执行所有分支（**不会**短路）。

## 失败语义 {#failure-semantics}

`enforceMethodAuthorization` 会构造一个 `TitanError`（`ErrorCode.FORBIDDEN`），其 `message` 为 `PolicyDecision.reason || 'Access denied by policy'`，HTTP 传输层会直接将该消息序列化到 HTTP `403` JSON 响应中。请确保 `PolicyDecision.reason` 对调用方而言保持通用且安全——切勿在 `reason` 中放入内部诊断信息、时间戳、敏感阈值或账户状态。仅供运维人员查看的详细信息应写入 `PolicyDecision.metadata` 和审计日志中（参见[审计日志](./audit-trail.md)）。

## 按调用配置 {#per-call-configuration}

部分内置策略需要针对具体访问控制点传入参数。`@Auth({ policies })` 会在 `PolicyEngine` 注册表中解析**策略名称字符串**——它不接受内联的策略对象——因此请在引导阶段先注册一次带参数的策略工厂，然后通过该工厂生成的名称来引用它：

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

每个工厂都会根据其参数确定性地派生出 `name`（参见 `BuiltInPolicies` 源码），从而保证已注册的实例与 `@Auth` 中的引用保持一致。

## 另请参阅 {#see-also}

- [权限](./permissions.md) — 更简洁的纯权限访问控制，可覆盖约 80% 的场景。
- [单用户权限覆盖](./overrides.md) — 在基于角色派生的权限之上进行增量授权。
- [审计日志](./audit-trail.md) — 每条策略决策及其拒绝原因都会被记录到审计日志中。
