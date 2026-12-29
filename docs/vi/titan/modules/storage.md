---
id: "vi/titan/modules/storage"
slug: "/vi/docs/titan/modules/storage"
title: "Mô-đun lưu trữ titan-storage"
description: "Lưu trữ đối tượng cục bộ và S3 đằng sau một hợp đồng bộ chuyển đổi dạng luồng thống nhất."
locale: "vi"
canonicalId: "titan/modules/storage"
canonicalSha256: "47f8104d7ea852eb"
---

# Mô-đun lưu trữ titan-storage {#titan-storage}

`@omnitron-dev/titan-storage` cung cấp `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `StorageModule` và token tiêm phụ thuộc `STORAGE_ADAPTER`.
Gói này quản lý byte của đối tượng và vòng đời bộ chuyển đổi. Bản ghi tài khoản, phân quyền,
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

Mô-đun cung cấp `StorageModule.forRoot({ backend: 's3' | 'local' })` (không có tùy chọn
`forRootAsync` hay `isGlobal`) và đăng ký một bộ chuyển đổi được chọn bằng cách sử dụng
các phụ thuộc cấu hình và trình ghi nhật ký của Titan. Gói này hiện bao gồm các phụ thuộc
S3 SDK; việc chọn backend cục bộ sẽ tránh khởi tạo S3 client,
nhưng không loại bỏ các gói đó khỏi quá trình cài đặt. Cả hai bộ chuyển đổi đều triển khai
cùng một giao diện truyền luồng phía máy chủ; đây không phải là client tải lên từ trình duyệt.

## Cấu hình và vòng đời {#configuration-and-lifecycle}

| Backend | Cấu hình |
| --- | --- |
| Cục bộ (Local) | `storage.local.basePath`; mặc định là `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; tùy chọn `endpoint`, `region` (`'us-east-1'`), `forcePathStyle` (`true`), `maxSockets` (`200`), `connectionTimeout` (`5000`), `socketTimeout` (`30000`) |

Nếu `storage.s3` không tồn tại, S3 sẽ đọc `S3_ENDPOINT`, `S3_ACCESS_KEY`,
`S3_SECRET_KEY` và `S3_BUCKET` từ biến môi trường — cả bốn biến đều phải
được thiết lập nếu không quá trình khởi tạo sẽ ném ra lỗi. Hãy cung cấp thông tin xác thực thông qua
cấu hình runtime. Quá trình khởi tạo cục bộ phân giải đường dẫn đã cấu hình dựa trên
thư mục làm việc của ứng dụng mà không tạo tệp. Thao tác lưu trữ đầu tiên
sẽ tạo và xác thực thư mục gốc; các thao tác đồng thời sẽ dùng chung công việc này.
Do đó, một bộ chuyển đổi cục bộ chưa sử dụng sẽ giữ nguyên hệ thống tệp khi một nhà cung cấp khác
đang phục vụ ứng dụng. Lỗi khởi tạo sẽ được truyền tới mọi bên gọi đang chờ
và có thể thử lại sau khi sự cố lưu trữ đã được khắc phục.

Quá trình khởi tạo S3 tạo client của nó; quá trình dọn dẹp (teardown) sẽ hủy client đó. Quyền sở hữu vòng đời
thuộc về Titan khi bộ chuyển đổi được đăng ký dưới dạng provider của mô-đun. Bên gọi
khởi tạo trực tiếp một bộ chuyển đổi phải tự gọi vòng đời của nó.

`LocalAdapter.exists()` trả về `false` đối với đối tượng bị thiếu, trong khi vẫn để
lỗi quyền truy cập, đường dẫn không an toàn và siêu dữ liệu bị hỏng lan truyền dưới dạng lỗi.
`S3Adapter.exists()` trả về `false` khi có bất kỳ lỗi `HeadObject` nào (bao gồm lỗi xác thực,
quyền truy cập hoặc mạng), vì vậy hãy kiểm tra trực tiếp `head()` khi bạn cần
phân biệt giữa đối tượng bị thiếu với lỗi truyền tải hoặc thông tin xác thực. Phép tính mức sử dụng
sẽ thất bại trên các thư mục không thể đọc thay vì trả về một tổng cục bộ trông như đã hoàn chỉnh.
Hãy lưu giữ dữ liệu bền vững bên ngoài các runtime ứng dụng và execution-owner đã đóng gói.

## Các thao tác {#operations}

Truyền khóa đối tượng gốc cho bộ chuyển đổi S3 khi sao chép. Một khóa như `каталог/a b%20.png` giữ nguyên cả dấu cách lẫn chuỗi `%20` nguyên văn của nó. Bộ chuyển đổi sẽ tự mã hóa header sao chép.

| Bề mặt | Các phương thức |
| --- | --- |
| Byte đối tượng và siêu dữ liệu | `put`, `get`, `head`, `exists` |
| Liệt kê và sao chép | `list`, `copy` |
| Xóa | `delete`, `deleteMany` kèm lỗi theo từng khóa |
| Phân phối tạm thời | `getSignedUrl` |
| Tải lên nhiều phần | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Mức sử dụng | `getStorageInfo` |

`put` chấp nhận một `Readable` hoặc `Buffer` của Node và `PutOptions`; `get` trả về một
luồng kèm siêu dữ liệu nội dung, đồng thời hỗ trợ phạm vi byte và đọc có điều kiện.
`list` sử dụng token tiếp tục (continuation token) và có thể nhóm các tiền tố. Kết quả sao chép và tải lên
mang theo một ETag và có thể mang theo ID phiên bản của backend. Không suy luận tính năng quản lý phiên bản từ
một trường kết quả tùy chọn.

| Hợp đồng tùy chọn | Các trường |
| --- | --- |
| `PutOptions` | `contentType`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start: number; end: number }`), `ifNoneMatch`, `ifModifiedSince` |
| `CopyOptions` | `sourceKey`, `destinationKey`, `metadata`, `metadataDirective` (`'COPY' \| 'REPLACE'`) |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

`S3Adapter` lưu bộ nhớ đệm cho kết quả `getStorageInfo()` trong `60_000` ms (`STORAGE_INFO_CACHE_TTL`),
gom nhóm các lời gọi `deleteMany` thành từng đợt `1_000` khóa (`S3_DELETE_BATCH`), và
trả về `contentType: ''` trên các mục của `list()` (hãy dùng `head()` để lấy loại nội dung
đã lưu trữ). Trên `LocalAdapter`, `put()` tính toán MD5 ETag và bỏ qua
`checksumSHA256` / `contentLength`; `get()` ném ra `new Error('Not Modified')`
khi không khớp điều kiện; `list()` đặt mặc định `maxKeys` là `1000` (ném ra
`RangeError` khi gặp giá trị không hợp lệ); `uploadPart()` xác thực `partNumber` nằm trong khoảng `1..10000`; và `getSignedUrl()`
trả về một URI `file` cục bộ giữ chỗ mang tham số `?expires=<ms>`.

### Đọc/ghi luồng và URL có chữ ký {#streaming-and-signed-urls}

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
Các thao tác đối tượng sẽ từ chối những đường dẫn thoát ra khỏi thư mục gốc và các liên kết tượng trưng (symbolic link) bên dưới
nó. Thư mục `.uploads` và các tệp phụ `.meta.json` thuộc về bộ chuyển đổi.
Một con trỏ liệt kê thuộc về tiền tố và dấu phân cách đã cấp phát nó.
Một trang sẽ tính cả đối tượng lẫn các tiền tố đã nhóm vào giới hạn `maxKeys`.

ID tải lên nhiều phần được gắn chặt với khóa đối tượng ban đầu của nó. Bước hoàn tất
sẽ xác thực các số thứ tự phần và ETag được cung cấp, rồi ghép nối đối tượng trên
cùng hệ thống tệp trước khi thay thế nội dung của nó. Biên nhận phần bị lỗi sẽ giữ nguyên
nội dung trước đó ở trạng thái khả dụng và giữ các phần đã tải lên sẵn sàng để thử lại.

Sử dụng `listParts` để lấy số thứ tự phần và ETag có thẩm quyền từ backend
trước khi hoàn tất quá trình tải lên nhiều phần. Việc ghi sổ tải lên nhiều phần cục bộ nằm trong bộ nhớ
và sẽ bị mất khi khởi động lại tiến trình; hãy sử dụng backend bền vững khi ràng buộc đó là
không thể chấp nhận được. Hành vi URL có chữ ký của bộ chuyển đổi cục bộ cũng cần một route
phân phối HTTP ở tầng ứng dụng. Báo cáo mức sử dụng của S3 được lưu bộ nhớ đệm; nó không phải là cổng kiểm tra hạn mức nguyên tử.

## Ranh giới ứng dụng {#application-boundary}

Hãy phân giải khóa đối tượng được phép trước khi gọi bộ chuyển đổi. Thực thi quyền sở hữu
tài nguyên, chính sách truy cập, giới hạn tải lên và các thay đổi siêu dữ liệu mang tính giao dịch trong
các dịch vụ ứng dụng. Không bao giờ suy diễn quyền truy cập chỉ dựa trên một thao tác lưu trữ
thành công. Lỗi xóa một phần phải luôn hiển thị rõ cho các tác vụ dọn dẹp.

Xem [ranh giới cấu thành](../../foundations/composition.md),
[chính sách truy cập dùng chung](../../auth/access-policy.md) và
[mục lục API](../../reference/api-index.mdx) để biết đầy đủ các kiểu được xuất ra.
