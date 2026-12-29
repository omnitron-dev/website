---
sidebar_position: 4
id: "ja/testing/cross-runtime"
slug: "/ja/docs/testing/cross-runtime"
title: "クロスランタイムテスト"
description: "1 つのテストソースをそのまま Node、Bun、Deno で実行します。"
locale: "ja"
canonicalId: "testing/cross-runtime"
canonicalSha256: "e9d61808011cf27d"
---

# クロスランタイムテスト {#cross-runtime-testing}

プラットフォームのユーティリティパッケージ（`common`、`cuid`、`eventemitter`、`msgpack`）および Titan 自体は、3 つのランタイムをターゲットとしています。

| ランタイム | テストランナー |
| ------- | ----------- |
| Node 22+ | Vitest |
| Bun 1.x | `bun test`（vitest 互換） |
| Deno 2.x | `Deno.test` |

`@omnitron-dev/testing` のランタイムアダプターを通して記述することで、同じテストソースを 3 つすべてのランタイムで実行できます。

## なぜクロスランタイムテストを行うのか {#why-bother}

| 理由 | 対象 |
| --- | ---- |
| TS 機能（デコレーター、トップレベル await、ESM 解決）における**ランタイム間の差異を検出する** | ライブラリの開発者 |
| Node 固有の前提に依存せずに **Bun 固有のパフォーマンス経路を検証する** | パフォーマンスが重要なコード |
| **Deno のパーミッションモデル上で実行し**、暗黙的なファイルやネットワークへのアクセスを表面化させる | セキュリティが重要なコード |

アプリケーションコード（Node 上のみで動作する Titan アプリ）であれば、1 つのランタイムで十分です。一方、3 つすべてから利用される**ライブラリ**にとっては、クロスランタイムのテスト層がセーフティネットとなります。

## アダプター {#the-adapter}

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

`RUNTIME` は `'node' | 'bun' | 'deno'` のいずれかであり、まれに必要なランタイム固有のアサーションに便利です。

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

## スイートの実行 {#running-the-suite}

同じファイルに対して 3 つのコマンドを実行します。

```bash
# Node + Vitest:
vitest run test/cross.test.ts

# Bun:
bun test test/cross.test.ts

# Deno:
deno test --allow-read --allow-write --allow-env test/cross.test.ts
```

CI では 3 つすべてを実行します。

```yaml
# .github/workflows/test.yml
matrix:
  include:
    - { runtime: 'node', cmd: 'vitest run' }
    - { runtime: 'bun',  cmd: 'bun test' }
    - { runtime: 'deno', cmd: 'deno test --allow-all' }
```

3 つすべてでパスするテストは移植性があります。

## よくある落とし穴 {#common-pitfalls}

### ESM 解決 {#esm-resolution}

Node、Bun、Deno はいずれも ESM をサポートしていますが、細かな違いがあります。

| 機能 | Node | Bun | Deno |
| ------- | :--: | :-: | :--: |
| `node:` プレフィックス | 必須 | 任意 | 必須 |
| `npm:` プレフィックス | 該当なし | 該当なし | npm に必須 |
| TypeScript の直接実行 | フラグ指定で対応 | 対応 | 対応 |
| トップレベル await | 対応 | 対応 | 対応 |

組み込みモジュールには常に `node:` プレフィックス付きのインポートを使用してください。

```typescript
import path from 'node:path';        // ✓ all three
import { readFile } from 'node:fs/promises';
```

裸の `'path'` は避けてください。Node と Bun では動作しますが、Deno では失敗します。

### ファイルシステムアクセス {#file-system-access}

Deno では明示的な `--allow-read` / `--allow-write` が必要です。ファイルシステムにアクセスするテストには以下が必要です。

```bash
deno test --allow-read --allow-write test/...
```

あるいはスコープを限定します。

```bash
deno test --allow-read=./fixtures --allow-write=./tmp
```

Node と Bun には同等の仕組みがなく、常に許可されます。

### プロセス / 環境変数 {#process--environment}

```typescript
// Works on all three (when env access is allowed):
import { env } from 'node:process';

env.NODE_ENV;                // string | undefined
env.NODE_ENV ??= 'test';     // assignment works
```

Deno で `process.env` を読み取るには `--allow-env` が必要です。

### Performance API {#performance-apis}

`performance.now()` は 3 つすべてで動作しますが、`process.hrtime` は Node 専用です。クロスランタイムの計測には `performance` を使用してください。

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

Web Crypto がすべてのランタイムで共通して使える手段です。

## 条件付きスキップ {#conditional-skips}

Deno ランタイムアダプターは、`.skip` や `.skipIf` メソッドを持たないプレーンな関数として `t.test` をエクスポートします。スイートの Node、Bun、Deno 間での移植性を保つため、ランタイム固有のテストは登録前またはテスト本体内で `RUNTIME` を使ってガードしてください。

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

特定のランタイムを除外する**理由**をコメントに明記してください。説明のないスキップは時間とともに形骸化してしまいます。

## スイートレベルの設定 {#suite-level-configuration}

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

## ランタイム間のベンチマーク {#benchmarks-across-runtimes}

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

単一回の実行や平均値ではなく、パーセンタイルで比較してください。1 回のスケジューリング遅延は平均値を動かしますが中央値は動かしません。高負荷なマシン上では、それがコード自体を計測しているのかホスト環境を計測しているのかの違いになります。3 つのランタイムすべてを実行して比較してみてください。通常、純粋な JS 処理は Bun が優れており、エコシステムの成熟度は Node、起動時間は Deno が優れています。

## プラットフォーム自体での活用箇所 {#where-the-platform-itself-uses-this}

ユーティリティパッケージ（`common`、`cuid`、`eventemitter`、`msgpack`）は、CI マトリックス全体で `test/*.spec.ts`（および `common` と `eventemitter` の `test/runtime/{bun,deno}-all.test.ts`）を通じてクロスランタイムテストスイートを実行しています。

Titan と Omnitron は Node のみをターゲットとしています（ランタイム部分では Bun と Deno でも動作しますが、デーモンが Node の `child_process` モデルを前提としています）。

## ベストプラクティス {#best-practices}

- ライブラリパッケージでは**クロスランタイムをデフォルトにする**。
- アプリが明示的に Bun や Deno をターゲットにしない限り、アプリケーションコードは **Node 専用**とする。
- 組み込みモジュールにはどこでも **`node:` プレフィックスを使用する**。
- 両方が存在する場合は、Node 固有の API よりも **Web 標準**（Web Crypto、`fetch`、`performance`、`URL`）を優先する。
- スキップする場合は `// skipIf bun: reason` のように**理由をドキュメント化する**。

## アンチパターン {#anti-patterns}

- 移植性があるべきテスト内での **`process.platform === 'darwin'` チェック**。プラットフォーム固有のロジックはテスト対象のモジュール側へ押し出し、テストでは汎用的に振る舞いをアサートしてください。
- スキップガードなしの**クロスランタイムテストにおける Bun 専用 API の使用** — Node 上での隠れた失敗につながります。
- **`__dirname` / `__filename` の使用**。代わりに `fileURLToPath(import.meta.url)` に置き換えてください。

## 関連項目 {#see-also}

- [テストの概要](./index.md)
- [testing パッケージ](./testing-package.md) — アダプター API
- [Bun ドキュメント](https://bun.sh/docs/cli/test)
- [Deno テストドキュメント](https://docs.deno.com/runtime/manual/basics/testing/)
