---
sidebar_position: 2
id: "vi/titan/netron/transports"
slug: "/vi/docs/titan/netron/transports"
title: "Các transport"
description: "HTTP, WebSocket, TCP, Unix — cách lựa chọn và cách cấu hình."
locale: "vi"
canonicalId: "titan/netron/transports"
canonicalSha256: "fc36c063e97b8338"
---

# Các transport {#transports}

Transport là giao thức truyền tải (wire protocol) mà Netron sử dụng. Có bốn loại được tích hợp sẵn; mỗi loại đều ở chế độ tùy chọn bật (opt-in). Cùng một lớp `@Service` có thể được truy cập qua bất kỳ transport nào bạn gắn vào, với cùng quy ước gọi và cùng chuỗi middleware.

## Bốn loại transport {#the-four-transports}

| Transport | Phù hợp nhất cho                                               | Độ trễ     | Thông lượng     | Streaming |
| --------- | -------------------------------------------------------------- | ---------- | --------------- | --------- |
| HTTP      | Trình duyệt, tích hợp REST, môi trường reverse-proxy           | Trung bình | Thấp–trung bình | Không     |
| WebSocket | Subscription trên trình duyệt, phiên kết nối client bền vững   | Thấp       | Cao             | Có        |
| TCP       | Giao tiếp giữa các service bên trong một cluster               | Thấp nhất  | Cao nhất        | Có        |
| Unix      | Sidecar, CLI ↔ daemon, IPC cục bộ ít chi phí phụ (overhead)    | Thấp nhất  | Cao nhất        | Có        |

## Cấu hình các transport {#configuring-transports}

Đăng ký các transport trên instance `Netron` của ứng dụng **trước khi khởi động**. `registerTransportServer` lưu cấu hình server; `app.start()` khởi chạy các listener đã đăng ký:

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

`registerTransportServer(name, { name, options })` nhận vào một khóa transport, một nhãn server và một đối tượng `options` (`{ host?, port?, path?, … }`). Chỉ những transport bạn khởi chạy mới được bind. Một service đã công bố không bị giới hạn sẽ có thể truy cập qua mọi transport đã bind. Giới hạn bề mặt truy cập từ xa của nó tại phần khai báo service hoặc thành viên:

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

Bề mặt hiệu lực là phần giao giữa các giới hạn ở cấp service và cấp thành viên. Bỏ qua `transports` sẽ không thêm giới hạn nào; `[]` từ chối mọi transport từ xa. `ws` được chuẩn hóa thành `websocket`. Các transport tùy chỉnh sử dụng `name` của phần triển khai chứ không phải nhãn listener. Khai báo không hợp lệ sẽ thất bại trong quá trình công bố. Các giới hạn này không tự khởi chạy listener và cũng không thay thế cho xác thực và phân quyền.

Server là bên xác định transport đầu vào (ingress). Header của request hay tham số RPC không thể tự chọn danh tính transport khác. Các lời gọi và batch HTTP, lời gọi phương thức bền vững (persistent) và thao tác thuộc tính đều thực thi cùng ranh giới này. Cơ chế discovery, OpenAPI và các interface service lồng nhau được trả về đều hiển thị bề mặt tương ứng; việc gọi theo tên service đã biết hoặc definition ID không thể vượt qua giới hạn này. Các lời gọi nội bộ đáng tin cậy trong cùng tiến trình vẫn là thao tác cục bộ.

Nếu quá trình khám phá interface bị từ chối bởi giới hạn transport, client sẽ nhận được phản hồi không tìm thấy service giống hệt như đối với một service không tồn tại. Server ghi log cảnh báo kèm service được yêu cầu, peer ID và transport đầu vào thực tế, giúp người vận hành phân biệt được tuyến bị từ chối với việc thiếu công bố mà không làm lộ service nội bộ cho bên gọi.

Các definition được chuyển tiếp (forwarded) có thể mang theo giới hạn transport tùy chọn. Gateway không thể nới rộng chúng; các definition từ những publisher cũ hơn không có các trường này vẫn không bị giới hạn theo transport. Việc chuyển tiếp từ xa cũng yêu cầu phải có [ACL của gateway](./authentication.md#forwarding-through-a-gateway) tường minh.

## Khi nào nên chọn loại nào {#when-to-choose-what}

### HTTP {#http}

Chọn HTTP khi:

- Trình duyệt gọi trực tiếp tới service của bạn. (Chỉ dùng WebSocket nếu bạn cần streaming hoặc các phiên kết nối dài.)
- Có một reverse proxy nằm giữa client và server (NGINX, Cloud Load Balancer, K8s Ingress). HTTP/1.1 đi qua các lớp này mà không cần cấu hình đặc biệt.
- Bạn muốn có các endpoint dễ debug bằng curl.

Chi phí: chi phí đóng gói khung (framing overhead) HTTP cho mỗi lần gọi (~50–200 µs). Không đáng kể với lưu lượng do người dùng thao tác; nhưng đáng kể đối với các luồng nóng (hot path) giao tiếp giữa các service.

### WebSocket {#websocket}

Chọn WebSocket khi:

- Bạn cần server-push (subscription, sự kiện vòng đời dài).
- Bạn cần phiên kết nối bền vững (thiết lập xác thực một lần cho mỗi kết nối, tái sử dụng qua nhiều lần gọi).
- Bạn muốn chi phí phụ cho mỗi lần gọi từ trình duyệt ở mức thấp.

Chi phí: trạng thái kết nối lưu trên server. WebSocket là có trạng thái (stateful); áp dụng giới hạn số kết nối trên mỗi pod.

### TCP {#tcp}

Chọn TCP khi:

- Giao tiếp server-to-server bên trong một cluster, phía sau mạng riêng.
- Bạn cần độ trễ thấp nhất có thể.
- Bạn không cần reverse proxy (TCP không đi qua hầu hết các proxy chỉ hỗ trợ HTTP).

Chi phí: một kết nối TCP bền vững cho mỗi cặp peer. Các lời gọi RPC được ghép kênh (multiplex) trên kết nối đó; không cần thêm connection pool.

### Unix socket {#unix-sockets}

Chọn Unix khi:

- Hai tiến trình trên cùng một host cần giao tiếp với nhau (mô hình sidecar, CLI ↔ daemon).
- Bạn muốn kiểm soát truy cập ở cấp hệ điều hành thông qua quyền trên hệ thống tệp.
- Bạn muốn không tốn chi phí phụ của TCP/TLS.

Giới hạn: chỉ dùng trên cùng một host. Omnitron CLI sử dụng Unix socket để giao tiếp với các supervisor cục bộ.

## Tùy chọn transport — dùng chung {#transport-options--common}

Mọi transport đều kế thừa một lớp cơ sở `TransportOptions` dùng chung (`netron/transport/types.ts`). Các trường được dùng nhiều nhất:

| Tùy chọn          | Mặc định                                   | Tác dụng                                                                                   |
| ----------------- | ------------------------------------------ | ------------------------------------------------------------------------------------------ |
| `port` / `path`   | —                                          | Nơi lắng nghe (thiết lập qua `options` của server)                                         |
| `host`            | `'0.0.0.0'` (TCP/WS), `'localhost'` (HTTP) | Giao diện mạng để bind                                                                     |
| `maxPacketSize`   | `16 * 1024 * 1024` (16 MiB)                | Ngưỡng trần cứng cho một gói tin đến, kiểm tra trước khi giải mã                           |
| `connectTimeout`  | `10_000`                                   | Thời hạn thiết lập transport và chào hỏi (greeting) giữa peer, trên cả client và server    |
| `requestTimeout`  | `5_000`                                    | Thời gian chờ cho mỗi request                                                              |
| `streamTimeout`   | `30_000`                                   | Thời gian chờ cho stream nhàn rỗi                                                          |
| `keepAlive`       | `{ enabled?, interval?, timeout? }`        | Đối tượng cấu hình keepalive                                                               |
| `compression`     | `false`                                    | Bật nén thông điệp                                                                         |

Các tùy chọn riêng của từng transport được xếp chồng lên trên:

- **WebSocket** — `maxPayload`, `perMessageDeflate`, `handshakeTimeout`, `protocols`, `pathPrefix`.
- **TCP** — `noDelay` (tắt thuật toán Nagle), `keepAliveDelay`, `allowHalfOpen`.
- **HTTP** — `cors`, `maxRequestSize` (ví dụ `'10mb'`), `keepAliveTimeout`, `customRoutes`, `maxAsyncGeneratorItems`, `pathPrefix`.

**Không** có tùy chọn thống nhất `maxPayloadBytes` / `keepAliveMs` / `connectionTimeoutMs` nào — những tên đó không tồn tại; hãy sử dụng đúng các tên ở trên.

## Dùng chung ngân sách request giữa HTTP và WebSocket {#share-a-request-budget-across-http-and-websocket}

Tạo một bộ giới hạn (limiter) cho mỗi tiến trình và truyền cùng đối tượng đó cho các listener phục vụ cùng nhóm client. Mỗi khóa client có một cửa sổ cố định dùng chung trên cả hai transport. Bộ giới hạn cũng có một cửa sổ cố định cho tất cả client. Mỗi cửa sổ bắt đầu khi nhận request hợp lệ đầu tiên và đặt lại sau `windowMs`.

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

HTTP giữ trước một đơn vị trước khi đọc body. Một batch gồm N lời gọi cần thêm N−1 đơn vị trước khi handler đầu tiên chạy. Nếu batch vượt quá hạn mức còn lại, request đầu vào vẫn được tính và không có handler nào chạy. Việc mở một WebSocket và khởi tạo một lời gọi hoặc tác vụ đều tiêu tốn một đơn vị mỗi lượt. Phản hồi cho các request đang xử lý dở vẫn có thể hoàn tất khi cửa sổ đã đầy.

Khóa mặc định là địa chỉ socket từ xa. Chỉ bật `trustProxy` trên listener chỉ có thể truy cập thông qua một proxy đáng tin cậy vốn luôn ghi đè các header chuyển tiếp trên cả request thông thường và upgrade. Một HTTP request hoặc upgrade khi cạn hạn mức sẽ nhận mã `429` và header `Retry-After` tính bằng giây. Trên một WebSocket đã thiết lập, bên gọi nhận được lỗi giới hạn tốc độ của Netron. Một stream không thể gửi frame tiếp theo, hoặc một peer vẫn tiếp tục gửi trong khi lệnh từ chối đang chờ xử lý, sẽ đóng với mã WebSocket 1013. Hãy xử lý việc đóng kết nối đó bằng cơ chế reconnect backoff có giới hạn. Một khóa nằm trong `whitelist` tùy chọn sẽ bỏ qua cả hai mức trần. Các tiến trình daemon riêng biệt duy trì các cửa sổ độc lập. Phân quyền phương thức vẫn được áp dụng sau bước tiếp nhận ở tầng transport.

## Giới hạn kết nối và vòng đời {#connection-limits-and-lifecycle}

`Netron` áp đặt `maxTotalConnections` (mặc định **100**) và `maxConnectionsPerPeer` (mặc định **10**) thông qua một trình quản lý kết nối duy nhất. Các lời chào đến đang chờ xử lý cũng chiếm dung lượng. Các handle peer HTTP chiều đi cũng được tính; các request HTTP chiều vào sử dụng giới hạn middleware của transport đó. Hãy cấu hình các giới hạn dựa trên mức đồng thời đỉnh đã đo đạc trước khi nâng cấp từ bản dựng cũ mà ở đó các thiết lập này chỉ phát cảnh báo.

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` báo cáo số kết nối thực tế, số lượng theo từng peer và tổng số byte của transport. Các slot được giải phóng khi ngắt kết nối, khi handshake bị từ chối và khi tắt (shutdown), bao gồm cả các client không bao giờ khởi chạy server lắng nghe.

Peer ID là một danh tính định tuyến, **không phải xác thực**. Các lời chào đến không thể thay thế một danh tính đã kết nối. Hãy dùng một instance `Netron` riêng cho mỗi thực thể xác thực (authenticated principal) đồng thời; ngắt kết nối cũ trước khi tái sử dụng danh tính đó trên cùng server. ID bị giới hạn tối đa 256 ký tự và không chứa khoảng trắng hay ký tự điều khiển. Một lời chào phải nằm gọn trong 4096 byte và hoàn tất trong phạm vi `connectTimeout`.

Netron tự quản lý việc kết nối lại (reconnect) cùng với bước bắt tay (handshake) giữa peer. Cơ chế reconnect thô ở tầng transport bị tắt đối với các socket do nó quản lý, giúp tránh các vòng lặp khôi phục cạnh tranh nhau. Việc dừng Netron sẽ hủy các handshake và reconnect đang chờ; các kết quả đến muộn sẽ bị đóng.

Khởi động chỉ thành công khi mọi transport server đã cấu hình đều sẵn sàng và đã khởi chạy. Nếu bất kỳ listener nào thất bại, Netron sẽ chờ các factory khác hoàn tất ổn định, rồi đóng toàn bộ listener và kết nối đã tạo thông qua cùng luồng dọn dẹp như `stop()`. Một factory chạy muộn không thể để sót lại socket sau một lần khởi động thất bại. Trạng thái sẵn sàng của WebSocket chờ listener gốc (native), bao gồm phân giải host và một HTTP server bên ngoài. Lỗi bind sẽ từ chối quá trình khởi động thay vì trả về một adapter sẵn sàng. Cổng `0`, trong options hoặc trong địa chỉ `ws://host:0`, yêu cầu hệ điều hành cấp một cổng trống; nó không bao giờ chọn cổng mặc định của giao thức. Việc gọi `stop()` đồng thời sẽ nhập vào vòng đời đó; một lời gọi `start()` hoặc `connect()` mới sẽ bị từ chối trong khi quá trình dọn dẹp đang chạy. Cấu hình vẫn được giữ nguyên để thử lại.

Lỗi khi đóng kết nối sẽ được báo cáo thay vì coi là một lần dừng sạch sẽ. Các tài nguyên khác vẫn được giải phóng; các listener lỗi vẫn giữ nguyên trạng thái đã đăng ký để `stop()` có thể thử lại. `start()` không thể báo sẵn sàng trên một listener còn sót lại từ một lần dọn dẹp chưa hoàn tất. Hãy kiểm tra lỗi khởi động ban đầu và mọi lỗi dọn dẹp trước khi thử lại.

Các kết nối RPC bền vững vẫn được giữ cấp (leased) cho đến khi ngắt kết nối. Kích thước pool, dọn dẹp nhàn rỗi và các tùy chọn heartbeat của pool áp dụng cho các kết nối dự phòng chưa cấp được quản lý trực tiếp qua `connectionManager`; chúng không tạo thêm socket RPC mới cũng như không loại bỏ một peer bền vững đang nhàn rỗi. Cơ chế keepalive của transport đảm nhiệm việc kiểm tra sống còn (liveness) của kết nối đó.

## TLS {#tls}

Các transport của Netron hiện không cung cấp tùy chọn TLS/`tls` tích hợp sẵn. Hãy kết thúc (terminate) TLS tại load balancer, ingress hoặc reverse proxy đặt phía trước tiến trình — HTTP và WebSocket đi qua các thành phần này một cách trơn tru. Đối với TCP giữa các host, hãy chạy qua mạng riêng hoặc đường hầm (tunnel).

Unix socket không cần mã hóa ở tầng transport; việc kiểm soát truy cập của chúng dựa trên quyền trên hệ thống tệp.

## Cùng một service, nhiều transport — có gì thay đổi? {#same-service-multiple-transports--what-changes}

Không có gì thay đổi trong mã nguồn service. Cùng logic điều phối, cùng chuỗi middleware, cùng ánh xạ lỗi. Transport hoàn toàn vô hình đối với phần thân phương thức.

Một vài điểm khác biệt ở phía client:

- **Trình duyệt** chỉ có thể dùng HTTP và WebSocket.
- **Các phương thức streaming** (trả về `AsyncIterable<T>`) yêu cầu WS, TCP hoặc Unix — HTTP không thể stream.
- **Trạng thái kết nối WS** được duy trì qua các lời gọi. Thông tin xác thực ban đầu được kiểm tra lại trước mỗi lần gọi; việc thu hồi quyền và thay đổi vai trò không bị đóng băng tại thời điểm kết nối. HTTP xác thực theo từng request.

## Bộ đăng ký transport {#the-transport-registry}

Các transport có thể cắm thêm (pluggable). **Mỗi instance `Netron` sở hữu bộ đăng ký riêng của mình** (`new TransportRegistry()` trong hàm tạo), tự động đăng ký `tcp`, `ws`/`websocket` và `unix`. Hãy thêm transport của riêng bạn bằng cách triển khai interface transport và đăng ký nó **trên instance**:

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

`registerTransportServer` ném ra lỗi `NotFound` nếu tên chưa được đăng ký trước đó, vì vậy hai lời gọi này phải theo đúng thứ tự.

Hãy đăng ký các transport tùy chỉnh trên từng instance Netron phục vụ chúng. Chính instance đó sở hữu bộ đăng ký transport của nó.

## Khả năng hỗ trợ transport trên các runtime {#cross-runtime-transport-availability}

| Runtime    | HTTP | WebSocket | TCP | Unix |
| ---------- | ---- | --------- | --- | ---- |
| Node       | ✓    | ✓         | ✓   | ✓    |
| Bun        | ✓    | ✓         | ✓   | ✓    |
| Deno       | ✓    | ✓         | ✓   | ✓    |
| Trình duyệt | ✓    | ✓         | —   | —    |

Một instance `Netron` mới khởi tạo đã có sẵn `tcp`, `ws`/`websocket` và `unix`.
**HTTP không bao giờ được tự động đăng ký** — hãy đăng ký nó trên instance trước khi
khởi chạy HTTP server:

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

Đối với trình duyệt, hãy sử dụng [Netron browser client](../../frontend/netron/browser.md).

## Lỗi HTTP và deadline {#http-failures-and-deadlines}

Titan và browser client giải mã các lỗi HTTP thông qua cùng một giao ước
`netron-protocol`. Các mã dạng số, chuỗi thập phân và ký hiệu dùng chung
giữ nguyên phân loại của chúng trên các đường dẫn peer, kết nối trực tiếp và gợi ý theo từng yêu cầu.
Các ký hiệu ứng dụng không xác định vẫn nằm trong `details.errorCode`, với trạng thái lỗi HTTP
làm phân loại. Các header yêu cầu, correlation và trace được bảo toàn sau khi giải mã.
Phản hồi từ chối 401/403 không được biến thành lỗi nội bộ hay sự cố có thể thử lại.

Deadline của một yêu cầu bao gồm cả việc đọc response header và tiêu thụ phần body. Mỗi
yêu cầu đồng thời có bộ điều khiển hủy (cancellation controller) riêng; việc đóng kết nối
sẽ hủy mọi yêu cầu đang chờ. Một yêu cầu hợp lệ được gửi qua `connection.send()`
sẽ truyền tiếp các lỗi transport và phản hồi từ chối từ phía xa tới bên gọi. Hết thời gian chờ (timeout) có nghĩa là
không nhận được xác nhận, chứ không phải là thao tác thay đổi trạng thái từ xa đã được hoàn tác.

## Các mẫu thiết kế cần tránh {#anti-patterns}

- **Gắn kết (bind) cả bốn transport theo mặc định.** Mỗi transport đang mở
  là một cổng mạng và một bề mặt tấn công. Chỉ bind những gì thực sự cần thiết.
- **Dùng HTTP cho các luồng xử lý tần suất cao giữa các service.** Chi phí đóng khung trên mỗi lời gọi
  sẽ chiếm phần lớn. Hãy dùng TCP hoặc WS bên trong cluster.
- **Dùng WebSocket cho các client có vòng đời ngắn.** Một client ngắn hạn
  kết nối, thực hiện một lời gọi rồi ngắt kết nối sẽ phải trả chi phí thiết lập kết nối
  lặp đi lặp lại. HTTP đơn giản hơn nhiều.
- **Giữ nguyên giới hạn gói tin mặc định 16 MiB.** Hãy điều chỉnh kích thước
  `maxPacketSize` (và `maxRequestSize` của HTTP) xuống đúng mức mà
  giao ước của bạn thực sự cần — điều này giúp phòng vệ trước tình trạng khuếch đại bộ nhớ ngoài ý muốn
  trên các transport có peer không đáng tin cậy.
