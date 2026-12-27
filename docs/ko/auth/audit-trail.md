---
sidebar_position: 5
id: "ko/auth/audit-trail"
slug: "/ko/docs/auth/audit-trail"
title: "감사 추적"
description: "애플리케이션 작업을 누가 인가했는지 기록하고 이를 감사 항목으로 추적하는 방법에 대한 설계 제안입니다."
locale: "ko"
canonicalId: "auth/audit-trail"
canonicalSha256: "cf930197cb3c40dd"
---

# 감사 추적 {#audit-trail}

:::caution{title="설계 RFC"}
여기에 설명된 구조화된 `audit_logs`와 JWT 기반 행위자 추출 원칙은 향후 도입 예정인 인증 스택의 일부입니다. 현재의 Omnitron은 운영자 활동을 데몬 로그에만 기록하며, 아래의 타입이 지정된 감사 테이블과 헬퍼들은 참조 설계입니다.
:::

권한 부여와 관련된 모든 변경 작업은 플랫폼의 `audit_logs` 테이블에 기록됩니다. 감사 추적은 플랫폼의 책임 추적 기반(accountability substrate)으로, 이 기록이 없으면 폐쇄적이고 익명화된 플랫폼에서 사후 사고 재구성이 불가능합니다.

## 구조 {#shape}

```ts
interface NewAuditLog {
  actorId?: string;          // user.id (always from JWT — never from request body)
  actorType: 'user' | 'organization' | 'system' | 'admin';
  action: string;            // dot-separated event name
  targetType?: string;       // 'user' | 'employee' | 'organization' | 'shop' | …
  targetId?: string;
  details?: Record<string, unknown>;
  userAgent?: string;
}
```

플랫폼은 다음 두 가지 불변식(invariant)을 기계적으로 보호합니다.

1. **`actorId`는 항상 검증된 JWT에서 추출합니다**
   (`@yourorg/auth-utils`의 `actorId()` 헬퍼 사용). 요청 DTO에서는 절대 읽지 않습니다. 이를 통해 요청 DTO를 위조하여 자신의 작업에 다른 사람의 이름을 남기는 행위자 스푸핑(actor-spoofing) 유형의 버그를 원천 차단합니다.
2. **`audit_logs` 테이블은 STRICT RLS 계층에 속합니다**
   (`requireContext: true, allowUnfilteredQueries: false`).
   인증된 컨텍스트 없이 원시 `sql\`SELECT …\`` 쿼리를 실행하면 행 반환이 거부됩니다. 유효한 기록 주체는 실제 JWT 하에서 실행되는 서비스 계층 코드 경로 또는 `'system'` 예외 경로(마이그레이션, 워커)뿐입니다.

## 기록 대상 {#what-gets-logged}

| 영역                                          | 작업 접두사                              |
|-----------------------------------------------|------------------------------------------|
| 사용자 정지 / 차단 / 역할 변경                | `admin.user.statusChanged`, `admin.user.roleChanged` |
| 역할 CRUD(플랫폼)                             | `admin.role.created`, `admin.role.updated`, `admin.role.deleted` |
| 사용자별 플랫폼 권한 재정의                   | `admin.user.permissionGranted`, `admin.user.permissionRevoked`, `admin.user.permissionsReplaced` |
| 직원별 조직 권한 재정의                       | `org.employee.permissionGranted`, `org.employee.permissionRevoked`, `org.employee.permissionsReplaced` |
| 조직 소유권 강제 이전(관리자 복구)            | `admin.org.ownership.forceTransferred` |
| 조직 수명 주기(승인 / 정지 / 차단 / 검증)     | `org.approved`, `org.suspended`, `org.banned`, `org.verificationUpdated` |
| 상점 중재 관리                                | `shop.approved`, `shop.suspended`, `shop.banned`, `commerce.shop.*` |
| 분쟁 처리                                     | `dispute.moderatorAssigned`, `dispute.resolved` |
| 인증(사용자에 대한 특권 작업)                 | `auth.password.reset`, `auth.totp.disabled`, `auth.pgp.disabled`, `auth.sessions.revoked` |

특권 리소스를 변경하는 모든 관리자 측 RPC 메서드는 `AuditLogRepository.log()`를 통해 직접 기록하거나, 이를 수행하는 서비스에 위임합니다([사용자별 재정의](./overrides.md)의 권한별 서비스가 표준 템플릿입니다).

## 복구 및 행위자 기록 불변식 {#recovery--actor-capture-invariant}

관리자 복구 인터페이스(`OrganizationsService.forceTransferOwnership`)는
운영자가 `reason`(최소 8자)을 입력하도록 요구하며,
복구를 수행한 관리자의 ID와 함께 감사 로그에 이를 기록합니다.

```ts
{
  actorId,                  // recovering admin (from JWT)
  actorType: 'admin',
  action: 'admin.org.ownership.forceTransferred',
  targetType: 'organization',
  targetId: orgId,
  details: { fromUserId, toUserId, reason },
}
```

동일한 패턴이 다른 복구 유형의 작업에도 적용됩니다.
사유(`reason`)는 RPC Zod 스키마 수준에서 강제되므로 관례상 선택 항목으로 완화될 수 없습니다.

## 조회 인터페이스 {#read-surface}

관리자 UI는 `Audit` RPC 서비스를 통해 데이터를 조회합니다.

- `/admin/audit` — 전역 피드로, `action`, `targetType`, `targetId`, 날짜 범위별로 필터링할 수 있습니다.
- 사용자별/조직별 감사 탭 — 동일한 쿼리를 해당 엔티티 범위로 제한하여 조회합니다.

조회 경로 자체는 `admin.audit.view` 권한으로 제어되며,
`audit_logs`에 적용된 STRICT RLS 정책으로 이중 보호됩니다.

```ts
audit_logs: {
  policies: [
    allow('read', (ctx) => hasPermission(ctx.auth.permissions ?? [], 'admin.audit.view'), { name: 'adminAuditRead' }),
    deny(['create', 'update', 'delete'], undefined, { name: 'systemOnlyWrite' }),
  ],
  skipFor: ['system'],
  defaultDeny: true,
}
```

`@kysera/rls`의 `deny(op, condition)`은 조건이 참일 때 차단하며,
조건 없이 호출하면 **항상** 거부합니다. 이를 `skipFor: ['system']`과
결합하면 `'system'`을 제외한 모든 역할의 쓰기 작업이 거부되므로,
감사 항목은 클라이언트가 직접 발행한 원시 INSERT가 아니라 인가된
서비스 계층 경로를 통해서만 기록될 수 있습니다.

## 민감 정보 마스킹 {#redaction}

자유 형식의 `details` 데이터는 입력된 그대로 기록됩니다. 다음 두 가지 규칙을 따릅니다.

1. **비밀번호, 시크릿, 토큰은 절대 포함하지 않습니다.**
   일반적인 기록 형태는 `{ field: 'password', changed: true }`와 같이
   값 자체가 아니라 해당 필드가 변경되었는지 여부만 남기는 것입니다.
2. **자유 형식의 텍스트 필드**(예: `reason`)는 운영자가 입력한
   값 그대로 유지됩니다. 감사 로그는 플랫폼 관리자 내부 전용입니다.

기존 항목에 대한 일괄 마스킹 정리 작업은 별도의 배치 작업으로 수행됩니다.
자세한 절차는 보안 체크리스트를 참고하시기 바랍니다.

## 참고 문서 {#see-also}

- [권한](./permissions.md) — `admin.audit.view` 및 해당 권한이 등록된 레지스트리를 설명합니다.
- [RLS 브리지](./rls-bridge.md) — `audit_logs`에 대한 STRICT 계층 보장을 설명합니다.
- [멘탈 모델](./mental-model.md) — 감사 추적이 4개의 계층을 어떻게 연결하는지 설명합니다.
