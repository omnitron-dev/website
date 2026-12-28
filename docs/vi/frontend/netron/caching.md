---
sidebar_position: 6
id: "vi/frontend/netron/caching"
slug: "/vi/docs/frontend/netron/caching"
title: "Bộ nhớ đệm"
description: "Bộ nhớ đệm LRU, stale-while-revalidate, vô hiệu hóa theo tag."
locale: "vi"
canonicalId: "frontend/netron/caching"
canonicalSha256: "a9a7d139dab3f450"
---

# Bộ nhớ đệm {#caching}

netron-browser lưu đệm phản hồi HTTP thông qua **giao diện HTTP fluent** (`HttpCacheManager`); netron-react xếp thêm một tầng bộ nhớ đệm truy vấn lên trên với cơ chế đăng ký nhận biết React.

## Hai tầng bộ nhớ đệm {#two-cache-layers}

| Tầng | Khi nào sử dụng |
| ---- | --------------- |
| **Bộ nhớ đệm fluent của netron-browser** (`HttpCacheManager`) | Vanilla JS / web worker / HTTP client không dùng React |
| **QueryCache của netron-react** | Ứng dụng React — được dùng bởi `useQuery` |

Cả hai đều dùng chung ngữ nghĩa TTL / stale-while-revalidate / vô hiệu hóa theo tag. Hãy chọn một — đừng lưu đệm hai lần.

> Bộ nhớ đệm fluent là cơ chế chọn tham gia (opt-in) trên từng lời gọi (`.cache(...)`) đối với một dịch vụ được lấy thông qua `peer.queryFluentInterface(...)`. Luồng `createClient()` / `HttpClient` cơ bản **không** lưu đệm — các tùy chọn `http.caching` / `http.cacheTTL` của nó hiện chưa có tác dụng.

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
| -------- | -------- | ------- |
| `staleTime` | `0` | Dữ liệu còn mới (fresh) trong N ms; khi còn mới, không tải lại khi đăng ký |
| `cacheTime` | `5 * 60_000` | Xóa khỏi bộ nhớ đệm sau N ms kể từ khi subscriber cuối cùng hủy gắn kết (unmount) |
| `refetchOnMount` | `true` | Tải lại khi một component gắn kết (mount) và đăng ký khóa này |
| `refetchOnWindowFocus` | `true` | Tải lại khi tab lấy lại tiêu điểm (focus) |
| `refetchOnReconnect` | `true` | Tải lại khi WS / mạng kết nối lại |
| `refetchInterval` | `false` | Tải lại định kỳ theo mili-giây |
| `enabled` | `true` | Bỏ qua truy vấn khi giá trị là `false` |
| `placeholderData` | — | Giá trị ban đầu trước lần tải đầu tiên |
| `select` | — | Biến đổi `data` cho từng đăng ký |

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

Các đối số (`args`) được so sánh bằng deep-equal — `{a:1, b:2}` và `{b:2, a:1}` khớp với nhau. Các hàm hỗ trợ so khớp khóa và gom nhóm cấp thấp (`hashQueryKey`, `matchQueryKey`, `matchQueryFilters`, `batchUpdates`, `deepEqual`, `calculateRetryDelay`, `createAbortSignal`) cũng có thể được import trực tiếp từ `@omnitron-dev/netron-react/cache`.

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
| `getQueryCache().get(key)` | cache | Đọc dữ liệu đã lưu đệm mà không đăng ký |
| `getQueryCache().set(key, data)` | cache | Ghi trực tiếp vào bộ nhớ đệm và ghi đè ưu tiên các lượt đọc đang chạy (in-flight) cho khóa đó |
| `getQueryCache().setError(key, error)` | cache | Ghi nhận trạng thái lỗi tường minh trên mục truy vấn |
| `invalidateQueries(filters)` | client | Đánh dấu các truy vấn thông thường và infinite query khớp bộ lọc là cũ (stale) trong khi vẫn giữ giá trị đã lưu đệm hiển thị; các subscriber đang hoạt động sẽ tải lại (infinite query làm mới các trang được giữ lại theo thứ tự và commit cùng lúc) |
| `removeQueries(filters)` | client | Xóa khỏi bộ nhớ đệm |
| `cancelQueries(filters)` | client | Hủy các truy vấn đang chạy khớp với bộ lọc |
| `prefetchQuery(key, fetcher)` | client | Làm ấm bộ nhớ đệm mà không cần render |
| `clear()` | client | Xóa sạch mọi thứ |

Các thao tác ghi trực tiếp (`set`) và vô hiệu hóa (invalidation) sẽ thay thế các lượt đọc đang chạy và phát tín hiệu hủy để phản hồi đến muộn từ một yêu cầu trước đó không thể ghi đè trạng thái mới hơn. Truy vấn thông thường và infinite query lưu trữ các mục bộ nhớ đệm riêng biệt, trong khi các phương thức lọc trên client (`invalidateQueries`, `removeQueries`, `cancelQueries`) so khớp cả hai theo cùng một `QueryFilters`.

### Ranh giới tài khoản và quyền hạn {#account-and-permission-boundaries}

Sau khi transport hoàn tất mọi thao tác làm mới token, một mã `401` hoặc `403` cuối cùng sẽ xóa cả mục thông thường và mục infinite cho chính xác khóa truy vấn đó (bao gồm các trang và con trỏ được giữ lại) đồng thời loại bỏ mọi bản sao đang hiển thị qua `keepPreviousData`. Một sự cố gián đoạn tạm thời có thể giữ phản hồi thành công gần nhất hiển thị, trong khi một khi quyền truy cập đã bị từ chối thì các lần gián đoạn sau đó sẽ giữ kết quả trống.

Khi máy chủ đẩy sự kiện thu hồi quyền truy cập trước lượt đọc tiếp theo, hãy đánh dấu khóa bị ảnh hưởng ngay lập tức:

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` hủy các lượt đọc đang chờ cho khóa đó để phản hồi đến muộn không thể điền lại dữ liệu vào nó, và các observer sẽ bỏ qua `initialData` cũng như `placeholderData` trong khi trạng thái từ chối còn được lưu đệm cho đến khi có một lượt đọc thành công tiếp theo hoặc thao tác ghi tường minh.

Việc thay đổi thông tin xác thực trên một transport hiện có vẫn không tự động phân vùng `QueryCache`. Để ngăn các dữ liệu đọc đã lưu đệm của một tài khoản hoặc vai trò này xuất hiện sau khi chuyển đổi người dùng hoặc thu hồi quyền truy cập:

- Đưa tài khoản hoặc phạm vi quyền đang hoạt động vào khóa truy vấn khi các chế độ xem đã lưu đệm có thể tồn tại qua một lần thay đổi danh tính.
- Tắt `keepPreviousData` qua các ranh giới workspace hoặc phân quyền.
- Gọi `client.clear()`, khởi tạo một `NetronReactClient` mới, hoặc gắn lại `NetronProvider` / `MultiBackendProvider` với một React `key` mới khi đăng xuất hoặc chuyển tài khoản.

Để vá (patch) một giá trị đã lưu đệm theo kiểu hàm, hãy đọc trước rồi ghi sau:

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### Các mẫu bộ lọc {#filter-patterns}

Các phương thức lọc của client nhận một đối tượng `QueryFilters` — `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`. Mặc định `queryKey` so khớp theo tiền tố (prefix match); thêm `exact: true` để so khớp chính xác.

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

Dạng hàm `predicate` cho phép bạn vô hiệu hóa theo thời gian tồn tại, trạng thái hoặc bất kỳ điều kiện tùy chỉnh nào.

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

`isStale` được cung cấp trong kết quả — các component có thể hiển thị chỉ báo "đang làm mới" nhẹ nhàng trong khi stale-while-revalidate đang chạy.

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

Mẫu thực hiện:
1. **Hủy (Cancel)** để tránh xung đột (race) với các lượt tải đang chạy.
2. **Chụp trạng thái (Snapshot)** để khôi phục khi lỗi.
3. **Ghi lạc quan (Optimistic write)** để phản hồi giao diện tức thì.
4. **Khôi phục khi lỗi (Rollback on error)** — phục hồi lại snapshot.
5. **Vô hiệu hóa khi hoàn tất (Invalidate on settled)** — đồng bộ lại với dữ liệu chuẩn từ máy chủ.

## Vô hiệu hóa theo tag {#tag-based-invalidation}

Đối với các HTTP client không dùng React, hãy gắn một `HttpCacheManager` vào peer và gắn tag cho các lời gọi thông qua phương thức fluent `.cache({ tags })`:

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

- `user:<id>` — vô hiệu hóa các truy vấn của một người dùng
- `tenant:<id>` — vô hiệu hóa các truy vấn của một tenant
- `entity:<type>` — vô hiệu hóa một tập hợp thực thể
- `feature:<flag>` — vô hiệu hóa khi một feature flag thay đổi trạng thái

Một mục bộ nhớ đệm có thể mang nhiều tag; vô hiệu hóa bất kỳ tag nào cũng sẽ xóa mục đó. `cache.invalidate()` cũng chấp nhận một khóa dạng `RegExp` hoặc chuỗi `'prefix*'` để vô hiệu hóa theo mẫu.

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
          () => projects.getProject.call(id),
        );
      }}
    >
      {name}
    </Link>
  );
}
```

Khi người dùng di chuột qua một liên kết, hãy nạp trước dữ liệu của trang đích để trang đích hiển thị ngay lập tức.

## Thống kê bộ nhớ đệm {#cache-stats}

`HttpCacheManager` fluent cung cấp các số liệu thống kê hit/miss:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Hiển thị trong devtools hoặc bảng điều khiển số liệu (metrics dashboard).

## Tương đồng với React Query {#react-query-parity}

API QueryCache của netron-react được thiết kế có chủ đích để tương thích ở mức cao với TanStack Query — nếu bạn đã từng dùng React Query, mô hình tư duy sẽ hoàn toàn quen thuộc. Các điểm khác biệt gồm:

- Khóa bộ nhớ đệm là `[service, method, args]` chứ không phải dạng tự do.
- Được hậu thuẫn bởi netron-browser, không phải fetch thô.
- Đăng ký thông qua các hook `useService` / `useQuery`; cùng cấu trúc trả về.

## Thực hành tốt nhất {#best-practices}

- **`staleTime` ≥ 30 s** cho hầu hết các truy vấn đọc — tiết kiệm các lần tải lại không cần thiết.
- **`refetchOnWindowFocus: true`** cho bảng điều khiển (dashboard) và giao diện quản trị — giữ dữ liệu luôn mới sau khi quay lại tab.
- **Cập nhật lạc quan** cho các mutation cần phản hồi nhanh — nhưng luôn vô hiệu hóa khi hoàn tất (on settled) để hội tụ về dữ liệu chuẩn trên máy chủ.
- **Vô hiệu hóa theo khóa rộng hợp lý nhất** sau khi thực hiện mutation — vô hiệu hóa `['users']` sau khi tạo người dùng sẽ bao phủ cả các bên gọi `list` + `count` + `getUser`.
- **Dùng tag cho client không dùng React** — dễ suy luận hơn so với các mẫu khóa.
- **Không lưu đệm các lời gọi thay đổi dữ liệu.** `delete` / `update` không bao giờ nên đọc từ bộ nhớ đệm.

## Những sai lầm cần tránh {#anti-patterns}

- **`staleTime: 0` ở mọi nơi.** Làm mất tác dụng của bộ nhớ đệm; mỗi lần mount đều tải lại.
- **`cacheTime: Infinity`.** Bộ nhớ đệm phình to không giới hạn; dù sao lần gọi đầu tiên sau khi tải lại trang cũng vẫn là cold cache.
- **Ghi bộ nhớ đệm thủ công từ nhiều component.** Hãy dùng cơ chế vô hiệu hóa; ghi thủ công dễ gây lệch dữ liệu.
- **Lưu đệm danh sách phân trang mà không có khóa nhận biết trang.** `[users, list, {page: 1}]` và `[users, list, {page: 2}]` phải là các khóa riêng biệt.
- **Vô hiệu hóa sau mỗi lần gõ phím.** Hãy dùng debounce hoặc chuyển sang `onBlur`.

## Xem thêm {#see-also}

- [Trình khách trình duyệt](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — `HttpCacheManager` / `.cache()` dạng fluent
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Đa backend](./multi-backend.md) — chia sẻ bộ nhớ đệm giữa các backend
