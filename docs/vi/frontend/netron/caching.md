---
sidebar_position: 6
id: "vi/frontend/netron/caching"
slug: "/vi/docs/frontend/netron/caching"
title: "Bộ nhớ đệm (Caching)"
description: "Bộ nhớ đệm LRU, stale-while-revalidate và vô hiệu hóa theo thẻ."
locale: "vi"
canonicalId: "frontend/netron/caching"
canonicalSha256: "301ea4e9f384857b"
---

# Bộ nhớ đệm {#caching}

netron-browser lưu đệm phản hồi HTTP thông qua **giao diện HTTP dạng fluent**
(`HttpCacheManager`); netron-react bổ sung thêm một tầng query cache ở phía trên
với khả năng đăng ký (subscription) nhận biết React.

## Hai tầng bộ nhớ đệm {#two-cache-layers}

| Tầng | Khi nào nên dùng |
| ----- | ----------- |
| **Bộ nhớ đệm fluent của netron-browser** (`HttpCacheManager`) | Vanilla JS / web worker / HTTP client không dùng React |
| **QueryCache của netron-react** | Ứng dụng React — được dùng bởi `useQuery` |

Cả hai đều chia sẻ cùng ngữ nghĩa về TTL / stale-while-revalidate / vô hiệu hóa theo thẻ.
Hãy chọn một — đừng lưu đệm hai lần.

> Bộ nhớ đệm fluent là tùy chọn theo từng lời gọi (`.cache(...)`) trên một
> service lấy qua `peer.queryFluentInterface(...)`. Luồng
> `createClient()` / `HttpClient` cơ bản **không** lưu đệm —
> các tùy chọn `http.caching` / `http.cacheTTL` của nó hiện
> không có tác dụng.

## QueryCache của netron-react {#netron-react-querycache}

Được dùng tự động bởi mọi `useQuery` / `useService(...).x.useQuery`:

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
| `staleTime` | `0` | Dữ liệu còn mới trong N ms; khi còn mới, không tải lại khi đăng ký |
| `cacheTime` | `5 * 60_000` | Xóa khỏi bộ nhớ đệm sau N ms kể từ khi subscriber cuối cùng unmount |
| `refetchOnMount` | `true` | Tải lại khi component mount và đăng ký khóa này |
| `refetchOnWindowFocus` | `true` | Tải lại khi tab lấy lại tiêu điểm (focus) |
| `refetchOnReconnect` | `true` | Tải lại khi WS / mạng kết nối lại |
| `refetchInterval` | `false` | Tải lại định kỳ theo ms (bỏ qua các khóa đang chạy và các giá trị không hợp lệ / `> 2_147_483_647` ms) |
| `refetchIntervalInBackground` | `false` | Tiếp tục thăm dò theo chu kỳ trong khi tab đang bị ẩn (`document.hidden`) |
| `enabled` | `true` | Bỏ qua truy vấn khi có giá trị `false` |
| `placeholderData` | — | Giá trị ban đầu trước lần tải đầu tiên |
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

Các tham số `args` được so sánh bằng đẳng thức sâu — `{a:1, b:2}` và `{b:2, a:1}`
khớp với nhau. Các hàm hỗ trợ khớp khóa và gom nhóm cấp thấp (`hashQueryKey`,
`matchQueryKey`, `matchQueryFilters`, `batchUpdates`, `deepEqual`,
`calculateRetryDelay`, `createAbortSignal`) cũng có thể được import trực tiếp từ
`@omnitron-dev/netron-react/cache`.

### Truy cập bộ nhớ đệm theo lập trình {#programmatic-cache-access}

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

Các phương thức lọc theo phong cách TanStack nằm trên **client**; các phương thức
đọc/ghi cấp thấp nằm trên **QueryCache** (`client.getQueryCache()`):

| Phương thức | Nằm trên | Tác dụng |
| ------ | -------- | ------ |
| `getQueryCache().get(key)` | cache | Đọc dữ liệu đã lưu đệm mà không đăng ký |
| `getQueryCache().set(key, data)` | cache | Ghi trực tiếp vào bộ nhớ đệm và thay thế các lượt đọc đang chạy cho khóa đó |
| `getQueryCache().setError(key, error)` | cache | Ghi nhận trạng thái lỗi rõ ràng trên mục truy vấn |
| `getQueryCache().getReadStats()` | cache | Tổng hợp các bộ đếm tiếp nhận đọc (`active`, `queued`, `peak`, `peakQueued`, `started`, `joined`, `rejected`, `cancelled`, `retries`) — không chứa khóa, người dùng hay payload |
| `invalidateQueries(filters)` | client | Đánh dấu các truy vấn thông thường và vô hạn (infinite query) khớp bộ lọc là đã cũ trong khi vẫn giữ nguyên giá trị đã lưu đệm hiển thị; các subscriber đang hoạt động sẽ tải lại (infinite query làm mới các trang đang giữ theo thứ tự và commit cùng lúc) |
| `removeQueries(filters)` | client | Xóa khỏi bộ nhớ đệm |
| `cancelQueries(filters)` | client | Hủy bỏ các truy vấn đang chạy khớp bộ lọc |
| `prefetchQuery(key, (signal) => ..., opts?)` | client | Làm ấm bộ nhớ đệm mà không cần render; tham gia vào một lượt đọc đang chờ sẵn ngay cả khi hàng đợi đầy, ngược lại sẽ bỏ qua mà không cấp phát trạng thái bộ nhớ đệm khi đã bão hòa |
| `resetQueryScope()` | client | Tăng phiên bản phạm vi truy vấn (`getQueryScopeRevision()`), xóa bộ nhớ đệm truy vấn + mutation và thông báo cho các provider |
| `clear()` | client | Xóa toàn bộ |

Các thao tác ghi trực tiếp (`set`) và vô hiệu hóa sẽ thay thế các lượt đọc đang chạy và phát tín hiệu
hủy để phản hồi đến muộn từ yêu cầu trước đó không thể ghi đè trạng thái
mới hơn. Các truy vấn thông thường và infinite query lưu trữ các mục bộ nhớ đệm riêng biệt, trong khi
các phương thức lọc trên client (`invalidateQueries`, `removeQueries`, `cancelQueries`)
khớp cả hai theo cùng một `QueryFilters`.

### Ranh giới tài khoản và quyền hạn {#account-and-permission-boundaries}

Sau khi tầng truyền tải hoàn tất mọi thao tác làm mới token, mã trạng thái cuối cùng `401` hoặc `403` sẽ xóa
cả mục thông thường và mục vô hạn cho chính xác khóa truy vấn đó (bao gồm các trang và con trỏ
đang giữ lại) đồng thời loại bỏ mọi bản sao đang hiển thị qua `keepPreviousData`. Sự cố gián đoạn
tạm thời có thể giữ lại phản hồi thành công gần nhất hiển thị, trong khi một khi quyền truy cập
bị từ chối thì sự cố gián đoạn sau đó vẫn giữ kết quả ở trạng thái rỗng.

Khi máy chủ đẩy sự kiện thu hồi quyền truy cập trước lượt đọc tiếp theo, hãy đánh dấu
khóa bị ảnh hưởng ngay lập tức:

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` hủy các lượt đọc đang chờ cho khóa đó để phản hồi đến muộn không thể
điền lại dữ liệu, và các observer bỏ qua `initialData` cùng `placeholderData` trong khi
trạng thái từ chối còn được lưu đệm cho đến khi có lượt đọc thành công tiếp theo hoặc thao tác ghi tường minh.

Từ Omnitron 0.4.42, `NetronReactClient` tự động theo dõi `AuthenticationClient` được cấu hình của nó
thông qua `watchAuthScope` (sử dụng `WeakRef` để client không bị giữ lại trong bộ nhớ)
và đặt lại bộ nhớ đệm truy vấn cùng mutation bất cứ khi nào
phạm vi đã xác thực thay đổi (ID người dùng, ID phiên, vai trò, quyền hạn, phạm vi,
loại/issuer/audience của token, token ẩn danh, hoặc siêu dữ liệu ngữ cảnh khác rỗng).
Các lần làm mới token thông thường giữ nguyên cùng một phạm vi đã xác minh sẽ bảo toàn
bộ nhớ đệm.

Khi ứng dụng của bạn chuyển đổi ranh giới phân quyền bên ngoài chính auth token
(ví dụ một workspace, tenant hoặc tổ chức đang hoạt động), hãy đặt lại
phạm vi bộ nhớ đệm một cách tường minh mà không ngắt các kết nối truyền tải:

- Gọi `client.resetQueryScope()` trên một `NetronReactClient` đơn backend
  (`<NetronProvider>` gắn key cho cây con ngữ cảnh của nó theo `getQueryScopeRevision()` để
  các observer remount sạch sẽ trong khi quyền sở hữu tầng truyền tải vẫn nằm ngoài ranh giới
  được gắn key).
- Truyền một prop `cacheScope` không trong suốt (một phiên bản tenant/tổ chức/quyền hạn, tuyệt đối không phải
  token) vào `<MultiBackendProvider cacheScope={scopeRevision}>`.
- Đưa workspace hoặc tenant đang hoạt động vào khóa truy vấn và tắt
  `keepPreviousData` khi đi qua các ranh giới phân quyền.

### Lượt đọc dùng chung có giới hạn và hủy bỏ {#bounded-shared-reads-and-cancellation}

Mỗi `QueryCache` thực thi một `QueryScheduler` riêng cho từng cache sau khi gộp khóa truy vấn
và trước khi gửi RPC. Cấu hình các giới hạn thông qua `QueryLimits` trên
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

Các giới hạn không hợp lệ sẽ ném `RangeError`. Các lượt đọc riêng biệt vượt quá hàng đợi FIFO sẽ bị từ chối
với `QueryCapacityError` (`retryable === false`), trong khi các lần thử lại vẫn giữ nguyên
slot tiếp nhận đó. `QueryCache` cũng theo dõi riêng biệt các trình đọc đang bật hoạt động với
các listener thụ động: khi observer đang bật cuối cùng unmount hoặc bị vô hiệu hóa, một
lượt đọc nền không được giữ lại sẽ hủy sau một microtask (bảo toàn hành vi của React
StrictMode và việc đăng ký lại từ component anh em). Các lượt tải tường minh qua `refetch()`,
`prefetchQuery()`, và `suspense: true` vẫn được giữ lại xuyên suốt quá trình unmount.

Để vá một giá trị đã lưu đệm theo hàm, hãy đọc rồi ghi:

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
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

Dạng hàm `predicate` cho phép bạn vô hiệu hóa theo độ tuổi,
trạng thái hoặc bất kỳ điều kiện tùy chỉnh nào.

## Stale-while-revalidate {#stale-while-revalidate}

```tsx
users.getUser.useQuery([userId], {
  staleTime: 30_000,
  cacheTime: 5 * 60_000,
});
```

Luồng thực thi khi component mount:

```mermaid
flowchart LR
  Mount[Component mounts]
  Mount --> Check{In cache?}
  Check -- no --> Fetch[fetch + return]
  Check -- fresh --> Return[return cached]
  Check -- stale --> Revalidate[return stale + fetch in background]
  Revalidate --> UpdateCache[on success: cache update + re-render]
```

`isStale` được trả về trong kết quả — các component có thể hiển thị
một chỉ báo "đang làm mới" nhẹ nhàng trong khi stale-while-revalidate
chạy nền.

## Cập nhật lạc quan {#optimistic-updates}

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

Quy trình chuẩn:
1. **Hủy (Cancel)** để tránh xung đột với các lượt tải đang chạy.
2. **Chụp ảnh nhanh (Snapshot)** để hoàn tác khi cần.
3. **Ghi lạc quan (Optimistic write)** để phản hồi giao diện tức thì.
4. **Hoàn tác khi lỗi** — khôi phục bản snapshot.
5. **Vô hiệu hóa khi hoàn tất** — đồng bộ lại với dữ liệu chuẩn từ máy chủ.

## Vô hiệu hóa theo thẻ {#tag-based-invalidation}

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

Thẻ là các chuỗi tùy ý — các mẫu phổ biến gồm:

- `user:<id>` — vô hiệu hóa các truy vấn của một người dùng
- `tenant:<id>` — vô hiệu hóa các truy vấn của một tenant
- `entity:<type>` — vô hiệu hóa một tập hợp (collection)
- `feature:<flag>` — vô hiệu hóa khi một cờ tính năng (flag) thay đổi trạng thái

Một mục bộ nhớ đệm có thể mang nhiều thẻ; vô hiệu hóa bất kỳ thẻ nào
trong số đó sẽ xóa mục khỏi bộ nhớ đệm. `cache.invalidate()` cũng chấp nhận một khóa
`RegExp` hoặc chuỗi `'prefix*'` để vô hiệu hóa theo mẫu.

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
trang đó render ngay lập tức. Hàm `fetcher` nhận vào một `AbortSignal`;
`prefetchQuery` tham gia vào một lượt đọc đang chờ sẵn cho cùng khóa ngay cả khi hàng đợi đọc
đã đầy, và ngược lại sẽ bỏ qua mà không cấp phát trạng thái bộ nhớ đệm (tăng
`getReadStats().rejected`) khi công suất đã bão hòa.

## Thống kê bộ nhớ đệm {#cache-stats}

`HttpCacheManager` dạng fluent cung cấp các số liệu thống kê hit/miss:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Hiển thị trên devtools hoặc bảng điều khiển số liệu.

## Tương đương với React Query {#react-query-parity}

API QueryCache của netron-react được thiết kế có chủ đích để tương thích với TanStack
Query ở mức cao — nếu bạn đã từng dùng React
Query, mô hình tư duy hoàn toàn tương đồng. Các điểm khác biệt:

- Khóa bộ nhớ đệm là `[service, method, args]` chứ không phải dạng tự do.
- Được hỗ trợ bên dưới bởi netron-browser, không phải fetch thô.
- Đăng ký thông qua các hook `useService` / `useQuery`; cấu trúc trả về tương tự.

## Thực hành tốt nhất {#best-practices}

- **`staleTime` ≥ 30 s** cho hầu hết các truy vấn đọc — tránh các lượt
  tải lại không cần thiết.
- **`refetchOnWindowFocus: true`** cho bảng điều khiển và giao diện
  quản trị — giữ dữ liệu luôn mới sau khi quay lại tab.
- **Cập nhật lạc quan** cho các mutation cần phản hồi nhanh — nhưng
  luôn vô hiệu hóa khi hoàn tất để hội tụ về dữ liệu chuẩn trên máy chủ.
- **Vô hiệu hóa theo khóa rộng nhất hợp lý** sau các mutation —
  vô hiệu hóa `['users']` sau khi tạo người dùng mới sẽ bao phủ cả các nơi gọi `list`
  + `count` + `getUser`.
- **Dùng thẻ (tag) cho client không dùng React** — dễ suy luận hơn
  so với các mẫu khóa.
- **Không lưu đệm các lời gọi thay đổi dữ liệu.** `delete` / `update` không bao giờ
  nên đọc từ bộ nhớ đệm.

## Các phản mẫu (Anti-patterns) {#anti-patterns}

- **`staleTime: 0` ở khắp mọi nơi.** Phá bỏ tác dụng của bộ nhớ đệm; mỗi lần mount
  đều tải lại.
- **`cacheTime: Infinity`.** Bộ nhớ đệm phình to không giới hạn; dù sao lần gọi đầu tiên
  sau khi tải lại trang vẫn là trạng thái lạnh.
- **Ghi bộ nhớ đệm thủ công từ nhiều component.** Hãy dùng
  vô hiệu hóa; các thao tác ghi thủ công dễ gây lệch dữ liệu.
- **Lưu đệm danh sách phân trang mà không có khóa theo trang.**
  `[users, list, {page: 1}]` và `[users, list, {page: 2}]`
  phải là các khóa tách biệt.
- **Vô hiệu hóa sau mỗi lần gõ phím.** Hãy debounce hoặc chuyển sang
  `onBlur`.

## Xem thêm {#see-also}

- [Trình khách trình duyệt (Browser client)](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — `HttpCacheManager` / `.cache()` dạng fluent
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Đa backend](./multi-backend.md) — bộ nhớ đệm dùng chung giữa các backend
