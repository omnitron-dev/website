---
sidebar_position: 6
id: "vi/titan/netron/multi-backend"
slug: "/vi/docs/titan/netron/multi-backend"
title: "Đa backend"
description: "Một client, nhiều máy chủ — pool kết nối, failover và định tuyến theo cấp độ phương thức."
locale: "vi"
canonicalId: "titan/netron/multi-backend"
canonicalSha256: "180e046dab0a9da1"
---

# Đa backend {#multi-backend}

`MultiBackendClient` là một client Netron thực hiện phân tán yêu cầu (fan out) tới nhiều
máy chủ. Nó cung cấp cùng một giao diện như client đơn backend; việc lựa chọn
backend diễn ra ở bên trong. Client này được export từ
`@omnitron-dev/titan/netron/multi-backend`, và cấu trúc tùy chọn của nó là
interface `MultiBackendClientOptions` trong
`packages/titan/src/netron/multi-backend/types.ts`.

```mermaid
flowchart LR
  Caller[Caller: users.findById]
  Client[MultiBackendClient]
  Router[ServiceRouter<br/>rule match]
  Pool[BackendPool<br/>health-aware]
  B1[backend-1]
  B2[backend-2]
  B3[backend-3]

  Caller --> Client --> Router
  Router -->|matched rule| Pool
  Pool -->|pick by strategy| B1
  Pool -.->|round-robin| B2
  Pool -.->|least-connections / weighted| B3
  Pool -.->|fail → retry| Pool
```

Sử dụng khi bạn có:

- **Bản sao chỉ đọc (Read replicas).** Phân tải vòng tròn (round-robin) các thao tác đọc qua các bản sao; các thao tác ghi đi
  tới máy chủ chính (primary).
- **Backend phân mảnh (Sharded backends).** Định tuyến theo khóa yêu cầu (ID người dùng, ID tenant).
- **Đích chuyển đổi dự phòng (Failover targets).** Các backend khỏe mạnh phục vụ lưu lượng; các backend
  không khỏe mạnh sẽ bị loại ra, sau đó quay trở lại khi các lượt kiểm tra (probe) thành công.

## Ví dụ tối giản {#the-minimal-example}

Mỗi backend cần một `id` duy nhất và một `url`:

```typescript
import { MultiBackendClient } from '@omnitron-dev/titan/netron/multi-backend';

const client = new MultiBackendClient({
  backends: [
    { id: 'api-1', url: 'http://api-1.internal' },
    { id: 'api-2', url: 'http://api-2.internal' },
    { id: 'api-3', url: 'http://api-3.internal' },
  ],
  // strategy is set per-route (see below), not at the top level.
});

// Connect before invoking (invoking while disconnected throws SERVICE_UNAVAILABLE).
await client.connect();

// `service(name)`, not `queryInterface` — that is the server-side Netron API.
// It returns a proxy whose every method call goes through `invoke()` and the
// router; there is no round trip to fetch a definition first.
const users = client.service<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');     // routed to one of the three
```

Các phương thức quản lý vòng đời và cấu trúc liên kết trên `MultiBackendClient` bao gồm `connect()`,
`disconnect()`, `addBackend(config)`, `removeBackend(id)`, `setBackendDraining(id, draining)`,
`getMetrics()`, và `getBackendStatuses()` (mỗi `BackendStatus` cung cấp `draining`
và `inFlight`). Client phát ra các sự kiện `'backendConnect'`,
`'backendDisconnect'`, `'backendHealthChange'`, `'backendError'`, và
`'failover'`.

Theo mặc định, mỗi lời gọi (bao gồm cả các lời gọi qua `client.service<T>()`) chỉ thực hiện
**một lần thử** ngay cả khi `failover` là `true`. Failover chỉ chạy khi
`failover: true` **và** từng lời gọi riêng lẻ chủ động bật tùy chọn `hints: { idempotent: true }`
(mà không có `hints.noFailover: true`), tối đa lên đến `maxFailoverAttempts` (mặc định là 2).

## Các chiến lược {#strategies}

Chiến lược cân bằng tải là một giá trị `LoadBalancingStrategy` (`LoadBalancingStrategy` trong `types.ts`),
được thiết lập trên một route (`router.routes[].strategy`) hoặc làm
`router.defaultStrategy` (mặc định `round-robin`). Bộ định tuyến điều phối
dựa trên giá trị này trong `ServiceRouter.selectBackend`:

| Chiến lược           | Hành vi                                                |
| -------------------- | ------------------------------------------------------ |
| `round-robin`        | Luân phiên qua các backend một cách đồng đều (mặc định) |
| `random`             | Chọn ngẫu nhiên một backend                            |
| `least-connections`  | Gửi tới backend có ít kết nối đang hoạt động nhất      |
| `weighted`           | Lựa chọn ngẫu nhiên có trọng số sử dụng `BackendConfig.weight` (được lưu trên `BackendStatus.weight`; nếu không đặt mặc định là `1`, đặt tường minh `<= 0` sẽ rút lưu lượng với trọng số `0`, và chỉ quay về chọn ngẫu nhiên đồng đều nếu tổng trọng số `<= 0`) |

Bốn giá trị trên là những giá trị duy nhất mà kiểu dữ liệu và bộ điều phối cho phép. Không
có chiến lược `sticky`, `least-busy`, hay `primary`, và cũng không có hook
`stickyKey`/`sessionAffinity`. Ngữ nghĩa "chính/dự phòng" ("Primary/fallback") được thể hiện
thông qua danh sách `backends` so với `fallback` của một route
(cách xử lý `backends`/`fallback` của route trong `ServiceRouter`), chứ không phải một tên chiến lược.

## Quy tắc định tuyến cấp dịch vụ {#service-level-routing-rules}

Việc định tuyến khớp theo **tên dịch vụ** (với ký tự đại diện `*`) — chứ không phải theo
phương thức. Cấu hình quy tắc này trong `router.routes`:

```typescript
new MultiBackendClient({
  backends: [
    { id: 'primary',  url: '…primary'  },
    { id: 'replica1', url: '…replica1' },
    { id: 'replica2', url: '…replica2' },
  ],
  router: {
    routes: [
      { service: 'orders@*', backends: ['primary'], fallback: ['replica1', 'replica2'] },
      { service: 'reports@*', backends: ['replica1', 'replica2'], strategy: 'round-robin' },
    ],
    defaultBackends: ['primary'],
    defaultStrategy: 'round-robin',
  },
});
```

Một route nhắm tới các **id** của backend. Các id trong `fallback` sẽ được thử khi
danh sách `backends` chính không khả dụng; nếu dùng hết cả danh sách chính và
dự phòng của một route tường minh thì kết quả trả về là `null` chứ không rơi về `defaultBackends`.
Đặt `router.localityAware: true` cùng với `router.clientRegion` và `BackendConfig.region`
trên từng backend để ưu tiên các backend cục bộ trước khi chuyển dự phòng sang vùng khác.
Việc truyền riêng `context.backendId` chỉ thể hiện một **ưu tiên** trong danh sách
cho phép của route; hãy kết hợp `context.backendId` với `hints: { noFailover: true }`
để yêu cầu nghiêm ngặt backend đó (báo lỗi trước khi điều phối nếu không khả dụng). Để tách luồng đọc và
ghi theo phương thức, hãy tách chúng thành các dịch vụ riêng biệt (ví dụ `orders` và
`orders-read`) rồi định tuyến theo từng dịch vụ.

## Giám sát tình trạng {#health-monitoring}

Các tùy chọn kiểm tra tình trạng (health-check) là các trường **phẳng** ở cấp cao nhất (`MultiBackendClientOptions` trong `types.ts`),
chứ không phải một đối tượng `health` lồng nhau:

```typescript
new MultiBackendClient({
  backends: [...],
  healthChecks:        true,          // default true
  healthCheckInterval: 30_000,        // default 30s
  unhealthyThreshold:  3,             // consecutive failures → unhealthy (default 3)
  healthyThreshold:    2,             // consecutive successes → healthy (default 2)
});
```

Không có trường `timeoutMs` cho từng lượt kiểm tra. Bộ định tuyến lọc bỏ mọi
backend có `health` là `'unhealthy'` trước khi lựa chọn
(trong `ServiceRouter`, trước bước lựa chọn), vì vậy các backend không khỏe mạnh sẽ bị loại khỏi
vòng quay; pool vẫn tiếp tục thăm dò chúng và chúng sẽ quay trở lại ngay khi đạt đủ
số lần thành công liên tiếp theo `healthyThreshold`.

## Chuyển đổi dự phòng (Failover) {#failover}

`failover` là một **boolean** (mặc định `true`), không phải một đối tượng tùy chọn,
và `maxFailoverAttempts` (mặc định 2) giới hạn số lần thử lại bổ sung:

```typescript
new MultiBackendClient({
  backends: [...],
  failover:            true,
  maxFailoverAttempts: 2,             // up to 2 extra backends tried for idempotent calls
});
```

**Failover được bật chủ động theo từng lời gọi và phân loại theo lỗi.** Mọi lời gọi (bao gồm
cả các proxy từ `client.service<T>()`) chỉ thực hiện **một lần thử theo mặc định**. Failover
chỉ xảy ra khi:

1. `failover: true` và `maxFailoverAttempts > 0` trên client.
2. Lời gọi truyền `hints: { idempotent: true }` và **không** đặt `hints.noFailover: true`.
3. Lỗi xảy ra là một `TitanError` có thể thử lại (`error.isRetryable()`) với `retryDelayFloorMs(error) === 0` — các lỗi từ chối xác thực HTTP `401`/`403` và các phản hồi mang theo độ trễ `Retry-After` khác 0 sẽ không bao giờ failover, đồng thời lỗi `401`/`403` hay việc bên gọi hủy yêu cầu (`hints.signal`) cũng không kích hoạt circuit breaker hoặc bộ đếm lỗi của backend.

Toàn bộ quá trình định tuyến, các listener failover và các lần thử đều dùng chung một hạn chót (deadline) đầu cuối
được giới hạn bởi deadline của lời gọi cha (nếu có) và `min(client.timeout, hints.timeout)`
(truyền `hints.signal` để bên gọi chủ động hủy). Các yêu cầu POST HTTP trực tiếp tới `/netron/invoke`
áp đặt `redirect: 'error'`.

### Rút tải (Draining) và kiểm tra lỗi {#draining-and-failure-inspection}

Đặt `draining: true` trên `BackendConfig` hoặc gọi
`client.setBackendDraining(backendId, true)` để loại trừ một backend khỏi các lượt
định tuyến mới (`getHealthyBackends()`, `hasAvailableBackend()`, `ServiceRouter`, và
`BackendClient.invoke` trực tiếp) trong khi vẫn duy trì kiểm tra tình trạng và cho phép
các lời gọi đang xử lý hoàn tất (`BackendStatus.draining` và `BackendStatus.inFlight`).
`removeBackend(id)` sẽ rút tải backend trước rồi xóa trạng thái của router/circuit-breaker
một cách đồng bộ khi sự kiện `backendRemoved` diễn ra.

Để kiểm tra bằng chứng điều phối cục bộ trên bất kỳ lời gọi thất bại nào, hãy truyền lỗi vào
`getBackendCallFailure(error)` từ `@omnitron-dev/titan/netron/multi-backend`:

```typescript
import {
  getBackendCallFailure,
  type BackendCallFailure,
} from '@omnitron-dev/titan/netron/multi-backend';

export function describeFailure(error: unknown): BackendCallFailure | undefined {
  // { outcome: 'not-sent' | 'rejected' | 'unknown', cancelled: boolean, backendId?: string }
  return getBackendCallFailure(error);
}
```

Để *cô lập* lỗi, hãy cấu hình **circuit breaker** (`circuitBreaker` trong `types.ts`)
— đây mới là cơ chế thực sự để cắt tải một backend gặp sự cố. Nó theo dõi
các lỗi theo từng backend và chuyển đổi trạng thái closed → open → half-open
(`recordFailure` / `isCircuitClosed`):

```typescript
circuitBreaker: {
  enabled:      true,
  threshold:    5,                    // failures inside the window (default 5)
  window:       60_000,               // error-tracking window (default 60s)
  resetTimeout: 30_000,               // wait before half-open (default 30s)
}
```

Chỉ những lỗi nằm trong khoảng `window` mới được tính vào `threshold`; các lỗi cũ hơn sẽ tự hết hạn.
Một lần thành công ở trạng thái half-open sẽ đóng mạch (closed) và xóa
lịch sử lỗi. Do đó, breaker đo lường *tỷ lệ* lỗi — ba lỗi xảy ra
cách nhau một phút với cửa sổ 60 giây sẽ không bao giờ trùng nhau, và mạch vẫn
được giữ ở trạng thái đóng.

## Mô hình kết nối {#connection-model}

Không có pool kết nối theo kích thước cố định. `BackendPool` giữ một
`BackendClient` cho mỗi id backend (`BackendPool`), và mỗi
`BackendClient` giữ tối đa một transport — một
`HttpTransportClient` *hoặc* một `WebSocketConnection` duy nhất
(`BackendClient`), được chọn thông qua trường `transport` của backend.
Tùy chọn `pool: { min, max, idleTimeoutMs }` trên từng backend không phải là một tùy chọn có thật.

## Khả năng quan sát (Observability) {#observability}

Theo dõi độ trễ của từng lời gọi và backend được chọn (cấu trúc metric cụ thể
tùy thuộc vào lớp metrics của bạn — mang tính minh họa):

```typescript
metrics.recordTyped('histogram', 'rpc_duration_ms', {
  app:     'my-api',
  service: 'users@1.0.0',
  method:  'findById',
  backend: 'api-2',
}, duration);
```

Hữu ích để phát hiện lưu lượng mất cân bằng, các backend phản hồi chậm, hoặc
các sự kiện failover bị bỏ sót.

## Khi nào không nên dùng MultiBackend {#when-not-to-use-multibackend}

- **Chỉ có một backend.** Hãy kết nối tới một peer đơn lẻ
  (`netron.connect(url)` → `queryInterface`) — đơn giản hơn nhiều.
- **Định tuyến liên vùng (Cross-region routing).** Một client ở một vùng định tuyến xuyên qua
  các vùng khác sẽ cộng thêm độ trễ khứ hồi mà một bộ cân bằng tải (load balancer) theo vùng
  sẽ che giấu tốt hơn. Hãy đặt logic đa backend ở tầng LB.
- **Phiên có trạng thái (Stateful sessions).** Kết nối WebSocket mang theo trạng thái phiên.
  Client đa backend có thể định tuyến lại giữa chừng trong phiên, làm hỏng
  trạng thái. Với các phiên có trạng thái, hãy ghim cố định vào một backend.

## Các mô hình cần tránh (Anti-patterns) {#anti-patterns}

- **Định tuyến toàn bộ một dịch vụ tải cao về một backend.** Một route ghim một
  dịch vụ có lưu lượng lớn vào một id backend duy nhất sẽ đánh mất khả năng phân tán tải. Hãy cấp
  cho các dịch vụ bận rộn nhiều backend cùng với `round-robin` /
  `least-connections`.
- **Đặt `unhealthyThreshold` quá nhạy.** Đánh dấu một backend là không khỏe mạnh
  chỉ sau một lần lỗi rất dễ bị ảnh hưởng bởi nhiễu mạng. Ba (giá trị mặc định) là mức nền
  hợp lý; hãy tăng lên đối với các mạng quá chập chờn.
- **Đặt `hints.idempotent: true` cho các thao tác ghi có tác dụng phụ.** Failover
  chỉ thử lại các lời gọi được đánh dấu `idempotent: true` và bỏ qua các phản hồi `401`/`403` cũng như
  `Retry-After`; hãy chỉ dành `idempotent: true` cho các thao tác đọc hoặc
  các thao tác ghi có khóa idempotency, và kiểm tra `getBackendCallFailure(error)` khi
  `outcome === 'unknown'` trước khi thử lại một thao tác thay đổi dữ liệu (mutation).
