---
sidebar_position: 4
id: "vi/frontend/netron/transports"
slug: "/vi/docs/frontend/netron/transports"
title: "Các phương thức truyền tải"
description: "Chọn phương thức truyền tải Netron, giới hạn vòng đời của một lời gọi và theo dõi quá trình khôi phục kết nối."
locale: "vi"
canonicalId: "frontend/netron/transports"
canonicalSha256: "4ff3413f5424bbb7"
---

# Các phương thức truyền tải {#transports}

Chọn phương thức truyền tải (transport) mà dịch vụ cung cấp tại URL bạn đang gọi. Một gateway có thể phục vụ HTTP RPC tại một đường dẫn và nâng cấp WebSocket tại một đường dẫn khác.

| Client | Sử dụng khi | Lựa chọn transport |
| --- | --- | --- |
| `createClient` / `NetronClient` | RPC độc lập với framework tới một backend | Mặc định là `http`, hoặc chỉ định rõ `websocket` |
| `HttpClient` | HTTP RPC có xác thực hoặc middleware tùy chỉnh | HTTP |
| `WebSocketClient` | RPC nhị phân, tác vụ do server khởi xướng và các sự kiện kết nối lại | WebSocket |
| `createMultiBackendClient` | Nhiều backend với các endpoint và chính sách riêng biệt | Cấu hình `http` hoặc `websocket` cho từng backend |
| `NetronReactClient` | Các truy vấn, mutation và đăng ký sự kiện trong React | `http`, `websocket` hoặc `auto` dành riêng cho React |

## HTTP {#http}

Cung cấp một URL cơ sở tuyệt đối. Browser client sẽ nối thêm `/netron/invoke` và gửi một yêu cầu JSON POST. Gọi `connect()` trên HTTP chỉ khởi tạo client cục bộ. Để kiểm tra xem một dịch vụ có thể truy cập được hay không, hãy gọi một thao tác đọc được phép hoặc probe sẵn sàng (readiness probe) của dịch vụ đó.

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

`signal` là trạng thái điều khiển cục bộ, không bao giờ nằm trong payload trên đường truyền. Việc hủy bỏ sẽ reject với `signal.reason`. Thời hạn của lời gọi bắt đầu **trước middleware `PRE_REQUEST`** (middleware có thể rút ngắn `ctx.request.timeout` nhưng không thể khởi động lại hoặc gia hạn đồng hồ) và bao trùm `PRE_REQUEST`, khám phá WebSocket, các lần thử transport, backoff, giải mã phần thân phản hồi và middleware `POST_RESPONSE`. Một phản hồi có header đến trước thời hạn vẫn có thể bị timeout trong khi đang đọc phần thân. Gọi `disconnect()` trên `HttpClient` hoặc đóng/ngắt kết nối `WebSocketClient` sẽ hủy bỏ toàn bộ các lời gọi đang hoạt động và đang chờ trong hàng đợi để chúng không bao giờ tiếp tục chạy qua một kết nối thay thế. Việc hủy bỏ và hết hạn thời gian không kích hoạt thử lại mạng hay làm mới xác thực. Hủy bỏ ở phía client gọi không hoàn tác một thao tác đã được server tiếp nhận.

Thử lại mạng yêu cầu **cả hai** tùy chọn: `http.retry: true` ở phía client và `idempotent: true` ở phía lời gọi. Tùy chọn thứ hai là khẳng định của bên gọi về thao tác đó, không phải idempotency key hay sự đảm bảo chống trùng lặp từ phía server. Đừng đặt tùy chọn này cho một thao tác ghi chỉ vì kết nối thất bại không trả về câu trả lời. Hãy sử dụng một ID thao tác nghiệp vụ cùng ngữ nghĩa phát lại phía server khi một thao tác ghi bắt buộc phải được thử lại. HTTP client trực tiếp không tự suy luận tính chất này từ tên phương thức.

Đối với một RPC endpoint cố định, hãy dùng `http.redirect` trên `createClient` hoặc truyền trực tiếp `redirect: 'error'` vào `HttpClient`.
Khi đó Fetch sẽ từ chối chuyển hướng trước khi phát lại yêu cầu tới một địa chỉ khác.
Điều này giúp bảo vệ phần thân xuất bản (publication body) và các header chứa thông tin xác thực tùy chỉnh. Với nhiều backend, hãy đặt `http.redirect` trên backend cần chính sách này. Việc bỏ qua tùy chọn này sẽ giữ nguyên hành vi chuyển hướng mặc định của Fetch.

Các hook truy vấn dịch vụ sẽ chuyển tiếp tín hiệu hủy truy vấn. Việc unmount một component không tự động hủy một mutation: kết quả phía server của nó có thể đã được xác nhận.

### Định dạng truyền tải HTTP {#http-wire-format}

Transport trình duyệt trực tiếp gửi JSON qua POST tới `/netron/invoke`:

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

Một phản hồi thành công chứa cùng `id`, `success: true`, và `data`.
Một lời gọi thất bại chứa `success: false` và một đối tượng `error` có cấu trúc. Titan hoặc một gateway thượng nguồn cũng có thể từ chối yêu cầu trước khi tiếp nhận RPC bằng một từ chối HTTP `429`/`503` không tương quan (`{ success: false, error: { code, message, details? } }` không có `id`/`data`/`result`, hoặc dạng phẳng của Titan `error: true` không có `id`/`success`/`data`/`result`), đồng thời giữ lại `Retry-After` dưới dạng `HttpRefusalError.retryAfterMs`. Một ID không khớp, envelope bị trộn lẫn/sai định dạng hoặc một lỗi HTTP nhưng lại mang kết quả RPC thành công sẽ bị reject với `InvalidResponseError`.
Payload ứng dụng vẫn yêu cầu schema kiểm tra lúc chạy (runtime schema) riêng; kiểu trả về của TypeScript không thể xác thực các byte nhận được qua mạng.

## WebSocket {#websocket}

Sử dụng URL của một trình lắng nghe WebSocket Netron nhị phân. Hãy `await connect()` trước khi thực hiện các lời gọi. Hàm này sẽ chờ cho đến khi quá trình bắt tay Netron hoàn tất. Sử dụng client trực tiếp cho các sự kiện kết nối, khám phá dịch vụ hoặc các trình xử lý tác vụ do server khởi xướng.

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

Khám phá dịch vụ phân giải ID định nghĩa truyền tải (wire definition ID) của một dịch vụ trên server đã kết nối. Tính năng này ở trạng thái tùy chọn kích hoạt (opt-in). Chỉ bật tính năng này cho một endpoint đáng tin cậy. Ngoài ra, bạn có thể cung cấp một ánh xạ `serviceDefinitions` đã biết trước. Đăng ký một tác vụ có tên do server khởi xướng bằng `socket.onTask(name, handler)` khi hợp đồng dịch vụ yêu cầu.
`discoverServices()` gộp chung các lượt tra cứu đồng thời với quá trình khám phá tự động của `invoke()`, trong khi `clearDiscoveredDefinitions()` và các lần kết nối lại sẽ hủy bỏ các lượt tra cứu đang chờ (các phản hồi đến muộn sẽ reject với `ConnectionError`). Nếu một lời gọi gặp lỗi định nghĩa cũ, `WebSocketClient` sẽ xóa `defId` đã lưu trong cache và tự động khám phá lại + thử lại trong cùng một lời gọi **chỉ khi `options.idempotent === true`**; các lời gọi không mang tính lũy đẳng (non-idempotent) sẽ vô hiệu hóa định nghĩa trong cache và ném lại lỗi.

`isConnected()` chỉ trở thành `true` và sự kiện `'connect'` chỉ được phát ra sau khi quá trình bắt tay Netron hoàn tất. Các listener của socket được gắn chặt chẽ vào thực thể socket hiện tại để các callback hoặc phản hồi tác vụ từ một socket đã hết hạn/đã đóng bị bỏ qua.

Đối với các kết nối WebSocket ngang hàng (peer-to-peer), `WebSocketPeer.connect()` bật `netronHandshake: true` theo mặc định (bao gồm lời chào dạng văn bản hoặc nhị phân UTF-8 nhỏ `{ type: 'id' }` / `{ type: 'client-id' }` nằm trong khoảng `connectTimeout`; `WebSocketConnection` thuần mặc định đặt `netronHandshake` là `false`, đóng mọi socket đang ở trạng thái `CLOSING` trước khi kết nối lại, và khớp các keep-alive pong một cách chặt chẽ theo `keepAlivePingId`). `WebSocketPeer` gửi `set`, `get`, `call`, `query_interface` và `invalidate_cache` theo định dạng truyền tải mảng theo vị trí của Titan, ủy quyền các tác vụ `subscribe`/`unsubscribe`/`emit` đến cho `RemoteSubscriptions` dùng chung, và loại bỏ cả cache định nghĩa lẫn các mục/bí danh dịch vụ khám phá khi gọi `invalidateDefinitionCache(pattern)` hoặc khi ngắt kết nối.

### Hành vi kết nối lại {#reconnect-behaviour}

Tự động kết nối lại được bật theo mặc định. Khoảng thời gian thử lại cơ sở là 1.000 ms và giới hạn số lần thử mặc định là `Infinity`. Các lần thử lại thông thường sử dụng exponential backoff kèm jitter, giới hạn tối đa 30 giây với mức cơ sở mặc định. Khi server khởi động lại được báo hiệu qua mã đóng kết nối 1012, độ trễ ban đầu có jitter sẽ nằm trong khoảng 1–3 giây.
Sự kiện `reconnecting` cung cấp thời gian trễ thực tế. Khi vượt quá giới hạn hữu hạn số lần thử, trạng thái sẽ chuyển thành `failed` và phát ra sự kiện `reconnect-failed`. Gọi `disconnect()` một cách tường minh sẽ chấm dứt vòng lặp kết nối lại.

Một socket đã đóng sẽ reject các lời gọi đang chờ xử lý của nó. Đối với một thao tác ghi bị gián đoạn, hãy kiểm tra kết quả đã được ghi nhận của nó trước khi gửi lại. Đối với các sự kiện, trình quản lý đăng ký React sẽ đăng ký lại các tên sự kiện đã theo dõi sau khi kết nối lại. Hãy khôi phục các sự kiện bị bỏ lỡ trong thời gian gián đoạn bằng con trỏ (cursor) của dịch vụ hoặc một bản chụp nhanh (snapshot) mới.

Các lớp client trực tiếp cũng có thể được import riêng lẻ từ `@omnitron-dev/netron-browser/client/http` và `@omnitron-dev/netron-browser/client/websocket`.

### Bầu chọn leader WebSocket đa tab {#multi-tab-leader-election}

Để duy trì một WebSocket dùng chung cho mỗi hồ sơ trình duyệt trên nhiều tab đang mở, hãy sử dụng `createLeaderElection` từ `@omnitron-dev/netron-browser` (được hỗ trợ bởi `createWebLocksAdapter` và `createBroadcastChannelAdapter`, hoặc các adapter `ILeaderLock` / `ILeaderChannel` có thể inject trong bài kiểm thử; ném ra `LeaderElectionUnavailableError` khi không có cả Web Locks lẫn BroadcastChannel, trừ khi bạn chọn `fallback: 'single-tab'`, chế độ này chạy ở `mode: 'single-tab'` với cơ chế tự phân phối qua microtask cục bộ):

```typescript
import { createLeaderElection } from '@omnitron-dev/netron-browser';

export function startTabElection(userId: string, onOpen: () => void, onClose: () => void) {
  const election = createLeaderElection({
    lockName: `ws:${userId}`,
    channelName: `ws:${userId}:bus`,
    heartbeatIntervalMs: 5_000, // default 5000 ms; pass `heartbeatChannel` when supplying a custom `channel`
    fallback: 'single-tab',
  });

  election.onRoleChange((role) => {
    if (role === 'leader') onOpen();
    else onClose();
  });

  election.onLeaderStatusChange((status) => {
    console.debug('leader liveness:', status); // 'unknown' | 'alive' | 'stale' (after 3 missed intervals)
  });

  election.onMessage((data) => {
    console.debug('broadcast event', data);
  });

  return election;
}
```

Handle trả về cung cấp `mode` (`'coordinated' | 'single-tab'`) và `leaderStatus` (`LeaderStatus`: `'unknown' | 'alive' | 'stale'`), sử dụng một kênh điều khiển heartbeat riêng biệt để việc kiểm tra trạng thái sống không bao giờ chiếm quyền sở hữu Web Lock. Khi xảy ra sự kiện `pagehide` hoặc `freeze` của document, một tab sẽ giải phóng Web Lock của nó (hủy bỏ mọi `ILeaderLock.acquire(..., signal)` đang xếp hàng), tạm dừng `broadcast`/phân phối trong khi bị ẩn hoặc đóng băng, và tham gia lại khi nhận được `pageshow`/`resume`. Khi tab leader đóng hoặc gọi `dispose()`, trình duyệt sẽ giải phóng Web Lock và tự động thăng cấp tab đang chờ tiếp theo.

## Lựa chọn transport trong React {#react-transport-selection}

Sử dụng `transport: 'http'` cho API chỉ dùng HTTP, bao gồm cả ứng dụng React đứng sau một HTTP gateway. Sử dụng `'websocket'` cho dịch vụ chỉ dùng WebSocket.

`NetronReactClient` mặc định là `'auto'`. Khi không có `window` của trình duyệt, nó sẽ chọn HTTP. Trong trình duyệt, nó mở WebSocket trước, chờ quá trình bắt tay hoàn tất, sau đó khởi tạo HTTP với cùng URL đã cấu hình. Các lời gọi ưu tiên WebSocket đã kết nối và có thể sử dụng HTTP client đã khởi tạo trong thời gian socket bị gián đoạn.
Nếu kết nối WebSocket ban đầu thất bại, `connect()` sẽ reject trước khi khởi tạo HTTP. Đối với chế độ này, hãy cung cấp một URL cơ sở HTTP(S) tuyệt đối phục vụ cả nâng cấp WebSocket và đường dẫn HTTP RPC. Đối với các endpoint tách biệt, hãy cấu hình tường minh từng backend.

## Trạng thái kết nối và chỉ số {#connection-state-and-metrics}

Các browser client trực tiếp cung cấp `getState()` và `getMetrics()`.
Các trạng thái kết nối gồm `disconnected`, `connecting`, `connected`, `reconnecting` và `failed`. Một React component nằm bên trong `NetronProvider` có thể đọc `state`, `error` và `reconnect` từ `useNetronConnection()`.

```typescript
const { transport, state, requestsSent, responsesReceived, errors, avgLatency } =
  client.getMetrics();
```

Các bộ đếm này thuộc về riêng client này. `avgLatency` là tùy chọn và được đo bằng mili-giây. Hãy sử dụng query cache hoặc [giao diện HTTP dạng fluent](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) khi từng thao tác đọc riêng lẻ cần lưu cache hoặc chống trùng lặp.

## Xem thêm {#see-also}

- [HTTP và WebSocket client](./browser.md)
- [Xác thực và truyền tải cookie](./auth.md)
- [Đăng ký sự kiện trong React](./react.md)
- [Định tuyến đa backend](./multi-backend.md)
