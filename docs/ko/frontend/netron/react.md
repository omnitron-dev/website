---
sidebar_position: 4
id: "ko/frontend/netron/react"
slug: "/ko/docs/frontend/netron/react"
title: "netron-react (React 바인딩)"
description: "Netron RPC를 위한 프로덕션 수준 React 바인딩 — 타입 안전 훅, 멀티 백엔드, 인증 기능을 제공합니다."
locale: "ko"
canonicalId: "frontend/netron/react"
canonicalSha256: "93eed083fb133c35"
---

# netron-react {#netron-react}

`@omnitron-dev/netron-react`는 [netron-browser](./browser.md) 위에 구축된 **선택적 React 레이어**입니다. 쿼리, 뮤테이션, 구독(subscription), 무한 쿼리(infinite query)를 위한 타입 안전 훅, 쿼리 + 뮤테이션 캐시, 멀티 백엔드 지원, 라우트 가드가 포함된 인증 시스템, 그리고 개발자 도구(devtools) 스캐폴딩을 포함한 React 18+ / 19 바인딩을 제공합니다.

> **프론트엔드에서 React를 사용하는 경우에만 설치하세요.** Vue / Svelte / Solid / Angular / Lit / 바닐라 JS 환경에서는 [`netron-browser`](./browser.md)를 직접 사용하고 프레임워크의 반응성(reactivity) 기본 요소로 호출을 감싸서 사용하세요.
>
> **`@omnitron-dev/titan/netron`의 서버 측 Netron과 혼동하지 마세요.** 해당 패키지는 Titan 프레임워크의 일부입니다. 이 패키지는 `netron-browser`를 통해 서버와 통신합니다.

React Server Component 애플리케이션에서는 프로바이더를 렌더링하는 클라이언트 컴포넌트 내부에서 Netron 클라이언트를 생성하세요. 배포된 패키지의 루트, 훅, 인증 및 React 테스트 엔트리에는 클라이언트 지시어(`'use client'`)가 유지되어 있습니다. 서버 측 코드는 `@omnitron-dev/netron-react/cache`를 직접 임포트할 수 있으며, CommonJS 소비자는 ESM 소비자와 동일한 `@omnitron-dev/netron-protocol` 내보내기(`TitanError`, `ErrorCode`, `isRetryableError`)를 해석합니다.

`packages/netron-react/src/` 기준으로 검증되었습니다(세 가지 쿼리 훅 모두에서 데이터 레이어 동작이 동일하며, 외부 데이터 페칭 의존성이 없습니다).

```bash
pnpm add @omnitron-dev/netron-react @omnitron-dev/netron-browser
```

`netron-browser`는 피어 의존성(peer dependency)이므로 두 패키지를 함께 설치하세요.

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

`new NetronReactClient(config)`와 `createNetronClient(config)` 팩토리는 동일한 React 클라이언트를 반환합니다. Netron WebSocket 리스너가 있는 엔드포인트에는 `'websocket'`을 사용하세요. React 전용 `'auto'` 기본값은 서버에서 HTTP를 초기화하며, 브라우저에서는 HTTP를 초기화하기 전에 먼저 WebSocket 핸드셰이크를 완료해야 합니다. 자세한 내용은 [전송 방식 선택](./transports.md#react-transport-selection)을 참고하세요.

> 설정 필드 이름은 정확히 일치해야 합니다. `gcTime`이 아니라 `cacheTime`이며, `retry`는 일반 숫자 **또는** `RetryConfig` 객체(`{ attempts, initialDelay?, maxDelay?, backoff?, retryCondition? }`)를 받습니다(`maxAttempts`는 존재하지 않습니다). `defaults`는 `{ queryOptions: … }` 형태가 아니라 평면 객체(flat object)입니다.

## 훅 한눈에 보기 {#hooks-at-a-glance}

| Hook | Form | Purpose |
| ---- | ---- | ------- |
| `useQuery` | 독립형 또는 프록시 | 서비스 메서드의 캐시된 데이터 페칭 |
| `useSensitiveQuery` | 독립형 | `pagehide`/hidden/blur 시 철회되고 SSR/탈수(dehydration)에서 제외되며 복원을 중복 제거하는 방문 범위 비공개 읽기 |
| `useMutation` | 독립형 또는 프록시 | 무효화(invalidation) + 낙관적 업데이트를 포함한 변경 호출 |
| `useInfiniteQuery` | 독립형 | 페이지네이션 / 커서 기반 쿼리 |
| `useQueries` | 독립형 | 병렬 쿼리 — 여러 개를 동시에 실행, 선택적 `combine` 지원 |
| `useSubscription` | 독립형 | React 상태와 동기화되는 실시간 이벤트 구독 |
| `useService` | — | 메서드별 `.call` / `.useQuery` / `.useMutation`을 제공하는 타입 안전 서비스 프록시 |
| `createServiceHook` | — | 서비스 이름으로 커링(currying)된 `useService` |

컨텍스트 훅도 함께 제공됩니다:

| Hook | Purpose |
| ---- | ------- |
| `useNetronClient` / `useNetronClientSafe` | 컨텍스트에서 원시 클라이언트(raw client) 접근 |
| `useNetronConnection` | 반응형 연결 상태 |
| `useDefaults` | 프로바이더 수준 기본값 읽기 |
| `useHydration` | SSR 하이드레이션 상태 |

> **프록시 방식 vs. 독립형 방식.** `useService` 프록시는 메서드별로 `.call`, `.useQuery`, `.useMutation`을 노출합니다. 반면 `useInfiniteQuery`, `useQueries`, `useSubscription`은 **독립형 훅**이므로 프록시의 메서드가 아닙니다. 이 훅들은 직접 호출하고 `queryKey` / `queryFn`(또는 `event`)을 직접 구성해야 합니다.

## `useQuery` — 핵심 데이터 조회 훅 {#usequery--the-workhorse}

타입 안전 프록시를 통해 호출하는 방식(권장 — 위치 기반 인자 배열을 전달하며, 프록시가 `queryKey`/`queryFn`을 제공하므로 옵션에서 생략합니다):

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

독립형(standalone) 형식 — `queryKey` + `queryFn`을 직접 제공합니다:

```tsx
import { useQuery, useNetronClient } from '@omnitron-dev/netron-react';

const client = useNetronClient();
const { data } = useQuery<User>({
  queryKey: ['users', 'getUser', userId],
  queryFn: ({ signal }) => client.invoke('users', 'getUser', [userId], { signal }),
});
```

반환되는 값(`QueryResult<T>`):

```typescript
interface QueryResult<TData, TError = NetronError> {
  data:             TData | undefined;
  error:            TError | null;
  status:           'idle' | 'loading' | 'success' | 'error';
  isLoading:        boolean;
  isError:          boolean;
  isSuccess:        boolean;
  isIdle:           boolean;
  isFetching:       boolean;   // true also when refetching cached data
  isRefetching:     boolean;   // fetching while not in the initial load
  isStale:          boolean;
  isPreviousData:   boolean;   // true while keepPreviousData carries a prior key over
  lastReadRevision: number;    // monotonic revision advancing once per accepted cache read
  isReadConfirmed:  boolean;   // true only when displayed value comes from an accepted read for this key
  dataUpdatedAt:    number;
  errorUpdatedAt:   number;
  refetch:          () => Promise<QueryResult<TData, TError>>;
  remove:           () => void; // drop this query from the cache
}
```

### 수락된 읽기 관찰하기 (`QueryRead`) {#observing-an-accepted-read}

`useQuery`, `useQueries`, `useInfiniteQuery` 및 `useSensitiveQuery`는 `QueryRead`(`{ lastReadRevision, isReadConfirmed }`)를 확장합니다:

- `lastReadRevision`은 `0`에서 시작하며 모든 옵저버에 걸쳐 수락된 캐시 읽기당 한 번씩 단조 증가합니다(페이로드나 타임스탬프가 동일한 경우에도 증가).
- `isReadConfirmed`는 표시된 값이 현재 키에 대해 수락된 읽기에서 온 경우에만 `true`가 됩니다. 백그라운드 새로고침 중에는 첫 번째 실패가 발생하기 전까지 `true`로 유지되며, 재시도 백오프(`onBackoff`), 로컬 캐시 쓰기(`set`/`update`), `invalidate`, 오류, 선택(selection) 오류, `initialData`/`placeholderData`/`keepPreviousData`, 하이드레이션된 SSR 스냅샷, 또는 무효화된 무한 쿼리에 페이지를 추가할 때 즉시 `false`로 초기화됩니다.
- **수동 비활성 옵저버(`QueryObserverOptions`):** `useQuery`와 `useQueries`는 RPC 작업을 디스패치하지 않고 공유 키를 관찰할 수 있도록 `queryFn` **없이** `{ queryKey, enabled: false }`를 허용합니다(`queryFn` 없이 `refetch()`를 호출하면 현재 커밋된 스냅샷을 반환합니다).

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

재시도는 기본적으로 3회 시도이며 최대 `MAX_RETRIES = 10`으로 하드 제한됩니다. 재시도 불가능한 오류(`QueryCapacityError`를 포함한 `retryable === false`), 중단/취소 오류, 인증 실패, 또는 재시도 불가능한 HTTP 상태(`ErrorCode.TOO_EARLY` 및 재시도 가능한 코드 제외)에서는 즉시 재시도를 중단합니다. 서버가 재시도 대기 창(`retryAfterMs` 또는 `details.retryAfter`)을 반환하면 `fetchWithRetry`는 `@omnitron-dev/netron-protocol`의 `retryDelayFloorMs(err)`를 사용하여 백오프 지연 시간과 서버 대기 창 중 더 큰 값을 준수하며, 필요한 대기 시간이 `maxDelay` 또는 타이머 한도(`2_147_483_647` ms)를 초과하면 즉시 거부(reject)합니다. 인터벌 폴링은 마운트된 옵저버들 사이에서 `(cache, delay, queryKey)`당 하나의 `setInterval`을 공유하고, `fetchStatus === 'fetching'`(대기열에 추가된 읽기 및 재시도 백오프 대기 포함) 동안에는 틱(tick)을 건너뛰며, `refetchIntervalInBackground: true`가 설정되지 않은 한 숨겨진 탭에서는 일시 중지됩니다.

### 캐시 키 {#cache-key}

프록시 형식에서 캐시 키는 `[service, method, ...args]`입니다. 동일한 쿼리를 호출하는 두 컴포넌트는 데이터를 공유하며, 한 번의 무효화로 두 컴포넌트가 모두 새로고침됩니다. 독립형 형식에서는 `queryKey`를 직접 제공합니다.

### `keepPreviousData` {#keeppreviousdata}

`queryKey`가 변경될 때(페이지네이션, 필터링, 선택 항목 전환 등) 로딩 상태로 화면을 비우는 대신 새 키가 로드되는 동안 이전 키의 데이터를 계속 표시합니다. 이어서 렌더링된 데이터에는 `isPreviousData: true` 플래그가 설정됩니다:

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

새 키의 요청이 완료되면 `isPreviousData`는 `false`로 돌아가며, `previousDataRef`가 `{ key, data, dataUpdatedAt }`를 하나로 묶어 관리하므로 키 오류, 클라이언트 변경 또는 캐시 제거 시 오래된 데이터는 즉시 폐기됩니다. `useQuery`, `useInfiniteQuery` 및 `useQueries`의 개별 쿼리 단위에서 지원됩니다. 계정이나 권한 경계를 넘나들 때는 권한 없는 뷰를 로드하는 동안 이전 주체(principal)의 스냅샷이 표시되지 않도록 `keepPreviousData`를 비활성화하세요([캐싱 — 계정 및 권한 경계](./caching.md#account-and-permission-boundaries) 참고).

## `useSensitiveQuery` — 방문 범위 비공개 읽기 {#usesensitivequery}

숨겨진 탭 전환, 내비게이션 또는 접근 권한 변경 이후 메모리에 남아서는 안 되는 자격 증명, 복구 코드, 지갑 잔액 또는 기타 민감한 레코드를 표시할 때 `useSensitiveQuery<TData, TError>(options: SensitiveQueryOptions<TData, TError>)`(`@omnitron-dev/netron-react` 및 `@omnitron-dev/netron-react/hooks`에서 내보내며 `@omnitron-dev/prism/netron`에서 `useNetronSensitiveQuery`로 다시 내보냄)를 사용하세요:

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

`SensitiveQueryOptions`는 `'queryKey' | 'queryFn' | 'enabled' | 'staleTime' | 'select' | 'onSuccess' | 'onError' | 'onSettled'`와 함께 `isSessionActive?: () => boolean`, `clearOnWindowBlur?: boolean`(기본값 `false`), `visitKey?: string | number`를 받습니다. 자동 재시도(`retry: false`), 폴링, `placeholderData`, `initialData`, `keepPreviousData`, `refetchOnWindowFocus` 및 `refetchOnReconnect`는 의도적으로 제외되어 있습니다:

- **SSR 및 가시성 장벽(visibility barriers):** SSR 중이거나 비활성화되었거나 숨겨짐/블러(blur) 상태일 때는 유휴(idle) 상태를 반환합니다(`QueryCache.dehydrate()`에서 자동으로 제외됩니다). `pagehide`, 숨김 상태로의 `visibilitychange`, 또는 `blur`(`clearOnWindowBlur: true`인 경우 `document.hasFocus()`를 통한 누락된 blur 강제 처리 포함) 발생 시 `flushSync`를 통해 동기적으로 철회하고, 비공개 캐시 항목을 삭제하며, 대기 중인 읽기를 중단합니다. `pagehide` 장벽은 `pageshow`가 도착할 때까지 옵저버 언마운트와 새로운 방문 전반에 걸쳐 유지됩니다.
- **방문 및 캐시 격리:** 정책, 세대(generation) 및 `visitKey`를 키로 하는 비공개 캐시 네임스페이스에 항목을 저장하여 동일한 공개 `queryKey`를 가진 일반 `useQuery` 항목과 격리되며, 마운트 시 이전 리더(departing reader)로부터 절대 시드(seed)되지 않습니다. 공개 `remove`, `invalidate`, `cancelAll` 및 401/403 취소는 해당 공개 `queryKey`와 일치하는 모든 활성 민감(sensitive) 변형에도 여전히 적용됩니다.
- **중복 제거된 복원 및 `refetch()`:** `pageshow` / visible / focus를 통해 복귀하면 `staleTime`과 무관하게 캐시, 정책, 방문 및 키당 하나의 공유된 최신 읽기를 트리거합니다. `refetch()`를 호출하면 공유 옵저버 전반에 걸쳐 현재 비공개 결과를 동기적으로 철회하고 다시 페칭하기 전에 기존 읽기를 중단합니다(새로고침에 실패하면 `data`가 `undefined`로 지워집니다). 마지막 옵저버가 언마운트되면 완료된 결과는 즉시 만료되며, 진행 중인(in-flight) 읽기는 React StrictMode 재연결을 위해 마이크로태스크(microtask) 한 번 동안 유지됩니다.

## `useMutation` — 쓰기 작업용 훅 {#usemutation--for-writes}

프록시를 통한 호출(`mutationFn`이 자동으로 제공되며, `mutate`의 인자는 해당 메서드의 인자입니다):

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

| Field | Purpose |
| ----- | ------- |
| `mutate(variables)` | 실행 후 결과를 기다리지 않는(fire-and-forget) 뮤테이션 |
| `mutateAsync(variables)` | 결과의 `Promise`를 반환 |
| `isLoading` | 현재 실행 중 여부(`isPending`이 **아님**) |
| `isIdle` / `isSuccess` / `isError` | 상태 플래그 |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | 결과, 오류, 마지막으로 전달된 variables |
| `context` | `onMutate`에서 반환된 값 |
| `reset()` | 상태를 다시 idle로 초기화 |

옵션: `mutationFn`(독립형 전용), `mutationKey`, `onMutate`, `onSuccess(data, variables, context)`, `onError(error, variables, context)`, `onSettled(data, error, variables, context)`, `retry`, `retryDelay`, 그리고 `invalidateQueries: QueryKey[]`(성공 시 무효화됨).

### 낙관적 업데이트 {#optimistic-updates}

직접적인 읽기/쓰기(`get` / `set`)를 위해 `client.getQueryCache()`를 통해 캐시에 접근하며, 클라이언트 자체는 `*Queries` 헬퍼(`cancelQueries`, `invalidateQueries`)를 노출합니다:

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

`useSubscription`은 **독립형 이벤트 기반** 훅입니다(서비스 프록시의 메서드가 아닙니다). 최초 연결 및 재연결 시 네이티브 Netron 와이어 태스크(`CORE_TASK_SUBSCRIBE`, `CORE_TASK_UNSUBSCRIBE`, 수신 `CORE_TASK_EMIT`)를 사용하며, `<NetronProvider>`(`backend` 생략)와 `<MultiBackendProvider>`(WebSocket 백엔드를 지정하는 `backend` 전달) 모두에서 동작하고, 서버의 `emit` 인자들을 튜플 형태로 전달합니다:

```tsx
import { useSubscription } from '@omnitron-dev/netron-react';

function LiveOrders() {
  const { data, history, isConnected, isSubscribed, status, generation, gap, error } =
    useSubscription<[Order]>({
      event:  'orders.updated',
      // Under MultiBackendProvider, select the WebSocket backend: backend: 'streams',
      filter: ([o]) => o.tier === 'pro',
      onData: ([o]) => console.log('new order', o.id),
      onGap:  (reason) => console.warn('reconcile missed events:', reason), // 'disconnect' | 'buffer' | 'unconfirmed'
    });

  return (
    <div>
      <Status connected={isConnected} status={status} generation={generation} gap={gap} />
      <OrderStream items={history} latest={data?.[0]} />
    </div>
  );
}
```

`SubscriptionResult`: `data`(최신 항목), `history`(수신된 항목, 최대 100개 제한), `isConnected`, `isSubscribed`, `status`(`SubscriptionStatus`: `'idle' | 'disconnected' | 'pending' | 'accepted' | 'refused' | 'unconfirmed'`), `generation`(연결당 단조 증가 카운터), `gap`(누락된 이벤트 카운터), `error`, `unsubscribe()`, `resubscribe()`, `clearHistory()`. 옵션: `event`(필수), `backend`(`MultiBackendProvider`에서는 필수, `NetronProvider`에서는 사용 금지), `filter`, `transform`, `buffer`(`{ size, timeout, strategy }`), `enabled`, `onData`, `onGap(reason: SubscriptionGap)`, `onError`, `onConnect`, `onDisconnect`.

`isSubscribed`와 `onConnect`는 **서버로부터 `accepted` 응답(`null`/`undefined` 또는 `{ success: true }`)을 받은 후에만** 실행됩니다. 원격에서 거부 응답이 오면 `status: 'refused'`로 설정되며, 전송/타임아웃 오류나 잘못된 페이로드가 발생하면 `'unconfirmed'`로 설정됩니다. `resubscribe()`를 호출하면 거부되거나 미확인 상태인 구독을 요청 시 재시도하며, 구독 해지(unsubscribe) 시 버퍼링된 훅 업데이트가 취소됩니다. 폴백 HTTP 폴링을 일시 중단하기 전에 현재 백엔드, 이벤트, 접근 범위, `generation` 및 `gap`에 대한 신뢰할 수 있는(authoritative) 읽기를 먼저 완료하세요.

## `useInfiniteQuery` — 페이지네이션 {#useinfinitequery--pagination}

독립형 훅입니다. `queryKey`, 타입이 지정된 `pageParam`을 전달받는 `queryFn`, `getNextPageParam`, 그리고 `initialPageParam`을 전달합니다.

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

`InfiniteQueryResult`는 `data` (`{ pages, pageParams }`), `fetchNextPage()` / `fetchPreviousPage()`, `hasNextPage` / `hasPreviousPage`, `isFetching` / `isFetchingNextPage` / `isFetchingPreviousPage`, `status`, `isLoading` / `isError` / `isSuccess`, `isPreviousData`, `lastReadRevision`, `isReadConfirmed`, `refetch()`를 제공합니다. 옵션으로는 `getPreviousPageParam`, `staleTime`, `cacheTime`, `enabled`, `retry`, `onSuccess(data)` / `onError`와 더불어 `suspense`, `useErrorBoundary`, `keepPreviousData`도 지원합니다(`useQuery`와 동일한 동작 의미).

> 무한 쿼리 타입(`InfiniteQueryOptions`, `InfiniteQueryResult`, `InfiniteData`, `InfiniteQueryFunctionContext`)은 패키지 루트에서 내보내집니다.

## `useQueries` — 병렬 읽기 {#usequeries--parallel-reads}

독립형 훅입니다. 각 항목은 `{ service, method, args }` 형태가 아니라 **전체 쿼리 설정**(`queryKey` + `queryFn` 및 쿼리별 옵션)입니다. 선택 사항인 `combine`은 여러 결과를 하나의 사용자 지정 값으로 축약합니다.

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

`combine` 사용 시:

```tsx
const { users, posts } = useQueries({
  queries: [
    { queryKey: ['users', 'list'], queryFn: () => client.invoke('users', 'list', []) },
    { queryKey: ['posts', 'list'], queryFn: () => client.invoke('posts', 'list', []) },
  ],
  combine: ([u, p]) => ({ users: u.data ?? [], posts: p.data ?? [] }),
});
```

각 항목은 `QueryObserverResult<T>`(`QueryResult`와 동일한 구조이며 `isPreviousData`, `lastReadRevision`, `isReadConfirmed`를 포함하고 `queryFn` 없는 수동 `{ queryKey, enabled: false }` 항목도 허용)이며, 모든 쿼리는 병렬로 실행됩니다. `suspense`, `useErrorBoundary`, `keepPreviousData`는 **쿼리별로** 적용됩니다.

## Suspense 및 에러 바운더리 {#suspense--error-boundaries}

`useSuspenseQuery` 훅은 **없습니다**. Suspense는 기존 훅의 **옵션**으로 제공됩니다. `suspense: true`를 지정하면 훅이 진행 중인 fetch를 throw하여 데이터가 해결될 때까지 가장 가까운 `<Suspense>` 바운더리가 fallback을 표시하도록 합니다.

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

`useErrorBoundary`는 쿼리 에러를 `error`로 반환하는 대신 가장 가까운 React 에러 바운더리로 다시 throw합니다. 불리언 값 또는 선택적 에스컬레이션을 위한 조건 함수 `(error) => boolean`을 받습니다.

```tsx
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => (errorStatus(err) ?? err.httpStatus ?? 0) >= 500, // escalate only server errors
});
```

`suspense`와 `useErrorBoundary`는 모두 `useQuery`, `useInfiniteQuery` 그리고 `useQueries`의 개별 쿼리에서 지원됩니다. (`suspense`가 켜져 있으면 쿼리 에러가 자동으로 에러 바운더리로 전달됩니다.)

## `useService` — 타입이 지정된 프록시 {#useservice--typed-proxy}

권장되는 진입점입니다. 모든 메서드가 `.call`, `.useQuery`, `.useMutation`을 노출하는 프록시를 반환합니다.

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

타입은 가져온 인터페이스에서 그대로 전달되므로 스키마 동기화, 코드 생성, 형태 불일치가 없습니다. (`useInfiniteQuery`, `useQueries`, `useSubscription`은 독립형이므로 해당 섹션을 참고하시기 바랍니다.)

### 사용자 지정 서비스 훅 {#custom-service-hook}

```tsx
import { createServiceHook } from '@omnitron-dev/netron-react';

export const useUsers = createServiceHook<UserService>('users');

function Component() {
  const users = useUsers();
  const { data } = users.getUser.useQuery([id]);
}
```

`createServiceHook(name, defaultOptions?)`는 서비스 이름으로 커링된 `useService`입니다. 여러 컴포넌트가 동일한 서비스를 호출할 때 유용합니다.

## 인증 {#authentication}

`@omnitron-dev/netron-react/auth`는 인증 컨텍스트와 라우트 가드를 제공합니다. `config` 블록과 실제 로그인을 수행(예: Netron 인증 core-task 실행)하여 `AuthResult`를 반환하는 `onLogin` 핸들러로 프로바이더를 설정합니다.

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

`useAuth()`는 `{ isAuthenticated, user, login, logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole, hasAllRoles }`를 반환합니다. (`useUser`, `useIsAuthenticated`, `useAuthRequired`는 편의용 셀렉터입니다.) `AuthProvider`는 `AuthenticationClient`의 `cross-tab-sync` 이벤트를 수신하고 `AuthContext.roles` / `permissions`에서 `user.roles`와 `user.permissions`를 직접 추출합니다.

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

내보내지는 가드: `AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`.

## 멀티 백엔드 지원 {#multi-backend-support}

앱이 여러 Netron 서버(예: 인증용 서버, 미디어용 서버, 분석용 서버)와 통신할 때는 (**netron-browser**의) `createMultiBackendClient`와 `MultiBackendProvider`를 함께 사용합니다.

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

`MultiBackendClientOptions`는 `defaultBackend`와 `shared` 블록(모든 백엔드에 적용되는 타임아웃 / 헤더 / 인증)도 받으며, `routing`은 `patterns`와 명시적인 `services` 맵을 지원합니다.

### 백엔드 인식 훅 {#backend-aware-hooks}

| 훅 | 용도 |
| ---- | ------- |
| `useBackend(name)` | 이름으로 타입이 지정된 백엔드 클라이언트 가져오기 |
| `useBackendConnectionState(name)` | 백엔드별 연결 상태 |
| `useBackendService(backend, service)` | 특정 백엔드의 타입이 지정된 서비스 |
| `useBackendQuery(backend, query)` | 특정 백엔드에 대한 쿼리 |
| `useBackendMutation(backend, mutation)` | 특정 백엔드에 대한 뮤테이션 |
| `useAllBackendsConnected()` | 모든 백엔드가 연결된 경우에만 `true` |
| `useAnyBackendConnected()` | 하나 이상의 백엔드가 연결된 경우 `true` |

### 백엔드 인식 컴포넌트 {#backend-aware-components}

단일 명명된 백엔드, 필수 백엔드 그룹, 장애 조치(failover) 쌍을 사용하는 실제 동작 예제는 [연결 상태 인식 렌더링](./multi-backend.md#connection-aware-rendering)을 참고하시기 바랍니다.

## 연결 상태 인식 렌더링(단일 백엔드) {#connection-aware-rendering-single-backend}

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
| ------ | ------ |
| `invalidateQueries(filters?)` | 일치하는 쿼리를 오래된 상태(stale)로 표시하며, 구독 중인 컴포넌트가 다시 가져옵니다 |
| `removeQueries(filters?)` | 캐시에서 일치하는 쿼리를 제거합니다 |
| `cancelQueries(filters?)` | 진행 중인 일치하는 쿼리를 중단합니다 |
| `prefetchQuery(queryKey, (signal) => ..., { staleTime? })` | 렌더링 없이 캐시를 미리 채웁니다(진행 중인 요청과 중복 제거되며, 읽기 대기열이 가득 차면 건너뜁니다) |
| `resetQueryScope()` / `getQueryScopeRevision()` | 쿼리 및 뮤테이션 캐시를 비우고 스코프 리비전을 증가시켜 `<NetronProvider>`가 재연결 없이 옵저버를 다시 마운트하도록 합니다 |
| `clear()` | 모든 캐시를 비웁니다 |
| `getQueryCache()` / `getMutationCache()` | 하위 캐시 객체입니다(`getQueryCache().getReadStats()`는 전체 읽기 승인 통계를 반환합니다) |
| `getQueryState(queryKey)` | 쿼리의 전체 상태를 읽습니다 |
| `dehydrate()` / `hydrate(state)` | SSR용 메서드입니다(아래 참고) |

`QueryCache` 메서드(`onMutate`에서 직접 읽기/쓰기용):

| 메서드 | 동작 |
| ------ | ------ |
| `get(queryKey)` | 구독하지 않고 캐시된 데이터를 읽습니다 |
| `set(queryKey, data, staleTime?)` | 캐시에 데이터를 씁니다 |
| `invalidate(queryKey)` | 단일 키를 오래된 상태(stale)로 표시합니다 |
| `remove(queryKey)` | 단일 키를 제거합니다 |
| `findAll(filters?)` | 일치하는 쿼리 목록을 조회합니다 |
| `cancelAll(filters?)` | 일치하는 진행 중 쿼리를 중단합니다 |
| `subscribe(queryKey, observer, cacheTime?)` | 저수준 변경 구독을 등록합니다 |

필터는 단순한 키 배열이 **아니라** `QueryFilters` 객체(`{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`)입니다. 부분 키 매칭이 기본값입니다.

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

SSR 모드를 사용하려면 클라이언트 설정에 `ssr: { enabled: true, dehydrateTimeout? }`를 지정합니다. `useHydration()`은 첫 렌더링 시 hydration 불일치를 피해야 하는 컴포넌트를 위해 hydration 플래그를 노출합니다. 또한 `<NetronProvider>`는 초기 렌더링과 effect 실행 사이에 발생하는 쿼리 스코프 변경에 대해 `dehydratedState` hydration을 보호하여, 인증이나 스코프 초기화 이후에 오래된 SSR 데이터가 적용되지 않도록 합니다.

## 상태 관리 {#state-management}

`netron-react`는 범용 상태 관리 라이브러리를 **제공하지 않습니다**. (이전에 내보내지지 않던 `state/` 아톰 모듈은 제거되었으며, `@omnitron-dev/netron-react/state` 하위 경로는 존재하지 않습니다.) 로컬 UI 상태에는 React 기본 프리미티브를 사용하고, 앱 수준 스토어에는 `@omnitron-dev/prism/state`의 Prism `createPrismStore` / `createPersistedStore`(버전 인식 영속성 지원)를 권장합니다. 서버 상태는 별도 스토어가 아닌 쿼리 캐시에 보관해야 합니다.

## 개발자 도구 {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **스캐폴딩만 완료되었으며 아직 렌더링되지 않습니다.** `NetronDevtools`는 현재 `null`을 렌더링하는 플레이스홀더입니다(전체 패널 구현은 예정되어 있습니다). `/devtools` 하위 경로는 로깅 헬퍼(`setLogger`, `getLogger`, `setLogLevel`, `log`)와 `DevToolsConfig` 타입도 내보냅니다. 아직 시각적 개발자 도구 패널에 의존하지 마시기 바랍니다.

## 테스트 {#testing}

`@omnitron-dev/netron-react/test`는 실제 WebSocket이나 fetch 없이 동작하는 인메모리 테스트 프로바이더와 목(mock) 헬퍼를 제공합니다.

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

`TestNetronProvider`는 `testConfig`(이를 기반으로 클라이언트를 생성) 또는 `createTestClient`로 직접 생성한 `client`를 받으며, `services` prop은 없습니다. 목(mock)은 `service.method` 쌍으로 매칭되어 **정적** `response`를 반환하거나 `error`를 throw하며, `delay`는 목별로 지정하고 `defaultDelay`가 기본값으로 사용됩니다. 호출별 함수 형태는 지원하지 않으므로 인자에 따라 응답이 달라져야 하는 목은 이곳이 아니라 직접 구성한 클라이언트에 구현해야 합니다.

`createMockService<T>(implementations)`는 별도의 도구로, 동적일 수 있는 메서드 구현 객체 **하나**를 인자로 받습니다. 서비스 인스턴스가 필요한 곳에 주입할 수 있는 일반 스텁 객체를 반환하며, 프로바이더에는 아무것도 등록하지 않습니다.

훅 테스트를 위해 `createWrapper(client?, testConfig?)`는 동일한 프로바이더를 감싼 `renderHook` 래퍼를 반환합니다.

이 외에도 `createTestClient`, 쿼리 헬퍼 `waitForQuery` / `createQueryKey`, 단언 헬퍼 `expectLoading` / `expectSuccess` / `expectError`, 타이머 유틸리티 `advanceTimersAndFlush` / `nextTick`이 함께 내보내집니다.

## 하위 경로 {#subpaths}

이 패키지는 정확히 다음과 같은 진입점을 노출합니다.

| 하위 경로 | 포함 내용 |
| ------- | -------- |
| `@omnitron-dev/netron-react` | 루트 — 클라이언트, 프로바이더, 모든 훅(`useSensitiveQuery`, `SensitiveQueryOptions`), `QueryRead`, `QueryObserverOptions`, `SubscriptionStatus`, `SubscriptionGap`, `SubscriptionObserver`, `SubscriptionReading`, 캐시 클래스(`QueryCapacityError`, `QueryLimits`), 멀티 백엔드, 컨텍스트 훅 |
| `@omnitron-dev/netron-react/hooks` | 단독 훅 모듈(`useQuery`, `useSensitiveQuery`, `useMutation`, …) |
| `@omnitron-dev/netron-react/cache` | `QueryCache`, `MutationCache`, `SubscriptionManager`, `QueryCapacityError`, `QueryLimits`, 키 유틸리티 |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`, `useAuth`, 가드(`AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`) |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools`(플레이스홀더) 및 로깅 헬퍼 |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`, `createMockService`, 테스트 유틸리티 |

`NetronReactClient`, `MultiBackendProvider`, 멀티 백엔드 훅 및 `useService`는 모두 **루트** 진입점에 위치하며, `/core`, `/service`, `/multi-backend`, `/state` 하위 경로는 존재하지 않습니다.

## 모범 사례 {#best-practices}

- **단독 `useQuery`보다 `useService`를 우선 사용합니다.** 인터페이스에서 타입이 그대로 전달되어 리팩토링이 안전합니다.
- **백엔드당 하나의 클라이언트를 유지합니다.** 클라이언트는 장수명 싱글톤으로 취급해야 하며, 렌더링 시 다시 생성하면 캐시와 연결이 손실됩니다.
- **합리적인 범위에서 가장 넓은 필터로 무효화합니다.** 여러 뷰에 영향을 주는 뮤테이션은 가장 넓은 공통 접두사를 기준으로 `invalidateQueries({ queryKey })`를 호출해야 합니다.
- **`select`를 사용해 필요한 데이터 조각을 추출합니다.** `data`의 일부만 변경될 때 불필요한 리렌더링을 줄일 수 있습니다.
- **페이지네이션 및 필터링에는 `keepPreviousData`를 사용합니다.** 키 전환 시 UI가 비어 깜빡이는 현상을 방지할 수 있습니다.
- **빠른 피드백을 위해 낙관적 업데이트(optimistic updates)를 활용합니다.** `onError`에서 롤백하고 `onSettled`에서 무효화합니다.
- **조건부 쿼리에는 `enabled: false`를 사용합니다.** 컴포넌트에서 조기 반환(early return)하는 것보다 낫습니다(캐시와 훅 호출 순서를 유지합니다).

## 안티 패턴 {#anti-patterns}

- **반복문이나 조건문 내부에서 `useQuery`를 호출하는 것.** React 훅 규칙에 위배되므로 동적 쿼리 집합에는 `useQueries`를 사용합니다.
- **쿼리 결과를 컴포넌트 상태에 저장하는 것.** 캐시 공유의 이점을 잃게 되므로 대신 캐시에서 직접 읽습니다.
- **`useSuspenseQuery` 훅을 찾으려는 것.** 해당 훅은 존재하지 않으므로 `useQuery`에 `suspense: true`를 전달합니다.
- **`invalidateQueries`에 단순 키 배열을 그대로 전달하는 것.** 이 메서드는 `{ queryKey: [...] }` 형태의 `QueryFilters` 객체를 받습니다.
- **프로바이더 재시도 위에 사용자 지정 재시도를 추가하는 것.** 중복된 재시도는 장애 부하를 증폭시킵니다.
- **라우트마다 `<MultiBackendProvider>`를 마운트하는 것.** 앱 수준의 상태이므로 루트에 한 번만 마운트합니다.
- **서버가 이벤트를 방출하는데도 `useSubscription` 대신 폴링을 사용하는 것.** 구독 방식이 비용이 적고 응답성도 더 뛰어납니다.

## 함께 보기 {#see-also}

- [netron-browser](./browser.md) — 기반 전송 계층
- [캐싱](./caching.md) — 캐시 내부 구조 및 무효화
- [SSR](./ssr.md) — 서버 렌더링 및 하이드레이션
- [테스트](./testing.md) — 테스트 프로바이더 및 목(mock)
- [멀티 백엔드](./multi-backend.md) — 다중 서버 라우팅
- [Prism](../prism/index.md) — 이 훅들과 함께 사용하는 UI 컴포넌트
- [프론트엔드 개요](../overview.md) — 세 패키지의 전체 구조
