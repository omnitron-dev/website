---
sidebar_position: 6
id: "ja/omnitron/services-reference"
slug: "/ja/docs/omnitron/services-reference"
title: "サービスリファレンス"
description: "デーモンが公開するすべてのRPCサービス — 名前、メソッド、ロール。"
locale: "ja"
canonicalId: "omnitron/services-reference"
canonicalSha256: "fed6ccf779dcd643"
---

# サービスリファレンス {#services-reference}

以下の[インデックス済みソース](../reference/api-index.mdx)から、サービスIDおよびパブリックメソッド数を確認できます。クライアントが呼び出せるメソッドは、ロール、トランスポート制限、有効化されているモジュールによって決まります。ローカル管理者と登録済みピアでは、フロー転送をレビューする際に異なるサービスを使用します。[デーモン認証](./daemon.md#auth-flow)

Webサイトリポジトリのルートからこのページを再検証するには、サンプルパスを別途取得したOmniソースのチェックアウトパスに置き換えて実行してください。

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

このチェックは、デーモンおよびインポートされたTitanヘルスサービスから各サービスクラスとその独自の `@Public` メソッドを読み取り、この表と比較します。[ソースチェックアウト手順](../community/contributing.md#work-on-the-documentation)を参照してください。

## クイックインデックス {#quick-index}

| ファイル | サービスID (Netron) | メソッド数 | ロールゲート（典型例） |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | コントロールプレーン読み取り（ステータス）; ローカルUnix管理者（コントロールアドレスとConsole公開） |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer（実効権限） + admin（アカウント） |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + ライブのヒューマンセッション / 信頼されたローカルCLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer（読み取り + 自身の既読確認） + operator（変更） |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | 混合（`allowAnonymous`が5つ、認証済みが2つ） |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer（読み取り） + admin（変更） |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer（履歴） + operator（デプロイ/ロールバック） |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer（サブスクライブ、アンサブスクライブ、統計） |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | viewerによる読み取り、operatorによるインベントリおよび配置保留（`drainNode`/`resumeNode`）、adminによるオフライン解放 |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | オペレーターがグラフのプレビューとルーム提案の送信を実行。管理者が有効化、配信、既読確認を管理。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | 管理者が準備、招待、失効、配信、および受信側コントローラーの受領確認チェックを実行。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | ピアプローブと受領確認のための登録済みサービスIDおよび転送許可。 |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 28 | viewerによるインベントリおよびストレージ監視、operatorによるコンテナ制御、コントロールプレーンのストレージ許可および拒否ガード、制限されたホストおよびゲートウェイアクション |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | ログクエリと統計はviewer、`readLocalLaunchLogs`は`service_role` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 57 | viewerによるインベントリ、operatorによるバンドル操作、adminによる修復、演習、システム遷移、準備の再検証、およびLinuxユーザーマネージャーペアの更新 |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | 各操作は登録済みID、署名、またはセレモニー固有の証明を検証。[オーナー復旧](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + ライブのヒューマンセッション / 信頼されたローカルCLI |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | viewerによる読み取りと停止レビュー; operatorによるライフサイクル、開始レビュー、リリースチェック; 管理者による登録、ホスト/マイグレーション/配置レビュー、ローカルゲートウェイリロード、準備済みリリースマイグレーション、レビュー済み追加PostgreSQLマイグレーション、およびマシン資格情報受信者プロトコルの管理 |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | viewerによるインベントリ、operatorによるテストプレビュー、ログ、ビルドおよびアテステーション、adminによるプルーニングとオーバーライド |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | プライベートローカルUnixソケット上のインスタンス管理者。 |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | operatorによるルームアクション、ターンスコープツール、およびローカル接続アダプター。 |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | コントロールプレーンの読み取り、制限された修復、およびマシンのみの演習操作 |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`。[ `previewReset`, `resetHistory`, `resetReceipt` ](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer（読み取り）; operator/admin（取り込み） |

クラスター参加機能は、コントローラー、ワーカー、およびスタンドアロンデーモンで公開されています。

| ファイル | サービスID (Netron) | メソッド数 | ロールゲート |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | 認証済み読み取りおよび管理者ステップダウン |

さらに、コアのスーパーバイザーがあります。

| ファイル | サービスID | メソッド数 | ロールゲート |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | 混合 — [デーモン](./daemon.md#rpc-surface--omnitrondaemon-service)を参照 |

デーモンはロール保護されたメトリクスファサードを公開し、Titanヘルスサービスをインポートします。

| ファイル | サービスID | メソッド数 | ロールゲート |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | viewer/コントロールプレーン読み取り（`getStorageStatus`を含む）; operator/コントロールプレーン `flush`; admin `cleanup` および `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | パブリックの `live` と `ready`、5つの詳細メソッドはコントロールプレーン読み取りアクセスが必要 |

`OmnitronMetrics` ではすべてのメソッドで認可が必要です。特定のデーモンが未認証の接続に対してどの診断メソッドを公開しているかを確認するには、`omnitron doctor` を使用してください。観測された公開状態は `auth.anonymous-surface` として報告されます。

## 命名規則 {#naming-convention}

ほとんどのサービスIDは、バージョンサフィックスのない `Omnitron<Subsystem>` のPascalCase形式を使用します。`Health@1.0.0` は例外であり、今後も名前は変更されません。このIDはNetron独自のバージョン付き形式であり、モジュールをインポートするすべてのアプリケーションに対して `@omnitron-dev/titan-health` によって宣言されているため、omnitron側で変更できるものではありません。クエリを実行する際は、サフィックスを含めて指定してください。

## `availableServices` の一覧内容 {#what-availableservices-lists}

`query_interface` が失敗すると、デーモンは自身が保持しているIDの一覧をログに出力します。その一覧はこのページの**スーパーセット**です。マネージドアプリケーションが同じNetronレジストリに独自のサービスを登録するためです。アプリケーションは、デーモン自身のサービスと並んで `TransformWorker` などを登録できます。したがって、その一覧に名前が含まれていてもデーモンサービスの証拠にはならず、このページに記載がなくても欠落の証拠にはなりません。

Netronの標準インターフェース機構を介してサービスをクエリします。

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLIおよびWebアプリも、内部ではまったく同じ方法を使用しています。デーモンサービス向けの型付きクライアントインターフェースは `@omnitron-dev/omnitron/dto/services` から公開されています（`IDaemonService`、`IProjectRpcService`、`IOmnitronAuthService`、`IOmnitronLogsService`、`IOmnitronInfraService`、`IOmnitronDeployService`、`IOmnitronNodesService`、`IOmnitronReleaseService`、`IOmnitronPipelinesService`、`IOmnitronAlertsService`、`IOmnitronFleetService`、`IOmnitronMetricsService`、`IOmnitronFlowsService`、`IOmnitronStudioService`、`IOmnitronFilesService`、`ITelemetryResetService` など）。専用のローカルUnixソケット上のプライベートな内部デーモン/ガーディアンIPCサービス（`OmnitronBackendControl`、`OmnitronExecution`、`OmnitronSupervisor`、`OmnitronPreservedDataOwner`）は、パブリックのデーモンバスには公開されません。

## サービス別概要 {#per-service-summary}

各サブセクションでは、直接呼び出せるメソッドを一覧で説明します。パラメーターおよび戻り値の完全な型定義については、`src/services/<name>.rpc-service.ts` およびそこからインポートされている `src/shared/dto/` の型を参照してください。

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

オペレーターが定義したしきい値（メトリクスが値を超えた、アプリが N 回クラッシュしたなど）に対するアラートルールと配信を管理します。

| メソッド | 効果 |
| ------ | ------ |
| `getRules()` | すべてのアラートルールを取得します |
| `createRule(...)` | 新しいルールを定義します |
| `updateRule({id, expectedRevision?, ...})` | ルールにパッチを適用します（任意の `expectedRevision` で同時編集をガードします） |
| `deleteRule({id, expectedRevision?})` | ルールを削除します（任意の `expectedRevision` を含む `AlertRuleTarget`） |
| `getEvents({ruleId?, status?, limit?})` | 発火したアラートイベントを取得します |
| `acknowledgeAlert({alertId})` | 確認済みとしてマークします（確認者は認証済みセッションから導出されます） |
| `getActiveAlerts({limit?, inboxFor?})` | 現在発火中で未解決のアラートを取得します（ユーザーごとの既読状態を投影するには `inboxFor` を渡します） |
| `markNotificationsRead({inboxFor, ids})` | ユーザーごとのアラート受信トレイの既読レシートを永続化します（`viewer` 以上） |
| `getSummary()` | 集計件数（open / acknowledged / resolved）を取得します |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

ユーザー認証、セッション管理、JWT の発行を行います。

| メソッド | 効果 |
| ------ | ------ |
| `signIn(credentials)` | セッションを開始します。JWT とセッション ID を返します |
| `validateToken({token})` | JWT を検証します。クレームを返します |
| `validateSession({sessionId})` | セッション ID を検証します |
| `refreshSession({sessionId})` | セッションの有効期限を更新します |
| `signOut({sessionId})` | セッションを破棄します |
| `getActiveSessions()` | 呼び出し元自身のアクティブなセッション一覧を取得します |
| `changePassword({oldPassword, newPassword})` | セルフサービスでパスワードを変更します |

`signIn`、`validateToken`、`validateSession`、`refreshSession`、および `signOut` はすべて `allowAnonymous` です（セッション ID またはトークンが資格情報となります）。`getActiveSessions` と `changePassword` は `@Public({ auth: true })` であり、認証済みのすべての呼び出し元が自身のアイデンティティに対して操作できます（管理者権限による制限はありません）。

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

データベースのバックアップ、リストア、スケジューリングを行います。

| メソッド | 効果 |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | 単一データベースのワンショットバックアップを作成します |
| `createArtifactBackup({project, stack, kind, bucket?})` | 1 つのスタックの `storage-objects`（明示的バケット）または `tor-keys` をキャプチャします |
| `createAllBackups(...)` | 登録されているすべてのデータベースをバックアップします |
| `createFullBackup(...)` | データベース以外の状態も含めたフルバックアップを作成します |
| `listBackups({database?})` | 利用可能なバックアップを一覧表示します |
| `restoreBackup({backupId, operationId?})` | バックアップからリストアします |
| `deleteBackup({backupId})` | バックアップファイルを削除します |
| `setSchedule({database, cron})` | 定期バックアップを設定します |
| `getSchedule({database})` | 現在のスケジュールを読み取ります |
| `listSchedules()` | 設定されているすべてのスケジュールを取得します |
| `getBackupStatus()` | 有効なデータベース転送バジェット、スケジュールの結果、次回実行予定、およびスタックのカバレッジを取得します |
| `removeSchedule({database})` | スケジュールを削除します |
| `listOperations()` | 保留中のバックアップおよびリストアのレシート（レビュー済みの不明なバックアップを含む）を一覧表示します |
| `getOperation({id})` | 保持されている操作レシートを読み取ります。存在しない場合は `null` を返します |
| `cancelOperation({id, revision})` | レビューされた正確な操作リビジョンのキャンセルを要求します |
| `reconcileOperation({id, revision})` | バックエンドの所有権が失われた後に、保持されている実行証跡を検査します。効果の再実行（リプレイ）は決して行いません |
| `acknowledgeUnknownBackup({id, revision, reason})` | 不明な結果とリストア制限を維持したまま、新しいバックアップを許可する管理者の決定を記録します（0.4.13 以降で利用可能） |

`omnitron backup` コマンドによって実行されます。読み取り操作（`listBackups`、`getSchedule`、`listSchedules`、`getBackupStatus`、`listOperations`、`getOperation`）には `viewer` が必要であり、すべての変更操作には `admin` が必要です。

操作 ID は 1 回の試行を識別します。再利用してもバックアップやリストアは再度実行されません。キャンセルや照合（reconciliation）を行う前に最新のレシートを読み取ってください。リビジョンが変更されている場合は拒否されます。キャンセルは完了が未確認の間は `cancelling` または `unknown` を返すことがあり、リストアによってすでに適用されたデータベースへの書き込みを取り消すことはありません。照合は記録された実行リソースを観測するものであり、プロセスが見つからないことから成功を推測したり、未確認の操作をリプレイしたりすることはできません。管理者レビューは認証済みアクターと正確なリビジョンを記録しますが、アーカイブを認定したりエグゼキューターを停止したりするものではありません。オンライン/オフラインのアドミッションおよび互換ランタイム要件については、[不明なバックアップのレビュー](./cli.md#backup-unknown-review) を参照してください。

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

レガシーのアプリ単位の操作レコードへの互換性アクセスを提供します。

| メソッド | 効果 |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | 拒否されます。リリース／スタックのデプロイワークフローを使用してください |
| `rollback({app, deployedBy?})` | 変更前に拒否されます。スタックワークフローを通じて以前のリリースを選択してください |
| `getHistory({app?, limit?})` | 保持されているレガシー操作レコード。ラベルはアーティファクトの証跡ではありません |
| `listDeployableApps()` | 空のリストを返します。アプリ単位のアーティファクトエグゼキューターはインストールされていません |

過去のストラテジーラベルは記録されたリクエストとして保持されており、実装されたロールアウトの証跡ではありません。

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Docker および SSH にまたがる Omnitron 管理対象ターゲットを検出します。

| メソッド | 効果 |
| ------ | ------ |
| `discoverContainers()` | ローカルの Docker をスキャンします |
| `discoverNodes({hosts})` | 指定されたホストを SSH スキャンします |
| `scanAll()` | 統合スキャンを実行します |

`omnitron discover` によって使用されます。

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Netron 上のプロセス間イベントバスです。Web アプリはライブ UI 更新のためにここを購読します。

| メソッド | 効果 |
| ------ | ------ |
| `subscribe({channels, ...})` | サブスクライバーを登録し、`subscriberId` を返します |
| `unsubscribe()` | 呼び出し元の接続が所有するサブスクリプションを解除します |
| `getStats()` | サブスクライバー数を取得します |

3 つのメソッドすべてが `viewer` を許可します。パブリッシュはデーモン内部で行われます。

型付きのチャネル定数とイベントペイロードは `@omnitron-dev/omnitron/dto/events` からエクスポートされています（`APP_EVENTS`、`INFRA_EVENTS`、`ALERT_EVENTS`、`METRICS_EVENTS`、`PROJECT_EVENTS`、`STACK_EVENTS`、`NODE_EVENTS`、`DAEMON_EVENTS` — `DAEMON_EVENTS.INBOX_CHANGED` = `'daemon.inbox_changed'` を含む —、`ALL_EVENT_CHANNELS`、`DAEMON_EVENT_TASK` = `'omnitron:event'`、および `DaemonEvent<T>` と `EventChannel` 型）：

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

ノード間フリート操作（ノード登録、ドレイン、ロール設定）を行います。

| メソッド | 効果 |
| ------ | ------ |
| `listNodes()` | 登録されているすべてのノードを一覧表示します |
| `getNode({nodeId})` | 1 つのノードを検査します |
| `getSummary()` | 集計ヘルス／件数を取得します |
| `registerNode(registration)` | フリートにノードを追加します |
| `removeNode({nodeId})` | ノードを削除します |
| `setRole({nodeId, role})` | ノードの昇格／降格を行います |
| `drainNode({nodeId})` | エンドポイント配置の保留を設定します（`{ success, drainRevision }`）。実行中のプロセスは稼働したままになります |
| `resumeNode({nodeId, drainRevision})` | ノードに最新のハートビート（`<= 30s`）があり、`drainRevision` が一致する場合に配置の保留を解除します（`operator`） |
| `releaseOfflineNode({nodeId, drainRevision})` | オフラインノードの配置の保留を解除し、オフラインとしてマークします（`admin`） |

読み取り操作（`listNodes`、`getNode`、`getSummary`）には `viewer` が必要です。インベントリ更新と配置の保留（`registerNode`、`removeNode`、`setRole`、`drainNode`、`resumeNode`）には `operator` が必要であり、`releaseOfflineNode` には `admin` が必要です。スケジューラーは自身の登録に対してローカルの生存状態（liveness）を記録します。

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
| `listContainers({owner?}?)` | すべての管理対象コンテナ（任意の `owner` フィルター付き）を一覧表示します |
| `getConnectionInfo({service, project?, stack?})` | 論理サービスに対して解決されたホスト／ポート／資格情報を取得します |
| `getContainerLogs({container, expectedContainerId?, tail?})` | 1 つのコンテナのログ末尾を取得します |
| `startContainer({container, expectedContainerId?})` | 管理対象コンテナを起動します（`ManagedContainerTarget`） |
| `stopContainer({container, expectedContainerId?, timeout?})` | 管理対象コンテナを停止します（`ManagedContainerTarget`） |
| `removeContainer({container, expectedContainerId?})` | 管理対象コンテナを削除します（`ManagedContainerTarget`） |
| `reviewStack` | 調整（reconcile）を行わずに、保持のために既存のスタックインフラストラクチャを検査します |
| `provisionStack` / `inspectHostServices` | 実行ホスト上のインフラストラクチャを調整または検査します |
| `observeHostStartup` | コマンドライン、ログ、資格情報を読み取ることなく、選択されたホストユニットをポーリングします |
| `selectGatewayModule` | 受信側の停止下で、保持されたゲートウェイ上のレビュー済み Lua モジュールを検証して選択します |
| `configureHostIngress` / `getHostIngress` | Ingress の所有権を設定するか、設定済み／観測済みの状態を読み取ります |
| `checkHostIngress` / `validateHostIngress` | 提案された変更を検査し、パブリッシュ入力を検証します |
| `applyHostIngress` / `removeHostIngress` | 世代チェック付きで所有者の Ingress をパブリッシュまたは削除します |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | 期待される世代を使用して所有者を復元するか、テイクオーバーをロールバックします |
| `recoverHostIngress` | 中断された Ingress パブリッシュをリカバリします |
| `observeStorage` / `storageActivity` | ローカルストレージの余裕容量、マウント制限（`readyDecline?`）、およびアクティブ／一時停止中のストレージバッチ予約を読み取ります（`CONTROL_PLANE_READ_ROLES`） |
| `storageStatus` / `guardStorageDecline` / `reserveStorage` / `submitStorage` / `settleStorage` | 有界コントローラーストレージバッチチケットの検査、未承認の辞退（decline）のガード、予約、送信、および決済（settle）を行います（`CONTROL_PLANE_ROLES`）。`storageStatus(scope)` は任意の `declineId` および `headroom` スナップショット ID（`StorageStatusRequest`）を受け取り、`headroom`、`declineCheck`、`declineGuard`、`lastDeclineGuard`、および `declineAfterMs` を報告します。`guardStorageDecline` は、未承認の辞退後に古いコントローラーが 2 回目の書き込みを受け入れるのを防ぎます。`observedSettlement: true`、`jobVersion` / `withdrawalDigest` バインディング（`outstandingVersionDigest`、`outstandingTopology`、`declined`、`recovered`）、書き込み後の新しい `settleStorage({ ticket, outcome, snapshot?, recovery? })`、および `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, release?, ticket? })` による未請求の取り下げをサポートします |

Viewer はインベントリとログを読み取ることができます。コンテナの起動、停止、削除にはオペレーターまたは管理者権限が必要です。接続詳細、プロビジョニング、ホスト検査、およびゲートウェイ選択では、オペレーター、管理者、および認証済みマシンが許可されます。Ingress 設定、テイクオーバーのロールバック、およびリカバリには `admin` または `service_role` が必要です。サービス資格情報では、その資格情報を許可するメソッドのみが付与されます。

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Kubernetes 連携です。

| メソッド | 効果 |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Pod 一覧を取得 |
| `getPod({name, namespace?})` | 単一の Pod を取得 |
| `deletePod({name, namespace?})` | Pod を削除 |
| `getPodLogs({name, namespace?, tail?})` | ログの末尾を取得 |
| `listDeployments({namespace?})` | Deployment 一覧を取得 |
| `scaleDeployment({name, replicas, namespace?})` | スケーリング |
| `restartDeployment({name, namespace?})` | ローリング再起動 |
| `listServices({namespace?})` | Service 一覧を取得 |
| `execInPod({pod, command, namespace?})` | Pod 内でコマンドを実行 |

`omnitron k8s ...` から実行されます。すべてのメソッドで `admin` 権限が必要です。

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

ログのクエリおよびストリーミングを行います。

| メソッド | 効果 |
| ------ | ------ |
| `queryLogs({app?, appPrefixes?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | ログをフィルタリング |
| `getLogStats()` | アプリごとのログサイズとローテーション統計を取得 |
| `getIngestionStats()` | 取り込み数／ドロップ数の合計およびバッファ深度を取得 |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | 直近 `tail` 件のエントリを古い順に取得（デフォルト 100） |
| `readLocalLaunchLogs({handles, ...})` | 確定済みハンドルと起動ウィンドウに対して受信先ローカルの `logs` データベース行（`nodeId IS NULL`）をページ取得（`service_role`） |

`omnitron logs` は `queryLogs` または `streamLogs` を呼び出します。全文検索フィルターは `grep` ではなく `search` である点、また `streamLogs` はポーリング方式であり、現在時刻までの 1 ページを返すだけでサブスクリプションを開いたまま保持しない点に注意してください。

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

`OmnitronNodes` を使用して、登録済みマシンの確認、ヘルス履歴の調査、またはソフトウェアの管理を行います。操作順序については、[Linux 配信とリカバリ](./cluster.md#linux-system-delivery)を参照してください。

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
| システム配信と有効化 | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `completeSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `sealSystemPreparation`, `revalidateSystemPreparation`, `transitionSystemPair`（`prepare`/`apply`/`recover`/`observe-prepare`/`observe`/`observe-external`） |
| ユーザーマネージャーペア更新（admin） | `inspectUserEnrollment`, `prepareUserPair`, `placeUserOperator`, `importUserPair`, `transitionUserPair` |
| アップグレード | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| マネージドバックエンドのロールアウト | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout`（`KernelRolloutTarget` 上の `preflightSelectionRevision` を公開） |

Web アプリが緑・黄・赤の稼働率バーを描画するために使用するアップタイムバー機構を含みます。

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Console、CLI、およびローカル MCP で共有される Xec およびシェル自動化機能です。Omnitron 0.4.13 以降、`prepareRun`、`startRun`、`resumeRun`、`reconcileRun`、および呼び出し元が生成する安定した実行 ID は、単一の永続実行コントラクトを共有します。すべてのメソッドで `admin` 権限が必要であり、ヒューマンセッションはサービス境界で再検証されます。変更操作は、有効になる前に監査インテントを記録する必要があります。

| メソッド | 効果 |
| ------ | ------ |
| `createPipeline(definition)` | パイプラインを定義 |
| `updatePipeline({id, definition, expectedRevision})` | ID と実行履歴を保持したまま、レビュー済みの定義を条件付きで置換 |
| `getPipeline({id, workspace?})` | 1 件のパイプライン、そのリビジョン、および条件付き更新の可否を取得 |
| `listPipelines(query?)` | 登録済み定義の一覧を取得（任意のページネーション／フィルタークエリ対応） |
| `listWorkspace({project, stack?, limit?})` | 選択したワークスペースの定義と過去の実行サマリーを返却。定義は現在のターゲットを使用し、実行はアドミッション時に記録されたターゲットを使用します。 |
| `deletePipeline({id})` | パイプラインを削除 |
| `prepareRun({runId, id, expectedRevision, params?})` | 実行せずに安定したリクエストを永続化 |
| `startRun({runId, expectedDigest, params?})` | レビュー済みリクエストを一度だけクレーム、または既存のレシートを回復 |
| `resumeRun({runId, expectedDigest, params?})` | 完了済みの処理を保持し不確実な影響をブロックしつつ、レビュー済みチェックポイントを再開 |
| `reconcileRun({runId})` | ディスパッチを行わずにリモート起動レシートを検査し、ターゲットの収束状態または不明な結果を保持 |
| `executePipeline({runId, id, expectedRevision, params?})` | 同じ安定した実行 ID コントラクトを通じて準備および開始を実行 |
| `cancelRun({runId})` | キャンセルを要求して所有中の実行を待機し、`{ success, status?, unconfirmed? }` を返却 |
| `getRunStatus({runId})` | ステップごとの上限付き出力、`remoteOutcome?: 'completed' \| 'unconfirmed'`、および診断情報を含む 1 件の実行を取得 |
| `listRuns({pipelineId?, limit?})` | 上限付きの履歴サマリー（ステップ出力およびパラメーターは除外） |
| `inspectPhysicalRestore({project, stack, ...})` | 物理 PostgreSQL リストアのリハーサルおよびその記録された証跡を検査 |

実行制限、リビジョンレビュー、キャンセル、および障害復旧については、[Xec 自動化](./automation.md)を参照してください。`kind: "release"` ステップは `PipelineReleaseTarget`（登録済みのプロジェクト、スタック、アプリ、プロデューサーアーティファクト ID、およびパッケージ相対のコンパイル済みエントリー）を保持します。検証済みの常駐オーナーが実行ファイルを提供します。試行ごとの `PipelineReleaseExecution` レコードは、観測されたインストールおよびオーナーの証跡を保存された定義とは分離して保持します。[ピン留めされたリリースステップ](./automation.md#execute-a-pinned-release)を参照してください。子プロセスは信頼できないエージェントコード向けのサンドボックスではありません。

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` は管理者専用です。制限付きの子プロセスでブートストラップ宣言を取得し、最後に成功したスナップショットを永続化します。`refreshed` とアプリケーションごとの `failures` を返し、失敗時には以前のメタデータを保持します。閲覧者（`viewer`）向けの `getTopology` および `getTopologyWorkspace` は、ブートストラップコードをインポートせずに宣言ソース、取得時刻、カバレッジ警告を報告します。[宣言カバレッジ](./topology.md#declaration-coverage)を参照してください。

`inspectInstalledArtifacts({ project, stack })` は明示的な閲覧者操作です。保持されているアーカイブのハッシュおよびバイト数をリリースカタログと比較し、変更されたインストール済みエントリポイントとフレームワークのビルドメタデータを報告します。また、起動レシートは一切作成しません。ノード側の対応メソッドである `OmnitronDaemon.inspectInstalledArtifacts({ names })` は、正規の所有者インベントリキーを受け取り、人間の閲覧者に加えて認証済みのクラスターサービス ID を許可します。どちらも読み取り専用かつ制限付きであり、ステータスポーリングには含まれません。[リリースの証跡](./releases.md#understand-what-is-built-and-what-is-running)を参照してください。

`diagnoseStack({ project, stack })` は閲覧者操作です。アプリケーションのブートストラップをプロビジョニングまたはインポートすることなく、タイムスタンプ付きの前提条件チェック、予定されている変更、および明示的な未検証カバレッジを返します。インポートされた設定名は Start と同じランタイムスコープに解決され、レポートには公開されているプロジェクト名とスタック名が保持されます。同時に読み取りを行うクライアントは、進行中の検査を共有します。[起動前の準備状況](./console.md#stacks)を参照してください。

プロジェクトおよびスタックレジストリは、リリースチェック、アカウント操作、インフラストラクチャの所有権、およびノードごとのライフサイクルレシートを公開します。

| メソッドカテゴリ | メソッド |
| --------------- | ------- |
| プロジェクト | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| プロジェクトのアプリとトポロジー | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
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

`reviewReleaseMigrations` および `migrateRelease`（管理者専用）は、プログラムごとの台帳を使用して、保持されている PostgreSQL バインディングに対して準備済みのローカルリリースマイグレーションをレビューおよび実行します（`reviewStackMigrations`/`migrateStack`/`getStackMigration` では拒否されます）。`dispatchReviewedRelease`（管理者専用）は、再開可能なリリースディスパッチ用に1回限りのコントローラー試行カウンターをバインドします。`checkRelease`/`deployReviewedRelease` は `infrastructure: 'preserve'` の下で `applicationChange`（`{ add }` または `{ returnOf }`）を受け付け、`stackMaintenance` はさらに、`userHold` を伴うレビュー済みのユーザーペアメンテナンスアクション `'review' | 'hold' | 'verify' | 'release'` をサポートします（`UserMaintenanceReceipt` と `holdReview` を返します）。

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })` は管理者専用です。`review` を指定しない場合、マウントされたチェックアウトおよび保持されたコンテナに対して、2つの異なる40文字の Git コミット間における単一の `lua/*.lua` の変更に対するローカル作業ツリーのゲートウェイリロードをプレビューします（`operation: 'reload'` または `'adopt'`）。`retainedStop`（無効化されたローカルスタック上の現在完了している `--keep-infrastructure` 停止の小文字 v4 UUID）を渡すと、アプリケーションを起動せずにコールドチェックアウトゲートウェイをレビューします（`savedStart: null`、`launch: 'separate-review-required'`）。返された64文字の SHA-256 `review` ダイジェストを渡すと、その正確な遷移を適用し、ローカルパス、ファイル内容、またはワーカーの観測結果を記録せずに `project.infrastructure.reload-gateway`（存在する場合は `retainedStop` を含む）を監査ログに記録します。

`reviewGatewayPreparation` および `retryPublishedApplications`（いずれも管理者専用）は、直接のゲートウェイアップロードが拒否された後のレビュー済みリカバリを調整します。`reviewGatewayPreparation` は、ホストリース下でインストール済みアプリケーションツリーの両方、ダイレクトセレクター、サービング世代、および拒否の証跡を検証し、`{ gatewayReview }` を返します。`gatewayReview` を `retryPublishedApplications` に渡すと、アプリケーションの再インストール、セレクターの変更、またはゲートウェイのリロードを行わずに、静的ファイルのみの再試行を1回実行します。

`updateProject({ name, path })` は、プロジェクト名、登録履歴、有効化されたスタック設定、およびワークスペース名前空間を保持したまま、登録されている場所を変更します。ディレクトリのベース名は名前変更のリクエストではありません。プロジェクトを別のリリースディレクトリに移動する前に、実行中または起動中のスタックを停止してください。設定は次回の起動時に新しいパスから再読み込みされます。パスが拒否された場合、登録は変更されません。更新にはイミュータブルなリリースディレクトリを使用してください。ミュータブルな `current` シンボリックリンクを使用すると、プロセス定義とインストール済みパッケージの ID が一致しなくなるおそれがあります。

ロール: すべての読み取り操作（`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`）は `viewer` に制限されます。`startStack`、`stopStack`、`resumeInstalledStack` は `operator` に、プロジェクト CRUD（`addProject`, `updateProject`, `removeProject`）およびスタック CRUD（`createStack`, `deleteStack`）は `admin` に制限されます。ターゲット変更操作（`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`）にも `admin` が必要です。これらは実行可能なデプロイ設定ではなく、ターゲットの意図を永続化します。[ワークスペース契約](./topology.md)を参照してください。

`reviewStackStop({ project, stack, keepInfrastructure? })` および `stopStack({ project, stack, review?, keepInfrastructure? })` は、同じ厳格なブール値モードを共有します。省略または `false` の場合、アプリケーションの停止後にスタックのコンテナを削除します。`true` の場合、コンテナとその所有権を保持します。文字列、数値、および `null` は無効です。このモードはレビューダイジェスト、ノードプラン、および署名付きクラスター許可証の一部であり、切り替えるとレビューは無効になります。確定した保持レシートには、`keepInfrastructure: true`、`keptContainers`、および空の `removedContainers` リストが記録されます。公開される `stopOperation.keepInfrastructure` は、ページおよびバックエンドの再読み込みをまたいで選択されたモードを引き継ぎます。保持モードではリリース選択が維持されますが、完全停止と同様にアプリケーションの自動起動は無効になります。これにより管理者専用の実行パスが追加されたり、閲覧者に変更権限が付与されたりすることはありません。

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

暗号化されたシークレットの CRUD です。

| メソッド | 効果 |
| ------ | ------ |
| `get({key})` | 1件を復号して読み取ります |
| `set({key, value})` | 暗号化して保存します |
| `delete({key})` | 削除します |
| `list()` | キーの一覧を取得します（値は非表示） |
| `generate({key, bytes?, encoding?})` | ランダムなシークレットを生成して保存し、平文は返しません |
| `copy({from, to})` | 平文を公開せずにボルトのキー間でシークレットをコピーします |

常に `admin` ロールに制限されます。

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

デーモン間の状態同期です（サービス間通信であり、クラスターモードで使用されます）。

| メソッド | 効果 |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | 保留中の同期データをプルします |
| `issueAlertDrill()` | 認証済みコントローラー向けに、ワーカー上でマーク付きのテストインシデントをキューに入れます |
| `inspectAlertDrill(ticket)` | 元のチケットに対するワーカーの証跡を読み取ります。両方の訓練メソッドには `service_role` が必要です。 |
| `ackDrained({ids, receipt?})` | 呼び出し元が永続的に取得した内容を確認応答します |
| `getSyncStatus()` | 現在の同期状態です |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | 保持されている履歴メトリクスの制限付きページを読み取ります。管理者またはサービス ID が必要です |
| `acknowledgeReconciliation({proofs})` | ペイロードにバインドされたデータベース証明に対して、保持されている証跡を確定します（サービス ID のみ） |

`drainBuffer` と `readUnverifiedMetrics` は管理者および認証済みマシンを受け付けます。ドレインされたバッチの確認応答や履歴証跡の確定を行えるのは `service_role` のみです。管理者は、コントローラー上の `OmnitronNodes.reconcileNodeMetrics` を通じてレコードの検査および修復を行います。デフォルトでは検査が実行され、修復するには `restore: true` を渡します。コントローラーは各バッチを認証済みノード接続にバインドします。すべての Console 読み取りロールおよび認証済みマシンは `getSyncStatus` を呼び出すことができます。

本番環境でのレプリケーションでは、マスターの認証済みメッシュ接続を使用して、各スレーブから `drainBuffer` バッチをプルします。マスターは `ackDrained` を呼び出す前にバッチを取り込みます。保留中のエントリは確認応答されるまで再試行可能です。拒否されたエントリは保留のままになります。恒久的に破棄されたエントリはエラーとしてログに記録され、明示的に確認応答されます。

レプリケーションを診断する際は、保留中のエントリ、最後の確認応答、ノードの到達可能性、およびメッシュログを調査してください。読み取り値が取得できない場合は「不明」であり、バックログが空であることを意味するものではありません。

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

ホストインベントリです。

| メソッド | 効果 |
| ------ | ------ |
| `getSnapshot({ fresh?, section? }?)` | ホストの CPU、メモリ、マウント、外部インターフェース、コンテナ、および実行中のデーモンを取得します。キャッシュされたスナップショットが古くなっている場合、フレッシュな読み取りは1回の共有収集が完了するまで待機します。軽量な `DiskSnapshot` を取得するには `{ fresh: true, section: 'disks' }` を渡します。 |

Web アプリケーションは、ホスト情報カードにこれを使用します。

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| メソッド | ロール | 効果 |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | マスター上の認可されたリーダーおよびマシンピア向けのリレー統計情報 |
| `previewReset({ scope })` | `admin` | 対象テーブルのサイズをプレビューし（`TelemetryResetPreview`）、2 分間有効な 1 回限りのレビュー UUID を発行 |
| `resetHistory({ scope, review })` | `admin` | バインドされたレビューを検証し、選択したテーブルをトランケートして、単一のトランザクション内で `telemetry.reset` 監査レシートをコミット（`TelemetryResetResult`） |
| `resetReceipt({ scope, review })` | `admin` | 確認応答が失われた後に、コミット済みの `TelemetryResetResult`（または `null`）を参照 |

ワーカーはログおよびメトリクスのレプリケーションに認証済みの `OmnitronSync` プロトコルを使用し、コントローラーがコミット済みデータを確認応答します（[レプリケーションの証跡](./cluster.md)を参照）。

リセット操作には、監査ストレージが有効な PostgreSQL コントローラーが必要です（ワーカー／スレーブおよび SQLite のみのデーモンは拒否します）。各レビューは呼び出し元の `userId`、`sessionId`、`scope`（`'metrics' | 'logs' | 'both'`）、およびデータベース／テーブルの識別子（`oid` と `pg_relation_filenode`）にバインドされ、120 秒後に有効期限が切れるとともに、データベース実行の開始前に消費されます。

共有 DTO およびランタイム型ガードは `@omnitron-dev/omnitron/dto/services` からエクスポートされています：`ITelemetryResetService`、`TelemetryResetScope`、`TelemetryResetKind`、`TelemetryResetPreview`、`TelemetryResetResult`、`telemetryResetKinds`、`isTelemetryResetScope`、`isTelemetryReview`、`isTelemetryResetPreview`、および `isTelemetryResetResult`。[`omnitron telemetry reset`](./cli.md#telemetry-reset) および[テレメトリ履歴のリセット](./observability.md#resetting-telemetry-history)を参照してください。

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

コントローラー、ワーカー、およびスタンドアロンデーモンはそれぞれの参加状況を報告します。登録済みのコントローラーはさらに PostgreSQL リースを報告します。

| メソッド | 効果 |
| --- | --- |
| `getClusterState()` | 権限、理由、永続エポック、リースの鮮度、観測されたリーダー、およびピア数 |
| `stepDown()` | ローカルで降格し、このコントローラーのエポックを解放 |
| `isLeader()` | このノードが確認済みの有効なリースを保持しているかどうか |

すべての読み取り操作には、viewer／operator／admin またはコントロールプレーンのサービスアイデンティティが必要です。降格（step-down）には管理者権限が必要です。以前の匿名投票メソッドおよびハートビートメソッドは削除されました。リースの観測はリモート効果に対するフェンスにはなりません。[クラスターコーディネーション](./cluster.md)を参照してください。

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

分散トレースの取り込みとクエリ。

| メソッド | 効果 |
| ------ | ------ |
| `ingestSpan(span)` | 単一のスパンをプッシュ |
| `ingestBatch({spans})` | 複数のスパンをプッシュ |
| `getTrace({traceId})` | 1 件のトレースを取得 |
| `queryTraces(filter)` | サービス／オペレーション／所要時間／タグ／時間範囲でフィルタリング |
| `getServiceMap()` | 導出されたサービス呼び出しトポロジを取得 |

## 認証ロールのまとめ {#auth-role-recap}

| ロール        | メンバー                            | 主な権限 |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | 読み取り専用の参照 |
| `operator`  | `operator`, `admin`                | ライフサイクル管理＋スケーリング |
| `admin`     | `admin` のみ                       | 任意の実行、自動化、SSH、シャットダウン、シークレット、ロール変更 |
| anonymous   | ソケットアクセス権を持つ任意のユーザー | `ping` および公開サインイン／セッションエンドポイント |

同じサービス上のメソッドでも、必要なロールは異なる場合があります：
- `OmnitronAuth.signIn` は匿名アクセスですが、`OmnitronAuth.getActiveSessions` は認証済みの呼び出し元（`@Public({ auth: true })`）を必要とし、呼び出し元自身のアイデンティティに対して動作します（admin 限定ではありません）。
- `OmnitronProject.listProjects` は viewer、`OmnitronProject.startStack` は operator、`OmnitronProject.deleteStack` は admin が必要です。

## コードからのサービスのクエリ {#querying-a-service-from-your-code}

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

URL を置き換える（`tcp://server:9700`）だけで、同じコードがリモートデーモンに対しても動作します。`@omnitron-dev/omnitron/dto/services` はさらに、`isLostRpcAcknowledgement`（曖昧なトランスポート損失と確定した RPC 拒否を区別）、`LONG_REQUEST_TIMEOUT`、`FIRST_WRITE_PHYSICAL_TIMEOUT_MS`、`readSystemSnapshot`、`runtimeRoleVersions`、`defaultProjectStarterNeeds`、`isProjectStarterNeeds`、`projectStarterOptions` などの共有コントロールプレーンヘルパーもエクスポートしています。

### リクエスト専用のブートストラップ宣言 — `defineRequestOnly` {#define-request-only}

封印されたブートストラップアーティファクトが、明示的な検証まで副作用を伴うバックグラウンドタスクを遅延させながら、シフトしたポートオフセットでリクエストを受け付ける必要がある場合は、`@omnitron-dev/omnitron` の `defineRequestOnly(input, spec)`（`RequestOnlyDefinition`、`RequestOnlySpec`）を使用してその定義をエクスポートします。これにより、リスナーポートや公開トポロジを持たないバックグラウンド専用モジュールが除外され、`spec.portOffset` が適用され、ライフサイクルフックが封印されるため、メタデータリーダーや通常のプロセス所有者が誤って遅延ワーカーを起動できなくなります。

## アンチパターン {#anti-patterns}

- **RBAC なしでパブリック TCP プレーン上の変更系メソッドを呼び出すこと。** operator レベルのメソッドはアプリケーションの状態を変更するため、適切な認証の背後でのみ公開してください。
- **RPC で長時間実行される呼び出しを行うこと。** 一部のメソッド（デプロイやバックアップの復元など）は数分間実行されることがあります。RPC を長時間保持する代わりに、fire-and-forget パターン（実行を開始し、ステータスをポーリングする）を推奨します。
- **未認証のテレメトリをデーモンに送信すること。** マネージドワーカーはレプリケーションエントリをアウトボックスに保持します。登録済みノードとその永続化レシートを通じて配信を監視してください。
- **`OmnitronSync` をパブリック API として扱うこと。** これはデーモン間の内部配管であり、リリース間で予告なく仕様が変更される場合があります。

## リリースおよび監査サービス {#release-and-audit-services}

`OmnitronRelease` は `preflight`、`list`、`get`、`getLog`、`builds`、`getBuild`、`previewTests`、`build`、`stopBuild`、`prune`、`attest`、`attestOnNode`、および `deployments` を提供します。オペレーターはビルドを開始する前に `previewTests` を使用して、指定したプロジェクトリビジョンでのテスト選択内容を検査できます。`projectCommit` と `testBase` はどちらも小文字の 40 文字 SHA-1 または 64 文字 SHA-256 のフル Git OID を受け付け、同じオブジェクト形式を共有している必要があります。`prune`（admin 専用）はオプションの `project` スコープを受け付け、監査履歴とともにアクティブなスタック選択（`selectedRelease`、`launchConfirmation`、`deploymentOperation.release`/`rollbackRelease`、およびワーカーまたはコンシューマーの証跡）を保護し、レガシーな `apply: true` を拒否して、アーティファクトを削除する前にプレビューが返す 64 文字の 16 進数 `review` ダイジェストを要求します。コントローラーのデフォルトのプライベートリリースストアでは（`OMNITRON_RELEASES_DIR` が未設定で、アクティブまたはキュー済みのビルドがない場合）、確定済みのアプリケーションデプロイ時に、ロールバック対象、`statics/` ゲートウェイパス、マニフェストアイデンティティ、および準備ログを保持したまま、未参照の古いアプリケーションアーカイブも自動的にリタイアします（`release.retention.archived` または `release.retention.deferred` 監査エントリを記録します）。ビルド実行およびアーティファクトの状態は、デプロイ履歴とは別個に管理されます。ワークフローについては[リリースと検証](./releases.md)を参照してください。

`OmnitronAudit` は `available` と `list` を公開しており、どちらも管理者権限に制限されています。空の結果を「操作が実行されなかった証拠」として解釈する前に、まず利用可能性（`available`）を確認してください。監査証跡には、コントロールプレーンの変更を誰が要求したかとその結果が記録されます。

## Console 管理および SSH {#console-administration-and-ssh}

`OmnitronAccess`：`describe`、`listUsers`、`createUser`、`setRole`、`revokeSessions`。トランザクション、監査、および失効については [Console アクセス](./access.md)を参照してください。

`OmnitronTerminal`：`capabilities`、`inspectHost`、`trustHost`、`open`、`list`、`read`、`write`、`resize`、`close`。所有権、ホスト検証、および有界バイナリ I/O については [SSH ワークスペース](./terminal.md)を参照してください。どちらのサービスもマスター上に登録されており、アプリケーションのユーザー管理 API ではありません。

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
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin ＋ ライブの人間セッション／信頼されたローカル CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 2 | 認証済みのメッシュサービスアイデンティティ |

`OmnitronFiles` はマスター専用の管理者 API です：`roots`、`archiveFormats`、`list`、`stat`、`readText`、`readChunk`、`saveText`、`mkdir`、`rename`、`trash`、`trashList`、`restore`、`beginUpload`、`uploadChunk`、`uploadStatus`、`finishUpload`、`acknowledgeUpload`、`abortUpload`、`copy`、`transfers`、`stackNodeTransfers`、`controlTransfer`。各呼び出しは人間の権限を再検証し、変更操作およびコンテンツの読み取りには監査インテントが必要です。

`OmnitronFileNode` は各ノード上で動作し、認証済みのコントロールプレーンサービスピア（`service_role`）専用に `invoke`（OS アクセス、プライベートステージング、および永続書き込みレシート向けの v1 型付きファイルプロトコル）と `confirmArchiveRetirement`（確定済みのリリース昇格後にリタイアされた転送アーカイブを検証するスレーブ専用の受信側通知）を公開します。これはブラウザーやアプリケーション向けの RPC プロキシではありません。[ファイルワークスペース](./files.md)を参照してください。


`OmnitronProject` の受信側の停止、再開、ルーティング、およびハンドオフ操作は、認証済みのマシン資格情報のみを受け付けます。`stopStack` と `resumeInstalledStack` はオペレーターに代わってこれらを調整します。ノードは効果を適用する前に所有権とアドミッションを検証します。その永続レシートは、トランスポートの中断後でもコントローラーから参照できます。

`OmnitronProject` はまた、6 つのメソッド（`planPreservedMigration`、`preservedMigrationEnrollment`、`reviewPreservedMigration`、`applyPreservedMigration`、`preservedMigrationStatus`、`receivePreservedMigration`）を通じてレビュー済みの追加的 PostgreSQL マイグレーションを調整し、ライターフェンシングと結果の永続化を、受信側の独立したローカル Unix ソケットサービス `OmnitronPreservedDataOwner`（`@omnitron-dev/omnitron/recovery-review` の `serveMigrationDataOwner`）に委譲します。さらに `OmnitronFlows` は、Netron 経由でプライベート受信トレイの既読レシート（`daemon.inbox_changed`）を同期するために、`OmnitronAlerts.markNotificationsRead` と並んで `markNotificationsRead`（および `notifications` 上の `inboxFor`）を公開しています。`OmnitronInfra` 上のコンテナ変更操作は `ManagedContainerTarget`（`expectedContainerId`）を受け取るため、古いアクションが再作成されたコンテナに対して作用することはありません。[レビュー済みの追加的 PostgreSQL マイグレーション](./migrations.md#reviewed-additive-postgres-migrations)を参照してください。

## 関連項目 {#see-also}

- [Daemon](./daemon.md) — `OmnitronDaemon` サービスおよび認証モデル
- [アーキテクチャ](./architecture.md) — これらのサービスが配置される場所
- [CLI](./cli.md) — ほとんどのコマンドがここの 1 つのメソッドに直接対応
- [Console](./console.md) — Web アプリは同じサービスを使用
