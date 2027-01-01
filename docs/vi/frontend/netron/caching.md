---
sidebar_position: 6
id: "vi/frontend/netron/caching"
slug: "/vi/docs/frontend/netron/caching"
title: "Bộ nhớ đệm"
description: "Bộ nhớ đệm LRU, stale-while-revalidate, vô hiệu hóa theo thẻ."
locale: "vi"
canonicalId: "frontend/netron/caching"
canonicalSha256: "120690cbb5026590"
---

# Bộ nhớ đệm {#caching}

netron-browser lưu đệm các phản hồi HTTP thông qua **giao diện HTTP dạng fluent** (`HttpCacheManager`); netron-react bổ sung một lớp bộ nhớ đệm truy vấn phía trên với các subscription nhận biết được trạng thái của React.

## Hai tầng bộ nhớ đệm {#two-cache-layers}

| Tầng | Khi nào nên dùng |
| ----- | ----------- |
| **Bộ nhớ đệm fluent của netron-browser** (`HttpCacheManager`) | Vanilla JS / web worker / HTTP client không dùng React |
| **QueryCache của netron-react** | Ứng dụng React — được sử dụng bởi `useQuery` |

Cả hai đều dùng chung ngữ nghĩa TTL / stale-while-revalidate / vô hiệu hóa theo thẻ (tag invalidation). Hãy chọn một tầng — không lưu đệm hai lần.

> Bộ nhớ đệm fluent được kích hoạt theo từng lời gọi (`.cache(...)`) trên một
> service lấy qua `peer.queryFluentInterface(...)`. Đường dẫn `createClient()` /
> `HttpClient` cơ bản **không** lưu đệm — các tùy chọn `http.caching` /
> `http.cacheTTL` của nó hiện không có tác dụng.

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
| ------ | ------- | ------- |
| `staleTime` | `0` | Dữ liệu còn mới trong N ms; khi còn mới, không tải lại (refetch) lúc đăng ký theo dõi |
| `cacheTime` | `5 * 60_000` | Xóa khỏi bộ nhớ đệm sau N ms kể từ khi subscriber cuối cùng hủy gắn kết (unmount) |
| `refetchOnMount` | `true` | Tải lại khi một component gắn kết (mount) và đăng ký theo dõi khóa này |
| `refetchOnWindowFocus` | `true` | Tải lại khi tab lấy lại tiêu điểm (focus) |
| `refetchOnReconnect` | `true` | Tải lại khi WS / mạng kết nối lại |
| `refetchInterval` | `false` | Tải lại định kỳ theo ms (dùng chung một bộ đếm thời gian cho mỗi `(cache, delay, queryKey)` giữa các observer; bỏ qua các nhịp khi đang xử lý/đang chờ hàng đợi/backoff và các giá trị không hợp lệ/`> 2_147_483_647` ms) |
| `refetchIntervalInBackground` | `false` | Tiếp tục thăm dò định kỳ ngay cả khi tab bị ẩn (`document.hidden`) |
| `enabled` | `true` | Bỏ qua truy vấn khi giá trị là `false` |
| `placeholderData` | — | Giá trị khởi tạo trước lần tải đầu tiên |
| `select` | — | Biến đổi `data` cho từng subscription |

### Khóa bộ nhớ đệm {#cache-key}

Được tạo từ `[service, method, args]`:

```typescript
// All these are the same cache key:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_42']);

// These are different keys:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_43']);
```

Các đối số (`args`) được so sánh theo giá trị sâu (deep-equal) — `{a:1, b:2}` và `{b:2, a:1}`
khớp nhau. Các hàm trợ giúp so khớp khóa cấp thấp và gộp lô (`hashQueryKey`,
`matchQueryKey`, `matchQueryFilters`, `batchUpdates`, `deepEqual`,
`calculateRetryDelay`, `createAbortSignal`) cũng có thể được import trực tiếp từ
`@omnitron-dev/netron-react/cache`.

### Truy cập bộ nhớ đệm bằng lập trình {#programmatic-cache-access}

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

Các phương thức lọc theo kiểu TanStack nằm trên **client**; các phương thức
đọc/ghi cấp thấp nằm trên **QueryCache** (`client.getQueryCache()`):

| Phương thức | Nằm trên | Tác dụng |
| ------ | -------- | ------ |
| `getQueryCache().get(key)` | cache | Đọc dữ liệu đã lưu đệm mà không đăng ký theo dõi |
| `getQueryCache().set(key, data)` | cache | Ghi trực tiếp vào bộ nhớ đệm và thay thế các lượt đọc đang thực thi cho khóa đó |
| `getQueryCache().setError(key, error)` | cache | Ghi nhận trạng thái lỗi tường minh trên mục truy vấn |
| `getQueryCache().getReadStats()` | cache | Bộ đếm tiếp nhận lượt đọc tổng hợp (`active`, `queued`, `peak`, `peakQueued`, `started`, `joined`, `rejected`, `cancelled`, `retries`) — không chứa khóa, người dùng hay payload |
| `invalidateQueries(filters)` | client | Đánh dấu các truy vấn thông thường và truy vấn vô hạn (infinite query) khớp bộ lọc là đã cũ (stale) trong khi vẫn giữ giá trị đệm hiển thị; các subscriber đang hoạt động sẽ tải lại (truy vấn vô hạn làm mới các trang được giữ lại theo thứ tự và commit cùng lúc) |
| `removeQueries(filters)` | client | Xóa khỏi bộ nhớ đệm |
| `cancelQueries(filters)` | client | Hủy các truy vấn đang thực thi khớp với bộ lọc |
| `prefetchQuery(key, (signal) => ..., opts?)` | client | Nạp ấm bộ nhớ đệm mà không cần render; tham gia vào một lượt đọc đang chờ ngay cả khi hàng đợi đã đầy, ngược lại sẽ bỏ qua mà không cấp phát trạng thái bộ nhớ đệm khi đã bão hòa |
| `resetQueryScope()` | client | Tăng phiên bản phạm vi truy vấn (`getQueryScopeRevision()`), xóa bộ nhớ đệm truy vấn + mutation và thông báo cho các provider |
| `clear()` | client | Xóa toàn bộ dữ liệu |

Các thao tác ghi trực tiếp (`set`) và vô hiệu hóa sẽ thay thế các lượt đọc đang thực thi và phát tín hiệu
hủy để phản hồi đến muộn từ yêu cầu trước đó không thể ghi đè lên trạng thái
mới hơn. Mọi snapshot truy vấn đều theo dõi `QueryRead` (`lastReadRevision: number` và
`isReadConfirmed: boolean`): `lastReadRevision` tăng đơn điệu một lần cho mỗi
lượt đọc bộ nhớ đệm được chấp nhận trên các observer, trong khi các lượt ghi cục bộ (`set`/`update`),
`invalidate`, `setError`, thử lại backoff (`onBackoff`) và SSR hydration đặt lại
`isReadConfirmed` về `false` mà không hoàn nguyên `lastReadRevision`. Việc gắn kết lại (remount)
khi vẫn còn dữ liệu được giữ lại và có lỗi được ghi nhận sẽ hiển thị trạng thái `'error'` thay vì
che giấu lượt đọc nền bị lỗi. Truy vấn thông thường và truy vấn vô hạn lưu các mục bộ nhớ đệm riêng biệt, trong khi
các phương thức lọc trên client (`invalidateQueries`, `removeQueries`, `cancelQueries`)
khớp cả hai theo cùng một `QueryFilters`.

### Ranh giới tài khoản và quyền hạn {#account-and-permission-boundaries}

Sau khi tầng truyền tải hoàn tất mọi quá trình làm mới token, mã lỗi cuối cùng `401` hoặc `403` sẽ xóa
cả mục thông thường và mục vô hạn cho chính xác khóa truy vấn đó (bao gồm các trang và con trỏ
được giữ lại) đồng thời loại bỏ mọi bản sao đang hiển thị qua `keepPreviousData`. Một sự cố mạng
tạm thời có thể giữ lại phản hồi thành công gần nhất để hiển thị, trong khi một khi quyền truy cập đã
bị từ chối thì sự cố sau đó sẽ giữ kết quả ở trạng thái trống.

Khi máy chủ đẩy sự kiện thu hồi quyền truy cập trước lượt đọc tiếp theo, hãy đánh dấu
khóa bị ảnh hưởng ngay lập tức:

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` hủy các lượt đọc đang chờ cho khóa đó để phản hồi đến muộn không thể
điền lại dữ liệu vào bộ nhớ đệm, và các observer bỏ qua `initialData` cùng `placeholderData` trong khi
trạng thái từ chối đang được lưu đệm cho đến khi có lượt đọc thành công tiếp theo hoặc lượt ghi tường minh.

Từ Omnitron 0.4.42, `NetronReactClient` tự động theo dõi `AuthenticationClient` đã cấu hình
thông qua `watchAuthScope` (sử dụng `WeakRef` để client không bị giữ lại trong bộ nhớ)
và đặt lại bộ nhớ đệm truy vấn cũng như mutation bất cứ khi nào phạm vi đã xác thực
thay đổi (ID người dùng, ID phiên, vai trò, quyền hạn, scope, loại/issuer/audience của token,
opaque token, hoặc metadata ngữ cảnh không rỗng). Các lần làm mới token thông thường mà vẫn giữ nguyên
cùng phạm vi đã xác minh sẽ giữ nguyên bộ nhớ đệm.

Khi ứng dụng của bạn chuyển đổi ranh giới phân quyền bên ngoài chính auth token
(ví dụ như workspace, tenant hoặc tổ chức đang hoạt động), hãy đặt lại phạm vi bộ nhớ đệm
một cách tường minh mà không làm gián đoạn các kết nối truyền tải:

- Gọi `client.resetQueryScope()` trên một `NetronReactClient` dùng một backend duy nhất
  (`<NetronProvider>` gán key cho cây con context của nó theo `getQueryScopeRevision()` để các
  observer gắn kết lại sạch sẽ trong khi quyền sở hữu kết nối truyền tải vẫn nằm ngoài ranh giới được gán key).
- Truyền một prop `cacheScope` dạng opaque (một phiên bản tenant/tổ chức/quyền hạn, không bao giờ là
  token) vào `<MultiBackendProvider cacheScope={scopeRevision}>`.
- Đưa workspace hoặc tenant đang hoạt động vào khóa truy vấn và tắt
  `keepPreviousData` khi vượt qua các ranh giới phân quyền.
- Sử dụng [`useSensitiveQuery`](./react.md#usesensitivequery) cho các giao diện bắt buộc phải
  thu hồi đồng bộ khi xảy ra `pagehide`, ẩn tab hoặc mất tiêu điểm cửa sổ (window blur). Các biến thể
  nhạy cảm nằm trong các namespace bộ nhớ đệm riêng tư, tách biệt khỏi các mục `useQuery` thông thường
  (và bị loại trừ khỏi `dehydrate()`), hết hạn ngay lập tức khi observer cuối cùng hủy gắn kết,
  và vẫn bị thu hồi bởi `remove(queryKey)`, `invalidate(queryKey)`, `cancelAll` công khai
  cũng như các từ chối truy cập 401/403.

### Đọc dùng chung có giới hạn và hủy bỏ {#bounded-shared-reads-and-cancellation}

Mỗi `QueryCache` thực thi một `QueryScheduler` riêng cho từng bộ nhớ đệm sau bước gộp khóa truy vấn
và trước khi điều phối RPC. Cấu hình giới hạn thông qua `QueryLimits` trên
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
với `QueryCapacityError` (`retryable === false`), trong khi các lượt thử lại vẫn giữ nguyên
suất tiếp nhận đó. `QueryCache` cũng theo dõi riêng các trình đọc đang bật (enabled) so với các
trình lắng nghe thụ động: khi observer đang bật cuối cùng hủy gắn kết hoặc bị tắt, một lượt đọc nền
không được giữ lại sẽ bị hủy sau một microtask (bảo toàn React StrictMode và việc
đăng ký lại của các component anh em). Các lượt tải tường minh từ `refetch()`, `prefetchQuery()`,
và `suspense: true` vẫn được giữ lại xuyên suốt quá trình hủy gắn kết.

Để vá một giá trị đã lưu đệm theo kiểu hàm, hãy đọc rồi ghi đè:

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### Các mẫu bộ lọc {#filter-patterns}

Các phương thức lọc của client nhận vào một đối tượng `QueryFilters` —
`{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`.
Mặc định `queryKey` khớp theo tiền tố; thêm `exact: true` để
khớp chính xác hoàn toàn.

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

Dạng hàm `predicate` cho phép bạn vô hiệu hóa theo độ tuổi dữ liệu,
trạng thái hoặc bất kỳ điều kiện tùy chỉnh nào.

## Cơ chế stale-while-revalidate {#stale-while-revalidate}

```tsx
users.getUser.useQuery([userId], {
  staleTime: 30_000,
  cacheTime: 5 * 60_000,
});
```

Luồng xử lý khi component gắn kết (mount):

```mermaid
flowchart LR
  Mount[Component mounts]
  Mount --> Check{In cache?}
  Check -- no --> Fetch[fetch + return]
  Check -- fresh --> Return[return cached]
  Check -- stale --> Revalidate[return stale + fetch in background]
  Revalidate --> UpdateCache[on success: cache update + re-render]
```

`isStale` được trả về trong kết quả — các component có thể hiển thị một
chỉ báo "đang làm mới" nhẹ nhàng trong khi stale-while-revalidate
đang chạy.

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

Quy trình mẫu:
1. **Hủy (Cancel)** để tránh xung đột (race) với các lượt tải đang thực thi.
2. **Chụp ảnh trạng thái (Snapshot)** để phục vụ hoàn tác (rollback).
3. **Ghi lạc quan (Optimistic write)** để phản hồi giao diện tức thì.
4. **Hoàn tác khi lỗi (Rollback on error)** — khôi phục lại snapshot.
5. **Vô hiệu hóa khi hoàn tất (Invalidate on settled)** — đồng bộ lại với dữ liệu chuẩn từ máy chủ.

## Vô hiệu hóa dựa trên thẻ (Tag-based invalidation) {#tag-based-invalidation}

Đối với các HTTP client không dùng React, hãy gắn một `HttpCacheManager` vào
peer và gắn thẻ cho các lời gọi thông qua phương thức fluent `.cache({ tags })`:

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

Thẻ (tag) là các chuỗi tùy ý — các mẫu phổ biến gồm:

- `user:<id>` — vô hiệu hóa các truy vấn của một người dùng
- `tenant:<id>` — vô hiệu hóa các truy vấn của một tenant
- `entity:<type>` — vô hiệu hóa một tập hợp thực thể
- `feature:<flag>` — vô hiệu hóa khi một feature flag thay đổi trạng thái

Một mục bộ nhớ đệm có thể mang nhiều thẻ; việc vô hiệu hóa bất kỳ thẻ nào
sẽ xóa mục đó và tách rời mọi lượt đọc đang chờ khớp điều kiện.
`cache.invalidate()` cũng chấp nhận khóa dạng `RegExp` hoặc chuỗi `'prefix*'` để
vô hiệu hóa theo mẫu.

`HttpCacheManager` cũng cung cấp một đối tượng `scope` được xoay vòng khi gọi `clear()` (thu hồi
các lượt điền dữ liệu đang thực thi và đặt lại phạm vi khử trùng lặp), `getShared(key, fetcher, options, onEntry?, signal?)`
để gộp các lần trượt bộ nhớ đệm (cache miss) đồng thời có chung chính sách lưu đệm và danh sách thẻ đã sắp xếp,
cùng cơ chế thu hồi theo thứ tự ghi kết hợp `maxEntries` + `maxSizeBytes` (các mục quá cỡ
sẽ bỏ qua việc lưu trữ và xóa mọi giá trị cũ hơn tại khóa đó mà không làm thu hồi các mục
không liên quan). Trong `QueryBuilder`, `.dedupe(intentId)` giới hạn phạm vi khử trùng lặp
đang thực thi theo `(transport, cacheManager.scope, service, method, intent, optimistic)`
(một lượt ghi lạc quan chỉ khử trùng lặp khi có `.dedupe(intentId)` tường minh),
`.optimistic()` và `.background()` không thể kết hợp cùng nhau, và `.invalidateOn(tags)`
vô hiệu hóa các thẻ một lần khi thành công trong phạm vi `cacheManager.scope` khởi phát.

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

Khi người dùng di chuột qua một liên kết, hãy nạp trước dữ liệu của trang đích để
trang đích hiển thị ngay lập tức. Hàm `fetcher` nhận vào một `AbortSignal`;
`prefetchQuery` sẽ tham gia vào một lượt đọc đang chờ sẵn cho cùng khóa đó ngay cả khi
hàng đợi đọc đã đầy, và ngược lại sẽ bỏ qua mà không cấp phát trạng thái bộ nhớ đệm
(đồng thời tăng `getReadStats().rejected`) khi công suất đã bão hòa.

## Thống kê bộ nhớ đệm {#cache-stats}

`HttpCacheManager` dạng fluent cung cấp các thống kê hit/miss:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Hiển thị trong devtools hoặc bảng điều khiển số liệu (metrics dashboard).

## Độ tương đồng với React Query {#react-query-parity}

API QueryCache của netron-react được thiết kế có chủ đích để tương thích ở mức
tổng quan với TanStack Query — nếu bạn đã từng dùng React Query, mô hình tư duy
sẽ được kế thừa trọn vẹn. Những điểm khác biệt gồm:

- Khóa bộ nhớ đệm là `[service, method, args]`, không phải dạng tự do.
- Được hậu thuẫn bởi netron-browser, không phải fetch thô.
- Đăng ký theo dõi thông qua các hook `useService` / `useQuery`; cấu trúc trả về tương tự.

## Thực hành tốt nhất {#best-practices}

- **`staleTime` ≥ 30 s** cho hầu hết các truy vấn đọc — tránh được các lượt
  tải lại không cần thiết.
- **`refetchOnWindowFocus: true`** cho các trang tổng quan (dashboard) và giao diện
  quản trị — giữ cho dữ liệu luôn mới sau khi quay lại tab.
- **Cập nhật lạc quan** cho các mutation cần phản hồi nhanh — nhưng
  luôn vô hiệu hóa khi hoàn tất (`settled`) để hội tụ về dữ liệu chuẩn trên máy chủ.
- **Vô hiệu hóa theo khóa rộng nhất hợp lý** sau các mutation —
  vô hiệu hóa `['users']` sau khi tạo người dùng sẽ bao phủ cả các nơi gọi `list`
  + `count` + `getUser`.
- **Sử dụng thẻ (tag) cho client không dùng React** — dễ suy luận hơn so với
  các mẫu khóa.
- **Không lưu đệm các lời gọi thay đổi dữ liệu.** `delete` / `update` không bao giờ
  được phép đọc từ bộ nhớ đệm.

## Các anti-pattern {#anti-patterns}

- **Đặt `staleTime: 0` ở mọi nơi.** Làm mất tác dụng của caching; mỗi lần mount đều gọi fetch lại.
- **`cacheTime: Infinity`.** Cache phình to không giới hạn; dù sao lần gọi đầu tiên sau khi tải lại trang cũng vẫn là cold cache.
- **Ghi cache thủ công từ nhiều component.** Hãy dùng invalidation; việc ghi thủ công dễ gây sai lệch dữ liệu.
- **Cache danh sách phân trang mà không tách key theo trang.**
  `[users, list, {page: 1}]` và `[users, list, {page: 2}]`
  phải là các key riêng biệt.
- **Invalidate sau mỗi lần gõ phím.** Hãy dùng debounce hoặc chuyển sang
  `onBlur`.

## Xem thêm {#see-also}

- [Client trên trình duyệt](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — `HttpCacheManager` / `.cache()` dạng fluent
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Đa backend](./multi-backend.md) — chia sẻ cache giữa nhiều backend
