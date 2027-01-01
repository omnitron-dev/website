---
id: "zh-tw/reference/protocol"
slug: "/zh-tw/docs/reference/protocol"
title: "協定與 HTTP 原語"
description: "伺服器與瀏覽器用戶端共用的傳輸合約與 HTTP 機制。"
locale: "zh-tw"
canonicalId: "reference/protocol"
canonicalSha256: "1bb7f4f1c3ab49e9"
---

# 協定與 HTTP 原語 {#protocol-and-http-primitives}

有兩個套件包含 Titan 與瀏覽器用戶端共用的定義。
大多數應用程式會使用較高層級的
[伺服器端](../titan/netron.md)與[用戶端](../frontend/netron/browser.md)
API。當您需要建置配接器（adapter）、檢查傳輸合約
或診斷相容性問題時，這些套件便顯得相當重要。

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| 匯出項目群組 | 用途 |
| --- | --- |
| `ServiceDescriptor`, `isServiceDescriptor`, `InterfaceOf`, `ServiceMethodName`, `ServiceArguments`, `ServiceResult` | 跨 `@Service(...)`、`netron-browser` 與 `netron-react` 共用的單一事實來源具型別服務合約 |
| `Uid`, `uuid`, `MAX_UID_VALUE` | 識別碼產生及其傳輸上限 |
| `Definition`, `Reference` | 服務定義與遠端參照 |
| `ServiceContract`, `ServiceMetadata`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | 共用的服務描述型別 |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | 封包建構、作業代碼與串流種類 |
| `CORE_TASK_*` (`CORE_TASK_EMIT`, `CORE_TASK_SUBSCRIBE`, `CORE_TASK_UNSUBSCRIBE`, `CORE_TASK_EXPOSE_SERVICE`, `CORE_TASK_UNEXPOSE_SERVICE`, `CORE_TASK_UNREF_SERVICE`, `CORE_TASK_AUTHENTICATE`, `CORE_TASK_QUERY_INTERFACE`, `CORE_TASK_INVALIDATE_CACHE`) | Titan 與瀏覽器對等端共用的明確傳輸任務名稱，確保最小化（minified）建置能保留路由名稱 |
| `RemoteSubscriptions` | Titan `RemotePeer` 與瀏覽器 `WebSocketPeer` 共用的每連線訂閱協調器：將並行監聽器合併為單一遠端 `subscribe`，確認在接受前到達的傳入 `emit` 封包並將最多 `1000` 個待處理事件（`maxQueued`）排入佇列以依序重播，在拒絕時捨棄已排入佇列的事件，將重播錯誤導向 `onReplayError`，並在斷線時清除/拒絕待處理作業 |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA`, `decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs` | 兩端共用的錯誤分類體系、HTTP 錯誤回應解碼與 `Retry-After` 延遲輔助函式 |
| `TitanError`, `AggregateError`, `ErrorPool` | 結構化錯誤（`TitanError.responseStatus` 會與對應的 `httpStatus` 分開保留原始 HTTP 傳輸狀態碼，且不包含於 RPC 傳輸封套中） |
| `createError`, `ensureError`, `isErrorCode` | 錯誤建構與型別限縮 |
| `isClientError`, `isServerError`, `isRetryableError`, `getErrorCategory`, `toHttpStatus` | 供呼叫端與傳輸層使用的錯誤分類 |
| `getErrorName`, `getDefaultMessage` | 穩定的名稱與備援描述 |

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

此套件沒有任何執行時期相依性。它不僅是一組數值常數：
服務定義、封包結構與錯誤階層也皆為共用。
請查閱 [API 索引](./api-index.mdx)，以取得目前原始碼樹中的確切匯出項目。

相容的封包並不代表已完成驗證，也不會驗證業務承載資料（payload）。
請將這些關注點保留在文件中規範的邊界內。
請勿為既有的作業代碼賦予私有含義；任何協定擴充都必須由雙方對等端共同約定。

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| 匯出項目 | 職責 |
| --- | --- |
| `HttpCacheManager` | 共用 HTTP 快取機制：於 `clear()` 時輪換世代 `scope`、透過 `canContinue` 存活性防護執行符合原則的 `getShared()` single-flight 請求合併、`captureEntry()`、依寫入順序執行 `maxEntries` + `maxSizeBytes` 驅逐（略過單一過大項目），以及進行中請求的失效分離 |
| `RetryManager` | 重試與滾動視窗斷路器：針對 HTTP `429` 以及 `408`、`5xx`、連線重設與逾時皆要求 `idempotent: true`（遵守 `retryDelayFloorMs`，上限為 `maxDelay` 與 `2_147_483_647` 毫秒），使用 `RangeError` 驗證計時器邊界、隔離觀察者例外狀況，並隔離半開（half-open）探測請求 |
| `QueryBuilder` | 流暢式（fluent）查詢設定：為重試或 `.background(interval)` 重新整理建立選項快照並複製 `methodInput`、拒絕同時使用 `.optimistic()` 與 `.background()`、將 `.dedupe(intentId)` 的作用域限定於傳輸層／快取作用域／服務／方法／意圖／樂觀狀態（絕不單憑快取鍵對樂觀寫入進行去重），並在成功時套用 `.invalidateOn(tags)` |
| `ConfigurableProxy` | 圍繞執行器的流暢式請求設定 |
| `IHttpRequestExecutor` | 用於執行已設定請求的配接器合約 |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | 配接器共用的請求型別 |
| `HttpCoreLogger` | 最小化日誌記錄合約 |

伴隨型別包含 `CacheOptions`、`CacheStats`、`RetryOptions`、
`RetryStats`、`CircuitBreakerOptions` 與 `QueryOptions`。
此進入點不會匯出 `RequestBatcher`。

除非您正在實作執行器，否則請優先使用[瀏覽器用戶端的 HTTP 介面](../frontend/netron/browser.md)。
請明確定義快取失效、取消與資源釋放（disposal）的擁有權。
僅在作業的冪等性合約允許時，才重試具副作用的請求。

## 審慎升級伺服器端與用戶端 {#upgrade-server-and-client-deliberately}

請鎖定應用程式相依套件版本並保留 lockfile。針對目標合約進行編譯，
接著執行一次真實呼叫與一次錯誤往返測試。
當伺服器端重新建置時，已部署的用戶端並不會自動取得新合約。
請參閱[相容性](./compatibility.md)與
[序列化](../titan/netron/serialization.md)。
