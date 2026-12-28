---
sidebar_position: 3
id: "ja/titan/application/shutdown"
slug: "/ja/docs/titan/application/shutdown"
title: "グレースフルシャットダウン"
description: "強制終了を保証する段階的なシャットダウン。"
locale: "ja"
canonicalId: "titan/application/shutdown"
canonicalSha256: "f99875d408b51cd2"
---

# グレースフルシャットダウン {#graceful-shutdown}

本番システムは、次の 3 つの条件下でクリーンにシャットダウンする必要があります。

1. オーケストレーターが `SIGTERM` を送信したとき（デプロイ、スケールダウン、再起動）。
2. オペレーターが Ctrl-C（`SIGINT`）を押したとき。
3. プロセススーパーバイザーがリロード（`SIGHUP`）を通知したとき。

Titan は、実行中の処理（in-flight work）の有無にかかわらず、`gracefulShutdownTimeout` 以内の強制終了を保証する段階的なシャットダウンコーディネーターによって、これら 3 つすべてを処理します。

## フック駆動シャットダウン {#hook-driven-shutdown}

ほとんどのプロバイダーでは、シャットダウンタスクを直接登録する必要はありません。代わりに `OnStop` や `OnDestroy` を実装します。

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnStop, OnDestroy {
  async onStop()    { await this.queue.drain(); }
  async onDestroy() { await this.metrics.flush(); }
}
```

シャットダウンコーディネーターは、依存関係の逆順で `onStop` を実行し、続いて同じ順序で `onDestroy` を実行したうえで、最終的に強制終了の保証を発行します。

## シャットダウンのトリガー {#triggering-shutdown}

| ソース | 動作・効果 |
| -------------------------- | ----------------------------------------------------------- |
| `await app.stop()` | プログラムによる停止。reason = `ShutdownReason.Manual` |
| `SIGTERM` | 標準的なオーケストレーターによる停止。reason = `SIGTERM` |
| `SIGINT` | Ctrl-C。reason = `SIGINT` |
| `SIGHUP` | リロード。reason = `SIGHUP` |
| キャッチされない例外 | reason = `UncaughtException` |
| 未処理の Rejection | reason = `UnhandledRejection` |

理由（`ShutdownReason` 列挙型）: `Manual`、`SIGTERM`、`SIGINT`、
`SIGHUP`、`Signal`、`UncaughtException`、`UnhandledRejection`、
`Timeout`、`Error`、`Reload`、`Upgrade`、`Maintenance`。

## `app.stop()` オプション {#appstop-options}

`IShutdownOptions` は `{ timeout?, force?, graceful?, signal? }` です。

```typescript
await app.stop({
  timeout:  10_000,   // override gracefulShutdownTimeout for this call
  force:    false,    // true → swallow hook/task/module errors, push to Stopped
  graceful: true,     // false → a module-stop error aborts (unless force)
});
```

`app.stop()` を直接呼び出した場合、シャットダウンタスクハンドラーおよび `ShutdownComplete` イベントには常に `ShutdownReason.Manual` が報告されます。その他の理由バリアント（`SIGTERM`、`Maintenance` など）は、`stop()` の `reason` フィールドからではなく、内部の `shutdown(reason)` エントリーを呼び出すシグナル／プログラム経路から渡されます。

有限かつ正の `timeout` を指定し、`force` を未指定または `false` にして `app.stop({ timeout })` を直接呼び出すと、Titan は単一の単調増加クロックによるデッドライン（`performance.now() + timeout`）を算出し、その残りバジェットをすべてのグレースフル停止フェーズで共有します。対象となるのは、受信 Netron ドレイン、逆順のストップフック（`Math.min(remaining, hook.timeout)` が上限）、ユーザーシャットダウンタスク、DI インスタンスのティアダウン、モジュールの `onStop` と `onDestroy`、Netron トランスポート停止、クリーンアップハンドラー、および最終のロガーフラッシュターンです。デッドラインを使い切る同期的なイベントループのブロッキングは、制御が戻った時点で即座に検出されます。コンテナーの破棄、モジュールのティアダウン、Netron の停止、またはクリーンアップ中に発生したデッドラインエラーは握りつぶされずに外部へ送出され、後続のクリーンアップハンドラーは開始されません。`force: true` を渡すと、ステップごとのベストエフォート型タイムアウトが維持されます。シグナル駆動のシャットダウンでは、引き続き `gracefulShutdownTimeout`（デフォルトは `30_000` ms）が使用されます。

## Netron の処理のドレイン {#draining-netron-work}

プロバイダーのティアダウン前に、インバウンドゲートは新しい呼び出し、プロパティの読み書き、および Netron タスクを `SHUTTING_DOWN` で拒否します。すでに受け入れ済みの処理は、その結果またはエラーがトランスポートに書き込まれるまでカウントされたままになります。ドレインにはデッドラインがあり、シャットダウンよりも長く存続する操作の完了を約束することはできません。

先に接続が失われた場合、保留中の呼び出し元はリクエストタイムアウトを待つ代わりに、パケット ID を含む `TransportLostError` を受け取ります。レスポンスが失われた場合、ミューテーションがコミットされたかどうかは判別できません。Netron はそれを自動的に再再生（リプレイ）しません。操作 ID や状態によって整合性を確認し、アプリケーションで定義されたべき等性契約のもとでのみリトライしてください。

Netron を停止すると、未完了のハンドシェイクと再接続タイマーもキャンセルされます。長期的なストリームやイベントサブスクリプションは元の接続に紐づいており、明示的に再オープンする必要があります。メッセージがその接続を超えて存続する必要がある場合は、永続的なジャーナルまたはアウトボックスを使用してください。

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

`ShutdownPriority` は数値の列挙型です（値が小さいほど先に実行されます）。
`First (0)`、`VeryHigh (10)`、`High (20)`、`AboveNormal (30)`、
`Normal (50)`、`BelowNormal (70)`、`Low (80)`、`VeryLow (90)`、
`Last (100)`。

### 完了とデッドライン {#completion-and-deadlines}

reject したシャットダウンハンドラーは、処理が完了したとみなされます。それが `critical` でない場合、Titan はその失敗を記録し、クリーンアップを続行します。一方、デッドラインを過ぎたハンドラーは、まだ書き込みを行っていたり依存関係を使用していたりする可能性があります。そのため、`critical` が `false` であってもその結果は不完全なシャットダウンとなり、後続のタスクや破棄フェーズは開始されず、シャットダウンは `LifecycleTimeoutError` で reject されます。スタンドアロンコントローラーは 0 以外の終了コードで終了します。失敗したフェーズは `phase-finish` を発行しません。

すでに開始された並列タスクはフェーズのバジェット内で合流（join）されます。順次タスクには、単調増加の `performance.now()` タイミングを用いてフェーズの残りバジェットが直接割り当てられます（より短いタスクタイムアウトが指定されている場合はそれが上限となります）。順次タスクが開始する前にフェーズのバジェットが切れた場合、`LifecycleController` は `taskName` なしで `phase-timeout` を発行し、`LifecycleTimeoutError` をスローします。タスクの上限を超えた同期的なブロッキングも同様に、完了確定（settlement）時に報告されます。クリティカルな失敗では元の原因が保持され、複数の失敗は集約されます。`Application` は同じコントローラーの結果を使用しており、2 つ目のタイマーやテレメトリーイベントからの推論には依存しません。呼び出し元は、スタンドアロンコントローラーを使用する場合でも `Application` のシャットダウンタスクを使用する場合でも、同じ完了契約を受け取ります。

デッドラインによって任意の JavaScript を強制終了したり、リモートの書き込みを取り消したりすることはできません。組み込みホストは、不完全なシャットダウンを失敗として扱い、未完了の処理がまだアクセスしている可能性のあるリソースの再利用や破棄を避ける必要があります。明示的な強制停止ポリシーは、グレースフルな完了とは別個のものです。受信側の証跡やべき等性契約なしに、タイムアウトした業務上の副作用をリトライしないでください。

## スタンドアロン `LifecycleController`（`@omnitron-dev/titan/lifecycle`） {#standalone-lifecycle-controller}

完全な Titan の `Application` を起動しないスクリプトやワーカープロセスでも、`@omnitron-dev/titan/lifecycle` から同じ段階的シャットダウンコーディネーターを直接使用できます（`LifecycleController`、`LifecycleTimeoutError`、`bucketOf`、`LifecycleControllerOptions`、`LifecyclePhase`、`LifecyclePhaseEvent`）。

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

テストでは `setExitOverride(fn)` を使用することで、`LifecycleController` がテストランナープロセスを終了させる代わりに終了コードを報告するようにできます。

## 強制終了の保証 {#the-hard-exit-guarantee}

コーディネーターは、シャットダウン全体に対してウォッチドッグタイマーを実行します。

```typescript
gracefulShutdownTimeout: 30_000  // default
```

シャットダウンが完了する前にタイマーが発火すると、プロセスは 0 以外の終了コードで終了します。不正な振る舞いをするハンドラーがプロセスを永続的に生かし続けることはできません。

> **これが重要である理由。** 接続がハーフクローズ状態になっているために `await db.disconnect()` が 1 つハングしただけでも、プロセス全体がデッドロックする可能性があります。本番環境では、これによりオーケストレーターの再起動ループが停滞し、デプロイがハングして、オンコール担当者にアラートが飛びます。強制終了は明確に優れています。強制終了からは復旧できますが、無期限のハングからは復旧できないからです。

## 自動バインドの無効化 {#disabling-auto-binding}

より大きな Node.js プロセス（テストハーネス、別のフレームワーク、Electron レンダラーなど）の内部に Titan を組み込む場合は、`disableGracefulShutdown: true` を設定してください。Titan はシグナルハンドラーをバインドしなくなるため、ご自身で `app.stop()` を呼び出してください。

```typescript
const app = await Application.create({
  modules: [AppModule],
  disableGracefulShutdown: true,
});
```

## オブザーバビリティ {#observability}

シャットダウンコーディネーターは、Application イベントバスを通じて次のイベントを発行します。

| イベント | ペイロード |
| ------------------------------------ | --------------------------------------------- |
| `ApplicationEvent.ShutdownStart` | `{ reason, details }` |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }` |
| `ApplicationEvent.ShutdownTaskError` | `{ task, error }` |
| `ApplicationEvent.ShutdownComplete` | `{ reason, success }` |
| `ApplicationEvent.ShutdownError` | `{ reason, error }` |

フェーズごとのタイミング情報は `ApplicationEvent.LifecyclePhaseEvent`（`phase`、`kind`、およびタイミングフィールドを持つ `LifecyclePhaseEvent`）を通じて流れるため、所要時間のヒストグラムの計測にはこちらを使用します。本番環境で購読して、シャットダウンの結果を記録してください。

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

## アンチパターン {#anti-patterns}

- **`onStop`/`onDestroy` の外側での長時間実行処理。** シャットダウン時にクリーンアップが必要な処理はすべて、`setTimeout` で開始するのではなく、ライフサイクルインターフェース経由でフックしてください。
- **シャットダウンタスク内でエラーをキャッチして続行すること。** 失敗したタスクは黙って握りつぶすのではなく、失敗させて（コーディネーターが次の処理へ進めるかエスカレーションできるようにして）ください。コーディネーターはすでに失敗を分離して扱います。
- **シャットダウン中に新しい非同期処理を生成すること。** フレームワークは、返却されない Promise を待機できません。シャットダウン中に `setTimeout` で何かをスケジュールしても、強制終了時に破棄されます。
- **長時間のブロッキング同期コード。** コーディネーターがタイムアウトさせられるのは非同期処理のみです。30 秒間の同期的な CPU ループは中断されません。
