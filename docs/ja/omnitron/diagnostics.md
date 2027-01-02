---
id: "ja/omnitron/diagnostics"
slug: "/ja/docs/omnitron/diagnostics"
title: "運用診断"
description: "診断結果の解釈、証跡の追跡、および CLI や Console での復旧確認について説明します。"
locale: "ja"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "59724bdd14c9901b"
---

# 運用診断 {#operational-diagnostics}

診断では、何が失敗し、何が観測され、何がサービスを復旧できるのかを明確にする必要があります。Omnitron は、コマンド、ランタイムヘルス、および通知アダプター全体で同じ診断結果（finding）のコントラクトを使用します。情報の捕捉は復旧を意味するものではなく、ブローカーの受け付けも担当者がメッセージを受信したことを意味するものではありません。

`doctor` は、Titan の `metrics_samples` テーブルを含む完全な内部データベーススキーマをチェックします。通常のテスト用型チェックでは、必須テーブル一覧に Omnitron 自身のテーブルだけでなく継承されたモジュールテーブルも含まれているかを検証します。メトリクステーブルの欠落は、正常な空のチャートではなくデータベースの診断問題として扱われます。

## 障害の調査 {#investigate-a-failure}

```bash
omnitron --json health
omnitron --json doctor
omnitron --json doctor --volumes-only
omnitron --json doctor --compare-volumes baseline-volumes.json
omnitron logs omnitron -n 100
omnitron inspect project/stack/application
omnitron migrate status --daemon
```

`doctor --volumes-only` はマウントされたホストボリュームをオンデマンドで検査します（ソケットフィンガープリント、デバイス、およびファイルシステム ID でグループ化し、`capacityVaries`、`infra.minio-capacity`、`infra.storage-reserve`、`infra.volume-capacity`、`infra.health-probe` にフラグを立てます）。一方、`--compare-volumes <file>` は保存されたボリュームスナップショットとの差分を取ります（`infra.volume-comparison`）。

Console のノード診断には、CLI と同じヘルスインジケーターが表示されます。`runtime-diagnostics` インジケーターは未解決のランタイム障害を保持します。**Evidence and recovery**（証跡と復旧）を展開すると、原因、発生回数、および次のステップを確認できます。ログリンクでは選択中のノードが維持されます。ノードを切り替えると、前のノードの測定値は即座にクリアされます。ダイアログは選択したノードが応答するまで読み込み状態を表示し、古いリクエストが新しいチェック結果を上書きすることはありません。

| 障害境界 | 証跡と対応 |
| --- | --- |
| アプリケーションプロセス | Titan が運用エラーを分類してシャットダウンを制御し、Omnitron がプロセス状態を監視してログを捕捉します |
| デーモンプロセス | 未処理の Promise 拒否、未捕捉の例外、および起動失敗により、機密情報がマスクされた構造化診断データが生成されます |
| スケジュールされたジョブ | セッションクリーンアップ、メトリクス、アラート評価、フリートのハートビート、ログローテーション、およびレプリケーションは、次回の実行が成功するまで障害状態を保持します |
| 起動時の依存関係 | マイグレーションの失敗、スケジューラ登録の欠落、テレメトリ、トレース、およびリーダー選出はヘルス情報上で引き続き確認できます |
| データベース | クエリ拒否、ネストされた原因、ドライバーコード、トランザクション／ロールバックの失敗、およびマイグレーション整合性をそれぞれ区別して確認できます |
| イベントオブザーバー | 非同期の通常オブザーバーおよびワイルドカードオブザーバーの障害は呼び出し元に伝播します。通知ライフサイクルオブザーバーの障害は、配信済みメッセージを再送することなくヘルス状態を低下させます |
| アラート配信 | 既存のアラートアウトボックスは保留中の状態遷移を保持し、コンシューマー不在を含む配信失敗を記録します |
| 通知トランスポート | 診断アダプターは、キュー済み、重複、コンシューマー利用不可、およびパブリッシュ失敗を区別します |

ランタイムヘルスはこのデーモンプロセスの上限付きプロジェクションであり、第 2 の永続イベントストアではありません。アクティブな診断コードは最大 100 件まで保持され、重複発生回数がカウントされます。永続的な記録となるのはデーモンログです。上限により破棄されたレコードはプロジェクションカバレッジの欠落として報告され、再起動するとログではなくプロセスローカルの状態がクリアされます。未処理の障害が自動的に復旧済みとみなされることはありません。定期ジョブは、次回の実行が成功した後にのみ自身の診断結果をクリアします。

緊急用の stderr 境界ではネイティブの同期書き込みを使用します。ディスクフル、閉じたパイプ、または書き込み不可のディスクリプタによって未処理のストリームエラーが発生し、別の障害を報告している最中にオーナープロセスが終了してしまうのを防ぐためです。書き込みに失敗した場合は、元の診断問題が解決した後も、失敗回数、直近のエラー、およびタイムスタンプが `runtime-diagnostics` ヘルスに保持されます。これらのレコードは上限付きメモリ内に保持されるため、ストレージが利用できない状態では永続的に記録されません。次回の出力試行が成功すると現在の出力エラーはクリアされますが、失敗回数は残ります。Titan ロガーシンクのヘルスと永続ログジャーナルは、それぞれ独自の非同期障害とコミット確認応答を報告します。ログ呼び出しが受け付けられただけでは、永続化が完了したことの証明にはなりません。

プロセスモニターは Titan のシャットダウンポリシーを置き換えることなく例外を監視します。致命的な例外はログに記録しただけでは安全になりません。また、ヘルスステータスが正常であってもアプリケーションの正しさが証明されるわけではありません。ドメイン固有のヘルスチェックを登録し、そのカバレッジを監視してください。ランタイムインジケーターを持たない古いデーモンは、`doctor` では未検査カバレッジとして表示されます。

## ディスク障害が発生した稼働中のホスト {#host-storage-health}

*Omnitron 0.4.15 以降で利用可能です。*

2 台構成のディスクミラーで片側を失った後でも、サーバーはリクエストへの応答を継続できます。残ったディスクが読み書きを処理しますが、もう 1 つ障害が発生するとアレイがオフラインになるおそれがあります。空き容量のチャートやアプリケーションのヘルスチェックの成功だけでは、データのコピーがいくつ残っているかを把握することはできません。

各 Linux デーモンは、監視間隔ごとに自身のカーネルストレージインベントリを読み取ります。組み込みの **Linux storage degraded** ルールは、最初の障害が確認された時点で重大アラートをオープンします。RAID1 ミラーの場合、同じインシデント内に次の 3 つの観測結果が現れることがあります。

| カーネルの観測結果 | 運用上の解釈 |
| --- | --- |
| `md0` が `degraded=1` および 2 つのメンバーのうち 1 つが同期中であることを報告している | ミラーの冗長性が失われています。 |
| `nvme1` が `state=dead` を報告している | Linux はそのコントローラーを使用できなくなっています。 |
| `nvme1n1` が `sectors=0` を報告している | 名前空間から現在利用可能な容量が公開されていません。 |

報告元のノードを特定するには **Alerts**（アラート）を開きます。システム読み取り権限がある場合、**Inspect storage**（ストレージを検査）をクリックすると該当ホストの **Storage**（ストレージ）タブに直接移動します。認証済みメッシュ経由で同じデータを取得するには、`omnitron --json system --node <node-id>` を使用します。カーネル障害によって影響を受けたデバイスが特定されるため、ハードウェア技術者はそれらの観測結果をもとに、ドライブ自体の故障か、スロット、コントローラー、あるいは電源装置の問題かを切り分けることができます。

反復的なサンプリングにより同じインシデントが更新されます。切断されたノード、読み取り不能なデバイス、またはリビルド中のミラーでは復旧を確認できません。デーモンが影響を受けたデバイスまたは関連するミラーの復旧を観測すると、解決済みへの遷移が記録されます。発生元のデーモンは、設定されたアラートシンクを通じて重大な状態遷移を配信します。ノードが同期されると、コントローラーにインシデントが表示されます。まずコントローラーを更新し、その後で監視対象ノードを更新してください。古いデーモンでは、ハードウェアヘルスを報告せずに空き容量のみを報告する場合があります。

## プロセス、ヘルス、および起動の前提条件 {#process-health-and-start-prerequisites}

`stack list`、`stack status`、および Console では、プロセスのライフサイクルとアプリケーションのヘルスが別々に表示されます。**Running**（実行中）は期待されるプロセスがオンラインとして観測されたことを意味し、ドメインチェックに合格したことを証明するものではありません。**Healthy**（正常）、**Health warning**（ヘルス警告）、**Unhealthy**（異常）、および **Health unknown**（ヘルス不明）がそれらのチェック結果を表します。意図的に停止されたアプリケーションのヘルスは、架空のプローブ失敗ではなく **Not running**（停止中）となります。

スタック詳細では、アプリケーション、物理ノード、および失敗または警告のチェック結果が保持されます。別のノードにある正常なレプリカによって、未観測のレプリカが隠蔽されることはありません。欠落している測定値および失敗したオーナー／ノードの読み取りは不明のままになります。ローカルの同時スタックリーダーは 1 つのオーナー観測結果を共有し、読み取り中に置き換えられたプロセスが前のプロセスのヘルスを引き継ぐことはありません。CLI と Console は、`@omnitron-dev/omnitron/stack-reading` の `stackHealthReading` と `healthLabel` を通じて同じ読み取り結果を使用します。

```typescript
import { stackHealthReading, healthLabel } from '@omnitron-dev/omnitron/stack-reading';

type StackHealthInput = Parameters<typeof stackHealthReading>[0];

export function formatStackHealth(observation?: StackHealthInput) {
  const reading = stackHealthReading(observation);
  return `${healthLabel(reading.status)}: ${reading.detail}`;
}
```

**Start prerequisites**（起動の前提条件：`stack diagnose`）は独立した読み取り専用のプリフライトチェックであり、起動に何が必要になるか、または何が変更されるかを説明します。アプリケーションを起動することはなく、将来の起動時におけるヘルスを保証するものでもありません。

## スタックのインフラストラクチャ所有権 {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` および Console のスタック診断では、推論されたサービスをチェックする前にプロビジョニング権限を検査します。`controller` および `external` のインフラストラクチャ所有権の場合、**Infrastructure ownership**（インフラストラクチャ所有権）はプロビジョニング／マイグレーションの所有者を説明し、エンドポイントへの到達可能性、認証情報、およびスキーマが実際にチェックされるまで **Application connections**（アプリケーション接続）は **unknown**（不明）のままになります。ノードがその読み取り結果を正常（green）にするために代替のデータベースやコンテナを作成することはありません。インフラストラクチャ宣言の競合やコントローラーソースバインディングの欠落がある場合は、設定理由により診断がブロックされます。[インフラストラクチャ所有権](./infrastructure.md#infrastructure-ownership)を参照してください。

## RPC 接続とレプリケーション {#rpc-connection-and-replication}

`omnitron node check <id>` を実行するか、**Nodes → Diagnostics** を開きます。どちらも同じ接続の読み取り値を使用します。稼働中のアプリケーション、SSH で到達可能なマシン、および有効に認証された RPC セッションは、それぞれ別の観測項目です。

スタックビューおよびリリースビューでは **Inventory observed** または **Inventory unavailable** と報告されます。後者は、コントローラーがアプリケーションの所有権を読み取れなかったことを意味し、ホストやトランスポートがオフラインであることの証明にはなりません。トポロジーはそのノードを **unknown** として保持し、`stack status` はそのインベントリを **unobserved** として報告します。接続障害とプロセスオーナーの取得不可を切り分けるには、ノード診断を使用してください。アプリケーションインベントリが利用不可であっても、レプリケーションは稼働し続けることがあります。

| 観測状態 | 意味と次のステップ |
| --- | --- |
| Connected directly / through SSH | 直近の RPC ハートビートがあり、サービス資格情報が検証済みです。レプリケーションは別途確認してください |
| Opening / authenticating | 接続の確立処理が進行中です |
| Disconnected / retrying | トランスポートエラー、クリーンアップエラー、次回再試行時刻、および試行回数を確認してください |
| Stale heartbeat | 現在の到達可能性は不明です。過去の ping 成功は現在の健全性を示すものではありません |
| Catching up | 配信は稼働中ですが、最も古い保留中エントリが 60 秒以上経過しています |
| Delivery active, age unavailable | 古いノードは確認応答を報告しますが、キューの経過時間を証明できません。ラグを検証するにはノードをアップグレードしてください |
| Replication behind | エントリが待機中であり、60 秒間確認応答が到着していません |
| Replication failing | 報告された読み取り、取り込み、または確認応答のエラーを調査してください。キュー内のエントリは保留のまま残ります |
| Replication unknown | 直近の認証済み接続または最新のレプリケーション読み取り値が利用できません |

マスターは通常 15 秒ごとにプルを行います。**In sync** はキューが空であることを意味します。**Keeping up** には、直近の確認応答と、最も古い保留中エントリの経過時間が 60 秒未満であることの両方が必要です。新しい確認応答だけではこれを証明できません。大きく古いバックログがまだ追いつき中である可能性があるためです。キューの経過時間の証跡を持たない古いノードでは、緑色の同期状態ではなく **delivery active, queue age unavailable** が表示されます。診断詳細には、`oldestPendingAgeMs`、ノードローカルの `lastSyncAgeMs`（クロックスキューを回避するため）、およびアイドル時間を含む直近 60 秒間の移動ウィンドウにおける `deliveryRatePerSecond` が含まれます。新たに確認応答された行のみがカウントされ、重複した確認応答によって進捗が更新されることはありません。データベースの読み取り障害は、空のキューとしてではなく利用不可として伝播されます。スレーブのレガシーな `connected` フィールドはオプションのプッシュチャネルを表すものであり、マスター主導のレプリケーションに関する証跡ではありません。ステータス要求が失敗した場合は、その理由とともに **unavailable** として表示されます。

オプションのテレメトリリレーには独自の明示的な観測項目があり、`@omnitron-dev/omnitron/relay-reading` の `relayReading(data)` を通じて CLI と Console で同一に解釈されます。ローカルデータベースアグリゲーターを使用するコントローラーは、リモートトランスポートを必要とせずに **local database** を報告します。停止したリレー、宛先の欠落、トランスポート障害、またはドロップされたエントリは引き続き可視化されます。ワーカーはログとメトリクスに永続的なレプリケーションアウトボックスを使用するため **not applicable** を報告します。その確認応答の証跡については上記を参照してください。これは明示的なノード応答であり、サービスエラーの欠如から推測されるものではありません。このコントラクトを持たない古いノード、認証の失敗、および読み取りの失敗は、ゼロロスカウンターを捏造することなく、理由付きで **unavailable** のままとなります。

```typescript
import { relayReading } from '@omnitron-dev/omnitron/relay-reading';

type NodeRelayStats = Parameters<typeof relayReading>[0];

export function summarizeRelay(stats: NodeRelayStats) {
  const view = relayReading(stats);
  return `[${view.state}] ${view.label} — ${view.detail}`;
}
```

Netron の切断イベントおよびハートビート障害は、5 秒から 2 分のバックオフを伴う再接続をトリガーします。ピアと SSH トンネルのクリーンアップは独立して実行され、合計 5 秒の期限が設けられているため、クローズ処理の停滞によって再試行が無効化されることはありません。代替の接続では再度認証が行われます。`authenticated` はそのピアがサービス資格情報を受け入れた後にのみ true になり、切断時にリセットされます。古いピアからの応答がその状態を上書きしたり、新しい作業を確認応答したりすることはできません。RPC 操作は暗黙的にリプレイされることはなく、明示的に再試行可能でべき等な操作のみが再試行を選択します。

`OmnitronNodes.getMeshStatus()` には、`lastHeartbeat`、`lastError`、`reconnectAt`、`reconnectAttempt`、`cleanupError`、`syncStatus`、`syncStatusAt`、`lastSyncStatusError`、`lastPullError`、および `lastPullAt` が含まれます。これらのタイムスタンプは観測時刻を表すものであり、ポーリング間の状態を保証するものではありません。Console は開いている診断ダイアログを 5 秒ごとに更新し、非表示中またはビジー状態のときはリクエストを一時停止します。

## クラシックサービスと完了済み作業 {#classic-services-and-completed-work}

`script` を通じて起動されたアプリケーションは、エコシステムエントリ内で `readiness` を宣言します。これがない場合、`readiness_not_configured` により `degraded` のままとなります。`online` だけではレディネスは確立されません。ネイティブブートストラップアプリケーションは `hooks.onHealthCheck` を使用し、オプションの HTTP プローブでその判定を補完できます。

```typescript
{
  name: 'service',
  script: './service.mjs',
  readiness: {
    intervalMs: 5_000,
    timeoutMs: 3_000,
    probes: [{
      name: 'service HTTP', type: 'http',
      url: 'http://127.0.0.1:4720/health',
      expect: { status: 'ok', revision: expectedRevision },
    }],
  },
}
```

HTTP プローブは期待されるステータス（デフォルトでは 200）を要求し、リダイレクトを拒否し、オプションでトップレベルの JSON フィールドとの完全一致を検証します。これは宣言されたコントラクトを確認するものであり、すべてのビジネス操作を確認するものではありません。フロントエンドには `expect` なしで `/` を使用し、サービスにはドメインフィールドを使用してください。レスポンスは 64 KiB に制限されており、診断結果にレスポンスボディや URL クエリ文字列が含まれることはありません。URL 内の資格情報は拒否されます。

クラシックなバックグラウンドワーカーの場合は、`heartbeat` プローブを 1 つ宣言します。

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

その作業とは無関係なタイマーではなく、**実際に完了した作業の後**に報告してください。

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

障害発生時は、失敗したチェック名と復旧ヒントを添えて `unhealthy` を公開する必要があります。初回の `degraded` レポートでは、最初のサイクルがまだ保留中であることを説明できます。各書き込みは必ず await してください。ヘルパーは mode-0600 のファイルをアトミックに置き換えます。レポートパスが設定されていないスーパーバイザー外では何もしません（no-op）。自動的な healthy ハートビートは存在しません。鮮度の上限は、実際の作業時間に加えて通常のアイドル間隔をカバーするように設定してください。レポートの欠落、期限切れ、不正な形式、または未来のタイムスタンプはレディネスに失敗します。

Omnitron は、各クラシック起動時に `OMNITRON_HEALTH_FILE`（アプリケーションの `cwd` に対して解決されます）と新しい `OMNITRON_RUN_ID` を渡します。ラッパーはこれらの環境変数を継承する必要があります。以前の起動からのレポートは拒否されます。他の言語でも、同じ UTF-8 JSON コントラクトをアトミックに公開できます。

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` は完了時のミリ秒単位の Unix 時刻です。この例の値ではなく実際の時刻を使用してください。レポートでは 1〜32 個の名前付きチェックと最大 64 KiB を受け付けます。シンボリックリンクおよび特殊ファイルは拒否されます。チェックがパスしても、全体の失敗を隠すことはできません。ブートストラップワーカーは、ハートビートファイルの代わりに Titan のヘルスフックを使用します。

計測はヘルスリーダーによってオンデマンドで駆動されます。同時読み取りはプローブを共有し、結果は `intervalMs`（デフォルト 5 秒）の間キャッシュされます。設定や起動の変更によりそのキャッシュは無効化されます。状態遷移時には `application.readiness.changed` デーモンログイベントが生成されます。CLI の `health`、宣言された `health-check` プローブ、および Console はすべて同じ計測値を使用します。ハートビート宣言を追加した後は、チャネル変数を受け取るためにそのワーカーを再起動してください。

### イミュータブルなリリース {#immutable-releases}

オペレーターは、インストール済みリリースを編集することなく HTTP レディネスを追加できます。ノードの `~/.omnitron/config.json` において、`applicationReadiness` は完全修飾された正確なアプリ名を同じプローブコントラクトにマッピングします。例：

```json
{
  "applicationReadiness": {
    "project/production/service": {
      "probes": [{ "name": "service HTTP", "type": "http", "url": "http://127.0.0.1:4720/health", "expect": { "status": "ok" } }]
    }
  }
}
```

このフィールドを既存のデーモン設定にマージしてください。他の設定を置き換えないでください。制御されたデーモン再起動により有効になります。ワイルドカードおよびハートビートの注入は拒否されます。これはアプリケーションにレディネス宣言がない場合のフォールバックであり、アプリケーション自身が持つ宣言が優先されます。ネイティブのドメインヘルスは常に保持されます。新しいアプリケーションリリースでは独自のコントラクトを宣言し、通常のロールアウト中にこのオペレーター用フォールバックを削除できるようにする必要があります。

## コンテナ状態とスタックの意図 {#container-state-and-stack-intent}

Docker インジケーターは Docker とローカルスタックレジストリを読み取ります。有効または実行中のローカルスタックのコンテナは必須であり、コンテナが欠落している場合や停止している場合はヘルスチェックに失敗します。unhealthy または starting のヘルスチェックは引き続き表示されます。既知の無効化されたローカルスタックに属する正常停止済みコンテナは、意図的に非アクティブであると報告され、過去の失敗したヘルスチェックは現在の障害としては扱われません。これによりコンテナが起動、削除、または再作成されることはありません。アクティブなスタックの **current reconciler inventory** から除外された停止済みコンテナは、退役済みとして報告されます。スタック名の一致だけでは退役を証明できません。退役済みコンテナがまだ実行中の場合は警告のままとなり、必須コンテナが欠落している場合は引き続き失敗となります。

所有権が不明であることは警告であり、コンテナが不要であることの証明ではありません。未ロードの設定、未登録のスタック、および望ましい状態の読み取り失敗は明示されたままになります。意図を変更する前に、プロジェクト設定、スタックの起動、およびコンテナログを確認してください。キャッシュされたリコンサイラー状態がレディネスを主張していたとしても、Docker が利用できない場合はインジケーターは失敗となります。同時に発生したすべての失敗理由は保持されます。

## ドメインレディネス {#domain-readiness}

プロセス状態とレディネスは異なる問いに答えるものです。`online` は、監視対象プロセスが実行中であることを意味します。イベントループが正常に動作しているワーカーであっても、データのコミットやビジネス処理の完了ができない状態である可能性があります。

ブートストラップに `hooks.onHealthCheck(app)` を実装し、パブリックな `AppHealthAnswer` コントラクトを返します。

```typescript
import type { AppHealthAnswer } from '@omnitron-dev/omnitron';

const report: AppHealthAnswer = {
  status: 'unhealthy',
  checks: [{
    name: 'ingestion',
    status: 'fail',
    message: 'source_stale: no committed observations in the required window. Check collector errors and queue write capacity.',
  }],
};
```

失敗した依存関係またはストリーム名を明記してください。安定したエラーコード、観測された状態、サービスへの影響、および次に実施すべき有用な確認項目を含めます。これらは `checks[].message` で返してください。プライベートの `details` オブジェクトは診断チェックとして転送されません。デーモンはアプリケーション/プロセス名をプレフィックスとして付与し、同じメッセージを `omnitron health <app>` および Console のアプリケーションヘルスビューに伝達します。

- 接続性だけでなく、作業の成功と鮮度をプローブしてください。Redis は OOM で書き込みを拒否しながら `PING` に応答でき、コレクターはイベントを受信しながら 1 件もコミットしないことがあります。
- 必須のすべてのストリームを考慮してください。結果の欠落、古いサイクル、および読み取り不能な応答が、空のリストやデフォルトステータスによって healthy になってはなりません。
- 古いヘルス形式を適合させる際は、ワーカーの失敗判定をそのまま保持してください。アダプターが原因を特定できないからといって状態を昇格させないでください。
- 障害および復旧の状態遷移は Titan の構造化ロガーで記録してください。リソース識別子と証跡を含め、変化のない healthy ポーリングのログ出力は抑制し、シークレットや生のリクエストペイロードは避けてください。
- 必須の作業が成功した後にのみヘルスを回復させてください。ソースの再接続により数分間データウィンドウが不完全なままになることがありますが、そのウィンドウが使用可能になるまでその説明を保持してください。障害の証跡を消去したり、欠損データを捏造したりしないでください。

プローブを再実行せずに完了済みのドメインチェックを単一の `AppHealthAnswer` に集約し（かつ許容された非クリティカルな障害を保持しつつ）、`@omnitron-dev/omnitron/health` からエクスポートされている `aggregateAppHealth(checks, { running, nonCritical })` を使用します。

Omnitron デーモンランタイムを取り込むことなく起動時に必須の PostgreSQL テーブル、カラム、および外部キーを検証するには、`@omnitron-dev/omnitron/readiness`（`@omnitron-dev/titan-database/readiness` から再エクスポート）からスタンドアロンのスキーマチェッカーをインポートします。

```typescript
import {
  requirePostgresSchema,
  requiredColumn,
  nullableColumn,
  SchemaReadinessError,
  type PostgresSchemaRequirement,
} from '@omnitron-dev/omnitron/readiness';

type Pool = Parameters<typeof requirePostgresSchema>[0];

const schema: PostgresSchemaRequirement = {
  name: 'orders-service',
  tables: {
    orders: {
      columns: {
        id: requiredColumn('uuid'),
        settled_at: nullableColumn('timestamptz'),
      },
    },
  },
};

export async function assertSchema(pool: Pool) {
  try {
    await requirePostgresSchema(pool, schema);
  } catch (err) {
    if (err instanceof SchemaReadinessError) throw err;
    throw err;
  }
}
```

登録済みのエクスペリメントについては、診断アダプターをイミュータブルなワーカーアーティファクトの外部に配置してください。有効化の前後でピン留めされたアーティファクトを検証し、影響を受けるワーカーのみを再起動してください。運用上の復旧作業によって、既存のエクスペリメント ID の下で新しい実装が暗黙的に作成されてはなりません。

## 同じヘルスコントラクトによるメンテナンスの監視 {#supervise-maintenance-with-the-same-health-contract}

独立したライフサイクルが必要な場合、インフラストラクチャのメンテナンスをエコシステムアプリケーションとして宣言してください。実行間隔、重複実行の防止、およびシャットダウンには Titan Scheduler を使用します。`onHealthCheck` を通じて名前付きチェックを返すことで、CLI と Console が同じポリシー、最後に完了した試行、依存先の容量、およびリカバリアクションを報告できるようになります。スケジューラのティックだけでは、その処理が成功した証明にはなりません。

永続ストリームパイプラインでは、安全なクリーンアップポリシーに経過時間の境界とすべてのコンシューマーグループによる確認応答の両方が必要です。グループ位置と保留中エントリの検査は削除とアトミックに実行してください。前回の観測で計算された境界はすでに古くなっている可能性があります。必須のジャーナルコンシューマーが欠落している場合はクリーンアップを拒否してください。サイクルあたりの処理量を制限し、応答が失われた後は境界を再計算してリトライします。再利用可能なメンテナンスコンポーネントのデフォルトは観測モードにし、能動的な削除は明示的なデプロイポリシーとして設定してください。

通常の書き込みが拒否された場合でも、容量の回復が可能であり続けなければなりません。たとえば、`XADD` に付随するインラインのストリームトリミングでは、Redis が OOM によって書き込み全体を拒否した場合にメモリを解放できません。その実際の障害下における独立したクリーンアップに加え、保留中エントリ、未読バックログ、複数コンシューマー、および観測から実行までの間のコンシューマー作成についてもテストしてください。容量インジケーターは書き込みバジェットを読み取り、有益な処理が再開されるまで障害状態を保持する必要があります。

成功したすべてのポーリングではなく、状態遷移と制限された処理サマリーをログに記録してください。観測専用モードやブロックされたクリーンアップは、データが保持された理由とともに劣化状態のレディネスとして表示します。運用ポリシーの変更によって実験の登録済み実装が変わってはならない場合は、メンテナンスをイミュータブルなアプリケーションアーティファクトから分離してください。プロデューサー自身の保持制限もドキュメント化してください。メンテナンスガードはパイプライン全体よりも強い保証を約束することはできません。

## トランスポートに依存しない単一のコントラクト {#one-transport-independent-contract}

`@omnitron-dev/omnitron/diagnostics` からインポートします。スタンドアロンの Titan アプリケーションでは `@omnitron-dev/titan/diagnostics` からインポートしてください。

- `DiagnosticFinding`: 安定した `id`、重要度、タイトル、根拠、および任意の対処法。
- `DiagnosticEvent`: 検出結果に加えて `eventId`、タイムスタンプ、ソース、発生/解決済み状態、および任意の相関識別子/リソース識別子を含みます。
- `DiagnosticSink.deliver(event)`: キュー投入済みまたは重複のレシートを返すか、拒否します。
- `describeError`: `AggregateError` やデータベースドライバーのエラーコードを含む、サイズ制限付きかつ循環参照安全なネストされた原因のフォーマットを行います。`describeError(error, 0, sensitiveValues)` は、メッセージやネストされた原因を切り詰める前に、指定された認証情報の値もマスクします。サブプロセスエラーの位置引数に認証情報が含まれる可能性がある場合に使用してください。
- `sanitizeDiagnostic`: 配信前にコントラクトの検証、フィールドの許可リスト適用、一般的な認証情報形式のマスク、およびテキストと根拠のサイズ制限を行います。

運用上の事実のみを送信してください。認証情報のマスクは防御策であり、リクエストボディ、個人データ、SQL リテラル、または任意のメタデータを含めることを許可するものではありません。生のスタックトレース、ヘッダー、およびペイロードオブジェクトはアダプターによって転送されません。

## オプションの Titan 通知アダプター {#optional-titan-notification-adapter}

メッセンジャー固有の統合は意図的に分離されています。ユニバーサルブリッジは、構成済みの `titan-notifications` トランスポート、そのキュー、リトライポリシー、および DLQ を使用します。競合する配信エンジンを新たに作成することはなく、明示的に接続して呼び出されるまで何も送信しません。

```typescript
import { NotificationsModule } from '@omnitron-dev/titan-notifications';
import {
  DiagnosticNotificationsModule, DIAGNOSTIC_NOTIFICATION_SINK,
} from '@omnitron-dev/titan-notifications/diagnostics';

const diagnosticsModule = DiagnosticNotificationsModule.forRoot({
  notifications: NotificationsModule.forRoot({ redis: process.env.REDIS_URL! }),
  channel: 'diagnostics.operational',
});
// Import diagnosticsModule in your Titan module and inject
// DIAGNOSTIC_NOTIFICATION_SINK where diagnostics are published.
```

パブリッシュする前にコンシューマーを登録してください。メッセージはタイプ `operational.diagnostic` とメタデータ `schemaVersion: 1` を使用します。デフォルトのチャネルは `diagnostics.operational` で、critical/error イベントは urgent/high の優先度を要求します。重複排除には 24 時間のトランスポートウィンドウでイベント ID と状態遷移を使用します。リトライ時も同じ ID を再利用してください。このウィンドウ外の配信では重複が発生する可能性があるため、受信側は冪等性を維持する必要があります。キュー投入済みのレシートはブローカーへの到達のみを確認するものです。後続の配信はコンシューマーの確認応答、リトライ、および DLQ 処理によって決まり、エンドツーエンドの厳密な 1 回限り（exactly-once）配信は保証されません。

`DiagnosticDeliveryError` は、コンシューマーが存在しないか、パブリッシュが未確認であることを意味します。他のストリームが受け入れた場合でも、1 つのストリームが失敗するとファンアウト全体が拒否されます。同じイベント ID でリトライしてください。確認済みのストリームはリトライを重複排除し、失敗したストリームはそれを受け入れることができます。Redis の障害や無効な確認応答が重複としてカウントされることはありません。パブリケーションと並行してエラーオブザーバーが失敗した場合も含め、トランスポートの原因は認証情報をマスクした状態で保持されます。これにより、既存の永続プロデューサーは、一致するすべてのストリームがイベントを確認応答するまで保留中のレコードを保持できます。

明示的な重複排除キーは、パーセントエンコーディングによって句読点や記号を保持します。アップグレード時、以前はアンダースコア置換によって変更されていたキーは、新しいブローカー重複排除ウィンドウを開始します。コンシューマーの冪等性は、そのデプロイ境界をまたぐリトライにも対応している必要があります。

## 既存の Omnitron アラートアウトボックスの接続 {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` は `monitoring.alertSink` のペイロードを共通コントラクトに変換します。アラートシンクとして構成された公開メソッドから呼び出してください。リトライ間で安定した ID を維持し、発生（firing）と解決（resolved）で別々のイベント ID を生成します。

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

アラートアウトボックスは現在、重大なアラートの状態遷移を構成済みのシンクに配信します。このアダプターは、すべてのログ行やランタイムの検出結果を自動的に転送するわけではありません。タイムスタンプはアダプターでの受信時刻を記録し、元のアラート ID は相関付けのために引き続き利用可能です。メッセンジャーのルーティング、認証情報、受信者ポリシー、およびエスカレーションは、コンシューマー側の責務として別途追加する必要があります。

## 障害注入チェックリスト {#failure-injection-checklist}

アクセス拒否、到達不能なデータベース、ロールバックの失敗、アラートコンシューマーの欠落、拒否されたイベントハンドラー、および各一時的障害からのリカバリをテストしてください。元の原因、ヘルス状態、および終了コードを確認し、リトライによってコミット済みの作用が繰り返されないことを検証してください。[マイグレーションの保証](migrations.md)では、すべてのフレームワークレイヤーで使用されるトランザクションとチェックサムの境界について説明しています。


## ストレージ枯渇と実行オーナーシップ {#storage-exhaustion-and-execution-ownership}

バックグラウンドでの状態書き込みの失敗は即座に観測され、常駐オーナーによって保持されます。未処理の Promise 拒否にはなりません。オーナースナップショットは保留中の書き込み、書き込み失敗回数、および現在の永続化エラーを報告し、`execution.state-persistence` によって同じ検出結果が CLI と Console のヘルス状態でも利用可能になります。その後、**完全な（full）**スナップショットまたはクリアが成功すると、現在の状態の永続性を回復できます。それまでの間、オーナーの状態フラッシュは拒否され、クリーンなシャットダウンを認定することはできません。

`log-sinks` ヘルスインジケーターは、バックエンド出力先の障害とバイト欠損を報告します。`execution.log-sinks` は常駐オーナーの同等の根拠を報告します。別の出力先がいっぱいになった場合でも、健全なジャーナルはレコードの受信を継続します。後続の書き込みが成功しても、それ以前の未確認またはドロップされたバイトが消去されることはなく、カスタムトランスポートのエラーテキストはヘルスレスポンスから除外されます。履歴の完全性を主張する前に、シンクの容量と保持されているジャーナルを確認してください。

バックエンドの終了コードが 0 であるだけでは、意図的なプラットフォームのシャットダウンであることは証明されません。オーナーが終了した際、スーパーバイザーは停止状態として終了する前に、観測したオーナー PID および現在のホストブートと一致する `clean:true` レシートを必要とします。ダーティな状態、欠落、または古いレシートがある場合、ガーディアンはリコンシリエーション理由を保持したままブロック状態を維持し、生存しているアプリケーションプロセス上に別のオーナーを起動することはありません。スーパーバイザー自身の状態ファイルに書き込めない場合、そのプライベートステータスはその永続化障害をメモリ内に保持します。

仮想 `storageRoots` を持つマネージドマスターでは、`ControllerMetricsStorage` は（保持期間スイープをアクティブに保ちながら）`1/16` のリザーブウォーターマーク未満での PostgreSQL メトリクス書き込みを遅延させ、繰り返される定期ゲージをスロットリングすることでホストのリザーブを保護します（`sampledOut` と `droppedSamples`、詳細は[仮想ホストのリザーブ保護](./observability.md#virtual-host-reserve-protection)を参照してください）。[`openStorageJournal`](./infrastructure.md#trusted-storage-jobs) を基盤とする信頼済みバッチスケジューラは、ジャーナルのクォータまたはスロット上限に達すると `StorageJournalFullError`（`reason: 'limit' | 'storage'`）を送出し、`TrustedJournal` 上で `declineReady` と `recoverCommitted` を公開して、新たな予約を発行することなく `bindStorageJob(...)` ハンドルの `reconcile(id)` 経由で中断されたサブミッションを調整します。
