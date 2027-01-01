---
sidebar_position: 2
id: "vi/titan/netron/transports"
slug: "/vi/docs/titan/netron/transports"
title: "Giao thức truyền tải"
description: "HTTP, WebSocket, TCP, Unix — cách lựa chọn và cách cấu hình."
locale: "vi"
canonicalId: "titan/netron/transports"
canonicalSha256: "20c1e87cf940b905"
---

# Giao thức truyền tải {#transports}

Transport là giao thức truyền dữ liệu (wire protocol) mà Netron sử dụng. Có bốn loại được tích hợp sẵn; mỗi loại đều theo cơ chế opt-in (chỉ bật khi cấu hình). Cùng một lớp `@Service` có thể truy cập được qua bất kỳ transport nào bạn đã bind, với cùng quy ước gọi và cùng middleware stack.

## Bốn loại transport {#the-four-transports}

| Transport  | Phù hợp nhất cho                                    | Độ trễ    | Thông lượng | Streaming |
| ---------- | --------------------------------------------------- | --------- | ----------- | --------- |
| HTTP       | Trình duyệt, tích hợp REST, môi trường reverse-proxy | Trung bình | Thấp–trung bình | Không     |
| WebSocket  | Subscription trên trình duyệt, phiên client duy trì kết nối | Thấp      | Cao         | Có        |
| TCP        | Giao tiếp service-to-service bên trong cluster      | Thấp nhất | Cao nhất    | Có        |
| Unix       | Sidecar, CLI ↔ daemon, IPC cục bộ ít chi phí phụ trội | Thấp nhất | Cao nhất    | Có        |

## Cấu hình transport {#configuring-transports}

Đăng ký các transport trên instance `Netron` của ứng dụng **trước khi khởi động**. `registerTransportServer` lưu trữ cấu hình server; `app.start()` sẽ khởi chạy các listener đã đăng ký:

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

`registerTransportServer(name, { name, options })` nhận vào một khóa transport, một nhãn server và một đối tượng `options` (`{ host?, port?, path?, … }`). Chỉ những transport bạn khởi chạy mới được bind. Một service đã publish không bị hạn chế có thể truy cập qua mọi transport đã bind. Để giới hạn bề mặt gọi từ xa (remote surface), hãy khai báo ở cấp service hoặc thành viên:

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

Bề mặt hiệu lực là phần giao giữa các giới hạn ở cấp service và cấp thành viên. Việc bỏ qua `transports` không thêm bất kỳ giới hạn nào; `[]` từ chối mọi transport từ xa. `ws` được chuẩn hóa thành `websocket`. Các transport tùy chỉnh sử dụng `name` của phần cài đặt (implementation) thay vì nhãn của listener. Các khai báo không hợp lệ sẽ báo lỗi trong quá trình publish. Những giới hạn này không tự khởi chạy listener và cũng không thay thế cho xác thực hay phân quyền.

Server là bên xác định transport đầu vào (ingress transport). Header của request hoặc tham số RPC không thể tự chọn danh tính transport khác. Các lời gọi và batch HTTP, các lời gọi phương thức liên tục (persistent) và thao tác thuộc tính đều thực thi cùng một ranh giới này. Discovery, OpenAPI và các interface service lồng nhau được trả về đều hiển thị bề mặt tương ứng; việc gọi theo tên service hoặc definition ID đã biết cũng không thể vượt qua giới hạn này. Các lời gọi tin cậy trong cùng tiến trình (in-process) vẫn là thao tác cục bộ.

Nếu việc khám phá interface bị từ chối bởi giới hạn transport, client sẽ nhận được phản hồi không tìm thấy service giống như đối với một service không tồn tại. Server sẽ ghi log cảnh báo kèm theo service được yêu cầu, peer ID và transport đầu vào thực tế, giúp người vận hành phân biệt được route bị từ chối với publication bị thiếu mà không làm lộ service riêng tư cho bên gọi.

Các definition được chuyển tiếp (forwarded) có thể mang theo giới hạn transport tùy chọn. Gateway không thể nới rộng chúng; các definition từ các publisher cũ hơn không có các trường này vẫn không bị giới hạn theo transport. Việc chuyển tiếp từ xa cũng yêu cầu một [ACL của gateway](./authentication.md#forwarding-through-a-gateway) được khai báo tường minh.

## Khi nào nên chọn loại nào {#when-to-choose-what}

### HTTP {#http}

Chọn HTTP khi:

- Trình duyệt gọi trực tiếp đến service của bạn. (Chỉ dùng WebSocket nếu bạn cần streaming hoặc các phiên kết nối dài hạn.)
- Có reverse proxy nằm giữa client và server (NGINX, Cloud Load Balancer, K8s Ingress). HTTP/1.1 đi qua các lớp này mà không cần cấu hình đặc biệt.
- Bạn muốn các endpoint có thể debug dễ dàng bằng curl.

Chi phí: chi phí đóng khung (framing) HTTP trên mỗi lời gọi (~50–200 µs). Không đáng kể với lưu lượng do người dùng thao tác, nhưng đáng lưu ý với các đường dẫn nóng (hot path) giao tiếp service-to-service. Trên Node.js, `HttpNativeServer` gắn một `AbortController` vào `res.once('close', ...)` (kết thúc bộ giới hạn tốc độ với mã trạng thái `499` nếu client ngắt kết nối trong lúc đang đọc body), tái sử dụng các instance `Request` không có body mà không cần clone, và ghi trực tiếp các phản hồi HTTP `200` `application/json` `/netron/invoke` kích thước nhỏ (`<= 4096` ký tự, không có `content-encoding`) vào `ServerResponse` kèm cơ chế xả backpressure thay vì bọc chúng trong một Web `ReadableStream`.

### WebSocket {#websocket}

Chọn WebSocket khi:

- Bạn cần server-push (subscription, sự kiện dài hạn).
- Bạn cần phiên kết nối bền vững (thiết lập xác thực một lần cho mỗi kết nối, tái sử dụng qua nhiều lời gọi).
- Bạn muốn chi phí trên mỗi lời gọi từ trình duyệt ở mức thấp.

Chi phí: trạng thái kết nối trên server. WebSocket có trạng thái (stateful); áp dụng giới hạn số kết nối trên mỗi pod.

### TCP {#tcp}

Chọn TCP khi:

- Giao tiếp server-to-server bên trong cluster, phía sau một mạng riêng tư.
- Bạn cần độ trễ thấp nhất có thể.
- Bạn không cần reverse proxy (TCP không đi qua được hầu hết các proxy chỉ hỗ trợ HTTP).

Chi phí: một kết nối TCP bền vững cho mỗi cặp peer. Các lời gọi RPC được ghép kênh (multiplex) trên kết nối đó; không cần thêm connection pool.

### Unix socket {#unix-sockets}

Chọn Unix khi:

- Hai tiến trình trên cùng một host cần giao tiếp với nhau (mô hình sidecar, CLI ↔ daemon).
- Bạn muốn kiểm soát truy cập ở mức hệ điều hành thông qua quyền trên hệ thống tệp.
- Bạn muốn hoàn toàn không có chi phí TCP/TLS.

Hạn chế: chỉ hoạt động trên cùng một host. CLI của Omnitron sử dụng Unix socket để giao tiếp với các supervisor cục bộ.

## Tùy chọn transport — chung {#transport-options--common}

Tất cả các transport đều kế thừa một lớp cơ sở `TransportOptions` dùng chung (`netron/transport/types.ts`). Các trường được sử dụng nhiều nhất:

| Tùy chọn            | Mặc định               | Tác dụng                                        |
| ------------------- | ---------------------- | ----------------------------------------------- |
| `port` / `path`     | —                      | Nơi lắng nghe (thiết lập qua `options` của server) |
| `host`              | `'0.0.0.0'` (TCP/WS), `'localhost'` (HTTP) | Interface để bind             |
| `maxPacketSize`     | `16 * 1024 * 1024` (16 MiB) | Ngưỡng trần cứng cho một gói tin đến, được kiểm tra trước khi giải mã |
| `connectTimeout`    | `10_000`               | Thời hạn thiết lập transport và chào hỏi peer (greeting), trên cả client và server |
| `requestTimeout`    | `5_000` (cơ sở); `30_000` trên `HttpNativeServer` (`0` để tắt) | Timeout cho từng request |
| `streamTimeout`     | `30_000`               | Timeout khi stream nhàn rỗi                    |
| `keepAlive`         | `{ enabled?, interval?, timeout? }` | Đối tượng cấu hình keepalive       |
| `compression`       | `false`                | Bật nén thông điệp                              |

Các tùy chọn riêng của từng transport được xếp chồng lên trên:

- **WebSocket** — `maxPayload`, `perMessageDeflate`, `handshakeTimeout`, `protocols`, `pathPrefix`.
- **TCP** — `noDelay` (tắt thuật toán Nagle), `keepAliveDelay`, `allowHalfOpen`.
- **HTTP** — `cors`, `maxRequestSize` (ví dụ `'10mb'`), `keepAliveTimeout`, `customRoutes`, `maxAsyncGeneratorItems`, `pathPrefix`.

**Không** có các tùy chọn hợp nhất kiểu `maxPayloadBytes` / `keepAliveMs` / `connectionTimeoutMs` — những tên đó không tồn tại; hãy sử dụng đúng các tên thực tế ở trên.

## Dùng chung ngân sách request giữa HTTP và WebSocket {#share-a-request-budget-across-http-and-websocket}

Tạo một bộ giới hạn (limiter) cho mỗi tiến trình và truyền cùng đối tượng đó vào các listener phục vụ chung các client. Mỗi khóa client có một cửa sổ cố định (fixed window) dùng chung trên cả hai transport. Bộ giới hạn cũng có một cửa sổ cố định áp dụng cho tất cả client. Mỗi cửa sổ bắt đầu tính từ request đầu tiên được chấp nhận và đặt lại sau `windowMs`.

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

HTTP đặt trước một đơn vị (unit) trước khi đọc body. Một batch gồm N lời gọi yêu cầu thêm N−1 đơn vị nữa trước khi handler đầu tiên chạy. Nếu batch vượt quá hạn mức còn lại, request đầu vào vẫn bị tính vào hạn mức và không có handler nào được chạy. Việc mở một WebSocket và khởi tạo một lời gọi hoặc tác vụ đều tiêu tốn một đơn vị cho mỗi hành động. Các phản hồi cho những request đang được xử lý vẫn có thể hoàn tất khi cửa sổ đã đầy.

Khóa mặc định là địa chỉ socket từ xa. Chỉ bật `trustProxy` trên một listener chỉ có thể truy cập độc quyền thông qua proxy tin cậy đã ghi đè các header chuyển tiếp trên cả các request thông thường và request upgrade. Một request HTTP hoặc upgrade bị hết hạn mức sẽ nhận mã `429` và header `Retry-After` tính bằng giây (được `HttpClient` phân tích thành `retryAfterMs` mà không phát hành lần gửi thứ hai; chính sách mặc định của `RetryManager` dùng chung yêu cầu `idempotent: true` trước khi tự động thử lại HTTP `429`, vì một handler có thể trả về `429` sau khi đã ghi dữ liệu). Khi cả cửa sổ theo từng client và cửa sổ toàn cục đều cạn kiệt đồng thời, bộ giới hạn sẽ tính lượt từ chối một lần vào `clientRefusals` mà không trừ vào ngân sách nào, báo cáo `limit: maxRequests`, và tính `resetAt = Math.max(client.resetAt, global.resetAt)` để `retryAfter` bao phủ cả hai cửa sổ.

Gọi `requestLimiter.getStats()` để kiểm tra tổng số liệu tiếp nhận trực tiếp trong `totals`: `{ admitted, refunded, clientRefusals, globalRefusals }` (đếm số đơn vị chi phí đã tiếp nhận/hoàn lại và số lượt từ chối kể từ khi khởi tạo hoặc từ lần `destroy()` gần nhất, thao tác này đặt lại cả bốn bộ đếm về `0`). Trên một kết nối WebSocket đã thiết lập, bên gọi sẽ nhận được lỗi giới hạn tốc độ của Netron. Một stream không thể gửi frame tiếp theo, hoặc một peer vẫn tiếp tục gửi trong khi lượt từ chối của nó đang chờ xử lý, sẽ bị đóng với mã WebSocket 1013. Hãy xử lý việc đóng kết nối đó bằng cơ chế kết nối lại có độ trễ tăng dần có giới hạn (bounded reconnect backoff). Một khóa nằm trong `whitelist` tùy chọn sẽ bỏ qua cả hai ngưỡng trần. Các tiến trình daemon riêng biệt duy trì các cửa sổ độc lập. Việc phân quyền phương thức vẫn được áp dụng sau bước tiếp nhận ở tầng transport.

## Giới hạn kết nối và vòng đời {#connection-limits-and-lifecycle}

`Netron` áp đặt `maxTotalConnections` (mặc định **100**) và `maxConnectionsPerPeer` (mặc định **10**) thông qua một trình quản lý kết nối duy nhất. Các lời chào hỏi (greeting) đang chờ xử lý cũng chiếm dung lượng. Các handle peer HTTP hướng ra (outbound) cũng được tính; các request HTTP hướng vào sử dụng giới hạn middleware của transport tương ứng. Hãy cấu hình các giới hạn dựa trên mức đồng thời đỉnh đã đo đạc trước khi nâng cấp từ bản dựng cũ vốn chỉ phát ra cảnh báo cho các thiết lập này.

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` báo cáo số kết nối thực tế, số lượng theo từng peer và tổng số byte của transport. Các slot được giải phóng khi ngắt kết nối, bắt tay bị từ chối và khi tắt (shutdown), bao gồm cả các client không bao giờ khởi chạy server lắng nghe.

Peer ID là một danh tính định tuyến (routing identity), **không phải xác thực**. Các lời chào hỏi đến không thể thay thế một danh tính đang kết nối sẵn. Hãy sử dụng một instance `Netron` riêng cho mỗi thực thể đã xác thực chạy đồng thời; ngắt kết nối cũ trước khi tái sử dụng danh tính của nó trên cùng một server. ID được giới hạn tối đa 256 ký tự và không chứa khoảng trắng hay ký tự điều khiển. Một lời chào hỏi phải nằm gọn trong 4096 byte và hoàn tất trong phạm vi `connectTimeout`.

Netron đảm nhận việc kết nối lại (reconnect) cùng với quá trình bắt tay peer. Cơ chế kết nối lại ở tầng transport thô bị tắt đối với các socket do nó quản lý, giúp ngăn chặn các vòng lặp khôi phục cạnh tranh nhau. Việc dừng Netron sẽ hủy các lần bắt tay và kết nối lại đang chờ; các kết quả đến muộn sẽ bị đóng.

Quá trình khởi động chỉ thành công khi mọi transport server đã cấu hình đều khả dụng và đã khởi chạy. Nếu bất kỳ listener nào thất bại, Netron sẽ đợi các factory khác hoàn tất, sau đó đóng toàn bộ các listener và kết nối đã tạo thông qua cùng đường dẫn dọn dẹp như `stop()`. Một factory hoàn tất muộn không thể để sót lại một socket sau khi khởi động thất bại. Trạng thái sẵn sàng của WebSocket chờ listener gốc (native), bao gồm cả việc phân giải host và một HTTP server bên ngoài. Lỗi bind sẽ từ chối quá trình khởi động thay vì trả về một adapter sẵn sàng. Port `0`, trong options hoặc trong địa chỉ `ws://host:0`, yêu cầu hệ điều hành cấp một port trống; nó không bao giờ chọn port mặc định của giao thức.
Lệnh `stop()` gọi đồng thời sẽ tham gia vào vòng đời dọn dẹp đó; một lệnh `start()` hoặc `connect()` mới sẽ bị từ chối trong khi quá trình dọn dẹp đang diễn ra. Cấu hình vẫn được giữ nguyên để có thể thử lại.

Lỗi đóng (close failure) sẽ được báo cáo thay vì coi là một lần dừng sạch sẽ. Các tài nguyên khác vẫn được giải phóng; các listener bị lỗi vẫn được giữ lại trạng thái đăng ký để `stop()` có thể thử lại. `start()` không thể báo trạng thái sẵn sàng đè lên một listener còn sót lại do dọn dẹp chưa hoàn tất. Hãy kiểm tra lỗi khởi động ban đầu và mọi lỗi dọn dẹp trước khi thử lại.

Các kết nối RPC bền vững được giữ thuê (leased) cho đến khi ngắt kết nối. Kích thước pool, dọn dẹp nhàn rỗi và các tùy chọn heartbeat của pool chỉ áp dụng cho các kết nối dự phòng chưa được thuê được quản lý trực tiếp thông qua `connectionManager`; chúng không tạo thêm socket RPC nào và cũng không loại bỏ một peer bền vững đang nhàn rỗi. `ConnectionManager` hủy các lần kiểm tra sức khỏe (health probe) cũ khi checkout/acquire/error/close, tuần tự hóa các thao tác đóng transport (chờ các kết nối đang trong quá trình đóng hoàn tất trong `stop()`), kiểm tra lại các ứng viên nhàn rỗi sau sự kiện `connection:idle`, và cô lập ngoại lệ từ các listener. `BaseConnection` chuyển trực tiếp một gói tin nhị phân đã giải mã tới một listener duy nhất `BinaryTransportAdapter` → `RemotePeer` mà không cần mã hóa lại, đồng thời vẫn phát các sự kiện `'packet'` / `'message'` theo đúng thứ tự bất cứ khi nào có thêm listener được đăng ký. Cơ chế keepalive của transport tự đảm nhiệm trạng thái sống (liveness) của nó.

## TLS {#tls}

Các transport của Netron hiện chưa hỗ trợ tùy chọn TLS/`tls` tích hợp sẵn.
Hãy kết thúc TLS tại bộ cân bằng tải (load balancer), ingress hoặc reverse proxy
đặt phía trước tiến trình — HTTP và WebSocket đi qua các lớp này một cách suôn sẻ.
Đối với TCP giữa các máy chủ, hãy chạy qua mạng riêng hoặc đường hầm (tunnel).

Unix socket không cần mã hóa ở tầng truyền tải; việc kiểm soát truy cập dựa trên
quyền của hệ thống tệp.

## Cùng một dịch vụ, nhiều transport — điều gì thay đổi? {#same-service-multiple-transports--what-changes}

Không có gì thay đổi trong mã nguồn dịch vụ. Cùng logic điều phối, cùng chồng middleware,
cùng cơ chế ánh xạ lỗi. Transport hoàn toàn vô hình đối với phần thân của phương thức.

Một vài điểm khác biệt ở phía client:

- **Trình duyệt** chỉ có thể sử dụng HTTP và WebSocket.
- **Các phương thức truyền phát (streaming)** (trả về `AsyncIterable<T>`) yêu cầu WS, TCP
  hoặc Unix — HTTP không hỗ trợ truyền phát.
- **Trạng thái kết nối WS** được duy trì xuyên suốt các lần gọi. Thông tin xác thực ban đầu được
  kiểm tra lại trước mỗi lần gọi; việc thu hồi quyền và thay đổi vai trò không bị đóng băng
  tại thời điểm kết nối. HTTP xác thực theo từng yêu cầu.

## Bộ đăng ký transport {#the-transport-registry}

Các transport có thể cắm thêm (pluggable). **Mỗi thực thể `Netron` sở hữu bộ đăng ký
riêng của nó** (`new TransportRegistry()` trong hàm khởi tạo), tự động
đăng ký `tcp`, `ws`/`websocket` và `unix`. Bạn có thể tự thêm transport bằng cách
triển khai giao diện transport và đăng ký nó **trên thực thể**:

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

`registerTransportServer` sẽ ném lỗi `NotFound` nếu tên chưa được
đăng ký trước đó, vì vậy thứ tự của hai lời gọi này là bắt buộc.

Hãy đăng ký các transport tùy chỉnh trên từng thực thể Netron phục vụ chúng. Thực thể đó sở hữu bộ đăng ký transport của riêng mình.

## Khả năng hỗ trợ transport trên các runtime {#cross-runtime-transport-availability}

| Runtime    | HTTP | WebSocket | TCP | Unix |
| ---------- | ---- | --------- | --- | ---- |
| Node       | ✓    | ✓         | ✓   | ✓    |
| Bun        | ✓    | ✓         | ✓   | ✓    |
| Deno       | ✓    | ✓         | ✓   | ✓    |
| Trình duyệt | ✓    | ✓         | —   | —    |

Một thực thể `Netron` mới khởi tạo đã có sẵn `tcp`, `ws`/`websocket` và `unix`.
**HTTP không bao giờ được tự động đăng ký** — hãy đăng ký nó trên thực thể trước khi
khởi chạy máy chủ HTTP:

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

Đối với trình duyệt, hãy sử dụng [client Netron cho trình duyệt](../../frontend/netron/browser.md).

## Lỗi HTTP và thời hạn xử lý {#http-failures-and-deadlines}

Titan và client trình duyệt giải mã các lỗi HTTP thông qua cùng một
hợp đồng `netron-protocol`. Các mã dạng số, chuỗi thập phân và mã biểu tượng dùng chung
vẫn giữ nguyên danh mục (category) trên các đường dẫn peer, kết nối trực tiếp và gợi ý theo từng yêu cầu.
Các biểu tượng ứng dụng không xác định được giữ lại trong `details.errorCode`, với trạng thái lỗi HTTP
làm danh mục. Các header của yêu cầu, tương quan (correlation) và truy vết (trace) được bảo toàn sau khi giải mã.
Phản hồi từ chối 401/403 không được phép biến thành lỗi nội bộ hoặc sự cố có thể thử lại.

Thời hạn của một yêu cầu (request deadline) bao phủ cả việc nhận header phản hồi lẫn đọc toàn bộ nội dung body. Trên
máy chủ HTTP, thời hạn thực thi hiệu lực là giá trị dương nhỏ hơn giữa
`requestTimeout` và `hints.timeout` của bên gọi (giới hạn tối đa `2_147_483_647` ms;
`requestTimeout: 0` sẽ tắt giới hạn của máy chủ trong khi giá trị gợi ý dương từ bên gọi vẫn
có hiệu lực). Các mục trong lô tuần tự (sequential batch) đều đo thời hạn từ lúc bắt đầu lô và
giữ nguyên thứ tự trong khi mục trước đó bị quá thời hạn đang dọn dẹp thoát ra. Cả lời gọi luồng nhanh (fast-path) lẫn
qua middleware đều cung cấp `signal` (`AbortSignal`) và `deadline` (theo đồng hồ
`performance.now()` cục bộ) trên `getCurrentInvocationContext()` và
`NetronMiddlewareContext`, kiểm tra trạng thái hủy xung quanh middleware, handler và
các lần yield của async-generator; các handler bị ngắt vẫn tiếp tục được theo dõi trong `finishing` để
`HttpServer.drain()` chờ chúng hoàn tất (tối đa đến hết thời gian chờ xả kết nối - drain timeout). Các client HTTP của Netron trên Node
(`HttpTransportClient`, `HttpConnection`, `HttpRemotePeer`) tự động kế thừa
`signal`/`deadline` của lời gọi cha, chỉ truyền phần thời gian tương đối còn lại của `hints.timeout` qua mạng, và áp dụng `redirect: 'error'`
đối với các yêu cầu POST `/netron/invoke`. Mỗi
yêu cầu đồng thời có bộ điều khiển hủy riêng; việc đóng kết nối
sẽ hủy mọi yêu cầu đang chờ xử lý. Một yêu cầu hợp lệ được gửi qua `connection.send()`
sẽ truyền lỗi transport và các phản hồi từ chối từ xa về lại cho bên gọi. Hết thời gian chờ (timeout) có nghĩa là
không nhận được xác nhận, chứ không có nghĩa là thao tác thay đổi dữ liệu ở phía xa đã được hoàn tác.

## Các mẫu thiết kế nên tránh {#anti-patterns}

- **Gắn kết mặc định cả bốn transport.** Mỗi transport được mở
  là một cổng mạng và một bề mặt tấn công. Chỉ gắn kết những gì thực sự cần thiết.
- **Dùng HTTP cho các luồng giao tiếp mật độ cao giữa các dịch vụ.** Chi phí đóng gói khung dữ liệu (framing) trên mỗi lần gọi
  sẽ chiếm phần lớn tài nguyên. Hãy sử dụng TCP hoặc WS trong nội bộ cụm.
- **Dùng WebSocket cho các client ngắn hạn.** Một client ngắn hạn
  kết nối, thực hiện một lần gọi rồi ngắt kết nối sẽ phải trả chi phí thiết lập kết nối
  lặp đi lặp lại. HTTP đơn giản hơn nhiều.
- **Giữ nguyên trần kích thước gói tin ở mức mặc định 16 MiB.** Hãy thu nhỏ
  `maxPacketSize` (và `maxRequestSize` của HTTP) xuống đúng mức mà
  hợp đồng dữ liệu của bạn thực sự cần — điều này giúp phòng chống tình trạng khuếch đại bộ nhớ ngoài ý muốn trên các transport giao tiếp với peer không đáng tin cậy.
