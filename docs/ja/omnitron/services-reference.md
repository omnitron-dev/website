---
sidebar_position: 6
id: "ja/omnitron/services-reference"
slug: "/ja/docs/omnitron/services-reference"
title: "サービスリファレンス"
description: "デーモンが公開するすべての RPC サービス ― 名前、メソッド、ロール。"
locale: "ja"
canonicalId: "omnitron/services-reference"
canonicalSha256: "72e342486d11c7d8"
---

# サービスリファレンス {#services-reference}

サービス ID と公開メソッド数は、以下の[インデックス済みソース](../reference/api-index.mdx)から確認できます。クライアントがどの呼び出しを実行できるかは、ロール、トランスポート制限、および有効化されたモジュールによって決まります。ローカル管理者と登録済みピアは、フロー転送をレビューする際に異なるサービスを使用します。[デーモン認証](./daemon.md#auth-flow)

サンプルパスをご自身の環境で別途取得した Omni のソースチェックアウトに置き換えて、Web サイトリポジトリのルートからこのページを再検証できます。

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

このチェックは、デーモンおよびインポートされた Titan ヘルスサービスから各サービスクラスと自身の `@Public` メソッドを読み取り、表と照合します。[ソースのチェックアウト手順](../community/contributing.md#work-on-the-documentation)を参照してください。

## クイックインデックス {#quick-index}

| ファイル | サービス ID (Netron) | メソッド数 | ロールゲート（標準） |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | コントロールプレーン読み取り（ステータス）、ローカル Unix 管理者（制御アドレスおよび Console 公開） |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer（実効権限） + admin（アカウント） |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + ライブの人間セッション / 信頼されたローカル CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer（読み取り + 自身の既読レシート） + operator（変更） |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | 混在（5 件が allowAnonymous、2 件が認証必須） |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer（読み取り） + admin（変更） |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer（履歴） + operator（デプロイ / ロールバック） |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer（購読、購読解除、統計） |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | viewer 読み取り、operator インベントリおよび配置ホールド（`drainNode`/`resumeNode`）、admin オフラインリリース |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | operator はグラフのプレビューとルーム提案の送信を実行します。管理者は有効化、配信、および既読レシートを管理します。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | 管理者が準備、招待、取り消し、配信を行い、受信側コントローラーのレシートを確認します。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | ピアプローブおよびレシートに対する登録済みサービス ID と転送許可。 |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 27 | viewer インベントリおよびストレージ観測、operator コンテナ制御、コントロールプレーンストレージ許可、制限付きホストおよびゲートウェイ操作 |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | ログクエリと統計は viewer、`readLocalLaunchLogs` は `service_role` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 49 | viewer インベントリ、operator バンドル操作、admin 修復、訓練およびシステム遷移 |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | 各操作は登録済み ID、署名、またはセレモニー固有の証明を検証します。[オーナーリカバリ](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + ライブの人間セッション / 信頼されたローカル CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | viewer 読み取りおよび停止レビュー、operator ライフサイクル・開始レビュー・リリースチェック、管理者は登録・ホスト/マイグレーション/配置レビュー・ローカルゲートウェイ再読み込み・準備済みリリースマイグレーション・レビュー済み追加 PostgreSQL マイグレーションおよびマシン認証情報受信プロトコルを管理 |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | viewer インベントリ、operator テストプレビュー・ログ・ビルド・アテステーション、admin プルーニングおよびオーバーライド |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | プライベートローカル Unix ソケット経由のインスタンス管理者。 |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | operator ルーム操作、ターンスコープのツール、およびローカル接続されたアダプター。 |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | コントロールプレーン読み取り、制限付き修復、およびマシン専用の訓練操作 |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`、[`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer（読み取り）、operator/admin（取り込み） |

クラスター参加機能はコントローラー、ワーカー、およびスタンドアロンデーモンで公開されます。

| ファイル | サービス ID (Netron) | メソッド数 | ロールゲート |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | 認証済み読み取りおよび管理者のステップダウン |

加えて、コアのスーパーバイザーがあります。

| ファイル | サービス ID | メソッド数 | ロールゲート |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | 混在 — [デーモン](./daemon.md#rpc-surface--omnitrondaemon-service)を参照 |

デーモンはロールで保護されたメトリクスファサードを公開し、Titan ヘルスサービスをインポートします。

| ファイル | サービス ID | メソッド数 | ロールゲート |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | viewer / コントロールプレーン読み取り（`getStorageStatus` を含む）、operator / コントロールプレーン `flush`、admin `cleanup` および `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | 公開 `live` および `ready`、5 つの詳細メソッドにはコントロールプレーン読み取りアクセスが必要 |

`OmnitronMetrics` はすべてのメソッドで認可を必要とします。特定のデーモンが未認証接続に対してどの診断メソッドを公開しているかを確認するには、`omnitron doctor` を使用してください。観測された公開範囲は `auth.anonymous-surface` として報告されます。

## 命名規則 {#naming-convention}

ほとんどのサービス ID は、バージョンサフィックスなしの `Omnitron<Subsystem>` というパスカルケース（PascalCase）形式を使用します。`Health@1.0.0` は例外であり、今後も名前は変更されません。この ID は Netron 自身のバージョン付き形式であり、モジュールをインポートするすべてのアプリケーション向けに `@omnitron-dev/titan-health` によって宣言されているため、omnitron 側で変更できるものではありません。クエリ時はサフィックスを含めて指定してください。

## `availableServices` に一覧表示される内容 {#what-availableservices-lists}

`query_interface` が失敗すると、デーモンは自身が保持している ID の一覧をログに出力します。この一覧はこのページの**スーパーセット**です。管理対象アプリケーションも同じ Netron レジストリに独自のサービスを登録するためです。アプリケーションはデーモン自身のサービスと並んで `TransformWorker` を登録できます。その一覧に名前があることはデーモンサービスである証拠にはならず、このページに記載がないことも欠落の証拠にはなりません。

Netron の標準インターフェース機構を通じてサービスをクエリします。

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI と Web アプリは内部でまさにこれを行っています。デーモンサービス向けの型付きクライアントインターフェースは `@omnitron-dev/omnitron/dto/services` から公開されています（`IDaemonService`、`IProjectRpcService`、`IOmnitronAuthService`、`IOmnitronLogsService`、`IOmnitronInfraService`、`IOmnitronDeployService`、`IOmnitronNodesService`、`IOmnitronReleaseService`、`IOmnitronPipelinesService`、`IOmnitronAlertsService`、`IOmnitronFleetService`、`IOmnitronMetricsService`、`IOmnitronFlowsService`、`IOmnitronStudioService`、`IOmnitronFilesService`、`ITelemetryResetService` など）。専用のローカル Unix ソケット上のプライベートな内部デーモン / ガーディアン IPC サービス（`OmnitronBackendControl`、`OmnitronExecution`、`OmnitronSupervisor`、`OmnitronPreservedDataOwner`）は、公開デーモンバスには公開されません。

## サービスごとの概要 {#per-service-summary}

各サブセクションでは、直接呼び出せるメソッドを一覧にしています。完全なパラメーター型および戻り値型については、`src/services/<name>.rpc-service.ts` とそこでインポートされている `src/shared/dto/` の型を参照してください。

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

オペレーターが定義したしきい値（メトリクスが値を超過した、アプリが N 回クラッシュしたなど）に対するアラートルールと配信を管理します。

| メソッド | 効果 |
| ------ | ------ |
| `getRules()` | すべてのアラートルールを取得します |
| `createRule(...)` | 新しいルールを定義します |
| `updateRule({id, expectedRevision?, ...})` | ルールを更新します（オプションの `expectedRevision` により同時編集を防ぎます） |
| `deleteRule({id, expectedRevision?})` | ルールを削除します（オプションの `expectedRevision` を含む `AlertRuleTarget`） |
| `getEvents({ruleId?, status?, limit?})` | 発火したアラートのイベントを取得します |
| `acknowledgeAlert({alertId})` | 確認済みとしてマークします（確認者は認証済みセッションから導出されます） |
| `getActiveAlerts({limit?, inboxFor?})` | 現在発火中の未解決アラートを取得します（ユーザーごとの既読状態を反映するには `inboxFor` を渡します） |
| `markNotificationsRead({inboxFor, ids})` | ユーザーごとのアラート受信トレイの既読レシートを永続化します（`viewer` 以上） |
| `getSummary()` | 集計件数（open / acknowledged / resolved）を取得します |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

ユーザー認証、セッション管理、JWT の発行を行います。

| メソッド | 効果 |
| ------ | ------ |
| `signIn(credentials)` | セッションを開始し、JWT とセッション ID を返します |
| `validateToken({token})` | JWT を検証し、クレームを返します |
| `validateSession({sessionId})` | セッション ID を検証します |
| `refreshSession({sessionId})` | セッションの有効期限を更新します |
| `signOut({sessionId})` | セッションを破棄します |
| `getActiveSessions()` | 呼び出し元自身のアクティブなセッション一覧を取得します |
| `changePassword({oldPassword, newPassword})` | セルフサービスでパスワードを変更します |

`signIn`、`validateToken`、`validateSession`、`refreshSession`、および `signOut` はすべて `allowAnonymous` です（セッション ID またはトークン自体が認証情報となります）。`getActiveSessions` と `changePassword` は `@Public({ auth: true })` であり、任意の認証済み呼び出し元が自身の ID に対して操作できます（管理者権限は不要です）。

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

データベースのバックアップ、リストア、およびスケジュール管理を行います。

| メソッド | 効果 |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | 1 つのデータベースの単発バックアップを実行します |
| `createArtifactBackup({project, stack, kind, bucket?})` | 1 つのスタックの `storage-objects`（バケットを明示的に指定）または `tor-keys` を取得します |
| `createAllBackups(...)` | 登録されているすべてのデータベースをバックアップします |
| `createFullBackup(...)` | データベース以外の状態を含むフルバックアップを実行します |
| `listBackups({database?})` | 利用可能なバックアップを一覧表示します |
| `restoreBackup({backupId, operationId?})` | バックアップからリストアします |
| `deleteBackup({backupId})` | バックアップファイルを削除します |
| `setSchedule({database, cron})` | 定期バックアップを設定します |
| `getSchedule({database})` | 現在のスケジュールを読み取ります |
| `listSchedules()` | 設定されているすべてのスケジュールを取得します |
| `getBackupStatus()` | 有効なデータベース転送バジェット、スケジュールの結果、次回実行予定、およびスタックのカバレッジを取得します |
| `removeSchedule({database})` | スケジュールを削除します |
| `listOperations()` | レビュー済みの不明なバックアップを含む、保留中のバックアップおよびリストアのレシートを一覧表示します |
| `getOperation({id})` | 保持されている操作レシートを読み取ります（存在しない場合は `null`） |
| `cancelOperation({id, revision})` | レビュー済みの特定の操作リビジョンのキャンセルを要求します |
| `reconcileOperation({id, revision})` | バックエンドの所有権が失われた後に、保持されている実行証跡を検査します（効果の再実行は行いません） |
| `acknowledgeUnknownBackup({id, revision, reason})` | 不明な結果とリストア制限を維持したまま、新しいバックアップを許可する管理者の判断を記録します（0.4.13 以降で利用可能） |

`omnitron backup` コマンドによって実行されます。読み取り操作（`listBackups`、`getSchedule`、`listSchedules`、`getBackupStatus`、`listOperations`、`getOperation`）には `viewer` 権限が必要であり、すべての変更操作には `admin` 権限が必要です。

操作 ID は 1 回の試行を識別します。同じ ID を再利用してもバックアップやリストアは再実行されません。キャンセルや整合性確認の前には最新のレシートを読み取ってください。リビジョンが変更されている場合は拒否されます。完了が未確認の間は、キャンセルによって `cancelling` または `unknown` が返されることがあり、リストアによってすでに適用されたデータベース書き込みは元に戻りません。整合性確認は記録された実行リソースを観測するものであり、プロセスの不在から成功を推測したり、未確認の操作を再実行したりすることはできません。管理者レビューでは認証済みの実行者と正確なリビジョンが記録されますが、アーカイブを保証したりエグゼキューターを停止したりするものではありません。オンライン／オフラインの受け入れ条件と互換ランタイムの要件については、[不明なバックアップのレビュー](./cli.md#backup-unknown-review)を参照してください。

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

アプリ単位のレガシー操作レコードへの互換アクセスを提供します。

| メソッド | 効果 |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | 拒否されます。リリース／スタックのデプロイワークフローを使用してください |
| `rollback({app, deployedBy?})` | 変更を行う前に拒否されます。スタックのワークフローから以前のリリースを選択してください |
| `getHistory({app?, limit?})` | 保持されているレガシー操作レコードを取得します。ラベルはアーティファクトの証跡ではありません |
| `listDeployableApps()` | 空のリストを返します。アプリ単位のアーティファクトエグゼキューターはインストールされていません |

過去のストラテジーラベルは記録されたリクエストとして保持されているだけであり、実装されたロールアウトの証跡ではありません。

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Docker および SSH にまたがる Omnitron 管理対象ターゲットの検出を行います。

| メソッド | 効果 |
| ------ | ------ |
| `discoverContainers()` | ローカルの Docker をスキャンします |
| `discoverNodes({hosts})` | 指定されたホストを SSH スキャンします |
| `scanAll()` | 両方を組み合わせてスキャンします |

`omnitron discover` で使用されます。

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Netron 上のプロセス間イベントバスです。Web アプリはリアルタイムの UI 更新のためにここをサブスクライブします。

| メソッド | 効果 |
| ------ | ------ |
| `subscribe({channels, ...})` | サブスクライバーを登録し、`subscriberId` を返します |
| `unsubscribe()` | 呼び出し元の接続が所有するサブスクリプションを解除します |
| `getStats()` | サブスクライバー数を取得します |

3 つのメソッドはすべて `viewer` を許可します。発行はデーモン内部で行われます。

型付きのチャネル定数とイベントペイロードは `@omnitron-dev/omnitron/dto/events` からエクスポートされています（`APP_EVENTS`、`INFRA_EVENTS`、`ALERT_EVENTS`、`METRICS_EVENTS`、`PROJECT_EVENTS`、`STACK_EVENTS`、`NODE_EVENTS`、`DAEMON_EVENTS`（`DAEMON_EVENTS.INBOX_CHANGED` = `'daemon.inbox_changed'` を含む）、`ALL_EVENT_CHANNELS`、`DAEMON_EVENT_TASK` = `'omnitron:event'`、および `DaemonEvent<T>` 型と `EventChannel` 型）。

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

ノード間フリート操作（ノードの登録、ドレイン、ロール設定）を行います。

| メソッド | 効果 |
| ------ | ------ |
| `listNodes()` | 登録されているすべてのノードを取得します |
| `getNode({nodeId})` | 1 つのノードを検査します |
| `getSummary()` | 全体のヘルス状態および件数を集計して取得します |
| `registerNode(registration)` | フリートにノードを追加します |
| `removeNode({nodeId})` | ノードを削除します |
| `setRole({nodeId, role})` | ノードを昇格／降格します |
| `drainNode({nodeId})` | エンドポイント配置保留を設定します（`{ success, drainRevision }`）。実行中のプロセスは稼働したまま維持されます |
| `resumeNode({nodeId, drainRevision})` | ノードに最新のハートビート（`<= 30s`）があり、`drainRevision` が一致する場合に配置保留を解除します（`operator`） |
| `releaseOfflineNode({nodeId, drainRevision})` | オフラインノードの配置保留を解除し、オフラインとしてマークします（`admin`） |

読み取り操作（`listNodes`、`getNode`、`getSummary`）は `viewer`、インベントリの更新と配置保留（`registerNode`、`removeNode`、`setRole`、`drainNode`、`resumeNode`）は `operator` に制限され、`releaseOfflineNode` には `admin` が必要です。スケジューラーは自身の登録情報に対してローカルの生存状態を記録します。

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

アクティブなヘルスプローブです。オンデマンドで HTTP / TCP / DB チェックを実行します。

| メソッド | 効果 |
| ------ | ------ |
| `checkApp({appName, port?})` | 1 つのアプリをプローブします |
| `checkApps()` | すべてのアプリをプローブします |
| `checkInfrastructure()` | Postgres / Redis などをプローブします |
| `checkAll()` | プラットフォーム全体のヘルスレポートを取得します |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

プロビジョニングされたインフラストラクチャのインベントリ、コンテナ制御、およびホスト所有の Ingress を管理します。

| メソッド | 効果 |
| ------ | ------ |
| `getState()` | インフラストラクチャ全体の状態（コンテナ、環境変数、ネットワーク）を取得します |
| `listContainers({owner?}?)` | すべての管理対象コンテナを取得します（オプションで `owner` フィルターを指定可能） |
| `getConnectionInfo({service, project?, stack?})` | 論理サービス向けに解決されたホスト / ポート / 認証情報を取得します |
| `getContainerLogs({container, expectedContainerId?, tail?})` | 1 つのコンテナのログ末尾を取得します |
| `startContainer({container, expectedContainerId?})` | 管理対象コンテナを起動します（`ManagedContainerTarget`） |
| `stopContainer({container, expectedContainerId?, timeout?})` | 管理対象コンテナを停止します（`ManagedContainerTarget`） |
| `removeContainer({container, expectedContainerId?})` | 管理対象コンテナを削除します（`ManagedContainerTarget`） |
| `reviewStack` | 既存のスタックインフラストラクチャを調整せずに、保持可能かを検査します |
| `provisionStack` / `inspectHostServices` | 実行ホスト上のインフラストラクチャを調整または検査します |
| `observeHostStartup` | コマンドライン、ログ、または認証情報を読み取ることなく、選択されたホストユニットをポーリングします |
| `selectGatewayModule` | 受信側の停止中に、保持されたゲートウェイ上でレビュー済みの Lua モジュールを検証および選択します |
| `configureHostIngress` / `getHostIngress` | Ingress の所有権を設定するか、設定済み／観測された状態を読み取ります |
| `checkHostIngress` / `validateHostIngress` | 提案された変更を検査し、公開入力を検証します |
| `applyHostIngress` / `removeHostIngress` | ジェネレーションチェックを伴って所有者の Ingress を公開または削除します |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | 期待されるジェネレーションを使用して、所有者を復元するかテイクオーバーをロールバックします |
| `recoverHostIngress` | 中断された Ingress 公開を復旧します |
| `observeStorage` / `storageActivity` | ローカルストレージの余裕容量、マウント上限、およびアクティブ／一時停止中のストレージバッチ予約を読み取ります（`CONTROL_PLANE_READ_ROLES`） |
| `storageStatus` / `reserveStorage` / `submitStorage` / `settleStorage` | 境界付きコントローラーストレージバッチチケットの検査、予約、送信、および決済を行います（`CONTROL_PLANE_ROLES`）。`StorageBatch`/`StorageReservation` の `observedSettlement: true` および `settleStorage({ ticket, outcome, snapshot? })` による最新の書き込み後決済をサポートします |

Viewer はインベントリとログを読み取ることができます。コンテナの起動、停止、および削除には Operator または Administrator 権限が必要です。接続情報、プロビジョニング、ホスト検査、およびゲートウェイ選択は、Operator、Administrator、および認証済みマシンを許可します。Ingress の設定、テイクオーバーのロールバック、および復旧には `admin` または `service_role` が必要です。サービス認証情報は、それを許可するメソッドのみを付与します。

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Kubernetes 統合です。

| メソッド | 効果 |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Pod 一覧を取得 |
| `getPod({name, namespace?})` | 単一の Pod を取得 |
| `deletePod({name, namespace?})` | Pod を削除 |
| `getPodLogs({name, namespace?, tail?})` | ログの末尾を取得 |
| `listDeployments({namespace?})` | Deployment 一覧を取得 |
| `scaleDeployment({name, replicas, namespace?})` | スケール |
| `restartDeployment({name, namespace?})` | ローリング再起動 |
| `listServices({namespace?})` | Service 一覧を取得 |
| `execInPod({pod, command, namespace?})` | Pod 内でコマンドを実行 |

`omnitron k8s ...` から呼び出されます。すべてのメソッドで `admin` 権限が必要です。

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

ログのクエリおよびストリーミングを行います。

| メソッド | 効果 |
| ------ | ------ |
| `queryLogs({app?, appPrefixes?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | ログをフィルタリング |
| `getLogStats()` | アプリごとのログサイズとローテーション統計 |
| `getIngestionStats()` | 取り込み数・破棄数の合計とバッファ深度 |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | 末尾 `tail` 件のエントリを古い順に取得（デフォルト 100） |
| `readLocalLaunchLogs({app, ...})` | ローカルの stdout/stderr 起動ファイルを読み取り（`service_role`） |

`omnitron logs` は `queryLogs` または `streamLogs` を呼び出します。全文検索フィルターは `grep` ではなく `search` である点、および `streamLogs` はポーリングであり、現在時刻までの 1 ページ分を返すだけでサブスクリプションを開いたまま維持するわけではない点にご注意ください。

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

登録済みマシンの確認、ヘルス履歴の調査、またはソフトウェアの管理を行うには `OmnitronNodes` を使用します。操作の順序については、[Linux の配信とリカバリ](./cluster.md#linux-system-delivery)を参照してください。

| メソッドカテゴリ | メソッド |
| --------------- | ------- |
| インベントリ | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| チェック | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| 履歴 | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| その他 | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| リモートデーモン | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| メッシュとテレメトリ | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| 履歴修復（admin） | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| バンドル操作 | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [アラート配信ドリル](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| パッシブステージリカバリ | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| システム配信とアクティベーション | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`) |
| アップグレード | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| マネージドバックエンドロールアウト | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Web アプリが緑・黄・赤の稼働率バーを描画するために使用する稼働率バー（uptime-bar）の仕組みも含まれています。

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Console、CLI、およびローカル MCP で共有される Xec およびシェル自動化機能です。Omnitron 0.4.13 以降、`prepareRun`、`startRun`、`resumeRun`、`reconcileRun`、および呼び出し元が生成する安定した実行 ID は、単一の永続的な実行コントラクトを共有します。すべてのメソッドで `admin` 権限が必要であり、人間のセッションはサービス境界で再検証されます。変更操作は、効力を発揮する前に監査インテント（audit intent）を記録する必要があります。

| メソッド | 効果 |
| ------ | ------ |
| `createPipeline(definition)` | パイプラインを定義 |
| `updatePipeline({id, definition, expectedRevision})` | ID と実行履歴を保持したまま、レビュー済みの定義を条件付きで置換 |
| `getPipeline({id, workspace?})` | 1 件のパイプライン、そのリビジョン、および条件付き更新の可否を取得 |
| `listPipelines(query?)` | 登録済み定義の一覧を取得（オプションのページネーション・フィルタークエリに対応） |
| `listWorkspace({project, stack?, limit?})` | 選択されたワークスペースの定義と過去の実行サマリーを返します。定義は現在のターゲットを使用し、実行はアドミッション時に記録されたターゲットを使用します。 |
| `deletePipeline({id})` | パイプラインを削除 |
| `prepareRun({runId, id, expectedRevision, params?})` | 安定したリクエストを実行せずに永続化 |
| `startRun({runId, expectedDigest, params?})` | レビュー済みリクエストを一度だけクレームするか、既存のレシートを復元 |
| `resumeRun({runId, expectedDigest, params?})` | 完了済みの作業を保持し、不確実な作用をブロックしたまま、レビュー済みチェックポイントを継続 |
| `reconcileRun({runId})` | ディスパッチを行わずにリモートの起動レシートを検査し、ターゲットの収束状態または不明な結果を保持 |
| `executePipeline({runId, id, expectedRevision, params?})` | 同じ安定した実行 ID コントラクトを通じて準備および開始を実行 |
| `cancelRun({runId})` | キャンセルを要求し、所有する実行の完了を待機 |
| `getRunStatus({runId})` | ステップごとの制限付き出力と診断情報を含む 1 件の実行を取得 |
| `listRuns({pipelineId?, limit?})` | 制限付きの履歴サマリーを取得（ステップ出力およびパラメータは除外） |
| `inspectPhysicalRestore({project, stack, ...})` | PostgreSQL の物理リストアリハーサルと記録された証跡を検査 |

実行制限、リビジョンレビュー、キャンセル、および障害リカバリについては、[Xec 自動化](./automation.md)を参照してください。`kind: "release"` ステップは `PipelineReleaseTarget`（登録済みプロジェクト、スタック、アプリ、プロデューサー成果物 ID、およびパッケージ相対のコンパイル済みエントリ）を保持します。検証済みの常駐オーナー（verified resident owner）が実行可能ファイルを提供します。試行ごとの `PipelineReleaseExecution` レコードは、観測されたインストールおよびオーナーの証跡を、保存された定義とは分離して保持します。[ピン留めされたリリースステップ](./automation.md#execute-a-pinned-release)を参照してください。子プロセスは、信頼できないエージェントコードのためのサンドボックスではありません。

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` は管理者専用です。制限された子プロセス内でブートストラップ宣言をキャプチャし、最後に成功したスナップショットを永続化します。`refreshed` とアプリケーションごとの `failures` を返し、失敗時には前回のメタデータを保持します。閲覧者（`viewer`）向けの `getTopology` および `getTopologyWorkspace` は、ブートストラップコードをインポートせずに宣言ソース、キャプチャ時刻、カバレッジ警告を報告します。[宣言カバレッジ](./topology.md#declaration-coverage)を参照してください。

`inspectInstalledArtifacts({ project, stack })` は明示的な閲覧者（`viewer`）操作です。保持されているアーカイブのハッシュおよびバイト数をリリースカタログと比較し、変更されたインストール済みエントリポイントとフレームワークのビルドメタデータを報告します。また、起動レシートは一切作成しません。ノード側の対応メソッドである `OmnitronDaemon.inspectInstalledArtifacts({ names })` は、正規の所有者インベントリキーを受け取り、人間の閲覧者に加えて認証済みクラスターサービス ID を許可します。どちらも読み取り専用かつ境界が定められており、ステータスポーリングには含まれません。[リリースの証跡](./releases.md#understand-what-is-built-and-what-is-running)を参照してください。

`diagnoseStack({ project, stack })` は閲覧者（`viewer`）操作です。プロビジョニングやアプリケーションのブートストラップのインポートを行わずに、タイムスタンプ付きの前提条件チェック、計画された変更、および明示的な未検証カバレッジを返します。インポートされた構成名は起動（Start）時と同じランタイムスコープに解決され、レポートには公開用のプロジェクト名およびスタック名が保持されます。同時に実行された閲覧リクエストは、進行中の検査を共有します。[起動前の準備状態](./console.md#stacks)を参照してください。

プロジェクトおよびスタックのレジストリは、リリースチェック、アカウント操作、インフラストラクチャの所有権、およびノードごとのライフサイクルレシートを公開します。

| メソッドカテゴリ | メソッド |
| --------------- | ------- |
| プロジェクト | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| プロジェクトアプリとトポロジ | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| ターゲットワークスペース | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| スタックインベントリ | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| ライフサイクル | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| インフラストラクチャ所有権 | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| ホスト構成 | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| スタックアカウント | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| 受信側の停止と再開 | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| 受信側のルーティングとハンドオフ | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| 配置 | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| リリースの準備 | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| マイグレーションとリカバリ | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| デプロイ | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` および `migrateRelease`（管理者専用）は、プログラムごとの台帳を用いて、保持されている PostgreSQL バインディングに対して準備済みのローカルリリースマイグレーションをレビューおよび実行します（`reviewStackMigrations`/`migrateStack`/`getStackMigration` では拒否されます）。`dispatchReviewedRelease`（管理者専用）は、再開可能なリリースディスパッチ用に使い捨てのコントローラー試行カウンターをバインドし、`checkRelease`/`deployReviewedRelease` は `infrastructure: 'preserve'` の下で `applicationChange`（`{ add }` または `{ returnOf }`）を受け付けます。

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })`
は管理者専用です。`review` を指定しない場合、マウントされたチェックアウトおよび保持されたコンテナに対して、
2 つの異なる 40 文字の Git コミット間における単一の `lua/*.lua` 変更に対するローカル作業ツリーの
ゲートウェイリロードをプレビューします（`operation: 'reload'` または `'adopt'`）。
`retainedStop`（無効化されたローカルスタック上で現在完了している `--keep-infrastructure` 停止の
小文字 v4 UUID）を渡すと、アプリケーションを起動せずにコールドチェックアウトゲートウェイをレビューします
（`savedStart: null`、`launch: 'separate-review-required'`）。返された 64 文字の SHA-256 `review` ダイジェストを
渡すと、その通りの遷移が適用され、ローカルパス、ファイル内容、またはワーカーの観測結果を記録することなく
`project.infrastructure.reload-gateway`（`retainedStop` が存在する場合はそれも含む）が監査記録されます。

`reviewGatewayPreparation` および `retryPublishedApplications`（いずれも管理者専用）は、
直接ゲートウェイアップロードが拒否された後のレビュー済みリカバリを調整します。
`reviewGatewayPreparation` はホストリース下で、インストール済みの両方のアプリケーションツリー、直接セレクター、
配信中世代、および拒否証跡を検証し、`{ gatewayReview }` を返します。`gatewayReview` を
`retryPublishedApplications` に渡すと、アプリケーションの再インストール、セレクターの変更、または
ゲートウェイのリロードを行うことなく、静的配置のみの単一リトライを実行します。

`updateProject({ name, path })` は、プロジェクト名、登録履歴、有効化されているスタック設定、
およびワークスペース名前空間を保持したまま、登録済みの場所を変更します。ディレクトリのベース名は
名前変更リクエストではありません。プロジェクトを別のリリースディレクトリに移動する前に、実行中または
起動中のスタックを停止してください。構成は次回の起動時に新しいパスから再読み込みされます。パスが
拒否された場合、登録は変更されません。更新にはイミュータブルなリリースディレクトリを使用してください。
ミュータブルな `current` シンボリックリンクを使用すると、プロセス定義とインストール済みパッケージの ID が
一致しなくなるおそれがあります。

ロール：すべての読み取り操作（`listProjects`、`getProject`、`scanRequirements`、
`getProjectApps`、`getTopology`、`getTopologyInventory`、`getTopologyWorkspace`、`listStacks`、`getStack`、`getStackStatus`、`diagnoseStack`、`reviewStackStop`）は
`viewer` ロールを必要とします。`startStack`、`stopStack`、`resumeInstalledStack` は `operator` ロール、
プロジェクト CRUD（`addProject`、`updateProject`、`removeProject`）およびスタック CRUD
（`createStack`、`deleteStack`）は `admin` ロールを必要とします。ターゲット変更操作（`saveTopologyDraft`、
`planTopology`、`applyTopologyPlan`）も `admin` を必要とします。これらは実行可能なデプロイ構成ではなく、
ターゲットの意図を永続化します。[ワークスペースコントラクト](./topology.md)を参照してください。

`reviewStackStop({ project, stack, keepInfrastructure? })` と
`stopStack({ project, stack, review?, keepInfrastructure? })` は、同じ厳格な真偽値モードを共有します。
省略または `false` の場合はアプリケーション停止後にスタックのコンテナを削除し、`true` の場合はコンテナと
その所有権を保持します。文字列、数値、`null` は無効です。このモードはレビューダイジェスト、ノード計画、
および署名済みクラスターパーミットの一部であるため、切り替えるとレビューが無効になります。確定した保持レシートには
`keepInfrastructure: true`、`keptContainers`、および空の `removedContainers` リストが記録されます。
公開フィールド `stopOperation.keepInfrastructure` は、ページおよびバックエンドの再読み込みをまたいで
選択されたモードを引き継ぎます。保持はリリース選択を保存しますが、完全停止と同様にアプリケーションの
自動起動を無効にします。これにより管理者専用の実行パスが追加されたり、閲覧者に変更権限が付与されたりすることはありません。

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

暗号化シークレットの CRUD です。

| メソッド | 効果 |
| ------ | ------ |
| `get({key})` | 1 件を復号して読み取ります |
| `set({key, value})` | 暗号化して保存します |
| `delete({key})` | 削除します |
| `list()` | キーの一覧を取得します（値は非表示） |
| `generate({key, bytes?, encoding?})` | 平文を返さずにランダムなシークレットを生成して保存します |
| `copy({from, to})` | 平文を露出させずに Vault キー間でシークレットをコピーします |

常に `admin` ロールによって制限されます。

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

デーモン間の状態同期です（サービス間通信、クラスターモードで使用されます）。

| メソッド | 効果 |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | 保留中の同期データを取得します |
| `issueAlertDrill()` | 認証済みコントローラー向けに、ワーカー上でマーク付きのテストインシデントをキューに入れます |
| `inspectAlertDrill(ticket)` | 元のチケットに対するワーカー側の証跡を読み取ります。どちらの訓練メソッドも `service_role` を必要とします。 |
| `ackDrained({ids, receipt?})` | 呼び出し元が永続的に取得したデータを承認します |
| `getSyncStatus()` | 現在の同期状態です |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | 保持されている履歴メトリクスの境界付きページを読み取ります。管理者またはサービス ID が必要です |
| `acknowledgeReconciliation({proofs})` | ペイロードにバインドされたデータベース証明に対して保持されている証跡を確定します（サービス ID 専用） |

`drainBuffer` および `readUnverifiedMetrics` は管理者および認証済みマシンを受け付けます。ドレインされたバッチを承認したり履歴証跡を確定したりできるのは `service_role` のみです。管理者はコントローラー上の `OmnitronNodes.reconcileNodeMetrics` を通じてレコードの検査および修復を行います。デフォルトは検査であり、修復を行うには `restore: true` を渡します。コントローラーは各バッチを認証済みノード接続にバインドします。Console のすべての読み取りロールおよび認証済みマシンが `getSyncStatus` を呼び出せます。

本番レプリケーションでは、マスターの認証済みメッシュ接続を使用して各スレーブから
`drainBuffer` バッチを取得します。マスターは `ackDrained` を呼び出す前にバッチを取り込みます。
保留中のエントリは承認されるまでリトライ可能です。拒否されたエントリは保留のまま残ります。
恒久的に破棄されたエントリはエラーとしてログに記録され、明示的に承認されます。

レプリケーションを診断する際は、保留中のエントリ、最後の承認、ノードへの到達可能性、
およびメッシュログを確認してください。読み取り値が利用できない場合は、バックログが空なのではなく
不明（unknown）であることを意味します。

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

ホストインベントリです。

| メソッド | 効果 |
| ------ | ------ |
| `getSnapshot({ fresh?, section? }?)` | ホストの CPU、メモリ、マウント、外部インターフェース、コンテナ、および実行中のデーモンを取得します。キャッシュされたスナップショットが古くなっている場合、最新読み取りは 1 回の共有収集を待機します。軽量の `DiskSnapshot` を取得するには `{ fresh: true, section: 'disks' }` を渡します。 |

Web アプリはホスト情報カードの表示にこれを使用します。

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| メソッド | ロール | 効果 |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | マスター上の認可されたリーダーおよびマシンピア向けのリレー統計 |
| `previewReset({ scope })` | `admin` | 影響を受けるテーブルサイズ（`TelemetryResetPreview`）をプレビューし、2分間有効な1回限りのレビュー UUID を発行 |
| `resetHistory({ scope, review })` | `admin` | バインドされたレビューを検証し、選択されたテーブルを切り詰め、`telemetry.reset` 監査レシートを1つのトランザクションでコミット（`TelemetryResetResult`） |
| `resetReceipt({ scope, review })` | `admin` | 確認応答が失われた後にコミット済みの `TelemetryResetResult`（または `null`）を検索 |

ワーカーはログおよびメトリクスのレプリケーションに認証済みの `OmnitronSync` プロトコルを使用し、コントローラーがコミット済みデータを確認応答します（[レプリケーションの証跡](./cluster.md) を参照）。

リセット操作には監査ストレージが有効な PostgreSQL コントローラーが必要です（ワーカー／スレーブおよび SQLite のみのデーモンは拒否します）。各レビューは呼び出し元の `userId`、`sessionId`、`scope`（`'metrics' | 'logs' | 'both'`）、およびデータベース／テーブルの識別子（`oid` と `pg_relation_filenode`）にバインドされ、120秒で期限切れとなり、データベース実行の開始前に消費されます。

共有 DTO およびランタイム型ガードは `@omnitron-dev/omnitron/dto/services` からエクスポートされます: `ITelemetryResetService`、`TelemetryResetScope`、`TelemetryResetKind`、`TelemetryResetPreview`、`TelemetryResetResult`、`telemetryResetKinds`、`isTelemetryResetScope`、`isTelemetryReview`、`isTelemetryResetPreview`、`isTelemetryResetResult`。[`omnitron telemetry reset`](./cli.md#telemetry-reset) および [テレメトリ履歴のリセット](./observability.md#resetting-telemetry-history) を参照してください。

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

コントローラー、ワーカー、およびスタンドアロンデーモンは自身の参加状況を報告します。登録済みのコントローラーはさらに PostgreSQL リースを報告します。

| メソッド | 効果 |
| --- | --- |
| `getClusterState()` | 権限、理由、永続エポック、リース鮮度、観測されたリーダーおよびピア数 |
| `stepDown()` | ローカルで降格し、このコントローラーのエポックを解放 |
| `isLeader()` | このノードが確定済みの新鮮なリースを保持しているかどうか |

すべての読み取りには viewer / operator / admin、またはコントロールプレーンサービス ID が必要です。ステップダウンには管理者（administrator）が必要です。以前の匿名投票およびハートビートメソッドは削除されました。リースの観測はリモート効果に対するフェンスではありません。[クラスターコーディネーション](./cluster.md) を参照してください。

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

分散トレースの取り込みとクエリを行います。

| メソッド | 効果 |
| ------ | ------ |
| `ingestSpan(span)` | 単一のスパンをプッシュ |
| `ingestBatch({spans})` | 複数のスパンをプッシュ |
| `getTrace({traceId})` | 1つのトレースを取得 |
| `queryTraces(filter)` | サービス / オペレーション / 実行時間 / タグ / 時間範囲でフィルタリング |
| `getServiceMap()` | 導出されたサービス呼び出しトポロジ |

## 認証ロールのまとめ {#auth-role-recap}

| ロール | メンバー | 主な権限 |
| ----------- | ---------------------------------- | ------------------ |
| `viewer` | `viewer`、`operator`、`admin` | 読み取り専用の検査 |
| `operator` | `operator`、`admin` | ライフサイクルおよびスケーリング |
| `admin` | `admin` のみ | 任意の実行、自動化、SSH、シャットダウン、シークレット、ロール変更 |
| 匿名 | ソケットアクセス権を持つすべてのユーザー | `ping` および公開サインイン／セッションエンドポイント |

同じサービス上のメソッドでも、ロールが異なる場合があります:
- `OmnitronAuth.signIn` は匿名ですが、`OmnitronAuth.getActiveSessions` は任意の認証済み呼び出し元（`@Public({ auth: true })`）を必要とし、呼び出し元自身の ID に対して動作します（admin 限定ではありません）。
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

URL を（`tcp://server:9700` に）差し替えることで、リモートデーモンに対しても同じコードが動作します。`@omnitron-dev/omnitron/dto/services` はさらに、`isLostRpcAcknowledgement`（曖昧なトランスポート損失と確定した RPC 拒否を区別する）、`LONG_REQUEST_TIMEOUT`、`FIRST_WRITE_PHYSICAL_TIMEOUT_MS`、`readSystemSnapshot`、`runtimeRoleVersions`、`defaultProjectStarterNeeds`、`isProjectStarterNeeds`、`projectStarterOptions` などの共有コントロールプレーンヘルパーもエクスポートします。

### リクエスト専用ブートストラップ宣言 — `defineRequestOnly` {#define-request-only}

封印されたブートストラップアーティファクトが、明示的な検証まで副作用のあるバックグラウンドタスクを延期しつつ、シフトされたポートオフセットでリクエストを受け付ける必要がある場合は、`@omnitron-dev/omnitron` の `defineRequestOnly(input, spec)`（`RequestOnlyDefinition`、`RequestOnlySpec`）を使用してその定義をエクスポートします。これにより、リスナーポートや公開トポロジを持たないバックグラウンド専用モジュールが除外され、`spec.portOffset` が適用され、メタデータリーダーや通常のプロセス所有者が延期されたワーカーを誤って起動できないようにライフサイクルフックが封印されます。

## アンチパターン {#anti-patterns}

- **RBAC なしでパブリック TCP プレーン上の変更系メソッドを呼び出すこと。** operator レベルのメソッドはアプリの状態を変更するため、必ず適切な認証の背後にのみ公開してください。
- **RPC 上で長時間実行される呼び出しを行うこと。** 一部のメソッド（デプロイ、バックアップ復元）は数分間実行される場合があるため、長時間保持される RPC よりも fire-and-forget パターン（実行を開始し、ステータスをポーリングする）を優先してください。
- **認証されていないテレメトリをデーモンに送信すること。** マネージドワーカーはレプリケーションエントリを自身のアウトボックスに保持します。登録済みノードとその永続化レシートを通じて配信を監視してください。
- **`OmnitronSync` をパブリック API として扱うこと。** これはデーモン間の内部機構です。リリース間で予告なく仕様が変更される場合があります。

## リリースおよび監査サービス {#release-and-audit-services}

`OmnitronRelease` は `preflight`、`list`、`get`、`getLog`、`builds`、`getBuild`、`previewTests`、`build`、`stopBuild`、`prune`、`attest`、`attestOnNode`、および `deployments` を提供します。オペレーターはビルドを開始する前に、`previewTests` を使用して指定したプロジェクトリビジョンにおけるテスト選択を検査できます。`prune`（admin 専用）はオプションの `project` スコープを受け取り、監査履歴と併せてアクティブなスタック選択（`selectedRelease`、`launchConfirmation`、`deploymentOperation.release` / `rollbackRelease`、およびワーカーまたはコンシューマーの証跡）を保護し、レガシーの `apply: true` を拒否して、アーティファクトを削除する前にプレビューから返された64文字の16進数 `review` ダイジェストを要求します。ビルド実行およびアーティファクトの状態は、デプロイ履歴とは別個に管理されます。ワークフローについては [リリースと検証](./releases.md) を参照してください。

`OmnitronAudit` は `available` と `list` を公開しており、どちらも管理者に限定されています。空の結果を「操作が一切行われなかった証拠」と解釈する前に、利用可能性を確認してください。監査証跡には、誰がコントロールプレーンの変更を要求したかとその結果が記録されます。

## Console 管理と SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`、`listUsers`、`createUser`、`setRole`、`revokeSessions`。トランザクション、監査、および失効については [Console アクセス](./access.md) を参照してください。

`OmnitronTerminal`: `capabilities`、`inspectHost`、`trustHost`、`open`、`list`、`read`、`write`、`resize`、`close`。所有権、ホスト検証、および有界バイナリ I/O については [SSH ワークスペース](./terminal.md) を参照してください。どちらのサービスもマスター上に登録されており、アプリケーションのユーザー管理 API ではありません。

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
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | 認証済みメッシュサービス ID |

`OmnitronFiles` はマスター専用の管理者 API です: `roots`、`archiveFormats`、`list`、`stat`、`readText`、`readChunk`、`saveText`、`mkdir`、`rename`、`trash`、`trashList`、`restore`、`beginUpload`、`uploadChunk`、`uploadStatus`、`finishUpload`、`acknowledgeUpload`、`abortUpload`、`copy`、`transfers`、`stackNodeTransfers`、`controlTransfer`。各呼び出しでは人間の権限が再検証され、変更操作とコンテンツ読み取りには監査インテントが必要です。

`OmnitronFileNode.invoke` は各ノード上で実行され、認証済みコントロールプレーンサービスピアに対してのみ v1 型付きファイルプロトコルを受け付けます。OS アクセス、プライベートステージング、および永続的な書き込みレシートを実装します。これはブラウザーやアプリケーションの RPC プロキシではありません。[ファイルワークスペース](./files.md) を参照してください。


`OmnitronProject` の受信側の停止、再開、ルーティング、およびハンドオフ操作は、認証されたマシン資格情報のみを受け付けます。`stopStack` および `resumeInstalledStack` はオペレーターに代わってこれらを協調制御します。ノードは効果を適用する前に所有権とアドミッションを検証します。その永続的なレシートは、トランスポート中断後もコントローラーから参照できます。

`OmnitronProject` はまた、6つのメソッド（`planPreservedMigration`、`preservedMigrationEnrollment`、`reviewPreservedMigration`、`applyPreservedMigration`、`preservedMigrationStatus`、`receivePreservedMigration`）を通じてレビュー済みの追加的 PostgreSQL マイグレーションを協調制御し、ライターのフェンシングと永続的な結果の保存を受信側の独立したローカル Unix ソケット `OmnitronPreservedDataOwner` サービス（`@omnitron-dev/omnitron/recovery-review` の `serveMigrationDataOwner`）に委譲します。`OmnitronFlows` はさらに、`OmnitronAlerts.markNotificationsRead` と併せて Netron 経由でプライベート受信トレイの既読レシートを同期するために（`daemon.inbox_changed`）、`markNotificationsRead`（および `notifications` 上の `inboxFor`）を公開しています。`OmnitronInfra` 上のコンテナ変更操作は `ManagedContainerTarget`（`expectedContainerId`）を受け取り、古いアクションが再作成されたコンテナに作用することを防ぎます。[レビュー済みの追加的 PostgreSQL マイグレーション](./migrations.md#reviewed-additive-postgres-migrations) を参照してください。

## 関連項目 {#see-also}

- [デーモン](./daemon.md) — `OmnitronDaemon` サービスと認証モデル
- [アーキテクチャ](./architecture.md) — これらのサービスが配置される場所
- [CLI](./cli.md) — ほとんどのコマンドはここの1つのメソッドに直接対応します
- [Console](./console.md) — Web アプリは同じサービスを使用します
