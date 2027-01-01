---
sidebar_position: 6
id: "zh-tw/titan/identifiers"
slug: "/zh-tw/docs/titan/identifiers"
title: "識別碼"
description: "該選用哪個 ID 產生器，以及為何預設採用時間序排列。"
locale: "zh-tw"
canonicalId: "titan/identifiers"
canonicalSha256: "6bdf5d9e12963497"
---

# 識別碼 {#identifiers}

`@omnitron-dev/titan/utils` 內建八個 ID 產生器。它們各自提供不同的保證，而當 ID 成為資料庫索引鍵時，這些差異尤為關鍵。

```typescript
import { generateUuidV7 } from '@omnitron-dev/titan/utils';
```

## `generateUuidV7()` —— 儲存資料列的預設選擇 {#generateuuidv7--the-default-for-stored-rows}

符合 RFC 9562 標準的 UUIDv7：包含 48 位元毫秒時間戳記、4 位元版本號、12 位元計數器、2 位元變體（variant）與 62 位元隨機數（共 128 位元）。由此衍生出兩項特性，兩者都極具價值。

**以字串形式即可依建立時間排序。** `01a07bd1-66a7-7c7a-…` —— 開頭的十六進位字元即為時間戳記，因此字典序就是時間先後順序。以此作為索引鍵的 B-tree 會固定附加至單一側，而非寫入隨機分頁，這正是熱點葉節點分頁（hot leaf page）與分散式索引之間的差別。採用 UUIDv4 主鍵等於白白放棄了這種區域性（locality）。

**在單一處理程序內具備單調遞增性。** 同一毫秒內，計數器會遞增（每毫秒 4096 次）。若計數器溢位，時間戳記會進位加一而非重複——因此即使在突發流量快於時鐘解析度的情況下，順序依然維持不變。

經實測而非推論：連續呼叫 20,000 次所得結果完全依序排列，且無任何重複。

隨機性來自 `node:crypto`，從一個每產生約 64 個 ID 才重新填充一次的 640 位元組緩衝池中抽取，因此突發產生時只需付出一次系統呼叫的成本，而非六十四次。

`generateUuid()` 是此函式的別名。建議優先使用明確的名稱——單寫 `Uuid` 對多數人來說會直覺理解為「v4」，而此處的版本號正是重點所在。

## 其餘產生器 {#the-rest}

| 函式                         | 格式                               | 用途                                       |
| ---------------------------- | ---------------------------------- | ------------------------------------------ |
| `generateResolutionId()`     | `res_` + 32 位十六進位字元（源自 v7） | 單次 DI 解析 —— 同樣依時間排序             |
| `generateConnectionId()`     | `conn_` + 16 位十六進位字元         | 傳輸連線                                   |
| `generateTraceId()`          | 32 位十六進位字元                   | W3C Trace Context 的 trace-id              |
| `generateSpanId()`           | 16 位十六進位字元                   | W3C Trace Context 的 span-id               |
| `generateLockValue()`        | 32 位十六進位字元                   | 分散式鎖的防護值（fencing value）           |
| `generatePrefixedId(prefix)` | `<prefix>_` + 16 位十六進位字元     | 其他需要可讀標籤的用途                     |

trace 與 span 的長度並非風格選擇：W3C Trace Context 規範固定將其定為 16 與 8 位元組，因此任何其他長度的值都會被該標頭的每個取用端拒絕。

`generateLockValue()` 刻意採用隨機生成而非時間序排列。釋放鎖定時會比對鎖定值是否相等——關鍵在於沒有人能夠猜測或重建該值，而具備時間順序無異於誘使他人嘗試推算。

## 如何選擇 {#choosing}

任何會寫入資料表的項目，請使用 `generateUuidV7()`。對於僅存在於記憶體或日誌（log）行中的項目，使用帶有前綴的十六進位 ID 能讓閱讀者一眼辨識其所屬類型。至於 trace 與 span 輔助函式，則僅應在其對應協定中使用。

若需要比 UUID 更短且對網址安全的 ID——例如分享連結或公開代碼（public handle）——請參閱 [`@omnitron-dev/cuid`](../utilities/cuid.md)：僅 16 個 base36 字元，相較於 UUID 的 36 個字元更為精簡，且沒有連字號需要跳脫，也不會在連點兩下選取時被截斷。

你所放棄的是時間排序性，而且值得確切了解原因。cuid 確實有內嵌 base36 時間戳記——但它位於一個隨機開頭字母之後，因此連續產生的 ID 無法依時間先後排序。實測結果：連續 5,000 個 cuid 呈現未排序狀態，而 20,000 個 UUIDv7 則已完全依序排列。

同時你也會放棄原有的*格式*：Postgres 中的 `uuid` 欄位型別，以及所有能辨識該格式的工具支援。

因此：當 ID 需要由人員閱讀或輸入時選用 cuid；當 ID 作為索引鍵時則選用 `generateUuidV7()`。
