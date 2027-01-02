---
sidebar_position: 6
id: "zh-tw/titan/identifiers"
slug: "/zh-tw/docs/titan/identifiers"
title: "識別碼"
description: "該選用哪個 ID 產生器，以及為何預設採用時間排序。"
locale: "zh-tw"
canonicalId: "titan/identifiers"
canonicalSha256: "37700843c917e017"
---

# 識別碼 {#identifiers}

`@omnitron-dev/titan/utils` 內建了八種 ID 產生器。它們各自提供不同的保證特性，當 ID 用作資料庫鍵值時，這些差異尤為關鍵。

```typescript
import { generateUuidV7 } from '@omnitron-dev/titan/utils';
```

## `generateUuidV7()` — 儲存資料列的預設選擇 {#generateuuidv7--the-default-for-stored-rows}

這是一個符合 RFC 9562 規範的 UUIDv7：由 48 位元毫秒時間戳記、4 位元版本號、12 位元計數器、2 位元變體（variant）與 62 位元隨機數組成（共 128 位元）。由此帶來兩個非常實用的特性。

**以字串形式即可依建立時間排序。** `01a07bd1-66a7-7c7a-…` — 開頭的十六進位字元即為時間戳記，因此字典順序就是時間順序。以此作為鍵值的 B-tree 會將資料附加到同一側，而非寫入隨機分頁，這正是集中在熱點葉節點分頁與分散索引之間的差別。採用 UUIDv4 作為主鍵，等於白白放棄了這種資料局部性（locality）。

**在單一程序內具備單調遞增性。** 在同一毫秒內，計數器會持續遞增（每毫秒最多 4096 次）。當計數器溢位時，時間戳記會向前進位 1 毫秒而非重複使用 — 因此即使在超出系統時鐘解析度的突發高併發請求下，順序依然能夠維持。

經過實測驗證而非推論：連續呼叫 20,000 次所產生的結果皆已自然排序，且無任何重複。

隨機數來自 `node:crypto`，並從一個每產生約 64 個 ID 才重新填充的 640 位元組緩衝池中提取，因此突發請求時只需付出一次系統呼叫（syscall）的成本，而非六十四次。

`generateUuid()` 是此函式的別名。建議優先使用明確的名稱 — 單看 `Uuid` 多數人會直覺聯想到「v4」，但這裡的版本號正是關鍵所在。

## 其他產生器 {#the-rest}

| 函式 | 格式 | 用途 |
| --- | --- | --- |
| `generateResolutionId()` | `res_` + 32 個十六進位字元（源自 v7） | 單次 DI 解析 — 同樣具備時間排序特性 |
| `generateConnectionId()` | `conn_` + 16 個十六進位字元 | 傳輸層連線 |
| `generateTraceId()` | 32 個十六進位字元 | W3C Trace Context trace-id |
| `generateSpanId()` | 16 個十六進位字元 | W3C Trace Context span-id |
| `generateLockValue()` | 32 個十六進位字元 | 分散式鎖定的隔離值（fencing value） |
| `generatePrefixedId(prefix)` | `<prefix>_` + 16 個十六進位字元 | 其他任何需要可讀前綴標籤的識別碼 |

追蹤（trace）與跨度（span）的長度並非風格偏好：W3C Trace Context 規範將兩者固定為 16 與 8 位元組，任何其他長度的值都會遭到該標頭的所有接收端拒絕。

`generateLockValue()` 刻意設計為隨機而非時間排序。釋放鎖定時會比對鎖定值是否相等 — 其重點在於讓任何人都無法猜測或推算該值，而可排序性反而會給人可乘之機。

## 如何選擇 {#choosing}

凡是會寫入資料表的資料，請使用 `generateUuidV7()`。對於僅存在於記憶體中或紀錄行內的物件，適合使用帶有前綴的十六進位 ID，讓閱讀紀錄的人能一目了然其類型。至於 trace 與 span 輔助函式，則請僅用於對應的協定中。

若需要比 UUID 更短且適用於 URL 的 ID — 例如分享連結或公開帳號代號 — 請參閱 [`@omnitron-dev/cuid`](../utilities/cuid.md)：相較於 UUID 的 36 個字元，它僅需 16 個 base36 字元，且沒有連字號需要跳脫，也不會在連點兩下選取時遺漏部分字元。

為此你所放棄的是可排序性，而我們有必要精確說明原因。`cuid()` 會將 `Date.now()`（連同鹽值、計數器與主機指紋）送入 SHA3-512 雜湊函式，並輸出一個隨機開頭字母，後接該雜湊摘要的 base36 切片 — ID 本身並未嵌入時間戳記子字串，因此連續產生的 ID 不會依時間先後排列。實測結果顯示：連續產生 5,000 個並不會依序排列，而 20,000 個 UUIDv7 則已自然完成排序。

同時你也會失去「*格式*」上的優勢：包含 Postgres 中的 `uuid` 欄位型別，以及所有能識別該格式的工具支援。

總結來說：當 ID 需要由人員閱讀或輸入時使用 cuid，當它作為鍵值時則使用 `generateUuidV7()`。
