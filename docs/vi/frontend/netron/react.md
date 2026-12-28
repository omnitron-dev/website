---
sidebar_position: 4
id: "vi/frontend/netron/react"
slug: "/vi/docs/frontend/netron/react"
title: "Thư viện netron-react"
description: "Thư viện React chuẩn production cho Netron RPC — các hook an toàn kiểu dữ liệu, hỗ trợ đa backend và xác thực."
locale: "vi"
canonicalId: "frontend/netron/react"
canonicalSha256: "03f0acc9acf86184"
---

# Thư viện netron-react {#netron-react}

`@omnitron-dev/netron-react` là **lớp React tùy chọn** được xây dựng
trên nền tảng [netron-browser](./browser.md). Gói này cung cấp các
binding cho React 18+ / 19: các hook an toàn kiểu dữ liệu cho query,
mutation, subscription, infinite query; bộ nhớ đệm query + mutation;
hỗ trợ đa backend; hệ thống xác thực kèm route guard; và khung
devtools.

> **Chỉ cài đặt nếu frontend của bạn sử dụng React.** Đối với Vue /
> Svelte / Solid / Angular / Lit / vanilla JS — hãy sử dụng trực tiếp
> [`netron-browser`](./browser.md) và bọc các lời gọi bằng cơ chế
> reactive của framework bạn đang dùng.
>
> **Đừng nhầm lẫn với Netron phía server** tại
> `@omnitron-dev/titan/netron` — đó là một phần của framework Titan.
> Gói này kết nối tới server thông qua `netron-browser`.

Trong ứng dụng React Server Component, hãy khởi tạo Netron client bên
trong client component render provider. Các entry point gốc, hook, xác
thực và kiểm thử React đều giữ nguyên directive client trong gói đã xuất
bản. Mã phía server có thể import trực tiếp
`@omnitron-dev/netron-react/cache`, và các consumer CommonJS sẽ phân
giải cùng một tập export `@omnitron-dev/netron-protocol` (`TitanError`,
`ErrorCode`, `isRetryableError`) như các consumer ESM.

Đã được kiểm chứng đối chiếu với `packages/netron-react/src/` (tầng dữ
liệu đồng bộ trên cả ba query hook; không phụ thuộc thư viện
data-fetching bên ngoài).

```bash
pnpm add @omnitron-dev/netron-react @omnitron-dev/netron-browser
```

`netron-browser` là một peer dependency — hãy cài đặt cả hai gói.

## Thiết lập Provider {#provider}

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
trả về cùng một React client. Hãy dùng `'websocket'` cho endpoint có
trình lắng nghe WebSocket của Netron. Giá trị mặc định `'auto'` (chỉ có
trên React) sẽ khởi tạo HTTP trên server. Trong trình duyệt, nó phải hoàn
tất bắt tay WebSocket trước khi khởi tạo HTTP. Xem
[lựa chọn transport](./transports.md#react-transport-selection).

> Tên các trường cấu hình phải chính xác: dùng `cacheTime` (không phải
> `gcTime`), và `retry` nhận một số nguyên thông thường **hoặc** một
> đối tượng `RetryConfig` (`{ attempts, initialDelay?, maxDelay?,
> backoff?, retryCondition? }`) — không có `maxAttempts`. `defaults` là
> một đối tượng phẳng, không phải `{ queryOptions: … }`.

## Tổng quan về các hook {#hooks-at-a-glance}

| Hook | Dạng | Mục đích |
| ---- | ---- | ------- |
| `useQuery` | độc lập hoặc proxy | Lấy dữ liệu có bộ nhớ đệm từ một phương thức dịch vụ |
| `useMutation` | độc lập hoặc proxy | Lời gọi thay đổi dữ liệu kèm vô hiệu hóa cache + cập nhật lạc quan |
| `useInfiniteQuery` | độc lập | Các truy vấn phân trang / dựa trên con trỏ (cursor) |
| `useQueries` | độc lập | Các truy vấn song song — gọi nhiều truy vấn cùng lúc, tùy chọn `combine` |
| `useSubscription` | độc lập | Đăng ký sự kiện trực tiếp đồng bộ với state của React |
| `useService` | — | Proxy dịch vụ định kiểu sẵn với `.call` / `.useQuery` / `.useMutation` cho từng phương thức |
| `createServiceHook` | — | Phiên bản `useService` được curry sẵn với tên dịch vụ |

Cùng các hook ngữ cảnh (context hook):

| Hook | Mục đích |
| ---- | ------- |
| `useNetronClient` / `useNetronClientSafe` | Truy cập trực tiếp client thô từ context |
| `useNetronConnection` | Trạng thái kết nối reactive |
| `useDefaults` | Đọc các giá trị mặc định ở cấp provider |
| `useHydration` | Trạng thái hydration SSR |

> **Proxy so với độc lập.** Proxy `useService` cung cấp `.call`,
> `.useQuery` và `.useMutation` trên từng phương thức.
> `useInfiniteQuery`, `useQueries` và `useSubscription` là các **hook
> độc lập** — chúng không phải là phương thức trên proxy. Hãy gọi trực
> tiếp chúng và tự tạo `queryKey` / `queryFn` (hoặc `event`).

## `useQuery` — công cụ chủ lực {#usequery--the-workhorse}

Thông qua proxy định kiểu sẵn (khuyên dùng — truyền vào mảng tham số
theo vị trí, các tùy chọn lược bỏ `queryKey`/`queryFn` vì proxy tự cung
cấp chúng):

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

Giá trị nhận lại (`QueryResult<T>`):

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

Số lần thử lại mặc định là 3 lần và bị giới hạn cứng ở `MAX_RETRIES = 10`.
Quá trình thử lại dừng ngay lập tức khi gặp lỗi không thể thử lại
(`retryable === false`, bao gồm `QueryCapacityError`), lỗi hủy/abort,
lỗi xác thực, hoặc các mã trạng thái HTTP không thể thử lại (ngoại trừ
`ErrorCode.TOO_EARLY` và các mã có thể thử lại). Khi server trả về
khoảng thời gian chờ thử lại (`retryAfterMs` hoặc `details.retryAfter`),
độ trễ thử lại sẽ lấy giá trị lớn hơn giữa độ trễ backoff và khoảng
thời gian của server, đồng thời từ chối ngay nếu thời gian chờ cần thiết
vượt quá `maxDelay` hoặc giới hạn timer (`2_147_483_647` ms). Polling
theo chu kỳ sẽ bỏ qua các key đang được fetch và tạm dừng khi tab bị ẩn
trừ khi đặt `refetchIntervalInBackground: true`.

### Khóa bộ nhớ đệm (Cache key) {#cache-key}

Ở dạng proxy, khóa có dạng `[service, method, ...args]`. Hai component
gọi cùng một truy vấn sẽ dùng chung dữ liệu; một lần vô hiệu hóa cache
sẽ làm mới cả hai. Ở dạng độc lập, bạn tự cung cấp `queryKey` trực tiếp.

### `keepPreviousData` {#keeppreviousdata}

Khi `queryKey` thay đổi (phân trang, lọc, chuyển lựa chọn), tùy chọn này
giữ lại dữ liệu của khóa trước đó trong khi khóa mới đang tải thay vì
xóa trắng về trạng thái đang tải. Lần render giữ dữ liệu cũ được đánh
dấu bằng `isPreviousData: true`:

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

`isPreviousData` quay về `false` ngay khi khóa mới hoàn tất. Được hỗ trợ
trên `useQuery`, `useInfiniteQuery` và từng truy vấn trong `useQueries`.
Hãy tắt `keepPreviousData` khi chuyển qua ranh giới tài khoản hoặc quyền
hạn để bản chụp dữ liệu của chủ thể trước đó không bị hiển thị trong lúc
tải giao diện chưa được cấp quyền (xem [Bộ nhớ đệm — ranh giới tài khoản và quyền hạn](./caching.md#account-and-permission-boundaries)).

## `useMutation` — dành cho thao tác ghi {#usemutation--for-writes}

Thông qua proxy (`mutationFn` được cung cấp tự động; tham số của
`mutate` chính là tham số của phương thức):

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
| ------ | ------- |
| `mutate(variables)` | Thực thi mutation dạng fire-and-forget |
| `mutateAsync(variables)` | Trả về một `Promise` chứa kết quả |
| `isLoading` | Đang chạy (**không** phải `isPending`) |
| `isIdle` / `isSuccess` / `isError` | Các cờ trạng thái |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | Kết quả, lỗi, các biến truyền vào gần nhất |
| `context` | Giá trị trả về từ `onMutate` |
| `reset()` | Xóa trạng thái để quay về idle |

Các tùy chọn: `mutationFn` (chỉ dạng độc lập), `mutationKey`,
`onMutate`, `onSuccess(data, variables, context)`, `onError(error,
variables, context)`, `onSettled(data, error, variables, context)`,
`retry`, `retryDelay`, và `invalidateQueries: QueryKey[]` (được vô hiệu
hóa khi thành công).

### Cập nhật lạc quan (Optimistic updates) {#optimistic-updates}

Bộ nhớ đệm được truy cập qua `client.getQueryCache()` để đọc/ghi trực
tiếp (`get` / `set`), và bản thân client cung cấp các hàm trợ giúp
`*Queries` (`cancelQueries`, `invalidateQueries`):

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

## `useSubscription` — dữ liệu thời gian thực {#usesubscription--live-data}

`useSubscription` là một hook **độc lập, dựa trên sự kiện** (nó không
phải là phương thức trên service proxy). Đăng ký lắng nghe một sự kiện
đặt tên từ server được truyền qua WebSocket:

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

`SubscriptionResult`: `data` (mục mới nhất), `history` (các mục đã
nhận, giới hạn tối đa 100), `isConnected`, `isSubscribed`, `error`,
`unsubscribe()`, `resubscribe()`, `clearHistory()`. Các tùy chọn: `event`
(bắt buộc), `filter`, `transform`, `buffer` (`{ size, timeout, strategy
}`), `enabled`, `onData`, `onError`, `onConnect`, `onDisconnect`. Trình
quản lý subscription của React tự động đăng ký lại các sự kiện sau khi
WebSocket kết nối lại. Khôi phục các sự kiện bị lỡ từ cursor của dịch
vụ hoặc từ một snapshot mới.

## `useInfiniteQuery` — phân trang {#useinfinitequery--pagination}

Hook độc lập. Cung cấp `queryKey`, một `queryFn` nhận `pageParam` đã
được định kiểu, `getNextPageParam`, và `initialPageParam`:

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
`isSuccess`, `isPreviousData`, `refetch()`. Các tùy chọn cũng chấp nhận
`getPreviousPageParam`, `staleTime`, `cacheTime`, `enabled`, `retry`,
`onSuccess(data)` / `onError`, cùng với `suspense`, `useErrorBoundary`
và `keepPreviousData` (ngữ nghĩa giống như `useQuery`).

> Các kiểu dữ liệu cho infinite-query (`InfiniteQueryOptions`,
> `InfiniteQueryResult`, `InfiniteData`,
> `InfiniteQueryFunctionContext`) được export từ gốc của gói.

## `useQueries` — đọc dữ liệu song song {#usequeries--parallel-reads}

Hook độc lập. Mỗi phần tử là một **cấu hình query đầy đủ** (`queryKey` +
`queryFn`, cộng với bất kỳ tùy chọn riêng cho từng query) — không phải
dạng `{ service, method, args }`. Tùy chọn `combine` gom các kết quả
thành một giá trị tùy chỉnh:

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

Khi sử dụng `combine`:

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
`QueryResult`, bao gồm `isPreviousData`); tất cả các truy vấn đều chạy
song song. `suspense`, `useErrorBoundary` và `keepPreviousData` được áp
dụng **theo từng truy vấn**.

## Suspense và error boundary {#suspense--error-boundaries}

**Không** có hook `useSuspenseQuery`. Suspense là một **tùy chọn** trên
các hook hiện có — `suspense: true` khiến hook ném ra promise fetch đang
chạy để boundary `<Suspense>` gần nhất hiển thị fallback cho đến khi dữ
liệu được phân giải:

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

`useErrorBoundary` ném lại lỗi truy vấn lên React error boundary gần nhất
thay vì trả lỗi trong `error`. Tùy chọn này nhận một boolean hoặc một
hàm điều kiện `(error) => boolean` để leo thang lỗi có chọn lọc:

```tsx
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => (errorStatus(err) ?? err.httpStatus ?? 0) >= 500, // escalate only server errors
});
```

Cả `suspense` và `useErrorBoundary` đều được hỗ trợ trên `useQuery`,
`useInfiniteQuery` và từng truy vấn trong `useQueries`. (Khi bật
`suspense`, lỗi truy vấn sẽ tự động leo thang lên error boundary.)

## `useService` — proxy định kiểu sẵn {#useservice--typed-proxy}

Điểm khởi đầu được khuyên dùng. Trả về một proxy trong đó mỗi phương
thức đều cung cấp `.call`, `.useQuery` và `.useMutation`:

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

Kiểu dữ liệu được suy xuất trực tiếp từ interface đã import — không cần
đồng bộ schema, không cần sinh mã nguồn (codegen), không lệch kiểu dữ
liệu. (`useInfiniteQuery`, `useQueries` và `useSubscription` là các hook
độc lập — xem các phần tương ứng của chúng.)

### Hook dịch vụ tùy chỉnh {#custom-service-hook}

```tsx
import { createServiceHook } from '@omnitron-dev/netron-react';

export const useUsers = createServiceHook<UserService>('users');

function Component() {
  const users = useUsers();
  const { data } = users.getUser.useQuery([id]);
}
```

`createServiceHook(name, defaultOptions?)` là phiên bản `useService`
được curry sẵn với tên dịch vụ — hữu ích khi nhiều component cùng gọi
tới một dịch vụ.

## Xác thực {#authentication}

`@omnitron-dev/netron-react/auth` cung cấp auth context + các route
guard. Cấu hình provider với khối `config` và hàm xử lý `onLogin` thực
hiện đăng nhập thực tế (ví dụ bằng cách chạy core-task xác thực Netron
của bạn) và trả về một `AuthResult`:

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

`useAuth()` trả về `{ isAuthenticated, user, login, logout, refresh,
getAuthHeaders, hasRole, hasPermission, hasAnyRole, hasAllRoles }`.
(`useUser`, `useIsAuthenticated` và `useAuthRequired` là các selector
tiện ích.) `AuthProvider` lắng nghe các sự kiện `cross-tab-sync` từ
`AuthenticationClient` và trích xuất trực tiếp `user.roles` và
`user.permissions` từ `AuthContext.roles` / `permissions`.

### Các Guard bảo vệ route {#guards}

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

Các guard được export: `AuthGuard`, `GuestGuard`, `RoleGuard`,
`PermissionGuard`, `Show`, `Hide`.

## Hỗ trợ đa backend {#multi-backend-support}

Khi ứng dụng giao tiếp với nhiều Netron server — ví dụ: một cho định
danh, một cho media, một cho phân tích — hãy sử dụng
`createMultiBackendClient` (từ **netron-browser**) +
`MultiBackendProvider`:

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

`MultiBackendClientOptions` cũng chấp nhận `defaultBackend` và một khối
`shared` (timeout / headers / auth áp dụng cho tất cả backend); `routing`
hỗ trợ `patterns` và các bản đồ `services` tường minh.

### Các hook nhận biết backend {#backend-aware-hooks}

| Hook | Mục đích |
| ---- | ------- |
| `useBackend(name)` | Lấy backend client đã định kiểu theo tên |
| `useBackendConnectionState(name)` | Trạng thái kết nối theo từng backend |
| `useBackendService(backend, service)` | Dịch vụ đã định kiểu từ một backend cụ thể |
| `useBackendQuery(backend, query)` | Truy vấn nhắm tới một backend cụ thể |
| `useBackendMutation(backend, mutation)` | Mutation nhắm tới một backend cụ thể |
| `useAllBackendsConnected()` | Trả về true khi và chỉ khi tất cả backend đã kết nối |
| `useAnyBackendConnected()` | Trả về true khi có ít nhất một backend đã kết nối |

### Các component nhận biết backend {#backend-aware-components}

Xem [render nhận biết kết nối](./multi-backend.md#connection-aware-rendering)
để tham khảo ví dụ hoạt động với một backend có tên đơn lẻ, một nhóm
backend bắt buộc và một cặp chuyển đổi dự phòng (failover).

## Render theo trạng thái kết nối (một backend) {#connection-aware-rendering-single-backend}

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
| `invalidateQueries(filters?)` | Đánh dấu các query khớp điều kiện là stale; các component đang đăng ký theo dõi sẽ tự động refetch |
| `removeQueries(filters?)` | Xóa các query khớp điều kiện khỏi cache |
| `cancelQueries(filters?)` | Hủy các query đang chạy (in-flight) khớp điều kiện |
| `prefetchQuery(queryKey, (signal) => ..., { staleTime? })` | Nạp trước vào cache mà không cần render (gộp trùng lặp với request đang chạy; bỏ qua khi hàng đợi đọc đã đầy) |
| `resetQueryScope()` / `getQueryScopeRevision()` | Xóa cache query + mutation và tăng scope revision để `<NetronProvider>` mount lại các observer mà không cần kết nối lại |
| `clear()` | Xóa toàn bộ dữ liệu cache |
| `getQueryCache()` / `getMutationCache()` | Các cache bên dưới (`getQueryCache().getReadStats()` trả về bộ đếm tổng hợp cho quyền tiếp nhận đọc) |
| `getQueryState(queryKey)` | Đọc toàn bộ trạng thái của một query |
| `dehydrate()` / `hydrate(state)` | SSR (xem bên dưới) |

Các phương thức của `QueryCache` (dùng để đọc/ghi trực tiếp trong `onMutate`):

| Phương thức | Tác dụng |
| ------ | ------ |
| `get(queryKey)` | Đọc dữ liệu trong cache mà không đăng ký theo dõi |
| `set(queryKey, data, staleTime?)` | Ghi dữ liệu vào cache |
| `invalidate(queryKey)` | Đánh dấu một key là stale |
| `remove(queryKey)` | Xóa một key |
| `findAll(filters?)` | Liệt kê các query khớp điều kiện |
| `cancelAll(filters?)` | Hủy các query đang chạy khớp điều kiện |
| `subscribe(queryKey, observer, cacheTime?)` | Đăng ký theo dõi thay đổi ở tầng thấp |

Bộ lọc là một đối tượng `QueryFilters` — `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }` — **không phải** một mảng key trần. Khớp key theo tiền tố (partial key matching) là hành vi mặc định:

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

Đặt `ssr: { enabled: true, dehydrateTimeout? }` trong cấu hình client để bật chế độ SSR. `useHydration()` cung cấp cờ trạng thái hydration cho các component cần tránh lỗi hydration mismatch ở lần render đầu tiên. `<NetronProvider>` cũng bảo vệ quá trình hydrate `dehydratedState` trước các thay đổi query-scope xảy ra giữa lần render ban đầu và lúc chạy effect, nhờ đó dữ liệu SSR cũ sẽ không bị áp dụng sau khi reset xác thực hoặc scope.

## Quản lý state {#state-management}

`netron-react` **không** đi kèm thư viện quản lý state đa năng. (Một module atom `state/` nội bộ trước đây đã bị loại bỏ — không có subpath `@omnitron-dev/netron-react/state`.) Đối với UI state cục bộ, hãy sử dụng các primitive sẵn có của React; đối với store cấp ứng dụng, nên ưu tiên dùng `createPrismStore` / `createPersistedStore` của Prism từ `@omnitron-dev/prism/state` (hỗ trợ lưu trữ có nhận biết phiên bản). Server state thuộc về query cache, không phải một store riêng biệt.

## Devtools {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **Đã dựng khung, chưa hiển thị giao diện.** `NetronDevtools` hiện tại là một placeholder trả về `null` (phần triển khai panel đầy đủ đang chờ hoàn thiện). Subpath `/devtools` cũng export các helper ghi log (`setLogger`, `getLogger`, `setLogLevel`, `log`) và kiểu `DevToolsConfig`. Hiện chưa nên phụ thuộc vào bảng devtools trực quan.

## Kiểm thử {#testing}

`@omnitron-dev/netron-react/test` cung cấp sẵn một test provider trong bộ nhớ cùng các helper mock (không sử dụng WebSocket / fetch thật):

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

`TestNetronProvider` nhận `testConfig` (từ đó tự tạo một client) hoặc một `client` do bạn tự khởi tạo bằng `createTestClient` — không có prop `services`. Các mock được khớp theo cặp `service.method` và trả về một `response` **tĩnh** hoặc ném ra `error`; `delay` được cấu hình theo từng mock, còn `defaultDelay` là giá trị dự phòng. Không có dạng hàm theo từng lần gọi, vì vậy nếu một mock cần trả lời phụ thuộc vào tham số đầu vào thì nên đặt trong client tự dựng thay vì tại đây.

`createMockService<T>(implementations)` là một công cụ riêng và chỉ nhận **một** tham số — đối tượng chứa phần triển khai các phương thức, có thể mang tính động. Hàm trả về một stub object thuần túy để truyền vào những nơi cần một instance của service; nó không đăng ký bất kỳ thứ gì với provider.

Đối với các hook, `createWrapper(client?, testConfig?)` trả về một wrapper cho `renderHook` bọc quanh chính provider đó.

Ngoài ra còn export: `createTestClient`, các helper cho query `waitForQuery` / `createQueryKey`, các helper kiểm chứng `expectLoading` / `expectSuccess` / `expectError`, và các tiện ích timer `advanceTimersAndFlush` / `nextTick`.

## Các subpath {#subpaths}

Package cung cấp chính xác các entry point sau:

| Subpath | Nội dung |
| ------- | -------- |
| `@omnitron-dev/netron-react` | Root — client, provider, toàn bộ các hook, các lớp cache (`QueryCapacityError`, `QueryLimits`), multi-backend, các context hook |
| `@omnitron-dev/netron-react/hooks` | Các hook tách biệt (`useQuery`, `useMutation`, …) |
| `@omnitron-dev/netron-react/cache` | `QueryCache`, `MutationCache`, `SubscriptionManager`, `QueryCapacityError`, `QueryLimits`, các tiện ích xử lý key |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`, `useAuth`, các guard (`AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`) |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools` (placeholder) + các helper ghi log |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`, `createMockService`, các tiện ích kiểm thử |

`NetronReactClient`, `MultiBackendProvider`, các hook multi-backend và `useService` đều nằm trên entry **root** — không có subpath `/core`, `/service`, `/multi-backend` hay `/state`.

## Thực hành tốt nhất {#best-practices}

- **Ưu tiên `useService` thay cho `useQuery` thuần.** Kiểu dữ liệu được suy xuất trực tiếp từ interface; việc refactor sẽ an toàn hơn.
- **Một client cho mỗi backend.** Hãy coi chúng như các singleton tồn tại lâu dài — tạo lại trong lúc render sẽ phá hủy cache và kết nối.
- **Invalidate với bộ lọc rộng nhất hợp lý.** Các mutation ảnh hưởng đến nhiều giao diện nên gọi `invalidateQueries({ queryKey })` ở tiền tố chung rộng nhất.
- **Dùng `select` để trích xuất từng phần dữ liệu.** Giảm số lần re-render khi chỉ một phần của `data` thay đổi.
- **`keepPreviousData`** cho phân trang/lọc dữ liệu để UI không bị nháy trống giữa các key.
- **Cập nhật lạc quan (Optimistic updates)** để phản hồi nhanh; rollback trong `onError`; invalidate trong `onSettled`.
- **`enabled: false`** cho các query có điều kiện — tốt hơn việc return sớm khỏi component (giữ nguyên cache + thứ tự hook).

## Những lỗi cần tránh {#anti-patterns}

- **Gọi `useQuery` bên trong vòng lặp/câu lệnh điều kiện.** Vi phạm quy tắc React hooks — hãy dùng `useQueries` cho một tập hợp động.
- **Lưu kết quả query vào state của component.** Làm mất tác dụng chia sẻ cache; thay vào đó hãy đọc trực tiếp từ cache.
- **Tìm kiếm hook `useSuspenseQuery`.** Hook này không tồn tại — hãy truyền `suspense: true` vào `useQuery`.
- **Truyền một mảng key trần vào `invalidateQueries`.** Hàm này nhận một đối tượng `QueryFilters`: `{ queryKey: [...] }`.
- **Tự viết cơ chế retry chồng lên retry của provider.** Việc thử lại hai lớp sẽ khuếch đại tải khi xảy ra lỗi.
- **Mount `<MultiBackendProvider>` theo từng route.** Đây là state cấp ứng dụng — chỉ mount một lần ở cấp root.
- **Dùng polling thay cho `useSubscription`** khi server có phát sự kiện. Subscription tiết kiệm tài nguyên hơn và phản hồi tức thì hơn.

## Xem thêm {#see-also}

- [netron-browser](./browser.md) — tầng transport bên dưới
- [Caching](./caching.md) — cơ chế bên trong của cache + invalidation
- [SSR](./ssr.md) — render phía server + hydration
- [Kiểm thử](./testing.md) — test provider + các công cụ mock
- [Multi-backend](./multi-backend.md) — định tuyến đa server
- [Prism](../prism/index.md) — các UI component kết hợp cùng những hook này
- [Tổng quan Frontend](../overview.md) — bức tranh tổng thể gồm ba package
