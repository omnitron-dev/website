---
sidebar_position: 3
id: "ko/auth/abac-conditions"
slug: "/ko/docs/auth/abac-conditions"
title: "ABAC 조건"
description: "PolicyEngine과 @Auth를 사용하여 상황별 접근 정책(시간대, IP 규칙, 속도 제한, 피처 플래그 및 사용자 정의 조건)을 평가합니다."
locale: "ko"
canonicalId: "auth/abac-conditions"
canonicalSha256: "3577fdc22ccf1124"
---

# ABAC 조건 {#abac-conditions}

`PolicyEngine`, `PolicyDefinition`, `BuiltInPolicies` 및 `@Auth({ policies })`는
`@omnitron-dev/titan/netron/auth`에 구현되어 있으며 이곳에서 적용됩니다.
역할 + 권한 확인만으로는 충분하지 않은 경우, 즉 접근 여부가 호출자의
**요청 시점**, **위치**, 또는 **최근 인증 경과 시간** 등에 따라 달라질 때는
`PolicyEngine`에 내장 또는 사용자 정의 ABAC 정책을 등록하세요.

`PolicyDefinition`은 요청의 `ExecutionContext`를 인자로 받아
`PolicyDecision`을 반환하는 이름 있는 비동기 순수(부수 효과가 없는) 함수입니다.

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

`BuiltInPolicies`는 자주 사용되는 기본 정책 팩토리를 제공합니다:

| 팩토리                                           | 생성되는 정책 이름 / 목적                                      |
|--------------------------------------------------|----------------------------------------------------------------|
| `requireAuth()`                                   | 익명 호출자 거부                                               |
| `requireRole(role)`                               | 단일 역할 필요                                                 |
| `requireAnyRole([…])` / `requireAllRoles([…])`   | 여러 역할 조합                                                 |
| `requirePermission(perm)`                         | 단일 권한 필요 (와일드카드 지원)                               |
| `requireAnyPermission([…])`                       | 지정된 권한 중 하나 이상 필요                                  |
| `requirePermissionPattern(pattern)`               | glob/정규식 패턴과 호출자 권한 일치 확인                       |
| `requireResourceOwner()`                          | `auth.userId === resource.owner`                                |
| `requireTimeWindow(start, end, tz?)`              | 허용 시간대 지정 (`cacheable: false`)                          |
| `requireBusinessHours(config)`                    | 영업일 및 영업 시간대 지정 (`cacheable: false`)                |
| `requireIP([…])` / `blockIP([…])`                 | IP 허용 (`ip:whitelist:...`) / 차단 (`ip:blacklist:...`) 목록 |
| `requireIPRange(cidr)`                            | CIDR 블록 내의 호출자 허용                                     |
| `requireAttribute(path, value)`                   | `ExecutionContext`에 대한 임의의 점 표기 경로(예: `auth.metadata.tier`) `=== value` 일치 확인 |
| `requireScope(scope)` / `requireAnyScope([…])`    | OAuth2/OIDC 스코프                                             |
| `rateLimit(maxRequests, windowMs)`                | 호출자별 인메모리 속도 제한 (`cacheable: false`)               |
| `requireRateLimit(logger, config)`                | 로거 기반의 구성 가능한 속도 제한 (`cacheable: false`)         |
| `requireTenantIsolation()`                        | 멀티테넌트 불변 조건: 행위자의 테넌트 === 리소스의 테넌트      |
| `requireEnvironment(env)`                         | 특정 배포 환경에서만 허용                                      |
| `requireFeatureFlag(flag, enabled?)`              | 피처 플래그 기반 게이팅 (`feature:<flag>:<enabled>`)           |

## 사용자 정의 정책 {#custom-policies}

사용자 정의 정책은 일반 객체 형태입니다. PolicyEngine에 등록한 뒤
`@Auth`에서 정책 이름으로 참조할 수 있습니다:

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

## 정책 조합 {#composition}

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

> **시간 및 속도 제한에 민감한 사용자 정의 정책에는 `cacheable: false`를 설정하세요.**
> `PolicyEngine`은 `policy.cacheable === false`가 아닌 한 기본적으로 정책 결정 결과를
> 60초 동안 캐시합니다. 내장된 시간대 및 속도 제한 팩토리는 자동으로
> `cacheable: false`를 설정하지만, 사용자 정의 단계적(step-up) MFA나 시간 제한 정책에서
> 이를 누락하면 만료된 검사가 최대 60초 동안 계속 통과될 수 있습니다.

`or` / `evaluateAny`는 하나의 분기라도 허용되는 즉시 순차 평가에서 단락(short-circuit)
처리되며, `and` / `evaluateAll`은 `Promise.all`을 통해 모든 분기를 병렬로
실행합니다(단락 처리되지 **않습니다**).

## 실패 처리 방식 {#failure-semantics}

`enforceMethodAuthorization`은 `message`가
`PolicyDecision.reason || 'Access denied by policy'`인
`TitanError`(`ErrorCode.FORBIDDEN`)를 생성하며, HTTP 전송 계층은 이 메시지를
HTTP `403` JSON 응답으로 직접 직렬화합니다. `PolicyDecision.reason`은
호출자에게 안전하고 일반적인 내용으로 유지해야 하며, 내부 진단 정보, 타임스탬프,
비밀 임계값 또는 계정 상태를 `reason`에 절대 포함하지 마세요. 운영자 전용
상세 정보는 `PolicyDecision.metadata`와 감사 로그에 기록하세요([감사 추적](./audit-trail.md) 참조).

## 호출별 구성 {#per-call-configuration}

일부 내장 정책은 게이트에 특화된 매개변수를 받습니다.
`@Auth({ policies })`는 `PolicyEngine` 레지스트리에서 **정책 이름 문자열**을
기준으로 정책을 조회하며 인라인 정책 객체는 허용하지 않습니다. 따라서
부트스트랩 시 매개변수가 지정된 팩토리를 한 번 등록한 뒤, 팩토리가 생성하는
이름으로 참조하세요:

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

각 팩토리는 인자로부터 `name`을 결정론적으로 생성하므로(`BuiltInPolicies` 소스 참조),
등록된 인스턴스와 `@Auth`의 참조가 항상 일치하게 유지됩니다.

## 참고 항목 {#see-also}

- [권한](./permissions.md) — 약 80%의 사례를 다루는 더 단순한 권한 전용 게이트입니다.
- [사용자별 재정의](./overrides.md) — 역할 기반 권한 위에 추가적으로 부여하는 권한입니다.
- [감사 추적](./audit-trail.md) — 모든 정책 결정은 거부 사유와 함께 감사 로그에 기록됩니다.
