---
sidebar_position: 4
id: "vi/frontend/netron/react"
slug: "/vi/docs/frontend/netron/react"
title: "Thư viện netron-react"
description: "Binding React chuẩn production cho Netron RPC — hook an toàn kiểu, hỗ trợ đa backend và xác thực."
locale: "vi"
canonicalId: "frontend/netron/react"
canonicalSha256: "e114239e381a9887"
---

# Thư viện netron-react {#netron-react}

`@omnitron-dev/netron-react` là **lớp React tùy chọn** được xây dựng trên nền [netron-browser](./browser.md). Gói này cung cấp binding cho React 18+ / 19: các hook an toàn kiểu cho query, mutation, subscription, infinite query; bộ đệm query + mutation; hỗ trợ đa backend; hệ thống xác thực kèm route guard; và khung devtools.

> **Chỉ cài đặt nếu frontend của bạn dùng React.** Đối với Vue / Svelte / Solid / Angular / Lit / vanilla JS — hãy sử dụng trực tiếp [`netron-browser`](./browser.md) và bọc các lời gọi trong cơ chế reactivity của framework bạn.
>
> **Đừng nhầm lẫn với Netron phía server** tại `@omnitron-dev/titan/netron` — đó là một phần của framework Titan. Gói này giao tiếp với server thông qua `netron-browser`.

Trong ứng dụng React Server Component, hãy khởi tạo Netron client bên trong client component render provider. Các entry point gốc, hook, xác thực và kiểm thử React đều giữ nguyên directive client trong gói được phát hành. Mã nguồn phía server có thể import trực tiếp `@omnitron-dev/netron-react/cache`, và các consumer CommonJS phân giải cùng một tập export `@omnitron-dev/netron-protocol` (`TitanError`, `ErrorCode`, `isRetryableError`) như các consumer ESM.

Đã được kiểm chứng đối chiếu với `packages/netron-react/src/` (tầng dữ liệu đồng nhất trên cả ba query hook; không phụ thuộc thư viện fetch dữ liệu bên ngoài).

```bash
pnpm add @omnitron-dev/netron-react @omnitron-dev/netron-browser
```

`netron-browser` là dependency trực tiếp của `netron-react` (khuyên dùng cài đặt tường minh cả hai khi bạn import trực tiếp `AuthenticationClient` hoặc các helper transport).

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

`new NetronReactClient(config)` và hàm factory `createNetronClient(config)` trả về cùng một React client. Hãy dùng `'websocket'` cho endpoint có listener WebSocket của Netron. Mặc định `'auto'` chỉ dành cho React sẽ khởi tạo HTTP trên server. Trên trình duyệt, nó phải hoàn tất bắt tay WebSocket trước khi khởi tạo HTTP. Xem [lựa chọn transport](./transports.md#react-transport-selection).

> Tên các trường cấu hình phải chính xác: là `cacheTime` (không phải `gcTime`), và `retry` nhận một số nguyên đơn thuần **hoặc** một đối tượng `RetryConfig` (`{ attempts, initialDelay?, maxDelay?, backoff?, retryCondition? }`) — không có trường `maxAttempts`. `defaults` là một đối tượng phẳng, không phải `{ queryOptions: … }`.

## Tổng quan các hook {#hooks-at-a-glance}

| Hook | Dạng | Mục đích |
| ---- | ---- | ------- |
| `useQuery` | độc lập hoặc proxy | Fetch dữ liệu có cache từ một phương thức dịch vụ |
| `useSensitiveQuery` | độc lập | Đọc dữ liệu riêng tư theo phạm vi lượt truy cập, tự thu hồi khi `pagehide`/hidden/blur, loại trừ khỏi SSR/dehydration và chống trùng lặp khi khôi phục |
| `useMutation` | độc lập hoặc proxy | Lời gọi thay đổi dữ liệu kèm invalidation + cập nhật lạc quan |
| `useInfiniteQuery` | độc lập | Query phân trang / dựa trên con trỏ |
| `useQueries` | độc lập | Query song song — nhiều query cùng lúc, tùy chọn `combine` |
| `useSubscription` | độc lập | Đăng ký sự kiện trực tiếp đồng bộ với state của React |
| `useService` | — | Proxy dịch vụ có kiểu với `.call` / `.useQuery` / `.useMutation` cho từng phương thức |
| `createServiceHook` | — | `useService` được curry sẵn với tên dịch vụ |

Ngoài ra còn có các context hook:

| Hook | Mục đích |
| ---- | ------- |
| `useNetronClient` / `useNetronClientSafe` | Truy cập raw client từ context |
| `useNetronConnection` | Trạng thái kết nối dạng reactive |
| `useDefaults` | Đọc cấu hình mặc định ở cấp provider |
| `useHydration` | Trạng thái hydration SSR |

> **Proxy và dạng độc lập.** Proxy `useService` cung cấp `.call`, `.useQuery` và `.useMutation` cho mỗi phương thức. `useInfiniteQuery`, `useQueries` và `useSubscription` là các **hook độc lập** — chúng không phải là phương thức trên proxy. Hãy gọi chúng trực tiếp và tự xây dựng `queryKey` / `queryFn` (hoặc `event`).

## `useQuery` — hook chủ lực {#usequery--the-workhorse}

Thông qua proxy có kiểu (khuyên dùng — truyền vào mảng đối số theo vị trí, phần options bỏ qua `queryKey`/`queryFn` vì proxy tự cung cấp):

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
  data:             TData | undefined;
  error:            TError | null;
  status:           'idle' | 'loading' | 'success' | 'error';
  isLoading:        boolean;
  isError:          boolean;
  isSuccess:        boolean;
  isIdle:           boolean;
  isFetching:       boolean;   // true also when refetching cached data
  isRefetching:     boolean;   // fetching while not in the initial load
  isStale:          boolean;
  isPreviousData:   boolean;   // true while keepPreviousData carries a prior key over
  lastReadRevision: number;    // monotonic revision advancing once per accepted cache read
  isReadConfirmed:  boolean;   // true only when displayed value comes from an accepted read for this key
  dataUpdatedAt:    number;
  errorUpdatedAt:   number;
  refetch:          () => Promise<QueryResult<TData, TError>>;
  remove:           () => void; // drop this query from the cache
}
```

### Quan sát một lượt đọc được chấp nhận (`QueryRead`) {#observing-an-accepted-read}

`useQuery`, `useQueries`, `useInfiniteQuery` và `useSensitiveQuery` kế thừa `QueryRead` (`{ lastReadRevision, isReadConfirmed }`):

- `lastReadRevision` bắt đầu từ `0` và tăng đơn điệu một lần cho mỗi lượt đọc cache được chấp nhận trên tất cả observer (ngay cả khi payload hoặc timestamp giống nhau).
- `isReadConfirmed` chỉ là `true` khi giá trị đang hiển thị đến từ một lượt đọc được chấp nhận cho key hiện tại: nó giữ nguyên `true` trong quá trình làm mới ngầm cho đến lần thất bại đầu tiên, và bị xóa ngay lập tức khi retry backoff (`onBackoff`), ghi cache cục bộ (`set`/`update`), `invalidate`, gặp lỗi, lỗi selection, dùng `initialData`/`placeholderData`/`keepPreviousData`, snapshot SSR đã hydrate, hoặc nối thêm trang vào một infinite query đã bị invalidate.
- **Observer thụ động bị vô hiệu hóa (`QueryObserverOptions`):** `useQuery` và `useQueries` cho phép `{ queryKey, enabled: false }` **mà không cần** `queryFn` để quan sát một key dùng chung mà không gửi RPC (`refetch()` khi không có `queryFn` sẽ trả về snapshot đã commit hiện tại).

### Tùy chọn query {#query-options}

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

Số lần thử lại mặc định là 3 và bị giới hạn cứng ở `MAX_RETRIES = 10`. Quá trình thử lại dừng ngay lập tức khi gặp lỗi không thể thử lại (`retryable === false`, bao gồm `QueryCapacityError`), lỗi hủy/abort, lỗi xác thực, hoặc HTTP status không thể thử lại (ngoại trừ `ErrorCode.TOO_EARLY` và các mã cho phép thử lại). Khi server trả về khoảng chờ thử lại (`retryAfterMs` hoặc `details.retryAfter`), `fetchWithRetry` sử dụng `retryDelayFloorMs(err)` từ `@omnitron-dev/netron-protocol` để chọn giá trị lớn hơn giữa độ trễ backoff và khoảng chờ của server, đồng thời từ chối ngay nếu thời gian chờ yêu cầu vượt quá `maxDelay` hoặc giới hạn timer (`2_147_483_647` ms). Interval polling dùng chung một `setInterval` cho mỗi `(cache, delay, queryKey)` trên các observer đang mount, bỏ qua nhịp tick khi `fetchStatus === 'fetching'` (bao gồm các lượt đọc đang xếp hàng và chờ retry backoff), và tạm dừng ở các tab ẩn trừ khi đặt `refetchIntervalInBackground: true`.

### Cache key {#cache-key}

Ở dạng proxy, key là `[service, method, ...args]`. Hai component gọi cùng một query sẽ dùng chung dữ liệu; một lần invalidate sẽ làm mới cả hai. Ở dạng độc lập, bạn tự cung cấp trực tiếp `queryKey`.

### `keepPreviousData` {#keeppreviousdata}

Khi `queryKey` thay đổi (phân trang, lọc, đổi lựa chọn), giữ hiển thị dữ liệu của key trước đó trong lúc key mới đang tải thay vì chuyển trắng về trạng thái loading. Lần render mang dữ liệu cũ này được gắn cờ `isPreviousData: true`:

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

`isPreviousData` quay về `false` ngay khi key mới phân giải xong, và `previousDataRef` gắn kết `{ key, data, dataUpdatedAt }` với nhau để dữ liệu cũ bị thu hồi ngay khi key lỗi, đổi client hoặc xóa cache. Hỗ trợ trên `useQuery`, `useInfiniteQuery` và từng query trong `useQueries`. Hãy tắt `keepPreviousData` khi đi qua ranh giới tài khoản hoặc quyền hạn để snapshot của chủ thể trước đó không bị hiển thị trong khi đang tải giao diện chưa được cấp quyền (xem [Caching — ranh giới tài khoản và quyền hạn](./caching.md#account-and-permission-boundaries)).

## `useSensitiveQuery` — đọc dữ liệu riêng tư theo phạm vi lượt truy cập {#usesensitivequery}

Sử dụng `useSensitiveQuery<TData, TError>(options: SensitiveQueryOptions<TData, TError>)` (được export từ `@omnitron-dev/netron-react` và `@omnitron-dev/netron-react/hooks`, và được re-export dưới tên `useNetronSensitiveQuery` từ `@omnitron-dev/prism/netron`) khi hiển thị thông tin đăng nhập, mã khôi phục, số dư ví hoặc các bản ghi nhạy cảm khác không được phép lưu lại trong bộ nhớ qua các tab ẩn, chuyển hướng điều hướng hoặc thay đổi quyền truy cập:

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

`SensitiveQueryOptions` chấp nhận `'queryKey' | 'queryFn' | 'enabled' | 'staleTime' | 'select' | 'onSuccess' | 'onError' | 'onSettled'` cùng với `isSessionActive?: () => boolean`, `clearOnWindowBlur?: boolean` (mặc định `false`), và `visitKey?: string | number`. Tự động thử lại (`retry: false`), polling, `placeholderData`, `initialData`, `keepPreviousData`, `refetchOnWindowFocus` và `refetchOnReconnect` đều được chủ động lược bỏ:

- **Rào chắn SSR & hiển thị:** Trả về trạng thái idle trong quá trình SSR, khi bị vô hiệu hóa, hoặc khi bị ẩn/mất tiêu điểm (tự động loại trừ khỏi `QueryCache.dehydrate()`). Khi có sự kiện `pagehide`, `visibilitychange` chuyển sang ẩn, hoặc `blur` (khi `clearOnWindowBlur: true`, bao gồm cả kiểm tra bỏ sót blur thông qua `document.hasFocus()`), hook thu hồi đồng bộ qua `flushSync`, xóa các mục cache riêng tư và hủy bỏ các lượt đọc đang chờ. Rào chắn `pagehide` vẫn duy trì qua các lần unmount observer và các lượt truy cập mới cho đến khi `pageshow` xuất hiện.
- **Cô lập lượt truy cập & cache:** Lưu trữ các mục trong namespace cache riêng tư được đánh khóa theo policy, generation và `visitKey`, tách biệt với các mục `useQuery` thông thường có cùng `queryKey` công khai, và không bao giờ khởi tạo dữ liệu sẵn khi mount từ một reader đang rời đi. Các thao tác công khai `remove`, `invalidate`, `cancelAll` và thu hồi 401/403 vẫn tác động tới mọi biến thể nhạy cảm đang hoạt động khớp với `queryKey` công khai đó.
- **Khôi phục chống trùng lặp & `refetch()`:** Khi quay lại qua `pageshow` / visible / focus sẽ kích hoạt một lượt đọc mới dùng chung cho mỗi cache, policy, lượt truy cập và key bất kể `staleTime`. Gọi `refetch()` sẽ thu hồi đồng bộ kết quả riêng tư hiện tại trên các observer đang dùng chung và hủy mọi lượt đọc trước đó trước khi fetch lại (làm mới thất bại sẽ xóa `data` về `undefined`). Khi observer cuối cùng unmount, kết quả đã hoàn tất sẽ hết hạn ngay lập tức trong khi các lượt đọc đang chạy giữ lại một microtask để kết nối lại trong React StrictMode.

## `useMutation` — cho các thao tác ghi {#usemutation--for-writes}

Thông qua proxy (`mutationFn` được tự động cung cấp; đối số của `mutate` là tuple đối số `TArgs` của phương thức):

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
      invite.mutate([new FormData(e.currentTarget).get('email') as string]);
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
| `isLoading` | Đang chạy (**không** phải `isPending`) |
| `isIdle` / `isSuccess` / `isError` | Các cờ trạng thái |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | Kết quả, lỗi, biến truyền vào gần nhất |
| `context` | Giá trị trả về từ `onMutate` |
| `reset()` | Đặt lại trạng thái về idle |

Các tùy chọn: `mutationFn` (chỉ dạng độc lập), `mutationKey`, `onMutate`, `onSuccess(data, variables, context)`, `onError(error, variables, context)`, `onSettled(data, error, variables, context)`, `retry`, `retryDelay`, và `invalidateQueries: QueryKey[]` (được invalidate khi thành công).

### Cập nhật lạc quan {#optimistic-updates}

Cache được truy cập thông qua `client.getQueryCache()` để đọc/ghi trực tiếp (`get` / `set`), và bản thân client cung cấp các helper `*Queries` (`cancelQueries`, `invalidateQueries`):

```tsx
const client = useNetronClient();
const cache  = client.getQueryCache();
const key    = ['users', 'getUser', userId];

const updateProfile = users.updateProfile.useMutation({
  onMutate: async ([newProfile]) => {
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

`useSubscription` là một hook **độc lập, dựa trên sự kiện** (nó không phải là một phương thức trên service proxy). Hook này sử dụng các wire task gốc của Netron (`CORE_TASK_SUBSCRIBE`, `CORE_TASK_UNSUBSCRIBE`, và `CORE_TASK_EMIT` đến) khi kết nối lần đầu và khi kết nối lại, hoạt động dưới cả `<NetronProvider>` (bỏ qua `backend`) lẫn `<MultiBackendProvider>` (truyền `backend` trỏ tới tên một backend WebSocket), và trả về các tham số `emit` từ server dưới dạng một tuple:

```tsx
import { useSubscription } from '@omnitron-dev/netron-react';

function LiveOrders() {
  const { data, history, isConnected, isSubscribed, status, generation, gap, error } =
    useSubscription<[Order]>({
      event:  'orders.updated',
      // Under MultiBackendProvider, select the WebSocket backend: backend: 'streams',
      filter: ([o]) => o.tier === 'pro',
      onData: ([o]) => console.log('new order', o.id),
      onGap:  (reason) => console.warn('reconcile missed events:', reason), // 'disconnect' | 'buffer' | 'unconfirmed'
    });

  return (
    <div>
      <Status connected={isConnected} status={status} generation={generation} gap={gap} />
      <OrderStream items={history} latest={data?.[0]} />
    </div>
  );
}
```

`SubscriptionResult`: `data` (phần tử mới nhất), `history` (các phần tử đã nhận, giới hạn tối đa 100), `isConnected`, `isSubscribed`, `status` (`SubscriptionStatus`: `'idle' | 'disconnected' | 'pending' | 'accepted' | 'refused' | 'unconfirmed'`), `generation` (bộ đếm đơn điệu tăng theo mỗi kết nối), `gap` (bộ đếm sự kiện bị bỏ lỡ), `error`, `unsubscribe()`, `resubscribe()`, `clearHistory()`. Các tùy chọn: `event` (bắt buộc), `backend` (bắt buộc dưới `MultiBackendProvider`, bị cấm dưới `NetronProvider`), `filter`, `transform`, `buffer` (`{ size, timeout, strategy }`), `enabled`, `onData`, `onGap(reason: SubscriptionGap)`, `onError`, `onConnect`, `onDisconnect`.

`isSubscribed` và `onConnect` **chỉ kích hoạt sau khi nhận được phản hồi `accepted` từ server** (`null`/`undefined` hoặc `{ success: true }`): phản hồi phủ định từ phía từ xa đặt `status: 'refused'`, trong khi lỗi truyền tải/hết thời gian chờ hoặc payload không hợp lệ đặt `'unconfirmed'`. Gọi `resubscribe()` sẽ thử lại theo yêu cầu đối với subscription bị từ chối hoặc chưa được xác nhận, và việc hủy đăng ký sẽ hủy các bản cập nhật hook đang nằm trong buffer. Hãy hoàn tất một lượt đọc có tính xác thực (authoritative read) cho backend, sự kiện, phạm vi truy cập, `generation` và `gap` hiện tại trước khi tạm dừng cơ chế HTTP polling dự phòng.

## `useInfiniteQuery` — phân trang {#useinfinitequery--pagination}

Hook độc lập. Cung cấp `queryKey`, một `queryFn` nhận `pageParam` đã được định kiểu, `getNextPageParam` và `initialPageParam`:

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

`InfiniteQueryResult`: `data` (`{ pages, pageParams }`), `fetchNextPage()` / `fetchPreviousPage()`, `hasNextPage` / `hasPreviousPage`, `isFetching` / `isFetchingNextPage` / `isFetchingPreviousPage`, `status`, `isLoading` / `isError` / `isSuccess`, `isPreviousData`, `lastReadRevision`, `isReadConfirmed`, `refetch()`. Các tùy chọn cũng chấp nhận `getPreviousPageParam`, `staleTime`, `cacheTime`, `enabled`, `retry`, `onSuccess(data)` / `onError`, cùng với `suspense`, `useErrorBoundary` và `keepPreviousData` (ngữ nghĩa giống như `useQuery`).

> Các kiểu của infinite-query (`InfiniteQueryOptions`, `InfiniteQueryResult`, `InfiniteData`, `InfiniteQueryFunctionContext`) được export từ root của package.

## `useQueries` — đọc song song {#usequeries--parallel-reads}

Hook độc lập. Mỗi mục là một **cấu hình query đầy đủ** (`queryKey` + `queryFn`, cùng các tùy chọn riêng cho từng query) — không phải dạng `{ service, method, args }`. Tham số tùy chọn `combine` gộp các kết quả thành một giá trị tùy chỉnh:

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

Mỗi mục là một `QueryObserverResult<T>` (cùng cấu trúc với `QueryResult`, bao gồm `isPreviousData`, `lastReadRevision` và `isReadConfirmed`, đồng thời chấp nhận các mục thụ động `{ queryKey, enabled: false }` không cần `queryFn`); tất cả các query được thực thi song song. `suspense`, `useErrorBoundary` và `keepPreviousData` được áp dụng **cho từng query riêng lẻ**.

## Suspense + error boundaries {#suspense--error-boundaries}

**Không có** hook `useSuspenseQuery`. Suspense là một **tùy chọn** trên các hook hiện có — `suspense: true` khiến hook ném ra yêu cầu fetch đang chạy để boundary `<Suspense>` gần nhất hiển thị fallback cho đến khi dữ liệu được phân giải:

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
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => (errorStatus(err) ?? err.httpStatus ?? 0) >= 500, // escalate only server errors
});
```

Cả `suspense` và `useErrorBoundary` đều được hỗ trợ trên `useQuery`, `useInfiniteQuery` và cho từng query trong `useQueries`. (Khi `suspense` được bật, lỗi query sẽ tự động được chuyển lên error boundary.)

## `useService` — proxy định kiểu chặt {#useservice--typed-proxy}

Điểm vào (entry point) được khuyến nghị. Trả về một proxy trong đó mỗi phương thức cung cấp `.call`, `.useQuery` và `.useMutation`:

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

Kiểu dữ liệu được suy xuất trực tiếp từ interface đã import — không cần đồng bộ schema, không cần codegen, không có sai lệch cấu trúc. (`useInfiniteQuery`, `useQueries` và `useSubscription` là các hook độc lập — xem các mục tương ứng của chúng.)

### Hook service tùy chỉnh {#custom-service-hook}

```tsx
import { createServiceHook } from '@omnitron-dev/netron-react';

export const useUsers = createServiceHook<UserService>('users');

function Component() {
  const users = useUsers();
  const { data } = users.getUser.useQuery([id]);
}
```

`createServiceHook(name, defaultOptions?)` là dạng curry của `useService` gắn sẵn tên service — hữu ích khi nhiều component cùng gọi tới một service.

## Xác thực {#authentication}

`@omnitron-dev/netron-react/auth` cung cấp auth context và các route guard. Tạo **một** `AuthenticationClient` dùng chung và truyền nó vào cả `NetronReactClient({ auth: { client: auth } })` lẫn `<AuthProvider client={auth} ...>` để các lời gọi RPC gửi đi luôn mang theo session token và `NetronReactClient` xóa các query đã cache khi đăng nhập, đăng xuất hoặc chuyển đổi tài khoản (việc truyền `config={...}` mà không có `client` dùng chung sẽ cô lập `AuthProvider` khỏi `NetronReactClient`):

```tsx
import { AuthenticationClient, LocalTokenStorage } from '@omnitron-dev/netron-browser';
import { NetronReactClient, NetronProvider } from '@omnitron-dev/netron-react';
import { AuthProvider, AuthGuard, GuestGuard, useAuth }
  from '@omnitron-dev/netron-react/auth';

const auth = new AuthenticationClient({
  refreshConfig:    { endpoint: '/auth/refresh' },
  logoutConfig:     { endpoint: '/auth/logout' },
  storage:          new LocalTokenStorage(), // or SessionTokenStorage / MemoryTokenStorage / NoopTokenStorage
  autoRefresh:      true,
  refreshThreshold: 5 * 60_000,
});

const client = new NetronReactClient({
  url:       'https://api.example.com',
  transport: 'http',
  auth:      { client: auth },
});

function App() {
  return (
    <NetronProvider client={client}>
      <AuthProvider
        client={auth}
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

`useAuth()` trả về `{ isAuthenticated, isLoading, user, token, error, login, logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole, hasAllRoles }`. (`useUser`, `useIsAuthenticated` và `useAuthRequired` là các selector tiện ích.) `AuthProvider` lắng nghe các sự kiện `cross-tab-sync` từ `AuthenticationClient` và trích xuất trực tiếp `user.roles` và `user.permissions` từ `AuthContext.roles` / `permissions`.

### Các Guard {#guards}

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

Khi ứng dụng giao tiếp với nhiều máy chủ Netron — ví dụ: một máy chủ cho identity, một cho media, một cho analytics — hãy sử dụng `createMultiBackendClient` (từ **netron-browser**) + `MultiBackendProvider`:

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
      { pattern: 'users',   backend: 'auth' },
      { pattern: 'objects', backend: 'media' },
      { pattern: 'reports', backend: 'analytics' },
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

`MultiBackendClientOptions` cũng chấp nhận `defaultBackend` và một khối `shared` (timeout / headers / auth áp dụng cho tất cả các backend); `routing` hỗ trợ `patterns` và ánh xạ `services` tường minh.

### Các hook nhận biết backend {#backend-aware-hooks}

| Hook | Mục đích |
| ---- | -------- |
| `useBackend(name)` | Lấy backend client đã định kiểu theo tên |
| `useBackendConnectionState(name)` | Trạng thái kết nối theo từng backend |
| `useBackendService(backend, service)` | Service đã định kiểu từ một backend cụ thể |
| `useBackendQuery(backend, query)` | Query tới một backend cụ thể |
| `useBackendMutation(backend, mutation)` | Mutation tới một backend cụ thể |
| `useAllBackendsConnected()` | Trả về `true` khi và chỉ khi tất cả các backend đã kết nối |
| `useAnyBackendConnected()` | Trả về `true` khi và chỉ khi có ít nhất một backend đã kết nối |

### Các component nhận biết backend {#backend-aware-components}

Xem [render nhận biết kết nối](./multi-backend.md#connection-aware-rendering) để tham khảo ví dụ hoạt động với một backend đơn được đặt tên, một nhóm backend bắt buộc và một cặp failover.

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
| ----------- | -------- |
| `invalidateQueries(filters?)` | Đánh dấu các query khớp điều kiện là cũ (stale); các component đang đăng ký sẽ tự động fetch lại |
| `removeQueries(filters?)` | Xóa các query khớp điều kiện khỏi cache |
| `cancelQueries(filters?)` | Hủy các query khớp điều kiện đang chạy |
| `prefetchQuery(queryKey, (signal) => ..., { staleTime? })` | Nạp trước vào cache mà không cần render (khử trùng lặp với các yêu cầu đang chạy; bỏ qua khi hàng đợi đọc đầy) |
| `resetQueryScope()` / `getQueryScopeRevision()` | Xóa cache của query + mutation và tăng scope revision để `<NetronProvider>` mount lại các observer mà không cần kết nối lại |
| `clear()` | Xóa toàn bộ dữ liệu |
| `getQueryCache()` / `getMutationCache()` | Các cache nền tảng (`getQueryCache().getReadStats()` trả về các bộ đếm tiếp nhận lượt đọc tổng hợp) |
| `getQueryData(queryKey)` / `setQueryData(queryKey, updater)` | Đọc hoặc cập nhật trực tiếp dữ liệu trong cache theo hàm (phát ra sự kiện `'queryUpdated'`) |
| `getQueryState(queryKey)` | Đọc toàn bộ trạng thái của một query |
| `dehydrate()` / `hydrate(state)` | SSR (xem bên dưới) |

Các phương thức của `QueryCache` (dùng để đọc/ghi trực tiếp trong `onMutate`):

| Phương thức | Tác dụng |
| ----------- | -------- |
| `get(queryKey)` | Đọc dữ liệu đã cache mà không đăng ký theo dõi |
| `set(queryKey, data, staleTime?)` | Ghi dữ liệu vào cache |
| `invalidate(queryKey)` | Đánh dấu một key là cũ (stale) |
| `remove(queryKey)` | Xóa một key |
| `findAll(filters?)` | Liệt kê các query khớp điều kiện |
| `cancelAll(filters?)` | Hủy các query khớp điều kiện đang chạy |
| `subscribe(queryKey, observer, cacheTime?)` | Đăng ký theo dõi thay đổi ở mức thấp |

Bộ lọc là một đối tượng `QueryFilters` — `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }` — **không phải** một mảng key thuần túy. Khớp key một phần (partial key matching) là mặc định:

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

`client.dehydrate()` và `client.hydrate(dehydratedState)` hoạt động trực tiếp mà không cần thêm cờ SSR (`ssr.enabled` hiện chưa được sử dụng và `ssr.dehydrateTimeout` chưa được triển khai). Truyền `dehydratedState` vào `<NetronProvider>` để `useHydration()` cung cấp cờ hydration cho các component cần tránh lỗi sai lệch hydration (hydration mismatch) ở lần render đầu tiên. `<NetronProvider>` cũng bảo vệ quá trình hydrate `dehydratedState` trước các thay đổi query-scope xảy ra giữa lần render ban đầu và lúc chạy effect, nhằm tránh áp dụng dữ liệu SSR cũ sau khi xác thực hoặc scope bị đặt lại.

## Quản lý trạng thái {#state-management}

`netron-react` **không** đi kèm thư viện quản lý trạng thái đa năng. (Một module atom `state/` nội bộ trước đây đã bị gỡ bỏ — không có subpath `@omnitron-dev/netron-react/state`.) Đối với UI state cục bộ, hãy sử dụng các primitive có sẵn của React; đối với store ở cấp độ ứng dụng, hãy ưu tiên `createPrismStore` / `createPersistedStore` của Prism từ `@omnitron-dev/prism/state` (lưu trữ bền vững có nhận biết phiên bản). Trạng thái từ server thuộc về query cache, không phải một store riêng biệt.

## Devtools {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **Đã dựng khung, chưa hiển thị giao diện.** `NetronDevtools` hiện là một placeholder chỉ render `null` (phần triển khai bảng điều khiển đầy đủ đang chờ hoàn thiện). Subpath `/devtools` cũng export các hàm trợ giúp ghi log (`setLogger`, `getLogger`, `setLogLevel`, `log`) và kiểu `DevToolsConfig`. Chưa nên phụ thuộc vào bảng điều khiển devtools trực quan ở thời điểm này.

## Kiểm thử {#testing}

`@omnitron-dev/netron-react/test` cung cấp một test provider chạy trong bộ nhớ cùng các hàm trợ giúp mock (không dùng WebSocket / fetch thực tế):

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

`TestNetronProvider` nhận `testConfig` (từ đó tự khởi tạo client) hoặc một `client` do bạn tự tạo bằng `createTestClient` — không có prop `services`. Các mock được khớp theo cặp `service.method` và phản hồi bằng một `response` **tĩnh** hoặc ném ra `error`; `delay` cấu hình cho từng mock, còn `defaultDelay` là giá trị dự phòng. Không có dạng hàm theo từng lần gọi, vì vậy một mock cần trả lời phụ thuộc vào tham số đầu vào nên được đặt trong một client tự khởi tạo thay vì ở đây.

`createMockService<T>(implementations)` là một công cụ riêng biệt và chỉ nhận **một** tham số — đối tượng chứa các triển khai phương thức, có thể mang tính động. Nó trả về một đối tượng stub thuần túy để truyền vào nơi cần một service instance; nó không đăng ký bất kỳ thứ gì với provider.

Đối với các hook, `createWrapper(client?, testConfig?)` trả về một wrapper `renderHook` bọc quanh cùng provider đó.

Các thành phần khác cũng được export: `createTestClient`, các hàm trợ giúp query `waitForQuery` / `createQueryKey`, các hàm trợ giúp kiểm tra `expectLoading` / `expectSuccess` / `expectError`, và các tiện ích bộ định thời `advanceTimersAndFlush` / `nextTick`.

## Các subpath {#subpaths}

Package này cung cấp chính xác các entry point sau:

| Subpath | Nội dung |
| ------- | -------- |
| `@omnitron-dev/netron-react` | Gốc — client, provider, tất cả các hook (`useSensitiveQuery`, `SensitiveQueryOptions`), `QueryRead`, `QueryObserverOptions`, `SubscriptionStatus`, `SubscriptionGap`, `SubscriptionObserver`, `SubscriptionReading`, các lớp cache (`QueryCapacityError`, `QueryLimits`), multi-backend, các context hook |
| `@omnitron-dev/netron-react/hooks` | Riêng các hook tách biệt (`useQuery`, `useSensitiveQuery`, `useMutation`, …) |
| `@omnitron-dev/netron-react/cache` | `QueryCache`, `MutationCache`, `SubscriptionManager`, `QueryCapacityError`, `QueryLimits`, các tiện ích xử lý key |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`, `useAuth`, các guard (`AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`) |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools` (placeholder) + các helper ghi log |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`, `createMockService`, các tiện ích kiểm thử |

`NetronReactClient`, `MultiBackendProvider`, các hook multi-backend
và `useService` đều nằm ở entry **gốc** — không có subpath
`/core`, `/service`, `/multi-backend` hay `/state`.

## Thực hành tốt nhất {#best-practices}

- **Ưu tiên `useService` thay vì `useQuery` thuần.** Kiểu dữ liệu được suy xuất
  từ interface; việc refactor trở nên an toàn.
- **Một client cho mỗi backend.** Coi chúng như các singleton tồn tại lâu dài —
  tạo lại khi render sẽ phá hủy cache và kết nối.
- **Invalidate với bộ lọc rộng nhất hợp lý.** Các mutation ảnh hưởng đến
  nhiều view nên gọi `invalidateQueries({ queryKey })`
  ở prefix dùng chung rộng nhất.
- **Dùng `select` để trích xuất từng phần dữ liệu.** Giảm số lần re-render khi
  chỉ một phần của `data` thay đổi.
- **`keepPreviousData`** cho phân trang/lọc để UI không bị
  nháy trống giữa các key.
- **Optimistic update** để phản hồi nhanh; rollback trong
  `onError`; invalidate trong `onSettled`.
- **`enabled: false`** cho các query có điều kiện — tốt hơn việc
  return sớm khỏi component (giữ nguyên cache + thứ tự hook).

## Các anti-pattern {#anti-patterns}

- **Gọi `useQuery` bên trong vòng lặp/câu lệnh điều kiện.** Quy tắc của React hook
  — hãy dùng `useQueries` cho một tập hợp động.
- **Lưu kết quả query vào state của component.** Làm mất tác dụng chia sẻ
  cache; thay vào đó hãy đọc trực tiếp từ cache.
- **Tìm dùng hook `useSuspenseQuery`.** Hook này không tồn tại —
  hãy truyền `suspense: true` vào `useQuery`.
- **Truyền trực tiếp mảng key vào `invalidateQueries`.** Nó nhận một
  đối tượng `QueryFilters`: `{ queryKey: [...] }`.
- **Tự viết logic retry chồng lên retry của provider.** Việc retry kép
  sẽ khuếch đại tải khi xảy ra lỗi.
- **Mount `<MultiBackendProvider>` theo từng route.** Đây là state cấp ứng dụng
  — chỉ mount một lần ở gốc ứng dụng.
- **Polling thay vì dùng `useSubscription`** khi server có phát
  sự kiện. Subscription tiết kiệm tài nguyên hơn và phản hồi tức thì hơn.

## Xem thêm {#see-also}

- [netron-browser](./browser.md) — lớp transport bên dưới
- [Bộ nhớ đệm](./caching.md) — cơ chế bên trong của cache + invalidation
- [SSR](./ssr.md) — render phía server + hydration
- [Kiểm thử](./testing.md) — test provider + các mock
- [Multi-backend](./multi-backend.md) — định tuyến đa server
- [Prism](../prism/index.md) — các UI component kết hợp cùng những hook này
- [Tổng quan Frontend](../overview.md) — bức tranh tổng thể ba package
