---
sidebar_position: 4
id: "vi/frontend/netron/transports"
slug: "/vi/docs/frontend/netron/transports"
title: "Giao thức truyền tải"
description: "Chọn giao thức truyền tải Netron, giới hạn vòng đời của một lời gọi và theo dõi quá trình khôi phục kết nối."
locale: "vi"
canonicalId: "frontend/netron/transports"
canonicalSha256: "c1d29e861c45552e"
---

# Giao thức truyền tải {#transports}

Chọn giao thức truyền tải mà dịch vụ cung cấp tại URL bạn đang gọi. Một gateway
có thể phục vụ HTTP RPC tại một đường dẫn và nâng cấp WebSocket tại một đường dẫn khác.

| Client | Sử dụng cho | Lựa chọn giao thức truyền tải |
| --- | --- | --- |
| `createClient` / `NetronClient` | RPC độc lập framework tới một backend | Mặc định là `http`, hoặc chỉ định rõ `websocket` |
| `HttpClient` | HTTP RPC có xác thực hoặc middleware tùy chỉnh | HTTP |
| `WebSocketClient` | RPC nhị phân, tác vụ do server khởi tạo và sự kiện kết nối lại | WebSocket |
| `createMultiBackendClient` | Nhiều backend với endpoint và chính sách riêng biệt | Cấu hình `http` hoặc `websocket` cho từng backend |
| `NetronReactClient` | Truy vấn, đột biến dữ liệu (mutation) và đăng ký nhận sự kiện trong React | `http`, `websocket` hoặc `auto` dành riêng cho React |

## HTTP {#http}

Cung cấp một URL cơ sở tuyệt đối. Client trên trình duyệt sẽ nối thêm `/netron/invoke` và
gửi một yêu cầu JSON POST. Phương thức HTTP `connect()` khởi tạo client cục bộ. Để kiểm tra
xem dịch vụ có thể kết nối được hay không, hãy gọi một thao tác đọc được phép hoặc endpoint kiểm tra mức độ sẵn sàng (readiness probe) của dịch vụ đó.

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

`signal` là trạng thái điều khiển cục bộ, không bao giờ là một phần của payload truyền qua mạng. Việc hủy
lời gọi sẽ reject với `signal.reason`. Thời hạn (`deadline`) bao trùm các lần thử truyền tải, thời gian chờ backoff,
giải mã thân phản hồi và middleware xử lý phản hồi. Một phản hồi có phần header đến
trước thời hạn vẫn có thể bị quá thời gian (timeout) trong khi phần thân đang được đọc.
Việc hủy hoặc hết thời hạn không kích hoạt thử lại qua mạng hay làm mới xác thực.
Việc hủy bỏ từ phía bên gọi không hoàn tác một thao tác đã được server tiếp nhận.

Việc thử lại qua mạng yêu cầu **cả** `http.retry: true` ở phía client lẫn
`idempotent: true` ở lời gọi. Tùy chọn thứ hai là khẳng định của bên gọi về bản chất thao tác,
không phải khóa idempotency hay cam kết khử trùng lặp từ phía server. Đừng bật tùy chọn này cho một
thao tác ghi chỉ vì kết nối bị lỗi không trả về kết quả. Hãy sử dụng ID thao tác theo miền nghiệp vụ
kèm ngữ nghĩa phát lại phía server khi một thao tác ghi bắt buộc phải được thử lại.
HTTP client trực tiếp không tự suy luận thuộc tính này từ tên phương thức.

Đối với một endpoint RPC cố định, hãy sử dụng `http.redirect` trên `createClient` hoặc truyền trực tiếp
`redirect: 'error'` vào `HttpClient`.
Khi đó Fetch sẽ từ chối chuyển hướng trước khi gửi lại yêu cầu tới một địa chỉ khác.
Điều này giúp bảo vệ phần thân dữ liệu gửi đi và các header thông tin xác thực tùy chỉnh. Với nhiều
backend, hãy thiết lập `http.redirect` trên backend cần chính sách này. Nếu bỏ qua
tùy chọn này, hành vi chuyển hướng mặc định của Fetch sẽ được giữ nguyên.

Các hook truy vấn dịch vụ sẽ chuyển tiếp tín hiệu hủy của truy vấn. Việc unmount một component
không tự động hủy một mutation: kết quả phía server của nó có thể đã được ghi nhận.

### Định dạng gói tin HTTP {#http-wire-format}

Giao thức truyền tải trực tiếp trên trình duyệt gửi JSON bằng phương thức POST tới `/netron/invoke`:

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

Một phản hồi thành công chứa cùng `id`, `success: true` và `data`.
Một lời gọi thất bại chứa `success: false` và một đối tượng `error` có cấu trúc. Titan cũng
có thể từ chối một yêu cầu trước khi đưa vào xử lý RPC bằng một lỗi truyền tải HTTP. Client
phân biệt được sự từ chối đó với một gói RPC thành công. ID không khớp,
gói dữ liệu sai định dạng hoặc lỗi HTTP nhưng lại mang trạng thái RPC thành công đều sẽ bị từ chối.
Payload của ứng dụng vẫn cần các schema kiểm tra lúc chạy (runtime) riêng; kiểu trả về của TypeScript
không thể xác thực các byte nhận được qua mạng.

## WebSocket {#websocket}

Sử dụng URL của một listener WebSocket nhị phân Netron. Hãy `await connect()` trước khi
thực hiện các lời gọi. Lệnh này sẽ chờ quá trình bắt tay (handshake) của Netron hoàn tất. Sử dụng client trực tiếp khi cần
các sự kiện kết nối, khám phá dịch vụ (service discovery) hoặc trình xử lý tác vụ do server khởi tạo.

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

Tính năng khám phá dịch vụ sẽ phân giải ID định nghĩa giao thức truyền tải (wire definition ID) của một dịch vụ trên
server đang kết nối. Tính năng này mặc định tắt (opt-in). Chỉ bật nó đối với endpoint đáng tin cậy. Ngoài ra,
bạn có thể cung cấp một bảng ánh xạ `serviceDefinitions` đã biết trước. Đăng ký một tác vụ có tên do server khởi tạo
bằng `socket.onTask(name, handler)` khi hợp đồng dịch vụ yêu cầu.

### Hành vi kết nối lại {#reconnect-behaviour}

Tính năng tự động kết nối lại được bật mặc định. Khoảng thời gian thử lại cơ bản là 1.000 ms
và giới hạn số lần thử mặc định là `Infinity`. Các lần thử lại thông thường sử dụng chiến lược lùi mũ
kèm nhiễu ngẫu nhiên (exponential backoff with jitter), tối đa 30 giây với giá trị cơ sở mặc định. Khi server khởi động lại
được báo hiệu qua mã đóng kết nối 1012, độ trễ ban đầu có nhiễu ngẫu nhiên sẽ là 1–3 giây.
Sự kiện `reconnecting` cung cấp độ trễ thực tế. Nếu dùng hết giới hạn số lần thử hữu hạn,
trạng thái sẽ chuyển sang `failed` và phát sự kiện `reconnect-failed`. Gọi `disconnect()` một cách tường minh
sẽ kết thúc vòng lặp kết nối lại.

Một socket bị đóng sẽ reject các lời gọi đang chờ xử lý của nó. Đối với một thao tác ghi bị gián đoạn,
hãy kiểm tra kết quả đã được ghi nhận trước khi gửi lại. Đối với các sự kiện, trình quản lý
đăng ký (subscription manager) của React sẽ đăng ký lại các tên sự kiện đã đăng ký sau khi kết nối lại. Hãy khôi phục
các sự kiện bị bỏ lỡ trong thời gian gián đoạn bằng con trỏ (cursor) của dịch vụ hoặc một bản chụp (snapshot) mới.

Các lớp client trực tiếp cũng có thể được import riêng lẻ từ
`@omnitron-dev/netron-browser/client/http` và
`@omnitron-dev/netron-browser/client/websocket`.

### Bầu chọn leader WebSocket đa tab {#multi-tab-leader-election}

Để duy trì một kết nối WebSocket dùng chung duy nhất cho mỗi hồ sơ trình duyệt trên nhiều tab đang mở, hãy sử dụng
`createLeaderElection` từ `@omnitron-dev/netron-browser` (được hỗ trợ bởi
`createWebLocksAdapter` và `createBroadcastChannelAdapter`, hoặc các adapter
`ILeaderLock` / `ILeaderChannel` có thể chèn vào khi kiểm thử; ném ra lỗi
`LeaderElectionUnavailableError` khi cả Web Locks lẫn BroadcastChannel đều không
khả dụng):

```typescript
import { createLeaderElection } from '@omnitron-dev/netron-browser';

export function startTabElection(userId: string, onOpen: () => void, onClose: () => void) {
  const election = createLeaderElection({
    lockName: `ws:${userId}`,
    channelName: `ws:${userId}:bus`,
  });

  election.onRoleChange((role) => {
    if (role === 'leader') onOpen();
    else onClose();
  });

  election.onMessage((data) => {
    console.debug('broadcast event', data);
  });

  return election;
}
```

Khi tab leader đóng lại hoặc gọi `dispose()`, trình duyệt sẽ giải phóng Web
Lock và tự động thăng cấp tab đang chờ tiếp theo.

## Lựa chọn giao thức truyền tải trong React {#react-transport-selection}

Sử dụng `transport: 'http'` cho API chỉ hỗ trợ HTTP, bao gồm cả ứng dụng React
đứng sau một HTTP gateway. Sử dụng `'websocket'` cho dịch vụ chỉ hỗ trợ WebSocket.

`NetronReactClient` mặc định sử dụng `'auto'`. Khi không có đối tượng `window` của trình duyệt, nó sẽ chọn
HTTP. Trong trình duyệt, nó mở WebSocket trước, chờ quá trình bắt tay (handshake) hoàn tất, rồi mới
khởi tạo HTTP với cùng URL đã cấu hình. Các lời gọi ưu tiên WebSocket đang kết nối
và có thể dùng HTTP client đã khởi tạo trong lúc socket bị ngắt.
Nếu kết nối WebSocket ban đầu thất bại, `connect()` sẽ reject trước khi khởi tạo HTTP.
Đối với chế độ này, hãy cung cấp một URL cơ sở HTTP(S) tuyệt đối phục vụ
cả nâng cấp WebSocket lẫn đường dẫn HTTP RPC. Đối với các endpoint tách biệt,
hãy cấu hình rõ ràng từng backend.

## Trạng thái kết nối và chỉ số {#connection-state-and-metrics}

Các client trình duyệt trực tiếp cung cấp `getState()` và `getMetrics()`.
Các trạng thái kết nối gồm `disconnected`, `connecting`, `connected`,
`reconnecting` và `failed`. Một React component nằm trong `NetronProvider`
có thể đọc `state`, `error` và `reconnect` từ `useNetronConnection()`.

```typescript
const { transport, state, requestsSent, responsesReceived, errors, avgLatency } =
  client.getMetrics();
```

Các bộ đếm này thuộc về riêng client hiện tại. `avgLatency` là tùy chọn và được đo
bằng mili-giây. Hãy sử dụng bộ nhớ đệm truy vấn (query cache) hoặc [giao diện HTTP dạng fluent](./browser.md#fluent-http-interface--caching-retry-circuit-breaking)
khi từng thao tác đọc riêng lẻ cần lưu đệm hoặc khử trùng lặp.

## Xem thêm {#see-also}

- [Các client HTTP và WebSocket](./browser.md)
- [Xác thực và truyền tải cookie](./auth.md)
- [Đăng ký nhận sự kiện trong React](./react.md)
- [Định tuyến đa backend](./multi-backend.md)
