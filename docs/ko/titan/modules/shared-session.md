---
id: "ko/titan/modules/shared-session"
slug: "/ko/docs/titan/modules/shared-session"
title: "공유 세션 인증"
description: "백엔드 전반의 실시간 세션 권한, 폐기 및 일관된 권한 부여."
locale: "ko"
canonicalId: "titan/modules/shared-session"
canonicalSha256: "6b51b71515d38799"
---

# 공유 세션 인증 {#shared-session-authentication}

`createSharedSessionAuthManager`는 `IJWTService`를 통해 JWT를 검증하고 사용자 자격 증명을 실시간 세션에 바인딩합니다. 로그인, 영속성, 역할 어휘 및 세션 생성은 애플리케이션이 담당합니다. Titan은 클레임 검증과 전송 계층 강제를 담당합니다. [Access](../../auth/access-policy.md)는 순수 정책 규칙을 제공합니다.

## 정본 권한 {#canonical-authority}

세션, 계정 또는 역할 권한에 커밋된 변경 사항을 다음 요청에 즉시 반영해야 할 때 이 모드를 사용합니다. 하나의 일관된 스냅샷에서 세션과 부여된 권한(grant)을 반환하세요. 캐시된 JWT 권한 배열로부터 권한을 재구성하지 마세요.

```ts
import { createSharedSessionAuthManager, type SessionAuthorityLookup }
  from '@omnitron-dev/titan-auth/preset/shared-session';

// Application adapter: one database snapshot, including account status,
// current role grants and any session-specific conditions.
declare const lookup: SessionAuthorityLookup;

const auth = createSharedSessionAuthManager({
  logger,
  jwtService,
  expectedIssuer: 'my-platform',
  sessionAuthority: lookup,
  roleExpander: applicationRoles.expandRoleSet,
});
app.netron.configureAuth(auth);
```

`sessionAuthority(sessionId, userId)`는 존재하지 않거나 폐기된 주체(principal)에 대해 `undefined`를 반환하고, 그렇지 않으면 `userId`, `expiresAt`, `isRevoked`, `roles` 및 `permissions`를 포함한 레코드를 반환합니다. 선택적으로 `activeRefreshTokenId`를 포함할 수 있습니다. 계정 정지, MFA 증빙 및 역할 조건은 애플리케이션이 소유한 이 조회 로직에서 처리해야 합니다. 프리셋은 응답을 검증하며, 주체(subject)와 소유자(owner)가 일치하지 않으면 거부합니다. 현재 역할과 권한이 해당 JWT 클레임을 대체합니다.

데이터베이스 또는 RPC 장애는 503을 반환하며, 결코 인증된 요청으로 처리되거나 사용자가 로그아웃했다는 잘못된 판단으로 이어지지 않습니다. 누락되었거나 만료되었거나 폐기된 세션은 401로 거부됩니다. 토큰과 서명 자료는 로그에 남기지 마세요.

## 협력 백엔드 {#cooperating-backends}

`@omnitron-dev/titan-auth/preset/session-authority`의 `SessionAuthorityService`는 이 조회를 Netron에 맞게 어댑팅합니다:

```ts
await app.netron.peer.exposeService(new SessionAuthorityService(lookup));
```

`SessionAuthority.resolve({ sessionId, userId })`는 `service_role`과 `sessions.resolve`를 **모두** 필요로 합니다. 이 메서드는 베어러(bearer) 자격 증명 없이 최소한의 권한 스냅샷만 반환합니다. 컨슈머는 인증된 Netron 클라이언트를 통해 이 서비스를 호출하는 `sessionAuthority` 콜백을 제공합니다. 제한된 데드라인(deadline)을 설정하고 애플리케이션 종료 시 해당 클라이언트를 함께 정리(dispose)하세요. 소유자 서비스를 사용할 수 없을 때 오래된(stale) 권한으로 폴백하지 마세요.

컨슈머보다 소유자 엔드포인트를 먼저 배포하세요. 고가용성을 위해 다중화된 소유자 인스턴스와 적절한 데이터베이스 장애 조치(failover) 정책을 구성하세요. 이 조회는 읽기 전용이며, 재시도 횟수는 제한되어야 합니다. 이 계약을 통해 모든 백엔드에 계정 스키마나 권한 엔진의 사본을 중복 배치할 필요가 없어집니다.

## 레지스트리 호환 모드 {#registry-compatibility-mode}

대안으로 `get(key)`를 가진 `sessionRedis`와, 레지스트리 미스 또는 장애 시 사용할 선택적 `sessionLookup(sessionId)`를 제공할 수 있습니다. 이 조회는 `userId`, `expiresAt`, `isRevoked` 및 선택적으로 `activeRefreshTokenId`를 반환합니다. 정상적인 레지스트리 적중(hit) 시에는 폴백을 조회하지 않습니다.

이 프리셋은 **Redis에 절대 쓰지 않습니다**. 조회 후 무조건적인 캐시 쓰기를 수행하면 동시에 폐기된 세션이 되살아날 수 있습니다. 항목 복구는 반드시 폐기 작업과 직렬화된(serialized) 어댑터를 통해서만 수행하세요. 레지스트리 모드의 최신성은 해당 업데이트 프로토콜의 수준에 달려 있으므로, 커밋된 상태를 즉시 강제하려면 정본(canonical) 모드를 사용하세요.

## 자격 증명과 만료 {#credentials-and-expiry}

사용자 토큰에는 길이가 제한된 문자열 `sub` 및 `sid` 클레임과 유한하며 만료되지 않은 정수 `exp`가 필요합니다. `service_role`을 주장하는 사용자 세션은 거부됩니다. 서비스 토큰은 `sid`를 생략하며 별도로 제어되는 서비스 자격 증명 흐름을 통해 발급되어야 합니다. 역할 상속을 통해 사용자를 해당 등급으로 승격시킬 수 없습니다.

Netron은 호출, 프로퍼티 접근 및 코어 태스크 실행 전에 토큰 기반 지속적 피어(persistent peer)를 재검증합니다. 검증된 컨텍스트는 프로퍼티 게터(getter)와 세터(setter)를 포함한 해당 호출에 바인딩됩니다. 토큰 만료 시간은 인증 캐시 항목의 유효 범위를 제한합니다. 이미 승인된 호출은 자신의 스냅샷을 유지하므로, 민감한 쓰기 작업은 트랜잭션의 잠금(lock) 하에서 소유권과 현재 권한도 함께 강제해야 합니다.

| 옵션 | 의미 |
| --- | --- |
| `expectedIssuer` | 기본값은 `omnitron`이며, `null`을 지정하면 발급자 검사를 명시적으로 비활성화합니다 |
| `sessionAuthority` | 매 검증마다 실시간 세션과 부여된 권한을 조회하며 레지스트리 모드를 우회합니다 |
| `sessionKeyPrefix` | 레지스트리 네임스페이스이며 기본값은 `omni:session:`입니다 |
| `cacheTtl` | 지원 중단됨(deprecated); 이 프리셋은 인증 결과를 캐시하지 않습니다 |
| `cnfHmacSecret` | 액세스 토큰의 확인(confirmation) 값을 활성 리프레시 토큰 ID와 대조합니다 |
| `roleExpander` | 선택적 애플리케이션 역할 계층 구조입니다 |

서명 검증 결과는 `IJWTService`에 의해 캐시될 수 있지만, 실시간 권한 확인은 별도의 결정입니다. 시크릿이 설정된 정본 모드에서 `cnf.fp`가 존재하는 경우, 활성 리프레시 토큰 ID가 누락되었거나 변경되었다면 해당 자격 증명은 거부됩니다. 리프레시 토큰 ID가 없는 레거시 레지스트리 값은 이러한 보장을 제공할 수 없습니다. 발급자와 검증자는 바인딩 시크릿과 로테이션 프로토콜에 대해 일치해야 합니다.

## 세션 조건 {#session-conditions}

`@omnitron-dev/access/session-policy`의 `evaluateSessionPolicy`는 `requireMfa`, 분 단위의 절대 `maxSessionDuration`, 그리고 IANA 시간대를 사용하는 `timeWindows`에 대한 순수 평가기를 제공합니다. 원래의 세션 생성 시각과 완료된 MFA의 영속화된 증빙을 전달하세요. MFA 등록만으로는 충분하지 않습니다. 보호되는 모든 요청과 갱신 시마다 평가해야 하며, 토큰을 갱신하더라도 세션 수명(age)이 초기화되어서는 안 됩니다. 알 수 없거나 잘못된 형식의 조건은 안전하게 차단(fail closed)됩니다.

전체 수명 주기에 대해서는 [JWT 구성](./auth.mdx), [RPC 인증](../netron/authentication.md) 및 [토큰 발급](../../auth/token-issuance.md)을 참조하세요.
