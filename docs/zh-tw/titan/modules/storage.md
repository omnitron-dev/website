---
id: "zh-tw/titan/modules/storage"
slug: "/zh-tw/docs/titan/modules/storage"
title: "titan-storage 儲存模組"
description: "以單一串流配接器合約整合本機與 S3 物件儲存。"
locale: "zh-tw"
canonicalId: "titan/modules/storage"
canonicalSha256: "080af754aee4f108"
---

# titan-storage 儲存模組 {#titan-storage}

`@omnitron-dev/titan-storage` 提供 `StorageAdapter`、`LocalAdapter`、`S3Adapter`、`S3Destination`、`S3PutOutcomeUnknownError`、`S3PutAcknowledgementError`、`S3DeleteVersionOutcomeUnknownError`、`StorageModule` 以及 `STORAGE_ADAPTER` 注入權杖（injection token）。它負責管理物件位元組資料與配接器生命週期。帳戶紀錄、授權、租戶、配額、分享連結與應用程式中繼資料仍由應用程式程式碼負責。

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

此模組提供 `StorageModule.forRoot({ backend: 's3' | 'local' })`（不提供 `forRootAsync` 或 `isGlobal` 選項），並使用 Titan 的設定與日誌記錄器相依性註冊一個選定的配接器。此套件目前包含 S3 SDK 相依套件；選擇本機後端可避免初始化 S3 用戶端，但不會從安裝中移除這些套件。兩個配接器皆實作相同的伺服器端串流介面；這並非瀏覽器端上傳用戶端。

## 設定與生命週期 {#configuration-and-lifecycle}

| 後端 | 設定 |
| --- | --- |
| 本機 | `storage.local.basePath`；預設為 `./data/storage` |
| S3 | `storage.s3`：`bucket`、`accessKeyId`、`secretAccessKey`；選用項目包含 `endpoint`、`region`（`'us-east-1'`）、`forcePathStyle`（`true`）、`maxSockets`（`200`）、`connectionTimeout`（`5000`）、`socketTimeout`（`30000`） |

若未設定 `storage.s3`，S3 會從環境變數讀取 `S3_ENDPOINT`、`S3_ACCESS_KEY`、`S3_SECRET_KEY` 與 `S3_BUCKET`——這四個變數必須全部設定，否則初始化將擲回錯誤。請透過執行時期設定提供憑證。本機初始化會相對於應用程式的工作目錄解析設定的路徑，而不會建立任何檔案。首次儲存作業會建立並驗證根目錄；並行作業會共用此項作業。因此，當應用程式由另一個提供者提供服務時，未使用的本機配接器不會更動檔案系統。初始化失敗會傳遞給每一個等待中的呼叫端，並在儲存問題修復後可重試。

S3 初始化會建立兩個共用同一個 HTTP socket 集區的 SDK 用戶端——標準重試用戶端與專用於 `singleAttempt: true` 寫入的單次嘗試用戶端——且不會記錄任何儲存貯體（bucket）或端點值。`toJSON()` 會回傳 `{ backend: 's3' }`，使序列化配接器時不會洩漏設定、憑證或用戶端。`onDestroy()` 會銷毀這兩個用戶端並清除作用中的目的地。當配接器註冊為模組提供者時，其生命週期管理權歸屬於 Titan。直接建構配接器的呼叫端必須自行呼叫其生命週期方法。

### 固定 S3 目的地 {#pinning-an-s3-destination}

當儲存作業必須以一個經審查的儲存貯體與端點為目標——而絕非環境預設的 AWS 端點或經過修改的執行時期設定——請固定從獨立受信任計畫載入的 `S3Destination`（`endpoint`、`bucket`、`region`、`forcePathStyle`）：

- `S3Adapter.createVerified(config, logger, expected)` 會初始化一個全新的配接器並在不發出網路呼叫的情況下驗證其作用中路由，若驗證失敗則銷毀該配接器（呼叫端仍負責呼叫 `onDestroy()`）。
- 對於透過相依性注入（DI）取得的配接器，請縮小範圍檢查 `storage instanceof S3Adapter`，並在初始化後呼叫 `storage.assertDestination(expected)`。
- `endpoint` 必須為明確且不含憑證的 HTTP 或 HTTPS 來源（不得包含 userinfo、路徑前綴、查詢字串或片段）；`bucket`、`region`（預設為 `'us-east-1'`）與 `forcePathStyle`（預設為 `true`）必須完全相符。
- 一旦固定，中介軟體會在每次 SDK 派送之前——**包含重試**、`getSignedUrl()` 與 `getStorageInfo()`（甚至在回傳快取的使用量之前）——同時驗證目前的設定與已解析的 HTTP 請求（`protocol`、`hostname`、`port` 與儲存貯體路徑前綴）。在單次嘗試的 `put(..., { singleAttempt: true })`、`head()`、`get()`、`deleteVersionOnce()` 與 `scanPrefix()` 上，已固定的配接器會額外強制要求無歧義的物件索引鍵（不得包含點區段、反斜線或控制字元），在傳輸前驗證確切的序列化 HTTP 方法、跳脫後的路徑、`host`、查詢參數以及未包含 `x-amz-copy-source`，並在回傳時重新檢查作用中的固定設定（防止 `putOnce` 重複派送，並在發生目的地偏移時銷毀延遲的 `GET`/`HEAD` 回應）。
- 任何目的地不相符、無效路由或設定偏移都會擲回經清理的錯誤 `S3 destination is unavailable or has changed`，而不會洩漏憑證、URL 或儲存貯體名稱。已固定的配接器會拒絕重新初始化（即使在 `onDestroy()` 之後呼叫 `onInit()` 也會擲回錯誤）；變更設定或輪替憑證後，請建構新的 `S3Adapter`。

固定機制會比對已解析的請求路由與您的預期計畫；它無法識別 DNS 名稱或代理伺服器背後的實體、取消已經派送的請求，或證明呼叫端的授權。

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

`LocalAdapter.exists()` 與 `S3Adapter.exists()` **僅**在物件遺失時回傳 `false`（本機為 `ENOENT`；S3 上為 HTTP 404 `NotFound` 或 `NoSuchKey`），同時會讓權限錯誤（403）、不安全路徑、連線失敗與不明確的錯誤向外傳遞。使用量計算在遇到無法讀取的目錄時會失敗，而非回傳看似完整實則部分的總計。請將永續性資料保留在密封的應用程式與執行擁有者執行時期之外。

## 操作 {#operations}

複製時請將原始物件鍵傳遞給 S3 配接器。例如 `каталог/a b%20.png` 這類鍵會同時保留其中的空格與字面上的 `%20`。配接器會負責編碼複製標頭。

| 介面範疇 | 方法 |
| --- | --- |
| 物件位元組與中繼資料 | `put`, `get`, `head`, `exists` |
| 清單列舉與複製 | `list`, `copy` |
| 移除 | `delete`、支援個別鍵失敗回報的 `deleteMany`、`deleteVersionOnce`（已啟用版本控制的 S3） |
| 暫時傳遞 | `getSignedUrl` |
| 分段上傳 | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| 用量 | `getStorageInfo`、`scanPrefix`（無快取的有界 S3 盤點） |

`put` 接受 Node `Readable` 或 `Buffer` 以及 `PutOptions`；`get` 會傳回包含內容中繼資料的串流，並支援位元組範圍與條件式讀取。`list` 使用接續權杖，且可將前綴分組。複製與上傳結果會包含 ETag，並可能包含後端版本 ID。請勿僅憑選用結果欄位來推斷是否啟用了版本控制。

| 選項合約 | 欄位 |
| --- | --- |
| `PutOptions` | `contentType`, `singleAttempt?: boolean`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start: number; end: number }`), `ifNoneMatch`, `ifModifiedSince`, `signal?: AbortSignal` |
| `HeadOptions` | `signal?: AbortSignal` |
| `CopyOptions` | `sourceKey`, `destinationKey`, `metadata`, `metadataDirective` (`'COPY' \| 'REPLACE'`) |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

`S3Adapter` 與 `LocalAdapter` 上的 `get(key, { signal })` 和 `head(key, { signal })` 均接受 `AbortSignal`：中止時會取消待處理的 SDK 或檔案系統請求、在標頭傳輸中途銷毀尚未取用的 S3 串流，並停止所傳回的串流（包含位元組範圍讀取）。

`S3Adapter` 會將 `getStorageInfo()` 結果快取 `60_000` 毫秒（`STORAGE_INFO_CACHE_TTL`），跨越呼叫端合併並行的冷儲存貯體掃描（僅在完整走訪後填入快取、傳回淺層複本，並在 `onDestroy()` 或重新初始化時中止進行中的掃描），在 `list()`、`listParts()` 與 `getStorageInfo()` 上拒絕遺漏、空白、循環或未推進的 S3 分頁權杖，並在 `list()` 項目中傳回 `contentType: ''`（請使用 `head()` 取得已儲存的內容類型）。您可透過已初始化 `S3Adapter` 上的執行個體方法 `storage.getReadMetrics(): S3ReadMetrics` 來檢查 S3 讀取傳輸計數器與 HTTP 代理程式 socket 佇列（公開 `GET`/`HEAD`/`LIST` 的數值型 `S3ReadCounters` 以及 `pool: { active, idle, queued }`，排除 `ListParts` 與已取消的等待者，且不包含鍵、儲存貯體、端點或標頭；若在 `onInit()` 之前呼叫則會擲回錯誤）。在 `LocalAdapter` 上，`put()` 會計算 MD5 ETag 並忽略 `checksumSHA256`、`contentLength` 與 `singleAttempt`；`get()` 會在條件不相符時擲回 `new Error('Not Modified')`；`list()` 預設將 `maxKeys` 設為 `1000`（若為無效值則擲回 `RangeError`）；`uploadPart()` 會驗證 `partNumber` 位於 `1..10000` 範圍內；而 `getSignedUrl()` 則會傳回帶有 `?expires=<ms>` 的預留位置本機 `file` URI。

### 單次嘗試 S3 上傳 {#single-attempt-s3-uploads}

當上傳屬於受容量控制或具冪等性追蹤的工作，且 S3 SDK 不得自動重試 `PutObject` 時，請在 `PutOptions` 中傳遞 `singleAttempt: true`。配接器會透過其獨立的用戶端（`maxAttempts: 1`、`followRegionRedirects: false`）發送該請求，且不會影響一般的 PUT、讀取、複製、分段上傳或並行呼叫端。

- **分派前或明確拒絕**會原封不動地向上傳遞：發送至網路前的驗證、簽章或釘選目的地失敗、HTTP `3xx`（包含不跟隨重新導向的 `301`/`307`）、除 `408` 以外的明確 `4xx`、HTTP `507` 以及 `XMinioStorageFull`。
- **分派後的模糊失敗**（連線中斷、`408`、`507`/`XMinioStorageFull` 以外的 `5xx`）會擲回 `S3PutOutcomeUnknownError`（`code: 'S3_PUT_OUTCOME_UNKNOWN'`，保留 `cause`；`error.key` 會傳回物件鍵，同時避免其出現在 `error.message` 與 JSON 序列化結果中）。
- **`singleAttempt: true` 成功時若遺漏或為空白 ETag**，會擲回 `S3PutAcknowledgementError`（`code: 'S3_PUT_ACKNOWLEDGEMENT_MISSING'`，而非 `S3PutOutcomeUnknownError`）。一般的 PUT 仍維持其現有的 `{ etag }` 傳回行為。

請在分派前先記錄唯一的物件鍵、操作 ID 與預期摘要，使用同一個配接器上的 `head(key)` 與 `get(key)` 來對帳不確定的結果，並依賴耐久的應用程式證據，而非將上傳錯誤或後續讀取視為應用程式已認可的證明。`singleAttempt` 僅限制 SDK 重試次數——它無法防止呼叫端重播或代理伺服器重試。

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

在已釘選且啟用版本控制的 S3 儲存貯體上，請呼叫 `storage.deleteVersionOnce(expected, key, versionId)`，透過獨立的單次嘗試用戶端（`maxAttempts: 1`、`followRegionRedirects: false`）刪除單一經檢視的不可變物件版本：

- **在分派前拒絕**（`Invalid S3 version deletion target`）：當 `versionId` 為空、僅含空白字元、含不可列印字元、過長（`> 1024`）、字面為 `'null'`/`'undefined'`/`'*'`（不分大小寫），或 `key` 模糊不明（點區段、反斜線、控制字元、`> 1024` UTF-8 位元組、無效的 Unicode）。
- 針對作用中的釘選目標驗證 `expected`，並在傳輸前夕檢查確切的已序列化 `DELETE` 方法、主機、已逸出路徑與 `versionId` 查詢（拒絕 `x-id=DeleteObject` 以外的額外查詢參數），並在傳回時重新檢查作用中的釘選目標。
- **僅在** HTTP `204` 且 `VersionId === versionId` 與 `!DeleteMarker` 相符時，才解析傳回 `{ versionId }`。任何其他分派後狀態、遺漏／不相符的回執、目的地偏移或傳輸失敗，皆會擲回 `S3DeleteVersionOutcomeUnknownError`（`code: 'S3_DELETE_VERSION_OUTCOME_UNKNOWN'`）。切勿盲目重試或退回使用僅依鍵刪除的 `delete()`；請先對帳確切的 `(key, versionId)`，再釋放配額。

### 有界前綴盤點（`scanPrefix`） {#bounded-prefix-inventory}

若要針對即時 S3 狀態進行配額對帳，請在已釘選的 `S3Adapter` 上呼叫 `storage.scanPrefix(expected, prefix, { signal, maxPages })`。與 `getStorageInfo()` 不同，`scanPrefix` 永遠不會加入 60 秒的用量快取：

- 驗證非空且格式正確的 `prefix`（`<= 1024` UTF-8 位元組）以及安全整數 `maxPages >= 1`（`Invalid S3 prefix scan bounds`），並在每一頁上驗證確切的已序列化 `ListObjectsV2` `GET` 請求（`list-type=2`、`max-keys=1000`、`prefix`、`continuation-token`，且無 `delimiter` 或額外參數）。
- 強制要求 HTTP `200`（`$metadata.httpStatusCode === 200`，拒絕例如 `206` 等部分回應）、拒絕包含非空 `StartAfter` 或 `Delimiter` 的回應（使部分清單或設有下限的清單無法在結算儲存空間配額前證明前綴為空）、強制執行嚴格的 UTF-8 位元組鍵排序，並在大小遺漏、為負數或不安全、出現 `CommonPrefixes`、鍵重複，或分頁不完整／超出限制時明確失敗（`Incomplete or inconsistent S3 prefix page`、`Invalid S3 prefix object`、`Unordered S3 prefix objects`、`S3 prefix scan exceeded its page limit`），僅在驗證完最後一頁後才傳回 `{ usedBytes, objectCount }`。

### 批次刪除回執 {#bulk-deletion-receipts}

`S3Adapter.deleteMany(keys)` 會事先對 `keys` 建立快照並去除重複項（呼叫後再變動輸入陣列不會產生任何影響；完全保留字面上的鍵拼寫），並在發送任何批次前驗證每個項目皆為非空字串（`Invalid S3 deletion key`）。鍵會以 `1_000` 個鍵為一批次發送（`S3_DELETE_BATCH`、`Quiet: false`），且每個批次中要求的每個鍵都必須以相符的拼寫**恰好出現一次**於 `Deleted` 與 `Errors` 之間：

- 遺漏的鍵會以 `Incomplete S3 deletion result` 拒絕。
- 空白、重複、矛盾（同時出現在 `Deleted` 與 `Errors` 中）或不相關的鍵會以 `Unexpected or repeated S3 deletion result` 拒絕。
- 個別鍵錯誤會退回使用 `Message || Code || 'Deletion failed'`。

一旦發生拒絕，系統會在發送任何後續批次前立即停止。先前的批次可能已經移除了物件，因此呼叫端在發生拒絕時必須對帳先前的鍵，並且在 Promise 解析完成時仍須檢查 `errors`。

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

對於本機儲存空間，請賦予服務對其根目錄的獨佔寫入存取權。物件操作會拒絕逸出根目錄的路徑以及其下的符號連結。`.uploads` 目錄與 `.meta.json` 附屬檔案屬於配接器管理。清單游標屬於核發它的前綴與分隔字元。每一頁都會將物件與分組前綴同時計入 `maxKeys`。

分段上傳 ID 會繫結至其原始物件鍵。完成程序會驗證提供的分段編號與 ETag，並在替換內容前於同一個檔案系統上組裝該物件。無效的分段回執會讓先前內容保持可用，並讓已上傳的分段維持就緒狀態以供重試。

請在完成分段上傳前，使用 `listParts` 取得後端具權威性的分段編號與 ETag。本機分段記錄保存在記憶體中，且會在處理程序重新啟動時遺失；當無法接受該限制時，請使用耐久的後端。本機配接器的簽章 URL 行為亦需要應用程式提供 HTTP 傳遞路由。S3 用量回報經過快取；它並非不可分割的配額閘門。

## 應用程式邊界 {#application-boundary}

請在呼叫配接器前先解析出允許的物件鍵。在應用程式服務中強制執行資源擁有權、存取原則、上傳限制與交易式中繼資料變更。切勿僅因儲存操作成功而推導出授權結果。部分刪除錯誤必須對清理工作保持可見。

完整的匯出型別請參閱[組合邊界](../../foundations/composition.md)、[共用存取原則](../../auth/access-policy.md)與[API 索引](../../reference/api-index.mdx)。
