---
sidebar_position: 8
id: "ko/auth/token-issuance"
slug: "/ko/docs/auth/token-issuance"
title: "토큰 발급 및 트랜스포트"
description: "서명된 토큰이 Netron 클라이언트에 전달되는 방식과 이후 요청에서 서버가 이를 검증하는 방법을 선택합니다."
locale: "ko"
canonicalId: "auth/token-issuance"
canonicalSha256: "e2772e10970507c0"
---

# 토큰 발급 및 트랜스포트 {#token-issuance-transports}

로그인이 성공한 뒤 토큰이 어디로 전달되는지는 서비스의 결정이 아니라 **트랜스포트(transport)**의 결정입니다. 토큰이 클라이언트가 저장하도록 응답 본문으로 전달되든, 클라이언트가 볼 수 없는 `HttpOnly` 쿠키로 전달되든 동일한 `signin` 핸들러가 동작합니다.

서비스 코드는 *무엇을* 발급할지 지정하고, 설정된 `ITokenTransport`가 클라이언트에 *어떻게* 도달할지를 결정합니다.

```typescript
import {
  issueTokens,
  clearTokens,
  issueCookie,
  clearCookie,
  readRequestCookie,
  readRequestOrigin,
  createCsrfMiddleware,
  createOriginMiddleware,
} from '@omnitron-dev/titan/netron/auth';
```

`@omnitron-dev/titan-auth`를 사용하는 애플리케이션 구성을 위해, 이 패키지는 `createOmniCookieTransport`와 `createOmniCompositeCookieBearer`도 내보냅니다. 각각은 `{ transport, csrf, accessCookieName }`을 반환하며(프로덕션 환경에서 `secure: false`로 설정된 경우 즉시 실패하고, 호스트 전용 HTTPS 프로덕션 모드에서는 `__Host-` 접두사 — `__Host-omni_access` / `__Host-omni_refresh` — 를 자동으로 적용함), 토큰 외의 보조 쿠키에는 `issueCookie`와 `clearCookie`를 사용하고, 핸들러 내부에서 들어오는 요청의 origin을 검사하려면 `readRequestOrigin`을 사용합니다.

## 발급 {#issuing}

```typescript
@Public()
async signin(dto: SigninDto) {
  const { user, accessToken, refreshToken } = await this.svc.signin(dto);
  issueTokens({ access: accessToken, refresh: refreshToken });
  return { user, accessToken, refreshToken };
}
```

쿠키 모드에서도 위와 같이 본문에 토큰을 반환합니다. **쿠키 모드는 직렬화 전에 본문에서 토큰을 제거하며**, 베어러(bearer) 모드는 본문을 그대로 유지합니다. 두 모드를 모두 지원하도록 핸들러를 한 번만 작성하는 것이 핵심입니다. 본문 반환을 생략한 핸들러는 베어러 모드로 전환할 수 없고, `issueTokens`를 생략한 핸들러는 쿠키 모드로 전환할 수 없습니다.

`issueTokens`는 멱등성을 가지며, 하나의 요청에서 마지막 호출이 적용됩니다.

## 삭제 {#clearing}

```typescript
@Public()
async signout() {
  await this.svc.revokeSession(...);
  clearTokens();
}
```

쿠키 모드는 등록된 모든 쿠키에 대해 `Max-Age=0`을 설정합니다. 베어러 모드는 아무 작업도 수행하지 않으며, 클라이언트가 자체 저장소를 비웁니다.

## 쿠키 다시 읽기 {#reading-a-cookie-back}

`readRequestCookie(name)`은 **현재 요청의 `Cookie` 헤더**에서 값을 읽으며, 헤더나 해당 쿠키가 없으면 `null`을 반환합니다. 이는 클라이언트가 본문에 넣지 않은 값을 서비스 코드에서 확인할 수 있는 유일한 공식 지원 방식입니다:

```typescript
// Note: when using `createOmniCookieTransport()` in HTTPS host-only production
// mode, cookies are prefixed `__Host-omni_refresh` / `__Host-omni_access`.
const refresh =
  request.refreshToken ??
  readRequestCookie('__Host-omni_refresh') ??
  readRequestCookie('omni_refresh');
```

이러한 폴백 순서는 의도된 설계입니다. 명시적인 본문 값이 우선 적용되므로 동일한 핸들러가 베어러 클라이언트를 처리할 수 있으며, 본문에 아무 값도 담지 않는 쿠키 모드 클라이언트의 경우에는 쿠키가 응답을 제공합니다.

## 컨텍스트 조회 방식 {#how-the-context-is-found}

두 헬퍼 모두 `AsyncLocalStorage`를 사용하여 현재 요청의 메타데이터에 접근하므로, `@Public` 메서드가 프레임워크 컨텍스트 인자를 받을 필요가 **없습니다**. HTTP 트랜스포트가 모든 핸들러 호출 전후로 해당 프레임을 열어 줍니다.

헬퍼를 직접 호출하는 단위 테스트나 자체 컨텍스트를 보유한 미들웨어처럼 이러한 프레임 외부에서는 컨텍스트를 명시적으로 전달합니다:

```typescript
issueTokens(ctx, { access, refresh });   // ctx: Pick<NetronMiddlewareContext, 'metadata'>
clearTokens(ctx);
```

주변 프레임도 없고 명시적 컨텍스트도 없이 두 헬퍼 중 하나를 호출하면 두 가지 해결 방법을 안내하며 **예외를 던집니다**. 조용히 아무 일도 하지 않고 넘어가지 않는데, 로그아웃의 경우 사용자가 세션이 종료되었다고 믿게 되는 위험을 막기 위함입니다.

## 트랜스포트 종류 {#the-transports}

`Netron.tokenTransport`의 기본값은 `BearerTokenTransport`입니다.

| 트랜스포트 | `usesCookies` | `extract` 읽기 대상 | `issue` 쓰기 대상 |
| ----------- | ------------- | ----------------------- | ------------------------------------ |
| `bearer` | `false` | `Authorization` 헤더 | 없음 — 본문에 토큰이 포함됨 |
| `cookie` | `true` | `Cookie` 헤더 | `Set-Cookie`를 작성하고 본문에서 토큰 제거 |
| `composite` | `true` (구성원 중 하나라도 쿠키를 사용하는 경우) | 요청별로 쿠키 또는 베어러 | `isBrowserRequest(req)`를 통해 요청당 **하나의** 채널을 선택합니다: 브라우저 요청(`Origin` 또는 `Sec-Fetch-Site`가 존재하거나 `req === undefined`인 경우)에는 쿠키 `Set-Cookie`만 전송하고 본문에서 토큰을 제거하며, 비브라우저 클라이언트(CLI, 모바일, 서버 간 통신)에는 쿠키 없이 베어러 본문만 전송합니다 |

`usesCookies`는 단순한 장식이 아닙니다. **두 개의 미들웨어가 이 값을 기준으로 동작 여부를 결정합니다** — 바로 `createCsrfMiddleware`(CSRF 이중 제출 검증)와 `createOriginMiddleware`(origin 허용 목록 검증)입니다. 베어러 클라이언트는 아무것도 자동으로 첨부하지 않으므로 악의적인 페이지에 의해 동작하도록 유도될 수 없다는 근거에 따라, 이 값이 false이면 두 미들웨어 모두 검증을 건너뜁니다. 따라서 쿠키를 전달하면서도 이를 선언하지 않는 트랜스포트는 두 보호 기능을 조용히 비활성화하게 됩니다.

`CompositeTokenTransport`는 **동일한 엔드포인트에서 브라우저에는 쿠키로, 비브라우저 클라이언트(CLI, 모바일, 서비스)에는 베어러로 응답을 제공**하기 위한 것이며, 기존 브라우저 베어러 페이지를 마이그레이션하기 위한 용도가 아닙니다(브라우저 요청은 항상 쿠키 분기를 타며 응답 본문에서 토큰이 제거됩니다). 구성원 중 하나라도 쿠키를 사용하면 `usesCookies: true`를 보고하므로 CSRF 및 origin 보호 기능이 활성 상태로 유지됩니다.

## CSRF는 두 부분으로 구성되며 둘 다 선택 사항입니다 {#csrf-is-two-pieces-and-both-are-optional}

쿠키 모드는 그 자체로 CSRF 보호를 켜지 않습니다. 두 가지를 설정해야 하며, 각각 기본값은 미설정 상태입니다:

1. `CookieTokenTransport`의 `csrf` 관리자 — 이를 설정하면 `issue()`가 모든 로그인 및 토큰 갱신 시 (인증 쿠키와 달리 클라이언트 JS에서 읽을 수 있는) CSRF 쿠키를 발급하고, 로그아웃 시 이를 삭제합니다.
2. 서버에 설치된 `createCsrfMiddleware(...)` — 보호되는 RPC에 대해 이중 제출(double-submit) 검증을 강제합니다.

| 트랜스포트 `csrf` | 미들웨어 | 결과 |
| --- | --- | --- |
| 설정됨 | 설치됨 | 보호됨 |
| 설정됨 | 없음 | 아무도 검증하지 않는 CSRF 쿠키만 발급됨 |
| 없음 | 설치됨 | **쿠키 인증을 사용하는 모든 요청이 거부됨** — 제출할 쿠키가 발급되지 않으므로 검증이 항상 실패함 |
| 없음 | 없음 | **CSRF 보호 없음**, 그리고 이에 대한 어떠한 경고도 없음 |

세 번째 행은 즉시 명확하게 실패하므로 오히려 안전한 경우입니다. 주의해야 할 것은 네 번째 행입니다. 두 설정 중 어느 것도 없는 쿠키 모드 배포는 누군가 악의적인 페이지를 연결하기 전까지는 완벽하게 동작하는 것처럼 보입니다.

미들웨어 자체의 판단은 기본적으로 차단(fail-closed)이지만, 다음 두 가지 설정 세부 사항은 명시적으로 연결해야 합니다:

1. **프로덕션에서 `accessCookieName` 일치시키기(CSRF 및 Origin 미들웨어 모두 해당):**
   `createCsrfMiddleware`와 `createOriginMiddleware`는 모두 `accessCookieName`의 기본값을 `'omni_access'`로 사용하는 반면, `createOmniCookieTransport()`와 `createOmniCompositeCookieBearer()`는 HTTPS 호스트 전용 프로덕션 모드에서 쿠키 이름에 `'__Host-omni_access'` 접두사를 붙입니다. `accessCookieName`이 트랜스포트가 실제로 설정하는 쿠키와 일치하지 않으면, 두 미들웨어 모두 모든 요청을 쿠키가 없는 요청으로 취급하여 **CSRF 및 Origin 강제 검증을 조용히 우회하게 됩니다**. 항상 팩토리에서 `{ transport, csrf, accessCookieName }`을 구조 분해하여 동일한 `accessCookieName`을 두 미들웨어 모두에 전달하세요:

   ```typescript
   import { createOmniCookieTransport } from '@omnitron-dev/titan-auth';
   import { createCsrfMiddleware, createOriginMiddleware } from '@omnitron-dev/titan/netron/auth';

   const { transport, csrf, accessCookieName } = createOmniCookieTransport({
     secure: true,
   });

   const csrfMiddleware = createCsrfMiddleware({
     csrf: csrf!,
     accessCookieName,
     exempt: ['auth@1.0.0.signin', 'auth@1.0.0.refresh'],
   });
   const originMiddleware = createOriginMiddleware({
     allowedOrigins: ['https://app.example.com'],
     accessCookieName,
     exempt: ['auth@1.0.0.signin'],
   });
   ```

   `createOriginMiddleware`는 `OriginMiddlewareOptions`(`allowedOrigins: true | string[]`, `exempt?: string[]`, `accessCookieName?: string`(기본값 `'omni_access'`), `alwaysEnforce?: boolean`)를 받으며, 쿠키 인증 브라우저 요청에 `Origin`이 누락된 경우 요청을 차단(fail-closed)합니다.
2. **`exempt`를 명시적으로 선언하기:** `exempt`의 기본값은 `[]`입니다(기본적으로 면제되는 메서드는 없습니다). CSRF 쿠키가 존재하기 전에 요청을 수락해야 하는 비인증 쿠키 발급 메서드(예: 로그인, 갱신, 로그아웃)가 있다면 명시적으로 나열하세요.

`Request` 객체가 누락된 요청은 우회되지 않고 빈 헤더 세트를 전달받으며, 검증 실패 시 `FORBIDDEN`을 던지고 토큰 바이트 없이 origin과 함께 `auth.csrf_violation`을 기록합니다. 이 검증은 베어러 트랜스포트, 명시적으로 `exempt`에 지정된 메서드, 그리고 일치하는 액세스 쿠키 없이 도착한 요청(베어러 또는 익명 호출자)만 건너뜁니다.

## 각 모드가 클라이언트에 대해 가정하는 사항 {#what-each-mode-assumes-of-the-client}

쿠키 모드는 브라우저가 JavaScript로 읽을 수 없는 자격 증명을 보관함을 의미합니다. 즉, `localStorage`에 탈취당할 토큰이 없으며, 앱이 수동으로 토큰을 첨부할 필요도 없습니다. 대신 브라우저가 자체적으로 자격 증명을 첨부하므로 요청에 CSRF 보호가 필요합니다.

베어러 모드는 그 반대의 트레이드오프를 가집니다. 클라이언트가 토큰 저장과 헤더 전송을 직접 책임져야 하며, 자동으로 첨부되는 항목이 없으므로 CSRF 검증이 필요하지 않습니다.
