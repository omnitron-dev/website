---
sidebar_position: 7
id: "zh-tw/titan/netron/serialization"
slug: "/zh-tw/docs/titan/netron/serialization"
title: "序列化"
description: "以 msgpack 作為傳輸格式 — 型別、自訂編解碼器與覆寫時機。"
locale: "zh-tw"
canonicalId: "titan/netron/serialization"
canonicalSha256: "44c3763e2c3348c1"
---

# 序列化 {#serialization}

Netron 使用 `@omnitron-dev/msgpack` 對 RPC 參數、結果和錯誤進行編碼。一般值使用 MessagePack 傳輸格式；JavaScript 型別與 Netron 服務參照則使用雙方協定的擴充代碼。Titan 與 Netron 瀏覽器用戶端會為這些值設定相同的傳輸合約。
[MessagePack 與傳輸相容性](../../utilities/msgpack.md#spec-compliance)

## 序列化器原生支援的型別 {#what-the-serializer-handles-natively}

| 型別 | 傳輸格式 |
| ------------------- | -------------------------------------- |
| `null` | nil |
| `undefined` | 擴充代碼 0，包含一個零位元組 |
| `boolean` | true / false |
| `number` | int (8/16/32/64) 或 float (32/64) |
| `string` | 帶有長度前綴的 utf-8 |
| `Buffer` | bin（原始位元組） |
| 一般物件 | map |
| 陣列 | array |

其他任何型別 — `Date`、`BigInt`、`Map`、`Set`、自訂類別 — 皆透過*已註冊型別*（見下文）處理。

## Titan 內建的已註冊型別 {#registered-types-titan-ships}

已註冊（「擴充」）型別是一個單位元組代碼搭配一組 `encode`/`decode` 回呼函式。代碼為單位元組（`0..127`），註冊對應表（位於 `packages/msgpack/src/index.ts` 中的 `registerCommonTypesFor`）將此範圍劃分如下：

- **`119..126`** — 標準函式庫 / 執行時期型別（常見型別註冊）。
- **`110..118`** — 保留區（`TitanError` 由 Titan 傳輸層註冊於此區間的 `110`）。
- **`100..109`** — Netron 自身的代理／串流傳輸接線。
- **`1..99`** — 保留給您自己的自訂型別使用。

由 `registerCommonTypesFor`（`packages/msgpack/src/index.ts`）註冊的常見型別：

| 型別 | 代碼 | 傳輸格式 |
| ------- | ----- | --------------------------------------------------------------- |
| `Long` | `119` | 無號旗標 + 64 位元整數（`long` 套件） |
| `BigInt` | `120` | 編碼為十進位字串 |
| `RegExp` | `121` | `source` + `flags` |
| `Set` | `123` | 大小前綴 + 各個值 |
| `Map` | `124` | 大小前綴 + 各組 `key`、`value` |
| `Date` | `125` | 紀元毫秒數，格式為 `UInt64`（非 ISO） |
| `Error` | `126` | 標準錯誤 ID + `name` / `stack` / `message` + 自訂欄位 |

（`122` 為保留代碼且未使用。）

Titan 傳輸層（`packages/titan/src/netron/packet/serializer.ts`）註冊了其餘型別：

| 型別 | 代碼 | 備註 |
| ----------------- | ----- | -------------------------------------------------- |
| `TitanError` | `110` | 完整結構化錯誤，保留類別與代碼 |
| `Definition` | `109` | 服務定義中繼資料（內部使用） |
| `Reference` | `108` | 服務參照（內部代理接線） |
| `StreamReference` | `107` | 串流控制代碼（內部使用；請參閱[串流](./streaming.md)） |

`TitanError`（代碼 `110`）讓具型別的錯誤能夠在網路傳輸中保持完整。它刻意註冊在常見型別**之前**（`packages/titan/src/netron/packet/serializer.ts`），使系統會先檢查它的處理器，再檢查通用的 `Error` 處理器（`126`）— 因為 `TitanError` 繼承自 `Error`，更具體的編解碼器必須優先匹配。解碼時，它會還原對應的錯誤，包含 `code`、`message`、追蹤欄位、`cause` 鏈，以及任何子類別特有的欄位（`serviceId`、`requiredPermission`、`retryAfter` 等）。為避免洩漏伺服器內部路徑，堆疊追蹤**預設不會隨傳輸傳送**（`packages/titan/src/netron/packet/serializer.ts` 中的 `includeStackTraces`，安全原則 T#38）。`netron/packet/serializer.ts` 中提供內部的 `getSerializerErrorOptions()` 與 `setSerializerErrorOptions({ includeStackTraces: true })` 輔助函式供內部診斷使用，在 `v0.4.47` 中並未從 `@omnitron-dev/titan/netron` 重新匯出。

## 自訂型別 {#custom-types}

若希望領域型別以原本的型別傳送（在接收端保留類別身分），請在共用的 `serializer` 上註冊型別。其函式簽章採用**位置參數**：

```
serializer.register(typeCode, constructor, encode, decode)
```

（`Serializer.register`，`packages/msgpack/src/serializer.ts`）。`typeCode` 必須位於 `0..127` 之間，否則 `register` 會擲出 `RangeError`；請在 **`1..99`** 的使用者區間中選取，因為 `100..126` 為保留區間（請參閱上表）。`encode` 回呼的簽章為 `(value, buf) => void`，而 `decode` 回呼則傳回還原後的值。`buf` 是 `SmartBuffer`：請使用 `serializer.encode(field, buf)` 寫入欄位，並以**相同順序**透過 `serializer.decode(buf)` 讀回（或直接使用緩衝區的型別化基本方法，例如內建 `Date` 編解碼器使用的 `writeUInt64BE`/`readUInt64BE`）。

```typescript
import { serializer } from '@omnitron-dev/titan/netron';

class Money {
  constructor(public readonly amount: bigint, public readonly currency: string) {}
}

serializer.register(
  32,                                       // user-defined code in the 1..99 band
  Money,
  (m: Money, buf) => {                      // encode: write fields into buf
    serializer.encode(m.amount.toString(), buf);
    serializer.encode(m.currency, buf);
  },
  (buf) => {                                // decode: read fields back, same order
    const amount   = serializer.decode(buf) as string;
    const currency = serializer.decode(buf) as string;
    return new Money(BigInt(amount), currency);
  },
);
```

通訊雙方必須對擴充代碼以及欄位的順序和編碼方式達成一致。每一端都可以將該代碼繫結到各自的建構函式。如果只有其中一端進行註冊，或雙方的代碼不一致，接收端將無法還原該值。

## 何時不應使用自訂編解碼器 {#when-not-to-use-a-custom-codec}

- **針對 JSON 結構的資料。** 一般物件與陣列即可原生序列化。為 `User` 或 `Order` 撰寫自訂編解碼器只會增加額外開銷，卻不會改變語意。
- **針對一次性使用的型別。** 自訂編解碼器屬於基礎設施。如果只有單一方法使用某個型別，直接傳送一般物件並在另一端還原即可。
- **當通訊雙方獨立更新時。** 接收端遇到未知的擴充代碼時會擲出錯誤。請先部署讀取端，再開始傳送新的擴充型別。

## 承載資料限制 {#payload-limits}

預設的封包上限為 **16 MiB**（`netron/packet/index.ts` 中的 `DEFAULT_MAX_PACKET_SIZE`），可透過 `maxPacketSize` 選項針對每個傳輸層進行覆寫（`netron/transport/types.ts` 中的 `maxPacketSize`）。該限制會在 `decodePacket` 中執行 msgpack 解碼器**之前**進行檢查（位於同一個檔案的 `decodePacket`），以避免過大的訊框強制配置對應大小的暫存空間而導致主機記憶體不足（OOM）。超過此限制時，解碼會擲出代碼為 `PAYLOAD_TOO_LARGE`（HTTP 413）的 `TitanError`。TCP 傳輸（`TcpTransport`）更會在讀取主體之前，先根據*宣告的*長度予以拒絕。

每個傳輸層上方也各自疊加了主體／訊框上限：HTTP 傳輸會限制請求主體大小（預設 **10 MB**；公開選項 `maxRequestSize` 可接受位元組 `number` 或如 `'10mb'` 的易讀字串 — `transport/types.ts`），而 WebSocket 則有自己的數值型 `maxPayload`（`websocket/types.ts`）。系統中不存在 `maxPayloadBytes` 選項。

對於較大型的資料傳輸（檔案上傳、大量資料），請使用：

- **串流方法** — 分批產生資料區塊，而非一次傳回一個龐大的陣列。
- **頻外傳輸（Out-of-band transfer）** — 透過 Netron 傳遞 URL 或儲存鍵，再經由獨立的 HTTP 路徑抓取或上傳位元組。

## 往返傳輸的型別保真度 {#round-trip-type-fidelity}

常見編解碼器會將 `Date` 編碼為紀元毫秒數、將 `BigInt` 編碼為十進位數字，並將 `Map` 編碼為鍵值對數量加上已編碼的鍵與值。`undefined` 擁有專屬的擴充代碼。設為 `undefined` 的欄位在解碼後仍會保留，且可與缺少的欄位或 `null` 區分。

應用程式資料請使用一般記錄物件。自訂類別需要已註冊的編解碼器才能重新建立執行個體。函式值與循環參照圖形無法作為一般記錄物件進行傳輸。

## 效能 {#performance}

請使用具代表性的請求與回應來量測編碼和解碼成本。如果回應中帶有未使用的欄位，請在編碼前先對結果進行投影精簡。對於超過傳輸封包限制的集合，請改為傳回串流。
[套件基準測試](../../utilities/msgpack.md#performance)

## 反模式 {#anti-patterns}

- **傳送整個資料庫資料列。** 儲存庫查詢會傳回包含所有欄位的資料列，但用戶端實際只需要其中三個欄位。請在伺服器端先投影成較小的資料結構。
- **將字串 ID 轉為 `BigInt`。** msgpack 的 `BigInt` 編碼在雙向都會進行字串轉換。如果數值可納入 `Number`（在 `Number.isSafeInteger` 範圍內），請使用 `number`；如果是 64 位元資料庫 ID，請使用 `string`。
- **將錯誤編碼為一般物件。** 這樣會遺失類別身分。請使用 `TitanError` 子類別；框架的編解碼器會完整保留它們。
