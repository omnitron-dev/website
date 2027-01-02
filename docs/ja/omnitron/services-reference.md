---
sidebar_position: 6
id: "ja/omnitron/services-reference"
slug: "/ja/docs/omnitron/services-reference"
title: "サービスリファレンス"
description: "デーモンが公開するすべての RPC サービス — 名前、メソッド、ロール。"
locale: "ja"
canonicalId: "omnitron/services-reference"
canonicalSha256: "96e25077d64ae1e5"
---

# サービスリファレンス {#services-reference}

以下の[インデックス化されたソース](../reference/api-index.mdx)について、サービス ID とパブリックメソッド数を確認できます。クライアントが呼び出せる内容は、ロール、トランスポート制限、有効化されているモジュールによって決まります。ローカル管理者と登録済みピアでは、フロー転送をレビューする際に異なるサービスを使用します。[デーモン認証](./daemon.md#auth-flow)

サンプルパスを別途取得した Omni ソースチェックアウトに置き換えて、Web サイトリポジトリのルートからこのページを再確認してください。

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

このチェックでは、デーモンおよびインポートされた Titan ヘルスサービスから各サービスクラスと自身の `@Public` メソッドを読み取り、この表と比較します。[ソースのチェックアウト手順](../community/contributing.md#work-on-the-documentation)を参照してください。

## クイックインデックス {#quick-index}

| ファイル | サービス ID (Netron) | メソッド数 | ロールゲート（代表例） |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | コントロールプレーン読み取り（ステータス）; ローカル Unix 管理者（制御アドレスおよび Console 公開） |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer（有効な権限）+ admin（アカウント） |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + ライブヒューマンセッション / 信頼されたローカル CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer（読み取り + 自身の既読確認）+ operator（変更） |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | 混在（5 つが allowAnonymous、2 つが認証済み） |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer（読み取り）+ admin（変更） |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer（履歴）+ operator（デプロイ/ロールバック） |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer（サブスクライブ、サブスクライブ解除、統計） |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | viewer 読み取り、operator インベントリおよび配置ホールド（`drainNode`/`resumeNode`）、admin オフラインリリース |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | operator はグラフをプレビューしてルームプロポーザルを送信します。admin はアクティベーション、配信、および既読確認を管理します。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | admin が準備、招待、失効、配信を行い、受信側コントローラーの確認応答をチェックします。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | ピアプローブおよび確認応答のための登録済みサービス ID および転送許可。 |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 27 | viewer インベントリおよびストレージ監視、operator コンテナ制御、コントロールプレーンストレージ許可、制限付きホストおよびゲートウェイ操作 |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | ログクエリと統計は viewer、`readLocalLaunchLogs` は `service_role` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 56 | viewer インベントリ、operator バンドル操作、admin 修復、訓練、システム遷移、および Linux ユーザーマネージャーペアの更新 |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | 各操作で登録済み ID、署名、またはセレモニー固有の証明を検証します。[オーナーリカバリ](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + ライブヒューマンセッション / 信頼されたローカル CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | viewer 読み取りおよび停止レビュー; operator ライフサイクル、開始レビューおよびリリースチェック; admin は登録、ホスト/マイグレーション/配置レビュー、ローカルゲートウェイリロード、準備済みリリースマイグレーション、レビュー済み追加 PostgreSQL マイグレーション、およびマシン認証情報受信プロトコルを管理 |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | viewer インベントリ、operator テストプレビュー、ログ、ビルドおよびアテステーション、admin プルーニングおよびオーバーライド |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | プライベートローカル Unix ソケット経由のインスタンス管理者。 |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | operator ルームアクション、ターンスコープツール、およびローカル接続アダプター。 |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | コントロールプレーン読み取り、制限付き修復、およびマシン専用の訓練操作 |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`。[ `previewReset`, `resetHistory`, `resetReceipt` ](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer（読み取り）; operator/admin（取り込み） |

クラスター参加機能は、コントローラー、ワーカー、およびスタンドアロンデーモンで公開されています。

| ファイル | サービス ID (Netron) | メソッド数 | ロールゲート |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | 認証済み読み取りおよび管理者ステップダウン |

さらに、コアスーパーバイザーがあります。

| ファイル | サービス ID | メソッド数 | ロールゲート |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | 混在 — [デーモン](./daemon.md#rpc-surface--omnitrondaemon-service)を参照してください |

デーモンはロール保護されたメトリクスファサードを公開し、Titan ヘルスサービスをインポートします。

| ファイル | サービス ID | メソッド数 | ロールゲート |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | viewer/コントロールプレーン読み取り（`getStorageStatus` を含む）; operator/コントロールプレーン `flush`; admin `cleanup` および `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | パブリックな `live` および `ready`、詳細な 5 つのメソッドにはコントロールプレーン読み取りアクセスが必要 |

`OmnitronMetrics` はすべてのメソッドで認可が必要です。特定のデーモンが未認証接続に対してどの診断メソッドを公開しているかを確認するには、`omnitron doctor` を使用してください。観測された公開状況は `auth.anonymous-surface` として報告されます。

## 命名規則 {#naming-convention}

ほとんどのサービス ID は、バージョンサフィックスのない `Omnitron<Subsystem>` のパスカルケース形式を使用しています。`Health@1.0.0` は例外であり、名前が変更されることはありません。この ID は、モジュールをインポートするすべてのアプリケーションに対して `@omnitron-dev/titan-health` が宣言する Netron 独自のバージョン付き形式であるため、Omnitron 側で変更できるものではありません。クエリを実行する際は、サフィックスを含めて指定してください。

## `availableServices` に一覧表示される内容 {#what-availableservices-lists}

`query_interface` が失敗すると、デーモンは自身が保持している ID の一覧をログに出力します。
この一覧はこのページの**スーパーセット**であり、管理対象アプリケーションも独自のサービスを同じ Netron レジストリに登録します。たとえばアプリケーションは、デーモン自身のサービスと並んで `TransformWorker` を登録できます。
したがって、その一覧に名前が含まれていることはデーモンサービスである証拠にはならず、逆にこのページに記載がないことも欠落の証拠にはなりません。

Netron の標準インターフェース機構を通じてサービスをクエリします。

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI と Web アプリは内部でまさにこの処理を行っています。デーモンサービス向けの型付きクライアントインターフェースは `@omnitron-dev/omnitron/dto/services` から公開されています（`IDaemonService`、`IProjectRpcService`、`IOmnitronAuthService`、`IOmnitronLogsService`、`IOmnitronInfraService`、`IOmnitronDeployService`、`IOmnitronNodesService`、`IOmnitronReleaseService`、`IOmnitronPipelinesService`、`IOmnitronAlertsService`、`IOmnitronFleetService`、`IOmnitronMetricsService`、`IOmnitronFlowsService`、`IOmnitronStudioService`、`IOmnitronFilesService`、`ITelemetryResetService` などを含みます）。専用のローカル Unix ソケット上のプライベート内部デーモン / ガーディアン IPC サービス（`OmnitronBackendControl`、`OmnitronExecution`、`OmnitronSupervisor`、`OmnitronPreservedDataOwner`）は、パブリックデーモンバスには公開されません。

## サービス別の概要 {#per-service-summary}

各サブセクションでは、直接呼び出し可能なメソッドを一覧にしています。引数と戻り値の完全な型については、`src/services/<name>.rpc-service.ts` およびそこからインポートされている `src/shared/dto/` の型を参照してください。

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

オペレーターが定義したしきい値（メトリクスが設定値を超過した、アプリが N 回クラッシュしたなど）に対するアラートルールと配信を扱います。

| メソッド | 効果 |
| ------ | ------ |
| `getRules()` | すべてのアラートルールを取得します |
| `createRule(...)` | 新しいルールを定義します |
| `updateRule({id, expectedRevision?, ...})` | ルールにパッチを適用します（任意の `expectedRevision` により同時編集を保護します） |
| `deleteRule({id, expectedRevision?})` | ルールを削除します（任意の `expectedRevision` を持つ `AlertRuleTarget`） |
| `getEvents({ruleId?, status?, limit?})` | 発火したアラートイベントを取得します |
| `acknowledgeAlert({alertId})` | 確認済みにします（確認者は認証済みセッションから導出されます） |
| `getActiveAlerts({limit?, inboxFor?})` | 現在発火中で未解決のアラートを取得します（ユーザーごとの既読状態を投影するには `inboxFor` を渡します） |
| `markNotificationsRead({inboxFor, ids})` | ユーザーごとのアラート受信トレイの既読レシートを永続化します（`viewer` 以上） |
| `getSummary()` | 集計件数（open / acknowledged / resolved）を取得します |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

ユーザー認証、セッション管理、JWT 発行を行います。

| メソッド | 効果 |
| ------ | ------ |
| `signIn(credentials)` | セッションを開始します。JWT とセッション ID を返します |
| `validateToken({token})` | JWT を検証し、クレームを返します |
| `validateSession({sessionId})` | セッション ID を検証します |
| `refreshSession({sessionId})` | セッションの有効期限を更新します |
| `signOut({sessionId})` | セッションを破棄します |
| `getActiveSessions()` | 呼び出し元自身のアクティブなセッションを一覧表示します |
| `changePassword({oldPassword, newPassword})` | セルフサービスによるパスワード変更を行います |

`signIn`、`validateToken`、`validateSession`、`refreshSession`、`signOut` はすべて `allowAnonymous` です（セッション ID またはトークンが認証情報となります）。`getActiveSessions` と `changePassword` は `@Public({ auth: true })` であり、管理者権限は不要で、認証済みの呼び出し元であれば自身のアイデンティティに対して実行できます。

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

データベースのバックアップ、リストア、スケジューリングを行います。

| メソッド | 効果 |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | 1 つのデータベースに対する単発バックアップを作成します |
| `createArtifactBackup({project, stack, kind, bucket?})` | 1 つのスタックの `storage-objects`（明示的なバケット指定）または `tor-keys` を取得します |
| `createAllBackups(...)` | 登録されているすべてのデータベースをバックアップします |
| `createFullBackup(...)` | データベース以外の状態を含むフルバックアップを作成します |
| `listBackups({database?})` | 利用可能なバックアップを一覧表示します |
| `restoreBackup({backupId, operationId?})` | バックアップからリストアします |
| `deleteBackup({backupId})` | バックアップファイルを削除します |
| `setSchedule({database, cron})` | 定期バックアップを設定します |
| `getSchedule({database})` | 現在のスケジュールを読み取ります |
| `listSchedules()` | 設定されているすべてのスケジュールを一覧表示します |
| `getBackupStatus()` | 有効なデータベース転送バジェット、スケジュールの結果、次回実行予定、およびスタックのカバレッジを取得します |
| `removeSchedule({database})` | スケジュールを削除します |
| `listOperations()` | レビュー済みの不明なバックアップを含む、保留中のバックアップおよびリストアのレシートを一覧表示します |
| `getOperation({id})` | 保持されている操作レシートを読み取ります（存在しない場合は `null`） |
| `cancelOperation({id, revision})` | レビュー済みの正確な操作リビジョンに対してキャンセルを要求します |
| `reconcileOperation({id, revision})` | バックエンドの所有権が失われた後に保持されている実行証跡を検査します（効果の再実行は行いません） |
| `acknowledgeUnknownBackup({id, revision, reason})` | 不明な結果とリストア制限を保持したまま新しいバックアップを許可する管理者の判断を記録します（0.4.13 以降で利用可能） |

`omnitron backup` コマンドから駆動されます。読み取り系（`listBackups`、`getSchedule`、`listSchedules`、`getBackupStatus`、`listOperations`、`getOperation`）は `viewer` 以上で許可され、すべての変更系操作には `admin` が必要です。

操作 ID は 1 回の試行を識別します。再利用してもバックアップやリストアが再実行されることはありません。キャンセルやリコンシリエーションの前には最新のレシートを読み取ってください。リビジョンが変更されている場合は拒否されます。完了が未確認の間、キャンセルは `cancelling` または `unknown` を返すことがあり、リストアによってすでに適用されたデータベースへの書き込みを取り消すことはありません。リコンシリエーションは記録された実行リソースを観測するものであり、プロセスが存在しないことから成功を推測したり、未確認の操作を再実行したりすることはできません。管理者レビューでは認証済みアクターと正確なリビジョンが記録されますが、アーカイブの正当性を証明したりエグゼキューターを停止したりするものではありません。オンライン／オフラインのアドミッションおよび互換ランタイム要件については、[不明なバックアップのレビュー](./cli.md#backup-unknown-review)を参照してください。

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

レガシーなアプリ単位の操作記録への互換アクセスを提供します。

| メソッド | 効果 |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | 拒否されます。リリース／スタックのデプロイワークフローを使用してください |
| `rollback({app, deployedBy?})` | 変更前に拒否されます。スタックワークフローから以前のリリースを選択してください |
| `getHistory({app?, limit?})` | 保持されているレガシー操作記録を取得します。ラベルはアーティファクトの証跡ではありません |
| `listDeployableApps()` | 空のリストを返します。アプリ単位のアーティファクトエグゼキューターはインストールされていません |

過去のストラテジーラベルは記録されたリクエストとして保持されているだけであり、実装済みロールアウトの証跡ではありません。

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Docker および SSH を横断して Omnitron 管理対象ターゲットを検出します。

| メソッド | 効果 |
| ------ | ------ |
| `discoverContainers()` | ローカルの Docker をスキャンします |
| `discoverNodes({hosts})` | 指定されたホストを SSH スキャンします |
| `scanAll()` | 両方を組み合わせてスキャンします |

`omnitron discover` によって使用されます。

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Netron 上のプロセス間イベントバスです。Webapp はライブ UI 更新のためにここへサブスクライブします。

| メソッド | 効果 |
| ------ | ------ |
| `subscribe({channels, ...})` | サブスクライバーを登録し、`subscriberId` を返します |
| `unsubscribe()` | 呼び出し元の接続が所有するサブスクリプションを解除します |
| `getStats()` | サブスクライバー数を取得します |

これら 3 つのメソッドはすべて `viewer` で許可されます。イベントの発行はデーモン内部で行われます。

型付きのチャネル定数およびイベントペイロードは `@omnitron-dev/omnitron/dto/events` からエクスポートされています（`APP_EVENTS`、`INFRA_EVENTS`、`ALERT_EVENTS`、`METRICS_EVENTS`、`PROJECT_EVENTS`、`STACK_EVENTS`、`NODE_EVENTS`、`DAEMON_EVENTS` — `DAEMON_EVENTS.INBOX_CHANGED` = `'daemon.inbox_changed'` を含む — `ALL_EVENT_CHANNELS`、`DAEMON_EVENT_TASK` = `'omnitron:event'`、さらに `DaemonEvent<T>` 型および `EventChannel` 型）：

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
| `listNodes()` | 登録されているすべてのノードを一覧表示します |
| `getNode({nodeId})` | 1 つのノードを検査します |
| `getSummary()` | 集計されたヘルス状態および件数を取得します |
| `registerNode(registration)` | フリートにノードを追加します |
| `removeNode({nodeId})` | ノードを削除します |
| `setRole({nodeId, role})` | ノードの昇格／降格を行います |
| `drainNode({nodeId})` | エンドポイント配置保留（`{ success, drainRevision }`）を設定します。実行中のプロセスは稼働したままになります |
| `resumeNode({nodeId, drainRevision})` | ノードのハートビートが新しく（`<= 30s`）かつ `drainRevision` が一致する場合に配置保留を解除します（`operator`） |
| `releaseOfflineNode({nodeId, drainRevision})` | オフラインノードの配置保留を解除し、オフラインとしてマークします（`admin`） |

読み取り系（`listNodes`、`getNode`、`getSummary`）は `viewer` 以上、インベントリ更新と配置保留（`registerNode`、`removeNode`、`setRole`、`drainNode`、`resumeNode`）は `operator` 以上で許可され、`releaseOfflineNode` には `admin` が必要です。スケジューラーは自身の登録情報に対してローカルの生存状態を記録します。

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

アクティブなヘルスプローブです。オンデマンドで HTTP / TCP / DB チェックを実行します。

| メソッド | 効果 |
| ------ | ------ |
| `checkApp({appName, port?})` | 1 つのアプリをプローブします |
| `checkApps()` | すべてのアプリをプローブします |
| `checkInfrastructure()` | Postgres や Redis などをプローブします |
| `checkAll()` | プラットフォーム全体のヘルスレポートを取得します |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

プロビジョニング済みインフラストラクチャのインベントリ、コンテナ制御、およびホスト所有のイングレスを管理します。

| メソッド | 効果 |
| ------ | ------ |
| `getState()` | 完全なインフラストラクチャ状態（コンテナ、環境変数、ネットワーク）を取得します |
| `listContainers({owner?}?)` | すべての管理対象コンテナを一覧表示します（任意の `owner` フィルターを指定可能） |
| `getConnectionInfo({service, project?, stack?})` | 論理サービスの解決済みホスト／ポート／認証情報を取得します |
| `getContainerLogs({container, expectedContainerId?, tail?})` | 1 つのコンテナのログ末尾を取得します |
| `startContainer({container, expectedContainerId?})` | 管理対象コンテナを起動します（`ManagedContainerTarget`） |
| `stopContainer({container, expectedContainerId?, timeout?})` | 管理対象コンテナを停止します（`ManagedContainerTarget`） |
| `removeContainer({container, expectedContainerId?})` | 管理対象コンテナを削除します（`ManagedContainerTarget`） |
| `reviewStack` | リコンサイルせずに保持対象として既存のスタックインフラストラクチャを検査します |
| `provisionStack` / `inspectHostServices` | 実行ホスト上のインフラストラクチャをリコンサイルまたは検査します |
| `observeHostStartup` | コマンドライン、ログ、または認証情報を読み取らずに、選択されたホストユニットをポーリングします |
| `selectGatewayModule` | 受信側の停止制御下で、保持されたゲートウェイ上のレビュー済み Lua モジュールを検証して選択します |
| `configureHostIngress` / `getHostIngress` | イングレスの所有権を設定するか、設定済み／観測された状態を読み取ります |
| `checkHostIngress` / `validateHostIngress` | 提案された変更を検査し、公開入力を検証します |
| `applyHostIngress` / `removeHostIngress` | 世代チェック付きで所有者のイングレスを公開または削除します |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | 期待される世代番号を使用して所有者を復元するか、テイクオーバーをロールバックします |
| `recoverHostIngress` | 中断されたイングレス公開を復旧します |
| `observeStorage` / `storageActivity` | ローカルストレージの余裕容量、マウント制限（`readyDecline?`）、およびアクティブ／一時停止中のストレージバッチ予約を読み取ります（`CONTROL_PLANE_READ_ROLES`） |
| `storageStatus` / `reserveStorage` / `submitStorage` / `settleStorage` | 有界なコントローラーストレージバッチチケットの検査、予約、送信、および精算を行います（`CONTROL_PLANE_ROLES`）。`observedSettlement: true`、`jobVersion` / `withdrawalDigest` バインディング（`outstandingVersionDigest`、`outstandingTopology`、`declined`、`recovered`）、書き込み直後の新しい `settleStorage({ ticket, outcome, snapshot?, recovery? })`、および `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, ticket? })` による未請求の取り下げに対応しています |

`viewer` はインベントリとログを読み取ることができます。コンテナの起動、停止、削除には `operator` または `admin` が必要です。接続詳細、プロビジョニング、ホスト検査、ゲートウェイ選択は `operator`、`admin`、および認証済みマシンに対して許可されます。イングレス設定、テイクオーバーのロールバック、および復旧には `admin` または `service_role` が必要です。サービス認証情報では、その認証情報が許可されたメソッドのみが実行できます。

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Kubernetes 連携です。

| メソッド | 効果 |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Pod 一覧を取得 |
| `getPod({name, namespace?})` | 1 件の Pod を取得 |
| `deletePod({name, namespace?})` | Pod を削除 |
| `getPodLogs({name, namespace?, tail?})` | ログの末尾を取得 |
| `listDeployments({namespace?})` | Deployment 一覧を取得 |
| `scaleDeployment({name, replicas, namespace?})` | スケール |
| `restartDeployment({name, namespace?})` | ローリング再起動 |
| `listServices({namespace?})` | Service 一覧を取得 |
| `execInPod({pod, command, namespace?})` | Pod 内でコマンドを実行 |

`omnitron k8s ...` から呼び出されます。すべてのメソッドで `admin` が必要です。

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

ログのクエリおよびストリーミングです。

| メソッド | 効果 |
| ------ | ------ |
| `queryLogs({app?, appPrefixes?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | ログをフィルタリング |
| `getLogStats()` | アプリごとのログサイズおよびローテーション統計 |
| `getIngestionStats()` | 取り込み数／ドロップ数の合計およびバッファ深度 |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | 最新 `tail` 件のエントリを古い順で取得（デフォルト 100） |
| `readLocalLaunchLogs({handles, ...})` | 確認済みのハンドルおよび起動ウィンドウに対応する受信側ローカル `logs` データベース行（`nodeId IS NULL`）をページング取得（`service_role`） |

`omnitron logs` は `queryLogs` または `streamLogs` を呼び出します。全文検索フィルタは `grep` ではなく `search` であり、`streamLogs` はポーリングである点に注意してください — 現在時刻までを末尾とするページを返すだけで、サブスクリプションを開いたまま維持するわけではありません。

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

`OmnitronNodes` を使用して、登録済みマシンの確認、ヘルス履歴の検査、またはソフトウェアの管理を行います。操作の順序については、[Linux の配信と復旧](./cluster.md#linux-system-delivery)を参照してください。

| メソッドカテゴリ | メソッド |
| --------------- | ------- |
| インベントリ | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| チェック | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| 履歴 | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| その他 | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| リモートデーモン | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| メッシュおよびテレメトリ | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| 履歴修復（admin） | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| バンドル操作 | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [アラート配信ドリル](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| パッシブステージ復旧 | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| システムの配信と有効化 | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `completeSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `sealSystemPreparation`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`/`observe-external`) |
| user-manager ペア更新（admin） | `inspectUserEnrollment`, `prepareUserPair`, `placeUserOperator`, `importUserPair`, `transitionUserPair` |
| アップグレード | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| マネージドバックエンドのロールアウト | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout`（`KernelRolloutTarget` 上で `preflightSelectionRevision` を公開） |

Web アプリが緑・黄・赤の可用性バーを描画するために使用するアップタイムバー機構を含みます。

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Console、CLI、およびローカル MCP で共有される Xec およびシェル自動化機能です。Omnitron 0.4.13 以降、`prepareRun`、`startRun`、`resumeRun`、`reconcileRun`、および呼び出し元が生成する安定した実行 ID は、単一の永続実行コントラクトを共有します。すべてのメソッドで `admin` が必要であり、人間のセッションはサービス境界で再検証されます。変更操作は、有効になる前に監査インテントを記録する必要があります。

| メソッド | 効果 |
| ------ | ------ |
| `createPipeline(definition)` | パイプラインを定義 |
| `updatePipeline({id, definition, expectedRevision})` | ID と実行履歴を保持したまま、レビュー済みの定義を条件付きで置換 |
| `getPipeline({id, workspace?})` | 1 件のパイプライン、そのリビジョン、および条件付き更新の可否を読み取り |
| `listPipelines(query?)` | 登録済み定義の一覧を取得（オプションのページネーション／フィルタリングクエリ付き） |
| `listWorkspace({project, stack?, limit?})` | 選択されたワークスペースの定義と過去の実行サマリーを返却。定義は現在のターゲットを使用し、実行はアドミッション時に記録されたターゲットを使用 |
| `deletePipeline({id})` | パイプラインを削除 |
| `prepareRun({runId, id, expectedRevision, params?})` | 実行せずに安定したリクエストを永続化 |
| `startRun({runId, expectedDigest, params?})` | レビュー済みリクエストを一度だけクレーム、または既存のレシートを回復 |
| `resumeRun({runId, expectedDigest, params?})` | 完了済みの作業を保持し、不確実な影響をブロックしながら、レビュー済みチェックポイントから続行 |
| `reconcileRun({runId})` | ディスパッチせずにリモート起動レシートを検査し、ターゲットの収束または不明な結果を保持 |
| `executePipeline({runId, id, expectedRevision, params?})` | 同じ安定した実行 ID コントラクトを通じて準備と開始を実行 |
| `cancelRun({runId})` | キャンセルを要求し、所有されている実行の完了を待機 |
| `getRunStatus({runId})` | ステップごとの制限付き出力と診断情報を含む 1 件の実行を取得 |
| `listRuns({pipelineId?, limit?})` | 制限付きの履歴サマリーを取得。ステップ出力とパラメータは除外 |
| `inspectPhysicalRestore({project, stack, ...})` | 物理 PostgreSQL リストアのリハーサルと記録された証跡を検査 |

実行制限、リビジョンレビュー、キャンセル、および障害復旧については、[Xec 自動化](./automation.md)を参照してください。`kind: "release"` ステップは `PipelineReleaseTarget`（登録済みプロジェクト、スタック、アプリ、プロデューサー成果物 ID、およびパッケージ相対のコンパイル済みエントリ）を保持します。検証済みの常駐オーナーが実行可能ファイルを提供します。試行ごとの `PipelineReleaseExecution` レコードは、観測されたインストールおよびオーナーの証跡を、保存された定義とは分離して保持します。[ピン留めされたリリースステップ](./automation.md#execute-a-pinned-release)を参照してください。子プロセスは、信頼できないエージェントコードのためのサンドボックスではありません。

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` は `admin` のみが実行でき、上限付きの子プロセス内でブートストラップ宣言をキャプチャし、最後に成功したスナップショットを永続化します。`refreshed` とアプリケーションごとの `failures` を返し、失敗した場合は以前のメタデータを保持します。`viewer` ロールの `getTopology` および `getTopologyWorkspace` は、ブートストラップコードをインポートせずに宣言ソース、キャプチャ時刻、およびカバレッジ警告を報告します。[宣言カバレッジ](./topology.md#declaration-coverage)を参照してください。

`inspectInstalledArtifacts({ project, stack })` は、明示的な `viewer` 操作です。保持されているアーカイブのハッシュおよびバイト数をリリースカタログと比較し、変更されたインストール済みエントリポイントおよびフレームワークビルドメタデータを報告します。起動レシートは作成しません。ノード側の対応メソッドである `OmnitronDaemon.inspectInstalledArtifacts({ names })` は、正規の所有者インベントリキーを受け取り、人間の閲覧者および認証済みクラスターサービス ID を許可します。どちらも読み取り専用で上限付きであり、ステータスポーリングには含まれません。[リリース証跡](./releases.md#understand-what-is-built-and-what-is-running)を参照してください。

`diagnoseStack({ project, stack })` は `viewer` 操作です。プロビジョニングやアプリケーションブートストラップのインポートを行わずに、タイムスタンプ付きの前提条件チェック、計画された変更、および明示的な未検証カバレッジを返します。インポートされた設定名は、Start と同じランタイムスコープに解決され、レポートには公開のプロジェクト名およびスタック名が保持されます。並行する閲覧者は進行中の検査を共有します。[起動前の準備状態](./console.md#stacks)を参照してください。

プロジェクトおよびスタックのレジストリは、リリースチェック、アカウント操作、インフラストラクチャの所有権、およびノードごとのライフサイクルレシートを公開します。

| メソッドカテゴリ | メソッド |
| --------------- | ------- |
| プロジェクト | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| プロジェクトアプリおよびトポロジー | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| ターゲットワークスペース | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| スタックインベントリ | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| ライフサイクル | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| インフラストラクチャの所有権 | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| ホスト設定 | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| スタックアカウント | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| 受信側の停止と再開 | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| 受信側のルーティングとハンドオフ | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| 配置 | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| リリースの準備 | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| マイグレーションとリカバリ | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| デプロイ | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` と `migrateRelease`（`admin` 専用）は、プログラムごとの台帳（`reviewStackMigrations`、`migrateStack`、`getStackMigration` では拒否されます）を用いて、保持されている PostgreSQL バインディングに対して準備済みのローカルリリースマイグレーションをレビューおよび実行します。`dispatchReviewedRelease`（`admin` 専用）は再開可能なリリースディスパッチのために使い捨てのコントローラー試行カウンターをバインドし、`checkRelease` および `deployReviewedRelease` は `infrastructure: 'preserve'` のもとで `applicationChange`（`{ add }` または `{ returnOf }`）を受け付けます。また、`stackMaintenance` は `userHold` を指定したレビュー済みユーザーペアメンテナンスアクション `'review' | 'hold' | 'verify' | 'release'` もサポートしています（`UserMaintenanceReceipt` と `holdReview` を返します）。

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })` は `admin` 専用です。`review` を指定しない場合、マウントされたチェックアウトおよび保持されたコンテナに対して、2 つの異なる 40 文字の Git コミット間における単一の `lua/*.lua` 変更に対するローカル作業ツリーのゲートウェイリロードをプレビューします（`operation: 'reload'` または `'adopt'`）。無効化されたローカルスタック上で現在完了している `--keep-infrastructure` 停止の小文字 v4 UUID である `retainedStop` を渡すと、アプリケーションを起動せずにコールドチェックアウトゲートウェイをレビューします（`savedStart: null`、`launch: 'separate-review-required'`）。返された 64 文字の SHA-256 `review` ダイジェストを渡すと、その正確な遷移が適用され、ローカルパス、ファイル内容、またはワーカーの観測結果を記録せずに `project.infrastructure.reload-gateway`（存在する場合は `retainedStop` を含む）が監査記録されます。

`reviewGatewayPreparation` と `retryPublishedApplications`（いずれも `admin` 専用）は、直接ゲートウェイアップロードが拒否された後のレビュー済みリカバリを調整します。`reviewGatewayPreparation` はホストリース下で、インストール済みの両方のアプリケーションツリー、直接セレクター、提供中の世代、および拒否証跡を検証し、`{ gatewayReview }` を返します。`gatewayReview` を `retryPublishedApplications` に渡すと、アプリケーションの再インストール、セレクターの変更、またはゲートウェイのリロードを行わずに、静的ファイルのみの単一リトライを実行します。

`updateProject({ name, path })` は、プロジェクト名、登録履歴、有効なスタック設定、およびワークスペースの名前空間を保持したまま登録場所を変更します。ディレクトリのベース名は名前変更要求とはみなされません。プロジェクトを別のリリースディレクトリに移動する前に、実行中または起動中のスタックを停止してください。設定は次回の起動時に新しいパスから再読み込みされます。パスが拒否された場合、登録は変更されません。更新には不変のリリースディレクトリを使用してください。可変の `current` シンボリックリンクを使用すると、プロセス定義とインストール済みパッケージの ID が一致しなくなる可能性があります。

ロール：すべての読み取り操作（`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`）は `viewer` ロールを必要とします。`startStack`、`stopStack`、および `resumeInstalledStack` は `operator`、プロジェクトの CRUD（`addProject`, `updateProject`, `removeProject`）およびスタックの CRUD（`createStack`, `deleteStack`）は `admin` を必要とします。ターゲットの変更操作（`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`）にも `admin` が必要です。これらは実行可能なデプロイ設定ではなく、ターゲットの意図を永続化します。[ワークスペース契約](./topology.md)を参照してください。

`reviewStackStop({ project, stack, keepInfrastructure? })` と `stopStack({ project, stack, review?, keepInfrastructure? })` は、同じ厳格なブール値モードを共有します。省略または `false` の場合はアプリケーション停止後にスタックのコンテナを削除し、`true` の場合はコンテナとその所有権を保持します。文字列、数値、および `null` は無効です。このモードはレビューダイジェスト、ノード計画、および署名済みクラスター許可証の一部であり、切り替えるとレビューが無効になります。確定した保持レシートには `keepInfrastructure: true`、`keptContainers`、および空の `removedContainers` リストが記録されます。公開の `stopOperation.keepInfrastructure` は、ページおよびバックエンドの再読み込みをまたいで選択されたモードを引き継ぎます。保持モードではリリース選択は維持されますが、完全停止と同様にアプリケーションの自動起動は無効化されます。これにより管理者専用の実行パスが追加されたり、`viewer` に変更権限が付与されたりすることはありません。

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

暗号化されたシークレットの CRUD です。

| メソッド | 効果 |
| ------ | ------ |
| `get({key})` | 1 件を復号して読み取る |
| `set({key, value})` | 暗号化して保存する |
| `delete({key})` | 削除する |
| `list()` | キーを一覧表示する（値は非表示） |
| `generate({key, bytes?, encoding?})` | 平文を返さずにランダムなシークレットを生成して保存する |
| `copy({from, to})` | 平文を公開せずに Vault キー間でシークレットをコピーする |

常に `admin` ロールで制限されます。

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

デーモン間の状態同期です（クラスターモードで使用されるサービス間通信）。

| メソッド | 効果 |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | 保留中の同期データを取得する |
| `issueAlertDrill()` | 認証済みコントローラー向けにワーカー上でマーク付きテストインシデントをキューに登録する |
| `inspectAlertDrill(ticket)` | 元のチケットのワーカー証跡を読み取る。どちらの訓練メソッドも `service_role` が必要です。 |
| `ackDrained({ids, receipt?})` | 呼び出し元が永続的に取得した内容を確認応答する |
| `getSyncStatus()` | 現在の同期状態 |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | 保持された履歴メトリクスを上限付きのページで読み取る（`admin` またはサービス ID） |
| `acknowledgeReconciliation({proofs})` | ペイロードに紐付けられたデータベース証明に対して保持された証跡を確定する（サービス ID のみ） |

`drainBuffer` と `readUnverifiedMetrics` は管理者と認証済みマシンを受け付けます。ドレインされたバッチの確認応答や履歴証跡の確定を実行できるのは `service_role` のみです。管理者はコントローラー上の `OmnitronNodes.reconcileNodeMetrics` を通じてレコードを検査および修復します。デフォルトは検査です。修復するには `restore: true` を渡します。コントローラーは各バッチを認証済みノード接続に紐付けます。すべての Console 読み取りロールおよび認証済みマシンが `getSyncStatus` を呼び出せます。

本番レプリケーションでは、マスターの認証済みメッシュ接続を使用して各スレーブから `drainBuffer` バッチを取得します。マスターはバッチを取り込んだ後に `ackDrained` を呼び出します。保留中のエントリは確認応答されるまで再試行可能です。拒否されたエントリは保留のまま残ります。恒久的に破棄されたエントリはエラーとしてログに記録され、明示的に確認応答されます。

レプリケーションを診断する際は、保留中のエントリ、最後の確認応答、ノードの到達可能性、およびメッシュログを検査してください。読み取り値が利用不可であることは不明を意味し、バックログが空であることを意味するものではありません。

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

ホストインベントリです。

| メソッド | 効果 |
| ------ | ------ |
| `getSnapshot({ fresh?, section? }?)` | ホストの CPU、メモリ、マウント、外部インターフェース、コンテナ、および実行中のデーモン。キャッシュされたスナップショットが古くなっている場合、最新の読み取りは共有コレクションを 1 回待機します。軽量な `DiskSnapshot` を取得するには `{ fresh: true, section: 'disks' }` を渡します。 |

Web アプリはこれをホスト情報カードに使用します。

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| メソッド | ロール | 効果 |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | マスター上の認可された読み取りユーザーおよびマシンピア向けのリレー統計 |
| `previewReset({ scope })` | `admin` | 対象テーブルのサイズ（`TelemetryResetPreview`）をプレビューし、2分間有効な1回限りのレビュー UUID を発行 |
| `resetHistory({ scope, review })` | `admin` | 紐付けられたレビューを検証し、選択されたテーブルを truncate して `telemetry.reset` 監査レシートを1つのトランザクションでコミット（`TelemetryResetResult`） |
| `resetReceipt({ scope, review })` | `admin` | 確認応答の紛失後にコミット済みの `TelemetryResetResult`（または `null`）を参照 |

ワーカーはログおよびメトリクスのレプリケーションに認証済みの `OmnitronSync` プロトコルを使用し、コントローラーはコミット済みデータを確認応答します（[レプリケーションの証跡](./cluster.md)を参照）。

リセット操作には、監査ストレージが有効化された PostgreSQL コントローラーが必要です（ワーカー／スレーブおよび SQLite のみのデーモンは拒否します）。各レビューは呼び出し元の `userId`、`sessionId`、`scope`（`'metrics' | 'logs' | 'both'`）、およびデータベース／テーブル識別子（`oid` と `pg_relation_filenode`）に紐付けられ、120秒後に有効期限が切れ、データベース実行の開始前に消費されます。

共有 DTO およびランタイム型ガードは `@omnitron-dev/omnitron/dto/services` からエクスポートされています：`ITelemetryResetService`、`TelemetryResetScope`、`TelemetryResetKind`、`TelemetryResetPreview`、`TelemetryResetResult`、`telemetryResetKinds`、`isTelemetryResetScope`、`isTelemetryReview`、`isTelemetryResetPreview`、`isTelemetryResetResult`。[`omnitron telemetry reset`](./cli.md#telemetry-reset) および [テレメトリ履歴のリセット](./observability.md#resetting-telemetry-history)を参照してください。

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

コントローラー、ワーカー、およびスタンドアロンデーモンは自身の参加状況を報告します。登録済みのコントローラーはさらに PostgreSQL リースを報告します。

| メソッド | 効果 |
| --- | --- |
| `getClusterState()` | 権限、理由、永続エポック、リースの鮮度、観測されたリーダー、およびピア数 |
| `stepDown()` | ローカルで降格し、このコントローラーのエポックを解放 |
| `isLeader()` | このノードが確定済みの新鮮なリースを保持しているかどうか |

すべての読み取りには viewer / operator / admin またはコントロールプレーンサービス ID が必要です。step-down には管理者権限が必要です。以前の匿名投票およびハートビートメソッドは削除されました。リースの観測はリモート作用に対するフェンスではありません。[クラスター協調](./cluster.md)を参照してください。

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

分散トレースの取り込みとクエリ。

| メソッド | 効果 |
| ------ | ------ |
| `ingestSpan(span)` | 単一のスパンをプッシュ |
| `ingestBatch({spans})` | 複数のスパンをプッシュ |
| `getTrace({traceId})` | 1つのトレースを取得 |
| `queryTraces(filter)` | サービス / 操作 / 所要時間 / タグ / 時間範囲でフィルタリング |
| `getServiceMap()` | 導出されたサービス呼び出しトポロジ |

## 認証ロールのまとめ {#auth-role-recap}

| ロール | メンバー | 主な機能 |
| ----------- | ---------------------------------- | ------------------ |
| `viewer` | `viewer`, `operator`, `admin` | 読み取り専用の参照 |
| `operator` | `operator`, `admin` | ライフサイクルおよびスケーリング |
| `admin` | `admin` のみ | 任意の実行、自動化、SSH、シャットダウン、シークレット、ロール変更 |
| anonymous | ソケットアクセス権を持つすべてのユーザー | `ping` および公開のサインイン／セッションエンドポイント |

同じサービス上のメソッドでもロールが異なる場合があります：
- `OmnitronAuth.signIn` は匿名（anonymous）ですが、`OmnitronAuth.getActiveSessions` は認証済みの呼び出し元（`@Public({ auth: true })`）であれば誰でも利用でき、管理者限定ではなく呼び出し元自身の ID に対して動作します。
- `OmnitronProject.listProjects` は `viewer`、`OmnitronProject.startStack` は `operator`、`OmnitronProject.deleteStack` は `admin` です。

## コードからサービスへクエリする {#querying-a-service-from-your-code}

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

同じコードは、URL（`tcp://server:9700`）を切り替えることでリモートデーモンに対しても動作します。`@omnitron-dev/omnitron/dto/services` は、`isLostRpcAcknowledgement`（曖昧なトランスポート損失と確定済みの RPC 拒否を区別します）、`LONG_REQUEST_TIMEOUT`、`FIRST_WRITE_PHYSICAL_TIMEOUT_MS`、`readSystemSnapshot`、`runtimeRoleVersions`、`defaultProjectStarterNeeds`、`isProjectStarterNeeds`、`projectStarterOptions` などの共有コントロールプレーンヘルパーもエクスポートしています。

### リクエスト専用ブートストラップ宣言 — `defineRequestOnly` {#define-request-only}

封印されたブートストラップアーティファクトが、明示的な検証まで副作用のあるバックグラウンドタスクを保留しつつ、シフトされたポートオフセットでリクエストを受け付ける必要がある場合は、`@omnitron-dev/omnitron` の `defineRequestOnly(input, spec)`（`RequestOnlyDefinition`、`RequestOnlySpec`）でその定義をエクスポートします。これにより、リスナーポートや公開トポロジを持たないバックグラウンド専用モジュールが除外され、`spec.portOffset` が適用され、ライフサイクルフックが封印されるため、メタデータリーダーや通常のプロセス所有者が意図せず保留中のワーカーを起動することを防ぎます。

## アンチパターン {#anti-patterns}

- **RBAC なしでパブリック TCP プレーン越しに変更メソッドを呼び出すこと。** operator レベルのメソッドはアプリの状態を変更するため、適切な認証の背後でのみ公開してください。
- **RPC 上での長時間実行呼び出し。** 一部のメソッド（デプロイ、バックアップ復元）は数分かかる場合があるため、長時間保持される RPC ではなく fire-and-forget パターン（実行を開始し、ステータスをポーリングする）を優先してください。
- **未認証のテレメトリをデーモンに送信すること。** マネージドワーカーはレプリケーションエントリをアウトボックスに保持します。登録済みノードとその永続化レシートを通じて配信を監視してください。
- **`OmnitronSync` をパブリック API として扱うこと。** これはデーモン間の内部配線です。形状はリリース間で予告なく変更される場合があります。

## リリースおよび監査サービス {#release-and-audit-services}

`OmnitronRelease` は `preflight`、`list`、`get`、`getLog`、`builds`、`getBuild`、`previewTests`、`build`、`stopBuild`、`prune`、`attest`、`attestOnNode`、および `deployments` を提供します。オペレーターはビルドを開始する前に `previewTests` を使用して、指定したプロジェクトリビジョンにおけるテスト選択内容を確認できます。`prune`（admin 専用）はオプションの `project` スコープを受け取り、監査履歴と併せてアクティブなスタック選択（`selectedRelease`、`launchConfirmation`、`deploymentOperation.release`/`rollbackRelease`、およびワーカーやコンシューマーの証跡）を保護し、レガシーな `apply: true` を拒否し、アーティファクトを削除する前にそのプレビューが返す64文字の16進数 `review` ダイジェストを要求します。コントローラーのデフォルトのプライベートリリースストアでは（`OMNITRON_RELEASES_DIR` が未設定で、実行中またはキュー待ちのビルドがない場合）、確定済みのアプリケーションデプロイによっても、ロールバック対象、`statics/` ゲートウェイパス、マニフェスト ID、および準備ログを保持しつつ、未参照の古いアプリケーションアーカイブが自動的に廃止されます（`release.retention.archived` または `release.retention.deferred` 監査エントリを記録）。ビルド実行およびアーティファクトの状態は、デプロイ履歴とは分離されています。ワークフローについては[リリースと検証](./releases.md)を参照してください。

`OmnitronAudit` は `available` と `list` を公開しており、どちらも管理者限定です。空の結果を「操作が一切行われなかった証拠」と解釈する前に、利用可能性を確認してください。監査証跡には、誰がコントロールプレーンの変更を要求したかとその結果が記録されます。

## Console 管理および SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`、`listUsers`、`createUser`、`setRole`、`revokeSessions`。トランザクション、監査、および失効については [Console アクセス](./access.md)を参照してください。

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
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + アクティブな人間セッション / 信頼されたローカル CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | 認証済みのメッシュサービス ID |

`OmnitronFiles` はマスター専用の管理者 API です：`roots`、`archiveFormats`、`list`、`stat`、`readText`、`readChunk`、`saveText`、`mkdir`、`rename`、`trash`、`trashList`、`restore`、`beginUpload`、`uploadChunk`、`uploadStatus`、`finishUpload`、`acknowledgeUpload`、`abortUpload`、`copy`、`transfers`、`stackNodeTransfers`、`controlTransfer`。各呼び出しでは人間の権限が再検証され、変更およびコンテンツの読み取りには監査インテントが必要です。

`OmnitronFileNode.invoke` は各ノード上で実行され、認証済みのコントロールプレーンサービスピアに対してのみ v1 型付きファイルプロトコルを受け付けます。OS アクセス、プライベートステージング、および永続的な書き込みレシートを実装しています。ブラウザーやアプリケーションの RPC プロキシではありません。[ファイルワークスペース](./files.md)を参照してください。


`OmnitronProject` の受信側 stop、resume、routing、および handoff 操作は、認証済みのマシン認証情報のみを受け付けます。`stopStack` および `resumeInstalledStack` はオペレーターに代わってこれらを調整します。ノードは効果を適用する前に所有権とアドミッションを検証します。その永続的なレシートは、トランスポート中断後にコントローラーから利用可能です。

`OmnitronProject` はまた、6つのメソッド（`planPreservedMigration`、`preservedMigrationEnrollment`、`reviewPreservedMigration`、`applyPreservedMigration`、`preservedMigrationStatus`、`receivePreservedMigration`）を通じてレビュー済みの追加的 PostgreSQL マイグレーションを調整し、ライターフェンシングと永続的な結果保存を受信側の独立したローカル Unix ソケットサービス `OmnitronPreservedDataOwner`（`@omnitron-dev/omnitron/recovery-review` の `serveMigrationDataOwner`）に委譲します。さらに `OmnitronFlows` は、`OmnitronAlerts.markNotificationsRead` と並んで `markNotificationsRead`（および `notifications` 上の `inboxFor`）を公開し、Netron 経由でプライベート受信トレイの既読レシートを同期します（`daemon.inbox_changed`）。`OmnitronInfra` 上のコンテナ変更操作は `ManagedContainerTarget`（`expectedContainerId`）を受け取るため、古いアクションが再作成されたコンテナに作用することはありません。[レビュー済みの追加的 PostgreSQL マイグレーション](./migrations.md#reviewed-additive-postgres-migrations)を参照してください。

## 関連項目 {#see-also}

- [Daemon](./daemon.md) — `OmnitronDaemon` サービスと認証モデル
- [アーキテクチャ](./architecture.md) — これらのサービスが配置される場所
- [CLI](./cli.md) — ほとんどのコマンドはここの1つのメソッドに直接対応しています
- [Console](./console.md) — Web アプリも同じサービスを使用します
