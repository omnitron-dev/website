---
sidebar_position: 5
id: "ja/titan/application/events"
slug: "/ja/docs/titan/application/events"
title: "アプリケーションイベント"
description: "フレームワークのイベントバス — 発火するイベント、購読すべきもの、無視してよいものを解説します。"
locale: "ja"
canonicalId: "titan/application/events"
canonicalSha256: "eef849f0b9763539"
---

# アプリケーションイベント {#application-events}

カーネルは `Application` イベントバスを通じて、型付きのイベントセットを発行します。フレームワークの動作を監視したり、ランタイムを計測したりする必要がある場合に購読してください。

## API {#api}

```typescript
import { ApplicationEvent } from '@omnitron-dev/titan';

app.on(ApplicationEvent.Started, (data) => { /* … */ });
app.off(ApplicationEvent.Started, handler);
app.once(ApplicationEvent.Started, (data) => { /* … */ });
app.emit('user.created', { id, email });   // user events too
```

`on` は型付きの `ApplicationEvent` enum 値（またはカスタムイベント用の文字列）を受け取ります。ハンドラーは `(data, meta?)` を受け取り、`meta` にはイベントのメタデータが含まれます。ハンドラーの戻り値は無視されます。

## フレームワークが発行するイベント {#framework-emitted-events}

| Enum | 文字列値 | ペイロード（カーネルによる発行時） |
| --------------------------------- | ------------------------ | ------------------------------------------------ |
| `ApplicationEvent.Starting` | `'starting'` | _（なし）_ |
| `ApplicationEvent.Started` | `'started'` | _（なし）_ |
| `ApplicationEvent.Stopping` | `'stopping'` | _（なし）_ |
| `ApplicationEvent.Stopped` | `'stopped'` | _（なし）_ |
| `ApplicationEvent.Error` | `'error'` | 生の `Error`（またはバスからの `{ error }`） |
| `ApplicationEvent.ModuleRegistered` | `'module:registered'` | `{ module }` |
| `ApplicationEvent.ModuleStarted` | `'module:started'` | `{ module }` |
| `ApplicationEvent.ModuleStopped` | `'module:stopped'` | `{ module }` |
| `ApplicationEvent.ConfigChanged` | `'config:changed'` | `{ config }`（完全な再設定）または `{ key, value }`（`setConfig`） |
| `ApplicationEvent.HealthCheck` | `'health:check'` | _（予約済み。カーネル自体は発行しません）_ |
| `ApplicationEvent.Signal` | `'signal'` | `{ signal }` |
| `ApplicationEvent.UncaughtException` | `'uncaughtException'` | `{ error }`（または `{ error, recovered: true }`） |
| `ApplicationEvent.UnhandledRejection` | `'unhandledRejection'` | `{ reason, promise }` |
| `ApplicationEvent.StateSave` | `'state:save'` | _（なし）_ |
| `ApplicationEvent.ShutdownStart` | `'shutdown:start'` | `{ reason, details }` |
| `ApplicationEvent.ShutdownComplete` | `'shutdown:complete'` | `{ reason, success }` |
| `ApplicationEvent.ShutdownError` | `'shutdown:error'` | `{ reason, error }` |
| `ApplicationEvent.ShutdownTaskComplete` | `'shutdown:task:complete'` | `{ task }` |
| `ApplicationEvent.ShutdownTaskError` | `'shutdown:task:error'` | `{ task, error }` |
| `ApplicationEvent.LifecyclePhaseEvent` | `'lifecycle:phase'` | `LifecyclePhaseEvent`（`{ phase, kind, taskName?, error?, … }`） |
| `ApplicationEvent.ProcessExit` | `'process:exit'` | `{ code }` |
| `ApplicationEvent.Custom` | `'custom'` | 発行元に依存します |

完全な enum は、`@omnitron-dev/titan/application` またはルートバレルから `ApplicationEvent` としてエクスポートされています。

## 型付きハンドラー {#typed-handlers}

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

データ型は、そのイベントに対してカーネルが実際に発行する型に対応します。正確なフィールド形状はマイナーバージョン間で変更される可能性があるため、深いフィールドを読み取るハンドラーは防御的に記述（オプショナルチェーンを使用）してください。

## カスタムイベント {#custom-events}

モジュールは独自のイベントを発行・購読できます。イベント名は自由形式の文字列で、ペイロードは発行元によって型付けされます。

```typescript
app.emit('user.created', { id, email });

app.on('user.created', (data) => { /* … */ });
```

使用は控えめにしてください。サービス間のドメインイベントには、[`titan-events`](../modules/events) モジュールを使用することをおすすめします。こちらではスキーマ検証、スケジュール配信、および構造化されたハンドラー合成が利用できます。アプリケーションイベントバスは、ビジネスワークフロー用ではなく、*フレームワークレベル*のシグナリングやアドホックで軽量な通知のためのものです。

## 一般的な購読パターン {#common-subscriptions}

### 起動時間の計測 {#boot-timing}

`Started` にはペイロードがありません — 発火した瞬間に `app.uptime`（起動からの経過ミリ秒）を読み取ってください:

```typescript
app.on(ApplicationEvent.Started, () => {
  metrics.histogram('app.boot.ms').observe(app.uptime);
});
```

### クラッシュシグナル {#crash-signals}

`Error` は生の `Error` を渡します（インプロセスイベントバスによって `{ error }` としてラップされる場合があるため、防御的に処理してください）:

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
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

## イベント順序の保証 {#event-ordering-guarantees}

- 同じフェーズのフレームワークイベントは、（フック自体と同じく）依存関係順に発火します。
- ハンドラー内から発行されたイベントはキューに入れられ、現在のハンドラーが戻った後に実行されます。
- `emit` はハンドラーを **await しません**。同期的な連携には、代わりにライフサイクルフックを使用してください。

## アンチパターン {#anti-patterns}

- **ハンドラーからアプリケーションの状態を変更すること。** ハンドラーはオブザーバーです。ハンドラー内からプロバイダーを起動・停止しようとしている場合は、おそらくライフサイクルフックを使うべき場面です。
- **ハンドラー内で長時間の非同期処理を行うこと。** ハンドラーは await されません。重い処理を行う `async` ハンドラーも実行はされますが、イベントバスはそれを待って後続のイベントを遅延させたりはしません。長時間の処理にはスケジュールジョブを用意し、ハンドラーからそれをトリガーしてください。
- **ユーザーイベントをトランスポートとして扱うこと。** アプリケーションイベントバスはインプロセスであり、配信保証がありません。プロセス間のイベントには、Redis 上の `titan-events` または通知モジュールを使用してください。

イベントを発行・処理するプロバイダーをどこに登録するかについては、[モジュールの定義](../modules-system/defining-modules.md)を参照してください。
