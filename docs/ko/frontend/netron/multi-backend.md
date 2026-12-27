---
sidebar_position: 8
id: "ko/frontend/netron/multi-backend"
slug: "/ko/docs/frontend/netron/multi-backend"
title: "멀티 백엔드"
description: "하나의 프론트엔드와 여러 Netron 서버 — 라우팅, 훅, 컴포넌트."
locale: "ko"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "afb47bc04ce00130"
---

# 멀티 백엔드 {#multi-backend}

애플리케이션이 여러 Netron 백엔드와 통신할 때 — 팬아웃(fan-out) 아키텍처에서 흔한 구조입니다 — 모든 백엔드용 클라이언트를 생성해 `MultiBackendProvider`에 전달합니다.

해당 클라이언트의 구조에서 비롯되는 두 가지 사항은 예제를 살펴보기 전에 미리 알아두는 것이 좋습니다. 백엔드는 호스트네임마다 클라이언트를 두는 방식이 아니라, **경로로 구분된 하나의 `baseUrl`** 뒤에 위치합니다(예: `/auth`, `/media`, `/streams`를 하위에 둔 게이트웨이). 또한 프로바이더는 클라이언트를 직접 생성하지 않고 사용자가 생성한 클라이언트를 전달받습니다. 덕분에 동일한 클라이언트를 별도 설정 없이 React 외부(워커, SSR 패스, 테스트)에서도 그대로 사용할 수 있습니다.

## 설정 {#setup}

```tsx
import { createMultiBackendClient } from '@omnitron-dev/netron-browser';
import { MultiBackendProvider, useBackendService }
  from '@omnitron-dev/netron-react';

const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:    { path: '/auth' },
    media:   { path: '/media' },
    streams: { path: '/streams', transport: 'websocket' },
    reports: { path: '/reports', transport: 'http' },
  },
  defaultBackend: 'auth',
  routing: {
    services: { objects: 'media', transforms: 'media' },
    patterns: [
      { pattern: 'users',    backend: 'auth' },
      { pattern: 'sessions', backend: 'auth' },
      { pattern: /^events\./, backend: 'streams' },
    ],
  },
});

function App() {
  return (
    <MultiBackendProvider client={client} autoConnect>
      <Outlet />
    </MultiBackendProvider>
  );
}
```

문자열 패턴은 glob이 아닌 **접두사(prefix)**로 일치 여부를 판단합니다 — [라우팅 패턴](#routing-patterns)을 참고하세요. 어떤 패턴과도 일치하지 않는 호출은 예외를 던지지 않고 `defaultBackend`로 전달됩니다.

## 기본 백엔드 {#default-backend}

`defaultBackend`는 라우팅되지 않은 모든 호출이 도달하는 대상이며, 실제로는 필수에 가깝습니다 — 지정하지 않으면 설정의 첫 번째 백엔드가 사용되므로 폴백이 키 순서에 의존하게 됩니다.

```tsx
const client = createMultiBackendClient({
  baseUrl: '/api',
  backends: {
    main:  { path: '/main' },
    media: { path: '/media' },
  },
  defaultBackend: 'main',
  routing: { services: { objects: 'media' } },
});
```

일치하는 항목이 없는 요청은 모두 `defaultBackend`로 라우팅됩니다. 대부분의 서비스가 하나의 백엔드에 있고 일부만 분리된 경우에 유용합니다.

## 백엔드별 서비스 훅 {#per-backend-service-hooks}

```tsx
import { useBackendService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  const users = useBackendService<UserService>('auth', 'users');
  const { data } = users.getUser.useQuery([userId]);
  return data ? <div>{data.email}</div> : null;
}

function MediaPreview({ id }: { id: string }) {
  const media = useBackendService<MediaService>('media', 'objects');
  const { data } = media.getMetadata.useQuery([id]);
  return data ? <img src={data.thumbnailUrl} /> : null;
}
```

`useBackendService(backend, service)`는 백엔드를 명시적으로 지정하며, 라우터의 패턴 매칭을 우회합니다.

## 라우팅 기반 `useService` {#routed-useservice}

라우팅 기반 형태를 사용하면 라우터가 서비스 이름에서 백엔드를 해석합니다:

```tsx
import { useService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const users = useService<UserService>('users');
  const { data } = users.getUser.useQuery([userId]);
}
```

라우터 기반 형태를 권장합니다 — 컴포넌트가 서비스가 어느 백엔드에 있는지 알 필요가 없으며, 라우팅 설정이 곧 계약이 됩니다.

## 백엔드별 훅 {#per-backend-hooks}

| 훅 | 용도 |
| ---- | ------- |
| `useBackend(name)` | 이름으로 타입이 지정된 백엔드 클라이언트 조회 |
| `useBackendConnectionState(name)` | 백엔드별 연결 상태 |
| `useBackendService(backend, service)` | 특정 백엔드에서 타입이 지정된 서비스 조회 |
| `useBackendQuery(backend, query)` | 특정 백엔드에 대한 쿼리 |
| `useBackendMutation(backend, mutation)` | 특정 백엔드에 대한 뮤테이션 |
| `useAllBackendsConnected()` | 모든 백엔드가 연결된 경우에만 true |
| `useAnyBackendConnected()` | 하나 이상의 백엔드가 연결된 경우 true |
| `useMultiBackendContext()` | 전체 컨텍스트 값(고급) |
| `useMultiBackendConnectionState()` | 모든 백엔드의 연결 상태 |

## 연결 상태 인식 렌더링 {#connection-aware-rendering}

```tsx
import {
  BackendConnectionAware, BackendStatus, MultiBackendConnectionAware, RequireBackendConnection,
} from '@omnitron-dev/netron-react';

function Operations() {
  return (
    <>
      <RequireBackendConnection backend="media" fallback={<MediaOffline />}>
        <UploadForm />
      </RequireBackendConnection>
      <BackendConnectionAware backend="reports" connecting={<Spinner />}
        disconnected={<OfflineBanner />} error={(cause, retry) => <ErrorCard error={cause} onRetry={retry} />}>
        <Reports />
      </BackendConnectionAware>
      <MultiBackendConnectionAware backends={['auth', 'media']} requireAll disconnected={<OfflineBanner />}>
        <Dashboard />
      </MultiBackendConnectionAware>
      <MultiBackendConnectionAware backends={['auth-primary', 'auth-backup']} requireAll={false} disconnected={<OfflineBanner />}>
        <SignInButton />
      </MultiBackendConnectionAware>
      <BackendStatus backend="streams" showError />
    </>
  );
}
```

프로바이더의 모든 백엔드를 확인하려면 `RequireAllBackends` 또는 `RequireAnyBackend`를 사용하세요. 이름이 지정된 일부 백엔드만 확인하려면 `MultiBackendConnectionAware`에 `backends`와 `requireAll`을 전달합니다. 연결 해제 시의 폴백(fallback)을 제공하면 선택한 조건이 충족되었을 때 자식 컴포넌트가 렌더링됩니다.

## 백엔드별 인증 {#per-backend-auth}

백엔드의 `auth`에는 이미 생성한 `AuthenticationClient` 또는 클라이언트가 인증 클라이언트를 생성할 때 사용할 `AuthOptions`를 전달합니다:

```tsx
import { AuthenticationClient, createMultiBackendClient } from '@omnitron-dev/netron-browser';

const jwtAuth = new AuthenticationClient();

const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:   { path: '/auth',   auth: jwtAuth },
    public: { path: '/public' },          // omit `auth` — no credentials sent
  },
  defaultBackend: 'auth',
});
```

백엔드를 비인증 상태로 두려면 `auth`를 생략해야 하며, `auth: false` 옵션은 없습니다.

동일한 자격 증명을 수락하는 백엔드 간에만 `AuthenticationClient`를 공유하고, 서로 다른 ID에는 별도의 클라이언트를 할당하세요. 이 예제에서는 토큰을 메모리에 유지합니다. 애플리케이션에서 브라우저 영속성이 필요한 경우 명시적인 `LocalTokenStorage` 어댑터를 사용하세요.

## 헬스 체크 {#health-checks}

클라이언트 하위의 레이어인 `BackendPool`은 백엔드를 폴링할 수 있습니다: `enableHealthChecks`(기본값은 꺼짐) 및 `healthCheckInterval`(30초). 이 기능이 제공하는 것은 **전환(switching)이 아니라 관측 가능성(observability)**입니다.

라이브러리 내부의 어떤 코드도 결과 플래그를 읽지 않습니다: `invoke(backend, service, method)`는 호출자로부터 백엔드 이름을 전달받기 때문에, 헬스 체크 결과로 바뀔 라우팅 결정 자체가 존재하지 않습니다. 이를 소비하는 유일한 공개 API는 `getHealthyBackends()` / `getUnhealthyBackends()`이며, 상태 표시기를 구현하거나 직접 페일오버(failover)를 구축할 때 유용합니다.

따라서 `failover` 맵이나 `onUnhealthy` 정책, 요청 큐는 존재하지 않습니다. 중단된 백엔드에 대한 호출은 다른 일반 호출과 마찬가지로 실패합니다.

:::note{title="서버에서는 동일한 옵션이 다른 의미를 가집니다"}
`@omnitron-dev/titan`의 멀티 백엔드는 실제로 헬스 상태를 기반으로 라우팅합니다 — 비정상(unhealthy)으로 표시된 백엔드를 건너뛰며 서킷 브레이커를 갖추고 있습니다. 같은 모노레포 안의 두 패키지가 옵션 이름은 같지만, 브라우저 패키지에서는 아무것도 결정하지 않습니다.
:::

## 공유 캐시 {#shared-cache}

프로바이더의 쿼리 엔진은 모든 백엔드에서 공유되는 단일 QueryCache를 소유합니다. 캐시 키로 항목을 구분하므로, 동일한 서비스 이름이 둘 이상의 백엔드에 존재하는 경우 키에 백엔드를 인코딩하세요(예: `['auth', 'users', 'getUser', 'u_42']`).

교차 백엔드 무효화 — 브리지된 클라이언트는 공유 캐시 전반에 걸쳐 무효화를 수행합니다:

```tsx
import { useNetronClient } from '@omnitron-dev/netron-react';

function CacheManager() {
  const client = useNetronClient();
  return (
    <Button onClick={() => client.invalidateQueries({ queryKey: ['users'] })}>
      Refresh users everywhere
    </Button>
  );
}
```

## 백엔드 풀 (React 미사용) {#backend-pool-no-react}

바닐라 JS / 웹 워커 / SSR 환경용:

```typescript
import { createMultiBackendClient } from '@omnitron-dev/netron-browser';

// One gateway, several backends behind it — the model is a shared origin
// with a path per backend, not a client per host. That is what makes one
// auth client, one middleware chain and one set of shared options apply
// across all of them.
const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:    { path: '/auth' },
    media:   { path: '/media' },
    streams: { path: '/streams', transport: 'websocket' },
  },
  defaultBackend: 'auth',
  routing: {
    // Explicit mappings win over patterns.
    services: { objects: 'media' },
    // A string pattern is a PREFIX, not a glob — 'users' matches
    // `users`, `users.admin`, `usersLegacy`. Use a RegExp when you need
    // more than that.
    patterns: [
      { pattern: 'users',        backend: 'auth' },
      { pattern: /^events\./,    backend: 'streams' },
    ],
  },
});

const users = client.service<UserService>('users');
const user = await users.getUser('u_42');   // routed to 'auth'
```

라우팅 대신 이름으로 백엔드에 접근하려면 `client.backend('media')`가 해당 `BackendClient`를 반환합니다. 하위 레이어인 `BackendPool`은 자체 라우팅 기능 없이 `get(name)`, `connect(name)`, `connectAll()`을 제공하는 레지스트리 역할만 수행합니다.

`MultiBackendProvider`는 이와 동일한 클라이언트를 받습니다 — 라우팅은 클라이언트 내부에 존재하고, 프로바이더는 React 구독 연결부만 추가합니다. 이러한 분리 덕분에 위 클라이언트는 워커나 SSR 패스에서도 변경 없이 그대로 동작합니다.

## 라우팅 패턴 {#routing-patterns}

glob이 아닙니다. 문자열 패턴은 **접두사(prefix)**로(또는 정확히) 일치 여부를 판단하며, 더 복잡한 표현이 필요하면 `RegExp`를 사용합니다. 패턴은 배열 순서대로 시도되며 첫 번째 일치 항목이 선택됩니다 — 길이는 영향을 주지 않습니다.

| 패턴 | 일치함 | 일치하지 않음 |
| ------- | ------- | -------------- |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | 해당 이름과 정확히 일치하거나 그 이름으로 시작하는 모든 항목 | — |

여기서 `'users.*'`, `'*.public'`, `'**'`는 모두 일반 문자열입니다: `*`는 특별한 의미가 없으므로 `'users.*'`는 문자 그대로 `users.*…`라는 이름의 서비스와만 일치합니다. "그 외 모든 항목"을 처리하려면 `defaultBackend`를 설정하세요 — 이것이 폴백이며, 명시적 매핑과 패턴이 모두 일치하지 않을 때마다 적용됩니다.

해석 순서: `routing.services`(정확한 일치, 무조건 우선) → `routing.patterns`(순서대로) → `defaultBackend`.

함수 형태는 지원하지 않습니다: `routing`은 `services`와 `patterns`를 받으며, 접두사로 표현할 수 없는 패턴에는 `RegExp` 패턴을 탈출구(escape hatch)로 사용합니다.

```typescript
routing: {
  patterns: [
    { pattern: /^Auth/,  backend: 'auth' },
    { pattern: /^Media/, backend: 'media' },
  ],
},
defaultBackend: 'default',
```

## Prism 통합 {#prism-integration}

Prism은 추가 기본값(테마, 설정 스토어 훅, 스낵바 호스트)과 함께 `MultiBackendProvider`를 다시 내보냅니다(re-export):

```tsx
import { createMultiBackendClient, MultiBackendProvider }
  from '@omnitron-dev/prism/netron';

const client = createMultiBackendClient({
  baseUrl:        '',
  backends: {
    main:    { path: '/api/main' },
    storage: { path: '/api/storage' },
  },
  defaultBackend: 'main',
});

<MultiBackendProvider client={client} autoConnect>
  <Outlet />
</MultiBackendProvider>
```

이미 Prism을 사용하는 앱이라면 Prism 버전을 사용하는 것이 좋습니다 — Prism 컨텍스트에 자동으로 연결됩니다.

## 모범 사례 {#best-practices}

- **앱당 하나의 `MultiBackendProvider`**를 루트에 마운트합니다.
- **라우팅 설정이 곧 계약입니다.** 컴포넌트는 어느 백엔드로 요청이 가는지 알 필요가 없어야 합니다.
- **백엔드 경계를 논리적 관심사에 맞춥니다.** 임의로 분리하지 말고, 확장성 / 소유권 / 수명 주기가 실제로 다를 때만 분리합니다.
- 팬아웃 아키텍처에서는 백엔드 전반에 걸쳐 **`AuthenticationClient`를 공유**합니다.
- 특정 백엔드의 연결이 필요한 라우트에는 **`RequireBackendConnection`**을 사용합니다 — 빠른 실패(fail-fast) UX가 알 수 없는 로딩 상태보다 낫습니다.
- **백엔드 중단은 조치를 취할 수 있는 위치에서 처리합니다.** 클라이언트는 비정상 백엔드에서 다른 곳으로 재라우팅하지 않으므로, 특정 백엔드가 중단되어도 계속 동작해야 하는 컴포넌트는 자체 폴백을 갖추어야 합니다.

## 안티패턴 {#anti-patterns}

- **라우트별 `MultiBackendProvider`.** 연결 공유와 캐시를 잃게 되며, 라우트가 바뀔 때마다 다시 연결합니다.
- 팬아웃 아키텍처에서의 **백엔드별 `AuthenticationClient`.** 여러 인스턴스가 생성되어 토큰이 어긋나고, 로그아웃이 전파되지 않습니다.
- **포괄(catch-all) 패턴.** 이를 작성할 glob 문법이 없으며, `defaultBackend`가 이미 폴백 역할을 합니다.
- **컴포넌트에 백엔드 이름을 하드코딩하는 행위.** 컴포넌트가 전송 계층에 종속되지 않도록(transport-agnostic) 라우팅 기반 `useService`를 사용하세요.

## 함께 보기 {#see-also}

- [netron-react](./react.md) — 단일 백엔드용 동등 기능
- [인증 관리자](./auth.md) — 백엔드 간 공유 인증
- [캐싱](./caching.md) — 백엔드 간 공유 캐시
- [전송 계층](./transports.md) — 백엔드별 전송 계층
