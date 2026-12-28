---
sidebar_position: 4
id: "ja/utilities/eventemitter"
slug: "/ja/docs/utilities/eventemitter"
title: "イベントエミッター"
description: "並列・直列・リデュースパターンを備えた非同期イベントエミッター。"
locale: "ja"
canonicalId: "utilities/eventemitter"
canonicalSha256: "fd6ee606235d437f"
---

# @omnitron-dev/eventemitter {#omnitron-dev-eventemitter}

```bash
pnpm add @omnitron-dev/eventemitter
```

Node、Bun、およびブラウザーで動作する非同期ファーストのイベントエミッターです（`eventemitter3` に依存しない独自実装）。標準の同期エミッターに並列（parallel）、直列（serial）、リデュース（reduce）の発行パターンを追加し、さらにワイルドカード、履歴、メトリクス、スケジューリングを備えた `EnhancedEventEmitter` サブクラスを提供します。

`packages/eventemitter/src/` に基づいて検証済みです。

## なぜ単なる同期エミッターでは不十分なのか {#why-not-just-a-plain-sync-emitter}

Node 組み込みの `EventEmitter` は、登録順にハンドラーを**同期的**に呼び出します。これでは、よくある次の2つのケースに対応できません。

1. **並列実行が必要な非同期ハンドラー** — 同期的な emit では待機（await）が行われず、Promise が `.emit()` をすり抜けてしまいます。
2. **派生結果を生成する非同期ハンドラー** — 結果をリデュース（集約）する組み込みの仕組みがありません。

本パッケージはこれら両方の課題を解決します。標準の `on` / `once` / `emit` / `off` API サーフェスはそのまま維持され、非同期の `emit*` メソッドが追加されています。

## クイックスタート {#quick-start}

```typescript
import { EventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EventEmitter();

bus.on('user.created', async (user) => {
  await sendWelcomeEmail(user);
});

await bus.emitParallel('user.created', newUser);
```

> 基底の `EventEmitter` はイベントマップに対するジェネリック型では**なく**、緩やかな `(event, ...args)` の型付けを使用します。型安全なマップ済みイベント（`emitTyped`）、ワイルドカード、履歴、およびメトリクスを利用する場合は、後述の `EnhancedEventEmitter<TEventMap>` を使用してください。

## 4つの発行パターン {#four-emission-patterns}

| メソッド | 動作 | ユースケース |
| ------ | ---- | ------------ |
| `emit(event, ...args)` | 同期的、`boolean` を返す | ファイア・アンド・フォーゲット、同期ハンドラー |
| `emitParallel(event, ...args)` | すべてのハンドラーを同時に待機し、結果の配列に解決される | 独立した副作用（メール送信 + ログ記録 + アナリティクス） |
| `emitSerial(event, ...args)` | 登録順にハンドラーを1つずつ待機し、結果の配列に解決される | 順序が重要なパイプライン |
| `emitReduce(event, ...args)` | ハンドラーを連鎖させ、各ハンドラーが前の戻り値を受け取る | ミドルウェアを通じて結果を構築する処理 |
| `emitReduceRight(event, ...args)` | `emitReduce` と同様だが逆順で実行される | 右結合のパイプライン |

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

イベント名の後に渡す引数が初期値（シード）となり、各ハンドラーは前のハンドラーの**戻り値**を引数として受け取ります（ミドルウェア形式）。

## 同時実行数の制御 {#concurrency-control}

```typescript
const bus = new EventEmitter(3);     // or: bus.setConcurrency(3)

bus.on('image.process', heavyTransform);

// Even if you emit 100 events in a tight loop, at most 3
// instances of heavyTransform run concurrently.
for (const img of images) {
  bus.emitParallel('image.process', img);
}
```

限られたリソース（データベース接続、サードパーティ API、CPU バウンドな処理など）にアクセスするハンドラーが殺到するのを防ぐのに役立ちます。

## サブスクリプション管理 {#subscription-management}

```typescript
const unsubscribe = bus.subscribe('user.created', handler);
// later:
unsubscribe();

// Or use once:
bus.once('user.created', handleFirstOnly);
```

`subscribe()` は `() => void` を返すため、React の `useEffect` クリーンアップ処理において `.off()` よりも簡潔に記述できます。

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

`EnhancedEventEmitter<TEventMap>`（`EventEmitter` のサブクラス）は、ワイルドカードと名前空間のハンドリング、型付きマップ（`onTyped`、`emitTyped`）、拡張ハンドラー（`onEnhanced`、`subscribeEnhanced`）、確認応答付き配信（`emitAcknowledged`）、バッチ処理（`subscribeBatch`）、インターセプター（`addInterceptor`）、`throttle` / `debounce`、`dispose()`、さらに履歴、メトリクス、スケジューリング機能を追加します。コンストラクターは `{ wildcard?, delimiter?, concurrency? }` を受け取り、`wildcard: false` を指定しない限りワイルドカードが有効になります。区切り文字の階層をまたいで一致させるには `**` を使用します。

> **重要:** `EnhancedEventEmitter` で通常の `.emit(event, ...args)` を呼び出した場合、throttle/debounce のチェックのみを行って直接 `super.emit()` に委譲されます。ワイルドカードリスナーのディスパッチ、`metadata` の付与、履歴・メトリクスの記録は**一切行われません**。これらの機能を利用するには `emitEnhanced()`、`emitTyped()`、または `emitAcknowledged()` を使用してください。また、`EnhancedEventEmitter.emitReduce(event, data, initialValue, metadata?)` は、基底の `EventEmitter.emitReduce(event, ...args)` とは引数のシグネチャが異なる点にもご注意ください。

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

デフォルトでは `MemoryEventStorage`（境界付きバッファー）によって管理されます。`EventStorage` インターフェースを実装したカスタムの `storage` を渡すことも可能です。履歴機能を手動で組み込みたい場合は、エクスポートされている `EventHistory` / `MemoryEventStorage` クラスも利用できます。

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

イベントごとの実行回数、エラー回数、レイテンシを計測します。基盤となるコレクタークラスは `MetricsCollector` としてエクスポートされています。

## スケジュール実行 {#scheduled-emissions}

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

`ScheduleOptions` は `{ delay?, at?, cron?, retry? }` をサポートしています。スケジュールされたすべての発行はメモリ上のみに保持されるため、プロセスの再起動時に失われます（TypeScript インターフェース上にはオプションの `persistent` フィールドが存在しますが、**未実装**です）。スタンドアロンの `EventScheduler` クラス（`schedule(event, data, options, emitFn)`、`cancel(id)`、`cancelAll()`）もエクスポートされています。

## スタック内での利用箇所 {#where-its-used-in-the-stack}

| モジュール | 用途 |
| ---------- | ---- |
| `titan-events` | `EventsService` / `EventBusService` の基盤 |
| `titan-telemetry-relay` | テレメトリーエントリ用の内部バス（EventEmitter のサブクラス） |
| Omnitron デーモン | サブシステム間のシグナリング |
| `titan-pm` | プロセスライフサイクルイベント（`process:crash`、`pool:scaled` など） |
| `titan-discovery` | ノードレジストリイベント |

## 本パッケージと `titan-events` の使い分け {#when-to-use-this-vs-titan-events}

| 要件 | 使用するパッケージ |
| ---- | ------------------ |
| 単一のクラス／モジュール内でプロセス内エミッターが必要 | 本パッケージを直接使用 |
| DI、スキーマ検証、永続化を備えた Titan 統合モジュールが必要 | [`titan-events`](../titan/modules/events.mdx) |
| 少なくとも1回の配信（at-least-once delivery）を伴うプロセス間イベントが必要 | [`titan-notifications`](../titan/modules/notifications.mdx) |

本パッケージは**プリミティブ**であり、`titan-events` はそれをラップするフレームワーク統合モジュールです。

## パフォーマンス {#performance}

| 操作 | 時間 |
| ---- | ---- |
| 単一の同期 `emit()` | < 1 μs（Map ベースのリスナールックアップ） |
| N 個の非同期ハンドラーに対する `emitParallel` | 最も遅いハンドラーの処理時間に依存 |
| N 個の非同期ハンドラーに対する `emitSerial` | 全ハンドラーの処理時間の合計 + Promise のオーバーヘッド |
| ワイルドカード一致 | 発行ごとに O(ハンドラー数)（線形探索） |
| サブスクライブ／アンサブスクライブ | O(1) |

## 関連項目 {#see-also}

- [titan-events](../titan/modules/events.mdx) — 本パッケージ上に構築された Titan モジュール
- [common](./common.md) — 関連ユーティリティ（`pLimit` が同時実行数リミッターを支えています）
