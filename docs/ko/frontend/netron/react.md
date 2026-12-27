---
sidebar_position: 4
id: "ko/frontend/netron/react"
slug: "/ko/docs/frontend/netron/react"
title: "netron-react React 바인딩"
description: "Netron RPC용 프로덕션 수준의 React 바인딩 — 타입 안전 훅, 멀티 백엔드, 인증을 제공합니다."
locale: "ko"
canonicalId: "frontend/netron/react"
canonicalSha256: "22a15d53de67f7b4"
---

# netron-react (React 바인딩) {#netron-react}

`@omnitron-dev/netron-react`는 [netron-browser](./browser.md) 위에 구축된 **선택적 React 레이어**입니다. 쿼리, 뮤테이션, 구독, 무한 쿼리를 위한 타입 안전 훅과 쿼리 + 뮤테이션 캐시, 멀티 백엔드 지원, 라우트 가드가 포함된 인증 시스템, 개발자 도구(devtools) 스캐폴딩 등 React 18+ / 19 바인딩을 제공합니다.

> **프론트엔드에서 React를 사용하는 경우에만 설치하세요.** Vue / Svelte / Solid / Angular / Lit / 바닐라 JS 환경에서는 [`netron-browser`](./browser.md)를 직접 사용하고 각 프레임워크의 반응성 프리미티브로 호출을 감싸 사용하세요.
>
> **`@omnitron-dev/titan/netron`의 서버 측 Netron과 혼동하지 마세요.** 서버 측 모듈은 Titan 프레임워크의 일부이며, 이 패키지는 `netron-browser`를 통해 서버와 통신합니다.

React Server Component 애플리케이션에서는 프로바이더를 렌더링하는 클라이언트 컴포넌트 내부에서 Netron 클라이언트를 생성하세요. 루트, 훅, 인증 및 React 테스트 엔트리 포인트는 배포된 패키지에서 클라이언트 지시어(`'use client'`)를 유지합니다. 서버 측 코드에서는 `@omnitron-dev/netron-react/cache`를 직접 가져올(import) 수 있습니다.

`packages/netron-react/src/` 기준으로 검증되었습니다(세 가지 쿼리 훅 모두에서 데이터 레이어 동작이 동일하며, 외부 데이터 페칭 라이브러리에 의존하지 않습니다).

```bash
pnpm add @omnitron-dev/netron-react @omnitron-dev/netron-browser
```

`netron-browser`는 피어 의존성(peer dependency)이므로 두 패키지를 모두 설치하세요.

## 프로바이더 {#provider}

```tsx
import { NetronReactClient, NetronProvider } from '@omnitron-dev/netron-react';

const client = new NetronReactClient({
  url:       'https://api.example.com',
  transport: 'http',                 // matches this HTTP RPC endpoint
  timeout:   30_000,
  cache: {
    maxEntries: 1000,
  },
  defaults: {                        // applied to every query unless overridden
    staleTime:            30_000,
    cacheTime:            5 * 60_000,
    retry:                3,         // number | RetryConfig
    refetchOnWindowFocus: true,
    refetchOnReconnect:   true,
  },
  devTools: process.env.NODE_ENV === 'development',
});

function App() {
  return (
    <NetronProvider client={client}>
      <Outlet />
    </NetronProvider>
  );
}
```

`new NetronReactClient(config)`와 `createNetronClient(config)` 팩토리는 동일한 React 클라이언트를 반환합니다. Netron WebSocket 리스너가 있는 엔드포인트에는 `'websocket'`을 사용하세요. React 전용 기본값인 `'auto'`는 서버에서는 HTTP를 초기화합니다. 브라우저에서는 HTTP를 초기화하기 전에 WebSocket 핸드셰이크를 완료해야 합니다. 자세한 내용은 [전송 계층 선택](./transports.md#react-transport-selection)을 참고하세요.

> 설정 필드 이름은 정확히 일치해야 합니다. `gcTime`이 아니라 `cacheTime`이며, `retry`는 일반 숫자 **또는** `RetryConfig` 객체(`{ attempts, initialDelay?, maxDelay?, backoff?, retryCondition? }`)를 받습니다(`maxAttempts` 필드는 없습니다). `defaults`는 `{ queryOptions: … }` 형태가 아닌 평면(flat) 객체입니다.

## 한눈에 보는 훅 {#hooks-at-a-glance}

| 훅 | 형태 | 용도 |
| ---- | ---- | ------- |
| `useQuery` | 독립형 또는 프록시 | 서비스 메서드로부터 캐시된 데이터 조회 |
| `useMutation` | 독립형 또는 프록시 | 캐시 무효화 및 낙관적 업데이트를 지원하는 변경 호출 |
| `useInfiniteQuery` | 독립형 | 페이지네이션 / 커서 기반 쿼리 |
| `useQueries` | 독립형 | 다수의 병렬 쿼리 실행 및 선택적 `combine` 지원 |
| `useSubscription` | 독립형 | React 상태와 동기화되는 실시간 이벤트 구독 |
| `useService` | — | 메서드별 `.call` / `.useQuery` / `.useMutation`을 제공하는 타입 안전 서비스 프록시 |
| `createServiceHook` | — | 서비스 이름이 커링(curried)된 `useService` |

컨텍스트 관련 훅은 다음과 같습니다:

| 훅 | 용도 |
| ---- | ------- |
| `useNetronClient` / `useNetronClientSafe` | 컨텍스트에서 원본 클라이언트에 접근 |
| `useNetronConnection` | 반응형 연결 상태 조회 |
| `useDefaults` | 프로바이더 수준의 기본 설정 읽기 |
| `useHydration` | SSR 하이드레이션 상태 조회 |

> **프록시 방식 vs. 독립형 방식.** `useService` 프록시는 각 메서드마다 `.call`, `.useQuery`, `.useMutation`을 제공합니다. 반면 `useInfiniteQuery`, `useQueries`, `useSubscription`은 **독립형 훅**이므로 프록시 객체의 메서드로 제공되지 않습니다. 이러한 훅은 직접 호출하고 `queryKey` / `queryFn`(또는 `event`)을 직접 구성해야 합니다.

## `useQuery` — 핵심 데이터 조회 훅 {#usequery--the-workhorse}

타입 안전 프록시를 통한 사용(권장 방식 — 위치 기반 인자 배열을 전달하며, 프록시가 `queryKey`와 `queryFn`을 자동으로 제공하므로 옵션에서 생략합니다):

```tsx
import { useService } from '@omnitron-dev/netron-react';

interface UserService {
  getUser(id: string): Promise<User>;
  list(filter: UserFilter): Promise<User[]>;
}

function UserCard({ userId }: { userId: string }) {
  const users = useService<UserService>('users');
  const { data, isLoading, error, refetch } = users.getUser.useQuery([userId]);

  if (isLoading) return <Skeleton />;
  if (error)     return <ErrorCard error={error} onRetry={refetch} />;
  return <div>{data!.email}</div>;
}
```

독립형(standalone) 사용 — `queryKey`와 `queryFn`을 직접 전달합니다:

```tsx
import { useQuery, useNetronClient } from '@omnitron-dev/netron-react';

const client = useNetronClient();
const { data } = useQuery<User>({
  queryKey: ['users', 'getUser', userId],
  queryFn: ({ signal }) => client.invoke('users', 'getUser', [userId], { signal }),
});
```

반환되는 결과 객체(`QueryResult<T>`):

```typescript
interface QueryResult<TData, TError = NetronError> {
  data:           TData | undefined;
  error:          TError | null;
  status:         'idle' | 'loading' | 'success' | 'error';
  isLoading:      boolean;
  isError:        boolean;
  isSuccess:      boolean;
  isIdle:         boolean;
  isFetching:     boolean;   // true also when refetching cached data
  isRefetching:   boolean;   // fetching while not in the initial load
  isStale:        boolean;
  isPreviousData: boolean;   // true while keepPreviousData carries a prior key over
  dataUpdatedAt:  number;
  errorUpdatedAt: number;
  refetch:        () => Promise<QueryResult<TData, TError>>;
  remove:         () => void; // drop this query from the cache
}
```

### 쿼리 옵션 {#query-options}

```tsx
users.getUser.useQuery([userId], {
  enabled:              userId != null,
  staleTime:            30_000,
  cacheTime:            5 * 60_000,
  refetchOnWindowFocus: true,
  refetchOnReconnect:   true,
  refetchInterval:      60_000,          // number | false
  retry:                3,               // number | boolean | RetryConfig
  retryDelay:           (attempt) => 2 ** attempt * 1000,
  select:               (user) => user.email,   // project/transform
  placeholderData:      previousData,
  initialData:          () => seedUser,
  keepPreviousData:     true,            // see below
  suspense:             false,           // see "Suspense + error boundaries"
  useErrorBoundary:     false,           // see "Suspense + error boundaries"
  onSuccess:            (user) => track('user.loaded'),
  onError:              (err)  => report(err),
  onSettled:            (user, err) => {},
});
```

`RetryConfig`(`retry`에 객체를 전달하는 경우):

```typescript
interface RetryConfig {
  attempts:        number;
  initialDelay?:   number;
  maxDelay?:       number;
  backoff?:        'exponential' | 'linear' | 'constant';
  retryCondition?: (error: Error, attempt: number) => boolean;
}
```

### 캐시 키 {#cache-key}

프록시 형태에서는 캐시 키가 `[service, method, ...args]` 형식으로 생성됩니다. 동일한 쿼리를 호출하는 두 컴포넌트는 데이터를 공유하며, 한 번의 무효화로 두 컴포넌트 모두 갱신됩니다. 독립형 형태에서는 `queryKey`를 직접 제공합니다.

### `keepPreviousData` {#keeppreviousdata}

페이지 전환, 필터링, 선택 항목 변경 등으로 `queryKey`가 바뀔 때, 로딩 상태로 화면을 비우는 대신 새 키의 데이터가 로드되는 동안 이전 키의 데이터를 계속 표시합니다. 이어서 렌더링되는 이전 데이터에는 `isPreviousData: true` 플래그가 설정됩니다:

```tsx
function UserPager({ id }: { id: string }) {
  const users = useService<UserService>('users');
  const { data, isPreviousData, isFetching } =
    users.getUser.useQuery([id], { keepPreviousData: true });

  return (
    <div style={{ opacity: isPreviousData ? 0.5 : 1 }}>
      {data?.email}
      {isFetching && <Spinner />}
    </div>
  );
}
```

새 키의 요청이 완료되면 `isPreviousData`는 `false`로 돌아갑니다. 이 옵션은 `useQuery`, `useInfiniteQuery` 및 `useQueries`의 개별 쿼리에서 지원됩니다.

## `useMutation` — 데이터 변경 훅 {#usemutation--for-writes}

프록시를 통한 사용(`mutationFn`은 자동으로 제공되며, `mutate`의 인자는 해당 서비스 메서드의 인자가 됩니다):

```tsx
function InviteForm() {
  const users  = useService<UserService>('users');
  const invite = users.invite.useMutation({
    onSuccess:         (newUser) => toast.success(`Invited ${newUser.email}`),
    invalidateQueries: [['users', 'list']],   // exact option name
  });

  return (
    <form onSubmit={(e) => {
      e.preventDefault();
      invite.mutate(new FormData(e.currentTarget).get('email') as string);
    }}>
      <input name="email" />
      <Button disabled={invite.isLoading}>Invite</Button>
    </form>
  );
}
```

`MutationResult` 필드:

| 필드 | 용도 |
| ----- | ------- |
| `mutate(variables)` | 결과를 기다리지 않는(fire-and-forget) 뮤테이션 실행 |
| `mutateAsync(variables)` | 결과를 담은 `Promise` 반환 |
| `isLoading` | 현재 실행 중 여부 (`isPending`이 **아님**) |
| `isIdle` / `isSuccess` / `isError` | 상태 플래그 |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | 결과, 에러, 마지막으로 전달된 변수 |
| `context` | `onMutate`에서 반환한 값 |
| `reset()` | 상태를 다시 유휴(idle) 상태로 초기화 |

옵션: `mutationFn`(독립형 전용), `mutationKey`, `onMutate`, `onSuccess(data, variables, context)`, `onError(error, variables, context)`, `onSettled(data, error, variables, context)`, `retry`, `retryDelay`, 그리고 성공 시 무효화할 쿼리 키 목록인 `invalidateQueries: QueryKey[]`.

### 낙관적 업데이트 {#optimistic-updates}

`client.getQueryCache()`를 통해 캐시에 직접 접근하여 읽기/쓰기(`get` / `set`)를 수행할 수 있으며, 클라이언트 자체에서도 `*Queries` 헬퍼(`cancelQueries`, `invalidateQueries`)를 제공합니다:

```tsx
const client = useNetronClient();
const cache  = client.getQueryCache();
const key    = ['users', 'getUser', userId];

const updateProfile = users.updateProfile.useMutation({
  onMutate: async (newProfile) => {
    client.cancelQueries({ queryKey: key });   // QueryFilters, not a bare key
    const previous = cache.get<User>(key);
    if (previous) cache.set(key, { ...previous, ...newProfile });
    return { previous };
  },
  onError: (_err, _newProfile, context) => {
    if (context?.previous) cache.set(key, context.previous); // rollback
  },
  onSettled: () => {
    client.invalidateQueries({ queryKey: key });
  },
});
```

## `useSubscription` — 실시간 데이터 {#usesubscription--live-data}

`useSubscription`은 **독립형 이벤트 기반** 훅입니다(서비스 프록시의 메서드가 아닙니다). WebSocket을 통해 전달되는 지정된 서버 이벤트를 구독합니다:

```tsx
import { useSubscription } from '@omnitron-dev/netron-react';

function LiveOrders() {
  const { data, history, isConnected, isSubscribed, error } =
    useSubscription<Order>({
      event:  'orders.updated',
      filter: (o) => o.tier === 'pro',
      onData: (o) => console.log('new order', o.id),
    });

  return (
    <div>
      <Status connected={isConnected} />
      <OrderStream items={history} latest={data} />
    </div>
  );
}
```

`SubscriptionResult`: `data`(최신 항목), `history`(수신된 항목 목록, 최대 100개), `isConnected`, `isSubscribed`, `error`, `unsubscribe()`, `resubscribe()`, `clearHistory()`. 옵션: `event`(필수), `filter`, `transform`, `buffer`(`{ size, timeout, strategy }`), `enabled`, `onData`, `onError`, `onConnect`, `onDisconnect`. React 구독 매니저는 WebSocket이 재연결된 후 이벤트를 자동으로 다시 등록합니다. 연결이 끊긴 동안 누락된 이벤트는 서비스의 커서나 새 스냅샷을 통해 복구하세요.

## `useInfiniteQuery` — 페이지네이션 {#useinfinitequery--pagination}

독립형 훅입니다. `queryKey`, 타입이 지정된 `pageParam`을 전달받는 `queryFn`, `getNextPageParam`, `initialPageParam`을 전달하세요:

```tsx
import { useInfiniteQuery, useNetronClient } from '@omnitron-dev/netron-react';

const client = useNetronClient();
const {
  data,
  fetchNextPage,
  hasNextPage,
  isFetchingNextPage,
  isPreviousData,
} = useInfiniteQuery<Page, NetronError, string | null>({
  queryKey:         ['feed', category],
  queryFn:          ({ pageParam, signal }) =>
                      client.invoke('feed', 'page', [category, pageParam], { signal }),
  initialPageParam: null,
  getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  maxPages:         10,            // optional cap; oldest pages drop out
  keepPreviousData: true,          // keep prior category's pages while switching
});

return (
  <>
    {data?.pages.flatMap(p => p.items).map(item => <Row key={item.id} {...item} />)}
    {hasNextPage && (
      <Button onClick={() => fetchNextPage()} disabled={isFetchingNextPage}>
        Load more
      </Button>
    )}
  </>
);
```

`InfiniteQueryResult`: `data`(`{ pages, pageParams }`), `fetchNextPage()` / `fetchPreviousPage()`, `hasNextPage` / `hasPreviousPage`, `isFetching` / `isFetchingNextPage` / `isFetchingPreviousPage`, `status`, `isLoading` / `isError` / `isSuccess`, `isPreviousData`, `refetch()`. 옵션으로 `getPreviousPageParam`, `staleTime`, `cacheTime`, `enabled`, `retry`, `onSuccess(data)` / `onError`뿐만 아니라 `suspense`, `useErrorBoundary`, `keepPreviousData`(`useQuery`와 동일한 의미)도 사용할 수 있습니다.

> 무한 쿼리 관련 타입(`InfiniteQueryOptions`, `InfiniteQueryResult`, `InfiniteData`, `InfiniteQueryFunctionContext`)은 패키지 루트에서 내보내집니다.

## `useQueries` — 병렬 조회 {#usequeries--parallel-reads}

독립형 훅입니다. 각 항목은 `{ service, method, args }` 형태가 아니라 **완전한 쿼리 설정**(`queryKey` + `queryFn` 및 개별 쿼리 옵션)이어야 합니다. 선택적인 `combine` 옵션을 사용하면 여러 결과를 사용자 정의 값으로 병합할 수 있습니다:

```tsx
import { useQueries, useNetronClient } from '@omnitron-dev/netron-react';

const client  = useNetronClient();
const results = useQueries({
  queries: userIds.map(id => ({
    queryKey:         ['users', 'getUser', id],
    queryFn:          ({ signal }) => client.invoke('users', 'getUser', [id], { signal }),
    keepPreviousData: true,
  })),
});

const users = results.map(r => r.data).filter(Boolean);
```

`combine`과 함께 사용하는 경우:

```tsx
const { users, posts } = useQueries({
  queries: [
    { queryKey: ['users', 'list'], queryFn: () => client.invoke('users', 'list', []) },
    { queryKey: ['posts', 'list'], queryFn: () => client.invoke('posts', 'list', []) },
  ],
  combine: ([u, p]) => ({ users: u.data ?? [], posts: p.data ?? [] }),
});
```

각 항목은 `QueryObserverResult<T>`(`isPreviousData`를 포함해 `QueryResult`와 동일한 형태)이며, 모든 쿼리는 병렬로 실행됩니다. `suspense`, `useErrorBoundary`, `keepPreviousData`는 **개별 쿼리 단위**로 적용됩니다.

## Suspense와 에러 바운더리 {#suspense--error-boundaries}

별도의 `useSuspenseQuery` 훅은 **존재하지 않습니다**. Suspense는 기존 훅의 **옵션**으로 제공됩니다. `suspense: true`를 설정하면 진행 중인 fetch 프로미스를 throw하여 가장 가까운 `<Suspense>` 바운더리가 데이터가 해결될 때까지 폴백 UI를 표시하도록 합니다:

```tsx
function UserName({ id }: { id: string }) {
  const users = useService<UserService>('users');
  // With suspense, data is guaranteed defined past this line.
  const { data } = users.getUser.useQuery([id], { suspense: true });
  return <span>{data!.name}</span>;
}

<Suspense fallback={<Skeleton />}>
  <UserName id={id} />
</Suspense>
```

`useErrorBoundary`는 쿼리 에러를 `error` 필드로 반환하는 대신 가장 가까운 React 에러 바운더리로 다시 throw합니다. 불리언 값 또는 선택적 전파를 위한 조건부 함수 `(error) => boolean`을 전달할 수 있습니다:

```tsx
useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => err.status >= 500,   // escalate only server errors
});
```

`suspense`와 `useErrorBoundary`는 모두 `useQuery`, `useInfiniteQuery` 및 `useQueries`의 개별 쿼리에서 지원됩니다. (`suspense`가 켜져 있으면 쿼리 에러는 자동으로 에러 바운더리로 전파됩니다.)

## `useService` — 타입 안전 프록시 {#useservice--typed-proxy}

권장되는 진입점입니다. 모든 메서드가 `.call`, `.useQuery`, `.useMutation`을 노출하는 프록시 객체를 반환합니다:

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

타입은 가져온 인터페이스에서 그대로 전달되므로 별도의 스키마 동기화, 코드 생성(codegen), 타입 불일치 문제가 발생하지 않습니다. (`useInfiniteQuery`, `useQueries`, `useSubscription`은 독립형 훅이므로 각 섹션을 참고하세요.)

### 커스텀 서비스 훅 {#custom-service-hook}

```tsx
import { createServiceHook } from '@omnitron-dev/netron-react';

export const useUsers = createServiceHook<UserService>('users');

function Component() {
  const users = useUsers();
  const { data } = users.getUser.useQuery([id]);
}
```

`createServiceHook(name, defaultOptions?)`는 서비스 이름이 커링(curried)된 `useService`로, 여러 컴포넌트가 동일한 서비스를 호출할 때 유용합니다.

## 인증 {#authentication}

`@omnitron-dev/netron-react/auth`는 인증 컨텍스트와 라우트 가드를 제공합니다. `config` 블록과 실제 로그인을 수행(예: Netron 인증 코어 태스크 실행)하고 `AuthResult`를 반환하는 `onLogin` 핸들러로 프로바이더를 구성하세요:

```tsx
import { AuthProvider, AuthGuard, GuestGuard, useAuth }
  from '@omnitron-dev/netron-react/auth';

function App() {
  return (
    <NetronProvider client={client}>
      <AuthProvider
        config={{
          refreshEndpoint: 'OmnitronAuth.refreshSession',
          logoutEndpoint:  'OmnitronAuth.signOut',
          storage:         'local',           // 'local' | 'session' | 'memory'
          autoRefresh:     true,
          refreshThreshold: 5 * 60_000,
        }}
        onLogin={async (credentials) =>
          client.invoke('OmnitronAuth', 'signIn', [credentials])
        }
        onAuthenticated={(user) => track('auth.login', { id: user.id })}
      >
        <Routes />
      </AuthProvider>
    </NetronProvider>
  );
}

// In components — note login/logout (not signIn/signOut):
function UserMenu() {
  const { user, isAuthenticated, login, logout } = useAuth();
  if (!isAuthenticated) return <Button onClick={() => login({ /* creds */ })}>Sign in</Button>;
  return (
    <Menu>
      <MenuItem disabled>{user?.name ?? user?.id}</MenuItem>
      <MenuItem onClick={() => logout()}>Sign out</MenuItem>
    </Menu>
  );
}
```

`useAuth()`는 `{ isAuthenticated, user, login, logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole, hasAllRoles }`를 반환합니다. (`useUser`, `useIsAuthenticated`, `useAuthRequired`는 편의를 위한 셀렉터 훅입니다.)

### 가드 {#guards}

```tsx
// Render children only when authenticated; otherwise show `fallback`
// (and optionally redirect via `redirectTo`):
<AuthGuard fallback={<SignInPrompt />} redirectTo="/sign-in">
  <DashboardLayout />
</AuthGuard>

// Inverse — only for unauthenticated visitors:
<GuestGuard redirectTo="/">
  <SignInPage />
</GuestGuard>

// Role / permission gates:
<RoleGuard role="admin" fallback={<NotAllowed />}>
  <AdminPanel />
</RoleGuard>
<PermissionGuard permission="billing.write">
  <BillingControls />
</PermissionGuard>

// Lightweight conditional rendering:
<Show when={isAuthenticated}><AccountMenu /></Show>
<Hide when={isAuthenticated}><SignInButton /></Hide>
```

내보내지는 가드 컴포넌트: `AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`.

## 멀티 백엔드 지원 {#multi-backend-support}

애플리케이션이 인증, 미디어, 애널리틱스 등 여러 Netron 서버와 통신해야 하는 경우, (**netron-browser**의) `createMultiBackendClient`와 `MultiBackendProvider`를 함께 사용하세요:

```tsx
import { createMultiBackendClient }
  from '@omnitron-dev/netron-browser';
import { MultiBackendProvider, useBackendService }
  from '@omnitron-dev/netron-react';

// `backends` keys → path prefixes under `baseUrl`; `routing`
// maps service-name patterns to a specific backend.
const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:      { path: '/auth',      transport: 'http' },
    media:     { path: '/media',     transport: 'http' },
    analytics: { path: '/analytics', transport: 'http' },
  },
  routing: {
    patterns: [
      { pattern: 'users.',   backend: 'auth' },
      { pattern: 'objects.', backend: 'media' },
      { pattern: 'reports.', backend: 'analytics' },
    ],
  },
});

function App() {
  return (
    <MultiBackendProvider client={client}>
      <Routes />
    </MultiBackendProvider>
  );
}

// Use a specific backend:
function Component() {
  const users = useBackendService<UserService>('auth', 'users');
  const { data } = users.getUser.useQuery([id]);
}
```

`MultiBackendClientOptions`는 `defaultBackend`와 모든 백엔드에 공통으로 적용되는 `shared` 블록(타임아웃 / 헤더 / 인증)도 지원합니다. `routing`은 `patterns` 및 명시적인 `services` 맵을 지원합니다.

### 백엔드 인식 훅 {#backend-aware-hooks}

| 훅 | 용도 |
| ---- | ------- |
| `useBackend(name)` | 이름으로 타입이 지정된 백엔드 클라이언트 가져오기 |
| `useBackendConnectionState(name)` | 백엔드별 연결 상태 조회 |
| `useBackendService(backend, service)` | 특정 백엔드에서 타입 안전 서비스 가져오기 |
| `useBackendQuery(backend, query)` | 특정 백엔드 대상 쿼리 실행 |
| `useBackendMutation(backend, mutation)` | 특정 백엔드 대상 뮤테이션 실행 |
| `useAllBackendsConnected()` | 모든 백엔드가 연결된 경우에만 true |
| `useAnyBackendConnected()` | 하나 이상의 백엔드가 연결된 경우에만 true |

### 백엔드 인식 컴포넌트 {#backend-aware-components}

단일 명명된 백엔드, 필수 백엔드 그룹, 장애 조치(failover) 쌍을 활용하는 작동 예제는 [연결 상태 인식 렌더링](./multi-backend.md#connection-aware-rendering)을 참고하세요.

## 연결 상태 인식 렌더링 (단일 백엔드) {#connection-aware-rendering-single-backend}

```tsx
import { ConnectionAware, RequireConnection } from '@omnitron-dev/netron-react';

function Dashboard() {
  return (
    <ConnectionAware connecting={<Spinner />} disconnected={<OfflineBanner />}
      error={(cause, reconnect) => <Disconnected error={cause} onReconnect={reconnect} />}>
      <RequireConnection fallback={<OfflineBanner />}>
        <SensitivePage />
      </RequireConnection>
    </ConnectionAware>
  );
}
```

## 캐시 관리 {#cache-management}

**클라이언트**는 광범위한 캐시 작업을 노출하고, `QueryCache`(`client.getQueryCache()`를 통해 접근)는 키별 읽기/쓰기 작업을 노출합니다.

```tsx
import { useNetronClient } from '@omnitron-dev/netron-react';

function AdminControls() {
  const client = useNetronClient();

  return (
    <>
      <Button onClick={() => client.invalidateQueries({ queryKey: ['users'] })}>
        Refresh users
      </Button>
      <Button onClick={() => client.removeQueries({ queryKey: ['users'] })}>
        Clear users cache
      </Button>
      <Button onClick={() => client.clear()}>
        Clear ALL cache
      </Button>
    </>
  );
}
```

클라이언트 메서드:

| 메서드 | 동작 |
| ------ | ------ |
| `invalidateQueries(filters?)` | 일치하는 쿼리를 stale 상태로 표시합니다. 구독 중인 컴포넌트가 다시 가져옵니다 |
| `removeQueries(filters?)` | 캐시에서 일치하는 쿼리를 삭제합니다 |
| `cancelQueries(filters?)` | 진행 중인 일치하는 쿼리를 중단합니다 |
| `prefetchQuery(queryKey, fetcher, { staleTime? })` | 렌더링 없이 캐시를 미리 채웁니다(진행 중인 요청과 중복 제거) |
| `clear()` | 모든 캐시를 삭제합니다 |
| `getQueryCache()` / `getMutationCache()` | 기반 캐시 인스턴스 반환 |
| `getQueryState(queryKey)` | 쿼리의 전체 상태 읽기 |
| `dehydrate()` / `hydrate(state)` | SSR(아래 참조) |

`QueryCache` 메서드(`onMutate`에서 직접 읽기/쓰기용):

| 메서드 | 동작 |
| ------ | ------ |
| `get(queryKey)` | 구독 없이 캐시된 데이터 읽기 |
| `set(queryKey, data, staleTime?)` | 캐시에 쓰기 |
| `invalidate(queryKey)` | 단일 키를 stale 상태로 표시 |
| `remove(queryKey)` | 단일 키 삭제 |
| `findAll(filters?)` | 일치하는 쿼리 목록 조회 |
| `cancelAll(filters?)` | 진행 중인 일치하는 쿼리 중단 |
| `subscribe(queryKey, observer, cacheTime?)` | 저수준 변경 구독 |

필터는 단순한 키 배열이 **아니라** `QueryFilters` 객체(`{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`)입니다. 부분 키 매칭이 기본값입니다:

```tsx
client.invalidateQueries({ queryKey: ['users'] });                       // every users query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });            // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', id], exact: true }); // one
client.invalidateQueries({ stale: true });                               // every stale query
```

## SSR 지원 {#ssr-support}

```tsx
// On the server, after running your queries:
const dehydratedState = client.dehydrate();   // synchronous; returns DehydratedState

// Serialize `dehydratedState` into the HTML, then on the client:
const client = createNetronClient({ url });
client.hydrate(dehydratedState);               // a method call, not a config field
```

SSR 모드를 사용하려면 클라이언트 설정에 `ssr: { enabled: true, dehydrateTimeout? }`를 지정하세요. `useHydration()`은 첫 렌더링에서 하이드레이션 불일치를 피해야 하는 컴포넌트를 위해 하이드레이션 플래그를 노출합니다.

## 상태 관리 {#state-management}

`netron-react`는 범용 상태 관리 라이브러리를 제공하지 **않습니다**(이전에 내보내지 않던 `state/` 아톰 모듈은 제거되었으며 `@omnitron-dev/netron-react/state` 서브패스도 존재하지 않습니다). 로컬 UI 상태에는 React 자체의 기본 기능을 사용하고, 앱 수준 스토어에는 `@omnitron-dev/prism/state`에서 제공하는 Prism의 `createPrismStore` / `createPersistedStore`(버전 인식 영속성 지원)를 사용하는 것을 권장합니다. 서버 상태는 별도의 스토어가 아니라 쿼리 캐시에 보관해야 합니다.

## 개발자 도구 {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **스캐폴딩만 완료되었으며 아직 렌더링되지 않습니다.** `NetronDevtools`는 현재 `null`을 렌더링하는 플레이스홀더입니다(전체 패널 구현은 예정되어 있습니다). `/devtools` 서브패스는 로깅 헬퍼(`setLogger`, `getLogger`, `setLogLevel`, `log`)와 `DevToolsConfig` 타입도 내보냅니다. 아직 시각적 개발자 도구 패널에 의존하지 마세요.

## 테스트 {#testing}

`@omnitron-dev/netron-react/test`는 인메모리 테스트 프로바이더와 목(mock) 헬퍼를 제공합니다(실제 WebSocket / fetch 없음):

```tsx
import { TestNetronProvider } from '@omnitron-dev/netron-react/test';
import { render, screen } from '@testing-library/react';

render(
  <TestNetronProvider
    testConfig={{
      mocks: [
        { service: 'users', method: 'getUser', response: { id: '1', email: 'a@b.c' } },
        { service: 'users', method: 'deleteUser', error: new Error('forbidden') },
      ],
      defaultDelay: 0,
    }}
  >
    <UserCard userId="1" />
  </TestNetronProvider>
);

await screen.findByText('a@b.c');
```

`TestNetronProvider`는 `testConfig`(이를 기반으로 클라이언트를 생성) 또는 `createTestClient`로 직접 생성한 `client`를 받으며, `services` prop은 없습니다. 목은 `service.method` 쌍으로 매칭되어 **정적** `response`를 반환하거나 `error`를 throw합니다. `delay`는 각 목 단위로 설정하며 `defaultDelay`는 폴백으로 사용됩니다. 호출별 함수 형태는 지원하지 않으므로, 인자에 따라 응답이 달라져야 하는 목은 여기가 아니라 직접 구성한 클라이언트에 구현해야 합니다.

`createMockService<T>(implementations)`는 별도의 도구로, 동적일 수 있는 메서드 구현 객체 **하나**만을 인자로 받습니다. 서비스 인스턴스가 필요한 곳에 주입할 수 있는 일반 스텁 객체를 반환하며, 프로바이더에 무언가를 등록하지는 않습니다.

훅 테스트의 경우 `createWrapper(client?, testConfig?)`가 동일한 프로바이더로 감싼 `renderHook` 래퍼를 반환합니다.

이 외에도 `createTestClient`, 쿼리 헬퍼 `waitForQuery` / `createQueryKey`, 단언 헬퍼 `expectLoading` / `expectSuccess` / `expectError`, 그리고 타이머 유틸리티 `advanceTimersAndFlush` / `nextTick`을 내보냅니다.

## 서브패스 {#subpaths}

이 패키지는 정확히 다음 진입점들을 노출합니다:

| 서브패스 | 포함 내용 |
| ------- | -------- |
| `@omnitron-dev/netron-react` | 루트 — 클라이언트, 프로바이더, 모든 훅, 캐시 클래스, 멀티 백엔드, 컨텍스트 훅 |
| `@omnitron-dev/netron-react/hooks` | 훅 단독 제공(`useQuery`, `useMutation`, …) |
| `@omnitron-dev/netron-react/cache` | `QueryCache`, `MutationCache`, `SubscriptionManager`, 키 유틸리티 |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`, `useAuth`, 가드(`AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`) |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools`(플레이스홀더) + 로깅 헬퍼 |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`, `createMockService`, 테스트 유틸리티 |

`NetronReactClient`, `MultiBackendProvider`, 멀티 백엔드 훅, 그리고 `useService`는 모두 **루트** 진입점에 포함되어 있습니다. `/core`, `/service`, `/multi-backend`, `/state` 서브패스는 존재하지 않습니다.

## 모범 사례 {#best-practices}

- **원시 `useQuery`보다 `useService`를 우선 사용하세요.** 인터페이스에서 타입이 자동으로 전파되며 리팩터링에도 안전합니다.
- **백엔드당 하나의 클라이언트를 유지하세요.** 수명이 긴 싱글톤으로 취급해야 하며, 렌더링마다 다시 생성하면 캐시와 연결이 모두 유실됩니다.
- **적절한 범위의 가장 넓은 필터로 무효화하세요.** 여러 뷰에 영향을 미치는 뮤테이션은 공통 접두사 중 가장 넓은 범위에서 `invalidateQueries({ queryKey })`를 호출해야 합니다.
- **`select`로 필요한 슬라이스만 추출하세요.** `data`의 일부만 변경될 때 불필요한 리렌더링을 줄일 수 있습니다.
- **페이지네이션/필터링에는 `keepPreviousData`를 사용하세요.** 키 전환 사이에 UI가 빈 화면으로 깜빡이는 것을 방지할 수 있습니다.
- **낙관적 업데이트(Optimistic updates)**로 빠른 피드백을 제공하고, `onError`에서 롤백하며, `onSettled`에서 무효화하세요.
- **조건부 쿼리에는 `enabled: false`를 사용하세요.** 컴포넌트에서 조기 반환(early return)하는 것보다 낫습니다(캐시와 훅 호출 순서를 유지합니다).

## 안티패턴 {#anti-patterns}

- **반복문이나 조건문 내부에서 `useQuery`를 호출하는 행위.** React 훅 규칙 위반입니다 — 동적 집합에는 `useQueries`를 사용하세요.
- **쿼리 결과를 컴포넌트 상태에 저장하는 행위.** 캐시 공유의 이점을 무력화합니다. 대신 캐시에서 직접 읽으세요.
- **`useSuspenseQuery` 훅을 찾으려 하는 행위.** 그런 훅은 존재하지 않습니다 — `useQuery`에 `suspense: true`를 전달하세요.
- **`invalidateQueries`에 단순 키 배열을 전달하는 행위.** 이 메서드는 `QueryFilters` 객체 `{ queryKey: [...] }`를 받습니다.
- **프로바이더의 재시도 위에 커스텀 재시도를 덧씌우는 행위.** 재시도가 이중으로 발생해 장애 부하를 증폭시킵니다.
- **라우트마다 `<MultiBackendProvider>`를 마운트하는 행위.** 이는 앱 수준 상태이므로 루트에 한 번만 마운트하세요.
- **서버가 이벤트를 발행하는데도 `useSubscription` 대신 폴링하는 행위.** 구독이 비용도 적게 들고 반응성도 뛰어납니다.

## 참고 문서 {#see-also}

- [netron-browser](./browser.md) — 기반 트랜스포트 계층
- [캐싱](./caching.md) — 캐시 내부 동작 + 무효화
- [SSR](./ssr.md) — 서버 렌더링 + 하이드레이션
- [테스트](./testing.md) — 테스트 프로바이더 + 목
- [멀티 백엔드](./multi-backend.md) — 다중 서버 라우팅
- [Prism](../prism/index.md) — 이 훅들과 함께 사용하는 UI 컴포넌트
- [프론트엔드 개요](../overview.md) — 세 패키지의 전체 구조
