---
sidebar_position: 2
id: "vi/titan/netron/transports"
slug: "/vi/docs/titan/netron/transports"
title: "Giao thức truyền tải"
description: "HTTP, WebSocket, TCP, Unix — cách lựa chọn và cách cấu hình."
locale: "vi"
canonicalId: "titan/netron/transports"
canonicalSha256: "7fab247f93d7e835"
---

# Giao thức truyền tải {#transports}

Transport là giao thức truyền dẫn (wire protocol) mà Netron sử dụng để giao tiếp. Có bốn loại được tích hợp sẵn; mỗi loại đều ở dạng tùy chọn bật (opt-in). Cùng một lớp `@Service` có thể truy cập qua bất kỳ transport nào bạn gắn kết (bind), với cùng quy ước gọi và cùng ngăn xếp middleware.

## Bốn giao thức truyền tải {#the-four-transports}

| Transport  | Phù hợp nhất cho                                            | Độ trễ    | Thông lượng     | Streaming |
| ---------- | ----------------------------------------------------------- | --------- | --------------- | --------- |
| HTTP       | Trình duyệt, tích hợp REST, môi trường reverse proxy        | Trung bình | Thấp–trung bình | Không     |
| WebSocket  | Subscription trên trình duyệt, phiên client bền vững        | Thấp      | Cao             | Có        |
| TCP        | Giao tiếp giữa các service bên trong một cluster            | Thấp nhất | Cao nhất        | Có        |
| Unix       | Sidecar, CLI ↔ daemon, IPC cục bộ chi phí thấp              | Thấp nhất | Cao nhất        | Có        |

## Cấu hình transport {#configuring-transports}

Đăng ký các transport trên thực thể `Netron` của ứng dụng **trước khi khởi động**. `registerTransportServer` lưu cấu hình máy chủ; `app.start()` khởi chạy các listener đã đăng ký:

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

`registerTransportServer(name, { name, options })` nhận một khóa transport, một nhãn máy chủ và một đối tượng `options` (`{ host?, port?, path?, … }`). Chỉ những transport bạn khởi chạy mới được bind. Một service đã công bố không bị giới hạn có thể truy cập qua mọi transport đã bind. Để giới hạn bề mặt truy cập từ xa của service, hãy khai báo ở cấp độ service hoặc thành viên:

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

Bề mặt hiệu lực là phần giao giữa các giới hạn ở cấp service và cấp thành viên. Bỏ qua `transports` sẽ không thêm giới hạn nào; `[]` sẽ từ chối tất cả transport từ xa. `ws` được chuẩn hóa thành `websocket`. Các transport tùy chỉnh sử dụng `name` trong phần triển khai của chúng, không phải nhãn của listener. Các khai báo không hợp lệ sẽ thất bại trong quá trình công bố. Việc giới hạn không tự khởi chạy listener và cũng không thay thế cho xác thực hay phân quyền.

Máy chủ quyết định transport đầu vào (ingress transport). Header của request hoặc đối số RPC không thể chọn một danh tính transport khác. Các lời gọi HTTP và batch, lời gọi phương thức bền vững và thao tác thuộc tính đều thực thi cùng một ranh giới này. Tính năng khám phá (discovery), OpenAPI và các interface service lồng nhau trả về đều hiển thị bề mặt tương ứng; việc gọi theo tên service đã biết hoặc ID định nghĩa cũng không thể vượt qua ranh giới đó. Các lời gọi nội bộ đáng tin cậy trong cùng tiến trình vẫn là thao tác cục bộ.

Nếu việc khám phá interface bị từ chối bởi một giới hạn transport, client sẽ nhận được phản hồi không tìm thấy service giống như đối với một service không tồn tại. Máy chủ ghi log cảnh báo kèm theo service được yêu cầu, peer ID và transport đầu vào thực tế, giúp người vận hành phân biệt được tuyến bị từ chối với bản công bố bị thiếu mà không làm lộ service riêng tư cho bên gọi.

Các định nghĩa được chuyển tiếp có thể mang theo giới hạn transport tùy chọn. Gateway không thể nới rộng các giới hạn này; các định nghĩa từ publisher cũ hơn không có các trường này vẫn không bị giới hạn theo transport. Việc chuyển tiếp từ xa cũng yêu cầu cấu hình rõ ràng [ACL của gateway](./authentication.md#forwarding-through-a-gateway).

## Khi nào chọn giao thức nào {#when-to-choose-what}

### HTTP {#http}

Chọn HTTP khi:

- Trình duyệt gọi trực tiếp đến service của bạn. (Chỉ dùng WebSocket nếu bạn
  cần streaming hoặc các phiên kết nối dài hạn.)
- Có reverse proxy nằm giữa client và server (NGINX, Cloud Load
  Balancer, K8s Ingress). HTTP/1.1 đi qua các thành phần này mà không cần
  cấu hình đặc biệt.
- Bạn muốn các endpoint có thể debug dễ dàng bằng curl.

Chi phí: chi phí đóng khung (framing) HTTP trên mỗi lời gọi (~50–200 µs). Không đáng kể đối với
lưu lượng do người dùng thao tác; đáng lưu ý đối với các đường dẫn nóng (hot path) giữa các service. Trên Node.js,
`HttpNativeServer` ghi các phản hồi HTTP `200` `application/json` `/netron/invoke`
cỡ nhỏ (`<= 4096` ký tự, không có `content-encoding`) trực tiếp vào
`ServerResponse` kèm cơ chế xả áp lực ngược (backpressure draining) thay vì bọc chúng trong một Web
`ReadableStream`.

### WebSocket {#websocket}

Chọn WebSocket khi:

- Bạn cần server-push (subscription, sự kiện dài hạn).
- Bạn cần phiên kết nối bền vững (thiết lập xác thực một lần cho mỗi kết nối,
  tái sử dụng qua nhiều lời gọi).
- Bạn muốn chi phí trên mỗi lời gọi từ trình duyệt ở mức thấp.

Chi phí: trạng thái kết nối trên máy chủ. WebSocket là giao thức có trạng thái (stateful);
áp dụng giới hạn số lượng kết nối trên mỗi pod.

### TCP {#tcp}

Chọn TCP khi:

- Giao tiếp server-to-server bên trong một cluster, phía sau mạng riêng.
- Bạn cần độ trễ thấp nhất có thể.
- Bạn không cần reverse proxy (TCP không đi qua hầu hết các proxy chỉ hỗ trợ
  HTTP).

Chi phí: một kết nối TCP bền vững cho mỗi cặp peer. Các lời gọi RPC được ghép kênh (multiplex) trên
kết nối đó; không cần thêm connection pool.

### Unix socket {#unix-sockets}

Chọn Unix khi:

- Hai tiến trình trên cùng một host cần giao tiếp với nhau (mô hình sidecar,
  CLI ↔ daemon).
- Bạn muốn kiểm soát truy cập ở cấp hệ điều hành thông qua quyền hệ thống tệp.
- Bạn muốn không tốn bất kỳ chi phí TCP/TLS nào.

Giới hạn: chỉ hoạt động trên cùng một host. Omnitron CLI sử dụng Unix socket để
giao tiếp với các supervisor cục bộ.

## Tùy chọn transport — chung {#transport-options--common}

Tất cả các transport đều kế thừa một lớp cơ sở `TransportOptions` dùng chung
(`netron/transport/types.ts`). Các trường được dùng nhiều nhất:

| Tùy chọn            | Mặc định               | Tác dụng                                        |
| ------------------- | ---------------------- | ----------------------------------------------- |
| `port` / `path`     | —                      | Địa chỉ lắng nghe (thiết lập qua `options` của máy chủ) |
| `host`              | `'0.0.0.0'` (TCP/WS), `'localhost'` (HTTP) | Giao diện mạng để bind        |
| `maxPacketSize`     | `16 * 1024 * 1024` (16 MiB) | Ngưỡng trần cứng cho một gói tin đến, kiểm tra trước khi giải mã |
| `connectTimeout`    | `10_000`               | Thời hạn thiết lập transport và chào hỏi peer (greeting), trên cả client và server |
| `requestTimeout`    | `5_000` (cơ sở); `30_000` trên `HttpNativeServer` (`0` để tắt) | Thời gian chờ cho mỗi request |
| `streamTimeout`     | `30_000`               | Thời gian chờ cho stream nhàn rỗi               |
| `keepAlive`         | `{ enabled?, interval?, timeout? }` | Đối tượng cấu hình keepalive       |
| `compression`       | `false`                | Bật nén thông điệp                              |

Các tùy chọn riêng của từng transport được xếp lớp lên trên:

- **WebSocket** — `maxPayload`, `perMessageDeflate`, `handshakeTimeout`,
  `protocols`, `pathPrefix`.
- **TCP** — `noDelay` (tắt thuật toán Nagle), `keepAliveDelay`, `allowHalfOpen`.
- **HTTP** — `cors`, `maxRequestSize` (ví dụ `'10mb'`),
  `keepAliveTimeout`, `customRoutes`, `maxAsyncGeneratorItems`,
  `pathPrefix`.

**Không** có các tùy chọn hợp nhất như `maxPayloadBytes` / `keepAliveMs` /
`connectionTimeoutMs` — những tên đó không tồn tại; hãy dùng đúng các
tên thực tế ở trên.

## Chia sẻ hạn mức request giữa HTTP và WebSocket {#share-a-request-budget-across-http-and-websocket}

Tạo một limiter cho mỗi tiến trình và truyền cùng đối tượng đó cho các listener phục vụ cùng tập client. Một khóa client có một cửa sổ cố định dùng chung trên cả hai transport. Limiter cũng có một cửa sổ cố định cho toàn bộ client. Mỗi cửa sổ bắt đầu từ request hợp lệ đầu tiên được chấp nhận và đặt lại sau `windowMs`.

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

HTTP giữ chỗ một đơn vị trước khi đọc body. Một batch gồm N lời gọi cần thêm N−1 đơn vị trước khi handler đầu tiên chạy. Nếu batch vượt quá hạn mức còn lại, request đầu vào vẫn bị tính và không có handler nào chạy. Việc mở một WebSocket và khởi tạo một lời gọi hoặc tác vụ đều tiêu tốn một đơn vị cho mỗi thao tác. Phản hồi cho các request đang thực thi dở vẫn có thể hoàn tất khi cửa sổ đã đầy.

Khóa mặc định là địa chỉ socket từ xa. Chỉ bật `trustProxy` trên listener chỉ có thể truy cập độc quyền qua một proxy đáng tin cậy có ghi đè các header chuyển tiếp trên các request thông thường và các lệnh upgrade. Một request hoặc lệnh upgrade HTTP bị cạn hạn mức sẽ nhận mã `429` và `Retry-After` tính bằng giây (được `HttpClient` phân tích thành `retryAfterMs` mà không phát hành lần gửi thứ hai; chính sách mặc định của `RetryManager` dùng chung yêu cầu `idempotent: true` trước khi tự động thử lại HTTP `429`, vì handler có thể trả về `429` sau khi đã ghi dữ liệu). Khi cả cửa sổ theo từng client và cửa sổ toàn cục đều cạn cùng lúc, limiter đếm lượt từ chối một lần dưới `clientRefusals` mà không trừ vào cả hai hạn mức, báo cáo `limit: maxRequests` và tính `resetAt = Math.max(client.resetAt, global.resetAt)` để `retryAfter` bao phủ cả hai cửa sổ.

Gọi `requestLimiter.getStats()` để kiểm tra tổng số liệu tiếp nhận trực tiếp dưới `totals`: `{ admitted, refunded, clientRefusals, globalRefusals }` (đếm số đơn vị chi phí đã tiếp nhận/hoàn trả và số lượt từ chối kể từ khi khởi tạo hoặc lần gọi `destroy()` gần nhất, thao tác này đặt lại cả bốn bộ đếm về `0`). Trên một kết nối WebSocket đã thiết lập, bên gọi nhận được lỗi giới hạn tốc độ (rate-limit) của Netron. Một stream không thể gửi frame tiếp theo, hoặc một peer tiếp tục gửi trong khi lượt từ chối vẫn đang chờ xử lý, sẽ đóng với mã WebSocket 1013. Hãy xử lý việc đóng kết nối đó bằng cơ chế kết nối lại có độ trễ tăng dần có giới hạn (bounded reconnect backoff). Một khóa nằm trong `whitelist` tùy chọn sẽ bỏ qua cả hai ngưỡng trần. Các tiến trình daemon riêng biệt duy trì các cửa sổ độc lập. Quyền thực thi phương thức vẫn được áp dụng sau bước tiếp nhận ở tầng transport.

## Giới hạn kết nối và vòng đời {#connection-limits-and-lifecycle}

`Netron` thực thi `maxTotalConnections` (mặc định **100**) và
`maxConnectionsPerPeer` (mặc định **10**) thông qua một trình quản lý kết nối duy nhất. Các lời chào hỏi (greeting)
đến đang chờ xử lý cũng chiếm dung lượng. Các handle peer HTTP gửi đi (outbound) cũng được tính;
các request HTTP đến sử dụng giới hạn middleware transport của riêng chúng. Hãy cấu hình các giới hạn
dựa trên mức đồng thời đỉnh đo được trước khi nâng cấp từ bản dựng cũ mà ở đó các
thiết lập này chỉ phát ra cảnh báo.

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` báo cáo số kết nối thực tế, số lượng theo từng peer
và tổng số byte của transport. Các slot được giải phóng khi ngắt kết nối, bắt tay bị từ chối
và tắt hệ thống, bao gồm cả các client chưa từng khởi chạy máy chủ lắng nghe.

Một peer ID là một danh tính định tuyến, **không phải xác thực**. Các lời chào hỏi đến không thể
thay thế một danh tính đã kết nối sẵn. Hãy sử dụng một thực thể `Netron` riêng cho mỗi
thực thể đã xác thực đồng thời; ngắt kết nối cũ trước khi tái sử dụng
danh tính đó trên cùng một máy chủ. ID bị giới hạn tối đa 256 ký tự và không chứa
khoảng trắng hay ký tự điều khiển. Một lời chào hỏi phải nằm gọn trong 4096 byte và hoàn tất trong phạm vi
`connectTimeout`.

Netron tự quản lý việc kết nối lại cùng với quá trình bắt tay peer. Cơ chế kết nối lại ở tầng transport thô
bị tắt đối với các socket do nó sở hữu, giúp ngăn ngừa các vòng lặp khôi phục cạnh tranh nhau. Việc dừng
Netron sẽ hủy các quá trình bắt tay và kết nối lại đang chờ; các kết quả đến muộn sẽ bị đóng.

Quá trình khởi động chỉ thành công khi mọi transport máy chủ đã cấu hình đều khả dụng và đã
khởi chạy. Nếu bất kỳ listener nào thất bại, Netron chờ các factory còn lại ổn định,
sau đó đóng toàn bộ listener và kết nối đã tạo thông qua cùng đường dẫn dọn dẹp
như `stop()`. Một factory hoàn tất muộn không thể để lại socket mồ côi sau một lần khởi động thất bại.
Trạng thái sẵn sàng của WebSocket chờ listener gốc, bao gồm phân giải host và
một máy chủ HTTP bên ngoài. Lỗi bind sẽ từ chối quá trình khởi động thay vì trả về một adapter sẵn sàng.
Cổng `0`, trong tùy chọn hoặc địa chỉ `ws://host:0`, yêu cầu hệ điều hành cấp một cổng trống;
nó không bao giờ chọn cổng mặc định của giao thức.
Các lời gọi `stop()` đồng thời sẽ tham gia vào vòng đời đó; một lời gọi `start()` hoặc `connect()` mới bị từ chối
trong khi quá trình dọn dẹp đang chạy. Cấu hình vẫn được giữ nguyên để thử lại.

Lỗi khi đóng được báo cáo lại thay vì coi là một lần dừng sạch sẽ. Các tài nguyên khác
vẫn được giải phóng; các listener bị lỗi vẫn còn được đăng ký để `stop()` có thể thử lại.
`start()` không thể xác nhận trạng thái sẵn sàng trên một listener còn sót lại do dọn dẹp chưa hoàn tất.
Hãy kiểm tra lỗi khởi động ban đầu và mọi lỗi dọn dẹp trước khi thử lại.

Các kết nối RPC bền vững vẫn được giữ thuê (leased) cho đến khi ngắt kết nối. Kích thước pool, dọn dẹp nhàn rỗi
và các tùy chọn heartbeat của pool áp dụng cho các kết nối dự phòng chưa được thuê được quản lý trực tiếp
thông qua `connectionManager`; chúng không tạo thêm socket RPC bổ sung và cũng không trục xuất
một peer bền vững đang nhàn rỗi. Cơ chế keepalive của transport chịu trách nhiệm kiểm tra tính sống còn của kết nối đó.

## TLS {#tls}

Các transport của Netron hiện chưa cung cấp tùy chọn TLS/`tls`
tích hợp sẵn. Hãy kết thúc (terminate) TLS tại load balancer, ingress hoặc reverse proxy
đứng trước tiến trình — HTTP và WebSocket đi qua các thành phần này một cách trơn tru.
Đối với TCP giữa các host, hãy chạy trên mạng riêng hoặc qua một đường hầm (tunnel).

Unix socket không cần mã hóa tầng transport; việc kiểm soát truy cập của chúng
dựa vào quyền hệ thống tệp.

## Cùng một service, nhiều transport — có gì thay đổi? {#same-service-multiple-transports--what-changes}

Không có gì thay đổi trong mã nguồn service. Cùng logic điều phối, cùng middleware stack, cùng ánh xạ lỗi. Transport hoàn toàn vô hình đối với phần thân method.

Một vài điểm khác biệt ở phía client:

- **Browser** chỉ có thể sử dụng HTTP và WebSocket.
- **Các method streaming** (trả về `AsyncIterable<T>`) yêu cầu WS, TCP hoặc Unix — HTTP không thể stream.
- **Trạng thái kết nối WS** được duy trì xuyên suốt các lời gọi. Thông tin xác thực ban đầu được xác thực lại trước mỗi lần gọi; việc thu hồi quyền và thay đổi vai trò không bị đóng băng tại thời điểm kết nối. HTTP xác thực theo từng request.

## Bộ đăng ký transport {#the-transport-registry}

Các transport có thể cắm vào linh hoạt. **Mỗi instance `Netron` sở hữu registry riêng của nó** (`new TransportRegistry()` trong hàm khởi tạo), tự động đăng ký `tcp`, `ws`/`websocket` và `unix`. Bạn có thể thêm transport của riêng mình bằng cách triển khai giao diện transport và đăng ký **trên instance**:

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

`registerTransportServer` sẽ ném ra lỗi `NotFound` trừ khi tên đã được đăng ký trước đó, vì vậy hai lời gọi này phải theo đúng thứ tự.

Đăng ký các transport tùy chỉnh trên từng instance Netron phục vụ chúng. Chính instance sở hữu transport registry của nó.

## Khả năng hỗ trợ transport trên các runtime {#cross-runtime-transport-availability}

| Runtime | HTTP | WebSocket | TCP | Unix |
| ------- | ---- | --------- | --- | ---- |
| Node    | ✓    | ✓         | ✓   | ✓    |
| Bun     | ✓    | ✓         | ✓   | ✓    |
| Deno    | ✓    | ✓         | ✓   | ✓    |
| Browser | ✓    | ✓         | —   | —    |

Một instance `Netron` mới tạo đã có sẵn `tcp`, `ws`/`websocket` và `unix`.
**HTTP không bao giờ được tự động đăng ký** — hãy đăng ký nó trên instance trước khi khởi động HTTP server:

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

Đối với trình duyệt, hãy sử dụng [Netron browser client](../../frontend/netron/browser.md).

## Lỗi HTTP và deadline {#http-failures-and-deadlines}

Titan và browser client giải mã lỗi HTTP thông qua cùng một contract `netron-protocol`. Các mã số, chuỗi thập phân và mã biểu tượng dùng chung vẫn giữ nguyên phân loại trên các đường dẫn peer, kết nối trực tiếp và gợi ý theo từng request. Các biểu tượng ứng dụng không xác định được giữ lại trong `details.errorCode`, với trạng thái lỗi HTTP làm phân loại. Các header request, correlation và trace vẫn được bảo toàn sau khi giải mã. Việc từ chối 401/403 không được phép biến thành lỗi nội bộ hoặc sự cố có thể thử lại.

Deadline của một request bao gồm cả phần header phản hồi và việc đọc nội dung body. Mỗi request đồng thời có bộ điều khiển hủy riêng; việc đóng kết nối sẽ hủy mọi request đang chờ xử lý. Một request hợp lệ được gửi qua `connection.send()` sẽ truyền tiếp các lỗi transport và từ chối từ phía remote về cho bên gọi. Hết thời gian chờ có nghĩa là chưa nhận được xác nhận, chứ không có nghĩa là thay đổi ở phía remote đã được hoàn tác.

## Các anti-pattern {#anti-patterns}

- **Mở mặc định cả bốn transport.** Mỗi transport đang mở là một cổng và một bề mặt tấn công. Chỉ mở những gì thực sự cần thiết.
- **Dùng HTTP cho các hot path giữa các service.** Chi phí framing theo từng lời gọi sẽ chiếm phần lớn thời gian. Hãy dùng TCP hoặc WS bên trong cluster.
- **Dùng WebSocket cho các client ngắn hạn.** Một client ngắn hạn chỉ kết nối, thực hiện một lời gọi rồi ngắt kết nối sẽ phải trả chi phí thiết lập kết nối lặp đi lặp lại. HTTP đơn giản hơn nhiều.
- **Giữ nguyên giới hạn gói tin ở mức mặc định 16 MiB.** Hãy điều chỉnh `maxPacketSize` (và `maxRequestSize` của HTTP) xuống đúng mức mà contract của bạn thực sự cần — điều này giúp phòng ngừa rủi ro khuếch đại bộ nhớ ngoài ý muốn trên các transport với peer không đáng tin cậy.
