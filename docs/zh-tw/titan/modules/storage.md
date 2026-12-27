---
id: "zh-tw/titan/modules/storage"
slug: "/zh-tw/docs/titan/modules/storage"
title: "titan-storage 物件儲存"
description: "透過單一串流介面卡合約提供本機與 S3 物件儲存服務。"
locale: "zh-tw"
canonicalId: "titan/modules/storage"
canonicalSha256: "ef5a8cc8e212e2c4"
---

# titan-storage 物件儲存 {#titan-storage}

`@omnitron-dev/titan-storage` 提供 `StorageAdapter`、`LocalAdapter`、
`S3Adapter`、`StorageModule` 以及 `STORAGE_ADAPTER` 注入權杖（injection token）。
它負責管理物件位元組資料與介面卡生命週期；帳號紀錄、授權驗證、
租戶、配額、分享連結與應用程式中繼資料則仍屬於應用程式碼的職責範圍。

```ts
import { StorageModule } from '@omnitron-dev/titan-storage';

const storage = StorageModule.forRoot({ backend: 'local' });
// Include `storage` in the application's module imports.
```

此模組會使用 Titan 的設定與日誌記錄器相依套件，註冊單一所選的介面卡。
該套件目前包含 S3 SDK 相依套件；選擇本機後端可避免初始化 S3 用戶端，但不會從安裝中移除這些套件。
兩種介面卡皆實作相同的伺服器端串流介面；這並非瀏覽器端上傳用戶端。

## 設定與生命週期 {#configuration-and-lifecycle}

| 後端 | 設定項目 |
| --- | --- |
| 本機 | `storage.local.basePath`；預設為 `./data/storage` |
| S3 | `storage.s3`：`bucket`、`accessKeyId`、`secretAccessKey`；選填 `endpoint`、`region`、`forcePathStyle`、`maxSockets`、`connectionTimeout`、`socketTimeout` |

若未設定 `storage.s3`，S3 會從環境變數讀取 `S3_ENDPOINT`、`S3_ACCESS_KEY`、
`S3_SECRET_KEY` 與 `S3_BUCKET`。請透過執行時期設定提供憑證。
本機初始化會相對於應用程式的工作目錄解析所設定的路徑，而不會建立任何檔案。
第一次儲存操作才會建立並驗證根目錄；並行操作會共用這項初始化作業。
因此，當應用程式由其他提供者服務時，未使用的本機介面卡不會更動檔案系統。
失敗的初始化結果會傳遞給所有等待中的呼叫端，並在儲存問題修復後可重新嘗試。

S3 初始化會建立其用戶端；拆解（teardown）則會將其銷毀。
當介面卡註冊為模組提供者時，其生命週期歸屬於 Titan 管理。
若呼叫端直接建構介面卡，則必須自行呼叫其生命週期方法。

當物件不存在時，`exists()` 會回傳 `false`。權限錯誤、不安全的路徑與損壞的中繼資料仍會視為錯誤。
使用量計算若遇到無法讀取的目錄會直接失敗，而非回傳看似完整實則不完全的總計數值。
請將永續性資料保存在已封裝的應用程式與執行擁有者（execution-owner）執行時期之外。

## 操作 {#operations}

複製物件時，請將原始物件金鑰傳遞給 S3 介面卡。諸如 `каталог/a b%20.png` 這類金鑰會同時保留其中的空格與字面上的 `%20`，介面卡會自行對複製標頭進行編碼。

| 功能面向 | 方法 |
| --- | --- |
| 物件位元組與中繼資料 | `put`、`get`、`head`、`exists` |
| 列舉與複製 | `list`、`copy` |
| 移除 | `delete`、`deleteMany`（包含個別金鑰的失敗資訊） |
| 暫時性傳遞 | `getSignedUrl` |
| 分段上傳 | `createMultipartUpload`、`uploadPart`、`listParts`、`completeMultipartUpload`、`abortMultipartUpload` |
| 使用量 | `getStorageInfo` |

`put` 接受 Node `Readable` 或 `Buffer` 以及 `PutOptions`；`get` 會回傳帶有內容中繼資料的串流，並支援位元組範圍讀取與條件式讀取。
`list` 使用接續權杖（continuation token），並可依前綴（prefix）分組。
複製與上傳的結果會帶有 ETag，且可能帶有後端版本 ID。請勿僅依選填的結果欄位來推斷是否啟用版本控制。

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

針對本機儲存，請授予該服務對其根目錄的獨佔寫入權限。
物件操作會拒絕逸出根目錄的路徑以及位於根目錄下方的符號連結。
`.uploads` 目錄與 `.meta.json` 附屬檔案（sidecar）皆歸介面卡專有管理。
列舉游標（cursor）僅適用於當初核發該游標的前綴與分隔符號。
單一分頁計算 `maxKeys` 上限時，會同時計入物件與分組前綴。

分段上傳 ID 會繫結至其原始物件金鑰。
完成上傳程序（finalization）會驗證傳入的分段編號與 ETag，並在替換原有內容前先在同一個檔案系統上組裝物件。
若收到無效的分段回執，原有內容仍保持可用，且已上傳的分段會保留以供重試。

在完成分段上傳之前，請使用 `listParts` 從後端取得具權威性的分段編號與 ETag。
本機分段上傳的記錄資訊儲存於記憶體中，會在處理程序重新啟動時遺失；若無法接受此限制，請改用具備永續性的後端。
此外，本機介面卡的簽章 URL 行為也需要應用程式提供對應的 HTTP 傳遞路由。
S3 使用量回報具有快取機制，並非不可分割的配額閘道（atomic quota gate）。

## 應用程式邊界 {#application-boundary}

在呼叫介面卡之前，請先解析出經允許的物件金鑰。
請在應用程式服務層中強制執行資源擁有權、存取原則、上傳限制與交易式（transactional）中繼資料變更。
切勿僅因儲存操作成功即推論授權通過。部分刪除失敗的錯誤資訊必須保持對清理工作（cleanup job）可見。

完整匯出型別請參閱[組合邊界](../../foundations/composition.md)、[共用存取原則](../../auth/access-policy.md)與[API 索引](../../reference/api-index.mdx)。
