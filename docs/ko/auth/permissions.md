---
sidebar_position: 1
id: "ko/auth/permissions"
slug: "/ko/docs/auth/permissions"
title: "권한"
description: "공유 접근 제어 코어에서 권한 패턴이 어떻게 매칭되는지, 그리고 애플리케이션이 그 결과를 어디서 적용해야 하는지 확인합니다."
locale: "ko"
canonicalId: "auth/permissions"
canonicalSha256: "1daaac829243e36b"
---

# 권한 {#permissions}

권한 매칭은 [공유 접근 제어 코어](./access-policy.md)에 구현되어 있습니다.
Netron의 `@Auth({ permissions })`는 **명시적(explicit)** 매칭을 사용합니다. 애플리케이션 정책은
`access/permissions`의 기본값인 **계층적(hierarchical)** 매칭을 선택할 수 있습니다.
이 페이지의 예제는 전송 게이트(transport gate)와 애플리케이션 카탈로그를 설명하며,
슈퍼바이저(supervisor)의 운영자 역할은 별도의 정책으로 유지됩니다.

## 문법 {#grammar}

```
<scope>.<resource>[.<action>][.<sub>]
```

| 토큰        | 예시                                      | 설명                                          |
|-------------|-------------------------------------------|-----------------------------------------------|
| `scope`     | `admin`, `site`, `commerce`, `org`        | 최상위 도메인                                 |
| `resource`  | `users`, `shops`, `employees`             | 스코프 내부의 엔티티                          |
| `action`    | `list`, `view`, `create`, `edit`, `delete`| 리소스에 대한 동작                            |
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

와일드카드를 부여하면 해당 접두사(prefix)와 일치하는 모든 키가 허용됩니다.

| 부여된 권한          | 허용 범위                                                           |
|----------------------|---------------------------------------------------------------------|
| `*`                  | 모든 스코프의 모든 권한 (소유자 역할 전용)                          |
| `admin.*`            | `admin.`으로 시작하는 모든 키 (`admin.users.list`, `admin.users.ban`, …) |
| `admin.users.*`      | `admin.users.list`, `admin.users.ban`, …                            |

끝에 붙는 `.*`가 명시적인(그리고 유일한) 와일드카드 형식입니다.
접두사 확장이 적용되려면 부여된 항목이 반드시 `.*`로 끝나야 합니다.
별표 없이 접두사만 있는 형태(`admin.users`)는 **명시적 모드**에서 정확히 `admin.users` 키**만**
허용하며, 그 하위의 키들을 암묵적으로 부여하지는 않습니다.
"이 하위의 모든 것"을 의미할 때는 반드시 `.*`를 명시해야 합니다.

## 조합 {#composition}

`@Auth({permissions})`에 두 개의 권한을 나열한 메서드는 기본적으로 *둘 다* 필요합니다:

```ts
@Auth({ permissions: ['admin.orders.view', 'admin.users.view'] })
```

*둘 중 하나(either-of)* 의미를 사용하려면 `PolicyEngine`에 `BuiltInPolicies.requireAnyPermission`을
등록하고 생성된 이름으로 참조하세요. `@Auth`의 `policies` 필드는 인라인 정책 객체가 아니라
항상 정책 **이름 문자열**(또는 그 문자열들의 `{ all } / { any }` / `and|or|not` 표현식)을 받습니다:

```ts
// bootstrap
policyEngine.registerPolicy(
  BuiltInPolicies.requireAnyPermission(['admin.orders.view', 'admin.users.view']),
);

// service — the factory names itself `permission:any:admin.orders.view,admin.users.view`
@Auth({ policies: ['permission:any:admin.orders.view,admin.users.view'] })
```

더 풍부한 조합(and / or / not, 시간대, MFA 게이트 등)에 대해서는
[ABAC 조건](./abac-conditions.md)을 참고하세요.

## 매처 {#matcher}

`permissionMatches(granted, required)`는 다음 조건 중 하나를 만족할 때 true를 반환합니다:

1. `granted === '*'` (전체 와일드카드)
2. `granted === required` (정확한 일치)
3. `granted`가 `.*`로 끝나고 `required`가 해당 접두사로 시작하는 경우
   (예: `admin.users.*`는 `admin.users.ban`을 포함)

```ts
permissionMatches('admin.*', 'admin.users.ban')          // true
permissionMatches('admin.users.*', 'admin.users.ban')    // true
permissionMatches('admin.users', 'admin.users.ban')      // false (no trailing .*)
permissionMatches('admin.users.list', 'admin.users.ban') // false
permissionMatches('admin.*', 'site.posts.create')        // false
```

이 매처는
[`@omnitron-dev/titan/netron/auth`](../titan/netron/authentication.md)
(`netron/auth/utils.ts`)에 있습니다. `hasPermission(grantedPermissions, required)`는
부여된 권한 집합 전체에 이를 적용합니다(부여된 항목 중 하나라도 `required`를
포함하면 true). `@Auth({ permissions })`는 나열된 **모든** 권한을
요구하며, 각 권한은 이 매처를 통해 확인됩니다.

## 스코프 {#scopes}

:::caution{title="애플리케이션 소유 패턴"}
`@omnitron-dev/access`와 `@omnitron-dev/titan`은 권한 매처(`permissionMatches`, `hasPermission`, `isValidPermissionKey`)와
Netron의 `@Auth({ permissions, policies })` 게이트를 제공합니다. 스코프별 데코레이터(`@RequirePlatformPermission`, `@RequireOrgPermission`),
역할 테이블, 카탈로그 상수(`PLATFORM_PERMISSIONS`)는 이러한 기본 요소 위에
직접 정의하는 **애플리케이션 계층 패턴**이며, 패키지에 미리 포함되어 내보내지는 항목이 아닙니다.
:::

일반적인 멀티 테넌트 구조에서는 동일한 매처, 레지스트리 형태, 재정의(override) 메커니즘을 공유하되
각 권한 부여가 저장되는 위치만 다른 두 개의 애플리케이션 스코프를 정의합니다:

| 스코프      | 일반적인 애플리케이션 저장 위치                     | 커스텀 데코레이터 예시           |
|-------------|-----------------------------------------------------|----------------------------------|
| `platform`  | `users.platformRole` + `users.customPermissions`    | `@RequirePlatformPermission(p)`  |
| `org`       | `employees.roleIds[]` + `employees.customPermissions` | `@RequireOrgPermission(p)`     |

애플리케이션에서 org 스코프 데코레이터를 구현할 때는 호출 인자에서 추출한
조직(organisation)에 단일 권한 키가 스코핑되도록 `OrgIdResolver`를 받게 하세요:

```ts
// Example application-defined decorators (not built-in exports):
@RequireOrgPermission('org.shops.create')                          // default: args[0].organizationId
@RequireOrgPermission('org.shops.update', { argIndex: 0, field: 'orgId' })
@RequireOrgPermission('org.disputes.respond', (args) => args[0].dispute.organizationId)
```

## 유효성 검사 {#validation}

애플리케이션 역할 변경(mutation)에서 참조되는 모든 권한 키를
`@omnitron-dev/access/permissions`의 `isValidPermissionKey`를 사용해
애플리케이션 카탈로그와 대조하여 검사하세요:

```ts
import { isValidPermissionKey } from '@omnitron-dev/access/permissions';

isValidPermissionKey('admin.users.ban', APP_PERMISSIONS) // true
isValidPermissionKey('admin.users.*',   APP_PERMISSIONS) // true (wildcard, at least one key under it)
isValidPermissionKey('admin.users.lban', APP_PERMISSIONS) // false — typo refused
```

알 수 없는 키가 하나라도 있으면 애플리케이션 서비스에서 해당 역할 생성 또는
역할 수정 변경 전체를 거부해야 합니다. 카탈로그가 단일 진실 공급원(source of truth)이므로
오타가 영구 저장소에 도달하지 않도록 방지할 수 있습니다.

## 관련 문서 {#see-also}

- [사용자별 재정의](./overrides.md) — 역할을 변경하지 않고 단일 사용자에게
  권한을 추가 부여하는 방법.
- [ABAC 조건](./abac-conditions.md) — 권한 외 게이트
  (시간대, MFA, IP).
- [멘탈 모델](./mental-model.md) — 계층들이 함께 구성되는 방식.
