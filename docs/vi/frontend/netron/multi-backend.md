---
sidebar_position: 8
id: "vi/frontend/netron/multi-backend"
slug: "/vi/docs/frontend/netron/multi-backend"
title: "Đa backend"
description: "Một frontend, nhiều máy chủ Netron — định tuyến, hook và component."
locale: "vi"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "bac53ce269ea8dc1"
---

# Đa backend {#multi-backend}

Khi ứng dụng giao tiếp với nhiều backend Netron — thường gặp trong kiến trúc phân nhánh (fan-out) — hãy khởi tạo một client cho tất cả chúng và truyền vào `MultiBackendProvider`.

Có hai điểm quan trọng xuất phát từ cấu trúc của client đó mà bạn nên nắm rõ trước khi xem các ví dụ. Các backend nằm sau **một `baseUrl` duy nhất, được phân tách theo đường dẫn (path)** — tức là một gateway có `/auth`, `/media`, `/streams` bên dưới nó, chứ không phải mỗi hostname một client. Và provider không tự tạo client: nó nhận một client do bạn tạo sẵn, đó là lý do cùng một client đó có thể được dùng bên ngoài React (trong worker, lượt render SSR, hoặc bài kiểm thử) mà không cần cấu hình lần thứ hai.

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

Một pattern dạng chuỗi sẽ khớp theo **tiền tố (prefix)**, không phải dạng glob — xem [Các mẫu định tuyến](#routing-patterns). Một lời gọi không khớp với bất kỳ quy tắc nào sẽ đi tới `defaultBackend`; nó không ném ra lỗi.

## Backend mặc định {#default-backend}

`defaultBackend` là nơi tiếp nhận mọi lời gọi chưa được định tuyến, và trên thực tế nó là bắt buộc — nếu thiếu nó, backend đầu tiên trong cấu hình sẽ được sử dụng, khiến cơ chế dự phòng phụ thuộc vào thứ tự key.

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

Mọi thứ không khớp sẽ định tuyến tới `defaultBackend`. Điều này hữu ích khi hầu hết các service nằm trên một backend chính và chỉ một số ít được tách riêng ra.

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

`useBackendService(backend, service)` trỏ tường minh tới một backend cụ thể; cơ chế khớp pattern của router sẽ được bỏ qua. Khi truyền `autoConnect: true` vào `useBackend` hoặc `useBackendService`, quá trình tự động kết nối sẽ dừng lại nếu backend đó đã ghi nhận lỗi từ chối kết nối (`backendState?.error`), giúp ngăn vòng lặp kết nối lại vô hạn; hãy gọi tường minh `connect()` để thử lại sau khi bị từ chối.

## `useService` có định tuyến {#routed-useservice}

Khi sử dụng dạng có định tuyến, router sẽ tự phân giải backend dựa trên tên service:

```tsx
import { useService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const users = useService<UserService>('users');
  const { data } = users.getUser.useQuery([userId]);
}
```

Dạng dựa trên router này được khuyến nghị sử dụng — các component không cần biết service đang nằm trên backend nào; cấu hình định tuyến chính là giao ước (contract).

## Hook theo từng backend {#per-backend-hooks}

| Hook | Mục đích |
| ---- | ------- |
| `useBackend(name)` | Lấy backend client đã được định kiểu theo tên |
| `useBackendConnectionState(name)` | Trạng thái kết nối của từng backend |
| `useBackendService(backend, service)` | Service đã được định kiểu từ một backend cụ thể |
| `useBackendQuery(backend, query)` | Thực hiện query tới một backend cụ thể |
| `useBackendMutation(backend, mutation)` | Thực hiện mutation tới một backend cụ thể |
| `useAllBackendsConnected()` | Trả về true khi và chỉ khi tất cả các backend đã kết nối |
| `useAnyBackendConnected()` | Trả về true khi và chỉ khi có ít nhất một backend đã kết nối |
| `useMultiBackendContext()` / `useMultiBackend()` | Toàn bộ giá trị context (nâng cao; `useMultiBackend` là bí danh; các biến thể an toàn có thể trả về null là `useMultiBackendContextSafe` / `useMultiBackendConnectionStateSafe` và các context thô `MultiBackendContext` / `MultiBackendConnectionContext` cũng được export) |
| `useMultiBackendConnectionState()` | Trạng thái kết nối của tất cả các backend |

(`@omnitron-dev/netron-react/hooks` cũng export các bí danh hook ngữ cảnh mặc định: `useQueryDefault`, `useQueriesDefault`, `useInfiniteQueryDefault`, `useMutationDefault`, `useSubscriptionDefault`, và `useServiceDefault`.)

## Render nhận biết trạng thái kết nối {#connection-aware-rendering}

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

Dùng `RequireAllBackends` hoặc `RequireAnyBackend` để kiểm tra mọi backend trong provider. Với một tập con có tên cụ thể, hãy truyền `backends` và `requireAll` vào `MultiBackendConnectionAware`. Các component con của nó sẽ render ngay khi điều kiện đã chọn được thỏa mãn nếu bạn cung cấp fallback cho trạng thái mất kết nối.

## Xác thực theo từng backend {#per-backend-auth}

Thuộc tính `auth` của một backend nhận một `AuthenticationClient` bạn đã tạo sẵn, hoặc một `AuthOptions` để client tự khởi tạo:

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

Chỉ dùng chung một `AuthenticationClient` giữa các backend khi chúng chấp nhận cùng một thông tin xác thực. Hãy gán các client riêng biệt cho các danh tính khác nhau. Ví dụ trên lưu token trong bộ nhớ. Hãy dùng adapter `LocalTokenStorage` tường minh khi ứng dụng cần lưu trữ bền vững trên trình duyệt.

## Kiểm tra tình trạng {#health-checks}

`BackendPool` — tầng bên dưới client — có thể thăm dò định kỳ (poll) các backend của nó: `enableHealthChecks` (mặc định tắt) và `healthCheckInterval` (30 giây). Giá trị mà tính năng này mang lại là **khả năng quan sát (observability), chứ không phải tự động chuyển hướng**.

Không có thành phần nào bên trong thư viện đọc cờ kết quả đó: `invoke(backend, service, method)` nhận tên backend trực tiếp từ bên gọi, vì vậy không có quyết định định tuyến nào bị thay đổi bởi kết quả kiểm tra tình trạng. Nơi duy nhất tiêu thụ thông tin này là các hàm công khai `getHealthyBackends()` / `getUnhealthyBackends()` — hữu ích để hiển thị chỉ báo trạng thái, và là điểm để bạn tự xây dựng cơ chế chuyển đổi dự phòng (failover).

Do đó, không có bảng ánh xạ `failover`, không có chính sách `onUnhealthy` và không có hàng đợi request. Một lời gọi tới backend đang ngừng hoạt động sẽ thất bại như mọi lời gọi thông thường khác.

### Rút tải một backend được chỉ định {#draining-a-named-backend}

Để tạm dừng các lời gọi RPC mới tới một backend cụ thể trong thời gian bảo trì hoặc ngừng sử dụng mà vẫn cho phép các lời gọi đang xử lý hoàn tất, hãy khởi tạo nó với `draining: true` hoặc gọi `client.setBackendDraining('core', true)` và kiểm tra `client.getBackendStatus('core')` (`BackendAdmission`: `{ draining, inFlight }`):

- Các lời gọi mới (kể cả thông qua các service proxy đã lấy trước đó) sẽ bị từ chối ngay lập tức với `TitanError` (`ErrorCode.SERVICE_UNAVAILABLE`, `details: { draining: true }`), các lần thử lại HTTP auth/mạng sẽ dừng lại, và backend bị loại khỏi `getHealthyBackends()` cũng như `ServiceRouter.isBackendAvailable()`.
- Các service đã chỉ định tên **không bao giờ** bị định tuyến lại sang một backend khác.
- `removeBackend` và `updateBackend` sẽ loại bỏ mục pool trước đó ngay lập tức trước khi chờ `destroy()` để các proxy đang được giữ không thể mở lại trên một backend thay thế có cùng tên (`updateBackend` vẫn giữ nguyên trạng thái `draining` trừ khi `config.draining` được truyền vào).

### WebSocket subscription bên trong `MultiBackendProvider` {#multi-backend-subscriptions}

Khi sử dụng [`useSubscription`](./react.md#usesubscription--live-data) bên trong `MultiBackendProvider`, hãy truyền `backend: '<ws-backend-name>'` trỏ tới một backend có bật WebSocket (bắt buộc khi dùng dưới `MultiBackendProvider`, và bị cấm dưới `NetronProvider` đơn backend). Nếu backend đó khởi tạo lười (lazy), subscription sẽ tự động gắn vào ở lần `connect` đầu tiên của nó.

:::note{title="Cùng một tùy chọn nhưng mang ý nghĩa khác trên server"}
Đa backend của `@omnitron-dev/titan` có thực hiện định tuyến dựa trên tình trạng — nó bỏ qua các backend bị đánh dấu là không khỏe mạnh (unhealthy) và có cơ chế ngắt mạch (circuit breaker). Cùng một tên tùy chọn, hai gói trong cùng monorepo, và gói phía trình duyệt là nơi tùy chọn này không đưa ra quyết định định tuyến nào cả.
:::

## Cache dùng chung {#shared-cache}

Query engine của provider sở hữu một `QueryCache` duy nhất dùng chung cho mọi backend, bị giới hạn bởi `cacheOptions` (`MultiBackendQueryEngineConfig`, mở rộng từ `QueryLimits` với `maxConcurrent` mặc định là `16` và `maxQueued` mặc định là `256`). Các cache key dùng để phân biệt các mục dữ liệu — hãy mã hóa tên backend vào trong key (ví dụ: `['auth', 'users', 'getUser', 'u_42']`) khi cùng một tên service tồn tại trên nhiều backend.

`MultiBackendProvider` đăng ký lắng nghe `client.onQueryScopeChange` (theo dõi các thực thể `AuthenticationClient` đã cấu hình và các thay đổi cấu hình backend), đồng thời cũng chấp nhận một prop tường minh `cacheScope?: string | number` cho các ranh giới ở cấp ứng dụng (chẳng hạn như tenant, tổ chức hoặc phiên bản phân quyền — tuyệt đối không truyền token). Khi phạm vi xác thực (auth scope) hoặc `cacheScope` thay đổi, provider sẽ dựng một `MultiBackendQueryEngine` mới mà không ngắt hay mở lại các kết nối tầng vận chuyển (`pendingConnections` và quyền sở hữu transport vẫn gắn chặt với `client`).

Hủy hiệu lực (invalidation) liên backend — client được bắc cầu sẽ hủy hiệu lực trên cache dùng chung:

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

Để truy cập một backend theo tên thay vì qua định tuyến, `client.backend('media')` sẽ trả về `BackendClient` của nó. Việc import `createMultiBackendClient` / `MultiBackendClient` từ `@omnitron-dev/netron-browser/client/multi-backend` (hoặc `BackendClient` từ `@omnitron-dev/netron-browser/client/backend`) sẽ trì hoãn việc nạp tầng vận chuyển (transport) để chỉ module HTTP hoặc WebSocket client đã cấu hình mới được import động ở lần gọi `connect()` / `invoke()` đầu tiên, chia sẻ quá trình khởi tạo đồng thời và hủy bỏ các lượt import đang chờ (`DOMException('Backend disconnected', 'AbortError')`) nếu `disconnect()` hoặc `destroy()` chạy trước. Danh tính của constructor được bảo toàn đồng nhất giữa các điểm truy cập gốc, `/client`, `/client/backend`, và `/client/multi-backend`. `BackendPool` — tầng bên dưới — chỉ đóng vai trò là bộ đăng ký (registry): `get(name)`, `connect(name)`, `connectAll()`, và không tự thực hiện định tuyến.

`MultiBackendProvider` sử dụng chính client này — logic định tuyến nằm trong client, còn provider bổ sung phần kết nối subscription cho React. Sự tách biệt đó là lý do tại sao đoạn client ở trên hoạt động nguyên vẹn không cần sửa đổi trong worker hay trong lượt render SSR.

## Các mẫu định tuyến {#routing-patterns}

Không phải glob. Một pattern dạng chuỗi khớp theo **tiền tố** (hoặc khớp chính xác); bất kỳ quy tắc nào phức tạp hơn đều dùng `RegExp`. Các pattern được thử theo đúng thứ tự mảng và mẫu khớp đầu tiên sẽ thắng — độ dài chuỗi không có vai trò gì.

| Pattern | Khớp với | Không khớp với |
| ------- | ------- | -------------- |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | chính xác tên đó, và bất kỳ tên nào bắt đầu bằng nó | — |

`'users.*'`, `'*.public'` và `'**'` ở đây chỉ là các chuỗi thông thường: ký tự `*` không có ý nghĩa đặc biệt nào, nên `'users.*'` chỉ khớp với một service có tên thực sự là `users.*…`. Để xử lý cho "mọi trường hợp còn lại", hãy thiết lập `defaultBackend` — đó là lựa chọn dự phòng, và nó được áp dụng bất cứ khi nào không có ánh xạ tường minh và không có pattern nào khớp.

Thứ tự phân giải: `routing.services` (khớp chính xác, ưu tiên cao nhất) → `routing.patterns` (theo thứ tự) → `defaultBackend`.

Không có dạng hàm (function): `routing` nhận `services` và `patterns`, và một `RegExp` pattern là lối thoát cho bất kỳ quy tắc nào mà so khớp tiền tố không thể diễn đạt được.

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

`@omnitron-dev/prism/netron` tái xuất (re-export) `MultiBackendProvider` trực tiếp từ `@omnitron-dev/netron-react` (cùng với `createMultiBackendClient`, `useNetronSensitiveQuery`, `SensitiveQueryOptions`, `QueryCapacityError`, `QueryLimits` và các hook Netron) thành một bề mặt import duy nhất bên cạnh các component UI và auth-guard của Prism:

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

Đây là một tái xuất chuyển tiếp (pass-through re-export) với hành vi giống hệt `MultiBackendProvider` của `@omnitron-dev/netron-react` — hãy mount `<PrismProvider>` riêng để dùng các thiết lập và giao diện (theme) của Prism.

## Thực hành tốt nhất {#best-practices}

- **Một `MultiBackendProvider` cho mỗi ứng dụng**, được mount ở gốc (root).
- **Cấu hình định tuyến là giao ước.** Các component không nên biết chúng đang gọi vào backend nào.
- **Phân chia ranh giới backend theo các mối quan tâm logic.** Đừng tách tùy tiện; chỉ tách khi khả năng mở rộng (scaling) / quyền sở hữu / vòng đời thực sự khác nhau.
- **Dùng chung `AuthenticationClient`** giữa các backend trong kiến trúc fan-out.
- **Dùng `RequireBackendConnection`** cho các route cần một backend cụ thể phải hoạt động — trải nghiệm thất bại sớm (fail-fast UX) tốt hơn trạng thái tải mơ hồ.
- **Xử lý tình huống backend bị sập tại nơi bạn có thể hành động.** Client không tự định tuyến lại khỏi một backend không khỏe mạnh, vì vậy một component bắt buộc phải tiếp tục hoạt động khi backend đó mất kết nối cần có phương án dự phòng riêng.

## Phản mẫu cần tránh {#anti-patterns}

- **Mỗi route một `MultiBackendProvider`.** Làm mất khả năng chia sẻ kết nối và cache; phải kết nối lại sau mỗi lần chuyển route.
- **Mỗi backend một `AuthenticationClient`** trong kiến trúc fan-out. Tạo ra nhiều thực thể, token lệch nhau, và việc đăng xuất không lan truyền được.
- **Viết một pattern bao quát tất cả (catch-all).** Không có cú pháp glob để viết mẫu đó, và `defaultBackend` vốn đã là cơ chế dự phòng rồi.
- **Ghi cứng (hard-code) tên backend trong component.** Hãy dùng `useService` (có định tuyến) để component luôn độc lập với tầng vận chuyển.

## Xem thêm {#see-also}

- [netron-react](./react.md) — các thành phần tương đương cho đơn backend
- [Trình quản lý xác thực](./auth.md) — chia sẻ xác thực giữa các backend
- [Lưu trữ đệm (Caching)](./caching.md) — chia sẻ cache giữa các backend
- [Tầng vận chuyển (Transports)](./transports.md) — cấu hình transport cho từng backend
