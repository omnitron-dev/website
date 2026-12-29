---
sidebar_position: 4
id: "zh/testing/cross-runtime"
slug: "/zh/docs/testing/cross-runtime"
title: "跨运行时测试"
description: "同一份测试源码，无需修改即可在 Node、Bun 和 Deno 上运行。"
locale: "zh"
canonicalId: "testing/cross-runtime"
canonicalSha256: "e9d61808011cf27d"
---

# 跨运行时测试 {#cross-runtime-testing}

平台的工具包（`common`、`cuid`、`eventemitter`、`msgpack`）以及 Titan 本身均面向三个运行时：

| 运行时 | 测试运行器 |
| ------- | ----------- |
| Node 22+ | Vitest |
| Bun 1.x | `bun test`（兼容 Vitest） |
| Deno 2.x | `Deno.test` |

当通过 `@omnitron-dev/testing` 的运行时适配器编写时，同一份测试源码即可在这三个运行时中直接运行。

## 为何要这样做 {#why-bother}

| 原因 | 适用场景 |
| --- | ---- |
| **捕获 TS 特性中的运行时差异**（装饰器、顶层 await、ESM 解析） | 库作者 |
| **验证 Bun 特有的性能路径**，避免仅适用于 Node 的假设 | 性能敏感型代码 |
| **在 Deno 的权限模型下运行**，暴露隐式的文件或网络访问 | 安全敏感型代码 |

对于应用代码（例如仅在 Node 上运行的 Titan 应用），单一运行时就足够了。而对于被这三个运行时共同消费的**库**来说，跨运行时测试层就是一道安全网。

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

`RUNTIME` 的取值为 `'node' | 'bun' | 'deno'` 之一 —— 适用于少数与运行时相关的断言：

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

在 CI 中同时运行这三者：

```yaml
# .github/workflows/test.yml
matrix:
  include:
    - { runtime: 'node', cmd: 'vitest run' }
    - { runtime: 'bun',  cmd: 'bun test' }
    - { runtime: 'deno', cmd: 'deno test --allow-all' }
```

在这三个运行时上都能通过的测试才是可移植的。

## 常见陷阱 {#common-pitfalls}

### ESM 解析 {#esm-resolution}

Node、Bun 和 Deno 都支持 ESM，但存在细微差异：

| 特性 | Node | Bun | Deno |
| ------- | :--: | :-: | :--: |
| `node:` 前缀 | 必需 | 可选 | 必需 |
| `npm:` 前缀 | 不适用 | 不适用 | npm 包必需 |
| 直接运行 TypeScript | 需启用标志 | 支持 | 支持 |
| 顶层 await | 支持 | 支持 | 支持 |

对于内置模块，请始终使用带 `node:` 前缀的导入：

```typescript
import path from 'node:path';        // ✓ all three
import { readFile } from 'node:fs/promises';
```

避免使用裸 `'path'` 导入 —— 它在 Node 和 Bun 上能工作，但在 Deno 上会失败。

### 文件系统访问 {#file-system-access}

Deno 需要显式指定 `--allow-read` / `--allow-write`。涉及文件系统的测试需要：

```bash
deno test --allow-read --allow-write test/...
```

或者限定作用域：

```bash
deno test --allow-read=./fixtures --allow-write=./tmp
```

Node 和 Bun 没有对应的权限限制 —— 它们默认始终允许访问。

### 进程与环境 {#process--environment}

```typescript
// Works on all three (when env access is allowed):
import { env } from 'node:process';

env.NODE_ENV;                // string | undefined
env.NODE_ENV ??= 'test';     // assignment works
```

Deno 读取 `process.env` 时需要 `--allow-env`。

### Performance API {#performance-apis}

`performance.now()` 在三个运行时中均可用；而 `process.hrtime` 仅限 Node。请使用 `performance` 进行跨运行时计时：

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

Web Crypto 是通用的标准方案。

## 条件跳过 {#conditional-skips}

Deno 运行时适配器导出的 `t.test` 是一个不带 `.skip` 或 `.skipIf` 方法的普通函数。为了使测试套件在 Node、Bun 和 Deno 之间保持可移植性，请在注册测试之前或在测试体内部使用 `RUNTIME` 来守卫特定于运行时的测试：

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

在注释中说明排除某个运行时的**原因**。没有解释的跳过测试会逐渐失修腐化。

## 套件级配置 {#suite-level-configuration}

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

请对比百分位数，而不是单次运行结果或平均值：一次调度延迟就会拉偏平均值，却不会影响中位数；在有负载的机器上，这决定了你是在测量代码性能还是在测量宿主机负载。在三个运行时上都运行一次并做对比 —— Bun 通常在纯 JS 计算上胜出；Node 在生态成熟度上胜出；Deno 在启动时间上胜出。

## 平台自身的应用场景 {#where-the-platform-itself-uses-this}

工具包（`common`、`cuid`、`eventemitter`、`msgpack`）会在 CI 矩阵中通过 `test/*.spec.ts`（以及 `common` 和 `eventemitter` 中的 `test/runtime/{bun,deno}-all.test.ts`）运行跨运行时测试套件。

Titan 和 Omnitron 仅面向 Node（Bun 和 Deno 可用于其运行时环境；但守护进程假定使用 Node 的 `child_process` 模型）。

## 最佳实践 {#best-practices}

- 对于库包，**默认采用跨运行时测试**。
- 对于应用代码，**仅面向 Node**，除非应用明确需要支持 Bun/Deno。
- 在任何地方都为内置模块**使用 `node:` 前缀**。
- 当同时存在 Web 标准与 Node 专有 API 时，**优先选择 Web 标准**（Web Crypto、`fetch`、`performance`、`URL`）。
- 使用 `// skipIf bun: reason` **记录跳过原因**。

## 反模式 {#anti-patterns}

- 在本应可移植的测试中使用 **`process.platform === 'darwin'`** 检查。应将平台特定逻辑下沉到被测模块中，然后以通用方式断言行为。
- 在跨运行时测试中**使用仅限 Bun 的 API** 却不加跳过守卫 —— 这会导致在 Node 上出现隐蔽失败。
- **使用 `__dirname` / `__filename`。** 请替换为 `fileURLToPath(import.meta.url)`。

## 另请参阅 {#see-also}

- [测试概述](./index.md)
- [测试包](./testing-package.md) —— 适配器 API
- [Bun 文档](https://bun.sh/docs/cli/test)
- [Deno 测试文档](https://docs.deno.com/runtime/manual/basics/testing/)
