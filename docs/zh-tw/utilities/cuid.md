---
sidebar_position: 3
id: "zh-tw/utilities/cuid"
slug: "/zh-tw/docs/utilities/cuid"
title: "cuid 識別碼"
description: "適用於分散式系統的抗碰撞、URL 安全唯一識別碼。"
locale: "zh-tw"
canonicalId: "utilities/cuid"
canonicalSha256: "25cf93fce29bdeb8"
---

# @omnitron-dev/cuid {#omnitron-dev-cuid}

```bash
pnpm add @omnitron-dev/cuid
```

快速且抗碰撞的唯一識別碼產生器。具備 URL 安全、不透明且無序的特性，適合需要在無協調情況下產生 ID 的分散式系統。

已依據 `packages/cuid/src/` 驗證。

## API {#api}

```typescript
import { cuid, isCuid, createOptimizedCuid } from '@omnitron-dev/cuid';

const id = cuid();             // e.g. 'k3j7v0a8z4m1qp9x'
isCuid(id);                    // true

// Custom-length / pre-seeded factory:
const makeId = createOptimizedCuid({ length: 24 });
const longId = makeId();
```

- `cuid()` — 產生一個 ID（預設 16 個字元）。
- `isCuid(id)` — 低成本的有效性檢查（第一個字元為 `a-z`，其餘為 `[a-z0-9]`，長度為 2–32）。
- `createOptimizedCuid({ length?, fingerprint?, initialCount? })` — 回傳一個閉包，用於產生自訂長度 / 指紋 / 計數器種子的 ID。

## 特性 {#properties}

| 屬性 | 值 |
| ---- | -- |
| 長度 | 16 個字元（預設；可透過 `createOptimizedCuid` 設定） |
| 字元集 | `[a-z0-9]`（URL 安全、不分大小寫） |
| 時間種子 | 是 — 以 `Date.now()` 與每個程序的計數器作為雜湊輸入，但輸出為 SHA3-512 摘要，**並非**字面時間前綴 |
| 抗碰撞性 | 結合時間 + 每次呼叫的鹽值（salt）+ 單調遞增計數器 + 每個程序的指紋之雜湊 |
| 可預測性 | 否 — 經加鹽的雜湊輸出 |
| 速度 | 在現代 CPU 上約每秒 300 萬個 ID |

## 格式 {#format}

```text
k    3j7v0a8z4m1qp9x
↑    ↑
↑    SHA3-512 digest of (time + salt + counter + fingerprint), base36, sliced
random first letter (a–z)
```

第一個字元為隨機的 `a–z` 字母；其餘部分則是將時間戳記、每次呼叫的鹽值、單調遞增計數器與每個程序的指紋進行 SHA3-512 雜湊後，再以 base36 編碼的摘要。其中**沒有**任何可反向解析出的字面時間或計數器子字串 — 所有 ID 皆完全無序。

## 何時使用 cuid {#when-to-use-cuid}

- **分散式主鍵** — 在用戶端產生並傳送至伺服器，無須往返協調。
- **公開顯示的 ID** — 足夠簡短以利放入 URL，且具備足夠的不透明性，不會洩漏排序或資料規模資訊。
- **不透明、免協調的識別碼** — 可在任何地方產生，無須集中式配置器，也不會洩漏資料列數量或插入順序。

## 何時不應使用 cuid {#when-not-to-use-cuid}

- **密碼學隨機性** — cuid 具備抗碰撞能力，但並非密碼學安全隨機。若是工作階段權杖（session token）或 API 金鑰，請改用 `crypto.randomBytes`。
- **依時間字典序排序的鍵值** — 其輸出為加鹽雜湊值，而非可排序的時間前綴。依 cuid 排序並**不會**得到時間順序。若您需要此特性，請使用 snowflake 或 ULID 方案。
- **數字 ID** — cuid 是字串。如果您需要整數主鍵，請使用 snowflake 風格的方案。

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

### 冪等鍵 {#idempotency-keys}

```typescript
async function chargeOnce(amount: number) {
  const idempotencyKey = cuid();
  return paymentProvider.charge({ amount, idempotencyKey });
}
```

用戶端產生一個鍵值，在發生網路錯誤時使用相同的鍵值重試 — 伺服器端則負責去重。

### 資料庫預設值 {#database-default}

```typescript
// titan-database / Kysera repository
class UsersTable {
  id:        Generated<string>;   // defaults via cuid()
  email:     string;
  createdAt: Generated<Date>;
}
```

大多數的儲存庫（repository）預設將 ID 欄位設為 cuid；進行新增寫入時，您幾乎不需要手動產生它們。

## 效能 {#performance}

| 情境 | 吞吐量 |
| ---- | ------ |
| 單執行緒現代 CPU | 約每秒 300 萬個 ID |
| 熱迴圈內（無 I/O） | 約每秒 500 萬個以上 ID |
| 跨程序（每個程序計數器各自重設） | 線性擴展，無競爭 |

從呼叫端看來，此產生器是無狀態的 — 各次呼叫之間不會發生鎖定競爭。

## 在堆疊中的應用位置 {#where-its-used-in-the-stack}

- **`titan-database`** — 儲存庫主鍵的預設值。
- **Omnitron** — 內部請求 ID、程序 ID、執行 ID。
- **`titan-pm`** — 背景工作集區（worker pool）ID。
- **`titan-events`** — 訊息 ID。

## 延伸閱讀 {#see-also}

- [common](./common.md) — 同系列工具程式（述詞、Promise 等）
- [titan-database](../titan/modules/database.mdx) — cuid 的主要使用情境
- [`crypto.randomUUID`](https://nodejs.org/api/crypto.html#cryptorandomuuidoptions) —
  當僅有抗碰撞性仍不足時的密碼學替代方案
