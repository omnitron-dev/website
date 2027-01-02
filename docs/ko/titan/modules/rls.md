---
id: "ko/titan/modules/rls"
slug: "/ko/docs/titan/modules/rls"
title: "RLS 컨텍스트 가드"
description: "기본 제공되는 컨텍스트 가드 데코레이터, 우회(bypass) 동작 방식 및 데이터베이스 정책과의 경계를 설명합니다."
locale: "ko"
canonicalId: "titan/modules/rls"
canonicalSha256: "52b0a5767a2f1024"
---

# RLS 컨텍스트 가드 {#rls-context-guards}

`@omnitron-dev/titan/module/rls`는 가드 데코레이터를 위한 공개 진입점입니다. 경로 이름과 달리, 등록할 수 있는 `RlsModule`을 내보내지는 않습니다. 데코레이터는 현재 `@kysera/rls` 컨텍스트를 직접 읽습니다.

```typescript
import { RequireRlsContext } from '@omnitron-dev/titan/module/rls';

class TenantReports {
  @RequireRlsContext({ requireUser: true, requireTenant: true })
  async list() {
    // Query a repository whose row policies are configured separately.
    return [];
  }
}
```

메서드를 호출하기 전에 신뢰할 수 있는 컨텍스트를 설정해야 합니다. 검증되지 않은 요청 데이터로부터 제공된 컨텍스트는 인가 경계가 아닙니다.

## 가드 및 동작 방식 {#guards-and-behaviour}

| 내보내기 | 검사 내용 |
| --- | --- |
| `RequireRlsContext(options?)` | 컨텍스트 존재 여부와 함께 선택된 사용자, 테넌트, 역할 및 권한 요구 사항을 검사합니다 |
| `RequireUser()` | 컨텍스트에 사용자가 있는지 검사합니다 |
| `RequireTenant()` | 컨텍스트에 테넌트가 있는지 검사합니다 |
| `RequireRole(role)` | 컨텍스트에 사용자와 지정된 역할이 있는지 검사합니다 |
| `RequirePermission(permission)` | 컨텍스트에 사용자와 지정된 권한이 있는지 검사합니다 |
| `RequireAdmin()` | 컨텍스트가 명시적으로 `auth.isSystem`으로 표시되어 있는지 검사합니다. `admin` 역할 문자열만으로는 충분하지 않습니다 |
| `RlsProtected(message?)` | 임의의 RLS 컨텍스트가 존재하는지 검사합니다 |
| `getRlsGuardRequirements(target, key)` | 선언된 가드 메타데이터를 읽습니다 |
| `RlsGuardError` | 가드 요구 사항이 충족되지 않을 때 발생하는 오류입니다 |
| `RLS_GUARD_METADATA_KEY` | 선언된 요구 사항을 담고 있는 메타데이터 키입니다 |

`RequireRlsContextOptions`는 `requireUser`, `requireTenant`, `roles`, `permissions`, `message`를 받습니다. `roles`와 `permissions` 내에서는 일치하는 항목이 **하나라도** 있으면 통과합니다. 두 그룹을 모두 지정한 경우에는 각 그룹이 모두 통과해야 합니다. `auth.isSystem`이 설정된 신뢰할 수 있는 컨텍스트는 **이러한 검사를 우회합니다**.

이 래퍼는 비동기입니다. 가드가 적용된 메서드는 `await`로 호출하고, 허용되는 경우와 거부되는 경우를 모두 테스트해야 합니다.

## Netron 인증을 RLS 컨텍스트로 연결하기 {#bridging-netron-auth-to-rls-context}

`@omnitron-dev/titan/netron/auth`는 인증된 Netron `AuthContext`를 `@kysera/rls` 실행 스코프로 매핑하는 런타임 헬퍼를 내보냅니다(`@omnitron-dev/titan-database/rls`도 `mapAuthToRLSContext`, `withAuthRLSContext`, `withSystemRLSContext`, `RlsGuardError`를 다시 내보내며, `getCurrentRLSAuthContext`와 `type AuthContext`는 `@omnitron-dev/titan/netron/auth`에서만 내보냅니다):

```typescript
import {
  mapAuthToRLSContext,
  withAuthRLSContext,
  withSystemRLSContext,
  getCurrentRLSAuthContext,
  RlsGuardError,
  type AuthContext,
} from '@omnitron-dev/titan/netron/auth';

export async function runTenantQuery<T>(
  auth: AuthContext,
  run: () => Promise<T>,
): Promise<T> {
  try {
    return await withAuthRLSContext(auth, async () => {
      const current = getCurrentRLSAuthContext();
      if (!current) throw new Error('Missing RLS context');
      return run();
    });
  } catch (error) {
    if (error instanceof RlsGuardError) {
      throw new Error(`RLS guard denied: ${error.message}`);
    }
    throw error;
  }
}

// Explicit system scope for trusted background maintenance (bypasses RLS guards):
export async function runSystemMaintenance<T>(run: () => Promise<T>, tenantId?: string) {
  return withSystemRLSContext(run, tenantId);
}
```

매핑된 `RLSContext` 객체가 직접 필요한 경우에는 `mapAuthToRLSContext(auth, options?)`를 사용하고, `withSystemRLSContext`는 감사 대상인 내부 작업에만 제한적으로 사용해야 합니다.

## 세 가지 분리된 경계 {#three-separate-boundaries}

1. [RPC 인증](../netron/authentication.md)은 신원(identity)을 확립합니다.
2. 컨텍스트 가드는 메서드가 해당 컨텍스트에서 실행될 수 있는지 제어합니다.
3. [데이터베이스 RLS](./database.mdx)는 읽거나 쓰는 행(row)을 제한합니다.

데코레이터만으로는 데이터베이스 행 정책을 설치하거나, 트랜잭션을 시작하거나, 원격 호출 전반으로 신원을 전파하지 않습니다. 컨텍스트가 누락된 경우와 교차 테넌트(cross-tenant) 요청을 포함하여 리포지토리 경계에서 테넌트 격리를 테스트해야 합니다.

더 포괄적인 [RLS 브리지](../../auth/rls-bridge.md)는 조합(composition)을 위한 설계 제안입니다. 이 제안의 권한 버전(permission-version) 및 활동 추적(activity-tracking) 확장은 기본 제공되는 이러한 가드들과는 별개입니다.
