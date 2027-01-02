---
sidebar_position: 3
id: "zh/auth/abac-conditions"
slug: "/zh/docs/auth/abac-conditions"
title: "ABAC 条件"
description: "使用 PolicyEngine 和 @Auth 评估上下文访问策略（时间窗口、IP 规则、速率限制、功能标志以及自定义谓词）。"
locale: "zh"
canonicalId: "auth/abac-conditions"
canonicalSha256: "43d18f5ca41e9ca1"
---

# ABAC 条件 {#abac-conditions}

`PolicyEngine`、`PolicyDefinition` 和 `BuiltInPolicies` 实现于
`@omnitron-dev/titan/netron/auth`，而 `@Auth`、`@Public` 和 `@Service`
装饰器来自 `@omnitron-dev/titan/decorators`。当仅靠“角色 + 权限”检查不足以
满足需求时——即访问控制还取决于调用方的访问**时间**、**来源位置**或
**最近一次认证的时间**——可以在 `PolicyEngine` 上注册内置或自定义的
ABAC 策略。

`PolicyDefinition` 是一个具名、异步且无副作用的函数，它接收请求的
`ExecutionContext` 并返回一个 `PolicyDecision`。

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

| 工厂方法 | 生成的策略名称 / 用途 |
|---|---|
| `requireAuth()` | 拒绝匿名调用方 |
| `requireRole(role)` | 要求具备单个指定角色 |
| `requireAnyRole([…])` / `requireAllRoles([…])` | 组合多个角色（满足任一 / 满足全部） |
| `requirePermission(perm)` | 要求具备单个指定权限（支持通配符） |
| `requireAnyPermission([…])` | 满足列表中的任一权限 |
| `requirePermissionPattern(pattern)` | 使用冒号分隔的 `*` 分段通配符匹配调用方权限（`[^:]*`，最多 5 个通配符；正则元字符会被转义） |
| `requireResourceOwner()` | `auth.userId === resource.owner`（仅适用于通过 `policyEngine.evaluate()` 手动传入 `ExecutionContext`——Netron RPC 不会填充 `context.resource`） |
| `requireTimeWindow(start, end, tz?)` | 每日时段窗口限制（`cacheable: false`） |
| `requireBusinessHours(config)` | 工作日与营业时间窗口限制（`cacheable: false`） |
| `requireIP([…])` / `blockIP([…])` | IP 白名单（`ip:whitelist:...`）与黑名单（`ip:blacklist:...`） |
| `requireIPRange(cidr)` | 允许位于指定 CIDR 网段内的调用方 |
| `requireAttribute(path, value)` | 按点分路径匹配 `ExecutionContext` 中的任意属性（例如 `auth.metadata.tier`）`=== value` |
| `requireScope(scope)` / `requireAnyScope([…])` | OAuth2/OIDC 作用域（scope） |
| `rateLimit(maxRequests, windowMs)` | 基于调用方的内存级速率限制（`cacheable: false`） |
| `requireRateLimit(logger, config)` | 支持日志记录的可配置速率限制（`cacheable: false`） |
| `requireTenantIsolation()` | 多租户隔离约束：操作者所属租户 === 资源所属租户（仅适用于通过 `policyEngine.evaluate()` 手动传入 `ExecutionContext`——Netron RPC 不会填充 `context.resource`） |
| `requireEnvironment(env)` | 仅允许在指定部署环境中访问（仅适用于通过 `policyEngine.evaluate()` 手动传入 `ExecutionContext`——Netron RPC 不会填充 `context.environment.env`） |
| `requireFeatureFlag(flag, enabled?)` | 通过功能标志进行访问控制（`feature:<flag>:<enabled>`） |

## 自定义策略 {#custom-policies}

自定义策略是一个普通对象——在 PolicyEngine 上注册后，即可通过名称在 `@Auth` 中引用：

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

// Import `Auth`, `Public`, `Service` from '@omnitron-dev/titan/decorators'
@Service('transfers@1.0.0')
class Transfers {
  @Public()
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

// NOT — negate an allow-policy built from Netron-populated fields
// (Do NOT use `env:*`, `requireResourceOwner()`, or `requireTenantIsolation()` directly in `@Auth`:
// Netron RPC does not populate `context.environment.env` or `context.resource`, so `{ not: 'env:production' }`
// would evaluate to allowed everywhere, including in production.)
@Auth({ policies: { not: 'role:guest' } })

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
> 除非 `policy.cacheable === false`，否则 `PolicyEngine` 默认会将策略决策缓存 60 秒。内置的时间窗口和速率限制工厂会自动设置 `cacheable: false`；如果在自定义的增强 MFA（step-up MFA）或有时效限制的策略中遗漏该设置，已过期的校验结果可能会在长达 60 秒内继续被判定为通过。

`or` / `evaluateAny` 会按顺序求值，一旦有任一分支允许即刻短路返回；
`and` / `evaluateAll` 则通过 `Promise.all` 并发执行所有分支（**不会**短路）。

## 失败语义 {#failure-semantics}

`enforceMethodAuthorization` 会构造一个 `TitanError`（`ErrorCode.FORBIDDEN`），
其 `message` 为 `PolicyDecision.reason || 'Access denied by policy'`，而 HTTP
传输层会直接将该消息序列化到 HTTP `403` JSON 响应中。请保持 `PolicyDecision.reason`
足够通用且对调用方安全——切勿在 `reason` 中包含内部诊断信息、时间戳、敏感阈值或
账户状态。仅限运维人员查看的详细信息应放入 `PolicyDecision.metadata` 和审计日志中
（参见[审计追踪](./audit-trail.md)）。

## 按调用配置 {#per-call-configuration}

部分内置策略工厂接受与具体访问控制点相关的参数。`@Auth({ policies })`
会从 `PolicyEngine` 注册表中解析**策略名称字符串**——它不接受内联策略
对象——因此应在应用启动时注册带参数的策略工厂，随后通过工厂生成的名称
进行引用：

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

每个工厂都会根据其参数确定性地派生 `name`（参见 `BuiltInPolicies` 源码），
从而确保已注册的策略实例与 `@Auth` 中的引用保持一致。

## 另请参阅 {#see-also}

- [权限](./permissions.md) — 更简洁的纯权限检查机制，可覆盖约 80% 的场景。
- [每用户权限覆盖](./overrides.md) — 在基于角色派生的权限之上进行增量授权。
- [审计追踪](./audit-trail.md) — 当向 `PolicyEngine` 提供 `AuditLogger`
  实例时，策略决策（包括拒绝原因）会通过 `auditLogger.logAuth(...)` 记录到审计日志中。
