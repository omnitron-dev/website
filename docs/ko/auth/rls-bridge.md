---
sidebar_position: 4
id: "ko/auth/rls-bridge"
slug: "/ko/docs/auth/rls-bridge"
title: "RLS 브리지"
description: "애플리케이션 권한을 PostgreSQL 행 수준 보안(RLS) 정책으로 전달하기 위한 설계 제안입니다."
locale: "ko"
canonicalId: "auth/rls-bridge"
canonicalSha256: "44ca43323cde0b20"
---

# RLS 브리지 {#rls-bridge}

:::caution{title="기본 제공 프리미티브와 애플리케이션 아키텍처 구분"}
저수준 RLS 브리지 프리미티브는 `@omnitron-dev/titan/netron/auth` 및 `@omnitron-dev/titan-database/rls`에 **이미 포함되어 제공됩니다**:
`mapAuthToRLSAuthContext`, `mapAuthToRLSContext`, `withAuthRLSContext`,
`withSystemRLSContext`, 그리고 `getCurrentRLSAuthContext`(`@omnitron-dev/titan/netron/auth`에서만 내보냄)와 가드 데코레이터인
`@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`,
`@RequirePermission`, `@RequireAdmin`, `@RlsProtected` 및 `RlsGuardError`가 제공됩니다
(참고: `@RequireRlsContext({ permissions })`는 **모두 일치(ALL-of)**를 확인하는 Netron `@Auth({ permissions })`와 달리 `.some(...)`을 통해 **하나라도 일치(ANY-of)**하는 권한을 확인합니다).
아래에 소개된 고수준 애플리케이션 래퍼(`createRlsInvocationWrapper`, Redis
`permVer` 강제 적용 및 `touchUserActivity` 플러셔)는 사용자의 애플리케이션 인증 패키지에서 직접 구성할 수 있는 참조 아키텍처입니다.
:::

위의 인증 레이어는 **호출**을 제어합니다. `@kysera/rls`는
**행**을 제어합니다. 두 레이어는 동일한 식별 정보인 사용자의
`AuthContext`를 사용하며, 이는 Netron 호출 래퍼에서
@kysera RLS AsyncLocalStorage 스코프로 브리지됩니다.

이 문서에서는 래퍼, 정책 작성 형태, 그리고 래퍼의 핫 패스(hot path)를
공유하는 요청별 권한 버전(`permVer`) 강제 적용 방식을
다룹니다.

## 공유 래퍼 {#the-shared-wrapper}

플리트 내의 모든 백엔드(예: `main`, `accounting`, `storage`,
`messaging`, `analytics`)는 `@yourorg/auth-utils`의 동일한
`createRlsInvocationWrapper`를 연결합니다. 이 래퍼는
인증된 모든 RPC에서 **네 가지** 작업을 수행합니다:

```ts
// packages/auth-utils/src/rls-invocation-wrapper.ts
export function createRlsInvocationWrapper(options) {
  return async (metadata, fn) => {
    const authCtx = metadata.get('authContext');
    if (!authCtx) return fn();                               // 1. anon → no RLS scope

    // 2. permVer check (stale-permissions defence)
    if (options.permVerRedis) {
      const tokenPv = authCtx.metadata?.pv ?? 0;
      const currentPv = parseInt(await options.permVerRedis.get(`perm-v:${authCtx.userId}`) ?? '0', 10);
      if (currentPv > tokenPv) {
        throw Object.assign(new Error('Permission version stale'), {
          code: 'PERMISSION_VERSION_STALE',
          statusCode: 401,
        });
      }
    }

    // 3. User-activity touch — debounced Redis marker that
    //    the flusher worker in `main` batches into
    //    `users.last_active_at`. Fire-and-forget; a Redis
    //    hiccup must never delay the request.
    if (options.activityRedis) {
      void touchUserActivity(options.activityRedis, authCtx.userId).catch(() => undefined);
    }

    // 4. RLS context propagation
    const rlsCtx = mapAuthToRLSContext(authCtx, { defaultTenantId: authCtx.metadata?.tenantId ?? 'default' });
    return rlsContext.runAsync(rlsCtx, fn);
  };
}
```

`bootstrap.ts`에서는 다음과 같이 구성합니다:

```ts
auth: {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper({
    permVerRedis: deferredPermVerRedis.ref,
    activityRedis: deferredPermVerRedis.activityRef,
  }),
}
```

`deferredPermVerRedis` 참조는 DI 컨테이너에서 Redis를 해결(resolve)할 수 있게 된 후
`afterCreate`에서 채워지며, 동일한 기본 클라이언트가
permVer 조회와 활동 기록(activity-touch) 싱크 두 가지 역할을 모두 수행합니다.

### 사용자 활동 {#user-activity}

`touchUserActivity` 헬퍼는 원자적 명령인
`SET omni:activity:dirty:{userId} <iso-now> NX EX 60`을 수행합니다. 즉,
5개 백엔드 전체의 요청량과 무관하게 사용자당 60초마다
최대 한 번의 Redis 쓰기만 발생합니다. `main`의 전용
`UserActivityFlusherService`는 30초 간격으로 실행되어
dirty 네임스페이스를 SCAN하고, `GREATEST()`로 범위가 제한된 UPDATE FROM
VALUES(단조 증가 및 멱등성 보장)로 `users.last_active_at`을
일괄 업데이트한 다음 키를 UNLINK합니다.

"사용자가 작업을 수행한 시점"부터 "`users.last_active_at`이
갱신되는 시점"까지의 최악의 경우 지연 시간은 `windowSeconds + flushIntervalMs` ≈ 90초입니다.
백엔드 간에 새로운 RPC 트래픽은 발생하지 않으며, 각 백엔드는
공유 Redis 네임스페이스에 쓰기만 하고 `main`만 이를 읽습니다.

## RLS 정책 {#rls-policies}

정책은 모든 SELECT / INSERT / UPDATE / DELETE 실행 전(BEFORE)에
플러그인 내부에서 실행되는 테이블별 허용/거부/필터 규칙입니다.
`defineRLSSchema`, `allow`, `deny`, `filter` 빌더는
`@omnitron-dev/titan-database/rls`에서 다시 내보내지는(re-export) 실제 `@kysera/rls` API입니다.
조건 함수는 `PolicyEvaluationContext`를 전달받으며, 여기서 식별 정보인 `ctx.auth`와
평가 대상 레코드인 `ctx.row`(조회/수정/삭제) 또는 `ctx.data`(생성)를 받습니다:

```ts
// rls-schema.ts
import { defineRLSSchema, allow } from '@omnitron-dev/titan-database/rls';

export const platformRLSSchema = defineRLSSchema<Database>({
  users: {
    policies: [
      allow('read', () => true, { name: 'publicProfiles' }),
      allow('update', (ctx) => ctx.auth.userId === ctx.row?.id, { name: 'ownUpdate' }),
      allow('update', (ctx) => {
        const targetRole = (ctx.row?.platformRole as string) ?? 'user';
        return canModerateUserWithRole(ctx.auth.roles, targetRole);
      }, { name: 'tieredAdminUpdate' }),
    ],
    skipFor: ['system'],
    defaultDeny: false,
  },
  // …
});
```

`ctx.auth`(`RLSAuthContext`)는 `userId`, `roles`,
`permissions`, `tenantId`, `attributes` 및 `isSystem`을 포함하며,
브리지가 애플리케이션의 `AuthContext`로부터 이를 채워 넣으므로
DB 레이어도 호출 측 게이트가 확인하는 것과 동일한 식별 정보를 보게 됩니다.

## STRICT vs PERMISSIVE 플러그인 계층 {#strict-vs-permissive-plugin-tiers}

`allowUnfilteredQueries: true`가 설정된 단일 플러그인 인스턴스는
역사적으로 RLS를 권고 수준(advisory hint)으로 약화시킵니다. 이에 따라
스키마는 두 개의 플러그인 인스턴스를 통해 두 계층으로 분리됩니다:

```ts
// modules/rbac/rls-plugins.ts
const strict = rlsPlugin({
  schema: platformRLSSchema,
  bypassRoles: ['superadmin'],
  requireContext: true,         // fail closed on missing context
  allowUnfilteredQueries: false, // fail closed on missing filters
});

const permissive = rlsPlugin({
  schema: platformRLSSchema,
  bypassRoles: ['superadmin'],
  requireContext: false,         // anonymous reads OK
  allowUnfilteredQueries: true,
});

for (const t of STRICT_RLS_TABLES) registerTablePlugins(t, […existing, strict]);
for (const t of PERMISSIVE_RLS_TABLES) registerTablePlugins(t, […existing, permissive]);
```

| 계층        | 테이블                                                                     | 동작                                                                |
|-------------|----------------------------------------------------------------------------|--------------------------------------------------------------------------|
| STRICT      | `audit_logs`, `platform_roles`, `users`, `user_sessions`, `organization_roles` | 인증 컨텍스트가 없는 쿼리 → 0개 행 반환 / 거부. `'system'` 우회 경로 제공. |
| PERMISSIVE  | `posts`, `comments`, `organizations`, `employees`, `shops`, `products`, `orders`, `notifications`, `disputes` | 익명 공개 읽기 가능. 인증된 호출자에게는 정책이 적용됨.    |

마이그레이션, 백그라운드 워커 및 명시적 서비스 레이어 트랜잭션을 위한
정당한 우회 경로로 모든 정책에 `'system'` skipFor가
기본으로 내장되어 있습니다.

## permVer 카운터 {#permver-counter}

`perm-v:{userId}` Redis 키는 사용자의 유효 권한 집합을
변경하는 모든 코드 경로에 의해 증가(bump)됩니다:

```ts
authService.bumpPermissionVersion(userId)     // single bump (INCR + EXPIRE)
authService.bumpPermissionVersionMany(userIds) // batched pipeline
```

증가 지점(프로덕션):

| 변경 작업                                          | 호출자                                            |
|---------------------------------------------------|---------------------------------------------------|
| 플랫폼 역할 변경 (`adminUpdateRole`)          | `UsersService.adminUpdateRole`                    |
| 사용자별 플랫폼 재정의 부여 / 회수         | `UserPermissionService.{grant,revoke,replaceAll}` |
| 직원별 조직 재정의 부여 / 회수          | `EmployeePermissionService.{grant,revoke,replaceAll}` |
| 조직 소유권 강제 이전                       | `OrganizationsService.forceTransferOwnership`     |

JWT는 `pv` 클레임에 이 스냅샷을 담고 있습니다. 모든 백엔드의
호출 래퍼는 모든 호출마다 실시간 카운터를 조회하며,
불일치 시 `PERMISSION_VERSION_STALE` (401)을 반환하여 클라이언트가
토큰을 갱신하고 최신 권한 집합이 담긴 새 JWT를 발급받도록 합니다.

## Redis fail-open {#redis-fail-open}

permVer 확인은 최선 노력(best-effort) 방식으로 동작합니다. GET 시 Redis 장애가 발생하면
`auth.session.fail_open` (MED-2)과 동일하게 `auth.permver.fail_open` 로그 태그와 함께
fail-open(통과 허용)으로 처리됩니다. DB 측 세션 폐기(session-revoke)
경로가 여전히 권위 있는 최종 차단 수단(kill switch)으로 유지됩니다.

## 참고 항목 {#see-also}

- [사용자별 재정의](./overrides.md) — 카운터 증가를 유발하는 항목입니다.
- [감사 추적](./audit-trail.md) — 모든 카운터 증가는 이를 유발한 변경 작업과 함께
  감사 로그에 기록됩니다.
- `@kysera/rls` 업스트림 문서 — 위 브리지 외의 스키마 작성
  세부 정보입니다.
