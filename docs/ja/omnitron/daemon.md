---
sidebar_position: 4
id: "ja/omnitron/daemon"
slug: "/ja/docs/omnitron/daemon"
title: "デーモン"
description: "常駐スーパーバイザー — そのライフサイクル、状態、および RPC サーフェス。"
locale: "ja"
canonicalId: "omnitron/daemon"
canonicalSha256: "b3b1ebe167fa0d69"
---

# デーモン {#daemon}

バックエンドは CLI、Console、およびメッシュにサービスを提供します。デフォルトの結合モード（coupled mode）では、アプリケーションプロセスもバックエンドが所有します。オプトインのレジデント実行（resident execution）では、これらのプロセスを別のオーナーに保持するため、アプリケーションを再起動せずにバックエンドを置き換えることができます。初期のメンテナンスウィンドウ、サポートされる環境、アーティファクトの検証、およびリカバリについては、[バックエンドの置き換え](./backend-handoff.md)を参照してください。

以下のライフサイクルは結合モードについて説明しています。レジデントモードでは、バックエンドの退避（retirement）時もオーナーは維持されますが、明示的なシャットダウンを実行するとアプリケーションも停止します。

`src/daemon/` に対して検証済み:

:::filetree{title="daemon/"}
- `daemon.ts` — メインのデーモンクラス
- `daemon.rpc-service.ts` — Netron 向けサービス
- `daemon.module.ts` — Titan モジュールのワイヤリング
- `daemon-client.ts` — 型付き RPC クライアント（CLI で使用）
- `daemon-entry.ts` — スタンドアロンエントリポイント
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

マスターは、Titan がプロバイダーを Eager 初期化する前にコントロールプレーンデータベースを準備します。フォアグラウンド CLI、デタッチ CLI、およびネイティブスーパービジョンのいずれもこのパスを共有します。`OMNITRON_DATABASE_URL` が設定されている場合、ローカルの PostgreSQL コンテナを作成せずに指定されたデータベースを使用します。`--no-infra` は Docker のプロビジョニングをスキップしますが、共有 Kysera マイグレーションランナーを通じてマスタースキーマの初期化は引き続き実行します。スレーブは SQLite のライフサイクルを維持し、PostgreSQL には接続しません。

バックエンドハンドオフ中、このステージではスキーマ互換性の検証のみを行い、プロビジョニングやマイグレーションは実行しません。データベースまたはマイグレーションの失敗は、レジデントオーナーの取得やリスナーの公開を行う前に起動を停止し、起動診断に具体的な原因を保持します。バックエンドを置き換える前にスキーマ変更を準備してください。

`omnitron up` はデタッチされたデーモンを起動し、子プロセスおよび IPC イベントループの参照を両方とも解放します。CLI は準備完了チェックの後に終了し、デーモンは実行を継続します。RPC が利用可能になる前の失敗を含め、起動時の stderr はコマンドが報告する起動ログに追記されます。

Nodes API は、登録されているすべてのノードに対して `getNodeDaemonStatus`、`getNodeDaemonHealth`、および `getNodeDaemonMetrics` を公開します。ローカルリクエストは CLI と同じライブデーモンリーダーを使用し、リモートリクエストは認証済みメッシュを使用します。`reachable: false` には失敗理由が含まれ、応答データは含まれません。これはヘルス判定ではなく、リモートの失敗時にローカルノードのデータへフォールバックすることはありません。

### 起動中のシャットダウン {#shutdown-during-startup}

デーモンは、Titan がシグナルハンドラーをインストールする前にクリーンアップ処理を登録します。起動中に `SIGTERM` または `SIGINT` が届くと、新しい起動フェーズおよび有効なスタックの開始を停止します。Titan の最初のシャットダウンタスクは、実行中の起動操作およびインフライトのヘルスモニターの spawn または再起動が完了するのを待ってから、クリーンアップによってリソースを閉じます。既存の Titan シャットダウン期限は引き続き適用されます。完了できない操作は、正常なクリーンアップではなくシャットダウンの失敗として報告されます。

中断された起動では、`daemon.started` や置き換え後のバックエンドの準備完了は通知されません。シャットダウンの保留中に実際の操作が失敗した場合、起動診断はエラーのままになります。バックエンドのみが終了した場合でもレジデントオーナーのアプリケーションは実行を継続しますが、明示的な `omnitron down` では引き続きアプリケーションのシャットダウンが要求されます。イベントループ監視およびリロードシグナルハンドラーはバックエンドとともに破棄されます。

## PID マネージャー — `pid-manager.ts` {#pid-manager--pid-managerts}

デーモンロックファイル `~/.omnitron/daemon.pid` を所有します。責務は以下のとおりです:

- **起動時の取得（Acquire）**: 排他オープンで `process.pid` をファイルに書き込みます。ファイルがすでに存在し、内部の PID がまだ生存している場合は中止します。
- **署名検証**: ファイルにはプロセス開始署名（PID + 開始時刻のフィンガープリント）が記録されます。再利用された新しいプロセスと同じ数値を持つ古い PID は検出され、死亡扱いとなります。
- **生存確認スイープ（Liveness sweep）**: 定期的なチェックによりロック所有者がまだ生存していることを確認し、所有者がロックを解放せずにクラッシュしていた場合は回収します。
- **解放（Release）**: `SIGTERM` / `SIGINT` / 正常終了時にロックを解放します。

`omnitron up` が「daemon already running」と報告する場合、このチェックが作動しています。

## 状態ストア — `state-store.ts` {#state-store--state-storets}

デーモンのインテントを、デーモンの他の状態サーフェス（PID ロック、プロジェクトレジストリ、ノードレジストリ、バックアップインデックス）と同じ場所に配置された **SQLite ベースの** Key/Value 行（`DaemonStateStore`、`state_kv` キー `orchestrator:persisted-state`）に永続化します。SQLite の WAL モードトランザクションにより、従来の `fsync` + アトミックリネームによる JSON 方式で防いでいた書き込み途切れ（torn-write）のリスクが排除されます。書き込みは内部の Promise チェーンを通じて直列化されるため、連続した `save()` 呼び出しが交差することはありません。呼び出し元は同期 API を使用し、実際の書き込みはバックグラウンドで待機されます。

永続化される各アプリエントリには、`name`、`pid`、`status`、`mode`（`classic` | `bootstrap`）、`startedAt`、`restarts`、および `port` が記録されます:

| モード | 適用場面 | レイアウト |
| ----------- | ------------------------------------------------------- | ------------------------------------------------------ |
| `classic`   | クラシックランチャー経由でアプリを起動した場合（単一フォーク） | アプリごとに 1 つの PID + ステータス |
| `bootstrap` | PM スーパーバイザー経由でアプリを起動した場合（プロセス単位） | プロセスごとの PID + ステータス、親アプリで集約 |

**レガシーマイグレーション**: SQLite バックエンド版の初回起動時、古い `~/.omnitron/state.json` が存在する場合は一度だけ読み込まれ、SQLite の行へ移行された後にリンク解除（削除）されます。それ以降、JSON ファイルが再び作成されることはありません。

状態はすべてのステータス遷移（起動、停止、クラッシュ、再起動）で永続化されます。デーモン自体がクラッシュしても行は整合性のある状態に保たれ、次回起動時にデーモンが状態を復元（rehydrate）して、実行中だったプロセスを再起動します。

### ファイルパーミッションと SQLite ロック {#file-permissions-and-sqlite-locks}

状態、リカバリ証明書、およびログジャーナルは、POSIX システム上で所有者のみにアクセス可能なディレクトリ（`0700`）とファイル（`0600`）を使用します。開いている SQLite データベースのパーミッションチェックでは、別のファイル記述子を開いたり閉じたりせずにメタデータを検査します。同じ inode に対する記述子を 1 つでも閉じると、パーミッションを厳格化する目的だけで開いた場合であっても、そのプロセスの SQLite ロックが解除される可能性があります（[SQLite のロックに関するガイダンス](https://www.sqlite.org/howtocorrupt.html#_posix_advisory_locks_canceled_by_a_separate_thread_doing_close_)）。

既存のパーミッションを修復する必要がある場合、Omnitron はシンボリックリンクを追跡せず所有者をチェックする操作を別の短命な Node プロセスで実行し、結果を検証します。すでにプライベート設定になっているデータベースではサブプロセスは不要です。シンボリックリンクおよび追加のハードリンクは拒否されます。Windows における同等の保護は OS ACL に依存し、POSIX モードでは Windows のアクセス制御は確立されません。

ライブデータベースには SQLite のオンラインバックアップ API を使用してください。ライブデータベースの WAL/SHM ファイルをコピー、置換、または削除しないでください。メモリ内に保持されたリカバリステータスだけではアクティベーションの根拠として不十分です。スキーマ遷移には、実行中のバックエンドおよびオーナーを識別する最新かつ永続的に読み取り可能な証明書が必要です。`pnpm --filter @omnitron-dev/omnitron test:private-storage` は、コンパイル済みランタイムに対してプロセス間のライター排他制御、繰り返しのリーダー読み取り、コミット済みデータの可視性、およびファイルパーミッションを検証します。CI ビルドでは変更を受け入れる前にこのテストを実行します。

## デーモンスケジューラー — `daemon-scheduler.ts` {#daemon-scheduler--daemon-schedulerts}

`titan-scheduler` に登録され、デーモンのライフサイクルに紐づく小規模な定期ジョブ群です。`registerDaemonJobs()` は以下を接続します:

| ジョブ | 実行間隔 | 備考 |
| -------------------- | -------------------------------------------- | -------------------------------------------- |
| `metrics-collection` | `monitoring.metrics.interval`（デフォルト 5 秒） | アプリの状態をポーリングし、`titan-metrics` 経由で記録します |
| `log-rotation`       | 60 秒 | `LogManager.checkRotation` |
| `session-cleanup`    | 5 分 | マスターのみ（認証サービス / PG が必要） |
| `alert-evaluation`   | `monitoring.healthCheck.interval`（デフォルト 15 秒） | マスターのみ（PG が必要） |
| `fleet-heartbeat`    | `monitoring.healthCheck.interval`（デフォルト 15 秒） | マスターのみ（PG が必要） |

マスター専用ジョブは、認証 / アラート / フリートサービスが接続されていないスタンドアロンのシングルノード構成ではスキップされます。

## デーモン設定 {#daemon-configuration}

デーモン自身の設定（プロジェクト / エコシステム設定ではありません）は `DEFAULT_DAEMON_CONFIG` オブジェクトに定義されており、ほとんどの運用者が触れることはありません。値は以下のとおりです:

| フィールド | デフォルト |
| ------------------------------------ | ----------------------------------------------- |
| `socketPath`                         | `~/.omnitron/daemon.sock`                       |
| `port`（TCP）                        | `9700`                                          |
| `host`（TCP）                        | `127.0.0.1`                                     |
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
| `secrets.provider`                   | `file`（SQLite `daemon-state.db` 内のライブボールト） |
| `secrets.path`                       | `~/.omnitron/secrets.enc`（レガシーインポートパス） |
| `healthMonitor.intervalMs`           | `60 000`（1 回/分）                             |
| `healthMonitor.concurrency`          | `20`                                            |
| `healthMonitor.offlineTimeoutMs`     | `90 000`                                        |
| `healthMonitor.startupTimeoutMs`     | `120 000`                                       |
| `healthMonitor.pingEnabled`          | `true`（`pingTimeout` `5 000`、`sshTimeout` `10 000`、`omnitronCheckTimeout` `15 000`） |
| `healthMonitor.retentionDays`        | `90`（稼働時間履歴）                            |
| `healthMonitor.uptimeIntervalMs`     | `86 400 000`（バーセグメントあたり 24 時間）    |

上書きは、`omnitron up` の CLI フラグまたはデーモン設定ファイル（高度な設定であり、プロジェクトのエコシステム設定には含まれません）から行います。

### Console のリクエスト制限 {#console-request-limits}

デーモンは HTTP と WebSocket 間で 1 つの Netron リミッターを共有します。デーモン設定で `requestRateLimit` を構成してください。デフォルトは 60 秒ウィンドウあたりクライアントごとに 3,000 リクエスト、合計 6,000 リクエストです。トランスポートの切り替えや別タブを開く操作も、同じ許可枠を消費します。レガシーの `httpRateLimit` 設定も両方のリスナーに適用されます。両方の設定が存在する場合は、`requestRateLimit` が優先されます。

Console ゲートウェイは、HTTP および WebSocket 上で `X-Forwarded-For` と `X-Real-IP` を上書きします。デフォルトの `trustProxy: false` では、同じプロキシの背後にあるクライアントはそのソケットアドレスの許可枠を共有します。`trustProxy: true` は、アップストリームリスナーへのアクセスがその信頼されたプロキシに制限されている場合にのみ設定してください。ローカルの管理用 Unix ソケットには独自の OS アクセス境界があります。[Netron のリクエストバジェット](../titan/netron/transports.md#share-a-request-budget-across-http-and-websocket)

## RPC サーフェス — `OmnitronDaemon` サービス {#rpc-surface--omnitrondaemon-service}

デーモンは Netron バスに `@Service({ name: 'OmnitronDaemon' })` を登録します。[`src/daemon/daemon.rpc-service.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.41/apps/omnitron/src/daemon/daemon.rpc-service.ts) で確認できます。

デーモンはリクエストごとに以下のロールを確認します。

| ロール | メンバー | メソッド |
| ------------ | ------------------------------------ | ----------------------------------------------------------------------- |
| コントロールプレーン読み取り | `viewer`、`operator`、`admin`、認証済み `service_role` | `list`, `getApp`, `status`, `getMetrics`, `getHealth`, `getLogs`, `inspect`, `inspectInstalledArtifacts`, `getDependencyGraph`, `getWatchStatus`, `inspectSourceWatch` |
| コントロールプレーン操作 | `operator`、`admin`、認証済み `service_role` | `getEnv`（マスク済みの値）、`attestApplicationOwner` |
| `operator` | `operator`、`admin` | `startApp`, `startAll`, `stopApp`, `stopAll`, `restartApp`, `restartAfterChange`, `restartAll`, `reloadApp`, `scale`, `enableWatch`, `disableWatch`, `suspendSourceWatch`, `resumeSourceWatch` |
| `admin` | `admin` のみ | `shutdown`, `reloadConfig`, `setMetricsEnabled`, `exec`, `revealEnv` |
| 匿名 | ソケットへのアクセス権を持つ任意のクライアント | `ping`（allowAnonymous） |

### 目的別のメソッド {#methods-by-intent}

#### アプリのライフサイクル（`operator`） {#app-lifecycle-operator}

| メソッド | 戻り値 |
| --------------------------------------------------------------- | -------------------------------- |
| `startApp({ name })` | `ProcessInfoDto` |
| `startAll()` | `ProcessInfoDto[]` |
| `stopApp({ name, force?, timeout? })` | `{ success: boolean }` |
| `stopAll({ force? })` | `{ count: number }` |
| `restartApp({ name })` | `ProcessInfoDto` |
| `restartAfterChange({ name, generation, definitionRevision })` | `SourceRefreshReceipt` |
| `restartAll()` | `ProcessInfoDto[]` |
| `reloadApp({ name })` | `ProcessInfoDto` |
| `scale({ name, process, instances })` | `ProcessInfoDto` |

`scale` には、宣言済みの明示的なプールプロセスと正の安全な整数（safe integer）が必要です。既存の `ProcessInfoDto` を返すため、選択したプールの観測された `instances` と変更されない `declaredInstances` については `processes` を参照してください。リサイズは再起動まで持続し、自動スケーリングは有効のまま維持されます。オーナーはプールに設定された上下限を適用し、`processPoolResize@1` をアドバタイズしている必要があります。古いバージョンのオーナーは変更前にリクエストを拒否します。このオプション機能は、オーナーが変更されない場合のバックエンド更新を妨げるものではありません。

`restartAfterChange` は、SDK のウォッチモードで使用される自動ソースリフレッシュ操作です。`getWatchStatus()` で観測された正規のアプリケーション名、世代、および宣言リビジョンを指定してください。実行オーナーは `sourceRefresh@1` をアドバタイズしている必要があり、再起動前に古いバインディング、無効化されたウォッチ、および固定リリースのアプリケーションを拒否します。レスポンスはオーナーの正確な `SourceRefreshReceipt` である `{ process, source }` です。`process` は新しいオンライン世代を確認し、`source` はその同じ世代を `name`、`directory`、`definitionRevision` とともに保持します。後続のインベントリ読み取りをこの確認応答の代わりに使用してはなりません。ビルドが成功しただけでは、アプリケーションがそれを読み込んだことは証明されません。アプリケーションのヘルスプローブはリフレッシュレシートとは分離されています。

#### インスペクション（`viewer`） {#inspection-viewer}

| メソッド | 戻り値 |
| --------------------------------------------------------------- | -------------------------------- |
| `list()` | `ProcessInfoDto[]` |
| `getApp({ name })` | `ProcessInfoDto` |
| `status()` | `DaemonStatusDto` |
| `getMetrics({ name? })` | `AggregatedMetricsDto` |
| `getHealth({ name? })` | `AggregatedHealthDto` |
| `getLogs({ name?, lines? })` | `LogEntryDto[]` |
| `inspect({ name })` | `AppDiagnosticsDto` |
| `inspectInstalledArtifacts({ names })` | アプリケーションごとのインストール済みアーティファクトの証跡 |
| `getDependencyGraph({ name })` | グラフオブジェクト |
| `inspectSourceWatch({ name })` | アプリケーションの現在のソース観測状態と最後のオーナーレシート |
| `getWatchStatus()` | `{ enabled, watching, apps: WatchedApplication[] }` |

#### オーナーと環境のインスペクション {#owner-and-environment-inspection}

`attestApplicationOwner({ owner: { id, pid, startedAt }, epoch })` は、観測されたオーナーのクリーンビルドスタンプを返します。ノードはアクティブなコントローラーリースを確認します。レガシーオーナーの場合は、監視対象プロセスとシールドランタイムを検証してから再度リースを確認します。通常のステータスポーリングではディスクスキャンは行われません。[アプリケーションリリースの受け入れ](./releases.md#build-and-inspect)を参照してください。

`getEnv({ name })` はマスクされた環境変数の値を返します。`revealEnv({ name })` には管理者権限が必要であり、監査データベースへの書き込みが確認された後にのみ平文の値を返します。監査ストレージを持たないノードでも、マスクされた値を返すことは可能です。

#### ウォッチ制御（`operator`） {#watch-control-operator}

| メソッド | 戻り値 |
| --------------------------------------------------------------- | -------------------------------- |
| `enableWatch({ apps? })` | `{ watching: WatchedApplication[] }` |
| `suspendSourceWatch` | 1つのアプリケーションの観測を一時停止し、そのレシートを返します |
| `resumeSourceWatch` | そのレシートで識別される登録を復元します |
| `disableWatch()` | `{ success: boolean }` |

#### 管理（`admin`） {#admin-admin}

| メソッド | 戻り値 |
| --------------------------------------------------------------- | -------------------------------- |
| `shutdown({ force? })` | `{ success: boolean }` |
| `reloadConfig()` | `{ success: boolean }` |
| `setMetricsEnabled({ name?, enabled })` | `{ success: boolean }` |

#### ハートビート（匿名） {#heartbeat-anonymous}

| メソッド | 戻り値 |
| --------------------------------------------------------------- | -------------------------------- |
| `ping()` | `{ uptime, version, pid }` |

#### RPC 配管（`admin`） {#rpc-plumbing-admin}

| メソッド | 戻り値 |
| --------------------------------------------------------------- | -------------------------------- |
| `exec({ name, service, method, args })` | `unknown`（呼び出されたメソッドが返す任意の値） |

`exec` は、`omnitron exec api users findById u_42` が経由するメソッドです。これは **admin 権限で制限** されています — マネージドアプリ上で任意のメソッドを呼び出すことは特権操作であるためです。

## 認証フロー {#auth-flow}

認証はトランスポート間で意図的に分離されています：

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

Unix ソケットでの認証バイパスは**意図的な仕様**です。ファイルモード `0o600` により、デーモンの UID のみがソケットを開けます。OS がソケットへの書き込みを信頼している場合、デーモンもそのリクエストを信頼します。TCP および HTTP では常に JWT が必要です。

## デーモンクライアント — `daemon-client.ts` {#daemon-client--daemon-clientts}

オペレーター API は、`@omnitron-dev/omnitron/operations` を通じて型付きのローカルクライアントを公開しています。このクライアントはデーモンオーナーの Unix ソケットに接続し、ローカル CLI と同じ権限を持ちます。ブラウザーコード内ではなく、オペレーターホスト上で使用してください。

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

ローカルクライアントとフリート TCP クライアントは、接続ライフタイムの処理を共有しています。並行して行われる呼び出しは 1 つの接続試行を共有し、保持されているサービスハンドルはバックエンドの置き換え後に再接続します。接続、到達可能性、およびティアダウンにはそれぞれ個別のタイムアウト上限があります。インフライト中の応答が失われた場合、呼び出しはリプレイされずに拒否されます。バックエンドの置き換えをまたいでクライアントを保持するアプリケーションをアップグレードする前に、[長寿命 RPC クライアント](./backend-handoff.md#long-lived-rpc-clients)を参照してください。

## 自動再起動とバックオフ {#auto-restart-and-backoff}

アプリケーションはエコシステムの `supervision` 設定を継承します。特定のアプリに対して設定を上書きするには `apps[].restartPolicy` を使用してください。デフォルトでは、60 秒間のローリングウィンドウ内で最大 5 回の自動再起動が開始されます。最初の再試行は 1 秒待機します。同じウィンドウ内のそれ以降の再試行では、最大 30 秒までの指数バックオフが使用されます。自動再試行を無効にするには、アプリの再起動ポリシーで `maxRestarts: 0` または `enabled: false` を設定してください。

クラシックスクリプトが再試行回数を使い切って再度失敗した場合、オーナーはそのアプリを `crashed` とマークし、`app:escalated` を発行して、新しい再試行枠で再試行する前に 10 分間待機します。Titan によって監視されている子プロセスの場合、再試行枠を使い切るとその子プロセスの自動復旧は終了します。重要な子プロセスの障害は、そのスーパーバイザーにエスカレーションされます。

バックオフ中またはクールダウン中に保留中の起動をキャンセルするには、`omnitron stop <app>` を使用してください。新しい起動が要求されるまで、アプリは停止したままになります。準備ができたら、`omnitron start <app>` を実行してください。停止中のスタックについては、`omnitron stack start <project> <stack>` を使用して、含まれるアプリケーションをまとめて復元してください。

## 障害シナリオ {#failure-scenarios}

| シナリオ | デーモンの動作 |
| ----------------------------------------- | ----------------------------------------------------------------- |
| 停止要求中にクラシックアプリが終了した | アプリを停止済みとしてマークする |
| クラシックアプリが予期せず終了した | 終了を記録し、設定された再起動ポリシーを適用する |
| 子プロセスがハングした（ハートビートなし） | ヘルスプローブが失敗し、猶予期間後に再起動する |
| デーモン自体がクラッシュした | systemd / launchd が再起動し、永続化された SQLite の状態が復元される |
| ロックファイルの PID は生存しているがデーモンがハングしている | `omnitron kill` がロックを強制削除する |
| 2 つの `omnitron up` が競合した | 2 つ目は PID ロックの取得に失敗し、エラーで終了する |
| 状態の永続化時にストレージ障害が発生した | エラーレベルでログを記録し、インメモリの状態は継続され、次回のフラッシュ時に再試行する |
| ディスク容量が満杯になった | 状態の永続化とログ記録が明示的なエラーとして失敗する |
| クラスタースプリット（cluster.enabled） | 双方がリーダーを選出する可能性があり、手動の `step-down` で解決する |

## 運用ランブック {#operating-runbook}

| 目的                                     | コマンド                                                                                             |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| デーモンは起動しているか？               | `omnitron ping`                                                                                      |
| 現在何が実行されているか？               | `omnitron status` / `omnitron --json status`                                                         |
| 強制シャットダウン                       | `omnitron down`（グレースフル）または `omnitron kill`（強制）                                        |
| 変更されたデーモン起動ポリシーを適用する | [バックエンドの置き換え](./backend-handoff.md)を準備・レビューするか、再起動をスケジュールする       |
| ロック保持者を確認する                   | `cat ~/.omnitron/daemon.pid`                                                                         |
| 置き換え・復旧状態を確認する             | `omnitron backend status`                                                                            |

プロセスをリセットするために `daemon-state.db` を削除しないでください。ここにはプロジェクトとノードの登録情報、暗号化されたシークレットボールト（`state_kv`）、実行インテント、およびバックアップインデックスが保持されています（レガシーな `secrets.enc` ファイルがある場合は、初回読み込み時に `daemon-state.db` へインポートされて削除されます）。これらのストアを復旧する際は、データ損失とロールバックの計画をレビューしたうえで、検証済みのバックアップからのみ行ってください。プロセスの変更には通常のアプリケーションおよびスタックのライフサイクルコマンドを使用してください。

## アンチパターン {#anti-patterns}

- **デーモン状態 DB を手動で編集する。** 永続化された状態は、手動編集可能な JSON ファイルではなく SQLite DB（`~/.omnitron/data/daemon-state.db`）に保存されます。スキーマは進化する可能性があり、直接変更すると次回再起動時に破損するリスクがあります。状態の変更には CLI を使用することを推奨します。
- **同じ `~/.omnitron/` に対して 2 つのデーモンを実行する。** ロックの奪い合いが発生します。複数のデーモンを動かすには異なるホームディレクトリが必要です。
- **JWT シークレットなしで TCP ポートを公開する。** ポートに到達できる誰でも、デフォルトロールで最低限の参照や、操作・管理まで行えてしまいます。ポート `9700` を開放する前に認証を設定してください。
- **`kill` を日常的な手段として扱う。** 強制終了（force-kill）はグレースフルシャットダウンをスキップするため、保留中のログが失われたり、子プロセスが init に再親付け（reparent）されたりする可能性があります。まず `down` を使用してください。
- **デーモンの実行中にロックファイルを削除する。** 後続で 2 つのデーモンが起動できてしまう不整合な状態を引き起こします。

## ソースランタイムの更新 {#updating-a-source-runtime}

カップルドモード（coupled mode）では、デーモンがアプリケーションプロセスを直接監視します。これを置き換えるには管理されたメンテナンスウィンドウが必要です。常駐オーナー（resident owner）は、バックエンドの更新をまたいで実行中のアプリケーションを維持できます。[ハンドオフ手順](./backend-handoff.md)を選択する前に、報告された実行モードを確認してください。

1. アクティブなビルド、有効なスタック、アプリケーションの状態、およびリモートノードのプロセス ID を記録します。デーモン設定、アカウントデータベース、プロジェクトレジストリ、ランタイム依存関係、およびロールバックに必要なビルドを保存します。永続データボリュームと既存の実験登録はそのまま保持します。
2. ターゲットのリビジョンを個別にビルドして検証します。リポジトリの正確な `packageManager` バージョンを使用し、インストールされたサービスが使用する Node 実行ファイルでネイティブ依存関係をテストします。パッケージマネージャーはそのサービスから利用可能な永続パスに維持してください。
3. 監視対象のチェックアウトを置き換える前に OS スーパーバイザーをアンロードします。所有されているアプリケーションプロセスが停止するまで待機します。クリーンな作業コピーをファストフォワードし、検証済みのロックファイルからインストールします。他のブランチやローカル設定は保持してください。
4. 各ソースアプリケーションのアダプターと Titan を、それぞれのフローズンロックファイルからインストールします。これらは単一の物理的な Titan パッケージとして解決される必要があります。デーモンは独自の SDK を使用できます。古いインストール環境をアップグレードする際は、アクティブなオーナーのケーパビリティを確認してください。公開済み（published）デプロイでは、ピン留めされたフレームワークアーティファクトが使用されます。
5. 同じリビジョンからデーモンと Console をビルドし、その後 OS の監視（supervision）を復元します。有効な各スタックとその子プロセスを、保存したベースラインと照合して確認します。デーモンが応答しているからといって、そのアプリケーションの起動が完了したとは限りません。
6. Console を再読み込みし、[アクセス制御](./access.md)、[SSH ホスト ID とセッション](./terminal.md)、アプリケーションのヘルス状態、および監査レコードを検証します。ローカルアップグレードにおいてリモートノードプロセスが変更されていないことを確認します。

記録されたパッケージツリーが利用できない場合でも、イミュータブルな実験マニフェストはそのまま保持してください。元の環境を復旧するか、別途登録された実験を作成してください。古いハッシュを変更すると再現性が損なわれます。


### 実行ハンドオフ：アーキテクチャの境界 {#execution-handoff-architecture-boundary}

カップルドモードでは、コントロールデーモンが Titan PM スーパーバイザー、fork IPC チャネル、ワーカースレッド、およびアプリケーションルーティングを所有します。fork ワーカーは親の切断時に終了し、親プロセス終了ウォッチドッグ（parent-death watchdog）およびコールドスタート・ジャニター（cold-start janitor）がその所有権を強制します。単に `stopAll` を無効化したり PID を再利用したりすると、インプロセスワーカーが失われるか、管理対象外のプロセスが生成されることになります。

常駐モード（resident mode）では、別途監視される実行オーナー（execution owner）が Titan PM を使用して、バックエンドの置き換えをまたいでアプリケーションプロセス、スレッド、再起動ポリシー、ログキャプチャ、メトリクス、および子プロセスレジストリを管理します。Omnitron はプロジェクトのオーケストレーションと RBAC を保持し、認証されたローカルの Netron RPC を通じて通信します。コントローラーがアタッチする前に、プライベートソケットと永続的なホスト ID を検証する必要があります。PID の存在だけでは ID の証明にはなりません。

所有権の移譲には、単調増加するフェンシングエポック（monotonic fencing epoch）と単一のアクティブライターが必要です。新しいコントローラーを準備し、その望ましい設定をホストの実際のレジストリに調整（reconcile）してから、ライターリースをアトミックに移譲します。コマンドにはエポックと操作 ID が付与され、ホストは古いライターを拒否し、リトライの重複を排除します。コントローラーの障害発生時は、既存の作業は監視されたまま維持され、認可と所有権が検証できるまで新しいミューテーションは停止します。テレメトリは境界付きで観測可能な（bounded, observable）バッファを持ち、サイレントな欠損ではなく確認応答（acknowledgement）を伴って再開されます。

ケーパビリティの検査、候補の準備、コントローラーの切り替え、およびロールバックの検証には、[バックエンドハンドオフ手順](./backend-handoff.md)を使用してください。既存のカップルドワーカーの移行には制御された再起動が 1 回必要です。すでに実行ホストによって所有されているワーカーのみが、その後のコントロールデーモン更新後も生存できます。イミュータブルなアプリケーションランタイムと実験登録は、コントローラーのアップグレードとは分離して維持する必要があります。

## 関連項目 {#see-also}

- [アーキテクチャ](./architecture.md) — 全体像におけるデーモンの位置づけ
- [オーケストレーター](./orchestrator.md) — デーモンがアプリを引き渡す先
- [サービスリファレンス](./services-reference.md) — 35 個すべてのデーモン RPC サービス（インポートされた `Health` を含めると 36 個、さらにホストローカルの `OmnitronPreservedDataOwner`）
- [CLI](./cli.md) — このデーモンと通信するすべてのコマンド
