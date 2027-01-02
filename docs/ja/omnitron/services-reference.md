---
sidebar_position: 6
id: "ja/omnitron/services-reference"
slug: "/ja/docs/omnitron/services-reference"
title: "サービスリファレンス"
description: "デーモンが公開するすべての RPC サービス（名前、メソッド、ロール）。"
locale: "ja"
canonicalId: "omnitron/services-reference"
canonicalSha256: "1d214e0941c95b19"
---

# サービスリファレンス {#services-reference}

以下から[インデックス済みソース](../reference/api-index.mdx)のサービス ID と公開メソッド数を確認できます。クライアントが実行できる呼び出しは、ロール、トランスポート制限、および有効化されたモジュールによって決まります。ローカル管理者と登録済みピアは、フロー転送をレビューする際に異なるサービスを使用します。[デーモン認証](./daemon.md#auth-flow)

Web サイトリポジトリのルートから、サンプルパスを別途取得した Omni ソースのチェックアウト先に置き換えて、このページを再確認してください。

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

このチェックでは、デーモンおよびインポートされた Titan ヘルスサービスから各サービスクラスと独自の `@Public` メソッドを読み取り、表と比較します。[ソースのチェックアウト手順](../community/contributing.md#work-on-the-documentation)をご参照ください。

## クイックインデックス {#quick-index}

| ファイル | サービス ID (Netron) | メソッド数 | ロールゲート（代表例） |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | コントロールプレーン読み取り（ステータス）; ローカル Unix 管理者（コントロールアドレスおよび Console 公開） |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer（実効権限） + admin（アカウント） |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + ライブの人間セッション / 信頼されたローカル CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer（読み取り + 自身の既読確認） + operator（変更） |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | 混在（5 件が allowAnonymous、2 件が認証必須） |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer（読み取り） + admin（変更） |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer（履歴） + operator（デプロイ/ロールバック） |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer（購読、購読解除、統計） |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | viewer による読み取り、operator によるインベントリおよび配置ホールド（`drainNode`/`resumeNode`）、admin によるオフラインリリース |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | オペレーターはグラフのプレビューとルーム提案の送信を実行します。管理者は有効化、配信、および既読確認を管理します。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | 管理者は準備、招待、失効、配信を行い、受信側コントローラーの受領確認を確認します。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | ピアプローブおよび受領確認のための登録済みサービス ID と転送許可。 |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 31 | viewer によるインベントリおよびストレージ観測、operator によるコンテナ制御、コントロールプレーンのストレージ許可、拒否/復旧ガードおよびコミット確認応答、制限付きホストおよびゲートウェイアクション |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | ログクエリおよび統計は viewer、`readLocalLaunchLogs` は `service_role` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 59 | viewer によるインベントリ、operator によるバンドル操作、admin による修復、訓練（ドリル）、クリーンな Linux 初期インストール、システム移行、準備の再検証、および Linux ユーザーマネージャーペアの更新 |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | 各操作では、登録済み ID、署名、またはセレモニー固有の証明を検証します。[所有者リカバリー](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + ライブの人間セッション / 信頼されたローカル CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | viewer による読み取りおよび停止レビュー; operator によるライフサイクル、開始レビューおよびリリースチェック; 管理者による登録、ホスト/移行/配置レビュー、ローカルゲートウェイの再読み込み、準備済みリリース移行、レビュー済みの追加的 PostgreSQL 移行、およびマシン認証情報受信プロトコルの管理 |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | viewer によるインベントリ、operator によるテストプレビュー、ログ、ビルドおよびアテステーション、admin によるプルーニングおよびオーバーライド |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | プライベートローカル Unix ソケット経由のインスタンス管理者。 |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | operator によるルームアクション、ターンスコープのツール、およびローカル接続されたアダプター。 |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | コントロールプレーン読み取り、制限付き修復、およびマシン専用の訓練（ドリル）操作 |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`。[ `previewReset`, `resetHistory`, `resetReceipt` ](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer（読み取り）; operator/admin（取り込み） |

クラスター参加機能は、コントローラー、ワーカー、およびスタンドアロンデーモンで公開されています。

| ファイル | サービス ID (Netron) | メソッド数 | ロールゲート |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | 認証済み読み取りおよび管理者によるステップダウン |

さらに、コアスーパーバイザーがあります。

| ファイル | サービス ID | メソッド数 | ロールゲート |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | 混在 — [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) を参照 |

デーモンは、ロールで保護されたメトリクスファサードを公開し、Titan ヘルスサービスをインポートします。

| ファイル | サービス ID | メソッド数 | ロールゲート |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | viewer/コントロールプレーン読み取り（`getStorageStatus` を含む）; operator/コントロールプレーンによる `flush`; admin による `cleanup` および `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | 公開の `live` および `ready`、5 つの詳細メソッドはコントロールプレーン読み取りアクセスが必要 |

`OmnitronMetrics` はすべてのメソッドで認可を必要とします。特定のデーモンが未認証の接続に対してどの診断メソッドを公開しているかを確認するには、`omnitron doctor` を使用してください。観測された公開状態は `auth.anonymous-surface` として報告されます。

## 命名規則 {#naming-convention}

ほとんどのサービス ID は、バージョンサフィックスのない `Omnitron<Subsystem>` のパスカルケース形式を使用します。`Health@1.0.0` は例外であり、名前が変更されることはありません。この ID は、モジュールをインポートするすべてのアプリケーション向けに `@omnitron-dev/titan-health` によって宣言されている Netron 独自のバージョン付き形式であるため、Omnitron 側で変更できるものではありません。サフィックスを含めてクエリしてください。

## `availableServices` の一覧内容 {#what-availableservices-lists}

`query_interface` が失敗すると、デーモンは自身が保持している ID をログに記録します。その一覧はこのページの**スーパーセット（上位集合）**です。マネージドアプリケーションは、同じ Netron レジストリに独自のサービスを登録するためです。アプリケーションはデーモン自身のサービスと並んで `TransformWorker` を登録できます。その一覧に名前が含まれていてもデーモンサービスである証拠にはならず、このページに記載がないことも欠落の証拠にはなりません。

Netron の標準インターフェース機構を介してサービスをクエリします。

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI と Web アプリは、内部でまさにこの処理を実行しています。デーモンサービス向けの型付きクライアントインターフェースは `@omnitron-dev/omnitron/dto/services` から公開されています（`IDaemonService`、`IProjectRpcService`、`IOmnitronAuthService`、`IOmnitronLogsService`、`IOmnitronInfraService`、`IOmnitronDeployService`、`IOmnitronNodesService`、`IOmnitronReleaseService`、`IOmnitronPipelinesService`、`IOmnitronAlertsService`、`IOmnitronFleetService`、`IOmnitronMetricsService`、`IOmnitronFlowsService`、`IOmnitronStudioService`、`IOmnitronFilesService`、`ITelemetryResetService` など）。専用のローカル Unix ソケット上のプライベートな内部デーモン/ガーディアン IPC サービス（`OmnitronBackendControl`、`OmnitronExecution`、`OmnitronSupervisor`、`OmnitronPreservedDataOwner`）は、パブリックデーモンバスには公開されません。

## サービス別の概要 {#per-service-summary}

各サブセクションでは、直接呼び出せるメソッドを一覧で示します。パラメーターおよび戻り値の型の詳細は、`src/services/<name>.rpc-service.ts` と、それがインポートしている `src/shared/dto/` の型を参照してください。

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

オペレーターが定義したしきい値（メトリクスが設定値を超過、アプリが N 回クラッシュなど）に対するアラートルールと通知配信を提供します。

| メソッド | 効果 |
| ------ | ------ |
| `getRules()` | すべてのアラートルールを取得します |
| `createRule(...)` | 新しいルールを定義します |
| `updateRule({id, expectedRevision?, ...})` | ルールにパッチを適用します（オプションの `expectedRevision` により同時編集を保護します） |
| `deleteRule({id, expectedRevision?})` | ルールを削除します（オプションの `expectedRevision` を含む `AlertRuleTarget`） |
| `getEvents({ruleId?, status?, limit?})` | 発火したアラートイベントを取得します |
| `acknowledgeAlert({alertId})` | 確認済みとしてマークします（確認者は認証済みセッションから導出されます） |
| `getActiveAlerts({limit?, inboxFor?})` | 現在発火中で未解決のアラートを取得します（ユーザーごとの既読状態を投影するには `inboxFor` を渡します） |
| `markNotificationsRead({inboxFor, ids})` | ユーザーごとのアラート受信トレイの既読レシートを永続化します（`viewer` 以上） |
| `getSummary()` | 集計カウントを取得します（open / acknowledged / resolved） |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

ユーザー認証、セッション管理、JWT の発行を行います。

| メソッド | 効果 |
| ------ | ------ |
| `signIn(credentials)` | セッションを開始し、JWT とセッション ID を返します |
| `validateToken({token})` | JWT を検証し、クレームを返します |
| `validateSession({sessionId})` | セッション ID を検証します |
| `refreshSession({sessionId})` | セッションの有効期限を更新します |
| `signOut({sessionId})` | セッションを破棄します |
| `getActiveSessions()` | 呼び出し元自身のアクティブなセッションを一覧表示します |
| `changePassword({oldPassword, newPassword})` | セルフサービスのパスワード変更を行います |

`signIn`、`validateToken`、`validateSession`、`refreshSession`、`signOut` はすべて `allowAnonymous` です（セッション ID またはトークンが認証情報となります）。`getActiveSessions` と `changePassword` は `@Public({ auth: true })` であり、認証済みのすべての呼び出し元が自身のアイデンティティに対して操作できます（管理者権限による制限はありません）。

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

データベースのバックアップ、リストア、スケジューリングを行います。

| メソッド | 効果 |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | 1 つのデータベースの単発バックアップを作成します |
| `createArtifactBackup({project, stack, kind, bucket?})` | 1 つのスタックの `storage-objects`（明示的なバケット指定）または `tor-keys` を取得します |
| `createAllBackups(...)` | 登録されているすべてのデータベースをバックアップします |
| `createFullBackup(...)` | データベース以外の状態を含むフルバックアップを作成します |
| `listBackups({database?})` | 利用可能なバックアップを一覧表示します |
| `restoreBackup({backupId, operationId?})` | バックアップからリストアします |
| `deleteBackup({backupId})` | バックアップファイルを削除します |
| `setSchedule({database, cron})` | 定期バックアップを設定します |
| `getSchedule({database})` | 現在のスケジュールを読み取ります |
| `listSchedules()` | 設定されているすべてのスケジュールを取得します |
| `getBackupStatus()` | 有効なデータベース転送バジェット、スケジュールの結果、次回実行予定、スタックのカバレッジを取得します |
| `removeSchedule({database})` | スケジュールを削除します |
| `listOperations()` | レビュー済みの不明なバックアップを含む、保留中のバックアップおよびリストアのレシートを一覧表示します |
| `getOperation({id})` | 保持されている操作レシートを読み取ります（存在しない場合は `null`） |
| `cancelOperation({id, revision})` | レビュー済みの正確な操作リビジョンに対してキャンセルを要求します |
| `reconcileOperation({id, revision})` | バックエンドの所有権が失われた後に、保持されている実行証跡を検査します（効果の再実行は行いません） |
| `acknowledgeUnknownBackup({id, revision, reason})` | 不明な結果とリストア制限を保持したまま、新しいバックアップを許可する管理者の決定を記録します（0.4.13 以降で利用可能） |

`omnitron backup` コマンドによって実行されます。読み取り操作（`listBackups`、`getSchedule`、`listSchedules`、`getBackupStatus`、`listOperations`、`getOperation`）は `viewer` 権限が必要であり、すべての変更操作には `admin` 権限が必要です。

操作 ID は 1 回の試行を識別します。同じ ID を再利用しても、バックアップやリストアが再実行されることはありません。キャンセルやリコンサイルの前に最新のレシートを読み取ってください。リビジョンが変更されている場合は拒否されます。キャンセルは、完了が未確認の間は `cancelling` または `unknown` を返すことがあり、リストアによってすでに適用されたデータベース書き込みを取り消すことはありません。リコンサイルは記録された実行リソースを観測するものであり、プロセスの不在から成功を推論したり、未確認の操作を再実行したりすることはできません。管理者レビューは認証済みアクターと正確なリビジョンを記録しますが、アーカイブの正当性を保証したりエグゼキューターを停止したりするものではありません。オンライン／オフラインのアドミッションおよび互換ランタイムの要件については、[不明なバックアップのレビュー](./cli.md#backup-unknown-review)を参照してください。

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

レガシーのアプリ単位の操作記録への互換アクセスを提供します。

| メソッド | 効果 |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | 拒否されます：リリース／スタックのデプロイワークフローを使用してください |
| `rollback({app, deployedBy?})` | 変更を行う前に拒否されます：スタックワークフローを通じて以前のリリースを選択してください |
| `getHistory({app?, limit?})` | 保持されているレガシー操作記録を返します（ラベルはアーティファクトの証跡ではありません） |
| `listDeployableApps()` | 空のリストを返します：アプリ単位のアーティファクトエグゼキューターはインストールされていません |

過去のストラテジーラベルは記録されたリクエストとして保持されているものであり、実装されたロールアウトの証跡ではありません。

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Docker および SSH を横断して Omnitron 管理対象を検出します。

| メソッド | 効果 |
| ------ | ------ |
| `discoverContainers()` | ローカルの Docker をスキャンします |
| `discoverNodes({hosts})` | 指定されたホストを SSH スキャンします |
| `scanAll()` | 統合スキャンを実行します |

`omnitron discover` によって使用されます。

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Netron 上のプロセス間イベントバスです。Web アプリはライブ UI 更新のためにここへサブスクライブします。

| メソッド | 効果 |
| ------ | ------ |
| `subscribe({channels, ...})` | サブスクライバーを登録し、`subscriberId` を返します |
| `unsubscribe()` | 呼び出し元の接続が所有するサブスクリプションを解除します |
| `getStats()` | サブスクライバー数を取得します |

3 つのメソッドはすべて閲覧者に対して許可されています。パブリケーションはデーモン内部で行われます。

型付きのチャネル定数およびイベントペイロードは、`@omnitron-dev/omnitron/dto/events` からエクスポートされています（`APP_EVENTS`、`INFRA_EVENTS`、`ALERT_EVENTS`、`METRICS_EVENTS`、`PROJECT_EVENTS`、`STACK_EVENTS`、`NODE_EVENTS`、`DAEMON_EVENTS` — `DAEMON_EVENTS.INBOX_CHANGED` = `'daemon.inbox_changed'` を含む —、`ALL_EVENT_CHANNELS`、`DAEMON_EVENT_TASK` = `'omnitron:event'`、さらに `DaemonEvent<T>` および `EventChannel` 型）：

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

ノード間のフリート操作（ノード登録、ドレイン、ロール設定）を行います。

| メソッド | 効果 |
| ------ | ------ |
| `listNodes()` | 登録されているすべてのノードを一覧表示します |
| `getNode({nodeId})` | 1 つのノードを検査します |
| `getSummary()` | 全体の健全性／カウントを集計します |
| `registerNode(registration)` | フリートにノードを追加します |
| `removeNode({nodeId})` | ノードを削除します |
| `setRole({nodeId, role})` | ノードを昇格／降格します |
| `drainNode({nodeId})` | エンドポイントの配置保留を設定します（`{ success, drainRevision }`）。実行中のプロセスは稼働したままになります |
| `resumeNode({nodeId, drainRevision})` | ノードのハートビートが最新（`<= 30s`）で `drainRevision` が一致する場合に配置保留を解除します（`operator`） |
| `releaseOfflineNode({nodeId, drainRevision})` | オフラインノードの配置保留を解除し、オフラインとしてマークします（`admin`） |

読み取り（`listNodes`、`getNode`、`getSummary`）は `viewer`、インベントリの更新と配置保留（`registerNode`、`removeNode`、`setRole`、`drainNode`、`resumeNode`）は `operator` が必要であり、`releaseOfflineNode` には `admin` が必要です。スケジューラーは自身の登録に対してローカルの死活状態を記録します。

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

アクティブヘルスプローブ — オンデマンドで HTTP / TCP / DB チェックを実行します。

| メソッド | 効果 |
| ------ | ------ |
| `checkApp({appName, port?})` | 1 つのアプリをプローブします |
| `checkApps()` | すべてのアプリをプローブします |
| `checkInfrastructure()` | Postgres / Redis などをプローブします |
| `checkAll()` | プラットフォーム全体のヘルスレポートを取得します |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

プロビジョニング済みインフラストラクチャのインベントリ、コンテナ制御、およびホスト所有の Ingress を管理します。

| メソッド | 効果 |
| ------ | ------ |
| `getState()` | 完全なインフラストラクチャ状態（コンテナ、環境変数、ネットワーク）を取得します |
| `listContainers({owner?}?)` | 管理対象のすべてのコンテナ（オプションの `owner` フィルター付き）を取得します |
| `getConnectionInfo({service, project?, stack?})` | 論理サービス向けに解決されたホスト／ポート／認証情報を取得します |
| `getContainerLogs({container, expectedContainerId?, tail?})` | 1 つのコンテナのログを末尾から取得します |
| `startContainer({container, expectedContainerId?})` | 管理対象コンテナを起動します（`ManagedContainerTarget`） |
| `stopContainer({container, expectedContainerId?, timeout?})` | 管理対象コンテナを停止します（`ManagedContainerTarget`） |
| `removeContainer({container, expectedContainerId?})` | 管理対象コンテナを削除します（`ManagedContainerTarget`） |
| `reviewStack` | リコンサイルせずに、保持のために既存のスタックインフラストラクチャを検査します |
| `provisionStack` / `inspectHostServices` | 実行中ホスト上のインフラストラクチャをリコンサイルまたは検査します |
| `observeHostStartup` | コマンドライン、ログ、認証情報を読み取らずに、選択されたホストユニットをポーリングします |
| `selectGatewayModule` | レシピエントの停止下で、保持されたゲートウェイ上のレビュー済み Lua モジュールを検証および選択します |
| `configureHostIngress` / `getHostIngress` | Ingress の所有権を設定する、または設定済み／観測された状態を読み取ります |
| `checkHostIngress` / `validateHostIngress` | 提案された変更を検査し、公開入力を検証します |
| `applyHostIngress` / `removeHostIngress` | 世代チェック付きで所有者の Ingress を公開または削除します |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | 期待される世代を使用して、所有者を復元する、またはテイクオーバーをロールバックします |
| `recoverHostIngress` | 中断された Ingress の公開をリカバリします |
| `observeStorage` / `storageActivity` | ローカルストレージのマージン、マウント制限（`readyDecline?`、`commitReceipts?`）、およびアクティブ／一時停止中のストレージバッチ予約を読み取ります（`CONTROL_PLANE_READ_ROLES`） |
| `storageStatus` / `guardStorageDecline` / `guardStorageRecovery` / `readStorageRecovery` / `reserveStorage` / `submitStorage` / `settleStorage` / `acknowledgeStorageCommit` | 有界コントローラーのストレージバッチチケットに対して、保持されているコミットレシートの検査、未承認の辞退や排他的リカバリセッションのガード、予約、送信、決済、および確認応答を行います（`CONTROL_PLANE_ROLES`）。`storageStatus(scope)` はオプションの `declineId`、`headroom`、`commitKey`、`commitSuccessor`（`StorageStatusRequest`）を受け取り、`headroom`、`declineCheck`、`declineGuard`、`lastDeclineGuard`、`declineAfterMs`、`recoveryPermitDigest`、`recoveryAcquiredMs`、`outstandingRetainCommit`、`commitReceipt` を報告します。`guardStorageDecline` は未承認の辞退後に古いコントローラーが 2 回目の書き込みを受け入れるのを防ぎます。`guardStorageRecovery` / `readStorageRecovery` はスコープごとに 1 つの後続リカバリセッションを割り当てて解放します。`acknowledgeStorageCommit` はローカル確認後に保持されていた `retainCommit: true` の決済スロットを解放します。`observedSettlement: true`、`jobVersion` / `withdrawalDigest` バインディング（`outstandingVersionDigest`、`outstandingTopology`、`declined`、`recovered`）、書き込み後のフレッシュな `settleStorage({ ticket, outcome, snapshot?, recovery? })`、および `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, release?, ticket? })` による未請求の取り下げをサポートします |

閲覧者はインベントリとログを読み取ることができます。コンテナの起動、停止、削除にはオペレーターまたは管理者が必要です。接続詳細、プロビジョニング、ホスト検査、およびゲートウェイ選択は、オペレーター、管理者、および認証済みマシンに許可されています。Ingress の設定、テイクオーバーのロールバック、およびリカバリには `admin` または `service_role` が必要です。サービス認証情報は、その認証情報を許可しているメソッドのみを付与します。

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Kubernetes 統合です。

| メソッド | 効果 |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Pod を一覧表示します |
| `getPod({name, namespace?})` | 単一の Pod を取得します |
| `deletePod({name, namespace?})` | Pod を削除します |
| `getPodLogs({name, namespace?, tail?})` | ログの末尾を取得します |
| `listDeployments({namespace?})` | Deployment を一覧表示します |
| `scaleDeployment({name, replicas, namespace?})` | スケーリングします |
| `restartDeployment({name, namespace?})` | ローリング再起動を実行します |
| `listServices({namespace?})` | Service を一覧表示します |
| `execInPod({pod, command, namespace?})` | Pod 内でコマンドを実行します |

`omnitron k8s ...` から呼び出されます。すべてのメソッドで `admin` 権限が必要です。

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

ログのクエリおよびストリーミングを行います。

| メソッド | 効果 |
| ------ | ------ |
| `queryLogs({app?, appPrefixes?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | ログをフィルタリングします |
| `getLogStats()` | アプリごとのログサイズとローテーション統計を取得します |
| `getIngestionStats()` | 取り込み数／ドロップ数の合計およびバッファ深度を取得します |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | 末尾 `tail` 件のエントリを古い順に取得します（デフォルトは 100 件） |
| `readLocalLaunchLogs({handles, ...})` | 確定済みハンドルおよび起動ウィンドウに対する受信側ローカル `logs` データベース行（`nodeId IS NULL`）をページング取得します（`service_role`） |

`omnitron logs` は `queryLogs` または `streamLogs` を呼び出します。全文検索フィルターは `grep` ではなく `search` である点と、`streamLogs` はポーリング方式であり、現在時刻までを末尾とする 1 ページ分を返すだけでサブスクリプションを開いたまま保持しない点にご注意ください。

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

登録済みマシンの確認、ヘルス履歴の調査、またはソフトウェアの管理には `OmnitronNodes` を使用します。操作手順の順序については、[Linux 配信とリカバリ](./cluster.md#linux-system-delivery)を参照してください。

| メソッドカテゴリ | メソッド |
| --------------- | ------- |
| インベントリ | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| チェック | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| 履歴 | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| その他 | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| リモートデーモン | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| メッシュおよびテレメトリ | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| 履歴データの修復（admin） | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| バンドル操作 | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [アラート配信ドリル](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| パッシブステージのリカバリ | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Linux 初期インストール（admin） | `installInitialNode({nodeId, id})`, `getInitialNodeInstall({nodeId})`（`InitialNodeInstall`。クリーンなコントローラービルドが必要であり、`node.initial.<phase>` を監査記録します） |
| システム配信およびアクティベーション | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `completeSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `sealSystemPreparation`, `revalidateSystemPreparation`, `transitionSystemPair`（`prepare`/`apply`/`recover`/`observe-prepare`/`observe`/`observe-external`） |
| ユーザーマネージャーペアの更新（admin） | `inspectUserEnrollment`, `prepareUserPair`, `placeUserOperator`, `importUserPair`, `transitionUserPair` |
| アップグレード | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| マネージドバックエンドのロールアウト | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout`（`KernelRolloutTarget` 上に `preflightSelectionRevision` を公開します） |

Web アプリが緑・黄・赤の稼働率バーを描画するために使用する稼働率バー機構を含みます。

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Console、CLI、およびローカル MCP で共有される Xec およびシェル自動化機能です。Omnitron 0.4.13 以降、`prepareRun`、`startRun`、`resumeRun`、`reconcileRun`、および呼び出し元が生成する安定した実行 ID は、単一の永続実行コントラクトを共有します。すべてのメソッドで `admin` 権限が必要であり、人間ユーザーのセッションはサービス境界で再検証されます。変更操作は、有効になる前に監査インテントを記録する必要があります。

| メソッド | 効果 |
| ------ | ------ |
| `createPipeline(definition)` | パイプラインを定義します |
| `updatePipeline({id, definition, expectedRevision})` | ID と実行履歴を保持したまま、レビュー済みの定義を条件付きで置き換えます |
| `getPipeline({id, workspace?})` | 単一のパイプライン、そのリビジョン、および条件付き更新の可否を読み取ります |
| `listPipelines(query?)` | 登録済み定義を一覧表示します（オプションでページネーション／フィルタークエリを指定可能） |
| `listWorkspace({project, stack?, limit?})` | 選択したワークスペースの定義および過去の実行サマリーを返します。定義には現在のターゲットが使用され、実行には受け入れ時に記録されたターゲットが使用されます。 |
| `deletePipeline({id})` | パイプラインを削除します |
| `prepareRun({runId, id, expectedRevision, params?})` | 実行せずに安定したリクエストを永続化します |
| `startRun({runId, expectedDigest, params?})` | レビュー済みリクエストを一度だけ取得（claim）するか、既存のレシートを回復します |
| `resumeRun({runId, expectedDigest, params?})` | 完了済みの作業を保持し、不確実な作用をブロックしながら、レビュー済みチェックポイントから続行します |
| `reconcileRun({runId})` | ディスパッチを行わずにリモート起動レシートを検査し、ターゲットの収束状態または不明な結果を保持します |
| `executePipeline({runId, id, expectedRevision, params?})` | 同じ安定した実行 ID コントラクトを通じて準備と開始を実行します |
| `cancelRun({runId})` | キャンセルを要求して所有中の実行を待機し、`{ success, status?, unconfirmed? }` を返します |
| `getRunStatus({runId})` | ステップごとの上限付き出力、`remoteOutcome?: 'completed' \| 'unconfirmed'`、および診断情報を含む単一の実行状態を取得します |
| `listRuns({pipelineId?, limit?})` | 上限付きの履歴サマリーを取得します（ステップ出力およびパラメーターは除外されます） |
| `inspectPhysicalRestore({project, stack, ...})` | PostgreSQL の物理リストアリハーサルと記録された証跡を検査します |

実行制限、リビジョンレビュー、キャンセル、および障害復旧については、[Xec 自動化](./automation.md)を参照してください。`kind: "release"` ステップは、登録済みのプロジェクト、スタック、アプリ、プロデューサーアーティファクト ID、およびパッケージ相対のコンパイル済みエントリーからなる `PipelineReleaseTarget` を保持します。検証済みの常駐オーナーが実行可能ファイルを提供します。試行ごとの `PipelineReleaseExecution` レコードは、観測されたインストールおよびオーナーの証跡を保存済みの定義とは別に保持します。[ピン留めされたリリースステップ](./automation.md#execute-a-pinned-release)を参照してください。子プロセスは、信頼できないエージェントコードのためのサンドボックスではありません。

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` は管理者専用です。境界付けられた子プロセス内でブートストラップ宣言をキャプチャし、最後に成功したスナップショットを永続化します。`refreshed` とアプリケーションごとの `failures` を返し、失敗時は前回のメタデータを保持します。閲覧者（`viewer`）向けの `getTopology` および `getTopologyWorkspace` は、ブートストラップコードをインポートせずに宣言ソース、キャプチャ時刻、カバレッジ警告を報告します。[宣言カバレッジ](./topology.md#declaration-coverage)を参照してください。

`inspectInstalledArtifacts({ project, stack })` は明示的な `viewer` 操作です。保持されているアーカイブのハッシュ値とバイト数をリリースカタログと比較し、変更されたインストール済みエントリポイントとフレームワークのビルドメタデータを報告し、起動レシートは一切作成しません。ノード側の対応メソッドである `OmnitronDaemon.inspectInstalledArtifacts({ names })` は、正規の所有者インベントリキーを受け付け、人間の閲覧者および認証済みクラスターサービス ID を許可します。どちらも読み取り専用かつ境界付けられており、ステータスポーリングには含まれません。[リリース証跡](./releases.md#understand-what-is-built-and-what-is-running)を参照してください。

`diagnoseStack({ project, stack })` は `viewer` 操作です。アプリケーションのブートストラップをプロビジョニングまたはインポートすることなく、タイムスタンプ付きの前提条件チェック、計画された変更、および明示的な未検証カバレッジを返します。インポートされた構成名は起動時（Start）と同じランタイムスコープに解決され、レポートには公開プロジェクト名とスタック名が保持されます。同時に実行された複数の読み取り要求は、進行中の単一の検査を共有します。[起動前の準備状態](./console.md#stacks)を参照してください。

プロジェクトおよびスタックレジストリは、リリースチェック、アカウント操作、インフラストラクチャの所有権、およびノードごとのライフサイクルレシートを公開します。

| メソッドカテゴリ | メソッド |
| --------------- | ------- |
| プロジェクト | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| プロジェクトアプリとトポロジ | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| ターゲットワークスペース | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| スタックインベントリ | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| ライフサイクル | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| インフラストラクチャ所有権 | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| ホスト設定 | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| スタックアカウント | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| 受信側の停止と再開 | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| 受信側のルーティングとハンドオフ | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| 配置 | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| リリース準備 | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| マイグレーションとリカバリ | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| デプロイ | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` と `migrateRelease`（管理者専用）は、プログラムごとの台帳（`reviewStackMigrations`/`migrateStack`/`getStackMigration` では拒否されます）を用いて、保持された PostgreSQL バインディングに対して準備済みのローカルリリースマイグレーションをレビューおよび実行します。`dispatchReviewedRelease`（管理者専用）は再開可能なリリースディスパッチのために使い捨てのコントローラー試行カウンターをバインドし、`checkRelease`/`deployReviewedRelease` は `infrastructure: 'preserve'` の下で `applicationChange`（`{ add }` または `{ returnOf }`）を受け付け、`stackMaintenance` はさらに `userHold` を伴うレビュー済みユーザーペア保守アクション `'review' | 'hold' | 'verify' | 'release'` をサポートします（`UserMaintenanceReceipt` と `holdReview` を返します）。

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })`
は管理者専用です。`review` を指定しない場合、マウントされたチェックアウトと保持されたコンテナ（`operation: 'reload'` または `'adopt'`）に対して、異なる 2 つの 40 文字の Git コミット間における単一の `lua/*.lua` 変更に対するローカル作業ツリーのゲートウェイリロードをプレビューします。`retainedStop`（無効化されたローカルスタック上の、現在完了している `--keep-infrastructure` 停止の小文字 v4 UUID）を渡すと、アプリケーションを起動せずにコールドチェックアウトゲートウェイをレビューします（`savedStart: null`、`launch: 'separate-review-required'`）。返された 64 文字の SHA-256 `review` ダイジェストを渡すと、その正確な遷移が適用され、ローカルパス・ファイル内容・ワーカーの観測結果を記録することなく `project.infrastructure.reload-gateway`（指定されている場合は `retainedStop` を含む）が監査されます。

`reviewGatewayPreparation` と `retryPublishedApplications`（いずれも管理者専用）は、ダイレクトゲートウェイのアップロードが拒否された後のレビュー済みリカバリを調整します。`reviewGatewayPreparation` はホストリース下で、インストール済みの両方のアプリケーションツリー、ダイレクトセレクタ、サービング世代、および拒否証跡を検証し、`{ gatewayReview }` を返します。`gatewayReview` を `retryPublishedApplications` に渡すと、アプリケーションの再インストール、セレクタの変更、ゲートウェイのリロードを行うことなく、静的ファイルのみの単一リトライを実行します。

`updateProject({ name, path })` は、プロジェクト名、登録履歴、有効スタック設定、およびワークスペース名前空間を保持したまま登録済みの場所を変更します。ディレクトリのベース名は名前変更のリクエストとはみなされません。プロジェクトを別のリリースディレクトリへ移動する前に、実行中または起動中のスタックを停止してください。設定は次回の起動時に新しいパスから再読み込みされます。パスが拒否された場合、登録内容は変更されません。更新には不変のリリースディレクトリを使用してください。可変の `current` シンボリックリンクを使用すると、プロセス定義とインストール済みパッケージ ID の間に不整合が生じる可能性があります。

ロール: すべての読み取り操作（`listProjects`、`getProject`、`scanRequirements`、`getProjectApps`、`getTopology`、`getTopologyInventory`、`getTopologyWorkspace`、`listStacks`、`getStack`、`getStackStatus`、`diagnoseStack`、`reviewStackStop`）は `viewer`、起動・停止操作（`startStack`、`stopStack`、`resumeInstalledStack`）は `operator`、プロジェクト CRUD（`addProject`、`updateProject`、`removeProject`）およびスタック CRUD（`createStack`、`deleteStack`）は `admin` でアクセス制御されます。ターゲットの変更操作（`saveTopologyDraft`、`planTopology`、`applyTopologyPlan`）にも `admin` が必要です。これらは実行可能なデプロイ設定ではなく、ターゲットの意図を永続化します。[ワークスペース契約](./topology.md)を参照してください。

`reviewStackStop({ project, stack, keepInfrastructure? })` と `stopStack({ project, stack, review?, keepInfrastructure? })` は同じ厳格な真偽値モードを共有します。省略または `false` の場合はアプリケーション停止後にスタックのコンテナを削除し、`true` の場合はコンテナとその所有権を保持します。文字列、数値、`null` は無効です。このモードはレビューダイジェスト、ノードプラン、および署名済みクラスター許可証の一部であり、切り替えるとレビューが無効になります。確定した保持レシートには `keepInfrastructure: true`、`keptContainers`、および空の `removedContainers` リストが記録されます。公開される `stopOperation.keepInfrastructure` は、ページおよびバックエンドの再読み込みをまたいで選択されたモードを保持します。保持モードはリリース選択を保存しますが、完全停止と同様にアプリケーションの自動起動は無効化されます。これにより管理者専用の実行パスが追加されたり、`viewer` に変更権限が付与されたりすることはありません。

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

暗号化されたシークレットの CRUD です。

| メソッド | 効果 |
| ------ | ------ |
| `get({key})` | 1 件を復号して読み取る |
| `set({key, value})` | 暗号化して保存する |
| `delete({key})` | 削除する |
| `list()` | キーを一覧表示する（値は非表示） |
| `generate({key, bytes?, encoding?})` | 平文を返さずにランダムなシークレットを生成して保存する |
| `copy({from, to})` | 平文を露出させずに Vault キー間でシークレットをコピーする |

常に `admin` ロールでアクセス制御されます。

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

デーモン間の状態同期（クラスターモードで使用されるサービス間通信）です。

| メソッド | 効果 |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | 保留中の同期データを取得する |
| `issueAlertDrill()` | 認証済みコントローラー向けに、マーク付きのテストインシデントをワーカー上でキューに入れる |
| `inspectAlertDrill(ticket)` | 元のチケットに対するワーカーの証跡を読み取る。どちらの訓練メソッドも `service_role` が必要です。 |
| `ackDrained({ids, receipt?})` | 呼び出し元が永続的に取得した内容を確認応答（ACK）する |
| `getSyncStatus()` | 現在の同期状態を取得する |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | 保持されている履歴メトリクスの境界付きページを読み取る（管理者またはサービス ID） |
| `acknowledgeReconciliation({proofs})` | ペイロードにバインドされたデータベース証明に対して保持証跡を確定する（サービス ID のみ） |

`drainBuffer` と `readUnverifiedMetrics` は管理者および認証済みマシンを受け付けます。取り出したバッチの確認応答（ACK）や履歴証跡の確定を行えるのは `service_role` のみです。管理者はコントローラー上の `OmnitronNodes.reconcileNodeMetrics` を通じてレコードの検査と修復を行います。デフォルトは検査のみであり、修復を行うには `restore: true` を渡します。コントローラーは各バッチを認証済みノード接続にバインドします。すべての Console 読み取りロールおよび認証済みマシンが `getSyncStatus` を呼び出せます。

本番環境のレプリケーションでは、マスターの認証済みメッシュ接続を使用して各スレーブから `drainBuffer` バッチを取得します。マスターは `ackDrained` を呼び出す前にバッチを取り込みます。保留中のエントリは確認応答されるまでリトライ可能な状態で残ります。拒否されたエントリは保留中のままとなります。恒久的に破棄されたエントリはエラーとしてログに記録され、明示的に確認応答されます。

レプリケーションを診断する際は、保留中のエントリ、最後の確認応答、ノードへの到達可能性、およびメッシュログを確認してください。読み取り値が得られない状態は「不明」を意味し、バックログが空であることを意味するわけではありません。

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

ホストインベントリです。

| メソッド | 効果 |
| ------ | ------ |
| `getSnapshot({ fresh?, section? }?)` | ホストの CPU、メモリ、マウント、外部インターフェース、コンテナ、および実行中のデーモンを取得します。キャッシュされたスナップショットが古くなっている場合、最新の読み取りは 1 回の共有収集処理の完了を待機します。軽量な `DiskSnapshot` を取得するには `{ fresh: true, section: 'disks' }` を渡してください。 |

Web アプリケーションはこれをホスト情報カードに使用します。

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| メソッド | ロール | 効果 |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | マスター上の認可されたリーダーおよびマシンピア向けのリレー統計を取得します |
| `previewReset({ scope })` | `admin` | 対象テーブルのサイズ（`TelemetryResetPreview`）をプレビューし、2分間有効な1回限りのレビュー UUID を発行します |
| `resetHistory({ scope, review })` | `admin` | バインドされたレビューを検証し、選択したテーブルをトランケートして、`telemetry.reset` 監査レシートを単一トランザクションでコミットします（`TelemetryResetResult`） |
| `resetReceipt({ scope, review })` | `admin` | 確認応答が失われた後に、コミット済みの `TelemetryResetResult`（または `null`）を参照します |

ワーカーはログおよびメトリクスのレプリケーションに認証済みの `OmnitronSync` プロトコルを使用し、コントローラーはコミットされたデータを確認応答します（[レプリケーションの証跡](./cluster.md)を参照してください）。

リセット操作には、監査ストレージが有効化された PostgreSQL コントローラーが必要です（ワーカー/スレーブおよび SQLite のみのデーモンはこれらを拒否します）。各レビューは呼び出し元の `userId`、`sessionId`、`scope`（`'metrics' | 'logs' | 'both'`）、およびデータベース/テーブル ID（`oid` と `pg_relation_filenode`）にバインドされ、120秒後に有効期限が切れてデータベース実行の開始前に消費されます。

共有 DTO およびランタイム型ガードは `@omnitron-dev/omnitron/dto/services` からエクスポートされます：`ITelemetryResetService`、`TelemetryResetScope`、`TelemetryResetKind`、`TelemetryResetPreview`、`TelemetryResetResult`、`telemetryResetKinds`、`isTelemetryResetScope`、`isTelemetryReview`、`isTelemetryResetPreview`、`isTelemetryResetResult`。[`omnitron telemetry reset`](./cli.md#telemetry-reset) および[テレメトリ履歴のリセット](./observability.md#resetting-telemetry-history)を参照してください。

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

コントローラー、ワーカー、およびスタンドアロンデーモンは自身の参加状況を報告します。登録済みのコントローラーは追加で自身の PostgreSQL リースを報告します。

| メソッド | 効果 |
| --- | --- |
| `getClusterState()` | 権限（authority）、理由、永続エポック、リースの鮮度、観測されたリーダー、およびピア数を取得します |
| `stepDown()` | ローカルで降格し、このコントローラーのエポックを解放します |
| `isLeader()` | このノードが確認済みの有効なリースを保持しているかどうかを返します |

すべての読み取りには viewer/operator/admin またはコントロールプレーンサービス ID が必要です。ステップダウンには管理者権限が必要です。以前の匿名投票およびハートビートメソッドは削除されました。リースの観測はリモート効果に対するフェンスにはなりません。[クラスター協調](./cluster.md)を参照してください。

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

分散トレースの取り込みとクエリ。

| メソッド | 効果 |
| ------ | ------ |
| `ingestSpan(span)` | 単一のスパンをプッシュします |
| `ingestBatch({spans})` | 複数のスパンをプッシュします |
| `getTrace({traceId})` | 1つのトレースを取得します |
| `queryTraces(filter)` | サービス / 操作 / 所要時間 / タグ / 時間範囲でフィルタリングします |
| `getServiceMap()` | 導出されたサービス呼び出しトポロジーを取得します |

## 認証ロールのまとめ {#auth-role-recap}

| ロール | メンバー | 主な機能 |
| ----------- | ---------------------------------- | ------------------ |
| `viewer` | `viewer`、`operator`、`admin` | 読み取り専用の調査 |
| `operator` | `operator`、`admin` | ライフサイクル + スケール操作 |
| `admin` | `admin` のみ | 任意の実行、自動化、SSH、シャットダウン、シークレット、ロール変更 |
| 匿名 | ソケットアクセス権を持つすべてのユーザー | `ping` および公開サインイン/セッションエンドポイント |

同じサービス上のメソッドでも、必要なロールは異なる場合があります：
- `OmnitronAuth.signIn` は匿名アクセスです。`OmnitronAuth.getActiveSessions` は認証済みの呼び出し元であれば誰でも利用可能（`@Public({ auth: true })`）であり、呼び出し元自身の ID に対して動作します（admin 限定ではありません）。
- `OmnitronProject.listProjects` は viewer、`OmnitronProject.startStack` は operator、`OmnitronProject.deleteStack` は admin です。

## コードからのサービスへのクエリ {#querying-a-service-from-your-code}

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

URL（`tcp://server:9700`）を切り替えるだけで、同じコードがリモートデーモンに対しても動作します。`@omnitron-dev/omnitron/dto/services` はさらに、`isLostRpcAcknowledgement`（曖昧なトランスポート損失と確定した RPC 拒否を区別します）、`LONG_REQUEST_TIMEOUT`、`FIRST_WRITE_PHYSICAL_TIMEOUT_MS`、`readSystemSnapshot`、`runtimeRoleVersions`、`defaultProjectStarterNeeds`、`isProjectStarterNeeds`、`projectStarterOptions` などの共有コントロールプレーンヘルパーもエクスポートします。

### リクエスト専用ブートストラップ宣言 — `defineRequestOnly` {#define-request-only}

封印されたブートストラップ成果物が、副作用を伴うバックグラウンドタスクを明示的な検証まで遅延させつつ、シフトされたポートオフセットでリクエストを受け付ける必要がある場合、`@omnitron-dev/omnitron` から `defineRequestOnly(input, spec)`（`RequestOnlyDefinition`、`RequestOnlySpec`）を使用してその定義をエクスポートします。これにより、リスナーポートや公開トポロジーを持たないバックグラウンド専用モジュールが除外され、`spec.portOffset` が適用され、メタデータリーダーや通常のプロセス所有者が遅延ワーカーを誤って起動できないようにライフサイクルフックが封印されます。

## アンチパターン {#anti-patterns}

- **RBAC なしで公開 TCP プレーン越しに変更メソッドを呼び出す。** Operator レベルのメソッドはアプリケーションの状態を変更するため、適切な認証の背後でのみ公開してください。
- **RPC での長時間実行呼び出し。** 一部のメソッド（デプロイ、バックアップ復元）は数分かかる場合があるため、長時間保持される RPC よりも fire-and-forget パターン（実行を開始し、ステータスをポーリングする）を優先してください。
- **未認証のテレメトリをデーモンに送信する。** マネージドワーカーはレプリケーションエントリを自身のアウトボックスに保持します。登録済みノードとその永続化レシートを通じて配信を監視してください。
- **`OmnitronSync` をパブリック API として扱う。** これはデーモン間の内部配管です。その形状はリリース間で予告なく変更される可能性があります。

## リリースおよび監査サービス {#release-and-audit-services}

`OmnitronRelease` は `preflight`、`list`、`get`、`getLog`、`builds`、`getBuild`、`previewTests`、`build`、`stopBuild`、`prune`、`attest`、`attestOnNode`、および `deployments` を提供します。オペレーターはビルドを開始する前に `previewTests` を使用して、指定したプロジェクトリビジョンでのテスト選択を調査できます。`projectCommit` と `testBase` はどちらも小文字の 40 文字 SHA-1 または 64 文字 SHA-256 の完全な Git OID を受け付け、同じオブジェクト形式を共有している必要があります。`prune`（admin 専用）はオプションの `project` スコープを受け付け、監査履歴とともにアクティブなスタック選択（`selectedRelease`、`launchConfirmation`、`deploymentOperation.release`/`rollbackRelease`、およびワーカーまたはコンシューマーの証跡）を保護し、レガシーな `apply: true` を拒否し、成果物を削除する前にそのプレビューによって返された 64 文字の 16 進数 `review` ダイジェストを要求します。コントローラーのデフォルトのプライベートリリースストアでは（`OMNITRON_RELEASES_DIR` が未設定で、アクティブまたはキュー済みのビルドがない場合）、確定されたアプリケーションデプロイメントは、ロールバックターゲット、`statics/` ゲートウェイパス、マニフェスト ID、および準備ログを保持したまま、参照されなくなった古いアプリケーションアーカイブも自動的に退役させます（`release.retention.archived` または `release.retention.deferred` 監査エントリを記録します）。ビルドの実行と成果物の状態はデプロイ履歴とは別個に管理されます。ワークフローについては[リリースと検証](./releases.md)を参照してください。

`OmnitronAudit` は `available` と `list` を公開しており、どちらも管理者に限定されています。空の結果を操作が行われなかった証拠と解釈する前に、利用可能性を確認してください。監査証跡には、誰がコントロールプレーンの変更を要求したかとその結果が記録されます。

## コンソール管理と SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`、`listUsers`、`createUser`、`setRole`、`revokeSessions`。トランザクション、監査、および失効については[コンソールアクセス](./access.md)を参照してください。

`OmnitronTerminal`: `capabilities`、`inspectHost`、`trustHost`、`open`、`list`、`read`、`write`、`resize`、`close`。所有権、ホスト検証、および境界付きバイナリ I/O については [SSH ワークスペース](./terminal.md)を参照してください。どちらのサービスもマスター上に登録されており、アプリケーションのユーザー管理 API ではありません。

## その他のデーモンサービスメソッド {#additional-daemon-service-methods}

| サービス | パブリックメソッド |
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

| ファイル | サービス ID | メソッド数 | ロール制限 |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + アクティブな人間のセッション / 信頼されたローカル CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 2 | 認証済みメッシュサービス ID |

`OmnitronFiles` はマスター専用の管理者 API です：`roots`、`archiveFormats`、`list`、`stat`、`readText`、`readChunk`、`saveText`、`mkdir`、`rename`、`trash`、`trashList`、`restore`、`beginUpload`、`uploadChunk`、`uploadStatus`、`finishUpload`、`acknowledgeUpload`、`abortUpload`、`copy`、`transfers`、`stackNodeTransfers`、`controlTransfer`。各呼び出しは人間の権限を再検証し、変更およびコンテンツ読み取りには監査インテントが必要です。

`OmnitronFileNode` は各ノードで実行され、`invoke`（OS アクセス、プライベートステージング、および永続書き込みレシートのための v1 型付きファイルプロトコル）および `confirmArchiveRetirement`（確定されたリリース昇格後に退役済み転送アーカイブを検証するスレーブ専用の受信者通知）を認証済みのコントロールプレーンサービスピア（`service_role`）専用に公開します。これはブラウザやアプリケーションの RPC プロキシではありません。[ファイルワークスペース](./files.md)を参照してください。


`OmnitronProject` の受信側の停止、再開、ルーティング、およびハンドオフ操作は、認証済みのマシンクレデンシャルのみを受け付けます。`stopStack` と `resumeInstalledStack` はオペレーターに代わってこれらを調整します。ノードは効果を適用する前に所有権とアドミッションを検証します。それらの永続的なレシートは、トランスポートの中断後でもコントローラーから参照可能です。

`OmnitronProject` はまた、6つのメソッド（`planPreservedMigration`、`preservedMigrationEnrollment`、`reviewPreservedMigration`、`applyPreservedMigration`、`preservedMigrationStatus`、`receivePreservedMigration`）を通じてレビュー済みの追加的 PostgreSQL マイグレーションを調整し、ライターフェンシングと永続的な結果の永続化を、受信側の独立したローカル Unix ソケット `OmnitronPreservedDataOwner` サービス（`@omnitron-dev/omnitron/recovery-review` の `serveMigrationDataOwner`）に委任します。`OmnitronFlows` はさらに、`OmnitronAlerts.markNotificationsRead` と並んで `markNotificationsRead`（および `notifications` 上の `inboxFor`）を公開し、Netron（`daemon.inbox_changed`）越しにプライベート受信トレイの既読レシートを同期します。`OmnitronInfra` 上のコンテナ変更は `ManagedContainerTarget`（`expectedContainerId`）を受け付けるため、古いアクションが再作成されたコンテナに対して作用することはありません。[レビュー済み追加的 PostgreSQL マイグレーション](./migrations.md#reviewed-additive-postgres-migrations)を参照してください。

## 関連項目 {#see-also}

- [デーモン](./daemon.md) — `OmnitronDaemon` サービス + 認証モデル
- [アーキテクチャ](./architecture.md) — これらのサービスが配置される場所
- [CLI](./cli.md) — ほとんどのコマンドはここの1つのメソッドに直接対応しています
- [コンソール](./console.md) — Web アプリは同じサービスを使用します
