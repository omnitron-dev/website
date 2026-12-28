---
id: "vi/reference/protocol"
slug: "/vi/docs/reference/protocol"
title: "Giao thức và các thành phần HTTP cơ bản"
description: "Các giao ước truyền tải dùng chung và cơ chế HTTP được sử dụng bởi máy chủ và client trình duyệt."
locale: "vi"
canonicalId: "reference/protocol"
canonicalSha256: "7cc203fda4d30f8c"
---

# Giao thức và các thành phần HTTP cơ bản {#protocol-and-http-primitives}

Hai gói lưu giữ các định nghĩa dùng chung giữa Titan và client trình duyệt. Phần lớn ứng dụng sử dụng các API cấp cao hơn ở phía [máy chủ](../titan/netron.md) và [client](../frontend/netron/browser.md). Các gói này rất quan trọng khi bạn xây dựng một adapter, kiểm tra giao ước truyền tải (wire contract) hoặc chẩn đoán vấn đề tương thích.

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| Nhóm export | Mục đích |
| --- | --- |
| `ServiceDescriptor`, `isServiceDescriptor`, `InterfaceOf`, `ServiceMethodName`, `ServiceArguments`, `ServiceResult` | Các giao ước dịch vụ định kiểu làm nguồn chân lý duy nhất, được chia sẻ giữa `@Service(...)`, `netron-browser` và `netron-react` |
| `Uid`, `uuid`, `MAX_UID_VALUE` | Sinh mã định danh và giới hạn truyền tải của nó |
| `Definition`, `Reference` | Định nghĩa dịch vụ và tham chiếu từ xa |
| `ServiceContract`, `ServiceMetadata`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | Các kiểu mô tả dịch vụ dùng chung |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | Khởi tạo gói tin, mã thao tác và các loại luồng dữ liệu |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA`, `decodeHttpError` | Hệ thống phân loại lỗi và giải mã phản hồi lỗi HTTP dùng chung cho cả hai đầu |
| `TitanError`, `AggregateError`, `ErrorPool` | Các lỗi có cấu trúc |
| `createError`, `ensureError`, `isErrorCode` | Khởi tạo và thu hẹp kiểu lỗi |
| `isClientError`, `isServerError`, `isRetryableError`, `getErrorCategory`, `toHttpStatus` | Phân loại cho bên gọi và lớp truyền tải |
| `getErrorName`, `getDefaultMessage` | Tên ổn định và mô tả dự phòng |

```typescript
import {
  ServiceDescriptor,
  Packet,
  createPacket,
  TYPE_CALL,
  decodeHttpError,
} from '@omnitron-dev/netron-protocol';

interface Catalog {
  read(id: string): Promise<string>;
}

export const CatalogDesc = ServiceDescriptor.of<Catalog>('Catalog', '1.0.0');
export const callPacket = createPacket(
  Packet.nextId(),
  1, // PacketImpulse: 1 = request, 0 = response
  TYPE_CALL,
  { service: CatalogDesc.qualifiedName },
);
export const decoded = decodeHttpError(404, { code: 404, message: 'Not found' });
```

Gói này không có dependency khi chạy (runtime dependencies). Nó không chỉ là một tập hợp các hằng số dạng số: các định nghĩa dịch vụ, cấu trúc gói tin và hệ thống phân cấp lỗi cũng được chia sẻ chung. Hãy kiểm tra [chỉ mục API](./api-index.mdx) để xem danh sách export chính xác trong cây mã nguồn hiện tại.

Một gói tin tương thích không đồng nghĩa với việc đã xác thực danh tính hay kiểm tra tính hợp lệ của payload nghiệp vụ. Hãy giữ các mối quan tâm đó ở đúng ranh giới đã được tài liệu hóa. Không gán ý nghĩa riêng cho một mã thao tác sẵn có; cả hai phía phải thống nhất về mọi phần mở rộng giao thức.

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| Export | Trách nhiệm |
| --- | --- |
| `HttpCacheManager` | Cơ chế bộ nhớ đệm HTTP dùng chung |
| `RetryManager` | Cơ chế thử lại và hành vi ngắt mạch (circuit-breaker) |
| `QueryBuilder` | Cấu hình truy vấn |
| `ConfigurableProxy` | Cấu hình yêu cầu theo kiểu fluent bọc quanh một executor |
| `IHttpRequestExecutor` | Giao ước adapter để thực thi một yêu cầu đã cấu hình |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | Các kiểu yêu cầu được chia sẻ bởi các adapter |
| `HttpCoreLogger` | Giao ước ghi nhật ký tối thiểu |

Các kiểu đi kèm bao gồm `CacheOptions`, `CacheStats`, `RetryOptions`, `RetryStats`, `CircuitBreakerOptions` và `QueryOptions`. Điểm đầu vào này không export `RequestBatcher`.

Hãy ưu tiên sử dụng [giao diện HTTP của client trình duyệt](../frontend/netron/browser.md) trừ khi bạn đang triển khai một executor. Hãy xác định rõ quyền sở hữu đối với việc vô hiệu hóa bộ nhớ đệm, hủy bỏ và giải phóng tài nguyên. Chỉ thử lại một yêu cầu có tác dụng phụ khi giao ước bất biến (idempotency contract) của thao tác đó cho phép.

## Nâng cấp máy chủ và client một cách có chủ đích {#upgrade-server-and-client-deliberately}

Hãy ghim phiên bản các dependency của ứng dụng và giữ nguyên lockfile. Biên dịch dựa trên giao ước dự kiến, sau đó thực hiện kiểm thử với một lời gọi thực tế và một vòng lặp xử lý lỗi khứ hồi (error round trip). Các client đã được triển khai trước đó sẽ không tự động tiếp nhận giao ước mới khi máy chủ được dựng lại. Xem thêm [tính tương thích](./compatibility.md) và [tuần tự hóa](../titan/netron/serialization.md).
