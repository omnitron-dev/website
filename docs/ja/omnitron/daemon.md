---
sidebar_position: 4
id: "ja/omnitron/daemon"
slug: "/ja/docs/omnitron/daemon"
title: "デーモン"
description: "常駐スーパーバイザーのライフサイクル、状態管理、および RPC サーフェス。"
locale: "ja"
canonicalId: "omnitron/daemon"
canonicalSha256: "b30f0cebbd1a4b26"
---

# デーモン {#daemon}

バックエンドは CLI、Console、およびメッシュにサービスを提供します。デフォルトの結合モード（coupled mode）では、アプリケーションプロセスもバックエンドが所有します。オプトインの常駐実行（resident execution）ではこれらのプロセスを別のオーナーに保持するため、アプリケーションを再起動せずにバックエンドを置き換えることができます。初期のメンテナンスウィンドウ、サポートされる環境、アーティファクトの検証、およびリカバリについては、[バックエンドの置き換え](./backend-handoff.md)を参照してください。

以下のライフサイクルは結合モードについて説明しています。常駐モードでは、バックエンドの退避（retirement）時にオーナーは保持されますが、明示的なシャットダウンを実行した場合は引き続きアプリケーションも停止します。

`src/daemon/` に対して検証済み：

:::filetree{title="daemon/"}
- `daemon.ts` — メインデーモンクラス
- `daemon.rpc-service.ts` — Netron 向けサービス
- `daemon.module.ts` — Titan モジュールワイヤリング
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

マスターは、Titan がプロバイダーをイーガー初期化（eager initialization）する前にコントロールプレーンデータベースを準備します。フォアグラウンド CLI、デタッチド CLI、およびネイティブスーパービジョンのいずれもこのパスを共有します。`OMNITRON_DATABASE_URL` が設定されている場合は、ローカルの PostgreSQL コンテナーを作成せずに指定されたデータベースを使用します。`--no-infra` は Docker プロビジョニングをスキップしますが、共有の Kysera マイグレーションランナーを通じてマスタースキーマの初期化は引き続き実行します。スレーブは独自の SQLite ライフサイクルを維持し、PostgreSQL には接続しません。

バックエンドハンドオフ中、このステージではスキーマの互換性を検証するのみで、プロビジョニングやマイグレーションは行いません。データベースまたはマイグレーションの失敗は、常駐オーナーの取得やリスナーの公開の前に起動を停止し、起動診断に具体的な原因を保持します。バックエンドを置き換える前に、スキーマ変更を準備しておいてください。

`omnitron up` はデタッチドデーモンを起動し、子プロセスおよび IPC イベントループの両方の参照を解放します。CLI は準備完了チェックの後に終了し、デーモンは実行を継続します。RPC が利用可能になる前の失敗を含め、起動時の stderr はコマンドが報告するブートログに追記されます。

Nodes API は、登録されたすべてのノードに対して `getNodeDaemonStatus`、`getNodeDaemonHealth`、および `getNodeDaemonMetrics` を公開しています。ローカルリクエストは CLI と同じライブデーモンリーダーを使用し、リモートリクエストは認証済みメッシュを使用します。`reachable: false` には失敗理由が含まれ、応答データは含まれません。これはヘルス判定ではなく、リモートの失敗時にローカルノードのデータへフォールバックすることはありません。

### 起動中のシャットダウン {#shutdown-during-startup}

デーモンは Titan がシグナルハンドラーをインストールする前にクリーンアップ処理を登録します。起動中に `SIGTERM` または `SIGINT` を受信すると、新しい起動フェーズおよび有効化されたスタックの開始を停止します。Titan の最初のシャットダウンタスクは、クリーンアップがリソースを閉じる前に、現在の起動操作および進行中のヘルスモニターのスポーンや再起動の完了を待機します。既存の Titan シャットダウン期限は引き続き適用され、完了できない操作は正常なクリーンアップではなくシャットダウン失敗として報告されます。

中断された起動では、`daemon.started` や代替バックエンドの準備完了は通知されません。シャットダウンが保留中に実際の操作が失敗した場合、起動診断はエラーのまま残ります。バックエンドのみが終了した場合、常駐オーナーのアプリケーションは実行を継続しますが、明示的な `omnitron down` は引き続きアプリケーションのシャットダウンを要求します。イベントループの監視とリロードシグナルハンドラーは、バックエンドとともに破棄されます。

## PID マネージャー — `pid-manager.ts` {#pid-manager--pid-managerts}

デーモンロックファイル `~/.omnitron/daemon.pid` を管理します。主な責務は以下のとおりです：

- **起動時の取得（Acquire）**: 排他オープンでファイルに `process.pid` を書き込みます。ファイルがすでに存在し、内部の PID がまだ生存している場合は中断します。
- **署名検証**: ファイルにはプロセス起動署名（PID と起動時刻のフィンガープリント）が含まれます。再利用された新しいプロセスと同じ数値を持つ古い PID は検出され、死亡したものとして扱われます。
- **生存確認スイープ（Liveness sweep）**: 定期的なチェックによりロックの所有者がまだ生存しているかを確認し、所有者が解放せずにクラッシュしていた場合はロックを回収します。
- **解放（Release）**: `SIGTERM` / `SIGINT` / 正常終了時にロックを解放します。

`omnitron up` が「daemon already running」と報告する場合、このチェックが作動しています。

## 状態ストア — `state-store.ts` {#state-store--state-storets}

デーモンの他の状態サーフェス（PID ロック、プロジェクトレジストリ、ノードレジストリ、バックアップインデックス）と同じ場所に配置された **SQLite ベース**のキー／バリュー行（`DaemonStateStore`、`state_kv` キー `orchestrator:persisted-state`）にデーモンのインテントを永続化します。SQLite の WAL モードトランザクションにより、従来の `fsync` + アトミックリネームによる JSON 方式で防いでいた書き込み途中の破損（torn-write）リスクを排除します。書き込みは内部の Promise チェーンを通じて直列化されるため、連続した `save()` 呼び出しが交錯することはありません。呼び出し元は同期 API を使用し、実際の書き込みはバックグラウンドで待機されます。

永続化された各アプリエントリには、`name`、`pid`、`status`、`mode`（`classic` | `bootstrap`）、`startedAt`、`restarts`、および `port` が記録されます：

| モード | 条件 | レイアウト |
| ----------- | ------------------------------------------------------- | ------------------------------------------------------ |
| `classic`   | アプリがクラシックランチャー経由（単一フォーク）で起動された場合 | アプリごとに 1 つの PID + ステータス |
| `bootstrap` | アプリが PM スーパーバイザー経由（プロセスごと）で起動された場合 | プロセスごとの PID + ステータス、親アプリが集約 |

**レガシーマイグレーション。** SQLite ベースのコードの初回起動時、古い `~/.omnitron/state.json` が存在する場合は一度だけ読み込まれ、SQLite の行に移行されたうえでアンリンク（削除）されます。それ以降、JSON ファイルが再び作成されることはありません。

状態はすべてのステータス遷移（起動、停止、クラッシュ、再起動）のたびに永続化されます。デーモン自体がクラッシュしても行は一貫した状態に保たれ、次回起動時にデーモンは再ハイドレーション（rehydrate）して、実行中だったプロセスを再起動します。

### ファイルパーミッションと SQLite ロック {#file-permissions-and-sqlite-locks}

状態、リカバリ証明書、およびログジャーナルは、POSIX システム上で所有者のみアクセス可能なディレクトリ（`0700`）およびファイル（`0600`）を使用します。オープン中の SQLite データベースに対するパーミッションチェックでは、別のファイルディスクリプタを開閉することなくメタデータを検査します。同じ inode に対して任意のディスクリプタを閉じると、パーミッションを厳格化するためだけに開かれた場合であっても、そのプロセスの SQLite ロックが解除される可能性があります（[SQLite ロッキングガイダンス](https://www.sqlite.org/howtocorrupt.html#_posix_advisory_locks_canceled_by_a_separate_thread_doing_close_)）。

既存のパーミッションに修復が必要な場合、Omnitron はシンボリックリンクを辿らない（no-follow）所有者チェック済みの操作を別の短命な Node プロセスで実行し、結果を検証します。すでにプライベートに設定されているデータベースではサブプロセスは不要です。シンボリックリンクおよび追加のハードリンクは拒否されます。Windows における同等の保護は OS の ACL に依存しており、POSIX モードでは Windows のアクセス制御は確立されません。

ライブデータベースには SQLite のオンラインバックアップ API を使用してください。ライブデータベースの WAL/SHM ファイルをコピー、置換、または削除しないでください。メモリ内に保持されたリカバリステータスだけでは有効化の十分な根拠にはならず、スキーマ遷移には現在実行中のバックエンドとオーナーを識別する、永続的に読み取り可能な証明書が必要です。`pnpm --filter @omnitron-dev/omnitron test:private-storage` は、コンパイル済みランタイムに対してプロセス間のライター排他制御、繰り返しのリーダー読み取り、コミット済みデータの可視性、およびファイルパーミッションをチェックします。CI ビルドは変更を受け入れる前にこれを実行します。

## デーモンスケジューラー — `daemon-scheduler.ts` {#daemon-scheduler--daemon-schedulerts}

`titan-scheduler` に登録され、デーモンのライフサイクルに紐づけられた小規模な定期ジョブ群です。`registerDaemonJobs()` は以下を接続します：

| ジョブ | 実行間隔 | 備考 |
| -------------------- | -------------------------------------------- | -------------------------------------------- |
| `metrics-collection` | `monitoring.metrics.interval`（デフォルト 5 秒） | アプリ状態をポーリングし、`titan-metrics` 経由で記録 |
| `log-rotation`       | 60 秒 | `LogManager.checkRotation`                   |
| `session-cleanup`    | 5 分 | マスター専用（認証サービス / PG が必要） |
| `alert-evaluation`   | `monitoring.healthCheck.interval`（デフォルト 15 秒） | マスター専用（PG が必要） |
| `fleet-heartbeat`    | `monitoring.healthCheck.interval`（デフォルト 15 秒） | マスター専用（PG が必要） |

マスター専用ジョブは、認証 / アラート / フリートサービスが接続されていないスタンドアロンのシングルノード構成ではスキップされます。

## デーモン設定 {#daemon-configuration}

デーモン自身の設定（プロジェクト / エコシステム設定ではありません）は `DEFAULT_DAEMON_CONFIG` オブジェクトに格納されており、ほとんどの運用者は変更する必要がありません。設定値は以下のとおりです：

| フィールド | デフォルト値 |
| ------------------------------------ | ----------------------------------------------- |
| `socketPath`                         | `~/.omnitron/daemon.sock`                       |
| `port` (TCP)                         | `9700`                                          |
| `host` (TCP)                         | `127.0.0.1`                                       |
| `httpPort`                           | `9800`                                          |
| `pidFile`                            | `~/.omnitron/daemon.pid`                        |
| `stateFile`                          | `~/.omnitron/state.json`                        |
| `logDir`                             | `~/.omnitron/logs`                              |
| `role`                               | `master`                                        |
| `cluster.enabled`                    | `false`                                         |
| `cluster.discovery`                  | `postgres`                                         |
| `cluster.leaseTtlMs`                 | `15 000 ms`                                     |
| `cluster.heartbeatInterval`          | `2 000 ms`                                      |
| `secrets.provider`                   | `file`                                          |
| `secrets.path`                       | `~/.omnitron/secrets.enc`                       |
| `healthMonitor.intervalMs`           | `60 000` (1/min)                                |
| `healthMonitor.concurrency`          | `20`                                            |
| `healthMonitor.offlineTimeoutMs`     | `90 000`                                        |
| `healthMonitor.retentionDays`        | `90` (稼働履歴) |
| `healthMonitor.uptimeIntervalMs`     | `86 400 000` (バーセグメントあたり 24 時間) |

変更するには、`omnitron up` の CLI フラグまたはデーモン設定ファイル（上級者向け — プロジェクトのエコシステム設定には含まれません）で上書きします。

### Console リクエスト制限 {#console-request-limits}

デーモンは HTTP と WebSocket 間で 1 つの Netron リミッターを共有します。デーモン設定の `requestRateLimit` で構成してください。デフォルト値は 60 秒ウィンドウあたりクライアントごとに 3,000 リクエスト、全体で 6,000 リクエストです。トランスポートを切り替えたり別のタブを開いたりしても、同じクォータが消費されます。レガシーの `httpRateLimit` 設定は両方のリスナーに適用されます。両方の設定が存在する場合は、`requestRateLimit` が優先されます。

Console ゲートウェイは、HTTP および WebSocket 上の `X-Forwarded-For` と `X-Real-IP` を上書きします。デフォルトの `trustProxy: false` では、同じプロキシの背後にあるクライアントはそのソケットアドレスのクォータを共有します。上流リスナーへのアクセスがその信頼済みプロキシのみに制限されている場合に限り、`trustProxy: true` を設定してください。ローカルの管理用 Unix ソケットには独自の OS アクセス境界があります。[Netron リクエストバジェット](../titan/netron/transports.md#share-a-request-budget-across-http-and-websocket)

## RPCサーフェス — `OmnitronDaemon` サービス {#rpc-surface--omnitrondaemon-service}

デーモンは Netron バス上に `@Service({ name: 'OmnitronDaemon' })` を登録します。[`src/daemon/daemon.rpc-service.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.40/apps/omnitron/src/daemon/daemon.rpc-service.ts) で検証済みです。

デーモンは各リクエストに対して以下のロールを確認します。

| ロール | メンバー | メソッド |
| --- | --- | --- |
| コントロールプレーン読み取り | `viewer`, `operator`, `admin`, 認証済み `service_role` | `list`, `getApp`, `status`, `getMetrics`, `getHealth`, `getLogs`, `inspect`, `inspectInstalledArtifacts`, `getDependencyGraph`, `getWatchStatus` |
| コントロールプレーン操作 | `operator`, `admin`, 認証済み `service_role` | `getEnv`（マスク済みの値）, `attestApplicationOwner` |
| `operator` | `operator`, `admin` | `startApp`, `startAll`, `stopApp`, `stopAll`, `restartApp`, `restartAfterChange`, `restartAll`, `reloadApp`, `scale`, `enableWatch`, `disableWatch` |
| `admin` | `admin` のみ | `shutdown`, `reloadConfig`, `setMetricsEnabled`, `exec`, `revealEnv` |
| 匿名 | ソケットアクセス権を持つ任意のユーザー | `ping` (allowAnonymous) |

### 目的別のメソッド {#methods-by-intent}

#### アプリのライフサイクル（`operator`） {#app-lifecycle-operator}

| メソッド | 戻り値 |
| --- | --- |
| `startApp({ name })` | `ProcessInfoDto` |
| `startAll()` | `ProcessInfoDto[]` |
| `stopApp({ name, force?, timeout? })` | `{ success: boolean }` |
| `stopAll({ force? })` | `{ count: number }` |
| `restartApp({ name })` | `ProcessInfoDto` |
| `restartAfterChange({ name, generation, definitionRevision })` | `SourceRefreshReceipt` |
| `restartAll()` | `ProcessInfoDto[]` |
| `reloadApp({ name })` | `ProcessInfoDto` |
| `scale({ name, process, instances })` | `ProcessInfoDto` |

`scale` には、明示的に宣言されたプールプロセスと正の安全な整数が必要です。既存の `ProcessInfoDto` を返すため、選択したプールの観測された `instances` と変更されていない `declaredInstances` については `processes` を参照してください。リサイズは再起動まで持続し、自動スケーリングは有効のまま維持されます。オーナーはプールに設定された境界を強制し、`processPoolResize@1` をアドバタイズしている必要があります。古いオーナーは変更前に拒否します。このオプション機能は、オーナーが変更されない場合のバックエンド更新を妨げません。

`restartAfterChange` は、SDK のウォッチモードで使用される自動ソースリフレッシュ操作です。`getWatchStatus()` で観測された正規のアプリケーション名、世代（generation）、および宣言リビジョンを指定してください。実行オーナーは `sourceRefresh@1` をアドバタイズしている必要があり、古いバインディング、無効化されたウォッチ、および固定リリースアプリケーションは再起動前に拒否します。レスポンスはオーナーの正確な `SourceRefreshReceipt` である `{ process, source }` になります。`process` は新しいオンライン世代を確認し、`source` はその同じ世代を `name`、`directory`、`definitionRevision` とともに保持します。後続のインベントリ読み取りをこの確認応答の代わりに使用してはなりません。ビルドが成功しただけでは、アプリケーションがそれをロードしたことの証明にはなりません。アプリケーションのヘルスプローブは、リフレッシュレシートとは引き続き分離されています。

#### インスペクション（`viewer`） {#inspection-viewer}

| メソッド | 戻り値 |
| --- | --- |
| `list()` | `ProcessInfoDto[]` |
| `getApp({ name })` | `ProcessInfoDto` |
| `status()` | `DaemonStatusDto` |
| `getMetrics({ name? })` | `AggregatedMetricsDto` |
| `getHealth({ name? })` | `AggregatedHealthDto` |
| `getLogs({ name?, lines? })` | `LogEntryDto[]` |
| `inspect({ name })` | `AppDiagnosticsDto` |
| `inspectInstalledArtifacts({ names })` | アプリケーションごとのインストール済みアーティファクト証跡 |
| `getDependencyGraph({ name })` | グラフオブジェクト |
| `inspectSourceWatch({ name })` | アプリケーションの現在のソース観測状態と最新のオーナーレシート |
| `getWatchStatus()` | `{ enabled, watching, apps: WatchedApplication[] }` |

#### オーナーおよび環境のインスペクション {#owner-and-environment-inspection}

`attestApplicationOwner({ owner: { id, pid, startedAt }, epoch })` は、観測されたオーナーのクリーンなビルドスタンプを返します。ノードはアクティブなコントローラーリースを確認します。レガシーオーナーの場合は、リースを再確認する前に、監視対象プロセスとシールドランタイムを検証します。通常のステータスポーリングではディスクスキャンは行われません。[アプリケーションのリリース承認](./releases.md#build-and-inspect)を参照してください。

`getEnv({ name })` はマスクされた環境変数の値を返します。`revealEnv({ name })` には管理者権限が必要であり、監査データベースが書き込みを確認した後にのみ平文の値を返します。監査ストレージを持たないノードでも、マスクされた値は返すことができます。

#### ウォッチ制御（`operator`） {#watch-control-operator}

| メソッド | 戻り値 |
| --- | --- |
| `enableWatch({ apps? })` | `{ watching: WatchedApplication[] }` |
| `suspendSourceWatch` | 1つのアプリケーションの観測を一時停止し、そのレシートを返します |
| `resumeSourceWatch` | そのレシートで識別される登録を復元します |
| `disableWatch()` | `{ success: boolean }` |

#### 管理（`admin`） {#admin-admin}

| メソッド | 戻り値 |
| --- | --- |
| `shutdown({ force? })` | `{ success: boolean }` |
| `reloadConfig()` | `{ success: boolean }` |
| `setMetricsEnabled({ name?, enabled })` | `{ success: boolean }` |

#### ハートビート（匿名） {#heartbeat-anonymous}

| メソッド | 戻り値 |
| --- | --- |
| `ping()` | `{ uptime, version, pid }` |

#### RPC プラミング（`admin`） {#rpc-plumbing-admin}

| メソッド | 戻り値 |
| --- | --- |
| `exec({ name, service, method, args })` | `unknown`（呼び出されたメソッドが返す任意の値） |

`exec` は、`omnitron exec api users findById u_42` が経由するメソッドです。管理対象アプリ上で任意のメソッドを呼び出すことは特権操作であるため、**admin 権限が必須**となっています。

## 認証フロー {#auth-flow}

認証はトランスポートごとに意図的に分離されています。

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

Unix ソケットでの認証バイパスは**意図的な仕様**です。ファイルモードが `0o600` であるため、デーモンと同じ UID を持つユーザーしかソケットを開けません。OS がソケットへの書き込みを許可しているのであれば、デーモンはそのリクエストを信頼します。一方、TCP と HTTP では常に JWT が必要になります。

## デーモンクライアント — `daemon-client.ts` {#daemon-client--daemon-clientts}

オペレーター API は、`@omnitron-dev/omnitron/operations` を通じて型付きのローカルクライアントを公開しています。このクライアントはデーモンオーナーの Unix ソケットに接続し、ローカル CLI と同じ権限を持ちます。ブラウザコード内ではなく、オペレーターホスト上に保持してください。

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

ローカルおよびフリートの TCP クライアントは、接続ライフタイムの処理を共有します。同時呼び出しは1つの接続試行を共有し、保持されたサービスハンドルはバックエンドの置き換え後に再接続します。接続、到達可能性、およびティアダウンにはそれぞれ個別の境界が設定されています。処理中（in-flight）の応答が失われた場合、再実行せずに呼び出しを拒否（reject）します。バックエンドの置き換えをまたいでクライアントを保持するアプリケーションをアップグレードする前に、[長期稼働する RPC クライアント](./backend-handoff.md#long-lived-rpc-clients)を参照してください。

## 自動再起動とバックオフ {#auto-restart-and-backoff}

アプリケーションはエコシステムの `supervision` 設定を継承します。特定のアプリに対して設定を上書きするには、`apps[].restartPolicy` を使用します。デフォルトでは、60秒のローリングウィンドウ内で最大5回の自動再起動が開始されます。最初のリトライは1秒待機します。同じウィンドウ内のそれ以降のリトライでは、最大30秒までの指数バックオフが使用されます。自動リトライを無効にするには、アプリの再起動ポリシーで `maxRestarts: 0` または `enabled: false` を設定してください。

クラシックスクリプトがリトライ回数を使い切って再び失敗した場合、オーナーはそれを `crashed` としてマークし、`app:escalated` を発行して、新しいリトライ枠で再試行するまで10分間待機します。Titan が監視する子プロセスの場合、リトライ枠を使い切るとその子プロセスの自動リカバリが終了します。クリティカルな子プロセスの障害は、そのスーパーバイザーにエスカレーションされます。

バックオフ中またはクールダウン中に保留中の起動をキャンセルするには、`omnitron stop <app>` を使用します。新しい起動が要求されるまで、アプリは停止状態のままになります。準備ができたら、`omnitron start <app>` を実行してください。停止中のスタックについては、`omnitron stack start <project> <stack>` を使用して、そのアプリケーション群をまとめて復元します。

## 障害シナリオ {#failure-scenarios}

| シナリオ | デーモンの動作 |
| --- | --- |
| 停止リクエスト中にクラシックアプリが終了した場合 | アプリを停止済みとしてマークします |
| クラシックアプリが予期せず終了した場合 | 終了を記録し、設定された再起動ポリシーを適用します |
| 子プロセスがハングした場合（ハートビートなし） | ヘルスプローブが失敗し、猶予期間後に再起動します |
| デーモン自体がクラッシュした場合 | systemd / launchd が再起動し、永続化された SQLite 状態から復元します |
| ロックファイルの PID は生存しているがデーモンがハングしている場合 | `omnitron kill` でロックを強制削除します |
| 2つの `omnitron up` が競合した場合 | 後続が PID ロックの取得に失敗し、エラーで終了します |
| 状態の永続化時にストレージ障害が発生した場合 | エラーログを記録し、インメモリ状態で継続して次回のフラッシュ時に再試行します |
| ディスクがいっぱいになった場合 | 状態の永続化およびログ出力が明示的にエラーとなります |
| クラスター分割（cluster.enabled）が発生した場合 | 双方でリーダーが選出される可能性があり、手動の `step-down` で解消します |

## 運用ランブック {#operating-runbook}

| 目的 | コマンド |
| ------------------------------------- | ------------------------------------------------ |
| デーモンは起動していますか？ | `omnitron ping` |
| 現在何が実行中ですか？ | `omnitron status` / `omnitron --json status` |
| 強制シャットダウン | `omnitron down`（グレースフル）または `omnitron kill`（強制） |
| 変更したデーモン起動ポリシーを適用する | [バックエンドの置き換え](./backend-handoff.md)を準備して確認するか、再起動をスケジュールする |
| ロック保持者を確認する | `cat ~/.omnitron/daemon.pid` |
| 置き換え・復旧状態を確認する | `omnitron backend status` |

プロセスをリセットするために `daemon-state.db` を削除しないでください。このファイルにはプロジェクトおよびノードの登録情報、実行インテント、バックアップインデックスも保持されています。`secrets.enc` を削除するとファイルプロバイダーの保管庫が破壊されます。これらのストアを復旧する場合は、データ損失およびロールバック計画を確認した上で、検証済みのバックアップからのみ行ってください。プロセスの変更には、通常のアプリケーションおよびスタックのライフサイクルコマンドを使用してください。

## アンチパターン {#anti-patterns}

- **デーモン状態 DB を手動で編集すること。** 永続化された状態は、手動で編集できる JSON ファイルではなく SQLite DB（`~/.omnitron/data/daemon-state.db`）に格納されています。スキーマは将来変更される可能性があり、直接変更すると次回再起動時に破損する恐れがあります。状態を変更するには CLI を使用してください。
- **同じ `~/.omnitron/` に対して 2 つのデーモンを実行すること。** ロックを巡って競合します。複数のデーモンを実行する場合は、異なるホームディレクトリを指定する必要があります。
- **JWT シークレットを設定せずに TCP ポートを公開すること。** ポートに到達できる誰でも、最小限の参照が可能になるほか、デフォルトロールによって操作・管理まで行えてしまいます。ポート `9700` を開放する前に認証を設定してください。
- **`kill` を日常的に使用すること。** 強制終了ではグレースフルシャットダウンがスキップされるため、保留中のログが失われたり、子プロセスが init へ再親付けされたりする可能性があります。まずは `down` を使用してください。
- **デーモンの実行中にロックファイルを削除すること。** その後 2 つのデーモンが起動してしまう不整合な状態を引き起こします。

## ソースランタイムの更新 {#updating-a-source-runtime}

結合モードでは、デーモンがアプリケーションプロセスを直接監視します。デーモンを置き換えるには、管理されたメンテナンスウィンドウが必要です。常駐オーナーは、バックエンドの更新をまたいで実行中のアプリケーションを維持できます。[ハンドオフ手順](./backend-handoff.md)を選択する前に、報告された実行モードを確認してください。

1. アクティブなビルド、有効化されたスタック、アプリケーションの状態、およびリモートノードのプロセス ID を記録します。ロールバックに必要なデーモン設定、アカウントデータベース、プロジェクトレジストリ、ランタイム依存関係、およびビルドを保存します。永続データボリュームと既存のエクスペリメント登録は保持してください。
2. 対象のリビジョンを別途ビルドして検証します。リポジトリの正確な `packageManager` バージョンを使用し、インストール済みサービスが使用する Node 実行ファイルでネイティブ依存関係をテストします。パッケージマネージャーは、そのサービスから利用可能な永続パスに配置しておいてください。
3. 監視対象のチェックアウトを置き換える前に OS スーパーバイザーをアンロードします。管理下のアプリケーションプロセスが停止するまで待機します。クリーンな作業コピーをファストフォワードし、検証済みのロックファイルからインストールします。他のブランチとローカル設定は保持してください。
4. 各ソースアプリケーションのアダプターと Titan を、その凍結済みロックファイルからインストールします。これらは単一の物理的な Titan パッケージに解決される必要があります。デーモンは独自の SDK を使用してもかまいません。古いインストールをアップグレードする場合は、アクティブなオーナーのケーパビリティを確認してください。公開済みデプロイでは、固定されたフレームワークアーティファクトが使用されます。
5. 同じリビジョンからデーモンと Console をビルドし、その後 OS による監視を復元します。有効化された各スタックとその子プロセスを、保存したベースラインと照合して確認します。デーモンが応答していることは、アプリケーションの起動が完了したことを意味するわけではありません。
6. Console を再読み込みし、[アクセス制御](./access.md)、[SSH ホスト ID とセッション](./terminal.md)、アプリケーションのヘルス状態、および監査レコードを検証します。ローカルアップグレードの場合は、リモートノードのプロセスが変更されていないことを確認してください。

記録されたパッケージツリーが利用できない場合でも、不変のエクスペリメントマニフェストはそのまま保持してください。元の環境を復旧するか、別途登録されたエクスペリメントを作成してください。古いハッシュを変更すると再現性が損なわれます。


### 実行ハンドオフ: アーキテクチャ境界 {#execution-handoff-architecture-boundary}

結合モードでは、制御デーモンが Titan PM スーパーバイザー、fork IPC チャネル、ワーカースレッド、およびアプリケーションルーティングを所有します。fork ワーカーは親との切断時に終了し、親プロセス終了ウォッチドッグとコールドスタートジャニターがその所有権を強制します。単に `stopAll` を無効化したり PID を再利用したりすると、インプロセスワーカーが失われるか、管理外のプロセスが作成されてしまいます。

常駐モードでは、別途監視される実行オーナーが Titan PM を使用して、バックエンドの置き換えをまたいでアプリケーションプロセス、スレッド、再起動ポリシー、ログキャプチャ、メトリクス、および子レジストリを管理します。Omnitron はプロジェクトのオーケストレーションと RBAC を保持し、認証されたローカル Netron RPC を通じて通信します。コントローラーがアタッチするには、プライベートソケットと永続的なホスト ID を検証する必要があります。PID の存在だけでは本人性の証拠にはなりません。

所有権の移譲には、単調増加するフェンシングエポックと単一のアクティブライターが必要です。新しいコントローラーを準備し、希望する設定をホストの実際のレジストリと照合してから、ライターリースをアトミックに移譲します。コマンドにはエポックと操作 ID が含まれ、ホストは古いライターを拒否してリトライの重複を排除します。コントローラーが停止しても既存のワークロードの監視は継続され、認可と所有権が検証できるまで新しい変更操作のみが停止します。テレメトリには有界で観測可能なバッファーがあり、暗黙の欠損ではなく確認応答を伴って再開されます。

ケーパビリティの確認、候補の準備、コントローラーの切り替え、およびロールバックの検証には、[バックエンドハンドオフ手順](./backend-handoff.md)を使用してください。既存の結合モードワーカーの移行には管理された再起動が 1 回必要です。その後の制御デーモンの更新をまたいで存続できるのは、すでに実行ホストによって所有されているワーカーのみです。不変のアプリケーションランタイムおよびエクスペリメント登録は、コントローラーのアップグレードとは分離して維持する必要があります。

## 関連項目 {#see-also}

- [アーキテクチャ](./architecture.md) — 全体像におけるデーモンの位置づけ
- [オーケストレーター](./orchestrator.md) — デーモンがアプリケーションを引き渡す先
- [サービスリファレンス](./services-reference.md) — 全 19 個の RPC サービス
- [CLI](./cli.md) — このデーモンと通信するすべてのコマンド
