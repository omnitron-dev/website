---
id: "vi/titan/modules/storage"
slug: "/vi/docs/titan/modules/storage"
title: "Lưu trữ titan-storage"
description: "Lưu trữ đối tượng cục bộ và S3 thông qua một giao diện adapter streaming thống nhất."
locale: "vi"
canonicalId: "titan/modules/storage"
canonicalSha256: "3106ef0e10469399"
---

# Lưu trữ titan-storage {#titan-storage}

`@omnitron-dev/titan-storage` cung cấp `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `StorageModule` và injection token `STORAGE_ADAPTER`.
Package này quản lý dữ liệu byte của đối tượng và vòng đời của adapter. Các bản ghi tài khoản, phân quyền,
tenant, hạn mức (quota), liên kết chia sẻ và metadata của ứng dụng vẫn thuộc về mã nguồn ứng dụng.

```ts
import { StorageModule } from '@omnitron-dev/titan-storage';

const storage = StorageModule.forRoot({ backend: 'local' });
// Include `storage` in the application's module imports.
```

Module này đăng ký một adapter được chọn bằng cách sử dụng các dependency cấu hình và logger của Titan.
Package hiện tại có bao gồm các dependency của S3 SDK; việc chọn backend cục bộ sẽ tránh khởi tạo S3 client,
nhưng không loại bỏ các package đó khỏi quá trình cài đặt. Cả hai adapter đều triển khai cùng một giao diện
streaming phía server; đây không phải là client tải lên từ trình duyệt.

## Cấu hình và vòng đời {#configuration-and-lifecycle}

| Backend | Cấu hình |
| --- | --- |
| Cục bộ (Local) | `storage.local.basePath`; mặc định là `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; các tùy chọn `endpoint`, `region`, `forcePathStyle`, `maxSockets`, `connectionTimeout`, `socketTimeout` |

Nếu không có `storage.s3`, S3 sẽ đọc `S3_ENDPOINT`, `S3_ACCESS_KEY`,
`S3_SECRET_KEY` và `S3_BUCKET` từ biến môi trường. Hãy cung cấp thông tin xác thực thông qua
cấu hình runtime. Quá trình khởi tạo cục bộ phân giải đường dẫn đã cấu hình dựa trên
thư mục làm việc của ứng dụng mà không tạo tệp. Thao tác lưu trữ đầu tiên sẽ tạo và
xác thực thư mục gốc; các thao tác đồng thời sẽ dùng chung quá trình này.
Do đó, một adapter cục bộ không được sử dụng sẽ không làm thay đổi hệ thống tệp khi có một
provider khác đang phục vụ ứng dụng. Nếu khởi tạo thất bại, lỗi sẽ được trả về cho mọi
caller đang chờ và có thể thử lại sau khi sự cố lưu trữ được khắc phục.

Quá trình khởi tạo S3 sẽ tạo client của nó; quá trình giải phóng (teardown) sẽ hủy client đó.
Quyền quản lý vòng đời thuộc về Titan khi adapter được đăng ký dưới dạng một module provider.
Caller khởi tạo trực tiếp adapter phải tự gọi các phương thức vòng đời của adapter đó.

`exists()` trả về `false` đối với đối tượng không tồn tại. Lỗi phân quyền, đường dẫn không an toàn
và metadata bị hỏng vẫn trả về lỗi. Việc tính toán dung lượng sử dụng sẽ báo lỗi khi gặp thư mục
không thể đọc thay vì trả về một tổng cục bộ trông như đã hoàn chỉnh.
Hãy giữ dữ liệu bền vững bên ngoài các runtime ứng dụng và execution-owner đã được đóng gói (sealed).

## Thao tác {#operations}

Truyền khóa đối tượng (object key) gốc cho S3 adapter khi sao chép. Một key như `каталог/a b%20.png` vẫn giữ nguyên cả dấu cách lẫn chuỗi ký tự `%20`. Adapter sẽ tự mã hóa header sao chép.

| Nhóm chức năng | Phương thức |
| --- | --- |
| Dữ liệu byte và metadata của đối tượng | `put`, `get`, `head`, `exists` |
| Liệt kê và sao chép | `list`, `copy` |
| Xóa | `delete`, `deleteMany` kèm lỗi theo từng key |
| Phân phối tạm thời | `getSignedUrl` |
| Tải lên nhiều phần (Multipart upload) | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Dung lượng sử dụng | `getStorageInfo` |

`put` chấp nhận một Node `Readable` hoặc `Buffer` và `PutOptions`; `get` trả về một
stream kèm metadata nội dung, đồng thời hỗ trợ phạm vi byte (byte range) và đọc có điều kiện.
`list` sử dụng continuation token và có thể nhóm các tiền tố (prefix). Kết quả sao chép và tải lên
mang theo một ETag và có thể có ID phiên bản (version ID) từ backend. Không suy luận tính năng quản lý phiên bản từ
một trường kết quả tùy chọn.

Đối với lưu trữ cục bộ, hãy cấp cho dịch vụ quyền ghi độc quyền đối với thư mục gốc của nó.
Các thao tác đối tượng sẽ từ chối các đường dẫn thoát ra ngoài thư mục gốc và các symbolic link bên dưới
nó. Thư mục `.uploads` và các tệp sidecar `.meta.json` thuộc quyền quản lý của adapter.
Con trỏ liệt kê (listing cursor) gắn liền với prefix và delimiter đã tạo ra nó.
Một trang kết quả tính cả các đối tượng lẫn các prefix được nhóm vào giới hạn `maxKeys`.

Một multipart upload ID được gắn chặt với object key ban đầu của nó. Bước hoàn tất
sẽ xác thực các số thứ tự phần (part number) và ETag được cung cấp, sau đó ghép nối đối tượng trên
cùng hệ thống tệp trước khi thay thế nội dung cũ. Nếu biên nhận phần tải lên bị lỗi,
nội dung trước đó vẫn giữ nguyên khả năng truy cập và các phần đã tải lên vẫn sẵn sàng để thử lại.

Sử dụng `listParts` để lấy các số thứ tự phần và ETag chính thức từ backend
trước khi hoàn tất tải lên nhiều phần. Việc ghi nhận trạng thái multipart cục bộ được lưu trong bộ nhớ
và sẽ bị mất khi tiến trình khởi động lại; hãy sử dụng một backend bền vững nếu không thể chấp nhận giới hạn đó.
Cơ chế signed URL của adapter cục bộ cũng cần một route phân phối HTTP từ phía ứng dụng.
Báo cáo dung lượng sử dụng của S3 được lưu bộ nhớ đệm (cache); đây không phải là cơ chế kiểm soát hạn mức nguyên tử (atomic quota gate).

## Ranh giới ứng dụng {#application-boundary}

Hãy phân giải một object key hợp lệ được cho phép trước khi gọi adapter. Áp đặt quyền sở hữu
tài nguyên, chính sách truy cập, giới hạn tải lên và các thay đổi metadata mang tính giao dịch (transactional) trong
các service của ứng dụng. Không bao giờ suy diễn quyền truy cập chỉ từ việc một thao tác lưu trữ
thành công. Lỗi xóa một phần phải luôn hiển thị rõ cho các tác vụ dọn dẹp (cleanup job).

Xem [ranh giới kết hợp](../../foundations/composition.md),
[chính sách truy cập dùng chung](../../auth/access-policy.md) và
[chỉ mục API](../../reference/api-index.mdx) để biết đầy đủ các kiểu dữ liệu được export.
