---
id: "testing/cross-runtime"
slug: "/docs/testing/cross-runtime"
sidebar_position: 4
title: Cross-runtime testing
description: One test source running unchanged on Node, Bun, and Deno.
---

# Cross-runtime testing

Core utility packages (`common`, `eventemitter`, `msgpack`) and Titan itself
target multiple runtimes (Node 22+, Bun 1.2+, and Deno 2.x for `common`,
`eventemitter`, and `titan`; Vitest + Bun for `msgpack`):

| Runtime | Test runner |
| ------- | ----------- |
| Node 22+ | Vitest |
| Bun 1.x | `bun test` (vitest-compatible) |
| Deno 2.x | `Deno.test` |

The same test source runs in all three when written through
`@omnitron-dev/testing`'s runtime adapter.

## Why bother {#why-bother}

| Why | When |
| --- | ---- |
| **Catch runtime divergence** in TS features (decorators, top-level await, ESM resolution) | Library authors |
| **Validate Bun-specific perf paths** without Node-only assumptions | Performance-critical code |
| **Run on Deno's permissioned model** to surface implicit file/network access | Security-critical code |

For application code (a Titan app running on Node only), one
runtime is fine. For **libraries** consumed by all three, the
cross-runtime test layer is the safety net.

## The adapter {#the-adapter}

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

`RUNTIME` is one of `'node' | 'bun' | 'deno'` — useful for the
rare runtime-specific assertion:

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

## Running the suite {#running-the-suite}

Same file, three commands:

```bash
# Node + Vitest:
vitest run test/cross.test.ts

# Bun:
bun test test/cross.test.ts

# Deno:
deno test --allow-read --allow-write --allow-env test/cross.test.ts
```

In CI, run all three:

```yaml
# .github/workflows/test.yml
matrix:
  include:
    - { runtime: 'node', cmd: 'vitest run' }
    - { runtime: 'bun',  cmd: 'bun test' }
    - { runtime: 'deno', cmd: 'deno test --allow-all' }
```

A test that passes on all three is portable.

## Common pitfalls {#common-pitfalls}

### ESM resolution {#esm-resolution}

Node + Bun + Deno all support ESM, but with subtle differences:

| Feature | Node | Bun | Deno |
| ------- | :--: | :-: | :--: |
| `node:` prefix | required | optional | required |
| `npm:` prefix | n/a | n/a | required for npm |
| TypeScript directly | flagged | yes | yes |
| Top-level await | yes | yes | yes |

Stick to `node:` prefixed imports for built-ins:

```typescript
import path from 'node:path';        // ✓ all three
import { readFile } from 'node:fs/promises';
```

Avoid bare `'path'` — works on Node + Bun, fails on Deno.

### File-system access {#file-system-access}

Deno requires explicit `--allow-read` / `--allow-write`. Tests
that touch the FS need:

```bash
deno test --allow-read --allow-write test/...
```

Or scope:

```bash
deno test --allow-read=./fixtures --allow-write=./tmp
```

Node + Bun have no equivalent — they always allow.

### Process / Environment {#process--environment}

```typescript
// Works on all three (when env access is allowed):
import { env } from 'node:process';

env.NODE_ENV;                // string | undefined
env.NODE_ENV ??= 'test';     // assignment works
```

Deno needs `--allow-env` for `process.env` reads.

### Performance APIs {#performance-apis}

`performance.now()` works on all three; `process.hrtime` is
Node-only. Use `performance` for cross-runtime timing:

```typescript
const start = performance.now();
await work();
const elapsed = performance.now() - start;
```

### Crypto {#crypto}

```typescript
import { randomUUID } from 'node:crypto';     // ✓ all three
crypto.randomUUID();                            // also ✓ — global Web Crypto
```

Web Crypto is the universal path.

## Conditional skips {#conditional-skips}

The Deno runtime adapter exports `t.test` as a plain function without `.skip`
or `.skipIf` methods. To keep a suite portable across Node, Bun and Deno,
guard runtime-specific tests with `RUNTIME` before registering or inside the
test body:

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

Document **why** a runtime is excluded in a comment. Skips without explanation rot.

## Suite-level configuration {#suite-level-configuration}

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

## Benchmarks across runtimes {#benchmarks-across-runtimes}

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

Compare a percentile rather than a single run or a mean: one scheduling
delay moves a mean and does not move a median, and on a loaded machine
that is the difference between measuring the code and measuring the
host. Run all three runtimes and compare — Bun usually wins raw JS
work; Node wins ecosystem maturity; Deno wins startup time.

## Where the platform itself uses this {#where-the-platform-itself-uses-this}

In `v0.4.49`, cross-runtime test runners live in `common`
(`test/runtime/{bun,deno}-all.test.ts`), `eventemitter`
(`test/runtime/bun-all.test.ts` and `test/runtime/deno.test.ts`), `titan`
(`test/runtime/{bun,deno}-all.test.ts`), and `msgpack` (Vitest + `bun test`, no
Deno suite).

Titan declares `engines` for Node 22+ and Bun 1.2+ (with Bun and Deno runtime
suites), whereas the Omnitron daemon is Node-only (it assumes Node's
`child_process` and supervision model).

## Best practices {#best-practices}

- **Default to cross-runtime** for library packages.
- **Node-only** for application code unless the app explicitly
  targets Bun/Deno.
- **Use `node:` prefixes** for built-ins everywhere.
- **Prefer Web standards** (Web Crypto, `fetch`, `performance`,
  `URL`) over Node-specific APIs when both exist.
- **Document skips** with `// skipIf bun: reason`.

## Anti-patterns {#anti-patterns}

- **`process.platform === 'darwin'`** checks in tests that
  should be portable. Push platform-specific logic to the
  module under test, then assert behaviour generically.
- **Bun-only API in cross-runtime tests** without skip guard —
  hidden failure on Node.
- **`__dirname` / `__filename`.** Replace with
  `fileURLToPath(import.meta.url)`.

## See also {#see-also}

- [Testing overview](./index.md)
- [Testing package](./testing-package.md) — adapter API
- [Bun docs](https://bun.sh/docs/cli/test)
- [Deno test docs](https://docs.deno.com/runtime/manual/basics/testing/)
