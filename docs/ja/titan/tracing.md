---
sidebar_position: 1
id: "ja/titan/tracing"
slug: "/ja/docs/titan/tracing"
title: "トレーシング"
description: "依存関係ゼロで実現する、W3C 互換のトレースコンテキスト伝播。"
locale: "ja"
canonicalId: "titan/tracing"
canonicalSha256: "75c40e3c1c6758ac"
---

# トレーシング {#tracing}

Titan には、`AsyncLocalStorage` を介して W3C `traceparent` 互換のコンテキストを非同期スコープ間で受け渡す、最小限のトレーシングレイヤーが組み込まれています。OpenTelemetry SDK は不要です。

これは基盤となる仕組みです。完全な可観測性（コレクタへのスパンのエクスポート、Exemplar、サンプリングなど）が必要な場合は、この上に [`titan-telemetry-relay`](./modules/telemetry-relay) または独自の OTel 統合を組み合わせてください。

## パブリック API {#public-surface}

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

フィールド名は（`traceFlags` ではなく）`flags` であり、`traceState` フィールドは**存在しません**。この型は W3C トレースコンテキストの識別子部分のみを保持します。イミュータブルであるため、変更するのではなく `startSpan()` を使って子コンテキストを生成してください。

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

`withTrace(ctx, fn)` は `AsyncLocalStorage` を介して `fn`（同期または非同期）の実行中に `ctx` を設定し、完了後に元のコンテキストを復元します。`makeTraceContext` は、`flags` のデフォルト値を `SAMPLED` としたコンテキストリテラルを構築するための便利なヘルパーです。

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

`startSpan(parent?)` は新しい `TraceContext` を返します。`traceId` は同じで、新しい `spanId` が生成され、`parentSpanId` には継承元のスパンが設定されます。親（および現在のトレース）が存在しない場合は、新しいルートトレースを生成します。ここにはスパンのライフサイクル、属性、または `end()` は**存在しません** — このモジュールはコンテキスト伝播専用です。スパンの計測時間・属性・エクスポートは、上位のテレメトリレイヤー（リレーモジュールまたは OTel シンク）が担います。

## W3C `traceparent` ヘッダー {#w3c-traceparent-header}

```typescript
// Parse incoming header
const trace = extractTraceparent('00-T-S-01');     // returns TraceContext
// or:
const trace = parseTraceparent('00-T-S-01');

// Serialise for outgoing
const header = formatTraceparent(trace);            // '00-T-S-01'
```

Netron は内部でこれらのヘルパーを使用して、RPC 呼び出し間でトレースコンテキストを伝播します。

## 手動伝播 {#manual-propagation}

`AsyncLocalStorage` はワーカースレッド、キューの境界、および一部の Promise プール実装をまたいで伝播しません。このような場合は手動でキャプチャと復元を行ってください。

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
  本来の目的が失われます。フレームワークの伝播機構に任せ、トレースコンテキストがログや下流の呼び出しに自動的に付与されるようにしてください。
- **エラーペイロードにトレース ID を含めること。** エラーには独自の構造があります。トレースの相関付けは、エラー内に ID を渡すのではなく、ログアグリゲータ上で `traceId` によって行います。
- **非同期境界で `withTrace` を省略すること。** ワーカースレッドをまたいでトレースコンテキストが伝播されないと、下流の処理の相関が失われます。必ずキャプチャして復元してください。

→ [Titan 概要](./overview.md) に戻る。
