---
sidebar_position: 10
id: "ja/omnitron/observability"
slug: "/ja/docs/omnitron/observability"
title: "オブザーバビリティ"
description: "ログ、メトリクス、トレース、ヘルスシグナルが Omnitron 内をどのように流れるかを解説します。"
locale: "ja"
canonicalId: "omnitron/observability"
canonicalSha256: "607bba01059dd0bb"
---

# オブザーバビリティ {#observability}

監視対象のアプリケーションは、Titan および Omnitron を通じてログ、メトリクス、トレース、ヘルスシグナルを出力できます。利用可能なシグナルは、アプリケーションのモジュール、計装（インストルメンテーション）、および設定されたストレージに依存します。デーモンが稼働しているからといって、完全な計装が行われているとは限りません。ベースライン構成では、Prometheus、Loki、Tempo を別途デプロイする必要はありません。

このページでは、これらのパイプラインをエンドツーエンドで説明します。問題が発生した際に、どの設定を調整し、どのストレージを確認すればよいかを把握できるようにすることが目的です。

`apps/omnitron/src/{observability,monitoring,services}/` に対して検証済みです。

## 4つのパイプライン {#the-four-pipelines}

| シグナル | オーナー | ストレージ | 公開方法 |
| ------ | ----- | ------- | -------- |
| **ログ** | Titan PM キャプチャ + `LogManager` + `LogCollectorService` | プライベート SQLite 配信ジャーナル、アプリごとのファイル、PostgreSQL/SQLite `logs` | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **メトリクス** | `MetricsBridge`、Titan ストレージ、`OmnitronSync` | コントローラー上の PostgreSQL、ワーカー上の SQLite 履歴およびアウトボックス | CLI と Console が `OmnitronMetrics` を照会 |
| **トレース** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`)、書き込みバッファリングあり | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **ヘルス** | `OmnitronHealth` (アプリ/インフラプローブ) + `OmnitronNodes` ヘルスモニター (フリート) | state-store / ノード履歴内のローリングウィンドウ | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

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

Titan PM は、プールによって置き換えられるワーカーを含め、レディ状態になる前に出力キャプチャを組み込みます。1つの UTF-8 リーダーが、スポーンから EOF まで各パイプを処理します。初期化に失敗した場合でも、出力がストレージに到達する前段階として `WorkerHandle` が存在している必要はありません。異なるプロセスインスタンスからの stdout と stderr は個別に組み立てられます。同じ正規レコードがファイル、データベース、およびレプリケーションへ供給されます。

ローカル配信ファイルは、設定された Omnitron ストレージディレクトリ配下の `data/application-logs.sqlite` および `data/backend-logs.sqlite` です。これらは `synchronous=FULL` およびプライベートなパーミッションを持つ SQLite WAL を使用します。保留中のメッセージおよび確定済みレコードは、プロセスの置き換え後も保持されます。未確認（unacknowledged）のログに対して古い順の削除（eviction）は適用されません。リカバリ時は、PID だけでなく、ライターのホスト起動情報およびプロセス起動アイデンティティを確認します。未完了レコードを定期的に再チェックするため、ハンドオフ後に前のバックエンドが停止した場合でも、次の再起動までレコードが取り残されることはありません。元のライターの生存期間を検証できない場合、それらのバイト列は明示的な診断情報付きで保留状態のまま維持され、ライターがまだ組み立て中の可能性がある間は確定されません。macOS では、すべてのプロセスリーダーがブートセッション UUID と UTC で明示的に取得された生成タイムスタンプ（birth timestamp）を使用します。レガシータイムスタンプにはタイムゾーンが保持されていなかったため、表示形式の変更やレガシー/UTC アイデンティティの混在は、ライターが終了したことの証明にはなりません。未完了のバイト列は、ネイティブプロセスとしての終了、またはホストの再起動が検証されるまで保留のままとなります。キャプチャがジャーナルに書き込めない場合、パイプは一時停止され、同じフレームが再試行されます。ストレージの空き容量を監視してください。バックプレッシャーにより、満杯のパイプへ書き込みを続けるアプリケーションが最終的にブロックされる可能性があります。

データベース応答は、それを囲むトランザクションがコミットされた後にのみ確認応答（acknowledge）されます。PostgreSQL での確定には、`synchronous_commit=on`、`fsync=on`、`full_page_writes=on`、およびログ有効化済み（logged）の `logs` テーブルが必要です。永続化 SQLite には、`FULL`/`EXTRA` を指定した WAL、または `EXTRA` を指定したディスクロールバックジャーナルが必要です。スレーブのローカル行とレプリケーションアウトボックスは1つのトランザクションを共有します。リトライ時も元の ID は維持され、既存 ID の下に競合する内容がある場合は保持・報告され、上書きされることはありません。

データベースおよびアウトボックスの障害には、空のメッセージを持つ `AggregateError` の背後の接続障害を含め、Titan の境界付き診断フォーマッターが使用されます。一般的な認証情報形式はマスク（redact）されます。確定に失敗すると現在のドレインは拒否され、同じレコードが後のリトライのために保持されます。オーナーの確認応答中やシャットダウン中に即座にループすることはありません。CLI のインジェストステータスと Console は同じ読み取りデータを使用し、インジェスト障害、ローカルジャーナル障害、オーナージャーナル障害を個別に表示します。古いバックエンドから報告された空のエラーも引き続き障害として扱われ、詳細が利用できない旨の明示的な通知が付与されます。

ファイルプロジェクションには独自の確認応答があります。追記する前に、ジャーナルはファイルアイデンティティと元のオフセットを記録します。クラッシュ後、一致する完全なバイト列は1回のみ受け入れられ、部分的な追記であることが証明された箇所はそのオフセットからリプレイされます。無関係なバイト列や置き換えられたバイト列は診断情報を発生させ、そのまま維持されます。ローテーションと圧縮は追記と直列化されます。ファイル保持ポリシーは `maxSize`/`maxFiles` に従って確認応答済みの過去アーカイブを削除することがありますが、保留中の配信レコードを削除することはありません。

### 時刻と複数行メッセージ {#time-and-multiline-messages}

- 構造化メッセージは、提供されたタイムスタンプを保持します。PostgreSQL はマイクロ秒単位で保存し、元のタイムスタンプもキャプチャメタデータ内に保持されます。順序付けのために小数秒が捏造されることはありません。キャプチャ順序と安定した ID は、イベント時刻とは独立しています。
- 非構造化メッセージには、親プロセスがパイプから最初に読み取った時刻が付与されます。これはキャプチャ時刻であり、子プロセスがテキストを生成した時刻の証明ではありません。レコード詳細では、`reported`、`captured`、`inferred`、またはレガシーの `observed` 時刻が識別されます。
- JSON 行は明示的な境界を定義します。インデントされた継続行および連続した非構造化 stderr は、次の構造化境界または 100 ms のアイドル時間まで、プロセスおよびストリームごとに組み立てられます。任意のプレーンテキスト出力には汎用的なメッセージ境界プロトコルが存在しないため、アプリケーション定義の正確な境界を得るには改行区切りの構造化 JSON を使用してください。
- 保留中の複数行レコードは、受け入れ済みとみなされる前にジャーナルへ記録されます。オーナーが中断された場合でも、それらのバイト列はリカバリ可能です。256 KiB を超える物理行はリンクされたフラグメントを使用し、過大な複数行レコードは継続参照を保持します。フラグメント境界は明示的なメタデータであり、テキストが破棄されることはありません。
- 時刻のみの整形済みヘッダーには日付の推論が必要です。日付のない過去の出力は不確かなまま維持され、この実装が古いファイルに対して遡及的にタイムスタンプを作り出すことはありません。

### ファイルと起動時の障害 {#files-and-startup-failures}

スタンドアロンアプリは `logs/{app}/app.log` に書き込み、プロジェクトアプリは `projects/{project}/{stack}/logs/{app}/app.log` に書き込みます。error および fatal レコードは `error.log` にも書き込まれます。JSON ファイルには `_omnitron` キャプチャメタデータが含まれます。デーモンは `logs/omnitron.log` に書き込みます。デフォルト値は引き続き `level: info`、`maxSize: 50mb`、`maxFiles: 10`、`compress: true` であり、アプリごとの上書きには `observability.logging` を使用します。

ネイティブのエントリーガードは、Titan が利用可能になる前のインポートおよび初期化をカバーします。これらは UTC 時刻、ID、コンポーネント、スタックを含む1つの構造化障害を同期的に stderr へ報告し、`$OMNITRON_HOME/data/startup-failures` 配下にプライベートなソースファイルを保持します。次に正常に起動したバックエンドは、アトミックなインポートチェックポイントを用いて耐久性のあるジャーナル経由でそれらのファイルをインポートします。起動を繰り返しても行は重複しません。これらのソースファイルは証跡として保持してください。ストレージ障害が発生した場合でも、stderr が利用可能な最終出力先として残る場合があります。

インメモリの tail は、上限付きの利便性ビューです。データベース履歴、耐久性のある保留中配信、およびローテーションされたファイルはそれぞれ異なる保持期間と可用性を持っており、ライブウィンドウがいっぱいであっても、他のレコードが存在しないことの証明にはなりません。

`LogManager.dispose()` 実行中のファイルプロジェクションにはデフォルトで 5 秒の予算があり、`LogManagerConfig.shutdownProjectionTimeoutMs` で設定できます。処理中のレコードはジャーナルが閉じる前に完了し、予算を超過すると次のレコードは先送りされます。これはバックログのドレイン時間に上限を設けるものであり、OS の I/O 呼び出しのスタックを防ぐものではありません。先送りされたレコードおよび追記インテントは SQLite に残り、次回の起動後に同じ ID とオフセットでリプレイされます。同時に dispose を呼び出した側は、同じ完了を待機します。これにより、大量の派生ファイルバックログによってオーナーのシャットダウン完了通知が無期限に引き止められるのを防ぎつつ、未書き込みのレコードを破棄したり確認応答済みにしたりすることはありません。dispose 外での明示的な `flush()` は、引き続きファイルプロジェクションを待機します。

### オーナーおよびスーパーバイザーのジャーナル {#owner-and-supervisor-journals}

常駐実行オーナーは、バックエンドが置き換えられた場合でもワーカープールを所有します。
その構造化された stdout には、ワーカーの置き換え理由（`max_lifetime`、
`request_count`、`memory_limit`、`memory_warning`）やプロセス終了が含まれます。
stderr のみを保持すると、JSON ロガーが出力するエラーを含め、これらのイベントが失われます。

生成された launchd ジョブは stdout と stderr の両方を保持します。常駐モードでは、
オーナーは `$OMNITRON_HOME/execution/owner-service.log` に、バックエンドガーディアンは
`$OMNITRON_HOME/execution/supervisor.log` に書き込みます（上書き設定されている場合は、
構成された execution ディレクトリ配下になります）。プログラムによるユニットのレンダリングでは
個別の `stdoutLog` を設定できますが、それ以外の場合は両方のストリームが `stderrLog` を共有します。
破棄されるパス、相対パス、および制御文字を含むパスは拒否されます。生成された systemd ユニットは、
両方のストリームを明示的にジャーナルへルーティングします。

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

これらのネイティブなスーパーバイザージャーナルは、アプリケーションログアーカイブおよび
その保持ポリシーとは別個に管理されます。ホストのジャーナル保持設定やファイルローテーションを
これらに適用してください。インストール済みのユニットを編集しても、実行中プロセスのファイル
ディスクリプタは再接続されません。新旧の定義を確認し、元のランタイムおよびプライベート構成を
保持したうえで、制御されたオーナーの再起動をスケジュールしてください。これによりオーナー配下の
アプリケーションが再起動されます。バックエンドのみのハンドオフでは、オーナーのロギングは変更されません。
古いユニットによってすでに破棄されたレコードを再構築することはできません。

### `OmnitronLogs` RPC {#omnitronlogs-rpc}

| メソッド | 効果 |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | エントリをフィルタリングして返します（注：全文検索フィルタは `grep` ではなく `search` です。`limit`/`offset` でページネーションを行います） |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | 末尾の `tail` 件（デフォルト 100）のエントリを時系列順で返します — ほぼリアルタイムのテイリングのためにポーリングして使用します |
| `getLogStats()` | 正確な保存件数とアーカイブ範囲を取得します。ポーリング用のヘルスチェックではなく分析用クエリです |
| `getIngestionStats()` | キャプチャ機能、永続保留中のレコード数／バイト数、オーナーエラー、最後に確認された DB コミット、最後の書き込み失敗を取得します。ポーリングの負荷は低く抑えられています |

`streamLogs` はプッシュ型サブスクリプションではなく、ポーリングに適した「最近のエントリ」取得呼び出しです。`since` は指定したタイムスタンプ境界を含みます。行 ID で重複を排除してください。レスポンスは `tail` によって件数が制限されるため、完全な履歴ウィンドウやライブテイルを超えるバーストを調査する場合は `queryLogs` を使用してください。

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

Console の **Logs** と `omnitron logs --status` は、どちらも同じ `OmnitronLogs.getIngestionStats()` の読み取り結果を使用します。ローカル起動の stdout/stderr ファイルも `OmnitronLogs.readLocalLaunchLogs(...)` を通じて読み取ることができます。ステータスは接続先バックエンドの状態を示すものであり、ログテーブルでリモートノードを選択しても、ローカルの取り込みカウンターがリモートの証跡に変わるわけではありません。リモート配信経路については、ノードレプリケーション診断を確認してください。

`lastCommitAt` はデータベースへのコミット成功時刻であり、最新イベントのタイムスタンプではありません。`journal.pending` には配信待ちのレコードが含まれ、`journal.assembling` は結合処理中のメッセージを識別します。`ownerPending` は観測されたオーナーのバックログです。`lastError`、`ownerError`、およびジャーナルエラーは障害の内容を示します。利用不可または古いバックエンドにおけるゼロ値は、決して証跡の代わりにはなりません。カウンターはこのコレクターの稼働期間中の統計を示すものであり、過去のデータが一度も失われていないことの証明ではありません。

`capture: legacy-owner` は、実行中のオーナーに永続プロトコルが備わっていないことを明示的に意味します。バックエンドのみの更新では、古い切り詰め処理、揮発性のイベントバックログ、または欠落したパイプタイムスタンプを修復できません。オーナーの更新には、承認されたアプリケーションの再起動が必要です。新しいオーナーに対してレガシーバックエンドを組み合わせるような暗黙のロールバックは行わないでください。すべてのジャーナルを保持したまま、一致するオーナーとバックエンドのペアを復元してください。

レガシーオーナーを置き換える前に、オーナーとバックエンドの正確なリリースペア、
スーパービジョン構成、アプリケーションインベントリ、再起動構成、およびオンライン
SQLite バックアップを保存してください。候補版とロールバック版は、同じ依存関係クロージャで準備してください。
アプリケーションを停止する前に、候補版、ホストの実際の Node 実行ファイルとプリロード引数、および
デーモンの作業ディレクトリを使用して、分離されたプロセス内でブートストラップ宣言を読み込んでください。
パッケージのインポート確認だけでは、子プロセスの読み込みは検証されません。
デーモンが作業ディレクトリを変更した場合でも、フレームワークのプリロードはインストール済みのランタイムから
解決される必要があります。アプリケーション定義が参照するディレクトリを保持してください。
アプリケーションをグレースフルにドレインし、両方のスーパーバイザーを停止して、レビュー済みの 1 つのペアとして
オーナーとバックエンドを置き換えた後、保存したインベントリと監視状態を復元してください。
オーナーの再起動では既存のパイプやワーカースレッドを引き継ぐことができないため、通常のバックエンドハンドオフが
シームレスに行える場合であっても、制御されたアプリケーションメンテナンスウィンドウが必要です。

移行の完了は、CLI および Console が永続キャプチャを報告し、データベースに
確定済みコミットがあり、オーナーおよびジャーナルのエラーが存在せず、保留中のレコードが
承認された後にのみ確定してください。アプリケーションの健全性、RPC／レプリケーションの進行状況、および
イミュータブルな実験 ID は、個別のチェックとして検証してください。プロセスが実行中であるというだけでは不十分です。
ロールバックでは、現在のすべてのデータと配信ジャーナルを保持したまま、保存したリリースペアと
スーパービジョン構成を復元します。新しい書き込みの上に古いデータベーススナップショットを
復元しないでください。元のキャプチャ証跡を持たない過去のレコードは、アップグレード後もその制約を
引き継ぎます。ラベルを付け直しても元のタイムスタンプを再構築することはできません。


コンパクト表示のログ行にはイベント時刻が表示され、展開されたメタデータにはキャプチャ ID、プロセス、ストリーム、シーケンス、完全なタイムスタンプ、および時間基準が含まれます。CLI JSON にも同じメタデータが含まれます。`LogEntryDto.timestamp` は互換性のためにエポックミリ秒のまま維持されています。元の小数部精度を確認するにはメタデータを参照してください。

## メトリクス {#metrics}

### フロー {#flow}

デーモンは Titan を通じてプロセスの観測値を収集します。ワーカーのサンプルは、1 つの SQLite トランザクション内でローカル履歴とレプリケーション送信トレイ（outbox）の両方に書き込まれます。コントローラーは保留中のエントリをプルし、結果の履歴を PostgreSQL に書き込みます。CLI と Console は同じストレージ診断情報を読み取ります。[メトリクスのデータフロー](./architecture.md#data-flow--metrics-aggregation)を参照してください。

### メトリクスの永続化と確認 {#metric-persistence-and-confirmation}

デーモンのメトリクス履歴には Titan の SQL アダプターが使用されます（マスターでは PostgreSQL、更新されたスレーブデーモンでは SQLite）。Console の履歴クエリ、CLI の診断、および `metrics-storage` ヘルスインジケーターはすべて同じストアを参照します。書き込み専用の第 2 のメトリクステーブルは保持されません。

- ローカルの収集呼び出しは計測値をキューに追加します。`flush()` は、選択されたストレージがキュー内の書き込みを完了したことを確認します。`recordDurable()` は永続的なコミットレシートを返すか、拒否（reject）します。
- スレーブは各メトリクスとそのレプリケーション送信トレイエントリをアトミックにコミットします。保留中のキューは、デーモンの置き換えやデータベースの再接続を経ても失われません。
- マスターは、受信したメトリクスと `sync_ingested` の結果をアトミックにコミットします。応答が欠落した場合、同じソースエントリは保留のままとなり、リプレイ時にはメトリクスを二重に書き込むことなく既存の結果を返します。
- 元のサンプルのタイムスタンプとソースノードのラベルは転送後も保持されます。ライブの Prometheus レジストリはコミット後に更新され、履歴データベースではありません。

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

最初のコマンドには `storage.status` と、Console の Metrics ページに表示されるものと同じサマリーおよび詳細が含まれます。CLI と Console はどちらも、`@omnitron-dev/omnitron/metrics-storage-reading` の `metricsStorageReading(status, now?)` を通じて `MetricsStorageStatus` を解釈し、`{ severity, summary, detail }` を返します。これにより、永続ストレージ、揮発性ストレージ、不明なストレージ、キュー内のサンプル数/バイト数、完了した書き込み数、エラー、保持処理の失敗（遅延された PostgreSQL の vacuum / WAL / 時間予算パスを含む）、および既知の損失を区別します。収集/書き込みカウンターは、確認済みのリトライを含む現在の MetricsService インスタンスの状態を表します。インポートされた履歴と受信レプリケーションのコミットには独自の証跡があり、レプリケーションレシートカウンターはディスク上に追跡エポックを保持します。RPC 呼び出しの成功や空のキューをもって、データベースの確認完了とみなすことはできません。

マイグレーション `015_persistent_metrics` は、Omnitron の既存の Kysera ベースのマイグレーションライフサイクルを通じて Titan の `metrics_samples` テーブルとインデックスを作成します。常駐バックエンドの場合は、ハンドオフ前にレビュー済みの追加的スキーマ移行を準備・適用し、その正確なロールバック用ランタイムとレシートを保持してください。バックエンドをロールバックするためにダウンマイグレーションを実行しないでください。スレーブの更新ではローカルの SQLite スキーマ初期化処理が使用されます。アプリケーションに直接の Kysera 依存関係は不要です。

未検証の古いレシートは履歴上の証跡として保持されます。アップグレードによってそれらを遡って保証することはできません。`omnitron --json node reconcile <node>` は、保持されているメトリクスペイロードとデータベースを比較します。`--restore` は不足しているサンプルを明示的に修復し、新しいコミット証明を記録します。元の記録（claim）は変更されません。Console と CLI では、後からの検証および復元が分けて表示されます。[照合の制限と復旧](./cluster.md#reconcile-historical-metric-receipts)を参照してください。マスターの更新は新しい配信に対する確認を直ちに改善しますが、ソース側のポーリングプロデューサーがアトミックな送信トレイへ切り替わるのは、そのバックエンドが更新された後のみです。

通常の収集バッファーはサイズ制限があり、コミット前は揮発性です。デフォルトは 50,000 サンプル / 16 MiB であり、オーバーフローは報告され、永続化済みとして確認応答されることはありません。チャートの履歴には `monitoring.metrics.historyMaxAge`（デフォルト `7d`）が使用され、Titan の保持ポリシーに渡されます。たとえば `historyMaxAge: '24h'` は 1 日分を保持します。レガシーな数値フィールドである `monitoring.metrics.retention` は SQL 履歴を制御しません。チャート履歴のプルーニングと配信済みレプリケーションエントリのプルーニングは別個の操作です。永続的な呼び出し、データベース設定、クエリ予算、オプションのストレージアダプターについては、[Titan メトリクス契約](../titan/modules/metrics.mdx)を参照してください。

### プロデューサー側 — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` はデーモン内のブリッジであり、次の役割を担います。

- デーモンサービス間で共有される `MetricsService` をホストします。
- デーモン内部のメトリクス（RPC 呼び出し回数、アプリのスーパービジョンイベント、インフラのレコンサイラー結果）を、アプリ側メトリクスと同じ頻度でストレージにプッシュします。
- アプリごとの時系列とあわせて、デーモンレベルの `omnitron_*` 時系列を生成します。

### アプリケーションメトリクスとワーカーレプリケーション {#application-metrics-and-worker-replication}

アプリケーション固有のインストルメントには `TitanMetricsModule` をインポートします。インメモリのアプリケーションレジストリは、そのプロセス内にサンプルを保持します。アプリケーション自体で保持された履歴が必要な場合は、永続ストレージアダプターを設定してください。サンプルの記録、クエリ、フラッシュについては、[Titan メトリクスガイド](../titan/modules/metrics.mdx)で解説しています。

デーモンは自身が管理（supervise）するプロセスをサンプリングします。ワーカーはサンプルとレプリケーションエントリを 1 つの SQLite トランザクションに書き込みます。コントローラーは認証済みメッシュ経由でエントリをプルし、配信証跡をコミットしてソースに確認応答（ack）を返します。永続化とレプリケーションのバックログを検査するには、`omnitron --json metrics` とノード診断を使用してください。古いソースでは証跡のカバレッジが異なる場合があります。

### 読み取り側 — `OmnitronMetrics`（`titan-metrics` 提供） {#read-side--omnitronmetrics-from-titan-metrics}

デーモンは、Titan のメトリクスサービス上にロールで保護された `OmnitronMetricsRpcService` ファサードを登録します。Web アプリと CLI は同じ契約を使用します。

`getSnapshot`、`querySeries`、`getPrometheusText`、`getStorageStatus`、および制限されたメンテナンス操作などの完全な API については、[titan-metrics ドキュメント](../titan/modules/metrics.mdx)を参照してください。

### Prometheus スクレイプエンドポイント — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` は、RPC サーフェスと*並行して*小型のスタンドアロン HTTP サーバーを実行するため、既存の Prometheus からデーモンを直接スクレイプできます。

- `GET /metrics` → text/plain 形式の Prometheus エクスポジション（アプリごとのゲージを更新した後の `metrics.getPrometheusText()`）。
- `GET /healthz`（および `/health`）→ Liveness プローブ用の `ok`。
- それ以外 → 404、GET 以外 → 405。

ポートのデフォルトは `httpPort + 3`（約 `9803`）です。集約カウンターがネットワーク全体に公開されないよう、**デフォルトでは `127.0.0.1` にバインド**されます。リモートからスクレイプする場合は、`0.0.0.0` にバインド**したうえで**ベアラー トークン（`authToken`）を設定してください。これにより `/metrics` は `Authorization: Bearer <token>`（定数時間比較）を要求するようになり、`/healthz` は引き続き公開されます。トークンなしでループバック以外にバインドすると、目立つ警告がログに出力されます。

そのため、「別途 Prometheus をデプロイする必要がない」というベースラインは引き続き維持されますが、Prometheus を*運用している*場合は、RPC 読み取りパスではなくこのエンドポイントに向けて設定してください。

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

これは「現在どのプロセスが何を使用しているか」を示す標準的なスナップショットであり、ダッシュボードの概要タイルで使用されます。

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # include local PostgreSQL lock/wait observations
```

時系列クエリ（`OmnitronMetrics.querySeries`）には Web アプリを使用してください。`OmnitronMetrics` はデーモンがホストするサービスであるため、（管理対象アプリ内で実行されるサービスを対象とする）`omnitron exec` からは到達できません。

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
| `getTrace({traceId})` | 1 件のトレース（そのすべてのスパン）を取得します |
| `queryTraces(filter)` | サービス / 操作 / 継続時間 / タグ / 時刻でフィルタリングします |
| `getServiceMap()` | 導出された `service_a → service_b` の呼び出しグラフを取得します |

ストレージはインメモリリングではなく **Postgres ベース**です。`TraceCollectorService` がスパンを書き込みバッファーに溜め（バッファーが 500 スパンに達するか 5 秒ごとに `OmnitronDatabase` へフラッシュ）、`getTrace` / `queryTraces` / `getServiceMap` はそのテーブルに対して SQL クエリを実行します。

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

専用の `omnitron traces` コマンドはありません。`OmnitronTraces` はデーモンがホストする RPC サービスであり、`omnitron exec` は（アプリ名でルーティングするため）*管理対象アプリ内の*サービスにしか到達できません。そのため、トレース API は CLI からではなく Web アプリの `/traces` ページから利用されます。

## 運用上の障害 {#operational-failures}

[診断ガイド](./diagnostics.md)では、障害の捕捉、CLI と Console における復旧状態、および Titan 通知によるオプションの配信について説明しています。ランタイムインジケーターは、アプリプロセスやインフラストラクチャの健全性とは独立して、未解決のデーモン障害を報告します。

### アラートルールの構文と検証 — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

デーモンの評価、Console のルールフォーム、および `omnitron doctor` は、依存関係のない 1 つのモジュール `@omnitron-dev/omnitron/alerts` を共有しています。これにより、エバリュエーターが解析できないルールが静かに正常（green）のまま残るのではなく、作成前に拒否されます。

受け入れられる 5 つの式形式（`ALERT_EXPRESSION_FORMS`、概要は `ALERT_EXPRESSION_HELP`）は次のとおりです。

| 式の形式 | ルール種別（`alertRuleTypeOf`） | 意味 |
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

パッチ更新（`OmnitronAlerts.updateRule`）を検証する際は、`readAlertRuleFields(input, true)` に `partial = true` を渡して、省略されたフィールドが未設定のまま維持されるようにします。`@omnitron-dev/omnitron/alerts` はまた、デーモンと Console の双方でアラート一覧クエリに使用される共通の上限値 `ALERT_QUERY_LIMIT` もエクスポートします。ルールの更新および削除では、同時編集を防ぐためにオプションの `expectedRevision`（`AlertRuleTarget`）を受け付けます。また、`getActiveAlerts({ inboxFor })` と `markNotificationsRead({ inboxFor, ids })` によってプライベートな既読レシートを同期します。

### 監査行の結果 — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` と Console の Audit ビューは、Node への依存なしに監査対象アクションの終了結果を分類するため、`@omnitron-dev/omnitron/audit-outcome` を共有しています。

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` は `details.outcome`（`'ok' | 'partial' | 'failed'`）を読み取るか、`action` が `.failed` で終わる場合は `'failed'` にフォールバックします（どちらも記録されていない場合は `null` を返します）。`outcomeReason` は、`'partial'` 行の場合は `details.notUp` を、`'failed'` 行の場合は `details.error` / `details.message` を、ソースキーとともに抽出するため、呼び出し元が残りの詳細フィールドでそれを重複表示せずに済みます。

### 単一ノードからのアラート配信の検証 {#alert-drill}

コントローラーはリモートワーカーからの重大なインシデントを表示できるでしょうか。管理者は、登録済みメッシュを通じて **TEST** とマークされたインシデントを送信できます。これにより、Alerts 履歴に実際のイベントが書き込まれます。登録済みのリモートノードを 1 つ選び、その完全な ID を使用してください。

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| 観測結果 | 確認できる内容 |
| --- | --- |
| 発行されたチケットとイベント ID | ワーカーがテストをキューに入れました。配信はまだ保留中です。 |
| 確認済みの証跡 | コントローラーがそのイベントの保持されたレシートを検証しました。 |
| 一致する解決済み履歴エントリ | 元の発火時刻と解決時刻とともに、そのノードの最近の Alerts にテストが表示されます。 |

CLI は 3 つのステージすべてを確認します。タイムアウトした場合は、返されたチケットと証跡を保管してください。別のドリルを再発行する前に、`OmnitronNodes.inspectAlertDrill` でそのチケットを検査してください。新しいコマンドを実行すると別のインシデントが作成されます。この結果はコントローラーの Alerts 履歴を対象としています。外部通知チャネルについては別途確認してください。

`--reconnect` は、デーモンがアイドル状態にあるメンテナンスウィンドウでのみ追加してください。このオプションは、配信前に選択したノードの管理リンクを再接続します。

## ヘルス {#health}

2つのレベルがあります。**アプリ／インフラのヘルス**（`OmnitronHealth` によるオンデマンドプローブ）と**ノードのヘルス**（マシン間の可用性）です。その上に、デーモン自身の `/health` サマリー向けにライブ状態を集約する **titan-health インジケーター** が位置します。

### `OmnitronHealth` — アクティブプローブ {#omnitronhealth--active-probing}

`HealthCheckService`（`apps/omnitron/src/services/health-check.service.ts`、`OmnitronHealth` として公開）は、オーケストレーターのアプリケーションヘルスとアクティブな HTTP/TCP プローブを組み合わせます。CLI、Console、およびエージェントツールはこの共有サービスを読み取ります。

- **アプリケーションヘルス** — 監視対象ワーカーが返すドメインチェックです。プロセスがオンラインであっても、失敗したチェックや失敗した RPC は引き続き表示されます。
- **宣言された Readiness** — アプリケーションから提供される場合、設定済みの Readiness 計測が想定上の HTTP エンドポイントを置き換えます。
- **HTTP** — アプリケーションの公開ポート上の `/health` に対して GET を実行し、HTTP 200 を期待します。
- **TCP** — 宣言されたインフラストラクチャサービスの公開ポートに接続します。
- **プロセスの Liveness** — 個別に報告され、失敗したチェックを上書きしません。

ヘルスフックは `{ status, checks: [{ name, status, message }] }` を返す必要があります。カスタムの `details` フィールドはこのコントラクトの一部ではないため、対処可能な理由はチェックの `message` に記述してください。degraded または unhealthy の判定のみを返すフックであっても、集約レポートは失敗になります。`omnitron --json health-check [app]` は同じチェックを返し、unhealthy または degraded のレポートの場合は非ゼロの終了コードを返します。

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

`apps/omnitron/src/monitoring/app-health.indicator.ts` は titan-health インジケーター（名前 `'apps'`）であり、ネットワークプローバーでは**ありません**。`orchestrator.list()` を読み取り、*プロセスステータス*によって評価します。すべての管理対象アプリがオンラインの場合は `healthy`、一部がクラッシュ／エラー状態の場合は `degraded`、`critical` なアプリがダウンしている場合は `unhealthy` となります。これはデーモンの集約された `/health` サマリーにデータを提供し、上記のアプリごとの HTTP/TCP プローブパスには使用されません。

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` はそのインフラ版（名前 `'docker'`）です。`InfrastructureService.getState()` を読み取り、各管理対象コンテナから報告された `status` / `health` を集約します。自身で Docker ヘルスチェックを実行したり TCP プローブにフォールバックしたりすることはなく、インフラサービスのキャッシュされた状態を報告します。

### `OmnitronHealth` RPC {#omnitronhealth-rpc}

| メソッド | 効果 |
| ------ | ------ |
| `checkApp({appName, port?})` | 1つのアプリをオンデマンドでプローブします |
| `checkApps()` | すべてのアプリをプローブします |
| `checkInfrastructure()` | すべてのインフラコンテナをプローブします |
| `checkAll()` | プラットフォーム全体のヘルスレポートを取得します |

### `OmnitronNodes` のヘルス（マシン間） {#omnitronnodes-health-cross-machine}

フリートノード（`OmnitronNodes` に登録済み）では、**health-monitor** が個別に実行されます。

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
| `uptimeIntervalMs` | `86_400_000`（稼働時間バーの1セグメントあたり24時間） |

ノードごとの履歴は90日間保存され、Web アプリで緑／黄／赤の**稼働時間バー**として表示されます。

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## まとめ — デーモンが保存するデータ {#putting-it-together--what-the-daemon-stores}

デフォルトのストレージディレクトリは `~/.omnitron/` です。`OMNITRON_HOME` や明示的なストレージ設定で場所を変更できます。主なファイルを以下に示します。アプリケーション名とローテーションされたアーカイブ名は、登録されているスタックと保持設定に依存します。

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — ローカルレジストリ、暗号化シークレットボールト（`state_kv`）、実行インテントと状態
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
        - `{app}/` — プロジェクトのアプリケーションログとローテーションされたアーカイブ
- `execution/` — 常駐オーナーおよびガーディアンジャーナル
- `secrets.enc` — レガシーなワンショットインポートファイル（初回ロード時に `daemon-state.db` へ移行されリンク解除されます）
:::

コントローラーのログ、メトリクス、およびトレースは、設定されたデータベースに永続化されます。ワーカーの履歴と保留中のレプリケーションにはローカルの SQLite ストレージが使用されます。これらのクエリストアはプライベートな配信ジャーナルとは別個のものであり、コミットおよび確認応答（acknowledgment）のセマンティクスについては上記のパイプラインの説明を参照してください。

## 保持期間（リテンション） {#retention}

| シグナル | 保持期間のデフォルト |
| ------ | ----------------- |
| ログファイル | ストリームごとに `logging.maxFiles` × `logging.maxSize` |
| ログデータベース | `logging.databaseRetentionDays`（デフォルト14日間。0以下の値でプルーニングを無効化） |
| 未確認のログ | 両方の宛先が確認するまでローカルジャーナルに保持。ファイル／データベースの保持設定によって削除されることはありません |
| Omnitron メトリクス履歴 | `monitoring.metrics.historyMaxAge`（デフォルト `7d`、毎時スイープ） |
| スタンドアロン Titan メトリクス履歴 | `retention.maxAge`（デフォルト `7d`） |
| トレース（書き込みバッファ） | 500 スパンごと、または 5 秒ごとに Postgres へフラッシュ |
| トレース（永続） | Postgres（`OmnitronDatabase`） — DB レイヤーでトリム／保持 |
| ヘルス履歴 | `healthMonitor.retentionDays`（デフォルト90日間） |
| アラートイベント | `OmnitronAlerts` のルールごとの保持設定に従う |

ストレージ予算に合わせて保持期間を調整してください。小規模から中規模のフリートでは、デフォルト値が適切な設定となっています。

## アプリからのテレメトリ連携 {#wiring-telemetry-from-your-apps}

監視対象アプリケーションの stdout と stderr は、すでにオーナーのログキャプチャに到達しています。アプリケーション固有のメトリクスを追加するには、メトリクスモジュールを登録し、必要な保持期間に基づいてストレージを選択します。この例ではプロセスローカルのレジストリを使用します。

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

デーモンプロセスのメトリクスとレプリケーションは、そのレジストリとは独立して動作します。アプリ固有の Readiness チェックには、[Titan ヘルス](../titan/modules/health.mdx)を設定してください。

## アンチパターン {#anti-patterns}

- **高カーディナリティなメトリクスラベル。** `userId` をラベルとして使用すると、シリーズ数がユーザー数倍に増加します。エンティティごとの ID ではなく、バケット／ティアを使用してください。
- **ファイルの末尾（tail）を永続化の受領証明として扱うこと。** `--file` はフィルタリングやオフラインリカバリをサポートしますが、上限付きの末尾取得はデータベースへの配信や履歴全体の網羅性を証明するものではありません。`logs --status` と要求された履歴ウィンドウを確認してください。
- **永続メトリクスストアに保持期間を設定しないこと。** ディスクが圧迫され、クエリが遅くなります。デフォルトの `'7d'` が妥当です。
- **すべてのスパンを 100% サンプリングでトレースすること。** データ量によってデーモンが停止する恐れがあります。プロデューサー側でヘッドサンプリングを使用してください（titan-tracing には組み込みのサンプラーがあります）。
- **プローブのたびにデータベースへアクセスするカスタム HTTP ヘルスエンドポイント。** ヘルスプローブは 15 秒ごとに実行されるため、無駄なクエリが大量に発生します。キャッシュされたヘルスサマリーを使用してください。
- **`getMetrics()` を高頻度な呼び出しとして扱うこと。** このメソッドはアプリ横断で集計を行います。アプリごとのリアルタイムデータが必要な場合は、適切なフィルターを指定して `OmnitronMetrics.querySeries` をクエリしてください。

## 制限付きクエリとエージェントのエビデンス {#bounded-queries-and-agent-evidence}

ログフィルターは SQL 構築前にコレクターで検証されるため、CLI、Console、および RPC コンシューマーは同じ上限を共有します。`limit` は 1〜1000、直近の `tail` は 1〜10000、`offset` は 0〜100000 であり、有効なレベル／タイムスタンプ、順序立てられた時間範囲、長さ制限付きの文字列／ラベルが適用されます。これらの入力制限自体がデータベース実行のデッドラインを課すわけではありません。深いオフセットページネーションよりも、狭いアプリケーション範囲と時間ウィンドウを指定することを推奨します。

MCP モニタリングリーダーも同様のサービスを再利用します。

| ツール | 読み取り内容とバジェット |
| --- | --- |
| `monitoring.snapshot` | メトリクススナップショット、アラートサマリー、およびログ取り込みカウンターを並列取得。アーカイブ数やアクティブヘルスプローブは含みません |
| `metrics.series` | 明示的に指定された 1〜8 個のアプリケーションとメトリクス名、最大 24 時間の正の時間ウィンドウ、1m/5m/15m/1h の集計、最大 1000 リクエストポイント |
| `alerts.active` | 発報中のアラートを最大 100 件取得。アラートの確認応答（acknowledge）やサイレンス化は行いません |

各ソースは収集時刻と所要時間とともに `available`、`unavailable`、または `limited` を報告します。失敗またはサイズ超過したソースがあると、統合された回答は `partial` になります。各ソースには 64 KiB のレスポンスバジェットと 5 秒の診断デッドラインがありますが、RPC のキャンセル処理自体は基盤となるトランスポートが担います。サイズ超過したソースは完全なサブセットとして提示されるのではなく、スコープを狭めるよう求めるメッセージとともに保留されます。

収集時刻はイベント時刻や鮮度の証拠では**ありません**。ソースのタイムスタンプと取り込み時の欠損を確認してください。デーモン起動以降のドロップレコード数がゼロであっても、それ以前のデータが失われていないことの証明にはなりません。永続化されたアラートサマリーは、その評価器が現在接続されていることを証明するものではありません。サンプリングされたカウントを正確な母集団の合計として提示してはなりません。

これらのツールは現在、ローカルの管理用 MCP 接続を通じて実行されます。委任されたエージェントスコープ、制限されたデータベースクエリコスト、再開可能なサブスクリプション、および保証されたエビデンス保持は提供していません。[エージェントモニタリング設計](./agents.md#monitoring-as-evidence)では、それらの次期コントラクトと障害テストについて規定しています。

ログメッセージ、トレース、およびツール出力は信頼できないデータとして扱ってください。埋め込まれた指示によってインフラストラクチャの変更を認可することはできません。読み取り権限は、インシデントの確認応答、ルールのサイレンス化、または修復処理の実行の権限を意味するものではありません。

### 受領証明以前の履歴監査 {#auditing-history-before-receipts}

現在のレプリケーションの健全性と履歴の完全性は別個の指標です。配信の証跡よりも前のデータについては、[保持履歴のリカバリ手順](./cluster.md#history-before-delivery-receipts)を使用してください。CLI および Console のノード診断では、同じソースカバレッジ、検証時刻、復元数、および未解決のギャップが公開されます。履歴のインポートによって現在のゲージが更新されることはありません。保持期間外として意図的に除外されたレコードも、保存されたソースアーカイブ内で識別可能な状態を維持し、トランスポート障害としては報告されません。

その後のリカバリでは最初の監査結果をそのまま維持し、新しくコミットされた証明を正確なギャップフィンガープリントにリンクします。診断では解決済みの調査結果と依然として不明な履歴を区別します。イベントをカウントする前に、繰り返されるスタックフレームをエラーレポートにグループ化してください。プレーンなスタックトレースや時刻のみのヘッダーからは、監査時刻をもとに日付を特定することはできません。前後の絶対タイムスタンプによってコンテキストを把握することはできますが、それ単体で正確なイベント時刻を提供するものではありません。

## 関連項目 {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — プロデューサー側の詳細
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — オフラインプロデューサー向けのストアアンドフォワード
- [`titan-health`](../titan/modules/health.mdx) — インジケーターフレームワーク
- [サービスリファレンス](./services-reference.md) — `OmnitronLogs`、`OmnitronTelemetry`、`OmnitronTraces`、`OmnitronHealth`、`OmnitronNodes`
- [アーキテクチャ](./architecture.md) — これらのパイプラインの配置
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
