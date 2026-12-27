---
id: "ko/auth/access-policy"
slug: "/ko/docs/auth/access-policy"
title: "공유 액세스 정책"
description: "발급자, 서버 및 인터페이스 간에 공유되는 작고 이식성 높은 역할 및 권한입니다."
locale: "ko"
canonicalId: "auth/access-policy"
canonicalSha256: "0fe572dc00beb837"
---

# 공유 액세스 정책 {#shared-access-policy}

`@omnitron-dev/access`는 의존성 없이 구현된 정책 코어입니다. 브라우저, 서버,
워커 환경에서 모두 실행됩니다. 자체 역할 어휘와 권한 카탈로그를 직접 사용하거나,
선택적 플랫폼 프리셋을 가져와 사용할 수 있습니다. 인증, 영속성, 리소스 소유권,
인프라는 별도의 선택 영역으로 유지됩니다.

이 가이드는 현재 소스 워크스페이스를 기준으로 설명합니다. 해당 패키지가 포함된
레지스트리 릴리스를 사용하려면 일반적인 방식으로 설치하세요:

```bash
pnpm add @omnitron-dev/access
```

릴리스 전에는 프레임워크 워크스페이스에서 패키지를 빌드하고 패킹한 다음, 생성된
아카이브를 애플리케이션에 추가하고 lockfile을 커밋합니다:

```bash
pnpm --filter @omnitron-dev/access build
pnpm --filter @omnitron-dev/access pack --pack-destination /tmp/access-package
# In the consuming application:
mkdir -p vendor
cp /tmp/access-package/omnitron-dev-access-0.3.1.tgz vendor/
pnpm add ./vendor/omnitron-dev-access-0.3.1.tgz
```

재현 가능한 체크아웃을 위해서는 아카이브를 애플리케이션의 `vendor/` 디렉터리에
복사하고 상대 경로 `file:vendor/...tgz` 의존성을 사용하세요. 프레임워크
워크스페이스와 설치된 레지스트리 버전은 다를 수 있으므로, 새로운 엔트리포인트를
도입하기 전에 설치된 패키지의 `exports`를 확인하시기 바랍니다.

## 필요한 항목만 정확히 선택하기 {#choose-exactly-what-you-need}

| 엔트리포인트 | 포함 항목 |
| --- | --- |
| `@omnitron-dev/access` | 역할 팩토리 및 권한 기본 요소 |
| `@omnitron-dev/access/roles` | `createRoleHierarchy`, `RoleDefinition`, `RoleHierarchy` |
| `@omnitron-dev/access/permissions` | 매칭, 컴파일된 검사, 카탈로그 헬퍼 및 타입 |
| `@omnitron-dev/access/platform` | 선택적 `user` → `superadmin` 프리셋 |
| `@omnitron-dev/titan-auth/access` | 코어 및 플랫폼 프리셋을 위한 호환성 퍼사드 |

이 패키지는 `sideEffects: false`가 설정된 ESM 및 타입 선언을 제공합니다.
Node 내장 모듈, JWT 라이브러리, Titan 컨테이너, React, 네트워크 클라이언트를
임포트하지 않습니다. 좁은 범위의 임포트와 루트에서의 네임드 임포트 모두 트리
셰이킹을 지원합니다. 권한 헬퍼를 임포트하더라도 플랫폼 계층 구조는 생성되지
않습니다.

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

순위(rank)와 상속(inheritance)은 서로 다른 질문에 답합니다. `level`은 가시성,
중재(moderation), 할당의 순서를 정합니다. `inherits`는 역량을 명시적으로
추가합니다. 검토자(reviewer)는 작성자(author)보다 높은 순위를 갖지만 작성 권한을
상속받지는 않습니다. 동일한 순위의 연구(research) 역할과 고객(customer) 역할도
서로 독립적으로 유지될 수 있습니다. 상속에는 순환이 없어야 하며, 알 수 없는 부모,
유효하지 않은 순위, 비어 있는 정의는 생성 시점에 실패합니다.

정의는 복사되고 확장은 사전 계산됩니다. 반환된 배열은 정책을 변경할 수 없습니다.
독립적인 애플리케이션들은 전역 설정이나 공유 상태 없이도 역할 이름을 재사용할 수
있습니다.

| 연산 | 계약 |
| --- | --- |
| `rolePriority(role)` | 알려진 순위; 알 수 없거나 null 또는 undefined인 경우 `-1` |
| `effectiveLevel(roles)` | 인식된 가장 높은 순위; 없으면 `-1` |
| `canSeeRole(actorRoles, targetRole)` | 액터의 순위 이하인 알려진 대상 |
| `canModerateRole(actorRoles, targetRole)` | 액터의 순위보다 엄격하게 낮은 알려진 대상 |
| `visibleRolesFor(actorRoles, candidates)` | 가시성을 사용하여 후보 필터링 |
| `assignableRolesFor(actorRoles, candidates, currentRole?)` | 순위 내의 알려져 있고 할당 가능한 후보; 전달된 현재 역할 제외 |
| `expandRoles(role)` / `expandRoleSet(roles)` | 안정적이고 중복이 제거된 상속 확장 |
| `priorities` | SQL 생성 등의 어댑터를 위한 동결되고 프로토타입이 없는 조회 객체 |

알 수 없는 역할은 가시성, 중재 또는 할당의 대상이 될 수 없습니다. 확장은
독립적인 역할을 사용하는 애플리케이션을 위해 알 수 없는 클레임을 보존하지만,
문자열을 보존한다고 해서 그 권한이 입증되는 것은 아닙니다. 정책을 호출하기 전에
주체(principal)를 인증하고, 영속화된 부여 권한을 카탈로그에 대해 검증하세요.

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

`PermissionDefinition<Scope>`는 애플리케이션의 스코프 어휘를 유지합니다.
`domain`, `category`, `label`, `description`, `risk`는 관리 인터페이스를 지원하기
위한 필드이며, 매칭 동작을 변경하지는 않습니다. 새로운 부여 권한을 검증하기 전에
카탈로그를 관련 스코프로 제한하세요. 검증기는 `*`를 허용하므로, 누가 이를 위임할
수 있는지는 별도로 강제해야 합니다.

## 매칭 시맨틱 명시적으로 선택하기 {#select-matching-semantics-explicitly}

| 부여된 권한 → 필요한 권한 | `explicit` | `hierarchical` (기본값) |
| --- | --- | --- |
| `documents.read` → `documents.read` | true | true |
| `documents` → `documents.read` | false | true |
| `documents.*` → `documents.read` | true | true |
| `documents.*` → `documents` | false | false |
| `documents.*` → `documents.` | true, 전송 호환성 | false |
| `document` → `documents.read` | false | false |
| `research` → `research:read` | false | false |
| `*` → 모든 키 | true | true |

점(`.`)은 계층을 정의하며, 콜론(`:`)은 리터럴 문자입니다. 범용 glob이나 정규
표현식 문법은 지원하지 않습니다. 전체 `*`와 접미사 `.*`만 와일드카드 의미를
가집니다. 애플리케이션의 카탈로그에서는 검증된 비어 있지 않은 구체적 키를
사용하는 것이 좋습니다.

`permissionGrants`는 단일 부여 권한을 비교합니다. `hasPermission`은 목록을
스캔하여 필요한 단일 키가 있는지 확인합니다. `createPermissionChecker`는 부여
권한을 한 번 스냅샷으로 저장하고, 정확한 Set 조회를 사용하며, 필요한 키의 점
경계를 탐색합니다. 따라서 반복적인 검사를 수행하더라도 매번 모든 부여 권한을
스캔하지 않습니다. 주체나 부여 권한을 변경한 후에는 체커를 다시 빌드하세요.
요청 간에 전역 체커를 유지해서는 안 됩니다.

`hasAllPermissions`와 `hasAnyPermission`은 호출당 한 번 컴파일합니다. 비어 있는
요구 사항은 all-of 조건에서는 충족(true)되고 any-of 조건에서는 실패(false)합니다.
`resolvePermissions`는 카탈로그 순서대로 인식된 유효 키들을 반환합니다.
`expandWildcards`는 호환성 헬퍼로, 와일드카드를 확장하되 등록되지 않은 권한을
포함해 구체적인 부여 권한은 그대로 유지합니다.

## 인증과 정책 적용 조합하기 {#compose-authentication-and-enforcement}

- 불투명(opaque) 세션을 사용하는 경우, 세션 어댑터에서 계정과 부여 권한을
  로드한 뒤 순수 정책을 평가합니다. JWT와 Titan Auth는 필요하지 않습니다.
- [shared-session 프리셋](../titan/modules/shared-session.md)을 사용하는 경우,
  `roleExpander: rolePolicy.expandRoleSet`을 전달합니다. 토큰 발급과 검증 시
  동일한 정의를 사용하세요. 발급자, 세션 네임스페이스, 폐기 정책은 인증
  어댑터에 유지합니다.
- Netron의 `@Auth` 게이트에서는 권한 매칭이 **explicit** 모드로 유지됩니다.
  기존 헬퍼들은 이제 해당 전송 계약을 변경하지 않고 이 코어에 위임합니다.
- UI에서는 어떤 액션을 표시할지 결정하기 위해 동일한 카탈로그와 매처를
  사용합니다. 다만 모든 변경(mutation) 작업에는 여전히 현재 권한에 대한 서버
  측 결정이 필요합니다.

역할을 할당하기 전에는 행위자가 대상의 현재 역할을 중재할 수 있는지 확인하고,
요청된 역할을 허용된 선택지에 대해 검증하며, 자기 수정(self-edit) 및 테넌트
규칙을 적용하세요. 드롭다운의 선택지만으로는 액세스 게이트가 될 수 없습니다.
SQL 필터링 시에는 레벨을 비교하기 전에 알 수 없는 대상 순위를 먼저 거부해야
합니다. `-1 <= 3`만 비교하면 알 수 없는 역할이 잘못 노출될 수 있습니다. 정책
조회에 실패하면 액세스를 거부하세요. 빈 제외 목록은 제한 없는 부여와 같습니다.

서비스 ID는 사람의 역할 순위와 별개입니다. `service_role`이라는 이름의 클레임이
그 자체로 머신을 인증하거나 리소스 정책을 우회하지는 않습니다. 신뢰할 수 있는
인증 경계만이 해당 신원을 확립할 수 있습니다.

## 선택적 플랫폼 프리셋 및 마이그레이션 {#optional-platform-preset-and-migration}

프리셋은 `PLATFORM_ROLES`, `PlatformRole`, `ROLE_PRIORITY`, `rolePriority`,
`effectiveLevel`, `canSeeUserWithRole`, `canModerateUserWithRole`,
`visibleRolesFor`, `assignableRolesFor`, `expandRoles`, `expandRoleSet`을
내보냅니다.

순위는 `user: 0`, `moderator: 1`, `security: 2`, `admin: 3`, `superadmin: 4`입니다.
`security`는 `user`만 상속하고, `admin`은 중재(moderation)와 보안(security)을
결합합니다. 은퇴한 `boss` 클레임은 호환성을 위해 `user`로 확장되지만, 독립적인
순위나 할당 가능성은 갖지 않습니다. 알 수 없는 클레임은 할당 가능한 플랫폼 역할이
되지 않은 채로 확장을 통과합니다.

기존의 `titan-auth/access` 임포트는 계속 지원됩니다. 새로운 공유 UI/서버 정책은
`access/permissions`와 함께 `access/roles` 또는 `access/platform`을 직접
임포트해야 합니다. 의미 있는 강화 사항은 알 수 없는 대상 역할이 거부된다는
점입니다. 기존의 유효한 플랫폼 역할과 권한 패턴은 기존 동작을 유지합니다.
마이그레이션 시에는 Netron의 explicit 모드와 애플리케이션의 hierarchical 모드를
의도적으로 구분하여 유지하세요.

## 검증 및 빌드 예산 {#verification-and-build-budget}

소스 워크스페이스에서 `pnpm --filter @omnitron-dev/access test`와
`pnpm --filter @omnitron-dev/access check:bundle`을 실행합니다. 번들 검사는
브라우저 ESM을 컴파일하고, 외부 런타임 모듈과 원치 않는 역할 프리셋을 거부하며,
테스트된 엔트리당 8 KiB(minified 기준) 예산을 강제합니다. esbuild 0.28.2 기준
permission-checker 픽스처는 minified 328바이트 / gzip 242바이트이며, role-factory
픽스처는 1,651바이트 / 797바이트입니다. 이는 격리된 픽스처 수치이며 애플리케이션
전체 번들 크기나 지연 시간 측정치가 아닙니다.

회귀 테스트 스위트는 독립적인 계층 구조, 순환, 프로토타입 형태의 이름, 알 수
없는 역할, 불변 스냅샷, 그리고 두 모드 모두에서 컴파일된 매칭과 단일 부여 매칭
간의 포괄적인 일치를 검증합니다. 컨슈머 테스트에서는 테넌트 소유권, 토큰/세션
폐기, 데이터베이스 강제 적용도 함께 다루어야 합니다.
