---
id: "vi/titan/modules/storage"
slug: "/vi/docs/titan/modules/storage"
title: "Lưu trữ titan-storage"
description: "Lưu trữ đối tượng cục bộ và S3 thông qua một hợp đồng adapter streaming thống nhất."
locale: "vi"
canonicalId: "titan/modules/storage"
canonicalSha256: "e1a9899d2412659e"
---

# Lưu trữ titan-storage {#titan-storage}

`@omnitron-dev/titan-storage` cung cấp `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `S3Destination`, `S3PutOutcomeUnknownError`,
`S3PutAcknowledgementError`, `StorageModule` và token tiêm phụ thuộc
`STORAGE_ADAPTER`. Gói này quản lý dữ liệu byte của đối tượng và vòng đời của
adapter. Hồ sơ tài khoản, phân quyền, tenant, hạn mức, liên kết chia sẻ và
siêu dữ liệu ứng dụng vẫn thuộc về mã nguồn của ứng dụng.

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
tùy chọn `forRootAsync` hay `isGlobal`) và đăng ký một adapter được chọn bằng
các phụ thuộc cấu hình và logger của Titan. Gói này hiện bao gồm các thư viện
phụ thuộc của S3 SDK; việc chọn backend cục bộ sẽ tránh khởi tạo S3 client,
nhưng không loại bỏ các gói đó khỏi cài đặt. Cả hai adapter đều triển khai cùng
một giao diện streaming phía máy chủ; đây không phải là client tải lên từ trình
duyệt.

## Cấu hình và vòng đời {#configuration-and-lifecycle}

| Backend | Cấu hình |
| --- | --- |
| Local | `storage.local.basePath`; mặc định là `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; tùy chọn `endpoint`, `region` (`'us-east-1'`), `forcePathStyle` (`true`), `maxSockets` (`200`), `connectionTimeout` (`5000`), `socketTimeout` (`30000`) |

Nếu `storage.s3` không có mặt, S3 sẽ đọc `S3_ENDPOINT`, `S3_ACCESS_KEY`,
`S3_SECRET_KEY` và `S3_BUCKET` từ biến môi trường — cả bốn biến này phải được
thiết lập, nếu không quá trình khởi tạo sẽ ném lỗi. Cung cấp thông tin xác thực
thông qua cấu hình runtime. Quá trình khởi tạo cục bộ phân giải đường dẫn đã
cấu hình theo thư mục làm việc của ứng dụng mà không tạo tệp. Thao tác lưu trữ
đầu tiên sẽ tạo và xác thực thư mục gốc; các thao tác đồng thời chia sẻ công
việc này. Do đó, một adapter cục bộ không được sử dụng sẽ giữ nguyên hệ thống
tệp khi một provider khác phục vụ ứng dụng. Quá trình khởi tạo thất bại sẽ trả
lỗi tới mọi caller đang chờ và có thể được thử lại sau khi sự cố lưu trữ đã
được khắc phục.

Quá trình khởi tạo S3 tạo ra hai SDK client dùng chung một HTTP socket pool —
client thử lại tiêu chuẩn và một client dành riêng cho lần thử duy nhất đối với
các thao tác ghi `singleAttempt: true` — và không ghi log giá trị bucket hay
endpoint nào. `toJSON()` trả về `{ backend: 's3' }` để việc tuần tự hóa adapter
không thể làm rò rỉ cấu hình, thông tin xác thực hay các client. `onDestroy()`
hủy cả hai client và xóa đích đang hoạt động. Quyền sở hữu vòng đời thuộc về
Titan khi adapter được đăng ký làm một provider của mô-đun. Caller khởi tạo
trực tiếp adapter phải tự gọi các phương thức vòng đời của nó.

### Ghim đích S3 {#pinning-an-s3-destination}

Khi các thao tác lưu trữ phải nhắm đến một bucket và endpoint đã được rà soát —
không bao giờ là endpoint AWS mặc định của môi trường hay một cấu hình runtime
bị chỉnh sửa — hãy ghim một `S3Destination` (`endpoint`, `bucket`, `region`,
`forcePathStyle`) được nạp từ một kế hoạch tin cậy độc lập:

- `S3Adapter.createVerified(config, logger, expected)` khởi tạo một adapter mới
  và xác minh tuyến đường đang hoạt động của nó mà không thực hiện lời gọi mạng
  nào, đồng thời hủy adapter nếu xác minh thất bại (caller vẫn chịu trách nhiệm
  gọi `onDestroy()`).
- Trên một adapter được tiêm qua DI, hãy thu hẹp kiểu với
  `storage instanceof S3Adapter` và gọi `storage.assertDestination(expected)` sau
  khi khởi tạo.
- `endpoint` phải là một origin HTTP hoặc HTTPS tường minh, không chứa thông tin
  xác thực (không có userinfo, tiền tố đường dẫn, chuỗi truy vấn hoặc
  fragment); `bucket`, `region` (mặc định `'us-east-1'`) và `forcePathStyle`
  (mặc định `true`) phải khớp chính xác.
- Sau khi được ghim, middleware xác minh cả cấu hình hiện tại và yêu cầu HTTP
  đã phân giải (`protocol`, `hostname`, `port` và tiền tố đường dẫn bucket)
  trước mọi lần điều phối qua SDK — **bao gồm cả các lần thử lại**,
  `getSignedUrl()` và `getStorageInfo()` (ngay cả trước khi trả về dung lượng
  đã lưu trong bộ nhớ đệm).
- Mọi sự sai lệch đích, tuyến đường không hợp lệ hoặc trôi dạt cấu hình đều
  ném ra lỗi đã được làm sạch `S3 destination is unavailable or has changed` mà
  không làm rò rỉ thông tin xác thực, URL hay tên bucket. Một adapter đã ghim sẽ
  từ chối khởi tạo lại (`onInit()` ném lỗi ngay cả sau `onDestroy()`); hãy khởi
  tạo một `S3Adapter` mới sau khi thay đổi cài đặt hoặc xoay vòng thông tin xác
  thực.

Việc ghim xác minh tuyến đường yêu cầu đã phân giải đối chiếu với kế hoạch kỳ
vọng của bạn; nó không thể nhận biết thành phần đứng sau tên DNS hay proxy,
không thể hủy một yêu cầu đã được gửi đi hoặc chứng minh quyền hạn của caller.

```ts
import {
  S3Adapter,
  type S3Destination,
} from '@omnitron-dev/titan-storage';
import type { ConfigService } from '@omnitron-dev/titan/module/config';
import type { ILoggerModule } from '@omnitron-dev/titan/module/logger';

const expected: S3Destination = {
  endpoint: 'https://s3.internal.example:9000',
  bucket: 'approved-artifacts',
  region: 'us-east-1',
  forcePathStyle: true,
};

export async function withPinnedStorage<T>(
  config: ConfigService,
  logger: ILoggerModule,
  work: (storage: S3Adapter) => Promise<T>,
): Promise<T> {
  const storage = await S3Adapter.createVerified(config, logger, expected);
  try {
    return await work(storage);
  } finally {
    storage.onDestroy();
  }
}
```

Cả `LocalAdapter.exists()` và `S3Adapter.exists()` **chỉ** trả về `false` khi
đối tượng không tồn tại (`ENOENT` ở cục bộ; HTTP 404 `NotFound` hoặc
`NoSuchKey` trên S3), trong khi vẫn để các lỗi phân quyền (403), đường dẫn
không an toàn, lỗi kết nối và các lỗi mơ hồ lan truyền ra ngoài. Việc tính
toán dung lượng sử dụng sẽ thất bại trên các thư mục không thể đọc thay vì trả
về một tổng cục bộ trông như đã hoàn chỉnh. Hãy giữ dữ liệu bền vững bên ngoài
các runtime ứng dụng và execution-owner đã niêm phong.

## Các thao tác {#operations}

Truyền khóa đối tượng gốc cho S3 adapter khi sao chép. Một khóa như
`каталог/a b%20.png` giữ nguyên cả dấu cách và chuỗi ký tự `%20` theo đúng nghĩa
đen. Adapter sẽ tự mã hóa header sao chép.

| Nhóm chức năng | Phương thức |
| --- | --- |
| Dữ liệu byte và siêu dữ liệu đối tượng | `put`, `get`, `head`, `exists` |
| Liệt kê và sao chép | `list`, `copy` |
| Xóa | `delete`, `deleteMany` kèm lỗi theo từng khóa |
| Cung cấp tạm thời | `getSignedUrl` |
| Tải lên nhiều phần | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Dung lượng sử dụng | `getStorageInfo` |

`put` chấp nhận một `Readable` của Node hoặc `Buffer` và `PutOptions`; `get` trả
về một luồng kèm siêu dữ liệu nội dung và hỗ trợ dải byte cũng như đọc có điều
kiện. `list` sử dụng các token tiếp tục (continuation token) và có thể nhóm theo
tiền tố. Kết quả sao chép và tải lên mang theo một ETag và có thể mang theo ID
phiên bản của backend. Không suy luận việc hỗ trợ phiên bản chỉ từ một trường
kết quả tùy chọn.

| Hợp đồng tùy chọn | Các trường |
| --- | --- |
| `PutOptions` | `contentType`, `singleAttempt?: boolean`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start: number; end: number }`), `ifNoneMatch`, `ifModifiedSince`, `signal?: AbortSignal` |
| `HeadOptions` | `signal?: AbortSignal` |
| `CopyOptions` | `sourceKey`, `destinationKey`, `metadata`, `metadataDirective` (`'COPY' \| 'REPLACE'`) |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

`get(key, { signal })` và `head(key, { signal })` chấp nhận một `AbortSignal`
trên cả `S3Adapter` và `LocalAdapter`: việc hủy tín hiệu sẽ hủy bỏ các yêu cầu
SDK hoặc hệ thống tệp đang chờ, phá hủy luồng S3 chưa được tiếp nhận ngay giữa
lúc đọc header, và dừng luồng được trả về (bao gồm cả các thao tác đọc theo dải
byte).

`S3Adapter` lưu đệm kết quả của `getStorageInfo()` trong `60_000` ms
(`STORAGE_INFO_CACHE_TTL`), hợp nhất các lần quét bucket nguội diễn ra đồng thời
giữa các caller (chỉ đưa vào bộ nhớ đệm khi quét hoàn tất toàn bộ, trả về các
bản sao nông, và hủy các lượt quét đang chạy khi gọi `onDestroy()` hoặc khởi tạo
lại), từ chối các token phân trang S3 bị thiếu, trống, lặp vòng hoặc không tiến
triển trên `list()`, `listParts()` và `getStorageInfo()`, đồng thời trả về
`contentType: ''` trên các mục của `list()` (hãy dùng `head()` để lấy kiểu nội
dung đã lưu). Kiểm tra bộ đếm truyền tải đọc S3 và hàng đợi socket của HTTP
agent thông qua `S3Adapter.getReadMetrics(): S3ReadMetrics` (cung cấp
`S3ReadCounters` dạng số cho `GET`/`HEAD`/`LIST` cùng với
`pool: { active, idle, queued }`, loại trừ `ListParts` và các tiến trình chờ đã
hủy, không chứa khóa, bucket, endpoint hay header). Trên `LocalAdapter`, `put()`
tính toán MD5 ETag và bỏ qua `checksumSHA256`, `contentLength` và
`singleAttempt`; `get()` ném `new Error('Not Modified')` khi không khớp điều
kiện; `list()` mặc định `maxKeys` là `1000` (ném `RangeError` với giá trị không
hợp lệ); `uploadPart()` xác thực `partNumber` trong khoảng `1..10000`; và
`getSignedUrl()` trả về một URI `file` cục bộ giữ chỗ mang theo `?expires=<ms>`.

### Tải lên S3 thử một lần {#single-attempt-s3-uploads}

Truyền `singleAttempt: true` trong `PutOptions` khi một thao tác tải lên thuộc
về tác vụ có kiểm soát năng lực hoặc theo dõi tính bất biến (idempotency) và S3
SDK không được phép tự động thử lại `PutObject`. Adapter gửi yêu cầu đó qua
client cô lập của nó (`maxAttempts: 1`, `followRegionRedirects: false`) mà không
ảnh hưởng đến các thao tác PUT thông thường, thao tác đọc, sao chép, tải lên
nhiều phần hoặc các caller đồng thời khác.

- **Lỗi trước khi điều phối hoặc từ chối tường minh** được lan truyền nguyên vẹn:
  lỗi xác thực, ký tên hoặc lỗi đích đã ghim trước khi gửi qua mạng, HTTP `3xx`
  (bao gồm `301`/`307` mà không đi theo chuyển hướng), lỗi `4xx` tường minh
  ngoại trừ `408`, HTTP `507` và `XMinioStorageFull`.
- **Lỗi mơ hồ sau khi điều phối** (kết nối bị ngắt, `408`, `5xx` khác ngoài
  `507`/`XMinioStorageFull`) ném `S3PutOutcomeUnknownError`
  (`code: 'S3_PUT_OUTCOME_UNKNOWN'`, giữ nguyên `cause`; `error.key` trả về
  khóa đối tượng trong khi vẫn giữ nó nằm ngoài `error.message` và quá trình
  tuần tự hóa JSON).
- **Thiếu hoặc trống ETag** khi thao tác `singleAttempt: true` thành công sẽ
  ném `S3PutAcknowledgementError` (`code: 'S3_PUT_ACKNOWLEDGEMENT_MISSING'`,
  không phải là một `S3PutOutcomeUnknownError`). Các thao tác PUT thông thường
  vẫn giữ nguyên hành vi trả về `{ etag }` hiện có.

Ghi lại khóa đối tượng duy nhất, ID thao tác và giá trị băm kỳ vọng trước khi
điều phối, đối soát các kết quả không chắc chắn bằng `head(key)` và `get(key)`
trên cùng adapter đó, và dựa vào bằng chứng bền vững của ứng dụng thay vì coi
một lỗi tải lên hay một lần đọc tiếp theo là bằng chứng ứng dụng đã ghi nhận
thành công. `singleAttempt` chỉ giới hạn số lần thử lại của SDK — nó không ngăn
chặn việc caller phát lại yêu cầu hay proxy tự thử lại.

```ts
import {
  S3PutAcknowledgementError,
  S3PutOutcomeUnknownError,
  type StorageAdapter,
} from '@omnitron-dev/titan-storage';

export async function uploadOnce(
  storage: StorageAdapter,
  key: string,
  bytes: Buffer,
  operationId: string,
) {
  try {
    const receipt = await storage.put(key, bytes, {
      contentType: 'application/octet-stream',
      metadata: { operation: operationId },
      singleAttempt: true,
    });
    return { outcome: 'acknowledged', receipt } as const;
  } catch (error) {
    if (error instanceof S3PutAcknowledgementError) {
      return { outcome: 'missing-receipt', key, operationId } as const;
    }
    if (error instanceof S3PutOutcomeUnknownError) {
      return { outcome: 'unknown', key: error.key, operationId } as const;
    }
    throw error;
  }
}
```

### Biên nhận xóa hàng loạt {#bulk-deletion-receipts}

`S3Adapter.deleteMany(keys)` chụp nhanh (snapshot) và loại bỏ trùng lặp `keys`
ngay từ đầu (việc chỉnh sửa mảng đầu vào sau khi gọi không có tác dụng; cách
viết chính xác từng ký tự của khóa được giữ nguyên) và xác thực rằng mọi phần
tử đều là chuỗi không rỗng trước khi gửi bất kỳ lô nào
(`Invalid S3 deletion key`). Các khóa được gửi theo từng lô `1_000` khóa
(`S3_DELETE_BATCH`, `Quiet: false`) và mọi khóa được yêu cầu trong mỗi lô phải
xuất hiện **đúng một lần** trong `Deleted` hoặc `Errors` với cách viết khớp
chính xác:

- Khóa bị thiếu sẽ bị từ chối với lỗi `Incomplete S3 deletion result`.
- Khóa trống, trùng lặp, mâu thuẫn (nằm trong cả `Deleted` và `Errors`) hoặc
  không liên quan sẽ bị từ chối với lỗi
  `Unexpected or repeated S3 deletion result`.
- Lỗi theo từng khóa sẽ quay về dùng `Message || Code || 'Deletion failed'`.

Một lỗi từ chối sẽ dừng ngay lập tức trước khi bất kỳ lô nào tiếp theo được
gửi đi. Các lô trước đó có thể đã xóa đối tượng rồi, vì vậy caller phải đối
soát lại các khóa trước đó khi gặp lỗi từ chối và vẫn phải kiểm tra `errors` mỗi
khi promise phân giải thành công.

### Đọc/ghi dạng luồng và URL có chữ ký {#streaming-and-signed-urls}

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

Đối với lưu trữ cục bộ, hãy cấp cho dịch vụ quyền ghi độc quyền vào thư mục
gốc của nó. Các thao tác đối tượng từ chối mọi đường dẫn thoát ra ngoài thư mục
gốc và các liên kết tượng trưng (symbolic link) bên dưới nó. Thư mục `.uploads`
và các tệp phụ trợ `.meta.json` thuộc quyền quản lý của adapter. Một con trỏ
liệt kê gắn liền với tiền tố và dấu phân cách đã tạo ra nó. Một trang kết quả
tính cả đối tượng lẫn tiền tố được nhóm vào giới hạn `maxKeys`.

ID tải lên nhiều phần được ràng buộc với khóa đối tượng ban đầu của nó. Quá
trình hoàn tất xác thực các số thứ tự phần và ETag được cung cấp, rồi ghép nối
đối tượng trên cùng hệ thống tệp trước khi thay thế nội dung cũ. Biên nhận phần
không hợp lệ sẽ giữ nguyên nội dung trước đó khả dụng và giữ các phần đã tải
lên sẵn sàng để thử lại.

Hãy dùng `listParts` để lấy số thứ tự phần và ETag chính thức từ backend trước
khi hoàn tất một quá trình tải lên nhiều phần. Việc ghi sổ tải lên nhiều phần ở
chế độ cục bộ chỉ lưu trong bộ nhớ và sẽ bị mất khi tiến trình khởi động lại;
hãy sử dụng backend bền vững khi không thể chấp nhận ràng buộc đó. Hành vi URL
có chữ ký của adapter cục bộ cũng cần một tuyến phân phối HTTP ở tầng ứng dụng.
Báo cáo dung lượng sử dụng của S3 được lưu trong bộ nhớ đệm; nó không phải là
cơ chế kiểm soát hạn mức nguyên tử.

## Ranh giới ứng dụng {#application-boundary}

Hãy phân giải một khóa đối tượng hợp lệ trước khi gọi adapter. Thực thi quyền sở
hữu tài nguyên, chính sách truy cập, giới hạn tải lên và các thay đổi siêu dữ
liệu mang tính giao dịch trong các dịch vụ của ứng dụng. Không bao giờ suy
diễn quyền hạn chỉ từ việc một thao tác lưu trữ thành công. Các lỗi xóa một
phần phải vẫn hiển thị được cho các tác vụ dọn dẹp.

Xem [ranh giới cấu thành](../../foundations/composition.md),
[chính sách truy cập dùng chung](../../auth/access-policy.md) và
[chỉ mục API](../../reference/api-index.mdx) để xem đầy đủ các kiểu được xuất.
