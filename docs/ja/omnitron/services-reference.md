---
sidebar_position: 6
id: "ja/omnitron/services-reference"
slug: "/ja/docs/omnitron/services-reference"
title: "サービスリファレンス"
description: "デーモンが公開するすべてのRPCサービス ― サービス名、メソッド、ロールの一覧です。"
locale: "ja"
canonicalId: "omnitron/services-reference"
canonicalSha256: "ecea13d294b35ed3"
---

# サービスリファレンス {#services-reference}

以下の[インデックス済みソース](../reference/api-index.mdx)からサービスIDと公開メソッド数を確認できます。クライアントがどの呼び出しを実行できるかは、ロール、トランスポート制限、および有効化されているモジュールによって決まります。ローカルの管理者と登録済みのピアは、フロー転送をレビューする際にそれぞれ異なるサービスを使用します。[デーモン認証](./daemon.md#auth-flow)

サンプルパスを別途取得したOmniソースのチェックアウト先に置き換え、ウェブサイトリポジトリのルートからこのページを再確認してください。

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

このチェックは、デーモンおよびインポートされたTitanヘルスサービスから各サービスクラスとその独自の `@Public` メソッドを読み取り、表の内容と比較します。[ソースのチェックアウト手順](../community/contributing.md#work-on-the-documentation)を参照してください。

## クイックインデックス {#quick-index}

| ファイル | サービスID (Netron) | メソッド数 | ロールゲート（代表例） |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | コントロールプレーンの読み取り（ステータス）、ローカルUnix管理者（制御アドレスおよびConsole公開） |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer（実効権限）+ admin（アカウント） |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + ライブの人間セッション / 信頼済みローカルCLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer（読み取り + 自身の既読レシート）+ operator（変更） |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | 混在（`allowAnonymous` 5件、認証必須 2件） |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer（読み取り）+ admin（変更） |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer（履歴）+ operator（デプロイ/ロールバック） |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer（購読、購読解除、統計） |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | viewerによる読み取り、およびoperatorによるインベントリ変更 |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | operatorはグラフのプレビューとルーム提案の送信を行います。管理者は有効化、配信、および既読レシートを管理します。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | 管理者が準備、招待、失効、配信、および受信側コントローラーのレシート確認を行います。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | ピアのプローブおよびレシートに対する登録済みサービスIDと転送許可 |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | viewerによるインベントリ確認、operatorによるコンテナ制御、制限付きのホストおよびゲートウェイ操作 |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | ログクエリと統計はviewer、`readLocalLaunchLogs` は `service_role` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | viewerによるインベントリ確認、operatorによるバンドル操作、adminによる修復・訓練（drill）・システム遷移 |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | 各操作は登録済みID、署名、またはセレモニー固有の証明を検証します。[オーナーリカバリ](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + ライブの人間セッション / 信頼済みローカルCLI |
| `project.rpc-service.ts` | `OmnitronProject` | 88 | viewerによる読み取りとレビュー、operatorによる起動/停止、管理者による登録・ローカルゲートウェイのリロード・レビュー済み追加的PostgreSQLマイグレーション・マシン資格情報受信プロトコルの管理 |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | viewerによるインベントリ確認、operatorによるテストプレビュー・ログ・ビルドおよびアテステーション、adminによるプルーニングとオーバーライド |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | プライベートなローカルUnixソケット経由のインスタンス管理者 |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | operatorによるルーム操作、ターンスコープのツール、およびローカル接続されたアダプター |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | コントロールプレーンの読み取り、制限付き修復、およびマシン専用の訓練（drill）操作 |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`、[`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer（読み取り）、operator/admin（取り込み） |

クラスターへの参加機能は、コントローラー、ワーカー、およびスタンドアロンデーモンで公開されています。

| ファイル | サービスID (Netron) | メソッド数 | ロールゲート |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | 認証済みの読み取りおよび管理者のステップダウン |

さらに、コアスーパーバイザーがあります。

| ファイル | サービスID | メソッド数 | ロールゲート |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | 混在 — [デーモン](./daemon.md#rpc-surface--omnitrondaemon-service)を参照 |

デーモンはロールで保護されたメトリクスファサードを公開し、Titanヘルスサービスをインポートします。

| ファイル | サービスID | メソッド数 | ロールゲート |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | viewer/コントロールプレーン読み取り（`getStorageStatus` を含む）、operator/コントロールプレーン `flush`、admin `cleanup` および `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | `live` と `ready` は公開、詳細な5つのメソッドはコントロールプレーン読み取りアクセスが必要 |

`OmnitronMetrics` はすべてのメソッドで認可を必要とします。特定のデーモンが未認証の接続に対してどの診断メソッドを公開しているかを確認するには、`omnitron doctor` を使用してください。観測された公開状態は `auth.anonymous-surface` として報告されます。

## 命名規則 {#naming-convention}

ほとんどのサービスIDは、バージョンサフィックスなしの `Omnitron<Subsystem>` のパスカルケース形式を使用しています。`Health@1.0.0` は例外であり、今後も名前が変更されることはありません。このIDはNetron独自のバージョン付き形式であり、このモジュールをインポートするすべてのアプリケーション向けに `@omnitron-dev/titan-health` によって宣言されているため、Omnitron側で変更できるものではありません。クエリを実行する際はサフィックスを含めて指定してください。

## `availableServices` の一覧内容 {#what-availableservices-lists}

`query_interface` が失敗すると、デーモンは自身が保持しているIDをログに出力します。そのリストはこのページの**スーパーセット（上位集合）**です。管理対象アプリケーションは、同じNetronレジストリに独自のサービスを登録します。たとえば、アプリケーションはデーモン独自のサービスと並んで `TransformWorker` を登録できます。したがって、そのリストに名前が含まれていてもデーモンのサービスである証拠にはならず、このページに記載がなくても欠落があるわけではありません。

Netronの標準インターフェース機構を介してサービスをクエリします。

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLIおよびWebアプリも内部ではこれとまったく同じ処理を行っています。型付きクライアントインターフェースは `@omnitron-dev/omnitron/dto/services` サブパスから公開されています（`IDaemonService`、`IProjectRpcService`、`IOmnitronAuthService`、`IOmnitronLogsService`、`IInfraService`）。その他のサービスは `queryInterface(serviceId)` を通じて型なしでクエリできます。

## サービス別の概要 {#per-service-summary}

各サブセクションでは、直接呼び出せるメソッドを一覧にしています。パラメーターと戻り値の型の詳細については、`src/services/<name>.rpc-service.ts` およびそこからインポートされている `src/shared/dto/` の型定義を参照してください。

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

operatorが定義したしきい値（メトリクスが基準値を超えた、アプリがN回クラッシュしたなど）に対するアラートルールおよび配信を扱います。

| メソッド | 効果 |
| ------ | ---- |
| `getRules()` | すべてのアラートルールを取得 |
| `createRule(...)` | 新しいルールを定義 |
| `updateRule({id, expectedRevision?, ...})` | ルールを更新（任意の `expectedRevision` により同時編集を保護） |
| `deleteRule({id, expectedRevision?})` | ルールを削除（任意の `expectedRevision` を持つ `AlertRuleTarget`） |
| `getEvents({ruleId?, status?, limit?})` | 発火したアラートイベントを取得 |
| `acknowledgeAlert({alertId, acknowledgedBy})` | 確認済みとしてマーク |
| `getActiveAlerts({limit?, inboxFor?})` | 現在発火中で未解決のアラートを取得（ユーザーごとの既読状態を投影するには `inboxFor` を指定） |
| `markNotificationsRead({inboxFor, ids})` | ユーザーごとのアラート受信箱の既読レシートを永続化（`viewer` 以上） |
| `getSummary()` | 集計件数（open / acknowledged / resolved）を取得 |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

ユーザー認証、セッション管理、およびJWT発行を行います。

| メソッド | 効果 |
| ------ | ---- |
| `signIn(credentials)` | セッションを開始し、JWTとセッションIDを返却 |
| `validateToken({token})` | JWTを検証し、クレームを返却 |
| `validateSession({sessionId})` | セッションIDを検証 |
| `refreshSession({sessionId})` | セッションの有効期限を更新 |
| `signOut({sessionId})` | セッションを破棄 |
| `getActiveSessions()` | 呼び出し元自身のアクティブなセッションを一覧表示 |
| `changePassword({oldPassword, newPassword})` | セルフサービスでのパスワード変更 |

`signIn`、`validateToken`、`validateSession`、`refreshSession`、および `signOut` はすべて `allowAnonymous` です（セッションIDまたはトークン自体が資格情報となります）。`getActiveSessions` と `changePassword` は `@Public({ auth: true })` であり、認証済みのすべての呼び出し元が自身のアイデンティティに対して操作できます（admin制限はありません）。

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

データベースのバックアップ、リストア、およびスケジュール管理を行います。

| メソッド | 効果 |
| ------ | ---- |
| `createBackup({database, compress?, operationId?})` | 1つのデータベースに対する単発バックアップ |
| `createArtifactBackup({project, stack, kind, bucket?})` | 1つのスタックの `storage-objects`（明示的なバケット）または `tor-keys` を取得 |
| `createAllBackups(...)` | 登録されているすべてのデータベースをバックアップ |
| `createFullBackup(...)` | データベース以外の状態を含むフルバックアップ |
| `listBackups({database?})` | 利用可能なバックアップを一覧表示 |
| `restoreBackup({backupId, operationId?})` | バックアップからリストア |
| `deleteBackup({backupId})` | バックアップファイルを削除 |
| `setSchedule({database, cron})` | 定期バックアップを設定 |
| `getSchedule({database})` | 現在のスケジュールを取得 |
| `listSchedules()` | 設定されているすべてのスケジュールを取得 |
| `getBackupStatus()` | 実効データベース転送バジェット、スケジュールの結果、次回実行予定、およびスタックのカバレッジを取得 |
| `removeSchedule({database})` | スケジュールを削除 |
| `listOperations()` | 保留中のバックアップおよびリストアのレシート（レビュー済みのunknownバックアップを含む） |
| `getOperation({id})` | 保持されている操作レシートを取得（存在しない場合は `null`） |
| `cancelOperation({id, revision})` | レビューされた正確な操作リビジョンに対してキャンセルを要求 |
| `reconcileOperation({id, revision})` | バックエンドの所有権が失われた後に保持されている実行証跡を検査（効果の再実行は行わない） |
| `acknowledgeUnknownBackup({id, revision, reason})` | unknownの結果とリストア制限を保持したまま新しいバックアップを許可するという管理者の判断を記録（0.4.13以降で利用可能） |

`omnitron backup` コマンドによって制御されます。読み取り操作（`listBackups`、`getSchedule`、`listSchedules`、`getBackupStatus`、`listOperations`、`getOperation`）は `viewer` ロールが必要で、すべての変更操作には `admin` ロールが必要です。

操作IDは1回の試行を識別するものであり、再利用してもバックアップやリストアが再度実行されることはありません。キャンセルまたは調停（reconciliation）を行う前に最新のレシートを読み取ってください。リビジョンが変更されている場合、操作は拒否されます。完了が未確認の間、キャンセルは `cancelling` または `unknown` を返すことがあり、リストアによってすでに適用されたデータベース書き込みを取り消すことはありません。調停は記録された実行リソースを観測するものであり、プロセスが存在しないことから成功を推測したり、未確認の操作を再実行したりすることはできません。管理者レビューは認証済みのアクターと正確なリビジョンを記録しますが、アーカイブの正当性を保証したりエグゼキューターを停止したりするものではありません。オンライン/オフラインのアドミッションおよび互換ランタイム要件については、[unknownバックアップのレビュー](./cli.md#backup-unknown-review)を参照してください。

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

レガシーなアプリ単位の操作レコードへの互換アクセスです。

| メソッド | 効果 |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | 拒否されます。リリース／スタックデプロイワークフローを使用してください |
| `rollback({app, deployedBy?})` | 変更前に拒否されます。スタックワークフローから以前のリリースを選択してください |
| `getHistory({app?, limit?})` | 保持されたレガシー操作レコードを返します。ラベルはアーティファクトの証跡ではありません |
| `listDeployableApps()` | 空のリストを返します。アプリ単位のアーティファクト実行基盤はインストールされていません |

過去のストラテジーラベルは記録されたリクエストとして保持されているものであり、実装されたロールアウトの証跡ではありません。

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Docker および SSH にわたる Omnitron 管理対象ターゲットのディスカバリを行います。

| メソッド | 効果 |
| ------ | ------ |
| `discoverContainers()` | ローカルの Docker をスキャンします |
| `discoverNodes({hosts})` | 指定されたホストを SSH スキャンします |
| `scanAll()` | 両方をまとめてスキャンします |

`omnitron discover` で使用されます。

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Netron 越しのプロセス間イベントバスです。Web アプリはリアルタイムの UI 更新のためにここへサブスクライブします。

| メソッド | 効果 |
| ------ | ------ |
| `subscribe({channels, ...})` | サブスクライバーを登録し、`subscriberId` を返します |
| `unsubscribe()` | 呼び出し元の接続が所有するサブスクリプションを解除します |
| `getStats()` | サブスクライバー数を返します |

3 つのメソッドはすべて viewer を許可します。パブリッシュはデーモン内部で行われます。

型付きチャンネル定数とイベントペイロードは `@omnitron-dev/omnitron/dto/events` からエクスポートされています（`APP_EVENTS`、`INFRA_EVENTS`、`ALERT_EVENTS`、`METRICS_EVENTS`、`PROJECT_EVENTS`、`STACK_EVENTS`、`NODE_EVENTS`、`DAEMON_EVENTS` — `DAEMON_EVENTS.INBOX_CHANGED` = `'daemon.inbox_changed'` を含む — `ALL_EVENT_CHANNELS`、`DAEMON_EVENT_TASK` = `'omnitron:event'`、さらに `DaemonEvent<T>` および `EventChannel` 型）。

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

ノード間のフリート操作（ノードの登録、ドレイン、ロール設定）を行います。

| メソッド | 効果 |
| ------ | ------ |
| `listNodes()` | 登録済みの全ノードを取得します |
| `getNode({nodeId})` | 1 つのノードを検査します |
| `getSummary()` | 全体のヘルス状態と件数のサマリーを取得します |
| `registerNode(registration)` | フリートにノードを追加します |
| `removeNode({nodeId})` | ノードを削除します |
| `setRole({nodeId, role})` | ノードの昇格／降格を行います |
| `drainNode({nodeId})` | ノードからワークロードをドレインします |

読み取り（`listNodes`、`getNode`、`getSummary`）は `viewer` 権限を要求し、変更操作（`registerNode`、`removeNode`、`setRole`、`drainNode`）は `operator` 権限を要求します。スケジューラーは自身の登録情報に対してローカルの死活状態を記録します。

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

アクティブなヘルスプローブです。オンデマンドで HTTP / TCP / DB チェックを実行します。

| メソッド | 効果 |
| ------ | ------ |
| `checkApp({appName, port?})` | 1 つのアプリをプローブします |
| `checkApps()` | すべてのアプリをプローブします |
| `checkInfrastructure()` | Postgres / Redis などをプローブします |
| `checkAll()` | プラットフォーム全体のヘルスレポートを取得します |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

プロビジョニング済みのインフラストラクチャインベントリ、コンテナ制御、およびホスト所有のイングレスを管理します。

| メソッド | 効果 |
| ------ | ------ |
| `getState()` | インフラストラクチャの完全な状態（コンテナ、環境変数、ネットワーク）を取得します |
| `listContainers()` | 管理対象の全コンテナを一覧表示します |
| `getConnectionInfo({service})` | 論理サービスに対して解決されたホスト / ポート / 認証情報を取得します |
| `getContainerLogs({container, tail?})` | 1 つのコンテナの末尾ログを取得します |
| `startContainer({container, expectedContainerId?})` | 管理対象コンテナを起動します（`ManagedContainerTarget`） |
| `stopContainer({container, expectedContainerId?})` | 管理対象コンテナを停止します（`ManagedContainerTarget`） |
| `removeContainer({container, expectedContainerId?})` | 管理対象コンテナを削除します（`ManagedContainerTarget`） |
| `reviewStack` | 調整（reconcile）を行わずに、既存のスタックインフラストラクチャを保持のために検査します |
| `provisionStack` / `inspectHostServices` | 実行ホスト上のインフラストラクチャを調整または検査します |
| `observeHostStartup` | コマンドライン、ログ、認証情報を読み取ることなく、選択されたホストユニットをポーリングします |
| `selectGatewayModule` | 受信側の停止中に、保持されたゲートウェイ上のレビュー済み Lua モジュールを検証して選択します |
| `configureHostIngress` / `getHostIngress` | イングレスの所有権を設定するか、設定済み／観測された状態を読み取ります |
| `checkHostIngress` / `validateHostIngress` | 提案された変更を検査し、公開用の入力を検証します |
| `applyHostIngress` / `removeHostIngress` | ジェネレーションチェック付きで所有者のイングレスを公開または削除します |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | 期待されるジェネレーションを使用して、所有者を復元するかテイクオーバーをロールバックします |
| `recoverHostIngress` | 中断されたイングレス公開を復旧します |

viewer はインベントリとログを読み取ることができます。コンテナの起動・停止・削除には operator または administrator 権限が必要です。接続詳細、プロビジョニング、ホスト検査、およびゲートウェイ選択は、operator、administrator、および認証済みマシンを許可します。イングレス設定、テイクオーバーのロールバック、および復旧には `admin` または `service_role` が必要です。サービス認証情報では、その認証情報を許可しているメソッドのみが実行できます。

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Kubernetes 連携を提供します。

| メソッド | 効果 |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Pod を一覧表示します |
| `getPod({name, namespace?})` | 1 つの Pod を取得します |
| `deletePod({name, namespace?})` | Pod を削除します |
| `getPodLogs({name, namespace?, tail?})` | 末尾ログを取得します |
| `listDeployments({namespace?})` | Deployment を一覧表示します |
| `scaleDeployment({name, replicas, namespace?})` | スケールします |
| `restartDeployment({name, namespace?})` | ローリング再起動を実行します |
| `listServices({namespace?})` | Service を一覧表示します |
| `execInPod({pod, command, namespace?})` | Pod 内でコマンドを実行します |

`omnitron k8s ...` から呼び出されます。すべてのメソッドで `admin` が必要です。

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

ログのクエリとストリーミングを行います。

| メソッド | 効果 |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | ログをフィルタリングします |
| `getLogStats()` | アプリごとのログサイズとローテーション統計を取得します |
| `getIngestionStats()` | 取り込み数／ドロップ数の合計およびバッファ深度を取得します |
| `streamLogs({app?, level?, search?, tail?, since?})` | 末尾 `tail` 件のエントリを古い順で取得します（デフォルト 100 件） |
| `readLocalLaunchLogs({app, ...})` | ローカルの stdout/stderr 起動ログファイルを読み取ります（`service_role`） |

`omnitron logs` は `queryLogs` または `streamLogs` を呼び出します。全文検索フィルターは `grep` ではなく `search` である点、および `streamLogs` はポーリングであり、現在時刻までの 1 ページを返すだけでサブスクリプションを開いたまま維持しない点に注意してください。

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

`OmnitronNodes` は、登録済みマシンの確認、ヘルス履歴の検査、またはソフトウェアの管理に使用します。操作の順序については、[Linux の配信と復旧](./cluster.md#linux-system-delivery)を参照してください。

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
| パッシブステージ復旧 | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| システムの配信と有効化 | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| アップグレード | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| マネージドバックエンドのロールアウト | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Web アプリが緑／黄／赤の稼働率バーを描画するために使用する uptime-bar の仕組みも含まれています。

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Console、CLI、およびローカル MCP で共有される Xec とシェルによる自動化サービスです。Omnitron 0.4.13 以降、`prepareRun`、`startRun`、`resumeRun`、`reconcileRun`、および呼び出し元が生成する安定した実行 ID は、単一の永続的な実行コントラクトを共有します。すべてのメソッドで `admin` が必要であり、人間のセッションはサービス境界で再検証されます。変更操作は、実行前に監査インテント（audit intent）を記録する必要があります。

| メソッド | 効果 |
| ------ | ------ |
| `createPipeline(definition)` | パイプラインを定義します |
| `updatePipeline({id, definition, expectedRevision})` | ID と実行履歴を保持したまま、レビュー済みの定義を条件付きで置き換えます |
| `getPipeline({id})` | 1 つのパイプライン、そのリビジョン、および条件付き更新の可否を読み取ります |
| `listPipelines()` | 登録済みの全定義を一覧表示します |
| `listWorkspace({project, stack?, limit?})` | 選択したワークスペースの定義と過去の実行サマリーを返します。定義は現在のターゲットを使用し、実行は承認時に記録されたターゲットを使用します。 |
| `deletePipeline({id})` | パイプラインを削除します |
| `prepareRun({runId, id, expectedRevision, params?})` | 実行せずに安定したリクエストを永続化します |
| `startRun({runId, expectedDigest, params?})` | レビュー済みのリクエストを一度だけクレームするか、既存のレシートを復旧します |
| `resumeRun({runId, expectedDigest, params?})` | 完了済みの作業を保持し、結果が不明確な作用をブロックしながら、レビュー済みのチェックポイントを続行します |
| `reconcileRun({runId})` | ディスパッチを行わずにリモートの起動レシートを検査し、ターゲットの収束または不明な結果を保持します |
| `executePipeline({runId, id, expectedRevision, params?})` | 同じ安定した実行 ID コントラクトを通じて準備と開始を行います |
| `cancelRun({runId})` | キャンセルを要求し、所有する実行の終了を待機します |
| `getRunStatus({runId})` | ステップごとの制限付き出力と診断情報を含む 1 つの実行を取得します |
| `listRuns({pipelineId?, limit?})` | 制限付きの履歴サマリーを返します（ステップ出力とパラメーターは除外されます） |
| `inspectPhysicalRestore({project, stack, ...})` | PostgreSQL の物理リストアリハーサルと記録された証跡を検査します |

実行制限、リビジョンレビュー、キャンセル、および障害復旧については、[Xec 自動化](./automation.md)を参照してください。`kind: "release"` ステップは `PipelineReleaseTarget`（登録済みのプロジェクト、スタック、アプリ、プロデューサーアーティファクト ID、およびパッケージ相対のコンパイル済みエントリー）を保持します。実行ファイルは検証済みの常駐オーナーから提供されます。試行ごとの `PipelineReleaseExecution` レコードは、観測されたインストールおよびオーナーの証跡を、保存済みの定義とは分けて保持します。[ピン留めされたリリースステップ](./automation.md#execute-a-pinned-release)も参照してください。子プロセスは信頼できないエージェントコード向けのサンドボックスではありません。

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` は管理者専用であり、境界付き子プロセスでブートストラップ宣言を取得し、最後に成功したスナップショットを永続化します。`refreshed` とアプリケーションごとの `failures` を返し、失敗時には以前のメタデータを保持します。閲覧者（`viewer`）向けの `getTopology` および `getTopologyWorkspace` は、ブートストラップコードをインポートせずに宣言ソース、取得時刻、およびカバレッジ警告を報告します。[宣言カバレッジ](./topology.md#declaration-coverage)を参照してください。

`inspectInstalledArtifacts({ project, stack })` は明示的な閲覧者操作です。保持されているアーカイブのハッシュとバイト数をリリースカタログと比較し、変更されたインストール済みエントリポイントとフレームワークのビルドメタデータを報告します。起動レシートは一切作成しません。これに対応するノード側の操作である `OmnitronDaemon.inspectInstalledArtifacts({ names })` は、正規のオーナーインベントリキーを受け取り、人間の閲覧者および認証済みクラスターサービス ID を許可します。どちらも読み取り専用で境界付きであり、ステータスポーリングには含まれません。[ビルド内容と実行内容の把握](./releases.md#understand-what-is-built-and-what-is-running)を参照してください。

`diagnoseStack({ project, stack })` は閲覧者操作です。アプリケーションのブートストラップをプロビジョニングまたはインポートすることなく、タイムスタンプ付きの前提条件チェック、予定されている変更、および明示的な未検証カバレッジを返します。インポートされた設定名は Start と同じランタイムスコープに解決され、レポートには公開されているプロジェクト名およびスタック名が保持されます。同時に読み取りを行うクライアントは進行中の検査を共有します。[起動前の準備状態](./console.md#stacks)を参照してください。

プロジェクトおよびスタックレジストリは、リリースチェック、アカウント操作、インフラストラクチャの所有権、およびノードごとのライフサイクルレシートを公開します。

| メソッドカテゴリ | メソッド |
| --------------- | ------- |
| プロジェクト | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| プロジェクトアプリとトポロジー | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| ターゲットワークスペース | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| スタックインベントリ | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| ライフサイクル | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| インフラストラクチャ所有権 | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| ホスト設定 | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| スタックアカウント | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| 受信側での停止と再開 | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| 受信側ルーティングとハンドオフ | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| 配置 | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| リリース準備 | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| マイグレーションとリカバリ | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| デプロイ | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })` は管理者専用です。`review` を指定しない場合、マウントされたチェックアウトおよび保持されたコンテナに対して、2 つの異なる 40 文字の Git コミット間における単一の `lua/*.lua` 変更に対するローカル作業ツリーのゲートウェイリロードをプレビューします（`operation: 'reload'` または `'adopt'`）。無効化されたローカルスタック上で現在完了している `--keep-infrastructure` 停止の小文字 v4 UUID である `retainedStop` を渡すと、アプリケーションを起動せずにコールドチェックアウトゲートウェイをレビューします（`savedStart: null`、`launch: 'separate-review-required'`）。返された 64 文字の SHA-256 `review` ダイジェストを渡すと、その正確な遷移が適用され、ローカルパス、ファイル内容、またはワーカーの観測値を記録することなく `project.infrastructure.reload-gateway`（存在する場合は `retainedStop` を含む）が監査記録されます。

`reviewGatewayPreparation` と `retryPublishedApplications`（いずれも管理者専用）は、直接のゲートウェイアップロードが拒否された後のレビュー済みリカバリを調整します。`reviewGatewayPreparation` はホストリース下で両方のインストール済みアプリケーションツリー、直接セレクター、サービング世代、および拒否の証跡を検証し、`{ gatewayReview }` を返します。`gatewayReview` を `retryPublishedApplications` に渡すと、アプリケーションの再インストール、セレクターの変更、またはゲートウェイのリロードを行うことなく、静的ファイルのみを対象とした単一のリトライを実行します。

`updateProject({ name, path })` は、プロジェクト名、登録履歴、有効化されたスタック設定、およびワークスペース名前空間を保持したまま、登録されている場所を変更します。ディレクトリのベースネームは名前変更のリクエストにはなりません。プロジェクトを別のリリースディレクトリへ移動する前に、実行中または起動中のスタックを停止してください。設定は次回の起動時に新しいパスから再読み込みされます。パスが拒否された場合、登録は変更されません。更新には不変のリリースディレクトリを使用してください。可変な `current` シンボリックリンクを使用すると、プロセス定義とインストール済みパッケージの ID が一致しなくなる可能性があります。

ロール: すべての読み取り操作（`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`）は `viewer` によってゲート制御されます。`startStack`, `stopStack`, `resumeInstalledStack` は `operator` に、プロジェクト CRUD（`addProject`, `updateProject`, `removeProject`）およびスタック CRUD（`createStack`, `deleteStack`）は `admin` に制限されます。ターゲットの変更操作（`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`）にも `admin` が必要です。これらは実行可能なデプロイ設定ではなく、ターゲットの意図（target intent）を永続化します。[ワークスペース契約](./topology.md)を参照してください。

`reviewStackStop({ project, stack, keepInfrastructure? })` と `stopStack({ project, stack, review?, keepInfrastructure? })` は、同じ厳格なブール値モードを共有します。省略または `false` の場合、アプリケーションの停止後にスタックのコンテナが削除されます。`true` の場合、コンテナとその所有権が保持されます。文字列、数値、および `null` は無効です。このモードはレビューダイジェスト、ノードプラン、および署名済みクラスター許可証の一部であり、切り替えるとレビューが無効になります。確定した保持レシートには `keepInfrastructure: true`、`keptContainers`、および空の `removedContainers` リストが記録されます。公開される `stopOperation.keepInfrastructure` は、ページの再読み込みやバックエンドの再起動をまたいで選択されたモードを引き継ぎます。保持モードはリリースの選択を維持しますが、完全な停止と同様にアプリケーションの自動起動を無効にします。これにより、管理者専用の実行パスが追加されたり、閲覧者に変更権限が付与されたりすることはありません。

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

暗号化されたシークレットの CRUD です。

| メソッド | 効果 |
| ------ | ------ |
| `get({key})` | 復号して 1 件読み取る |
| `set({key, value})` | 暗号化して保存する |
| `delete({key})` | 削除する |
| `list()` | キーを一覧表示する（値は非表示） |
| `generate({key, bytes?, encoding?})` | 平文を返さずにランダムなシークレットを生成して保存する |
| `copy({from, to})` | 平文を公開せずに Vault キー間でシークレットをコピーする |

常に `admin` ロールによってゲート制御されます。

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

デーモン間の状態同期です（クラスターモードで使用されるサービス間通信）。

| メソッド | 効果 |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | 保留中の同期データを取得する |
| `issueAlertDrill()` | 認証済みコントローラー向けにワーカー上でマーク付きのテストインシデントをキューに入れる |
| `inspectAlertDrill(ticket)` | 元のチケットに対するワーカーの証跡を読み取る。どちらのドリルメソッドも `service_role` が必要です。 |
| `ackDrained({ids})` | 呼び出し元が永続的に受け取ったデータを確認応答する |
| `getSyncStatus()` | 現在の同期状態 |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | 保持されている履歴メトリクスの境界付きページを読み取る（admin またはサービス ID） |
| `acknowledgeReconciliation({proofs})` | ペイロードに紐付いたデータベース証明に対して保持されている証跡を確定する（サービス ID のみ） |

`drainBuffer` および `readUnverifiedMetrics` は管理者と認証済みマシンを受け付けます。ドレインされたバッチの確認応答や履歴証跡の確定を実行できるのは `service_role` のみです。管理者はコントローラー上の `OmnitronNodes.reconcileNodeMetrics` を通じてレコードを検査および修復します。デフォルトは検査です。修復を行う場合は `restore: true` を渡してください。コントローラーは各バッチを認証済みノード接続に紐付けます。すべての Console 読み取りロールおよび認証済みマシンは `getSyncStatus` を呼び出すことができます。

本番環境のレプリケーションでは、マスターの認証済みメッシュ接続を使用して各スレーブから `drainBuffer` バッチを取得します。マスターは `ackDrained` を呼び出す前にバッチを取り込むため、確認応答されるまで保留中のエントリは再試行可能な状態で残ります。拒否されたエントリは保留のままになります。恒久的に破棄されたエントリはエラーとしてログに記録され、明示的に確認応答されます。

レプリケーションを診断する際は、保留中のエントリ、最後の確認応答、ノードの到達可能性、およびメッシュログを確認してください。読み取り値を利用できない状態は「不明（unknown）」であり、バックログが空であることを意味するものではありません。

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

ホストインベントリです。

| メソッド | 効果 |
| ------ | ------ |
| `getSnapshot({ fresh? }?)` | ホストの CPU、メモリ、マウント、外部インターフェース、コンテナ、および実行中のデーモン。キャッシュされたスナップショットが古くなっている場合、フレッシュ読み取りは 1 つの共有収集の完了を待機します。 |

Web アプリはこれを host-info カードに使用します。

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| メソッド | ロール | 効果 |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | マスター上の認可された読み取り側およびマシンピア向けのリレー統計 |
| `previewReset({ scope })` | `admin` | 影響を受けるテーブルサイズ（`TelemetryResetPreview`）をプレビューし、2分間有効な1回限りのレビュー UUID を発行します |
| `resetHistory({ scope, review })` | `admin` | バインドされたレビューを検証し、選択されたテーブルを切り詰め（truncate）、1つのトランザクションで `telemetry.reset` 監査レシートをコミットします（`TelemetryResetResult`） |
| `resetReceipt({ scope, review })` | `admin` | 確認応答が失われた後に、コミット済みの `TelemetryResetResult`（または `null`）を参照します |

ワーカーはログおよびメトリクスのレプリケーションに認証済みの `OmnitronSync` プロトコルを使用し、コントローラーがコミット済みデータを確認応答します（[レプリケーションの証跡](./cluster.md)を参照）。

リセット操作には監査ストレージが有効化された PostgreSQL コントローラーが必要です（ワーカー/スレーブおよび SQLite のみのデーモンはこれらを拒否します）。各レビューは呼び出し元の `userId`、`sessionId`、`scope`（`'metrics' | 'logs' | 'both'`）、およびデータベース/テーブル識別子（`oid` と `pg_relation_filenode`）にバインドされ、120秒後に期限切れとなり、データベース実行の開始前に消費されます。

共有 DTO およびランタイム型ガードは `@omnitron-dev/omnitron/dto/services` からエクスポートされます: `ITelemetryResetService`、`TelemetryResetScope`、`TelemetryResetKind`、`TelemetryResetPreview`、`TelemetryResetResult`、`telemetryResetKinds`、`isTelemetryResetScope`、`isTelemetryReview`、`isTelemetryResetPreview`、および `isTelemetryResetResult`。[`omnitron telemetry reset`](./cli.md#telemetry-reset) および [テレメトリ履歴のリセット](./observability.md#resetting-telemetry-history)を参照してください。

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

コントローラー、ワーカー、およびスタンドアロンデーモンは自身の参加状況を報告します。登録済みコントローラーはさらに PostgreSQL リースを報告します。

| メソッド | 効果 |
| --- | --- |
| `getClusterState()` | 権限、理由、永続エポック、リースの鮮度、観測されたリーダー、およびピア数 |
| `stepDown()` | ローカルで降格し、このコントローラーのエポックを解放します |
| `isLeader()` | このノードが確定済みの新鮮なリースを保持しているかどうか |

すべての読み取りには viewer/operator/admin またはコントロールプレーンのサービスアイデンティティが必要です。ステップダウンには管理者（administrator）権限が必要です。以前の匿名投票（vote）およびハートビート（heartbeat）メソッドは削除されました。リースの観測はリモート効果に対するフェンスにはなりません。[クラスター協調](./cluster.md)を参照してください。

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

分散トレースの取り込みとクエリを行います。

| メソッド | 効果 |
| ------ | ------ |
| `ingestSpan(span)` | 単一のスパンをプッシュします |
| `ingestBatch({spans})` | 複数のスパンをプッシュします |
| `getTrace({traceId})` | 1つのトレースを取得します |
| `queryTraces(filter)` | サービス / オペレーション / 処理時間 / タグ / 時間範囲でフィルタリングします |
| `getServiceMap()` | 導出されたサービス呼び出しトポロジを取得します |

## 認証ロールのまとめ {#auth-role-recap}

| ロール        | メンバー                            | 主な機能 |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | 読み取り専用の検査 |
| `operator`  | `operator`, `admin`                | ライフサイクル管理とスケーリング |
| `admin`     | `admin` のみ                       | 任意の実行、自動化、SSH、シャットダウン、シークレット、ロール変更 |
| 匿名        | ソケットアクセス権を持つ任意のクライアント | `ping` および公開サインイン/セッションエンドポイント |

同一サービス上のメソッドでも必要なロールは異なる場合があります:
- `OmnitronAuth.signIn` は匿名で呼び出せます。`OmnitronAuth.getActiveSessions` は認証済みの任意の呼び出し元（`@Public({ auth: true })`）を必要とし、呼び出し元自身のアイデンティティに対して動作します（admin 限定ではありません）。
- `OmnitronProject.listProjects` は viewer、`OmnitronProject.startStack` は operator、`OmnitronProject.deleteStack` は admin です。

## コードからのサービスへのクエリ {#querying-a-service-from-your-code}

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

URL（`tcp://server:9700`）を差し替えることで、同じコードがリモートデーモンに対しても動作します。`@omnitron-dev/omnitron/dto/services` はさらに、`isLostRpcAcknowledgement`（曖昧なトランスポート喪失と確定済みの RPC 拒否を区別します）、`LONG_REQUEST_TIMEOUT`、`FIRST_WRITE_PHYSICAL_TIMEOUT_MS`、`readSystemSnapshot`、`runtimeRoleVersions`、`defaultProjectStarterNeeds`、`isProjectStarterNeeds`、`projectStarterOptions` などの共有コントロールプレーンヘルパーもエクスポートします。

### リクエスト専用ブートストラップ宣言 — `defineRequestOnly` {#define-request-only}

封印されたブートストラップ成果物が、明示的な検証まで副作用を伴うバックグラウンドタスクを延期しつつ、シフトされたポートオフセットでリクエストを受け付ける必要がある場合は、`@omnitron-dev/omnitron` から `defineRequestOnly(input, spec)`（`RequestOnlyDefinition`、`RequestOnlySpec`）を使用してその定義をエクスポートします。これは、リスナーポートや公開トポロジを持たないバックグラウンド専用モジュールを除外し、`spec.portOffset` を適用して、ライフサイクルフックを封印することで、メタデータリーダーや通常のプロセス所有者が誤って延期されたワーカーを起動できないようにします。

## アンチパターン {#anti-patterns}

- **RBAC なしで公開 TCP プレーン越しに変更メソッドを呼び出すこと。** Operator レベルのメソッドはアプリケーションの状態を変更するため、必ず適切な認証の背後にのみ公開してください。
- **RPC で長時間実行される呼び出しを行うこと。** 一部のメソッド（デプロイ、バックアップの復元など）は数分間実行されることがあります。RPC を長時間保持し続けるのではなく、Fire-and-Forget パターン（実行を開始し、ステータスをポーリングする）を優先してください。
- **未認証のテレメトリをデーモンに送信すること。** マネージドワーカーはレプリケーションエントリをアウトボックスに保持します。登録済みノードおよびその永続化レシートを通じて配信を監視してください。
- **`OmnitronSync` をパブリック API として扱うこと。** これはデーモン間通信用の内部機構です。形状はリリース間で予告なく変更される場合があります。

## リリースおよび監査サービス {#release-and-audit-services}

`OmnitronRelease` は `preflight`、`list`、`get`、`getLog`、`builds`、`getBuild`、`previewTests`、`build`、`stopBuild`、`prune`、`attest`、`attestOnNode`、および `deployments` を提供します。オペレーターはビルドを開始する前に `previewTests` を使用して、指定したプロジェクトリビジョンにおけるテスト選択を検査できます。ビルドの実行および成果物の状態はデプロイ履歴とは分離されています。ワークフローについては[リリースと検証](./releases.md)を参照してください。

`OmnitronAudit` は `available` と `list` を公開しており、どちらも管理者に限定されています。空の結果を「操作が行われなかった証拠」と解釈する前に、利用可能性（`available`）を確認してください。監査証跡には、誰がコントロールプレーンの変更を要求したかと、その結果が記録されます。

## Console 管理と SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`、`listUsers`、`createUser`、`setRole`、`revokeSessions`。トランザクション、監査、および失効については [Console アクセス](./access.md)を参照してください。

`OmnitronTerminal`: `capabilities`、`inspectHost`、`trustHost`、`open`、`list`、`read`、`write`、`resize`、`close`。所有権、ホスト検証、および境界付きバイナリ I/O については [SSH ワークスペース](./terminal.md)を参照してください。どちらのサービスもマスター上に登録されており、アプリケーションのユーザー管理 API ではありません。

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

| ファイル | サービス ID | メソッド数 | ロールゲート |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + ライブの人間セッション / 信頼されたローカル CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | 認証済みのメッシュサービスアイデンティティ |

`OmnitronFiles` はマスター専用の管理者 API です: `roots`、`archiveFormats`、`list`、`stat`、`readText`、`readChunk`、`saveText`、`mkdir`、`rename`、`trash`、`trashList`、`restore`、`beginUpload`、`uploadChunk`、`uploadStatus`、`finishUpload`、`acknowledgeUpload`、`abortUpload`、`copy`、`transfers`、`stackNodeTransfers`、`controlTransfer`。各呼び出しでは人間の権限が再検証され、変更操作およびコンテンツの読み取りには監査インテントが必要です。

`OmnitronFileNode.invoke` は各ノード上で実行され、認証済みのコントロールプレーンサービスピアに対してのみ v1 型付きファイルプロトコルを受け付けます。OS アクセス、プライベートステージング、および永続的な書き込みレシートを実装しています。これはブラウザーやアプリケーションの RPC プロキシではありません。[ファイルワークスペース](./files.md)を参照してください。


`OmnitronProject` における受信側の停止、再開、ルーティング、およびハンドオフ操作は、認証済みのマシン資格情報のみを受け付けます。`stopStack` および `resumeInstalledStack` がオペレーターに代わってこれらを調整します。ノードは効果を適用する前に所有権とアドミッションを検証します。それらの永続的なレシートは、トランスポートの中断後でもコントローラーから利用できます。

`OmnitronProject` はまた、6つのメソッド（`planPreservedMigration`、`preservedMigrationEnrollment`、`reviewPreservedMigration`、`applyPreservedMigration`、`preservedMigrationStatus`、`receivePreservedMigration`）を通じてレビュー済みの追加的 PostgreSQL マイグレーションを調整し、ライターフェンシングと永続的な結果の永続化を受信側の独立したローカル Unix ソケットサービス `OmnitronPreservedDataOwner`（`@omnitron-dev/omnitron/recovery-review` の `serveMigrationDataOwner`）に委譲します。`OmnitronFlows` はさらに、`OmnitronAlerts.markNotificationsRead` と並んで `markNotificationsRead`（および `notifications` 上の `inboxFor`）を公開し、Netron 経由でプライベート受信トレイの既読レシートを同期します（`daemon.inbox_changed`）。`OmnitronInfra` 上のコンテナ変更操作は `ManagedContainerTarget`（`expectedContainerId`）を受け取るため、古いアクションが再作成されたコンテナに対して実行されることはありません。[レビュー済みの追加的 PostgreSQL マイグレーション](./migrations.md#reviewed-additive-postgres-migrations)を参照してください。

## 関連項目 {#see-also}

- [デーモン](./daemon.md) — `OmnitronDaemon` サービスと認証モデル
- [アーキテクチャ](./architecture.md) — これらのサービスが配置される場所
- [CLI](./cli.md) — ほとんどのコマンドはここの1つのメソッドに直接対応します
- [Console](./console.md) — Web アプリは同じサービスを使用します
