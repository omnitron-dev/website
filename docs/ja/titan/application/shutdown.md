---
sidebar_position: 3
id: "ja/titan/application/shutdown"
slug: "/ja/docs/titan/application/shutdown"
title: "グレースフルシャットダウン"
description: "強制終了を保証する段階的なシャットダウン。"
locale: "ja"
canonicalId: "titan/application/shutdown"
canonicalSha256: "e5834d4900fc2ccc"
---

# グレースフルシャットダウン {#graceful-shutdown}

本番システムは、次の3つの状況でクリーンにシャットダウンできなければなりません。

1. オーケストレーターが `SIGTERM` を送信したとき（デプロイ、スケールダウン、再起動）。
2. オペレーターが Ctrl-C（`SIGINT`）を押したとき。
3. プロセススーパーバイザーがリロードを通知したとき（`SIGHUP`）。

Titan はこれら3つすべてを段階的シャットダウンコーディネーターで処理し、実行中の処理の有無にかかわらず `gracefulShutdownTimeout` 以内の強制終了を保証します。

## フック駆動のシャットダウン {#hook-driven-shutdown}

ほとんどのプロバイダーでは、シャットダウンタスクを直接登録する必要はありません。プロバイダーに `OnDestroy`（`onDestroy()` / `dispose()` / `@PreDestroy`）を実装し、モジュールレベルの停止処理には `@Module` クラスに `onStop(app)`（または `app.onStop(...)`）を実装してください。（Nexus DI は `@Injectable()` / `@Service()` プロバイダーに対して `onStop()` ではなく `onDestroy()` / `dispose()` を呼び出します。また、プロバイダーが `dispose()` と `onDestroy()` の両方を定義している場合は `dispose()` のみが実行されます。）

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnDestroy {
  async onDestroy() {
    await this.queue.drain();
    await this.metrics.flush();
  }
}
```

シャットダウンコーディネーターは、受信側の Netron 処理をドレインし、`app.onStop()` フックおよびカスタムシャットダウンタスクを実行し、依存関係の逆順で DI プロバイダーインスタンスの破棄（`onDestroy` / `dispose`）とモジュールの `onStop` / `onDestroy` フックを実行したうえで、最終的な強制終了の保証を適用します。

## シャットダウンのトリガー {#triggering-shutdown}

| 発生源                     | 効果                                                        |
| -------------------------- | ----------------------------------------------------------- |
| `await app.stop()`         | プログラムによる停止; 理由 = `ShutdownReason.Manual`        |
| `SIGTERM`                  | 標準的なオーケストレーター停止; 理由 = `SIGTERM`            |
| `SIGINT`                   | Ctrl-C; 理由 = `SIGINT`                                     |
| `SIGHUP`                   | リロード; 理由 = `SIGHUP`                                   |
| キャッチされない例外       | 理由 = `UncaughtException`                                  |
| 未処理の Promise 拒否      | 理由 = `UnhandledRejection`                                 |

停止理由（`ShutdownReason` 列挙型）：`Manual`、`SIGTERM`、`SIGINT`、`SIGHUP`、`Signal`、`UncaughtException`、`UnhandledRejection`、`Timeout`、`Error`、`Reload`、`Upgrade`、`Maintenance`。

## `app.stop()` のオプション {#appstop-options}

`IShutdownOptions` は `{ timeout?, drainTimeout?, force?, graceful?, signal? }` です（`drainTimeout` は設定されている場合、`TITAN_DRAIN_TIMEOUT_MS` がデフォルト値になります）。

```typescript
await app.stop({
  timeout:      10_000, // override gracefulShutdownTimeout for this call
  drainTimeout: 5_000,  // bound inbound Netron drain wait
  force:        false,  // true → swallow hook/task/module errors, push to Stopped
  graceful:     true,   // false → a module-stop error aborts (unless force)
});
```

`app.stop()` を直接呼び出した場合、シャットダウンタスクハンドラーおよび `ShutdownComplete` イベントには常に `ShutdownReason.Manual` が報告されます。理由のバリエーション（`SIGTERM`、`Maintenance` など）は `stop()` の `reason` フィールドからではなく、内部の `shutdown(reason)` エントリを呼び出すシグナル／プログラム経路から渡されます。

有限の正の `timeout` を指定し、`force` を未設定または `false` にして `app.stop({ timeout })` を直接呼び出すと、Titan は単一の単調増加デッドライン（`performance.now() + timeout`）を計算し、その残り時間をすべてのグレースフル停止フェーズで共有します。対象となるのは、受信側 Netron のドレイン、逆順の停止フック（上限 `Math.min(remaining, hook.timeout)`）、ユーザーシャットダウンタスク、DI インスタンスのティアダウン、モジュールの `onStop` および `onDestroy`、Netron トランスポートの停止、クリーンアップハンドラー、そして最終的なロガーフラッシュのターンです。デッドラインを使い切る同期的なイベントループのブロッキングは、制御が戻った時点で即座に検出されます。コンテナの破棄、モジュールのティアダウン、Netron の停止、またはクリーンアップ中に発生したデッドラインエラーは握りつぶされずに送出され、後続のクリーンアップハンドラーは開始されません。`force: true` を渡すと、ステップごとのベストエフォートタイムアウトが維持されます。シグナル駆動のシャットダウンでは、引き続き `gracefulShutdownTimeout`（デフォルト `30_000` ms）が使用されます。

## Netron 処理のドレイン {#draining-netron-work}

プロバイダーのティアダウン前に、受信ゲートは新しい呼び出し、プロパティの読み書き、および Netron タスクを `SHUTTING_DOWN` で拒否します。すでに受け付け済みの処理は、その結果またはエラーがトランスポートに書き込まれるまでカウントされ続けます。ドレインにはデッドラインがあるため、シャットダウン時間を超える処理の完了は保証できません。

接続が先に失われた場合、保留中の呼び出し元はリクエストタイムアウトを待つ代わりに、パケット ID を含む `TransportLostError` を受け取ります。失われたレスポンスからは、変更がコミットされたかどうかは分かりません。Netron は自動的な再実行を行いません。操作 ID または状態によって整合性を確認し、アプリケーションで定義されたべき等性契約のもとでのみリトライしてください。

Netron を停止すると、未完了のハンドシェイクおよび再接続タイマーもキャンセルされます。長期的なストリームおよびイベント購読は元の接続に紐づいているため、明示的に再オープンする必要があります。その接続を超えてメッセージを保持する必要がある場合は、永続的なジャーナルまたはアウトボックスを使用してください。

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

`ShutdownPriority` は数値列挙型です（小さいほど先に実行されます）：`First (0)`、`VeryHigh (10)`、`High (20)`、`AboveNormal (30)`、`Normal (50)`、`BelowNormal (70)`、`Low (80)`、`VeryLow (90)`、`Last (100)`。

### 完了とデッドライン {#completion-and-deadlines}

reject したシャットダウンハンドラーは完了したものとみなされます。それがクリティカルでない場合、Titan は失敗を記録してクリーンアップを続行します。一方、デッドラインを過ぎたハンドラーは、まだ書き込みや依存関係の使用を続けている可能性があります。`critical` が `false` であっても、その結果は不完全なシャットダウンとなります。後続のタスクおよび破棄フェーズは開始されず、シャットダウンは `LifecycleTimeoutError` で reject されます。スタンドアロンコントローラーは 0 以外の終了コードで終了します。失敗したフェーズでは `phase-finish` は送出されません。

すでに受け付けられた並列タスクは、フェーズの予算時間内に合流（join）されます。逐次タスクは、単調増加の `performance.now()` タイミングを使用してフェーズの残り予算時間を直接受け取ります（より短いタスクタイムアウトがある場合はそれが上限となります）。逐次タスクの開始前にフェーズの予算時間が切れた場合、`LifecycleController` は `taskName` なしで `phase-timeout` を送出して `LifecycleTimeoutError` をスローし、タスクの上限を超える同期ブロッキングも完了時に同様に報告されます。クリティカルな失敗ではその原因（cause）が保持され、複数の失敗は集約されます。Application は、二重のタイマーやテレメトリイベントからの推測なしに同じコントローラー結果を使用します。呼び出し元は、スタンドアロンコントローラーと Application のシャットダウンタスクのどちらを使用しても、同一の完了契約を受け取ります。

デッドラインは任意の JavaScript 処理を終了させたり、リモートへの書き込みを取り消したりすることはできません。組み込みホストは、不完全なシャットダウンを失敗として扱い、未完了の処理がまだアクセスしている可能性のあるリソースの再利用や破棄を避ける必要があります。明示的な強制停止ポリシーは、グレースフルな完了とは別個のものです。受信側の証跡またはべき等性契約なしに、タイムアウトしたビジネス上の副作用をリトライしないでください。

## スタンドアロンの `LifecycleController`（`@omnitron-dev/titan/lifecycle`） {#standalone-lifecycle-controller}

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

テストでは `setExitOverride(fn)` を使用することで、`LifecycleController` がテストランナープロセスを終了させる代わりに終了コードを報告するようになります。

## 強制終了の保証 {#the-hard-exit-guarantee}

コーディネーターはシャットダウン全体に対してウォッチドッグタイマーを実行します。

```typescript
gracefulShutdownTimeout: 30_000  // default
```

シャットダウンが完了する前にタイマーが発火すると、プロセスは 0 以外のコードで終了します。問題の起きているハンドラーがプロセスを永久に生かし続けることはできません。

> **これが重要な理由。** 接続がハーフクローズ状態のためハングしたたった 1 つの `await db.disconnect()` が、プロセス全体をデッドロックさせることがあります。本番環境では、これによってオーケストレーターの再起動ループが停止し、デプロイがハングして、オンコール担当者にアラートが飛ぶ事態になります。強制終了の方がはるかに優れています。強制終了は復旧可能ですが、無期限のハングは復旧できないためです。

## 自動バインドの無効化 {#disabling-auto-binding}

より大きな Node.js プロセス（テストハーネス、別のフレームワーク、Electron レンダラーなど）に Titan を組み込む場合は、`processHandlers: false` を設定して、Titan が `SIGTERM` / `SIGINT` / `SIGHUP` や致命的エラーハンドラーをバインドしないようにします（`app.stop()` はご自身で呼び出します）。`disableGracefulShutdown: true` は別個の設定であり、Titan のデフォルトのシャットダウンタスク（`flushLogs` と `StateSave`）の登録のみをスキップします。

```typescript
const app = await Application.create({
  modules:                 [AppModule],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

## 可観測性 {#observability}

シャットダウンコーディネーターは、Application イベントバスを通じて次のイベントを送出します。

| イベント                                | ペイロード                                    |
| --------------------------------------- | --------------------------------------------- |
| `ApplicationEvent.ShutdownStart`        | `{ reason, details }`                         |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`                                    |
| `ApplicationEvent.ShutdownTaskError`    | `{ task, error }`                             |
| `ApplicationEvent.ShutdownComplete`     | `{ reason, success }`                         |
| `ApplicationEvent.ShutdownError`        | `{ reason, error }`                           |

フェーズごとのタイミングは `ApplicationEvent.LifecyclePhaseEvent`（`phase`、`kind`、およびタイミングフィールドを持つ `LifecyclePhaseEvent`）を通じて通知され、ここが所要時間ヒストグラムを記録すべき箇所となります。本番環境で購読してシャットダウン結果を記録してください。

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

- **`onStop`/`onDestroy` の外で行う長時間実行処理。** シャットダウン時にクリーンアップが必要な処理は、`setTimeout` で開始するのではなく、ライフサイクルインターフェース経由でフックする必要があります。
- **シャットダウンタスク内でエラーをキャッチして続行すること。** 失敗したタスクは黙って握りつぶすのではなく、失敗させて（コーディネーターに次の処理へ進ませるかエスカレートさせる）ください。コーディネーターはすでに失敗を分離しています。
- **シャットダウン中に新しい非同期処理を生成すること。** フレームワークは、返却されない Promise を待機できません。シャットダウン中に何かを `setTimeout` すると、強制終了時に強制中断されます。
- **長時間のブロッキング同期コード。** コーディネーターがタイムアウトできるのは非同期処理のみです。30 秒間の同期的な CPU ループは中断されません。
