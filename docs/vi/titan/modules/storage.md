---
id: "vi/titan/modules/storage"
slug: "/vi/docs/titan/modules/storage"
title: "Lưu trữ titan-storage"
description: "Lưu trữ đối tượng cục bộ và S3 đằng sau một hợp đồng adapter streaming duy nhất."
locale: "vi"
canonicalId: "titan/modules/storage"
canonicalSha256: "dbeb31d880c0a5bc"
---

# Mô-đun titan-storage {#titan-storage}

`@omnitron-dev/titan-storage` cung cấp `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `StorageModule` và token tiêm phụ thuộc `STORAGE_ADAPTER`.
Gói này quản lý byte của đối tượng và vòng đời của adapter. Bản ghi tài khoản, phân quyền,
tenant, hạn mức, liên kết chia sẻ và siêu dữ liệu ứng dụng vẫn thuộc về mã nguồn ứng dụng.

```ts
import { Module, Inject, Injectable } from '@omnitron-dev/titan';
import {
  StorageModule,
  STORAGE_ADAPTER,
  type StorageAdapter,
} from '@omnitron-dev/titan-storage';

@Injectable()
class ReportsStore {
  constructor(@Inject(STORAGE_ADAPTER) private readonly storage: StorageAdapter) {}

  async save(key: string, body: Buffer) {
    return this.storage.put(key, body, { contentType: 'application/pdf' });
  }
}

@Module({
  imports: [StorageModule.forRoot({ backend: 'local' })],
  providers: [ReportsStore],
  exports: [ReportsStore],
})
export class ReportsModule {}
```

Mô-đun đăng ký một adapter được chọn bằng các phụ thuộc cấu hình và trình ghi nhật ký
của Titan. Gói này hiện bao gồm các phụ thuộc S3 SDK; việc chọn
backend cục bộ sẽ tránh khởi tạo client S3, nhưng không loại bỏ các gói đó
khỏi quá trình cài đặt. Cả hai adapter đều triển khai cùng một giao diện
streaming phía máy chủ; đây không phải là client tải lên trên trình duyệt.

## Cấu hình và vòng đời {#configuration-and-lifecycle}

| Backend | Cấu hình |
| --- | --- |
| Cục bộ (Local) | `storage.local.basePath`; mặc định là `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; tùy chọn `endpoint`, `region`, `forcePathStyle`, `maxSockets`, `connectionTimeout`, `socketTimeout` |

Nếu `storage.s3` không được thiết lập, S3 sẽ đọc `S3_ENDPOINT`, `S3_ACCESS_KEY`,
`S3_SECRET_KEY` và `S3_BUCKET` từ biến môi trường. Hãy cung cấp thông tin xác thực
thông qua cấu hình runtime. Quá trình khởi tạo cục bộ phân giải đường dẫn đã cấu hình
theo thư mục làm việc của ứng dụng mà không tạo tệp. Thao tác lưu trữ đầu tiên
sẽ tạo và xác thực thư mục gốc; các thao tác đồng thời sẽ dùng chung công việc này.
Do đó, một adapter cục bộ không được sử dụng sẽ không tác động đến hệ thống tệp khi một
provider khác phục vụ ứng dụng. Quá trình khởi tạo thất bại sẽ trả lỗi về cho mọi lời gọi đang chờ
và có thể được thử lại sau khi sự cố lưu trữ đã được khắc phục.

Quá trình khởi tạo S3 tạo client của nó; quá trình dọn dẹp sẽ hủy client đó. Quyền quản lý vòng đời
thuộc về Titan khi adapter được đăng ký dưới dạng một module provider. Nếu bên gọi
tự khởi tạo trực tiếp adapter thì phải tự gọi các phương thức vòng đời của nó.

`exists()` trả về `false` đối với đối tượng không tồn tại. Các lỗi quyền truy cập, đường dẫn không an toàn
và siêu dữ liệu bị hỏng vẫn được báo lỗi. Phép tính mức sử dụng sẽ thất bại khi gặp các thư mục không thể đọc được
thay vì trả về một tổng cục bộ trông có vẻ đầy đủ.
Hãy giữ dữ liệu bền vững bên ngoài các runtime ứng dụng đã đóng gói (sealed) và runtime của execution-owner.

## Các thao tác {#operations}

Hãy truyền khóa đối tượng gốc cho adapter S3 khi sao chép. Một khóa như `каталог/a b%20.png` vẫn giữ nguyên cả dấu cách và chuỗi `%20` nguyên bản của nó. Adapter sẽ tự mã hóa header sao chép.

| Nhóm chức năng | Phương thức |
| --- | --- |
| Byte đối tượng và siêu dữ liệu | `put`, `get`, `head`, `exists` |
| Liệt kê và sao chép | `list`, `copy` |
| Xóa | `delete`, `deleteMany` kèm lỗi cho từng khóa |
| Phân phối tạm thời | `getSignedUrl` |
| Tải lên nhiều phần | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Mức sử dụng | `getStorageInfo` |

`put` nhận vào một Node `Readable` hoặc `Buffer` cùng `PutOptions`; `get` trả về một
stream kèm siêu dữ liệu nội dung, đồng thời hỗ trợ đọc theo phạm vi byte và đọc có điều kiện.
`list` sử dụng các continuation token và có thể nhóm các tiền tố. Kết quả sao chép và tải lên
có mang theo một ETag và có thể có ID phiên bản từ backend. Không suy đoán việc quản lý phiên bản
dựa trên một trường kết quả tùy chọn.

| Hợp đồng tùy chọn | Các trường |
| --- | --- |
| `PutOptions` | `contentType`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start, end? }`), `ifNoneMatch`, `ifModifiedSince` |
| `CopyOptions` | `metadataDirective` (`'COPY' \| 'REPLACE'`), `contentType`, `metadata` |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

`S3Adapter` lưu đệm kết quả của `getStorageInfo()` trong `60_000` ms (`STORAGE_INFO_CACHE_TTL`)
và gom nhóm các lời gọi `deleteMany` theo từng lô `1_000` khóa (`S3_DELETE_BATCH`).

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

Đối với lưu trữ cục bộ, hãy cấp cho dịch vụ quyền ghi độc quyền đối với thư mục gốc của nó.
Các thao tác đối tượng sẽ từ chối những đường dẫn thoát ra ngoài thư mục gốc và các liên kết tượng trưng (symbolic link) bên dưới
nó. Thư mục `.uploads` và các tệp phụ `.meta.json` thuộc quyền quản lý của adapter.
Con trỏ liệt kê gắn liền với tiền tố và dấu phân cách đã tạo ra nó.
Mỗi trang sẽ tính cả các đối tượng và các tiền tố được nhóm vào giới hạn `maxKeys`.

ID của một phiên tải lên nhiều phần được ràng buộc với khóa đối tượng ban đầu của nó. Bước hoàn tất
sẽ xác thực các số thứ tự phần và ETag được cung cấp, đồng thời ghép nối đối tượng trên
cùng hệ thống tệp trước khi thay thế nội dung cũ. Nếu biên nhận phần bị lỗi,
nội dung trước đó vẫn khả dụng và các phần đã tải lên vẫn sẵn sàng để thử lại.

Hãy sử dụng `listParts` để lấy các số thứ tự phần và ETag chính thức từ backend
trước khi hoàn tất một phiên tải lên nhiều phần. Việc ghi nhận trạng thái tải lên nhiều phần ở chế độ cục bộ chỉ nằm trong bộ nhớ
và sẽ bị mất khi tiến trình khởi động lại; hãy sử dụng một backend bền vững nếu không thể chấp nhận
ràng buộc này. Hành vi URL có chữ ký của adapter cục bộ cũng cần một route
phân phối HTTP ở tầng ứng dụng. Báo cáo mức sử dụng của S3 được lưu đệm; nó không phải là một cổng kiểm soát hạn mức nguyên tử.

## Ranh giới ứng dụng {#application-boundary}

Hãy phân giải một khóa đối tượng được phép trước khi gọi adapter. Thực thi quyền
sở hữu tài nguyên, chính sách truy cập, giới hạn tải lên và các thay đổi siêu dữ liệu theo giao dịch trong
các dịch vụ của ứng dụng. Không bao giờ suy diễn quyền truy cập chỉ từ việc một thao tác
lưu trữ thành công. Các lỗi xóa cục bộ một phần phải luôn hiển thị để các tác vụ dọn dẹp có thể xử lý.

Xem [ranh giới kết hợp](../../foundations/composition.md),
[chính sách truy cập dùng chung](../../auth/access-policy.md) và
[mục lục API](../../reference/api-index.mdx) để biết đầy đủ các kiểu được xuất ra.
