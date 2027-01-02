---
id: "auth/abac-conditions"
slug: "/docs/auth/abac-conditions"
title: ABAC Conditions
sidebar_position: 3
description: "Evaluate contextual access policies (time windows, IP rules, rate limits, feature flags and custom predicates) with PolicyEngine and @Auth."
---

# ABAC Conditions

`PolicyEngine`, `PolicyDefinition`, and `BuiltInPolicies` are implemented in
`@omnitron-dev/titan/netron/auth`, while the `@Auth`, `@Public`, and `@Service`
decorators come from `@omnitron-dev/titan/decorators`. When a role
+ permission check isn't enough — when access also depends on **when**,
**where**, or **how recently authenticated** the caller is — register a
built-in or custom ABAC policy on the `PolicyEngine`.

A `PolicyDefinition` is a named, async, side-effect-free
function that takes the request's `ExecutionContext` and returns
a `PolicyDecision`.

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

## Built-in policies {#built-in-policies}

`BuiltInPolicies` ships the common shapes:

| Factory                                          | Generated policy name / purpose                                |
|--------------------------------------------------|----------------------------------------------------------------|
| `requireAuth()`                                   | Reject anonymous callers                                       |
| `requireRole(role)`                               | Single role required                                            |
| `requireAnyRole([…])` / `requireAllRoles([…])`   | Combine multiple roles                                          |
| `requirePermission(perm)`                         | Single permission required (wildcard-aware)                     |
| `requireAnyPermission([…])`                       | Any-of                                                          |
| `requirePermissionPattern(pattern)`               | Match caller permissions against colon-delimited `*` segment wildcards (`[^:]*`, max 5 wildcards; regex metacharacters escaped) |
| `requireResourceOwner()`                          | `auth.userId === resource.owner` (manual `ExecutionContext` via `policyEngine.evaluate()` only — Netron RPC does not populate `context.resource`) |
| `requireTimeWindow(start, end, tz?)`              | Time-of-day window (`cacheable: false`)                         |
| `requireBusinessHours(config)`                    | Business-day and hour window (`cacheable: false`)               |
| `requireIP([…])` / `blockIP([…])`                 | IP allow (`ip:whitelist:...`) / block (`ip:blacklist:...`) lists |
| `requireIPRange(cidr)`                            | Allow callers within a CIDR block                               |
| `requireAttribute(path, value)`                   | Arbitrary dotted-path match against the `ExecutionContext` (e.g. `auth.metadata.tier`) `=== value` |
| `requireScope(scope)` / `requireAnyScope([…])`    | OAuth2/OIDC scope                                                |
| `rateLimit(maxRequests, windowMs)`                | Per-caller in-memory rate limit (`cacheable: false`)            |
| `requireRateLimit(logger, config)`                | Logger-backed configurable rate limit (`cacheable: false`)      |
| `requireTenantIsolation()`                        | Multi-tenant invariant: actor's tenant === resource's tenant (manual `ExecutionContext` via `policyEngine.evaluate()` only — Netron RPC does not populate `context.resource`) |
| `requireEnvironment(env)`                         | Only allow in a specific deploy environment (manual `ExecutionContext` via `policyEngine.evaluate()` only — Netron RPC does not populate `context.environment.env`) |
| `requireFeatureFlag(flag, enabled?)`              | Gate behind a feature flag (`feature:<flag>:<enabled>`)         |

## Custom policies {#custom-policies}

A custom policy is a plain object — register it on the
PolicyEngine and reference it by name from `@Auth`:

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

## Composition {#composition}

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

> **Set `cacheable: false` on time- and rate-sensitive custom policies.**
> `PolicyEngine` caches policy decisions for 60 seconds by default unless
> `policy.cacheable === false`. Built-in time-window and rate-limit factories
> set `cacheable: false` automatically; omitting it on a custom step-up MFA or
> time-bound policy would let an expired check keep passing for up to 60s.

`or` / `evaluateAny` short-circuits sequentially as soon as one branch allows;
`and` / `evaluateAll` runs all branches concurrently via `Promise.all` (it does
**not** short-circuit).

## Failure semantics {#failure-semantics}

`enforceMethodAuthorization` constructs a `TitanError` (`ErrorCode.FORBIDDEN`)
whose `message` is `PolicyDecision.reason || 'Access denied by policy'`, and
the HTTP transport serializes that message directly into the HTTP `403` JSON
response. Keep `PolicyDecision.reason` generic and safe for callers — never put
internal diagnostics, timestamps, secret thresholds or account state in
`reason`. Put operator-only detail in `PolicyDecision.metadata` and your
audit log (see [Audit trail](./audit-trail.md)).

## Per-call configuration {#per-call-configuration}

A few of the built-ins take parameters specific to the gate.
`@Auth({ policies })` resolves **policy name strings** against the
`PolicyEngine` registry — it does not accept inline policy
objects — so register the parametrised factory once at bootstrap,
then reference it by the name the factory generates:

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

Each factory derives its `name` deterministically from its
arguments (see the `BuiltInPolicies` source), so the registered
instance and the `@Auth` reference stay in sync.

## See also {#see-also}

- [Permissions](./permissions.md) — the simpler permission-only
  gate that covers ~80% of cases.
- [Per-user overrides](./overrides.md) — additive grants on
  top of role-derived permissions.
- [Audit trail](./audit-trail.md) — policy decisions are
  audit-logged via `auditLogger.logAuth(...)` (including the deny
  reason) when an `AuditLogger` instance is supplied to
  `PolicyEngine`.
