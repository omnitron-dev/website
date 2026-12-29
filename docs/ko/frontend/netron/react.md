---
sidebar_position: 4
id: "ko/frontend/netron/react"
slug: "/ko/docs/frontend/netron/react"
title: "netron-react — React 바인딩"
description: "Netron RPC용 프로덕션 수준의 React 바인딩 — 타입 안전한 훅, 멀티 백엔드, 인증을 제공합니다."
locale: "ko"
canonicalId: "frontend/netron/react"
canonicalSha256: "3cd6cc73797288ad"
---

# netron-react — React 바인딩 {#netron-react}

`@omnitron-dev/netron-react`는 [netron-browser](./browser.md) 위에 구축된 **선택적 React 레이어**입니다. 쿼리, 뮤테이션, 구독, 무한 쿼리를 위한 타입 안전한 훅과 쿼리 + 뮤테이션 캐시, 멀티 백엔드 지원, 라우트 가드가 포함된 인증 시스템, 그리고 개발자 도구(devtools) 스캐폴딩을 비롯하여 React 18+ / 19 바인딩을 제공합니다.

> **프론트엔드에서 React를 사용하는 경우에만 설치하세요.** Vue / Svelte / Solid / Angular / Lit / 바닐라 JS 환경에서는 [`netron-browser`](./browser.md)를 직접 사용하고 해당 프레임워크의 반응성 프리미티브로 호출을 감싸세요.
>
> **서버 측 Netron과 혼동하지 마세요.** `@omnitron-dev/titan/netron`에 있는 것은 Titan 프레임워크의 일부입니다. 이 패키지는 `netron-browser`를 통해 서버와 통신합니다.

React Server Component 애플리케이션에서는 프로바이더를 렌더링하는 클라이언트 컴포넌트 내부에서 Netron 클라이언트를 생성하세요. 배포된 패키지의 루트, 훅, 인증 및 React 테스트 엔트리포인트에는 클라이언트 지시어가 유지됩니다. 서버 측 코드는 `@omnitron-dev/netron-react/cache`를 직접 임포트할 수 있으며, CommonJS 소비자는 ESM 소비자와 동일한 `@omnitron-dev/netron-protocol` 내보내기(`TitanError`, `ErrorCode`, `isRetryableError`)를 리졸브합니다.

`packages/netron-react/src/` 기준으로 검증되었습니다(세 가지 쿼리 훅 전반에서 데이터 레이어가 동등하게 동작하며, 외부 데이터 페칭 의존성이 없습니다).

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
    maxConcurrent: 16,               // QueryLimits default: 16 concurrent distinct reads
    maxQueued:     256,              // QueryLimits default: 256 queued reads before QueryCapacityError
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

`new NetronReactClient(config)`와 `createNetronClient(config)` 팩토리는 동일한 React 클라이언트를 반환합니다. Netron WebSocket 리스너가 있는 엔드포인트에는 `'websocket'`을 사용하세요. React 전용 기본값인 `'auto'`는 서버에서는 HTTP를 초기화합니다. 브라우저에서는 HTTP를 초기화하기 전에 먼저 WebSocket 핸드셰이크를 완료해야 합니다. [전송 계층 선택](./transports.md#react-transport-selection)을 참고하세요.

> 설정 필드 이름은 정확히 일치해야 합니다. `gcTime`이 아니라 `cacheTime`이며, `retry`는 일반 숫자 **또는** `RetryConfig` 객체(`{ attempts, initialDelay?, maxDelay?, backoff?, retryCondition? }`)를 받습니다(`maxAttempts`는 존재하지 않습니다). `defaults`는 `{ queryOptions: … }` 형태가 아닌 평면(flat) 객체입니다.

## 훅 한눈에 보기 {#hooks-at-a-glance}

| 훅 | 형태 | 용도 |
| ---- | ---- | ------- |
| `useQuery` | 독립형 또는 프록시 | 서비스 메서드의 캐시된 데이터 페칭 |
| `useSensitiveQuery` | 독립형 | `pagehide`/hidden/blur 시 철회되고 SSR/탈수(dehydration)에서 제외되며 복원을 중복 제거하는 방문 범위 비공개 읽기 |
| `useMutation` | 독립형 또는 프록시 | 무효화 + 낙관적 업데이트를 지원하는 변경 호출 |
| `useInfiniteQuery` | 독립형 | 페이지네이션 / 커서 기반 쿼리 |
| `useQueries` | 독립형 | 병렬 쿼리 — 여러 개를 한 번에 실행, 선택적 `combine` 지원 |
| `useSubscription` | 독립형 | React 상태와 동기화되는 실시간 이벤트 구독 |
| `useService` | — | 메서드별 `.call` / `.useQuery` / `.useMutation`을 제공하는 타입 지정 서비스 프록시 |
| `createServiceHook` | — | 서비스 이름으로 커링(currying)된 `useService` |

컨텍스트 훅:

| 훅 | 용도 |
| ---- | ------- |
| `useNetronClient` / `useNetronClientSafe` | 컨텍스트에서 원시(raw) 클라이언트에 접근 |
| `useNetronConnection` | 반응형 연결 상태 |
| `useDefaults` | 프로바이더 수준 기본값 읽기 |
| `useHydration` | SSR 수화(hydration) 상태 |

> **프록시 vs. 독립형.** `useService` 프록시는 각 메서드마다 `.call`, `.useQuery`, `.useMutation`을 노출합니다. `useInfiniteQuery`, `useQueries`, `useSubscription`은 **독립형 훅**이므로 프록시의 메서드가 아닙니다. 직접 호출하고 `queryKey` / `queryFn`(또는 `event`)을 직접 구성해야 합니다.

## `useQuery` — 핵심 데이터 조회 훅 {#usequery--the-workhorse}

타입 지정 프록시를 통해 사용하는 방식(권장 — 위치 인자 배열을 전달하며, 프록시가 `queryKey`/`queryFn`을 제공하므로 옵션에서는 이를 생략합니다):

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

독립형 형태 — `queryKey` + `queryFn`을 직접 제공합니다:

```tsx
import { useQuery, useNetronClient } from '@omnitron-dev/netron-react';

const client = useNetronClient();
const { data } = useQuery<User>({
  queryKey: ['users', 'getUser', userId],
  queryFn: ({ signal }) => client.invoke('users', 'getUser', [userId], { signal }),
});
```

반환값(`QueryResult<T>`):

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
  refetchOnWindowFocus:        true,
  refetchOnReconnect:          true,
  refetchInterval:             60_000,   // number | false
  refetchIntervalInBackground: false,    // default false — skips hidden tabs
  retry:                       3,        // number | boolean | RetryConfig (capped at 10)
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

`RetryConfig`(`retry`가 객체인 경우):

```typescript
interface RetryConfig {
  attempts:        number;
  initialDelay?:   number;
  maxDelay?:       number;
  backoff?:        'exponential' | 'linear' | 'constant';
  retryCondition?: (error: Error, attempt: number) => boolean;
}
```

재시도는 기본 3회이며 상한은 `MAX_RETRIES = 10`으로 고정되어 있습니다. 재시도 불가능한 오류(`QueryCapacityError`를 포함하여 `retryable === false`인 경우), 중단/취소 오류, 인증 실패, 또는 재시도 불가능한 HTTP 상태(`ErrorCode.TOO_EARLY` 및 재시도 가능 코드 제외)가 발생하면 즉시 재시도를 중단합니다. 서버가 재시도 대기 창(`retryAfterMs` 또는 `details.retryAfter`)을 반환하면, `fetchWithRetry`는 `@omnitron-dev/netron-protocol`의 `retryDelayFloorMs(err)`를 사용하여 백오프 지연 시간과 서버 대기 창 중 더 큰 값을 적용하며, 필요한 대기 시간이 `maxDelay` 또는 타이머 한계(`2_147_483_647` ms)를 초과하면 즉시 거부(reject)합니다. 간격 폴링(interval polling)은 마운트된 옵저버들 간에 `(cache, delay, queryKey)`당 하나의 `setInterval`을 공유하며, `fetchStatus === 'fetching'`(대기열에 들어간 읽기 및 재시도 백오프 대기 포함)인 동안에는 틱(tick)을 건너뛰고, `refetchIntervalInBackground: true`가 설정되지 않은 한 숨겨진 탭에서는 일시 중지됩니다.

### 캐시 키 {#cache-key}

프록시 형태에서 키는 `[service, method, ...args]`입니다. 동일한 쿼리를 호출하는 두 컴포넌트는 데이터를 공유하며, 한 번의 무효화로 두 컴포넌트 모두 새로고침됩니다. 독립형 형태에서는 `queryKey`를 직접 제공합니다.

### `keepPreviousData` 옵션 {#keeppreviousdata}

`queryKey`가 변경될 때(페이지 이동, 필터링, 선택 전환 등), 새 키의 데이터가 로드되는 동안 로딩 상태로 화면이 비어 버리는 대신 이전 키의 데이터를 계속 표시합니다. 이어서 렌더링되는 이전 데이터에는 `isPreviousData: true` 플래그가 지정됩니다:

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

새 키의 요청이 완료되면 `isPreviousData`는 `false`로 돌아갑니다. `useQuery`, `useInfiniteQuery` 및 `useQueries`의 각 쿼리에서 지원됩니다. 계정이나 권한 경계를 넘나드는 경우에는 권한이 없는 뷰를 로드하는 동안 이전 주체(principal)의 스냅샷이 표시되지 않도록 `keepPreviousData`를 비활성화하세요([캐싱 — 계정 및 권한 경계](./caching.md#account-and-permission-boundaries) 참고).

## `useSensitiveQuery` — 방문 범위 비공개 읽기 {#usesensitivequery}

숨겨진 탭, 내비게이션 또는 접근 권한 변경 시 메모리에 남아 있어서는 안 되는 자격 증명, 복구 코드, 지갑 잔액 또는 기타 민감한 레코드를 표시할 때 `useSensitiveQuery<TData, TError>(options: SensitiveQueryOptions<TData, TError>)`를 사용하세요(`@omnitron-dev/netron-react` 및 `@omnitron-dev/netron-react/hooks`에서 내보내며, `@omnitron-dev/prism/netron`에서 `useNetronSensitiveQuery`로 다시 내보냅니다):

```tsx
import {
  useSensitiveQuery,
  useNetronClient,
  type SensitiveQueryOptions,
} from '@omnitron-dev/netron-react';

function RecoveryCodes({ visitId, sessionActive }: { visitId: string; sessionActive: () => boolean }) {
  const client = useNetronClient();
  const options: SensitiveQueryOptions<string[]> = {
    queryKey: ['account', 'recovery-codes'],
    queryFn: ({ signal }) => client.invoke('account', 'listRecoveryCodes', [], { signal }),
    visitKey: visitId,           // isolates this visit from earlier pending reads
    isSessionActive: sessionActive,
    clearOnWindowBlur: true,     // also withdraw on blur / missing document.hasFocus()
  };
  const { data, isLoading, refetch } = useSensitiveQuery(options);

  if (isLoading) return <Skeleton />;
  return <CodesList codes={data ?? []} onRefresh={() => void refetch()} />;
}
```

`SensitiveQueryOptions`는 `'queryKey' | 'queryFn' | 'enabled' | 'staleTime' | 'select' | 'onSuccess' | 'onError' | 'onSettled'`와 더불어 `isSessionActive?: () => boolean`, `clearOnWindowBlur?: boolean`(기본값 `false`), `visitKey?: string | number`를 받습니다. 자동 재시도(`retry: false`), 폴링, `placeholderData`, `initialData`, `keepPreviousData`, `refetchOnWindowFocus`, `refetchOnReconnect`는 의도적으로 제외되어 있습니다:

- **SSR 및 가시성 장벽:** SSR 중이거나, 비활성화되었거나, 숨겨짐/포커스 해제 상태일 때는 유휴(idle) 상태를 반환합니다(`QueryCache.dehydrate()`에서도 자동으로 제외됩니다). `pagehide`, 숨김 상태의 `visibilitychange`, 또는 `blur`(`clearOnWindowBlur: true`인 경우, `document.hasFocus()`를 통한 누락된 blur 감지 포함) 발생 시 `flushSync`를 통해 동기적으로 데이터를 철회하고 비공개 캐시 항목을 삭제하며 대기 중인 읽기를 중단합니다. `pagehide` 장벽은 `pageshow`가 도착할 때까지 옵저버 언마운트 및 새 방문 이후에도 유지됩니다.
- **방문 및 캐시 격리:** 정책, 세대(generation) 및 `visitKey`로 키가 지정된 비공개 캐시 네임스페이스에 항목을 저장하며, 동일한 공개 `queryKey`를 가진 일반 `useQuery` 항목과 격리되어 마운트 시 이전 리더(reader)로부터 시드(seed)되지 않습니다. 단, 공개 `remove`, `invalidate`, `cancelAll` 및 401/403 취소는 해당 공개 `queryKey`와 일치하는 모든 활성 민감 쿼리 변형에 여전히 도달합니다.
- **복원 중복 제거 및 `refetch()`:** `pageshow` / visible / focus를 통해 복귀하면 `staleTime`과 무관하게 캐시, 정책, 방문 및 키당 하나의 공유된 새 읽기를 트리거합니다. `refetch()`를 호출하면 공유하는 모든 옵저버에서 현재 비공개 결과를 동기적으로 철회하고 다시 페칭하기 전에 이전 읽기를 중단합니다(새로고침에 실패하면 `data`가 `undefined`로 초기화됩니다). 마지막 옵저버가 언마운트되면 완료된 결과는 즉시 만료되며, 진행 중인(in-flight) 읽기는 React StrictMode 재연결을 위해 마이크로태스크 하나 동안만 유지됩니다.

## `useMutation` — 쓰기 작업용 훅 {#usemutation--for-writes}

프록시를 통해 사용하는 방식(`mutationFn`은 자동으로 제공되며, `mutate`의 인자는 해당 메서드의 인자입니다):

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
| `mutate(variables)` | 결과를 기다리지 않고 실행하는(fire-and-forget) 뮤테이션 |
| `mutateAsync(variables)` | 결과의 `Promise`를 반환 |
| `isLoading` | 현재 실행 중인지 여부(`isPending`이 **아님**) |
| `isIdle` / `isSuccess` / `isError` | 상태 플래그 |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | 결과, 오류, 마지막으로 전달된 변수 |
| `context` | `onMutate`에서 반환된 값 |
| `reset()` | 상태를 다시 유휴(`idle`)로 초기화 |

옵션: `mutationFn`(독립형 전용), `mutationKey`, `onMutate`, `onSuccess(data, variables, context)`, `onError(error, variables, context)`, `onSettled(data, error, variables, context)`, `retry`, `retryDelay`, 그리고 `invalidateQueries: QueryKey[]`(성공 시 무효화됨).

### 낙관적 업데이트 {#optimistic-updates}

직접 읽기/쓰기(`get` / `set`)를 위해 `client.getQueryCache()`를 통해 캐시에 접근할 수 있으며, 클라이언트 자체는 `*Queries` 헬퍼(`cancelQueries`, `invalidateQueries`)를 노출합니다:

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

## `useSubscription` — 실시간 데이터 구독 {#usesubscription--live-data}

`useSubscription`은 **독립형 이벤트 기반** 훅입니다(서비스 프록시의 메서드가 아닙니다). WebSocket을 통해 전달되는 명명된 서버 이벤트를 구독합니다:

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

`SubscriptionResult`: `data`(최신 항목), `history`(수신된 항목, 최대 100개), `isConnected`, `isSubscribed`, `error`, `unsubscribe()`, `resubscribe()`, `clearHistory()`. 옵션: `event`(필수), `filter`, `transform`, `buffer`(`{ size, timeout, strategy }`), `enabled`, `onData`, `onError`, `onConnect`, `onDisconnect`. React 구독 관리자는 WebSocket이 다시 연결된 후 이벤트를 재등록합니다. 누락된 이벤트는 서비스의 커서나 새 스냅샷을 통해 복구하세요.

## `useInfiniteQuery` — 페이지네이션 {#useinfinitequery--pagination}

독립형 훅입니다. `queryKey`, 타입이 지정된 `pageParam`을 받는 `queryFn`, `getNextPageParam`, 그리고 `initialPageParam`을 제공합니다:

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

`InfiniteQueryResult`: `data`(`{ pages, pageParams }`), `fetchNextPage()` / `fetchPreviousPage()`, `hasNextPage` / `hasPreviousPage`, `isFetching` / `isFetchingNextPage` / `isFetchingPreviousPage`, `status`, `isLoading` / `isError` / `isSuccess`, `isPreviousData`, `refetch()`. 옵션으로 `getPreviousPageParam`, `staleTime`, `cacheTime`, `enabled`, `retry`, `onSuccess(data)` / `onError`와 더불어 `suspense`, `useErrorBoundary` 및 `keepPreviousData`(`useQuery`와 동일한 시맨틱)도 받을 수 있습니다.

> 무한 쿼리 타입(`InfiniteQueryOptions`, `InfiniteQueryResult`, `InfiniteData`, `InfiniteQueryFunctionContext`)은 패키지 루트에서 내보내집니다.

## `useQueries` — 병렬 읽기 {#usequeries--parallel-reads}

독립형 훅입니다. 각 항목은 `{ service, method, args }` 형태가 아니라 **전체 쿼리 설정**(`queryKey` + `queryFn` 및 모든 쿼리별 옵션)입니다. 선택적 `combine`을 사용하면 결과를 사용자 정의 값으로 축약(reduce)할 수 있습니다:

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

각 항목은 `QueryObserverResult<T>`(`isPreviousData`를 포함하여 `QueryResult`와 동일한 형태)이며, 모든 쿼리는 병렬로 실행됩니다. `suspense`, `useErrorBoundary` 및 `keepPreviousData`는 **쿼리별로** 적용됩니다.

## Suspense와 에러 바운더리 {#suspense--error-boundaries}

`useSuspenseQuery` 훅은 **존재하지 않습니다**. Suspense는 기존 훅의 **옵션**으로 제공됩니다 — `suspense: true`를 설정하면 진행 중인 페치(fetch)를 throw하여 가장 가까운 `<Suspense>` 바운더리가 데이터가 리졸브될 때까지 폴백(fallback)을 표시하도록 합니다:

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

`useErrorBoundary`는 쿼리 오류를 `error`로 반환하는 대신 가장 가까운 React 에러 바운더리로 다시 throw합니다. 선택적 에스컬레이션을 위해 불리언 또는 `(error) => boolean` 조건자(predicate)를 받습니다:

```tsx
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => (errorStatus(err) ?? err.httpStatus ?? 0) >= 500, // escalate only server errors
});
```

`suspense`와 `useErrorBoundary`는 모두 `useQuery`, `useInfiniteQuery` 및 `useQueries`의 각 쿼리에서 지원됩니다. (`suspense`가 켜져 있으면 쿼리 오류는 자동으로 에러 바운더리로 에스컬레이션됩니다.)

## `useService` — 타입이 지정된 프록시 {#useservice--typed-proxy}

권장되는 진입점입니다. 모든 메서드가 `.call`, `.useQuery`, `.useMutation`을 노출하는 프록시를 반환합니다.

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

타입은 임포트한 인터페이스로부터 그대로 전달되므로 스키마 동기화, 코드 생성, 형태 불일치(shape drift)가 발생하지 않습니다. (`useInfiniteQuery`, `useQueries`, `useSubscription`은 독립형 훅이므로 각 섹션을 참고하세요.)

### 커스텀 서비스 훅 {#custom-service-hook}

```tsx
import { createServiceHook } from '@omnitron-dev/netron-react';

export const useUsers = createServiceHook<UserService>('users');

function Component() {
  const users = useUsers();
  const { data } = users.getUser.useQuery([id]);
}
```

`createServiceHook(name, defaultOptions?)`는 서비스 이름으로 커링(currying)된 `useService`이며, 여러 컴포넌트가 동일한 서비스를 호출할 때 유용합니다.

## 인증 {#authentication}

`@omnitron-dev/netron-react/auth`는 인증 컨텍스트와 라우트 가드를 제공합니다. `config` 블록과 실제 로그인을 수행(예: Netron 인증 코어 태스크 실행)하고 `AuthResult`를 반환하는 `onLogin` 핸들러로 프로바이더를 구성하세요.

```tsx
import { AuthProvider, AuthGuard, GuestGuard, useAuth }
  from '@omnitron-dev/netron-react/auth';

function App() {
  return (
    <NetronProvider client={client}>
      <AuthProvider
        config={{
          refreshEndpoint:  '/auth/refresh',  // HTTP endpoint passed to AuthenticationClient
          logoutEndpoint:   '/auth/logout',   // HTTP endpoint passed to AuthenticationClient
          storage:          'local',          // 'local' | 'session' | 'memory'
          autoRefresh:      true,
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

`useAuth()`는 `{ isAuthenticated, user, login, logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole, hasAllRoles }`를 반환합니다. (`useUser`, `useIsAuthenticated`, `useAuthRequired`는 편의용 셀렉터입니다.) `AuthProvider`는 `AuthenticationClient`의 `cross-tab-sync` 이벤트를 수신하며 `AuthContext.roles` / `permissions`에서 직접 `user.roles`와 `user.permissions`를 추출합니다.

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

내보내는 가드 목록: `AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`.

## 멀티 백엔드 지원 {#multi-backend-support}

애플리케이션이 여러 Netron 서버(예: 하나는 인증용, 하나는 미디어용, 하나는 분석용)와 통신할 때는 **netron-browser**의 `createMultiBackendClient`와 `MultiBackendProvider`를 함께 사용하세요.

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

`MultiBackendClientOptions`는 `defaultBackend`와 모든 백엔드에 적용되는 `shared` 블록(타임아웃 / 헤더 / 인증)도 지원합니다. `routing`은 `patterns`와 명시적인 `services` 맵을 지원합니다.

### 백엔드 인식 훅 {#backend-aware-hooks}

| 훅 | 용도 |
| ---- | ---- |
| `useBackend(name)` | 이름으로 타입이 지정된 백엔드 클라이언트를 가져옵니다 |
| `useBackendConnectionState(name)` | 백엔드별 연결 상태 |
| `useBackendService(backend, service)` | 특정 백엔드에서 타입이 지정된 서비스를 가져옵니다 |
| `useBackendQuery(backend, query)` | 특정 백엔드에 대한 쿼리 |
| `useBackendMutation(backend, mutation)` | 특정 백엔드에 대한 뮤테이션 |
| `useAllBackendsConnected()` | 모든 백엔드가 연결된 경우에만 `true` |
| `useAnyBackendConnected()` | 하나 이상의 백엔드가 연결된 경우 `true` |

### 백엔드 인식 컴포넌트 {#backend-aware-components}

단일 명명 백엔드, 필수 백엔드 그룹, 페일오버 쌍을 사용한 실제 동작 예시는 [연결 인식 렌더링](./multi-backend.md#connection-aware-rendering)을 참고하세요.

## 연결 인식 렌더링 (단일 백엔드) {#connection-aware-rendering-single-backend}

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

**클라이언트**는 전반적인 캐시 작업을 노출하고, `QueryCache`(`client.getQueryCache()`를 통해 접근)는 키별 읽기/쓰기를 노출합니다.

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
| ------ | ---- |
| `invalidateQueries(filters?)` | 일치하는 쿼리를 stale 상태로 표시하며, 구독 중인 컴포넌트가 다시 패치합니다 |
| `removeQueries(filters?)` | 일치하는 쿼리를 캐시에서 제거합니다 |
| `cancelQueries(filters?)` | 진행 중인 일치 쿼리를 중단합니다 |
| `prefetchQuery(queryKey, (signal) => ..., { staleTime? })` | 렌더링 없이 캐시를 미리 워밍합니다(진행 중인 요청과 중복 제거되며, 읽기 큐가 가득 찬 경우 건너뜁니다) |
| `resetQueryScope()` / `getQueryScopeRevision()` | 쿼리 및 뮤테이션 캐시를 비우고 스코프 리비전을 증가시켜 `<NetronProvider>`가 연결을 다시 맺지 않고 옵저버를 리마운트하도록 합니다 |
| `clear()` | 모든 데이터를 삭제합니다 |
| `getQueryCache()` / `getMutationCache()` | 내부 캐시 인스턴스를 반환합니다(`getQueryCache().getReadStats()`는 집계된 읽기 허용 카운터를 반환합니다) |
| `getQueryState(queryKey)` | 쿼리의 전체 상태를 읽습니다 |
| `dehydrate()` / `hydrate(state)` | SSR(아래 참고) |

`QueryCache` 메서드 (`onMutate`에서 직접 읽기/쓰기 시 사용):

| 메서드 | 동작 |
| ------ | ---- |
| `get(queryKey)` | 구독하지 않고 캐시된 데이터를 읽습니다 |
| `set(queryKey, data, staleTime?)` | 캐시에 데이터를 씁니다 |
| `invalidate(queryKey)` | 단일 키를 stale 상태로 표시합니다 |
| `remove(queryKey)` | 단일 키를 제거합니다 |
| `findAll(filters?)` | 일치하는 쿼리 목록을 조회합니다 |
| `cancelAll(filters?)` | 일치하는 진행 중 쿼리를 중단합니다 |
| `subscribe(queryKey, observer, cacheTime?)` | 저수준 변경 구독을 등록합니다 |

필터는 단순 키 배열이 **아니라** `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }` 형태의 `QueryFilters` 객체입니다. 부분 키 매칭이 기본 동작입니다.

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

SSR 모드를 사용하려면 클라이언트 설정에 `ssr: { enabled: true, dehydrateTimeout? }`를 지정하세요. `useHydration()`은 첫 번째 렌더링에서 하이드레이션 불일치를 피해야 하는 컴포넌트를 위해 하이드레이션 플래그를 노출합니다. 또한 `<NetronProvider>`는 초기 렌더링과 이펙트 실행 사이에 발생하는 쿼리 스코프 변경에 대해 `dehydratedState` 하이드레이션을 보호하므로, 인증이나 스코프 초기화 이후 오래된 SSR 데이터가 적용되지 않습니다.

## 상태 관리 {#state-management}

`netron-react`는 범용 상태 관리 라이브러리를 제공하지 **않습니다**. (이전에 내보내지 않던 `state/` 아톰 모듈은 제거되었으며, `@omnitron-dev/netron-react/state` 서브패스는 존재하지 않습니다.) 로컬 UI 상태에는 React 기본 프리미티브를 사용하고, 앱 수준 스토어에는 `@omnitron-dev/prism/state`의 Prism `createPrismStore` / `createPersistedStore`(버전 인식 영속성 지원)를 사용하는 것을 권장합니다. 서버 상태는 별도 스토어가 아닌 쿼리 캐시에 두어야 합니다.

## 개발자 도구 {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **스캐폴딩 상태이며 아직 렌더링되지 않습니다.** `NetronDevtools`는 현재 `null`을 렌더링하는 플레이스홀더입니다(전체 패널 구현은 예정되어 있습니다). `/devtools` 서브패스는 로깅 헬퍼(`setLogger`, `getLogger`, `setLogLevel`, `log`)와 `DevToolsConfig` 타입도 함께 내보냅니다. 아직은 시각적 개발자 도구 패널에 의존하지 마세요.

## 테스트 {#testing}

`@omnitron-dev/netron-react/test`는 인메모리 테스트 프로바이더와 모킹 헬퍼를 제공합니다(실제 WebSocket / fetch를 사용하지 않음).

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

`TestNetronProvider`는 `testConfig`(이를 기반으로 클라이언트를 생성함) 또는 `createTestClient`로 직접 생성한 `client`를 받으며, `services` prop은 없습니다. 모킹은 `service.method` 쌍으로 매칭되며 **정적인** `response`나 throw할 `error`로 응답합니다. `delay`는 모킹별로 지정하며, `defaultDelay`가 폴백으로 사용됩니다. 호출별 함수 형태는 지원되지 않으므로, 인자에 따라 응답이 달라져야 하는 모킹은 이 방식 대신 직접 구성한 클라이언트에 작성해야 합니다.

`createMockService<T>(implementations)`는 별도의 도구이며, 동적으로 동작할 수 있는 메서드 구현체 객체 **하나**를 인자로 받습니다. 서비스 인스턴스가 필요한 곳에 주입할 수 있는 일반 스텁(stub) 객체를 반환하며, 프로바이더에 아무것도 등록하지 않습니다.

훅 테스트의 경우 `createWrapper(client?, testConfig?)`가 동일한 프로바이더를 감싸는 `renderHook` 래퍼를 반환합니다.

또한 `createTestClient`, 쿼리 헬퍼 `waitForQuery` / `createQueryKey`, 단언 헬퍼 `expectLoading` / `expectSuccess` / `expectError`, 타이머 유틸리티 `advanceTimersAndFlush` / `nextTick`도 함께 내보냅니다.

## 서브패스 {#subpaths}

이 패키지는 정확히 다음 진입점들을 노출합니다.

| 서브패스 | 구성 요소 |
| ------- | -------- |
| `@omnitron-dev/netron-react` | 루트 — 클라이언트, 프로바이더, 모든 훅(`useSensitiveQuery`, `SensitiveQueryOptions`), 캐시 클래스(`QueryCapacityError`, `QueryLimits`), 멀티 백엔드, 컨텍스트 훅 |
| `@omnitron-dev/netron-react/hooks` | 개별 훅 모음(`useQuery`, `useSensitiveQuery`, `useMutation`, …) |
| `@omnitron-dev/netron-react/cache` | `QueryCache`, `MutationCache`, `SubscriptionManager`, `QueryCapacityError`, `QueryLimits`, 키 유틸리티 |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`, `useAuth`, 가드(`AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`) |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools`(플레이스홀더) + 로깅 헬퍼 |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`, `createMockService`, 테스트 유틸리티 |

`NetronReactClient`, `MultiBackendProvider`, 멀티 백엔드 훅 및 `useService`는 모두 **루트** 진입점에 있으며, `/core`, `/service`, `/multi-backend`, `/state` 서브패스는 존재하지 않습니다.

## 모범 사례 {#best-practices}

- **원시 `useQuery`보다 `useService`를 우선 사용하세요.** 인터페이스에서 타입이 전달되므로 리팩터링이 안전합니다.
- **백엔드당 하나의 클라이언트를 유지하세요.** 수명이 긴 싱글톤으로 취급해야 하며, 렌더링 시마다 다시 생성하면 캐시와 연결이 파괴됩니다.
- **합리적인 가장 넓은 필터로 무효화하세요.** 여러 뷰에 영향을 주는 뮤테이션은 공유되는 가장 넓은 접두사 수준에서 `invalidateQueries({ queryKey })`를 호출해야 합니다.
- **`select`를 사용해 슬라이스를 추출하세요.** `data`의 일부만 변경될 때 불필요한 리렌더링을 줄여줍니다.
- **페이징 및 필터링에는 `keepPreviousData`를 사용하세요.** 키가 바뀔 때 UI가 빈 화면으로 깜빡이는 현상을 방지합니다.
- **빠른 피드백을 위해 낙관적 업데이트(optimistic updates)를 활용하세요.** 오류 시 `onError`에서 롤백하고 `onSettled`에서 무효화하세요.
- **조건부 쿼리에는 `enabled: false`를 사용하세요.** 컴포넌트에서 조기 반환(early return)하는 것보다 낫습니다(캐시와 훅 호출 순서를 유지합니다).

## 안티패턴 {#anti-patterns}

- **반복문이나 조건문 내부에서 `useQuery`를 호출하는 행위.** React 훅 규칙에 위배되므로 동적 집합에는 `useQueries`를 사용하세요.
- **쿼리 결과를 컴포넌트 상태에 저장하는 행위.** 캐시 공유의 이점을 잃게 되므로 대신 캐시에서 직접 읽으세요.
- **`useSuspenseQuery` 훅을 찾으려는 시도.** 해당 훅은 존재하지 않으며, `useQuery`에 `suspense: true`를 전달하세요.
- **`invalidateQueries`에 단순 키 배열을 전달하는 행위.** `{ queryKey: [...] }` 형태의 `QueryFilters` 객체를 전달해야 합니다.
- **프로바이더 재시도 위에 커스텀 재시도를 중첩하는 행위.** 재시도가 중복되면 실패 부하가 증폭됩니다.
- **라우트마다 `<MultiBackendProvider>`를 마운트하는 행위.** 앱 수준 상태이므로 루트에 한 번만 마운트하세요.
- **서버가 이벤트를 발행하는데도 `useSubscription` 대신 폴링을 사용하는 행위.** 구독 방식이 리소스 효율이 더 높고 응답성도 뛰어납니다.

## 관련 문서 {#see-also}

- [netron-browser](./browser.md) — 기반 전송(transport) 계층
- [캐싱](./caching.md) — 캐시 내부 구조 및 무효화
- [SSR](./ssr.md) — 서버 렌더링 및 하이드레이션
- [테스트](./testing.md) — 테스트 프로바이더 및 모킹
- [멀티 백엔드](./multi-backend.md) — 다중 서버 라우팅
- [Prism](../prism/index.md) — 이 훅들과 함께 사용하는 UI 컴포넌트
- [프론트엔드 개요](../overview.md) — 세 패키지 간의 전체 구조
