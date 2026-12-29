---
sidebar_position: 8
id: "vi/frontend/netron/multi-backend"
slug: "/vi/docs/frontend/netron/multi-backend"
title: "Đa backend"
description: "Một frontend, nhiều máy chủ Netron — định tuyến, hook, thành phần giao diện."
locale: "vi"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "654edd3a933c7fb5"
---

# Đa backend {#multi-backend}

Khi ứng dụng giao tiếp với nhiều backend Netron — thường gặp trong kiến trúc phân tán (fan-out) — hãy khởi tạo một client cho tất cả các backend đó và truyền nó vào `MultiBackendProvider`.

Có hai đặc điểm xuất phát từ cấu trúc của client này mà bạn nên biết trước khi xem các ví dụ. Các backend nằm sau **một `baseUrl` duy nhất, được phân tách theo đường dẫn** — tức là một gateway có `/auth`, `/media`, `/streams` bên dưới, chứ không phải mỗi hostname một client. Ngoài ra, provider không tự tạo client: nó nhận vào client do bạn khởi tạo, nhờ vậy cùng một client đó có thể được sử dụng bên ngoài React (trong worker, lượt chạy SSR, hoặc kiểm thử) mà không cần cấu hình lại lần thứ hai.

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

Một mẫu chuỗi (string pattern) so khớp theo **tiền tố**, không phải dạng glob — xem [Mẫu định tuyến](#routing-patterns). Một lời gọi không khớp với mẫu nào sẽ đi tới `defaultBackend`; nó không ném ra lỗi.

## Backend mặc định {#default-backend}

`defaultBackend` là nơi tiếp nhận mọi yêu cầu không được định tuyến riêng, và trên thực tế nó là bắt buộc — nếu không có tùy chọn này, backend đầu tiên trong cấu hình sẽ được sử dụng, khiến hành vi dự phòng phụ thuộc vào thứ tự khóa.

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

Bất kỳ lời gọi nào không khớp sẽ được định tuyến đến `defaultBackend`. Điều này hữu ích khi phần lớn các service nằm trên một backend chính và chỉ có một vài service được tách riêng ra.

## Hook service theo từng backend {#per-backend-service-hooks}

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

`useBackendService(backend, service)` chỉ định rõ ràng một backend; cơ chế so khớp mẫu của router sẽ được bỏ qua. Khi truyền `autoConnect: true` cho `useBackend` hoặc `useBackendService`, quá trình tự động kết nối sẽ dừng lại nếu backend đó đã ghi nhận lỗi từ chối kết nối (`backendState?.error`), giúp ngăn ngừa vòng lặp kết nối lại vô hạn; hãy gọi tường minh `connect()` để thử lại sau khi bị từ chối.

## `useService` được định tuyến {#routed-useservice}

Khi bạn sử dụng dạng được định tuyến, router sẽ tự phân giải backend từ tên service:

```tsx
import { useService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const users = useService<UserService>('users');
  const { data } = users.getUser.useQuery([userId]);
}
```

Dạng dựa trên router được khuyến nghị sử dụng — các component không cần biết một service đang nằm trên backend nào; cấu hình định tuyến chính là bản hợp đồng giữa các phần.

## Hook theo từng backend {#per-backend-hooks}

| Hook | Mục đích |
| ---- | ------- |
| `useBackend(name)` | Lấy backend client đã định kiểu theo tên |
| `useBackendConnectionState(name)` | Trạng thái kết nối của từng backend |
| `useBackendService(backend, service)` | Service đã định kiểu từ một backend cụ thể |
| `useBackendQuery(backend, query)` | Truy vấn (query) tới một backend cụ thể |
| `useBackendMutation(backend, mutation)` | Biến đổi (mutation) tới một backend cụ thể |
| `useAllBackendsConnected()` | Trả về true khi và chỉ khi tất cả backend đã kết nối |
| `useAnyBackendConnected()` | Trả về true khi và chỉ khi có ít nhất một backend đã kết nối |
| `useMultiBackendContext()` | Toàn bộ giá trị context (nâng cao) |
| `useMultiBackendConnectionState()` | Trạng thái kết nối của tất cả các backend |

## Render theo trạng thái kết nối {#connection-aware-rendering}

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

Dùng `RequireAllBackends` hoặc `RequireAnyBackend` để kiểm tra mọi backend trong provider. Đối với một tập con được chỉ định theo tên, hãy truyền `backends` và `requireAll` vào `MultiBackendConnectionAware`. Các component con bên trong sẽ được render ngay khi điều kiện đã chọn được thỏa mãn nếu bạn cung cấp giao diện dự phòng cho trạng thái mất kết nối.

## Xác thực theo từng backend {#per-backend-auth}

Thuộc tính `auth` của một backend nhận vào một thực thể `AuthenticationClient` mà bạn đã tạo sẵn, hoặc `AuthOptions` để client tự khởi tạo một thực thể:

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

Bỏ qua `auth` là cách để một backend hoạt động không cần xác thực; không có tùy chọn `auth: false`.

Chỉ dùng chung một `AuthenticationClient` giữa các backend khi chúng chấp nhận cùng một thông tin xác thực. Hãy gán các client riêng biệt cho các danh tính riêng biệt. Ví dụ trên lưu token trong bộ nhớ. Hãy sử dụng bộ điều hợp `LocalTokenStorage` tường minh khi ứng dụng yêu cầu lưu trữ bền vững trên trình duyệt.

## Kiểm tra tình trạng hoạt động {#health-checks}

`BackendPool` — lớp nằm bên dưới client — có thể thăm dò định kỳ các backend của nó thông qua `enableHealthChecks` (mặc định tắt) và `healthCheckInterval` (30 giây). Tính năng này mang lại **khả năng quan sát, chứ không phải chuyển mạch tự động**.

Không có thành phần nào bên trong thư viện đọc cờ kết quả này: `invoke(backend, service, method)` nhận tên backend trực tiếp từ bên gọi, vì vậy không có quyết định định tuyến nào bị thay đổi bởi kết quả kiểm tra tình trạng. Nơi tiêu thụ duy nhất là các phương thức công khai `getHealthyBackends()` / `getUnhealthyBackends()` — hữu ích cho việc hiển thị chỉ báo trạng thái, và là điểm để bạn tự xây dựng cơ chế chuyển đổi dự phòng (failover) nếu cần.

Do đó không có bản đồ `failover`, không có chính sách `onUnhealthy` và không có hàng đợi yêu cầu. Một lời gọi tới backend đang ngừng hoạt động sẽ thất bại như mọi lời gọi thông thường khác.

:::note{title="Cùng một tùy chọn nhưng mang ý nghĩa khác ở phía máy chủ"}
Multi-backend của `@omnitron-dev/titan` thực sự định tuyến dựa trên tình trạng hoạt động — nó bỏ qua các backend bị đánh dấu là không khỏe mạnh và có bộ ngắt mạch (circuit breaker). Cùng một tên tùy chọn, hai gói trong cùng monorepo, và gói chạy trên trình duyệt là nơi không tự đưa ra quyết định nào.
:::

## Bộ nhớ đệm dùng chung {#shared-cache}

Query engine của provider sở hữu một `QueryCache` duy nhất dùng chung cho mọi backend, bị giới hạn bởi `cacheOptions` (`MultiBackendQueryEngineConfig`, mở rộng `QueryLimits` với `maxConcurrent` mặc định là `16` và `maxQueued` mặc định là `256`). Khóa cache phân biệt các mục dữ liệu — hãy mã hóa tên backend vào trong khóa (ví dụ: `['auth', 'users', 'getUser', 'u_42']`) khi cùng một tên service tồn tại trên nhiều hơn một backend.

`MultiBackendProvider` đăng ký lắng nghe `client.onQueryScopeChange` (theo dõi các thực thể `AuthenticationClient` đã cấu hình và các thay đổi cấu hình backend) và cũng chấp nhận prop `cacheScope?: string | number` tường minh cho các ranh giới cấp ứng dụng (chẳng hạn như tenant, tổ chức hoặc phiên bản quyền — tuyệt đối không truyền token). Khi phạm vi xác thực hoặc `cacheScope` thay đổi, provider sẽ tạo một `MultiBackendQueryEngine` mới mà không ngắt kết nối hay mở lại các kết nối truyền tải (`pendingConnections` và quyền sở hữu transport vẫn gắn chặt với `client`).

Hủy hiệu lực cache liên backend — client được kết nối cầu sẽ hủy hiệu lực trên bộ nhớ đệm dùng chung:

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

Dành cho JavaScript thuần / web worker / SSR:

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

Để truy cập một backend theo tên thay vì qua định tuyến, `client.backend('media')` trả về `BackendClient` tương ứng của nó. Việc import `createMultiBackendClient` / `MultiBackendClient` từ `@omnitron-dev/netron-browser/client/multi-backend` (hoặc `BackendClient` từ `@omnitron-dev/netron-browser/client/backend`) sẽ trì hoãn việc tải transport sao cho chỉ mô-đun client HTTP hoặc WebSocket đã cấu hình mới được import động trong lần gọi `connect()` / `invoke()` đầu tiên, chia sẻ quá trình khởi tạo đồng thời và thu hồi các lượt import đang chờ (`DOMException('Backend disconnected', 'AbortError')`) nếu `disconnect()` hoặc `destroy()` chạy trước. Danh tính hàm khởi tạo được bảo toàn xuyên suốt từ root, `/client`, `/client/backend`, cho đến `/client/multi-backend`. Bản thân `BackendPool` — lớp nằm bên dưới — chỉ đóng vai trò là sổ đăng ký: `get(name)`, `connect(name)`, `connectAll()`, không có cơ chế định tuyến riêng.

`MultiBackendProvider` sử dụng chính client này — logic định tuyến nằm trong client, còn provider chỉ bổ sung phần kết nối đăng ký của React. Sự tách biệt đó là lý do client ở trên hoạt động nguyên vẹn trong một worker hoặc lượt chạy SSR.

## Mẫu định tuyến {#routing-patterns}

Không phải glob. Một mẫu chuỗi so khớp theo **tiền tố** (hoặc khớp chính xác); bất kỳ biểu thức nào phức tạp hơn sẽ dùng `RegExp`. Các mẫu được thử theo thứ tự mảng và mẫu khớp đầu tiên sẽ thắng — độ dài không đóng vai trò gì.

| Mẫu | Khớp với | Không khớp với |
| ------- | ------- | -------------- |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | chính xác tên đó, và bất kỳ tên nào bắt đầu bằng nó | — |

`'users.*'`, `'*.public'` và `'**'` ở đây chỉ là các chuỗi thông thường: `*` không mang ý nghĩa đặc biệt nào, vì vậy `'users.*'` chỉ khớp với một service có tên bắt đầu theo đúng nghĩa đen là `users.*…`. Để xử lý "mọi thứ còn lại", hãy thiết lập `defaultBackend` — đó là cơ chế dự phòng, và nó được áp dụng bất cứ khi nào không có ánh xạ tường minh và không có mẫu nào khớp.

Thứ tự phân giải: `routing.services` (khớp chính xác, thắng tuyệt đối) → `routing.patterns` (theo thứ tự) → `defaultBackend`.

Không có dạng hàm (function form): `routing` nhận vào `services` và `patterns`, và một mẫu `RegExp` là lối thoát cho bất kỳ trường hợp nào mà tiền tố không thể biểu diễn được.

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

`@omnitron-dev/prism/netron` tái xuất trực tiếp `MultiBackendProvider` từ `@omnitron-dev/netron-react` (cùng với `createMultiBackendClient`, `useNetronSensitiveQuery`, `SensitiveQueryOptions`, `QueryCapacityError`, `QueryLimits` và các hook của Netron) thành một bề mặt import duy nhất bên cạnh các thành phần giao diện và bảo vệ xác thực của Prism:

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

Đây là một tái xuất chuyển tiếp với hành vi giống hệt `MultiBackendProvider` của `@omnitron-dev/netron-react` — hãy gắn `<PrismProvider>` riêng để sử dụng giao diện và thiết lập của Prism.

## Thực hành tốt nhất {#best-practices}

- **Một `MultiBackendProvider` cho mỗi ứng dụng**, gắn ở gốc (root).
- **Cấu hình định tuyến là bản hợp đồng.** Các component không nên biết chúng đang gọi tới backend nào.
- **Đặt ranh giới backend khớp với các mối quan tâm logic.** Đừng chia nhỏ tùy tiện; chỉ tách khi nhu cầu mở rộng / quyền sở hữu / vòng đời thực sự khác nhau.
- **Dùng chung `AuthenticationClient`** giữa các backend trong kiến trúc phân tán (fan-out).
- **Dùng `RequireBackendConnection`** cho các tuyến đường cần một backend cụ thể đang hoạt động — trải nghiệm thất bại nhanh (fail-fast) tốt hơn trạng thái tải mập mờ.
- **Xử lý trường hợp backend ngừng hoạt động tại nơi bạn có thể hành động.** Client không tự định tuyến tránh khỏi một backend không khỏe mạnh, vì vậy component nào cần tồn tại khi một backend mất kết nối thì phải có giải pháp dự phòng riêng.

## Các mẫu cần tránh {#anti-patterns}

- **Đặt `MultiBackendProvider` theo từng tuyến đường (route).** Làm mất khả năng chia sẻ kết nối và bộ nhớ đệm; phải kết nối lại mỗi lần chuyển tuyến đường.
- **Mỗi backend một `AuthenticationClient`** trong kiến trúc phân tán. Dẫn đến nhiều thực thể, token lệch nhau, và việc đăng xuất không được lan truyền.
- **Dùng một mẫu bắt tất cả (catch-all pattern).** Không có cú pháp glob để viết mẫu như vậy, và `defaultBackend` vốn đã là phương án dự phòng rồi.
- **Ghi cứng tên backend trong các component.** Hãy dùng `useService` (đã định tuyến) để các component luôn độc lập với lớp truyền tải.

## Xem thêm {#see-also}

- [netron-react](./react.md) — các thành phần tương đương cho đơn backend
- [Quản lý xác thực](./auth.md) — xác thực dùng chung giữa các backend
- [Bộ nhớ đệm](./caching.md) — bộ nhớ đệm dùng chung giữa các backend
- [Giao thức truyền tải](./transports.md) — cấu hình truyền tải theo từng backend
