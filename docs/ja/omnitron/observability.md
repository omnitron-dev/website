---
sidebar_position: 10
id: "ja/omnitron/observability"
slug: "/ja/docs/omnitron/observability"
title: "オブザーバビリティ"
description: "ログ、メトリクス、トレース、およびヘルスシグナルが Omnitron をどのように流れるかを解説します。"
locale: "ja"
canonicalId: "omnitron/observability"
canonicalSha256: "ceb9b6c089655e9e"
---

# オブザーバビリティ {#observability}

監視対象のアプリケーションは、Titan および Omnitron を介してログ、メトリクス、トレース、ヘルスシグナルを出力できます。利用可能なシグナルは、アプリケーションのモジュール、計装（インストルメンテーション）、および構成されたストレージに依存します。デーモンが稼働しているからといって、完全な計装が行われているとは限りません。ベースライン構成では、Prometheus、Loki、または Tempo を別途デプロイする必要はありません。

このページでは、問題が発生した際にどの設定を調整し、どのストレージを確認すべきかを把握できるよう、これらのパイプラインをエンドツーエンドで説明します。

`apps/omnitron/src/{observability,monitoring,services}/` に基づいて検証済みです。

## 4つのパイプライン {#the-four-pipelines}

| シグナル | オーナー | ストレージ | 公開インターフェース |
| ------ | ----- | ------- | -------- |
| **ログ** | Titan PM キャプチャ + `LogManager` + `LogCollectorService` | プライベート SQLite 配信ジャーナル、アプリごとのファイル、PostgreSQL/SQLite `logs` | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **メトリクス** | `MetricsBridge`、Titan ストレージ、および `OmnitronSync` | コントローラー上の PostgreSQL、ワーカー上の SQLite 履歴およびアウトボックス | CLI および Console から `OmnitronMetrics` へクエリ |
| **トレース** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`)、書き込みバッファリングあり | RPC: `ingestSpan`、`ingestBatch`、`getTrace`、`queryTraces`、`getServiceMap` |
| **ヘルス** | `OmnitronHealth`（アプリ／インフラプローブ）+ `OmnitronNodes` ヘルスモニター（フリート） | state-store／ノード履歴のローリングウィンドウ | RPC: `OmnitronHealth.checkApp` / `checkAll`、`OmnitronNodes.getCheckHistory` / `getUptimeBar` |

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

Titan PM は、プールによって置き換えられるワーカーを含め、準備完了前に出力キャプチャを組み込みます。各パイプはスポーンから EOF まで 1 つの UTF-8 リーダーが処理します。初期化に失敗した場合でも、出力がストレージに到達する前に `WorkerHandle` が存在している必要はありません。異なるプロセスインスタンスからの stdout と stderr は個別に組み立てられます。同一の正規レコードがファイル、データベース、およびレプリケーションへ送られます。

ローカルの配信ファイルは、設定された Omnitron ストレージディレクトリ配下の `data/application-logs.sqlite` および `data/backend-logs.sqlite` です。これらは `synchronous=FULL` とプライベートパーミッションを設定した SQLite WAL を使用します。保留中のメッセージおよび確定済みレコードは、プロセスの置き換え後も保持されます。未確認応答（unacknowledged）のログに対して最古優先の削除（oldest-first eviction）は適用されません。リカバリでは PID だけでなく、ライターのホスト起動およびプロセス開始の識別子を確認します。未完了のレコードを定期的に再確認するため、ハンドオフ後に前のバックエンドが停止しても、次の再起動まで放置されることはありません。元のライターの生存期間を検証できない場合、それらのバイトは明示的な診断情報付きで保留状態のままとなり、ライターがまだ組み立て中である可能性がある間は確定されません。macOS では、すべてのプロセスリーダーがブートセッション UUID と UTC で明示的に取得された生成タイムスタンプを使用します。レガシーのタイムスタンプにはタイムゾーンが保持されていなかったため、表現形式の違いやレガシーと UTC の識別子の混在だけではライターが終了したことの証明になりません。その未完了バイトは、ネイティブな終了またはホスト起動の変化が確認されるまで保留のままとなります。キャプチャがジャーナルを書き込めない場合、パイプは一時停止され、同じフレームが再試行されます。ストレージの空き容量を監視してください。バックプレッシャーにより、満杯のパイプへ書き込みを続けるアプリケーションが最終的にブロックされる可能性があります。

データベースへの応答は、囲むトランザクションがコミットされた後にのみ確認応答されます。PostgreSQL での確定には、`synchronous_commit=on`、`fsync=on`、`full_page_writes=on`、およびロギング有効な `logs` テーブルが必要です。永続 SQLite には、`FULL`/`EXTRA` を設定した WAL、または `EXTRA` を設定したディスクロールバックジャーナルが必要です。スレーブのローカル行とレプリケーションのアウトボックスは 1 つのトランザクションを共有します。再試行では元の ID が維持され、既存の ID で内容が競合する場合は保持および報告され、決して上書きされません。

データベースおよびアウトボックスの障害では、メッセージが空の `AggregateError` に含まれる下位の接続障害を含め、Titan の境界付き診断フォーマッターが使用されます。一般的な認証情報形式はマスクされます。確認応答に失敗すると現在のドレインは拒否され、後で再試行するために同じレコードが保持されます。オーナーの確認応答中やシャットダウン中に即座にループすることはありません。CLI の取り込みステータスと Console は同じ読み取り値を使用し、取り込み、ローカルジャーナル、およびオーナージャーナルの障害を個別に表示します。古いバックエンドから報告された空のエラーも引き続き障害として扱われ、詳細が利用できない旨の明示的な通知が付与されます。

ファイルプロジェクションには独自の確認応答があります。追記する前に、ジャーナルはファイルの識別子と元のオフセットを記録します。クラッシュ後は、一致する完全なバイト列が 1 回だけ受理され、部分的な追記であることが証明された場合はそのオフセットからリプレイされます。無関係なバイトや置き換えられたバイトは診断情報を発生させ、そのまま保持されます。ローテーションと圧縮は追記と直列化されます。ファイル保持ポリシーは `maxSize`/`maxFiles` に従って確認応答済みの履歴アーカイブを削除する場合がありますが、保留中の配信レコードを削除することはありません。

### 時刻と複数行メッセージ {#time-and-multiline-messages}

- 構造化メッセージは、指定されたタイムスタンプを保持します。PostgreSQL はマイクロ秒単位で保存し、元のタイムスタンプもキャプチャメタデータ内に保持されます。順序付けの際に端数の秒が捏造されることはありません。キャプチャシーケンスと安定した ID はイベント時刻とは別個に管理されます。
- 非構造化メッセージには、親プロセスがパイプから最初に読み取った時刻が付与されます。これはキャプチャ時刻であり、子プロセスがそのテキストを生成した時刻の証明ではありません。レコード詳細には `reported`、`captured`、`inferred`、またはレガシーの `observed` のいずれの時刻であるかが示されます。
- JSON 行は明示的な境界を定義します。インデントされた継続行と連続する非構造化 stderr は、次の構造化境界または 100 ms のアイドル時間まで、プロセス／ストリームごとに組み立てられます。任意のプレーンテキスト出力には普遍的なメッセージ境界プロトコルが存在しないため、アプリケーション定義の正確な境界が必要な場合は改行区切りの構造化 JSON を使用してください。
- 保留中の複数行レコードは、受理されたと見なされる前にジャーナリングされます。オーナーが中断された場合でも、それらのバイトはリカバリ可能な状態で残ります。256 KiB を超える物理行はリンクされたフラグメントを使用し、サイズ超過の複数行レコードは継続参照を保持します。フラグメント境界は破棄されたテキストではなく、明示的なメタデータとして記録されます。
- 時刻のみの整形ヘッダーには日付の推論が必要です。日付のない過去の出力は不確定なままとなり、この実装では古いファイルに対してタイムスタンプを遡って作成することはありません。

### ファイルと起動時の障害 {#files-and-startup-failures}

スタンドアロンアプリは `logs/{app}/app.log` に出力し、プロジェクトアプリは `projects/{project}/{stack}/logs/{app}/app.log` に出力します。error および fatal レコードは `error.log` にも出力されます。JSON ファイルには `_omnitron` キャプチャメタデータが含まれます。デーモンは `logs/omnitron.log` に出力します。デフォルト値は引き続き `level: info`、`maxSize: 50mb`、`maxFiles: 10`、`compress: true` であり、アプリごとの上書きには `observability.logging` を使用します。

ネイティブのエントリーガードは、Titan が利用可能になる前のインポートおよび初期化をカバーします。これらは UTC 時刻、ID、コンポーネント、およびスタックを含む 1 件の構造化障害を stderr に同期的に報告し、`$OMNITRON_HOME/data/startup-failures` 配下にプライベートなソースファイルを保持します。次に正常に起動したバックエンドは、アトミックなインポートチェックポイントを伴う永続ジャーナルを通じてそれらのファイルを取り込みます。繰り返し起動しても行が重複することはありません。ストレージ障害が発生した場合でも stderr が最後に利用可能な出力先として残る場合があるため、これらのソースファイルは証跡として保持してください。

インメモリのテールは、上限付きの簡易ビューです。データベース履歴、永続的な保留中配信、およびローテーションされたファイルはそれぞれ異なる保持期間と可用性を持っており、ライブウィンドウがいっぱいであっても他のレコードが存在しないことの証明にはなりません。

`LogManager.dispose()` 実行中のファイルプロジェクションにはデフォルトで 5 秒の予算が設定されており、`LogManagerConfig.shutdownProjectionTimeoutMs` で設定可能です。処理中のレコードはジャーナルが閉じる前に完了し、予算を超過すると次のレコードは延期されます。これはバックログのドレイン時間に上限を設けるものであり、停止した OS の I/O 呼び出しに対するものではありません。延期されたレコードと追記インテントは SQLite に残り、次回起動後に同じ ID とオフセットでリプレイされます。同時に破棄を呼び出した呼び出し元は同じ完了を待機します。これにより、大量の派生ファイルバックログがオーナーのシャットダウン受領を無期限にブロックするのを防ぎますが、未書き込みのレコードを破棄したり確認応答済みにしたりすることはありません。破棄処理以外での明示的な `flush()` は、引き続きファイルプロジェクションの完了を待機します。

### オーナーとスーパーバイザーのジャーナル {#owner-and-supervisor-journals}

常駐の実行オーナーは、バックエンドが置き換えられた場合でもワーカープールを所有し続けます。その構造化 stdout には、ワーカーの置き換え理由（`max_lifetime`、`request_count`、`memory_limit`、`memory_warning`）およびプロセス終了が含まれます。stderr のみを保持すると、JSON ロガーが出力したエラーを含め、これらのイベントが失われます。

生成された launchd ジョブは stdout と stderr の両方を保持します。常駐モードでは、オーナーは `$OMNITRON_HOME/execution/owner-service.log` に、バックエンドガーディアンは `$OMNITRON_HOME/execution/supervisor.log`（上書きされている場合は設定された execution ディレクトリ配下）に出力します。プログラムによるユニット生成では個別の `stdoutLog` を設定できますが、それ以外の場合は両方のストリームで `stderrLog` を共有します。破棄パス、相対パス、および制御文字を含むパスは拒否されます。生成された systemd ユニットは、両方のストリームを明示的にジャーナルへルーティングします：

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

これらのネイティブスーパーバイザージャーナルは、アプリケーションログアーカイブおよびその保持ポリシーとは別個に管理されます。ホストのジャーナル保持設定またはファイルローテーションをこれらに適用してください。インストール済みのユニットを編集しても、実行中プロセスのファイル記述子は再接続されません。新旧の定義を確認し、元のランタイムおよびプライベート設定を保持したうえで、制御されたオーナー再起動を計画してください（これによりオーナーのアプリケーションも再起動されます）。バックエンドのみのハンドオフでは、オーナーのロギングは変更されません。古いユニットによってすでに破棄されたレコードは再構築できません。

### `OmnitronLogs` RPC {#omnitronlogs-rpc}

| メソッド | 効果 |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | エントリをフィルタリングして返します（注意：全文検索フィルターは `grep` ではなく `search` であり、`limit`/`offset` でページングします） |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | 末尾 `tail` 件（デフォルト 100）のエントリを時系列順で返します — ほぼリアルタイムのテーリングにはポーリングを使用してください |
| `getLogStats()` | 正確な保存件数とアーカイブ範囲を返します。ポーリング用のヘルスチェックではなく分析用クエリです |
| `getIngestionStats()` | キャプチャ機能、永続的な保留中レコード数／バイト数、オーナーエラー、最後に確定した DB コミット、および最後の書き込み失敗を返します。低コストでポーリング可能です |

`streamLogs` はプッシュ型サブスクリプションではなく、ポーリングに適した「最近のエントリ」取得用の呼び出しです。`since` はそのタイムスタンプ境界を含むため、行 ID で重複を排除してください。応答は `tail` によって件数が制限されるため、完全な履歴期間やライブテールを超えるバーストを調査するには `queryLogs` を使用してください。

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

Console の **Logs** と `omnitron logs --status` は、どちらも `OmnitronLogs.getIngestionStats()` の同じ読み取り値を使用します。このステータスは接続先のバックエンドの状態を表すものであり、ログテーブルでリモートノードを選択しても、ローカルの取り込みカウンターがリモートの証跡に変わるわけではありません。リモートの配信パスについては、ノードレプリケーションの診断情報を確認してください。

`lastCommitAt` は成功したデータベースコミットの時刻であり、最新のイベントタイムスタンプではありません。`journal.pending` には配信待ちのレコードが含まれ、`journal.assembling` はまだ結合中のメッセージを示します。`ownerPending` は観測されたオーナーのバックログです。`lastError`、`ownerError`、およびジャーナルエラーは障害の原因を説明します。利用不可または古いバックエンドでのゼロ値は、決して証跡の代わりにはなりません。カウンターはこのコレクターの生存期間中の状態を表すものであり、過去のデータが一度も失われていないことの証明ではありません。

`capture: legacy-owner` は、実行中のオーナーに永続プロトコルが備わっていないことを明示的に意味します。バックエンドのみの更新では、その古い切り詰め（truncation）、揮発性のイベントバックログ、または欠落したパイプタイムスタンプを修復することはできません。オーナーの更新には承認済みのアプリケーション再起動が必要です。サイレントなロールバックとして新しいオーナーにレガシーバックエンドを組み合わせないでください。すべてのジャーナルを保持したまま、一致するオーナー／バックエンドのペアを復元してください。

レガシーオーナーを置き換える前に、正確なオーナー／バックエンドのリリース組、スーパービジョン設定、アプリケーションインベントリ、再起動設定、およびオンラインの SQLite バックアップを保存してください。候補版とロールバック版は同じ依存関係クロージャで準備してください。アプリケーションを停止する前に、候補版、ホストの実際の Node 実行ファイルとプリロード引数、およびデーモンの作業ディレクトリを使用して、分離されたプロセス内でアプリケーションのブートストラップ宣言を読み取ってください。パッケージのインポートチェックだけでは、子プロセスの読み込みは検証されません。デーモンが作業ディレクトリを変更した場合でも、フレームワークのプリロードはインストールされたランタイムから解決される必要があるため、アプリケーション定義から参照されるディレクトリを保持してください。アプリケーションをグレースフルにドレインし、両方のスーパーバイザーを停止して、確認済みの 1 つのペアとしてオーナーとバックエンドを置き換えた後、保存したインベントリと監視状態を復元してください。オーナーの再起動では既存のパイプやワーカースレッドを引き継ぐことができないため、通常のバックエンドのハンドオフがシームレスであっても、制御されたアプリケーションのメンテナンスウィンドウが必要です。

移行の完了は、CLI と Console の両方が永続キャプチャを報告し、データベースに確定済みコミットがあり、オーナーおよびジャーナルのエラーが存在せず、保留中のレコードが確認応答された後にのみ承認してください。アプリケーションの健全性、RPC／レプリケーションの進行状況、および不変の実験識別子は個別のチェックとして検証してください。プロセスが稼働していることだけでは不十分です。ロールバックでは、現在のすべてのデータと配信ジャーナルを保持したまま、保存されたリリース組とスーパービジョン設定を復元してください。新しい書き込みの上に古いデータベーススナップショットを復元しないでください。元のキャプチャ証跡がない過去のレコードはアップグレード後もその制約を保持し、ラベルを付け直しても元のタイムスタンプを再構築することはできません。

コンパクトなログ行にはイベント時刻が表示され、展開されたメタデータにはキャプチャ ID、プロセス、ストリーム、シーケンス、完全なタイムスタンプ、および時刻の基準（time basis）が含まれます。CLI の JSON にも同じメタデータが含まれます。`LogEntryDto.timestamp` は互換性のために引き続きエポックミリ秒のままとなっています。元の小数部精度を確認するにはメタデータを参照してください。

## メトリクス {#metrics}

### フロー {#flow}

デーモンは Titan を通じてプロセスの観測データを収集します。ワーカーのサンプルは、1 つの SQLite トランザクション内でローカル履歴とレプリケーションのアウトボックスに書き込まれます。コントローラーは保留中のエントリをプルし、結果の履歴を PostgreSQL に書き込みます。CLI と Console は同じストレージ診断情報を読み取ります。[メトリクスデータのフロー](./architecture.md#data-flow--metrics-aggregation)を参照してください。

### メトリクスの永続化と確認 {#metric-persistence-and-confirmation}

デーモンのメトリクス履歴は Titan の SQL アダプターを使用します。マスターでは PostgreSQL、更新されたスレーブデーモンでは SQLite が使用されます。Console の履歴クエリ、CLI 診断、および `metrics-storage` ヘルスインジケーターはすべて同じストアを参照します。書き込み専用の別のメトリクステーブルは保持されません。

- ローカルの収集呼び出しは計測値をキューに入れます。`flush()` は選択されたストレージがキュー内の書き込みを完了したことを確認し、`recordDurable()` は永続的なコミットレシートを返すか、拒否（reject）します。
- スレーブは各メトリクスとそのレプリケーションアウトボックスエントリをアトミックにコミットします。保留中のキューはデーモンの置き換えやデータベースの再接続を経ても失われません。
- マスターは受信したメトリクスと `sync_ingested` の結果をアトミックにコミットします。応答が失われた場合、送信元の同じエントリは保留のままとなり、リプレイ時にはメトリクスを二重に書き込むことなく既存の結果を返します。
- 元のサンプルのタイムスタンプとソースノードのラベルは転送後も保持されます。ライブの Prometheus レジストリはコミット後に更新されるものであり、履歴データベースではありません。

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

最初のコマンドには `storage.status` と、Console の Metrics ページに表示されるものと同じサマリー／詳細が含まれます。CLI と Console はどちらも `@omnitron-dev/omnitron/metrics-storage-reading` の `metricsStorageReading(status, now?)` を通じて `MetricsStorageStatus` を解釈し、`{ severity, summary, detail }` を返します。これにより、永続・揮発・不明なストレージ、キュー内のサンプル数／バイト数、完了した書き込み、エラー、保持の失敗（遅延された PostgreSQL の vacuum / WAL / 時間バジェットパスを含む）、および既知の損失が区別されます。収集／書き込みカウンターは、確認済みのリトライを含め、現在の MetricsService インスタンスの状態を表します。インポートされた履歴と受信レプリケーションのコミットにはそれぞれ独自の証跡があり、レプリケーションレシートのカウンターは追跡エポックをディスク上に保持します。RPC 呼び出しの成功や空のキューをもって、データベースの確認完了の代わりとすることはありません。

マイグレーション `015_persistent_metrics` は、Omnitron の既存の Kysera ベースのマイグレーションライフサイクルを通じて Titan の `metrics_samples` テーブルとインデックスを作成します。常駐バックエンドの場合は、ハンドオフ前にレビュー済みの追加スキーマ移行を準備／適用し、その正確なロールバックランタイムとレシートを保持してください。バックエンドをロールバックするためにダウンマイグレーションを実行しないでください。スレーブの更新にはローカルの SQLite スキーマイニシャライザーが使用されます。アプリケーション側で Kysera に直接依存する必要はありません。

古い未検証のレシートは過去の証跡として保持されます。アップグレードによってそれらを後から保証することはできません。`omnitron --json node reconcile <node>` は保持されているメトリクスペイロードをデータベースと比較し、`--restore` は欠落したサンプルを明示的に修復して新しいコミット証明を記録します。元の記録は変更されません。Console と CLI では、後から行われた検証／復元を個別に表示します。[調整の制限と復旧](./cluster.md#reconcile-historical-metric-receipts)を参照してください。マスターの更新は新規配信の確認を即座に改善しますが、ソース側のポーリングプロデューサーがアトミックなアウトボックスに切り替わるのは、そのバックエンドが更新された後のみです。

通常の収集バッファーは容量が制限されており、コミット前は揮発性です。デフォルトは 50,000 サンプル／16 MiB で、オーバーフローは報告され、永続化済みとして確認応答されることはありません。チャート履歴には `monitoring.metrics.historyMaxAge`（デフォルト `7d`）が使用され、Titan の保持ポリシーに渡されます。たとえば `historyMaxAge: '24h'` は 1 日分を保持します。レガシーの数値フィールド `monitoring.metrics.retention` は SQL 履歴を制御しません。チャート履歴のプルーニングと配信済みレプリケーションエントリのプルーニングは別個の操作です。永続化呼び出し、データベース設定、クエリバジェット、オプションのストレージアダプターについては、[Titan メトリクス契約](../titan/modules/metrics.mdx)を参照してください。

### プロデューサー側 — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` はデーモン内のブリッジであり、次の処理を行います。

- デーモンサービス間で共有される `MetricsService` をホストします。
- デーモン内部のメトリクス（RPC 呼び出し回数、アプリ監視イベント、インフラ調整結果）をアプリ側メトリクスと同じ間隔でストレージにプッシュします。
- アプリごとのシリーズと並行して、デーモンレベルの `omnitron_*` シリーズを生成します。

### アプリケーションメトリクスとワーカーレプリケーション {#application-metrics-and-worker-replication}

アプリケーション固有の計測（インストルメント）には `TitanMetricsModule` をインポートしてください。インメモリのアプリケーションレジストリは、そのプロセス内にサンプルを保持します。アプリケーション独自の保持履歴が必要な場合は、永続ストレージアダプターを設定してください。サンプルの記録、クエリ、フラッシュについては、[Titan メトリクスガイド](../titan/modules/metrics.mdx)で解説しています。

デーモンは自身が監視するプロセスをサンプリングします。ワーカーは 1 つの SQLite トランザクション内でサンプルとレプリケーションエントリを書き込みます。コントローラーは認証済みメッシュ経由でエントリをプルし、配信証跡をコミットして送信元に確認応答を返します。永続化状態とレプリケーションのバックログを確認するには、`omnitron --json metrics` およびノード診断を使用してください。古いソースでは証跡のカバレッジが異なる場合があります。

### 読み取り側 — `OmnitronMetrics`（`titan-metrics` より） {#read-side--omnitronmetrics-from-titan-metrics}

デーモンは、Titan のメトリクスサービス上にロール保護された `OmnitronMetricsRpcService` ファサードを登録します。Web アプリと CLI は同じ契約を使用します。

`getSnapshot`、`querySeries`、`getPrometheusText`、`getStorageStatus` および制限付きのメンテナンス操作を含む完全な API については、[titan-metrics ドキュメント](../titan/modules/metrics.mdx)を参照してください。

### Prometheus スクレイプエンドポイント — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` は RPC サーフェスと*並行して*小さなスタンドアロン HTTP サーバーを実行し、既存の Prometheus がデーモンを直接スクレイプできるようにします。

- `GET /metrics` → text/plain 形式の Prometheus エクスポジション（アプリごとのゲージを更新した後の `metrics.getPrometheusText()`）。
- `GET /healthz`（および `/health`）→ Liveness プローブ用の `ok`。
- それ以外のパス → 404、GET 以外 → 405。

ポートのデフォルトは `httpPort + 3`（≈ `9803`）で、集約カウンターがネットワーク全体に公開されないよう**デフォルトでは `127.0.0.1` にバインド**されます。リモートからスクレイプする場合は、`0.0.0.0` にバインドした**うえで**ベアラートークン（`authToken`）を設定してください。設定すると `/metrics` は `Authorization: Bearer <token>`（定数時間比較）を要求するようになり、`/healthz` は公開のまま維持されます。トークンなしで非ループバックアドレスにバインドすると、強い警告ログが出力されます。

したがって、「別途 Prometheus をデプロイする必要がない」という基本方針は維持されつつも、Prometheus を*実際に*運用する場合は、RPC 読み取りパスではなくこのエンドポイントを指定してください。

### 集約メトリクス — `AggregatedMetricsDto` {#aggregated-metrics--aggregatedmetricsdto}

`OmnitronDaemon.getMetrics({name?})` は以下を返します。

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

これは「各アプリが何を使用しているか」を示す標準スナップショットであり、ダッシュボードの概要タイルで使用されます。

### CLI {#cli-1}

```bash
omnitron metrics                    # all apps
omnitron metrics api                # one app
omnitron --json metrics             # NDJSON
```

時系列クエリ（`OmnitronMetrics.querySeries`）には Web アプリを使用してください。`OmnitronMetrics` はデーモン側でホストされているサービスであるため、管理対象アプリ内で実行中のサービスを対象とする `omnitron exec` からは到達できません。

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
| `ingestSpan(span)` | スパンを 1 件プッシュします |
| `ingestBatch({spans})` | 複数のスパンを一括プッシュします |
| `getTrace({traceId})` | 1 つのトレース（そのすべてのスパン）を取得します |
| `queryTraces(filter)` | サービス / 操作 / 所要時間 / タグ / 時間でフィルタリングします |
| `getServiceMap()` | 導出された `service_a → service_b` コールグラフを取得します |

ストレージはインメモリリングではなく **Postgres ベース**です。`TraceCollectorService` がスパンを書き込みバッファーに蓄え（バッファーが 500 スパンに達するか 5 秒経過するたびに `OmnitronDatabase` へフラッシュ）、`getTrace` / `queryTraces` / `getServiceMap` はそのテーブルに対して SQL クエリを実行します。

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

専用の `omnitron traces` コマンドはありません。`OmnitronTraces` はデーモン側でホストされる RPC サービスであり、`omnitron exec` は*管理対象アプリ内部*のサービスにのみ到達するため（アプリ名でルーティングされます）、トレース API は CLI からではなく Web アプリの `/traces` ページから利用されます。

## 運用上の障害 {#operational-failures}

[診断ガイド](./diagnostics.md)では、障害の捕捉、CLI および Console での復旧状態、Titan 通知を通じたオプションの配信について説明しています。ランタイムインジケーターは、アプリプロセスやインフラの健全性とは独立して未解決のデーモン障害を報告します。

### アラートルールの構文と検証 — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

デーモンでの評価、Console のルールフォーム、および `omnitron doctor` は依存関係のない単一のモジュール `@omnitron-dev/omnitron/alerts` を共有しているため、エバリュエーターが解析できないルールが静かに正常（green）のまま残るのではなく、作成前に拒否されます。

受け付けられる 5 つの式形式（`ALERT_EXPRESSION_FORMS`、`ALERT_EXPRESSION_HELP` に要約）は次のとおりです。

| 式形式 | ルールタイプ (`alertRuleTypeOf`) | 意味 |
| --- | --- | --- |
| `app.<name\|*>.status != <status>` (または `==`) | `'health'` | アプリケーションプロセスのステータスチェック |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | CPU またはメモリのしきい値（`>`、`<`、`>=`、`<=`） |
| `infra.<name\|*>.health != <status>` (または `==`) | `'health'` | インフラコンテナのヘルスチェック |
| `host.disk.free <op> <bytes>` | `'metric'` | 利用可能なホストファイルシステムのバイト数（`>`、`<`、`>=`、`<=`） |
| `host.storage.health == degraded` | `'health'` | Linux RAID / NVMe ストレージの劣化状態 |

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

パッチ更新（`OmnitronAlerts.updateRule`）を検証する際は、省略されたフィールドが未指定のまま維持されるように `readAlertRuleFields(input, true)` に `partial = true` を渡してください。`@omnitron-dev/omnitron/alerts` は、デーモンと Console 全体のアラート一覧クエリで使用される共通上限 `ALERT_QUERY_LIMIT` もエクスポートしています。ルールの更新と削除では同時編集を防ぐためのオプションの `expectedRevision`（`AlertRuleTarget`）を受け付け、`getActiveAlerts({ inboxFor })` と `markNotificationsRead({ inboxFor, ids })` はプライベートな既読レシートを同期します。

### 監査行の結果 — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` と Console の Audit ビューは `@omnitron-dev/omnitron/audit-outcome` を共有し、Node 依存なしで監査対象アクションの終了結果を分類します。

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` は `details.outcome`（`'ok' | 'partial' | 'failed'`）を読み取るか、`action` が `.failed` で終わる場合は `'failed'` にフォールバックします（どちらも記録されていない場合は `null` を返します）。`outcomeReason` は、`'partial'` 行では `details.notUp` を、`'failed'` 行では `details.error` / `details.message` を、呼び出し元が残りの詳細フィールドで重複表示しないようソースキーとともに抽出します。

### 単一ノードからのアラート配信の検証 {#alert-drill}

コントローラーがリモートワーカーからの重大インシデントを表示できるか確認するには、管理者が登録済みメッシュ経由で **TEST** マーク付きのインシデントを送信できます。これにより、Alerts 履歴に実際のイベントが書き込まれます。登録済みのリモートノードを 1 つ選択し、その完全な ID を指定してください。

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| 観測内容 | 確認できること |
| --- | --- |
| 発行されたチケットとイベント ID | ワーカーがテストをキューに入れました。配信はまだ保留中です。 |
| 確認済みの証跡 | コントローラーがそのイベントの保持レシートを検証しました。 |
| 一致する解決済み履歴エントリ | 元の発報時刻および解決時刻とともに、そのノードの最近の Alerts にテストが表示されます。 |

CLI はこれら 3 つの段階すべてを確認します。タイムアウトした場合は、返されたチケットとすべての証跡を控えておいてください。別のドリルを再発行する前に、`OmnitronNodes.inspectAlertDrill` でそのチケットを調査してください。新しいコマンドを実行すると別のインシデントが作成されます。この結果が対象とするのはコントローラーの Alerts 履歴のみです。外部通知チャネルについては別途確認してください。

`--reconnect` は、デーモンがアイドル状態にあるメンテナンスウィンドウ内でのみ追加してください。このオプションは、配信前に選択されたノードの管理リンクを再接続します。

## ヘルスチェック {#health}

ヘルスチェックは、**アプリ／インフラのヘルス**（`OmnitronHealth` によるオンデマンドプローブ）と**ノードのヘルス**（マシン間の可用性）の 2 つのレベルで構成されます。その上に、デーモン自身の `/health` サマリーにライブ状態を集約する **titan-health インジケーター**が配置されています。

### `OmnitronHealth` — アクティブプロービング {#omnitronhealth--active-probing}

`HealthCheckService`（`apps/omnitron/src/services/health-check.service.ts`、`OmnitronHealth` として公開）は、オーケストレーターのアプリケーションヘルスとアクティブな HTTP/TCP プローブを組み合わせます。CLI、Console、およびエージェントツールはこの共有サービスを読み取ります。

- **アプリケーションヘルス** — 監視対象ワーカーが返すドメインチェックです。プロセスがオンラインであっても、失敗したチェックや失敗した RPC は表示されたままになります。
- **宣言されたレディネス** — アプリケーションから提供された場合、構成済みのレディネス計測が想定された HTTP エンドポイントに代わって使用されます。
- **HTTP** — アプリケーションの公開ポート上の `/health` に対して GET を実行し、HTTP 200 を期待します。
- **TCP** — 宣言されたインフラストラクチャサービスの公開ポートに接続します。
- **プロセスの生存確認** — 個別に報告され、失敗したチェックを上書きすることはありません。

ヘルスフックは `{ status, checks: [{ name, status, message }] }` を返す必要があります。カスタムの `details` フィールドはこのコントラクトに含まれないため、対処可能な理由はチェックの `message` に記載してください。degraded または unhealthy の判定のみを返すフックであっても、集約レポートは失敗とみなされます。`omnitron --json health-check [app]` は同じチェック結果を返し、unhealthy または degraded のレポートの場合はゼロ以外の終了コードを返します。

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

`apps/omnitron/src/monitoring/app-health.indicator.ts` は titan-health インジケーター（名前 `'apps'`）であり、ネットワークプローバーでは**ありません**。`orchestrator.list()` を読み取り、*プロセスステータス*によって評価します。すべての管理対象アプリがオンラインの場合は `healthy`、一部がクラッシュ／エラー状態の場合は `degraded`、`critical` なアプリがダウンしている場合は `unhealthy` になります。これはデーモンの集約された `/health` サマリーに情報を供給するものであり、上記のアプリごとの HTTP/TCP プローブ経路には関与しません。

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` はインフラ側の対応コンポーネント（名前 `'docker'`）です。`InfrastructureService.getState()` を読み取り、各管理対象コンテナから報告された `status` / `health` を集約します。これ自体は Docker のヘルスチェックを実行したり TCP プローブにフォールバックしたりせず、インフラサービスのキャッシュ済み状態を報告します。

### `OmnitronHealth` RPC {#omnitronhealth-rpc}

| メソッド | 効果 |
| ------ | ------ |
| `checkApp({appName, port?})` | 1 つのアプリをオンデマンドでプローブします |
| `checkApps()` | すべてのアプリをプローブします |
| `checkInfrastructure()` | すべてのインフラコンテナをプローブします |
| `checkAll()` | プラットフォーム全体のヘルスレポートを取得します |

### `OmnitronNodes` ヘルス（マシン間） {#omnitronnodes-health-cross-machine}

フリートノード（`OmnitronNodes` に登録されたノード）では、**health-monitor** が個別に実行されます。

| パラメーター | デフォルト |
| --------- | ------- |
| `intervalMs` | `60_000`（1 回／分） |
| `concurrency` | `20` |
| `offlineTimeoutMs` | `90_000` |
| `pingEnabled` | `true`（ICMP） |
| `pingTimeout` | `5_000` |
| `sshTimeout` | `10_000` |
| `omnitronCheckTimeout` | `15_000` |
| `retentionDays` | `90` |
| `uptimeIntervalMs` | `86_400_000`（稼働時間バーの 1 セグメントあたり 24 時間） |

ノードごとの履歴は 90 日間保存され、Web アプリ上で緑／黄／赤の**稼働時間バー**として表示されます。

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## まとめ — デーモンが保存する内容 {#putting-it-together--what-the-daemon-stores}

デフォルトのストレージディレクトリは `~/.omnitron/` です。`OMNITRON_HOME` や明示的なストレージ設定によって配置先を変更できます。主なファイルを以下に示します。アプリケーション名やローテーションされたアーカイブ名は、登録済みのスタックと保持設定に依存します。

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
        - `{app}/` — プロジェクトアプリケーションのログとローテーションされたアーカイブ
- `execution/` — 常駐オーナーおよびガーディアンジャーナル
- `secrets.enc` — 暗号化されたファイルプロバイダーのシークレット
:::

コントローラーのログ、メトリクス、およびトレースは、設定されたデータベースに永続化されます。ワーカーの履歴と保留中のレプリケーションはローカルの SQLite ストレージを使用します。これらのクエリストアはプライベートな配信ジャーナルとは別個のものです。コミットと確認応答のセマンティクスについては、上記のパイプラインの説明を参照してください。

## 保持期間 {#retention}

| シグナル | 保持期間のデフォルト |
| ------ | ----------------- |
| ログファイル | ストリームごとに `logging.maxFiles` × `logging.maxSize` |
| ログデータベース | `logging.databaseRetentionDays`（デフォルト 14 日。0 以下の場合はプルーニング無効） |
| 未確認ログ | 両方の送信先が確認するまでローカルジャーナルに保持。ファイル／データベースの保持設定によって削除されることはありません |
| Omnitron メトリクス履歴 | `monitoring.metrics.historyMaxAge`（デフォルト `7d`、1 時間ごとにスイープ） |
| スタンドアロン Titan メトリクス履歴 | `retention.maxAge`（デフォルト `7d`） |
| トレース（書き込みバッファー） | 500 スパンまたは 5 秒ごとに Postgres へフラッシュ |
| トレース（永続） | Postgres（`OmnitronDatabase`）— DB レイヤーでトリム／保持 |
| ヘルス履歴 | `healthMonitor.retentionDays`（デフォルト 90 日） |
| アラートイベント | `OmnitronAlerts` のルールごとの保持設定に準拠 |

ストレージの予算に合わせて保持期間を調整してください。デフォルト値は小規模から中規模のフリートに適した設定になっています。

## アプリからのテレメトリー連携 {#wiring-telemetry-from-your-apps}

監視対象アプリケーションの stdout と stderr は、すでにオーナーのログキャプチャに到達しています。アプリケーション固有のメトリクスを追加するには、メトリクスモジュールを登録し、必要な保持期間に基づいてストレージを選択します。この例ではプロセスローカルのレジストリを使用しています。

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

デーモンプロセスのメトリクスとレプリケーションは、そのレジストリとは独立して動作します。アプリ固有のレディネスチェックについては、[Titan ヘルス](../titan/modules/health.mdx)を設定してください。

## アンチパターン {#anti-patterns}

- **カーディナリティの高いメトリクスラベル。** ラベルとして `userId` を使用すると、シリーズ数がユーザー数倍に増加します。エンティティごとの ID ではなく、バケットやティアを使用してください。
- **ファイルの tail を永続化の証跡として扱うこと。** `--file` はフィルターやオフライン復旧をサポートしていますが、範囲指定された tail はデータベースへの配信や完全な履歴カバレッジを証明するものではありません。`logs --status` と要求した履歴ウィンドウを確認してください。
- **永続メトリクスストアに保持期間を設定しないこと。** ディスクが圧迫され、クエリが遅くなります。デフォルトの `'7d'` が妥当です。
- **すべてのスパンを 100% サンプリングでトレースすること。** データ量によってデーモンが停止する恐れがあります。プロデューサー側でヘッドサンプリングを使用してください（titan-tracing には組み込みのサンプラーがあります）。
- **プローブのたびにデータベースへアクセスするカスタム HTTP ヘルスエンドポイント。** ヘルスプローブは 15 秒ごとに実行されるため、無駄なクエリが大量に発生します。キャッシュされたヘルスサマリーを使用してください。
- **`getMetrics()` を高頻度の呼び出しとして扱うこと。** これはアプリ横断で集計を行います。リアルタイムのアプリ別データが必要な場合は、適切なフィルターを指定して `OmnitronMetrics.querySeries` をクエリしてください。

## 境界付きクエリとエージェントの証跡 {#bounded-queries-and-agent-evidence}

ログフィルターは SQL 構築前にコレクターで検証されるため、CLI、Console、および RPC コンシューマーは共通の上限値を持ちます。すなわち、`limit` は 1〜1000、直近の `tail` は 1〜10000、`offset` は 0〜100000、有効なレベル／タイムスタンプ、順序付けられた時間範囲、および長さ制限のある文字列／ラベルです。これらの入力制限自体がデータベース実行のタイムアウトを課すわけではありません。深いオフセットページネーションよりも、アプリケーションと時間ウィンドウを絞り込むことを推奨します。

MCP モニタリングリーダーも同じサービスを再利用します。

| ツール | 読み取り内容とバジェット |
| --- | --- |
| `monitoring.snapshot` | メトリクススナップショット、アラートサマリー、およびログ取り込みカウンターを並列取得。アーカイブ数やアクティブなヘルスプローブは含みません |
| `metrics.series` | 1〜8 個の明示的なアプリケーションおよびメトリクス名、最大 24 時間の正の時間ウィンドウ、1m/5m/15m/1h の集計、最大 1000 個の要求ポイント |
| `alerts.active` | 最大 100 件の発報中アラート。確認応答（acknowledge）やサイレンス化は行いません |

各ソースは `available`、`unavailable`、または `limited` とともに、収集時刻と所要時間を報告します。失敗したソースやサイズ超過のソースがある場合、結合された応答は `partial` になります。各ソースには 64 KiB のレスポンスバジェットと 5 秒の診断デッドラインがありますが、RPC のキャンセル自体は引き続き基盤となるトランスポートが管理します。サイズ超過のソースは完全なサブセットとして提示されるのではなく、スコープを絞り込むよう求めるメッセージとともに保留されます。

収集時刻はイベント時刻や鮮度の証拠では**ありません**。ソースのタイムスタンプと取り込み損失を確認してください。デーモン起動以降のドロップされたレコード数がゼロであっても、それ以前のデータが失われなかったことの証明にはなりません。永続化されたアラートサマリーは、その評価器が現在接続されていることを証明しません。サンプリングされたカウントを正確な母集団総数として提示してはなりません。

これらのツールは現在、ローカルの管理用 MCP 接続を通じて実行されます。委任されたエージェントスコープ、境界付きのデータベースクエリコスト、再開可能なサブスクリプション、または保証された証跡保持は提供しません。[エージェントモニタリング設計](./agents.md#monitoring-as-evidence)では、それらの次のコントラクトと障害テストについて規定しています。

ログメッセージ、トレース、およびツール出力は信頼できないデータとして扱ってください。埋め込まれた指示によってインフラストラクチャの変更を認可することはできません。読み取り権限が、インシデントの確認応答、ルールのサイレンス化、または修復の実行権限を意味することは決してありません。

### 受信確認前の履歴監査 {#auditing-history-before-receipts}

現在のレプリケーションの健全性と履歴の完全性は、別個の読み取り指標です。配信証跡より前のデータについては、[保持履歴の復旧手順](./cluster.md#history-before-delivery-receipts)を使用してください。CLI および Console のノード診断では、同じソースカバレッジ、検証時刻、復元カウント、および未解決のギャップが公開されます。履歴インポートによって現在のゲージが更新されることはありません。保持期間外として意図的に除外されたレコードは、保存されているソースアーカイブ内で識別可能なまま維持され、トランスポート障害としては報告されません。

その後の復旧では最初の監査記録がそのまま保持され、新しいコミット済み証明がその正確なギャップのフィンガープリントにリンクされます。診断では、解決済みの検出結果と依然として不明な履歴が区別されます。イベント数をカウントする前に、繰り返されるスタックフレームをエラーレポートにグループ化してください。単なるスタックトレースや時刻のみのヘッダーからは、監査時刻に基づいて発生日時を特定することはできません。隣接する絶対タイムスタンプによってコンテキストを確立することはできますが、それ単体で正確なイベント時刻を提供するものではありません。

## 関連項目 {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — プロデューサー側の詳細
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — オフラインプロデューサー向けのストアアンドフォワード
- [`titan-health`](../titan/modules/health.mdx) — インジケーターフレームワーク
- [サービスリファレンス](./services-reference.md) — `OmnitronLogs`、`OmnitronTelemetry`、`OmnitronTraces`、`OmnitronHealth`、`OmnitronNodes`
- [アーキテクチャ](./architecture.md) — これらのパイプラインが配置される場所
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
