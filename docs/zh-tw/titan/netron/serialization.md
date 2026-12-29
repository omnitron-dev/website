---
sidebar_position: 7
id: "zh-tw/titan/netron/serialization"
slug: "/zh-tw/docs/titan/netron/serialization"
title: "序列化"
description: "以 msgpack 作為傳輸格式 — 型別、自訂編解碼器、以及何時覆寫。"
locale: "zh-tw"
canonicalId: "titan/netron/serialization"
canonicalSha256: "96476e3042dd8d7f"
---

# 序列化 {#serialization}

Netron 使用 `@omnitron-dev/msgpack` 來編碼 RPC 引數、結果與錯誤。
一般值採用 MessagePack 傳輸格式。JavaScript 型別與 Netron 服務參照則使用雙方約定的擴充代碼（extension codes）。Titan 與 Netron 瀏覽器用戶端為這些值設定了相同的傳輸契約。
[MessagePack 與傳輸相容性](../../utilities/msgpack.md#spec-compliance)

## 序列化器原生支援的型別 {#what-the-serializer-handles-natively}

| 型別                | 傳輸格式                               |
| ------------------- | -------------------------------------- |
| `null` | nil |
| `undefined` | 擴充代碼 0，包含一個零位元組 |
| `boolean`           | true / false                           |
| `number`            | 整數（8/16/32/64 位元）或浮點數（32/64 位元） |
| `string`            | 帶有長度前綴的 utf-8                   |
| `Buffer` | bin（原始位元組） |
| 一般物件            | map                                    |
| 陣列                | array                                  |

其他任何型別 — `Date`、`BigInt`、`Map`、`Set`、自訂類別 —
皆透過*已註冊型別*（見下文）來處理。

## Titan 內建的已註冊型別 {#registered-types-titan-ships}

已註冊（「擴充」）型別是由單一位元組代碼與一組
`encode`/`decode` 回呼函式配對而成。代碼為單一位元組 `0..127`，註冊對應表
（`packages/msgpack/src/index.ts` 中的 `registerCommonTypesFor`）將範圍劃分如下：

- **`119..126`** — 標準函式庫／執行時期型別（通用型別註冊）。
- **`110..118`** — 保留範圍（`TitanError` 由 Titan 傳輸層註冊於此範圍中的
  `110`）。
- **`100..109`** — Netron 自用的代理／串流傳輸接線。
- **`1..99`** — 保留給您的自訂型別自由使用。

由 `registerCommonTypesFor`（`packages/msgpack/src/index.ts`）註冊的通用型別：

| 型別    | 代碼  | 傳輸格式                                                       |
| ------- | ----- | --------------------------------------------------------------- |
| `Long`  | `119` | 無號旗標 + 64 位元整數（`long` 套件）                           |
| `BigInt`| `120` | 編碼為十進位字串                                                |
| `RegExp`| `121` | `source` + `flags`                                              |
| `Set`   | `123` | 大小前綴 + 每個值                                               |
| `Map`   | `124` | 大小前綴 + 每個 `key`、`value`                                  |
| `Date`  | `125` | 紀元毫秒數，格式為 `UInt64`（非 ISO 格式）                      |
| `Error` | `126` | 標準錯誤 ID + `name` / `stack` / `message` + 自有自訂欄位       |

（`122` 為保留代碼且未使用。）

Titan 傳輸層
（`packages/titan/src/netron/packet/serializer.ts`）負責註冊其餘型別：

| 型別              | 代碼  | 備註                                               |
| ----------------- | ----- | -------------------------------------------------- |
| `TitanError`      | `110` | 完整結構化錯誤，保留類別與錯誤代碼                 |
| `Definition`      | `109` | 服務定義中繼資料（內部使用）                       |
| `Reference`       | `108` | 服務參照（內部代理接線）                           |
| `StreamReference` | `107` | 串流控制代碼（內部使用；請參閱[串流](./streaming.md)） |

`TitanError`（代碼 `110`）讓具型別的錯誤能夠完整無損地透過網路傳輸。
它之所以刻意註冊在通用型別**之前**
（`packages/titan/src/netron/packet/serializer.ts`），正是為了讓其處理常式能先於泛型
`Error` 處理常式（`126`）被檢查到 — 因為 `TitanError` 繼承自 `Error`，所以必須由更精確的編解碼器優先處理。解碼時，它會重建對應的錯誤物件，包含其 `code`、`message`、追蹤欄位、`cause` 鏈，以及任何子類別專屬欄位（`serviceId`、`requiredPermission`、`retryAfter` 等）。堆疊追蹤**預設不會透過網路傳輸**
（`packages/titan/src/netron/packet/serializer.ts` 中的 `includeStackTraces`，安全性原則 T#38），以避免洩漏伺服器內部路徑；開發工具可透過
`getSerializerErrorOptions()` 檢查設定，或透過
`setSerializerErrorOptions({ includeStackTraces: true })` 選擇啟用。

## 自訂型別 {#custom-types}

對於希望維持原本型別傳送的領域型別（在接收端保留類別身分），請在共用的 `serializer` 上註冊型別。
其函式簽章採用**位置參數**：

```
serializer.register(typeCode, constructor, encode, decode)
```

（`Serializer.register`，位於 `packages/msgpack/src/serializer.ts`）。`typeCode` 必須介於
`0..127` 之間，否則 `register` 會擲出 `RangeError`；請在
**`1..99`** 的使用者範圍內挑選代碼，因為 `100..126` 已被保留（見上表）。`encode` 回呼為 `(value, buf) => void`，而
`decode` 回呼則傳回重建後的值。`buf` 是一個
`SmartBuffer`：請使用 `serializer.encode(field, buf)` 寫入欄位，並以**相同順序**使用 `serializer.decode(buf)` 將欄位讀回（或直接使用緩衝區的具型別基本方法，如同內建 `Date` 編解碼器使用 `writeUInt64BE`/`readUInt64BE` 的做法）。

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

通訊雙方必須就擴充代碼及其欄位的順序和編碼方式達成一致。每一端都可以將該代碼繫結到各自的建構函式。如果只有單一端註冊，或雙方代碼不一致，接收端將無法重建該值。

## 何時不應使用自訂編解碼器 {#when-not-to-use-a-custom-codec}

- **針對 JSON 結構的資料。** 一般物件與陣列皆可原生序列化。為 `User` 或 `Order` 撰寫自訂編解碼器只會增加額外負擔，卻不會改變語意。
- **針對單次使用的型別。** 自訂編解碼器屬於基礎設施。若僅有單一方法使用某個型別，直接傳送一般物件並在另一端重建即可。
- **當通訊雙方獨立更新時。** 接收端遇到未知的擴充代碼時會擲出錯誤。請在傳送新的擴充型別前，先部署具備讀取能力的版本。

## 酬載限制 {#payload-limits}

預設封包上限為 **16 MiB**
（`netron/packet/index.ts` 中的 `DEFAULT_MAX_PACKET_SIZE`），可透過各傳輸層的 `maxPacketSize` 選項覆寫（`netron/transport/types.ts` 中的 `maxPacketSize`）。此限制會在 `decodePacket` 內部、msgpack 解碼器執行**之前**進行檢查
（同一檔案中的 `decodePacket`），因此過大的訊框無法強迫系統配置對應大小的暫存空間而導致主機 OOM。超過限制時，解碼會擲出代碼為 `PAYLOAD_TOO_LARGE`（HTTP 413）的 `TitanError`。此外，TCP 還會在讀取主體之前，先根據*宣告*的長度進行拒絕
（`TcpTransport`）。

每個傳輸層上方也各自疊加了主體／訊框上限：HTTP 傳輸層會限制請求主體大小（預設為 **10 MB**；公開選項 `maxRequestSize` 接受位元組數 `number` 或如 `'10mb'` 的可讀字串 — `transport/types.ts`），而 WebSocket 則有自己的數值型 `maxPayload`（`websocket/types.ts`）。系統中沒有 `maxPayloadBytes` 選項。

針對較大型的傳輸（檔案上傳、大量資料），請使用：

- **串流方法** — 逐批產出資料區塊，而非單一大型陣列。
- **頻外傳輸（Out-of-band transfer）** — 透過 Netron 傳遞 URL 或儲存空間鍵值；再經由獨立的 HTTP 路徑擷取／上傳位元組資料。

## 來回傳輸的型別保真度 {#round-trip-type-fidelity}

通用編解碼器會將 `Date` 編碼為紀元毫秒數、將 `BigInt` 編碼為十進位數字，並將 `Map` 編碼為配對數量加上經過編碼的鍵與值。
`undefined` 擁有專屬的擴充代碼。設為 `undefined` 的欄位在解碼後仍會保留存在，且可與缺失欄位或 `null` 區分。

應用程式資料請使用一般紀錄物件。自訂類別需要註冊編解碼器才能重新建立執行個體。函式值與循環圖結構無法作為一般紀錄物件進行傳輸。

## 效能 {#performance}

請針對具代表性的請求與回應量測編碼與解碼成本。
若回應包含未使用的欄位，請在編碼前先對結果進行投影裁減。
對於超過傳輸層封包限制的集合，請改為傳回串流。
[套件基準測試](../../utilities/msgpack.md#performance)

## 反模式 {#anti-patterns}

- **傳送整個資料庫資料列。** 儲存庫查詢會傳回包含所有欄位的資料列，但用戶端實際只需要其中三個欄位。請在伺服器端先將結果投影成較小的結構。
- **將字串 ID 當作 `BigInt` 處理。** msgpack 的 `BigInt` 編碼在編解碼雙向都需要進行字串轉換。若數值可容納於 `Number`（在 `Number.isSafeInteger` 範圍內），請使用 `number`；若是 64 位元資料庫 ID，請使用 `string`。
- **將錯誤編碼為一般物件。** 這會剝除類別身分資訊。請使用 `TitanError` 子類別；框架的編解碼器會完整保留它們。
