---
sidebar_position: 14
id: "ko/omnitron/auth-rbac"
slug: "/ko/docs/omnitron/auth-rbac"
title: "인증 및 RBAC"
description: "인증, 세션, JWT, RBAC 역할 및 RLS 컨텍스트 전파."
locale: "ko"
canonicalId: "omnitron/auth-rbac"
canonicalSha256: "9c26c97a05c68721"
---

# 인증 및 RBAC {#auth-rbac}

:::info
이 페이지는 **운영자 중심** 인증 인터페이스(CLI, 웹앱, MCP, 서비스 간 통신)를 다룹니다. 프레임워크에 독립적인 인가 프리미티브(권한 문법, 사용자별 재정의, ABAC 조건, RLS 브리지, 감사 추적)에 대해서는 [인증 및 인가](../auth/index.md)에서 시작하세요.
:::

Omnitron은 컨트롤 플레인에서 인간 운영자와 머신 ID를 인증합니다. [Console 접근](./access.md)에서는 웹앱과 CLI가 공유하는 구현된 계정 관리 흐름을 설명합니다. 아래의 최종 사용자 ID 관련 예제는 애플리케이션 통합 패턴이며, 추가적인 Console 로그인 방식이 아닙니다.

## 세 가지 ID 인터페이스 {#three-identity-surfaces}

| 인터페이스 | 신뢰 소스 | 인증 흐름 |
| ---------- | --------- | --------- |
| 로컬 CLI | OS 수준 파일 권한(Unix 소켓 `0o600`) | 암묵적 관리자 — JWT 불필요 |
| 웹앱 / 원격 CLI | `OmnitronAuth.signIn`이 발급한 JWT | 토큰 기반 피어; 각 호출마다 현재 권한 확인 |
| 서비스 간 통신(클러스터, 플릿, 동기화) | 등록된 SSH 연결을 통해 전달되는 노드별 서명 시크릿 | 인증된 피어에서의 단기 수명 `service_role` JWT |

에코시스템의 앱은 **네 번째** 인터페이스인 앱 중 하나에 대해 인증하는 최종 사용자를 추가합니다. 권장 패턴(프로덕션 레퍼런스에서 사용됨)은 다음과 같습니다:

| 사용자 정의 인터페이스 | 신뢰 소스 | 인증 흐름 |
| ---------------------- | --------- | --------- |
| 최종 사용자 HTTP / WS 호출 | *자체* ID 앱이 발급한 JWT | 팬아웃 내 모든 앱에서 동일한 JWT 검증 |

## 세 가지 RBAC 역할 {#three-rbac-roles}

| 역할 | 상속 | 수행 가능한 작업 |
| ---- | ---- | ---------------- |
| `viewer` | — | 읽기 전용: 목록 조회 / 검사 / 상태 / 메트릭 / 상태 점검 / 로그 |
| `operator` | `viewer` | Viewer + 수명 주기: 시작 / 중지 / 재시작 / 리로드 / 스케일링 |
| `admin` | `operator`, `viewer` | Operator + 임의 실행, SSH, 자동화, shutdown / reloadConfig / secrets / setMetricsEnabled |

복제 수집(Replication ingestion) 및 아웃박스 확인 응답에는 관리자 또는 서비스 권한이 필요합니다. 운영자는 진단을 검사할 수 있지만 영속성 증거를 위조하거나 대기 중인 레코드를 해제할 수는 없습니다.

메서드는 `VIEWER_ROLES`, `OPERATOR_ROLES` 및 `ADMIN_ROLES`를 통해 명시적인 역할 목록을 선언합니다. `@omnitron-dev/access/roles`의 공유 계층 구조는 계정 및 터미널 경계에서의 실시간 주체(principal) 검사도 지원합니다. 알 수 없는 역할에는 암묵적 권한이 부여되지 않습니다.

마스터에서의 인간 사용자 토큰 검증은 PostgreSQL에서 현재 계정 역할을 읽습니다. 이전 JWT 역할 클레임은 강등된 역할을 유지할 수 없습니다. `OmnitronAccess.describe()`는 실행 중인 서비스의 데코레이터와 Titan 인가 규칙에서 UI 카탈로그를 도출합니다. [권한 회수 동작](./access.md#change-roles-and-revoke-sessions)을 참조하세요.

```typescript
// From the daemon RPC service:
@Public({ auth: { roles: VIEWER_ROLES } })   // ['admin','operator','viewer']
async list(): Promise<ProcessInfoDto[]> { /* ... */ }

@Public({ auth: { roles: OPERATOR_ROLES } }) // ['admin','operator']
async startApp(...) { /* ... */ }

@Public({ auth: { roles: ADMIN_ROLES } })    // ['admin']
async shutdown(...) { /* ... */ }

@Public({ auth: { allowAnonymous: true } })  // no token required
async ping() { /* ... */ }
```

→ 전체 메서드별 역할 맵은 [데몬 / RPC 인터페이스](./daemon.md#rpc-surface--omnitrondaemon-service)를 참조하세요.

## 팬아웃 앱 전반의 공유 JWT {#shared-jwt-across-fan-out-apps}

하나의 ID 소유자가 사용자 토큰을 발급하고, 각 백엔드는 토큰 서명을 검증한 뒤 소유자에게 현재 세션과 권한 부여 내역을 요청합니다. 서명 유효성만으로는 현재 권한이 입증되지 않습니다. 사용자 및 서비스 자격 증명은 명시적인 발급자 제어하에 두고, 신뢰 경계별로 서명 자격 증명을 격리하세요.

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

기본 제공되는 [shared-session 프리셋](../titan/modules/shared-session.md)을 사용하고 애플리케이션이 소유한 `sessionAuthority(sessionId, userId)` 어댑터를 제공하세요. 소유자는 자체 데이터베이스를 직접 읽고, 다른 백엔드는 보호된 `SessionAuthority` 서비스를 호출합니다. 정책 정의는 브라우저 안전한 Access 레이어에 유지하면서 부트스트랩 연결 코드는 하나의 워크스페이스 패키지에서 공유하세요.

레지스트리 호환 모드는 `sessionRedis`와 `sessionLookup`을 지원하지만 캐시 항목을 자동으로 복원하지는 않습니다. 캐시 복원과 회수는 동일한 직렬화 프로토콜을 공유해야 합니다. Redis 캐시 히트만으로는 최신 데이터베이스 권한 회수나 권한 수정이 전파되었음을 보장할 수 없습니다.

## 중복 정책 엔진 없는 애플리케이션 권한 {#application-authority-without-duplicate-policy-engines}

세 가지 책임을 분리하여 유지하세요:

- **Access**는 권한 키, 시스템 역할 계층 구조 및 세션 정책을 평가합니다.
- **Titan / Titan Auth**는 자격 증명을 검증하고 현재 권한을 확인하며 호출 컨텍스트를 격리하고 전송/메서드 허용 여부를 강제합니다.
- **애플리케이션**은 자체 계정, 할당 및 리소스 레코드를 소유합니다. 애플리케이션의 표준 어댑터는 일관된 데이터베이스 스냅샷을 읽고 공유 프레디케이트를 사용하며, CLI와 브라우저 제어 기능이 이 권한을 소비합니다.

재사용 가능한 애플리케이션 권한 역할은 권한 부여를 각 계정에 복사하는 대신 정의를 참조해야 합니다. 시스템 등급은 이러한 정의와 분리하여 유지하세요. 사용자 지정 역할의 이름을 변경하더라도 서비스 ID나 관리자 등급이 생성되어서는 안 됩니다. 적용 가능한 권한 부여는 합집합으로 결합하되, 적용 가능한 **모든** 세션 정책을 충족해야 합니다. 할당된 정의가 누락된 경우 제한을 조용히 제거하지 말고 접근을 거부해야 합니다.

민감한 할당 변경 사항은 현재 행위자, 대상 및 역할 정의와 함께 직렬화하세요. 동일한 [Titan 데이터베이스 트랜잭션](../titan/modules/database.mdx) 내에서 위임 상한을 검증하고 감사 레코드를 커밋하세요. 폼은 편집한 버전이나 할당 내역을 함께 전달하여 동시 변경 시 다른 관리자의 작업을 덮어쓰지 않고 충돌을 반환하도록 해야 합니다.

리프레시 토큰 로테이션, 세션 연장 및 액세스 토큰 발급 역시 하나의 트랜잭션에 속해야 합니다. 서명 또는 권한 저장소 실패 시 제출된 리프레시 자격 증명을 보존해야 합니다. 리포지토리는 트랜잭션/세이브포인트 동작을 Kysera에 위임하는 Titan의 트랜잭션 컨텍스트에 참여해야 하며, 작업 내부에서 독립적인 트랜잭션을 시작해서는 안 됩니다. 호환성 캐시는 커밋 이후에 업데이트하고 인가 결정에서는 제외하세요.

이는 애플리케이션 통합 요구 사항입니다. shared-session 프리셋은 애플리케이션의 역할 할당 스키마, 리프레시 토큰 저장소 또는 편집기를 생성하지 않습니다.

## 인가 업데이트 활성화 {#activate-an-authorization-update}

컨트롤러, 상주 실행 소유자 및 애플리케이션 런타임은 별개의 아티팩트로 취급하세요. 백엔드 핸드오프가 성공하면 컨트롤러는 업데이트되지만, 소유자나 애플리케이션에 이미 로드된 코드는 교체되지 않습니다. 보안 롤아웃 완료를 선언하기 전에 각 아티팩트를 점검하세요. 소유자를 재시작하려면 애플리케이션 유지 보수 기간이 필요하므로, `handoffSupported`만으로 중단 없는 소유자 업그레이드가 가능하다고 추론하지 마세요.

공유 세션 권한의 경우 호환되는 추가 스키마 변경 사항을 먼저 적용한 다음 권한 서비스, 해당 소비자 및 계정 관리 UI를 업데이트하세요. 권한 엔드포인트를 명시적으로 구성하세요. 동시 실행되는 Netron 클라이언트에는 고유한 라우팅 ID를 부여해야 하며, 공유 진단 레이블은 ID가 아닙니다. 아티팩트를 시작하기 전에 해당 부트스트랩 어댑터와 애플리케이션이 동일한 Titan 런타임을 확인하는지 검증하세요.

`omnitron access show --json`과 Console **Access**를 비교하되 각각의 ID 차이를 고려하세요. 소유자 전용 로컬 소켓은 로컬 관리자 권한을 부여하는 반면, 브라우저는 로그인한 계정의 역할을 갖습니다. 거부된 메서드에 대한 직접 호출을 포함하여 실제 토큰 전송을 통해 viewer와 operator를 검증하세요. 탐색 항목을 숨기는 것만으로는 권한 검사가 아닙니다. 연결된 상태에서 테스트 계정의 역할을 변경하여 세션 회수를 검증하고, 확인 후 임시 계정과 세션을 제거하세요.

코드 롤백 중에는 추가된 컬럼을 유지하세요. 새로운 권한 할당이나 세션 제한이 한 번 사용되고 나면, 이를 무시하는 이전 아티팩트는 스키마를 읽을 수 있더라도 안전한 롤백 대상이 아닙니다. 복원하기 전에 데이터 호환성과 인가 시맨틱을 모두 확인하세요.

## 토큰 캐시 {#token-cache}

shared-session 프리셋과 Omnitron 데몬은 인증 결과 캐싱을 비활성화합니다. 서명 검증은 독립적으로 캐싱할 수 있습니다. Netron은 각 호출 전에 지속적인 토큰 기반 피어를 재검증하므로 실시간 역할 변경이 재연결 없이 메서드 게이트에 반영됩니다. 다른 애플리케이션이 캐싱을 명시적으로 활성화한 경우에도 만료 시간이 캐시된 결과를 제한합니다.

권한 저장소 실패는 503 상태를 유지하며 만료된 오래된 인가를 허용하지 않습니다. 진행 중인 작업은 허용 시점의 컨텍스트를 유지하며, 중요한 변경 작업은 추가로 트랜잭션 수준의 소유권 및 권한 검사를 사용해야 합니다.

## `cnf.fp`를 통한 토큰 바인딩 {#token-binding-via-cnffp}

표준 JWT 인증에는 한 가지 약점이 있습니다. 탈취된 단기 수명 토큰이 만료될 때까지 작동한다는 점입니다. **`cnf.fp`는 JWT를 리프레시 체인에 바인딩**하므로 체인이 로테이션되거나 회수되면 만료 전이라도 JWT가 즉시 무효화됩니다.

작동 방식은 다음과 같습니다:

1. ID 앱이 리프레시 토큰을 발급하고 해당 ID인 `rtid`를 기록합니다.
2. 액세스 JWT를 발급할 때 JWT 클레임에 `cnf.fp = HMAC(secret, rtid)`를 스탬핑합니다.
3. 모든 백엔드는 서명 및 세션을 검증한 후 추가로 다음을 수행합니다:
   a. 표준 권한 스냅샷에서 세션의 **현재 활성화된** 리프레시 토큰 ID를 조회합니다.
   b. `HMAC(secret, currentRtid)`를 계산합니다.
   c. `cnf.fp`가 일치하지 않으면 → 401로 거부합니다.

결과적으로 리프레시 체인이 로테이션되거나(사용자가 다른 곳에서 로그인함) 회수되면(사용자가 비밀번호를 변경함) `exp`를 기다리지 않고 JWT 작동이 즉시 중지됩니다.

```typescript
createJwtAuthManager({
  // ...
  cnfHmacSecret: process.env.JWT_SECRET,  // typically the same JWT signing key
});
```

HMAC 시크릿은 관례적으로 JWT 서명 키와 동일하며, `kid` 메커니즘으로 처리되는 단일 로테이션 대상입니다.

## 리프레시 토큰 로테이션 {#refresh-token-rotation}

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

리프레시 토큰은 **1회용**이며, `rtid_N`을 사용하면 해당 토큰이 무효화되고 `rtid_N+1`이 생성됩니다. 이전 리프레시 토큰의 재사용은 토큰 탈취의 강력한 신호입니다.

## 다중 키 JWT 검증 (무중단 로테이션) {#multi-key-jwt-verification-rotation-without-downtime}

```typescript
JwtModule.forRoot({
  algorithm: 'HS256',
  jwtSecret: 'current-key',                  // legacy / fallback
  verificationKeys: {
    'k2025-01': 'older-key-still-valid',
    'k2025-04': 'current-key',
    'k2025-07': 'next-key',
  },
});
```

발급 시 JWT 헤더에 `kid: 'k2025-04'`를 설정하세요. 검증자는 `kid`를 기준으로 일치하는 키를 선택합니다. 다음 순서로 로테이션합니다:

1. 새 `kid`로 새 키를 추가합니다.
2. 새 `kid`로 서명을 시작합니다(모든 곳에 조율된 배포).
3. 이전 키 토큰이 모두 만료(`exp`)될 때까지 기다립니다.
4. `verificationKeys`에서 이전 키를 제거합니다.

다운타임도 없고 강제 로그아웃도 발생하지 않습니다.

## RLS 컨텍스트 전파 {#rls-context-propagation}

Netron 인증 매니저는 호출 메타데이터에 `authContext`를 채우며, **호출 래퍼(invocation wrapper)**는 이를 kysera RLS 스코프로 매핑하여 Postgres 정책이 올바른 세션 변수를 참조할 수 있도록 합니다.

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

인증된 호출은 호출 기간 동안 해당 RLS 컨텍스트를 설치합니다. Kysera RLS 플러그인으로 구성된 리포지토리는 이 컨텍스트를 읽습니다. 이 래퍼는 인증 컨텍스트가 없는 호출을 애플리케이션의 공개 메서드 및 데이터베이스 정책으로 그대로 전달합니다.

:::note{title="하나의 래퍼, 두 곳에서의 적용"}
`transport/http/server.ts`는 요청마다 이를 적용합니다. 모든 소켓 전송(WebSocket, TCP, Unix)은 `remote-peer.ts`를 통해 디스패치되며, `remote-peer.ts`는 `CALL` 분기에서 호출마다 이를 적용하고 동일한 형태의 메타데이터 맵을 구성하므로 HTTP를 기준으로 작성된 래퍼가 변경 없이 그대로 작동합니다.

최근까지는 HTTP 측만 존재하여 WebSocket을 통해 도착한 호출은 **RLS 컨텍스트 없이** 실행되었습니다. 이 경우 열려 있기보다는 닫힌 형태로 실패(fail-closed)했는데 — kysera가 `SELECT`에 불가능한 프레디케이트를 부여하고 `UPDATE` / `DELETE`가 어떤 행도 수정하지 못하게 하기 때문에 — 오류 대신 단순히 비어 있는 실시간 페이지로 나타났습니다. 잘못된 결과가 오류가 아니라 데이터가 없는 것처럼 보였기 때문에 이 문제가 오랫동안 드러나지 않았습니다.
:::

## 최종 사용자 RBAC를 위한 역할 계층 패턴 {#role-hierarchy-patterns-for-end-user-rbac}

(위의 운영자 역할과 별개인) 애플리케이션 자체의 역할 시스템에서는 계층 구조를 선언하고 라이브러리 함수가 우선순위를 처리하도록 하세요:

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

중앙 집중식 계층 구조 = 기능별 임시(ad-hoc) 검사 제거. 계층형 가시성(검색 결과, 프로필 보기)과 계층형 중재(누가 누구를 차단할 수 있는지)가 이러한 프리미티브로부터 구성됩니다.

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

마스터에서 노드로의 경로는 `cluster/mesh-link.ts`와 `cluster/slave-connector.ts`에 구현되어 있습니다. 이 경로는 노드의 등록된 SSH 연결을 사용해 해당 노드의 서명 시크릿을 가져오고, 발급자 `omnitron`과 역할 `service_role`(기본 유효 시간 5분)이 포함된 HS256 JWT를 발급한 뒤 영구 피어를 인증합니다. 각 RPC는 이 신원을 명시적으로 허용해야 합니다. `CONTROL_PLANE_ROLES`와 `CONTROL_PLANE_READ_ROLES`는 이러한 구분을 재사용할 수 있게 해 줍니다.

머신 신원은 사람 역할 계층 구조의 밖에 있습니다. 계정 관리나 대화형 SSH 권한을 부여하지 않습니다. `service_role`을 가진 사람 계정을 생성하거나, Console 세션을 머신 자격 증명으로 재사용하거나, 역할 등급으로부터 머신 접근 권한을 추론하지 마십시오.

## API 키 패턴 (헤드리스 연동용) {#api-key-pattern-for-headless-integrations}

대화형 로그인을 거치지 않아야 하는 CI 에이전트, 파트너 연동 또는 스크립트 클라이언트의 경우:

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

그런 다음 인증 관리자에서 JWT 또는 API 키 중 하나를 수락하도록 구성합니다.

```typescript
if (token.startsWith('pk_')) return verifyApiKey(token);
return verifyJwt(token);
```

API 키는 JWT 역할보다 더 좁은 자체 스코프 목록을 가지므로, 키가 유출되더라도 부여된 범위 내의 접근만 허용됩니다.

## TOTP / WebAuthn 2단계 인증 {#totp--webauthn-second-factor}

사람 사용자(특히 관리자)의 경우 로그인 시 2단계 인증을 요구합니다.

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

WebAuthn / 패스키는 더 강력한 수단이지만 흐름의 형태는 동일합니다.

현재 Console에는 MFA 등록 또는 검증 흐름이 없습니다. 저장된 `totpEnabled` / `pgpEnabled` 필드는 이를 구현하지 않으며, `requiresMfa`는 강제 적용되는 Titan RPC 옵션이 아닙니다. 향후 2단계 인증 게이트가 UI에 제공되려면 먼저 서버 측에서 증명을 검증하고 현재 세션에 바인딩하며 공유 인가 경로에서 이를 강제 적용해야 합니다.

## 설치 소유자로서 페어링된 계정 복구 {#installation-owner-recovery}

접근 권한을 잃기 전에 설치를 커미셔닝하고, 애플리케이션 계정을 페어링한 뒤, Console에 소유자를 등록해 두십시오. 오프라인 복구 코드는 패스키와 별도로 보관하십시오. 복구는 해당 특정 설치 및 페어링된 계정에 대해서만 사용할 수 있습니다.

복구 과정에서 소유자는 Console에서 계정과 작업을 검토한 뒤 패스키와 사용하지 않은 코드 하나로 확인합니다. 애플리케이션은 대체 비밀번호를 수신하고, 계정의 기존 세션을 취소하며, 동일한 트랜잭션 내에서 결과를 기록합니다. 응답이 유실된 경우 애플리케이션 복제본은 원래 작업에 대해 서명된 영수증을 읽을 수 있습니다. 취소 처리 시에는 애플리케이션이 이미 커밋한 변경 사항을 고려해야 합니다. [애플리케이션 연동](../titan/modules/auth.mdx#owner-recovery-protocol) · [커미셔닝 및 복구 프로토콜](https://github.com/omnitron-dev/omni/blob/v0.4.40/apps/omnitron/OWNER-ACCESS-RECOVERY.md)

## WebSocket 인증 {#auth-in-websockets}

WS 인증은 **업그레이드 요청**에서만 검증됩니다.

```typescript
ws.on('upgrade', async (req) => {
  const token = extractBearer(req) ?? extractCookieToken(req);
  if (!token) return ws.reject(401);
  const authCtx = await authManager.verify(token);
  ws.context = authCtx;
});
```

업그레이드 이후 Netron은 자격 증명을 비공개로 유지하며 각 호출 전에 권한을 재검증합니다. 변경된 역할은 메서드 게이트에 반영되며, 취소되거나 만료된 자격 증명은 거부됩니다. 인증 자격 증명은 직렬화된 컨텍스트에 절대 노출되지 않습니다.

소켓이 열려 있는 동안 토큰을 순환하려면 클라이언트가 `token.expiring-soon` 푸시를 수신한 뒤 HTTP를 통해 토큰을 갱신하고 WS를 다시 연결합니다. 애플리케이션은 명시적으로 활성화된 인증 작업을 사용할 수도 있으며, HTTP 쿠키 전용 애플리케이션은 기존에 확립된 갱신 흐름을 유지해야 합니다.

## 비공개 런타임 스토리지 {#private-runtime-storage}

POSIX 시스템에서는 런타임 디렉터리가 `0700`으로, 상태·백업·저널 파일이 `0600`으로 봉인됩니다. 봉인 과정은 리프 심볼릭 링크를 따라가지 않고 대상을 연 다음 파일 유형과 소유자를 확인하고, 열린 파일에 대해 권한을 변경한 뒤 결과를 검증합니다. 공유 하드 링크 파일과 호환되지 않는 소유자는 거부됩니다. 권한 변경에 실패하면 안전하지 않은 백업이 성공한 것으로 간주하지 않고 작업 실패로 처리합니다.

기본 파일은 반드시 존재해야 합니다. 선택 사항인 SQLite `-wal`/`-shm` 보조 파일이 없는 경우는 허용되지만, 그 외의 접근 오류는 그대로 전파됩니다. 비공개 런타임 파일의 대체 수단으로 심볼릭 링크를 사용하지 마십시오. 이러한 검사는 POSIX 전용이며, Windows 배포에서는 이에 상응하는 소유자 전용 ACL 정책이 필요합니다. 또한 이 검사는 쓰기 가능한 상위 디렉터리를 권한 있는 로컬 프로세스로부터 격리하는 샌드박스로 만들어 주지는 않습니다.

## 감사 로깅 {#audit-logging}

데몬은 `AuditService`를 통해 컨트롤 플레인 이벤트를 저장합니다. 현재 전송 필드는 `action`, `resourceType`, `resourceId`, `details`이며, 행위자 신원은 요청 컨텍스트에서 가져옵니다. 이벤트는 Console의 **Audit** 페이지 또는 `omnitron audit`를 통해 조회할 수 있습니다.

계정 생성, 역할 변경, 세션 취소는 변경 작업과 동일한 PostgreSQL 트랜잭션에 감사 행을 기록합니다. 감사 기록에 실패하면 해당 변경도 롤백됩니다. 대화형 SSH는 호스트 신뢰 변경이나 세션 열기 전에 감사 기록이 성공해야 하며, 수명 주기 완료 기록은 최선형(best-effort)으로 처리됩니다. 기존의 여러 운영 경로는 가용성을 유지하기 위해 여전히 최선형 감사를 사용합니다. 이러한 보장은 경로마다 다르므로 보편적인 fail-closed 감사 정책으로 간주해서는 안 됩니다.

토큰, 비밀번호, SSH 키, 명령어 및 터미널 트랜스크립트는 새 계정/터미널 감사 세부 정보에서 제외됩니다. 데이터베이스 감사 로그는 위변조 방지 외부 아카이브가 아니므로, 이러한 특성이 필요한 배포 환경에서는 별도로 제어되는 감사 싱크를 구성해야 합니다.

## 안티패턴 {#anti-patterns}

- **RPC 표면보다 약한 커스텀 HTTP 라우트의 인증 검사.** 두 경로 모두에서 항상 동일한 접근 조건자(`assertAccess`, `requireRole`)를 호출하십시오.
- **URL에 토큰 포함.** 프록시 로그, 브라우저 기록, Referer 헤더에 노출됩니다. 항상 `Authorization: Bearer`를 사용하십시오.
- **고위험 작업에서 `cnf.fp` 미사용.** 읽기 API에는 15분 만료 JWT로 충분하지만, 파괴적 작업에서는 순환 시 즉시 무효화되도록 토큰 바인딩을 사용하는 것이 좋습니다.
- **"내부" 서비스에 대한 RLS 건너뛰기.** 내부 호출자도 자체 AuthContext를 전달하므로, 신원 관리 앱 자체의 쿼리조차 심층 방어로서 RLS의 이점을 얻을 수 있습니다.
- **스코프 없는 API 키.** 스코프가 없는 API 키는 사실상 전체 권한을 가진 자격 증명과 다름없습니다. 항상 스코프 목록을 요구하십시오.
- **모든 곳에 하나의 키 사용.** 순환 및 취소를 세밀하게 제어할 수 있도록 연동 대상별로 키를 분리하십시오.
- **토큰 로깅.** 디버그 수준이라도 로그에 JWT가 남으면 로그 접근 권한이 있는 누구나 사용자를 사칭할 수 있습니다. 실패 시 전체 토큰이 아니라 `kid` + `code`를 기록하십시오.
- **상태 변경 엔드포인트에 `allowAnonymous: true` 설정.** 명시적으로 구분하십시오. 읽기 전용 자동 탐색은 괜찮지만, 상태를 쓰는 모든 작업은 인증을 요구해야 합니다.

## 참고 항목 {#see-also}

- [데몬 / 인증 흐름](./daemon.md#auth-flow) — 데몬 자체 인증
- [Console 접근 제어](./access.md) — 계정 관리 및 유효 권한
- [SSH 워크스페이스](./terminal.md) — 고정 터미널 및 소유권
- [서비스 레퍼런스](./services-reference.md) — `OmnitronAuth`, `OmnitronAccess` 및 터미널 메서드
- [모범 사례 / 공유 인증](./best-practices.md#shared-authentication-across-apps)
- [`titan-auth`](../titan/modules/auth.mdx) — JWT 모듈 레퍼런스
- [`titan-database`](../titan/modules/database.mdx) — RLS 플러그인
