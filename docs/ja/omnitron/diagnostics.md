---
id: "ja/omnitron/diagnostics"
slug: "/ja/docs/omnitron/diagnostics"
title: "運用診断"
description: "診断結果の解釈、証跡の追跡、および CLI または Console での復旧確認について説明します。"
locale: "ja"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "3512aef3388b9cb2"
---

# 運用診断 {#operational-diagnostics}

診断は、何が失敗し、何が観測され、何がサービスを復旧できるかを明示する必要があります。Omnitron はコマンド、ランタイムヘルス、および通知アダプター全体で同一の検出結果コントラクト（finding contract）を使用します。捕捉したことは復旧を意味せず、ブローカーが受け付けたことは担当者がメッセージを受信したことを意味しません。

`doctor` は Titan の `metrics_samples` テーブルを含む内部データベーススキーマ全体をチェックします。通常のテストの型チェックでは、必須テーブル一覧に Omnitron 自身のテーブルだけでなく継承されたモジュールテーブルも含まれていることを検証します。メトリクステーブルの欠落は健全な空のチャートではなく、データベースの診断結果（finding）となります。

## 障害を調査する {#investigate-a-failure}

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

`doctor --volumes-only` はマウントされたホストボリュームをオンデマンドで検査します（ソケットフィンガープリント、デバイス、およびファイルシステム ID ごとにグループ化し、`capacityVaries`、`infra.minio-capacity`、`infra.storage-reserve`、`infra.volume-capacity`、`infra.health-probe` をフラグ付けします）。`--compare-volumes <file>` は保存されたボリュームスナップショットとの差分を比較し（`infra.volume-comparison`）、`--storage-job <file>`（`--compare-volumes` とは排他的）はスペースの確保や書き込み検証を行わずにローカルの `StorageJobPolicy` JSON を 1 回の `OmnitronInfra.observeStorage()` の読み取り結果と照合します（`data.jobCoverage`、`writeVerified: false`、カバレッジが不完全な場合は `infra.storage-job` を報告し、`data.complete` は引き続き組み込みチェックのみを反映します）。

Console のノード診断では、CLI と同じヘルスインジケーターが表示されます。`runtime-diagnostics` インジケーターは未解決のランタイム障害を保持します。**Evidence and recovery**（証跡と復旧）を展開すると、原因、発生回数、および次の手順を確認できます。ログリンクは選択したノードを保持します。ノードを切り替えると、前のノードの読み取り値は即座にクリアされます。選択したノードが応答するまでダイアログは読み込み中状態を表示し、古いリクエストが新しいチェック結果を上書きすることはありません。

| 障害境界 | 証跡と対応 |
| --- | --- |
| アプリケーションプロセス | Titan が運用エラーを分類してシャットダウンを制御し、Omnitron がプロセス状態を監視してログを捕捉します |
| デーモンプロセス | 未処理の拒否（unhandled rejection）、未捕捉例外、および起動障害により、機密情報をマスクした構造化診断情報が生成されます |
| スケジュール実行ジョブ | セッションクリーンアップ、メトリクス、アラート評価、フリートハートビート、ログローテーション、およびレプリケーションは、実行が成功するまで障害状態を保持します |
| 起動時の依存関係 | 失敗したマイグレーション、スケジューラ登録の欠落、テレメトリ、トレース、およびリーダー選出はヘルス状態で確認できます |
| データベース | クエリの拒否、ネストされた原因、ドライバーコード、トランザクション/ロールバックの失敗、およびマイグレーションの整合性を区別して保持します |
| イベントオブザーバー | 非同期の通常オブザーバーおよびワイルドカードオブザーバーの失敗は呼び出し元に伝播します。通知ライフサイクルオブザーバーの失敗は、配信済みメッセージを再送せずにヘルス状態を低下させます |
| アラート配信 | 既存のアラートアウトボックスは保留中の状態遷移を保持し、コンシューマー不在を含む配信失敗を記録します |
| 通知トランスポート | 診断アダプターは、キュー投入済み、重複、コンシューマー利用不可、および発行失敗を区別します |

ランタイムヘルスはこのデーモンプロセスの有界プロジェクションであり、第 2 の永続イベントストアではありません。最大 100 件のアクティブな診断コードを保持し、繰り返し回数をカウントします。永続的な記録はデーモンログです。追い出されたレコードはプロジェクションカバレッジの欠損として報告されます。再起動するとプロセスローカルの状態はクリアされますが、ログはクリアされません。未処理の障害が自動的に復旧済みと宣言されることはありません。定期ジョブは、次回の実行が成功した後にのみ自身の診断結果をクリアします。

緊急時の stderr 境界ではネイティブの同期書き込みを使用します。ディスクフル、閉じられたパイプ、または書き込み不可の記述子があっても、別の障害を報告している最中に未処理のストリームエラーを発生させてオーナープロセスを終了させることはありません。書き込みに失敗すると、元の診断結果が解決した後でも、失敗回数、最後のエラー、およびタイムスタンプが `runtime-diagnostics` ヘルスに保持されます。これらの記録は有界メモリ内に保持されるため、ストレージが利用できない場合は永続化されません。次に出力が成功すると現在の出力エラーはクリアされますが、失敗回数は残ります。Titan ロガーシンクのヘルス状態および永続ログジャーナルは、それぞれ独自の非同期障害とコミット確認応答を報告します。ログ呼び出しが受け付けられただけでは永続化は証明されません。

プロセスモニターは Titan のシャットダウンポリシーを置き換えることなく例外を監視します。致命的な例外はログに記録したからといって安全になるわけではありません。また、ヘルス状態が健全であってもアプリケーションの正当性が証明されるわけではありません。ドメインのヘルスチェックを登録し、そのカバレッジを監視してください。ランタイムインジケーターを持たない古いデーモンは、`doctor` では未検査（unexamined）のカバレッジとして表示されます。

## ディスク障害が発生した稼働中ホスト {#host-storage-health}

*Omnitron 0.4.15 以降で利用可能です。*

サーバーは 2 台構成のミラーディスクの片側を失った後でもリクエストへの応答を継続できます。残りのディスクが読み書きを処理しますが、もう 1 台に障害が発生するとアレイがオフラインになる可能性があります。空き容量のチャートやアプリケーションのヘルスチェックの成功だけでは、データのコピーがいくつ残っているかは分かりません。

各 Linux デーモンは監視間隔ごとに自身のカーネルストレージインベントリを読み取ります。組み込みの **Linux storage degraded** ルールは、最初に確認された障害でクリティカルアラートを開きます。RAID1 ミラーの場合、以下の 3 つの観測結果が同じインシデント内に現れることがあります。

| カーネルの観測結果 | オペレーターの解釈 |
| --- | --- |
| `md0` が `degraded=1` および 2 台のメンバーのうち 1 台が同期中であると報告 | ミラーの冗長性が失われています。 |
| `nvme1` が `state=dead` を報告 | Linux はそのコントローラーを使用できなくなっています。 |
| `nvme1n1` が `sectors=0` を報告 | 名前空間は現在使用可能な容量を公開していません。 |

**Alerts** を開いて報告元のノードを特定します。システム読み取り権限がある場合、**Inspect storage** からそのホストの **Storage** タブに直接移動できます。認証済みメッシュ経由で同じデータを取得するには、`omnitron --json system --node <node-id>` を使用します。カーネル障害は影響を受けるデバイスを特定します。ハードウェア技術者はそれらの観測結果を使用して、ドライブの故障とスロット、コントローラー、または電源装置の問題を切り分けることができます。

繰り返されるサンプリングにより、同じインシデントが更新されます。切断されたノード、読み取り不能なデバイス、または再構築中のミラーでは復旧を確認できません。デーモンが影響を受けたデバイスまたは関連するミラーの復旧を観測すると、解決済みへの状態遷移を記録します。発生元のデーモンは、設定されたアラートシンクを通じてクリティカルな状態遷移を配信します。ノードが同期すると、コントローラーにそのインシデントが表示されます。最初にコントローラーを更新し、続いて監視対象ノードを更新してください。古いデーモンはハードウェアの健全性を報告せずに空き容量のみを報告する場合があります。

## プロセス、ヘルス、および起動前提条件 {#process-health-and-start-prerequisites}

`stack list`、`stack status`、および Console では、プロセスのライフサイクルとアプリケーションのヘルスが別々に表示されます。**Running** は期待されるプロセスがオンラインで観測されたことを意味し、ドメインチェックに合格したことを証明するものではありません。**Healthy**、**Health warning**、**Unhealthy**、および **Health unknown** がそれらのチェック結果を表します。意図的に停止されたアプリケーションのヘルスは、架空のプローブ失敗ではなく **Not running** になります。

スタック詳細では、アプリケーション、物理ノード、および失敗または警告となったチェックが保持されます。健全なレプリカがあっても、別ノード上の未観測レプリカを隠蔽することはできません。測定値の欠落およびオーナー／ノードの読み取り失敗は unknown のままとなります。同時に実行されるローカルのスタックリーダーは 1 つのオーナー観測結果を共有し、その読み取り中に置き換えられたプロセスが前のプロセスのヘルスを引き継ぐことはできません。CLI と Console は、`@omnitron-dev/omnitron/stack-reading` の `stackHealthReading` および `healthLabel` を通じて同じ読み取りロジックを使用します。

```typescript
import { stackHealthReading, healthLabel } from '@omnitron-dev/omnitron/stack-reading';

type StackHealthInput = Parameters<typeof stackHealthReading>[0];

export function formatStackHealth(observation?: StackHealthInput) {
  const reading = stackHealthReading(observation);
  return `${healthLabel(reading.status)}: ${reading.detail}`;
}
```

**Start prerequisites**（起動前提条件、`stack diagnose`）は独立した読み取り専用のプリフライトチェックであり、起動に何が必要になるか、または何が変更されるかを説明します。アプリケーションを起動することはなく、将来の起動時におけるヘルスを保証することもできません。

## スタックインフラストラクチャの所有権 {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` および Console のスタック診断は、推論されたサービスを確認する前にプロビジョニング権限を検査します。`controller` および `external` のインフラストラクチャ所有権については、**Infrastructure ownership** がプロビジョニングおよびマイグレーションの所有者を説明し、エンドポイントへの到達可能性、認証情報、およびスキーマが実際に確認されるまで **Application connections** は **unknown** のままとなります。ノードがその読み取り結果を正常（グリーン）に見せるために代替のデータベースやコンテナを作成することはありません。インフラストラクチャ宣言の競合やコントローラーソースバインディングの欠落がある場合は、設定上の理由により診断がブロックされます。[インフラストラクチャの所有権](./infrastructure.md#infrastructure-ownership)を参照してください。

## RPC 接続とレプリケーション {#rpc-connection-and-replication}

`omnitron node check <id>` を実行するか、**Nodes → Diagnostics** を開きます。どちらも同じ接続読み取り値を使用します。実行中のアプリケーション、SSH で到達可能なマシン、および動作中の認証済み RPC セッションは、それぞれ別の観測項目です。

スタックビューおよびリリースビューでは、**Inventory observed**（インベントリ観測済み）または **Inventory unavailable**（インベントリ利用不可）と報告されます。後者はコントローラーがアプリケーションの所有権を読み取れなかったことを意味し、ホストやトランスポートがオフラインであることを証明するものではありません。トポロジーはそのノードを **unknown** として保持し、`stack status` はそのインベントリを **unobserved** として報告します。接続障害とプロセス所有者の利用不可を区別するにはノード診断を使用してください。アプリケーションインベントリが利用不可の間も、レプリケーションはアクティブな状態を維持できます。

| 観測状態 | 意味と次のステップ |
| --- | --- |
| 直接接続 / SSH 経由で接続 (Connected directly / through SSH) | 最近の RPC ハートビートと検証済みのサービス認証情報があります。レプリケーションは別途確認してください |
| 接続確立中 / 認証中 (Opening / authenticating) | 接続の確立が進行中です |
| 切断済み / リトライ中 (Disconnected / retrying) | トランスポートエラー、クリーンアップエラー、次回リトライ時刻、および試行回数を確認してください |
| 古いハートビート (Stale heartbeat) | 現在の到達可能性は不明です。過去の ping 成功は現在の正常性を示すものではありません |
| キャッチアップ中 (Catching up) | 配信はアクティブですが、最も古い保留中エントリが少なくとも 60 秒経過しています |
| 配信アクティブ・経過時間利用不可 (Delivery active, age unavailable) | 古いノードは確認応答を報告しますが、キューの経過時間を証明できません。ラグを検証するにはアップグレードしてください |
| レプリケーション遅延 (Replication behind) | エントリが待機中で、60 秒間確認応答が到着していません |
| レプリケーション失敗 (Replication failing) | 報告された読み取り、取り込み、または確認応答エラーを調査してください。キュー内のエントリは保留のまま残ります |
| レプリケーション不明 (Replication unknown) | 最近の認証済み接続または最新のレプリケーション読み取り値が利用できません |

マスターは通常 15 秒ごとにプルを実行します。**同期済み（In sync）**はキューが空であることを意味します。**追従中（Keeping up）**と判定されるには、最近の確認応答と、最も古い保留中エントリの経過時間が 60 秒未満であることの両方が必要です。新しい確認応答だけではこれを証明できません。大きく古いバックログがある場合、まだキャッチアップ中の可能性があるためです。キューの経過時間の証跡を持たない古いノードでは、正常を示す緑の同期状態ではなく、**配信アクティブ・キュー経過時間利用不可（delivery active, queue age unavailable）**が表示されます。診断の詳細には、`oldestPendingAgeMs`、ノードローカルの `lastSyncAgeMs`（クロックスキューを回避するため）、およびアイドル時間を含む直近 60 秒間の移動ウィンドウにおける `deliveryRatePerSecond` が含まれます。新しく確認応答された行のみが計算に寄与し、重複した確認応答によって進捗が更新されることはありません。データベースの読み取り失敗は空のキューとしてではなく、利用不可（unavailable）として伝播されます。スレーブのレガシーな `connected` フィールドはオプションのプッシュチャネルを表すものであり、マスター主導のレプリケーションの証跡ではありません。失敗したステータス要求は、その理由とともに **利用不可（unavailable）** として表示されます。

オプションのテレメトリリレーには独自の明示的な観測結果があり、`@omnitron-dev/omnitron/relay-reading` の `relayReading(data)` を通じて CLI と Console で同一に解釈されます。ローカルデータベースアグリゲーターを使用するコントローラーは、リモートトランスポートを必要とせず **ローカルデータベース（local database）** と報告します。停止したリレー、送信先の欠落、トランスポート障害、またはドロップされたエントリは引き続き可視化されます。ワーカーのログとメトリクスは永続的なレプリケーションアウトボックスを使用するため、ワーカーは **該当なし（not applicable）** と報告します。その確認応答の証跡については上記を確認してください。これは明示的なノード応答であり、サービスエラーの欠如から推測されるものではありません。このコントラクトを持たない古いノード、認証の失敗、および読み取りの失敗は、ゼロロスを示す架空のカウンターを生成することなく、理由付きの **利用不可（unavailable）** のままとなります。

```typescript
import { relayReading } from '@omnitron-dev/omnitron/relay-reading';

type NodeRelayStats = Parameters<typeof relayReading>[0];

export function summarizeRelay(stats: NodeRelayStats) {
  const view = relayReading(stats);
  return `[${view.state}] ${view.label} — ${view.detail}`;
}
```

Netron の切断イベントやハートビートの失敗が発生すると、5 秒から 2 分のバックオフを伴う再接続がトリガーされます。ピアと SSH トンネルのクリーンアップは独立して実行され、合計 5 秒の期限が設けられているため、クローズ処理が停滞してもリトライが無効化されることはありません。代替の接続では再度認証が行われます。`authenticated` はそのピアがサービス認証情報を受け入れた後にのみ true になり、切断時にリセットされます。古いピアからの応答がその状態を上書きしたり、新しい作業を確認応答したりすることはできません。RPC 操作が暗黙的にリプレイされることはなく、明示的にリトライ可能かつべき等な操作のみがリトライを選択します。

`OmnitronNodes.getMeshStatus()` には、`lastHeartbeat`、`lastError`、`reconnectAt`、`reconnectAttempt`、`cleanupError`、`syncStatus`、`syncStatusAt`、`lastSyncStatusError`、`lastPullError`、および `lastPullAt` が含まれます。これらのタイムスタンプは観測値を表すものであり、ポーリング間の保証を示すものではありません。Console は開いている診断ダイアログを 5 秒ごとに更新し、ダイアログが非表示またはビジー状態のときはリクエストを一時停止します。

## クラシックサービスと完了した作業 {#classic-services-and-completed-work}

`script` を通じて起動されるアプリケーションは、ecosystem エントリで `readiness` を宣言します。これがない場合、`readiness_not_configured` により `degraded` のままとなります。`online` であるだけではレディネスは確立されません。ネイティブブートストラップアプリケーションでは `hooks.onHealthCheck` を使用し、オプションの HTTP プローブでその判定を補完できます。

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

HTTP プローブは期待されるステータス（デフォルトでは 200）を要求し、リダイレクトを拒否し、オプションでトップレベルの JSON フィールドの完全一致を検証します。これは宣言されたコントラクトを確認するものであり、すべてのビジネス操作を確認するものではありません。フロントエンドには `expect` を指定せずに `/` を使用し、サービスにはドメインフィールドを使用してください。レスポンスは 64 KiB に制限され、診断にはレスポンスボディや URL クエリ文字列は一切含まれません。URL 内の認証情報は拒否されます。

クラシックなバックグラウンドワーカーでは、`heartbeat` プローブを 1 つ宣言します。

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

作業とは無関係なタイマーではなく、**実際に作業が完了した後**に報告してください。

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

障害発生時には、失敗したチェック名とリカバリのヒントを添えて `unhealthy` を公開する必要があります。最初の `degraded` レポートでは、初回サイクルがまだ保留中であることを説明できます。各書き込みは必ず await してください。ヘルパーはモード 0600 のファイルをアトミックに置き換えます。レポートパスが設定されていない場合、スーパーバイザー外では何もしません（no-op）。自動的に正常なハートビートが送信されることはありません。鮮度制限は実際の作業時間と通常のアイドル間隔をカバーするように設定してください。レポートの欠落、期限切れ、不正な形式、または未来のタイムスタンプはレディネス失敗となります。

Omnitron は各クラシック起動時に `OMNITRON_HEALTH_FILE`（アプリケーションの `cwd` を基準に解決）と新しい `OMNITRON_RUN_ID` を渡します。ラッパーはこれらの変数を継承する必要があります。以前の起動からのレポートは拒否されます。他の言語でも、同じ UTF-8 JSON コントラクトをアトミックに公開できます。

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` は完了時のミリ秒単位の Unix 時刻です。この例の値ではなく実際の時刻を使用してください。レポートでは 1〜32 個の名前付きチェックと最大 64 KiB まで受け付けます。シンボリックリンクおよび特殊ファイルは拒否されます。チェックがパスしたとしても、全体としての失敗を隠すことはできません。ブートストラップワーカーでは、ハートビートファイルの代わりに Titan のヘルスフックを使用します。

計測はヘルスリーダーによってオンデマンドで実行されます。同時読み取りはプローブを共有し、結果は `intervalMs`（デフォルトは 5 秒）の間キャッシュされます。設定の変更や再起動により、そのキャッシュは無効化されます。状態遷移が発生すると、`application.readiness.changed` デーモンログイベントが生成されます。CLI の `health`、宣言された `health-check` プローブ、および Console はすべて同じ計測結果を使用します。heartbeat 宣言を追加した後は、チャネル変数を受け取るためにワーカーを再起動してください。

### イミュータブルリリース {#immutable-releases}

オペレーターは、インストール済みのリリースを編集することなく HTTP レディネスを追加できます。ノードの `~/.omnitron/config.json` において、`applicationReadiness` は完全修飾された正確なアプリ名を同じプローブコントラクトにマッピングします。例：

```json
{
  "applicationReadiness": {
    "project/production/service": {
      "probes": [{ "name": "service HTTP", "type": "http", "url": "http://127.0.0.1:4720/health", "expect": { "status": "ok" } }]
    }
  }
}
```

このフィールドを既存のデーモン設定にマージし、他の設定を置き換えないでください。制御されたデーモンの再起動によって有効になります。ワイルドカードおよびハートビートの注入は拒否されます。これはアプリケーションにレディネス宣言がない場合のフォールバックであり、アプリケーション側で所有する宣言が優先されます。ネイティブのドメインヘルスは常に保持されます。新しいアプリケーションリリースでは独自のコントラクトを宣言し、通常のロールアウト時にこのオペレーターフォールバックを削除できるようにする必要があります。

## コンテナの状態とスタックの意図 {#container-state-and-stack-intent}

Docker インジケーターは Docker とローカルスタックレジストリを読み取ります。有効化または実行中のローカルスタックのコンテナは必須であり、コンテナの欠落または停止はヘルス失敗となります。unhealthy または starting 状態のヘルスチェックは引き続き可視化されます。既知の無効化されたローカルスタックに属する正常に停止されたコンテナは、意図的に非アクティブ（intentionally inactive）として報告され、その古い失敗したヘルスチェックが現在の失敗として扱われることはありません。この処理によってコンテナが起動、削除、または再作成されることはありません。アクティブなスタックの**現在のリコンサイラーインベントリ（current reconciler inventory）**から除外された停止済みコンテナは、廃止済み（retired）として報告されます。スタック名が一致するだけでは廃止を証明できません。廃止済みのコンテナが依然として実行中の場合は警告のままとなり、必須コンテナの欠落は引き続き失敗となります。

所有権が不明であることは警告であり、コンテナが不要であることの証明にはなりません。未ロードの設定、未登録のスタック、および目標状態の読み取り失敗は明示されたままになります。意図を変更する前に、プロジェクト設定、スタックの起動、およびコンテナログを確認してください。キャッシュされたリコンサイラー状態がレディネスを主張していたとしても、Docker が利用不可の場合はインジケーターが失敗になります。同時に発生しているすべての失敗理由は保持されます。

## ドメインレディネス {#domain-readiness}

プロセスの状態とレディネスは異なる問いに答えるものです。`online` は監視対象プロセスが実行中であることを意味します。イベントループが動作しているワーカーであっても、データのコミットやビジネス処理の完了ができない場合があります。

ブートストラップで `hooks.onHealthCheck(app)` を実装し、パブリックな `AppHealthAnswer` コントラクトを返します。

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

失敗した依存関係またはストリームを明示してください。安定したエラーコード、観測された状況、サービスへの影響、および次の有用な確認事項を含めます。これらを `checks[].message` に返してください。プライベートの `details` オブジェクトは診断チェックとして転送されません。デーモンはアプリケーション/プロセス名をプレフィックスとして付与し、同じメッセージを `omnitron health <app>` および Console のアプリケーションヘルスビューに伝達します。

- 接続性だけでなく、作業の成功と鮮度をプローブしてください。Redis は OOM で書き込みを拒否しながら `PING` に応答でき、コレクターはイベントを受信しながら 1 件もコミットしないことがあります。
- 必須のストリームをすべて考慮してください。結果の欠落、古いサイクル、または読み取り不能な応答が、空のリストやデフォルトステータスによって正常（healthy）になってはなりません。
- 古いヘルス形式を適合させる際は、ワーカーの失敗判定を保持してください。アダプターが原因を特定できないからといって状態を昇格させないでください。
- 障害および復旧の遷移を Titan の構造化ロガーで記録してください。リソース ID と証跡を含め、変化のない正常なポーリングは抑制し、シークレットや生のリクエストペイロードは含めないようにしてください。
- 必要な作業が成功した後にのみヘルスを回復してください。ソースの再接続後、数分間はデータウィンドウが不完全なままになることがあります。ウィンドウが使用可能になるまでその説明を保持してください。失敗の証跡を消去したり、欠落データを捏造したりしないでください。

プローブを繰り返すことなく、すでに完了したドメインチェックを単一の `AppHealthAnswer` に集約する（許容される非クリティカルな失敗は保持したままにする）には、`@omnitron-dev/omnitron/health` からエクスポートされる `aggregateAppHealth(checks, { running, nonCritical })` を使用します。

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

登録済みのエクスペリメントについては、診断アダプターをイミュータブルなワーカーアーティファクトの外部に配置してください。有効化の前後でピン留めされたアーティファクトを検証し、影響を受けるワーカーのみを再起動します。運用上の復旧処理によって、既存のエクスペリメント ID の下に新しい実装が暗黙的に作成されてはなりません。

## 同じヘルスコントラクトでメンテナンスを監視する {#supervise-maintenance-with-the-same-health-contract}

インフラストラクチャのメンテナンスに独立したライフサイクルが必要な場合は、エコシステムアプリケーションとして宣言します。実行間隔、重複実行の防止、およびシャットダウンには Titan Scheduler を使用します。CLI と Console が同じポリシー、最後に完了した試行、依存関係のキャパシティ、および復旧アクションを報告できるように、`onHealthCheck` を通じて名前付きのチェックを返します。スケジューラのティックだけでは、その処理が成功した証明にはなりません。

永続的なストリームパイプラインでは、安全なクリーンアップポリシーに経過時間の上限と全コンシューマーグループによる確認応答（acknowledgement）の両方が必要です。削除と同時にグループの位置と保留中エントリをアトミックに検査します。前回の観測で計算された境界はすでに古くなっている可能性があります。必要なジャーナルコンシューマーが欠落している場合はクリーンアップを拒否します。サイクルあたりの作業量を制限し、応答が失われた場合は境界を再計算して再試行します。再利用可能なメンテナンスコンポーネントのデフォルトは観測モード（observation mode）に設定し、アクティブな削除は明示的なデプロイメントポリシーとして指定します。

通常の書き込みが拒否された場合でも、キャパシティの復旧が可能である必要があります。たとえば、`XADD` に付随するインラインのストリームトリミングは、Redis が OOM で書き込み全体を拒否した際にメモリを解放できません。その実際の障害状況に加え、保留中エントリ、未読バックログ、複数コンシューマー、および観測と実行の間のコンシューマー作成についても、独立したクリーンアップをテストしてください。キャパシティインジケーターは書き込み予算を読み取り、有用な処理が再開されるまで障害状態を保持する必要があります。

成功したすべてのポーリングではなく、状態遷移と制限された作業サマリーをログに記録します。観測専用モードやブロックされたクリーンアップは、データが保持された理由とともに、デグレードしたレディネス状態として表示します。運用ポリシーの変更によって実験の登録済み実装を変更してはならない場合は、メンテナンスをイミュータブルなアプリケーションアーティファクトから分離して保持します。プロデューサー自身の保持上限もドキュメント化してください。メンテナンスガードは、パイプライン全体が持つ保証よりも強い保証を約束することはできません。

## トランスポートに依存しない単一のコントラクト {#one-transport-independent-contract}

`@omnitron-dev/omnitron/diagnostics`、またはスタンドアロンの Titan アプリケーションでは `@omnitron-dev/titan/diagnostics` からインポートします。

- `DiagnosticFinding`: 安定した `id`、重要度（severity）、タイトル、根拠（evidence）、および任意の対処法（remedy）。
- `DiagnosticEvent`: `DiagnosticFinding` に加えて `eventId`、タイムスタンプ、ソース、発生/解決（raised/resolved）状態、および任意の相関/リソース識別子を含みます。
- `DiagnosticSink.deliver(event)`: キュー登録済みまたは重複のレシートを返すか、拒否（reject）します。
- `describeError`: `AggregateError` やデータベースドライバーコードを含む、制限付きかつ循環参照に安全なネスト原因のフォーマット処理です。`describeError(error, 0, sensitiveValues)` は、メッセージやネストされた原因を切り詰める前に、渡された認証情報（クレデンシャル）の値もマスクします。サブプロセスのエラーに位置引数として認証情報が含まれる可能性がある場合に使用してください。
- `sanitizeDiagnostic`: 配信前にコントラクトを検証し、フィールドを許可リストでフィルタリングし、一般的な認証情報の形式をマスクして、テキストと根拠のサイズを制限します。

運用の事実のみを送信してください。認証情報のマスキングは防御策であり、リクエストボディ、個人データ、SQL リテラル、または任意のメタデータを含める許可ではありません。生のスタックトレース、ヘッダー、ペイロードオブジェクトはアダプターによって転送されません。

## オプションの Titan 通知アダプター {#optional-titan-notification-adapter}

メッセンジャー固有の統合は意図的に分離されています。ユニバーサルブリッジは、設定された `titan-notifications` トランスポート、そのキュー、リトライポリシー、および DLQ を使用します。競合する配信エンジンを作成することはなく、明示的に接続して呼び出されるまで何も送信しません。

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

パブリッシュする前にコンシューマーを登録してください。メッセージはタイプ `operational.diagnostic` とメタデータ `schemaVersion: 1` を使用します。デフォルトチャネルは `diagnostics.operational` であり、critical/error イベントは urgent/high の優先度を要求します。重複排除には、24 時間のトランスポートウィンドウを持つイベント ID と状態遷移を使用します。リトライ時も同じ ID を再利用してください。このウィンドウ外の配信は重複する可能性があるため、受信側は冪等性を保つ必要があります。キュー登録済みのレシートはブローカーの受領のみを確認するものです。その後の配信はコンシューマーの確認応答、リトライ、DLQ 処理によって決まり、エンドツーエンドの厳密な 1 回限り（exactly-once）配信は保証されません。

`DiagnosticDeliveryError` は、コンシューマーが存在しないか、パブリケーションが確認されなかったことを意味します。他のストリームが受け入れた場合でも、1 つのストリームが失敗するとファンアウト全体が拒否されます。同じイベント ID でリトライしてください。確認済みのストリームはリトライを重複排除し、失敗したストリームはそれを受け入れることができます。Redis の障害や無効な確認応答は重複としてカウントされません。トランスポートの原因は認証情報をマスクした状態で保持され、パブリケーションと並行してエラーオブザーバーが失敗した場合も含まれます。これにより、既存の永続プロデューサーは、一致するすべてのストリームがイベントを確認するまで保留レコードを保持できます。

明示的な重複排除キーでは、パーセントエンコーディングによって句読点が保持されます。アップグレード時には、以前はアンダースコア置換によって変更されていたキーが新しいブローカー重複排除ウィンドウを開始します。コンシューマーの冪等性は、そのデプロイメント境界をまたぐリトライもカバーする必要があります。

## 既存の Omnitron アラートアウトボックスを接続する {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` は `monitoring.alertSink` のペイロードを共通コントラクトに変換します。アラートシンクとして設定された公開メソッドから呼び出してください。リトライをまたいで安定した ID を保持し、発生（firing）と解決（resolved）で別々のイベント ID を生成します。

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

アラートアウトボックスは現在、重大なアラートの状態遷移を設定されたシンクに配信します。このアダプターは、すべてのログ行やランタイム検出結果を自動的に転送するわけではありません。タイムスタンプはアダプターでの受信時刻を記録し、元のアラート ID は相関追跡のために引き続き利用できます。メッセンジャーのルーティング、認証情報、受信者ポリシー、およびエスカレーションは、コンシューマー側で別途追加する責務となります。

## 障害注入チェックリスト {#failure-injection-checklist}

アクセス拒否、到達不能なデータベース、ロールバック失敗、アラートコンシューマーの欠落、拒否されたイベントハンドラー、および各一時的障害からの復旧をテストしてください。元の原因、ヘルス状態、および終了コードを確認し、リトライによってコミット済みの効果が繰り返されないことを検証します。[マイグレーションの保証](migrations.md)では、すべてのフレームワークレイヤーで使用されるトランザクションとチェックサムの境界について説明しています。


## ストレージ枯渇と実行オーナーシップ {#storage-exhaustion-and-execution-ownership}

バックグラウンドでの状態書き込みの失敗は即座に観測され、常駐オーナーによって保持されます。未処理の Promise rejection にはなりません。オーナースナップショットは保留中の書き込み、書き込み失敗回数、および現在の永続化エラーを報告し、`execution.state-persistence` によって CLI と Console のヘルス状態でも同じ検出結果を参照できます。その後、**完全な（full）**スナップショットまたはクリアが成功すれば、現在の状態の永続性を復旧できます。それまでは、オーナーの状態フラッシュは拒否され、クリーンシャットダウンは保証できません。

`log-sinks` ヘルスインジケーターは、バックエンドの送信先障害とバイトギャップを報告します。`execution.log-sinks` は、常駐オーナーの同等の根拠を報告します。別の送信先が満杯のときでも、健全なジャーナルはレコードの受信を継続します。その後の書き込みが成功しても、それ以前に未確認またはドロップされたバイトが消去されることはなく、カスタムトランスポートのエラーテキストはヘルスレスポンスから除外されます。履歴の完全性を主張する前に、シンクのキャパシティと保持されているジャーナルを検査してください。

バックエンドの終了コードがゼロであることだけでは、意図的なプラットフォームのシャットダウンの証明にはなりません。オーナーが終了した際、スーパーバイザーが停止状態として終了するには、観測されたオーナー PID と現在のホスト起動（boot）に一致する `clean:true` レシートが必要です。ダーティ、欠落、または古いレシートがある場合、ガーディアンは整合性調整（reconciliation）の理由を示してブロックされたままになり、生存しているアプリケーションプロセス上に別のオーナーを起動することは決してありません。スーパーバイザー自身の状態ファイルに書き込めない場合、そのプライベートステータスはその永続化失敗をメモリ内に保持します。

仮想 `storageRoots` を持つマネージドマスターでは、`ControllerMetricsStorage` が `1/16` のリザーブウォーターマークを下回った際に PostgreSQL メトリクス書き込みを遅延させ（保持スイープは有効のまま維持）、繰り返される定期ゲージをスロットリングすることでホストの予約領域を保護します（`sampledOut` 対 `droppedSamples` については、[仮想ホストのリザーブ保護](./observability.md#virtual-host-reserve-protection)を参照してください）。[`openStorageJournal`](./infrastructure.md#trusted-storage-jobs) によって支えられた信頼済みバッチスケジューラは、ジャーナルクォータまたはスロット上限に達すると `StorageJournalFullError`（`reason: 'limit' | 'storage'`）を送出し、`declineReady` による検証済み取り下げが行われるまで、キャパシティ拒否をまたいで準備済みのバージョン付き予約を保持します。また、`recoverCommitted`（`guardStorageRecovery` / `readStorageRecovery` および `storageRecoveryDigest` を介したオプションの排他的受信セッション割り当て付き）、オプトインの `retainCommit: true` コミットレシート（256 個のコントローラースロットを共有する `readCommitted` および `acknowledgeStorageCommit`）、さらに `TrustedJournal` 上の読み取り専用 `readObligation` および `readClaim`（根拠付き `storage-job/2` 承認用）を公開し、新しい予約を発行することなく `bindStorageJob(...)` ハンドル上の `reconcile(id)` を通じて中断された送信を調整し、`@omnitron-dev/omnitron/storage-bootstrap` 経由で専用の信頼済みワーカーをアタッチします。
