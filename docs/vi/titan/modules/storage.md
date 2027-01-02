---
id: "vi/titan/modules/storage"
slug: "/vi/docs/titan/modules/storage"
title: "Lưu trữ titan-storage"
description: "Lưu trữ đối tượng cục bộ và S3 sau một giao ước adapter streaming thống nhất."
locale: "vi"
canonicalId: "titan/modules/storage"
canonicalSha256: "080af754aee4f108"
---

# Lưu trữ titan-storage {#titan-storage}

`@omnitron-dev/titan-storage` cung cấp `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `S3Destination`, `S3PutOutcomeUnknownError`,
`S3PutAcknowledgementError`, `S3DeleteVersionOutcomeUnknownError`,
`StorageModule` và token tiêm phụ thuộc `STORAGE_ADAPTER`. Gói này quản lý
các byte đối tượng và vòng đời của adapter. Hồ sơ tài khoản, phân quyền,
tenant, hạn mức (quota), liên kết chia sẻ và siêu dữ liệu ứng dụng vẫn thuộc
về mã nguồn của ứng dụng.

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
các phụ thuộc cấu hình và logger của Titan. Gói này hiện bao gồm các phụ thuộc
S3 SDK; việc chọn backend cục bộ sẽ tránh khởi tạo S3 client, nhưng không loại
bỏ các gói đó khỏi quá trình cài đặt. Cả hai adapter đều triển khai cùng một
giao diện streaming phía máy chủ; đây không phải là một client tải lên từ trình
duyệt.

## Cấu hình và vòng đời {#configuration-and-lifecycle}

| Backend | Cấu hình |
| --- | --- |
| Cục bộ (Local) | `storage.local.basePath`; mặc định là `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; tùy chọn `endpoint`, `region` (`'us-east-1'`), `forcePathStyle` (`true`), `maxSockets` (`200`), `connectionTimeout` (`5000`), `socketTimeout` (`30000`) |

Nếu không có `storage.s3`, S3 sẽ đọc `S3_ENDPOINT`, `S3_ACCESS_KEY`,
`S3_SECRET_KEY` và `S3_BUCKET` từ biến môi trường — cả bốn biến đều phải được
thiết lập, nếu không quá trình khởi tạo sẽ ném lỗi. Hãy cung cấp thông tin xác
thực thông qua cấu hình runtime. Quá trình khởi tạo cục bộ sẽ phân giải đường
dẫn đã cấu hình dựa trên thư mục làm việc của ứng dụng mà không tạo tệp. Thao
tác lưu trữ đầu tiên sẽ tạo và xác thực thư mục gốc; các thao tác đồng thời sẽ
dùng chung tiến trình này. Do đó, một adapter cục bộ không được sử dụng sẽ giữ
nguyên hệ thống tệp khi có một provider khác phục vụ ứng dụng. Nếu khởi tạo
thất bại, lỗi sẽ trả về cho mọi lời gọi đang chờ và có thể thử lại sau khi sự
cố lưu trữ đã được khắc phục.

Quá trình khởi tạo S3 tạo hai SDK client dùng chung một pool socket HTTP — một
client tiêu chuẩn có cơ chế thử lại (retry) và một client chuyên dụng chỉ thử
một lần cho các thao tác ghi `singleAttempt: true` — đồng thời không ghi log
giá trị bucket hay endpoint nào. `toJSON()` trả về `{ backend: 's3' }` để việc
tuần tự hóa (serialize) adapter không thể làm rò rỉ cấu hình, thông tin xác
thực hoặc các client. `onDestroy()` hủy cả hai client và xóa đích (destination)
đang hoạt động. Quyền quản lý vòng đời thuộc về Titan khi adapter được đăng ký
làm provider của mô-đun. Nếu bên gọi khởi tạo trực tiếp một adapter thì phải tự
gọi các phương thức vòng đời của nó.

### Ghim đích S3 {#pinning-an-s3-destination}

Khi các thao tác lưu trữ bắt buộc phải nhắm tới một bucket và endpoint đã được
xét duyệt — tuyệt đối không dùng endpoint AWS mặc định từ môi trường xung quanh
hay cấu hình runtime bị thay đổi — hãy ghim một `S3Destination` (`endpoint`,
`bucket`, `region`, `forcePathStyle`) được nạp từ một kế hoạch tin cậy độc
lập:

- `S3Adapter.createVerified(config, logger, expected)` khởi tạo một adapter mới
  và xác minh tuyến đường (route) đang hoạt động của nó mà không thực hiện lời
  gọi mạng nào, đồng thời hủy adapter nếu xác minh thất bại (bên gọi vẫn chịu
  trách nhiệm gọi `onDestroy()`).
- Trên một adapter được tiêm qua DI, hãy thu hẹp kiểu với `storage instanceof S3Adapter`
  và gọi `storage.assertDestination(expected)` sau khi khởi tạo.
- `endpoint` phải là một origin HTTP hoặc HTTPS rõ ràng và không chứa thông tin
  xác thực (không có userinfo, tiền tố đường dẫn, chuỗi truy vấn hay fragment);
  `bucket`, `region` (mặc định `'us-east-1'`) và `forcePathStyle` (mặc định
  `true`) phải khớp chính xác.
- Sau khi được ghim, middleware sẽ xác minh cả cấu hình hiện tại lẫn yêu cầu
  HTTP đã phân giải (`protocol`, `hostname`, `port` và tiền tố đường dẫn bucket)
  trước mỗi lần gửi qua SDK — **bao gồm cả các lần thử lại (retry)**,
  `getSignedUrl()` và `getStorageInfo()` (ngay cả trước khi trả về mức sử dụng
  đã lưu trong cache). Với các thao tác thử một lần
  `put(..., { singleAttempt: true })`, `head()`, `get()`, `deleteVersionOnce()`,
  và `scanPrefix()`, adapter đã ghim còn bắt buộc các khóa đối tượng phải rõ
  ràng không mơ hồ (không có phân đoạn dấu chấm, dấu gạch chéo ngược hoặc ký tự
  điều khiển), xác minh chính xác phương thức HTTP đã tuần tự hóa, đường dẫn đã
  escape, `host`, các tham số truy vấn và đảm bảo không có `x-amz-copy-source`
  ngay trước khi truyền tải, đồng thời kiểm tra lại trạng thái ghim đang hoạt
  động khi trả về (ngăn gửi trùng lặp trên `putOnce` và hủy các phản hồi
  `GET`/`HEAD` đến muộn nếu xảy ra sai lệch đích).
- Bất kỳ sự không khớp đích, tuyến đường không hợp lệ hoặc sai lệch cấu hình nào
  đều sẽ ném lỗi đã được làm sạch `S3 destination is unavailable or has changed`
  mà không làm rò rỉ thông tin xác thực, URL hoặc tên bucket. Một adapter đã
  ghim sẽ từ chối khởi tạo lại (`onInit()` sẽ ném lỗi ngay cả sau khi gọi
  `onDestroy()`); hãy tạo một `S3Adapter` mới sau khi thay đổi cài đặt hoặc xoay
  vòng thông tin xác thực.

Việc ghim chỉ xác minh tuyến đường yêu cầu đã phân giải so với kế hoạch kỳ vọng
của bạn; nó không thể nhận diện những gì nằm sau một tên miền DNS hoặc proxy,
không thể hủy một yêu cầu đã được gửi đi hoặc chứng minh quyền hạn của bên gọi.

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

Cả `LocalAdapter.exists()` và `S3Adapter.exists()` đều **chỉ** trả về `false`
khi đối tượng không tồn tại (`ENOENT` ở cục bộ; HTTP 404 `NotFound` hoặc
`NoSuchKey` trên S3), trong khi vẫn để các lỗi phân quyền (403), đường dẫn
không an toàn, lỗi kết nối và các lỗi mơ hồ tiếp tục lan truyền. Việc tính toán
mức sử dụng sẽ báo lỗi khi gặp thư mục không thể đọc được thay vì trả về một
tổng cục bộ có vẻ như đã hoàn chỉnh. Hãy giữ dữ liệu bền vững (persistent data)
nằm ngoài các runtime ứng dụng đã đóng gói kín và runtime của execution-owner.

## Các thao tác {#operations}

Truyền object key gốc cho S3 adapter khi sao chép. Một key như `каталог/a b%20.png` giữ nguyên cả khoảng trắng và chuỗi ký tự `%20` nguyên văn. Adapter sẽ mã hóa header sao chép.

| Phạm vi | Phương thức |
| --- | --- |
| Byte và metadata của đối tượng | `put`, `get`, `head`, `exists` |
| Liệt kê và sao chép | `list`, `copy` |
| Xóa | `delete`, `deleteMany` với lỗi theo từng key, `deleteVersionOnce` (S3 có quản lý phiên bản) |
| Phân phối tạm thời | `getSignedUrl` |
| Tải lên nhiều phần | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Dung lượng sử dụng | `getStorageInfo`, `scanPrefix` (kiểm kê S3 giới hạn không qua cache) |

`put` nhận một Node `Readable` hoặc `Buffer` cùng `PutOptions`; `get` trả về một
stream kèm metadata nội dung và hỗ trợ đọc theo phạm vi byte cũng như đọc có điều kiện.
`list` sử dụng continuation token và có thể nhóm các prefix. Kết quả sao chép và tải lên
mang theo một ETag và có thể kèm theo version ID từ backend. Không suy đoán việc bật quản lý phiên bản từ
một trường kết quả tùy chọn.

| Giao ước tùy chọn | Các trường |
| --- | --- |
| `PutOptions` | `contentType`, `singleAttempt?: boolean`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start: number; end: number }`), `ifNoneMatch`, `ifModifiedSince`, `signal?: AbortSignal` |
| `HeadOptions` | `signal?: AbortSignal` |
| `CopyOptions` | `sourceKey`, `destinationKey`, `metadata`, `metadataDirective` (`'COPY' \| 'REPLACE'`) |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

`get(key, { signal })` và `head(key, { signal })` nhận một `AbortSignal` trên
cả `S3Adapter` lẫn `LocalAdapter`: việc hủy bỏ sẽ hủy các yêu cầu SDK hoặc hệ thống tệp
đang chờ xử lý, hủy bỏ S3 stream chưa được nhận giữa chừng khi đang xử lý header, và dừng
stream trả về (bao gồm cả các thao tác đọc theo phạm vi byte).

`S3Adapter` lưu cache kết quả của `getStorageInfo()` trong `60_000` ms (`STORAGE_INFO_CACHE_TTL`),
gộp các lượt quét bucket nguội đồng thời từ nhiều caller (chỉ ghi vào cache
khi duyệt hoàn tất, trả về bản sao nông, và hủy các lượt quét đang chạy khi gọi
`onDestroy()` hoặc khởi tạo lại), từ chối các token phân trang S3 bị thiếu, trống, lặp vòng hoặc không tiến lên trên `list()`, `listParts()` và `getStorageInfo()`, đồng thời
trả về `contentType: ''` trên các mục của `list()` (hãy dùng `head()` để lấy content type đã lưu). Kiểm tra các bộ đếm tầng truyền tải đọc S3 và hàng đợi socket của HTTP agent thông qua
phương thức thực thể `storage.getReadMetrics(): S3ReadMetrics` trên một
`S3Adapter` đã khởi tạo (cung cấp `S3ReadCounters` dạng số cho `GET`/`HEAD`/`LIST` cùng với
`pool: { active, idle, queued }`, không bao gồm `ListParts` và các tiến trình chờ đã bị hủy,
không chứa key, bucket, endpoint hay header; ném lỗi nếu được gọi trước `onInit()`). Trên `LocalAdapter`, `put()` tính toán MD5 ETag và bỏ qua
`checksumSHA256`, `contentLength` cùng `singleAttempt`; `get()` ném `new Error('Not Modified')`
khi điều kiện không khớp; `list()` mặc định `maxKeys` là `1000` (ném
`RangeError` với giá trị không hợp lệ); `uploadPart()` xác thực `partNumber` trong khoảng `1..10000`; và `getSignedUrl()`
trả về một `file` URI cục bộ giữ chỗ kèm `?expires=<ms>`.

### Tải lên S3 một lần thử duy nhất {#single-attempt-s3-uploads}

Truyền `singleAttempt: true` trong `PutOptions` khi một thao tác tải lên thuộc về tác vụ
có kiểm soát dung lượng hoặc theo dõi tính lũy đẳng và S3 SDK không được tự động thử lại
`PutObject`. Adapter gửi yêu cầu đó thông qua client cô lập của nó
(`maxAttempts: 1`, `followRegionRedirects: false`) mà không ảnh hưởng đến các thao tác
PUT thông thường, đọc, sao chép, tải lên nhiều phần hay các caller đồng thời.

- **Các từ chối trước khi gửi hoặc từ chối rõ ràng** được truyền nguyên trạng: lỗi xác thực,
  ký yêu cầu hoặc lỗi đích đã ghim trước khi gửi qua mạng, HTTP `3xx`
  (bao gồm `301`/`307` mà không đi theo chuyển hướng), lỗi `4xx` rõ ràng ngoại trừ
  `408`, HTTP `507` và `XMinioStorageFull`.
- **Các lỗi mơ hồ sau khi gửi** (rớt kết nối, `408`, `5xx` khác với
  `507`/`XMinioStorageFull`) ném ra `S3PutOutcomeUnknownError`
  (`code: 'S3_PUT_OUTCOME_UNKNOWN'`, giữ nguyên `cause`; `error.key` trả về
  object key trong khi vẫn loại nó khỏi `error.message` và quá trình tuần tự hóa JSON).
- **Thiếu hoặc trống ETag** khi thao tác `singleAttempt: true` thành công sẽ ném ra
  `S3PutAcknowledgementError` (`code: 'S3_PUT_ACKNOWLEDGEMENT_MISSING'`, không phải là
  `S3PutOutcomeUnknownError`). Các thao tác PUT thông thường giữ nguyên hành vi trả về `{ etag }` hiện có.

Ghi lại object key duy nhất, operation ID và giá trị băm kỳ vọng trước khi gửi yêu cầu,
đối soát các kết quả không chắc chắn bằng `head(key)` và `get(key)` trên cùng một
adapter, và dựa vào bằng chứng bền vững ở tầng ứng dụng thay vì coi một lỗi tải lên
hay lượt đọc tiếp theo là bằng chứng của việc commit ứng dụng. `singleAttempt` chỉ giới hạn
số lần thử lại của SDK — nó không ngăn chặn việc caller phát lại yêu cầu hoặc proxy thử lại.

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

### Xóa phiên bản một lần thử duy nhất (`deleteVersionOnce`) {#single-attempt-version-deletion}

Trên một S3 bucket đã được ghim và bật quản lý phiên bản, hãy gọi
`storage.deleteVersionOnce(expected, key, versionId)` để xóa một phiên bản đối tượng
bất biến đã được rà soát thông qua client cô lập một lần thử duy nhất
(`maxAttempts: 1`, `followRegionRedirects: false`):

- Từ chối **trước khi gửi** (`Invalid S3 version deletion target`) đối với
  `versionId` rỗng/chỉ chứa khoảng trắng/chứa ký tự không in được/quá dài (`> 1024`), chuỗi nguyên văn
  `'null'`/`'undefined'`/`'*'` (không phân biệt chữ hoa chữ thường), hoặc `key` mơ hồ (chứa đoạn dấu chấm,
  dấu gạch chéo ngược, ký tự điều khiển, `> 1024` byte UTF-8, Unicode không hợp lệ).
- Xác minh `expected` so với pin đang hoạt động, kiểm tra chính xác phương thức
  `DELETE` đã tuần tự hóa, host, đường dẫn đã escape và truy vấn `versionId` (từ chối các tham số
  truy vấn bổ sung ngoài `x-id=DeleteObject`) ngay trước khi truyền tải, và
  kiểm tra lại pin đang hoạt động khi nhận kết quả trả về.
- Chỉ resolve `{ versionId }` khi nhận HTTP `204` với
  `VersionId === versionId` khớp nhau và `!DeleteMarker`. Mọi trạng thái khác sau khi gửi,
  biên nhận thiếu hoặc không khớp, trôi lệch đích đến, hoặc lỗi truyền tải đều
  ném ra `S3DeleteVersionOutcomeUnknownError`
  (`code: 'S3_DELETE_VERSION_OUTCOME_UNKNOWN'`). Không bao giờ thử lại một cách mù quáng hoặc quay về dùng
  `delete()` chỉ theo key; hãy đối soát chính xác `(key, versionId)` trước khi
  giải phóng hạn mức.

### Kiểm kê prefix có giới hạn (`scanPrefix`) {#bounded-prefix-inventory}

Để đối soát hạn mức với trạng thái S3 trực tiếp, hãy gọi
`storage.scanPrefix(expected, prefix, { signal, maxPages })` trên một `S3Adapter` đã được ghim.
Không giống `getStorageInfo()`, `scanPrefix` không bao giờ tham gia vào cache dung lượng 60 giây:

- Xác thực `prefix` không rỗng, đúng định dạng (`<= 1024` byte UTF-8) và một số nguyên an toàn
  `maxPages >= 1` (`Invalid S3 prefix scan bounds`), đồng thời kiểm tra chính xác
  yêu cầu `GET` `ListObjectsV2` đã tuần tự hóa (`list-type=2`, `max-keys=1000`,
  `prefix`, `continuation-token`, không có `delimiter` hay tham số thừa) trên mọi trang.
- Bắt buộc HTTP `200` (`$metadata.httpStatusCode === 200`, từ chối các phản hồi một phần
  như `206`), từ chối các phản hồi có `StartAfter` hoặc `Delimiter` không rỗng
  để danh sách liệt kê một phần hoặc bị chặn dưới không thể chứng minh một prefix rỗng
  trước khi chốt hạn mức lưu trữ, thực thi thứ tự key theo từng byte UTF-8 nghiêm ngặt, và
  thất bại rõ ràng khi kích thước bị thiếu, âm hoặc không an toàn, có `CommonPrefixes`,
  key bị lặp lại, hoặc phân trang không đầy đủ / vượt quá giới hạn (`Incomplete or
  inconsistent S3 prefix page`, `Invalid S3 prefix object`,
  `Unordered S3 prefix objects`, `S3 prefix scan exceeded its page limit`),
  chỉ trả về `{ usedBytes, objectCount }` sau khi trang cuối cùng đã được xác minh.

### Biên nhận xóa hàng loạt {#bulk-deletion-receipts}

`S3Adapter.deleteMany(keys)` chụp nhanh và loại bỏ trùng lặp `keys` ngay từ đầu (việc thay đổi
mảng đầu vào sau khi gọi không có tác dụng; cách viết nguyên văn chính xác của key được
giữ nguyên) và xác thực rằng mọi phần tử đều là chuỗi không rỗng trước khi gửi
bất kỳ lô nào (`Invalid S3 deletion key`). Các key được gửi theo từng lô `1_000` key
(`S3_DELETE_BATCH`, `Quiet: false`) và mọi key được yêu cầu trong mỗi lô phải
xuất hiện **đúng một lần** trong cả `Deleted` và `Errors` với cách viết khớp hoàn toàn:

- Các key bị thiếu sẽ bị từ chối với lỗi `Incomplete S3 deletion result`.
- Các key trống, trùng lặp, mâu thuẫn (xuất hiện ở cả `Deleted` và `Errors`) hoặc không liên quan
  sẽ bị từ chối với lỗi `Unexpected or repeated S3 deletion result`.
- Lỗi theo từng key sẽ quay về dùng `Message || Code || 'Deletion failed'`.

Một lần từ chối sẽ dừng ngay lập tức trước khi bất kỳ lô nào sau đó được gửi đi. Các lô trước đó
có thể đã xóa các đối tượng rồi, vì vậy caller phải đối soát lại các key trước đó khi
bị từ chối và vẫn phải kiểm tra `errors` bất cứ khi nào promise resolve.

### Đọc/ghi dạng stream và URL có chữ ký {#streaming-and-signed-urls}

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
Các thao tác đối tượng sẽ từ chối các đường dẫn thoát ra ngoài thư mục gốc và các liên kết tượng trưng bên dưới
nó. Thư mục `.uploads` và các tệp sidecar `.meta.json` thuộc quyền quản lý của adapter.
Một con trỏ liệt kê thuộc về prefix và delimiter đã tạo ra nó.
Một trang tính cả các đối tượng và các prefix được nhóm vào giới hạn `maxKeys`.

Một ID tải lên nhiều phần được gắn chặt với object key ban đầu của nó. Bước hoàn tất
sẽ xác thực các số thứ tự phần và ETag được cung cấp, đồng thời ghép đối tượng trên
cùng một hệ thống tệp trước khi thay thế nội dung của nó. Một biên nhận phần không hợp lệ sẽ giữ nguyên
nội dung trước đó ở trạng thái khả dụng và giữ các phần đã tải lên sẵn sàng để thử lại.

Hãy dùng `listParts` để lấy các số thứ tự phần và ETag chính thức từ backend
trước khi hoàn tất thao tác tải lên nhiều phần. Sổ theo dõi tải lên nhiều phần cục bộ được lưu trong bộ nhớ
và sẽ bị mất khi tiến trình khởi động lại; hãy sử dụng backend bền vững khi không thể chấp nhận ràng buộc đó. Hành vi URL có chữ ký của adapter cục bộ cũng cần một route phân phối HTTP ở tầng ứng dụng. Báo cáo dung lượng sử dụng S3 được lưu cache; nó không phải là một cổng kiểm soát hạn mức nguyên tử.

## Ranh giới ứng dụng {#application-boundary}

Hãy phân giải một object key được phép trước khi gọi adapter. Thực thi quyền
sở hữu tài nguyên, chính sách truy cập, giới hạn tải lên và các thay đổi metadata mang tính giao dịch trong
các dịch vụ ứng dụng. Không bao giờ suy diễn quyền hạn chỉ từ một thao tác lưu trữ
thành công. Các lỗi xóa một phần phải vẫn hiển thị được cho các tác vụ dọn dẹp.

Xem [ranh giới kết hợp](../../foundations/composition.md),
[chính sách truy cập dùng chung](../../auth/access-policy.md) và
[chỉ mục API](../../reference/api-index.mdx) để biết đầy đủ các kiểu dữ liệu được export.
