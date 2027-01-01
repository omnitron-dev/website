---
sidebar_position: 1
id: "vi/titan/netron"
slug: "/vi/docs/titan/netron"
title: "Tầng RPC Netron"
description: "Tầng RPC độc lập với giao thức truyền tải — cùng một bề mặt dịch vụ trên HTTP, WebSocket, TCP và Unix."
locale: "vi"
canonicalId: "titan/netron"
canonicalSha256: "2c1ba40b81d4213b"
---

# Tầng RPC Netron {#netron-rpc}

Netron là tầng RPC được tích hợp sẵn trong Titan. Nó làm một việc duy nhất: nhận vào một class TypeScript, cung cấp các phương thức của class đó qua mạng, và điều phối các lời gọi đến về lại đúng các phương thức tương ứng. Định dạng truyền tải qua mạng là msgpack nhị phân; giao ước (contract) chính là interface TypeScript.

Trang này là điểm khởi đầu về Netron. Phần cơ chế chi tiết nằm ở các trang sau:

| Trang                                             | Chủ đề                                                    |
| ------------------------------------------------- | --------------------------------------------------------- |
| [Dịch vụ](./netron/services.md)                   | Định nghĩa các class `@Service`, descriptor và peer       |
| [Tầng truyền tải](./netron/transports.md)         | HTTP / WebSocket / TCP / Unix — khi nào chọn loại nào     |
| [Middleware](./netron/middleware.md)              | Bao bọc từng lời gọi (xác thực, giới hạn tốc độ, tracing) |
| [Xác thực](./netron/authentication.md)            | Danh tính, claim và chính sách (policy)                   |
| [Streaming](./netron/streaming.md)                | Các phương thức AsyncIterable và cơ chế backpressure      |
| [Đa backend](./netron/multi-backend.md)           | Client → nhiều server, chuyển đổi dự phòng, cân bằng tải  |
| [Tuần tự hóa](./netron/serialization.md)          | Định dạng truyền tải, msgpack, codec tùy chỉnh            |

## Dạo nhanh một vòng {#the-short-tour}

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

Phía client — kết nối để lấy một `RemotePeer`, sau đó phân giải một proxy định kiểu chặt (typed proxy):

```typescript
const peer  = await app.netron!.connect('http://127.0.0.1:3000');
const users = await peer.queryInterface<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');
```

Đó là toàn bộ bề mặt API cốt lõi. Việc đánh phiên bản (versioning), định tuyến, tuần tự hóa và ánh xạ lỗi đều diễn ra phía sau lớp API này (để lan truyền trace phân tán, hãy đấu nối tường minh `@omnitron-dev/titan/tracing` trong middleware và các caller gọi ra ngoài).

> Client chạy trên trình duyệt là một gói riêng
> (`@omnitron-dev/netron-browser`) với API kết nối riêng; trang này
> đề cập đến runtime `@omnitron-dev/titan/netron` ở phía server.

## Netron là gì {#what-netron-is}

Netron bao gồm một số thành phần cụ thể, mỗi thành phần có phạm vi được xác định rõ ràng:

- **Hệ thống service descriptor.** `@Service` đăng ký một giao ước định kiểu chặt (typed contract); client phân giải dịch vụ theo tên và phiên bản.
- **Lớp trừu tượng hóa truyền tải (transport abstraction).** Tích hợp sẵn bốn tầng truyền tải dùng chung một bề mặt dịch vụ; hỗ trợ cắm thêm (pluggable) cho các tầng truyền tải tùy chỉnh.
- **Pipeline middleware (tầng truyền tải HTTP).** Bao bọc từng lời gọi cho các tác vụ xuyên suốt (cross-cutting) — xác thực, giới hạn tốc độ (rate limiting), tracing, ghi log. Các tầng truyền tải bền vững (WS/TCP/Unix) thực thi xác thực trực tiếp ngay tại bước điều phối thay vì đi qua pipeline.
- **Framework chính sách xác thực và phân quyền.** Xác thực (authentication) và phân quyền (authorisation) là hai mối quan tâm tách biệt với các chính sách có thể kết hợp thông qua `BuiltInPolicies` (`requireRole`, `requireAnyRole`, `requirePermission`, …).
- **Client đa backend.** Một client có thể định tuyến tới nhiều server với cơ chế chuyển đổi dự phòng theo trạng thái sức khỏe (health-aware failover), ngắt mạch (circuit breaking) và các quy tắc định tuyến theo từng dịch vụ.
- **Thành phần cơ sở cho streaming.** `NetronReadableStream` / `NetronWritableStream` (stream của Node ở chế độ object thông qua `readable-stream`) truyền dữ liệu dài hạn qua WebSocket / TCP / Unix. Một phương thức generator `async *` được tự động bọc thành một stream cho các caller từ xa.

## Netron không phải là gì {#what-netron-is-not}

- **Không phải service mesh.** Khám phá dịch vụ (discovery), mTLS và điều chỉnh lưu lượng (traffic shaping) ở phạm vi cụm nằm ngoài phạm vi của Netron. Hãy dùng một service mesh thực thụ (Linkerd, Istio, Consul Connect) cho nhu cầu đó.
- **Không phải hàng đợi (queue).** Các lời gọi Netron hoạt động theo mô hình yêu cầu/phản hồi (request/response); phản hồi có thể là một stream. Với các tác vụ xử lý tách rời, hãy dùng [`titan-events`](./modules/events) hoặc [`titan-notifications`](./modules/notifications).
- **Không phải ngôn ngữ định nghĩa schema.** Interface TypeScript chính là schema. Không cần tệp `.proto`, không cần OpenAPI YAML.

## Đặc tính hiệu năng {#performance-characteristics}

Chi phí cho mỗi lời gọi trên một kết nối đã được làm nóng (HTTP/1.1, localhost, không có middleware):

| Thao tác                              | Chi phí xấp xỉ  |
| ------------------------------------- | --------------- |
| Mã hóa msgpack (payload nhỏ)          | 5–10 µs         |
| Tra cứu service descriptor            | <1 µs           |
| Kiểm tra hợp lệ (schema thông thường) | 1–5 µs          |
| Thực thi phương thức (mã của bạn)     | thay đổi tùy mã |
| Giải mã msgpack                       | 5–10 µs         |
| Đóng khung HTTP (HTTP framing)        | 50–200 µs       |

Để đạt thông lượng duy trì cao, hãy dùng WebSocket (không tốn chi phí đóng khung HTTP trên từng lời gọi) hoặc TCP. Với các client ngắn hạn gửi lưu lượng đột biến theo đợt, HTTP hoàn toàn phù hợp và hoạt động trơn tru qua mọi reverse proxy.
