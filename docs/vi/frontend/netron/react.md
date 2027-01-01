---
sidebar_position: 4
id: "vi/frontend/netron/react"
slug: "/vi/docs/frontend/netron/react"
title: "Thư viện netron-react"
description: "Các binding React chuẩn production cho Netron RPC — các hook an toàn kiểu, đa backend, xác thực."
locale: "vi"
canonicalId: "frontend/netron/react"
canonicalSha256: "93eed083fb133c35"
---

# Thư viện netron-react {#netron-react}

`@omnitron-dev/netron-react` là **lớp React tùy chọn** được xây dựng trên
nền tảng của [netron-browser](./browser.md). Gói này cung cấp các binding
cho React 18+ / 19: các hook an toàn kiểu cho query, mutation, subscription,
infinite query; bộ nhớ đệm cho query + mutation; hỗ trợ đa backend; hệ thống
xác thực với cơ chế bảo vệ route; và cấu trúc nền tảng cho devtools.

> **Chỉ cài đặt nếu frontend của bạn sử dụng React.** Đối với Vue / Svelte
> / Solid / Angular / Lit / JS thuần — hãy dùng trực tiếp
> [`netron-browser`](./browser.md) và bọc các lệnh gọi bằng các primitive
> reactive của framework bạn đang sử dụng.
>
> **Đừng nhầm lẫn với Netron phía server** tại
> `@omnitron-dev/titan/netron` — đó là một phần của framework Titan.
> Gói này giao tiếp với server thông qua `netron-browser`.

Trong ứng dụng React Server Component, hãy khởi tạo Netron client bên trong
client component chịu trách nhiệm render provider. Các entry point gốc, hook,
xác thực và kiểm thử React vẫn giữ nguyên directive phía client trong gói
đã phát hành. Mã phía server có thể import trực tiếp
`@omnitron-dev/netron-react/cache`, và các bên tiêu thụ dùng CommonJS sẽ
resolve cùng các export của `@omnitron-dev/netron-protocol`
(`TitanError`, `ErrorCode`, `isRetryableError`) như các bên tiêu thụ dùng ESM.

Đã được kiểm chứng đối chiếu với `packages/netron-react/src/` (tầng dữ liệu
đồng nhất trên cả ba hook truy vấn; không có phụ thuộc bên ngoài cho việc
fetch dữ liệu).

```bash
pnpm add @omnitron-dev/netron-react @omnitron-dev/netron-browser
```

`netron-browser` là một peer dependency — hãy cài đặt cả hai.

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

`new NetronReactClient(config)` và factory `createNetronClient(config)` trả về
cùng một React client. Hãy dùng `'websocket'` cho endpoint có listener
WebSocket của Netron. Giá trị mặc định `'auto'` chỉ dành cho React sẽ khởi
tạo HTTP trên server. Ở trình duyệt, nó phải hoàn tất bắt tay WebSocket trước
khi khởi tạo HTTP. Xem [lựa chọn transport](./transports.md#react-transport-selection).

> Tên các trường cấu hình phải chính xác: đó là `cacheTime` (không phải
> `gcTime`), và `retry` chấp nhận một số nguyên **hoặc** một đối tượng
> `RetryConfig` (`{ attempts, initialDelay?, maxDelay?, backoff?,
> retryCondition? }`) — không có `maxAttempts`. `defaults` là một đối tượng
> phẳng, không phải `{ queryOptions: … }`.

## Tổng quan về các hook {#hooks-at-a-glance}

| Hook | Hình thức | Mục đích |
| ---- | --------- | -------- |
| `useQuery` | độc lập hoặc proxy | Lấy dữ liệu có bộ nhớ đệm từ một phương thức dịch vụ |
| `useSensitiveQuery` | độc lập | Lượt đọc riêng tư theo phạm vi lượt truy cập, tự thu hồi khi `pagehide`/hidden/blur, loại trừ khỏi SSR/dehydration và khử trùng lặp khi khôi phục |
| `useMutation` | độc lập hoặc proxy | Lệnh gọi thay đổi dữ liệu hỗ trợ invalidation + cập nhật lạc quan |
| `useInfiniteQuery` | độc lập | Truy vấn phân trang / dựa trên cursor |
| `useQueries` | độc lập | Truy vấn song song — thực thi nhiều truy vấn cùng lúc, tùy chọn `combine` |
| `useSubscription` | độc lập | Đăng ký sự kiện trực tiếp được đồng bộ hóa với state của React |
| `useService` | — | Proxy dịch vụ định kiểu sẵn với `.call` / `.useQuery` / `.useMutation` cho từng phương thức |
| `createServiceHook` | — | `useService` được curry sẵn với tên dịch vụ |

Cùng các hook context:

| Hook | Mục đích |
| ---- | -------- |
| `useNetronClient` / `useNetronClientSafe` | Truy cập client gốc từ context |
| `useNetronConnection` | Trạng thái kết nối dạng reactive |
| `useDefaults` | Đọc các giá trị mặc định ở cấp độ provider |
| `useHydration` | Trạng thái hydration của SSR |

> **Proxy so với dạng độc lập.** Proxy `useService` cung cấp sẵn
> `.call`, `.useQuery` và `.useMutation` trên từng phương thức.
> `useInfiniteQuery`, `useQueries` và `useSubscription` là các **hook độc lập**
> — chúng không phải là phương thức trên proxy. Hãy gọi chúng trực tiếp và
> tự xây dựng `queryKey` / `queryFn` (hoặc `event`).

## `useQuery` — hook truy vấn cốt lõi {#usequery--the-workhorse}

Thông qua proxy định kiểu sẵn (được khuyến nghị — truyền một mảng tham số
theo vị trí; các tùy chọn bỏ qua `queryKey`/`queryFn` vì proxy tự cung cấp
chúng):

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

Kết quả trả về (`QueryResult<T>`):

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

### Theo dõi lượt đọc đã được chấp nhận (`QueryRead`) {#observing-an-accepted-read}

`useQuery`, `useQueries`, `useInfiniteQuery` và `useSensitiveQuery` kế thừa
`QueryRead` (`{ lastReadRevision, isReadConfirmed }`):

- `lastReadRevision` bắt đầu từ `0` và tăng đơn điệu một lần cho mỗi lượt đọc
  cache được chấp nhận trên tất cả các observer (ngay cả khi payload hoặc
  timestamp giống nhau).
- `isReadConfirmed` chỉ bằng `true` khi giá trị đang hiển thị đến từ một lượt
  đọc đã được chấp nhận cho khóa hiện tại: nó giữ nguyên `true` trong quá trình
  làm mới ở nền cho đến lần thất bại đầu tiên, và bị xóa ngay lập tức khi
  backoff thử lại (`onBackoff`), ghi cache cục bộ (`set`/`update`), `invalidate`,
  gặp lỗi, lỗi selection, `initialData`/`placeholderData`/`keepPreviousData`,
  snapshot SSR được hydrate, hoặc khi nối thêm trang mới vào một infinite query
  đã bị vô hiệu hóa (invalidated).
- **Các observer bị vô hiệu hóa thụ động (`QueryObserverOptions`):** `useQuery`
  và `useQueries` cho phép `{ queryKey, enabled: false }` **mà không cần**
  `queryFn` để theo dõi một khóa dùng chung mà không phát sinh tác vụ RPC
  (`refetch()` khi không có `queryFn` sẽ trả về snapshot đã commit hiện tại).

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

Số lần thử lại mặc định là 3 lần và bị giới hạn cứng ở mức `MAX_RETRIES = 10`.
Quá trình thử lại dừng ngay lập tức khi gặp các lỗi không thể thử lại
(`retryable === false`, bao gồm `QueryCapacityError`), lỗi hủy bỏ/abort,
lỗi xác thực, hoặc các mã trạng thái HTTP không thể thử lại (ngoại trừ
`ErrorCode.TOO_EARLY` và các mã có thể thử lại). Khi server trả về một khoảng
thời gian chờ thử lại (`retryAfterMs` hoặc `details.retryAfter`), `fetchWithRetry`
sử dụng `retryDelayFloorMs(err)` từ `@omnitron-dev/netron-protocol` để áp dụng
giá trị lớn hơn giữa độ trễ backoff và khoảng thời gian của server, đồng thời
từ chối ngay nếu thời gian chờ cần thiết vượt quá `maxDelay` hoặc giới hạn
timer (`2_147_483_647` ms). Cơ chế polling theo chu kỳ dùng chung một
`setInterval` cho mỗi `(cache, delay, queryKey)` trên các observer đang mount,
bỏ qua các tick khi `fetchStatus === 'fetching'` (bao gồm các lượt đọc đang
xếp hàng và thời gian chờ backoff thử lại), và tạm dừng ở các tab ẩn trừ khi
đặt `refetchIntervalInBackground: true`.

### Khóa cache {#cache-key}

Ở dạng proxy, khóa có dạng `[service, method, ...args]`. Hai component gọi
cùng một truy vấn sẽ dùng chung dữ liệu; một lần vô hiệu hóa (invalidation)
sẽ làm mới cả hai. Ở dạng độc lập, bạn tự cung cấp trực tiếp `queryKey`.

### `keepPreviousData` {#keeppreviousdata}

Khi `queryKey` thay đổi (phân trang, lọc dữ liệu, chuyển đổi lựa chọn), giữ
lại dữ liệu của khóa trước đó trong lúc khóa mới đang tải thay vì làm trống
màn hình về trạng thái loading. Lần render được giữ lại này được gắn cờ
`isPreviousData: true`:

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

`isPreviousData` trở về `false` ngay khi khóa mới hoàn tất, và
`previousDataRef` gắn kết `{ key, data, dataUpdatedAt }` với nhau để dữ liệu
cũ bị thu hồi ngay lập tức khi khóa gặp lỗi, thay đổi client hoặc bị xóa khỏi
cache. Tính năng này được hỗ trợ trên `useQuery`, `useInfiniteQuery` và cho
từng truy vấn trong `useQueries`. Hãy tắt `keepPreviousData` khi đi qua các
ranh giới tài khoản hoặc quyền hạn để snapshot của chủ thể trước đó không bị
hiển thị trong lúc tải giao diện không được phép (xem
[Bộ nhớ đệm — ranh giới tài khoản và quyền hạn](./caching.md#account-and-permission-boundaries)).

## `useSensitiveQuery` — truy vấn dữ liệu riêng tư theo phiên truy cập {#usesensitivequery}

Hãy sử dụng `useSensitiveQuery<TData, TError>(options: SensitiveQueryOptions<TData, TError>)`
(được export từ `@omnitron-dev/netron-react` và `@omnitron-dev/netron-react/hooks`,
và được re-export dưới tên `useNetronSensitiveQuery` từ `@omnitron-dev/prism/netron`)
khi hiển thị thông tin xác thực, mã khôi phục, số dư ví hoặc các bản ghi nhạy
cảm khác không được phép tồn lưu trong bộ nhớ qua các tab ẩn, khi điều hướng
hoặc khi quyền truy cập thay đổi:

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
cùng với `isSessionActive?: () => boolean`, `clearOnWindowBlur?: boolean` (mặc
định `false`), và `visitKey?: string | number`. Cơ chế tự động thử lại
(`retry: false`), polling, `placeholderData`, `initialData`, `keepPreviousData`,
`refetchOnWindowFocus` và `refetchOnReconnect` đều được cố ý loại bỏ:

- **Rào chắn SSR & khả năng hiển thị:** Trả về trạng thái idle trong SSR, khi
  bị vô hiệu hóa, hoặc khi bị ẩn/mất tiêu điểm (tự động bị loại trừ khỏi
  `QueryCache.dehydrate()`). Khi xảy ra `pagehide`, `visibilitychange` chuyển
  sang ẩn, hoặc `blur` (khi `clearOnWindowBlur: true`, bao gồm cả việc cưỡng
  chế các blur bị bỏ sót qua `document.hasFocus()`), hook sẽ thu hồi đồng bộ
  thông qua `flushSync`, xóa các mục cache riêng tư và hủy các lượt đọc đang
  chờ. Rào chắn `pagehide` vẫn duy trì qua các lần unmount observer và các lượt
  truy cập mới cho đến khi sự kiện `pageshow` xảy ra.
- **Cô lập lượt truy cập & cache:** Lưu trữ các mục trong các namespace cache
  riêng tư được đánh khóa theo chính sách, thế hệ và `visitKey`, cô lập hoàn
  toàn với các mục `useQuery` thông thường có cùng `queryKey` công khai, và
  không bao giờ lấy dữ liệu mầm lúc mount từ một reader đang rời đi. Các lệnh
  công khai `remove`, `invalidate`, `cancelAll` và thu hồi 401/403 vẫn tác động
  tới mọi biến thể nhạy cảm đang hoạt động khớp với `queryKey` công khai đó.
- **Khử trùng lặp khi khôi phục & `refetch()`:** Khi quay lại qua `pageshow` /
  visible / focus, hệ thống kích hoạt một lượt đọc mới dùng chung cho mỗi
  cache, chính sách, lượt truy cập và khóa bất kể `staleTime`. Gọi `refetch()`
  sẽ thu hồi kết quả riêng tư hiện tại một cách đồng bộ trên tất cả các observer
  đang chia sẻ và hủy mọi lượt đọc trước đó trước khi fetch lại (một lần làm
  mới thất bại sẽ xóa `data` về `undefined`). Khi observer cuối cùng unmount,
  các kết quả đã hoàn tất sẽ hết hạn ngay lập tức trong khi các lượt đọc đang
  chạy (in-flight) giữ lại một microtask để React StrictMode kết nối lại.

## `useMutation` — cho các thao tác ghi {#usemutation--for-writes}

Thông qua proxy (`mutationFn` được cung cấp tự động; đối số của `mutate` chính
là đối số của phương thức):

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
| `isLoading` | Đang chạy (**không** phải `isPending`) |
| `isIdle` / `isSuccess` / `isError` | Các cờ trạng thái |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | Kết quả, lỗi, các biến truyền vào gần nhất |
| `context` | Giá trị trả về từ `onMutate` |
| `reset()` | Đặt lại trạng thái về `idle` |

Các tùy chọn: `mutationFn` (chỉ dành cho dạng độc lập), `mutationKey`, `onMutate`,
`onSuccess(data, variables, context)`, `onError(error, variables, context)`,
`onSettled(data, error, variables, context)`, `retry`, `retryDelay`, và
`invalidateQueries: QueryKey[]` (được làm mới khi thành công).

### Cập nhật lạc quan (Optimistic updates) {#optimistic-updates}

Cache được truy cập thông qua `client.getQueryCache()` để đọc/ghi trực tiếp
(`get` / `set`), và bản thân client cũng cung cấp các hàm hỗ trợ `*Queries`
(`cancelQueries`, `invalidateQueries`):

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

`useSubscription` là một hook **độc lập, dựa trên sự kiện** (nó không phải là
một phương thức trên service proxy). Hook này sử dụng các wire task gốc của
Netron (`CORE_TASK_SUBSCRIBE`, `CORE_TASK_UNSUBSCRIBE`, `CORE_TASK_EMIT` gửi về)
khi kết nối lần đầu và khi kết nối lại, hoạt động tốt dưới cả `<NetronProvider>`
(bỏ qua `backend`) và `<MultiBackendProvider>` (truyền `backend` trỏ tới tên
một WebSocket backend), đồng thời trả về các đối số `emit` từ server dưới dạng
một tuple:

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

`SubscriptionResult`: `data` (mục dữ liệu mới nhất), `history` (các mục đã nhận,
giới hạn tối đa 100), `isConnected`, `isSubscribed`, `status`
(`SubscriptionStatus`: `'idle' | 'disconnected' | 'pending' | 'accepted' | 'refused' | 'unconfirmed'`),
`generation` (bộ đếm đơn điệu cho mỗi kết nối), `gap` (bộ đếm các sự kiện bị lỡ),
`error`, `unsubscribe()`, `resubscribe()`, `clearHistory()`. Các tùy chọn:
`event` (bắt buộc), `backend` (bắt buộc dưới `MultiBackendProvider`, bị cấm dưới
`NetronProvider`), `filter`, `transform`, `buffer` (`{ size, timeout, strategy }`),
`enabled`, `onData`, `onGap(reason: SubscriptionGap)`, `onError`, `onConnect`,
`onDisconnect`.

`isSubscribed` và `onConnect` **chỉ kích hoạt sau khi nhận được phản hồi `accepted`
từ server** (`null`/`undefined` hoặc `{ success: true }`): phản hồi từ chối từ
xa sẽ đặt `status: 'refused'`, trong khi lỗi transport/timeout hoặc payload
không hợp lệ sẽ đặt `'unconfirmed'`. Gọi `resubscribe()` sẽ thử lại một
subscription bị từ chối hoặc chưa được xác nhận theo yêu cầu, và việc hủy đăng
ký sẽ hủy các cập nhật hook đang được đệm. Hãy hoàn tất một lượt đọc có thẩm
quyền cho backend, sự kiện, phạm vi truy cập, `generation` và `gap` hiện tại
trước khi tạm dừng HTTP polling dự phòng.

## `useInfiniteQuery` — phân trang {#useinfinitequery--pagination}

Hook độc lập. Cung cấp `queryKey`, một `queryFn` nhận
`pageParam` đã định kiểu, `getNextPageParam` và `initialPageParam`:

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
`isSuccess`, `isPreviousData`, `lastReadRevision`, `isReadConfirmed`, `refetch()`. Các tùy chọn cũng chấp nhận
`getPreviousPageParam`, `staleTime`, `cacheTime`, `enabled`,
`retry`, `onSuccess(data)` / `onError`, cùng với `suspense`,
`useErrorBoundary` và `keepPreviousData` (ngữ nghĩa giống hệt
`useQuery`).

> Các kiểu dữ liệu cho infinite-query (`InfiniteQueryOptions`,
> `InfiniteQueryResult`, `InfiniteData`,
> `InfiniteQueryFunctionContext`) được export từ root của gói.

## `useQueries` — đọc song song {#usequeries--parallel-reads}

Hook độc lập. Mỗi mục là một **cấu hình query đầy đủ** (`queryKey`
+ `queryFn`, kèm bất kỳ tùy chọn riêng nào cho từng query) — không phải dạng
`{ service, method, args }`. Tùy chọn `combine` cho phép rút gọn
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

Mỗi mục là một `QueryObserverResult<T>` (cùng cấu trúc với
`QueryResult`, bao gồm `isPreviousData`, `lastReadRevision` và
`isReadConfirmed`, đồng thời chấp nhận các mục thụ động `{ queryKey, enabled: false }`
không có `queryFn`); tất cả các query được kích hoạt
song song. `suspense`, `useErrorBoundary` và `keepPreviousData`
được áp dụng **cho từng query riêng lẻ**.

## Suspense + error boundary {#suspense--error-boundaries}

**Không** có hook `useSuspenseQuery`. Suspense là một **tùy chọn**
trên các hook hiện có — `suspense: true` khiến hook throw tác vụ
fetch đang chạy để `<Suspense>` boundary gần nhất hiển thị
fallback cho đến khi dữ liệu được resolve:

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

`useErrorBoundary` throw lại lỗi query lên React
error boundary gần nhất thay vì trả về trong `error`. Tùy chọn này nhận một
giá trị boolean hoặc một hàm kiểm tra `(error) => boolean` để chuyển tiếp lỗi
có chọn lọc:

```tsx
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => (errorStatus(err) ?? err.httpStatus ?? 0) >= 500, // escalate only server errors
});
```

Cả `suspense` lẫn `useErrorBoundary` đều được hỗ trợ trên `useQuery`,
`useInfiniteQuery` và cho từng query trong `useQueries`. (Khi bật `suspense`,
lỗi query sẽ tự động được chuyển lên error boundary.)

## `useService` — proxy định kiểu {#useservice--typed-proxy}

Điểm vào được khuyến nghị. Trả về một proxy mà mọi phương thức đều
cung cấp `.call`, `.useQuery` và `.useMutation`:

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

Kiểu dữ liệu được suy xuất trực tiếp từ interface đã import — không cần đồng bộ schema,
không cần sinh mã nguồn (codegen), không bị lệch cấu trúc dữ liệu. (`useInfiniteQuery`, `useQueries` và
`useSubscription` là các hook độc lập — xem các mục tương ứng của chúng.)

### Hook service tùy chỉnh {#custom-service-hook}

```tsx
import { createServiceHook } from '@omnitron-dev/netron-react';

export const useUsers = createServiceHook<UserService>('users');

function Component() {
  const users = useUsers();
  const { data } = users.getUser.useQuery([id]);
}
```

`createServiceHook(name, defaultOptions?)` là phiên bản curry hóa của `useService`
với tên service cố định — hữu ích khi nhiều component cùng gọi đến một
service.

## Xác thực {#authentication}

`@omnitron-dev/netron-react/auth` cung cấp auth context và các route
guard. Cấu hình provider với một khối `config` và hàm xử lý
`onLogin` thực hiện việc đăng nhập thực tế (ví dụ bằng cách chạy
Netron auth core-task của bạn) và trả về `AuthResult`:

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

`useAuth()` trả về `{ isAuthenticated, user, login, logout,
refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole,
hasAllRoles }`. (`useUser`, `useIsAuthenticated` và
`useAuthRequired` là các selector tiện ích.) `AuthProvider` lắng nghe sự kiện
`cross-tab-sync` từ `AuthenticationClient` và trích xuất `user.roles`
cũng như `user.permissions` trực tiếp từ `AuthContext.roles` / `permissions`.

### Các guard {#guards}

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

Khi ứng dụng giao tiếp với nhiều máy chủ Netron — ví dụ: một máy chủ cho
định danh, một cho media, một cho phân tích — hãy sử dụng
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

`MultiBackendClientOptions` cũng chấp nhận `defaultBackend` và một
khối `shared` (timeout / headers / auth áp dụng cho tất cả backend);
`routing` hỗ trợ `patterns` và ánh xạ `services` tường minh.

### Các hook nhận biết backend {#backend-aware-hooks}

| Hook | Mục đích |
| ---- | -------- |
| `useBackend(name)` | Lấy backend client đã định kiểu theo tên |
| `useBackendConnectionState(name)` | Trạng thái kết nối theo từng backend |
| `useBackendService(backend, service)` | Service đã định kiểu từ một backend cụ thể |
| `useBackendQuery(backend, query)` | Query tới một backend cụ thể |
| `useBackendMutation(backend, mutation)` | Mutation tới một backend cụ thể |
| `useAllBackendsConnected()` | True khi và chỉ khi tất cả backend đã kết nối |
| `useAnyBackendConnected()` | True khi và chỉ khi có ít nhất một backend đã kết nối |

### Các component nhận biết backend {#backend-aware-components}

Xem [render theo trạng thái kết nối](./multi-backend.md#connection-aware-rendering) để biết ví dụ hoạt động với một backend được đặt tên đơn lẻ, một nhóm các backend bắt buộc và một cặp failover.

## Render theo trạng thái kết nối (backend đơn) {#connection-aware-rendering-single-backend}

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
`QueryCache` (thông qua `client.getQueryCache()`) cung cấp thao tác đọc/ghi
theo từng khóa.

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
| `invalidateQueries(filters?)` | Đánh dấu các query khớp là cũ (stale); các component đang subscribe sẽ refetch |
| `removeQueries(filters?)` | Xóa các query khớp khỏi cache |
| `cancelQueries(filters?)` | Hủy các query khớp đang chạy |
| `prefetchQuery(queryKey, (signal) => ..., { staleTime? })` | Làm ấm cache mà không cần render (khử trùng lặp với request đang chạy; bỏ qua khi hàng đợi đọc đã đầy) |
| `resetQueryScope()` / `getQueryScopeRevision()` | Xóa cache query + mutation và tăng số revision của phạm vi để `<NetronProvider>` mount lại các observer mà không cần kết nối lại |
| `clear()` | Xóa toàn bộ |
| `getQueryCache()` / `getMutationCache()` | Các cache bên dưới (`getQueryCache().getReadStats()` trả về các bộ đếm tiếp nhận lượt đọc tổng hợp) |
| `getQueryState(queryKey)` | Đọc toàn bộ trạng thái của một query |
| `dehydrate()` / `hydrate(state)` | SSR (xem bên dưới) |

Các phương thức của `QueryCache` (để đọc/ghi trực tiếp trong `onMutate`):

| Phương thức | Tác dụng |
| ----------- | -------- |
| `get(queryKey)` | Đọc dữ liệu đã cache mà không subscribe |
| `set(queryKey, data, staleTime?)` | Ghi vào cache |
| `invalidate(queryKey)` | Đánh dấu một khóa là cũ |
| `remove(queryKey)` | Xóa một khóa |
| `findAll(filters?)` | Liệt kê các query khớp |
| `cancelAll(filters?)` | Hủy các query khớp đang chạy |
| `subscribe(queryKey, observer, cacheTime?)` | Đăng ký theo dõi thay đổi ở mức thấp |

Bộ lọc là một đối tượng `QueryFilters` — `{ queryKey?, exact?,
status?, stale?, fetching?, predicate? }` — **không phải** một mảng khóa
thuần túy. Khớp khóa một phần (partial key matching) là mặc định:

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
cho các component cần tránh lỗi lệch hydration trong lần render đầu tiên.
`<NetronProvider>` cũng bảo vệ quá trình hydrate `dehydratedState` trước
các thay đổi phạm vi query xảy ra giữa lần render đầu và lúc thực thi effect để
dữ liệu SSR cũ không bị áp dụng sau khi reset auth hoặc phạm vi.

## Quản lý state {#state-management}

`netron-react` **không** đi kèm thư viện quản lý state đa năng.
(Một module atom `state/` nội bộ trước đây đã bị gỡ bỏ — không có
subpath `@omnitron-dev/netron-react/state`.) Đối với UI state cục bộ,
hãy dùng các primitive có sẵn của React; đối với store cấp ứng dụng, ưu tiên dùng
`createPrismStore` / `createPersistedStore` của Prism từ
`@omnitron-dev/prism/state` (lưu trữ bền vững có nhận biết phiên bản). State từ server
thuộc về query cache, không phải trong một
store tách biệt.

## Devtools {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **Đã tạo khung, chưa render.** `NetronDevtools` hiện tại là
> một placeholder trả về `null` (phần triển khai bảng điều khiển đầy đủ đang
> chờ hoàn thiện). Subpath `/devtools` cũng export các hàm hỗ trợ ghi log
> (`setLogger`, `getLogger`, `setLogLevel`, `log`) và kiểu
> `DevToolsConfig`. Chưa nên phụ thuộc vào bảng điều khiển devtools trực quan
> ở thời điểm này.

## Kiểm thử {#testing}

`@omnitron-dev/netron-react/test` cung cấp một test provider trong bộ nhớ
cùng các hàm hỗ trợ mock (không cần WebSocket / fetch thực tế):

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

`TestNetronProvider` nhận `testConfig` (từ đó nó tạo ra một
client) hoặc một `client` do bạn tự tạo bằng
`createTestClient` — không có prop `services`. Các mock được
khớp theo cặp `service.method` và phản hồi bằng một `response` **tĩnh**
hoặc một `error` được throw ra; `delay` cấu hình cho từng mock,
`defaultDelay` là giá trị dự phòng. Không có dạng hàm theo từng lần gọi,
vì vậy mock nào có kết quả phụ thuộc vào tham số đầu vào nên được đặt trong một
client tự dựng thay vì dùng ở đây.

`createMockService<T>(implementations)` là một công cụ tách biệt và
nhận **một** tham số — đối tượng chứa phần triển khai các phương thức,
có thể mang tính động. Nó trả về một đối tượng stub thuần túy để truyền vào
nơi cần một instance service; nó không đăng ký
bất cứ thứ gì với provider.

Đối với hook, `createWrapper(client?, testConfig?)` trả về một
wrapper cho `renderHook` bao quanh cùng provider đó.

Các thành phần khác cũng được export: `createTestClient`, các hàm hỗ trợ query
`waitForQuery` / `createQueryKey`, các hàm hỗ trợ kiểm chứng (assertion)
`expectLoading` / `expectSuccess` / `expectError`, và các tiện ích timer
`advanceTimersAndFlush` / `nextTick`.

## Các subpath {#subpaths}

Gói này export chính xác các entry point sau:

| Subpath | Nội dung |
| ------- | -------- |
| `@omnitron-dev/netron-react` | Root — client, provider, tất cả các hook (`useSensitiveQuery`, `SensitiveQueryOptions`), `QueryRead`, `QueryObserverOptions`, `SubscriptionStatus`, `SubscriptionGap`, `SubscriptionObserver`, `SubscriptionReading`, các lớp cache (`QueryCapacityError`, `QueryLimits`), đa backend, các context hook |
| `@omnitron-dev/netron-react/hooks` | Riêng các hook độc lập (`useQuery`, `useSensitiveQuery`, `useMutation`, …) |
| `@omnitron-dev/netron-react/cache` | `QueryCache`, `MutationCache`, `SubscriptionManager`, `QueryCapacityError`, `QueryLimits`, các tiện ích khóa |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`, `useAuth`, các guard (`AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`) |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools` (placeholder) + các hàm hỗ trợ ghi log |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`, `createMockService`, các tiện ích kiểm thử |

`NetronReactClient`, `MultiBackendProvider`, các hook đa backend
và `useService` đều nằm ở entry **root** — không có
subpath `/core`, `/service`, `/multi-backend` hay `/state`.

## Thực hành tốt nhất {#best-practices}

- **Ưu tiên `useService` hơn `useQuery` thuần.** Kiểu dữ liệu được suy xuất từ
  interface; việc refactor được an toàn.
- **Một client cho mỗi backend.** Coi chúng như các singleton sống lâu —
  tạo lại mỗi lần render sẽ phá hủy cache và kết nối.
- **Invalidate với bộ lọc rộng nhất hợp lý.** Các mutation
  ảnh hưởng đến nhiều view nên gọi `invalidateQueries({ queryKey })`
  ở tiền tố chung rộng nhất.
- **Dùng `select` để trích xuất từng phần dữ liệu.** Giảm số lần re-render khi
  chỉ một phần của `data` thay đổi.
- **`keepPreviousData`** cho phân trang/lọc dữ liệu để UI không bị
  nháy trống giữa các khóa.
- **Optimistic update** để phản hồi nhanh; rollback trong
  `onError`; invalidate trong `onSettled`.
- **`enabled: false`** cho các query có điều kiện — tốt hơn việc
  return sớm khỏi component (giữ nguyên cache và thứ tự hook).

## Các anti-pattern {#anti-patterns}

- **Gọi `useQuery` bên trong vòng lặp/câu điều kiện.** Quy tắc của
  React hook — hãy dùng `useQueries` cho một tập động.
- **Lưu kết quả query vào state của component.** Làm mất tác dụng chia sẻ
  cache; thay vào đó hãy đọc từ cache.
- **Tìm dùng hook `useSuspenseQuery`.** Hook này không tồn tại —
  hãy truyền `suspense: true` vào `useQuery`.
- **Truyền một mảng khóa thuần vào `invalidateQueries`.** Phương thức này nhận một
  đối tượng `QueryFilters`: `{ queryKey: [...] }`.
- **Tự viết logic retry đè lên retry của provider.** Retry kép
  sẽ khuếch đại tải khi gặp lỗi.
- **Mount `<MultiBackendProvider>` theo từng route.** Đây là state cấp
  ứng dụng — chỉ mount một lần ở root.
- **Polling thay cho `useSubscription`** khi server có phát
  sự kiện. Subscription tiết kiệm chi phí hơn và phản hồi tức thì hơn.

## Xem thêm {#see-also}

- [netron-browser](./browser.md) — lớp transport nền tảng
- [Bộ nhớ đệm](./caching.md) — cơ chế bên trong bộ nhớ đệm và vô hiệu hóa cache
- [SSR](./ssr.md) — kết xuất phía máy chủ và hydration
- [Kiểm thử](./testing.md) — test provider và mock
- [Đa backend](./multi-backend.md) — định tuyến đa máy chủ
- [Prism](../prism/index.md) — các thành phần UI kết hợp với các hook này
- [Tổng quan Frontend](../overview.md) — bức tranh tổng thể của ba package
