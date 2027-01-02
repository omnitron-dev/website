---
sidebar_position: 4
id: "zh-tw/titan/best-practices/performance"
slug: "/zh-tw/docs/titan/best-practices/performance"
title: "效能"
description: "Titan 應用程式在延遲與吞吐量上的效能關鍵與瓶頸所在。"
locale: "zh-tw"
canonicalId: "titan/best-practices/performance"
canonicalSha256: "aa17cdc578ce6dee"
---

# 效能 {#performance}

Titan 框架本身的額外開銷很小，大多數效能問題都來自你的程式碼或相依套件。本頁將說明框架本身會耗費哪些資源，以及哪些部分需要由你負責最佳化。

## 框架耗費時間的位置 {#where-the-framework-spends-time}

每次 Netron 呼叫中，框架會增加的開銷如下：

| 步驟 | 典型開銷 |
| ----------------------------- | ----------------- |
| 傳輸接收 + 解碼 | 5–15 µs |
| 服務描述子查詢 | <1 µs |
| 驗證（典型 schema） | 1–5 µs |
| 方法分派 | <1 µs |
| 結果編碼 + 傳輸傳送 | 5–15 µs |

每次呼叫的框架總額外開銷約為 15–40 µs。

對於只執行單次資料庫查詢的方法而言，瓶頸在於資料庫本身，框架的額外開銷幾乎微不足道。但對於幾乎不執行任何邏輯的方法（例如健康檢查），框架的額外開銷就會成為主要占比。切勿針對錯誤的層級進行最佳化。

## 需要由你負責的部分 {#whats-on-you}

### 資料庫查詢 {#database-queries}

這是最常見的單一效能問題，常見模式包括：

- **N+1 問題。** 先載入清單，再針對每個項目各執行一次查詢。請改用 join 或批次載入。
- **缺少索引。** 大型資料表上的查詢緩慢。請進行效能剖析，並為熱點路徑加上索引。
- **過度擷取。** 明明只需要三個欄位，卻對寬資料表執行 SELECT *。請明確指定要查詢的欄位。

框架在這方面無法替你代勞。`titan-database` 公開了 Kysely；請撰寫高效率的查詢。

### 驗證額外開銷 {#validation-overhead}

預先編譯的驗證器速度很快（1–5 µs），但並非完全沒有成本。對於極高頻率的熱點路徑：

- 保持 schema 精簡。
- 避免昂貴的精煉檢查（`z.string().refine(asyncCheck)`）。
- 對於受信任的內部呼叫，可略過 `@Validate`（TypeScript 已經強制執行型別檢查）。

### 日誌記錄 {#logging}

每一行日誌都會產生以下成本：

- 格式化約需 1 µs（使用 pino）。
- 寫入傳輸目標約需 5–10 µs。
- 若有執行處理器（processor），成本會更高。

在密集迴圈中，每秒 1,000 行日誌尚可接受，但每秒 100 萬行就不行。請將迴圈內的日誌提升至 `trace` 層級（在正式環境中關閉），或採用取樣記錄。

### 快取 {#cache}

對於讀取密集型服務而言，最立竿見影的最佳化方式就是快取。以下是搭配 LRU 層級的 `titan-cache` 用法：

```typescript
@Public()
@Cacheable({ keyPrefix: 'user', keyGenerator: (id) => `${id}`, ttl: 30 })
async findById(id: string) { /* … */ }
```

`@Cacheable` 的 `ttl` 單位為**秒**（而非毫秒），並透過 `keyGenerator` 產生快取鍵。高達 95% 的快取命中率能將資料庫負載降低 20 倍，這點額外設定絕對值得。

## 效能衡量 {#measuring}

沒有衡量，就無從最佳化。

### 個別方法延遲 {#per-method-latency}

當服務方法加上來自 `@omnitron-dev/titan-metrics` 的 `@TrackMetrics` 註解時，`titan-metrics` 會發出 `rpc_request_duration_seconds` 直方圖（以 `method` 作為標籤）以及 `rpc_requests_total`。請觀察 p99 / p99.9 —— 平均值會掩蓋長尾行為。

### 單次呼叫剖析 {#per-call-profiling}

針對特定的慢速方法，請將子操作包裝在子 span 中，讓追蹤上下文（trace context）能傳播至每個操作：

```typescript
import { startSpan, withTrace } from '@omnitron-dev/titan/tracing';

@Public()
async findById(id: string) {
  const user = await withTrace(startSpan(), () => this.repo.findById(id));
  await withTrace(startSpan(), () => this.cache.set(id, user));
  return user;
}
```

`startSpan(parent?)` 會傳回子 `TraceContext`；`withTrace` 則會為所包裝的工作安裝該上下文。Titan 的追蹤層僅負責傳播 —— span 計時與匯出是由疊加於其上的遙測層（中繼模組或 OTel 接收端）負責，這才是實際顯示時間耗費位置的關鍵。

### 處理程序層級剖析 {#process-level-profiling}

Node.js 內建 CPU 剖析功能：

```bash
node --prof src/main.js
```

可用於找出整個應用程式中的熱點函式。搭配 `--prof-process` 即可產生易於閱讀的輸出。

若要在正式環境中安全進行剖析，請使用 `clinic.js` 或 `0x`。

## 垂直擴展與水平擴展 {#scaling-vertically-vs-horizontally}

單一 Titan 應用程式在一般規格的主機上即可輕鬆處理每秒數千次呼叫。當你需要更高處理能力時：

- **垂直擴展。** 升級更高規格的機器，並透過 `titan-pm` 增加 worker 數量。
- **水平擴展。** 在負載平衡器後方部署更多執行個體。

兩種方式皆可。框架預設為無狀態設計（單例持有的是基礎設施而非請求狀態），因此水平擴展是一條相當順暢的途徑。

## 反模式 {#anti-patterns}

- **過早最佳化。** 不要調校你尚未衡量的項目。
- **將所有內容都快取。** 這會增加複雜度並引發快取失效的錯誤。僅快取熱點路徑即可。
- **在 Node 內部自行使用執行緒。** 針對真正的 CPU 密集型工作，請透過 `titan-pm` 使用 worker thread，不要在服務程式碼中直接使用原生的 `Worker`。
- **單一龐大的單例狀態。** 在單例中存放 1 GB 的快取就會佔用 1 GB 的堆積記憶體（heap）。請改用外部快取（Redis 層級）或有上限的 LRU。

## 延伸閱讀 {#read-also}

- [titan-cache](../modules/cache) —— 快取策略。
- [titan-pm](../modules/pm) —— 用於 CPU 工作的 worker 集區。
- [韌性 / 逾時](../resilience/timeout.md) —— 具邊界限制的外部呼叫。

[最佳實踐](/zh-tw/docs/titan/best-practices) 彙整了關於服務結構、錯誤處理、可觀測性與效能的指南。
