---
sidebar_position: 3
id: "zh-tw/utilities/cuid"
slug: "/zh-tw/docs/utilities/cuid"
title: "cuid 唯一識別碼"
description: "適用於分散式系統的抗碰撞、URL 安全唯一識別碼。"
locale: "zh-tw"
canonicalId: "utilities/cuid"
canonicalSha256: "0e7fd10cf9773a35"
---

# @omnitron-dev/cuid {#omnitron-dev-cuid}

```bash
pnpm add @omnitron-dev/cuid
```

快速、抗碰撞的唯一識別碼產生器。具備 URL 安全性、不透明性且無排序特性，適合需要無協調產生識別碼的分散式系統。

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

- `cuid()` — 產生一個識別碼（預設為 16 個字元）。
- `isCuid(id)` — 低成本的有效性檢查（第一個字元為 `a-z`，其餘為 `[a-z0-9]`，長度為 2–32）。
- `createOptimizedCuid({ length?, fingerprint?, initialCount? })` — 回傳一個閉包，用於產生自訂長度 / 指紋 / 計數器種子的識別碼。若產生的識別碼會透過 `isCuid()` 進行驗證，請將 `length` 保持在 `2..32` 之間（超過 `32` 的值會超出 `isCuid()` 的最大長度限制）。

## 特性 {#properties}

| 特性 | 值 |
| -------- | ----- |
| 長度 | 16 個字元（預設；可透過 `createOptimizedCuid` 設定） |
| 字元集 | `[a-z0-9]`（URL 安全、不區分大小寫） |
| 時間種子 | 是 — `Date.now()` 與每個處理程序的計數器會輸入雜湊函式，但輸出為 SHA3-512 摘要，**並非**字面上的時間前綴 |
| 抗碰撞性 | 時間 + 每次呼叫的鹽值（salt）+ 單調遞增計數器 + 每個處理程序指紋的雜湊值 |
| 可預測性 | 否 — 加鹽後的雜湊輸出 |
| 速度 | 在現代 CPU 上約每秒 300 萬個識別碼 |

## 格式 {#format}

```text
k    3j7v0a8z4m1qp9x
↑    ↑
↑    SHA3-512 digest of (time + salt + counter + fingerprint), base36, sliced
random first letter (a–z)
```

第一個字元為隨機的 `a–z` 字母；其餘部分則是時間戳記、每次呼叫的鹽值、單調遞增計數器以及每個處理程序指紋之 SHA3-512 摘要的 base36 編碼。其中**沒有**任何可供反向解析的字面時間或計數器子字串——識別碼完全不具排序性。

## 何時使用 cuid {#when-to-use-cuid}

- **分散式主鍵** — 在用戶端產生後傳送至伺服器，無需往返協調。
- **公開識別碼** — 足夠簡短以用於 URL，且足夠不透明而不會洩漏順序或規模資訊。
- **不透明、無協調的識別碼** — 可在任何地方產生而無需中央分配器，也不會洩漏資料列數量或插入順序。

## 何時不應使用 cuid {#when-not-to-use-cuid}

- **密碼學等級隨機性** — cuid 具備抗碰撞性，但並非密碼學隨機。對於工作階段權杖（session token）或 API 金鑰，請使用 `crypto.randomBytes`。
- **依字典序按時間排序的金鑰** — 輸出為加鹽雜湊值，而非可排序的時間前綴。依 cuid 排序**不會**得到時間順序。若您需要此特性，請使用 snowflake 或 ULID 方案。
- **數值型識別碼** — cuid 是字串。如果您需要整數主鍵，請使用類似 snowflake 的方案。

## 範例 {#examples}

### 為實體產生識別碼 {#generate-ids-for-entities}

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

### 請求識別碼 {#request-ids}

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

用戶端產生一個金鑰，並在發生網路錯誤時使用相同的金鑰重試——伺服器會進行去重複處理。

### 資料庫預設值 {#database-default}

```typescript
// titan-database / Kysera repository
class UsersTable {
  id:        Generated<string>;   // defaults via cuid()
  email:     string;
  createdAt: Generated<Date>;
}
```

大多數儲存庫（repository）會將識別碼欄位預設為 cuid；在進行插入操作時，您幾乎不需要手動產生它們。

## 效能 {#performance}

| 情境 | 吞吐量 |
| -------- | ---------- |
| 單執行緒現代 CPU | 約每秒 300 萬個識別碼 |
| 熱迴圈內（無 I/O） | 約每秒 500 萬個以上識別碼 |
| 跨處理程序（每個處理程序計數器各自重設） | 線性擴展，無競爭 |

從呼叫端的角度來看，此產生器是無狀態的——跨呼叫之間沒有鎖定競爭。

## 在技術堆疊中的使用位置 {#where-its-used-in-the-stack}

- **`@omnitron-dev/netron-browser`** — 用戶端關聯與請求識別碼（該套件於 `v0.4.48` 中的內部使用端）。
- **應用程式程式碼** — URL 安全且易於人工分享的識別碼（比 36 字元的 UUID 更短）。伺服器端的 Titan / Omnitron 套件會使用來自 `@omnitron-dev/titan/utils` 的 `generateUuidV7()` 或 `node:crypto` 的 UUID 來作為儲存的資料列與內部識別碼，而非依賴 `@omnitron-dev/cuid`。

## 延伸閱讀 {#see-also}

- [common](./common.md) — 姊妹公用程式套件（謂詞函式、Promise 等）
- [titan-database](../titan/modules/database.mdx) — cuid 的主要使用案例
- [`crypto.randomUUID`](https://nodejs.org/api/crypto.html#cryptorandomuuidoptions) — 當僅有抗碰撞性不足以滿足需求時的密碼學替代方案
