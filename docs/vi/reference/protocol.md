---
id: "vi/reference/protocol"
slug: "/vi/docs/reference/protocol"
title: "Giao thức và các thành phần HTTP cơ bản"
description: "Các hợp đồng truyền tải dùng chung và cơ chế HTTP được sử dụng bởi máy chủ và client trên trình duyệt."
locale: "vi"
canonicalId: "reference/protocol"
canonicalSha256: "1bb7f4f1c3ab49e9"
---

# Giao thức và các thành phần HTTP cơ bản {#protocol-and-http-primitives}

Hai gói lưu giữ các định nghĩa được dùng chung bởi Titan và client trên trình duyệt.
Hầu hết các ứng dụng sử dụng các API cấp cao hơn ở phía
[máy chủ](../titan/netron.md) và [client](../frontend/netron/browser.md).
Các gói này đóng vai trò quan trọng khi xây dựng adapter, kiểm tra hợp đồng
truyền tải hoặc chẩn đoán khả năng tương thích.

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| Nhóm export | Mục đích |
| --- | --- |
| `ServiceDescriptor`, `isServiceDescriptor`, `InterfaceOf`, `ServiceMethodName`, `ServiceArguments`, `ServiceResult` | Các hợp đồng dịch vụ định kiểu nguồn chân lý duy nhất được dùng chung giữa `@Service(...)`, `netron-browser` và `netron-react` |
| `Uid`, `uuid`, `MAX_UID_VALUE` | Tạo định danh và giới hạn truyền tải của nó |
| `Definition`, `Reference` | Định nghĩa dịch vụ và tham chiếu từ xa |
| `ServiceContract`, `ServiceMetadata`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | Các kiểu mô tả dịch vụ dùng chung |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | Khởi tạo gói tin, mã thao tác và các loại luồng |
| `CORE_TASK_*` (`CORE_TASK_EMIT`, `CORE_TASK_SUBSCRIBE`, `CORE_TASK_UNSUBSCRIBE`, `CORE_TASK_EXPOSE_SERVICE`, `CORE_TASK_UNEXPOSE_SERVICE`, `CORE_TASK_UNREF_SERVICE`, `CORE_TASK_AUTHENTICATE`, `CORE_TASK_QUERY_INTERFACE`, `CORE_TASK_INVALIDATE_CACHE`) | Tên tác vụ truyền tải tường minh được dùng chung giữa Titan và các peer trên trình duyệt để các bản build rút gọn (minified) giữ nguyên tên định tuyến |
| `RemoteSubscriptions` | Bộ điều phối đăng ký theo từng kết nối dùng chung bởi `RemotePeer` của Titan và `WebSocketPeer` của trình duyệt: gộp các listener đồng thời vào một lệnh `subscribe` từ xa, xác nhận các gói `emit` đến trước khi được chấp nhận và đưa vào hàng đợi tối đa `1000` sự kiện đang chờ (`maxQueued`) để phát lại theo đúng thứ tự, hủy các sự kiện trong hàng đợi khi bị từ chối, chuyển hướng lỗi phát lại tới `onReplayError`, và xóa/từ chối các thao tác đang chờ khi ngắt kết nối |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA`, `decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs` | Phân loại lỗi, giải mã phản hồi lỗi HTTP và các hàm trợ giúp độ trễ `Retry-After` dùng chung ở cả hai đầu |
| `TitanError`, `AggregateError`, `ErrorPool` | Các lỗi có cấu trúc (`TitanError.responseStatus` giữ nguyên trạng thái truyền tải HTTP thô tách biệt với `httpStatus` đã ánh xạ, không nằm trong bao bì truyền tải RPC) |
| `createError`, `ensureError`, `isErrorCode` | Khởi tạo và thu hẹp kiểu lỗi |
| `isClientError`, `isServerError`, `isRetryableError`, `getErrorCategory`, `toHttpStatus` | Phân loại dành cho bên gọi và lớp truyền tải |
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

Gói này không có phụ thuộc runtime nào. Nó không chỉ là một tập hợp các hằng số
dạng số: các định nghĩa dịch vụ, cấu trúc gói tin và hệ thống phân cấp lỗi cũng
được dùng chung. Hãy kiểm tra [danh mục API](./api-index.mdx) để xem chính xác
các export trong cây mã nguồn hiện tại.

Một gói tin tương thích không thiết lập xác thực hoặc kiểm tra tính hợp lệ của
payload nghiệp vụ. Hãy giữ các mối quan tâm đó ở đúng ranh giới đã được tài liệu hóa.
Không gán ý nghĩa riêng cho một mã thao tác hiện có; cả hai peer phải thống nhất
về mọi phần mở rộng giao thức.

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| Export | Trách nhiệm |
| --- | --- |
| `HttpCacheManager` | Cơ chế bộ nhớ đệm HTTP dùng chung: `scope` theo thế hệ được xoay vòng khi gọi `clear()`, gộp yêu cầu đồng thời (single-flight coalescing) khớp chính sách qua `getShared()` với cơ chế bảo vệ trạng thái sống `canContinue`, `captureEntry()`, cơ chế loại bỏ theo thứ tự ghi `maxEntries` + `maxSizeBytes` (bỏ qua từng mục riêng lẻ vượt quá kích thước tối đa), và tách riêng các yêu cầu đang thực thi khi vô hiệu hóa |
| `RetryManager` | Thử lại và bộ ngắt mạch theo cửa sổ trượt: yêu cầu `idempotent: true` cho HTTP `429` cũng như `408`, `5xx`, lỗi đặt lại kết nối và hết thời gian chờ (tuân thủ `retryDelayFloorMs` tối đa tới `maxDelay` và `2_147_483_647` ms), kiểm tra giới hạn bộ đếm thời gian bằng `RangeError`, cô lập ngoại lệ của observer, và rào chắn các lượt thăm dò trạng thái nửa mở (half-open) |
| `QueryBuilder` | Cấu hình truy vấn dạng chuỗi (fluent): chụp nhanh các tùy chọn và nhân bản `methodInput` cho các lần thử lại hoặc làm mới bằng `.background(interval)`, từ chối kết hợp `.optimistic()` + `.background()`, giới hạn phạm vi `.dedupe(intentId)` theo transport/cache-scope/service/method/intent/optimistic (không bao giờ khử trùng lặp các thao tác ghi lạc quan chỉ dựa trên khóa cache), và áp dụng `.invalidateOn(tags)` khi thành công |
| `ConfigurableProxy` | Cấu hình yêu cầu dạng chuỗi bao quanh một executor |
| `IHttpRequestExecutor` | Hợp đồng adapter để thực thi một yêu cầu đã cấu hình |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | Các kiểu yêu cầu được dùng chung bởi các adapter |
| `HttpCoreLogger` | Hợp đồng ghi nhật ký tối giản |

Các kiểu đi kèm bao gồm `CacheOptions`, `CacheStats`, `RetryOptions`,
`RetryStats`, `CircuitBreakerOptions` và `QueryOptions`.
Điểm truy cập này không export `RequestBatcher`.

Hãy ưu tiên sử dụng [giao diện HTTP của client trên trình duyệt](../frontend/netron/browser.md)
trừ khi bạn đang triển khai một executor. Xác định rõ quyền sở hữu đối với việc
vô hiệu hóa bộ nhớ đệm, hủy bỏ và giải phóng tài nguyên. Chỉ thử lại một yêu cầu có
tác dụng phụ khi hợp đồng tính bất biến (idempotency) của thao tác cho phép.

## Nâng cấp máy chủ và client một cách có chủ đích {#upgrade-server-and-client-deliberately}

Ghim các gói phụ thuộc của ứng dụng và giữ nguyên tệp khóa (lockfile). Biên dịch
dựa trên hợp đồng dự kiến, sau đó kiểm thử một cuộc gọi thực tế và một vòng xử lý lỗi.
Các client đã được triển khai sẽ không tự động nhận hợp đồng mới khi máy chủ được
build lại. Xem [khả năng tương thích](./compatibility.md) và
[tuần tự hóa](../titan/netron/serialization.md).
