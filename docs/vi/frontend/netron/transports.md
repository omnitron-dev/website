---
sidebar_position: 4
id: "vi/frontend/netron/transports"
slug: "/vi/docs/frontend/netron/transports"
title: "Phương thức truyền tải"
description: "Chọn phương thức truyền tải Netron, giới hạn vòng đời của một lời gọi và theo dõi quá trình khôi phục kết nối."
locale: "vi"
canonicalId: "frontend/netron/transports"
canonicalSha256: "9c09021dbb39c9a8"
---

# Phương thức truyền tải {#transports}

Chọn phương thức truyền tải mà dịch vụ cung cấp tại URL bạn đang gọi. Một gateway có thể phục vụ HTTP RPC tại một đường dẫn và nâng cấp WebSocket tại một đường dẫn khác.

| Client | Mục đích sử dụng | Lựa chọn phương thức truyền tải |
| --- | --- | --- |
| `createClient` / `NetronClient` | RPC độc lập với framework tới một backend | Mặc định là `http`, hoặc chỉ định tường minh `websocket` |
| `HttpClient` | HTTP RPC có xác thực hoặc middleware tùy chỉnh | HTTP |
| `WebSocketClient` | Binary RPC, tác vụ do server khởi tạo và các sự kiện kết nối lại | WebSocket |
| `createMultiBackendClient` | Nhiều backend với các endpoint và chính sách riêng biệt | Cấu hình `http` hoặc `websocket` cho từng backend |
| `NetronReactClient` | Các truy vấn, mutation và đăng ký sự kiện trong React | `http`, `websocket` hoặc `auto` dành riêng cho React |

## HTTP {#http}

Cung cấp một base URL tuyệt đối. Client trên trình duyệt sẽ nối thêm `/netron/invoke` và gửi một yêu cầu JSON POST. Phương thức `connect()` của HTTP sẽ khởi tạo client cục bộ. Để kiểm tra xem dịch vụ có thể truy cập được hay không, hãy gọi một thao tác đọc được cấp phép hoặc endpoint kiểm tra trạng thái sẵn sàng (readiness probe) của dịch vụ đó.

```typescript
import { createClient } from '@omnitron-dev/netron-browser';

const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  timeout: 10_000,
  headers: { 'X-Client': 'web/1.0' },
  http: { retry: true, maxRetries: 3, redirect: 'error' },
});
await client.connect();
```

### Vòng đời lời gọi và phát lại {#invocation-lifetime-and-replay}

```typescript
const controller = new AbortController();
const result = await client.invoke('Catalog', 'list', [], {
  signal: controller.signal,
  timeout: 10_000,
  idempotent: true,
});
```

`signal` là trạng thái điều khiển cục bộ, không bao giờ nằm trong payload truyền qua mạng. Việc hủy sẽ reject với lý do `signal.reason`. Thời hạn (deadline) bao gồm các lần thử truyền tải, thời gian chờ backoff, giải mã phần thân phản hồi và middleware xử lý phản hồi. Một phản hồi đã nhận được header trước khi hết thời hạn vẫn có thể bị timeout trong lúc đọc phần thân. Việc hủy và hết thời hạn không kích hoạt thử lại qua mạng hay làm mới xác thực. Hủy bỏ từ phía bên gọi không hoàn tác một thao tác đã được server chấp nhận.

Việc thử lại qua mạng yêu cầu **cả hai**: `http.retry: true` trên client và `idempotent: true` khi gọi. Tùy chọn thứ hai là khẳng định của bên gọi về thao tác đó, không phải là idempotency key hay sự đảm bảo chống trùng lặp từ phía server. Đừng đặt tùy chọn này cho một thao tác ghi chỉ vì kết nối thất bại không trả về kết quả. Hãy sử dụng một ID thao tác theo miền nghiệp vụ (domain operation ID) cùng ngữ nghĩa phát lại (replay) ở phía server khi một thao tác ghi cần được thử lại. HTTP client trực tiếp không tự suy luận thuộc tính này từ tên phương thức.

Đối với một RPC endpoint cố định, hãy sử dụng `http.redirect` trên `createClient` hoặc truyền trực tiếp `redirect: 'error'` vào `HttpClient`. Khi đó Fetch sẽ từ chối chuyển hướng trước khi gửi lại yêu cầu tới một địa chỉ khác. Điều này giúp bảo vệ phần thân dữ liệu gửi đi và các header thông tin xác thực tùy chỉnh. Với nhiều backend, hãy đặt `http.redirect` trên backend cần chính sách này. Việc bỏ qua tùy chọn sẽ giữ nguyên hành vi chuyển hướng mặc định của Fetch.

Các hook truy vấn dịch vụ sẽ chuyển tiếp tín hiệu hủy truy vấn. Việc một component bị unmount không tự động hủy một mutation: kết quả ở phía server của nó có thể đã được ghi nhận.

### Định dạng truyền tải HTTP {#http-wire-format}

Phương thức truyền tải trực tiếp trên trình duyệt gửi JSON bằng POST tới `/netron/invoke`:

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

Một phản hồi thành công chứa cùng `id`, `success: true`, và `data`. Một lời gọi thất bại chứa `success: false` và một `error` có cấu trúc. Titan cũng có thể từ chối yêu cầu trước khi tiếp nhận RPC bằng một lỗi truyền tải HTTP. Client phân biệt rõ sự từ chối đó với một envelope RPC thành công. Một ID không khớp, envelope sai định dạng hoặc lỗi HTTP nhưng lại mang kết quả RPC thành công đều sẽ bị reject. Payload ở tầng ứng dụng vẫn cần các schema kiểm tra lúc chạy (runtime schema) của riêng chúng; kiểu trả về của TypeScript không thể xác thực các byte nhận được qua mạng.

## WebSocket {#websocket}

Sử dụng URL của một listener WebSocket nhị phân Netron. Hãy `await connect()` trước khi thực hiện các lời gọi. Phương thức này sẽ đợi bắt tay (handshake) Netron hoàn tất. Sử dụng client trực tiếp cho các sự kiện kết nối, khám phá dịch vụ hoặc các trình xử lý tác vụ do server khởi tạo.

```typescript
import { WebSocketClient } from '@omnitron-dev/netron-browser';

const socket = new WebSocketClient({
  url: 'wss://api.example.com/rpc',
  enableServiceDiscovery: true,
  reconnect: true,
  reconnectInterval: 1_000,
  maxReconnectAttempts: 12,
});

socket.on('reconnecting', ({ attempt, delay, announced }) => {
  console.info(announced ? 'Server restarting' : 'Connection lost', { attempt, delay });
});
await socket.connect();
try {
  const items = await socket.invoke('Catalog@1.0.0', 'list', []);
  console.info(items);
} finally {
  await socket.disconnect();
}
```

Tính năng khám phá dịch vụ (service discovery) phân giải ID định nghĩa truyền tải (wire definition ID) của một dịch vụ trên server đã kết nối. Tính năng này mặc định tắt và chỉ bật khi chủ động cấu hình (opt-in). Chỉ bật nó đối với một endpoint đáng tin cậy. Ngoài ra, bạn có thể cung cấp một map `serviceDefinitions` đã biết trước. Đăng ký một tác vụ định danh do server khởi tạo bằng `socket.onTask(name, handler)` khi hợp đồng dịch vụ yêu cầu.

### Hành vi kết nối lại {#reconnect-behaviour}

Tự động kết nối lại được bật theo mặc định. Khoảng thời gian thử lại cơ sở là 1.000 ms và giới hạn số lần thử mặc định là `Infinity`. Các lần thử lại thông thường sử dụng exponential backoff kèm jitter, giới hạn tối đa ở 30 giây với giá trị cơ sở mặc định. Khi server khởi động lại được báo hiệu bằng mã đóng kết nối 1012, độ trễ ban đầu có jitter sẽ nằm trong khoảng 1–3 giây. Sự kiện `reconnecting` cung cấp thời gian trễ thực tế. Khi vượt quá giới hạn hữu hạn số lần thử, trạng thái sẽ chuyển sang `failed` và phát ra sự kiện `reconnect-failed`. Gọi `disconnect()` tường minh sẽ kết thúc vòng lặp kết nối lại.

Một socket đã đóng sẽ reject các lời gọi đang chờ xử lý trên nó. Đối với một thao tác ghi bị gián đoạn, hãy kiểm tra kết quả đã được ghi nhận của nó trước khi gửi lại. Đối với các sự kiện, trình quản lý đăng ký (subscription manager) của React sẽ tự động đăng ký lại các tên sự kiện đã đăng ký sau khi kết nối lại. Hãy khôi phục các sự kiện bị bỏ lỡ trong thời gian mất kết nối bằng cursor của dịch vụ hoặc lấy một snapshot mới.

## Lựa chọn phương thức truyền tải trong React {#react-transport-selection}

Sử dụng `transport: 'http'` cho API chỉ dùng HTTP, bao gồm cả ứng dụng React đứng sau một HTTP gateway. Sử dụng `'websocket'` cho dịch vụ chỉ dùng WebSocket.

`NetronReactClient` mặc định là `'auto'`. Khi không có đối tượng `window` của trình duyệt, nó sẽ chọn HTTP. Trên trình duyệt, nó mở WebSocket trước, đợi bắt tay hoàn tất, rồi mới khởi tạo HTTP với cùng URL đã cấu hình. Các lời gọi ưu tiên sử dụng WebSocket đang kết nối và có thể dùng HTTP client đã được khởi tạo trong lúc socket tạm ngưng. Nếu kết nối WebSocket ban đầu thất bại, `connect()` sẽ reject trước khi khởi tạo HTTP. Với chế độ này, hãy cung cấp một base URL HTTP(S) tuyệt đối phục vụ cả nâng cấp WebSocket lẫn đường dẫn HTTP RPC. Đối với các endpoint tách biệt, hãy cấu hình tường minh từng backend.

## Trạng thái kết nối và số liệu {#connection-state-and-metrics}

Các client trực tiếp trên trình duyệt cung cấp `getState()` và `getMetrics()`. Các trạng thái kết nối gồm `disconnected`, `connecting`, `connected`, `reconnecting` và `failed`. Một React component nằm trong `NetronProvider` có thể đọc `state`, `error` và `reconnect` từ `useNetronConnection()`.

```typescript
const { transport, state, requestsSent, responsesReceived, errors, avgLatency } =
  client.getMetrics();
```

Các bộ đếm này thuộc về riêng client hiện tại. `avgLatency` là tùy chọn và được đo bằng mili-giây. Hãy sử dụng bộ nhớ đệm truy vấn (query cache) hoặc [giao diện HTTP dạng fluent](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) khi từng thao tác đọc riêng lẻ cần bộ nhớ đệm hoặc khử trùng lặp.

## Xem thêm {#see-also}

- [Các HTTP và WebSocket client](./browser.md)
- [Xác thực và truyền tải cookie](./auth.md)
- [Đăng ký sự kiện trong React](./react.md)
- [Định tuyến đa backend](./multi-backend.md)
