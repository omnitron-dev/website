---
sidebar_position: 7
id: "ko/frontend/netron/auth"
slug: "/ko/docs/frontend/netron/auth"
title: "인증 클라이언트"
description: "AuthenticationClient — 토큰 저장소, 자동 갱신, 탭 간 동기화, 비활성 시간 초과."
locale: "ko"
canonicalId: "frontend/netron/auth"
canonicalSha256: "e097f5be95bfaffe"
---

# 인증 클라이언트 {#auth-client}

:::info
프레임워크 전반의 권한 부여 모델(권한 문자열, ABAC, RLS 브리지)에 대해서는 [인증 및 권한 부여](../../auth/index.md)에서 시작하세요.
이 페이지는 브라우저 측 **토큰 수명 주기** 레퍼런스입니다.
:::

`AuthenticationClient`(`@omnitron-dev/netron-browser` 제공)는 토큰이 저장되는 위치, 갱신 시점, 탭 간 로그인/로그아웃 전파 방식, 유휴 세션 만료 시점 등 브라우저 측 인증 상태를 관리합니다.

전송 클라이언트(HTTP 또는 WebSocket)에 연결하면 모든 RPC 호출에 토큰이 포함되며, 401 응답 시 자동으로 갱신이 실행됩니다. React 앱에서는 보통 netron-react의 [`AuthProvider`](./react.md#authentication)로 감싸서 사용하지만, 클라이언트 단독으로도 동작합니다.

`packages/netron-browser/src/auth/` 기준으로 검증되었습니다.

## 연결하기 {#wiring}

`AuthenticationClient`를 전송 클라이언트에 전달하세요. 클라이언트는 모든 요청에 토큰을 첨부하고, 내장된 `auth-error-handler` 미들웨어가 401 응답 시 토큰을 갱신하고 재시도합니다:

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
await auth.logout();   // POSTs logoutConfig.endpoint if set, then clearAuth()
```

> `AuthenticationClient`가 실제 클래스입니다. `AuthManager`, `setTokens`, `clear()`는 존재하지 않습니다. `setAuth()` / `clearAuth()` / `logout()`과 `getToken()`을 사용하세요.

## 생성자 옵션 {#constructor-options}

`new AuthenticationClient(options: AuthOptions)` — 모든 필드는 선택 사항입니다:

| 옵션 | 기본값 | 설명 |
| ------ | ------- | ----- |
| `storage` | `new MemoryTokenStorage()` | `TokenStorage` 인스턴스(아래 참조). **기본 보안(Secure-by-default)** — localStorage가 아닌 메모리 사용. |
| `storageKey` | `'netron_auth_token'` | 편의 옵션: `storage`를 생략하고 `storageKey`를 설정하면 `LocalTokenStorage(storageKey)`가 생성됩니다 |
| `autoRefresh` | `true` | 만료 전 자동 갱신을 예약합니다 |
| `refreshThreshold` | `5 * 60_000` | `expiresAt` 기준 지정된 밀리초(ms) 전에 갱신합니다 |
| `autoAttach` | `true` | 발신 요청에 토큰을 첨부합니다 |
| `refreshConfig` | — | `{ endpoint, method?, headers?, buildBody? }` |
| `logoutConfig` | — | `{ endpoint, method?, headers?, includeToken? }` |
| `inactivityConfig` | `{ timeout: 30*60_000, events: ['click','keypress','mousemove'] }` | 유휴 상태 자동 로그아웃 |
| `crossTabSync` | `{ enabled: true, syncKey: 'netron_auth_sync' }` | 탭 간 로그인/로그아웃 상태 동기화 |
| `transport` | — | 토큰 전송 전략(Bearer / Cookie / Hybrid — 아래 참조) |

## 저장소 백엔드 {#storage-backends}

`storage`는 문자열이 아니라 `TokenStorage` **인스턴스**를 받습니다. `@omnitron-dev/netron-browser`에서 네 가지 구현체를 제공합니다:

| 클래스 | 유지 범위 | 사용 사례 |
| ----- | -------- | -------- |
| `MemoryTokenStorage` | 유지 안 됨(새로고침 시 초기화) | **기본값.** 최고 수준의 보안; 새로고침 시 사용자가 다시 인증해야 함 |
| `LocalTokenStorage(key?)` | 탭 닫기 + 새로고침 | 장기 세션; 대부분의 앱 |
| `SessionTokenStorage(key?)` | 탭 닫기 전까지(탭별 격리) | "로그인 상태 유지 끄기" |
| `NoopTokenStorage` | — | 쿠키 모드 — 브라우저가 HttpOnly 쿠키를 보관하며 클라이언트 측에는 아무것도 저장하지 않음 |

```typescript
import { LocalTokenStorage, MemoryTokenStorage, NoopTokenStorage }
  from '@omnitron-dev/netron-browser';

new AuthenticationClient({ storage: new LocalTokenStorage('myapp:token') });
```

`TokenStorage` 인터페이스는 `getToken() / setToken() / removeToken() / hasToken()`과 범용 `getValue() / setValue() / removeValue()`로 구성됩니다(클라이언트는 토큰과 함께 직렬화된 컨텍스트를 저장합니다).

### 토큰 전송 방식 (Bearer / Cookie / Hybrid) {#token-transports-bearer--cookie--hybrid}

토큰이 서버로 전달되는 방식은 교체 가능한 `IClientTokenTransport`(T#176)로 구현되어 있습니다. `transport` 옵션으로 다음 중 하나를 전달하세요:

| 전송 방식 | 전송 내용 | 용도 |
| --------- | ----- | --- |
| `BearerClientTokenTransport` | `Authorization: Bearer <token>` 헤더 (WS에서는 `+ ?token=`) | 기본 Bearer 토큰 모델 |
| `CookieClientTokenTransport` | 전송 없음 — 브라우저가 HttpOnly 쿠키를 보내도록 `credentials: 'include'` 설정 | 쿠키 모드 인증(`NoopTokenStorage`와 함께 사용) |
| `HybridClientTokenTransport` | 둘 다 — 쿠키 자격 증명 + Bearer 헤더 | 마이그레이션 / 이중 모드 |

```typescript
import { AuthenticationClient, NoopTokenStorage } from '@omnitron-dev/netron-browser';
import { CookieClientTokenTransport } from '@omnitron-dev/netron-browser';

// HttpOnly-cookie auth: no client-side token, browser sends the cookie.
const auth = new AuthenticationClient({
  storage:   new NoopTokenStorage(),
  transport: new CookieClientTokenTransport(),
});
```

## 토큰 + 결과 형태 {#token--result-shapes}

인증 후 서버의 authenticate 태스크가 반환하는 형태인 `AuthResult`를 클라이언트에 전달합니다:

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

`setAuth(result)`는 `metadata.accessToken`에서 액세스 토큰을, `metadata.refreshToken`에서 리프레시 토큰을 읽고, 선제적 갱신을 위해 `context.token.expiresAt`을 사용합니다. 전체 결과 객체 없이 단일 토큰만 설정하려면 `setToken(token, context?)`를 사용하세요. `setToken`을 호출하면 기존 리프레시 토큰은 제거되며, 사용자 또는 불투명(opaque) 토큰이 변경될 때 `sessionId`를 회전(rotate)합니다.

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

선제적 갱신(`autoRefresh` + `refreshThreshold`)은 시계 오차(clock skew)와 느린 네트워크를 보완하며, 반응형 `auth-error-handler` 미들웨어는 요청 도중 만료되어 발생한 갱신을 처리합니다.

### 동시 요청 중복 제거 및 세션 격리 {#concurrent-request-deduplication}

`refreshToken()`은 **동일한 리프레시 토큰**을 공유하는 경우에만 동시 호출을 병합합니다. 갱신 요청이 진행 중인 동안 로그아웃, 세션 교체(`setAuth` / `clearAuth`) 또는 토큰 변경이 발생하면 `AuthenticationClient`는 대체된 `fetch`를 중단하고 이전 갱신 호출자에게 `{ success: false, error: 'Token refresh superseded' }`를 반환합니다.

각 세션 전환은 `auth.getSessionRevision()` 값을 증가시킵니다(동일 사용자의 일반 갱신에서는 리비전이 유지됩니다). `HttpClient`, `WebSocketClient`, `createAuthErrorMiddleware`는 요청을 보내기 전에 `auth:revision`을 캡처합니다. 전송 전에 세션이 변경되면 호출은 `AbortError`(`'Session changed'`)로 중단되며, 이전 세션에서 발생한 오래된 `401` 응답이 새 세션을 초기화하거나 새 세션으로 재시도하는 일은 절대 발생하지 않습니다.

### 인증 범위 변경 감시 (`watchAuthScope`) {#watching-auth-scope-changes}

일상적인 동일 범위 토큰 갱신에서는 상태를 초기화하지 않으면서, 유효 신원(identity)이나 권한 부여 범위(grant scope)가 변경될 때만 애플리케이션 또는 캐시 상태를 지우려면 `watchAuthScope(auth, onChange)`(`@omnitron-dev/netron-browser`에서 내보냄)를 사용하세요:

```typescript
import { AuthenticationClient, watchAuthScope } from '@omnitron-dev/netron-browser';

const auth = new AuthenticationClient();
const stopWatching = watchAuthScope(auth, () => {
  // Runs when sessionId, userId, roles, permissions, scopes, token
  // type/issuer/audience change, or when tokens are opaque / carry metadata
});
```

`watchAuthScope`는 `'authenticated'`, `'unauthenticated'`, `'cross-tab-sync'` 이벤트를 구독하고 `[sessionId, userId, roles, permissions, scopes, token.type, token.issuer, token.audience]`를 비교하며, 불투명 토큰(`sessionId` 또는 `userId` 누락)이나 비어 있지 않은 `context.metadata`에 대해서는 보수적으로 콜백을 트리거합니다. `NetronReactClient`와 `MultiBackendClient`는 `watchAuthScope`를 자동으로 연결합니다.

## 탭 간 동기화 {#cross-tab-sync}

`crossTabSync: { enabled: true }`를 설정하면 한 탭에서의 로그인/로그아웃이 스토리지의 `storage` 이벤트를 통해 다른 탭으로 전파됩니다(클라이언트가 `crossTabSync.syncKey`에 레코드를 기록합니다):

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

(런타임에는 `enableCrossTabSync()` / `disableCrossTabSync()`로 켜고 끌 수 있습니다.) 탭 간 동기화 이벤트가 발생하면 수신 탭은 스토리지에서 복원하기 전에 로컬 상태를 미인증 상태로 초기화하고 비활성 타이머를 재설정합니다. 탭 간 인증 동기화는 `storage` 이벤트를 사용하며, 별도의 다중 탭 WebSocket 리더 선출 기능과는 무관합니다.

## 비활성 시간 초과 {#inactivity-timeout}

```typescript
new AuthenticationClient({
  inactivityConfig: {
    timeout: 30 * 60_000,
    events:  ['click', 'keypress', 'mousemove'],   // activity resets the timer
    onInactivity: () => { /* optional callback */ },
  },
});
```

제한 시간이 만료되면 클라이언트는 `'inactivity'` 이벤트를 발생시키고, `onInactivity`가 지정된 경우 호출한 뒤 `clearAuth()`를 실행합니다. 앱에서 이에 대응하려면 이벤트를 구독하세요:

```typescript
auth.on('inactivity', () => navigate('/sign-in?reason=timeout'));
```

## 이벤트 구독 {#event-subscriptions}

`on(event, handler)`로 구독하고 `off(event, handler)`로 구독을 해제합니다. 여섯 가지 이벤트 유형은 다음과 같습니다:

```typescript
auth.on('authenticated',   ({ context })      => { /* signed in */ });
auth.on('unauthenticated', ()                 => { /* signed out / cleared */ });
auth.on('token-refreshed', ({ context })      => { /* token rotated */ });
auth.on('error',           ({ error, context })=> { /* refresh/logout failed */ });
auth.on('inactivity',      ({ lastActivity }) => { /* idle timeout */ });
auth.on('cross-tab-sync',  ({ type })         => { /* another tab changed auth */ });
```

## React 통합 {#react-integration}

netron-react의 `AuthProvider`는 인증 수명 주기를 감싸고 `useAuth()`를 제공합니다. 로그인은 프로바이더의 `onLogin` 핸들러를 통해 실행되며, 컴포넌트는 `login` / `logout`을 호출합니다(전체 프로바이더 API는 [netron-react 인증 섹션](./react.md#authentication)을 참조하세요):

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

`useAuth()`는 `{ isAuthenticated, user, login, logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole, hasAllRoles }`를 반환합니다.

### 라우트 가드 {#route-guards}

```tsx
import { AuthGuard, GuestGuard } from '@omnitron-dev/netron-react/auth';

<Routes>
  <Route element={<GuestGuard redirectTo="/"><AuthLayout /></GuestGuard>}>
    <Route path="/sign-in" element={<SignInPage />} />
  </Route>
  <Route element={<AuthGuard redirectTo="/sign-in"><DashboardLayout /></AuthGuard>}>
    <Route path="/" element={<Dashboard />} />
  </Route>
</Routes>
```

`<AuthGuard>`는 인증된 경우 자식 요소를 렌더링하고, 그렇지 않으면 `fallback`을 렌더링합니다(`redirectTo` 지정 가능). `<GuestGuard>`는 그 반대입니다. `<RoleGuard role="…">` / `<PermissionGuard permission="…">`는 RBAC를 기준으로 접근을 제어합니다.

### 역할 기반 콘텐츠 제어 {#role-gated-content}

```tsx
import { useAuth } from '@omnitron-dev/netron-react/auth';

function AdminPanel() {
  const { hasRole } = useAuth();
  if (!hasRole('admin')) return null;
  return <DestructiveOperations />;
}
```

`hasRole(role)`은 컨텍스트의 `roles`를 확인하며, `hasAnyRole(roles)` / `hasAllRoles(roles)`는 배열 조건을 처리합니다.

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

2단계 흐름을 사용하면 필요할 때까지 비밀번호 폼에 2FA 입력 필드를 노출하지 않을 수 있습니다. (React에서는 `useAuth().login(values)` 사용을 권장합니다. 프로바이더의 `onLogin`을 실행하고 `setAuth`를 자동으로 호출해 줍니다.)

## WebAuthn / 패스키 로그인 흐름 {#sign-in-flow-with-webauthn--passkey}

```typescript
const challenge  = await client.invoke('auth', 'getWebAuthnChallenge', [{ email }]);
const credential = await navigator.credentials.get({ publicKey: challenge });
const result     = await client.invoke('auth', 'verifyWebAuthn', [{ credential }]);
auth.setAuth(result);
```

클라이언트는 인증 방식의 출처를 구분하지 않습니다. 어떤 방식을 사용하든 `setAuth`는 동일한 방식으로 결과를 저장합니다.

## 프로그래밍 방식 토큰 접근 (고급) {#programmatic-token-access-advanced}

```typescript
const token    = auth.getToken();              // string | undefined (synchronous)
const isAuth   = auth.isAuthenticated();
const revision = auth.getSessionRevision();    // monotonic session counter (stable across same-user refresh)
const context  = auth.getContext();            // AuthContext | undefined (userId, roles, …)
const session  = auth.getSessionMetadata();    // { sessionId, loginTime, … } | undefined
const headers  = auth.getAuthHeaders();        // e.g. { Authorization: 'Bearer …' }
```

RPC 클라이언트 외부에서 직접 `fetch`를 호출할 때(파일 업로드, 서드파티 SDK 등) 유용합니다 — `getAuthHeaders()`를 요청 헤더에 병합하세요.

## 사용자 지정 갱신 {#custom-refresh}

`refreshConfig`는 갱신 요청의 형태를 정의합니다 — 단순한 `POST { refreshToken }` 형식이 아닐 때 `buildBody` / `headers` / `method`를 사용하세요:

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

- **기본 저장소는 메모리입니다** — 기본 보안(secure-by-default) 원칙을 따릅니다. 새로고침 후에도 세션을 유지해야 할 때만 `LocalTokenStorage`를 선택하고, localStorage에 저장된 토큰은 동일 출처의 모든 스크립트에서 접근 가능함(XSS = 토큰 탈취)을 인지하세요.
- **HttpOnly 쿠키**는 XSS로부터 안전하지만 CSRF 방어가 필요합니다 — `CookieClientTokenTransport` + `NoopTokenStorage`와 `csrf` 미들웨어(`createCsrfMiddleware`)를 함께 사용하세요. 한 가지 모델을 선택하고 일관되게 유지하세요.
- **토큰을 로그에 남기지 마세요.** `debug` 레벨에서도 마찬가지입니다.
- **비활성 시간 초과**는 공용/공유 컴퓨터에서 중요합니다 — 기본값은 30분이며, 관리자 화면에서는 더 짧게 유지하세요.
- **토큰 회전 훅**(`auth.on('token-refreshed', …)`)을 사용하면 보안 대시보드에 세션 회전 내역을 표시할 수 있습니다.

## 모범 사례 {#best-practices}

- **앱당 하나의 `AuthenticationClient`**를 생성하여 어떤 RPC 호출이 실행되기 전에도 미리 연결해 두세요.
- **전송 클라이언트에 연결**(`new HttpClient({ url, auth })`)하여 토큰이 자동으로 전달되도록 하고, 401 응답 시 자동 갱신을 위해 `createAuthErrorMiddleware`를 추가하세요.
- **실제 `expiresAt`을 사용하세요**(결과의 `context.token.expiresAt` 활용). 그러면 매 주기마다 요청이 한 번 실패한 뒤 갱신되는 대신 `autoRefresh`가 선제적으로 동작합니다.
- 특별한 이유가 없다면 **`crossTabSync: { enabled: true }`**를 사용하세요.

## 안티 패턴 {#anti-patterns}

- **쿠키와 localStorage 양쪽 모두에 토큰을 저장하는 것.** 하나의 전송 모델을 선택하세요. 방식을 혼용하면 갱신 및 초기화 버그가 발생합니다.
- **`AuthManager` / `setTokens`를 찾으려는 것.** 해당 API는 존재하지 않습니다 — `AuthenticationClient`와 `setAuth` / `clearAuth`를 사용하세요.

## 관련 문서 {#see-also}

- [netron-react 인증](./react.md#authentication) — React 프로바이더 + 가드
- [미들웨어](./middleware.md) — `createAuthMiddleware`, `createAuthErrorMiddleware`, `createCsrfMiddleware`
- [쿠키 모드 인증](../../auth/index.md) — 폐쇄형 플랫폼 쿠키 모델
