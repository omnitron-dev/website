---
sidebar_position: 6
id: "ja/omnitron/services-reference"
slug: "/ja/docs/omnitron/services-reference"
title: "サービスリファレンス"
description: "デーモンが公開するすべての RPC サービス（名前、メソッド、ロール）。"
locale: "ja"
canonicalId: "omnitron/services-reference"
canonicalSha256: "bca68d059464b655"
---

# サービスリファレンス {#services-reference}

以下の[インデックス済みソース](../reference/api-index.mdx)で、サービス ID とパブリックメソッド数を確認できます。クライアントが呼び出せるメソッドは、ロール、トランスポート制限、および有効化されているモジュールによって決まります。フロー転送のレビューでは、ローカル管理者と登録済みピアで異なるサービスを使用します。[デーモン認証](./daemon.md#auth-flow)

Web サイトリポジトリのルートからこのページを再確認するには、サンプルパスを別途取得した Omni ソースのチェックアウト先に置き換えて実行します。

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

このチェックでは、デーモンおよびインポートされた Titan ヘルスサービスから各サービスクラスとその独自の `@Public` メソッドを読み取り、表と比較します。[ソースのチェックアウト手順](../community/contributing.md#work-on-the-documentation)をご参照ください。

## クイックインデックス {#quick-index}

| ファイル | サービス ID (Netron) | メソッド数 | ロールゲート（標準） |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | コントロールプレーン読み取り（ステータス）、ローカル Unix 管理者（制御アドレスおよび Console 公開） |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | `viewer`（実効権限）+ `admin`（アカウント） |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | `admin` + ライブ人間セッション / 信頼済みローカル CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | `viewer`（読み取り + 自身の既読レシート）+ `operator`（変更） |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | `admin` |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | 混在（`allowAnonymous` が 5 つ、認証必須が 2 つ） |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | `viewer`（読み取り）+ `admin`（変更） |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | `viewer`（履歴）+ `operator`（デプロイ / ロールバック） |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | `viewer` |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | `viewer`（購読、購読解除、統計） |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | `viewer` 読み取り、`operator` インベントリおよび配置保留（`drainNode`/`resumeNode`）、`admin` オフラインリリース |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | オペレーターはグラフのプレビューとルーム提案の送信を実行。管理者は有効化、配信、既読レシートを管理。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | 管理者が準備、招待、失効、配信、および受信側コントローラーのレシート確認を実行。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | ピアのプローブおよびレシートに対する登録済みサービス ID と転送許可。 |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | `viewer` |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 27 | `viewer` インベントリおよびストレージ監視、`operator` コンテナー制御、コントロールプレーンのストレージ許可、制限付きホストおよびゲートウェイ操作 |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | `admin` |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | ログクエリと統計は `viewer`、`readLocalLaunchLogs` は `service_role` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 49 | `viewer` インベントリ、`operator` バンドル操作、`admin` 修復、訓練、システム遷移 |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | 各操作は登録済み ID、署名、またはセレモニー固有の証明を検証します。[オーナー復旧](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | `admin` + ライブ人間セッション / 信頼済みローカル CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | `viewer` 読み取りとレビュー、`operator` 開始 / 停止、`admin` 登録管理・ローカルゲートウェイ再読み込み・準備済みリリースマイグレーション・レビュー済み追加 PostgreSQL マイグレーションおよびマシン認証情報受信プロトコル |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | `viewer` インベントリ、`operator` テストプレビュー・ログ・ビルド・アテステーション、`admin` プルーニングとオーバーライド |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | プライベートローカル Unix ソケット経由のインスタンス管理者。 |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | オペレーターのルーム操作、ターンスコープのツール、およびローカル接続されたアダプター。 |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | `admin` |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | コントロールプレーン読み取り、制限付き修復、およびマシン専用の訓練操作 |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | `viewer` |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`。[ `previewReset`、`resetHistory`、`resetReceipt` ](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | `viewer`（読み取り）、`operator`/`admin`（取り込み） |

クラスター参加機能は、コントローラー、ワーカー、およびスタンドアロンデーモンで公開されています。

| ファイル | サービス ID (Netron) | メソッド数 | ロールゲート |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | 認証済み読み取りおよび管理者ステップダウン |

加えて、コアのスーパーバイザーがあります。

| ファイル | サービス ID | メソッド数 | ロールゲート |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | 混在 — [デーモン](./daemon.md#rpc-surface--omnitrondaemon-service)を参照 |

デーモンはロールで保護されたメトリクスファサードを公開し、Titan ヘルスサービスをインポートします。

| ファイル | サービス ID | メソッド数 | ロールゲート |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | `viewer`/コントロールプレーン読み取り（`getStorageStatus` を含む）、`operator`/コントロールプレーン `flush`、`admin` `cleanup` および `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | パブリックな `live` および `ready`、詳細な 5 メソッドにはコントロールプレーン読み取りアクセスが必要 |

`OmnitronMetrics` はすべてのメソッドで認可が必要です。特定のデーモンが未認証接続に対してどの診断メソッドを公開しているかを確認するには、`omnitron doctor` を使用してください。観測された公開範囲は `auth.anonymous-surface` として報告されます。

## 命名規則 {#naming-convention}

ほとんどのサービス ID は、バージョンサフィックスのない `Omnitron<Subsystem>` のパスカルケース形式を使用します。`Health@1.0.0` は例外であり、名称が変更されることはありません。この ID は `@omnitron-dev/titan-health` をインポートするすべてのアプリケーション向けに宣言された Netron 独自のバージョン付き形式であるため、Omnitron 側で変更できるものではありません。クエリ時はサフィックスを含めて指定してください。

## `availableServices` に含まれる一覧 {#what-availableservices-lists}

`query_interface` が失敗すると、デーモンは自身が保持している ID の一覧をログに出力します。その一覧はこのページの**スーパーセット**です。管理対象のアプリケーションも独自のサービスを同じ Netron レジストリに登録するためです。アプリケーションはデーモン自身のサービスと並んで `TransformWorker` を登録できます。その一覧に名前があることはデーモンサービスである証拠にはならず、このページに記載がないことも欠落の証拠にはなりません。

Netron の標準インターフェース機構を通じてサービスをクエリします。

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI と Web アプリは内部でまさにこの処理を行っています。型付きクライアントインターフェースは `@omnitron-dev/omnitron/dto/services` サブパスから公開されています（`IDaemonService`、`IProjectRpcService`、`IOmnitronAuthService`、`IOmnitronLogsService`、`IInfraService`）。その他のサービスは `queryInterface(serviceId)` を介して型なしでクエリできます。

## サービス別の概要 {#per-service-summary}

各サブセクションには直接呼び出せるメソッドの一覧を記載しています。完全なパラメーター型および戻り値型については、`src/services/<name>.rpc-service.ts` と、それがインポートする `src/shared/dto/` の型をご参照ください。

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

オペレーターが定義したしきい値（メトリクスが値を超過、アプリが N 回クラッシュなど）に対するアラートルールおよび配信を扱います。

| メソッド | 動作 |
| ------ | ------ |
| `getRules()` | すべてのアラートルールを取得 |
| `createRule(...)` | 新しいルールを定義 |
| `updateRule({id, expectedRevision?, ...})` | ルールをパッチ更新（オプションの `expectedRevision` で同時編集をガード） |
| `deleteRule({id, expectedRevision?})` | ルールを削除（オプションの `expectedRevision` 付き `AlertRuleTarget`） |
| `getEvents({ruleId?, status?, limit?})` | 発報されたアラートイベントを取得 |
| `acknowledgeAlert({alertId, acknowledgedBy})` | 確認済みとしてマーク |
| `getActiveAlerts({limit?, inboxFor?})` | 現在発報中で未解決のアラートを取得（ユーザーごとの既読状態を投影するには `inboxFor` を渡す） |
| `markNotificationsRead({inboxFor, ids})` | ユーザーごとのアラート受信トレイの既読レシートを永続化（`viewer` 以上） |
| `getSummary()` | 集計カウント（open / acknowledged / resolved）を取得 |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

ユーザー認証、セッション管理、JWT 発行を扱います。

| メソッド | 動作 |
| ------ | ------ |
| `signIn(credentials)` | セッションを開始し、JWT とセッション ID を返す |
| `validateToken({token})` | JWT を検証し、クレームを返す |
| `validateSession({sessionId})` | セッション ID を検証 |
| `refreshSession({sessionId})` | セッションの有効期限を更新 |
| `signOut({sessionId})` | セッションを破棄 |
| `getActiveSessions()` | 呼び出し元自身のアクティブなセッション一覧を取得 |
| `changePassword({oldPassword, newPassword})` | セルフサービスのパスワード変更 |

`signIn`、`validateToken`、`validateSession`、`refreshSession`、および `signOut` はすべて `allowAnonymous` です（セッション ID / トークン自体が認証情報となります）。`getActiveSessions` と `changePassword` は `@Public({ auth: true })` であり、任意の認証済み呼び出し元が自身の ID に対して操作します（管理者制限はありません）。

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

データベースのバックアップ、リストア、スケジューリングを扱います。

| メソッド | 動作 |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | 1 つのデータベースの単発バックアップを実行 |
| `createArtifactBackup({project, stack, kind, bucket?})` | 1 つのスタックの `storage-objects`（明示的なバケット）または `tor-keys` を取得 |
| `createAllBackups(...)` | 登録済みのすべてのデータベースをバックアップ |
| `createFullBackup(...)` | データベース以外の状態を含むフルバックアップを実行 |
| `listBackups({database?})` | 利用可能なバックアップを一覧表示 |
| `restoreBackup({backupId, operationId?})` | バックアップからリストア |
| `deleteBackup({backupId})` | バックアップファイルを削除 |
| `setSchedule({database, cron})` | 定期バックアップを設定 |
| `getSchedule({database})` | 現在のスケジュールを読み取り |
| `listSchedules()` | 設定済みのすべてのスケジュールを取得 |
| `getBackupStatus()` | 有効なデータベース転送バジェット、スケジュール結果、次回実行、およびスタックカバレッジを取得 |
| `removeSchedule({database})` | スケジュールを削除 |
| `listOperations()` | レビュー済みの不明なバックアップを含む、保留中のバックアップおよびリストアのレシートを一覧表示 |
| `getOperation({id})` | 保持された操作レシートを読み取り、存在しない場合は `null` を返す |
| `cancelOperation({id, revision})` | レビュー済みの正確な操作リビジョンのキャンセルを要求 |
| `reconcileOperation({id, revision})` | バックエンドの所有権が失われた後に保持された実行証跡を検査（効果の再実行は行わない） |
| `acknowledgeUnknownBackup({id, revision, reason})` | 不明な結果とリストア制限を保持したまま新しいバックアップを許可する管理者の決定を記録（0.4.13 から利用可能） |

`omnitron backup` コマンドから駆動されます。読み取り操作（`listBackups`、`getSchedule`、`listSchedules`、`getBackupStatus`、`listOperations`、`getOperation`）は `viewer` ロールが必要であり、すべての変更操作には `admin` ロールが必要です。

操作 ID は 1 回の試行を識別します。同じ ID を再利用しても、バックアップやリストアは再実行されません。キャンセルまたはリコンシリエーションの前には最新のレシートを読み取ってください。リビジョンが変更されている場合は拒否されます。完了が未確認の間、キャンセルは `cancelling` または `unknown` を返すことがあり、リストアによってすでに適用されたデータベース書き込みを取り消すことはありません。リコンシリエーションは記録された実行リソースを観測するものであり、プロセスの欠落から成功を推測したり、未確認の操作を再実行したりすることはできません。管理者レビューでは認証済みアクターと正確なリビジョンが記録されますが、アーカイブの証明や実行プロセスの停止は行いません。オンライン / オフラインの許可条件および互換ランタイム要件については、[不明なバックアップのレビュー](./cli.md#backup-unknown-review)をご参照ください。

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

レガシーのアプリ単位の操作レコードへの互換アクセスです。

| メソッド | 効果 |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | 拒否されます。リリース／スタックのデプロイワークフローを使用してください |
| `rollback({app, deployedBy?})` | 変更を行う前に拒否されます。スタックワークフローから前回のリリースを選択してください |
| `getHistory({app?, limit?})` | 保持されているレガシー操作レコードです。ラベルはアーティファクトの証跡ではありません |
| `listDeployableApps()` | 空のリストを返します。アプリ単位のアーティファクトエグゼキューターはインストールされていません |

過去の戦略ラベルは記録されたリクエストとして保持されているだけであり、実装されたロールアウトの証跡ではありません。

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Docker および SSH 上の Omnitron 管理対象ターゲットを検出します。

| メソッド | 効果 |
| ------ | ------ |
| `discoverContainers()` | ローカル Docker をスキャンします |
| `discoverNodes({hosts})` | 指定されたホストを SSH スキャンします |
| `scanAll()` | 統合スキャンを実行します |

`omnitron discover` で使用されます。

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Netron 上のプロセス間イベントバスです。Web アプリはリアルタイムの UI 更新のためにここをサブスクライブします。

| メソッド | 効果 |
| ------ | ------ |
| `subscribe({channels, ...})` | サブスクライバーを登録し、`subscriberId` を返します |
| `unsubscribe()` | 呼び出し元の接続が所有するサブスクリプションを解除します |
| `getStats()` | サブスクライバー数を取得します |

3 つのメソッドすべてで viewer が許可されます。イベントのパブリッシュはデーモン内部で行われます。

型付きのチャネル定数とイベントペイロードは `@omnitron-dev/omnitron/dto/events` からエクスポートされています（`APP_EVENTS`、`INFRA_EVENTS`、`ALERT_EVENTS`、`METRICS_EVENTS`、`PROJECT_EVENTS`、`STACK_EVENTS`、`NODE_EVENTS`、`DAEMON_EVENTS` — `DAEMON_EVENTS.INBOX_CHANGED` = `'daemon.inbox_changed'` を含む — `ALL_EVENT_CHANNELS`、`DAEMON_EVENT_TASK` = `'omnitron:event'`、および `DaemonEvent<T>` 型と `EventChannel` 型）。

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
| `listNodes()` | 登録済みの全ノードを取得します |
| `getNode({nodeId})` | 指定した 1 台のノードを検査します |
| `getSummary()` | 全体のヘルス状態と件数のサマリーを取得します |
| `registerNode(registration)` | フリートにノードを追加します |
| `removeNode({nodeId})` | ノードを削除します |
| `setRole({nodeId, role})` | ノードを昇格／降格します |
| `drainNode({nodeId})` | エンドポイントの配置保留（`{ success, drainRevision }`）を設定します。実行中のプロセスは稼働し続けます |
| `resumeNode({nodeId, drainRevision})` | ノードに最新のハートビート（`<= 30s`）があり、`drainRevision` が一致する場合に配置保留を解除します（`operator`） |
| `releaseOfflineNode({nodeId, drainRevision})` | オフラインノードの配置保留を解除し、オフラインとしてマークします（`admin`） |

読み取り（`listNodes`、`getNode`、`getSummary`）は `viewer` でゲートされ、インベントリ更新と配置保留（`registerNode`、`removeNode`、`setRole`、`drainNode`、`resumeNode`）は `operator` でゲートされます。`releaseOfflineNode` には `admin` が必要です。スケジューラーは自身の登録情報に対してローカルの生存状況（liveness）を記録します。

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

アクティブなヘルスプローブです。オンデマンドで HTTP / TCP / DB チェックを実行します。

| メソッド | 効果 |
| ------ | ------ |
| `checkApp({appName, port?})` | 1 つのアプリをプローブします |
| `checkApps()` | すべてのアプリをプローブします |
| `checkInfrastructure()` | Postgres / Redis などをプローブします |
| `checkAll()` | プラットフォーム全体のヘルスレポートを取得します |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

プロビジョニング済みインフラストラクチャのインベントリ、コンテナ制御、およびホスト所有のイングレスを扱います。

| メソッド | 効果 |
| ------ | ------ |
| `getState()` | 完全なインフラストラクチャ状態（コンテナ、環境変数、ネットワーク）を取得します |
| `listContainers()` | 管理対象の全コンテナを一覧表示します |
| `getConnectionInfo({service})` | 論理サービスに対して解決されたホスト／ポート／認証情報を取得します |
| `getContainerLogs({container, tail?})` | 1 つのコンテナのログ末尾を取得します |
| `startContainer({container, expectedContainerId?})` | 管理対象コンテナを起動します（`ManagedContainerTarget`） |
| `stopContainer({container, expectedContainerId?})` | 管理対象コンテナを停止します（`ManagedContainerTarget`） |
| `removeContainer({container, expectedContainerId?})` | 管理対象コンテナを削除します（`ManagedContainerTarget`） |
| `reviewStack` | 既存のスタックインフラストラクチャをリコンサイルせずに保持可否を検査します |
| `provisionStack` / `inspectHostServices` | 実行ホスト上のインフラストラクチャをリコンサイルまたは検査します |
| `observeHostStartup` | コマンドライン、ログ、認証情報を読み取ることなく、選択したホストユニットをポーリングします |
| `selectGatewayModule` | 受信側停止下で、保持されたゲートウェイ上のレビュー済み Lua モジュールを検証して選択します |
| `configureHostIngress` / `getHostIngress` | イングレスの所有権を構成する、または構成済み／観測済みの状態を読み取ります |
| `checkHostIngress` / `validateHostIngress` | 提案された変更を検査し、公開入力を検証します |
| `applyHostIngress` / `removeHostIngress` | 世代チェック付きで所有者のイングレスを公開または削除します |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | 期待される世代を使用して、所有者を復元するか、テイクオーバーをロールバックします |
| `recoverHostIngress` | 中断されたイングレス公開を復旧します |
| `observeStorage` / `storageActivity` | ローカルストレージの余裕容量、マウント制限、およびアクティブ／一時停止中のストレージバッチ予約を読み取ります（`CONTROL_PLANE_READ_ROLES`） |
| `storageStatus` / `reserveStorage` / `submitStorage` / `settleStorage` | 制限付きコントローラーストレージバッチチケットを検査、予約、送信、および決済します（`CONTROL_PLANE_ROLES`） |

viewer はインベントリとログを読み取ることができます。コンテナの起動、停止、削除には operator または administrator が必要です。接続詳細、プロビジョニング、ホスト検査、ゲートウェイ選択は operator、administrator、および認証済みマシンに許可されます。イングレス構成、テイクオーバーのロールバック、および復旧には `admin` または `service_role` が必要です。サービス認証情報は、その認証情報を許可しているメソッドのみを付与します。

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Kubernetes 連携です。

| メソッド | 効果 |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Pod を一覧表示します |
| `getPod({name, namespace?})` | 1 つの Pod を取得します |
| `deletePod({name, namespace?})` | Pod を削除します |
| `getPodLogs({name, namespace?, tail?})` | ログ末尾を取得します |
| `listDeployments({namespace?})` | Deployment を一覧表示します |
| `scaleDeployment({name, replicas, namespace?})` | スケールします |
| `restartDeployment({name, namespace?})` | ローリング再起動を実行します |
| `listServices({namespace?})` | Service を一覧表示します |
| `execInPod({pod, command, namespace?})` | Pod 内でコマンドを実行します |

`omnitron k8s ...` から実行されます。すべてのメソッドで `admin` が必要です。

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

ログのクエリおよびストリーミングを行います。

| メソッド | 効果 |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | ログをフィルタリングします |
| `getLogStats()` | アプリごとのログサイズとローテーション統計を取得します |
| `getIngestionStats()` | 取り込み数／ドロップ数の合計とバッファー深度を取得します |
| `streamLogs({app?, level?, search?, tail?, since?})` | 末尾 `tail` 件のエントリを古い順に取得します（デフォルト 100） |
| `readLocalLaunchLogs({app, ...})` | ローカルの stdout/stderr 起動ログファイルを読み取ります（`service_role`） |

`omnitron logs` は `queryLogs` または `streamLogs` を呼び出します。全文フィルターは `grep` ではなく `search` である点、および `streamLogs` はポーリングであり、現在時刻までの 1 ページを返すだけでサブスクリプションを開いたまま保持しない点に注意してください。

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

登録済みマシンの確認、ヘルス履歴の検査、またはソフトウェアの管理を行うには `OmnitronNodes` を使用します。操作の順序については、[Linux 配信と復旧](./cluster.md#linux-system-delivery)を参照してください。

| メソッドカテゴリ | メソッド |
| --------------- | ------- |
| インベントリ | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| チェック | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| 履歴 | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| その他 | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| リモートデーモン | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| メッシュとテレメトリー | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| 履歴修復（admin） | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| バンドル操作 | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [アラート配信ドリル](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| パッシブステージ復旧 | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| システム配信とアクティベーション | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `transitionSystemPair`（`prepare`/`apply`/`recover`/`observe-prepare`/`observe`） |
| アップグレード | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| マネージドバックエンドロールアウト | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Web アプリが緑／黄／赤の稼働率バーを描画するために使用するアップタイムバー機構が含まれます。

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Console、CLI、およびローカル MCP で共有される Xec とシェルの自動化サービスです。Omnitron 0.4.13 以降、`prepareRun`、`startRun`、`resumeRun`、`reconcileRun`、および呼び出し元が生成する安定した実行 ID は、1 つの永続的な実行コントラクトを共有します。すべてのメソッドで `admin` が必要であり、人間のセッションはサービス境界で再検証されます。変更操作は有効になる前に監査インテントを記録する必要があります。

| メソッド | 効果 |
| ------ | ------ |
| `createPipeline(definition)` | パイプラインを定義します |
| `updatePipeline({id, definition, expectedRevision})` | ID と実行履歴を保持したまま、レビュー済みの定義を条件付きで置換します |
| `getPipeline({id})` | 1 つのパイプライン、そのリビジョン、および条件付き更新の可否を読み取ります |
| `listPipelines()` | 登録済みの全定義を一覧表示します |
| `listWorkspace({project, stack?, limit?})` | 選択したワークスペースの定義と過去の実行サマリーを返します。定義は現在のターゲットを使用し、実行は受け入れ時に記録されたターゲットを使用します。 |
| `deletePipeline({id})` | パイプラインを削除します |
| `prepareRun({runId, id, expectedRevision, params?})` | 実行せずに安定したリクエストを永続化します |
| `startRun({runId, expectedDigest, params?})` | レビュー済みのリクエストを 1 回限り取得して開始するか、既存のレシートを復旧します |
| `resumeRun({runId, expectedDigest, params?})` | 完了済みの作業を保持し、不確実な作用をブロックしたうえで、レビュー済みのチェックポイントを続行します |
| `reconcileRun({runId})` | ディスパッチを行わずにリモート起動レシートを検査し、ターゲットの収束または不明な結果を保持します |
| `executePipeline({runId, id, expectedRevision, params?})` | 同じ安定した実行 ID コントラクトを通じて準備と開始を行います |
| `cancelRun({runId})` | キャンセルを要求し、所有されている実行の終了を待機します |
| `getRunStatus({runId})` | 制限付きのステップ単位出力と診断情報を含む 1 つの実行を取得します |
| `listRuns({pipelineId?, limit?})` | 制限付きの履歴サマリーを取得します（ステップ出力とパラメーターは除外されます） |
| `inspectPhysicalRestore({project, stack, ...})` | 物理 PostgreSQL リストアのリハーサルと記録された証跡を検査します |

実行制限、リビジョンレビュー、キャンセル、および障害復旧については、[Xec 自動化](./automation.md)を参照してください。`kind: "release"` ステップは `PipelineReleaseTarget`（登録済みプロジェクト、スタック、アプリ、プロデューサーアーティファクト識別子、およびパッケージ相対のコンパイル済みエントリー）を保持します。検証済みの常駐オーナーが実行ファイルを提供します。試行ごとの `PipelineReleaseExecution` レコードは、観測されたインストールおよびオーナーの証跡を保存済みの定義とは別に保持します。[固定リリースステップ](./automation.md#execute-a-pinned-release)を参照してください。子プロセスは、信頼できないエージェントコードのためのサンドボックスではありません。

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` は管理者専用です。制限付きの子プロセス内でブートストラップ宣言を取得し、最後に成功したスナップショットを永続化します。`refreshed` とアプリケーションごとの `failures` を返し、失敗時には以前のメタデータを保持します。閲覧者向けの `getTopology` および `getTopologyWorkspace` は、ブートストラップコードをインポートせずに宣言ソース、取得時刻、およびカバレッジ警告を報告します。[宣言カバレッジ](./topology.md#declaration-coverage)を参照してください。

`inspectInstalledArtifacts({ project, stack })` は明示的な閲覧者操作です。保持されているアーカイブのハッシュおよびバイト数をリリースカタログと比較し、変更されたインストール済みエントリポイントやフレームワークのビルドメタデータを報告します。起動レシートは一切作成しません。対応するノード側メソッド `OmnitronDaemon.inspectInstalledArtifacts({ names })` は、正規の所有者インベントリキーを受け取り、人間の閲覧者に加えて認証済みのクラスターサービス ID によるアクセスを許可します。いずれも読み取り専用かつ処理範囲が限定されており、ステータスポーリングには含まれません。[リリース証跡](./releases.md#understand-what-is-built-and-what-is-running)を参照してください。

`diagnoseStack({ project, stack })` は閲覧者操作です。プロビジョニングやアプリケーションのブートストラップのインポートを行わずに、タイムスタンプ付きの前提条件チェック、予定されている変更、および未検証の明示的なカバレッジを返します。インポートされた設定名は Start と同じランタイムスコープに解決され、レポートには公開されているプロジェクト名とスタック名が保持されます。同時に実行された複数の読み取り要求は、実行中の検査を共有します。[起動前の準備状態](./console.md#stacks)を参照してください。

プロジェクトおよびスタックのレジストリは、リリースチェック、アカウント操作、インフラストラクチャの所有権、およびノードごとのライフサイクルレシートを公開します。

| メソッドカテゴリ | メソッド |
| ---------------- | -------- |
| プロジェクト | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| プロジェクトアプリとトポロジー | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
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
| マイグレーションとリカバリ | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| デプロイ | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` と `migrateRelease`（管理者専用）は、保持されている PostgreSQL バインディングに対して、プログラムごとの台帳を用いて準備済みのローカルリリースマイグレーションをレビューおよび実行します（`reviewStackMigrations`、`migrateStack`、`getStackMigration` では拒否されます）。`dispatchReviewedRelease`（管理者専用）は、再開可能なリリースディスパッチのために使い捨てのコントローラー試行カウンターをバインドします。また、`checkRelease` と `deployReviewedRelease` は、`infrastructure: 'preserve'` の下で `applicationChange`（`{ add }` または `{ returnOf }`）を受け付けます。

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })` は管理者専用です。`review` を指定しない場合、マウントされたチェックアウトおよび保持されているコンテナに対して、異なる 2 つの 40 文字の Git コミット間における単一の `lua/*.lua` 変更に対するローカルワーキングツリーのゲートウェイリロードをプレビューします（`operation: 'reload'` または `'adopt'`）。無効化されたローカルスタック上の、現在完了している `--keep-infrastructure` 停止の小文字 v4 UUID である `retainedStop` を渡すと、アプリケーションを起動せずにコールドチェックアウトゲートウェイをレビューします（`savedStart: null`、`launch: 'separate-review-required'`）。返された 64 文字の SHA-256 `review` ダイジェストを渡すと、その正確な遷移が適用され、ローカルパス、ファイル内容、ワーカーの観測情報を記録することなく `project.infrastructure.reload-gateway`（指定されている場合は `retainedStop` を含む）が監査記録されます。

`reviewGatewayPreparation` と `retryPublishedApplications`（いずれも管理者専用）は、ダイレクトゲートウェイのアップロードが拒否された後のレビュー済みリカバリを調整します。`reviewGatewayPreparation` は、ホストリース下で、インストール済みの両方のアプリケーションツリー、ダイレクトセレクター、配信中ジェネレーション、および拒否証跡を検証し、`{ gatewayReview }` を返します。`gatewayReview` を `retryPublishedApplications` に渡すと、アプリケーションの再インストール、セレクターの変更、ゲートウェイのリロードを行わずに、静的ファイルのみの再試行を 1 回実行します。

`updateProject({ name, path })` は、プロジェクト名、登録履歴、有効なスタック設定、およびワークスペース名前空間を保持したまま、登録されている場所を変更します。ディレクトリのベース名は名前変更のリクエストにはなりません。プロジェクトを別のリリースディレクトリに移動する前に、実行中または起動中のスタックを停止してください。次回の起動時に、新しいパスから設定が再読み込みされます。パスが拒否された場合、登録内容は変更されません。更新にはイミュータブルなリリースディレクトリを使用してください。ミュータブルな `current` シンボリックリンクを使用すると、プロセス定義とインストール済みパッケージの識別情報が一致しなくなる可能性があります。

ロール: すべての読み取り操作（`listProjects`、`getProject`、`scanRequirements`、`getProjectApps`、`getTopology`、`getTopologyInventory`、`getTopologyWorkspace`、`listStacks`、`getStack`、`getStackStatus`、`diagnoseStack`、`reviewStackStop`）は `viewer` ロールが必要です。`startStack`、`stopStack`、`resumeInstalledStack` は `operator` ロール、プロジェクト CRUD（`addProject`、`updateProject`、`removeProject`）およびスタック CRUD（`createStack`、`deleteStack`）は `admin` ロールが必要です。ターゲットの変更操作（`saveTopologyDraft`、`planTopology`、`applyTopologyPlan`）にも `admin` ロールが必要です。これらは実行可能なデプロイ設定ではなく、ターゲットの意図を永続化します。[ワークスペース契約](./topology.md)を参照してください。

`reviewStackStop({ project, stack, keepInfrastructure? })` と `stopStack({ project, stack, review?, keepInfrastructure? })` は、同じ厳格な真偽値モードを共有します。省略または `false` の場合はアプリケーションの停止後にスタックのコンテナを削除し、`true` の場合はコンテナとその所有権を保持します。文字列、数値、`null` は無効です。このモードはレビューダイジェスト、ノードプラン、および署名付きクラスター許可証の一部であり、切り替えるとレビューは無効になります。確定された保持レシートには `keepInfrastructure: true`、`keptContainers`、および空の `removedContainers` リストが記録されます。公開される `stopOperation.keepInfrastructure` は、ページおよびバックエンドの再読み込みをまたいで選択されたモードを保持します。保持モードではリリース選択は維持されますが、完全停止と同様にアプリケーションの自動起動は無効になります。これにより管理者専用の実行パスが追加されたり、閲覧者に変更権限が付与されたりすることはありません。

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

暗号化されたシークレットの CRUD です。

| メソッド | 効果 |
| -------- | ---- |
| `get({key})` | 1 件を復号して読み取る |
| `set({key, value})` | 暗号化して保存する |
| `delete({key})` | 削除する |
| `list()` | キーを一覧表示する（値は非表示） |
| `generate({key, bytes?, encoding?})` | 平文を返さずにランダムなシークレットを生成して保存する |
| `copy({from, to})` | 平文を公開せずにシークレットを Vault キー間でコピーする |

常に `admin` ロールによる制限が適用されます。

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

デーモン間の状態同期です（クラスターモードで使用されるサービス間通信）。

| メソッド | 効果 |
| -------- | ---- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | 保留中の同期データを取得する |
| `issueAlertDrill()` | 認証済みコントローラー向けに、ワーカー上でマーク付きのテストインシデントをキューに入れる |
| `inspectAlertDrill(ticket)` | 元のチケットに対するワーカー側の証跡を読み取る。どちらの訓練メソッドも `service_role` が必要です。 |
| `ackDrained({ids})` | 呼び出し元が永続的に受信した内容を確認応答する |
| `getSyncStatus()` | 現在の同期状態 |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | 保持されている過去のメトリクスを制限付きページで読み取る（管理者またはサービス ID） |
| `acknowledgeReconciliation({proofs})` | ペイロードにバインドされたデータベース証明と照合して、保持されている証跡を確定する（サービス ID 専用） |

`drainBuffer` と `readUnverifiedMetrics` は、管理者および認証済みマシンを受け付けます。取り出されたバッチの確認応答や過去の証跡の確定を実行できるのは `service_role` のみです。管理者は、コントローラー上の `OmnitronNodes.reconcileNodeMetrics` を通じてレコードの検査と修復を行います。デフォルトは検査です。修復する場合は `restore: true` を渡します。コントローラーは各バッチを認証済みノード接続にバインドします。すべての Console 読み取りロールおよび認証済みマシンが `getSyncStatus` を呼び出すことができます。

本番環境のレプリケーションでは、マスターの認証済みメッシュ接続を使用して各スレーブから `drainBuffer` バッチを取得します。マスターはバッチを取り込んでから `ackDrained` を呼び出します。保留中のエントリは、確認応答されるまで再試行可能な状態で維持されます。拒否されたエントリは保留のままとなります。恒久的に破棄されたエントリはエラーとして記録され、明示的に確認応答されます。

レプリケーションを診断する際は、保留中のエントリ、最後の確認応答、ノードの到達可能性、およびメッシュログを確認してください。読み取り値が得られない場合は、バックログが空なのではなく不明な状態を示します。

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

ホストインベントリです。

| メソッド | 効果 |
| -------- | ---- |
| `getSnapshot({ fresh?, section? }?)` | ホストの CPU、メモリ、マウント、外部インターフェース、コンテナ、および実行中のデーモン。キャッシュされたスナップショットが古くなっている場合、最新の読み取りは 1 つの共有収集処理の完了を待機します。軽量な `DiskSnapshot` を取得するには `{ fresh: true, section: 'disks' }` を渡します。 |

Web アプリケーションは、これをホスト情報カードに使用します。

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| メソッド | ロール | 効果 |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | マスター上の認可されたリーダーおよびマシンピア向けのリレー統計 |
| `previewReset({ scope })` | `admin` | 対象テーブルのサイズをプレビューし（`TelemetryResetPreview`）、2分間有効な1回限りのレビュー UUID を発行 |
| `resetHistory({ scope, review })` | `admin` | バインドされたレビューを検証し、選択したテーブルをトランケートして、`telemetry.reset` 監査レシートを1つのトランザクションでコミット（`TelemetryResetResult`） |
| `resetReceipt({ scope, review })` | `admin` | 確認応答が失われた後に、コミット済みの `TelemetryResetResult`（または `null`）を参照 |

ワーカーは、ログおよびメトリクスのレプリケーションに認証済みの `OmnitronSync` プロトコルを使用します。コントローラーがコミット済みデータを確認応答します（[レプリケーションの証跡](./cluster.md)を参照）。

リセット操作には、監査ストレージが有効な PostgreSQL コントローラーが必要です（ワーカー/スレーブおよび SQLite のみのデーモンはこれらを拒否します）。各レビューは、呼び出し元の `userId`、`sessionId`、`scope`（`'metrics' | 'logs' | 'both'`）、およびデータベース/テーブルの識別子（`oid` と `pg_relation_filenode`）にバインドされ、120秒で期限切れとなり、データベース実行の開始前に消費されます。

共有 DTO およびランタイム型ガードは `@omnitron-dev/omnitron/dto/services` からエクスポートされています：`ITelemetryResetService`、`TelemetryResetScope`、`TelemetryResetKind`、`TelemetryResetPreview`、`TelemetryResetResult`、`telemetryResetKinds`、`isTelemetryResetScope`、`isTelemetryReview`、`isTelemetryResetPreview`、`isTelemetryResetResult`。[`omnitron telemetry reset`](./cli.md#telemetry-reset) および[テレメトリ履歴のリセット](./observability.md#resetting-telemetry-history)を参照してください。

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

コントローラー、ワーカー、およびスタンドアロンデーモンがそれぞれの参加状況を報告します。登録済みのコントローラーはさらに、自身の PostgreSQL リースを報告します。

| メソッド | 効果 |
| --- | --- |
| `getClusterState()` | 権限、理由、永続エポック、リースの鮮度、観測されたリーダー、およびピア数 |
| `stepDown()` | ローカルで降格し、このコントローラーのエポックを解放 |
| `isLeader()` | このノードが確定済みの有効なリースを保持しているかどうか |

すべての読み取りには viewer/operator/admin またはコントロールプレーンのサービス ID が必要です。ステップダウンには管理者権限が必要です。以前の匿名投票およびハートビートメソッドは削除されました。リースの観測はリモート効果に対するフェンスにはなりません。[クラスター協調](./cluster.md)を参照してください。

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

分散トレースの取り込みとクエリを行います。

| メソッド | 効果 |
| ------ | ------ |
| `ingestSpan(span)` | 単一のスパンを送信 |
| `ingestBatch({spans})` | 複数のスパンを一括送信 |
| `getTrace({traceId})` | 1つのトレースを取得 |
| `queryTraces(filter)` | サービス / オペレーション / 処理時間 / タグ / 時間範囲でフィルタリング |
| `getServiceMap()` | 導出されたサービス呼び出しトポロジー |

## 認証ロールのまとめ {#auth-role-recap}

| ロール | メンバー | 主な権限 |
| ----------- | ---------------------------------- | ------------------ |
| `viewer` | `viewer`, `operator`, `admin` | 読み取り専用の検査 |
| `operator` | `operator`, `admin` | ライフサイクルおよびスケーリング |
| `admin` | `admin` のみ | 任意のコマンド実行、自動化、SSH、シャットダウン、シークレット、ロール変更 |
| 匿名 | ソケットアクセス権を持つすべてのユーザー | `ping` およびパブリックなサインイン/セッションエンドポイント |

同じサービス内のメソッドでも、必要なロールは異なる場合があります：
- `OmnitronAuth.signIn` は匿名アクセス可能です。`OmnitronAuth.getActiveSessions` は認証済みの呼び出し元（`@Public({ auth: true })`）であれば誰でも実行でき、呼び出し元自身の ID に対して動作します（管理者限定ではありません）。
- `OmnitronProject.listProjects` は viewer、`OmnitronProject.startStack` は operator、`OmnitronProject.deleteStack` は admin が必要です。

## コードからサービスをクエリする {#querying-a-service-from-your-code}

```typescript
import { Netron } from '@omnitron-dev/titan/netron';
import { createNullLogger } from '@omnitron-dev/titan/module/logger';
import type {
  IProjectRpcService,
  IDaemonService,
} from '@omnitron-dev/omnitron/dto/services';

// `Netron` takes a logger — pass your application's, or
// `createNullLogger()` to discard Netron's own output. `create` also
// starts it, which `connect` requires.
const netron = await Netron.create(createNullLogger());
const peer   = await netron.connect('unix://~/.omnitron/daemon.sock');

const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();

// Services without a published interface are queried untyped:
const deploy = await peer.queryInterface('OmnitronDeploy');
const legacyOperations = await deploy.getHistory({ app: 'sample/test/api', limit: 20 });
```

URL（`tcp://server:9700`）を差し替えることで、同じコードがリモートデーモンに対しても動作します。`@omnitron-dev/omnitron/dto/services` はさらに、`isLostRpcAcknowledgement`（曖昧なトランスポート損失と確定した RPC 拒否を区別する）、`LONG_REQUEST_TIMEOUT`、`FIRST_WRITE_PHYSICAL_TIMEOUT_MS`、`readSystemSnapshot`、`runtimeRoleVersions`、`defaultProjectStarterNeeds`、`isProjectStarterNeeds`、`projectStarterOptions` などの共有コントロールプレーンヘルパーもエクスポートしています。

### リクエスト専用のブートストラップ宣言 — `defineRequestOnly` {#define-request-only}

封印されたブートストラップアーティファクトが、オフセットされたポートでリクエストを受け付けつつ、明示的な検証まで副作用のあるバックグラウンドタスクを遅延させる必要がある場合、`@omnitron-dev/omnitron` の `defineRequestOnly(input, spec)`（`RequestOnlyDefinition`、`RequestOnlySpec`）を使用してその定義をエクスポートします。これにより、リスナーポートや公開トポロジーを持たないバックグラウンド専用モジュールが除外され、`spec.portOffset` が適用され、ライフサイクルフックが封印されるため、メタデータリーダーや通常のプロセス所有者が誤って遅延ワーカーを起動することを防げます。

## アンチパターン {#anti-patterns}

- **RBAC なしでパブリック TCP プレーン上の変更系メソッドを呼び出すこと。** Operator レベルのメソッドはアプリケーションの状態を変更します。適切な認証の背後でのみ公開してください。
- **RPC 上で長時間実行される呼び出しを行うこと。** 一部のメソッド（デプロイ、バックアップ復元など）は数分間実行される場合があります。RPC を長時間保持し続けるのではなく、fire-and-forget パターン（実行を開始し、ステータスをポーリングする）を使用してください。
- **未認証のテレメトリをデーモンに送信すること。** マネージドワーカーはレプリケーションエントリを自身のアウトボックスに保持します。登録済みノードとその永続化レシートを通じて配信を監視してください。
- **`OmnitronSync` をパブリック API として扱うこと。** これはデーモン間の内部配線です。仕様はリリース間で予告なく変更される場合があります。

## リリースおよび監査サービス {#release-and-audit-services}

`OmnitronRelease` は、`preflight`、`list`、`get`、`getLog`、`builds`、`getBuild`、`previewTests`、`build`、`stopBuild`、`prune`、`attest`、`attestOnNode`、および `deployments` を提供します。オペレーターはビルドを開始する前に、`previewTests` を使用して、指定したプロジェクトリビジョンにおけるテスト選択を確認できます。`prune`（admin 専用）はオプションの `project` スコープを受け取り、監査履歴に加えてアクティブなスタックの選択（`selectedRelease`、`launchConfirmation`、`deploymentOperation.release`/`rollbackRelease`、およびワーカーやコンシューマーの証跡）を保護し、レガシーな `apply: true` を拒否し、アーティファクトを削除する前にプレビューによって返される 64 文字の 16 進数 `review` ダイジェストを要求します。ビルドの実行およびアーティファクトの状態は、デプロイ履歴とは分離されています。ワークフローについては[リリースと検証](./releases.md)を参照してください。

`OmnitronAudit` は `available` と `list` を公開しており、どちらも管理者限定です。空の結果を操作が一切行われなかった証拠として解釈する前に、利用可能性を確認してください。監査証跡には、誰がコントロールプレーンの変更を要求したかと、その結果が記録されます。

## コンソール管理と SSH {#console-administration-and-ssh}

`OmnitronAccess`：`describe`、`listUsers`、`createUser`、`setRole`、`revokeSessions`。トランザクション、監査、および失効については[コンソールアクセス](./access.md)を参照してください。

`OmnitronTerminal`：`capabilities`、`inspectHost`、`trustHost`、`open`、`list`、`read`、`write`、`resize`、`close`。所有権、ホスト検証、および境界付きバイナリ I/O については [SSH ワークスペース](./terminal.md)を参照してください。どちらのサービスもマスター上に登録されており、アプリケーションのユーザー管理 API ではありません。

## 追加のデーモンサービスメソッド {#additional-daemon-service-methods}

| サービス | パブリックメソッド |
| --- | --- |
| `OmnitronBackend` (3) | `status`, `controlAddress`, `startConsole` |
| `OmnitronMetrics` (7) | `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus`, `flush`, `cleanup`, `evictApp` |
| `OmnitronOwnerRecovery` (9) | `enrollmentChallenge`, `enroll`, `begin`, `getChallenge`, `approve`, `claim`, `acknowledge`, `status`, `cancel` |
| `OmnitronRetainedBindings` (4) | `identity`, `approve`, `apply`, `revoke` |
| `OmnitronFlows` (13) | `catalog`, `preview`, `list`, `get`, `save`, `submitProposal`, `activate`, `deactivate`, `submitEvent`, `history`, `retryDelivery`, `notifications`, `markNotificationsRead` |
| `OmnitronFlowReviews` (5) | `prepare`, `invite`, `revoke`, `incomingReceipt`, `deliver` |
| `OmnitronFlowReviewPeer` (2) | `probe`, `receive` |
| `OmnitronStudio` (18) | `list`, `thread`, `send`, `createTeam`, `configureTeam`, `addMember`, `retireMember`, `post`, `writeNote`, `flowProposal`, `teamTool`, `cancel`, `adapters`, `connectAdapter`, `nextTurn`, `heartbeat`, `finishTurn`, `disconnectAdapter` |


## ファイルワークスペースサービス {#file-workspace-services}

| ファイル | サービス ID | メソッド数 | ロール制限 |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + 有効な人間セッション / 信頼済みローカル CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | 認証済みメッシュサービス ID |

`OmnitronFiles` はマスター専用の管理者 API です：`roots`、`archiveFormats`、`list`、`stat`、`readText`、`readChunk`、`saveText`、`mkdir`、`rename`、`trash`、`trashList`、`restore`、`beginUpload`、`uploadChunk`、`uploadStatus`、`finishUpload`、`acknowledgeUpload`、`abortUpload`、`copy`、`transfers`、`stackNodeTransfers`、`controlTransfer`。各呼び出しでは人間の権限が再検証され、変更およびコンテンツの読み取りには監査インテントが必要です。

`OmnitronFileNode.invoke` は各ノード上で実行され、認証済みのコントロールプレーンサービスピアからの v1 型付きファイルプロトコルのみを受け付けます。OS アクセス、プライベートステージング、および永続書き込みレシートを実装しています。これはブラウザやアプリケーションの RPC プロキシではありません。[ファイルワークスペース](./files.md)を参照してください。


`OmnitronProject` における受信側の停止、再開、ルーティング、およびハンドオフの各操作は、認証済みのマシン認証情報のみを受け付けます。`stopStack` および `resumeInstalledStack` は、オペレーターに代わってこれらを協調制御します。ノードは効果を適用する前に所有権とアドミッションを検証します。それらの永続レシートは、トランスポートの中断後でもコントローラーから参照可能です。

`OmnitronProject` はさらに、6つのメソッド（`planPreservedMigration`、`preservedMigrationEnrollment`、`reviewPreservedMigration`、`applyPreservedMigration`、`preservedMigrationStatus`、`receivePreservedMigration`）を通じてレビュー済みの追加型 PostgreSQL マイグレーションを協調制御し、ライターのフェンシングおよび永続的な結果の保存を、受信側の独立したローカル Unix ソケットサービス `OmnitronPreservedDataOwner`（`@omnitron-dev/omnitron/recovery-review` の `serveMigrationDataOwner`）に委任します。`OmnitronFlows` はさらに、`OmnitronAlerts.markNotificationsRead` と並んで `markNotificationsRead`（および `notifications` 上の `inboxFor`）を公開し、Netron 経由でプライベート受信トレイの既読レシートを同期します（`daemon.inbox_changed`）。`OmnitronInfra` 上のコンテナ変更操作は `ManagedContainerTarget`（`expectedContainerId`）を受け取るため、古いアクションが再作成されたコンテナに対して誤って作用することはありません。[レビュー済みの追加型 PostgreSQL マイグレーション](./migrations.md#reviewed-additive-postgres-migrations)を参照してください。

## 関連項目 {#see-also}

- [デーモン](./daemon.md) — `OmnitronDaemon` サービスおよび認証モデル
- [アーキテクチャ](./architecture.md) — これらのサービスが配置される場所
- [CLI](./cli.md) — ほとんどのコマンドはここの1つのメソッドに直接対応しています
- [コンソール](./console.md) — Web アプリは同じサービスを使用しています
