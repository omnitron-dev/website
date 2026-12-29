---
sidebar_position: 3
id: "zh-tw/utilities/cuid"
slug: "/zh-tw/docs/utilities/cuid"
title: "cuid 唯一識別碼"
description: "適用於分散式系統的抗碰撞、URL 安全唯一識別碼。"
locale: "zh-tw"
canonicalId: "utilities/cuid"
canonicalSha256: "1486b7ec5b2b02b3"
---

# @omnitron-dev/cuid {#omnitron-dev-cuid}

```bash
pnpm add @omnitron-dev/cuid
```

快速、抗碰撞的唯一識別碼產生器。具備 URL 安全性、不透明性且無序排列，適用於需要無協調 ID 產生的分散式系統。

已根據 `packages/cuid/src/` 驗證。

## API {#api}

```typescript
import { cuid, isCuid, createOptimizedCuid } from '@omnitron-dev/cuid';

const id = cuid();             // e.g. 'k3j7v0a8z4m1qp9x'
isCuid(id);                    // true

// Custom-length / pre-seeded factory:
const makeId = createOptimizedCuid({ length: 24 });
const longId = makeId();
```

- `cuid()` — 產生一個 ID（預設為 16 個字元）。
- `isCuid(id)` — 低成本的有效性檢查（首字元為 `a-z`，其餘為 `[a-z0-9]`，長度為 2–32）。
- `createOptimizedCuid({ length?, fingerprint?, initialCount? })` — 回傳一個可產生自訂長度／指紋／計數器種子的 ID 閉包函式。若產生的 ID 將透過 `isCuid()` 進行驗證，請將 `length` 保持在 `2..32` 之間（超過 `32` 的值會超出 `isCuid()` 的最大長度限制）。

## 屬性 {#properties}

| 屬性 | 值 |
| -------- | ----- |
| 長度 | 16 個字元（預設；可透過 `createOptimizedCuid` 設定） |
| 字元集 | `[a-z0-9]`（URL 安全、不分大小寫） |
| 時間種子 | 是 — 以 `Date.now()` 加上每個程序的計數器作為雜湊輸入，但輸出為 SHA3-512 摘要，**而非**字面上的時間前綴 |
| 抗碰撞性 | 時間 + 每次呼叫的鹽值（salt）+ 單調遞增計數器 + 每個程序的指紋之雜湊值 |
| 可預測性 | 否 — 經加鹽雜湊後的輸出 |
| 速度 | 在現代 CPU 上約每秒 300 萬個 ID |

## 格式 {#format}

```text
k    3j7v0a8z4m1qp9x
↑    ↑
↑    SHA3-512 digest of (time + salt + counter + fingerprint), base36, sliced
random first letter (a–z)
```

第一個字元為隨機的 `a–z` 字母；其餘部分則為時間戳記、每次呼叫的鹽值、單調遞增計數器及每個程序指紋的 base36 格式 SHA3-512 摘要。其中**沒有**任何可解析還原的字面時間／計數器子字串 — 所有 ID 均完全無序。

## 何時使用 cuid {#when-to-use-cuid}

- **分散式主鍵** — 在用戶端產生並傳送至伺服器，無需協調往返通訊。
- **公開識別碼** — 短到適合用於 URL，且足夠不透明，不會洩漏排序或規模資訊。
- **不透明且無需協調的識別碼** — 可在任何位置產生，無需中央分配器，亦不會洩漏資料列數量或插入順序。

## 何時不應使用 cuid {#when-not-to-use-cuid}

- **密碼學等級的隨機性** — cuid 具備抗碰撞性，但並非密碼學安全隨機。若用於工作階段權杖（session token）／API 金鑰，請使用 `crypto.randomBytes`。
- **可依時間字典序排序的鍵值** — 輸出為加鹽雜湊值，而非可排序的時間前綴。依 cuid 排序並**不會**呈現時間先後順序。若您需要此特性，請改用 snowflake／ULID 方案。
- **數值型 ID** — cuid 為字串格式。若您需要整數主鍵，請使用 snowflake 風格的方案。

## 範例 {#examples}

### 為實體產生 ID {#generate-ids-for-entities}

```typescript
import { cuid } from '@omnitron-dev/cuid';

interface User {
  id:    string;
  email: string;
  // ...
}

const user: User = {
  id:    cuid(),
  email: 'a@b.c',
};
```

### 請求 ID {#request-ids}

```typescript
const requestId = cuid();
logger.info({ requestId }, 'incoming request');
```

### 冪等性金鑰 {#idempotency-keys}

```typescript
async function chargeOnce(amount: number) {
  const idempotencyKey = cuid();
  return paymentProvider.charge({ amount, idempotencyKey });
}
```

用戶端產生金鑰，並在發生網路錯誤時使用相同的金鑰重試 — 伺服器端則會進行重複請求消除（deduplicate）。

### 資料庫預設值 {#database-default}

```typescript
// titan-database / Kysera repository
class UsersTable {
  id:        Generated<string>;   // defaults via cuid()
  email:     string;
  createdAt: Generated<Date>;
}
```

大多數儲存庫（repository）預設會將 ID 欄位設為 cuid；您在執行插入作業時幾乎不需要手動產生。

## 效能 {#performance}

| 情境 | 吞吐量 |
| -------- | ---------- |
| 單執行緒現代 CPU | 約每秒 300 萬個 ID |
| 熱迴圈內（無 I/O） | 約每秒 500 萬個以上 ID |
| 跨程序（每個程序的計數器各自重設） | 線性擴展，無競爭 |

從呼叫端看來，此產生器是無狀態的 — 多次呼叫之間不會產生鎖競爭。

## 堆疊中的應用位置 {#where-its-used-in-the-stack}

- **`titan-database`** — 儲存庫主鍵的預設選項。
- **Omnitron** — 內部請求 ID、程序 ID、執行 ID。
- **`titan-pm`** — 工作者集區（worker pool）ID。
- **`titan-events`** — 訊息 ID。

## 延伸閱讀 {#see-also}

- [common](./common.md) — 同系列公用程式套件（述詞、Promise 等）
- [titan-database](../titan/modules/database.mdx) — cuid 的主要使用場景
- [`crypto.randomUUID`](https://nodejs.org/api/crypto.html#cryptorandomuuidoptions) — 當僅具抗碰撞性仍不足時的密碼學替代方案
