---
sidebar_position: 6
id: "vi/titan/netron/multi-backend"
slug: "/vi/docs/titan/netron/multi-backend"
title: "Đa Backend"
description: "Một client, nhiều máy chủ — pool, failover, định tuyến ở cấp phương thức."
locale: "vi"
canonicalId: "titan/netron/multi-backend"
canonicalSha256: "a11b825b586ea5fd"
---

# Đa Backend {#multi-backend}

`MultiBackendClient` là một Netron client phân phối yêu cầu ra nhiều
máy chủ. Nó cung cấp cùng một interface với client một backend; việc
lựa chọn backend được xử lý nội bộ. Nó được export từ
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
  Pool -.->|sticky / weighted| B3
  Pool -.->|fail → retry| Pool
```

Sử dụng khi bạn có:

- **Read replicas.** Đọc theo cơ chế round-robin qua các replica; ghi sẽ đi
  vào primary.
- **Sharded backends.** Định tuyến theo khóa của request (user ID, tenant ID).
- **Failover targets.** Các backend khỏe mạnh phục vụ lưu lượng; các backend
  không khỏe sẽ bị loại ra, rồi quay lại khi các probe kiểm tra thành công.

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

Các phương thức vòng đời và cấu trúc liên kết (topology) trên `MultiBackendClient` bao gồm `connect()`,
`disconnect()`, `addBackend(config)`, `removeBackend(id)`, `getMetrics()`, và
`getBackendStatuses()`. Client phát ra các sự kiện `'backendConnect'`,
`'backendDisconnect'`, `'backendHealthChange'`, `'backendError'`, và
`'failover'`.

Nếu lời gọi thất bại và `failover` đang bật (mặc định), client
sẽ thử lại trên một backend khác (tối đa `maxFailoverAttempts`, mặc định là 2).

## Chiến lược {#strategies}

Chiến lược cân bằng tải là một `LoadBalancingStrategy` (`LoadBalancingStrategy` trong `types.ts`),
được thiết lập trên một route (`router.routes[].strategy`) hoặc làm
`router.defaultStrategy` (mặc định `round-robin`). Router điều phối
dựa trên nó trong `ServiceRouter.selectBackend`:

| Chiến lược           | Hành vi                                                |
| -------------------- | ------------------------------------------------------ |
| `round-robin`        | Luân chuyển đều qua các backend (mặc định)             |
| `random`             | Chọn ngẫu nhiên một backend                            |
| `least-connections`  | Gửi tới backend có ít kết nối đang hoạt động nhất      |
| `weighted`           | Chọn ngẫu nhiên có trọng số sử dụng `BackendConfig.weight` (lưu trên `BackendStatus.weight`; nếu không đặt mặc định là `1`, đặt tường minh `<= 0` sẽ rút lưu lượng với trọng số `0`, chỉ quay về chọn ngẫu nhiên đều nếu tổng trọng số `<= 0`) |

Bốn giá trị đó là những giá trị duy nhất mà kiểu dữ liệu và bộ điều phối cho phép. Không
có chiến lược `sticky`, `least-busy`, hay `primary`, và cũng không có
hook `stickyKey`/`sessionAffinity`. Ngữ nghĩa "Primary/fallback" được
thể hiện thông qua danh sách `backends` so với `fallback` của một route
(cách xử lý `backends`/`fallback` của route trong `ServiceRouter`), chứ không phải tên chiến lược.

## Quy tắc định tuyến cấp dịch vụ {#service-level-routing-rules}

Việc định tuyến khớp theo **tên dịch vụ** (có ký tự đại diện `*`) — không phải theo
phương thức. Cấu hình nó dưới `router.routes`:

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

Một route nhắm tới các **id** của backend. Các id trong `fallback` được thử khi
các `backends` chính không khả dụng. Đặt `router.localityAware: true` cùng với
`router.clientRegion` và `BackendConfig.region` trên từng backend để ưu tiên các
backend cục bộ trước khi chuyển dự phòng sang vùng khác; truyền
`context.backendId` theo từng lời gọi để ép định tuyến tới một backend cụ thể. Để tách đọc và
ghi theo phương thức, hãy tách chúng thành các dịch vụ riêng biệt (ví dụ `orders` và
`orders-read`) và định tuyến theo từng dịch vụ.

## Giám sát trạng thái sức khỏe {#health-monitoring}

Các tùy chọn kiểm tra sức khỏe là các trường **phẳng** ở cấp cao nhất (`MultiBackendClientOptions` trong `types.ts`),
chứ không phải một object `health` lồng nhau:

```typescript
new MultiBackendClient({
  backends: [...],
  healthChecks:        true,          // default true
  healthCheckInterval: 30_000,        // default 30s
  unhealthyThreshold:  3,             // consecutive failures → unhealthy (default 3)
  healthyThreshold:    2,             // consecutive successes → healthy (default 2)
});
```

Không có trường `timeoutMs` cho mỗi lần kiểm tra. Router sẽ lọc bỏ bất kỳ
backend nào có `health` là `'unhealthy'` trước khi lựa chọn
(trong `ServiceRouter`, trước bước chọn), nên các backend không khỏe sẽ rời khỏi
vòng luân chuyển; pool vẫn tiếp tục thăm dò chúng và chúng sẽ quay trở lại khi đạt đủ
`healthyThreshold` lần thành công liên tiếp.

## Chuyển đổi dự phòng (Failover) {#failover}

`failover` là một giá trị **boolean** (mặc định `true`), không phải object tùy chọn,
và `maxFailoverAttempts` (mặc định 2) giới hạn số lần thử lại:

```typescript
new MultiBackendClient({
  backends: [...],
  failover:            true,
  maxFailoverAttempts: 2,             // up to 2 extra backends tried
});
```

Vòng lặp failover (khối catch trong vòng lặp failover của `MultiBackendClient`) thử lại trên **bất kỳ**
lỗi nào được ném ra — không có hook phân loại `retriableErrors`, nên
khối catch không kiểm tra loại lỗi trước khi thử lại. Tuy nhiên, nó sẽ
bỏ qua một ứng viên có circuit breaker đang mở
(`isCircuitClosed`). Một lời gọi đơn lẻ có thể tắt hoàn toàn failover
thông qua `hints.noFailover` trên từng request (`hints.noFailover`).

Để *cô lập* lỗi, hãy cấu hình **circuit breaker** (`circuitBreaker` trong `types.ts`)
— đây mới là cơ chế thực sự để loại bỏ một backend gặp sự cố. Nó theo dõi
lỗi theo từng backend và chuyển trạng thái đóng → mở → bán mở (closed → open → half-open)
(`recordFailure` / `isCircuitClosed`):

```typescript
circuitBreaker: {
  enabled:      true,
  threshold:    5,                    // failures inside the window (default 5)
  window:       60_000,               // error-tracking window (default 60s)
  resetTimeout: 30_000,               // wait before half-open (default 30s)
}
```

Chỉ các lỗi xảy ra trong khoảng `window` mới được tính vào `threshold`; các lỗi cũ hơn sẽ tự
hết hạn. Một lần thành công khi ở trạng thái bán mở sẽ đóng circuit lại và xóa
lịch sử lỗi. Vì vậy breaker đo *tỷ lệ* lỗi — ba lỗi cách nhau
một phút với cửa sổ 60s sẽ không bao giờ trùng nhau, và circuit vẫn duy trì trạng thái
đóng.

## Mô hình kết nối {#connection-model}

Không có connection pool theo kích thước cố định. `BackendPool` giữ một
`BackendClient` cho mỗi backend id (`BackendPool`), và mỗi
`BackendClient` giữ tối đa một transport — một
`HttpTransportClient` *hoặc* một `WebSocketConnection` duy nhất
(`BackendClient`), được chọn bởi trường `transport` của backend.
Cấu hình `pool: { min, max, idleTimeoutMs }` trên từng backend không phải là tùy chọn có thật.

## Khả năng quan sát (Observability) {#observability}

Theo dõi độ trễ mỗi lời gọi và backend được chọn (cấu trúc metric chính xác
tùy thuộc vào tầng metric của bạn — mang tính minh họa):

```typescript
metrics.recordTyped('histogram', 'rpc_duration_ms', {
  app:     'my-api',
  service: 'users@1.0.0',
  method:  'findById',
  backend: 'api-2',
}, duration);
```

Hữu ích để phát hiện lưu lượng mất cân bằng, backend chậm, hoặc
các sự kiện failover bị bỏ sót.

## Khi nào không nên dùng MultiBackend {#when-not-to-use-multibackend}

- **Chỉ có một backend.** Kết nối trực tiếp tới một peer duy nhất
  (`netron.connect(url)` → `queryInterface`) — đơn giản hơn.
- **Định tuyến xuyên vùng (cross-region).** Một client ở một vùng định tuyến xuyên qua
  các vùng khác sẽ cộng thêm độ trễ khứ hồi mà một load balancer cấp vùng
  xử lý tốt hơn. Hãy đặt logic multi-backend tại LB.
- **Các phiên có trạng thái (stateful sessions).** Kết nối WebSocket mang trạng thái phiên.
  Một multi-backend client có thể định tuyến lại giữa phiên, làm hỏng
  trạng thái. Đối với phiên có trạng thái, hãy ghim (pin) vào một backend.

## Các anti-pattern cần tránh {#anti-patterns}

- **Định tuyến toàn bộ một dịch vụ tải cao vào một backend.** Một route ghim một
  dịch vụ lưu lượng cao vào một backend id duy nhất sẽ đánh mất khả năng phân tải. Hãy cấp cho
  các dịch vụ bận rộn nhiều backend với `round-robin` /
  `least-connections`.
- **Đặt `unhealthyThreshold` quá nhạy.** Đánh dấu một backend không khỏe
  chỉ sau một lần lỗi rất dễ bị ảnh hưởng bởi nhiễu. Ba (giá trị mặc định) là một mức cơ sở
  tốt; hãy tăng lên đối với các mạng rất thiếu ổn định.
- **Dựa vào failover để che giấu lỗi ứng dụng.** Failover hiện tại
  thử lại trên mọi lỗi, nên một lỗi ứng dụng mang tính tất định sẽ bị
  thử lại trên mọi backend và cuối cùng vẫn thất bại. Hãy ưu tiên circuit
  breaker cho lỗi hạ tầng, và đừng dựa vào failover để
  che lấp các lỗi nhóm 4xx.
