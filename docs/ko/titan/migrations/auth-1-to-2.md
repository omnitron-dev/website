---
sidebar_position: 50
id: "ko/titan/migrations/auth-1-to-2"
slug: "/ko/docs/titan/migrations/auth-1-to-2"
title: "Auth v1 → v2 마이그레이션"
description: "예정된 권한 부여 모델로 애플리케이션을 이전하기 위한 설계 제안서입니다."
locale: "ko"
canonicalId: "titan/migrations/auth-1-to-2"
canonicalSha256: "92fe5050cc5cb8e8"
---

# 마이그레이션: Auth v1 → v2 {#migration-auth-v1-v2}

:::caution{title="설계 RFC"}
이 마이그레이션 계획은 [인증 및 권한 부여](../../auth/index.md)에 문서화된 예정된 권한 부여 스택과 함께 제공됩니다. 통합 권한 엔진, `pv` 클레임, 그리고 RLS 브리지는 목표 형태이며 현재 Omnitron 빌드에 실제로 출시된 변경 사항이 아닙니다. 아래 단계들은 해당 스택을 도입하는 플랫폼 팀에 전달할 업그레이드 계약으로 간주하시기 바랍니다.
:::

Auth 표면에는 통합 권한 엔진, 데코레이터 파사드, 사용자별 재정의, 실시간 `permVer` 전파, 그리고 더 엄격해진 RLS 계층화가 추가되었습니다. 와이어 수준(wire-level) JWT 형태에는 새로운 클레임 하나(`pv`)가 추가되었으며, 그 외의 모든 요소는 하위 호환되거나 codemod로 변환 가능합니다.

이 페이지에서는 통합 이전 표면에서 업그레이드하는 기존 애플리케이션의 호출 지점(call-site) 변경 사항을 나열합니다.

## 요약 (TL;DR) {#tldr}

| 변경 전 | 변경 후 |
|---|---|
| `@Public({auth:{roles:['admin','superadmin'], permissions:['admin.users.ban']}})` | `@RequirePlatformPermission('admin.users.ban', { roles: ['admin','superadmin'] })` |
| `@Public({auth:{permissions:['admin.users.list']}})` | `@RequirePlatformPermission('admin.users.list')` |
| 서비스 메서드 `this.requirePermission(actor, orgId, 'shops.create')` | (점진적으로) RPC에 `@RequireOrgPermission('org.shops.create')` 적용; 심층 방어를 위해 서비스 계층 가드 유지 |
| 프론트엔드 `user.platformRole === 'admin'` | `usePermission('admin.x.y')` / `<PermissionGuard permission="admin.x.y">` |
| 프론트엔드 `<RoleGuard roles={['admin','superadmin']}>` | `<PermissionGuard anyOf={['admin.users.list', 'admin.audit.view', …]}>` |
| 세 파일에 인라인으로 작성된 `ADMIN_ROLES = ['admin','superadmin']` | `import { ADMIN_ROLES, isAdminRole } from 'src/auth/admin-roles'` |

## 권한 문자열 {#permission-strings}

권한 키는 변경되지 않았습니다. 권한 집합은 **확장**되었으며(새 항목: `admin.users.permissions`, `admin.orgs.*`, `admin.security.impersonate`, 전체 `org.*` 레지스트리), 기존 키도 계속 작동합니다. 매처(matcher)는 이제 모든 범위에서 일관되게 동작합니다. 와일드카드(`admin.*`)와 계층적 접두사 부여(`admin.users`는 `admin.users.ban`을 부여함)는 플랫폼과 조직(org)에서 동일하게 작동합니다.

## 데코레이터 파사드 {#decorator-façades}

`@RequirePlatformPermission` 및 `@RequireOrgPermission` 데코레이터는 다음과 같이 컴파일됩니다:

| 데코레이터 | 기반 표현 |
|---|---|
| `@RequirePlatformPermission(p)` | `@Public({auth:{permissions:[p]}})` |
| `@RequirePlatformPermission(p, { roles })` | `@Public({auth:{permissions:[p], roles}})` |
| `@RequireOrgPermission(p)` | `@Public({auth:{policies:[org-permission:p:default]}})` |
| `@RequireOrgPermission(p, { argIndex, field })` | `@Public({auth:{policies:[org-permission:p:argIdx.field]}})` |
| `@RequireAnyOrgPermission([a, b])` | `@Public({auth:{policies:[org-permission:any:a,b:default]}})` |
| `@RequirePlatformOrOrgPermission(plat, org)` | OR 복합 (platform \|\| org) |

마이그레이션은 기계적으로 수행할 수 있습니다. 미리 빌드된 codemod(`scripts/migrate-auth-decorators.mjs`에 위치)가 두 형태를 모두 처리하며, 또는 `@Public({ auth: { `를 grep으로 검색해 직접 다시 작성할 수도 있습니다. 플랫폼 변형이 압도적으로 가장 흔합니다.

## `permVer` JWT 클레임 {#permver-jwt-claim}

액세스 토큰에 하나의 클레임이 추가되었습니다:

```ts
{
  sub: '<userId>',
  roles: [...],
  permissions: [...],
  pv: 7,                  // ← NEW. Snapshot of user's permission-version counter at mint time.
  // ... existing claims
}
```

`pv`를 확인하지 **않는** 검증기(verifier)는 계속 작동하며 해당 필드는 무시됩니다. `@yourorg/auth-utils`의 `createRlsInvocationWrapper`를 사용하는 검증기는 `permVerRedis` 클라이언트를 전달하면 즉시 `pv` 강제를 적용받게 됩니다.

클라이언트 측 핸들러는 `PERMISSION_VERSION_STALE` (401)을 `TOKEN_EXPIRED`와 동일하게 처리하여 갱신(refresh) 흐름을 트리거하고 호출을 재시도해야 합니다. 표준 구현에서는 Netron RPC 래퍼의 기존 401 갱신 로직에 세 줄만 추가하면 됩니다.

## 사용자별 권한 재정의 {#per-user-permission-overrides}

새로운 표면이므로 기존 앱에서 수행해야 할 마이그레이션은 없으며, 재정의(override) 도입은 순수하게 추가적인 작업입니다. 관련 구성 요소는 다음과 같습니다:

- DB: `users.customPermissions: jsonb` (마이그레이션 045).
- 서비스: `UserPermissionService.{grant, revoke, replaceAll, list}`.
- RPC: `UsersService`의 `adminListUserPermissions` / `adminGrantUserPermission` / `adminRevokeUserPermission` / `adminSetUserPermissions` (게이트 권한: `admin.users.permissions`).
- `EmployeePermissionService`를 통한 `employees.customPermissions`의 동일한 조직 범위 형태.

런타임 동작에 대한 자세한 내용은 [사용자별 재정의](../../auth/overrides.md)를 참조하시기 바랍니다.

## RLS 플러그인 분리 {#rls-plugin-split}

수정 전의 단일 `rlsPlugin({ allowUnfilteredQueries: true, requireContext: false })`는 두 개의 플러그인 인스턴스로 대체됩니다:

```ts
const strict = rlsPlugin({ schema, bypassRoles: ['superadmin'], requireContext: true,  allowUnfilteredQueries: false });
const permissive = rlsPlugin({ schema, bypassRoles: ['superadmin'], requireContext: false, allowUnfilteredQueries: true });

for (const t of STRICT_RLS_TABLES) registerTablePlugins(t, [...existing, strict]);
for (const t of PERMISSIVE_RLS_TABLES) registerTablePlugins(t, [...existing, permissive]);
```

애플리케이션에 인증된 컨텍스트 없이 STRICT 테이블(`audit_logs`, `platform_roles`, `users`, `user_sessions`, `organization_roles`)에 접근하는 백그라운드 워커나 스크립트가 있는 경우, 반드시 `'system'` 역할 컨텍스트로 진입해야 합니다. 기존처럼 컨텍스트 누락을 통한 암묵적 우회는 더 이상 허용되지 않습니다.

브리지 계약 및 `'system'` 탈출구(escape hatch)에 대해서는 [RLS 브리지](../../auth/rls-bridge.md)를 참조하시기 바랍니다.

## 프론트엔드 {#frontend}

프레젠테이션 게이트가 두 가지 프리미티브로 분리되었습니다:

```tsx
// Capability-based (preferred for new surfaces)
<PermissionGuard permission="admin.users.ban">…</PermissionGuard>

// Any-of (for routes accessible to multiple roles via different perms)
<PermissionGuard anyOf={['admin.users.list', 'admin.audit.view']}>…</PermissionGuard>

// Role-set (kept for the rare legitimate role-set semantics)
<RoleGuard roles={['admin', 'superadmin']}>…</RoleGuard>
```

`/admin` 섹션 게이트는 가장 영향력이 큰 마이그레이션이었습니다. 이전에는 하드코딩된 `['admin','superadmin']` 역할 집합으로 인해 `moderator`와 `security`가 차단되었으나, 이제는 공통 관리자 권한 any-of를 사용하는 `PermissionGuard`를 통해 최소 한 가지 이상의 관리자 역량을 보유한 모든 계층에 해당 섹션이 열립니다.

## DTO — 제거된 행위자(actor) 필드 {#dtos--removed-actor-fields}

모든 `admin*` RPC DTO에서 `adminId: string` 필드가 제거되었습니다. `getProfile` / `getProfileByUsername` / `getFollowers` / `getFollowing`의 `viewerId`도 마찬가지입니다. 서버는 검증된 JWT로부터 `actorId()`를 통해 행위자(actor)를 도출하므로, 클라이언트가 다른 관리자인 것처럼 행세해 요청할 수 있는 경로가 더 이상 존재하지 않습니다.

클라이언트가 이러한 필드를 전송하고 있었다면 새로운 DTO가 `zod` 경계에서 이를 거부하므로 호출에서 해당 필드를 삭제하시기 바랍니다.

## 빠른 정상 동작 확인 {#quick-sanity-check}

업그레이드 후 모든 백엔드는 다음을 충족해야 합니다:

1. 오류 없이 `omnitron`을 통해 부팅합니다.
2. `/health`에서 `HTTP 200`을 반환합니다.
3. 첫 번째 인증된 호출에서 아무것도 로깅하지 않거나(정상 경로), Redis에 연결할 수 없는 경우 `auth.session.fail_open`(MED-2 텔레메트리 태그)을 로깅합니다.

역할이 변경되는 순간 `PERMISSION_VERSION_STALE` (401)이 발생하는 것은 새로운 정상 동작이며, 클라이언트 리프레시 토큰 흐름이 이를 투명하게 처리합니다.
