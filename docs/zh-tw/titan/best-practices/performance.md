---
sidebar_position: 4
id: "zh-tw/titan/best-practices/performance"
slug: "/zh-tw/docs/titan/best-practices/performance"
title: "效能"
description: "Titan 應用程式在延遲與吞吐量上的優勢與瓶頸所在。"
locale: "zh-tw"
canonicalId: "titan/best-practices/performance"
canonicalSha256: "9e8bf9f14f02c829"
---

# 效能 {#performance}

Titan 的框架成本很低。多數效能問題都出在您的程式碼或相依套件中。本頁說明框架本身佔用的資源——以及需要由您負責的部分。

## 框架將時間花在哪裡 {#where-the-framework-spends-time}

每次 Netron 呼叫中，框架會增加的開銷如下：

| 步驟                          | 典型成本          |
| ----------------------------- | ----------------- |
| 傳輸接收與解碼                | 5–15 µs           |
| 服務描述子查詢                | <1 µs             |
| 驗證（典型結構描述）          | 1–5 µs            |
| 方法分派                      | <1 µs             |
| 結果編碼與傳輸發送            | 5–15 µs           |

每次呼叫的框架總開銷約為 15–40 µs。

對於執行單次資料庫查詢的方法來說，資料庫才是瓶頸——框架的開銷幾乎微不足道。對於什麼都不做的方法（例如健康檢查），框架的開銷則會佔主導地位。請勿針對錯誤的層級進行最佳化。

## 您需要負責的部分 {#whats-on-you}

### 資料庫查詢 {#database-queries}

這是最常見的效能問題。常見模式包括：

- **N+1 查詢。** 先載入一份清單，接著對每個項目各執行一次查詢。請改用 join 或批次載入。
- **缺少索引。** 對大型資料表執行查詢時速度緩慢。請進行效能分析並為熱門路徑加上索引。
- **過度擷取。** 只需要三個欄位時卻對寬資料表執行 SELECT *。請明確指定所需的投影欄位。

框架在這方面幫不上忙。`titan-database` 公開了 Kysely；請撰寫高效率的查詢。

### 驗證開銷 {#validation-overhead}

預先編譯的驗證器速度很快（1–5 µs），但並非零成本。針對極高頻率的熱門路徑：

- 保持結構描述精簡。
- 避免昂貴的自訂驗證邏輯（`z.string().refine(asyncCheck)`）。
- 對於受信任的內部呼叫，可略過 `@Validate`（TypeScript 已經在編譯期強制檢查型別）。

### 日誌記錄 {#logging}

每一行日誌的成本為：

- 約 1 µs 用於格式化（使用 pino 時）。
- 約 5–10 µs 用於寫入傳輸目標。
- 若有執行處理器（processor），成本會更高。

在緊湊迴圈中，每秒 1000 行日誌還可以接受；每秒 100 萬行則不行。請將迴圈內的日誌調整為 `trace` 等級（在正式環境中關閉）或進行取樣。

### 快取 {#cache}

對於讀取密集型服務而言，這是最具成效的改善方式。搭配 LRU 層使用 `titan-cache`：

```typescript
@Public()
@Cacheable({ keyPrefix: 'user', keyGenerator: (id) => `${id}`, ttl: 30 })
async findById(id: string) { /* … */ }
```

`@Cacheable` 接受以**秒**（而非毫秒）為單位的 `ttl`，以及用於產生快取鍵的 `keyGenerator`。95% 的快取命中率能將資料庫負載降低至原本的二十分之一（20×）。這點額外設定非常值得。

## 測量 {#measuring}

您無法最佳化您沒有測量的項目。

### 各方法延遲 {#per-method-latency}

`titan-metrics` 預設會為每個方法發出 `rpc_request_duration_seconds` 直方圖（以 `method` 標記）。請觀察 p99 / p99.9——平均值會掩蓋長尾行為。

### 單次呼叫效能分析 {#per-call-profiling}

針對特定較慢的方法，將子操作包裝在子 span 中，讓追蹤內容（trace context）能傳播到每個操作：

```typescript
import { startSpan, withTrace } from '@omnitron-dev/titan/tracing';

@Public()
async findById(id: string) {
  const user = await withTrace(startSpan(), () => this.repo.findById(id));
  await withTrace(startSpan(), () => this.cache.set(id, user));
  return user;
}
```

`startSpan(parent?)` 會傳回子 `TraceContext`；`withTrace` 則會為受包裝的工作安裝該內容。Titan 的追蹤層僅負責傳播——span 計時與匯出是由疊加在其上的遙測層（relay 模組或 OTel sink）負責，這也是顯示時間消耗分佈的關鍵。

### 行程層級效能分析 {#process-level-profiling}

Node.js 內建 CPU 效能分析功能：

```bash
node --prof src/main.js
```

可用於找出整個應用程式中的熱門函式。搭配 `--prof-process` 可產生人類可讀的輸出。

若要在正式環境中安全地進行效能分析，請使用 `clinic.js` 或 `0x`。

## 垂直擴展與水平擴展 {#scaling-vertically-vs-horizontally}

單一 Titan 應用程式在一般規格的主機上即可輕鬆處理每秒數千次呼叫。當您需要更高的處理能力時：

- **垂直擴展。** 升級更強大的機器，並透過 `titan-pm` 增加 worker 數量。
- **水平擴展。** 在負載平衡器後方部署更多執行個體。

兩種方式皆可。框架預設為無狀態（單例持有基礎設施資源，而非請求狀態）；水平擴展是相當直覺的選擇。

## 反模式 {#anti-patterns}

- **過早最佳化。** 不要調整您尚未測量過的項目。
- **將所有內容都快取。** 這會增加複雜度與快取失效的錯誤風險。僅快取熱門路徑即可。
- **在 Node 內部自行建立執行緒。** 針對真正的 CPU 密集型工作，請透過 `titan-pm` 使用 worker thread。切勿在服務程式碼中直接使用原生的 `Worker`。
- **單一龐大的單例狀態。** 單例中的 1 GB 快取會佔用 1 GB 的堆積記憶體。請改用外部快取（Redis 層）或有上限的 LRU。

## 延伸閱讀 {#read-also}

- [titan-cache](../modules/cache) — 快取策略。
- [titan-pm](../modules/pm) — 處理 CPU 工作的 worker 集區。
- [韌性 / 逾時](../resilience/timeout.md) — 有上限的外部呼叫。

[最佳實務](/zh-tw/docs/titan/best-practices) 彙整了關於服務結構、錯誤處理、可觀測性與效能的指南。
