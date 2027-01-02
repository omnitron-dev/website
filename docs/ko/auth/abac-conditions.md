---
sidebar_position: 3
id: "ko/auth/abac-conditions"
slug: "/ko/docs/auth/abac-conditions"
title: "ABAC 조건"
description: "PolicyEngine과 @Auth를 사용하여 상황별 접근 정책(시간대, IP 규칙, 속도 제한, 기능 플래그 및 사용자 정의 조건식)을 평가합니다."
locale: "ko"
canonicalId: "auth/abac-conditions"
canonicalSha256: "43d18f5ca41e9ca1"
---

# ABAC 조건 {#abac-conditions}

`PolicyEngine`, `PolicyDefinition` 및 `BuiltInPolicies`는
`@omnitron-dev/titan/netron/auth`에 구현되어 있으며, `@Auth`, `@Public` 및
`@Service` 데코레이터는 `@omnitron-dev/titan/decorators`에서 제공됩니다.
역할과 권한 검사만으로는 충분하지 않을 때, 즉 접근 여부가 호출자가 **언제**,
**어디서**, 또는 **얼마나 최근에 인증했는지**에 따라 달라져야 할 때는
`PolicyEngine`에 내장 또는 사용자 정의 ABAC 정책을 등록합니다.

`PolicyDefinition`은 요청의 `ExecutionContext`를 받아
`PolicyDecision`을 반환하는, 이름이 지정된 비동기 부수 효과 없는
(side-effect-free) 함수입니다.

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

## 내장 정책 {#built-in-policies}

`BuiltInPolicies`는 자주 사용되는 일반적인 정책 형태를 기본으로 제공합니다.

| 팩토리 | 생성되는 정책 이름 / 목적 |
|--------------------------------------------------|----------------------------------------------------------------|
| `requireAuth()`                                   | 익명 호출자 거부                                       |
| `requireRole(role)`                               | 단일 역할 필수                                            |
| `requireAnyRole([…])` / `requireAllRoles([…])`   | 여러 역할 조합                                          |
| `requirePermission(perm)`                         | 단일 권한 필수(와일드카드 지원)                     |
| `requireAnyPermission([…])`                       | 목록 중 하나 이상의 권한 일치                                                          |
| `requirePermissionPattern(pattern)`               | 콜론으로 구분된 `*` 세그먼트 와일드카드(`[^:]*`, 최대 5개 와일드카드; 정규식 메타문자 이스케이프 처리)를 기준으로 호출자 권한 일치 확인 |
| `requireResourceOwner()`                          | `auth.userId === resource.owner` (`policyEngine.evaluate()`를 통한 수동 `ExecutionContext` 전용 — Netron RPC는 `context.resource`를 채우지 않습니다) |
| `requireTimeWindow(start, end, tz?)`              | 시간대(Time-of-day) 허용 구간 (`cacheable: false`)                         |
| `requireBusinessHours(config)`                    | 영업일 및 영업시간 허용 구간 (`cacheable: false`)               |
| `requireIP([…])` / `blockIP([…])`                 | IP 허용(`ip:whitelist:...`) / 차단(`ip:blacklist:...`) 목록 |
| `requireIPRange(cidr)`                            | CIDR 블록 내의 호출자 허용                               |
| `requireAttribute(path, value)`                   | `ExecutionContext`의 임의 점 표기 경로(예: `auth.metadata.tier`)가 `=== value`인지 확인 |
| `requireScope(scope)` / `requireAnyScope([…])`    | OAuth2/OIDC 스코프                                                |
| `rateLimit(maxRequests, windowMs)`                | 호출자별 인메모리 속도 제한 (`cacheable: false`)            |
| `requireRateLimit(logger, config)`                | 로거 기반 구성 가능한 속도 제한 (`cacheable: false`)      |
| `requireTenantIsolation()`                        | 멀티 테넌트 불변식: 행위자의 테넌트 === 리소스의 테넌트 (`policyEngine.evaluate()`를 통한 수동 `ExecutionContext` 전용 — Netron RPC는 `context.resource`를 채우지 않습니다) |
| `requireEnvironment(env)`                         | 특정 배포 환경에서만 허용 (`policyEngine.evaluate()`를 통한 수동 `ExecutionContext` 전용 — Netron RPC는 `context.environment.env`를 채우지 않습니다) |
| `requireFeatureFlag(flag, enabled?)`              | 기능 플래그에 따른 게이팅 (`feature:<flag>:<enabled>`)         |

## 사용자 정의 정책 {#custom-policies}

사용자 정의 정책은 일반 객체입니다. PolicyEngine에 등록한 뒤
`@Auth`에서 이름으로 참조합니다.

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

## 조합 {#composition}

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

> **시간 및 속도에 민감한 사용자 정의 정책에는 `cacheable: false`를 설정합니다.**
> `PolicyEngine`은 `policy.cacheable === false`가 아닌 한 기본적으로 정책 결정을
> 60초 동안 캐시합니다. 내장된 시간대 및 속도 제한 팩토리는 `cacheable: false`를
> 자동으로 설정하지만, 사용자 정의 단계적(step-up) MFA 또는 시간 제한 정책에서
> 이를 생략하면 만료된 검사가 최대 60초 동안 계속 통과될 수 있습니다.

`or` / `evaluateAny`는 분기 중 하나라도 허용되는 즉시 순차 평가를
단락(short-circuit) 평가로 종료하며, `and` / `evaluateAll`은 `Promise.all`을
통해 모든 분기를 동시에 실행합니다(단락 평가를 수행하지 **않습니다**).

## 실패 시맨틱 {#failure-semantics}

`enforceMethodAuthorization`은 `message`가
`PolicyDecision.reason || 'Access denied by policy'`인 `TitanError`
(`ErrorCode.FORBIDDEN`)를 생성하며, HTTP 전송 계층은 해당 메시지를 HTTP
`403` JSON 응답으로 직접 직렬화합니다. `PolicyDecision.reason`은 일반적이고
호출자에게 안전한 수준으로 유지해야 하며, 내부 진단 정보, 타임스탬프, 비밀
임계값 또는 계정 상태를 `reason`에 절대 포함해서는 안 됩니다. 운영자 전용 세부
정보는 `PolicyDecision.metadata`와 감사 로그에 기록합니다([감사 추적](./audit-trail.md) 참조).

## 호출별 구성 {#per-call-configuration}

일부 내장 정책은 게이트에 특화된 매개변수를 받습니다.
`@Auth({ policies })`는 `PolicyEngine` 레지스트리에서 **정책 이름 문자열**을
해석하며 인라인 정책 객체는 허용하지 않으므로, 부트스트랩 시 매개변수가
지정된 팩토리를 한 번 등록한 다음 팩토리가 생성하는 이름으로 참조합니다.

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

각 팩토리는 인자에서 `name`을 결정론적으로 파생하므로(`BuiltInPolicies`
소스 참조), 등록된 인스턴스와 `@Auth` 참조가 항상 동기화 상태를 유지합니다.

## 관련 문서 {#see-also}

- [권한](./permissions.md) — 사례의 약 80%를 처리하는
  더 단순한 권한 전용 게이트입니다.
- [사용자별 재정의](./overrides.md) — 역할 기반 권한 위에
  추가적으로 부여하는 권한입니다.
- [감사 추적](./audit-trail.md) — `PolicyEngine`에 `AuditLogger`
  인스턴스가 제공되면 정책 결정(거부 사유 포함)이 `auditLogger.logAuth(...)`를
  통해 감사 로그로 기록됩니다.
