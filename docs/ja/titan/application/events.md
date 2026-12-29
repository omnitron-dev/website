---
sidebar_position: 5
id: "ja/titan/application/events"
slug: "/ja/docs/titan/application/events"
title: "アプリケーションイベント"
description: "フレームワークのイベントバス — 発火するイベント、購読すべきもの、無視すべきものについて説明します。"
locale: "ja"
canonicalId: "titan/application/events"
canonicalSha256: "d561ccfb09d44367"
---

# アプリケーションイベント {#application-events}

カーネルは `Application` イベントバスを通じて、型付けされた一連のイベントを発行します。フレームワークの動作を監視したり、ランタイムを計測したりする必要がある場合に購読してください。

## API {#api}

```typescript
import { ApplicationEvent } from '@omnitron-dev/titan';

app.on(ApplicationEvent.Started, (data) => { /* … */ });
app.off(ApplicationEvent.Started, handler);
app.once(ApplicationEvent.Started, (data) => { /* … */ });
app.emit(ApplicationEvent.Custom, { type: 'user.created', id, email });
```

`on`、`once`、および `off` は `ApplicationEvent` 列挙型の値で型付けされています（一方、`emit` と `emitAsync` は `ApplicationEvent | string` を受け取ります）。ハンドラーは `(data, meta?)` を受け取り、`meta` にはイベントのメタデータが含まれます。ハンドラーの戻り値は無視されます。

## フレームワークが発行するイベント {#framework-emitted-events}

| 列挙型                              | 文字列値                   | ペイロード（カーネルによる発行時）                  |
| ----------------------------------- | -------------------------- | -------------------------------------------------- |
| `ApplicationEvent.Starting`         | `'starting'`               | _(なし)_                                           |
| `ApplicationEvent.Started`          | `'started'`                | _(なし)_                                           |
| `ApplicationEvent.Stopping`         | `'stopping'`               | _(なし)_                                           |
| `ApplicationEvent.Stopped`          | `'stopped'`                | _(なし)_                                           |
| `ApplicationEvent.Error`            | `'error'`                  | 生の `Error`（またはバスからの `{ error }`）       |
| `ApplicationEvent.ModuleRegistered` | `'module:registered'`      | `{ module }`                                       |
| `ApplicationEvent.ModuleStarted`    | `'module:started'`         | `{ module }`                                       |
| `ApplicationEvent.ModuleStopped`    | `'module:stopped'`         | `{ module }`                                       |
| `ApplicationEvent.ConfigChanged`    | `'config:changed'`         | `{ config }`（完全な再構成）または `{ key, value }`（`setConfig`） |
| `ApplicationEvent.HealthCheck`      | `'health:check'`           | _(予約済み。カーネル自身からは発行されません)_     |
| `ApplicationEvent.Signal`           | `'signal'`                 | `{ signal }`                                       |
| `ApplicationEvent.UncaughtException` | `'uncaughtException'`     | `{ error }`（または `{ error, recovered: true }`） |
| `ApplicationEvent.UnhandledRejection` | `'unhandledRejection'`   | `{ reason, promise }`                              |
| `ApplicationEvent.StateSave`        | `'state:save'`             | _(なし)_                                           |
| `ApplicationEvent.ShutdownStart`    | `'shutdown:start'`         | `{ reason, details }`                              |
| `ApplicationEvent.ShutdownComplete` | `'shutdown:complete'`      | `{ reason, success }`                              |
| `ApplicationEvent.ShutdownError`    | `'shutdown:error'`         | `{ reason, error }`                                |
| `ApplicationEvent.ShutdownTaskComplete` | `'shutdown:task:complete'` | `{ task }`                                   |
| `ApplicationEvent.ShutdownTaskError` | `'shutdown:task:error'`   | `{ task, error }`                                  |
| `ApplicationEvent.LifecyclePhaseEvent` | `'lifecycle:phase'`     | `LifecyclePhaseEvent` (`{ phase, kind, taskName?, error?, … }`) |
| `ApplicationEvent.ProcessExit`      | `'process:exit'`           | `{ code }`                                         |
| `ApplicationEvent.Custom`           | `'custom'`                 | 発行元に依存                                       |

完全な列挙型は、`@omnitron-dev/titan/application` またはルートバレルから `ApplicationEvent` としてエクスポートされています。

## 型付けされたハンドラー {#typed-handlers}

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.recordTyped('counter', 'app_shutdown_total', {
    app:     'my-api',
    reason,
    success: String(success),
  }, 1);
});
```

データ型は、カーネルがそのイベントに対して実際に発行する内容を表します。正確なフィールド形状はマイナーバージョン間で変更される可能性があるため、深い階層にあるフィールドを読み取るハンドラーは防御的に記述してください（オプショナルチェーンを使用してください）。

## カスタムイベント {#custom-events}

モジュールは `ApplicationEvent.Custom` でカスタムペイロードを発行できます（あるいは、`on` / `once` / `off` はパラメーター型を `ApplicationEvent` に制約している一方で `emit` / `emitAsync` は `ApplicationEvent | string` を受け取るため、購読時にカスタムの文字列イベント名を `ApplicationEvent` にキャストすることもできます）。

```typescript
app.emit(ApplicationEvent.Custom, { type: 'user.created', id, email });
app.on(ApplicationEvent.Custom, (data) => { /* … */ });

// Or with a custom string channel (requires cast on `on` in strict TS):
app.emit('user.created', { id, email });
app.on('user.created' as ApplicationEvent, (data) => { /* … */ });
```

使用は控えめにしてください。サービス間のドメインイベントには、[`titan-events`](../modules/events) モジュールの使用を推奨します。スキーマ検証、スケジュール配信、構造化されたハンドラー合成などの機能が備わっています。アプリケーションイベントバスは *フレームワークレベル* のシグナリングやアドホックな軽量通知のためのものであり、ビジネスワークフロー向けではありません。

## 一般的な購読パターン {#common-subscriptions}

### 起動時間の計測 {#boot-timing}

`Started` にはペイロードが含まれないため、発火した瞬間に `app.uptime`（起動からのミリ秒）を読み取ります。

```typescript
app.on(ApplicationEvent.Started, () => {
  metrics.recordTyped('histogram', 'app_boot_ms', { app: 'my-api' }, app.uptime);
});
```

### クラッシュシグナル {#crash-signals}

`Error` は生の `Error` を渡します（インプロセスイベントバスによって `{ error }` としてラップされる場合があるため、防御的に処理してください）。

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

- 同じフェーズに対するフレームワークイベントは、依存関係順（フック自体と同じ順序）で発火します。
- ハンドラー内部から発行されたイベントはキューに積まれ、現在のハンドラーが戻った後に実行されます。
- `emit` はハンドラーを **待機（await）しません**。同期的な連携が必要な場合は、代わりにライフサイクルフックを使用してください。

## アンチパターン {#anti-patterns}

- **ハンドラーからアプリケーション状態を変更すること。** ハンドラーはオブザーバーです。ハンドラー内からプロバイダーの開始や停止を行っている場合は、おそらくライフサイクルフックを使うべき場面です。
- **ハンドラー内で長時間の非同期処理を行うこと。** ハンドラーの完了は待機されません。重い処理を行う `async` ハンドラーは実行されますが、イベントバスはその処理のために後続のイベントを遅延させません。時間のかかる処理にはスケジュール済みジョブを使用し、ハンドラーからそれをトリガーしてください。
- **ユーザーイベントをトランスポートとして扱うこと。** アプリケーションイベントバスはインプロセスであり、配信保証はありません。プロセス間のイベントには、Redis 経由の `titan-events` または notifications モジュールを使用してください。

イベントを発行・処理するプロバイダーをどこに登録するかについては、[モジュールの定義](../modules-system/defining-modules.md)を参照してください。
