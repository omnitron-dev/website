---
sidebar_position: 4
id: "vi/frontend/netron/transports"
slug: "/vi/docs/frontend/netron/transports"
title: "Giao thức truyền tải"
description: "Chọn giao thức truyền tải Netron, giới hạn vòng đời của một lời gọi và theo dõi quá trình khôi phục kết nối."
locale: "vi"
canonicalId: "frontend/netron/transports"
canonicalSha256: "04c16a36e3fcd684"
---

# Giao thức truyền tải {#transports}

Hãy chọn giao thức truyền tải mà dịch vụ cung cấp tại URL bạn đang gọi. Một gateway
có thể phục vụ HTTP RPC tại một đường dẫn và nâng cấp WebSocket tại một đường dẫn khác.

| Client | Mục đích sử dụng | Lựa chọn giao thức truyền tải |
| --- | --- | --- |
| `createClient` / `NetronClient` | RPC độc lập với framework tới một backend | Mặc định `http`, hoặc chỉ định rõ `websocket` |
| `HttpClient` | HTTP RPC với xác thực hoặc middleware tùy chỉnh | HTTP |
| `WebSocketClient` | Binary RPC, tác vụ do server khởi tạo và sự kiện kết nối lại | WebSocket |
| `createMultiBackendClient` | Nhiều backend với endpoint và chính sách riêng biệt | Cấu hình `http` hoặc `websocket` cho từng backend |
| `NetronReactClient` | Các query, mutation và đăng ký sự kiện trong React | `http`, `websocket` hoặc `auto` dành riêng cho React |

## HTTP {#http}

Cung cấp một base URL tuyệt đối. Client trên trình duyệt sẽ nối thêm `/netron/invoke` và
gửi một yêu cầu JSON POST. Phương thức `connect()` của HTTP chỉ khởi tạo client cục bộ. Để kiểm tra
xem dịch vụ có thể kết nối được hay không, hãy gọi một thao tác đọc được phép hoặc readiness probe của dịch vụ đó.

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
sẽ reject với `signal.reason`. Thời hạn của lời gọi bắt đầu **trước
middleware `PRE_REQUEST`** (middleware có thể rút ngắn `ctx.request.timeout` nhưng
không thể khởi động lại hay kéo dài đồng hồ đếm) và bao trùm cả `PRE_REQUEST`, quá trình khám phá
WebSocket, các lần thử truyền tải, backoff, giải mã phần thân phản hồi và
middleware `POST_RESPONSE`. Một phản hồi có header đến trước thời hạn
vẫn có thể bị hết giờ trong khi phần thân của nó đang được đọc. Gọi `disconnect()` trên
`HttpClient` hoặc đóng/ngắt kết nối `WebSocketClient` sẽ hủy bỏ tất cả các lời gọi đang hoạt động và
đang xếp hàng để chúng không bao giờ tiếp tục trên một kết nối thay thế.
Việc hủy bỏ và hết thời hạn không kích hoạt thử lại mạng hay làm mới xác thực.
Việc hủy phía client gọi không hoàn tác một thao tác đã được server chấp nhận.

Thử lại mạng yêu cầu **cả** `http.retry: true` ở phía client lẫn
`idempotent: true` ở lời gọi. Tùy chọn thứ hai là khẳng định của bên gọi về thao tác đó,
chứ không phải idempotency key hay cam kết khử trùng lặp từ phía server. Đừng đặt tùy chọn này cho một
thao tác ghi chỉ vì kết nối thất bại không trả về phản hồi. Hãy sử dụng một
ID thao tác miền với ngữ nghĩa phát lại phía server khi một thao tác ghi bắt buộc phải được thử lại.
Client HTTP trực tiếp không tự suy luận thuộc tính này từ tên phương thức.

Đối với một RPC endpoint cố định, hãy dùng `http.redirect` trên `createClient` hoặc truyền
trực tiếp `redirect: 'error'` vào `HttpClient`.
Khi đó Fetch sẽ từ chối chuyển hướng trước khi gửi lại yêu cầu tới một địa chỉ khác.
Điều này giúp bảo vệ phần thân dữ liệu gửi lên và các header thông tin xác thực tùy chỉnh. Với nhiều
backend, hãy thiết lập `http.redirect` trên backend cần chính sách này. Bỏ qua
tùy chọn này sẽ giữ nguyên hành vi chuyển hướng mặc định của Fetch.

Các service query hook sẽ chuyển tiếp tín hiệu hủy query. Việc unmount một component
không tự động hủy một mutation: kết quả phía server của nó có thể đã được ghi nhận.

### Định dạng truyền tải HTTP {#http-wire-format}

Giao thức truyền tải trực tiếp trên trình duyệt gửi JSON bằng phương thức POST tới `/netron/invoke`:

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

Một phản hồi thành công chứa cùng `id`, `success: true` và `data`.
Một lời gọi thất bại chứa `success: false` và một `error` có cấu trúc. Titan
hoặc một upstream gateway cũng có thể từ chối yêu cầu trước khi tiếp nhận RPC bằng một
phản hồi từ chối HTTP `429`/`503` không tương quan (`{ success: false, error: { code, message, details? } }`
không có `id`/`data`/`result`, hoặc dạng phẳng `error: true` của Titan không có
`id`/`success`/`data`/`result`), đồng thời giữ lại `Retry-After` dưới dạng
`HttpRefusalError.retryAfterMs`. Một ID không khớp, envelope bị trộn lẫn/sai định dạng hoặc
một lỗi HTTP nhưng lại mang kết quả RPC thành công sẽ bị reject với `InvalidResponseError`.
Payload của ứng dụng vẫn cần các runtime schema riêng; một kiểu trả về
của TypeScript không thể xác thực các byte nhận được qua mạng.

## WebSocket {#websocket}

Sử dụng URL của một listener WebSocket nhị phân Netron. Hãy await `connect()` trước khi
thực hiện các lời gọi. Phương thức này sẽ đợi quá trình bắt tay Netron hoàn tất. Sử dụng client trực tiếp cho
các sự kiện kết nối, khám phá dịch vụ hoặc các trình xử lý tác vụ do server khởi tạo.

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

Tính năng khám phá dịch vụ phân giải wire definition ID của một dịch vụ trên server
đang kết nối. Tính năng này mang tính tùy chọn. Chỉ bật nó cho một endpoint đáng tin cậy. Ngoài ra, bạn có thể
cung cấp một bản đồ `serviceDefinitions` đã biết sẵn. Hãy đăng ký một tác vụ do server khởi tạo có đặt tên
bằng `socket.onTask(name, handler)` khi hợp đồng dịch vụ yêu cầu.
`discoverServices()` gộp chung các lượt tra cứu đồng thời với quá trình khám phá tự động của
`invoke()`, trong khi `clearDiscoveryCache()` và các lần kết nối lại sẽ hủy bỏ các lượt tra cứu
đang chờ (các phản hồi đến muộn sẽ reject với `ConnectionError`). Nếu một lời gọi gặp
lỗi định nghĩa cũ, `WebSocketClient` sẽ xóa `defId` đã lưu cache và
tự động khám phá lại + thử lại trong cùng lời gọi đó **chỉ khi `options.idempotent === true`**;
các lời gọi không idempotent sẽ vô hiệu hóa định nghĩa đã lưu cache và ném lại lỗi.

`isConnected()` chỉ trở thành `true` và sự kiện `'connect'` chỉ phát ra sau khi quá trình
bắt tay Netron hoàn tất. Các listener của socket được gắn chặt với thực thể socket hiện tại
để các callback hoặc phản hồi tác vụ từ một socket đã ngừng dùng/đã đóng sẽ bị bỏ qua.

Đối với các kết nối WebSocket ngang hàng, `WebSocketPeer.connect()` mặc định bật
`netronHandshake: true` (bao gồm thông điệp chào
`{ type: 'id' }` / `{ type: 'client-id' }` dạng văn bản hoặc nhị phân UTF-8 nhỏ trong khoảng `connectTimeout`;
còn `WebSocketConnection` thô mặc định đặt `netronHandshake` là `false`, đóng mọi socket đang ở trạng thái
`CLOSING` trước khi kết nối lại, và khớp các pong duy trì kết nối chính xác theo
`keepAlivePingId`). `WebSocketPeer` gửi `set`, `get`, `call`,
`query_interface` và `invalidate_cache` theo định dạng truyền tải mảng theo vị trí của Titan,
ủy thác các tác vụ `subscribe`/`unsubscribe`/sự kiện `emit` đến cho
`RemoteSubscriptions` dùng chung, đồng thời xóa cả cache định nghĩa lẫn các mục/bí danh dịch vụ khám phá
khi gọi `invalidateDefinitionCache(pattern)` hoặc khi ngắt kết nối.

### Hành vi kết nối lại {#reconnect-behaviour}

Tự động kết nối lại được bật theo mặc định. Khoảng thời gian thử lại cơ sở là 1.000 ms
và giới hạn số lần thử mặc định là `Infinity`. Các lần thử lại thông thường sử dụng chiến lược lùi
theo cấp số nhân có jitter, giới hạn tối đa ở mức 30 giây với giá trị cơ sở mặc định. Khi server khởi động lại
được thông báo bằng mã đóng 1012, lần thử đầu tiên sẽ có độ trễ có jitter từ 1–3 giây.
Sự kiện `reconnecting` cung cấp độ trễ thực tế. Khi dùng hết giới hạn hữu hạn,
trạng thái sẽ chuyển sang `failed` và phát ra sự kiện `reconnect-failed`. Gọi `disconnect()` một cách tường minh
sẽ kết thúc vòng lặp kết nối lại.

Một socket đã đóng sẽ reject các lời gọi đang chờ xử lý của nó. Đối với một thao tác ghi bị gián đoạn,
hãy kiểm tra kết quả đã được ghi nhận của nó trước khi gửi lại. Đối với các sự kiện, trình quản lý
đăng ký của React sẽ tự động đăng ký lại các tên đã theo dõi sau khi kết nối lại. Hãy khôi phục
các sự kiện bị bỏ lỡ trong thời gian mất kết nối bằng cursor của dịch vụ hoặc một snapshot mới.

Các lớp client trực tiếp cũng có thể được import riêng lẻ từ
`@omnitron-dev/netron-browser/client/http` và
`@omnitron-dev/netron-browser/client/websocket`.

### Bầu chọn leader WebSocket đa tab {#multi-tab-leader-election}

Để duy trì một kết nối WebSocket dùng chung cho mỗi hồ sơ trình duyệt trên nhiều tab đang mở, hãy sử dụng
`createLeaderElection` từ `@omnitron-dev/netron-browser` (được hỗ trợ bởi
`createWebLocksAdapter` và `createBroadcastChannelAdapter`, hoặc các adapter
`ILeaderLock` / `ILeaderChannel` có thể inject trong kiểm thử; ném ra
`LeaderElectionUnavailableError` khi không có cả Web Locks lẫn BroadcastChannel
trừ khi bạn chọn `fallback: 'single-tab'`, chế độ này chạy ở
`mode: 'single-tab'` với cơ chế tự gửi qua microtask cục bộ):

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

Handle cung cấp `mode` (`'coordinated' | 'single-tab'`) và `leaderStatus`
(`LeaderStatus`: `'unknown' | 'alive' | 'stale'`), sử dụng một kênh điều khiển heartbeat riêng biệt
để việc kiểm tra trạng thái sống không bao giờ chiếm đoạt quyền sở hữu Web Lock. Khi xảy ra sự kiện `pagehide` hoặc
`freeze` của tài liệu, một tab sẽ giải phóng Web Lock của nó (hủy bỏ mọi
`ILeaderLock.acquire(..., signal)` đang xếp hàng), tạm dừng `broadcast`/gửi thông điệp khi đang bị ẩn
hoặc đóng băng, và tham gia lại khi có sự kiện `pageshow`/`resume`. Khi tab leader đóng hoặc
gọi `dispose()`, trình duyệt sẽ giải phóng Web Lock và tự động thăng cấp tab
đang chờ tiếp theo.

## Lựa chọn giao thức truyền tải trong React {#react-transport-selection}

Sử dụng `transport: 'http'` cho API chỉ dùng HTTP, bao gồm cả ứng dụng React
đứng sau một HTTP gateway. Sử dụng `'websocket'` cho dịch vụ chỉ dùng WebSocket.

`NetronReactClient` mặc định dùng `'auto'`. Khi không có đối tượng `window` của trình duyệt, nó sẽ chọn
HTTP. Trên trình duyệt, nó mở WebSocket trước, đợi quá trình bắt tay hoàn tất, rồi
khởi tạo HTTP với cùng URL đã cấu hình. Các lời gọi ưu tiên WebSocket đang kết nối
và có thể sử dụng HTTP client đã khởi tạo trong lúc socket bị gián đoạn.
Nếu kết nối WebSocket ban đầu thất bại, `connect()` sẽ reject trước khi khởi tạo
HTTP. Đối với chế độ này, hãy cung cấp một URL cơ sở HTTP(S) tuyệt đối phục vụ
cả việc nâng cấp WebSocket lẫn đường dẫn HTTP RPC. Đối với các endpoint tách biệt,
hãy cấu hình từng backend một cách tường minh.

## Trạng thái kết nối và số liệu đo lường {#connection-state-and-metrics}

Các client trình duyệt trực tiếp cung cấp `getState()` và `getMetrics()`.
Các trạng thái kết nối gồm `disconnected`, `connecting`, `connected`,
`reconnecting` và `failed`. Một React component nằm bên trong `NetronProvider`
có thể đọc `state`, `error` và `reconnect` từ `useNetronConnection()`.

```typescript
const { transport, state, requestsSent, responsesReceived, errors, avgLatency } =
  client.getMetrics();
```

Các bộ đếm này thuộc về chính client này. `avgLatency` là tùy chọn và được đo
bằng mili-giây. Hãy sử dụng query cache hoặc [giao diện HTTP dạng fluent](./browser.md#fluent-http-interface--caching-retry-circuit-breaking)
khi từng thao tác đọc riêng lẻ cần lưu cache hoặc khử trùng lặp.

## Xem thêm {#see-also}

- [Các client HTTP và WebSocket](./browser.md)
- [Xác thực và truyền tải qua cookie](./auth.md)
- [Đăng ký sự kiện trong React](./react.md)
- [Định tuyến đa backend](./multi-backend.md)
