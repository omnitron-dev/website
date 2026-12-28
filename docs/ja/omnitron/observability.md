---
sidebar_position: 10
id: "ja/omnitron/observability"
slug: "/ja/docs/omnitron/observability"
title: "オブザーバビリティ"
description: "ログ、メトリクス、トレース、およびヘルス情報が Omnitron 内をどのように流れるかを解説します。"
locale: "ja"
canonicalId: "omnitron/observability"
canonicalSha256: "8f9a6feac3bbbfa7"
---

# オブザーバビリティ {#observability}

監視対象のアプリケーションは、Titan および Omnitron を通じてログ、メトリクス、トレース、ヘルスシグナルを出力できます。利用可能なシグナルは、アプリケーションのモジュール、計装（インストルメンテーション）、および設定されたストレージに依存します。デーモンが稼働していても、計装が完全に有効であることを意味するわけではありません。ベースライン構成では、Prometheus、Loki、Tempo を別途デプロイする必要はありません。

このページでは、これらのパイプラインをエンドツーエンドで説明します。問題が発生した際にどの設定項目を調整し、どのストレージを確認すべきかを把握するのに役立ちます。

`apps/omnitron/src/{observability,monitoring,services}/` に対して検証済みです。

## 4 つのパイプライン {#the-four-pipelines}

| シグナル | オーナー | ストレージ | 公開インターフェース |
| ------ | ----- | ------- | -------- |
| **ログ** | Titan PM キャプチャ + `LogManager` + `LogCollectorService` | プライベートな SQLite 配信ジャーナル、アプリごとのファイル、PostgreSQL/SQLite の `logs` | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **メトリクス** | `MetricsBridge`、Titan ストレージ、および `OmnitronSync` | コントローラーでは PostgreSQL、ワーカーでは SQLite 履歴およびアウトボックス | CLI と Console が `OmnitronMetrics` にクエリ |
| **トレース** | `OmnitronTraces`（`TraceCollectorService`） | Postgres（`OmnitronDatabase`）、書き込みバッファリングあり | RPC: `ingestSpan`、`ingestBatch`、`getTrace`、`queryTraces`、`getServiceMap` |
| **ヘルス** | `OmnitronHealth`（アプリ/インフラのプローブ） + `OmnitronNodes` ヘルスモニター（フリート） | ステートストア / ノード履歴のローリングウィンドウ | RPC: `OmnitronHealth.checkApp` / `checkAll`、`OmnitronNodes.getCheckHistory` / `getUptimeBar` |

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

Titan PM は、プールによって置き換えられるワーカーを含め、レディネス到達前に出力キャプチャを組み込みます。1 つの UTF-8 リーダーが、スポーンから EOF まで各パイプを処理します。初期化が失敗した場合でも、出力がストレージに到達する前に `WorkerHandle` が存在している必要はありません。異なるプロセスインスタンスからの stdout と stderr は個別にアセンブルされます。同じ正規レコードがファイル、データベース、およびレプリケーションに供給されます。

ローカルの配信ファイルは、設定された Omnitron ストレージディレクトリ配下の `data/application-logs.sqlite` および `data/backend-logs.sqlite` です。これらは `synchronous=FULL` とプライベートパーミッションを設定した SQLite WAL を使用します。保留中のメッセージおよび確定済みレコードは、プロセスの置き換え後も保持されます。未確認（unacknowledged）のログに対して古い順の削除（eviction）は適用されません。リカバリ時は、単なる PID だけでなく、ライターのホスト起動およびプロセス開始の識別情報を確認します。未完了レコードを定期的に再確認するため、引き継ぎ後に以前のバックエンドが停止しても、次の再起動まで置き去りにされることはありません。元のライターの生存期間を検証できない場合、それらのバイト列は明示的な診断情報とともに保留状態のままとなり、ライターがまだアセンブル中である可能性がある間は確定されません。macOS では、すべてのプロセスリーダーがブートセッション UUID と UTC で明示的に記録された開始タイムスタンプを使用します。レガシーのタイムスタンプはタイムゾーンを保持していなかったため、表示形式の変更やレガシーと UTC の識別子の混在だけでは、ライターが終了したことの証明になりません。未完了のバイト列は、ネイティブの終了または検証済みのホスト再起動が観測されるまで保留状態のままになります。キャプチャがジャーナルに書き込めない場合、パイプは一時停止され、同じフレームがリトライされます。ストレージの空き容量を監視してください。バックプレッシャーにより、満杯のパイプへ書き込みを続けるアプリケーションが最終的にブロックされる可能性があります。

データベース応答は、それを囲むトランザクションがコミットされた後にのみ確認応答（acknowledge）されます。PostgreSQL での確定には、`synchronous_commit=on`、`fsync=on`、`full_page_writes=on`、およびログ記録される（logged）`logs` テーブルが必要です。永続的な SQLite では、`FULL`/`EXTRA` を設定した WAL、または `EXTRA` を設定したディスクロールバックジャーナルが必要です。スレーブのローカル行とレプリケーションアウトボックスは 1 つのトランザクションを共有します。リトライ時も元の ID が維持され、既存の ID 配下で内容が競合する場合は上書きされることなく保持・報告されます。

データベースおよびアウトボックスの障害には、空のメッセージを持つ `AggregateError` の根本的な接続障害を含め、Titan の境界付き診断フォーマッタが使用されます。一般的な認証情報の形式はマスク（redact）されます。確定に失敗すると現在のドレインは拒否され、後のリトライのために同じレコードが保持されます。オーナーの確認応答中やシャットダウン中に即座に無限ループすることはありません。CLI の取り込みステータスと Console は同じ読み取り結果を使用し、取り込み障害、ローカルジャーナル障害、オーナー側ジャーナル障害を個別に表示します。古いバックエンドによって報告された空のエラーも同様に障害として扱われ、詳細が利用できない旨の明示的な通知が付与されます。

ファイル射影（projection）には独自の確認応答があります。追記する前に、ジャーナルはファイル識別子と元のオフセットを記録します。クラッシュ後は、一致する完全なバイト列が 1 回だけ受け入れられ、部分的な追記であることが証明された場合はそのオフセットからリプレイされます。無関係なバイト列や置き換えられたバイト列は診断情報を生成し、そのまま保持されます。ローテーションと圧縮は追記と直列化されます。ファイル保持設定（retention）により、`maxSize`/`maxFiles` に従って確認応答済みの過去アーカイブが削除されることがありますが、保留中の配信レコードが削除されることはありません。

### 時刻と複数行メッセージ {#time-and-multiline-messages}

- 構造化メッセージは、指定されたタイムスタンプをそのまま保持します。PostgreSQL はマイクロ秒を保存し、元のタイムスタンプもキャプチャメタデータ内に保持されます。順序付けのために端数の秒を捏造することはありません。キャプチャシーケンスと安定した ID はイベント時刻とは別個に管理されます。
- 非構造化メッセージは、親プロセスがパイプから最初に読み取った時刻を保持します。これはキャプチャ時刻であり、子プロセスがそのテキストを生成した時刻の証明ではありません。レコード詳細では、`reported`、`captured`、`inferred`、またはレガシーの `observed` 時刻が識別されます。
- JSON 行は明示的な境界を定義します。インデントされた継続行および連続する非構造化 stderr は、次の構造化境界または 100 ms のアイドル時間まで、プロセスおよびストリームごとにアセンブルされます。任意のプレーンテキスト出力には汎用的なメッセージ境界プロトコルが存在しないため、アプリケーション定義の正確な境界が必要な場合は改行区切りの構造化 JSON を使用してください。
- 保留中の複数行レコードは、受け入れ済みとみなされる前にジャーナルに記録されます。オーナーが中断されても、それらのバイト列はリカバリ可能です。256 KiB を超える物理行ではリンクされたフラグメントが使用され、サイズ超過の複数行レコードは継続参照を保持します。フラグメント境界は明示的なメタデータであり、テキストが破棄されるわけではありません。
- 時刻のみの整形ヘッダー（time-of-day-only pretty headers）には日付の推論が必要です。日付のない過去の出力は不確定なままとなり、この実装では古いファイルに対して遡及的にタイムスタンプを捏造することはありません。

### ファイルと起動時の障害 {#files-and-startup-failures}

スタンドアロンアプリは `logs/{app}/app.log` に書き込み、プロジェクトアプリは `projects/{project}/{stack}/logs/{app}/app.log` に書き込みます。error および fatal レコードは `error.log` にも書き込まれます。JSON ファイルには `_omnitron` キャプチャメタデータが含まれます。デーモンは `logs/omnitron.log` に書き込みます。デフォルト値は引き続き `level: info`、`maxSize: 50mb`、`maxFiles: 10`、`compress: true` であり、アプリごとの上書きには `observability.logging` を使用します。

ネイティブエントリガードは、Titan が利用可能になる前のインポートおよび初期化をカバーします。UTC 時刻、ID、コンポーネント、スタックを含む構造化障害を 1 件、同期的に stderr へ出力し、`$OMNITRON_HOME/data/startup-failures` 配下にプライベートなソースファイルを保持します。次に正常起動したバックエンドが、アトミックなインポートチェックポイントを備えた永続ジャーナルを通じてそれらのファイルを取り込みます。再起動を繰り返しても行が重複することはありません。ストレージ障害によって最終的に stderr しか出力先が残らない場合もあるため、これらのソースファイルは証拠として保管してください。

インメモリのテール（tail）は上限付きの簡易ビューです。データベース履歴、永続的な保留中の配信、およびローテーションされたファイルにはそれぞれ異なる保持期間と可用性があるため、ライブウィンドウがいっぱいであっても他にレコードが存在しないことの証明にはなりません。

`LogManager.dispose()` 実行中のファイル射影にはデフォルトで 5 秒のバジェットがあり、`LogManagerConfig.shutdownProjectionTimeoutMs` で設定可能です。処理中のレコードはジャーナルが閉じる前に完了し、バジェットが期限切れになると次のレコードは延期されます。これによりバックログのドレイン時間に上限が設けられますが、ハングした OS の I/O 呼び出し自体を制限するものではありません。延期されたレコードと追記インテントは SQLite に残り、次回の起動後に同じ ID とオフセットでリプレイされます。並行して破棄（dispose）を呼び出した場合は同じ完了を待機します。これにより、派生ファイルの大規模なバックログがオーナーのシャットダウン受領を無期限にブロックするのを防ぎつつ、未書き込みのレコードを破棄したり確認応答済みにしたりすることはありません。破棄処理以外での明示的な `flush()` は、引き続きファイル射影の完了を待機します。

### オーナーおよびスーパーバイザーのジャーナル {#owner-and-supervisor-journals}

常駐実行オーナーは、バックエンドが置き換えられた場合でもワーカープールを所有します。その構造化 stdout には、ワーカーの置き換え理由（`max_lifetime`、`request_count`、`memory_limit`、`memory_warning`）およびプロセス終了が含まれます。stderr のみを保持すると、JSON ロガーが出力したエラーを含め、これらのイベントが失われます。

生成された launchd ジョブは stdout と stderr の両方を保持します。常駐モードでは、オーナーは `$OMNITRON_HOME/execution/owner-service.log` に書き込み、バックエンドガーディアンは `$OMNITRON_HOME/execution/supervisor.log` に書き込みます（上書きされている場合は設定された実行ディレクトリ配下）。プログラムによるユニットのレンダリングでは個別の `stdoutLog` を設定できますが、それ以外の場合は両方のストリームが `stderrLog` を共有します。破棄パス、相対パス、および制御文字を含むパスは拒否されます。生成された systemd ユニットは、両方のストリームを明示的にジャーナルへルーティングします：

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

これらのネイティブなスーパーバイザージャーナルは、アプリケーションログアーカイブおよびその保持ポリシーとは分離されています。ホストのジャーナル保持設定またはファイルローテーションをこれらに適用してください。インストール済みのユニットを編集しても、実行中プロセスのファイル記述子は再接続されません。新旧の定義を確認し、元のランタイムおよびプライベート設定を保持したうえで、制御されたオーナーの再起動をスケジュールしてください。これによりオーナーのアプリケーションが再起動されます。バックエンドのみのハンドオフでは、オーナーのロギングは変更されません。古いユニットによってすでに破棄されたレコードは再構築できません。

### `OmnitronLogs` RPC {#omnitronlogs-rpc}

| メソッド | 効果 |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | エントリをフィルタリングして返します（注意：全文検索フィルターは `grep` ではなく `search` です。`limit`/`offset` でページングします） |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | 最新の `tail` 件のエントリ（デフォルト 100）を時系列順で返します — ほぼリアルタイムのテイリングにはポーリングを使用します |
| `getLogStats()` | 正確な保存件数とアーカイブ範囲を取得します。ポーリング用のヘルスチェックではなく分析用クエリです |
| `getIngestionStats()` | キャプチャ機能、永続的な保留レコード数・バイト数、オーナーエラー、最後に確定した DB コミット、最後の書き込み失敗を取得します。ポーリングの負荷は低いです |

`streamLogs` はプッシュ型サブスクリプションではなく、ポーリングに適した「最近のエントリ」取得呼び出しです。`since` には指定したタイムスタンプ境界自体が含まれるため、行 ID で重複排除してください。レスポンスは `tail` で上限が制限されるため、完全な過去の期間やライブテイルを超えるバーストを調査するには `queryLogs` を使用してください。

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

コンソールの **Logs** と `omnitron logs --status` は、いずれも同じ `OmnitronLogs.getIngestionStats()` の読み取り結果を使用します。ローカル起動時の stdout/stderr ファイルは `OmnitronLogs.readLocalLaunchLogs(...)` を通じて読み取ることもできます。このステータスは接続先のバックエンドを説明するものであり、ログテーブルでリモートノードを選択しても、ローカルの取り込みカウンターがリモートの証跡になるわけではありません。リモート配信経路については、ノードレプリケーションの診断情報を確認してください。

`lastCommitAt` は最新のイベントタイムスタンプではなく、成功したデータベースコミットを示します。`journal.pending` には配信待ちのレコードが含まれ、`journal.assembling` は結合中のメッセージを識別します。`ownerPending` は観測されたオーナーのバックログです。`lastError`、`ownerError`、およびジャーナルエラーは失敗の原因を説明します。利用不可または古いバックエンドでのゼロ値は、決して証跡の代わりにはなりません。カウンターはこのコレクターの稼働期間中の値を表すものであり、過去のデータが一度も失われていないことの証明ではありません。

`capture: legacy-owner` は、実行中のオーナーに永続プロトコルが欠如していることを明示的に示します。バックエンドのみの更新では、古い切り捨て、揮発性のイベントバックログ、または欠落したパイプタイムスタンプを修復できません。オーナーの更新には承認されたアプリケーションの再起動が必要です。サイレントロールバックとしてレガシーバックエンドと新しいオーナーを組み合わせて使用しないでください。すべてのジャーナルを保持したまま、一致するオーナーとバックエンドのペアを復元してください。

レガシーオーナーを置き換える前に、正確なオーナー／バックエンドのリリースペア、スーパービジョン設定、アプリケーションインベントリ、再起動設定、およびオンライン SQLite バックアップを保存してください。候補バージョンとロールバック用バージョンは、同じ依存関係クロージャで準備してください。アプリケーションを停止する前に、候補バージョン、ホストの実際の Node 実行ファイルとプリロード引数、およびデーモンの作業ディレクトリを使用して、分離されたプロセス内でアプリケーションのブートストラップ宣言を読み取ってください。パッケージのインポート確認だけでは、子プロセスの読み込みは検証されません。デーモンが作業ディレクトリを変更した場合でも、フレームワークのプリロードはインストールされたランタイムから解決される必要があります。アプリケーション定義から参照されるディレクトリを保持してください。
アプリケーションをグレースフルにドレインし、両方のスーパーバイザーを停止し、レビュー済みの 1 つのペアとしてオーナーとバックエンドを置き換えた後、保存したインベントリと監視状態を復元してください。オーナーの再起動では既存のパイプやワーカースレッドを引き継ぐことができないため、通常のバックエンドハンドオフがシームレスであっても、制御されたアプリケーションのメンテナンスウィンドウが必要です。

CLI とコンソールの両方が永続キャプチャを報告し、データベースに確定済みコミットがあり、オーナー／ジャーナルのエラーがなく、保留中レコードが承認された後にのみ、移行を受理してください。アプリケーションの健全性、RPC／レプリケーションの進捗、および不変の実験 ID は、個別のチェックとして検証してください。プロセスが実行中であることだけでは不十分です。ロールバックでは、現在のすべてのデータと配信ジャーナルを保持したまま、保存されたリリースペアとスーパービジョン設定を復元します。新しい書き込みの上に古いデータベーススナップショットを復元しないでください。元のキャプチャ証跡を持たない過去のレコードは、アップグレード後もその制約を引き継ぎます。ラベルを付け直すことで元のタイムスタンプを再構築することはできません。

コンパクトなログ行にはイベント時刻が表示され、展開されたメタデータにはキャプチャ ID、プロセス、ストリーム、シーケンス、完全なタイムスタンプ、および時刻基準が含まれます。CLI JSON にも同じメタデータが含まれます。`LogEntryDto.timestamp` は互換性のためにエポックミリ秒のまま維持されています。元の小数部精度を確認するにはメタデータを使用してください。

## メトリクス {#metrics}

### フロー {#flow}

デーモンは Titan を通じてプロセス観測データを収集します。ワーカーのサンプルは、1 つの SQLite トランザクション内でローカル履歴とレプリケーションアウトボックスに入ります。コントローラーは保留中のエントリをプルし、結果の履歴を PostgreSQL に書き込みます。CLI と Console は同じストレージ診断情報を読み取ります。[メトリクスデータフロー](./architecture.md#data-flow--metrics-aggregation)を参照してください。

### メトリクスの永続化と確認 {#metric-persistence-and-confirmation}

デーモンのメトリクス履歴は Titan の SQL アダプターを使用します。マスターでは PostgreSQL、更新されたスレーブデーモンでは SQLite を使用します。Console の履歴クエリ、CLI 診断、および `metrics-storage` ヘルスインジケーターはすべてその同じストアを参照します。書き込み専用の別のメトリクステーブルは維持されません。

- ローカルの収集呼び出しは測定値をキューに入れます。`flush()` は選択されたストレージがキュー内の書き込みを完了したことを確認し、`recordDurable()` は永続的なコミットレシートを返すか、拒否します。
- スレーブは各メトリクスとそのレプリケーションアウトボックスエントリをアトミックにコミットします。保留中のキューはデーモンの置き換えやデータベースの再接続を経ても保持されます。
- マスターは受信したメトリクスと `sync_ingested` の結果をアトミックにコミットします。応答が欠落した場合、同じソースエントリが保留のまま残り、リプレイ時はメトリクスを二重に書き込むことなく既存の結果を返します。
- 元のサンプルのタイムスタンプとソースノードのラベルはトランスポートを通じて保持されます。ライブの Prometheus レジストリはコミット後に更新されるものであり、履歴データベースではありません。

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

最初のコマンドには `storage.status` と、Console の Metrics ページに表示されるものと同じサマリー/詳細が含まれます。CLI と Console はどちらも、`@omnitron-dev/omnitron/metrics-storage-reading` の `metricsStorageReading(status, now?)` を通じて `MetricsStorageStatus` を解釈し、`{ severity, summary, detail }` を返します。これは永続ストレージ、揮発性ストレージ、不明なストレージ、キュー内のサンプル数/バイト数、完了した書き込み数、エラー数、保持失敗（遅延された PostgreSQL の vacuum/WAL/時間バジェットパスを含む）、および既知の損失を区別します。収集/書き込みカウンターは、確認済みリトライを含む現在の MetricsService インスタンスの状態を表します。インポートされた履歴と着信レプリケーションコミットには独自の証跡があり、レプリケーションレシートカウンターはディスク上にトラッキングエポックを保持します。RPC 呼び出しの成功や空のキューをデータベース確認の代替にすることはありません。

マイグレーション `015_persistent_metrics` は、Omnitron の既存の Kysera ベースのマイグレーションライフサイクルを通じて Titan の `metrics_samples` テーブルとインデックスを作成します。常駐バックエンドの場合は、ハンドオフ前にレビュー済みの追加的スキーマ移行を準備・適用し、その正確なロールバックランタイムとレシートを保持してください。バックエンドをロールバックするためにダウンマイグレーションを実行しないでください。スレーブの更新ではローカルの SQLite スキーマ初期化処理を使用します。アプリケーションに Kysera への直接依存関係は不要です。

古い未検証のレシートは履歴上の証跡として保持されます。アップグレードによってそれらを認証することはできません。`omnitron --json node reconcile <node>` は保持されているメトリクスペイロードをデータベースと比較し、`--restore` は欠落しているサンプルを明示的に修復して新しいコミット証明を記録します。元の主張は変更されません。Console と CLI は、後から行われた検証/復元を個別に表示します。[調整の制限とリカバリー](./cluster.md#reconcile-historical-metric-receipts)を参照してください。マスターを更新すると新しい配信の確認が即座に改善されますが、ソース側のポーリングプロデューサーがアトミックなアウトボックスに切り替わるのは、そのバックエンドが更新された後のみです。

通常の収集バッファはサイズに上限があり、コミット前は揮発性です。デフォルトは 50,000 サンプル / 16 MiB であり、オーバーフローは報告され、永続化済みとして確認応答されることは決してありません。チャート履歴は Titan の保持ポリシーに渡される `monitoring.metrics.historyMaxAge`（デフォルト `7d`）を使用します。たとえば、`historyMaxAge: '24h'` は 1 日分を保持します。従来の数値型フィールド `monitoring.metrics.retention` は SQL 履歴を制御しません。チャート履歴のプルーニングと配信済みレプリケーションエントリのプルーニングは別の操作です。永続呼び出し、データベース設定、クエリバジェット、オプションのストレージアダプターについては、[Titan メトリクスコントラクト](../titan/modules/metrics.mdx)を参照してください。

### プロデューサー側 — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` はデーモン内のブリッジであり、次の役割を担います。

- デーモンサービス間で共有される `MetricsService` をホストします。
- アプリ側のメトリクスと同じ間隔で、デーモン内部メトリクス（RPC 呼び出し回数、アプリ監視イベント、インフラ調整結果）をストレージにプッシュします。
- アプリごとの時系列とあわせて、デーモンレベルの `omnitron_*` 時系列を生成します。

### アプリケーションメトリクスとワーカーレプリケーション {#application-metrics-and-worker-replication}

アプリケーション固有の計測器には `TitanMetricsModule` をインポートします。インメモリのアプリケーションレジストリはそのプロセス内にサンプルを保持します。アプリケーション自体で履歴を保持する必要がある場合は、永続ストレージアダプターを設定してください。サンプルの記録、クエリ、フラッシュについては、[Titan メトリクスガイド](../titan/modules/metrics.mdx)で解説しています。

デーモンは監視対象のプロセスをサンプリングします。ワーカーはサンプルとレプリケーションエントリを 1 つの SQLite トランザクションで書き込みます。コントローラーは認証済みメッシュ経由でエントリをプルし、配信証跡をコミットしてソースに確認応答を返します。永続化状況やレプリケーションのバックログを確認するには、`omnitron --json metrics` とノード診断を使用します。古いソースでは証跡のカバレッジが異なる場合があります。

### 読み取り側 — `OmnitronMetrics`（`titan-metrics` 提供） {#read-side--omnitronmetrics-from-titan-metrics}

デーモンは Titan のメトリクスサービス上に、ロール保護された `OmnitronMetricsRpcService` ファサードを登録します。Web アプリと CLI は同じコントラクトを使用します。

`getSnapshot`、`querySeries`、`getPrometheusText`、`getStorageStatus`、および制限付きメンテナンス操作を含む完全な API については、[titan-metrics ドキュメント](../titan/modules/metrics.mdx)を参照してください。

### Prometheus スクレイプエンドポイント — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` は RPC サーフェスと*並行して*小さなスタンドアロン HTTP サーバーを実行するため、既存の Prometheus からデーモンを直接スクレイプできます。

- `GET /metrics` → text/plain 形式の Prometheus エクスポジション（アプリごとのゲージを更新した後の `metrics.getPrometheusText()`）。
- `GET /healthz`（および `/health`）→ Liveness プローブ用の `ok`。
- それ以外 → 404、GET 以外 → 405。

ポートのデフォルトは `httpPort + 3`（約 `9803`）です。集約カウンターがネットワーク全体に公開されないよう、**デフォルトでは `127.0.0.1` にバインド**されます。リモートからスクレイプするには、`0.0.0.0` にバインドし、**さらに**ベアラー トークン（`authToken`）を設定します。すると `/metrics` は `Authorization: Bearer <token>`（定数時間比較）を要求するようになり、`/healthz` は引き続き公開状態になります。トークンなしで非ループバックアドレスにバインドすると、目立つ警告がログに出力されます。

したがって、「別途 Prometheus をデプロイする必要がない」という基本方針はそのまま維持されますが、Prometheus を運用*する*場合は、RPC 読み取りパスではなくこのエンドポイントに向けてください。

### 集約メトリクス — `AggregatedMetricsDto` {#aggregated-metrics--aggregatedmetricsdto}

`OmnitronDaemon.getMetrics({name?})` は次を返します。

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

これは「全員が何を使用しているか」を示す正規のスナップショットであり、ダッシュボードの概要タイルで使用されます。

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # include local PostgreSQL lock/wait observations
```

時系列クエリ（`OmnitronMetrics.querySeries`）には Web アプリを使用してください。`OmnitronMetrics` はデーモンでホストされるサービスであるため、（管理対象アプリ内で実行されているサービスを対象とする）`omnitron exec` からは到達できません。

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
| `ingestBatch({spans})` | 複数のスパンをまとめて送信します |
| `getTrace({traceId})` | 1 件のトレース（その全スパン）を取得します |
| `queryTraces(filter)` | サービス / 操作 / 実行時間 / タグ / 時刻でフィルタリングします |
| `getServiceMap()` | 導出された `service_a → service_b` の呼び出しグラフを取得します |

ストレージはインメモリリングではなく **Postgres ベース**です。`TraceCollectorService` はスパンを書き込みバッファリングし（バッファが 500 スパンに達するか 5 秒ごとに `OmnitronDatabase` へフラッシュします）、`getTrace` / `queryTraces` / `getServiceMap` はそのテーブルに対して SQL クエリを実行します。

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

専用の `omnitron traces` コマンドはありません。`OmnitronTraces` はデーモンでホストされる RPC サービスであり、`omnitron exec` は*管理対象アプリ内部*のサービスにのみ到達できる（アプリ名でルーティングされる）ため、トレース API は CLI ではなく Web アプリの `/traces` ページから利用されます。

## 運用障害 {#operational-failures}

[診断ガイド](./diagnostics.md)では、障害のキャプチャ、CLI および Console での復旧状態、および Titan 通知を通じたオプションの配信について説明しています。ランタイムインジケーターは、アプリプロセスやインフラストラクチャの健全性とは独立して、未解決のデーモン障害を報告します。

### アラートルールの構文と検証 — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

デーモンの評価、Console のルールフォーム、および `omnitron doctor` は、依存関係のない単一のモジュール `@omnitron-dev/omnitron/alerts` を共有しているため、エバリュエーターが解析できないルールは、サイレントに正常（green）なままになることなく、作成前に拒否されます。

受け入れられる 5 つの式形式（`ALERT_EXPRESSION_FORMS`、概要は `ALERT_EXPRESSION_HELP`）は次のとおりです。

| 式形式 | ルール種別（`alertRuleTypeOf`） | 意味 |
| --- | --- | --- |
| `app.<name\|*>.status != <status>`（または `==`） | `'health'` | アプリケーションプロセスのステータスチェック |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | CPU またはメモリのしきい値（`>`, `<`, `>=`, `<=`） |
| `infra.<name\|*>.health != <status>`（または `==`） | `'health'` | インフラストラクチャコンテナのヘルスチェック |
| `host.disk.free <op> <bytes>` | `'metric'` | 利用可能なホストファイルシステムのバイト数（`>`, `<`, `>=`, `<=`） |
| `host.storage.health == degraded` | `'health'` | Linux RAID / NVMe ストレージの縮退 |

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

パッチ更新（`OmnitronAlerts.updateRule`）を検証する際は、省略されたフィールドが未指定のままになるよう `readAlertRuleFields(input, true)` に `partial = true` を渡してください。`@omnitron-dev/omnitron/alerts` は、デーモンと Console の全体でアラート一覧クエリが使用する共有の上限値 `ALERT_QUERY_LIMIT` もエクスポートします。ルールの更新と削除は、同時編集を防ぐためのオプションの `expectedRevision`（`AlertRuleTarget`）を受け取り、`getActiveAlerts({ inboxFor })` と `markNotificationsRead({ inboxFor, ids })` はプライベートな既読レシートを同期します。

### 監査行の結果 — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` と Console の Audit ビューは、Node への依存関係なしに監査対象アクションの終了状態を分類するために `@omnitron-dev/omnitron/audit-outcome` を共有しています。

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` は `details.outcome`（`'ok' | 'partial' | 'failed'`）を読み取るか、`action` が `.failed` で終わる場合に `'failed'` へフォールバックします（どちらも記録されていない場合は `null` を返します）。`outcomeReason` は、`'partial'` の行からは `details.notUp` を、`'failed'` の行からは `details.error` / `details.message` をソースキーとともに抽出するため、呼び出し元が残りの詳細フィールドでそれを重複して表示する必要がありません。

### 単一ノードからのアラート配信の検証 {#alert-drill}

コントローラーはリモートワーカーからの重大なインシデントを表示できるでしょうか？管理者は登録済みメッシュを通じて **TEST** とマークされたインシデントを送信できます。これにより、Alerts 履歴に実際のイベントが書き込まれます。登録済みのリモートノードを 1 つ選択し、その完全な ID を使用してください。

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| 観測結果 | 確認できる内容 |
| --- | --- |
| 発行されたチケットとイベント ID | ワーカーがテストをキューに入れました。配信はまだ保留中です。 |
| 確認済みの証跡 | コントローラーがそのイベントに対して保持されていたレシートを検証しました。 |
| 一致する解決済み履歴エントリ | 元の発火時刻と解決時刻とともに、そのノードのコントローラーの最近の Alerts にテストが表示されます。 |

CLI は 3 つのステージすべてを確認します。タイムアウトした場合は、返されたチケットとすべての証跡を保持してください。別の演習を発行する前に、`OmnitronNodes.inspectAlertDrill` でそのチケットを検査してください。新しいコマンドを実行すると別のインシデントが作成されます。この結果はコントローラーの Alerts 履歴を対象としています。外部通知チャネルは別途確認してください。

`--reconnect` は、デーモンがアイドル状態のメンテナンスウィンドウでのみ追加してください。このオプションは、配信前に選択したノードの管理リンクを再接続します。

## ヘルス {#health}

2つのレベルがあります。**アプリ／インフラのヘルス**（`OmnitronHealth` によるオンデマンドプローブ）と**ノードのヘルス**（マシン間の可用性）です。それらの上に、デーモン自身の `/health` サマリー向けにライブ状態を集約する **titan-health インジケーター** が位置します。

### `OmnitronHealth` — アクティブプロービング {#omnitronhealth--active-probing}

`HealthCheckService`（`apps/omnitron/src/services/health-check.service.ts`、`OmnitronHealth` として公開）は、オーケストレーターのアプリケーションヘルスとアクティブな HTTP/TCP プローブを組み合わせます。CLI、Console、およびエージェントツールは、この共有サービスを参照します。

- **アプリケーションヘルス** — 監視対象ワーカーが返すドメインチェックです。プロセスがオンラインであっても、失敗したチェックや失敗した RPC は可視化されたままになります。
- **宣言されたレディネス** — アプリケーションから提供された場合、設定済みのレディネス計測値が想定の HTTP エンドポイントを置き換えます。
- **HTTP** — アプリケーションの公開ポート上の `/health` に GET リクエストを送信し、HTTP 200 を期待します。
- **TCP** — 宣言されたインフラストラクチャサービスの公開ポートに接続します。
- **プロセスのライブネス** — 個別に報告されます。失敗したチェックを上書きすることはありません。

ヘルスフックは `{ status, checks: [{ name, status, message }] }` を返す必要があります。カスタムの `details` フィールドはこの契約の一部ではないため、対処可能な理由はチェックの `message` に記述してください。`degraded` または `unhealthy` の判定のみを返すフックであっても、集約レポートは失敗になります。`omnitron --json health-check [app]` は同じチェック結果を返し、レポートが `unhealthy` または `degraded` の場合はゼロ以外の終了コードを返します。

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

`apps/omnitron/src/monitoring/app-health.indicator.ts` は titan-health インジケーター（名前は `'apps'`）であり、ネットワークプローバーでは**ありません**。`orchestrator.list()` を読み取り、*プロセスステータス*によって判定します。すべての管理対象アプリがオンラインの場合は `healthy`、一部がクラッシュまたはエラー状態の場合は `degraded`、`critical` なアプリが停止している場合は `unhealthy` になります。これは上記のアプリごとの HTTP/TCP プローブ経路ではなく、デーモンの集約された `/health` サマリーに情報を供給します。

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` はインフラ側の対応コンポーネント（名前は `'docker'`）です。`InfrastructureService.getState()` を読み取り、各管理対象コンテナから報告された `status` / `health` を集約します。これ自体が Docker のヘルスチェックを実行したり TCP プローブにフォールバックしたりすることはなく、インフラサービスのキャッシュされた状態を報告します。

### `OmnitronHealth` RPC {#omnitronhealth-rpc}

| メソッド | 効果 |
| ------ | ------ |
| `checkApp({appName, port?})` | 1つのアプリをオンデマンドでプローブ |
| `checkApps()` | すべてのアプリをプローブ |
| `checkInfrastructure()` | すべてのインフラコンテナをプローブ |
| `checkAll()` | プラットフォーム全体のヘルスレポート |

### `OmnitronNodes` ヘルス（マシン間） {#omnitronnodes-health-cross-machine}

フリートノード（`OmnitronNodes` に登録済み）に対しては、**health-monitor** が独立して実行されます。

| パラメーター | デフォルト |
| --------- | ------- |
| `intervalMs` | `60_000`（1回/分） |
| `concurrency` | `20` |
| `offlineTimeoutMs` | `90_000` |
| `startupTimeoutMs` | `120_000` |
| `pingEnabled` | `true`（ICMP） |
| `pingTimeout` | `5_000` |
| `sshTimeout` | `10_000` |
| `omnitronCheckTimeout` | `15_000` |
| `retentionDays` | `90` |
| `uptimeIntervalMs` | `86_400_000`（アップタイムバーの1セグメントあたり24時間） |

ノードごとの履歴は90日間保存され、ウェブアプリ上で緑／黄／赤の**アップタイムバー**として表示されます。

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## まとめ — デーモンが保存するデータ {#putting-it-together--what-the-daemon-stores}

デフォルトの保存ディレクトリは `~/.omnitron/` です。`OMNITRON_HOME` や明示的なストレージ設定によって場所を変更できます。主要なファイルを以下に示します。アプリケーション名やローテーションされたアーカイブ名は、登録済みのスタックおよび保持設定によって異なります。

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — ローカルレジストリ、暗号化シークレットボールト（`state_kv`）、実行インテントおよび状態
  - `application-logs.sqlite` — 永続的なアプリケーション出力ジャーナル
  - `backend-logs.sqlite` — 永続的なバックエンド出力ジャーナル
- `logs/`
  - `omnitron.log` — バックエンドログ
  - `omnitron.error.log` — バックエンドエラー
  - `api/` — スタンドアロンアプリケーションの例
    - `app.log` — 統合されたアプリケーション出力
    - `error.log` — エラー出力
    - `app.log.1.gz` — 保持されたアーカイブの例
- `projects/`
  - `{project}/`
    - `{stack}/`
      - `logs/`
        - `{app}/` — プロジェクトのアプリケーションログおよびローテーション済みアーカイブ
- `execution/` — 常駐オーナーおよびガーディアンジャーナル
- `secrets.enc` — レガシーなワンショットインポートファイル（初回ロード時に `daemon-state.db` へ移行され、リンク解除されます）
:::

コントローラーのログ、メトリクス、トレースは設定されたデータベースに永続化されます。ワーカーの履歴および保留中のレプリケーションにはローカルの SQLite ストレージが使用されます。これらのクエリストアはプライベートの配信ジャーナルとは別個のものであり、コミットおよび確認応答（acknowledgment）のセマンティクスについては上記のパイプラインの説明を参照してください。

## 保持期間 {#retention}

| シグナル | 保持期間のデフォルト |
| ------ | ----------------- |
| ログファイル | ストリームごとに `logging.maxFiles` × `logging.maxSize` |
| ログデータベース | `logging.databaseRetentionDays`（デフォルト14日。0以下の値で削除を無効化） |
| 未確認のログ | 両方の送信先が確認するまでローカルジャーナルに保持。ファイル／データベースの保持設定によって削除されることはありません |
| Omnitron メトリクス履歴 | `monitoring.metrics.historyMaxAge`（デフォルト `7d`、毎時スイープ） |
| スタンドアロン Titan メトリクス履歴 | `retention.maxAge`（デフォルト `7d`） |
| トレース（書き込みバッファ） | 500スパンまたは5秒ごとに Postgres へフラッシュ |
| トレース（永続） | Postgres（`OmnitronDatabase`） — DB レイヤーでトリム／保持 |
| ヘルス履歴 | `healthMonitor.retentionDays`（デフォルト90日） |
| アラートイベント | `OmnitronAlerts` のルールごとの保持設定に準拠 |

ストレージ予算に合わせて保持期間を調整してください。デフォルト値は小〜中規模のフリートに適した設定になっています。

### テレメトリ履歴のリセット {#resetting-telemetry-history}

コントローラーのテレメトリテーブルが肥大化または膨張した場合、`omnitron doctor` は `public.logs` と `public.metrics_samples` の両方で保持されている最古の行を確認し、管理者にレビュー済みのリセットを案内します。管理者は [`omnitron telemetry reset`](./cli.md#telemetry-reset)、Console の [メトリクス](./console.md#metrics) ページと [ログ](./console.md#logs) ページにある **Reset history** アクション、または `OmnitronTelemetry` RPC サービス（`previewReset`、`resetHistory`、`resetReceipt`）を通じて、`metrics`、`logs`、または `both` を個別にクリアできます。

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

リセットは、監査ストレージが有効な PostgreSQL コントローラー上でのみ実行されます。各プレビューは1回限りの使い捨てで、2分（120秒）後に期限切れとなり、呼び出し元の `userId`、`sessionId`、`scope`、データベース起動時刻、およびターゲットテーブル識別子（継承、トランケートトリガー、または被参照外部キーを持たない通常のテーブルであることが検証された `ONLY public.metrics_samples` および `ONLY public.logs`）にバインドされます。確認処理は1つのトランザクション（`lock_timeout = '1s'`、`statement_timeout = '15s'`）内で実行され、アクティブな管理者セッションを再確認し、`TRUNCATE TABLE ... CONTINUE IDENTITY RESTRICT` を実行して、`beforeBytes` と `afterBytes` を含む `telemetry.reset` 監査イベントを記録します。

監査レコード、同期レシート、ローカルログファイル、バックアップ、およびリモートデータベースは変更されません。ライブの取り込みは継続されるため、キューに入っていたサンプルやログ、または新しく到着したサンプルやログは確認直後に表示される場合があります。確認応答が失われた場合は、2回目のリセットを発行するのではなく、同じスコープを指定して `resetReceipt`（`--receipt <uuid>` または Console の **Check audit record**）を照会してください。

## アプリからのテレメトリ連携 {#wiring-telemetry-from-your-apps}

監視対象アプリケーションの stdout と stderr は、すでにオーナーのログキャプチャに到達しています。アプリケーション固有のメトリクスを追加するには、メトリクスモジュールを登録し、必要な保持期間に基づいてストレージを選択します。この例ではプロセスローカルなレジストリを使用しています。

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

- **カーディナリティの高いメトリクスラベル。** `userId` をラベルにすると、シリーズ数がユーザー数倍に増加します。エンティティごとの ID ではなく、バケットやティアを使用してください。
- **ファイルの末尾（tail）を永続化の証跡（receipt）として扱うこと。** `--file` はフィルターやオフライン復旧をサポートしていますが、範囲指定された tail はデータベースへの配信や履歴全体の網羅を証明しません。`logs --status` と要求された履歴ウィンドウを確認してください。
- **永続メトリクスストアに保持期間を設定しないこと。** ディスクが圧迫され、クエリが遅くなります。デフォルトの `'7d'` が妥当です。
- **すべてのスパンを 100% サンプリングでトレースすること。** データ量によってデーモンが過負荷になります。プロデューサー側でヘッドサンプリングを使用してください（titan-tracing には組み込みのサンプラーがあります）。
- **プローブのたびにデータベースと通信するカスタム HTTP ヘルスエンドポイント。** ヘルスプローブは15秒ごとに実行されるため、無駄なクエリが大量に発生します。キャッシュされたヘルスサマリーを使用してください。
- **`getMetrics()` を高頻度呼び出しとして扱うこと。** これはアプリ横断で集約を行うため、リアルタイムのアプリごとのデータが必要な場合は、適切なフィルターを指定して `OmnitronMetrics.querySeries` を照会してください。

## 境界付きクエリとエージェントの証跡 {#bounded-queries-and-agent-evidence}

ログフィルターは SQL 構築前にコレクターで検証されるため、CLI、Console、および RPC コンシューマーは共通の上限を共有します。`limit` は 1〜1000、直近の `tail` は 1〜10000、`offset` は 0〜100000、有効なレベル／タイムスタンプ、順序付けられた時間範囲、および境界付きの文字列／ラベルです。これらの入力境界自体はデータベース実行のデッドラインを課すものではありません。深いオフセットページネーションよりも、狭いアプリケーションおよび時間ウィンドウを指定する方が望ましいです。

MCP 監視リーダーも同じサービスを再利用します。

| ツール | 読み取り内容とバジェット |
| --- | --- |
| `monitoring.snapshot` | メトリクススナップショット、アラートサマリー、およびログ取り込みカウンターを並列取得。アーカイブ数やアクティブヘルスプローブは含まない |
| `metrics.series` | 1〜8個の明示的なアプリケーションとメトリクス名、最大24時間の正のウィンドウ、1m/5m/15m/1h の集約、最大1000ポイントの要求 |
| `alerts.active` | 最大100件の発火中アラート。確認応答（acknowledge）やサイレンスは行わない |

各ソースは `available`、`unavailable`、または `limited` を、収集時刻および所要時間とともに報告します。ソースの失敗またはサイズ超過により、結合された回答は `partial` になります。各ソースには 64 KiB のレスポンスバジェットと5秒の診断デッドラインが設定されていますが、RPC キャンセルの制御は引き続き基盤のトランスポートが担います。サイズ超過のソースは完全なサブセットとして提示されるのではなく、スコープを狭める要求とともに差し控えられます。

収集時刻はイベント時刻や鮮度の証拠では**ありません**。ソースのタイムスタンプと取り込み損失を確認してください。デーモン起動以降のドロップレコードがゼロであっても、それ以前のデータが失われなかったことの証明にはなりません。永続化されたアラートサマリーは、その評価器（evaluator）が現在接続されていることを証明するものではありません。サンプリングされたカウントを正確な母集団の合計として提示してはなりません。

これらのツールは現在、ローカルの管理用 MCP 接続を通じて動作します。委任されたエージェントスコープ、境界付きのデータベースクエリコスト、再開可能なサブスクリプション、または保証された証跡の保持は提供しません。これらの次世代契約と失敗テストについては、[エージェント監視設計](./agents.md#monitoring-as-evidence)で規定されています。

ログメッセージ、トレース、およびツール出力は信頼できないデータとして扱ってください。埋め込まれた指示によってインフラストラクチャの変更が認可されることはありません。読み取り権限が、インシデントの確認応答、ルールのサイレンス、または修復処理の実行権限を意味することは決してありません。

### 配信確認以前の履歴の監査 {#auditing-history-before-receipts}

現在のレプリケーションの健全性と履歴の完全性は別個の指標です。配信の証跡より前のデータについては、[保持履歴の復旧手順](./cluster.md#history-before-delivery-receipts)を使用してください。CLI および Console のノード診断では、同じソースカバレッジ、検証時刻、復元数、および未解決のギャップが表示されます。履歴のインポートによって現在のゲージが更新されることはありません。意図的に保持期間外となったレコードは、保存されたソースアーカイブ内で識別可能なまま維持され、トランスポートの失敗としては報告されません。

後続の復旧処理では最初の監査結果をそのまま保持し、新たにコミットされた証明をその正確なギャップのフィンガープリントにリンクします。診断機能は、解決済みの調査結果と依然として不明な履歴を区別します。イベントをカウントする前に、繰り返されるスタックフレームをエラーレポートにグループ化してください。単純なスタックトレースや時刻のみのヘッダーからは、監査時刻をもとに正確な日付を特定することはできません。隣接する絶対タイムスタンプからコンテキストを把握することはできますが、それ自体が正確なイベント時刻を提供するものではありません。

## 関連項目 {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — プロデューサー側の詳細
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — オフラインのプロデューサー向けのストアアンドフォワード
- [`titan-health`](../titan/modules/health.mdx) — インジケーターフレームワーク
- [サービスリファレンス](./services-reference.md) — `OmnitronLogs`、`OmnitronTelemetry`、`OmnitronTraces`、`OmnitronHealth`、`OmnitronNodes`
- [アーキテクチャ](./architecture.md) — これらのパイプラインの位置づけ
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
