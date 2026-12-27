---
sidebar_position: 6
id: "ko/frontend/netron/caching"
slug: "/ko/docs/frontend/netron/caching"
title: "캐싱"
description: "LRU 캐시, stale-while-revalidate, 태그 기반 무효화."
locale: "ko"
canonicalId: "frontend/netron/caching"
canonicalSha256: "f693e04b7bcd3f4d"
---

# 캐싱 {#caching}

netron-browser는 **플루언트 HTTP 인터페이스**(`HttpCacheManager`)를 통해 HTTP 응답을 캐싱하며, netron-react는 그 위에 React 상태를 인식하여 구독을 관리하는 쿼리 캐시를 추가로 제공합니다.

## 두 가지 캐시 계층 {#two-cache-layers}

| 계층 | 사용 시점 |
| ----- | ----------- |
| **netron-browser 플루언트 캐시** (`HttpCacheManager`) | 바닐라 JS / 웹 워커 / React 이외의 HTTP 클라이언트 |
| **netron-react QueryCache** | React 앱 — `useQuery`에서 사용 |

두 계층 모두 동일한 TTL / stale-while-revalidate / 태그 무효화 시맨틱을 공유합니다. 하나만 선택하고 중복 캐싱하지 마십시오.

> 플루언트 캐시는 `peer.queryFluentInterface(...)`로 얻은 서비스에서
> 호출 단위로 옵트인(`.cache(...)`)하여 사용합니다. 기본
> `createClient()` / `HttpClient` 경로는 캐싱을 수행하지 **않으며**,
> 해당 경로의 `http.caching` / `http.cacheTTL` 옵션은 현재
> 동작하지 않습니다.

## netron-react QueryCache {#netron-react-querycache}

모든 `useQuery` / `useService(...).x.useQuery` 호출에서 자동으로 사용됩니다:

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
| `staleTime` | `0` | 데이터가 신선(fresh)한 상태로 유지되는 시간(ms). 신선한 상태에서는 구독 시 다시 가져오지 않음 |
| `cacheTime` | `5 * 60_000` | 마지막 구독자가 마운트 해제된 후 N ms 뒤 캐시에서 제거 |
| `refetchOnMount` | `true` | 이 키를 구독하는 컴포넌트가 마운트될 때 다시 가져오기 |
| `refetchOnWindowFocus` | `false` | 탭이 포커스를 다시 얻을 때 다시 가져오기 |
| `refetchOnReconnect` | `true` | WS / 네트워크가 재연결될 때 다시 가져오기 |
| `refetchInterval` | `false` | 주기적 다시 가져오기 간격(ms) |
| `enabled` | `true` | `false`일 때 쿼리 실행 건너뛰기 |
| `placeholderData` | — | 첫 번째 가져오기 전 초기값 |
| `select` | — | 구독별로 `data` 변환 |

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

인자는 깊은 동등성(deep-equal)으로 비교되므로 `{a:1, b:2}`와 `{b:2, a:1}`은
서로 일치합니다.

### 프로그래밍 방식의 캐시 접근 {#programmatic-cache-access}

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
      <Button onClick={() => cache.set(['users', 'getUser', 'u_42'], updatedUser)}>
        Patch cached value
      </Button>
      <Button onClick={() => client.clear()}>
        Nuke everything
      </Button>
    </>
  );
}
```

TanStack 스타일의 필터 메서드는 **클라이언트(client)**에 있고,
저수준 읽기/쓰기 메서드는 **QueryCache**(`client.getQueryCache()`)에 있습니다:

| 메서드 | 위치 | 동작 |
| ------ | -------- | ------ |
| `getQueryCache().get(key)` | 캐시 | 구독 없이 캐시된 데이터 읽기 |
| `getQueryCache().set(key, data)` | 캐시 | 캐시에 직접 쓰기 |
| `invalidateQueries(filters)` | 클라이언트 | stale로 표시 → 구독자가 다시 가져오기 실행 |
| `removeQueries(filters)` | 클라이언트 | 캐시에서 제거 |
| `cancelQueries(filters)` | 클라이언트 | 필터와 일치하는 진행 중인 쿼리 중단 |
| `prefetchQuery(key, fetcher)` | 클라이언트 | 렌더링 없이 캐시 워밍 |
| `clear()` | 클라이언트 | 모든 항목 제거 |

캐시된 값을 함수형으로 패치하려면 읽은 후 설정하십시오:

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### 필터 패턴 {#filter-patterns}

클라이언트의 필터 메서드는 `QueryFilters` 객체
(`{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`)를 인자로 받습니다.
`queryKey`는 기본적으로 접두사 일치(prefix match)로 동작하며,
정확한 일치가 필요한 경우 `exact: true`를 추가합니다.

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

함수형 `predicate` 형태를 사용하면 수명(age), 상태 또는
임의의 사용자 정의 조건에 따라 무효화할 수 있습니다.

## Stale-while-revalidate {#stale-while-revalidate}

```tsx
users.getUser.useQuery([userId], {
  staleTime: 30_000,
  cacheTime: 5 * 60_000,
});
```

컴포넌트가 마운트될 때의 흐름은 다음과 같습니다:

```mermaid
flowchart LR
  Mount[Component mounts]
  Mount --> Check{In cache?}
  Check -- no --> Fetch[fetch + return]
  Check -- fresh --> Return[return cached]
  Check -- stale --> Revalidate[return stale + fetch in background]
  Revalidate --> UpdateCache[on success: cache update + re-render]
```

결과에 `isStale`이 노출되므로, 컴포넌트는 stale-while-revalidate가
실행되는 동안 은은한 "새로고침 중" 표시기를 보여줄 수 있습니다.

## 낙관적 업데이트 {#optimistic-updates}

```tsx
const updateProfile = users.updateProfile.useMutation({
  onMutate: async (newProfile) => {
    // 1. Cancel any in-flight queries that would clobber the optimistic update
    client.cancelQueries({ queryKey: ['users', 'getUser', userId] });

    // 2. Snapshot the previous value
    const previous = cache.get(['users', 'getUser', userId]);

    // 3. Optimistically update
    cache.set(['users', 'getUser', userId], {
      ...previous,
      ...newProfile,
    });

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
1. **취소(Cancel)** — 진행 중인 가져오기 작업과의 경합을 방지합니다.
2. **스냅샷(Snapshot)** — 롤백을 위해 현재 상태를 저장합니다.
3. **낙관적 쓰기(Optimistic write)** — 즉각적인 UI 피드백을 제공합니다.
4. **오류 시 롤백(Rollback on error)** — 저장한 스냅샷을 복원합니다.
5. **완료 시 무효화(Invalidate on settled)** — 서버의 실제 데이터와 다시 동기화합니다.

## 태그 기반 무효화 {#tag-based-invalidation}

React 이외의 HTTP 클라이언트에서는 피어에 `HttpCacheManager`를 연결하고
플루언트 `.cache({ tags })`를 통해 호출에 태그를 지정합니다:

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
  .api.getUser('u_42');

// Later, when user u_42 changes — invalidate by tag.
// (The array form of invalidate() matches tags; a bare string
// matches cache keys, so pass tags as an array.)
cache.invalidate(['user:u_42']);

// Or all pro-tier cached data:
cache.invalidate(['tier:pro']);
```

태그는 임의의 문자열이며, 대표적인 패턴은 다음과 같습니다:

- `user:<id>` — 특정 사용자의 쿼리 무효화
- `tenant:<id>` — 특정 테넌트의 쿼리 무효화
- `entity:<type>` — 특정 컬렉션 무효화
- `feature:<flag>` — 플래그가 변경될 때 무효화

단일 캐시 항목에 여러 태그를 지정할 수 있으며, 그중 하나라도 무효화되면
해당 항목이 제거됩니다. 또한 `cache.invalidate()`는 패턴 기반 무효화를 위해
키 `RegExp`나 `'prefix*'` 문자열도 허용합니다.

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
          () => projects.getProject.call(id),
        );
      }}
    >
      {name}
    </Link>
  );
}
```

사용자가 링크에 마우스를 올릴 때 대상 데이터를 미리 가져와(prefetch)
이동할 화면이 즉시 렌더링되도록 합니다.

## 캐시 통계 {#cache-stats}

플루언트 `HttpCacheManager`는 히트/미스(hit/miss) 통계를 제공합니다:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

개발자 도구(devtools)나 메트릭 대시보드에 표시하여 활용할 수 있습니다.

## React Query 호환성 {#react-query-parity}

netron-react의 QueryCache API는 상위 수준에서 의도적으로 TanStack
Query와 호환되도록 설계되었으므로, React Query를 사용해 본 적이 있다면
동일한 멘탈 모델을 그대로 적용할 수 있습니다. 차이점은 다음과 같습니다:

- 캐시 키가 자유 형식이 아니라 `[service, method, args]` 형태입니다.
- 원시 fetch가 아닌 netron-browser를 기반으로 동작합니다.
- `useService` / `useQuery` 훅을 통해 구독하며, 사용 형태는 동일합니다.

## 모범 사례 {#best-practices}

- 대부분의 읽기 쿼리에는 **`staleTime` ≥ 30초** — 불필요한 다시 가져오기를 줄여줍니다.
- 대시보드 및 관리 화면에는 **`refetchOnWindowFocus: true`** — 탭으로 돌아왔을 때 데이터를 최신 상태로 유지합니다.
- 빠른 피드백이 필요한 변경 작업에는 **낙관적 업데이트** — 단, 서버의 실제 데이터와 일치하도록 완료 시 항상 무효화하십시오.
- 변경 작업 후에는 **합리적인 범위 내에서 가장 넓은 키로 무효화** — 사용자 생성 후 `['users']`를 무효화하면 `list` + `count` + `getUser` 호출자가 모두 갱신됩니다.
- **React 이외의 클라이언트에서는 태그 사용** — 키 패턴보다 추론하기 쉽습니다.
- **상태를 변경하는 호출은 캐싱하지 마십시오.** `delete` / `update`는 절대 캐시에서 읽어서는 안 됩니다.

## 안티패턴 {#anti-patterns}

- **모든 곳에 `staleTime: 0` 설정.** 캐싱의 의미가 없어지며 마운트할 때마다 다시 가져옵니다.
- **`cacheTime: Infinity`.** 캐시가 무한정 커지며, 어차피 페이지 새로고침 후 첫 호출은 콜드 상태입니다.
- **여러 컴포넌트에서의 수동 캐시 쓰기.** 무효화를 사용하십시오. 수동 쓰기는 데이터 불일치를 유발합니다.
- **페이지 정보를 포함하지 않은 페이지네이션 목록 캐싱.** `[users, list, {page: 1}]`과 `[users, list, {page: 2}]`는 별도의 키여야 합니다.
- **키 입력마다 무효화.** 디바운스(debounce)를 적용하거나 `onBlur`로 옮기십시오.

## 참고 자료 {#see-also}

- [브라우저 클라이언트](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — 플루언트 `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [멀티 백엔드](./multi-backend.md) — 백엔드 간 공유 캐시
