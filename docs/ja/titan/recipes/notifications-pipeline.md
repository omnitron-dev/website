---
sidebar_position: 5
id: "ja/titan/recipes/notifications-pipeline"
slug: "/ja/docs/titan/recipes/notifications-pipeline"
title: "通知パイプライン"
description: "ローカルチャネル配信、通知イベントワーカー、および永続メールアウトボックスの違いを明確に区別します。"
locale: "ja"
canonicalId: "titan/recipes/notifications-pipeline"
canonicalSha256: "2b04b38af95a3724"
---

# 通知パイプライン {#notifications-pipeline}

このパッケージは、異なるコントラクトを持つ複数の通知パスを公開しています。いずれかを明示的に選択してください。`NotificationsService.send` は呼び出し元で配信を実行でき、イベントワーカーはアプリケーションレコードを永続化してシグナルを送信し、`titan-mailer` は独立した永続 SMTP アウトボックスワーカーを提供します。これらは自動的に組み上げられるパイプラインの互換可能なステージではありません。

## 構成 {#shape}

| パス | 入力 | 実行される処理 |
| --- | --- | --- |
| `NotificationsService.send` | 受信者 `{ id }`、ペイロード `{ type, title, message }`、送信オプション | 任意のレート・設定・ルーターチェック、トランスポートへのパブリッシュおよびローカルチャネル呼び出し |
| `NotificationPublisher` / イベントワーカー | ターゲティング、`category`、`body`、`sourceApp` を含む `NotificationEvent` | ストリームへのパブリッシュ、明示的なワーカーによるユーザー解決・永続化・シグナル送信 |
| メールアウトボックスワーカー | 不透明（opaque）な永続配信 ID | SQL レコードの取得、MailerService 経由の送信、結果の記録とリトライ |

テンプレートには明示的な `TemplateEngine.render` 呼び出しが必要です。イベントワーカーは SMTP、SMS、またはプッシュプロバイダーをインストールしません。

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

SMTP アウトボックスパスはリクエストから配信を分離し、ビジネス状態の原子性を維持します。ただし、SMTP の受け付けと SQL のコミットを 1 つの分散トランザクションにまとめることはできないため、ドキュメント上の配信保証はリカバリ下での少なくとも 1 回（at-least-once）となります。

## `AppModule` — プロデューサー（API Pod） {#appmodule--producer-api-pod}

直接的なアプリ内配信用のモジュールです。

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

登録済みの正確なチャネル ID `inApp` を使用してください。`defaultChannels` はオプションで宣言されていますが `send` では使用されないため、呼び出し時にチャネルを渡すか、ルーターを指定してください。トランスポートコンシューマーが必要な場合は、明示的に登録し、パブリッシュの確認応答を検証してください。

## プロデューサー側 — 通知の発行 {#producer-side--emitting-a-notification}

```typescript
import { Inject, Service } from '@omnitron-dev/titan';
import { NOTIFICATIONS_SERVICE, type NotificationsService }
  from '@omnitron-dev/titan-notifications';

@Service({ name: 'welcome-notifications' })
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

これはローカルチャネル呼び出しを含む送信パスを待機（await）します。返されたステータスとチャネルごとの結果を確認してください。Promise が解決されても、受信者への配信が完了したとは限りません。メール / SMS / プッシュのチャネル ID を選択する前に、それらの実装を登録してください。

## ワーカー Pod — コンシュームと配信 {#worker-pod--consuming-and-delivering}

`NotificationsModule.forWorker({ targetResolver, persister, realtimeSignaler, workerOptions })` はアプリケーションプロバイダートークンをエイリアス化し、ワーカーを登録します。これはワーカーの起動も、メッセージングトランスポートの設定も行いません。ホストは `start(rawRedis, options?)` を呼び出します。`stop()` はコンシュームループの終了を最大 10 秒間待機しますが、実行中の任意のアプリケーション処理はキャンセルしません。

ワーカーは `NotificationEvent` レコードを想定しており、クライアントにシグナルを送信する前に、指定された persister を通じて書き込みを行います。テンプレートのレンダリング、メール / SMS / プッシュチャネルの呼び出し、またはプロデューサーサービスの設定 / レート制限ポリシーの呼び出しは行いません。

また、起動時のギャップも存在します。ワーカーはストリームとグループを作成しますが、Rotif のアクティブパターンレジストリに自身のストリームパターンを登録しません。パブリッシャーは一致しないパターンをスキップし、そのラッパーは結果を無視します。空の Redis サーバー上で、`forWorker` と `NotificationPublisher` の組み合わせを完全な配信セットアップとして扱わないでください。アプリケーションの通常のパスを通じて、ルーティング、コンシューマーグループ、保存されたレコード、およびリトライ動作を検証してください。現在、このパッケージにはこのコントラクト全体を確立する単一のモジュールファクトリは提供されていません。

## カスタムチャネル — 例：SMTP メール {#a-custom-channel--eg-smtp-email}

SMTP には既存の [titan-mailer](../modules/mailer.mdx) パッケージを使用してください。`@omnitron-dev/titan-mailer/notifications` の `MailerEmailChannel` は、`MailerService` をチャネルレジストリに適合させます。遅延型の永続配信には、アプリケーションのアウトボックスまたは `PostgresMailOutbox` と組み合わせて `MailDeliveryWorker` を使用してください。

通知パッケージの `AbstractEmailChannel`、`AbstractSMSChannel`、および `AbstractPushChannel` は拡張ポイントです。オプションのライブラリピアは、SendGrid、SES、Twilio、FCM、または APNS 用のプロバイダーをインストールしません。カスタムチャネルは、自身のトランスポートの初期化、エラー、およびシャットダウンを管理する必要があり、登録だけでは永続的なリトライトランザクションは提供されません。

## モジュール間のワイヤリングに関する注意事項 {#cross-module-wiring-notes}

| 関心事 | 実際の所有者 |
| --- | --- |
| 設定とレートチェック | `NotificationsService.send` パス。イベントワーカーのアプリケーションポートには独自のポリシーが必要 |
| レンダリング | 呼び出し元が `TemplateEngine` を呼び出し、`send` はレンダリング済みペイロードを受け取る |
| チャネル配信 | 登録済みチャネルが `send` 内で呼び出される。遅延処理には個別のコンシューマー / アウトボックスが必要 |
| ワーカーの開始 / 停止 | ホストが呼び出し元所有の Redis クライアントを使用して明示的なメソッドを呼び出す |
| ヘルスチェック | `NOTIFICATIONS_HEALTH` を解決し、HealthService に明示的に登録する |
| ライフサイクルトピック | オプションの `titan-events`。Rotif のトランスポートトピックとは別個 |
| リトライと DLQ | トランスポート固有。イベントワーカーは Rotif の DLQ ポリシーを共有せず、`maxDeliveries` 後にポイズンメッセージを承認（acknowledge）する |
| スケジューリング | トランスポートのパブリッシュを遅延させる。`send` 内のローカルチャネルは引き続き即座に実行される |

## 本番環境向けチェックリスト {#production-checklist}

- 1 つのメッセージコントラクトを選択し、プロデューサー、ルーティング、コンシューマー、および最終結果をトレースしてください。
- 既存のパターン登録によってセットアップの漏れが隠れないよう、空の Redis インスタンスでテストしてください。
- 正確なチャネル ID と必要な具象実装を登録してください。
- 設定ポリシーと永続リトライは、実際に配信を実行するレイヤーに配置してください。
- 選択したパスに合わせて保持期間（リテンション）を設定してください。イベントワーカーのデフォルト値は一般的な Rotif / DLQ の設定とは異なります。
- 保留中（pending）、失敗（failed）、受け付け済み（accepted）の結果を個別に監視してください。ブローカーによる受け付けを受信トレイへの配信完了とみなさないでください。
- 依存関係を閉じる前に受け付けを停止し、未処理の作業を完了させてください。

## 関連項目 {#see-also}

- [`titan-notifications`](../modules/notifications.mdx) — 完全なリファレンス
- [`titan-events`](../modules/events.mdx) — プロデューサーが発行するインプロセスイベント
- [`titan-ratelimit`](../modules/ratelimit.mdx) — 代替のレート制限バッキング
- [`titan-redis`](../modules/redis.mdx) — Rotif トランスポートの基盤
