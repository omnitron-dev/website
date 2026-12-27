---
id: "vi/titan/modules/storage"
slug: "/vi/docs/titan/modules/storage"
title: "Mô-đun titan-storage"
description: "Lưu trữ đối tượng cục bộ và S3 đằng sau một hợp đồng adapter truyền luồng thống nhất."
locale: "vi"
canonicalId: "titan/modules/storage"
canonicalSha256: "ef5a8cc8e212e2c4"
---

# Mô-đun titan-storage {#titan-storage}

`@omnitron-dev/titan-storage` cung cấp `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `StorageModule` và token tiêm phụ thuộc `STORAGE_ADAPTER`.
Mô-đun này quản lý các byte của đối tượng và vòng đời của adapter. Hồ sơ tài khoản,
phân quyền, tenant, hạn mức, liên kết chia sẻ và siêu dữ liệu ứng dụng vẫn thuộc về mã nguồn ứng dụng.

```ts
import { StorageModule } from '@omnitron-dev/titan-storage';

const storage = StorageModule.forRoot({ backend: 'local' });
// Include `storage` in the application's module imports.
```

Mô-đun đăng ký một adapter được chọn bằng cách sử dụng các phụ thuộc cấu hình và logger của Titan.
Gói này hiện bao gồm các gói phụ thuộc của S3 SDK; việc chọn backend cục bộ sẽ tránh khởi tạo S3 client,
nhưng không loại bỏ các gói đó khỏi quá trình cài đặt. Cả hai adapter đều triển khai cùng một giao diện
truyền luồng phía máy chủ; đây không phải là client tải lên trên trình duyệt.

## Cấu hình và vòng đời {#configuration-and-lifecycle}

| Backend | Cấu hình |
| --- | --- |
| Cục bộ (Local) | `storage.local.basePath`; mặc định là `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; tùy chọn `endpoint`, `region`, `forcePathStyle`, `maxSockets`, `connectionTimeout`, `socketTimeout` |

Nếu không có `storage.s3`, S3 sẽ đọc `S3_ENDPOINT`, `S3_ACCESS_KEY`,
`S3_SECRET_KEY` và `S3_BUCKET` từ biến môi trường. Hãy cung cấp thông tin xác thực
thông qua cấu hình thời gian chạy. Quá trình khởi tạo cục bộ phân giải đường dẫn đã cấu hình dựa trên
thư mục làm việc của ứng dụng mà không tạo tệp. Thao tác lưu trữ đầu tiên sẽ tạo và xác thực thư mục gốc;
các thao tác đồng thời sẽ dùng chung quá trình này. Do đó, một adapter cục bộ không được sử dụng sẽ không chạm
tới hệ thống tệp khi có provider khác phục vụ ứng dụng. Khởi tạo thất bại sẽ trả lỗi tới mọi bên gọi đang chờ
và có thể thử lại sau khi sự cố lưu trữ được khắc phục.

Quá trình khởi tạo S3 sẽ tạo client của nó; quá trình dọn dẹp (teardown) sẽ hủy client đó. Quyền quản lý vòng đời
thuộc về Titan khi adapter được đăng ký dưới dạng một module provider. Bên gọi khởi tạo trực tiếp adapter
phải tự gọi các phương thức vòng đời của nó.

`exists()` trả về `false` đối với một đối tượng không tồn tại. Lỗi quyền truy cập, đường dẫn không an toàn
và siêu dữ liệu bị hỏng vẫn sẽ trả về lỗi. Việc tính toán mức sử dụng sẽ thất bại trên các thư mục không thể đọc được
thay vì trả về một tổng từng phần trông có vẻ đầy đủ.
Hãy giữ dữ liệu bền vững bên ngoài các runtime khép kín của ứng dụng và execution-owner.

## Các thao tác {#operations}

Truyền khóa đối tượng gốc cho S3 adapter khi sao chép. Một khóa như `каталог/a b%20.png` giữ nguyên cả dấu cách lẫn chuỗi `%20` nguyên bản của nó. Adapter sẽ tự mã hóa header sao chép.

| Nhóm chức năng | Phương thức |
| --- | --- |
| Byte đối tượng và siêu dữ liệu | `put`, `get`, `head`, `exists` |
| Liệt kê và sao chép | `list`, `copy` |
| Xóa | `delete`, `deleteMany` kèm lỗi cho từng khóa |
| Phân phối tạm thời | `getSignedUrl` |
| Tải lên nhiều phần | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Mức sử dụng | `getStorageInfo` |

`put` nhận một `Readable` của Node hoặc `Buffer` cùng với `PutOptions`; `get` trả về một
stream kèm siêu dữ liệu nội dung, đồng thời hỗ trợ đọc theo phạm vi byte và đọc có điều kiện.
`list` sử dụng các continuation token và có thể nhóm các tiền tố (prefix). Kết quả sao chép và tải lên
mang theo một ETag và có thể mang theo ID phiên bản của backend. Đừng suy luận tính năng quản lý phiên bản từ
một trường kết quả tùy chọn.

### Đọc/ghi theo luồng và URL có chữ ký {#streaming-and-signed-urls}

```typescript
import { Readable } from 'node:stream';
import type { StorageAdapter } from '@omnitron-dev/titan-storage';

export async function storeAndDownload(storage: StorageAdapter, key: string) {
  const { etag } = await storage.put(key, Readable.from([Buffer.from('report')]), {
    contentType: 'text/plain; charset=utf-8',
    cacheControl: 'private, max-age=60',
    metadata: { source: 'worker' },
  });

  const result = await storage.get(key, { range: { start: 0, end: 5 } });
  const downloadUrl = await storage.getSignedUrl(key, 300); // 5-minute TTL
  return { etag, contentLength: result.contentLength, downloadUrl, stream: result.body };
}
```

### Luồng tải lên nhiều phần {#multipart-upload-flow}

```typescript
import type { StorageAdapter } from '@omnitron-dev/titan-storage';

export async function uploadLargeObject(
  storage: StorageAdapter,
  key: string,
  chunks: Buffer[],
) {
  const { uploadId } = await storage.createMultipartUpload({
    key,
    contentType: 'application/octet-stream',
  });

  try {
    for (let i = 0; i < chunks.length; i++) {
      const body = chunks[i]!;
      await storage.uploadPart({
        uploadId,
        key,
        partNumber: i + 1,
        body,
        contentLength: body.length,
      });
    }

    // Read authoritative part numbers and ETags back from the backend before finalizing.
    const uploaded = await storage.listParts(uploadId, key);
    return await storage.completeMultipartUpload(
      uploadId,
      key,
      uploaded.map(({ partNumber, etag }) => ({ partNumber, etag })),
    );
  } catch (error) {
    await storage.abortMultipartUpload(uploadId, key);
    throw error;
  }
}
```

Đối với lưu trữ cục bộ, hãy cấp cho dịch vụ quyền ghi độc quyền vào thư mục gốc của nó.
Các thao tác đối tượng sẽ từ chối những đường dẫn thoát ra ngoài thư mục gốc và các liên kết tượng trưng (symbolic link) bên dưới
thư mục đó. Thư mục `.uploads` và các tệp phụ `.meta.json` thuộc về adapter.
Một con trỏ liệt kê thuộc về tiền tố và ký tự phân tách (delimiter) đã cấp phát nó.
Một trang đếm cả các đối tượng lẫn các tiền tố được nhóm lại vào giới hạn `maxKeys`.

Một ID tải lên nhiều phần được gắn chặt với khóa đối tượng ban đầu của nó. Bước hoàn tất
xác thực các số thứ tự phần và ETag được cung cấp, rồi lắp ráp đối tượng trên
cùng hệ thống tệp trước khi thay thế nội dung của nó. Một biên nhận phần bị lỗi sẽ giữ nguyên
nội dung trước đó sẵn sàng phục vụ và các phần đã tải lên sẵn sàng để thử lại.

Sử dụng `listParts` để lấy các số thứ tự phần và ETag có thẩm quyền từ backend
trước khi hoàn tất một lượt tải lên nhiều phần. Việc ghi nhận trạng thái tải lên nhiều phần cục bộ nằm trong bộ nhớ
và sẽ bị mất khi tiến trình khởi động lại; hãy sử dụng một backend bền vững khi ràng buộc đó
không thể chấp nhận được. Hành vi URL có chữ ký của adapter cục bộ cũng cần một route phân phối HTTP
trong ứng dụng. Báo cáo mức sử dụng của S3 được lưu đệm (cached); nó không phải là cổng kiểm soát hạn mức nguyên tử.

## Ranh giới ứng dụng {#application-boundary}

Hãy phân giải một khóa đối tượng được phép trước khi gọi adapter. Thực thi quyền sở hữu
tài nguyên, chính sách truy cập, giới hạn tải lên và các thay đổi siêu dữ liệu mang tính giao dịch trong
các dịch vụ ứng dụng. Không bao giờ suy diễn quyền truy cập chỉ từ một thao tác lưu trữ
thành công. Lỗi xóa một phần phải luôn hiển thị rõ ràng đối với các tác vụ dọn dẹp.

Xem [ranh giới cấu thành](../../foundations/composition.md),
[chính sách truy cập dùng chung](../../auth/access-policy.md) và
[chỉ mục API](../../reference/api-index.mdx) để biết đầy đủ các kiểu được xuất ra.
