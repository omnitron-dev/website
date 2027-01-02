---
id: "zh-tw/reference/protocol"
slug: "/zh-tw/docs/reference/protocol"
title: "協定與 HTTP 基礎元件"
description: "伺服器與瀏覽器用戶端共用的傳輸合約與 HTTP 機制。"
locale: "zh-tw"
canonicalId: "reference/protocol"
canonicalSha256: "24f0ed378fda1819"
---

# 協定與 HTTP 基礎元件 {#protocol-and-http-primitives}

Titan 與瀏覽器用戶端共用的定義存放於兩個套件中。大多數應用程式會直接使用較高階的[伺服器端](../titan/netron.md)與[用戶端](../frontend/netron/browser.md) API；只有在建置轉接器、檢視傳輸合約或診斷相容性時，才需要接觸這兩個套件。

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| 匯出項目群組 | 用途 |
| --- | --- |
| `ServiceDescriptor`, `isServiceDescriptor`, `InterfaceOf`, `ServiceMethodName`, `ServiceArguments`, `ServiceResult` | 跨 `@Service(...)`、`netron-browser` 與 `netron-react` 共用的單一真相來源強型別服務合約 |
| `Uid`, `uuid`, `MAX_UID_VALUE` | 識別碼產生與其傳輸上限 |
| `Definition`, `Reference` | 服務定義與遠端參照 |
| `ServiceContract`, `ServiceMetadata`, `ServiceMetadataWithContract`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | 共用的服務描述型別 |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | 封包建構、操作碼與串流種類 |
| `CORE_TASK_*` (`CORE_TASK_EMIT`, `CORE_TASK_SUBSCRIBE`, `CORE_TASK_UNSUBSCRIBE`, `CORE_TASK_EXPOSE_SERVICE`, `CORE_TASK_UNEXPOSE_SERVICE`, `CORE_TASK_UNREF_SERVICE`, `CORE_TASK_AUTHENTICATE`, `CORE_TASK_QUERY_INTERFACE`, `CORE_TASK_INVALIDATE_CACHE`) | Titan 與瀏覽器對等端之間共用的明確傳輸任務名稱，確保經過程式碼壓縮建置後仍能保留路由名稱 |
| `RemoteSubscriptions` | Titan `RemotePeer` 與瀏覽器 `WebSocketPeer` 共用的單一連線訂閱協調器：將並行監聽器合併為單一遠端 `subscribe`、對在接受前抵達的傳入 `emit` 封包進行確認並將最多 `1000` 個待處理事件（`maxQueued`）排入佇列以依序重播、在遭到拒絕時捨棄佇列中的事件、將重播錯誤導向至 `onReplayError`，並在斷線時清除／拒絕待處理的操作 |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA`, `decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs` | 雙端共用的錯誤分類體系、HTTP 錯誤回應解碼與 `Retry-After` 延遲輔助函式 |
| `TitanError`, `AggregateError`, `ErrorPool` | 結構化錯誤（`TitanError.responseStatus` 會將原始 HTTP 傳輸狀態碼與對映後的 `httpStatus` 分開保留，且不會包含在 RPC 傳輸封包中） |
| `createError`, `ensureError`, `isErrorCode` | 錯誤建構與型別限縮 |
| `isClientError`, `isServerError`, `isRetryableError`, `getErrorCategory`, `toHttpStatus` | 供呼叫端與傳輸層使用的錯誤分類函式 |
| `getErrorName`, `getDefaultMessage` | 穩定的錯誤名稱與備援說明訊息 |

```typescript
import {
  ServiceDescriptor,
  Packet,
  createPacket,
  TYPE_CALL,
  decodeHttpError,
} from '@omnitron-dev/netron-protocol';

interface Catalog {
  read(id: string): Promise<string>;
}

export const CatalogDesc = ServiceDescriptor.of<Catalog>('Catalog', '1.0.0');
export const callPacket = createPacket(
  Packet.nextId(),
  1, // PacketImpulse: 1 = request, 0 = response
  TYPE_CALL,
  { service: CatalogDesc.qualifiedName },
);
export const decoded = decodeHttpError(404, { code: 404, message: 'Not found' });
```

此套件沒有任何執行時期相依套件。它不僅包含一組數值常數，還涵蓋了共用的服務定義、封包結構與錯誤階層。請參閱 [API 索引](./api-index.mdx)以查看目前原始碼樹中的確切匯出項目。

相容的封包並不代表已完成驗證或通過商業邏輯負載的檢核。請將這些關注點保留在文件中所規範的邊界內。切勿為現有的操作碼賦予私有含義；任何協定擴充都必須由對等雙方達成共識。

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| 匯出項目 | 職責 |
| --- | --- |
| `HttpCacheManager` | 共用的 HTTP 快取機制：於呼叫 `clear()` 時輪替世代 `scope`、搭配 `canContinue` 存活性防護的 `getShared()` 原則比對單飛請求合併（single-flight coalescing）、`captureEntry()`、依寫入順序執行 `maxEntries` + `maxSizeBytes` 驅逐（會略過單筆過大的項目），以及進行中請求的失效分離（in-flight invalidation detachment） |
| `RetryManager` | 重試與滾動視窗斷路器：針對 HTTP `429` 以及 `408`、`5xx`、連線重設與逾時皆要求設定 `idempotent: true`（遵守 `retryDelayFloorMs` 至最高 `maxDelay` 與 `2_147_483_647` ms）、使用 `RangeError` 驗證計時器邊界、隔離觀察者例外狀況，並隔離半開狀態（half-open）的探測請求 |
| `QueryBuilder` | 流暢式查詢設定：為重試或 `.background(interval)` 重新整理建立選項快照並複製 `methodInput`、拒絕同時使用 `.optimistic()` + `.background()`、將 `.dedupe(intentId)` 的作用域限定於傳輸層／快取範圍／服務／方法／意圖／樂觀更新（絕不單憑快取鍵來對樂觀寫入進行去重複），並在成功時套用 `.invalidateOn(tags)` |
| `ConfigurableProxy` | 圍繞執行器的流暢式請求設定包裝 |
| `IHttpRequestExecutor` | 用於執行已設定請求的轉接器合約 |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | 供轉接器共用的請求型別 |
| `HttpCoreLogger` | 最小化日誌記錄合約 |

搭配使用的型別包括 `CacheOptions`、`CacheStats`、`RetryOptions`、`RetryStats`、`CircuitBreakerOptions` 與 `QueryOptions`（請注意，`QueryOptions.customMiddleware` 雖已宣告於型別上，但在 `v0.4.47` 的執行時期中尚未實作）。此進入點並未匯出 `RequestBatcher`。

除非您正在實作執行器，否則請優先使用[瀏覽器用戶端的 HTTP 介面](../frontend/netron/browser.md)。請明確定義快取失效、取消與釋放資源的權責歸屬。僅在操作的冪等性合約允許時，才重試會產生副作用的請求。

## 審慎升級伺服器端與用戶端 {#upgrade-server-and-client-deliberately}

請固定應用程式的相依套件版本並妥善保留鎖定檔案（lockfile）。針對目標合約進行編譯，接著測試實際呼叫與錯誤往返流程。伺服器重新建置時，已部署的用戶端並不會自動取得新合約。請參閱[相容性](./compatibility.md)與[序列化](../titan/netron/serialization.md)。
