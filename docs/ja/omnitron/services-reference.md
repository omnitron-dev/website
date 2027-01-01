---
sidebar_position: 6
id: "ja/omnitron/services-reference"
slug: "/ja/docs/omnitron/services-reference"
title: "サービスリファレンス"
description: "デーモンが公開するすべての RPC サービス（名前、メソッド、ロール）をまとめています。"
locale: "ja"
canonicalId: "omnitron/services-reference"
canonicalSha256: "5b6e7f2c8810ebd0"
---

# サービスリファレンス {#services-reference}

以下の[インデックス済みソース](../reference/api-index.mdx)から、サービス ID とパブリックメソッド数を確認できます。クライアントがどの呼び出しを実行できるかは、ロール、トランスポート制限、および有効化されたモジュールによって決まります。ローカル管理者と登録済みピアでは、フロー転送をレビューする際に異なるサービスを使用します。[デーモン認証](./daemon.md#auth-flow)

Web サイトリポジトリのルートからこのページを再確認するには、サンプルパスを別途取得した Omni ソースチェックアウトのパスに置き換えて実行します。

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

このチェックは、デーモンとインポートされた Titan ヘルスサービスから各サービスクラスおよび固有の `@Public` メソッドを読み取り、表と比較します。[ソースチェックアウトの手順](../community/contributing.md#work-on-the-documentation)を参照してください。

## クイックインデックス {#quick-index}

| ファイル | サービス ID (Netron) | メソッド数 | ロールゲート（典型例） |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | コントロールプレーン読み取り（ステータス）、ローカル Unix 管理者（制御アドレスおよび Console 公開） |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer（有効な権限）+ admin（アカウント） |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + ライブヒューマンセッション / 信頼されたローカル CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer（読み取り + 自身の既読レシート）+ operator（変更） |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | 混合（5 つが allowAnonymous、2 つが認証必須） |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer（読み取り）+ admin（変更） |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer（履歴）+ operator（デプロイ / ロールバック） |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer（subscribe、unsubscribe、stats） |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Viewer 読み取り、operator インベントリ・配置ホールド（`drainNode`/`resumeNode`）、admin オフラインリリース |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Operator はグラフのプレビューとルーム提案の送信を行います。Administrator はアクティベーション、配信、および既読レシートを管理します。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Administrator が準備、招待、失効、配信、および受信側コントローラーのレシート確認を行います。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | ピアプローブおよびレシートに対する、登録済みサービス ID および転送許可（admission） |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 27 | Viewer インベントリおよびストレージ観測、operator コンテナ制御、コントロールプレーンストレージ許可、制限付きホストおよびゲートウェイ操作 |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | ログクエリおよび統計は viewer、`readLocalLaunchLogs` は `service_role` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 49 | Viewer インベントリ、operator バンドル操作、admin 修復、訓練（drill）およびシステム遷移 |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | 各操作は登録済み ID、署名、またはセレモニー固有の証明を確認します。[オーナーリカバリ](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + ライブヒューマンセッション / 信頼されたローカル CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Viewer 読み取りおよびレビュー、operator 開始/停止、administrator は登録管理、ローカルゲートウェイ再読み込み、準備済みリリースマイグレーション、レビュー済み追加的 PostgreSQL マイグレーションおよびマシン認証情報受信プロトコルを管理 |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Viewer インベントリ、operator テストプレビュー、ログ、ビルドおよびアテステーション、admin 剪定（pruning）およびオーバーライド |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | プライベートローカル Unix ソケット経由のインスタンス管理者 |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Operator ルーム操作、ターンスコープツール、およびローカル接続アダプター |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | コントロールプレーン読み取り、制限付き修復およびマシン専用の訓練（drill）操作 |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`。[ `previewReset`, `resetHistory`, `resetReceipt` ](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer（読み取り）、operator/admin（取り込み） |

クラスター参加機能は、コントローラー、ワーカー、およびスタンドアロンデーモンで公開されています。

| ファイル | サービス ID (Netron) | メソッド数 | ロールゲート |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | 認証済み読み取りおよび管理者ステップダウン |

さらに、コアスーパーバイザーがあります。

| ファイル | サービス ID | メソッド数 | ロールゲート |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | 混合 — [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) を参照 |

デーモンはロールで保護されたメトリクスファサードを公開し、Titan ヘルスサービスをインポートします。

| ファイル | サービス ID | メソッド数 | ロールゲート |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Viewer/コントロールプレーン読み取り（`getStorageStatus` を含む）、operator/コントロールプレーン `flush`、admin `cleanup` および `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | パブリックな `live` および `ready`、5 つの詳細メソッドにはコントロールプレーン読み取りアクセスが必要 |

`OmnitronMetrics` はすべてのメソッドで認可が必要です。特定のデーモンが未認証の接続に対してどの診断メソッドを公開しているかを確認するには、`omnitron doctor` を使用してください。観測された公開状態は `auth.anonymous-surface` として報告されます。

## 命名規則 {#naming-convention}

ほとんどのサービス ID は、バージョンサフィックスなしの `Omnitron<Subsystem>` という PascalCase 形式を使用します。`Health@1.0.0` は例外であり、今後も名前が変更されることはありません。この ID は、モジュールをインポートするすべてのアプリケーションに対して `@omnitron-dev/titan-health` が宣言する Netron 独自のバージョン付き形式であるため、omnitron 側で変更できるものではないからです。クエリする際はサフィックスを含めて指定してください。

## `availableServices` に表示される内容 {#what-availableservices-lists}

`query_interface` が失敗すると、デーモンは自身が保持している ID の一覧をログに出力します。その一覧はこのページの**スーパーセット**です。管理対象アプリケーションは、同じ Netron レジストリに独自のサービスを登録するためです。アプリケーションはデーモン自身のサービスと並べて `TransformWorker` を登録できます。その一覧に名前があることはデーモンサービスである証拠にはならず、このページに記載がないことも欠落の証拠にはなりません。

Netron の標準インターフェース機構を通じてサービスをクエリします。

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI と Web アプリは、内部でまさにこの処理を行っています。型付きクライアントインターフェースは `@omnitron-dev/omnitron/dto/services` サブパスから公開されています（`IDaemonService`、`IProjectRpcService`、`IOmnitronAuthService`、`IOmnitronLogsService`、`IInfraService`）。その他のサービスは、`queryInterface(serviceId)` を使用して型なしでクエリできます。

## サービス別サマリー {#per-service-summary}

各サブセクションには、直接呼び出せるメソッドを記載しています。完全なパラメーター型および戻り値型については、`src/services/<name>.rpc-service.ts` と、それがインポートしている `src/shared/dto/` の型を参照してください。

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

オペレーターが定義したしきい値（メトリクスが値を超過、アプリが N 回クラッシュなど）に対するアラートルールと配信を提供します。

| メソッド | 効果 |
| ------ | ------ |
| `getRules()` | すべてのアラートルール |
| `createRule(...)` | 新しいルールを定義 |
| `updateRule({id, expectedRevision?, ...})` | ルールを更新（任意の `expectedRevision` により同時編集をガード） |
| `deleteRule({id, expectedRevision?})` | ルールを削除（任意の `expectedRevision` を持つ `AlertRuleTarget`） |
| `getEvents({ruleId?, status?, limit?})` | 発火したアラートイベント |
| `acknowledgeAlert({alertId, acknowledgedBy})` | 確認済みとしてマーク |
| `getActiveAlerts({limit?, inboxFor?})` | 現在発火中の未解決アラート（ユーザーごとの既読状態を投影するには `inboxFor` を渡します） |
| `markNotificationsRead({inboxFor, ids})` | ユーザーごとのアラート受信トレイの既読レシートを永続化（`viewer`+） |
| `getSummary()` | 集計カウント（open / acknowledged / resolved） |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

ユーザー認証、セッション管理、JWT 発行を提供します。

| メソッド | 効果 |
| ------ | ------ |
| `signIn(credentials)` | セッションを開始し、JWT とセッション ID を返します |
| `validateToken({token})` | JWT を検証し、クレームを返します |
| `validateSession({sessionId})` | セッション ID を検証します |
| `refreshSession({sessionId})` | セッションの有効期限を更新します |
| `signOut({sessionId})` | セッションを破棄します |
| `getActiveSessions()` | 呼び出し元自身のアクティブなセッションを一覧表示します |
| `changePassword({oldPassword, newPassword})` | セルフサービスのパスワード変更を行います |

`signIn`、`validateToken`、`validateSession`、`refreshSession`、および `signOut` はすべて `allowAnonymous` です（セッション ID / トークン自体が認証情報となります）。`getActiveSessions` と `changePassword` は `@Public({ auth: true })` であり、任意の認証済み呼び出し元が自身の ID に対して操作を行います（admin 制限はありません）。

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

データベースのバックアップ、リストア、スケジューリングを提供します。

| メソッド | 効果 |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | 1 つのデータベースのワンショットバックアップ |
| `createArtifactBackup({project, stack, kind, bucket?})` | 1 つのスタックの `storage-objects`（明示的なバケット）または `tor-keys` を取得 |
| `createAllBackups(...)` | 登録されているすべてのデータベースをバックアップ |
| `createFullBackup(...)` | データベース以外の状態を含むフルバックアップ |
| `listBackups({database?})` | 利用可能なバックアップを一覧表示 |
| `restoreBackup({backupId, operationId?})` | バックアップからリストア |
| `deleteBackup({backupId})` | バックアップファイルを削除 |
| `setSchedule({database, cron})` | 定期バックアップを設定 |
| `getSchedule({database})` | 現在のスケジュールを読み取り |
| `listSchedules()` | 設定済みのすべてのスケジュール |
| `getBackupStatus()` | 有効なデータベース転送バジェット、スケジュール結果、次回実行時刻、およびスタックカバレッジ |
| `removeSchedule({database})` | スケジュールを削除 |
| `listOperations()` | レビュー済みの未知のバックアップを含む、保留中のバックアップおよびリストアのレシート |
| `getOperation({id})` | 保持された操作レシートを読み取り、存在しない場合は `null` を返却 |
| `cancelOperation({id, revision})` | レビュー済みの正確な操作リビジョンに対するキャンセルを要求 |
| `reconcileOperation({id, revision})` | バックエンドの所有権が失われた後に保持された実行証跡を検査（効果の再実行は決して行いません） |
| `acknowledgeUnknownBackup({id, revision, reason})` | 未知の結果とリストア制限を保持したまま新しいバックアップを許可する管理者の判断を記録（0.4.13 以降で利用可能） |

`omnitron backup` コマンドによって実行されます。読み取り（`listBackups`、`getSchedule`、`listSchedules`、`getBackupStatus`、`listOperations`、`getOperation`）は `viewer` ロールが必要で、すべての変更操作には `admin` が必要です。

操作 ID は 1 回の試行を識別するものであり、再利用してもバックアップやリストアは再実行されません。キャンセルまたはリコンシリエーションの前には最新のレシートを読み取ってください。リビジョンが変更されている場合は拒否されます。キャンセルは、完了が未確認の間 `cancelling` または `unknown` を返す場合があり、リストアによってすでに適用されたデータベース書き込みを取り消すことはありません。リコンシリエーションは記録された実行リソースを観測するものであり、プロセスが存在しないことから成功を推論したり、未確認の操作を再実行したりすることはできません。管理者レビューは認証済みアクターと正確なリビジョンを記録するものであり、アーカイブの検証やエグゼキューターの停止を行うものではありません。オンライン / オフラインでの受け入れ（admission）および互換ランタイム要件については、[未知のバックアップのレビュー](./cli.md#backup-unknown-review)を参照してください。

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

レガシーなアプリ単位の操作レコードへの互換アクセスです。

| メソッド | 効果 |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | 拒否されます。リリース／スタックのデプロイワークフローを使用してください |
| `rollback({app, deployedBy?})` | 変更を行う前に拒否されます。スタックワークフローから以前のリリースを選択してください |
| `getHistory({app?, limit?})` | 保持されているレガシー操作レコードです。ラベルはアーティファクトの証跡ではありません |
| `listDeployableApps()` | 空のリストです。アプリ単位のアーティファクト実行コンポーネントはインストールされていません |

過去のストラテジーラベルは記録されたリクエストとして保持されているものであり、実装済みロールアウトの証跡ではありません。

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Docker および SSH にわたる Omnitron 管理対象ターゲットのディスカバリを行います。

| メソッド | 効果 |
| ------ | ------ |
| `discoverContainers()` | ローカルの Docker をスキャンします |
| `discoverNodes({hosts})` | 指定されたホストを SSH スキャンします |
| `scanAll()` | 統合スキャンを実行します |

`omnitron discover` で使用されます。

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Netron 上のプロセス間イベントバスです。Web アプリはここでサブスクライブして UI をリアルタイム更新します。

| メソッド | 効果 |
| ------ | ------ |
| `subscribe({channels, ...})` | サブスクライバーを登録し、`subscriberId` を返します |
| `unsubscribe()` | 呼び出し元コネクションが所有するサブスクリプションを解除します |
| `getStats()` | サブスクライバー数を取得します |

3 つのメソッドはすべて viewer を許可します。パブリッシュはデーモン内部で行われます。

型付きチャネル定数とイベントペイロードは
`@omnitron-dev/omnitron/dto/events`（`APP_EVENTS`、`INFRA_EVENTS`、
`ALERT_EVENTS`、`METRICS_EVENTS`、`PROJECT_EVENTS`、`STACK_EVENTS`、
`NODE_EVENTS`、`DAEMON_EVENTS` — `DAEMON_EVENTS.INBOX_CHANGED` =
`'daemon.inbox_changed'` を含む — `ALL_EVENT_CHANNELS`、`DAEMON_EVENT_TASK` =
`'omnitron:event'`、さらに `DaemonEvent<T>` および `EventChannel` 型）からエクスポートされています：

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

ノード間のフリート操作（ノードの登録、ドレイン、ロールの設定）を行います。

| メソッド | 効果 |
| ------ | ------ |
| `listNodes()` | 登録済みの全ノードを取得します |
| `getNode({nodeId})` | 1 つのノードを検査します |
| `getSummary()` | ヘルス状態／ノード数の集計を取得します |
| `registerNode(registration)` | フリートにノードを追加します |
| `removeNode({nodeId})` | ノードを削除します |
| `setRole({nodeId, role})` | ノードを昇格／降格します |
| `drainNode({nodeId})` | エンドポイント配置の保留（`{ success, drainRevision }`）を設定します。実行中のプロセスは稼働し続けます |
| `resumeNode({nodeId, drainRevision})` | ノードに最新のハートビート（`<= 30s`）があり、`drainRevision` が一致する場合に配置保留を解除します（`operator`） |
| `releaseOfflineNode({nodeId, drainRevision})` | オフラインノードの配置保留を解除し、オフラインとしてマークします（`admin`） |

読み取り（`listNodes`、`getNode`、`getSummary`）は `viewer` 権限、
インベントリ更新と配置保留（`registerNode`、`removeNode`、`setRole`、`drainNode`、`resumeNode`）は
`operator` 権限が必要で、`releaseOfflineNode` には `admin` 権限が必要です。スケジューラーは自身の登録情報に対してローカルのライブネスを記録します。

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

アクティブヘルスプローブです。オンデマンドで HTTP / TCP / DB チェックを実行します。

| メソッド | 効果 |
| ------ | ------ |
| `checkApp({appName, port?})` | 1 つのアプリをプローブします |
| `checkApps()` | すべてのアプリをプローブします |
| `checkInfrastructure()` | Postgres / Redis などをプローブします |
| `checkAll()` | プラットフォーム全体のヘルスレポートを取得します |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

プロビジョニング済みインフラストラクチャのインベントリ、コンテナ制御、およびホスト所有 Ingress を管理します。

| メソッド | 効果 |
| ------ | ------ |
| `getState()` | インフラストラクチャ全体の状態（コンテナ、環境変数、ネットワーク）を取得します |
| `listContainers()` | 管理対象の全コンテナを一覧表示します |
| `getConnectionInfo({service})` | 論理サービス向けに解決されたホスト／ポート／認証情報を取得します |
| `getContainerLogs({container, tail?})` | 1 つのコンテナのログを末尾から取得します |
| `startContainer({container, expectedContainerId?})` | 管理対象コンテナ（`ManagedContainerTarget`）を起動します |
| `stopContainer({container, expectedContainerId?})` | 管理対象コンテナ（`ManagedContainerTarget`）を停止します |
| `removeContainer({container, expectedContainerId?})` | 管理対象コンテナ（`ManagedContainerTarget`）を削除します |
| `reviewStack` | リコンサイルを行わずに、保全対象となる既存スタックのインフラストラクチャを検査します |
| `provisionStack` / `inspectHostServices` | 実行ホスト上のインフラストラクチャをリコンサイルまたは検査します |
| `observeHostStartup` | コマンドライン、ログ、認証情報を読み取らずに、選択されたホストユニットをポーリングします |
| `selectGatewayModule` | 受け側停止中に、保持されたゲートウェイ上のレビュー済み Lua モジュールを検証して選択します |
| `configureHostIngress` / `getHostIngress` | Ingress の所有権を設定する、または設定済み／観測された状態を読み取ります |
| `checkHostIngress` / `validateHostIngress` | 提案された変更を検査し、公開入力を検証します |
| `applyHostIngress` / `removeHostIngress` | 世代チェック付きで所有者の Ingress を公開または削除します |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | 期待される世代を使用して所有者を復元、またはテイクオーバーをロールバックします |
| `recoverHostIngress` | 中断された Ingress 公開をリカバリします |
| `observeStorage` / `storageActivity` | ローカルストレージの余裕、マウント制限、およびアクティブ／一時停止中のストレージバッチ予約を読み取ります（`CONTROL_PLANE_READ_ROLES`） |
| `storageStatus` / `reserveStorage` / `submitStorage` / `settleStorage` | 制限付きコントローラーストレージバッチチケットの検査、予約、送信、決済を行います（`CONTROL_PLANE_ROLES`）。`StorageBatch`/`StorageReservation` の `observedSettlement: true` および `settleStorage({ ticket, outcome, snapshot? })` による書き込み後の最新決済をサポートします |

viewer はインベントリとログを読み取ることができます。コンテナの起動、停止、削除には
operator または administrator 権限が必要です。接続詳細、プロビジョニング、ホスト検査、
ゲートウェイ選択では、operator、administrator、および認証済みマシンが許可されます。
Ingress 設定、テイクオーバーのロールバック、リカバリには `admin` または `service_role` が必要です。
サービス認証情報は、その認証情報を許可するメソッドのみを付与します。

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Kubernetes インテグレーションです。

| メソッド | 効果 |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Pod を一覧表示します |
| `getPod({name, namespace?})` | 1 つの Pod を取得します |
| `deletePod({name, namespace?})` | Pod を削除します |
| `getPodLogs({name, namespace?, tail?})` | ログを末尾から取得します |
| `listDeployments({namespace?})` | Deployment を一覧表示します |
| `scaleDeployment({name, replicas, namespace?})` | スケールします |
| `restartDeployment({name, namespace?})` | ローリング再起動を行います |
| `listServices({namespace?})` | Service を一覧表示します |
| `execInPod({pod, command, namespace?})` | Pod 内でコマンドを実行します |

`omnitron k8s ...` によって駆動されます。すべてのメソッドに `admin` 権限が必要です。

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

ログのクエリとストリーミングを行います。

| メソッド | 効果 |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | ログをフィルタリングします |
| `getLogStats()` | アプリ単位のログサイズとローテーション統計を取得します |
| `getIngestionStats()` | 取り込み／ドロップされた合計数とバッファ深度を取得します |
| `streamLogs({app?, level?, search?, tail?, since?})` | 最新の `tail` 件を古い順で取得します（デフォルト 100） |
| `readLocalLaunchLogs({app, ...})` | ローカルの stdout/stderr 起動ログファイルを読み取ります（`service_role`） |

`omnitron logs` は `queryLogs` または `streamLogs` を呼び出します。全文検索フィルターは
`grep` ではなく `search` である点と、`streamLogs` はポーリングであり、
現在時刻までの 1 ページを返すだけでサブスクリプションを開いたまま保持しない点に
注意してください。

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

登録済みマシンの確認、ヘルス履歴の検査、またはソフトウェアの管理には `OmnitronNodes` を使用します。操作の順序については、[Linux の配信とリカバリ](./cluster.md#linux-system-delivery)を参照してください。

| メソッドカテゴリ | メソッド |
| --------------- | ------- |
| インベントリ | `listNodes`、`getNode`、`addNode`、`updateNode`、`removeNode` |
| チェック | `checkNodeStatus`、`checkAllNodes`、`triggerNodeCheck` |
| 履歴 | `getCheckHistory`、`getUptimeBar`、`getNodeHealthSummaries` |
| その他 | `listSshKeys`、`getCheckConfig`、`setCheckConfig`、`getHistoryConfig` |
| リモートデーモン | `getNodeDaemonStatus`、`getNodeDaemonHealth`、`getNodeDaemonMetrics`、`getNodeSystemSnapshot`、`getNodeClusterState` |
| メッシュとテレメトリ | `getMeshStatus`、`getNodeRelayStats`、`getNodeSyncStatus`、`getNodeIndicators` |
| 履歴修復（admin） | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| バンドル操作 | `installBundleOnNode`、`activateBundleOnNode`、`recoverBundleOnNode`、`publishStaticAssets` |
| [アラート配信ドリル](./observability.md#alert-drill) | `startAlertDrill`、`inspectAlertDrill` |
| パッシブステージリカバリ | `inspectLegacyStageFence`、`recoverLegacyStageFence` |
| システム配信とアクティベーション | `getSystemDeliveryRecipient`、`deliverSystemReceiver`、`deliverSystemInputs`、`previewSystemPair`、`transitionSystemPair`（`prepare`/`apply`/`recover`/`observe-prepare`/`observe`） |
| アップグレード | `planUpgrade`、`upgradeNode`、`upgradeNodes`、`getUpgradeProgress`、`cancelUpgrade` |
| マネージドバックエンドロールアウト | `listKernelBuilds`、`planKernelRollout`、`startKernelRollout`、`getKernelRollout`、`reconcileKernelRollout`、`reconcileSupersededKernelRollout` |

Web アプリが緑／黄／赤の稼働率バーを描画するために使用する
uptime-bar の仕組みも含まれています。

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Console、CLI、およびローカル MCP で共有される Xec およびシェル自動化機能です。Omnitron 0.4.13 以降、`prepareRun`、`startRun`、`resumeRun`、`reconcileRun`、および呼び出し元が生成する安定した実行 ID は、単一の永続実行コントラクトを共有します。すべてのメソッドに `admin` 権限が必要であり、人間のセッションはサービス境界で再検証されます。変更操作は、有効化される前に監査インテントを記録する必要があります。

| メソッド | 効果 |
| ------ | ------ |
| `createPipeline(definition)` | パイプラインを定義します |
| `updatePipeline({id, definition, expectedRevision})` | ID と実行履歴を保持したまま、レビュー済みの定義を条件付きで置き換えます |
| `getPipeline({id})` | 1 つのパイプライン、そのリビジョン、および条件付き更新の可否を読み取ります |
| `listPipelines()` | 登録されているすべての定義を一覧表示します |
| `listWorkspace({project, stack?, limit?})` | 選択されたワークスペースの定義と過去の実行サマリーを返します。定義は現在のターゲットを使用し、実行はアドミッション時に記録されたターゲットを使用します。 |
| `deletePipeline({id})` | パイプラインを削除します |
| `prepareRun({runId, id, expectedRevision, params?})` | 実行せずに安定したリクエストを永続化します |
| `startRun({runId, expectedDigest, params?})` | レビュー済みのリクエストを 1 回だけクレームするか、既存のレシートをリカバリします |
| `resumeRun({runId, expectedDigest, params?})` | 完了した作業を保持し、不確実な副作用をブロックしながら、レビュー済みのチェックポイントを続行します |
| `reconcileRun({runId})` | ディスパッチを行わずにリモート起動レシートを検査し、ターゲットの収束または不明な結果を保持します |
| `executePipeline({runId, id, expectedRevision, params?})` | 同じ安定した実行 ID コントラクトを通じて準備と開始を行います |
| `cancelRun({runId})` | キャンセルを要求し、所有されている実行の完了を待機します |
| `getRunStatus({runId})` | 制限付きのステップごとの出力と診断情報を含む 1 つの実行を取得します |
| `listRuns({pipelineId?, limit?})` | 制限付きの履歴サマリーを取得します（ステップ出力とパラメーターは除外されます） |
| `inspectPhysicalRestore({project, stack, ...})` | 物理 PostgreSQL リストアのリハーサルと記録された証跡を検査します |

実行制限、リビジョンレビュー、キャンセル、および障害リカバリについては、[Xec 自動化](./automation.md)を参照してください。`kind: "release"` ステップは `PipelineReleaseTarget`（登録済みプロジェクト、スタック、アプリ、プロデューサーアーティファクト ID、およびパッケージ相対のコンパイル済みエントリー）を保持します。検証済みの常駐オーナーが実行可能ファイルを提供します。試行ごとの `PipelineReleaseExecution` レコードは、観測されたインストールおよびオーナーの証跡を保存済み定義とは別に保持します。[ピン留めされたリリースステップ](./automation.md#execute-a-pinned-release)を参照してください。子プロセスは、信頼できないエージェントコードのためのサンドボックスではありません。

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` は管理者専用（admin-only）です。制限付きの子プロセス内でブートストラップ宣言をキャプチャし、最後に成功したスナップショットを永続化します。`refreshed` とアプリケーションごとの `failures` を返し、失敗時は以前のメタデータを保持します。閲覧者（viewer）向けの `getTopology` および `getTopologyWorkspace` は、ブートストラップコードをインポートすることなく、宣言ソース、キャプチャ時刻、およびカバレッジ警告を報告します。[宣言カバレッジ](./topology.md#declaration-coverage)を参照してください。

`inspectInstalledArtifacts({ project, stack })` は明示的な閲覧者操作です。保持されているアーカイブのハッシュおよびバイト数をリリースカタログと比較し、変更されたインストール済みエントリポイントおよびフレームワークのビルドメタデータを報告します。起動レシートは一切作成しません。ノード側の対応メソッドである `OmnitronDaemon.inspectInstalledArtifacts({ names })` は、正規のオーナーインベントリキーを受け取り、人間の閲覧者および認証済みクラスターサービス ID を許可します。どちらも読み取り専用かつ境界付きであり、ステータスポーリングには含まれません。[リリース証跡](./releases.md#understand-what-is-built-and-what-is-running)を参照してください。

`diagnoseStack({ project, stack })` は閲覧者操作です。プロビジョニングやアプリケーションブートストラップのインポートを行うことなく、タイムスタンプ付きの前提条件チェック、計画された変更、および明示的な未検証カバレッジを返します。インポートされた設定名は Start と同じランタイムスコープに解決され、レポートには公開されているプロジェクト名およびスタック名が保持されます。同時実行中のリーダーは進行中の検査を共有します。[起動前の準備状態](./console.md#stacks)を参照してください。

プロジェクトおよびスタックのレジストリは、リリースチェック、アカウント操作、インフラストラクチャの所有権、およびノードごとのライフサイクルレシートを公開します。

| メソッドカテゴリ | メソッド |
| --------------- | ------- |
| プロジェクト | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| プロジェクトアプリおよびトポロジ | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| ターゲットワークスペース | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| スタックインベントリ | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| ライフサイクル | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| インフラストラクチャの所有権 | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| ホスト設定 | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| スタックアカウント | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| 受信側の停止および再開 | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| 受信側のルーティングおよびハンドオフ | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| 配置 | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| リリース準備 | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| マイグレーションおよびリカバリ | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| デプロイ | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` および `migrateRelease`（管理者専用）は、プログラムごとの台帳を備えた保持済み PostgreSQL バインディングに対して、準備済みのローカルリリースマイグレーションをレビューおよび実行します（`reviewStackMigrations`/`migrateStack`/`getStackMigration` では拒否されます）。`dispatchReviewedRelease`（管理者専用）は、再開可能なリリースディスパッチ用に 1 回限りのコントローラー試行カウンターをバインドし、`checkRelease`/`deployReviewedRelease` は `infrastructure: 'preserve'` の下で `applicationChange`（`{ add }` または `{ returnOf }`）を受け付けます。

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })` は管理者専用です。`review` を指定しない場合、マウントされたチェックアウトおよび保持されたコンテナに対して、2 つの異なる 40 文字の Git コミット間における単一の `lua/*.lua` 変更に対するローカルワーキングツリーのゲートウェイリロードをプレビューします（`operation: 'reload'` または `'adopt'`）。`retainedStop`（無効化されたローカルスタック上の、現在完了している `--keep-infrastructure` 停止の小文字 v4 UUID）を渡すと、アプリケーションを起動せずにコールドチェックアウトゲートウェイをレビューします（`savedStart: null`、`launch: 'separate-review-required'`）。返された 64 文字の SHA-256 `review` ダイジェストを渡すと、その正確な遷移が適用され、ローカルパス、ファイル内容、またはワーカー観測値を記録することなく `project.infrastructure.reload-gateway`（存在する場合は `retainedStop` を含む）が監査されます。

`reviewGatewayPreparation` および `retryPublishedApplications`（いずれも管理者専用）は、直接ゲートウェイアップロードが拒否された後のレビュー済みリカバリを調整します。`reviewGatewayPreparation` は、インストール済みの両方のアプリケーションツリー、直接セレクター、配信中ジェネレーション、および拒否証跡をホストリース下で検証し、`{ gatewayReview }` を返します。`gatewayReview` を `retryPublishedApplications` に渡すと、アプリケーションの再インストール、セレクターの変更、またはゲートウェイのリロードを行わずに、静的ファイルのみの再試行を 1 回実行します。

`updateProject({ name, path })` は、プロジェクト名、登録履歴、有効スタック設定、およびワークスペース名前空間を保持したまま、登録されている場所を変更します。ディレクトリのベース名はリネーム要求ではありません。プロジェクトを別のリリースディレクトリへ移動する前に、実行中または起動中のスタックを停止してください。設定は次回の起動時に新しいパスから再読み込みされます。パスが拒否された場合、登録は変更されません。更新には不変のリリースディレクトリを使用してください。そうでない場合、可変の `current` シンボリックリンクによってプロセス定義とインストール済みパッケージ ID の間に不整合が生じる可能性があります。

ロール: すべての読み取り操作（`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`）は `viewer` によって制御され、`startStack`、`stopStack`、および `resumeInstalledStack` は `operator` によって、プロジェクトの CRUD（`addProject`, `updateProject`, `removeProject`）およびスタックの CRUD（`createStack`, `deleteStack`）は `admin` によって制御されます。ターゲットの変更（`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`）にも `admin` が必要です。これらは実行可能なデプロイ設定ではなく、ターゲットの意図を永続化します。[ワークスペース規約](./topology.md)を参照してください。

`reviewStackStop({ project, stack, keepInfrastructure? })` および `stopStack({ project, stack, review?, keepInfrastructure? })` は、同じ厳格なブール値モードを共有します。省略または `false` の場合はアプリケーション停止後にスタックのコンテナを削除し、`true` の場合はコンテナとその所有権を保持します。文字列、数値、および `null` は無効です。このモードはレビューダイジェスト、ノード計画、および署名付きクラスター許可証の一部であり、切り替えるとレビューが無効になります。確認された保持レシートには、`keepInfrastructure: true`、`keptContainers`、および空の `removedContainers` リストが記録されます。公開の `stopOperation.keepInfrastructure` は、ページおよびバックエンドのリロードをまたいで選択されたモードを引き継ぎます。保持を行うとリリース選択は維持されますが、完全停止と同様にアプリケーションの自動起動は無効になります。管理者専用の実行パスを追加したり、閲覧者に変更権限を付与したりすることはありません。

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

暗号化されたシークレットの CRUD です。

| メソッド | 効果 |
| ------ | ------ |
| `get({key})` | 1 件を復号して読み取ります |
| `set({key, value})` | 暗号化して保存します |
| `delete({key})` | 削除します |
| `list()` | キーを一覧表示します（値は非表示です） |
| `generate({key, bytes?, encoding?})` | 平文を返さずにランダムなシークレットを生成して保存します |
| `copy({from, to})` | 平文を公開せずに Vault キー間でシークレットをコピーします |

常に `admin` ロールによって制限されます。

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

デーモン間の状態同期です（サービス間通信で、クラスターモードで使用されます）。

| メソッド | 効果 |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | 保留中の同期データを取得します |
| `issueAlertDrill()` | 認証済みコントローラー向けにワーカー上へマーク付きテストインシデントをキュー登録します |
| `inspectAlertDrill(ticket)` | 元のチケットに対するワーカーの証跡を読み取ります。両方のドリルメソッドには `service_role` が必要です。 |
| `ackDrained({ids})` | 呼び出し元が永続的に取得した内容を確認応答します |
| `getSyncStatus()` | 現在の同期状態です |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | 保持されている履歴メトリクスの制限付きページを読み取ります。管理者またはサービス ID が必要です |
| `acknowledgeReconciliation({proofs})` | ペイロードに紐付けられたデータベース証明に対して保持証跡を確定します（サービス ID のみ） |

`drainBuffer` および `readUnverifiedMetrics` は、管理者および認証済みマシンを受け付けます。ドレインされたバッチの確認応答や履歴証跡の確定を行えるのは `service_role` のみです。管理者はコントローラー上の `OmnitronNodes.reconcileNodeMetrics` を通じてレコードを検査および修復します。デフォルトは検査です。修復するには `restore: true` を渡します。コントローラーは各バッチを認証済みノード接続にバインドします。Console のすべての読み取りロールおよび認証済みマシンは `getSyncStatus` を呼び出せます。

本番環境のレプリケーションでは、マスターの認証済みメッシュ接続を使用して、各スレーブから `drainBuffer` バッチを取得します。マスターは `ackDrained` を呼び出す前にバッチを取り込みます。保留中のエントリは確認応答されるまで再試行可能です。拒否されたエントリは保留のまま残ります。恒久的に破棄されたエントリはエラーとしてログに記録され、明示的に確認応答されます。

レプリケーションを診断する際は、保留中のエントリ、最後の確認応答、ノードの到達可能性、およびメッシュログを検査してください。読み取り不能な状態は空のバックログではなく「不明」を意味します。

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

ホストインベントリです。

| メソッド | 効果 |
| ------ | ------ |
| `getSnapshot({ fresh?, section? }?)` | ホストの CPU、メモリ、マウント、外部インターフェース、コンテナ、および実行中のデーモンです。キャッシュされたスナップショットが古くなっている場合、最新読み取りは 1 回の共有収集を待機します。軽量な `DiskSnapshot` を取得するには `{ fresh: true, section: 'disks' }` を渡してください。 |

Web アプリはこれを host-info カードに使用します。

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| メソッド | ロール | 効果 |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | マスター上の認可された読み取りクライアントおよびマシンピア向けのリレー統計情報 |
| `previewReset({ scope })` | `admin` | 影響を受けるテーブルサイズ（`TelemetryResetPreview`）をプレビューし、2 分間有効な使い捨てのレビュー UUID を発行します |
| `resetHistory({ scope, review })` | `admin` | 紐付けられたレビューを検証し、選択したテーブルを切り捨て（truncate）、1 つのトランザクション内で `telemetry.reset` 監査レシートをコミットします（`TelemetryResetResult`） |
| `resetReceipt({ scope, review })` | `admin` | 確認応答が失われた後に、コミット済みの `TelemetryResetResult`（または `null`）を参照します |

ワーカーはログおよびメトリクスのレプリケーションに認証済みの `OmnitronSync` プロトコルを使用し、コントローラーがコミット済みデータを確認応答します（[レプリケーションの証跡](./cluster.md)を参照）。

リセット操作には、監査ストレージが有効な PostgreSQL コントローラーが必要です（ワーカー／スレーブおよび SQLite のみのデーモンでは拒否されます）。各レビューは呼び出し元の `userId`、`sessionId`、`scope`（`'metrics' | 'logs' | 'both'`）、およびデータベース／テーブルの識別子（`oid` および `pg_relation_filenode`）に紐付けられ、120 秒後に期限切れとなり、データベース実行が開始される前に消費されます。

共有 DTO および実行時型ガードは `@omnitron-dev/omnitron/dto/services` からエクスポートされています：`ITelemetryResetService`、`TelemetryResetScope`、`TelemetryResetKind`、`TelemetryResetPreview`、`TelemetryResetResult`、`telemetryResetKinds`、`isTelemetryResetScope`、`isTelemetryReview`、`isTelemetryResetPreview`、`isTelemetryResetResult`。[`omnitron telemetry reset`](./cli.md#telemetry-reset) および[テレメトリ履歴のリセット](./observability.md#resetting-telemetry-history)を参照してください。

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

コントローラー、ワーカー、およびスタンドアロンデーモンが参加状況を報告します。登録済みのコントローラーはさらに PostgreSQL リースを報告します。

| メソッド | 効果 |
| --- | --- |
| `getClusterState()` | 権限状態、理由、永続エポック、リースの鮮度、観測されたリーダーおよびピア数 |
| `stepDown()` | ローカルで降格し、このコントローラーのエポックを解放します |
| `isLeader()` | このノードが確認済みの有効なリースを保持しているかどうか |

すべての読み取りには viewer／operator／admin またはコントロールプレーンのサービス ID が必要です。step-down には管理者権限が必要です。以前の匿名投票およびハートビートメソッドは削除されました。リースの観測はリモート副作用に対するフェンスにはなりません。[クラスター協調](./cluster.md)を参照してください。

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

分散トレースの取り込みおよびクエリ。

| メソッド | 効果 |
| ------ | ------ |
| `ingestSpan(span)` | 単一のスパンを送信します |
| `ingestBatch({spans})` | 複数のスパンを一括送信します |
| `getTrace({traceId})` | 1 件のトレースを取得します |
| `queryTraces(filter)` | サービス／操作／所要時間／タグ／時間範囲でフィルタリングします |
| `getServiceMap()` | 導出されたサービス間呼び出しトポロジーを取得します |

## 認証ロールのまとめ {#auth-role-recap}

| ロール | メンバー | 主な権限 |
| ----------- | ---------------------------------- | ------------------ |
| `viewer` | `viewer`、`operator`、`admin` | 読み取り専用の参照 |
| `operator` | `operator`、`admin` | ライフサイクルおよびスケーリング操作 |
| `admin` | `admin` のみ | 任意の実行、自動化、SSH、シャットダウン、シークレット管理、ロール変更 |
| 匿名 | ソケットアクセス権を持つ任意のユーザー | `ping` および公開サインイン／セッションエンドポイント |

同一サービス上のメソッドでも必要なロールは異なる場合があります：
- `OmnitronAuth.signIn` は匿名で呼び出し可能です。`OmnitronAuth.getActiveSessions` は認証済みの呼び出し元であれば誰でも利用でき（`@Public({ auth: true })`）、呼び出し元自身の ID に対して動作します（admin 限定ではありません）。
- `OmnitronProject.listProjects` は viewer、`OmnitronProject.startStack` は operator、`OmnitronProject.deleteStack` は admin が必要です。

## コードからのサービス照会 {#querying-a-service-from-your-code}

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

URL（`tcp://server:9700`）を切り替えるだけで、同じコードがリモートデーモンに対しても動作します。`@omnitron-dev/omnitron/dto/services` はさらに、`isLostRpcAcknowledgement`（曖昧なトランスポート損失と確定した RPC 拒否を区別するヘルパー）、`LONG_REQUEST_TIMEOUT`、`FIRST_WRITE_PHYSICAL_TIMEOUT_MS`、`readSystemSnapshot`、`runtimeRoleVersions`、`defaultProjectStarterNeeds`、`isProjectStarterNeeds`、`projectStarterOptions` などの共有コントロールプレーンヘルパーもエクスポートしています。

### リクエスト専用のブートストラップ宣言 — `defineRequestOnly` {#define-request-only}

封印されたブートストラップアーティファクトにおいて、明示的な検証が完了するまで副作用を伴うバックグラウンドタスクを遅延させつつ、シフトされたポートオフセットでリクエストを受け付ける必要がある場合は、`@omnitron-dev/omnitron` から `defineRequestOnly(input, spec)`（`RequestOnlyDefinition`、`RequestOnlySpec`）を使用してその定義をエクスポートします。これにより、リスナーポートや公開トポロジーを持たないバックグラウンド専用モジュールが除外され、`spec.portOffset` が適用され、ライフサイクルフックが封印されるため、メタデータリーダーや通常のプロセス所有者が遅延ワーカーを誤って起動することを防止できます。

## アンチパターン {#anti-patterns}

- **RBAC なしで公開 TCP プレーン越しに変更系メソッドを呼び出すこと。** operator レベルのメソッドはアプリの状態を変更するため、必ず適切な認証の背後でのみ公開してください。
- **RPC 上での長時間実行呼び出し。** 一部のメソッド（デプロイ、バックアップ復元など）は数分間実行される場合があるため、長時間接続を保持する RPC ではなく fire-and-forget パターン（実行を開始し、ステータスをポーリングする）を使用してください。
- **未認証のテレメトリをデーモンへ送信すること。** 管理対象ワーカーは outbox 内にレプリケーションエントリを保持します。登録済みノードおよびその永続化レシートを通じて配信を監視してください。
- **`OmnitronSync` を公開 API として扱うこと。** これはデーモン間の内部配管であり、通知なくリリース間で形状が変更される場合があります。

## リリースおよび監査サービス {#release-and-audit-services}

`OmnitronRelease` は `preflight`、`list`、`get`、`getLog`、`builds`、`getBuild`、`previewTests`、`build`、`stopBuild`、`prune`、`attest`、`attestOnNode`、および `deployments` を提供します。オペレーターはビルドを開始する前に `previewTests` を使用して、指定したプロジェクトリビジョンにおけるテスト選択内容を確認できます。`prune`（admin 専用）は任意の `project` スコープを受け付け、監査履歴とあわせてアクティブなスタック選択（`selectedRelease`、`launchConfirmation`、`deploymentOperation.release`/`rollbackRelease`、およびワーカーまたはコンシューマーの証跡）を保護し、レガシーな `apply: true` を拒否し、アーティファクトを削除する前にプレビューが返す 64 文字の 16 進数 `review` ダイジェストを要求します。ビルド実行およびアーティファクトの状態はデプロイ履歴とは独立しています。ワークフローについては[リリースと検証](./releases.md)を参照してください。

`OmnitronAudit` は `available` と `list` を公開しており、どちらも管理者に限定されています。空の結果を「操作が一切行われなかった証明」と解釈する前に、利用可能性（`available`）を確認してください。監査証跡には、誰がコントロールプレーンの変更を要求したかとその結果が記録されます。

## コンソール管理および SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`、`listUsers`、`createUser`、`setRole`、`revokeSessions`。トランザクション、監査、および失効については[コンソールアクセス](./access.md)を参照してください。

`OmnitronTerminal`: `capabilities`、`inspectHost`、`trustHost`、`open`、`list`、`read`、`write`、`resize`、`close`。所有権、ホスト検証、および境界付きバイナリ I/O については [SSH ワークスペース](./terminal.md)を参照してください。どちらのサービスもマスター上に登録されており、アプリケーションのユーザー管理 API ではありません。

## その他のデーモンサービスメソッド {#additional-daemon-service-methods}

| サービス | 公開メソッド |
| --- | --- |
| `OmnitronBackend` (3) | `status`、`controlAddress`、`startConsole` |
| `OmnitronMetrics` (7) | `getSnapshot`、`querySeries`、`getPrometheusText`、`getStorageStatus`、`flush`、`cleanup`、`evictApp` |
| `OmnitronOwnerRecovery` (9) | `enrollmentChallenge`、`enroll`、`begin`、`getChallenge`、`approve`、`claim`、`acknowledge`、`status`、`cancel` |
| `OmnitronRetainedBindings` (4) | `identity`、`approve`、`apply`、`revoke` |
| `OmnitronFlows` (13) | `catalog`、`preview`、`list`、`get`、`save`、`submitProposal`、`activate`、`deactivate`、`submitEvent`、`history`、`retryDelivery`、`notifications`、`markNotificationsRead` |
| `OmnitronFlowReviews` (5) | `prepare`、`invite`、`revoke`、`incomingReceipt`、`deliver` |
| `OmnitronFlowReviewPeer` (2) | `probe`、`receive` |
| `OmnitronStudio` (18) | `list`、`thread`、`send`、`createTeam`、`configureTeam`、`addMember`、`retireMember`、`post`、`writeNote`、`flowProposal`、`teamTool`、`cancel`、`adapters`、`connectAdapter`、`nextTurn`、`heartbeat`、`finishTurn`、`disconnectAdapter` |


## ファイルワークスペースサービス {#file-workspace-services}

| ファイル | サービス ID | メソッド数 | ロール制限 |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + アクティブな人間セッション / 信頼されたローカル CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | 認証済みメッシュサービス ID |

`OmnitronFiles` はマスター専用の管理者 API です：`roots`、`archiveFormats`、`list`、`stat`、`readText`、`readChunk`、`saveText`、`mkdir`、`rename`、`trash`、`trashList`、`restore`、`beginUpload`、`uploadChunk`、`uploadStatus`、`finishUpload`、`acknowledgeUpload`、`abortUpload`、`copy`、`transfers`、`stackNodeTransfers`、`controlTransfer`。各呼び出しでは人間の操作権限が再検証され、変更操作およびコンテンツ読み取りには監査インテントが必要です。

`OmnitronFileNode.invoke` は各ノード上で動作し、認証済みのコントロールプレーンサービスピアからのみ v1 型付きファイルプロトコルを受け付けます。OS アクセス、プライベートステージング、および永続的な書き込みレシートを実装しており、ブラウザやアプリケーション向けの RPC プロキシではありません。[ファイルワークスペース](./files.md)を参照してください。


`OmnitronProject` における受信側の停止、再開、ルーティング、およびハンドオフ操作は、認証済みのマシン資格情報のみを受け付けます。`stopStack` および `resumeInstalledStack` はオペレーターに代わってこれらを調整します。ノードは効果を適用する前に所有権とアドミッションを検証します。それらの永続的なレシートは、トランスポートの中断後でもコントローラーから参照可能です。

`OmnitronProject` はまた、6 つのメソッド（`planPreservedMigration`、`preservedMigrationEnrollment`、`reviewPreservedMigration`、`applyPreservedMigration`、`preservedMigrationStatus`、`receivePreservedMigration`）を通じてレビュー済みの追加的 PostgreSQL マイグレーションを調整し、ライターフェンシングと永続的な結果保存を、受信側の独立したローカル Unix ソケット上の `OmnitronPreservedDataOwner` サービス（`@omnitron-dev/omnitron/recovery-review` の `serveMigrationDataOwner`）へ委譲します。`OmnitronFlows` はさらに、`OmnitronAlerts.markNotificationsRead` と並んで `markNotificationsRead`（および `notifications` 上の `inboxFor`）を公開し、Netron 越しにプライベート受信トレイの既読レシートを同期します（`daemon.inbox_changed`）。`OmnitronInfra` 上のコンテナー変更操作は `ManagedContainerTarget`（`expectedContainerId`）を受け取るため、古いアクションが再作成されたコンテナーに対して作用することはありません。[レビュー済みの追加的 PostgreSQL マイグレーション](./migrations.md#reviewed-additive-postgres-migrations)を参照してください。

## 関連項目 {#see-also}

- [デーモン](./daemon.md) — `OmnitronDaemon` サービスおよび認証モデル
- [アーキテクチャ](./architecture.md) — これらのサービスの配置場所
- [CLI](./cli.md) — ほとんどのコマンドがここの 1 つのメソッドに直接対応しています
- [コンソール](./console.md) — Web アプリケーションも同じサービスを使用しています
