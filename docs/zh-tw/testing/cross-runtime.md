---
sidebar_position: 4
id: "zh-tw/testing/cross-runtime"
slug: "/zh-tw/docs/testing/cross-runtime"
title: "跨執行時期測試"
description: "一份測試原始碼，不經修改即可在 Node、Bun 與 Deno 上執行。"
locale: "zh-tw"
canonicalId: "testing/cross-runtime"
canonicalSha256: "a34142c0fc47c430"
---

# 跨執行時期測試 {#cross-runtime-testing}

平台的公用套件（`common`、`cuid`、`eventemitter`、`msgpack`）以及 Titan 本身以三種執行時期為目標：

| 執行時期 | 測試執行器 |
| ------- | ----------- |
| Node 22+ | Vitest |
| Bun 1.x | `bun test`（與 vitest 相容） |
| Deno 2.x | `Deno.test` |

透過 `@omnitron-dev/testing` 的執行時期配接器撰寫時，同一份測試原始碼即可在這三種環境中執行。

## 為何需要這樣做 {#why-bother}

| 原因 | 適用情境 |
| --- | ---- |
| **捕捉執行時期差異**：在 TS 功能（裝飾器、頂層 await、ESM 解析）上的表現不同 | 程式庫作者 |
| **驗證 Bun 專屬的效能路徑**：不依賴僅限 Node 的假設 | 效能關鍵程式碼 |
| **在 Deno 的權限模型上執行**：揭露隱含的檔案或網路存取 | 安全關鍵程式碼 |

對於應用程式程式碼（例如僅在 Node 上執行的 Titan 應用程式），單一執行時期就已足夠。但對於同時供這三種環境使用的**程式庫**而言，跨執行時期測試層則是不可或缺的安全網。

## 配接器 {#the-adapter}

```typescript
import { loadRuntimeAdapter, RUNTIME } from '@omnitron-dev/testing';

const t = await loadRuntimeAdapter();   // resolves to the right runtime's test() + expect()

t.test('basics', () => {
  t.expect(1 + 1).toBe(2);
});

t.test('async', async () => {
  const result = await Promise.resolve(42);
  t.expect(result).toBe(42);
});

t.test('isolation', () => {
  // Each test gets fresh state — same semantics across runtimes
});

t.describe('grouped', () => {
  t.beforeEach(() => { /* ... */ });
  t.test('child', () => { /* ... */ });
});
```

`RUNTIME` 的值為 `'node' | 'bun' | 'deno'` 之一，適用於少數針對特定執行時期的斷言：

```typescript
import { RUNTIME } from '@omnitron-dev/testing';

t.test('uses correct platform API', () => {
  if (RUNTIME === 'bun') {
    t.expect(Bun.version).toBeDefined();
  } else if (RUNTIME === 'node') {
    t.expect(process.versions.node).toBeDefined();
  }
});
```

## 執行測試套件 {#running-the-suite}

同一個檔案，三種指令：

```bash
# Node + Vitest:
vitest run test/cross.test.ts

# Bun:
bun test test/cross.test.ts

# Deno:
deno test --allow-read --allow-write --allow-env test/cross.test.ts
```

在 CI 中，同時執行這三者：

```yaml
# .github/workflows/test.yml
matrix:
  include:
    - { runtime: 'node', cmd: 'vitest run' }
    - { runtime: 'bun',  cmd: 'bun test' }
    - { runtime: 'deno', cmd: 'deno test --allow-all' }
```

在三種環境都能通過的測試，就具備可攜性。

## 常見陷阱 {#common-pitfalls}

### ESM 解析 {#esm-resolution}

Node、Bun 與 Deno 皆支援 ESM，但存在細微差異：

| 功能 | Node | Bun | Deno |
| ------- | :--: | :-: | :--: |
| `node:` 前綴 | 必要 | 選用 | 必要 |
| `npm:` 前綴 | 不適用 | 不適用 | npm 套件必要 |
| 直接執行 TypeScript | 需加旗標 | 是 | 是 |
| 頂層 await | 是 | 是 | 是 |

匯入內建模組時，請一律加上 `node:` 前綴：

```typescript
import path from 'node:path';        // ✓ all three
import { readFile } from 'node:fs/promises';
```

避免使用不帶前綴的 `'path'`——它在 Node 與 Bun 上可行，但在 Deno 上會失敗。

### 檔案系統存取 {#file-system-access}

Deno 需要明確指定 `--allow-read` / `--allow-write`。會存取檔案系統的測試需要：

```bash
deno test --allow-read --allow-write test/...
```

或指定範圍：

```bash
deno test --allow-read=./fixtures --allow-write=./tmp
```

Node 與 Bun 沒有對應的權限限制——它們預設一律允許存取。

### 處理程序與環境變數 {#process--environment}

```typescript
// Works on all three (when env access is allowed):
import { env } from 'node:process';

env.NODE_ENV;                // string | undefined
env.NODE_ENV ??= 'test';     // assignment works
```

Deno 需要 `--allow-env` 才能讀取 `process.env`。

### 效能 API {#performance-apis}

`performance.now()` 在三者上皆可運作；`process.hrtime` 僅限 Node 使用。跨執行時期計時請使用 `performance`：

```typescript
const start = performance.now();
await work();
const elapsed = performance.now() - start;
```

### 加密 API {#crypto}

```typescript
import { randomUUID } from 'node:crypto';     // ✓ all three
crypto.randomUUID();                            // also ✓ — global Web Crypto
```

Web Crypto 是通用的標準方案。

## 條件式略過 {#conditional-skips}

當某項測試確實無法在特定執行時期執行時：

```typescript
import { RUNTIME } from '@omnitron-dev/testing';

t.test.skipIf(RUNTIME === 'deno')('uses Node-only API', () => {
  // ... Node-specific test
});
```

或者：

```typescript
if (RUNTIME !== 'bun') t.test.skip('Bun-only feature', ...);
```

請在註解中說明**原因**。缺乏說明的略過項目久了會變成技術債。

## 測試套件層級設定 {#suite-level-configuration}

### Vitest {#vitest}

```typescript
// vitest.config.ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include:     ['**/*.test.ts'],
    pool:        'forks',
  },
});
```

### Bun {#bun}

```toml
# bunfig.toml
[test]
preload = ["./test/setup.ts"]
timeout = 10000
```

### Deno {#deno}

```jsonc
// deno.json
{
  "test": {
    "include": ["**/*.test.ts"]
  }
}
```

## 跨執行時期基準測試 {#benchmarks-across-runtimes}

```typescript
import { PerfTimer } from '@omnitron-dev/testing/performance';
import { RUNTIME } from '@omnitron-dev/testing';

const timer = new PerfTimer();

for (let i = 0; i < 10_000; i++) {
  timer.mark('v1:start');
  parseV1(input);
  timer.mark('v1:end');
  timer.measure('v1', 'v1:start', 'v1:end');

  timer.mark('v2:start');
  parseV2(input);
  timer.mark('v2:end');
  timer.measure('v2', 'v2:start', 'v2:end');
}

console.log(RUNTIME, {
  v1: timer.getPercentile('v1', 50),
  v2: timer.getPercentile('v2', 50),
});
```

請比較百分位數，而非單次執行結果或平均值：一次排程延遲就會拉偏平均值，卻不會影響中位數；在有負載的機器上，這正是「量測程式碼」與「量測主機狀態」之間的差別。同時在三種執行時期上跑基準測試並比較——Bun 通常在純 JS 運算勝出；Node 在生態系成熟度佔優；Deno 則在啟動時間表現最佳。

## 平台本身的使用情境 {#where-the-platform-itself-uses-this}

公用套件（`common`、`cuid`、`eventemitter`、`msgpack`）皆設有跨執行時期測試套件——`test/cross/*.test.ts` 檔案會在所有三個 CI 矩陣上執行。

Titan 與 Omnitron 僅以 Node 為目標環境（雖然執行時期層面可於 Bun 與 Deno 運作，但守護程式假設採用 Node 的 child_process 模型）。

## 最佳實踐 {#best-practices}

- 程式庫套件**預設採用跨執行時期測試**。
- 除非應用程式明確以 Bun 或 Deno 為目標，否則應用程式程式碼**僅針對 Node 測試即可**。
- 所有內建模組**一律使用 `node:` 前綴**。
- 當兩者皆存在時，**優先採用 Web 標準**（Web Crypto、`fetch`、`performance`、`URL`），而非 Node 專屬 API。
- 使用 `// skipIf bun: reason` **記錄略過原因**。

## 反模式 {#anti-patterns}

- 在應具備可攜性的測試中檢查 **`process.platform === 'darwin'`**。請將平台專屬邏輯下推至受測模組中，再以通用方式斷言其行為。
- 在跨執行時期測試中**未加略過保護就使用 Bun 專屬 API**——這會在 Node 上造成隱藏的失敗。
- **使用 `__dirname` / `__filename`。**請改用 `fileURLToPath(import.meta.url)`。

## 延伸閱讀 {#see-also}

- [測試概覽](./index.md)
- [Testing 套件](./testing-package.md) — 配接器 API
- [Bun 文件](https://bun.sh/docs/cli/test)
- [Deno 測試文件](https://docs.deno.com/runtime/manual/basics/testing/)
