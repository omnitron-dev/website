---
sidebar_position: 1
id: "ja/titan/tracing"
slug: "/ja/docs/titan/tracing"
title: "トレーシング"
description: "依存関係ゼロの W3C 互換トレースコンテキスト伝播。"
locale: "ja"
canonicalId: "titan/tracing"
canonicalSha256: "936331cb8f91b894"
---

# トレーシング {#tracing}

Titan は、`AsyncLocalStorage` を介して非同期スコープ間で W3C `traceparent` 互換コンテキストを運ぶ最小限のトレーシングレイヤーを提供します。OpenTelemetry SDK は不要です。

これは基盤となるレイヤーです。完全な分散トレーシング（コレクターへのスパンのエクスポート、スパン属性、エグザンプラ、サンプリング）を実現するには、上位に OpenTelemetry SDK とエクスポーターをレイヤー化してください（[`titan-telemetry-relay`](./modules/telemetry-relay) が中継するのはトレーススパンではなく、ログ、メトリクス、イベント、ヘルス、アラートである点に注意してください）。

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

フィールド名は `flags`（`traceFlags` ではありません）であり、`traceState` フィールドは**ありません** — この型は W3C トレースコンテキストの識別子部分のみを提供します。これはイミュータブルであり、変更するのではなく `startSpan()` を使用して子コンテキストを生成します。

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

現在の非同期スコープでアクティブなトレースがない場合は `undefined` を返します。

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

`withTrace(ctx, fn)` は、`AsyncLocalStorage` を介して `fn`（同期または非同期）の実行期間中 `ctx` を設定し、その後以前のコンテキストを復元します。`makeTraceContext` は、`flags` のデフォルトを `SAMPLED` にしたコンテキストリテラルを構築するための便利なヘルパーです。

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

`startSpan(parent?)` は新しい `TraceContext` を返します。`traceId` は同じで、新しい `spanId` が生成され、`parentSpanId` には継承されたスパンが設定されます。親（および現在のトレース）が存在しない場合は、新しいルートトレースが生成されます。ここにはスパンのライフサイクル、属性、または `end()` は**ありません** — このモジュールは伝播専用です。スパンのタイミング、属性、サンプリング、およびコレクターへのエクスポートは、上位にレイヤー化された OpenTelemetry SDK / エクスポーターの役割です（`titan-telemetry-relay` が扱うのはログ、メトリクス、イベント、ヘルス、アラートであり、トレーススパンではありません）。

## W3C `traceparent` ヘッダー {#w3c-traceparent-header}

```typescript
// Extract from an incoming headers object / Headers instance:
const traceFromHeaders = extractTraceparent(req.headers);

// Or parse a raw traceparent header string directly:
const trace = parseTraceparent('00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01');

// Serialise for an outgoing request header:
const header = trace ? formatTraceparent(trace) : undefined;
```

`v0.4.49` 時点では、`@omnitron-dev/titan/tracing` はスタンドアロンの伝播プリミティブであり、Netron は RPC 呼び出しをまたいで `traceparent` ヘッダーを自動的に抽出または注入**しません**。プロセス境界を越えてトレースを伝播する場合は、HTTP ミドルウェアで `extractTraceparent(req.headers)` + `withTrace` を組み込み、アウトバウンド呼び出し時に `formatTraceparent(currentTrace())` を付与してください。

## 手動での伝播 {#manual-propagation}

`AsyncLocalStorage` は、ワーカースレッド、キュー境界、または一部の Promise プール実装をまたいでは伝播しません。次のように手動でキャプチャして復元してください。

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

- **ビジネスロジック内で手動でトレースコンテキストを読み取ること。**
  これでは本来の目的が損なわれます。入力境界で `extractTraceparent` / `withTrace` を一度組み込み、アウトバウンドのトランスポートラッパーで `formatTraceparent(currentTrace())` を組み込むことで、ビジネスメソッドをトレース非依存に保ってください。
- **エラーペイロードにトレース ID を含めること。** エラーは独自の構造を持ちます。トレースの相関付けは、エラー内に ID を渡すのではなく、ログアグリゲーター側で `traceId` によって行います。
- **非同期境界をまたぐ際に `withTrace` を省略すること。** ワーカースレッドをまたいで伝播されないトレースコンテキストでは、下流の処理が相関付けられなくなります。必ずキャプチャして復元してください。

→ [Titan の概要](./overview.md)に戻る。
