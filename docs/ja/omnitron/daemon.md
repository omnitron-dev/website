---
sidebar_position: 4
id: "ja/omnitron/daemon"
slug: "/ja/docs/omnitron/daemon"
title: "デーモン"
description: "長期稼働するスーパーバイザー ― そのライフサイクル、状態、および RPC サーフェス。"
locale: "ja"
canonicalId: "omnitron/daemon"
canonicalSha256: "760cb12c992f2e35"
---

# デーモン {#daemon}

バックエンドは CLI、Console、およびメッシュにサービスを提供します。デフォルトの結合モードでは、アプリケーションプロセスも所有します。オプトインの常駐実行（resident execution）を使用すると、これらのプロセスを別のオーナーに保持するため、アプリケーションを再起動せずにバックエンドを置き換えることができます。初期のメンテナンスウィンドウ、サポートされている環境、アーティファクトの検証、およびリカバリについては、[バックエンドの置き換え](./backend-handoff.md)を参照してください。

以下のライフサイクルは結合モードについて説明しています。常駐モードでは、バックエンドの終了時にオーナーは保持されますが、明示的なシャットダウンを実行するとアプリケーションは停止します。

`src/daemon/` に基づいて検証済み：

:::filetree{title="daemon/"}
- `daemon.ts` — メインデーモンクラス
- `daemon.rpc-service.ts` — Netron 向けサービス
- `daemon.module.ts` — Titan モジュールのワイヤリング
- `daemon-client.ts` — 型付き RPC クライアント（CLI が使用）
- `daemon-entry.ts` — スタンドアロンエントリーポイント
- `daemon-scheduler.ts` — 定期タスクスケジューラー
- `pid-manager.ts` — PID ファイルロック + 生存スイープ
- `daemon-state-store.service.ts` — トランザクション対応 SQLite 状態ストレージ
- `state-store.ts` — アプリケーションのスナップショットと実行意図
- `execution-owner.ts` — 独立したアプリケーションオーナー
- `backend-supervisor.ts` — バックエンドガーディアン
- `backend-upgrade.ts` — 検証済みバックエンドハンドオフ
:::

## ライフサイクル {#lifecycle}

```mermaid
sequenceDiagram
  participant Init as omnitron up
  participant PM as PID manager
  participant SS as State store
  participant N as Netron bus
  participant SVC as RPC services
  participant Orch as Orchestrator
  participant Apps

  Init->>PM: acquire ~/.omnitron/daemon.pid
  alt lock held by live process
    PM-->>Init: error — already running
    Init->>Init: exit 1
  end
  Init->>SS: open durable state and project registry
  Init->>Init: register cleanup before signal handlers
  Init->>N: bind Unix socket + [TCP / HTTP]
  Init->>SVC: register all services
  Init->>Orch: read registered projects and enabled stacks
  loop per enabled stack
    Orch->>Apps: resume selected release or development configuration
  end
  Init-->>Init: ready
  Note over Init: serve indefinitely
  Note over Init: SIGTERM
  Init->>Init: cancel remaining startup steps, join in-flight work
  Init->>Orch: stopAll (coupled mode)
  Init->>SS: persist final state
  Init->>PM: release lock
  Init->>Init: exit 0
```

## 起動とノード診断 {#startup-and-node-diagnostics}

マスターは、Titan がプロバイダーを先行初期化（eagerly initialize）する前にコントロールプレーンデータベースを準備します。フォアグラウンド CLI、デタッチド CLI、およびネイティブスーパービジョンはこのパスを共有します。`OMNITRON_DATABASE_URL` が設定されている場合は、ローカルの PostgreSQL コンテナを作成せずに指定されたデータベースを使用します。`--no-infra` は Docker プロビジョニングをスキップしますが、共有 Kysera マイグレーションランナーを通じてマスタースキーマの初期化は引き続き実行します。スレーブは SQLite ライフサイクルを維持し、PostgreSQL には接続しません。

バックエンドハンドオフ中、このステージはスキーマ互換性の検証のみを行い、プロビジョニングやマイグレーションは行いません。データベースまたはマイグレーションの失敗は、常駐オーナーの取得やリスナーの公開の前に起動を停止し、具体的な原因をブート診断情報に保持します。スキーマ変更はバックエンドを置き換える前に準備してください。

`omnitron up` はデタッチドデーモンを起動し、子プロセスおよび IPC イベントループの両方の参照を解放します。CLI はレディネスチェックの完了後に終了し、デーモンは稼働を続けます。起動時の stderr は、RPC が利用可能になる前の失敗を含め、コマンドが報告するブートログに追記されます。

Nodes API は、登録されたすべてのノードに対して `getNodeDaemonStatus`、`getNodeDaemonHealth`、および `getNodeDaemonMetrics` を公開します。ローカルリクエストでは CLI と同じライブデーモンリーダーが使用され、リモートリクエストでは認証済みメッシュが使用されます。`reachable: false` には失敗理由が含まれ、応答データはありません。これはヘルス判定ではなく、リモートの失敗時にローカルノードのデータへフォールバックすることはありません。

### 起動中のシャットダウン {#shutdown-during-startup}

デーモンは、Titan がシグナルハンドラーをインストールする前にクリーンアップを登録します。起動中に `SIGTERM` または `SIGINT` を受信すると、新しい起動フェーズおよび有効化されたスタックの開始を停止します。Titan の最初のシャットダウンタスクは、クリーンアップがリソースを閉じる前に、現在の起動処理および実行中のヘルスモニターのスポーンや再起動の完了を待機します。既存の Titan シャットダウン期限は引き続き適用され、完了できない処理はクリーンアップの成功ではなくシャットダウンの失敗として報告されます。

中断された起動では、`daemon.started` や代替バックエンドのレディネスは通知されません。シャットダウンの保留中に実際の処理が失敗した場合、起動診断はエラーのまま残ります。バックエンドのみが終了した場合、常駐オーナーのアプリケーションは稼働を継続しますが、明示的な `omnitron down` を実行すると引き続きアプリケーションのシャットダウンが要求されます。イベントループ監視とリロードシグナルハンドラーはバックエンドとともに破棄されます。

## PID マネージャー — `pid-manager.ts` {#pid-manager--pid-managerts}

デーモンロックファイル `~/.omnitron/daemon.pid` を所有します。責務は以下のとおりです：

- **起動時の取得**: 排他オープンで `process.pid` をファイルに書き込みます。
  ファイルが存在し、その中の PID がまだ生存している場合は中断します。
- **署名検証。** PID ファイルには `${process.pid}\n${process.argv[1]}\n`
  （PID とエントリーポイントのスクリプトパス、`PidManager.currentSignature()`）が記録されます。
  実行中のプロセスにシグナル（`SIGTERM`/`SIGKILL`）を送信する前に、`PidManager` は
  OS 上のライブプロセスの存続時間（`readProcessLifetime(pid)`）を検証し、
  再利用された PID に誤ってシグナルが送られないようにします。
- **オンデマンドの古いロックのクリーンアップ。** `cleanupStale(socketPath)` は
  （`omnitron up` や `awaitExit` の実行時などに）オンデマンドで生存確認とソケットへの
  到達可能性をチェックし、以前の保持者がロックを解放せずにクラッシュしていた場合はロックを回収します。
- **解放**: `SIGTERM` / `SIGINT` / 正常終了時に解放します。

`omnitron up` が "daemon already running" と報告する場合、このチェックが機能しています。

## 状態ストア — `state-store.ts` {#state-store--state-storets}

デーモンの実行意図を **SQLite ベースの** Key/Value 行
（`DaemonStateStore`、`state_kv` キー `orchestrator:persisted-state`）に永続化します。
これはデーモンの他の状態サーフェス（PID ロック、プロジェクトレジストリ、
ノードレジストリ、バックアップインデックス）と同じ場所に配置されます。SQLite の WAL モード
トランザクションにより、従来の `fsync` + アトミックリネームによる JSON 方式で
防いでいた書き込み途切れ（torn-write）のリスクが排除されます。書き込みは内部の
Promise チェーンを通じて直列化されるため、連続した `save()` 呼び出しが交錯することは
ありません。呼び出し元は同期 API を使用し、実際の書き込みはバックグラウンドで待機されます。

永続化される各アプリエントリには、`name`、`pid`、`status`、
`mode`（`classic` | `bootstrap`）、`startedAt`、`restarts`、および `port` が
記録されます：

| モード      | 条件                                                    | レイアウト                                             |
| ----------- | ------------------------------------------------------- | ------------------------------------------------------ |
| `classic`   | アプリがクラシックランチャー（単一フォーク）経由で起動された場合 | アプリごとに 1 つの PID + ステータス                   |
| `bootstrap` | アプリが PM スーパーバイザー（プロセス単位）経由で起動された場合 | プロセスごとの PID + ステータス、親アプリが集約        |

**レガシーマイグレーション。** SQLite ベースコードの初回起動時に、
古い `~/.omnitron/state.json` が存在する場合は一度だけ読み込まれ、
SQLite 行に移行された後で削除（unlink）されます。それ以降、この JSON
ファイルが再び現れることはありません。

状態はすべてのステータス遷移（起動、停止、クラッシュ、再起動）のたびに
永続化されます。デーモン自体がクラッシュしても行は整合性のある状態に
保たれるため、次回起動時にデーモンは状態を復元し、稼働していたものを再起動します。

### ファイルパーミッションと SQLite ロック {#file-permissions-and-sqlite-locks}

状態、リカバリ証明書、およびログジャーナルでは、POSIX システム上で所有者のみアクセス可能な
ディレクトリ（`0700`）およびファイル（`0600`）を使用します。開いている SQLite データベースに
対するパーミッションチェックでは、別のディスクリプタを開いたり閉じたりせずにメタデータを検査します。
同じ inode に対するいずれかのディスクリプタを閉じると、パーミッションを厳格化するためだけに
開かれた場合であっても、そのプロセスの SQLite ロックが解除されてしまう可能性があります
（[SQLite ロックに関するガイダンス](https://www.sqlite.org/howtocorrupt.html#_posix_advisory_locks_canceled_by_a_separate_thread_doing_close_)）。

既存のパーミッションを修復する必要がある場合、Omnitron は別の短命な Node プロセスで
シンボリックリンクを追跡しない（no-follow）所有者チェック付きの操作を実行し、結果を検証します。
すでにプライベート設定になっているデータベースではサブプロセスは不要です。シンボリックリンクおよび
追加のハードリンクは拒否されます。同等の Windows での保護は OS の ACL に依存しており、
POSIX モードでは Windows のアクセス制御は確立されません。

稼働中のデータベースには SQLite のオンラインバックアップ API を使用してください。
稼働中のデータベースの WAL/SHM ファイルをコピー、置換、または削除しないでください。
メモリ上に保持されたリカバリステータスだけでは有効化の十分な証拠にはなりません。
スキーマ遷移には、実行中のバックエンドとオーナーを識別する最新の永続的に読み取り可能な
証明書が必要です。`pnpm --filter @omnitron-dev/omnitron test:private-storage` は、
コンパイル済みランタイムに対してプロセス間のライター排他制御、反復リーダー、コミット済みデータの
可視性、およびファイルパーミッションをチェックします。CI ビルドは変更を受け入れる前にこれを実行します。
[`openStorageJournal`](./infrastructure.md#trusted-storage-jobs) を使用する信頼されたバッチスケジューラーは、
同じ `0700`/`0600` 単一リンクの不変条件に加えて SQLite 防御モード（`enableDefensive`）を適用します。

## デーモンスケジューラー — `daemon-scheduler.ts` {#daemon-scheduler--daemon-schedulerts}

`titan-scheduler` に登録され、デーモンのライフサイクルに結び付けられた
少数の定期ジョブ群です。`registerDaemonJobs()` は以下を接続します：

| ジョブ               | 実行間隔                                         | 備考                                         |
| -------------------- | ------------------------------------------------ | -------------------------------------------- |
| `metrics-collection` | `monitoring.metrics.interval`（デフォルト 5 秒） | アプリの状態をポーリングし、`titan-metrics` 経由で記録します（仮想 `storageRoots` を持つマネージドマスターでは [`ControllerMetricsStorage`](./observability.md#virtual-host-reserve-protection) によってゲート制御されます） |
| `log-rotation`       | 60 秒                                            | `LogManager.checkRotation`                   |
| `session-cleanup`    | 5 分                                             | マスターのみ（認証サービス / PG が必要）     |
| `alert-evaluation`   | `monitoring.healthCheck.interval`（デフォルト 15 秒） | マスターおよびスレーブ（受け入れ時に即時実行され、その後 `healthCheckInterval` ごとに実行） |
| `fleet-heartbeat`    | `monitoring.healthCheck.interval`（デフォルト 15 秒） | マスターのみ（PG が必要）                    |

認証 / アラート / フリートサービスが接続されていないスタンドアロンの
単一ノード構成では、マスター専用ジョブはスキップされます。

## デーモン設定 {#daemon-configuration}

デーモン自体の設定（プロジェクトやエコシステムの設定ではありません）は `DEFAULT_DAEMON_CONFIG` オブジェクトに定義されており、ほとんどの運用者は触れる必要がありません。設定値は以下のとおりです。

| フィールド                            | デフォルト                                         |
| ------------------------------------ | ----------------------------------------------- |
| `socketPath`                         | `~/.omnitron/daemon.sock`                       |
| `port` (TCP)                         | `9700`                                          |
| `host` (TCP)                         | `127.0.0.1`                                     |
| `httpPort`                           | `9800`                                          |
| `pidFile`                            | `~/.omnitron/daemon.pid`                        |
| `stateFile`                          | `~/.omnitron/state.json`                        |
| `logDir`                             | `~/.omnitron/logs`                              |
| `role`                               | `master`                                        |
| `cluster.enabled`                    | `false`                                         |
| `cluster.discovery`                  | `postgres`                                      |
| `cluster.clusterId`                  | `'default'`                                     |
| `cluster.leaseTtlMs`                 | `15 000 ms`                                     |
| `cluster.heartbeatInterval`          | `2 000 ms`                                      |
| `secrets.provider`                   | `file`（SQLite `daemon-state.db` 内のライブボルト） |
| `secrets.path`                       | `~/.omnitron/secrets.enc`（レガシーインポートパス）  |
| `healthMonitor.intervalMs`           | `60 000`（1回/分）                                |
| `healthMonitor.concurrency`          | `20`                                            |
| `healthMonitor.offlineTimeoutMs`     | `90 000`                                        |
| `healthMonitor.startupTimeoutMs`     | `120 000`                                       |
| `healthMonitor.pingEnabled`          | `true`（`pingTimeout` `5 000`、`sshTimeout` `10 000`、`omnitronCheckTimeout` `15 000`） |
| `healthMonitor.retentionDays`        | `90`（稼働履歴）                                  |
| `healthMonitor.uptimeIntervalMs`     | `86 400 000`（バーセグメントあたり24時間）          |

これらの値は `omnitron up` の CLI フラグまたはデーモン設定ファイルで上書きできます（上級者向けであり、プロジェクトのエコシステム設定には含まれません）。

### Console のリクエスト制限 {#console-request-limits}

デーモンは HTTP と WebSocket 間で 1 つの Netron リミッターを共有します。デーモン設定の `requestRateLimit` で設定してください。デフォルトは 60 秒間のウィンドウあたりクライアントごとに 3,000 リクエスト、全体で 6,000 リクエストです。トランスポートを切り替えたり別のタブを開いたりしても、同じ許容量が消費されます。レガシーの `httpRateLimit` 設定も両方のリスナーに適用されます。両方の設定が存在する場合は、`requestRateLimit` が優先されます。

Console ゲートウェイは、HTTP および WebSocket 上の `X-Forwarded-For` と `X-Real-IP` を上書きします。デフォルトの `trustProxy: false` では、同じプロキシの背後にいるクライアントはそのプロキシのソケットアドレスの許容量を共有します。上流リスナーへのアクセスがその信頼されたプロキシのみに制限されている場合にのみ `trustProxy: true` を設定してください。ローカルの管理用 Unix ソケットには独自の OS アクセス境界があります。[Netron のリクエストバジェット](../titan/netron/transports.md#share-a-request-budget-across-http-and-websocket)

## RPC サーフェス — `OmnitronDaemon` サービス {#rpc-surface--omnitrondaemon-service}

デーモンは Netron バスに `@Service({ name: 'OmnitronDaemon' })` を登録します。[`src/daemon/daemon.rpc-service.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/src/daemon/daemon.rpc-service.ts) にて確認済みです。

デーモンは各リクエストに対して次のロールを確認します。

| ロール                    | メンバー                                              | メソッド                                                                 |
| ------------------------- | ---------------------------------------------------- | ----------------------------------------------------------------------- |
| コントロールプレーン読み取り | `viewer`、`operator`、`admin`、認証済み `service_role` | `list`、`getApp`、`status`、`getMetrics`、`getHealth`、`getLogs`、`inspect`、`inspectInstalledArtifacts`、`getDependencyGraph`、`getWatchStatus`、`inspectSourceWatch` |
| コントロールプレーン操作     | `operator`、`admin`、認証済み `service_role`            | `getEnv`（マスクされた値）、`attestApplicationOwner`                       |
| `operator`                | `operator`、`admin`                                  | `startApp`、`startAll`、`stopApp`、`stopAll`、`restartApp`、`restartAfterChange`、`restartAll`、`reloadApp`、`scale`、`enableWatch`、`disableWatch`、`suspendSourceWatch`、`resumeSourceWatch` |
| `admin`                   | `admin` のみ                                          | `shutdown`、`reloadConfig`、`setMetricsEnabled`、`exec`、`revealEnv`      |
| anonymous                 | ソケットアクセス権を持つ任意のユーザー                    | `ping`（allowAnonymous）                                                 |

### 目的別のメソッド {#methods-by-intent}

#### アプリのライフサイクル（`operator`） {#app-lifecycle-operator}

| メソッド                                                          | 戻り値                          |
| --------------------------------------------------------------- | -------------------------------- |
| `startApp({ name })`                                            | `ProcessInfoDto`                 |
| `startAll()`                                                    | `ProcessInfoDto[]`               |
| `stopApp({ name, force?, timeout? })`                           | `{ success: boolean }`           |
| `stopAll({ force? })`                                           | `{ count: number }`              |
| `restartApp({ name })`                                          | `ProcessInfoDto`                 |
| `restartAfterChange({ name, generation, definitionRevision })`   | `SourceRefreshReceipt`           |
| `restartAll()`                                                  | `ProcessInfoDto[]`               |
| `reloadApp({ name })`                                           | `ProcessInfoDto`                 |
| `scale({ name, process, instances })`                           | `ProcessInfoDto`                 |

`scale` には、宣言済みの明示的なプールプロセスと正の安全な整数（safe integer）が必要です。既存の `ProcessInfoDto` を返すため、選択したプールの観測された `instances` と変更されない `declaredInstances` については `processes` を参照してください。リサイズは再起動まで持続し、自動スケーリングは有効なまま維持されます。オーナーはプールに設定された上下限を強制し、`processPoolResize@1` をアドバタイズしている必要があります。古いバージョンのオーナーは変更前にリクエストを拒否します。オーナーが変わらない場合、このオプション機能によってバックエンドの更新が妨げられることはありません。

`restartAfterChange` は、SDK ウォッチモードで使用される自動ソースリフレッシュ操作です。`getWatchStatus()` で観測された正規のアプリケーション名、世代、および宣言リビジョンを指定します。実行オーナーは `sourceRefresh@1` をアドバタイズしている必要があり、古いバインディング、無効化されたウォッチ、および固定リリースのアプリケーションについては再起動前に拒否します。レスポンスはオーナーの正確な `SourceRefreshReceipt`（`{ process, source }`）です。`process` は新しいオンライン世代を確認し、`source` はその同じ世代と `name`、`directory`、`definitionRevision` を保持します。後のインベントリ読み取りをこの確認応答の代わりに使用してはなりません。ビルドの成功だけでは、アプリケーションがそれを読み込んだことの証明にはなりません。アプリケーションのヘルスプローブはリフレッシュレシートとは別に扱われます。

#### インスペクション（`viewer`） {#inspection-viewer}

| メソッド                                                          | 戻り値                          |
| --------------------------------------------------------------- | -------------------------------- |
| `list()`                                                        | `ProcessInfoDto[]`               |
| `getApp({ name })`                                              | `ProcessInfoDto`                 |
| `status()`                                                      | `DaemonStatusDto`                |
| `getMetrics({ name? })`                                         | `AggregatedMetricsDto`           |
| `getHealth({ name? })`                                          | `AggregatedHealthDto`（アプリごとのエントリにはオプションの `observedAt` が含まれます） |
| `getLogs({ name?, lines? })`                                    | `LogEntryDto[]`                  |
| `inspect({ name })`                                             | `AppDiagnosticsDto`              |
| `inspectInstalledArtifacts({ names })`                          | アプリケーションごとのインストール済みアーティファクトの証跡 |
| `getDependencyGraph({ name })`                                  | グラフオブジェクト |
| `inspectSourceWatch({ name })` | アプリケーションの現在のソース観測状態と最後のオーナーレシート |
| `getWatchStatus()`                                              | `{ enabled, watching, apps: WatchedApplication[] }` |

#### オーナーおよび環境のインスペクション {#owner-and-environment-inspection}

`attestApplicationOwner({ owner: { id, pid, startedAt }, epoch })` は、観測されたオーナーのクリーンビルドスタンプを返します。ノードはアクティブなコントローラーリースを確認します。レガシーオーナーの場合は、監視対象プロセスとシールドランタイムを検証してからリースを再確認します。通常のステータスポーリングではディスクスキャンは実行されません。[アプリケーションリリースのアドミッション](./releases.md#build-and-inspect)を参照してください。

`getEnv({ name })` はマスクされた環境変数の値を返します。`revealEnv({ name })` には管理者権限が必要であり、監査データベースが書き込みを確認した後にのみ平文の値を返します。監査ストレージを持たないノードでも、マスクされた値は引き続き返すことができます。

#### ウォッチ制御（`operator`） {#watch-control-operator}

| メソッド                                                          | 戻り値                          |
| --------------------------------------------------------------- | -------------------------------- |
| `enableWatch({ apps? })`                                        | `{ watching: WatchedApplication[] }` |
| `suspendSourceWatch` | 1つのアプリケーションの観測を保留し、そのレシートを返します |
| `resumeSourceWatch` | そのレシートで識別される登録を復元します |
| `disableWatch()`                                                | `{ success: boolean }`           |

#### 管理（`admin`） {#admin-admin}

| メソッド                                                          | 戻り値                          |
| --------------------------------------------------------------- | -------------------------------- |
| `shutdown({ force? })`                                          | `{ success: boolean }`           |
| `reloadConfig()`                                                | `{ success: boolean }`           |
| `setMetricsEnabled({ name?, enabled })`                         | `{ success: boolean }`           |

#### ハートビート（anonymous） {#heartbeat-anonymous}

| メソッド                                                          | 戻り値                          |
| --------------------------------------------------------------- | -------------------------------- |
| `ping()`                                                        | `{ uptime, version, pid }`       |

#### RPC プラミング（`admin`） {#rpc-plumbing-admin}

| メソッド                                                          | 戻り値                          |
| --------------------------------------------------------------- | -------------------------------- |
| `exec({ name, service, method, args })`                         | `unknown`（呼び出されたメソッドが返す任意の値） |

`exec` は `omnitron exec api users findById u_42` が経由する処理です。**admin 制限付き**であり、管理対象アプリ上の任意のメソッドを呼び出すことは特権操作となります。

## 認証フロー {#auth-flow}

認証はトランスポート間で意図的に分離されています。

```mermaid
flowchart LR
  CLI[CLI command]
  Webapp[Webapp]
  Remote[Remote daemon]

  CLI -- Unix socket<br/>OS-level identity --> AuthBypass[implicit admin]
  Webapp -- HTTP + JWT --> JWT
  Remote -- TCP + JWT --> JWT

  JWT[Verify JWT<br/>read roles]
  JWT --> RoleCheck{Role enough<br/>for method?}
  RoleCheck -- yes --> Invoke[Run method]
  RoleCheck -- no --> Reject[403 / FORBIDDEN]
```

Unix ソケットでの認証バイパスは**意図的な設計**です。ファイルモード `0o600` により、デーモンの UID のみがソケットを開けるようになっています。OS がソケットへの書き込みを信頼している場合、デーモンはそのリクエストを信頼します。一方、TCP と HTTP では常に JWT が必要です。

## デーモンクライアント — `daemon-client.ts` {#daemon-client--daemon-clientts}

オペレーター API は、`@omnitron-dev/omnitron/operations` を通じて型付きのローカルクライアントを公開します。デーモン所有者の Unix ソケットに接続し、ローカル CLI と同じ権限を持ちます。ブラウザーコードではなく、オペレーターホスト上に保持してください。

```typescript
import { createDaemonClient } from '@omnitron-dev/omnitron/operations';

const client = createDaemonClient();
try {
  await client.ping();
  await client.startApp({ name: 'api' });
  const metrics = await client.getMetrics({ name: 'api' });
  console.log(metrics);
} finally {
  await client.disconnect();
}
```

ローカルクライアントとフリート TCP クライアントは、接続のライフタイム処理を共有します。同時呼び出しは 1 つの接続試行を共有し、保持されたサービスハンドルはバックエンドの置き換え後に再接続します。接続、到達可能性、およびティアダウンにはそれぞれ個別の境界があります。処理中の応答が失われた場合、呼び出しはリプレイされずに拒否されます。`@omnitron-dev/omnitron/operations` はさらに、ホストの自動化、静的アセットの検証、および機能チェックのために `LONG_REQUEST_TIMEOUT`、`assertExecutionCapabilities`、`PLATFORM_PROBE`、`parsePlatformProbe`、`planProvisioning`、`summariseProvisioning`、`compileCustomRoutes`、および `verifyLocalAssets`（`LocalAssetProof`）をエクスポートしています。バックエンドの置き換えをまたいでクライアントを保持するアプリケーションをアップグレードする前に、[長時間存続する RPC クライアント](./backend-handoff.md#long-lived-rpc-clients)を参照してください。

## 自動再起動とバックオフ {#auto-restart-and-backoff}

アプリケーションはエコシステムの `supervision` 設定を継承します。特定のアプリに対して設定を上書きするには、`apps[].restartPolicy` を使用します。デフォルトでは、60 秒間のローリングウィンドウ内で最大 5 回の自動再起動を開始できます。最初の再試行は 1 秒待機します。同じウィンドウ内のそれ以降の再試行では、最大 30 秒までの指数バックオフが使用されます。自動再試行を無効にするには、アプリの再起動ポリシーで `maxRestarts: 0` または `enabled: false` を設定してください。

クラシックスクリプトが再試行回数を使い切って再び失敗した場合、所有者はそれを `crashed` としてマークし、`app:escalated` を発行して、新しい再試行枠で再試行するまで 10 分間待機します。Titan が監視する子プロセスの場合、再試行枠を使い切るとその子プロセスの自動復旧が終了します。クリティカルな子プロセスの障害は、そのスーパーバイザーにエスカレーションされます。

バックオフ中またはクールダウン中に保留中の起動をキャンセルするには、`omnitron stop <app>` を使用します。アプリは新しい起動が要求されるまで停止したままになります。準備ができたら `omnitron start <app>` を実行してください。停止したスタックの場合は、`omnitron stack start <project> <stack>` を使用してそのアプリケーション群をまとめて復元します。

## 障害シナリオ {#failure-scenarios}

| シナリオ                                  | デーモンの動作                                                    |
| ----------------------------------------- | ----------------------------------------------------------------- |
| 要求された停止中にクラシックアプリが終了した | アプリを停止済みとしてマークします                                |
| クラシックアプリが予期せず終了した        | 終了を記録し、構成された再起動ポリシーを適用します                |
| 子プロセスがハングした（ハートビートなし） | ヘルスプローブが失敗し、猶予期間後に再起動します                  |
| デーモン自体がクラッシュした              | systemd / launchd が再起動し、永続化された SQLite 状態を再ハイドレートします |
| ロックファイルの PID は生存しているがデーモンがハングした | `omnitron kill` でロックを強制解除します                          |
| 2 つの `omnitron up` が競合した           | 2 番目が PID ロックの取得に失敗し、エラーで終了します             |
| 状態の永続化中にストレージ障害が発生した  | エラーレベルでログ出力し、メモリ内の状態は継続され、次のフラッシュで再試行します |
| ディスク容量が不足した                    | 状態の永続化およびログ出力が明示的に失敗します                    |
| クラスターの分断（cluster.enabled）       | 分断されたコントローラーは PostgreSQL リース権限を失い、フォロワーに降格します。ワーカーはフェンシングされていない操作や古いエポックの操作を拒否します（[クラスターのフェイルオーバー](./cluster.md#connectivity-loss-and-database-failover)を参照） |

## 運用ランブック {#operating-runbook}

| 目的                                  | コマンド                                         |
| ------------------------------------- | ------------------------------------------------ |
| デーモンが起動しているか確認する      | `omnitron ping`                                  |
| 現在何が実行されているか確認する      | `omnitron status` / `omnitron --json status`    |
| 強制シャットダウンする                | `omnitron down`（グレースフル）または `omnitron kill`（強制） |
| 変更されたデーモン起動ポリシーを適用する | [バックエンドの置き換え](./backend-handoff.md)を準備してレビューするか、再起動をスケジュールします |
| ロックの保持者を確認する              | `cat ~/.omnitron/daemon.pid`                     |
| 置き換え / 復旧の状態を検査する       | `omnitron backend status`                        |

プロセスをリセットするために `daemon-state.db` を削除しないでください。このファイルには、プロジェクトとノードの登録情報、暗号化されたシークレットボールト（`state_kv`）、実行インテント、およびバックアップインデックスが保持されています（レガシーの `secrets.enc` ファイルが存在する場合は、初回読み込み時に `daemon-state.db` にインポートされて削除されます）。これらのストアを復旧する場合は、データ損失とロールバック計画がレビューされた検証済みのバックアップからのみ行ってください。プロセスの変更には、通常のアプリケーションおよびスタックのライフサイクルコマンドを使用してください。

## アンチパターン {#anti-patterns}

- **デーモン状態 DB を手動で編集すること。** 永続化された状態は、手動で編集可能な JSON ファイルではなく SQLite DB（`~/.omnitron/data/daemon-state.db`）に保存されます。スキーマは変更される可能性があり、直接編集すると次回の再起動が破損するリスクがあります。状態の変更には CLI の使用を優先してください。
- **同じ `~/.omnitron/` に対して 2 つのデーモンを実行すること。** ロックの奪い合いが発生します。複数のデーモンを実行するには、異なるホームディレクトリが必要です。
- **JWT シークレットなしで TCP ポートを公開すること。** ポートに到達できる誰でも、少なくとも検査を実行でき、デフォルトロールでは操作や管理まで可能になります。ポート `9700` を開放する前に認証を設定してください。
- **`kill` を日常的に使用すること。** 強制終了はグレースフルシャットダウンをスキップするため、保留中のログが失われたり、子プロセスの親が init に付け替えられたりする可能性があります。まず `down` を使用してください。
- **デーモン実行中にロックファイルを削除すること。** その後 2 つのデーモンが同時に起動できるようになり、状態の不整合を引き起こします。

## ソースランタイムの更新 {#updating-a-source-runtime}

結合モード（coupled mode）では、デーモンがアプリケーションプロセスを直接監視します。デーモンを置き換えるには、管理されたメンテナンスウィンドウが必要です。常駐所有者（resident owner）は、バックエンドの更新中も実行中のアプリケーションを保持できます。[ハンドオフ手順](./backend-handoff.md)を選択する前に、報告されている実行モードを確認してください。

1. アクティブなビルド、有効なスタック、アプリケーションの状態、およびリモートノードのプロセス ID を記録します。ロールバックに必要なデーモン構成、アカウントデータベース、プロジェクトレジストリ、ランタイム依存関係、およびビルドを保存します。永続データボリュームと既存の実験登録は保持してください。
2. ターゲットリビジョンを別途ビルドして検証します。リポジトリの正確な `packageManager` バージョンを使用し、インストール済みサービスで使用される Node 実行可能ファイルでネイティブ依存関係をテストします。パッケージマネージャーは、そのサービスから利用可能な永続パスに保持してください。
3. 監視対象のチェックアウトを置き換える前に OS スーパーバイザーをアンロードします。所有されているアプリケーションプロセスが停止するまで待機します。クリーンな作業コピーをファストフォワードし、検証済みのロックファイルからインストールします。他のブランチやローカル構成は保持してください。
4. 各ソースアプリケーションのアダプターと Titan を、凍結されたロックファイルからインストールします。これらは 1 つの物理的な Titan パッケージに解決される必要があります。デーモンは独自の SDK を使用できます。古いインストールをアップグレードする場合は、アクティブな所有者の機能を確認してください。公開済みのデプロイでは、ピン留めされたフレームワークアーティファクトが使用されます。
5. 同じリビジョンからデーモンと Console をビルドし、その後 OS 監視を復元します。有効な各スタックとその子プロセスを、保存したベースラインと照合して確認します。デーモンが応答しているからといって、そのアプリケーションの起動が完了しているとは限りません。
6. Console を再読み込みし、[アクセス制御](./access.md)、[SSH ホスト ID とセッション](./terminal.md)、アプリケーションのヘルス、および監査レコードを検証します。ローカルアップグレードの場合、リモートノードプロセスが変更されていないことを確認します。

記録されたパッケージツリーが利用できない場合でも、イミュータブルな実験マニフェストはそのまま保持してください。元の環境を復旧するか、別途登録された実験を作成してください。古いハッシュを変更すると、再現性が損なわれます。


### 実行ハンドオフ: アーキテクチャ境界 {#execution-handoff-architecture-boundary}

結合モードでは、制御デーモンが Titan PM スーパーバイザー、fork IPC チャネル、ワーカースレッド、およびアプリケーションルーティングを所有します。fork ワーカーは親の切断時に終了し、親死亡ウォッチドッグ（parent-death watchdog）とコールドスタートジャニター（cold-start janitor）がその所有権を強制します。単に `stopAll` を無効にしたり PID を再利用したりするだけでは、インプロセスワーカーを失うか、管理外のプロセスを生み出すことになります。

常駐モードでは、別途監視される実行所有者が Titan PM を使用して、バックエンドの置き換えをまたいでアプリケーションプロセス、スレッド、再起動ポリシー、ログキャプチャ、メトリクス、および子レジストリを管理します。Omnitron はプロジェクトのオーケストレーションと RBAC を保持し、認証されたローカルの Netron RPC を通じて通信します。コントローラーがアタッチする前に、プライベートソケットと永続的なホスト ID を検証する必要があります。PID が存在することだけでは ID の証明になりません。

所有権の移譲には、単調増加するフェンシングエポックと 1 つのアクティブなライターが必要です。新しいコントローラーを準備し、その望ましい構成をホストの実際のレジストリと照合してから、ライターリースをアトミックに移譲します。コマンドにはエポックと操作 ID が含まれ、ホストは古いライターを拒否して再試行の重複を排除します。コントローラーが停止しても既存の作業は監視されたままになりますが、認可と所有権を検証できるようになるまで新しい変更操作は停止します。テレメトリには境界付きの観測可能なバッファーがあり、サイレントに失われるのではなく確認応答付きで再開されます。

機能の検査、候補の準備、コントローラーの切り替え、およびロールバックの検証には、[バックエンドハンドオフ手順](./backend-handoff.md)を使用してください。既存の結合ワーカーの移行には、1 回の管理された再起動が必要です。すでに実行ホストによって所有されているワーカーのみが、その後の制御デーモンの更新を乗り越えて存続できます。イミュータブルなアプリケーションランタイムと実験登録は、コントローラーのアップグレードとは分離して維持する必要があります。

## 関連項目 {#see-also}

- [アーキテクチャ](./architecture.md) — デーモンが全体像のどこに位置するか
- [オーケストレーター](./orchestrator.md) — デーモンがアプリを引き渡す先
- [サービスリファレンス](./services-reference.md) — 35 個すべてのデーモン RPC サービス（インポートされた `Health` を含めると 36 個、さらにホストローカルの `OmnitronPreservedDataOwner`）
- [CLI](./cli.md) — このデーモンと通信するすべてのコマンド
