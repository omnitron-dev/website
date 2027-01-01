---
sidebar_position: 4
id: "ja/utilities/eventemitter"
slug: "/ja/docs/utilities/eventemitter"
title: "イベントエミッター"
description: "並列（parallel）・直列（serial）・リデュース（reduce）パターンを備えた非同期イベントエミッターです。"
locale: "ja"
canonicalId: "utilities/eventemitter"
canonicalSha256: "229fd88cc6dbcfda"
---

# @omnitron-dev/eventemitter {#omnitron-dev-eventemitter}

```bash
pnpm add @omnitron-dev/eventemitter
```

Node、Bun、およびブラウザで動作する非同期ファーストのイベントエミッター（`eventemitter3` への依存がないカスタム実装）です。標準的な同期エミッターの上に並列・直列・リデュース（reduce）の発行パターンを追加し、さらにワイルドカード、履歴、メトリクス、スケジューリングを備えた `EnhancedEventEmitter` サブクラスを提供します。

`packages/eventemitter/src/` に対して検証済みです。

## なぜ単なる同期エミッターでは不十分なのか {#why-not-just-a-plain-sync-emitter}

Node 組み込みの `EventEmitter` は、登録順にハンドラーを**同期的に**呼び出します。これは、よくある 2 つのケースに適していません。

1. **並列に実行する必要がある非同期ハンドラー** — 同期的な発行では await されず、Promise が `.emit()` をすり抜けてしまいます。
2. **派生結果を生成する非同期ハンドラー** — 結果を順番に集約（reduce）する組み込みの仕組みがありません。

このパッケージは両方の課題を解決します。標準の `on` / `once` / `emit` / `off` インターフェースを維持したまま、非同期の `emit*` メソッドを追加しています。

## クイックスタート {#quick-start}

```typescript
import { EventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EventEmitter();

bus.on('user.created', async (user) => {
  await sendWelcomeEmail(user);
});

await bus.emitParallel('user.created', newUser);
```

> ベースの `EventEmitter` はイベントマップに対するジェネリック型では**なく**、緩やかな `(event, ...args)` の型付けを使用します。型安全なマップ済みイベント（`emitTyped`）、ワイルドカード、履歴、およびメトリクスを使用するには、後述の `EnhancedEventEmitter<TEventMap>` を使用してください。

## 4つの発行パターン {#four-emission-patterns}

| メソッド | 動作 | ユースケース |
| ------ | --------- | -------- |
| `emit(event, ...args)` | 同期的、`boolean` を返す | ファイア・アンド・フォーゲット、同期ハンドラー |
| `emitParallel(event, ...args)` | すべてのハンドラーを同時に await し、結果の配列に解決する | 独立した副作用（メール送信 + ログ記録 + アナリティクス） |
| `emitSerial(event, ...args)` | 登録順にハンドラーを 1 つずつ await し、結果の配列に解決する | 順序に依存するパイプライン |
| `emitReduce(event, ...args)` | ハンドラーを連鎖させ、各ハンドラーは前のハンドラーの戻り値を受け取る | ミドルウェアを介した段階的な結果の構築 |
| `emitReduceRight(event, ...args)` | `emitReduce` と同様だが逆順で実行する | 右結合のパイプライン |

### `emitParallel` {#emitparallel}

```typescript
bus.on('order.placed', async (order) => sendConfirmation(order));
bus.on('order.placed', async (order) => updateInventory(order));
bus.on('order.placed', async (order) => trackAnalytics(order));

await bus.emitParallel('order.placed', order);
// All three handlers run concurrently; resolves when all complete.
// If any throws, the others still run; the error propagates.
```

### `emitSerial` {#emitserial}

```typescript
bus.on('migration.run', async () => createTables());
bus.on('migration.run', async () => seedDefaults());
bus.on('migration.run', async () => buildIndexes());

await bus.emitSerial('migration.run');
// Runs in order; awaits each before next.
// If one throws, subsequent handlers don't run.
```

### `emitReduce` {#emitreduce}

```typescript
bus.on('request.transform', async (req) => ({ ...req, signed: true }));
bus.on('request.transform', async (req) => ({ ...req, compressed: true }));
bus.on('request.transform', async (req) => ({ ...req, retries: 3 }));

const final = await bus.emitReduce('request.transform', initialReq);
// final = { ...initialReq, signed: true, compressed: true, retries: 3 }
```

シード値はイベント名の後に渡す引数であり、各ハンドラーは前のハンドラーの**戻り値**を引数として受け取ります（ミドルウェア形式）。

## 同時実行制御 {#concurrency-control}

```typescript
const bus = new EventEmitter(3);     // or: bus.setConcurrency(3)

bus.on('image.process', heavyTransform);

// Even if you emit 100 events in a tight loop, at most 3
// instances of heavyTransform run concurrently.
for (const img of images) {
  bus.emitParallel('image.process', img);
}
```

データベース接続、サードパーティ API、CPU バウンドな処理など、限られたリソースにハンドラーが殺到するのを防ぐのに役立ちます。

## サブスクリプション管理 {#subscription-management}

```typescript
const unsubscribe = bus.subscribe('user.created', handler);
// later:
unsubscribe();

// Or use once:
bus.once('user.created', handleFirstOnly);
```

`subscribe()` は `() => void` を返すため、React の `useEffect` のクリーンアップで `.off()` を使うよりも簡潔に記述できます。

## ワイルドカードサブスクリプション {#wildcard-subscriptions}

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();   // wildcards on by default; delimiter '.'

bus.on('user.*', (data, metadata) => {
  // wildcard handlers receive (data, metadata); the matched event
  // name is in metadata.event
  console.log(`user event: ${metadata.event}`, data);
});

// Use emitEnhanced() / emitTyped() / emitAcknowledged() — plain sync emit()
// delegates to base EventEmitter.emit() and skips wildcards, metadata,
// history, and metrics. Note: emitEnhanced() and emitTyped() are synchronous
// and return boolean (only emitAcknowledged() returns Promise<void>).
bus.emitEnhanced('user.created', user);    // matches
bus.emitEnhanced('user.deleted', user);    // matches
bus.emitEnhanced('order.placed', order);   // doesn't match
```

`EnhancedEventEmitter<TEventMap>`（`EventEmitter` のサブクラス）は、ワイルドカードと名前空間の処理、型付きマップ（`onTyped`、`emitTyped`）、拡張ハンドラー（`onEnhanced`、`subscribeEnhanced`）、確認応答付き配信（`emitAcknowledged` — 静的な `DeliverySubscriptions`、または `before` インターセプター完了後に一度だけ評価される遅延評価の `() => DeliverySubscriptions` サプライヤーを受け付け、`Symbol.for('@omnitron-dev/eventemitter/ack-owner/v2')` を介して配信プロトコルを所有クラスにバインドします）、バッチ処理（`subscribeBatch`）、インターセプター（`addInterceptor`）、`throttle`/`debounce`、`dispose()` に加え、履歴、メトリクス、スケジューリングを提供します。コンストラクターは `{ wildcard?, delimiter?, concurrency? }` を受け取り、`wildcard: false` を指定しない限りワイルドカードが有効になります。区切り文字の階層をまたいで一致させるには `**` を使用してください。

> **重要:** `EnhancedEventEmitter` で通常の `.emit(event, ...args)` を呼び出した場合、throttle/debounce のチェックのみを行い、直接 `super.emit()` に委譲されます。ワイルドカードリスナーのディスパッチ、`metadata` の付与、履歴・メトリクスの記録は**一切**行われません。これらの機能を利用するには `emitEnhanced()`、`emitTyped()`、または `emitAcknowledged()` を使用してください。また、`EnhancedEventEmitter.emitReduce(event, data, initialValue, metadata?)` は、ベースの `EventEmitter.emitReduce(event, ...args)` とは引数のシグネチャが異なる点にもご注意ください。

## 履歴 {#history}

履歴機能は `EnhancedEventEmitter` に組み込まれています。有効化してから、クエリやリプレイを行います。

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();
bus.enableHistory({ maxSize: 1_000, ttl: 60_000 });   // options: { maxSize?, ttl?, filter?, storage?, metadataOnly? }

bus.emitEnhanced('user.created', user);

await bus.getHistory({ event: 'user.*' });   // EventFilter: { event?, from?, to?, tags?, correlationId? }
await bus.replay({ event: 'user.created' });
// Re-fires matching events through the bus (useful for debugging / disaster recovery)
```

デフォルトでは `MemoryEventStorage`（境界付きバッファー）によってバックアップされますが、`EventStorage` インターフェースを実装したカスタム `storage` を渡すこともできます。履歴を手動で組み込みたい場合は、`EventHistory` / `MemoryEventStorage` クラスもエクスポートされています。`enableHistory` で `metadataOnly: true` を設定すると、有効化後はその設定が維持され、保存されるエントリからイベントペイロードが省略されます（この状態で `replay()` を呼び出すと `'Cannot replay metadata-only history'` がスローされます）。また、`EmitOptions.propagate`、`WildcardOptions.maxListeners`、`ListenerOptions.priority`、`ListenerOptions.circuitBreaker`、および `ErrorHandlingOptions` は、`v0.4.46` の時点では型定義上で `NOT IMPLEMENTED` として宣言されている点にご注意ください。

## メトリクス {#metrics}

メトリクス機能も同様に `EnhancedEventEmitter` に組み込まれています。

```typescript
const bus = new EnhancedEventEmitter();
bus.enableMetrics({ slowThreshold: 100, sampleRate: 1 });

// Some time later:
const m = bus.getMetrics();
// {
//   eventsEmitted, eventsFailed,
//   eventCounts:       Map<event, count>,
//   errorCounts:       Map<event, count>,
//   avgProcessingTime: Map<event, ms>,
//   slowestEvents:     Array<{ event, duration }>,
//   listenerCount:     Map<event, count>,
//   memoryUsage,
// }

bus.getMetricsSummary();   // human-readable string
```

イベントごとのカウント、エラーカウント、レイテンシを計測できます。基盤となるコレクタークラスは `MetricsCollector` としてエクスポートされています。

## スケジュールされた発行 {#scheduled-emissions}

スケジューリング機能は `schedule()` を通じて `EnhancedEventEmitter` に組み込まれています。

```typescript
const bus = new EnhancedEventEmitter();

// Fire once in 5 seconds:
bus.schedule('reminder.fire', { userId }, { delay: 5_000 });

// Fire at a specific time:
const id = bus.schedule('report.run', {}, { at: new Date('2026-01-01T00:00:00Z') });

// Cancel:
bus.cancelSchedule(id);
```

`ScheduleOptions` は `{ delay?, at?, cron?, retry? }` をサポートします。スケジュールされたすべての発行はメモリ内にのみ保持され、プロセスの再起動時に失われます（TypeScript インターフェースにはオプションの `persistent` フィールドが存在しますが、**実装されていません**）。また、`EventScheduler` の `cron` パーサーは最小限のスタブであり、4 つのリテラル式（`'* * * * *'`、`'*/5 * * * *'`、`'0 * * * *'`、`'0 0 * * *'`）のみを認識し、それ以外の cron 文字列については暗黙的に 1 時間間隔へフォールバックする点にご注意ください。本番環境の cron ジョブには [`@omnitron-dev/titan-scheduler`](../titan/modules/scheduler.mdx) を使用してください。スタンドアロンの `EventScheduler` クラス（`schedule(event, data, options, emitFn)`、`cancel(id)`、`cancelAll()`）もエクスポートされています。

## スタック内での利用箇所 {#where-its-used-in-the-stack}

| モジュール | 用途 |
| ------ | -------- |
| `titan-events` | `EventsService` / `EventBusService` の基盤 |
| `titan-telemetry-relay` | テレメトリエントリ用の内部バス（EventEmitter のサブクラス） |
| Omnitron daemon | サブシステム間のシグナリング |
| `titan-pm` | プロセスライフサイクルイベント（`process:crash`、`pool:scaled` など） |
| `titan-discovery` | ノードレジストリイベント |

## 本パッケージと `titan-events` の使い分け {#when-to-use-this-vs-titan-events}

| 条件 | 使用するもの |
| ------- | --- |
| 単一のクラスやモジュール内でプロセス内エミッターが必要な場合 | このパッケージを直接使用 |
| DI、スキーマ検証、永続化を備えた Titan 統合モジュールが必要な場合 | [`titan-events`](../titan/modules/events.mdx) |
| 少なくとも 1 回の配信保証を伴うプロセス間イベントが必要な場合 | [`titan-notifications`](../titan/modules/notifications.mdx) |

このパッケージは**プリミティブ**であり、`titan-events` はその周囲に構築されたフレームワーク統合レイヤーです。

## パフォーマンス {#performance}

| 操作 | 所要時間 |
| -- | ---- |
| 単一の同期 `emit()` | < 1 μs（Map ベースのリスナールックアップ） |
| N 個の非同期ハンドラーによる `emitParallel` | 最も遅いハンドラーに依存 |
| N 個の非同期ハンドラーによる `emitSerial` | すべてのハンドラーの合計 + Promise オーバーヘッド |
| ワイルドカード一致 | 発行あたり O(handlers)（線形スキャン） |
| サブスクライブ / アンサブスクライブ | O(1) |

## 関連項目 {#see-also}

- [titan-events](../titan/modules/events.mdx) — 本パッケージ上に構築された Titan モジュール
- [common](./common.md) — 姉妹ユーティリティ（`pLimit` が同時実行数リミッターを支えています）
