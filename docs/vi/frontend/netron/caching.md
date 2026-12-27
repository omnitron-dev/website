---
sidebar_position: 6
id: "vi/frontend/netron/caching"
slug: "/vi/docs/frontend/netron/caching"
title: "Bộ nhớ đệm"
description: "Bộ nhớ đệm LRU, cơ chế stale-while-revalidate và vô hiệu hóa theo thẻ."
locale: "vi"
canonicalId: "frontend/netron/caching"
canonicalSha256: "f693e04b7bcd3f4d"
---

# Bộ nhớ đệm {#caching}

netron-browser lưu đệm phản hồi HTTP thông qua **giao diện HTTP dạng fluent** (`HttpCacheManager`); netron-react bổ sung thêm một lớp bộ nhớ đệm truy vấn (query cache) phía trên với cơ chế đăng ký nhận cập nhật nhận biết được vòng đời React.

## Hai lớp bộ nhớ đệm {#two-cache-layers}

| Lớp | Khi nào sử dụng |
| --- | --------------- |
| **Bộ nhớ đệm fluent của netron-browser** (`HttpCacheManager`) | Vanilla JS / web worker / các HTTP client không dùng React |
| **QueryCache của netron-react** | Ứng dụng React — được sử dụng bởi `useQuery` |

Cả hai đều dùng chung ngữ nghĩa về TTL / stale-while-revalidate / vô hiệu hóa theo thẻ. Hãy chọn một — đừng lưu đệm hai lần.

> Bộ nhớ đệm fluent được bật chủ động cho từng lời gọi (`.cache(...)`) trên một service lấy qua `peer.queryFluentInterface(...)`. Luồng `createClient()` / `HttpClient` cơ bản **không** lưu đệm — các tùy chọn `http.caching` / `http.cacheTTL` của nó hiện không có tác dụng.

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
| `staleTime` | `0` | Dữ liệu được xem là còn mới trong N ms; khi còn mới, không tải lại khi đăng ký |
| `cacheTime` | `5 * 60_000` | Xóa khỏi bộ nhớ đệm sau N ms kể từ khi subscriber cuối cùng hủy gắn (unmount) |
| `refetchOnMount` | `true` | Tải lại khi một component được mount và đăng ký theo dõi khóa này |
| `refetchOnWindowFocus` | `false` | Tải lại khi tab lấy lại tiêu điểm (focus) |
| `refetchOnReconnect` | `true` | Tải lại khi WS / mạng kết nối lại |
| `refetchInterval` | `false` | Tải lại định kỳ theo ms |
| `enabled` | `true` | Bỏ qua truy vấn khi có giá trị `false` |
| `placeholderData` | — | Giá trị khởi tạo trước lần tải đầu tiên |
| `select` | — | Biến đổi `data` riêng cho từng lượt đăng ký |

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

Các tham số được so sánh bình đẳng sâu (deep-equal) — `{a:1, b:2}` và `{b:2, a:1}` khớp nhau.

### Truy cập bộ nhớ đệm bằng mã lệnh {#programmatic-cache-access}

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
| `getQueryCache().get(key)` | cache | Đọc dữ liệu đã lưu đệm mà không đăng ký theo dõi |
| `getQueryCache().set(key, data)` | cache | Ghi trực tiếp vào bộ nhớ đệm |
| `invalidateQueries(filters)` | client | Đánh dấu cũ (stale) → các subscriber sẽ tải lại |
| `removeQueries(filters)` | client | Xóa khỏi bộ nhớ đệm |
| `cancelQueries(filters)` | client | Hủy các truy vấn đang chạy khớp với bộ lọc |
| `prefetchQuery(key, fetcher)` | client | Làm nóng bộ nhớ đệm trước mà không cần render |
| `clear()` | client | Xóa toàn bộ |

Để cập nhật cục bộ một giá trị đã lưu đệm theo hướng hàm, hãy đọc rồi ghi lại:

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### Mẫu bộ lọc {#filter-patterns}

Các phương thức lọc của client nhận vào một đối tượng `QueryFilters` — `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`. Mặc định `queryKey` khớp theo tiền tố; thêm `exact: true` để khớp chính xác.

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

Dạng hàm `predicate` cho phép bạn vô hiệu hóa theo độ tuổi, trạng thái hoặc bất kỳ điều kiện tùy chỉnh nào.

## Stale-while-revalidate {#stale-while-revalidate}

```tsx
users.getUser.useQuery([userId], {
  staleTime: 30_000,
  cacheTime: 5 * 60_000,
});
```

Luồng xử lý khi component được mount:

```mermaid
flowchart LR
  Mount[Component mounts]
  Mount --> Check{In cache?}
  Check -- no --> Fetch[fetch + return]
  Check -- fresh --> Return[return cached]
  Check -- stale --> Revalidate[return stale + fetch in background]
  Revalidate --> UpdateCache[on success: cache update + re-render]
```

`isStale` được cung cấp trong kết quả trả về — component có thể hiển thị chỉ báo "đang làm mới" nhẹ nhàng trong lúc cơ chế stale-while-revalidate chạy.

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
1. **Hủy (Cancel)** để tránh tranh chấp (race) với các lượt tải đang chạy.
2. **Chụp trạng thái (Snapshot)** để khôi phục khi cần.
3. **Ghi lạc quan (Optimistic write)** để phản hồi giao diện tức thì.
4. **Khôi phục khi lỗi (Rollback on error)** — phục hồi lại bản snapshot.
5. **Vô hiệu hóa khi hoàn tất (Invalidate on settled)** — đồng bộ lại với dữ liệu chuẩn trên máy chủ.

## Vô hiệu hóa dựa trên thẻ (Tag) {#tag-based-invalidation}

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

Thẻ là các chuỗi tùy ý — một số mẫu phổ biến:

- `user:<id>` — vô hiệu hóa các truy vấn của một người dùng
- `tenant:<id>` — vô hiệu hóa các truy vấn của một tenant
- `entity:<type>` — vô hiệu hóa một tập hợp thực thể
- `feature:<flag>` — vô hiệu hóa khi một feature flag thay đổi trạng thái

Một mục trong bộ nhớ đệm có thể mang nhiều thẻ; việc vô hiệu hóa bất kỳ thẻ nào cũng sẽ xóa mục đó. `cache.invalidate()` cũng chấp nhận một khóa dạng `RegExp` hoặc chuỗi `'prefix*'` để vô hiệu hóa theo mẫu.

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

Khi người dùng di chuột qua liên kết, hãy tải trước dữ liệu của trang đích để nội dung hiển thị ngay lập tức.

## Thống kê bộ nhớ đệm {#cache-stats}

Giao diện fluent `HttpCacheManager` cung cấp các số liệu thống kê hit/miss:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Hiển thị trong devtools hoặc bảng điều khiển số liệu (metrics dashboard).

## Mức độ tương đồng với React Query {#react-query-parity}

API QueryCache của netron-react được thiết kế có chủ đích để tương thích ở mức cao với TanStack Query — nếu bạn đã từng dùng React Query, tư duy sử dụng gần như tương tự. Các điểm khác biệt:

- Khóa bộ nhớ đệm có dạng `[service, method, args]` chứ không phải dạng tự do.
- Được vận hành bởi netron-browser, không phải fetch thuần.
- Đăng ký theo dõi thông qua các hook `useService` / `useQuery`; cấu trúc trả về tương tự.

## Thực hành tốt nhất {#best-practices}

- **`staleTime` ≥ 30 s** cho hầu hết các truy vấn đọc — tránh các lượt tải lại không cần thiết.
- **`refetchOnWindowFocus: true`** cho các bảng điều khiển (dashboard) và giao diện quản trị — giữ dữ liệu luôn mới sau khi quay lại tab.
- **Cập nhật lạc quan (Optimistic updates)** cho các thao tác mutation cần phản hồi nhanh — nhưng luôn vô hiệu hóa (invalidate) khi hoàn tất để hội tụ về dữ liệu chuẩn trên máy chủ.
- **Vô hiệu hóa theo khóa rộng nhất hợp lý** sau các mutation — việc vô hiệu hóa `['users']` sau khi tạo người dùng mới sẽ bao phủ luôn các caller của `list` + `count` + `getUser`.
- **Dùng thẻ (tag) cho các client không dùng React** — dễ kiểm soát và suy luận hơn so với các mẫu khóa.
- **Không lưu đệm các lời gọi gây thay đổi dữ liệu.** `delete` / `update` tuyệt đối không được đọc từ bộ nhớ đệm.

## Các mẫu cần tránh (Anti-patterns) {#anti-patterns}

- **Đặt `staleTime: 0` ở mọi nơi.** Làm mất tác dụng của bộ nhớ đệm; mỗi lần mount đều tải lại.
- **Đặt `cacheTime: Infinity`.** Bộ nhớ đệm phình to không giới hạn; dù sao lần gọi đầu tiên sau khi tải lại trang cũng là truy cập nguội (cold).
- **Ghi thủ công vào bộ nhớ đệm từ nhiều component.** Hãy dùng cơ chế vô hiệu hóa; việc ghi thủ công dễ gây lệch dữ liệu.
- **Lưu đệm danh sách phân trang mà không có khóa phân biệt trang.** `[users, list, {page: 1}]` và `[users, list, {page: 2}]` phải là các khóa tách biệt.
- **Vô hiệu hóa sau mỗi lần gõ phím.** Hãy dùng debounce hoặc chuyển sang sự kiện `onBlur`.

## Xem thêm {#see-also}

- [Browser client](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — `HttpCacheManager` dạng fluent / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Multi-backend](./multi-backend.md) — dùng chung bộ nhớ đệm giữa nhiều backend
