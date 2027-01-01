---
sidebar_position: 3
id: "ja/titan/application/shutdown"
slug: "/ja/docs/titan/application/shutdown"
title: "グレースフルシャットダウン"
description: "強制終了を保証する段階的なシャットダウン。"
locale: "ja"
canonicalId: "titan/application/shutdown"
canonicalSha256: "d0fad211651e770b"
---

# グレースフルシャットダウン {#graceful-shutdown}

本番システムは、次の3つの状況においてクリーンにシャットダウンする必要があります。

1. オーケストレーターが `SIGTERM` を送信したとき（デプロイ、スケールダウン、再起動）。
2. オペレーターが Ctrl-C（`SIGINT`）を押したとき。
3. プロセススーパーバイザーがリロードを通知したとき（`SIGHUP`）。

Titan は、実行中の処理の有無にかかわらず、`gracefulShutdownTimeout` 以内の強制終了を保証する段階的なシャットダウンコーディネーターによって、これら3つすべてを処理します。

## フック駆動シャットダウン {#hook-driven-shutdown}

ほとんどのプロバイダーでは、シャットダウンタスクを直接登録する必要はありません。プロバイダーには `OnDestroy`（`onDestroy()` / `dispose()` / `@PreDestroy`）を実装し、モジュールレベルの停止処理には `@Module` クラスに `onStop(app)`（または `app.onStop(...)`）を実装します。（Nexus DI は `@Injectable()` / `@Service()` プロバイダーに対して `onStop()` ではなく `onDestroy()` / `dispose()` を呼び出します。プロバイダーが `dispose()` と `onDestroy()` の両方を定義している場合は、`dispose()` のみが実行されます。）

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnDestroy {
  async onDestroy() {
    await this.queue.drain();
    await this.metrics.flush();
  }
}
```

シャットダウンコーディネーターは、インバウンドの Netron 処理をドレインし、`app.onStop()` フックおよびカスタムシャットダウンタスクを実行したうえで、DI プロバイダーインスタンスの破棄（`onDestroy` / `dispose`）とモジュールの `onStop` / `onDestroy` フックを依存関係の逆順で実行し、最後に強制終了の保証を適用します。

## シャットダウンのトリガー {#triggering-shutdown}

| 発生元                     | 効果                                                         |
| -------------------------- | ------------------------------------------------------------ |
| `await app.stop()`         | プログラムによる停止。reason = `ShutdownReason.Manual`       |
| `SIGTERM`                  | 標準的なオーケストレーターによる停止。reason = `SIGTERM`     |
| `SIGINT`                   | Ctrl-C。reason = `SIGINT`                                    |
| `SIGHUP`                   | リロード。reason = `SIGHUP`                                  |
| キャッチされない例外       | reason = `UncaughtException`                                 |
| 未処理の Promise 拒否      | reason = `UnhandledRejection`                                |

停止理由（`ShutdownReason` 列挙型）: `Manual`、`SIGTERM`、`SIGINT`、`SIGHUP`、`Signal`、`UncaughtException`、`UnhandledRejection`、`Timeout`、`Error`、`Reload`、`Upgrade`、`Maintenance`。

## `app.stop()` オプション {#appstop-options}

`IShutdownOptions` は `{ timeout?, drainTimeout?, force?, graceful?, signal? }` です（`drainTimeout` は `TITAN_DRAIN_TIMEOUT_MS` が設定されている場合、その値をデフォルトとして使用します）。

```typescript
await app.stop({
  timeout:      10_000, // override gracefulShutdownTimeout for this call
  drainTimeout: 5_000,  // bound inbound Netron drain wait
  force:        false,  // true → swallow hook/task/module errors, push to Stopped
  graceful:     true,   // false → a module-stop error aborts (unless force)
});
```

`app.stop()` を直接呼び出した場合、シャットダウンタスクハンドラーおよび `ShutdownComplete` イベントには常に `ShutdownReason.Manual` が報告されます。他の停止理由のバリアント（`SIGTERM`、`Maintenance` など）は、`stop()` の `reason` フィールドからではなく、内部の `shutdown(reason)` エントリーを呼び出すシグナル／プログラム経路から渡されます。

有限の正の `timeout` を指定し、`force` を未指定または `false` にして `app.stop({ timeout })` を直接呼び出すと、Titan は単一の単調増加デッドライン（`performance.now() + timeout`）を計算し、その残り時間バジェットをすべてのグレースフル停止フェーズで共有します。対象となるのは、インバウンド Netron ドレイン、逆順の停止フック（`Math.min(remaining, hook.timeout)` で上限設定）、ユーザーシャットダウンタスク、DI インスタンスのティアダウン、モジュールの `onStop` および `onDestroy`、Netron トランスポート停止、クリーンアップハンドラー、そして最終のロガーフラッシュターンです。デッドラインを使い切るような同期的なイベントループのブロッキングは、制御が戻った時点で即座に検出されます。コンテナの破棄、モジュールのティアダウン、Netron の停止、またはクリーンアップ中に発生したデッドラインエラーは握りつぶされずにそのまま送出され、後続のクリーンアップハンドラーは開始されません。`force: true` を渡した場合は、ステップごとのベストエフォート型タイムアウトが維持されます。シグナル駆動のシャットダウンでは、引き続き `gracefulShutdownTimeout`（デフォルト `30_000` ms）が使用されます。

## Netron の処理のドレイン {#draining-netron-work}

プロバイダーのティアダウン前に、インバウンドゲートは新しい呼び出し、プロパティの読み書き、および Netron タスクを `SHUTTING_DOWN` で拒否します。すでに受け入れ済みの処理は、その結果またはエラーがトランスポートに書き込まれるまでカウントされ続けます。ドレインにはデッドラインがあり、シャットダウン時間を超えて続く処理の完了を保証することはできません。

先に接続が失われた場合、待機中の呼び出し元はリクエストタイムアウトを待つ代わりに、パケット ID を含む `TransportLostError` を受け取ります。レスポンスが失われた場合、変更がコミットされたかどうかは判別できません。Netron はそれを自動的に再実行（リプレイ）しません。操作 ID または状態によって整合性を確認し、アプリケーションで定義されたべき等性コントラクトのもとでのみリトライしてください。

Netron を停止すると、未完了のハンドシェイクと再接続タイマーもキャンセルされます。長期的なストリームとイベントサブスクリプションは元の接続に属するため、明示的に再開する必要があります。メッセージをその接続を超えて存続させる必要がある場合は、永続的なジャーナルまたはアウトボックスを使用してください。

## カスタムシャットダウンタスク {#custom-shutdown-tasks}

特定の単一プロバイダーに属さないタスクは、アプリケーションに直接登録します。

```typescript
import { ShutdownPriority } from '@omnitron-dev/titan';

app.registerShutdownTask({
  id:       'audit.flush',
  name:     'Flush audit log',
  priority: ShutdownPriority.High,
  timeout:  5_000,
  handler:  async () => {
    await auditClient.flush();
  },
});

// Later, if you no longer want this task:
app.unregisterShutdownTask('audit.flush');
```

`ShutdownPriority` は数値列挙型（値が小さいほど先に実行）です：`First (0)`、`VeryHigh (10)`、`High (20)`、`AboveNormal (30)`、`Normal (50)`、`BelowNormal (70)`、`Low (80)`、`VeryLow (90)`、`Last (100)`。

### 完了とデッドライン {#completion-and-deadlines}

reject されたシャットダウンハンドラーは終了したものとみなされます。それがクリティカルでない場合、Titan は失敗を記録してクリーンアップを続行します。一方、デッドラインが切れたハンドラーは、まだ書き込みを行っていたり依存関係を使用していたりする可能性があります。その結果は `critical` が `false` であっても不完全なシャットダウンとなり、後続のタスクおよび破棄フェーズは開始されず、シャットダウンは `LifecycleTimeoutError` で reject されます。スタンドアロンコントローラーは非ゼロの終了コードで終了します。失敗したフェーズでは `phase-finish` は発行されません。

すでに受け入れられた並列タスクは、フェーズのバジェット内で合流（join）されます。順次タスクは、単調増加の `performance.now()` 計測を使用して、フェーズの残りバジェットをそのまま受け取ります（より短いタスクタイムアウトがある場合はそちらで上限が設定されます）。順次タスクの開始前にフェーズバジェットが切れた場合、`LifecycleController` は `taskName` なしで `phase-timeout` を発行して `LifecycleTimeoutError` をスローします。タスクの上限を超える同期的なブロッキングも、同様に完了時に報告されます。クリティカルな失敗では元の原因（cause）が保持され、複数の失敗は集約されます。Application は2つ目のタイマーやテレメトリーイベントからの推測を使わず、同じコントローラー結果を使用します。スタンドアロンコントローラーを使う場合でも Application のシャットダウンタスクを使う場合でも、呼び出し元は同じ完了コントラクトを受け取ります。

デッドラインは任意の JavaScript を強制終了したり、リモートの書き込みを取り消したりすることはできません。組み込みホストは不完全なシャットダウンを失敗として扱い、未完了の処理がまだアクセスしている可能性のあるリソースの再利用や破棄を避ける必要があります。明示的な強制停止ポリシーは、グレースフルな完了とは別個のものとして扱われます。受信側の証跡またはべき等性コントラクトなしに、タイムアウトした業務上の副作用をリトライしないでください。

## スタンドアロン `LifecycleController`（`@omnitron-dev/titan/lifecycle`） {#standalone-lifecycle-controller}

完全な Titan `Application` を起動しないスクリプトやワーカープロセスでも、`@omnitron-dev/titan/lifecycle` から同じ段階的シャットダウンコーディネーターを直接使用できます（`LifecycleController`、`LifecycleTimeoutError`、`bucketOf`、`LifecycleControllerOptions`、`LifecyclePhase`、`LifecyclePhaseEvent`）。

```typescript
import {
  LifecycleController,
  LifecycleTimeoutError,
  bucketOf,
} from '@omnitron-dev/titan/lifecycle';

const lifecycle = new LifecycleController({
  bucketTimeoutMs: 10_000,
  totalTimeoutMs: 30_000,
  onPhaseEvent: (ev) => {
    console.info(ev.phase, ev.kind);
  },
});

const drainPhase = bucketOf(20); // maps numeric priority to its LifecyclePhase bucket
lifecycle.register({
  id: 'drain-worker',
  name: `drain-worker (${drainPhase})`,
  priority: 20,
  handler: async () => {
    // flush buffers and close connections
  },
});

lifecycle.installSignalHandlers();

export async function stopWorker() {
  try {
    await lifecycle.shutdown('manual');
  } catch (err) {
    if (err instanceof LifecycleTimeoutError) throw err;
    throw err;
  }
}
```

テストでは `setExitOverride(fn)` を使用して、`LifecycleController` がテストランナープロセスを終了させる代わりに終了コードを報告するようにしてください。

### 準備済み処理のゲート制御（`PreparedWork`） {#prepared-work-gating}

`@omnitron-dev/titan/lifecycle` は、検証済みのサービス世代（serving-generation）の準備完了を条件に副作用のあるバックグラウンド処理をゲート制御するための `PreparedWork` と `PreparedOperation` もエクスポートしています（Omnitron の `activation: 'after-ready'` プロセスフック `hooks.prepare(app, signal)` で使用されます）。

```typescript
import { PreparedWork, type PreparedOperation } from '@omnitron-dev/titan/lifecycle';

export async function runPreparedPoller(operationId: string) {
  const work = await PreparedWork.prepare(async (): Promise<PreparedOperation> => ({
    operationId,
    claim:    async () => 'claimed',
    activate: async () => { /* start polling once all workers & probes pass */ },
    drain:    async () => { /* stop accepting work & await active cycle */ },
  }));

  await work.claim();
  await work.activate();
  await work.drain();
}
```

`PreparedWork.prepare(fn)` は `fn` に `AbortSignal` を渡し、返された `PreparedOperation`（`operationId`、`claim`、`activate`、`drain`）を検証して、失敗時には自動的にドレインを行います。確認済みのサービス世代のみが操作を有効化できるように、`await work.activate()` の前に `await work.claim()` を呼び出し（繰り返しの RPC 呼び出しは同じ結果に合流します）、シャットダウン時に準備済みまたは実行中の処理がクリーンに終了するように、プロバイダーの破棄前に `await work.drain()` を呼び出してください。

## 強制終了の保証 {#the-hard-exit-guarantee}

コーディネーターは、シャットダウン全体に対してウォッチドッグタイマーを実行します。

```typescript
gracefulShutdownTimeout: 30_000  // default
```

シャットダウンが完了する前にタイマーが発火すると、プロセスは非ゼロの終了コードで終了します。不正な動作をするハンドラーがプロセスを永遠に生き続けさせることはできません。

> **なぜこれが重要か。** ハーフクローズ状態の接続によってハングしたたった 1 つの `await db.disconnect()` が、プロセス全体をデッドロックさせることがあります。本番環境では、これによってオーケストレーターの再起動ループが停止し、デプロイがハングし、オンコール担当者にアラートが飛びます。強制終了のほうが明確に優れています。強制終了は復旧可能ですが、無期限のハングは復旧できないためです。

## 自動バインディングの無効化 {#disabling-auto-binding}

より大きな Node.js プロセス（テストハーネス、他のフレームワーク、Electron レンダラーなど）の内部に Titan を組み込む場合は、`processHandlers: false` を設定して、Titan が `SIGTERM` / `SIGINT` / `SIGHUP` や致命的エラーハンドラーをバインドしないようにします（`app.stop()` はご自身で呼び出します）。`disableGracefulShutdown: true` は別の設定であり、Titan のデフォルトのシャットダウンタスク（`flushLogs` と `StateSave`）の初期登録をスキップするだけです。

```typescript
const app = await Application.create({
  modules:                 [AppModule],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

## 可観測性 {#observability}

シャットダウンコーディネーターは、Application イベントバスを通じて以下のイベントを発行します。

| イベント                                | ペイロード                                    |
| --------------------------------------- | --------------------------------------------- |
| `ApplicationEvent.ShutdownStart`        | `{ reason, details }`                         |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`                                    |
| `ApplicationEvent.ShutdownTaskError`    | `{ task, error }`                             |
| `ApplicationEvent.ShutdownComplete`     | `{ reason, success }`                         |
| `ApplicationEvent.ShutdownError`        | `{ reason, error }`                           |

フェーズごとのタイミング情報は `ApplicationEvent.LifecyclePhaseEvent`（`phase`、`kind`、およびタイミングフィールドを持つ `LifecyclePhaseEvent`）を通じて通知され、所要時間ヒストグラムの記録に適しています。本番環境で購読してシャットダウン結果を記録してください。

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.recordTyped('counter', 'app_shutdown_total', {
    app:     'my-api',
    reason,
    success: String(success),
  }, 1);
});
```

## アンチパターン {#anti-patterns}

- **`onStop` / `onDestroy` の外側での長時間実行処理。** シャットダウン時にクリーンアップが必要な処理はすべて、`setTimeout` で開始するのではなく、ライフサイクルインターフェース経由でフックする必要があります。
- **シャットダウンタスクでエラーをキャッチしてそのまま続行すること。** 失敗したタスクは黙って握りつぶすのではなく、失敗させる（そしてコーディネーターに処理を進めさせるかエスカレーションさせる）必要があります。コーディネーターはすでに失敗を分離して扱います。
- **シャットダウン中に新しい非同期処理を生成すること。** フレームワークは、返却されていない Promise を待機できません。シャットダウン中に何かを `setTimeout` で遅延実行しても、強制終了時に強制停止されます。
- **長時間のブロッキング同期コード。** コーディネーターがタイムアウトできるのは非同期処理のみです。30秒間の同期的な CPU ループは中断されません。
