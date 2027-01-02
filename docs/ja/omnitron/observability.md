---
sidebar_position: 10
id: "ja/omnitron/observability"
slug: "/ja/docs/omnitron/observability"
title: "オブザーバビリティ"
description: "Omnitron 全体でログ、メトリクス、トレース、ヘルス情報がどのように流れるかを解説します。"
locale: "ja"
canonicalId: "omnitron/observability"
canonicalSha256: "e94d594f06535bdf"
---

# オブザーバビリティ {#observability}

監視対象アプリケーションは、Titan および Omnitron を通じてログ、メトリクス、トレース、およびヘルスシグナルを出力できます。利用可能なシグナルは、アプリケーションのモジュール、インストルメンテーション、および設定されたストレージに依存します。デーモンが実行中であっても、完全なインストルメンテーションが備わっているとは限りません。ベースライン構成では、Prometheus、Loki、または Tempo を別途デプロイする必要はありません。

このページでは、これらのパイプラインをエンドツーエンドで説明します。問題が発生した際にどの設定項目を調整し、どのストレージを確認すべきかを把握できます。

`apps/omnitron/src/{observability,monitoring,services}/` に対して検証済みです。

## 4つのパイプライン {#the-four-pipelines}

| シグナル | 所有者 | ストレージ | 公開インターフェース |
| ------ | ----- | ------- | -------- |
| **ログ** | Titan PM キャプチャ + `LogManager` + `LogCollectorService` | プライベート SQLite 配信ジャーナル、アプリごとのファイル、PostgreSQL/SQLite `logs` | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **メトリクス** | `MetricsBridge`、Titan ストレージ、および `OmnitronSync` | コントローラー上の PostgreSQL、ワーカー上の SQLite 履歴およびアウトボックス | CLI と Console が `OmnitronMetrics` をクエリ |
| **トレース** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`)、書き込みバッファリングあり | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **ヘルス** | `OmnitronHealth` (アプリ/インフラプローブ) + `OmnitronNodes` ヘルスモニター (フリート) | ステートストア / ノード履歴内のローリングウィンドウ | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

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

Titan PM は、プールによって置き換えられるワーカーを含め、レディ状態になる前に出力キャプチャを組み込みます。1つの UTF-8 リーダーが、スポーンから EOF まで各パイプを処理します。初期化に失敗した場合でも、出力がストレージに到達するために `WorkerHandle` が存在している必要はありません。異なるプロセスインスタンスからの stdout と stderr は個別に組み立てられます。同一の正規レコードが、ファイル、データベース、およびレプリケーションへ供給されます。

ローカル配信ファイルは、設定された Omnitron ストレージディレクトリ配下の `data/application-logs.sqlite` および `data/backend-logs.sqlite` です。これらは `synchronous=FULL` とプライベートパーミッションを設定した SQLite WAL を使用します。保留中のメッセージと確定済みレコードは、プロセスの置き換えを経ても保持されます。未確認のログに対して、古い順の追い出しは適用されません。リカバリ時は、PID だけでなく、ライターのホスト起動情報およびプロセス開始 ID を確認します。未完了のレコードを定期的に再確認するため、ハンドオフ後に以前のバックエンドが終了しても、次の再起動まで放置されることはありません。元のライターの生存期間を検証できない場合、それらのバイト列は明示的な診断情報とともに保留状態のままとなり、ライターがまだ組み立て中である可能性がある間は確定されません。macOS では、すべてのプロセスリーダーがブートセッション UUID と UTC で明示的に取得された生成タイムスタンプを使用します。レガシータイムスタンプはタイムゾーンを保持していなかったため、表示形式の変更やレガシーと UTC が混在した ID だけでは、ライターが終了したことの証明にはなりません。未完了のバイト列は、ネイティブでの終了またはホスト再起動の検証済み変化が観測されるまで保留状態のままとなります。キャプチャがジャーナルへ書き込めない場合、パイプは一時停止され、同じフレームがリトライされます。バックプレッシャーによって、満杯のパイプへ書き込みを続けるアプリケーションが最終的にブロックされる可能性があるため、ストレージの空き容量を監視してください。

データベース応答は、それを囲むトランザクションがコミットされた後にのみ確認応答されます。PostgreSQL での確定には、`synchronous_commit=on`、`fsync=on`、`full_page_writes=on`、およびログ記録される `logs` テーブルが必要です。永続化 SQLite には、`FULL`/`EXTRA` を設定した WAL、または `EXTRA` を設定したディスクロールバックジャーナルが必要です。スレーブのローカル行とレプリケーションアウトボックスは1つのトランザクションを共有します。リトライ時も元の ID は維持され、既存の ID 配下に競合する内容がある場合は上書きされることなく保持され、報告されます。

データベースおよびアウトボックスの障害には、空のメッセージを持つ `AggregateError` の根本的な接続障害を含め、Titan の境界付き診断フォーマッターが使用されます。一般的な認証情報形式はマスクされます。確定に失敗すると現在のドレインは拒否され、後でリトライするために同じレコードが保持されます。所有者による確認応答中やシャットダウン中に即座にループすることはありません。CLI の取り込みステータスと Console は同じ読み取り結果を使用し、取り込み障害、ローカルジャーナル障害、およびオーナージャーナル障害を個別に表示します。古いバックエンドによって報告された空のエラーも依然として障害として扱われ、詳細が利用できない旨の明示的な通知が付与されます。

ファイルへの出力には独自の確認応答があります。追記する前に、ジャーナルはファイル ID と元のオフセットを記録します。クラッシュ後は、一致する完全なバイト列が1回だけ受け入れられ、部分的な追記であることが証明された場合はそのオフセットからリプレイされます。無関係なバイト列や置き換えられたバイト列は診断情報を発生させ、そのまま保持されます。ローテーションと圧縮は追記と直列化されます。ファイル保持設定は `maxSize`/`maxFiles` に従って確認済みの過去アーカイブを削除する場合がありますが、保留中の配信レコードを追い出すことはありません。

### 時刻と複数行メッセージ {#time-and-multiline-messages}

- 構造化メッセージは、提供されたタイムスタンプを保持します。PostgreSQL はマイクロ秒単位で保存し、元のタイムスタンプもキャプチャメタデータ内に保持されます。順序付けのために端数の秒が捏造されることはありません。キャプチャシーケンスと安定した ID は、イベント時刻とは分離されています。
- 非構造化メッセージは、親プロセスがパイプから最初に読み取った時刻を保持します。これはキャプチャ時刻であり、子プロセスがテキストを生成した時刻の証明ではありません。レコード詳細では、`reported`、`captured`、`inferred`、またはレガシーの `observed` 時刻として区別されます。
- JSON 行は明示的な境界を定義します。インデントされた継続行と連続する非構造化 stderr は、次の構造化境界または 100 ms のアイドル時間まで、プロセス／ストリームごとに組み立てられます。任意のプレーンテキスト出力には汎用的なメッセージ境界プロトコルが存在しないため、アプリケーション定義の正確な境界が必要な場合は改行区切りの構造化 JSON を使用してください。
- 保留中の複数行レコードは、受け入れ済みと見なされる前にジャーナルに記録されます。所有者が中断されても、それらのバイト列は復元可能です。256 KiB を超える物理行にはリンクされたフラグメントが使用され、サイズ超過の複数行レコードは継続参照を保持します。フラグメント境界は明示的なメタデータであり、テキストが破棄されることはありません。
- 時刻のみの整形済みヘッダーには日付の推論が必要です。日付のない過去の出力は不確かなままとなり、この実装では古いファイルに対して遡ってタイムスタンプを捏造することはありません。

### ファイルと起動失敗 {#files-and-startup-failures}

スタンドアロンアプリは `logs/{app}/app.log` に書き込み、プロジェクトアプリは `projects/{project}/{stack}/logs/{app}/app.log` に書き込みます。error および fatal レコードは `error.log` にも出力されます。JSON ファイルには `_omnitron` キャプチャメタデータが含まれます。デーモンは `logs/omnitron.log` に書き込みます。デフォルト値は引き続き `level: info`、`maxSize: 50mb`、`maxFiles: 10`、`compress: true` であり、アプリごとの上書きには `observability.logging` を使用します。

ネイティブエントリーガードは、Titan が利用可能になる前のインポートおよび初期化をカバーします。これらは UTC 時刻、ID、コンポーネント、およびスタックを含む1つの構造化障害を stderr へ同期的に報告し、`$OMNITRON_HOME/data/startup-failures` 配下にプライベートなソースファイルを保存します。次に正常起動したバックエンドが、アトミックなインポートチェックポイントを備えた永続ジャーナルを通じてそれらのファイルを取り込みます。繰り返し起動しても行が重複することはありません。ストレージ障害によって最終的に利用可能な出力先が stderr のみとなる場合もあるため、これらのソースファイルは証跡として保持してください。

インメモリテールは、境界付きの利便性ビューです。データベース履歴、永続的な保留配信、およびローテーションされたファイルはそれぞれ異なる保持期間と可用性を持っており、ライブウィンドウが満杯であることは他のレコードが存在しないことの証明にはなりません。

`LogManager.dispose()` 実行中のファイル出力にはデフォルトで 5 秒の予算が設定されており、`LogManagerConfig.shutdownProjectionTimeoutMs` で構成可能です。処理中のレコードはジャーナルが閉じる前に完了し、予算を超過すると次のレコードは延期されます。これはバックログのドレイン処理に上限を設けるものであり、スタックした OS の I/O 呼び出し自体を制限するものではありません。延期されたレコードと追記インテントは SQLite に残り、次回起動後に同じ ID とオフセットでリプレイされます。同時に `dispose` を呼び出した呼び出し元は同じ完了を待機します。これにより、派生ファイルの大きなバックログが所有者のシャットダウン完了通知を無期限にブロックするのを防ぎますが、未書き込みのレコードを破棄したり確認応答済みにしたりすることはありません。`dispose` 以外の明示的な `flush()` は、引き続きファイル出力の完了を待機します。

### オーナーおよびスーパーバイザージャーナル {#owner-and-supervisor-journals}

常駐の実行オーナーは、バックエンドが置き換えられた場合でもワーカープールを所有し続けます。構造化された標準出力（stdout）には、ワーカーの置換理由（`max_lifetime`、`request_count`、`memory_limit`、`memory_warning`）やプロセス終了が含まれます。標準エラー出力（stderr）のみを保持すると、JSON ロガーが出力するエラーを含め、これらのイベントが失われます。

生成された launchd ジョブは、stdout と stderr の両方を保持します。常駐モードでは、オーナーは `$OMNITRON_HOME/execution/owner-service.log` に、バックエンドガーディアンは `$OMNITRON_HOME/execution/supervisor.log` に書き込みます（上書き設定されている場合は、構成された実行ディレクトリ配下に書き込まれます）。プログラムによるユニットレンダリングでは個別の `stdoutLog` を設定できますが、それ以外の場合は両方のストリームが `stderrLog` を共有します。破棄パス、相対パス、および制御文字を含むパスは拒否されます。生成された systemd ユニットは、両方のストリームを明示的にジャーナルへルーティングします：

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

これらのネイティブスーパーバイザージャーナルは、アプリケーションのログアーカイブおよびその保持ポリシーとは別のものです。ホストのジャーナル保持設定やファイルローテーションをこれらに適用してください。インストール済みのユニットを編集しても、実行中プロセスのファイル記述子は再接続されません。新旧の定義を確認し、元のランタイムおよびプライベート設定を保持したうえで、制御されたオーナーの再起動をスケジュールしてください。これにより、オーナーのアプリケーションも再起動されます。バックエンドのみの引き継ぎでは、オーナーのロギングは変更されません。古いユニットによってすでに破棄されたレコードを再構築することはできません。

### `OmnitronLogs` RPC {#omnitronlogs-rpc}

| メソッド | 効果 |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | エントリをフィルタリングして返します（注意：全文検索フィルタは `grep` ではなく `search` です。ページネーションには `limit`/`offset` を使用します） |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | 末尾の `tail` 件（デフォルト 100 件）のエントリを時系列順で返します — 準リアルタイムのテーリングにはポーリングしてください |
| `getLogStats()` | 正確な保存件数とアーカイブ範囲を返します。ポーリング用のヘルスチェックではなく分析用クエリです |
| `getIngestionStats()` | キャプチャ機能、永続的な保留レコード数・バイト数、オーナーエラー、最後に確定された DB コミット、および最後の書き込み失敗を返します。低コストでポーリング可能です |

`streamLogs` はプッシュ型サブスクリプションではなく、ポーリングに適した「直近のエントリ」取得呼び出しです。`since` はそのタイムスタンプ境界を含むため、行 ID で重複排除してください。レスポンスは `tail` で上限が制限されるため、過去の全期間やライブテールを超えるバーストを調査する場合は `queryLogs` を使用してください。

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

Console の **Logs** と `omnitron logs --status` は、`OmnitronLogs.getIngestionStats()` から取得した同じ値を使用します。リモート起動の検証では、`service_role` 専用の `OmnitronLogs.readLocalLaunchLogs(...)` RPC が、確認済みアプリケーションハンドルと起動時間ウィンドウにスコープされた受信側ローカルの `logs` データベース行（`nodeId IS NULL`）をページングして返します（生のローカル stdout/stderr ファイルは読み取りません）。このステータスは接続されているバックエンドの状態を示すものであり、ログテーブルでリモートノードを選択しても、ローカルの取り込みカウンタがリモート側の証跡に変わるわけではありません。リモート配信経路については、ノードのレプリケーション診断を確認してください。

`lastCommitAt` はデータベースへのコミット成功時刻であり、最新イベントのタイムスタンプではありません。`journal.pending` には配信待ちのレコードが含まれ、`journal.assembling` は結合処理中のメッセージを識別します。`ownerPending` は観測されたオーナー側のバックログです。`lastError`、`ownerError`、およびジャーナルエラーは障害の原因を示します。利用不可または古いバックエンドでのゼロ値は、正常であることの証跡として代用されることはありません。カウンタはこのコレクターの稼働期間中の統計を示すものであり、過去のデータが一度も失われていないことの証明ではありません。

`capture: legacy-owner` は、実行中のオーナーに永続化プロトコルが備わっていないことを明示しています。バックエンドのみの更新では、従来の切り捨てや揮発性のイベントバックログ、パイプのタイムスタンプ欠落を修復できません。オーナーを更新するには、承認されたアプリケーションの再起動が必要です。サイレントロールバックとしてレガシーバックエンドと新しいオーナーを組み合わせて使用しないでください。すべてのジャーナルを保持したまま、一致するオーナーとバックエンドのペアを復元してください。

レガシーオーナーを置き換える前に、オーナーとバックエンドの正確なリリースペア、スーパービジョン設定、アプリケーションインベントリ、再起動設定、およびオンライン SQLite バックアップを保存してください。候補版とロールバック版は、同じ依存関係クロージャで準備してください。
アプリケーションを停止する前に、候補版、ホスト上の実際の Node 実行ファイルとプリロード引数、およびデーモンの作業ディレクトリを使用して、分離プロセス内でブートストラップ宣言を読み取ってください。パッケージのインポート確認だけでは、子プロセスでの読み込みは検証されません。デーモンが作業ディレクトリを変更した場合でも、フレームワークのプリロードはインストール済みのランタイムから解決される必要があります。アプリケーション定義から参照されるディレクトリを保持してください。
アプリケーションをグレースフルにドレインし、両方のスーパーバイザーを停止して、確認済みの 1 つのペアとしてオーナーとバックエンドを置き換えた後、保存したインベントリと監視状態を復元してください。オーナーの再起動では既存のパイプやワーカースレッドを引き継ぐことができないため、通常のバックエンド引き継ぎがシームレスであっても、制御されたアプリケーションメンテナンスウィンドウが必要です。

CLI と Console の両方が永続キャプチャを報告し、データベースに確定済みコミットがあり、オーナーやジャーナルのエラーがなく、保留中のレコードが確認応答された後にのみ、移行を承認してください。アプリケーションの健全性、RPC やレプリケーションの進行状況、およびイミュータブルな実験 ID は個別のチェックとして検証してください。プロセスが実行中であるというだけでは不十分です。
ロールバックでは、現在のデータと配信ジャーナルをすべて保持したまま、保存されたリリースペアとスーパービジョン設定を復元してください。新しい書き込みの上に古いデータベーススナップショットを上書き復元しないでください。元のキャプチャ証跡を持たない過去のレコードには、アップグレード後もその制約が残ります。ラベルを付け直しても元のタイムスタンプを再構築することはできません。

コンパクトなログ行にはイベント時刻が表示され、展開されたメタデータにはキャプチャ ID、プロセス、ストリーム、シーケンス、完全なタイムスタンプ、および時刻基準が含まれます。CLI の JSON 出力にも同じメタデータが含まれます。`LogEntryDto.timestamp` は互換性のためにエポックミリ秒のまま維持されるため、元の小数点以下の精度を確認するにはメタデータを使用してください。

## メトリクス {#metrics}

### フロー {#flow}

デーモンは Titan を介してプロセスの観測データを収集します。ワーカーのサンプルは 1 つの SQLite トランザクション内でローカル履歴とレプリケーションアウトボックスに入ります。コントローラーは保留中のエントリをプルし、結果の履歴を PostgreSQL に書き込みます。CLI と Console は同じストレージ診断情報を読み取ります。[メトリクスデータフロー](./architecture.md#data-flow--metrics-aggregation)を参照してください。

### メトリクスの永続化と確定 {#metric-persistence-and-confirmation}

デーモンのメトリクス履歴には Titan の SQL アダプターが使用されます。マスターでは PostgreSQL、更新されたスレーブデーモンでは SQLite が使用されます。Console の履歴クエリ、CLI 診断、および `metrics-storage` ヘルスインジケーターは同じストアを参照します。書き込み専用の別のメトリクステーブルは維持されません。

- ローカルの収集呼び出しは計測値をキューに入れます。`flush()` は選択されたストレージがキュー内の書き込みを完了したことを確定し、`recordDurable()` は永続コミットレシートを返すか拒否します。
- スレーブは各メトリクスとそのレプリケーションアウトボックスエントリをアトミックにコミットします。保留中のキューはデーモンの置き換えやデータベースの再接続を経ても保持されます。
- マスターは受信したメトリクスと `sync_ingested` の結果をアトミックにコミットします。応答が欠落した場合、同じソースエントリは保留中のまま残ります。再送時はメトリクスを二重に書き込むことなく既存の結果を返します。
- 元のサンプルタイムスタンプとソースノードラベルは転送後も保持されます。各ポーリングサイクルではプロセスサンプラーを 1 つだけ実行し（重複した同時サンプラーの実行を防止）、ライブの Prometheus レジストリは未確定のステージング値ではなく、レプリケーションによってコミットされた正確なサンプルを公開します。これは履歴データベースではありません。低速な書き込みによって PostgreSQL の保持期限処理が遅延した場合、期限超過のクリーンアップは再試行前にレプリカコミット間のローカルライター/バックログの静穏区間をプローブします。

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

最初のコマンドには `storage.status` と、Console の Metrics ページに表示されるものと同じサマリー／詳細が含まれます。CLI と Console はどちらも `@omnitron-dev/omnitron/metrics-storage-reading` の `metricsStorageReading(status, now?)` を通じて `MetricsStorageStatus` を解釈し、`{ severity, summary, detail }` を返します。ここでは永続ストレージ・揮発性ストレージ・不明なストレージ、キュー内のサンプル数／バイト数、完了した書き込み数、エラー数、保持期限処理の失敗（遅延された PostgreSQL の vacuum／WAL／時間予算パスを含む）、意図的なアーカイブサンプリング（`sampledOut` は `issues` で警告を発生させずに `detail` に `"<N> periodic readings kept live only by archive policy"` を追加します）、および既知の損失（`droppedSamples`）を区別します。収集／書き込みカウンターは、確定済みの再試行を含め現在の MetricsService インスタンスを表します。インポートされた履歴と受信レプリケーションのコミットにはそれぞれ独自の証跡があり、レプリケーションレシートのカウンターはディスク上の追跡エポックを保持します。RPC 呼び出しの成功や空のキューをもってデータベースへの確定の代わりとすることはありません。

#### 仮想ホストのリザーブ保護と適応型アーカイブ間隔 {#virtual-host-reserve-protection}

仮想 `storageRoots` が設定されたマネージドマスターデーモン（[ストレージルートとバッチ予約](./infrastructure.md#storage-roots-and-batch-reservations)を参照）では、DI コンテナは通常の `PostgresMetricsStorage` の代わりに `ControllerMetricsStorage` を配線します。

- **書き込み前ホストリザーブガード**: PostgreSQL のメトリクス書き込みまたはレシートトランザクションを開始する前に、コントローラーは `vm` と `backing` の両方のストレージルートを再確認し（ポリシーダイジェストが変更されていないこと、および観測データが `< 30_000 ms` で最新であることが必要）、未決済のバッチストレージ予約（`reservedHostBytes`）を差し引き、両方のボリュームで残りのヘッドルームが**各ボリュームのリザーブの `1/16`** を上回っていることを要求します。いずれかのボリュームがそのウォーターマークを下回るか、読み取り値が欠落または期限切れの場合、PostgreSQL トランザクションを開かずに書き込みが遅延されます。自動しきい値フラッシュはスケジュールされた `flushInterval` にバックオフし、保持期限スイープ（`cleanup`）は引き続き実行されます。バッファオーバーフローは `droppedSamples` をインクリメントします。
- **ヒステリシス付き適応型アーカイブ間隔**: 最初はプレッシャーモード（反復的なデーモン、アプリ、状態、および Prometheus スクレイプゲージに対して `60_000 ms` のアーカイブ間隔）で控えめに開始し、`vm` と `backing` の最小ヘッドルームが**リザーブの `3×`** に達するとフル頻度（デーモン／アプリ／状態ゲージは `0 ms`、Prometheus スクレイプゲージは `5_000 ms`）に切り替わり、**リザーブの `2×`** 未満になるとプレッシャーモードに戻ります。
- **常時アーカイブされるシグナルとライブ鮮度**: 状態変更（`app_status`、`app_restarts`、`app_instances`、リクエスト／エラーカウンター）、アップタイムリセット、呼び出し元 ID を持つサンプル、`recordTyped`、および `recordDurable` は常にサンプリングをバイパスします。省略された定期観測は `sampledOut` をインクリメントし（`droppedSamples` は決してインクリメントしません）、同時にメモリ内のライブキャッシュ（上限 `10_000` エントリ、`evictApp` でクリア）を更新するため、書き込みバッファが満杯のときでも `getLatest()` と `getSnapshot()` は最新の状態を維持します。

マイグレーション `015_persistent_metrics` は、Omnitron 既存の Kysera ベースのマイグレーションライフサイクルを通じて Titan の `metrics_samples` テーブルとインデックスを作成します。常駐バックエンドの場合は、ハンドオフ前にレビュー済みの追加型スキーマ移行を準備・適用し、その正確なロールバックランタイムとレシートを保持してください。バックエンドをロールバックするためにダウンマイグレーションを実行しないでください。スレーブの更新ではローカルの SQLite スキーマ初期化処理を使用します。アプリケーション側で Kysera への直接の依存関係は不要です。

古い未検証のレシートは履歴証跡として保持されます。アップグレードによってそれらを証明することはできません。`omnitron --json node reconcile <node>` は保持されているメトリクスペイロードとデータベースを比較し、`--restore` は欠落したサンプルを明示的に修復して新しいコミット証明を記録します。元の主張は変更されません。Console と CLI は後の検証／復元を個別に表示します。[調整の制限とリカバリ](./cluster.md#reconcile-historical-metric-receipts)を参照してください。マスターの更新は新しい配信に対する確定を即座に改善します。ソースのポーリングプロデューサーは、そのバックエンドが更新された後にのみアトミックアウトボックスに切り替わります。

通常の収集バッファはコミット前には境界があり揮発性です。デフォルトは 50,000 サンプル／16 MiB であり、オーバーフローは報告され、永続化済みとして確認応答されることはありません。チャート履歴は `monitoring.metrics.historyMaxAge`（デフォルト `7d`）を使用し、Titan の保持ポリシーに渡されます。たとえば、`historyMaxAge: '24h'` は 1 日分を保持します。レガシーな数値フィールド `monitoring.metrics.retention` は SQL 履歴を制御しません。チャート履歴のプルーニングと配信済みレプリケーションエントリのプルーニングは別個の操作です。永続呼び出し、データベース設定、クエリ予算、およびオプションのストレージアダプターについては、[Titan メトリクスコントラクト](../titan/modules/metrics.mdx)を参照してください。

### プロデューサー側 — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` はデーモン内のブリッジであり、以下を行います。

- デーモンサービス間で共有される `MetricsService` をホストします。
- デーモン内部メトリクス（RPC 呼び出し回数、アプリ監視イベント、インフラ調整結果）をアプリ側のメトリクスと同じ間隔でストレージにプッシュします。
- アプリごとの系列と並行してデーモンレベルの `omnitron_*` 系列を生成し、`refreshAppGauges()` 内の 1 回のタイムスタンプ付き `recordBatch()` 呼び出しでアプリごとの Prometheus スクレイプゲージを公開することで、アーカイブ書き込みをストレージポリシーで制限しつつライブゲージを最新に保ちます。

### アプリケーションメトリクスとワーカーレプリケーション {#application-metrics-and-worker-replication}

アプリケーション固有の計測器には `TitanMetricsModule` をインポートします。メモリ内のアプリケーションレジストリはそのプロセス内にサンプルを保持します。アプリケーション自体で履歴を保持する必要がある場合は、永続ストレージアダプターを設定してください。サンプルの記録、クエリ、フラッシュについては [Titan メトリクスガイド](../titan/modules/metrics.mdx)で解説しています。

デーモンは監視対象のプロセスのサンプルを収集します。ワーカーは 1 つの SQLite トランザクションでサンプルとレプリケーションエントリを書き込みます。コントローラーは認証済みメッシュ越しにエントリをプルし、配信証跡をコミットしてソースに確認応答します。永続化とレプリケーションバックログを検査するには、`omnitron --json metrics` とノード診断を使用してください。古いソースでは証跡のカバレッジが異なる場合があります。

### 読み取り側 — `OmnitronMetrics`（`titan-metrics` 提供） {#read-side--omnitronmetrics-from-titan-metrics}

デーモンは Titan のメトリクスサービス上にロール保護された `OmnitronMetricsRpcService` ファサードを登録します。Web アプリと CLI は同じコントラクトを使用します。

`getSnapshot`、`querySeries`、`getPrometheusText`、`getStorageStatus`、および制限付きのメンテナンス操作を含む完全な API については、[titan-metrics ドキュメント](../titan/modules/metrics.mdx)を参照してください。

### Prometheus スクレイプエンドポイント — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` は RPC サーフェスと*並行して*小さなスタンドアロン HTTP サーバーを実行するため、既存の Prometheus がデーモンを直接スクレイプできます。

- `GET /metrics` → text/plain 形式の Prometheus エクスポジション（アプリごとのゲージを単一バッチで更新した後の `metrics.getPrometheusText()`）。`ControllerMetricsStorage` のもとでは、同時 `/metrics` スクレイプによりライブエクスポジションを最新に保ちながら、`omnitron_app_*` ゲージのアーカイブ永続化を十分なヘッドルームがある場合は最大 `5 s` に 1 回、ディスクプレッシャー下では `60 s` に 1 回に制限します（ステータス遷移、再起動の変更、アップタイムリセットは即座に記録します）。これらのエクスポーター系列は `acceptsSnapshotMetric` からも除外されているため、`/metrics` のスクレイプによって `getLatest()` / `getSnapshot()` 内のプロセス生存状態が捏造されたり更新されたりすることはありません。
- `GET /healthz`（および `/health`）→ 生存プローブ用に `ok` を返します。
- その他すべて → 404、GET 以外 → 405。

Omnitron デーモンは、デーモン `config.json` に `host` や `authToken` フィールドを公開せずに `httpPort + 3`（≈ `9803`）の **`127.0.0.1`** に `MetricsServer` をバインドします。リモートからデーモンをスクレイプするには、`127.0.0.1:<httpPort + 3>` へのリバースプロキシまたは SSH トンネルを使用してください。`MetricsServer` をプログラムからインスタンス化する場合（`MetricsServerOptions`）、`host`（例: `0.0.0.0`）とベアラートークン（`authToken`。`/metrics` では定数時間比較され、`/healthz` は公開のままです。トークンなしで非ループバックにバインドすると目立つ警告がログに出力されます）を一緒に設定できます。

そのため「別途 Prometheus をデプロイする必要はない」という基本方針は引き続き成り立ちますが、もし Prometheus を*実際に*運用している場合は、RPC 読み取りパスではなくこのエンドポイントに向けてください。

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

これは「現在すべてが何を使用しているか」を示す正規のスナップショットであり、ダッシュボードの概要タイルで使用されます。

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # local PostgreSQL lock/wait, databaseBytes, relation and metrics_samples index sizes
```

`--local-postgres-waits` はデータベース全体の `databaseBytes` を計算する前にリレーションサイズ（`metrics_samples`、`logs`、`sync_ingested`）と個別の `metrics_samples` インデックスサイズおよびスキャン回数を計測するため、データベース全体のタイムアウトによってテーブル単位やインデックス単位の計測値が破棄されることはありません。

時系列クエリ（`OmnitronMetrics.querySeries`）には Web アプリを使用してください。`OmnitronMetrics` はデーモンがホストするサービスであるため、`omnitron exec`（マネージドアプリ内で実行中のサービスを対象とする）からは到達できません。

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
| `ingestSpan(span)` | スパンを 1 つ送信します |
| `ingestBatch({spans})` | 複数のスパンを送信します |
| `getTrace({traceId})` | 1 つのトレース（そのすべてのスパン）を取得します |
| `queryTraces(filter)` | サービス / 操作 / 所要時間 / タグ / 時刻でフィルタリングします |
| `getServiceMap()` | 導出された `service_a → service_b` 呼び出しグラフを取得します |

ストレージはメモリ内リングではなく **Postgres バックエンド**です。`TraceCollectorService` はスパンを書き込みバッファに蓄え（バッファが 500 スパンに達するか 5 秒ごとに `OmnitronDatabase` へフラッシュ）、`getTrace` / `queryTraces` / `getServiceMap` はそのテーブルに対して SQL クエリを実行します。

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

専用の `omnitron traces` コマンドはありません。`OmnitronTraces` はデーモンがホストする RPC サービスであり、`omnitron exec` は*マネージドアプリ内部*のサービスにのみ到達するため（アプリ名でルーティングされます）、トレース API は CLI からではなく Web アプリの `/traces` ページから利用されます。

## 運用上の障害 {#operational-failures}

[診断ガイド](./diagnostics.md)では、障害の記録、CLIおよびConsoleでの復旧状態、およびTitan通知によるオプションの配信について説明しています。ランタイムインジケーターは、アプリプロセスやインフラストラクチャの健全性とは独立して、未解決のデーモン障害を報告します。

### アラートルールの文法と検証 — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

デーモンでの評価、Consoleのルールフォーム、および `omnitron doctor` は、外部依存のない単一モジュール `@omnitron-dev/omnitron/alerts` を共有しています。そのため、エバリュエーターが解析できないルールは、暗黙的に正常（green）な状態のまま放置されるのではなく、作成前に拒否されます。

受け付けられる5つの式形式（`ALERT_EXPRESSION_FORMS`、概要は `ALERT_EXPRESSION_HELP` に記載）は次のとおりです：

| 式の形式 | ルール種別（`alertRuleTypeOf`） | 意味 |
| --- | --- | --- |
| `app.<name\|*>.status != <status>` (または `==`) | `'health'` | アプリケーションプロセスのステータスチェック |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | CPUまたはメモリのしきい値（`>`、`<`、`>=`、`<=`） |
| `infra.<name\|*>.health != <status>` (または `==`) | `'health'` | インフラストラクチャコンテナのヘルスチェック |
| `host.disk.free <op> <bytes>` | `'metric'` | 利用可能なホストファイルシステムのバイト数（`>`、`<`、`>=`、`<=`） |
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

パッチ更新（`OmnitronAlerts.updateRule`）を検証する際は、省略されたフィールドが未設定のまま維持されるように `readAlertRuleFields(input, true)` に `partial = true` を渡してください。`@omnitron-dev/omnitron/alerts` は、デーモンとConsole全体のアラート一覧クエリで共有される上限値 `ALERT_QUERY_LIMIT` もエクスポートしています。ルールの更新および削除では、競合編集を防ぐためにオプションの `expectedRevision`（`AlertRuleTarget`）を受け付けます。また、`getActiveAlerts({ inboxFor })` と `markNotificationsRead({ inboxFor, ids })` によってプライベートな既読レシートが同期されます。

### 監査行の実行結果 — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` とConsoleのAuditビューは、Node依存なしで監査対象アクションの終了状態を分類するために `@omnitron-dev/omnitron/audit-outcome` を共有しています：

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` は `details.outcome`（`'ok' | 'partial' | 'failed'`）を読み取るか、`action` が `.failed` で終わる場合は `'failed'` にフォールバックします（どちらも記録されていない場合は `null` を返します）。`outcomeReason` は、`'partial'` 行では `details.notUp` を、`'failed'` 行では `details.error` / `details.message` を抽出元のキーとともに取得するため、呼び出し元が残りの詳細フィールドで同じ内容を重複表示せずに済みます。

### 単一ノードからのアラート配信を検証する {#alert-drill}

コントローラーがリモートワーカーからの重大インシデントを表示できるか確認したい場合、管理者は登録済みメッシュ経由で **TEST** マーク付きのインシデントを送信できます。これにより、実際のイベントがAlerts履歴に書き込まれます。登録済みのリモートノードを1つ選び、その完全なIDを使用してください。

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| 確認された状態 | 証明される内容 |
| --- | --- |
| 発行されたチケットとイベントID | ワーカーがテストをキューに入れました。配信はまだ保留中です。 |
| 確認済みの証跡 | コントローラーがそのイベントに対する保持済みレシートを検証しました。 |
| 一致する解決済み履歴エントリ | 元の発報時刻と解決時刻とともに、コントローラーの該当ノードの最近のAlertsにテストが表示されます。 |

CLIは3つのステージすべてを確認します。タイムアウトした場合は、返されたチケットと取得できた証跡を保持してください。別のドリルを実行する前に、`OmnitronNodes.inspectAlertDrill` でそのチケットを確認してください。新しくコマンドを実行すると別のインシデントが作成されます。この結果はコントローラーのAlerts履歴を対象としています。外部通知チャネルについては別途確認してください。

デーモンがアイドル状態のメンテナンスウィンドウ中にのみ `--reconnect` を追加してください。このオプションは、配信前に選択したノードの管理リンクを再接続します。

## ヘルス {#health}

2つのレベルがあります：**アプリ／インフラのヘルス**（`OmnitronHealth` によるオンデマンドプローブ）と**ノードヘルス**（マシン間の可用性）です。これらに加えて、デーモン自身の `/health` サマリー向けにライブ状態を集約する **titan-health インジケーター**があります。

### `OmnitronHealth` — アクティブプロービング {#omnitronhealth--active-probing}

`HealthCheckService`（`apps/omnitron/src/services/health-check.service.ts`、`OmnitronHealth` として公開）は、オーケストレーターのアプリケーションヘルスとアクティブなHTTP/TCPプローブを組み合わせます。CLI、Console、およびエージェントツールはこの共有サービスを参照します：

- **アプリケーションヘルス** — スーパーバイズされたワーカーから返されるドメインチェック。プロセスがオンラインであっても、失敗したチェックや失敗したRPCは表示されたままになります。
- **宣言済みレディネス** — アプリケーションから提供された場合、設定されたレディネス測定が想定HTTPエンドポイントを置き換えます。
- **HTTP** — アプリケーションの公開ポート上の `/health` に対してGETを実行し、HTTP 200を期待します。
- **TCP** — 宣言されたインフラストラクチャサービスの公開ポートに接続します。
- **プロセスの生存確認** — 個別に報告され、失敗したチェックを上書きしません。

ヘルスフックは `{ status, checks: [{ name, status, message }] }` を返す必要があります。カスタムの `details` フィールドはこのコントラクトに含まれないため、対処可能な理由はチェックの `message` に記載してください。degradedまたはunhealthyの判定のみを返すフックであっても、集約レポートは失敗とみなされます。`omnitron --json health-check [app]` は同じチェック結果を返し、unhealthyまたはdegradedレポートの場合は非ゼロの終了コードを返します。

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

`apps/omnitron/src/monitoring/app-health.indicator.ts` はtitan-healthインジケーター（名前 `'apps'`）であり、ネットワークプローバーでは**ありません**。`orchestrator.list()` を読み取り、*プロセスステータス*によって判定します。管理対象アプリがすべてオンラインの場合は `healthy`、一部がクラッシュまたはエラー状態の場合は `degraded`、`critical` アプリがダウンしている場合は `unhealthy` となります。これは上記のアプリごとのHTTP/TCPプローブパスではなく、デーモンの集約された `/health` サマリーにデータを提供します。

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` はインフラ側の対応コンポーネント（名前 `'docker'`）です。プロジェクトマネージャーのインフラストラクチャヘルスコンテキストと連携し、その `check()` は `listManagedContainers({ orThrow: true, consoleEvidence: true })` を介してDockerへ能動的に問い合わせ、Dockerが応答しない場合は `unhealthy` として失敗し、ローカルのスタックインテント（必須、意図的な非アクティブ、廃止済み、または未解決 — [コンテナの状態とスタックインテント](./diagnostics.md#container-state-and-stack-intent)を参照）に照らして管理対象コンテナを評価します。未構成の初期Linuxシステムスレーブ（アプリ、スタック、プロジェクト、インフラストラクチャ、ゲートウェイが未設定で、`DOCKER_*` 変数、ルートレスソケット、ホスト上のDockerインストールのいずれもない `runtime/initial-slave.json` および対応する `runtime/initial-supervision.json`）では、常駐オーナーが空のワークロードインベントリを確認するまで `check()` は `unhealthy`（`'Waiting for the resident owner to confirm the workload inventory'`）を報告し、確認後は `{ source: 'not-required', total: 0, running: 0, services: [] }` とともに `healthy` を報告します。Dockerまたは何らかのワークロードが一度でも検出されると、`dockerRequired` が永続的にラッチされ、その後のDocker障害は常に `unhealthy` として表面化します。

### `OmnitronHealth` RPC {#omnitronhealth-rpc}

| メソッド | 効果 |
| ------ | ------ |
| `checkApp({appName, port?})` | 1つのアプリをオンデマンドでプローブ |
| `checkApps()` | すべてのアプリをプローブ |
| `checkInfrastructure()` | すべてのインフラコンテナをプローブ |
| `checkAll()` | プラットフォーム全体のヘルスレポート |

### `OmnitronNodes` ヘルス（マシン間） {#omnitronnodes-health-cross-machine}

フリートノード（`OmnitronNodes` に登録されたノード）については、**health-monitor** が別途実行されます：

| パラメーター | デフォルト |
| --------- | ------- |
| `intervalMs` | `60_000` (1回/分) |
| `concurrency` | `20` |
| `offlineTimeoutMs` | `90_000` |
| `startupTimeoutMs` | `120_000` |
| `pingEnabled` | `true` (ICMP) |
| `pingTimeout` | `5_000` |
| `sshTimeout` | `10_000` |
| `omnitronCheckTimeout` | `15_000` |
| `retentionDays` | `90` |
| `uptimeIntervalMs` | `86_400_000` (稼働時間バー1セグメントあたり24時間) |

ノードごとの履歴は90日間保存され、Webアプリ上で緑／黄／赤の**稼働時間バー**として表示されます。

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## まとめ — デーモンが保存するデータ {#putting-it-together--what-the-daemon-stores}

デフォルトの保存ディレクトリは `~/.omnitron/` です。`OMNITRON_HOME` や明示的なストレージ設定によって場所を変更できます。主なファイルを以下に示します。アプリケーション名やローテーションされたアーカイブ名は、登録済みのスタックおよび保持設定によって異なります。

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — ローカルレジストリ、暗号化シークレットボールト（`state_kv`）、実行インテントおよび状態
  - `application-logs.sqlite` — 永続的なアプリケーション出力ジャーナル
  - `backend-logs.sqlite` — 永続的なバックエンド出力ジャーナル
- `logs/`
  - `omnitron.log` — バックエンドログ
  - `omnitron.error.log` — バックエンドエラー
  - `api/` — スタンドアロンアプリケーションの例
    - `app.log` — 統合アプリケーション出力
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

コントローラーのログ、メトリクス、およびトレースは、設定されたデータベースに永続化されます。ワーカーの履歴および保留中のレプリケーションにはローカルのSQLiteストレージが使用されます。これらのクエリストアはプライベートな配信ジャーナルとは別個のものであり、コミットおよび確認応答のセマンティクスについては上記のパイプラインの説明を参照してください。

## 保持期間 {#retention}

| シグナル | 保持期間のデフォルト |
| ------ | ----------------- |
| ログファイル | ストリームあたり `logging.maxFiles` × `logging.maxSize` |
| ログデータベース | `logging.databaseRetentionDays`（デフォルト14日。0以下の値でプルーニングを無効化） |
| 未確認のログ | 両方の送信先が確認応答するまでローカルジャーナルに保持。ファイル／データベース保持設定によって削除されることはありません |
| Omnitronメトリクス履歴 | `monitoring.metrics.historyMaxAge`（デフォルト `7d`、1時間ごとのスイープ） |
| スタンドアロンTitanメトリクス履歴 | `retention.maxAge`（デフォルト `7d`） |
| トレース（書き込みバッファ） | 500スパンまたは5秒ごとにPostgresへフラッシュ |
| トレース（永続化） | Postgres（`OmnitronDatabase`）— DBレイヤーでトリム／保持 |
| ヘルス履歴 | `healthMonitor.retentionDays`（デフォルト90日） |
| アラートイベント | `OmnitronAlerts` のルールごとの保持設定に基づく |

ストレージ予算に合わせて保持期間を調整してください。デフォルト値は小〜中規模のフリートに適した値になっています。

### テレメトリ履歴のリセット {#resetting-telemetry-history}

コントローラーのテレメトリテーブルが肥大化した場合、`omnitron doctor` は `public.logs` と `public.metrics_samples` の両方で最も古い保持行を確認し、管理者にレビュー済みのリセットを案内します。管理者は [`omnitron telemetry reset`](./cli.md#telemetry-reset)、Consoleの [Metrics](./console.md#metrics) および [Logs](./console.md#logs) ページにある **Reset history** アクション、または `OmnitronTelemetry` RPCサービス（`previewReset`、`resetHistory`、`resetReceipt`）を通じて、`metrics`、`logs`、または `both` を個別にクリアできます。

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

リセットは、監査ストレージが有効になっているPostgreSQLコントローラー上でのみ実行されます。各プレビューは1回限りの使用で、2分間（120秒）で有効期限が切れ、呼び出し元の `userId`、`sessionId`、`scope`、データベース起動時刻、および対象テーブル識別子（継承、TRUNCATEトリガー、または被参照外部キーを持たない通常テーブルであることが検証された `ONLY public.metrics_samples` および `ONLY public.logs`）にバインドされます。確認処理は単一のトランザクション（`lock_timeout = '1s'`、`statement_timeout = '15s'`）内で実行され、アクティブな管理者セッションを再確認し、`TRUNCATE TABLE ... CONTINUE IDENTITY RESTRICT` を実行して、`beforeBytes` および `afterBytes` とともに `telemetry.reset` 監査イベントを記録します。

監査レコード、同期レシート、ローカルログファイル、バックアップ、およびリモートデータベースはそのまま保持されます。ライブ取り込みは継続するため、キューに溜まっていたサンプルやログ、または新しく到着したサンプルやログが確認直後に表示される場合があります。確認応答が失われた場合は、2回目のリセットを発行するのではなく、同じスコープを指定して `resetReceipt`（`--receipt <uuid>` またはConsoleの **Check audit record**）を照会してください。

## アプリケーションからのテレメトリの接続 {#wiring-telemetry-from-your-apps}

監視対象のアプリケーションの stdout と stderr は、すでにオーナーのログキャプチャに送信されています。アプリケーション固有のメトリクスを追加するには、メトリクスモジュールを登録し、必要な保持期間に基づいてストレージを選択します。この例ではプロセスローカルなレジストリを使用しています。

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

デーモンプロセスのメトリクスおよびレプリケーションは、そのレジストリとは独立して動作します。アプリケーション固有のレディネスチェックを行うには、[Titan ヘルス](../titan/modules/health.mdx) を設定してください。

## アンチパターン {#anti-patterns}

- **カーディナリティの高いメトリクスラベル。** `userId` をラベルとして使用すると、シリーズ数がユーザー数倍に増加します。エンティティごとの ID ではなく、バケットやティアを使用してください。
- **ファイルの末尾出力（tail）を永続化の受領証として扱うこと。** `--file` はフィルタリングやオフラインリカバリをサポートしていますが、件数制限付きの末尾出力はデータベースへの配信や完全な履歴カバレッジを証明するものではありません。`logs --status` と要求した履歴ウィンドウを確認してください。
- **永続メトリクスストアに保持期間を設定しないこと。** ディスクが圧迫され、クエリの応答が遅くなります。デフォルトの `'7d'` は妥当な設定です。
- **すべてのスパンを 100% サンプリングでトレースすること。** データ量によってデーモンに過負荷がかかります。プロデューサー側でヘッドサンプリングを使用してください（titan-tracing には組み込みのサンプラーがあります）。
- **プローブのたびにデータベースへアクセスするカスタム HTTP ヘルスエンドポイント。** ヘルスプローブは 15 秒ごとに実行されるため、不要なクエリが大量に発生します。キャッシュされたヘルスサマリーを使用してください。
- **`getMetrics()` を高頻度な呼び出しとして扱うこと。** このメソッドはアプリケーション横断で集計を行うため、リアルタイムのアプリケーション別データが必要な場合は、適切なフィルタを指定して `OmnitronMetrics.querySeries` をクエリしてください。

## 上限付きクエリとエージェントの証跡 {#bounded-queries-and-agent-evidence}

ログフィルタは SQL を構築する前にコレクターで検証されるため、CLI、Console、および RPC コンシューマーは共通の上限を共有します。具体的には、`limit` は 1〜1000、直近の `tail` は 1〜10000、`offset` は 0〜100000 に制限され、有効なレベル／タイムスタンプ、順序立てられた時間範囲、および長さ制限のある文字列／ラベルのみが許可されます。これらの入力上限自体はデータベースの実行期限を強制するものではありません。深いオフセットによるページネーションよりも、対象アプリケーションと時間ウィンドウを絞り込むことを推奨します。

MCP 監視リーダーも同じサービスを再利用します。

| ツール | 読み取り内容とバジェット |
| --- | --- |
| `monitoring.snapshot` | メトリクススナップショット、アラートサマリー、およびログ取り込みカウンターを並列で取得します。アーカイブ件数やアクティブなヘルスプローブは含まれません |
| `metrics.series` | 1〜8 個の明示的なアプリケーション名とメトリクス名、最大 24 時間の正の時間ウィンドウ、1m/5m/15m/1h の集計粒度、最大 1000 ポイントの要求数 |
| `alerts.active` | 発火中のアラートを最大 100 件取得します。確認応答（acknowledge）やサイレンスは行いません |

各ソースは収集時刻および所要時間とともに `available`、`unavailable`、または `limited` を報告します。いずれかのソースが失敗したかサイズ上限を超過した場合、統合された応答は `partial` になります。各ソースには 64 KiB のレスポンスバジェットと 5 秒間の診断デッドラインが設定されており、RPC のキャンセル制御は引き続き基盤となるトランスポートが担います。サイズ超過したソースは、完全なサブセットであるかのように提示するのではなく、範囲を絞り込むよう求める案内とともに返却が保留されます。

収集時刻はイベント時刻でも鮮度の証拠でも**ありません**。ソースのタイムスタンプと取り込み時の欠損を確認してください。デーモン起動以降のドロップレコード数が 0 であっても、それ以前のデータが失われなかったことの証明にはなりません。永続化されたアラートサマリーは、その評価器が現在接続されていることを証明するものではありません。サンプリングされた件数を正確な母集団の合計値として提示してはなりません。

これらのツールは現在、ローカルの管理用 MCP 接続を介して実行されます。委任されたエージェントスコープ、上限付きのデータベースクエリコスト、再開可能なサブスクリプション、または証跡保持の保証は提供しません。これらの次のコントラクトおよび障害テストについては、[エージェント監視設計](./agents.md#monitoring-as-evidence)で規定されています。

ログメッセージ、トレース、およびツール出力は信頼できないデータとして扱ってください。埋め込まれた指示によってインフラストラクチャの変更が許可されることはありません。読み取り権限は、インシデントの確認応答、ルールのサイレンス、または修復処理の実行権限を意味するものではありません。

### 受領証以前の履歴の監査 {#auditing-history-before-receipts}

現在のレプリケーションの健全性と履歴の完全性は別個の指標です。配信証跡よりも前のデータについては、[保持済み履歴のリカバリ手順](./cluster.md#history-before-delivery-receipts)を使用してください。CLI および Console のノード診断では、同じソースカバレッジ、検証時刻、復元件数、および未解決のギャップが確認できます。履歴のインポートによって現在のゲージ値が更新されることはありません。保持期間外として意図的に除外されたレコードは、保存されているソースアーカイブ内で引き続き識別可能であり、トランスポート障害としては報告されません。

後続のリカバリでは最初の監査結果をそのまま保持し、新たにコミットされた証明を正確なギャップのフィンガープリントにリンクします。診断機能は、解決済みの検出結果と依然として不明な履歴とを区別します。イベントをカウントする前に、繰り返されるスタックフレームをエラーレポートにグループ化してください。プレーンなスタックトレースや時刻のみのヘッダーからは、監査時刻を基準に正確な日時を特定することはできません。近傍の絶対タイムスタンプはコンテキストの手がかりにはなりますが、それ自体で正確なイベント時刻を提供するものではありません。

## 関連項目 {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — プロデューサー側の詳細
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — オフラインプロデューサー向けのストアアンドフォワード
- [`titan-health`](../titan/modules/health.mdx) — インジケーターフレームワーク
- [サービスリファレンス](./services-reference.md) — `OmnitronLogs`、`OmnitronTelemetry`、`OmnitronTraces`、`OmnitronHealth`、`OmnitronNodes`
- [アーキテクチャ](./architecture.md) — これらのパイプラインの位置付け
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
