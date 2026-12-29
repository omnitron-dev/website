---
sidebar_position: 6
id: "vi/frontend/netron/caching"
slug: "/vi/docs/frontend/netron/caching"
title: "Bộ nhớ đệm"
description: "Bộ nhớ đệm LRU, cơ chế stale-while-revalidate và vô hiệu hóa theo thẻ."
locale: "vi"
canonicalId: "frontend/netron/caching"
canonicalSha256: "513a04dacbd1db8d"
---

# Bộ nhớ đệm {#caching}

netron-browser lưu đệm các phản hồi HTTP thông qua **giao diện HTTP dạng fluent** (`HttpCacheManager`); netron-react bổ sung thêm một tầng bộ nhớ đệm truy vấn (query cache) ở phía trên với cơ chế đăng ký theo dõi (subscription) nhận biết React.

## Hai tầng bộ nhớ đệm {#two-cache-layers}

| Tầng | Khi nào nên dùng |
| ---- | ---------------- |
| **Bộ nhớ đệm fluent của netron-browser** (`HttpCacheManager`) | Vanilla JS / web worker / HTTP client không dùng React |
| **QueryCache của netron-react** | Ứng dụng React — được dùng bởi `useQuery` |

Cả hai đều chia sẻ cùng ngữ nghĩa về TTL / stale-while-revalidate / vô hiệu hóa theo thẻ (tag invalidation). Chỉ chọn một — không lưu đệm trùng lặp cả hai tầng.

> Bộ nhớ đệm fluent được kích hoạt tùy chọn theo từng lời gọi (`.cache(...)`) trên một service lấy qua `peer.queryFluentInterface(...)`. Luồng `createClient()` / `HttpClient` cơ bản **không** lưu đệm — các tùy chọn `http.caching` / `http.cacheTTL` của nó hiện không có tác dụng.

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
| `staleTime` | `0` | Dữ liệu còn mới (fresh) trong N ms; khi còn mới, không tải lại khi có subscription mới |
| `cacheTime` | `5 * 60_000` | Xóa khỏi bộ nhớ đệm sau N ms kể từ khi subscriber cuối cùng unmount |
| `refetchOnMount` | `true` | Tải lại khi một component mount và đăng ký theo dõi khóa này |
| `refetchOnWindowFocus` | `true` | Tải lại khi tab lấy lại tiêu điểm (focus) |
| `refetchOnReconnect` | `true` | Tải lại khi WS / mạng kết nối lại |
| `refetchInterval` | `false` | Tải lại định kỳ theo ms (dùng chung một bộ đếm thời gian cho mỗi `(cache, delay, queryKey)` giữa các observer; bỏ qua các nhịp đang chạy/đang xếp hàng/đang backoff và các giá trị không hợp lệ/`> 2_147_483_647` ms) |
| `refetchIntervalInBackground` | `false` | Tiếp tục thăm dò định kỳ khi tab đang bị ẩn (`document.hidden`) |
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

Các tham số (`args`) được so sánh sâu (deep-equal) — `{a:1, b:2}` và `{b:2, a:1}` khớp nhau. Các hàm tiện ích khớp khóa và gom nhóm cấp thấp (`hashQueryKey`, `matchQueryKey`, `matchQueryFilters`, `batchUpdates`, `deepEqual`, `calculateRetryDelay`, `createAbortSignal`) cũng có thể được import trực tiếp từ `@omnitron-dev/netron-react/cache`.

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

Các phương thức lọc theo phong cách TanStack nằm trên **client**; các phương thức đọc/ghi cấp thấp nằm trên **QueryCache** (`client.getQueryCache()`):

| Phương thức | Nằm trên | Tác dụng |
| ----------- | -------- | -------- |
| `getQueryCache().get(key)` | cache | Đọc dữ liệu trong bộ nhớ đệm mà không đăng ký theo dõi |
| `getQueryCache().set(key, data)` | cache | Ghi trực tiếp vào bộ nhớ đệm và thay thế các thao tác đọc đang chạy cho khóa đó |
| `getQueryCache().setError(key, error)` | cache | Ghi nhận một trạng thái lỗi tường minh trên mục truy vấn |
| `getQueryCache().getReadStats()` | cache | Tổng hợp bộ đếm tiếp nhận đọc (`active`, `queued`, `peak`, `peakQueued`, `started`, `joined`, `rejected`, `cancelled`, `retries`) — không chứa khóa, người dùng hay payload |
| `invalidateQueries(filters)` | client | Đánh dấu các truy vấn thông thường và truy vấn vô hạn (infinite query) khớp bộ lọc là cũ (stale) trong khi vẫn giữ giá trị đã lưu hiển thị; các subscriber đang hoạt động sẽ tải lại (truy vấn vô hạn làm mới các trang đang giữ theo thứ tự và commit cùng nhau) |
| `removeQueries(filters)` | client | Xóa khỏi bộ nhớ đệm |
| `cancelQueries(filters)` | client | Hủy bỏ các truy vấn đang chạy khớp với bộ lọc |
| `prefetchQuery(key, (signal) => ..., opts?)` | client | Làm ấm bộ nhớ đệm mà không cần render; tham gia vào một thao tác đọc đang chờ sẵn ngay cả khi hàng đợi đã đầy, nếu không sẽ bỏ qua mà không cấp phát trạng thái bộ nhớ đệm khi bị bão hòa |
| `resetQueryScope()` | client | Tăng phiên bản phạm vi truy vấn (`getQueryScopeRevision()`), xóa bộ nhớ đệm truy vấn + mutation và thông báo cho các provider |
| `clear()` | client | Xóa toàn bộ |

Các thao tác ghi trực tiếp (`set`) và vô hiệu hóa (invalidation) sẽ thay thế các thao tác đọc đang chạy và phát tín hiệu hủy để phản hồi đến muộn từ một yêu cầu trước đó không thể ghi đè trạng thái mới hơn. Truy vấn thông thường và truy vấn vô hạn lưu trữ các mục bộ nhớ đệm riêng biệt, trong khi các phương thức lọc trên client (`invalidateQueries`, `removeQueries`, `cancelQueries`) khớp cả hai bằng cùng một `QueryFilters`.

### Ranh giới tài khoản và quyền hạn {#account-and-permission-boundaries}

Sau khi tầng truyền tải hoàn tất mọi thao tác làm mới token, một phản hồi `401` hoặc `403` cuối cùng sẽ xóa cả các mục thông thường và mục vô hạn cho chính xác khóa truy vấn đó (bao gồm các trang và con trỏ đang giữ lại) và loại bỏ mọi bản sao đang hiển thị qua `keepPreviousData`. Sự cố gián đoạn tạm thời có thể giữ lại phản hồi thành công gần nhất để hiển thị, trong khi một khi quyền truy cập đã bị từ chối thì sự cố gián đoạn sau đó vẫn giữ kết quả trống.

Khi máy chủ đẩy một sự kiện thu hồi quyền truy cập trước lần đọc tiếp theo, hãy đánh dấu ngay khóa bị ảnh hưởng:

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` hủy các thao tác đọc đang chờ cho khóa đó để phản hồi đến muộn không thể điền lại dữ liệu vào bộ nhớ đệm, và các observer sẽ bỏ qua `initialData` cũng như `placeholderData` trong khi trạng thái từ chối đang được lưu đệm cho đến khi có một lần đọc thành công tiếp theo hoặc thao tác ghi tường minh.

Từ Omnitron 0.4.42, `NetronReactClient` tự động theo dõi `AuthenticationClient` đã cấu hình thông qua `watchAuthScope` (sử dụng `WeakRef` để client không bị giữ lại trong bộ nhớ) và đặt lại (reset) bộ nhớ đệm truy vấn và mutation bất cứ khi nào phạm vi xác thực thay đổi (ID người dùng, ID phiên, vai trò, quyền hạn, phạm vi, loại/bên phát hành/đối tượng của token, token mờ, hoặc siêu dữ liệu ngữ cảnh không rỗng). Các lần làm mới token thông thường mà vẫn giữ nguyên phạm vi đã xác thực sẽ giữ nguyên bộ nhớ đệm.

Khi ứng dụng của bạn chuyển đổi một ranh giới phân quyền bên ngoài bản thân auth token (ví dụ: workspace, tenant hoặc tổ chức đang hoạt động), hãy đặt lại phạm vi bộ nhớ đệm một cách tường minh mà không làm rớt kết nối truyền tải:

- Gọi `client.resetQueryScope()` trên một `NetronReactClient` đơn backend (`<NetronProvider>` gán key cho cây con ngữ cảnh của nó theo `getQueryScopeRevision()` để các observer mount lại sạch sẽ trong khi quyền sở hữu tầng truyền tải vẫn nằm ngoài ranh giới được gán key).
- Truyền một prop `cacheScope` dạng mờ (một phiên bản tenant/org/quyền hạn, tuyệt đối không dùng token) vào `<MultiBackendProvider cacheScope={scopeRevision}>`.
- Đưa workspace hoặc tenant đang hoạt động vào khóa truy vấn và tắt `keepPreviousData` khi vượt qua các ranh giới phân quyền.
- Sử dụng [`useSensitiveQuery`](./react.md#usesensitivequery) cho các giao diện phải thu hồi đồng bộ khi `pagehide`, ẩn tab, hoặc mất tiêu điểm cửa sổ (`blur`). Các biến thể nhạy cảm nằm trong các không gian tên bộ nhớ đệm riêng tư, tách biệt khỏi các mục `useQuery` thông thường (và bị loại trừ khỏi `dehydrate()`), hết hạn ngay lập tức khi observer cuối cùng unmount, và vẫn bị thu hồi bởi `remove(queryKey)`, `invalidate(queryKey)`, `cancelAll` công khai cũng như các phản hồi từ chối truy cập 401/403.

### Đọc dùng chung có giới hạn và hủy bỏ {#bounded-shared-reads-and-cancellation}

Mỗi `QueryCache` thực thi một `QueryScheduler` riêng cho từng bộ nhớ đệm sau bước hợp nhất khóa truy vấn (query-key coalescing) và trước khi gửi RPC. Cấu hình các giới hạn thông qua `QueryLimits` trên `NetronReactClient` (`cache: { maxConcurrent, maxQueued }`) hoặc `<MultiBackendProvider cacheOptions={{ maxConcurrent, maxQueued }}>`:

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

Các giới hạn không hợp lệ sẽ ném ra `RangeError`. Các thao tác đọc riêng biệt vượt quá hàng đợi FIFO sẽ bị từ chối với `QueryCapacityError` (`retryable === false`), trong khi các lần thử lại (retry) vẫn giữ nguyên khe tiếp nhận đó. `QueryCache` cũng theo dõi các trình đọc đang bật (enabled) tách biệt với các trình lắng nghe thụ động: khi observer đang bật cuối cùng unmount hoặc bị vô hiệu hóa, một thao tác đọc nền không được giữ lại sẽ hủy bỏ sau một microtask (bảo toàn React StrictMode và việc đăng ký lại của các component anh em). Các lần tải tường minh từ `refetch()`, `prefetchQuery()`, và `suspense: true` vẫn được giữ lại xuyên suốt quá trình unmount.

Để cập nhật một phần giá trị đã lưu đệm theo kiểu hàm, hãy đọc rồi ghi:

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### Các mẫu bộ lọc {#filter-patterns}

Các phương thức lọc của client nhận vào một đối tượng `QueryFilters` — `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`. Mặc định `queryKey` khớp theo tiền tố; thêm `exact: true` để khớp chính xác.

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

Dạng hàm `predicate` cho phép bạn vô hiệu hóa theo tuổi dữ liệu, trạng thái, hoặc bất kỳ điều kiện tùy chỉnh nào.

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

`isStale` được trả ra trong kết quả — các component có thể hiển thị một chỉ báo "đang làm mới" nhẹ nhàng trong khi stale-while-revalidate đang chạy.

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

Mẫu triển khai:
1. **Hủy bỏ (Cancel)** để tránh xung đột (race) với các lần tải đang chạy.
2. **Chụp ảnh nhanh (Snapshot)** để khôi phục (rollback).
3. **Ghi lạc quan (Optimistic write)** để phản hồi giao diện tức thì.
4. **Khôi phục khi lỗi** — khôi phục lại bản chụp nhanh.
5. **Vô hiệu hóa khi hoàn tất (settled)** — đồng bộ lại với dữ liệu chuẩn từ máy chủ.

## Vô hiệu hóa theo thẻ (Tag) {#tag-based-invalidation}

Đối với các HTTP client không dùng React, hãy gắn một `HttpCacheManager` vào peer và gắn thẻ cho các lời gọi thông qua phương thức fluent `.cache({ tags })`:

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
- `entity:<type>` — vô hiệu hóa một tập thực thể (collection)
- `feature:<flag>` — vô hiệu hóa khi một cờ tính năng (flag) thay đổi trạng thái

Một mục bộ nhớ đệm đơn lẻ có thể mang nhiều thẻ; việc vô hiệu hóa bất kỳ thẻ nào trong số đó sẽ xóa mục đó và tách mọi thao tác đọc đang chờ khớp với nó. `cache.invalidate()` cũng chấp nhận một `RegExp` cho khóa hoặc chuỗi `'prefix*'` để vô hiệu hóa theo mẫu.

`HttpCacheManager` cũng cung cấp một đối tượng `scope` được xoay vòng khi gọi `clear()` (thu hồi các lượt điền dữ liệu đang chạy và đặt lại phạm vi khử trùng lặp), `getShared(key, fetcher, options, onEntry?, signal?)` để hợp nhất các lượt miss đồng thời có cùng chính sách bộ nhớ đệm và danh sách thẻ đã sắp xếp, cùng cơ chế loại bỏ theo thứ tự ghi kết hợp `maxEntries` + `maxSizeBytes` (các mục quá cỡ bỏ qua việc lưu trữ và xóa mọi giá trị cũ hơn ở khóa đó mà không loại bỏ các mục không liên quan). Trong `QueryBuilder`, `.dedupe(intentId)` giới hạn phạm vi khử trùng lặp đang chạy theo `(transport, cacheManager.scope, service, method, intent, optimistic)` (một thao tác ghi lạc quan chỉ khử trùng lặp khi có `.dedupe(intentId)` tường minh), `.optimistic()` và `.background()` không thể kết hợp với nhau, và `.invalidateOn(tags)` vô hiệu hóa các thẻ một lần khi thành công trong phạm vi `cacheManager.scope` ban đầu.

## Tải trước dữ liệu (Prefetching) {#prefetching}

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

Khi người dùng di chuột qua một liên kết, hãy tải trước dữ liệu của trang đích để trang đó hiển thị tức thì. Hàm `fetcher` nhận vào một `AbortSignal`; `prefetchQuery` tham gia vào một thao tác đọc đang chờ sẵn cho cùng khóa ngay cả khi hàng đợi đọc đã đầy, và trong trường hợp khác sẽ bỏ qua mà không cấp phát trạng thái bộ nhớ đệm (đồng thời tăng `getReadStats().rejected`) khi công suất đã bão hòa.

## Thống kê bộ nhớ đệm {#cache-stats}

`HttpCacheManager` dạng fluent cung cấp các số liệu thống kê hit/miss:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Hiển thị trong devtools hoặc bảng điều khiển số liệu (metrics dashboard).

## Mức độ tương đồng với React Query {#react-query-parity}

API `QueryCache` của netron-react được thiết kế có chủ đích để tương thích với TanStack Query ở mức độ cao — nếu bạn đã từng dùng React Query, mô hình tư duy hoàn toàn tương tự. Các điểm khác biệt:

- Khóa bộ nhớ đệm là `[service, method, args]` chứ không phải dạng tự do.
- Được hỗ trợ bên dưới bởi netron-browser, không phải `fetch` thô.
- Đăng ký theo dõi qua các hook `useService` / `useQuery`; cùng cấu trúc trả về.

## Các thực hành tốt nhất {#best-practices}

- **`staleTime` ≥ 30 s** cho hầu hết các truy vấn đọc — tiết kiệm các lần tải lại không cần thiết.
- **`refetchOnWindowFocus: true`** cho các bảng điều khiển (dashboard) và giao diện quản trị — giữ dữ liệu mới sau khi người dùng quay lại tab.
- **Cập nhật lạc quan** cho các mutation cần phản hồi nhanh — nhưng luôn vô hiệu hóa khi hoàn tất (settled) để hội tụ về dữ liệu chuẩn từ máy chủ.
- **Vô hiệu hóa theo khóa rộng nhất hợp lý** sau khi mutation — vô hiệu hóa `['users']` sau khi tạo người dùng sẽ bao phủ được cả các bên gọi `list` + `count` + `getUser`.
- **Dùng thẻ (tag) cho các client không dùng React** — dễ suy luận và quản lý hơn so với các mẫu khóa.
- **Không lưu đệm các lời gọi thay đổi dữ liệu.** `delete` / `update` không bao giờ nên đọc từ bộ nhớ đệm.

## Các phản mẫu cần tránh (Anti-patterns) {#anti-patterns}

- **`staleTime: 0` ở mọi nơi.** Làm mất tác dụng của bộ nhớ đệm; mỗi lần mount đều tải lại.
- **`cacheTime: Infinity`.** Bộ nhớ đệm tăng trưởng không giới hạn; dù sao lần gọi đầu tiên sau khi tải lại trang vẫn là cold cache.
- **Ghi bộ nhớ đệm thủ công từ nhiều component.** Hãy dùng cơ chế vô hiệu hóa; việc ghi thủ công dễ gây lệch dữ liệu.
- **Lưu đệm danh sách phân trang mà không có khóa nhận biết trang.** `[users, list, {page: 1}]` và `[users, list, {page: 2}]` phải là các khóa riêng biệt.
- **Vô hiệu hóa sau mỗi lần nhấn phím.** Hãy dùng debounce hoặc chuyển sang sự kiện `onBlur`.

## Xem thêm {#see-also}

- [Trình khách trình duyệt](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — `HttpCacheManager` / `.cache()` dạng fluent
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Đa backend](./multi-backend.md) — bộ nhớ đệm dùng chung giữa các backend
