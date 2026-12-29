---
id: "zh-tw/reference/protocol"
slug: "/zh-tw/docs/reference/protocol"
title: "通訊協定與 HTTP 基本元件"
description: "伺服器與瀏覽器用戶端共用的傳輸層合約與 HTTP 機制。"
locale: "zh-tw"
canonicalId: "reference/protocol"
canonicalSha256: "037e958a378e5b0c"
---

# 通訊協定與 HTTP 基本元件 {#protocol-and-http-primitives}

有兩個套件包含 Titan 與瀏覽器用戶端共用的定義。
多數應用程式會使用較高階的
[伺服器](../titan/netron.md)與[用戶端](../frontend/netron/browser.md)
API。當您需要建置轉接器、檢查傳輸層合約或診斷相容性時，這些套件便顯得相當重要。

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| 匯出群組 | 用途 |
| --- | --- |
| `ServiceDescriptor`, `isServiceDescriptor`, `InterfaceOf`, `ServiceMethodName`, `ServiceArguments`, `ServiceResult` | 由 `@Service(...)`、`netron-browser` 與 `netron-react` 共用的單一真實來源強型別服務合約 |
| `Uid`, `uuid`, `MAX_UID_VALUE` | 識別碼產生與其傳輸層上限 |
| `Definition`, `Reference` | 服務定義與遠端參照 |
| `ServiceContract`, `ServiceMetadata`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | 共用的服務描述型別 |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | 封包建構、操作碼與串流種類 |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA`, `decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs` | 雙方共用的錯誤分類、HTTP 錯誤回應解碼與 `Retry-After` 延遲輔助函式 |
| `TitanError`, `AggregateError`, `ErrorPool` | 結構化失敗（`TitanError.responseStatus` 會將原始 HTTP 傳輸狀態獨立於映射後的 `httpStatus` 加以保留，且不包含在 RPC 傳輸層封裝中） |
| `createError`, `ensureError`, `isErrorCode` | 錯誤建構與型別限縮 |
| `isClientError`, `isServerError`, `isRetryableError`, `getErrorCategory`, `toHttpStatus` | 供呼叫端與傳輸層使用的錯誤分類函式 |
| `getErrorName`, `getDefaultMessage` | 穩定的錯誤名稱與備援描述 |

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

此套件沒有任何執行時期相依套件。它不僅是一組數值常數，也同時共用了服務定義、封包結構與錯誤階層架構。請查閱 [API 索引](./api-index.mdx) 以了解目前原始碼樹中的確切匯出項目。

相容的封包並不代表已完成身分驗證，也不代表已驗證商業邏輯酬載；請將這些職責維持在文件規範的邊界內處理。
請勿對現有的操作碼賦予私有含義；任何通訊協定擴充都必須由通訊雙方達成共識。

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| 匯出項目 | 職責 |
| --- | --- |
| `HttpCacheManager` | 共用的 HTTP 快取機制：於 `clear()` 時輪替世代 `scope`、透過 `getShared()` 搭配 `canContinue` 活躍性防護進行符合原則的單一請求合併（single-flight coalescing）、`captureEntry()`、依寫入順序執行 `maxEntries` + `maxSizeBytes` 淘汰（會略過單一過大項目），以及進行中失效分離 |
| `RetryManager` | 重試與滾動視窗斷路器：針對 HTTP `429`、`408`、`5xx`、連線重設與逾時皆要求 `idempotent: true`（遵守 `retryDelayFloorMs`，上限為 `maxDelay` 與 `2_147_483_647` ms）、使用 `RangeError` 驗證計時器邊界、隔離觀察者例外狀況，並對半開（half-open）探測進行隔離防護 |
| `QueryBuilder` | 流暢介面查詢設定：為重試或 `.background(interval)` 重新整理建立選項快照並複製 `methodInput`、拒絕同時使用 `.optimistic()` 與 `.background()`、將 `.dedupe(intentId)` 的作用範圍限定於 transport/cache-scope/service/method/intent/optimistic（絕不單憑快取鍵去重樂觀寫入），並在成功時套用 `.invalidateOn(tags)` |
| `ConfigurableProxy` | 圍繞執行器的流暢介面請求設定 |
| `IHttpRequestExecutor` | 執行已設定請求的轉接器合約 |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | 各轉接器共用的請求型別 |
| `HttpCoreLogger` | 最小化日誌記錄合約 |

隨附型別包含 `CacheOptions`、`CacheStats`、`RetryOptions`、`RetryStats`、`CircuitBreakerOptions` 與 `QueryOptions`。
此進入點不會匯出 `RequestBatcher`。

除非您正在實作執行器，否則請優先使用[瀏覽器用戶端的 HTTP 介面](../frontend/netron/browser.md)。
請明確定義快取失效、取消與資源處置（disposal）的擁有權。僅在操作的冪等性（idempotency）合約允許的情況下，才重試具副作用的請求。

## 謹慎升級伺服器與用戶端 {#upgrade-server-and-client-deliberately}

請固定應用程式相依套件版本並保留 lockfile。針對預期的合約進行編譯，接著測試實際呼叫與錯誤往返流程。
重建伺服器時，已部署的用戶端並不會自動取得新的合約。請參閱[相容性](./compatibility.md)與[序列化](../titan/netron/serialization.md)。
