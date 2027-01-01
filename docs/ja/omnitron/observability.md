---
sidebar_position: 10
id: "ja/omnitron/observability"
slug: "/ja/docs/omnitron/observability"
title: "オブザーバビリティ"
description: "ログ、メトリクス、トレース、およびヘルス情報が Omnitron 内をどのように流れるかを説明します。"
locale: "ja"
canonicalId: "omnitron/observability"
canonicalSha256: "a427b6977d7e6e9b"
---

# オブザーバビリティ {#observability}

監視対象アプリケーションは、Titan および Omnitron を通じてログ、メトリクス、トレース、ヘルスシグナルを出力できます。利用可能なシグナルは、アプリケーションモジュール、計装、および構成されたストレージに依存します。デーモンが稼働していることは、計装が完全であることを意味するものではありません。ベースライン構成では、Prometheus、Loki、または Tempo を別途デプロイする必要はありません。

このページでは、問題が発生した際にどの設定を調整し、どのストレージを調査すべきかがわかるよう、これらのパイプラインをエンドツーエンドで説明します。

`apps/omnitron/src/{observability,monitoring,services}/` を基準に検証済みです。

## 4つのパイプライン {#the-four-pipelines}

| シグナル | 所有者 | ストレージ | 公開インターフェース |
| ------ | ----- | ------- | -------- |
| **Logs** | Titan PM キャプチャ + `LogManager` + `LogCollectorService` | プライベート SQLite 配信ジャーナル、アプリごとのファイル、PostgreSQL/SQLite `logs` | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Metrics** | `MetricsBridge`、Titan ストレージおよび `OmnitronSync` | コントローラー上の PostgreSQL、ワーカー上の SQLite 履歴およびアウトボックス | CLI および Console が `OmnitronMetrics` をクエリ |
| **Traces** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`)、書き込みバッファリングあり | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Health** | `OmnitronHealth` (アプリ/インフラプローブ) + `OmnitronNodes` ヘルスモニター (フリート) | state-store / ノード履歴内のローリングウィンドウ | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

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

Titan PM は、プールによって置き換えられるワーカーを含め、準備完了（readiness）前に出力キャプチャを組み込みます。各パイプは起動（spawn）から EOF まで 1 つの UTF-8 リーダーによって処理されます。初期化が失敗した場合でも、出力がストレージに到達する前提として `WorkerHandle` が存在している必要はありません。異なるプロセスインスタンスの stdout と stderr は個別に組み立てられます。同一の正規レコードがファイル、データベース、およびレプリケーションへと供給されます。

ローカル配信ファイルは、設定された Omnitron ストレージディレクトリ配下の `data/application-logs.sqlite` と `data/backend-logs.sqlite` です。これらは `synchronous=FULL` およびプライベートパーミッションを備えた SQLite WAL を使用します。保留中のメッセージと確定済みレコードは、プロセスの置き換え後も保持されます。未確認（unacknowledged）のログに対して、古い順の削除（oldest-first eviction）は適用されません。リカバリ処理では、PID だけでなく書き込み側のホストブートおよびプロセス起動 ID も確認します。未完了のレコードを定期的に再チェックするため、ハンドオフ後に前のバックエンドが停止しても、次の再起動までレコードが取り残されることはありません。元の書き込み側の生存期間を検証できない場合、それらのバイトは明示的な診断情報とともに保留状態のままとなり、書き込み側がまだ組み立てている可能性がある間は確定されません。macOS では、すべてのプロセスリーダーがブートセッション UUID と UTC で明示的に取得された生成タイムスタンプ（birth timestamp）を使用します。レガシーのタイムスタンプにはタイムゾーンが保持されていなかったため、文字列表現の変更やレガシー/UTC ID の混在は書き込み側が終了した証拠にはなりません。ネイティブでのプロセス終了またはホストブートの変更が確認されるまで、未完了のバイトは保留状態のままになります。キャプチャがジャーナルに書き込めない場合、パイプは一時停止され、同じフレームがリトライされます。ストレージの空き容量を監視してください。バックプレッシャーにより、満杯のパイプに書き込みを続けるアプリケーションが最終的にブロックされる可能性があります。

データベースからの応答は、それを囲むトランザクションがコミットされた後にのみ確認応答（acknowledge）されます。PostgreSQL での確定には、`synchronous_commit=on`、`fsync=on`、`full_page_writes=on`、およびロギング有効（logged）な `logs` テーブルが必要です。永続 SQLite では、`FULL`/`EXTRA` を指定した WAL、または `EXTRA` を指定したディスクロールバックジャーナルが必要です。スレーブのローカル行とレプリケーションアウトボックスは 1 つのトランザクションを共有します。リトライ時も元の ID が維持され、既存の ID に競合する内容が存在する場合は上書きされず、保持されたうえで報告されます。

データベースおよびアウトボックスの障害には、空のメッセージを持つ `AggregateError` の背後にある接続障害を含め、Titan の境界付き診断フォーマッターが使用されます。一般的な認証情報の形式はマスク（redacted）されます。確認に失敗すると現在のドレイン処理は拒否され、後でリトライするために同じレコードが保持されます。オーナーの確認応答中やシャットダウン中に即座にループすることはありません。CLI の取り込みステータスと Console は同じ読み取り値を使用し、取り込み（ingestion）、ローカルジャーナル、およびオーナージャーナルの障害を個別に表示します。古いバックエンドから報告された空のエラーも同様に障害として扱われ、詳細が利用できない旨の明示的な通知が付記されます。

ファイルプロジェクションには独自の確認応答があります。追記する前に、ジャーナルはファイル ID と元のオフセットを記録します。クラッシュ後は、一致する完全なバイト列が 1 回だけ受け入れられ、部分的な追記であることが証明された箇所はそのオフセットからリプレイされます。無関係または置き換えられたバイト列は診断情報を出力したうえでそのまま保持されます。ローテーションと圧縮は追記処理と直列化されます。ファイル保持ポリシーは `maxSize`/`maxFiles` に従って確認済みの過去アーカイブを削除する場合がありますが、保留中の配信レコードを削除することはありません。

### 時刻と複数行メッセージ {#time-and-multiline-messages}

- 構造化メッセージは、指定されたタイムスタンプを保持します。PostgreSQL はマイクロ秒単位で保存し、元のタイムスタンプもキャプチャメタデータ内に保持されます。順序付けにおいて端数の秒が捏造されることはありません。キャプチャシーケンスおよび安定した ID はイベント時刻とは別個に管理されます。
- 非構造化メッセージには、親プロセスがパイプから最初に読み取った時刻が付与されます。これはキャプチャ時刻であり、子プロセスがそのテキストを生成した時刻の証明ではありません。レコード詳細では `reported`、`captured`、`inferred`、またはレガシーの `observed` 時刻のいずれであるかが識別されます。
- JSON 行は明示的な境界を定義します。インデントされた継続行および連続する非構造化 stderr は、次の構造化境界または 100 ms のアイドル時間までプロセス/ストリームごとに組み立てられます。任意のプレーンテキスト出力には普遍的なメッセージ境界プロトコルが存在しないため、アプリケーション定義の正確な境界を得るには改行区切りの構造化 JSON を使用してください。
- 保留中の複数行レコードは、受け入れ済みと見なされる前にジャーナルに記録されます。オーナーが中断された場合でも、それらのバイトはリカバリ可能な状態で残ります。256 KiB を超える物理行にはリンクされたフラグメントが使用され、サイズ超過の複数行レコードは継続参照を保持します。フラグメント境界はテキストを破棄するのではなく、明示的なメタデータとして扱われます。
- 時刻のみの整形ヘッダー（pretty header）には日付の推論が必要です。日付のない過去の出力は不確定のままとなり、この実装では古いファイルに対して遡ってタイムスタンプを捏造することはありません。

### ファイルと起動失敗 {#files-and-startup-failures}

スタンドアロンアプリは `logs/{app}/app.log` に書き込み、プロジェクトアプリは `projects/{project}/{stack}/logs/{app}/app.log` に書き込みます。error および fatal レコードは `error.log` にも書き込まれます。JSON ファイルには `_omnitron` キャプチャメタデータが含まれます。デーモンは `logs/omnitron.log` に書き込みます。デフォルト値は `level: info`、`maxSize: 50mb`、`maxFiles: 10`、`compress: true` であり、アプリごとの上書きには `observability.logging` を使用します。

ネイティブエントリーガードは、Titan が利用可能になる前のインポートおよび初期化を保護します。これらは UTC 時刻、ID、コンポーネント、およびスタックトレースを含む 1 件の構造化障害を stderr に同期的に報告し、`$OMNITRON_HOME/data/startup-failures` 配下にプライベートなソースファイルを保存します。次に正常起動したバックエンドは、アトミックなインポートチェックポイントを備えた永続ジャーナルを通じてそれらのファイルを取り込みます。再起動を繰り返しても行が重複することはありません。ストレージ障害が発生した場合に stderr が最後の出力先となる可能性があるため、これらのソースファイルは証跡として保持してください。

インメモリテールは、利便性のための境界付きビューです。データベース履歴、永続的な保留配信、およびローテーションされたファイルはそれぞれ異なる保持期間と可用性を持っています。ライブウィンドウがいっぱいであっても、他のレコードが存在しないことの証明にはなりません。

`LogManager.dispose()` 実行中のファイルプロジェクションにはデフォルトで 5 秒の予算が設けられており、`LogManagerConfig.shutdownProjectionTimeoutMs` で設定可能です。処理中のレコードはジャーナルが閉じる前に完了し、予算が切れると次のレコードは延期されます。これによりバックログのドレイン時間に上限が設けられますが、OS の I/O 呼び出しのハングを制限するものではありません。延期されたレコードと追記インテントは SQLite に残り、次回起動後に同じ ID とオフセットでリプレイされます。同時に `dispose()` を呼び出した処理は、同じ完了イベントを待機します。これにより、派生ファイルの大きなバックログによってオーナーのシャットダウン完了通知が無期限に遅延するのを防ぎますが、未書き込みのレコードを破棄したり確認応答済みにしたりすることはありません。破棄処理以外で明示的に `flush()` を呼び出した場合は、引き続きファイルプロジェクションの完了を待機します。

### オーナーとスーパーバイザージャーナル {#owner-and-supervisor-journals}

常駐の実行オーナーは、バックエンドが置き換えられた場合でもワーカープールを所有します。
その構造化された stdout には、ワーカーの置換理由（`max_lifetime`、`request_count`、`memory_limit`、`memory_warning`）やプロセス終了が含まれます。stderr のみを保持すると、JSON ロガーが出力するエラーを含め、これらのイベントが失われます。

生成された launchd ジョブは stdout と stderr の両方を保持します。常駐モードでは、オーナーは `$OMNITRON_HOME/execution/owner-service.log` に、バックエンドガーディアンは `$OMNITRON_HOME/execution/supervisor.log` に書き込みます（上書き設定されている場合は、構成された execution ディレクトリ配下になります）。プログラムによるユニットレンダリングでは個別の `stdoutLog` を設定できますが、設定しない場合は両方のストリームが `stderrLog` を共有します。破棄パス、相対パス、および制御文字を含むパスは拒否されます。生成された systemd ユニットは、両方のストリームを明示的にジャーナルへルーティングします。

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

これらのネイティブのスーパーバイザージャーナルは、アプリケーションログアーカイブおよびその保持ポリシーとは別個のものです。ホストのジャーナル保持設定またはファイルローテーションをこれらに適用してください。インストール済みのユニットを編集しても、実行中プロセスのファイル記述子は再接続されません。新旧の定義を確認し、元のランタイムおよびプライベート構成を保持したうえで、制御されたオーナーの再起動をスケジュールしてください。これによりオーナー配下のアプリケーションが再起動されます。バックエンドのみのハンドオフでは、オーナーのロギングは変更されません。古いユニットによってすでに破棄されたレコードは復元できません。

### `OmnitronLogs` RPC {#omnitronlogs-rpc}

| メソッド | 効果 |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | エントリをフィルタリングして返します（注意: 全文検索フィルタは `grep` ではなく `search` です。ページネーションには `limit`/`offset` を使用します） |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | 直近の `tail` 件（デフォルトは 100）のエントリを時系列順に返します — 準リアルタイムのテーリングにはポーリングを使用してください |
| `getLogStats()` | 正確な保存件数とアーカイブ範囲を取得します。ポーリング用のヘルスチェックではなく分析用クエリです |
| `getIngestionStats()` | キャプチャ機能、永続化待ちのレコード数およびバイト数、オーナーエラー、最後に確認された DB コミット、最後の書き込み失敗を取得します。ポーリング負荷は低いです |

`streamLogs` はプッシュ型のサブスクリプションではなく、ポーリングに適した「直近エントリ」の呼び出しです。`since` は指定したタイムスタンプの境界値を含むため、行 ID で重複を排除してください。レスポンス件数は `tail` によって上限が制限されるため、完全な過去期間やライブテールの上限を超えるバーストを確認する場合は `queryLogs` を使用してください。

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

コンソールの **Logs** と `omnitron logs --status` は、どちらも同じ `OmnitronLogs.getIngestionStats()` の値を参照しています。ローカル起動時の stdout/stderr ファイルも `OmnitronLogs.readLocalLaunchLogs(...)` を通じて読み取ることができます。このステータスは接続先のバックエンドの状態を示すものであり、ログテーブルでリモートノードを選択しても、ローカルの取り込みカウンタがリモートの証跡に変わるわけではありません。リモート配信パスについては、ノードレプリケーションの診断情報を確認してください。

`lastCommitAt` はデータベースへのコミット成功時刻であり、最新イベントのタイムスタンプではありません。`journal.pending` には配信待ちのレコードが含まれ、`journal.assembling` は結合処理中のメッセージを示します。`ownerPending` は観測されたオーナー側のバックログです。`lastError`、`ownerError`、およびジャーナルエラーは障害の原因を示します。利用不可または古いバックエンドでのゼロ値は、証跡の代わりにはなりません。カウンタはこのコレクターの稼働期間中の状態を示すものであり、過去データが一度も失われていないことの証明ではありません。

`capture: legacy-owner` は、実行中のオーナーが永続プロトコルに対応していないことを明示的に意味します。バックエンドのみの更新では、古いオーナーによる切り詰め、揮発性のイベントバックログ、またはパイプのタイムスタンプ欠落を修復できません。オーナーを更新するには、承認されたアプリケーションの再起動が必要です。新しいオーナーに対してレガシーバックエンドを組み合わせるような暗黙のロールバックは行わないでください。すべてのジャーナルを保持したまま、一致するオーナーとバックエンドのペアを復元してください。

レガシーオーナーを置き換える前に、正確なオーナー/バックエンドのリリースペア、スーパービジョン構成、アプリケーションインベントリ、再起動構成、およびオンライン SQLite バックアップを保存してください。移行候補とロールバック対象は同じ依存関係クロージャで準備してください。
アプリケーションを停止する前に、移行候補、ホスト上の実際の Node 実行ファイルとプリロード引数、およびデーモンの作業ディレクトリを使用して、分離されたプロセス内でアプリケーションのブートストラップ宣言を読み取ってください。パッケージのインポート確認だけでは子プロセスの読み込みは検証されません。デーモンが作業ディレクトリを変更した場合でも、フレームワークのプリロードはインストール済みランタイムから解決される必要があります。アプリケーション定義から参照されるディレクトリを保持してください。
アプリケーションをグレースフルにドレインし、両方のスーパーバイザを停止して、レビュー済みの 1 つのペアとしてオーナーとバックエンドを置き換えたあと、保存したインベントリと監視状態を復元してください。オーナーの再起動では既存のパイプやワーカースレッドを引き継げないため、通常のバックエンドハンドオフがシームレスに行われる場合であっても、制御されたアプリケーションのメンテナンスウィンドウが必要です。

CLI とコンソールの両方が永続キャプチャを報告し、データベースへのコミットが確認され、オーナー/ジャーナルのエラーがなく、保留中レコードが確認応答された後にのみ移行を受理してください。アプリケーションの健全性、RPC/レプリケーションの進捗、およびイミュータブルな実験 ID は個別のチェックとして検証してください。プロセスが稼働していることだけでは十分ではありません。
ロールバックでは、現在のすべてのデータと配信ジャーナルを保持したまま、保存されたリリースペアとスーパービジョン構成を復元します。新しい書き込みの上に古いデータベーススナップショットをリストアしないでください。元のキャプチャ証跡を持たない過去レコードは、アップグレード後もその制約を保持します。ラベルを付け直すことで元のタイムスタンプを再構築することはできません。

コンパクト表示のログ行にはイベント時刻が表示されます。展開されたメタデータには、キャプチャ ID、プロセス、ストリーム、シーケンス、完全なタイムスタンプ、および時刻基準が含まれます。CLI の JSON 出力にも同じメタデータが含まれます。`LogEntryDto.timestamp` は互換性のためにエポックミリ秒のまま維持されるため、元の小数精度を確認するにはメタデータを使用してください。

## メトリクス {#metrics}

### フロー {#flow}

デーモンは Titan を通じてプロセス観測値を収集します。ワーカーのサンプルは、1 つの SQLite トランザクション内でローカル履歴とレプリケーションのアウトボックスに書き込まれます。コントローラーは保留中のエントリを取得し、結果の履歴を PostgreSQL に書き込みます。CLI と Console は同じストレージ診断を読み取ります。詳細は[メトリクスのデータフロー](./architecture.md#data-flow--metrics-aggregation)を参照してください。

### メトリクスの永続化と確定 {#metric-persistence-and-confirmation}

デーモンのメトリクス履歴には Titan の SQL アダプターが使用されます（マスターでは PostgreSQL、更新されたスレーブデーモンでは SQLite）。Console の履歴クエリ、CLI の診断、および `metrics-storage` ヘルスインジケーターはすべて同じストアを参照します。書き込み専用の別のメトリクステーブルは保持されません。

- ローカルの収集呼び出しは計測値をキューに入れます。`flush()` は選択されたストレージがキュー内の書き込みを完了したことを確認し、`recordDurable()` は永続的なコミットレシートを返すか、失敗時に reject します。
- スレーブは各メトリクスとそのレプリケーションアウトボックスエントリをアトミックにコミットします。保留中のキューはデーモンの置き換えやデータベースの再接続を経ても保持されます。
- マスターは受信したメトリクスと `sync_ingested` の結果をアトミックにコミットします。レスポンスが欠落した場合は送信元の同じエントリが保留のままとなり、リプレイ時にはメトリクスを二重に書き込むことなく既存の結果を返します。
- 元のサンプルのタイムスタンプと送信元ノードのラベルは転送後も保持されます。各ポーリングサイクルでは 1 つのプロセスサンプラーのみが実行され（重複する同時サンプラーを防止）、ライブの Prometheus レジストリは未確認のステージング値ではなく、レプリケーションによってコミットされた正確なサンプルを公開します（レジストリ自体は履歴データベースではありません）。低速な書き込みによって PostgreSQL の保持期間処理が延期された場合、期限超過のクリーンアップは再試行する前にレプリカコミット間のローカルのライター／バックログのアイドル区間をプローブします。

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

最初のコマンドには、`storage.status` と Console の Metrics ページに表示されるものと同じサマリー／詳細が含まれます。CLI と Console のどちらも、`@omnitron-dev/omnitron/metrics-storage-reading` の `metricsStorageReading(status, now?)` を通じて `MetricsStorageStatus` を解釈し、`{ severity, summary, detail }` を返します。これにより、永続・揮発性・不明なストレージ、キュー内のサンプル数／バイト数、完了した書き込み、エラー、リテンションの失敗（延期された PostgreSQL の vacuum／WAL／時間バジェットのパスを含む）、および既知の欠損を区別します。収集／書き込みカウンターは、確定済みのリトライを含め現在の MetricsService インスタンスの状態を表します。インポートされた履歴と受信したレプリケーションコミットにはそれぞれ独自の証跡があり、レプリケーションのレシートカウンターはディスク上で追跡エポックを保持します。RPC 呼び出しの成功やキューが空であることをもってデータベースの確定の代わりとすることはありません。

マイグレーション `015_persistent_metrics` は、Omnitron の既存の Kysera ベースのマイグレーションライフサイクルを通じて Titan の `metrics_samples` テーブルとインデックスを作成します。常駐バックエンドの場合は、ハンドオフ前にレビュー済みの追加型スキーマ移行を準備・適用し、その正確なロールバックランタイムとレシートを保持してください。バックエンドをロールバックするためにダウンマイグレーションを実行しないでください。スレーブの更新にはローカルの SQLite スキーマイニシャライザーが使用されます。アプリケーション側に直接の Kysera 依存関係は不要です。

古い未検証のレシートは履歴上の証跡として保持されます。アップグレードによってそれらを遡って証明することはできません。`omnitron --json node reconcile <node>` は保持されているメトリクスペイロードをデータベースと比較し、`--restore` は欠落しているサンプルを明示的に修復して新しいコミット証明を記録します。元の記録自体は変更されません。Console と CLI は後から行われた検証／復元を分けて表示します。詳細は[リコンシリエーションの制限とリカバリ](./cluster.md#reconcile-historical-metric-receipts)を参照してください。マスターの更新により新しい配信に対する確定処理は即座に改善されますが、送信元のポーリングプロデューサーがアトミックなアウトボックスに切り替わるのは、そのバックエンドが更新された後になります。

通常の収集バッファーは容量制限があり、コミット前は揮発性です。デフォルトは 50,000 サンプル / 16 MiB であり、オーバーフローは報告されるものの永続化済みとして確認応答されることはありません。チャート履歴は Titan の保持ポリシーに渡される `monitoring.metrics.historyMaxAge`（デフォルト `7d`）を使用します。たとえば `historyMaxAge: '24h'` では 1 日分を保持します。レガシーの数値フィールド `monitoring.metrics.retention` は SQL 履歴を制御しません。チャート履歴のプルーニングと配信済みレプリケーションエントリのプルーニングは別の操作です。永続呼び出し、データベース設定、クエリバジェット、オプションのストレージアダプターについては、[Titan メトリクスコントラクト](../titan/modules/metrics.mdx)を参照してください。

### プロデューサー側 — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` は、デーモン内のブリッジとして以下の役割を担います。

- デーモンサービス間で共有される `MetricsService` をホストします。
- デーモン内部のメトリクス（RPC 呼び出し回数、アプリ監視イベント、インフラリコンサイラーの結果）をアプリ側のメトリクスと同じ間隔でストレージへプッシュします。
- アプリごとのシリーズと並行してデーモンレベルの `omnitron_*` シリーズを生成します。

### アプリケーションメトリクスとワーカーレプリケーション {#application-metrics-and-worker-replication}

アプリケーション固有の計測器を使用するには `TitanMetricsModule` をインポートします。インメモリのアプリケーションレジストリは、そのプロセス内にサンプルを保持します。アプリケーション独自の履歴保持が必要な場合は、永続ストレージアダプターを設定してください。サンプルの記録、クエリ、フラッシュについては[Titan メトリクスガイド](../titan/modules/metrics.mdx)で解説しています。

デーモンは自身が監視するプロセスをサンプリングします。ワーカーは 1 つの SQLite トランザクション内でサンプルとレプリケーションエントリを書き込みます。コントローラーは認証済みメッシュ経由でエントリを取得し、配信証跡をコミットして送信元に確認応答を返します。永続化状況とレプリケーションのバックログを確認するには `omnitron --json metrics` とノード診断を使用してください。古いソースでは証跡のカバレッジが異なる場合があります。

### 読み取り側 — `OmnitronMetrics`（`titan-metrics` より） {#read-side--omnitronmetrics-from-titan-metrics}

デーモンは Titan のメトリクスサービスの上に、ロール保護された `OmnitronMetricsRpcService` ファサードを登録します。Web アプリと CLI は同じコントラクトを使用します。

`getSnapshot`、`querySeries`、`getPrometheusText`、`getStorageStatus`、および制限されたメンテナンス操作を含む完全な API については、[titan-metrics ドキュメント](../titan/modules/metrics.mdx)を参照してください。

### Prometheus スクレイプエンドポイント — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` は RPC サーフェスと*並行して*小型のスタンドアロン HTTP サーバーを実行するため、既存の Prometheus からデーモンを直接スクレイプできます。

- `GET /metrics` → text/plain 形式の Prometheus エクスポジション（アプリごとのゲージを更新した後の `metrics.getPrometheusText()`）。
- `GET /healthz`（および `/health`）→ Liveness プローブ向けの `ok`。
- その他すべて → 404、GET 以外 → 405。

ポートのデフォルトは `httpPort + 3`（≈ `9803`）で、集約カウンターがネットワーク全体に公開されないよう**デフォルトでは `127.0.0.1` にバインド**されます。リモートからスクレイプする場合は、`0.0.0.0` にバインドし、**かつ**ベアラートークン（`authToken`）を設定してください。これにより、`/metrics` は `Authorization: Bearer <token>`（定数時間比較）を要求するようになり、`/healthz` は公開のまま維持されます。トークンなしでループバック以外にバインドすると、目立つ警告がログに出力されます。

したがって「別途 Prometheus をデプロイする必要はない」という基本方針は変わりませんが、実際に Prometheus を運用している場合は、RPC の読み取りパスではなくこのエンドポイントを指定してください。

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

これは標準的な「全体のリソース使用状況」スナップショットであり、ダッシュボードの概要タイルで使用されます。

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # local PostgreSQL lock/wait, databaseBytes, relation and metrics_samples index sizes
```

`--local-postgres-waits` はデータベース全体の `databaseBytes` を計算する前に、リレーションサイズ（`metrics_samples`、`logs`、`sync_ingested`）および個別の `metrics_samples` インデックスサイズとスキャン回数を計測するため、データベース全体のタイムアウトによってテーブルごとやインデックスごとの計測値が破棄されることはありません。

時系列クエリ（`OmnitronMetrics.querySeries`）には Web アプリを使用してください。`OmnitronMetrics` はデーモンでホストされるサービスであるため、（管理対象アプリ内で実行中のサービスを対象とする）`omnitron exec` からは到達できません。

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
| `ingestSpan(span)` | スパンを 1 件送信する |
| `ingestBatch({spans})` | 複数のスパンを一括送信する |
| `getTrace({traceId})` | 1 つのトレースを取得する（含まれる全スパン） |
| `queryTraces(filter)` | サービス / 操作 / 実行時間 / タグ / 時刻でフィルタリングする |
| `getServiceMap()` | 導出された `service_a → service_b` の呼び出しグラフを取得する |

ストレージはインメモリリングではなく **Postgres バックエンド**です。`TraceCollectorService` がスパンを書き込みバッファーに蓄積し（バッファーが 500 スパンに達するか 5 秒ごとに `OmnitronDatabase` へフラッシュします）、`getTrace` / `queryTraces` / `getServiceMap` はそのテーブルに対して SQL クエリを実行します。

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

専用の `omnitron traces` コマンドはありません。`OmnitronTraces` はデーモンでホストされる RPC サービスであり、`omnitron exec` は（アプリ名でルーティングするため）*管理対象アプリ内の*サービスにしか到達できないため、トレース API は CLI からではなく Web アプリの `/traces` ページから利用されます。

## 運用障害 {#operational-failures}

[診断ガイド](./diagnostics.md)では、障害の捕捉、CLI および Console における復旧状態、および Titan 通知による任意の配信について説明しています。ランタイムインジケーターは、アプリケーションプロセスやインフラストラクチャの健全性とは独立して、未解決のデーモン障害を報告します。

### アラートルールの構文と検証 — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

デーモンの評価処理、Console のルールフォーム、および `omnitron doctor` は、外部依存のない単一モジュール `@omnitron-dev/omnitron/alerts` を共有しています。そのため、エバリュエーターが解析できないルールは、暗黙的に正常（グリーン）のまま残るのではなく、作成前に拒否されます。

受け付けられる 5 つの式形式（`ALERT_EXPRESSION_FORMS`、`ALERT_EXPRESSION_HELP` に要約）は次のとおりです。

| 式形式 | ルール種別（`alertRuleTypeOf`） | 意味 |
| --- | --- | --- |
| `app.<name\|*>.status != <status>`（または `==`） | `'health'` | アプリケーションプロセスのステータスチェック |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | CPU またはメモリのしきい値（`>`, `<`, `>=`, `<=`） |
| `infra.<name\|*>.health != <status>`（または `==`） | `'health'` | インフラストラクチャコンテナのヘルスチェック |
| `host.disk.free <op> <bytes>` | `'metric'` | ホストファイルシステムの空き容量バイト数（`>`, `<`, `>=`, `<=`） |
| `host.storage.health == degraded` | `'health'` | Linux RAID / NVMe ストレージの劣化 |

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

パッチ更新（`OmnitronAlerts.updateRule`）を検証する際は、`readAlertRuleFields(input, true)` に `partial = true` を渡すことで、省略されたフィールドが未指定のまま維持されます。`@omnitron-dev/omnitron/alerts` は、デーモンと Console のアラート一覧クエリで共通して使用される上限値 `ALERT_QUERY_LIMIT` もエクスポートします。ルールの更新および削除では、競合編集を防ぐために任意の `expectedRevision`（`AlertRuleTarget`）を受け付け、`getActiveAlerts({ inboxFor })` と `markNotificationsRead({ inboxFor, ids })` によってプライベートな既読確認（read receipts）を同期します。

### 監査行の結果 — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` と Console の Audit ビューは、`@omnitron-dev/omnitron/audit-outcome` を共有し、Node への依存なしで監査対象アクションの終了結果を分類します。

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` は `details.outcome`（`'ok' | 'partial' | 'failed'`）を読み取るか、`action` が `.failed` で終わる場合に `'failed'` へフォールバックします（どちらも記録されていない場合は `null` を返します）。`outcomeReason` は、`'partial'` 行に対して `details.notUp` を、`'failed'` 行に対して `details.error` / `details.message` をソースキーとともに抽出し、呼び出し元が残りの詳細フィールドで同じ情報を重複表示しないようにします。

### 単一ノードからのアラート配信を検証する {#alert-drill}

コントローラーはリモートワーカーからの重大インシデントを表示できるでしょうか。管理者は、登録済みのメッシュを通じて **TEST** マーク付きのインシデントを送信できます。これにより、Alerts 履歴に実際のイベントが書き込まれます。登録済みのリモートノードを 1 つ選び、その完全な ID を指定してください。

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| 確認事項 | 証明される内容 |
| --- | --- |
| 発行されたチケットとイベント ID | ワーカーがテストをキューに入れました。配信はまだ保留中です。 |
| 確認済みの証跡（evidence） | コントローラーがそのイベントの保持された確認応答を検証しました。 |
| 一致する解決済みの履歴エントリ | 元の発火時刻および解決時刻とともに、そのノードに対するコントローラーの最近の Alerts にテストが表示されます。 |

CLI はこれら 3 つの段階すべてを確認します。タイムアウトした場合は、返されたチケットとすべての証跡を控えておいてください。別のドリルを実行する前に、`OmnitronNodes.inspectAlertDrill` でそのチケットを調査してください。新しいコマンドを実行すると別のインシデントが作成されます。この結果はコントローラーの Alerts 履歴を対象としているため、外部の通知チャネルについては別途確認してください。

`--reconnect` は、デーモンがアイドル状態にあるメンテナンスウィンドウ内でのみ追加してください。このオプションは、配信前に選択したノードの管理リンクを再接続します。

## ヘルス（健全性） {#health}

**app/infra health**（`OmnitronHealth` によるオンデマンドプローブ）と **node health**（マシン間の可用性）の 2 つのレベルがあります。さらにその上位に **titan-health インジケーター**があり、デーモン自身の `/health` サマリー向けにライブ状態を集約します。

### `OmnitronHealth` — アクティブプロービング {#omnitronhealth--active-probing}

`HealthCheckService`（`apps/omnitron/src/services/health-check.service.ts`、`OmnitronHealth` として公開）は、オーケストレーターのアプリケーションヘルスとアクティブな HTTP/TCP プローブを組み合わせます。CLI、Console、およびエージェントツールは、この共有サービスを参照します。

- **アプリケーションヘルス** — 監視対象ワーカーが返すドメインチェックです。プロセスがオンラインであっても、失敗したチェックや失敗した RPC は可視化されたままになります。
- **宣言されたレディネス** — アプリケーションから設定済みのレディネス計測値が提供されている場合、想定される HTTP エンドポイントの代わりに使用されます。
- **HTTP** — アプリケーションの公開ポート上の `/health` へ GET リクエストを送信し、HTTP 200 を期待します。
- **TCP** — 宣言されたインフラストラクチャサービスの公開ポートへ接続します。
- **プロセス生存状態（liveness）** — 個別に報告され、失敗したチェックを上書きすることはありません。

ヘルスフックは `{ status, checks: [{ name, status, message }] }` を返す必要があります。独自の `details` フィールドはこのコントラクトに含まれないため、対処可能な理由はチェックの `message` に記載してください。degraded または unhealthy の判定のみを返すフックであっても、集約レポートは失敗扱いとなります。`omnitron --json health-check [app]` は同じチェック結果を返し、unhealthy または degraded のレポートの場合はゼロ以外の終了コードを返します。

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

`apps/omnitron/src/monitoring/app-health.indicator.ts` は titan-health インジケーター（名前 `'apps'`）であり、ネットワークプローバーでは**ありません**。`orchestrator.list()` を読み取り、*プロセス状態*に基づいて評価します。管理対象のすべてのアプリがオンラインの場合は `healthy`、一部がクラッシュまたはエラー状態の場合は `degraded`、`critical` なアプリがダウンしている場合は `unhealthy` となります。これは上記のアプリ単位の HTTP/TCP プローブ経路ではなく、デーモンの集約 `/health` サマリーに情報を供給します。

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` は、これに対応するインフラ側のインジケーター（名前 `'docker'`）です。プロジェクトマネージャーのインフラストラクチャヘルスコンテキストに接続されており、その `check()` は `listManagedContainers({ orThrow: true, consoleEvidence: true })` を通じて Docker に能動的にクエリを実行します。Docker が応答しない場合は `unhealthy` として失敗し、ローカルのスタック意図（必須、意図的な非アクティブ、廃止済み、または未解決 — [コンテナ状態とスタック意図](./diagnostics.md#container-state-and-stack-intent)を参照）に照らして管理対象コンテナを評価します。

### `OmnitronHealth` RPC {#omnitronhealth-rpc}

| メソッド | 効果 |
| ------ | ------ |
| `checkApp({appName, port?})` | 1 つのアプリをオンデマンドでプローブする |
| `checkApps()` | すべてのアプリをプローブする |
| `checkInfrastructure()` | すべてのインフラコンテナをプローブする |
| `checkAll()` | プラットフォーム全体のヘルスレポートを取得する |

### `OmnitronNodes` ヘルス（マシン間） {#omnitronnodes-health-cross-machine}

フリートノード（`OmnitronNodes` に登録されたノード）については、**health-monitor** が別途実行されます。

| パラメーター | デフォルト値 |
| --------- | ------- |
| `intervalMs` | `60_000`（1 分ごと） |
| `concurrency` | `20` |
| `offlineTimeoutMs` | `90_000` |
| `startupTimeoutMs` | `120_000` |
| `pingEnabled` | `true`（ICMP） |
| `pingTimeout` | `5_000` |
| `sshTimeout` | `10_000` |
| `omnitronCheckTimeout` | `15_000` |
| `retentionDays` | `90` |
| `uptimeIntervalMs` | `86_400_000`（稼働率バーの 1 セグメントあたり 24 時間） |

ノードごとの履歴は 90 日間保存され、Web アプリ上で緑・黄・赤の**稼働率バー**として表示されます。

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## まとめ — デーモンが保存するデータ {#putting-it-together--what-the-daemon-stores}

デフォルトの保存ディレクトリは `~/.omnitron/` ですが、`OMNITRON_HOME` や明示的なストレージ設定によって場所を変更できます。主なファイルを以下に示します。アプリケーション名やローテーション済みアーカイブ名は、登録されているスタックおよび保持設定によって異なります。

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — ローカルレジストリ、暗号化シークレットボールト（`state_kv`）、実行意図および状態
  - `application-logs.sqlite` — 永続的なアプリケーション出力ジャーナル
  - `backend-logs.sqlite` — 永続的なバックエンド出力ジャーナル
- `logs/`
  - `omnitron.log` — バックエンドログ
  - `omnitron.error.log` — バックエンドエラーログ
  - `api/` — スタンドアロンアプリケーションの例
    - `app.log` — 統合されたアプリケーション出力
    - `error.log` — エラー出力
    - `app.log.1.gz` — 保持されているアーカイブの例
- `projects/`
  - `{project}/`
    - `{stack}/`
      - `logs/`
        - `{app}/` — プロジェクトのアプリケーションログおよびローテーション済みアーカイブ
- `execution/` — 常駐オーナーおよびガーディアンジャーナル
- `secrets.enc` — レガシーなワンショットインポートファイル（初回読み込み時に `daemon-state.db` へ移行され、リンク解除されます）
:::

コントローラーのログ、メトリクス、およびトレースは、設定されたデータベースに永続化されます。ワーカーの履歴と保留中のレプリケーションにはローカルの SQLite ストレージが使用されます。これらのクエリストアはプライベートな配信ジャーナルとは別のものです。コミットおよび確認応答（acknowledgment）のセマンティクスについては、上記のパイプラインの説明を参照してください。

## 保持期間（リテンション） {#retention}

| シグナル | デフォルトの保持設定 |
| ------ | ----------------- |
| ログファイル | ストリームごとに `logging.maxFiles` × `logging.maxSize` |
| ログデータベース | `logging.databaseRetentionDays`（デフォルト 14 日。0 以下の値で削除を無効化） |
| 未確認のログ | 両方の送信先が確認するまでローカルジャーナルに保持。ファイルやデータベースの保持期限によって削除されることはありません |
| Omnitron メトリクス履歴 | `monitoring.metrics.historyMaxAge`（デフォルト `7d`、毎時スイープ） |
| スタンドアロン Titan メトリクス履歴 | `retention.maxAge`（デフォルト `7d`） |
| トレース（書き込みバッファ） | 500 スパンまたは 5 秒ごとに Postgres へフラッシュ |
| トレース（永続） | Postgres（`OmnitronDatabase`） — DB レイヤーで削除・保持を管理 |
| ヘルス履歴 | `healthMonitor.retentionDays`（デフォルト 90 日） |
| アラートイベント | `OmnitronAlerts` のルールごとの保持設定に従う |

ストレージ容量の予算に合わせて保持期間を調整してください。デフォルト値は小〜中規模のフリートに適した設定になっています。

### テレメトリ履歴のリセット {#resetting-telemetry-history}

コントローラーのテレメトリテーブルが肥大化した場合、`omnitron doctor` は `public.logs` と `public.metrics_samples` の双方で保持されている最も古い行を確認し、管理者にレビュー済みのリセット手順を案内します。管理者は、[`omnitron telemetry reset`](./cli.md#telemetry-reset)、Console の [Metrics](./console.md#metrics) および [Logs](./console.md#logs) ページにある **Reset history** アクション、または `OmnitronTelemetry` RPC サービス（`previewReset`、`resetHistory`、`resetReceipt`）を通じて、`metrics`、`logs`、または `both` を個別にクリアできます。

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

リセットは、監査ストレージが有効化された PostgreSQL コントローラー上でのみ実行できます。各プレビューは 1 回限り有効で、2 分（120 秒）で期限切れとなり、呼び出し元の `userId`、`sessionId`、`scope`、データベース起動時刻、および対象テーブル識別子（継承、TRUNCATE トリガー、および被参照外部キーを持たない通常テーブルであることが検証された `ONLY public.metrics_samples` と `ONLY public.logs`）にバインドされます。確定処理は単一のトランザクション（`lock_timeout = '1s'`、`statement_timeout = '15s'`）内で実行され、アクティブな管理者セッションを再確認し、`TRUNCATE TABLE ... CONTINUE IDENTITY RESTRICT` を実行した上で、`beforeBytes` と `afterBytes` を含む `telemetry.reset` 監査イベントを記録します。

監査レコード、同期確認応答、ローカルログファイル、バックアップ、およびリモートデータベースには一切変更が加えられません。ライブ取り込みは継続されるため、キューに入っていたサンプルやログ、または新しく到着したサンプルやログが確定直後に表示される場合があります。確定応答が失われた場合は、2 回目のリセットを実行するのではなく、同じスコープを指定して `resetReceipt`（`--receipt <uuid>` または Console の **Check audit record**）を照会してください。

## アプリケーションからのテレメトリ連携 {#wiring-telemetry-from-your-apps}

監視対象アプリケーションの標準出力および標準エラー出力は、すでにオーナーのログ捕捉に到達しています。アプリケーション固有のメトリクスを追加するには、メトリクスモジュールを登録し、必要な保持期間に基づいてストレージを選択してください。この例ではプロセスローカルのレジストリを使用しています。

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

デーモンプロセスのメトリクスおよびレプリケーションは、このレジストリとは独立して動作します。アプリケーション固有のレディネスチェックについては、[Titan ヘルス](../titan/modules/health.mdx)を設定してください。

## アンチパターン {#anti-patterns}

- **高カーディナリティなメトリクスラベル。** `userId` をラベルとして使用すると、シリーズ数がユーザー数倍に増加します。エンティティごとの ID ではなく、バケットまたはティアを使用してください。
- **ファイルの末尾（tail）を永続化の確認レシートとして扱うこと。** `--file` はフィルターやオフライン復旧をサポートしますが、上限付きの末尾出力だけではデータベースへの配信や履歴全体の網羅性は証明されません。`logs --status` とリクエストした履歴ウィンドウを確認してください。
- **永続メトリクスストアに保持期間（リテンション）を設定しないこと。** ディスクがいっぱいになり、クエリが遅くなります。デフォルトの `'7d'` が妥当な設定です。
- **すべてのスパンを 100% サンプリングでトレースすること。** データ量によってデーモンに過大な負荷がかかります。プロデューサー側でヘッドサンプリングを使用してください（titan-tracing には組み込みのサンプラーがあります）。
- **プローブのたびにデータベースへアクセスするカスタム HTTP ヘルスエンドポイント。** ヘルスプローブは 15 秒ごとに実行されるため、不要なクエリが大量に発生します。キャッシュされたヘルスサマリーを使用してください。
- **`getMetrics()` を高頻度な呼び出しとして扱うこと。** これはアプリケーション横断で集計を行うため、アプリごとのリアルタイムデータが必要な場合は、適切なフィルターを指定して `OmnitronMetrics.querySeries` をクエリしてください。

## 上限付きクエリとエージェントの証跡 {#bounded-queries-and-agent-evidence}

ログフィルターは SQL の構築前にコレクター内で検証されるため、CLI、Console、および RPC の各コンシューマーは同じ上限を共有します。すなわち、`limit` は 1〜1000、直近 `tail` は 1〜10000、`offset` は 0〜100000、有効なレベル／タイムスタンプ、順序付けられた時間範囲、および長さ制限付きの文字列／ラベルです。これらの入力上限自体はデータベースの実行デッドラインを課すものではありません。深いオフセットページネーションよりも、対象アプリケーションと時間ウィンドウを狭く絞ることを推奨します。

MCP モニタリングリーダーも同じサービスを再利用します。

| ツール | 読み取り内容とバジェット |
| --- | --- |
| `monitoring.snapshot` | メトリクススナップショット、アラートサマリー、およびログ取り込みカウンターを並列取得。アーカイブ件数やアクティブなヘルスプローブは含まれません |
| `metrics.series` | 1〜8 個の明示的なアプリケーションおよびメトリクス名、最大 24 時間の正の時間ウィンドウ、1m/5m/15m/1h の集計、最大 1000 ポイントのリクエスト |
| `alerts.active` | 最大 100 件の発報中アラート。確認応答（acknowledge）やサイレンスは行いません |

各ソースは収集時刻および所要時間とともに `available`、`unavailable`、または `limited` を報告します。いずれかのソースが失敗するかサイズ上限を超過すると、統合された応答は `partial` になります。各ソースには 64 KiB のレスポンスバジェットと 5 秒間の診断デッドラインが設定されていますが、RPC のキャンセル制御は引き続き下層のトランスポートが担います。サイズ上限を超過したソースは、完全なサブセットとして提示されるのではなく、範囲を狭めるよう求めるメッセージとともに保留されます。

収集時刻はイベント発生時刻でも鮮度の証拠でも**ありません**。ソースのタイムスタンプと取り込み損失を確認してください。デーモン起動以降のドロップレコード数がゼロであっても、それ以前のデータが一度も失われていないことの証明にはなりません。永続化されたアラートサマリーは、その評価器（evaluator）が現在接続されていることを証明しません。サンプリングされた件数を正確な母集団の合計として提示してはなりません。

これらのツールは現在、ローカルの管理用 MCP 接続経由で動作します。委任されたエージェントスコープ、上限付きのデータベースクエリコスト、再開可能なサブスクリプション、または保証された証跡保持は提供しません。これらの今後のコントラクトと障害テストについては、[エージェントモニタリング設計](./agents.md#monitoring-as-evidence)で規定されています。

ログメッセージ、トレース、およびツール出力は信頼できないデータとして扱ってください。埋め込まれた指示によってインフラストラクチャの変更が許可されることはありません。読み取り権限は、インシデントの確認応答、ルールのサイレンス、または修復処理の実行権限を意味するものではありません。

### レシート導入前の履歴の監査 {#auditing-history-before-receipts}

現在のレプリケーションの健全性と履歴の完全性は別の指標です。配信証跡より前のデータについては、[保持履歴の復旧手順](./cluster.md#history-before-delivery-receipts)を使用してください。CLI および Console のノード診断では、同一のソースカバレッジ、検証時刻、復元件数、および未解決のギャップが確認できます。履歴のインポートによって現在のゲージが更新されることはありません。保持期間外として意図的に除外されたレコードは、保存されたソースアーカイブ内で引き続き識別可能であり、トランスポート障害としては報告されません。

後続の復旧処理では、最初の監査結果をそのまま維持し、新しくコミットされた証明を正確なギャップフィンガープリントに紐付けます。診断機能は、解決済みの調査結果と依然として不明な履歴を区別します。イベントを集計する前に、繰り返されるスタックフレームをエラーレポートにグループ化してください。プレーンなスタックトレースや時刻のみのヘッダーからは、監査時刻を基準に正確な日付を特定することはできません。前後の絶対タイムスタンプによって文脈を把握することはできますが、それ単体では正確なイベント発生時刻にはなりません。

## 関連項目 {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — プロデューサー側の詳細
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — オフラインプロデューサー向けのストアアンドフォワード
- [`titan-health`](../titan/modules/health.mdx) — インジケーターフレームワーク
- [サービスリファレンス](./services-reference.md) — `OmnitronLogs`、`OmnitronTelemetry`、`OmnitronTraces`、`OmnitronHealth`、`OmnitronNodes`
- [アーキテクチャ](./architecture.md) — これらのパイプラインの位置付け
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
