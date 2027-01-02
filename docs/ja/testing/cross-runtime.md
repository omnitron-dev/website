---
sidebar_position: 4
id: "ja/testing/cross-runtime"
slug: "/ja/docs/testing/cross-runtime"
title: "クロスランタイムテスト"
description: "Node、Bun、Deno のいずれでも変更なしで動作する単一のテストソース。"
locale: "ja"
canonicalId: "testing/cross-runtime"
canonicalSha256: "3766303dcf63630a"
---

# クロスランタイムテスト {#cross-runtime-testing}

コアユーティリティパッケージ（`common`、`eventemitter`、`msgpack`）および Titan 本体は複数のランタイムを対象としています（`common`、`eventemitter`、`titan` は Node 22+、Bun 1.2+、Deno 2.x、`msgpack` は Vitest + Bun）：

| ランタイム | テストランナー |
| ------- | ----------- |
| Node 22+ | Vitest |
| Bun 1.x | `bun test`（vitest 互換） |
| Deno 2.x | `Deno.test` |

`@omnitron-dev/testing` のランタイムアダプターを介して記述すれば、同じテストソースを 3 つすべてのランタイムで実行できます。

## なぜクロスランタイムに対応するのか {#why-bother}

| 理由 | 適用場面 |
| --- | ---- |
| TS 機能（デコレーター、トップレベル await、ESM 解決）における**ランタイム間の差異を検出する** | ライブラリ作成者 |
| Node 専用の前提に依存せずに **Bun 固有のパフォーマンスパスを検証する** | パフォーマンスが重要なコード |
| **Deno のパーミッションモデル上で実行**し、暗黙的なファイル・ネットワークアクセスを表面化させる | セキュリティが重要なコード |

アプリケーションコード（Node のみで動作する Titan アプリなど）であれば、1 つのランタイムで十分です。3 つすべてで利用される**ライブラリ**においては、クロスランタイムテスト層がセーフティネットとなります。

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

`RUNTIME` は `'node' | 'bun' | 'deno'` のいずれかであり、まれに必要なランタイム固有のアサーションに役立ちます：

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

## テストスイートの実行 {#running-the-suite}

同じファイルを 3 つのコマンドで実行します：

```bash
# Node + Vitest:
vitest run test/cross.test.ts

# Bun:
bun test test/cross.test.ts

# Deno:
deno test --allow-read --allow-write --allow-env test/cross.test.ts
```

CI では 3 つすべてを実行します：

```yaml
# .github/workflows/test.yml
matrix:
  include:
    - { runtime: 'node', cmd: 'vitest run' }
    - { runtime: 'bun',  cmd: 'bun test' }
    - { runtime: 'deno', cmd: 'deno test --allow-all' }
```

3 つすべてで合格するテストはポータブルです。

## よくある落とし穴 {#common-pitfalls}

### ESM 解決 {#esm-resolution}

Node、Bun、Deno はいずれも ESM をサポートしていますが、細かな違いがあります：

| 機能 | Node | Bun | Deno |
| ------- | :--: | :-: | :--: |
| `node:` プレフィックス | 必須 | 任意 | 必須 |
| `npm:` プレフィックス | 該当なし | 該当なし | npm に必須 |
| TypeScript の直接実行 | フラグが必要 | 対応 | 対応 |
| トップレベル await | 対応 | 対応 | 対応 |

組み込みモジュールには `node:` プレフィックス付きのインポートを徹底してください：

```typescript
import path from 'node:path';        // ✓ all three
import { readFile } from 'node:fs/promises';
```

プレフィックスなしの `'path'` は避けてください — Node と Bun では動作しますが、Deno では失敗します。

### ファイルシステムへのアクセス {#file-system-access}

Deno では明示的な `--allow-read` / `--allow-write` が必要です。ファイルシステムにアクセスするテストには以下が必要です：

```bash
deno test --allow-read --allow-write test/...
```

またはスコープを指定します：

```bash
deno test --allow-read=./fixtures --allow-write=./tmp
```

Node と Bun にはこれに相当するものがなく、常に許可されます。

### プロセス / 環境変数 {#process--environment}

```typescript
// Works on all three (when env access is allowed):
import { env } from 'node:process';

env.NODE_ENV;                // string | undefined
env.NODE_ENV ??= 'test';     // assignment works
```

Deno で `process.env` を読み取るには `--allow-env` が必要です。

### パフォーマンス API {#performance-apis}

`performance.now()` は 3 つすべてで動作しますが、`process.hrtime` は Node 専用です。クロスランタイムの時間計測には `performance` を使用してください：

```typescript
const start = performance.now();
await work();
const elapsed = performance.now() - start;
```

### 暗号（Crypto） {#crypto}

```typescript
import { randomUUID } from 'node:crypto';     // ✓ all three
crypto.randomUUID();                            // also ✓ — global Web Crypto
```

Web Crypto がどのランタイムでも使える共通の手段です。

## 条件付きスキップ {#conditional-skips}

Deno ランタイムアダプターは `t.test` を `.skip` や `.skipIf` メソッドを持たない通常の関数としてエクスポートします。テストスイートを Node、Bun、Deno 間でポータブルに保つには、テストの登録前またはテスト本体内で `RUNTIME` を使ってランタイム固有のテストをガードしてください：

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

特定のランタイムを除外する**理由**をコメントに明記してください。説明のないスキップは時間とともに陳腐化します。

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

単一回の実行結果や平均値ではなく、パーセンタイルを比較してください。1 回のスケジューリング遅延は平均値を動かしますが中央値は動かしません。高負荷なマシン上では、それがコード自体を計測しているのかホストの負荷を計測しているのかの違いになります。3 つすべてのランタイムを実行して比較してください — 通常、純粋な JS 処理では Bun が優れ、エコシステムの成熟度では Node が優れ、起動時間では Deno が優れています。

## プラットフォーム自体での活用箇所 {#where-the-platform-itself-uses-this}

`v0.4.51` では、クロスランタイムテストランナーは `common`（`test/runtime/{bun,deno}-all.test.ts`）、`eventemitter`（`test/runtime/bun-all.test.ts` および `test/runtime/deno.test.ts`）、`titan`（`test/runtime/{bun,deno}-all.test.ts`）、および `msgpack`（Vitest + `bun test`、Deno スイートなし）に配置されています。

Titan は Node 22+ と Bun 1.2+ 向けに `engines` を宣言しています（Bun および Deno ランタイムスイートを含む）。一方、Omnitron デーモンは Node 専用です（Node の `child_process` とスーパービジョンモデルを前提としています）。

## ベストプラクティス {#best-practices}

- ライブラリパッケージでは**デフォルトでクロスランタイム対応にする**。
- アプリが明示的に Bun/Deno を対象としていない限り、アプリケーションコードは **Node 専用**にする。
- 組み込みモジュールには**どこでも `node:` プレフィックスを使用する**。
- 両方が存在する場合、Node 固有の API よりも **Web 標準**（Web Crypto、`fetch`、`performance`、`URL`）を優先する。
- `// skipIf bun: reason` の形式で**スキップの理由を文書化する**。

## アンチパターン {#anti-patterns}

- ポータブルであるべきテスト内での **`process.platform === 'darwin'`** チェック。プラットフォーム固有のロジックはテスト対象のモジュール側へ押し出し、テストでは汎用的に振る舞いをアサートしてください。
- スキップガードなしで**クロスランタイムテストに Bun 専用 API を使用する**こと — Node 上で隠れた失敗を引き起こします。
- **`__dirname` / `__filename`。** 代わりに `fileURLToPath(import.meta.url)` を使用してください。

## 関連項目 {#see-also}

- [テストの概要](./index.md)
- [Testing パッケージ](./testing-package.md) — アダプター API
- [Bun ドキュメント](https://bun.sh/docs/cli/test)
- [Deno テストドキュメント](https://docs.deno.com/runtime/manual/basics/testing/)
