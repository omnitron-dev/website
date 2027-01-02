---
sidebar_position: 10
id: "ja/omnitron/observability"
slug: "/ja/docs/omnitron/observability"
title: "オブザーバビリティ"
description: "Omnitron におけるログ、メトリクス、トレース、ヘルスの流れを解説します。"
locale: "ja"
canonicalId: "omnitron/observability"
canonicalSha256: "6dfb73d10cad112c"
---

# オブザーバビリティ {#observability}

監視対象のアプリケーションは、Titan および Omnitron を通じてログ、メトリクス、トレース、ヘルスシグナルを出力できます。利用可能なシグナルは、アプリケーションのモジュール、計装（インストルメンテーション）、および構成されたストレージに依存します。デーモンが稼働していることは、計装が完了していることを意味するわけではありません。ベースライン構成では、別途 Prometheus、Loki、または Tempo をデプロイする必要はありません。

このページでは、問題が発生した際にどの設定項目を調整し、どのストレージを確認すべきかが分かるように、これらのパイプラインをエンドツーエンドで説明します。

`apps/omnitron/src/{observability,monitoring,services}/` に基づいて検証済みです。

## 4つのパイプライン {#the-four-pipelines}

| シグナル | オーナー | ストレージ | 公開インターフェース |
| ------ | ----- | ------- | -------- |
| **ログ** | Titan PM キャプチャ + `LogManager` + `LogCollectorService` | プライベートな SQLite 配信ジャーナル、アプリごとのファイル、PostgreSQL/SQLite の `logs` | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **メトリクス** | `MetricsBridge`、Titan ストレージ、`OmnitronSync` | コントローラー上の PostgreSQL、ワーカー上の SQLite 履歴およびアウトボックス | CLI および Console から `OmnitronMetrics` をクエリ |
| **トレース** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`)、書き込みバッファリングあり | RPC: `ingestSpan`、`ingestBatch`、`getTrace`、`queryTraces`、`getServiceMap` |
| **ヘルス** | `OmnitronHealth`（アプリ/インフラプローブ）+ `OmnitronNodes` ヘルスモニター（フリート） | ステートストア / ノード履歴内のローリングウィンドウ | RPC: `OmnitronHealth.checkApp` / `checkAll`、`OmnitronNodes.getCheckHistory` / `getUptimeBar` |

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

Titan PM は、プールによって置き換えられるワーカーを含め、準備完了（readiness）の前に出力キャプチャをインストールします。1つの UTF-8 リーダーが、スポーンから EOF まで各パイプを処理します。初期化に失敗した場合でも、出力がストレージに到達するために `WorkerHandle` の存在は必須ではありません。異なるプロセスインスタンスからの標準出力（stdout）と標準エラー出力（stderr）は別々に組み立てられます。同じ正規レコードがファイル、データベース、およびレプリケーションに供給されます。

ローカルの配信ファイルは、構成された Omnitron ストレージディレクトリ配下の `data/application-logs.sqlite` および `data/backend-logs.sqlite` です。これらは `synchronous=FULL` とプライベート権限を設定した SQLite WAL を使用します。保留中のメッセージと確定済みレコードは、プロセスの置き換え後も保持されます。未確認のログに対して、古いものから削除（oldest-first eviction）されることはありません。リカバリ処理では、PID だけでなく、ライターのホスト起動およびプロセス開始の識別子を確認します。未完了のレコードは定期的に再確認されるため、ハンドオフ後に以前のバックエンドが停止しても、次の再起動まで置き去りにされることはありません。元のライターの生存期間を検証できない場合、それらのバイトは明示的な診断情報とともに保留状態のままとなり、ライターがまだ組み立て中である可能性がある間は確定されません。macOS では、すべてのプロセスリーダーがブートセッション UUID と、明示的に UTC で記録された生成タイムスタンプを使用します。レガシーのタイムスタンプはタイムゾーンを保持していなかったため、表記の変更やレガシー/UTC 識別子の混在だけではライターが終了したことの証明になりません。ネイティブの終了またはホスト起動の変更が確認されるまで、未完了のバイトは保留状態のままになります。キャプチャがジャーナルに書き込めない場合、パイプは一時停止され、同じフレームが再試行されます。バックプレッシャーによって、満杯のパイプへの書き込みを続けるアプリケーションが最終的にブロックされる可能性があるため、ストレージの空き容量を監視してください。

データベースのレスポンスは、囲んでいるトランザクションがコミットされた後にのみ確認応答されます。PostgreSQL での確定には、`synchronous_commit=on`、`fsync=on`、`full_page_writes=on`、およびログ記録される `logs` テーブルが必要です。永続化 SQLite には、`FULL`/`EXTRA` を設定した WAL、または `EXTRA` を設定したディスクロールバックジャーナルが必要です。スレーブのローカル行とレプリケーションアウトボックスは1つのトランザクションを共有します。リトライでは元の ID が維持され、既存の ID の下で内容が競合する場合は上書きされることなく保持・報告されます。

データベースおよびアウトボックスの障害には、空のメッセージを持つ `AggregateError` の根本的な接続障害を含め、Titan の境界付き診断フォーマッターが使用されます。一般的な認証情報の形式はマスク（redact）されます。確定に失敗すると現在のドレインが拒否され、後でリトライするために同じレコードが保持されます。オーナーの確認応答中やシャットダウン中に即座にループすることはありません。CLI の取り込みステータスと Console は同じ読み取り情報を使用し、取り込み障害、ローカルジャーナル障害、オーナージャーナル障害を個別に表示します。古いバックエンドから報告された空のエラーも障害として扱われ、詳細が利用できない旨の明示的な通知が付与されます。

ファイルへの書き出し（file projection）には独自の確認応答があります。追記する前に、ジャーナルはファイル識別子と元のオフセットを記録します。クラッシュ後は、一致する完全なバイト列が1回だけ受け入れられ、部分的な追記であることが証明された場合はそのオフセットからリプレイされます。無関係なバイトや置き換えられたバイトは診断情報を出力し、そのまま保持されます。ローテーションと圧縮は追記と直列化されます。ファイル保持設定により、確認済みの過去アーカイブが `maxSize`/`maxFiles` に従って削除されることがありますが、保留中の配信レコードが削除されることはありません。

### 時刻と複数行メッセージ {#time-and-multiline-messages}

- 構造化メッセージは、指定されたタイムスタンプを保持します。PostgreSQL はマイクロ秒を格納し、元のタイムスタンプもキャプチャメタデータ内に保持されます。順序付けのために端数秒が捏造されることはありません。キャプチャシーケンスと安定した ID はイベント時刻とは独立しています。
- 非構造化メッセージは、親プロセスがパイプから最初に読み取った時刻を保持します。これはキャプチャ時刻であり、子プロセスがテキストを生成した時刻の証明ではありません。レコードの詳細では、`reported`、`captured`、`inferred`、またはレガシーの `observed` 時刻が識別されます。
- JSON 行は明示的な境界を定義します。インデントされた継続行および連続する非構造化の stderr は、次の構造化境界または 100 ms のアイドル時間までプロセス/ストリームごとに組み立てられます。任意のプレーンテキスト出力には普遍的なメッセージ境界プロトコルが存在しないため、アプリケーション定義の正確な境界には改行区切りの構造化 JSON を使用してください。
- 保留中の複数行レコードは、受け入れ済みと見なされる前にジャーナルに記録されます。オーナーが中断されても、それらのバイトは復元可能なまま残ります。256 KiB を超える物理行はリンクされたフラグメントを使用し、サイズ超過の複数行レコードは継続参照を保持します。フラグメント境界は明示的なメタデータであり、テキストが破棄されるわけではありません。
- 時刻のみの整形されたヘッダーには日付の推測が必要です。日付のない過去の出力は不確かなままとなり、この実装では古いファイルに対して遡ってタイムスタンプを捏造することはありません。

### ファイルと起動失敗 {#files-and-startup-failures}

スタンドアロンアプリは `logs/{app}/app.log` に書き込み、プロジェクトアプリは `projects/{project}/{stack}/logs/{app}/app.log` に書き込みます。エラーおよび致命的（fatal）レコードは `error.log` にも出力されます。JSON ファイルには `_omnitron` キャプチャメタデータが含まれます。デーモンは `logs/omnitron.log` に書き込みます。デフォルトは引き続き `level: info`、`maxSize: 50mb`、`maxFiles: 10`、`compress: true` であり、アプリごとの上書きには `observability.logging` を使用します。

ネイティブのエントリガードは、Titan が利用可能になる前のインポートおよび初期化をカバーします。これらは UTC 時刻、ID、コンポーネント、およびスタックを含む1つの構造化された障害を stderr に同期的に報告し、`$OMNITRON_HOME/data/startup-failures` 配下にプライベートなソースファイルを保存します。次に動作するバックエンドは、アトミックなインポートチェックポイントを使用して、耐久性のあるジャーナル経由でそれらのファイルをインポートします。起動を繰り返しても行が重複することはありません。ストレージ障害によって最終的に利用可能な出力先が stderr のみになる場合もあるため、これらのソースファイルは証拠として保持してください。

インメモリのテールは境界付きの利便性ビューです。データベース履歴、永続的な保留中配信、およびローテーションされたファイルにはそれぞれ異なる保持期間と可用性があり、ライブウィンドウがいっぱいであっても他にレコードが存在しないという証拠にはなりません。

`LogManager.dispose()` 時のファイル書き出しにはデフォルトで 5 秒の予算があり、`LogManagerConfig.shutdownProjectionTimeoutMs` で構成可能です。処理中のレコードはジャーナルが閉じる前に完了し、予算を超過すると次のレコードは延期されます。これは滞留したバックログのドレインに上限を設けるものであり、ハングした OS の I/O 呼び出しを制限するものではありません。延期されたレコードと追記インテントは SQLite に残り、次の起動後に同じ ID とオフセットでリプレイされます。同時に破棄を呼び出した呼び出し元は同じ完了を待機します。これにより、派生ファイルの大きなバックログがオーナーのシャットダウン完了通知を無期限にブロックするのを防ぎます。未書き込みのレコードを破棄したり確認応答したりすることはありません。破棄処理以外で明示的に `flush()` を呼び出した場合は、引き続きファイル書き出しの完了を待機します。

### オーナーとスーパーバイザーのジャーナル {#owner-and-supervisor-journals}

常駐実行オーナーは、バックエンドが置き換えられた場合でもワーカープールを所有し続けます。
その構造化された標準出力には、ワーカーの置き換え理由（`max_lifetime`、`request_count`、`memory_limit`、`memory_warning`）およびプロセス終了情報が含まれます。標準エラー出力のみを保持していると、JSON ロガーが出力するエラーを含め、これらのイベントが失われてしまいます。

生成される launchd ジョブは標準出力と標準エラー出力の両方を保持します。常駐モードでは、オーナーは `$OMNITRON_HOME/execution/owner-service.log` に、バックエンドガーディアンは `$OMNITRON_HOME/execution/supervisor.log`（上書き設定されている場合は、構成された実行ディレクトリ配下）に書き込みます。プログラムによるユニット生成では個別の `stdoutLog` を設定できますが、設定しない場合は両方のストリームで `stderrLog` を共有します。破棄されるパス、相対パス、および制御文字を含むパスは拒否されます。生成される systemd ユニットは、両方のストリームを明示的にジャーナルへルーティングします。

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

これらのネイティブなスーパーバイザージャーナルは、アプリケーションログアーカイブおよびその保持ポリシーとは分離されています。これらにはホスト側のジャーナル保持設定またはファイルローテーションを適用してください。インストール済みのユニットを編集しても、実行中プロセスのファイル記述子は再接続されません。新旧の定義を確認し、元のランタイムおよびプライベート設定を保持したうえで、制御されたオーナーの再起動をスケジュールしてください。これにより、オーナー配下のアプリケーションも再起動されます。バックエンドのみのハンドオフでは、オーナーのロギングは変更されません。古いユニットによってすでに破棄されたレコードを再構築することはできません。

### `OmnitronLogs` RPC {#omnitronlogs-rpc}

| メソッド | 効果 |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | エントリをフィルタリングして返します（注：全文検索フィルタは `grep` ではなく `search` です。`limit`/`offset` でページネーションします） |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | 末尾 `tail` 件（デフォルト 100）のエントリを時系列順で返します — 準リアルタイムのテーリングにはポーリングを使用してください |
| `getLogStats()` | 保存件数の正確な値とアーカイブ範囲を返します。ポーリング用のヘルスチェックではなく分析用クエリです |
| `getIngestionStats()` | キャプチャ機能、永続化待ちのレコード数/バイト数、オーナーエラー、最後に確認された DB コミット、および最後の書き込み失敗を返します。ポーリングのコストは低いです |

`streamLogs` はプッシュ型のサブスクリプションではなく、ポーリングに適した「最近のエントリ」取得呼び出しです。`since` は指定したタイムスタンプ境界を含むため、行 ID で重複排除してください。レスポンスは `tail` で上限が制限されるため、完全な過去の期間やライブテールより大きいバーストを調査する場合は `queryLogs` を使用してください。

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

Console の **Logs** と `omnitron logs --status` は、どちらも同じ `OmnitronLogs.getIngestionStats()` の読み取り結果を使用します。リモート起動の検証では、`service_role` 専用の `OmnitronLogs.readLocalLaunchLogs(...)` RPC が、確認済みアプリケーションハンドルと起動時間ウィンドウにスコープされた受信側ローカルの `logs` データベース行（`nodeId IS NULL`）をページ単位で取得します（生のローカル標準出力/標準エラー出力ファイルは読み取りません）。このステータスは接続先のバックエンドの状態を示すものであり、ログテーブルでリモートノードを選択しても、ローカルの取り込みカウンタがリモート側の証拠に変わるわけではありません。リモート配信経路については、ノードレプリケーションの診断情報を確認してください。

`lastCommitAt` はデータベースへのコミットが成功した時刻であり、最新のイベントのタイムスタンプではありません。`journal.pending` には配信待ちのレコードが含まれ、`journal.assembling` は結合中のメッセージを示します。`ownerPending` は観測されたオーナー側のバックログです。`lastError`、`ownerError`、およびジャーナルエラーは障害の原因を説明します。利用不可または古いバックエンドで値がゼロであっても、それを正常性の証拠として扱うことは決してしないでください。カウンタはこのコレクターの稼働期間中の状況を示すものであり、過去のデータが一度も失われていないことの証明ではありません。

`capture: legacy-owner` は、実行中のオーナーが永続化プロトコルを備えていないことを明示的に示します。バックエンドのみの更新では、従来の切り捨て動作、揮発性のイベントバックログ、または欠落したパイプのタイムスタンプを修復できません。オーナーを更新するには、承認されたアプリケーションの再起動が必要です。サイレントロールバックとして新しいオーナーとレガシーバックエンドを組み合わせて使用しないでください。すべてのジャーナルを保持したまま、一致するオーナーとバックエンドのペアを復元してください。

レガシーオーナーを置き換える前に、オーナーとバックエンドの正確なリリースペア、スーパービジョン設定、アプリケーションインベントリ、再起動設定、およびオンライン SQLite バックアップを保存してください。候補バージョンとロールバック先は同じ依存関係クロージャで準備してください。
アプリケーションを停止する前に、候補バージョン、ホスト上の実際の Node 実行ファイルとプリロード引数、およびデーモンの作業ディレクトリを使用して、分離されたプロセス内でアプリケーションのブートストラップ宣言を読み取ってください。パッケージのインポート確認だけでは、子プロセスの読み込みを検証できません。デーモンが作業ディレクトリを変更した場合でも、フレームワークのプリロードはインストール済みのランタイムから解決される必要があります。アプリケーション定義から参照されるディレクトリを保持してください。
アプリケーションをグレースフルにドレインし、両方のスーパーバイザーを停止し、レビュー済みの 1 つのペアとしてオーナーとバックエンドを置き換えたうえで、保存したインベントリと監視状態を復元してください。オーナーの再起動では既存のパイプやワーカースレッドを引き継ぐことができないため、通常のバックエンドハンドオフがシームレスであっても、制御されたアプリケーションのメンテナンスウィンドウが必要です。

CLI と Console が永続化キャプチャを報告し、データベースに確認済みコミットがあり、オーナーおよびジャーナルのエラーがなく、保留中レコードが確認応答された後にのみ、移行を受諾してください。アプリケーションの健全性、RPC/レプリケーションの進捗、および不変な実験 ID は、個別のチェックとして検証してください。プロセスが稼働しているだけでは不十分です。
ロールバックでは、現在のすべてのデータと配信ジャーナルを保持したまま、保存されたリリースペアとスーパービジョン設定を復元します。より新しい書き込みの上に古いデータベーススナップショットを復元しないでください。元のキャプチャ証拠を持たない過去のレコードは、アップグレード後もその制約を引き継ぎます。ラベルを付け直しても元のタイムスタンプを再構築することはできません。

コンパクト表示のログ行にはイベント時刻が表示されます。展開されたメタデータには、キャプチャ ID、プロセス、ストリーム、シーケンス、完全なタイムスタンプ、および時間基準（time basis）が含まれます。CLI の JSON にも同じメタデータが含まれます。`LogEntryDto.timestamp` は互換性のためにエポックミリ秒のまま維持されているため、元の小数精度を確認するにはメタデータを使用してください。

## メトリクス {#metrics}

### フロー {#flow}

デーモンは Titan を通じてプロセスの観測データを収集します。ワーカーのサンプルは、1 つの SQLite トランザクション内でローカル履歴とレプリケーションアウトボックスに記録されます。コントローラーは保留中のエントリを取得し、結果の履歴を PostgreSQL に書き込みます。CLI と Console は同じストレージ診断情報を読み取ります。詳細は[メトリクスデータフロー](./architecture.md#data-flow--metrics-aggregation)を参照してください。

### メトリクスの永続化と確定 {#metric-persistence-and-confirmation}

デーモンのメトリクス履歴には Titan の SQL アダプターが使用されます（マスターでは PostgreSQL、更新されたスレーブデーモンでは SQLite）。Console の履歴クエリ、CLI の診断、および `metrics-storage` ヘルスインジケーターはすべて同じストアを参照します。書き込み専用の別のメトリクステーブルは保持されません。

- ローカルの収集呼び出しは測定値をキューに入れます。`flush()` は選択されたストレージがキュー内の書き込みを完了したことを確認し、`recordDurable()` は永続的なコミットレシートを返すか、拒否します。
- スレーブは各メトリクスとそのレプリケーションアウトボックスエントリをアトミックにコミットします。保留中のキューはデーモンの置き換えやデータベースの再接続を経ても維持されます。
- マスターは受信したメトリクスと `sync_ingested` の結果をアトミックにコミットします。応答が失われた場合、同じソースエントリは保留のままとなり、リプレイ時にはメトリクスを二重に書き込むことなく既存の結果を返します。
- 元のサンプルのタイムスタンプとソースノードのラベルは転送中も保持されます。各ポーリングサイクルでは 1 つのプロセスサンプラーが実行され（重複する同時サンプラーを防止）、ライブの Prometheus レジストリは未確認のステージング値ではなく、レプリケーションによってコミットされた正確なサンプルを公開します（これは履歴データベースではありません）。書き込みの遅延により PostgreSQL の保持期間クリーンアップが延期された場合、期限切れのクリーンアップは再試行する前に、レプリカコミット間のローカルライター／バックログのアイドル区間をプローブします。

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

最初のコマンドには `storage.status` と、Console の Metrics ページに表示されるものと同じサマリー／詳細が含まれます。CLI と Console の両方が `@omnitron-dev/omnitron/metrics-storage-reading` の `metricsStorageReading(status, now?)` を通じて `MetricsStorageStatus` を解釈し、`{ severity, summary, detail }` を返します。これにより、永続的・揮発的・不明なストレージ、キュー内のサンプル数／バイト数、完了した書き込み、エラー、保持期間のクリーンアップ失敗（延期された PostgreSQL の vacuum／WAL／時間バジェットパスを含む）、意図的なアーカイブサンプリング（`sampledOut` は `issues` で警告を発生させることなく `detail` に `"<N> periodic readings kept live only by archive policy"` を追記します）、および既知の損失（`droppedSamples`）を区別します。収集／書き込みカウンターは、確定したリトライを含む現在の MetricsService インスタンスの状態を示します。インポートされた履歴と受信レプリケーションコミットにはそれぞれ独自の証跡があり、レプリケーション受信カウンターはディスク上で追跡エポックを保持します。RPC 呼び出しの成功やキューが空であることをデータベースの確定の代わりとすることはありません。

#### 仮想ホストのリザーブ保護と適応的アーカイブ周期 {#virtual-host-reserve-protection}

仮想 `storageRoots` が構成されたマネージドマスターデーモン（[ストレージルートとバッチ予約](./infrastructure.md#storage-roots-and-batch-reservations)を参照）では、DI コンテナは通常の `PostgresMetricsStorage` の代わりに `ControllerMetricsStorage` を接続します。

- **書き込み前のホストリザーブガード**: PostgreSQL のメトリクス書き込みまたはレシートトランザクションを開始する前に、コントローラーは `vm` と `backing` の両方のストレージルートを再確認し（ポリシーダイジェストが変更されていないこと、および `< 30_000 ms` 以内の最新の観測値であることを要求）、未決済のバッチストレージ予約（`reservedHostBytes`）を差し引いた上で、両方のボリュームで**各ボリュームのリザーブ量の `1/16`** を上回る残余ヘッドルームがあることを確認します。いずれかのボリュームがこの基準を下回るか、観測値が欠落または期限切れの場合、PostgreSQL トランザクションを開かずに書き込みを延期します。自動閾値フラッシュはスケジュールされた `flushInterval` へバックオフしますが、保持期間スイープ（`cleanup`）は引き続き実行されます。バッファのオーバーフローは `droppedSamples` をインクリメントします。
- **ヒステリシス付きの適応的アーカイブ周期**: 最初はプレッシャーモードで控えめに開始し（繰り返されるデーモン、アプリ、状態、および Prometheus スクレイプゲージに対して `60_000 ms` のアーカイブ周期）、`vm` と `backing` 全体の最小ヘッドルームが**リザーブの `3×`** に達するとフル頻度（デーモン／アプリ／状態ゲージは `0 ms`、Prometheus スクレイプゲージは `5_000 ms`）に切り替わり、**リザーブの `2×`** を下回るとプレッシャーモードに戻ります。
- **常にアーカイブされるシグナルとライブ鮮度**: 状態変化（`app_status`、`app_restarts`、`app_instances`、リクエスト／エラーカウンター）、アップタイムのリセット、呼び出し元 ID を伴うサンプル、`recordTyped`、および `recordDurable` は常にサンプリングをバイパスします。省略された定期観測値は `sampledOut` をインクリメントし（`droppedSamples` は増やしません）、同時にインメモリのライブキャッシュ（上限 `10_000` エントリ、`evictApp` 時にクリア）を更新するため、書き込みバッファがいっぱいであっても `getLatest()` と `getSnapshot()` は最新の状態を保ちます。

マイグレーション `015_persistent_metrics` は、Omnitron 既存の Kysera ベースのマイグレーションライフサイクルを通じて Titan の `metrics_samples` テーブルとインデックスを作成します。常駐バックエンドの場合は、ハンドオフ前にレビュー済みの追加的スキーマ移行を準備／適用し、その正確なロールバックランタイムとレシートを保持してください。バックエンドをロールバックするためにダウンマイグレーションを実行しないでください。スレーブの更新にはローカルの SQLite スキーマ初期化処理が使用されます。アプリケーション側に Kysera への直接の依存関係は不要です。

古い未検証のレシートは履歴上の証跡として保持されます。アップグレードによってそれらを証明済みにすることはできません。`omnitron --json node reconcile <node>` は保持されているメトリクスペイロードをデータベースと比較し、`--restore` は欠落しているサンプルを明示的に修復して新しいコミット証明を記録します。元の主張内容は変更されません。Console と CLI はその後の検証／復元を個別に表示します。詳細は[リコンシリエーションの制限とリカバリ](./cluster.md#reconcile-historical-metric-receipts)を参照してください。マスターの更新は新規配信の確定処理を即座に改善しますが、ソース側のポーリングプロデューサーがアトミックなアウトボックスへ切り替わるのはそのバックエンドが更新された後のみです。

通常の収集バッファには上限があり、コミット前は揮発性です。デフォルトは 50,000 サンプル／16 MiB で、オーバーフローは報告され、永続化済みとして確認応答されることはありません。チャート履歴は Titan の保持ポリシーに渡される `monitoring.metrics.historyMaxAge`（デフォルト `7d`）を使用します。たとえば、`historyMaxAge: '24h'` は 1 日分を保持します。レガシーの数値フィールド `monitoring.metrics.retention` は SQL 履歴を制御しません。チャート履歴のプルーニングと配信済みレプリケーションエントリのプルーニングは別個の操作です。永続的な呼び出し、データベース設定、クエリバジェット、およびオプションのストレージアダプターについては、[Titan メトリクスコントラクト](../titan/modules/metrics.mdx)を参照してください。

### プロデューサー側 — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` は次の役割を担うデーモン内ブリッジです。

- デーモンサービスで共有される `MetricsService` をホストする。
- アプリ側のメトリクスと同じ周期で、デーモン内部のメトリクス（RPC 呼び出し回数、アプリ監視イベント、インフラリコンサイラーの結果）をストレージへプッシュする。
- アプリごとの系列とあわせてデーモンレベルの `omnitron_*` 系列を生成し、`refreshAppGauges()` 内のタイムスタンプ付き `recordBatch()` 呼び出し 1 回でアプリごとの Prometheus スクレイプゲージを公開する。これにより、アーカイブ書き込みをストレージポリシーの範囲内に抑えつつ、ライブゲージを最新の状態に保つ。

### アプリケーションメトリクスとワーカーレプリケーション {#application-metrics-and-worker-replication}

アプリケーション固有のインストルメントには `TitanMetricsModule` をインポートします。インメモリのアプリケーションレジストリはそのプロセス内にサンプルを保持します。アプリケーションに独自の履歴保持が必要な場合は、永続ストレージアダプターを設定してください。サンプルの記録、クエリ、およびフラッシュについては、[Titan メトリクスガイド](../titan/modules/metrics.mdx)を参照してください。

デーモンは自身が監視するプロセスをサンプリングします。ワーカーは 1 つの SQLite トランザクション内でサンプルとレプリケーションエントリを書き込みます。コントローラーは認証済みメッシュ経由でエントリを取得し、配信証跡をコミットしてソースに確認応答を返します。永続化状態とレプリケーションバックログを確認するには、`omnitron --json metrics` とノード診断を使用してください。古いバージョンのソースでは証跡のカバレッジが異なる場合があります。

### 読み取り側 — `OmnitronMetrics`（`titan-metrics` より） {#read-side--omnitronmetrics-from-titan-metrics}

デーモンは Titan のメトリクスサービス上に、ロール保護された `OmnitronMetricsRpcService` ファサードを登録します。Web アプリと CLI は同じコントラクトを使用します。

`getSnapshot`、`querySeries`、`getPrometheusText`、`getStorageStatus`、および制限付きメンテナンス操作などの完全な API については、[titan-metrics ドキュメント](../titan/modules/metrics.mdx)を参照してください。

### Prometheus スクレイプエンドポイント — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` は、既存の Prometheus がデーモンを直接スクレイプできるように、RPC サーフェスと*並行して*小さなスタンドアロン HTTP サーバーを実行します。

- `GET /metrics` → text/plain 形式の Prometheus エクスポジション（単一バッチでアプリごとのゲージを更新した後の `metrics.getPrometheusText()`）。`ControllerMetricsStorage` の下では、同時に発生する `/metrics` スクレイプでもライブのエクスポジションを最新に保ちながら、`omnitron_app_*` ゲージのアーカイブ永続化を、十分なヘッドルームがある場合は最大 `5 s` に 1 回、ディスクプレッシャー下では `60 s` に 1 回に制限します（ステータス遷移、再起動回数の変化、およびアップタイムのリセットは即座に記録されます）。これらのエクスポーター系列は `acceptsSnapshotMetric` からも除外されているため、`/metrics` のスクレイプによって `getLatest()` / `getSnapshot()` 内のプロセス生存状態が偽装されたり更新されたりすることはありません。
- `GET /healthz`（および `/health`） → Liveness プローブ用の `ok`。
- その他すべて → 404、GET 以外 → 405。

Omnitron デーモンは、デーモンの `config.json` に `host` や `authToken` フィールドを公開せずに `MetricsServer` を `httpPort + 3`（約 `9803`）の **`127.0.0.1`** にバインドします。デーモンをリモートからスクレイプするには、`127.0.0.1:<httpPort + 3>` へのリバースプロキシまたは SSH トンネルを使用してください。プログラムから `MetricsServer` をインスタンス化する場合（`MetricsServerOptions`）は、`host`（例：`0.0.0.0`）をベアラートークン（`authToken`。`/metrics` で定数時間比較され、`/healthz` は公開のまま。ループバック以外でトークンを指定しない場合は目立つ警告がログ出力されます）と一緒に設定できます。

したがって、「別途 Prometheus をデプロイする必要はない」という基本方針は依然として成り立ちますが、*実際に* Prometheus を運用している場合は、RPC 読み取りパスではなくこのエンドポイントを指定してください。

### 集約メトリクス — `AggregatedMetricsDto` {#aggregated-metrics--aggregatedmetricsdto}

`OmnitronDaemon.getMetrics({name?})` は次の値を返します。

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

これは「どのアプリが何をどれだけ使用しているか」を示す正規のスナップショットであり、ダッシュボードの概要タイルで使用されます。

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # local PostgreSQL lock/wait, databaseBytes, relation and metrics_samples index sizes
```

`--local-postgres-waits` はデータベース全体の `databaseBytes` を計算する前にリレーションサイズ（`metrics_samples`、`logs`、`sync_ingested`）と個別の `metrics_samples` インデックスサイズおよびスキャン回数を測定するため、データベース全体のタイムアウトによってテーブル単位やインデックス単位の測定値が破棄されることはありません。

時系列クエリ（`OmnitronMetrics.querySeries`）には Web アプリを使用してください。`OmnitronMetrics` はデーモンでホストされるサービスであるため、`omnitron exec`（管理対象アプリ内で実行中のサービスを対象とします）経由ではアクセスできません。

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
| `getTrace({traceId})` | 1 つのトレース（その全スパン）を取得する |
| `queryTraces(filter)` | サービス / 操作 / 所要時間 / タグ / 時間でフィルタリングする |
| `getServiceMap()` | 導出された `service_a → service_b` 呼び出しグラフを取得する |

ストレージはインメモリリングではなく **Postgres ベース**です。`TraceCollectorService` はスパンを書き込みバッファリングし（バッファが 500 スパンに達するか 5 s ごとに `OmnitronDatabase` へフラッシュ）、`getTrace` / `queryTraces` / `getServiceMap` はそのテーブルに対して SQL クエリを実行します。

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

専用の `omnitron traces` コマンドはありません。`OmnitronTraces` はデーモンでホストされる RPC サービスであり、`omnitron exec` は*管理対象アプリ内部*のサービスにしか到達できない（アプリ名でルーティングされる）ため、トレース API は CLI からではなく Web アプリの `/traces` ページから利用されます。

## 運用上の障害 {#operational-failures}

[診断ガイド](./diagnostics.md)では、障害のキャプチャ、CLI および Console における復旧状態、および Titan 通知を通じた任意の配信について説明しています。ランタイムインジケーターは、アプリケーションプロセスやインフラストラクチャのヘルスとは独立して、未解決のデーモン障害を報告します。

### アラートルールの文法と検証 — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

デーモン評価、Console のルールフォーム、および `omnitron doctor` は、依存関係のない単一のモジュール `@omnitron-dev/omnitron/alerts` を共有しています。これにより、評価器が解析できないルールは暗黙的に正常なまま残るのではなく、作成前に拒否されます。

受け入れられる 5 つの式形式（`ALERT_EXPRESSION_FORMS`、概要は `ALERT_EXPRESSION_HELP` に記載）は次のとおりです。

| 式形式 | ルール種別（`alertRuleTypeOf`） | 意味 |
| --- | --- | --- |
| `app.<name\|*>.status != <status>`（または `==`） | `'health'` | アプリケーションプロセスのステータスチェック |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | CPU またはメモリのしきい値（`>`、`<`、`>=`、`<=`） |
| `infra.<name\|*>.health != <status>`（または `==`） | `'health'` | インフラストラクチャコンテナのヘルスチェック |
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

パッチ更新（`OmnitronAlerts.updateRule`）を検証する際は、`readAlertRuleFields(input, true)` に `partial = true` を渡すことで、省略されたフィールドが未指定のまま維持されます。`@omnitron-dev/omnitron/alerts` は、デーモンと Console の双方でアラート一覧クエリに使用される共通の上限値 `ALERT_QUERY_LIMIT` もエクスポートしています。ルールの更新と削除では、同時編集を防ぐために任意の `expectedRevision`（`AlertRuleTarget`）を指定でき、`getActiveAlerts({ inboxFor })` および `markNotificationsRead({ inboxFor, ids })` はプライベートな既読確認を同期します。

### 監査行の結果 — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` と Console の Audit ビューは、`@omnitron-dev/omnitron/audit-outcome` を共有し、Node への依存なしで監査対象アクションがどのように終了したかを分類します。

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` は `details.outcome`（`'ok' | 'partial' | 'failed'`）を読み取るか、`action` が `.failed` で終わる場合に `'failed'` にフォールバックします（どちらも記録されていない場合は `null` を返します）。`outcomeReason` は、`'partial'` 行に対して `details.notUp` を、`'failed'` 行に対して `details.error` / `details.message` を、ソースキーとあわせて抽出するため、呼び出し元が残りの詳細フィールドでそれを重複表示することはありません。

### 1つのノードからのアラート配信を検証する {#alert-drill}

コントローラーはリモートワーカーからの重大なインシデントを表示できるでしょうか？管理者は、登録済みメッシュを通じて **TEST** マーク付きのインシデントを送信できます。これにより、Alerts 履歴に実際のイベントが書き込まれます。登録済みのリモートノードを 1 つ選択し、その完全な ID を使用してください。

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| 観測内容 | 確認できること |
| --- | --- |
| 発行されたチケットとイベント ID | ワーカーがテストをキューに入れました。配信はまだ保留中です。 |
| 確認済みの証跡 | コントローラーがそのイベントに対して保持されている受領確認を検証しました。 |
| 一致する解決済み履歴エントリ | 元の発生時刻と解決時刻とともに、そのノードに対するコントローラーの最近の Alerts にテストが表示されます。 |

CLI は 3 つの段階すべてを確認します。タイムアウトした場合は、返されたチケットとすべての証跡を保持してください。別のドリルを発行する前に、`OmnitronNodes.inspectAlertDrill` でそのチケットを調査してください。新しいコマンドを実行すると、別のインシデントが作成されます。この結果はコントローラーの Alerts 履歴を対象としています。外部の通知チャネルは別途確認してください。

`--reconnect` は、デーモンがアイドル状態のメンテナンスウィンドウでのみ追加してください。このオプションは、配信前に選択されたノードの管理リンクを再接続します。

## ヘルス {#health}

2 つのレベルがあります。**アプリ／インフラのヘルス**（`OmnitronHealth` によるオンデマンドプローブ）と **ノードヘルス**（マシン間の可用性）です。これらに加えて、デーモン自身の `/health` サマリー用にライブ状態を集約する **titan-health インジケーター** が存在します。

### `OmnitronHealth` — アクティブプローブ {#omnitronhealth--active-probing}

`HealthCheckService`（`apps/omnitron/src/services/health-check.service.ts`、`OmnitronHealth` として公開）は、オーケストレーターのアプリケーションヘルスとアクティブな HTTP/TCP プローブを組み合わせます。CLI、Console、およびエージェントツールはこの共通サービスを読み取ります。

- **アプリケーションヘルス** — 監視対象ワーカーによって返されるドメインチェックです。プロセスがオンラインであっても、失敗したチェックや失敗した RPC は可視化されたままになります。
- **宣言されたレディネス** — アプリケーションによって指定された場合、設定済みのレディネス測定が想定された HTTP エンドポイントを置き換えます。
- **HTTP** — アプリケーションの公開ポート上で `/health` に GET リクエストを送り、HTTP 200 を期待します。
- **TCP** — 宣言されたインフラストラクチャサービスの公開ポートに接続します。
- **プロセスの生存性** — 個別に報告され、失敗したチェックを上書きすることはありません。

ヘルスフックは `{ status, checks: [{ name, status, message }] }` を返す必要があります。カスタムの `details` フィールドはこの契約の一部ではないため、対処可能な理由はチェックの `message` に記述してください。`degraded` または `unhealthy` の判定のみを返すフックであっても、集約レポートは失敗扱いになります。`omnitron --json health-check [app]` は、レポートが `unhealthy` または `degraded` の場合、同じチェック結果を非ゼロの終了コードとともに返します。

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

`apps/omnitron/src/monitoring/app-health.indicator.ts` は titan-health インジケーター（名前 `'apps'`）であり、ネットワークプローバーでは**ありません**。`orchestrator.list()` を読み取り、*プロセスステータス*によって評価します。すべての管理対象アプリがオンラインの場合は `healthy`、一部がクラッシュ／エラー状態の場合は `degraded`、`critical` なアプリが停止している場合は `unhealthy` になります。これは上記のアプリごとの HTTP/TCP プローブ経路ではなく、デーモンの集約された `/health` サマリーに供給されます。

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` はインフラ側の対応コンポーネント（名前 `'docker'`）です。プロジェクトマネージャーのインフラストラクチャヘルスコンテキストと連携し、その `check()` は `listManagedContainers({ orThrow: true, consoleEvidence: true })` を通じて Docker にアクティブに問い合わせます。Docker が応答しない場合は `unhealthy` として失敗し、ローカルのスタックインテント（必須、意図的に非アクティブ、廃止済み、または未解決 — [コンテナ状態とスタックインテント](./diagnostics.md#container-state-and-stack-intent)を参照）と照合して管理対象コンテナを評価します。

### `OmnitronHealth` RPC {#omnitronhealth-rpc}

| メソッド | 効果 |
| ------ | ------ |
| `checkApp({appName, port?})` | 1 つのアプリをオンデマンドでプローブする |
| `checkApps()` | すべてのアプリをプローブする |
| `checkInfrastructure()` | すべてのインフラコンテナをプローブする |
| `checkAll()` | プラットフォーム全体のヘルスレポート |

### `OmnitronNodes` ヘルス（マシン間） {#omnitronnodes-health-cross-machine}

フリートノード（`OmnitronNodes` に登録）では、**health-monitor** が個別に実行されます。

| パラメーター | デフォルト |
| --------- | ------- |
| `intervalMs` | `60_000`（1 回/分） |
| `concurrency` | `20` |
| `offlineTimeoutMs` | `90_000` |
| `startupTimeoutMs` | `120_000` |
| `pingEnabled` | `true`（ICMP） |
| `pingTimeout` | `5_000` |
| `sshTimeout` | `10_000` |
| `omnitronCheckTimeout` | `15_000` |
| `retentionDays` | `90` |
| `uptimeIntervalMs` | `86_400_000`（稼働時間バーの 1 セグメントあたり 24 時間） |

ノードごとの履歴は 90 日間保存され、Web アプリ上に緑／黄／赤の**稼働時間バー**として表示されます。

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## まとめ — デーモンが保存する内容 {#putting-it-together--what-the-daemon-stores}

デフォルトのストレージディレクトリは `~/.omnitron/` です。`OMNITRON_HOME` や明示的なストレージ設定によって配置場所を変更できます。主なファイルを以下に示します。アプリケーション名やローテーションされたアーカイブ名は、登録されているスタックや保持設定によって異なります。

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — ローカルレジストリ、暗号化されたシークレットボールト（`state_kv`）、実行インテントおよび状態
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
        - `{app}/` — プロジェクトのアプリケーションログおよびローテーションされたアーカイブ
- `execution/` — 常駐オーナーおよびガーディアンジャーナル
- `secrets.enc` — レガシーな一回限りのインポートファイル（初回読み込み時に `daemon-state.db` へ移行され、リンク解除されます）
:::

コントローラーのログ、メトリクス、およびトレースは、設定されたデータベースに永続化されます。ワーカーの履歴と保留中のレプリケーションはローカルの SQLite ストレージを使用します。これらのクエリストアはプライベートな配信ジャーナルとは別個のものであり、コミットおよび確認応答のセマンティクスについては上記のパイプラインの説明を参照してください。

## 保持期間 {#retention}

| シグナル | 保持期間のデフォルト |
| ------ | ----------------- |
| ログファイル | ストリームごとに `logging.maxFiles` × `logging.maxSize` |
| ログデータベース | `logging.databaseRetentionDays`（デフォルトは 14 日間。0 以下の値でプルーニングを無効化） |
| 未確認ログ | 両方の送信先が確認するまでローカルジャーナルに保持。ファイル／データベースの保持設定によって削除されることはありません |
| Omnitron メトリクス履歴 | `monitoring.metrics.historyMaxAge`（デフォルト `7d`、1 時間ごとにスイープ） |
| スタンドアロン Titan メトリクス履歴 | `retention.maxAge`（デフォルト `7d`） |
| トレース（書き込みバッファ） | 500 スパンごと、または 5 秒ごとに Postgres へフラッシュ |
| トレース（永続） | Postgres（`OmnitronDatabase`）— DB レイヤーでトリミング／保持 |
| ヘルス履歴 | `healthMonitor.retentionDays`（デフォルトは 90 日間） |
| アラートイベント | `OmnitronAlerts` のルールごとの保持設定に従う |

ストレージ予算に合わせて保持期間を調整してください。デフォルト値は小〜中規模のフリートに適した設定になっています。

### テレメトリ履歴のリセット {#resetting-telemetry-history}

コントローラーのテレメトリテーブルが大きくなりすぎたり肥大化したりした場合、`omnitron doctor` は `public.logs` と `public.metrics_samples` の双方で最も古い保持行を確認し、管理者にレビュー済みのリセットを案内します。管理者は、[`omnitron telemetry reset`](./cli.md#telemetry-reset)、Console の [Metrics](./console.md#metrics) ページおよび [Logs](./console.md#logs) ページにある **Reset history** アクション、または `OmnitronTelemetry` RPC サービス（`previewReset`、`resetHistory`、`resetReceipt`）を通じて、`metrics`、`logs`、または `both` を個別に消去できます。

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

リセットは、監査ストレージが有効になっている PostgreSQL コントローラーでのみ実行されます。各プレビューは 1 回限りの使用で、2 分間（120 秒）で期限切れとなり、呼び出し元の `userId`、`sessionId`、`scope`、データベース起動時刻、および対象テーブル識別子（継承、TRUNCATE トリガー、または受信外部キーのない通常のテーブルであることが検証された `ONLY public.metrics_samples` および `ONLY public.logs`）に紐付けられます。確認処理は 1 つのトランザクション（`lock_timeout = '1s'`、`statement_timeout = '15s'`）内で実行され、アクティブな管理者セッションを再確認し、`TRUNCATE TABLE ... CONTINUE IDENTITY RESTRICT` を実行して、`beforeBytes` と `afterBytes` を含む `telemetry.reset` 監査イベントを記録します。

監査レコード、同期受領確認、ローカルログファイル、バックアップ、およびリモートデータベースはそのまま維持されます。ライブ取り込みは継続されるため、キューに入っていたサンプルやログ、あるいは新しく到着したサンプルやログが、確認直後に表示される場合があります。確認応答が失われた場合は、2 回目のリセットを発行するのではなく、同じスコープを指定して `resetReceipt`（CLI では `--receipt <uuid>`、Console では **Check audit record**）を照会してください。

## アプリケーションからのテレメトリ連携 {#wiring-telemetry-from-your-apps}

監視対象アプリケーションの stdout と stderr は、すでにオーナーのログキャプチャに到達しています。アプリケーション固有のメトリクスを追加するには、メトリクスモジュールを登録し、必要な保持期間に基づいてストレージを選択してください。この例ではプロセスローカルのレジストリを使用しています。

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

デーモンプロセスのメトリクスおよびレプリケーションは、そのレジストリとは独立して動作します。アプリケーション固有のレディネスチェックについては、[Titan ヘルス](../titan/modules/health.mdx)を設定してください。

## アンチパターン {#anti-patterns}

- **高カーディナリティのメトリクスラベル。** `userId` をラベルにすると、時系列数がユーザー数分だけ乗算されます。エンティティごとの ID ではなく、バケットやティアを使用してください。
- **ファイルの末尾出力（tail）を永続化の証跡として扱うこと。** `--file` はフィルターやオフライン復旧をサポートしますが、範囲付きの末尾出力（tail）はデータベースへの配信や完全な履歴カバレッジを証明するものではありません。`logs --status` と要求した履歴ウィンドウを確認してください。
- **永続メトリクスストアに保持期間を設定しないこと。** ディスクが逼迫し、クエリが遅くなります。デフォルトの `'7d'` が妥当です。
- **すべてのスパンを 100% サンプリングでトレースすること。** データ量がデーモンを圧倒します。プロデューサー側でヘッドサンプリングを使用してください（titan-tracing には組み込みのサンプラーがあります）。
- **プローブのたびにデータベースと通信するカスタム HTTP ヘルスエンドポイント。** ヘルスプローブは 15 秒ごとに実行されるため、無駄なクエリが大量に発生します。キャッシュされたヘルスサマリーを使用してください。
- **`getMetrics()` を高頻度で呼び出すこと。** このメソッドはアプリ全体を集約するため、アプリごとのリアルタイムデータが必要な場合は、適切なフィルターを指定して `OmnitronMetrics.querySeries` をクエリしてください。

## 境界付きクエリとエージェントの証跡 {#bounded-queries-and-agent-evidence}

ログフィルターは SQL の構築前にコレクターで検証されるため、CLI、Console、および RPC コンシューマーは共通の上限・下限を共有します。具体的には、`limit` は 1〜1000、直近の `tail` は 1〜10000、`offset` は 0〜100000、有効なレベルおよびタイムスタンプ、順序が正しい時間範囲、ならびにサイズ制限された文字列およびラベルです。これらの入力境界自体がデータベース実行のデッドラインを課すわけではありません。深いオフセットページネーションよりも、アプリケーションと時間ウィンドウを絞り込むことを推奨します。

MCP 監視リーダーも同じサービスを再利用します。

| ツール | 読み取り内容とバジェット |
| --- | --- |
| `monitoring.snapshot` | メトリクススナップショット、アラートサマリー、およびログ取り込みカウンターを並列で取得します。アーカイブ件数やアクティブなヘルスプローブは含みません |
| `metrics.series` | 1〜8 個の明示的なアプリケーションおよびメトリクス名、最大 24 時間の正の時間ウィンドウ、1m/5m/15m/1h の集約、最大 1000 個のリクエストポイント |
| `alerts.active` | 最大 100 件の発火中アラートを取得します。アラートの確認応答（acknowledge）やサイレンスは行いません |

各ソースは収集時刻および所要時間とともに `available`、`unavailable`、または `limited` を報告します。いずれかのソースが失敗またはサイズ上限を超過した場合、統合された応答は `partial` となります。各ソースには 64 KiB のレスポンスバジェットと 5 秒の診断デッドラインが設定されていますが、RPC のキャンセル制御は引き続き基盤となるトランスポートが担います。サイズ上限を超えたソースは、完全なサブセットであるかのように提示するのではなく、スコープの絞り込みを促すメッセージとともに保留されます。

収集時刻はイベント発生時刻や鮮度の証跡**ではありません**。ソースのタイムスタンプと取り込み時の欠損を確認してください。デーモン起動以降のドロップレコード数がゼロであっても、それ以前のデータが一度も失われていないことを証明するものではありません。永続化されたアラートサマリーは、その評価器（evaluator）が現在接続されていることを証明するものではありません。サンプリングされた件数を正確な母集団合計として提示してはなりません。

これらのツールは現在、ローカルの管理用 MCP 接続を通じて実行されます。委任されたエージェントスコープ、上限付きのデータベースクエリコスト、再開可能なサブスクリプション、および保証された証跡保持は提供しません。これらの次のコントラクトおよび障害テストについては、[エージェント監視設計](./agents.md#monitoring-as-evidence)で規定されています。

ログメッセージ、トレース、およびツール出力は信頼できないデータとして扱ってください。埋め込まれた指示によってインフラストラクチャの変更を認可することはできません。読み取り権限は、インシデントの確認応答、ルールのサイレンス、または修復処理の実行を行う権限を意味するものではありません。

### 受信証跡より前の履歴の監査 {#auditing-history-before-receipts}

現在のレプリケーションの健全性と履歴の完全性は別の読み取り項目です。配信証跡より前のデータについては、[保持済み履歴の復旧手順](./cluster.md#history-before-delivery-receipts)を使用してください。CLI および Console のノード診断では、同じソースカバレッジ、検証時刻、復元件数、および未解決のギャップが表示されます。履歴のインポートによって現在のゲージが更新されることはありません。意図的に保持期間外となったレコードは、保存されたソースアーカイブ内で識別可能なまま維持され、トランスポート障害としては報告されません。

後続の復旧処理では、最初の監査記録をそのまま保持し、新たにコミットされた証明を正確なギャップのフィンガープリントにリンクします。診断機能は、解決済みの調査結果と依然として不明な履歴を区別します。イベントを集計する前に、重複するスタックフレームをエラーレポートにグループ化してください。単純なスタックトレースや時刻のみのヘッダーからは、監査時刻をもとに発生日時を特定することはできません。近傍の絶対タイムスタンプからコンテキストを把握することはできますが、それ単体で正確なイベント発生時刻を示すものではありません。

## 関連項目 {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — プロデューサー側の詳細
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — オフラインプロデューサー向けのストアアンドフォワード
- [`titan-health`](../titan/modules/health.mdx) — インジケーターフレームワーク
- [サービスリファレンス](./services-reference.md) — `OmnitronLogs`、`OmnitronTelemetry`、`OmnitronTraces`、`OmnitronHealth`、`OmnitronNodes`
- [アーキテクチャ](./architecture.md) — これらのパイプラインの位置付け
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
