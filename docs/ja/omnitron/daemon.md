---
sidebar_position: 4
id: "ja/omnitron/daemon"
slug: "/ja/docs/omnitron/daemon"
title: "デーモン"
description: "常駐スーパーバイザー — ライフサイクル、状態管理、および RPC サーフェスについて説明します。"
locale: "ja"
canonicalId: "omnitron/daemon"
canonicalSha256: "3668e8ff6a657443"
---

# デーモン {#daemon}

バックエンドは CLI、Console、およびメッシュにサービスを提供します。デフォルトの結合（coupled）モードでは、アプリケーションプロセスも所有します。オプトインの常駐（resident）実行では、これらのプロセスを別のオーナーに保持するため、アプリケーションを再起動せずにバックエンドを置き換えることができます。初期のメンテナンスウィンドウ、サポート対象環境、アーティファクトの検証、およびリカバリについては、[バックエンドの置き換え](./backend-handoff.md)を参照してください。

以下のライフサイクルは結合モードについて説明しています。常駐モードでは、バックエンドが退役してもオーナーは維持されます。ただし、明示的なシャットダウンでは引き続きアプリケーションが停止されます。

`src/daemon/` に対して検証済み：

:::filetree{title="daemon/"}
- `daemon.ts` — メインデーモンクラス
- `daemon.rpc-service.ts` — Netron 向けサービス
- `daemon.module.ts` — Titan モジュール配線
- `daemon-client.ts` — 型付き RPC クライアント（CLI が使用）
- `daemon-entry.ts` — スタンドアロンエントリーポイント
- `daemon-scheduler.ts` — 定期タスクスケジューラー
- `pid-manager.ts` — PID ファイルロックと生存確認スイープ
- `daemon-state-store.service.ts` — トランザクション対応 SQLite 状態ストレージ
- `state-store.ts` — アプリケーションスナップショットと実行インテント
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

マスターは Titan がプロバイダーを先行初期化（eagerly initialize）する前にコントロールプレーンデータベースを準備します。フォアグラウンド CLI、デタッチド CLI、およびネイティブスーパービジョンはこのパスを共有します。`OMNITRON_DATABASE_URL` が設定されている場合は、ローカルの PostgreSQL コンテナを作成せずに指定されたデータベースを使用します。`--no-infra` は Docker のプロビジョニングをスキップしますが、共有 Kysera マイグレーションランナーを通じてマスタースキーマの初期化は引き続き実行します。スレーブは独自の SQLite ライフサイクルを維持し、PostgreSQL には接続しません。

バックエンドハンドオフ中、このステージではスキーマ互換性の検証のみを行い、プロビジョニングやマイグレーションは実行しません。データベースまたはマイグレーションの失敗が発生すると、常駐オーナーの取得やリスナーの公開前に起動が停止され、具体的な原因が起動診断に保持されます。バックエンドを置き換える前にスキーマ変更を準備してください。

`omnitron up` はデタッチドデーモンを起動し、子プロセスおよび IPC イベントループの参照を両方とも解放します。CLI はレディネスチェック完了後に終了しますが、デーモンは実行を継続します。RPC が利用可能になる前の失敗を含め、起動時の stderr はコマンドが報告する起動ログに追記されます。

Nodes API は登録済みのすべてのノードに対して `getNodeDaemonStatus`、`getNodeDaemonHealth`、および `getNodeDaemonMetrics` を公開しています。ローカルリクエストは CLI と同じライブデーモンリーダーを使用し、リモートリクエストは認証済みメッシュを使用します。`reachable: false` には失敗理由が含まれ、応答は返されません。これはヘルス判定ではなく、リモートでの失敗がローカルノードのデータにフォールバックすることは決してありません。

### 起動中のシャットダウン {#shutdown-during-startup}

デーモンは Titan がシグナルハンドラーをインストールする前にクリーンアップを登録します。起動中に `SIGTERM` または `SIGINT` が到着すると、新しい起動フェーズおよび有効化されたスタックの開始を停止します。Titan の最初のシャットダウンタスクは、クリーンアップがリソースを閉じる前に、現在進行中の起動処理とインフライトのヘルスモニターの起動または再起動が完了するのを待機します。既存の Titan シャットダウン期限は引き続き適用され、完了できない操作は正常なクリーンアップではなくシャットダウン失敗として報告されます。

中断された起動では `daemon.started` や置き換え後のバックエンドのレディネスは通知されません。シャットダウンの保留中に実際の操作が失敗した場合、起動診断はエラーのまま残ります。バックエンドのみが終了した場合でも、常駐オーナーのアプリケーションは実行を継続します。明示的な `omnitron down` では引き続きアプリケーションのシャットダウンが要求されます。イベントループ監視とリロードシグナルハンドラーはバックエンドとともに破棄されます。

## PID マネージャー — `pid-manager.ts` {#pid-manager--pid-managerts}

デーモンロックファイル `~/.omnitron/daemon.pid` を所有します。責務は以下のとおりです：

- 起動時の**取得**：排他オープンでファイルに `process.pid` を書き込みます。ファイルが存在し、その中の PID がまだ生存している場合は中断します。
- **署名検証**：PID ファイルには `${process.pid}\n${process.argv[1]}\n`（PID とエントリーポイントスクリプトパス、`PidManager.currentSignature()`）が記録されます。実行中のプロセスにシグナル（`SIGTERM`/`SIGKILL`）を送信する前に、`PidManager` は稼働中の OS プロセス生存時間（`readProcessLifetime(pid)`）を検証し、再利用された PID に誤ってシグナルが送られないようにします。
- **オンデマンドの古いロッククリーンアップ**：`cleanupStale(socketPath)` は（`omnitron up` や `awaitExit` の際などに）必要に応じて生存状態とソケットの到達可能性を確認し、以前の保持者がロックを解放せずにクラッシュしていた場合にロックを回収します。
- `SIGTERM` / `SIGINT` / 通常終了時の**解放**。

`omnitron up` が「daemon already running」と報告する場合、発火したのはこのチェックです。

## 状態ストア — `state-store.ts` {#state-store--state-storets}

デーモンの実行意図を **SQLite ベース**のキー/バリュー行（`DaemonStateStore`、`state_kv` キー `orchestrator:persisted-state`）に永続化します。これはデーモンの他の状態領域（PID ロック、プロジェクトレジストリ、ノードレジストリ、バックアップインデックス）と同じ場所に配置されます。SQLite の WAL モードトランザクションにより、従来の `fsync` + アトミックリネームによる JSON 方式で防いでいた書き込み途切れ（torn-write）のリスクが解消されます。書き込みは内部の Promise チェーンを通じてシリアライズされるため、連続した `save()` 呼び出しが交錯することはありません。呼び出し元は同期 API を使用し、実際の書き込みはバックグラウンドで待機されます。

永続化される各アプリエントリには `name`、`pid`、`status`、`mode`（`classic` | `bootstrap`）、`startedAt`、`restarts`、および `port` が記録されます：

| モード | 条件 | レイアウト |
| ----------- | ------------------------------------------------------- | ------------------------------------------------------ |
| `classic` | クラシックランチャー経由で起動されたアプリ（単一フォーク） | アプリごとに 1 つの PID + ステータス |
| `bootstrap` | PM スーパーバイザー経由で起動されたアプリ（プロセスごと） | プロセスごとの PID + ステータス、親アプリが集約 |

**レガシーマイグレーション：** SQLite ベースのコードの初回起動時、古い `~/.omnitron/state.json` が存在する場合は一度だけ読み取られ、SQLite の行へ移行された後にリンク解除（削除）されます。その後、JSON ファイルが再び現れることはありません。

状態はすべてのステータス遷移（起動、停止、クラッシュ、再起動）のたびに永続化されます。デーモン自体がクラッシュしても行は整合性のある状態に保たれ、次回起動時にデーモンは再ハイドレートして実行中だったものを再起動します。

### ファイルパーミッションと SQLite ロック {#file-permissions-and-sqlite-locks}

状態、リカバリ証明書、およびログジャーナルは、POSIX システム上で所有者専用ディレクトリ（`0700`）およびファイル（`0600`）を使用します。開いている SQLite データベースのパーミッションチェックは、別のディスクリプタを開閉せずにメタデータを検査します。同じ inode に対する任意のディスクリプタを閉じると、パーミッションを厳格化するためだけに開いた場合であっても、プロセスの SQLite ロックが解除されてしまう可能性があります（[SQLite ロックに関するガイダンス](https://www.sqlite.org/howtocorrupt.html#_posix_advisory_locks_canceled_by_a_separate_thread_doing_close_)）。

既存のパーミッションを修復する必要がある場合、Omnitron は別個の短命な Node プロセスで no-follow かつ所有者検証済みの操作を実行し、結果を検証します。すでにプライベートなデータベースにはサブプロセスは不要です。シンボリックリンクおよび追加のハードリンクは拒否されます。Windows での同等の保護は OS の ACL に依存します。POSIX モードでは Windows のアクセス制御は確立されません。

ライブデータベースには SQLite のオンラインバックアップ API を使用してください。ライブデータベースの WAL/SHM ファイルをコピー、置換、または削除しないでください。メモリ内に保持されたリカバリステータスだけではアクティベーションの十分な根拠にはなりません。スキーマ遷移には、実行中のバックエンドおよびオーナーを識別する最新かつ永続的に読み取り可能な証明書が必要です。`pnpm --filter @omnitron-dev/omnitron test:private-storage` は、コンパイル済みランタイムに対してプロセス間のライター排他制御、反復リーダー、コミット済みデータの可視性、およびファイルパーミッションを検証します。CI ビルドは変更を受け入れる前にこれを実行します。

## デーモンスケジューラー — `daemon-scheduler.ts` {#daemon-scheduler--daemon-schedulerts}

`titan-scheduler` に登録され、デーモンのライフサイクルに紐付けられた一連の小規模な定期ジョブです。`registerDaemonJobs()` は以下を配線します：

| ジョブ | 実行間隔 | 備考 |
| -------------------- | -------------------------------------------- | -------------------------------------------- |
| `metrics-collection` | `monitoring.metrics.interval`（デフォルト 5 秒） | アプリの状態をポーリングし、`titan-metrics` 経由で記録 |
| `log-rotation` | 60 秒 | `LogManager.checkRotation` |
| `session-cleanup` | 5 分 | マスターのみ（auth サービス / PG が必要） |
| `alert-evaluation` | `monitoring.healthCheck.interval`（デフォルト 15 秒） | マスターおよびスレーブ（アドミッション時に即座に実行し、その後は `healthCheckInterval` ごとに実行） |
| `fleet-heartbeat` | `monitoring.healthCheck.interval`（デフォルト 15 秒） | マスターのみ（PG が必要） |

マスター専用ジョブは、auth / alert / fleet サービスが配線されていないスタンドアロンの単一ノード構成ではスキップされます。

## デーモン設定 {#daemon-configuration}

デーモン自身の設定（プロジェクト設定やエコシステム設定ではありません）は `DEFAULT_DAEMON_CONFIG` オブジェクトに定義されており、ほとんどの運用者はこの設定を直接変更することはありません。各値は以下のとおりです。

| フィールド                           | デフォルト                                            |
| ------------------------------------ | ----------------------------------------------------- |
| `socketPath`                         | `~/.omnitron/daemon.sock`                             |
| `port` (TCP)                         | `9700`                                                |
| `host` (TCP)                         | `127.0.0.1`                                           |
| `httpPort`                           | `9800`                                                |
| `pidFile`                            | `~/.omnitron/daemon.pid`                              |
| `stateFile`                          | `~/.omnitron/state.json`                              |
| `logDir`                             | `~/.omnitron/logs`                                    |
| `role`                               | `master`                                              |
| `cluster.enabled`                    | `false`                                               |
| `cluster.discovery`                  | `postgres`                                            |
| `cluster.clusterId`                  | `'default'`                                           |
| `cluster.leaseTtlMs`                 | `15 000 ms`                                           |
| `cluster.heartbeatInterval`          | `2 000 ms`                                            |
| `secrets.provider`                   | `file`（SQLite `daemon-state.db` 内のライブボルト）   |
| `secrets.path`                       | `~/.omnitron/secrets.enc`（レガシーインポートパス）   |
| `healthMonitor.intervalMs`           | `60 000`（1回/分）                                    |
| `healthMonitor.concurrency`          | `20`                                                  |
| `healthMonitor.offlineTimeoutMs`     | `90 000`                                              |
| `healthMonitor.startupTimeoutMs`     | `120 000`                                             |
| `healthMonitor.pingEnabled`          | `true`（`pingTimeout` `5 000`、`sshTimeout` `10 000`、`omnitronCheckTimeout` `15 000`） |
| `healthMonitor.retentionDays`        | `90`（稼働率履歴）                                    |
| `healthMonitor.uptimeIntervalMs`     | `86 400 000`（バーセグメントあたり24時間）            |

これらの値は `omnitron up` の CLI フラグまたはデーモン設定ファイルで上書きできます（高度な設定であり、プロジェクトのエコシステム設定には含まれません）。

### Console のリクエスト制限 {#console-request-limits}

デーモンは HTTP と WebSocket 間で 1 つの Netron リミッターを共有します。デーモン設定で `requestRateLimit` を構成します。デフォルトでは 60 秒間のウィンドウあたりクライアントごとに 3,000 リクエスト、合計 6,000 リクエストが上限です。トランスポートを切り替えたり別のタブを開いたりしても、同じ許可枠を消費します。レガシーの `httpRateLimit` 設定も両方のリスナーに適用されます。両方の設定が存在する場合は、`requestRateLimit` が優先されます。

Console ゲートウェイは、HTTP および WebSocket 上の `X-Forwarded-For` と `X-Real-IP` を上書きします。デフォルトの `trustProxy: false` の場合、同じプロキシの背後にあるクライアントはそのソケットアドレスの許可枠を共有します。`trustProxy: true` は、アップストリームリスナーへのアクセスがその信頼されたプロキシに制限されている場合にのみ設定してください。ローカルの管理用 Unix ソケットには独自の OS アクセス境界があります。[Netron リクエストバジェット](../titan/netron/transports.md#share-a-request-budget-across-http-and-websocket)

## RPC サーフェス — `OmnitronDaemon` サービス {#rpc-surface--omnitrondaemon-service}

デーモンは Netron バスに `@Service({ name: 'OmnitronDaemon' })` を登録します。詳細は [`src/daemon/daemon.rpc-service.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.45/apps/omnitron/src/daemon/daemon.rpc-service.ts) で確認できます。

デーモンはリクエストごとに以下のロールを確認します。

| ロール               | メンバー                             | メソッド                                                                |
| -------------------- | ------------------------------------ | ----------------------------------------------------------------------- |
| コントロールプレーン読み取り | `viewer`、`operator`、`admin`、認証済み `service_role` | `list`, `getApp`, `status`, `getMetrics`, `getHealth`, `getLogs`, `inspect`, `inspectInstalledArtifacts`, `getDependencyGraph`, `getWatchStatus`, `inspectSourceWatch` |
| コントロールプレーン操作 | `operator`、`admin`、認証済み `service_role` | `getEnv`（マスクされた値）、`attestApplicationOwner` |
| `operator`           | `operator`、`admin`                  | `startApp`, `startAll`, `stopApp`, `stopAll`, `restartApp`, `restartAfterChange`, `restartAll`, `reloadApp`, `scale`, `enableWatch`, `disableWatch`, `suspendSourceWatch`, `resumeSourceWatch` |
| `admin`              | `admin` のみ                         | `shutdown`, `reloadConfig`, `setMetricsEnabled`, `exec`, `revealEnv` |
| 匿名                 | ソケットアクセス権を持つ任意のユーザー | `ping`（allowAnonymous） |

### 目的別メソッド {#methods-by-intent}

#### アプリケーションライフサイクル（`operator`） {#app-lifecycle-operator}

| メソッド                                                        | 戻り値                           |
| --------------------------------------------------------------- | -------------------------------- |
| `startApp({ name })`                                            | `ProcessInfoDto`                 |
| `startAll()`                                                    | `ProcessInfoDto[]`               |
| `stopApp({ name, force?, timeout? })`                           | `{ success: boolean }`           |
| `stopAll({ force? })`                                           | `{ count: number }`              |
| `restartApp({ name })`                                          | `ProcessInfoDto`                 |
| `restartAfterChange({ name, generation, definitionRevision })`  | `SourceRefreshReceipt`           |
| `restartAll()`                                                  | `ProcessInfoDto[]`               |
| `reloadApp({ name })`                                           | `ProcessInfoDto`                 |
| `scale({ name, process, instances })`                           | `ProcessInfoDto`                 |

`scale` には、宣言済みのプールプロセスを明示的に指定することと、正の安全整数が必要です。このメソッドは既存の `ProcessInfoDto` を返します。選択したプールの観測された `instances` と変更されていない `declaredInstances` を確認するには `processes` を参照してください。リサイズは再起動まで持続し、自動スケーリングは有効のまま維持されます。オーナーはプールに設定された上下限を適用し、`processPoolResize@1` をアドバタイズしている必要があります。古いオーナーは変更前にリクエストを拒否します。このオプショナル機能は、オーナーが変更されない場合のバックエンド更新を妨げるものではありません。

`restartAfterChange` は、SDK のウォッチモードで使用される自動ソースリフレッシュ操作です。`getWatchStatus()` で観測された正規のアプリケーション名、世代（generation）、および宣言リビジョンを指定してください。実行オーナーは `sourceRefresh@1` をアドバタイズしている必要があり、古いバインディング、無効化されたウォッチ、および固定リリースのアプリケーションについては再起動前に拒否します。レスポンスはオーナーの正確な `SourceRefreshReceipt`（`{ process, source }`）です。`process` は新しいオンライン世代を確認し、`source` はその同じ世代を `name`、`directory`、`definitionRevision` とともに保持します。後から行うインベントリ読み取りをこの確認応答の代わりに使用してはなりません。ビルドの成功だけでは、アプリケーションがそれを読み込んだことの証明にはなりません。アプリケーションのヘルスプローブは、リフレッシュレシートとは別に扱われます。

#### 検査（`viewer`） {#inspection-viewer}

| メソッド                                                        | 戻り値                           |
| --------------------------------------------------------------- | -------------------------------- |
| `list()`                                                        | `ProcessInfoDto[]`               |
| `getApp({ name })`                                              | `ProcessInfoDto`                 |
| `status()`                                                      | `DaemonStatusDto`                |
| `getMetrics({ name? })`                                         | `AggregatedMetricsDto`           |
| `getHealth({ name? })`                                          | `AggregatedHealthDto`（アプリごとのエントリにはオプションの `observedAt` が含まれます） |
| `getLogs({ name?, lines? })`                                    | `LogEntryDto[]`                  |
| `inspect({ name })`                                             | `AppDiagnosticsDto`              |
| `inspectInstalledArtifacts({ names })`                          | アプリケーションごとのインストール済みアーティファクト証跡 |
| `getDependencyGraph({ name })`                                  | グラフオブジェクト               |
| `inspectSourceWatch({ name })`                                  | アプリケーションの現在のソース観測状態と最後のオーナーレシート |
| `getWatchStatus()`                                              | `{ enabled, watching, apps: WatchedApplication[] }` |

#### オーナーおよび環境検査 {#owner-and-environment-inspection}

`attestApplicationOwner({ owner: { id, pid, startedAt }, epoch })` は、観測されたオーナーのクリーンなビルドスタンプを返します。ノードはアクティブなコントローラーリースを確認します。レガシーオーナーの場合は、リースを再確認する前に監視対象プロセスとシールされたランタイムを検証します。通常のステータスポーリングではディスクスキャンは行われません。[アプリケーションリリースのアドミッション](./releases.md#build-and-inspect)を参照してください。

`getEnv({ name })` はマスクされた環境変数値を返します。`revealEnv({ name })` には管理者権限が必要であり、監査データベースが書き込みを確認した後にのみ平文の値を返します。監査ストレージを持たないノードでも、マスクされた値は引き続き返すことができます。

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

#### ハートビート（匿名） {#heartbeat-anonymous}

| メソッド                                                        | 戻り値                           |
| --------------------------------------------------------------- | -------------------------------- |
| `ping()`                                                        | `{ uptime, version, pid }`       |

#### RPC 配管（`admin`） {#rpc-plumbing-admin}

| メソッド                                                        | 戻り値                           |
| --------------------------------------------------------------- | -------------------------------- |
| `exec({ name, service, method, args })`                         | `unknown`（呼び出されたメソッドが返す任意の値） |

`exec` は、`omnitron exec api users findById u_42` が経由するメソッドです。これは **admin 権限で保護されています** — 管理対象アプリ上の任意のメソッドを呼び出す操作は特権操作であるためです。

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

Unix ソケットでの認証バイパスは**意図的な設計**です。ファイルモード `0o600` により、デーモンの UID のみがソケットを開くことができます。OS がソケットへの書き込みを許可している場合、デーモンはそのリクエストを信頼します。TCP および HTTP では常に JWT が必要です。

## デーモンクライアント — `daemon-client.ts` {#daemon-client--daemon-clientts}

オペレーター API は、`@omnitron-dev/omnitron/operations` を通じて型付きのローカルクライアントを公開しています。このクライアントはデーモン所有者の Unix ソケットに接続し、ローカル CLI と同じ権限を持ちます。ブラウザーコード内ではなく、オペレーターホスト上に保持してください。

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

ローカルクライアントおよびフリート TCP クライアントは、接続ライフタイムの処理を共有します。同時実行される呼び出しは 1 つの接続試行を共有し、保持されたサービスハンドルはバックエンドの置き換え後に再接続します。接続、到達可能性、およびティアダウンには個別の制限時間が設定されています。処理中に応答が失われた場合、呼び出しは再試行（リプレイ）されずに reject されます。また、`@omnitron-dev/omnitron/operations` はホストの自動化、静的アセットの検証、および機能チェックのために、`LONG_REQUEST_TIMEOUT`、`assertExecutionCapabilities`、`PLATFORM_PROBE`、`parsePlatformProbe`、`planProvisioning`、`summariseProvisioning`、`compileCustomRoutes`、および `verifyLocalAssets`（`LocalAssetProof`）もエクスポートしています。バックエンドの置き換えを跨いでクライアントを保持するアプリケーションをアップグレードする前に、[長寿命 RPC クライアント](./backend-handoff.md#long-lived-rpc-clients)を参照してください。

## 自動再起動とバックオフ {#auto-restart-and-backoff}

アプリケーションはエコシステムの `supervision` 設定を継承します。単一のアプリでこれらを上書きするには `apps[].restartPolicy` を使用します。デフォルトでは、60 秒間のローリングウィンドウ内で最大 5 回の自動再起動が開始されます。最初の再試行は 1 秒待機し、同じウィンドウ内のそれ以降の再試行では最大 30 秒までの指数バックオフが使用されます。自動再試行を無効にするには、アプリの再起動ポリシーで `maxRestarts: 0` または `enabled: false` を設定してください。

クラシックスクリプトが再試行回数を使い切って再び失敗した場合、所有者はそのアプリを `crashed` とマークし、`app:escalated` を発行して、新しいバジェットで再試行するまで 10 分間待機します。Titan 監視下の子プロセスでは、バジェットを使い切るとその子プロセスの自動復旧が終了します。クリティカルな子プロセスの障害は、そのスーパーバイザーにエスカレーションされます。

バックオフ中またはクールダウン中に保留中の起動をキャンセルするには `omnitron stop <app>` を使用します。新たな起動が要求されるまで、アプリは停止状態のまま維持されます。準備ができたら `omnitron start <app>` を実行してください。停止したスタックの場合は、`omnitron stack start <project> <stack>` を使用してそのアプリケーション群をまとめて復元します。

## 障害シナリオ {#failure-scenarios}

| シナリオ                                  | デーモンの動作                                                    |
| ----------------------------------------- | ----------------------------------------------------------------- |
| 停止要求中にクラシックアプリが終了した    | アプリを停止済みとしてマークします                                |
| クラシックアプリが予期せず終了した        | 終了を記録し、設定された再起動ポリシーを適用します                |
| 子プロセスがハングした（ハートビートなし）| ヘルスプローブが失敗し、猶予期間の後に再起動します                |
| デーモン自体がクラッシュした              | systemd / launchd が再起動し、永続化された SQLite 状態を再ハイドレートします |
| ロックファイルの PID は生存しているがデーモンがハングしている | `omnitron kill` がロックを強制削除します      |
| 2 つの `omnitron up` が競合した           | 2 番目が PID ロックの取得に失敗し、エラーで終了します             |
| 状態の永続化中にストレージ障害が発生した  | error レベルでログ出力し、インメモリ状態は継続し、次のフラッシュで再試行します |
| ディスク容量がいっぱいになった            | 状態の永続化およびログ出力が明確に失敗します                      |
| クラスター分断（cluster.enabled）         | 分断されたコントローラーは PostgreSQL リース権限を失ってフォロワーに降格し、ワーカーはフェンシングされていない操作や古いエポックの操作を拒否します（[クラスターフェイルオーバー](./cluster.md#connectivity-loss-and-database-failover)を参照） |

## 運用ランブック {#operating-runbook}

| 目的                                     | コマンド                                                   |
| ---------------------------------------- | ---------------------------------------------------------- |
| デーモンは起動しているか？               | `omnitron ping`                                            |
| 現在何が実行中か？                       | `omnitron status` / `omnitron --json status`               |
| 強制シャットダウン                       | `omnitron down`（グレースフル）または `omnitron kill`（強制） |
| 変更されたデーモン起動ポリシーを適用する | [バックエンドの置き換え](./backend-handoff.md)を準備・レビューするか、再起動をスケジュールする |
| ロック保持者を確認する                   | `cat ~/.omnitron/daemon.pid`                               |
| 置き換え/復旧状態を確認する              | `omnitron backend status`                                  |

プロセスをリセットするために `daemon-state.db` を削除しないでください。このファイルには、プロジェクトおよびノードの登録情報、暗号化されたシークレットボールト（`state_kv`）、実行インテント、およびバックアップインデックスが保持されています（レガシーの `secrets.enc` ファイルは初回読み込み時に `daemon-state.db` にインポートされて削除されます）。これらのストアの復旧は、データ損失とロールバック計画をレビューしたうえで、検証済みのバックアップからのみ行ってください。プロセスの変更には通常のアプリケーションおよびスタックのライフサイクルコマンドを使用してください。

## アンチパターン {#anti-patterns}

- **デーモン状態 DB を手動で編集すること。** 永続化された状態は、手動編集可能な JSON ファイルではなく SQLite DB（`~/.omnitron/data/daemon-state.db`）に格納されています。スキーマは進化する可能性があり、直接変更すると次回の再起動が破損するリスクがあります。状態の変更には CLI の使用を推奨します。
- **同じ `~/.omnitron/` に対して 2 つのデーモンを実行すること。** ロックの奪い合いが発生します。複数のデーモンを実行するには、異なるホームディレクトリが必要です。
- **JWT シークレットなしで TCP ポートを公開すること。** ポートに到達できる人は誰でも、少なくとも状態の閲覧が可能になり、デフォルトロールでは操作や管理まで行えてしまいます。ポート `9700` を開く前に認証を設定してください。
- **`kill` を日常的に使用すること。** 強制終了ではグレースフルシャットダウンがスキップされるため、保留中のログが失われたり、子プロセスが init の配下に再配置されたりする可能性があります。まず `down` を使用してください。
- **デーモン実行中にロックファイルを削除すること。** 2 つのデーモンが後から同時に起動できる状態になり、不整合な状態を引き起こします。

## ソースランタイムの更新 {#updating-a-source-runtime}

結合モード（coupled mode）では、デーモンがアプリケーションプロセスを直接監視します。デーモンを置き換えるには、管理されたメンテナンスウィンドウが必要です。常駐所有者（resident owner）は、バックエンドの更新を跨いで実行中のアプリケーションを保持できます。[引き継ぎ手順](./backend-handoff.md)を選択する前に、報告された実行モードを確認してください。

1. アクティブなビルド、有効なスタック、アプリケーションの状態、およびリモートノードのプロセス ID を記録します。ロールバックに必要なデーモン設定、アカウントデータベース、プロジェクトレジストリ、ランタイム依存関係、およびビルドを保存します。永続データボリュームおよび既存の実験登録は保持してください。
2. ターゲットリビジョンを別途ビルドして検証します。リポジトリで指定された正確な `packageManager` バージョンを使用し、インストール済みサービスが使用する Node 実行ファイルでネイティブ依存関係をテストします。そのサービスから利用可能な永続パスにパッケージマネージャーを配置しておいてください。
3. 監視対象のチェックアウトを置き換える前に、OS スーパーバイザーをアンロードします。所有されているアプリケーションプロセスが停止するまで待機します。クリーンな作業コピーを早送り（fast-forward）し、検証済みのロックファイルからインストールします。他のブランチおよびローカル設定は保持してください。
4. 各ソースアプリケーションのアダプターと Titan を、凍結されたロックファイル（frozen lockfile）からインストールします。これらは単一の物理的な Titan パッケージに解決される必要があります。デーモン自体は独自の SDK を使用できます。古いインストールをアップグレードする場合は、アクティブな所有者の機能を確認してください。公開済みデプロイでは、ピン留めされたフレームワークアーティファクトが使用されます。
5. 同じリビジョンからデーモンと Console をビルドし、OS の監視（スーパービジョン）を復元します。有効な各スタックとその子プロセスを、保存したベースラインと照合します。デーモンが応答していることは、そのアプリケーションの起動が完了したことを意味するものではありません。
6. Console をリロードし、[アクセス制御](./access.md)、[SSH ホスト ID とセッション](./terminal.md)、アプリケーションのヘルス、および監査レコードを確認します。ローカルアップグレードの場合は、リモートノードプロセスが変更されていないことを確認してください。

記録されたパッケージツリーが利用できない場合でも、イミュータブルな実験マニフェストはそのまま保持してください。元の環境を復元するか、別途登録された実験を新規作成してください。古いハッシュを変更すると再現性が損なわれます。


### 実行の引き継ぎ：アーキテクチャ境界 {#execution-handoff-architecture-boundary}

結合モードでは、制御デーモンが Titan PM スーパーバイザー、fork IPC チャネル、ワーカースレッド、およびアプリケーションルーティングを所有します。fork ワーカーは親プロセスの切断時に終了し、親プロセス終了ウォッチドッグおよびコールドスタート・ジャニターがその所有権を強制します。単に `stopAll` を無効にしたり PID を再利用したりすると、インプロセスワーカーが失われるか、管理外のプロセスが作成されることになります。

常駐モード（resident mode）では、個別に監視される実行所有者が Titan PM を使用して、バックエンドの置き換えを跨いでアプリケーションプロセス、スレッド、再起動ポリシー、ログキャプチャ、メトリクス、および子レジストリを管理します。Omnitron はプロジェクトのオーケストレーションと RBAC を保持し、認証されたローカル Netron RPC を通じて通信します。コントローラーがアタッチするには、プライベートソケットと永続的なホスト ID を検証する必要があり、PID の存在だけでは ID の証明にはなりません。

所有権の移譲には、単調増加するフェンシングエポックと単一のアクティブライターが必要です。新しいコントローラーを準備し、希望する設定をホストの実際のレジストリと調整（reconcile）したうえで、ライターリースをアトミックに移譲します。コマンドにはエポックと操作 ID が含まれており、ホストは古いライターを拒否し、再試行を重複排除します。コントローラーに障害が発生しても既存のワークは監視されたまま維持され、新たな変更は認可と所有権が検証されるまで停止します。テレメトリーは有界で観測可能なバッファーを持ち、無言で欠損するのではなく確認応答を伴って再開されます。

機能の確認、候補の準備、コントローラーの切り替え、およびロールバックの検証には、[バックエンド引き継ぎ手順](./backend-handoff.md)を使用してください。既存の結合モードのワーカーを移行するには 1 回の管理された再起動が必要であり、すでに実行ホストによって所有されているワーカーのみが、その後の制御デーモン更新を跨いで生存できます。イミュータブルなアプリケーションランタイムと実験登録は、コントローラーのアップグレードから分離したままにしておく必要があります。

## 関連項目 {#see-also}

- [アーキテクチャ](./architecture.md) — 全体像におけるデーモンの位置づけ
- [オーケストレーター](./orchestrator.md) — デーモンがアプリケーションを引き渡す先
- [サービスリファレンス](./services-reference.md) — 全 35 個のデーモン RPC サービス（インポートされた `Health` を含めて 36 個、さらにホストローカルの `OmnitronPreservedDataOwner`）
- [CLI](./cli.md) — このデーモンと通信するすべてのコマンド
