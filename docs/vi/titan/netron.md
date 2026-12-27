---
sidebar_position: 1
id: "vi/titan/netron"
slug: "/vi/docs/titan/netron"
title: "Tầng RPC Netron"
description: "Một tầng RPC độc lập với giao thức truyền tải — cùng một bề mặt dịch vụ trên HTTP, WebSocket, TCP, Unix."
locale: "vi"
canonicalId: "titan/netron"
canonicalSha256: "927e8164ab2fcdba"
---

# Tầng RPC Netron {#netron-rpc}

Netron là tầng RPC đi kèm với Titan. Nó thực hiện đúng một nhiệm vụ: nhận một lớp TypeScript, mở các phương thức của lớp đó qua mạng, và điều phối các lời gọi đến ngược lại về các phương thức tương ứng. Định dạng truyền tải trên mạng là msgpack nhị phân; giao ước hợp đồng là interface TypeScript.

Trang này là điểm khởi đầu về Netron. Phần cơ chế chi tiết nằm ở các trang sau:

| Trang                                             | Chủ đề                                                           |
| ------------------------------------------------- | ---------------------------------------------------------------- |
| [Dịch vụ](./netron/services.md)                   | Định nghĩa các lớp `@Service`, descriptor, peer                  |
| [Giao thức truyền tải](./netron/transports.md)    | HTTP / WebSocket / TCP / Unix — khi nào nên chọn loại nào        |
| [Middleware](./netron/middleware.md)              | Bọc xử lý theo từng lời gọi (xác thực, giới hạn tốc độ, tracing) |
| [Xác thực](./netron/authentication.md)          | Danh tính, claims, chính sách phân quyền                         |
| [Streaming](./netron/streaming.md)                | Các phương thức AsyncIterable, cơ chế backpressure               |
| [Đa backend](./netron/multi-backend.md)         | Client → nhiều server, chuyển đổi dự phòng, cân bằng tải         |
| [Tuần tự hóa](./netron/serialization.md)        | Định dạng truyền tải, msgpack, codec tùy chỉnh                   |

## Tổng quan nhanh {#the-short-tour}

Server — định nghĩa dịch vụ, sau đó gắn một transport server vào thực thể `Netron` đang chạy:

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

Client — kết nối để lấy một `RemotePeer`, sau đó phân giải một proxy định kiểu (typed proxy):

```typescript
const peer  = await app.netron!.connect('http://127.0.0.1:3000');
const users = await peer.queryInterface<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');
```

Đó là bề mặt API cốt lõi. Việc quản lý phiên bản, định tuyến, tuần tự hóa, ánh xạ lỗi và lan truyền trace đều diễn ra bên dưới.

> Client chạy trong trình duyệt là một gói riêng
> (`@omnitron-dev/netron-browser`) với API kết nối riêng; trang này
> chỉ đề cập đến runtime phía server `@omnitron-dev/titan/netron`.

## Netron là gì {#what-netron-is}

Một vài thành phần cụ thể, mỗi thành phần có phạm vi trách nhiệm rõ ràng:

- **Một hệ thống service descriptor.** `@Service` đăng ký một giao ước
  có kiểu dữ liệu rõ ràng; client phân giải dịch vụ theo tên và phiên bản.
- **Một lớp trừu tượng hóa giao thức truyền tải.** Tích hợp sẵn bốn giao thức
  truyền tải, tất cả đều dùng chung một bề mặt dịch vụ; có thể mở rộng
  bằng các giao thức tùy chỉnh.
- **Một pipeline middleware (giao thức HTTP).** Bọc xử lý theo từng lời gọi
  cho các mối quan tâm xuyên suốt — xác thực, giới hạn tốc độ, tracing, ghi log.
  Các giao thức kết nối liên tục (WS/TCP/Unix) thực thi xác thực trực tiếp
  tại bước điều phối thay vì đi qua pipeline.
- **Một framework chính sách xác thực.** Xác thực và phân quyền là hai
  mối quan tâm tách biệt với các chính sách có thể kết hợp thông qua
  `BuiltInPolicies` (`requireRole`, `requireAnyRole`, `requirePermission`, …).
- **Một client đa backend.** Một client có thể định tuyến tới nhiều server
  với cơ chế chuyển đổi dự phòng theo trạng thái sức khỏe, ngắt mạch
  (circuit breaking) và quy tắc định tuyến theo từng dịch vụ.
- **Một thành phần nguyên thủy cho streaming.** `NetronReadableStream` /
  `NetronWritableStream` (Node Web Streams) truyền dữ liệu tồn tại lâu qua
  WebSocket / TCP / Unix. Một phương thức generator `async *` được
  tự động bọc thành một stream cho các bên gọi từ xa.

## Netron không phải là gì {#what-netron-is-not}

- **Không phải một service mesh.** Khám phá dịch vụ, mTLS, điều phối lưu lượng
  ở phạm vi cụm nằm ngoài phạm vi của Netron. Hãy dùng một service mesh thực thụ
  (Linkerd, Istio, Consul Connect) cho nhu cầu đó.
- **Không phải một hàng đợi (queue).** Các lời gọi Netron hoạt động theo
  mô hình yêu cầu/phản hồi; phần phản hồi có thể là một stream. Với các tác vụ
  tách rời bất đồng bộ, hãy sử dụng [`titan-events`](./modules/events) hoặc
  [`titan-notifications`](./modules/notifications).
- **Không phải một ngôn ngữ định nghĩa schema.** Chính interface TypeScript
  là schema. Không có tệp `.proto`, không có OpenAPI YAML.

## Đặc điểm hiệu năng {#performance-characteristics}

Chi phí cho mỗi lời gọi trên một kết nối đã được làm nóng (HTTP/1.1, localhost,
không có middleware):

| Thao tác                             | Chi phí ước tính        |
| ------------------------------------ | ----------------------- |
| Mã hóa msgpack (payload nhỏ)         | 5–10 µs                 |
| Tra cứu service descriptor           | <1 µs                   |
| Kiểm tra hợp lệ (schema điển hình)   | 1–5 µs                  |
| Thực thi phương thức (mã của bạn)    | thay đổi tùy trường hợp |
| Giải mã msgpack                      | 5–10 µs                 |
| Đóng khung HTTP (HTTP framing)       | 50–200 µs               |

Để đạt thông lượng duy trì cao, hãy dùng WebSocket (không tốn chi phí đóng
khung HTTP cho mỗi lời gọi) hoặc TCP. Với các client ngắn hạn gửi yêu cầu
theo đợt, HTTP hoạt động hoàn toàn ổn và đi qua được mọi reverse proxy.
