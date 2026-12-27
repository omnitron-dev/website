---
id: "ko/titan/modules/rls"
slug: "/ko/docs/titan/modules/rls"
title: "RLS 컨텍스트 가드"
description: "제공되는 컨텍스트 가드 데코레이터, 우회 동작 방식 및 데이터베이스 정책과의 경계를 설명합니다."
locale: "ko"
canonicalId: "titan/modules/rls"
canonicalSha256: "b14bb0622e52de14"
---

# RLS 컨텍스트 가드 {#rls-context-guards}

`@omnitron-dev/titan/module/rls`는 가드 데코레이터를 위한 공개 진입점입니다. 경로와 달리 등록할 `RlsModule`을 내보내지는 않으며, 데코레이터가 현재 `@kysera/rls` 컨텍스트를 직접 읽습니다.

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

메서드를 호출하기 전에 신뢰할 수 있는 컨텍스트를 먼저 설정해야 합니다. 검증되지 않은 요청 데이터에서 전달된 컨텍스트는 인가 경계가 될 수 없습니다.

## 가드 및 동작 방식 {#guards-and-behaviour}

| 내보내기 | 검사 항목 |
| --- | --- |
| `RequireRlsContext(options?)` | 컨텍스트 존재 여부와 선택된 사용자, 테넌트, 역할 및 권한 요구 사항 |
| `RequireUser()` | 컨텍스트에 사용자가 포함되어 있는지 여부 |
| `RequireTenant()` | 컨텍스트에 테넌트가 포함되어 있는지 여부 |
| `RequireRole(role)` | 컨텍스트에 사용자와 지정된 역할이 포함되어 있는지 여부 |
| `RequirePermission(permission)` | 컨텍스트에 사용자와 지정된 권한이 포함되어 있는지 여부 |
| `RequireAdmin()` | 컨텍스트가 명시적으로 `auth.isSystem`으로 표시되었는지 여부(`admin` 역할 문자열만으로는 충분하지 않음) |
| `RlsProtected(message?)` | 임의의 RLS 컨텍스트가 존재하는지 여부 |
| `getRlsGuardRequirements(target, key)` | 선언된 가드 메타데이터 조회 |
| `RlsGuardError` | 가드 요구 사항이 충족되지 않았을 때 발생하는 오류 |
| `RLS_GUARD_METADATA_KEY` | 선언된 요구 사항을 담고 있는 메타데이터 키 |

`RequireRlsContextOptions`는 `requireUser`, `requireTenant`, `roles`, `permissions` 및 `message`를 받습니다. `roles`와 `permissions` 내에서는 일치하는 항목이 **하나라도** 있으면 통과합니다. 두 그룹을 모두 지정한 경우에는 각 그룹을 모두 통과해야 합니다. `auth.isSystem`이 설정된 신뢰할 수 있는 컨텍스트는 **이러한 검사를 우회합니다**.

래퍼는 비동기로 동작합니다. 가드가 적용된 메서드는 await하여 호출하고, 허용되는 호출과 거부되는 호출을 모두 테스트해야 합니다.

## Netron 인증을 RLS 컨텍스트로 연결하기 {#bridging-netron-auth-to-rls-context}

`@omnitron-dev/titan/netron/auth`(및 `@omnitron-dev/titan-database/rls`)는 인증된 Netron `AuthContext`를 `@kysera/rls` 실행 범위로 매핑하는 런타임 헬퍼를 내보냅니다:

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

매핑된 `RLSContext` 객체가 직접 필요한 경우에는 `mapAuthToRLSContext(auth, options?)`를 사용하고, `withSystemRLSContext`는 감사가 이루어지는 내부 작업에만 제한적으로 사용해야 합니다.

## 세 가지 분리된 경계 {#three-separate-boundaries}

1. [RPC 인증](../netron/authentication.md)은 신원을 확립합니다.
2. 컨텍스트 가드는 해당 컨텍스트에서 메서드를 실행할 수 있는지 제어합니다.
3. [데이터베이스 RLS](./database.mdx)는 읽거나 쓰는 행을 제한합니다.

데코레이터만으로는 데이터베이스 행 정책을 설치하거나, 트랜잭션을 시작하거나, 원격 호출 전반에 걸쳐 신원을 전파하지 않습니다. 컨텍스트가 누락된 경우와 교차 테넌트 요청을 포함하여 리포지토리 경계에서 테넌트 격리를 테스트해야 합니다.

보다 포괄적인 [RLS 브리지](../../auth/rls-bridge.md)는 조합을 위한 설계 제안입니다. 해당 문서의 권한 버전 및 활동 추적 확장은 여기에 제공되는 가드와는 별개입니다.
