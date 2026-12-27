---
sidebar_position: 4
id: "ja/testing/cross-runtime"
slug: "/ja/docs/testing/cross-runtime"
title: "クロスランタイムテスト"
description: "1つのテストソースを変更せずに Node、Bun、Deno で実行します。"
locale: "ja"
canonicalId: "testing/cross-runtime"
canonicalSha256: "a34142c0fc47c430"
---

# クロスランタイムテスト {#cross-runtime-testing}

プラットフォームのユーティリティパッケージ（`common`、`cuid`、`eventemitter`、`msgpack`）および Titan 自体は、3つのランタイムをターゲットとしています。

| ランタイム | テストランナー |
| ------- | ----------- |
| Node 22+ | Vitest |
| Bun 1.x | `bun test`（Vitest 互換） |
| Deno 2.x | `Deno.test` |

`@omnitron-dev/testing` のランタイムアダプターを使用して記述すれば、同じテストソースが3つすべての環境で動作します。

## なぜ複数ランタイムでテストするのか {#why-bother}

| 目的 | 適用場面 |
| --- | ---- |
| TS 機能（デコレーター、トップレベル await、ESM 解決）における**ランタイム間の挙動の差異を検出する** | ライブラリ開発者 |
| Node 固有の前提に依存せずに **Bun 固有のパフォーマンス経路を検証する** | パフォーマンス重視のコード |
| **Deno の権限モデル上で実行し**、暗黙的なファイルやネットワークへのアクセスを表面化させる | セキュリティ重視のコード |

アプリケーションコード（Node のみで動作する Titan アプリなど）であれば、1つのランタイムで十分です。一方、3つすべてのランタイムから利用される**ライブラリ**にとっては、クロスランタイムのテストレイヤーがセーフティネットになります。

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

`RUNTIME` は `'node' | 'bun' | 'deno'` のいずれかであり、ごくまれに必要なランタイム固有のアサーションに便利です。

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

同じファイルを、3つのコマンドで実行します。

```bash
# Node + Vitest:
vitest run test/cross.test.ts

# Bun:
bun test test/cross.test.ts

# Deno:
deno test --allow-read --allow-write --allow-env test/cross.test.ts
```

CI では、3つすべてを実行します。

```yaml
# .github/workflows/test.yml
matrix:
  include:
    - { runtime: 'node', cmd: 'vitest run' }
    - { runtime: 'bun',  cmd: 'bun test' }
    - { runtime: 'deno', cmd: 'deno test --allow-all' }
```

3つすべてで合格するテストはポータブルです。

## よくある落とし穴 {#common-pitfalls}

### ESM 解決 {#esm-resolution}

Node、Bun、Deno はいずれも ESM をサポートしていますが、細かな違いがあります。

| 機能 | Node | Bun | Deno |
| ------- | :--: | :-: | :--: |
| `node:` プレフィックス | 必須 | 任意 | 必須 |
| `npm:` プレフィックス | 該当なし | 該当なし | npm に必須 |
| TypeScript の直接実行 | フラグ付き | 対応 | 対応 |
| トップレベル await | 対応 | 対応 | 対応 |

組み込みモジュールには `node:` プレフィックス付きのインポートを徹底してください。

```typescript
import path from 'node:path';        // ✓ all three
import { readFile } from 'node:fs/promises';
```

プレフィックスなしの `'path'` は避けてください。Node と Bun では動作しますが、Deno では失敗します。

### ファイルシステムアクセス {#file-system-access}

Deno では明示的な `--allow-read` / `--allow-write` が必要です。FS にアクセスするテストでは以下が必要です。

```bash
deno test --allow-read --allow-write test/...
```

またはスコープを指定します。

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

### 暗号化（Crypto） {#crypto}

```typescript
import { randomUUID } from 'node:crypto';     // ✓ all three
crypto.randomUUID();                            // also ✓ — global Web Crypto
```

Web Crypto が共通して使える手段です。

## 条件付きスキップ {#conditional-skips}

あるランタイムでどうしてもテストを実行できない場合は次のようにします。

```typescript
import { RUNTIME } from '@omnitron-dev/testing';

t.test.skipIf(RUNTIME === 'deno')('uses Node-only API', () => {
  // ... Node-specific test
});
```

または次のようにします。

```typescript
if (RUNTIME !== 'bun') t.test.skip('Bun-only feature', ...);
```

**理由**をコメントに明記してください。説明のないスキップは時間とともに形骸化します。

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

単発の実行や平均値ではなく、パーセンタイルを比較してください。1回のスケジューリング遅延は平均値を動かしますが中央値は動かしません。負荷の高いマシンでは、これがコード自体を計測しているのかホスト環境を計測しているのかの分かれ目になります。3つのランタイムすべてを実行して比較すると、通常は純粋な JS 処理では Bun、エコシステムの成熟度では Node、起動時間では Deno が優れています。

## プラットフォーム自体での利用箇所 {#where-the-platform-itself-uses-this}

ユーティリティパッケージ（`common`、`cuid`、`eventemitter`、`msgpack`）にはクロスランタイムのテストスイートがあり、`test/cross/*.test.ts` ファイルが3つすべての CI マトリックスで実行されます。

Titan と Omnitron は Node のみをターゲットとしています（ランタイム自体は Bun と Deno でも動作しますが、デーモンが Node の `child_process` モデルを前提としているためです）。

## ベストプラクティス {#best-practices}

- ライブラリパッケージでは**クロスランタイムをデフォルトにする**。
- アプリケーションコードは、Bun/Deno を明示的にターゲットにしない限り **Node 専用にする**。
- 組み込みモジュールにはどこでも **`node:` プレフィックスを使用する**。
- 両方が存在する場合は、Node 固有の API よりも **Web 標準**（Web Crypto、`fetch`、`performance`、`URL`）を優先する。
- スキップには `// skipIf bun: reason` のように**理由を文書化する**。

## アンチパターン {#anti-patterns}

- ポータブルであるべきテスト内での **`process.platform === 'darwin'`** チェック。プラットフォーム固有のロジックはテスト対象モジュール側に押し出し、テストでは汎用的な振る舞いをアサートしてください。
- スキップガードなしで**クロスランタイムテストに Bun 専用 API を含めること**。Node 上で隠れた失敗の原因になります。
- **`__dirname` / `__filename` の使用。** `fileURLToPath(import.meta.url)` に置き換えてください。

## 関連項目 {#see-also}

- [テスト概要](./index.md)
- [Testing パッケージ](./testing-package.md) — アダプター API
- [Bun ドキュメント](https://bun.sh/docs/cli/test)
- [Deno テストドキュメント](https://docs.deno.com/runtime/manual/basics/testing/)
