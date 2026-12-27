---
sidebar_position: 7
id: "zh-tw/titan/netron/serialization"
slug: "/zh-tw/docs/titan/netron/serialization"
title: "序列化"
description: "以 msgpack 作為傳輸格式 — 型別、自訂編解碼器與覆寫時機。"
locale: "zh-tw"
canonicalId: "titan/netron/serialization"
canonicalSha256: "069d79380c52cdd7"
---

# 序列化 {#serialization}

Netron 使用 `@omnitron-dev/msgpack` 對 RPC 引數、結果與錯誤進行編碼。一般值使用 MessagePack 傳輸格式。JavaScript 型別與 Netron 服務參考則使用通訊雙方約定的擴充代碼。Titan 與 Netron 瀏覽器用戶端會為這些值設定相同的傳輸合約。[MessagePack 與網路傳輸相容性](../../utilities/msgpack.md#spec-compliance)

## 序列化器原生支援的型別 {#what-the-serializer-handles-natively}

| 型別     | 傳輸格式                           |
| -------- | ---------------------------------- |
| `null`   | nil                                |
| `undefined` | 擴充代碼 0，包含一個零位元組     |
| `boolean` | true / false                      |
| `number` | 整數 (8/16/32/64) 或浮點數 (32/64) |
| `string` | 帶有長度前綴的 utf-8               |
| `Buffer` | bin（原始位元組）                  |
| 一般物件 | map                                |
| 陣列     | array                              |

其他所有型別（`Date`、`BigInt`、`Map`、`Set`、自訂類別）皆透過下述的*已註冊型別*處理。

## Titan 內建的已註冊型別 {#registered-types-titan-ships}

已註冊（「擴充」）型別是由單一位元組代碼與一對 `encode`/`decode` 回呼函式所組成。代碼為單一位元組，範圍為 `0..127`，註冊對照表（`packages/msgpack/src/index.ts` 中的 `registerCommonTypesFor`）將此範圍劃分如下：

- **`119..126`** — 標準函式庫／執行時期型別（常見型別註冊）。
- **`110..118`** — 保留區（`TitanError` 由 Titan 傳輸層註冊於此區間的 `110`）。
- **`100..109`** — Netron 自用的 Proxy／串流連線層。
- **`1..99`** — 開放供您自訂型別使用。

由 `registerCommonTypesFor`（`packages/msgpack/src/index.ts`）註冊的常見型別：

| 型別     | 代碼  | 傳輸格式                                                  |
| -------- | ----- | --------------------------------------------------------- |
| `Long`   | `119` | 無符號旗標 + 64 位元整數（`long` 套件）                   |
| `BigInt` | `120` | 編碼為十進位字串                                          |
| `RegExp` | `121` | `source` + `flags`                                        |
| `Set`    | `123` | 大小前綴 + 各個值                                         |
| `Map`    | `124` | 大小前綴 + 各組 `key`、`value`                            |
| `Date`   | `125` | 以 `UInt64` 表示的紀元毫秒數（非 ISO 格式）               |
| `Error`  | `126` | 標準錯誤 ID + `name` / `stack` / `message` + 自有自訂欄位 |

（`122` 為保留代碼，尚未使用。）

其餘型別由 Titan 傳輸層（`packages/titan/src/netron/packet/serializer.ts`）註冊：

| 型別              | 代碼  | 備註                                                 |
| ----------------- | ----- | ---------------------------------------------------- |
| `TitanError`      | `110` | 完整結構化錯誤，保留類別與錯誤代碼                   |
| `Definition`      | `109` | 服務定義中繼資料（內部使用）                         |
| `Reference`       | `108` | 服務參考（內部 Proxy 連線層）                        |
| `StreamReference` | `107` | 串流控制代碼（內部使用；請參閱[串流](./streaming.md)） |

`TitanError`（代碼 `110`）能讓具型別的錯誤在網路傳輸過程中保持完整。它會刻意在常見型別**之前**註冊（`packages/titan/src/netron/packet/serializer.ts`），藉此確保系統會優先檢查其處理常式，而非先落入泛用的 `Error` 處理常式（`126`）——由於 `TitanError` 繼承自 `Error`，更具體的編解碼器必須優先匹配。解碼時會還原相應的錯誤，包含其 `code`、`message`、追蹤欄位、`cause` 鏈，以及任何子類別專屬欄位（`serviceId`、`requiredPermission`、`retryAfter` 等）。**預設情況下，堆疊追蹤不會透過網路傳送**（`packages/titan/src/netron/packet/serializer.ts` 中的 `includeStackTraces`，遵循安全政策 T#38），以避免洩漏伺服器內部路徑；開發工具可透過 `setSerializerErrorOptions({ includeStackTraces: true })` 主動啟用此選項。

## 自訂型別 {#custom-types}

若您希望領域型別以原本的型態傳送（在接收端保留類別身分），請在共用的 `serializer` 上註冊該型別。函式簽章採用**位置參數**：

```
serializer.register(typeCode, constructor, encode, decode)
```

（`Serializer.register`，位於 `packages/msgpack/src/serializer.ts`）。`typeCode` 必須位於 `0..127` 之間，否則 `register` 會擲出 `RangeError`；請選擇 **`1..99`** 使用者區段中的代碼，因為 `100..126` 為保留代碼（請參閱上方表格）。`encode` 回呼為 `(value, buf) => void`，而 `decode` 回呼會傳回重建後的值。`buf` 是 `SmartBuffer`：請使用 `serializer.encode(field, buf)` 寫入欄位，並以**相同順序**透過 `serializer.decode(buf)` 讀回（或直接使用緩衝區的具型別基本方法，如同內建 `Date` 編解碼器使用 `writeUInt64BE`/`readUInt64BE` 的作法）。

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

通訊雙方必須對擴充代碼以及其欄位的順序和編碼方式達成一致。每一方皆可將該代碼繫結至各自的建構函式。若僅有單一方進行註冊，或雙方的代碼不一致，接收端將無法重建該值。

## 何時不應使用自訂編解碼器 {#when-not-to-use-a-custom-codec}

- **JSON 結構的資料。** 一般物件與陣列皆可原生序列化。為 `User` 或 `Order` 撰寫自訂編解碼器只會增加額外開銷，而不會改變語意。
- **一次性使用的型別。** 自訂編解碼器屬於基礎架構層級。若只有單一方法使用某個型別，直接傳送一般物件並在另一端重建即可。
- **通訊雙方獨立更新時。** 接收端遇到未知的擴充代碼會擲出錯誤。請務必先部署讀取端，再開始傳送新的擴充型別。

## 承載限制 {#payload-limits}

預設的封包上限為 **16 MiB**（`netron/packet/index.ts` 中的 `DEFAULT_MAX_PACKET_SIZE`），可透過 `maxPacketSize` 選項針對個別傳輸層覆寫（`netron/transport/types.ts` 中的 `maxPacketSize`）。此檢查會在 `decodePacket` 內部、msgpack 解碼器執行**之前**進行（同檔案中的 `decodePacket`），因此過大的訊框不會強制分配對應的暫存空間而導致主機記憶體不足（OOM）。若超過限制，解碼會擲出代碼為 `PAYLOAD_TOO_LARGE`（HTTP 413）的 `TitanError`。TCP 此外還會在讀取主體之前，先根據*宣告*的長度予以拒絕（`TcpTransport`）。

每個傳輸層上方也各自疊加了主體／訊框上限：HTTP 傳輸層會限制請求主體大小（預設為 **10 MB**；公開選項為人類可讀字串格式的 `maxRequestSize`，例如 `'10mb'` — 定義於 `transport/types.ts`），而 WebSocket 則有自己的數值型 `maxPayload`（`websocket/types.ts`）。系統中沒有 `maxPayloadBytes` 選項。

若需進行較大型的傳輸（檔案上傳、大量資料），請使用：

- **串流方法** — 分段產生區塊（chunk），而非一次傳回龐大的陣列。
- **頻外傳輸（Out-of-band transfer）** — 透過 Netron 傳遞 URL 或儲存鍵值，再透過獨立的 HTTP 路徑抓取或上傳位元組。

## 來回傳輸型別保真度 {#round-trip-type-fidelity}

常見編解碼器會將 `Date` 編碼為紀元毫秒數、將 `BigInt` 編碼為十進位數字字串，並將 `Map` 編碼為鍵值對數量後接續編碼後的鍵與值。`undefined` 擁有專屬的擴充代碼；設為 `undefined` 的欄位在解碼後仍會保留存在，且可與缺失欄位或 `null` 區分。

應用程式資料請使用一般記錄（plain records）。自訂類別需要已註冊的編解碼器才能重新建立執行個體。函式值與循環參考圖無法作為一般記錄進行傳輸。

## 效能 {#performance}

請在具代表性的請求與回應上量測編碼與解碼成本。若回應夾帶了未使用的欄位，請在編碼前先將結果投影（project）精簡。對於超過傳輸層封包限制的集合，請改為傳回串流。[套件效能基準測試](../../utilities/msgpack.md#performance)

## 反模式 {#anti-patterns}

- **傳送完整的資料庫資料列。** Repository 查詢會傳回包含所有欄位的資料列，但用戶端只需要其中三個欄位。請在伺服器端先投影為較小的結構。
- **將字串 ID 當作 `BigInt` 傳送。** msgpack 的 `BigInt` 編碼在雙向皆會進行字串轉換。若數值可容納於 `Number`（在 `Number.isSafeInteger` 範圍內），請使用 `number`；若是 64 位元資料庫 ID，請使用 `string`。
- **將錯誤編碼為一般物件。** 這會剝除類別身分。請使用 `TitanError` 子類別；架構內建的編解碼器會完整保留它們。
