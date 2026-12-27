---
sidebar_position: 6
id: "vi/frontend/netron/caching"
slug: "/vi/docs/frontend/netron/caching"
title: "Bộ nhớ đệm (Caching)"
description: "Bộ nhớ đệm LRU, stale-while-revalidate và vô hiệu hóa theo thẻ (tag invalidation)."
locale: "vi"
canonicalId: "frontend/netron/caching"
canonicalSha256: "d8b21813dec01133"
---

# Bộ nhớ đệm (Caching) {#caching}

netron-browser lưu đệm các phản hồi HTTP thông qua **fluent HTTP interface** (`HttpCacheManager`); netron-react bổ sung thêm một lớp bộ nhớ đệm truy vấn (query cache) ở phía trên với cơ chế đăng ký nhận cập nhật nhận biết được React.

## Hai lớp bộ nhớ đệm {#two-cache-layers}

| Lớp | Khi nào sử dụng |
| --- | --------------- |
| **netron-browser fluent cache** (`HttpCacheManager`) | Vanilla JS / web workers / các HTTP client không dùng React |
| **netron-react QueryCache** | Ứng dụng React — được sử dụng bởi `useQuery` |

Cả hai lớp đều dùng chung ngữ nghĩa về TTL / stale-while-revalidate / vô hiệu hóa theo thẻ (tag invalidation). Chỉ nên chọn một lớp — đừng lưu đệm hai lần (double-cache).

> Fluent cache là tùy chọn kích hoạt theo từng lời gọi (`.cache(...)`) trên một service lấy qua `peer.queryFluentInterface(...)`. Luồng `createClient()` / `HttpClient` cơ bản **không** thực hiện lưu đệm — các tùy chọn `http.caching` / `http.cacheTTL` của nó hiện chưa có tác dụng.

## netron-react QueryCache {#netron-react-querycache}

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
| `staleTime` | `0` | Dữ liệu được coi là mới (fresh) trong N ms; khi còn mới, không tải lại (refetch) khi đăng ký theo dõi |
| `cacheTime` | `5 * 60_000` | Xóa khỏi bộ nhớ đệm sau N ms kể từ khi subscriber cuối cùng hủy gắn kết (unmount) |
| `refetchOnMount` | `true` | Tải lại khi một component được gắn kết (mount) và đăng ký theo dõi khóa này |
| `refetchOnWindowFocus` | `false` | Tải lại khi tab lấy lại tiêu điểm (focus) |
| `refetchOnReconnect` | `true` | Tải lại khi kết nối WS / mạng được khôi phục |
| `refetchInterval` | `false` | Chu kỳ tải lại định kỳ tính bằng ms |
| `enabled` | `true` | Bỏ qua truy vấn khi giá trị là `false` |
| `placeholderData` | — | Giá trị ban đầu trước lần tải đầu tiên |
| `select` | — | Biến đổi `data` cho từng lượt đăng ký |

### Khóa bộ nhớ đệm (Cache key) {#cache-key}

Được tạo từ `[service, method, args]`:

```typescript
// All these are the same cache key:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_42']);

// These are different keys:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_43']);
```

Các tham số `args` được so sánh bằng đẳng thức sâu (deep-equal) — `{a:1, b:2}` và `{b:2, a:1}` khớp với nhau.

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

Các phương thức lọc theo kiểu TanStack nằm trên **client**; các phương thức đọc/ghi cấp thấp nằm trên **QueryCache** (`client.getQueryCache()`):

| Phương thức | Nằm trên | Tác dụng |
| ----------- | -------- | -------- |
| `getQueryCache().get(key)` | cache | Đọc dữ liệu đã lưu đệm mà không đăng ký theo dõi |
| `getQueryCache().set(key, data)` | cache | Ghi trực tiếp vào bộ nhớ đệm và thay thế các lượt đọc đang thực thi (in-flight) cho khóa đó |
| `getQueryCache().setError(key, error)` | cache | Ghi nhận một trạng thái lỗi rõ ràng trên mục truy vấn |
| `invalidateQueries(filters)` | client | Đánh dấu các truy vấn thông thường và truy vấn vô hạn (infinite query) khớp bộ lọc là cũ (stale) trong khi vẫn giữ giá trị đã lưu đệm hiển thị; các subscriber đang hoạt động sẽ tải lại (truy vấn vô hạn làm mới các trang đang giữ theo đúng thứ tự và xác nhận cùng nhau) |
| `removeQueries(filters)` | client | Xóa khỏi bộ nhớ đệm |
| `cancelQueries(filters)` | client | Hủy bỏ các truy vấn đang thực thi khớp bộ lọc |
| `prefetchQuery(key, fetcher)` | client | Làm nóng (warm) bộ nhớ đệm mà không cần render |
| `clear()` | client | Xóa toàn bộ |

Các thao tác ghi trực tiếp (`set`) và vô hiệu hóa sẽ thay thế những lượt đọc đang thực thi và phát tín hiệu hủy để phản hồi đến muộn từ yêu cầu trước đó không thể ghi đè lên trạng thái mới hơn. Truy vấn thông thường và truy vấn vô hạn lưu các mục bộ nhớ đệm tách biệt, trong khi các phương thức lọc trên client (`invalidateQueries`, `removeQueries`, `cancelQueries`) đều khớp với cả hai bằng cùng một `QueryFilters`.

### Ranh giới tài khoản và quyền hạn {#account-and-permission-boundaries}

Sau khi lớp truyền tải hoàn tất mọi thao tác làm mới token, mã trạng thái cuối cùng `401` hoặc `403` sẽ xóa cả mục thông thường lẫn mục vô hạn cho đúng khóa truy vấn đó (bao gồm các trang đang giữ và con trỏ) đồng thời loại bỏ mọi bản sao đang hiển thị qua `keepPreviousData`. Một sự cố gián đoạn tạm thời có thể vẫn giữ phản hồi thành công gần nhất hiển thị, trong khi một khi quyền truy cập đã bị từ chối thì sự cố gián đoạn sau đó sẽ giữ kết quả ở trạng thái trống.

Khi máy chủ đẩy sự kiện thu hồi quyền truy cập trước lần đọc tiếp theo, hãy đánh dấu khóa bị ảnh hưởng ngay lập tức:

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` sẽ hủy các lượt đọc đang chờ cho khóa đó để phản hồi đến muộn không thể điền lại dữ liệu vào bộ nhớ đệm, và các observer sẽ bỏ qua `initialData` và `placeholderData` trong suốt thời gian trạng thái từ chối được lưu đệm cho đến khi có một lượt đọc thành công tiếp theo hoặc thao tác ghi tường minh.

Việc thay đổi thông tin xác thực trên một lớp truyền tải hiện có vẫn không tự động phân vùng `QueryCache`. Để ngăn dữ liệu đọc đã lưu đệm của một tài khoản hoặc vai trò này xuất hiện sau khi chuyển người dùng hoặc thu hồi quyền truy cập:

- Đưa phạm vi tài khoản hoặc quyền hạn đang hoạt động vào khóa truy vấn khi các chế độ xem đã lưu đệm có thể tồn tại qua lần thay đổi danh tính.
- Tắt `keepPreviousData` khi vượt qua ranh giới workspace hoặc phân quyền.
- Gọi `client.clear()`, khởi tạo một `NetronReactClient` mới, hoặc gắn kết lại (remount) `NetronProvider` / `MultiBackendProvider` với một React `key` mới khi đăng xuất hoặc chuyển tài khoản.

Để vá (patch) một giá trị đã lưu đệm theo kiểu hàm, hãy thực hiện đọc-rồi-ghi:

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### Mẫu bộ lọc {#filter-patterns}

Các phương thức lọc của client nhận một đối tượng `QueryFilters` — `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`. Mặc định `queryKey` khớp theo tiền tố (prefix match); thêm `exact: true` để khớp chính xác hoàn toàn.

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

Dạng hàm `predicate` cho phép bạn vô hiệu hóa theo độ tuổi dữ liệu, trạng thái hoặc bất kỳ điều kiện tùy chỉnh nào.

## Stale-while-revalidate {#stale-while-revalidate}

```tsx
users.getUser.useQuery([userId], {
  staleTime: 30_000,
  cacheTime: 5 * 60_000,
});
```

Luồng xử lý khi component được gắn kết (mount):

```mermaid
flowchart LR
  Mount[Component mounts]
  Mount --> Check{In cache?}
  Check -- no --> Fetch[fetch + return]
  Check -- fresh --> Return[return cached]
  Check -- stale --> Revalidate[return stale + fetch in background]
  Revalidate --> UpdateCache[on success: cache update + re-render]
```

`isStale` được cung cấp trong kết quả — các component có thể hiển thị một chỉ báo "đang làm mới" nhẹ nhàng trong khi cơ chế stale-while-revalidate chạy ngầm.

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

Quy trình chuẩn:
1. **Hủy (Cancel)** để tránh xung đột (race condition) với các lượt tải đang thực thi.
2. **Chụp ảnh trạng thái (Snapshot)** để khôi phục (rollback) khi cần.
3. **Ghi lạc quan (Optimistic write)** để phản hồi giao diện tức thì.
4. **Khôi phục khi lỗi (Rollback on error)** — phục hồi lại bản snapshot.
5. **Vô hiệu hóa khi hoàn tất (Invalidate on settled)** — đồng bộ lại với dữ liệu chuẩn từ máy chủ.

## Vô hiệu hóa theo thẻ (Tag-based invalidation) {#tag-based-invalidation}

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
- `entity:<type>` — vô hiệu hóa một tập hợp thực thể (collection)
- `feature:<flag>` — vô hiệu hóa khi một cờ tính năng (flag) đổi trạng thái

Một mục trong bộ nhớ đệm có thể mang nhiều thẻ; chỉ cần vô hiệu hóa bất kỳ thẻ nào trong số đó là mục sẽ bị xóa. `cache.invalidate()` cũng chấp nhận một khóa dạng `RegExp` hoặc chuỗi `'prefix*'` để vô hiệu hóa theo mẫu.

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
          () => projects.getProject.call(id),
        );
      }}
    >
      {name}
    </Link>
  );
}
```

Khi người dùng di chuột qua một liên kết, hãy tải trước dữ liệu của trang đích để giao diện hiển thị tức thì.

## Thống kê bộ nhớ đệm {#cache-stats}

`HttpCacheManager` cung cấp các số liệu thống kê trúng/trượt (hit/miss):

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Hiển thị các số liệu này trong devtools hoặc bảng điều khiển giám sát (metrics dashboard).

## Tương đồng với React Query {#react-query-parity}

API QueryCache của netron-react được thiết kế có chủ đích để tương thích với TanStack Query ở mức cao — nếu bạn đã từng dùng React Query, mô hình tư duy sẽ hoàn toàn giữ nguyên. Các điểm khác biệt gồm:

- Khóa bộ nhớ đệm là `[service, method, args]` chứ không phải dạng tự do.
- Được hậu thuẫn bởi netron-browser, không phải `fetch` thuần.
- Đăng ký theo dõi thông qua các hook `useService` / `useQuery`; cấu trúc trả về tương tự nhau.

## Thực hành tốt nhất {#best-practices}

- **`staleTime` ≥ 30 giây** cho hầu hết các truy vấn đọc — tiết kiệm các lượt tải lại không cần thiết.
- **`refetchOnWindowFocus: true`** cho các bảng điều khiển (dashboard) và giao diện quản trị — giữ dữ liệu luôn mới sau khi quay lại tab.
- **Cập nhật lạc quan (Optimistic updates)** cho các mutation cần phản hồi nhanh — nhưng luôn vô hiệu hóa khi hoàn tất (on settled) để hội tụ về đúng trạng thái trên máy chủ.
- **Vô hiệu hóa theo khóa rộng nhất hợp lý** sau các mutation — vô hiệu hóa `['users']` sau khi tạo người dùng sẽ bao phủ cả các nơi gọi `list` + `count` + `getUser`.
- **Dùng thẻ (tag) cho các client không dùng React** — dễ suy luận và quản lý hơn so với các mẫu khóa.
- **Không lưu đệm các lời gọi ghi/thay đổi dữ liệu.** `delete` / `update` không bao giờ được đọc từ bộ nhớ đệm.

## Các mẫu cần tránh (Anti-patterns) {#anti-patterns}

- **Đặt `staleTime: 0` ở mọi nơi.** Làm mất tác dụng của bộ nhớ đệm; mỗi lần mount đều tải lại.
- **Đặt `cacheTime: Infinity`.** Bộ nhớ đệm phình to không giới hạn; trong khi lần gọi đầu tiên sau khi tải lại trang vẫn là trạng thái lạnh (cold).
- **Ghi thủ công vào bộ nhớ đệm từ nhiều component.** Hãy dùng cơ chế vô hiệu hóa; ghi thủ công rất dễ gây lệch dữ liệu.
- **Lưu đệm danh sách phân trang mà không có khóa theo trang.** `[users, list, {page: 1}]` và `[users, list, {page: 2}]` phải là các khóa tách biệt.
- **Vô hiệu hóa sau mỗi lần nhấn phím.** Hãy debounce hoặc chuyển sang `onBlur`.

## Xem thêm {#see-also}

- [Trình khách trình duyệt (Browser client)](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — `HttpCacheManager` / `.cache()` theo giao diện fluent
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Đa backend (Multi-backend)](./multi-backend.md) — bộ nhớ đệm dùng chung giữa nhiều backend
