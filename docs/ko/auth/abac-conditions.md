---
sidebar_position: 3
id: "ko/auth/abac-conditions"
slug: "/ko/docs/auth/abac-conditions"
title: "ABAC 조건"
description: "PolicyEngine과 @Auth를 사용하여 컨텍스트 기반 접근 정책(시간대, IP 규칙, 속도 제한, 기능 플래그 및 커스텀 조건식)을 평가합니다."
locale: "ko"
canonicalId: "auth/abac-conditions"
canonicalSha256: "62aa1c870ab55f63"
---

# ABAC 조건 {#abac-conditions}

`PolicyEngine`, `PolicyDefinition`, `BuiltInPolicies` 및 `@Auth({ policies })`는 `@omnitron-dev/titan/netron/auth`에 구현되어 있으며 이곳에서 강제 적용됩니다. 역할(role) + 권한(permission) 검사만으로 충분하지 않을 때 — 즉, 호출자가 **언제**, **어디에서**, 또는 **얼마나 최근에 인증했는지**에 따라 접근이 달라지는 경우 — `PolicyEngine`에 내장 또는 커스텀 ABAC 정책을 등록합니다.

`PolicyDefinition`은 요청의 `ExecutionContext`를 받아 `PolicyDecision`을 반환하는, 이름이 지정된 부수 효과 없는 비동기(async) 함수입니다.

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

`BuiltInPolicies`는 자주 사용되는 기본 형태들을 제공합니다:

| 팩토리                                           | 생성되는 정책 이름 / 용도                                      |
|--------------------------------------------------|----------------------------------------------------------------|
| `requireAuth()`                                  | 익명 호출자 거부                                               |
| `requireRole(role)`                              | 단일 역할 필수                                                 |
| `requireAnyRole([…])` / `requireAllRoles([…])`   | 여러 역할 조합                                                 |
| `requirePermission(perm)`                        | 단일 권한 필수(와일드카드 인식)                                |
| `requireAnyPermission([…])`                      | 나열된 권한 중 하나 이상 충족                                  |
| `requirePermissionPattern(pattern)`              | 호출자 권한을 glob/정규표현식 패턴과 대조                      |
| `requireResourceOwner()`                         | `auth.userId === resource.owner`                               |
| `requireTimeWindow(start, end, tz?)`             | 일일 시간대 창(`cacheable: false`)                            |
| `requireBusinessHours(config)`                   | 영업일 및 영업시간 창(`cacheable: false`)                      |
| `requireIP([…])` / `blockIP([…])`                | IP 허용(`ip:whitelist:...`) / 차단(`ip:blacklist:...`) 목록    |
| `requireIPRange(cidr)`                           | CIDR 블록 내 호출자 허용                                       |
| `requireAttribute(path, value)`                  | `ExecutionContext`의 임의 점 표기 경로(예: `auth.metadata.tier`) `=== value` 일치 확인 |
| `requireScope(scope)` / `requireAnyScope([…])`   | OAuth2/OIDC 스코프                                             |
| `rateLimit(maxRequests, windowMs)`               | 호출자별 인메모리 속도 제한(`cacheable: false`)                |
| `requireRateLimit(logger, config)`               | 로거 기반 설정 가능 속도 제한(`cacheable: false`)              |
| `requireTenantIsolation()`                       | 멀티 테넌트 불변 조건: 행위자의 테넌트 === 리소스의 테넌트     |
| `requireEnvironment(env)`                        | 특정 배포 환경에서만 허용                                      |
| `requireFeatureFlag(flag, enabled?)`             | 기능 플래그 기반 게이트(`feature:<flag>:<enabled>`)            |

## 커스텀 정책 {#custom-policies}

커스텀 정책은 일반 객체이며, PolicyEngine에 등록한 뒤 `@Auth`에서 이름으로 참조합니다:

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

## 조합 {#composition}

```ts
// AND (default)
@Auth({ policies: ['role:admin', 'recent-mfa:300s'] })

// OR
@Auth({ policies: { any: ['role:admin', 'role:security'] } })

// NOT — BuiltInPolicies.blockIP(['203.0.113.10']) generates 'ip:blacklist:203.0.113.10'
@Auth({ policies: { not: 'ip:blacklist:203.0.113.10' } })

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

> **시간 및 속도에 민감한 커스텀 정책에는 `cacheable: false`를 설정하세요.**
> `PolicyEngine`은 `policy.cacheable === false`로 지정하지 않는 한 정책 결정을 기본적으로 60초 동안 캐시합니다. 내장 시간대(time-window) 및 속도 제한(rate-limit) 팩토리는 자동으로 `cacheable: false`를 설정하지만, 커스텀 단계적 MFA(step-up MFA)나 시간 제한 정책에서 이를 누락하면 만료된 검사가 최대 60초 동안 계속 통과될 수 있습니다.

엔진은 결정적인 첫 번째 분기에서 단락 평가(short-circuit)를 수행합니다 — AND는 하나의 리프(leaf)가 거부하는 즉시 실패하고, OR은 하나가 허용하는 즉시 성공합니다.

## 실패 시맨틱 {#failure-semantics}

`PolicyDecision.reason`은 `false` 결정과 함께 감사 로그(audit-log)에 기록되므로 운영자가 어떤 게이트가 왜 거부했는지 확인할 수 있습니다. 이 사유는 동일한 감사 로그 UI를 통해 관리자에게만 표시하고([감사 추적](./audit-trail.md) 참조), 호출자에게 그대로 반환하지 마세요 — 정보 유출에 해당합니다.

## 호출별 설정 {#per-call-configuration}

일부 내장 팩토리는 해당 게이트에 특화된 매개변수를 받습니다. `@Auth({ policies })`는 `PolicyEngine` 레지스트리에서 **정책 이름 문자열**을 조회하여 해석하며 인라인 정책 객체는 받지 않으므로, 부트스트랩 시점에 매개변수화된 팩토리를 한 번 등록한 다음 팩토리가 생성한 이름으로 참조하세요:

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

각 팩토리는 인수로부터 `name`을 결정론적으로 도출하므로(`BuiltInPolicies` 소스 참조), 등록된 인스턴스와 `@Auth` 참조가 항상 동기화 상태로 유지됩니다.

## 관련 문서 {#see-also}

- [권한](./permissions.md) — 사례의 약 80%를 다루는 더 단순한 권한 전용 게이트입니다.
- [사용자별 재정의](./overrides.md) — 역할 기반 권한 위에 추가되는 부여 권한입니다.
- [감사 추적](./audit-trail.md) — 모든 정책 결정은 거부 사유와 함께 감사 로그에 기록됩니다.
