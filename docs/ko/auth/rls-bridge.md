---
sidebar_position: 4
id: "ko/auth/rls-bridge"
slug: "/ko/docs/auth/rls-bridge"
title: "RLS 브리지"
description: "애플리케이션 권한을 PostgreSQL 행 수준 보안(RLS) 정책으로 전달하기 위한 설계 제안입니다."
locale: "ko"
canonicalId: "auth/rls-bridge"
canonicalSha256: "6d0b5a60e9e4e0dc"
---

# RLS 브리지 {#rls-bridge}

:::caution{title="설계 RFC"}
여기에 문서화된 RLS 브리지 스택(래퍼, `permVer` 적용, 제네릭 정책 프로젝션)은 계획된 아키텍처이며, 현재 Omnitron에 기본 포함되어 제공되는 기능은 아닙니다. 코드 발췌 내용은 자체 auth-utils 패키지에 구현할 때 참고할 수 있는 형태로 활용하세요.
:::

위에서 다룬 인증 계층은 **호출**을 제어합니다. `@kysera/rls`는 **행**을 제어합니다. 두 계층은 동일한 신원 정보인 사용자의 `AuthContext`를 사용하며, 이는 Netron 호출 래퍼에서 @kysera RLS AsyncLocalStorage 스코프로 브리지됩니다.

이 페이지에서는 래퍼, 정책 작성 형태, 그리고 래퍼의 핫 패스(hot path)를 공유하는 요청별 권한 버전(`permVer`) 적용 방식을 다룹니다.

## 공유 래퍼 {#the-shared-wrapper}

플리트 내의 모든 백엔드(예: `main`, `accounting`, `storage`, `messaging`, `analytics`)는 `@yourorg/auth-utils`의 동일한 `createRlsInvocationWrapper`를 연결합니다. 이 래퍼는 인증된 모든 RPC마다 **네 가지** 작업을 수행합니다:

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

`bootstrap.ts`에서:

```ts
auth: {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper({
    permVerRedis: deferredPermVerRedis.ref,
    activityRedis: deferredPermVerRedis.activityRef,
  }),
}
```

`deferredPermVerRedis` 참조는 DI 컨테이너에서 Redis를 해결할 수 있게 된 후 `afterCreate`에서 채워지며, 동일한 기반 클라이언트가 permVer 조회와 활동 기록(activity-touch) 싱크 역할을 모두 수행합니다.

### 사용자 활동 {#user-activity}

`touchUserActivity` 헬퍼는 원자적 연산인 `SET omni:activity:dirty:{userId} <iso-now> NX EX 60`을 수행합니다. 즉, 5개 백엔드 전체의 요청량과 무관하게 사용자당 60초에 최대 한 번만 Redis 쓰기가 발생합니다. `main`에 있는 전용 `UserActivityFlusherService`는 30초 간격으로 실행되어 dirty 네임스페이스를 SCAN하고, `GREATEST()`로 범위가 제한된 UPDATE FROM VALUES(단조 증가 및 멱등성 보장)를 통해 `users.last_active_at`을 일괄 업데이트한 뒤 해당 키들을 UNLINK합니다.

"사용자가 어떤 작업을 수행함"에서 "`users.last_active_at`이 갱신됨"까지의 최악 지연 시간은 `windowSeconds + flushIntervalMs` ≈ 90초입니다. 새로운 백엔드 간 RPC 트래픽은 발생하지 않으며, 각 백엔드는 공유 Redis 네임스페이스에 쓰기만 하고 `main`만 읽습니다.

## RLS 정책 {#rls-policies}

정책은 모든 SELECT / INSERT / UPDATE / DELETE 실행 전에 플러그인 내부에서 동작하는 테이블별 allow/deny/filter 규칙입니다. `defineRLSSchema`, `allow`, `deny`, `filter` 빌더는 실제 `@kysera/rls` API이며 `@omnitron-dev/titan-database/rls`에서 다시 내보내집니다. 조건 함수는 `PolicyEvaluationContext`를 전달받으며, 신원 정보는 `ctx.auth`로, 평가 대상 레코드는 `ctx.row`(조회/수정/삭제) 또는 `ctx.data`(생성)로 제공됩니다:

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

`ctx.auth`(`RLSAuthContext` 타입)는 `userId`, `roles`, `permissions`, `tenantId`, `attributes`, `isSystem`을 포함합니다. 브리지가 애플리케이션의 `AuthContext`로부터 이를 채워 넣으므로 DB 계층에서도 호출 측 게이트가 확인하는 것과 동일한 신원 정보를 참조하게 됩니다.

## STRICT 대 PERMISSIVE 플러그인 계층 {#strict-vs-permissive-plugin-tiers}

`allowUnfilteredQueries: true`가 설정된 단일 플러그인 인스턴스는 사실상 RLS를 권고 수준(advisory hint)으로 약화시켜 왔습니다. 스키마는 두 개의 플러그인 인스턴스를 통해 두 계층으로 분리됩니다:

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

| 계층        | 테이블                                                                     | 동작                                                                     |
|-------------|----------------------------------------------------------------------------|--------------------------------------------------------------------------|
| STRICT      | `audit_logs`, `platform_roles`, `users`, `user_sessions`, `organization_roles` | 인증 컨텍스트가 없는 쿼리 → 0개 행 반환 / 거부. `'system'` 우회 경로(escape hatch) 제공. |
| PERMISSIVE  | `posts`, `comments`, `organizations`, `employees`, `shops`, `products`, `orders`, `notifications`, `disputes` | 익명 공개 조회 허용. 인증된 호출자에게는 정책이 적용됨.                 |

마이그레이션, 백그라운드 워커, 명시적인 서비스 계층 트랜잭션을 위한 정당한 우회 경로로 `'system'` skipFor가 모든 정책에 내장되어 있습니다.

## permVer 카운터 {#permver-counter}

`perm-v:{userId}` Redis 키는 사용자의 유효 권한 집합을 변경하는 모든 코드 경로에서 증가합니다:

```ts
authService.bumpPermissionVersion(userId)     // single bump (INCR + EXPIRE)
authService.bumpPermissionVersionMany(userIds) // batched pipeline
```

증가 지점(프로덕션):

| 변경 작업                                         | 호출자                                            |
|---------------------------------------------------|---------------------------------------------------|
| 플랫폼 역할 변경 (`adminUpdateRole`)              | `UsersService.adminUpdateRole`                    |
| 사용자별 플랫폼 재정의 부여 / 회수                | `UserPermissionService.{grant,revoke,replaceAll}` |
| 직원별 조직 재정의 부여 / 회수                    | `EmployeePermissionService.{grant,revoke,replaceAll}` |
| 조직 소유권 강제 이전                             | `OrganizationsService.forceTransferOwnership`     |

JWT는 `pv` 클레임에 스냅샷을 담고 있습니다. 모든 백엔드의 호출 래퍼는 매 호출마다 실시간 카운터를 조회하며, 불일치 시 `PERMISSION_VERSION_STALE` (401)을 반환하고 클라이언트 갱신(refresh)을 통해 최신 권한 집합이 반영된 새 JWT를 발급합니다.

## Redis 장애 시 허용(fail-open) {#redis-fail-open}

permVer 확인은 최선 노력(best-effort) 방식으로 동작합니다. GET 요청 중 Redis 장애가 발생하면 `auth.session.fail_open` (MED-2)과 동일하게 `auth.permver.fail_open` 로그 태그와 함께 요청을 허용(fail-open)합니다. DB 측 세션 회수 경로가 여전히 최종 권한을 가진 킬 스위치(kill switch) 역할을 합니다.

## 참고 항목 {#see-also}

- [사용자별 재정의](./overrides.md) — 카운터 증가를 유발하는 작업.
- [감사 추적](./audit-trail.md) — 모든 카운터 증가는 이를 유발한 변경 작업과 함께 감사 로그에 기록됩니다.
- `@kysera/rls` 업스트림 문서 — 위 브리지 범위를 벗어나는 스키마 작성 세부 사항.
