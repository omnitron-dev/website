---
sidebar_position: 8
id: "ko/frontend/netron/multi-backend"
slug: "/ko/docs/frontend/netron/multi-backend"
title: "멀티 백엔드"
description: "하나의 프론트엔드, 여러 Netron 서버 — 라우팅, 훅, 컴포넌트."
locale: "ko"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "d56c856310254e5c"
---

# 멀티 백엔드 {#multi-backend}

애플리케이션이 여러 Netron 백엔드와 통신하는 경우 — 팬아웃(fan-out) 아키텍처에서 흔히 볼 수 있는 형태입니다 — 모든 백엔드용 클라이언트를 생성하여 `MultiBackendProvider`에 전달합니다.

예제를 살펴보기 전에 이 클라이언트의 형태에서 비롯되는 두 가지 사항을 알아두면 좋습니다. 첫째, 백엔드들은 호스트 이름마다 클라이언트를 따로 두는 것이 아니라 **경로로 구분된 하나의 `baseUrl`** 뒤에 위치합니다(예: `/auth`, `/media`, `/streams`를 하위에 둔 게이트웨이). 둘째, 프로바이더는 클라이언트를 직접 생성하지 않고 사용자가 생성한 클라이언트를 전달받습니다. 덕분에 동일한 클라이언트를 두 번째 설정 없이 React 외부(워커, SSR 패스, 테스트)에서도 그대로 사용할 수 있습니다.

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

function App({ workspaceRevision }: { workspaceRevision: string }) {
  return (
    <MultiBackendProvider
      client={client}
      autoConnect
      cacheScope={workspaceRevision}
      cacheOptions={{ maxConcurrent: 16, maxQueued: 256 }}
    >
      <Outlet />
    </MultiBackendProvider>
  );
}
```

문자열 패턴은 glob이 아니라 **접두사(prefix)**로 일치 여부를 판단합니다. 자세한 내용은 [라우팅 패턴](#routing-patterns)을 참고하세요. 일치하는 패턴이 없는 호출은 예외를 발생시키지 않고 `defaultBackend`로 전달됩니다.

## 기본 백엔드 {#default-backend}

`defaultBackend`는 라우팅되지 않은 모든 요청이 도달하는 곳이며, 실제로는 필수 항목입니다. 이를 지정하지 않으면 설정의 첫 번째 백엔드가 사용되므로 폴백 동작이 키 순서에 의존하게 됩니다.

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

일치하지 않는 모든 항목은 `defaultBackend`로 라우팅됩니다. 대부분의 서비스가 하나의 백엔드에 있고 일부 서비스만 별도로 분리된 경우에 유용합니다.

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

`useBackendService(backend, service)`는 특정 백엔드를 명시적으로 지정하며, 라우터의 패턴 매칭을 우회합니다. `useBackend` 또는 `useBackendService`에 `autoConnect: true`를 전달했을 때 해당 백엔드에 이미 연결 거부 오류(`backendState?.error`)가 기록되어 있다면, 무한 재연결 루프를 방지하기 위해 자동 연결이 중단됩니다. 연결 거부 이후 다시 시도하려면 명시적으로 `connect()`를 호출해야 합니다.

## 라우팅된 `useService` {#routed-useservice}

라우팅된 형태를 사용하면 라우터가 서비스 이름으로부터 백엔드를 확인합니다.

```tsx
import { useService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const users = useService<UserService>('users');
  const { data } = users.getUser.useQuery([userId]);
}
```

라우터 기반 형태를 사용하는 것을 권장합니다. 컴포넌트가 서비스가 어느 백엔드에 있는지 알 필요가 없으며, 라우팅 설정이 곧 계약 역할을 하기 때문입니다.

## 백엔드별 훅 {#per-backend-hooks}

| 훅 | 용도 |
| ---- | ------- |
| `useBackend(name)` | 이름으로 타입이 지정된 백엔드 클라이언트를 가져옵니다 |
| `useBackendConnectionState(name)` | 백엔드별 연결 상태 |
| `useBackendService(backend, service)` | 특정 백엔드에서 타입이 지정된 서비스를 가져옵니다 |
| `useBackendQuery(backend, query)` | 특정 백엔드에 대한 쿼리 |
| `useBackendMutation(backend, mutation)` | 특정 백엔드에 대한 뮤테이션 |
| `useAllBackendsConnected()` | 모든 백엔드가 연결된 경우에만 true |
| `useAnyBackendConnected()` | 하나 이상 연결된 경우에만 true |
| `useMultiBackendContext()` | 전체 컨텍스트 값 (고급) |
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

프로바이더 내의 모든 백엔드를 확인하려면 `RequireAllBackends` 또는 `RequireAnyBackend`를 사용합니다. 이름으로 지정한 일부 백엔드만 확인하려면 `MultiBackendConnectionAware`에 `backends`와 `requireAll`을 전달하세요. 연결이 끊긴 경우의 폴백(fallback)을 함께 제공하면, 선택한 조건이 충족될 때 자식 요소가 렌더링됩니다.

## 백엔드별 인증 {#per-backend-auth}

백엔드의 `auth`는 이미 생성한 `AuthenticationClient` 또는 클라이언트가 인증 객체를 생성할 수 있도록 하는 `AuthOptions`를 받습니다.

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

백엔드를 비인증 상태로 두려면 `auth`를 생략해야 하며, `auth: false`와 같은 옵션은 없습니다.

백엔드들이 동일한 자격 증명을 수락하는 경우에만 `AuthenticationClient`를 공유하세요. 서로 다른 신원(identity)에는 별도의 클라이언트를 할당해야 합니다. 위 예제는 토큰을 메모리에 유지합니다. 애플리케이션에서 브라우저 영속성(persistence)이 필요한 경우에는 명시적인 `LocalTokenStorage` 어댑터를 사용하세요.

## 헬스 체크 {#health-checks}

클라이언트 하위의 레이어인 `BackendPool`은 `enableHealthChecks`(기본값 비활성) 및 `healthCheckInterval`(30초) 설정을 통해 백엔드를 폴링할 수 있습니다. 이를 통해 얻는 것은 **라우팅 전환이 아니라 관측 가능성(observability)**입니다.

라이브러리 내부의 어떤 코드도 이 결과 플래그를 읽지 않습니다. `invoke(backend, service, method)`는 호출자로부터 백엔드 이름을 직접 받으므로, 헬스 체크 결과에 따라 변경될 라우팅 결정 자체가 존재하지 않습니다. 이 결과를 사용하는 곳은 공개 API인 `getHealthyBackends()` / `getUnhealthyBackends()`뿐이며, 이는 상태 표시기를 구현하거나 직접 장애 조치(failover)를 구축할 때 유용합니다.

따라서 `failover` 맵, `onUnhealthy` 정책, 요청 큐는 제공되지 않습니다. 다운된 백엔드로의 호출은 다른 일반 호출과 마찬가지로 실패합니다.

:::note{title="서버에서는 같은 옵션이 다른 의미를 가집니다"}
`@omnitron-dev/titan`의 멀티 백엔드는 실제로 헬스 상태를 기준으로 라우팅을 수행합니다. 비정상(unhealthy)으로 표시된 백엔드를 건너뛰며 서킷 브레이커도 갖추고 있습니다. 동일한 모노레포 내 두 패키지가 같은 옵션 이름을 사용하지만, 브라우저용 패키지에서는 아무런 결정도 내리지 않습니다.
:::

## 공유 캐시 {#shared-cache}

프로바이더의 쿼리 엔진은 모든 백엔드에서 공유되는 단일 `QueryCache`를 소유하며, 이는 `cacheOptions`(`QueryLimits`를 확장하여 `maxConcurrent` 기본값 `16`, `maxQueued` 기본값 `256`을 갖는 `MultiBackendQueryEngineConfig`)로 제한됩니다. 캐시 키로 항목을 구분하므로, 동일한 서비스 이름이 둘 이상의 백엔드에 존재하는 경우 키에 백엔드를 포함하세요(예: `['auth', 'users', 'getUser', 'u_42']`).

`MultiBackendProvider`는 `client.onQueryScopeChange`를 구독하여(설정된 `AuthenticationClient` 인스턴스와 백엔드 설정 변경을 감시함) 동작하며, 테넌트, 조직, 권한 리비전 등 애플리케이션 수준 경계를 위한 명시적 `cacheScope?: string | number` prop도 받을 수 있습니다(토큰은 절대 전달하지 마세요). 인증 스코프나 `cacheScope` 중 하나가 변경되면 프로바이더는 트랜스포트 연결을 끊거나 다시 열지 않고 새로운 `MultiBackendQueryEngine`을 생성합니다(`pendingConnections`와 트랜스포트 소유권은 엄격하게 `client`에 바인딩된 상태를 유지합니다).

교차 백엔드 무효화 — 브리지된 클라이언트가 공유 캐시 전반에 걸쳐 무효화를 수행합니다.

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

## 백엔드 풀 (React 없이 사용) {#backend-pool-no-react}

바닐라 JS / 웹 워커 / SSR 환경에서는 다음과 같이 사용합니다.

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

라우팅이 아니라 이름으로 백엔드에 접근하려면 `client.backend('media')`를 호출하여 해당 `BackendClient`를 가져옵니다. 그 아래 레이어인 `BackendPool`은 자체 라우팅 기능이 없는 순수 레지스트리(`get(name)`, `connect(name)`, `connectAll()`)입니다.

`MultiBackendProvider`도 이와 동일한 클라이언트를 받습니다. 라우팅 로직은 클라이언트에 있고, 프로바이더는 React 구독 연결 코드만 추가합니다. 이러한 분리 덕분에 위 클라이언트는 워커나 SSR 패스에서도 변경 없이 그대로 동작합니다.

## 라우팅 패턴 {#routing-patterns}

glob이 아닙니다. 문자열 패턴은 **접두사(prefix)**(또는 정확한 일치)로 매칭되며, 더 복잡한 표현이 필요한 경우 `RegExp`를 사용합니다. 패턴은 배열 순서대로 평가되며 가장 먼저 일치하는 패턴이 선택됩니다. 패턴의 길이는 영향을 미치지 않습니다.

| 패턴 | 일치함 | 일치하지 않음 |
| ------- | ------- | -------------- |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | 해당 이름과 정확히 일치하거나 해당 이름으로 시작하는 모든 항목 | — |

여기서 `'users.*'`, `'*.public'`, `'**'`는 일반 문자열로 취급됩니다. `*`에는 특별한 의미가 없으므로 `'users.*'`는 말 그대로 `users.*…`로 시작하는 이름의 서비스에만 일치합니다. "그 외 모든 항목"을 처리하려면 폴백인 `defaultBackend`를 설정하세요. 명시적 매핑과 패턴 중 일치하는 것이 없을 때마다 적용됩니다.

확인 순서: `routing.services`(정확히 일치하며 무조건 우선함) → `routing.patterns`(배열 순서대로) → `defaultBackend`.

함수 형태는 지원되지 않습니다. `routing`은 `services`와 `patterns`만 받으며, 접두사로 표현할 수 없는 패턴이 필요할 때는 `RegExp` 패턴을 사용합니다.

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

`@omnitron-dev/prism/netron`은 Prism의 UI 및 인증 가드 컴포넌트와 함께 단일 임포트 진입점을 제공하기 위해 `@omnitron-dev/netron-react`의 `MultiBackendProvider`를(`createMultiBackendClient`, `QueryCapacityError`, `QueryLimits` 및 Netron 훅들과 함께) 그대로 다시 내보냅니다(re-export).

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

이는 `@omnitron-dev/netron-react`의 `MultiBackendProvider`와 동작이 완전히 동일한 패스스루(pass-through) 재내보내기입니다. Prism 테마 및 설정을 사용하려면 `<PrismProvider>`를 별도로 마운트하세요.

## 모범 사례 {#best-practices}

- **앱당 하나의 `MultiBackendProvider`만** 루트에 마운트합니다.
- **라우팅 설정을 계약으로 삼으세요.** 컴포넌트가 어느 백엔드를 호출하는지 알 필요가 없어야 합니다.
- **백엔드 경계를 논리적 관심사에 맞추세요.** 임의로 나누지 말고, 확장성, 소유권 또는 수명 주기가 실제로 다를 때만 분리하세요.
- 팬아웃 아키텍처에서는 여러 백엔드에 걸쳐 **`AuthenticationClient`를 공유**하세요.
- 특정 백엔드의 연결이 반드시 필요한 라우트에는 **`RequireBackendConnection`**을 사용하세요. 알 수 없는 로딩 상태보다 빠른 실패(fail-fast) UX가 낫습니다.
- **백엔드 다운 상황은 대응 가능한 지점에서 처리하세요.** 클라이언트는 비정상 백엔드로부터 자동으로 다른 곳으로 재라우팅하지 않으므로, 특정 백엔드가 중단되어도 동작해야 하는 컴포넌트는 자체 폴백을 갖춰야 합니다.

## 안티패턴 {#anti-patterns}

- **라우트별 `MultiBackendProvider` 배치.** 연결 공유와 캐시를 잃게 되며, 라우트가 바뀔 때마다 재연결이 발생합니다.
- 팬아웃 아키텍처에서 **백엔드별 `AuthenticationClient` 생성.** 인스턴스가 여러 개 생기고 토큰이 어긋나며 로그아웃이 전파되지 않습니다.
- **포괄(catch-all) 패턴 작성.** 이를 작성할 수 있는 glob 문법은 없으며, `defaultBackend`가 이미 그 폴백 역할을 합니다.
- **컴포넌트에 백엔드 이름 하드코딩.** 컴포넌트가 트랜스포트에 종속되지 않도록 라우팅된 `useService`를 사용하세요.

## 함께 보기 {#see-also}

- [netron-react](./react.md) — 단일 백엔드용 동등 기능
- [인증 관리자](./auth.md) — 백엔드 간 공유 인증
- [캐싱](./caching.md) — 백엔드 간 공유 캐시
- [트랜스포트](./transports.md) — 백엔드별 트랜스포트
