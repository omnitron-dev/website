---
sidebar_position: 3
id: "ja/titan/application/shutdown"
slug: "/ja/docs/titan/application/shutdown"
title: "グレースフルシャットダウン"
description: "強制終了を保証する段階的なシャットダウン。"
locale: "ja"
canonicalId: "titan/application/shutdown"
canonicalSha256: "62ecab78fe7b508c"
---

# グレースフルシャットダウン {#graceful-shutdown}

本番システムは、次の3つの条件下でクリーンにシャットダウンできなければなりません。

1. オーケストレーターが `SIGTERM` を送信したとき（デプロイ、スケールダウン、再起動）。
2. オペレーターが Ctrl-C（`SIGINT`）を押したとき。
3. プロセススーパーバイザーがリロードシグナル（`SIGHUP`）を送信したとき。

Titan はこれら3つすべてを段階的なシャットダウンコーディネーターで処理し、実行中の処理の有無にかかわらず `gracefulShutdownTimeout` 以内の強制終了を保証します。

## フック駆動のシャットダウン {#hook-driven-shutdown}

ほとんどのプロバイダーでは、シャットダウンタスクを直接登録する必要はありません。代わりに `OnStop` や `OnDestroy` を実装します。

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnStop, OnDestroy {
  async onStop()    { await this.queue.drain(); }
  async onDestroy() { await this.metrics.flush(); }
}
```

シャットダウンコーディネーターは依存関係の逆順で `onStop` を実行し、次に同じ順序で `onDestroy` を実行したあと、最終的な強制終了保証を発行します。

## シャットダウンのトリガー {#triggering-shutdown}

| トリガー                   | 結果                                                        |
| -------------------------- | ----------------------------------------------------------- |
| `await app.stop()`         | プログラムからの停止。理由 = `ShutdownReason.Manual`        |
| `SIGTERM`                  | 標準のオーケストレーター停止。理由 = `SIGTERM`              |
| `SIGINT`                   | Ctrl-C。理由 = `SIGINT`                                     |
| `SIGHUP`                   | リロード。理由 = `SIGHUP`                                   |
| キャッチされない例外       | 理由 = `UncaughtException`                                  |
| 未処理の拒否               | 理由 = `UnhandledRejection`                                 |

理由（`ShutdownReason` 列挙型より）：`Manual`、`SIGTERM`、`SIGINT`、`SIGHUP`、`Signal`、`UncaughtException`、`UnhandledRejection`、`Timeout`、`Error`、`Reload`、`Upgrade`、`Maintenance`。

## `app.stop()` オプション {#appstop-options}

`IShutdownOptions` は `{ timeout?, force?, graceful?, signal? }` の形式です。

```typescript
await app.stop({
  timeout:  10_000,   // override gracefulShutdownTimeout for this call
  force:    false,    // true → swallow hook/task/module errors, push to Stopped
  graceful: true,     // false → a module-stop error aborts (unless force)
});
```

直接 `app.stop()` を呼び出すと、シャットダウンタスクハンドラーおよび `ShutdownComplete` イベントには常に `ShutdownReason.Manual` が報告されます。その他の理由のバリアント（`SIGTERM`、`Maintenance` など）は、`stop()` の `reason` フィールドからではなく、内部の `shutdown(reason)` エントリーを呼び出すシグナル／プログラム経路から渡されます。

有限かつ正の `timeout` を指定し、`force` を未指定または `false` にして `app.stop({ timeout })` を直接呼び出した場合、Titan は単一の単調増加期限（`performance.now() + timeout`）を計算し、その残り時間をすべてのグレースフル停止フェーズで共有します。対象となるフェーズは、インバウンドの Netron ドレイン、逆順の stop フック（上限は `Math.min(remaining, hook.timeout)`）、ユーザーシャットダウンタスク、DI インスタンスの破棄、モジュールの `onStop` と `onDestroy`、Netron トランスポートの停止、クリーンアップハンドラー、および最終的なロガーフラッシュターンです。イベントループの同期ブロッキングによって期限が尽きた場合は制御が戻った時点で即座に検出され、コンテナー破棄・モジュール破棄・Netron 停止・クリーンアップ中に発生した期限超過エラーは握りつぶされずにそのまま上位へ伝播し、後続のクリーンアップハンドラーは開始されません。`force: true` を渡すと、ステップごとのベストエフォートなタイムアウトが維持されます。シグナル駆動のシャットダウンでは引き続き `gracefulShutdownTimeout`（デフォルトは `30_000` ms）が使用されます。

## Netron 処理のドレイン {#draining-netron-work}

プロバイダーの破棄に先立ち、インバウンドゲートは新しい呼び出し、プロパティの読み書き、および Netron タスクを `SHUTTING_DOWN` で拒否します。すでに受け入れ済みの処理は、その結果またはエラーがトランスポートへ書き込まれるまでカウント対象として維持されます。ドレインには期限があるため、シャットダウン時間を超えて続く操作の完了は保証できません。

接続が先に失われた場合、保留中の呼び出し元はリクエストタイムアウトを待つ代わりに、パケット ID を含む `TransportLostError` を受け取ります。レスポンスが失われた場合、変更（mutation）がコミットされたかどうかは判別できません。Netron はこれを自動的にリプレイしません。操作 ID や状態を用いて整合性を確認し、アプリケーションで定義されたべき等性コントラクトのもとでのみリトライしてください。

Netron を停止すると、未完了のハンドシェイクや再接続タイマーもキャンセルされます。長期的なストリームやイベントサブスクリプションは元の接続に紐づいているため、明示的に再度開く必要があります。その接続を超えてメッセージを保持する必要がある場合は、永続ジャーナルまたはアウトボックスを使用してください。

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

`ShutdownPriority` は数値の列挙型です（値が小さいほど先に実行されます）：`First (0)`、`VeryHigh (10)`、`High (20)`、`AboveNormal (30)`、`Normal (50)`、`BelowNormal (70)`、`Low (80)`、`VeryLow (90)`、`Last (100)`。

### 完了と期限 {#completion-and-deadlines}

reject されたシャットダウンハンドラーは実行を終えたとみなされます。それがクリティカルでない場合、Titan は失敗を記録してクリーンアップを続行します。一方、期限が切れたハンドラーは、まだ書き込み中や依存関係を使用中である可能性があります。そのため、`critical` が false であっても結果は不完全なシャットダウンとして扱われ、後続のタスクおよび破棄フェーズは開始されず、シャットダウンは `LifecycleTimeoutError` で reject されます。スタンドアロンコントローラーは 0 以外の終了コードで終了します。失敗したフェーズでは `phase-finish` は発行されません。

すでに受け入れられた並列タスクは、フェーズの予算時間内で合流（join）されます。順次タスクは、単調増加の `performance.now()` タイミングを用いて、残りのフェーズ予算を直接受け取ります（タスク固有のより短いタイムアウトがある場合はそれが上限となります）。順次タスクの開始前にフェーズ予算が切れた場合、`LifecycleController` は `taskName` なしで `phase-timeout` を発行して `LifecycleTimeoutError` をスローし、タスクの上限を超える同期ブロッキングについても同様に完了時に報告されます。クリティカルな失敗では原因（cause）が保持され、複数の失敗は集約されます。Application は別のタイマーやテレメトリーイベントからの推測に頼ることなく、同じコントローラーの結果を使用します。呼び出し元は、スタンドアロンコントローラーを使う場合でも Application のシャットダウンタスクを使う場合でも、同じ完了コントラクトを受け取ります。

期限が切れても、任意の JavaScript 実行を強制中断したり、リモートへの書き込みを取り消したりすることはできません。組み込みホストは不完全なシャットダウンを失敗として扱い、未完了の処理がまだアクセスしている可能性のあるリソースの再利用や破棄を避ける必要があります。明示的な強制停止ポリシーはグレースフルな完了とは別物です。受信側の証跡やべき等性コントラクトがないまま、タイムアウトした業務上の副作用をリトライしないでください。

## 強制終了の保証 {#the-hard-exit-guarantee}

コーディネーターは、シャットダウン全体に対してウォッチドッグタイマーを実行します。

```typescript
gracefulShutdownTimeout: 30_000  // default
```

シャットダウンが完了する前にタイマーが発火すると、プロセスは 0 以外の終了コードで終了します。不正な動作をするハンドラーがプロセスを永遠に生き続けさせることはできません。

> **これが重要な理由。** ハーフクローズされた接続のために `await db.disconnect()` が 1 つハングするだけで、プロセス全体がデッドロックに陥ることがあります。本番環境では、これによってオーケストレーターの再起動ループが停滞し、デプロイがハングし、オンコール担当者が呼び出される事態になります。強制終了は明確に優れています。強制終了からは復旧できますが、無期限のハングからは復旧できないためです。

## 自動バインドの無効化 {#disabling-auto-binding}

より大きな Node.js プロセス（テストハーネス、別のフレームワーク、Electron レンダラーなど）の内部に Titan を組み込む場合は、`disableGracefulShutdown: true` を設定してください。Titan はシグナルハンドラーをバインドせず、開発者自身が `app.stop()` を呼び出すことになります。

```typescript
const app = await Application.create({
  modules: [AppModule],
  disableGracefulShutdown: true,
});
```

## オブザーバビリティ {#observability}

シャットダウンコーディネーターは、Application イベントバスを通じて次のイベントを発行します。

| イベント                                | ペイロード            |
| --------------------------------------- | --------------------- |
| `ApplicationEvent.ShutdownStart`        | `{ reason, details }` |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`            |
| `ApplicationEvent.ShutdownTaskError`    | `{ task, error }`     |
| `ApplicationEvent.ShutdownComplete`     | `{ reason, success }` |
| `ApplicationEvent.ShutdownError`        | `{ reason, error }`   |

フェーズごとのタイミングは `ApplicationEvent.LifecyclePhaseEvent`（`phase`、`kind`、およびタイミングフィールドを持つ `LifecyclePhaseEvent`）を通じて通知され、ここが所要時間ヒストグラムを記録すべき場所となります。本番環境でサブスクライブしてシャットダウン結果を記録してください。

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

## アンチパターン {#anti-patterns}

- **`onStop`/`onDestroy` 以外での長時間実行処理。** シャットダウン時にクリーンアップが必要なものは、`setTimeout` で開始するのではなく、ライフサイクルインターフェース経由でフックする必要があります。
- **シャットダウンタスクでエラーを捕捉して続行すること。** 失敗したタスクは黙って握りつぶすのではなく、失敗させる（そしてコーディネーターに処理を進めさせるかエスカレーションさせる）べきです。コーディネーターはすでに失敗を分離しています。
- **シャットダウン中に新しい非同期処理を起動すること。** フレームワークは返却されない Promise を待機できません。シャットダウン中に `setTimeout` などで何かを開始すると、強制終了時に打ち切られます。
- **長時間の同期ブロッキングコード。** コーディネーターがタイムアウトさせられるのは非同期処理だけです。30 秒間の同期的な CPU ループは中断されません。
