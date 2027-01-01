---
sidebar_position: 6
id: "vi/frontend/netron/caching"
slug: "/vi/docs/frontend/netron/caching"
title: "Bộ nhớ đệm (Caching)"
description: "Bộ nhớ đệm LRU, chiến lược stale-while-revalidate và vô hiệu hóa theo thẻ."
locale: "vi"
canonicalId: "frontend/netron/caching"
canonicalSha256: "40adc27c19c96b56"
---

# Bộ nhớ đệm (Caching) {#caching}

netron-browser lưu cache các phản hồi HTTP thông qua **giao diện HTTP dạng
fluent** (`HttpCacheManager`); netron-react bổ sung một lớp query cache
ở tầng trên với các subscription nhận biết được React.

## Hai lớp cache {#two-cache-layers}

| Lớp | Khi nào nên dùng |
| --- | ---------------- |
| **netron-browser fluent cache** (`HttpCacheManager`) | Vanilla JS / web worker / HTTP client không dùng React |
| **netron-react QueryCache** | Ứng dụng React — được sử dụng bởi `useQuery` |

Cả hai đều dùng chung ngữ nghĩa về TTL / stale-while-revalidate / vô hiệu
hóa theo thẻ (tag invalidation). Chỉ chọn một — không cache hai lần.

> Fluent cache chỉ được bật khi chọn dùng cho từng lời gọi (`.cache(...)`)
> trên một service lấy qua `peer.queryFluentInterface(...)`. Đường dẫn
> `createClient()` / `HttpClient` cơ bản **không** thực hiện cache
> (`NetronClientOptions.http` không có tùy chọn cache; chỉ có
> `HttpBackendOptions` đa backend mới giữ lại các trường cũ không còn tác
> dụng là `caching`/`cacheTTL`/`batching`).

## QueryCache của netron-react {#netron-react-querycache}

Được sử dụng tự động bởi mọi `useQuery` / `useService(...).x.useQuery`:

```tsx
const { data, isLoading, isStale } = users.getUser.useQuery([userId], {
  staleTime:    30_000,
  cacheTime:    5 * 60_000,
  refetchOnWindowFocus:  true,
  refetchOnReconnect:    true,
  refetchInterval:       60_000,
});
```

| Tùy chọn | Mặc định | Ý nghĩa |
| -------- | -------- | ------- |
| `staleTime` | `0` | Dữ liệu được coi là mới trong N ms; khi còn mới, không refetch khi mount/subscribe |
| `cacheTime` | `5 * 60_000` | Xóa khỏi cache sau N ms kể từ khi subscriber cuối cùng unmount |
| `refetchOnWindowFocus` | `true` | Refetch khi tab lấy lại tiêu điểm (focus) |
| `refetchOnReconnect` | `true` | Refetch khi WS / mạng kết nối lại |
| `refetchInterval` | `false` | Refetch định kỳ theo ms (dùng chung một bộ đếm thời gian cho mỗi `(cache, delay, queryKey)` giữa các observer; bỏ qua các nhịp đang chạy/đang xếp hàng/đang backoff và các giá trị không hợp lệ hoặc `> 2_147_483_647` ms) |
| `refetchIntervalInBackground` | `false` | Tiếp tục polling theo chu kỳ khi tab bị ẩn (`document.hidden`) |
| `enabled` | `true` | Bỏ qua query khi giá trị là `false` |
| `placeholderData` | — | Giá trị ban đầu trước lần fetch đầu tiên |
| `select` | — | Biến đổi `data` cho từng subscription |

### Khóa cache {#cache-key}

Được tạo từ `[service, method, args]`:

```typescript
// All these are the same cache key:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_42']);

// These are different keys:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_43']);
```

Các tham số (`args`) được so sánh sâu (deep-equal) — `{a:1, b:2}` và `{b:2, a:1}`
khớp nhau. Các helper khớp khóa và gom lô (batching) cấp thấp (`hashQueryKey`,
`matchQueryKey`, `matchQueryFilters`, `batchUpdates`, `deepEqual`,
`calculateRetryDelay`, `createAbortSignal`) cũng có thể được import trực tiếp từ
`@omnitron-dev/netron-react/cache`.

### Truy cập cache bằng lập trình {#programmatic-cache-access}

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

Các phương thức lọc theo kiểu TanStack nằm trên **client**; các phương thức
đọc/ghi cấp thấp nằm trên **QueryCache** (`client.getQueryCache()`):

| Phương thức | Nằm trên | Tác dụng |
| ----------- | -------- | -------- |
| `getQueryCache().get(key)` | cache | Đọc dữ liệu đã cache mà không cần subscribe |
| `getQueryCache().set(key, data)` | cache | Ghi trực tiếp vào cache và thay thế các lượt đọc đang chạy cho khóa đó |
| `getQueryCache().setError(key, error)` | cache | Ghi nhận một trạng thái lỗi tường minh trên mục query |
| `getQueryCache().getReadStats()` | cache | Tổng hợp các bộ đếm tiếp nhận lượt đọc (`active`, `queued`, `peak`, `peakQueued`, `started`, `joined`, `rejected`, `cancelled`, `retries`) — không chứa khóa, người dùng hay payload |
| `invalidateQueries(filters)` | client | Đánh dấu các query thông thường và infinite query khớp bộ lọc là cũ (stale) trong khi vẫn giữ giá trị đã cache hiển thị; các subscriber đang hoạt động sẽ refetch (infinite query làm mới các trang được giữ lại theo đúng thứ tự và commit cùng lúc) |
| `removeQueries(filters)` | client | Xóa khỏi cache |
| `cancelQueries(filters)` | client | Hủy các query đang chạy khớp bộ lọc |
| `prefetchQuery(key, (signal) => ..., opts?)` | client | Làm ấm cache mà không cần render; tham gia vào một lượt đọc đang chờ sẵn ngay cả khi hàng đợi đầy, ngược lại sẽ bỏ qua mà không cấp phát trạng thái cache khi đã bão hòa |
| `resetQueryScope()` | client | Tăng số phiên bản phạm vi query (`getQueryScopeRevision()`), xóa sạch cache query + mutation và thông báo cho các provider |
| `clear()` | client | Xóa toàn bộ |

Các thao tác ghi trực tiếp (`set`) và vô hiệu hóa (invalidation) sẽ thay thế
các lượt đọc đang chạy và phát tín hiệu hủy để một phản hồi đến muộn từ yêu
cầu trước đó không thể ghi đè lên trạng thái mới hơn. Mỗi snapshot của query
theo dõi `QueryRead` (`lastReadRevision: number` và `isReadConfirmed: boolean`):
`lastReadRevision` tăng đơn điệu một lần cho mỗi lượt đọc cache được chấp nhận
trên các observer, trong khi các thao tác ghi cục bộ (`set`/`update`),
`invalidate`, `setError`, retry backoff (`onBackoff`) và SSR hydration đặt lại
`isReadConfirmed` thành `false` mà không hoàn nguyên `lastReadRevision`. Việc
remount với dữ liệu còn được giữ lại và một lỗi đã được ghi nhận sẽ hiển thị
trạng thái `'error'` thay vì che giấu lượt đọc nền bị lỗi. Các query thông
thường và infinite query lưu trữ các mục cache riêng biệt, trong khi các phương
thức lọc trên client (`invalidateQueries`, `removeQueries`, `cancelQueries`)
đều khớp cả hai theo cùng một `QueryFilters`.

### Ranh giới tài khoản và quyền hạn {#account-and-permission-boundaries}

Sau khi lớp vận chuyển (transport) hoàn tất mọi bước làm mới token, một mã lỗi
`401` hoặc `403` cuối cùng sẽ xóa cả mục thông thường lẫn infinite cho đúng khóa
query đó (bao gồm các trang và con trỏ được giữ lại) và loại bỏ bất kỳ bản sao
nào đang hiển thị qua `keepPreviousData`. Một sự cố gián đoạn tạm thời có thể
vẫn giữ phản hồi thành công gần nhất hiển thị, trong khi một khi quyền truy cập
đã bị từ chối thì sự cố xảy ra sau đó vẫn giữ kết quả trống.

Khi máy chủ đẩy một sự kiện thu hồi quyền truy cập trước lượt đọc tiếp theo,
hãy đánh dấu khóa bị ảnh hưởng ngay lập tức:

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` hủy các lượt đọc đang chờ cho khóa đó để một phản hồi đến muộn không
thể điền lại dữ liệu, và các observer sẽ bỏ qua `initialData` cũng như
`placeholderData` trong khi trạng thái từ chối còn được lưu trong cache cho đến
khi có một lượt đọc thành công hoặc một lượt ghi tường minh tiếp theo.

Từ Omnitron 0.4.42, `NetronReactClient` tự động theo dõi `AuthenticationClient`
đã cấu hình thông qua `watchAuthScope` (sử dụng `WeakRef` để client không bị giữ
lại trong bộ nhớ) và đặt lại các cache query và mutation bất cứ khi nào phạm vi
xác thực thay đổi (ID người dùng, ID phiên, vai trò, quyền, scope,
loại/issuer/audience của token, opaque token hoặc siêu dữ liệu ngữ cảnh không
rỗng). Các lần làm mới token thông thường mà vẫn giữ nguyên phạm vi đã xác thực
sẽ giữ nguyên cache.

Khi ứng dụng của bạn chuyển đổi một ranh giới phân quyền bên ngoài bản thân
auth token (ví dụ một workspace, tenant hoặc tổ chức đang hoạt động), hãy đặt lại
phạm vi cache một cách tường minh mà không làm ngắt các kết nối vận chuyển:

- Gọi `client.resetQueryScope()` trên một `NetronReactClient` đơn backend
  (`<NetronProvider>` đánh khóa cây con ngữ cảnh của nó bằng
  `getQueryScopeRevision()` để các observer remount sạch sẽ trong khi quyền sở
  hữu kết nối vận chuyển vẫn nằm bên ngoài ranh giới được đánh khóa).
- Truyền prop `cacheScope` dạng opaque (một phiên bản tenant/tổ chức/quyền,
  không bao giờ dùng token) vào `<MultiBackendProvider cacheScope={scopeRevision}>`.
- Đưa workspace hoặc tenant đang hoạt động vào khóa query và tắt
  `keepPreviousData` khi vượt qua ranh giới phân quyền.
- Sử dụng [`useSensitiveQuery`](./react.md#usesensitivequery) cho các khung nhìn
  phải rút dữ liệu đồng bộ khi xảy ra `pagehide`, tab bị ẩn hoặc cửa sổ mất
  tiêu điểm (blur). Các biến thể nhạy cảm nằm trong namespace cache riêng tư
  tách biệt với các mục `useQuery` thông thường (và bị loại trừ khỏi
  `dehydrate()`), hết hạn ngay lập tức khi observer cuối cùng unmount, và vẫn
  bị thu hồi bởi `remove(queryKey)`, `invalidate(queryKey)`, `cancelAll` công
  khai cũng như các trường hợp từ chối truy cập 401/403.

### Giới hạn lượt đọc dùng chung và hủy bỏ {#bounded-shared-reads-and-cancellation}

Mỗi `QueryCache` thực thi một `QueryScheduler` riêng cho từng cache sau bước
gộp khóa query (query-key coalescing) và trước khi điều phối RPC. Cấu hình các
giới hạn thông qua `QueryLimits` trên `NetronReactClient`
(`cache: { maxConcurrent, maxQueued }`) hoặc
`<MultiBackendProvider cacheOptions={{ maxConcurrent, maxQueued }}>`:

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

Các giới hạn không hợp lệ sẽ ném ra `RangeError`. Các lượt đọc phân biệt vượt
quá hàng đợi FIFO sẽ bị từ chối với `QueryCapacityError`
(`retryable === false`), trong khi các lần thử lại (retry) vẫn giữ nguyên khe
tiếp nhận (admission slot) đó. `QueryCache` cũng theo dõi các trình đọc đang bật
và hoạt động tách biệt với các trình lắng nghe thụ động: khi observer đang bật
cuối cùng unmount hoặc tắt đi, một lượt đọc nền không được giữ lại sẽ bị hủy
sau một microtask (giữ nguyên hành vi cho React StrictMode và việc đăng ký lại
của các component anh em). Các lần fetch tường minh qua `refetch()`,
`prefetchQuery()`, và `suspense: true` vẫn được giữ lại xuyên suốt quá trình
unmount.

Để đọc hoặc cập nhật hàm số trực tiếp một giá trị đã cache, hãy dùng
`client.getQueryData(queryKey)` và `client.setQueryData(queryKey, updater)`
(thao tác này phát ra sự kiện `'queryUpdated'` tới các observer đang hoạt động):

```tsx
const prev = client.getQueryData<User>(['users', 'getUser', 'u_42']);
client.setQueryData<User>(['users', 'getUser', 'u_42'], (cur) =>
  cur ? { ...cur, ...patch } : prev,
);
```

### Các mẫu bộ lọc {#filter-patterns}

Các phương thức lọc của client nhận vào một đối tượng `QueryFilters` —
`{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`. Mặc định
`queryKey` khớp theo tiền tố; thêm `exact: true` để khớp chính xác.

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

Dạng hàm `predicate` cho phép bạn vô hiệu hóa theo độ tuổi, trạng thái hoặc bất
kỳ điều kiện tùy chỉnh nào.

## Stale-while-revalidate {#stale-while-revalidate}

```tsx
users.getUser.useQuery([userId], {
  staleTime: 30_000,
  cacheTime: 5 * 60_000,
});
```

Luồng xử lý khi component mount:

```mermaid
flowchart LR
  Mount[Component mounts]
  Mount --> Check{In cache?}
  Check -- no --> Fetch[fetch + return]
  Check -- fresh --> Return[return cached]
  Check -- stale --> Revalidate[return stale + fetch in background]
  Revalidate --> UpdateCache[on success: cache update + re-render]
```

`isStale` được cung cấp trong kết quả — các component có thể hiển thị một chỉ
báo "đang làm mới" nhẹ nhàng trong khi stale-while-revalidate đang chạy.

## Cập nhật lạc quan (Optimistic updates) {#optimistic-updates}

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

Quy trình:
1. **Hủy (Cancel)** để tránh xung đột (race) với các lượt fetch đang chạy.
2. **Chụp ảnh trạng thái (Snapshot)** để phục vụ hoàn nguyên (rollback).
3. **Ghi lạc quan (Optimistic write)** để phản hồi giao diện ngay lập tức.
4. **Hoàn nguyên khi lỗi (Rollback on error)** — khôi phục lại snapshot.
5. **Vô hiệu hóa khi hoàn tất (Invalidate on settled)** — đồng bộ lại với dữ liệu chuẩn từ máy chủ.

## Vô hiệu hóa dựa trên thẻ (Tag-based invalidation) {#tag-based-invalidation}

Đối với các HTTP client không dùng React, hãy gắn một `HttpCacheManager` vào
peer và gắn thẻ các lời gọi thông qua phương thức fluent `.cache({ tags })`:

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

Các thẻ là những chuỗi tùy ý — các mẫu phổ biến:

- `user:<id>` — vô hiệu hóa các query của một người dùng
- `tenant:<id>` — vô hiệu hóa các query của một tenant
- `entity:<type>` — vô hiệu hóa một tập hợp (collection)
- `feature:<flag>` — vô hiệu hóa khi một cờ tính năng (flag) đổi trạng thái

Một mục cache duy nhất có thể mang nhiều thẻ; việc vô hiệu hóa bất kỳ thẻ nào
trong số đó sẽ xóa mục đó và tách rời mọi lượt đọc đang chờ khớp với nó.
`cache.invalidate()` cũng chấp nhận một `RegExp` cho khóa hoặc một chuỗi
`'prefix*'` để vô hiệu hóa theo mẫu.

`HttpCacheManager` cũng cung cấp một đối tượng `scope` được xoay vòng khi gọi
`clear()` (thu hồi các lượt điền cache đang chạy và đặt lại phạm vi khử trùng
lặp), `getShared(key, fetcher, options, onEntry?, signal?)` để gộp các lượt
miss đồng thời có cùng chính sách cache và danh sách thẻ đã sắp xếp, và cơ chế
loại bỏ theo thứ tự ghi kết hợp `maxEntries` + `maxSizeBytes` (các mục quá kích
thước sẽ bỏ qua lưu trữ và xóa mọi giá trị cũ hơn tại khóa đó mà không làm mất
các mục không liên quan). Trong `QueryBuilder`, `.dedupe(intentId)` giới hạn
phạm vi khử trùng lặp đang chạy theo
`(transport, cacheManager.scope, service, method, intent, optimistic)` (một lượt
ghi lạc quan chỉ được khử trùng lặp khi có `.dedupe(intentId)` tường minh),
`.optimistic()` và `.background()` không thể kết hợp với nhau, và
`.invalidateOn(tags)` vô hiệu hóa các thẻ một lần khi thành công trong phạm vi
`cacheManager.scope` ban đầu.

## Nạp trước (Prefetching) {#prefetching}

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

Khi người dùng di chuột qua một liên kết, hãy nạp trước dữ liệu của trang đích
để giao diện đích render tức thì. Hàm `fetcher` nhận một `AbortSignal`;
`prefetchQuery` tham gia vào một lượt đọc đang chờ sẵn cho cùng khóa ngay cả khi
hàng đợi đọc đã đầy, và ngược lại sẽ bỏ qua mà không cấp phát trạng thái cache
(đồng thời tăng `getReadStats().rejected`) khi công suất đã bão hòa.

## Thống kê cache {#cache-stats}

`HttpCacheManager` dạng fluent cung cấp các số liệu thống kê hit/miss:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Hiển thị trong devtools hoặc bảng điều khiển số liệu (metrics dashboard).

## Tương đồng với React Query {#react-query-parity}

API QueryCache của netron-react được thiết kế có chủ đích để tương thích ở mức
tổng quan với TanStack Query — nếu bạn đã từng dùng React Query, mô hình tư duy
hoàn toàn tương đồng. Các điểm khác biệt:

- Khóa cache là `[service, method, args]` chứ không phải dạng tự do.
- Được vận hành bên dưới bởi netron-browser, không phải fetch thô.
- Subscribe thông qua các hook `useService` / `useQuery`; cùng một cấu trúc dữ liệu trả về.

## Các thực hành tốt nhất {#best-practices}

- **`staleTime` ≥ 30 s** cho hầu hết các query đọc — tiết kiệm các lượt
  refetch không cần thiết.
- **`refetchOnWindowFocus: true`** cho các bảng điều khiển và giao diện quản
  trị — giữ dữ liệu luôn mới sau khi quay lại tab.
- **Cập nhật lạc quan (Optimistic updates)** cho các mutation cần phản hồi
  nhanh — nhưng luôn vô hiệu hóa khi hoàn tất (on settled) để hội tụ về dữ liệu
  chuẩn từ máy chủ.
- **Vô hiệu hóa theo khóa rộng nhất hợp lý** sau các mutation — vô hiệu hóa
  `['users']` sau khi tạo người dùng mới sẽ bao phủ luôn cả các lời gọi `list` +
  `count` + `getUser`.
- **Dùng thẻ (tags) cho các client không phải React** — dễ suy luận hơn so với
  các mẫu khóa (key patterns).
- **Không cache các lời gọi thay đổi dữ liệu (mutating calls).** `delete` /
  `update` không bao giờ nên đọc từ cache.

## Các anti-pattern {#anti-patterns}

- **Đặt `staleTime: 0` ở mọi nơi.** Làm mất tác dụng của cache; mỗi lần mount đều fetch lại.
- **`cacheTime: Infinity`.** Cache phình to không giới hạn; dù vậy, lần gọi đầu tiên sau khi tải lại trang vẫn ở trạng thái cold.
- **Ghi cache thủ công từ nhiều component.** Hãy dùng invalidation; việc ghi thủ công rất dễ gây lệch dữ liệu.
- **Cache danh sách phân trang mà không dùng key theo trang.**
  `[users, list, {page: 1}]` và `[users, list, {page: 2}]`
  phải là các key tách biệt.
- **Invalidate sau mỗi lần gõ phím.** Hãy debounce hoặc chuyển sang
  `onBlur`.

## Xem thêm {#see-also}

- [Client trên trình duyệt](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — giao diện fluent `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Đa backend](./multi-backend.md) — cache dùng chung giữa các backend
