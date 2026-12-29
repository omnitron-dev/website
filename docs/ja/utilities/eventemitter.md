---
sidebar_position: 4
id: "ja/utilities/eventemitter"
slug: "/ja/docs/utilities/eventemitter"
title: "イベントエミッター"
description: "並列・直列・Reduce パターンを備えた非同期イベントエミッターです。"
locale: "ja"
canonicalId: "utilities/eventemitter"
canonicalSha256: "fffd34ced15dffa7"
---

# @omnitron-dev/eventemitter {#omnitron-dev-eventemitter}

```bash
pnpm add @omnitron-dev/eventemitter
```

Node、Bun、およびブラウザで動作する非同期ファーストのイベントエミッター（`eventemitter3` に依存しない独自実装）です。標準的な同期エミッターに加えて並列・直列・Reduce の各発行パターンを提供するほか、ワイルドカード、履歴、メトリクス、スケジューリングを備えた `EnhancedEventEmitter` サブクラスも用意されています。

`packages/eventemitter/src/` に基づいて検証済みです。

## 通常の同期エミッターでは不十分な理由 {#why-not-just-a-plain-sync-emitter}

Node 組み込みの `EventEmitter` は、登録順にハンドラーを**同期的に**呼び出します。これは、よくある次の 2 つのケースには適していません。

1. **並列実行する必要がある非同期ハンドラー** — 同期的な発行では待機が行われず、Promise が `.emit()` を素通りしてしまいます。
2. **派生結果を生成する非同期ハンドラー** — 結果を順番に畳み込む（reduce する）ための組み込み手段がありません。

本パッケージはこれら両方の課題を解決します。標準的な `on` / `once` / `emit` / `off` の API サーフェスを維持したまま、非同期の `emit*` メソッドが追加されています。

## クイックスタート {#quick-start}

```typescript
import { EventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EventEmitter();

bus.on('user.created', async (user) => {
  await sendWelcomeEmail(user);
});

await bus.emitParallel('user.created', newUser);
```

> 基底の `EventEmitter` はイベントマップに対するジェネリック型では**なく**、緩やかな `(event, ...args)` の型付けを使用します。型安全なマップされたイベント（`emitTyped`）、ワイルドカード、履歴、メトリクスを利用する場合は、`EnhancedEventEmitter<TEventMap>`（後述）を使用してください。

## 4つの発行パターン {#four-emission-patterns}

| メソッド | 動作 | ユースケース |
| -------- | ---- | ------------ |
| `emit(event, ...args)` | 同期的に実行し、`boolean` を返します | ファイア・アンド・フォーゲット、同期ハンドラー |
| `emitParallel(event, ...args)` | すべてのハンドラーを同時に待機し、結果の配列に解決します | 独立した副作用（メール送信 + ログ記録 + 分析） |
| `emitSerial(event, ...args)` | 登録順にハンドラーを 1 つずつ待機し、結果の配列に解決します | 順序に依存するパイプライン |
| `emitReduce(event, ...args)` | ハンドラーを連鎖させ、各ハンドラーが前のハンドラーの戻り値を受け取ります | ミドルウェアを通じた結果の構築 |
| `emitReduceRight(event, ...args)` | `emitReduce` と同様ですが逆順で実行します | 右結合のパイプライン |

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

イベント名の後に渡す引数が初期値（シード）となり、各ハンドラーは前のハンドラーの**戻り値**を引数として受け取ります。ミドルウェア風のパターンです。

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

限られたリソース（データベース接続、サードパーティ API、CPU バウンドな処理など）にアクセスするハンドラーが一斉に殺到するのを防ぐのに役立ちます。

## サブスクリプション管理 {#subscription-management}

```typescript
const unsubscribe = bus.subscribe('user.created', handler);
// later:
unsubscribe();

// Or use once:
bus.once('user.created', handleFirstOnly);
```

`subscribe()` は `() => void` を返すため、React の `useEffect` のクリーンアップでは `.off()` よりも簡潔に記述できます。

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
// history, and metrics.
await bus.emitEnhanced('user.created', user);    // matches
await bus.emitEnhanced('user.deleted', user);    // matches
await bus.emitEnhanced('order.placed', order);   // doesn't match
```

`EnhancedEventEmitter<TEventMap>`（`EventEmitter` のサブクラス）は、ワイルドカードと名前空間の処理、型付きマップ（`onTyped`、`emitTyped`）、拡張ハンドラー（`onEnhanced`、`subscribeEnhanced`）、確認応答付き配信（`emitAcknowledged`：静的な `DeliverySubscriptions` または `before` インターセプターの完了後に 1 回だけ評価される遅延 `() => DeliverySubscriptions` サプライヤーのいずれかを受け取り、`Symbol.for('@omnitron-dev/eventemitter/ack-owner/v2')` を介して配信プロトコルを所有クラスにバインドします）、バッチ処理（`subscribeBatch`）、インターセプター（`addInterceptor`）、`throttle`/`debounce`、`dispose()` に加えて、履歴、メトリクス、スケジューリングの機能を追加します。コンストラクターは `{ wildcard?, delimiter?, concurrency? }` を受け取り、`wildcard: false` を指定しない限りワイルドカードが有効になります。区切り文字の階層をまたいで一致させるには `**` を使用します。

> **重要:** `EnhancedEventEmitter` 上で通常の `.emit(event, ...args)` を呼び出すと、throttle/debounce のチェックのみを行って直接 `super.emit()` に委譲されます。そのため、ワイルドカードリスナーのディスパッチ、`metadata` の付与、履歴・メトリクスの記録は**一切**行われません。これらの機能を使用する場合は、`emitEnhanced()`、`emitTyped()`、または `emitAcknowledged()` を使用してください。また、`EnhancedEventEmitter.emitReduce(event, data, initialValue, metadata?)` は基底クラスの `EventEmitter.emitReduce(event, ...args)` とは引数シグネチャが異なる点にもご注意ください。

## 履歴 {#history}

履歴機能は `EnhancedEventEmitter` に組み込まれています。有効化してから、クエリやリプレイを実行できます。

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();
bus.enableHistory({ maxSize: 1_000, ttl: 60_000 });   // options: { maxSize?, ttl?, filter?, storage? }

await bus.emitEnhanced('user.created', user);

await bus.getHistory({ event: 'user.*' });   // EventFilter: { event?, from?, to?, tags?, correlationId? }
await bus.replay({ event: 'user.created' });
// Re-fires matching events through the bus (useful for debugging / disaster recovery)
```

デフォルトでは `MemoryEventStorage`（上限付きバッファー）が使用されますが、`EventStorage` インターフェースを実装したカスタムの `storage` を渡すこともできます。手動で履歴機能を組み込みたい場合は、`EventHistory` / `MemoryEventStorage` クラスもエクスポートされています。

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

イベントごとの発行回数、エラー回数、レイテンシを記録します。基盤となるコレクタークラスは `MetricsCollector` としてエクスポートされています。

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

`ScheduleOptions` は `{ delay?, at?, cron?, retry? }` をサポートします。スケジュールされたすべての発行はメモリ上のみに保持され、プロセスの再起動時に失われます（オプションの `persistent` フィールドは TypeScript インターフェース上にのみ存在し、**実装されていません**）。スタンドアロンの `EventScheduler` クラス（`schedule(event, data, options, emitFn)`、`cancel(id)`、`cancelAll()`）もエクスポートされています。

## スタック内での利用箇所 {#where-its-used-in-the-stack}

| モジュール | 用途 |
| ---------- | ---- |
| `titan-events` | `EventsService` / `EventBusService` の基盤 |
| `titan-telemetry-relay` | テレメトリエントリ用の内部バス（EventEmitter のサブクラス） |
| Omnitron デーモン | サブシステム間のシグナリング |
| `titan-pm` | プロセスライフサイクルイベント（`process:crash`、`pool:scaled` など） |
| `titan-discovery` | ノードレジストリイベント |

## 本パッケージと `titan-events` の使い分け {#when-to-use-this-vs-titan-events}

| 用途・要件 | 使用するもの |
| ---------- | ------------ |
| 単一のクラスやモジュール内でプロセス内エミッターが必要な場合 | 本パッケージを直接使用 |
| DI、スキーマ検証、永続化を備えた Titan 統合モジュールが必要な場合 | [`titan-events`](../titan/modules/events.mdx) |
| At-least-once（少なくとも 1 回）配信を保証するプロセス間イベントが必要な場合 | [`titan-notifications`](../titan/modules/notifications.mdx) |

本パッケージが**プリミティブ**であり、`titan-events` はそれを囲むフレームワーク統合レイヤーです。

## パフォーマンス {#performance}

| 操作 | 時間 |
| ---- | ---- |
| 単一の同期 `emit()` | < 1 μs（Map ベースのリスナー検索） |
| N 個の非同期ハンドラーによる `emitParallel` | 最も遅いハンドラーの処理時間に依存 |
| N 個の非同期ハンドラーによる `emitSerial` | すべてのハンドラーの合計時間 + Promise のオーバーヘッド |
| ワイルドカード一致 | 発行ごとに O(handlers)（線形スキャン） |
| サブスクライブ / アンサブスクライブ | O(1) |

## 関連項目 {#see-also}

- [titan-events](../titan/modules/events.mdx) — 本パッケージ上に構築された Titan モジュール
- [common](./common.md) — 関連ユーティリティ（`pLimit` が同時実行数リミッターを支えています）
