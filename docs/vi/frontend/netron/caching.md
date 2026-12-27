---
sidebar_position: 6
id: "vi/frontend/netron/caching"
slug: "/vi/docs/frontend/netron/caching"
title: "Bộ nhớ đệm"
description: "Bộ nhớ đệm LRU, cơ chế stale-while-revalidate và vô hiệu hóa theo tag."
locale: "vi"
canonicalId: "frontend/netron/caching"
canonicalSha256: "e41e5fa6d7a7bd78"
---

# Bộ nhớ đệm {#caching}

netron-browser lưu cache các phản hồi HTTP thông qua **giao diện HTTP fluent** (`HttpCacheManager`); netron-react bổ sung thêm một tầng query cache ở phía trên với các subscription nhận biết React.

## Hai tầng cache {#two-cache-layers}

| Tầng | Khi nào sử dụng |
| ----- | ----------- |
| **Fluent cache của netron-browser** (`HttpCacheManager`) | Vanilla JS / web worker / các HTTP client không dùng React |
| **QueryCache của netron-react** | Ứng dụng React — được sử dụng bởi `useQuery` |

Cả hai đều dùng chung ngữ nghĩa về TTL / stale-while-revalidate / vô hiệu hóa theo tag. Chỉ chọn một tầng — không cache hai lần.

> Fluent cache là tùy chọn bật theo từng lời gọi (`.cache(...)`) trên một
> service lấy qua `peer.queryFluentInterface(...)`. Luồng cơ bản
> `createClient()` / `HttpClient` **không** lưu cache —
> các tùy chọn `http.caching` / `http.cacheTTL` của nó hiện tại
> không có tác dụng.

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
| `staleTime` | `0` | Dữ liệu được coi là mới (fresh) trong N ms; khi còn mới, sẽ không refetch lúc subscribe |
| `cacheTime` | `5 * 60_000` | Xóa khỏi cache sau N ms kể từ khi subscriber cuối cùng unmount |
| `refetchOnMount` | `true` | Refetch khi một component mount và subscribe vào key này |
| `refetchOnWindowFocus` | `false` | Refetch khi tab lấy lại focus |
| `refetchOnReconnect` | `true` | Refetch khi WS / mạng kết nối lại |
| `refetchInterval` | `false` | Refetch định kỳ theo đơn vị ms |
| `enabled` | `true` | Bỏ qua query khi giá trị là `false` |
| `placeholderData` | — | Giá trị khởi tạo trước lần fetch đầu tiên |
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

Các tham số args được so sánh bằng deep-equal — `{a:1, b:2}` và `{b:2, a:1}`
khớp nhau.

### Truy cập cache bằng code {#programmatic-cache-access}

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

Các phương thức lọc theo phong cách TanStack nằm trên **client**; các
phương thức đọc/ghi cấp thấp nằm trên **QueryCache**
(`client.getQueryCache()`):

| Phương thức | Nằm trên | Tác dụng |
| ------ | -------- | ------ |
| `getQueryCache().get(key)` | cache | Đọc dữ liệu đã cache mà không cần subscribe |
| `getQueryCache().set(key, data)` | cache | Ghi trực tiếp vào cache và thay thế các lượt đọc đang thực thi (in-flight) cho key đó |
| `getQueryCache().setError(key, error)` | cache | Ghi nhận trạng thái lỗi tường minh trên mục query |
| `invalidateQueries(filters)` | client | Đánh dấu các regular query và infinite query khớp bộ lọc là stale trong khi vẫn giữ hiển thị giá trị đã cache; các subscriber đang hoạt động sẽ refetch (infinite query làm mới các trang đang giữ theo thứ tự và commit cùng lúc) |
| `removeQueries(filters)` | client | Xóa khỏi cache |
| `cancelQueries(filters)` | client | Hủy các query đang thực thi (in-flight) khớp bộ lọc |
| `prefetchQuery(key, fetcher)` | client | Làm ấm cache mà không cần render |
| `clear()` | client | Xóa toàn bộ dữ liệu |

Các thao tác ghi trực tiếp (`set`) và vô hiệu hóa sẽ thay thế các lượt đọc đang thực thi và phát tín hiệu hủy để phản hồi đến muộn từ một yêu cầu trước đó không thể ghi đè lên trạng thái mới hơn. Regular query và infinite query lưu trữ các mục cache riêng biệt, trong khi các phương thức lọc trên client (`invalidateQueries`, `removeQueries`, `cancelQueries`) đều khớp cả hai loại bằng cùng một `QueryFilters`.

### Ranh giới tài khoản và quyền hạn {#account-and-permission-boundaries}

Việc thay đổi thông tin xác thực trên một transport hiện có không
tự động phân vùng `QueryCache`. Để ngăn dữ liệu đọc đã cache của một tài khoản hoặc vai trò xuất hiện sau khi chuyển đổi người dùng hoặc thu hồi quyền truy cập:

- Đưa thông tin tài khoản hoặc phạm vi quyền đang hoạt động vào query key khi các chế độ xem đã cache có thể tồn tại qua lần thay đổi danh tính.
- Tắt `keepPreviousData` qua các ranh giới workspace hoặc phân quyền.
- Gọi `client.clear()`, khởi tạo một `NetronReactClient` mới, hoặc remount
  `NetronProvider` / `MultiBackendProvider` với một React `key` mới khi đăng xuất
  hoặc chuyển đổi tài khoản.

Để cập nhật một giá trị đã cache theo hàm, hãy thực hiện đọc rồi ghi:

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### Các mẫu bộ lọc {#filter-patterns}

Các phương thức lọc của client nhận vào một đối tượng `QueryFilters` —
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

## Cơ chế Stale-while-revalidate {#stale-while-revalidate}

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

`isStale` được trả về trong kết quả — các component có thể hiển thị một
chỉ báo "đang làm mới" nhẹ nhàng trong lúc stale-while-revalidate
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
1. **Hủy (Cancel)** để tránh xung đột với các lượt fetch đang thực thi.
2. **Chụp ảnh trạng thái (Snapshot)** để phục vụ rollback.
3. **Ghi lạc quan (Optimistic write)** để phản hồi UI tức thì.
4. **Rollback khi có lỗi** — khôi phục lại snapshot.
5. **Vô hiệu hóa khi hoàn tất (Invalidate on settled)** — đồng bộ lại với dữ liệu chuẩn từ server.

## Vô hiệu hóa theo tag {#tag-based-invalidation}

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
  .api.getUser('u_42');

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
- `entity:<type>` — vô hiệu hóa một collection
- `feature:<flag>` — vô hiệu hóa khi một flag thay đổi trạng thái

Một mục cache có thể mang nhiều tag; việc vô hiệu hóa bất kỳ tag nào
cũng sẽ xóa mục đó. `cache.invalidate()` cũng chấp nhận một key dạng
`RegExp` hoặc chuỗi `'prefix*'` để vô hiệu hóa theo mẫu.

## Nạp trước dữ liệu (Prefetching) {#prefetching}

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

Khi người dùng di chuột lên một liên kết, hãy prefetch dữ liệu của trang đích để
trang đó render ngay lập tức.

## Thống kê cache {#cache-stats}

`HttpCacheManager` dạng fluent cung cấp các số liệu thống kê hit/miss:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Hiển thị trong devtools hoặc một bảng điều khiển số liệu.

## Tương thích với React Query {#react-query-parity}

API QueryCache của netron-react được thiết kế có chủ đích để tương thích ở mức cao với
TanStack Query — nếu bạn từng dùng React Query, mô hình tư duy sẽ hoàn toàn tương đồng. Những điểm khác biệt:

- Cache key là `[service, method, args]` chứ không phải dạng tự do.
- Được vận hành bởi netron-browser thay vì raw fetch.
- Subscribe thông qua các hook `useService` / `useQuery`; cấu trúc trả về giống nhau.

## Thực hành tốt nhất {#best-practices}

- **`staleTime` ≥ 30 s** cho hầu hết các query đọc dữ liệu — giúp tránh những lần
  refetch không cần thiết.
- **`refetchOnWindowFocus: true`** cho dashboard và các giao diện quản trị —
  giữ dữ liệu luôn mới sau khi quay lại tab.
- **Optimistic updates** cho các mutation cần phản hồi nhanh — nhưng
  luôn vô hiệu hóa khi hoàn tất (on settled) để hội tụ về dữ liệu chuẩn trên server.
- **Vô hiệu hóa theo key rộng nhất hợp lý** sau các mutation —
  vô hiệu hóa `['users']` sau khi tạo người dùng sẽ bao phủ cả các bên gọi `list`
  + `count` + `getUser`.
- **Sử dụng tag cho các client không dùng React** — dễ suy luận và quản lý
  hơn so với các mẫu key.
- **Không cache các lời gọi thay đổi dữ liệu.** `delete` / `update` tuyệt đối
  không được đọc từ cache.

## Các mẫu cần tránh (Anti-patterns) {#anti-patterns}

- **Đặt `staleTime: 0` ở mọi nơi.** Làm mất tác dụng của cache; mỗi lần mount
  đều refetch.
- **Đặt `cacheTime: Infinity`.** Cache phình to không giới hạn; dù sao thì lần gọi
  đầu tiên sau khi tải lại trang vẫn là cold fetch.
- **Ghi cache thủ công từ nhiều component.** Hãy dùng
  cơ chế vô hiệu hóa; ghi thủ công rất dễ bị lệch dữ liệu.
- **Cache danh sách phân trang mà không có key theo trang.**
  `[users, list, {page: 1}]` và `[users, list, {page: 2}]`
  phải là các key riêng biệt.
- **Vô hiệu hóa sau mỗi lần gõ phím.** Hãy debounce hoặc chuyển sang
  `onBlur`.

## Xem thêm {#see-also}

- [Browser client](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — `HttpCacheManager` fluent / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Multi-backend](./multi-backend.md) — dùng chung cache trên nhiều backend
