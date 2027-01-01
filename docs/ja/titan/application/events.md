---
sidebar_position: 5
id: "ja/titan/application/events"
slug: "/ja/docs/titan/application/events"
title: "アプリケーションイベント"
description: "フレームワークのイベントバス — どのイベントが発火し、何を購読し、何を無視すべきかを解説します。"
locale: "ja"
canonicalId: "titan/application/events"
canonicalSha256: "62090be699f21db4"
---

# アプリケーションイベント {#application-events}

カーネルは `Application` イベントバスを通じて型付きのイベントセットを発火します。フレームワークの動作を監視したり、ランタイムを計測したりする必要がある場合に購読してください。

## API {#api}

```typescript
import { ApplicationEvent } from '@omnitron-dev/titan';

app.on(ApplicationEvent.Started, (data) => { /* … */ });
app.off(ApplicationEvent.Started, handler);
app.once(ApplicationEvent.Started, (data) => { /* … */ });
app.emit(ApplicationEvent.Custom, { type: 'user.created', id, email });
```

`on`、`once`、`off` は `ApplicationEvent` enum 値に型付けされています（一方、`emit` と `emitAsync` は `ApplicationEvent | string` を受け付けます）。ハンドラは `(data, meta?)` を受け取り、`meta` にはイベントのメタデータが含まれます。ハンドラの戻り値は無視されます。

## フレームワークが発火するイベント {#framework-emitted-events}

| Enum                                    | 文字列値                   | ペイロード（カーネルから発火される内容）                                                                 |
| --------------------------------------- | -------------------------- | -------------------------------------------------------------------------------------------------------- |
| `ApplicationEvent.Starting`             | `'starting'`               | _（なし）_                                                                                               |
| `ApplicationEvent.Started`              | `'started'`                | _（なし）_                                                                                               |
| `ApplicationEvent.Stopping`             | `'stopping'`               | _（なし）_                                                                                               |
| `ApplicationEvent.Stopped`              | `'stopped'`                | _（なし）_                                                                                               |
| `ApplicationEvent.Error`                | `'error'`                  | 生の `Error`（またはバスからの `{ error }`）                                                             |
| `ApplicationEvent.ModuleRegistered`     | `'module:registered'`      | `{ module }`                                                                                             |
| `ApplicationEvent.ModuleStarted`        | `'module:started'`         | `{ module }`                                                                                             |
| `ApplicationEvent.ModuleStopped`        | `'module:stopped'`         | `{ module }`                                                                                             |
| `ApplicationEvent.ConfigChanged`        | `'config:changed'`         | `{ config }`（全体再設定）または `{ key, value }`（`setConfig`）                                         |
| `ApplicationEvent.HealthCheck`          | `'health:check'`           | _（予約済み。カーネル自体からは発火されません）_                                                         |
| `ApplicationEvent.Signal`               | `'signal'`                 | `{ signal }`                                                                                             |
| `ApplicationEvent.UncaughtException`    | `'uncaughtException'`      | `{ error }`（または `{ error, recovered: true }`）                                                       |
| `ApplicationEvent.UnhandledRejection`   | `'unhandledRejection'`     | `{ reason, promise }`（または回復済みの運用上の拒否の場合は `{ reason, promise, recovered: true }`）     |
| `ApplicationEvent.StateSave`            | `'state:save'`             | _（なし）_                                                                                               |
| `ApplicationEvent.ShutdownStart`        | `'shutdown:start'`         | `{ reason, details }`                                                                                    |
| `ApplicationEvent.ShutdownComplete`     | `'shutdown:complete'`      | `{ reason, success }`                                                                                    |
| `ApplicationEvent.ShutdownError`        | `'shutdown:error'`         | `{ reason, error }`                                                                                      |
| `ApplicationEvent.ShutdownTaskComplete` | `'shutdown:task:complete'` | `{ task }`                                                                                               |
| `ApplicationEvent.ShutdownTaskError`    | `'shutdown:task:error'`    | `{ task, error }`                                                                                        |
| `ApplicationEvent.LifecyclePhaseEvent`  | `'lifecycle:phase'`        | `LifecyclePhaseEvent` (`{ phase, kind, taskName?, error?, … }`)                                          |
| `ApplicationEvent.ProcessExit`          | `'process:exit'`           | `{ code }`                                                                                               |
| `ApplicationEvent.Custom`               | `'custom'`                 | 発火元に依存                                                                                             |

完全な enum は `@omnitron-dev/titan/application` またはルートバレルから `ApplicationEvent` としてエクスポートされています。

## 型付きハンドラ {#typed-handlers}

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.recordTyped('counter', 'app_shutdown_total', {
    app:     'my-api',
    reason,
    success: String(success),
  }, 1);
});
```

データ型はそのイベントに対してカーネルが実際に発火する内容に対応していますが、マイナーバージョン間で正確なフィールド構造が変更される可能性があるため、深い階層のプロパティを読み取るハンドラは防御的に（オプショナルチェーンを使用して）記述してください。

## カスタムイベント {#custom-events}

モジュールは `ApplicationEvent.Custom` でカスタムペイロードを発火できます（または、`on` / `once` / `off` がパラメータ型を `ApplicationEvent` に制約している一方で `emit` / `emitAsync` は `ApplicationEvent | string` を受け付けるため、購読時にカスタム文字列イベント名を `ApplicationEvent` にキャストすることもできます）。

```typescript
app.emit(ApplicationEvent.Custom, { type: 'user.created', id, email });
app.on(ApplicationEvent.Custom, (data) => { /* … */ });

// Or with a custom string channel (requires cast on `on` in strict TS):
app.emit('user.created', { id, email });
app.on('user.created' as ApplicationEvent, (data) => { /* … */ });
```

使用は控えめにしてください。サービス間のドメインイベントには [`titan-events`](../modules/events) モジュールの利用を推奨します。スキーマ検証、スケジュール配信、構造化されたハンドラ合成が提供されます。アプリケーションイベントバスは**フレームワークレベル**のシグナリングやアドホックで軽量な通知のためのものであり、ビジネスワークフロー向けではありません。

## よくある購読パターン {#common-subscriptions}

### 起動時間の計測 {#boot-timing}

`Started` にはペイロードがありません。発火した瞬間に `app.uptime`（起動からの経過ミリ秒）を読み取ってください。

```typescript
app.on(ApplicationEvent.Started, () => {
  metrics.recordTyped('histogram', 'app_boot_ms', { app: 'my-api' }, app.uptime);
});
```

### クラッシュシグナル {#crash-signals}

`Error` は生の `Error` を渡します（インプロセスイベントバスによって `{ error }` としてラップされる場合があるため、防御的に扱ってください）。

```typescript
app.on(ApplicationEvent.Error, (data) => {
  const error = data instanceof Error ? data : (data as { error?: Error }).error;
  oncall.page({ message: 'Titan lifecycle error', error });
});
```

### 設定変更の監査 {#config-change-audit}

```typescript
app.on(ApplicationEvent.ConfigChanged, (data) => {
  // `{ config }` on a full reconfigure, `{ key, value }` on setConfig().
  audit.log('config.changed', data);
});
```

### シャットダウンの記録 {#shutdown-bookkeeping}

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.recordTyped('counter', 'app_shutdown_total', {
    app:     'my-api',
    reason,
    success: String(success),
  }, 1);
});
```

## イベント順序の保証 {#event-ordering-guarantees}

- 同じフェーズのフレームワークイベントは依存関係順に発火します（フック自体と同じ順序です）。
- ハンドラ内部から発火されたイベントは**同期的かつ再入可能に**ディスパッチされます（内部キューは存在しないため、ネストされたイベントのリスナーは外側のハンドラへ `emit()` が戻る前に即座に実行されます）。
- `emit` はハンドラを**待機（await）しません**。同期的な連携が必要な場合は、代わりにライフサイクルフックを使用してください。

## アンチパターン {#anti-patterns}

- **ハンドラからアプリケーションの状態を変更すること。** ハンドラはオブザーバです。ハンドラ内からプロバイダを開始または停止している場合は、ライフサイクルフックを使うべき場面である可能性が高いです。
- **ハンドラ内で長時間の非同期処理を行うこと。** ハンドラは待機されません。重い処理を行う `async` ハンドラは実行されますが、イベントバスはその完了を待って後続のイベントを遅延させることはありません。時間のかかる処理にはスケジュールされたジョブを使用し、ハンドラからトリガーしてください。
- **ユーザーイベントをトランスポートとして扱うこと。** アプリケーションイベントバスはインプロセスであり、配信保証がありません。プロセス間イベントには、redis 上の `titan-events` または notifications モジュールを使用してください。

イベントを発火および処理するプロバイダをどこに登録するかについては、[モジュールの定義](../modules-system/defining-modules.md)を参照してください。
