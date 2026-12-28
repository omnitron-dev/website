---
id: "zh-tw/reference/protocol"
slug: "/zh-tw/docs/reference/protocol"
title: "協定與 HTTP 基本元件"
description: "伺服器與瀏覽器用戶端共用的傳輸協定與 HTTP 機制。"
locale: "zh-tw"
canonicalId: "reference/protocol"
canonicalSha256: "7cc203fda4d30f8c"
---

# 協定與 HTTP 基本元件 {#protocol-and-http-primitives}

有兩個套件存放了 Titan 與瀏覽器用戶端共用的定義。多數應用程式會使用較高階的[伺服器](../titan/netron.md)與[用戶端](../frontend/netron/browser.md) API。當需要建置轉接器、檢視傳輸協定或診斷相容性問題時，這些套件便顯得相當重要。

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| 匯出系列 | 用途 |
| --- | --- |
| `ServiceDescriptor`, `isServiceDescriptor`, `InterfaceOf`, `ServiceMethodName`, `ServiceArguments`, `ServiceResult` | 在 `@Service(...)`、`netron-browser` 與 `netron-react` 之間共用的單一真實來源強型別服務合約 |
| `Uid`, `uuid`, `MAX_UID_VALUE` | 識別碼產生與其傳輸上限 |
| `Definition`, `Reference` | 服務定義與遠端參考 |
| `ServiceContract`, `ServiceMetadata`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | 共用的服務描述型別 |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | 封包建構、操作碼與串流種類 |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA`, `decodeHttpError` | 兩端共用的錯誤分類法與 HTTP 錯誤回應解碼 |
| `TitanError`, `AggregateError`, `ErrorPool` | 結構化錯誤 |
| `createError`, `ensureError`, `isErrorCode` | 錯誤建構與型別縮窄 |
| `isClientError`, `isServerError`, `isRetryableError`, `getErrorCategory`, `toHttpStatus` | 供呼叫端與傳輸層使用的錯誤分類 |
| `getErrorName`, `getDefaultMessage` | 穩定的錯誤名稱與預設後備描述 |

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

此套件沒有任何執行時期相依性。它不僅是一組數值常數，同時也涵蓋了共用的服務定義、封包格式與錯誤階層。請查閱 [API 索引](./api-index.mdx)以取得目前原始碼樹狀結構中的確切匯出項目。

相容的封包並不代表已完成身分驗證或通過商業邏輯酬載檢查。請將這些關注點保留在文件中規範的邊界內。切勿為現有的操作碼賦予私有含義；任何協定擴充都必須由通訊雙方達成共識。

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| 匯出項目 | 職責 |
| --- | --- |
| `HttpCacheManager` | 共用的 HTTP 快取機制 |
| `RetryManager` | 重試與斷路器行為 |
| `QueryBuilder` | 查詢設定 |
| `ConfigurableProxy` | 圍繞執行器的流暢式請求設定 |
| `IHttpRequestExecutor` | 用於執行已設定請求的轉接器合約 |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | 轉接器共用的請求型別 |
| `HttpCoreLogger` | 精簡的日誌記錄合約 |

隨附的型別包含 `CacheOptions`、`CacheStats`、`RetryOptions`、`RetryStats`、`CircuitBreakerOptions` 與 `QueryOptions`。此進入點不會匯出 `RequestBatcher`。

除非您正在實作執行器，否則請優先使用[瀏覽器用戶端的 HTTP 介面](../frontend/netron/browser.md)。請明確定義快取失效、請求取消與資源釋放的權責歸屬。僅在操作的冪等性合約允許的情況下，才對具有副作用的請求進行重試。

## 審慎升級伺服器與用戶端 {#upgrade-server-and-client-deliberately}

請鎖定應用程式的相依套件版本並保留 lockfile。針對預期的合約進行編譯，接著測試實際呼叫以及錯誤來回傳遞。伺服器重新建置時，已部署的用戶端並不會自動取得新合約。請參閱[相容性](./compatibility.md)與[序列化](../titan/netron/serialization.md)。
