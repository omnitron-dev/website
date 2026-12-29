---
sidebar_position: 4
id: "vi/frontend/netron/react"
slug: "/vi/docs/frontend/netron/react"
title: "netron-react — Tích hợp React cho Netron"
description: "Các binding React cấp production cho Netron RPC — hook an toàn kiểu dữ liệu, đa backend, xác thực."
locale: "vi"
canonicalId: "frontend/netron/react"
canonicalSha256: "3cd6cc73797288ad"
---

# netron-react {#netron-react}

`@omnitron-dev/netron-react` là **lớp React tùy chọn** được xây dựng
trên nền [netron-browser](./browser.md). Gói này cung cấp các binding cho React 18+ / 19:
các hook an toàn kiểu dữ liệu (type-safe) cho truy vấn (query), đột biến (mutation), đăng ký sự kiện (subscription),
truy vấn vô hạn (infinite query); bộ nhớ đệm query + mutation; hỗ trợ đa backend;
hệ thống xác thực kèm guard định tuyến; và khung nền công cụ phát triển (devtools).

> **Chỉ cài đặt nếu frontend của bạn sử dụng React.** Đối với Vue / Svelte
> / Solid / Angular / Lit / JS thuần — hãy sử dụng trực tiếp
> [`netron-browser`](./browser.md) và bọc các lệnh gọi trong
> cơ chế reactivity của framework bạn dùng.
>
> **Đừng nhầm lẫn với Netron phía máy chủ** tại
> `@omnitron-dev/titan/netron` — đó là một phần của framework
> Titan. Gói này giao tiếp với máy chủ thông qua
> `netron-browser`.

Trong ứng dụng React Server Component, hãy khởi tạo Netron client bên trong
client component nơi render provider. Các entry point gốc, hook, xác thực và
kiểm thử React đều giữ nguyên chỉ thị client trong gói được phát hành.
Mã phía máy chủ có thể import trực tiếp `@omnitron-dev/netron-react/cache`, và
các consumer CommonJS phân giải cùng các export từ `@omnitron-dev/netron-protocol`
(`TitanError`, `ErrorCode`, `isRetryableError`) như các consumer ESM.

Đã được kiểm chứng dựa trên `packages/netron-react/src/` (tầng dữ liệu đồng nhất
trên cả ba query hook; không phụ thuộc thư viện fetch dữ liệu bên ngoài).

```bash
pnpm add @omnitron-dev/netron-react @omnitron-dev/netron-browser
```

`netron-browser` là một peer dependency — hãy cài đặt cả hai gói.

## Provider {#provider}

```tsx
import { NetronReactClient, NetronProvider } from '@omnitron-dev/netron-react';

const client = new NetronReactClient({
  url:       'https://api.example.com',
  transport: 'http',                 // matches this HTTP RPC endpoint
  timeout:   30_000,
  cache: {
    maxEntries: 1000,
    maxConcurrent: 16,               // QueryLimits default: 16 concurrent distinct reads
    maxQueued:     256,              // QueryLimits default: 256 queued reads before QueryCapacityError
  },
  defaults: {                        // applied to every query unless overridden
    staleTime:            30_000,
    cacheTime:            5 * 60_000,
    retry:                3,         // number | RetryConfig
    refetchOnWindowFocus: true,
    refetchOnReconnect:   true,
  },
  devTools: process.env.NODE_ENV === 'development',
});

function App() {
  return (
    <NetronProvider client={client}>
      <Outlet />
    </NetronProvider>
  );
}
```

`new NetronReactClient(config)` và hàm factory `createNetronClient(config)`
trả về cùng một React client. Sử dụng `'websocket'` cho endpoint có
listener WebSocket của Netron. Giá trị mặc định `'auto'` chỉ dành cho React sẽ khởi tạo HTTP
trên máy chủ. Trên trình duyệt, nó phải hoàn tất bắt tay WebSocket trước khi
khởi tạo HTTP. Xem [chọn phương thức truyền tải](./transports.md#react-transport-selection).

> Tên các trường cấu hình phải chính xác: dùng `cacheTime` (không phải `gcTime`),
> và `retry` nhận một số thông thường **hoặc** một đối tượng `RetryConfig`
> (`{ attempts, initialDelay?, maxDelay?, backoff?,
> retryCondition? }`) — không có trường `maxAttempts`. `defaults` là một
> đối tượng phẳng, không phải `{ queryOptions: … }`.

## Tổng quan về các hook {#hooks-at-a-glance}

| Hook | Dạng | Mục đích |
| ---- | ---- | ------- |
| `useQuery` | độc lập hoặc proxy | Lấy dữ liệu có bộ nhớ đệm từ một phương thức dịch vụ |
| `useSensitiveQuery` | độc lập | Đọc dữ liệu riêng tư theo phạm vi lượt truy cập, tự rút dữ liệu khi `pagehide`/ẩn/blur, loại trừ khỏi SSR/dehydration và khử trùng lặp khi khôi phục |
| `useMutation` | độc lập hoặc proxy | Lệnh gọi thay đổi dữ liệu kèm vô hiệu hóa cache + cập nhật lạc quan |
| `useInfiniteQuery` | độc lập | Truy vấn phân trang / dựa trên con trỏ (cursor) |
| `useQueries` | độc lập | Truy vấn song song — nhiều truy vấn cùng lúc, tùy chọn `combine` |
| `useSubscription` | độc lập | Đăng ký sự kiện trực tiếp được đồng bộ với state của React |
| `useService` | — | Proxy dịch vụ định kiểu sẵn với `.call` / `.useQuery` / `.useMutation` cho từng phương thức |
| `createServiceHook` | — | `useService` được curry sẵn với một tên dịch vụ |

Cùng với các context hook:

| Hook | Mục đích |
| ---- | ------- |
| `useNetronClient` / `useNetronClientSafe` | Truy cập client gốc từ context |
| `useNetronConnection` | Trạng thái kết nối dạng reactive |
| `useDefaults` | Đọc các giá trị mặc định cấp provider |
| `useHydration` | Trạng thái hydration SSR |

> **Proxy so với độc lập.** Proxy `useService` cung cấp
> `.call`, `.useQuery` và `.useMutation` cho từng phương thức.
> `useInfiniteQuery`, `useQueries` và `useSubscription` là
> **các hook độc lập** — chúng không phải phương thức trên proxy. Hãy gọi
> trực tiếp chúng và tự xây dựng `queryKey` / `queryFn` (hoặc `event`).

## `useQuery` — hook chủ lực {#usequery--the-workhorse}

Thông qua proxy định kiểu sẵn (được khuyến nghị — truyền vào mảng tham số
theo vị trí, phần options lược bỏ `queryKey`/`queryFn` vì proxy
sẽ tự cung cấp chúng):

```tsx
import { useService } from '@omnitron-dev/netron-react';

interface UserService {
  getUser(id: string): Promise<User>;
  list(filter: UserFilter): Promise<User[]>;
}

function UserCard({ userId }: { userId: string }) {
  const users = useService<UserService>('users');
  const { data, isLoading, error, refetch } = users.getUser.useQuery([userId]);

  if (isLoading) return <Skeleton />;
  if (error)     return <ErrorCard error={error} onRetry={refetch} />;
  return <div>{data!.email}</div>;
}
```

Dạng độc lập — tự cung cấp `queryKey` + `queryFn`:

```tsx
import { useQuery, useNetronClient } from '@omnitron-dev/netron-react';

const client = useNetronClient();
const { data } = useQuery<User>({
  queryKey: ['users', 'getUser', userId],
  queryFn: ({ signal }) => client.invoke('users', 'getUser', [userId], { signal }),
});
```

Giá trị trả về (`QueryResult<T>`):

```typescript
interface QueryResult<TData, TError = NetronError> {
  data:           TData | undefined;
  error:          TError | null;
  status:         'idle' | 'loading' | 'success' | 'error';
  isLoading:      boolean;
  isError:        boolean;
  isSuccess:      boolean;
  isIdle:         boolean;
  isFetching:     boolean;   // true also when refetching cached data
  isRefetching:   boolean;   // fetching while not in the initial load
  isStale:        boolean;
  isPreviousData: boolean;   // true while keepPreviousData carries a prior key over
  dataUpdatedAt:  number;
  errorUpdatedAt: number;
  refetch:        () => Promise<QueryResult<TData, TError>>;
  remove:         () => void; // drop this query from the cache
}
```

### Tùy chọn truy vấn {#query-options}

```tsx
users.getUser.useQuery([userId], {
  enabled:              userId != null,
  staleTime:            30_000,
  cacheTime:            5 * 60_000,
  refetchOnWindowFocus:        true,
  refetchOnReconnect:          true,
  refetchInterval:             60_000,   // number | false
  refetchIntervalInBackground: false,    // default false — skips hidden tabs
  retry:                       3,        // number | boolean | RetryConfig (capped at 10)
  retryDelay:           (attempt) => 2 ** attempt * 1000,
  select:               (user) => user.email,   // project/transform
  placeholderData:      previousData,
  initialData:          () => seedUser,
  keepPreviousData:     true,            // see below
  suspense:             false,           // see "Suspense + error boundaries"
  useErrorBoundary:     false,           // see "Suspense + error boundaries"
  onSuccess:            (user) => track('user.loaded'),
  onError:              (err)  => report(err),
  onSettled:            (user, err) => {},
});
```

`RetryConfig` (khi `retry` là một đối tượng):

```typescript
interface RetryConfig {
  attempts:        number;
  initialDelay?:   number;
  maxDelay?:       number;
  backoff?:        'exponential' | 'linear' | 'constant';
  retryCondition?: (error: Error, attempt: number) => boolean;
}
```

Số lần thử lại (retry) mặc định là 3 và bị giới hạn cứng ở mức `MAX_RETRIES = 10`.
Việc thử lại dừng ngay lập tức khi gặp lỗi không thể thử lại (`retryable === false`,
bao gồm `QueryCapacityError`), lỗi abort/hủy bỏ, lỗi xác thực, hoặc
mã trạng thái HTTP không thể thử lại (ngoại trừ `ErrorCode.TOO_EARLY` và các mã có thể thử lại).
Khi máy chủ trả về khoảng thời gian chờ thử lại (`retryAfterMs` hoặc
`details.retryAfter`), `fetchWithRetry` sử dụng `retryDelayFloorMs(err)` từ
`@omnitron-dev/netron-protocol` để tuân theo giá trị lớn hơn giữa độ trễ backoff và
khoảng thời gian của máy chủ, đồng thời từ chối ngay nếu thời gian chờ yêu cầu vượt quá
`maxDelay` hoặc giới hạn bộ đếm thời gian (`2_147_483_647` ms). Cơ chế polling theo chu kỳ chia sẻ một
`setInterval` cho mỗi `(cache, delay, queryKey)` trên các observer đang mount, bỏ qua
các lượt tick khi `fetchStatus === 'fetching'` (bao gồm các lượt đọc đang xếp hàng và thời gian chờ
backoff thử lại), và tạm dừng trong các tab ẩn trừ khi
`refetchIntervalInBackground: true` được bật.

### Khóa bộ nhớ đệm {#cache-key}

Ở dạng proxy, khóa có dạng `[service, method, ...args]`. Hai
component gọi cùng một truy vấn sẽ dùng chung dữ liệu; một lần vô hiệu hóa (invalidation)
sẽ làm mới cả hai. Ở dạng độc lập, bạn tự cung cấp trực tiếp `queryKey`.

### `keepPreviousData` {#keeppreviousdata}

Khi `queryKey` thay đổi (phân trang, lọc dữ liệu, chuyển đổi
lựa chọn), tiếp tục hiển thị dữ liệu của khóa trước đó trong khi khóa mới
đang tải thay vì xóa trắng sang trạng thái loading. Lần render
mang dữ liệu cũ được gắn cờ `isPreviousData: true`:

```tsx
function UserPager({ id }: { id: string }) {
  const users = useService<UserService>('users');
  const { data, isPreviousData, isFetching } =
    users.getUser.useQuery([id], { keepPreviousData: true });

  return (
    <div style={{ opacity: isPreviousData ? 0.5 : 1 }}>
      {data?.email}
      {isFetching && <Spinner />}
    </div>
  );
}
```

`isPreviousData` trở về `false` ngay khi khóa mới hoàn tất.
Được hỗ trợ trên `useQuery`, `useInfiniteQuery` và cho từng truy vấn trong
`useQueries`. Hãy tắt `keepPreviousData` khi chuyển qua ranh giới tài khoản hoặc quyền
truy cập để bản chụp dữ liệu của chủ thể trước đó không bị hiển thị trong khi đang tải một
giao diện chưa được cấp quyền (xem [Bộ nhớ đệm — ranh giới tài khoản và quyền](./caching.md#account-and-permission-boundaries)).

## `useSensitiveQuery` — đọc dữ liệu riêng tư theo phiên truy cập {#usesensitivequery}

Sử dụng `useSensitiveQuery<TData, TError>(options: SensitiveQueryOptions<TData, TError>)`
(được export từ `@omnitron-dev/netron-react` và `@omnitron-dev/netron-react/hooks`,
và được re-export dưới tên `useNetronSensitiveQuery` từ `@omnitron-dev/prism/netron`)
khi hiển thị thông tin đăng nhập, mã khôi phục, số dư ví hoặc các bản ghi nhạy cảm khác
không được phép lưu lại trong bộ nhớ khi chuyển tab ẩn, điều hướng hoặc
thay đổi quyền truy cập:

```tsx
import {
  useSensitiveQuery,
  useNetronClient,
  type SensitiveQueryOptions,
} from '@omnitron-dev/netron-react';

function RecoveryCodes({ visitId, sessionActive }: { visitId: string; sessionActive: () => boolean }) {
  const client = useNetronClient();
  const options: SensitiveQueryOptions<string[]> = {
    queryKey: ['account', 'recovery-codes'],
    queryFn: ({ signal }) => client.invoke('account', 'listRecoveryCodes', [], { signal }),
    visitKey: visitId,           // isolates this visit from earlier pending reads
    isSessionActive: sessionActive,
    clearOnWindowBlur: true,     // also withdraw on blur / missing document.hasFocus()
  };
  const { data, isLoading, refetch } = useSensitiveQuery(options);

  if (isLoading) return <Skeleton />;
  return <CodesList codes={data ?? []} onRefresh={() => void refetch()} />;
}
```

`SensitiveQueryOptions` chấp nhận `'queryKey' | 'queryFn' | 'enabled' | 'staleTime' | 'select' | 'onSuccess' | 'onError' | 'onSettled'`
cùng với `isSessionActive?: () => boolean`, `clearOnWindowBlur?: boolean` (mặc định
`false`), và `visitKey?: string | number`. Thử lại tự động (`retry: false`),
polling, `placeholderData`, `initialData`, `keepPreviousData`,
`refetchOnWindowFocus` và `refetchOnReconnect` bị lược bỏ có chủ đích:

- **Rào chắn SSR & khả năng hiển thị:** Trả về trạng thái rảnh (idle) trong quá trình SSR, khi bị vô hiệu hóa, hoặc
  khi bị ẩn/mất tiêu điểm (tự động bị loại khỏi `QueryCache.dehydrate()`).
  Khi xảy ra `pagehide`, `visibilitychange` chuyển sang ẩn, hoặc `blur` (khi
  `clearOnWindowBlur: true`, bao gồm cả cơ chế kiểm tra sự kiện blur bị lỡ qua
  `document.hasFocus()`), hook sẽ rút dữ liệu đồng bộ thông qua `flushSync`, xóa
  các mục bộ nhớ đệm riêng tư của nó và hủy bỏ các lượt đọc đang chờ. Rào chắn `pagehide`
  duy trì qua các lần unmount observer và lượt truy cập mới cho đến khi sự kiện `pageshow` xuất hiện.
- **Cô lập lượt truy cập & bộ nhớ đệm:** Lưu trữ các mục trong không gian tên bộ nhớ đệm riêng tư được đánh khóa
  theo chính sách (policy), thế hệ (generation) và `visitKey`, tách biệt với các mục `useQuery` thông thường
  có cùng `queryKey` công khai, không bao giờ nạp sẵn dữ liệu khi mount từ một
  trình đọc sắp rời đi. Các thao tác công khai `remove`, `invalidate`, `cancelAll` và các lệnh thu hồi 401/403
  vẫn tác động tới mọi biến thể nhạy cảm đang hoạt động khớp với `queryKey` công khai đó.
- **Khử trùng lặp khi khôi phục & `refetch()`:** Khi quay lại qua `pageshow` / hiển thị lại
  / focus sẽ kích hoạt một lượt đọc mới dùng chung duy nhất cho mỗi bộ nhớ đệm, chính sách, lượt truy cập và khóa
  bất kể giá trị `staleTime`. Gọi `refetch()` sẽ rút kết quả riêng tư hiện tại
  một cách đồng bộ trên tất cả các observer đang chia sẻ và hủy bỏ mọi lượt đọc trước đó trước khi
  fetch lại (nếu làm mới thất bại, `data` bị xóa về `undefined`). Khi observer cuối cùng unmount,
  các kết quả đã hoàn tất hết hạn ngay lập tức trong khi các lượt đọc đang chạy giữ lại một
  microtask để kết nối lại với React StrictMode.

## `useMutation` — cho thao tác ghi {#usemutation--for-writes}

Thông qua proxy (`mutationFn` được cung cấp tự động;
tham số của `mutate` chính là tham số của phương thức):

```tsx
function InviteForm() {
  const users  = useService<UserService>('users');
  const invite = users.invite.useMutation({
    onSuccess:         (newUser) => toast.success(`Invited ${newUser.email}`),
    invalidateQueries: [['users', 'list']],   // exact option name
  });

  return (
    <form onSubmit={(e) => {
      e.preventDefault();
      invite.mutate(new FormData(e.currentTarget).get('email') as string);
    }}>
      <input name="email" />
      <Button disabled={invite.isLoading}>Invite</Button>
    </form>
  );
}
```

Các trường của `MutationResult`:

| Trường | Mục đích |
| ----- | ------- |
| `mutate(variables)` | Thực thi mutation dạng fire-and-forget |
| `mutateAsync(variables)` | Trả về một `Promise` chứa kết quả |
| `isLoading` | Đang chạy (**không phải** `isPending`) |
| `isIdle` / `isSuccess` / `isError` | Các cờ trạng thái |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | Kết quả, lỗi, các biến gần nhất |
| `context` | Giá trị trả về từ `onMutate` |
| `reset()` | Xóa trạng thái về lại idle |

Tùy chọn: `mutationFn` (chỉ dạng độc lập), `mutationKey`, `onMutate`,
`onSuccess(data, variables, context)`, `onError(error, variables,
context)`, `onSettled(data, error, variables, context)`, `retry`,
`retryDelay`, và `invalidateQueries: QueryKey[]` (được vô hiệu hóa khi
thành công).

### Cập nhật lạc quan {#optimistic-updates}

Bộ nhớ đệm được truy cập thông qua `client.getQueryCache()` để đọc/ghi
trực tiếp (`get` / `set`), và bản thân client cung cấp các
hàm trợ giúp `*Queries` (`cancelQueries`, `invalidateQueries`):

```tsx
const client = useNetronClient();
const cache  = client.getQueryCache();
const key    = ['users', 'getUser', userId];

const updateProfile = users.updateProfile.useMutation({
  onMutate: async (newProfile) => {
    client.cancelQueries({ queryKey: key });   // QueryFilters, not a bare key
    const previous = cache.get<User>(key);
    if (previous) cache.set(key, { ...previous, ...newProfile });
    return { previous };
  },
  onError: (_err, _newProfile, context) => {
    if (context?.previous) cache.set(key, context.previous); // rollback
  },
  onSettled: () => {
    client.invalidateQueries({ queryKey: key });
  },
});
```

## `useSubscription` — dữ liệu trực tiếp {#usesubscription--live-data}

`useSubscription` là một hook **độc lập, dựa trên sự kiện** (nó không phải
là một phương thức trên proxy dịch vụ). Đăng ký một sự kiện máy chủ có tên cụ thể
được truyền qua WebSocket:

```tsx
import { useSubscription } from '@omnitron-dev/netron-react';

function LiveOrders() {
  const { data, history, isConnected, isSubscribed, error } =
    useSubscription<Order>({
      event:  'orders.updated',
      filter: (o) => o.tier === 'pro',
      onData: (o) => console.log('new order', o.id),
    });

  return (
    <div>
      <Status connected={isConnected} />
      <OrderStream items={history} latest={data} />
    </div>
  );
}
```

`SubscriptionResult`: `data` (mục mới nhất), `history` (các mục đã nhận,
giới hạn tối đa 100), `isConnected`, `isSubscribed`, `error`,
`unsubscribe()`, `resubscribe()`, `clearHistory()`. Tùy chọn:
`event` (bắt buộc), `filter`, `transform`, `buffer` (`{ size,
timeout, strategy }`), `enabled`, `onData`, `onError`, `onConnect`,
`onDisconnect`. Trình quản lý subscription của React sẽ tự động đăng ký lại các sự kiện sau khi WebSocket kết nối lại.
Khôi phục các sự kiện bị lỡ từ con trỏ (cursor) của dịch vụ hoặc từ một bản chụp dữ liệu mới.

## `useInfiniteQuery` — phân trang {#useinfinitequery--pagination}

Hook độc lập. Cung cấp `queryKey`, một `queryFn` nhận
`pageParam` đã định kiểu, `getNextPageParam`, và `initialPageParam`:

```tsx
import { useInfiniteQuery, useNetronClient } from '@omnitron-dev/netron-react';

const client = useNetronClient();
const {
  data,
  fetchNextPage,
  hasNextPage,
  isFetchingNextPage,
  isPreviousData,
} = useInfiniteQuery<Page, NetronError, string | null>({
  queryKey:         ['feed', category],
  queryFn:          ({ pageParam, signal }) =>
                      client.invoke('feed', 'page', [category, pageParam], { signal }),
  initialPageParam: null,
  getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  maxPages:         10,            // optional cap; oldest pages drop out
  keepPreviousData: true,          // keep prior category's pages while switching
});

return (
  <>
    {data?.pages.flatMap(p => p.items).map(item => <Row key={item.id} {...item} />)}
    {hasNextPage && (
      <Button onClick={() => fetchNextPage()} disabled={isFetchingNextPage}>
        Load more
      </Button>
    )}
  </>
);
```

`InfiniteQueryResult`: `data` (`{ pages, pageParams }`),
`fetchNextPage()` / `fetchPreviousPage()`, `hasNextPage` /
`hasPreviousPage`, `isFetching` / `isFetchingNextPage` /
`isFetchingPreviousPage`, `status`, `isLoading` / `isError` /
`isSuccess`, `isPreviousData`, `refetch()`. Phần tùy chọn cũng chấp nhận
`getPreviousPageParam`, `staleTime`, `cacheTime`, `enabled`,
`retry`, `onSuccess(data)` / `onError`, cùng với `suspense`,
`useErrorBoundary` và `keepPreviousData` (ngữ nghĩa tương tự như
`useQuery`).

> Các kiểu dữ liệu cho truy vấn vô hạn (`InfiniteQueryOptions`,
> `InfiniteQueryResult`, `InfiniteData`,
> `InfiniteQueryFunctionContext`) được export từ thư mục gốc
> của gói.

## `useQueries` — đọc song song {#usequeries--parallel-reads}

Hook độc lập. Mỗi phần tử là một **cấu hình truy vấn đầy đủ** (`queryKey`
+ `queryFn`, kèm mọi tùy chọn theo từng truy vấn) — không phải dạng
`{ service, method, args }`. Tùy chọn `combine` gộp
các kết quả thành một giá trị tùy chỉnh:

```tsx
import { useQueries, useNetronClient } from '@omnitron-dev/netron-react';

const client  = useNetronClient();
const results = useQueries({
  queries: userIds.map(id => ({
    queryKey:         ['users', 'getUser', id],
    queryFn:          ({ signal }) => client.invoke('users', 'getUser', [id], { signal }),
    keepPreviousData: true,
  })),
});

const users = results.map(r => r.data).filter(Boolean);
```

Khi dùng `combine`:

```tsx
const { users, posts } = useQueries({
  queries: [
    { queryKey: ['users', 'list'], queryFn: () => client.invoke('users', 'list', []) },
    { queryKey: ['posts', 'list'], queryFn: () => client.invoke('posts', 'list', []) },
  ],
  combine: ([u, p]) => ({ users: u.data ?? [], posts: p.data ?? [] }),
});
```

Mỗi phần tử là một `QueryObserverResult<T>` (cùng cấu trúc với
`QueryResult`, bao gồm `isPreviousData`); tất cả truy vấn đều chạy
song song. `suspense`, `useErrorBoundary` và `keepPreviousData`
được áp dụng **cho từng truy vấn**.

## Suspense + ranh giới lỗi {#suspense--error-boundaries}

**Không có** hook `useSuspenseQuery`. Suspense là một **tùy chọn**
trên các hook hiện có — `suspense: true` khiến hook ném ra promise của lượt fetch
đang chạy để ranh giới `<Suspense>` gần nhất hiển thị
fallback cho đến khi dữ liệu được phân giải:

```tsx
function UserName({ id }: { id: string }) {
  const users = useService<UserService>('users');
  // With suspense, data is guaranteed defined past this line.
  const { data } = users.getUser.useQuery([id], { suspense: true });
  return <span>{data!.name}</span>;
}

<Suspense fallback={<Skeleton />}>
  <UserName id={id} />
</Suspense>
```

`useErrorBoundary` ném lại lỗi truy vấn lên ranh giới lỗi (error boundary) của React
gần nhất thay vì trả về trong `error`. Tùy chọn này nhận một giá trị
boolean hoặc hàm vị từ `(error) => boolean` để chuyển tiếp có chọn lọc:

```tsx
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => (errorStatus(err) ?? err.httpStatus ?? 0) >= 500, // escalate only server errors
});
```

Cả `suspense` và `useErrorBoundary` đều được hỗ trợ trên `useQuery`,
`useInfiniteQuery` và cho từng truy vấn trong `useQueries`. (Khi `suspense`
được bật, lỗi truy vấn tự động được chuyển tiếp lên ranh giới lỗi.)

## `useService` — proxy có định kiểu {#useservice--typed-proxy}

Điểm vào được khuyến nghị. Trả về một proxy nơi mọi phương thức đều cung cấp `.call`, `.useQuery` và `.useMutation`:

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

Kiểu dữ liệu được suy ra trực tiếp từ interface đã import — không cần đồng bộ schema, không cần sinh mã (codegen), không có sự sai lệch cấu trúc. (`useInfiniteQuery`, `useQueries` và `useSubscription` là các hook độc lập — xem các phần tương ứng của chúng.)

### Hook service tùy chỉnh {#custom-service-hook}

```tsx
import { createServiceHook } from '@omnitron-dev/netron-react';

export const useUsers = createServiceHook<UserService>('users');

function Component() {
  const users = useUsers();
  const { data } = users.getUser.useQuery([id]);
}
```

`createServiceHook(name, defaultOptions?)` là dạng curry của `useService` với tên service được cố định sẵn — hữu ích khi nhiều component cùng gọi đến một service.

## Xác thực {#authentication}

`@omnitron-dev/netron-react/auth` cung cấp auth context + các route guard. Cấu hình provider bằng một khối `config` và một hàm xử lý `onLogin` thực hiện việc đăng nhập thực tế (ví dụ: bằng cách chạy Netron auth core-task của bạn) và trả về một `AuthResult`:

```tsx
import { AuthProvider, AuthGuard, GuestGuard, useAuth }
  from '@omnitron-dev/netron-react/auth';

function App() {
  return (
    <NetronProvider client={client}>
      <AuthProvider
        config={{
          refreshEndpoint:  '/auth/refresh',  // HTTP endpoint passed to AuthenticationClient
          logoutEndpoint:   '/auth/logout',   // HTTP endpoint passed to AuthenticationClient
          storage:          'local',          // 'local' | 'session' | 'memory'
          autoRefresh:      true,
          refreshThreshold: 5 * 60_000,
        }}
        onLogin={async (credentials) =>
          client.invoke('OmnitronAuth', 'signIn', [credentials])
        }
        onAuthenticated={(user) => track('auth.login', { id: user.id })}
      >
        <Routes />
      </AuthProvider>
    </NetronProvider>
  );
}

// In components — note login/logout (not signIn/signOut):
function UserMenu() {
  const { user, isAuthenticated, login, logout } = useAuth();
  if (!isAuthenticated) return <Button onClick={() => login({ /* creds */ })}>Sign in</Button>;
  return (
    <Menu>
      <MenuItem disabled>{user?.name ?? user?.id}</MenuItem>
      <MenuItem onClick={() => logout()}>Sign out</MenuItem>
    </Menu>
  );
}
```

`useAuth()` trả về `{ isAuthenticated, user, login, logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole, hasAllRoles }`. (`useUser`, `useIsAuthenticated` và `useAuthRequired` là các selector tiện ích.) `AuthProvider` lắng nghe các sự kiện `cross-tab-sync` từ `AuthenticationClient` và trích xuất `user.roles` và `user.permissions` trực tiếp từ `AuthContext.roles` / `permissions`.

### Guard {#guards}

```tsx
// Render children only when authenticated; otherwise show `fallback`
// (and optionally redirect via `redirectTo`):
<AuthGuard fallback={<SignInPrompt />} redirectTo="/sign-in">
  <DashboardLayout />
</AuthGuard>

// Inverse — only for unauthenticated visitors:
<GuestGuard redirectTo="/">
  <SignInPage />
</GuestGuard>

// Role / permission gates:
<RoleGuard role="admin" fallback={<NotAllowed />}>
  <AdminPanel />
</RoleGuard>
<PermissionGuard permission="billing.write">
  <BillingControls />
</PermissionGuard>

// Lightweight conditional rendering:
<Show when={isAuthenticated}><AccountMenu /></Show>
<Hide when={isAuthenticated}><SignInButton /></Hide>
```

Các guard được export: `AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`.

## Hỗ trợ đa backend {#multi-backend-support}

Khi ứng dụng giao tiếp với nhiều máy chủ Netron — ví dụ: một máy chủ cho định danh, một cho media, một cho phân tích — hãy sử dụng `createMultiBackendClient` (từ **netron-browser**) + `MultiBackendProvider`:

```tsx
import { createMultiBackendClient }
  from '@omnitron-dev/netron-browser';
import { MultiBackendProvider, useBackendService }
  from '@omnitron-dev/netron-react';

// `backends` keys → path prefixes under `baseUrl`; `routing`
// maps service-name patterns to a specific backend.
const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:      { path: '/auth',      transport: 'http' },
    media:     { path: '/media',     transport: 'http' },
    analytics: { path: '/analytics', transport: 'http' },
  },
  routing: {
    patterns: [
      { pattern: 'users.',   backend: 'auth' },
      { pattern: 'objects.', backend: 'media' },
      { pattern: 'reports.', backend: 'analytics' },
    ],
  },
});

function App() {
  return (
    <MultiBackendProvider client={client}>
      <Routes />
    </MultiBackendProvider>
  );
}

// Use a specific backend:
function Component() {
  const users = useBackendService<UserService>('auth', 'users');
  const { data } = users.getUser.useQuery([id]);
}
```

`MultiBackendClientOptions` cũng chấp nhận `defaultBackend` và một khối `shared` (timeout / headers / auth áp dụng cho tất cả backend); `routing` hỗ trợ `patterns` và các map `services` tường minh.

### Các hook nhận biết backend {#backend-aware-hooks}

| Hook | Mục đích |
| ---- | ------- |
| `useBackend(name)` | Lấy backend client đã định kiểu theo tên |
| `useBackendConnectionState(name)` | Trạng thái kết nối của từng backend |
| `useBackendService(backend, service)` | Service đã định kiểu từ một backend cụ thể |
| `useBackendQuery(backend, query)` | Query đối với một backend cụ thể |
| `useBackendMutation(backend, mutation)` | Mutation đối với một backend cụ thể |
| `useAllBackendsConnected()` | `true` khi và chỉ khi tất cả backend đã kết nối |
| `useAnyBackendConnected()` | `true` khi và chỉ khi có ít nhất một backend đã kết nối |

### Các component nhận biết backend {#backend-aware-components}

Xem [render nhận biết kết nối](./multi-backend.md#connection-aware-rendering) để tham khảo ví dụ hoạt động thực tế với một backend có tên đơn lẻ, một nhóm backend bắt buộc và một cặp failover.

## Render nhận biết kết nối (một backend) {#connection-aware-rendering-single-backend}

```tsx
import { ConnectionAware, RequireConnection } from '@omnitron-dev/netron-react';

function Dashboard() {
  return (
    <ConnectionAware connecting={<Spinner />} disconnected={<OfflineBanner />}
      error={(cause, reconnect) => <Disconnected error={cause} onReconnect={reconnect} />}>
      <RequireConnection fallback={<OfflineBanner />}>
        <SensitivePage />
      </RequireConnection>
    </ConnectionAware>
  );
}
```

## Quản lý cache {#cache-management}

**Client** cung cấp các thao tác cache ở mức tổng quát; `QueryCache` (thông qua `client.getQueryCache()`) cung cấp các thao tác đọc/ghi theo từng key.

```tsx
import { useNetronClient } from '@omnitron-dev/netron-react';

function AdminControls() {
  const client = useNetronClient();

  return (
    <>
      <Button onClick={() => client.invalidateQueries({ queryKey: ['users'] })}>
        Refresh users
      </Button>
      <Button onClick={() => client.removeQueries({ queryKey: ['users'] })}>
        Clear users cache
      </Button>
      <Button onClick={() => client.clear()}>
        Clear ALL cache
      </Button>
    </>
  );
}
```

Các phương thức của client:

| Phương thức | Tác dụng |
| ------ | ------ |
| `invalidateQueries(filters?)` | Đánh dấu các query khớp điều kiện là cũ (stale); các component đang theo dõi sẽ tự động fetch lại |
| `removeQueries(filters?)` | Xóa các query khớp điều kiện khỏi cache |
| `cancelQueries(filters?)` | Hủy các query đang chạy khớp điều kiện |
| `prefetchQuery(queryKey, (signal) => ..., { staleTime? })` | Làm ấm cache mà không cần render (khử trùng lặp với request đang chạy; bỏ qua khi hàng đợi đọc đã đầy) |
| `resetQueryScope()` / `getQueryScopeRevision()` | Xóa cache của query + mutation và tăng số revision của scope để `<NetronProvider>` gắn lại các observer mà không cần kết nối lại |
| `clear()` | Xóa toàn bộ |
| `getQueryCache()` / `getMutationCache()` | Các cache bên dưới (`getQueryCache().getReadStats()` trả về các bộ đếm tổng hợp về tiếp nhận lượt đọc) |
| `getQueryState(queryKey)` | Đọc toàn bộ trạng thái của một query |
| `dehydrate()` / `hydrate(state)` | SSR (xem bên dưới) |

Các phương thức của `QueryCache` (để đọc/ghi trực tiếp trong `onMutate`):

| Phương thức | Tác dụng |
| ------ | ------ |
| `get(queryKey)` | Đọc dữ liệu trong cache mà không đăng ký theo dõi |
| `set(queryKey, data, staleTime?)` | Ghi vào cache |
| `invalidate(queryKey)` | Đánh dấu một key là cũ (stale) |
| `remove(queryKey)` | Xóa một key |
| `findAll(filters?)` | Liệt kê các query khớp điều kiện |
| `cancelAll(filters?)` | Hủy các query đang chạy khớp điều kiện |
| `subscribe(queryKey, observer, cacheTime?)` | Đăng ký theo dõi thay đổi ở mức thấp |

Bộ lọc là một đối tượng `QueryFilters` — `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }` — **không phải** là một mảng key đơn thuần. Khớp key từng phần là hành vi mặc định:

```tsx
client.invalidateQueries({ queryKey: ['users'] });                       // every users query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });            // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', id], exact: true }); // one
client.invalidateQueries({ stale: true });                               // every stale query
```

## Hỗ trợ SSR {#ssr-support}

```tsx
// On the server, after running your queries:
const dehydratedState = client.dehydrate();   // synchronous; returns DehydratedState

// Serialize `dehydratedState` into the HTML, then on the client:
const client = createNetronClient({ url });
client.hydrate(dehydratedState);               // a method call, not a config field
```

Đặt `ssr: { enabled: true, dehydrateTimeout? }` trong cấu hình client cho chế độ SSR. `useHydration()` cung cấp cờ hydration cho các component cần tránh lỗi lệch hydration (hydration mismatch) ở lần render đầu tiên. `<NetronProvider>` cũng bảo vệ quá trình hydrate `dehydratedState` trước các thay đổi query-scope xảy ra giữa lần render ban đầu và lúc chạy effect, để dữ liệu SSR cũ không bị áp dụng sau khi reset xác thực hoặc scope.

## Quản lý state {#state-management}

`netron-react` **không** đi kèm một thư viện quản lý state đa năng nào. (Một module `state/` atom chưa từng được export trước đây đã bị gỡ bỏ — không có subpath `@omnitron-dev/netron-react/state`.) Đối với UI state cục bộ, hãy dùng các primitive có sẵn của React; đối với store ở cấp ứng dụng, hãy ưu tiên `createPrismStore` / `createPersistedStore` của Prism từ `@omnitron-dev/prism/state` (lưu trữ bền vững có nhận biết phiên bản). Server state thuộc về query cache, không phải một store riêng biệt.

## Devtools {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **Đã dựng khung, chưa render.** `NetronDevtools` hiện tại chỉ là một placeholder render `null` (phần triển khai đầy đủ cho panel đang chờ hoàn thiện). Subpath `/devtools` cũng export các hàm trợ giúp ghi log (`setLogger`, `getLogger`, `setLogLevel`, `log`) và kiểu `DevToolsConfig`. Chưa nên phụ thuộc vào một panel devtools trực quan ở thời điểm hiện tại.

## Kiểm thử {#testing}

`@omnitron-dev/netron-react/test` đi kèm một test provider chạy trên bộ nhớ + các hàm trợ giúp mock (không cần WebSocket / fetch thật):

```tsx
import { TestNetronProvider } from '@omnitron-dev/netron-react/test';
import { render, screen } from '@testing-library/react';

render(
  <TestNetronProvider
    testConfig={{
      mocks: [
        { service: 'users', method: 'getUser', response: { id: '1', email: 'a@b.c' } },
        { service: 'users', method: 'deleteUser', error: new Error('forbidden') },
      ],
      defaultDelay: 0,
    }}
  >
    <UserCard userId="1" />
  </TestNetronProvider>
);

await screen.findByText('a@b.c');
```

`TestNetronProvider` nhận `testConfig` (từ đó nó tạo một client) hoặc một `client` do bạn tự tạo bằng `createTestClient` — không có prop `services`. Các mock được khớp theo cặp `service.method` và trả về một `response` **tĩnh** hoặc ném ra `error`; `delay` áp dụng cho từng mock, còn `defaultDelay` là giá trị dự phòng. Không có dạng hàm theo từng lần gọi, nên một mock có kết quả phụ thuộc vào tham số truyền vào cần được đặt trong client tự dựng thay vì ở đây.

`createMockService<T>(implementations)` là một công cụ riêng biệt và nhận **một** tham số — đối tượng chứa các triển khai phương thức, có thể mang tính động. Nó trả về một đối tượng stub thuần để truyền vào nơi cần một instance của service; nó không đăng ký gì với provider.

Đối với hook, `createWrapper(client?, testConfig?)` trả về một wrapper cho `renderHook` bao quanh cùng provider đó.

Các thành phần khác cũng được export: `createTestClient`, các hàm trợ giúp query `waitForQuery` / `createQueryKey`, các hàm trợ giúp assertion `expectLoading` / `expectSuccess` / `expectError`, và các tiện ích timer `advanceTimersAndFlush` / `nextTick`.

## Các subpath {#subpaths}

Gói này export chính xác các entry point sau:

| Subpath | Nội dung |
| ------- | -------- |
| `@omnitron-dev/netron-react` | Root — client, provider, tất cả các hook (`useSensitiveQuery`, `SensitiveQueryOptions`), các lớp cache (`QueryCapacityError`, `QueryLimits`), đa backend, các context hook |
| `@omnitron-dev/netron-react/hooks` | Các hook tách riêng (`useQuery`, `useSensitiveQuery`, `useMutation`, …) |
| `@omnitron-dev/netron-react/cache` | `QueryCache`, `MutationCache`, `SubscriptionManager`, `QueryCapacityError`, `QueryLimits`, các tiện ích key |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`, `useAuth`, các guard (`AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`) |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools` (placeholder) + các hàm trợ giúp ghi log |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`, `createMockService`, các tiện ích kiểm thử |

`NetronReactClient`, `MultiBackendProvider`, các hook đa backend và `useService` đều nằm ở entry **root** — không có subpath `/core`, `/service`, `/multi-backend` hay `/state`.

## Thực hành tốt nhất {#best-practices}

- **Ưu tiên `useService` hơn `useQuery` thuần.** Kiểu dữ liệu được truyền trực tiếp từ interface; việc refactor sẽ an toàn.
- **Một client cho mỗi backend.** Coi chúng như các singleton tồn tại lâu dài — tạo lại khi render sẽ phá hủy cache và kết nối.
- **Invalidate với bộ lọc rộng nhất hợp lý.** Các mutation ảnh hưởng đến nhiều view nên gọi `invalidateQueries({ queryKey })` ở tiền tố chung rộng nhất.
- **Dùng `select` để trích xuất phần dữ liệu cần thiết.** Giảm số lần re-render khi chỉ một phần của `data` thay đổi.
- **`keepPreviousData`** cho phân trang/lọc để UI không bị nhấp nháy trống giữa các key.
- **Optimistic update** để phản hồi nhanh; rollback trong `onError`; invalidate trong `onSettled`.
- **`enabled: false`** cho các query có điều kiện — tốt hơn việc return sớm khỏi component (giữ nguyên cache + thứ tự hook).

## Các anti-pattern cần tránh {#anti-patterns}

- **Gọi `useQuery` bên trong vòng lặp/câu lệnh điều kiện.** Vi phạm quy tắc của React hook — hãy dùng `useQueries` cho một tập động.
- **Lưu kết quả query vào state của component.** Phá vỡ khả năng chia sẻ cache; hãy đọc từ cache thay vào đó.
- **Tìm dùng hook `useSuspenseQuery`.** Hook này không tồn tại — hãy truyền `suspense: true` vào `useQuery`.
- **Truyền một mảng key đơn thuần vào `invalidateQueries`.** Phương thức này nhận một đối tượng `QueryFilters`: `{ queryKey: [...] }`.
- **Tự triển khai retry chồng lên cơ chế retry của provider.** Retry nhân đôi sẽ khuếch đại tải khi xảy ra lỗi.
- **Mount `<MultiBackendProvider>` theo từng route.** Đây là state cấp ứng dụng — chỉ mount một lần ở root.
- **Dùng polling thay cho `useSubscription`** khi máy chủ có phát sự kiện. Subscription tiết kiệm chi phí hơn và phản hồi nhanh hơn.

## Xem thêm {#see-also}

- [netron-browser](./browser.md) — lớp transport bên dưới
- [Caching](./caching.md) — cơ chế bên trong của cache + invalidation
- [SSR](./ssr.md) — render phía server + hydration
- [Kiểm thử](./testing.md) — test provider + mock
- [Đa backend](./multi-backend.md) — định tuyến nhiều máy chủ
- [Prism](../prism/index.md) — các UI component kết hợp với các hook này
- [Tổng quan Frontend](../overview.md) — bức tranh tổng thể ba gói
