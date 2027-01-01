---
sidebar_position: 10
id: "ja/omnitron/observability"
slug: "/ja/docs/omnitron/observability"
title: "オブザーバビリティ"
description: "ログ、メトリクス、トレース、ヘルスシグナルが Omnitron を通じてどのように流れるかを解説します。"
locale: "ja"
canonicalId: "omnitron/observability"
canonicalSha256: "f2cdccdbfe8b4c4f"
---

# オブザーバビリティ {#observability}

監視対象のアプリケーションは、Titan および Omnitron を通じてログ、メトリクス、トレース、ヘルスシグナルを出力できます。利用可能なシグナルは、アプリケーションのモジュール、計装（インストルメンテーション）、および設定されたストレージによって決まります。デーモンが稼働していることは、計装が完了していることを意味するわけではありません。ベースライン構成では、Prometheus、Loki、Tempo を別途デプロイする必要はありません。

このページでは、これらのパイプラインをエンドツーエンドで説明します。問題が発生した際に、どの設定項目を調整し、どのストレージを確認すればよいかを把握できるようにすることが目的です。

検証対象：`apps/omnitron/src/{observability,monitoring,services}/`

## 4つのパイプライン {#the-four-pipelines}

| シグナル | 所有者 | ストレージ | 公開インターフェース |
| ------ | ----- | ------- | -------- |
| **ログ** | Titan PM キャプチャ + `LogManager` + `LogCollectorService` | プライベートな SQLite 配信ジャーナル、アプリごとのファイル、PostgreSQL/SQLite の `logs` | RPC：`OmnitronLogs.queryLogs` / `streamLogs` |
| **メトリクス** | `MetricsBridge`、Titan ストレージおよび `OmnitronSync` | コントローラーでは PostgreSQL、ワーカーでは SQLite の履歴とアウトボックス | CLI および Console から `OmnitronMetrics` をクエリ |
| **トレース** | `OmnitronTraces`（`TraceCollectorService`） | Postgres（`OmnitronDatabase`）、書き込みバッファリングあり | RPC：`ingestSpan`、`ingestBatch`、`getTrace`、`queryTraces`、`getServiceMap` |
| **ヘルス** | `OmnitronHealth`（アプリ/インフラプローブ） + `OmnitronNodes` ヘルスモニター（フリート） | state-store / ノード履歴内のローリングウィンドウ | RPC：`OmnitronHealth.checkApp` / `checkAll`、`OmnitronNodes.getCheckHistory` / `getUptimeBar` |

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

Titan PM は、プールによって置き換えられるワーカーを含め、準備完了（readiness）の前に出力キャプチャをインストールします。1つの UTF-8 リーダーが、スポーンから EOF まで各パイプを処理します。初期化に失敗した場合でも、出力がストレージに到達する前に `WorkerHandle` が存在している必要はありません。異なるプロセスインスタンスからの標準出力（stdout）と標準エラー出力（stderr）は個別に組み立てられます。同じ正規レコード（canonical record）がファイル、データベース、レプリケーションに供給されます。

ローカルの配信ファイルは、設定された Omnitron ストレージディレクトリ配下の `data/application-logs.sqlite` および `data/backend-logs.sqlite` です。これらは `synchronous=FULL` とプライベート権限を設定した SQLite WAL を使用します。保留中のメッセージと確定済みレコードは、プロセスの置き換え後も保持されます。未確認（unacknowledged）のログに対して、古い順の削除（oldest-first eviction）は適用されません。リカバリ処理は、PID だけでなく、書き込み元のホスト起動およびプロセス開始 ID を確認します。未完了のレコードを定期的に再確認するため、ハンドオフ後に以前のバックエンドが停止しても、次の再起動まで放置されることはありません。元の書き込み元の生存期間を検証できない場合、それらのバイト列は明示的な診断情報とともに保留状態のまま維持され、書き込み元がまだ組み立てている可能性がある間は確定されません。macOS では、すべてのプロセスリーダーがブートセッション UUID と UTC で明示的にキャプチャされた生成タイムスタンプを使用します。レガシータイムスタンプにはタイムゾーンが保持されていなかったため、表現形式の変更やレガシー/UTC ID の混在だけでは書き込み元の終了を証明できません。ネイティブの終了またはホスト起動の変更が検証されるまで、未完了バイト列は保留のまま残ります。キャプチャがジャーナルに書き込めない場合、パイプは一時停止され、同じフレームがリトライされます。ストレージの空き容量を監視してください。バックプレッシャーにより、満杯のパイプへ書き込みを続けるアプリケーションが最終的にブロックされる可能性があります。

データベースのレスポンスは、囲んでいるトランザクションがコミットされた後にのみ確認応答（acknowledge）されます。PostgreSQL の確認には、`synchronous_commit=on`、`fsync=on`、`full_page_writes=on`、およびログ記録される（logged）`logs` テーブルが必要です。永続的な SQLite では、`FULL`/`EXTRA` を設定した WAL、または `EXTRA` を設定したディスクロールバックジャーナルが必要です。スレーブのローカル行とレプリケーションのアウトボックスは1つのトランザクションを共有します。リトライ時も元の ID が維持され、既存の ID に対して競合するコンテンツがある場合は上書きされることなく保持・報告されます。

データベースおよびアウトボックスの失敗では、空のメッセージを持つ `AggregateError` の根本的な接続失敗を含め、Titan の境界付き診断フォーマッターが使用されます。一般的な認証情報の形式はマスク（redact）されます。確認応答に失敗すると現在のドレインは拒否され、後のリトライのために同じレコードが保持されます。オーナーの確認応答やシャットダウン中に即座にループすることはありません。CLI の取り込みステータス（ingestion status）と Console は同じ読み取り結果を使用し、取り込み失敗、ローカルジャーナル失敗、オーナージャーナル失敗を個別に表示します。古いバックエンドから報告された空のエラーも同様に失敗として扱われ、詳細が利用できない旨の明示的な通知が付与されます。

ファイルへの射影（file projection）には独自の確認応答があります。追記する前に、ジャーナルはファイル ID と元のオフセットを記録します。クラッシュ後は、一致する完全なバイト列が1回だけ受け入れられ、部分的な追記であることが証明された場合はそのオフセットからリプレイされます。無関係なバイト列や置き換えられたバイト列がある場合は診断情報が出力され、データはそのまま保持されます。ローテーションと圧縮は追記と直列化されます。ファイル保持ポリシーは `maxSize`/`maxFiles` に従って確認済みの履歴アーカイブを削除する場合がありますが、保留中の配信レコードを削除することはありません。

### 時刻と複数行メッセージ {#time-and-multiline-messages}

- 構造化メッセージは、指定されたタイムスタンプを保持します。PostgreSQL はマイクロ秒単位で保存し、元のタイムスタンプもキャプチャメタデータ内に保持されます。順序付けのために端数の秒を捏造することはありません。キャプチャシーケンスと安定した ID はイベント時刻とは独立しています。
- 非構造化メッセージには、親プロセスがパイプから最初に読み取った時刻が付与されます。これはキャプチャ時刻であり、子プロセスがそのテキストを生成した時刻を証明するものではありません。レコード詳細では `reported`、`captured`、`inferred`、またはレガシーの `observed` 時刻が識別されます。
- JSON Lines は明示的な境界を定義します。インデントされた継続行および連続する非構造化の標準エラー出力は、次の構造化境界または 100 ms のアイドル時間までプロセス/ストリームごとに組み立てられます。任意のプレーンテキスト出力には汎用的なメッセージ境界プロトコルがないため、アプリケーション定義の正確な境界が必要な場合は改行区切りの構造化 JSON を使用してください。
- 保留中の複数行レコードは、受け入れ済みとみなされる前にジャーナルに記録されます。オーナーが中断された場合でも、それらのバイト列は復旧可能です。256 KiB を超える物理行ではリンクされたフラグメントが使用され、サイズ超過の複数行レコードは継続参照を保持します。フラグメント境界は明示的なメタデータであり、テキストが破棄されるわけではありません。
- 時刻のみのプリティヘッダー（time-of-day-only pretty headers）には日付の推論が必要です。日付のない過去の出力は不確実なまま扱われ、この実装では古いファイルに対して遡及的にタイムスタンプを捏造することはありません。

### ファイルと起動時の失敗 {#files-and-startup-failures}

スタンドアロンアプリは `logs/{app}/app.log` に書き込み、プロジェクトアプリは `projects/{project}/{stack}/logs/{app}/app.log` に書き込みます。error および fatal レコードは `error.log` にも書き込まれます。JSON ファイルには `_omnitron` キャプチャメタデータが含まれます。デーモンは `logs/omnitron.log` に書き込みます。デフォルトは引き続き `level: info`、`maxSize: 50mb`、`maxFiles: 10`、`compress: true` であり、アプリごとの上書きには `observability.logging` を使用します。

ネイティブのエントリーガードは、Titan が利用可能になる前のインポートおよび初期化を保護します。これらは UTC 時刻、ID、コンポーネント、スタックを含む1つの構造化エラーを標準エラー出力に同期的に報告し、`$OMNITRON_HOME/data/startup-failures` 配下にプライベートなソースファイルを保存します。次に正常に動作するバックエンドが、アトミックなインポートチェックポイントとともに永続ジャーナルを通じてそれらのファイルをインポートします。再起動を繰り返しても行は重複しません。これらのソースファイルは証跡として保持してください。ストレージ障害が発生した場合でも、標準エラー出力が利用可能な最終出力先として残ることがあります。

インメモリのテイル（tail）は、サイズ制限付きの利便性重視のビューです。データベースの履歴、永続的な保留配信、ローテーションされたファイルにはそれぞれ異なる保持期間と可用性があり、ライブウィンドウがいっぱいであっても他にレコードが存在しない証拠にはなりません。

`LogManager.dispose()` 中のファイル射影にはデフォルトで5秒のバジェットが設定されており、`LogManagerConfig.shutdownProjectionTimeoutMs` で構成できます。処理中のレコードはジャーナルが閉じる前に完了し、バジェットが期限切れになると次のレコードは延期されます。これによりバックログのドレイン時間に上限が設けられますが、ハングした OS の I/O 呼び出し自体を制限するものではありません。延期されたレコードと追記インテントは SQLite に残り、次回の起動後に同じ ID とオフセットでリプレイされます。並行して破棄（dispose）を呼び出した処理は、同じ完了処理を待機します。これにより、派生ファイルの大きなバックログがオーナーのシャットダウン受領を無期限に引き留めるのを防ぎ、未書き込みのレコードを破棄したり確認応答済みにしたりすることはありません。破棄処理以外での明示的な `flush()` は、引き続きファイル射影の完了を待機します。

### オーナーおよびスーパーバイザージャーナル {#owner-and-supervisor-journals}

常駐実行オーナーは、バックエンドが置き換えられた場合でもワーカープールを所有します。
その構造化された stdout には、ワーカーの置換理由（`max_lifetime`、
`request_count`、`memory_limit`、`memory_warning`）やプロセス終了が含まれます。
stderr のみを保持すると、JSON ロガーによって出力されたエラーを含め、これらのイベントが失われます。

生成された launchd ジョブは、stdout と stderr の両方を保持します。常駐モードでは、
オーナーは `$OMNITRON_HOME/execution/owner-service.log` に、バックエンドガーディアンは
`$OMNITRON_HOME/execution/supervisor.log`（上書きされている場合は設定された実行ディレクトリ配下）に
書き込みます。プログラムによるユニットのレンダリングでは個別の `stdoutLog` を設定できますが、
それ以外の場合は両方のストリームが `stderrLog` を共有します。破棄パス、相対パス、および制御文字を
含むパスは拒否されます。生成された systemd ユニットは、両方のストリームを明示的にジャーナルへルーティングします。

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

これらのネイティブのスーパーバイザージャーナルは、アプリケーションログアーカイブおよびその保持ポリシーとは
独立しています。ホストのジャーナル保持設定またはファイルローテーションをこれらに適用してください。
インストール済みのユニットを編集しても、実行中プロセスのファイル記述子は再接続されません。
新旧の定義を確認し、元のランタイムおよびプライベート設定を保持したうえで、制御されたオーナーの
再起動をスケジュールしてください。これにより、オーナーのアプリケーションも再起動されます。
バックエンドのみのハンドオフでは、オーナーのロギングは変更されません。古いユニットによって
すでに破棄されたレコードを再構築することはできません。

### `OmnitronLogs` RPC {#omnitronlogs-rpc}

| メソッド | 効果 |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | フィルタリングしてエントリを返します（注：全文検索フィルタは `grep` ではなく `search` です。`limit` / `offset` でページングします） |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | 最新の `tail` 件のエントリ（デフォルトは 100）を時系列順で返します — 準リアルタイムのテーリングにはポーリングを使用します |
| `getLogStats()` | 正確な保存件数とアーカイブ範囲を返します。ポーリング用のヘルスチェックではなく分析クエリです |
| `getIngestionStats()` | キャプチャ機能、永続化待ちのレコード数/バイト数、オーナーエラー、最後に確定された DB コミット、および最後の書き込み失敗を返します。ポーリング負荷は低コストです |

`streamLogs` はプッシュ型サブスクリプションではなく、ポーリングに適した「最近のエントリ」を取得する
呼び出しです。`since` にはそのタイムスタンプ境界が含まれるため、行 ID で重複排除を行ってください。レスポンスは `tail` によって上限が制限されるため、完全な履歴期間やライブテールを超えるバーストを調査する場合は `queryLogs` を使用してください。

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

Console の **Logs** と `omnitron logs --status` は、どちらも `OmnitronLogs.getIngestionStats()` の同じ読み取り値を使用します。ローカル起動時の stdout/stderr ファイルも `OmnitronLogs.readLocalLaunchLogs(...)` を通じて読み取ることができます。このステータスは接続されているバックエンドの状態を示すものであり、ログテーブルでリモートノードを選択しても、ローカルの取り込みカウンターがリモートの証跡に変わるわけではありません。リモート配信パスについては、ノードレプリケーションの診断情報を確認してください。

`lastCommitAt` はデータベースへのコミットが成功した時刻であり、最新イベントのタイムスタンプではありません。`journal.pending` には配信待ちのレコードが含まれ、`journal.assembling` は結合処理中のメッセージを識別します。`ownerPending` は観測されたオーナーのバックログです。`lastError`、`ownerError`、およびジャーナルエラーは障害の原因を示します。利用不可または古いバックエンドにおけるゼロ値を証跡の代わりとすることは決してできません。カウンターはこのコレクターの生存期間における値を示すものであり、過去のデータが一度も失われていないことの証明ではありません。

`capture: legacy-owner` は、実行中のオーナーに永続化プロトコルが備わっていないことを明示的に意味します。バックエンドのみの更新では、古い切り捨て処理、揮発性のイベントバックログ、または欠落したパイプタイムスタンプを修復することはできません。オーナーを更新するには、承認されたアプリケーションの再起動が必要です。サイレントロールバックとしてレガシーバックエンドと新しいオーナーを組み合わせて使用しないでください。すべてのジャーナルを保持したまま、一致するオーナーとバックエンドのペアを復元してください。

レガシーオーナーを置き換える前に、正確なオーナー/バックエンドのリリースペア、
スーパービジョン設定、アプリケーションインベントリ、再起動設定、およびオンライン
SQLite バックアップを保存してください。候補版とロールバック版は同じ依存関係クロージャで準備してください。
アプリケーションを停止する前に、候補版、ホストの実際の Node 実行可能ファイルとプリロード引数、
およびデーモンの作業ディレクトリを使用して、分離されたプロセスでブートストラップ宣言を
読み取ってください。パッケージのインポートチェックだけでは、子プロセスの読み込みは検証されません。
デーモンが作業ディレクトリを変更する場合でも、フレームワークのプリロードはインストールされた
ランタイムから解決される必要があります。アプリケーション定義から参照されるディレクトリを保持してください。
アプリケーションをグレースフルにドレインし、両方のスーパーバイザーを停止し、レビュー済みの
1 つのペアとしてオーナーとバックエンドを置き換えた後、保存したインベントリと監視状態を復元してください。
オーナーの再起動では既存のパイプやワーカースレッドを引き継ぐことができないため、通常のバックエンド
ハンドオフがシームレスであっても、制御されたアプリケーションのメンテナンスウィンドウが必要です。

CLI と Console の両方が永続化キャプチャを報告し、データベースに確定済みコミットがあり、
オーナー/ジャーナルのエラーがなく、保留中のレコードが確認応答された後にのみ、移行を承認してください。
アプリケーションの健全性、RPC/レプリケーションの進捗状況、およびイミュータブルな実験 ID は
個別のチェックとして検証してください。プロセスが実行中であることだけでは不十分です。
ロールバックでは、現在のすべてのデータと配信ジャーナルを保持したまま、保存されたリリースペアと
スーパービジョン設定を復元します。新しい書き込みの上に古いデータベーススナップショットを復元しないでください。
元のキャプチャ証跡を持たない過去のレコードは、アップグレード後もその制約を引き継ぎます。
ラベルを付け直しても元のタイムスタンプを再構築することはできません。

コンパクトなログ行にはイベント時刻が表示されます。展開されたメタデータには、キャプチャ ID、プロセス、ストリーム、シーケンス、完全なタイムスタンプ、および時刻基準（time basis）が含まれます。CLI の JSON にも同じメタデータが含まれます。`LogEntryDto.timestamp` は互換性のためにエポックミリ秒のまま維持されます。元の小数点以下の精度を確認するにはメタデータを使用してください。

## メトリクス {#metrics}

### フロー {#flow}

デーモンは Titan を通じてプロセスの観測データを収集します。ワーカーのサンプルは、1 つの SQLite トランザクション内でローカル履歴とレプリケーションアウトボックスに記録されます。コントローラーは保留中のエントリを取得し、結果の履歴を PostgreSQL に書き込みます。CLI と Console は同じストレージ診断情報を読み取ります。[メトリクスデータフロー](./architecture.md#data-flow--metrics-aggregation)を参照してください。

### メトリクスの永続化と確定 {#metric-persistence-and-confirmation}

デーモンのメトリクス履歴では Titan の SQL アダプターを使用します。マスターでは PostgreSQL、更新されたスレーブデーモンでは SQLite が使われます。Console の履歴クエリ、CLI の診断、および `metrics-storage` ヘルスインジケーターはすべてその同じストアを参照します。書き込み専用の別テーブルは維持されません。

- ローカルの収集呼び出しは計測値をキューに入れます。`flush()` は選択されたストレージがキュー内の書き込みを完了したことを確定し、`recordDurable()` は永続的なコミットレシートを返すか、または拒否します。
- スレーブは各メトリクスとそのレプリケーションアウトボックスエントリをアトミックにコミットします。保留中のキューはデーモンの置き換えやデータベースの再接続を経ても失われません。
- マスターは受信したメトリクスと `sync_ingested` の結果をアトミックにコミットします。応答が欠落した場合、同じソースエントリは保留中のまま残り、リプレイ時にはメトリクスを二重に書き込むことなく既存の結果を返します。
- 元のサンプルタイムスタンプとソースノードラベルは転送後も保持されます。各ポーリングサイクルでは 1 つのプロセスサンプラーのみが実行され（重複する同時サンプラーを防止）、ライブの Prometheus レジストリは未確認のステージング値ではなく、レプリケーションによってコミットされた正確なサンプルを公開します（これは履歴データベースではありません）。低速な書き込みによって PostgreSQL の保持期限処理が延期された場合、期限超過のクリーンアップは再試行前にレプリカコミット間のローカルライター／バックログの静穏区間をプローブします。

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

最初のコマンドには `storage.status` と、Console の Metrics ページに表示されるものと同じサマリー／詳細が含まれます。CLI と Console のどちらも、`@omnitron-dev/omnitron/metrics-storage-reading` の `metricsStorageReading(status, now?)` を通じて `MetricsStorageStatus` を解釈し、`{ severity, summary, detail }` を返します。これにより、永続ストレージ・揮発性ストレージ・不明なストレージ、キュー内のサンプル数／バイト数、完了した書き込み数、エラー、保持処理の失敗（延期された PostgreSQL の vacuum／WAL／時間バジェットパスを含む）、意図的なアーカイブサンプリング（`sampledOut` は `issues` で警告を発生させずに `detail` へ `"<N> periodic readings kept live only by archive policy"` を追記します）、および既知の損失（`droppedSamples`）を区別します。収集／書き込みカウンターは、確定したリトライを含め現在の MetricsService インスタンスの状態を表します。インポートされた履歴と受信レプリケーションコミットにはそれぞれ独自の証跡があり、レプリケーションレシートカウンターはディスク上の追跡エポックを保持します。RPC 呼び出しの成功や空のキューをデータベース確定の代替とみなすことはありません。

#### 仮想ホストのリザーブ保護と適応型アーカイブ間隔 {#virtual-host-reserve-protection}

仮想 `storageRoots` が設定されたマネージドマスターデーモン（[ストレージルートとバッチ予約](./infrastructure.md#storage-roots-and-batch-reservations)を参照）では、DI コンテナは通常の `PostgresMetricsStorage` ではなく `ControllerMetricsStorage` を接続します。

- **書き込み前のホストリザーブガード**: PostgreSQL のメトリクス書き込みまたはレシートトランザクションを開始する前に、コントローラーは `vm` と `backing` の両ストレージルートを再確認し（ポリシーダイジェストが未変更であることと `< 30_000 ms` 以内の新しい観測値であることを要求）、未決済のバッチストレージ予約（`reservedHostBytes`）を差し引いたうえで、両ボリュームで**各ボリュームのリザーブの `1/16`** を上回る残余ヘッドルームを要求します。いずれかのボリュームがそのウォーターマークを下回るか、観測値が欠落または期限切れの場合、PostgreSQL トランザクションを開始せずに書き込みを延期します。自動しきい値フラッシュはスケジュールされた `flushInterval` へバックオフする一方、保持期間のスイープ（`cleanup`）は継続して実行されます。バッファがオーバーフローすると `droppedSamples` がインクリメントされます。
- **ヒステリシス付き適応型アーカイブ間隔**: 最初は保守的なプレッシャーモード（繰り返しのデーモン、アプリ、状態、および Prometheus スクレイプゲージに対して `60_000 ms` のアーカイブ間隔）で開始し、`vm` と `backing` 全体の最小ヘッドルームが**リザーブの `3×`** に達するとフル頻度（デーモン／アプリ／状態ゲージは `0 ms`、Prometheus スクレイプゲージは `5_000 ms`）へ切り替え、**リザーブの `2×`** 未満になるとプレッシャーモードへ戻ります。
- **常時アーカイブされるシグナルとライブ鮮度**: 状態変化（`app_status`、`app_restarts`、`app_instances`、リクエスト／エラーカウンター）、稼働時間リセット、呼び出し元 ID 付きサンプル、`recordTyped`、および `recordDurable` は常にサンプリングをバイパスします。省略された定期観測値は `sampledOut` をインクリメントします（`droppedSamples` は決して増やしません）が、書き込みバッファが満杯のときでも `getLatest()` と `getSnapshot()` が最新状態を保てるよう、インメモリライブキャッシュ（上限 `10_000` エントリ、`evictApp` 時にクリア）の更新は継続して行われます。

マイグレーション `015_persistent_metrics` は、Omnitron の既存の Kysera ベースのマイグレーションライフサイクルを通じて Titan の `metrics_samples` テーブルとインデックスを作成します。常駐バックエンドの場合は、ハンドオフ前にレビュー済みの追加的スキーマ移行を準備・適用し、その正確なロールバックランタイムとレシートを保持してください。バックエンドをロールバックするためにダウンマイグレーションを実行しないでください。スレーブの更新ではローカルの SQLite スキーマ初期化処理を使用します。アプリケーションに Kysera への直接の依存関係は不要です。

古い未検証のレシートは履歴の証跡として保持されます。アップグレードによってそれらを後から証明することはできません。`omnitron --json node reconcile <node>` は保持されているメトリクスペイロードとデータベースを比較し、`--restore` は欠落したサンプルを明示的に修復して新しいコミット証明を記録します。元の主張内容は変更されません。Console と CLI はその後の検証／復元結果を別個に表示します。[リコンシリエーションの制限とリカバリー](./cluster.md#reconcile-historical-metric-receipts)を参照してください。マスターを更新すると新しい配信に対する確定処理は即座に改善されますが、ソース側のポーリングプロデューサーがアトミックなアウトボックスへ切り替わるのは、そのバックエンドが更新された後になります。

通常の収集バッファは上限があり、コミット前は揮発性です。デフォルトは 50,000 サンプル／16 MiB であり、オーバーフローは報告されるものの、永続化済みとして確認応答されることはありません。チャート履歴は Titan の保持ポリシーに渡される `monitoring.metrics.historyMaxAge`（デフォルト `7d`）を使用します。たとえば、`historyMaxAge: '24h'` は 1 日分を保持します。レガシーの数値フィールド `monitoring.metrics.retention` は SQL 履歴を制御しません。チャート履歴のプルーニングと配信済みレプリケーションエントリのプルーニングは別個の操作です。永続呼び出し、データベース設定、クエリバジェット、およびオプションのストレージアダプターについては、[Titan メトリクスコントラクト](../titan/modules/metrics.mdx)を参照してください。

### プロデューサー側 — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` はデーモン内のブリッジであり、次の役割を担います。

- デーモンサービス間で共有される `MetricsService` をホストします。
- デーモン内部のメトリクス（RPC 呼び出し回数、アプリ監視イベント、インフラリコンサイラーの結果）をアプリ側メトリクスと同じ間隔でストレージにプッシュします。
- アプリごとの系列と並行してデーモンレベルの `omnitron_*` 系列を生成し、`refreshAppGauges()` 内の 1 回のタイムスタンプ付き `recordBatch()` 呼び出しでアプリごとの Prometheus スクレイプゲージを公開します。これにより、アーカイブ書き込みをストレージポリシーで制限しつつ、ライブゲージを最新状態に保ちます。

### アプリケーションメトリクスとワーカーレプリケーション {#application-metrics-and-worker-replication}

アプリケーション固有の計測器には `TitanMetricsModule` をインポートします。インメモリのアプリケーションレジストリはそのプロセス内でサンプルを保持します。アプリケーション独自の履歴保持が必要な場合は、永続ストレージアダプターを設定してください。サンプルの記録、クエリ、およびフラッシュについては、[Titan メトリクスガイド](../titan/modules/metrics.mdx)で解説しています。

デーモンは監視対象のプロセスをサンプリングします。ワーカーは 1 つの SQLite トランザクション内でサンプルとレプリケーションエントリを書き込みます。コントローラーは認証済みメッシュ経由でエントリを取得し、配信証跡をコミットしてソースに確認応答を返します。永続化状況とレプリケーションのバックログを検査するには、`omnitron --json metrics` およびノード診断を使用します。古いソースでは証跡のカバレッジが異なる場合があります。

### 読み取り側 — `OmnitronMetrics`（`titan-metrics` より） {#read-side--omnitronmetrics-from-titan-metrics}

デーモンは Titan のメトリクスサービス上に、ロール保護された `OmnitronMetricsRpcService` ファサードを登録します。Web アプリと CLI は同じコントラクトを使用します。

`getSnapshot`、`querySeries`、`getPrometheusText`、`getStorageStatus`、および制限付きメンテナンス操作を含む API の全容については、[titan-metrics ドキュメント](../titan/modules/metrics.mdx)を参照してください。

### Prometheus スクレイプエンドポイント — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` は RPC サーフェスと*並行して*小型のスタンドアロン HTTP サーバーを実行するため、既存の Prometheus からデーモンを直接スクレイプできます。

- `GET /metrics` → text/plain 形式の Prometheus エクスポジション（単一バッチでアプリごとのゲージを更新した後の `metrics.getPrometheusText()`）。`ControllerMetricsStorage` のもとでは、並行する `/metrics` スクレイプでもライブのエクスポジションを最新に保ちつつ、`omnitron_app_*` ゲージのアーカイブ永続化は十分なヘッドルームがある場合は最大 `5 s` に 1 回、ディスクプレッシャー下では `60 s` に 1 回へ制限されます（ステータス遷移、再起動の変化、稼働時間リセットは即座に記録されます）。これらのエクスポーター系列は `acceptsSnapshotMetric` からも除外されているため、`/metrics` のスクレイプによって `getLatest()` / `getSnapshot()` 内のプロセス生存状態が偽装または更新されることはありません。
- `GET /healthz`（および `/health`） → Liveness Probe 向けの `ok`。
- それ以外 → 404、GET 以外 → 405。

ポートのデフォルトは `httpPort + 3`（≈ `9803`）であり、集計カウンターがネットワーク全体に公開されないよう**デフォルトでは `127.0.0.1` にバインド**されます。リモートからスクレイプするには、`0.0.0.0` にバインド**したうえで**ベアラートークン（`authToken`）を設定してください。設定すると、`/metrics` では `Authorization: Bearer <token>`（定数時間比較）が必要になり、`/healthz` は公開のままとなります。トークンなしで非ループバックアドレスにバインドすると、目立つ警告がログに出力されます。

したがって、「別途 Prometheus をデプロイする必要はない」という基本方針はそのまま維持されますが、*実際に* Prometheus を運用する場合は、RPC 読み取りパスではなくこのエンドポイントを指定してください。

### 集計メトリクス — `AggregatedMetricsDto` {#aggregated-metrics--aggregatedmetricsdto}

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

これは「各プロセスが現在どれだけリソースを使用しているか」を示す正規のスナップショットであり、ダッシュボードの概要タイルで使用されます。

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # local PostgreSQL lock/wait, databaseBytes, relation and metrics_samples index sizes
```

`--local-postgres-waits` は、データベース全体の `databaseBytes` を計算する前にリレーションサイズ（`metrics_samples`、`logs`、`sync_ingested`）と個々の `metrics_samples` インデックスサイズおよびスキャン回数を計測するため、データベース全体のタイムアウトによってテーブル単位やインデックス単位の計測結果が破棄されることはありません。

時系列クエリ（`OmnitronMetrics.querySeries`）には Web アプリを使用してください。`OmnitronMetrics` はデーモンホスト型のサービスであるため、マネージドアプリ内で実行中のサービスを対象とする `omnitron exec` からは到達できません。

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
| `ingestSpan(span)` | 1 つのスパンをプッシュ |
| `ingestBatch({spans})` | 複数のスパンをプッシュ |
| `getTrace({traceId})` | 1 つのトレース（そのすべてのスパン） |
| `queryTraces(filter)` | サービス / 操作 / 所要時間 / タグ / 時間でフィルタリング |
| `getServiceMap()` | 導出された `service_a → service_b` コールグラフ |

ストレージはインメモリリングではなく **Postgres ベース** です。`TraceCollectorService` はスパンを書き込みバッファリングし（バッファが 500 スパンに達するか 5 s ごとに `OmnitronDatabase` へフラッシュ）、`getTrace` / `queryTraces` / `getServiceMap` はそのテーブルに対して SQL クエリを実行します。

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

専用の `omnitron traces` コマンドはありません。`OmnitronTraces` はデーモンホスト型の RPC サービスであり、`omnitron exec` は*マネージドアプリ内の*サービスにしか到達しない（アプリ名でルーティングされる）ため、トレース API は CLI からではなく Web アプリの `/traces` ページから利用されます。

## 運用上の障害 {#operational-failures}

[診断ガイド](./diagnostics.md)では、障害の記録、CLIおよびConsoleにおける復旧状態、ならびにTitan通知によるオプションの配信について説明しています。ランタイムインジケーターは、アプリケーションプロセスおよびインフラストラクチャの健全性とは独立して、未解決のデーモン障害を報告します。

### アラートルールの構文と検証 — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

デーモンによる評価、Consoleのルールフォーム、および`omnitron doctor`は、依存関係のない単一のモジュール`@omnitron-dev/omnitron/alerts`を共有しているため、エバリュエーターが解析できないルールは、暗黙的に正常（グリーン）のまま放置されるのではなく、作成前に拒否されます。

受け入れられる5つの式形式（`ALERT_EXPRESSION_FORMS`、`ALERT_EXPRESSION_HELP`に要約）は次のとおりです。

| 式形式 | ルールタイプ（`alertRuleTypeOf`） | 意味 |
| --- | --- | --- |
| `app.<name\|*>.status != <status>` (または `==`) | `'health'` | アプリケーションプロセスのステータス確認 |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | CPUまたはメモリのしきい値（`>`, `<`, `>=`, `<=`） |
| `infra.<name\|*>.health != <status>` (または `==`) | `'health'` | インフラストラクチャコンテナのヘルスチェック |
| `host.disk.free <op> <bytes>` | `'metric'` | ホストファイルシステムの利用可能バイト数（`>`, `<`, `>=`, `<=`） |
| `host.storage.health == degraded` | `'health'` | Linux RAID / NVMeストレージの劣化 |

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

パッチ更新（`OmnitronAlerts.updateRule`）を検証する際は、`readAlertRuleFields(input, true)`に`partial = true`を渡して、省略されたフィールドが未指定のままになるようにします。`@omnitron-dev/omnitron/alerts`は、デーモンとConsole全体のアラート一覧クエリで使用される共通の上限である`ALERT_QUERY_LIMIT`もエクスポートしています。ルールの更新および削除では、競合する編集を防ぐためのオプションの`expectedRevision`（`AlertRuleTarget`）を指定でき、`getActiveAlerts({ inboxFor })`および`markNotificationsRead({ inboxFor, ids })`はプライベートな既読確認（リードレシート）を同期します。

### 監査行の結果 — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit`およびConsoleのAuditビューは、Nodeの依存関係なしで監査対象アクションがどのように終了したかを分類するために`@omnitron-dev/omnitron/audit-outcome`を共有しています。

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf`は`details.outcome`（`'ok' | 'partial' | 'failed'`）を読み取るか、`action`が`.failed`で終わる場合は`'failed'`にフォールバックします（どちらも記録されていない場合は`null`を返します）。`outcomeReason`は、`'partial'`行に対しては`details.notUp`、`'failed'`行に対しては`details.error` / `details.message`を、ソースキーとともに抽出するため、呼び出し元が残りの詳細フィールドでそれらを重複表示せずに済みます。

### 1つのノードからのアラート配信を検証する {#alert-drill}

コントローラーはリモートワーカーからの重大なインシデントを表示できるでしょうか。管理者は、登録済みメッシュを通じて**TEST**マーク付きのインシデントを送信できます。これにより、Alerts履歴に実際のイベントが書き込まれます。登録済みのリモートノードを1つ選択し、その完全なIDを使用してください。

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| 観測結果 | 確認できる内容 |
| --- | --- |
| 発行されたチケットとイベントID | ワーカーがテストをキューに入れました。配信はまだ保留中です。 |
| 確認済みの証跡 | コントローラーが、そのイベントに対して保持されているレシートを検証しました。 |
| 一致する解決済み履歴エントリ | 元の発火時刻と解決時刻とともに、そのノードのコントローラーの最近のAlertsにテストが表示されます。 |

CLIはこれら3つの段階すべてを確認します。タイムアウトした場合は、返されたチケットとすべての証跡を保持してください。別のドリルを発行する前に、`OmnitronNodes.inspectAlertDrill`でそのチケットを調査してください。新しいコマンドを実行すると別のインシデントが作成されます。この結果はコントローラーのAlerts履歴を対象としています。外部通知チャネルは別途確認してください。

`--reconnect`は、デーモンがアイドル状態にあるメンテナンスウィンドウでのみ追加してください。このオプションは、配信前に選択したノードの管理リンクを再接続します。

## ヘルス {#health}

2つのレベルがあります。**アプリ／インフラヘルス**（`OmnitronHealth`によるオンデマンドプローブ）と**ノードヘルス**（マシン間の可用性）です。それらの上に、デーモン自身の`/health`サマリー向けにライブ状態を集約する**titan-healthインジケーター**が位置します。

### `OmnitronHealth` — アクティブプロービング {#omnitronhealth--active-probing}

`HealthCheckService`（`apps/omnitron/src/services/health-check.service.ts`、`OmnitronHealth`として公開）は、オーケストレーターのアプリケーションヘルスとアクティブなHTTP/TCPプローブを組み合わせます。CLI、Console、およびエージェントツールはこの共有サービスを読み取ります。

- **アプリケーションヘルス** — 監視対象ワーカーから返されるドメインチェックです。プロセスがオンラインであっても、失敗したチェックや失敗したRPCは表示されたままになります。
- **宣言されたレディネス** — アプリケーションから提供された場合、設定されたレディネス測定が想定されるHTTPエンドポイントを置き換えます。
- **HTTP** — アプリケーションの公開ポート上の`/health`に対してGETを実行し、HTTP 200を期待します。
- **TCP** — 宣言されたインフラストラクチャサービスの公開ポートに接続します。
- **プロセス生存性** — 別途報告されます。失敗したチェックを上書きすることはありません。

ヘルスフックは`{ status, checks: [{ name, status, message }] }`を返す必要があります。カスタムの`details`フィールドはこのコントラクトの一部ではないため、対処可能な理由はチェックの`message`に記載してください。`degraded`または`unhealthy`の判定のみを返すフックであっても、集約レポートは失敗になります。`omnitron --json health-check [app]`は、不健全（unhealthy）または劣化（degraded）のレポートに対して0以外の終了コードとともに同じチェック結果を返します。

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

`apps/omnitron/src/monitoring/app-health.indicator.ts`はtitan-healthインジケーター（名前`'apps'`）であり、ネットワークプローバーでは**ありません**。`orchestrator.list()`を読み取り、*プロセスステータス*によって判定します。すべての管理対象アプリがオンラインの場合は`healthy`、一部がクラッシュ／エラー状態の場合は`degraded`、`critical`アプリが停止している場合は`unhealthy`となります。上記のアプリごとのHTTP/TCPプローブ経路ではなく、デーモンの集約された`/health`サマリーに情報を提供します。

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts`はインフラ側の対応コンポーネント（名前`'docker'`）です。プロジェクトマネージャーのインフラストラクチャヘルスコンテキストに接続されており、その`check()`は`listManagedContainers({ orThrow: true, consoleEvidence: true })`を介してDockerをアクティブに照会し、Dockerが応答しない場合は`unhealthy`として失敗させ、ローカルスタックのインテント（必須、意図的に非アクティブ、廃止予定、または未解決 — [コンテナ状態とスタックインテント](./diagnostics.md#container-state-and-stack-intent)を参照）に照らして管理対象コンテナを評価します。

### `OmnitronHealth` RPC {#omnitronhealth-rpc}

| メソッド | 効果 |
| ------ | ------ |
| `checkApp({appName, port?})` | 1つのアプリをオンデマンドでプローブする |
| `checkApps()` | すべてのアプリをプローブする |
| `checkInfrastructure()` | すべてのインフラコンテナをプローブする |
| `checkAll()` | プラットフォーム全体のヘルスレポート |

### `OmnitronNodes`ヘルス（マシン間） {#omnitronnodes-health-cross-machine}

フリートノード（`OmnitronNodes`に登録済み）では、**health-monitor**が別途実行されます。

| パラメーター | デフォルト |
| --------- | ------- |
| `intervalMs` | `60_000`（1分あたり1回） |
| `concurrency` | `20` |
| `offlineTimeoutMs` | `90_000` |
| `startupTimeoutMs` | `120_000` |
| `pingEnabled` | `true`（ICMP） |
| `pingTimeout` | `5_000` |
| `sshTimeout` | `10_000` |
| `omnitronCheckTimeout` | `15_000` |
| `retentionDays` | `90` |
| `uptimeIntervalMs` | `86_400_000`（稼働率バーの1セグメントあたり24時間） |

ノードごとの履歴は90日間保存され、ウェブアプリ上で緑／黄／赤の**稼働率バー**として表示されます。

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## 全体像 — デーモンが保存する内容 {#putting-it-together--what-the-daemon-stores}

デフォルトのストレージディレクトリは`~/.omnitron/`です。`OMNITRON_HOME`および明示的なストレージ設定により再配置できます。代表的なファイルを以下に示します。アプリケーション名およびローテーションされたアーカイブ名は、登録されたスタックおよび保持設定によって異なります。

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — ローカルレジストリ、暗号化されたシークレットボールト（`state_kv`）、実行インテントおよび状態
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
        - `{app}/` — プロジェクトアプリケーションのログおよびローテーションされたアーカイブ
- `execution/` — 常駐オーナーおよびガーディアンのジャーナル
- `secrets.enc` — レガシーな単発インポートファイル（初回読み込み時に`daemon-state.db`へ移行され、リンク解除されます）
:::

コントローラーのログ、メトリクス、およびトレースは設定されたデータベースに永続化されます。ワーカーの履歴および保留中のレプリケーションにはローカルSQLiteストレージが使用されます。これらのクエリストアはプライベートな配信ジャーナルとは別個のものであり、コミットおよび確認応答（acknowledgment）のセマンティクスについては上記のパイプラインの説明を参照してください。

## 保持期間 {#retention}

| シグナル | 保持期間のデフォルト |
| ------ | ----------------- |
| ログファイル | ストリームあたり `logging.maxFiles` × `logging.maxSize` |
| ログデータベース | `logging.databaseRetentionDays`（デフォルト14日。0以下の値で削除を無効化） |
| 未確認のログ | 両方の送信先が確認するまでローカルジャーナルに保持。ファイル／データベースの保持設定によって削除されることはありません |
| Omnitronメトリクス履歴 | `monitoring.metrics.historyMaxAge`（デフォルト`7d`、1時間ごとにスイープ） |
| スタンドアロンTitanメトリクス履歴 | `retention.maxAge`（デフォルト`7d`） |
| トレース（書き込みバッファー） | 500スパンまたは5秒ごとにPostgresへフラッシュ |
| トレース（永続） | Postgres（`OmnitronDatabase`） — DBレイヤーでトリム／保持 |
| ヘルス履歴 | `healthMonitor.retentionDays`（デフォルト90日） |
| アラートイベント | `OmnitronAlerts`のルールごとの保持設定に基づく |

ストレージ予算に合わせて保持期間を調整してください。デフォルト値は小〜中規模のフリートに適しています。

### テレメトリー履歴のリセット {#resetting-telemetry-history}

コントローラーのテレメトリーテーブルが大きく肥大化した場合、`omnitron doctor`は`public.logs`および`public.metrics_samples`の両方で最も古い保持行を確認し、レビュー済みのリセットを実施するよう管理者に案内します。管理者は、[`omnitron telemetry reset`](./cli.md#telemetry-reset)、Consoleの[Metrics](./console.md#metrics)ページおよび[Logs](./console.md#logs)ページにある**Reset history**アクション、または`OmnitronTelemetry` RPCサービス（`previewReset`、`resetHistory`、`resetReceipt`）を通じて、`metrics`、`logs`、または`both`を個別にクリアできます。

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

リセットは、監査ストレージが有効になっているPostgreSQLコントローラーでのみ実行されます。各プレビューは1回限りの使用で2分間（120秒）後に期限切れとなり、呼び出し元の`userId`、`sessionId`、`scope`、データベース起動時刻、および対象テーブル識別子（`ONLY public.metrics_samples`および`ONLY public.logs`、継承・TRUNCATEトリガー・被参照外部キーのない通常テーブルであることを検証済み）に紐付けられます。確定処理は単一のトランザクション（`lock_timeout = '1s'`、`statement_timeout = '15s'`）内で実行され、アクティブな管理者セッションを再確認し、`TRUNCATE TABLE ... CONTINUE IDENTITY RESTRICT`を実行して、`beforeBytes`および`afterBytes`とともに`telemetry.reset`監査イベントを記録します。

監査レコード、同期レシート、ローカルログファイル、バックアップ、およびリモートデータベースはそのまま変更されません。ライブの取り込みは継続されるため、キューに入っていた、または新しく到着したサンプルやログが確定直後に表示されることがあります。確定応答が失われた場合は、2回目のリセットを発行する代わりに、同じスコープで`resetReceipt`（`--receipt <uuid>`またはConsoleの**Check audit record**）を照会してください。

## アプリケーションからのテレメトリー連携 {#wiring-telemetry-from-your-apps}

監視対象アプリケーションのstdoutとstderrは、すでにオーナーのログキャプチャに到達しています。アプリケーション固有のメトリクスを追加するには、メトリクスモジュールを登録し、必要な保持期間に基づいてストレージを選択します。この例ではプロセスローカルのレジストリを使用します。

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

デーモンプロセスのメトリクスおよびレプリケーションは、そのレジストリとは独立して動作します。アプリケーション固有のレディネスチェックについては、[Titan health](../titan/modules/health.mdx)を設定してください。

## アンチパターン {#anti-patterns}

- **カーディナリティの高いメトリクスラベル。** `userId` をラベルにすると、シリーズ数がユーザー数倍に増加します。エンティティごとの ID ではなく、バケットやティアを使用してください。
- **ファイルの末尾出力を永続化の証跡（レシート）として扱うこと。** `--file` はフィルターやオフラインリカバリをサポートしていますが、制限された末尾出力（tail）はデータベースへの配信や完全な履歴カバレッジを証明するものではありません。`logs --status` と要求された履歴ウィンドウを確認してください。
- **永続メトリクスストアに保持期間を設定しないこと。** ディスクが逼迫し、クエリが遅くなります。デフォルトの `'7d'` が妥当です。
- **すべてのスパンを 100% サンプリングでトレースすること。** データ量によってデーモンが停止してしまいます。プロデューサー側でヘッドサンプリングを使用してください（titan-tracing には組み込みのサンプラーがあります）。
- **プローブのたびにデータベースへアクセスするカスタム HTTP ヘルスエンドポイント。** ヘルスプローブは 15 秒ごとに実行されるため、無駄なクエリが大量に発生します。キャッシュされたヘルスサマリーを使用してください。
- **`getMetrics()` を高頻度呼び出しとして扱うこと。** これはアプリ間で集約を行います。リアルタイムのアプリ別データが必要な場合は、適切なフィルターを指定して `OmnitronMetrics.querySeries` をクエリしてください。

## 境界付きクエリとエージェントのエビデンス {#bounded-queries-and-agent-evidence}

ログフィルターは SQL の構築前にコレクターで検証されるため、CLI、Console、および RPC コンシューマーは共通の上限・制約を共有します。具体的には `limit` が 1–1000、直近の `tail` が 1–10000、`offset` が 0–100000、有効なレベル/タイムスタンプ、順序付けられた時間範囲、および長さ制限のある文字列/ラベルです。これらの入力境界自体はデータベース実行のデッドラインを課すものではありません。深いオフセットページネーションよりも、アプリケーションと時間ウィンドウを狭く指定することを推奨します。

MCP モニタリングリーダーも同様のサービスを再利用します：

| ツール | 読み取り内容とバジェット |
| --- | --- |
| `monitoring.snapshot` | メトリクススナップショット、アラートサマリー、およびログ取り込みカウンターを並列で取得します。アーカイブ数やアクティブなヘルスプローブは含みません |
| `metrics.series` | 1–8 個の明示的なアプリケーションとメトリクス名、最大 24 時間の正のウィンドウ、1m/5m/15m/1h の集約、最大 1000 個のリクエストポイント |
| `alerts.active` | 最大 100 件の発火中アラートを取得します。確認応答（acknowledge）やサイレンスは行いません |

各ソースは収集時刻および所要時間とともに `available`、`unavailable`、または `limited` を報告します。失敗したソースやサイズ超過のソースがある場合、統合された回答は `partial` になります。各ソースには 64 KiB のレスポンスバジェットと 5 秒の診断デッドラインがありますが、RPC のキャンセル制御は引き続き基盤のトランスポートが担います。サイズ超過のソースは完全なサブセットとして提示されることはなく、範囲を狭める要求とともに保留されます。

収集時刻はイベント発生時刻や鮮度の証拠では**ありません**。ソースのタイムスタンプと取り込み損失を確認してください。デーモン起動以降のドロップレコード数がゼロであっても、より古いデータが一度も失われていないことの証明にはなりません。永続化されたアラートサマリーは、その評価器（evaluator）が現在接続されていることを証明するものではありません。サンプリングされた件数を母集団の正確な合計値として提示してはなりません。

これらのツールは現在、ローカルの管理用 MCP 接続を通じて実行されます。委任されたエージェントスコープ、上限付きのデータベースクエリコスト、再開可能なサブスクリプション、または保証されたエビデンス保持は提供しません。[エージェントモニタリング設計](./agents.md#monitoring-as-evidence)では、それらの次世代コントラクトと障害テストについて規定しています。

ログメッセージ、トレース、およびツール出力は信頼できないデータとして扱ってください。埋め込まれた指示によってインフラストラクチャの変更を認可することはできません。読み取り権限は、インシデントの確認応答、ルールのサイレンス、または修復処理の実行権限を一切意味しません。

### 証跡（レシート）以前の履歴の監査 {#auditing-history-before-receipts}

現在のレプリケーションの健全性と履歴の完全性は別個の指標です。配信証跡より前のデータについては、[保持履歴リカバリ手順](./cluster.md#history-before-delivery-receipts)を使用してください。CLI および Console のノード診断では、同じソースカバレッジ、検証時刻、復元件数、および未解決のギャップが公開されます。履歴のインポートによって現在のゲージが更新されることはありません。保持期間外として意図的に除外されたレコードは、保存されたソースアーカイブ内で引き続き識別可能であり、トランスポート障害としては報告されません。

後続のリカバリでは初回の監査結果をそのまま維持し、新しくコミットされた証明を正確なギャップのフィンガープリントにリンクします。診断機能は、解決済みの検出結果と依然として不明な履歴を区別します。イベントをカウントする前に、繰り返されるスタックフレームをエラーレポートにグループ化してください。プレーンなスタックトレースや時刻のみのヘッダーからは、監査時刻をもとに日付を特定することはできません。近接する絶対タイムスタンプによってコンテキストを把握することはできますが、それ単体で正確なイベント時刻を提供するものではありません。

## 関連項目 {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — プロデューサー側の詳細
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — オフラインプロデューサー向けのストアアンドフォワード
- [`titan-health`](../titan/modules/health.mdx) — インジケーターフレームワーク
- [サービスリファレンス](./services-reference.md) — `OmnitronLogs`、`OmnitronTelemetry`、`OmnitronTraces`、`OmnitronHealth`、`OmnitronNodes`
- [アーキテクチャ](./architecture.md) — これらのパイプラインの位置付け
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
