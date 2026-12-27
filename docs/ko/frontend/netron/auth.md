---
sidebar_position: 7
id: "ko/frontend/netron/auth"
slug: "/ko/docs/frontend/netron/auth"
title: "인증 클라이언트"
description: "AuthenticationClient — 토큰 저장소, 자동 갱신, 탭 간 동기화, 비활성 타임아웃."
locale: "ko"
canonicalId: "frontend/netron/auth"
canonicalSha256: "6cfb556ff018bfde"
---

# 인증 클라이언트 {#auth-client}

:::info
프레임워크 전반의 권한 부여 모델(권한 문자열, ABAC, RLS 브리지)은 [인증 및 권한 부여](../../auth/index.md)에서 시작합니다.
이 문서는 브라우저 측 **토큰 수명 주기** 레퍼런스입니다.
:::

`AuthenticationClient`(`@omnitron-dev/netron-browser` 제공)는 브라우저 측 인증 상태—토큰이 저장되는 위치, 갱신 시점, 탭 간 로그인/로그아웃 전파 방식, 유휴 세션 만료 시점—를 관리합니다.

전송 클라이언트(HTTP 또는 WebSocket)에 이를 연결하면 모든 RPC 호출에 토큰이 실려 전송되며, 401 응답 시 자동으로 갱신이 실행됩니다. React 앱에서는 보통 netron-react의 [`AuthProvider`](./react.md#authentication)로 감싸서 사용하지만, 이 클라이언트는 단독으로도 동작합니다.

`packages/netron-browser/src/auth/` 기준으로 검증되었습니다.

## 연결하기 {#wiring}

전송 클라이언트에 `AuthenticationClient`를 전달합니다. 클라이언트가 모든 요청에 토큰을 첨부하며, 내장된 `auth-error-handler` 미들웨어가 401 응답 시 토큰을 갱신하고 요청을 재시도합니다:

```typescript
import { HttpClient } from '@omnitron-dev/netron-browser';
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

// Refresh-then-retry on 401 (and surface 403 / 429):
client.use(createAuthErrorMiddleware({
  authClient:        auth,
  onSessionExpired:  () => location.assign('/sign-in?reason=expired'),
}));

// On sign-in success (an AuthResult from your authenticate call):
auth.setAuth(result);

// On sign-out:
await auth.logout();   // POSTs logoutConfig.endpoint if set, then clearAuth()
```

> 실제 클래스는 `AuthenticationClient`입니다 — `AuthManager`, `setTokens`, `clear()`는 존재하지 않습니다. `setAuth()` / `clearAuth()` / `logout()`과 `getToken()`을 사용합니다.

## 생성자 옵션 {#constructor-options}

`new AuthenticationClient(options: AuthOptions)` — 모든 필드는 선택 사항입니다:

| 옵션 | 기본값 | 참고 |
| ------ | ------- | ----- |
| `storage` | `new MemoryTokenStorage()` | `TokenStorage` 인스턴스(아래 참조). **기본 보안(Secure-by-default)** — localStorage가 아닌 메모리 사용. |
| `storageKey` | `'netron_auth_token'` | 편의 옵션: `storage`를 생략하고 `storageKey`를 설정하면 `LocalTokenStorage(storageKey)`가 생성됩니다 |
| `autoRefresh` | `true` | 만료 전에 갱신을 예약합니다 |
| `refreshThreshold` | `5 * 60_000` | `expiresAt` 기준 이 밀리초(ms) 전에 갱신합니다 |
| `autoAttach` | `true` | 발신 요청에 토큰을 첨부합니다 |
| `refreshConfig` | — | `{ endpoint, method?, headers?, buildBody? }` |
| `logoutConfig` | — | `{ endpoint, method?, headers?, includeToken? }` |
| `inactivityConfig` | `{ timeout: 30*60_000, events: ['click','keypress','mousemove'] }` | 유휴 상태 시 자동 로그아웃 |
| `crossTabSync` | `{ enabled: true, syncKey: 'netron_auth_sync' }` | 탭 간 로그인/로그아웃 동기화 |
| `transport` | — | 토큰 전송 전략(Bearer / Cookie / Hybrid — 아래 참조) |

## 저장소 백엔드 {#storage-backends}

`storage`는 문자열이 아니라 `TokenStorage` **인스턴스**를 받습니다.
`@omnitron-dev/netron-browser`에서 네 가지 구현체를 제공합니다:

| 클래스 | 유지 범위 | 사용 사례 |
| ----- | -------- | -------- |
| `MemoryTokenStorage` | 유지 안 됨(새로고침 시 초기화) | **기본값.** 최고 수준의 보안; 새로고침 시 사용자가 다시 인증합니다 |
| `LocalTokenStorage(key?)` | 탭 닫기 + 새로고침 | 장기 세션; 대부분의 앱에 적합 |
| `SessionTokenStorage(key?)` | 탭 닫기(탭별 유지) | "로그인 상태 유지 끄기" |
| `NoopTokenStorage` | — | 쿠키 모드 — 브라우저가 HttpOnly 쿠키를 보관하며 클라이언트 측에는 아무것도 저장하지 않습니다 |

```typescript
import { LocalTokenStorage, MemoryTokenStorage, NoopTokenStorage }
  from '@omnitron-dev/netron-browser';

new AuthenticationClient({ storage: new LocalTokenStorage('myapp:token') });
```

`TokenStorage` 인터페이스는 `getToken() / setToken() / removeToken() / hasToken()`과 범용 `getValue() / setValue() / removeValue()`로 구성됩니다(클라이언트는 토큰과 함께 직렬화된 컨텍스트를 저장합니다).

### 토큰 전송 방식 (Bearer / Cookie / Hybrid) {#token-transports-bearer--cookie--hybrid}

토큰을 서버로 전달하는 방식은 교체 가능한 `IClientTokenTransport`(T#176)로 추상화되어 있습니다. 다음 중 하나를 `transport`로 전달합니다:

| 전송 방식 | 전송 내용 | 용도 |
| --------- | ----- | --- |
| `BearerClientTokenTransport` | `Authorization: Bearer <token>` 헤더 (WS에서는 `?token=` 추가) | 기본 베어러 토큰 모델 |
| `CookieClientTokenTransport` | 전송 헤더 없음 — 브라우저가 HttpOnly 쿠키를 보내도록 `credentials: 'include'` 설정 | 쿠키 모드 인증 (`NoopTokenStorage`와 함께 사용) |
| `HybridClientTokenTransport` | 둘 다 사용 — 쿠키 자격 증명 + 베어러 헤더 | 마이그레이션 / 이중 모드 |

```typescript
import { AuthenticationClient, NoopTokenStorage } from '@omnitron-dev/netron-browser';
import { CookieClientTokenTransport } from '@omnitron-dev/netron-browser';

// HttpOnly-cookie auth: no client-side token, browser sends the cookie.
const auth = new AuthenticationClient({
  storage:   new NoopTokenStorage(),
  transport: new CookieClientTokenTransport(),
});
```

## 토큰 및 결과 형태 {#token--result-shapes}

인증 후 클라이언트에 `AuthResult`(서버의 authenticate 태스크가 반환하는 형태)를 전달합니다:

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

`setAuth(result)`는 `metadata.accessToken`에서 액세스 토큰을, `metadata.refreshToken`에서 리프레시 토큰을 읽고, 사전 갱신(proactive refresh)을 위해 `context.token.expiresAt`을 사용합니다. 전체 결과 객체 없이 토큰만 설정하려면 `setToken(token, context?)`을 사용합니다.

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

사전 갱신(`autoRefresh` + `refreshThreshold`)은 시계 오차(clock skew)와 느린 네트워크를 보완하며, 사후 대응 방식의 `auth-error-handler` 미들웨어는 요청 도중에 만료된 경우의 갱신을 처리합니다.

### 동시 요청 중복 제거 {#concurrent-request-deduplication}

`refreshToken()`은 공유되는 단일 `refreshPromise`를 통해 동시 호출을 하나로 병합합니다 — 여러 요청이 동시에 401을 받더라도 모두 엔드포인트를 호출하지 않고 하나의 갱신 호출을 공유합니다.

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

(런타임에는 `enableCrossTabSync()` / `disableCrossTabSync()`로 전환할 수 있습니다.) 탭 간 인증 동기화는 `storage` 이벤트를 사용하며, 별도의 다중 탭 WebSocket 리더 선출 기능과는 무관합니다.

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

제한 시간이 만료되면 클라이언트는 `'inactivity'` 이벤트를 발생시키고, `onInactivity`(지정된 경우)를 호출한 뒤 `clearAuth()`를 실행합니다. 앱에서 이에 반응하려면 다음과 같이 구독합니다:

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

## React 연동 {#react-integration}

netron-react의 `AuthProvider`는 인증 수명 주기를 감싸고 `useAuth()`를 제공합니다. 로그인은 프로바이더의 `onLogin` 핸들러를 통해 실행되며, 컴포넌트는 `login` / `logout`을 호출합니다(전체 프로바이더 API는 [netron-react 인증 섹션](./react.md#authentication)을 참조합니다):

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

`<AuthGuard>`는 인증된 경우 자식 요소를 렌더링하고, 그렇지 않으면 `fallback`을 렌더링합니다(`redirectTo`도 지정 가능). `<GuestGuard>`는 그 반대입니다. `<RoleGuard role="…">` / `<PermissionGuard permission="…">`는 RBAC 기반으로 접근을 제어합니다.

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

## 2FA를 포함한 로그인 흐름 {#sign-in-flow-with-2fa}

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

2단계 흐름을 사용하면 필요할 때까지 비밀번호 폼에 2FA 입력란을 노출하지 않을 수 있습니다. (React를 통해 구현할 때는 `useAuth().login(values)` 사용을 권장합니다 — 프로바이더의 `onLogin`을 실행하고 `setAuth`를 대신 호출해 줍니다.)

## WebAuthn / 패스키를 이용한 로그인 흐름 {#sign-in-flow-with-webauthn--passkey}

```typescript
const challenge  = await client.invoke('auth', 'getWebAuthnChallenge', [{ email }]);
const credential = await navigator.credentials.get({ publicKey: challenge });
const result     = await client.invoke('auth', 'verifyWebAuthn', [{ credential }]);
auth.setAuth(result);
```

클라이언트는 인증 출처를 구분하지 않습니다 — 어떤 방식을 사용하든 `setAuth`는 동일한 방식으로 결과를 저장합니다.

## 프로그래밍 방식의 토큰 접근 (고급) {#programmatic-token-access-advanced}

```typescript
const token   = auth.getToken();              // string | undefined (synchronous)
const isAuth  = auth.isAuthenticated();
const context = auth.getContext();            // AuthContext | undefined (userId, roles, …)
const session = auth.getSessionMetadata();    // { sessionId, loginTime, … } | undefined
const headers = auth.getAuthHeaders();        // e.g. { Authorization: 'Bearer …' }
```

RPC 클라이언트 외부에서 직접 `fetch` 호출을 수행할 때 유용합니다(파일 업로드, 서드파티 SDK 등) — `getAuthHeaders()`의 반환값을 요청 헤더에 병합합니다.

## 커스텀 갱신 {#custom-refresh}

`refreshConfig`는 갱신 요청의 형식을 지정합니다 — 갱신 요청이 단순 `POST { refreshToken }` 형태가 아닐 때는 `buildBody` / `headers` / `method`를 사용합니다:

```typescript
new AuthenticationClient({
  refreshConfig: {
    endpoint:  '/auth/refresh',
    method:    'POST',
    headers:   { 'X-CSRF-Token': readCsrfCookie() },
    buildBody: (refreshToken) => JSON.stringify({ refreshToken }),
  },
});
```

## 보안 고려 사항 {#security-considerations}

- **기본 저장소는 메모리입니다** — 기본 보안(secure-by-default) 설계입니다. 새로고침 후에도 유지가 필요한 경우에만 `LocalTokenStorage`를 선택하고, localStorage에 저장된 토큰은 동일 출처(origin)의 모든 스크립트에서 접근 가능함(XSS = 토큰 탈취)을 인지해야 합니다.
- **HttpOnly 쿠키**는 XSS로부터 안전하지만 CSRF 방어가 필요합니다 — `CookieClientTokenTransport` + `NoopTokenStorage`와 `csrf` 미들웨어(`createCsrfMiddleware`)를 함께 사용합니다. 하나의 모델을 선택해 일관되게 유지합니다.
- **토큰을 로그에 기록하지 않습니다.** `debug` 레벨에서도 기록해서는 안 됩니다.
- **비활성 타임아웃**은 공용/공유 컴퓨터에서 중요합니다 — 기본값은 30분이며, 관리자 화면에서는 짧게 유지합니다.
- **토큰 순환(rotation) 훅**(`auth.on('token-refreshed', …)`)을 사용하면 보안 대시보드에 세션 순환 이력을 표시할 수 있습니다.

## 모범 사례 {#best-practices}

- **앱당 하나의 `AuthenticationClient`**를 두고, RPC 호출이 발생하기 전에 연결합니다.
- **전송 클라이언트에 연결**(`new HttpClient({ url, auth })`)하여 토큰이 자동으로 전달되도록 하고, 401 응답 시 갱신을 위해 `createAuthErrorMiddleware`를 추가합니다.
- **실제 `expiresAt` 값을 사용**하여(결과 객체의 `context.token.expiresAt`을 통해) 주기마다 한 번씩 요청이 실패한 뒤에 갱신되는 대신 `autoRefresh`가 사전에 동작하도록 합니다.
- 사용하지 말아야 할 특별한 이유가 없다면 **`crossTabSync: { enabled: true }`를 활성화**합니다.

## 안티패턴 {#anti-patterns}

- **쿠키와 localStorage 양쪽에 모두 토큰을 저장하는 행위.** 하나의 전송 모델을 선택해야 하며, 혼합해서 사용하면 갱신/초기화 버그가 발생합니다.
- **`AuthManager` / `setTokens`를 찾으려는 시도.** 해당 API는 존재하지 않습니다 — `AuthenticationClient`와 `setAuth` / `clearAuth`를 사용해야 합니다.

## 함께 보기 {#see-also}

- [netron-react 인증](./react.md#authentication) — React 프로바이더 및 가드
- [미들웨어](./middleware.md) — `createAuthMiddleware`, `createAuthErrorMiddleware`, `createCsrfMiddleware`
- [쿠키 모드 인증](../../auth/index.md) — 폐쇄형 플랫폼 쿠키 모델
