---
sidebar_position: 6
id: "vi/titan/netron/multi-backend"
slug: "/vi/docs/titan/netron/multi-backend"
title: "Đa Backend"
description: "Một client, nhiều server — pool, chuyển đổi dự phòng (failover), định tuyến cấp phương thức."
locale: "vi"
canonicalId: "titan/netron/multi-backend"
canonicalSha256: "e61d026b6660e6e3"
---

# Đa Backend {#multi-backend}

`MultiBackendClient` là một client của Netron phân tán yêu cầu tới nhiều
server. Nó cung cấp cùng một interface như client một backend; việc lựa chọn
backend diễn ra nội bộ. Nó được export từ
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

- **Các bản sao đọc (Read replicas).** Luân phiên (round-robin) các lượt đọc qua các bản sao; lượt ghi đi tới
  primary.
- **Các backend phân mảnh (Sharded backends).** Định tuyến theo khóa yêu cầu (user ID, tenant ID).
- **Các đích chuyển đổi dự phòng (Failover targets).** Các backend khỏe mạnh phục vụ lưu lượng; các backend không khỏe mạnh
  sẽ bị loại ra, sau đó quay trở lại khi các probe thành công.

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

// `service(name)`, not `queryInterface` — that is the server-side Netron API.
// It returns a proxy whose every method call goes through `invoke()` and the
// router; there is no round trip to fetch a definition first.
const users = client.service<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');     // routed to one of the three
```

Nếu lời gọi thất bại và `failover` đang bật (mặc định), client sẽ
thử lại trên một backend khác (tối đa `maxFailoverAttempts` lần, mặc định là 2).

## Các chiến lược {#strategies}

Chiến lược cân bằng tải là một `LoadBalancingStrategy` (`LoadBalancingStrategy` trong `types.ts`),
được thiết lập trên một route (`router.routes[].strategy`) hoặc dưới dạng
`router.defaultStrategy` (mặc định `round-robin`). Router điều phối
dựa trên nó trong `ServiceRouter.selectBackend`:

| Chiến lược           | Hành vi                                                |
| -------------------- | ------------------------------------------------------ |
| `round-robin`        | Xoay vòng qua các backend một cách đồng đều (mặc định) |
| `random`             | Chọn ngẫu nhiên một backend                            |
| `least-connections`  | Gửi tới backend có ít kết nối đang hoạt động nhất      |
| `weighted`           | Dự kiến đánh trọng số theo `BackendConfig.weight`, nhưng **hiện tại rơi về chế độ ngẫu nhiên** — `selectWeighted` ủy quyền cho `selectRandom` (`selectWeighted`) vì `weight` không được mang theo trên trạng thái của từng backend mà nó chọn từ đó |

Bốn giá trị đó là những giá trị duy nhất mà kiểu dữ liệu và bộ điều phối cho phép. Không
có chiến lược `sticky`, `least-busy`, hay `primary`, và cũng không có
hook `stickyKey`/`sessionAffinity`. Ngữ nghĩa "Primary/fallback" được
thể hiện thông qua danh sách `backends` so với `fallback` của một route
(cách xử lý `backends`/`fallback` của route trong `ServiceRouter`), chứ không phải là một tên chiến lược.

## Quy tắc định tuyến cấp service {#service-level-routing-rules}

Việc định tuyến khớp dựa trên **tên service** (với ký tự đại diện `*`) — không dựa trên
phương thức (method). Cấu hình nó bên dưới `router.routes`:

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

Một route nhắm tới các **id** của backend. Các id trong `fallback` sẽ được thử khi các
`backends` chính không khả dụng. Để tách biệt lượt đọc và lượt ghi theo
phương thức, hãy công bố chúng thành các service riêng biệt (ví dụ `orders` và
`orders-read`) và định tuyến theo từng service.

## Giám sát trạng thái sức khỏe {#health-monitoring}

Các tùy chọn kiểm tra sức khỏe là các trường **phẳng** ở cấp cao nhất (`MultiBackendClientOptions` trong `types.ts`),
không phải một đối tượng `health` lồng nhau:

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
(trong `ServiceRouter`, trước khi lựa chọn), nhờ vậy các backend không khỏe mạnh sẽ bị loại khỏi
vòng quay; pool vẫn tiếp tục thăm dò chúng và chúng sẽ quay trở lại ngay khi đạt đủ
`healthyThreshold` lần thành công liên tiếp.

## Chuyển đổi dự phòng (Failover) {#failover}

`failover` là một giá trị **boolean** (mặc định `true`), không phải một đối tượng tùy chọn,
và `maxFailoverAttempts` (mặc định 2) giới hạn số lần thử lại:

```typescript
new MultiBackendClient({
  backends: [...],
  failover:            true,
  maxFailoverAttempts: 2,             // up to 2 extra backends tried
});
```

Vòng lặp failover (khối catch trong vòng lặp failover của `MultiBackendClient`) sẽ thử lại với **bất kỳ**
lỗi nào được ném ra — không có hook phân loại `retriableErrors`, do đó khối
catch không kiểm tra lỗi trước khi thử lại. Tuy nhiên, nó
sẽ bỏ qua một ứng viên có circuit breaker đang mở
(`isCircuitClosed`). Một lời gọi đơn lẻ có thể bỏ qua hoàn toàn cơ chế failover
thông qua `hints.noFailover` cho từng yêu cầu (`hints.noFailover`).

Để *cô lập* lỗi, hãy cấu hình **circuit breaker** (`circuitBreaker` trong `types.ts`)
— đây là cơ chế thực sự để cắt tải một backend lỗi. Nó theo dõi
các lỗi trên từng backend và chuyển trạng thái closed → open → half-open
(`recordFailure` / `isCircuitClosed`):

```typescript
circuitBreaker: {
  enabled:      true,
  threshold:    5,                    // failures inside the window (default 5)
  window:       60_000,               // error-tracking window (default 60s)
  resetTimeout: 30_000,               // wait before half-open (default 30s)
}
```

Chỉ những lỗi nằm trong khoảng `window` mới được tính vào `threshold`; các lỗi cũ hơn sẽ hết hạn
và bị loại bỏ. Một lần thành công khi đang ở trạng thái half-open sẽ đóng mạch và xóa sạch
lịch sử. Do đó, bộ ngắt mạch đo lường *tỷ lệ* lỗi — ba lỗi cách nhau một
phút với cửa sổ 60s sẽ không bao giờ trùng nhau, và mạch vẫn giữ trạng thái
đóng.

## Mô hình kết nối {#connection-model}

Không có connection pool có kích thước cố định. `BackendPool` giữ một
`BackendClient` cho mỗi id backend (`BackendPool`), và mỗi
`BackendClient` giữ tối đa một transport — một
`HttpTransportClient` đơn lẻ *hoặc* một `WebSocketConnection` đơn lẻ
(`BackendClient`), được chọn bởi trường `transport` của backend.
Tùy chọn `pool: { min, max, idleTimeoutMs }` theo từng backend không phải là một tùy chọn có thật.

## Khả năng quan sát (Observability) {#observability}

Theo dõi độ trễ của từng lời gọi và backend được chọn (cấu trúc metric chính xác
tùy thuộc vào tầng metrics của bạn — mang tính minh họa):

```typescript
metrics.histogram('rpc.duration_ms', {
  service: 'users@1.0.0',
  method:  'findById',
  backend: 'api-2',
}).observe(duration);
```

Hữu ích để phát hiện lưu lượng mất cân bằng, các backend chậm, hoặc
các sự kiện failover bị bỏ sót.

## Khi nào không nên dùng MultiBackend {#when-not-to-use-multibackend}

- **Chỉ có một backend.** Kết nối trực tiếp một peer đơn lẻ
  (`netron.connect(url)` → `queryInterface`) — đơn giản hơn.
- **Định tuyến liên vùng (Cross-region routing).** Một client ở một vùng định tuyến xuyên
  vùng sẽ làm tăng độ trễ khứ hồi (round-trip latency) mà một bộ cân bằng tải vùng
  che giấu tốt hơn. Hãy đặt logic đa backend ở tầng LB.
- **Phiên có trạng thái (Stateful sessions).** Các kết nối WebSocket mang theo trạng thái phiên.
  Một client đa backend có thể định tuyến lại giữa phiên, làm hỏng
  trạng thái. Đối với các phiên có trạng thái, hãy ghim cố định vào một backend.

## Các phản mẫu (Anti-patterns) {#anti-patterns}

- **Định tuyến toàn bộ một service nóng về một backend.** Một route ghim một
  service có lưu lượng cao vào một id backend duy nhất sẽ làm mất khả năng phân tán tải. Hãy cấp cho
  các service bận rộn nhiều backend với `round-robin` /
  `least-connections`.
- **`unhealthyThreshold` quá nhạy.** Đánh dấu một backend là không khỏe mạnh
  chỉ sau một lần lỗi rất dễ bị ảnh hưởng bởi nhiễu. Ba (mặc định) là một mức cơ sở
  tốt; hãy tăng giá trị này đối với các mạng rất chập chờn.
- **Dựa dẫm vào failover để che giấu lỗi ứng dụng.** Failover hiện tại
  thử lại với bất kỳ lỗi nào, vì vậy một lỗi ứng dụng mang tính tất định sẽ được
  thử lại trên mọi backend và vẫn thất bại. Hãy ưu tiên sử dụng circuit
  breaker cho các sự cố hạ tầng, và đừng dựa vào failover để
  che đậy các lỗi thuộc nhóm 4xx.
