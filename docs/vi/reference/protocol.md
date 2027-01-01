---
id: "vi/reference/protocol"
slug: "/vi/docs/reference/protocol"
title: "Giao thức và các thành phần HTTP cơ bản"
description: "Các hợp đồng truyền tải dùng chung và cơ chế HTTP được sử dụng bởi máy chủ và trình khách trên trình duyệt."
locale: "vi"
canonicalId: "reference/protocol"
canonicalSha256: "5058269f56c5825e"
---

# Giao thức và các thành phần HTTP cơ bản {#protocol-and-http-primitives}

Hai gói chứa các định nghĩa dùng chung giữa Titan và trình khách trên trình duyệt.
Hầu hết các ứng dụng sử dụng các API cấp cao hơn của
[máy chủ](../titan/netron.md) và [trình khách](../frontend/netron/browser.md).
Các gói này đóng vai trò quan trọng khi bạn xây dựng adapter, kiểm tra hợp đồng truyền tải (wire contract) hoặc chẩn đoán khả năng tương thích.

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| Nhóm export | Mục đích |
| --- | --- |
| `ServiceDescriptor`, `isServiceDescriptor`, `InterfaceOf`, `ServiceMethodName`, `ServiceArguments`, `ServiceResult` | Hợp đồng dịch vụ định kiểu nguồn chân lý duy nhất (single-source-of-truth) được dùng chung trên `@Service(...)`, `netron-browser` và `netron-react` |
| `Uid`, `uuid`, `MAX_UID_VALUE` | Tạo định danh và giới hạn trên đường truyền của nó |
| `Definition`, `Reference` | Định nghĩa dịch vụ và tham chiếu từ xa |
| `ServiceContract`, `ServiceMetadata`, `ServiceMetadataWithContract`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | Các kiểu mô tả dịch vụ dùng chung |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | Khởi tạo gói tin, mã tác vụ (operation code) và các loại luồng (stream) |
| `CORE_TASK_*` (`CORE_TASK_EMIT`, `CORE_TASK_SUBSCRIBE`, `CORE_TASK_UNSUBSCRIBE`, `CORE_TASK_EXPOSE_SERVICE`, `CORE_TASK_UNEXPOSE_SERVICE`, `CORE_TASK_UNREF_SERVICE`, `CORE_TASK_AUTHENTICATE`, `CORE_TASK_QUERY_INTERFACE`, `CORE_TASK_INVALIDATE_CACHE`) | Tên tác vụ truyền tải tường minh dùng chung giữa Titan và các peer trên trình duyệt để bản dựng rút gọn (minified) vẫn giữ nguyên tên định tuyến |
| `RemoteSubscriptions` | Bộ điều phối đăng ký theo từng kết nối dùng chung bởi `RemotePeer` của Titan và `WebSocketPeer` của trình duyệt: gộp các listener đồng thời vào một lệnh `subscribe` từ xa duy nhất, xác nhận các gói `emit` đến trước khi được chấp nhận và đưa tối đa `1000` sự kiện đang chờ (`maxQueued`) vào hàng đợi để phát lại theo đúng thứ tự, loại bỏ các sự kiện trong hàng đợi khi bị từ chối, chuyển hướng lỗi phát lại tới `onReplayError`, và xóa/từ chối các tác vụ đang chờ khi ngắt kết nối |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA`, `decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs` | Phân loại lỗi, giải mã phản hồi lỗi HTTP và các hàm trợ giúp độ trễ `Retry-After` dùng chung ở cả hai đầu |
| `TitanError`, `AggregateError`, `ErrorPool` | Các lỗi có cấu trúc (`TitanError.responseStatus` giữ lại mã trạng thái truyền tải HTTP thô tách biệt với `httpStatus` đã ánh xạ, và không được đưa vào envelope truyền tải RPC) |
| `createError`, `ensureError`, `isErrorCode` | Khởi tạo và thu hẹp kiểu lỗi |
| `isClientError`, `isServerError`, `isRetryableError`, `getErrorCategory`, `toHttpStatus` | Phân loại lỗi cho bên gọi và lớp truyền tải |
| `getErrorName`, `getDefaultMessage` | Tên lỗi ổn định và mô tả dự phòng |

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

Gói này không có phụ thuộc runtime nào. Nó không chỉ là một tập hợp các hằng số dạng số: các định nghĩa dịch vụ, cấu trúc gói tin và hệ thống phân cấp lỗi cũng được dùng chung. Hãy kiểm tra [danh mục API](./api-index.mdx) để biết chính xác các export trong cây mã nguồn hiện tại.

Một gói tin tương thích không tự thiết lập xác thực hay kiểm tra tính hợp lệ của payload nghiệp vụ. Hãy giữ các mối quan tâm đó ở đúng ranh giới đã được tài liệu hóa.
Không gán ý nghĩa riêng cho một mã tác vụ đã tồn tại; cả hai peer phải thống nhất về mọi phần mở rộng giao thức.

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| Export | Trách nhiệm |
| --- | --- |
| `HttpCacheManager` | Cơ chế bộ nhớ đệm HTTP dùng chung: xoay vòng thế hệ `scope` khi gọi `clear()`, gộp các yêu cầu đơn luồng khớp chính sách qua `getShared()` với cơ chế bảo vệ tính sống `canContinue`, `captureEntry()`, thu hồi theo thứ tự ghi dựa trên `maxEntries` + `maxSizeBytes` (bỏ qua từng mục riêng lẻ vượt quá kích thước), và tách rời các yêu cầu đang thực thi khi vô hiệu hóa |
| `RetryManager` | Thử lại và bộ ngắt mạch theo cửa sổ trượt (rolling-window circuit breaker): yêu cầu `idempotent: true` đối với HTTP `429` cũng như `408`, `5xx`, ngắt kết nối (reset) và hết thời gian chờ (tôn trọng `retryDelayFloorMs` lên tới `maxDelay` và `2_147_483_647` ms), kiểm tra giới hạn bộ đếm thời gian bằng `RangeError`, cô lập ngoại lệ của observer, và rào chắn các thăm dò ở trạng thái nửa mở (half-open) |
| `QueryBuilder` | Cấu hình truy vấn theo chuỗi (fluent): chụp nhanh các tùy chọn và nhân bản `methodInput` cho các lần thử lại hoặc làm mới qua `.background(interval)`, từ chối kết hợp `.optimistic()` + `.background()`, giới hạn phạm vi `.dedupe(intentId)` theo lớp truyền tải/phạm vi bộ nhớ đệm/dịch vụ/phương thức/intent/optimistic (không bao giờ khử trùng lặp các thao tác ghi lạc quan chỉ dựa trên khóa bộ nhớ đệm), và áp dụng `.invalidateOn(tags)` khi thành công |
| `ConfigurableProxy` | Cấu hình yêu cầu theo chuỗi bao quanh một executor |
| `IHttpRequestExecutor` | Hợp đồng adapter để thực thi một yêu cầu đã cấu hình |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | Các kiểu yêu cầu được dùng chung bởi các adapter |
| `HttpCoreLogger` | Hợp đồng ghi nhật ký tối thiểu |

Các kiểu đi kèm bao gồm `CacheOptions`, `CacheStats`, `RetryOptions`,
`RetryStats`, `CircuitBreakerOptions` và `QueryOptions` (lưu ý rằng
`QueryOptions.customMiddleware` được khai báo trên kiểu nhưng chưa được triển khai tại
runtime trong `v0.4.46`).
Điểm đầu vào (entry point) này không export `RequestBatcher`.

Hãy ưu tiên sử dụng [giao diện HTTP của trình khách trình duyệt](../frontend/netron/browser.md)
trừ khi bạn đang triển khai một executor. Hãy xác định rõ quyền sở hữu đối với việc vô hiệu hóa bộ nhớ đệm, hủy bỏ và giải phóng tài nguyên. Chỉ thử lại một yêu cầu có tác dụng phụ khi hợp đồng bất biến (idempotency) của tác vụ cho phép điều đó.

## Nâng cấp máy chủ và trình khách một cách có chủ đích {#upgrade-server-and-client-deliberately}

Hãy ghim phiên bản các gói phụ thuộc của ứng dụng và giữ nguyên lockfile. Biên dịch dựa trên
hợp đồng dự kiến, sau đó thực hiện một cuộc gọi thực tế và một luồng khứ hồi lỗi (error round trip).
Các trình khách đã triển khai trước đó sẽ không tự động nhận hợp đồng mới khi máy chủ
được dựng lại. Xem thêm [tính tương thích](./compatibility.md) và
[tuần tự hóa](../titan/netron/serialization.md).
