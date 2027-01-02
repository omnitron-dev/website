---
id: "vi/titan/modules/storage"
slug: "/vi/docs/titan/modules/storage"
title: "Thư viện lưu trữ titan-storage"
description: "Lưu trữ đối tượng cục bộ và S3 thông qua một giao ước adapter truyền luồng thống nhất."
locale: "vi"
canonicalId: "titan/modules/storage"
canonicalSha256: "ea6e54161bc7641f"
---

# Thư viện lưu trữ titan-storage {#titan-storage}

`@omnitron-dev/titan-storage` cung cấp `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `S3Destination`, `S3PutOutcomeUnknownError`,
`S3PutAcknowledgementError`, `S3DeleteVersionOutcomeUnknownError`,
`StorageModule` và injection token `STORAGE_ADAPTER`. Package này quản lý dữ liệu byte của đối tượng
và vòng đời của adapter. Các bản ghi tài khoản, phân quyền, tenant, hạn mức (quota), liên kết
chia sẻ và metadata ứng dụng vẫn thuộc về mã nguồn ứng dụng.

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

Module này cung cấp `StorageModule.forRoot({ backend: 's3' | 'local' })` (không có
tùy chọn `forRootAsync` hay `isGlobal`) và đăng ký một adapter được chọn bằng cách sử dụng
các dependency cấu hình và logger của Titan. Package hiện tại có bao gồm các dependency của S3
SDK; việc chọn backend local sẽ tránh khởi tạo S3 client,
nhưng không loại bỏ các package đó khỏi quá trình cài đặt. Cả hai adapter đều triển khai
cùng một giao diện truyền luồng (streaming) phía server; đây không phải là client tải lên từ trình duyệt.

## Cấu hình và vòng đời {#configuration-and-lifecycle}

| Backend | Cấu hình |
| --- | --- |
| Local | `storage.local.basePath`; mặc định là `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; các tùy chọn `endpoint`, `region` (`'us-east-1'`), `forcePathStyle` (`true`), `maxSockets` (`200`), `connectionTimeout` (`5000`), `socketTimeout` (`30000`) |

Nếu `storage.s3` không có mặt, S3 sẽ đọc `S3_ENDPOINT`, `S3_ACCESS_KEY`,
`S3_SECRET_KEY` và `S3_BUCKET` từ biến môi trường — cả bốn biến đều phải
được thiết lập nếu không quá trình khởi tạo sẽ ném lỗi. Hãy cung cấp thông tin xác thực thông qua
cấu hình runtime. Quá trình khởi tạo local sẽ phân giải đường dẫn đã cấu hình dựa trên
thư mục làm việc của ứng dụng mà không tạo tệp nào. Thao tác lưu trữ đầu tiên
sẽ tạo và xác thực thư mục gốc; các thao tác đồng thời sẽ dùng chung công việc này.
Do đó, một local adapter không được sử dụng sẽ không chạm tới hệ thống tệp khi một
provider khác phục vụ ứng dụng. Quá trình khởi tạo thất bại sẽ trả lỗi tới mọi caller đang chờ
và có thể được thử lại sau khi sự cố lưu trữ đã được khắc phục.

Quá trình khởi tạo S3 tạo ra hai SDK client dùng chung một HTTP socket pool —
client thử lại (retrying) tiêu chuẩn và một client chỉ thử một lần (single-attempt) chuyên dụng cho
các thao tác ghi `singleAttempt: true` — và không ghi log các giá trị bucket hay endpoint.
`toJSON()` trả về `{ backend: 's3' }` để việc tuần tự hóa (serialize) adapter không thể làm rò rỉ
cấu hình, thông tin xác thực hoặc các client. `onDestroy()` hủy cả hai client và
xóa đích (destination) đang hoạt động. Quyền sở hữu vòng đời thuộc về Titan khi
adapter được đăng ký làm một module provider. Caller tự khởi tạo adapter
trực tiếp phải tự gọi các phương thức vòng đời của nó.

### Ghim một đích S3 {#pinning-an-s3-destination}

Khi các thao tác lưu trữ bắt buộc phải nhắm tới đúng một bucket và endpoint đã được rà soát — không bao giờ dùng
AWS endpoint mặc định theo môi trường hay một cấu hình runtime đã bị chỉnh sửa — hãy ghim một `S3Destination`
(`endpoint`, `bucket`, `region`, `forcePathStyle`) được nạp từ một kế hoạch
đáng tin cậy độc lập:

- `S3Adapter.createVerified(config, logger, expected)` khởi tạo một adapter
  mới và xác minh tuyến (route) đang hoạt động của nó mà không thực hiện lời gọi mạng nào, đồng thời hủy
  adapter nếu xác minh thất bại (caller vẫn chịu trách nhiệm gọi `onDestroy()`).
- Trên một adapter được inject qua DI, hãy thu hẹp kiểu `storage instanceof S3Adapter` và gọi
  `storage.assertDestination(expected)` sau khi khởi tạo.
- `endpoint` phải là một origin HTTP hoặc HTTPS tường minh, không chứa thông tin xác thực (không có
  userinfo, tiền tố đường dẫn, chuỗi truy vấn hoặc fragment); `bucket`, `region` (mặc định
  `'us-east-1'`) và `forcePathStyle` (mặc định `true`) phải khớp chính xác.
- Sau khi đã ghim, middleware sẽ xác minh cả cấu hình hiện tại lẫn yêu cầu HTTP
  đã phân giải (`protocol`, `hostname`, `port` và tiền tố đường dẫn bucket) trước
  mọi lần gửi qua SDK — **bao gồm cả các lần thử lại (retry)**, `getSignedUrl()` và
  `getStorageInfo()` (ngay cả trước khi trả về dung lượng sử dụng đã cache). Đối với các thao tác thử một lần
  `put(..., { singleAttempt: true })`, `head()`, `get()`, `deleteVersionOnce()`,
  và `scanPrefix()`, adapter đã ghim còn bắt buộc các khóa đối tượng (object key) không mơ hồ
  (không có các đoạn dấu chấm, dấu gạch chéo ngược hoặc ký tự điều khiển), xác minh chính xác
  phương thức HTTP đã tuần tự hóa, đường dẫn đã escape, `host`, tham số truy vấn và việc không có
  `x-amz-copy-source` ngay trước khi truyền tải, đồng thời kiểm tra lại trạng thái ghim đang hoạt động khi
  trả về (ngăn chặn gửi trùng lặp trên `putOnce` và hủy các phản hồi `GET`/`HEAD` đến muộn
  nếu xảy ra sai lệch đích).
- Bất kỳ sự không khớp đích, tuyến không hợp lệ hoặc sai lệch cấu hình nào đều ném ra
  lỗi đã được làm sạch `S3 destination is unavailable or has changed` mà không làm rò rỉ
  thông tin xác thực, URL hay tên bucket. Một adapter đã ghim sẽ từ chối khởi tạo lại
  (`onInit()` ném lỗi ngay cả sau khi đã gọi `onDestroy()`); hãy khởi tạo một `S3Adapter` mới
  sau khi thay đổi thiết lập hoặc xoay vòng (rotate) thông tin xác thực.

Việc ghim chỉ xác minh tuyến yêu cầu đã phân giải so với kế hoạch dự kiến của bạn; nó
không thể nhận biết thứ gì nằm sau tên miền DNS hoặc proxy, không thể hủy một yêu cầu đã được
gửi đi hoặc chứng minh quyền hạn của caller.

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

Cả `LocalAdapter.exists()` và `S3Adapter.exists()` **chỉ** trả về `false`
đối với một đối tượng không tồn tại (`ENOENT` ở cục bộ; HTTP 404 `NotFound` hoặc `NoSuchKey` trên
S3) trong khi để các lỗi phân quyền (403), đường dẫn không an toàn, lỗi kết nối
và các lỗi mơ hồ tiếp tục lan truyền (propagate). Quá trình tính toán
dung lượng sử dụng sẽ thất bại trên các thư mục không thể đọc thay vì trả về một tổng cục bộ trông có vẻ
đầy đủ. Hãy lưu trữ dữ liệu bền vững (persistent data) bên ngoài các runtime ứng dụng và
execution-owner đã được đóng kín (sealed).

## Các thao tác {#operations}

Truyền object key gốc cho S3 adapter khi sao chép. Một key như `каталог/a b%20.png` vẫn giữ nguyên cả dấu cách lẫn chuỗi `%20` theo đúng nghĩa đen. Adapter sẽ tự mã hóa header sao chép.

| Phạm vi | Các phương thức |
| --- | --- |
| Dữ liệu byte và metadata của đối tượng | `put`, `get`, `head`, `exists` |
| Liệt kê và sao chép | `list`, `copy` |
| Xóa | `delete`, `deleteMany` kèm lỗi theo từng key, `deleteVersionOnce` (S3 có versioning) |
| Phân phối tạm thời | `getSignedUrl` |
| Tải lên nhiều phần (multipart) | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Dung lượng sử dụng | `getStorageInfo`, `scanPrefix` (kiểm kê S3 giới hạn không qua cache) |

`put` nhận một Node `Readable` hoặc `Buffer` cùng với `PutOptions`; `get` trả về một
stream kèm metadata nội dung, hỗ trợ đọc theo byte range và đọc có điều kiện.
`list` sử dụng continuation token và có thể nhóm theo prefix. Kết quả sao chép
và tải lên chứa một ETag và có thể kèm theo version ID từ backend. Không suy luận
trạng thái versioning từ một trường kết quả tùy chọn.

| Hợp đồng tùy chọn | Các trường |
| --- | --- |
| `PutOptions` | `contentType`, `singleAttempt?: boolean`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start: number; end: number }`), `ifNoneMatch`, `ifModifiedSince`, `signal?: AbortSignal` |
| `HeadOptions` | `signal?: AbortSignal` |
| `CopyOptions` | `sourceKey`, `destinationKey`, `metadata`, `metadataDirective` (`'COPY' \| 'REPLACE'`) |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

`get(key, { signal })` và `head(key, { signal })` nhận một `AbortSignal` trên
cả `S3Adapter` lẫn `LocalAdapter`: khi hủy, các yêu cầu SDK hoặc hệ thống tệp
đang chờ sẽ bị hủy bỏ, stream S3 chưa được tiếp nhận sẽ bị hủy ngay giữa quá
trình đọc header, và stream trả về sẽ bị dừng (bao gồm cả các thao tác đọc theo
byte range).

`S3Adapter` lưu cache kết quả của `getStorageInfo()` trong `60_000` ms (`STORAGE_INFO_CACHE_TTL`),
gộp các lượt quét bucket nguội đồng thời giữa nhiều bên gọi (chỉ ghi vào cache
khi duyệt hoàn tất toàn bộ, trả về bản sao nông và hủy các lượt quét đang chạy khi
gọi `onDestroy()` hoặc khởi tạo lại), từ chối các token phân trang S3 bị thiếu,
trống, lặp vòng hoặc không tiến triển trên `list()`, `listParts()` và `getStorageInfo()`,
đồng thời trả về `contentType: ''` trên các mục của `list()` (hãy dùng `head()`
để lấy content type đã lưu). Kiểm tra bộ đếm tầng truyền tải đọc S3 và hàng đợi
socket của HTTP agent thông qua phương thức thực thể `storage.getReadMetrics(): S3ReadMetrics`
trên một `S3Adapter` đã khởi tạo (cung cấp `S3ReadCounters` dạng số cho
`GET`/`HEAD`/`LIST` cùng `pool: { active, idle, queued }`, không tính `ListParts`
và các tác vụ chờ đã bị hủy, không chứa key, bucket, endpoint hay header; ném lỗi
nếu gọi trước `onInit()`). Trên `LocalAdapter`, `put()` tính MD5 ETag và bỏ qua
`checksumSHA256`, `contentLength` cũng như `singleAttempt`; `get()` ném
`new Error('Not Modified')` khi không khớp điều kiện; `list()` đặt mặc định
`maxKeys` là `1000` (ném `RangeError` nếu giá trị không hợp lệ); `uploadPart()`
kiểm tra `partNumber` nằm trong khoảng `1..10000`; và `getSignedUrl()` trả về
một URI `file` cục bộ giữ chỗ có gắn `?expires=<ms>`.

### Tải lên S3 một lần thử {#single-attempt-s3-uploads}

Truyền `singleAttempt: true` trong `PutOptions` khi tác vụ tải lên thuộc về một
job có kiểm soát dung lượng hoặc theo dõi tính bất biến (idempotency) và S3 SDK
không được phép tự động thử lại `PutObject`. Adapter sẽ gửi yêu cầu đó qua client
cô lập của nó (`maxAttempts: 1`, `followRegionRedirects: false`) mà không làm ảnh
hưởng đến các thao tác PUT thông thường, thao tác đọc, sao chép, tải lên
multipart hoặc các bên gọi đồng thời.

- **Lỗi từ chối trước khi gửi hoặc từ chối tường minh** được truyền nguyên vẹn:
  lỗi kiểm tra hợp lệ, ký xác thực hoặc đích đã ghim trước khi gửi qua mạng, HTTP
  `3xx` (bao gồm `301`/`307` mà không đi theo chuyển hướng), các mã `4xx` tường
  minh ngoại trừ `408`, HTTP `507` và `XMinioStorageFull`.
- **Lỗi mơ hồ sau khi gửi** (đứt kết nối, `408`, `5xx` ngoài
  `507`/`XMinioStorageFull`) ném `S3PutOutcomeUnknownError`
  (`code: 'S3_PUT_OUTCOME_UNKNOWN'`, giữ nguyên `cause`; `error.key` trả về
  object key nhưng không đưa key này vào `error.message` và quá trình tuần tự hóa JSON).
- **Thiếu hoặc rỗng ETag** khi yêu cầu `singleAttempt: true` thành công sẽ ném
  `S3PutAcknowledgementError` (`code: 'S3_PUT_ACKNOWLEDGEMENT_MISSING'`, không phải
  `S3PutOutcomeUnknownError`). Các thao tác PUT thông thường vẫn giữ hành vi trả
  về `{ etag }` hiện có.

Ghi lại object key duy nhất, mã định danh thao tác và digest kỳ vọng trước khi
gửi, đối soát các kết quả chưa chắc chắn bằng `head(key)` và `get(key)` trên cùng
adapter, đồng thời dựa vào bằng chứng bền vững ở tầng ứng dụng thay vì coi một lỗi
tải lên hoặc lượt đọc sau đó là bằng chứng xác nhận commit của ứng dụng.
`singleAttempt` chỉ giới hạn việc thử lại của SDK — nó không ngăn bên gọi gửi
lại hoặc proxy tự thử lại.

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

### Xóa phiên bản một lần thử (`deleteVersionOnce`) {#single-attempt-version-deletion}

Trên một S3 bucket đã ghim và bật versioning, hãy gọi
`storage.deleteVersionOnce(expected, key, versionId)` để xóa một phiên bản đối
tượng bất biến đã được rà soát thông qua client một lần thử cô lập
(`maxAttempts: 1`, `followRegionRedirects: false`):

- Từ chối **trước khi gửi** (`Invalid S3 version deletion target`) khi `versionId`
  rỗng, chỉ chứa khoảng trắng, có ký tự không in được, quá dài (`> 1024`), hoặc
  là chuỗi `'null'`/`'undefined'`/`'*'` (không phân biệt hoa thường), hay khi
  `key` không rõ ràng (chứa phân đoạn dấu chấm, dấu gạch chéo ngược, ký tự điều
  khiển, `> 1024` byte UTF-8, Unicode không hợp lệ).
- Đối chiếu `expected` với ghim đang hoạt động, kiểm tra chính xác phương thức
  `DELETE`, host, đường dẫn đã escape và tham số truy vấn `versionId` sau khi
  tuần tự hóa (từ chối mọi tham số truy vấn thừa ngoài `x-id=DeleteObject`) ngay
  trước khi truyền tải, và kiểm tra lại ghim đang hoạt động khi nhận kết quả trả về.
- **Chỉ** resolve với `{ versionId }` khi nhận HTTP `204` có
  `VersionId === versionId` khớp và `!DeleteMarker`. Mọi trạng thái khác sau khi
  gửi, biên nhận bị thiếu hoặc không khớp, trôi lệch đích đến, hoặc lỗi truyền tải
  đều ném `S3DeleteVersionOutcomeUnknownError`
  (`code: 'S3_DELETE_VERSION_OUTCOME_UNKNOWN'`). Tuyệt đối không thử lại mù quáng
  hoặc lùi về gọi `delete()` chỉ theo key; hãy đối soát chính xác cặp
  `(key, versionId)` trước khi giải phóng hạn mức.

### Kiểm kê prefix giới hạn (`scanPrefix`) {#bounded-prefix-inventory}

Để đối soát hạn mức với trạng thái S3 trực tiếp, hãy gọi
`storage.scanPrefix(expected, prefix, { signal, maxPages })` trên một
`S3Adapter` đã ghim. Khác với `getStorageInfo()`, `scanPrefix` không bao giờ dùng
chung cache dung lượng 60 giây:

- Kiểm tra `prefix` khác rỗng và đúng định dạng (`<= 1024` byte UTF-8) cùng số
  nguyên an toàn `maxPages >= 1` (`Invalid S3 prefix scan bounds`), đồng thời xác
  minh chính xác yêu cầu `GET` `ListObjectsV2` sau khi tuần tự hóa
  (`list-type=2`, `max-keys=1000`, `prefix`, `continuation-token`, không có
  `delimiter` hay tham số thừa) trên từng trang.
- Áp đặt thứ tự key nghiêm ngặt theo byte UTF-8 và báo lỗi tường minh khi kích
  thước bị thiếu, âm hoặc không an toàn, có `CommonPrefixes`, trùng key, hoặc phân
  trang chưa đầy đủ / vượt quá giới hạn (`Incomplete or inconsistent S3 prefix page`,
  `Invalid S3 prefix object`, `Unordered S3 prefix objects`,
  `S3 prefix scan exceeded its page limit`), và chỉ trả về `{ usedBytes, objectCount }`
  sau khi trang cuối cùng đã được xác minh.

### Biên nhận xóa hàng loạt {#bulk-deletion-receipts}

`S3Adapter.deleteMany(keys)` chụp lại danh sách và loại bỏ trùng lặp `keys` ngay
từ đầu (việc thay đổi mảng đầu vào sau khi gọi không có tác dụng; giữ nguyên chính
tả key theo đúng từng ký tự) và kiểm tra mọi phần tử đều là chuỗi khác rỗng trước
khi gửi bất kỳ lô nào (`Invalid S3 deletion key`). Các key được gửi theo từng lô
`1_000` key (`S3_DELETE_BATCH`, `Quiet: false`) và mỗi key được yêu cầu trong từng
lô phải xuất hiện **đúng một lần** trong tập hợp `Deleted` và `Errors` với chính
tả khớp hoàn toàn:

- Key bị thiếu sẽ bị từ chối với lỗi `Incomplete S3 deletion result`.
- Key trống, bị lặp, mâu thuẫn (xuất hiện ở cả `Deleted` và `Errors`) hoặc không
  liên quan sẽ bị từ chối với lỗi `Unexpected or repeated S3 deletion result`.
- Lỗi theo từng key sẽ dùng giá trị dự phòng `Message || Code || 'Deletion failed'`.

Khi có từ chối, quá trình dừng ngay lập tức trước khi gửi bất kỳ lô tiếp theo nào.
Các lô trước đó có thể đã xóa đối tượng rồi, vì vậy bên gọi phải đối soát lại
các key ở các lô trước khi bị từ chối và vẫn phải kiểm tra `errors` bất cứ khi
nào promise resolve.

### Đọc/ghi dạng stream và signed URL {#streaming-and-signed-urls}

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

### Luồng tải lên nhiều phần (multipart upload) {#multipart-upload-flow}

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

Đối với lưu trữ cục bộ, hãy cấp cho dịch vụ quyền ghi độc quyền vào thư mục gốc
của nó. Các thao tác đối tượng sẽ từ chối đường dẫn thoát ra ngoài thư mục gốc
và các liên kết tượng trưng (symbolic link) bên dưới thư mục đó. Thư mục `.uploads`
và các tệp phụ `.meta.json` thuộc quyền quản lý của adapter. Con trỏ liệt kê gắn
liền với prefix và delimiter đã tạo ra nó. Một trang tính cả các đối tượng lẫn
các prefix đã nhóm vào giới hạn `maxKeys`.

Mỗi ID tải lên multipart được ràng buộc với object key ban đầu của nó. Bước hoàn
tất sẽ kiểm tra các số thứ tự phần và ETag được cung cấp, đồng thời ghép đối tượng
trên cùng hệ thống tệp trước khi thay thế nội dung cũ. Biên nhận phần bị lỗi sẽ
giữ nguyên nội dung trước đó và giữ các phần đã tải lên sẵn sàng cho lần thử lại.

Hãy dùng `listParts` để lấy số thứ tự phần và ETag chính thức từ backend trước
khi hoàn tất một lượt tải lên multipart. Dữ liệu theo dõi multipart cục bộ được
lưu trong bộ nhớ và sẽ mất khi khởi động lại tiến trình; hãy dùng một backend
bền vững nếu không thể chấp nhận ràng buộc đó. Cơ chế signed URL của local adapter
cũng cần một route phân phối HTTP ở tầng ứng dụng. Báo cáo dung lượng sử dụng S3
được lưu cache; đây không phải là cổng kiểm soát hạn mức mang tính nguyên tử.

## Ranh giới ứng dụng {#application-boundary}

Xác định object key hợp lệ trước khi gọi adapter. Thực thi quyền sở hữu tài
nguyên, chính sách truy cập, giới hạn tải lên và các thay đổi metadata có tính
giao dịch trong các dịch vụ ứng dụng. Tuyệt đối không suy ra quyền truy cập chỉ
từ việc một thao tác lưu trữ thực hiện thành công. Các lỗi xóa một phần phải luôn
được hiển thị rõ cho các job dọn dẹp.

Xem [ranh giới kết hợp](../../foundations/composition.md),
[chính sách truy cập dùng chung](../../auth/access-policy.md) và
[chỉ mục API](../../reference/api-index.mdx) để biết đầy đủ các kiểu dữ liệu được export.
