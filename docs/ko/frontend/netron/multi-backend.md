---
sidebar_position: 8
id: "ko/frontend/netron/multi-backend"
slug: "/ko/docs/frontend/netron/multi-backend"
title: "멀티 백엔드"
description: "하나의 프론트엔드에서 여러 Netron 서버를 다루기 위한 라우팅, 훅, 컴포넌트 안내입니다."
locale: "ko"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "c4bcf2ed3f196b59"
---

# 멀티 백엔드 {#multi-backend}

애플리케이션이 여러 Netron 백엔드와 통신할 때(팬아웃 아키텍처에서 일반적입니다) 모든 백엔드를 위한 클라이언트를 생성해 `MultiBackendProvider`에 전달합니다.

예제를 살펴보기 전에, 이 클라이언트의 구조에서 비롯되는 두 가지 특징을 먼저 알아두는 것이 좋습니다. 백엔드들은 **하나의 `baseUrl` 아래 경로로 구분되어** 위치합니다. 즉, 호스트명마다 클라이언트를 따로 두는 것이 아니라 하나의 게이트웨이 아래에 `/auth`, `/media`, `/streams` 등이 놓이는 형태입니다. 또한 프로바이더는 클라이언트를 직접 생성하지 않고 개발자가 만든 클라이언트를 전달받아 사용합니다. 덕분에 동일한 클라이언트를 별도 설정 없이 React 외부(워커, SSR 패스, 테스트)에서도 그대로 사용할 수 있습니다.

## 설정 {#setup}

```tsx
import {
  createMultiBackendClient,
  type MultiBackendClientEvent,
} from '@omnitron-dev/netron-browser/client/multi-backend';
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

문자열 패턴은 글롭(glob)이 아니라 **접두사(prefix)** 기준으로 매칭됩니다. 자세한 내용은 [라우팅 패턴](#routing-patterns)을 참고하세요. 어떤 패턴과도 일치하지 않는 호출은 `defaultBackend`로 전달되며, 예외를 던지지 않습니다.

## 기본 백엔드 {#default-backend}

`defaultBackend`는 라우팅되지 않은 모든 요청이 도착하는 곳이며, 실제로는 사실상 필수입니다. 이를 지정하지 않으면 설정에 나열된 첫 번째 백엔드가 사용되므로 폴백 동작이 키 순서에 의존하게 됩니다.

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

일치하는 항목이 없는 호출은 모두 `defaultBackend`로 라우팅됩니다. 대부분의 서비스가 하나의 백엔드에 있고 일부 서비스만 분리된 경우에 유용합니다.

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

`useBackendService(backend, service)`는 특정 백엔드를 명시적으로 지정하며, 라우터의 패턴 매칭을 우회합니다. `useBackend` 또는 `useBackendService`에 `autoConnect: true`를 전달했을 때 해당 백엔드에 이미 연결 거부 오류(`backendState?.error`)가 기록되어 있으면 자동 연결이 중단되어 무한 재연결 루프를 방지합니다. 연결 거부 이후 다시 시도하려면 명시적으로 `connect()`를 호출하세요.

## 라우팅된 `useService` {#routed-useservice}

`useService`는 단일 백엔드 `<NetronProvider>` 컨텍스트를 대상으로 하므로, `<MultiBackendProvider>` 내부에서 호출하면 `MultiBackendQueryEngine`이 `invoke()`를 노출하지 않아 실패합니다. `<MultiBackendProvider>` 내부에서는 특정 백엔드를 대상으로 할 때 `useBackendService(backend, service)`(또는 `useBackendQuery` / `useBackendMutation`)를 사용하거나, `useMultiBackend().client.service<T>(name)`로 라우터가 해석한 서비스 프록시를 얻어 그 호출을 `useQuery` / `useMutation`에 전달하세요.

```tsx
import { useMultiBackend, useQuery } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const { client } = useMultiBackend();
  const users = client.service<UserService>('users');
  const { data } = useQuery({
    queryKey: ['users', 'getUser', userId],
    queryFn: () => users.getUser(userId),
  });
}
```

`client.service<T>()`를 통해 라우팅하면 컴포넌트가 백엔드 이름과 분리되며, 라우팅 설정이 계약으로 유지됩니다.

## 백엔드별 훅 {#per-backend-hooks}

| 훅 | 용도 |
| ---- | ------- |
| `useBackend(name)` | 이름으로 타입이 지정된 백엔드 클라이언트 조회 |
| `useBackendConnectionState(name)` | 백엔드별 연결 상태 조회 |
| `useBackendService(backend, service)` | 특정 백엔드에서 타입이 지정된 서비스 조회 |
| `useBackendQuery(backend, query)` | 특정 백엔드를 대상으로 하는 쿼리 실행 |
| `useBackendMutation(backend, mutation)` | 특정 백엔드를 대상으로 하는 뮤테이션 실행 |
| `useAllBackendsConnected()` | 모든 백엔드가 연결된 경우에만 true 반환 |
| `useAnyBackendConnected()` | 하나 이상의 백엔드가 연결된 경우 true 반환 |
| `useMultiBackendContext()` / `useMultiBackend()` | 전체 컨텍스트 값 조회(고급 기능; `useMultiBackend`는 별칭이며, 안전한 nullable 변형인 `useMultiBackendContextSafe` / `useMultiBackendConnectionStateSafe`와 원시 컨텍스트인 `MultiBackendContext` / `MultiBackendConnectionContext`도 함께 내보냅니다) |
| `useMultiBackendConnectionState()` | 모든 백엔드의 연결 상태 조회 |

(`@omnitron-dev/netron-react/hooks`는 기본 컨텍스트 훅 별칭인 `useQueryDefault`, `useQueriesDefault`, `useInfiniteQueryDefault`, `useMutationDefault`, `useSubscriptionDefault`, `useServiceDefault`도 내보냅니다.)

## 연결 상태 기반 렌더링 {#connection-aware-rendering}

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

프로바이더의 모든 백엔드를 확인하려면 `RequireAllBackends` 또는 `RequireAnyBackend`를 사용하세요. 이름으로 지정한 일부 백엔드만 확인하려면 `MultiBackendConnectionAware`에 `backends`와 `requireAll`을 전달하세요. 연결 끊김 폴백(fallback)을 제공하면 선택한 조건이 충족되었을 때 자식 요소가 렌더링됩니다.

## 백엔드별 인증 {#per-backend-auth}

백엔드의 `auth`에는 이미 생성해 둔 `AuthenticationClient`를 전달하거나, 클라이언트가 직접 생성하도록 `AuthOptions`를 전달합니다.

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

백엔드를 인증 없이 사용하려면 `auth`를 생략하면 됩니다. `auth: false` 옵션은 없습니다.

백엔드들이 동일한 자격 증명을 허용하는 경우에만 `AuthenticationClient`를 공유하세요. 서로 다른 신원을 사용하는 백엔드에는 별도의 클라이언트를 할당해야 합니다. 이 예제는 토큰을 메모리에 보관합니다. 애플리케이션에 브라우저 영구 저장소가 필요하다면 명시적인 `LocalTokenStorage` 어댑터를 사용하세요.

## 헬스 체크 {#health-checks}

클라이언트 아래 계층인 `BackendPool`은 `enableHealthChecks`(기본값 꺼짐)와 `healthCheckInterval`(30초) 옵션을 통해 백엔드를 폴링할 수 있습니다. 이 기능은 **전환(switching)이 아니라 관측 가능성(observability)**을 제공합니다.

라이브러리 내부에서는 그 결과 플래그를 읽지 않습니다. `invoke(backend, service, method)`는 호출자로부터 백엔드 이름을 직접 전달받으므로 헬스 체크 결과로 바꿀 라우팅 결정 자체가 없습니다. 이를 소비하는 유일한 API는 공개 메서드인 `getHealthyBackends()` / `getUnhealthyBackends()`이며, 상태 표시기 구현이나 직접 장애 조치(failover)를 구축하는 데 유용합니다.

따라서 `failover` 맵, `onUnhealthy` 정책, 요청 큐는 제공되지 않습니다. 중단된 백엔드에 대한 호출은 다른 일반 호출과 마찬가지로 실패합니다.

### 지정된 백엔드 드레이닝 {#draining-a-named-backend}

유지보수나 서비스 종료 중에 진행 중인 호출은 완료되도록 허용하면서 특정 백엔드로 향하는 새 RPC를 일시 중지하려면, `draining: true`로 시작하거나 `client.setBackendDraining('core', true)`를 호출하고 `client.getBackendStatus('core')`(`BackendAdmission`: `{ draining, inFlight }`)로 상태를 확인하세요.

- 이전에 얻은 서비스 프록시를 통한 호출을 포함한 새 호출은 `TitanError`(`ErrorCode.SERVICE_UNAVAILABLE`, `details: { draining: true }`)로 즉시 거부되고, HTTP 인증/네트워크 재시도가 중단되며, 해당 백엔드는 `getHealthyBackends()` 및 `ServiceRouter.isBackendAvailable()`에서 제외됩니다.
- 지정된 서비스는 **절대** 다른 백엔드로 재라우팅되지 않습니다.
- `BackendPool.removeBackend`와 `BackendPool.updateBackend`는 `destroy()`를 await하기 전에 이전 풀 엔트리를 즉시 은퇴시키므로, 보유 중이던 프록시가 같은 이름의 교체 백엔드에서 다시 열리지 않습니다(`updateBackend`는 `config.draining`이 주어지지 않으면 `draining` 상태를 유지합니다).

### `MultiBackendProvider`에서의 WebSocket 구독 {#multi-backend-subscriptions}

`MultiBackendProvider` 내부에서 [`useSubscription`](./react.md#usesubscription--live-data)를 사용할 때는 WebSocket이 활성화된 백엔드를 가리키도록 `backend: '<ws-backend-name>'`을 전달하세요(`MultiBackendProvider`에서는 필수이며, 단일 백엔드 `NetronProvider`에서는 사용할 수 없습니다). 해당 백엔드가 지연 초기화되는 경우 첫 번째 `connect` 시점에 구독이 자동으로 연결됩니다.

:::note{title="서버에서는 같은 옵션이 다른 의미를 가집니다"}
`@omnitron-dev/titan`의 멀티 백엔드는 실제로 헬스 상태에 따라 라우팅합니다. 비정상(unhealthy)으로 표시된 백엔드를 건너뛰며 서킷 브레이커도 갖추고 있습니다. 같은 모노레포 안의 두 패키지에서 옵션 이름은 같지만, 브라우저 패키지 쪽에서는 이 옵션이 어떤 결정도 내리지 않습니다.
:::

## 공유 캐시 {#shared-cache}

프로바이더의 쿼리 엔진은 모든 백엔드에서 공유되는 단일 `QueryCache`를 소유하며, 이는 `cacheOptions`(`QueryLimits`를 확장하고 기본값 `maxConcurrent: 16`, `maxQueued: 256`을 갖는 `MultiBackendQueryEngineConfig`)로 제한됩니다. 캐시 키는 엔트리를 구분하므로, 동일한 서비스 이름이 둘 이상의 백엔드에 존재하는 경우 키에 백엔드를 인코딩하세요(예: `['auth', 'users', 'getUser', 'u_42']`).

`MultiBackendProvider`는 `client.onQueryScopeChange`(설정된 `AuthenticationClient` 인스턴스와 백엔드 설정 변경을 감시)를 구독하며, 테넌트, 조직 또는 권한 리비전 같은 애플리케이션 수준 경계를 위한 명시적 `cacheScope?: string | number` prop도 받습니다(절대 토큰을 전달하지 마세요). 인증 범위 또는 `cacheScope` 중 하나라도 변경되면 프로바이더는 전송 연결을 끊거나 다시 열지 않고 새로운 `MultiBackendQueryEngine`을 생성합니다(`pendingConnections`와 전송 소유권은 `client`에 엄격히 바인딩된 상태로 유지됩니다).

백엔드 간 무효화 — 브리지된 클라이언트가 공유 캐시 전반을 무효화합니다.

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

## 백엔드 풀(React 미사용) {#backend-pool-no-react}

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

라우팅이 아닌 이름으로 백엔드에 접근하려면 `client.backend('media')`를 호출해 해당 `BackendClient`를 가져옵니다. `@omnitron-dev/netron-browser/client/multi-backend`에서 `createMultiBackendClient` / `MultiBackendClient`를(또는 `@omnitron-dev/netron-browser/client/backend`에서 `BackendClient`를) 임포트하면 전송 모듈 로딩이 지연되어 첫 `connect()` / `invoke()` 시점에 설정된 HTTP 또는 WebSocket 클라이언트 모듈만 동적으로 임포트됩니다. 이때 동시 초기화를 공유하며, 그전에 `disconnect()`나 `destroy()`가 실행되면 대기 중인 임포트를 종료(`DOMException('Backend disconnected', 'AbortError')`)합니다. 생성자 정체성은 루트, `/client`, `/client/backend`, `/client/multi-backend` 경로 전반에서 동일하게 유지됩니다. 그 아래 계층인 `BackendPool`은 자체 라우팅 기능 없이 `get(name)`, `connect(name)`, `connectAll()`만 제공하는 순수 레지스트리입니다.

`MultiBackendProvider`는 바로 이 동일한 클라이언트를 받습니다. 라우팅 로직은 클라이언트에 있고, 프로바이더는 React 구독 연결부만 추가합니다. 이러한 분리 덕분에 위 클라이언트는 워커나 SSR 패스에서도 수정 없이 그대로 동작합니다.

## 라우팅 패턴 {#routing-patterns}

글롭이 아닙니다. 문자열 패턴은 **접두사**(또는 완전 일치)로 매칭되며, 더 표현력이 필요한 경우에는 `RegExp`를 사용합니다. 패턴은 배열 순서대로 검사되며 처음 일치하는 항목이 선택되므로 길이는 영향을 주지 않습니다.

| 패턴 | 일치 항목 | 불일치 항목 |
| ------- | ------- | -------------- |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | 해당 이름과 정확히 일치하는 항목 및 해당 이름으로 시작하는 모든 항목 | — |

여기서 `'users.*'`, `'*.public'`, `'**'`는 모두 일반 문자열입니다. `*`에는 특별한 의미가 없으므로 `'users.*'`는 문자 그대로 `users.*…`로 시작하는 서비스 이름에만 일치합니다. "그 외 모든 항목"을 처리하려면 `defaultBackend`를 설정하세요. 명시적 매핑과 패턴 중 어느 것도 일치하지 않을 때마다 이 폴백이 적용됩니다.

해석 순서는 `routing.services`(정확한 일치, 무조건 우선) → `routing.patterns`(순서대로) → `defaultBackend`입니다.

함수 형태는 지원하지 않습니다. `routing`은 `services`와 `patterns`를 받으며, 접두사로 표현할 수 없는 패턴이 필요할 때는 `RegExp` 패턴을 탈출구로 사용합니다.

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

`@omnitron-dev/prism/netron`은 Prism의 UI 및 인증 가드 컴포넌트와 함께 단일 임포트 표면으로 사용할 수 있도록 `@omnitron-dev/netron-react`의 `MultiBackendProvider`를 직접 다시 내보냅니다(`createMultiBackendClient`, `useNetronSensitiveQuery`, `SensitiveQueryOptions`, `QueryCapacityError`, `QueryLimits` 및 Netron 훅 포함).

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

이는 `@omnitron-dev/netron-react`의 `MultiBackendProvider`와 동작이 완전히 동일한 패스스루(pass-through) 재내보내기입니다. Prism 테마와 설정을 적용하려면 `<PrismProvider>`를 별도로 마운트하세요.

## 모범 사례 {#best-practices}

- **앱당 하나의 `MultiBackendProvider`만** 루트에 마운트합니다.
- **라우팅 설정을 계약으로 유지합니다.** 컴포넌트가 어떤 백엔드에 요청을 보내는지 알 필요가 없어야 합니다.
- **논리적 관심사에 맞춰 백엔드 경계를 나눕니다.** 임의로 분리하지 말고 확장성, 소유권 또는 수명 주기가 실제로 다를 때만 분리하세요.
- 팬아웃 아키텍처에서는 백엔드 전반에서 **`AuthenticationClient`를 공유합니다.**
- 특정 백엔드의 연결이 필요한 라우트에는 **`RequireBackendConnection`을 사용합니다.** 알 수 없는 로딩 상태보다 빠른 실패(fail-fast) UX가 낫습니다.
- **백엔드 중단은 대응할 수 있는 지점에서 처리합니다.** 클라이언트는 비정상 백엔드를 피해 재라우팅하지 않으므로, 특정 백엔드가 내려가도 동작을 유지해야 하는 컴포넌트는 자체 폴백을 갖추어야 합니다.

## 안티패턴 {#anti-patterns}

- **라우트별 `MultiBackendProvider` 배치.** 연결 공유와 캐시를 잃게 되며, 라우트가 바뀔 때마다 재연결이 발생합니다.
- 팬아웃 아키텍처에서의 **백엔드별 `AuthenticationClient` 생성.** 인스턴스가 여러 개로 나뉘어 토큰이 불일치하고 로그아웃이 전파되지 않습니다.
- **포괄(catch-all) 패턴 작성.** 이를 작성할 글롭 문법이 없을 뿐더러, 이미 `defaultBackend`가 폴백 역할을 수행합니다.
- **`MultiBackendProvider` 내부에서 `useService`를 호출하거나 컴포넌트 전반에 백엔드 이름을 하드코딩하는 것.** `useService`는 단일 백엔드 `<NetronProvider>` 전용입니다. `<MultiBackendProvider>` 내부에서는 `useMultiBackend().client.service<T>(name)`를 통해 라우팅하거나 `useBackendService`를 감싼 도메인 훅에 백엔드 이름을 중앙 집중화하세요.

## 관련 문서 {#see-also}

- [netron-react](./react.md) — 단일 백엔드용 동등 기능
- [인증 관리자](./auth.md) — 백엔드 간 인증 공유
- [캐싱](./caching.md) — 백엔드 간 캐시 공유
- [트랜스포트](./transports.md) — 백엔드별 트랜스포트
