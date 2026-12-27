---
sidebar_position: 8
id: "ko/titan/recipes/oauth-callback"
slug: "/ko/docs/titan/recipes/oauth-callback"
title: "OAuth 콜백"
description: "Titan 인증 기본 요소를 중심으로 한 애플리케이션 소유의 OAuth 상태 및 세션 경계."
locale: "ko"
canonicalId: "titan/recipes/oauth-callback"
canonicalSha256: "c2f59dd45203e8f3"
---

# OAuth 콜백 {#oauth-callback}

Titan은 JWT 검증, 서명된 리소스 토큰, 속도 제한 및 스토리지 구성 요소를 제공합니다. 완전한 OAuth 클라이언트나 일회용 OAuth 상태 저장소는 구현하지 않습니다. 이 페이지에서는 이러한 기본 요소 주변에 필요한 애플리케이션 경계를 설명합니다. 모듈을 가져오는 것만으로는 정상 동작하거나 재전송 공격으로부터 안전한 로그인 흐름이 구축되지 않습니다.

## 구조 {#shape}

- 무작위 상태(state)와 PKCE 검증자(verifier)를 생성하고, 인가 요청에는 챌린지(challenge)만 전송합니다.
- 상태를 요청을 시작한 브라우저/세션에 바인딩하고 만료 확인과 함께 원자적으로 소비합니다.
- 구성된 제공자에서 코드를 교환하고, 해당 제공자의 키 및 클레임에 대해 ID 토큰을 검증합니다.
- 애플리케이션의 세션 권한 기관과 선택한 쿠키 정책을 통해 로컬 세션을 생성합니다.

`titan-cache`에는 원자적 비교 후 소비(compare-and-consume) API가 없습니다. 분리된 `get`과 `delete` 호출은 경합 상태(race condition)를 일으킬 수 있으며 요청을 브라우저에 바인딩하지도 않습니다. 서명된 리소스 토큰에는 만료 시간과 고유 ID가 있지만 내장된 일회용 소비 저장소는 없습니다.

## 아키텍처 {#architecture}

```mermaid
sequenceDiagram
  participant Browser
  participant App
  participant State as Application state store
  participant IDP as Identity provider
  Browser->>App: start login
  App->>State: save state + browser binding + verifier + expiry
  App-->>Browser: provider redirect with state and challenge
  Browser->>IDP: authenticate
  IDP-->>Browser: authorization callback
  Browser->>App: code, state and browser session
  App->>State: atomically validate binding/expiry and consume
  State-->>App: verifier or rejected state
  App->>IDP: exchange code with verifier
  IDP-->>App: provider tokens
  App->>App: verify identity and create local session
  App-->>Browser: session cookie and redirect
```

## 설정 {#setup}

제공자의 실제 알고리즘, JWKS URL, 발급자(issuer) 및 대상(audience)에 맞게 JWT 검증기를 구성합니다. 대칭형 로컬 세션 비밀 키는 외부 제공자의 검증 키가 아닙니다. 서로 관련 없는 발급자나 대상에 단일 검증기 구성을 재사용하지 마십시오.

애플리케이션은 또한 원자적 소비 기능을 갖춘 신뢰할 수 있는 상태 저장소, HTTP 라우트/쿠키, 제공자 구성, 토큰 교환 및 로컬 세션 생성 기능을 제공해야 합니다. 콜백이 다른 복제본에 도달할 수 있는 경우 공유 스토리지에 상태를 영구 저장합니다. LRU 캐시는 상태를 제거(evict)할 수 있으며 복제본 간 소비 보장이 없습니다.

실제 HTTP/RPC 핸들러에 속도 제한을 적용합니다. `TitanRateLimitModule`을 등록하는 것만으로는 계측되지 않은 엔드포인트를 보호하지 못합니다.

## 구현 {#implementation}

PKCE 생성은 Node의 crypto 기본 요소를 사용하는 애플리케이션 코드입니다:

```typescript
import { createHash, randomBytes } from 'node:crypto';

export function createAuthorizationAttempt() {
  const state = randomBytes(32).toString('base64url');
  const verifier = randomBytes(32).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  return { state, verifier, challenge };
}
```

다음은 Titan에서 내보내는 항목이 아니라 **애플리케이션이 소유하는 계약(contract)**입니다:

```typescript
interface OAuthStateStore {
  save(attempt: {
    state: string;
    browserBinding: string;
    verifier: string;
    expiresAt: number;
  }): Promise<void>;
  // One storage operation: verify browser binding and expiry, then consume.
  // Exactly one competing caller may receive a verifier.
  consume(state: string, browserBinding: string): Promise<string | null>;
}
```

선택한 데이터베이스 또는 Redis 스크립트에서 해당 원자적 연산을 구현하고 테스트합니다. 콜백은 토큰 교환 전에 누락된 결과를 거부합니다. `get` 호출 후 `delete` 호출을 수행하거나 `createSignedToken`을 사용하는 방식 모두 이 계약을 구현하지 않습니다.

교환 후에는 로컬 세션을 발급하기 전에 제공자 ID 토큰과 애플리케이션별 클레임을 검증합니다. `JWTService.createSignedToken`은 리소스 페이로드(`resourceId`, `resourcePath`, `operation`, 선택적 `transform`)에 서명하는 API이며 일반적인 로그인/세션 발급 API가 아닙니다. 애플리케이션이 부트스트랩 링크를 선택하는 경우 일회용 권한 부여(one-time grant)를 추가로 저장하고 원자적으로 소비해야 합니다. 짧은 만료 시간만으로는 재사용을 방지할 수 없습니다.

## 모듈 간 연결 참고 사항 {#cross-module-wiring-notes}

| 관심사 | 경계 |
| --- | --- |
| 상태 및 PKCE | 애플리케이션 생성, 브라우저 바인딩, 공유 만료 시간 및 원자적 소비 |
| 제공자 JWT | 제공자별 키/발급자/대상을 사용한 `JWTService.verify`; 전체 OAuth 클라이언트 동작은 애플리케이션 코드로 남음 |
| 상태 캐싱 | 캐시 TTL과 `get`/`delete`만으로는 일회용 보장이 되지 않음 |
| 서명된 리소스 토큰 | 세션 생성이나 재전송 방지가 아닌 서명 및 만료 처리 |
| 속도 제한 | 실제 시작 및 콜백 핸들러에 적용 |
| 세션 | 애플리케이션 권한 기관이 신원을 검증하고 세션을 생성/해지함 |
| 리프레시 토큰 | 애플리케이션의 보호된 서버 측 저장소에 보관 |

## 프로덕션 체크리스트 {#production-checklist}

- 동시 콜백을 테스트합니다: 동일한 브라우저 바인딩 상태를 단 하나의 요청만 소비할 수 있어야 합니다.
- 만료된 상태와 요청을 시작한 브라우저/세션이 다른 콜백을 거부합니다.
- 로컬 세션을 생성하기 전에 선택한 제공자의 ID 토큰을 검증합니다.
- 리다이렉트 URI와 제공자 엔드포인트를 신뢰할 수 있는 애플리케이션 구성에 보관합니다.
- 복제본 간 및 재시작 시 콜백 라우팅과 상태 저장소를 검증합니다.
- 부트스트랩 권한 부여를 사용하는 경우 서명 검증과 별도로 원자적 소비 및 재전송 거부를 테스트합니다.

## 참고 자료 {#see-also}

- [`titan-auth`](../modules/auth.mdx) — JWT + 서명된 URL
- [`titan-cache`](../modules/cache.mdx) — 상태 저장소
- [`titan-ratelimit`](../modules/ratelimit.mdx) — 두 엔드포인트 모두 보호
- [API 서비스 스택](./api-service.md) — 사용자 인증 후 실행되는 구성
