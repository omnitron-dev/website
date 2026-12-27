---
sidebar_position: 4
id: "zh/testing/cross-runtime"
slug: "/zh/docs/testing/cross-runtime"
title: "跨运行时测试"
description: "同一份测试源码无需修改即可在 Node、Bun 和 Deno 上运行。"
locale: "zh"
canonicalId: "testing/cross-runtime"
canonicalSha256: "a34142c0fc47c430"
---

# 跨运行时测试 {#cross-runtime-testing}

平台的工具包（`common`、`cuid`、`eventemitter`、`msgpack`）以及 Titan 本身面向三种运行时：

| 运行时 | 测试运行器 |
| ------- | ----------- |
| Node 22+ | Vitest |
| Bun 1.x | `bun test`（兼容 vitest） |
| Deno 2.x | `Deno.test` |

通过 `@omnitron-dev/testing` 的运行时适配器编写时，同一份测试源码可以在这三者中运行。

## 为何要这样做 {#why-bother}

| 原因 | 适用场景 |
| --- | ---- |
| **捕获 TS 特性上的运行时差异**（装饰器、顶层 await、ESM 解析） | 库作者 |
| **验证 Bun 专属性能路径**，避免仅针对 Node 的假设 | 对性能敏感的代码 |
| **在 Deno 的权限模型上运行**，暴露隐式的文件/网络访问 | 对安全性敏感的代码 |

对于应用代码（仅在 Node 上运行的 Titan 应用），单一运行时就足够了。对于被这三者共同使用的**库**而言，跨运行时测试层是安全保障。

## 适配器 {#the-adapter}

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

`RUNTIME` 为 `'node' | 'bun' | 'deno'` 之一——适用于极少数与运行时相关的断言：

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

## 运行测试套件 {#running-the-suite}

同一个文件，三条命令：

```bash
# Node + Vitest:
vitest run test/cross.test.ts

# Bun:
bun test test/cross.test.ts

# Deno:
deno test --allow-read --allow-write --allow-env test/cross.test.ts
```

在 CI 中，运行全部三项：

```yaml
# .github/workflows/test.yml
matrix:
  include:
    - { runtime: 'node', cmd: 'vitest run' }
    - { runtime: 'bun',  cmd: 'bun test' }
    - { runtime: 'deno', cmd: 'deno test --allow-all' }
```

在三者上都能通过的测试就是可移植的。

## 常见陷阱 {#common-pitfalls}

### ESM 解析 {#esm-resolution}

Node + Bun + Deno 都支持 ESM，但存在细微差异：

| 特性 | Node | Bun | Deno |
| ------- | :--: | :-: | :--: |
| `node:` 前缀 | 必需 | 可选 | 必需 |
| `npm:` 前缀 | 不适用 | 不适用 | 引入 npm 包时必需 |
| 直接运行 TypeScript | 需启用标志 | 支持 | 支持 |
| 顶层 await | 支持 | 支持 | 支持 |

对于内置模块，请坚持使用带 `node:` 前缀的导入：

```typescript
import path from 'node:path';        // ✓ all three
import { readFile } from 'node:fs/promises';
```

避免使用裸导入 `'path'`——它在 Node + Bun 上有效，但在 Deno 上会失败。

### 文件系统访问 {#file-system-access}

Deno 需要显式指定 `--allow-read` / `--allow-write`。涉及文件系统的测试需要：

```bash
deno test --allow-read --allow-write test/...
```

或限定作用域：

```bash
deno test --allow-read=./fixtures --allow-write=./tmp
```

Node + Bun 没有对应的机制——它们默认始终允许访问。

### 进程与环境 {#process--environment}

```typescript
// Works on all three (when env access is allowed):
import { env } from 'node:process';

env.NODE_ENV;                // string | undefined
env.NODE_ENV ??= 'test';     // assignment works
```

Deno 读取 `process.env` 时需要 `--allow-env`。

### 性能 API {#performance-apis}

`performance.now()` 在三者上均可用；`process.hrtime` 为 Node 专有。请使用 `performance` 进行跨运行时计时：

```typescript
const start = performance.now();
await work();
const elapsed = performance.now() - start;
```

### 加密 {#crypto}

```typescript
import { randomUUID } from 'node:crypto';     // ✓ all three
crypto.randomUUID();                            // also ✓ — global Web Crypto
```

Web Crypto 是通用方案。

## 条件跳过 {#conditional-skips}

当某个测试确实无法在特定运行时上运行时：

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

请在注释中说明**原因**。没有解释的跳过会逐渐失修。

## 套件级配置 {#suite-level-configuration}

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

## 跨运行时基准测试 {#benchmarks-across-runtimes}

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

请比较百分位数，而不是单次运行结果或平均值：一次调度延迟会拉高平均值，但不会改变中位数；在有负载的机器上，这就是测量代码本身与测量宿主机性能之间的区别。在三种运行时上全部运行并对比——Bun 通常在纯 JS 计算上胜出；Node 胜在生态成熟度；Deno 胜在启动时间。

## 平台自身在何处使用 {#where-the-platform-itself-uses-this}

工具包（`common`、`cuid`、`eventemitter`、`msgpack`）配有跨运行时测试套件——`test/cross/*.test.ts` 文件会在全部三个 CI 矩阵上运行。

Titan + Omnitron 仅面向 Node（Bun + Deno 可用于运行时；守护进程依赖 Node 的 child_process 模型）。

## 最佳实践 {#best-practices}

- 库包**默认采用跨运行时**。
- 应用代码**仅面向 Node**，除非应用明确以 Bun/Deno 为目标。
- 在所有地方对内置模块**使用 `node:` 前缀**。
- 当两者都存在时，**优先使用 Web 标准**（Web Crypto、`fetch`、`performance`、`URL`），而非 Node 专有 API。
- 使用 `// skipIf bun: reason` **记录跳过原因**。

## 反模式 {#anti-patterns}

- 在本应可移植的测试中进行 **`process.platform === 'darwin'`** 检查。将与平台相关的逻辑下推到被测模块中，然后在测试中以通用方式断言行为。
- **在跨运行时测试中使用 Bun 专有 API** 却不加跳过保护——这会在 Node 上引发隐蔽的失败。
- **`__dirname` / `__filename`。**请替换为 `fileURLToPath(import.meta.url)`。

## 另请参阅 {#see-also}

- [测试概览](./index.md)
- [Testing 包](./testing-package.md) — 适配器 API
- [Bun 文档](https://bun.sh/docs/cli/test)
- [Deno 测试文档](https://docs.deno.com/runtime/manual/basics/testing/)
