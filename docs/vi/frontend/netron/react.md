---
sidebar_position: 4
id: "vi/frontend/netron/react"
slug: "/vi/docs/frontend/netron/react"
title: "Thư viện netron-react"
description: "React bindings chuẩn production cho Netron RPC — các hook type-safe, hỗ trợ đa backend và xác thực."
locale: "vi"
canonicalId: "frontend/netron/react"
canonicalSha256: "22a15d53de67f7b4"
---

# Thư viện netron-react {#netron-react}

`@omnitron-dev/netron-react` là **lớp React tùy chọn** được xây dựng phía trên [netron-browser](./browser.md). Gói này cung cấp các binding cho React 18+ / 19: các hook type-safe cho query, mutation, subscription, infinite query; bộ cache cho query + mutation; hỗ trợ đa backend; hệ thống xác thực kèm các route guard; và khung devtools.

> **Chỉ cài đặt nếu frontend của bạn sử dụng React.** Với Vue / Svelte / Solid / Angular / Lit / vanilla JS — hãy dùng trực tiếp [`netron-browser`](./browser.md) và bọc các lời gọi bằng các primitive reactive của framework đó.
>
> **Đừng nhầm lẫn với Netron phía server** tại `@omnitron-dev/titan/netron` — đó là một phần của framework Titan. Gói này giao tiếp với server thông qua `netron-browser`.

Trong ứng dụng React Server Component, hãy tạo Netron client bên trong client component nơi render provider. Các entry point gốc, hook, xác thực và test React đều giữ nguyên directive client trong gói đã phát hành. Mã phía server có thể import trực tiếp `@omnitron-dev/netron-react/cache`.

Đã được xác minh dựa trên `packages/netron-react/src/` (tầng dữ liệu đồng nhất trên cả ba query hook; không phụ thuộc vào thư viện data-fetching bên ngoài).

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

`new NetronReactClient(config)` và hàm factory `createNetronClient(config)` đều trả về cùng một React client. Hãy sử dụng `'websocket'` cho endpoint có bộ lắng nghe Netron WebSocket. Giá trị mặc định `'auto'` dành riêng cho React sẽ khởi tạo HTTP trên server. Trong trình duyệt, nó phải hoàn tất quá trình bắt tay WebSocket trước khi khởi tạo HTTP. Xem thêm tại [lựa chọn transport](./transports.md#react-transport-selection).

> Tên các trường cấu hình phải chính xác: dùng `cacheTime` (không phải `gcTime`), và `retry` nhận một số nguyên thuần **hoặc** một đối tượng `RetryConfig` (`{ attempts, initialDelay?, maxDelay?, backoff?, retryCondition? }`) — không có trường `maxAttempts`. `defaults` là một đối tượng phẳng, không phải `{ queryOptions: … }`.

## Tổng quan các hook {#hooks-at-a-glance}

| Hook | Dạng sử dụng | Mục đích |
| ---- | ------------ | -------- |
| `useQuery` | độc lập hoặc qua proxy | Lấy dữ liệu có cache từ một phương thức của service |
| `useMutation` | độc lập hoặc qua proxy | Lời gọi thay đổi dữ liệu kèm invalidation + cập nhật lạc quan |
| `useInfiniteQuery` | độc lập | Truy vấn phân trang / dựa trên con trỏ (cursor) |
| `useQueries` | độc lập | Truy vấn song song — nhiều truy vấn cùng lúc, tùy chọn `combine` |
| `useSubscription` | độc lập | Đăng ký sự kiện trực tiếp đồng bộ với state của React |
| `useService` | — | Service proxy định kiểu với `.call` / `.useQuery` / `.useMutation` cho từng phương thức |
| `createServiceHook` | — | `useService` được curry sẵn với một tên service |

Cùng với các context hook:

| Hook | Mục đích |
| ---- | -------- |
| `useNetronClient` / `useNetronClientSafe` | Truy cập raw client từ context |
| `useNetronConnection` | Trạng thái kết nối reactive |
| `useDefaults` | Đọc các cấu hình mặc định ở cấp provider |
| `useHydration` | Trạng thái SSR hydration |

> **Dạng proxy so với dạng độc lập.** Proxy `useService` cung cấp `.call`, `.useQuery` và `.useMutation` cho mỗi phương thức. `useInfiniteQuery`, `useQueries` và `useSubscription` là các **hook độc lập** — chúng không phải là phương thức trên proxy. Hãy gọi trực tiếp chúng và tự xây dựng `queryKey` / `queryFn` (hoặc `event`).

## `useQuery` — hook cốt lõi {#usequery--the-workhorse}

Thông qua proxy định kiểu (được khuyến nghị — truyền mảng đối số theo vị trí, các tùy chọn bỏ qua `queryKey`/`queryFn` vì proxy tự cung cấp chúng):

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

### Tùy chọn query {#query-options}

```tsx
users.getUser.useQuery([userId], {
  enabled:              userId != null,
  staleTime:            30_000,
  cacheTime:            5 * 60_000,
  refetchOnWindowFocus: true,
  refetchOnReconnect:   true,
  refetchInterval:      60_000,          // number | false
  retry:                3,               // number | boolean | RetryConfig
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

### Khóa cache {#cache-key}

Ở dạng proxy, khóa có dạng `[service, method, ...args]`. Hai component gọi cùng một query sẽ chia sẻ dữ liệu; một lần invalidate sẽ làm mới cả hai. Ở dạng độc lập, bạn cung cấp trực tiếp `queryKey`.

### `keepPreviousData` {#keeppreviousdata}

Khi `queryKey` thay đổi (phân trang, lọc, chuyển lựa chọn), hãy giữ hiển thị dữ liệu của khóa trước đó trong khi khóa mới đang tải thay vì xóa trắng về trạng thái loading. Lần render giữ dữ liệu cũ này được gắn cờ `isPreviousData: true`:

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

`isPreviousData` trở về `false` sau khi khóa mới hoàn tất tải. Tính năng này được hỗ trợ trên `useQuery`, `useInfiniteQuery` và trên từng query trong `useQueries`.

## `useMutation` — cho các thao tác ghi {#usemutation--for-writes}

Thông qua proxy (`mutationFn` được cung cấp tự động; đối số của `mutate` chính là đối số của phương thức):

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
| ------ | -------- |
| `mutate(variables)` | Thực thi mutation dạng fire-and-forget |
| `mutateAsync(variables)` | Trả về một `Promise` chứa kết quả |
| `isLoading` | Đang thực thi (**không** dùng `isPending`) |
| `isIdle` / `isSuccess` / `isError` | Các cờ trạng thái |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | Kết quả, lỗi, biến truyền vào gần nhất |
| `context` | Giá trị được trả về từ `onMutate` |
| `reset()` | Đưa trạng thái trở về idle |

Các tùy chọn: `mutationFn` (chỉ dạng độc lập), `mutationKey`, `onMutate`, `onSuccess(data, variables, context)`, `onError(error, variables, context)`, `onSettled(data, error, variables, context)`, `retry`, `retryDelay`, và `invalidateQueries: QueryKey[]` (tự động invalidate khi thành công).

### Cập nhật lạc quan (Optimistic updates) {#optimistic-updates}

Truy cập cache thông qua `client.getQueryCache()` để đọc/ghi trực tiếp (`get` / `set`), và bản thân client cung cấp các hàm hỗ trợ `*Queries` (`cancelQueries`, `invalidateQueries`):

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

`useSubscription` là một hook **độc lập, dựa trên sự kiện** (không phải phương thức trên service proxy). Dùng để đăng ký một sự kiện định danh từ server được truyền qua WebSocket:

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

`SubscriptionResult`: `data` (mục mới nhất), `history` (các mục đã nhận, giới hạn tối đa 100), `isConnected`, `isSubscribed`, `error`, `unsubscribe()`, `resubscribe()`, `clearHistory()`. Các tùy chọn: `event` (bắt buộc), `filter`, `transform`, `buffer` (`{ size, timeout, strategy }`), `enabled`, `onData`, `onError`, `onConnect`, `onDisconnect`. Trình quản lý subscription của React sẽ tự động đăng ký lại các sự kiện sau khi WebSocket kết nối lại. Hãy khôi phục các sự kiện bị lỡ từ con trỏ (cursor) của service hoặc từ một snapshot mới.

## `useInfiniteQuery` — phân trang {#useinfinitequery--pagination}

Hook độc lập. Cung cấp `queryKey`, một `queryFn` nhận `pageParam` đã định kiểu, `getNextPageParam`, và `initialPageParam`:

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

`InfiniteQueryResult`: `data` (`{ pages, pageParams }`), `fetchNextPage()` / `fetchPreviousPage()`, `hasNextPage` / `hasPreviousPage`, `isFetching` / `isFetchingNextPage` / `isFetchingPreviousPage`, `status`, `isLoading` / `isError` / `isSuccess`, `isPreviousData`, `refetch()`. Các tùy chọn cũng chấp nhận `getPreviousPageParam`, `staleTime`, `cacheTime`, `enabled`, `retry`, `onSuccess(data)` / `onError`, cùng với `suspense`, `useErrorBoundary` và `keepPreviousData` (cùng ngữ nghĩa như `useQuery`).

> Các kiểu dữ liệu cho infinite-query (`InfiniteQueryOptions`, `InfiniteQueryResult`, `InfiniteData`, `InfiniteQueryFunctionContext`) được export từ root của gói.

## `useQueries` — đọc dữ liệu song song {#usequeries--parallel-reads}

Hook độc lập. Mỗi phần tử là một **cấu hình query đầy đủ** (`queryKey` + `queryFn`, kèm bất kỳ tùy chọn riêng nào cho từng query) — không phải dạng `{ service, method, args }`. Tùy chọn `combine` sẽ gộp các kết quả thành một giá trị tùy chỉnh:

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

Với `combine`:

```tsx
const { users, posts } = useQueries({
  queries: [
    { queryKey: ['users', 'list'], queryFn: () => client.invoke('users', 'list', []) },
    { queryKey: ['posts', 'list'], queryFn: () => client.invoke('posts', 'list', []) },
  ],
  combine: ([u, p]) => ({ users: u.data ?? [], posts: p.data ?? [] }),
});
```

Mỗi phần tử là một `QueryObserverResult<T>` (cùng cấu trúc với `QueryResult`, bao gồm cả `isPreviousData`); tất cả các query được kích hoạt song song. `suspense`, `useErrorBoundary` và `keepPreviousData` được áp dụng **cho từng query riêng lẻ**.

## Suspense và error boundary {#suspense--error-boundaries}

**Không** có hook `useSuspenseQuery`. Suspense là một **tùy chọn** trên các hook hiện có — `suspense: true` khiến hook ném ra promise đang tải để `<Suspense>` boundary gần nhất hiển thị fallback cho đến khi dữ liệu sẵn sàng:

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

`useErrorBoundary` ném lại lỗi query lên React error boundary gần nhất thay vì trả về trong `error`. Tùy chọn này nhận một giá trị boolean hoặc một hàm predicate `(error) => boolean` để chuyển tiếp lỗi có chọn lọc:

```tsx
useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => err.status >= 500,   // escalate only server errors
});
```

Cả `suspense` và `useErrorBoundary` đều được hỗ trợ trên `useQuery`, `useInfiniteQuery` và từng query trong `useQueries`. (Khi bật `suspense`, các lỗi query sẽ tự động được chuyển lên error boundary.)

## `useService` — proxy định kiểu {#useservice--typed-proxy}

Điểm khởi đầu được khuyến nghị. Trả về một proxy nơi mọi phương thức đều cung cấp `.call`, `.useQuery` và `.useMutation`:

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

Kiểu dữ liệu được suy xuất trực tiếp từ interface đã import — không cần đồng bộ schema, không cần sinh mã, không bị lệch cấu trúc. (`useInfiniteQuery`, `useQueries` và `useSubscription` là các hook độc lập — xem các mục riêng của chúng.)

### Tạo service hook tùy chỉnh {#custom-service-hook}

```tsx
import { createServiceHook } from '@omnitron-dev/netron-react';

export const useUsers = createServiceHook<UserService>('users');

function Component() {
  const users = useUsers();
  const { data } = users.getUser.useQuery([id]);
}
```

`createServiceHook(name, defaultOptions?)` là `useService` được curry sẵn với một tên service — hữu ích khi nhiều component gọi cùng một service.

## Xác thực {#authentication}

`@omnitron-dev/netron-react/auth` cung cấp auth context + các route guard. Cấu hình provider với một khối `config` và một hàm xử lý `onLogin` thực hiện việc đăng nhập thực tế (ví dụ bằng cách chạy core-task xác thực Netron của bạn) và trả về `AuthResult`:

```tsx
import { AuthProvider, AuthGuard, GuestGuard, useAuth }
  from '@omnitron-dev/netron-react/auth';

function App() {
  return (
    <NetronProvider client={client}>
      <AuthProvider
        config={{
          refreshEndpoint: 'OmnitronAuth.refreshSession',
          logoutEndpoint:  'OmnitronAuth.signOut',
          storage:         'local',           // 'local' | 'session' | 'memory'
          autoRefresh:     true,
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

`useAuth()` trả về `{ isAuthenticated, user, login, logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole, hasAllRoles }`. (`useUser`, `useIsAuthenticated` và `useAuthRequired` là các selector tiện ích.)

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

Các guard được export: `AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`.

## Hỗ trợ đa backend {#multi-backend-support}

Khi ứng dụng giao tiếp với nhiều Netron server — ví dụ: một server cho danh tính, một cho media, một cho phân tích — hãy sử dụng `createMultiBackendClient` (từ **netron-browser**) + `MultiBackendProvider`:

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

`MultiBackendClientOptions` cũng chấp nhận `defaultBackend` và một khối `shared` (timeout / headers / auth áp dụng cho tất cả backend); `routing` hỗ trợ `patterns` và các bảng ánh xạ `services` tường minh.

### Các hook nhận biết backend {#backend-aware-hooks}

| Hook | Mục đích |
| ---- | -------- |
| `useBackend(name)` | Lấy backend client đã định kiểu theo tên |
| `useBackendConnectionState(name)` | Trạng thái kết nối theo từng backend |
| `useBackendService(backend, service)` | Service đã định kiểu từ một backend cụ thể |
| `useBackendQuery(backend, query)` | Thực hiện query tới một backend cụ thể |
| `useBackendMutation(backend, mutation)` | Thực hiện mutation tới một backend cụ thể |
| `useAllBackendsConnected()` | Trả về true khi và chỉ khi tất cả backend đã kết nối |
| `useAnyBackendConnected()` | Trả về true khi có ít nhất một backend đã kết nối |

### Các component nhận biết backend {#backend-aware-components}

Xem [render theo trạng thái kết nối](./multi-backend.md#connection-aware-rendering) để biết ví dụ hoạt động với một backend được đặt tên, một nhóm các backend bắt buộc và một cặp failover.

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

**Client** cung cấp các thao tác cache ở mức tổng quát; còn
`QueryCache` (thông qua `client.getQueryCache()`) cung cấp các thao tác
đọc/ghi theo từng key.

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
| `invalidateQueries(filters?)` | Đánh dấu các query khớp điều kiện là stale; các component đang đăng ký theo dõi sẽ refetch |
| `removeQueries(filters?)` | Xóa các query khớp điều kiện khỏi cache |
| `cancelQueries(filters?)` | Hủy các query khớp điều kiện đang chạy |
| `prefetchQuery(queryKey, fetcher, { staleTime? })` | Làm ấm cache trước mà không cần render (khử trùng lặp với các request đang chạy) |
| `clear()` | Xóa toàn bộ dữ liệu |
| `getQueryCache()` / `getMutationCache()` | Truy cập các cache bên dưới |
| `getQueryState(queryKey)` | Đọc toàn bộ trạng thái của một query |
| `dehydrate()` / `hydrate(state)` | SSR (xem bên dưới) |

Các phương thức của `QueryCache` (dùng để đọc/ghi trực tiếp trong `onMutate`):

| Phương thức | Tác dụng |
| ------ | ------ |
| `get(queryKey)` | Đọc dữ liệu đã cache mà không đăng ký theo dõi |
| `set(queryKey, data, staleTime?)` | Ghi dữ liệu vào cache |
| `invalidate(queryKey)` | Đánh dấu một key là stale |
| `remove(queryKey)` | Xóa một key |
| `findAll(filters?)` | Liệt kê các query khớp điều kiện |
| `cancelAll(filters?)` | Hủy các query khớp điều kiện đang chạy |
| `subscribe(queryKey, observer, cacheTime?)` | Đăng ký theo dõi thay đổi ở mức thấp |

Bộ lọc là một đối tượng `QueryFilters` — `{ queryKey?, exact?,
status?, stale?, fetching?, predicate? }` — **không phải** một mảng
key thuần túy. Khớp key một phần là mặc định:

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

Thiết lập `ssr: { enabled: true, dehydrateTimeout? }` trong cấu hình
client để bật chế độ SSR. `useHydration()` cung cấp cờ hydration
cho các component cần tránh lỗi hydration mismatch ở lần
render đầu tiên.

## Quản lý state {#state-management}

`netron-react` **không** đi kèm thư viện quản lý state đa năng.
(Một module atom `state/` nội bộ trước đây đã bị gỡ bỏ — không
có subpath `@omnitron-dev/netron-react/state`.) Đối với UI state cục bộ,
hãy sử dụng các primitive có sẵn của React; đối với các store cấp ứng dụng, ưu tiên dùng
`createPrismStore` / `createPersistedStore` của Prism từ
`@omnitron-dev/prism/state` (hỗ trợ lưu trữ bền vững có nhận biết phiên bản). Server state
thuộc về query cache, không phải một
store riêng biệt.

## Devtools {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **Đã dựng khung, chưa hiển thị.** `NetronDevtools` hiện tại
> là một placeholder chỉ render `null` (phần giao diện bảng điều khiển đầy đủ
> đang chờ triển khai). Subpath `/devtools` cũng export các helper
> ghi log (`setLogger`, `getLogger`, `setLogLevel`, `log`) và
> kiểu `DevToolsConfig`. Hiện chưa nên phụ thuộc vào giao diện devtools
> trực quan.

## Kiểm thử {#testing}

`@omnitron-dev/netron-react/test` cung cấp một test provider chạy trong
bộ nhớ + các helper tạo mock (không sử dụng WebSocket / fetch thật):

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

`TestNetronProvider` nhận vào `testConfig` (từ đó tự khởi tạo
client) hoặc một `client` do bạn tự tạo bằng
`createTestClient` — không có prop `services`. Các mock được
khớp theo cặp `service.method` và trả về một `response` **tĩnh**
hoặc ném ra một `error`; `delay` áp dụng cho từng mock, còn
`defaultDelay` là giá trị dự phòng. Không có dạng hàm xử lý theo từng lần gọi,
vì vậy nếu một mock cần trả kết quả phụ thuộc vào tham số truyền vào thì nên đặt trong
client tự khởi tạo thay vì ở đây.

`createMockService<T>(implementations)` là một công cụ riêng biệt và
nhận **một** tham số — đối tượng chứa phần triển khai các phương thức,
có thể xử lý động. Nó trả về một stub object thuần túy để truyền vào
những nơi cần một service instance; nó không đăng ký
gì với provider.

Đối với hook, `createWrapper(client?, testConfig?)` trả về một
wrapper cho `renderHook` bọc quanh cùng provider đó.

Ngoài ra còn export: `createTestClient`, các helper cho query
`waitForQuery` / `createQueryKey`, các helper kiểm tra
`expectLoading` / `expectSuccess` / `expectError`, và các tiện ích bộ đếm thời gian
`advanceTimersAndFlush` / `nextTick`.

## Các subpath {#subpaths}

Gói này cung cấp chính xác các entry point sau:

| Subpath | Nội dung |
| ------- | -------- |
| `@omnitron-dev/netron-react` | Gốc — client, provider, toàn bộ hook, các lớp cache, multi-backend, context hook |
| `@omnitron-dev/netron-react/hooks` | Các hook tách riêng (`useQuery`, `useMutation`, …) |
| `@omnitron-dev/netron-react/cache` | `QueryCache`, `MutationCache`, `SubscriptionManager`, các tiện ích xử lý key |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`, `useAuth`, các guard (`AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`) |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools` (placeholder) + các helper ghi log |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`, `createMockService`, các tiện ích kiểm thử |

`NetronReactClient`, `MultiBackendProvider`, các hook multi-backend
và `useService` đều nằm ở entry **gốc** — không có
subpath `/core`, `/service`, `/multi-backend` hay `/state`.

## Thực hành tốt nhất {#best-practices}

- **Ưu tiên `useService` thay vì `useQuery` thuần.** Kiểu dữ liệu được suy xuất từ
  interface; việc refactor sẽ an toàn hơn.
- **Mỗi backend một client.** Hãy coi chúng như các singleton tồn tại lâu dài —
  việc tạo lại mỗi lần render sẽ phá hủy cache và kết nối.
- **Invalidate với bộ lọc rộng hợp lý nhất.** Các mutation
  ảnh hưởng đến nhiều view nên gọi `invalidateQueries({ queryKey })`
  ở tiền tố dùng chung rộng nhất.
- **Dùng `select` để trích xuất từng phần dữ liệu.** Giảm số lần re-render khi
  chỉ một phần của `data` thay đổi.
- **`keepPreviousData`** khi phân trang/lọc dữ liệu để giao diện không bị
  chớp trống giữa các key.
- **Optimistic updates** để phản hồi nhanh; khôi phục lại trong
  `onError`; invalidate trong `onSettled`.
- **`enabled: false`** cho các query có điều kiện — tốt hơn việc
  return sớm khỏi component (giữ nguyên cache và thứ tự gọi hook).

## Các anti-pattern cần tránh {#anti-patterns}

- **Gọi `useQuery` bên trong vòng lặp hoặc câu lệnh điều kiện.** Vi phạm quy tắc React
  hook — hãy dùng `useQueries` cho tập query động.
- **Lưu kết quả query vào state của component.** Làm mất tác dụng chia sẻ
  cache; thay vào đó hãy đọc trực tiếp từ cache.
- **Tìm kiếm hook `useSuspenseQuery`.** Hook này không tồn tại —
  hãy truyền `suspense: true` vào `useQuery`.
- **Truyền mảng key thuần túy vào `invalidateQueries`.** Phương thức này nhận một
  đối tượng `QueryFilters`: `{ queryKey: [...] }`.
- **Tự thêm logic retry chồng lên retry của provider.** Việc thử lại gấp đôi
  sẽ khuếch đại tải khi gặp lỗi.
- **Mount `<MultiBackendProvider>` cho từng route.** Đây là state cấp ứng dụng —
  chỉ mount một lần ở root.
- **Dùng polling thay vì `useSubscription`** khi server có phát
  sự kiện. Subscription tiết kiệm tài nguyên hơn và phản hồi tức thì hơn.

## Xem thêm {#see-also}

- [netron-browser](./browser.md) — tầng transport bên dưới
- [Cache](./caching.md) — cơ chế bên trong của cache + invalidation
- [SSR](./ssr.md) — server rendering + hydration
- [Kiểm thử](./testing.md) — test provider + các mock
- [Multi-backend](./multi-backend.md) — định tuyến đa server
- [Prism](../prism/index.md) — các UI component kết hợp cùng những hook này
- [Tổng quan Frontend](../overview.md) — bức tranh tổng thể về ba gói
