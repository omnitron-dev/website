---
sidebar_position: 4
id: "ja/omnitron/daemon"
slug: "/ja/docs/omnitron/daemon"
title: "デーモン"
description: "長期稼働するスーパーバイザー ― そのライフサイクル、状態管理、および RPC サーフェス。"
locale: "ja"
canonicalId: "omnitron/daemon"
canonicalSha256: "cfe593c26e9bbd78"
---

# デーモン {#daemon}

バックエンドは CLI、Console、およびメッシュへの通信を提供します。デフォルトの結合モード（coupled mode）では、アプリケーションプロセスも管理下に置きます。オプトインの常駐実行（resident execution）では、これらのプロセスを別のオーナーに保持することで、アプリケーションを再起動せずにバックエンドを置き換えることができます。初期メンテナンスウィンドウ、サポート対象環境、アーティファクト検証、および復旧については、[バックエンドの置き換え](./backend-handoff.md)を参照してください。

以下のライフサイクルは結合モードについて説明しています。常駐モードでは、バックエンドを終了してもオーナーは維持されますが、明示的なシャットダウンを実行するとアプリケーションも停止します。

`src/daemon/` に対して検証済みです：

:::filetree{title="daemon/"}
- `daemon.ts` — メインデーモンクラス
- `daemon.rpc-service.ts` — Netron 向けサービス
- `daemon.module.ts` — Titan モジュールのワイヤリング
- `daemon-client.ts` — 型付き RPC クライアント（CLI が使用）
- `daemon-entry.ts` — スタンドアロンエントリーポイント
- `daemon-scheduler.ts` — 定期タスクスケジューラ
- `pid-manager.ts` — PID ファイルロックと生存確認スイープ
- `daemon-state-store.service.ts` — トランザクション対応 SQLite 状態ストレージ
- `state-store.ts` — アプリケーションスナップショットおよび実行インテント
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

マスターは Titan がプロバイダーを先行初期化する前にコントロールプレーン用データベースを準備します。フォアグラウンド CLI、デタッチド CLI、およびネイティブスーパービジョンはこのパスを共有しています。`OMNITRON_DATABASE_URL` が設定されている場合は、ローカルの PostgreSQL コンテナを作成せず、指定されたデータベースを使用します。`--no-infra` は Docker のプロビジョニングをスキップしますが、共有の Kysera マイグレーションランナーを通じてマスタースキーマの初期化は実行します。スレーブは SQLite のライフサイクルを維持し、PostgreSQL には接続しません。

バックエンドのハンドオフ時、このステージはスキーマ互換性の検証のみを行い、プロビジョニングやマイグレーションは実施しません。データベースまたはマイグレーションの失敗が発生すると、常駐オーナーの取得やリスナーの公開前に起動を停止し、起動診断情報に具体的な原因を記録します。バックエンドを置き換える前に、あらかじめスキーマ変更を準備しておいてください。

`omnitron up` はデタッチドデーモンを起動し、子プロセスおよび IPC イベントループの参照を両方とも解放します。CLI は準備完了チェックの後に終了し、デーモンは稼働を継続します。起動時の標準エラー出力（stderr）は、RPC が利用可能になる前の失敗も含め、コマンドが報告するブートログに追記されます。

Nodes API は、登録されているすべてのノードに対して `getNodeDaemonStatus`、`getNodeDaemonHealth`、および `getNodeDaemonMetrics` を公開しています。ローカルリクエストは CLI と同じライブデーモンリーダーを使用し、リモートリクエストは認証済みメッシュを使用します。`reachable: false` には失敗理由が含まれ、応答は返されません。これは健全性の判定ではなく、リモートでの失敗がローカルノードのデータにフォールバックされることもありません。

### 起動中のシャットダウン {#shutdown-during-startup}

デーモンは Titan がシグナルハンドラーを設定する前にクリーンアップ処理を登録します。起動中に `SIGTERM` または `SIGINT` が届くと、新しい起動フェーズおよび有効化されたスタックの開始を停止します。Titan の最初のシャットダウンタスクは、現在実行中の起動処理および進行中のヘルスモニターのスポーンや再起動が完了するまで待機してから、クリーンアップによってリソースをクローズします。既存の Titan シャットダウン期限は引き続き適用され、完了できなかった処理は正常なクリーンアップではなくシャットダウン失敗として報告されます。

中断された起動処理では、`daemon.started` や置き換え先バックエンドの準備完了は通知されません。シャットダウンの保留中に実際の処理が失敗した場合、起動診断はエラーのまま残ります。バックエンドのみが終了した場合、常駐オーナーのアプリケーションは実行を継続しますが、明示的な `omnitron down` を実行するとアプリケーションのシャットダウンが要求されます。イベントループ監視およびリロードシグナルハンドラーはバックエンドとともに破棄されます。

## PID マネージャー — `pid-manager.ts` {#pid-manager--pid-managerts}

デーモンロックファイル `~/.omnitron/daemon.pid` を管理します。主な責務は以下のとおりです：

- **起動時の取得（Acquire）**: 排他オープンでファイルに `process.pid` を書き込みます。ファイルが既に存在し、記載されている PID が生存している場合は中断します。
- **署名検証**: PID ファイルには `${process.pid}\n${process.argv[1]}\n`（PID とエントリーポイントスクリプトのパス、`PidManager.currentSignature()`）が記録されます。実行中のプロセスへシグナル（`SIGTERM`/`SIGKILL`）を送信する前に、`PidManager` は OS 上の生存プロセスのライフタイム（`readProcessLifetime(pid)`）を検証し、再利用された PID へ誤ってシグナルを送らないようにします。
- **オンデマンドの古いロッククリーンアップ**: `cleanupStale(socketPath)` は必要に応じて（`omnitron up` や `awaitExit` の実行時など）生存状態とソケットへの到達可能性を確認し、以前の保持プロセスがロックを解放せずにクラッシュしていた場合はロックを回収します。
- `SIGTERM` / `SIGINT` / 正常終了時の **解放（Release）**。

`omnitron up` が「daemon already running」を報告する場合、このチェックが機能しています。

## 状態ストア — `state-store.ts` {#state-store--state-storets}

デーモンの実行インテントを、デーモンの他の状態管理サーフェス（PID ロック、プロジェクトレジストリ、ノードレジストリ、バックアップインデックス）と同じ場所に配置された **SQLite ベースの** Key-Value 行（`DaemonStateStore`、`state_kv` キー `orchestrator:persisted-state`）に永続化します。SQLite の WAL モードトランザクションにより、従来の `fsync` + アトミックリネームによる JSON 方式で対策していた部分書き込み（torn-write）のリスクが解消されます。書き込みは内部の Promise チェーンを通じて直列化されるため、連続した `save()` 呼び出しが交錯することはありません。呼び出し元は同期 API を使用し、実際の書き込みはバックグラウンドで待機されます。

永続化される各アプリケーションエントリには、`name`、`pid`、`status`、`mode`（`classic` | `bootstrap`）、`startedAt`、`restarts`、および `port` が記録されます：

| モード      | 使用条件                                                     | レイアウト                                      |
| ----------- | ------------------------------------------------------------ | ----------------------------------------------- |
| `classic`   | アプリがクラシックランチャー（単一フォーク）で起動された場合 | アプリごとに 1 つの PID + ステータス            |
| `bootstrap` | アプリが PM スーパーバイザー（プロセス単位）で起動された場合 | プロセスごとの PID + ステータス、親アプリが集約 |

**レガシーデータの移行**: SQLite 対応コードの初回起動時、古い `~/.omnitron/state.json` が存在する場合は一度だけ読み込まれ、SQLite の行へ移行された後に削除（unlink）されます。それ以降、この JSON ファイルが再び生成されることはありません。

状態はすべてのステータス遷移（起動、停止、クラッシュ、再起動）のたびに永続化されます。デーモン自体がクラッシュしても行は整合性のある状態に保たれるため、次回起動時にデーモンは状態を復元（rehydrate）し、稼働していたものを再起動します。

### ファイルパーミッションと SQLite ロック {#file-permissions-and-sqlite-locks}

状態、リカバリ証明書、およびログジャーナルは、POSIX システム上ではオーナーのみアクセス可能なディレクトリ（`0700`）およびファイル（`0600`）を使用します。オープン中の SQLite データベースに対するパーミッションチェックでは、別のファイル記述子を開閉することなくメタデータを検査します。パーミッションを厳格化するためだけに開いたものであっても、同じ inode に対する記述子を閉じるとプロセスの SQLite ロックが解除される可能性があるためです（[SQLite ロックガイドライン](https://www.sqlite.org/howtocorrupt.html#_posix_advisory_locks_canceled_by_a_separate_thread_doing_close_)）。

既存のパーミッション修復が必要な場合、Omnitron はシンボリックリンクをたどらない（no-follow）オーナー確認付きの操作を短命な別の Node プロセスで実行し、結果を検証します。すでにプライベート設定になっているデータベースではサブプロセスを起動しません。シンボリックリンクおよび追加のハードリンクは拒否されます。Windows における同等の保護は OS の ACL に依存しており、POSIX モードでは Windows のアクセス制御は確立されません。

稼働中のデータベースには SQLite のオンラインバックアップ API を使用してください。稼働中データベースの WAL/SHM ファイルをコピー、置換、または削除しないでください。メモリ上に保持されたリカバリステータスだけでは有効化の十分な根拠にはなりません。スキーマ遷移には、実行中のバックエンドとオーナーを識別する最新の永続的に読み取り可能な証明書が必要です。`pnpm --filter @omnitron-dev/omnitron test:private-storage` は、コンパイル済みランタイムに対してプロセス間のライター排他制御、繰り返しのリーダー読み取り、コミット済みデータの可視性、およびファイルパーミッションを検証します。CI ビルドは変更を受け入れる前にこのテストを実行します。

## デーモンスケジューラ — `daemon-scheduler.ts` {#daemon-scheduler--daemon-schedulerts}

`titan-scheduler` に登録され、デーモンのライフサイクルに紐づけられた一連の小規模な定期ジョブです。`registerDaemonJobs()` は以下を接続します：

| ジョブ               | 実行間隔                                              | 備考                                                                                       |
| -------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `metrics-collection` | `monitoring.metrics.interval`（デフォルト 5 秒）      | アプリの状態をポーリングし、`titan-metrics` 経由で記録                                     |
| `log-rotation`       | 60 秒                                                 | `LogManager.checkRotation`                                                                 |
| `session-cleanup`    | 5 分                                                  | マスターのみ（認証サービス / PG が必要）                                                   |
| `alert-evaluation`   | `monitoring.healthCheck.interval`（デフォルト 15 秒） | マスターおよびスレーブ（受け入れ時に即座に実行し、その後 `healthCheckInterval` ごとに実行） |
| `fleet-heartbeat`    | `monitoring.healthCheck.interval`（デフォルト 15 秒） | マスターのみ（PG が必要）                                                                  |

認証・アラート・フリートサービスが接続されていないスタンドアロンのシングルノード構成では、マスター専用ジョブはスキップされます。

## デーモン設定 {#daemon-configuration}

デーモン独自の設定（プロジェクトやエコシステムの設定ではありません）は、`DEFAULT_DAEMON_CONFIG` オブジェクトに格納されており、ほとんどの運用者は触れる必要がありません。設定値は以下のとおりです。

| フィールド                            | デフォルト値                                            |
| ------------------------------------ | ------------------------------------------------------- |
| `socketPath`                         | `~/.omnitron/daemon.sock`                               |
| `port` (TCP)                         | `9700`                                                  |
| `host` (TCP)                         | `127.0.0.1`                                             |
| `httpPort`                           | `9800`                                                  |
| `pidFile`                            | `~/.omnitron/daemon.pid`                                |
| `stateFile`                          | `~/.omnitron/state.json`                                |
| `logDir`                             | `~/.omnitron/logs`                                      |
| `role`                               | `master`                                                |
| `cluster.enabled`                    | `false`                                                 |
| `cluster.discovery`                  | `postgres`                                              |
| `cluster.clusterId`                  | `'default'`                                             |
| `cluster.leaseTtlMs`                 | `15 000 ms`                                             |
| `cluster.heartbeatInterval`          | `2 000 ms`                                              |
| `secrets.provider`                   | `file`（SQLite `daemon-state.db` 内のライブボールト）    |
| `secrets.path`                       | `~/.omnitron/secrets.enc`（レガシーインポートパス）      |
| `healthMonitor.intervalMs`           | `60 000`（1 回/分）                                      |
| `healthMonitor.concurrency`          | `20`                                                    |
| `healthMonitor.offlineTimeoutMs`     | `90 000`                                                |
| `healthMonitor.startupTimeoutMs`     | `120 000`                                               |
| `healthMonitor.pingEnabled`          | `true`（`pingTimeout` `5 000`、`sshTimeout` `10 000`、`omnitronCheckTimeout` `15 000`） |
| `healthMonitor.retentionDays`        | `90`（稼働履歴）                                         |
| `healthMonitor.uptimeIntervalMs`     | `86 400 000`（バーセグメントあたり 24 時間）             |

`omnitron up` の CLI フラグ、またはデーモン設定ファイルで上書きできます（高度な設定であり、プロジェクトのエコシステム設定には含まれません）。

### Console のリクエスト制限 {#console-request-limits}

デーモンは HTTP と WebSocket 間で 1 つの Netron リミッターを共有します。デーモン設定で `requestRateLimit` を構成してください。デフォルト値は 60 秒間のウィンドウあたりクライアントごとに 3,000 リクエスト、合計 6,000 リクエストです。トランスポートを切り替えたり別のタブを開いたりしても、同じ許容量が消費されます。レガシーの `httpRateLimit` 設定も両方のリスナーに適用されます。両方の設定が存在する場合は、`requestRateLimit` が優先されます。

Console ゲートウェイは、HTTP および WebSocket 上の `X-Forwarded-For` と `X-Real-IP` を上書きします。デフォルトの `trustProxy: false` では、同じプロキシの背後にあるクライアントはそのソケットアドレスの許容量を共有します。`trustProxy: true` は、アップストリームリスナーへのアクセスがその信頼済みプロキシに制限されている場合にのみ設定してください。ローカルの管理用 Unix ソケットには独自の OS アクセス境界があります。[Netron のリクエストバジェット](../titan/netron/transports.md#share-a-request-budget-across-http-and-websocket)

## RPC サーフェス — `OmnitronDaemon` サービス {#rpc-surface--omnitrondaemon-service}

デーモンは Netron バス上に `@Service({ name: 'OmnitronDaemon' })` を登録します。[`src/daemon/daemon.rpc-service.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.43/apps/omnitron/src/daemon/daemon.rpc-service.ts) にて確認済みです。

デーモンはリクエストごとに以下のロールを確認します。

| ロール | メンバー | メソッド |
| ------------ | ------------------------------------ | ----------------------------------------------------------------------- |
| コントロールプレーン読み取り | `viewer`、`operator`、`admin`、認証済み `service_role` | `list`, `getApp`, `status`, `getMetrics`, `getHealth`, `getLogs`, `inspect`, `inspectInstalledArtifacts`, `getDependencyGraph`, `getWatchStatus`, `inspectSourceWatch` |
| コントロールプレーン操作 | `operator`、`admin`、認証済み `service_role` | `getEnv`（マスクされた値）、`attestApplicationOwner` |
| `operator`   | `operator`、`admin`                  | `startApp`, `startAll`, `stopApp`, `stopAll`, `restartApp`, `restartAfterChange`, `restartAll`, `reloadApp`, `scale`, `enableWatch`, `disableWatch`, `suspendSourceWatch`, `resumeSourceWatch` |
| `admin`      | `admin` のみ                         | `shutdown`, `reloadConfig`, `setMetricsEnabled`, `exec`, `revealEnv` |
| anonymous    | ソケットアクセス権を持つ任意のユーザー | `ping`（allowAnonymous） |

### 用途別メソッド {#methods-by-intent}

#### アプリケーションライフサイクル（`operator`） {#app-lifecycle-operator}

| メソッド                                                        | 戻り値                           |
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

`scale` には、明示的に宣言されたプールプロセスと正の安全整数（safe integer）が必要です。既存の `ProcessInfoDto` を返し、選択されたプールの観測された `instances` と変更されていない `declaredInstances` については `processes` を読み取ります。リサイズは再起動まで持続し、自動スケーリングは有効のまま維持されます。オーナーはプールに設定された境界を強制し、`processPoolResize@1` をアドバタイズしている必要があります。古いオーナーは変更前に拒否します。このオプション機能は、オーナーが変更されない場合のバックエンド更新を妨げるものではありません。

`restartAfterChange` は、SDK ウォッチモードで使用される自動ソース更新操作です。`getWatchStatus()` で観測された正規のアプリケーション名、世代、および宣言リビジョンを指定してください。実行オーナーは `sourceRefresh@1` をアドバタイズしている必要があり、古いバインディング、無効化されたウォッチ、および固定（pinned）リリースアプリケーションは再起動前に拒否されます。レスポンスはオーナーの正確な `SourceRefreshReceipt`（`{ process, source }`）です。`process` は新しいオンライン世代を確認し、`source` には同じ世代とその `name`、`directory`、`definitionRevision` が含まれます。後のインベントリ読み取りをこの確認応答の代わりに使用してはなりません。ビルドの成功だけでは、アプリケーションがそれをロードしたことの証明にはなりません。アプリケーションのヘルスプローブは更新レシートとは別個のままです。

#### インスペクション（`viewer`） {#inspection-viewer}

| メソッド                                                        | 戻り値                           |
| --------------------------------------------------------------- | -------------------------------- |
| `list()`                                                        | `ProcessInfoDto[]`               |
| `getApp({ name })`                                              | `ProcessInfoDto`                 |
| `status()`                                                      | `DaemonStatusDto`                |
| `getMetrics({ name? })`                                         | `AggregatedMetricsDto`           |
| `getHealth({ name? })`                                          | `AggregatedHealthDto`            |
| `getLogs({ name?, lines? })`                                    | `LogEntryDto[]`                  |
| `inspect({ name })`                                             | `AppDiagnosticsDto`              |
| `inspectInstalledArtifacts({ names })`                          | アプリケーションごとのインストール済みアーティファクトの証跡 |
| `getDependencyGraph({ name })`                                  | グラフオブジェクト               |
| `inspectSourceWatch({ name })`                                  | アプリケーションの現在のソース観測情報と最新のオーナーレシート |
| `getWatchStatus()`                                              | `{ enabled, watching, apps: WatchedApplication[] }` |

#### オーナーおよび環境変数のインスペクション {#owner-and-environment-inspection}

`attestApplicationOwner({ owner: { id, pid, startedAt }, epoch })` は、観測されたオーナーのクリーンなビルドスタンプを返します。ノードはアクティブなコントローラーリースを確認します。レガシーオーナーの場合は、リースを再確認する前に監視対象プロセスとシールドランタイムを検証します。通常のステータスポーリングではディスクスキャンは行われません。[アプリケーションリリースのアドミッション](./releases.md#build-and-inspect) を参照してください。

`getEnv({ name })` はマスクされた環境変数の値を返します。`revealEnv({ name })` には管理者権限が必要であり、監査データベースが書き込みを確認した後にのみ平文の値を返します。監査ストレージを持たないノードでも、マスクされた値は引き続き返却できます。

#### ウォッチ制御（`operator`） {#watch-control-operator}

| メソッド                                                        | 戻り値                           |
| --------------------------------------------------------------- | -------------------------------- |
| `enableWatch({ apps? })`                                        | `{ watching: WatchedApplication[] }` |
| `suspendSourceWatch`                                            | 1 つのアプリケーションの観測を保留し、そのレシートを返します |
| `resumeSourceWatch`                                             | そのレシートで識別される登録を復元します |
| `disableWatch()`                                                | `{ success: boolean }`           |

#### 管理（`admin`） {#admin-admin}

| メソッド                                                        | 戻り値                           |
| --------------------------------------------------------------- | -------------------------------- |
| `shutdown({ force? })`                                          | `{ success: boolean }`           |
| `reloadConfig()`                                                | `{ success: boolean }`           |
| `setMetricsEnabled({ name?, enabled })`                         | `{ success: boolean }`           |

#### ハートビート（anonymous） {#heartbeat-anonymous}

| メソッド                                                        | 戻り値                           |
| --------------------------------------------------------------- | -------------------------------- |
| `ping()`                                                        | `{ uptime, version, pid }`       |

#### RPC プラミング（`admin`） {#rpc-plumbing-admin}

| メソッド                                                        | 戻り値                           |
| --------------------------------------------------------------- | -------------------------------- |
| `exec({ name, service, method, args })`                         | `unknown`（呼び出されたメソッドが返す任意の値） |

`exec` は、`omnitron exec api users findById u_42` がルーティングされる先です。これは **admin 限定（admin-gated）** です — 管理下のアプリ上で任意のメソッドを呼び出す操作は特権操作となります。

## 認証フロー {#auth-flow}

認証はトランスポート間で意図的に分割されています。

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

Unix ソケットでの認証バイパスは **意図的な仕様** です。ファイルモード `0o600` により、デーモンの UID のみが開けるようになっています。OS がソケットへの書き込みを信頼している場合、デーモンはそのリクエストを信頼します。TCP および HTTP では常に JWT が必須です。

## デーモンクライアント — `daemon-client.ts` {#daemon-client--daemon-clientts}

オペレーター API は、`@omnitron-dev/omnitron/operations` を通じて型付きのローカルクライアントを公開しています。このクライアントはデーモン所有者の Unix ソケットに接続し、ローカル CLI と同じ権限を持ちます。ブラウザーコードではなく、オペレーターホスト上で使用してください。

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

ローカルおよびフリートの TCP クライアントは、接続ライフタイムの処理を共有しています。並行呼び出しは 1 つの接続試行を共有し、保持されたサービスハンドルはバックエンドの置き換え後に再接続します。接続、到達可能性確認、およびティアダウンにはそれぞれ個別の制限時間が設定されています。処理中の応答が失われた場合、再実行せずに呼び出しを拒否します。
`@omnitron-dev/omnitron/operations` は、ホストの自動化や機能チェック向けに `LONG_REQUEST_TIMEOUT`、`assertExecutionCapabilities`、`PLATFORM_PROBE`、`parsePlatformProbe`、`planProvisioning`、`summariseProvisioning`、`compileCustomRoutes` もエクスポートしています。バックエンドの置き換えをまたいでクライアントを保持するアプリケーションをアップグレードする前に、[長寿命 RPC クライアント](./backend-handoff.md#long-lived-rpc-clients)を参照してください。

## 自動再起動とバックオフ {#auto-restart-and-backoff}

アプリケーションはエコシステムの `supervision` 設定を継承します。特定のアプリに対して上書きするには、`apps[].restartPolicy` を使用します。デフォルトでは、ローリング 60 秒ウィンドウ内に最大 5 回の自動再起動を開始できます。初回のリトライは 1 秒待機します。同じウィンドウ内のそれ以降のリトライでは、最大 30 秒までの指数バックオフを使用します。
自動リトライを無効にするには、アプリの再起動ポリシーで `maxRestarts: 0` または `enabled: false` を設定します。

クラシックスクリプトがリトライを使い果たして再び失敗した場合、所有者はそのアプリを `crashed` としてマークし、`app:escalated` を発行して、新しいバジェットで再試行するまで 10 分間待機します。Titan が監視する子プロセスの場合、バジェットを使い切るとその子プロセスの自動復旧は終了します。重要な子プロセスの障害は、そのスーパーバイザーにエスカレーションされます。

バックオフ中またはクールダウン中に保留中の起動をキャンセルするには、`omnitron stop <app>` を使用します。新しい開始がリクエストされるまで、アプリは停止状態のままになります。準備ができたら、`omnitron start <app>` を実行します。停止したスタックのアプリケーションをまとめて復元するには、`omnitron stack start <project> <stack>` を使用します。

## 障害シナリオ {#failure-scenarios}

| シナリオ                                  | デーモンの動作                                              |
| ----------------------------------------- | ----------------------------------------------------------------- |
| 停止リクエスト中にクラシックアプリが終了した | アプリを停止済みとしてマークします                                            |
| クラシックアプリが予期せず終了した            | 終了を記録し、設定された再起動ポリシーを適用します           |
| 子プロセスがハングした（ハートビートなし）        | ヘルスプローブが失敗し、猶予期間の後に再起動します                    |
| デーモン自体がクラッシュした                     | systemd / launchd が再起動し、永続化された SQLite 状態が再ハイドレーションされます     |
| ロックファイルの PID は生存しているがデーモンがハングしている    | `omnitron kill` でロックを強制削除します                            |
| 2 つの `omnitron up` が競合した                    | 2 番目が PID ロックの取得に失敗し、エラーで終了します                       |
| 状態の永続化時にストレージ障害が発生した          | error レベルでログを記録し、インメモリ状態は継続し、次のフラッシュで再試行します      |
| ディスク容量がいっぱいになった                                 | 状態の永続化とログが明確にエラーとして失敗します                              |
| クラスター分断（cluster.enabled）       | 分断されたコントローラーは PostgreSQL リース権限を失ってフォロワーに降格し、ワーカーはフェンシングされていない操作や古いエポックの操作を拒否します（[クラスターフェイルオーバー](./cluster.md#connectivity-loss-and-database-failover)を参照） |

## 運用ランブック {#operating-runbook}

| 目的                                  | コマンド                                          |
| ------------------------------------- | ------------------------------------------------ |
| デーモンが稼働しているか確認する                     | `omnitron ping`                                  |
| 現在何が実行中か確認する             | `omnitron status` / `omnitron --json status`    |
| 強制シャットダウンする                        | `omnitron down`（グレースフル）または `omnitron kill`（強制） |
| 変更されたデーモン起動ポリシーを適用する   | [バックエンドの置き換え](./backend-handoff.md)を準備・レビューするか、再起動をスケジュールします |
| ロックの保持者を確認する                   | `cat ~/.omnitron/daemon.pid`                     |
| 置き換え / 復旧状態を確認する    | `omnitron backend status` |

プロセスをリセットするために `daemon-state.db` を削除しないでください。ここにはプロジェクトおよびノードの登録情報、暗号化されたシークレットボールト（`state_kv`）、実行インテント、およびバックアップインデックスが保持されています（レガシーの `secrets.enc` ファイルが存在する場合は、初回読み込み時に `daemon-state.db` にインポートされて削除されます）。これらのストアの復旧は、データ損失およびロールバック計画をレビューした上で、検証済みバックアップからのみ行ってください。プロセスの変更には通常のアプリケーションおよびスタックのライフサイクルコマンドを使用してください。

## アンチパターン {#anti-patterns}

- **デーモン状態 DB を手動で編集する。** 永続化された状態は、手動編集可能な JSON ファイルではなく SQLite DB（`~/.omnitron/data/daemon-state.db`）に保存されます。スキーマは変更される可能性があり、直接操作すると次回の再起動が壊れるリスクがあります。状態の変更には CLI を使用してください。
- **同じ `~/.omnitron/` に対して 2 つのデーモンを実行する。** 両者がロックを巡って競合します。複数のデーモンを実行するには、異なるホームディレクトリが必要です。
- **JWT シークレットなしで TCP ポートを公開する。** ポートに到達できる誰でも、少なくとも閲覧が可能になり、デフォルトロールでは操作や管理まで行えてしまいます。ポート `9700` を開く前に認証を設定してください。
- **`kill` を日常的に使用する。** 強制終了ではグレースフルシャットダウンがスキップされるため、保留中のログが失われたり、子プロセスが init に再親付け（reparent）されたりする可能性があります。まず `down` を使用してください。
- **デーモンの実行中にロックファイルを削除する。** 2 つ目のデーモンが後から起動できる状態になり、状態の不整合を引き起こします。

## ソースランタイムの更新 {#updating-a-source-runtime}

結合（coupled）モードでは、デーモンがアプリケーションプロセスを直接監視します。デーモンを置き換えるには、計画されたメンテナンスウィンドウが必要です。常駐（resident）所有者は、バックエンドの更新をまたいで実行中のアプリケーションを保持できます。[ハンドオフ手順](./backend-handoff.md)を選択する前に、報告された実行モードを確認してください。

1. アクティブなビルド、有効なスタック、アプリケーションの状態、およびリモートノードのプロセス ID を記録します。ロールバックに必要なデーモン設定、アカウントデータベース、プロジェクトレジストリ、ランタイム依存関係、およびビルドを保存します。永続データボリュームと既存の実験登録は保持してください。
2. ターゲットリビジョンを別途ビルドして検証します。リポジトリの厳密な `packageManager` バージョンを使用し、インストールされたサービスで使用される Node 実行ファイルでネイティブ依存関係をテストします。パッケージマネージャーは、そのサービスから利用可能な永続パスに配置してください。
3. 監視対象のチェックアウトを置き換える前に、OS スーパーバイザーをアンロードします。所有しているアプリケーションプロセスが停止するまで待機します。クリーンな作業コピーを早送り（fast-forward）し、検証済みのロックファイルからインストールします。他のブランチやローカル設定は保持してください。
4. 各ソースアプリケーションのアダプターと Titan を、凍結された（frozen）ロックファイルからインストールします。これらは物理的に 1 つの Titan パッケージに解決される必要があります。デーモンは独自の SDK を使用できます。古いインストールをアップグレードする場合は、アクティブな所有者の機能を確認してください。公開済みデプロイでは、ピン留めされたフレームワークアーティファクトが使用されます。
5. 同じリビジョンからデーモンと Console をビルドし、OS による監視を復元します。有効な各スタックとその子プロセスを、保存したベースラインと照合して確認します。デーモンが応答しているからといって、アプリケーションの起動が完了しているとは限りません。
6. Console をリロードし、[アクセス制御](./access.md)、[SSH ホスト ID とセッション](./terminal.md)、アプリケーションのヘルス、および監査レコードを検証します。ローカルアップグレードの場合、リモートノードのプロセスが変更されていないことを確認します。

記録されたパッケージツリーが利用できない場合でも、イミュータブルな実験マニフェストはそのまま保持してください。元の環境を復旧するか、別途登録された実験を作成してください。古いハッシュを変更すると、再現性が失われます。


### 実行ハンドオフ：アーキテクチャの境界 {#execution-handoff-architecture-boundary}

結合モードでは、制御デーモンが Titan PM スーパーバイザー、fork IPC チャネル、ワーカースレッド、およびアプリケーションルーティングを所有します。fork ワーカーは親の切断時に終了します。親プロセス終了ウォッチドッグとコールドスタートジャニターが、その所有権を強制します。単に `stopAll` を無効にしたり PID を再利用したりすると、インプロセスワーカーが失われるか、管理対象外のプロセスが生じることになります。

常駐モードでは、別途監視される実行所有者が Titan PM を使用し、バックエンドの置き換えをまたいでアプリケーションプロセス、スレッド、再起動ポリシー、ログキャプチャ、メトリクス、および子レジストリを管理します。Omnitron はプロジェクトのオーケストレーションと RBAC を保持し、認証されたローカル Netron RPC を通じて通信します。コントローラーをアタッチするには、プライベートソケットと永続的なホスト ID を事前に検証する必要があります。PID の存在だけでは ID の証明にはなりません。

所有権の移譲には、単調増加するフェンシングエポックと単一のアクティブライターが必要です。新しいコントローラーを準備し、その望ましい設定をホストの実際のレジストリと照合（reconcile）してから、ライターリースをアトミックに移譲します。コマンドにはエポックと操作 ID が含まれ、ホストは古いライターを拒否してリトライを重複排除します。コントローラーが停止しても既存の作業は監視されたまま維持され、認可と所有権を検証できるようになるまで新しい変更のみが停止します。テレメトリには境界付きの観測可能なバッファーがあり、サイレントな欠損ではなく確認応答（acknowledgement）付きで再開されます。

機能の検査、候補の準備、コントローラーの切り替え、およびロールバックの検証には、[バックエンドハンドオフ手順](./backend-handoff.md)を使用してください。既存の結合ワーカーを移行するには 1 回の計画的な再起動が必要です。実行ホストによってすでに所有されているワーカーのみが、その後の制御デーモン更新後も存続できます。イミュータブルなアプリケーションランタイムと実験登録は、コントローラーのアップグレードから分離したままにする必要があります。

## 関連項目 {#see-also}

- [アーキテクチャ](./architecture.md) — 全体像におけるデーモンの位置づけ
- [オーケストレーター](./orchestrator.md) — デーモンがアプリを引き渡す先
- [サービスリファレンス](./services-reference.md) — 全 35 個のデーモン RPC サービス（インポートされた `Health` を含めると 36 個、さらにホストローカルの `OmnitronPreservedDataOwner`）
- [CLI](./cli.md) — このデーモンと通信するすべてのコマンド
