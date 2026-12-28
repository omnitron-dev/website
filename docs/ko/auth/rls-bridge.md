---
sidebar_position: 4
id: "ko/auth/rls-bridge"
slug: "/ko/docs/auth/rls-bridge"
title: "RLS 브리지"
description: "애플리케이션 권한을 PostgreSQL 행 수준 보안(RLS) 정책으로 전달하기 위한 설계 제안서입니다."
locale: "ko"
canonicalId: "auth/rls-bridge"
canonicalSha256: "0cd833488be9f571"
---

# RLS 브리지 {#rls-bridge}

:::caution{title="기본 제공 프리미티브와 애플리케이션 아키텍처 구분"}
저수준 RLS 브리지 프리미티브는 이미 `@omnitron-dev/titan/netron/auth`와 `@omnitron-dev/titan-database/rls`에 **기본 포함되어 제공됩니다**:
`mapAuthToRLSAuthContext`, `mapAuthToRLSContext`, `withAuthRLSContext`,
`withSystemRLSContext`, `getCurrentRLSAuthContext`와 가드 데코레이터
`@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`,
`@RequirePermission`, `@RequireAdmin`, `@RlsProtected`, 그리고 `RlsGuardError`가 여기에 해당합니다.
아래에 제시된 상위 수준의 애플리케이션 래퍼(`createRlsInvocationWrapper`, Redis
`permVer` 강제 적용, `touchUserActivity` 플러셔)는 사용자 애플리케이션의 인증 패키지에서 직접 조합해 구성하는 참조 아키텍처입니다.
:::

위의 인증 계층은 **호출(call)**을 제어하고, `@kysera/rls`는 **행(row)**을 제어합니다. 두 계층은 동일한 신원 정보인 사용자의 `AuthContext`를 사용하며, 이 정보는 Netron 호출 래퍼에서 @kysera RLS AsyncLocalStorage 스코프로 브리지됩니다.

이 문서는 래퍼, 정책 작성 형태, 그리고 래퍼의 핫 패스(hot path)를 공유하는 요청별 권한 버전(`permVer`) 강제 적용 방식을 다룹니다.

## 공용 래퍼 {#the-shared-wrapper}

전체 백엔드 플릿(예: `main`, `accounting`, `storage`, `messaging`, `analytics`)은 모두 `@yourorg/auth-utils`에서 제공하는 동일한 `createRlsInvocationWrapper`를 연결해 사용합니다. 이 래퍼는 인증된 모든 RPC에서 **네 가지** 작업을 수행합니다:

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

`deferredPermVerRedis` 참조는 DI 컨테이너에서 Redis를 해결할 수 있게 되는 `afterCreate` 단계에서 채워집니다. 동일한 기본 클라이언트가 `permVer` 조회와 활동 기록(activity-touch) 싱크 두 가지 역할을 모두 수행합니다.

### 사용자 활동 {#user-activity}

`touchUserActivity` 헬퍼는 원자적 명령인 `SET omni:activity:dirty:{userId} <iso-now> NX EX 60`을 실행하여, 다섯 개 백엔드 전체의 요청량과 무관하게 사용자당 60초에 최대 한 번만 Redis 쓰기를 수행합니다. `main`에 있는 전용 `UserActivityFlusherService`는 30초 간격으로 실행되어 dirty 네임스페이스를 SCAN하고, `GREATEST()`로 제한된 UPDATE FROM VALUES(단조 증가하며 멱등적임)를 통해 `users.last_active_at`을 일괄 업데이트한 뒤 해당 키들을 UNLINK합니다.

"사용자가 작업을 수행한 시점"부터 "`users.last_active_at`이 갱신되는 시점"까지의 최악 지연 시간은 `windowSeconds + flushIntervalMs` ≈ 90초입니다. 백엔드 간 새로운 RPC 트래픽은 발생하지 않으며, 각 백엔드는 공유 Redis 네임스페이스에 쓰기만 하고 `main`만 이를 읽습니다.

## RLS 정책 {#rls-policies}

정책은 모든 SELECT / INSERT / UPDATE / DELETE 실행 전에 플러그인 내부에서 동작하는 테이블별 허용(allow)/거부(deny)/필터(filter) 규칙입니다. `defineRLSSchema`, `allow`, `deny`, `filter` 빌더는 `@omnitron-dev/titan-database/rls`에서 다시 내보내는(re-export) 실제 `@kysera/rls` API입니다. 조건 함수는 `PolicyEvaluationContext`를 전달받으며, 신원 정보는 `ctx.auth`로, 평가 대상 레코드는 `ctx.row`(조회/수정/삭제) 또는 `ctx.data`(생성)로 접근합니다:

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

`ctx.auth`(`RLSAuthContext`)는 `userId`, `roles`, `permissions`, `tenantId`, `attributes`, `isSystem`을 포함하며, 브리지가 애플리케이션의 `AuthContext`로부터 이를 채워 넣으므로 DB 계층도 호출 측 가드가 확인하는 것과 동일한 신원 정보를 참조하게 됩니다.

## STRICT vs PERMISSIVE 플러그인 티어 {#strict-vs-permissive-plugin-tiers}

`allowUnfilteredQueries: true`가 설정된 단일 플러그인 인스턴스는 RLS를 권고 수준(advisory hint)으로 약화시키는 경향이 있습니다. 이를 방지하기 위해 두 개의 플러그인 인스턴스를 사용하여 스키마를 두 티어로 분리합니다:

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

| 티어 | 테이블 | 동작 |
|-------------|----------------------------------------------------------------------------|--------------------------------------------------------------------------|
| STRICT | `audit_logs`, `platform_roles`, `users`, `user_sessions`, `organization_roles` | 인증 컨텍스트가 없는 쿼리 → 0행 반환 / 거부. `'system'` 예외 경로 제공. |
| PERMISSIVE | `posts`, `comments`, `organizations`, `employees`, `shops`, `products`, `orders`, `notifications`, `disputes` | 익명 공개 조회 허용. 인증된 호출자에게는 정책 적용. |

모든 정책에는 마이그레이션, 백그라운드 워커, 명시적 서비스 계층 트랜잭션을 위한 정당한 예외 경로로 `'system'` skipFor가 내장되어 있습니다.

## permVer 카운터 {#permver-counter}

`perm-v:{userId}` Redis 키는 사용자의 유효 권한 집합을 변경하는 모든 코드 경로에서 증가(bump)됩니다:

```ts
authService.bumpPermissionVersion(userId)     // single bump (INCR + EXPIRE)
authService.bumpPermissionVersionMany(userIds) // batched pipeline
```

증가 지점(프로덕션):

| 변경 작업 | 호출자 |
|---------------------------------------------------|---------------------------------------------------|
| 플랫폼 역할 변경 (`adminUpdateRole`) | `UsersService.adminUpdateRole` |
| 사용자별 플랫폼 재정의(override) 부여 / 회수 | `UserPermissionService.{grant,revoke,replaceAll}` |
| 직원별 조직 재정의(override) 부여 / 회수 | `EmployeePermissionService.{grant,revoke,replaceAll}` |
| 조직 소유권 강제 이전 | `OrganizationsService.forceTransferOwnership` |

JWT는 `pv` 클레임에 스냅샷을 담아 전달합니다. 모든 백엔드의 호출 래퍼는 매 호출마다 실시간 카운터를 확인하며, 불일치 시 `PERMISSION_VERSION_STALE` (401)을 반환하여 클라이언트가 토큰을 갱신하고 최신 권한 집합이 담긴 새 JWT를 발급받도록 합니다.

## Redis fail-open {#redis-fail-open}

`permVer` 검사는 최선 노력(best-effort) 방식으로 동작합니다. GET 요청 중 Redis 장애가 발생하면 `auth.session.fail_open` (MED-2)과 동일하게 `auth.permver.fail_open` 로그 태그를 남기고 fail-open으로 통과합니다. DB 측 세션 회수(session-revoke) 경로가 여전히 최종적인 킬 스위치(kill switch) 역할을 합니다.

## 참고 항목 {#see-also}

- [사용자별 권한 재정의](./overrides.md) — 버전 증가를 유발하는 조건을 설명합니다.
- [감사 추적](./audit-trail.md) — 모든 버전 증가는 이를 유발한 변경 작업과 함께 감사 로그에 기록됩니다.
- `@kysera/rls` 업스트림 문서 — 위의 브리지를 넘어서는 스키마 작성 세부 사항을 다룹니다.
