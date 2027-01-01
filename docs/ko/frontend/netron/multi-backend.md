---
sidebar_position: 8
id: "ko/frontend/netron/multi-backend"
slug: "/ko/docs/frontend/netron/multi-backend"
title: "멀티 백엔드"
description: "하나의 프론트엔드와 다수의 Netron 서버 — 라우팅, 훅, 컴포넌트."
locale: "ko"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "bac53ce269ea8dc1"
---

# 멀티 백엔드 {#multi-backend}

애플리케이션이 여러 Netron 백엔드와 통신해야 하는 경우(팬아웃 아키텍처에서 흔히 볼 수 있는 구조)에는 모든 백엔드를 아우르는 클라이언트를 생성해 `MultiBackendProvider`에 전달합니다.

예제를 살펴보기 전에 이 클라이언트의 구조에서 비롯되는 두 가지 특징을 알아 두는 것이 좋습니다. 첫째, 백엔드들은 호스트 이름마다 클라이언트를 따로 두는 것이 아니라 **하나의 `baseUrl` 아래에서 경로로 구분**되어 동작합니다(예: 게이트웨이 하위의 `/auth`, `/media`, `/streams`). 둘째, 프로바이더는 클라이언트를 직접 생성하지 않고 사용자가 미리 만든 클라이언트를 전달받습니다. 덕분에 별도의 설정을 중복 작성하지 않고도 React 외부 환경(워커, SSR 패스, 테스트 등)에서 동일한 클라이언트를 그대로 사용할 수 있습니다.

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

문자열 패턴은 glob이 아니라 **접두사(prefix)** 기준으로 일치 여부를 판단합니다. 자세한 내용은 [라우팅 패턴](#routing-patterns)을 참고하세요. 어떤 규칙과도 일치하지 않는 호출은 오류를 발생시키지 않고 `defaultBackend`로 전달됩니다.

## 기본 백엔드 {#default-backend}

`defaultBackend`는 별도로 라우팅되지 않은 모든 호출이 도착하는 대상이며, 실무에서는 사실상 필수입니다. 이를 지정하지 않으면 설정에 나열된 첫 번째 백엔드가 사용되므로 폴백 대상이 키 순서에 의존하게 됩니다.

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

일치하는 규칙이 없는 호출은 모두 `defaultBackend`로 라우팅됩니다. 대부분의 서비스가 하나의 백엔드에 모여 있고 일부 서비스만 별도로 분리된 경우에 유용합니다.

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

`useBackendService(backend, service)`는 특정 백엔드를 명시적으로 지정하며 라우터의 패턴 매칭을 건너뜁니다. `useBackend` 또는 `useBackendService`에 `autoConnect: true`를 전달했을 때 해당 백엔드에 이미 연결 거부 오류(`backendState?.error`)가 기록되어 있으면 자동 연결이 중단되어 무한 재연결 루프를 방지합니다. 연결 거부 이후 다시 시도하려면 명시적으로 `connect()`를 호출해야 합니다.

## 라우팅된 `useService` {#routed-useservice}

라우팅 기반 형태를 사용하면 라우터가 서비스 이름을 기준으로 백엔드를 결정합니다.

```tsx
import { useService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const users = useService<UserService>('users');
  const { data } = users.getUser.useQuery([userId]);
}
```

이 라우터 기반 방식을 권장합니다. 컴포넌트가 서비스가 어느 백엔드에 위치하는지 알 필요가 없으며, 라우팅 설정 자체가 계약(contract) 역할을 하게 됩니다.

## 백엔드별 훅 {#per-backend-hooks}

| 훅 | 용도 |
| ---- | ------- |
| `useBackend(name)` | 이름으로 타입이 지정된 백엔드 클라이언트를 가져옵니다 |
| `useBackendConnectionState(name)` | 백엔드별 연결 상태를 조회합니다 |
| `useBackendService(backend, service)` | 특정 백엔드에서 타입이 지정된 서비스를 가져옵니다 |
| `useBackendQuery(backend, query)` | 특정 백엔드에 대해 쿼리를 실행합니다 |
| `useBackendMutation(backend, mutation)` | 특정 백엔드에 대해 뮤테이션을 실행합니다 |
| `useAllBackendsConnected()` | 모든 백엔드가 연결된 경우에만 `true`를 반환합니다 |
| `useAnyBackendConnected()` | 최소 하나의 백엔드라도 연결되어 있으면 `true`를 반환합니다 |
| `useMultiBackendContext()` / `useMultiBackend()` | 전체 컨텍스트 값을 반환합니다(고급 기능. `useMultiBackend`는 별칭이며, 안전한 nullable 변형인 `useMultiBackendContextSafe` / `useMultiBackendConnectionStateSafe`와 원시 컨텍스트인 `MultiBackendContext` / `MultiBackendConnectionContext`도 함께 내보내집니다) |
| `useMultiBackendConnectionState()` | 모든 백엔드의 연결 상태를 조회합니다 |

(`@omnitron-dev/netron-react/hooks`는 기본 컨텍스트 훅 별칭인 `useQueryDefault`, `useQueriesDefault`, `useInfiniteQueryDefault`, `useMutationDefault`, `useSubscriptionDefault`, `useServiceDefault`도 함께 내보냅니다.)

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

프로바이더에 등록된 모든 백엔드를 확인하려면 `RequireAllBackends` 또는 `RequireAnyBackend`를 사용하세요. 이름으로 지정된 일부 백엔드만 확인하려면 `MultiBackendConnectionAware`에 `backends`와 `requireAll`을 전달합니다. 연결 해제 상태일 때의 폴백을 함께 제공하면, 선택한 조건이 충족되는 즉시 자식 요소가 렌더링됩니다.

## 백엔드별 인증 {#per-backend-auth}

백엔드의 `auth`에는 이미 생성해 둔 `AuthenticationClient` 인스턴스를 전달하거나, 클라이언트가 직접 생성할 수 있도록 `AuthOptions`를 전달할 수 있습니다.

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

`auth`를 생략하면 해당 백엔드는 비인증 상태로 동작하며, `auth: false`와 같은 옵션은 존재하지 않습니다.

동일한 자격 증명을 수용하는 백엔드 간에만 `AuthenticationClient`를 공유하세요. 서로 다른 신원(identity)을 사용하는 경우에는 별도의 클라이언트를 할당해야 합니다. 위 예제에서는 토큰을 메모리에만 보관합니다. 애플리케이션에서 브라우저 영속성이 필요한 경우에는 명시적인 `LocalTokenStorage` 어댑터를 사용하세요.

## 헬스 체크 {#health-checks}

클라이언트 하부 계층인 `BackendPool`은 `enableHealthChecks`(기본값 비활성화)와 `healthCheckInterval`(30초) 옵션을 통해 백엔드들을 주기적으로 폴링할 수 있습니다. 다만 이 기능이 제공하는 것은 **자동 전환이 아니라 관측 가능성(observability)**입니다.

라이브러리 내부에서는 이 결과 플래그를 참조하지 않습니다. `invoke(backend, service, method)`는 호출자로부터 백엔드 이름을 직접 전달받기 때문에 헬스 체크 결과에 따라 변경되는 라우팅 결정 자체가 없습니다. 이 상태를 소비하는 유일한 공개 API는 `getHealthyBackends()`와 `getUnhealthyBackends()`이며, 상태 표시기를 구현하거나 직접 장애 조치(failover) 로직을 작성할 때 유용합니다.

따라서 `failover` 맵이나 `onUnhealthy` 정책, 요청 큐는 제공되지 않습니다. 중단된 백엔드에 대한 호출은 다른 일반 호출과 마찬가지로 실패합니다.

### 지정된 백엔드 드레이닝 {#draining-a-named-backend}

유지보수나 종료 과정에서 진행 중인 호출은 완료되도록 허용하면서 특정 백엔드로 향하는 신규 RPC를 일시 중단하려면, 해당 백엔드를 `draining: true`로 시작하거나 `client.setBackendDraining('core', true)`를 호출하고 `client.getBackendStatus('core')`(`BackendAdmission`: `{ draining, inFlight }`)로 상태를 확인하세요.

- 이전에 획득한 서비스 프록시를 통한 호출을 포함해 신규 호출은 즉시 `TitanError`(`ErrorCode.SERVICE_UNAVAILABLE`, `details: { draining: true }`)로 거부되며, HTTP 인증/네트워크 재시도가 중단되고 `getHealthyBackends()` 및 `ServiceRouter.isBackendAvailable()` 대상에서도 제외됩니다.
- 이름이 지정된 서비스는 **절대** 다른 백엔드로 재라우팅되지 않습니다.
- `removeBackend`와 `updateBackend`는 `destroy()`를 await하기 전에 이전 풀 엔트리를 즉시 폐기하므로, 보관 중이던 프록시가 동일한 이름의 교체 백엔드에서 다시 열리지 않습니다(`updateBackend`는 `config.draining`이 지정되지 않는 한 기존 `draining` 상태를 유지합니다).

### `MultiBackendProvider`에서의 WebSocket 구독 {#multi-backend-subscriptions}

`MultiBackendProvider` 내부에서 [`useSubscription`](./react.md#usesubscription--live-data)을 사용할 때는 WebSocket이 활성화된 백엔드를 가리키도록 `backend: '<ws-backend-name>'`을 전달해야 합니다(단일 백엔드 `NetronProvider`에서는 금지되며 `MultiBackendProvider`에서는 필수입니다). 해당 백엔드가 지연 초기화되는 경우에도 첫 번째 `connect` 시점에 구독이 자동으로 연결됩니다.

:::note{title="서버에서는 동일한 옵션이 다른 의미를 가집니다"}
`@omnitron-dev/titan`의 멀티 백엔드는 실제로 헬스 상태를 기반으로 라우팅을 수행하며, 비정상(unhealthy)으로 표시된 백엔드를 건너뛰고 서킷 브레이커를 제공합니다. 동일한 모노레포 안의 두 패키지가 같은 옵션 이름을 사용하지만, 브라우저용 패키지에서는 이 옵션이 어떤 라우팅 결정도 내리지 않습니다.
:::

## 공유 캐시 {#shared-cache}

프로바이더의 쿼리 엔진은 모든 백엔드가 공유하는 단일 `QueryCache`를 소유하며, 이는 `cacheOptions`(`QueryLimits`를 확장하고 `maxConcurrent` 기본값 `16`, `maxQueued` 기본값 `256`을 갖는 `MultiBackendQueryEngineConfig`)로 제한됩니다. 캐시 키는 각 항목을 구분하므로, 동일한 서비스 이름이 둘 이상의 백엔드에 존재하는 경우에는 키에 백엔드 이름을 포함시켜야 합니다(예: `['auth', 'users', 'getUser', 'u_42']`).

`MultiBackendProvider`는 `client.onQueryScopeChange`를 구독하여(설정된 `AuthenticationClient` 인스턴스와 백엔드 설정 변경을 감지) 동작하며, 애플리케이션 수준의 경계(예: 테넌트, 조직 또는 권한 리비전 — 토큰은 절대 전달하지 마세요)를 위한 명시적인 `cacheScope?: string | number` prop도 지원합니다. 인증 범위 또는 `cacheScope` 중 하나라도 변경되면, 프로바이더는 전송 연결을 끊거나 다시 열지 않고 새로운 `MultiBackendQueryEngine`을 생성합니다(`pendingConnections`와 전송 계층 소유권은 `client`에 엄격히 바인딩된 상태로 유지됩니다).

백엔드 간 무효화 — 브리지된 클라이언트는 공유 캐시 전반에 대해 무효화를 수행합니다.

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

바닐라 JS, 웹 워커, SSR 환경에서의 사용 방법입니다.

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

라우팅을 거치지 않고 이름으로 백엔드에 접근하려면 `client.backend('media')`를 호출해 해당 `BackendClient`를 가져옵니다. `@omnitron-dev/netron-browser/client/multi-backend`에서 `createMultiBackendClient` / `MultiBackendClient`를(또는 `@omnitron-dev/netron-browser/client/backend`에서 `BackendClient`를) 가져오면 전송 계층 로딩이 지연되어 첫 `connect()` / `invoke()` 시점에 설정된 HTTP 또는 WebSocket 클라이언트 모듈만 동적으로 import합니다. 또한 동시 초기화를 공유하며, 완료 전에 `disconnect()` 또는 `destroy()`가 실행되면 대기 중인 import를 취소(`DOMException('Backend disconnected', 'AbortError')`)합니다. 생성자 동일성(identity)은 루트, `/client`, `/client/backend`, `/client/multi-backend` 경로 전반에서 유지됩니다. 그 아래에 있는 `BackendPool`은 자체 라우팅 기능 없이 `get(name)`, `connect(name)`, `connectAll()`만 제공하는 순수 레지스트리입니다.

`MultiBackendProvider`도 이와 동일한 클라이언트를 사용합니다. 라우팅은 클라이언트 내부에 위치하며, 프로바이더는 React 구독 연결 계층만 추가합니다. 이러한 분리 덕분에 위 클라이언트는 워커나 SSR 패스에서도 코드 수정 없이 그대로 동작합니다.

## 라우팅 패턴 {#routing-patterns}

glob 방식이 아닙니다. 문자열 패턴은 **접두사**(또는 완전 일치) 기준으로 매칭되며, 더 복잡한 표현이 필요한 경우에는 `RegExp`를 사용합니다. 패턴은 배열에 정의된 순서대로 평가되며 가장 먼저 일치하는 항목이 선택되므로 문자열 길이는 영향을 미치지 않습니다.

| 패턴 | 일치하는 대상 | 일치하지 않는 대상 |
| ------- | ------- | -------------- |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | 해당 이름 자체 및 이 이름으로 시작하는 모든 대상 | — |

여기서는 `'users.*'`, `'*.public'`, `'**'` 모두 일반 문자열로 취급됩니다. `*`에는 특별한 의미가 없으므로 `'users.*'`는 문자 그대로 `users.*…`로 시작하는 서비스 이름에만 일치합니다. "그 밖의 모든 대상"을 처리하려면 폴백인 `defaultBackend`를 설정하세요. 명시적 매핑이나 패턴과 일치하지 않는 모든 경우에 적용됩니다.

해석 순서는 `routing.services`(정확한 일치, 최우선 적용) → `routing.patterns`(배열 순서대로) → `defaultBackend`입니다.

함수 형태의 규칙은 지원하지 않습니다. `routing`은 `services`와 `patterns`만 받으며, 접두사로 표현할 수 없는 조건을 처리하기 위한 탈출구로 `RegExp` 패턴을 제공합니다.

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

`@omnitron-dev/prism/netron`은 Prism의 UI 및 인증 가드 컴포넌트와 함께 단일 import 인터페이스로 사용할 수 있도록 `@omnitron-dev/netron-react`의 `MultiBackendProvider`를(`createMultiBackendClient`, `useNetronSensitiveQuery`, `SensitiveQueryOptions`, `QueryCapacityError`, `QueryLimits` 및 Netron 훅들과 함께) 직접 다시 내보냅니다.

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

이는 `@omnitron-dev/netron-react`의 `MultiBackendProvider`와 완전히 동일하게 동작하는 패스스루(pass-through) 재내보내기입니다. Prism 테마 및 설정을 적용하려면 `<PrismProvider>`를 별도로 마운트하세요.

## 모범 사례 {#best-practices}

- **앱당 하나의 `MultiBackendProvider`**를 루트에 마운트하세요.
- **라우팅 설정이 곧 계약입니다.** 컴포넌트는 자신이 어느 백엔드와 통신하는지 알 필요가 없어야 합니다.
- **논리적 관심사에 맞춰 백엔드 경계를 나누세요.** 임의로 분할하지 말고, 확장성, 소유권, 수명 주기가 실제로 다른 경우에만 분리하세요.
- 팬아웃 아키텍처에서는 여러 백엔드에 걸쳐 **`AuthenticationClient`를 공유**하세요.
- 특정 백엔드의 연결이 반드시 필요한 라우트에는 **`RequireBackendConnection`**을 사용하세요. 원인을 알 수 없는 로딩 상태보다 빠르게 실패를 알리는 UX가 훨씬 낫습니다.
- **대처할 수 있는 위치에서 백엔드 중단을 처리하세요.** 클라이언트는 비정상 백엔드를 자동으로 우회해 재라우팅하지 않으므로, 특정 백엔드가 내려가더라도 계속 동작해야 하는 컴포넌트는 자체 폴백을 갖추어야 합니다.

## 안티패턴 {#anti-patterns}

- **라우트별 `MultiBackendProvider` 배치.** 연결 공유와 캐시가 모두 깨지며 라우트가 바뀔 때마다 재연결이 발생합니다.
- 팬아웃 아키텍처에서 **백엔드별 `AuthenticationClient` 생성.** 여러 인스턴스가 생겨 토큰 불일치가 발생하고 로그아웃 상태도 전파되지 않습니다.
- **포괄(catch-all) 패턴 작성.** 이를 표현할 glob 문법 자체가 없으며, 폴백 역할은 이미 `defaultBackend`가 담당합니다.
- **컴포넌트 내부에 백엔드 이름 하드코딩.** 컴포넌트가 전송 계층에 종속되지 않도록 라우팅 방식의 `useService`를 사용하세요.

## 참고 항목 {#see-also}

- [netron-react](./react.md) — 단일 백엔드용 대응 API
- [인증 관리자](./auth.md) — 여러 백엔드 간 인증 공유
- [캐싱](./caching.md) — 여러 백엔드 간 캐시 공유
- [전송 계층](./transports.md) — 백엔드별 전송 설정
