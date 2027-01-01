---
id: "vi/titan/modules/storage"
slug: "/vi/docs/titan/modules/storage"
title: "Lưu trữ titan-storage"
description: "Lưu trữ đối tượng cục bộ và S3 thông qua một hợp đồng adapter truyền luồng thống nhất."
locale: "vi"
canonicalId: "titan/modules/storage"
canonicalSha256: "882ffdfa6da728d1"
---

# Lưu trữ titan-storage {#titan-storage}

`@omnitron-dev/titan-storage` cung cấp `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `StorageModule` và token tiêm phụ thuộc `STORAGE_ADAPTER`.
Gói này quản lý dữ liệu byte của đối tượng và vòng đời của adapter. Hồ sơ tài khoản, phân quyền,
tenant, hạn mức (quota), liên kết chia sẻ và siêu dữ liệu ứng dụng vẫn thuộc phần mã ứng dụng.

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

Mô-đun cung cấp `StorageModule.forRoot({ backend: 's3' | 'local' })` (không có
tùy chọn `forRootAsync` hay `isGlobal`) và đăng ký một adapter được chọn bằng cách sử dụng
các phụ thuộc cấu hình và logger của Titan. Gói này hiện bao gồm các phụ thuộc S3
SDK; việc chọn backend cục bộ sẽ tránh khởi tạo S3 client,
nhưng không loại bỏ các gói đó khỏi quá trình cài đặt. Cả hai adapter đều triển khai
cùng một giao diện truyền luồng phía máy chủ; đây không phải là client tải lên từ trình duyệt.

## Cấu hình và vòng đời {#configuration-and-lifecycle}

| Backend | Cấu hình |
| --- | --- |
| Local | `storage.local.basePath`; mặc định là `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; tùy chọn `endpoint`, `region` (`'us-east-1'`), `forcePathStyle` (`true`), `maxSockets` (`200`), `connectionTimeout` (`5000`), `socketTimeout` (`30000`) |

Nếu `storage.s3` không được cung cấp, S3 sẽ đọc `S3_ENDPOINT`, `S3_ACCESS_KEY`,
`S3_SECRET_KEY` và `S3_BUCKET` từ biến môi trường — cả bốn biến đều phải
được thiết lập nếu không quá trình khởi tạo sẽ ném lỗi. Hãy truyền thông tin xác thực thông qua
cấu hình thời gian chạy. Quá trình khởi tạo cục bộ phân giải đường dẫn đã cấu hình dựa trên
thư mục làm việc của ứng dụng mà không tạo tệp. Thao tác lưu trữ đầu tiên
sẽ tạo và xác thực thư mục gốc; các thao tác đồng thời sẽ dùng chung quá trình này.
Do đó, một adapter cục bộ không được sử dụng sẽ không chạm tới hệ thống tệp khi một
provider khác đang phục vụ ứng dụng. Lỗi khởi tạo sẽ được trả về cho mọi caller đang
chờ và có thể thử lại sau khi sự cố lưu trữ được khắc phục.

Quá trình khởi tạo S3 tạo client của nó; quá trình hủy sẽ phá hủy client đó. Quyền quản lý
vòng đời thuộc về Titan khi adapter được đăng ký làm một module provider. Caller
khởi tạo trực tiếp adapter phải tự gọi các phương thức vòng đời của nó.

Cả `LocalAdapter.exists()` và `S3Adapter.exists()` đều trả về `false` **chỉ**
khi đối tượng không tồn tại (`ENOENT` ở cục bộ; HTTP 404 `NotFound` hoặc `NoSuchKey` trên
S3), đồng thời cho phép các lỗi phân quyền (403), đường dẫn không an toàn, lỗi kết nối
và các lỗi mơ hồ tiếp tục lan truyền. Việc tính toán
mức sử dụng sẽ thất bại khi gặp thư mục không thể đọc thay vì trả về một tổng cục bộ
có vẻ đầy đủ. Hãy giữ dữ liệu bền vững bên ngoài các runtime ứng dụng và
execution-owner đã được đóng gói kín (sealed).

## Các thao tác {#operations}

Truyền khóa đối tượng (object key) gốc cho S3 adapter khi sao chép. Một khóa như `каталог/a b%20.png` vẫn giữ nguyên cả dấu cách và chuỗi `%20` theo đúng nguyên văn. Adapter sẽ tự mã hóa header sao chép.

| Bề mặt | Phương thức |
| --- | --- |
| Dữ liệu byte và siêu dữ liệu đối tượng | `put`, `get`, `head`, `exists` |
| Liệt kê và sao chép | `list`, `copy` |
| Xóa | `delete`, `deleteMany` với lỗi chi tiết theo từng khóa |
| Phân phối tạm thời | `getSignedUrl` |
| Tải lên nhiều phần (multipart) | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Mức sử dụng | `getStorageInfo` |

`put` nhận một Node `Readable` hoặc `Buffer` và `PutOptions`; `get` trả về một
luồng (stream) kèm siêu dữ liệu nội dung, đồng thời hỗ trợ đọc theo phạm vi byte và đọc có điều kiện.
`list` sử dụng continuation token và có thể nhóm các tiền tố. Kết quả sao chép và tải lên
mang theo một ETag và có thể mang theo version ID của backend. Không suy diễn khả năng quản lý phiên bản từ
một trường kết quả tùy chọn.

| Hợp đồng tùy chọn | Các trường |
| --- | --- |
| `PutOptions` | `contentType`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start: number; end: number }`), `ifNoneMatch`, `ifModifiedSince`, `signal?: AbortSignal` |
| `HeadOptions` | `signal?: AbortSignal` |
| `CopyOptions` | `sourceKey`, `destinationKey`, `metadata`, `metadataDirective` (`'COPY' \| 'REPLACE'`) |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

`get(key, { signal })` và `head(key, { signal })` chấp nhận một `AbortSignal` trên
cả `S3Adapter` và `LocalAdapter`: việc hủy (abort) sẽ hủy bỏ các yêu cầu SDK hoặc hệ thống tệp
đang chờ, phá hủy một luồng S3 chưa được tiếp nhận giữa chừng phần header, và dừng luồng
trả về (bao gồm cả các thao tác đọc theo phạm vi byte).

`S3Adapter` lưu đệm (cache) kết quả `getStorageInfo()` trong `60_000` ms (`STORAGE_INFO_CACHE_TTL`),
gộp các lượt quét bucket nguội (cold bucket scan) đồng thời giữa nhiều caller (chỉ ghi vào bộ nhớ đệm
khi duyệt hoàn tất, trả về bản sao nông (shallow copy), và hủy các lượt quét đang hoạt động khi gọi
`onDestroy()` hoặc khởi tạo lại), gom nhóm các lệnh gọi `deleteMany` theo từng lô `1_000` khóa
(`S3_DELETE_BATCH`), từ chối các token phân trang S3 bị thiếu, trống, lặp vòng hoặc không tiến triển
trên `list()`, `listParts()` và `getStorageInfo()`, và
trả về `contentType: ''` trên các mục của `list()` (hãy dùng `head()` để lấy content type đã lưu). Kiểm tra các bộ đếm truyền tải đọc S3 và hàng đợi socket của HTTP agent thông qua
`S3Adapter.getReadMetrics(): S3ReadMetrics` (cung cấp các giá trị số `S3ReadCounters`
cho `GET`/`HEAD`/`LIST` cùng với `pool: { active, idle, queued }`, loại trừ
`ListParts` và các waiter đã bị hủy, không chứa khóa, bucket, endpoint hoặc header). Trên `LocalAdapter`, `put()` tính toán MD5 ETag và bỏ qua
`checksumSHA256` / `contentLength`; `get()` ném `new Error('Not Modified')`
khi điều kiện không khớp; `list()` đặt mặc định `maxKeys` là `1000` (ném
`RangeError` khi gặp giá trị không hợp lệ); `uploadPart()` xác thực `partNumber` trong khoảng `1..10000`; và `getSignedUrl()`
trả về một URI `file` cục bộ giữ chỗ mang theo `?expires=<ms>`.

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
Các thao tác đối tượng sẽ từ chối các đường dẫn thoát ra ngoài thư mục gốc và các liên kết tượng trưng (symbolic link) bên dưới
nó. Thư mục `.uploads` và các tệp phụ `.meta.json` thuộc quyền quản lý của adapter.
Một con trỏ liệt kê (listing cursor) gắn liền với tiền tố (prefix) và ký tự phân tách (delimiter) đã cấp phát nó.
Một trang sẽ tính cả đối tượng lẫn các tiền tố được nhóm vào giới hạn `maxKeys`.

Một ID tải lên nhiều phần được gắn với khóa đối tượng gốc của nó. Bước hoàn tất
sẽ xác thực các số thứ tự phần (part number) và ETag được cung cấp, rồi lắp ghép đối tượng trên
cùng hệ thống tệp trước khi thay thế nội dung của nó. Một biên nhận phần bị lỗi sẽ giữ nguyên
nội dung trước đó khả dụng và giữ các phần đã tải lên sẵn sàng để thử lại.

Hãy dùng `listParts` để lấy các số thứ tự phần và ETag chuẩn xác từ backend
trước khi hoàn tất một phiên tải lên nhiều phần. Việc ghi nhận trạng thái tải lên nhiều phần cục bộ nằm trong bộ nhớ
và sẽ mất khi tiến trình khởi động lại; hãy sử dụng một backend bền vững nếu ràng buộc đó là không thể
chấp nhận. Hành vi URL có chữ ký của adapter cục bộ cũng cần một route phân phối HTTP
trong ứng dụng. Báo cáo mức sử dụng của S3 được lưu đệm; nó không phải là một cổng kiểm tra hạn mức nguyên tử (atomic quota gate).

## Ranh giới ứng dụng {#application-boundary}

Hãy phân giải một khóa đối tượng hợp lệ trước khi gọi adapter. Thực thi quyền sở hữu
tài nguyên, chính sách truy cập, giới hạn tải lên và các thay đổi siêu dữ liệu mang tính giao dịch trong
các dịch vụ ứng dụng. Không bao giờ suy diễn quyền truy cập chỉ từ việc một
thao tác lưu trữ thành công. Các lỗi xóa một phần phải luôn hiển thị rõ ràng cho các tác vụ dọn dẹp.

Xem [ranh giới cấu thành](../../foundations/composition.md),
[chính sách truy cập dùng chung](../../auth/access-policy.md) và
[chỉ mục API](../../reference/api-index.mdx) để biết đầy đủ các kiểu dữ liệu được xuất.
