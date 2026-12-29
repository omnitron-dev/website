---
id: "zh-tw/titan/modules/storage"
slug: "/zh-tw/docs/titan/modules/storage"
title: "titan-storage 儲存模組"
description: "透過單一串流配接器合約存取本機與 S3 物件儲存。"
locale: "zh-tw"
canonicalId: "titan/modules/storage"
canonicalSha256: "47f8104d7ea852eb"
---

# titan-storage 儲存模組 {#titan-storage}

`@omnitron-dev/titan-storage` 提供了 `StorageAdapter`、`LocalAdapter`、`S3Adapter`、`StorageModule` 以及 `STORAGE_ADAPTER` 注入權杖。它負責管理物件位元組與配接器生命週期。帳戶紀錄、授權、租戶、配額、分享連結以及應用程式中繼資料則仍屬於應用程式碼的範疇。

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

此模組提供 `StorageModule.forRoot({ backend: 's3' | 'local' })`（無 `forRootAsync` 或 `isGlobal` 選項），並使用 Titan 的設定與記錄器相依套件來註冊單一選定的配接器。此套件目前包含 S3 SDK 相依套件；選擇本機後端可避免初始化 S3 用戶端，但不會在安裝時移除這些套件。兩個配接器均實作相同的伺服器端串流介面；這並非瀏覽器端上傳用戶端。

## 設定與生命週期 {#configuration-and-lifecycle}

| 後端 | 設定 |
| --- | --- |
| 本機 | `storage.local.basePath`；預設為 `./data/storage` |
| S3 | `storage.s3`：`bucket`、`accessKeyId`、`secretAccessKey`；選填欄位包含 `endpoint`、`region`（`'us-east-1'`）、`forcePathStyle`（`true`）、`maxSockets`（`200`）、`connectionTimeout`（`5000`）、`socketTimeout`（`30000`） |

若未設定 `storage.s3`，S3 會從環境變數讀取 `S3_ENDPOINT`、`S3_ACCESS_KEY`、`S3_SECRET_KEY` 與 `S3_BUCKET` —— 這四個變數必須全部設定，否則初始化將擲出例外錯誤。請透過執行時期設定提供憑證。本機初始化會依據應用程式的工作目錄解析所設定的路徑，且不會建立任何檔案。首次儲存操作才會建立並驗證根目錄；並行操作會共用此項初始化作業。因此，當由其他提供者服務應用程式時，未使用的本機配接器不會更動檔案系統。初始化失敗的錯誤會傳遞給所有等待中的呼叫端，並在儲存問題修復後重新嘗試。

S3 初始化會建立其用戶端；卸載時則會將其銷毀。當配接器註冊為模組提供者時，生命週期管理歸屬於 Titan。若呼叫端直接建構配接器，則必須自行呼叫其生命週期方法。

當物件不存在時，`LocalAdapter.exists()` 會回傳 `false`，同時會將權限錯誤、不安全路徑以及損毀的中繼資料作為錯誤向上傳遞。`S3Adapter.exists()` 在發生任何 `HeadObject` 錯誤（包含驗證、權限或網路失敗）時皆會回傳 `false`，因此當您必須區分物件遺失與傳輸或憑證錯誤時，請直接檢查 `head()`。用量計算在遇到無法讀取的目錄時會失敗，而不會回傳看似完整的部分總計。請將持續性資料保存在已封裝的應用程式與執行擁有者執行時期之外。

## 操作 {#operations}

複製時請將原始物件鍵傳遞給 S3 配接器。像是 `каталог/a b%20.png` 這樣的鍵值會同時保留其空格與字面上的 `%20`。配接器會負責對複製標頭進行編碼。

| 功能介面 | 方法 |
| --- | --- |
| 物件位元組與中繼資料 | `put`、`get`、`head`、`exists` |
| 列出與複製 | `list`、`copy` |
| 移除 | `delete`、包含個別鍵值失敗資訊的 `deleteMany` |
| 暫時性傳遞 | `getSignedUrl` |
| 分段上傳 | `createMultipartUpload`、`uploadPart`、`listParts`、`completeMultipartUpload`、`abortMultipartUpload` |
| 用量 | `getStorageInfo` |

`put` 接受 Node `Readable` 或 `Buffer` 以及 `PutOptions`；`get` 會回傳帶有內容中繼資料的串流，並支援位元組範圍與條件式讀取。`list` 使用接續權杖，並可對前綴進行分組。複製與上傳結果會攜帶 ETag，且可能包含後端版本 ID。請勿從選填的結果欄位推斷版本控制狀態。

| 選項合約 | 欄位 |
| --- | --- |
| `PutOptions` | `contentType`、`cacheControl`、`contentDisposition`、`contentEncoding`、`contentLength`、`checksumSHA256`、`metadata` |
| `GetOptions` | `range`（`{ start: number; end: number }`）、`ifNoneMatch`、`ifModifiedSince` |
| `CopyOptions` | `sourceKey`、`destinationKey`、`metadata`、`metadataDirective`（`'COPY' \| 'REPLACE'`） |
| `ListOptions` | `prefix`、`delimiter`、`maxKeys`、`continuationToken` |

`S3Adapter` 會將 `getStorageInfo()` 結果快取 `60_000` 毫秒（`STORAGE_INFO_CACHE_TTL`），將 `deleteMany` 呼叫分批處理為每批 `1_000` 個鍵值（`S3_DELETE_BATCH`），並在 `list()` 項目中回傳 `contentType: ''`（請使用 `head()` 取得已儲存的內容類型）。在 `LocalAdapter` 上，`put()` 會計算 MD5 ETag 並忽略 `checksumSHA256` / `contentLength`；`get()` 會在條件不符時擲出 `new Error('Not Modified')`；`list()` 將 `maxKeys` 預設為 `1000`（無效數值會擲出 `RangeError`）；`uploadPart()` 會驗證 `partNumber` 是否位於 `1..10000` 範圍內；而 `getSignedUrl()` 則會回傳帶有 `?expires=<ms>` 的預留位置本機 `file` URI。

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

對於本機儲存，請賦予服務對其根目錄的獨佔寫入權限。物件操作會拒絕逸出根目錄的路徑以及其下的符號連結。`.uploads` 目錄與 `.meta.json` 附屬檔案由配接器專有管理。列表游標專屬於核發它的前綴與分隔符號。單一頁面會將物件與分組前綴同時計入 `maxKeys`。

分段上傳 ID 會繫結至其原始物件鍵。完成階段會驗證提供的分段編號與 ETag，並在替換內容之前於同一個檔案系統上組裝該物件。若分段接收失敗，先前的內容仍會保持可用，且已上傳的分段仍可重試。

在完成分段上傳之前，請使用 `listParts` 取得後端具權威性的分段編號與 ETag。本機分段上傳的記錄保存於記憶體中，並會在處理程序重新啟動時遺失；若無法接受此限制，請改用具持久性的後端。本機配接器的簽章 URL 行為亦需要應用程式提供 HTTP 傳遞路由。S3 用量報告經過快取處理，因此不能作為原子性的配額閘門。

## 應用程式邊界 {#application-boundary}

在呼叫配接器之前，請先解析出經允許的物件鍵。在應用程式服務中強制執行資源擁有權、存取原則、上傳限制以及交易式中繼資料變更。切勿僅因儲存操作成功就推斷為具備授權。部分刪除錯誤必須對清理工作維持可見狀態。

請參閱[組合邊界](../../foundations/composition.md)、[共用存取原則](../../auth/access-policy.md)與 [API 索引](../../reference/api-index.mdx)，以取得完整的匯出型別。
