---
sidebar_position: 8
id: "vi/frontend/netron/multi-backend"
slug: "/vi/docs/frontend/netron/multi-backend"
title: "Đa backend"
description: "Một frontend, nhiều máy chủ Netron — định tuyến, hook và component."
locale: "vi"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "afb47bc04ce00130"
---

# Đa backend {#multi-backend}

Khi ứng dụng giao tiếp với nhiều backend Netron — thường gặp trong kiến trúc fan-out — hãy tạo một client chung cho tất cả chúng rồi truyền vào `MultiBackendProvider`.

Có hai đặc điểm xuất phát từ cấu trúc của client đó mà bạn nên nắm trước khi xem các ví dụ. Các backend nằm sau **một `baseUrl` duy nhất, phân tách theo đường dẫn** — tức là một gateway chứa `/auth`, `/media`, `/streams` bên dưới, chứ không phải mỗi hostname một client. Ngoài ra, provider không tự tạo client: nó nhận vào client do bạn khởi tạo sẵn, đó là lý do cùng một client có thể dùng bên ngoài React (trong worker, quá trình SSR hay bài kiểm thử) mà không cần cấu hình lần thứ hai.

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

function App() {
  return (
    <MultiBackendProvider client={client} autoConnect>
      <Outlet />
    </MultiBackendProvider>
  );
}
```

Một pattern dạng chuỗi khớp theo **tiền tố**, không phải dạng glob — xem [Mẫu định tuyến](#routing-patterns). Lời gọi không khớp với quy tắc nào sẽ đi tới `defaultBackend`; hệ thống sẽ không ném lỗi.

## Backend mặc định {#default-backend}

`defaultBackend` là nơi tiếp nhận mọi yêu cầu chưa được định tuyến, và trong thực tế bạn gần như bắt buộc phải khai báo nó — nếu thiếu, backend đầu tiên trong cấu hình sẽ được dùng, khiến cơ chế dự phòng phụ thuộc vào thứ tự key.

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

Bất kỳ service nào không khớp đều được định tuyến tới `defaultBackend`. Cách này hữu ích khi phần lớn service nằm trên một backend chính và chỉ một số ít được tách ra.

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

`useBackendService(backend, service)` chỉ định rõ ràng một backend cụ thể; bước khớp pattern của router sẽ được bỏ qua.

## `useService` có định tuyến {#routed-useservice}

Khi bạn dùng dạng có định tuyến, router sẽ tự phân giải backend từ tên service:

```tsx
import { useService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const users = useService<UserService>('users');
  const { data } = users.getUser.useQuery([userId]);
}
```

Bạn nên ưu tiên dùng dạng dựa trên router — các component không cần biết service đang nằm trên backend nào; cấu hình định tuyến chính là giao ước chung.

## Các hook theo từng backend {#per-backend-hooks}

| Hook | Mục đích |
| ---- | ------- |
| `useBackend(name)` | Lấy backend client đã được định kiểu theo tên |
| `useBackendConnectionState(name)` | Trạng thái kết nối của từng backend |
| `useBackendService(backend, service)` | Lấy service đã được định kiểu từ một backend cụ thể |
| `useBackendQuery(backend, query)` | Thực hiện query tới một backend cụ thể |
| `useBackendMutation(backend, mutation)` | Thực hiện mutation tới một backend cụ thể |
| `useAllBackendsConnected()` | Trả về true khi và chỉ khi tất cả các backend đã kết nối |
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

Dùng `RequireAllBackends` hoặc `RequireAnyBackend` để kiểm tra toàn bộ các backend trong provider. Đối với một tập con được chỉ định theo tên, hãy truyền `backends` và `requireAll` vào `MultiBackendConnectionAware`. Phần tử con của nó sẽ được render ngay khi điều kiện đã chọn được thỏa mãn nếu bạn cung cấp fallback cho trạng thái mất kết nối.

## Xác thực theo từng backend {#per-backend-auth}

Thuộc tính `auth` của mỗi backend nhận vào một `AuthenticationClient` bạn đã tạo sẵn, hoặc `AuthOptions` để client tự khởi tạo:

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

Bỏ trống `auth` là cách khai báo một backend không yêu cầu xác thực; thư viện không có tùy chọn `auth: false`.

Chỉ dùng chung một `AuthenticationClient` giữa các backend khi chúng chấp nhận cùng một thông tin xác thực. Hãy gán các client riêng biệt cho những danh tính tách biệt. Ví dụ trên lưu token trong bộ nhớ. Hãy sử dụng adapter `LocalTokenStorage` tường minh khi ứng dụng cần lưu bền vững trên trình duyệt.

## Kiểm tra trạng thái hoạt động {#health-checks}

`BackendPool` — lớp nằm bên dưới client — có thể thăm dò định kỳ (poll) các backend của nó thông qua `enableHealthChecks` (mặc định tắt) và `healthCheckInterval` (30 giây). Điều đó mang lại **khả năng quan sát trạng thái, chứ không phải tự động chuyển hướng**.

Không có thành phần nào bên trong thư viện đọc cờ kết quả đó: `invoke(backend, service, method)` nhận tên backend trực tiếp từ bên gọi, nên không có quyết định định tuyến nào chịu tác động bởi kết quả kiểm tra sức khỏe. Nơi duy nhất sử dụng kết quả này là các phương thức công khai `getHealthyBackends()` / `getUnhealthyBackends()` — hữu ích cho việc hiển thị chỉ báo trạng thái, và là điểm để bạn tự xây dựng cơ chế chuyển dự phòng (failover).

Vì vậy không có bảng ánh xạ `failover`, không có chính sách `onUnhealthy` và cũng không có hàng đợi yêu cầu. Một lời gọi tới backend đang ngừng hoạt động sẽ thất bại như mọi lời gọi lỗi khác.

:::note{title="Cùng một tùy chọn nhưng mang ý nghĩa khác ở phía server"}
Multi-backend của `@omnitron-dev/titan` thực sự định tuyến dựa trên trạng thái hoạt động — nó bỏ qua các backend bị đánh dấu không khỏe mạnh và có cơ chế ngắt mạch (circuit breaker). Cùng một tên tùy chọn, hai package trong cùng monorepo, nhưng ở phía trình duyệt thì nó không tự quyết định bất cứ điều gì.
:::

## Bộ nhớ đệm dùng chung {#shared-cache}

Query engine của provider sở hữu một QueryCache duy nhất dùng chung cho mọi backend. Cache key dùng để phân biệt các mục dữ liệu — hãy mã hóa tên backend vào trong key (ví dụ `['auth', 'users', 'getUser', 'u_42']`) khi cùng một tên service tồn tại trên nhiều hơn một backend.

Vô hiệu hóa cache chéo backend — client được bắc cầu sẽ vô hiệu hóa trên bộ nhớ đệm dùng chung:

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

Dành cho vanilla JS / web worker / SSR:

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

Để truy cập trực tiếp một backend theo tên thay vì qua định tuyến, `client.backend('media')` trả về `BackendClient` tương ứng của nó. `BackendPool` — lớp nằm bên dưới — chỉ đơn thuần là bộ đăng ký: `get(name)`, `connect(name)`, `connectAll()`, và không tự thực hiện định tuyến.

`MultiBackendProvider` nhận chính client này — logic định tuyến nằm trong client, còn provider chỉ bổ sung lớp kết nối subscription cho React. Sự tách biệt đó giúp client ở trên hoạt động nguyên vẹn trong worker hoặc quá trình SSR.

## Mẫu định tuyến {#routing-patterns}

Không phải glob. Một pattern dạng chuỗi khớp theo **tiền tố** (hoặc khớp chính xác); mọi biểu thức phức tạp hơn đều dùng `RegExp`. Các pattern được thử lần lượt theo thứ tự mảng và mẫu khớp đầu tiên sẽ thắng — độ dài chuỗi không ảnh hưởng gì.

| Pattern | Khớp với | Không khớp với |
| ------- | ------- | -------------- |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | chính xác tên đó, và mọi tên bắt đầu bằng chuỗi đó | — |

`'users.*'`, `'*.public'` và `'**'` ở đây chỉ là các chuỗi thông thường: ký tự `*` không có ý nghĩa đặc biệt, nên `'users.*'` chỉ khớp với service có tên đúng nghĩa đen bắt đầu bằng `users.*…`. Đối với trường hợp "tất cả phần còn lại", hãy thiết lập `defaultBackend` — đó là lựa chọn dự phòng và được áp dụng bất cứ khi nào không có ánh xạ tường minh hay pattern nào khớp.

Thứ tự phân giải: `routing.services` (khớp chính xác, ưu tiên tuyệt đối) → `routing.patterns` (theo thứ tự) → `defaultBackend`.

Không có dạng hàm: `routing` nhận `services` và `patterns`, và pattern `RegExp` là giải pháp thay thế cho mọi trường hợp mà tiền tố không thể biểu diễn.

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

Prism xuất lại `MultiBackendProvider` kèm các giá trị mặc định bổ sung (theming, hook cho settings store, snackbar host):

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

Hãy ưu tiên dùng phiên bản từ Prism cho các ứng dụng đã sử dụng Prism — nó tích hợp sẵn vào ngữ cảnh của Prism.

## Thực hành tốt nhất {#best-practices}

- **Một `MultiBackendProvider` cho mỗi ứng dụng**, gắn ở gốc ứng dụng.
- **Cấu hình định tuyến là giao ước chung.** Các component không nên biết chúng đang gọi tới backend nào.
- **Phân tách ranh giới backend theo mối quan tâm nghiệp vụ hợp lý.** Không nên tách tùy tiện; chỉ tách khi nhu cầu mở rộng, quyền sở hữu hoặc vòng đời thực sự khác nhau.
- **Dùng chung `AuthenticationClient`** giữa các backend trong kiến trúc fan-out.
- **Dùng `RequireBackendConnection`** cho các route cần một backend cụ thể sẵn sàng hoạt động — trải nghiệm fail-fast tốt hơn nhiều so với trạng thái loading mơ hồ.
- **Xử lý tình huống backend ngừng hoạt động tại nơi bạn có thể ứng phó.** Client không tự định tuyến tránh khỏi backend gặp sự cố, nên component cần tiếp tục hoạt động khi một backend mất kết nối phải tự có phương án dự phòng.

## Phản mẫu cần tránh {#anti-patterns}

- **Đặt `MultiBackendProvider` theo từng route.** Làm mất khả năng dùng chung kết nối và cache; phải kết nối lại sau mỗi lần chuyển route.
- **Tạo `AuthenticationClient` riêng cho từng backend** trong kiến trúc fan-out. Sinh ra nhiều instance, token không đồng bộ, và đăng xuất không lan truyền sang các backend khác.
- **Viết pattern hứng tất cả (catch-all).** Không có cú pháp glob để viết kiểu đó, và `defaultBackend` vốn đã là cơ chế dự phòng.
- **Ghi cứng tên backend trong component.** Hãy dùng `useService` (có định tuyến) để component không bị phụ thuộc vào tầng transport.

## Xem thêm {#see-also}

- [netron-react](./react.md) — các API tương đương cho mô hình một backend
- [Trình quản lý xác thực](./auth.md) — xác thực dùng chung giữa các backend
- [Bộ nhớ đệm](./caching.md) — bộ nhớ đệm dùng chung giữa các backend
- [Transport](./transports.md) — cấu hình transport cho từng backend
