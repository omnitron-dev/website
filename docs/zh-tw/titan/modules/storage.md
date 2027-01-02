---
id: "zh-tw/titan/modules/storage"
slug: "/zh-tw/docs/titan/modules/storage"
title: "titan-storage 儲存模組"
description: "透過單一串流配接器合約整合本機與 S3 物件儲存。"
locale: "zh-tw"
canonicalId: "titan/modules/storage"
canonicalSha256: "ea6e54161bc7641f"
---

# titan-storage 儲存模組 {#titan-storage}

`@omnitron-dev/titan-storage` 提供 `StorageAdapter`、`LocalAdapter`、`S3Adapter`、`S3Destination`、`S3PutOutcomeUnknownError`、`S3PutAcknowledgementError`、`S3DeleteVersionOutcomeUnknownError`、`StorageModule` 以及 `STORAGE_ADAPTER` 注入權杖（injection token）。此套件負責管理物件位元組與配接器生命週期；至於帳號記錄、授權、租戶、配額、分享連結與應用程式中繼資料，則仍由應用程式程式碼負責。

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

此模組提供 `StorageModule.forRoot({ backend: 's3' | 'local' })`（不支援 `forRootAsync` 或 `isGlobal` 選項），並使用 Titan 的組態與記錄器相依套件註冊所選的配接器。該套件目前包含 S3 SDK 相依套件；選擇本機後端可避免初始化 S3 用戶端，但不會從安裝項目中移除這些套件。兩種配接器均實作相同的伺服器端串流介面；這並非瀏覽器上傳用戶端。

## 組態與生命週期 {#configuration-and-lifecycle}

| 後端 | 組態 |
| --- | --- |
| 本機 | `storage.local.basePath`；預設為 `./data/storage` |
| S3 | `storage.s3`：`bucket`、`accessKeyId`、`secretAccessKey`；選填欄位包含 `endpoint`、`region`（`'us-east-1'`）、`forcePathStyle`（`true`）、`maxSockets`（`200`）、`connectionTimeout`（`5000`）、`socketTimeout`（`30000`） |

若未設定 `storage.s3`，S3 會從環境變數讀取 `S3_ENDPOINT`、`S3_ACCESS_KEY`、`S3_SECRET_KEY` 與 `S3_BUCKET`——這四個變數必須全部設定，否則初始化會擲出例外。請透過執行時期組態提供憑證。本機初始化會依據應用程式的工作目錄解析所設定的路徑，而不會立即建立檔案。第一次執行儲存操作時才會建立並驗證根目錄；並行操作會共用這項初始化工作。因此，當應用程式由其他提供者服務時，未使用的本機配接器不會更動檔案系統。若初始化失敗，錯誤會傳遞至每一個等待中的呼叫端，並在儲存問題修復後重新嘗試。

S3 初始化會建立兩個共用同一組 HTTP Socket 集區的 SDK 用戶端——標準的重試用戶端，以及專供 `singleAttempt: true` 寫入使用的單次嘗試用戶端——且不會在記錄中寫入任何儲存貯體（bucket）或端點值。`toJSON()` 會回傳 `{ backend: 's3' }`，因此序列化配接器不會洩漏組態、憑證或用戶端實例。`onDestroy()` 會銷毀這兩個用戶端並清除作用中的目的地。當配接器註冊為模組提供者時，生命週期管理權屬於 Titan；若由呼叫端直接建構配接器，則必須自行呼叫其生命週期方法。

### 固定 S3 目的地 {#pinning-an-s3-destination}

當儲存操作必須鎖定單一經過審查的儲存貯體與端點——絕不允許連向環境預設的 AWS 端點或遭到修改的執行時期組態——請固定（pin）從獨立且受信任的計畫載入的 `S3Destination`（包含 `endpoint`、`bucket`、`region`、`forcePathStyle`）：

- `S3Adapter.createVerified(config, logger, expected)` 會初始化一個全新的配接器，並在無需發出網路呼叫的情況下驗證其作用中路由；若驗證失敗則會銷毀該配接器（呼叫端仍負責呼叫 `onDestroy()`）。
- 針對透過 DI 注入的配接器，請在初始化後將型別縮小為 `storage instanceof S3Adapter`，並呼叫 `storage.assertDestination(expected)`。
- `endpoint` 必須是明確且不含憑證的 HTTP 或 HTTPS 來源（不得包含使用者資訊、路徑前綴、查詢字串或片段識別碼）；`bucket`、`region`（預設 `'us-east-1'`）與 `forcePathStyle`（預設 `true`）必須完全相符。
- 一旦固定後，中介軟體會在每次 SDK 派送前——**包含重試**、`getSignedUrl()` 以及 `getStorageInfo()`（甚至在回傳快取的使用量之前）——驗證目前組態與解析後的 HTTP 請求（`protocol`、`hostname`、`port` 與儲存貯體路徑前綴）。針對單次嘗試的 `put(..., { singleAttempt: true })`、`head()`、`get()`、`deleteVersionOnce()` 與 `scanPrefix()`，已固定的配接器還會額外強制要求無歧義的物件鍵（不得包含點號區段、反斜線或控制字元），並在傳輸前夕驗證序列化後的確切 HTTP 方法、逸出路徑、`host`、查詢參數以及確認不存在 `x-amz-copy-source`，並在回傳時再次檢查作用中的固定狀態（防止 `putOnce` 重複派送，並在發生目的地偏移時銷毀延遲抵達的 `GET`/`HEAD` 回應）。
- 任何目的地不符、無效路由或組態偏移都會擲出經過淨化的錯誤 `S3 destination is unavailable or has changed`，不會洩漏任何憑證、URL 或儲存貯體名稱。已固定的配接器會拒絕重新初始化（即使在 `onDestroy()` 之後呼叫 `onInit()` 仍會擲出例外）；變更設定或輪替憑證後，請建構新的 `S3Adapter`。

固定機制會將解析後的請求路由與您預期的計畫進行比對驗證；它無法辨識 DNS 名稱或代理伺服器後方的實際對象、無法取消已派送的請求，也無法證明呼叫端的授權狀態。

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

`LocalAdapter.exists()` 與 `S3Adapter.exists()` **僅**在物件不存在時（本機為 `ENOENT`；S3 為 HTTP 404 `NotFound` 或 `NoSuchKey`）才會回傳 `false`，而權限錯誤（403）、不安全路徑、連線失敗以及不明確的錯誤都會向外傳遞。使用量計算在遇到無法讀取的目錄時會直接失敗，而不會回傳看似完整的部分總計。請將持續性資料保存在已封裝的應用程式與執行擁有者（execution-owner）執行時期之外。

## 操作 {#operations}

複製時請將原始物件鍵傳遞給 S3 配接器。像是 `каталог/a b%20.png` 這類的鍵會同時保留其中的空格與字面上的 `%20`。配接器會負責對複製標頭進行編碼。

| 介面範圍 | 方法 |
| --- | --- |
| 物件位元組與中繼資料 | `put`、`get`、`head`、`exists` |
| 列出與複製 | `list`、`copy` |
| 移除 | `delete`、含逐鍵失敗資訊的 `deleteMany`、`deleteVersionOnce`（已啟用版本控制的 S3） |
| 暫時性傳遞 | `getSignedUrl` |
| 分段上傳 | `createMultipartUpload`、`uploadPart`、`listParts`、`completeMultipartUpload`、`abortMultipartUpload` |
| 使用量 | `getStorageInfo`、`scanPrefix`（未快取的有界 S3 清單） |

`put` 接受 Node `Readable` 或 `Buffer` 以及 `PutOptions`；`get` 會傳回包含內容中繼資料的串流，並支援位元組範圍與條件式讀取。`list` 使用接續權杖（continuation token）並可對前綴進行分組。複製與上傳結果會帶有 ETag，且可能帶有後端版本 ID。請勿僅憑選用結果欄位來推斷是否啟用版本控制。

| 選項契約 | 欄位 |
| --- | --- |
| `PutOptions` | `contentType`、`singleAttempt?: boolean`、`cacheControl`、`contentDisposition`、`contentEncoding`、`contentLength`、`checksumSHA256`、`metadata` |
| `GetOptions` | `range`（`{ start: number; end: number }`）、`ifNoneMatch`、`ifModifiedSince`、`signal?: AbortSignal` |
| `HeadOptions` | `signal?: AbortSignal` |
| `CopyOptions` | `sourceKey`、`destinationKey`、`metadata`、`metadataDirective`（`'COPY' \| 'REPLACE'`） |
| `ListOptions` | `prefix`、`delimiter`、`maxKeys`、`continuationToken` |

`S3Adapter` 與 `LocalAdapter` 上的 `get(key, { signal })` 和 `head(key, { signal })` 均接受 `AbortSignal`：中止時會取消擱置中的 SDK 或檔案系統請求、在標頭傳輸中途銷毀尚未被取用的 S3 串流，並停止傳回的串流（包括位元組範圍讀取）。

`S3Adapter` 會將 `getStorageInfo()` 結果快取 `60_000` 毫秒（`STORAGE_INFO_CACHE_TTL`），跨呼叫端合併並行冷啟動儲存貯體掃描（僅在完整走訪後填入快取、傳回淺層複本，並在 `onDestroy()` 或重新初始化時中止作用中的掃描），在 `list()`、`listParts()` 與 `getStorageInfo()` 上拒絕遺失、空白、循環或未推進的 S3 分頁權杖，並在 `list()` 項目上傳回 `contentType: ''`（請使用 `head()` 取得儲存的內容類型）。透過已初始化 `S3Adapter` 上的執行個體方法 `storage.getReadMetrics(): S3ReadMetrics`，可檢查 S3 讀取傳輸計數器與 HTTP 代理程式通訊端佇列（公開用於 `GET`/`HEAD`/`LIST` 的數值型 `S3ReadCounters` 以及 `pool: { active, idle, queued }`，排除 `ListParts` 與已取消的等待者，且不包含鍵、儲存貯體、端點或標頭；若在 `onInit()` 之前呼叫則會擲出錯誤）。在 `LocalAdapter` 上，`put()` 會計算 MD5 ETag 並忽略 `checksumSHA256`、`contentLength` 與 `singleAttempt`；`get()` 在條件不符時會擲出 `new Error('Not Modified')`；`list()` 預設 `maxKeys` 為 `1000`（無效值會擲出 `RangeError`）；`uploadPart()` 會驗證 `partNumber` 介於 `1..10000`；而 `getSignedUrl()` 會傳回帶有 `?expires=<ms>` 的預留位置本機 `file` URI。

### 單次嘗試 S3 上傳 {#single-attempt-s3-uploads}

當上傳屬於容量受控或冪等性追蹤的工作，且 S3 SDK 絕不可自動重試 `PutObject` 時，請在 `PutOptions` 中傳入 `singleAttempt: true`。配接器會透過其隔離用戶端（`maxAttempts: 1`、`followRegionRedirects: false`）傳送該請求，而不影響一般 PUT、讀取、複製、分段上傳或並行呼叫端。

- **分派前或明確拒絕**會原封不動地傳播：網路分派前的驗證、簽章或釘選目的地失敗、HTTP `3xx`（包含 `301`/`307` 且不跟隨重新導向）、除 `408` 之外的明確 `4xx`、HTTP `507` 與 `XMinioStorageFull`。
- **分派後的不明確失敗**（連線中斷、`408`、`507`/`XMinioStorageFull` 以外的 `5xx`）會擲出 `S3PutOutcomeUnknownError`（保留 `code: 'S3_PUT_OUTCOME_UNKNOWN'` 與 `cause`；`error.key` 會傳回物件鍵，同時將其排除在 `error.message` 與 JSON 序列化之外）。
- 在 `singleAttempt: true` 成功時若**遺失或空白 ETag**，會擲出 `S3PutAcknowledgementError`（`code: 'S3_PUT_ACKNOWLEDGEMENT_MISSING'`，並非 `S3PutOutcomeUnknownError`）。一般 PUT 則維持其現有的 `{ etag }` 傳回行為。

請在分派前記錄唯一的物件鍵、操作 ID 與預期摘要，使用同一配接器上的 `head(key)` 與 `get(key)` 調節不確定的結果，並依賴持久的應用程式憑證，而非將上傳錯誤或後續讀取視為應用程式認可（commit）的證明。`singleAttempt` 僅限制 SDK 重試次數——它不會阻止呼叫端重播或代理伺服器重試。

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

### 單次嘗試版本刪除（`deleteVersionOnce`） {#single-attempt-version-deletion}

在已釘選且啟用版本控制的 S3 儲存貯體上，請呼叫 `storage.deleteVersionOnce(expected, key, versionId)`，透過隔離的單次嘗試用戶端（`maxAttempts: 1`、`followRegionRedirects: false`）刪除一個經審核的不可變物件版本：

- 若 `versionId` 為空、空白、不可列印或過長（`> 1024`）、字面值 `'null'`/`'undefined'`/`'*'`（不分大小寫），或 `key` 具歧義（點號區段、反斜線、控制字元、`> 1024` UTF-8 位元組、無效的 Unicode），則會在**分派前**拒絕（`Invalid S3 version deletion target`）。
- 在傳輸前立即針對作用中釘選驗證 `expected`、檢查確切的序列化 `DELETE` 方法、主機、逸出路徑與 `versionId` 查詢（拒絕 `x-id=DeleteObject` 以外的額外查詢參數），並在傳回時重新檢查作用中釘選。
- **僅在** HTTP `204` 且 `VersionId === versionId` 與 `!DeleteMarker` 相符時，才解析為 `{ versionId }`。任何其他分派後狀態、遺失或不符的收據、目的地偏移或傳輸失敗，皆會擲出 `S3DeleteVersionOutcomeUnknownError`（`code: 'S3_DELETE_VERSION_OUTCOME_UNKNOWN'`）。切勿盲目重試或退回至僅依賴鍵的 `delete()`；請在釋放配額前先調節確切的 `(key, versionId)`。

### 有界前綴清單（`scanPrefix`） {#bounded-prefix-inventory}

若要針對即時 S3 狀態進行配額調節，請在已釘選的 `S3Adapter` 上呼叫 `storage.scanPrefix(expected, prefix, { signal, maxPages })`。與 `getStorageInfo()` 不同，`scanPrefix` 絕不會加入 60 秒使用量快取：

- 驗證非空且格式正確的 `prefix`（`<= 1024` UTF-8 位元組）與安全整數 `maxPages >= 1`（`Invalid S3 prefix scan bounds`），並在每一頁上驗證確切的序列化 `ListObjectsV2` `GET` 請求（`list-type=2`、`max-keys=1000`、`prefix`、`continuation-token`，且無 `delimiter` 或額外參數）。
- 強制執行嚴格的 UTF-8 位元組鍵順序，並在遇到遺失、負數或不安全的大小、`CommonPrefixes`、重複的鍵，或不完整／超出限制的分頁時明確失敗（`Incomplete or inconsistent S3 prefix page`、`Invalid S3 prefix object`、`Unordered S3 prefix objects`、`S3 prefix scan exceeded its page limit`），僅在最終頁驗證完成後才傳回 `{ usedBytes, objectCount }`。

### 批次刪除收據 {#bulk-deletion-receipts}

`S3Adapter.deleteMany(keys)` 會預先對 `keys` 建立快照並去除重複項（呼叫後變更輸入陣列不會產生任何影響；完全保留字面鍵拼寫），並在傳送任何批次前驗證每個項目皆為非空字串（`Invalid S3 deletion key`）。鍵會以每批 `1_000` 個鍵進行傳送（`S3_DELETE_BATCH`、`Quiet: false`），且每個批次中每個請求的鍵都必須以相符的拼寫在 `Deleted` 與 `Errors` 之間**恰好出現一次**：

- 遺失的鍵會以 `Incomplete S3 deletion result` 拒絕。
- 空白、重複、互相矛盾（同時出現在 `Deleted` 與 `Errors` 中）或不相關的鍵會以 `Unexpected or repeated S3 deletion result` 拒絕。
- 逐鍵錯誤會退回使用 `Message || Code || 'Deletion failed'`。

一旦發生拒絕，便會在傳送任何後續批次前立即停止。較早的批次可能已經移除了物件，因此呼叫端在發生拒絕時必須調節較早的鍵，並在 Promise 解析完成時仍須檢查 `errors`。

### 串流讀寫與簽章 URL {#streaming-and-signed-urls}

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

### 分段上傳流程 {#multipart-upload-flow}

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

針對本機儲存空間，請賦予該服務對其根目錄的獨佔寫入權限。物件操作會拒絕逸出根目錄的路徑以及其底下的符號連結。`.uploads` 目錄與 `.meta.json` 附屬檔案屬於配接器管理。清單游標屬於核發該游標的前綴與分隔符號。單一頁面會將物件與分組前綴一併計入 `maxKeys`。

分段上傳 ID 會繫結至其原始物件鍵。完成階段會驗證所提供的分段編號與 ETag，並在替換物件內容之前於同一檔案系統上組裝物件。無效的分段收據會保留先前的內容以供存取，並讓已上傳的分段保持備妥以供重試。

在完成分段上傳之前，請使用 `listParts` 取得後端的權威分段編號與 ETag。本機分段記錄保存在記憶體中，且會在處理程序重新啟動時遺失；若無法接受此限制，請使用持久性後端。本機配接器的簽章 URL 行為也需要應用程式 HTTP 傳遞路由。S3 使用量報告經過快取；它並非不可分割（atomic）的配額閘道。

## 應用程式邊界 {#application-boundary}

在呼叫配接器之前，請先解析獲得許可的物件鍵。在應用程式服務中強制執行資源擁有權、存取原則、上傳限制與交易式中繼資料變更。切勿僅根據儲存操作成功來推斷授權。部分刪除錯誤必須對清理工作保持可見。

如需完整的匯出型別，請參閱[組合邊界](../../foundations/composition.md)、[共用存取原則](../../auth/access-policy.md)與 [API 索引](../../reference/api-index.mdx)。
