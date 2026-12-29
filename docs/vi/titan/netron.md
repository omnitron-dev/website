---
sidebar_position: 1
id: "vi/titan/netron"
slug: "/vi/docs/titan/netron"
title: "Tầng RPC Netron"
description: "Một tầng RPC độc lập với giao thức truyền tải — cùng một bề mặt dịch vụ trên HTTP, WebSocket, TCP, Unix."
locale: "vi"
canonicalId: "titan/netron"
canonicalSha256: "c5e69ee0023764c0"
---

# Tầng RPC Netron {#netron-rpc}

Netron là tầng RPC đi kèm với Titan. Nó thực hiện một nhiệm vụ duy nhất: lấy một lớp TypeScript, mở các phương thức của lớp đó qua mạng, và điều phối các lời gọi đến về đúng các phương thức tương ứng. Định dạng truyền tải qua mạng là msgpack nhị phân; giao ước chính là interface TypeScript.

Trang này là điểm khởi đầu về Netron. Chi tiết cơ chế hoạt động nằm trong các trang sau:

| Trang                                             | Chủ đề                                                           |
| ------------------------------------------------- | ---------------------------------------------------------------- |
| [Dịch vụ](./netron/services.md)                   | Định nghĩa lớp `@Service`, descriptor, peer                      |
| [Giao thức truyền tải](./netron/transports.md)    | HTTP / WebSocket / TCP / Unix — khi nào nên chọn loại nào        |
| [Middleware](./netron/middleware.md)              | Bọc xử lý theo từng lời gọi (xác thực, giới hạn tốc độ, tracing) |
| [Xác thực](./netron/authentication.md)            | Danh tính, claim, chính sách                                     |
| [Truyền luồng](./netron/streaming.md)             | Phương thức AsyncIterable, kiểm soát áp lực ngược (backpressure) |
| [Đa backend](./netron/multi-backend.md)           | Client → nhiều server, chuyển đổi dự phòng, cân bằng tải         |
| [Tuần tự hóa](./netron/serialization.md)          | Định dạng truyền tải, msgpack, codec tùy chỉnh                   |

## Tổng quan nhanh {#the-short-tour}

Phía server — định nghĩa dịch vụ, sau đó gắn một transport server vào instance `Netron` đang chạy:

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

Phía client — kết nối để lấy một `RemotePeer`, sau đó phân giải một proxy có định kiểu:

```typescript
const peer  = await app.netron!.connect('http://127.0.0.1:3000');
const users = await peer.queryInterface<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');
```

Đó là toàn bộ bề mặt API cốt lõi. Quản lý phiên bản, định tuyến, tuần tự hóa, ánh xạ lỗi và lan truyền trace đều diễn ra ở tầng bên dưới.

> Client chạy trên trình duyệt là một gói riêng
> (`@omnitron-dev/netron-browser`) với API kết nối riêng; trang này
> đề cập đến runtime `@omnitron-dev/titan/netron` ở phía server.

## Netron là gì {#what-netron-is}

Một số thành phần cụ thể, mỗi thành phần đều có phạm vi được xác định rõ ràng:

- **Hệ thống mô tả dịch vụ (service descriptor).** `@Service` đăng ký một giao ước có định kiểu; client phân giải dịch vụ theo tên và phiên bản.
- **Lớp trừu tượng hóa giao thức truyền tải.** Tích hợp sẵn bốn giao thức truyền tải dùng chung một bề mặt dịch vụ; có thể mở rộng để gắn thêm giao thức tùy chỉnh.
- **Pipeline middleware (giao thức HTTP).** Bọc xử lý theo từng lời gọi cho các tác vụ xuyên suốt — xác thực, giới hạn tốc độ, tracing, ghi log. Các giao thức truyền tải kết nối bền vững (WS/TCP/Unix) thực thi xác thực trực tiếp (inline) tại bước điều phối thay vì đi qua pipeline.
- **Framework chính sách xác thực.** Xác thực (authentication) và phân quyền (authorisation) được tách riêng với các chính sách có thể kết hợp qua `BuiltInPolicies` (`requireRole`, `requireAnyRole`, `requirePermission`, …).
- **Client đa backend.** Một client có thể định tuyến tới nhiều server với khả năng chuyển đổi dự phòng dựa trên trạng thái sức khỏe (health-aware failover), ngắt mạch (circuit breaking), và quy tắc định tuyến theo từng dịch vụ.
- **Thành phần truyền luồng cơ bản.** `NetronReadableStream` / `NetronWritableStream` (các Node stream ở chế độ object thông qua `readable-stream`) truyền tải dữ liệu tồn tại lâu dài qua WebSocket / TCP / Unix. Một phương thức generator `async *` được tự động bọc thành stream cho các bên gọi từ xa.

## Netron không phải là gì {#what-netron-is-not}

- **Không phải service mesh.** Khám phá dịch vụ, mTLS, điều tiết lưu lượng ở phạm vi cụm nằm ngoài phạm vi của Netron. Hãy dùng một service mesh thực thụ (Linkerd, Istio, Consul Connect) cho các nhu cầu đó.
- **Không phải hàng đợi (queue).** Lời gọi Netron theo mô hình yêu cầu/phản hồi; phản hồi có thể là một stream. Với các tác vụ tách rời bất đồng bộ, hãy dùng [`titan-events`](./modules/events) hoặc [`titan-notifications`](./modules/notifications).
- **Không phải ngôn ngữ định nghĩa schema.** Interface TypeScript chính là schema. Không cần tệp `.proto`, không cần OpenAPI YAML.

## Đặc tính hiệu năng {#performance-characteristics}

Chi phí trên mỗi lời gọi ở một kết nối đã được làm ấm (HTTP/1.1, localhost, không có middleware):

| Thao tác                                   | Chi phí ước tính |
| ------------------------------------------ | ---------------- |
| Mã hóa msgpack (payload nhỏ)               | 5–10 µs          |
| Tra cứu mô tả dịch vụ (service descriptor) | <1 µs            |
| Kiểm tra hợp lệ (schema điển hình)         | 1–5 µs           |
| Thực thi phương thức (mã nguồn của bạn)    | tùy thuộc        |
| Giải mã msgpack                            | 5–10 µs          |
| Đóng khung HTTP (HTTP framing)             | 50–200 µs        |

Để đạt thông lượng duy trì liên tục, hãy dùng WebSocket (không tốn chi phí đóng khung HTTP cho mỗi lời gọi) hoặc TCP. Với các client kết nối ngắn và có tải bùng phát theo đợt, HTTP hoạt động tốt và đi qua được mọi reverse proxy.
