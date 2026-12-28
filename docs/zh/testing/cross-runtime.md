---
sidebar_position: 4
id: "zh/testing/cross-runtime"
slug: "/zh/docs/testing/cross-runtime"
title: "跨运行时测试"
description: "一份测试源码无需修改即可在 Node、Bun 和 Deno 上运行。"
locale: "zh"
canonicalId: "testing/cross-runtime"
canonicalSha256: "a08cee54f578b2a4"
---

# 跨运行时测试 {#cross-runtime-testing}

平台的工具包（`common`、`cuid`、`eventemitter`、`msgpack`）以及 Titan 本身面向三个运行时：

| 运行时 | 测试运行器 |
| ------- | ----------- |
| Node 22+ | Vitest |
| Bun 1.x | `bun test`（兼容 Vitest） |
| Deno 2.x | `Deno.test` |

通过 `@omnitron-dev/testing` 的运行时适配器编写时，同一份测试源码可在全部三个运行时中运行。

## 为什么需要跨运行时测试 {#why-bother}

| 原因 | 适用场景 |
| --- | ---- |
| **捕获运行时差异**：发现在 TS 特性（装饰器、顶层 await、ESM 模块解析）上的差异 | 类库作者 |
| **验证 Bun 专属性能路径**：避免隐含仅限 Node 的假设 | 性能敏感型代码 |
| **在 Deno 权限模型下运行**：暴露隐式的文件/网络访问行为 | 安全敏感型代码 |

对于应用代码（例如仅在 Node 上运行的 Titan 应用），单运行时就足够了。对于被全部三个运行时使用的**类库**而言，跨运行时测试层是重要的安全保障。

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

`RUNTIME` 的值为 `'node' | 'bun' | 'deno'` 之一——在少数需要针对特定运行时进行断言时非常有用：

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

在 CI 中同时运行这三个命令：

```yaml
# .github/workflows/test.yml
matrix:
  include:
    - { runtime: 'node', cmd: 'vitest run' }
    - { runtime: 'bun',  cmd: 'bun test' }
    - { runtime: 'deno', cmd: 'deno test --allow-all' }
```

在三个运行时上都能通过的测试才具备可移植性。

## 常见陷阱 {#common-pitfalls}

### ESM 解析 {#esm-resolution}

Node + Bun + Deno 都支持 ESM，但在细节上存在差异：

| 特性 | Node | Bun | Deno |
| ------- | :--: | :-: | :--: |
| `node:` 前缀 | 必需 | 可选 | 必需 |
| `npm:` 前缀 | 不适用 | 不适用 | 引入 npm 时必需 |
| 直接运行 TypeScript | 需启用标志 | 支持 | 支持 |
| 顶层 await | 支持 | 支持 | 支持 |

引入内置模块时请坚持使用带 `node:` 前缀的导入：

```typescript
import path from 'node:path';        // ✓ all three
import { readFile } from 'node:fs/promises';
```

避免使用不带前缀的 `'path'`——它在 Node 和 Bun 上可以工作，但在 Deno 上会失败。

### 文件系统访问 {#file-system-access}

Deno 需要显式指定 `--allow-read` / `--allow-write`。涉及文件系统操作的测试需要：

```bash
deno test --allow-read --allow-write test/...
```

或者限定作用域：

```bash
deno test --allow-read=./fixtures --allow-write=./tmp
```

Node 和 Bun 没有对应的权限机制——它们默认始终允许。

### 进程与环境变量 {#process--environment}

```typescript
// Works on all three (when env access is allowed):
import { env } from 'node:process';

env.NODE_ENV;                // string | undefined
env.NODE_ENV ??= 'test';     // assignment works
```

Deno 读取 `process.env` 需要 `--allow-env`。

### 性能 API {#performance-apis}

`performance.now()` 在三个运行时中均可使用；`process.hrtime` 仅限 Node。跨运行时计时请使用 `performance`：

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

Web Crypto 是通用的标准方案。

## 条件跳过 {#conditional-skips}

Deno 运行时适配器导出的 `t.test` 是一个普通函数，不带 `.skip` 或 `.skipIf` 方法。为了让测试套件在 Node、Bun 和 Deno 之间保持可移植性，请在注册测试之前或测试函数体内使用 `RUNTIME` 对特定运行时的测试进行条件判断：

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

请在注释中说明**为什么**排除某个运行时。没有说明的跳过逻辑日后会逐渐失效。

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

请对比百分位数，而不是单次运行结果或平均值：一次调度延迟就会拉偏平均值，却不会影响中位数；在有负载的机器上，这就是衡量代码本身与衡量宿主机状态的区别。在全部三个运行时上运行并对比——Bun 通常在纯 JS 计算上占优；Node 在生态成熟度上占优；Deno 在启动时间上占优。

## 平台自身的应用场景 {#where-the-platform-itself-uses-this}

各个工具包（`common`、`cuid`、`eventemitter`、`msgpack`）都配有跨运行时测试套件——`test/cross/*.test.ts` 文件会在三个 CI 矩阵上运行。

Titan 和 Omnitron 仅面向 Node（其运行时代码可在 Bun 和 Deno 上运行；守护进程依赖 Node 的 `child_process` 模型）。

## 最佳实践 {#best-practices}

- 类库包**默认采用跨运行时**测试。
- 除非应用明确面向 Bun/Deno，否则应用代码**仅面向 Node**。
- 在所有地方引入内置模块时**统一使用 `node:` 前缀**。
- 当两者同时存在时，**优先使用 Web 标准**（Web Crypto、`fetch`、`performance`、`URL`），而非 Node 专属 API。
- 使用 `// skipIf bun: reason` 格式**记录跳过原因**。

## 反模式 {#anti-patterns}

- 在应当具备可移植性的测试中检查 **`process.platform === 'darwin'`**。请将平台特定逻辑下沉到被测模块中，然后在测试中以通用方式断言其行为。
- 在跨运行时测试中**使用 Bun 专属 API** 却未加跳过条件判断——这会在 Node 上造成隐蔽失败。
- **`__dirname` / `__filename`。** 请替换为 `fileURLToPath(import.meta.url)`。

## 另请参阅 {#see-also}

- [测试概览](./index.md)
- [测试包](./testing-package.md) — 适配器 API
- [Bun 文档](https://bun.sh/docs/cli/test)
- [Deno 测试文档](https://docs.deno.com/runtime/manual/basics/testing/)
