---
sidebar_position: 6
id: "ko/frontend/netron/caching"
slug: "/ko/docs/frontend/netron/caching"
title: "캐싱"
description: "LRU 캐시, stale-while-revalidate, 태그 무효화."
locale: "ko"
canonicalId: "frontend/netron/caching"
canonicalSha256: "777b917ac7153d66"
---

# 캐싱 {#caching}

netron-browser는 **플루언트 HTTP 인터페이스**(`HttpCacheManager`)를 통해 HTTP 응답을 캐싱하며, netron-react는 그 위에 React 인식 구독(subscription)을 갖춘 쿼리 캐시를 계층화합니다.

## 두 가지 캐시 레이어 {#two-cache-layers}

| 레이어 | 사용 시점 |
| ----- | ----------- |
| **netron-browser 플루언트 캐시** (`HttpCacheManager`) | 바닐라 JS / 웹 워커 / 비-React HTTP 클라이언트 |
| **netron-react QueryCache** | React 앱 — `useQuery`에서 사용 |

두 레이어는 동일한 TTL / stale-while-revalidate / 태그 무효화 시맨틱을 공유합니다. 이중 캐싱하지 말고 하나만 선택하세요.

> 플루언트 캐시는 `peer.queryFluentInterface(...)`를 통해 얻은 서비스에서 호출별로 선택 적용(opt-in, `.cache(...)`)됩니다. 기본 `createClient()` / `HttpClient` 경로는 캐싱하지 **않습니다**(`NetronClientOptions.http`에는 캐싱 옵션이 없으며, 멀티 백엔드 `HttpBackendOptions`에만 비활성 레거시 필드인 `caching`/`cacheTTL`/`batching`이 남아 있습니다).

## netron-react QueryCache {#netron-react-querycache}

모든 `useQuery` / `useService(...).x.useQuery`에서 자동으로 사용됩니다:

```tsx
const { data, isLoading, isStale } = users.getUser.useQuery([userId], {
  staleTime:    30_000,
  cacheTime:    5 * 60_000,
  refetchOnWindowFocus:  true,
  refetchOnReconnect:    true,
  refetchInterval:       60_000,
});
```

| 옵션 | 기본값 | 의미 |
| ------ | ------- | ------- |
| `staleTime` | `0` | N ms 동안 데이터를 최신(fresh) 상태로 유지합니다. 최신 상태인 동안에는 마운트/구독 시 다시 가져오지 않습니다. |
| `cacheTime` | `5 * 60_000` | 마지막 구독자가 언마운트된 후 N ms 뒤에 캐시에서 제거합니다. |
| `refetchOnWindowFocus` | `true` | 탭이 포커스를 다시 얻을 때 다시 가져옵니다. |
| `refetchOnReconnect` | `true` | WS / 네트워크가 다시 연결될 때 다시 가져옵니다. |
| `refetchInterval` | `false` | ms 단위의 주기적 재요청입니다(옵저버 간에 `(cache, delay, queryKey)`당 하나의 타이머를 공유하며, 진행 중/대기 중/백오프 틱 및 유효하지 않거나 `> 2_147_483_647` ms인 값은 건너뜁니다). |
| `refetchIntervalInBackground` | `false` | 탭이 숨겨진 상태(`document.hidden`)에서도 인터벌 폴링을 계속합니다. |
| `enabled` | `true` | `false`일 때 쿼리를 건너뜁니다. |
| `placeholderData` | — | 첫 번째 요청 전 초기값입니다. |
| `select` | — | 구독별로 `data`를 변환합니다. |

### 캐시 키 {#cache-key}

`[service, method, args]`로부터 생성됩니다:

```typescript
// All these are the same cache key:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_42']);

// These are different keys:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_43']);
```

인자는 깊은 동등 비교(deep-equal)로 비교되므로 `{a:1, b:2}`와 `{b:2, a:1}`은 일치합니다. 저수준 키 매칭 및 배칭 헬퍼(`hashQueryKey`, `matchQueryKey`, `matchQueryFilters`, `batchUpdates`, `deepEqual`, `calculateRetryDelay`, `createAbortSignal`)도 `@omnitron-dev/netron-react/cache`에서 직접 가져올 수 있습니다.

### 프로그래밍 방식 캐시 접근 {#programmatic-cache-access}

```tsx
import { useNetronClient } from '@omnitron-dev/netron-react';

function CacheManager() {
  const client = useNetronClient();
  const cache  = client.getQueryCache();

  return (
    <>
      <Button onClick={() => client.invalidateQueries({ queryKey: ['users'] })}>
        Refresh all users queries
      </Button>
      <Button onClick={() => client.removeQueries({ queryKey: ['users', 'getUser', 'u_42'] })}>
        Drop one specific
      </Button>
      <Button onClick={() => client.setQueryData(['users', 'getUser', 'u_42'], updatedUser)}>
        Patch cached value
      </Button>
      <Button onClick={() => client.clear()}>
        Nuke everything
      </Button>
    </>
  );
}
```

TanStack 스타일의 필터 메서드는 **클라이언트**에 있고, 저수준 읽기/쓰기 메서드는 **QueryCache**(`client.getQueryCache()`)에 있습니다:

| 메서드 | 위치 | 효과 |
| ------ | -------- | ------ |
| `getQueryCache().get(key)` | cache | 구독하지 않고 캐시된 데이터를 읽습니다. |
| `getQueryCache().set(key, data)` | cache | 캐시에 직접 쓰고 해당 키에 대한 진행 중 읽기를 대체(supersede)합니다. |
| `getQueryCache().setError(key, error)` | cache | 쿼리 항목에 명시적 오류 상태를 기록합니다. |
| `getQueryCache().getReadStats()` | cache | 읽기 허용(admission) 카운터(`active`, `queued`, `peak`, `peakQueued`, `started`, `joined`, `rejected`, `cancelled`, `retries`)를 집계합니다 — 키, 사용자, 페이로드는 포함되지 않습니다. |
| `invalidateQueries(filters)` | client | 일치하는 일반 쿼리와 무한(infinite) 쿼리를 stale로 표시하면서 캐시된 값은 계속 표시합니다. 활성 구독자는 다시 가져옵니다(무한 쿼리는 유지된 페이지를 순서대로 새로고침하여 함께 커밋합니다). |
| `removeQueries(filters)` | client | 캐시에서 제거합니다. |
| `cancelQueries(filters)` | client | 필터와 일치하는 진행 중 쿼리를 중단합니다. |
| `prefetchQuery(key, (signal) => ..., opts?)` | client | 렌더링 없이 캐시를 예열합니다. 큐가 가득 차더라도 이미 대기 중인 읽기에 합류하며, 그렇지 않고 포화 상태이면 캐시 상태를 할당하지 않고 건너뜁니다. |
| `resetQueryScope()` | client | 쿼리 스코프 리비전(`getQueryScopeRevision()`)을 증가시키고, 쿼리 + 뮤테이션 캐시를 지우며 프로바이더에 알립니다. |
| `clear()` | client | 모든 항목을 제거합니다. |

직접 쓰기(`set`)와 무효화(invalidation)는 진행 중인 읽기를 대체하고 취소를 신호하여 이전 요청의 늦은 응답이 더 최신 상태를 덮어쓰지 못하게 합니다. 모든 쿼리 스냅샷은 `QueryRead`(`lastReadRevision: number` 및 `isReadConfirmed: boolean`)를 추적합니다. `lastReadRevision`은 옵저버 전반에서 수락된 캐시 읽기당 한 번씩 단조 증가하는 반면, 로컬 쓰기(`set`/`update`), `invalidate`, `setError`, 재시도 백오프(`onBackoff`) 및 SSR 하이드레이션은 `lastReadRevision`을 되돌리지 않고 `isReadConfirmed`를 `false`로 지웁니다. 유지된 데이터와 기록된 오류가 있는 상태로 다시 마운트하면 실패한 백그라운드 읽기를 숨기지 않고 `'error'` 상태를 표시합니다. 일반 쿼리와 무한 쿼리는 별도의 캐시 항목을 저장하지만, 클라이언트 필터 메서드(`invalidateQueries`, `removeQueries`, `cancelQueries`)는 동일한 `QueryFilters`로 둘 다 매칭합니다.

### 계정 및 권한 경계 {#account-and-permission-boundaries}

전송 계층이 토큰 갱신을 마친 뒤 최종 `401` 또는 `403`이 반환되면 해당 정확한 쿼리 키에 대한 일반 항목과 무한 항목(유지된 페이지 및 커서 포함)을 모두 지우고, `keepPreviousData`를 통해 표시된 복사본도 삭제합니다. 일시적인 장애에서는 마지막 성공 응답을 계속 표시할 수 있지만, 일단 접근이 거부된 후에는 이후 장애가 발생해도 결과가 비어 있는 상태로 유지됩니다.

다음 읽기 전에 서버가 접근 철회(access-revoked) 이벤트를 푸시하면 영향을 받는 키를 즉시 표시하세요:

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError`는 해당 키의 대기 중인 읽기를 취소하여 늦은 응답이 캐시를 다시 채우지 못하도록 하며, 이후 성공적인 읽기나 명시적인 쓰기가 있을 때까지 거부가 캐시된 동안 옵저버는 `initialData`와 `placeholderData`를 무시합니다.

Omnitron 0.4.42부터 `NetronReactClient`는 `watchAuthScope`를 통해(클라이언트가 메모리에 유지되지 않도록 `WeakRef` 사용) 구성된 `AuthenticationClient`를 자동으로 감시하며, 인증된 스코프(사용자 ID, 세션 ID, 역할, 권한, 스코프, 토큰 유형/발급자/대상, 불투명 토큰 또는 비어 있지 않은 컨텍스트 메타데이터)가 변경될 때마다 쿼리 및 뮤테이션 캐시를 재설정합니다. 동일한 검증 스코프를 유지하는 일반적인 토큰 갱신에서는 캐시가 그대로 유지됩니다.

애플리케이션이 인증 토큰 자체 외부의 권한 경계(예: 활성 워크스페이스, 테넌트 또는 조직)를 전환할 때는 전송 연결을 끊지 않고 캐시 스코프를 명시적으로 재설정하세요:

- 단일 백엔드 `NetronReactClient`에서는 `client.resetQueryScope()`를 호출하세요(`<NetronProvider>`는 `getQueryScopeRevision()`으로 컨텍스트 서브트리에 키를 지정하므로 전송 소유권은 키 지정 경계 외부에 유지된 채 옵저버가 깔끔하게 다시 마운트됩니다).
- `<MultiBackendProvider cacheScope={scopeRevision}>`에 불투명한 `cacheScope` prop(토큰이 아닌 테넌트/조직/권한 리비전)을 전달하세요.
- 쿼리 키에 활성 워크스페이스나 테넌트를 포함하고, 권한 경계를 넘을 때는 `keepPreviousData`를 비활성화하세요.
- `pagehide`, 숨겨진 탭 또는 창 블러 시 동기적으로 철회되어야 하는 뷰에는 [`useSensitiveQuery`](./react.md#usesensitivequery)를 사용하세요. 민감한 변형은 일반 `useQuery` 항목과 격리된 비공개 캐시 네임스페이스에 존재하며(`dehydrate()`에서 제외됨), 마지막 옵저버가 언마운트되면 즉시 만료되고, 공개 `remove(queryKey)`, `invalidate(queryKey)`, `cancelAll` 및 401/403 접근 거부에 의해서도 여전히 철회됩니다.

### 제한된 공유 읽기 및 취소 {#bounded-shared-reads-and-cancellation}

각 `QueryCache`는 쿼리 키 병합(coalescing) 후 RPC 디스패치 전에 캐시별 `QueryScheduler`를 적용합니다. `NetronReactClient`(`cache: { maxConcurrent, maxQueued }`) 또는 `<MultiBackendProvider cacheOptions={{ maxConcurrent, maxQueued }}>`에서 `QueryLimits`를 통해 제한을 구성하세요:

```typescript
import {
  NetronReactClient,
  QueryCapacityError,
  type QueryLimits,
} from '@omnitron-dev/netron-react';

const limits: QueryLimits = {
  maxConcurrent: 16, // default 16 (safe integer >= 1)
  maxQueued: 256,    // default 256 (safe integer >= 0; 0 rejects immediately when busy)
};

const client = new NetronReactClient({
  url: 'https://api.example.com',
  transport: 'http',
  cache: limits,
});

try {
  // Inspect aggregate admission counters without exposing keys or user data:
  const stats = client.getQueryCache().getReadStats();
  console.log(stats.active, stats.queued, stats.joined, stats.rejected);
} catch (error) {
  if (error instanceof QueryCapacityError) {
    // `retryable === false` — distinct reads exceeded maxConcurrent + maxQueued
  }
}
```

유효하지 않은 제한값은 `RangeError`를 발생시킵니다. FIFO 큐를 초과하는 서로 다른 읽기는 `QueryCapacityError`(`retryable === false`)로 거부되며, 재시도는 동일한 허용 슬롯을 유지합니다. `QueryCache`는 또한 수동 리스너와 별도로 활성화된(enabled) 리더를 추적합니다. 마지막 활성 옵저버가 언마운트되거나 비활성화되면, 유지되지 않는(non-retained) 백그라운드 읽기는 마이크로태스크 이후 중단됩니다(React StrictMode 및 형제 재구독 보존). 명시적인 `refetch()`, `prefetchQuery()`, `suspense: true` 요청은 언마운트 후에도 유지됩니다.

캐시된 값을 직접 읽거나 함수형으로 패치하려면 `client.getQueryData(queryKey)` 및 `client.setQueryData(queryKey, updater)`(활성 옵저버에게 `'queryUpdated'`를 발생시킴)를 사용하세요:

```tsx
const prev = client.getQueryData<User>(['users', 'getUser', 'u_42']);
client.setQueryData<User>(['users', 'getUser', 'u_42'], (cur) =>
  cur ? { ...cur, ...patch } : prev,
);
```

### 필터 패턴 {#filter-patterns}

클라이언트의 필터 메서드는 `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }` 형태의 `QueryFilters` 객체를 받습니다. `queryKey`는 기본적으로 접두사 일치이며, 정확한 일치를 원하면 `exact: true`를 추가하세요.

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

함수형 `predicate` 형태를 사용하면 경과 시간, 상태 또는 임의의 사용자 정의 조건으로 무효화할 수 있습니다.

## Stale-while-revalidate {#stale-while-revalidate}

```tsx
users.getUser.useQuery([userId], {
  staleTime: 30_000,
  cacheTime: 5 * 60_000,
});
```

컴포넌트가 마운트될 때의 흐름:

```mermaid
flowchart LR
  Mount[Component mounts]
  Mount --> Check{In cache?}
  Check -- no --> Fetch[fetch + return]
  Check -- fresh --> Return[return cached]
  Check -- stale --> Revalidate[return stale + fetch in background]
  Revalidate --> UpdateCache[on success: cache update + re-render]
```

결과에는 `isStale`이 노출되므로 컴포넌트는 stale-while-revalidate가 실행되는 동안 은은한 "새로고침 중" 표시기를 보여줄 수 있습니다.

## 낙관적 업데이트 {#optimistic-updates}

```tsx
const updateProfile = users.updateProfile.useMutation({
  onMutate: async ([newProfile]) => {
    // 1. Cancel any in-flight queries that would clobber the optimistic update
    client.cancelQueries({ queryKey: ['users', 'getUser', userId] });

    // 2. Snapshot the previous value
    const previous = cache.get<User>(['users', 'getUser', userId]);

    // 3. Optimistically update
    if (previous) {
      cache.set(['users', 'getUser', userId], {
        ...previous,
        ...newProfile,
      });
    }

    // 4. Return context for rollback
    return { previous };
  },
  onError: (err, _newProfile, context) => {
    // Rollback to snapshot
    if (context?.previous) {
      cache.set(['users', 'getUser', userId], context.previous);
    }
  },
  onSettled: () => {
    // Always re-fetch authoritative state
    client.invalidateQueries({ queryKey: ['users', 'getUser', userId] });
  },
});
```

패턴:
1. 진행 중인 요청과의 경합을 피하기 위해 **취소(Cancel)**합니다.
2. 롤백을 위해 **스냅샷(Snapshot)**을 저장합니다.
3. 즉각적인 UI 피드백을 위해 **낙관적 쓰기(Optimistic write)**를 수행합니다.
4. **오류 시 롤백(Rollback on error)** — 스냅샷을 복원합니다.
5. **완료 후 무효화(Invalidate on settled)** — 서버의 실제 상태와 다시 동기화합니다.

## 태그 기반 무효화 {#tag-based-invalidation}

비-React HTTP 클라이언트에서는 피어에 `HttpCacheManager`를 연결하고 플루언트 `.cache({ tags })`를 통해 호출에 태그를 지정하세요:

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

const users = await peer.queryFluentInterface<UserService>('users@1.0.0');

// Tag a cached call with arbitrary labels:
await users
  .cache({
    maxAge:               60_000,
    staleWhileRevalidate: 10_000,
    tags:                 ['user:u_42', 'tier:pro'],
  })
  .getUser('u_42');

// Later, when user u_42 changes — invalidate by tag.
// (The array form of invalidate() matches tags; a bare string
// matches cache keys, so pass tags as an array.)
cache.invalidate(['user:u_42']);

// Or all pro-tier cached data:
cache.invalidate(['tier:pro']);
```

태그는 임의의 문자열이며, 일반적인 패턴은 다음과 같습니다:

- `user:<id>` — 특정 사용자의 쿼리 무효화
- `tenant:<id>` — 특정 테넌트의 쿼리 무효화
- `entity:<type>` — 특정 컬렉션 무효화
- `feature:<flag>` — 플래그가 전환될 때 무효화

단일 캐시 항목이 여러 태그를 가질 수 있으며, 그중 하나라도 무효화하면 해당 항목이 삭제되고 일치하는 진행 중 대기 읽기가 분리(detach)됩니다. `cache.invalidate()`는 패턴 기반 무효화를 위해 키 `RegExp` 또는 `'prefix*'` 문자열도 허용합니다.

`HttpCacheManager`는 또한 `clear()` 시 회전되는 `scope` 객체(진행 중인 채우기 취소 및 중복 제거 스코프 재설정), 일치하는 캐시 정책과 정렬된 태그를 공유하는 동시 캐시 미스를 병합하는 `getShared(key, fetcher, options, onEntry?, signal?)`, 그리고 결합된 `maxEntries` + `maxSizeBytes` 쓰기 순서 축출(eviction)을 제공합니다(크기 제한을 초과하는 항목은 저장소를 우회하며, 관련 없는 항목을 축출하지 않고 해당 키의 기존 값만 지웁니다). `QueryBuilder`에서 `.dedupe(intentId)`는 진행 중 중복 제거 범위를 `(transport, cacheManager.scope, service, method, intent, optimistic)`로 지정하고(낙관적 쓰기는 명시적인 `.dedupe(intentId)`가 있을 때만 중복 제거됨), `.optimistic()`과 `.background()`는 함께 사용할 수 없으며, `.invalidateOn(tags)`는 원래의 `cacheManager.scope` 내에서 성공 시 태그를 한 번 무효화합니다.

## 프리페칭 {#prefetching}

```tsx
import { useNetronClient, useService } from '@omnitron-dev/netron-react';

function ProjectLink({ id }: { id: string }) {
  const client   = useNetronClient();
  const projects = useService<ProjectService>('projects');
  return (
    <Link
      to={`/projects/${id}`}
      onMouseEnter={() => {
        client.prefetchQuery(
          ['projects', 'getProject', id],
          (signal) => client.invoke('projects', 'getProject', [id], { signal }),
        );
      }}
    >
      {name}
    </Link>
  );
}
```

사용자가 링크 위에 마우스를 올릴 때 대상의 데이터를 미리 가져오면(prefetch) 대상 화면이 즉시 렌더링됩니다. `fetcher`는 `AbortSignal`을 전달받으며, `prefetchQuery`는 읽기 큐가 가득 찬 경우에도 동일한 키에 대해 이미 대기 중인 읽기에 합류하고, 그렇지 않고 용량이 포화 상태이면 캐시 상태를 할당하지 않고 건너뜁니다(`getReadStats().rejected` 증가).

## 캐시 통계 {#cache-stats}

플루언트 `HttpCacheManager`는 적중/미스(hit/miss) 통계를 제공합니다:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

개발자 도구나 메트릭 대시보드에 표시하세요.

## React Query 호환성 {#react-query-parity}

netron-react의 QueryCache API는 상위 수준에서 의도적으로 TanStack Query와 호환되도록 설계되었으므로 React Query를 사용해 본 적이 있다면 멘탈 모델을 그대로 적용할 수 있습니다. 차이점은 다음과 같습니다:

- 캐시 키는 자유 형식이 아니라 `[service, method, args]`입니다.
- 원시 `fetch`가 아니라 netron-browser를 기반으로 동작합니다.
- 동일한 형태의 `useService` / `useQuery` 훅을 통해 구독합니다.

## 모범 사례 {#best-practices}

- 대부분의 읽기 쿼리에는 **`staleTime` ≥ 30초**를 사용하세요 — 불필요한 재요청을 줄여줍니다.
- 대시보드 및 관리자 화면에는 **`refetchOnWindowFocus: true`**를 사용하세요 — 탭으로 돌아온 후에도 데이터를 최신 상태로 유지합니다.
- 빠른 피드백이 필요한 뮤테이션에는 **낙관적 업데이트**를 사용하되, 서버의 실제 상태와 일치하도록 완료 시 항상 무효화하세요.
- 뮤테이션 후에는 **가능한 한 넓은 합리적 키로 무효화**하세요 — 사용자를 생성한 뒤 `['users']`를 무효화하면 `list`, `count`, `getUser` 호출자까지 모두 반영됩니다.
- 비-React 클라이언트에서는 키 패턴보다 추론하기 쉬운 **태그를 사용하세요**.
- **변경(mutating) 호출은 캐싱하지 마세요.** `delete` / `update`는 절대 캐시에서 읽어서는 안 됩니다.

## 안티패턴 {#anti-patterns}

- **모든 곳에 `staleTime: 0` 설정.** 캐싱의 목적을 무력화하며, 마운트할 때마다
  다시 가져옵니다.
- **`cacheTime: Infinity`.** 캐시가 무한정 커지며, 페이지를 새로고침한 후의
  첫 호출은 어차피 콜드 상태입니다.
- **여러 컴포넌트에서 캐시에 수동 쓰기.** 무효화(invalidation)를
  사용하세요. 수동 쓰기는 데이터 불일치를 유발합니다.
- **페이지별 키 구분 없이 페이지네이션된 목록 캐싱.**
  `[users, list, {page: 1}]`과 `[users, list, {page: 2}]`는
  별도의 키여야 합니다.
- **키 입력마다 무효화 실행.** 디바운스를 적용하거나
  `onBlur`로 옮기세요.

## 참고 항목 {#see-also}

- [브라우저 클라이언트](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — 플루언트 `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [멀티 백엔드](./multi-backend.md) — 백엔드 간 공유 캐시
