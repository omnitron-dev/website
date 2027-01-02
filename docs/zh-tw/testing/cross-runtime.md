---
sidebar_position: 4
id: "zh-tw/testing/cross-runtime"
slug: "/zh-tw/docs/testing/cross-runtime"
title: "跨執行時期測試"
description: "同一份測試程式碼無須修改，即可在 Node、Bun 與 Deno 上執行。"
locale: "zh-tw"
canonicalId: "testing/cross-runtime"
canonicalSha256: "4e18ae13042bf415"
---

# 跨執行時期測試 {#cross-runtime-testing}

核心公用程式套件（`common`、`eventemitter`、`msgpack`）與 Titan 本身皆支援多個執行時期（`common`、`eventemitter` 與 `titan` 支援 Node 22+、Bun 1.2+ 與 Deno 2.x；`msgpack` 支援 Vitest + Bun）：

| 執行時期 | 測試執行器 |
| ------- | ----------- |
| Node 22+ | Vitest |
| Bun 1.x | `bun test`（相容 Vitest） |
| Deno 2.x | `Deno.test` |

只要透過 `@omnitron-dev/testing` 的執行時期配接器撰寫，同一份測試原始碼即可在三者上執行。

## 為什麼要進行跨執行時期測試 {#why-bother}

| 原因 | 適用對象與情境 |
| --- | ---- |
| **及早發現 TS 功能的執行時期差異**（裝飾器、頂層 await、ESM 解析） | 函式庫作者 |
| **驗證 Bun 專屬的效能路徑**，不依賴僅限 Node 的假設 | 效能關鍵程式碼 |
| **在 Deno 的權限模型下執行**，揭露隱含的檔案或網路存取 | 安全性關鍵程式碼 |

對於應用程式程式碼（僅在 Node 上執行的 Titan 應用程式），支援單一執行時期即可。但對於同時供這三種環境使用的**函式庫**而言，跨執行時期測試層就是關鍵的安全網。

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

同一個檔案，三種執行指令：

```bash
# Node + Vitest:
vitest run test/cross.test.ts

# Bun:
bun test test/cross.test.ts

# Deno:
deno test --allow-read --allow-write --allow-env test/cross.test.ts
```

在 CI 中同時執行這三者：

```yaml
# .github/workflows/test.yml
matrix:
  include:
    - { runtime: 'node', cmd: 'vitest run' }
    - { runtime: 'bun',  cmd: 'bun test' }
    - { runtime: 'deno', cmd: 'deno test --allow-all' }
```

能在這三者上皆通過的測試即具備可攜性。

## 常見陷阱 {#common-pitfalls}

### ESM 解析 {#esm-resolution}

Node、Bun 與 Deno 皆支援 ESM，但在細節上略有差異：

| 功能 | Node | Bun | Deno |
| ------- | :--: | :-: | :--: |
| `node:` 前綴 | 必要 | 選用 | 必要 |
| `npm:` 前綴 | 不適用 | 不適用 | 引用 npm 套件時必要 |
| 直接執行 TypeScript | 需啟用旗標 | 支援 | 支援 |
| 頂層 await | 支援 | 支援 | 支援 |

匯入內建模組時，請一律加上 `node:` 前綴：

```typescript
import path from 'node:path';        // ✓ all three
import { readFile } from 'node:fs/promises';
```

請避免使用裸匯入 `'path'` —— 這在 Node 與 Bun 上可行，但在 Deno 上會失敗。

### 檔案系統存取 {#file-system-access}

Deno 需要明確授予 `--allow-read` / `--allow-write`。會存取檔案系統的測試需要：

```bash
deno test --allow-read --allow-write test/...
```

或限定存取範圍：

```bash
deno test --allow-read=./fixtures --allow-write=./tmp
```

Node 與 Bun 沒有對應的權限限制，預設皆允許存取。

### 程序與環境變數 {#process--environment}

```typescript
// Works on all three (when env access is allowed):
import { env } from 'node:process';

env.NODE_ENV;                // string | undefined
env.NODE_ENV ??= 'test';     // assignment works
```

在 Deno 中讀取 `process.env` 需要加上 `--allow-env`。

### 效能 API {#performance-apis}

`performance.now()` 在三者上皆可使用，而 `process.hrtime` 僅限於 Node。跨執行時期計時請使用 `performance`：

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

Web Crypto 是通用的標準作法。

## 條件式略過 {#conditional-skips}

Deno 執行時期配接器匯出的 `t.test` 是一般函式，不具備 `.skip` 或 `.skipIf` 方法。為了確保測試套件在 Node、Bun 與 Deno 之間的可攜性，請在註冊測試前或測試主體內使用 `RUNTIME` 進行條件判斷，以隔離特定執行時期的測試：

```typescript
import { RUNTIME } from '@omnitron-dev/testing';

// Portable across Node, Bun, and Deno:
if (RUNTIME !== 'deno') {
  t.test('uses Node/Bun-specific API', () => {
    // ... Node/Bun test
  });
}

if (RUNTIME === 'bun') {
  t.test('Bun-only feature', () => {
    // ... Bun-specific test
  });
}
```

請在註解中說明**為什麼**要排除某個執行時期。沒有說明原因的略過測試久了就會變成無人敢動的死碼。

## 套件層級設定 {#suite-level-configuration}

### Vitest {#vitest}

```typescript
// vitest.config.ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals:     true,             // required by `loadRuntimeAdapter()` on Node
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

請比較百分位數，而非單次執行結果或平均值：單一次排程延遲就會拉高平均值，卻不會影響中位數；在負載較高的機器上，這正是「量測程式碼效能」與「量測主機負載」之間的差別。在三種執行時期上都跑一遍並進行比較 —— Bun 通常在純 JS 運算表現最佳；Node 勝在生態系成熟度；Deno 則在啟動時間上領先。

## 平台本身的應用情況 {#where-the-platform-itself-uses-this}

在 `v0.4.48` 中，跨執行時期測試執行器位於 `common`（`test/runtime/{bun,deno}-all.test.ts`）、`eventemitter`（`test/runtime/bun-all.test.ts` 與 `test/runtime/deno.test.ts`）、`titan`（`test/runtime/{bun,deno}-all.test.ts`），以及 `msgpack`（使用 Vitest + `bun test`，無 Deno 測試套件）。

Titan 在 `engines` 中宣告支援 Node 22+ 與 Bun 1.2+（並具備 Bun 與 Deno 執行時期測試套件），而 Omnitron 背景服務（daemon）則僅限於 Node（它依賴 Node 的 `child_process` 與程序監控模型）。

## 最佳實務 {#best-practices}

- **函式庫套件預設採用跨執行時期支援**。
- 應用程式程式碼**僅支援 Node**，除非該應用程式明確以 Bun/Deno 為目標執行時期。
- 所有內建模組一律**使用 `node:` 前綴**。
- 當 Web 標準 API 與 Node 專屬 API 同時存在時，**優先採用 Web 標準**（Web Crypto、`fetch`、`performance`、`URL`）。
- 使用 `// skipIf bun: reason` **記錄略過原因**。

## 反模式 {#anti-patterns}

- 在應具備可攜性的測試中檢查 **`process.platform === 'darwin'`**。請將平台專屬邏輯下推至受測模組，並在測試中以通用方式進行斷言。
- 在跨執行時期測試中使用 **Bun 專屬 API** 卻未加上略過保護 —— 這會在 Node 上造成隱性失敗。
- **使用 `__dirname` / `__filename`。** 請改用 `fileURLToPath(import.meta.url)`。

## 延伸閱讀 {#see-also}

- [測試概覽](./index.md)
- [Testing 套件](./testing-package.md) —— 配接器 API
- [Bun 文件](https://bun.sh/docs/cli/test)
- [Deno 測試文件](https://docs.deno.com/runtime/manual/basics/testing/)
