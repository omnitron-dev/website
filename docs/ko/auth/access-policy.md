---
id: "ko/auth/access-policy"
slug: "/ko/docs/auth/access-policy"
title: "공유 접근 정책"
description: "발급자, 서버 및 인터페이스 간에 공유되는 작고 이식 가능한 역할 및 권한입니다."
locale: "ko"
canonicalId: "auth/access-policy"
canonicalSha256: "d0a2dde153e8d4b2"
---

# 공유 접근 정책 {#shared-access-policy}

`@omnitron-dev/access`는 의존성 없이 구현된 정책 코어입니다. 브라우저, 서버, 워커에서 모두 실행됩니다. 고유한 역할 어휘와 권한 카탈로그를 직접 정의하거나 선택적 플랫폼 프리셋을 가져와 사용할 수 있습니다. 인증, 영속성, 리소스 소유권 및 인프라는 별도의 선택 사항으로 유지됩니다.

[Omnitron 패키지 레지스트리](../getting-started/package-registry.md)에서 설치합니다:

```bash
pnpm add @omnitron-dev/access
```

## 필요한 항목만 정확하게 선택하기 {#choose-exactly-what-you-need}

| 진입점 | 포함 항목 |
| --- | --- |
| `@omnitron-dev/access` | 역할 팩토리 및 권한 기본 요소 |
| `@omnitron-dev/access/roles` | `createRoleHierarchy`, `RoleDefinition`, `RoleHierarchy` |
| `@omnitron-dev/access/permissions` | 매칭, 컴파일된 검사, 카탈로그 헬퍼 및 타입 |
| `@omnitron-dev/access/platform` | 선택적 `user` → `superadmin` 프리셋 |
| `@omnitron-dev/access/session-policy` | `evaluateSessionPolicy`, `SessionPolicy`, `SessionFacts`, `SessionPolicyDecision` |
| `@omnitron-dev/titan-auth/access` | 코어 및 플랫폼 프리셋용 호환성 파사드 |

이 패키지는 `sideEffects: false`가 설정된 ESM 및 타입 선언 파일을 제공합니다. Node 내장 모듈, JWT 라이브러리, Titan 컨테이너, React 또는 네트워크 클라이언트를 전혀 가져오지 않습니다. 세분화된 경로 임포트와 루트에서의 명명된 임포트 모두 트리 셰이킹을 지원합니다. 권한 헬퍼를 임포트하더라도 플랫폼 계층 구조가 생성되지는 않습니다.

## 역할 정책 정의하기 {#define-a-role-policy}

```ts
import { createRoleHierarchy } from '@omnitron-dev/access/roles';

export const rolePolicy = createRoleHierarchy({
  reader: { level: 0 },
  author: { level: 10, inherits: ['reader'] },
  reviewer: { level: 20, inherits: ['reader'] },
  editor: { level: 30, inherits: ['author', 'reviewer'] },
  owner: { level: 40, inherits: ['editor'], assignable: false },
});

rolePolicy.expandRoles('reviewer'); // ['reader', 'reviewer']
rolePolicy.canSeeRole(['editor'], 'editor'); // true: visible peers
rolePolicy.canModerateRole(['editor'], 'editor'); // false: strictly higher rank required
rolePolicy.assignableRolesFor(['owner'], ['reader', 'editor', 'owner']);
// ['reader', 'editor']; nonassignable roles stay out of selection lists
```

등급(rank)과 상속(inheritance)은 서로 다른 문제를 해결합니다. `level`은 가시성, 관리(moderation) 및 할당 순서를 결정하며, `inherits`는 기능을 명시적으로 추가합니다. 검토자(reviewer)는 작성자(author)보다 높은 등급을 갖지만 작성 권한을 상속받지는 않습니다. 동일한 등급의 연구(research) 역할과 고객(customer) 역할은 서로 독립적으로 유지될 수 있습니다. 상속 관계는 비순환(acyclic)이어야 하며, 알 수 없는 상위 역할, 잘못된 등급 및 빈 정의는 생성 시 실패합니다.

정의는 복사되며 확장 결과는 미리 계산됩니다. 반환된 배열로는 정책을 변경할 수 없습니다. 독립적인 애플리케이션들은 전역 설정이나 공유 상태 없이도 역할 이름을 재사용할 수 있습니다.

| 연산 | 계약 |
| --- | --- |
| `rolePriority(role)` | 알려진 등급; 알 수 없거나 `null` 또는 `undefined`인 경우 `-1` |
| `effectiveLevel(roles)` | 인식된 가장 높은 등급; 존재하지 않는 경우 `-1` |
| `canSeeRole(actorRoles, targetRole)` | 행위자(actor)의 등급 이하인 알려진 대상 역할 여부 |
| `canModerateRole(actorRoles, targetRole)` | 행위자의 등급보다 엄격하게 낮은 알려진 대상 역할 여부 |
| `visibleRolesFor(actorRoles, candidates)` | 가시성 규칙을 사용하여 후보 역할을 필터링 |
| `assignableRolesFor(actorRoles, candidates, currentRole?)` | 등급 내의 알려진 할당 가능한 후보 역할; 전달된 현재 역할은 제외 |
| `expandRoles(role)` / `expandRoleSet(roles)` | 일관되고 중복이 제거된 상속 확장 |
| `priorities` | SQL 생성과 같은 어댑터용으로 동결(frozen)되고 프로토타입이 없는 조회 객체 |

알 수 없는 역할은 절대 가시성, 관리 또는 할당의 대상이 되지 않습니다. 확장은 독립적인 역할을 사용하는 애플리케이션을 위해 알 수 없는 클레임을 보존하지만, 문자열을 보존한다고 해서 그 권한이 부여되는 것은 아닙니다. 정책을 호출하기 전에 주체(principal)를 인증하고, 저장된 부여 권한(grant)을 카탈로그와 대조하여 검증하세요.

## 권한 카탈로그 공유하기 {#share-a-permission-catalog}

```ts
import {
  definePermission, isValidPermissionKey, createPermissionChecker, resolvePermissions,
} from '@omnitron-dev/access/permissions';

export const catalog = [
  definePermission('workspace.documents.read', 'workspace', 'documents', 'content',
    'Read documents', 'Read documents in the current workspace'),
  definePermission('workspace.documents.edit', 'workspace', 'documents', 'content',
    'Edit documents', 'Change documents in the current workspace', 'high'),
];

isValidPermissionKey('workspace.documents.*', catalog); // true
const allows = createPermissionChecker(['workspace.documents.*'], 'explicit');
allows('workspace.documents.edit'); // true
resolvePermissions(['workspace.documents.*'], catalog, 'explicit');
// ['workspace.documents.read', 'workspace.documents.edit']
```

`PermissionDefinition<Scope>`는 애플리케이션의 범위(scope) 어휘를 그대로 유지합니다. `domain`, `category`, `label`, `description` 및 `risk`는 관리 인터페이스를 지원하기 위한 필드이며 매칭 동작에는 영향을 주지 않습니다. 새 부여 권한을 검증하기 전에 카탈로그를 관련 범위로 제한하세요. 검증기는 `*`를 허용하므로, 이를 누가 위임할 수 있는지는 별도로 강제해야 합니다.

## 매칭 시맨틱을 명시적으로 선택하기 {#select-matching-semantics-explicitly}

| 부여된 권한 → 필요한 권한 | `explicit` | `hierarchical` (기본값) |
| --- | --- | --- |
| `documents.read` → `documents.read` | true | true |
| `documents` → `documents.read` | false | true |
| `documents.*` → `documents.read` | true | true |
| `documents.*` → `documents` | false | false |
| `documents.*` → `documents.` | true, 전송 계층 호환성 | false |
| `document` → `documents.read` | false | false |
| `research` → `research:read` | false | false |
| `*` → 모든 키 | true | true |

점(`.`)은 계층 구조를 정의하며, 콜론(`:`)은 리터럴 문자로 취급됩니다. 범용 glob이나 정규 표현식 문법은 지원하지 않습니다. 전체 `*`와 접미사 `.*`만 와일드카드 의미를 가집니다. 애플리케이션의 카탈로그에서는 검증되고 비어 있지 않은 구체적인 키를 사용하는 것이 좋습니다.

`permissionGrants`는 단일 부여 권한을 비교합니다. `hasPermission`은 목록을 스캔하여 필요한 키 하나를 찾습니다. `createPermissionChecker`는 부여 권한의 스냅샷을 한 번만 생성하고, 정확한 `Set` 조회를 사용하며 필요한 키의 점(`.`) 경계를 탐색합니다. 따라서 반복적인 검사 시 매번 모든 부여 권한을 스캔하지 않습니다. 주체나 부여 권한이 변경된 후에는 검사기를 다시 생성해야 하며, 요청 간에 전역 검사기를 유지해서는 안 됩니다.

`hasAllPermissions`와 `hasAnyPermission`은 호출당 한 번만 컴파일합니다. 요구 사항이 비어 있으면 전체 일치(all-of)는 충족되고 부분 일치(any-of)는 실패합니다. `resolvePermissions`는 인식된 유효 키들을 카탈로그 순서대로 반환합니다. `expandWildcards`는 호환성 헬퍼로, 와일드카드는 확장하지만 등록되지 않은 항목을 포함한 구체적인 부여 권한은 그대로 유지합니다.

## 인증과 정책 집행 조합하기 {#compose-authentication-and-enforcement}

- 불투명(opaque) 세션을 사용하는 경우, 세션 어댑터에서 계정과 부여 권한을 로드한 뒤 순수 정책을 평가합니다. JWT와 Titan Auth는 필요하지 않습니다.
- [shared-session 프리셋](../titan/modules/shared-session.md)을 사용하는 경우 `roleExpander: rolePolicy.expandRoleSet`을 전달합니다. 토큰 발급과 검증 시 동일한 정의를 사용하세요. 발급자, 세션 네임스페이스 및 해지 정책은 인증 어댑터에 유지합니다.
- Netron의 `@Auth` 게이트에서는 권한 매칭이 **explicit** 모드로 유지됩니다. 기존 헬퍼들은 해당 전송 계약을 변경하지 않고 이 코어에 위임하도록 동작합니다.
- UI에서는 동일한 카탈로그와 매처를 사용하여 표시할 작업을 결정합니다. 단, 모든 변경 작업에는 여전히 현재 권한을 기준으로 한 서버 측 결정이 필요합니다.

역할을 할당하기 전에 행위자가 대상의 현재 역할을 관리할 수 있는지 확인하고, 요청된 역할을 허용된 선택지와 대조하여 검증하며, 본인 수정 제한 및 테넌트 규칙을 적용해야 합니다. 드롭다운의 선택지만으로는 접근 제어가 되지 않습니다. SQL 필터링 시에는 등급을 비교하기 전에 알 수 없는 대상 등급을 먼저 거부하세요. `-1 <= 3` 비교만으로는 알 수 없는 역할이 잘못 노출될 수 있습니다. 정책 조회에 실패하면 접근을 거부해야 합니다. 빈 제외 목록은 무제한 허용을 의미하기 때문입니다.

서비스 ID는 사람 사용자의 역할 등급과 분리됩니다. `service_role`이라는 이름의 클레임 자체만으로는 머신을 인증하거나 리소스 정책을 우회할 수 없습니다. 신뢰할 수 있는 인증 경계만이 해당 ID를 확립할 수 있습니다.

## 세션 정책 제약 조건 평가하기 {#evaluate-session-policy}

이미 인증된 세션에 대해 전송 및 스토리지에 독립적인 제약 조건을 적용하려면 `@omnitron-dev/access/session-policy`를 사용합니다:

```typescript
import {
  evaluateSessionPolicy,
  type SessionPolicy,
  type SessionFacts,
} from '@omnitron-dev/access/session-policy';

const policy: SessionPolicy = {
  requireMfa: true,
  maxSessionDuration: 480, // absolute age in minutes; token refresh does not reset it
  timeWindows: [
    { days: [1, 2, 3, 4, 5], startHour: 8, endHour: 20, timezone: 'UTC' },
  ],
};

const facts: SessionFacts = {
  hasMfa: true,
  createdAt: Date.now() - 60_000,
};

const decision = evaluateSessionPolicy(policy, facts);
// { allowed: true } or { allowed: false, reason: 'invalid_policy' | 'mfa_required' | 'session_expired' | 'outside_time_window' }
```

`evaluateSessionPolicy`는 알 수 없는 키, 잘못된 기간(duration), 형식이 잘못된 시간대 창(최대 64개, 유효한 IANA 시간대 이름) 또는 미래 시점의 `createdAt` 타임스탬프가 입력되면 fail-closed 방식으로 접근을 거부합니다. 자정을 넘기는 시간대 창(`startHour > endHour`)은 해당 시간대의 타임존을 기준으로 지정된 각 요일의 `startHour`부터 다음 날의 `endHour`까지 적용됩니다. `null`을 전달하면 추가 제약 조건 없이 세션을 명시적으로 허용합니다.

## 선택적 플랫폼 프리셋 및 마이그레이션 {#optional-platform-preset-and-migration}

이 프리셋은 `PLATFORM_ROLES`, `PlatformRole`, `ROLE_PRIORITY`, `rolePriority`, `effectiveLevel`, `canSeeUserWithRole`, `canModerateUserWithRole`, `visibleRolesFor`, `assignableRolesFor`, `expandRoles` 및 `expandRoleSet`을 내보냅니다.

각 등급은 `user: 0`, `moderator: 1`, `security: 2`, `admin: 3`, `superadmin: 4`입니다. `security`는 `user`만 상속하며, `admin`은 관리(moderation)와 보안(security) 권한을 결합합니다. 폐기된 `boss` 클레임은 호환성을 위해 `user`로 확장되지만 독립적인 등급이나 할당 가능성은 갖지 않습니다. 알 수 없는 클레임은 확장을 통과하더라도 할당 가능한 플랫폼 역할이 되지 않습니다.

기존의 `titan-auth/access` 임포트는 계속 지원됩니다. 새로운 공유 UI/서버 정책에서는 `access/permissions`와 `access/roles` 또는 `access/platform`을 직접 임포트해야 합니다. 여기서 중요한 강화 사항은 알 수 없는 대상 역할이 거부된다는 점입니다. 기존의 유효한 플랫폼 역할과 권한 패턴은 기존 동작을 유지합니다. 마이그레이션 시 Netron의 명시적(explicit) 모드와 애플리케이션의 계층적(hierarchical) 모드를 의도적으로 구분하여 유지하세요.

## 검증 및 빌드 예산 {#verification-and-build-budget}

소스 워크스페이스에서 `pnpm --filter @omnitron-dev/access test`와 `pnpm --filter @omnitron-dev/access check:bundle`을 실행합니다. 번들 검사는 브라우저용 ESM을 컴파일하고, 외부 런타임 모듈과 불필요한 역할 프리셋을 거부하며, 테스트 대상 진입점당 축소(minified) 후 8 KiB 예산을 강제합니다. esbuild 0.28.2 기준 권한 검사기(permission-checker) 픽스처는 축소 시 328바이트 / gzip 압축 시 242바이트이며, 역할 팩토리(role-factory) 픽스처는 1,651바이트 / 797바이트입니다. 이는 격리된 픽스처의 크기이며 애플리케이션 번들 크기나 지연 시간 측정치가 아닙니다.

회귀 테스트 스위트는 독립적인 계층 구조, 순환 참조, 프로토타입 형태의 이름, 알 수 없는 역할, 불변 스냅샷, 그리고 두 모드 모두에서 컴파일된 매칭과 단일 부여 권한 매칭 간의 완전한 일치를 검증합니다. 소비자 측 테스트에서는 테넌트 소유권, 토큰/세션 해지 및 데이터베이스 수준 강제 적용도 함께 다루어야 합니다.
