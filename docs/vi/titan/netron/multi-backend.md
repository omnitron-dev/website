---
sidebar_position: 6
id: "vi/titan/netron/multi-backend"
slug: "/vi/docs/titan/netron/multi-backend"
title: "Đa Backend"
description: "Một client, nhiều máy chủ — pool kết nối, chuyển đổi dự phòng và định tuyến theo phương thức."
locale: "vi"
canonicalId: "titan/netron/multi-backend"
canonicalSha256: "41bf6f735bdfec3f"
---

# Đa Backend {#multi-backend}

`MultiBackendClient` là một Netron client phân phối yêu cầu tới nhiều máy chủ. Nó cung cấp cùng một giao diện như client đơn backend; việc lựa chọn backend được xử lý nội bộ. Thành phần này được export từ `@omnitron-dev/titan/netron/multi-backend`, và cấu trúc tùy chọn của nó là interface `MultiBackendClientOptions` trong `packages/titan/src/netron/multi-backend/types.ts`.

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

- **Read replica.** Phân phối thao tác đọc theo kiểu round-robin qua các replica; thao tác ghi đi tới primary.
- **Backend phân mảnh (sharded).** Định tuyến theo khóa của yêu cầu (user ID, tenant ID).
- **Mục tiêu chuyển đổi dự phòng (failover).** Các backend khỏe mạnh phục vụ lưu lượng; các backend gặp sự cố sẽ bị loại ra, sau đó quay trở lại khi các lượt kiểm tra (probe) thành công.

## Ví dụ tối thiểu {#the-minimal-example}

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

Các phương thức vòng đời và cấu trúc liên kết (topology) trên `MultiBackendClient` bao gồm `connect()`, `disconnect()`, `addBackend(config)`, `removeBackend(id)`, `setBackendDraining(id, draining)`, `getMetrics()`, và `getBackendStatuses()` (mỗi `BackendStatus` cung cấp `draining` và `inFlight`). Client phát ra các sự kiện `'backendConnect'`, `'backendDisconnect'`, `'backendHealthChange'`, `'backendError'`, và `'failover'`.

Mặc định, mọi lời gọi (bao gồm các lời gọi qua `client.service<T>()`) chỉ thực hiện **một lần thử** ngay cả khi `failover` là `true`. Failover chỉ chạy khi `failover: true` **và** từng lời gọi riêng lẻ chủ động bật tùy chọn `hints: { idempotent: true }` (mà không có `hints.noFailover: true`), tối đa `maxFailoverAttempts` lần (mặc định là 2).

## Chiến lược cân bằng tải {#strategies}

Chiến lược cân bằng tải là một `LoadBalancingStrategy` (`LoadBalancingStrategy` trong `types.ts`), được cấu hình trên một route (`router.routes[].strategy`) hoặc qua `router.defaultStrategy` (mặc định là `round-robin`). Router điều phối dựa trên giá trị này trong `ServiceRouter.selectBackend`:

| Chiến lược           | Hành vi                                                                                                                                                                                                                      |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `round-robin`        | Xoay vòng đều qua các backend (mặc định)                                                                                                                                                                                     |
| `random`             | Chọn ngẫu nhiên một backend                                                                                                                                                                                                  |
| `least-connections`  | Gửi tới backend có ít kết nối đang hoạt động nhất                                                                                                                                                                            |
| `weighted`           | Chọn ngẫu nhiên có trọng số sử dụng `BackendConfig.weight` (được phản ánh trên `BackendStatus.weight`; nếu không đặt thì mặc định là `1`, đặt tường minh `<= 0` sẽ rút lưu lượng với trọng số `0`, chỉ chuyển sang ngẫu nhiên đều nếu tổng trọng số `<= 0`) |

Bốn giá trị đó là những giá trị duy nhất mà kiểu dữ liệu và bộ điều phối cho phép. Không có chiến lược `sticky`, `least-busy`, hay `primary`, và không có hook `stickyKey`/`sessionAffinity`. Ngữ nghĩa "primary/fallback" được thể hiện thông qua danh sách `backends` và `fallback` của một route (cơ chế xử lý `backends`/`fallback` của route trong `ServiceRouter`), không phải bằng tên chiến lược.

## Quy tắc định tuyến ở cấp service {#service-level-routing-rules}

Việc định tuyến khớp theo **tên service** (hỗ trợ ký tự đại diện `*`) — không theo phương thức (method). Hãy cấu hình nó trong `router.routes`:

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

Một route nhắm tới các **id** của backend. Các id trong `fallback` sẽ được thử khi danh sách `backends` chính không khả dụng; nếu dùng hết cả danh sách chính và danh sách fallback của một route tường minh, hệ thống trả về `null` thay vì rơi về `defaultBackends`. Đặt `router.localityAware: true` cùng với `router.clientRegion` và `BackendConfig.region` trên từng backend để ưu tiên các backend cục bộ trước khi chuyển sang vùng khác. Chỉ truyền `context.backendId` thể hiện **sự ưu tiên** trong phạm vi danh sách cho phép của route; kết hợp `context.backendId` với `hints: { noFailover: true }` để bắt buộc dùng đúng backend đó (báo lỗi trước khi điều phối nếu không khả dụng). Để tách riêng đọc và ghi theo phương thức, hãy tách chúng thành các service riêng biệt (ví dụ `orders` và `orders-read`) và định tuyến theo từng service.

## Giám sát trạng thái sức khỏe {#health-monitoring}

Các tùy chọn kiểm tra sức khỏe (health-check) là các trường **phẳng** ở cấp cao nhất (`MultiBackendClientOptions` trong `types.ts`), không phải một đối tượng `health` lồng nhau:

```typescript
new MultiBackendClient({
  backends: [...],
  healthChecks:        true,          // default true
  healthCheckInterval: 30_000,        // default 30s
  unhealthyThreshold:  3,             // consecutive failures → unhealthy (default 3)
  healthyThreshold:    2,             // consecutive successes → healthy (default 2)
});
```

Không có trường `timeoutMs` cho mỗi lần kiểm tra. Router lọc bỏ mọi backend có `health` là `'unhealthy'` trước khi lựa chọn (trong `ServiceRouter`, trước bước chọn), nên các backend không khỏe mạnh sẽ bị loại khỏi vòng quay; pool vẫn tiếp tục thăm dò (poll) chúng và chúng sẽ quay lại hàng đợi khi đạt đủ số lần thành công liên tiếp theo `healthyThreshold`.

## Chuyển đổi dự phòng (Failover) {#failover}

`failover` là một giá trị **boolean** (mặc định `true`), không phải một đối tượng tùy chọn, và `maxFailoverAttempts` (mặc định 2) giới hạn số lần thử lại bổ sung:

```typescript
new MultiBackendClient({
  backends: [...],
  failover:            true,
  maxFailoverAttempts: 2,             // up to 2 extra backends tried for idempotent calls
});
```

**Failover được bật theo từng lời gọi và phân loại theo lỗi.** Mọi lời gọi (bao gồm các proxy từ `client.service<T>()`) chỉ thực hiện **một lần thử theo mặc định**. Failover chỉ xảy ra khi:

1. `failover: true` và `maxFailoverAttempts > 0` trên client.
2. Lời gọi truyền `hints: { idempotent: true }` và **không** đặt `hints.noFailover: true`.
3. Lỗi là một `TitanError` có thể thử lại (`error.isRetryable()`) với `retryDelayFloorMs(error) === 0` — các lỗi từ chối xác thực HTTP `401`/`403` và các phản hồi mang độ trễ `Retry-After` khác 0 sẽ không bao giờ failover, đồng thời `401`/`403` hoặc việc hủy từ phía bên gọi (`hints.signal`) không kích hoạt circuit breaker hay bộ đếm lỗi của backend.

Toàn bộ quá trình định tuyến, các listener failover và các lần thử đều dùng chung một thời hạn đầu-cuối (end-to-end deadline), bị giới hạn bởi thời hạn của lời gọi cha (nếu có) và `min(client.timeout, hints.timeout)` (truyền `hints.signal` để hỗ trợ hủy từ phía bên gọi). Các yêu cầu HTTP POST trực tiếp tới `/netron/invoke` áp dụng `redirect: 'error'`.

### Rút lưu lượng (draining) và kiểm tra lỗi {#draining-and-failure-inspection}

Đặt `draining: true` trên một `BackendConfig` hoặc gọi `client.setBackendDraining(backendId, true)` để loại bỏ một backend khỏi luồng định tuyến mới (`getHealthyBackends()`, `hasAvailableBackend()`, `ServiceRouter`, và gọi trực tiếp `BackendClient.invoke`), đồng thời vẫn duy trì các lượt kiểm tra sức khỏe và cho phép các lời gọi đang xử lý dở hoàn tất (`BackendStatus.draining` và `BackendStatus.inFlight`). `removeBackend(id)` sẽ thực hiện rút lưu lượng (drain) backend trước rồi xóa đồng bộ trạng thái của router/circuit-breaker khi sự kiện `backendRemoved` xảy ra.

Để kiểm tra bằng chứng điều phối cục bộ trên bất kỳ lời gọi thất bại nào, hãy truyền lỗi đó vào `getBackendCallFailure(error)` từ `@omnitron-dev/titan/netron/multi-backend`:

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

Để *cô lập* lỗi, hãy cấu hình **circuit breaker** (`circuitBreaker` trong `types.ts`) — đây là cơ chế thực sự dùng để cắt bỏ một backend hoạt động kém. Nó theo dõi lỗi trên từng backend và chuyển trạng thái closed → open → half-open (`recordFailure` / `isCircuitClosed`):

```typescript
circuitBreaker: {
  enabled:      true,
  threshold:    5,                    // failures inside the window (default 5)
  window:       60_000,               // error-tracking window (default 60s)
  resetTimeout: 30_000,               // wait before half-open (default 30s)
}
```

Chỉ những lỗi nằm trong khoảng `window` mới được tính vào `threshold`; các lỗi cũ hơn sẽ hết hiệu lực. Một lần thành công khi đang ở trạng thái half-open sẽ đóng mạch (closed) và xóa lịch sử lỗi. Vì vậy, circuit breaker đo *tần suất* lỗi — ba lỗi cách nhau một phút với cửa sổ 60s sẽ không bao giờ trùng nhau trong cùng cửa sổ, và mạch vẫn giữ trạng thái closed.

## Mô hình kết nối {#connection-model}

Không có connection pool giới hạn kích thước. `BackendPool` giữ một `BackendClient` cho mỗi backend id (`BackendPool`), và mỗi `BackendClient` giữ tối đa một transport — một `HttpTransportClient` duy nhất *hoặc* một `WebSocketConnection` duy nhất (`BackendClient`), được chọn dựa trên trường `transport` của backend. Tùy chọn `pool: { min, max, idleTimeoutMs }` cho từng backend không tồn tại.

## Khả năng quan sát (Observability) {#observability}

Theo dõi độ trễ của từng lời gọi và backend được chọn (cấu trúc metric cụ thể tùy thuộc vào tầng metric của bạn — mang tính minh họa):

```typescript
metrics.recordTyped('histogram', 'rpc_duration_ms', {
  app:     'my-api',
  service: 'users@1.0.0',
  method:  'findById',
  backend: 'api-2',
}, duration);
```

Hữu ích để phát hiện lưu lượng mất cân bằng, các backend chậm, hoặc các sự kiện failover bị bỏ sót.

## Khi nào không nên dùng MultiBackend {#when-not-to-use-multibackend}

- **Chỉ có một backend.** Kết nối trực tiếp tới một peer duy nhất (`netron.connect(url)` → `queryInterface`) sẽ đơn giản hơn.
- **Định tuyến liên vùng (cross-region).** Một client ở một vùng định tuyến xuyên vùng sẽ làm tăng độ trễ khứ hồi mà một load balancer cấp vùng có thể che giấu tốt hơn. Hãy đặt logic đa backend ở tầng LB.
- **Phiên có trạng thái (stateful sessions).** Kết nối WebSocket mang trạng thái phiên. Một multi-backend client có thể định tuyến lại giữa phiên, làm hỏng trạng thái. Đối với phiên có trạng thái, hãy ghim cố định vào một backend.

## Các mô hình cần tránh (Anti-patterns) {#anti-patterns}

- **Định tuyến toàn bộ một service nóng vào một backend.** Một route ghim service có lưu lượng cao vào một backend id duy nhất sẽ đánh mất khả năng phân tải. Hãy cấp nhiều backend cho các service bận rộn với `round-robin` / `least-connections`.
- **Đặt `unhealthyThreshold` quá nhạy.** Đánh dấu một backend là không khỏe mạnh chỉ sau một lần lỗi sẽ dễ bị ảnh hưởng bởi nhiễu. Mức 3 (mặc định) là một mốc cơ bản tốt; hãy tăng lên đối với mạng rất chập chờn.
- **Đặt `hints.idempotent: true` cho các thao tác ghi có tác dụng phụ.** Failover chỉ thử lại các lời gọi được đánh dấu `idempotent: true` và bỏ qua các phản hồi `401`/`403` cũng như `Retry-After`; chỉ dành `idempotent: true` cho thao tác đọc hoặc thao tác ghi có khóa chống trùng lặp (idempotency key), và kiểm tra `getBackendCallFailure(error)` khi `outcome === 'unknown'` trước khi thử lại một thao tác thay đổi dữ liệu.
