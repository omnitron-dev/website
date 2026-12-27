---
sidebar_position: 2
id: "ko/auth/overrides"
slug: "/ko/docs/auth/overrides"
title: "사용자별 권한 오버라이드"
description: "역할 기본값과 함께 개별 권한을 부여하거나 거부하기 위한 설계 제안입니다."
locale: "ko"
canonicalId: "auth/overrides"
canonicalSha256: "ec1dfd6e8b4ff9d0"
---

# 사용자별 권한 오버라이드 {#per-user-overrides}

:::caution{title="설계 RFC"}
역할 기본값 위에 적용되는 사용자별 권한 오버라이드는 향후 도입 예정인 인가(authorisation) 스택의 일부입니다. 현재의 Omnitron은 `(user, role)`만 저장하며, 아래의 오버라이드 테이블과 병합 규칙은 목표 설계안입니다.
:::

사용자의 **유효 권한 집합(effective permission set)**은 다음 두 가지의 합집합입니다:

1. 사용자가 보유한 모든 역할의 기본 권한, 그리고
2. 사용자에게 직접 부여된 모든 **사용자 지정 권한(custom permissions)**.

오버라이드 계층은 엄격하게 추가 전용(additive)으로 동작합니다. 즉, 오버라이드는 권한을 추가(ADD)만 할 수 있으며, 역할에서 파생된 권한을 제거하려면 개별 항목을 부정(negate)하는 대신 사용자의 역할을 변경해야 합니다. 이를 통해 "권한 해석(resolve)" 경로가 예기치 않은 차집합 시맨틱스 없이 단일 합집합 연산으로 단순하게 유지됩니다.

## 오버라이드가 필요한 이유 {#why-overrides-exist}

오버라이드가 없다면 한 명의 모더레이터에게 단일 추가 기능(예: `admin.security.alerts`)을 부여할 수 있는 유일한 방법은 해당 사용자를 `admin.security.*` 전체 권한 묶음을 포함하는 `security` 등급으로 승격시키는 것뿐입니다. 오버라이드를 사용하면 부수 효과 없이 더 좁은 범위의 의도를 표현할 수 있습니다.

## 두 가지 범위, 동일한 형태 {#two-scopes-identical-shape}

| 범위     | 저장소 컬럼                                  | 서비스                                   |
|----------|---------------------------------------------|------------------------------------------|
| 플랫폼   | `users.customPermissions: string[]`          | `UserPermissionService`                  |
| 조직     | `employees.customPermissions: string[]`      | `EmployeePermissionService`              |

각 서비스는 동일한 세 가지 작업을 제공합니다:

```ts
service.grant(targetId, permission, actorId)
service.revoke(targetId, permission, actorId)
service.replaceAll(targetId, permissions, actorId)
```

모든 변경(mutation) 작업은 다음 세 가지를 원자적으로 수행합니다:

1. 정규 레지스트리(`isValidPlatformPermission` / `isValidOrgPermission`)를 기준으로 권한 키를 **검증(Validate)**합니다. 오타가 있으면 거부됩니다.
2. **감사 로그 행을 기록(Write an audit-log row)**합니다 (`actorType: 'admin'`, `targetType: 'user'|'employee'`, `details: { permission }`).
3. **대상자의 권한 버전(permission version)을 증가(Bump)**시켜, 대상자가 보유한 모든 활성 액세스 토큰이 다음 요청 시 만료(stale) 처리되고 토큰 갱신(refresh) 흐름에서 업데이트된 권한 집합으로 재발급되도록 합니다.

## 권한 해석 {#resolution}

`auth.service.signin` / `refresh`는 역할에서 파생된 권한 집합과 오버라이드를 모두 읽어 들여 그 합집합을 JWT에 포함합니다:

```ts
const rolePerms = await rbacService.resolvePermissions(user.platformRole);
const overrides = parseUserOverrides(user.customPermissions);
const effective = rbacService.resolveEffectivePermissions(
  user.platformRole,
  overrides,
  rolePerms,
);
const accessToken = await createAccessToken(user.id, user.platformRole, effective, …);
```

조직(org) 범위에서도 `DynamicPolicyService.loadPermissions`를 통해 동일한 형태가 적용됩니다.

## 실시간 전파 {#live-propagation}

권한 부여 또는 회수 시 `AuthService.bumpPermissionVersion(userId)`가 호출되어 Redis의 `omni:perm-v:{userId}` 카운터를 증가시킵니다. 인증된 모든 호출에서 호출 래퍼([RLS 브리지 → permVer 적용](./rls-bridge.md))가 JWT의 `pv` 클레임을 실시간 카운터와 비교합니다:

- 일치 → 요청을 정상 진행합니다.
- 토큰 스냅샷이 이전 버전임 → `PERMISSION_VERSION_STALE` (401)을 반환합니다.
  클라이언트의 리프레시 토큰 흐름이 최신 권한 집합을 담은 새 JWT를 발급하고, 원래 요청은 자동으로 재시도됩니다.
  다시 로그인할 필요가 없습니다.

전파 지연 시간(propagation window)은 RPC 왕복 1회 이내로 제한됩니다.

## 관리자 RPC 인터페이스 {#admin-rpc-surface}

플랫폼 측 엔드포인트는 `UsersService`에 위치하며 `admin.users.permissions` 권한으로 보호됩니다(레지스트리에서 `critical`로 선언되어 있어 일반 `admin` 역할에는 기본적으로 포함되지 않으며, 운영자가 명시적으로 부여해야 합니다):

```
adminListUserPermissions({ userId }): { permissions: string[] }
adminGrantUserPermission({ userId, permission })
adminRevokeUserPermission({ userId, permission })
adminSetUserPermissions({ userId, permissions: string[] })
```

조직 측 엔드포인트는 `Organizations`에 위치하며, 역할 할당에 사용되는 것과 동일한 `org.roles.assign` 권한을 사용합니다(직원별 오버라이드는 조직 내 역할 할당과 동일한 권한 영역에 속합니다):

```
grantEmployeePermission({ employeeId, permission })
revokeEmployeePermission({ employeeId, permission })
setEmployeePermissions({ employeeId, permissions: string[] })
```

## 참고 자료 {#see-also}

- [권한](./permissions.md) — 레지스트리, 문법, 매처.
- [RLS 브리지](./rls-bridge.md) — permVer 카운터 + 호출 래퍼.
- [감사 추적](./audit-trail.md) — 각 변경 작업이 기록하는 내용.
