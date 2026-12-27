---
id: "zh-tw/titan/modules/storage"
slug: "/zh-tw/docs/titan/modules/storage"
title: "titan-storage 儲存模組"
description: "在單一串流介面契約下提供本機與 S3 物件儲存。"
locale: "zh-tw"
canonicalId: "titan/modules/storage"
canonicalSha256: "3106ef0e10469399"
---

# titan-storage 儲存模組 {#titan-storage}

`@omnitron-dev/titan-storage` 提供 `StorageAdapter`、`LocalAdapter`、
`S3Adapter`、`StorageModule` 以及 `STORAGE_ADAPTER` 注入權杖（injection token）。
它負責管理物件位元組與配接器（adapter）生命週期；至於帳號記錄、授權、
租戶、配額、分享連結與應用程式中繼資料，則仍屬於應用程式程式碼的職責。

```ts
import { StorageModule } from '@omnitron-dev/titan-storage';

const storage = StorageModule.forRoot({ backend: 'local' });
// Include `storage` in the application's module imports.
```

此模組會使用 Titan 的設定與日誌記錄器相依套件來註冊單一選定的配接器。
該套件目前包含 S3 SDK 相依套件；選擇本機後端可避免初始化 S3 用戶端，
但不會從安裝項目中移除這些套件。兩種配接器都實作了相同的伺服器端
串流介面；這並非瀏覽器端的上傳用戶端。

## 設定與生命週期 {#configuration-and-lifecycle}

| 後端 | 設定 |
| --- | --- |
| 本機 | `storage.local.basePath`；預設為 `./data/storage` |
| S3 | `storage.s3`：`bucket`、`accessKeyId`、`secretAccessKey`；選填項目包含 `endpoint`、`region`、`forcePathStyle`、`maxSockets`、`connectionTimeout`、`socketTimeout` |

若未設定 `storage.s3`，S3 會從環境變數讀取 `S3_ENDPOINT`、`S3_ACCESS_KEY`、
`S3_SECRET_KEY` 與 `S3_BUCKET`。請透過執行時期設定來提供憑證。本機初始化會根據
應用程式的工作目錄解析設定路徑，而不會建立任何檔案。首次執行儲存操作時才會
建立並驗證根目錄；並行操作會共用這項初始化作業。因此，當由其他提供者服務
應用程式時，未使用的本機配接器不會對檔案系統造成任何更動。若初始化失敗，
所有等待中的呼叫端都會收到錯誤，且在修復儲存問題後可重新嘗試。

S3 初始化會建立其用戶端，而卸除（teardown）則會銷毀它。當配接器註冊為模組
提供者時，生命週期管理權歸屬於 Titan。若呼叫端直接建構配接器，則必須自行
呼叫其生命週期方法。

當物件不存在時，`exists()` 會回傳 `false`。權限錯誤、不安全的路徑以及損毀的
中繼資料仍會視為錯誤拋出。計算使用量時，若遇到無法讀取的目錄將會失敗，
而不會回傳看似完整的部分總計。請將持續性資料保存在已封裝的應用程式與
執行擁有者（execution-owner）執行時期之外。

## 操作方式 {#operations}

執行複製操作時，請將原始物件金鑰（object key）傳遞給 S3 配接器。例如 `каталог/a b%20.png` 這類金鑰會同時保留其空格與字面上的 `%20`，配接器會負責對複製標頭（copy header）進行編碼。

| 功能面向 | 方法 |
| --- | --- |
| 物件位元組與中繼資料 | `put`、`get`、`head`、`exists` |
| 清單查詢與複製 | `list`、`copy` |
| 移除 | `delete`、`deleteMany`（包含個別金鑰失敗資訊） |
| 暫時性傳遞 | `getSignedUrl` |
| 分段上傳 | `createMultipartUpload`、`uploadPart`、`listParts`、`completeMultipartUpload`、`abortMultipartUpload` |
| 使用量 | `getStorageInfo` |

`put` 接受 Node `Readable` 或 `Buffer` 以及 `PutOptions`；`get` 會回傳帶有內容
中繼資料的串流，並支援位元組範圍（byte ranges）與條件式讀取。
`list` 使用接續權杖（continuation tokens），並可將前綴（prefix）分組。複製與
上傳結果皆帶有 ETag，且可能帶有後端版本 ID；請勿依據選填的結果欄位來推斷是否啟用版本控制。

針對本機儲存，請賦予服務對其根目錄的獨佔寫入權限。物件操作會拒絕逸出根目錄的
路徑，以及位於根目錄底下的符號連結。`.uploads` 目錄與 `.meta.json` 附屬檔案
（sidecars）皆屬於配接器管理。清單游標（cursor）僅適用於核發該游標的特定前綴
與分隔符號。單一分頁計算 `maxKeys` 時，會將物件與分組後的前綴一併計入。

分段上傳 ID（multipart upload ID）會與其原始物件金鑰綁定。完成階段
（finalization）會驗證提供的分段編號與 ETag，並在替換原始內容之前於同一
檔案系統上組裝物件。若發生錯誤的分段回執，先前的內容仍可維持存取，且已上傳的
分段也會保留以供重試。

在完成分段上傳前，請先使用 `listParts` 取得後端具權威性的分段編號與 ETag。
本機分段上傳的追蹤記錄（bookkeeping）是儲存在記憶體中，會在處理程序重新啟動後
遺失；若無法接受此限制，請改用具備持久性的後端。此外，本機配接器的簽章 URL
行為亦需要應用程式提供 HTTP 傳遞路由。S3 的使用量回報採用快取機制，並非
不可分割的（atomic）配額閘門（quota gate）。

## 應用程式邊界 {#application-boundary}

請在呼叫配接器前先解析並確認允許的物件金鑰。資源擁有權、存取原則、上傳限制
以及交易式中繼資料變更，皆應在應用程式服務中強制執行。切勿僅因儲存操作成功
就推斷授權通過。部分刪除錯誤必須保持對清理工作（cleanup jobs）可見。

請參閱[組合邊界](../../foundations/composition.md)、[共用存取原則](../../auth/access-policy.md)與 [API 索引](../../reference/api-index.mdx)，以取得完整的匯出型別資訊。
