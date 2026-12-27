---
sidebar_position: 6
id: "ko/auth/mental-model"
slug: "/ko/docs/auth/mental-model"
title: "멘탈 모델"
description: "인증된 행위자에서 권한과 리소스까지 이어지는 제안된 애플리케이션 접근 결정을 추적합니다."
locale: "ko"
canonicalId: "auth/mental-model"
canonicalSha256: "50b7a311ca757997"
---

# 멘탈 모델 {#mental-model}

:::caution{title="설계 RFC"}
이 페이지는 목표 인가(authorisation) 모델을 설명합니다. 현재 Omnitron은 기본 인증 표면(surface)만 제공하며, 아래에 제시된 역할/권한/조건/RLS 계층 구조는 설계 참고 자료입니다.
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

총 네 개의 레이어로 구성됩니다. 이 레이어들은 **하나의** 신원(JWT에서 해석된 `AuthContext`), **하나의** 권한 매처(`netron/auth/utils.ts`의 `permissionMatches` / `hasPermission`), **하나의** 카운터(`perm-v:{userId}`), 그리고 **하나의** 감사 싱크(`audit_logs`)를 공유합니다.

## 레이어 1 — 역할 {#layer-1--roles}

사용자는 하나 이상의 역할을 가집니다. 각 역할은 기본 권한 집합의 이름을 지정합니다. 역할은 대략적인 단위로 나뉘며, 플랫폼 전체에는 10개 미만, 조직당 소수만 존재합니다. 계층 조건자(`canModerateUserWithRole`)는 `@yourorg/auth-utils/role-hierarchy`에 위치하며 역할 우선순위 숫자를 사용하는 유일한 구성 요소입니다. 특정 기능 여부를 확인해야 하는 게이트는 역할이 아니라 **권한**을 검사합니다.

## 레이어 2 — 권한 {#layer-2--permissions}

표준 레지스트리의 문자열로 정의되며, `permissionMatches`에 의해 매칭되고, 토큰 발급 시점에 JWT에 포함됩니다. `.*` 와일드카드는 해당 접두사 아래의 키 집합으로 확장됩니다(별표가 없는 단순 접두사는 계층적 부여가 *아니며*, 정확히 일치하는 키만 매칭합니다). 이 매처는 "부여된 권한 집합이 이 필수 권한을 인가하는가?"에 대한 **단일 진실 공급원(single source of truth)**입니다. 플랫폼 및 조직 범위 양쪽에서, 서버의 `@Auth` 데코레이터에서, @kysera/rls 정책 컨텍스트(ctx)에서, 그리고 프론트엔드의 `<PermissionGuard>` / `usePermission()`에서 변경 없이 그대로 사용됩니다.

## 레이어 3 — ABAC 조건 {#layer-3--abac-conditions}

역할과 권한만으로는 충분하지 않을 때, `PolicyDefinition`은 시간대, 최근 단계적(step-up) MFA, 요청 IP, 기능 플래그, 요청 속도 제한(rate-limit) 같은 속성 검사를 추가합니다. 내장 팩토리가 일반적인 형태를 다루며, 사용자 정의 정책은 `PolicyEngine`에 등록되는 일반 객체입니다. 조합은 `{and|or|not}`을 통해 이루어집니다.

## 레이어 4 — RLS {#layer-4--rls}

@kysera/rls 정책은 모든 DB 쿼리에서 실행되며, 애플리케이션 측 게이트가 참조하는 것과 동일한 `AuthContext`를 사용합니다. STRICT 등급(`audit_logs`, `platform_roles`, `users`, `user_sessions`, `organization_roles`)은 인증 컨텍스트가 누락된 경우 실패 시 차단(fail closed) 방식으로 동작하므로, 컨텍스트가 없는 원시 SQL을 통해 데이터가 유출될 수 없습니다. 다른 테이블들은 익명 읽기에 대해 허용적(permissive)으로 실행됩니다.

## 실시간 전파 {#live-propagation}

사용자의 유효 권한 집합이 변경될 때마다 `perm-v:{userId}` 값이 증가합니다. 호출 래퍼는 모든 호출 시 JWT의 `pv` 스냅샷을 실시간 카운터와 비교하며, 불일치 시 리프레시 토큰 흐름을 거쳐 업데이트된 집합이 담긴 새 JWT를 발급합니다. 전파 지연 시간은 단 한 번의 RPC 왕복 시간으로 제한되므로 재로그인이 필요하지 않습니다.

## 왜 하나의 멘탈 모델인가요? {#why-one-mental-model}

통합 이전에는 다음과 같은 문제가 있었습니다.

- 플랫폼 범위 매처(`shared/permissions.ts`)는 `.*` 와일드카드만 허용했습니다.
- 조직 범위 매처(`dynamic-policy.service.ts`)는 세그먼트 와일드카드를 순회하는 동시에 계층적 접두사 부여도 인정했습니다.
- 두 개의 레지스트리(`shared/permissions.ts` + org-roles JSON)가 서로 일치하지 않을 수 있었습니다.
- 프론트엔드에 복사되어 있던 세 개의 `ADMIN_ROLES = ['admin','superadmin']` 정의가 서로 어긋났습니다.
- `audit_logs`에 통과형(pass-through) RLS 정책이 설정되어 있었습니다.
- `/admin` 라우트가 수동으로 작성된 역할 집합으로 접근을 제한하여 모더레이터(moderator) 및 보안(security) 계층을 조용히 제외시켰습니다.

이 모든 항목은 실제 버그였습니다. 위 아키텍처는 레이어들이 기반을 공유하도록 만들어 이러한 문제를 해결합니다. 예기치 않게 인가가 허용되거나 거부될 때 확인해야 할 곳은 단 한 군데뿐입니다.

## 참고 문서 {#see-also}

- [권한](./permissions.md) — 문법, 매처, 레지스트리.
- [사용자별 재정의](./overrides.md) — 추가 부여 및 실시간 전파.
- [ABAC 조건](./abac-conditions.md) — 권한 외 게이트.
- [RLS 브리지](./rls-bridge.md) — DB 계층 강제 적용 및 permVer 연결.
- [감사 추적](./audit-trail.md) — 책임 추적(accountability) 계층.
