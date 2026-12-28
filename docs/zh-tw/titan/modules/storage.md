---
id: "zh-tw/titan/modules/storage"
slug: "/zh-tw/docs/titan/modules/storage"
title: "titan-storage 物件儲存"
description: "以單一串流轉接器合約整合本機與 S3 物件儲存。"
locale: "zh-tw"
canonicalId: "titan/modules/storage"
canonicalSha256: "dbeb31d880c0a5bc"
---

# titan-storage 物件儲存 {#titan-storage}

`@omnitron-dev/titan-storage` 提供 `StorageAdapter`、`LocalAdapter`、`S3Adapter`、`StorageModule` 以及 `STORAGE_ADAPTER` 注入權杖（injection token）。它負責管理物件位元組資料與轉接器的生命週期；帳戶紀錄、授權驗證、租戶、配額、分享連結與應用程式中繼資料則仍屬於應用程式程式碼的職責。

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

此模組會使用 Titan 的設定與日誌記錄器相依項目來註冊所選的單一轉接器。本套件目前包含 S3 SDK 相依套件；選擇本機後端可避免初始化 S3 用戶端，但不會將這些套件從安裝內容中移除。兩個轉接器皆實作相同的伺服器端串流介面；它並非瀏覽器端上傳用戶端。

## 設定與生命週期 {#configuration-and-lifecycle}

| 後端 | 設定 |
| --- | --- |
| 本機 | `storage.local.basePath`；預設為 `./data/storage` |
| S3 | `storage.s3`：`bucket`、`accessKeyId`、`secretAccessKey`；選填欄位包括 `endpoint`、`region`、`forcePathStyle`、`maxSockets`、`connectionTimeout`、`socketTimeout` |

若未設定 `storage.s3`，S3 會從環境變數讀取 `S3_ENDPOINT`、`S3_ACCESS_KEY`、`S3_SECRET_KEY` 與 `S3_BUCKET`。請透過執行時期設定提供憑證。本機端初始化會根據應用程式的工作目錄解析所設定的路徑，而不會立即建立檔案。第一次執行儲存操作時才會建立並驗證根目錄；並行操作會共用這項初始化作業。因此，當應用程式改由其他提供者服務時，未使用的本機轉接器不會更動檔案系統。初始化失敗時，錯誤會回傳給所有等待中的呼叫端，待儲存問題修復後即可重試。

S3 初始化會建立其用戶端，而卸載（teardown）時則會將其銷毀。當轉接器註冊為模組提供者時，其生命週期由 Titan 管理；若呼叫端直接建構轉接器實例，則必須自行呼叫其生命週期方法。

當物件不存在時，`exists()` 會回傳 `false`；但權限錯誤、不安全路徑以及損毀的中繼資料仍會拋出錯誤。容量計算在遇到無法讀取的目錄時會直接失敗，而不會回傳看似完整但實際上僅為部分的總計。請將持續性資料存放在封裝的應用程式與執行擁有者（execution-owner）執行時期環境之外。

## 操作 {#operations}

複製物件時，請將原始物件鍵（object key）傳遞給 S3 轉接器。例如 `каталог/a b%20.png` 這類鍵值會同時保留其中的空格與字面上的 `%20`，轉接器會負責對複製標頭進行編碼。

| 功能面向 | 方法 |
| --- | --- |
| 物件位元組與中繼資料 | `put`、`get`、`head`、`exists` |
| 列舉與複製 | `list`、`copy` |
| 移除 | `delete`、可回報個別鍵值失敗的 `deleteMany` |
| 暫時性傳遞 | `getSignedUrl` |
| 分段上傳 | `createMultipartUpload`、`uploadPart`、`listParts`、`completeMultipartUpload`、`abortMultipartUpload` |
| 使用量 | `getStorageInfo` |

`put` 接受 Node `Readable` 或 `Buffer` 以及 `PutOptions`；`get` 會回傳包含內容中繼資料的串流，並支援位元組範圍與條件式讀取。`list` 使用接續權杖（continuation token），並可依前綴分組。複製與上傳結果會帶有 ETag，且可能帶有後端版本 ID；請勿僅根據選填的回傳欄位來推斷是否啟用了版本控制。

| 選項合約 | 欄位 |
| --- | --- |
| `PutOptions` | `contentType`、`cacheControl`、`contentDisposition`、`contentEncoding`、`contentLength`、`checksumSHA256`、`metadata` |
| `GetOptions` | `range`（`{ start, end? }`）、`ifNoneMatch`、`ifModifiedSince` |
| `CopyOptions` | `metadataDirective`（`'COPY' \| 'REPLACE'`）、`contentType`、`metadata` |
| `ListOptions` | `prefix`、`delimiter`、`maxKeys`、`continuationToken` |

`S3Adapter` 會將 `getStorageInfo()` 的結果快取 `60_000` 毫秒（`STORAGE_INFO_CACHE_TTL`），並以每批 `1_000` 個鍵值（`S3_DELETE_BATCH`）的單位批次執行 `deleteMany` 呼叫。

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

針對本機儲存，請賦予服務對其根目錄的獨佔寫入權限。物件操作會拒絕逸出根目錄的路徑以及根目錄底下的符號連結。`.uploads` 目錄與 `.meta.json` 附屬檔案皆屬於轉接器管理。列舉游標（listing cursor）僅適用於發出該游標時所使用的前綴與分隔符號。單一分頁中的物件與分組前綴都會計入 `maxKeys` 上限。

分段上傳 ID 會繫結至其原始物件鍵。完成上傳階段會驗證所提供的分段編號與 ETag，並在替換原本內容之前，先於同一檔案系統上組裝物件。若分段接收驗證失敗，既有內容仍可正常存取，且已上傳的分段會保留以便重試。

在完成分段上傳之前，請先使用 `listParts` 取得後端的權威分段編號與 ETag。本機分段上傳的追蹤狀態僅保存在記憶體中，處理程序重啟後便會遺失；若無法接受此限制，請改用持久性後端。此外，本機轉接器的簽章 URL 行為需要搭配應用程式的 HTTP 傳遞路由才能運作。S3 的使用量回報經過快取，因此不適合用作不可分割的（atomic）配額閘門。

## 應用程式邊界 {#application-boundary}

請在呼叫轉接器之前先解析出經授權允許的物件鍵，並在應用程式服務中強制執行資源擁有權、存取原則、上傳限制以及交易式的中繼資料變更。切勿僅因儲存操作成功就視為已取得授權。部分刪除的錯誤狀態也必須對清理工作（cleanup jobs）保持可見。

如需完整的匯出型別定義，請參閱[組合邊界](../../foundations/composition.md)、[共用存取原則](../../auth/access-policy.md)與 [API 索引](../../reference/api-index.mdx)。
