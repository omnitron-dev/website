---
id: "ko/titan/modules/rls"
slug: "/ko/docs/titan/modules/rls"
title: "RLS 컨텍스트 가드"
description: "기본 제공되는 컨텍스트 가드 데코레이터, 우회 동작 방식 및 데이터베이스 정책과의 경계를 설명합니다."
locale: "ko"
canonicalId: "titan/modules/rls"
canonicalSha256: "6810cb8b32351c96"
---

# RLS 컨텍스트 가드 {#rls-context-guards}

`@omnitron-dev/titan/module/rls`는 가드 데코레이터를 위한 공개 진입점입니다.
경로 이름과 달리 등록할 `RlsModule`을 내보내지는 않으며,
데코레이터가 현재 `@kysera/rls` 컨텍스트를 직접 읽습니다.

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

메서드를 호출하기 전에 신뢰할 수 있는 컨텍스트를 먼저 설정해야 합니다. 검증되지 않은
요청 데이터에서 전달된 컨텍스트는 인가 경계로 사용할 수 없습니다.

## 가드 및 동작 {#guards-and-behaviour}

| 내보내기 | 검사 항목 |
| --- | --- |
| `RequireRlsContext(options?)` | 컨텍스트 존재 여부 및 선택한 사용자, 테넌트, 역할, 권한 요구 사항 |
| `RequireUser()` | 컨텍스트에 사용자 포함 여부 |
| `RequireTenant()` | 컨텍스트에 테넌트 포함 여부 |
| `RequireRole(role)` | 컨텍스트에 사용자 및 지정된 역할 포함 여부 |
| `RequirePermission(permission)` | 컨텍스트에 사용자 및 지정된 권한 포함 여부 |
| `RequireAdmin()` | 컨텍스트가 명시적으로 `auth.isSystem`으로 표시되었는지 여부(`admin` 역할 문자열만으로는 불충분) |
| `RlsProtected(message?)` | 임의의 RLS 컨텍스트 존재 여부 |
| `getRlsGuardRequirements(target, key)` | 선언된 가드 메타데이터 조회 |
| `RlsGuardError` | 가드 요구 사항이 충족되지 않았을 때 발생하는 오류 |
| `RLS_GUARD_METADATA_KEY` | 선언된 요구 사항이 담긴 메타데이터 키 |

`RequireRlsContextOptions`는 `requireUser`, `requireTenant`,
`roles`, `permissions` 및 `message`를 받습니다. `roles`와 `permissions` 내부에서는
일치하는 항목이 **하나라도** 있으면 통과합니다. 두 그룹을 모두 지정한 경우에는
각 그룹이 모두 통과해야 합니다. `auth.isSystem`이 설정된 신뢰할 수 있는 컨텍스트는
**이러한 검사를 우회합니다**.

이 래퍼는 비동기로 동작합니다. 가드가 적용된 메서드는 비동기 호출을 기다리고(await),
허용되는 호출과 거부되는 호출을 모두 테스트하세요.

## 세 가지 독립된 경계 {#three-separate-boundaries}

1. [RPC 인증](../netron/authentication.md)은 신원(identity)을 확립합니다.
2. 컨텍스트 가드는 해당 컨텍스트에서 메서드를 실행할 수 있는지 제어합니다.
3. [데이터베이스 RLS](./database.mdx)는 읽거나 쓰는 행(row)을 제한합니다.

데코레이터만으로는 데이터베이스 행 정책을 설치하거나, 트랜잭션을 시작하거나,
원격 호출 전반에 걸쳐 신원을 전파하지 않습니다. 컨텍스트가 누락된 경우와
교차 테넌트 요청을 포함해 리포지토리 경계에서 테넌트 격리를 테스트해야 합니다.

더 포괄적인 [RLS 브리지](../../auth/rls-bridge.md)는 조합(composition)을 위한 설계
제안입니다. 권한 버전 관리 및 활동 추적 확장은 기본 제공되는 이러한 가드와는
별개입니다.
