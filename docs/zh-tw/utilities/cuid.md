---
sidebar_position: 3
id: "zh-tw/utilities/cuid"
slug: "/zh-tw/docs/utilities/cuid"
title: "cuid 唯一識別碼"
description: "適用於分散式系統的抗碰撞、URL 安全唯一識別碼。"
locale: "zh-tw"
canonicalId: "utilities/cuid"
canonicalSha256: "22b98ec642620ff1"
---

# @omnitron-dev/cuid {#omnitron-dev-cuid}

```bash
pnpm add @omnitron-dev/cuid
```

快速且抗碰撞的唯一識別碼產生器。具備 URL 安全性與單調可排序特性，適合需要無協調產生識別碼的分散式系統。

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
- `isCuid(id)` — 低成本的有效性檢查（首字元為 `a-z`，其餘為 `[a-z0-9]`，長度為 2–32）。
- `createOptimizedCuid({ length?, fingerprint?, initialCount? })` — 回傳一個閉包，用於產生自訂長度、指紋（fingerprint）或計數器種子的識別碼。

## 特性 {#properties}

| 特性 | 值 |
| ---- | -- |
| 長度 | 16 個字元（預設；可透過 `createOptimizedCuid` 設定） |
| 字元集 | `[a-z0-9]`（URL 安全、不分大小寫） |
| 時間種子 | 是 — 以 `Date.now()` 加上每個處理程序的計數器作為雜湊輸入，但輸出為 SHA3-512 摘要，**並非**字面上的時間前綴 |
| 抗碰撞 | 由時間 + 每次呼叫鹽值（salt）+ 單調計數器 + 每個處理程序指紋產生的雜湊 |
| 可預測性 | 否 — 經加鹽雜湊的輸出 |
| 速度 | 在現代 CPU 上約每秒 300 萬個識別碼 |

## 格式 {#format}

```text
k    3j7v0a8z4m1qp9x
↑    ↑
↑    SHA3-512 digest of (time + salt + counter + fingerprint), base36, sliced
random first letter (a–z)
```

第一個字元為隨機的 `a–z` 字母；其餘部分則是時間戳記、每次呼叫鹽值、單調計數器與每個處理程序指紋經 base36 編碼後的 SHA3-512 摘要。其中**不包含**可解析還原的字面時間或計數器子字串 — 可排序性僅為近似排序，而非字典序排序。

## 何時使用 cuid {#when-to-use-cuid}

- **分散式主鍵** — 在用戶端產生後直接傳送至伺服器，無需協調往返。
- **對外公開的識別碼** — 足夠簡短以適合用於 URL，且足夠不透明，不會洩漏順序或規模資訊。
- **不透明且無需協調的識別碼** — 可在任何地方產生，無需中央配置器，也不會洩漏資料列數量或插入順序。

## 何時不應使用 cuid {#when-not-to-use-cuid}

- **密碼學等級的隨機性** — cuid 具備抗碰撞性，但不具密碼學隨機性。若用於工作階段權杖（session token）或 API 金鑰，請使用 `crypto.randomBytes`。
- **依字典序按時間排序的鍵值** — 輸出為加鹽雜湊，而非可排序的時間前綴。依 cuid 排序並**不會**得到時間順序。若您需要此特性，請改用 snowflake 或 ULID 方案。
- **數值型識別碼** — cuid 為字串型別。若您需要整數主鍵，請使用類似 snowflake 的方案。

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

用戶端產生金鑰，並在發生網路錯誤時使用相同金鑰重試 — 伺服器端則負責去除重複請求。

### 資料庫預設值 {#database-default}

```typescript
// titan-database / Kysera repository
class UsersTable {
  id:        Generated<string>;   // defaults via cuid()
  email:     string;
  createdAt: Generated<Date>;
}
```

多數儲存庫（repository）會將 ID 欄位預設為 cuid；執行插入操作時幾乎不需要手動產生。

## 效能 {#performance}

| 情境 | 吞吐量 |
| ---- | ------ |
| 單執行緒現代 CPU | 約每秒 300 萬個識別碼 |
| 熱迴圈內（無 I/O） | 約每秒 500 萬個以上識別碼 |
| 跨處理程序（每個處理程序獨立計數器重設） | 線性擴展，無鎖競爭 |

從呼叫端的角度來看，此產生器為無狀態設計 — 多次呼叫之間不會發生鎖競爭。

## 技術堆疊中的應用位置 {#where-its-used-in-the-stack}

- **`titan-database`** — 作為儲存庫主鍵的預設值。
- **Omnitron** — 內部請求識別碼、處理程序識別碼、執行識別碼。
- **`titan-pm`** — 工作者集區（worker pool）識別碼。
- **`titan-events`** — 訊息識別碼。

## 延伸閱讀 {#see-also}

- [common](./common.md) — 同系列公用工具（述詞、Promise 等）
- [titan-database](../titan/modules/database.mdx) — cuid 的主要使用情境
- [`crypto.randomUUID`](https://nodejs.org/api/crypto.html#cryptorandomuuidoptions) — 當僅具備抗碰撞性不足時可使用的密碼學替代方案
