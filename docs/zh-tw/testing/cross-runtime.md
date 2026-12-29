---
sidebar_position: 4
id: "zh-tw/testing/cross-runtime"
slug: "/zh-tw/docs/testing/cross-runtime"
title: "跨執行時期測試"
description: "單一測試原始碼不經修改即可在 Node、Bun 與 Deno 上執行。"
locale: "zh-tw"
canonicalId: "testing/cross-runtime"
canonicalSha256: "e9d61808011cf27d"
---

# 跨執行時期測試 {#cross-runtime-testing}

平台的核心公用程式套件（`common`、`cuid`、`eventemitter`、`msgpack`）以及 Titan 本身皆以三種執行時期為目標：

| 執行時期 | 測試執行器 |
| ------- | ----------- |
| Node 22+ | Vitest |
| Bun 1.x | `bun test`（與 Vitest 相容） |
| Deno 2.x | `Deno.test` |

只要透過 `@omnitron-dev/testing` 的執行時期配接器撰寫，同一份測試原始碼就能在這三者中執行。

## 為何需要跨執行時期測試 {#why-bother}

| 原因 | 適用對象／時機 |
| --- | ---- |
| **捕捉 TS 功能的執行時期差異**（裝飾器、頂層 await、ESM 解析） | 函式庫作者 |
| **驗證 Bun 專屬的效能路徑**，不依賴僅限 Node 的假設 | 效能關鍵程式碼 |
| **在 Deno 的權限模型上執行**，以揭露隱含的檔案／網路存取 | 安全性關鍵程式碼 |

對於應用程式程式碼（例如僅在 Node 上執行的 Titan 應用程式），單一執行時期即可。對於由這三種執行時期共同使用的**函式庫**而言，跨執行時期測試層就是安全網。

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

`RUNTIME` 的值為 `'node' | 'bun' | 'deno'` 之一 — 適用於少數針對特定執行時期的斷言：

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

同一份檔案，三種指令：

```bash
# Node + Vitest:
vitest run test/cross.test.ts

# Bun:
bun test test/cross.test.ts

# Deno:
deno test --allow-read --allow-write --allow-env test/cross.test.ts
```

在 CI 中，三者皆須執行：

```yaml
# .github/workflows/test.yml
matrix:
  include:
    - { runtime: 'node', cmd: 'vitest run' }
    - { runtime: 'bun',  cmd: 'bun test' }
    - { runtime: 'deno', cmd: 'deno test --allow-all' }
```

能在這三者上都通過的測試即具備可攜性。

## 常見陷阱 {#common-pitfalls}

### ESM 解析 {#esm-resolution}

Node、Bun 與 Deno 皆支援 ESM，但存在細微差異：

| 功能 | Node | Bun | Deno |
| ------- | :--: | :-: | :--: |
| `node:` 前綴 | 必要 | 選用 | 必要 |
| `npm:` 前綴 | 不適用 | 不適用 | npm 套件必要 |
| 直接支援 TypeScript | 需旗標 | 支援 | 支援 |
| 頂層 await | 支援 | 支援 | 支援 |

內建模組請一律使用 `node:` 前綴匯入：

```typescript
import path from 'node:path';        // ✓ all three
import { readFile } from 'node:fs/promises';
```

避免使用裸 `'path'` — 這在 Node 與 Bun 上可運作，但在 Deno 上會失敗。

### 檔案系統存取 {#file-system-access}

Deno 需要明確指定 `--allow-read` / `--allow-write`。存取檔案系統的測試需要：

```bash
deno test --allow-read --allow-write test/...
```

或限縮範圍：

```bash
deno test --allow-read=./fixtures --allow-write=./tmp
```

Node 與 Bun 沒有對應機制 — 它們預設一律允許。

### 處理程序 / 環境變數 {#process--environment}

```typescript
// Works on all three (when env access is allowed):
import { env } from 'node:process';

env.NODE_ENV;                // string | undefined
env.NODE_ENV ??= 'test';     // assignment works
```

Deno 需要 `--allow-env` 才能讀取 `process.env`。

### 效能 API {#performance-apis}

`performance.now()` 在三者皆可使用；`process.hrtime` 僅限 Node。跨執行時期計時請使用 `performance`：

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

Web Crypto 是通用的途徑。

## 條件式跳過 {#conditional-skips}

Deno 執行時期配接器匯出的 `t.test` 是一般函式，不具備 `.skip` 或 `.skipIf` 方法。為了讓測試套件在 Node、Bun 與 Deno 之間保持可攜性，請在註冊測試前或測試主體內部使用 `RUNTIME` 保護特定執行時期的測試：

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

請在註解中說明排除某個執行時期的**原因**。沒有說明的跳過測試久而久之會失去維護意義。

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

請比較百分位數，而非單次執行或平均值：單一次排程延遲就會拉動平均值，卻不會影響中位數；在負載較高的機器上，這就是「測量程式碼本身」與「測量主機狀態」之間的差別。在三種執行時期上都執行並進行比較 — Bun 通常在純 JS 運算上勝出；Node 在生態系成熟度上勝出；Deno 則在啟動時間上勝出。

## 平台本身使用此機制的位置 {#where-the-platform-itself-uses-this}

公用程式套件（`common`、`cuid`、`eventemitter`、`msgpack`）會在 CI 矩陣中透過 `test/*.spec.ts`（以及 `common` 與 `eventemitter` 中的 `test/runtime/{bun,deno}-all.test.ts`）執行跨執行時期測試套件。

Titan 與 Omnitron 僅以 Node 為目標（Bun 與 Deno 雖可執行其執行時期，但背景服務假設了 Node 的 child_process 模型）。

## 最佳實踐 {#best-practices}

- **函式庫套件預設採用跨執行時期**。
- **應用程式程式碼僅針對 Node**，除非應用程式明確以 Bun/Deno 為目標。
- **內建模組處處使用 `node:` 前綴**。
- **優先採用 Web 標準**（Web Crypto、`fetch`、`performance`、`URL`），當兩者皆存在時取代 Node 專屬 API。
- **為跳過的測試加上文件說明**，格式為 `// skipIf bun: reason`。

## 反模式 {#anti-patterns}

- **在應具備可攜性的測試中檢查 `process.platform === 'darwin'`**。請將平台專屬邏輯下推至受測模組，再以通用方式斷言其行為。
- **在跨執行時期測試中使用僅限 Bun 的 API** 卻未加上跳過防護 — 這會在 Node 上造成隱藏的失敗。
- **`__dirname` / `__filename`。** 請改用 `fileURLToPath(import.meta.url)`。

## 延伸閱讀 {#see-also}

- [測試概覽](./index.md)
- [Testing 套件](./testing-package.md) — 配接器 API
- [Bun 文件](https://bun.sh/docs/cli/test)
- [Deno 測試文件](https://docs.deno.com/runtime/manual/basics/testing/)
