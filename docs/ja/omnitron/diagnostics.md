---
id: "ja/omnitron/diagnostics"
slug: "/ja/docs/omnitron/diagnostics"
title: "運用診断"
description: "診断結果を解釈し、その根拠を追跡して CLI または Console で復旧を確認する方法を説明します。"
locale: "ja"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "b73d3253f089d60e"
---

# 運用診断 {#operational-diagnostics}

診断では、何が失敗し、何が観測され、何がサービスを復旧できるのかを明示する必要があります。Omnitron はコマンド、ランタイムヘルス、および通知アダプター全体で同じ診断結果（finding）コントラクトを使用します。捕捉したことは復旧を意味せず、ブローカーへの受け入れは担当者がメッセージを受信したことを意味するわけではありません。

`doctor` は Titan の `metrics_samples` テーブルを含む完全な内部データベーススキーマをチェックします。通常のテストの型チェックでは、必須テーブル一覧に Omnitron 自身のテーブルだけでなく継承されたモジュールテーブルも含まれていることを検証します。メトリクステーブルの欠落は、正常な空のチャートではなくデータベースの診断結果として扱われます。

## 障害の調査 {#investigate-a-failure}

```bash
omnitron --json health
omnitron --json doctor
omnitron --json doctor --volumes-only
omnitron --json doctor --compare-volumes baseline-volumes.json
omnitron --json doctor --storage-job policy.json
omnitron logs omnitron -n 100
omnitron inspect project/stack/application
omnitron migrate status --daemon
```

`doctor --volumes-only` はマウントされたホストボリュームをオンデマンドで検査します（ソケットフィンガープリント、デバイス、およびファイルシステム ID ごとにグループ化し、`capacityVaries`、`infra.minio-capacity`、`infra.storage-reserve`、`infra.volume-capacity`、`infra.health-probe` をフラグ立てします）。`--compare-volumes <file>` は保存されたボリュームスナップショットとの差分を確認し（`infra.volume-comparison`）、`--storage-job <file>`（`--compare-volumes` とは排他的）は領域の予約や書き込み検証を行わずに、1 回の `OmnitronInfra.observeStorage()` 読み取り値に対してローカルの `StorageJobPolicy` JSON をチェックします（`data.jobCoverage`、`writeVerified: false`、カバレッジが不完全な場合は `infra.storage-job` を報告し、`data.complete` は引き続き組み込みチェックのみを反映します）。

Console のノード診断では CLI と同じヘルスインジケーターが表示されます。`runtime-diagnostics` インジケーターは未解決のランタイム障害を保持します。**Evidence and recovery** を展開すると原因、発生回数、および次のステップを確認でき、ログリンクは選択中のノードを保持します。ノードを切り替えると前のノードの読み取り値は即座にクリアされます。選択したノードが応答するまでダイアログには読み込み中の状態が表示され、古いリクエストが新しいチェック結果を上書きすることはありません。

| 障害境界 | 根拠と応答 |
| --- | --- |
| アプリケーションプロセス | Titan が運用エラーを分類してシャットダウンを制御し、Omnitron がプロセス状態を監視してログを収集します |
| デーモンプロセス | 未処理の Promise 拒否、未捕捉の例外、起動失敗により、機密情報をマスクした構造化診断情報が生成されます |
| スケジュール済みジョブ | セッションクリーンアップ、メトリクス、アラート評価、フリートハートビート、ログローテーション、レプリケーションは、成功するまで失敗状態を保持します |
| 起動時依存関係 | 失敗したマイグレーション、スケジューラー登録の欠落、テレメトリ、トレース、リーダー選出がヘルス状態に引き続き表示されます |
| データベース | クエリ拒否、ネストされた原因、ドライバーコード、トランザクション/ロールバック失敗、マイグレーション整合性を区別可能な状態で保持します |
| イベントオブザーバー | 非同期の通常およびワイルドカードオブザーバーの失敗は呼び出し元に届きます。通知ライフサイクルオブザーバーの失敗は配信済みメッセージを再送せずにヘルスを低下させます |
| アラート配信 | 既存のアラートアウトボックスは保留中の状態遷移を保持し、コンシューマー不在を含む配信失敗を記録します |
| 通知トランスポート | 診断アダプターは、キュー済み、重複、コンシューマー利用不可、パブリッシュ失敗を区別します |

ランタイムヘルスはこのデーモンプロセスにおける境界付きの投影（projection）であり、第 2 の永続イベントストアではありません。アクティブな診断コードは最大 100 件まで保持し、重複回数をカウントします。永続的な記録はデーモンログです。追い出されたレコードは投影カバレッジの欠落として報告され、再起動するとプロセスローカルな状態はクリアされますが、ログはクリアされません。未処理の障害が自動的に復旧済みと宣言されることはありません。定期ジョブは、次回の実行が成功した後にのみ自身の診断結果をクリアします。

緊急時の stderr 境界ではネイティブの同期書き込みが使用されます。ディスク容量不足、クローズされたパイプ、または書き込み不可のディスクリプターによって未処理のストリームエラーが発生し、別の障害を報告している最中にオーナープロセスが終了してしまうことはありません。書き込みに失敗すると、元の診断結果が解決した後も、失敗回数、最後のエラー、タイムスタンプが `runtime-diagnostics` ヘルスに保持されます。これらの記録は境界付きメモリ内に留まるため、ストレージが利用できない場合は永続的には記録されません。次回の出力試行が成功すると現在の出力エラーはクリアされますが、失敗回数は残ります。Titan ロガーシンクのヘルス状態および永続ログジャーナルは、自身の非同期失敗とコミット確認応答を個別に報告します。ログ呼び出しを受け付けたことは永続化を証明するものではありません。

プロセスモニターは Titan のシャットダウンポリシーを置き換えることなく例外を監視します。致命的な例外は、ログに記録したからといって安全になるわけではありません。また、ヘルスステータスが正常であってもアプリケーションの正確性が証明されるわけではありません。ドメインヘルスチェックを登録し、そのカバレッジを監視してください。ランタイムインジケーターを持たない古いデーモンは、`doctor` では未検査カバレッジとして表示されます。

## ディスク障害が発生した稼働中ホスト {#host-storage-health}

*Omnitron 0.4.15 以降で利用可能です。*

サーバーは、2 台構成ミラーの片側を失った後でもリクエストへの応答を継続できます。残りのディスクが読み取りと書き込みを処理しますが、さらなる障害が発生するとアレイがオフラインになる可能性があります。空き容量のチャートやアプリケーションのヘルスチェックの成功だけでは、データのコピーが何個残っているかを把握することはできません。

各 Linux デーモンは監視間隔ごとに自身のカーネルストレージインベントリを読み取ります。組み込みの **Linux storage degraded** ルールは、最初の障害が確認された時点で重大（critical）アラートを開きます。RAID1 ミラーの場合、同じインシデント内に次の 3 つの観測結果が現れることがあります。

| カーネルの観測結果 | 運用者による解釈 |
| --- | --- |
| `md0` が `degraded=1` および 2 メンバー中 1 つが同期中であると報告 | ミラーの冗長性が失われています。 |
| `nvme1` が `state=dead` を報告 | Linux はそのコントローラーをこれ以上使用できません。 |
| `nvme1n1` が `sectors=0` を報告 | その名前空間は現在、使用可能な容量を公開していません。 |

**Alerts** を開いて報告元のノードを特定します。system-read 権限がある場合、**Inspect storage** をクリックするとそのホストの **Storage** タブに直接移動します。認証済みメッシュ経由で同じデータを取得するには、`omnitron --json system --node <node-id>` を使用します。カーネルの障害により影響を受けたデバイスが特定されるため、ハードウェア技術者はそれらの観測結果から、ドライブの故障か、スロット・コントローラー・電源の問題かを切り分けることができます。

繰り返しのサンプルによって同じインシデントが更新されます。切断されたノード、読み取り不能なデバイス、または再構築中のミラーでは復旧を確認できません。デーモンが影響を受けたデバイスまたは関連ミラーの復元を観測すると、解決済み（resolved）への遷移を記録します。発生元デーモンは、設定されたアラートシンクを通じて重大な状態遷移を配信します。ノードが同期されると、コントローラーにインシデントが表示されます。最初にコントローラーを更新し、次に監視対象ノードを更新してください。古いデーモンはハードウェアの健全性を報告せずに空き容量のみを報告する場合があります。

## プロセス、ヘルス、および起動前提条件 {#process-health-and-start-prerequisites}

`stack list`、`stack status`、および Console では、プロセスのライフサイクルとアプリケーションのヘルスが別々に表示されます。**Running** は想定されたプロセスがオンラインで観測されたことを意味し、ドメインチェックに合格したことを証明するものではありません。**Healthy**、**Health warning**、**Unhealthy**、および **Health unknown** がそれらのチェック結果を表します。意図的に停止されたアプリケーションは、架空のプローブ失敗ではなく **Not running** のヘルス状態になります。

スタック詳細では、アプリケーション、物理ノード、および失敗または警告のチェック結果が保持されます。正常なレプリカが別のノード上の未観測レプリカを隠すことはありません。欠落した測定値や失敗したオーナー/ノードの読み取りは不明（unknown）のままになります。同時に実行されるローカルのスタックリーダーは 1 つのオーナー観測値を共有し、その読み取り中に置き換えられたプロセスが以前のプロセスのヘルスを引き継ぐことはありません。CLI と Console は `@omnitron-dev/omnitron/stack-reading` の `stackHealthReading` と `healthLabel` を通じて同じ読み取り値を使用します。

```typescript
import { stackHealthReading, healthLabel } from '@omnitron-dev/omnitron/stack-reading';

type StackHealthInput = Parameters<typeof stackHealthReading>[0];

export function formatStackHealth(observation?: StackHealthInput) {
  const reading = stackHealthReading(observation);
  return `${healthLabel(reading.status)}: ${reading.detail}`;
}
```

**Start prerequisites**（`stack diagnose`）は独立した読み取り専用のプリフライトチェックであり、起動に何が必要か、または何が変更されるかを説明します。アプリケーションを起動することはなく、将来の起動時におけるヘルスを保証するものでもありません。

## スタックのインフラストラクチャ所有権 {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` および Console のスタック診断では、推測されたサービスをチェックする前にプロビジョニング権限を検査します。`controller` および `external` のインフラストラクチャ所有権の場合、**Infrastructure ownership** で誰がプロビジョニング/マイグレーションを所有しているかが説明され、エンドポイントの到達性、認証情報、およびスキーマが実際にチェックされるまで **Application connections** は **unknown** のままになります。ノードは、その読み取り値を正常（green）にするために代替のデータベースやコンテナを作成することはありません。競合するインフラストラクチャ宣言やコントローラーソースバインディングの欠落があると、設定上の理由により診断がブロックされます。[インフラストラクチャ所有権](./infrastructure.md#infrastructure-ownership)を参照してください。

## RPC接続とレプリケーション {#rpc-connection-and-replication}

`omnitron node check <id>` を実行するか、**Nodes → Diagnostics** を開きます。どちらも同じ接続状態の読み取り結果を使用します。実行中のアプリケーション、SSHで到達可能なマシン、および正常に認証されたRPCセッションは、それぞれ別の観測項目です。

スタックビューおよびリリースビューでは、**Inventory observed** または **Inventory unavailable** と報告されます。後者はコントローラーがアプリケーションの所有権を読み取れなかったことを意味し、ホストやトランスポートがオフラインであることを証明するものではありません。トポロジーではそのノードを **unknown** として保持し、`stack status` ではインベントリを **unobserved** として報告します。接続障害と利用できないプロセス所有者を区別するには、ノード診断を使用してください。アプリケーションインベントリが利用できない間も、レプリケーションはアクティブな状態を維持できます。

| 観測結果 | 意味と次のステップ |
| --- | --- |
| Connected directly / through SSH | 直近のRPCハートビートと検証済みのサービス認証情報があります。レプリケーションは別途確認してください |
| Opening / authenticating | 接続の確立が進行中です |
| Disconnected / retrying | トランスポートエラー、クリーンアップエラー、次回のリトライ時刻、および試行回数を確認してください |
| Stale heartbeat | 現在の到達可能性は不明です。過去の成功したpingは現在の健全性を示すものではありません |
| Catching up | 配信はアクティブですが、最も古い保留中エントリが少なくとも60秒以上経過しています |
| Delivery active, age unavailable | 古いノードは確認応答を報告しますが、キューの経過時間を証明できません。ラグを検証するにはアップグレードしてください |
| Replication behind | エントリが待機中であり、60秒間確認応答が到着していません |
| Replication failing | 報告された読み取り、取り込み、または確認応答のエラーを確認してください。キュー内のエントリは保留のままです |
| Replication unknown | 直近の認証済み接続または最新のレプリケーション読み取り結果が利用できません |

マスターは通常15秒ごとにプルを実行します。**In sync** はキューが空であることを意味します。**Keeping up** と判定されるには、直近の確認応答があり、かつ最も古い保留中エントリの経過時間が60秒未満である必要があります。最新の確認応答だけではこれを証明できません。過去の大きなバックログがまだ追いつき中（catching up）である可能性があるためです。キューの経過時間の証跡を持たない古いノードでは、緑色の同期状態ではなく **delivery active, queue age unavailable** が表示されます。診断の詳細には、`oldestPendingAgeMs`、ノードローカルの `lastSyncAgeMs`（クロックスキューを回避するため）、およびアイドル時間を含む直近60秒間のスライディングウィンドウにおける `deliveryRatePerSecond` が含まれます。新しく確認応答された行のみが集計に寄与し、重複した確認応答によって進捗が更新されることはありません。データベースの読み取り障害は、空のキューとしてではなく **unavailable** として伝播されます。スレーブのレガシーな `connected` フィールドはオプションのプッシュチャネルを表すものであり、マスター主導のレプリケーションの証跡ではありません。失敗したステータス要求は、その理由とともに **unavailable** として表示されます。

オプションのテレメトリリレーには独自の明示的な観測項目があり、`@omnitron-dev/omnitron/relay-reading` の `relayReading(data)` を通じてCLIとConsoleで同一に解釈されます。ローカルデータベースアグリゲーターを使用するコントローラーは、リモートトランスポートを必要とせず **local database** と報告します。停止したリレー、送信先の欠落、トランスポート障害、またはドロップされたエントリは引き続き可視化されます。ワーカーはログとメトリクスに永続的なレプリケーションアウトボックスを使用するため **not applicable** と報告します。その確認応答の証跡については上記を確認してください。これは明示的なノード応答であり、サービスエラーの欠如からの推測ではありません。このコントラクトを持たない古いノード、認証の失敗、および読み取りの失敗は、ゼロロスカウンターを捏造することなく、理由とともに **unavailable** のままとなります。

```typescript
import { relayReading } from '@omnitron-dev/omnitron/relay-reading';

type NodeRelayStats = Parameters<typeof relayReading>[0];

export function summarizeRelay(stats: NodeRelayStats) {
  const view = relayReading(stats);
  return `[${view.state}] ${view.label} — ${view.detail}`;
}
```

Netronの切断イベントおよびハートビート失敗は、5秒から2分までのバックオフ付きで再接続をトリガーします。ピアおよびSSHトンネルのクリーンアップは独立して実行され、合計5秒のデッドラインが設定されているため、クローズ処理がスタックしてもリトライが無効化されることはありません。代替の接続は再度認証を行います。`authenticated` は、そのピアがサービス認証情報を受け入れた後にのみ true になり、切断時にリセットされます。古いピアからの応答によってその状態が上書きされたり、新しい作業が確認応答されたりすることはありません。RPC操作は暗黙的にリプレイされません。明示的にリトライ可能でべき等な操作のみがリトライを選択します。

`OmnitronNodes.getMeshStatus()` には、`lastHeartbeat`、`lastError`、`reconnectAt`、`reconnectAttempt`、`cleanupError`、`syncStatus`、`syncStatusAt`、`lastSyncStatusError`、`lastPullError`、`lastPullAt` が含まれます。これらのタイムスタンプは観測時点を示すものであり、ポーリング間の保証ではありません。Consoleは開かれている診断ダイアログを5秒ごとに更新し、ダイアログが非表示またはビジー状態のときはリクエストを一時停止します。

## クラシックサービスと完了した作業 {#classic-services-and-completed-work}

`script` を通じて起動されるアプリケーションは、ecosystem エントリで `readiness` を宣言します。これがない場合、`readiness_not_configured` を伴う `degraded` のままとなり、`online` だけではレディネスは確立されません。ネイティブのブートストラップアプリケーションでは `hooks.onHealthCheck` を使用し、オプションのHTTPプローブでその判定を補完できます。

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

HTTPプローブは期待されるステータス（デフォルトでは 200）を要求し、リダイレクトを拒否し、オプションでトップレベルのJSONフィールドの完全一致を検証します。これは宣言されたコントラクトを確認するものであり、すべてのビジネス操作を確認するものではありません。フロントエンドには `expect` なしの `/` を使用し、サービスにはドメインフィールドを使用してください。レスポンスは64 KiBに制限されており、診断情報にレスポンスボディやURLクエリ文字列が含まれることはありません。URL内の認証情報は拒否されます。

クラシックなバックグラウンドワーカーでは、`heartbeat` プローブを1つ宣言します：

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

その作業とは無関係なタイマーではなく、**実際に完了した作業の後**に報告してください：

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

失敗時には、失敗したチェック名と復旧ヒントを添えて `unhealthy` を公開する必要があります。初回の `degraded` レポートでは、最初のサイクルがまだ保留中であることを説明できます。各書き込みは必ず await してください。ヘルパーはパーミッション 0600 のファイルをアトミックに置き換えます。レポートパスが設定されていない場合、スーパーバイザー外では no-op になります。自動的な正常ハートビートはありません。鮮度制限（freshness limit）は、実際の作業時間と通常のアイドル間隔をカバーするように設定してください。レポートが欠落している、古い、不正な形式である、または未来の時刻になっている場合、レディネスは失敗します。

Omnitronは、各クラシック起動時に `OMNITRON_HEALTH_FILE`（アプリケーションの `cwd` に対して解決）と新しい `OMNITRON_RUN_ID` を渡します。ラッパーはこれらの変数を継承する必要があります。以前の起動からのレポートは拒否されます。他の言語でも、同じUTF-8 JSONコントラクトをアトミックに公開できます：

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` は完了時のミリ秒単位のUnix時刻です。この例ではなく実際の時刻を使用してください。レポートは1〜32個の名前付きチェックと最大64 KiBを受け付けます。シンボリックリンクおよび特殊ファイルは拒否されます。全体としての失敗を、成功したチェックによって隠すことはできません。ブートストラップワーカーは、ハートビートファイルの代わりにTitanのヘルスフックを使用します。

計測はヘルスリーダーによるオンデマンド駆動です。同時読み取りは1つのプローブを共有し、結果は `intervalMs`（デフォルト5秒）の間キャッシュされます。設定の変更や起動によりそのキャッシュは無効化されます。状態遷移は `application.readiness.changed` デーモンログイベントを生成します。CLIの `health`、宣言された `health-check` プローブ、およびConsoleはこれらと同じ計測値を使用します。ハートビート宣言を追加した後は、チャネル変数を受け取るためにそのワーカーを再起動してください。

### イミュータブルリリース {#immutable-releases}

オペレーターは、インストール済みのリリースを編集することなくHTTPレディネスを追加できます。ノードの `~/.omnitron/config.json` において、`applicationReadiness` は完全修飾のアプリケーション名を同じプローブコントラクトにマッピングします。例：

```json
{
  "applicationReadiness": {
    "project/production/service": {
      "probes": [{ "name": "service HTTP", "type": "http", "url": "http://127.0.0.1:4720/health", "expect": { "status": "ok" } }]
    }
  }
}
```

このフィールドは既存のデーモン設定にマージしてください。他の設定を置き換えないでください。制御されたデーモン再起動により有効化されます。ワイルドカードおよびハートビートの注入は拒否されます。これはアプリケーションにレディネス宣言がない場合のフォールバックであり、アプリケーション自身が所有する宣言が優先されます。ネイティブのドメインヘルスは常に保持されます。新しいアプリケーションリリースでは独自のコントラクトを宣言し、通常のロールアウト中にこのオペレーター用フォールバックを削除できるようにする必要があります。

## コンテナ状態とスタックの意図 {#container-state-and-stack-intent}

Dockerインジケーターは、Dockerとローカルスタックレジストリを読み取ります。有効または実行中のローカルスタックのコンテナは必須であり、コンテナが欠落または停止している場合はヘルスが失敗します。unhealthy または starting 状態のヘルスチェックは引き続き可視化されます。既知の無効化されたローカルスタックに属する正常に停止されたコンテナは、意図的に非アクティブであると報告され、その古い失敗したヘルスチェックは現在の障害としては扱われません。これによりコンテナが起動、削除、または再作成されることはありません。アクティブなスタックの**現在のリコンサイラーインベントリ**から除外された停止済みコンテナは、廃止（retired）として報告されます。スタック名の一致だけでは廃止を証明できません。依然として実行中の廃止コンテナは警告のままとなり、必須コンテナの欠落は引き続き失敗となります。

所有権が不明であることは警告であり、コンテナが不要である証拠にはなりません。未ロードの設定、未登録のスタック、および望ましい状態（desired-state）の読み取り失敗は明示的なまま残ります。意図を変更する前に、プロジェクト設定、スタックの起動、およびコンテナログを確認してください。キャッシュされたリコンサイラー状態がレディネスを主張していたとしても、Dockerが利用できない場合はインジケーターが失敗します。同時に発生しているすべての失敗理由はすべて保持されます。

## ドメインレディネス {#domain-readiness}

プロセス状態とレディネスは異なる問いに答えるものです。`online` はスーパーバイズされたプロセスが実行中であることを意味します。イベントループが正常に動作しているワーカーであっても、データのコミットやビジネス操作の完了ができない状態である可能性があります。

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

失敗した依存関係またはストリームを明記してください。安定したエラーコード、観測された状態、サービスへの影響、および次に確認すべき有用なチェックを含めてください。これらを `checks[].message` で返してください。プライベートの `details` オブジェクトは診断チェックとして転送されません。デーモンはアプリケーション名・プロセス名をプレフィックスとして付与し、同じメッセージを `omnitron health <app>` およびConsoleのアプリケーションヘルスビューへ伝達します。

- 接続性だけでなく、成功した作業と鮮度をプローブしてください。RedisはOOMで書き込みを拒否しながら `PING` に応答でき、コレクターはイベントを1つもコミットせずに受信できるためです。
- 必要なすべてのストリームを考慮に入れてください。結果の欠落、古いサイクル、読み取り不能な応答が、空のリストやデフォルトのステータスによって健全と判定されてはなりません。
- 古いヘルス形式を適合させる際は、ワーカーの失敗判定を保持してください。アダプターが原因を特定できないからといって、ステータスを格上げしないでください。
- Titanの構造化ロガーを使用して失敗および復旧の遷移をログに記録してください。リソースIDと証跡を含め、変化のない健全なポーリングは抑制し、シークレットや生のリクエストペイロードは避けてください。
- 必要な作業が成功した後にのみ健全性を回復させてください。ソースの再接続後、データウィンドウが数分間不完全なままになることがあります。ウィンドウが使用可能になるまでその説明を保持してください。失敗の証跡を消去したり、欠落データを捏造したりしないでください。

プローブを再実行せずに（許容される非クリティカルな失敗を保持したまま）すでに完了したドメインチェックを単一の `AppHealthAnswer` に集約するには、`@omnitron-dev/omnitron/health` からエクスポートされている `aggregateAppHealth(checks, { running, nonCritical })` を使用してください。

Omnitronデーモンランタイムを取り込むことなく、起動時に必要なPostgreSQLテーブル、カラム、および外部キーを検証するには、`@omnitron-dev/omnitron/readiness`（`@omnitron-dev/titan-database/readiness` から再エクスポート）からスタンドアロンのスキーマチェッカーをインポートしてください：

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

登録済みの実験（registered experiments）では、診断アダプターをイミュータブルなワーカーアーティファクトの外部に配置してください。有効化の前後でピン留めされたアーティファクトを検証し、影響を受けるワーカーのみを再起動してください。運用上の復旧によって、既存の実験IDのもとで新しい実装が暗黙的に作成されてはなりません。

## 同じヘルスコントラクトでメンテナンスを監視する {#supervise-maintenance-with-the-same-health-contract}

独立したライフサイクルが必要な場合は、インフラストラクチャのメンテナンスをエコシステムアプリケーションとして宣言します。実行間隔、重複実行の防止、およびシャットダウンには Titan Scheduler を使用してください。CLI と Console が同じポリシー、最後に完了した試行、依存関係の容量、および復旧アクションを報告できるように、`onHealthCheck` を通じて名前付きチェックを返します。スケジューラのティックだけでは、処理が成功した証明にはなりません。

耐久性のあるストリームパイプラインでは、安全なクリーンアップポリシーには経過時間の境界と、すべてのコンシューマーグループによる確認応答（acknowledgement）の両方が必要です。削除と同時にグループの位置と保留中のエントリをアトミックに検査してください。前回の観測で計算された境界はすでに古くなっている可能性があります。必要なジャーナルコンシューマーが存在しない場合はクリーンアップを拒否します。1 サイクルあたりの処理量に上限を設け、応答が失われた後は境界を再計算して再試行してください。再利用可能なメンテナンスコンポーネントはデフォルトで観測モードにし、能動的な削除は明示的なデプロイポリシーとして設定してください。

通常の書き込みが拒否された場合でも、容量の回復が可能でなければなりません。たとえば、`XADD` に付随するインラインのストリームトリミングは、Redis が OOM によって書き込み全体を拒否した際にメモリを解放できません。その実際の障害下に加えて、保留中のエントリ、未読のバックログ、複数のコンシューマー、および観測と実行の間にコンシューマーが作成される状況下でも独立したクリーンアップをテストしてください。容量インジケーターは書き込みバジェットを読み取り、有益な処理が再開されるまで障害状態を保持する必要があります。

成功したすべてのポーリングではなく、状態遷移と上限付きの作業サマリーをログに記録します。観測専用モードおよびブロックされたクリーンアップは、データが保持された理由とともにレディネス低下（degraded readiness）として表示します。運用ポリシーの変更によって実験の登録済み実装を変更してはならない場合は、メンテナンスをイミュータブルなアプリケーションアーティファクトから分離してください。プロデューサー自身の保持制限もドキュメント化してください。メンテナンスガードはパイプライン全体よりも強い保証を約束することはできません。

## トランスポートに依存しない単一のコントラクト {#one-transport-independent-contract}

`@omnitron-dev/omnitron/diagnostics` から、またはスタンドアロン Titan アプリケーションでは `@omnitron-dev/titan/diagnostics` からインポートします。

- `DiagnosticFinding`: 安定した `id`、重要度（severity）、タイトル、根拠（evidence）、および任意の対処法（remedy）。
- `DiagnosticEvent`: 所見に加えて `eventId`、タイムスタンプ、ソース、発生／解決（raised/resolved）状態、および任意の相関／リソース識別子。
- `DiagnosticSink.deliver(event)`: キュー投入済み（queued）または重複（duplicate）のレシートを返すか、拒否（reject）します。
- `describeError`: `AggregateError` やデータベースドライバーコードを含む、長さ制限付きかつ循環安全なネスト原因フォーマット処理です。`describeError(error, 0, sensitiveValues)` は、メッセージやネストされた原因を切り詰める前に、渡された認証情報の値もマスクします。サブプロセスエラーに位置引数として認証情報が含まれる可能性がある場合に使用してください。
- `sanitizeDiagnostic`: コントラクトを検証し、フィールドを許可リストでフィルタリングし、一般的な認証情報形式をマスクしたうえで、配信前にテキストや根拠のサイズを制限します。

運用上の事実のみを送信してください。認証情報のマスキングは防御策であり、リクエストボディ、個人データ、SQL リテラル、または任意のメタデータを含めることを許可するものではありません。生のスタックトレース、ヘッダー、およびペイロードオブジェクトはアダプターによって転送されません。

## オプションの Titan 通知アダプター {#optional-titan-notification-adapter}

メッセンジャー固有の統合は意図的に分離されています。汎用ブリッジは、設定済みの `titan-notifications` トランスポート、そのキュー、リトライポリシー、および DLQ を使用します。競合する配信エンジンを作成することはなく、明示的に接続して呼び出すまで何も送信しません。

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

パブリッシュする前にコンシューマーを登録してください。メッセージは型 `operational.diagnostic` とメタデータ `schemaVersion: 1` を使用します。デフォルトチャネルは `diagnostics.operational` で、critical/error イベントは urgent/high 優先度を要求します。重複排除には、24 時間のトランスポートウィンドウでイベント識別子と状態遷移が使用されます。リトライ時には同じ識別子を再利用してください。そのウィンドウ外の配信では重複が発生する可能性があるため、受信側は冪等性を維持する必要があります。キュー投入済みのレシートはブローカーに対する確認応答のみを意味します。その後の配信はコンシューマーの確認応答、リトライ、および DLQ 処理によって決まり、エンドツーエンドの厳密な 1 回限りの配信（exactly-once）は保証されません。

`DiagnosticDeliveryError` は、コンシューマーが存在しないか、パブリッシュが未確認であることを意味します。他のストリームが受け入れた場合でも、1 つのストリームが失敗するとファンアウト全体が拒否されます。同じイベント識別子で再試行してください。確認済みのストリームはリトライを重複排除し、失敗したストリームはそれを受け入れることができます。Redis の障害や無効な確認応答が重複としてカウントされることはありません。パブリッシュと並行して失敗したエラーオブザーバーを含め、トランスポートの原因は認証情報がマスクされた状態で保持されます。これにより、既存の耐久性のあるプロデューサーは、一致するすべてのストリームがイベントを確認応答するまで保留レコードを保持できます。

明示的な重複排除キーは、パーセントエンコーディングによって句読点を保持します。アップグレード時には、以前にアンダースコア置換によって変更されていたキーは新しいブローカーの重複排除ウィンドウを開始します。コンシューマーの冪等性は、そのデプロイ境界をまたぐリトライにも対応する必要があります。

## 既存の Omnitron アラートアウトボックスを接続する {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` は、`monitoring.alertSink` のペイロードを共有コントラクトに変換します。アラートシンクとして設定された公開メソッドから呼び出してください。リトライをまたいで安定した識別子を保持し、発生（firing）／解決（resolved）ごとに別々のイベント識別子を生成します。

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

現在、アラートアウトボックスは重大（critical）なアラートの状態遷移を設定されたシンクに配信します。このアダプターは、すべてのログ行やランタイム所見を自動的に転送するわけではありません。タイムスタンプにはアダプターでの受信時刻が記録され、元のアラート識別子は相関付けのために引き続き利用可能です。メッセンジャーのルーティング、認証情報、受信者ポリシー、およびエスカレーションは、コンシューマー側で別途追加する責務となります。

## 障害注入チェックリスト {#failure-injection-checklist}

アクセス拒否、到達不能なデータベース、ロールバック失敗、アラートコンシューマーの欠如、拒否されたイベントハンドラー、および各一時的障害からの復旧をテストしてください。元の原因、ヘルス状態、および終了コードを確認し、リトライによってコミット済みの効果が繰り返されないことを検証します。[マイグレーション保証](migrations.md)では、すべてのフレームワークレイヤーで使用されるトランザクションとチェックサムの境界について説明しています。

## ストレージ枯渇と実行オーナーシップ {#storage-exhaustion-and-execution-ownership}

バックグラウンドでの状態書き込みの失敗は即座に検知され、常駐オーナーによって保持されます。これが未処理の Promise 拒否（unhandled promise rejection）になることはありません。オーナーのスナップショットは保留中の書き込み、書き込み失敗回数、および現在の永続化エラーを報告し、`execution.state-persistence` は CLI と Console のヘルス状態でも同じ所見を参照できるようにします。後続の**完全な（full）**スナップショットまたはクリアが成功すると、現在の状態の耐久性を回復できます。それまでの間、オーナーの状態フラッシュは拒否され、クリーンシャットダウンは保証できません。

`log-sinks` ヘルスインジケーターは、バックエンドの送信先障害とバイトギャップを報告します。`execution.log-sinks` は常駐オーナーの同等の根拠を報告します。別の送信先がいっぱいになっても、正常なジャーナルはレコードの受信を継続します。後続の書き込みが成功しても、それ以前の未確認またはドロップされたバイトは消去されず、カスタムトランスポートのエラーテキストはヘルスレスポンスから除外されます。履歴の完全性を主張する前に、シンクの容量と保持されたジャーナルを検査してください。

バックエンドの終了コードがゼロであることだけでは、意図的なプラットフォームシャットダウンの証明にはなりません。オーナーが終了した際、スーパーバイザーが停止状態として終了するには、観測されたオーナー PID と現在のホスト起動（boot）に一致する `clean:true` レシートが必要です。ダーティ、欠落、または古いレシートがある場合、ガーディアンは調整（reconciliation）理由とともにブロックされたままとなり、生存しているアプリケーションプロセス上に別のオーナーを起動することはありません。スーパーバイザー自身の状態ファイルを書き込めない場合、そのプライベートステータスは永続化の失敗をメモリ内に保持します。

仮想 `storageRoots` を持つマネージドマスターでは、`ControllerMetricsStorage` は `1/16` リザーブウォーターマークを下回る場合に（保持スイープはアクティブなまま維持しつつ）PostgreSQL へのメトリクス書き込みを延期し、繰り返される定期ゲージをスロットリングすることでホストのリザーブを保護します（`sampledOut` 対 `droppedSamples` については、[仮想ホストのリザーブ保護](./observability.md#virtual-host-reserve-protection)を参照してください）。[`openStorageJournal`](./infrastructure.md#trusted-storage-jobs) によってバックエンド処理される信頼済みバッチスケジューラは、ジャーナルのクォータまたはスロット上限に達すると `StorageJournalFullError`（`reason: 'limit' | 'storage'`）を送出し、`declineReady` による検証済みの取り下げが行われるまで容量拒否をまたいで準備済みのバージョン付き予約を保持し、`TrustedJournal` 上で `recoverCommitted` に加えて（根拠付きの `storage-job/2` 承認向けの）読み取り専用の `readObligation` と `readClaim` を公開し、新しい予約を発行することなく `bindStorageJob(...)` ハンドル上の `reconcile(id)` を通じて中断されたサブミッションを調整し、`@omnitron-dev/omnitron/storage-bootstrap` を介して専用の信頼済みワーカーをアタッチします。
