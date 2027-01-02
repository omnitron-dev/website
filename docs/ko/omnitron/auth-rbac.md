---
sidebar_position: 14
id: "ko/omnitron/auth-rbac"
slug: "/ko/docs/omnitron/auth-rbac"
title: "인증 및 RBAC"
description: "인증, 세션, JWT, RBAC 역할, RLS 컨텍스트 전파를 다룹니다."
locale: "ko"
canonicalId: "omnitron/auth-rbac"
canonicalSha256: "aa713a3b1988f117"
---

# 인증 및 RBAC {#auth-rbac}

:::info
이 문서는 **운영자 중심** 인증 표면(CLI, 웹 앱, MCP, 서비스 간 통신)을 다룹니다. 프레임워크에 구애받지 않는 인가 기본 요소(권한 문법, 사용자별 재정의, ABAC 조건, RLS 브리지, 감사 추적)에 대해서는 [인증 및 인가](../auth/index.md)부터 살펴보시기 바랍니다.
:::

Omnitron은 컨트롤 플레인에서 인간 운영자와 머신 ID를 인증합니다. 웹 앱과 CLI가 공유하는 구현된 계정 관리 흐름은 [Console 액세스](./access.md) 문서에서 확인할 수 있습니다. 아래의 최종 사용자 ID에 관한 예제는 애플리케이션 통합 패턴이며, 추가적인 Console 로그인 방식이 아닙니다.

## 세 가지 ID 표면 {#three-identity-surfaces}

| 표면 | 신뢰 출처 | 인증 흐름 |
| ------- | ------------ | --------- |
| 로컬 CLI | OS 수준 파일 권한(Unix 소켓 `0o600`) | 암묵적 관리자 — JWT 불필요 |
| 웹 앱 / 원격 CLI | `OmnitronAuth.signIn`이 발급한 JWT | 토큰 기반 피어; 매 호출 시 현재 권한 확인 |
| 서비스 간 통신(클러스터, 플릿, 동기화) | 등록된 SSH 연결을 통해 접근하는 노드별 서명 시크릿 | 인증된 피어상의 단기 `service_role` JWT |

에코시스템의 앱은 **네 번째** 표면, 즉 앱 중 하나에 대해 인증을 수행하는 최종 사용자를 추가합니다. 권장 패턴(프로덕션 레퍼런스에서 사용되는 방식)은 다음과 같습니다:

| 사용자 정의 표면 | 신뢰 출처 | 인증 흐름 |
| ------------ | ------------ | --------- |
| 최종 사용자 HTTP / WS 호출 | *사용자*의 ID 앱이 발급한 JWT | 팬아웃 내의 모든 앱이 동일한 JWT를 검증 |

## 세 가지 RBAC 역할 {#three-rbac-roles}

| 역할 | 상속 | 수행 가능한 작업 |
| ---- | -------- | ---------------- |
| `viewer` | — | 읽기 전용: list / inspect / status / metrics / health / logs |
| `operator` | `viewer` | Viewer + 수명 주기: start / stop / restart / reload / scale |
| `admin` | `operator`, `viewer` | Operator + 임의 실행, SSH, 자동화, shutdown / reloadConfig / secrets / setMetricsEnabled |

복제 수집 및 아웃박스 확인 응답에는 관리자 또는 서비스 권한이 필요합니다. 운영자(`operator`)는 진단을 검사할 수 있지만, 영속성 증거를 위조하거나 대기 중인 레코드를 해제할 수는 없습니다.

메서드는 `VIEWER_ROLES`, `OPERATOR_ROLES`, `ADMIN_ROLES`를 통해 명시적인 역할 목록을 선언합니다. `@omnitron-dev/access/roles`의 공유 계층 구조는 계정 및 터미널 경계에서의 실시간 주체(principal) 검사도 지원합니다. 알 수 없는 역할에는 암묵적 권한이 부여되지 않습니다.

마스터에서의 인간 토큰 검증은 PostgreSQL에서 현재 계정 역할을 읽어 옵니다. 이전 JWT 역할 클레임으로는 강등된 역할을 유지할 수 없습니다. `OmnitronAccess.describe()`는 실행 중인 서비스의 데코레이터와 Titan 인가 규칙으로부터 UI 카탈로그를 파생합니다. [철회 동작](./access.md#change-roles-and-revoke-sessions)을 참고하십시오.

```typescript
// From the daemon RPC service:
@Public({ auth: { roles: CONTROL_PLANE_READ_ROLES } }) // ['admin','operator','viewer','service_role']
async list(): Promise<ProcessInfoDto[]> { /* ... */ }

@Public({ auth: { roles: OPERATOR_ROLES } }) // ['admin','operator']
async startApp(...) { /* ... */ }

@Public({ auth: { roles: ADMIN_ROLES } })    // ['admin']
async shutdown(...) { /* ... */ }

@Public({ auth: { allowAnonymous: true } })  // no token required
async ping() { /* ... */ }
```

→ 전체 메서드별 역할 맵은 [Daemon / RPC 표면](./daemon.md#rpc-surface--omnitrondaemon-service)을 참고하십시오.

## 팬아웃 앱 간의 공유 JWT {#shared-jwt-across-fan-out-apps}

하나의 ID 소유자가 사용자 토큰을 발급하며, 각 백엔드는 해당 서명을 검증하고 소유자에게 현재 세션과 권한을 질의합니다. 서명 유효성만으로는 현재 권한이 확립되지 않습니다. 인간 자격 증명과 서비스 자격 증명을 명시적인 발급자 제어하에 두고, 신뢰 경계별로 서명 자격 증명을 격리하십시오.

```mermaid
sequenceDiagram
  participant U as User
  participant App as Application backend
  participant Auth as Session authority
  participant DB as Canonical database
  U->>App: Request with access token
  App->>App: Verify signature, issuer and expiry
  App->>Auth: Authenticated session and subject lookup
  Auth->>DB: One consistent session, account and grants snapshot
  DB-->>Auth: Current authority
  Auth-->>App: Live session and permissions
  App->>App: Enforce role, permission and resource policy
  App-->>U: Response
```

## 공유 인증 팩토리 패턴 {#shared-auth-factory-pattern}

기본 제공되는 [shared-session 프리셋](../titan/modules/shared-session.md)을 사용하고 애플리케이션이 소유한 `sessionAuthority(sessionId, userId)` 어댑터를 제공하십시오. 소유자는 자체 데이터베이스를 직접 읽고, 다른 백엔드는 보호된 `SessionAuthority` 서비스를 호출합니다. 부트스트랩 연결 구성은 하나의 워크스페이스 패키지에서 공유하되, 정책 정의는 브라우저에서도 안전한 Access 계층에 유지하십시오.

레지스트리 호환 모드는 `sessionRedis` 및 `sessionLookup`을 지원하지만, 캐시 항목을 자동으로 복원하지는 않습니다. 캐시 복원과 철회는 동일한 직렬화 프로토콜을 공유해야 합니다. Redis 히트만으로는 최신 데이터베이스 철회 또는 권한 수정 사항이 전파되었음을 증명하지 못합니다.

## 중복 정책 엔진 없는 애플리케이션 권한 관리 {#application-authority-without-duplicate-policy-engines}

다음 세 가지 책임을 분리하여 유지하십시오:

- **Access**는 권한 키, 시스템 역할 계층 구조 및 세션 정책을 평가합니다.
- **Titan / Titan Auth**는 자격 증명을 검증하고, 현재 권한을 해석하며, 호출 컨텍스트를 격리하고 전송/메서드 허용 여부를 강제합니다.
- **애플리케이션**은 자체 계정, 할당 및 리소스 레코드를 소유합니다. 애플리케이션의 정규(canonical) 어댑터는 일관된 데이터베이스 스냅샷을 읽고 공유 술어를 사용하며, CLI와 브라우저 제어 요소가 이 권한을 소비합니다.

재사용 가능한 애플리케이션 권한 역할은 모든 계정에 권한을 복사하는 대신 정의를 참조해야 합니다. 시스템 등급은 이러한 정의와 분리하여 유지하십시오. 사용자 지정 역할의 이름을 변경하더라도 서비스 ID나 관리자 계층이 생성되어서는 안 됩니다. 적용 가능한 권한들은 합집합으로 결합하되, 적용 가능한 세션 정책은 **모두** 충족해야 합니다. 할당된 정의가 누락된 경우 제한을 조용히 제거하지 말고 접근을 거부해야 합니다.

민감한 할당 변경은 현재 행위자, 대상 및 역할 정의와 함께 직렬화하십시오. 위임 상한을 검증하고 동일한 [Titan 데이터베이스 트랜잭션](../titan/modules/database.mdx) 내에서 감사 레코드를 커밋하십시오. 폼에는 편집한 버전이나 할당 정보를 함께 전달하여, 동시 변경 시 다른 관리자의 작업을 덮어쓰지 않고 충돌을 반환하도록 해야 합니다.

리프레시 토큰 순환, 세션 연장 및 액세스 토큰 발급 역시 하나의 트랜잭션에 속해야 합니다. 서명 또는 권한 저장소 실패 시 제시된 리프레시 자격 증명이 보존되어야 합니다. 리포지토리는 트랜잭션/세이브포인트 동작을 Kysera에 위임하는 Titan의 트랜잭션 컨텍스트에 참여하며, 작업 내부에서 독립적인 트랜잭션을 시작해서는 안 됩니다. 호환성 캐시는 커밋 이후에 업데이트하고 인가 결정에는 사용하지 마십시오.

이는 애플리케이션 통합 요구 사항입니다. shared-session 프리셋은 애플리케이션의 역할 할당 스키마, 리프레시 토큰 저장소 또는 편집기를 생성하지 않습니다.

## 인가 업데이트 활성화 {#activate-an-authorization-update}

컨트롤러, 상주 실행 소유자(resident execution owner) 및 애플리케이션 런타임을 별개의 아티팩트로 취급하십시오. 백엔드 핸드오프가 성공하면 컨트롤러가 업데이트되지만, 소유자나 애플리케이션에 이미 로드된 코드는 교체되지 않습니다. 보안 롤아웃 완료를 선언하기 전에 각 아티팩트를 검사하십시오. 소유자를 재시작하려면 애플리케이션 유지 보수 기간이 필요하며, `handoffSupported` 값만으로 중단 없는 소유자 업그레이드가 가능하다고 추론해서는 안 됩니다.

공유 세션 권한의 경우 호환 가능한 추가(additive) 스키마 변경을 먼저 적용한 다음, 권한 서비스, 소비자 및 계정 관리 UI를 업데이트하십시오. 권한 엔드포인트를 명시적으로 구성하십시오. 동시 접속하는 Netron 클라이언트에는 고유한 라우팅 ID를 부여해야 하며, 공유 진단 레이블은 ID가 아닙니다. 아티팩트를 시작하기 전에 부트스트랩 어댑터와 애플리케이션이 동일한 Titan 런타임을 해석하는지 확인하십시오.

`omnitron access show --json`의 결과와 Console **Access**를 비교하되, 각각의 ID 차이를 고려하십시오. 소유자 전용 로컬 소켓은 로컬 관리자 권한을 부여하는 반면, 브라우저는 로그인한 계정의 역할을 가집니다. 거부된 메서드에 대한 직접 호출을 포함하여 실제 토큰 전송 경로를 통해 `viewer`와 `operator`를 검증하십시오. 탐색 항목을 숨기는 것만으로는 권한 검사가 되지 않습니다. 연결된 상태에서 테스트 계정의 역할을 변경하여 세션 철회를 확인하고, 확인이 끝나면 임시 계정과 해당 세션을 제거하십시오.

코드 롤백 중에도 추가된 컬럼은 유지하십시오. 새로운 권한 할당이나 세션 제한이 한 번 사용된 후에는, 이를 무시하는 이전 아티팩트가 스키마를 읽을 수 있더라도 안전한 롤백 대상이 아닙니다. 복원하기 전에 데이터 호환성과 인가 의미를 모두 확인하십시오.

## 토큰 캐시 {#token-cache}

shared-session 프리셋과 Omnitron 데몬은 인증 결과 캐싱을 비활성화합니다. 서명 검증은 독립적으로 캐시할 수 있습니다. Netron은 각 호출 전에 지속적인 토큰 기반 피어를 재검증하므로, 실시간 역할 변경 사항이 재연결 없이도 메서드 게이트에 반영됩니다. 다른 애플리케이션이 캐싱을 명시적으로 활성화하는 경우에도 만료 시간이 캐시된 결과를 제한합니다.

권한 저장소 장애는 계속 503 오류로 처리되며, 오래된(stale) 인가를 허용하지 않습니다. 진행 중인 작업은 허용 시점의 컨텍스트를 유지하며, 중요한 변경 작업은 추가로 트랜잭션 수준의 소유권 및 권한 검사를 사용해야 합니다.

## `cnf.fp`를 통한 토큰 바인딩 {#token-binding-via-cnffp}

표준 JWT 인증에는 탈취된 단기 토큰이 만료될 때까지 작동한다는 한 가지 약점이 있습니다. **`cnf.fp`는 JWT를 리프레시 체인에 바인딩**하여, 체인이 순환되거나 철회되면 만료 전이라도 JWT가 즉시 무효화됩니다.

작동 방식:

1. ID 앱이 리프레시 토큰을 발급하고 해당 ID인 `rtid`를 기록합니다.
2. 액세스 JWT를 발행할 때 JWT 클레임에 `cnf.fp = HMAC(secret, rtid)`를 기록합니다.
3. 모든 백엔드는 서명과 세션을 검증한 후 다음을 추가로 수행합니다:
   a. 정규 권한 스냅샷에서 세션의 **현재 활성화된** 리프레시 토큰 ID를 조회합니다.
   b. `HMAC(secret, currentRtid)`를 계산합니다.
   c. `cnf.fp`가 일치하지 않으면 → 401로 거부합니다.

결과적으로 리프레시 체인이 순환(사용자가 다른 곳에서 로그인)되거나 철회(사용자가 비밀번호를 변경)되면, `exp`를 기다리지 않고 JWT가 즉시 작동을 멈춥니다.

```typescript
import { createSharedSessionAuthManager } from '@omnitron-dev/titan-auth/preset/shared-session';

const authManager = createSharedSessionAuthManager({
  logger,
  jwtService,
  sessionAuthority,
  cnfHmacSecret: process.env.JWT_SECRET,  // typically the same JWT signing key
});
```

HMAC 시크릿은 관례적으로 JWT 서명 키와 동일하므로, `kid` 메커니즘으로 처리되는 단일 순환 표면을 유지할 수 있습니다.

## 리프레시 토큰 순환 {#refresh-token-rotation}

```mermaid
sequenceDiagram
  participant Client
  participant Auth as identity app

  Client->>Auth: POST /sign-in
  Auth-->>Client: { access: JWT(short), refresh: rtid_1 }
  Note over Client: rtid_1 stored in HttpOnly cookie

  loop access expires
    Client->>Auth: POST /refresh (rtid_1)
    Auth->>Auth: mark rtid_1 used<br/>create rtid_2
    Auth-->>Client: { access: JWT(cnf.fp = HMAC(rtid_2)), refresh: rtid_2 }
    Note over Client: rtid_1 now used<br/>only rtid_2 is presentable
  end

  Note over Client: token stolen and used after refresh
  Note over Auth: stolen JWT carries cnf.fp(rtid_1)<br/>session's<br/>currently-active is rtid_2 → mismatch → 401
```

리프레시 토큰은 **일회용**입니다. `rtid_N`을 사용하면 해당 토큰은 무효화되고 `rtid_N+1`이 생성됩니다. 이전 리프레시 토큰의 재사용은 토큰 탈취의 강력한 징후입니다.

## 다중 키 JWT 검증(다운타임 없는 순환) {#multi-key-jwt-verification-rotation-without-downtime}

```typescript
import { TitanAuthModule } from '@omnitron-dev/titan-auth';

TitanAuthModule.forRoot({
  algorithm: 'HS256',
  jwtSecret: 'current-key',                  // legacy / fallback
  verificationKeys: {
    'k2025-01': 'older-key-still-valid',
    'k2025-04': 'current-key',
    'k2025-07': 'next-key',
  },
});
```

발급 시 JWT 헤더에 `kid: 'k2025-04'`를 설정하십시오. 검증기는 `kid`를 기준으로 일치하는 키를 선택합니다. 다음 순서로 순환합니다:

1. 새 `kid` 아래에 새 키를 추가합니다.
2. 새 `kid`로 서명을 시작합니다(모든 곳에서 — 조율된 배포).
3. 이전 키로 발급된 모든 토큰이 만료(`exp`)될 때까지 기다립니다.
4. `verificationKeys`에서 이전 키를 제거합니다.

다운타임이나 강제 로그아웃이 전혀 발생하지 않습니다.

## RLS 컨텍스트 전파 {#rls-context-propagation}

Netron 인증 관리자는 호출 메타데이터에 `authContext`를 채우고, **호출 래퍼(invocation wrapper)**는 이를 kysera RLS 스코프로 매핑하여 Postgres 정책이 올바른 세션 변수를 참조하도록 합니다.

```typescript
// Shared wrapper:
import { mapAuthToRLSContext } from '@omnitron-dev/titan/netron/auth';
import { rlsContext }          from '@omnitron-dev/titan-database/rls';

export function createRlsInvocationWrapper() {
  return async (metadata: Map<string, unknown>, fn: () => Promise<unknown>) => {
    const authCtx = metadata.get('authContext') as AuthContext | undefined;
    if (authCtx) {
      const rlsCtx = mapAuthToRLSContext(authCtx);
      return rlsContext.runAsync(rlsCtx, fn);
    }
    return fn();
  };
}

// Supply this object as the auth option in the application's Netron configuration.
const auth = {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper(),
};
```

인증된 호출은 호출이 지속되는 동안 RLS 컨텍스트를 설정합니다. Kysera RLS 플러그인이 구성된 리포지토리는 해당 컨텍스트를 읽습니다. 이 래퍼는 인증 컨텍스트가 없는 호출을 애플리케이션의 공개 메서드 및 데이터베이스 정책으로 그대로 전달합니다.

:::note{title="하나의 래퍼, 두 곳의 적용 지점"}
`transport/http/server.ts`는 요청 단위로 이를 적용합니다. 모든 소켓 전송(WebSocket, TCP, Unix)은 `remote-peer.ts`를 통해 디스패치되며, `remote-peer.ts`는 `CALL` 분기에서 호출 단위로 이를 적용하고 동일한 형태의 메타데이터 맵을 구성하므로 HTTP 기준으로 작성된 래퍼가 변경 없이 동작합니다.

최근까지는 HTTP 쪽만 존재했기 때문에 WebSocket을 통해 도착한 호출은 **RLS 컨텍스트 없이** 실행되었습니다. 이는 개방형 실패(fail-open)가 아니라 폐쇄형 실패(fail-closed)로 동작했는데 — kysera가 `SELECT`에 성립 불가능한 술어를 부여하고 `UPDATE` / `DELETE`가 어떤 행도 변경하지 못하게 함 — 그 결과 단순히 비어 있는 실시간 페이지로 나타났습니다. 오류가 아니라 데이터가 없는 것처럼 보였기 때문에 이 문제가 오래 발견되지 않았습니다.
:::

## 최종 사용자 RBAC를 위한 역할 계층 패턴 {#role-hierarchy-patterns-for-end-user-rbac}

위의 운영자 역할과 별개로 애플리케이션 자체의 역할 시스템을 구성하려면 계층 구조를 선언하고 라이브러리 함수가 우선순위를 처리하도록 하십시오:

```typescript
// packages/auth-utils/src/role-hierarchy.ts
export const ROLE_PRIORITY = {
  guest:     0,
  user:      10,
  contributor: 20,
  moderator: 50,
  admin:     100,
} as const;

export type RoleName = keyof typeof ROLE_PRIORITY;

export function effectiveLevel(roles: readonly RoleName[]): number {
  return Math.max(0, ...roles.map(r => ROLE_PRIORITY[r] ?? 0));
}

export function canModerateUserWithRole(
  actor: readonly RoleName[],
  target: readonly RoleName[],
): boolean {
  return effectiveLevel(actor) > effectiveLevel(target);
}

export function visibleRolesFor(viewerRoles: readonly RoleName[]): RoleName[] {
  const cap = effectiveLevel(viewerRoles);
  return (Object.keys(ROLE_PRIORITY) as RoleName[]).filter(r => ROLE_PRIORITY[r] <= cap);
}
```

중앙 집중식 계층 구조를 사용하면 기능별로 임시방편적인 검사를 작성할 필요가 없습니다. 계층화된 가시성(검색 결과, 프로필 조회)과 계층화된 중재 권한(누가 누구를 차단할 수 있는지)이 이러한 기본 요소로부터 조합됩니다.

## 익명 및 서비스 간 엔드포인트 {#anonymous-and-service-to-service-endpoints}

메서드별 세 가지 인증 형태는 다음과 같습니다.

```typescript
// 1. Public — anyone with socket access
@Public({ auth: { allowAnonymous: true } })
async ping() { /* ... */ }

// 2. Authenticated user — any logged-in user
@Public({ auth: { roles: ['user', 'admin'] } })
async getProfile() { /* ... */ }

// 3. Recipient protocol — authenticated machine only
@Public({ auth: { roles: ['service_role'] } })
async prepareNodeStackStop(data: NodeStackStopRequest) { /* ... */ }
```

마스터-노드 간 경로는 `cluster/mesh-link.ts`와 `cluster/slave-connector.ts`에 구현되어 있습니다. 노드에 등록된 SSH 연결을 사용해 해당 노드의 서명 시크릿을 가져온 뒤, 발급자(issuer)가 `omnitron`이고 역할이 `service_role`인 HS256 JWT(기본 유효 기간 5분)를 발급하여 지속적인 피어(peer)를 인증합니다. 각 RPC는 해당 ID를 명시적으로 허용해야 하며, `CONTROL_PLANE_ROLES`와 `CONTROL_PLANE_READ_ROLES`를 통해 이 구분을 재사용할 수 있습니다.

머신 ID는 사용자 역할 계층 외부에 존재합니다. 계정 관리 권한이나 대화형 SSH 권한을 부여하지 않으므로, `service_role`을 가진 사용자 계정을 생성하거나 Console 세션을 머신 자격 증명으로 재사용하거나 역할 등급에서 머신 접근 권한을 추론하지 마세요.

## API 키 패턴(헤드리스 통합용) {#api-key-pattern-for-headless-integrations}

대화형 로그인을 거치지 않아야 하는 CI 에이전트, 파트너 통합 또는 스크립트 기반 클라이언트의 경우 다음과 같이 구성합니다.

```typescript
// In your identity app:
async createApiKey(userId: string, scopes: string[], expiresAt?: Date) {
  const apiKey = `pk_${crypto.randomBytes(32).toString('base64url')}`;
  const hash   = await argon2.hash(apiKey);
  await db.insertInto('api_keys').values({ userId, hash, scopes, expiresAt }).execute();
  return apiKey;     // returned ONCE; not stored in plaintext anywhere
}

async verifyApiKey(presented: string): Promise<AuthContext | null> {
  // Look up by prefix (first 8 chars) for fast filter
  const candidates = await db.selectFrom('api_keys')
    .where('hashPrefix', '=', presented.slice(3, 11))
    .selectAll().execute();
  for (const row of candidates) {
    if (await argon2.verify(row.hash, presented)) {
      return buildAuthContext(row.userId, row.scopes);
    }
  }
  return null;
}
```

그런 다음 인증 관리자에서 JWT 또는 API 키를 모두 허용하도록 설정합니다.

```typescript
if (token.startsWith('pk_')) return verifyApiKey(token);
return verifyJwt(token);
```

API 키는 JWT 역할보다 더 좁은 범위의 자체 스코프 목록을 가지므로, 키가 유출되더라도 부여된 권한 범위 내에서만 접근이 허용됩니다.

## TOTP / WebAuthn 2단계 인증 {#totp--webauthn-second-factor}

사람 사용자(특히 관리자)의 경우 로그인 시 2단계 인증을 요구할 수 있습니다.

```typescript
async signIn({ email, password, totpCode }) {
  const user = await this.users.verifyPassword(email, password);
  if (!user) throw Errors.unauthorized('invalid credentials');

  if (user.totpEnabled) {
    if (!totpCode) return { requires2fa: true };
    const ok = await verifyTotp(user.totpSecret, totpCode, /* window */ 1);
    if (!ok) throw Errors.unauthorized('invalid 2FA code');
  }

  return this.createSession(user);
}
```

WebAuthn / 패스키는 더 강력한 보안을 제공하며 동일한 흐름 형태를 따릅니다.

현재 Console에는 MFA 등록 또는 검증 흐름이 없습니다. 저장된 `totpEnabled` / `pgpEnabled` 필드는 이를 구현하지 않으며, `requiresMfa` 역시 강제 적용되는 Titan RPC 옵션이 아닙니다. 향후 2단계 인증 게이트를 UI에서 제공하려면 먼저 서버 측에서 증명을 검증하고 현재 세션에 바인딩하며 공유 인가 경로에서 이를 강제 적용해야 합니다.

## 설치 소유자로서 페어링된 계정 복구 {#installation-owner-recovery}

*프로토콜 v1(Omnitron 0.4.17+).* 사전에 등록된 한 명의 설치 소유자는 애플리케이션 접근 권한을 잃은 후 참여 애플리케이션에 페어링된 계정의 비밀번호를 교체할 수 있습니다. 일반적인 비밀번호 변경과 달리, 데몬 역할이나 로컬 Unix 소켓만으로는 이 신원을 증명할 수 없습니다.

### 설치 커미셔닝 {#commissioning-owner-recovery}

1. **소유자 패스키 생성:** Console HTTPS 오리진에서 `/auth/owner-recovery/enroll`을 열어 사용자 검증(user-verifying) ES256 패스키를 생성하고 `id`, `publicKey`(SPKI PEM), `userHandle`을 내보냅니다. 오프라인 Ed25519 커미셔닝 키는 프로비저닝 호스트에 보관합니다.
2. **오프라인으로 매니페스트 서명:** 불변의 설치/소유자/주체 ID, 양수 세대(generation) 값, 정확한 HTTPS 오리진, 컨트롤러 및 수신자 공개 키, 내보낸 패스키 디스크립터, 그리고 `enrollmentTokenHash`(소유자에게 비공개로 전달된 무작위 32바이트 base64url 등록 토큰의 소문자 SHA-256 해시)를 설정합니다.

   ```bash
   omnitron access sign-owner-recovery manifest.json \
     --key-file offline-key.pem \
     --output signed-manifest.json
   ```

3. **독립적인 이중 저장소 프로비저닝:** 독립적인 백업/복원 정책을 갖춘 별도의 `0700` 디렉터리에 데몬 소유의 빈 `0600` 일반 파일 두 개(`databasePath` 및 `continuityPath`)를 생성합니다. SQLite는 단일 저장소 스냅샷 롤백을 감지하기 위해 두 파일에 걸친 롤백 슈퍼 저널(super-journal)을 사용합니다.
4. **컨트롤러 구성:** `commissioningPublicKey`, `signingPrivateKey`(PKCS#8 PEM), `databasePath`, `continuityPath`, `commission`(서명된 매니페스트)을 포함하는 데몬 소유의 `0600` 권한 JSON 파일을 작성하고, 마스터의 `~/.omnitron/config.json`에 `ownerRecovery.authorityFile`을 설정합니다. 슬레이브 노드는 권한 서비스를 절대 노출하지 않습니다.
5. **로그인 상태에서 페어링:** 소유자가 활성 애플리케이션 세션에서 페어링을 시작하고 Console에 등록 토큰을 제출한 뒤 패스키를 검증합니다. `OmnitronOwnerRecovery.enroll`은 **1회용 128비트 오프라인 복구 코드 8개**를 단 한 번 반환하므로 인증기와 별도의 장소에 보관하세요. 권한 서비스는 대기 중인 검토 수를 `64`개로 제한하며 오프라인 코드 시도를 5분당 `8`회로 제한합니다.

### 5단계 런타임 복구 프로토콜 {#owner-recovery-runtime-protocol}

1. **시작(Begin):** 애플리케이션 백엔드가 인증된 Netron을 통해 `OmnitronOwnerRecovery@1.0.0.begin`을 호출하여 의도 다이제스트(intent digest)와 5분 제한 시간을 만료되는 비공개 브라우저 세션에 바인딩합니다.
2. **승인(Approve):** 컨트롤러의 등록된 HTTPS 오리진(`/auth/owner-recovery`)에서 소유자가 WebAuthn 어설션을 검증하고 오프라인 코드 하나를 `approve`에 제출하여 코드를 원자적으로 소모하고 주체 잠금(subject lock)을 획득합니다.
3. **반환(Return):** 컨트롤러는 검증을 완료한 브라우저에만 단기 1회용 연속 토큰(continuation)을 발급하며, 브라우저는 동일 브라우저 세션 확인과 함께 애플리케이션의 등록된 HTTPS 콜백으로 이를 POST 전송합니다.
4. **청구 및 적용(Claim & apply):** 소유자가 애플리케이션 오리진에서 새 비밀번호를 입력하면, 애플리케이션은 `claim`을 호출해 도메인이 분리된 승인(grant)을 획득하고 `ApplicationOwnerRecovery@1.replaceOwnPassword`를 실행하여 단일 트랜잭션 내에서 비밀번호 검증기를 업데이트하고, 세션 해지 에포크(epoch)를 증가시키며, 서명된 영수증(receipt)을 기록합니다.
5. **확인 / 조정(Acknowledge / reconcile):** 애플리케이션이 서명된 영수증을 `OmnitronOwnerRecovery.acknowledge`에 전달합니다. `claim` 이후 응답이 유실된 경우 `OmnitronOwnerRecovery.status`와 `cancel`은 애플리케이션이 자체 `ApplicationOwnerRecovery@1` 서비스에 대해 실행하는 서명된 `receipt-query` / `fence` 권한을 반환합니다(`cancel`은 아직 청구되지 않은 작업만 종료하며, 재시도하더라도 작업 ID만으로 권한을 재발급할 수는 없습니다).

[애플리케이션 통합](../titan/modules/auth.mdx#owner-recovery-protocol) · [커미셔닝 및 복구 프로토콜](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/OWNER-ACCESS-RECOVERY.md)

## WebSocket에서의 인증 {#auth-in-websockets}

WS 인증은 **업그레이드 요청** 시에만 검증됩니다.

```typescript
ws.on('upgrade', async (req) => {
  const token = extractBearer(req) ?? extractCookieToken(req);
  if (!token) return ws.reject(401);
  const authCtx = await authManager.verify(token);
  ws.context = authCtx;
});
```

업그레이드 후 Netron은 자격 증명을 비공개로 유지하며 각 호출 전에 권한을 재검증합니다. 변경된 역할은 메서드 게이트에 반영되며, 해지되었거나 만료된 자격 증명은 거부됩니다. 인증 자격 증명은 직렬화된 컨텍스트에 절대 노출되지 않습니다.

소켓이 열려 있는 동안 토큰을 순환하려면 클라이언트가 `token.expiring-soon` 푸시를 수신한 뒤 HTTP를 통해 토큰을 갱신하고 WS를 다시 연결합니다. 애플리케이션은 명시적으로 활성화된 인증 태스크를 사용할 수도 있으며, HTTP 쿠키 전용 애플리케이션은 기존에 구축된 갱신 흐름을 유지해야 합니다.

## 비공개 런타임 스토리지 {#private-runtime-storage}

POSIX 시스템에서는 런타임 디렉터리가 `0700`으로, 상태·백업·저널 파일은 `0600`으로 밀봉(seal)됩니다. 밀봉 과정에서는 리프 심볼릭 링크를 따라가지 않고 대상을 열어 파일 유형과 소유자를 확인한 뒤, 해당 열린 파일의 권한을 변경하고 결과를 검증합니다. 공유 하드 링크 파일과 호환되지 않는 소유자는 거부됩니다. 권한 변경에 실패하면 안전하지 않은 백업으로 성공 처리하는 대신 작업 실패로 처리합니다.

메인 파일은 반드시 존재해야 합니다. 선택 사항인 SQLite `-wal`/`-shm` 보조 파일이 없는 경우는 허용되지만, 그 외의 접근 오류는 전파됩니다. 비공개 런타임 파일 대신 심볼릭 링크를 사용하지 마세요. 이러한 검사는 POSIX 전용이며, Windows 배포에서는 동등한 소유자 전용 ACL 정책이 필요합니다. 또한 이 검사가 쓰기 가능한 상위 디렉터리를 권한 있는 로컬 프로세스에 대한 샌드박스로 만들어 주는 것은 아닙니다.

## 감사 로깅 {#audit-logging}

데몬은 `AuditService`를 통해 컨트롤 플레인 이벤트를 저장합니다. 현재 와이어 필드는 `action`, `resourceType`, `resourceId`, `details`이며, 행위자 신원은 요청 컨텍스트에서 가져옵니다. 이벤트는 Console의 **Audit** 페이지 또는 `omnitron audit` 명령으로 조회할 수 있습니다.

계정 생성, 역할 변경, 세션 해지는 변경 작업과 동일한 PostgreSQL 트랜잭션 내에서 감사 행을 기록합니다. 감사 기록에 실패하면 해당 변경 사항도 롤백됩니다. 대화형 SSH는 호스트 신뢰 변경이나 세션 열기 전에 감사 기록이 성공해야 하며, 수명 주기 완료 기록은 최선형(best-effort)으로 처리됩니다. 기존의 여러 운영 경로에서는 가용성을 유지하기 위해 여전히 최선형 감사 방식을 사용합니다. 이러한 보장 수준은 경로마다 다르므로 보편적인 fail-closed 감사 정책으로 표현해서는 안 됩니다.

토큰, 비밀번호, SSH 키, 명령, 터미널 트랜스크립트는 새 계정/터미널 감사 세부 정보에서 제외됩니다. 데이터베이스 기록은 위변조 방지(tamper-evident) 기능이 있는 외부 아카이브가 아니므로, 이러한 속성이 필요한 배포 환경에서는 별도로 제어되는 감사 싱크가 필요합니다.

## 안티패턴 {#anti-patterns}

- **커스텀 HTTP 라우트에서 RPC 인터페이스보다 약한 인증 검사를 수행하는 경우.** 두 경로 모두에서 항상 동일한 접근 조건자(`assertAccess`, `requireRole`)를 호출하세요.
- **URL에 토큰을 포함하는 경우.** 프록시 로그, 브라우저 기록, Referer 헤더에 노출될 수 있습니다. 항상 `Authorization: Bearer`를 사용하세요.
- **중요한 작업에 `cnf.fp`를 사용하지 않는 경우.** 읽기 API에는 15분 만료 JWT로 충분하지만, 파괴적인 작업에서는 토큰 순환 시 즉시 무효화되도록 토큰 바인딩을 사용하는 것이 좋습니다.
- **"내부" 서비스에 대해 RLS를 건너뛰는 경우.** 내부 호출자도 자체 AuthContext를 전달하므로, ID 앱 자체의 쿼리조차 심층 방어(defense in depth) 수단으로 RLS의 이점을 얻을 수 있습니다.
- **스코프 없는 API 키.** 스코프가 없는 API 키는 사실상 전체 권한 자격 증명이나 다름없습니다. 항상 스코프 목록을 필수로 지정하세요.
- **모든 용도에 하나의 키를 사용하는 경우.** 세밀한 순환과 해지가 가능하도록 통합별로 키를 분리하세요.
- **토큰을 로깅하는 경우.** 디버그 수준이라도 로그에 JWT가 남으면 로그 접근 권한이 있는 누구나 사용자를 사칭할 수 있습니다. 실패 시에는 전체 토큰 대신 `kid` + `code`만 기록하세요.
- **상태 변경 엔드포인트에 `allowAnonymous: true`를 설정하는 경우.** 명확히 구분하세요. 읽기 전용 자동 검색은 괜찮지만, 상태를 쓰는 모든 엔드포인트에는 인증이 필요합니다.

## 관련 문서 {#see-also}

- [데몬 / 인증 흐름](./daemon.md#auth-flow) — 데몬 자체의 인증
- [Console 접근 제어](./access.md) — 계정 관리 및 유효 권한
- [SSH 워크스페이스](./terminal.md) — 고정된 터미널과 소유권
- [서비스 레퍼런스](./services-reference.md) — `OmnitronAuth`, `OmnitronAccess` 및 터미널 메서드
- [모범 사례 / 공유 인증](./best-practices.md#shared-authentication-across-apps)
- [`titan-auth`](../titan/modules/auth.mdx) — JWT 모듈 레퍼런스
- [`titan-database`](../titan/modules/database.mdx) — RLS 플러그인
