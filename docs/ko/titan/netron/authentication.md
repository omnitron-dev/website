---
sidebar_position: 4
id: "ko/titan/netron/authentication"
slug: "/ko/docs/titan/netron/authentication"
title: "인증"
description: "AuthenticationManager, AuthorizationManager, BuiltInPolicies, AuthConfig에 대한 레퍼런스입니다."
locale: "ko"
canonicalId: "titan/netron/authentication"
canonicalSha256: "afb248ee5b81d2e0"
---

# 인증 {#authentication}

:::info
이 페이지는 `AuthConfig`, PolicyEngine 및 `BuiltInPolicies` 라이브러리에 대한 Netron 계층 레퍼런스입니다. 전체 인가 체계(권한 문법, 사용자별 재정의, RLS 브리지, 감사)를 살펴보려면 [인증 및 인가](../../auth/index.md)부터 확인하세요. 아래의 `@Auth({policies})` 형식으로 컴파일되는 상위 수준 퍼사드 데코레이터에 대해서는 [권한 → 스코프](../../auth/permissions.md#scopes)를 참조하세요.
:::

Netron은 **인증(authentication)**(호출자가 누구인가?)과 **인가(authorisation)**(이 호출자가 이 작업을 수행할 수 있는가?)를 분리합니다. 두 개의 관리자, 하나의 공유 정책 엔진, 그리고 조합 가능한 정책으로 구성됩니다.

임포트 경로:

```typescript
import {
  AuthenticationManager,
  AuthorizationManager,
  PolicyEngine,
  BuiltInPolicies,
} from '@omnitron-dev/titan/netron/auth';
```

## 두 가지 관리자 {#the-two-managers}

| 관리자                   | 역할                                                        |
| ------------------------ | ----------------------------------------------------------- |
| `AuthenticationManager`  | 자격 증명을 검증하고 인증 컨텍스트를 생성합니다             |
| `AuthorizationManager`   | 인증 컨텍스트를 기준으로 정책을 평가합니다                  |

```mermaid
flowchart LR
  Req[Incoming RPC call]
  Req --> Authn[AuthenticationManager<br/>validate JWT / token]
  Authn -->|valid| Ctx[AuthContext<br/>userId, roles, scopes]
  Authn -->|invalid| F1[TitanError<br/>UNAUTHORIZED / 401]
  Ctx --> Authz[AuthorizationManager<br/>evaluate policies]
  Authz -->|allowed| Method[Method body]
  Authz -->|denied| F2[TitanError<br/>FORBIDDEN / 403]
```

애플리케이션 시작 시 인증 관리자와 인가 관리자를 `netron.configureAuth`에 전달합니다. [세션 튜토리얼](../../tutorial/03-auth.md#wire-the-module)에서는 공유 세션 프리셋을 PostgreSQL에 연결하고 HTTP 리스너가 시작되기 전에 두 관리자를 연결하는 방법을 다룹니다.

## 전송 계층 전반에 걸친 단일 호출 결정 {#one-invocation-decision-across-transports}

HTTP와 지속형(persistent) Netron 전송 계층은 동일한 인가 결정을 사용합니다. 즉, 등록된 서비스 ACL, 선언된 메서드 요구 사항, 그리고 선택적 `authDefaultDeny` 순서로 평가합니다. 인증 관리자나 인가 관리자가 누락되더라도 명시적으로 보호된 메서드가 비활성화되지는 않습니다. 필요한 신원 및 정책 공급자를 구성해야 하며, 충분한 권한이 없는 요청은 메서드가 실행되기 전에 거부됩니다.

`authDefaultDeny: true`를 설정하면 공개(published) 메서드에는 ACL 또는 명시적인 인가 선언이 필요합니다. 단순한 `@Public()` 선언은 노출을 의미할 뿐 권한 부여가 아닙니다. 의도적인 익명 접근은 명시적으로 선언해야 합니다. 서비스 인스턴스를 사용할 수 없거나 인가 메타데이터가 누락된 경우 검사를 우회하는 대신 서비스 사용 불가 오류를 반환합니다. HTTP 파이프라인은 실패한 검사에 대해 일반적인 진단 경로를 확보할 수 있도록 구성 시 피어 로거를 필요로 합니다.

서비스 선택은 인가보다 먼저 수행됩니다. 배치(batch) HTTP 호출을 포함하여 ACL 및 정책 평가에는 정확한 공개 서비스 식별자가 사용됩니다. 특정 버전을 선택할 때 다른 버전의 권한이 평가되는 일은 절대 없습니다.

## 게이트웨이를 통한 전달 {#forwarding-through-a-gateway}

다른 Netron 엔드포인트에 원격 `Interface`를 공개하면 위임 경계(delegation boundary)가 생성됩니다. 해당 게이트웨이에서 전달되는 서비스 또는 메서드에 대한 `AuthorizationManager` ACL을 등록하세요. Netron은 요청을 전달하기 전에 해당 ACL을 기준으로 실제 수신 호출자를 검사하며, 게이트웨이의 업스트림 자격 증명이 클라이언트에 접근 권한을 부여하지는 않습니다. ACL이 누락된 경우 익명 요청과 HTTP 인증 면제 대상을 포함한 모든 요청이 거부됩니다. ACL 철회는 기존 연결에서 수행되는 후속 호출 및 프로퍼티 작업에도 적용됩니다.

업스트림 서비스는 여전히 자체 가드를 적용합니다. 인터페이스 정의에는 실행 가능한 인가 정책이 아니라 전송 계층 제한 사항만 포함되므로, 게이트웨이는 자체 위임 정책을 선언해야 합니다. 인터페이스를 통한 신뢰할 수 있는 로컬 호출은 인프로세스 계약을 유지합니다. 좁은 범위의 메서드 권한 부여와 명시적인 서비스 버전 지정을 권장합니다.

## 인증 컨텍스트 {#auth-context}

인증된 모든 호출은 다음과 같은 인증 컨텍스트를 포함합니다:

```typescript
{
  userId:       string;
  roles:        string[];
  permissions:  string[];
  scopes?:      string[];                // optional
  token?:       { /* … */ };             // optional, integration extras
  metadata?:    Record<string, any>;     // optional
}
```

이는 `AuthConfig` 정책이 대조하는 대상입니다. (`userId`, `roles`, `permissions`는 필수이며, `scopes`는 선택 사항입니다.)

## `@Auth(config)` — 메서드 설정 {#authconfig--configuring-a-method}

`AuthConfig`(`@omnitron-dev/titan/decorators`에서 제공):

```typescript
interface AuthConfig {
  roles?:        string[];     // ANY role grants access
  permissions?:  string[];     // ALL required
  scopes?:       string[];     // ALL OAuth2 scopes required
  policies?:     string[] | { all: string[] } | { any: string[] } | PolicyExpression;
  allowAnonymous?: boolean;
  inherit?:      boolean;      // inherit class-level policies
  override?:     boolean;      // override class-level policies
}
```

사용법:

```typescript
import { Public, Auth } from '@omnitron-dev/titan/decorators';

@Service('orders@1.0.0')
class OrdersService {
  @Public()
  @Auth({ scopes: ['orders:read'] })
  async list() { /* … */ }

  @Public()
  @Auth({ roles: ['admin'] })
  async deleteAll() { /* … */ }

  @Public()
  @Auth({ allowAnonymous: true })          // explicit anonymous
  async ping() { /* … */ }

  @Public()
  @Auth({ policies: { any: ['policy:admin', 'policy:resource-owner'] } })
  async modifyResource(id: string) { /* … */ }
}
```

동일한 구성을 `@Public`을 통해 인라인으로 지정할 수도 있습니다:

```typescript
@Public({ auth: { scopes: ['orders:read'] } })
async list() { /* … */ }
```

프로젝트당 하나의 스타일을 선택해 사용하세요.

## `BuiltInPolicies` — 재사용 가능한 정책 정의 {#builtinpolicies--reusable-policy-definitions}

`BuiltInPolicies` 네임스페이스는 정책 엔진에 등록할 수 있는 정책 정의를 생성합니다:

```typescript
import { BuiltInPolicies } from '@omnitron-dev/titan/netron/auth';

const policies = [
  BuiltInPolicies.requireRole('admin'),
  BuiltInPolicies.requireAnyRole(['admin', 'support']),
  BuiltInPolicies.requireAllRoles(['user', 'verified']),
  BuiltInPolicies.requirePermission('users:read'),
  // …~18 helpers in the source: requireAnyPermission, requireScope,
  // requireResourceOwner, requireIP, requireRateLimit, …
];

// Register them with the engine:
policyEngine.registerPolicies(policies);   // array form; single: registerPolicy(p)
```

`AuthConfig`에서 이름으로 참조합니다:

```typescript
@Auth({ policies: ['role:admin'] })
async deleteAll() { /* … */ }
```

정책 이름은 헬퍼에 표시된 규칙(`role:admin`, `role:any:admin,support` 등)을 따르며, 등록 시 헬퍼의 로직에 따라 이름이 설정됩니다.

## 커스텀 정책 {#custom-policies}

정책은 `PolicyDefinition` 객체입니다:

```typescript
import type { PolicyDefinition } from '@omnitron-dev/titan/netron/auth';

const IsResourceOwner: PolicyDefinition = {
  name:        'resource:owner',
  description: 'Caller must own the resource referenced by the first argument',
  evaluate: async (context) => {
    const resourceId = context.method?.args?.[0];      // method args live here
    const userId = context.auth?.userId;
    if (!userId || typeof resourceId !== 'string') return { allowed: false, reason: 'Missing identity or resource' };
    const resource = await ordersRepo.findById(resourceId);
    const allowed = resource?.userId === userId;
    return {
      allowed,
      reason: allowed ? 'Owner' : 'Not owner',
    };
  },
};

policyEngine.registerPolicies([IsResourceOwner]);

class Orders {
  @Public()
  @Auth({ policies: ['resource:owner'] })
  async getOrder(orderId: string) { return ordersRepo.findById(orderId); }
}
```

`evaluate`에 전달되는 컨텍스트는 `ExecutionContext`입니다(`{ auth?, service?, method?: { name, args }, resource?, environment?, request? }`). 컨텍스트에는 `context.args`가 **없고**(`context.method?.args`를 사용하세요) DI 훅도 **없으므로**, 정책에 필요한 의존성은 클로저로 캡처해야 합니다. `@Public()` 서비스 메서드 내부에서는 `@omnitron-dev/titan/netron`의 `getCurrentInvocationContext()`를 통해 현재 호출의 검증된 인증 및 요청 메타데이터를 읽을 수 있습니다.

## 감사 로깅, 세션, 출처 검사 및 WebSocket 인증 {#audit-sessions-origin-and-ws-auth}

정책 엔진 외에도 `@omnitron-dev/titan/netron/auth`와 `@omnitron-dev/titan/netron/transport/websocket`은 보완 보안 구성 요소를 내보냅니다:

| 내보내기(Export) | 진입점(Entry point) | 역할 |
| --- | --- | --- |
| `AuditLogger` / `FileAuditAdapter` / `MemoryAuditAdapter` | `@omnitron-dev/titan/netron/auth` | 파일 또는 인메모리 싱크를 사용하는 구조화된 인증/RPC 감사 로깅 |
| `SessionManager` | `@omnitron-dev/titan/netron/auth` | 서버 측 세션 추적 및 철회 검사 |
| `createOriginMiddleware` / `readRequestOrigin` | `@omnitron-dev/titan/netron/auth` | 쿠키 인증 브라우저 요청에 대한 정확한 `Origin` 검증 |
| `createCompositeCookieBearer` / `CompositeTokenTransport` | `@omnitron-dev/titan/netron/auth` | HTTP-only 쿠키 또는 `Authorization: Bearer` 토큰 모두 허용 |
| `WebSocketAuthHandler` / `createWebSocketAuthHandler` | `@omnitron-dev/titan/netron/transport/websocket` | 업그레이드 핸드셰이크 인증 및 호출별 WS 자격 증명 재검증 |

## 클래스 수준과 메서드 수준 {#class-level-vs-method-level}

두 수준 모두 동작하며, 메서드 수준 설정이 해당 메서드의 클래스 수준 설정을 재정의합니다:

```typescript
@Service('orders@1.0.0')
@Auth({ scopes: ['orders:*'] })                     // class-level default
class OrdersService {
  @Public()                                          // inherits class-level
  async list() { /* … */ }

  @Public()
  @Auth({ allowAnonymous: true })                    // override
  async listPublic() { /* … */ }

  @Public()
  @Auth({ roles: ['admin'] })                        // override
  async deleteAll() { /* … */ }
}
```

세밀한 제어가 필요한 경우 `AuthConfig`의 `inherit` / `override` 플래그를 사용하여 결합 시맨틱을 제어하세요.

## 리스닝 전에 HTTP 권한 설치하기 {#install-http-authority-before-listening}

HTTP 전송 계층을 시작하기 전에 네이티브 인증과 쿠키 보안을 구성하세요. `afterStart` 훅에서 전송 계층의 비공개 미들웨어 파이프라인에 접근하지 마세요. 그 시점에는 이미 소켓이 요청을 수락할 수 있습니다.

```typescript
import { CookieTokenTransport, CsrfManager } from '@omnitron-dev/titan/netron/auth';

const csrf = new CsrfManager({
  headerName: 'X-CSRF-Token',
  cookie: { name: 'app_csrf', path: '/', secure: true, sameSite: 'Lax' },
});
netron.configureAuth(authenticationManager, authorizationManager, {
  tokenTransport: new CookieTokenTransport({
    accessCookie: { name: 'app_session', path: '/', httpOnly: true, secure: true, sameSite: 'Lax' },
    csrf,
  }),
  httpSecurity: {
    authenticateEndpoint: 'disabled', // Auth.login owns the application's sign-in flow
    origin: { allowedOrigins: ['https://app.example'], alwaysEnforce: true },
    csrf: { csrf, accessCookieName: 'app_session', exempt: ['Auth.login'] },
  },
});
```

HTTP 서버는 피어 바인딩 중 `listen` 이전에 단일 호출과 배치 호출 모두에 대해 이러한 게이트를 설치합니다. 전송 계층이 시작된 후에 HTTP 보안을 구성하는 것은 거부됩니다. 초기 로그인을 이중 제출(double-submit) CSRF에서 면제하더라도 Origin 게이트에서는 면제되지 않습니다.

`httpSecurity.authenticateEndpoint`는 내장 `/netron/authenticate` 엔드포인트를 제어합니다. 기존 클라이언트를 위해 기본값은 `'enabled'`입니다. 자체 네이티브 로그인 서비스를 갖춘 애플리케이션은 이를 `'disabled'`로 설정해야 합니다. 그러면 내장 라우트가 자격 증명 공급자를 실행하거나 인증 컨텍스트를 반환하지 않고 404를 반환합니다. 활성화된 경우에는 쿠키가 전송되지 않을 때도 구성된 Origin 정책을 적용합니다. RPC CSRF 면제 목록은 이 엔드포인트를 Origin 검증에서 면제하지 않습니다.

Node HTTP 전송 계층은 `maxRequestSize`를 초과하는 선언된 요청 본문이나 스트리밍 요청 본문을 서비스 호출 전에 HTTP 413으로 거부합니다. 거부 처리가 Node 요청 콜백을 벗어나거나 서버를 종료시켜서는 안 됩니다. 클라이언트가 연결을 끊으면, 연결이 이미 닫힌 후에 응답이 준비되는 경우를 포함하여 대기 중인 응답 스트림도 취소됩니다.

자격 증명 검증기는 데이터베이스를 대상으로 불투명(opaque) 세션을 확인할 수 있으며 JWT가 필수는 아닙니다. 역할/세션 철회가 바로 다음 요청에 즉시 반영되어야 하고 명시적인 캐시 무효화 프로토콜이 없다면 인증 토큰 캐시를 비활성화하세요. 민감한 상태 전환 시에는 자격 증명을 변경하는 동일한 트랜잭션 내부에서 세션 소유권을 다시 확인해야 합니다.

`issueTokens`와 `clearTokens`는 네이티브 요청 스코프를 통해 쿠키를 발행합니다. 클라이언트로부터 토큰 발급 메타데이터나 `authContext`를 절대 수락하지 마세요. HTTP 전송 계층은 검증된 자격 증명으로부터 권한을 재구성합니다. `withAuthRLSContext`를 사용하는 서비스는 `getCurrentRLSAuthContext()`를 통해 현재 서버 스코프를 읽을 수 있으며, 익명 호출은 상위 액터(enclosing actor)의 스코프를 상속받는 대신 자체의 빈 스코프를 받아야 합니다.

## 검증 실패와 서비스 실패의 구분 {#verification-failure-versus-service-failure}

거부된 자격 증명과 사용할 수 없는 자격 증명 검증기는 서로 다른 의미를 가집니다. 검증기가 정상적으로 확인한 후 거부한 토큰에 대해서는 일반적인 유효하지 않은 자격 증명 결과를 반환하세요. 데이터베이스, 신원 공급자 또는 이에 준하는 검증 인프라 장애가 발생한 경우에는 `AuthenticationUnavailableError`를 throw하세요. 네이티브 인증 타임아웃도 동일한 서비스 불가 결과를 사용합니다.

```typescript
import { AuthenticationUnavailableError } from '@omnitron-dev/titan/netron/auth';

async function validateToken(token: string) {
  let session;
  try { session = await sessions.resolve(token); }
  catch (cause) {
    throw new AuthenticationUnavailableError(cause instanceof Error ? cause : undefined);
  }
  if (!session) throw new Error('invalid_session');
  return session.authContext;
}
```

사용할 수 없는 검증기는 안정적인 오류 코드 `authentication_unavailable`과 함께 HTTP 503을 반환하며, 익명 핸들러를 실행하거나 쿠키를 삭제하지 않습니다. 이 구분은 단일 요청과 순차/병렬 배치 모두에서 유지됩니다. 이를 통해 장애 발생 시 에디터가 캐시된 브라우저 신원으로 권한을 부여하지 않으면서도 작성 중인 초안을 보존할 수 있습니다. 공개 응답에는 기반 데이터베이스/공급자 오류가 포함되지 않습니다.

## 실패 시맨틱 {#failure-semantics}

Netron 강제(enforcement) 경로는 오류 **코드**를 담은 일반 `TitanError`를 throw합니다(`AuthError`/`PermissionError` 하위 클래스가 아님):

| 실패 유형                        | Throw되는 오류                               | 코드 / 상태                  |
| -------------------------------- | -------------------------------------------- | ---------------------------- |
| 자격 증명 없음                   | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| 유효하지 않은 토큰               | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| 인증되었으나 정책에 의해 거부됨  | `TitanError`                                 | `FORBIDDEN` / 403            |

클래스가 아니라 **코드**로 구분하세요 — 예를 들어 `err.code === ErrorCode.UNAUTHORIZED` 대 `ErrorCode.FORBIDDEN`(또는 401/403 HTTP 상태 코드)으로 판별합니다. `AuthError` / `PermissionError` 클래스가 오류 모듈에 존재하기는 하지만(둘 다 `HttpError`를 확장하며, `HttpError`는 `TitanError`를 확장합니다), 인증 계층에서 이를 인스턴스화하지 않으므로 `instanceof AuthError`는 throw된 인증 오류와 일치하지 않습니다.

## 안티패턴 {#anti-patterns}

- **메서드 본문 내부에서의 인증 검사.** 정책 프레임워크의 목적을 무력화합니다. `@Auth(...)`를 사용하세요. 인라인 검사는 정책을 중복시키고 나머지 코드베이스와 괴리되게 만듭니다.
- **단일 슈퍼 스코프(`'admin'`).** 평면적인 스코프 모델은 규모가 커지면 무너집니다. 최소 권한을 부여할 수 있도록 계층적 스코프(`orders:*`, `orders:read`, `orders:write`)를 사용하세요.
- **인증만을 유일한 검사로 사용.** 인증은 *누가* 호출할 수 있는지를 판단할 뿐, *입력이 유효한지* 또는 *리소스가 올바른 상태인지*는 판단하지 않습니다. `@Validate` 및 도메인 검사와 함께 사용하세요.
