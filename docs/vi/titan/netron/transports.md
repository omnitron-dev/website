---
sidebar_position: 2
id: "vi/titan/netron/transports"
slug: "/vi/docs/titan/netron/transports"
title: "Giao thức truyền tải"
description: "HTTP, WebSocket, TCP, Unix — cách lựa chọn và cấu hình."
locale: "vi"
canonicalId: "titan/netron/transports"
canonicalSha256: "7517a70b16ea8eb6"
---

# Giao thức truyền tải {#transports}

Transport là giao thức truyền dẫn (wire protocol) mà Netron sử dụng để giao tiếp. Có bốn loại được tích hợp sẵn; mỗi loại đều theo cơ chế opt-in (chủ động bật khi cần). Cùng một lớp `@Service` có thể được truy cập qua bất kỳ transport nào bạn đã gắn kết (bind), với cùng quy ước gọi hàm và cùng ngăn xếp middleware.

## Bốn loại transport {#the-four-transports}

| Transport | Phù hợp nhất cho | Độ trễ | Thông lượng | Streaming |
| --------- | ---------------- | ------ | ----------- | --------- |
| HTTP | Trình duyệt, tích hợp REST, môi trường reverse-proxy | Trung bình | Thấp–trung bình | Không |
| WebSocket | Subscription trên trình duyệt, phiên client duy trì kết nối | Thấp | Cao | Có |
| TCP | Giao tiếp giữa các service trong một cluster | Thấp nhất | Cao nhất | Có |
| Unix | Sidecar, CLI ↔ daemon, IPC cục bộ chi phí thấp | Thấp nhất | Cao nhất | Có |

## Cấu hình transport {#configuring-transports}

Đăng ký các transport trên thực thể `Netron` của ứng dụng **trước khi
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
Chỉ những transport bạn khởi chạy mới được gắn kết (bind). Một service được công bố
không giới hạn có thể truy cập được qua mọi transport đã gắn kết. Hãy giới hạn bề mặt
truy cập từ xa của nó ngay tại phần khai báo service hoặc thành viên:

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

Bề mặt hiệu lực là phần giao giữa các giới hạn ở cấp service và cấp thành viên.
Bỏ qua `transports` sẽ không thêm giới hạn nào; `[]` từ chối mọi transport từ xa.
`ws` được chuẩn hóa thành `websocket`. Các transport tùy chỉnh sử dụng `name` của
phần triển khai, không dùng nhãn listener. Các khai báo không hợp lệ sẽ báo lỗi trong
quá trình công bố. Các giới hạn này không tự khởi chạy listener hay thay thế cho việc
xác thực và phân quyền.

Server tự xác định transport đầu vào (ingress transport). Header của yêu cầu hay
tham số RPC không thể chọn danh tính transport khác. Các lời gọi và batch HTTP,
lời gọi phương thức trên kết nối duy trì và thao tác thuộc tính đều thực thi cùng
ranh giới này. Cơ chế discovery, OpenAPI và các interface service lồng nhau trả về
đều hiển thị bề mặt tương ứng; việc gọi theo tên service đã biết hoặc definition ID
cũng không thể vượt qua ranh giới đó. Các lời gọi nội tiến trình đáng tin cậy vẫn
là thao tác cục bộ.

Nếu quá trình khám phá interface bị từ chối do giới hạn transport, client sẽ nhận
được phản hồi không tìm thấy service giống hệt như đối với một service không tồn tại.
Server sẽ ghi nhật ký cảnh báo kèm tên service được yêu cầu, peer ID và transport
đầu vào thực tế, giúp người vận hành phân biệt được tuyến bị từ chối với trường hợp
thiếu công bố mà không làm lộ service riêng tư cho bên gọi.

Các definition được chuyển tiếp có mang theo các giới hạn transport tùy chọn.
Gateway không thể nới rộng chúng; các definition từ những publisher cũ hơn không
có các trường này vẫn không bị giới hạn theo transport. Việc chuyển tiếp từ xa cũng
yêu cầu có [ACL của gateway](./authentication.md#forwarding-through-a-gateway) tường minh.

## Khi nào nên chọn loại nào {#when-to-choose-what}

### HTTP {#http}

Chọn HTTP khi:

- Trình duyệt gọi trực tiếp đến service của bạn. (Chỉ dùng WebSocket nếu
  bạn cần streaming hoặc các phiên kết nối dài hạn.)
- Có reverse proxy nằm giữa client và server (NGINX, Cloud Load
  Balancer, K8s Ingress). HTTP/1.1 đi qua các lớp này mà không cần
  cấu hình đặc biệt.
- Bạn muốn các endpoint dễ gỡ lỗi bằng curl.

Chi phí: chi phí đóng khung (framing overhead) HTTP cho mỗi lời gọi (~50–200 µs).
Không đáng kể đối với lưu lượng do người dùng thao tác; nhưng đáng kể đối với
các đường dẫn nóng (hot path) giao tiếp giữa các service.

### WebSocket {#websocket}

Chọn WebSocket khi:

- Bạn cần server đẩy dữ liệu xuống (subscription, các sự kiện kéo dài).
- Bạn cần phiên kết nối duy trì (thiết lập xác thực một lần cho mỗi kết nối,
  tái sử dụng qua nhiều lời gọi).
- Bạn muốn giảm thiểu chi phí trên mỗi lời gọi từ trình duyệt.

Chi phí: trạng thái kết nối trên server. WebSocket có trạng thái (stateful);
áp dụng giới hạn số kết nối trên mỗi pod.

### TCP {#tcp}

Chọn TCP khi:

- Giao tiếp server-tới-server bên trong một cluster, phía sau mạng riêng.
- Bạn cần độ trễ thấp nhất có thể.
- Bạn không cần reverse proxy (TCP không đi qua được hầu hết các proxy chỉ hỗ trợ HTTP).

Chi phí: một kết nối TCP duy trì cho mỗi cặp peer. Các lời gọi RPC được ghép kênh
(multiplex) trên kết nối đó; không cần thêm connection pool.

### Unix socket {#unix-sockets}

Chọn Unix khi:

- Hai tiến trình trên cùng một host cần giao tiếp với nhau (mô hình sidecar,
  CLI ↔ daemon).
- Bạn muốn kiểm soát truy cập ở cấp hệ điều hành thông qua quyền trên hệ thống tệp.
- Bạn muốn triệt tiêu hoàn toàn chi phí TCP/TLS.

Hạn chế: chỉ hoạt động trên cùng một host. CLI của Omnitron sử dụng Unix socket
để giao tiếp với các supervisor cục bộ.

## Tùy chọn transport — phổ biến {#transport-options--common}

Tất cả các transport đều kế thừa từ lớp cơ sở chung `TransportOptions`
(`netron/transport/types.ts`). Các trường được dùng nhiều nhất:

| Tùy chọn | Mặc định | Tác dụng |
| -------- | -------- | -------- |
| `port` / `path` | — | Địa chỉ lắng nghe (thiết lập qua `options` của server) |
| `host` | `'0.0.0.0'` (TCP/WS), `'localhost'` (HTTP) | Interface để gắn kết (bind) |
| `maxPacketSize` | `16 * 1024 * 1024` (16 MiB) | Giới hạn trần cứng cho mỗi gói tin đến, được kiểm tra trước khi giải mã |
| `connectTimeout` | `10_000` | Thời hạn thiết lập transport và chào hỏi peer (greeting), trên cả client và server |
| `requestTimeout` | `5_000` | Thời gian chờ tối đa cho mỗi yêu cầu |
| `streamTimeout` | `30_000` | Thời gian chờ tối đa cho stream ở trạng thái nhàn rỗi |
| `keepAlive` | `{ enabled?, interval?, timeout? }` | Đối tượng cấu hình keepalive |
| `compression` | `false` | Bật nén thông điệp |

Các tùy chọn riêng của từng transport được xếp chồng lên trên:

- **WebSocket** — `maxPayload`, `perMessageDeflate`, `handshakeTimeout`,
  `protocols`, `pathPrefix`.
- **TCP** — `noDelay` (tắt thuật toán Nagle), `keepAliveDelay`, `allowHalfOpen`.
- **HTTP** — `cors`, `maxRequestSize` (ví dụ: `'10mb'`),
  `keepAliveTimeout`, `customRoutes`, `maxAsyncGeneratorItems`,
  `pathPrefix`.

**Không có** tùy chọn thống nhất nào tên là `maxPayloadBytes` / `keepAliveMs` /
`connectionTimeoutMs` — những tên đó không tồn tại; hãy sử dụng đúng các tên
thực tế ở trên.

## Chia sẻ hạn mức yêu cầu giữa HTTP và WebSocket {#share-a-request-budget-across-http-and-websocket}

Tạo một bộ giới hạn (limiter) cho mỗi tiến trình và truyền cùng đối tượng đó cho các listener phục vụ cùng nhóm client. Một khóa client có một cửa sổ cố định chung trên cả hai transport. Bộ giới hạn cũng có một cửa sổ cố định cho toàn bộ client. Mỗi cửa sổ bắt đầu từ yêu cầu được chấp nhận đầu tiên và đặt lại sau `windowMs`.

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

HTTP giữ trước một đơn vị trước khi đọc phần thân (body). Một batch gồm N lời gọi yêu cầu thêm N−1 đơn vị nữa trước khi handler đầu tiên chạy. Nếu batch vượt quá hạn mức còn lại, yêu cầu đầu vào vẫn bị tính lượt và không có handler nào được thực thi. Việc mở một WebSocket và khởi tạo một lời gọi hoặc tác vụ đều tiêu tốn một đơn vị mỗi lần. Phản hồi cho các yêu cầu đang được xử lý vẫn có thể hoàn tất khi cửa sổ đã đầy.

Khóa mặc định là địa chỉ socket từ xa. Chỉ bật `trustProxy` trên một listener chỉ có thể truy cập thông qua proxy đáng tin cậy vốn ghi đè các header chuyển tiếp trên các yêu cầu thông thường và yêu cầu nâng cấp (upgrade). Một yêu cầu HTTP hoặc nâng cấp bị cạn hạn mức sẽ nhận mã `429` và header `Retry-After` tính bằng giây (được `HttpClient` phân tích thành `retryAfterMs` mà không gửi lại yêu cầu thứ hai). Khi cả cửa sổ theo từng client và cửa sổ toàn cục đều cạn cùng lúc, bộ giới hạn đếm một lần từ chối vào `clientRefusals` mà không trừ vào hạn mức nào, báo cáo `limit: maxRequests`, và tính `resetAt = Math.max(client.resetAt, global.resetAt)` để `retryAfter` bao phủ cả hai cửa sổ.

Gọi `requestLimiter.getStats()` để kiểm tra tổng số liệu tiếp nhận trực tiếp trong `totals`: `{ admitted, refunded, clientRefusals, globalRefusals }` (đếm số đơn vị chi phí đã được tiếp nhận/hoàn lại và số lượt từ chối kể từ khi khởi tạo hoặc lần gọi `destroy()` gần nhất, thao tác sẽ đặt lại cả bốn bộ đếm về `0`). Trên một WebSocket đã thiết lập, bên gọi sẽ nhận được lỗi giới hạn tần suất (rate-limit) của Netron. Một stream không thể gửi khung tiếp theo, hoặc một peer tiếp tục gửi trong khi lệnh từ chối vẫn đang chờ xử lý, sẽ đóng lại với mã WebSocket 1013. Hãy xử lý việc đóng kết nối đó bằng cơ chế giãn cách kết nối lại có giới hạn (bounded reconnect backoff). Một khóa nằm trong `whitelist` tùy chọn sẽ bỏ qua cả hai ngưỡng trần. Các tiến trình daemon riêng biệt duy trì các cửa sổ độc lập. Việc phân quyền phương thức vẫn được áp dụng sau bước tiếp nhận ở tầng transport.

## Giới hạn kết nối và vòng đời {#connection-limits-and-lifecycle}

`Netron` thực thi `maxTotalConnections` (mặc định **100**) và
`maxConnectionsPerPeer` (mặc định **10**) thông qua một trình quản lý kết nối duy nhất.
Các lượt chào hỏi (greeting) đến đang chờ xử lý cũng chiếm dung lượng. Các handle peer HTTP
chiều đi cũng được tính; các yêu cầu HTTP chiều đến sử dụng giới hạn middleware transport
của riêng chúng. Hãy cấu hình các giới hạn dựa trên mức đồng thời đỉnh đã đo đạc trước
khi nâng cấp từ một bản dựng cũ hơn vốn chỉ phát cảnh báo cho các thiết lập này.

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` báo cáo số kết nối thực tế, số lượng trên mỗi peer
và tổng số byte của transport. Các slot được giải phóng khi ngắt kết nối, khi bắt tay bị từ chối
và khi tắt, bao gồm cả những client không bao giờ khởi chạy server lắng nghe.

Peer ID là một danh tính định tuyến, **không phải xác thực**. Các lượt chào hỏi đến
không thể thay thế một danh tính đã kết nối. Hãy sử dụng một thực thể `Netron` riêng
cho từng chủ thể đã xác thực hoạt động đồng thời; ngắt kết nối cũ trước khi tái sử dụng
danh tính của nó trên cùng một server. ID bị giới hạn tối đa 256 ký tự và không được chứa
khoảng trắng/ký tự điều khiển. Một gói tin chào hỏi phải nằm gọn trong 4096 byte và hoàn tất
trong khoảng `connectTimeout`.

Netron trực tiếp quản lý việc kết nối lại cùng với quá trình bắt tay peer. Cơ chế kết nối lại
của transport thô bị tắt đối với các socket do Netron sở hữu, giúp ngăn ngừa các vòng lặp
khôi phục xung đột lẫn nhau. Việc dừng Netron sẽ hủy bỏ các lần bắt tay và kết nối lại đang
chờ; các kết quả đến muộn sẽ bị đóng lại.

Quá trình khởi động chỉ thành công khi mọi transport server đã cấu hình đều khả dụng và
đã khởi chạy. Nếu bất kỳ listener nào gặp lỗi, Netron sẽ đợi các factory khác hoàn tất
trạng thái ổn định, sau đó đóng tất cả listener và kết nối đã tạo thông qua cùng luồng
dọn dẹp như `stop()`. Một factory hoàn thành muộn không thể để sót socket sau một lần
khởi động thất bại. Trạng thái sẵn sàng của WebSocket phải chờ listener gốc, bao gồm cả
việc phân giải host và một HTTP server bên ngoài. Lỗi bind sẽ từ chối quá trình khởi động
thay vì trả về một adapter ở trạng thái sẵn sàng. Cổng `0`, trong tùy chọn hoặc địa chỉ
`ws://host:0`, yêu cầu hệ điều hành cấp một cổng trống; nó không bao giờ chọn cổng mặc
định của giao thức. Các lời gọi `stop()` đồng thời sẽ hợp nhất vào vòng đời đó; các lời
gọi `start()` hoặc `connect()` mới sẽ bị từ chối trong khi quá trình dọn dẹp đang chạy.
Cấu hình vẫn được giữ nguyên để thử lại.

Lỗi khi đóng kết nối sẽ được báo cáo thay vì coi như đã dừng sạch sẽ. Các tài nguyên khác
vẫn được giải phóng; các listener bị lỗi vẫn được giữ trạng thái đã đăng ký để `stop()` có
thể thử lại. `start()` không thể báo trạng thái sẵn sàng đè lên một listener còn sót lại
từ một lần dọn dẹp chưa hoàn chỉnh. Hãy kiểm tra lỗi khởi động ban đầu và mọi lỗi dọn dẹp
trước khi thử lại.

Các kết nối RPC duy trì luôn ở trạng thái được cấp phát (leased) cho đến khi ngắt kết nối.
Kích thước pool, dọn dẹp kết nối nhàn rỗi và các tùy chọn heartbeat của pool chỉ áp dụng
cho các kết nối dự phòng chưa được cấp phát được quản lý trực tiếp qua `connectionManager`;
chúng không tạo thêm socket RPC nào và cũng không loại bỏ một peer duy trì đang nhàn rỗi.
Cơ chế keepalive của transport chịu trách nhiệm duy trì trạng thái sống của kết nối đó.

## TLS {#tls}

Các transport của Netron hiện chưa cung cấp tùy chọn TLS/`tls` tích hợp sẵn.
Hãy kết thúc TLS (TLS termination) tại load balancer, ingress hoặc reverse proxy
đặt phía trước tiến trình — HTTP và WebSocket đi qua các thành phần này một cách
trọn vẹn. Đối với TCP giữa các host, hãy chạy qua mạng riêng hoặc đường hầm (tunnel).

Unix socket không cần mã hóa ở tầng transport; việc kiểm soát truy cập của chúng
dựa trên quyền của hệ thống tệp.

## Cùng một service, nhiều transport — điều gì thay đổi? {#same-service-multiple-transports--what-changes}

Không có gì thay đổi trong mã nguồn của service. Cùng logic điều phối, cùng ngăn xếp
middleware, cùng ánh xạ lỗi. Transport hoàn toàn vô hình đối với phần thân phương thức.

Một vài khác biệt ở phía client:

- **Trình duyệt** chỉ có thể sử dụng HTTP và WebSocket.
- **Các phương thức streaming** (trả về `AsyncIterable<T>`) yêu cầu WS, TCP,
  hoặc Unix — HTTP không hỗ trợ streaming.
- **Trạng thái kết nối WS** được duy trì xuyên suốt các lời gọi. Thông tin xác thực ban đầu
  được xác thực lại trước mỗi lần gọi; việc thu hồi quyền và thay đổi vai trò không bị đóng băng
  tại thời điểm kết nối. HTTP thực hiện xác thực trên từng yêu cầu.

## Bộ đăng ký transport {#the-transport-registry}

Các transport có khả năng cắm mở rộng (pluggable). **Mỗi instance `Netron` sở hữu registry riêng của nó** (`new TransportRegistry()` trong constructor), và tự động đăng ký `tcp`, `ws`/`websocket` và `unix`. Hãy thêm transport của riêng bạn bằng cách triển khai giao diện transport và đăng ký nó **trên instance**:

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

`registerTransportServer` sẽ ném ra lỗi `NotFound` trừ khi tên đó đã được đăng ký trước, vì vậy hai lời gọi này phải theo đúng thứ tự.

Hãy đăng ký các transport tùy chỉnh trên từng instance Netron phục vụ chúng. Instance sở hữu transport registry của riêng nó.

## Mức độ hỗ trợ transport trên các runtime {#cross-runtime-transport-availability}

| Runtime     | HTTP | WebSocket | TCP | Unix |
| ----------- | ---- | --------- | --- | ---- |
| Node        | ✓    | ✓         | ✓   | ✓    |
| Bun         | ✓    | ✓         | ✓   | ✓    |
| Deno        | ✓    | ✓         | ✓   | ✓    |
| Trình duyệt | ✓    | ✓         | —   | —    |

Một `Netron` mới khởi tạo đã có sẵn `tcp`, `ws`/`websocket` và `unix`. **HTTP không bao giờ được tự động đăng ký** — hãy đăng ký nó trên instance trước khi khởi động một HTTP server:

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

Đối với trình duyệt, hãy sử dụng [Netron browser client](../../frontend/netron/browser.md).

## Lỗi HTTP và deadline {#http-failures-and-deadlines}

Titan và browser client giải mã các lỗi HTTP thông qua cùng một hợp đồng `netron-protocol`. Các mã dạng số, chuỗi thập phân và mã ký hiệu dùng chung đều giữ nguyên phân loại của chúng trên các đường dẫn peer, kết nối trực tiếp và hint theo từng request. Các ký hiệu ứng dụng không xác định vẫn được giữ trong `details.errorCode`, với mã trạng thái lỗi HTTP đóng vai trò là phân loại. Các header request, correlation và trace được bảo toàn sau quá trình giải mã. Phản hồi từ chối 401/403 không được phép biến thành lỗi nội bộ hoặc sự cố có thể thử lại.

Deadline của một request bao gồm cả phần header phản hồi và quá trình đọc nội dung (body). Mỗi request đồng thời có bộ điều khiển hủy (cancellation controller) riêng; việc đóng kết nối sẽ hủy mọi request đang chờ. Một request hợp lệ được gửi qua `connection.send()` sẽ truyền các lỗi transport và phản hồi từ chối từ phía xa về cho bên gọi. Hết thời gian chờ (timeout) có nghĩa là chưa nhận được xác nhận, chứ không phải thao tác thay đổi dữ liệu ở phía xa đã được hoàn tác.

## Các mô hình cần tránh (Anti-patterns) {#anti-patterns}

- **Gắn (bind) cả bốn transport theo mặc định.** Mỗi transport đang mở là một cổng mạng và một bề mặt tấn công. Chỉ gắn những gì thực sự cần thiết.
- **Dùng HTTP cho các đường dẫn nóng (hot path) giữa các service.** Chi phí đóng khung cho mỗi lần gọi sẽ chiếm ưu thế. Hãy sử dụng TCP hoặc WS trong nội bộ cluster.
- **Dùng WebSocket cho các client tồn tại ngắn.** Một client ngắn hạn kết nối, thực hiện một lời gọi rồi ngắt kết nối sẽ phải trả chi phí thiết lập kết nối lặp đi lặp lại. HTTP đơn giản hơn trong trường hợp này.
- **Giữ nguyên giới hạn gói tin ở mức mặc định 16 MiB.** Hãy điều chỉnh giảm `maxPacketSize` (và `maxRequestSize` của HTTP) xuống đúng mức mà hợp đồng của bạn thực sự cần — điều này giúp phòng vệ trước tình trạng khuếch đại bộ nhớ ngoài ý muốn trên các transport có peer không đáng tin cậy.
