---
sidebar_position: 7
id: "ko/frontend/netron/auth"
slug: "/ko/docs/frontend/netron/auth"
title: "인증 클라이언트"
description: "AuthenticationClient — 토큰 저장소, 자동 갱신, 탭 간 동기화, 비활성 타임아웃."
locale: "ko"
canonicalId: "frontend/netron/auth"
canonicalSha256: "39df1be61120f185"
---

# 인증 클라이언트 {#auth-client}

:::info
프레임워크 전반의 인가 모델(권한 문자열, ABAC, RLS 브리지)은
[인증 및 인가](../../auth/index.md)에서 시작하세요.
이 문서는 브라우저 측 **토큰 수명 주기** 레퍼런스입니다.
:::

`AuthenticationClient`(`@omnitron-dev/netron-browser` 제공)는
토큰이 저장되는 위치, 갱신 시점, 탭 간 로그인/로그아웃 전파 방식,
유휴 세션 만료 시점 등 브라우저 측 인증 상태를 관리합니다.

전송 클라이언트(HTTP 또는 WebSocket)에 연결하면 모든 RPC 호출에
토큰이 자동으로 포함되며, 401 응답 시 토큰 갱신이 자동으로 실행됩니다.
React 앱에서는 보통 netron-react의
[`AuthProvider`](./react.md#authentication)로 감싸 사용하지만,
클라이언트 단독으로도 동작합니다.

`packages/netron-browser/src/auth/` 기준으로 검증되었습니다.

## 연결 구성 {#wiring}

`AuthenticationClient`를 전송 클라이언트에 전달합니다. 클라이언트는
모든 요청에 토큰을 첨부하며, 내장된 `auth-error-handler` 미들웨어가
401 응답 시 토큰을 갱신하고 요청을 재시도합니다.

```typescript
import { HttpClient, MiddlewareStage } from '@omnitron-dev/netron-browser';
import { AuthenticationClient, LocalTokenStorage } from '@omnitron-dev/netron-browser';
import { createAuthErrorMiddleware } from '@omnitron-dev/netron-browser/middleware';

const auth = new AuthenticationClient({
  storage:          new LocalTokenStorage('platform:token'),
  autoRefresh:      true,
  refreshThreshold: 5 * 60_000,                 // refresh 5 min before expiry
  refreshConfig:    { endpoint: '/auth/refresh' },
  inactivityConfig: { timeout: 30 * 60_000 },   // 30 min
  crossTabSync:     { enabled: true },
});

const client = new HttpClient({ url: 'https://api.example.com', auth });

// Refresh-then-retry on 401 (and surface 403 / 429) — must run in ERROR stage:
client.use(
  createAuthErrorMiddleware({
    authClient:        auth,
    onSessionExpired:  () => location.assign('/sign-in?reason=expired'),
  }),
  undefined,
  MiddlewareStage.ERROR,
);

// On sign-in success (an AuthResult from your authenticate call):
auth.setAuth(result);

// On sign-out:
try {
  await auth.logout(); // POSTs logoutConfig.endpoint if set, then calls clearAuth()
} finally {
  auth.clearAuth();    // guarantees local sign-out if logoutConfig fetch throws or returns !ok
}
```

> 실제 클래스 이름은 `AuthenticationClient`입니다. `AuthManager`,
> `setTokens`, `clear()`는 존재하지 않습니다. `setAuth()` /
> `clearAuth()` / `logout()` 및 `getToken()`을 사용하세요.

## 생성자 옵션 {#constructor-options}

`new AuthenticationClient(options: AuthOptions)` — 모든 필드는 선택 사항입니다.

| 옵션 | 기본값 | 설명 |
| ------ | ------- | ----- |
| `storage` | `new MemoryTokenStorage()` | `TokenStorage` 인스턴스(아래 참조). **기본 보안(Secure-by-default)** — localStorage가 아닌 메모리 사용 |
| `storageKey` | `'netron_auth_token'` | 편의 옵션: `storage`를 생략하고 `storageKey`만 지정하면 `LocalTokenStorage(storageKey)`가 생성됩니다 |
| `autoRefresh` | `true` | 만료 전 토큰 갱신 예약 |
| `refreshThreshold` | `5 * 60_000` | `expiresAt` 기준 지정된 밀리초(ms) 전에 갱신 |
| `autoAttach` | `true` | 발신 요청에 토큰 자동 첨부 |
| `refreshConfig` | — | `{ endpoint, method?, headers?, buildBody? }` |
| `logoutConfig` | — | `{ endpoint, method?, headers?, includeToken? }` |
| `inactivityConfig` | `{ timeout: 30*60_000, events: ['click','keypress','mousemove'] }` | 유휴 상태 자동 로그아웃 |
| `crossTabSync` | `{ enabled: true, syncKey: 'netron_auth_sync' }` | 탭 간 로그인/로그아웃 동기화 |
| `transport` | — | 토큰 전송 전략 (Bearer / Cookie / Hybrid — 아래 참조) |

## 스토리지 백엔드 {#storage-backends}

`storage`는 문자열이 아닌 `TokenStorage` **인스턴스**를 받습니다.
`@omnitron-dev/netron-browser`에서 네 가지 구현체를 제공합니다.

| 클래스 | 유지 범위 | 사용 사례 |
| ----- | -------- | -------- |
| `MemoryTokenStorage` | 유지 안 됨 (새로고침 시 초기화) | **기본값.** 최고 수준의 보안; 새로고침 시 사용자 재인증 |
| `LocalTokenStorage(key?)` | 탭 닫기 + 새로고침 | 장기 세션; 대부분의 앱 |
| `SessionTokenStorage(key?)` | 탭 닫기 시까지 (탭별 격리) | "로그인 상태 유지 끄기" |
| `NoopTokenStorage` | — | 쿠키 모드 — 브라우저가 HttpOnly 쿠키를 보관하며 클라이언트 측에는 아무것도 저장하지 않음 |

```typescript
import { LocalTokenStorage, MemoryTokenStorage, NoopTokenStorage }
  from '@omnitron-dev/netron-browser';

new AuthenticationClient({ storage: new LocalTokenStorage('myapp:token') });
```

`TokenStorage` 인터페이스는 `getToken() / setToken() /
removeToken() / hasToken()`과 범용 `getValue() / setValue()
/ removeValue()` 메서드로 구성됩니다(클라이언트는 토큰과 함께 직렬화된 컨텍스트를 저장합니다).
`LocalTokenStorage`와 `SessionTokenStorage`는 최선형(best-effort)으로 동작하므로,
프라이빗 브라우징 제한이나 저장 용량 초과 같은 스토리지 쓰기 실패 시 예외를 던지지 않고 조용히 무시합니다.

### 토큰 전송 방식 (Bearer / Cookie / Hybrid) {#token-transports-bearer--cookie--hybrid}

토큰을 서버로 전달하는 방식은 교체 가능한
`IClientTokenTransport`(T#176)로 구현됩니다. `transport` 옵션으로 다음 중 하나를 전달하세요.

| 전송 방식 | 전송 내용 | 옵션 / 용도 |
| --------- | ----- | --- |
| `BearerClientTokenTransport` | `Authorization: Bearer <token>` 헤더 (WS에서는 `+ ?token=`) | 기본 Bearer 토큰 모델; `{ headerName?, tokenPrefix?, wsQueryParam? }` 지원 |
| `CookieClientTokenTransport` | 없음 — 브라우저가 HttpOnly 쿠키를 전송하도록 `credentials: 'include'` 설정 | 쿠키 모드 인증(`NoopTokenStorage`와 함께 사용); `{ credentials? }` 지원 |
| `HybridClientTokenTransport` | 둘 다 — 쿠키 자격 증명 + Bearer 헤더 | 마이그레이션 / 이중 모드; `{ bearer?, cookie? }` 지원 |

```typescript
import { AuthenticationClient, NoopTokenStorage } from '@omnitron-dev/netron-browser';
import { CookieClientTokenTransport } from '@omnitron-dev/netron-browser';

// HttpOnly-cookie auth: no client-side token, browser sends the cookie.
const auth = new AuthenticationClient({
  storage:   new NoopTokenStorage(),
  transport: new CookieClientTokenTransport(),
});
```

:::warning{title="쿠키 모드 갱신 및 로그아웃 주의사항"}
`v0.4.46`에서는 `AuthenticationClient`의 내장 `refreshConfig` 및 `logoutConfig`
`fetch()` 호출이 `transport`의 `credentials: 'include'`를 전달하지 **않으며**,
클라이언트가 보유한 `refreshToken`이 없는 경우(`NoopTokenStorage` 사용 시 항상 해당)
`refreshToken()`이 즉시 `{ success: false, error: 'No refresh token available' }`를
반환합니다. HttpOnly 쿠키 모드에서는 명시적인 `fetch(..., { credentials: 'include' })`
또는 RPC 호출을 통해 갱신과 로그아웃을 수행한 뒤 `auth.setAuth(result)` / `auth.clearAuth()`를 호출하세요.
:::

## 토큰 및 결과 형태 {#token--result-shapes}

인증이 완료되면 서버의 authenticate 태스크가 반환하는 형태인 `AuthResult`를
클라이언트에 전달합니다.

```typescript
interface AuthResult {
  success:   boolean;
  context?:  AuthContext;            // user identity + roles/permissions
  error?:    string;
  metadata?: Record<string, any>;    // tokens live here: { accessToken, refreshToken, refreshTokenExpiresAt }
}

interface AuthContext {
  userId:       string;
  roles:        string[];
  permissions:  string[];
  scopes?:      string[];
  token?:       { type: 'bearer' | 'mac' | 'custom'; expiresAt?: Date; issuer?: string; audience?: string[] };
  metadata?:    Record<string, any>;
}
```

`setAuth(result)`는 `!result.success || !result.context`인 경우 아무 동작도 하지 않고 조용히 종료됩니다.
그렇지 않으면 `metadata.accessToken`에서 액세스 토큰을 가져오고(없으면 `metadata.token`과
`context.metadata.token`으로 폴백), `metadata.refreshToken`을 읽으며,
선제적 갱신을 위해 `context.token.expiresAt`을 사용합니다.
전체 결과 객체가 아닌 단일 토큰만 설정하려면 `setToken(token, context?)`를 사용하세요.
빈 문자열을 전달하면 `clearAuth()`가 호출되며, 동일 사용자 업데이트에서는 기존 `refreshToken`과
`sessionId`가 유지되고, 사용자가 변경되거나 불투명(opaque) 토큰인 경우 이전 `refreshToken`을 폐기하고
`sessionId`를 회전(rotate)합니다.

## 자동 갱신 흐름 {#auto-refresh-flow}

```mermaid
sequenceDiagram
  participant App
  participant MW as auth-error-handler
  participant Auth as AuthenticationClient
  participant Server

  App->>Auth: getAuthHeaders()  (attached to every call)
  Note over Auth: a timer fires refreshToken() ~refreshThreshold before expiry
  Auth->>Server: POST refreshConfig.endpoint(refreshToken)
  Server-->>Auth: AuthResult { metadata.accessToken' }
  Auth->>Auth: setAuth(...)  → emits 'token-refreshed'
  App->>Server: invoke with Authorization
  alt 401 from server
    Server--xMW: 401 Unauthorized
    MW->>Auth: refreshToken()
    Auth->>Server: POST refreshConfig.endpoint
    Server-->>Auth: AuthResult { accessToken' }
    MW->>Server: retry invoke
    Server-->>App: 200
  else 200
    Server-->>App: result
  end
```

선제적 갱신(`autoRefresh` + `refreshThreshold`)은 시간 오차와
느린 네트워크 환경에 대응하며, 반응형 `auth-error-handler` 미들웨어는
요청 처리 도중 만료되어 발생한 갱신을 처리합니다.

### 동시 요청 중복 제거 및 세션 격리 {#concurrent-request-deduplication}

`refreshToken()`은 **동일한 리프레시 토큰**을 공유하는 경우에만 동시 호출을 하나로 병합합니다.
갱신 요청이 진행 중인 상태에서 로그아웃, 세션 교체(`setAuth` / `clearAuth`) 또는
토큰 변경이 발생하면 `AuthenticationClient`는 대체된 이전 `fetch`를 중단하고
기존 갱신 호출자에게 `{ success: false, error: 'Token refresh superseded' }`를 반환합니다.

각 세션 전환은 `auth.getSessionRevision()` 값을 증가시킵니다(일반적인 동일 사용자 갱신에서는
리비전이 그대로 유지됩니다). `HttpClient`, `WebSocketClient`, 그리고
`createAuthErrorMiddleware`는 요청을 발송하기 전에 `auth:revision`을 캡처합니다.
전송 전에 세션이 변경되면 호출은 `AbortError`(`'Session changed'`)와 함께 중단되며,
이전 세션에서 발생한 뒤늦은 `401` 응답이 새 세션을 초기화하거나 새 세션으로 재시도하는 일은 절대 발생하지 않습니다.

### 인증 범위 변경 감시 (`watchAuthScope`) {#watching-auth-scope-changes}

일상적인 동일 범위 토큰 갱신 시에는 초기화하지 않으면서, 유효 신원(identity)이나
인가 범위(grant scope)가 변경될 때만 애플리케이션 또는 캐시 상태를 비우려면
`watchAuthScope(auth, onChange)`(`@omnitron-dev/netron-browser`에서 내보냄)를 사용하세요.

```typescript
import { AuthenticationClient, watchAuthScope } from '@omnitron-dev/netron-browser';

const auth = new AuthenticationClient();
const stopWatching = watchAuthScope(auth, () => {
  // Runs when sessionId, userId, roles, permissions, scopes, token
  // type/issuer/audience change, or when tokens are opaque / carry metadata
});
```

`watchAuthScope`는 `'authenticated'`, `'unauthenticated'`, `'cross-tab-sync'` 이벤트를 구독하고,
`[sessionId, userId, roles, permissions, scopes, token.type, token.issuer, token.audience]`를 비교하며,
불투명 토큰(`sessionId` 또는 `userId` 누락)이나 비어 있지 않은 `context.metadata`에 대해서는 보수적으로 콜백을 트리거합니다.
`NetronReactClient`와 `MultiBackendClient`는 `watchAuthScope`를 자동으로 연결합니다.

## 탭 간 동기화 {#cross-tab-sync}

`crossTabSync: { enabled: true }`를 설정하면 한 탭에서의 로그인/로그아웃이
스토리지 `storage` 이벤트를 통해 다른 탭으로 전파됩니다(클라이언트가
`crossTabSync.syncKey`에 레코드를 기록합니다).

```mermaid
sequenceDiagram
  participant Tab1
  participant LS as localStorage (storage event)
  participant Tab2

  Tab1->>Tab1: setAuth(...)
  Tab1->>LS: write syncKey record
  LS-->>Tab2: 'storage' event
  Tab2->>Tab2: re-read state → emit 'cross-tab-sync'

  Note over Tab1: user signs out
  Tab1->>Tab1: clearAuth()
  Tab1->>LS: write syncKey record
  LS-->>Tab2: 'storage' event
  Tab2->>Tab2: clear local state
```

(`enableCrossTabSync()` / `disableCrossTabSync()`로 런타임에 켜고 끌 수 있습니다.)
탭 간 동기화 이벤트를 수신하면 해당 탭은 스토리지에서 상태를 복원하기 전에 로컬 상태를
미인증 상태로 초기화하고 비활성 타이머를 리셋합니다.
탭 간 인증 동기화는 `storage` 이벤트를 사용하며, 별도의 멀티 탭 WebSocket 리더 선출 기능과는 무관합니다.

## 비활성 타임아웃 {#inactivity-timeout}

```typescript
new AuthenticationClient({
  inactivityConfig: {
    timeout: 30 * 60_000,
    events:  ['click', 'keypress', 'mousemove'],   // activity resets the timer
    onInactivity: () => { /* optional callback */ },
  },
});
```

타임아웃이 만료되면 클라이언트는 `'inactivity'` 이벤트를 발생시키고,
`onInactivity` 콜백(지정된 경우)을 호출한 뒤 `clearAuth()`를 실행합니다.
앱에서 이에 반응하려면 다음과 같이 구독하세요.

```typescript
auth.on('inactivity', () => navigate('/sign-in?reason=timeout'));
```

## 이벤트 구독 {#event-subscriptions}

`on(event, handler)`로 구독하고 `off(event, handler)`로 구독을 해제합니다.
여섯 가지 이벤트 유형은 다음과 같습니다.

```typescript
auth.on('authenticated',   ({ context })      => { /* signed in */ });
auth.on('unauthenticated', ()                 => { /* signed out / cleared */ });
auth.on('token-refreshed', ({ context })      => { /* token rotated */ });
auth.on('error',           ({ error, context })=> { /* refresh/logout failed */ });
auth.on('inactivity',      ({ lastActivity }) => { /* idle timeout */ });
auth.on('cross-tab-sync',  ({ type })         => { /* another tab changed auth */ });
```

## React 연동 {#react-integration}

netron-react의 `AuthProvider`는 인증 수명 주기를 감싸고
`useAuth()` 훅을 제공합니다. 로그인은 프로바이더의 `onLogin` 핸들러를 통해 실행되며,
컴포넌트는 `login` / `logout`을 호출합니다(전체 프로바이더 API는
[netron-react 인증 섹션](./react.md#authentication)을 참조하세요).

```tsx
import { AuthProvider, useAuth } from '@omnitron-dev/netron-react/auth';

<AuthProvider
  config={{ refreshEndpoint: '/auth/refresh', storage: 'local', autoRefresh: true }}
  onLogin={(credentials) => client.invoke('auth', 'signIn', [credentials])}
>
  <Outlet />
</AuthProvider>

function UserMenu() {
  const { user, isAuthenticated, login, logout } = useAuth();

  if (!isAuthenticated) {
    return <Button onClick={() => login(credentials)}>Sign in</Button>;
  }
  return (
    <Menu>
      <MenuItem disabled>{user?.id}</MenuItem>
      <MenuDivider />
      <MenuItem onClick={() => logout()}>Sign out</MenuItem>
    </Menu>
  );
}
```

`useAuth()`는 `{ isAuthenticated, isLoading, user, token, error, login,
logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole,
hasAllRoles }`를 반환합니다.

`NetronReactClient`와 인증을 공유하거나 `CookieClientTokenTransport`,
`HybridClientTokenTransport`, `inactivityConfig`, `crossTabSync`를 구성해야 할 때는
`AuthProvider`의 `client` prop으로 기존 `AuthenticationClient` 인스턴스를 전달하세요
(`AuthConfig`는 `storage: 'local' | 'session' | 'memory'`, `autoRefresh`,
`refreshThreshold`, `refreshEndpoint`, `logoutEndpoint`만 전달합니다).
`AuthProvider`는 `onAuthenticated`, `onLogout`, `onError` 콜백도 지원합니다.
`@omnitron-dev/netron-react/auth`에서 함께 내보내는 기능으로는
`useAuthRequired`, `useUser`, `useIsAuthenticated`, `<Show>`, `<Hide>`가 있습니다.

### 라우트 가드 {#route-guards}

```tsx
import { AuthGuard, GuestGuard } from '@omnitron-dev/netron-react/auth';

<Routes>
  <Route element={<GuestGuard redirectTo="/"><AuthCenteredLayout><Outlet /></AuthCenteredLayout></GuestGuard>}>
    <Route path="/sign-in" element={<SignInPage />} />
  </Route>
  <Route element={<AuthGuard redirectTo="/sign-in"><DashboardLayout /></AuthGuard>}>
    <Route path="/" element={<Dashboard />} />
  </Route>
</Routes>
```

`<AuthGuard>`는 인증된 경우 자식 요소를 렌더링하고, 그렇지 않으면 `fallback` 또는
`loading` 상태를 렌더링하며 내장 RBAC/커스텀 props(`roles`, `allRoles`, `permissions`,
`allPermissions`, `authorize`)도 받습니다. `<GuestGuard>`는 그 반대로 동작합니다.
`<RoleGuard role="…">`와 `<PermissionGuard permission="…">`는 전용 RBAC 게이트를 제공합니다.
참고로 `AuthGuard`와 `GuestGuard`의 `redirectTo`는 SPA 라우터 내비게이션이 아닌
`window.location.href = redirectTo`(전체 페이지 새로고침)로 이동합니다.

### 역할 기반 제한 콘텐츠 {#role-gated-content}

```tsx
import { useAuth } from '@omnitron-dev/netron-react/auth';

function AdminPanel() {
  const { hasRole } = useAuth();
  if (!hasRole('admin')) return null;
  return <DestructiveOperations />;
}
```

`hasRole(role)`은 컨텍스트의 `roles`를 확인하며,
`hasAnyRole(roles)`와 `hasAllRoles(roles)`는 배열 조건을 처리합니다.

## 2FA 로그인 흐름 {#sign-in-flow-with-2fa}

```tsx
async function handleSignIn(values: { email: string; password: string; totpCode?: string }) {
  try {
    const result = await client.invoke('auth', 'signIn', [values]);   // returns AuthResult

    if (result.metadata?.requires2fa) {
      setPendingMfa(true);                  // show 2FA input, call signIn again with totpCode
      return;
    }

    auth.setAuth(result);                   // stores token + context, emits 'authenticated'
    navigate('/');
  } catch (e) {
    form.setError('root', { message: (e as Error).message });
  }
}
```

2단계 흐름을 사용하면 필요해질 때까지 비밀번호 폼에 2FA 입력 필드를 노출하지 않을 수 있습니다.
(React 환경에서는 `useAuth().login(values)` 사용을 권장합니다. 프로바이더의 `onLogin`을 실행하고
`setAuth`를 자동으로 호출해 줍니다.)

## WebAuthn / 패스키 로그인 흐름 {#sign-in-flow-with-webauthn--passkey}

```typescript
const challenge  = await client.invoke('auth', 'getWebAuthnChallenge', [{ email }]);
const credential = await navigator.credentials.get({ publicKey: challenge });
const result     = await client.invoke('auth', 'verifyWebAuthn', [{ credential }]);
auth.setAuth(result);
```

클라이언트는 인증 수단의 출처와 무관하게 `setAuth`를 통해 동일한 방식으로 결과를 저장합니다.

## 프로그래밍 방식 토큰 접근 (고급) {#programmatic-token-access-advanced}

```typescript
const state    = auth.getState();              // full AuthState snapshot
const token    = auth.getToken();              // string | undefined (synchronous)
const refresh  = auth.getRefreshToken();       // string | undefined
const isAuth   = auth.isAuthenticated();
const expired  = auth.isTokenExpired();        // plus isRefreshTokenExpired(), needsRefresh()
const revision = auth.getSessionRevision();    // monotonic session counter (stable across same-user refresh)
const context  = auth.getContext();            // AuthContext | undefined (userId, roles, …)
const session  = auth.getSessionMetadata();    // { sessionId, loginTime, … } | undefined
const headers  = auth.getAuthHeaders();        // e.g. { Authorization: 'Bearer …' }
const creds    = auth.getRequestCredentials(); // fetch RequestCredentials from transport
const transport = auth.getTransport();         // configured IClientTokenTransport
```

리프레시 토큰을 직접 업데이트할 때는 `auth.setRefreshToken(token, expiresAt?)`를 사용하고,
클라이언트 인스턴스를 폐기할 때는 `auth.destroy()`를 호출하여 `window` 스토리지/활동 리스너와
타이머를 해제하세요. RPC 클라이언트 외부에서 직접 `fetch`를 호출할 때(파일 업로드, 서드파티 SDK 등)
유용하며, `getAuthHeaders()`와 `getRequestCredentials()`를 요청에 병합해 사용하면 됩니다.

## 커스텀 갱신 {#custom-refresh}

`refreshConfig`는 갱신 요청의 형식을 정의합니다. 갱신 요청이 단순한
`POST { refreshToken }` 형태가 아닐 때는 `buildBody` / `headers` / `method`를 사용하세요.

```typescript
new AuthenticationClient({
  refreshConfig: {
    endpoint:  '/auth/refresh',
    method:    'POST',
    headers:   { 'X-CSRF-Token': readCsrfCookie() },
    buildBody: (refreshToken) => ({ refreshToken }), // plain object; AuthenticationClient serializes to JSON
  },
});
```

## 보안 고려 사항 {#security-considerations}

- **기본 스토리지는 메모리입니다** — 기본 보안(secure-by-default) 설계입니다.
  새로고침 후에도 유지가 필요한 경우에만 `LocalTokenStorage`를 선택적으로 사용하되,
  localStorage의 토큰은 동일 출처의 모든 스크립트에서 접근 가능하므로 XSS 공격 시 토큰이 탈취될 수 있음을 유의하세요.
- **HttpOnly 쿠키**는 XSS에는 안전하지만 CSRF 보호가 필요합니다.
  `CookieClientTokenTransport` + `NoopTokenStorage`와 `csrf` 미들웨어(`createCsrfMiddleware`)를 함께 사용하세요.
  두 모델 중 하나를 선택해 일관되게 적용하세요.
- **토큰을 로그에 기록하지 마세요.** `debug` 레벨에서도 절대 기록해서는 안 됩니다.
- **비활성 타임아웃**은 공용 컴퓨터 환경에서 중요합니다.
  기본값은 30분이며, 관리자 화면에서는 더 짧게 유지하세요.
- **토큰 회전 훅**(`auth.on('token-refreshed', …)`)을 활용하면
  보안 대시보드에 세션 회전 이력을 표시할 수 있습니다.

## 모범 사례 {#best-practices}

- **앱당 하나의 `AuthenticationClient`만 사용하고**, RPC 호출이 발생하기 전에 연결하세요.
- **전송 계층에 연결하세요** (`new HttpClient({ url, auth })`). 토큰이 자동으로 전달되며, 401 응답 시 토큰을 갱신하려면 `createAuthErrorMiddleware`를 추가하세요.
- **실제 `expiresAt` 값을 사용하세요** (결과의 `context.token.expiresAt` 활용). 그러면 매 주기마다 요청이 한 번 실패한 뒤에야 갱신되는 대신 `autoRefresh`가 사전에 동작합니다.
- **특별한 이유가 없다면 `crossTabSync: { enabled: true }`를 사용하세요.**

## 안티패턴 {#anti-patterns}

- **쿠키와 localStorage 모두에 토큰을 저장하는 것.** 하나의 전송 모델을 선택하세요. 두 방식을 혼용하면 토큰 갱신 및 초기화 과정에서 버그가 발생합니다.
- **`AuthManager` / `setTokens`를 사용하려는 것.** 해당 API는 존재하지 않으며, `AuthenticationClient`와 `setAuth` / `clearAuth`를 사용해야 합니다.

## 함께 보기 {#see-also}

- [netron-react 인증](./react.md#authentication) — React 프로바이더 및 가드
- [미들웨어](./middleware.md) — `createAuthMiddleware`, `createAuthErrorMiddleware`, `createCsrfMiddleware`
- [쿠키 모드 인증](../../auth/index.md) — 폐쇄형 플랫폼 쿠키 모델
