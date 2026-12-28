---
sidebar_position: 4
id: "ja/testing/cross-runtime"
slug: "/ja/docs/testing/cross-runtime"
title: "クロスランタイムテスト"
description: "1つのテストソースを Node、Bun、Deno で変更なしに実行します。"
locale: "ja"
canonicalId: "testing/cross-runtime"
canonicalSha256: "a08cee54f578b2a4"
---

# クロスランタイムテスト {#cross-runtime-testing}

プラットフォームのユーティリティパッケージ（`common`、`cuid`、`eventemitter`、`msgpack`）および Titan 本体は、次の3つのランタイムを対象としています。

| ランタイム | テストランナー |
| ------- | ----------- |
| Node 22+ | Vitest |
| Bun 1.x | `bun test`（vitest 互換） |
| Deno 2.x | `Deno.test` |

`@omnitron-dev/testing` のランタイムアダプターを介して記述すると、同じテストソースを3つすべてのランタイムで実行できます。

## クロスランタイムテストを行う理由 {#why-bother}

| 理由 | 対象ケース |
| --- | ---- |
| **ランタイム間の挙動の差異を検出する**（デコレーター、トップレベル await、ESM 解決などの TS 機能において） | ライブラリ作成者 |
| **Bun 固有のパフォーマンスパスを検証する**（Node のみを前提とせずに） | パフォーマンス重視のコード |
| **Deno の権限モデル上で実行する**（暗黙のファイル・ネットワークアクセスを表面化させるため） | セキュリティ重視のコード |

アプリケーションコード（Node 上のみで動作する Titan アプリなど）であれば、1つのランタイムで十分です。3つすべてから利用される**ライブラリ**にとっては、クロスランタイムのテスト層がセーフティネットとなります。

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

同じファイルに対して3つのコマンドで実行します。

```bash
# Node + Vitest:
vitest run test/cross.test.ts

# Bun:
bun test test/cross.test.ts

# Deno:
deno test --allow-read --allow-write --allow-env test/cross.test.ts
```

CI では3つすべてを実行します。

```yaml
# .github/workflows/test.yml
matrix:
  include:
    - { runtime: 'node', cmd: 'vitest run' }
    - { runtime: 'bun',  cmd: 'bun test' }
    - { runtime: 'deno', cmd: 'deno test --allow-all' }
```

3つすべてで合格するテストにはポータビリティがあります。

## よくある落とし穴 {#common-pitfalls}

### ESM 解決 {#esm-resolution}

Node、Bun、Deno はいずれも ESM をサポートしていますが、細かな違いがあります。

| 機能 | Node | Bun | Deno |
| ------- | :--: | :-: | :--: |
| `node:` プレフィックス | 必須 | 任意 | 必須 |
| `npm:` プレフィックス | 該当なし | 該当なし | npm で必須 |
| TypeScript の直接実行 | フラグ付き | 可 | 可 |
| トップレベル await | 可 | 可 | 可 |

組み込みモジュールには `node:` プレフィックス付きのインポートを徹底してください。

```typescript
import path from 'node:path';        // ✓ all three
import { readFile } from 'node:fs/promises';
```

プレフィックスなしの `'path'` は避けてください。Node と Bun では動作しますが、Deno では失敗します。

### ファイルシステムアクセス {#file-system-access}

Deno では明示的な `--allow-read` / `--allow-write` が必要です。ファイルシステムを操作するテストには次を指定する必要があります。

```bash
deno test --allow-read --allow-write test/...
```

またはスコープを限定します。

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

`performance.now()` は3つすべてで動作しますが、`process.hrtime` は Node 専用です。クロスランタイムの計測には `performance` を使用してください。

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

Web Crypto が共通して使える標準の方法です。

## 条件付きスキップ {#conditional-skips}

Deno ランタイムアダプターは `t.test` を `.skip` や `.skipIf` メソッドを持たない通常の関数としてエクスポートします。Node、Bun、Deno 間でスイートのポータビリティを保つには、テストの登録前またはテスト本体内で `RUNTIME` を使ってランタイム固有のテストをガードしてください。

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

特定のランタイムを除外する**理由**はコメントに明記してください。説明のないスキップは時間とともに放置され腐敗します。

## スイートレベルの設定 {#suite-level-configuration}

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

単発の実行結果や平均値ではなくパーセンタイルで比較してください。1回のスケジューリング遅延で平均値は動きますが中央値は動かず、負荷のかかったマシンではそれがコード自体を測っているかホスト環境を測っているかの差になります。3つすべてのランタイムを実行して比較してみてください。通常、素の JS 処理では Bun が優れ、エコシステムの成熟度では Node が優れ、起動時間では Deno が優れています。

## プラットフォーム本体での利用箇所 {#where-the-platform-itself-uses-this}

ユーティリティパッケージ（`common`、`cuid`、`eventemitter`、`msgpack`）にはクロスランタイムテストスイートがあり、`test/cross/*.test.ts` ファイルが3つすべての CI マトリクスで実行されます。

Titan と Omnitron 本体は Node のみを対象としています（ランタイム自体は Bun と Deno でも動作しますが、デーモンは Node の child_process モデルを前提としています）。

## ベストプラクティス {#best-practices}

- ライブラリパッケージでは**デフォルトでクロスランタイム対応**にする。
- アプリが明示的に Bun/Deno を対象としない限り、アプリケーションコードは **Node 専用**にする。
- 組み込みモジュールには**どこでも `node:` プレフィックスを使用**する。
- 両方存在する場合は Node 固有の API よりも **Web 標準**（Web Crypto、`fetch`、`performance`、`URL`）を優先する。
- **スキップ理由を** `// skipIf bun: reason` の形式でコメントに記載する。

## アンチパターン {#anti-patterns}

- ポータブルであるべきテスト内での **`process.platform === 'darwin'`** チェック。プラットフォーム固有のロジックはテスト対象のモジュール側に押し出し、テストでは汎用的に振る舞いをアサートしてください。
- スキップガードなしで**クロスランタイムテストに Bun 専用 API を使うこと**。Node 上で隠れた失敗の原因になります。
- **`__dirname` / `__filename` の使用。** `fileURLToPath(import.meta.url)` に置き換えてください。

## 関連項目 {#see-also}

- [テストの概要](./index.md)
- [Testing パッケージ](./testing-package.md) — アダプター API
- [Bun ドキュメント](https://bun.sh/docs/cli/test)
- [Deno test ドキュメント](https://docs.deno.com/runtime/manual/basics/testing/)
