---
sidebar_position: 8
id: "vi/frontend/netron/multi-backend"
slug: "/vi/docs/frontend/netron/multi-backend"
title: "Đa backend"
description: "Một frontend, nhiều máy chủ Netron — định tuyến, hook và component."
locale: "vi"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "d56c856310254e5c"
---

# Đa backend {#multi-backend}

Khi ứng dụng giao tiếp với nhiều backend Netron — tình huống phổ biến trong kiến trúc fan-out — hãy khởi tạo một client cho tất cả chúng rồi truyền vào `MultiBackendProvider`.

Có hai điểm xuất phát từ cấu trúc của client đó mà bạn nên nắm trước khi xem các ví dụ. Các backend nằm sau **một `baseUrl` duy nhất, phân tách theo đường dẫn** — chẳng hạn một gateway có `/auth`, `/media`, `/streams` bên dưới, chứ không phải mỗi hostname một client. Và provider không tự tạo client: nó nhận một client do bạn tạo sẵn, nhờ đó cùng một client có thể dùng bên ngoài React (trong worker, lượt SSR, hoặc bài test) mà không cần cấu hình lần thứ hai.

## Thiết lập {#setup}

```tsx
import { createMultiBackendClient } from '@omnitron-dev/netron-browser';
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

Một chuỗi pattern khớp theo **tiền tố** (prefix), không phải dạng glob — xem [Mẫu định tuyến](#routing-patterns). Lệnh gọi nào không khớp pattern nào sẽ đi tới `defaultBackend`; nó không ném lỗi.

## Backend mặc định {#default-backend}

`defaultBackend` là nơi tiếp nhận mọi yêu cầu chưa được định tuyến, và trên thực tế là bắt buộc — nếu thiếu nó, backend đầu tiên trong cấu hình sẽ được dùng, khiến giá trị dự phòng phụ thuộc vào thứ tự khóa.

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

Bất kỳ dịch vụ nào không khớp sẽ được định tuyến tới `defaultBackend`. Điều này hữu ích khi phần lớn dịch vụ nằm trên một backend chính và chỉ một số ít được tách ra riêng.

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

`useBackendService(backend, service)` trỏ tường minh tới một backend cụ thể; cơ chế khớp pattern của router sẽ được bỏ qua. Khi truyền `autoConnect: true` vào `useBackend` hoặc `useBackendService`, quá trình tự động kết nối sẽ dừng lại nếu backend đó đã ghi nhận lỗi từ chối kết nối (`backendState?.error`), giúp tránh vòng lặp kết nối lại vô hạn; hãy gọi `connect()` tường minh để thử lại sau khi bị từ chối.

## `useService` có định tuyến {#routed-useservice}

Khi dùng dạng có định tuyến, router sẽ tự phân giải backend từ tên dịch vụ:

```tsx
import { useService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const users = useService<UserService>('users');
  const { data } = users.getUser.useQuery([userId]);
}
```

Dạng dựa trên router là cách được khuyến nghị — các component không cần biết dịch vụ nằm trên backend nào; cấu hình định tuyến chính là giao ước chung.

## Các hook theo từng backend {#per-backend-hooks}

| Hook | Mục đích |
| ---- | -------- |
| `useBackend(name)` | Lấy backend client có kiểu dữ liệu theo tên |
| `useBackendConnectionState(name)` | Trạng thái kết nối của từng backend |
| `useBackendService(backend, service)` | Dịch vụ có kiểu dữ liệu từ một backend cụ thể |
| `useBackendQuery(backend, query)` | Thực hiện query tới một backend cụ thể |
| `useBackendMutation(backend, mutation)` | Thực hiện mutation tới một backend cụ thể |
| `useAllBackendsConnected()` | Trả về `true` khi và chỉ khi tất cả backend đã kết nối |
| `useAnyBackendConnected()` | Trả về `true` khi và chỉ khi có ít nhất một backend đã kết nối |
| `useMultiBackendContext()` | Toàn bộ giá trị context (nâng cao) |
| `useMultiBackendConnectionState()` | Trạng thái kết nối của tất cả các backend |

## Hiển thị theo trạng thái kết nối {#connection-aware-rendering}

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

Dùng `RequireAllBackends` hoặc `RequireAnyBackend` để kiểm tra mọi backend trong provider. Với một tập con được chỉ định theo tên, hãy truyền `backends` và `requireAll` vào `MultiBackendConnectionAware`. Các component con của nó sẽ render ngay khi điều kiện đã chọn được thỏa mãn nếu bạn cung cấp fallback cho trạng thái mất kết nối.

## Xác thực theo từng backend {#per-backend-auth}

Thuộc tính `auth` của một backend nhận một `AuthenticationClient` bạn đã tạo sẵn, hoặc một `AuthOptions` để client tự tạo:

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

Việc bỏ qua `auth` là cách để một backend hoạt động không cần xác thực; không có tùy chọn `auth: false`.

Chỉ dùng chung một `AuthenticationClient` giữa các backend khi chúng chấp nhận cùng một thông tin xác thực. Hãy gán các client riêng biệt cho các danh tính khác nhau. Ví dụ trên giữ token trong bộ nhớ. Hãy sử dụng adapter `LocalTokenStorage` tường minh khi ứng dụng cần lưu trữ bền vững trên trình duyệt.

## Kiểm tra sức khỏe {#health-checks}

`BackendPool` — lớp nằm bên dưới client — có thể thăm dò định kỳ các backend của nó: `enableHealthChecks` (mặc định tắt) và `healthCheckInterval` (30 giây). Lợi ích mà tính năng này mang lại là **khả năng quan sát (observability), chứ không phải tự động chuyển hướng**.

Không có thành phần nào bên trong thư viện đọc cờ kết quả đó: `invoke(backend, service, method)` nhận tên backend trực tiếp từ nơi gọi, vì vậy không có quyết định định tuyến nào để kết quả kiểm tra sức khỏe thay đổi cả. Nơi tiêu thụ duy nhất là các phương thức công khai `getHealthyBackends()` / `getUnhealthyBackends()` — hữu ích cho chỉ báo trạng thái, và là điểm khởi đầu nếu bạn muốn tự xây dựng cơ chế failover.

Do đó không có bản đồ `failover`, không có chính sách `onUnhealthy` và không có hàng đợi yêu cầu. Một lời gọi tới backend đang gặp sự cố sẽ thất bại như mọi lời gọi thông thường khác.

:::note{title="Cùng một tùy chọn nhưng có ý nghĩa khác ở phía máy chủ"}
Multi-backend của `@omnitron-dev/titan` thực sự định tuyến dựa trên trạng thái sức khỏe — nó bỏ qua các backend bị đánh dấu không khỏe mạnh và có cơ chế circuit breaker. Cùng một tên tùy chọn, hai gói trong cùng monorepo, và phiên bản phía trình duyệt không tự động đưa ra quyết định nào.
:::

## Bộ nhớ đệm dùng chung {#shared-cache}

Query engine của provider sở hữu một `QueryCache` duy nhất được chia sẻ cho mọi backend, bị giới hạn bởi `cacheOptions` (`MultiBackendQueryEngineConfig`, mở rộng `QueryLimits` với `maxConcurrent` mặc định là `16` và `maxQueued` mặc định là `256`). Cache key phân biệt từng mục — hãy đưa tên backend vào trong key (ví dụ `['auth', 'users', 'getUser', 'u_42']`) khi cùng một tên dịch vụ tồn tại trên nhiều backend.

`MultiBackendProvider` đăng ký lắng nghe `client.onQueryScopeChange` (theo dõi các thực thể `AuthenticationClient` đã cấu hình và các thay đổi cấu hình backend), đồng thời cũng nhận prop tường minh `cacheScope?: string | number` cho các ranh giới ở cấp ứng dụng (như tenant, tổ chức hoặc phiên bản phân quyền — tuyệt đối không truyền token). Khi phạm vi xác thực hoặc `cacheScope` thay đổi, provider sẽ tạo một `MultiBackendQueryEngine` mới mà không ngắt kết nối hay mở lại các kết nối transport (`pendingConnections` và quyền sở hữu transport vẫn gắn chặt với `client`).

Hủy hiệu lực (invalidation) liên backend — bridged client hủy hiệu lực trên bộ nhớ đệm dùng chung:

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

Dành cho JavaScript thuần / Web Worker / SSR:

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

Để truy cập một backend theo tên thay vì qua định tuyến, `client.backend('media')` trả về `BackendClient` của nó. `BackendPool` — lớp bên dưới — chỉ đóng vai trò thanh ghi (registry): `get(name)`, `connect(name)`, `connectAll()`, và không tự thực hiện định tuyến.

`MultiBackendProvider` sử dụng chính client này — logic định tuyến nằm trong client, còn provider chỉ bổ sung lớp kết nối subscription của React. Sự tách biệt đó là lý do client ở trên hoạt động nguyên vẹn trong worker hoặc lượt chạy SSR.

## Mẫu định tuyến {#routing-patterns}

Không phải glob. Một chuỗi pattern khớp theo **tiền tố** (hoặc khớp chính xác); bất kỳ biểu thức phức tạp hơn nào đều dùng `RegExp`. Các pattern được kiểm tra theo đúng thứ tự trong mảng và mẫu khớp đầu tiên sẽ được chọn — độ dài không đóng vai trò ưu tiên.

| Pattern | Khớp | Không khớp |
| ------- | ---- | ---------- |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | chính xác tên đó, và bất kỳ chuỗi nào bắt đầu bằng nó | — |

`'users.*'`, `'*.public'` và `'**'` ở đây chỉ là các chuỗi thông thường: `*` không có ý nghĩa đặc biệt, nên `'users.*'` chỉ khớp với dịch vụ có tên chứa đúng ký tự `users.*…`. Để xử lý "mọi thứ còn lại", hãy thiết lập `defaultBackend` — đó mới là giá trị dự phòng, được áp dụng bất cứ khi nào không có ánh xạ tường minh và không có pattern nào khớp.

Thứ tự phân giải: `routing.services` (khớp chính xác, ưu tiên tuyệt đối) → `routing.patterns` (theo thứ tự) → `defaultBackend`.

Không có dạng hàm (function): `routing` nhận `services` và `patterns`, và pattern dạng `RegExp` là lối thoát cho những trường hợp mà khớp theo tiền tố không biểu đạt được.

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

`@omnitron-dev/prism/netron` re-export trực tiếp `MultiBackendProvider` từ `@omnitron-dev/netron-react` (cùng với `createMultiBackendClient`, `QueryCapacityError`, `QueryLimits` và các hook Netron) như một bề mặt import thống nhất song hành cùng các component UI và auth-guard của Prism:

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

Đây là bản re-export chuyển tiếp với hành vi hoàn toàn giống `MultiBackendProvider` của `@omnitron-dev/netron-react` — hãy mount `<PrismProvider>` riêng để dùng theme và cài đặt của Prism.

## Thực hành tốt nhất {#best-practices}

- **Một `MultiBackendProvider` cho mỗi ứng dụng**, mount tại gốc (root).
- **Cấu hình định tuyến là giao ước.** Các component không nên biết chúng đang gọi tới backend nào.
- **Đặt ranh giới backend theo mối quan tâm logic.** Đừng tách tùy tiện; chỉ tách khi nhu cầu mở rộng / quyền sở hữu / vòng đời thực sự khác biệt.
- **Dùng chung `AuthenticationClient`** giữa các backend trong kiến trúc fan-out.
- **Dùng `RequireBackendConnection`** cho các route cần một backend cụ thể sẵn sàng — trải nghiệm thất bại nhanh (fail-fast UX) tốt hơn trạng thái đang tải mơ hồ.
- **Xử lý tình huống backend ngừng hoạt động ở nơi bạn có thể hành động.** Client không tự chuyển hướng khỏi backend không khỏe mạnh, nên component nào cần tiếp tục hoạt động khi một backend biến mất phải có cơ chế dự phòng riêng.

## Các mẫu cần tránh {#anti-patterns}

- **Đặt `MultiBackendProvider` theo từng route.** Làm mất khả năng chia sẻ kết nối và bộ nhớ đệm; phải kết nối lại mỗi lần chuyển route.
- **Mỗi backend một `AuthenticationClient`** trong kiến trúc fan-out. Tạo ra nhiều thực thể, token lệch pha nhau và đăng xuất không lan truyền được.
- **Dùng pattern hứng tất cả (catch-all).** Không có cú pháp glob để viết mẫu như vậy, và `defaultBackend` vốn đã là cơ chế dự phòng.
- **Gán cứng tên backend trong component.** Hãy dùng `useService` (có định tuyến) để component luôn độc lập với lớp truyền tải.

## Xem thêm {#see-also}

- [netron-react](./react.md) — các thành phần tương đương cho một backend duy nhất
- [Trình quản lý xác thực](./auth.md) — chia sẻ xác thực giữa các backend
- [Bộ nhớ đệm](./caching.md) — bộ nhớ đệm dùng chung giữa các backend
- [Truyền tải](./transports.md) — lớp truyền tải cho từng backend
