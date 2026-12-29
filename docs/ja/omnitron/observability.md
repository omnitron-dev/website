---
sidebar_position: 10
id: "ja/omnitron/observability"
slug: "/ja/docs/omnitron/observability"
title: "オブザーバビリティ"
description: "ログ、メトリクス、トレース、およびヘルス情報が Omnitron 内をどのように流れるかを解説します。"
locale: "ja"
canonicalId: "omnitron/observability"
canonicalSha256: "6bce9a59e6581179"
---

# オブザーバビリティ {#observability}

管理対象のアプリケーションは、Titan および Omnitron を通じてログ、メトリクス、トレース、およびヘルスシグナルを出力できます。利用可能なシグナルは、アプリケーションモジュール、計装（インストルメンテーション）、および構成されたストレージに依存します。デーモンが稼働しているからといって、すべての計装が有効になっているとは限りません。基本構成では、Prometheus、Loki、Tempo を別途デプロイする必要はありません。

このページでは、これらのパイプラインをエンドツーエンドで説明します。問題が発生した際に、どの設定を調整し、どのストレージを確認すればよいかを把握できるようにすることが目的です。

`apps/omnitron/src/{observability,monitoring,services}/` に基づいて検証済みです。

## 4つのパイプライン {#the-four-pipelines}

| シグナル | オーナー | ストレージ | 公開インターフェース |
| ------ | ----- | ------- | -------- |
| **ログ** | Titan PM キャプチャ + `LogManager` + `LogCollectorService` | プライベート SQLite 配信ジャーナル、アプリ別ファイル、PostgreSQL/SQLite `logs` | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **メトリクス** | `MetricsBridge`、Titan ストレージおよび `OmnitronSync` | コントローラー上の PostgreSQL、ワーカー上の SQLite 履歴およびアウトボックス | CLI と Console から `OmnitronMetrics` をクエリ |
| **トレース** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`)、書き込みバッファリングあり | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **ヘルス** | `OmnitronHealth` (アプリ/インフラプローブ) + `OmnitronNodes` ヘルスモニター (フリート) | state-store / ノード履歴内のローリングウィンドウ | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

## ログ {#logs}

### キャプチャ、永続化、およびリプレイ {#capture-persistence-and-replay}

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

Titan PM は、プールによって置き換えられるワーカーを含め、レディネス（準備完了）前段階で出力キャプチャを組み込みます。1つの UTF-8 リーダーが、プロセスのスポーンから EOF まで各パイプを処理します。初期化に失敗した場合でも、出力がストレージに到達するために `WorkerHandle` が存在している必要はありません。異なるプロセスインスタンスからの stdout と stderr は個別に組み立てられます。同一の正規化されたレコードが、ファイル、データベース、およびレプリケーションのすべてに供給されます。

ローカルの配信ファイルは、設定された Omnitron ストレージディレクトリ配下の `data/application-logs.sqlite` および `data/backend-logs.sqlite` です。これらは `synchronous=FULL` とプライベート権限を設定した SQLite WAL を使用します。保留中のメッセージおよび確定済みレコードは、プロセスの置き換え後も保持されます。未確認のログに対して古い順の削除（eviction）は適用されません。リカバリ処理では、単なる PID だけでなく、ライターのホスト起動およびプロセス開始の識別子を確認します。リカバリは未完了のレコードを定期的に再チェックするため、ハンドオフ後に以前のバックエンドが停止しても、次の再起動までレコードが取り残されることはありません。元のライターの生存期間を検証できない場合、それらのバイト列は明示的な診断情報とともに保留状態のままとなり、ライターがまだ組み立て中である可能性がある間に確定されることはありません。macOS では、すべてのプロセスリーダーがブートセッション UUID と UTC で明示的に取得された生成タイムスタンプを使用します。レガシーのタイムスタンプにはタイムゾーンが保持されていませんでした。そのため、表現形式の変化やレガシーと UTC が混在する識別子だけでは、ライターが終了した証明にはなりません。ネイティブプロセスとしての終了、またはホストの再起動が明確に観測されるまで、未完了のバイト列は保留のまま維持されます。キャプチャがジャーナルに書き込めない場合、パイプは一時停止され、同じフレームがリトライされます。ストレージの空き容量を監視してください。バックプレッシャーにより、満杯のパイプに書き込みを続けるアプリケーションが最終的にブロックされる可能性があります。

データベースの応答は、包含するトランザクションがコミットされた後にのみ確認応答されます。PostgreSQL での確定には、`synchronous_commit=on`、`fsync=on`、`full_page_writes=on`、および WAL に記録される `logs` テーブルが必要です。永続化された SQLite では、`FULL` または `EXTRA` を指定した WAL、あるいは `EXTRA` を指定したディスクロールバックジャーナルが必要です。スレーブのローカル行とレプリケーションアウトボックスは1つのトランザクションを共有します。リトライ時も元の ID が保持され、既存の ID で内容が競合する場合は保持・報告され、上書きされることはありません。

データベースおよびアウトボックスの障害には、空のメッセージを持つ `AggregateError` の根本的な接続障害を含め、Titan のサイズ制限付き診断フォーマッターが使用されます。一般的な認証情報の形式は墨消し（リダクション）されます。確定に失敗すると現在のドレイン処理は拒否され、後でリトライできるよう同じレコードが保持されます。オーナーの確認応答中やシャットダウン中に即座にループすることはありません。CLI の取り込みステータスと Console は同じ読み取りデータを使用し、取り込み、ローカルジャーナル、およびオーナージャーナルの障害を個別に表示します。古いバックエンドから空のエラーが報告された場合も障害として扱われ、詳細が利用できない旨の明示的な通知が表示されます。

ファイルへのプロジェクション（書き出し）には独自の確認応答があります。追記する前に、ジャーナルはファイルの識別子と元のオフセットを記録します。クラッシュ後は、一致する完全なバイト列が一度だけ受け入れられ、部分的な追記であることが確認された場合はそのオフセットからリプレイされます。無関係なバイト列や置き換えられたバイト列は診断エラーとなり、そのまま変更されずに残ります。ローテーションと圧縮は追記処理と直列化されます。ファイル保持（リテンション）では `maxSize`/`maxFiles` に従って確認済みの過去アーカイブが削除される場合がありますが、保留中の配信レコードが削除されることはありません。

### 時刻と複数行メッセージ {#time-and-multiline-messages}

- 構造化メッセージは、指定されたタイムスタンプをそのまま保持します。PostgreSQL はマイクロ秒単位で保存し、元のタイムスタンプもキャプチャメタデータ内に保持されます。順序付けのために端数の秒を捏造することはありません。キャプチャシーケンスおよび安定した ID は、イベント時刻とは分離されています。
- 非構造化メッセージには、親プロセスがパイプから最初に読み取った時刻が付与されます。これはキャプチャ時刻であり、子プロセスがそのテキストを生成した時刻の証明ではありません。レコードの詳細情報では、`reported`、`captured`、`inferred`、またはレガシーの `observed` のいずれの時刻であるかが識別されます。
- JSON 行は明示的な境界を定義します。インデントされた継続行や連続する非構造化 stderr は、次の構造化境界または 100 ms のアイドル時間に達するまで、プロセスおよびストリームごとに組み立てられます。任意のプレーンテキスト出力には汎用的なメッセージ境界プロトコルが存在しないため、アプリケーション定義の正確な境界が必要な場合は改行区切りの構造化 JSON を使用してください。
- 保留中の複数行レコードは、受け入れ済みと見なされる前にジャーナルに記録されます。オーナーが中断された場合でも、それらのバイト列は復元可能な状態で残ります。256 KiB を超える物理行はリンクされたフラグメントを使用し、サイズ超過の複数行レコードは継続参照を保持します。フラグメント境界は明示的なメタデータであり、テキストが破棄されることはありません。
- 時刻のみの整形済みヘッダーには日付の推論が必要です。日付のない過去の出力は不確定なままとなり、この実装では古いファイルに対して遡及的にタイムスタンプを作り出すことはしません。

### ファイルと起動時の障害 {#files-and-startup-failures}

スタンドアロンアプリは `logs/{app}/app.log` に書き込み、プロジェクトアプリは `projects/{project}/{stack}/logs/{app}/app.log` に書き込みます。error および fatal レコードは `error.log` にも書き込まれます。JSON ファイルには `_omnitron` キャプチャメタデータが含まれます。デーモンは `logs/omnitron.log` に書き込みます。デフォルト設定は `level: info`、`maxSize: 50mb`、`maxFiles: 10`、`compress: true` であり、アプリごとの上書きには `observability.logging` を使用します。

ネイティブエントリーガードは、Titan が利用可能になる前のインポートおよび初期化をカバーします。これらは UTC 時刻、ID、コンポーネント、およびスタックを含む1つの構造化障害を stderr へ同期的に報告し、`$OMNITRON_HOME/data/startup-failures` 配下にプライベートなソースファイルを保存します。次に正常に起動したバックエンドが、アトミックなインポートチェックポイントとともに永続ジャーナル経由でそれらのファイルを取り込みます。起動を繰り返しても行が重複することはありません。これらのソースファイルは証跡として保持してください。ストレージ障害が発生した場合でも、stderr が最終的に利用可能な出力先として機能します。

インメモリのテイル表示は、件数が制限された利便性のためのビューです。データベース履歴、永続的な保留中配信、およびローテーション済みファイルにはそれぞれ異なる保持期間と可用性があるため、ライブウィンドウがいっぱいであっても他のレコードが存在しないという証拠にはなりません。

`LogManager.dispose()` 実行中のファイルプロジェクションにはデフォルトで5秒のタイムバジェットがあり、`LogManagerConfig.shutdownProjectionTimeoutMs` で設定可能です。処理中のレコードはジャーナルが閉じる前に完了し、バジェットが切れた場合は次のレコードが延期されます。これはバックログのドレイン処理に上限を設けるものであり、スタックした OS の I/O 呼び出しを制限するものではありません。延期されたレコードと追記インテントは SQLite に残り、次回の起動後に同じ ID とオフセットでリプレイされます。同時に破棄処理を呼び出した呼び出し元は、同じ完了を待機します。これにより、大量の派生ファイルバックログによってオーナーのシャットダウン確認が際限なく保留されるのを防ぎつつ、未書き込みのレコードが破棄されたり確認応答されたりすることはありません。破棄処理以外での明示的な `flush()` は、引き続きファイルプロジェクションの完了を待機します。

### オーナーとスーパーバイザーのジャーナル {#owner-and-supervisor-journals}

常駐実行オーナーは、バックエンドが置き換えられた場合でもワーカープールを所有します。その構造化された stdout には、ワーカーの置換理由（`max_lifetime`、`request_count`、`memory_limit`、`memory_warning`）およびプロセス終了が含まれます。stderr のみを保持すると、JSON ロガーが出力したエラーを含め、これらのイベントが失われます。

生成された launchd ジョブは stdout と stderr の両方を保持します。常駐モードでは、オーナーは `$OMNITRON_HOME/execution/owner-service.log` に、バックエンドガーディアンは `$OMNITRON_HOME/execution/supervisor.log` にそれぞれ書き込みます（上書き設定されている場合は、構成された execution ディレクトリ配下になります）。プログラムによるユニット生成では個別の `stdoutLog` を設定できますが、設定されない場合は両方のストリームが `stderrLog` を共有します。破棄パス、相対パス、および制御文字を含むパスは拒否されます。生成された systemd ユニットは、両方のストリームを明示的にジャーナルへルーティングします。

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

これらのネイティブなスーパーバイザージャーナルは、アプリケーションログアーカイブおよびその保持ポリシーとは別個に管理されます。これらにはホストのジャーナル保持設定またはファイルローテーションを適用してください。インストール済みのユニットを編集しても、実行中プロセスのファイル記述子は再接続されません。新旧の定義を確認し、元のランタイムおよびプライベート構成を保持したうえで、制御されたオーナー再起動をスケジュールしてください。これにより、オーナーのアプリケーションが再起動されます。バックエンドのみのハンドオフでは、オーナーのロギングは変更されません。古いユニットによってすでに破棄されたレコードは再構築できません。

### `OmnitronLogs` RPC {#omnitronlogs-rpc}

| メソッド | 効果 |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | エントリをフィルタリングして返します（注：全文検索フィルターは `grep` ではなく `search` です。`limit`/`offset` でページングします） |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | 直近の `tail` 件（デフォルト 100 件）のエントリを時系列順で返します — ほぼリアルタイムのテイリングのためにポーリングします |
| `getLogStats()` | 正確な保存件数とアーカイブ範囲を取得します。ポーリング用のヘルスチェックではなく分析用クエリです |
| `getIngestionStats()` | キャプチャ機能、永続化待ちのレコード数/バイト数、オーナーエラー、最後に確認された DB コミット、最後の書き込み失敗を取得します。ポーリングの負荷が低い操作です |

`streamLogs` はプッシュ型サブスクリプションではなく、ポーリングに適した「最近のエントリ」取得呼び出しです。`since` は指定したタイムスタンプ境界を含みますので、行 ID で重複排除を行ってください。レスポンスは `tail` で上限が制限されるため、完全な過去の時間範囲やライブテイルを超えるバーストを調査する場合は `queryLogs` を使用してください。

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

### 診断結果の解釈 {#interpreting-diagnostics}

Console の **Logs** と `omnitron logs --status` は、どちらも `OmnitronLogs.getIngestionStats()` の同じ読み取り結果を使用します。ローカル起動時の stdout/stderr ファイルも `OmnitronLogs.readLocalLaunchLogs(...)` を通じて読み取ることができます。このステータスは接続先のバックエンドを説明するものであり、ログテーブルでリモートノードを選択してもローカルの取り込みカウンターがリモートの証跡に変わるわけではありません。リモートの配信パスについては、ノードレプリケーションの診断情報を確認してください。

`lastCommitAt` はデータベースコミットが成功した時刻であり、最新イベントのタイムスタンプではありません。`journal.pending` には配信待ちのレコードが含まれ、`journal.assembling` はまだ結合処理中のメッセージを示します。`ownerPending` は観測されたオーナーのバックログです。`lastError`、`ownerError`、およびジャーナルエラーは障害の原因を説明します。利用不可または古いバックエンドにおけるゼロ値は、決して正常性の証跡の代わりにはなりません。カウンターはこのコレクターの稼働期間中の状態を表すものであり、過去のデータが一度も失われていないことを証明するものではありません。

`capture: legacy-owner` は、実行中のオーナーに永続化プロトコルが欠如していることを明確に示しています。バックエンドのみの更新では、その古い切り詰め処理、揮発性のイベントバックログ、またはパイプタイムスタンプの欠落を修復できません。オーナーを更新するには、承認されたアプリケーションの再起動が必要です。サイレントロールバックとして新しいオーナーとレガシーバックエンドを組み合わせて使用しないでください。すべてのジャーナルを保持したまま、一致するオーナーとバックエンドのペアを復元してください。

レガシーオーナーを置き換える前に、正確なオーナー/バックエンドのリリースペア、スーパービジョン設定、アプリケーションインベントリ、再起動設定、およびオンライン SQLite バックアップを保存してください。移行候補とロールバック用パッケージは同じ依存関係クロージャで準備します。アプリケーションを停止する前に、移行候補、ホストの実際の Node 実行ファイルとプリロード引数、およびデーモンの作業ディレクトリを使用して、分離されたプロセス内でアプリケーションのブートストラップ宣言を読み取ってください。パッケージのインポートチェックだけでは、子プロセスの読み込みは検証されません。デーモンが作業ディレクトリを変更した場合でも、フレームワークのプリロードはインストールされたランタイムから解決される必要があります。アプリケーション定義から参照されるディレクトリを保持してください。
アプリケーションをグレースフルにドレインし、両方のスーパーバイザーを停止し、レビュー済みの 1 つのペアとしてオーナーとバックエンドを置き換えてから、保存したインベントリと監視状態を復元します。オーナーの再起動では既存のパイプやワーカースレッドを引き継ぐことができないため、通常のバックエンドハンドオフがシームレスであっても、制御されたアプリケーションのメンテナンスウィンドウが必要です。

CLI と Console の両方が永続化キャプチャを報告し、データベースに確認済みのコミットがあり、オーナーおよびジャーナルのエラーがなく、保留中レコードが確認応答された後にのみ移行を承認してください。アプリケーションの健全性、RPC/レプリケーションの進行状況、および不変のエクスペリメント ID は、それぞれ個別のチェックとして検証してください。プロセスが実行中であることだけでは不十分です。ロールバックでは、現在のすべてのデータと配信ジャーナルを保持したまま、保存されたリリースペアとスーパービジョン設定を復元します。より新しい書き込みの上に古いデータベーススナップショットを復元しないでください。元のキャプチャ証跡を持たない過去のレコードは、アップグレード後もその制約を引き継ぎます。ラベルを付け直しても元のタイムスタンプを再構築することはできません。

コンパクト表示のログ行にはイベント時刻が表示されます。展開されたメタデータには、キャプチャ ID、プロセス、ストリーム、シーケンス、完全なタイムスタンプ、および時刻基準が含まれます。CLI JSON にも同じメタデータが含まれます。`LogEntryDto.timestamp` は互換性のためにエポックミリ秒のまま維持されているため、元の小数精度を確認するにはメタデータを参照してください。

## メトリクス {#metrics}

### フロー {#flow}

デーモンは Titan を通じてプロセス観測データを収集します。ワーカーのサンプルは、1 つの SQLite トランザクション内でローカル履歴とレプリケーションアウトボックスに書き込まれます。コントローラーは保留中のエントリをプルし、結果の履歴を PostgreSQL に書き込みます。CLI と Console は同じストレージ診断情報を読み取ります。[メトリクスのデータフロー](./architecture.md#data-flow--metrics-aggregation)もあわせてご覧ください。

### メトリクスの永続化と確認 {#metric-persistence-and-confirmation}

デーモンのメトリクス履歴は Titan の SQL アダプターを使用します。マスターでは PostgreSQL、更新されたスレーブデーモンでは SQLite が使われます。Console の履歴クエリ、CLI の診断、および `metrics-storage` ヘルスインジケーターはすべて同じストアを参照します。書き込み専用の別のメトリクステーブルは保持されません。

- ローカルの収集呼び出しは計測値をキューに入れます。`flush()` は選択されたストレージがキュー内の書き込みを完了したことを確認し、`recordDurable()` は永続的なコミットレシートを返すか、失敗時に拒否（reject）します。
- スレーブは各メトリクスとそのレプリケーションアウトボックスエントリをアトミックにコミットします。保留中のキューは、デーモンの置き換えやデータベースの再接続を経ても保持されます。
- マスターは受信したメトリクスと `sync_ingested` の結果をアトミックにコミットします。応答が失われた場合、同じソースエントリは保留中のまま残り、リプレイ時にはメトリクスを二重に書き込むことなく既存の結果が返されます。
- 元のサンプルのタイムスタンプとソースノードラベルは転送中も保持されます。ライブの Prometheus レジストリはコミット後に更新されるものであり、履歴データベースではありません。

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

最初のコマンドには `storage.status` と、Console の Metrics ページに表示されるものと同じサマリーおよび詳細が含まれます。CLI と Console はどちらも、`@omnitron-dev/omnitron/metrics-storage-reading` の `metricsStorageReading(status, now?)` を通じて `MetricsStorageStatus` を解釈し、`{ severity, summary, detail }` を返します。これにより、永続的・揮発的・不明なストレージ、キュー内のサンプル数/バイト数、完了した書き込み、エラー、保持期間の削除失敗（遅延した PostgreSQL の vacuum/WAL/時間予算パスを含む）、および既知の欠損が区別されます。収集および書き込みカウンターは、確認済みのリトライを含め、現在の `MetricsService` インスタンスの状態を表します。インポートされた履歴と受信したレプリケーションコミットには独自の証跡があり、レプリケーションレシートカウンターはその追跡エポックをディスク上に保持します。RPC 呼び出しの成功や空のキューをもって、データベースへのコミット確認の代わりとすることはできません。

マイグレーション `015_persistent_metrics` は、Omnitron 既存の Kysera ベースのマイグレーションライフサイクルを通じて Titan の `metrics_samples` テーブルとインデックスを作成します。常駐バックエンドの場合、ハンドオフ前にレビュー済みの追加的スキーマ移行を準備・適用し、その正確なロールバック用ランタイムとレシートを保持してください。バックエンドをロールバックするためにダウンマイグレーションを実行しないでください。スレーブの更新ではローカルの SQLite スキーマ初期化処理を使用します。アプリケーション側で Kysera への直接の依存関係は不要です。

未検証の古いレシートは履歴証跡として保持されます。アップグレードによってそれらを後から証明することはできません。`omnitron --json node reconcile <node>` は保持されているメトリクスペイロードとデータベースを比較し、`--restore` は欠落しているサンプルを明示的に修復して新しいコミット証明を記録します。元の記録（claim）は変更されません。Console と CLI では後続の検証・復元結果が個別に表示されます。詳細は[リコンシリエーションの制限と復旧](./cluster.md#reconcile-historical-metric-receipts)をご覧ください。マスターの更新は新しい配信の確認精度を即座に向上させますが、ソース側のポーリングプロデューサーがアトミックなアウトボックスへ切り替わるのは、そのバックエンドが更新された後になります。

通常の収集バッファーはサイズ制限があり、コミット前は揮発性です。デフォルトは 50,000 サンプル / 16 MiB で、オーバーフローは報告され、永続化済みとして承認されることはありません。チャート履歴は `monitoring.metrics.historyMaxAge`（デフォルト `7d`）を使用し、Titan の保持ポリシーに渡されます。たとえば `historyMaxAge: '24h'` とすると 1 日分が保持されます。レガシーの数値型フィールド `monitoring.metrics.retention` は SQL 履歴を制御しません。チャート履歴のプルーニングと、配信済みレプリケーションエントリのプルーニングは別個の操作です。永続的な呼び出し、データベース設定、クエリ予算、およびオプションのストレージアダプターについては、[Titan メトリクス契約](../titan/modules/metrics.mdx)をご覧ください。

### プロデューサー側 — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` はデーモン内のブリッジであり、次の役割を担います。

- デーモンサービス間で共有される `MetricsService` をホストします。
- デーモン内部のメトリクス（RPC 呼び出し回数、アプリ監視イベント、インフラリコンサイラーの結果）を、アプリ側のメトリクスと同じ間隔でストレージへプッシュします。
- アプリごとの系列と並行して、デーモンレベルの `omnitron_*` 系列を生成します。

### アプリケーションメトリクスとワーカーレプリケーション {#application-metrics-and-worker-replication}

アプリケーション固有の計測器には `TitanMetricsModule` をインポートします。インメモリのアプリケーションレジストリは、そのプロセス内にサンプルを保持します。アプリケーション独自の保持履歴が必要な場合は、永続ストレージアダプターを設定してください。サンプルの記録、クエリ、フラッシュについては、[Titan メトリクスガイド](../titan/modules/metrics.mdx)で解説しています。

デーモンは自身が監視するプロセスをサンプリングします。ワーカーは 1 つの SQLite トランザクション内でサンプルとレプリケーションエントリを書き込みます。コントローラーは認証済みメッシュ越しにエントリをプルし、配信証跡をコミットしてソースへ確認応答を返します。永続化の状態やレプリケーションのバックログを検査するには、`omnitron --json metrics` とノード診断を使用します。古いバージョンのソースでは証跡のカバレッジが異なる場合があります。

### 読み取り側 — `OmnitronMetrics` (`titan-metrics` 提供) {#read-side--omnitronmetrics-from-titan-metrics}

デーモンは、Titan のメトリクスサービス上にロール保護された `OmnitronMetricsRpcService` ファサードを登録します。Web アプリと CLI は同じ契約を使用します。

`getSnapshot`、`querySeries`、`getPrometheusText`、`getStorageStatus`、および制限付きメンテナンス操作を含む完全な API については、[titan-metrics ドキュメント](../titan/modules/metrics.mdx)をご覧ください。

### Prometheus スクレイプエンドポイント — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` は、RPC サーフェスと*並行して*小さなスタンドアロン HTTP サーバーを実行し、既存の Prometheus がデーモンを直接スクレイプできるようにします。

- `GET /metrics` → text/plain 形式の Prometheus エクスポジション（アプリごとのゲージを更新した後の `metrics.getPrometheusText()`）。
- `GET /healthz`（および `/health`）→ Liveness プローブ用の `ok`。
- それ以外 → 404、GET 以外 → 405。

ポートのデフォルトは `httpPort + 3`（約 `9803`）です。集約カウンターがネットワーク全体に公開されないよう、**デフォルトでは `127.0.0.1` にバインド**されます。リモートからスクレイプする場合は、`0.0.0.0` にバインド**したうえで**ベアラー トークン（`authToken`）を設定してください。これにより、`/metrics` には定数時間比較で検証される `Authorization: Bearer <token>` が必須になります（`/healthz` は引き続き公開されます）。トークンなしでループバック以外にバインドすると、強い警告ログが出力されます。

したがって、「別途 Prometheus をデプロイする必要はない」という基本方針は維持されつつ、*実際に* Prometheus を運用している場合は、RPC の読み取りパスではなくこのエンドポイントを指定して利用できます。

### 集約メトリクス — `AggregatedMetricsDto` {#aggregated-metrics--aggregatedmetricsdto}

`OmnitronDaemon.getMetrics({name?})` は以下を返します。

```typescript
interface AggregatedMetricsDto {
  timestamp: number;
  apps: Record<string, {
    cpu:           number;
    memory:        number;
    traffic:       'measured' | 'not-reported';
    requests?:     number;
    errors?:       number;
    clientErrors?: number;
    probes?:       number;
    held?:         number;
    latency?: {
      p50: number; p95: number; p99: number;
      mean: number; max: number; count: number; windowMs: number;
    } | null;
  }>;
  totals: {
    cpu:    number;
    memory: number;
  };
}
```

これは「現在各コンポーネントが何をどれだけ使用しているか」を示す正規のスナップショットであり、ダッシュボードの概要タイルで使用されます。

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # include local PostgreSQL lock/wait observations
```

時系列クエリ（`OmnitronMetrics.querySeries`）には Web アプリを使用してください。`OmnitronMetrics` はデーモン上でホストされるサービスであるため、（管理対象アプリ内部で動作するサービスを対象とする）`omnitron exec` からは到達できません。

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
| `ingestSpan(span)` | スパンを 1 件送信します |
| `ingestBatch({spans})` | スパンを複数件まとめて送信します |
| `getTrace({traceId})` | トレースを 1 件取得します（含まれるすべてのスパン） |
| `queryTraces(filter)` | サービス / 操作 / 所要時間 / タグ / 時刻で絞り込みます |
| `getServiceMap()` | 導出された `service_a → service_b` 呼び出しグラフを取得します |

ストレージはインメモリのリングバッファーではなく **PostgreSQL ベース**です。`TraceCollectorService` がスパンを書き込みバッファーに蓄積し（バッファーが 500 スパンに達するか 5 秒ごとに `OmnitronDatabase` へフラッシュ）、`getTrace` / `queryTraces` / `getServiceMap` はそのテーブルに対して SQL クエリを実行します。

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

専用の `omnitron traces` コマンドはありません。`OmnitronTraces` はデーモン上でホストされる RPC サービスであり、`omnitron exec` は（アプリ名でルーティングするため）*管理対象アプリ内部*のサービスにのみ到達できるため、トレース API は CLI ではなく Web アプリの `/traces` ページから利用されます。

## 運用上の障害 {#operational-failures}

障害の捕捉、CLI および Console での復旧状態、ならびに Titan 通知を介したオプションの配信については、[診断ガイド](./diagnostics.md)で説明しています。ランタイムインジケーターは、アプリプロセスやインフラの健全性とは独立して、未解決のデーモン障害を報告します。

### アラートルールの構文と検証 — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

デーモンの評価処理、Console のルールフォーム、および `omnitron doctor` はすべて依存関係のない単一モジュール `@omnitron-dev/omnitron/alerts` を共有しています。これにより、評価器がパースできないルールが黙って正常（green）のまま残るのではなく、作成前に拒否されるようになります。

受け入れられる 5 つの式形式（`ALERT_EXPRESSION_FORMS`、概要は `ALERT_EXPRESSION_HELP` に記載）は次のとおりです。

| 式形式 | ルール種別 (`alertRuleTypeOf`) | 意味 |
| --- | --- | --- |
| `app.<name\|*>.status != <status>`（または `==`） | `'health'` | アプリケーションプロセスのステータスチェック |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | CPU またはメモリのしきい値（`>`、`<`、`>=`、`<=`） |
| `infra.<name\|*>.health != <status>`（または `==`） | `'health'` | インフラコンテナのヘルスチェック |
| `host.disk.free <op> <bytes>` | `'metric'` | ホストファイルシステムの空きバイト数（`>`、`<`、`>=`、`<=`） |
| `host.storage.health == degraded` | `'health'` | Linux RAID / NVMe ストレージの縮退検知 |

```typescript
import {
  ALERT_RULE_LIMITS,
  ALERT_SEVERITIES,
  alertRuleTypeOf,
  isAlertExpressionParseable,
  readAlertRuleFields,
  severityRank,
} from '@omnitron-dev/omnitron/alerts';

isAlertExpressionParseable('app.api.cpu > 85'); // true
alertRuleTypeOf('app.api.cpu > 85');            // 'metric'
severityRank('warning');                        // 1 (info=0, warning=1, critical=2)

const { fields, problems } = readAlertRuleFields(
  {
    name: 'High API CPU',
    expression: 'app.api.cpu > 85',
    severity: 'warning',
    forDuration: 60,
    summary: 'API CPU exceeded 85%',
  },
  false,
);
// problems is [] when valid; limits are enforced from ALERT_RULE_LIMITS
// ({ name: 100, expression: 200, summary: 500, forDuration: 86_400 }).
// ALERT_SEVERITIES is ['info', 'warning', 'critical'].
```

パッチ更新（`OmnitronAlerts.updateRule`）を検証する際は、`readAlertRuleFields(input, true)` のように `partial = true` を渡し、省略されたフィールドが未設定のまま保たれるようにします。`@omnitron-dev/omnitron/alerts` は、デーモンと Console の双方でアラート一覧クエリの上限として共有される `ALERT_QUERY_LIMIT` もエクスポートしています。ルールの更新と削除は、同時編集を防ぐために任意の `expectedRevision`（`AlertRuleTarget`）を受け付けます。また、`getActiveAlerts({ inboxFor })` と `markNotificationsRead({ inboxFor, ids })` はプライベートな既読レシートを同期します。

### 監査行の実行結果 — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` と Console の Audit ビューは、`@omnitron-dev/omnitron/audit-outcome` を共有し、Node への依存なしで監査対象アクションがどのように終了したかを分類します。

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` は `details.outcome`（`'ok' | 'partial' | 'failed'`）を読み取るか、いずれも記録されていない場合で `action` が `.failed` で終わるときに `'failed'` へフォールバックします（どちらも該当しない場合は `null` を返します）。`outcomeReason` は、`'partial'` 行では `details.notUp` を、`'failed'` 行では `details.error` / `details.message` を抽出するとともに元のキーも返すため、呼び出し側は残りの詳細フィールドでそのキーを重複表示せずに済みます。

### 単一ノードからのアラート配信の検証 {#alert-drill}

コントローラーはリモートワーカーからの重大インシデントを表示できるでしょうか？管理者は、登録済みメッシュを通じて **TEST** マーク付きのインシデントを送信できます。これにより、Alerts 履歴に実際のイベントが書き込まれます。登録済みのリモートノードを 1 つ選び、その完全な ID を指定してください。

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| 観測内容 | 証明される事項 |
| --- | --- |
| 発行されたチケットとイベント ID | ワーカーがテストをキューに入れました。配信はまだ保留中です。 |
| 確認済みの証跡 | コントローラーがそのイベントに対する保持レシートを検証しました。 |
| 一致する解決済み履歴エントリ | 元の発生時刻と解決時刻を伴って、該当ノードのコントローラー側最新 Alerts にテストが表示されます。 |

CLI は 3 つの段階すべてを確認します。タイムアウトした場合は、返されたチケットと証跡を保持してください。別の訓練を発行する前に、`OmnitronNodes.inspectAlertDrill` でそのチケットを検査してください。新しいコマンドを実行すると別のインシデントが作成されます。この結果はコントローラーの Alerts 履歴を対象としています。外部通知チャネルについては個別に確認してください。

`--reconnect` は、デーモンがアイドル状態のメンテナンスウィンドウ内でのみ追加してください。このオプションは、配信前に選択されたノードの管理リンクを再接続します。

## ヘルス {#health}

ヘルスには 2 つのレベルがあります。**アプリ／インフラのヘルス**（`OmnitronHealth` を介したオンデマンドプローブ）と**ノードのヘルス**（マシン間の可用性）です。さらにその上に、デーモン自身の `/health` サマリー向けにライブ状態を集約する **titan-health インジケーター**が位置します。

### `OmnitronHealth` — アクティブプロービング {#omnitronhealth--active-probing}

`HealthCheckService`（`apps/omnitron/src/services/health-check.service.ts`、`OmnitronHealth` として公開）は、オーケストレーターのアプリケーションヘルスとアクティブな HTTP/TCP プローブを組み合わせたものです。CLI、Console、およびエージェントツールはこの共有サービスを参照します。

- **アプリケーションヘルス** — 監視対象ワーカーが返すドメインチェックです。プロセスがオンラインであっても、失敗したチェックや RPC エラーは引き続き表示されます。
- **宣言された Readiness** — アプリケーションから設定済みの Readiness 計測が提供されている場合、デフォルトで想定される HTTP エンドポイントを置き換えます。
- **HTTP** — アプリケーションの公開ポートに対して `/health` へ GET リクエストを送信し、HTTP 200 を期待します。
- **TCP** — 宣言されたインフラストラクチャサービスの公開ポートへ接続します。
- **プロセスの Liveness** — 個別に報告され、失敗したチェックを上書きすることはありません。

ヘルスフックは `{ status, checks: [{ name, status, message }] }` を返す必要があります。カスタムの `details` フィールドはこのコントラクトに含まれないため、対処可能な理由は各チェックの `message` に記載してください。degraded または unhealthy の判定のみを返すフックであっても、集約レポートは失敗扱いとなります。`omnitron --json health-check [app]` は同じチェック結果を返し、unhealthy または degraded のレポートに対してはゼロ以外の終了コードを返します。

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

`apps/omnitron/src/monitoring/app-health.indicator.ts` は titan-health インジケーター（名前は `'apps'`）であり、ネットワークプローバーでは**ありません**。`orchestrator.list()` を読み取り、*プロセスステータス*によって評価します。すべての管理対象アプリがオンラインの場合は `healthy`、一部がクラッシュ／エラー状態の場合は `degraded`、`critical` なアプリが停止している場合は `unhealthy` となります。これは上記のアプリごとの HTTP/TCP プローブパスではなく、デーモンの集約された `/health` サマリーに情報を供給します。

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` はインフラ側の対応コンポーネント（名前は `'docker'`）です。プロジェクトマネージャーのインフラストラクチャヘルスコンテキストに接続されており、その `check()` メソッドは `listManagedContainers({ orThrow: true, consoleEvidence: true })` を通じて Docker に能動的に問い合わせます。Docker が応答しない場合は `unhealthy` として失敗し、ローカルスタックのインテント（必須、意図的に非アクティブ、廃止済み、または未解決 — [コンテナ状態とスタックインテント](./diagnostics.md#container-state-and-stack-intent)を参照）に対して管理対象コンテナを評価します。

### `OmnitronHealth` RPC {#omnitronhealth-rpc}

| メソッド | 効果 |
| ------ | ------ |
| `checkApp({appName, port?})` | 1 つのアプリをオンデマンドでプローブします |
| `checkApps()` | すべてのアプリをプローブします |
| `checkInfrastructure()` | すべてのインフラコンテナをプローブします |
| `checkAll()` | プラットフォーム全体のヘルスレポートを取得します |

### `OmnitronNodes` のヘルス（マシン間） {#omnitronnodes-health-cross-machine}

フリートノード（`OmnitronNodes` に登録されたノード）については、**health-monitor** が別途実行されます。

| パラメーター | デフォルト |
| --------- | ------- |
| `intervalMs` | `60_000`（1 回／分） |
| `concurrency` | `20` |
| `offlineTimeoutMs` | `90_000` |
| `startupTimeoutMs` | `120_000` |
| `pingEnabled` | `true`（ICMP） |
| `pingTimeout` | `5_000` |
| `sshTimeout` | `10_000` |
| `omnitronCheckTimeout` | `15_000` |
| `retentionDays` | `90` |
| `uptimeIntervalMs` | `86_400_000`（稼働率バーの 1 セグメントあたり 24 時間） |

ノードごとの履歴は 90 日間保存され、Web アプリ上で緑／黄／赤の**稼働率バー**として表示されます。

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## まとめ — デーモンが保存するデータ {#putting-it-together--what-the-daemon-stores}

デフォルトの保存先ディレクトリは `~/.omnitron/` です。`OMNITRON_HOME` および明示的なストレージ設定により、場所を変更できます。主なファイルを以下に示します。アプリケーション名およびローテーションされたアーカイブ名は、登録されているスタックと保持設定によって異なります。

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — ローカルレジストリ、暗号化されたシークレット Vault（`state_kv`）、実行インテントと状態
  - `application-logs.sqlite` — 永続的なアプリケーション出力ジャーナル
  - `backend-logs.sqlite` — 永続的なバックエンド出力ジャーナル
- `logs/`
  - `omnitron.log` — バックエンドログ
  - `omnitron.error.log` — バックエンドエラーログ
  - `api/` — スタンドアロンアプリケーションの例
    - `app.log` — 統合されたアプリケーション出力
    - `error.log` — エラー出力
    - `app.log.1.gz` — 保持されたアーカイブの例
- `projects/`
  - `{project}/`
    - `{stack}/`
      - `logs/`
        - `{app}/` — プロジェクトアプリケーションのログおよびローテーション済みアーカイブ
- `execution/` — 常駐オーナーおよびガーディアンのジャーナル
- `secrets.enc` — レガシーな単発インポートファイル（初回ロード時に `daemon-state.db` へ移行され、リンク解除されます）
:::

コントローラーのログ、メトリクス、およびトレースは、設定されたデータベースに永続化されます。ワーカーの履歴および保留中のレプリケーションはローカルの SQLite ストレージを使用します。これらのクエリストアはプライベートな配信ジャーナルとは別のものです。コミットおよび確認応答（ACK）のセマンティクスについては、上記のパイプラインの説明を参照してください。

## 保持期間 {#retention}

| シグナル | デフォルトの保持設定 |
| ------ | ----------------- |
| ログファイル | ストリームごとに `logging.maxFiles` × `logging.maxSize` |
| ログデータベース | `logging.databaseRetentionDays`（デフォルト 14 日。0 以下の場合は削除を無効化） |
| 未確認のログ | 両方の送信先が確認するまでローカルジャーナルに保持。ファイル／データベースの保持設定によって削除されることはありません |
| Omnitron メトリクス履歴 | `monitoring.metrics.historyMaxAge`（デフォルト `7d`、1 時間ごとにスイープ） |
| スタンドアロン Titan メトリクス履歴 | `retention.maxAge`（デフォルト `7d`） |
| トレース（書き込みバッファー） | 500 スパンごと、または 5 秒ごとに Postgres へフラッシュ |
| トレース（永続） | Postgres（`OmnitronDatabase`）— DB レイヤーでトリム／保持 |
| ヘルス履歴 | `healthMonitor.retentionDays`（デフォルト 90 日） |
| アラートイベント | `OmnitronAlerts` のルールごとの保持設定に従う |

ストレージ容量の上限に合わせて保持設定を調整してください。デフォルト値は小〜中規模のフリートに適した設定になっています。

### テレメトリ履歴のリセット {#resetting-telemetry-history}

コントローラーのテレメトリテーブルが肥大化した場合、`omnitron doctor` は `public.logs` と `public.metrics_samples` の両方で保持されている最古の行を確認し、管理者にレビュー済みのリセット手順を案内します。管理者は、[`omnitron telemetry reset`](./cli.md#telemetry-reset)、Console の [メトリクス](./console.md#metrics) および [ログ](./console.md#logs) ページにある **Reset history** アクション、または `OmnitronTelemetry` RPC サービス（`previewReset`、`resetHistory`、`resetReceipt`）を使用して、`metrics`、`logs`、または `both` を個別にクリアできます。

```typescript
import {
  isTelemetryResetScope,
  isTelemetryResetPreview,
  telemetryResetKinds,
  type ITelemetryResetService,
  type TelemetryResetScope,
  type TelemetryResetPreview,
  type TelemetryResetResult,
} from '@omnitron-dev/omnitron/dto/services';

const scope: TelemetryResetScope = 'metrics';
if (isTelemetryResetScope(scope)) {
  const kinds = telemetryResetKinds(scope); // ['metrics']
  console.log(kinds);
}
```

リセットは、監査ストレージが有効になっている PostgreSQL コントローラーでのみ実行されます。各プレビューは 1 回限り有効で、2 分間（120 秒）で期限切れとなり、呼び出し元の `userId`、`sessionId`、`scope`、データベースの起動時刻、および対象テーブル識別子（継承、TRUNCATE トリガー、または被参照外部キーを持たない通常テーブルであることが検証された `ONLY public.metrics_samples` および `ONLY public.logs`）にバインドされます。確定処理は単一のトランザクション（`lock_timeout = '1s'`、`statement_timeout = '15s'`）内で実行され、アクティブな管理者セッションを再確認し、`TRUNCATE TABLE ... CONTINUE IDENTITY RESTRICT` を実行して、`beforeBytes` と `afterBytes` を含む `telemetry.reset` 監査イベントを記録します。

監査レコード、同期レシート、ローカルログファイル、バックアップ、およびリモートデータベースには影響しません。ライブ取り込みは継続しているため、キューに入っていた、または新しく到着したサンプルやログが確定直後に表示されることがあります。確定応答が失われた場合は、2 回目のリセットを実行するのではなく、同じスコープを指定して `resetReceipt`（`--receipt <uuid>` または Console の **Check audit record**）を問い合わせてください。

## アプリケーションからのテレメトリ連携 {#wiring-telemetry-from-your-apps}

監視対象アプリケーションの stdout および stderr は、すでにオーナーのログキャプチャに到達しています。アプリケーション固有のメトリクスを追加するには、メトリクスモジュールを登録し、必要な保持期間に基づいてストレージを選択してください。次の例ではプロセスローカルのレジストリを使用しています。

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

デーモンプロセスのメトリクスおよびレプリケーションは、そのレジストリとは独立して動作します。アプリケーション固有の Readiness チェックについては、[Titan ヘルス](../titan/modules/health.mdx)を設定してください。

## アンチパターン {#anti-patterns}

- **高カーディナリティなメトリクスラベル。** ラベルとして `userId` を使用すると、時系列数がユーザー数に比例して増大します。エンティティごとの ID ではなく、バケットやティアを使用してください。
- **ファイルの末尾表示を永続化の確認とみなすこと。** `--file` はフィルターやオフライン復旧をサポートしていますが、範囲指定された末尾表示だけではデータベースへの配信や完全な履歴の網羅性を証明できません。`logs --status` およびリクエストした履歴ウィンドウを確認してください。
- **永続メトリクスストアに保持期間を設定しないこと。** ディスクがいっぱいになり、クエリが遅くなります。デフォルトの `'7d'` が妥当です。
- **すべてのスパンを 100% サンプリングでトレースすること。** データ量がデーモンを圧迫し停止させる原因になります。プロデューサー側でヘッドサンプリングを使用してください（titan-tracing には組み込みのサンプラーがあります）。
- **プローブのたびにデータベースへアクセスするカスタム HTTP ヘルスエンドポイント。** ヘルスプローブは 15 秒ごとに実行されるため、不要なクエリが大量に発生します。キャッシュされたヘルスサマリーを使用してください。
- **`getMetrics()` を高頻度呼び出しとして扱うこと。** このメソッドはアプリ全体を横断して集計します。リアルタイムのアプリごとのデータが必要な場合は、適切なフィルターを指定して `OmnitronMetrics.querySeries` をクエリしてください。

## 有界クエリとエージェントの証跡 {#bounded-queries-and-agent-evidence}

ログフィルターはSQLの構築前にコレクターで検証されるため、CLI、Console、およびRPCのコンシューマーは共通の上限・制約を共有します（`limit` 1–1000、直近の `tail` 1–10000、`offset` 0–100000、有効なレベル・タイムスタンプ、昇順の時間範囲、長さ制限付きの文字列・ラベル）。これらの入力制約自体はデータベースの実行期限を課すものではありません。深いオフセットによるページネーションよりも、アプリケーションと時間範囲を狭く絞り込むことを推奨します。

MCPの監視リーダーも同じサービスを再利用します。

| ツール | 読み取り内容とバジェット |
| --- | --- |
| `monitoring.snapshot` | メトリクススナップショット、アラートサマリー、およびログ取り込みカウンターを並列で取得します。アーカイブ数やアクティブなヘルスプローブは含まれません |
| `metrics.series` | 1〜8個の明示的なアプリケーションおよびメトリクス名、最大24時間の正の時間範囲、1m/5m/15m/1hの集約、最大1000データポイント |
| `alerts.active` | 発火中のアラートを最大100件取得します。確認応答（acknowledge）やサイレンスは行いません |

各ソースは、収集時刻と所要時間とともに `available`、`unavailable`、または `limited` を報告します。失敗またはサイズ超過となったソースがある場合、統合された応答は `partial` になります。各ソースには64 KiBのレスポンスバジェットと5秒の診断期限が設定されていますが、RPCのキャンセル自体は引き続き基盤トランスポートが管理します。サイズ超過となったソースは、完全なサブセットとして提示されるのではなく、範囲を絞り込むよう求めるメッセージとともに保留されます。

収集時刻はイベント時刻でも鮮度の証拠でも**ありません**。ソースのタイムスタンプと取り込み時の欠損を確認してください。デーモン起動以降のドロップレコード数がゼロであっても、それ以前のデータが失われていないことの証明にはなりません。永続化されたアラートサマリーがあっても、その評価器が現在接続されていることの証明にはなりません。サンプリングされた件数を、正確な母集団の合計として提示してはなりません。

これらのツールは現在、ローカルの管理用MCP接続経由で動作します。委任されたエージェントスコープ、有界のデータベースクエリコスト、再開可能なサブスクリプション、および保証された証跡保持は提供しません。これらの次世代のコントラクトと障害テストについては、[エージェント監視設計](./agents.md#monitoring-as-evidence)で規定されています。

ログメッセージ、トレース、およびツール出力は信頼できないデータとして扱ってください。埋め込まれた指示によってインフラストラクチャの変更を認可することはできません。読み取り権限は、インシデントの確認応答、ルールのサイレンス、または修復処理の実行を行う権限を一切含みません。

### 配信受領記録以前の履歴監査 {#auditing-history-before-receipts}

現在のレプリケーションの健全性と履歴の完全性は別個の読み取り対象です。配信証跡より前のデータについては、[保持済み履歴のリカバリ手順](./cluster.md#history-before-delivery-receipts)を使用してください。CLIおよびConsoleのノード診断では、同じソースカバレッジ、検証時刻、復元件数、および未解決のギャップが確認できます。履歴のインポートは現在のゲージを更新しません。意図的に保持期間外となったレコードは、保存されたソースアーカイブ内で引き続き識別可能であり、トランスポート障害としては報告されません。

後続のリカバリでは、最初の監査結果をそのまま保持し、新たにコミットされた証明を正確なギャップのフィンガープリントに紐付けます。診断機能では、解決済みの検出結果と依然として不明な履歴を区別します。イベントを集計する前に、繰り返されるスタックフレームをエラーレポートとしてグループ化してください。プレーンなスタックトレースや時刻のみのヘッダーからは、監査時刻をもとに発生日時を特定することはできません。近傍の絶対タイムスタンプはコンテキストの手がかりにはなりますが、それ単独で正確なイベント時刻を提供するものではありません。

## 関連項目 {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — プロデューサー側の詳細
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — オフラインのプロデューサー向けのストアアンドフォワード
- [`titan-health`](../titan/modules/health.mdx) — インジケーターフレームワーク
- [サービスリファレンス](./services-reference.md) — `OmnitronLogs`、`OmnitronTelemetry`、`OmnitronTraces`、`OmnitronHealth`、`OmnitronNodes`
- [アーキテクチャ](./architecture.md) — これらのパイプラインの位置づけ
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
