---
id: "zh-tw/titan/modules/storage"
slug: "/zh-tw/docs/titan/modules/storage"
title: "titan-storage 物件儲存"
description: "以單一串流配接器介面封裝本機與 S3 物件儲存。"
locale: "zh-tw"
canonicalId: "titan/modules/storage"
canonicalSha256: "e1a9899d2412659e"
---

# titan-storage 物件儲存 {#titan-storage}

`@omnitron-dev/titan-storage` 提供 `StorageAdapter`、`LocalAdapter`、`S3Adapter`、`S3Destination`、`S3PutOutcomeUnknownError`、`S3PutAcknowledgementError`、`StorageModule` 以及 `STORAGE_ADAPTER` 注入權杖。它負責管理物件位元組與配接器的生命週期。帳號記錄、授權、租戶、配額、分享連結與應用程式中繼資料仍由應用程式程式碼自行管理。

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

此模組提供 `StorageModule.forRoot({ backend: 's3' | 'local' })`（不提供 `forRootAsync` 或 `isGlobal` 選項），並使用 Titan 的設定與日誌相依性註冊一個選定的配接器。此套件目前包含 S3 SDK 相依套件；選擇本機後端可避免初始化 S3 用戶端，但不會將這些套件從安裝中移除。兩個配接器皆實作相同的伺服器端串流介面；這並非瀏覽器端上傳用戶端。

## 設定與生命週期 {#configuration-and-lifecycle}

| 後端 | 設定 |
| --- | --- |
| 本機 | `storage.local.basePath`；預設為 `./data/storage` |
| S3 | `storage.s3`：`bucket`、`accessKeyId`、`secretAccessKey`；選用 `endpoint`、`region`（`'us-east-1'`）、`forcePathStyle`（`true`）、`maxSockets`（`200`）、`connectionTimeout`（`5000`）、`socketTimeout`（`30000`） |

若未設定 `storage.s3`，S3 會從環境變數讀取 `S3_ENDPOINT`、`S3_ACCESS_KEY`、`S3_SECRET_KEY` 與 `S3_BUCKET` — 這四個變數必須全部設定，否則初始化會擲出錯誤。請透過執行時期設定提供憑證。本機初始化會相對於應用程式的工作目錄解析設定的路徑，且不會建立任何檔案。第一次儲存操作會建立並驗證根目錄；並行操作會共用這項工作。因此，當由其他提供者服務應用程式時，未使用的本機配接器不會異動檔案系統。初始化失敗會傳遞給所有等待中的呼叫端，並在儲存問題修復後可重新嘗試。

S3 初始化會建立兩個共用同一個 HTTP Socket 連線池的 SDK 用戶端 — 標準重試用戶端，以及專供 `singleAttempt: true` 寫入使用的單次嘗試用戶端 — 且不會記錄任何儲存貯體或端點值。`toJSON()` 會回傳 `{ backend: 's3' }`，因此序列化配接器不會洩漏設定、憑證或用戶端。`onDestroy()` 會銷毀兩個用戶端並清除作用中的目的地。當配接器註冊為模組提供者時，生命週期歸 Titan 所有；直接建構配接器的呼叫端必須自行呼叫其生命週期方法。

### 固定 S3 目的地 {#pinning-an-s3-destination}

當儲存操作必須以單一經審核的儲存貯體與端點為目標 — 而絕非環境預設的 AWS 端點或遭修改的執行時期設定 — 請固定一個從獨立信任計畫載入的 `S3Destination`（`endpoint`、`bucket`、`region`、`forcePathStyle`）：

- `S3Adapter.createVerified(config, logger, expected)` 會初始化一個全新的配接器並在不發出網路呼叫的情況下驗證其作用中路由，若驗證失敗則銷毀該配接器（呼叫端仍負責呼叫 `onDestroy()`）。
- 在透過 DI 注入的配接器上，先縮小檢查 `storage instanceof S3Adapter`，再於初始化後呼叫 `storage.assertDestination(expected)`。
- `endpoint` 必須是明確、不含憑證的 HTTP 或 HTTPS 來源（不得包含使用者資訊（userinfo）、路徑前綴、查詢字串或片段識別符）；`bucket`、`region`（預設 `'us-east-1'`）與 `forcePathStyle`（預設 `true`）必須完全相符。
- 一旦固定，中介軟體會在每一次 SDK 派送前驗證目前設定與解析後的 HTTP 請求（`protocol`、`hostname`、`port` 與儲存貯體路徑前綴）— **包含重試**、`getSignedUrl()` 以及 `getStorageInfo()`（甚至在回傳快取使用量之前）。
- 任何目的地不符、無效路由或設定漂移都會擲出經過淨化的錯誤 `S3 destination is unavailable or has changed`，且不會洩漏憑證、URL 或儲存貯體名稱。已固定的配接器會拒絕重新初始化（即使在 `onDestroy()` 之後呼叫 `onInit()` 仍會擲出錯誤）；變更設定或輪替憑證後，請建構新的 `S3Adapter`。

固定目的地只會依據你預期的計畫驗證解析後的請求路由；它無法辨識 DNS 名稱或代理伺服器背後的實際對象、取消已經派送的請求，或證明呼叫端的授權狀態。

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

`LocalAdapter.exists()` 與 `S3Adapter.exists()` **僅**在物件不存在時（本機為 `ENOENT`；S3 為 HTTP 404 `NotFound` 或 `NoSuchKey`）回傳 `false`，同時會讓權限錯誤（403）、不安全路徑、連線失敗與模稜兩可的錯誤繼續向上傳遞。使用量計算遇到無法讀取的目錄時會失敗，而不會回傳看似完整的部分總計。請將永久性資料存放在封存的應用程式與執行擁有者執行時期之外。

## 操作 {#operations}

複製時請將原始物件鍵傳遞給 S3 配接器。例如 `каталог/a b%20.png` 這類鍵會同時保留其空格與字面上的 `%20`。配接器會負責編碼複製標頭。

| 介面 | 方法 |
| --- | --- |
| 物件位元組與中繼資料 | `put`、`get`、`head`、`exists` |
| 清單與複製 | `list`、`copy` |
| 移除 | `delete`、`deleteMany`（含逐鍵失敗資訊） |
| 暫時性傳遞 | `getSignedUrl` |
| 分段上傳 | `createMultipartUpload`、`uploadPart`、`listParts`、`completeMultipartUpload`、`abortMultipartUpload` |
| 使用量 | `getStorageInfo` |

`put` 接受 Node `Readable` 或 `Buffer` 與 `PutOptions`；`get` 會回傳帶有內容中繼資料的串流，並支援位元組範圍與條件式讀取。`list` 使用續傳權杖，並可依前綴分組。複製與上傳結果會包含 ETag，且可能包含後端版本 ID。切勿從選用的結果欄位推斷版本控制狀態。

| 選項契約 | 欄位 |
| --- | --- |
| `PutOptions` | `contentType`、`singleAttempt?: boolean`、`cacheControl`、`contentDisposition`、`contentEncoding`、`contentLength`、`checksumSHA256`、`metadata` |
| `GetOptions` | `range`（`{ start: number; end: number }`）、`ifNoneMatch`、`ifModifiedSince`、`signal?: AbortSignal` |
| `HeadOptions` | `signal?: AbortSignal` |
| `CopyOptions` | `sourceKey`、`destinationKey`、`metadata`、`metadataDirective`（`'COPY' \| 'REPLACE'`） |
| `ListOptions` | `prefix`、`delimiter`、`maxKeys`、`continuationToken` |

`S3Adapter` 與 `LocalAdapter` 上的 `get(key, { signal })` 和 `head(key, { signal })` 皆接受 `AbortSignal`：中止時會取消待處理的 SDK 或檔案系統請求、在標頭傳輸期間銷毀未認領的 S3 串流，並停止回傳的串流（包含位元組範圍讀取）。

`S3Adapter` 會將 `getStorageInfo()` 結果快取 `60_000` 毫秒（`STORAGE_INFO_CACHE_TTL`），在多個呼叫端之間合併並行的冷儲存貯體掃描（僅在完整走訪後填入快取、回傳淺層複本，並在 `onDestroy()` 或重新初始化時中止作用中的掃描），於 `list()`、`listParts()` 與 `getStorageInfo()` 上拒絕遺失、空白、循環或未前進的 S3 分頁權杖，且在 `list()` 項目中回傳 `contentType: ''`（如需已儲存的內容類型請使用 `head()`）。透過 `S3Adapter.getReadMetrics(): S3ReadMetrics` 可檢視 S3 讀取傳輸計數器與 HTTP Agent Socket 佇列（公開 `GET`/`HEAD`/`LIST` 的數值型 `S3ReadCounters` 以及 `pool: { active, idle, queued }`，不包含 `ListParts` 與已取消的等待者，且不含任何鍵、儲存貯體、端點或標頭）。在 `LocalAdapter` 上，`put()` 會計算 MD5 ETag 並忽略 `checksumSHA256`、`contentLength` 與 `singleAttempt`；`get()` 在條件不符時會擲出 `new Error('Not Modified')`；`list()` 會將 `maxKeys` 預設為 `1000`（無效值會擲出 `RangeError`）；`uploadPart()` 會驗證 `partNumber` 是否介於 `1..10000`；而 `getSignedUrl()` 會回傳帶有 `?expires=<ms>` 的預留位置本機 `file` URI。

### 單次嘗試 S3 上傳 {#single-attempt-s3-uploads}

當上傳屬於容量受控或追蹤冪等性的工作，且 S3 SDK 不得自動重試 `PutObject` 時，請在 `PutOptions` 中傳入 `singleAttempt: true`。配接器會透過其隔離的用戶端（`maxAttempts: 1`、`followRegionRedirects: false`）送出該請求，不會影響一般的 PUT、讀取、複製、分段上傳或並行呼叫端。

- **派送前或明確的拒絕**會原樣傳遞：網路派送前的驗證、簽章或固定目的地失敗、HTTP `3xx`（包含 `301`/`307` 且不跟隨重新導向）、除 `408` 以外的明確 `4xx`、HTTP `507` 與 `XMinioStorageFull`。
- **派送後結果不明的失敗**（連線中斷、`408`、除 `507`/`XMinioStorageFull` 以外的 `5xx`）會擲出 `S3PutOutcomeUnknownError`（`code: 'S3_PUT_OUTCOME_UNKNOWN'`，保留 `cause`；`error.key` 會回傳物件鍵，同時不會將其放入 `error.message` 與 JSON 序列化結果中）。
- **遺失或空白的 ETag**：在 `singleAttempt: true` 成功時會擲出 `S3PutAcknowledgementError`（`code: 'S3_PUT_ACKNOWLEDGEMENT_MISSING'`，並非 `S3PutOutcomeUnknownError`）。一般 PUT 會維持既有的 `{ etag }` 回傳行為。

請在派送前記錄唯一的物件鍵、操作 ID 與預期摘要，並在同一個配接器上以 `head(key)` 與 `get(key)` 協調不確定的結果；請依賴持久性的應用程式證據，而非將上傳錯誤或後續讀取視為應用程式已提交的證明。`singleAttempt` 僅限制 SDK 的重試行為 — 它無法防止呼叫端重放或代理伺服器重試。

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

### 批次刪除回執 {#bulk-deletion-receipts}

`S3Adapter.deleteMany(keys)` 會預先快照並去除重複的 `keys`（呼叫後修改輸入陣列不會產生任何影響；會保留精確的字面鍵拼寫），並在送出任何批次前驗證每個項目皆為非空字串（`Invalid S3 deletion key`）。鍵會以 `1_000` 個為一批次送出（`S3_DELETE_BATCH`、`Quiet: false`），且每個批次中要求的每個鍵都必須在 `Deleted` 與 `Errors` 之間以相符拼寫**恰好出現一次**：

- 遺失的鍵會以 `Incomplete S3 deletion result` 拒絕。
- 空白、重複、矛盾（同時出現在 `Deleted` 與 `Errors` 中）或無關的鍵會以 `Unexpected or repeated S3 deletion result` 拒絕。
- 逐鍵錯誤會退回至 `Message || Code || 'Deletion failed'`。

發生拒絕時會立即停止，不會再送出任何後續批次。先前的批次可能已經移除物件，因此呼叫端在發生拒絕時必須協調先前的鍵，且在 Promise 解析成功時仍須檢查 `errors`。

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

對於本機儲存，請授予該服務對其根目錄的獨佔寫入權限。物件操作會拒絕逸出根目錄的路徑以及其下的符號連結。`.uploads` 目錄與 `.meta.json` 附屬檔案歸配接器所有。清單游標屬於核發它的前綴與分隔符號。單一頁面會將物件與分組前綴兩者都計入 `maxKeys`。

分段上傳 ID 會繫結至其原始物件鍵。完成上傳時會驗證提供的分段編號與 ETag，並在同一個檔案系統上組裝物件後才取代其內容。無效的分段回執會保留先前內容可用，並讓已上傳的分段保持可重試狀態。

在完成分段上傳前，請使用 `listParts` 取得後端具權威性的分段編號與 ETag。本機分段上傳的追蹤記錄存放在記憶體中，行程重新啟動後便會遺失；若無法接受此限制，請改用持久性後端。本機配接器的簽章 URL 行為亦需要應用程式提供 HTTP 傳遞路由。S3 使用量報告經過快取，並非原子性的配額閘門。

## 應用程式邊界 {#application-boundary}

請在呼叫配接器前先解析允許的物件鍵。在應用程式服務中強制執行資源擁有權、存取政策、上傳限制與交易式中繼資料變更。切勿僅憑儲存操作成功便推斷已獲授權。部分刪除錯誤必須對清理工作保持可見。

完整匯出型別請參閱[組合邊界](../../foundations/composition.md)、[共用存取政策](../../auth/access-policy.md)與[API 索引](../../reference/api-index.mdx)。
