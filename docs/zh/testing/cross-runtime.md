---
sidebar_position: 4
id: "zh/testing/cross-runtime"
slug: "/zh/docs/testing/cross-runtime"
title: "跨运行时测试"
description: "同一份测试源码无需修改即可在 Node、Bun 和 Deno 上运行。"
locale: "zh"
canonicalId: "testing/cross-runtime"
canonicalSha256: "3766303dcf63630a"
---

# 跨运行时测试 {#cross-runtime-testing}

核心工具包（`common`、`eventemitter`、`msgpack`）以及 Titan 本身支持多种运行时（`common`、`eventemitter` 和 `titan` 支持 Node 22+、Bun 1.2+ 和 Deno 2.x；`msgpack` 支持 Vitest + Bun）：

| 运行时 | 测试运行器 |
| ------- | ----------- |
| Node 22+ | Vitest |
| Bun 1.x | `bun test`（兼容 Vitest） |
| Deno 2.x | `Deno.test` |

通过 `@omnitron-dev/testing` 的运行时适配器编写的同一份测试源码，可以在这三种运行时中运行。

## 为何需要跨运行时测试 {#why-bother}

| 原因 | 适用场景 |
| --- | ---- |
| **捕获运行时差异**，例如 TS 特性（装饰器、顶层 await、ESM 解析）上的不一致 | 库作者 |
| **验证 Bun 特定的性能路径**，避免仅针对 Node 的假设 | 性能关键代码 |
| **在 Deno 的权限模型下运行**，暴露隐式的文件/网络访问 | 安全关键代码 |

对于应用代码（例如仅在 Node 上运行的 Titan 应用），单一运行时就足够了。而对于同时被这三种运行时使用的**库**而言，跨运行时测试层则是关键的安全保障。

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

`RUNTIME` 的取值为 `'node' | 'bun' | 'deno'` 之一 —— 适用于极少数针对特定运行时的断言：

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

同一份文件，三条命令：

```bash
# Node + Vitest:
vitest run test/cross.test.ts

# Bun:
bun test test/cross.test.ts

# Deno:
deno test --allow-read --allow-write --allow-env test/cross.test.ts
```

在 CI 中运行全部三项：

```yaml
# .github/workflows/test.yml
matrix:
  include:
    - { runtime: 'node', cmd: 'vitest run' }
    - { runtime: 'bun',  cmd: 'bun test' }
    - { runtime: 'deno', cmd: 'deno test --allow-all' }
```

在三种运行时中均能通过的测试即具有良好的可移植性。

## 常见陷阱 {#common-pitfalls}

### ESM 解析 {#esm-resolution}

Node、Bun 和 Deno 均支持 ESM，但在细节上存在差异：

| 特性 | Node | Bun | Deno |
| ------- | :--: | :-: | :--: |
| `node:` 前缀 | 必需 | 可选 | 必需 |
| `npm:` 前缀 | 不适用 | 不适用 | 引入 npm 包时必需 |
| 直接运行 TypeScript | 需启用标志 | 支持 | 支持 |
| 顶层 await | 支持 | 支持 | 支持 |

导入内置模块时，请统一使用带有 `node:` 前缀的写法：

```typescript
import path from 'node:path';        // ✓ all three
import { readFile } from 'node:fs/promises';
```

避免使用裸 `'path'` —— 它在 Node 和 Bun 上有效，但在 Deno 上会失败。

### 文件系统访问 {#file-system-access}

Deno 需要显式指定 `--allow-read` / `--allow-write`。涉及文件系统操作的测试需要：

```bash
deno test --allow-read --allow-write test/...
```

或限制作用域：

```bash
deno test --allow-read=./fixtures --allow-write=./tmp
```

Node 和 Bun 没有等效选项 —— 它们默认始终允许访问。

### 进程 / 环境变量 {#process--environment}

```typescript
// Works on all three (when env access is allowed):
import { env } from 'node:process';

env.NODE_ENV;                // string | undefined
env.NODE_ENV ??= 'test';     // assignment works
```

Deno 读取 `process.env` 时需要 `--allow-env`。

### 性能 API {#performance-apis}

`performance.now()` 在三种运行时中均可使用；而 `process.hrtime` 仅限于 Node。跨运行时计时请使用 `performance`：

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

Web Crypto 是跨运行时的通用方案。

## 条件跳过 {#conditional-skips}

Deno 运行时适配器导出的 `t.test` 是一个普通函数，不具备 `.skip` 或 `.skipIf` 方法。为了保证测试套件在 Node、Bun 和 Deno 之间的可移植性，请在注册测试前或测试体内部使用 `RUNTIME` 来保护特定于运行时的测试：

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

请在注释中说明排除某运行时的**原因**。缺少解释的跳过逻辑久而久之会失去意义。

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

请对比百分位数，而不是单次运行结果或平均值：一次调度延迟就会拉高平均值，却不会影响中位数；在有负载的机器上，这就是衡量代码本身与衡量宿主机之间的区别。运行全部三种运行时并进行对比 —— 通常 Bun 在纯 JS 运算上占优；Node 在生态成熟度上占优；Deno 在启动时间上占优。

## 平台自身的应用位置 {#where-the-platform-itself-uses-this}

在 `v0.4.51` 中，跨运行时测试运行器位于 `common`（`test/runtime/{bun,deno}-all.test.ts`）、`eventemitter`（`test/runtime/bun-all.test.ts` 和 `test/runtime/deno.test.ts`）、`titan`（`test/runtime/{bun,deno}-all.test.ts`）以及 `msgpack`（Vitest + `bun test`，无 Deno 测试套件）。

Titan 声明了支持 Node 22+ 和 Bun 1.2+ 的 `engines`（并配有 Bun 和 Deno 运行时测试套件），而 Omnitron 守护进程则仅限 Node 运行（它依赖 Node 的 `child_process` 和进程监管模型）。

## 最佳实践 {#best-practices}

- 对于库包，**默认采用跨运行时测试**。
- 对于应用代码，**仅使用 Node**，除非该应用明确以 Bun/Deno 为目标运行时。
- 在所有地方导入内置模块时**统一使用 `node:` 前缀**。
- 当同时存在 Web 标准与 Node 专用 API 时，**优先选用 Web 标准**（Web Crypto、`fetch`、`performance`、`URL`）。
- 使用 `// skipIf bun: reason` **记录跳过原因**。

## 反模式 {#anti-patterns}

- 在本应具备可移植性的测试中检查 **`process.platform === 'darwin'`**。应将平台特定逻辑下沉到被测模块中，然后在测试中对行为做通用断言。
- 在跨运行时测试中使用**仅限 Bun 的 API** 却未加跳过保护 —— 这会导致在 Node 上出现隐蔽的失败。
- **使用 `__dirname` / `__filename`。** 请替换为 `fileURLToPath(import.meta.url)`。

## 另请参阅 {#see-also}

- [测试概览](./index.md)
- [Testing 包](./testing-package.md) —— 适配器 API
- [Bun 文档](https://bun.sh/docs/cli/test)
- [Deno 测试文档](https://docs.deno.com/runtime/manual/basics/testing/)
