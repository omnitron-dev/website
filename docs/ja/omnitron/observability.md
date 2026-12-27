---
sidebar_position: 10
id: "ja/omnitron/observability"
slug: "/ja/docs/omnitron/observability"
title: "オブザーバビリティ"
description: "ログ、メトリクス、トレース、ヘルス情報が Omnitron 内をどのように流れるかを解説します。"
locale: "ja"
canonicalId: "omnitron/observability"
canonicalSha256: "aa95c78e64c88352"
---

# オブザーバビリティ {#observability}

管理対象アプリケーションは、Titan および Omnitron を介してログ、メトリクス、トレース、およびヘルスシグナルを出力できます。利用可能なシグナルは、アプリケーションモジュール、計装（インストルメンテーション）、および構成されたストレージによって異なります。デーモンが稼働していても、完全な計装が行われているとは限りません。ベースライン構成では、別途 Prometheus、Loki、または Tempo をデプロイする必要はありません。

このページでは、問題が発生した際にどの設定項目を調整し、どのストレージを確認すべきかを把握できるよう、これらのパイプラインをエンドツーエンドで説明します。

`apps/omnitron/src/{observability,monitoring,services}/` に基づいて検証済みです。

## 4つのパイプライン {#the-four-pipelines}

| シグナル | オーナー | ストレージ | 公開方法 |
| -------- | -------- | ---------- | -------- |
| **ログ** | Titan PM キャプチャ + `LogManager` + `LogCollectorService` | プライベート SQLite 配信ジャーナル、アプリごとのファイル、PostgreSQL/SQLite `logs` | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **メトリクス** | `MetricsBridge`、Titan ストレージ、および `OmnitronSync` | コントローラー上の PostgreSQL、ワーカー上の SQLite 履歴およびアウトボックス | CLI および Console から `OmnitronMetrics` にクエリ |
| **トレース** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`)、書き込みバッファリングあり | RPC: `ingestSpan`、`ingestBatch`、`getTrace`、`queryTraces`、`getServiceMap` |
| **ヘルス** | `OmnitronHealth` (アプリ/インフラプローブ) + `OmnitronNodes` ヘルスモニター (フリート) | state-store / ノード履歴内のローリングウィンドウ | RPC: `OmnitronHealth.checkApp` / `checkAll`、`OmnitronNodes.getCheckHistory` / `getUptimeBar` |

## ログ {#logs}

### キャプチャ、永続化、リプレイ {#capture-persistence-and-replay}

```mermaid
sequenceDiagram
  participant App as Fork or worker thread
  participant PM as Titan PM capture
  participant Journal as Private SQLite journal
  participant Backend as Omnitron backend
  participant DB as PostgreSQL or node SQLite
  participant Files as Application files
  App->>PM: stdout / stderr, including startup failures
  PM->>Journal: ID + source + capture time + message bytes
  Note over Journal: WAL + synchronous=FULL<br/>unfinished multiline records persist too
  Journal->>Files: Append with a durable file offset<br/>fsync
  Files-->>Journal: File projection confirmed
  Backend->>Journal: Read a bounded page
  Backend->>DB: Commit logs and node replication outbox together
  DB-->>Backend: Transaction committed
  Backend->>Journal: Confirm exact IDs and payload digests
  Note over Journal: Release only after both destinations confirm
```

Titan PM は、プールによって置き換えられるワーカーを含め、準備完了の前に出力キャプチャをインストールします。1 つの UTF-8 リーダーが、スポーンから EOF まで各パイプを処理します。初期化が失敗した場合でも、出力がストレージに到達する前に `WorkerHandle` が存在している必要はありません。異なるプロセスインスタンスからの stdout と stderr は個別に組み立てられます。同じ正規レコードがファイル、データベース、およびレプリケーションに供給されます。

ローカル配信ファイルは、設定された Omnitron ストレージディレクトリ配下の `data/application-logs.sqlite` および `data/backend-logs.sqlite` です。これらは `synchronous=FULL` とプライベートパーミッションを設定した SQLite WAL を使用します。保留中のメッセージおよび確定済みレコードは、プロセスの置き換え後も維持されます。未確認のログに対して古い順の削除は適用されません。リカバリ処理では、PID だけでなくライターのホスト起動およびプロセス開始 ID を確認します。未完了のレコードを定期的に再チェックするため、ハンドオフ後に以前のバックエンドが終了しても、次の再起動までそれらが取り残されることはありません。元のライターの生存期間を検証できない場合、それらのバイトは明示的な診断情報とともに保留状態のままとされ、ライターがまだ組み立て中である間は確定されません。macOS では、すべてのプロセスリーダーがブートセッション UUID と UTC で明示的にキャプチャされた生成タイムスタンプを使用します。レガシーのタイムスタンプはタイムゾーンを保持していなかったため、表現の変化やレガシーと UTC が混在する ID だけではライターが終了した証明にはなりません。未完了のバイトは、ネイティブでの終了またはホスト起動の変更が確認されるまで保留のままとなります。キャプチャがジャーナルに書き込めない場合、パイプは一時停止され、同じフレームが再試行されます。ストレージの空き容量を監視してください。バックプレッシャーにより、満杯のパイプへの書き込みを続けるアプリケーションが最終的にブロックされる可能性があります。

データベースの応答は、包含するトランザクションがコミットされた後にのみ確認応答されます。PostgreSQL での確認には、`synchronous_commit=on`、`fsync=on`、`full_page_writes=on`、および logged 設定の `logs` テーブルが必要です。永続 SQLite には、`FULL`/`EXTRA` の WAL、または `EXTRA` のディスクロールバックジャーナルが必要です。スレーブのローカル行とレプリケーションアウトボックスは 1 つのトランザクションを共有します。再試行では元の ID が維持され、既存の ID に競合する内容があっても上書きされることはなく、保持されて報告されます。

データベースおよびアウトボックスの失敗には、空のメッセージを持つ `AggregateError` の根本的な接続エラーを含め、Titan の境界付き診断フォーマッターが使用されます。一般的な認証情報の形式はマスクされます。確認の失敗は現在のドレインを拒否し、後の再試行のために同じレコードを保持します。オーナーの確認応答中やシャットダウン中に即座にループすることはありません。CLI の取り込みステータスと Console は同じ読み取り値を使用し、取り込み、ローカルジャーナル、およびオーナージャーナルの失敗を個別に表示します。古いバックエンドから報告された空のエラーも依然として失敗として扱われ、詳細が利用できない旨の明示的な通知が表示されます。

ファイルプロジェクションには独自の確認応答があります。追記する前に、ジャーナルはファイル ID と元のオフセットを記録します。クラッシュ後、一致する完全なバイト列は一度だけ受け入れられ、部分的な追記であることが証明された場合はそのオフセットからリプレイされます。無関係なバイト列や置き換えられたバイト列は診断情報を出力し、そのまま維持されます。ローテーションと圧縮は追記と直列化されます。ファイル保持ポリシーは `maxSize`/`maxFiles` に従って確認済みの履歴アーカイブを削除する場合がありますが、保留中の配信レコードを削除することはありません。

### 時刻と複数行メッセージ {#time-and-multiline-messages}

- 構造化メッセージは、指定されたタイムスタンプを保持します。PostgreSQL はマイクロ秒単位で保存し、元のタイムスタンプもキャプチャメタデータ内に保持されます。順序付けの際に秒未満の端数を捏造することはありません。キャプチャシーケンスおよび安定した ID は、イベント時刻とは別に管理されます。
- 非構造化メッセージには、親プロセスがパイプから最初に読み取った時刻が付与されます。これはキャプチャ時刻であり、子プロセスがいつテキストを生成したかの証明ではありません。レコードの詳細では、`reported`、`captured`、`inferred`、またはレガシーの `observed` 時刻のいずれであるかが識別されます。
- JSON 行は明示的な境界を定義します。インデントされた継続行および連続する非構造化 stderr は、次の構造化境界または 100 ms のアイドル時間まで、プロセス／ストリームごとに組み立てられます。任意のプレーンテキスト出力には普遍的なメッセージ境界プロトコルが存在しないため、アプリケーションが定義した正確な境界が必要な場合は改行区切りの構造化 JSON を使用してください。
- 保留中の複数行レコードは、受け入れ済みと見なされる前にジャーナルに記録されます。オーナーが中断された場合でも、それらのバイトは復元可能な状態で残ります。256 KiB を超える物理行はリンクされたフラグメントを使用し、サイズ超過の複数行レコードは継続参照を保持します。フラグメント境界は明示的なメタデータであり、テキストが破棄されることはありません。
- 時刻のみの整形済みヘッダーには日付の推測が必要です。日付のない過去の出力は不確かなままであり、この実装では古いファイルに対して遡ってタイムスタンプを捏造することはありません。

### ファイルと起動時の失敗 {#files-and-startup-failures}

スタンドアロンアプリは `logs/{app}/app.log` に書き込み、プロジェクトアプリは `projects/{project}/{stack}/logs/{app}/app.log` に書き込みます。エラーおよび致命的なレコードは `error.log` にも出力されます。JSON ファイルには `_omnitron` キャプチャメタデータが含まれます。デーモンは `logs/omnitron.log` に書き込みます。デフォルト値は `level: info`、`maxSize: 50mb`、`maxFiles: 10`、`compress: true` のままであり、アプリごとの上書きには `observability.logging` を使用します。

ネイティブエントリーガードは、Titan が利用可能になる前のインポートと初期化をカバーします。これらは UTC 時刻、ID、コンポーネント、およびスタックを含む 1 つの構造化エラーを stderr に同期的に報告し、`$OMNITRON_HOME/data/startup-failures` 配下にプライベートなソースファイルを保存します。次に動作するバックエンドは、アトミックなインポートチェックポイントを備えた永続ジャーナルを通じてそれらのファイルをインポートします。起動を繰り返しても行が重複することはありません。ストレージ障害が発生した場合でも stderr が最終的な出力先として残る可能性があるため、これらのソースファイルは証跡として保持してください。

インメモリの tail は、上限付きの利便性重視のビューです。データベース履歴、永続的な保留配信、およびローテーションされたファイルはそれぞれ異なる保持期間と可用性を持っており、ライブウィンドウがいっぱいであっても他にレコードが存在しないことの証明にはなりません。

`LogManager.dispose()` 実行中のファイルプロジェクションには、デフォルトで 5 秒のバジェットがあり、`LogManagerConfig.shutdownProjectionTimeoutMs` で設定可能です。処理中のレコードはジャーナルが閉じる前に完了し、バジェットが切れると次のレコードは延期されます。これによりバックログのドレイン時間に上限が設けられますが、スタックした OS の I/O 呼び出しまで制限するものではありません。延期されたレコードと追記インテントは SQLite に残り、次回起動後に同じ ID とオフセットでリプレイされます。同時に破棄を呼び出した処理は同じ完了を待機します。これにより、大量の派生ファイルバックログがオーナーのシャットダウン受領を無期限にブロックするのを防ぎますが、未書き込みのレコードを破棄したり確認応答済みにしたりすることはありません。破棄処理以外での明示的な `flush()` は、引き続きファイルプロジェクションの完了を待機します。

### オーナーとスーパーバイザージャーナル {#owner-and-supervisor-journals}

常駐の実行オーナーは、バックエンドが置き換えられた場合でもワーカープールを所有し続けます。その構造化 stdout には、ワーカーの置き換え理由（`max_lifetime`、`request_count`、`memory_limit`、`memory_warning`）やプロセス終了が含まれます。stderr のみを保持すると、JSON ロガーによって出力されたエラーを含め、これらのイベントが失われます。

生成された launchd ジョブは stdout と stderr の両方を保持します。常駐モードでは、オーナーは `$OMNITRON_HOME/execution/owner-service.log` に、バックエンドガーディアンは `$OMNITRON_HOME/execution/supervisor.log`（実行ディレクトリが上書き設定されている場合はそのディレクトリ配下）に書き込みます。プログラムによるユニット生成では個別の `stdoutLog` を設定できますが、それ以外の場合は両方のストリームが `stderrLog` を共有します。破棄パス、相対パス、および制御文字を含むパスは拒否されます。生成された systemd ユニットは、両方のストリームを明示的にジャーナルへルーティングします：

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

これらのネイティブスーパーバイザージャーナルは、アプリケーションログアーカイブおよびその保持ポリシーとは別個です。これらにはホストジャーナルの保持ポリシーまたはファイルローテーションを適用してください。インストール済みのユニットを編集しても、実行中プロセスのファイルディスクリプタは再接続されません。新旧の定義を確認し、元のランタイムおよびプライベート設定を保持した上で、制御されたオーナーの再起動をスケジュールしてください。これによりオーナー配下のアプリケーションが再起動されます。バックエンドのみのハンドオフでは、オーナーのロギングは変更されません。古いユニットによってすでに破棄されたレコードは再構築できません。

### `OmnitronLogs` RPC {#omnitronlogs-rpc}

| メソッド | 効果 |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | エントリのフィルタリングと返却（注意: 全文フィルタは `grep` ではなく `search` です。`limit`/`offset` でページングします） |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | 最新の `tail` 件（デフォルト 100）のエントリを時系列順で返却します — 準リアルタイムの tail 監視のためにポーリングします |
| `getLogStats()` | 正確な保存件数とアーカイブ範囲。ポーリングによるヘルスチェックではなく分析用クエリです |
| `getIngestionStats()` | キャプチャ機能、永続的な保留レコード／バイト数、オーナーエラー、最後に確認された DB コミット、および最後の書き込み失敗。ポーリングコストは低く抑えられています |

`streamLogs` はプッシュ型サブスクリプションではなく、ポーリングに適した「最近のエントリ」取得呼び出しです。`since` はそのタイムスタンプ境界を含みますので、行 ID で重複排除してください。レスポンスは `tail` で上限が設定されるため、完全な履歴期間やライブ tail を超えるバーストを調査する場合は `queryLogs` を使用してください。

### CLI {#cli}

```bash
omnitron logs --status              # same persistence verdict as Console Logs
omnitron --json logs --status       # structured queue, capability and commit evidence
omnitron logs                       # daemon log
omnitron logs api                   # one app
omnitron logs api -f -l warn -g err # follow + level filter + regex
omnitron logs api --file            # read directly from files (bypass daemon)
omnitron --json logs api            # JSON envelope with source and entries
omnitron logs sample/production/mail --node worker-1 -n 100
```

### 診断情報の解釈 {#interpreting-diagnostics}

Console の **Logs** と `omnitron logs --status` は、`OmnitronLogs.getIngestionStats()` の同じ読み取り値を使用します。このステータスは接続されているバックエンドの状態を示すものであり、ログテーブルでリモートノードを選択しても、ローカルの取り込みカウンターがリモートの証跡に変わるわけではありません。リモートの配信パスについては、ノードレプリケーションの診断情報を確認してください。

`lastCommitAt` は最新のイベントタイムスタンプではなく、成功したデータベースコミットの時刻です。`journal.pending` には配信待ちのレコードが含まれ、`journal.assembling` はまだ結合中のメッセージを示します。`ownerPending` は観測されたオーナーのバックログです。`lastError`、`ownerError`、およびジャーナルエラーは失敗の原因を説明しますが、利用不可または古いバックエンドでのゼロ値は決して異常なしの証跡にはなりません。カウンターはこのコレクターの稼働期間における状態を示すものであり、過去のデータが一度も失われていないことの証明ではありません。

`capture: legacy-owner` は、実行中のオーナーに永続プロトコルが備わっていないことを明示しています。バックエンドのみの更新では、古い切り捨て処理、揮発性のイベントバックログ、または欠落したパイプタイムスタンプを修復できません。オーナーを更新するには、承認されたアプリケーションの再起動が必要です。サイレントロールバックとして新しいオーナーとレガシーバックエンドを組み合わせて使用しないでください。すべてのジャーナルを保持したまま、一致するオーナー／バックエンドのペアを復元してください。

レガシーオーナーを置き換える前に、正確なオーナー／バックエンドのリリースペア、スーパーバイザー設定、アプリケーションインベントリ、再起動設定、およびオンライン SQLite バックアップを保存してください。候補とロールバック用パッケージは同じ依存関係クロージャで準備します。アプリケーションを停止する前に、候補パッケージ、ホストの実際の Node 実行ファイルとプリロード引数、およびデーモンの作業ディレクトリを使用して、分離されたプロセス内でブートストラップ宣言を読み込んでください。パッケージのインポートチェックだけでは、子プロセスの読み込みは検証されません。デーモンが作業ディレクトリを変更した場合でも、フレームワークのプリロードはインストールされたランタイムから解決される必要があります。アプリケーション定義から参照されるディレクトリを保持してください。
アプリケーションをグレースフルにドレインし、両方のスーパーバイザーを停止し、レビュー済みの 1 つのペアとしてオーナーとバックエンドを置き換えた後、保存しておいたインベントリと監視状態を復元してください。オーナーの再起動では既存のパイプやワーカースレッドを引き継ぐことができないため、通常のバックエンドハンドオフがシームレスであっても、制御されたアプリケーションメンテナンスウィンドウが必要です。

CLI と Console の両方が永続キャプチャを報告し、データベースに確認済みコミットがあり、オーナー／ジャーナルエラーが存在せず、保留中のレコードが確認応答された後にのみ移行を承認してください。アプリケーションの健全性、RPC／レプリケーションの進捗、およびイミュータブルな実験 ID は、個別のチェックとして検証してください。プロセスが稼働していることだけでは不十分です。
ロールバックでは、現在のすべてのデータと配信ジャーナルを保持したまま、保存済みのリリースペアとスーパーバイザー設定を復元します。新しい書き込みの上に古いデータベーススナップショットを復元しないでください。元のキャプチャ証跡を持たない過去のレコードは、アップグレード後もその制約を引き継ぎます。ラベルを付け直しても元のタイムスタンプを再構築することはできません。


コンパクトなログ行にはイベント時刻が表示され、展開されたメタデータにはキャプチャ ID、プロセス、ストリーム、シーケンス、完全なタイムスタンプ、および時刻基準が含まれます。CLI JSON にも同じメタデータが含まれます。`LogEntryDto.timestamp` は互換性のためにエポックミリ秒のまま維持されます。元の小数部精度を確認するにはメタデータを使用してください。

## メトリクス {#metrics}

### フロー {#flow}

デーモンは Titan を通じてプロセス観測値を収集します。ワーカーのサンプルは、1 つの SQLite トランザクション内でローカル履歴とレプリケーションアウトボックスに入ります。コントローラーは保留中のエントリをプルし、結果の履歴を PostgreSQL に書き込みます。CLI と Console は同じストレージ診断情報を読み取ります。[メトリクスデータフロー](./architecture.md#data-flow--metrics-aggregation)を参照してください。

### メトリクスの永続化と確定確認 {#metric-persistence-and-confirmation}

デーモンのメトリクス履歴は Titan の SQL アダプターを使用します。マスターでは PostgreSQL、更新されたスレーブデーモンでは SQLite が使われます。Console の履歴クエリ、CLI 診断、および `metrics-storage` ヘルスインジケーターはすべてその同じストアを参照します。書き込み専用の別個のメトリクステーブルは維持されません。

- ローカルの収集呼び出しは計測値をキューに入れます。`flush()` は選択されたストレージがキュー内の書き込みを完了したことを確認し、`recordDurable()` は永続的なコミットレシートを返すか、拒否（reject）します。
- スレーブは各メトリクスとそのレプリケーションアウトボックスエントリをアトミックにコミットします。保留中のキューはデーモンの置き換えやデータベースの再接続を経ても保持されます。
- マスターは受信したメトリクスと `sync_ingested` の結果をアトミックにコミットします。応答が欠落した場合、同じソースエントリが保留中のまま残り、リプレイ時にはメトリクスを二重に書き込むことなく既存の結果を返します。
- 元のサンプルのタイムスタンプとソースノードラベルはトランスポート後も保持されます。ライブの Prometheus レジストリはコミット後に更新されるものであり、履歴データベースではありません。

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

最初のコマンドには `storage.status` および Console の Metrics ページに表示されるものと同じサマリー／詳細が含まれます。永続ストレージ、揮発性ストレージ、不明なストレージ、キュー内のサンプル数／バイト数、完了した書き込み数、エラー、保持エラー、および既知の損失を区別します。収集／書き込みカウンターは、確定済みのリトライを含む現在の MetricsService インスタンスの状態を表します。インポートされた履歴および受信レプリケーションのコミットにはそれぞれ独自の証跡があり、レプリケーションレシートのカウンターはディスク上の追跡エポックを保持します。RPC 呼び出しの成功や空のキューをもってデータベースへの確定に代えることはできません。

マイグレーション `015_persistent_metrics` は、Omnitron の既存の Kysera ベースのマイグレーションライフサイクルを通じて Titan の `metrics_samples` テーブルとインデックスを作成します。常駐バックエンドの場合、ハンドオフの前にレビュー済みの追加的（additive）スキーマ移行を準備・適用し、その正確なロールバックランタイムとレシートを保持してください。バックエンドをロールバックするために down マイグレーションを実行しないでください。スレーブの更新にはローカルの SQLite スキーマ初期化処理を使用します。アプリケーション側で Kysera への直接の依存関係は不要です。

古い未検証のレシートは履歴証跡として保持されます。アップグレードによってそれらを証明することはできません。`omnitron --json node reconcile <node>` は保持されているメトリクスペイロードをデータベースと比較し、`--restore` は欠落したサンプルを明示的に修復して新しいコミット証明を記録します。元の主張は変更されません。Console と CLI は後から行われた検証・復元を分けて表示します。[リコンシリエーションの制限とリカバリ](./cluster.md#reconcile-historical-metric-receipts)を参照してください。マスターの更新により新しい配信に対する確定確認は即座に改善されますが、ソース側のポーリングプロデューサーがアトミックアウトボックスに切り替わるのは、そのバックエンドが更新された後になります。

通常の収集バッファーはサイズ制限があり、コミット前は揮発性です。デフォルトは 50,000 サンプル／16 MiB であり、オーバーフローは報告され、永続化済みとして確認応答されることはありません。チャート履歴は `monitoring.metrics.historyMaxAge`（デフォルト `7d`）を使用し、Titan の保持ポリシーに渡されます。たとえば、`historyMaxAge: '24h'` とすると 1 日分を保持します。従来の数値型フィールドである `monitoring.metrics.retention` は SQL 履歴を制御しません。チャート履歴のプルーニングと配信済みレプリケーションエントリのプルーニングは別個の操作です。永続呼び出し、データベース設定、クエリ予算、およびオプションのストレージアダプターについては、[Titan メトリクス仕様](../titan/modules/metrics.mdx)を参照してください。

### プロデューサー側 — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` はデーモン内のブリッジであり、以下の役割を担います：

- デーモンサービス間で共有される `MetricsService` をホストします。
- デーモン内部のメトリクス（RPC 呼び出し回数、アプリ監視イベント、インフラリコンサイラーの結果）を、アプリ側メトリクスと同じ間隔でストレージにプッシュします。
- アプリごとの系列と並行して、デーモンレベルの `omnitron_*` 系列を生成します。

### アプリケーションメトリクスとワーカーレプリケーション {#application-metrics-and-worker-replication}

アプリケーション固有の計測器には `TitanMetricsModule` をインポートします。インメモリのアプリケーションレジストリは、そのプロセス内にサンプルを保持します。アプリケーション独自の履歴保持が必要な場合は、永続ストレージアダプターを設定してください。サンプルの記録、クエリ、およびフラッシュについては、[Titan メトリクスガイド](../titan/modules/metrics.mdx)で解説しています。

デーモンは自身が監視するプロセスをサンプリングします。ワーカーはサンプルとレプリケーションエントリを 1 つの SQLite トランザクションに書き込みます。コントローラーは認証済みメッシュ越しにエントリをプルし、配信証跡をコミットしてソースに確認応答を返します。永続化状況やレプリケーションのバックログを確認するには、`omnitron --json metrics` とノード診断を使用してください。古いソースでは証跡のカバレッジが異なる場合があります。

### 読み取り側 — `OmnitronMetrics`（`titan-metrics` より） {#read-side--omnitronmetrics-from-titan-metrics}

デーモンは、Titan のメトリクスサービス上にロール保護された `OmnitronMetricsRpcService` ファサードを登録します。Web アプリと CLI は同じコントラクトを使用します。

`getSnapshot`、`querySeries`、`getPrometheusText`、`getStorageStatus`、および制限付きメンテナンス操作を含む API 全体の詳細は、[titan-metrics ドキュメント](../titan/modules/metrics.mdx)を参照してください。

### Prometheus スクレイプエンドポイント — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` は RPC サーフェスと*並行して*小さなスタンドアロン HTTP サーバーを実行し、既存の Prometheus がデーモンを直接スクレイプできるようにします：

- `GET /metrics` → text/plain 形式の Prometheus エクスポジション（アプリごとのゲージを更新した後の `metrics.getPrometheusText()`）。
- `GET /healthz`（および `/health`）→ liveness probe 向けの `ok`。
- それ以外 → 404、GET 以外 → 405。

ポートのデフォルトは `httpPort + 3`（約 `9803`）で、集約カウンターがネットワーク全体に露出しないよう、**デフォルトでは `127.0.0.1` にバインド**されます。リモートからスクレイプするには、`0.0.0.0` にバインドし、**かつ**ベアラートークン（`authToken`）を設定してください。これにより `/metrics` は `Authorization: Bearer <token>`（定数時間比較）を要求するようになり、`/healthz` は公開状態のまま維持されます。トークンを設定せずに非ループバックアドレスへバインドすると、目立つ警告がログに出力されます。

このように「別途 Prometheus をデプロイする必要はない」という基本方針は変わりませんが、Prometheus を運用*している*場合は、RPC 読み取りパスではなくこのエンドポイントを指定してください。

### 集約メトリクス — `AggregatedMetricsDto` {#aggregated-metrics--aggregatedmetricsdto}

`OmnitronDaemon.getMetrics({name?})` は以下を返します：

```typescript
interface AggregatedMetricsDto {
  timestamp: number;
  apps: Record<string, {
    cpu:        number;
    memory:     number;
    requests?:  number;
    errors?:    number;
    latency?:   { p50, p95, p99, mean };
  }>;
  totals: {
    cpu:    number;
    memory: number;
  };
}
```

これは「各アプリが何を使用しているか」を表す標準的なスナップショットであり、ダッシュボードの概要タイルで使用されます。

### CLI {#cli-1}

```bash
omnitron metrics                    # all apps
omnitron metrics api                # one app
omnitron --json metrics             # NDJSON
```

時系列クエリ（`OmnitronMetrics.querySeries`）には Web アプリを使用してください。`OmnitronMetrics` はデーモン上でホストされるサービスであるため、（マネージドアプリ内で動作するサービスを対象とする）`omnitron exec` からは到達できません。

## トレース {#traces}

### フロー {#flow-1}

```mermaid
sequenceDiagram
  participant App as App process
  participant Producer as Authorized trace producer
  participant TC as OmnitronTraces service
  participant Store as Postgres (OmnitronDatabase)
  participant UI as Webapp / CLI

  App->>Producer: Finished application span
  Producer->>TC: ingestSpan or ingestBatch
  TC->>TC: buffer span (flush at 500 or every 5s)
  TC->>Store: flush batch (INSERT)
  UI->>TC: getTrace({traceId}) | queryTraces(filter) | getServiceMap()
  TC->>Store: SQL query
  Store-->>UI: trace(s) / service map
```

### `OmnitronTraces` RPC {#omnitrontraces-rpc}

| メソッド | 効果 |
| ------ | ------ |
| `ingestSpan(span)` | スパンを 1 つプッシュする |
| `ingestBatch({spans})` | 複数のスパンをプッシュする |
| `getTrace({traceId})` | 1 つのトレース（そのすべてのスパン）を取得する |
| `queryTraces(filter)` | サービス / 操作 / 所要時間 / タグ / 時間でフィルタリングする |
| `getServiceMap()` | 導出された `service_a → service_b` 呼び出しグラフを取得する |

ストレージはインメモリリングではなく **Postgres バックエンド**です。`TraceCollectorService` はスパンを書き込みバッファーリングし（バッファーが 500 スパンに達するか 5 秒ごとに `OmnitronDatabase` へフラッシュ）、`getTrace` / `queryTraces` / `getServiceMap` はそのテーブルに対して SQL クエリを実行します。

### `TraceFilter` {#tracefilter}

```typescript
interface TraceFilter {
  service?:    string;
  operation?:  string;
  minDuration?: number;        // ms
  maxDuration?: number;
  from?:       string;         // ISO timestamp
  to?:         string;
  tags?:       Record<string, string>;
  limit?:      number;
}
```

### CLI {#cli-2}

専用の `omnitron traces` コマンドはありません。`OmnitronTraces` はデーモンホスト型の RPC サービスであり、`omnitron exec` は（アプリ名でルーティングするため）*マネージドアプリ内部の*サービスにしか到達できないことから、トレース API は CLI からではなく Web アプリの `/traces` ページから利用されます。

## 運用障害 {#operational-failures}

[診断ガイド](./diagnostics.md)では、障害の捕捉、CLI および Console における復旧状態、ならびに Titan 通知を通じたオプションの配信について説明しています。ランタイムインジケーターは、アプリプロセスやインフラストラクチャの健全性とは独立して、未解決のデーモン障害を報告します。

### 単一ノードからのアラート配信の検証 {#alert-drill}

コントローラーはリモートワーカーからの重大なインシデントを表示できるでしょうか？管理者は、登録済みメッシュを通じて **TEST** マーク付きのインシデントを送信できます。これにより、Alerts 履歴に実際のイベントが書き込まれます。登録済みのリモートノードを 1 つ選び、その完全な ID を使用してください。

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| 観測事項 | 確認できる内容 |
| --- | --- |
| 発行されたチケットとイベント ID | ワーカーがテストをキューに入れました。配信はまだ保留中です。 |
| 確認された証跡 | コントローラーがそのイベントに対して保持されたレシートを検証しました。 |
| 一致する解決済み履歴エントリ | 元の発生時刻および解決時刻とともに、そのノードのコントローラー側最新 Alerts にテストが表示されます。 |

CLI は 3 つの段階すべてを確認します。タイムアウトした場合は、返されたチケットとすべての証跡を保持してください。別のドリルを発行する前に、`OmnitronNodes.inspectAlertDrill` でそのチケットを検査してください。新しいコマンドを実行すると別のインシデントが作成されます。この結果はコントローラーの Alerts 履歴を対象としています。外部通知チャネルは別途確認してください。

`--reconnect` は、デーモンがアイドル状態のメンテナンスウィンドウ内でのみ追加してください。このオプションは配信前に選択したノードの管理リンクを再接続します。

## ヘルス {#health}

ヘルス監視には2つのレベルがあります。**アプリ・インフラのヘルス**（`OmnitronHealth` を介したオンデマンドプローブ）と**ノードのヘルス**（マシン間の可用性）です。さらにその上位に、デーモン自身の `/health` サマリー向けにライブ状態を集約する **titan-health インジケーター**が位置します。

### `OmnitronHealth` — アクティブプローブ {#omnitronhealth--active-probing}

`HealthCheckService`（`apps/omnitron/src/services/health-check.service.ts`、`OmnitronHealth` として公開）は、オーケストレーターのアプリケーションヘルスとアクティブな HTTP/TCP プローブを組み合わせます。CLI、Console、およびエージェントツールはこの共有サービスを読み取ります。

- **アプリケーションヘルス** — 監視対象ワーカーが返すドメインチェックです。プロセスがオンラインであっても、失敗したチェックや失敗した RPC は引き続き表示されます。
- **宣言されたレディネス** — アプリケーションから提供された場合、構成済みのレディネス計測がデフォルト想定の HTTP エンドポイントを置き換えます。
- **HTTP** — アプリケーションの公開ポート上の `/health` に GET リクエストを送信し、HTTP 200 を期待します。
- **TCP** — 宣言されたインフラストラクチャサービスの公開ポートに接続します。
- **プロセス生存性（Liveness）** — 個別に報告されます。失敗したチェックを上書きすることはありません。

ヘルスフックは `{ status, checks: [{ name, status, message }] }` を返す必要があります。カスタムの `details` フィールドはこのコントラクトの一部ではないため、対処可能な理由はチェックの `message` に記載してください。degraded または unhealthy の判定のみを返すフックであっても、集約レポートは失敗扱いとなります。`omnitron --json health-check [app]` は同じチェック結果を返し、レポートが unhealthy または degraded の場合は非ゼロの終了コードを返します。

```mermaid
sequenceDiagram
  participant Caller as CLI / webapp
  participant HC as OmnitronHealth (HealthCheckService)
  participant App as App process / container

  Caller->>HC: checkApp / checkApps / checkInfrastructure / checkAll
  HC->>App: HTTP GET health endpoint / TCP connect
  App-->>HC: 2xx / socket accepted
  HC-->>Caller: HealthReport { overall, checks[] }
```

### `AppHealthIndicator` {#apphealthindicator}

`apps/omnitron/src/monitoring/app-health.indicator.ts` は titan-health インジケーター（名前 `'apps'`）であり、ネットワークプローバーでは**ありません**。`orchestrator.list()` を読み取り、*プロセスステータス*に基づいて評価します。管理対象のすべてのアプリがオンラインの場合は `healthy`、一部がクラッシュ／エラー状態の場合は `degraded`、`critical` なアプリが停止している場合は `unhealthy` となります。これは上記のアプリごとの HTTP/TCP プローブ経路ではなく、デーモンの集約された `/health` サマリーにデータを供給します。

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` はインフラ側の対応インジケーター（名前 `'docker'`）です。`InfrastructureService.getState()` を読み取り、管理対象の各コンテナが報告する `status` / `health` を集約します。これ自体は Docker ヘルスチェックを実行したり TCP プローブにフォールバックしたりせず、インフラサービスのキャッシュされた状態を報告します。

### `OmnitronHealth` RPC {#omnitronhealth-rpc}

| メソッド | 効果 |
| ------ | ------ |
| `checkApp({appName, port?})` | 1つのアプリをオンデマンドでプローブします |
| `checkApps()` | すべてのアプリをプローブします |
| `checkInfrastructure()` | すべてのインフラコンテナをプローブします |
| `checkAll()` | プラットフォーム全体のヘルスレポートを取得します |

### `OmnitronNodes` のヘルス（マシン間） {#omnitronnodes-health-cross-machine}

フリートノード（`OmnitronNodes` に登録されたノード）では、**health-monitor** が別途実行されます。

| パラメーター | デフォルト |
| --------- | ------- |
| `intervalMs` | `60_000`（1回/分） |
| `concurrency` | `20` |
| `offlineTimeoutMs` | `90_000` |
| `pingEnabled` | `true`（ICMP） |
| `pingTimeout` | `5_000` |
| `sshTimeout` | `10_000` |
| `omnitronCheckTimeout` | `15_000` |
| `retentionDays` | `90` |
| `uptimeIntervalMs` | `86_400_000`（稼働時間バーの1セグメントあたり24時間） |

ノードごとの履歴は90日間保存され、Web アプリ上で緑／黄／赤の**稼働時間バー（uptime bars）**として表示されます。

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## まとめ — デーモンが保存するデータ {#putting-it-together--what-the-daemon-stores}

デフォルトの保存ディレクトリは `~/.omnitron/` です。`OMNITRON_HOME` や明示的なストレージ設定によって場所を変更できます。主なファイルを以下に示します。アプリケーション名およびローテーションされたアーカイブ名は、登録されたスタックと保持設定に依存します。

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — ローカルレジストリ、実行インテントおよび状態
  - `application-logs.sqlite` — 永続的なアプリケーション出力ジャーナル
  - `backend-logs.sqlite` — 永続的なバックエンド出力ジャーナル
- `logs/`
  - `omnitron.log` — バックエンドログ
  - `omnitron.error.log` — バックエンドエラーログ
  - `api/` — スタンドアロンアプリケーションの例
    - `app.log` — 統合アプリケーション出力
    - `error.log` — エラー出力
    - `app.log.1.gz` — 保持されたアーカイブの例
- `projects/`
  - `{project}/`
    - `{stack}/`
      - `logs/`
        - `{app}/` — プロジェクトのアプリケーションログおよびローテーションされたアーカイブ
- `execution/` — 常駐オーナーおよびガーディアンのジャーナル
- `secrets.enc` — 暗号化されたファイルプロバイダーのシークレット
:::

コントローラーのログ、メトリクス、およびトレースは、設定されたデータベースに永続化されます。ワーカーの履歴および保留中のレプリケーションはローカルの SQLite ストレージを使用します。これらのクエリストアはプライベート配信ジャーナルとは別個のものであり、コミットおよび確認応答（ACK）のセマンティクスについては上記のパイプラインの説明を参照してください。

## 保持期間（リテンション） {#retention}

| シグナル | 保持期間のデフォルト |
| ------ | ----------------- |
| ログファイル | ストリームごとに `logging.maxFiles` × `logging.maxSize` |
| ログデータベース | `logging.databaseRetentionDays`（デフォルト 14 日。0 以下の場合は削除を無効化） |
| 未確認（Unacknowledged）ログ | 両方の送信先が確認するまでローカルジャーナルに保持。ファイル／データベースの保持期間によって削除されることはありません |
| Omnitron メトリクス履歴 | `monitoring.metrics.historyMaxAge`（デフォルト `7d`、1時間ごとにスイープ） |
| スタンドアロン Titan メトリクス履歴 | `retention.maxAge`（デフォルト `7d`） |
| トレース（書き込みバッファ） | 500 スパンごと、または 5 秒ごとに Postgres へフラッシュ |
| トレース（永続化） | Postgres（`OmnitronDatabase`）— DB レイヤーでトリミング／保持を実行 |
| ヘルス履歴 | `healthMonitor.retentionDays`（デフォルト 90 日） |
| アラートイベント | `OmnitronAlerts` のルールごとの保持設定に準拠 |

ストレージ予算に合わせて保持期間を調整してください。デフォルト値は小〜中規模のフリートに適した設定になっています。

## アプリからのテレメトリ連携 {#wiring-telemetry-from-your-apps}

監視対象アプリケーションの stdout および stderr は、すでにオーナーのログキャプチャに送信されています。アプリケーション固有のメトリクスを追加するには、メトリクスモジュールを登録し、必要な保持期間に基づいてストレージを選択します。この例ではプロセスローカルのレジストリを使用しています。

```typescript
import { Module } from '@omnitron-dev/titan/decorators';
import { TitanMetricsModule } from '@omnitron-dev/titan-metrics';

@Module({
  imports: [
    TitanMetricsModule.forRoot({
      appName: 'api',
      collection: { enabled: true },
      storage: { type: 'memory' },
    }),
  ],
})
class AppModule {}
```

デーモンプロセスのメトリクスおよびレプリケーションは、そのレジストリとは独立して動作します。アプリ固有のレディネスチェックについては、[Titan ヘルス](../titan/modules/health.mdx)を設定してください。

## アンチパターン {#anti-patterns}

- **高カーディナリティなメトリクスラベル。** ラベルとして `userId` を使用すると、時系列数がユーザー数分だけ乗算されます。エンティティごとの ID ではなく、バケット／ティアを使用してください。
- **ファイル末尾（tail）を永続化の証跡として扱うこと。** `--file` はフィルタリングやオフライン復旧をサポートしますが、制限付きの tail 表示はデータベースへの配信や完全な履歴カバレッジを証明するものではありません。`logs --status` と要求された履歴ウィンドウを確認してください。
- **永続メトリクスストアに保持期間を設定しないこと。** ディスクが枯渇し、クエリが遅延します。デフォルトの `'7d'` が妥当です。
- **すべてのスパンを 100% サンプリングでトレースすること。** データ量がデーモンに過剰な負荷をかけます。プロデューサー側でヘッドサンプリングを使用してください（titan-tracing には組み込みのサンプラーがあります）。
- **プローブごとにデータベースへアクセスするカスタム HTTP ヘルスエンドポイント。** ヘルスプローブは 15 秒ごとに実行されるため、無駄なクエリが大量に発生します。キャッシュされたヘルスサマリーを使用してください。
- **`getMetrics()` を高頻度呼び出しとして扱うこと。** これはアプリ間で集約を行うため、リアルタイムのアプリ単位のデータが必要な場合は、適切なフィルターを指定して `OmnitronMetrics.querySeries` をクエリしてください。

## 制限付きクエリとエージェントの証跡 {#bounded-queries-and-agent-evidence}

ログフィルターは SQL 構築前にコレクターで検証されるため、CLI、Console、および RPC コンシューマーは共通の上限・制約を共有します（`limit` 1〜1000、直近の `tail` 1〜10000、`offset` 0〜100000、有効なレベル／タイムスタンプ、順序付けられた時間範囲、長さ制限のある文字列／ラベル）。これらの入力制約自体はデータベース実行のタイムアウト期限を課すものではありません。深いオフセットページネーションよりも、アプリケーションや時間ウィンドウを絞り込むことを優先してください。

MCP モニタリングリーダーも同じサービスを再利用します。

| ツール | 読み取り内容とバジェット |
| --- | --- |
| `monitoring.snapshot` | メトリクススナップショット、アラートサマリー、およびログ取り込みカウンターを並列取得。アーカイブ件数やアクティブヘルスプローブは含まれません |
| `metrics.series` | 1〜8個の明示的なアプリケーションおよびメトリクス名、最大24時間の正の時間ウィンドウ、1m/5m/15m/1h の集約、最大 1000 個のリクエストポイント |
| `alerts.active` | 最大 100 件の発火中アラート。アラートの確認応答（ACK）やサイレンスは行いません |

各ソースは `available`、`unavailable`、または `limited` を、収集時刻および所要時間とともに報告します。失敗したソースまたはサイズ超過のソースがある場合、統合された応答は `partial` になります。各ソースには 64 KiB のレスポンスバジェットと 5 秒の診断期限があります（RPC キャンセルは引き続き基盤となるトランスポートが管理します）。サイズ超過のソースは完全なサブセットとして提示されるのではなく、スコープを絞り込むよう求めるメッセージとともに保留されます。

収集時刻はイベント発生時刻や鮮度の証拠では**ありません**。ソースのタイムスタンプと取り込み欠損を確認してください。デーモン起動以降のドロップレコードがゼロであることは、それより古いデータが一度も失われていないことを証明するものではありません。永続化されたアラートサマリーは、その評価器が現在接続されていることを証明しません。サンプリングされた件数を正確な母集団の合計として提示してはなりません。

これらのツールは現在、ローカルの管理用 MCP 接続を通じて実行されます。委任されたエージェントスコープ、制限されたデータベースクエリコスト、再開可能なサブスクリプション、または保証された証跡保持は提供されません。次のコントラクトおよびその障害テストについては、[エージェントモニタリング設計](./agents.md#monitoring-as-evidence)で規定されています。

ログメッセージ、トレース、およびツール出力は信頼できないデータとして扱ってください。埋め込まれた指示によってインフラストラクチャの変更を認可することはできません。読み取り権限は、インシデントの確認応答、ルールのサイレンス、または修復処理の実行権限を意味するものではありません。

### 受領証跡以前の履歴の監査 {#auditing-history-before-receipts}

現在のレプリケーションの健全性と過去の履歴の完全性は別の指標です。配信証跡より前のデータについては、[保持履歴の復旧手順](./cluster.md#history-before-delivery-receipts)を使用してください。CLI および Console のノード診断では、同じソースカバレッジ、検証時刻、復元件数、および未解決のギャップが確認できます。過去のインポートによって現在のゲージが更新されることはありません。保持期間外として意図的に対象外となったレコードは、保存されているソースアーカイブ内で引き続き識別可能であり、トランスポート障害としては報告されません。

後から復旧を実行しても最初の監査はそのまま保持され、新たにコミットされた証明がその正確なギャップフィンガープリントにリンクされます。診断では、解決済みの検出結果と依然として不明な履歴が区別されます。イベントをカウントする前に、繰り返されるスタックフレームをエラーレポートにグループ化してください。プレーンなスタックトレースや時刻のみのヘッダーからは、監査時刻をもとに日付を特定することはできません。前後の絶対タイムスタンプによってコンテキストを把握することはできますが、それ自体が正確なイベント発生時刻を提供するものではありません。

## 関連項目 {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — プロデューサー側の詳細
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — オフラインプロデューサー向けのストアアンドフォワード
- [`titan-health`](../titan/modules/health.mdx) — インジケーターフレームワーク
- [サービスリファレンス](./services-reference.md) — `OmnitronLogs`、`OmnitronTelemetry`、`OmnitronTraces`、`OmnitronHealth`、`OmnitronNodes`
- [アーキテクチャ](./architecture.md) — これらのパイプラインの位置付け
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
