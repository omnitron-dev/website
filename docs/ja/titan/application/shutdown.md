---
sidebar_position: 3
id: "ja/titan/application/shutdown"
slug: "/ja/docs/titan/application/shutdown"
title: "グレースフルシャットダウン"
description: "強制終了を保証する段階的なシャットダウン。"
locale: "ja"
canonicalId: "titan/application/shutdown"
canonicalSha256: "a4f7299161014eb5"
---

# グレースフルシャットダウン {#graceful-shutdown}

本番システムは、次の 3 つの条件下でクリーンにシャットダウンできなければなりません。

1. オーケストレーターが `SIGTERM` を送信したとき（デプロイ、スケールダウン、再起動）。
2. オペレーターが Ctrl-C（`SIGINT`）を押したとき。
3. プロセススーパーバイザーがリロード（`SIGHUP`）を通知したとき。

Titan はこれら 3 つすべてを段階的なシャットダウンコーディネーターで処理し、実行中の処理の有無にかかわらず、`gracefulShutdownTimeout` 以内に必ず強制終了させることを保証します。

## フック駆動のシャットダウン {#hook-driven-shutdown}

ほとんどのプロバイダーでは、シャットダウンタスクを直接登録する必要はありません。プロバイダーに `OnDestroy`（`onDestroy()` / `dispose()` / `@PreDestroy`）を実装し、モジュールレベルの停止処理には `@Module` クラスに `onStop(app)` を実装する（または `app.onStop(...)` を使用する）だけです。（Nexus DI は `@Injectable()` / `@Service()` プロバイダーに対して `onStop()` ではなく `onDestroy()` / `dispose()` を呼び出します。また、プロバイダーが `dispose()` と `onDestroy()` の両方を定義している場合は、`dispose()` のみが実行されます。）

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnDestroy {
  async onDestroy() {
    await this.queue.drain();
    await this.metrics.flush();
  }
}
```

シャットダウンコーディネーターは、インバウンドの Netron 処理をドレインし、`app.onStop()` フックとカスタムシャットダウンタスクを実行し、依存関係の逆順で DI プロバイダーインスタンスの破棄（`onDestroy` / `dispose`）とモジュールの `onStop` / `onDestroy` フックを実行したうえで、最終的な強制終了を確実に執行します。

## シャットダウンのトリガー {#triggering-shutdown}

| トリガー元 | 動作 |
| --- | --- |
| `await app.stop()` | プログラムからの呼び出し。理由 = `ShutdownReason.Manual` |
| `SIGTERM` | 標準のオーケストレーター停止。理由 = `SIGTERM` |
| `SIGINT` | Ctrl-C。理由 = `SIGINT` |
| `SIGHUP` | リロード。`Application` では理由 = `ShutdownReason.Reload`（スタンドアロン `LifecycleController` では `'SIGHUP'` を使用） |
| 未捕捉の例外 | 理由 = `UncaughtException` |
| 未処理の Promise 拒否 | 理由 = `UnhandledRejection` |

理由（`ShutdownReason` 列挙型より）: `Manual`、`SIGTERM`、`SIGINT`、`SIGHUP`、`Signal`、`UncaughtException`、`UnhandledRejection`、`Timeout`、`Error`、`Reload`、`Upgrade`、`Maintenance`。

## `app.stop()` オプション {#appstop-options}

`IShutdownOptions` は `{ timeout?, drainTimeout?, force?, graceful?, signal? }` です（`drainTimeout` は設定されている場合、`TITAN_DRAIN_TIMEOUT_MS` がデフォルトになります）。

```typescript
await app.stop({
  timeout:      10_000, // override gracefulShutdownTimeout for this call
  drainTimeout: 5_000,  // bound inbound Netron drain wait
  force:        false,  // true → swallow hook/task/module errors, push to Stopped
  graceful:     true,   // false → a module-stop error aborts (unless force)
});
```

`app.stop()` を直接呼び出した場合、シャットダウンタスクハンドラーおよび `ShutdownComplete` イベントには常に `ShutdownReason.Manual` が報告されます。他の理由バリアント（`SIGTERM`、`Maintenance` など）は、`stop()` の `reason` フィールドからではなく、内部の `shutdown(reason)` エントリを呼び出すシグナルまたはプログラム経路から渡されます。

有限の正の `timeout` を指定し、`force` を未設定または `false` として `app.stop({ timeout })` を直接呼び出すと、Titan は単一の単調増加期限（`performance.now() + timeout`）を計算し、その残り時間バジェットをすべてのグレースフル停止フェーズで共有します。対象となるのは、インバウンド Netron ドレイン、逆順停止フック（上限は `Math.min(remaining, hook.timeout)`）、ユーザーシャットダウンタスク、DI インスタンスのティアダウン、モジュールの `onStop` と `onDestroy`、Netron トランスポート停止、クリーンアップハンドラー、および最終的なロガーフラッシュターンです。イベントループの同期ブロッキングによって期限を使い切った場合は制御が戻った直後に検出され、コンテナ破棄、モジュールティアダウン、Netron 停止、またはクリーンアップ中に発生した期限エラーは握りつぶされずにそのまま送出され、以降のクリーンアップハンドラーは開始されません。`force: true` を渡すと、ステップごとのベストエフォート型タイムアウトが維持されます。シグナル駆動のシャットダウンでは引き続き `gracefulShutdownTimeout`（デフォルト `30_000` ms）が使用されます。

## Netron 処理のドレイン {#draining-netron-work}

プロバイダーのティアダウン前に、インバウンドゲートは新しい呼び出し、プロパティの読み書き、および Netron タスクを `SHUTTING_DOWN` で拒否します。すでに受け付けられた処理は、結果またはエラーがトランスポートに書き込まれるまでカウントされたままになります。ドレインには期限があるため、シャットダウン時間を超える操作の完了を保証することはできません。

接続が先に切断された場合、待機中の呼び出し元はリクエストタイムアウトを待つ代わりに、パケット ID を含む `TransportLostError` を受け取ります。応答が失われた場合、変更（mutation）がコミットされたかどうかは分かりません。Netron は自動的にリプレイを行いません。操作 ID または状態によって整合性を確認し、アプリケーションで定義されたべき等性契約に基づいてのみリトライしてください。

Netron を停止すると、未完了のハンドシェイクと再接続タイマーもキャンセルされます。長期実行ストリームやイベントサブスクリプションは元の接続に属するため、明示的に再度開く必要があります。その接続を超えてメッセージを保持する必要がある場合は、永続ジャーナルまたはアウトボックスを使用してください。

## カスタムシャットダウンタスク {#custom-shutdown-tasks}

単一のプロバイダーに属さないタスクは、アプリケーションに直接登録します。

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

`ShutdownPriority` は数値列挙型（小さいほど先に実行）です: `First (0)`、`VeryHigh (10)`、`High (20)`、`AboveNormal (30)`、`Normal (50)`、`BelowNormal (70)`、`Low (80)`、`VeryLow (90)`、`Last (100)`。

### 完了と期限 {#completion-and-deadlines}

reject されたシャットダウンハンドラーは完了したものとみなされます。それが非クリティカル（noncritical）であれば、Titan は失敗を記録してクリーンアップを続行します。一方、期限切れになったハンドラーは、まだ書き込みを行っていたり依存関係を使用していたりする可能性があります。その結果は、`critical` が `false` であっても不完全なシャットダウンとなり、後続のタスクおよび破棄フェーズは開始されず、シャットダウンは `LifecycleTimeoutError` で reject されます。スタンドアロンコントローラーは非ゼロの終了コードで終了します。失敗したフェーズは `phase-finish` を発行しません。

すでに受け付けられた並列タスクは、フェーズバジェット内で結合（join）されます。順次タスクは、単調増加の `performance.now()` タイミングを使用して残りのフェーズバジェットを直接受け取ります（より短いタスクタイムアウトがある場合はそれが上限となります）。順次タスクが開始する前にフェーズバジェットが切れた場合、`LifecycleController` は `taskName` なしで `phase-timeout` を発行して `LifecycleTimeoutError` をスローし、タスクの上限を超える同期ブロッキングも同様に完了（settlement）時に報告されます。クリティカルな失敗はその原因を保持し、複数の失敗は集約されます。Application は 2 つ目のタイマーやテレメトリイベントからの推論を行うことなく、同じコントローラー結果を使用します。呼び出し元は、スタンドアロンコントローラーを使用するか Application のシャットダウンタスクを使用するかにかかわらず、同じ完了契約を受け取ります。

期限切れになっても、任意の JavaScript 実行を強制中断したりリモートへの書き込みを取り消したりすることはできません。組み込みホストは不完全なシャットダウンを失敗として扱い、未完了の処理がまだアクセスしている可能性のあるリソースを再利用または破棄しないようにする必要があります。明示的な強制停止ポリシーは、グレースフルな完了とは別個のものとして扱われます。タイムアウトした業務上の副作用を、受信側の証跡やべき等性契約なしにリトライしないでください。

## スタンドアロン `LifecycleController`（`@omnitron-dev/titan/lifecycle`） {#standalone-lifecycle-controller}

完全な Titan `Application` を起動しないスクリプトやワーカープロセスでも、`@omnitron-dev/titan/lifecycle` から同じ段階的シャットダウンコーディネーター（`LifecycleController`、`LifecycleTimeoutError`、`bucketOf`、`LifecycleControllerOptions`、`LifecyclePhase`、`LifecyclePhaseEvent`）を直接使用できます。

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

テストでは `new LifecycleController({ exitOverride: (code) => false })` に `exitOverride: (code) => false` を渡すことで、`LifecycleController` がテストランナープロセスを終了させる代わりに終了コードを報告するようにできます。

### 準備済み処理のゲーティング（`PreparedWork`） {#prepared-work-gating}

`@omnitron-dev/titan/lifecycle` は、検証済みのサービス提供世代（serving generation）のレディ状態が整うまで副作用を伴うバックグラウンド処理をゲート制御するための `PreparedWork` および `PreparedOperation` もエクスポートしています（Omnitron の `activation: 'after-ready'` プロセスフック `hooks.prepare(app, signal)` で使用されます）。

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

`PreparedWork.prepare(fn)` は `fn` に `AbortSignal` を渡し、返された `PreparedOperation`（`operationId`、`claim`、`activate`、`drain`）を検証し、失敗時には自動的にドレインします。確認済みのサービス提供世代のみが操作を有効化できるように `await work.activate()` の前に `await work.claim()` を呼び出し（重複した RPC 呼び出しは同じ結果に合流します）、シャットダウン中に準備済みまたは実行中の処理がクリーンに完了するようプロバイダーの破棄前に `await work.drain()` を呼び出してください。

## 強制終了の保証 {#the-hard-exit-guarantee}

コーディネーターはシャットダウン全体に対してウォッチドッグタイマーを実行します。

```typescript
gracefulShutdownTimeout: 30_000  // default
```

シャットダウンが完了する前にタイマーが発火すると、プロセスは非ゼロの終了コードで終了します。不正な動作をするハンドラーがプロセスを永遠に生かし続けることはできません。

> **これが重要な理由。** 接続が半閉状態（half-closed）になっているためにハングしたたった 1 つの `await db.disconnect()` が、プロセス全体をデッドロックさせる可能性があります。本番環境では、これによってオーケストレーターの再起動ループが停滞し、デプロイがハングし、オンコール担当者にページャー通知が飛ぶことになります。強制終了は圧倒的に優れた選択です。強制終了からは復旧できますが、無期限のハングからは復旧できないためです。

## 自動バインドの無効化 {#disabling-auto-binding}

Titan をより大きな Node.js プロセス（テストハーネス、別のフレームワーク、Electron レンダラーなど）内に組み込む場合は、`processHandlers: false` を設定して、Titan が `SIGTERM` / `SIGINT` / `SIGHUP` や致命的エラーハンドラーをバインドしないようにします（`app.stop()` はご自身で呼び出します）。`disableGracefulShutdown: true` はこれとは別であり、Titan の 3 つのデフォルトシャットダウンタスク（`ShutdownPriority.Last` の `flush-logs`、`ShutdownPriority.High` の `close-connections`、`ShutdownPriority.VeryHigh` の `save-state`）の初期登録をスキップするだけです。

```typescript
const app = await Application.create({
  modules:                 [AppModule],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

## オブザーバビリティ {#observability}

シャットダウンコーディネーターは、Application イベントバスを通じて次のイベントを発行します。

| イベント | ペイロード |
| --- | --- |
| `ApplicationEvent.ShutdownStart` | `{ reason, details }` |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }` |
| `ApplicationEvent.ShutdownTaskError` | `{ task, error }` |
| `ApplicationEvent.ShutdownComplete` | `{ reason, success }` |
| `ApplicationEvent.ShutdownError` | `{ reason, error }` |

フェーズごとのタイミングは `ApplicationEvent.LifecyclePhaseEvent`（`phase`、`kind`、およびタイミングフィールドを持つ `LifecyclePhaseEvent`）を通じて通知され、所要時間ヒストグラムの記録に適しています。本番環境で購読してシャットダウンの結果を記録してください。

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

- **`onStop`/`onDestroy` の外部での長時間実行処理。** シャットダウン時にクリーンアップが必要な処理はすべて、`setTimeout` で開始するのではなく、ライフサイクルインターフェース経由でフックする必要があります。
- **シャットダウンタスク内でエラーを捕捉して続行すること。** 失敗したタスクはエラーを黙って握りつぶすのではなく、そのまま失敗させるべきです（そしてコーディネーターに処理を続行させるかエスカレーションさせます）。コーディネーターはすでに失敗を分離して扱います。
- **シャットダウン中に新しい非同期処理をスポーンすること。** フレームワークは、返却されない Promise を待つことができません。シャットダウン中に `setTimeout` で何かを実行しても、強制終了時に打ち切られます。
- **長時間のブロッキング同期コード。** コーディネーターがタイムアウトできるのは非同期処理だけです。30 秒間の同期 CPU ループは中断されません。
