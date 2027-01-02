---
sidebar_position: 5
id: "ja/titan/recipes/notifications-pipeline"
slug: "/ja/docs/titan/recipes/notifications-pipeline"
title: "通知パイプライン"
description: "ローカルチャネル配信、通知イベントワーカー、永続メールアウトボックスの違いを整理します。"
locale: "ja"
canonicalId: "titan/recipes/notifications-pipeline"
canonicalSha256: "26b65c1f0272e43c"
---

# 通知パイプライン {#notifications-pipeline}

このパッケージは、異なる契約を持つ複数の通知パスを公開しています。いずれかを明示的に選択してください。`NotificationsService.send` は呼び出し元で配信を実行でき、イベントワーカーはアプリケーションレコードを永続化してシグナルを送信し、`titan-mailer` は独立した永続 SMTP アウトボックスワーカーを提供します。これらは自動的に組み立てられるパイプラインの交換可能なステージではありません。

## 構成 {#shape}

| パス | 入力 | 実行される処理 |
| --- | --- | --- |
| `NotificationsService.send` | 受信者 `{ id }`、ペイロード `{ type, title, message }`、送信オプション | 任意のレート制限/設定/ルーターチェック、トランスポートへの発行、ローカルチャネルの呼び出し |
| `NotificationPublisher` / イベントワーカー | ターゲティング、`category`、`body`、`sourceApp` を含む `NotificationEvent` | ストリームへの発行。明示的なワーカーがユーザーを解決し、永続化してシグナルを送信 |
| メールアウトボックスワーカー | 不透明な永続配信 ID | SQL レコードを確保し、MailerService 経由で送信し、結果の記録とリトライを実行 |

テンプレートには明示的な `TemplateEngine.render` の呼び出しが必要です。イベントワーカーは SMTP、SMS、またはプッシュプロバイダーをインストールしません。

## アーキテクチャ {#architecture}

```mermaid
flowchart LR
  Request[Request handler] --> Send[NotificationsService.send]
  Send --> Channel[Local channel delivery]
  Send --> Bus[Transport publication]
  Business[Business transaction] --> Outbox[(Mail outbox)]
  Outbox -- opaque IDs / reconciliation --> MailWorker[MailDeliveryWorker]
  MailWorker --> SMTP[MailerService / SMTP]
  MailWorker -- committed result --> Outbox
```

SMTP アウトボックスパスは配信をリクエストから分離し、ビジネス状態のアトミシティを保ちます。それでも SMTP の受け入れと SQL コミットを 1 つの分散トランザクションとしてまとめることはできず、ドキュメント上の配信保証はリカバリ時の at-least-once（少なくとも 1 回）です。

## `AppModule` — プロデューサー（API Pod） {#appmodule--producer-api-pod}

直接的なアプリ内配信用のモジュール：

```typescript
import { Module } from '@omnitron-dev/titan';
import { NotificationsModule } from '@omnitron-dev/titan-notifications';

@Module({
  imports: [NotificationsModule.forRoot({
    redis: process.env.REDIS_URL,
    enableInApp: true,
    enableWebhook: false,
    rateLimiterConfig: {
      defaultLimits: { perMinute: 10, perHour: 100 },
    },
    preferenceStoreConfig: {
      defaultPreferences: { channels: { inApp: { enabled: true } } },
    },
  })],
})
export class AppModule {}
```

登録済みの正確なチャネル ID `inApp` を使用してください。`options.channels` が省略された場合、`NotificationsService.send` は `defaultChannels` にフォールバックします（または呼び出し時に `channels` を明示的に渡すか、ルーターを指定します）。トランスポートコンシューマーが必要な場合は、明示的に登録し、発行の確認応答（acknowledgement）を検証してください。

## プロデューサー側 — 通知の発行 {#producer-side--emitting-a-notification}

```typescript
import { Inject, Service } from '@omnitron-dev/titan';
import { NOTIFICATIONS_SERVICE, type NotificationsService }
  from '@omnitron-dev/titan-notifications';

@Service({ name: 'welcome.notifications' })
class WelcomeNotifications {
  constructor(@Inject(NOTIFICATIONS_SERVICE) private readonly notify: NotificationsService) {}

  async sendWelcome(id: string, name: string) {
    return this.notify.send(
      { id },
      { type: 'announcement', title: 'Welcome', message: `Welcome, ${name}!` },
      { channels: ['inApp'] },
    );
  }
}
```

これにより、ローカルチャネルの呼び出しを含む送信パスが待機されます。返されたステータスとチャネルごとの結果を確認してください。Promise が解決されたことは、受信者への配信完了を意味しません。メール/SMS/プッシュのチャネル ID を選択する前に、それぞれの実装を登録してください。

## ワーカー Pod — 消費と配信 {#worker-pod--consuming-and-delivering}

`NotificationsModule.forWorker({ targetResolver, persister, realtimeSignaler, workerOptions })` はアプリケーションプロバイダートークンのエイリアスを作成し、ワーカーを登録します。ワーカーの起動やメッセージングトランスポートの設定は行いません。ホスト側で `start(rawRedis, options?)` を呼び出します。`stop()` は消費ループの終了を最大 10 秒待機しますが、実行中の任意のアプリケーション処理はキャンセルしません。

ワーカーは `NotificationEvent` レコードを想定しており、クライアントへシグナルを送信する前に、指定された persister を通じて書き込みを行います。テンプレートのレンダリング、メール/SMS/プッシュチャネルの呼び出し、プロデューサーサービスの設定やレート制限ポリシーの適用は行いません。

起動時のギャップもあります。ワーカーは自身のストリームとグループを作成しますが、Rotif のアクティブパターンレジストリにストリームパターンを登録しません。パブリッシャーは一致しないパターンをスキップし、そのラッパーはその結果を無視します。空の Redis サーバー上で `forWorker` と `NotificationPublisher` の組み合わせを完全な配信セットアップとして扱わないでください。アプリケーションの通常のパスを通じて、ルーティング、コンシューマーグループ、保存されたレコード、およびリトライ動作を検証してください。現在、この契約全体を確立する単一のモジュールファクトリはパッケージに用意されていません。

## カスタムチャネル（例：SMTP メール） {#a-custom-channel--eg-smtp-email}

SMTP には既存の [titan-mailer](../modules/mailer.mdx) パッケージを使用してください。`@omnitron-dev/titan-mailer/notifications` の `MailerEmailChannel` は、`MailerService` をチャネルレジストリに適合させます。遅延・永続配信には、アプリケーションのアウトボックスまたは `PostgresMailOutbox` と組み合わせて `MailDeliveryWorker` を使用してください。

通知パッケージの `AbstractEmailChannel`、`AbstractSMSChannel`、および `AbstractPushChannel` は拡張ポイントです。オプショナルなピアライブラリは SendGrid、SES、Twilio、FCM、APNS 用のプロバイダーをインストールしません。カスタムチャネルはトランスポートの初期化、エラー処理、シャットダウンを自身で管理する必要があり、登録だけでは永続的なリトライのトランザクションは提供されません。

## モジュール間のワイヤリングに関する注意点 {#cross-module-wiring-notes}

| 関心事 | 実際の所有者 |
| --- | --- |
| 設定とレート制限チェック | `NotificationsService.send` パス。イベントワーカーのアプリケーションポートには独自のポリシーが必要 |
| レンダリング | 呼び出し元が `TemplateEngine` を呼び出し、`send` はレンダリング済みペイロードを受け取る |
| チャネル配信 | `send` 内で登録済みチャネルを呼び出す。遅延処理には別のコンシューマーまたはアウトボックスが必要 |
| ワーカーの開始/停止 | ホストが呼び出し元所有の Redis クライアントを渡して明示的なメソッドを呼び出す |
| ヘルスチェック | `NOTIFICATIONS_HEALTH` を解決し、HealthService に明示的に登録する |
| ライフサイクルトピック | 任意の `titan-events`。Rotif トランスポートトピックとは別個 |
| リトライと DLQ | トランスポート固有。イベントワーカーは Rotif の DLQ ポリシーを共有せず、`maxDeliveries` 回後にポイズンメッセージを確認応答（ack）する |
| スケジューリング | `RotifTransport` は `scheduledDelivery` を介してディスパッチ全体（ローカルチャネルを含む）を遅延させる。`scheduledDelivery` を持たないトランスポートは、ローカルチャネルが設定されている場合に将来のスケジュール送信を拒否する |

## 本番環境チェックリスト {#production-checklist}

- メッセージ契約を 1 つ選択し、プロデューサー、ルーティング、コンシューマー、および最終結果を追跡する。
- 既存のパターン登録によってセットアップの欠落が隠れないよう、空の Redis インスタンスでテストする。
- 正確なチャネル ID と必要な具象実装を登録する。
- 設定ポリシーと永続リトライを、実際に配信を実行するレイヤーに配置する。
- 選択したパスに応じて保持期間（リテンション）を設定する。イベントワーカーのデフォルト値は一般的な Rotif/DLQ 設定とは異なります。
- 保留中（pending）、失敗（failed）、受け入れ済み（accepted）の結果を別々に観測し、ブローカーの受け入れを受信箱への配信完了とみなさない。
- 依存関係をクローズする前に、新規受付を停止し、未処理の作業をすべて処理する。

## 関連項目 {#see-also}

- [`titan-notifications`](../modules/notifications.mdx) — 完全リファレンス
- [`titan-events`](../modules/events.mdx) — プロデューサーが発行するプロセス内イベント
- [`titan-ratelimit`](../modules/ratelimit.mdx) — 代替のレート制限バックエンド
- [`titan-redis`](../modules/redis.mdx) — Rotif トランスポートが動作する基盤
