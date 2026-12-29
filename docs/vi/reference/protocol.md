---
id: "vi/reference/protocol"
slug: "/vi/docs/reference/protocol"
title: "Giao thức và các thành phần nguyên thủy HTTP"
description: "Các hợp đồng truyền tải dùng chung và cơ chế HTTP được sử dụng bởi máy chủ và client trên trình duyệt."
locale: "vi"
canonicalId: "reference/protocol"
canonicalSha256: "037e958a378e5b0c"
---

# Giao thức và các thành phần nguyên thủy HTTP {#protocol-and-http-primitives}

Hai gói lưu giữ các định nghĩa dùng chung giữa Titan và client trên trình duyệt.
Hầu hết ứng dụng sử dụng các API cấp cao hơn ở phía
[máy chủ](../titan/netron.md) và [client](../frontend/netron/browser.md).
Các gói này trở nên quan trọng khi xây dựng adapter, kiểm tra hợp đồng
truyền tải hoặc chẩn đoán khả năng tương thích.

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| Nhóm export | Mục đích |
| --- | --- |
| `ServiceDescriptor`, `isServiceDescriptor`, `InterfaceOf`, `ServiceMethodName`, `ServiceArguments`, `ServiceResult` | Hợp đồng dịch vụ định kiểu nguồn chân lý duy nhất dùng chung xuyên suốt `@Service(...)`, `netron-browser` và `netron-react` |
| `Uid`, `uuid`, `MAX_UID_VALUE` | Tạo định danh và giới hạn truyền tải của nó |
| `Definition`, `Reference` | Định nghĩa dịch vụ và tham chiếu từ xa |
| `ServiceContract`, `ServiceMetadata`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | Các kiểu mô tả dịch vụ dùng chung |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | Khởi tạo gói tin, mã thao tác và các loại luồng |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA`, `decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs` | Phân loại lỗi, giải mã phản hồi lỗi HTTP và các hàm hỗ trợ độ trễ `Retry-After` dùng chung ở cả hai đầu |
| `TitanError`, `AggregateError`, `ErrorPool` | Lỗi có cấu trúc (`TitanError.responseStatus` giữ nguyên trạng thái truyền tải HTTP thô tách biệt khỏi `httpStatus` đã ánh xạ, được loại trừ khỏi envelope truyền tải RPC) |
| `createError`, `ensureError`, `isErrorCode` | Khởi tạo và thu hẹp kiểu lỗi |
| `isClientError`, `isServerError`, `isRetryableError`, `getErrorCategory`, `toHttpStatus` | Phân loại cho phía gọi và tầng truyền tải |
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

Gói này không có phụ thuộc runtime nào. Nó không chỉ là một tập hợp các
hằng số dạng số: định nghĩa dịch vụ, cấu trúc gói tin và hệ thống phân cấp
lỗi cũng được dùng chung. Hãy kiểm tra [chỉ mục API](./api-index.mdx) để
biết chính xác các export trong cây mã nguồn hiện tại.

Một gói tin tương thích không thiết lập xác thực hay kiểm tra tính hợp lệ
của payload nghiệp vụ. Hãy giữ các mối quan tâm đó ở đúng ranh giới đã
được tài liệu hóa. Không gán ý nghĩa riêng cho một mã thao tác đã tồn tại;
cả hai đầu phải thống nhất về mọi phần mở rộng giao thức.

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| Export | Trách nhiệm |
| --- | --- |
| `HttpCacheManager` | Cơ chế bộ nhớ đệm HTTP dùng chung: `scope` theo thế hệ được xoay vòng khi gọi `clear()`, gộp yêu cầu đồng thời khớp chính sách qua `getShared()` với chốt bảo vệ trạng thái sống `canContinue`, `captureEntry()`, thu hồi theo thứ tự ghi dựa trên `maxEntries` + `maxSizeBytes` (bỏ qua từng mục đơn lẻ vượt quá kích thước) và tách hủy hiệu lực đối với yêu cầu đang thực thi |
| `RetryManager` | Thử lại và bộ ngắt mạch theo cửa sổ trượt: yêu cầu `idempotent: true` cho HTTP `429` cũng như `408`, `5xx`, ngắt kết nối và hết thời gian chờ (tuân thủ `retryDelayFloorMs` lên tới `maxDelay` và `2_147_483_647` ms), kiểm tra giới hạn bộ đếm thời gian bằng `RangeError`, cô lập ngoại lệ của observer và rào chắn các lượt thăm dò trạng thái nửa mở |
| `QueryBuilder` | Cấu hình truy vấn theo chuỗi: chụp nhanh các tùy chọn và nhân bản `methodInput` cho các lần thử lại hoặc làm mới bằng `.background(interval)`, từ chối kết hợp `.optimistic()` + `.background()`, giới hạn phạm vi `.dedupe(intentId)` theo transport/cache-scope/service/method/intent/optimistic (không bao giờ khử trùng lặp các thao tác ghi lạc quan chỉ dựa trên khóa cache) và áp dụng `.invalidateOn(tags)` khi thành công |
| `ConfigurableProxy` | Cấu hình yêu cầu theo chuỗi bao quanh một executor |
| `IHttpRequestExecutor` | Hợp đồng adapter để thực thi một yêu cầu đã cấu hình |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | Các kiểu yêu cầu được dùng chung bởi các adapter |
| `HttpCoreLogger` | Hợp đồng ghi nhật ký tối giản |

Các kiểu đi kèm bao gồm `CacheOptions`, `CacheStats`, `RetryOptions`,
`RetryStats`, `CircuitBreakerOptions` và `QueryOptions`.
Điểm truy cập này không export `RequestBatcher`.

Hãy ưu tiên sử dụng [giao diện HTTP của client trình duyệt](../frontend/netron/browser.md)
trừ khi bạn đang triển khai một executor. Xác định rõ quyền sở hữu cho việc
làm mất hiệu lực cache, hủy bỏ và giải phóng tài nguyên. Chỉ thử lại một
yêu cầu có tác dụng phụ khi hợp đồng bất biến của thao tác cho phép.

## Nâng cấp máy chủ và client một cách có chủ đích {#upgrade-server-and-client-deliberately}

Ghim phiên bản các phụ thuộc của ứng dụng và giữ nguyên lockfile. Biên dịch
theo hợp đồng dự kiến, sau đó kiểm thử một lời gọi thực tế và một chu trình
lỗi khứ hồi. Các client đã triển khai sẵn sẽ không tự nhận hợp đồng mới khi
máy chủ được xây dựng lại. Xem thêm [tính tương thích](./compatibility.md) và
[tuần tự hóa](../titan/netron/serialization.md).
