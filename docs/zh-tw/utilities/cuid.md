---
sidebar_position: 3
id: "zh-tw/utilities/cuid"
slug: "/zh-tw/docs/utilities/cuid"
title: "cuid 識別碼產生器"
description: "適用於分散式系統的抗碰撞、URL 安全唯一識別碼。"
locale: "zh-tw"
canonicalId: "utilities/cuid"
canonicalSha256: "7a3d8289f3574e9e"
---

# @omnitron-dev/cuid {#omnitron-dev-cuid}

```bash
pnpm add @omnitron-dev/cuid
```

快速、抗碰撞的唯一識別碼產生器。具備 URL 安全性、不透明性且無序，適用於需要無協調機制產生 ID 的分散式系統。

已針對 `packages/cuid/src/` 進行驗證。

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
- `isCuid(id)` — 低成本的有效性檢查（第一個字元為 `a-z`，其餘為 `[a-z0-9]`，長度為 2–32）。
- `createOptimizedCuid({ length?, fingerprint?, initialCount? })` — 回傳一個閉包函式，用於產生自訂長度 / 指紋 / 計數器種子的 ID。若產生的 ID 需要透過 `isCuid()` 驗證，請將 `length` 維持在 `2..32` 之間（超過 `32` 的值會超出 `isCuid()` 的最大長度限制）。

## 屬性 {#properties}

| 屬性 | 值 |
| ---- | -- |
| 長度 | 16 個字元（預設；可透過 `createOptimizedCuid` 設定） |
| 字元集 | `[a-z0-9]`（URL 安全、不分大小寫） |
| 時間種子 | 是 — 以 `Date.now()` 加上每個處理程序的計數器輸入雜湊，但輸出為 SHA3-512 摘要，**並非**字面上的時間前綴 |
| 抗碰撞性 | 由時間 + 每次呼叫鹽值（salt）+ 單調遞增計數器 + 每個處理程序指紋產生的雜湊 |
| 可預測性 | 否 — 經過加鹽處理的雜湊輸出 |
| 速度 | 在現代 CPU 上每秒約 3M 個 ID |

## 格式 {#format}

```text
k    3j7v0a8z4m1qp9x
↑    ↑
↑    SHA3-512 digest of (time + salt + counter + fingerprint), base36, sliced
random first letter (a–z)
```

第一個字元為隨機的 `a–z` 字母；其餘部分則是將時間戳記、每次呼叫的鹽值、單調遞增計數器與每個處理程序的指紋進行 SHA3-512 雜湊後，以 base36 編碼的摘要。其中**沒有**任何可反向解析出的字面時間或計數器子字串 — ID 完全是無序的。

## 何時使用 cuid {#when-to-use-cuid}

- **分散式主鍵** — 在用戶端產生後直接傳送至伺服器，無需跨節點協調來回通訊。
- **公開顯示的 ID** — 長度足以適合用於 URL，且足夠不透明，不會洩漏排序或資料規模資訊。
- **不透明且無需協調的識別碼** — 可在任何地方產生，無需集中式分配器，也不會洩漏資料列數量或插入順序。

## 何時不應使用 cuid {#when-not-to-use-cuid}

- **密碼學隨機性** — cuid 具備抗碰撞性，但並非密碼學安全隨機數。針對工作階段權杖（session token）或 API 金鑰，請使用 `crypto.randomBytes`。
- **依字典序按時間排序的金鑰** — 其輸出為加鹽雜湊值，而非可排序的時間前綴。依 cuid 排序並**不會**得到時間先後順序。若有此需求，請改用 snowflake 或 ULID 方案。
- **數值型 ID** — cuid 為字串型別。若需要整數主鍵，請使用類似 snowflake 的方案。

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

用戶端產生金鑰後，若遇到網路錯誤可使用相同金鑰重試 — 伺服器端會進行重複請求消除。

### 資料庫預設值 {#database-default}

```typescript
// Application-generated URL-safe string primary key (not built into titan-database)
await db.insertInto('share_links').values({
  id:    cuid(),
  email: 'ada@example.com',
}).execute();
```

`@omnitron-dev/titan-database` 並不相依於 `@omnitron-dev/cuid` — 其內建的資料庫 ID 輔助工具為 PostgreSQL 的 `UUID_V7_DEFAULT`（`uuid_v7()`），並搭配來自 `@omnitron-dev/titan/utils` 的 `generateUuidV7()`。當您需要簡短且 URL 安全的字串識別碼時，請在應用程式程式碼中明確產生 `cuid()` 值。

## 效能 {#performance}

| 情境 | 吞吐量 |
| ---- | ------ |
| 單執行緒現代 CPU | 每秒約 3M 個 ID |
| 熱迴圈內（無 I/O） | 每秒約 5M+ 個 ID |
| 跨處理程序（每個處理程序計數器各自重設） | 線性擴展，無鎖定競爭 |

從呼叫端看來，此產生器是無狀態的 — 多次呼叫之間不會產生鎖定競爭。

## 堆疊中的使用位置 {#where-its-used-in-the-stack}

- **`@omnitron-dev/netron-browser`** — 用戶端關聯與請求識別碼（該套件於 `v0.4.51` 中的內部使用者）。
- **應用程式程式碼** — URL 安全、便於人類分享的 ID（比 36 字元的 UUID 更短）。伺服器端的 Titan / Omnitron 套件在儲存資料列與內部 ID 時，會使用來自 `@omnitron-dev/titan/utils` 的 `generateUuidV7()` 或 `node:crypto` 的 UUID，而不相依於 `@omnitron-dev/cuid`。

## 延伸閱讀 {#see-also}

- [common](./common.md) — 同系列通用工具（述詞、Promise 等）
- [titan-database](../titan/modules/database.mdx) — 資料庫主鍵（使用 `UUID_V7_DEFAULT` / `generateUuidV7()`）
- [`crypto.randomUUID`](https://nodejs.org/api/crypto.html#cryptorandomuuidoptions) — 當僅有抗碰撞性不足時採用的密碼學替代方案
