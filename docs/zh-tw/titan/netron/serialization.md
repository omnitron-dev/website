---
sidebar_position: 7
id: "zh-tw/titan/netron/serialization"
slug: "/zh-tw/docs/titan/netron/serialization"
title: "序列化"
description: "以 msgpack 作為傳輸格式 — 型別、自訂編解碼器與覆寫時機。"
locale: "zh-tw"
canonicalId: "titan/netron/serialization"
canonicalSha256: "4f10decb33a7ba83"
---

# 序列化 {#serialization}

Netron 使用 `@omnitron-dev/msgpack` 編碼 RPC 參數、結果與錯誤。
純值採用 MessagePack 傳輸格式。JavaScript 型別與 Netron 服務參照則使用雙方對等端協定的擴充代碼。Titan 與 Netron 瀏覽器用戶端會為這些值設定相同的傳輸契約。
[MessagePack 與傳輸格式相容性](../../utilities/msgpack.md#spec-compliance)

## 序列化器原生支援的型別 {#what-the-serializer-handles-natively}

| 型別 | 傳輸形式 |
| ------------------- | -------------------------------------- |
| `null` | nil |
| `undefined` | 擴充代碼 0，包含一個零位元組 |
| `boolean` | true / false |
| `number` | 整數（8/16/32/64 位元）或浮點數（32/64 位元） |
| `string` | 附帶長度前綴的 utf-8 |
| `Buffer` | bin（原始位元組） |
| 純物件 | map |
| 陣列 | array |

其他任何型別 — `Date`、`BigInt`、`Map`、`Set`、自訂類別 —
皆透過*已註冊型別*（如下所述）處理。

## Titan 內建的已註冊型別 {#registered-types-titan-ships}

已註冊（「擴充」）型別是由單一位元組代碼與一組
`encode`/`decode` 回呼函式配對而成。代碼為單一位元組（`0..127`），而註冊對應表（`packages/msgpack/src/index.ts` 中的 `registerCommonTypesFor`）將範圍劃分如下：

- **`119..126`** — 標準函式庫 / 執行時期型別（常見型別註冊）。
- **`110..118`** — 保留區間（`TitanError` 由 Titan 傳輸層註冊於此區間的 `110`）。
- **`100..109`** — Netron 自身的代理 / 串流傳輸機制。
- **`1..99`** — 保留給您自己的自訂型別使用。

由 `registerCommonTypesFor`（`packages/msgpack/src/index.ts`）註冊的常見型別：

| 型別 | 代碼 | 傳輸形式 |
| ------- | ----- | --------------------------------------------------------------- |
| `Long` | `119` | 無號旗標 + 64 位元整數（`long` 套件） |
| `BigInt` | `120` | 編碼為十進位字串 |
| `RegExp` | `121` | `source` + `flags` |
| `Set` | `123` | 大小前綴 + 各個值 |
| `Map` | `124` | 大小前綴 + 各組 `key`、`value` |
| `Date` | `125` | 以 `UInt64` 表示的紀元毫秒數（非 ISO 格式） |
| `Error` | `126` | 標準錯誤 ID + `name` / `stack` / `message` + 自身自訂欄位 |

（`122` 為保留代碼，尚未使用。）

Titan 傳輸層（`packages/titan/src/netron/packet/serializer.ts`）則註冊其餘型別：

| 型別 | 代碼 | 備註 |
| ----------------- | ----- | -------------------------------------------------- |
| `TitanError` | `110` | 結構化 `TitanError`，保留 `name`、`code`、`details` 與自身欄位（解碼時為基礎 `TitanError` 原型） |
| `Definition` | `109` | 服務定義中繼資料（內部使用） |
| `Reference` | `108` | 服務參照（內部代理傳輸機制） |
| `StreamReference` | `107` | 串流控制代碼（內部使用；請參閱[串流](./streaming.md)） |

`TitanError`（代碼 `110`）讓具型別的錯誤能夠完整地透過網路傳輸。它刻意在常見型別**之前**註冊（`packages/titan/src/netron/packet/serializer.ts`），正因如此其處理器會優先於通用的 `Error` 處理器（`126`）被檢查 — `TitanError` 繼承自 `Error`，因此更具體的編解碼器必須優先匹配。在解碼時，它會重建一個基礎 `TitanError`，並攜帶原始的 `name`、`code`、`message`、追蹤欄位、`cause` 鏈結，以及自身可列舉的子類別欄位（`serviceId`、`requiredPermission`、`retryAfter` 等）— 子類別的 `instanceof` 原型不會跨網路還原，因此接收端應依據 `e.code`（或 `e.name`）進行分支判斷。堆疊追蹤**預設不會在傳輸時傳送**（`packages/titan/src/netron/packet/serializer.ts` 中的 `includeStackTraces`，安全性原則 T#38），以避免洩漏伺服器內部路徑。內部的 `getSerializerErrorOptions()` 與 `setSerializerErrorOptions({ includeStackTraces: true })` 輔助函式位於 `netron/packet/serializer.ts` 供內部診斷使用，在 `v0.4.49` 中並未從 `@omnitron-dev/titan/netron` 重新匯出。

## 自訂型別 {#custom-types}

針對您希望以原貌傳送（並在接收端保留類別識別）的領域型別，請在共用的 `serializer` 上註冊型別。其函式簽章採**位置參數**：

```
serializer.register(typeCode, constructor, encode, decode)
```

（`Serializer.register`，`packages/msgpack/src/serializer.ts`）。`typeCode` 必須位於 `0..127` 之間，否則 `register` 會擲出 `RangeError`；請在 **`1..99`** 的使用者區段中擇一使用，因為 `100..126` 皆為保留代碼（請參閱上方表格）。`encode` 回呼為 `(value, buf) => void`，而 `decode` 回呼會傳回重建後的值。`buf` 是一個 `SmartBuffer`：請使用 `serializer.encode(field, buf)` 寫入欄位，並以**相同的順序**使用 `serializer.decode(buf)` 將欄位讀回（或直接使用緩衝區的具型別基本方法，如同內建的 `Date` 編解碼器使用 `writeUInt64BE`/`readUInt64BE` 一樣）。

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

雙方對等端必須就擴充代碼以及其欄位的順序和編碼方式達成一致。每個對等端都可以將該代碼繫結到各自的建構函式。若僅有一方註冊，或雙方的代碼不同，接收端將無法重建該值。

## 何時不應使用自訂編解碼器 {#when-not-to-use-a-custom-codec}

- **針對 JSON 結構的資料。** 純物件與陣列已可原生序列化。為 `User` 或 `Order` 撰寫自訂編解碼器只會增加額外負擔，卻不會改變語意。
- **針對一次性使用的型別。** 自訂編解碼器屬於基礎設施。若只有單一方法使用某個型別，直接傳送純物件並在另一端重建即可。
- **當對等端各自獨立更新時。** 接收端遇到未知的擴充代碼會擲出錯誤。在傳送新的擴充型別之前，請先部署支援該代碼的讀取端。

## 承載資料限制 {#payload-limits}

預設封包上限為 **16 MiB**（`netron/packet/index.ts` 中的 `DEFAULT_MAX_PACKET_SIZE`），可透過 `maxPacketSize` 選項（`netron/transport/types.ts` 中的 `maxPacketSize`）針對個別傳輸層覆寫。該上限會在 `decodePacket` 內部、msgpack 解碼器執行**之前**進行檢查（位於同一檔案中的 `decodePacket`），因此過大的訊框無法強迫系統配置對應大小的暫存記憶體而導致主機 OOM。超過限制時，解碼會擲出代碼為 `PAYLOAD_TOO_LARGE`（HTTP 413）的 `TitanError`。TCP 傳輸層更會在讀取主體之前，依據*宣告*的長度先行拒絕（`TcpTransport`）。

各傳輸層也在其上層疊加了各自的主體與訊框上限：HTTP 傳輸層會限制請求主體大小（預設為 **10 MB**；`TransportOptions.maxRequestSize` 在 `transport/types.ts` 中型別定義為人類可讀的大小 `string`，例如 `'10mb'`、`'512kb'` 或 `'1024b'`，不過 `server.ts` 在執行時期亦會解析數值位元組），而 WebSocket 則有自己的數值型 `maxPayload`（`websocket/types.ts`）。系統中並不存在 `maxPayloadBytes` 選項。

針對較大量的傳輸（檔案上傳、批次資料），請使用：

- **串流方法** — 逐批產出資料區塊，而非一次傳回龐大的陣列。
- **帶外傳輸** — 透過 Netron 傳遞 URL 或儲存鍵，再經由獨立的 HTTP 路徑擷取或上傳位元組。

## 往返型別保真度 {#round-trip-type-fidelity}

常見編解碼器會將 `Date` 編碼為紀元毫秒數、將 `BigInt` 編碼為十進位數字，並將 `Map` 編碼為鍵值對數量後接續已編碼的鍵與值。`undefined` 擁有專屬的擴充代碼。設為 `undefined` 的欄位在解碼後仍會保留存在，並且可與缺少的欄位或 `null` 區分開來。

應用程式資料請使用純紀錄物件。自訂類別需要已註冊的編解碼器才能重新建立實例。函式值與循環參照圖無法作為一般紀錄物件進行傳輸。

## 效能 {#performance}

請針對具代表性的請求與回應量測編碼與解碼成本。若回應包含未使用的欄位，請在編碼前先對結果進行投影裁減。針對超過傳輸層封包限制的集合，請改為傳回串流。
[套件效能基準測試](../../utilities/msgpack.md#performance)

## 反模式 {#anti-patterns}

- **傳送整筆資料庫資料列。** Repository 查詢傳回包含所有欄位的資料列，但用戶端實際上只需要其中三個欄位。請在伺服器端先將結果投影為較小的資料結構。
- **將字串 ID 視為 `BigInt`。** msgpack 的 `BigInt` 編碼在雙向轉換時皆為字串轉換。若該值可容納於 `Number`（位於 `Number.isSafeInteger` 範圍內），請使用 `number`；若為 64 位元資料庫 ID，請使用 `string`。
- **將錯誤編碼為純物件。** 這會剝除 `TitanError` 的結構、`code` 與 `name`。請擲出 `TitanError`（或其子類別），使編解碼器得以保留 `name`、`code`、`details` 以及自身可列舉欄位（在接收端請透過 `e.code` 或 `e.name` 進行辨別）。
