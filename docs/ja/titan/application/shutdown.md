---
sidebar_position: 3
id: "ja/titan/application/shutdown"
slug: "/ja/docs/titan/application/shutdown"
title: "グレースフルシャットダウン"
description: "強制終了の保証を備えた段階的なシャットダウン。"
locale: "ja"
canonicalId: "titan/application/shutdown"
canonicalSha256: "822c61fd9223dc66"
---

# グレースフルシャットダウン {#graceful-shutdown}

本番システムは、次の3つの条件下でクリーンにシャットダウンする必要があります。

1. オーケストレーターが `SIGTERM` を送信したとき（デプロイ、スケールダウン、再起動）。
2. オペレーターが Ctrl-C（`SIGINT`）を押したとき。
3. プロセススーパーバイザーがリロードを通知したとき（`SIGHUP`）。

Titan はこれら3つすべてを段階的シャットダウンコーディネーターで処理し、実行中の処理にかかわらず `gracefulShutdownTimeout` 以内の強制終了（ハードイグジット）を保証します。

## フック駆動のシャットダウン {#hook-driven-shutdown}

ほとんどのプロバイダーでは、シャットダウンタスクを直接登録する必要はありません。代わりに `OnStop` や `OnDestroy` を実装します。

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnStop, OnDestroy {
  async onStop()    { await this.queue.drain(); }
  async onDestroy() { await this.metrics.flush(); }
}
```

シャットダウンコーディネーターは、依存関係の逆順で `onStop` を実行し、次に同じ順序で `onDestroy` を実行したうえで、最終的に強制終了の保証を発行します。

## シャットダウンのトリガー {#triggering-shutdown}

| トリガー元                 | 効果                                                        |
| -------------------------- | ----------------------------------------------------------- |
| `await app.stop()`         | プログラムによる停止。理由 = `ShutdownReason.Manual`        |
| `SIGTERM`                  | 標準のオーケストレーター停止。理由 = `SIGTERM`              |
| `SIGINT`                   | Ctrl-C。理由 = `SIGINT`                                     |
| `SIGHUP`                   | リロード。理由 = `SIGHUP`                                   |
| キャッチされない例外       | 理由 = `UncaughtException`                                  |
| 未処理の Promise 拒否      | 理由 = `UnhandledRejection`                                 |

理由（`ShutdownReason` 列挙型より）：`Manual`、`SIGTERM`、`SIGINT`、`SIGHUP`、`Signal`、`UncaughtException`、`UnhandledRejection`、`Timeout`、`Error`、`Reload`、`Upgrade`、`Maintenance`。

## `app.stop()` オプション {#appstop-options}

`IShutdownOptions` は `{ timeout?, force?, graceful?, signal? }` です。

```typescript
await app.stop({
  timeout:  10_000,   // override gracefulShutdownTimeout for this call
  force:    false,    // true → swallow hook/task/module errors, push to Stopped
  graceful: true,     // false → a module-stop error aborts (unless force)
});
```

`app.stop()` を直接呼び出した場合、シャットダウンタスクのハンドラーおよび `ShutdownComplete` イベントには常に `ShutdownReason.Manual` が報告されます。その他の理由のバリエーション（`SIGTERM`、`Maintenance` など）は、`stop()` の `reason` フィールドからではなく、内部の `shutdown(reason)` エントリーを呼び出すシグナル／プログラム経路から渡されます。

## Netron の処理のドレイン {#draining-netron-work}

プロバイダーのティアダウンの前に、インバウンドゲートは新しい呼び出し、プロパティの読み取り／書き込み、および Netron タスクを `SHUTTING_DOWN` で拒否します。すでに受け入れられた処理は、その結果またはエラーがトランスポートに書き込まれるまでカウントされたままになります。ドレインには期限（デッドライン）があるため、シャットダウンを超えて実行され続ける操作の完了は保証できません。

接続が先に切断された場合、保留中の呼び出し元はリクエストタイムアウトを待つのではなく、パケット ID を伴う `TransportLostError` を受け取ります。レスポンスが失われた場合、変更（ミューテーション）がコミットされたかどうかは判明しません。Netron はそれを自動的にリプレイしません。操作 ID や状態によって整合性を確認し、アプリケーションで定義されたべき等性（idempotency）コントラクトの下でのみリトライしてください。

Netron を停止すると、未完了のハンドシェイクと再接続タイマーもキャンセルされます。長期的なストリームおよびイベントサブスクリプションは元の接続に属するため、明示的に再度開く必要があります。その接続が切れてもメッセージを保持する必要がある場合は、永続的なジャーナルまたはアウトボックスを使用してください。

## カスタムシャットダウンタスク {#custom-shutdown-tasks}

単一のプロバイダーに属さないタスクについては、アプリケーションに直接登録します。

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

`ShutdownPriority` は数値の列挙型です（小さい値ほど先に実行されます）。
`First (0)`、`VeryHigh (10)`、`High (20)`、`AboveNormal (30)`、`Normal (50)`、`BelowNormal (70)`、`Low (80)`、`VeryLow (90)`、`Last (100)`。

### 完了と期限 {#completion-and-deadlines}

reject したシャットダウンハンドラーは終了したものとみなされます。それがクリティカルでない（noncritical）場合、Titan はその失敗を記録してクリーンアップを続行します。期限が切れたハンドラーは、まだ書き込みを行っていたり依存関係を使用していたりする可能性があります。その結果は、`critical` が `false` であっても不完全なシャットダウンとなります。後続のタスクおよび破棄（disposal）フェーズは開始されず、シャットダウンは `LifecycleTimeoutError` で reject されます。スタンドアロンコントローラーは 0 以外のコードで終了します。失敗したフェーズでは `phase-finish` は発行されません。

すでに受け入れられた並列タスクは、フェーズの予算（バジェット）内で合流（join）されます。クリティカルな失敗はその原因（cause）を保持し、複数の失敗は集約されます。Application は 2 つ目のタイマーやテレメトリイベントからの推論を行うことなく、同じコントローラー結果を使用します。呼び出し元は、スタンドアロンコントローラーを使用するか Application シャットダウンタスクを使用するかにかかわらず、同じ完了コントラクトを受け取ります。

期限によって任意の JavaScript を終了させたり、リモートの書き込みを取り消したりすることはできません。組み込みホスト（embedded host）は、不完全なシャットダウンを失敗として扱い、未完了の処理が引き続きアクセスする可能性のあるリソースの再利用や破棄を避ける必要があります。明示的な強制停止ポリシーは、グレースフルな完了とは別個のものになります。受信側の証跡またはべき等性コントラクトなしに、タイムアウトしたビジネス上の副作用をリトライしないでください。

## 強制終了の保証 {#the-hard-exit-guarantee}

コーディネーターは、シャットダウン全体に対してウォッチドッグタイマーを実行します。

```typescript
gracefulShutdownTimeout: 30_000  // default
```

シャットダウンが完了する前にタイマーが発火すると、プロセスは 0 以外のコードで終了します。問題のあるハンドラーがプロセスを永遠に生かし続けることはありません。

> **これが重要である理由。** 半閉鎖（half-closed）状態の接続が原因でハングしたたった 1 つの `await db.disconnect()` が、プロセス全体をデッドロックさせる可能性があります。本番環境では、これによりオーケストレーターの再起動ループが停滞し、デプロイがハングし、オンコール担当者にアラートが飛びます。強制終了は明確に優れています。強制終了からは回復できますが、無期限のハングからは回復できないからです。

## 自動バインドの無効化 {#disabling-auto-binding}

より大きな Node.js プロセス（テストハーネス、別のフレームワーク、Electron レンダラーなど）の内部に Titan を組み込む場合は、`disableGracefulShutdown: true` を設定してください。Titan はシグナルハンドラーをバインドしなくなるため、ご自身で `app.stop()` を呼び出してください。

```typescript
const app = await Application.create({
  modules: [AppModule],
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

フェーズごとのタイミング情報は `ApplicationEvent.LifecyclePhaseEvent`（`phase`、`kind`、およびタイミングフィールドを持つ `LifecyclePhaseEvent`）を通じて流れます。所要時間のヒストグラムを記録するには、これを使用するのが適切です。本番環境で購読してシャットダウン結果を記録しましょう。

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

## アンチパターン {#anti-patterns}

- **`onStop`/`onDestroy` の外側での長時間実行される処理。** シャットダウン時にクリーンアップが必要なものはすべて、`setTimeout` で開始するのではなく、ライフサイクルインターフェース経由でフックする必要があります。
- **シャットダウンタスクでエラーをキャッチして続行すること。** 失敗したタスクは黙って握りつぶすのではなく、失敗させるべきです（そしてコーディネーターに処理を続行させるかエスカレーションさせます）。コーディネーターはすでに失敗を分離して扱います。
- **シャットダウン中に新しい非同期処理を生成すること。** フレームワークは、返却されない Promise を待つことができません。シャットダウン中に `setTimeout` で何かを実行すると、強制終了時に強制中断されます。
- **長時間のブロッキング同期コード。** コーディネーターがタイムアウトできるのは非同期処理のみです。30 秒間の同期的な CPU ループは中断されません。
