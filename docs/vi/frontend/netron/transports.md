---
sidebar_position: 4
id: "vi/frontend/netron/transports"
slug: "/vi/docs/frontend/netron/transports"
title: "Phương thức truyền tải"
description: "Chọn phương thức truyền tải Netron, giới hạn vòng đời của một lời gọi và theo dõi quá trình khôi phục kết nối."
locale: "vi"
canonicalId: "frontend/netron/transports"
canonicalSha256: "31abc4a471d5b770"
---

# Phương thức truyền tải {#transports}

Chọn phương thức truyền tải mà dịch vụ cung cấp tại URL bạn đang gọi. Một gateway
có thể phục vụ HTTP RPC tại một đường dẫn và nâng cấp WebSocket tại một đường dẫn khác.

| Client | Mục đích sử dụng | Lựa chọn phương thức truyền tải |
| --- | --- | --- |
| `createClient` / `NetronClient` | RPC độc lập với framework tới một backend | Mặc định là `http`, hoặc chỉ định rõ `websocket` |
| `HttpClient` | HTTP RPC có xác thực hoặc middleware tùy chỉnh | HTTP |
| `WebSocketClient` | RPC nhị phân, tác vụ do server khởi tạo và các sự kiện kết nối lại | WebSocket |
| `createMultiBackendClient` | Nhiều backend với các endpoint và chính sách riêng biệt | Cấu hình `http` hoặc `websocket` cho từng backend |
| `NetronReactClient` | Các query, mutation và đăng ký sự kiện trong React | `http`, `websocket` hoặc `auto` dành riêng cho React |

## HTTP {#http}

Cung cấp một base URL tuyệt đối. Client trên trình duyệt sẽ nối thêm `/netron/invoke` và
gửi một yêu cầu JSON POST. `connect()` của HTTP khởi tạo client ở phía cục bộ. Để kiểm tra
xem một dịch vụ có thể truy cập được hay không, hãy gọi một thao tác đọc được phép hoặc readiness probe của dịch vụ đó.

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

`signal` là trạng thái điều khiển cục bộ, không bao giờ nằm trong payload truyền qua mạng. Việc hủy
sẽ reject với `signal.reason`. Thời hạn của lời gọi (invocation deadline) bắt đầu **trước
middleware `PRE_REQUEST`** (middleware có thể rút ngắn `ctx.request.timeout` nhưng
không thể khởi động lại hoặc gia hạn đồng hồ đếm) và bao gồm cả `PRE_REQUEST`, quá trình
khám phá WebSocket, các lần thử trên tầng truyền tải, thời gian chờ backoff, giải mã response body và
middleware `POST_RESPONSE`. Một phản hồi có header đến trước thời hạn vẫn
có thể bị hết thời gian chờ (timeout) trong khi đang đọc phần body. Việc gọi `disconnect()` trên
`HttpClient` hoặc đóng/ngắt kết nối `WebSocketClient` sẽ hủy bỏ toàn bộ các lời gọi đang hoạt động và
đang chờ trong hàng đợi để chúng không bao giờ tiếp tục chạy qua một kết nối thay thế.
Việc hủy lời gọi và hết thời hạn sẽ không kích hoạt thử lại mạng (network retry) hoặc làm mới xác thực (auth refresh).
Việc hủy bỏ ở phía caller không hoàn tác một thao tác đã được server chấp nhận.

Các lần thử lại mạng yêu cầu **cả hai** tùy chọn: `http.retry: true` trên client và
`idempotent: true` trên lời gọi. Tùy chọn thứ hai là khẳng định của caller về thao tác đó,
không phải là idempotency key hay sự đảm bảo loại bỏ trùng lặp từ phía server. Không đặt tùy chọn này cho một
thao tác ghi chỉ vì kết nối bị lỗi không trả về câu trả lời. Hãy sử dụng một ID thao tác miền (domain operation ID)
với ngữ nghĩa phát lại phía server khi một thao tác ghi bắt buộc phải được thử lại.
HTTP client trực tiếp không suy luận thuộc tính này từ tên phương thức.

Đối với một RPC endpoint cố định, hãy sử dụng `http.redirect` trên `createClient` hoặc truyền
`redirect: 'error'` trực tiếp vào `HttpClient`.
Fetch khi đó sẽ từ chối chuyển hướng (redirect) trước khi phát lại yêu cầu tới một địa chỉ khác.
Điều này giúp bảo vệ payload khi gửi (publication body) và các header thông tin xác thực tùy chỉnh. Với nhiều
backend, hãy thiết lập `http.redirect` trên backend cần chính sách này. Việc bỏ qua
tùy chọn sẽ giữ nguyên hành vi chuyển hướng mặc định của Fetch.

Các hook truy vấn dịch vụ (service query hook) sẽ chuyển tiếp tín hiệu hủy của truy vấn. Việc unmount một component
không tự động hủy một mutation: kết quả phía server của nó có thể đã được ghi nhận (commit).

### Định dạng truyền tải HTTP {#http-wire-format}

Tầng truyền tải trực tiếp trên trình duyệt gửi JSON qua POST tới `/netron/invoke`:

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

Một phản hồi thành công chứa cùng `id`, `success: true`, và `data`.
Một lời gọi thất bại chứa `success: false` và một đối tượng `error` có cấu trúc. Titan cũng
có thể từ chối một yêu cầu trước khi vào bước tiếp nhận RPC bằng một lỗi tầng truyền tải HTTP.
Client phân biệt sự từ chối đó với một RPC envelope thành công. Một ID không khớp,
envelope sai định dạng hoặc lỗi HTTP nhưng lại mang kết quả RPC thành công đều bị từ chối.
Các payload ứng dụng vẫn cần các runtime schema riêng; kiểu trả về trong TypeScript
không thể xác thực các byte nhận được qua mạng.

## WebSocket {#websocket}

Sử dụng URL của một WebSocket listener nhị phân Netron. Hãy `await connect()` trước khi
thực hiện các lời gọi. Hàm này sẽ chờ quá trình bắt tay (handshake) của Netron hoàn tất. Sử dụng client trực tiếp cho
các sự kiện kết nối, khám phá dịch vụ (service discovery) hoặc các handler xử lý tác vụ do server khởi tạo.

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

Quá trình khám phá dịch vụ sẽ phân giải wire definition ID của một dịch vụ trên server
đã kết nối. Tính năng này ở chế độ opt-in. Chỉ bật nó đối với endpoint đáng tin cậy. Ngoài ra,
bạn có thể cung cấp một map `serviceDefinitions` đã biết trước. Đăng ký một tác vụ có tên do server khởi tạo
bằng `socket.onTask(name, handler)` khi hợp đồng dịch vụ yêu cầu.
`discoverServices()` gộp các lượt tra cứu đồng thời với quá trình khám phá tự động của `invoke()`,
trong khi `clearDiscoveredDefinitions()` và các lần kết nối lại sẽ hủy các lượt tra cứu đang chờ
(các phản hồi đến muộn sẽ reject với `ConnectionError`). Nếu một lời gọi gặp phải
lỗi định nghĩa cũ (stale definition error), `WebSocketClient` sẽ xóa `defId` đã lưu trong cache và
tự động khám phá lại + thử lại trong cùng lời gọi đó **chỉ khi `options.idempotent === true`**;
các lời gọi không lũy đẳng (non-idempotent) sẽ vô hiệu hóa định nghĩa đã cache và ném lại lỗi.

`isConnected()` chỉ trở thành `true` và sự kiện `'connect'` chỉ được phát ra sau khi quá trình bắt tay
Netron hoàn tất. Các socket listener được gắn chặt chẽ vào thực thể socket hiện tại
nên các callback hoặc phản hồi tác vụ từ một socket đã hết hạn/đã đóng sẽ bị bỏ qua.

### Hành vi kết nối lại {#reconnect-behaviour}

Tự động kết nối lại được bật theo mặc định. Khoảng thời gian thử lại cơ bản là 1.000 ms
và giới hạn số lần thử mặc định là `Infinity`. Các lần thử lại thông thường sử dụng cơ chế
exponential backoff kèm jitter, giới hạn tối đa ở mức 30 giây với giá trị cơ bản mặc định. Một đợt khởi động lại server
được thông báo qua close code 1012 sẽ nhận độ trễ ban đầu có jitter từ 1–3 giây.
Sự kiện `reconnecting` cung cấp thời gian trễ thực tế. Khi dùng hết một giới hạn hữu hạn,
trạng thái sẽ chuyển sang `failed` và phát ra sự kiện `reconnect-failed`. Gọi `disconnect()` một cách tường minh
sẽ kết thúc vòng lặp kết nối lại.

Một socket đã đóng sẽ reject các lời gọi đang chờ xử lý của nó. Đối với một thao tác ghi bị gián đoạn,
hãy kiểm tra kết quả đã được ghi nhận của nó trước khi gửi lại. Đối với các sự kiện, trình quản lý
đăng ký React sẽ đăng ký lại các tên sự kiện đã theo dõi sau khi kết nối lại. Hãy khôi phục
các sự kiện bị bỏ lỡ trong thời gian gián đoạn bằng cursor của dịch vụ hoặc một snapshot mới.

Các lớp client trực tiếp cũng có thể được import riêng lẻ từ
`@omnitron-dev/netron-browser/client/http` và
`@omnitron-dev/netron-browser/client/websocket`.

### Bầu chọn WebSocket leader đa tab {#multi-tab-leader-election}

Để duy trì một kết nối WebSocket dùng chung cho mỗi hồ sơ trình duyệt trên nhiều tab đang mở, hãy sử dụng
`createLeaderElection` từ `@omnitron-dev/netron-browser` (được hỗ trợ bởi
`createWebLocksAdapter` và `createBroadcastChannelAdapter`, hoặc các adapter
`ILeaderLock` / `ILeaderChannel` có thể inject trong test; ném ra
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
Lock và tự động thăng cấp tab đang chờ tiếp theo lên làm leader.

## Lựa chọn phương thức truyền tải trong React {#react-transport-selection}

Sử dụng `transport: 'http'` cho API chỉ hỗ trợ HTTP, bao gồm cả một ứng dụng React
nằm sau HTTP gateway. Sử dụng `'websocket'` cho một dịch vụ chỉ hỗ trợ WebSocket.

`NetronReactClient` mặc định là `'auto'`. Khi không có `window` của trình duyệt, nó sẽ chọn
HTTP. Trong trình duyệt, nó mở WebSocket trước, chờ quá trình bắt tay hoàn tất, sau đó
khởi tạo HTTP với cùng URL đã cấu hình. Các lời gọi sẽ ưu tiên WebSocket đã kết nối
và có thể sử dụng HTTP client đã khởi tạo khi socket bị ngắt.
Nếu kết nối WebSocket ban đầu thất bại, `connect()` sẽ reject trước khi khởi tạo
HTTP. Đối với chế độ này, hãy cung cấp một base URL HTTP(S) tuyệt đối phục vụ
cả nâng cấp WebSocket lẫn đường dẫn HTTP RPC. Với các endpoint tách biệt,
hãy cấu hình tường minh từng backend.

## Trạng thái kết nối và số liệu {#connection-state-and-metrics}

Các browser client trực tiếp cung cấp `getState()` và `getMetrics()`.
Các trạng thái kết nối gồm `disconnected`, `connecting`, `connected`,
`reconnecting` và `failed`. Một React component bên trong `NetronProvider`
có thể đọc `state`, `error` và `reconnect` từ `useNetronConnection()`.

```typescript
const { transport, state, requestsSent, responsesReceived, errors, avgLatency } =
  client.getMetrics();
```

Các bộ đếm này thuộc về riêng client hiện tại. `avgLatency` là tùy chọn và được đo
bằng mili-giây. Hãy sử dụng query cache hoặc [giao diện HTTP dạng fluent](./browser.md#fluent-http-interface--caching-retry-circuit-breaking)
khi từng thao tác đọc riêng lẻ cần bộ nhớ đệm (caching) hoặc loại bỏ trùng lặp (deduplication).

## Xem thêm {#see-also}

- [Các HTTP và WebSocket client](./browser.md)
- [Xác thực và truyền tải cookie](./auth.md)
- [Đăng ký sự kiện trong React](./react.md)
- [Định tuyến đa backend](./multi-backend.md)
