---
sidebar_position: 8
id: "vi/frontend/netron/multi-backend"
slug: "/vi/docs/frontend/netron/multi-backend"
title: "Đa backend"
description: "Một frontend, nhiều máy chủ Netron — định tuyến, hooks, components."
locale: "vi"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "c4bcf2ed3f196b59"
---

# Đa backend {#multi-backend}

Khi ứng dụng giao tiếp với nhiều Netron backend — phổ biến trong kiến trúc
fan-out — hãy tạo một client cho tất cả chúng và truyền
nó vào `MultiBackendProvider`.

Có hai điểm xuất phát từ cấu trúc của client đó mà bạn nên
biết trước khi xem các ví dụ. Các backend nằm sau **một
`baseUrl` duy nhất, được phân tách theo đường dẫn** — chẳng hạn một gateway với `/auth`,
`/media`, `/streams` bên dưới, chứ không phải mỗi hostname một client. Và
provider không tự tạo client: nó nhận một client do bạn tạo,
đó là lý do cùng một client có thể được dùng bên ngoài React (trong worker,
lần chạy SSR, hoặc bài kiểm thử) mà không cần cấu hình thứ hai.

## Thiết lập {#setup}

```tsx
import {
  createMultiBackendClient,
  type MultiBackendClientEvent,
} from '@omnitron-dev/netron-browser/client/multi-backend';
import { MultiBackendProvider, useBackendService }
  from '@omnitron-dev/netron-react';

const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:    { path: '/auth' },
    media:   { path: '/media' },
    streams: { path: '/streams', transport: 'websocket' },
    reports: { path: '/reports', transport: 'http' },
  },
  defaultBackend: 'auth',
  routing: {
    services: { objects: 'media', transforms: 'media' },
    patterns: [
      { pattern: 'users',    backend: 'auth' },
      { pattern: 'sessions', backend: 'auth' },
      { pattern: /^events\./, backend: 'streams' },
    ],
  },
});

function App({ workspaceRevision }: { workspaceRevision: string }) {
  return (
    <MultiBackendProvider
      client={client}
      autoConnect
      cacheScope={workspaceRevision}
      cacheOptions={{ maxConcurrent: 16, maxQueued: 256 }}
    >
      <Outlet />
    </MultiBackendProvider>
  );
}
```

Một chuỗi mẫu khớp theo **tiền tố**, không phải dạng glob — xem
[Các mẫu định tuyến](#routing-patterns). Một lời gọi không khớp
với quy tắc nào sẽ đi đến `defaultBackend`; nó không ném lỗi.

## Backend mặc định {#default-backend}

`defaultBackend` là nơi tiếp nhận mọi thứ chưa được định tuyến, và nó
bắt buộc trên thực tế — nếu thiếu, backend đầu tiên trong
cấu hình sẽ được sử dụng, khiến cơ chế dự phòng phụ thuộc vào thứ tự khóa.

```tsx
const client = createMultiBackendClient({
  baseUrl: '/api',
  backends: {
    main:  { path: '/main' },
    media: { path: '/media' },
  },
  defaultBackend: 'main',
  routing: { services: { objects: 'media' } },
});
```

Mọi thứ không khớp quy tắc sẽ được định tuyến đến `defaultBackend`. Hữu ích khi
phần lớn các dịch vụ nằm trên một backend và chỉ một vài dịch vụ được tách riêng.

## Các hook dịch vụ theo từng backend {#per-backend-service-hooks}

```tsx
import { useBackendService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  const users = useBackendService<UserService>('auth', 'users');
  const { data } = users.getUser.useQuery([userId]);
  return data ? <div>{data.email}</div> : null;
}

function MediaPreview({ id }: { id: string }) {
  const media = useBackendService<MediaService>('media', 'objects');
  const { data } = media.getMetadata.useQuery([id]);
  return data ? <img src={data.thumbnailUrl} /> : null;
}
```

`useBackendService(backend, service)` trỏ tường minh đến một
backend; cơ chế khớp mẫu của router sẽ bị bỏ qua. Khi `autoConnect: true` được
truyền vào `useBackend` hoặc `useBackendService`, quá trình tự động kết nối sẽ dừng nếu
backend đó đã ghi nhận lỗi từ chối kết nối (`backendState?.error`),
giúp ngăn vòng lặp kết nối lại vô hạn; hãy gọi tường minh `connect()` để thử lại sau khi bị
từ chối.

## `useService` được định tuyến {#routed-useservice}

`useService` nhắm đến ngữ cảnh `<NetronProvider>` đơn backend — gọi nó
bên trong `<MultiBackendProvider>` sẽ thất bại vì `MultiBackendQueryEngine` không
cung cấp `invoke()`. Bên trong `<MultiBackendProvider>`, hãy dùng
`useBackendService(backend, service)` (hoặc `useBackendQuery` /
`useBackendMutation`) khi nhắm tới một backend cụ thể, hoặc lấy một
service proxy được giải quyết bởi router từ `useMultiBackend().client.service<T>(name)`
rồi truyền lời gọi của nó vào `useQuery` / `useMutation`:

```tsx
import { useMultiBackend, useQuery } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const { client } = useMultiBackend();
  const users = client.service<UserService>('users');
  const { data } = useQuery({
    queryKey: ['users', 'getUser', userId],
    queryFn: () => users.getUser(userId),
  });
}
```

Định tuyến thông qua `client.service<T>()` giữ cho các component tách biệt khỏi tên
backend — cấu hình định tuyến vẫn là giao ước chung.

## Các hook theo từng backend {#per-backend-hooks}

| Hook | Mục đích |
| ---- | ------- |
| `useBackend(name)` | Lấy backend client đã định kiểu theo tên |
| `useBackendConnectionState(name)` | Trạng thái kết nối của từng backend |
| `useBackendService(backend, service)` | Dịch vụ đã định kiểu từ một backend cụ thể |
| `useBackendQuery(backend, query)` | Truy vấn đến một backend cụ thể |
| `useBackendMutation(backend, mutation)` | Mutation đến một backend cụ thể |
| `useAllBackendsConnected()` | Trả về `true` khi và chỉ khi tất cả các backend đã kết nối |
| `useAnyBackendConnected()` | Trả về `true` khi và chỉ khi có ít nhất một backend đã kết nối |
| `useMultiBackendContext()` / `useMultiBackend()` | Toàn bộ giá trị context (nâng cao; `useMultiBackend` là bí danh; các biến thể an toàn có thể trả về null `useMultiBackendContextSafe` / `useMultiBackendConnectionStateSafe` và các context thô `MultiBackendContext` / `MultiBackendConnectionContext` cũng được export) |
| `useMultiBackendConnectionState()` | Trạng thái kết nối của tất cả các backend |

(`@omnitron-dev/netron-react/hooks` cũng export các bí danh hook dùng ngữ cảnh mặc định
`useQueryDefault`, `useQueriesDefault`, `useInfiniteQueryDefault`,
`useMutationDefault`, `useSubscriptionDefault` và `useServiceDefault`.)

## Kết xuất nhận biết trạng thái kết nối {#connection-aware-rendering}

```tsx
import {
  BackendConnectionAware, BackendStatus, MultiBackendConnectionAware, RequireBackendConnection,
} from '@omnitron-dev/netron-react';

function Operations() {
  return (
    <>
      <RequireBackendConnection backend="media" fallback={<MediaOffline />}>
        <UploadForm />
      </RequireBackendConnection>
      <BackendConnectionAware backend="reports" connecting={<Spinner />}
        disconnected={<OfflineBanner />} error={(cause, retry) => <ErrorCard error={cause} onRetry={retry} />}>
        <Reports />
      </BackendConnectionAware>
      <MultiBackendConnectionAware backends={['auth', 'media']} requireAll disconnected={<OfflineBanner />}>
        <Dashboard />
      </MultiBackendConnectionAware>
      <MultiBackendConnectionAware backends={['auth-primary', 'auth-backup']} requireAll={false} disconnected={<OfflineBanner />}>
        <SignInButton />
      </MultiBackendConnectionAware>
      <BackendStatus backend="streams" showError />
    </>
  );
}
```

Dùng `RequireAllBackends` hoặc `RequireAnyBackend` để kiểm tra mọi backend trong provider. Với một tập con có tên cụ thể, hãy truyền `backends` và `requireAll` vào `MultiBackendConnectionAware`. Các phần tử con của nó chỉ kết xuất khi điều kiện được chọn thỏa mãn nếu bạn cung cấp fallback cho trạng thái mất kết nối.

## Xác thực theo từng backend {#per-backend-auth}

Thuộc tính `auth` của một backend nhận vào một `AuthenticationClient` bạn đã
tạo sẵn, hoặc `AuthOptions` để client tự tạo:

```tsx
import { AuthenticationClient, createMultiBackendClient } from '@omnitron-dev/netron-browser';

const jwtAuth = new AuthenticationClient();

const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:   { path: '/auth',   auth: jwtAuth },
    public: { path: '/public' },          // omit `auth` — no credentials sent
  },
  defaultBackend: 'auth',
});
```

Bỏ qua `auth` là cách để một backend hoạt động không cần xác thực; không
có tùy chọn `auth: false`.

Chỉ dùng chung một `AuthenticationClient` giữa các backend khi chúng chấp nhận cùng thông tin xác thực. Gán các client riêng biệt cho các danh tính riêng biệt. Ví dụ giữ token trong bộ nhớ. Hãy dùng adapter `LocalTokenStorage` tường minh khi ứng dụng cần lưu trữ bền vững trên trình duyệt.

## Kiểm tra sức khỏe {#health-checks}

`BackendPool` — lớp nằm dưới client — có thể thăm dò định kỳ các
backend của nó: `enableHealthChecks` (mặc định tắt) và
`healthCheckInterval` (30 giây). Giá trị mà tính năng này mang lại là **khả năng quan sát,
chứ không phải chuyển đổi lưu lượng**.

Không có thành phần nào bên trong thư viện đọc cờ kết quả đó:
`invoke(backend, service, method)` nhận tên backend từ
bên gọi, nên không có quyết định định tuyến nào thay đổi theo
kết quả kiểm tra sức khỏe. Nơi tiêu thụ duy nhất là các hàm công khai
`getHealthyBackends()` / `getUnhealthyBackends()` — hữu ích để hiển thị
chỉ báo trạng thái, và là nơi để bạn tự xây dựng cơ chế failover.

Vì vậy không có bảng ánh xạ `failover`, không có chính sách `onUnhealthy` và không có
hàng đợi yêu cầu. Một lời gọi đến backend đang ngừng hoạt động sẽ thất bại như mọi
lời gọi khác.

### Rút lưu lượng khỏi một backend theo tên {#draining-a-named-backend}

Để tạm dừng các RPC mới tới một backend cụ thể trong lúc bảo trì hoặc ngừng phục vụ trong khi vẫn
cho phép các lời gọi đang chạy hoàn tất, hãy khởi tạo nó với `draining: true` hoặc gọi
`client.setBackendDraining('core', true)` và kiểm tra
`client.getBackendStatus('core')` (`BackendAdmission`: `{ draining, inFlight }`):

- Các lời gọi mới (bao gồm cả thông qua các service proxy đã lấy trước đó) sẽ từ chối
  ngay lập tức với `TitanError` (`ErrorCode.SERVICE_UNAVAILABLE`,
  `details: { draining: true }`), việc thử lại HTTP auth/mạng sẽ dừng lại, và
  backend bị loại khỏi `getHealthyBackends()` và
  `ServiceRouter.isBackendAvailable()`.
- Các dịch vụ đã định danh **không bao giờ** được định tuyến lại sang backend khác.
- `BackendPool.removeBackend` và `BackendPool.updateBackend` rút mục pool trước đó
  ngay lập tức trước khi chờ `destroy()` để các proxy đang được giữ không thể mở lại trên một
  backend thay thế có cùng tên (`updateBackend` giữ nguyên `draining`
  trừ khi `config.draining` được truyền vào).

### Các WebSocket subscription dưới `MultiBackendProvider` {#multi-backend-subscriptions}

Khi sử dụng [`useSubscription`](./react.md#usesubscription--live-data) bên trong
`MultiBackendProvider`, hãy truyền `backend: '<ws-backend-name>'` trỏ đến một
backend có bật WebSocket (bắt buộc dưới `MultiBackendProvider`, và bị cấm
dưới `NetronProvider` đơn backend). Nếu backend đó khởi tạo lười (lazy),
subscription sẽ tự động gắn vào ở lần `connect` đầu tiên của nó.

:::note{title="Cùng một tùy chọn nhưng có ý nghĩa khác trên máy chủ"}
Multi-backend của `@omnitron-dev/titan` thực sự định tuyến dựa trên trạng thái sức khỏe — nó
bỏ qua các backend được đánh dấu là không khỏe mạnh và có circuit breaker. Cùng một
tên tùy chọn, hai gói trong cùng monorepo, và gói chạy trên trình duyệt
là nơi tùy chọn đó không tự quyết định điều gì.
:::

## Bộ nhớ đệm dùng chung {#shared-cache}

Query engine của provider sở hữu một `QueryCache` duy nhất dùng chung
trên mọi backend, được giới hạn bởi `cacheOptions`
(`MultiBackendQueryEngineConfig`, mở rộng `QueryLimits` với `maxConcurrent`
mặc định là `16` và `maxQueued` mặc định là `256`). Khóa cache phân biệt các mục —
hãy mã hóa tên backend vào khóa (ví dụ `['auth', 'users', 'getUser', 'u_42']`)
khi cùng một tên dịch vụ tồn tại trên nhiều backend.

`MultiBackendProvider` đăng ký lắng nghe `client.onQueryScopeChange` (theo dõi
các thể hiện `AuthenticationClient` đã cấu hình và các thay đổi cấu hình backend) và cũng
chấp nhận prop `cacheScope?: string | number` tường minh cho các ranh giới cấp ứng dụng
(như tenant, tổ chức hoặc phiên bản quyền — tuyệt đối không truyền
token). Khi phạm vi xác thực hoặc `cacheScope` thay đổi, provider sẽ tạo
một `MultiBackendQueryEngine` mới mà không ngắt kết nối hay mở lại các kết nối
transport (`pendingConnections` và quyền sở hữu transport vẫn gắn chặt với
`client`).

Hủy hiệu lực cache liên backend — client được bắc cầu sẽ hủy hiệu lực trên
bộ nhớ đệm dùng chung:

```tsx
import { useNetronClient } from '@omnitron-dev/netron-react';

function CacheManager() {
  const client = useNetronClient();
  return (
    <Button onClick={() => client.invalidateQueries({ queryKey: ['users'] })}>
      Refresh users everywhere
    </Button>
  );
}
```

## Backend pool (không dùng React) {#backend-pool-no-react}

Dành cho vanilla JS / web workers / SSR:

```typescript
import { createMultiBackendClient } from '@omnitron-dev/netron-browser';

// One gateway, several backends behind it — the model is a shared origin
// with a path per backend, not a client per host. That is what makes one
// auth client, one middleware chain and one set of shared options apply
// across all of them.
const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:    { path: '/auth' },
    media:   { path: '/media' },
    streams: { path: '/streams', transport: 'websocket' },
  },
  defaultBackend: 'auth',
  routing: {
    // Explicit mappings win over patterns.
    services: { objects: 'media' },
    // A string pattern is a PREFIX, not a glob — 'users' matches
    // `users`, `users.admin`, `usersLegacy`. Use a RegExp when you need
    // more than that.
    patterns: [
      { pattern: 'users',        backend: 'auth' },
      { pattern: /^events\./,    backend: 'streams' },
    ],
  },
});

const users = client.service<UserService>('users');
const user = await users.getUser('u_42');   // routed to 'auth'
```

Để truy cập một backend theo tên thay vì theo định tuyến, `client.backend('media')`
trả về `BackendClient` của nó. Việc import `createMultiBackendClient` /
`MultiBackendClient` từ `@omnitron-dev/netron-browser/client/multi-backend`
(hoặc `BackendClient` từ `@omnitron-dev/netron-browser/client/backend`) sẽ trì hoãn
việc nạp transport để chỉ module HTTP hoặc WebSocket client đã cấu hình mới được
import động ở lần `connect()` / `invoke()` đầu tiên, dùng chung quá trình khởi tạo
đồng thời và hủy các import đang chờ (`DOMException('Backend disconnected', 'AbortError')`)
nếu `disconnect()` hoặc `destroy()` chạy trước. Danh tính constructor được bảo toàn
giữa root, `/client`, `/client/backend` và `/client/multi-backend`.
`BackendPool` — lớp nằm bên dưới — chỉ đóng vai trò thanh ghi: `get(name)`,
`connect(name)`, `connectAll()`, và không tự có cơ chế định tuyến riêng.

`MultiBackendProvider` nhận chính client này — logic định tuyến
nằm ở client, còn provider chỉ bổ sung lớp kết nối subscription cho React.
Sự tách biệt đó là lý do client ở trên hoạt động nguyên vẹn trong
worker hoặc lần chạy SSR.

## Các mẫu định tuyến {#routing-patterns}

Không phải glob. Một chuỗi mẫu khớp theo **tiền tố** (hoặc khớp chính xác);
mọi thứ biểu đạt phức tạp hơn thì dùng `RegExp`. Các mẫu được thử theo
thứ tự mảng và mẫu khớp đầu tiên sẽ thắng — độ dài không đóng vai trò gì.

| Mẫu | Khớp với | Không khớp |
| ------- | ------- | -------------- |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | chính xác tên đó, và bất kỳ tên nào bắt đầu bằng nó | — |

`'users.*'`, `'*.public'` và `'**'` ở đây chỉ là các chuỗi thông thường:
`*` không mang ý nghĩa đặc biệt, nên `'users.*'` chỉ khớp với dịch vụ
có tên theo đúng nghĩa đen là `users.*…`. Để xử lý "mọi thứ còn lại", hãy đặt
`defaultBackend` — đó là phương án dự phòng, và nó được áp dụng bất cứ khi nào
không có ánh xạ tường minh hay mẫu nào khớp.

Thứ tự phân giải: `routing.services` (khớp chính xác, thắng tuyệt đối) →
`routing.patterns` (theo thứ tự) → `defaultBackend`.

Không có dạng hàm: `routing` nhận `services` và
`patterns`, và mẫu `RegExp` là lối thoát cho bất kỳ
trường hợp nào mà tiền tố không thể diễn đạt.

```typescript
routing: {
  patterns: [
    { pattern: /^Auth/,  backend: 'auth' },
    { pattern: /^Media/, backend: 'media' },
  ],
},
defaultBackend: 'default',
```

## Tích hợp Prism {#prism-integration}

`@omnitron-dev/prism/netron` re-export trực tiếp `MultiBackendProvider` từ
`@omnitron-dev/netron-react` (cùng với `createMultiBackendClient`,
`useNetronSensitiveQuery`, `SensitiveQueryOptions`, `QueryCapacityError`,
`QueryLimits` và các hook Netron) như một bề mặt import thống nhất bên cạnh
các component UI và bảo vệ xác thực của Prism:

```tsx
import { createMultiBackendClient, MultiBackendProvider }
  from '@omnitron-dev/prism/netron';

const client = createMultiBackendClient({
  baseUrl:        '',
  backends: {
    main:    { path: '/api/main' },
    storage: { path: '/api/storage' },
  },
  defaultBackend: 'main',
});

<MultiBackendProvider client={client} autoConnect>
  <Outlet />
</MultiBackendProvider>
```

Đây là một re-export chuyển tiếp với hành vi giống hệt
`MultiBackendProvider` của `@omnitron-dev/netron-react` — hãy mount riêng `<PrismProvider>`
cho phần theme và cài đặt của Prism.

## Thực hành tốt nhất {#best-practices}

- **Một `MultiBackendProvider` cho mỗi ứng dụng**, mount tại gốc ứng dụng.
- **Cấu hình định tuyến là giao ước chung.** Các component không nên
  biết chúng đang gọi tới backend nào.
- **Khớp ranh giới backend với các mối quan tâm logic.** Không chia tách
  tùy tiện; chỉ tách khi nhu cầu mở rộng / quyền sở hữu / vòng đời
  thực sự khác nhau.
- **Dùng chung `AuthenticationClient`** giữa các backend trong kiến trúc
  fan-out.
- **Dùng `RequireBackendConnection`** cho các route cần một backend cụ thể
  hoạt động — UX báo lỗi sớm tốt hơn trạng thái tải mơ hồ.
- **Xử lý việc một backend ngừng hoạt động ở nơi bạn có thể hành động.** Client
  không tự định tuyến lại sang nơi khác khi backend không khỏe mạnh, nên một
  component bắt buộc phải trụ vững khi một backend mất kết nối cần có phương án
  dự phòng riêng.

## Các phản mẫu {#anti-patterns}

- **Đặt `MultiBackendProvider` theo từng route.** Làm mất khả năng dùng chung
  kết nối và cache; gây kết nối lại ở mỗi lần chuyển route.
- **Mỗi backend một `AuthenticationClient`** trong kiến trúc fan-out.
  Tạo ra nhiều thể hiện, token không khớp nhau, và thao tác đăng xuất không
  lan truyền.
- **Dùng mẫu gom tất cả (catch-all).** Không có cú pháp glob để viết mẫu đó,
  và `defaultBackend` vốn đã là phương án dự phòng.
- **Gọi `useService` bên trong `MultiBackendProvider` hoặc gắn cứng tên backend khắp các component.** `useService` chỉ dành cho `<NetronProvider>` đơn backend; bên trong `<MultiBackendProvider>`, hãy định tuyến qua `useMultiBackend().client.service<T>(name)` hoặc gom tên backend vào các domain hook bọc `useBackendService`.

## Xem thêm {#see-also}

- [netron-react](./react.md) — các thành phần tương đương cho một backend
- [Trình quản lý xác thực](./auth.md) — xác thực dùng chung giữa các backend
- [Bộ nhớ đệm](./caching.md) — bộ nhớ đệm dùng chung giữa các backend
- [Các transport](./transports.md) — transport cho từng backend
