---
sidebar_position: 1
id: "vi/titan/netron"
slug: "/vi/docs/titan/netron"
title: "Giao thức RPC Netron"
description: "Tầng RPC độc lập với giao thức truyền tải — cùng một bề mặt dịch vụ trên HTTP, WebSocket, TCP và Unix."
locale: "vi"
canonicalId: "titan/netron"
canonicalSha256: "e7f0a9b5c103a74f"
---

# Giao thức RPC Netron {#netron-rpc}

Netron là tầng RPC được tích hợp sẵn trong Titan. Nó thực hiện một nhiệm vụ duy nhất: lấy một lớp TypeScript, phơi bày các phương thức của lớp đó qua mạng và điều phối các lời gọi đến về đúng các phương thức tương ứng. Các giao thức truyền tải gói tin liên tục (WebSocket, TCP, Unix) sử dụng msgpack nhị phân trong khi HTTP sử dụng JSON; giao ước (contract) chính là interface TypeScript.

Trang này là điểm khởi đầu để tìm hiểu về Netron. Cơ chế chi tiết được trình bày tại:

| Trang                                             | Chủ đề                                                                        |
| ------------------------------------------------- | ----------------------------------------------------------------------------- |
| [Dịch vụ](./netron/services.md)                   | Định nghĩa các lớp `@Service`, bộ mô tả (descriptor) và peer                  |
| [Giao thức truyền tải](./netron/transports.md)    | HTTP / WebSocket / TCP / Unix — khi nào nên chọn giao thức nào                |
| [Middleware](./netron/middleware.md)              | Bọc xử lý theo từng lời gọi (xác thực, giới hạn tốc độ, truy vết)             |
| [Xác thực](./netron/authentication.md)            | Danh tính, claim và chính sách (policy)                                       |
| [Truyền luồng (Streaming)](./netron/streaming.md) | Phương thức AsyncIterable và điều tiết áp lực ngược (backpressure)            |
| [Đa backend](./netron/multi-backend.md)           | Client → nhiều server, chuyển đổi dự phòng (failover) và cân bằng tải         |
| [Tuần tự hóa (Serialization)](./netron/serialization.md) | Định dạng truyền tải, msgpack và codec tùy chỉnh                        |

## Tham quan nhanh {#the-short-tour}

Phía server — định nghĩa dịch vụ, sau đó gắn một transport server lên thực thể `Netron` đang chạy:

```typescript
import { Service, Public } from '@omnitron-dev/titan/decorators';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

@Service('users@1.0.0')
class UsersService {
  @Public() async findById(id: string): Promise<User | null> { /* … */ }
}

const app = await Application.create(AppModule);
app.netron!.registerTransport('http', () => new HttpTransport());
app.netron!.registerTransportServer('http', { name: 'api', options: { host: '127.0.0.1', port: 3000 } });
await app.start();
```

Phía client — kết nối để nhận một `RemotePeer`, sau đó phân giải thành một proxy định kiểu chặt chẽ:

```typescript
const peer  = await app.netron!.connect('http://127.0.0.1:3000');
const users = await peer.queryInterface<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');
```

Đó là toàn bộ bề mặt API cốt lõi. Việc quản lý phiên bản, định tuyến, tuần tự hóa và ánh xạ lỗi đều diễn ra phía sau (để lan truyền ngữ cảnh truy vết phân tán, hãy kết nối tường minh `@omnitron-dev/titan/tracing` trong middleware và các bên gọi đi).

> Client chạy trên trình duyệt là một gói riêng biệt
> (`@omnitron-dev/netron-browser`) với API kết nối riêng; trang này
> tập trung vào runtime phía server `@omnitron-dev/titan/netron`.

## Netron là gì {#what-netron-is}

Một số thành phần cụ thể, mỗi thành phần có phạm vi được thiết kế rõ ràng:

- **Hệ thống bộ mô tả dịch vụ.** `@Service` đăng ký một giao ước có kiểu dữ liệu rõ ràng;
  client phân giải dịch vụ theo tên và phiên bản.
- **Lớp trừu tượng hóa giao thức truyền tải.** Tích hợp sẵn bốn giao thức truyền tải
  dùng chung một bề mặt dịch vụ; hỗ trợ cắm thêm các giao thức tùy chỉnh.
- **Pipeline middleware (giao thức truyền tải HTTP).** Bọc xử lý theo từng lời gọi cho
  các tác vụ xuyên suốt — xác thực, giới hạn tốc độ, truy vết, ghi log. Các giao thức
  truyền tải liên tục (WS/TCP/Unix) thực thi xác thực trực tiếp tại bước điều phối
  thay vì đi qua pipeline.
- **Khung chính sách xác thực và phân quyền.** Xác thực và phân quyền được
  tách biệt thành hai mối quan tâm riêng, với các chính sách có thể kết hợp thông qua `BuiltInPolicies`
  (`requireRole`, `requireAnyRole`, `requirePermission`, …).
- **Client đa backend.** Một client có thể định tuyến tới nhiều server
  với cơ chế chuyển đổi dự phòng nhận biết trạng thái (health-aware failover), ngắt mạch (circuit breaking)
  và các quy tắc định tuyến theo từng dịch vụ.
- **Thành phần truyền luồng cơ bản.** `NetronReadableStream` /
  `NetronWritableStream` (Node stream ở chế độ object thông qua `readable-stream`) truyền tải
  dữ liệu dài hạn qua WebSocket / TCP / Unix. Một phương thức generator `async *` sẽ
  tự động được bọc thành luồng cho các bên gọi từ xa.

## Netron không phải là gì {#what-netron-is-not}

- **Không phải là service mesh.** Khám phá dịch vụ, mTLS và điều phối lưu lượng ở
  phạm vi cụm nằm ngoài phạm vi của Netron. Hãy sử dụng một service mesh chuyên dụng
  (Linkerd, Istio, Consul Connect) cho các nhu cầu đó.
- **Không phải là hàng đợi (queue).** Các lời gọi Netron hoạt động theo mô hình yêu cầu/phản hồi;
  phần phản hồi có thể là một luồng dữ liệu. Đối với các tác vụ tách rời bất đồng bộ, hãy dùng
  [`titan-events`](./modules/events) hoặc
  [`titan-notifications`](./modules/notifications).
- **Không phải là ngôn ngữ định nghĩa lược đồ (schema).** Chính interface TypeScript là lược đồ.
  Không cần tệp `.proto`, không cần OpenAPI YAML.

## Đặc tính hiệu năng {#performance-characteristics}

Chi phí cho mỗi lời gọi trên một kết nối đã làm nóng (HTTP/1.1 với JSON, localhost,
không có middleware — quá trình mã hóa/giải mã msgpack nhị phân trên WebSocket/TCP/Unix mất khoảng 5–10 µs):

| Thao tác                              | Chi phí ước tính  |
| ------------------------------------- | ----------------- |
| Mã hóa JSON (payload nhỏ)             | 5–15 µs           |
| Tra cứu bộ mô tả dịch vụ              | <1 µs             |
| Kiểm tra hợp lệ (lược đồ thông thường) | 1–5 µs           |
| Thực thi phương thức (mã của bạn)     | tùy biến          |
| Giải mã JSON                          | 5–15 µs           |
| Đóng khung HTTP (framing)             | 50–200 µs         |

Để đạt thông lượng ổn định lâu dài, hãy sử dụng WebSocket (không tốn chi phí đóng khung HTTP
cho mỗi lời gọi) hoặc TCP. Đối với các client ngắn hạn gửi yêu cầu theo đợt, HTTP hoàn toàn phù hợp
và hoạt động trơn tru qua mọi reverse proxy.
