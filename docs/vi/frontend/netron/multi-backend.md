---
sidebar_position: 8
id: "vi/frontend/netron/multi-backend"
slug: "/vi/docs/frontend/netron/multi-backend"
title: "Đa backend"
description: "Một frontend, nhiều máy chủ Netron — định tuyến, hook và component."
locale: "vi"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "57ad42965d2df352"
---

# Đa backend {#multi-backend}

Khi ứng dụng giao tiếp với nhiều backend Netron — phổ biến trong kiến trúc fan-out — hãy khởi tạo một client cho tất cả các backend đó rồi truyền vào `MultiBackendProvider`.

Có hai điểm quan trọng xuất phát từ cấu trúc của client này mà bạn nên biết trước khi xem các ví dụ. Các backend nằm phía sau **cùng một `baseUrl`, phân tách theo đường dẫn** — chẳng hạn một gateway có `/auth`, `/media`, `/streams` bên dưới, chứ không phải mỗi hostname một client riêng. Ngoài ra, provider không tự tạo client mà nhận vào client do bạn khởi tạo; nhờ vậy, chính client đó có thể được dùng bên ngoài React (trong worker, lượt chạy SSR hoặc bài kiểm thử) mà không cần cấu hình lần thứ hai.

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

Một chuỗi mẫu sẽ khớp theo **tiền tố (prefix)** chứ không phải theo glob — xem [Các mẫu định tuyến](#routing-patterns). Lời gọi không khớp với bất kỳ mẫu nào sẽ đi tới `defaultBackend`; hệ thống sẽ không ném ra ngoại lệ.

## Backend mặc định {#default-backend}

`defaultBackend` là nơi tiếp nhận mọi yêu cầu chưa được định tuyến, và trong thực tế tùy chọn này gần như bắt buộc — nếu thiếu nó, backend đầu tiên trong cấu hình sẽ được chọn, khiến hành vi dự phòng phụ thuộc vào thứ tự khóa.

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

Mọi yêu cầu không khớp sẽ định tuyến về `defaultBackend`. Điều này hữu ích khi phần lớn dịch vụ nằm trên một backend chính và chỉ một vài dịch vụ được tách riêng.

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

`useBackendService(backend, service)` trỏ đích danh đến một backend; quá trình khớp mẫu của bộ định tuyến sẽ được bỏ qua. Khi truyền `autoConnect: true` vào `useBackend` hoặc `useBackendService`, cơ chế tự động kết nối sẽ dừng lại nếu backend đó đã ghi nhận lỗi từ chối kết nối (`backendState?.error`), giúp ngăn vòng lặp kết nối lại vô tận; hãy gọi tường minh `connect()` để thử lại sau khi bị từ chối.

## `useService` được định tuyến {#routed-useservice}

Khi sử dụng dạng có định tuyến, bộ định tuyến sẽ tự phân giải backend dựa trên tên dịch vụ:

```tsx
import { useService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const users = useService<UserService>('users');
  const { data } = users.getUser.useQuery([userId]);
}
```

Dạng dựa trên bộ định tuyến được khuyến nghị sử dụng — các component không cần biết dịch vụ nằm trên backend nào; cấu hình định tuyến chính là hợp đồng giao tiếp.

## Các hook theo từng backend {#per-backend-hooks}

| Hook | Mục đích |
| ---- | ------- |
| `useBackend(name)` | Lấy backend client đã được định kiểu theo tên |
| `useBackendConnectionState(name)` | Trạng thái kết nối của từng backend |
| `useBackendService(backend, service)` | Dịch vụ đã được định kiểu từ một backend cụ thể |
| `useBackendQuery(backend, query)` | Thực hiện truy vấn (query) tới một backend cụ thể |
| `useBackendMutation(backend, mutation)` | Thực hiện thay đổi dữ liệu (mutation) tới một backend cụ thể |
| `useAllBackendsConnected()` | Trả về `true` khi và chỉ khi tất cả các backend đã kết nối |
| `useAnyBackendConnected()` | Trả về `true` khi và chỉ khi có ít nhất một backend đã kết nối |
| `useMultiBackendContext()` / `useMultiBackend()` | Toàn bộ giá trị context (nâng cao; `useMultiBackend` là bí danh; các biến thể an toàn có thể trả về null `useMultiBackendContextSafe` / `useMultiBackendConnectionStateSafe` cùng các raw context `MultiBackendContext` / `MultiBackendConnectionContext` cũng được export) |
| `useMultiBackendConnectionState()` | Trạng thái kết nối của tất cả các backend |

(`@omnitron-dev/netron-react/hooks` cũng export các bí danh hook dùng context mặc định gồm `useQueryDefault`, `useQueriesDefault`, `useInfiniteQueryDefault`, `useMutationDefault`, `useSubscriptionDefault` và `useServiceDefault`.)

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

Sử dụng `RequireAllBackends` hoặc `RequireAnyBackend` để kiểm tra mọi backend trong provider. Với một tập con có tên cụ thể, hãy truyền `backends` và `requireAll` vào `MultiBackendConnectionAware`. Các component con bên trong sẽ chỉ render khi điều kiện đã chọn được thỏa mãn nếu bạn cung cấp fallback cho trạng thái mất kết nối.

## Xác thực theo từng backend {#per-backend-auth}

Thuộc tính `auth` của một backend nhận vào một `AuthenticationClient` do bạn đã tạo sẵn, hoặc `AuthOptions` để client tự khởi tạo:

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

Bỏ qua `auth` là cách để một backend hoạt động ở chế độ không xác thực; không có tùy chọn `auth: false`.

Chỉ dùng chung một `AuthenticationClient` giữa các backend khi chúng chấp nhận cùng thông tin xác thực. Hãy gán các client riêng biệt cho các danh tính khác nhau. Ví dụ trên lưu token trong bộ nhớ. Hãy sử dụng một adapter `LocalTokenStorage` tường minh khi ứng dụng cần lưu trữ bền vững trên trình duyệt.

## Kiểm tra trạng thái hoạt động {#health-checks}

`BackendPool` — lớp nằm bên dưới client — có thể thăm dò định kỳ các backend của nó thông qua `enableHealthChecks` (mặc định tắt) và `healthCheckInterval` (30 giây). Lợi ích mà tính năng này mang lại là **khả năng quan sát (observability), chứ không phải tự động chuyển hướng**.

Không có thành phần nào bên trong thư viện đọc cờ kết quả đó: `invoke(backend, service, method)` nhận tên backend trực tiếp từ phía gọi, nên không có quyết định định tuyến nào bị thay đổi bởi kết quả kiểm tra trạng thái. Các hàm tiêu thụ duy nhất là `getHealthyBackends()` / `getUnhealthyBackends()` công khai — hữu ích để hiển thị chỉ báo trạng thái và là điểm tựa để bạn tự xây dựng cơ chế chuyển đổi dự phòng (failover).

Do đó, không có ánh xạ `failover`, không có chính sách `onUnhealthy` và cũng không có hàng đợi yêu cầu. Một lời gọi tới backend đang ngừng hoạt động sẽ thất bại giống như mọi lời gọi khác.

:::note{title="Cùng một tùy chọn nhưng mang ý nghĩa khác ở phía máy chủ"}
Cơ chế đa backend của `@omnitron-dev/titan` thực sự định tuyến dựa trên trạng thái hoạt động — nó bỏ qua các backend bị đánh dấu không khỏe mạnh và có tích hợp circuit breaker. Cùng một tên tùy chọn, hai gói trong cùng monorepo, và gói chạy trên trình duyệt là nơi tùy chọn này không đưa ra quyết định định tuyến nào.
:::

## Bộ nhớ đệm dùng chung {#shared-cache}

Query engine của provider sở hữu một `QueryCache` duy nhất dùng chung cho mọi backend, được giới hạn bởi `cacheOptions` (`MultiBackendQueryEngineConfig`, mở rộng `QueryLimits` với `maxConcurrent` mặc định `16` và `maxQueued` mặc định `256`). Khóa cache dùng để phân biệt các mục — hãy mã hóa tên backend vào khóa (ví dụ `['auth', 'users', 'getUser', 'u_42']`) khi cùng một tên dịch vụ tồn tại trên nhiều hơn một backend.

`MultiBackendProvider` đăng ký lắng nghe `client.onQueryScopeChange` (theo dõi các thực thể `AuthenticationClient` đã cấu hình và thay đổi cấu hình backend), đồng thời cũng chấp nhận prop tường minh `cacheScope?: string | number` cho các ranh giới ở cấp ứng dụng (chẳng hạn tenant, organization hoặc permission revision — tuyệt đối không truyền token). Khi phạm vi xác thực hoặc `cacheScope` thay đổi, provider sẽ tạo một `MultiBackendQueryEngine` mới mà không ngắt hay mở lại các kết nối truyền tải (`pendingConnections` và quyền sở hữu tầng truyền tải vẫn gắn chặt với `client`).

Xóa cache liên backend — client được bắc cầu sẽ vô hiệu hóa dữ liệu trên bộ nhớ đệm dùng chung:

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

Dành cho JS thuần / web worker / SSR:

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

Để truy cập một backend theo tên thay vì qua định tuyến, `client.backend('media')` trả về `BackendClient` tương ứng. Việc import `createMultiBackendClient` / `MultiBackendClient` từ `@omnitron-dev/netron-browser/client/multi-backend` (hoặc `BackendClient` từ `@omnitron-dev/netron-browser/client/backend`) sẽ trì hoãn việc nạp tầng truyền tải sao cho chỉ module client HTTP hoặc WebSocket được cấu hình mới được dynamic import ở lần `connect()` / `invoke()` đầu tiên, dùng chung quá trình khởi tạo đồng thời và hủy bỏ các lệnh import đang chờ (`DOMException('Backend disconnected', 'AbortError')`) nếu `disconnect()` hoặc `destroy()` chạy trước. Danh tính constructor được bảo toàn xuyên suốt giữa đường dẫn gốc, `/client`, `/client/backend` và `/client/multi-backend`. `BackendPool` — lớp nằm bên dưới — chỉ đóng vai trò sổ đăng ký: `get(name)`, `connect(name)`, `connectAll()`, và không tự thực hiện định tuyến.

`MultiBackendProvider` nhận vào chính client này — logic định tuyến nằm trong client, còn provider chỉ bổ sung lớp kết nối subscription cho React. Sự tách biệt đó là lý do client ở trên hoạt động nguyên vẹn trong worker hoặc lượt chạy SSR.

## Các mẫu định tuyến {#routing-patterns}

Không phải glob. Một chuỗi mẫu sẽ khớp theo **tiền tố** (hoặc khớp chính xác); mọi trường hợp biểu đạt phức tạp hơn cần dùng `RegExp`. Các mẫu được kiểm tra theo thứ tự mảng và mẫu khớp đầu tiên sẽ thắng — độ dài không đóng vai trò gì.

| Mẫu | Khớp | Không khớp |
| --- | ---- | ---------- |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | chính xác tên đó, và mọi tên bắt đầu bằng nó | — |

`'users.*'`, `'*.public'` và `'**'` ở đây đều là chuỗi thông thường: `*` không có ý nghĩa đặc biệt, nên `'users.*'` chỉ khớp với dịch vụ có tên thực sự bắt đầu bằng `users.*…`. Để xử lý "mọi trường hợp còn lại", hãy thiết lập `defaultBackend` — đó là lựa chọn dự phòng và sẽ được áp dụng bất cứ khi nào không có ánh xạ tường minh hay mẫu nào khớp.

Thứ tự phân giải: `routing.services` (khớp chính xác, ưu tiên tuyệt đối) → `routing.patterns` (theo thứ tự) → `defaultBackend`.

Không có dạng hàm: `routing` nhận `services` và `patterns`, và mẫu `RegExp` là lối thoát cho bất kỳ quy tắc nào mà tiền tố không thể diễn tả.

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

`@omnitron-dev/prism/netron` re-export trực tiếp `MultiBackendProvider` từ `@omnitron-dev/netron-react` (cùng với `createMultiBackendClient`, `useNetronSensitiveQuery`, `SensitiveQueryOptions`, `QueryCapacityError`, `QueryLimits` và các hook Netron) như một điểm import thống nhất bên cạnh các component UI và auth-guard của Prism:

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

Đây là một re-export chuyển tiếp trực tiếp với hành vi hoàn toàn giống `MultiBackendProvider` của `@omnitron-dev/netron-react` — hãy mount `<PrismProvider>` riêng để áp dụng giao diện và thiết lập của Prism.

## Thực hành tốt nhất {#best-practices}

- **Một `MultiBackendProvider` cho mỗi ứng dụng**, được mount ở gốc ứng dụng.
- **Cấu hình định tuyến là hợp đồng giao tiếp.** Component không nên biết mình đang gọi tới backend nào.
- **Căn chỉnh ranh giới backend theo mối quan tâm logic.** Đừng chia tách tùy tiện; chỉ tách khi quy mô, quyền sở hữu hoặc vòng đời thực sự khác nhau.
- **Dùng chung `AuthenticationClient`** giữa các backend trong kiến trúc fan-out.
- **Dùng `RequireBackendConnection`** cho các route yêu cầu một backend cụ thể phải sẵn sàng — trải nghiệm thất bại sớm (fail-fast) tốt hơn trạng thái tải mơ hồ.
- **Xử lý tình huống backend ngừng hoạt động tại nơi bạn có thể ứng phó.** Client không tự định tuyến tránh khỏi backend không khỏe mạnh, nên component cần tiếp tục chạy khi một backend mất kết nối phải tự có phương án dự phòng.

## Các mẫu cần tránh {#anti-patterns}

- **Đặt `MultiBackendProvider` theo từng route.** Làm mất khả năng chia sẻ kết nối và cache; phải kết nối lại mỗi lần chuyển route.
- **Tạo `AuthenticationClient` riêng cho từng backend** trong kiến trúc fan-out. Gây ra nhiều thực thể dư thừa, lệch token và thao tác đăng xuất không được lan truyền.
- **Dùng một mẫu bắt tất cả (catch-all).** Không có cú pháp glob để viết mẫu như vậy, và `defaultBackend` vốn đã là cơ chế dự phòng.
- **Gán cứng tên backend trong component.** Hãy dùng `useService` (có định tuyến) để component luôn độc lập với tầng truyền tải.

## Xem thêm {#see-also}

- [netron-react](./react.md) — các API tương đương cho mô hình một backend
- [Trình quản lý xác thực](./auth.md) — xác thực dùng chung giữa các backend
- [Bộ nhớ đệm](./caching.md) — bộ nhớ đệm dùng chung giữa các backend
- [Giao thức truyền tải](./transports.md) — cấu hình truyền tải cho từng backend
