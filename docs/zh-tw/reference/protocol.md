---
id: "zh-tw/reference/protocol"
slug: "/zh-tw/docs/reference/protocol"
title: "協定與 HTTP 基礎元件"
description: "伺服器與瀏覽器用戶端共用的傳輸協定與 HTTP 運作機制。"
locale: "zh-tw"
canonicalId: "reference/protocol"
canonicalSha256: "f1cf1144d9b74335"
---

# 協定與 HTTP 基礎元件 {#protocol-and-http-primitives}

Titan 與瀏覽器用戶端共用的定義由兩個套件負責維護。多數應用程式會使用較高層級的[伺服器端](../titan/netron.md)與[用戶端](../frontend/netron/browser.md) API。當您需要建置配接器、檢視傳輸協定或診斷相容性問題時，這兩個套件就會派上用場。

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| 匯出類別 | 用途 |
| --- | --- |
| `Uid`, `uuid`, `MAX_UID_VALUE` | 識別碼產生與其傳輸上限 |
| `Definition`, `Reference` | 服務定義與遠端參照 |
| `ServiceContract`, `ServiceMetadata`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | 共用的服務描述型別 |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | 封包建構、操作碼與串流種類 |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA` | 兩端共用的錯誤分類體系 |
| `TitanError`, `AggregateError`, `ErrorPool` | 結構化失敗物件 |
| `createError`, `ensureError`, `isErrorCode` | 錯誤建構與型別限縮 |
| `isClientError`, `isServerError`, `isRetryableError`, `getErrorCategory`, `toHttpStatus` | 供呼叫端與傳輸層使用的錯誤分類函式 |
| `getErrorName`, `getDefaultMessage` | 穩定的錯誤名稱與預設描述 |

此套件沒有執行時期相依套件。它不僅僅是一組數值常數：服務定義、封包格式以及錯誤階層也都在此共用。請查閱 [API 索引](./api-index.mdx) 以取得目前原始碼樹狀結構中的確切匯出項目。

相容的封包並不代表已完成驗證身分或業務負載的合法性。請將這些職責保留在各自文件所規範的邊界內。切勿為現有的操作碼賦予私有含義；任何協定擴充都必須由通訊雙方共同約定。

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| 匯出項目 | 職責 |
| --- | --- |
| `HttpCacheManager` | 共用的 HTTP 快取機制 |
| `RetryManager` | 重試與斷路器行為 |
| `QueryBuilder` | 查詢設定 |
| `ConfigurableProxy` | 圍繞執行器的流暢介面（Fluent）請求設定 |
| `IHttpRequestExecutor` | 用於執行已設定請求的配接器介面合約 |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | 配接器共用的請求型別 |
| `HttpCoreLogger` | 最小化的日誌記錄介面合約 |

配套型別包括 `CacheOptions`、`CacheStats`、`RetryOptions`、`RetryStats`、`CircuitBreakerOptions` 與 `QueryOptions`。此進入點不會匯出 `RequestBatcher`。

除非您正在實作執行器，否則請優先使用[瀏覽器用戶端的 HTTP 介面](../frontend/netron/browser.md)。請明確定義快取失效、取消與資源釋放的負責歸屬。僅在操作的冪等性合約允許時，才對具有副作用的請求進行重試。

## 謹慎升級伺服器與用戶端 {#upgrade-server-and-client-deliberately}

請鎖定應用程式相依套件版本並保留 lockfile。針對預期的合約進行編譯，接著測試實際呼叫與錯誤來回傳遞的流程。當伺服器重新建置時，已部署的用戶端不會自動取得新的合約。請參閱[相容性](./compatibility.md)與[序列化](../titan/netron/serialization.md)。
