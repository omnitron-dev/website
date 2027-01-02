---
sidebar_position: 2
id: "vi/titan/netron/transports"
slug: "/vi/docs/titan/netron/transports"
title: "Giao thức truyền tải"
description: "HTTP, WebSocket, TCP, Unix — cách lựa chọn và cách cấu hình."
locale: "vi"
canonicalId: "titan/netron/transports"
canonicalSha256: "fda5b2ac3cad52a5"
---

# Giao thức truyền tải {#transports}

Giao thức truyền tải (transport) là giao thức truyền thông trên mạng mà Netron sử dụng. Có bốn loại được tích hợp sẵn; mỗi loại đều cần bật chủ động (opt-in). Cùng một lớp `@Service` có thể được truy cập qua bất kỳ giao thức truyền tải nào bạn gắn kết, với cùng quy ước gọi, ủy quyền thực thi và ánh xạ lỗi (HTTP còn chạy thêm `MiddlewarePipeline`).

## Bốn giao thức truyền tải {#the-four-transports}

| Giao thức | Phù hợp nhất cho                                              | Độ trễ    | Thông lượng     | Streaming |
| --------- | ------------------------------------------------------------- | --------- | --------------- | --------- |
| HTTP      | Trình duyệt, tích hợp REST, môi trường reverse-proxy          | Trung bình | Thấp–trung bình | Không     |
| WebSocket | Đăng ký nhận dữ liệu từ trình duyệt, phiên client duy trì dài | Thấp      | Cao             | Có        |
| TCP       | Giao tiếp giữa các dịch vụ bên trong một cluster              | Thấp nhất | Cao nhất        | Có        |
| Unix      | Sidecar, CLI ↔ daemon, IPC cục bộ chi phí thấp                | Thấp nhất | Cao nhất        | Có        |

## Cấu hình giao thức truyền tải {#configuring-transports}

Đăng ký các giao thức truyền tải trên instance `Netron` của ứng dụng **trước khi khởi động**. `registerTransportServer` lưu trữ cấu hình máy chủ; `app.start()` khởi chạy các listener đã đăng ký:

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

`registerTransportServer(name, { name, options })` nhận một khóa giao thức truyền tải, một nhãn máy chủ và một đối tượng `options` (`{ host?, port?, path?, … }`). Chỉ các giao thức bạn khởi chạy mới được gắn kết. Một dịch vụ được xuất bản không giới hạn có thể được truy cập qua mọi giao thức đã gắn kết. Hãy giới hạn bề mặt truy cập từ xa của dịch vụ tại phần khai báo dịch vụ hoặc thành phần:

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

Bề mặt hiệu lực là phần giao giữa các giới hạn ở cấp dịch vụ và cấp thành phần. Bỏ qua `transports` sẽ không thêm giới hạn nào; `[]` từ chối mọi giao thức truyền tải từ xa. `ws` được chuẩn hóa thành `websocket`. Các giao thức truyền tải tùy chỉnh sử dụng `name` của phần triển khai chứ không phải nhãn của listener. Các khai báo không hợp lệ sẽ thất bại trong quá trình xuất bản. Các giới hạn không tự khởi chạy listener và cũng không thay thế xác thực hay phân quyền.

Máy chủ xác định giao thức truyền tải đầu vào. Một header yêu cầu hoặc tham số RPC không thể chọn danh tính giao thức truyền tải khác. Các lời gọi và batch HTTP, các lời gọi phương thức duy trì kết nối và các thao tác thuộc tính đều thực thi cùng một ranh giới này. Khám phá dịch vụ, OpenAPI và các giao diện dịch vụ lồng nhau được trả về đều hiển thị bề mặt tương ứng; việc gọi trực tiếp một tên dịch vụ hoặc ID định nghĩa đã biết cũng không thể vượt qua giới hạn này. Các lời gọi tin cậy trong cùng tiến trình vẫn là các thao tác cục bộ.

Nếu việc khám phá giao diện bị từ chối bởi giới hạn giao thức truyền tải, client sẽ nhận được cùng phản hồi không tìm thấy dịch vụ như đối với một dịch vụ không tồn tại. Máy chủ ghi log cảnh báo kèm dịch vụ được yêu cầu, ID của peer và giao thức truyền tải đầu vào thực tế, giúp người vận hành phân biệt được tuyến bị từ chối với bản xuất bản bị thiếu mà không làm lộ dịch vụ riêng tư cho bên gọi.

Các định nghĩa được chuyển tiếp mang theo các giới hạn giao thức truyền tải tùy chọn. Một gateway không thể mở rộng chúng; các định nghĩa từ các publisher cũ hơn không có các trường này vẫn không bị giới hạn theo giao thức truyền tải. Việc chuyển tiếp từ xa cũng yêu cầu một [ACL của gateway](./authentication.md#forwarding-through-a-gateway) tường minh.

## Khi nào chọn giao thức nào {#when-to-choose-what}

### HTTP {#http}

Chọn HTTP khi:

- Trình duyệt gọi trực tiếp dịch vụ của bạn. (Chỉ dùng WebSocket nếu bạn cần streaming hoặc các phiên kết nối dài hạn.)
- Có một reverse proxy nằm giữa client và máy chủ (NGINX, Cloud Load Balancer, K8s Ingress). HTTP/1.1 đi qua các thành phần này mà không cần cấu hình đặc biệt.
- Bạn muốn các endpoint có thể gỡ lỗi bằng curl.

Chi phí: chi phí đóng gói HTTP trên mỗi lời gọi (~50–200 µs). Không đáng kể đối với lưu lượng do con người tạo ra; đáng kể đối với các luồng nóng giao tiếp giữa các dịch vụ. Trên Node.js, `HttpNativeServer` gắn một `AbortController` vào `res.once('close', ...)` (chốt bộ giới hạn tốc độ với mã trạng thái `499` nếu client ngắt kết nối khi đang đọc body), tái sử dụng các instance `Request` không có body mà không sao chép, và ghi trực tiếp các phản hồi HTTP `200` `application/json` `/netron/invoke` nhỏ (`<= 4096` ký tự, không có `content-encoding`) vào `ServerResponse` kèm cơ chế xả backpressure thay vì bọc chúng trong một Web `ReadableStream`.

### WebSocket {#websocket}

Chọn WebSocket khi:

- Bạn cần server-push (subscription, sự kiện dài hạn).
- Bạn cần các phiên kết nối duy trì lâu dài (thiết lập xác thực một lần trên mỗi kết nối, tái sử dụng qua nhiều lời gọi).
- Bạn muốn chi phí trên mỗi lời gọi từ trình duyệt ở mức thấp.

Chi phí: trạng thái kết nối trên máy chủ. WebSocket có trạng thái; giới hạn số kết nối trên mỗi pod sẽ được áp dụng.

### TCP {#tcp}

Chọn TCP khi:

- Giao tiếp giữa các máy chủ bên trong một cluster, phía sau mạng riêng.
- Bạn cần độ trễ thấp nhất có thể.
- Bạn không cần reverse proxy (TCP không đi qua hầu hết các proxy chỉ hỗ trợ HTTP).

Chi phí: một kết nối TCP duy trì cho mỗi cặp peer. Các lời gọi RPC được ghép kênh trên kết nối đó; không cần thêm connection pool.

### Unix sockets {#unix-sockets}

Chọn Unix khi:

- Hai tiến trình trên cùng một máy chủ cần giao tiếp với nhau (mô hình sidecar, CLI ↔ daemon).
- Bạn muốn kiểm soát truy cập ở mức hệ điều hành thông qua quyền trên hệ thống tệp.
- Bạn muốn loại bỏ hoàn toàn chi phí TCP/TLS.

Giới hạn: chỉ hoạt động trên cùng một máy chủ. Omnitron CLI sử dụng Unix socket để giao tiếp với các supervisor cục bộ.

## Tùy chọn giao thức truyền tải — chung {#transport-options--common}

Tất cả các giao thức truyền tải đều kế thừa lớp cơ sở `TransportOptions` dùng chung (`netron/transport/types.ts`). Các trường thường dùng nhất:

| Tùy chọn         | Mặc định                                                         | Tác dụng                                                                                                                           |
| ---------------- | ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `port` / `path`  | —                                                                | Địa chỉ lắng nghe (thiết lập qua `options` của máy chủ)                                                                           |
| `host`           | `'0.0.0.0'` (TCP/WS), `'localhost'` (HTTP)                       | Giao diện mạng để gắn kết                                                                                                          |
| `maxPacketSize`  | `16 * 1024 * 1024` (16 MiB)                                      | Mức trần cứng cho một gói tin đến, được kiểm tra trước khi giải mã                                                                 |
| `connectTimeout` | `10_000`                                                         | Thời hạn thiết lập truyền tải và bắt tay peer, trên cả client và server                                                            |
| `requestTimeout` | `5_000` (cơ sở); `30_000` trên `HttpNativeServer` (`0` để tắt)   | Thời gian chờ trên mỗi yêu cầu                                                                                                     |
| `streamTimeout`  | `60_000` (trên `NetronOptions`)                                  | Thời gian chờ luồng nhàn rỗi (`NetronReadableStream` đọc `NetronOptions.streamTimeout`, không phải `TransportOptions` từng giao thức) |
| `keepAlive`      | `{ enabled?, interval?, timeout? }`                              | Đối tượng cấu hình keepalive                                                                                                       |
| `compression`    | `false`                                                          | Bật nén thông điệp                                                                                                                 |

Các tùy chọn riêng theo từng giao thức truyền tải được xếp chồng lên trên:

- **WebSocket** — `maxPayload`, `perMessageDeflate`, `handshakeTimeout`, `protocols`, `pathPrefix`.
- **TCP** — `noDelay` (tắt Nagle), `keepAliveDelay`, `allowHalfOpen`.
- **HTTP** — `cors`, `maxRequestSize` (ví dụ `'10mb'`), `keepAliveTimeout`, `customRoutes`, `maxAsyncGeneratorItems`, `pathPrefix`.

**Không** có tùy chọn thống nhất nào tên là `maxPayloadBytes` / `keepAliveMs` / `connectionTimeoutMs` — các tên đó không tồn tại; hãy dùng đúng các tên thật ở trên.

## Chia sẻ hạn mức yêu cầu giữa HTTP và WebSocket {#share-a-request-budget-across-http-and-websocket}

Tạo một bộ giới hạn cho mỗi tiến trình và truyền cùng một đối tượng đó tới các listener phục vụ cùng nhóm client. Một khóa client dùng chung một cửa sổ cố định trên cả hai giao thức truyền tải. Bộ giới hạn cũng có một cửa sổ cố định cho toàn bộ client. Mỗi cửa sổ bắt đầu tính từ yêu cầu được chấp nhận đầu tiên và đặt lại sau `windowMs`.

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

HTTP giữ chỗ một đơn vị trước khi đọc body. Một batch gồm N lời gọi yêu cầu thêm N−1 đơn vị nữa trước khi handler đầu tiên chạy. Nếu batch vượt quá hạn mức còn lại, yêu cầu đầu vào vẫn bị tính và không có handler nào được chạy. Mở một WebSocket và khởi tạo một lời gọi hoặc tác vụ đều tiêu tốn một đơn vị cho mỗi thao tác. Phản hồi cho các yêu cầu đang xử lý dở vẫn có thể hoàn tất khi cửa sổ đã đầy.

Khóa mặc định là địa chỉ socket từ xa. Chỉ bật `trustProxy` trên một listener chỉ có thể truy cập độc quyền qua một proxy tin cậy có ghi đè các header chuyển tiếp trên các yêu cầu thông thường và yêu cầu upgrade. Một yêu cầu HTTP hoặc upgrade vượt hạn mức sẽ nhận mã `429` và `Retry-After` tính bằng giây (được `HttpClient` phân tích thành `retryAfterMs` mà không gửi lần điều phối thứ hai; chính sách mặc định của `RetryManager` dùng chung yêu cầu `idempotent: true` trước khi tự động thử lại HTTP `429`, vì một handler có thể trả về `429` sau khi đã ghi dữ liệu). Khi cả cửa sổ theo client và cửa sổ toàn cục cùng cạn kiệt đồng thời, bộ giới hạn đếm lượt từ chối một lần dưới `clientRefusals` mà không trừ vào hạn mức nào, báo cáo `limit: maxRequests` và tính `resetAt = Math.max(client.resetAt, global.resetAt)` để `retryAfter` bao phủ cả hai cửa sổ.

Gọi `requestLimiter.getStats()` để kiểm tra tổng số liệu tiếp nhận trực tiếp trong `totals`: `{ admitted, refunded, clientRefusals, globalRefusals }` (đếm số đơn vị chi phí đã tiếp nhận/hoàn trả và số lượt từ chối kể từ khi khởi tạo hoặc lần gọi `destroy()` gần nhất, thao tác này đặt lại cả bốn bộ đếm về `0`). Trên một WebSocket đã thiết lập, bên gọi sẽ nhận được lỗi giới hạn tốc độ của Netron. Một luồng không thể truyền khung hình tiếp theo, hoặc một peer vẫn tiếp tục gửi trong khi lệnh từ chối đang chờ xử lý, sẽ đóng kết nối với mã WebSocket 1013. Hãy xử lý việc đóng kết nối đó bằng cơ chế backoff kết nối lại có giới hạn. Một khóa nằm trong `whitelist` tùy chọn sẽ bỏ qua cả hai ngưỡng trần. Các tiến trình daemon riêng biệt duy trì các cửa sổ độc lập. Việc ủy quyền phương thức vẫn được áp dụng sau bước tiếp nhận ở tầng truyền tải.

## Giới hạn kết nối và vòng đời {#connection-limits-and-lifecycle}

`Netron` thực thi `maxTotalConnections` (mặc định **100**) và
`maxConnectionsPerPeer` (mặc định **10**) thông qua một trình quản lý kết nối duy nhất. Các lời chào đến đang chờ xử lý cũng chiếm dụng dung lượng. Các handle peer HTTP gửi đi cũng được tính;
các yêu cầu HTTP gửi đến sử dụng giới hạn middleware của tầng transport tương ứng. Hãy cấu hình giới hạn
dựa trên mức đồng thời cực đại đo được trước khi nâng cấp từ bản dựng cũ vốn chỉ phát cảnh báo với các thiết lập này.

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` báo cáo số kết nối thực tế, số lượng trên mỗi peer
và tổng số byte qua transport. Các slot được giải phóng khi ngắt kết nối, bắt tay bị từ chối
và tắt hệ thống, bao gồm cả các client không bao giờ khởi chạy máy chủ lắng nghe.

ID của peer là một danh tính định tuyến, **không phải xác thực**. Các lời chào đến không thể
thay thế một danh tính đã kết nối sẵn. Hãy sử dụng một thực thể `Netron` riêng cho mỗi
principal được xác thực đồng thời; ngắt kết nối cũ trước khi tái sử dụng
danh tính đó trên cùng một máy chủ. ID được giới hạn tối đa 256 ký tự và không chứa
khoảng trắng hay ký tự điều khiển. Một lời chào phải nằm gọn trong 4096 byte và hoàn tất trong khoảng thời gian
`connectTimeout`.

Netron quản lý việc kết nối lại cùng với quá trình bắt tay peer. Tính năng kết nối lại ở tầng transport thô
bị vô hiệu hóa đối với các socket do nó sở hữu, giúp ngăn ngừa các vòng lặp khôi phục xung đột lẫn nhau. Việc dừng
Netron sẽ hủy các quá trình bắt tay và kết nối lại đang chờ; các kết quả đến muộn sẽ bị đóng.

Quá trình khởi động chỉ thành công khi mọi transport máy chủ đã cấu hình đều khả dụng và đã
khởi chạy. Nếu bất kỳ listener nào thất bại, Netron sẽ đợi các factory khác hoàn tất,
sau đó đóng toàn bộ listener và kết nối đã tạo thông qua cùng một luồng dọn dẹp
như `stop()`. Một factory hoàn tất muộn không thể để sót socket sau một lần khởi động thất bại.
Trạng thái sẵn sàng của WebSocket sẽ đợi listener gốc, bao gồm cả việc phân giải host và
một máy chủ HTTP bên ngoài. Lỗi bind sẽ từ chối quá trình khởi động thay vì trả về một adapter
sẵn sàng. Cổng `0`, trong tùy chọn hoặc địa chỉ `ws://host:0`, yêu cầu hệ điều hành cấp một cổng
còn trống; nó không bao giờ chọn cổng mặc định của giao thức.
Các lệnh gọi `stop()` đồng thời sẽ tham gia vào vòng đời đó; một lệnh `start()` hoặc `connect()` mới sẽ bị từ chối
trong khi quá trình dọn dẹp đang chạy. Cấu hình vẫn được giữ nguyên để thử lại.

Lỗi khi đóng sẽ được báo cáo thay vì coi là một lần dừng sạch sẽ. Các tài nguyên khác
vẫn được giải phóng; các listener bị lỗi vẫn tiếp tục được đăng ký để `stop()` có thể thử lại.
`start()` không thể báo trạng thái sẵn sàng trên một listener còn sót lại do dọn dẹp chưa hoàn tất.
Hãy kiểm tra lỗi khởi động ban đầu và mọi lỗi dọn dẹp trước khi thử lại.

Các kết nối RPC bền vững giữ trạng thái được cấp phát (leased) cho đến khi ngắt kết nối. Các tùy chọn kích thước pool, dọn dẹp kết nối nhàn rỗi
và heartbeat của pool chỉ áp dụng cho các kết nối dự phòng chưa được cấp phát được quản lý trực tiếp
thông qua `connectionManager`; chúng không tạo thêm socket RPC hay loại bỏ
một peer bền vững đang ở trạng thái nhàn rỗi. `ConnectionManager` hủy các lượt thăm dò sức khỏe cũ
khi checkout/acquire/error/close, tuần tự hóa các thao tác đóng transport (đợi
các kết nối đang trong quá trình đóng trong `stop()`), kiểm tra lại các ứng viên nhàn rỗi sau sự kiện
`connection:idle`, và cô lập các ngoại lệ từ listener. `BaseConnection` chuyển trực tiếp một
gói tin nhị phân đã giải mã tới listener duy nhất `BinaryTransportAdapter` → `RemotePeer`
mà không cần mã hóa lại, đồng thời vẫn phân phối các sự kiện `'packet'` /
`'message'` theo đúng thứ tự bất cứ khi nào có thêm listener được đăng ký. Cơ chế keepalive của transport tự chịu trách nhiệm về tính sống còn của kết nối.

## TLS {#tls}

Các transport của Netron hiện chưa cung cấp tùy chọn TLS/`tls` tích hợp sẵn.
Hãy kết thúc TLS tại bộ cân bằng tải (load balancer), ingress hoặc reverse proxy
phía trước tiến trình — HTTP và WebSocket đi qua các thành phần này một cách suôn sẻ.
Đối với TCP giữa các host, hãy chạy qua mạng riêng hoặc đường hầm (tunnel).

Unix socket không cần mã hóa tầng transport; việc kiểm soát truy cập của chúng dựa vào
quyền trên hệ thống tệp.

## Cùng một dịch vụ, nhiều transport — điều gì thay đổi? {#same-service-multiple-transports--what-changes}

Không có gì thay đổi trong mã nguồn dịch vụ. Cùng logic điều phối, cùng cơ chế ủy quyền
lời gọi, và cùng ánh xạ lỗi (HTTP thực thi thêm
`MiddlewarePipeline`). Tầng transport hoàn toàn ẩn đối với phần thân phương thức.

Một vài khác biệt ở phía client:

- **Trình duyệt** chỉ có thể sử dụng HTTP và WebSocket.
- **Các phương thức streaming** (trả về `AsyncIterable<T>`) yêu cầu WS, TCP,
  hoặc Unix — HTTP không hỗ trợ stream.
- **Trạng thái kết nối WS** được duy trì xuyên suốt các lần gọi. Thông tin xác thực ban đầu được
  xác thực lại trước mỗi lần gọi; việc thu hồi quyền và thay đổi vai trò không bị đóng băng
  tại thời điểm kết nối. HTTP xác thực trên từng yêu cầu.

## Sổ đăng ký transport {#the-transport-registry}

Các transport có thể cắm vào linh hoạt. **Mỗi thực thể `Netron` sở hữu sổ đăng ký
riêng của mình** (`new TransportRegistry()` trong hàm khởi tạo), tự động
đăng ký `tcp`, `ws`/`websocket` và `unix`. Bạn có thể tự thêm transport của riêng mình bằng cách
triển khai giao diện transport và đăng ký nó **trên chính
thực thể đó**:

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

`registerTransportServer` ném ra `NotFound` trừ khi tên transport đã được
đăng ký trước đó, vì vậy thứ tự của hai lời gọi này là bắt buộc.

Hãy đăng ký các transport tùy chỉnh trên từng thực thể Netron phục vụ chúng. Thực thể đó sở hữu sổ đăng ký transport của riêng mình.

## Khả năng hỗ trợ transport trên các runtime {#cross-runtime-transport-availability}

| Runtime | HTTP | WebSocket | TCP | Unix |
| ------- | ---- | --------- | --- | ---- |
| Node    | ✓    | ✓         | ✓   | ✓    |
| Bun     | ✓    | ✓         | ✓   | ✓    |
| Deno    | ✓    | ✓         | ✓   | ✓    |
| Browser | ✓    | ✓         | —   | —    |

Một thực thể `Netron` mới tạo đã có sẵn `tcp`, `ws`/`websocket` và `unix`.
**HTTP không bao giờ được tự động đăng ký** — hãy đăng ký nó trên thực thể trước khi
khởi chạy máy chủ HTTP:

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

Đối với trình duyệt, hãy sử dụng [Netron browser client](../../frontend/netron/browser.md).

## Lỗi HTTP và thời hạn xử lý {#http-failures-and-deadlines}

Titan và browser client giải mã lỗi HTTP thông qua cùng một
hợp đồng `netron-protocol`. Các mã số, chuỗi thập phân và mã ký hiệu dùng chung
vẫn giữ nguyên phân loại của chúng trên các đường dẫn peer, kết nối trực tiếp và per-request-hint.
Các ký hiệu ứng dụng không xác định được giữ lại trong `details.errorCode`, với trạng thái lỗi HTTP
làm phân loại. Các header request, correlation và trace vẫn được bảo toàn sau khi giải mã.
Một phản hồi từ chối 401/403 không được phép biến thành lỗi nội bộ hoặc sự cố có thể thử lại.

Thời hạn của một yêu cầu bao gồm cả header phản hồi và việc tiêu thụ phần thân (body). Trên
máy chủ HTTP, thời hạn thực thi có hiệu lực là giá trị dương nhỏ hơn giữa
`requestTimeout` và `hints.timeout` của bên gọi (giới hạn tối đa `2_147_483_647` ms;
`requestTimeout: 0` tắt giới hạn của máy chủ trong khi các hint dương từ bên gọi vẫn
được áp dụng). Các mục trong batch tuần tự đều đo thời hạn tính từ lúc bắt đầu batch và
giữ nguyên thứ tự trong khi một mục trước đó hết thời gian đang thu hồi trạng thái. Cả lời gọi fast-path và
middleware đều cung cấp `signal` (`AbortSignal`) và `deadline` (đồng hồ cục bộ
`performance.now()`) trên `getCurrentInvocationContext()` và
`NetronMiddlewareContext`, kiểm tra trạng thái hủy xung quanh middleware, handler và
các lần `yield` của async-generator; các handler bị gián đoạn vẫn được theo dõi trong `finishing` để
`HttpServer.drain()` đợi chúng hoàn tất (tối đa đến thời gian chờ drain). Các HTTP client của Netron trên Node
(`HttpTransportClient`, `HttpConnection`, `HttpRemotePeer`) tự động kế thừa
`signal`/`deadline` của lời gọi cha, chỉ truyền phần `hints.timeout` tương đối còn lại
qua mạng, và bắt buộc `redirect: 'error'` đối với các yêu cầu POST `/netron/invoke`. Mỗi
yêu cầu đồng thời có bộ điều khiển hủy riêng; việc đóng kết nối
sẽ hủy mọi yêu cầu đang chờ. Một yêu cầu hợp lệ được gửi qua `connection.send()`
sẽ truyền lỗi transport và sự từ chối từ xa tới bên gọi. Hết thời gian chờ có nghĩa là
không nhận được xác nhận, chứ không phải một thay đổi từ xa đã được hoàn tác.

## Các mô hình cần tránh {#anti-patterns}

- **Mở mặc định cả bốn transport.** Mỗi transport được mở
  là một cổng mạng và một bề mặt tấn công. Chỉ mở những gì thực sự cần thiết.
- **Dùng HTTP cho các luồng nóng giữa dịch vụ với dịch vụ.** Chi phí đóng khung trên mỗi lần gọi
  sẽ chiếm phần lớn tài nguyên. Hãy sử dụng TCP hoặc WS trong nội bộ cluster.
- **Dùng WebSocket cho các client vòng đời ngắn.** Một client tồn tại ngắn ngủi chỉ
  kết nối, thực hiện một lần gọi rồi ngắt kết nối sẽ phải trả chi phí thiết lập
  kết nối lặp đi lặp lại. HTTP đơn giản hơn nhiều.
- **Để nguyên trần kích thước gói tin ở mức mặc định 16 MiB.** Hãy thu nhỏ
  `maxPacketSize` (và `maxRequestSize` của HTTP) xuống đúng mức mà hợp đồng của bạn
  thực sự cần — điều này bảo vệ chống lại sự khuếch đại bộ nhớ ngoài ý muốn
  trên các transport có peer không đáng tin cậy.
