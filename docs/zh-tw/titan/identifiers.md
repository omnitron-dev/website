---
sidebar_position: 6
id: "zh-tw/titan/identifiers"
slug: "/zh-tw/docs/titan/identifiers"
title: "識別碼"
description: "該選用哪種 ID 產生器，以及為何預設採用時間排序。"
locale: "zh-tw"
canonicalId: "titan/identifiers"
canonicalSha256: "a6d40fd7ca7ac7f2"
---

# 識別碼 {#identifiers}

`@omnitron-dev/titan/utils` 內建了八種 ID 產生器。它們在提供的保證上各有不同，而當 ID 作為資料庫索引鍵時，這些差異尤為關鍵。

```typescript
import { generateUuidV7 } from '@omnitron-dev/titan/utils';
```

## `generateUuidV7()` — 儲存資料列的預設選擇 {#generateuuidv7--the-default-for-stored-rows}

符合 RFC 9562 規範的 UUIDv7：包含 48 位元毫秒時間戳記、12 位元計數器，以及 74 位元隨機數。這帶來了兩個相當實用的特性。

**以字串形式即可依建立時間排序。** `01a07bd1-66a7-7c7a-…` — 開頭的十六進位字元即為時間戳記，因此字典序等同於時間順序。以它作為索引鍵的 B-tree 會朝單一側附加寫入，而非隨機寫入散落的分頁，這正是集中熱點葉節點分頁（hot leaf page）與分散式索引之間的差別。採用 UUIDv4 主鍵則是平白放棄了這種局部性。

**在單一處理程序內具單調遞增性。** 在同一毫秒內，計數器會遞增（每毫秒最多 4096 次）。若計數器溢位，時間戳記會進位加 1 而非重複——因此即使在比系統時鐘更快的突發呼叫下，順序依然能夠維持。

經實測而非推論：連續呼叫 20,000 次所產生的結果皆已自然排序，且完全不重複。

隨機性來自 `node:crypto`，並從一個每產生約 64 個 ID 才重新填充一次的 640 位元組緩衝池中提取，因此在突發流量下只需支付一次系統呼叫的成本，而非六十四次。

`generateUuid()` 是此函式的別名。建議優先使用明確的名稱——對多數人而言，單寫 `Uuid` 會直接聯想到「v4」，但這裡的版本號才是重點所在。

## 其他產生器 {#the-rest}

| 函式 | 格式 | 用途 |
| --- | --- | --- |
| `generateResolutionId()` | `res_` + 32 個十六進位字元（源自 v7） | 單次 DI 解析 — 同樣具時間排序特性 |
| `generateConnectionId()` | `conn_` + 16 個十六進位字元 | 傳輸連線 |
| `generateTraceId()` | 32 個十六進位字元 | W3C Trace Context trace-id |
| `generateSpanId()` | 16 個十六進位字元 | W3C Trace Context span-id |
| `generateLockValue()` | 32 個十六進位字元 | 分散式鎖的防護值（fencing value） |
| `generatePrefixedId(prefix)` | `<prefix>_` + 16 個十六進位字元 | 其他任何需要可讀標籤的場景 |

Trace 與 Span 的長度並非風格偏好：W3C Trace Context 規範明確將它們固定為 16 與 8 位元組，因此任何其他長度的值都會被該標頭的每個接收端拒絕。

`generateLockValue()` 刻意設計為隨機而非依時間排序。鎖定值在釋放鎖定時會進行相等性比對——重點在於沒有人能夠猜測或重建該值，而具備順序性只會誘使他人嘗試推算。

## 如何選擇 {#choosing}

凡是要寫入資料表的項目，請使用 `generateUuidV7()`。對於僅存於記憶體或日誌行中的項目，使用帶有前綴的十六進位 ID 會更有幫助，讓閱讀日誌的人能一眼看出它代表什麼類型的資源。至於 trace 與 span 輔助函式，則僅應在其對應協定中使用。

若需要比 UUID 更短且對 URL 安全的 ID——例如分享連結或公開代號——請參閱 [`@omnitron-dev/cuid`](../utilities/cuid.md)：相較於 UUID 的 36 個字元，它僅有 16 個 base36 字元，且沒有需要跳脫或在連按兩下選取時遺漏的連字號。

你所放棄的是排序能力，而這背後的原因值得精確說明。cuid **確實**內嵌了 base36 時間戳記——但它位於一個隨機開頭字母之後，因此連續產生的 ID 無法依時間順序排列。經實測：連續產生 5,000 個 cuid 的結果未按順序排列，而 20,000 個 UUIDv7 則已自然排序。

同時你也會失去*格式*上的優勢：例如 Postgres 中的 `uuid` 欄位型別，以及所有能識別該格式的工具支援。

因此，總結來說：當 ID 需要由人員閱讀或輸入時，使用 cuid；當 ID 作為索引鍵時，則使用 `generateUuidV7()`。
