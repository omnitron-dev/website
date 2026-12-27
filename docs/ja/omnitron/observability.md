---
sidebar_position: 10
id: "ja/omnitron/observability"
slug: "/ja/docs/omnitron/observability"
title: "オブザーバビリティ"
description: "ログ、メトリクス、トレース、ヘルスシグナルが Omnitron 内でどのように流れるかを解説します。"
locale: "ja"
canonicalId: "omnitron/observability"
canonicalSha256: "1ee6f375fafaf858"
---

# オブザーバビリティ {#observability}

監視対象のアプリケーションは、Titan および Omnitron を介してログ、メトリクス、トレース、ヘルスシグナルを出力できます。利用可能なシグナルは、アプリケーションのモジュール、計装（インストルメンテーション）、および構成されたストレージによって異なります。デーモンが実行中であっても、完全な計装が行われているとは限りません。基本構成では、Prometheus、Loki、Tempo を別途デプロイする必要はありません。

このページでは、問題発生時にどの設定を調整し、どのストレージを確認すべきかを把握できるよう、これらのパイプラインのエンドツーエンドの流れを説明します。

`apps/omnitron/src/{observability,monitoring,services}/` に基づいて検証済みです。

## 4つのパイプライン {#the-four-pipelines}

| シグナル | 所有コンポーネント | ストレージ | 公開インターフェース |
| -------- | ------------------ | ---------- | -------------------- |
| **ログ** | Titan PM キャプチャ + `LogManager` + `LogCollectorService` | プライベート SQLite 配信ジャーナル、アプリごとのファイル、PostgreSQL/SQLite `logs` | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **メトリクス** | `MetricsBridge`、Titan ストレージおよび `OmnitronSync` | コントローラーでは PostgreSQL、ワーカーでは SQLite 履歴およびアウトボックス | CLI および Console から `OmnitronMetrics` へクエリ |
| **トレース** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`)、書き込みバッファリングあり | RPC: `ingestSpan`、`ingestBatch`、`getTrace`、`queryTraces`、`getServiceMap` |
| **ヘルス** | `OmnitronHealth`（アプリ/インフラプローブ）+ `OmnitronNodes` ヘルスモニター（フリート） | state-store / ノード履歴内のローリングウィンドウ | RPC: `OmnitronHealth.checkApp` / `checkAll`、`OmnitronNodes.getCheckHistory` / `getUptimeBar` |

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

Titan PM は、プールによって置き換えられたワーカーを含め、準備完了（readiness）前に出力キャプチャを組み込みます。プロセスの起動（spawn）から EOF まで、1 つの UTF-8 リーダーが各パイプを処理します。初期化が失敗した場合でも、出力がストレージに到達するために `WorkerHandle` の存在は必須ではありません。異なるプロセスインスタンスからの標準出力（stdout）および標準エラー出力（stderr）は個別に組み立てられます。同一の正規レコード（canonical record）が、ファイル、データベース、およびレプリケーションへと供給されます。

ローカルの配信ファイルは、設定された Omnitron ストレージディレクトリ配下の `data/application-logs.sqlite` および `data/backend-logs.sqlite` です。これらには `synchronous=FULL` とプライベートパーミッションを設定した SQLite WAL が使用されます。保留中のメッセージおよび確定済みレコードは、プロセスの置き換え後も保持されます。未確認（unacknowledged）のログに対して古い順の削除（oldest-first eviction）は適用されません。リカバリ処理では、PID だけでなく、書き込み元のホスト起動およびプロセス開始の識別情報（identity）を確認します。未完了のレコードは定期的に再チェックされるため、ハンドオフ後に以前のバックエンドが終了しても、次の再起動まで取り残されることはありません。元の書き込み元の生存期間を検証できない場合、それらのバイト列は明示的な診断情報付きで保留のままとなり、書き込み元がまだ組み立て中である可能性がある間は確定されません。macOS では、すべてのプロセスリーダーがブートセッション UUID と UTC で明示的に取得された生成タイムスタンプを使用します。レガシーのタイムスタンプにはタイムゾーンが保持されていなかったため、表現形式の変化やレガシーと UTC が混在した識別情報だけでは、書き込み元が終了した証明にはなりません。その未完了のバイト列は、ネイティブプロセスとしての終了またはホスト起動の変更が確認されるまで保留のままとなります。キャプチャがジャーナルに書き込めない場合、パイプは一時停止され、同じフレームがリトライされます。ストレージの空き容量を監視してください。バックプレッシャーにより、満杯のパイプへ書き込みを続けるアプリケーションが最終的にブロックされる可能性があります。

データベースへの応答は、それを囲むトランザクションがコミットされた後にのみ確認応答（acknowledge）されます。PostgreSQL での確定には、`synchronous_commit=on`、`fsync=on`、`full_page_writes=on`、および WAL ログに記録される（logged）`logs` テーブルが必要です。永続化された SQLite には、`FULL`/`EXTRA` を指定した WAL、または `EXTRA` を指定したディスクロールバックジャーナルが必要です。スレーブのローカル行とレプリケーションのアウトボックスは 1 つのトランザクションを共有します。リトライ時も元の ID が維持され、既存の ID で競合する内容が見つかった場合は上書きされることなく保持・報告されます。

データベースおよびアウトボックスの失敗には、空のメッセージを持つ `AggregateError` の根本的な接続失敗を含め、Titan のサイズ制限付き診断フォーマッタが使用されます。一般的な認証情報の形式はマスク（redact）されます。確定に失敗すると現在のドレイン処理が拒否され、後のリトライのために同じレコードが保持されます。オーナーの確認応答中やシャットダウン中に即座にループすることはありません。CLI のインジェストステータスと Console は同じ読み取り値を使用し、インジェスト、ローカルジャーナル、およびオーナージャーナルの失敗を分けて表示します。古いバックエンドから報告された空のエラーも同様に失敗として扱われ、詳細が利用できない旨が明示的に通知されます。

ファイルプロジェクションには独自の確認応答があります。追記する前に、ジャーナルはファイルの識別情報と元のオフセットを記録します。クラッシュ後、一致する完全なバイト列は 1 回だけ受け入れられ、部分的な追記であることが確認された場合はそのオフセットからリプレイされます。無関係または置き換えられたバイト列は診断情報を発生させ、そのまま保持されます。ローテーションと圧縮は追記と直列化されます。ファイル保持ポリシーは `maxSize`/`maxFiles` に従って確認済みの履歴アーカイブを削除する場合がありますが、保留中の配信レコードを削除することはありません。

### 時刻と複数行メッセージ {#time-and-multiline-messages}

- 構造化メッセージは、指定されたタイムスタンプをそのまま保持します。PostgreSQL はマイクロ秒単位で保存し、元のタイムスタンプもキャプチャメタデータ内に保持されます。順序付けのために秒未満の端数を捏造することはありません。キャプチャ順序および安定した ID はイベント時刻とは別個に管理されます。
- 非構造化メッセージには、親プロセスがパイプから最初に読み取った時刻が付与されます。これはキャプチャ時刻であり、子プロセスがテキストを生成した時刻の証明ではありません。レコード詳細には、`reported`、`captured`、`inferred`、またはレガシーの `observed` 時刻のいずれであるかが識別表示されます。
- JSON 行は明示的な境界を定義します。インデントされた継続行および連続する非構造化の stderr は、次の構造化境界が現れるか 100 ms のアイドル時間が経過するまで、プロセスおよびストリームごとに組み立てられます。任意のプレーンテキスト出力には普遍的なメッセージ境界プロトコルが存在しないため、アプリケーションが定義する正確な境界が必要な場合は改行区切りの構造化 JSON を使用してください。
- 保留中の複数行レコードは、受理されたと見なされる前にジャーナルに記録されます。オーナーが中断された場合でも、それらのバイト列は復元可能な状態で残ります。256 KiB を超える物理行はリンクされたフラグメントを使用し、サイズ上限を超える複数行レコードは継続参照（continuation reference）を保持します。フラグメント境界はテキストが破棄されたものではなく、明示的なメタデータとして扱われます。
- 時刻のみを含む整形ヘッダー（pretty header）には日付の推論が必要です。日付のない過去の出力は不確かなままとなり、本実装では古いファイルに対して遡及的にタイムスタンプを作り出すことはしません。

### ファイルおよび起動失敗 {#files-and-startup-failures}

スタンドアロンアプリは `logs/{app}/app.log` に書き込み、プロジェクトアプリは `projects/{project}/{stack}/logs/{app}/app.log` に書き込みます。エラーおよび致命的（fatal）レコードは `error.log` にも出力されます。JSON ファイルには `_omnitron` キャプチャメタデータが含まれます。デーモンは `logs/omnitron.log` に書き込みます。デフォルト値は引き続き `level: info`、`maxSize: 50mb`、`maxFiles: 10`、`compress: true` であり、アプリごとの上書きには `observability.logging` を使用します。

ネイティブエントリガードは、Titan が利用可能になる前のインポートおよび初期化を保護します。これらは UTC 時刻、ID、コンポーネント、およびスタックトレースを含む構造化された失敗を 1 回同期的に stderr へ報告し、`$OMNITRON_HOME/data/startup-failures` 配下にプライベートなソースファイルを保存します。次に正常起動したバックエンドは、アトミックなインポートチェックポイントを備えた永続ジャーナルを通じてそれらのファイルをインポートします。起動を繰り返しても行が重複することはありません。ストレージ障害により stderr が最終的に利用可能な唯一の出力先となる場合もあるため、これらのソースファイルは証跡として保持してください。

インメモリのテールはサイズ制限付きの簡易ビューです。データベース履歴、永続的な保留配信、およびローテーションされたファイルはそれぞれ異なる保持期間と可用性を持っています。ライブウィンドウがいっぱいであっても、他のレコードが存在しないことの証明にはなりません。

`LogManager.dispose()` 実行中のファイルプロジェクションにはデフォルトで 5 秒のバジェットがあり、`LogManagerConfig.shutdownProjectionTimeoutMs` で設定可能です。処理中のレコードはジャーナルが閉じる前に完了し、バジェットを超過すると次のレコードは延期されます。これによりバックログのドレイン処理に上限を設けますが、ハングした OS の I/O 呼び出しを制限するものではありません。延期されたレコードと追記インテントは SQLite に残り、次回起動後に同じ ID とオフセットでリプレイされます。同時に破棄（dispose）を呼び出した処理は、同じ完了を待機します。これにより、大量の派生ファイルバックログがオーナーのシャットダウン受領を無期限に妨げるのを防ぎつつ、未書き込みのレコードを破棄したり確認応答済みにしたりすることはありません。破棄以外の明示的な `flush()` は、引き続きファイルプロジェクションの完了を待機します。

### オーナーおよびスーパーバイザージャーナル {#owner-and-supervisor-journals}

常駐実行オーナー（resident execution owner）は、バックエンドが置き換えられた場合でもワーカープールを所有し続けます。その構造化された stdout には、ワーカーの置き換え理由（`max_lifetime`、`request_count`、`memory_limit`、`memory_warning`）およびプロセス終了が含まれます。stderr のみを保持すると、JSON ロガーが出力したエラーを含め、これらのイベントが失われます。

生成された launchd ジョブは stdout と stderr の両方を保持します。常駐モードでは、オーナーは `$OMNITRON_HOME/execution/owner-service.log` に、バックエンドガーディアンは `$OMNITRON_HOME/execution/supervisor.log`（上書き設定されている場合は、設定された実行ディレクトリ配下）に書き込みます。プログラムによるユニット生成では個別の `stdoutLog` を設定できますが、それ以外の場合は両方のストリームが `stderrLog` を共有します。破棄パス、相対パス、および制御文字を含むパスは拒否されます。生成された systemd ユニットは、両方のストリームを明示的にジャーナルへルーティングします。

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

これらのネイティブスーパーバイザージャーナルは、アプリケーションログアーカイブおよびその保持ポリシーとは独立しています。これらにはホストのジャーナル保持設定またはファイルローテーションを適用してください。インストール済みのユニットを編集しても、実行中プロセスのファイルディスクリプタが再接続されることはありません。新旧の定義を確認し、元のランタイムおよびプライベート設定を保持したうえで、計画的なオーナーの再起動をスケジュールしてください。これによりオーナー配下のアプリケーションも再起動されます。バックエンドのみのハンドオフではオーナーのロギング設定は変更されません。古いユニットによってすでに破棄されたレコードを再構築することはできません。

### `OmnitronLogs` RPC {#omnitronlogs-rpc}

| メソッド | 効果 |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | エントリをフィルタリングして返します（注: 全文検索フィルタは `grep` ではなく `search` であり、`limit`/`offset` でページングします） |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | 末尾 `tail` 件（デフォルト 100 件）のエントリを時系列順で返します — ニアリアルタイムのテーリングにはポーリングを使用してください |
| `getLogStats()` | 保存されている正確な件数とアーカイブ範囲を取得します。ポーリング用のヘルスチェックではなく分析クエリです |
| `getIngestionStats()` | キャプチャ機能、永続的な保留レコード数/バイト数、オーナーエラー、最後に確定した DB コミット、および最後の書き込み失敗を取得します。低負荷でポーリング可能です |

`streamLogs` はプッシュ型のサブスクリプションではなく、ポーリングに適した「直近のエントリ」取得呼び出しです。`since` には指定したタイムスタンプ境界自体が含まれるため、行 ID で重複排除を行ってください。レスポンスは `tail` によって上限が制限されるため、完全な過去の時間範囲やライブテールより大きいバーストを検査する場合は `queryLogs` を使用してください。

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

Console の **Logs** と `omnitron logs --status` は、どちらも同じ `OmnitronLogs.getIngestionStats()` の読み取り結果を使用します。このステータスは接続先のバックエンドを説明するものであり、ログテーブルでリモートノードを選択しても、ローカルのインジェストカウンターがリモートの証跡に変わるわけではありません。リモートの配信パスについては、ノードレプリケーションの診断情報を確認してください。

`lastCommitAt` は最新のイベントタイムスタンプではなく、成功したデータベースコミットの時刻です。`journal.pending` には配信待ちのレコードが含まれ、`journal.assembling` はまだ結合中のメッセージを示します。`ownerPending` は観測されたオーナーのバックログです。`lastError`、`ownerError`、およびジャーナルエラーは失敗理由を説明し、利用不可または古いバックエンドでのゼロ値を正常の証跡として代用することはありません。カウンターはこのコレクターの生存期間中の状態を表すものであり、過去のデータが一度も失われていないことの証明ではありません。

`capture: legacy-owner` は、実行中のオーナーに永続プロトコルが備わっていないことを明示的に意味します。バックエンドのみの更新では、旧式の切り詰め（truncation）、揮発性のイベントバックログ、または欠落したパイプタイムスタンプを修復することはできません。オーナーを更新するには、承認されたアプリケーションの再起動が必要です。サイレントなロールバックとして新しいオーナーにレガシーバックエンドを組み合わせないでください。すべてのジャーナルを保持したまま、一致するオーナーとバックエンドのペアを復元してください。

レガシーオーナーを置き換える前に、正確なオーナー/バックエンドのリリースペア、スーパーバイザ設定、アプリケーションインベントリ、再起動設定、およびオンライン SQLite バックアップを保存してください。候補版とロールバック版は同じ依存関係クロージャで準備します。アプリケーションを停止する前に、候補版、ホストの実際の Node 実行ファイルとプリロード引数、およびデーモンの作業ディレクトリを使用して、分離されたプロセス内でアプリケーションのブートストラップ宣言を読み取ってください。パッケージのインポートチェックだけでは、子プロセスの読み込みは検証されません。デーモンが作業ディレクトリを変更した場合でも、フレームワークのプリロードはインストールされたランタイムから解決される必要があります。アプリケーション定義から参照されるディレクトリを保持してください。アプリケーションをグレースフルにドレインし、両方のスーパーバイザを停止し、レビュー済みの 1 つのペアとしてオーナーとバックエンドを置き換えた後、保存しておいたインベントリと監視状態を復元します。オーナーの再起動では既存のパイプやワーカースレッドを引き継ぐことができないため、通常のバックエンドハンドオフがシームレスであっても、計画されたアプリケーションのメンテナンスウィンドウが必要です。

移行の完了は、CLI と Console の両方が永続キャプチャを報告し、データベースに確定済みコミットがあり、オーナーおよびジャーナルのエラーがなく、保留中のレコードが確認応答された後にのみ承認してください。アプリケーションの健全性、RPC/レプリケーションの進捗、および不変の実験識別情報（immutable experiment identities）は個別のチェックとして検証してください。プロセスが実行中であるというだけでは不十分です。ロールバック時には、現在のすべてのデータと配信ジャーナルを保持したまま、保存されたリリースペアとスーパーバイザ設定を復元します。新しい書き込みの上に古いデータベーススナップショットを復元しないでください。元のキャプチャ証跡がない過去のレコードはアップグレード後もその制約を維持し、ラベルを付け直しても元のタイムスタンプを再構築することはできません。

コンパクト表示のログ行にはイベント時刻が表示されます。展開されたメタデータには、キャプチャ ID、プロセス、ストリーム、シーケンス、完全なタイムスタンプ、および時刻基準（time basis）が含まれます。CLI の JSON 出力にも同じメタデータが含まれます。`LogEntryDto.timestamp` は互換性のためにエポックミリ秒のまま維持されるため、元の秒未満の精度を確認するにはメタデータを使用してください。

## メトリクス {#metrics}

### フロー {#flow}

デーモンは Titan を通じてプロセス観測情報を収集します。ワーカーのサンプルは 1 つの SQLite トランザクション内でローカル履歴とレプリケーションのアウトボックスに入ります。コントローラーは保留中のエントリを取得し、結果の履歴を PostgreSQL に書き込みます。CLI と Console は同じストレージ診断情報を読み取ります。[メトリクスデータフロー](./architecture.md#data-flow--metrics-aggregation)を参照してください。

### メトリクスの永続化と確認 {#metric-persistence-and-confirmation}

デーモンのメトリクス履歴には、Titan の SQL アダプターが使用されます。マスターでは PostgreSQL、更新されたスレーブデーモンでは SQLite が使われます。Console の履歴クエリ、CLI 診断、および `metrics-storage` ヘルスインジケーターはすべて同じストアを参照します。書き込み専用の別のメトリクステーブルは保持されません。

- ローカルの収集呼び出しは測定値をキューに入れます。`flush()` は選択されたストレージがキューに積まれた書き込みを完了したことを確認し、`recordDurable()` は永続的なコミットレシートを返すか、拒否（reject）します。
- スレーブは各メトリクスとそのレプリケーションのアウトボックスエントリをアトミックにコミットします。保留キューはデーモンの置き換えやデータベースの再接続を経ても保持されます。
- マスターは受信したメトリクスと `sync_ingested` の結果をアトミックにコミットします。応答が欠落した場合、同じソースエントリは保留のままとなり、リプレイ時にはメトリクスを二重に書き込むことなく既存の結果を返します。
- 元のサンプルのタイムスタンプとソースノードのラベルは転送後も保持されます。ライブの Prometheus レジストリはコミット後に更新されるものであり、履歴データベースではありません。

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

最初のコマンドには `storage.status` と、Console の Metrics ページに表示されるものと同じサマリーおよび詳細が含まれます。CLI と Console のどちらも、`@omnitron-dev/omnitron/metrics-storage-reading` の `metricsStorageReading(status, now?)` を通じて `MetricsStorageStatus` を解釈し、`{ severity, summary, detail }` を返します。これにより、永続・揮発・不明なストレージ、キュー内のサンプル数／バイト数、完了した書き込み、エラー、保持失敗（遅延された PostgreSQL の vacuum / WAL / 時間バジェットパスを含む）、および既知の損失が区別されます。収集／書き込みカウンターは、確認済みのリトライを含め、現在の MetricsService インスタンスの状態を表します。インポートされた履歴と受信したレプリケーションコミットにはそれぞれ独自の証跡があり、レプリケーションレシートカウンターはディスク上にトラッキングエポックを保持します。RPC 呼び出しの成功やキューが空であることを、データベースの確認の代わりとみなすことはありません。

マイグレーション `015_persistent_metrics` は、Omnitron の既存の Kysera ベースのマイグレーションライフサイクルを通じて Titan の `metrics_samples` テーブルとインデックスを作成します。常駐バックエンドの場合は、ハンドオフ前にレビュー済みの追加的スキーマ移行を準備・適用し、その正確なロールバックランタイムとレシートを保持してください。バックエンドをロールバックするためにダウンマイグレーションを実行しないでください。スレーブの更新にはローカルの SQLite スキーマイニシャライザーが使用されます。アプリケーション側に Kysera への直接の依存関係は不要です。

未検証の古いレシートは履歴上の証跡として保持されますが、アップグレードによってこれらを証明済みにすることはできません。`omnitron --json node reconcile <node>` は保持されているメトリクスペイロードとデータベースを比較し、`--restore` は欠落しているサンプルを明示的に修復して新しいコミット証明を記録します。元の記録（claim）は変更されません。Console と CLI では後続の検証と復元が個別に表示されます。[リコンシリエーションの制限とリカバリー](./cluster.md#reconcile-historical-metric-receipts)を参照してください。マスターの更新は新しい配信に対する確認を即座に改善しますが、ソース側のポーリングプロデューサーがアトミックなアウトボックスに切り替わるのは、そのバックエンドが更新された後になります。

通常の収集バッファーはサイズ制限があり、コミット前は揮発性です。デフォルトは 50,000 サンプル / 16 MiB であり、オーバーフローは報告され、永続化済みとして確認応答されることはありません。チャート履歴には `monitoring.metrics.historyMaxAge`（デフォルトは `7d`）が使用され、Titan の保持ポリシーに渡されます。たとえば `historyMaxAge: '24h'` とすると 1 日分が保持されます。従来の数値フィールド `monitoring.metrics.retention` は SQL 履歴を制御しません。チャート履歴のプルーニングと配信済みレプリケーションエントリのプルーニングは別個の操作です。永続呼び出し、データベース設定、クエリバジェット、オプションのストレージアダプターについては、[Titan メトリクスコントラクト](../titan/modules/metrics.mdx)を参照してください。

### プロデューサー側 — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` はデーモン内のブリッジであり、次の役割を担います。

- デーモンサービス間で共有される `MetricsService` をホストします。
- デーモン内部のメトリクス（RPC 呼び出し回数、アプリ監視イベント、インフラリコンサイラーの結果）をアプリ側メトリクスと同じ間隔でストレージにプッシュします。
- アプリごとの時系列データと並べて、デーモンレベルの `omnitron_*` 時系列データを生成します。

### アプリケーションメトリクスとワーカーレプリケーション {#application-metrics-and-worker-replication}

アプリケーション固有の計装には `TitanMetricsModule` をインポートしてください。インメモリのアプリケーションレジストリはそのプロセス内にサンプルを保持します。アプリケーションが独自の保持履歴を必要とする場合は、永続ストレージアダプターを設定してください。サンプルの記録、クエリ、フラッシュについては、[Titan メトリクスガイド](../titan/modules/metrics.mdx)で解説しています。

デーモンは監視対象のプロセスをサンプリングします。ワーカーはサンプルとレプリケーションエントリを 1 つの SQLite トランザクションで書き込みます。コントローラーは認証済みメッシュ経由でエントリを取得し、配信証跡をコミットしてソースに確認応答を返します。永続化状態とレプリケーションのバックログを検査するには、`omnitron --json metrics` とノード診断を使用してください。古いバージョンのソースでは証跡のカバレッジが異なる場合があります。

### 読み取り側 — `OmnitronMetrics`（`titan-metrics` より） {#read-side--omnitronmetrics-from-titan-metrics}

デーモンは、Titan のメトリクスサービス上にロール保護された `OmnitronMetricsRpcService` ファサードを登録します。Web アプリと CLI は同じコントラクトを使用します。

`getSnapshot`、`querySeries`、`getPrometheusText`、`getStorageStatus` および制限付きメンテナンス操作などの完全な API については、[titan-metrics ドキュメント](../titan/modules/metrics.mdx)を参照してください。

### Prometheus スクレイプエンドポイント — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` は、RPC インターフェースと*並行して*軽量なスタンドアロン HTTP サーバーを実行し、既存の Prometheus がデーモンを直接スクレイプできるようにします。

- `GET /metrics` → text/plain 形式の Prometheus エクスポジション（アプリごとのゲージを更新した後の `metrics.getPrometheusText()`）。
- `GET /healthz`（および `/health`）→ Liveness プローブ用の `ok`。
- その他すべて → 404、GET 以外 → 405。

ポートのデフォルトは `httpPort + 3`（≈ `9803`）で、集約カウンターがネットワーク全体に公開されないよう**デフォルトでは `127.0.0.1` にバインド**されます。リモートからスクレイプする場合は、`0.0.0.0` にバインドし、**かつ**ベアラートークン（`authToken`）を設定してください。これにより `/metrics` は `Authorization: Bearer <token>`（定数時間比較）を要求するようになり、`/healthz` は公開のまま維持されます。トークンなしで非ループバックアドレスにバインドすると、目立つ警告ログが出力されます。

したがって「別途 Prometheus をデプロイする必要はない」という基本方針はそのまま維持されますが、*実際に* Prometheus を運用している場合は、RPC 読み取りパスではなくこのエンドポイントをスクレイプ先として指定してください。

### 集約メトリクス — `AggregatedMetricsDto` {#aggregated-metrics--aggregatedmetricsdto}

`OmnitronDaemon.getMetrics({name?})` は次のデータを返します。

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

これは「全体のリソース使用状況」を表す標準スナップショットであり、ダッシュボードの概要タイルで使用されます。

### CLI {#cli-1}

```bash
omnitron metrics                    # all apps
omnitron metrics api                # one app
omnitron --json metrics             # NDJSON
```

時系列クエリ（`OmnitronMetrics.querySeries`）には Web アプリを使用してください。`OmnitronMetrics` はデーモンでホストされるサービスであるため、（マネージドアプリ内で動作するサービスを対象とする）`omnitron exec` からは到達できません。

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
| `ingestSpan(span)` | スパンを 1 件送信 |
| `ingestBatch({spans})` | 複数のスパンを送信 |
| `getTrace({traceId})` | 1 件のトレース（含まれる全スパン）を取得 |
| `queryTraces(filter)` | サービス / 操作 / 実行時間 / タグ / 時刻でフィルタリング |
| `getServiceMap()` | 導出された `service_a → service_b` 呼び出しグラフを取得 |

ストレージはインメモリリングではなく **Postgres ベース**です。`TraceCollectorService` がスパンを書き込みバッファーに保持し（バッファーが 500 スパンに達するか 5 秒ごとに `OmnitronDatabase` へフラッシュ）、`getTrace` / `queryTraces` / `getServiceMap` はそのテーブルに対して SQL クエリを実行します。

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

専用の `omnitron traces` コマンドはありません。`OmnitronTraces` はデーモンでホストされる RPC サービスであり、`omnitron exec` は*マネージドアプリ内部の*サービスにしか到達できない（アプリ名でルーティングされる）ため、トレース API は CLI からではなく Web アプリの `/traces` ページから利用されます。

## 運用上の障害 {#operational-failures}

[診断ガイド](./diagnostics.md)では、障害の捕捉、CLI および Console における復旧状態、Titan 通知を通じたオプションの配信について説明しています。ランタイムインジケーターは、アプリプロセスやインフラストラクチャの健全性とは独立して、未解決のデーモン障害を報告します。

### アラートルールの文法と検証 — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

デーモンでの評価、Console のルールフォーム、および `omnitron doctor` は、依存関係のない単一モジュール `@omnitron-dev/omnitron/alerts` を共有しています。これにより、評価器が解析できないルールが静かに正常（green）のまま残るのではなく、作成前に拒否されるようになっています。

受け入れられる 5 つの式形式（`ALERT_EXPRESSION_FORMS`、`ALERT_EXPRESSION_HELP` に要約）は次のとおりです。

| 式形式 | ルール種別（`alertRuleTypeOf`） | 意味 |
| --- | --- | --- |
| `app.<name\|*>.status != <status>` (または `==`) | `'health'` | アプリケーションプロセスのステータスチェック |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | CPU またはメモリのしきい値（`>`、`<`、`>=`、`<=`） |
| `infra.<name\|*>.health != <status>` (または `==`) | `'health'` | インフラストラクチャコンテナのヘルスチェック |
| `host.disk.free <op> <bytes>` | `'metric'` | 利用可能なホストファイルシステムのバイト数（`>`、`<`、`>=`、`<=`） |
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

パッチ更新（`OmnitronAlerts.updateRule`）を検証する際は、省略されたフィールドが欠落したまま維持されるよう、`readAlertRuleFields(input, true)` に `partial = true` を渡してください。

### 監査行の結果 — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` と Console の Audit ビューは、Node への依存なしに監査対象アクションの終了状態を分類するために `@omnitron-dev/omnitron/audit-outcome` を共有しています。

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` は `details.outcome`（`'ok' | 'partial' | 'failed'`）を読み取るか、`action` が `.failed` で終わる場合は `'failed'` にフォールバックします（どちらも記録されていない場合は `null` を返します）。`outcomeReason` は、`'partial'` 行からは `details.notUp` を、`'failed'` 行からは `details.error` / `details.message` をソースキーとともに抽出するため、呼び出し元が残りの詳細フィールドでそれを重複表示せずに済みます。

### 1 台のノードからのアラート配信の検証 {#alert-drill}

コントローラーがリモートワーカーからの重大インシデントを表示できるか確認したい場合、管理者は登録済みメッシュ経由で **TEST** マーク付きのインシデントを送信できます。これにより、Alerts 履歴に実際のイベントが書き込まれます。登録済みのリモートノードを 1 台選び、その完全な ID を使用してください。

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| 観測内容 | 確認できること |
| --- | --- |
| 発行されたチケットとイベント ID | ワーカーがテストをキューに入れました。配信はまだ保留中です。 |
| 確認済みの証跡 | コントローラーがそのイベントに関して保持されているレシートを検証しました。 |
| 一致する解決済み履歴エントリ | テストがコントローラーの該当ノードに関する直近の Alerts に、元の発生時刻および解決時刻とともに表示されます。 |

CLI はこれら 3 つのステージすべてを確認します。タイムアウトした場合は、返されたチケットとすべての証跡を保持してください。別のドリルを発行する前に、そのチケットを `OmnitronNodes.inspectAlertDrill` で調査してください。新しいコマンドを実行すると別のインシデントが作成されます。この結果が対象とするのはコントローラーの Alerts 履歴であり、外部通知チャネルは別途確認してください。

`--reconnect` は、デーモンがアイドル状態のメンテナンスウィンドウ内でのみ追加してください。このオプションを指定すると、配信前に選択したノードの管理リンクが再接続されます。

## ヘルス {#health}

ヘルスチェックには2つのレベルがあります。**アプリ/インフラヘルス**（`OmnitronHealth` によるオンデマンドプローブ）と**ノードヘルス**（マシン間の可用性）です。これらに加えて、デーモン自身の `/health` サマリー向けにライブ状態を集約する **titan-health インジケーター**が存在します。

### `OmnitronHealth` — アクティブプロービング {#omnitronhealth--active-probing}

`HealthCheckService`（`apps/omnitron/src/services/health-check.service.ts`、`OmnitronHealth` として公開）は、オーケストレーターのアプリケーションヘルスとアクティブな HTTP/TCP プローブを組み合わせます。CLI、Console、およびエージェントツールはこの共有サービスを読み取ります。

- **アプリケーションヘルス** — 監視対象ワーカーによって返されるドメインチェックです。プロセスがオンラインであっても、失敗したチェックや失敗した RPC は表示されたままになります。
- **宣言されたレディネス** — アプリケーションから提供された場合、設定済みのレディネス計測が想定される HTTP エンドポイントの代わりに使用されます。
- **HTTP** — アプリケーションの公開ポート上で `/health` に GET リクエストを送信し、HTTP 200 を期待します。
- **TCP** — 宣言されたインフラストラクチャサービスの公開ポートに接続します。
- **プロセスの生存状態** — 別途報告されます。失敗したチェックを上書きすることはありません。

ヘルスフックは `{ status, checks: [{ name, status, message }] }` を返す必要があります。カスタムの `details` フィールドはこのコントラクトに含まれません。対処可能な理由はチェックの `message` に記述してください。`degraded` または `unhealthy` の判定のみを返すフックであっても、集約レポートは失敗となります。`omnitron --json health-check [app]` は、unhealthy または degraded なレポートに対して同じチェック結果を非ゼロの終了コードとともに返します。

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

`apps/omnitron/src/monitoring/app-health.indicator.ts` は titan-health インジケーター（名前 `'apps'`）であり、ネットワークプローバーでは**ありません**。`orchestrator.list()` を読み取り、*プロセスステータス*に基づいて判定します。管理対象のすべてのアプリがオンラインの場合は `healthy`、一部がクラッシュまたはエラー状態の場合は `degraded`、`critical` なアプリがダウンしている場合は `unhealthy` となります。これはデーモンの集約された `/health` サマリーに情報を供給するものであり、上記のアプリごとの HTTP/TCP プローブパスには使用されません。

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` は、これに対応するインフラ側のインジケーター（名前 `'docker'`）です。`InfrastructureService.getState()` を読み取り、管理対象の各コンテナが報告した `status` / `health` を集約します。自身で Docker ヘルスチェックを実行したり TCP プローブにフォールバックしたりすることはなく、インフラサービスのキャッシュされた状態を報告します。

### `OmnitronHealth` RPC {#omnitronhealth-rpc}

| メソッド | 効果 |
| ------ | ------ |
| `checkApp({appName, port?})` | 1つのアプリをオンデマンドでプローブする |
| `checkApps()` | すべてのアプリをプローブする |
| `checkInfrastructure()` | すべてのインフラコンテナをプローブする |
| `checkAll()` | プラットフォーム全体のヘルスレポートを取得する |

### `OmnitronNodes` ヘルス（マシン間） {#omnitronnodes-health-cross-machine}

フリートノード（`OmnitronNodes` に登録）向けには、**health-monitor** が独立して動作します。

| パラメータ | デフォルト |
| --------- | ------- |
| `intervalMs` | `60_000`（1分あたり1回） |
| `concurrency` | `20` |
| `offlineTimeoutMs` | `90_000` |
| `pingEnabled` | `true`（ICMP） |
| `pingTimeout` | `5_000` |
| `sshTimeout` | `10_000` |
| `omnitronCheckTimeout` | `15_000` |
| `retentionDays` | `90` |
| `uptimeIntervalMs` | `86_400_000`（稼働率バーの1セグメントあたり24時間） |

ノードごとの履歴は 90 日間保存され、Web アプリ上で緑・黄・赤の**稼働率バー**として表示されます。

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## まとめ — デーモンが保存する内容 {#putting-it-together--what-the-daemon-stores}

デフォルトのストレージディレクトリは `~/.omnitron/` です。`OMNITRON_HOME` や明示的なストレージ設定によって場所を変更できます。主なファイルを以下に示します。アプリケーション名およびローテーションされたアーカイブ名は、登録されたスタックおよび保持設定によって異なります。

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — ローカルレジストリ、実行インテント、および状態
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
        - `{app}/` — プロジェクトアプリケーションのログおよびローテーション済みアーカイブ
- `execution/` — 常駐オーナーおよびガーディアンのジャーナル
- `secrets.enc` — 暗号化されたファイルプロバイダーシークレット
:::

コントローラーのログ、メトリクス、およびトレースは、設定されたデータベースに永続化されます。ワーカーの履歴および保留中のレプリケーションは、ローカルの SQLite ストレージを使用します。これらのクエリストアはプライベートな配信ジャーナルとは別個のものであり、コミットおよび確認応答（acknowledgment）のセマンティクスについては上記のパイプラインの説明を参照してください。

## 保持期間 {#retention}

| シグナル | 保持期間のデフォルト |
| ------ | ----------------- |
| ログファイル | ストリームごとに `logging.maxFiles` × `logging.maxSize` |
| ログデータベース | `logging.databaseRetentionDays`（デフォルト 14 日間、0 以下の値でプルーニングを無効化） |
| 未確認ログ | 両方の送信先が確認するまでローカルジャーナルに保持。ファイル/データベースの保持設定によって削除されることはありません |
| Omnitron メトリクス履歴 | `monitoring.metrics.historyMaxAge`（デフォルト `7d`、1時間ごとにスイープ） |
| スタンドアロン Titan メトリクス履歴 | `retention.maxAge`（デフォルト `7d`） |
| トレース（書き込みバッファ） | 500 スパンごと、または 5 秒ごとに Postgres へフラッシュ |
| トレース（永続） | Postgres（`OmnitronDatabase`）— DB レイヤーでトリム/保持 |
| ヘルス履歴 | `healthMonitor.retentionDays`（デフォルト 90 日間） |
| アラートイベント | `OmnitronAlerts` のルールごとの保持設定に従う |

ストレージ予算に合わせて保持期間を調整してください。デフォルト値は小〜中規模のフリートに適した設定になっています。

## アプリからのテレメトリ連携 {#wiring-telemetry-from-your-apps}

監視対象アプリケーションの stdout と stderr は、すでにオーナーのログキャプチャに到達しています。アプリケーション固有のメトリクスを追加するには、metrics モジュールを登録し、必要な保持期間に基づいてストレージを選択します。この例ではプロセスローカルのレジストリを使用します。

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
- **ファイルの末尾表示（tail）を永続化の証跡として扱うこと。** `--file` はフィルターやオフラインリカバリをサポートしていますが、件数を制限した tail 表示はデータベースへの配信や完全な履歴カバレッジを証明しません。`logs --status` と要求した履歴ウィンドウを確認してください。
- **永続メトリクスストアに保持期間を設定しないこと。** ディスクが逼迫し、クエリが低速になります。デフォルトの `'7d'` が妥当です。
- **すべてのスパンを 100% サンプリングでトレースすること。** データ量によってデーモンに過剰な負荷がかかります。プロデューサー側でヘッドサンプリングを使用してください（titan-tracing には組み込みサンプラーがあります）。
- **プローブのたびにデータベースへ問い合わせるカスタム HTTP ヘルスエンドポイント。** ヘルスプローブは 15 秒ごとに実行されるため、不要なクエリが大量に発生します。キャッシュされたヘルスサマリーを使用してください。
- **`getMetrics()` を高頻度の呼び出しとして扱うこと。** このメソッドはアプリ横断で集約を行います。アプリごとのリアルタイムデータが必要な場合は、適切なフィルターを指定して `OmnitronMetrics.querySeries` にクエリを実行してください。

## 上限付きクエリとエージェントの証跡 {#bounded-queries-and-agent-evidence}

ログフィルターは SQL 構築前にコレクターで検証されるため、CLI、Console、および RPC の各コンシューマーは同じ上限を共有します。すなわち `limit` は 1〜1000、直近の `tail` は 1〜10000、`offset` は 0〜100000、有効なレベル/タイムスタンプ、順序付けられた時間範囲、および長さ制限された文字列/ラベルです。これらの入力上限自体はデータベースの実行期限を課すものではありません。深い offset ページネーションよりも、狭いアプリケーション範囲と時間ウィンドウの指定を優先してください。

MCP モニタリングリーダーも同じサービスを再利用します。

| ツール | 読み取り内容とバジェット |
| --- | --- |
| `monitoring.snapshot` | メトリクススナップショット、アラートサマリー、およびログ取り込みカウンターを並列で取得。アーカイブ数やアクティブヘルスプローブは含まれない |
| `metrics.series` | 1〜8 個の明示的なアプリケーションおよびメトリクス名、最大 24 時間の正の時間ウィンドウ、1m/5m/15m/1h の集約、最大 1000 要求ポイント |
| `alerts.active` | 発火中のアラートを最大 100 件まで取得。確認応答やサイレンス処理は行わない |

各ソースは `available`、`unavailable`、または `limited` を、収集時刻および所要時間とともに報告します。ソースが失敗またはサイズ上限を超過した場合、結合された応答は `partial` になります。各ソースには 64 KiB のレスポンスバジェットと 5 秒間の診断期限が設定されています。基盤となるトランスポートは引き続き RPC キャンセルを管理します。サイズ上限を超過したソースは、完全なサブセットとして提示されるのではなく、範囲を狭めるよう求めるメッセージとともに保留されます。

収集時刻はイベント発生時刻や鮮度の証拠では**ありません**。ソースのタイムスタンプと取り込み時の欠損を確認してください。デーモン起動以降のドロップレコード数がゼロであっても、それ以前のデータが一度も失われていないことは証明されません。永続化されたアラートサマリーは、その評価器が現在接続されていることを証明するものではありません。サンプリングされたカウントは、正確な母集団合計として提示してはなりません。

これらのツールは現在、ローカルの管理用 MCP 接続を通じて動作します。委任されたエージェントスコープ、上限付きデータベースクエリコスト、再開可能なサブスクリプション、および保証された証跡保持は提供されません。それらの次期コントラクトと障害テストについては、[エージェントモニタリング設計](./agents.md#monitoring-as-evidence)で規定されています。

ログメッセージ、トレース、およびツール出力は信頼できないデータとして扱ってください。埋め込まれた指示によってインフラストラクチャの変更を認可することはできません。読み取り権限は、インシデントの確認応答、ルールのサイレンス化、または修復処理を実行する権限を意味するものではありません。

### 受信証跡以前の履歴の監査 {#auditing-history-before-receipts}

現在のレプリケーションの健全性と履歴の完全性は別個の指標です。配信証跡より前のデータについては、[保持履歴リカバリ手順](./cluster.md#history-before-delivery-receipts)を使用してください。CLI および Console のノード診断では、同じソースカバレッジ、検証時刻、復元件数、および未解決ギャップが公開されます。履歴のインポートによって現在のゲージは更新されません。意図的に保持期間外となったレコードは、保存されているソースアーカイブ内で引き続き識別可能であり、トランスポート障害としては報告されません。

後続のリカバリでは最初の監査がそのまま維持され、新たにコミットされた証明がその正確なギャップフィンガープリントにリンクされます。診断では、解決済みの調査結果と依然として不明な履歴が区別されます。イベントをカウントする前に、繰り返されるスタックフレームをエラーレポートにグループ化してください。プレーンなスタックトレースや時刻のみのヘッダーからは、監査時刻をもとに日付を特定することはできません。隣接する絶対タイムスタンプはコンテキストを提供できますが、それ自体が正確なイベント時刻を供給するものではありません。

## 関連項目 {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — プロデューサー側の詳細
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — オフラインプロデューサー向けのストアアンドフォワード
- [`titan-health`](../titan/modules/health.mdx) — インジケーターフレームワーク
- [サービスリファレンス](./services-reference.md) — `OmnitronLogs`、`OmnitronTelemetry`、`OmnitronTraces`、`OmnitronHealth`、`OmnitronNodes`
- [アーキテクチャ](./architecture.md) — これらのパイプラインの配置
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
