---
sidebar_position: 6
id: "ja/omnitron/services-reference"
slug: "/ja/docs/omnitron/services-reference"
title: "サービスリファレンス"
description: "デーモンが公開するすべての RPC サービス — 名前、メソッド、ロール。"
locale: "ja"
canonicalId: "omnitron/services-reference"
canonicalSha256: "36d60db48439cfe0"
---

# サービスリファレンス {#services-reference}

以下の[インデックス済みソース](../reference/api-index.mdx)について、サービス ID とパブリックメソッド数を確認できます。クライアントが呼び出せるメソッドは、ロール、トランスポートの制限、および有効化されたモジュールによって決まります。ローカル管理者と登録済みピアでは、フロー転送のレビューに使用するサービスが異なります。[デーモン認証](./daemon.md#auth-flow)

Web サイトリポジトリのルートから、サンプルパスを別途取得した Omni ソースチェックアウトのパスに置き換えて、このページを再確認してください。

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

このチェックでは、デーモンおよびインポートされた Titan ヘルスサービスから各サービスクラスとその `@Public` メソッドを読み取り、表の内容と比較します。[ソースチェックアウトの手順](../community/contributing.md#work-on-the-documentation)を参照してください。

## クイックインデックス {#quick-index}

| ファイル | サービス ID (Netron) | メソッド数 | ロールゲート（代表例） |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | コントロールプレーン読み取り（ステータス）; ローカル Unix 管理者（制御アドレスおよび Console 公開） |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer（有効な権限）+ admin（アカウント） |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + ライブのユーザーセッション / 信頼されたローカル CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer（読み取り + 自身の既読確認）+ operator（変更） |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | 混在（5 件が allowAnonymous、2 件が認証済み） |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer（読み取り）+ admin（変更） |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer（履歴）+ operator（デプロイ/ロールバック） |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer（購読、購読解除、統計） |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | viewer による読み取り、operator によるインベントリおよび配置保留（`drainNode`/`resumeNode`）、admin によるオフラインリリース |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | operator はグラフのプレビューとルームプロポーザルの送信を行います。管理者は有効化、配信、および既読確認を管理します。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | 管理者は準備、招待、失効、配信、および受信側コントローラーの受領確認を行います。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | ピアプローブおよび受領確認のための登録済みサービス ID と転送許可。 |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 27 | viewer によるインベントリおよびストレージの参照、operator によるコンテナ制御、コントロールプレーンのストレージ許可、制限されたホストおよびゲートウェイアクション |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | ログクエリおよび統計には viewer、`readLocalLaunchLogs` には `service_role` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 53 | viewer によるインベントリ、operator によるバンドル操作、admin による修復、訓練（ドリル）、システム遷移、および Linux ユーザーマネージャーペアの更新 |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | 各操作では、登録済み ID、署名、またはセレモニー固有の証明を検証します。[オーナー復旧](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + ライブのユーザーセッション / 信頼されたローカル CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | viewer による読み取りおよび停止レビュー。operator によるライフサイクル、開始レビュー、およびリリースチェック。管理者による登録管理、ホスト/移行/配置レビュー、ローカルゲートウェイの再読み込み、準備済みリリース移行、レビュー済み追加型 PostgreSQL マイグレーション、およびマシン認証情報受信プロトコル |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | viewer によるインベントリ、operator によるテストプレビュー、ログ、ビルド、およびアテステーション、admin によるプルーニングおよびオーバーライド |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | プライベートなローカル Unix ソケット経由でのインスタンス管理者。 |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | operator によるルームアクション、ターンスコープツール、およびローカル接続されたアダプター。 |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | コントロールプレーン読み取り、制限された修復、およびマシン専用の訓練（ドリル）操作 |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`。[`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer（読み取り）; operator/admin（取り込み） |

クラスターへの参加機能は、コントローラー、ワーカー、およびスタンドアロンデーモンで公開されています：

| ファイル | サービス ID (Netron) | メソッド数 | ロールゲート |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | 認証済み読み取りおよび管理者のステップダウン |

さらに、コアスーパーバイザーがあります：

| ファイル | サービス ID | メソッド数 | ロールゲート |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | 混在 — [デーモン](./daemon.md#rpc-surface--omnitrondaemon-service)を参照 |

デーモンは、ロールで保護されたメトリクスファサードを公開し、Titan ヘルスサービスをインポートしています：

| ファイル | サービス ID | メソッド数 | ロールゲート |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | viewer/コントロールプレーン読み取り（`getStorageStatus` を含む）、operator/コントロールプレーンによる `flush`、admin による `cleanup` および `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | パブリックな `live` および `ready`、5 つの詳細メソッドはコントロールプレーン読み取りアクセスが必要 |

`OmnitronMetrics` はすべてのメソッドで認可を必要とします。特定のデーモンが未認証の接続に対してどの診断メソッドを公開しているかを確認するには、`omnitron doctor` を使用してください。検出された公開範囲は `auth.anonymous-surface` として報告されます。

## 命名規則 {#naming-convention}

ほとんどのサービス ID は、バージョンサフィックスなしの `Omnitron<Subsystem>` というパスカルケース（PascalCase）の形式を使用します。`Health@1.0.0` は例外であり、今後名前が変更されることはありません。この ID は Netron 独自のバージョン付き形式であり、このモジュールをインポートするすべてのアプリケーションに対して `@omnitron-dev/titan-health` が宣言しているため、Omnitron 側で変更するものではないからです。サフィックスを含めた状態でクエリを実行してください。

## `availableServices` に一覧表示される内容 {#what-availableservices-lists}

`query_interface` が失敗すると、デーモンは保持している ID をログに記録します。その一覧はこのページの**スーパーセット**です。管理対象アプリケーションも、同じ Netron レジストリに独自のサービスを登録するためです。アプリケーションは、デーモン自身のサービスと並んで `TransformWorker` を登録できます。その一覧に名前が含まれていてもデーモンのサービスである証拠にはならず、このページに記載されていないことも漏れがある証拠にはなりません。

Netron の標準的なインターフェース機構を使用してサービスをクエリします：

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI および Web アプリは、内部でまさにこの仕組みを使用しています。デーモンサービス向けの型付きクライアントインターフェースは `@omnitron-dev/omnitron/dto/services` から公開されています（`IDaemonService`、`IProjectRpcService`、`IOmnitronAuthService`、`IOmnitronLogsService`、`IOmnitronInfraService`、`IOmnitronDeployService`、`IOmnitronNodesService`、`IOmnitronReleaseService`、`IOmnitronPipelinesService`、`IOmnitronAlertsService`、`IOmnitronFleetService`、`IOmnitronMetricsService`、`IOmnitronFlowsService`、`IOmnitronStudioService`、`IOmnitronFilesService`、`ITelemetryResetService` など）。専用のローカル Unix ソケット上のプライベートな内部デーモン/ガーディアン IPC サービス（`OmnitronBackendControl`、`OmnitronExecution`、`OmnitronSupervisor`、`OmnitronPreservedDataOwner`）は、パブリックなデーモンバスには公開されません。

## サービス別の概要 {#per-service-summary}

各サブセクションでは、直接呼び出せるメソッドを一覧で示します。パラメーターと戻り値の完全な型については、`src/services/<name>.rpc-service.ts` およびそこからインポートされている `src/shared/dto/` の型定義を参照してください。

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

オペレーターが定義したしきい値（メトリクスが値を超過した、アプリが N 回クラッシュしたなど）に対するアラートルールと通知配信を管理します。

| メソッド | 効果 |
| ------ | ------ |
| `getRules()` | すべてのアラートルール |
| `createRule(...)` | 新しいルールを定義 |
| `updateRule({id, expectedRevision?, ...})` | ルールを更新（オプションの `expectedRevision` で同時編集をガード） |
| `deleteRule({id, expectedRevision?})` | ルールを削除（オプションの `expectedRevision` を含む `AlertRuleTarget`） |
| `getEvents({ruleId?, status?, limit?})` | 発火したアラートイベント |
| `acknowledgeAlert({alertId})` | 確認済みとしてマーク（確認者は認証済みセッションから取得） |
| `getActiveAlerts({limit?, inboxFor?})` | 現在発火中で未解決のアラート（`inboxFor` を渡すとユーザーごとの既読状態を射影） |
| `markNotificationsRead({inboxFor, ids})` | ユーザーごとのアラート受信トレイの既読レシートを永続化（`viewer` 以上） |
| `getSummary()` | 集計カウント（open / acknowledged / resolved） |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

ユーザー認証、セッション管理、JWT 発行を行います。

| メソッド | 効果 |
| ------ | ------ |
| `signIn(credentials)` | セッションを開始し、JWT とセッション ID を返す |
| `validateToken({token})` | JWT を検証し、クレームを返す |
| `validateSession({sessionId})` | セッション ID を検証 |
| `refreshSession({sessionId})` | セッションの有効期限を更新 |
| `signOut({sessionId})` | セッションを破棄 |
| `getActiveSessions()` | 呼び出し元自身のアクティブなセッション一覧を取得 |
| `changePassword({oldPassword, newPassword})` | セルフサービスによるパスワード変更 |

`signIn`、`validateToken`、`validateSession`、`refreshSession`、および `signOut` はすべて `allowAnonymous` です（セッション ID / トークンが資格情報となります）。`getActiveSessions` と `changePassword` は `@Public({ auth: true })` であり、認証済みの任意の呼び出し元が自身のアイデンティティに対して操作できます（管理者権限は不要です）。

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

データベースのバックアップ、リストア、およびスケジューリングを行います。

| メソッド | 効果 |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | 1 つのデータベースのワンショットバックアップ |
| `createArtifactBackup({project, stack, kind, bucket?})` | 1 つのスタックの `storage-objects`（明示的なバケット指定）または `tor-keys` を取得 |
| `createAllBackups(...)` | 登録されているすべてのデータベースをバックアップ |
| `createFullBackup(...)` | データベース以外の状態を含むフルバックアップ |
| `listBackups({database?})` | 利用可能なバックアップ一覧を取得 |
| `restoreBackup({backupId, operationId?})` | バックアップからリストア |
| `deleteBackup({backupId})` | バックアップファイルを削除 |
| `setSchedule({database, cron})` | 定期バックアップを設定 |
| `getSchedule({database})` | 現在のスケジュールを読み取り |
| `listSchedules()` | 設定されているすべてのスケジュール |
| `getBackupStatus()` | 有効なデータベース転送バジェット、スケジュールの結果、次回実行予定、およびスタックのカバレッジ |
| `removeSchedule({database})` | スケジュールを削除 |
| `listOperations()` | レビュー済みの不明なバックアップを含む、保留中のバックアップおよびリストアのレシート |
| `getOperation({id})` | 保持されている操作レシートを読み取り（存在しない場合は `null`） |
| `cancelOperation({id, revision})` | レビュー済みの正確な操作リビジョンのキャンセルを要求 |
| `reconcileOperation({id, revision})` | バックエンドの所有権が失われた後に保持されている実行証跡を検査（効果の再実行は行わない） |
| `acknowledgeUnknownBackup({id, revision, reason})` | 不明な結果とリストア制限を保持したまま新しいバックアップを許可する管理者の決定を記録（0.4.13 以降で利用可能） |

`omnitron backup` コマンドによって実行されます。読み取り操作（`listBackups`、`getSchedule`、`listSchedules`、`getBackupStatus`、`listOperations`、`getOperation`）には `viewer` 権限が必要であり、すべての変更操作には `admin` 権限が必要です。

操作 ID は 1 回の試行を識別します。同じ ID を再利用してもバックアップやリストアは再実行されません。キャンセルまたはリコンシリエーションの前に最新のレシートを読み取ってください。リビジョンが変更されている場合は拒否されます。完了が未確認の間、キャンセルは `cancelling` または `unknown` を返す場合があり、リストアによってすでに適用されたデータベースへの書き込みを取り消すことはありません。リコンシリエーションは記録された実行リソースを観測するものであり、プロセスが存在しないことから成功を推測したり、未確認の操作を再実行したりすることはできません。管理者レビューは認証済みアクターと正確なリビジョンを記録しますが、アーカイブを認定したりエグゼキューターを停止したりするものではありません。オンライン／オフラインの受け入れ条件および互換ランタイム要件については、[不明なバックアップのレビュー](./cli.md#backup-unknown-review)を参照してください。

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

レガシーなアプリ単位の操作レコードへの互換アクセスを提供します。

| メソッド | 効果 |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | 拒否：リリース／スタックのデプロイワークフローを使用してください |
| `rollback({app, deployedBy?})` | 変更前に拒否：スタックワークフローから前のリリースを選択してください |
| `getHistory({app?, limit?})` | 保持されているレガシー操作レコード（ラベルはアーティファクトの証跡ではありません） |
| `listDeployableApps()` | 空のリスト：アプリ単位のアーティファクトエグゼキューターはインストールされていません |

過去の戦略ラベルは記録されたリクエストとして保持されているものであり、実装されたロールアウトの証跡ではありません。

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Docker および SSH を横断して Omnitron 管理対象ターゲットを検出します。

| メソッド | 効果 |
| ------ | ------ |
| `discoverContainers()` | ローカルの Docker をスキャン |
| `discoverNodes({hosts})` | 指定されたホストを SSH スキャン |
| `scanAll()` | 統合スキャン |

`omnitron discover` によって使用されます。

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Netron 上のプロセス間イベントバスです。Web アプリはライブ UI 更新のためにここへサブスクライブします。

| メソッド | 効果 |
| ------ | ------ |
| `subscribe({channels, ...})` | サブスクライバーを登録し、`subscriberId` を返す |
| `unsubscribe()` | 呼び出し元の接続が所有するサブスクリプションを解除 |
| `getStats()` | サブスクライバー数 |

3 つのメソッドはすべて viewer を許可します。イベントの発行はデーモン内部で行われます。

型付きのチャネル定数とイベントペイロードは `@omnitron-dev/omnitron/dto/events` からエクスポートされています（`APP_EVENTS`、`INFRA_EVENTS`、`ALERT_EVENTS`、`METRICS_EVENTS`、`PROJECT_EVENTS`、`STACK_EVENTS`、`NODE_EVENTS`、`DAEMON_EVENTS` — `DAEMON_EVENTS.INBOX_CHANGED` = `'daemon.inbox_changed'` を含む — `ALL_EVENT_CHANNELS`、`DAEMON_EVENT_TASK` = `'omnitron:event'`、さらに `DaemonEvent<T>` および `EventChannel` 型）：

```typescript
import {
  APP_EVENTS,
  ALERT_EVENTS,
  DAEMON_EVENT_TASK,
  type DaemonEvent,
  type EventChannel,
} from '@omnitron-dev/omnitron/dto/events';

const channels: EventChannel[] = [
  APP_EVENTS.STARTED,
  APP_EVENTS.CRASHED,
  ALERT_EVENTS.FIRED,
];

function handleDaemonEvent(event: DaemonEvent) {
  if (event.channel === ALERT_EVENTS.FIRED) {
    console.warn(`[${DAEMON_EVENT_TASK}]`, event.data);
  }
}
```

### `OmnitronFleet` — `fleet.rpc-service.ts` {#omnitronfleet--fleetrpc-servicets}

ノード横断のフリート操作（ノード登録、ドレイン、ロール設定）を行います。

| メソッド | 効果 |
| ------ | ------ |
| `listNodes()` | 登録されているすべてのノード |
| `getNode({nodeId})` | 1 つのノードを検査 |
| `getSummary()` | 集計ヘルス／カウント |
| `registerNode(registration)` | フリートにノードを追加 |
| `removeNode({nodeId})` | 削除 |
| `setRole({nodeId, role})` | ノードを昇格／降格 |
| `drainNode({nodeId})` | エンドポイント配置ホールドを設定（`{ success, drainRevision }`）。実行中のプロセスは稼働を継続 |
| `resumeNode({nodeId, drainRevision})` | ノードに最新のハートビート（`<= 30s`）があり、`drainRevision` が一致する場合に配置ホールドを解除（`operator`） |
| `releaseOfflineNode({nodeId, drainRevision})` | オフラインノードの配置ホールドを解除し、オフラインとしてマーク（`admin`） |

読み取り操作（`listNodes`、`getNode`、`getSummary`）には `viewer` 権限が必要で、インベントリ更新および配置ホールド操作（`registerNode`、`removeNode`、`setRole`、`drainNode`、`resumeNode`）には `operator` 権限が必要です。`releaseOfflineNode` には `admin` 権限が必要です。スケジューラーは自身の登録に対してローカルの生存状態（liveness）を記録します。

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

アクティブヘルスプローブ — HTTP / TCP / DB チェックをオンデマンドで実行します。

| メソッド | 効果 |
| ------ | ------ |
| `checkApp({appName, port?})` | 1 つのアプリをプローブ |
| `checkApps()` | すべてのアプリをプローブ |
| `checkInfrastructure()` | Postgres / Redis などをプローブ |
| `checkAll()` | プラットフォーム全体のヘルスレポート |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

プロビジョニング済みインフラストラクチャのインベントリ、コンテナ制御、およびホスト所有の Ingress を管理します。

| メソッド | 効果 |
| ------ | ------ |
| `getState()` | インフラストラクチャ全体の状態（コンテナ、環境変数、ネットワーク） |
| `listContainers({owner?}?)` | すべての管理対象コンテナ（オプションの `owner` フィルター） |
| `getConnectionInfo({service, project?, stack?})` | 論理サービス向けに解決されたホスト / ポート / 資格情報 |
| `getContainerLogs({container, expectedContainerId?, tail?})` | 1 つのコンテナのログを末尾から取得 |
| `startContainer({container, expectedContainerId?})` | 管理対象コンテナを起動（`ManagedContainerTarget`） |
| `stopContainer({container, expectedContainerId?, timeout?})` | 管理対象コンテナを停止（`ManagedContainerTarget`） |
| `removeContainer({container, expectedContainerId?})` | 管理対象コンテナを削除（`ManagedContainerTarget`） |
| `reviewStack` | リコンサイルせずに、保持のために既存のスタックインフラストラクチャを検査 |
| `provisionStack` / `inspectHostServices` | 実行ホスト上のインフラストラクチャをリコンサイルまたは検査 |
| `observeHostStartup` | コマンドライン、ログ、資格情報を読み取らずに、選択したホストユニットをポーリング |
| `selectGatewayModule` | 受信側の停止下で、保持されたゲートウェイ上のレビュー済み Lua モジュールを検証して選択 |
| `configureHostIngress` / `getHostIngress` | Ingress の所有権を設定、または設定済み／観測された状態を読み取り |
| `checkHostIngress` / `validateHostIngress` | 提案された変更を検査し、公開入力を検証 |
| `applyHostIngress` / `removeHostIngress` | 世代チェック付きで所有者の Ingress を公開または削除 |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | 期待される世代を使用して所有者を復元、またはテイクオーバーをロールバック |
| `recoverHostIngress` | 中断された Ingress 公開をリカバリ |
| `observeStorage` / `storageActivity` | ローカルのストレージ余裕量、マウント制限（`readyDecline?`）、およびアクティブ／一時停止中のストレージバッチ予約を読み取り（`CONTROL_PLANE_READ_ROLES`） |
| `storageStatus` / `reserveStorage` / `submitStorage` / `settleStorage` | 境界付きコントローラーのストレージバッチチケットを検査、予約、送信、および精算（`CONTROL_PLANE_ROLES`）。`observedSettlement: true`、`jobVersion` / `withdrawalDigest` バインディング（`outstandingVersionDigest`、`outstandingTopology`、`declined`、`recovered`）、書き込み直後の最新の `settleStorage({ ticket, outcome, snapshot?, recovery? })`、および `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, ticket? })` による未請求の取り下げをサポート |

viewer はインベントリとログを読み取ることができます。コンテナの起動、停止、削除には operator または administrator が必要です。接続詳細、プロビジョニング、ホスト検査、ゲートウェイ選択は operator、administrator、および認証済みマシンを許可します。Ingress 設定、テイクオーバーのロールバック、リカバリには `admin` または `service_role` が必要です。サービス資格情報は、その資格情報を許可するメソッドのみを付与します。

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Kubernetes 連携です。

| メソッド | 効果 |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Pod の一覧を取得 |
| `getPod({name, namespace?})` | 単一の Pod を取得 |
| `deletePod({name, namespace?})` | Pod を削除 |
| `getPodLogs({name, namespace?, tail?})` | ログの末尾を取得 |
| `listDeployments({namespace?})` | Deployment の一覧を取得 |
| `scaleDeployment({name, replicas, namespace?})` | スケールを変更 |
| `restartDeployment({name, namespace?})` | ローリング再起動を実行 |
| `listServices({namespace?})` | Service の一覧を取得 |
| `execInPod({pod, command, namespace?})` | Pod 内でコマンドを実行 |

`omnitron k8s ...` から呼び出されます。すべてのメソッドで `admin` が必要です。

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

ログのクエリとストリーミングを行います。

| メソッド | 効果 |
| ------ | ------ |
| `queryLogs({app?, appPrefixes?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | ログをフィルタリング |
| `getLogStats()` | アプリごとのログサイズとローテーション統計を取得 |
| `getIngestionStats()` | 取り込み数／ドロップ数の合計およびバッファ深度を取得 |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | 直近 `tail` 件のエントリを古い順に取得（デフォルト 100） |
| `readLocalLaunchLogs({handles, ...})` | 確定したハンドルおよび起動ウィンドウに対する受信側ローカルの `logs` データベース行（`nodeId IS NULL`）をページング取得（`service_role`） |

`omnitron logs` は `queryLogs` または `streamLogs` を呼び出します。全文検索フィルターは `grep` ではなく `search` である点、および `streamLogs` はポーリングであり、現在時刻までの 1 ページを返すだけでサブスクリプションを開いたまま保持しない点にご注意ください。

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

登録済みマシンの確認、ヘルス履歴の検査、またはソフトウェアの管理を行うには `OmnitronNodes` を使用します。操作手順については、[Linux 配信とリカバリ](./cluster.md#linux-system-delivery)を参照してください。

| メソッドカテゴリ | メソッド |
| --------------- | ------- |
| インベントリ | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| チェック | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| 履歴 | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| その他 | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| リモートデーモン | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| メッシュとテレメトリ | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| 履歴の修復（admin） | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| バンドル操作 | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [アラート配信ドリル](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| パッシブステージリカバリ | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| システムの配信と有効化 | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `transitionSystemPair`（`prepare`/`apply`/`recover`/`observe-prepare`/`observe`/`observe-external`） |
| ユーザーマネージャーペアの更新（admin） | `prepareUserPair`, `placeUserOperator`, `importUserPair`, `transitionUserPair` |
| アップグレード | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| マネージドバックエンドのロールアウト | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout`（`KernelRolloutTarget` 上で `preflightSelectionRevision` を公開） |

Web アプリが緑・黄・赤の稼働状況バーを描画するために使用するアップタイムバーの仕組みを含みます。

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Console、CLI、およびローカル MCP で共有される Xec とシェルの自動化機能です。Omnitron 0.4.13 以降、`prepareRun`、`startRun`、`resumeRun`、`reconcileRun`、および呼び出し元が生成する安定した実行 ID は、単一の永続的な実行契約を共有します。すべてのメソッドで `admin` が必要であり、人間のセッションはサービス境界で再検証されます。変更操作は、効力を発揮する前に監査インテントを記録する必要があります。

| メソッド | 効果 |
| ------ | ------ |
| `createPipeline(definition)` | パイプラインを定義 |
| `updatePipeline({id, definition, expectedRevision})` | ID と実行履歴を保持したまま、レビュー済みの定義を条件付きで置換 |
| `getPipeline({id, workspace?})` | 単一のパイプライン、そのリビジョン、および条件付き更新の可否を取得 |
| `listPipelines(query?)` | 登録済み定義の一覧を取得（任意のページネーション／フィルタークエリ対応） |
| `listWorkspace({project, stack?, limit?})` | 選択したワークスペースの定義および過去の実行サマリーを返却。定義は現在のターゲットを使用し、実行は承認時に記録されたターゲットを使用 |
| `deletePipeline({id})` | パイプラインを削除 |
| `prepareRun({runId, id, expectedRevision, params?})` | 実行せずに安定したリクエストを永続化 |
| `startRun({runId, expectedDigest, params?})` | レビュー済みリクエストを一度だけ取得（クレーム）、または既存のレシートを回復 |
| `resumeRun({runId, expectedDigest, params?})` | 完了済みの作業を保持し、不確実な影響をブロックしながら、レビュー済みのチェックポイントから続行 |
| `reconcileRun({runId})` | ディスパッチを行わずにリモートの起動レシートを検査し、ターゲットの収束または不明な結果を保持 |
| `executePipeline({runId, id, expectedRevision, params?})` | 同じ安定した実行 ID 契約を通じて準備および開始を実行 |
| `cancelRun({runId})` | キャンセルを要求し、所有されている実行の完了を待機 |
| `getRunStatus({runId})` | ステップごとの上限付き出力と診断情報を含む単一の実行を取得 |
| `listRuns({pipelineId?, limit?})` | 上限付きの履歴サマリーを取得（ステップ出力およびパラメーターは除外） |
| `inspectPhysicalRestore({project, stack, ...})` | 物理的な PostgreSQL リストアのリハーサルと記録された証跡を検査 |

実行制限、リビジョンレビュー、キャンセル、および障害リカバリについては、[Xec 自動化](./automation.md)を参照してください。`kind: "release"` ステップは `PipelineReleaseTarget`（登録済みのプロジェクト、スタック、アプリ、プロデューサー成果物 ID、およびパッケージ相対のコンパイル済みエントリ）を保持します。検証済みの常駐オーナーが実行可能ファイルを提供します。試行ごとの `PipelineReleaseExecution` レコードは、観測されたインストールとオーナーの証跡を保存された定義とは分離して保持します。詳細は[ピン留めされたリリースステップ](./automation.md#execute-a-pinned-release)を参照してください。子プロセスは信頼できないエージェントコードのためのサンドボックスではありません。

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` は管理者専用です。制限付きの子プロセス内でブートストラップ宣言を取得し、最後に成功したスナップショットを永続化します。`refreshed` とアプリケーションごとの `failures` を返し、失敗時は前回のメタデータを保持します。viewer ロールの `getTopology` および `getTopologyWorkspace` は、ブートストラップコードをインポートせずに宣言元、取得時刻、およびカバレッジ警告を報告します。[宣言カバレッジ](./topology.md#declaration-coverage)を参照してください。

`inspectInstalledArtifacts({ project, stack })` は明示的な viewer 操作です。保持されているアーカイブのハッシュおよびバイト数をリリースカタログと比較し、変更されたインストール済みエントリポイントおよびフレームワークビルドのメタデータを報告します。起動レシートは一切作成しません。ノード側の対となる `OmnitronDaemon.inspectInstalledArtifacts({ names })` は、正規オーナーインベントリキーを受け取り、人間の閲覧者および認証済みクラスタサービス ID を許可します。どちらも読み取り専用で負荷上限が定められており、ステータスポーリングには含まれません。[リリースエビデンス](./releases.md#understand-what-is-built-and-what-is-running)を参照してください。

`diagnoseStack({ project, stack })` は viewer 操作です。プロビジョニングやアプリケーションブートストラップのインポートを行わずに、タイムスタンプ付きの前提条件チェック、計画された変更、および明示的な未検証カバレッジを返します。インポートされた構成名は Start と同じランタイムスコープに解決され、レポートには公開プロジェクト名およびスタック名が保持されます。同時リクエストを行った閲覧者は、実行中のインスペクションを共有します。[起動前の準備状態](./console.md#stacks)を参照してください。

プロジェクトおよびスタックのレジストリは、リリースチェック、アカウント操作、インフラストラクチャの所有権、およびノードごとのライフサイクルレシートを公開します。

| メソッドカテゴリ | メソッド |
| --------------- | ------- |
| プロジェクト | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| プロジェクトアプリとトポロジ | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| ターゲットワークスペース | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| スタックインベントリ | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| ライフサイクル | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| インフラストラクチャの所有権 | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| ホスト設定 | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| スタックアカウント | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| 受信側の停止と再開 | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| 受信側のルーティングとハンドオフ | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| 配置 | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| リリース準備 | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| マイグレーションと復旧 | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| デプロイ | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` と `migrateRelease`（管理者専用）は、プログラムごとの台帳（`reviewStackMigrations`/`migrateStack`/`getStackMigration` では拒否されます）を使用して、保持された PostgreSQL バインディングに対して準備済みのローカルリリースマイグレーションをレビューおよび実行します。`dispatchReviewedRelease`（管理者専用）は、再開可能なリリースディスパッチのために 1 回限りのコントローラ試行カウンタをバインドします。`checkRelease`/`deployReviewedRelease` は `infrastructure: 'preserve'` の下で `applicationChange`（`{ add }` または `{ returnOf }`）を受け付け、さらに `stackMaintenance` は `userHold` を指定したレビュー済みユーザーペア保守アクション `'review' | 'hold' | 'verify' | 'release'` をサポートします（`UserMaintenanceReceipt` および `holdReview` を返します）。

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })` は管理者専用です。`review` を指定しない場合、マウントされたチェックアウトと保持されたコンテナに対して、2 つの異なる 40 文字の Git コミット間における単一の `lua/*.lua` 変更に対するローカル作業ツリーのゲートウェイリロードをプレビューします（`operation: 'reload'` または `'adopt'`）。`retainedStop`（無効化されたローカルスタック上で現在完了している `--keep-infrastructure` 停止の小文字 v4 UUID）を渡すと、アプリケーションを起動せずにコールドチェックアウトゲートウェイをレビューします（`savedStart: null`、`launch: 'separate-review-required'`）。返された 64 文字の SHA-256 `review` ダイジェストを渡すと、その正確な遷移が適用され、ローカルパス、ファイル内容、ワーカーの観測結果を記録せずに `project.infrastructure.reload-gateway`（存在する場合は `retainedStop` を含む）が監査記録されます。

`reviewGatewayPreparation` と `retryPublishedApplications`（どちらも管理者専用）は、ダイレクトゲートウェイのアップロードが拒否された後のレビュー済みリカバリを調整します。`reviewGatewayPreparation` は、ホストリース下でインストール済みアプリケーションツリーの両方、ダイレクトセレクタ、提供中のジェネレーション、および拒否エビデンスを検証し、`{ gatewayReview }` を返します。`gatewayReview` を `retryPublishedApplications` に渡すと、アプリケーションの再インストール、セレクタの変更、ゲートウェイのリロードを行うことなく、静的ファイルのみの単一リトライを実行します。

`updateProject({ name, path })` は、プロジェクト名、登録履歴、有効なスタック設定、およびワークスペース名前空間を保持したまま、登録されている場所を変更します。ディレクトリのベース名は名前変更要求ではありません。別のリリースディレクトリへプロジェクトを移動する前に、実行中または起動中のスタックを停止してください。設定は次回の起動時に新しいパスから再読み込みされます。パスが拒否された場合、登録は変更されません。更新にはイミュータブルなリリースディレクトリを使用してください。変更可能な `current` シンボリックリンクを使用すると、プロセス定義とインストール済みパッケージ ID が一致しなくなる可能性があります。

ロール：すべての読み取り操作（`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`）は `viewer` ロールでゲートされます。`startStack`、`stopStack`、`resumeInstalledStack` は `operator`、プロジェクト CRUD（`addProject`, `updateProject`, `removeProject`）およびスタック CRUD（`createStack`, `deleteStack`）は `admin` が必要です。ターゲット変更操作（`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`）も `admin` を必要とします。これらは実行可能なデプロイ構成ではなく、ターゲットの意図を永続化します。[ワークスペース契約](./topology.md)を参照してください。

`reviewStackStop({ project, stack, keepInfrastructure? })` と `stopStack({ project, stack, review?, keepInfrastructure? })` は、同じ厳格なブール値モードを共有します。省略または `false` の場合は、アプリケーション停止後にスタックのコンテナを削除します。`true` の場合はコンテナとその所有権を保持します。文字列、数値、`null` は無効です。このモードはレビューダイジェスト、ノードプラン、および署名付きクラスタ許可証の一部であるため、切り替えるとレビューは無効になります。確定された保持レシートには `keepInfrastructure: true`、`keptContainers`、および空の `removedContainers` リストが記録されます。公開される `stopOperation.keepInfrastructure` は、ページやバックエンドのリロードをまたいで選択されたモードを引き継ぎます。保持モードではリリース選択は維持されますが、完全停止と同様にアプリケーションの自動起動は無効化されます。これにより管理者専用の実行パスが追加されたり、viewer に変更権限が付与されたりすることはありません。

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

暗号化されたシークレットの CRUD です。

| メソッド | 効果 |
| ------ | ------ |
| `get({key})` | 1 件を復号して読み取る |
| `set({key, value})` | 暗号化して保存する |
| `delete({key})` | 削除する |
| `list()` | キーの一覧を取得する（値は非表示） |
| `generate({key, bytes?, encoding?})` | 平文を返さずにランダムなシークレットを生成して保存する |
| `copy({from, to})` | 平文を露出させずに Vault キー間でシークレットをコピーする |

常に `admin` ロールによってゲートされます。

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

デーモン間の状態同期（クラスタモードで使用されるサービス間通信）です。

| メソッド | 効果 |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | 保留中の同期データをプルする |
| `issueAlertDrill()` | 認証済みコントローラ向けにワーカー上でマーク付きテストインシデントをキューに入れる |
| `inspectAlertDrill(ticket)` | 元のチケットに対するワーカーのエビデンスを読み取る。どちらのドリルメソッドも `service_role` を必要とする。 |
| `ackDrained({ids, receipt?})` | 呼び出し元が永続的に取得した内容を承認（ACK）する |
| `getSyncStatus()` | 現在の同期状態 |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | 保持された履歴メトリクスの制限付きページを読み取る（管理者またはサービス ID） |
| `acknowledgeReconciliation({proofs})` | ペイロードにバインドされたデータベース証明に対して保持済みエビデンスを確定する（サービス ID のみ） |

`drainBuffer` と `readUnverifiedMetrics` は管理者および認証済みマシンを受け入れます。ドレインされたバッチの承認や履歴エビデンスの確定を行えるのは `service_role` のみです。管理者はコントローラ上の `OmnitronNodes.reconcileNodeMetrics` を通じてレコードの検査と修復を行います。デフォルトは検査です。修復するには `restore: true` を渡します。コントローラは各バッチを認証済みノード接続にバインドします。Console のすべての読み取りロールおよび認証済みマシンが `getSyncStatus` を呼び出せます。

本番レプリケーションでは、マスターの認証済みメッシュ接続を使用して各スレーブから `drainBuffer` バッチをプルします。マスターは `ackDrained` を呼び出す前にバッチを取り込み、保留中のエントリは承認されるまで再試行可能な状態に留まります。拒否されたエントリは保留のまま残ります。恒久的に破棄されたエントリはエラーとしてログに記録され、明示的に承認されます。

レプリケーションを診断する際は、保留中のエントリ、最後の承認、ノードの到達可能性、およびメッシュログを確認してください。読み取り値が取得できない状態は空のバックログではなく「不明」を意味します。

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

ホストインベントリです。

| メソッド | 効果 |
| ------ | ------ |
| `getSnapshot({ fresh?, section? }?)` | ホストの CPU、メモリ、マウント、外部インターフェース、コンテナ、および実行中のデーモン。キャッシュされたスナップショットが古くなっている場合、フレッシュ読み取りは 1 つの共有収集処理を待機します。軽量な `DiskSnapshot` を取得するには `{ fresh: true, section: 'disks' }` を渡します。 |

Web アプリはこれをホスト情報カードに使用します。

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| メソッド | ロール | 効果 |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | マスター上の認可された読み取りユーザーおよびマシンピア向けのリレー統計情報 |
| `previewReset({ scope })` | `admin` | 影響を受けるテーブルサイズ（`TelemetryResetPreview`）をプレビューし、2分間有効な1回限りのレビュー UUID を発行します |
| `resetHistory({ scope, review })` | `admin` | バインドされたレビューを検証し、選択されたテーブルを切り詰め（truncate）、`telemetry.reset` 監査レシートを1つのトランザクションでコミットします（`TelemetryResetResult`） |
| `resetReceipt({ scope, review })` | `admin` | 確認応答が失われた後に、コミット済みの `TelemetryResetResult`（または `null`）を参照します |

ワーカーはログおよびメトリクスのレプリケーションに認証済みの `OmnitronSync` プロトコルを使用し、コントローラーがコミット済みデータを確認応答します（[レプリケーション証跡](./cluster.md) を参照してください）。

リセット操作には、監査ストレージが有効な PostgreSQL コントローラーが必要です（ワーカー/スレーブおよび SQLite のみのデーモンは拒否します）。各レビューは呼び出し元の `userId`、`sessionId`、`scope`（`'metrics' | 'logs' | 'both'`）、およびデータベース/テーブル識別子（`oid` と `pg_relation_filenode`）にバインドされ、120秒後に期限切れとなり、データベース実行の開始前に消費されます。

共有 DTO およびランタイム型ガードは `@omnitron-dev/omnitron/dto/services` からエクスポートされています：`ITelemetryResetService`、`TelemetryResetScope`、`TelemetryResetKind`、`TelemetryResetPreview`、`TelemetryResetResult`、`telemetryResetKinds`、`isTelemetryResetScope`、`isTelemetryReview`、`isTelemetryResetPreview`、`isTelemetryResetResult`。[`omnitron telemetry reset`](./cli.md#telemetry-reset) および [テレメトリ履歴のリセット](./observability.md#resetting-telemetry-history) を参照してください。

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

コントローラー、ワーカー、およびスタンドアロンデーモンは自身の参加状況を報告します。登録済みのコントローラーは、さらに自身の PostgreSQL リースを報告します。

| メソッド | 効果 |
| --- | --- |
| `getClusterState()` | 権限（authority）、理由、永続エポック（durable epoch）、リース鮮度、観測されたリーダー、およびピア数 |
| `stepDown()` | ローカルで降格し、このコントローラーのエポックを解放します |
| `isLeader()` | このノードが確認済みの有効なリースを保持しているかどうか |

すべての読み取りには、viewer/operator/admin ロールまたはコントロールプレーンのサービス ID が必要です。step-down には管理者権限が必要です。以前の匿名投票（vote）およびハートビートメソッドは削除されました。リースの観測はリモート効果に対するフェンス（fence）にはなりません。詳細は [クラスターコーディネーション](./cluster.md) を参照してください。

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

分散トレースの取り込み（ingestion）とクエリを行います。

| メソッド | 効果 |
| ------ | ------ |
| `ingestSpan(span)` | 単一のスパンを送信します |
| `ingestBatch({spans})` | 複数のスパンを一括送信します |
| `getTrace({traceId})` | 1つのトレースを取得します |
| `queryTraces(filter)` | サービス / オペレーション / 処理時間 / タグ / 時間範囲でフィルタリングします |
| `getServiceMap()` | 導出されたサービス呼び出しトポロジを取得します |

## 認証ロールのまとめ {#auth-role-recap}

| ロール | メンバー | 主な権限 |
| ----------- | ---------------------------------- | ------------------ |
| `viewer` | `viewer`、`operator`、`admin` | 読み取り専用の検査 |
| `operator` | `operator`、`admin` | ライフサイクル管理とスケーリング |
| `admin` | `admin` のみ | 任意の実行、自動化、SSH、シャットダウン、シークレット、ロール変更 |
| 匿名（anonymous） | ソケットアクセス権を持つすべてのユーザー | `ping` および公開サインイン/セッションエンドポイント |

同じサービス内のメソッドでも、必要なロールが異なる場合があります：
- `OmnitronAuth.signIn` は匿名で呼び出し可能ですが、`OmnitronAuth.getActiveSessions` は認証済みの呼び出し元（`@Public({ auth: true })`）を必要とし、呼び出し元自身の ID に対して動作します（admin 限定ではありません）。
- `OmnitronProject.listProjects` は viewer、`OmnitronProject.startStack` は operator、`OmnitronProject.deleteStack` は admin が必要です。

## コードからサービスをクエリする {#querying-a-service-from-your-code}

```typescript
import { Netron } from '@omnitron-dev/titan/netron';
import { createNullLogger } from '@omnitron-dev/titan/module/logger';
import type {
  IProjectRpcService,
  IOmnitronDeployService,
} from '@omnitron-dev/omnitron/dto/services';

// `Netron` takes a logger — pass your application's, or
// `createNullLogger()` to discard Netron's own output. `create` also
// starts it, which `connect` requires.
const netron = await Netron.create(createNullLogger());
const peer   = await netron.connect('unix://~/.omnitron/daemon.sock');

const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();

const deploy = await peer.queryInterface<IOmnitronDeployService>('OmnitronDeploy');
const legacyOperations = await deploy.getHistory({ app: 'sample/test/api', limit: 20 });
```

URL（`tcp://server:9700`）を差し替えるだけで、リモートのデーモンに対しても同じコードが動作します。`@omnitron-dev/omnitron/dto/services` は、`isLostRpcAcknowledgement`（あいまいなトランスポート損失と確定した RPC 拒否を区別します）、`LONG_REQUEST_TIMEOUT`、`FIRST_WRITE_PHYSICAL_TIMEOUT_MS`、`readSystemSnapshot`、`runtimeRoleVersions`、`defaultProjectStarterNeeds`、`isProjectStarterNeeds`、`projectStarterOptions` などの共有コントロールプレーンヘルパーもエクスポートしています。

### リクエスト専用のブートストラップ宣言 — `defineRequestOnly` {#define-request-only}

封印された（sealed）ブートストラップアーティファクトが、明示的な検証まで副作用のあるバックグラウンドタスクを遅延させつつ、シフトされたポートオフセットでリクエストを受け付ける必要がある場合、`@omnitron-dev/omnitron` から `defineRequestOnly(input, spec)`（`RequestOnlyDefinition`、`RequestOnlySpec`）を使用してその定義をエクスポートします。これにより、リスナーポートや公開トポロジを持たないバックグラウンド専用モジュールが除外され、`spec.portOffset` が適用され、メタデータリーダーや通常のプロセス所有者が遅延されたワーカーを誤って起動しないようにライフサイクルフックが封印されます。

## アンチパターン {#anti-patterns}

- **RBAC なしでパブリック TCP プレーン上の変更メソッドを呼び出すこと。** Operator レベルのメソッドはアプリケーションの状態を変更するため、必ず適切な認証の背後でのみ公開してください。
- **RPC で長時間実行される呼び出しを行うこと。** 一部のメソッド（デプロイ、バックアップの復元など）は数分間実行されることがあります。RPC を長時間保持し続けるのではなく、Fire-and-Forget パターン（実行を開始し、ステータスをポーリングする）を優先してください。
- **認証されていないテレメトリをデーモンに送信すること。** マネージドワーカーはレプリケーションエントリをアウトボックスに保持します。登録済みノードとその永続化レシートを通じて配信を監視してください。
- **`OmnitronSync` をパブリック API として扱うこと。** これはデーモン間の内部連携用（plumbing）であり、その形式はリリース間で予告なく変更される場合があります。

## リリースおよび監査サービス {#release-and-audit-services}

`OmnitronRelease` は `preflight`、`list`、`get`、`getLog`、`builds`、`getBuild`、`previewTests`、`build`、`stopBuild`、`prune`、`attest`、`attestOnNode`、および `deployments` を提供します。オペレーターはビルドを開始する前に `previewTests` を使用して、指定したプロジェクトリビジョンにおけるテスト選択内容を確認できます。`prune`（admin 専用）はオプションの `project` スコープを受け取り、監査履歴と併せてアクティブなスタック選択（`selectedRelease`、`launchConfirmation`、`deploymentOperation.release`/`rollbackRelease`、およびワーカーやコンシューマーの証跡）を保護し、レガシーの `apply: true` を拒否し、アーティファクトを削除する前にプレビューによって返される 64 文字の 16 進数 `review` ダイジェストを要求します。ビルド実行およびアーティファクトの状態は、デプロイ履歴とは別個に管理されます。ワークフローについては [リリースと検証](./releases.md) を参照してください。

`OmnitronAudit` は `available` と `list` を公開しており、いずれも管理者に限定されています。結果が空であることを「操作が一切行われなかった証拠」と解釈する前に、利用可能性（availability）を確認してください。監査証跡には、誰がコントロールプレーンの変更を要求したかと、その結果が記録されます。

## コンソール管理と SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`、`listUsers`、`createUser`、`setRole`、`revokeSessions`。トランザクション、監査、および失効については [コンソールアクセス](./access.md) を参照してください。

`OmnitronTerminal`: `capabilities`、`inspectHost`、`trustHost`、`open`、`list`、`read`、`write`、`resize`、`close`。所有権、ホスト検証、および境界付きバイナリ I/O については [SSH ワークスペース](./terminal.md) を参照してください。どちらのサービスもマスターに登録されており、アプリケーションのユーザー管理 API ではありません。

## その他のデーモンサービスメソッド {#additional-daemon-service-methods}

| サービス | 公開メソッド |
| --- | --- |
| `OmnitronBackend` (3) | `status`, `controlAddress`, `startConsole` |
| `OmnitronMetrics` (7) | `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus`, `flush`, `cleanup`, `evictApp` |
| `OmnitronOwnerRecovery` (9) | `enrollmentChallenge`, `enroll`, `begin`, `getChallenge`, `approve`, `claim`, `acknowledge`, `status`, `cancel` |
| `OmnitronRetainedBindings` (4) | `identity`, `approve`, `apply`, `revoke` |
| `OmnitronFlows` (13) | `catalog`, `preview`, `list`, `get`, `save`, `submitProposal`, `activate`, `deactivate`, `submit`, `history`, `retryDelivery`, `notifications`, `markNotificationsRead` |
| `OmnitronFlowReviews` (5) | `prepare`, `invite`, `revoke`, `incomingReceipt`, `deliver` |
| `OmnitronFlowReviewPeer` (2) | `probe`, `receive` |
| `OmnitronStudio` (18) | `workspace`, `thread`, `send`, `createTeam`, `configureTeam`, `addMember`, `retireMember`, `post`, `writeNote`, `flowProposal`, `teamTool`, `cancel`, `review`, `connectAdapter`, `nextTurn`, `heartbeat`, `finishTurn`, `disconnectAdapter` |


## ファイルワークスペースサービス {#file-workspace-services}

| ファイル | サービス ID | メソッド数 | ロールゲート |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + アクティブな人間セッション / 信頼されたローカル CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | 認証済みメッシュサービス ID |

`OmnitronFiles` はマスター専用の管理者 API です：`roots`、`archiveFormats`、`list`、`stat`、`readText`、`readChunk`、`saveText`、`mkdir`、`rename`、`trash`、`trashList`、`restore`、`beginUpload`、`uploadChunk`、`uploadStatus`、`finishUpload`、`acknowledgeUpload`、`abortUpload`、`copy`、`transfers`、`stackNodeTransfers`、`controlTransfer`。各呼び出しでは人間の権限が再検証され、変更操作およびコンテンツ読み取りには監査インテント（audit intent）が必要です。

`OmnitronFileNode.invoke` は各ノード上で実行され、認証済みのコントロールプレーンサービスピアからの v1 型付きファイルプロトコルのみを受け付けます。OS アクセス、プライベートステージング、および永続書き込みレシートを実装しています。これはブラウザーやアプリケーションの RPC プロキシではありません。[ファイルワークスペース](./files.md) を参照してください。


`OmnitronProject` における受信側の停止（stop）、再開（resume）、ルーティング、およびハンドオフ操作は、認証済みのマシン資格情報のみを受け付けます。`stopStack` と `resumeInstalledStack` はオペレーターに代わってこれらを調整します。ノードは効果を適用する前に所有権とアドミッションを検証します。それらの永続レシートは、トランスポート中断後にコントローラーから参照できます。

`OmnitronProject` はまた、6つのメソッド（`planPreservedMigration`、`preservedMigrationEnrollment`、`reviewPreservedMigration`、`applyPreservedMigration`、`preservedMigrationStatus`、`receivePreservedMigration`）を通じてレビュー済みの追加的（additive）PostgreSQL マイグレーションを調整し、ライターのフェンシングと永続的な結果の保存を、受信側の独立したローカル Unix ソケット `OmnitronPreservedDataOwner` サービス（`@omnitron-dev/omnitron/recovery-review` の `serveMigrationDataOwner`）に委譲します。`OmnitronFlows` はさらに、Netron（`daemon.inbox_changed`）上でプライベート受信トレイの既読レシートを同期するため、`OmnitronAlerts.markNotificationsRead` と並んで `markNotificationsRead`（および `notifications` 上の `inboxFor`）を公開しています。`OmnitronInfra` 上のコンテナ変更操作は `ManagedContainerTarget`（`expectedContainerId`）を受け取るため、古いアクションが再作成されたコンテナに作用することはありません。[レビュー済みの追加的 PostgreSQL マイグレーション](./migrations.md#reviewed-additive-postgres-migrations) を参照してください。

## 関連項目 {#see-also}

- [デーモン](./daemon.md) — `OmnitronDaemon` サービスと認証モデル
- [アーキテクチャ](./architecture.md) — これらのサービスが配置される場所
- [CLI](./cli.md) — ほとんどのコマンドはここの1つのメソッドに直接対応しています
- [コンソール](./console.md) — Web アプリは同じサービスを使用します
