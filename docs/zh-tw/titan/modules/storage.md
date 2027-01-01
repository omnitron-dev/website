---
id: "zh-tw/titan/modules/storage"
slug: "/zh-tw/docs/titan/modules/storage"
title: "Titan 儲存體 (titan-storage)"
description: "透過單一串流配接器合約整合本機與 S3 物件儲存。"
locale: "zh-tw"
canonicalId: "titan/modules/storage"
canonicalSha256: "882ffdfa6da728d1"
---

# Titan 儲存體 (titan-storage) {#titan-storage}

`@omnitron-dev/titan-storage` 提供 `StorageAdapter`、`LocalAdapter`、`S3Adapter`、`StorageModule` 以及 `STORAGE_ADAPTER` 注入權杖（injection token）。它負責管理物件位元組與配接器生命週期；帳戶紀錄、授權、租戶、配額、分享連結與應用程式中繼資料則仍由應用程式程式碼負責。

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

此模組提供 `StorageModule.forRoot({ backend: 's3' | 'local' })`（不提供 `forRootAsync` 或 `isGlobal` 選項），並使用 Titan 的設定與記錄器（logger）相依套件來註冊單一選定的配接器。此套件目前包含 S3 SDK 相依套件；選擇本機後端可避免初始化 S3 用戶端，但不會從安裝中移除這些套件。兩種配接器皆實作相同的伺服器端串流介面；這並非瀏覽器上傳用戶端。

## 設定與生命週期 {#configuration-and-lifecycle}

| 後端 | 設定 |
| --- | --- |
| 本機（Local） | `storage.local.basePath`；預設為 `./data/storage` |
| S3 | `storage.s3`：`bucket`、`accessKeyId`、`secretAccessKey`；選填項目為 `endpoint`、`region`（`'us-east-1'`）、`forcePathStyle`（`true`）、`maxSockets`（`200`）、`connectionTimeout`（`5000`）、`socketTimeout`（`30000`） |

若未設定 `storage.s3`，S3 會從環境變數讀取 `S3_ENDPOINT`、`S3_ACCESS_KEY`、`S3_SECRET_KEY` 與 `S3_BUCKET`——這四個變數必須全部設定，否則初始化將會擲出錯誤。請透過執行時期設定提供憑證。本機初始化會根據應用程式的工作目錄解析設定的路徑，而不會建立任何檔案。首次儲存操作會建立並驗證根目錄；並行操作會共用這項初始化作業。因此，當應用程式由另一個提供者服務時，未使用的本機配接器不會動到檔案系統。若初始化失敗，每個等待中的呼叫端都會收到該錯誤，且在修正儲存問題後可重新嘗試。

S3 初始化會建立其用戶端；拆解（teardown）時則會將其銷毀。當配接器註冊為模組提供者（module provider）時，生命週期由 Titan 負責管理。直接建構配接器的呼叫端必須自行呼叫其生命週期方法。

`LocalAdapter.exists()` 與 `S3Adapter.exists()` **僅**在物件不存在時（本機為 `ENOENT`；S3 為 HTTP 404 `NotFound` 或 `NoSuchKey`）才回傳 `false`，同時會讓權限錯誤（403）、不安全路徑、連線失敗與不明確的錯誤向上傳遞。使用量計算在遇到無法讀取的目錄時會失敗，而不會回傳看似完整的部分總計。請將持續性資料保留在封裝的應用程式與執行擁有者（execution-owner）執行時期之外。

## 操作 {#operations}

複製物件時，請將原始物件金鑰（object key）傳遞給 S3 配接器。例如 `каталог/a b%20.png` 這樣的金鑰會同時保留其空格與字面上的 `%20`，配接器會負責對複製標頭進行編碼。

| 功能面向 | 方法 |
| --- | --- |
| 物件位元組與中繼資料 | `put`、`get`、`head`、`exists` |
| 列出與複製 | `list`、`copy` |
| 移除 | `delete`、含個別金鑰失敗資訊的 `deleteMany` |
| 暫時性傳遞 | `getSignedUrl` |
| 分段上傳 | `createMultipartUpload`、`uploadPart`、`listParts`、`completeMultipartUpload`、`abortMultipartUpload` |
| 使用量 | `getStorageInfo` |

`put` 接受 Node `Readable` 或 `Buffer` 與 `PutOptions`；`get` 回傳包含內容中繼資料的串流，並支援位元組範圍（byte ranges）與條件式讀取。`list` 使用接續權杖（continuation tokens），並可將前綴分組。複製與上傳結果皆帶有 ETag，且可能帶有後端版本 ID。請勿僅憑選填的結果欄位來推斷是否啟用版本控制。

| 選項合約 | 欄位 |
| --- | --- |
| `PutOptions` | `contentType`、`cacheControl`、`contentDisposition`、`contentEncoding`、`contentLength`、`checksumSHA256`、`metadata` |
| `GetOptions` | `range`（`{ start: number; end: number }`）、`ifNoneMatch`、`ifModifiedSince`、`signal?: AbortSignal` |
| `HeadOptions` | `signal?: AbortSignal` |
| `CopyOptions` | `sourceKey`、`destinationKey`、`metadata`、`metadataDirective`（`'COPY' \| 'REPLACE'`） |
| `ListOptions` | `prefix`、`delimiter`、`maxKeys`、`continuationToken` |

`S3Adapter` 與 `LocalAdapter` 上的 `get(key, { signal })` 和 `head(key, { signal })` 皆接受 `AbortSignal`：中止時會取消待處理的 SDK 或檔案系統請求、在標頭傳輸途中銷毀尚未被取用的 S3 串流，並停止回傳的串流（包含位元組範圍讀取）。

`S3Adapter` 會將 `getStorageInfo()` 的結果快取 `60_000` 毫秒（`STORAGE_INFO_CACHE_TTL`），跨呼叫端合併並行的冷儲存桶（cold bucket）掃描（僅在完整走訪完成時才填入快取、回傳淺層複本，並在 `onDestroy()` 或重新初始化時中止作用中的掃描），將 `deleteMany` 呼叫以每批 `1_000` 個金鑰（`S3_DELETE_BATCH`）進行批次處理，在 `list()`、`listParts()` 與 `getStorageInfo()` 中拒絕遺漏、空白、循環或未推進的 S3 分頁權杖，並在 `list()` 項目中回傳 `contentType: ''`（請使用 `head()` 取得儲存的內容類型）。您可透過 `S3Adapter.getReadMetrics(): S3ReadMetrics` 檢視 S3 讀取傳輸計數器與 HTTP 代理程式 socket 佇列（該方法會公開 `GET`/`HEAD`/`LIST` 的數值型 `S3ReadCounters` 以及 `pool: { active, idle, queued }`，不含 `ListParts` 與已取消的等待者，且不包含任何金鑰、儲存桶、端點或標頭資訊）。在 `LocalAdapter` 上，`put()` 會計算 MD5 ETag 並忽略 `checksumSHA256` / `contentLength`；`get()` 在條件不符時會擲出 `new Error('Not Modified')`；`list()` 的 `maxKeys` 預設為 `1000`（無效值會擲出 `RangeError`）；`uploadPart()` 會驗證 `partNumber` 是否在 `1..10000` 範圍內；而 `getSignedUrl()` 則會回傳帶有 `?expires=<ms>` 的預留位置本機 `file` URI。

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

針對本機儲存，請賦予服務對其根目錄的獨占寫入權限。物件操作會拒絕逸出根目錄的路徑以及位於其下的符號連結（symbolic links）。`.uploads` 目錄與 `.meta.json` 附屬檔案（sidecars）皆屬於配接器內部管理。列表游標（listing cursor）專屬於核發該游標的前綴與分隔符號。單一分頁會將物件與分組前綴同時計入 `maxKeys`。

分段上傳 ID 會繫結至其原始物件金鑰。完成階段會驗證提供的分段編號與 ETag，並在替換內容之前於同一個檔案系統上組裝物件。若收到錯誤的分段回執，先前的內容仍會保持可用狀態，且已上傳的分段會保留以供重試。

在完成分段上傳前，請先使用 `listParts` 從後端取得具權威性的分段編號與 ETag。本機分段上傳的紀錄保存於記憶體中，程序重啟後便會遺失；若無法接受此限制，請改用具備耐久性的後端。本機配接器的簽章 URL 行為亦需要應用程式提供 HTTP 傳遞路由。S3 使用量回報經過快取，並非不可分割的（atomic）配額閘門。

## 應用程式邊界 {#application-boundary}

在呼叫配接器之前，請先解析出經允許的物件金鑰。請在應用程式服務中強制執行資源擁有權、存取原則、上傳限制與交易式中繼資料變更。切勿僅因儲存操作成功就推斷具備授權。部分刪除錯誤必須對清理工作保持可見。

如需完整的匯出型別，請參閱[組合邊界](../../foundations/composition.md)、[共用存取原則](../../auth/access-policy.md)與[API 索引](../../reference/api-index.mdx)。
