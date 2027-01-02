---
sidebar_position: 1
id: "ja/titan/tracing"
slug: "/ja/docs/titan/tracing"
title: "トレーシング"
description: "依存関係ゼロの W3C 互換トレースコンテキスト伝播。"
locale: "ja"
canonicalId: "titan/tracing"
canonicalSha256: "ce8330bf8e67437b"
---

# トレーシング {#tracing}

Titan には、`AsyncLocalStorage` を介して非同期スコープ間で W3C `traceparent` 互換コンテキストを伝播する最小限のトレーシングレイヤーが組み込まれています。OpenTelemetry SDK は不要です。

これは基盤となるレイヤーです。完全な可観測性（コレクターへのスパンのエクスポート、エクゼンプラー、サンプリングなど）が必要な場合は、この上に [`titan-telemetry-relay`](./modules/telemetry-relay) または独自の OTel 統合を重ねて構築してください。

## パブリックサーフェス {#public-surface}

```typescript
import {
  // From '@omnitron-dev/titan' main entry (re-exports a subset):
  createSpanId,
  createTraceId,
  currentTrace,
  extractTraceparent,
  formatTraceparent,
  parseTraceparent,
  startSpan,
  withTrace,
  type TraceContext,
} from '@omnitron-dev/titan';

// From '@omnitron-dev/titan/tracing' (the full surface):
import {
  INVALID_SPAN_ID,
  INVALID_TRACE_ID,
  TRACE_FLAGS,
  makeTraceContext,
} from '@omnitron-dev/titan/tracing';
```

## `TraceContext` {#tracecontext}

```typescript
interface TraceContext {
  readonly traceId:       string;   // 32 hex chars (16 bytes)
  readonly spanId:        string;   // 16 hex chars (8 bytes)
  readonly parentSpanId?: string;   // undefined for a root span
  readonly flags:         number;   // W3C trace-flags byte; bit 0 = sampled
}
```

フィールド名は `flags`（`traceFlags` ではありません）であり、`traceState` フィールドは**存在しません** — この型は W3C トレースコンテキストの識別子部分のみを提供します。イミュータブルであるため、変更するのではなく `startSpan()` を使用して子コンテキストを生成してください。

定数:

```typescript
INVALID_TRACE_ID     // '00000000000000000000000000000000'
INVALID_SPAN_ID      // '0000000000000000'
TRACE_FLAGS.SAMPLED  // 0x01
TRACE_FLAGS.NONE     // 0x00   (there is no TRACE_FLAGS.NOT_SAMPLED)
```

## アクティブなコンテキストの読み取り {#reading-the-active-context}

```typescript
const trace = currentTrace();   // TraceContext | undefined
```

現在の非同期スコープでトレースがアクティブでない場合は `undefined` を返します。

## コンテキストの確立 {#establishing-a-context}

```typescript
import { makeTraceContext, withTrace, TRACE_FLAGS } from '@omnitron-dev/titan/tracing';

await withTrace(
  makeTraceContext({ traceId, spanId, flags: TRACE_FLAGS.SAMPLED }),
  async () => {
    await this.doWork();    // currentTrace() returns the bound context inside this scope
  }
);
```

`withTrace(ctx, fn)` は `AsyncLocalStorage` を介して `fn`（同期または非同期）の実行中 `ctx` を設定し、終了後に以前のコンテキストを復元します。`makeTraceContext` は、`flags` のデフォルト値を `SAMPLED` としてコンテキストリテラルを構築するための便利なヘルパーです。

## スパンの開始 {#starting-a-span}

```typescript
import { startSpan, withTrace } from '@omnitron-dev/titan/tracing';

// startSpan(parent?) returns a NEW TraceContext (a child of the
// current trace, or of `parent` if given). It does not take a name
// or attributes, and does not return an `end()` callback.
const span = startSpan();

await withTrace(span, async () => {
  await db.query('SELECT 1');
});
```

`startSpan(parent?)` は新しい `TraceContext` を返します。同じ `traceId`、新しい `spanId`、および継承されたスパンが設定された `parentSpanId` を持ちます。親（および現在のトレース）が存在しない場合は、新しいルートトレースを生成します。ここにはスパンのライフサイクル、属性、`end()` は**存在しません** — このモジュールは伝播専用です。スパンの計測時間・属性・エクスポートは、上位のテレメトリレイヤー（リレーモジュールまたは OTel シンク）が担います。

## W3C `traceparent` ヘッダー {#w3c-traceparent-header}

```typescript
// Extract from an incoming headers object / Headers instance:
const traceFromHeaders = extractTraceparent(req.headers);

// Or parse a raw traceparent header string directly:
const trace = parseTraceparent('00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01');

// Serialise for an outgoing request header:
const header = trace ? formatTraceparent(trace) : undefined;
```

`v0.4.47` において、`@omnitron-dev/titan/tracing` はスタンドアロンの伝播プリミティブです — Netron は RPC 呼び出し間で `traceparent` ヘッダーを自動的に抽出・注入**しません**。プロセス境界を越えてトレースを伝播する場合は、HTTP ミドルウェアで `extractTraceparent(req.headers)` + `withTrace` を接続し、送信呼び出しに `formatTraceparent(currentTrace())` を付与してください。

## 手動伝播 {#manual-propagation}

`AsyncLocalStorage` はワーカースレッド、キュー境界、および一部の Promise プール実装を越えて伝播しません。次のように手動でキャプチャして復元してください:

```typescript
const captured = currentTrace();
worker.postMessage({ work, trace: captured });

// On the worker side:
worker.on('message', async ({ work, trace }) => {
  await withTrace(trace, async () => {
    await processWork(work);
  });
});
```

## アンチパターン {#anti-patterns}

- **ビジネスロジック内でトレースコンテキストを手動で読み取ること。**
  本来の目的が損なわれます。ビジネス側のメソッドがトレースを意識せずに済むよう、入力境界で一度だけ `extractTraceparent` / `withTrace` を接続し、送信トランスポートラッパーで `formatTraceparent(currentTrace())` を設定してください。
- **エラーペイロードにトレース ID を含めること。** エラーには独自の構造があります。トレースの相関付けはエラーに ID を渡すのではなく、ログ集約システム側で `traceId` によって行います。
- **非同期境界を越える際に `withTrace` を省略すること。** ワーカースレッドを越えて伝播されないトレースコンテキストは、後続の処理を未相関のままにします。必ずキャプチャして復元してください。

→ [Titan の概要](./overview.md)に戻る。
