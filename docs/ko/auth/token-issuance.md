---
sidebar_position: 8
id: "ko/auth/token-issuance"
slug: "/ko/docs/auth/token-issuance"
title: "토큰 발급 및 트랜스포트"
description: "서명된 토큰이 Netron 클라이언트에 전달되는 방식과 이후 요청에서 서버가 이를 검증하는 방식을 선택합니다."
locale: "ko"
canonicalId: "auth/token-issuance"
canonicalSha256: "1402fbfac8db168c"
---

# 토큰 발급 및 트랜스포트 {#token-issuance-transports}

로그인 성공 후 토큰이 어디로 전달되는지는 서비스의 결정이 아니라 **트랜스포트(transport)**의 결정입니다. 토큰이 클라이언트가 저장할 수 있도록 응답 본문에 실려 가든, 클라이언트가 결코 볼 수 없는 `HttpOnly` 쿠키에 실려 가든 동일한 `signin` 핸들러가 동작합니다.

서비스 코드는 *무엇을* 발급할지 정하고, 구성된 `ITokenTransport`가 토큰이 클라이언트에 *어떻게* 도달할지를 결정합니다.

```typescript
import { issueTokens, clearTokens, readRequestCookie } from '@omnitron-dev/titan/netron/auth';
```

## 발급 {#issuing}

```typescript
@Public()
async signin(dto: SigninDto) {
  const { user, accessToken, refreshToken } = await this.svc.signin(dto);
  issueTokens({ access: accessToken, refresh: refreshToken });
  return { user, accessToken, refreshToken };
}
```

쿠키 모드에서도 위와 같이 응답 본문에 토큰을 반환하세요. **쿠키 모드는 직렬화 전에 본문에서 토큰을 제거하며**, 베어러(bearer) 모드는 본문을 그대로 둡니다. 두 모드 모두에 대해 핸들러를 한 번만 작성하는 것이 핵심입니다. 본문에서 토큰을 생략한 핸들러는 베어러 모드로 전환할 수 없고, `issueTokens`를 생략한 핸들러는 쿠키 모드로 전환할 수 없습니다.

`issueTokens`는 멱등성을 가지며, 한 요청에서 마지막으로 호출된 결과가 최종 적용됩니다.

## 삭제 {#clearing}

```typescript
@Public()
async signout() {
  await this.svc.revokeSession(...);
  clearTokens();
}
```

쿠키 모드는 등록된 모든 쿠키에 대해 `Max-Age=0`을 전송합니다. 베어러 모드는 아무 작업도 수행하지 않으며(no-op), 클라이언트가 자체 저장소를 비웁니다.

## 쿠키 다시 읽기 {#reading-a-cookie-back}

`readRequestCookie(name)`은 **현재 요청의 `Cookie` 헤더**에서 값을 읽으며, 헤더나 해당 쿠키가 없으면 `null`을 반환합니다. 클라이언트가 본문에 넣지 않은 값을 서비스 코드에서 확인할 수 있는 유일한 공식 지원 방법입니다:

```typescript
const refresh = request.refreshToken ?? readRequestCookie('omni_refresh');
```

이러한 폴백(fallback) 순서는 의도된 설계입니다. 본문에 명시된 값이 우선 적용되므로 동일한 핸들러가 베어러 클라이언트를 처리할 수 있고, 본문에 아무 값도 담지 않는 쿠키 모드 클라이언트의 경우에는 쿠키가 대신 응답하게 됩니다.

## 컨텍스트를 찾는 방법 {#how-the-context-is-found}

두 헬퍼 모두 `AsyncLocalStorage`를 사용해 현재 요청의 메타데이터에 접근하므로 `@Public` 메서드가 프레임워크 컨텍스트 인자를 받을 필요가 **없습니다**. HTTP 트랜스포트가 모든 핸들러 호출을 감싸며 해당 프레임을 열어 줍니다.

헬퍼를 직접 호출하는 단위 테스트나 자체 컨텍스트를 보유한 미들웨어처럼 이러한 프레임 외부에서 호출할 때는 컨텍스트를 명시적으로 전달하세요:

```typescript
issueTokens(ctx, { access, refresh });   // ctx: Pick<NetronMiddlewareContext, 'metadata'>
clearTokens(ctx);
```

주변 프레임도 없고 명시적 컨텍스트도 없이 둘 중 하나를 호출하면 두 가지 해결 방법을 안내하며 **예외를 발생시킵니다**. 아무런 동작 없이 조용히 넘어가지 않는데, 로그아웃의 경우 사용자가 종료되었다고 믿는 세션이 실제로는 열려 있는 문제를 방지하기 위함입니다.

## 트랜스포트 {#the-transports}

`Netron.tokenTransport`의 기본값은 `BearerTokenTransport`입니다.

| 트랜스포트  | `usesCookies` | `extract` 읽기 대상     | `issue` 쓰기 대상                         |
| ----------- | ------------- | ----------------------- | ----------------------------------------- |
| `bearer`    | `false`       | `Authorization` 헤더    | 없음 — 본문이 토큰을 전달함               |
| `cookie`    | `true`        | `Cookie` 헤더           | `Set-Cookie`, 그리고 본문에서 토큰 제거   |
| `composite` | 둘 중 하나라도 `true`인 경우 | 둘 다, 순서대로 | 위임                                      |

`usesCookies`는 단순한 장식이 아닙니다. **두 가지 미들웨어가 이 값에 따라 동작 여부를 결정**합니다. 바로 CSRF 이중 제출(double-submit) 검사와 오리진(origin) 검사입니다. 이 값이 `false`이면 베어러 클라이언트는 아무것도 자동으로 첨부하지 않으므로 악의적인 페이지에 의해 의도치 않게 동작하도록 만들 수 없다는 판단하에 두 검사 모두 건너뜁니다. 따라서 쿠키를 전달하면서도 이를 선언하지 않은 트랜스포트는 두 보호 기능을 조용히 비활성화하게 됩니다.

`composite`는 마이그레이션을 위해 존재합니다. 클라이언트가 전환하는 동안 두 방식을 모두 수락한 뒤 이후 하나를 제거할 수 있습니다. 포함된 트랜스포트 중 하나라도 `usesCookies`가 `true`이면 `true`를 반환하므로, 전환 기간 중 일부만 보호되는 것이 아니라 전체 기간 동안 CSRF 검사가 활성 상태로 유지됩니다.

## CSRF 보호는 두 가지 구성 요소로 이루어지며, 둘 다 선택 사항입니다 {#csrf-is-two-pieces-and-both-are-optional}

쿠키 모드는 그 자체만으로 CSRF 보호를 활성화하지 않습니다. 두 가지를 설정해야 하며, 각각의 기본값은 미설정(absent)입니다:

1. `CookieTokenTransport`의 `csrf` 관리자: 모든 로그인 및 갱신 시마다 (인증 쿠키와 달리 클라이언트 JS에서 읽을 수 있는) CSRF 쿠키를 발급하고, 로그아웃 시 이를 삭제합니다.
2. 서버에 설치된 `createCsrfMiddleware(...)`: 보호된 RPC에 대해 이중 제출 검증을 강제합니다.

| 트랜스포트 `csrf` | 미들웨어 | 결과 |
| --- | --- | --- |
| 설정됨 | 설치됨 | 보호됨 |
| 설정됨 | 없음 | 아무도 확인하지 않는 CSRF 쿠키만 발급됨 |
| 없음 | 설치됨 | **쿠키로 인증되는 모든 요청이 거부됨** — 제출할 쿠키가 발급되지 않으므로 검증이 항상 실패함 |
| 없음 | 없음 | **CSRF 보호 없음**, 그리고 이를 알리는 경고도 없음 |

세 번째 행은 즉각적이고 명확하게 실패하므로 오히려 바람직한 경우입니다. 주의해야 할 것은 네 번째 행입니다. 두 구성 요소가 모두 없는 쿠키 모드 배포는 누군가 악의적인 페이지를 연결하기 전까지는 완벽하게 동작하는 것처럼 보입니다.

미들웨어 자체의 모든 판단은 fail-closed(안전 측 차단) 방식으로 동작합니다. `Request` 객체가 누락된 요청은 우회되는 대신 빈 헤더 집합을 받게 되며, 검증에 실패하면 `FORBIDDEN`을 던지고 토큰 바이트는 제외한 채 오리진 정보와 함께 `auth.csrf_violation`을 기록합니다. 이 미들웨어는 CSRF가 적용될 수 없는 경우에만 건너뜁니다. 즉, 베어러 트랜스포트, 예외 목록(로그인, 갱신, 로그아웃 등 아직 쿠키가 없는 호출), 그리고 액세스 쿠키가 전혀 없이 도착한 요청(베어러 또는 익명 요청)만 해당합니다.

## 각 모드가 클라이언트에서 전제하는 사항 {#what-each-mode-assumes-of-the-client}

쿠키 모드는 브라우저가 JavaScript로 읽을 수 없는 자격 증명을 보관함을 의미합니다. 탈취할 수 있는 `localStorage` 내 토큰이 없으며, 앱이 수동으로 토큰을 첨부할 필요도 없습니다. 대신 브라우저가 자체적으로 자격 증명을 첨부하기 때문에 요청에 대한 CSRF 보호가 필요합니다.

베어러 모드는 그 반대의 트레이드오프를 가집니다. 클라이언트가 토큰 저장과 헤더 전송을 책임지며, 자동으로 첨부되는 것이 없으므로 CSRF 검사가 필요하지 않습니다.
