---
sidebar_position: 1
id: "ko/auth/permissions"
slug: "/ko/docs/auth/permissions"
title: "권한"
description: "공유 액세스 코어에서 권한 패턴이 어떻게 일치하는지, 그리고 애플리케이션이 그 결과를 어디서 강제해야 하는지 확인합니다."
locale: "ko"
canonicalId: "auth/permissions"
canonicalSha256: "371150379e38a1c6"
---

# 권한 {#permissions}

권한 매칭은 [공유 액세스 코어](./access-policy.md)에 구현되어 있습니다.
Netron의 `@Auth({ permissions })`는 **명시적(explicit)** 매칭을 사용합니다. 애플리케이션 정책은
`access/permissions`의 기본값인 **계층적(hierarchical)** 매칭을 선택할 수 있습니다.
이 페이지의 예제는 전송 게이트와 애플리케이션 카탈로그를 설명하며,
supervisor의 운영자 역할은 별도의 정책으로 유지됩니다.

## 문법 {#grammar}

```
<scope>.<resource>[.<action>][.<sub>]
```

| 토큰        | 예시                                      | 비고                                          |
|-------------|-------------------------------------------|-----------------------------------------------|
| `scope`     | `admin`, `site`, `commerce`, `org`        | 최상위 도메인                                 |
| `resource`  | `users`, `shops`, `employees`             | 범위 내의 엔티티                              |
| `action`    | `list`, `view`, `create`, `edit`, `delete`| 리소스에 대한 동작(동사)                      |
| `sub`       | `own`, `assigned`                         | 선택적 세분화 (예: `posts.edit.own`)          |

애플리케이션이 소유한 레지스트리의 키 예시:

```
admin.users.list
admin.users.ban
admin.users.permissions
admin.orgs.recovery
site.posts.edit.own
org.shops.create
org.employees.invite
```

## 와일드카드 {#wildcards}

와일드카드를 부여하면 해당 접두사와 일치하는 모든 키가 인가됩니다.

| 부여된 권한          | 인가 범위                                                           |
|----------------------|---------------------------------------------------------------------|
| `*`                  | 모든 범위의 모든 권한(owner 역할 전용으로 예약됨)                   |
| `admin.*`            | `admin.`으로 시작하는 모든 키 (`admin.users.list`, `admin.users.ban`, …) |
| `admin.users.*`      | `admin.users.list`, `admin.users.ban`, …                             |

끝에 붙는 `.*`가 명시적인(그리고 유일한) 와일드카드 형식입니다. 접두사 확장이 적용되려면
부여된 항목이 반드시 `.*`로 끝나야 합니다. **명시적 모드(explicit mode)**에서 별표가 없는
단순 접두사(`admin.users`)는 **오직** 정확한 키 `admin.users`만 인가하며,
그 하위의 키들을 암묵적으로 부여하지 않습니다. "이 아래의 모든 것"을 의미할 때는
반드시 `.*`까지 명시해야 합니다.

## 조합 {#composition}

`@Auth({permissions})`에 두 개의 권한을 나열한 메서드는
기본적으로 *두 권한을 모두* 요구합니다:

```ts
@Auth({ permissions: ['admin.orders.view', 'admin.users.view'] })
```

*둘 중 하나(either-of)* 의미를 적용하려면 `PolicyEngine`에
`BuiltInPolicies.requireAnyPermission`을 등록하고 생성된 이름으로 참조해야 합니다.
`@Auth`의 `policies` 필드는 정책 **이름 문자열**(또는 이들의
`{ all } / { any }` / `and|or|not` 표현식)을 받으며, 인라인 정책 객체는
절대 받지 않습니다:

```ts
// bootstrap
policyEngine.registerPolicy(
  BuiltInPolicies.requireAnyPermission(['admin.orders.view', 'admin.users.view']),
);

// service — the factory names itself `permission:any:admin.orders.view,admin.users.view`
@Auth({ policies: ['permission:any:admin.orders.view,admin.users.view'] })
```

더 풍부한 조합(and / or / not, 시간대, MFA 게이트)에 대해서는
[ABAC 조건](./abac-conditions.md)을 참고하십시오.

## 매처 {#matcher}

`permissionMatches(granted, required)`는 다음 조건일 때 true를 반환합니다:

1. `granted === '*'` (전체 와일드카드)
2. `granted === required` (정확히 일치)
3. `granted`가 `.*`로 끝나고 `required`가 해당 접두사로 시작하는 경우
   (예: `admin.users.*`는 `admin.users.ban`을 포함함)

```ts
permissionMatches('admin.*', 'admin.users.ban')          // true
permissionMatches('admin.users.*', 'admin.users.ban')    // true
permissionMatches('admin.users', 'admin.users.ban')      // false (no trailing .*)
permissionMatches('admin.users.list', 'admin.users.ban') // false
permissionMatches('admin.*', 'site.posts.create')        // false
```

이 매처는
[`@omnitron-dev/titan/netron/auth`](../titan/netron/authentication.md)
(`netron/auth/utils.ts`)에 위치합니다. `hasPermission(grantedPermissions, required)`는
부여된 권한 집합 전체에 이를 적용합니다(부여된 항목 중 어느 하나라도 `required`를
포함하면 true). `@Auth({ permissions })`는 나열된 권한을 **모두** 요구하며,
각 권한은 이 매처를 통해 확인됩니다.

## 범위 {#scopes}

기본적으로 두 가지 범위(scope)가 제공되며, 둘 다 매처, 레지스트리 구조,
오버라이드 메커니즘을 공유합니다. 유일한 차이는 부여된 권한이 저장되는 위치입니다.

| 범위        | 저장소                                         | 데코레이터                         |
|-------------|------------------------------------------------|------------------------------------|
| `platform`  | `users.platformRole` + `users.customPermissions` | `@RequirePlatformPermission(p)`   |
| `org`       | `employees.roleIds[]` + `employees.customPermissions` | `@RequireOrgPermission(p)`        |

`org` 범위 데코레이터는 호출 인자에서 추출한 특정 조직에 단일 권한을
적용할 수 있도록 `OrgIdResolver`를 받습니다:

```ts
@RequireOrgPermission('org.shops.create')                          // default: args[0].organizationId
@RequireOrgPermission('org.shops.update', { argIndex: 0, field: 'orgId' })
@RequireOrgPermission('org.disputes.respond', (args) => args[0].dispute.organizationId)
```

## 검증 {#validation}

역할 정의에서 참조되는 모든 권한 키는 쓰기 시점에 레지스트리를 기준으로
검증됩니다:

```ts
isValidPermissionKey('admin.users.ban', PLATFORM_PERMISSIONS) // true
isValidPermissionKey('admin.users.*',   PLATFORM_PERMISSIONS) // true (wildcard, at least one key under it)
isValidPermissionKey('admin.users.lban', PLATFORM_PERMISSIONS) // false — typo refused
```

`createRole` / `updateRole`은 알 수 없는 키가 하나라도 있으면 전체 변경(mutation)을
거부합니다. 레지스트리가 단일 진실 공급원(source of truth)이므로 오타가 영속성 계층까지
전달되지 않습니다.

## 함께 보기 {#see-also}

- [사용자별 오버라이드](./overrides.md) — 역할을 올리지 않고 단일 사용자에게
  권한을 추가로 부여합니다.
- [ABAC 조건](./abac-conditions.md) — 권한 외의 게이트
  (시간대, MFA, IP).
- [멘탈 모델](./mental-model.md) — 각 계층이 어떻게 조합되는지 설명합니다.
