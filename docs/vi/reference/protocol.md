---
id: "vi/reference/protocol"
slug: "/vi/docs/reference/protocol"
title: "Giao thức và các nguyên thủy HTTP"
description: "Hợp đồng truyền tải dùng chung và cơ chế HTTP được sử dụng bởi máy chủ và các client trình duyệt."
locale: "vi"
canonicalId: "reference/protocol"
canonicalSha256: "f1cf1144d9b74335"
---

# Giao thức và các nguyên thủy HTTP {#protocol-and-http-primitives}

Hai gói chứa các định nghĩa được dùng chung bởi Titan và client trình duyệt. Hầu hết các ứng dụng sử dụng các API [máy chủ](../titan/netron.md) và [client](../frontend/netron/browser.md) cấp cao hơn. Các gói này quan trọng khi xây dựng một adapter, kiểm tra hợp đồng truyền tải hoặc chẩn đoán khả năng tương thích.

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| Nhóm export | Mục đích |
| --- | --- |
| `Uid`, `uuid`, `MAX_UID_VALUE` | Tạo định danh và giới hạn trên đường truyền của nó |
| `Definition`, `Reference` | Định nghĩa dịch vụ và tham chiếu từ xa |
| `ServiceContract`, `ServiceMetadata`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | Các kiểu mô tả dịch vụ dùng chung |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | Khởi tạo gói tin, mã thao tác và các loại luồng |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA` | Hệ thống phân loại lỗi dùng chung bởi hai đầu |
| `TitanError`, `AggregateError`, `ErrorPool` | Các lỗi có cấu trúc |
| `createError`, `ensureError`, `isErrorCode` | Khởi tạo lỗi và thu hẹp kiểu |
| `isClientError`, `isServerError`, `isRetryableError`, `getErrorCategory`, `toHttpStatus` | Phân loại cho bên gọi và các tầng truyền tải |
| `getErrorName`, `getDefaultMessage` | Tên ổn định và mô tả dự phòng |

Gói này không có dependency lúc chạy (runtime dependency). Nó không chỉ là một tập hợp các hằng số dạng số: các định nghĩa dịch vụ, cấu trúc gói tin và hệ thống phân cấp lỗi cũng được dùng chung. Hãy kiểm tra [chỉ mục API](./api-index.mdx) để xem danh sách export chính xác trong cây mã nguồn hiện tại.

Một gói tin tương thích không đồng nghĩa với việc thiết lập xác thực hoặc xác thực tính hợp lệ của payload nghiệp vụ. Hãy giữ các mối quan tâm đó ở đúng ranh giới đã được ghi tài liệu. Không gán ý nghĩa riêng cho một mã thao tác hiện có; cả hai bên phải thống nhất về mọi phần mở rộng giao thức.

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| Thành phần export | Trách nhiệm |
| --- | --- |
| `HttpCacheManager` | Cơ chế bộ nhớ đệm HTTP dùng chung |
| `RetryManager` | Hành vi thử lại và ngắt mạch (circuit-breaker) |
| `QueryBuilder` | Cấu hình truy vấn |
| `ConfigurableProxy` | Cấu hình yêu cầu dạng fluent xoay quanh một executor |
| `IHttpRequestExecutor` | Hợp đồng adapter để thực thi một yêu cầu đã cấu hình |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | Các kiểu yêu cầu dùng chung bởi các adapter |
| `HttpCoreLogger` | Hợp đồng ghi log tối thiểu |

Các kiểu đi kèm bao gồm `CacheOptions`, `CacheStats`, `RetryOptions`, `RetryStats`, `CircuitBreakerOptions` và `QueryOptions`. Điểm đầu vào (entry point) này không export `RequestBatcher`.

Hãy ưu tiên sử dụng [giao diện HTTP của client trình duyệt](../frontend/netron/browser.md) trừ khi bạn đang triển khai một executor. Xác định rõ quyền sở hữu đối với việc vô hiệu hóa bộ nhớ đệm, hủy bỏ và giải phóng tài nguyên. Chỉ thử lại một yêu cầu có tác dụng phụ (side-effecting) khi hợp đồng tính lũy đẳng của thao tác cho phép.

## Nâng cấp máy chủ và client một cách có chủ đích {#upgrade-server-and-client-deliberately}

Cố định phiên bản các dependency của ứng dụng và giữ nguyên lockfile. Biên dịch theo hợp đồng dự kiến, sau đó thực hiện một lời gọi thực tế và một vòng khứ hồi lỗi (error round trip). Các client đã được triển khai trước đó sẽ không tự nhận được hợp đồng mới khi máy chủ được build lại. Xem [khả năng tương thích](./compatibility.md) và [tuần tự hóa](../titan/netron/serialization.md).
