---
sidebar_position: 2
id: "vi/titan/netron/transports"
slug: "/vi/docs/titan/netron/transports"
title: "Giao thức truyền tải"
description: "HTTP, WebSocket, TCP, Unix — cách lựa chọn và cách cấu hình."
locale: "vi"
canonicalId: "titan/netron/transports"
canonicalSha256: "98f84a6370ebdf1d"
---

# Giao thức truyền tải {#transports}

Transport là giao thức truyền dẫn trên dây mà Netron sử dụng. Có bốn transport được tích hợp sẵn; mỗi transport đều theo cơ chế opt-in (tùy chọn bật). Cùng một lớp `@Service` có thể truy cập được qua bất kỳ transport nào bạn gắn vào, với cùng quy ước gọi và cùng ngăn xếp middleware.

## Bốn transport {#the-four-transports}

| Transport  | Phù hợp nhất cho                                    | Độ trễ  | Thông lượng | Truyền luồng |
| ---------- | --------------------------------------------------- | ------- | ----------- | ------------ |
| HTTP       | Trình duyệt, tích hợp REST, môi trường reverse-proxy | Trung bình | Thấp–trung bình | Không    |
| WebSocket  | Subscription trên trình duyệt, phiên client duy trì lâu dài | Thấp | Cao      | Có           |
| TCP        | Giao tiếp giữa các dịch vụ bên trong một cluster    | Thấp nhất | Cao nhất  | Có           |
| Unix       | Sidecar, CLI ↔ daemon, IPC cục bộ chi phí phụ trợ thấp | Thấp nhất | Cao nhất | Có        |

## Cấu hình transport {#configuring-transports}

Đăng ký các transport trên thực thể `Netron` của ứng dụng **trước khi khởi động**. `registerTransportServer` lưu cấu hình máy chủ; `app.start()` khởi chạy các listener đã đăng ký:

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
// WebSocket / TCP / Unix transports auto-register in Node; HTTP must be
// registered explicitly.

const app = await Application.create(AppModule);
const netron = app.netron!;

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http',      { name: 'api',  options: { port: 3000 } });
netron.registerTransportServer('websocket', { name: 'ws',   options: { port: 3001 } });
netron.registerTransportServer('tcp',       { name: 'tcp',  options: { port: 4001 } });
netron.registerTransportServer('unix',      { name: 'sock', options: { path: '/tmp/myapp.sock' } });
await app.start();
```

`registerTransportServer(name, { name, options })` nhận một khóa transport, một nhãn máy chủ và một đối tượng `options` (`{ host?, port?, path?, … }`). Chỉ những transport bạn khởi chạy mới được lắng nghe. Một dịch vụ được công bố không giới hạn có thể truy cập qua mọi transport đã gắn. Hãy giới hạn bề mặt truy cập từ xa của nó tại phần khai báo dịch vụ hoặc thành viên:

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

Bề mặt hiệu lực là phần giao giữa các giới hạn của dịch vụ và của thành viên. Việc bỏ qua `transports` không thêm giới hạn nào; `[]` từ chối mọi transport từ xa. `ws` được chuẩn hóa thành `websocket`. Các transport tùy chỉnh sử dụng `name` của phần triển khai, không phải nhãn của listener. Khai báo không hợp lệ sẽ thất bại trong quá trình công bố. Các giới hạn không khởi chạy listener và không thay thế cơ chế xác thực cũng như phân quyền.

Máy chủ quyết định transport đầu vào. Một header yêu cầu hoặc tham số RPC không thể chọn danh tính transport khác. Các lời gọi và batch HTTP, lời gọi phương thức duy trì kết nối và thao tác thuộc tính đều thực thi cùng một ranh giới này. Cơ chế khám phá, OpenAPI và các giao diện dịch vụ lồng nhau được trả về đều hiển thị bề mặt tương ứng; việc gọi một tên dịch vụ hoặc ID định nghĩa đã biết không thể vượt qua giới hạn đó. Các lời gọi nội bộ đáng tin cậy trong cùng tiến trình vẫn là thao tác cục bộ.

Nếu việc khám phá giao diện bị từ chối bởi giới hạn transport, client nhận được cùng phản hồi không tìm thấy dịch vụ như đối với một dịch vụ không tồn tại. Máy chủ ghi nhật ký cảnh báo kèm dịch vụ được yêu cầu, peer ID và transport đầu vào thực tế, giúp người vận hành phân biệt tuyến bị từ chối với dịch vụ chưa được công bố mà không làm lộ dịch vụ riêng tư cho bên gọi.

Các định nghĩa được chuyển tiếp mang theo các giới hạn transport tùy chọn. Một gateway không thể nới rộng chúng; các định nghĩa từ nhà công bố cũ hơn không có các trường này vẫn không bị giới hạn theo transport. Việc chuyển tiếp từ xa cũng yêu cầu một [gateway ACL](./authentication.md#forwarding-through-a-gateway) tường minh.

## Khi nào chọn loại nào {#when-to-choose-what}

### HTTP {#http}

Chọn HTTP khi:

- Trình duyệt gọi trực tiếp dịch vụ của bạn. (Chỉ dùng WebSocket nếu bạn cần truyền luồng hoặc phiên tồn tại lâu dài.)
- Có reverse proxy nằm giữa client và máy chủ (NGINX, Cloud Load Balancer, K8s Ingress). HTTP/1.1 đi qua các lớp này mà không cần cấu hình đặc biệt.
- Bạn muốn các endpoint dễ gỡ lỗi bằng curl.

Chi phí: chi phí đóng khung HTTP cho mỗi lời gọi (~50–200 µs). Không đáng kể với lưu lượng do con người thao tác; đáng kể đối với các đường dẫn nóng giữa các dịch vụ.

### WebSocket {#websocket}

Chọn WebSocket khi:

- Bạn cần server-push (subscription, sự kiện kéo dài).
- Bạn cần phiên duy trì (thiết lập xác thực một lần cho mỗi kết nối, tái sử dụng qua nhiều lời gọi).
- Bạn muốn chi phí phụ trợ cho mỗi lời gọi thấp từ trình duyệt.

Chi phí: trạng thái kết nối trên máy chủ. WebSocket có trạng thái; áp dụng giới hạn số kết nối trên mỗi pod.

### TCP {#tcp}

Chọn TCP khi:

- Giao tiếp máy chủ-tới-máy chủ bên trong một cluster, phía sau mạng riêng.
- Bạn cần độ trễ thấp nhất có thể.
- Bạn không cần reverse proxy (TCP không đi qua được hầu hết các proxy chỉ hỗ trợ HTTP).

Chi phí: một kết nối TCP duy trì cho mỗi cặp peer. Các lời gọi RPC được ghép kênh trên kết nối đó; không cần thêm connection pool.

### Unix socket {#unix-sockets}

Chọn Unix khi:

- Hai tiến trình trên cùng một host cần giao tiếp với nhau (mẫu sidecar, CLI ↔ daemon).
- Bạn muốn kiểm soát truy cập ở mức hệ điều hành thông qua quyền hệ thống tệp.
- Bạn muốn không có chi phí phụ trợ TCP/TLS.

Giới hạn: chỉ trên cùng một host. Omnitron CLI sử dụng Unix socket để giao tiếp với các supervisor cục bộ.

## Tùy chọn transport — dùng chung {#transport-options--common}

Mọi transport đều kế thừa nền tảng `TransportOptions` dùng chung (`netron/transport/types.ts`). Các trường được dùng nhiều nhất:

| Tùy chọn            | Mặc định               | Tác dụng                                        |
| ------------------- | ---------------------- | ----------------------------------------------- |
| `port` / `path`     | —                      | Nơi lắng nghe (thiết lập qua `options` của máy chủ) |
| `host`              | `'0.0.0.0'` (TCP/WS), `'localhost'` (HTTP) | Giao diện mạng để gắn        |
| `maxPacketSize`     | `16 * 1024 * 1024` (16 MiB) | Ngưỡng trần cứng cho một gói tin đến, kiểm tra trước khi giải mã |
| `connectTimeout`    | `10_000`               | Hạn chót thiết lập transport và bắt tay chào hỏi peer, trên cả client và máy chủ |
| `requestTimeout`    | `5_000`                | Thời gian chờ cho mỗi yêu cầu                   |
| `streamTimeout`     | `30_000`               | Thời gian chờ khi luồng nhàn rỗi                |
| `keepAlive`         | `{ enabled?, interval?, timeout? }` | Đối tượng cấu hình keepalive       |
| `compression`       | `false`                | Bật nén thông điệp                              |

Các tùy chọn riêng của từng transport được xếp chồng lên trên:

- **WebSocket** — `maxPayload`, `perMessageDeflate`, `handshakeTimeout`, `protocols`, `pathPrefix`.
- **TCP** — `noDelay` (tắt thuật toán Nagle), `keepAliveDelay`, `allowHalfOpen`.
- **HTTP** — `cors`, `maxRequestSize` (ví dụ `'10mb'`), `keepAliveTimeout`, `customRoutes`, `maxAsyncGeneratorItems`, `pathPrefix`.

**Không** có tùy chọn thống nhất nào tên `maxPayloadBytes` / `keepAliveMs` / `connectionTimeoutMs` — các tên đó không tồn tại; hãy dùng đúng các tên thực tế ở trên.

## Chia sẻ hạn mức yêu cầu giữa HTTP và WebSocket {#share-a-request-budget-across-http-and-websocket}

Tạo một bộ giới hạn cho mỗi tiến trình và truyền cùng đối tượng đó cho các listener phục vụ cùng nhóm client. Một khóa client có một cửa sổ cố định chung trên cả hai transport. Bộ giới hạn cũng có một cửa sổ cố định cho toàn bộ client. Mỗi cửa sổ bắt đầu từ yêu cầu được chấp nhận đầu tiên và đặt lại sau `windowMs`.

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

HTTP đặt trước một đơn vị trước khi đọc phần thân yêu cầu. Một batch gồm N lời gọi cần thêm N−1 đơn vị trước khi handler đầu tiên chạy. Nếu batch vượt quá hạn mức còn lại, yêu cầu đầu vào vẫn bị tính và không có handler nào chạy. Mở một WebSocket và khởi tạo một lời gọi hoặc tác vụ đều tiêu tốn một đơn vị cho mỗi thao tác. Phản hồi cho các yêu cầu đang xử lý vẫn có thể hoàn tất khi cửa sổ đã đầy.

Khóa mặc định là địa chỉ socket từ xa. Chỉ bật `trustProxy` trên listener chỉ có thể truy cập thông qua proxy đáng tin cậy vốn ghi đè các header chuyển tiếp trên yêu cầu thông thường và yêu cầu nâng cấp kết nối. Một yêu cầu HTTP hoặc yêu cầu nâng cấp bị hết hạn mức sẽ nhận mã `429` và `Retry-After` tính bằng giây. Trên WebSocket đã thiết lập, bên gọi nhận được lỗi giới hạn tần suất của Netron. Một luồng không thể gửi khung hình tiếp theo, hoặc một peer tiếp tục gửi trong khi thông báo từ chối vẫn đang chờ xử lý, sẽ đóng với mã WebSocket 1013. Hãy xử lý việc đóng kết nối đó bằng cơ chế backoff kết nối lại có giới hạn. Một khóa nằm trong `whitelist` tùy chọn sẽ bỏ qua cả hai ngưỡng trần. Các tiến trình daemon riêng biệt duy trì các cửa sổ độc lập. Phân quyền phương thức vẫn được áp dụng sau bước tiếp nhận ở tầng transport.

## Giới hạn kết nối và vòng đời {#connection-limits-and-lifecycle}

`Netron` áp đặt `maxTotalConnections` (mặc định **100**) và `maxConnectionsPerPeer` (mặc định **10**) thông qua một trình quản lý kết nối duy nhất. Các lời chào hỏi đến đang chờ xử lý cũng chiếm dung lượng. Các handle peer HTTP đi ra cũng được tính; các yêu cầu HTTP đi vào sử dụng giới hạn middleware của transport tương ứng. Hãy cấu hình các giới hạn dựa trên mức đồng thời đỉnh đo được trước khi nâng cấp từ bản dựng cũ vốn chỉ phát ra cảnh báo cho các thiết lập này.

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` báo cáo số kết nối thực tế, số lượng theo từng peer và tổng số byte qua transport. Các slot được giải phóng khi ngắt kết nối, bắt tay bị từ chối và tắt máy chủ, bao gồm cả các client không bao giờ khởi chạy máy chủ lắng nghe.

Một peer ID là danh tính định tuyến, **không phải xác thực**. Các lời chào hỏi đến không thể thay thế một danh tính đã kết nối từ trước. Hãy dùng một thực thể `Netron` riêng cho mỗi chủ thể đã xác thực hoạt động đồng thời; ngắt kết nối cũ trước khi tái sử dụng danh tính đó trên cùng một máy chủ. ID bị giới hạn tối đa 256 ký tự và không chứa khoảng trắng hoặc ký tự điều khiển. Lời chào hỏi phải nằm gọn trong 4096 byte và hoàn tất trong thời gian `connectTimeout`.

Netron đảm nhận việc kết nối lại cùng với quá trình bắt tay peer. Cơ chế kết nối lại ở tầng transport thô bị tắt đối với các socket do nó sở hữu, nhằm tránh các vòng lặp khôi phục cạnh tranh nhau. Dừng Netron sẽ hủy các quá trình bắt tay và kết nối lại đang chờ; các kết quả đến muộn sẽ bị đóng.

Quá trình khởi động chỉ thành công khi mọi transport máy chủ đã cấu hình đều khả dụng và đã khởi chạy. Nếu bất kỳ listener nào thất bại, Netron đợi các factory khác hoàn tất, sau đó đóng toàn bộ listener và kết nối đã tạo thông qua cùng đường dẫn dọn dẹp như `stop()`. Một factory hoàn tất muộn không thể để sót lại socket sau một lần khởi động thất bại. Trạng thái sẵn sàng của WebSocket chờ listener gốc, bao gồm phân giải host và một máy chủ HTTP bên ngoài. Lỗi bind sẽ từ chối quá trình khởi động thay vì trả về một adapter sẵn sàng. Cổng `0`, trong tùy chọn hoặc địa chỉ `ws://host:0`, yêu cầu hệ điều hành cấp một cổng trống; nó không bao giờ chọn cổng mặc định của giao thức.
Lệnh `stop()` đồng thời sẽ ghép vào vòng đời đó; một lệnh `start()` hoặc `connect()` mới sẽ bị từ chối trong khi quá trình dọn dẹp đang chạy. Cấu hình vẫn được giữ nguyên để thử lại.

Lỗi khi đóng kết nối được báo cáo thay vì coi như dừng sạch. Các tài nguyên khác vẫn được giải phóng; các listener lỗi vẫn được giữ lại trong danh sách đăng ký để `stop()` có thể thử lại. `start()` không thể báo sẵn sàng trên một listener bị sót lại từ lần dọn dẹp chưa hoàn tất. Hãy kiểm tra lỗi khởi động ban đầu và mọi lỗi dọn dẹp trước khi thử lại.

Các kết nối RPC duy trì luôn được giữ thuê cho đến khi ngắt kết nối. Kích thước pool, dọn dẹp kết nối nhàn rỗi và các tùy chọn nhịp tim của pool chỉ áp dụng cho các kết nối dự phòng chưa thuê được quản lý trực tiếp qua `connectionManager`; chúng không tạo thêm socket RPC nào và cũng không thu hồi một peer duy trì đang nhàn rỗi. Cơ chế keepalive của transport chịu trách nhiệm duy trì trạng thái sống của kết nối đó.

## TLS {#tls}

Các transport của Netron hiện chưa cung cấp tùy chọn TLS/`tls` tích hợp sẵn. Hãy kết thúc TLS tại bộ cân bằng tải, ingress hoặc reverse proxy phía trước tiến trình — HTTP và WebSocket đi qua các thành phần này một cách suôn sẻ. Đối với TCP giữa các host, hãy chạy qua mạng riêng hoặc một tunnel.

Unix socket không cần mã hóa transport; kiểm soát truy cập của chúng dựa vào quyền hệ thống tệp.

## Cùng một dịch vụ, nhiều transport — điều gì thay đổi? {#same-service-multiple-transports--what-changes}

Không có gì thay đổi trong mã nguồn dịch vụ. Cùng logic điều phối, cùng ngăn xếp middleware, cùng ánh xạ lỗi. Transport hoàn toàn vô hình đối với phần thân phương thức.

Một vài khác biệt ở phía client:

- **Trình duyệt** chỉ có thể dùng HTTP và WebSocket.
- **Các phương thức truyền luồng** (trả về `AsyncIterable<T>`) yêu cầu WS, TCP hoặc Unix — HTTP không thể truyền luồng.
- **Trạng thái kết nối WS** được duy trì xuyên suốt các lời gọi. Thông tin xác thực ban đầu được kiểm tra lại trước mỗi lần gọi; việc thu hồi quyền và thay đổi vai trò không bị đóng băng tại thời điểm kết nối. HTTP xác thực theo từng yêu cầu.

## Sổ đăng ký transport {#the-transport-registry}

Các transport có thể cắm thêm (pluggable). **Mỗi thực thể `Netron` sở hữu sổ đăng ký riêng của nó** (`new TransportRegistry()` trong hàm tạo), tự động đăng ký `tcp`, `ws`/`websocket` và `unix`. Hãy thêm transport của riêng bạn bằng cách triển khai giao diện transport và đăng ký nó **trên thực thể**:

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

`registerTransportServer` ném lỗi `NotFound` nếu tên chưa được đăng ký trước đó, vì vậy hai lời gọi này phải theo đúng thứ tự.

Hãy đăng ký các transport tùy chỉnh trên từng thực thể Netron phục vụ chúng. Chính thực thể đó sở hữu sổ đăng ký transport của mình.

## Mức độ hỗ trợ transport trên các runtime {#cross-runtime-transport-availability}

| Runtime    | HTTP | WebSocket | TCP | Unix |
| ---------- | ---- | --------- | --- | ---- |
| Node       | ✓    | ✓         | ✓   | ✓    |
| Bun        | ✓    | ✓         | ✓   | ✓    |
| Deno       | ✓    | ✓         | ✓   | ✓    |
| Trình duyệt | ✓    | ✓         | —   | —    |

Một instance `Netron` mới khởi tạo đã có sẵn `tcp`, `ws`/`websocket` và `unix`.
**HTTP không bao giờ được tự động đăng ký** — hãy đăng ký nó trên instance trước khi
khởi chạy một HTTP server:

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

Đối với trình duyệt, hãy sử dụng [Netron browser client](../../frontend/netron/browser.md).

## Lỗi HTTP và thời hạn xử lý {#http-failures-and-deadlines}

Titan và browser client giải mã các lỗi HTTP thông qua cùng một giao ước
`netron-protocol`. Các mã dạng số, chuỗi thập phân và mã ký hiệu dùng chung vẫn
giữ nguyên phân loại của chúng trên các đường dẫn peer, kết nối trực tiếp và
gợi ý theo từng yêu cầu. Các ký hiệu ứng dụng không xác định được giữ lại trong
`details.errorCode`, với trạng thái lỗi HTTP đóng vai trò là phân loại. Các header
yêu cầu, tương quan và truy vết được bảo toàn sau khi giải mã. Một từ chối
401/403 không được phép biến thành lỗi nội bộ hoặc sự cố có thể thử lại.

Thời hạn của một yêu cầu bao phủ cả phần header phản hồi lẫn quá trình đọc nội
dung. Mỗi yêu cầu đồng thời có bộ điều khiển hủy riêng; việc đóng kết nối sẽ hủy
mọi yêu cầu đang chờ. Một yêu cầu hợp lệ được gửi qua `connection.send()` sẽ
truyền tiếp các lỗi transport và các từ chối từ phía từ xa về cho bên gọi. Lỗi
quá thời gian có nghĩa là chưa nhận được xác nhận, chứ không có nghĩa là thao tác
thay đổi dữ liệu từ xa đã được hoàn tác.

## Các anti-pattern {#anti-patterns}

- **Mặc định bind cả bốn transport.** Mỗi transport được mở là một cổng và
  một bề mặt tấn công. Chỉ nên bind những gì thực sự cần thiết.
- **Dùng HTTP cho các luồng xử lý tần suất cao giữa các dịch vụ.** Chi phí
  đóng khung trên mỗi lượt gọi sẽ chiếm phần lớn tài nguyên. Hãy sử dụng TCP
  hoặc WS trong nội bộ cluster.
- **Dùng WebSocket cho các client vòng đời ngắn.** Một client tồn tại ngắn hạn —
  kết nối, thực hiện một lượt gọi rồi ngắt kết nối — sẽ phải trả chi phí thiết
  lập kết nối lặp đi lặp lại. HTTP đơn giản hơn cho trường hợp này.
- **Giữ nguyên giới hạn gói tin mặc định ở mức 16 MiB.** Hãy điều chỉnh giảm
  `maxPacketSize` (và `maxRequestSize` của HTTP) xuống mức mà hợp đồng dữ liệu
  của bạn thực sự cần — điều này giúp phòng tránh hiện tượng khuếch đại bộ nhớ
  ngoài ý muốn trên các transport có peer không đáng tin cậy.
