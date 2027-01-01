---
id: "ja/omnitron/diagnostics"
slug: "/ja/docs/omnitron/diagnostics"
title: "運用診断"
description: "診断結果の解釈、証跡の追跡、および CLI や Console での復旧確認について解説します。"
locale: "ja"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "2a04a832d9f9ddf6"
---

# 運用診断 {#operational-diagnostics}

診断結果は、何が失敗したのか、何が観測されたのか、そして何をすればサービスを復旧できるのかを示す必要があります。Omnitron は、コマンド、ランタイムの健全性、および通知アダプターにおいて同一の診断結果（finding）コントラクトを使用します。エラーの捕捉は復旧を意味せず、ブローカーによる受け付けは人間がメッセージを受信したことを意味するわけではありません。

`doctor` は、Titan の `metrics_samples` テーブルを含む完全な内部データベーススキーマを検査します。通常のテスト型チェックでは、必須テーブル一覧が Omnitron 自身のテーブルだけでなく継承されたモジュールテーブルも網羅しているかを検証します。メトリクステーブルの欠落は「正常な空のチャート」ではなく、データベースに関する診断結果として扱われます。

## 障害を調査する {#investigate-a-failure}

```bash
omnitron --json health
omnitron --json doctor
omnitron --json doctor --volumes-only
omnitron --json doctor --compare-volumes baseline-volumes.json
omnitron logs omnitron -n 100
omnitron inspect project/stack/application
omnitron migrate status --daemon
```

`doctor --volumes-only` はマウントされたホストボリュームをオンデマンドで検査し（ソケットフィンガープリント、デバイス、ファイルシステム ID ごとにグループ化し、`capacityVaries`、`infra.minio-capacity`、`infra.storage-reserve`、`infra.volume-capacity`、`infra.health-probe` にフラグを立てます）、`--compare-volumes <file>` は保存されたボリュームスナップショットとの差分を取ります（`infra.volume-comparison`）。

Console のノード診断では、CLI と同じ健全性インジケーターが表示されます。`runtime-diagnostics` インジケーターは未解決のランタイム障害を保持します。**Evidence and recovery** を展開すると、原因、発生回数、および次のステップを確認でき、ログへのリンクは選択中のノードを保持します。ノードを切り替えると、直前のノードの測定値は直ちにクリアされます。選択されたノードが応答するまでダイアログは読み込み状態を表示し、古いリクエストが新しいチェック結果を上書きすることはありません。

| 障害の境界 | 証跡と対応 |
| --- | --- |
| アプリケーションプロセス | Titan が運用エラーを分類してシャットダウンを制御し、Omnitron がプロセス状態の監視とログの捕捉を行います |
| デーモンプロセス | 未処理の Promise 拒否、捕捉されない例外、および起動失敗から、機密情報をマスキングした構造化診断情報が生成されます |
| スケジュール済みジョブ | セッションクリーンアップ、メトリクス、アラート評価、フリートハートビート、ログローテーション、およびレプリケーションは、実行が成功するまで失敗状態を保持します |
| 起動時の依存関係 | マイグレーション失敗、スケジューラー登録の欠落、テレメトリ、トレース、およびリーダー選出の問題が健全性（health）上に可視化されたままになります |
| データベース | クエリの拒否、ネストされた原因、ドライバーコード、トランザクション／ロールバックの失敗、およびマイグレーションの整合性を区別して識別できます |
| イベントオブザーバー | 非同期の通常オブザーバーおよびワイルドカードオブザーバーの失敗は呼び出し元に届きます。通知ライフサイクルオブザーバーの失敗では、配信済みメッセージを再送することなく健全性が低下します |
| アラート配信 | 既存のアラートアウトボックスが保留中の状態遷移を保持し、コンシューマー不在を含む配信失敗を記録します |
| 通知トランスポート | 診断アダプターがキュー投入済み、重複、コンシューマー利用不可、および公開（パブリッシュ）失敗を区別します |

ランタイムの健全性は、このデーモンプロセスにおける有界なプロジェクション（投影）であり、第 2 の永続イベントストアではありません。アクティブな診断コードは最大 100 件まで保持し、繰り返し回数をカウントします。永続的な記録となるのはデーモンログです。上限を超えて追い出されたレコードはプロジェクションのカバレッジ欠損として報告され、再起動するとログではなくプロセスローカルの状態のみがクリアされます。未処理の障害が自動的に復旧済みとみなされることはありません。定期ジョブは、次回の実行が成功した後にのみ自身の診断結果をクリアします。

緊急用の stderr 境界ではネイティブの同期書き込みを使用します。ディスク満杯、閉じられたパイプ、または書き込み不可のディスクリプターによって未処理のストリームエラーが送出され、別の障害を報告中のオーナープロセスが終了してしまうのを防ぐためです。書き込みに失敗した場合は、元の診断結果が解決した後も、失敗回数、直近のエラー、およびタイムスタンプが `runtime-diagnostics` の健全性に保持されます。これらの記録は有界メモリ内に保持されるため、ストレージが利用できない場合は永続的には記録されません。次回の出力試行が成功すると現在の出力エラーはクリアされますが、失敗回数は残ります。Titan ロガーシンクの健全性と永続ログジャーナルは、それぞれ独自の非同期障害とコミット確認応答を報告します。ログ呼び出しが受け付けられただけでは永続化は証明されません。

プロセスモニターは Titan のシャットダウンポリシーを置き換えることなく例外を監視します。致命的な例外はログに記録したからといって安全になるわけではありません。また、健全（healthy）ステータスであってもアプリケーションの正当性が証明されるわけではないため、ドメイン固有のヘルスチェックを登録してそのカバレッジを監視してください。ランタイムインジケーターを持たない古いデーモンは、`doctor` 上で未検査のカバレッジとして表示されます。

## ディスク障害が発生した稼働中ホスト {#host-storage-health}

*Omnitron 0.4.15 以降で利用可能です。*

2 台構成のミラーディスクの片側が失われても、サーバーはリクエストへの応答を継続できます。残ったディスクが読み書きを処理しますが、もう 1 度障害が発生するとアレイがオフラインになるおそれがあります。空き容量チャートやアプリケーションのヘルスチェックの成功だけでは、データのコピーが何個残っているかを知ることはできません。

各 Linux デーモンは監視間隔ごとに自身のカーネルストレージインベントリを読み取ります。組み込みの **Linux storage degraded** ルールは、最初の障害が確認された時点で重大（critical）アラートを発行します。RAID1 ミラーの場合、同じインシデント内に次の 3 つの観測結果が現れることがあります。

| カーネルの観測結果 | 運用上の解釈 |
| --- | --- |
| `md0` が `degraded=1` および 2 メンバー中 1 つが同期中と報告 | ミラーの冗長性が失われています。 |
| `nvme1` が `state=dead` と報告 | Linux はそのコントローラーをこれ以上使用できません。 |
| `nvme1n1` が `sectors=0` と報告 | その名前空間は現在利用可能な容量を公開していません。 |

**Alerts** を開いて報告元のノードを特定します。システム読み取り権限があれば、**Inspect storage** からそのホストの **Storage** タブへ直接移動できます。認証済みメッシュ経由で同じデータを取得するには、`omnitron --json system --node <node-id>` を使用します。カーネル障害は影響を受けたデバイスを特定するため、ハードウェア技術者はこれらの観測結果をもとに、ドライブ自体の故障か、スロット・コントローラー・電源の問題かを切り分けられます。

繰り返されるサンプリングによって同じインシデントが更新されます。切断されたノード、読み取り不能なデバイス、またはリビルド中のミラーでは復旧を確定できません。影響を受けたデバイスまたは関連するミラーの復元をデーモンが観測すると、解決済み（resolved）への遷移が記録されます。発生元のデーモンは、設定されたアラートシンクを通じて重大な状態遷移を配信します。ノードが同期すると、コントローラー上にそのインシデントが表示されます。アップデートはコントローラーを先に更新し、続いて監視対象ノードを更新してください。古いデーモンはハードウェアの健全性を報告せずに空き容量のみを報告する場合があります。

## プロセス、健全性、および起動前提条件 {#process-health-and-start-prerequisites}

`stack list`、`stack status`、および Console では、プロセスのライフサイクルとアプリケーションの健全性が別々に表示されます。**Running** は期待されたプロセスがオンラインとして観測されたことを意味しますが、ドメインチェックの通過を証明するものではありません。**Healthy**、**Health warning**、**Unhealthy**、および **Health unknown** がそれらのチェック結果を表します。意図的に停止されたアプリケーションは、架空のプローブ失敗ではなく **Not running** として扱われます。

スタック詳細では、アプリケーション、物理ノード、および失敗または警告となったチェックが保持されます。正常なレプリカがあっても、別ノード上の未観測のレプリカが隠蔽されることはありません。測定値の欠落やオーナー／ノードの読み取り失敗は unknown のまま維持されます。並行するローカルのスタックリーダーは単一のオーナー観測結果を共有し、その読み取り中に置き換えられたプロセスが以前の健全性を引き継ぐことはありません。CLI と Console は、`@omnitron-dev/omnitron/stack-reading` の `stackHealthReading` および `healthLabel` を通じて同じ読み取り結果を使用します。

```typescript
import { stackHealthReading, healthLabel } from '@omnitron-dev/omnitron/stack-reading';

type StackHealthInput = Parameters<typeof stackHealthReading>[0];

export function formatStackHealth(observation?: StackHealthInput) {
  const reading = stackHealthReading(observation);
  return `${healthLabel(reading.status)}: ${reading.detail}`;
}
```

**Start prerequisites**（`stack diagnose`）は独立した読み取り専用の事前チェックであり、起動に何が必要か、または何が変更されるかを説明します。アプリケーションを起動することはなく、将来の起動時における健全性を保証するものでもありません。

## スタックのインフラストラクチャ所有権 {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` と Console のスタック診断は、推論されたサービスを確認する前にプロビジョニング権限を検査します。`controller` および `external` のインフラストラクチャ所有権では、**Infrastructure ownership** がプロビジョニング／マイグレーションの所有者を説明し、エンドポイントへの到達可能性、認証情報、およびスキーマが実際に確認されるまで **Application connections** は **unknown** のままとなります。ノードがこの表示を正常（グリーン）にするために代替のデータベースやコンテナを作成することはありません。インフラストラクチャ宣言の競合やコントローラーソースバインディングの欠落がある場合は、設定上の理由により診断がブロックされます。[インフラストラクチャ所有権](./infrastructure.md#infrastructure-ownership)を参照してください。

## RPC接続とレプリケーション {#rpc-connection-and-replication}

`omnitron node check <id>` を実行するか、**Nodes → Diagnostics** を開いてください。どちらも同じ接続読み取り値を使用します。実行中のアプリケーション、SSHで到達可能なマシン、および正常に機能している認証済みRPCセッションは、それぞれ別個の観測対象です。

スタックビューおよびリリースビューでは、**Inventory observed** または **Inventory unavailable** と報告されます。後者は、コントローラーがアプリケーションの所有権を読み取れなかったことを意味し、ホストやトランスポートがオフラインであることの証明にはなりません。トポロジーはそのノードを **unknown** として保持し、`stack status` はそのインベントリを **unobserved** として報告します。接続障害とプロセス所有者の利用不可を区別するにはノード診断を使用してください。アプリケーションのインベントリが利用不可であっても、レプリケーションはアクティブなまま維持されることがあります。

| 観測状態 | 意味と次のステップ |
| --- | --- |
| Connected directly / through SSH | 最近のRPCハートビートと検証済みのサービス認証情報があります。レプリケーションは個別に確認してください |
| Opening / authenticating | 接続の確立が進行中です |
| Disconnected / retrying | トランスポートエラー、クリーンアップエラー、次回リトライ時刻、および試行回数を確認してください |
| Stale heartbeat | 現在の到達可能性は不明です。過去の成功したpingは現在の健全性を意味しません |
| Catching up | 配信はアクティブですが、最も古い保留中エントリが少なくとも60秒経過しています |
| Delivery active, age unavailable | 古いノードは確認応答（acknowledgement）を報告していますが、キューの経過時間を証明できません。遅延を検証するにはアップグレードしてください |
| Replication behind | エントリが待機中であり、60秒間確認応答が到着していません |
| Replication failing | 報告された読み取り、取り込み（ingestion）、または確認応答エラーを調査してください。キュー内のエントリは保留のまま残ります |
| Replication unknown | 最近の認証済み接続、または新しいレプリケーション読み取り値が利用できません |

マスターは通常15秒ごとにプルを実行します。**In sync** はキューが空であることを意味します。**Keeping up** と判定されるには、最近の確認応答があることと、最も古い保留中エントリが60秒未満であることの両方が必要です。新しい確認応答があるだけではこれを証明できません。古く大きなバックログが依然としてキャッチアップ中である可能性があるためです。キュー経過時間の証拠を持たない古いノードでは、緑色の同期状態ではなく、**delivery active, queue age unavailable** と表示されます。診断の詳細には、`oldestPendingAgeMs`、ノードローカルの `lastSyncAgeMs`（クロックスキューを回避するため）、およびアイドル時間を含む直近60秒間の移動ウィンドウにおける `deliveryRatePerSecond` が含まれます。新しく確認応答された行のみが計上され、重複した確認応答によって進捗が更新されることはありません。データベースの読み取り障害は、空のキューとしてではなく、必ず利用不可（unavailable）として伝播されます。スレーブのレガシーな `connected` フィールドはオプションのプッシュチャネルを表すものであり、マスター主導のレプリケーションに関する証拠ではありません。失敗したステータスリクエストは、その理由とともに **unavailable** として表示されます。

オプションのテレメトリリレーには独自の明示的な観測状態があり、`@omnitron-dev/omnitron/relay-reading` の `relayReading(data)` を通じてCLIとConsoleの両方で同一に解釈されます。ローカルデータベースアグリゲーターを使用するコントローラーは、リモートトランスポートを必要とせず **local database** と報告します。停止したリレー、宛先の欠落、トランスポート障害、またはドロップされたエントリは引き続き可視化されます。ワーカーのログとメトリクスは永続的なレプリケーションアウトボックスを使用するため、ワーカーは **not applicable** と報告します。その場合は上記の確認応答の証拠を確認してください。これは明示的なノード応答であり、サービスエラーの欠如から推測されるものではありません。このコントラクトを持たない古いノード、認証の失敗、および読み取りの失敗は、ゼロロスを示す架空のカウンターを返すことなく、理由とともに **unavailable** のままとなります。

```typescript
import { relayReading } from '@omnitron-dev/omnitron/relay-reading';

type NodeRelayStats = Parameters<typeof relayReading>[0];

export function summarizeRelay(stats: NodeRelayStats) {
  const view = relayReading(stats);
  return `[${view.state}] ${view.label} — ${view.detail}`;
}
```

Netronの切断イベントやハートビート障害が発生すると、5秒から2分までのバックオフを伴う再接続がトリガーされます。ピアおよびSSHトンネルのクリーンアップは独立して実行され、合計5秒のデッドラインが設定されているため、クローズ処理のスタックによってリトライが無効化されることはありません。代替接続では再度認証が行われます。`authenticated` は、そのピアがサービス認証情報を受け入れた後にのみ `true` となり、切断時にリセットされます。古いピアからの応答によってその状態が上書きされたり、新しい作業が確認応答されたりすることはありません。RPC操作は暗黙的にリプレイされません。明示的にリトライ可能かつべき等な操作のみがリトライを選択します。

`OmnitronNodes.getMeshStatus()` には、`lastHeartbeat`、`lastError`、`reconnectAt`、`reconnectAttempt`、`cleanupError`、`syncStatus`、`syncStatusAt`、`lastSyncStatusError`、`lastPullError`、および `lastPullAt` が含まれます。これらのタイムスタンプは観測値を記述するものであり、ポーリング間の保証を示すものではありません。Consoleは開いている診断ダイアログを5秒ごとに更新し、ダイアログが非表示またはビジーの間はリクエストを一時停止します。

## クラシックサービスと完了済み作業 {#classic-services-and-completed-work}

`script` を通じて起動されるアプリケーションは、エコシステムエントリ内で `readiness` を宣言します。これが宣言されていない場合、`readiness_not_configured` により `degraded` のままとなります。`online` だけではレディネスは確立されません。ネイティブブートストラップアプリケーションは `hooks.onHealthCheck` を使用し、オプションのHTTPプローブでその判定を補完できます。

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

HTTPプローブは期待されるステータス（デフォルトでは200）を要求し、リダイレクトを拒否し、オプションでトップレベルのJSONフィールドの完全一致を検証します。これは宣言されたコントラクトを確認するものであり、すべてのビジネスオペレーションを確認するものではありません。フロントエンドには `expect` を指定せずに `/` を使用し、サービスにはドメインフィールドを使用してください。レスポンスは64 KiBに制限されており、診断情報にはレスポンスボディやURLクエリ文字列は含まれません。URL内の認証情報は拒否されます。

クラシックなバックグラウンドワーカーでは、`heartbeat` プローブを1つ宣言してください：

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

作業とは独立したタイマーではなく、**実際の作業が完了した後**に報告してください：

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

失敗時には、失敗したチェック名とリカバリヒントを添えて `unhealthy` を公開する必要があります。最初のサイクルがまだ保留中であることを説明するために、初期状態で `degraded` レポートを返すこともできます。各書き込みは必ず `await` してください。ヘルパーはモード0600のファイルをアトミックに置き換えます。スーパーバイザー外でレポートパスが設定されていない場合はno-opとなります。自動的な健全ハートビートはありません。鮮度の上限（freshness limit）は、実際の作業時間と通常のアイドル間隔をカバーするように設定してください。レポートの欠落、陳腐化、形式不正、または未来のタイムスタンプはレディネス失敗となります。

Omnitronは、クラシック起動ごとに `OMNITRON_HEALTH_FILE`（アプリケーションの `cwd` を基準に解決されます）と新しい `OMNITRON_RUN_ID` を渡します。ラッパーはこれらの環境変数を継承する必要があります。以前の起動からのレポートは拒否されます。他の言語でも、同じUTF-8 JSONコントラクトをアトミックに公開できます：

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` は完了時点のミリ秒単位のUnix時刻です。この例の値ではなく実際の時刻を使用してください。レポートは1〜32個の名前付きチェックと最大64 KiBのサイズを受け付けます。シンボリックリンクおよび特殊ファイルは拒否されます。チェックがパスしたとしても、全体の失敗を隠すことはできません。ブートストラップワーカーはハートビートファイルの代わりにTitanのヘルスフックを使用します。

計測はヘルスリーダーによってオンデマンドで駆動されます。同時読み取りはプローブを共有し、結果は `intervalMs`（デフォルトは5秒）の間キャッシュされます。設定の変更または再起動によってそのキャッシュは無効化されます。状態遷移は `application.readiness.changed` デーモンログイベントを生成します。CLIの `health`、宣言された `health-check` プローブ、およびConsoleは同じ計測値を使用します。ハートビート宣言を追加した後は、チャネル変数を受け取るためにワーカーを再起動してください。

### イミュータブルリリース {#immutable-releases}

オペレーターは、インストール済みリリースを編集することなくHTTPレディネスを追加できます。ノードの `~/.omnitron/config.json` にある `applicationReadiness` は、正確な修飾済みアプリケーション名を同じプローブコントラクトにマッピングします。例：

```json
{
  "applicationReadiness": {
    "project/production/service": {
      "probes": [{ "name": "service HTTP", "type": "http", "url": "http://127.0.0.1:4720/health", "expect": { "status": "ok" } }]
    }
  }
}
```

このフィールドは既存のデーモン設定にマージしてください。他の設定を置き換えないでください。制御されたデーモン再起動により有効化されます。ワイルドカードおよびハートビートの注入は拒否されます。これはアプリケーションにレディネス宣言がない場合のフォールバックであり、アプリケーション自身が所有する宣言が優先されます。ネイティブのドメインヘルスは常に保持されます。新しいアプリケーションリリースでは独自のコントラクトを宣言し、通常のロールアウト中にこのオペレーター用フォールバックを削除できるようにすべきです。

## コンテナの状態とスタックの意図 {#container-state-and-stack-intent}

DockerインジケーターはDockerとローカルスタックレジストリを読み取ります。有効化または実行中のローカルスタックのコンテナは必須であり、欠落しているコンテナや停止しているコンテナはヘルスチェックに失敗します。unhealthyまたはstartingのヘルスチェックは引き続き可視化されます。既知の無効化されたローカルスタックに属する正常停止済みのコンテナは意図的に非アクティブとして報告され、過去の失敗したヘルスチェックが現在の障害として扱われることはありません。これによりコンテナが起動、削除、または再作成されることはありません。アクティブなスタックの **現在のリコンサイラーインベントリ** から除外された停止済みコンテナは、retiredとして報告されます。スタック名の一致だけではretirementを証明できません。依然として実行中のretiredコンテナは警告のままとなり、必須コンテナの欠落は引き続き失敗となります。

所有権が不明（unknown ownership）であることは警告であり、コンテナが不要であることの証明にはなりません。未読み込みの設定、未登録のスタック、および望ましい状態（desired-state）の読み取り失敗は明示されたままとなります。意図を変更する前に、プロジェクト設定、スタックの起動、およびコンテナログを調査してください。キャッシュされたリコンサイラー状態がレディネスを主張していたとしても、Dockerが利用不可であればインジケーターは失敗します。同時に発生しているすべての失敗理由は保持されます。

## ドメインレディネス {#domain-readiness}

プロセス状態とレディネスは異なる問いに答えます。`online` はスーパーバイズされたプロセスが実行中であることを意味します。イベントループが機能しているワーカーであっても、データのコミットやビジネスオペレーションの完了ができない場合があります。

ブートストラップで `hooks.onHealthCheck(app)` を実装し、公開されている `AppHealthAnswer` コントラクトを返してください：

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

失敗した依存関係またはストリームを明示してください。安定したエラーコード、観測された状態、サービスへの影響、および次に取るべき有用な確認手順を含めてください。これらを `checks[].message` に返してください。プライベートの `details` オブジェクトは診断チェックとして転送されません。デーモンはアプリケーション名／プロセス名をプレフィックスとして付与し、同じメッセージを `omnitron health <app>` およびConsoleのアプリケーションヘルスビューに伝達します。

- 接続性だけでなく、成功した作業と鮮度をプローブしてください。RedisはOOMで書き込みを拒否しながら `PING` に応答できますし、コレクターはイベントを1件もコミットせずに受信し続けることができます。
- 必須のすべてのストリームを考慮に入れてください。結果の欠落、古いサイクル、および読み取り不能な応答が、空のリストやデフォルトステータスによって健全（healthy）になってはなりません。
- 古いヘルス形式を適合させる際も、ワーカーの失敗判定を保持してください。アダプターが原因を特定できないという理由で状態を昇格させないでください。
- 失敗および回復の遷移をTitanの構造化ロガーで記録してください。リソースIDと証拠を含め、変化のない健全なポーリングは抑制し、シークレットや生のリクエストペイロードは含めないでください。
- 必要な作業が成功した後にのみヘルスを回復させてください。ソースへの再接続によってデータウィンドウが数分間不完全なままになる場合があります。ウィンドウが使用可能になるまでその説明を保持してください。失敗の証拠を消去したり、欠落データを捏造したりしないでください。

プローブを繰り返すことなく（許容された非クリティカルな失敗を保持したまま）、すでに完了したドメインチェックを単一の `AppHealthAnswer` に集約するには、`@omnitron-dev/omnitron/health` からエクスポートされている `aggregateAppHealth(checks, { running, nonCritical })` を使用してください。

Omnitronデーモンランタイムを取り込むことなく、起動時に必須のPostgreSQLテーブル、カラム、および外部キーを検証するには、`@omnitron-dev/omnitron/readiness`（`@omnitron-dev/titan-database/readiness` から再エクスポート）からスタンドアロンのスキーマチェッカーをインポートしてください：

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

登録済みの実験（registered experiments）については、診断アダプターをイミュータブルなワーカーアーティファクトの外部に配置してください。有効化の前後にピン留めされたアーティファクトを検証し、影響を受けるワーカーのみを再起動してください。運用上のリカバリによって、既存の実験IDの下に新しい実装が暗黙的に作成されてはなりません。

## 同じヘルスコントラクトによるメンテナンスの監視 {#supervise-maintenance-with-the-same-health-contract}

インフラストラクチャのメンテナンスに独立したライフサイクルが必要な場合は、エコシステムアプリケーションとして宣言してください。実行間隔、重複防止、およびシャットダウンには Titan Scheduler を使用します。`onHealthCheck` を通じて名前付きチェックを返すことで、CLI と Console が同じポリシー、最後に完了した試行、依存関係のキャパシティ、およびリカバリアクションを報告できるようになります。スケジューラのティックだけでは、その処理が成功した証明にはなりません。

永続ストリームパイプラインでは、安全なクリーンアップポリシーには経過時間の上限（エイジ境界）と、すべてのコンシューマーグループによる確認応答（Acknowledgement）の両方が必要です。削除処理と同時に、グループの位置と保留中エントリをアトミックに検査してください。前回の観測で計算された境界はすでに古くなっている可能性があります。必要なジャーナルコンシューマーが欠落している場合は、クリーンアップを拒否してください。サイクルごとの作業量を制限し、応答が失われた場合は境界を再計算してリトライします。再利用可能なメンテナンスコンポーネントのデフォルトは観測モードとし、アクティブな削除は明示的なデプロイポリシーとして設定してください。

通常の書き込みが拒否された場合でも、キャパシティの回復が可能な状態を維持する必要があります。たとえば、`XADD` に付随するインラインのストリームトリミングでは、Redis が OOM で書き込み全体を拒否した場合にメモリを解放できません。そのような実際の障害下に加えて、保留中エントリ、未読バックログ、複数コンシューマー、さらには観測から実行の間にコンシューマーが作成されるケースも含めて、独立したクリーンアップをテストしてください。キャパシティインジケーターは書き込み予算を読み取り、有効な処理が再開されるまで障害状態を保持する必要があります。

成功したすべてのポーリングではなく、状態遷移と制限された作業サマリーをログに記録してください。観測専用モードやブロックされたクリーンアップは、データが保持された理由とともに、レディネス低下（degraded readiness）として表示します。運用ポリシーの変更によって実験の登録済み実装が変わってはならない場合は、メンテナンスをイミュータブルなアプリケーションアーティファクトから分離して保持してください。プロデューサー自身の保持制限もドキュメント化してください。メンテナンスガードは、パイプライン全体が提供する以上の強い保証を約束することはできません。

## トランスポートに依存しない単一のコントラクト {#one-transport-independent-contract}

`@omnitron-dev/omnitron/diagnostics` からインポートするか、スタンドアロンの Titan アプリケーションでは `@omnitron-dev/titan/diagnostics` からインポートします。

- `DiagnosticFinding`: 安定した `id`、重要度（severity）、タイトル、エビデンス、および任意の修復手順（remedy）。
- `DiagnosticEvent`: finding に加えて `eventId`、タイムスタンプ、ソース、発生/解決済み（raised/resolved）状態、および任意の相関/リソース識別子。
- `DiagnosticSink.deliver(event)`: キュー登録済み/重複レシートを返すか、拒否（reject）します。
- `describeError`: `AggregateError` やデータベースドライバーコードを含む、制限付きかつ循環参照セーフなネストされた原因フォーマット。`describeError(error, 0, sensitiveValues)` は、メッセージやネストされた原因を切り詰める前に、指定された認証情報の値もマスク（redact）します。サブプロセスのエラーに位置引数として認証情報が含まれる可能性がある場合に使用してください。
- `sanitizeDiagnostic`: 配信前にコントラクトの検証、フィールドの許可リスト適用、一般的な認証情報形式のマスク、およびテキスト/エビデンスの長さ制限を行います。

運用上の事実のみを送信してください。認証情報のマスクは防御策であり、リクエストボディ、個人データ、SQL リテラル、または任意のメタデータを含めることを許可するものではありません。生のスタック、ヘッダー、ペイロードオブジェクトはアダプターによって転送されません。

## オプションの Titan 通知アダプター {#optional-titan-notification-adapter}

メッセンジャー固有の統合は意図的に分離されています。ユニバーサルブリッジは、構成済みの `titan-notifications` トランスポート、そのキュー、リトライポリシー、および DLQ を使用します。競合する配信エンジンを作成することはなく、明示的に接続して呼び出されるまで何も送信しません。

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

パブリッシュする前にコンシューマーを登録してください。メッセージはタイプ `operational.diagnostic` とメタデータ `schemaVersion: 1` を使用します。デフォルトチャネルは `diagnostics.operational` で、critical/error イベントは urgent/high 優先度を要求します。重複排除には、24 時間のトランスポートウィンドウでイベント ID と状態遷移が使用されます。リトライ時も同じ ID を再利用してください。そのウィンドウ外の配信は重複する可能性があるため、受信側はべき等性を維持する必要があります。キュー登録済みレシートはブローカーへの到達のみを通知します。その後の配信はコンシューマーの確認応答、リトライ、および DLQ 処理によって決まり、エンドツーエンドの厳密な 1 回限り配信（exactly-once）は保証されません。

`DiagnosticDeliveryError` は、コンシューマーが存在しないか、パブリッシュが未確認であることを意味します。他のストリームが受け入れた場合でも、1 つのストリームが失敗するとファンアウト全体が拒否されます。同じイベント ID でリトライしてください。確認済みのストリームはリトライを重複排除し、失敗したストリームはそのイベントを受け入れることができます。Redis の障害や無効な確認応答は重複としてカウントされません。トランスポートの原因は、パブリッシュと並行してエラーオブザーバーが失敗した場合も含め、認証情報をマスクした状態で保持されます。これにより、既存の永続プロデューサーは、一致するすべてのストリームがイベントを確認応答するまで保留中レコードを保持できます。

明示的な重複排除キーは、パーセントエンコーディングによって句読点を保持します。アップグレード時、以前はアンダースコア置換によって変換されていたキーは新しいブローカー重複排除ウィンドウを開始します。コンシューマーのべき等性は、そのデプロイ境界をまたぐリトライにも対応している必要があります。

## 既存の Omnitron アラートアウトボックスへの接続 {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` は、`monitoring.alertSink` のペイロードを共有コントラクトに変換します。アラートシンクとして構成された公開メソッドから呼び出してください。リトライ全体を通じて安定した ID を保持し、発報（firing）と解決（resolved）で別々のイベント ID を生成します。

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

アラートアウトボックスは現在、重大なアラート遷移を構成済みのシンクに配信します。このアダプターは、すべてのログ行やランタイム finding を自動的に転送するわけではありません。タイムスタンプにはアダプターでの受信時刻が記録され、元のアラート ID は相関付けのために引き続き利用可能です。メッセンジャーのルーティング、認証情報、受信者ポリシー、およびエスカレーションは、コンシューマー側で別途追加する責務となります。

## 障害注入チェックリスト {#failure-injection-checklist}

アクセス拒否、到達不能なデータベース、ロールバックの失敗、アラートコンシューマーの欠落、拒否されたイベントハンドラー、および各一時的障害からのリカバリをテストしてください。元の原因、ヘルス状態、および終了コードを確認し、リトライによってコミット済みの効果が繰り返されないことを検証します。すべてのフレームワークレイヤーで使用されるトランザクションとチェックサムの境界については、[マイグレーションの保証](migrations.md)で説明されています。


## ストレージ枯渇と実行オーナーシップ {#storage-exhaustion-and-execution-ownership}

バックグラウンドでの状態書き込みが失敗すると即座に観測され、常駐オーナーによって保持されます。これが未処理の Promise rejection になることはありません。オーナースナップショットは保留中の書き込み、書き込み失敗回数、および現在の永続化エラーを報告し、`execution.state-persistence` によって CLI と Console のヘルスでも同じ finding を利用できるようになります。その後、**完全な（full）**スナップショットまたはクリアが成功すれば、現在の状態の永続性を回復できます。それまでは、オーナーの状態フラッシュは拒否され、クリーンなシャットダウンを証明することはできません。

`log-sinks` ヘルスインジケーターは、バックエンドの送信先障害とバイトギャップを報告します。`execution.log-sinks` は常駐オーナーの同等のエビデンスを報告します。別の送信先がいっぱいになっても、健全なジャーナルはレコードの受信を継続します。その後の書き込みが成功しても、以前の未確認またはドロップされたバイトが消去されることはなく、カスタムトランスポートのエラーテキストはヘルスレスポンスから除外されます。履歴の完全性を主張する前に、シンクのキャパシティと保持されているジャーナルを確認してください。

バックエンドの終了コードが 0 であるだけでは、意図的なプラットフォームのシャットダウンは証明されません。オーナーが存在しなくなったとき、スーパーバイザーは停止状態として終了する前に、観測したオーナー PID および現在のホストブートと一致する `clean:true` レシートを必要とします。ダーティ、欠落、または古いレシートがある場合、ガーディアンはリコンシリエーション理由を保持したままブロックされ続け、生存しているアプリケーションプロセスを上書きして別のオーナーを起動することは決してありません。スーパーバイザー自身の状態ファイルを書き込めない場合、そのプライベートステータスはその永続化障害をメモリ内に保持します。

仮想 `storageRoots` を持つマネージドマスターでは、`ControllerMetricsStorage` が `1/16` のリザーブウォーターマークを下回った際に PostgreSQL メトリクスの書き込みを延期し（保持スイープはアクティブなまま維持します）、繰り返される定期ゲージをスロットリングすることでホストのリザーブを保護します（`sampledOut` と `droppedSamples` については[仮想ホストのリザーブ保護](./observability.md#virtual-host-reserve-protection)を参照してください）。[`openStorageJournal`](./infrastructure.md#trusted-storage-jobs) に支えられた信頼済みバッチスケジューラは、ジャーナルのクォータまたはスロット上限に達すると `StorageJournalFullError`（`reason: 'limit' | 'storage'`）を発生させ、新しい予約を発行することなく `reconcile(id)` を通じて中断されたサブミッションを調整（reconcile）します。
