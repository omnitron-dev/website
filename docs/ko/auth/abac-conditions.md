---
sidebar_position: 3
id: "ko/auth/abac-conditions"
slug: "/ko/docs/auth/abac-conditions"
title: "ABAC 조건"
description: "시간대, 네트워크 조건, 최근 인증 여부 등 맥락 기반 접근 제어 규칙을 평가하기 위한 설계 제안입니다."
locale: "ko"
canonicalId: "auth/abac-conditions"
canonicalSha256: "07943e4c92523e86"
---

# ABAC 조건 {#abac-conditions}

:::caution{title="설계 RFC"}
ABAC 조건(시간대, IP, 최근 MFA 인증 게이트)은 향후 도입 예정인 권한 부여 스택의 일부입니다. 현재의 Omnitron은 요청 속성 조건자(predicate)를 평가하지 않으며, 아래의 정책 형태는 목표 설계를 나타냅니다.
:::

역할과 권한 검사만으로는 충분하지 않을 때, 즉 접근 권한이 호출자의 **접근 시점**, **위치**, 또는 **최근 인증 시점**에도 의존하는 경우에는 ABAC 정책을 작성합니다.

`PolicyDefinition`은 이름이 지정된 비동기 순수(side-effect-free) 함수로, 요청의 `ExecutionContext`를 입력받아 `PolicyDecision`을 반환합니다.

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

## 내장 정책 {#built-in-policies}

`BuiltInPolicies`는 다음과 같은 일반적인 형태들을 기본 제공합니다.

| 팩토리                                           | 용도                                                                                          |
|--------------------------------------------------|-----------------------------------------------------------------------------------------------|
| `requireAuth()`                                   | 익명 호출자 거부                                                                              |
| `requireRole(role)`                               | 단일 역할 필수                                                                                |
| `requireAnyRole([…])` / `requireAllRoles([…])`   | 여러 역할 조합                                                                                |
| `requirePermission(perm)`                         | 단일 권한 필수(와일드카드 지원)                                                               |
| `requireAnyPermission([…])`                       | 하나 이상의 권한 충족                                                                         |
| `requireResourceOwner()`                          | `auth.userId === resource.owner`                                                              |
| `requireTimeWindow(start, end, tz?)`              | 특정 시간대 허용                                                                              |
| `requireIP([…])` / `blockIP([…])`                 | IP 허용 / 차단 목록                                                                           |
| `requireAttribute(path, value)`                   | `ExecutionContext` 내 임의의 점 표기 경로(예: `auth.metadata.tier`) `=== value` 일치 확인   |
| `requireScope(scope)` / `requireAnyScope([…])`    | OAuth2/OIDC 스코프                                                                            |
| `rateLimit(maxRequests, windowMs)`                | 호출자별 요청 속도 제한(할당량 초과 시 정책이 거부 반환)                                      |
| `requireTenantIsolation()`                        | 멀티 테넌트 불변 조건: 행위자의 테넌트 === 리소스의 테넌트                                    |
| `requireEnvironment(env)`                         | 특정 배포 환경에서만 허용                                                                     |
| `requireFeatureFlag(flag, enabled?)`              | 기능 플래그(feature flag) 기반 게이트                                                         |

## 사용자 지정 정책 {#custom-policies}

사용자 지정 정책은 일반 객체이며, PolicyEngine에 등록한 뒤 `@Auth`에서 이름으로 참조합니다.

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

## 조합 {#composition}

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

엔진은 첫 번째 결정적인 분기에서 단락 평가(short-circuit)를 수행합니다. AND는 리프 노드 중 하나라도 거부하면 즉시 실패하며, OR은 하나라도 허용하면 즉시 성공합니다.

## 실패 시 동작 방식 {#failure-semantics}

`PolicyDecision.reason`은 `false` 결정과 함께 감사 로그에 기록되므로 운영자가 어떤 게이트에서 왜 거부되었는지 확인할 수 있습니다. 이 사유는 동일한 감사 로그 UI를 통해 관리자에게만 노출하고([감사 추적](./audit-trail.md) 참조), 호출자에게는 절대 그대로 반환하지 마십시오. 정보 유출의 원인이 됩니다.

## 호출별 구성 {#per-call-configuration}

일부 내장 정책은 게이트별 매개변수를 받습니다. `@Auth({ policies })`는 인라인 정책 객체를 받지 않고 `PolicyEngine` 레지스트리에서 **정책 이름 문자열**을 조회하므로, 부트스트랩 시점에 매개변수화된 팩토리를 한 번 등록한 뒤 팩토리가 생성하는 이름으로 참조해야 합니다.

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

각 팩토리는 전달된 인수로부터 `name`을 결정론적으로 파생하므로(`BuiltInPolicies` 소스 참조), 등록된 인스턴스와 `@Auth` 참조 간에 항상 일관성이 유지됩니다.

## 함께 보기 {#see-also}

- [권한](./permissions.md) — 약 80%의 사례를 다루는 보다 단순한 권한 전용 게이트입니다.
- [사용자별 재정의](./overrides.md) — 역할 기반 권한 위에 추가적인 부여를 적용합니다.
- [감사 추적](./audit-trail.md) — 모든 정책 결정은 거부 사유와 함께 감사 로그에 기록됩니다.
