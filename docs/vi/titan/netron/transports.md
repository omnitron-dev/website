---
sidebar_position: 2
id: "vi/titan/netron/transports"
slug: "/vi/docs/titan/netron/transports"
title: "Giao thức truyền tải"
description: "HTTP, WebSocket, TCP, Unix — cách lựa chọn và cấu hình."
locale: "vi"
canonicalId: "titan/netron/transports"
canonicalSha256: "3bfd744d8d648b5a"
---

# Giao thức truyền tải {#transports}

Transport là giao thức truyền tải (wire protocol) mà Netron sử dụng. Có bốn loại được tích hợp sẵn;
mỗi loại đều phải bật thủ công (opt-in). Cùng một lớp `@Service` có thể được truy cập qua bất kỳ
transport nào bạn gắn (bind), với cùng quy ước gọi và cùng
ngăn xếp middleware.

## Bốn loại transport {#the-four-transports}

| Transport  | Phù hợp nhất cho                                    | Độ trễ  | Thông lượng | Streaming |
| ---------- | --------------------------------------------------- | ------- | ----------- | --------- |
| HTTP       | Trình duyệt, tích hợp REST, môi trường reverse-proxy | Trung bình | Thấp–trung bình | Không     |
| WebSocket  | Subscription trên trình duyệt, phiên client duy trì kết nối | Thấp    | Cao         | Có        |
| TCP        | Giao tiếp giữa các service trong một cluster        | Thấp nhất | Cao nhất  | Có        |
| Unix       | Sidecar, CLI ↔ daemon, IPC cục bộ ít chi phí phụ trội | Thấp nhất | Cao nhất  | Có        |

## Cấu hình các transport {#configuring-transports}

Đăng ký các transport trên instance `Netron` của ứng dụng **trước khi
khởi động**. `registerTransportServer` lưu trữ cấu hình server;
`app.start()` khởi chạy các listener đã đăng ký:

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
// WebSocket / TCP / Unix transports auto-register in Node (and are also
// directly importable from `@omnitron-dev/titan/netron/transport/websocket`,
// `/transport/tcp`, and `/transport/unix`). HTTP must be registered explicitly.

const app = await Application.create(AppModule);
const netron = app.netron!;

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http',      { name: 'api',  options: { port: 3000 } });
netron.registerTransportServer('websocket', { name: 'ws',   options: { port: 3001 } });
netron.registerTransportServer('tcp',       { name: 'tcp',  options: { port: 4001 } });
netron.registerTransportServer('unix',      { name: 'sock', options: { path: '/tmp/myapp.sock' } });
await app.start();
```

`registerTransportServer(name, { name, options })` nhận vào một khóa
transport, một nhãn server và một đối tượng `options` (`{ host?, port?, path?, … }`).
Chỉ những transport bạn khởi chạy mới được bind. Một service đã công bố không bị giới hạn
có thể được truy cập qua từng transport đã bind. Để giới hạn bề mặt gọi từ xa (remote surface), hãy khai báo tại
service hoặc member:

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

Bề mặt hiệu lực là phần giao giữa các giới hạn ở cấp service và cấp member.
Việc bỏ qua `transports` không thêm giới hạn nào; `[]` từ chối mọi transport từ xa.
`ws` được chuẩn hóa thành `websocket`. Các transport tùy chỉnh sử dụng `name` của phần
cài đặt, chứ không phải nhãn listener. Các khai báo không hợp lệ sẽ báo lỗi trong quá trình công bố.
Các giới hạn này không khởi chạy listener và không thay thế cho xác thực hay phân quyền.

Server là bên xác định transport đầu vào (ingress transport). Header của request hay tham số RPC
không thể chọn một danh tính transport khác. Các lệnh gọi và batch qua HTTP, các lệnh gọi
phương thức trên kết nối liên tục và thao tác thuộc tính đều thực thi cùng một ranh giới này.
Discovery, OpenAPI và các interface service lồng nhau được trả về sẽ hiển thị bề mặt tương ứng;
việc gọi một tên service hoặc definition ID đã biết cũng không thể vượt qua giới hạn đó. Các lệnh gọi
tin cậy nội bộ trong cùng tiến trình (in-process) vẫn là thao tác cục bộ.

Nếu việc khám phá interface bị từ chối do giới hạn transport, client sẽ nhận được
phản hồi không tìm thấy service giống như đối với một service không tồn tại. Server ghi lại
một cảnh báo kèm tên service được yêu cầu, peer ID và transport đầu vào thực tế, giúp
người vận hành phân biệt được route bị từ chối với service chưa được công bố mà không
làm lộ service riêng tư cho bên gọi.

Các definition được chuyển tiếp (forwarded) có thể mang theo giới hạn transport tùy chọn. Gateway không thể
nới rộng các giới hạn này; các definition từ các publisher cũ hơn không có các trường này vẫn
không bị giới hạn theo transport. Việc chuyển tiếp từ xa cũng yêu cầu một
[ACL của gateway](./authentication.md#forwarding-through-a-gateway) tường minh.

## Khi nào nên chọn loại nào {#when-to-choose-what}

### HTTP {#http}

Chọn HTTP khi:

- Trình duyệt gọi trực tiếp tới service của bạn. (Chỉ dùng WebSocket nếu bạn
  cần streaming hoặc các phiên kết nối dài hạn.)
- Có reverse proxy nằm giữa client và server (NGINX, Cloud Load
  Balancer, K8s Ingress). HTTP/1.1 đi qua các thành phần này mà không cần
  cấu hình đặc biệt.
- Bạn muốn các endpoint có thể debug dễ dàng bằng curl.

Chi phí: chi phí phụ trội đóng gói HTTP trên mỗi lần gọi (~50–200 µs). Không đáng kể đối với
lưu lượng do người dùng thao tác; nhưng đáng kể đối với các đường dẫn nóng giữa các service với nhau. Trên Node.js,
`HttpNativeServer` ghi các phản hồi HTTP `200` `application/json` `/netron/invoke` kích thước nhỏ
(`<= 4096` ký tự, không có `content-encoding`) trực tiếp vào
`ServerResponse` kèm xử lý xả backpressure thay vì bọc chúng trong một Web
`ReadableStream`.

### WebSocket {#websocket}

Chọn WebSocket khi:

- Bạn cần server-push (subscription, sự kiện dài hạn).
- Bạn cần phiên kết nối liên tục (thiết lập xác thực một lần trên mỗi kết nối,
  tái sử dụng qua nhiều lần gọi).
- Bạn muốn giảm chi phí phụ trội trên mỗi lần gọi từ trình duyệt.

Chi phí: phải duy trì trạng thái kết nối trên server. WebSocket là giao thức có trạng thái (stateful);
sẽ áp dụng giới hạn số kết nối trên mỗi pod.

### TCP {#tcp}

Chọn TCP khi:

- Giao tiếp server-to-server bên trong một cluster, phía sau mạng riêng.
- Bạn cần độ trễ thấp nhất có thể.
- Bạn không cần reverse proxy (TCP không đi qua hầu hết các proxy chỉ hỗ trợ HTTP).

Chi phí: một kết nối TCP liên tục cho mỗi cặp peer. Các lệnh gọi RPC được ghép kênh (multiplexed) trên
kết nối đó; không cần thêm connection pool.

### Unix socket {#unix-sockets}

Chọn Unix khi:

- Hai tiến trình trên cùng một host cần giao tiếp với nhau (mô hình sidecar,
  CLI ↔ daemon).
- Bạn muốn kiểm soát truy cập ở cấp hệ điều hành thông qua quyền trên hệ thống tập tin.
- Bạn muốn không có chi phí phụ trội của TCP/TLS.

Hạn chế: chỉ hoạt động trên cùng một host. Omnitron CLI sử dụng Unix socket để
giao tiếp với các supervisor cục bộ.

## Tùy chọn transport — các trường dùng chung {#transport-options--common}

Tất cả các transport đều kế thừa từ lớp cơ sở dùng chung `TransportOptions`
(`netron/transport/types.ts`). Các trường thường dùng nhất:

| Tùy chọn            | Mặc định               | Tác dụng                                        |
| ------------------- | ---------------------- | ----------------------------------------------- |
| `port` / `path`     | —                      | Địa chỉ lắng nghe (cấu hình qua `options` của server) |
| `host`              | `'0.0.0.0'` (TCP/WS), `'localhost'` (HTTP) | Giao diện mạng để bind        |
| `maxPacketSize`     | `16 * 1024 * 1024` (16 MiB) | Giới hạn cứng đối với gói tin đến, được kiểm tra trước khi giải mã |
| `connectTimeout`    | `10_000`               | Thời hạn thiết lập transport và chào hỏi giữa các peer, ở cả client và server |
| `requestTimeout`    | `5_000`                | Thời gian chờ cho mỗi request                   |
| `streamTimeout`     | `30_000`               | Thời gian chờ cho stream nhàn rỗi               |
| `keepAlive`         | `{ enabled?, interval?, timeout? }` | Đối tượng cấu hình keepalive       |
| `compression`       | `false`                | Bật nén thông điệp                              |

Các tùy chọn riêng của từng transport được bổ sung lên trên:

- **WebSocket** — `maxPayload`, `perMessageDeflate`, `handshakeTimeout`,
  `protocols`, `pathPrefix`.
- **TCP** — `noDelay` (tắt thuật toán Nagle), `keepAliveDelay`, `allowHalfOpen`.
- **HTTP** — `cors`, `maxRequestSize` (ví dụ `'10mb'`),
  `keepAliveTimeout`, `customRoutes`, `maxAsyncGeneratorItems`,
  `pathPrefix`.

**Không** có tùy chọn hợp nhất nào tên là `maxPayloadBytes` / `keepAliveMs` /
`connectionTimeoutMs` — những tên đó không tồn tại; hãy sử dụng đúng các tên
thật ở trên.

## Dùng chung ngân sách request giữa HTTP và WebSocket {#share-a-request-budget-across-http-and-websocket}

Tạo một bộ giới hạn (limiter) cho mỗi tiến trình và truyền cùng đối tượng đó cho các listener phục vụ cùng một tập client. Một khóa client có một cửa sổ cố định dùng chung trên cả hai transport. Bộ giới hạn cũng có một cửa sổ cố định cho toàn bộ client. Mỗi cửa sổ bắt đầu từ request được chấp nhận đầu tiên và đặt lại sau khoảng thời gian `windowMs`.

```typescript
import { TransportRequestLimiter } from '@omnitron-dev/titan/netron';

const requestLimiter = new TransportRequestLimiter({
  enabled: true, windowMs: 60_000, maxRequests: 300, globalMaxRequests: 2_000,
});
netron.registerTransportServer('http', {
  name: 'api', options: { host: '127.0.0.1', port: 8010, requestLimiter },
});
netron.registerTransportServer('websocket', {
  name: 'events', options: { host: '127.0.0.1', port: 8011, requestLimiter },
});
```

HTTP đặt trước một đơn vị trước khi đọc body. Một batch gồm N lệnh gọi cần thêm N−1 đơn vị nữa trước khi handler đầu tiên chạy. Nếu batch vượt quá hạn mức còn lại, request đầu vào vẫn bị tính vào hạn mức và không có handler nào chạy. Việc mở một WebSocket và khởi tạo một lệnh gọi hoặc tác vụ đều tiêu tốn một đơn vị. Phản hồi cho các request đang xử lý dở vẫn có thể hoàn tất khi cửa sổ đã đầy.

Khóa mặc định là địa chỉ socket từ xa. Chỉ bật `trustProxy` trên listener chỉ có thể truy cập thông qua một proxy đáng tin cậy — nơi ghi đè các header chuyển tiếp trên cả các request thông thường lẫn upgrade. Một HTTP request hoặc upgrade khi cạn hạn mức sẽ nhận mã `429` và header `Retry-After` tính bằng giây (được `HttpClient` phân tích thành `retryAfterMs` mà không gửi đi lần thứ hai; chính sách mặc định của `RetryManager` dùng chung yêu cầu `idempotent: true` trước khi tự động thử lại HTTP `429`, vì một handler có thể trả về `429` sau khi đã ghi dữ liệu). Khi cả cửa sổ theo từng client lẫn cửa sổ toàn cục đều cạn cùng lúc, bộ giới hạn chỉ đếm lượt từ chối một lần vào `clientRefusals` mà không trừ vào ngân sách nào, báo cáo `limit: maxRequests` và tính `resetAt = Math.max(client.resetAt, global.resetAt)` để `retryAfter` bao phủ cả hai cửa sổ.

Gọi `requestLimiter.getStats()` để kiểm tra tổng số liệu tiếp nhận trực tiếp dưới trường `totals`: `{ admitted, refunded, clientRefusals, globalRefusals }` (đếm số đơn vị chi phí đã tiếp nhận/hoàn lại và số lượt từ chối kể từ khi tạo hoặc lần gọi `destroy()` gần nhất, thao tác này đặt lại cả bốn bộ đếm về `0`). Trên một kết nối WebSocket đã thiết lập, bên gọi sẽ nhận được lỗi giới hạn tốc độ (rate-limit) của Netron. Một stream không thể gửi frame tiếp theo, hoặc một peer tiếp tục gửi trong khi lời từ chối vẫn đang chờ xử lý, sẽ đóng với mã WebSocket 1013. Hãy xử lý sự kiện đóng đó bằng cơ chế chờ giãn cách kết nối lại có giới hạn (bounded reconnect backoff). Một khóa nằm trong `whitelist` tùy chọn sẽ bỏ qua cả hai ngưỡng giới hạn. Các tiến trình daemon tách biệt duy trì các cửa sổ độc lập nhau. Việc phân quyền phương thức vẫn được áp dụng sau bước tiếp nhận ở tầng transport.

## Giới hạn kết nối và vòng đời {#connection-limits-and-lifecycle}

`Netron` thực thi `maxTotalConnections` (mặc định **100**) và
`maxConnectionsPerPeer` (mặc định **10**) thông qua một trình quản lý kết nối duy nhất. Các lời chào
đến đang chờ xử lý cũng chiếm dung lượng. Các handle peer HTTP chiều đi cũng được tính;
các HTTP request chiều đến sử dụng giới hạn middleware của transport tương ứng. Hãy cấu hình các giới hạn
dựa trên mức đồng thời cao điểm đo được trước khi nâng cấp từ bản dựng cũ vốn chỉ phát ra cảnh báo đối với các thiết lập này.

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` báo cáo số kết nối thực tế, số lượng theo từng peer
và tổng số byte của transport. Các slot được giải phóng khi ngắt kết nối, khi bắt tay bị từ chối
và khi tắt, bao gồm cả các client không bao giờ khởi chạy server lắng nghe.

Peer ID là một danh tính định tuyến, **không phải xác thực**. Các lời chào đến không thể
thay thế một danh tính đang kết nối. Hãy dùng một instance `Netron` riêng cho mỗi
principal được xác thực đồng thời; ngắt kết nối cũ trước khi tái sử dụng
danh tính của nó trên cùng một server. ID được giới hạn tối đa 256 ký tự và không chứa
khoảng trắng hay ký tự điều khiển. Một lời chào phải nằm gọn trong 4096 byte và hoàn tất trong thời hạn
`connectTimeout`.

Netron quản lý việc kết nối lại cùng với quá trình bắt tay giữa các peer. Cơ chế kết nối lại ở tầng transport thô
bị tắt đối với các socket do nó sở hữu, giúp ngăn các vòng lặp khôi phục xung đột lẫn nhau. Việc dừng
Netron sẽ hủy các quá trình bắt tay và kết nối lại đang chờ; các kết quả đến muộn sẽ bị đóng.

Quá trình khởi động chỉ thành công khi mọi server transport đã cấu hình đều khả dụng và đã
khởi chạy. Nếu bất kỳ listener nào thất bại, Netron sẽ đợi các factory khác hoàn tất ổn định,
sau đó đóng toàn bộ listener và kết nối đã tạo thông qua cùng đường dẫn dọn dẹp
như `stop()`. Một factory hoàn tất muộn không thể để sót socket sau một lần khởi động thất bại.
Trạng thái sẵn sàng của WebSocket chờ listener gốc, bao gồm cả phân giải host và
một HTTP server bên ngoài. Lỗi bind sẽ từ chối quá trình khởi động thay vì trả về một
adapter ở trạng thái sẵn sàng. Cổng `0`, trong options hoặc trong địa chỉ `ws://host:0`, yêu cầu hệ điều hành cấp một cổng
trống; nó không bao giờ chọn cổng mặc định của giao thức.
Lệnh `stop()` đồng thời sẽ tham gia vào vòng đời đó; một lệnh `start()` hoặc `connect()` mới sẽ bị từ chối
trong khi quá trình dọn dẹp đang chạy. Cấu hình vẫn được giữ lại để thử lại.

Lỗi khi đóng sẽ được báo cáo thay vì coi như một lần dừng sạch. Các tài nguyên khác
vẫn được giải phóng; các listener bị lỗi vẫn giữ nguyên trạng thái đã đăng ký để `stop()` có thể thử lại.
`start()` không thể báo trạng thái sẵn sàng trên một listener bị sót lại do dọn dẹp chưa hoàn tất.
Hãy kiểm tra lỗi khởi động ban đầu và mọi lỗi dọn dẹp trước khi thử lại.

Các kết nối RPC liên tục được giữ cấp phát (leased) cho đến khi ngắt kết nối. Các tùy chọn kích thước pool, dọn dẹp nhàn rỗi
và heartbeat của pool áp dụng cho các kết nối dự phòng chưa được cấp phát được quản lý trực tiếp
thông qua `connectionManager`; chúng không tạo thêm socket RPC nào và cũng không loại bỏ
một peer liên tục đang nhàn rỗi. Cơ chế keepalive của transport chịu trách nhiệm duy trì trạng thái sống của kết nối đó.

## TLS {#tls}

Các transport của Netron hiện chưa cung cấp tùy chọn TLS/`tls`
tích hợp sẵn. Hãy kết thúc TLS tại load balancer, ingress hoặc reverse proxy
đặt phía trước tiến trình — HTTP và WebSocket đi qua các thành phần này một cách suôn sẻ.
Đối với TCP giữa các host, hãy chạy qua mạng riêng hoặc đường hầm (tunnel).

Unix socket không cần mã hóa ở tầng truyền tải; việc kiểm soát truy cập được thực hiện bằng
quyền trên hệ thống tập tin.

## Cùng một service, nhiều transport — điều gì thay đổi? {#same-service-multiple-transports--what-changes}

Không có gì thay đổi trong mã nguồn của service. Cùng logic điều phối (dispatch), cùng stack middleware, cùng cơ chế ánh xạ lỗi. Transport hoàn toàn ẩn đối với phần thân của phương thức.

Một vài khác biệt ở phía client:

- **Trình duyệt** chỉ có thể sử dụng HTTP và WebSocket.
- **Các phương thức streaming** (trả về `AsyncIterable<T>`) yêu cầu WS, TCP hoặc Unix — HTTP không thể stream.
- **Trạng thái kết nối WS** được duy trì xuyên suốt các lần gọi. Thông tin xác thực ban đầu được kiểm tra lại trước mỗi lần gọi; việc thu hồi quyền và thay đổi vai trò không bị đóng băng tại thời điểm thiết lập kết nối. HTTP xác thực theo từng request.

## Bộ đăng ký transport {#the-transport-registry}

Các transport có thể cắm ghép linh hoạt. **Mỗi thực thể `Netron` sở hữu registry riêng của nó** (`new TransportRegistry()` trong hàm khởi tạo), tự động đăng ký `tcp`, `ws`/`websocket` và `unix`. Bạn có thể tự thêm transport bằng cách triển khai giao diện transport và đăng ký nó **trên thực thể đó**:

```typescript
import { Netron } from '@omnitron-dev/titan/netron';
// ITransport ships from the http entry point — that is currently its only
// public path, though the interface itself is transport-agnostic.
import type {
  ITransport, ITransportConnection, ITransportServer,
  TransportOptions, TransportAddress,
} from '@omnitron-dev/titan/netron/transport/http';

class QuicTransport implements ITransport {
  readonly name = 'quic';
  readonly capabilities = {
    streaming: true, bidirectional: true, binary: true,
    reconnection: true, multiplexing: true, server: true,
  };

  async connect(address: string, options?: TransportOptions): Promise<ITransportConnection> {
    throw new Error('not implemented');
  }
  async createServer(options?: TransportOptions): Promise<ITransportServer> {
    throw new Error('not implemented');
  }
  isValidAddress(address: string) { return address.startsWith('quic://'); }
  parseAddress(address: string): TransportAddress {
    return { protocol: 'quic', host: 'localhost', port: 4433 };
  }
}

// registerTransport takes a *factory*, not the class itself.
netron.registerTransport('quic', () => new QuicTransport());
netron.registerTransportServer('quic', { name: 'quic', options: { port: 4433 } });
```

`registerTransportServer` sẽ ném lỗi `NotFound` trừ khi tên tương ứng đã được đăng ký trước đó, vì vậy hai lời gọi này phải tuân theo thứ tự.

Hãy đăng ký các transport tùy chỉnh trên từng thực thể Netron phục vụ chúng. Chính thực thể đó sở hữu transport registry của mình.

## Mức độ hỗ trợ transport trên các runtime {#cross-runtime-transport-availability}

| Runtime     | HTTP | WebSocket | TCP | Unix |
| ----------- | ---- | --------- | --- | ---- |
| Node        | ✓    | ✓         | ✓   | ✓    |
| Bun         | ✓    | ✓         | ✓   | ✓    |
| Deno        | ✓    | ✓         | ✓   | ✓    |
| Trình duyệt | ✓    | ✓         | —   | —    |

Một thực thể `Netron` mới khởi tạo đã có sẵn `tcp`, `ws`/`websocket` và `unix`.
**HTTP không bao giờ được tự động đăng ký** — hãy đăng ký nó trên thực thể trước khi khởi động HTTP server:

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

Đối với trình duyệt, hãy sử dụng [client trình duyệt Netron](../../frontend/netron/browser.md).

## Lỗi HTTP và deadline {#http-failures-and-deadlines}

Titan và client trình duyệt giải mã các lỗi HTTP thông qua cùng một giao ước `netron-protocol`. Các mã số, chuỗi thập phân và mã ký hiệu dùng chung vẫn giữ nguyên danh mục (category) của chúng trên các đường dẫn peer, kết nối trực tiếp và gợi ý theo từng request. Các ký hiệu ứng dụng không xác định được giữ lại trong `details.errorCode`, với trạng thái lỗi HTTP đóng vai trò là danh mục. Các header của request, correlation và trace vẫn được bảo toàn sau khi giải mã. Lỗi từ chối 401/403 tuyệt đối không được biến thành lỗi nội bộ hoặc sự cố có thể thử lại.

Deadline của một request bao trùm cả việc nhận response header lẫn tiêu thụ body. Mỗi request đồng thời có bộ điều khiển hủy (cancellation controller) riêng; việc đóng kết nối sẽ hủy mọi request đang chờ xử lý. Một request hợp lệ được gửi qua `connection.send()` sẽ lan truyền lỗi transport và các từ chối từ phía remote về cho bên gọi. Timeout có nghĩa là xác nhận chưa được nhận về, chứ không có nghĩa là một thay đổi (mutation) ở phía remote đã được hoàn tác.

## Các anti-pattern {#anti-patterns}

- **Mặc định bind cả bốn transport.** Mỗi transport đang mở là một cổng và một bề mặt tấn công. Chỉ bind những gì thực sự cần thiết.
- **Dùng HTTP cho các luồng nóng (hot path) giữa service với service.** Chi phí đóng gói khung dữ liệu (framing) cho từng lần gọi sẽ chiếm ưu thế. Hãy dùng TCP hoặc WS bên trong cluster.
- **Dùng WebSocket cho các client ngắn hạn.** Một client ngắn hạn kết nối, thực hiện một lời gọi rồi ngắt kết nối sẽ phải trả chi phí thiết lập kết nối lặp đi lặp lại. HTTP đơn giản hơn nhiều.
- **Để nguyên ngưỡng kích thước gói tin mặc định 16 MiB.** Hãy giảm `maxPacketSize` (và `maxRequestSize` của HTTP) xuống đúng mức mà giao ước (contract) của bạn thực sự cần — điều này giúp phòng ngừa rủi ro khuếch đại bộ nhớ ngoài ý muốn trên các transport có peer không đáng tin cậy.
