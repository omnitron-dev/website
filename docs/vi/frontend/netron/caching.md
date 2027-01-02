---
sidebar_position: 6
id: "vi/frontend/netron/caching"
slug: "/vi/docs/frontend/netron/caching"
title: "Bộ nhớ đệm (Caching)"
description: "Bộ nhớ đệm LRU, cơ chế stale-while-revalidate và vô hiệu hóa theo tag."
locale: "vi"
canonicalId: "frontend/netron/caching"
canonicalSha256: "777b917ac7153d66"
---

# Bộ nhớ đệm {#caching}

netron-browser lưu cache phản hồi HTTP thông qua **giao diện HTTP fluent** (`HttpCacheManager`); netron-react bổ sung thêm một lớp query cache ở phía trên với cơ chế subscription nhận biết trạng thái React.

## Hai lớp cache {#two-cache-layers}

| Lớp | Khi nào nên dùng |
| --- | ---------------- |
| **Fluent cache của netron-browser** (`HttpCacheManager`) | Vanilla JS / web worker / HTTP client không dùng React |
| **QueryCache của netron-react** | Ứng dụng React — được dùng bởi `useQuery` |

Cả hai đều chia sẻ cùng ngữ nghĩa về TTL / stale-while-revalidate / vô hiệu hóa theo tag. Hãy chọn một lớp — không lưu cache hai lần.

> Fluent cache được bật chủ động theo từng lời gọi (`.cache(...)`) trên một
> service lấy qua `peer.queryFluentInterface(...)`. Luồng
> `createClient()` / `HttpClient` cơ bản **không** lưu cache
> (`NetronClientOptions.http` không có tùy chọn cache; chỉ có `HttpBackendOptions`
> đa backend giữ lại các trường cũ không còn tác dụng là `caching`/`cacheTTL`/`batching`).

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
| `staleTime` | `0` | Dữ liệu còn mới (fresh) trong N ms; khi còn mới, không refetch khi mount/subscribe |
| `cacheTime` | `5 * 60_000` | Xóa khỏi cache sau N ms kể từ khi subscriber cuối cùng unmount |
| `refetchOnWindowFocus` | `true` | Refetch khi tab lấy lại focus |
| `refetchOnReconnect` | `true` | Refetch khi WS / mạng kết nối lại |
| `refetchInterval` | `false` | Refetch định kỳ theo ms (dùng chung một bộ đếm thời gian cho mỗi `(cache, delay, queryKey)` giữa các observer; bỏ qua các nhịp đang in-flight/queued/backoff và các giá trị không hợp lệ/`> 2_147_483_647` ms) |
| `refetchIntervalInBackground` | `false` | Tiếp tục polling theo chu kỳ ngay cả khi tab bị ẩn (`document.hidden`) |
| `enabled` | `true` | Bỏ qua query khi đặt là `false` |
| `placeholderData` | — | Giá trị ban đầu trước lần fetch đầu tiên |
| `select` | — | Biến đổi `data` theo từng subscription |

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

Các tham số `args` được so sánh bằng deep-equal — `{a:1, b:2}` và `{b:2, a:1}`
khớp với nhau. Các hàm tiện ích khớp khóa và xử lý theo lô ở mức thấp (`hashQueryKey`,
`matchQueryKey`, `matchQueryFilters`, `batchUpdates`, `deepEqual`,
`calculateRetryDelay`, `createAbortSignal`) cũng có thể import trực tiếp từ
`@omnitron-dev/netron-react/cache`.

### Truy cập cache bằng mã lệnh {#programmatic-cache-access}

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

Các phương thức lọc theo phong cách TanStack nằm trên **client**; các
phương thức đọc/ghi mức thấp nằm trên **QueryCache**
(`client.getQueryCache()`):

| Phương thức | Nằm trên | Tác dụng |
| ----------- | -------- | -------- |
| `getQueryCache().get(key)` | cache | Đọc dữ liệu đã cache mà không cần subscribe |
| `getQueryCache().set(key, data)` | cache | Ghi trực tiếp vào cache và thay thế các lượt đọc đang in-flight cho khóa đó |
| `getQueryCache().setError(key, error)` | cache | Ghi nhận một trạng thái lỗi tường minh trên mục query |
| `getQueryCache().getReadStats()` | cache | Tổng hợp các bộ đếm tiếp nhận lượt đọc (`active`, `queued`, `peak`, `peakQueued`, `started`, `joined`, `rejected`, `cancelled`, `retries`) — không chứa khóa, người dùng hay payload |
| `invalidateQueries(filters)` | client | Đánh dấu các query thông thường và infinite query khớp bộ lọc là đã cũ (stale) trong khi vẫn giữ giá trị đã cache hiển thị; các subscriber đang hoạt động sẽ refetch (infinite query làm mới các trang được giữ lại theo thứ tự và commit cùng lúc) |
| `removeQueries(filters)` | client | Xóa khỏi cache |
| `cancelQueries(filters)` | client | Hủy các query đang in-flight khớp với bộ lọc |
| `prefetchQuery(key, (signal) => ..., opts?)` | client | Làm nóng cache mà không cần render; tham gia vào lượt đọc đang chờ sẵn ngay cả khi hàng đợi đầy, ngược lại sẽ bỏ qua mà không cấp phát trạng thái cache khi đã bão hòa |
| `resetQueryScope()` | client | Tăng số phiên bản phạm vi query (`getQueryScopeRevision()`), xóa query cache + mutation cache và thông báo cho các provider |
| `clear()` | client | Xóa toàn bộ |

Các thao tác ghi trực tiếp (`set`) và vô hiệu hóa sẽ thay thế các lượt đọc đang in-flight
và gửi tín hiệu hủy để phản hồi đến muộn từ một yêu cầu trước đó không thể ghi đè
trạng thái mới hơn. Mỗi snapshot của query theo dõi `QueryRead` (`lastReadRevision: number` và
`isReadConfirmed: boolean`): `lastReadRevision` tăng đơn điệu một lần cho mỗi
lượt đọc cache được chấp nhận giữa các observer, trong khi các thao tác ghi cục bộ (`set`/`update`),
`invalidate`, `setError`, retry backoff (`onBackoff`) và SSR hydration đặt lại
`isReadConfirmed` về `false` mà không quay ngược `lastReadRevision`. Khi remount
với dữ liệu được giữ lại và một lỗi đã được ghi nhận, trạng thái `'error'` sẽ được hiển thị
thay vì che giấu lượt đọc nền bị lỗi. Query thông thường và infinite query lưu trữ các mục cache tách biệt nhau,
trong khi các phương thức lọc trên client (`invalidateQueries`, `removeQueries`, `cancelQueries`)
khớp cả hai theo cùng một `QueryFilters`.

### Ranh giới tài khoản và quyền hạn {#account-and-permission-boundaries}

Sau khi lớp truyền tải hoàn tất mọi lượt làm mới token, mã lỗi cuối cùng `401` hoặc `403` sẽ xóa
cả mục thông thường lẫn mục infinite cho chính xác khóa query đó (bao gồm các trang
và con trỏ được giữ lại) và loại bỏ mọi bản sao đang hiển thị qua `keepPreviousData`. Một sự cố
tạm thời có thể giữ nguyên phản hồi thành công gần nhất hiển thị, trong khi một khi quyền truy cập đã bị
từ chối thì sự cố xảy ra sau đó vẫn giữ kết quả trống.

Khi máy chủ đẩy sự kiện thu hồi quyền truy cập trước lượt đọc tiếp theo, hãy đánh dấu
khóa bị ảnh hưởng ngay lập tức:

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` hủy các lượt đọc đang chờ cho khóa đó để phản hồi đến muộn không thể
điền lại dữ liệu vào cache, và các observer sẽ bỏ qua `initialData` cũng như `placeholderData` trong khi
trạng thái từ chối truy cập được lưu cache cho đến khi có lượt đọc thành công tiếp theo hoặc thao tác ghi tường minh.

Từ Omnitron 0.4.42, `NetronReactClient` tự động theo dõi `AuthenticationClient` đã cấu hình
của nó thông qua `watchAuthScope` (sử dụng `WeakRef` để client
không bị giữ lại trong bộ nhớ) và đặt lại query cache cùng mutation cache bất cứ khi nào
phạm vi đã xác thực thay đổi (ID người dùng, ID phiên, vai trò, quyền hạn, scope,
loại/issuer/audience của token, opaque token hoặc metadata ngữ cảnh không rỗng).
Các lượt làm mới token thông thường mà vẫn giữ nguyên phạm vi đã xác minh sẽ giữ nguyên cache.

Khi ứng dụng của bạn chuyển đổi ranh giới phân quyền bên ngoài chính auth token
(ví dụ như workspace, tenant hoặc organization đang hoạt động), hãy đặt lại phạm vi
cache một cách tường minh mà không làm ngắt các kết nối truyền tải:

- Gọi `client.resetQueryScope()` trên `NetronReactClient` đơn backend
  (`<NetronProvider>` gắn key cho cây ngữ cảnh con của nó bằng `getQueryScopeRevision()` để
  các observer remount sạch sẽ trong khi quyền sở hữu kết nối truyền tải vẫn nằm ngoài ranh giới gắn key đó).
- Truyền prop `cacheScope` dạng opaque (một số phiên bản tenant/org/quyền hạn, tuyệt đối không dùng
  token) cho `<MultiBackendProvider cacheScope={scopeRevision}>`.
- Đưa workspace hoặc tenant đang hoạt động vào khóa query và tắt
  `keepPreviousData` khi vượt qua các ranh giới phân quyền.
- Sử dụng [`useSensitiveQuery`](./react.md#usesensitivequery) cho các màn hình phải
  thu hồi dữ liệu đồng bộ khi xảy ra `pagehide`, ẩn tab hoặc mất focus cửa sổ (window blur). Các biến thể
  nhạy cảm nằm trong các namespace cache riêng tư tách biệt khỏi các mục `useQuery` thông thường
  (và bị loại trừ khỏi `dehydrate()`), hết hạn ngay lập tức khi observer cuối cùng
  unmount, và vẫn bị thu hồi bởi `remove(queryKey)`,
  `invalidate(queryKey)`, `cancelAll` công khai cũng như các phản hồi từ chối truy cập 401/403.

### Giới hạn đọc dùng chung và hủy yêu cầu {#bounded-shared-reads-and-cancellation}

Mỗi `QueryCache` áp dụng một `QueryScheduler` riêng cho từng cache sau bước gộp
khóa query (query-key coalescing) và trước bước gửi RPC. Cấu hình các giới hạn thông qua `QueryLimits` trên
`NetronReactClient` (`cache: { maxConcurrent, maxQueued }`) hoặc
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

Các giới hạn không hợp lệ sẽ ném ra `RangeError`. Các lượt đọc riêng biệt vượt quá hàng đợi FIFO sẽ bị từ chối
với `QueryCapacityError` (`retryable === false`), trong khi các lượt thử lại vẫn giữ nguyên slot tiếp nhận đó.
`QueryCache` cũng theo dõi riêng các reader đang bật hoạt động (active enabled readers) so với
các listener thụ động: khi observer đang bật cuối cùng unmount hoặc bị tắt, một lượt đọc nền không được
giữ lại (non-retained) sẽ hủy sau một microtask (bảo toàn React
StrictMode và việc subscribe lại của component anh em). Các lượt fetch tường minh từ `refetch()`,
`prefetchQuery()`, và `suspense: true` vẫn được giữ lại xuyên suốt quá trình unmount.

Để đọc hoặc vá giá trị đã cache theo kiểu hàm trực tiếp, hãy sử dụng
`client.getQueryData(queryKey)` và `client.setQueryData(queryKey, updater)`
(thao tác này phát sự kiện `'queryUpdated'` tới các observer đang hoạt động):

```tsx
const prev = client.getQueryData<User>(['users', 'getUser', 'u_42']);
client.setQueryData<User>(['users', 'getUser', 'u_42'], (cur) =>
  cur ? { ...cur, ...patch } : prev,
);
```

### Các mẫu bộ lọc {#filter-patterns}

Các phương thức lọc của client nhận một đối tượng `QueryFilters` —
`{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`.
Mặc định `queryKey` khớp theo tiền tố; thêm `exact: true` để
khớp chính xác.

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

Dạng hàm `predicate` cho phép bạn vô hiệu hóa theo tuổi dữ liệu,
trạng thái hoặc bất kỳ điều kiện tùy chỉnh nào.

## Cơ chế stale-while-revalidate {#stale-while-revalidate}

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

`isStale` được cung cấp trong kết quả trả về — component có thể hiển thị một
chỉ báo "đang làm mới" nhẹ nhàng trong khi quá trình stale-while-revalidate
đang chạy.

## Cập nhật lạc quan {#optimistic-updates}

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

Quy trình chuẩn:
1. **Hủy (Cancel)** để tránh xung đột với các lượt fetch đang in-flight.
2. **Chụp ảnh trạng thái (Snapshot)** để phục vụ rollback.
3. **Ghi lạc quan (Optimistic write)** để phản hồi UI tức thì.
4. **Hoàn tác khi lỗi (Rollback on error)** — khôi phục lại snapshot.
5. **Vô hiệu hóa khi hoàn tất (Invalidate on settled)** — đồng bộ lại với dữ liệu chuẩn từ máy chủ.

## Vô hiệu hóa dựa trên tag {#tag-based-invalidation}

Đối với các HTTP client không dùng React, hãy gắn một `HttpCacheManager` vào
peer và gắn tag cho các lời gọi thông qua phương thức fluent `.cache({ tags })`:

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

Tag là các chuỗi tùy ý — các mẫu phổ biến gồm:

- `user:<id>` — vô hiệu hóa các query của một người dùng
- `tenant:<id>` — vô hiệu hóa các query của một tenant
- `entity:<type>` — vô hiệu hóa một tập hợp thực thể
- `feature:<flag>` — vô hiệu hóa khi một feature flag thay đổi

Một mục cache đơn lẻ có thể mang nhiều tag; vô hiệu hóa bất kỳ
tag nào đều sẽ xóa mục đó và tách mọi lượt đọc đang chờ in-flight khớp với nó.
`cache.invalidate()` cũng chấp nhận một khóa `RegExp` hoặc chuỗi `'prefix*'` để
vô hiệu hóa dựa trên mẫu.

`HttpCacheManager` cũng cung cấp một đối tượng `scope` được xoay vòng khi gọi `clear()` (thu hồi
các lượt điền cache đang in-flight và đặt lại phạm vi khử trùng lặp), `getShared(key, fetcher, options, onEntry?, signal?)`
để gộp các lượt cache miss đồng thời có cùng chính sách cache và danh sách tag đã sắp xếp khớp nhau,
cùng cơ chế loại bỏ theo thứ tự ghi kết hợp `maxEntries` + `maxSizeBytes` (các mục quá kích thước
sẽ bỏ qua lưu trữ và xóa mọi giá trị cũ hơn tại khóa đó mà không đẩy các mục không liên quan ra khỏi cache).
Trong `QueryBuilder`, `.dedupe(intentId)` giới hạn phạm vi khử trùng lặp in-flight
theo `(transport, cacheManager.scope, service, method, intent, optimistic)`
(một thao tác ghi lạc quan chỉ khử trùng lặp khi có `.dedupe(intentId)` tường minh),
`.optimistic()` và `.background()` không thể kết hợp với nhau, và `.invalidateOn(tags)`
vô hiệu hóa các tag một lần khi thành công trong phạm vi `cacheManager.scope` gốc.

## Tải trước (Prefetching) {#prefetching}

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

Khi người dùng di chuột qua một liên kết, hãy tải trước dữ liệu của trang đích để
màn hình đích render ngay lập tức. Hàm `fetcher` nhận vào một `AbortSignal`;
`prefetchQuery` tham gia vào lượt đọc đang chờ sẵn cho cùng khóa ngay cả khi hàng đợi
đọc đã đầy, và ngược lại sẽ bỏ qua mà không cấp phát trạng thái cache (đồng thời tăng
`getReadStats().rejected`) khi công suất đã bão hòa.

## Thống kê cache {#cache-stats}

`HttpCacheManager` fluent cung cấp số liệu thống kê hit/miss:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Hiển thị các số liệu này trong devtools hoặc bảng điều khiển giám sát.

## Mức độ tương đồng với React Query {#react-query-parity}

API QueryCache của netron-react được thiết kế có chủ đích để tương thích ở mức cao với
TanStack Query — nếu bạn đã từng dùng React Query, mô hình tư duy sẽ hoàn toàn quen thuộc.
Các điểm khác biệt gồm:

- Khóa cache là `[service, method, args]`, không phải dạng tự do.
- Được hậu thuẫn bởi netron-browser, không phải raw fetch.
- Subscribe thông qua các hook `useService` / `useQuery`; cấu trúc trả về tương đồng.

## Thực hành tốt nhất {#best-practices}

- **`staleTime` ≥ 30 s** cho hầu hết các query đọc — giảm bớt các lượt
  refetch không cần thiết.
- **`refetchOnWindowFocus: true`** cho các bảng điều khiển và giao diện
  quản trị — giữ dữ liệu luôn mới sau khi quay lại tab.
- **Cập nhật lạc quan** cho các mutation cần phản hồi nhanh — nhưng
  luôn vô hiệu hóa khi hoàn tất (on settled) để hội tụ về dữ liệu chuẩn trên máy chủ.
- **Vô hiệu hóa theo khóa rộng hợp lý nhất** sau các mutation —
  vô hiệu hóa `['users']` sau khi tạo người dùng sẽ bao phủ được cả các nơi gọi `list`
  + `count` + `getUser`.
- **Sử dụng tag cho các client không dùng React** — dễ suy luận và quản lý hơn
  so với các mẫu khóa.
- **Không lưu cache các lời gọi thay đổi dữ liệu.** `delete` / `update` tuyệt đối không bao giờ
  đọc từ cache.

## Các anti-pattern {#anti-patterns}

- **Đặt `staleTime: 0` ở mọi nơi.** Làm mất tác dụng của cache; mỗi lần mount đều fetch lại dữ liệu.
- **Đặt `cacheTime: Infinity`.** Cache phình to không giới hạn; dù sao thì lần gọi đầu tiên sau khi tải lại trang cũng vẫn là cold cache.
- **Ghi cache thủ công từ nhiều component.** Hãy dùng invalidation; việc ghi thủ công rất dễ bị lệch dữ liệu.
- **Cache danh sách phân trang nhưng không dùng key phân biệt theo trang.**
  `[users, list, {page: 1}]` và `[users, list, {page: 2}]` phải là các key tách biệt.
- **Invalidate sau mỗi lần gõ phím.** Hãy debounce hoặc chuyển sang `onBlur`.

## Xem thêm {#see-also}

- [Client trên trình duyệt](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — `HttpCacheManager` / `.cache()` theo phong cách fluent
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Đa backend](./multi-backend.md) — chia sẻ cache giữa nhiều backend
