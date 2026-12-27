---
sidebar_position: 5
id: "zh-tw/utilities/msgpack"
slug: "/zh-tw/docs/utilities/msgpack"
title: "msgpack 二進位序列化"
description: "編碼二進位 RPC 值、註冊 JavaScript 型別並讀取 MessagePack 訊框。"
locale: "zh-tw"
canonicalId: "utilities/msgpack"
canonicalSha256: "d6ee5bd6278b38d0"
---

# @omnitron-dev/msgpack {#omnitron-dev-msgpack}

```bash
pnpm add @omnitron-dev/msgpack
```

Netron 使用此套件來編碼 RPC 引數與結果。預設序列化器可處理一般資料，並為 `Date`、`Map`、`Set` 與 `BigInt` 等 JavaScript 值提供擴充編解碼器。

## 選擇傳輸格式 {#why-messagepack-not-json}

當對端預期接收二進位酬載，或雙方共用擴充編解碼器時，請使用 MessagePack。JSON 則適用於人類可讀的設定檔、日誌與 HTTP 用戶端。若跨語言邊界進行通訊，請與另一端點約定日期、整數及擴充值的表示方式。

## 快速開始 {#quick-start}

```typescript
import { encode, decode } from '@omnitron-dev/msgpack';

const data = {
  name:    'Alice',
  joined:  new Date(),
  tags:    new Set(['admin', 'pro']),
  roles:   new Map([['users', 'owner'], ['projects', 'editor']]),
  amount:  10n ** 18n,                     // BigInt
};

const buf = encode(data);                  // Uint8Array
const result = decode(buf);

result.joined instanceof Date;             // true
result.tags  instanceof Set;               // true
result.roles instanceof Map;               // true
typeof result.amount === 'bigint';         // true
```

預設序列化器已註冊本範例中使用的擴充型別。

## 內建原生型別 {#built-in-native-types}

| 型別 | 擴充 ID | 備註 |
| ---- | ------ | ----- |
| `Error`（含子類別） | 126 | name + stack + message + 自訂自有欄位 |
| `Date` | 125 | uint64 毫秒時間戳記（epoch） |
| `Map<K, V>` | 124 | 鍵可為任意可編碼型別 |
| `Set<T>` | 123 | |
| `RegExp` | 121 | 來源樣式（source）+ 旗標（flags） |
| `BigInt` | 120 | 任意精度（編碼為字串） |
| `Long` | 119 | 透過 `long` 函式庫處理 64 位元整數 |
| `Buffer` | bin 格式 | 編碼器的二進位輸入。解碼器亦可從 `Uint8Array` 檢視讀取已編碼位元組。 |

於匯入時透過 `registerCommonTypesFor()` 註冊至預設的 `serializer`，因此 `encode`/`decode` 可開箱即用地處理這些型別。

## 自訂擴充型別 {#custom-extensions}

使用唯一 ID 在 `Serializer` 上註冊您自己的型別。使用者型別使用 **1–99**（100–109 保留給 Netron，110–118 保留給內部型別，119–126 為上述內建型別；有效範圍為 0–127）。`encode` 回呼函式會**寫入提供的緩衝區**；`decode` 則從中讀取：

```typescript
import { Serializer, registerCommonTypesFor } from '@omnitron-dev/msgpack';

class GeoPoint {
  constructor(public lat: number, public lng: number) {}
}

const serializer = new Serializer();
registerCommonTypesFor(serializer);    // keep Date/Map/Set/Error/… support

serializer.register(
  20,                                          // user ext id (1–99)
  GeoPoint,                                    // class constructor
  (point, buf) => {                            // encode: write into buf
    serializer.encode(point.lat, buf);
    serializer.encode(point.lng, buf);
  },
  (buf) => {                                   // decode: read from buf
    const lat = serializer.decode(buf);
    const lng = serializer.decode(buf);
    return new GeoPoint(lat, lng);
  },
);

const data = serializer.encode(new GeoPoint(51.5, -0.12));   // Uint8Array
const point = serializer.decode(data);   // GeoPoint { lat: 51.5, lng: -0.12 }
```

空建立的 `new Serializer()` 初始狀態為空——若您也需要原生型別，請呼叫 `registerCommonTypesFor`。接收端需要相同的註冊設定，才能正確解碼該型別。

## 讀取訊息 {#safe-decoding--trydecode}

`tryDecode` 會讀取第一個值並傳回 `{ value, bytesConsumed }`，其中 `bytesConsumed` 為該編碼值的確切位元組長度。遇到不完整的輸入或解碼錯誤時，它會傳回 `null`。若您需要對完整訊框擲出錯誤，請使用 `decode`。呼叫端在多次呼叫之間保有輸入緩衝區的所有權，並可使用 `subarray(message.bytesConsumed)` 切分剩餘的位元組。此範例使用兩則完整訊息，以便觀察邊界。

```typescript
import { encode, tryDecode } from '@omnitron-dev/msgpack';

const first = encode({ id: 1 });
const second = encode({ id: 2 });
const batch = new Uint8Array(first.length + second.length);
batch.set(first);
batch.set(second, first.length);

const message = tryDecode(batch);
if (message) {
  console.log(message.value.id); // 1
  const remaining = batch.subarray(message.bytesConsumed);
  console.log(tryDecode(remaining)?.value.id); // 2
}
```

頂層的 `decode` 與 `tryDecode` 輔助函式也會遵循 `SmartBuffer` 目前的讀取偏移量。若您希望在讀取時就地推進 `SmartBuffer` 游標，請使用 `serializer.decode(cursor)`。

## 測量效能 {#performance}

請針對您部署的酬載與執行時期進行基準測試。短 RPC 請求、大型集合與已註冊的擴充型別會執行不同的程式碼路徑。此套件會分別比較編碼與解碼效能。在已建置的 Omni 檢出目錄中執行：

```sh
node packages/msgpack/bench/mixed-workload.js
node packages/msgpack/bench/large-arrays.js
```

解碼測試使用預先編碼的輸入。比較兩個修訂版本時，請記錄 Node 版本、工作負載與輸出大小。

## 錯誤往返傳遞 {#error-round-trips}

`Error`（及其標準子類別）由內建的擴充型別 126 處理常式負責編碼——`name`、`message`、`stack` 以及任何自訂的**自有（own）**欄位都會完整保留：

```typescript
const err = new TypeError('must be a valid email');
(err as any).field = 'email';

const wire    = encode(err);
const decoded = decode(wire) as any;

decoded instanceof TypeError;   // true — standard error classes reconstruct
decoded.message;                // 'must be a valid email'
decoded.field;                  // 'email' — custom field preserved
decoded.stack;                  // original server-side stack string
```

伺服器端的堆疊字串會被保留——這對分散式除錯非常有幫助。請注意，建構函式只會比對一張包含**內建**錯誤類別的小型對照表（`Error`、`TypeError`、`RangeError`、`SyntaxError`、`ReferenceError`、`EvalError`、`URIError`）；自訂的 `class FooError extends Error` 雖會往返保留其資料與 `.name`，但解碼後會成為一般的 `Error`，而非 `FooError`。`Serializer` 上沒有 `registerError` 方法。

## SmartBuffer {#smartbuffer}

內建的自動擴展緩衝區建構器，從 `./smart-buffer` 子路徑匯出：

```typescript
import { SmartBuffer } from '@omnitron-dev/msgpack/smart-buffer';
import Long from 'long';

const buf = new SmartBuffer();        // optional initialCapacity arg
buf.writeUInt32BE(0xdeadbeef);
buf.writeUInt8(0x2a);
// 64-bit takes `number | Long`, NOT a bigint literal — `123n` does not
// typecheck. Pass a number when the value fits in a double, or a `Long`.
buf.writeInt64BE(123);
buf.writeInt64BE(Long.fromString('9007199254740993'));
const out = buf.toBuffer();

// Reading back:
const reader = SmartBuffer.wrap(out);
reader.readUInt32BE();                // 0xdeadbeef
```

提供具型別的 `writeXxx` / `readXxx` 方法（UInt8/Int8、16/32 位元大端序 BE、透過 `long` 支援的 64 位元大端序 BE、float/double），以及 `toBuffer()`、`getRemainingBuffer()` 與靜態建構函式 `SmartBuffer.wrap()` / `SmartBuffer.fromBuffer()`。緩衝區會自動擴展，無需預先配置大小。

## API 介面 {#api-surface}

| 匯出項目 | 用途 |
| --- | --- |
| `encode(value)` | 使用共用的預設序列化器編碼單一值。 |
| `decode(bytes)` | 讀取一個值，或擲出解碼錯誤。 |
| `tryDecode(bytes)` | 讀取一個值及其確切的 `bytesConsumed`，或傳回 `null`。請參閱[讀取訊息](#safe-decoding--trydecode)。 |
| `serializer` | 存取共用的序列化器及其已註冊的擴充型別。 |
| `Serializer` | 使用此具名匯出建立獨立的編解碼器登錄檔。 |
| `registerCommonTypesFor(instance)` | 在實例上註冊此套件常用的 JavaScript 擴充型別。 |
| `SmartBuffer` | 建構或讀取位元組序列。從 `@omnitron-dev/msgpack/smart-buffer` 匯入。 |

## 在技術堆疊中的應用位置 {#where-its-used-in-the-stack}

Titan 的 Netron 封包序列化器與 Netron 瀏覽器用戶端各自設定了包含對端共用編解碼器的 `Serializer`。封包層亦定義了服務參照與具型別錯誤。[Netron 序列化](../titan/netron/serialization.md)

## 傳輸協定相容性 {#spec-compliance}

一般物件會編碼其自有的可列舉字串鍵：最多 15 對使用 `fixmap`，16 至 65,535 對使用 `map16`，更大的物件則使用 `map32`。雙向測試涵蓋了與 `@msgpack/msgpack` 之間的 65,535、65,536 及 70,000 對鍵值測試。[MessagePack map 格式](https://github.com/msgpack/msgpack/blob/master/spec.md#map-format-family)

JavaScript `Map` 使用擴充型別 124 並保留其鍵的型別。使用其他實作的對端需要具備對應的編解碼器，以處理 Omnitron 的擴充值。

## 與 JSON 的選用時機比較 {#when-to-use-vs-json}

| 使用 MessagePack | 使用 JSON |
| --------------- | -------- |
| 需要往返保留型別的 RPC | 可於瀏覽器除錯的 HTTP API |
| 重視空間大小的儲存 | 設定檔 |
| 大量二進位資料的酬載 | 人類可讀的日誌 |
| 需保留結構的跨語言傳輸 | Web 標準（REST、GraphQL） |

對 Omnitron 本身而言：網路傳輸層使用 MessagePack，設定與人工檢視層使用 JSON。

## 延伸閱讀 {#see-also}

- [Netron 傳輸方式](../frontend/netron/transports.md) — 使用此套件作為預設傳輸格式
- [common](./common.md) — 同級公用程式套件
- [eventemitter](./eventemitter.md) — 與此套件一同用於 titan-events
