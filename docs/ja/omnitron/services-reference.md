---
sidebar_position: 6
id: "ja/omnitron/services-reference"
slug: "/ja/docs/omnitron/services-reference"
title: "サービスリファレンス"
description: "デーモンが公開するすべての RPC サービス — サービス名、メソッド、ロール。"
locale: "ja"
canonicalId: "omnitron/services-reference"
canonicalSha256: "9f3f638794cce52e"
---

# サービスリファレンス {#services-reference}

以下から、[インデックス化されたソース](../reference/api-index.mdx)のサービス ID と公開メソッド数を確認できます。クライアントが実行できる呼び出しは、ロール、トランスポート制限、および有効化されているモジュールによって決まります。ローカル管理者と登録済みピアは、フロー転送のレビューに異なるサービスを使用します。[デーモン認証](./daemon.md#auth-flow)

Web サイトリポジトリのルートから、サンプルパスを別途取得した Omni ソースチェックアウトに置き換えてこのページを再確認してください。

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

このチェックでは、デーモンおよびインポートされた Titan ヘルスサービスから各サービスクラスとそれ自身の `@Public` メソッドを読み取り、表と比較します。[ソースのチェックアウト手順](../community/contributing.md#work-on-the-documentation)を参照してください。

## クイックインデックス {#quick-index}

| ファイル | サービス ID (Netron) | メソッド数 | ロールゲート（代表例） |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | コントロールプレーンの読み取り（ステータス）、ローカル Unix 管理者（制御アドレスおよび Console 公開） |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer（実効権限）+ admin（アカウント） |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + ライブのヒューマンセッション / 信頼されたローカル CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer（読み取り + 自身の既読レシート）+ operator（変更） |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | 混在（5 つは allowAnonymous、2 つは認証済み） |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer（読み取り）+ admin（変更） |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer（履歴）+ operator（デプロイ/ロールバック） |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer（subscribe、unsubscribe、stats） |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | viewer による読み取りおよび operator によるインベントリ変更 |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | operator はグラフのプレビューとルーム提案の送信を実行。管理者は有効化、配信、既読レシートを管理。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | 管理者が準備、招待、失効、配信、および受信側コントローラーのレシート確認を実行。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | ピアプローブおよびレシートに対する、登録済みサービス ID および転送許可。 |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | viewer のインベントリ参照、operator のコンテナ制御、制限付きのホストおよびゲートウェイ操作 |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | ログクエリと統計は viewer、`readLocalLaunchLogs` は `service_role` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | viewer のインベントリ参照、operator のバンドル操作、admin の修復、訓練、およびシステム遷移 |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | 各操作は、登録済み ID、署名、またはセレモニー固有の証明を検証します。[オーナーリカバリ](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + ライブのヒューマンセッション / 信頼されたローカル CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 88 | viewer は読み取りとレビュー、operator は起動/停止、管理者は登録、ローカルゲートウェイの再読み込み、レビュー済みの追加型 PostgreSQL マイグレーション、マシン認証情報の受信者プロトコルを管理 |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | viewer のインベントリ参照、operator のテストプレビュー・ログ・ビルド・アテステーション、admin のプルーニングおよびオーバーライド |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | プライベートなローカル Unix ソケット経由のインスタンス管理者。 |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | operator のルーム操作、ターンスコープのツール、ローカル接続されたアダプター。 |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | コントロールプレーンの読み取り、制限付きの修復、およびマシン専用の訓練操作 |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 1 | 認証済みのリレー統計 |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer（読み取り）、operator/admin（取り込み） |

クラスター参加機能は、コントローラー、ワーカー、およびスタンドアロンデーモンで公開されています。

| ファイル | サービス ID (Netron) | メソッド数 | ロールゲート |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | 認証済みの読み取りおよび管理者によるステップダウン |

さらに、コアのスーパーバイザーがあります。

| ファイル | サービス ID | メソッド数 | ロールゲート |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | 混在 — [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) を参照 |

デーモンはロールで保護されたメトリクスファサードを公開し、Titan ヘルスサービスをインポートします。

| ファイル | サービス ID | メソッド数 | ロールゲート |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | viewer/コントロールプレーンによる読み取り（`getStorageStatus` を含む）、operator/コントロールプレーンによる `flush`、admin による `cleanup` および `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | `live` および `ready` は公開、5 つの詳細メソッドにはコントロールプレーンの読み取りアクセスが必要 |

`OmnitronMetrics` はすべてのメソッドで認可を必要とします。特定のデーモンが未認証の接続に対してどの診断メソッドを公開しているかを確認するには、`omnitron doctor` を使用してください。観測された公開範囲は `auth.anonymous-surface` として報告されます。

## 命名規則 {#naming-convention}

ほとんどのサービス ID は、バージョンサフィックスを持たない `Omnitron<Subsystem>` のパスカルケース形式を使用します。`Health@1.0.0` は例外であり、名前が変更されることはありません。この ID は、モジュールをインポートするすべてのアプリケーション向けに `@omnitron-dev/titan-health` によって宣言された Netron 独自のバージョン付き形式であるため、Omnitron 側で変更するものではありません。サフィックスを含めてクエリしてください。

## `availableServices` の一覧内容 {#what-availableservices-lists}

`query_interface` が失敗すると、デーモンは自身が保持している ID をログに出力します。その一覧はこのページの**スーパーセット**です。管理対象アプリケーションは、同じ Netron レジストリに独自のサービスを登録するためです。アプリケーションは、デーモン自身のサービスと並べて `TransformWorker` を登録できます。その一覧に名前があることはデーモンサービスの証拠にはならず、このページに記載がないことは欠落の証拠にはなりません。

Netron の標準インターフェース機構を介してサービスをクエリします。

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI と Web アプリは、内部でこれとまったく同じ処理を行っています。型付きクライアントインターフェースは `@omnitron-dev/omnitron/dto/services` サブパス（`IDaemonService`、`IProjectRpcService`、`IOmnitronAuthService`、`IOmnitronLogsService`、`IInfraService`）から公開されています。その他のサービスは `queryInterface(serviceId)` を使用して型なしでクエリできます。

## サービス別の概要 {#per-service-summary}

各サブセクションでは、直接呼び出すことができるメソッドを一覧表示しています。完全なパラメーター型および戻り値型については、`src/services/<name>.rpc-service.ts` とそれがインポートしている `src/shared/dto/` の型を参照してください。

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

オペレーターが定義したしきい値（メトリクスが値を超過、アプリが N 回クラッシュなど）に対するアラートルールと配信機能です。

| メソッド | 効果 |
| ------ | ------ |
| `getRules()` | すべてのアラートルールを取得します |
| `createRule(...)` | 新しいルールを定義します |
| `updateRule({id, expectedRevision?, ...})` | ルールを部分更新します（オプションの `expectedRevision` により同時編集をガードします） |
| `deleteRule({id, expectedRevision?})` | ルールを削除します（オプションの `expectedRevision` を含む `AlertRuleTarget`） |
| `getEvents({ruleId?, status?, limit?})` | 発火したアラートイベントを取得します |
| `acknowledgeAlert({alertId, acknowledgedBy})` | 確認済みとしてマークします |
| `getActiveAlerts({limit?, inboxFor?})` | 現在発火中で未解決のアラートを取得します（ユーザーごとの既読状態を投影するには `inboxFor` を渡します） |
| `markNotificationsRead({inboxFor, ids})` | ユーザーごとのアラート受信トレイの既読レシートを永続化します（`viewer` 以上） |
| `getSummary()` | 集計カウント（open / acknowledged / resolved）を取得します |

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

`signIn`、`validateToken`、`validateSession`、`refreshSession`、および `signOut` はすべて `allowAnonymous` です（セッション ID / トークンが認証情報になります）。`getActiveSessions` と `changePassword` は `@Public({ auth: true })` であり、認証済みの任意の呼び出し元が自身の ID に対して操作できます（admin による制限はありません）。

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

データベースのバックアップ、リストア、スケジューリングを行います。

| メソッド | 効果 |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | 1 つのデータベースのワンショットバックアップを作成します |
| `createArtifactBackup({project, stack, kind, bucket?})` | 1 つのスタックの `storage-objects`（バケット明示）または `tor-keys` をキャプチャします |
| `createAllBackups(...)` | 登録されているすべてのデータベースをバックアップします |
| `createFullBackup(...)` | データベース以外の状態も含むフルバックアップを作成します |
| `listBackups({database?})` | 利用可能なバックアップを一覧表示します |
| `restoreBackup({backupId, operationId?})` | バックアップからリストアします |
| `deleteBackup({backupId})` | バックアップファイルを削除します |
| `setSchedule({database, cron})` | 定期バックアップを設定します |
| `getSchedule({database})` | 現在のスケジュールを読み取ります |
| `listSchedules()` | 設定されているすべてのスケジュールを取得します |
| `getBackupStatus()` | 実効的なデータベース転送バジェット、スケジュールの結果、次回実行時刻、およびスタックのカバレッジを取得します |
| `removeSchedule({database})` | スケジュールを削除します |
| `listOperations()` | レビュー済みの不明なバックアップを含む、保留中のバックアップおよびリストアのレシートを取得します |
| `getOperation({id})` | 保持されている操作レシートを読み取ります（存在しない場合は `null`） |
| `cancelOperation({id, revision})` | レビュー済みの正確な操作リビジョンのキャンセルを要求します |
| `reconcileOperation({id, revision})` | バックエンドの所有権が失われた後に保持されている実行証跡を検査します（効果の再実行は決して行いません） |
| `acknowledgeUnknownBackup({id, revision, reason})` | 不明な結果とリストア制限を保持したまま、新しいバックアップを許可する管理者の決定を記録します（0.4.13 以降で利用可能） |

`omnitron backup` コマンドによって駆動されます。読み取り（`listBackups`、`getSchedule`、`listSchedules`、`getBackupStatus`、`listOperations`、`getOperation`）は `viewer` で制限され、すべての変更操作には `admin` が必要です。

操作 ID は 1 回の試行を識別するものであり、再利用してもバックアップやリストアは再実行されません。キャンセルや調整の前には最新のレシートを読み取ってください。リビジョンが変更されている場合は拒否されます。完了が未確認の間、キャンセルは `cancelling` または `unknown` を返すことがあり、リストアによってすでに適用されたデータベース書き込みを取り消すことはありません。調整は記録された実行リソースを観測するものであり、プロセスが存在しないことから成功を推測したり、未確認の操作を再実行したりすることはできません。管理者レビューでは認証済みのアクターと正確なリビジョンが記録されますが、アーカイブを保証したり実行エンジンを停止したりするものではありません。オンライン/オフラインの受け入れ条件と互換ランタイムの要件については、[不明なバックアップのレビュー](./cli.md#backup-unknown-review)を参照してください。

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

アプリごとのレガシーな操作記録への互換アクセスです。

| メソッド | 効果 |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | 拒否されます: リリース／スタックのデプロイワークフローを使用してください |
| `rollback({app, deployedBy?})` | 変更前に拒否されます: スタックワークフローから前のリリースを選択してください |
| `getHistory({app?, limit?})` | 保持されたレガシーな操作記録です。ラベルはアーティファクトの証跡ではありません |
| `listDeployableApps()` | 空のリストを返します: アプリごとのアーティファクト実行基盤はインストールされていません |

過去のストラテジーラベルは記録されたリクエストとして保持されているものであり、実装済みのロールアウトの証跡ではありません。

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Docker および SSH にわたる Omnitron 管理対象ターゲットのディスカバリを行います。

| メソッド | 効果 |
| ------ | ------ |
| `discoverContainers()` | ローカルの Docker をスキャンします |
| `discoverNodes({hosts})` | 指定されたホストを SSH スキャンします |
| `scanAll()` | 両方を組み合わせてスキャンします |

`omnitron discover` で使用されます。

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Netron 上のクロスプロセスイベントバスです。Webapp はライブ UI 更新のためにここにサブスクライブします。

| メソッド | 効果 |
| ------ | ------ |
| `subscribe({channels, ...})` | サブスクライバーを登録し、`subscriberId` を返します |
| `unsubscribe()` | 呼び出し元の接続が所有するサブスクリプションを解除します |
| `getStats()` | サブスクライバー数を返します |

3 つのメソッドはすべて `viewer` を許可します。パブリッシュはデーモン内部で行われます。

型付きのチャネル定数およびイベントペイロードは、`@omnitron-dev/omnitron/dto/events` からエクスポートされます（`APP_EVENTS`、`INFRA_EVENTS`、`ALERT_EVENTS`、`METRICS_EVENTS`、`PROJECT_EVENTS`、`STACK_EVENTS`、`NODE_EVENTS`、`DAEMON_EVENTS`（`DAEMON_EVENTS.INBOX_CHANGED` = `'daemon.inbox_changed'` を含む）、`ALL_EVENT_CHANNELS`、`DAEMON_EVENT_TASK` = `'omnitron:event'`、さらに `DaemonEvent<T>` および `EventChannel` 型）。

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

ノード横断のフリート操作（ノードの登録、ドレイン、ロール設定）を行います。

| メソッド | 効果 |
| ------ | ------ |
| `listNodes()` | 登録済みの全ノードを一覧表示します |
| `getNode({nodeId})` | 1 つのノードを検査します |
| `getSummary()` | 全体のヘルス状態とノード数の集計を返します |
| `registerNode(registration)` | フリートにノードを追加します |
| `removeNode({nodeId})` | ノードを削除します |
| `setRole({nodeId, role})` | ノードを昇格／降格します |
| `drainNode({nodeId})` | ノードからワークロードをドレインします |

読み取り系（`listNodes`、`getNode`、`getSummary`）は `viewer` 権限を要求し、変更系（`registerNode`、`removeNode`、`setRole`、`drainNode`）は `operator` 権限を要求します。スケジューラーは自身の登録情報に対してローカルのライブネスを記録します。

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

アクティブヘルスプローブです。オンデマンドで HTTP / TCP / DB チェックを実行します。

| メソッド | 効果 |
| ------ | ------ |
| `checkApp({appName, port?})` | 1 つのアプリにプローブを実行します |
| `checkApps()` | すべてのアプリにプローブを実行します |
| `checkInfrastructure()` | Postgres / Redis などにプローブを実行します |
| `checkAll()` | プラットフォーム全体のヘルスレポートを作成します |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

プロビジョニング済みインフラストラクチャのインベントリ、コンテナ制御、およびホスト所有の Ingress を管理します。

| メソッド | 効果 |
| ------ | ------ |
| `getState()` | 完全なインフラストラクチャ状態（コンテナ、環境変数、ネットワーク）を返します |
| `listContainers()` | すべての管理対象コンテナを一覧表示します |
| `getConnectionInfo({service})` | 論理サービス向けに解決されたホスト／ポート／認証情報を返します |
| `getContainerLogs({container, tail?})` | 1 つのコンテナのログ末尾を取得します |
| `startContainer({container})` | 管理対象コンテナを起動します |
| `stopContainer({container})` | 管理対象コンテナを停止します |
| `removeContainer({container})` | 管理対象コンテナを削除します |
| `reviewStack` | 既存のスタックインフラストラクチャを調整（reconcile）せずに保全対象として検査します |
| `provisionStack` / `inspectHostServices` | 実行ホスト上のインフラストラクチャを調整または検査します |
| `observeHostStartup` | コマンドライン、ログ、認証情報を読み取ることなく、選択されたホストユニットをポーリングします |
| `selectGatewayModule` | 受信側停止状態において、保持されたゲートウェイ上のレビュー済み Lua モジュールを検証して選択します |
| `configureHostIngress` / `getHostIngress` | Ingress の所有権を設定、または設定済み／観測された状態を読み取ります |
| `checkHostIngress` / `validateHostIngress` | 提案された変更を検査し、公開入力を検証します |
| `applyHostIngress` / `removeHostIngress` | 世代チェック付きで所有者の Ingress を公開または削除します |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | 期待される世代番号を使用して、所有者を復元またはテイクオーバーを巻き戻します |
| `recoverHostIngress` | 中断された Ingress 公開を復旧します |

`viewer` はインベントリとログを読み取ることができます。コンテナの起動、停止、削除には `operator` または `admin` が必要です。接続詳細、プロビジョニング、ホスト検査、ゲートウェイ選択は `operator`、`admin`、および認証済みマシンを許可します。Ingress 設定、テイクオーバーのロールバック、および復旧には `admin` または `service_role` が必要です。サービス認証情報は、自身が許可されているメソッドのみを付与します。

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Kubernetes 連携機能です。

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

`omnitron k8s ...` から呼び出されます。すべてのメソッドで `admin` 権限が必要です。

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

ログのクエリおよびストリーミングを行います。

| メソッド | 効果 |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | ログをフィルタリングします |
| `getLogStats()` | アプリごとのログサイズおよびローテーション統計を返します |
| `getIngestionStats()` | 取り込み数／ドロップ数の合計およびバッファ深度を返します |
| `streamLogs({app?, level?, search?, tail?, since?})` | 最新の `tail` 件のエントリを古い順で返します（デフォルト 100 件） |

`omnitron logs` は `queryLogs` または `streamLogs` を呼び出します。全文検索フィルターは `grep` ではなく `search` である点、および `streamLogs` はポーリング方式であり、現在時刻までのページを返すのみでサブスクリプションを開いたまま保持しない点にご注意ください。

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

登録済みマシンの確認、ヘルス履歴の検査、またはソフトウェアの管理を行うには `OmnitronNodes` を使用します。操作順序については [Linux の配信と復旧](./cluster.md#linux-system-delivery) をご覧ください。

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
| [アラート配信演習](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| パッシブステージ復旧 | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| システムの配信と有効化 | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| アップグレード | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| マネージドバックエンドのロールアウト | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Webapp が緑／黄／赤の稼働率バーを描画するために使用するアップタイムバー機構を含みます。

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Console、CLI、およびローカル MCP で共有される Xec およびシェル自動化機能です。Omnitron 0.4.13 以降、`prepareRun`、`startRun`、`resumeRun`、`reconcileRun`、および呼び出し元が生成する安定した実行 ID は、単一の永続的な実行コントラクトを共有します。すべてのメソッドで `admin` 権限が必要であり、ヒューマンセッションはサービス境界で再検証されます。変更操作は、効力を発揮する前に監査インテントを記録する必要があります。

| メソッド | 効果 |
| ------ | ------ |
| `createPipeline(definition)` | パイプラインを定義します |
| `updatePipeline({id, definition, expectedRevision})` | ID と実行履歴を保持したまま、レビュー済みの定義を条件付きで置き換えます |
| `getPipeline({id})` | 1 つのパイプライン、そのリビジョン、および条件付き更新の可否を読み取ります |
| `listPipelines()` | 登録済みのすべての定義を一覧表示します |
| `listWorkspace({project, stack?, limit?})` | 選択されたワークスペースの定義と過去の実行サマリーを返します。定義は現在のターゲットを使用し、実行は受け入れ時に記録されたターゲットを使用します。 |
| `deletePipeline({id})` | パイプラインを削除します |
| `prepareRun({runId, id, expectedRevision, params?})` | 安定したリクエストを実行せずに永続化します |
| `startRun({runId, expectedDigest, params?})` | レビュー済みのリクエストを 1 度だけクレームするか、既存のレシートを復旧します |
| `resumeRun({runId, expectedDigest, params?})` | 完了済みの作業を保持し、不確実な作用をブロックしながら、レビュー済みのチェックポイントから続行します |
| `reconcileRun({runId})` | ディスパッチを行わずにリモート起動レシートを検査し、ターゲットの収束または不明な結果を保持します |
| `executePipeline({runId, id, expectedRevision, params?})` | 同じ安定した実行 ID コントラクトを通じて準備および開始を行います |
| `cancelRun({runId})` | キャンセルを要求し、所有されている実行を待機します |
| `getRunStatus({runId})` | ステップごとの制限付き出力と診断情報を含む 1 つの実行を返します |
| `listRuns({pipelineId?, limit?})` | 制限付きの履歴サマリーを返します（ステップ出力とパラメーターは除外されます） |

実行制限、リビジョンレビュー、キャンセル、および障害復旧については [Xec 自動化](./automation.md) をご覧ください。`kind: "release"` ステップは `PipelineReleaseTarget`（登録済みプロジェクト、スタック、アプリ、プロデューサーアーティファクト ID、およびパッケージ相対のコンパイル済みエントリー）を保持します。検証済みの常駐オーナーが実行可能ファイルを提供します。試行ごとの `PipelineReleaseExecution` レコードは、観測されたインストールおよびオーナーの証跡を保存済み定義とは分けて保持します。[ピン留めされたリリースステップ](./automation.md#execute-a-pinned-release) をご覧ください。子プロセスは、信頼できないエージェントコードに対するサンドボックスではありません。

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` は `admin` 専用です。境界付きの子プロセスでブートストラップ宣言をキャプチャし、最後に成功したスナップショットを永続化します。`refreshed` とアプリケーションごとの `failures` を返し、失敗時は以前のメタデータを保持します。`viewer` の `getTopology` および `getTopologyWorkspace` は、ブートストラップコードをインポートすることなく宣言元、キャプチャ時刻、カバレッジ警告を報告します。[宣言カバレッジ](./topology.md#declaration-coverage)を参照してください。

`inspectInstalledArtifacts({ project, stack })` は明示的な `viewer` 操作です。保持されているアーカイブのハッシュとバイト数をリリースカタログと比較し、変更されたインストール済みエントリポイントとフレームワークビルドメタデータを報告します。また、起動レシートは作成しません。ノード側の対応メソッドである `OmnitronDaemon.inspectInstalledArtifacts({ names })` は、正規の所有者インベントリキーを受け取り、人間の閲覧者および認証済みクラスタサービス ID を許可します。どちらも読み取り専用で境界付きであり、ステータスポーリングには含まれません。[リリース証跡](./releases.md#understand-what-is-built-and-what-is-running)を参照してください。

`diagnoseStack({ project, stack })` は `viewer` 操作です。プロビジョニングやアプリケーションブートストラップのインポートを行わずに、タイムスタンプ付きの前提条件チェック、計画された変更、および明示的な未検証カバレッジを返します。インポートされた設定名は Start と同じランタイムスコープに解決され、レポートには公開用のプロジェクト名およびスタック名が保持されます。同時に実行される閲覧者は、進行中の検査を共有します。[起動前の準備状態](./console.md#stacks)を参照してください。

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
| 受信側の停止と再開 | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| 受信側のルーティングとハンドオフ | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| 配置 | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| リリース準備 | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| マイグレーションとリカバリ | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations` |
| デプロイ | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, review? })` は `admin` 専用です。`review` を省略すると、マウントされたチェックアウトおよび保持されたコンテナに対して、2 つの異なる 40 文字の Git コミット間における単一の `lua/*.lua` 変更に対するローカル作業ツリーゲートウェイのリロードをプレビューします（`operation: 'reload'` または `'adopt'`）。返された 64 文字の SHA-256 `review` ダイジェストを渡すと、その正確な遷移が適用され、ローカルパス、ファイル内容、またはワーカーの観測結果を記録せずに `project.infrastructure.reload-gateway` が監査記録されます。

`reviewGatewayPreparation` と `retryPublishedApplications`（いずれも `admin` 専用）は、直接ゲートウェイアップロードが拒否された後のレビュー済みリカバリを調整します。`reviewGatewayPreparation` はホストリースのもとで、インストール済みアプリケーションツリーの両方、ダイレクトセレクタ、配信中の世代、および拒否証跡を検証し、`{ gatewayReview }` を返します。`gatewayReview` を `retryPublishedApplications` に渡すと、アプリケーションの再インストール、セレクタの変更、またはゲートウェイのリロードを行うことなく、静的ファイルのみを対象とした単一のリトライを実行します。

`updateProject({ name, path })` は、プロジェクト名、登録履歴、有効なスタック設定、およびワークスペース名前空間を保持したまま、登録された場所を変更します。ディレクトリのベースネームはリネーム要求ではありません。プロジェクトを別のリリースディレクトリへ移動する前に、実行中／起動中のスタックを停止してください。次回の起動時に新しいパスから設定が再読み込みされます。パスが拒否された場合、登録は変更されません。更新にはイミュータブルなリリースディレクトリを使用してください。可変の `current` シンボリックリンクを使用すると、プロセス定義とインストール済みパッケージ ID の間に不整合が生じる可能性があります。

ロール：すべての読み取り操作（`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`）は `viewer` 権限が必要です。`startStack`、`stopStack`、`resumeInstalledStack` は `operator` 権限、プロジェクト CRUD（`addProject`, `updateProject`, `removeProject`）およびスタック CRUD（`createStack`, `deleteStack`）は `admin` 権限が必要です。ターゲット変更操作（`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`）にも `admin` 権限が必要です。これらは実行可能なデプロイ設定ではなく、ターゲットの意図を永続化します。[ワークスペース契約](./topology.md)を参照してください。

`reviewStackStop({ project, stack, keepInfrastructure? })` と `stopStack({ project, stack, review?, keepInfrastructure? })` は、同じ厳格なブール値モードを共有します。省略または `false` の場合は、アプリケーション停止後にスタックのコンテナを削除します。`true` の場合は、コンテナとその所有権を保持します。文字列、数値、`null` は無効です。このモードはレビューダイジェスト、ノードプラン、および署名付きクラスタ許可証の一部であるため、切り替えるとレビューは無効になります。確定された保持レシートには `keepInfrastructure: true`、`keptContainers`、および空の `removedContainers` リストが記録されます。公開用の `stopOperation.keepInfrastructure` は、ページやバックエンドのリロードをまたいで選択されたモードを引き継ぎます。保持を有効にするとリリース選択は維持されますが、完全停止と同様にアプリケーションの自動起動は無効になります。これにより管理者専用の実行パスが追加されたり、閲覧者に変更権限が付与されたりすることはありません。

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

暗号化シークレットの CRUD です。

| メソッド | 効果 |
| ------ | ------ |
| `get({key})` | 復号して 1 件読み取る |
| `set({key, value})` | 暗号化して保存する |
| `delete({key})` | 削除する |
| `list()` | キーを一覧表示する（値は非表示） |

常に `admin` ロールによって制限されます。

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

デーモン間の状態同期（クラスタモードで使用されるサービス間通信）です。

| メソッド | 効果 |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | 保留中の同期データを取得する |
| `issueAlertDrill()` | 認証済みコントローラ向けにワーカー上でマーク付きテストインシデントをキューに入れる |
| `inspectAlertDrill(ticket)` | 元のチケットに対するワーカーの証跡を読み取る。どちらのドリルメソッドも `service_role` が必要です。 |
| `ackDrained({ids})` | 呼び出し元が永続的に受信したデータを承認する |
| `getSyncStatus()` | 現在の同期状態 |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | 保持された履歴メトリクスの境界付きページを読み取る（admin またはサービス ID） |
| `acknowledgeReconciliation({proofs})` | ペイロードにバインドされたデータベース証明に対して保持された証跡を精算する（サービス ID のみ） |

`drainBuffer` と `readUnverifiedMetrics` は管理者および認証済みマシンを受け付けます。ドレインされたバッチの承認または履歴証跡の精算を行えるのは `service_role` のみです。管理者はコントローラ上の `OmnitronNodes.reconcileNodeMetrics` を通じてレコードの検査および修復を行います。デフォルトは検査です。修復するには `restore: true` を渡します。コントローラは各バッチを認証済みノード接続にバインドします。すべての Console 読み取りロールおよび認証済みマシンは `getSyncStatus` を呼び出すことができます。

本番環境のレプリケーションでは、マスターの認証済みメッシュ接続を使用して各スレーブから `drainBuffer` バッチを取得します。マスターはバッチを取り込んでから `ackDrained` を呼び出します。保留中のエントリは承認されるまでリトライ可能な状態で残ります。拒否されたエントリは保留中のままとなります。恒久的に破棄されたエントリはエラーとしてログに記録され、明示的に承認されます。

レプリケーションを診断する際は、保留中のエントリ、最後の承認、ノードへの到達性、およびメッシュログを検査してください。読み取り不能な状態は未確定（unknown）であり、バックログが空であることを意味しません。

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

ホストインベントリです。

| メソッド | 効果 |
| ------ | ------ |
| `getSnapshot({ fresh? }?)` | ホストの CPU、メモリ、マウント、外部インターフェース、コンテナ、および実行中のデーモン。キャッシュされたスナップショットが古くなっている場合、最新の読み取りは 1 つの共有された収集完了を待機します。 |

Web アプリではこれをホスト情報カードに使用します。

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

`getRelayStats()` は、マスター上の認可された閲覧者およびマシンピアに対してリレー統計を返します。ワーカーはログおよびメトリクスのレプリケーションに認証済み `OmnitronSync` プロトコルを使用します。コントローラはコミットされたデータを承認します。[レプリケーション証跡](./cluster.md)を参照してください。

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

コントローラ、ワーカー、およびスタンドアロンデーモンが参加状況を報告します。登録済みのコントローラは、さらに PostgreSQL リースも報告します。

| メソッド | 効果 |
| --- | --- |
| `getClusterState()` | 権限、理由、永続エポック、リースの鮮度、観測されたリーダー、およびピア数 |
| `stepDown()` | ローカルで降格し、このコントローラのエポックを解放する |
| `isLeader()` | このノードが確定済みの有効なリースを保持しているかどうか |

すべての読み取りには viewer / operator / admin またはコントロールプレーンのサービス ID が必要です。降格（`stepDown`）には管理者権限が必要です。以前の匿名投票メソッドおよびハートビートメソッドは削除されました。リースの観測はリモートでの副作用に対するフェンスにはなりません。[クラスタ調整](./cluster.md)を参照してください。

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

分散トレースの取り込みおよびクエリです。

| メソッド | 効果 |
| ------ | ------ |
| `ingestSpan(span)` | 単一のスパンを送信する |
| `ingestBatch({spans})` | 複数のスパンを送信する |
| `getTrace({traceId})` | 単一のトレースを取得する |
| `queryTraces(filter)` | サービス / 処理時間 / ステータス / 時間範囲でフィルタリングする |
| `getServiceMap()` | 導出されたサービス呼び出しトポロジー |

## 認証ロールのまとめ {#auth-role-recap}

| ロール | メンバー | 主な権限 |
| ----------- | ---------------------------------- | ------------------ |
| `viewer` | `viewer`, `operator`, `admin` | 読み取り専用の検査 |
| `operator` | `operator`, `admin` | ライフサイクル + スケール |
| `admin` | `admin` のみ | 任意の実行、自動化、SSH、シャットダウン、シークレット、ロール変更 |
| 匿名 | ソケットアクセス権を持つ任意のユーザー | `ping` および公開サインイン／セッションエンドポイント |

同一サービス上のメソッドでも必要なロールが異なる場合があります：
- `OmnitronAuth.signIn` は匿名で呼び出せます。`OmnitronAuth.getActiveSessions` は認証済みの呼び出し元（`@Public({ auth: true })`）を必要とし、呼び出し元自身の ID に対して動作します（admin 限定ではありません）。
- `OmnitronProject.listProjects` は viewer、`OmnitronProject.startStack` は operator、`OmnitronProject.deleteStack` は admin です。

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

URL（`tcp://server:9700`）を置き換えるだけで、同じコードがリモートデーモンに対しても動作します。

### リクエスト専用ブートストラップ宣言 — `defineRequestOnly` {#define-request-only}

シールされたブートストラップアーティファクトが、副作用を伴うバックグラウンドタスクを明示的な検証まで延期しつつ、シフトしたポートオフセット上でリクエストを受け付ける必要がある場合は、`@omnitron-dev/omnitron` の `defineRequestOnly(input, spec)`（`RequestOnlyDefinition`、`RequestOnlySpec`）を使用してその定義をエクスポートします。これにより、リスナーポートや公開されたトポロジを持たないバックグラウンド専用モジュールが除外され、`spec.portOffset` が適用されるとともに、ライフサイクルフックがシールされるため、メタデータリーダーや通常のプロセス所有者が延期されたワーカーを誤って起動することを防ぎます。

## アンチパターン {#anti-patterns}

- **RBAC なしでパブリック TCP プレーン経由の変更メソッドを呼び出す。** オペレーターレベルのメソッドはアプリケーションの状態を変更します。適切な認証の背後でのみ公開してください。
- **RPC 上での長時間実行呼び出し。** 一部のメソッド（デプロイ、バックアップの復元）は数分間実行されることがあります。長時間保持される RPC ではなく、ファイア・アンド・フォーゲットのパターン（実行を開始し、ステータスをポーリングする）を使用してください。
- **デーモンへの未認証テレメトリの送信。** マネージドワーカーはアウトボックスにレプリケーションエントリを保持します。登録済みノードとその永続化レシートを通じて配信を監視してください。
- **`OmnitronSync` をパブリック API として扱う。** これはデーモン間の内部配管です。その形式はリリース間で予告なく変更される場合があります。

## リリースおよび監査サービス {#release-and-audit-services}

`OmnitronRelease` は `preflight`、`list`、`get`、`getLog`、`builds`、`getBuild`、`previewTests`、`build`、`stopBuild`、`prune`、`attest`、`attestOnNode`、および `deployments` を提供します。オペレーターは `previewTests` を使用して、ビルドを開始する前にリクエストされたプロジェクトリビジョンでのテスト選択を確認できます。ビルドの実行とアーティファクトの状態は、デプロイ履歴とは分離されています。ワークフローについては、[リリースと検証](./releases.md)を参照してください。

`OmnitronAudit` は `available` と `list` を公開しており、いずれも管理者のみに制限されています。空の結果を「操作が行われなかった証拠」と解釈する前に、可用性を確認してください。監査証跡には、誰がコントロールプレーンの変更をリクエストしたかとその結果が記録されます。

## コンソール管理と SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`、`listUsers`、`createUser`、`setRole`、`revokeSessions`。トランザクション、監査、および失効については、[コンソールアクセス](./access.md)を参照してください。

`OmnitronTerminal`: `capabilities`、`inspectHost`、`trustHost`、`open`、`list`、`read`、`write`、`resize`、`close`。所有権、ホスト検証、および境界付きバイナリ I/O については、[SSH ワークスペース](./terminal.md)を参照してください。どちらのサービスもマスターに登録されており、アプリケーションのユーザー管理 API ではありません。


## ファイルワークスペースサービス {#file-workspace-services}

| ファイル | サービス ID | メソッド数 | ロールゲート |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | 管理者 + ライブの人間セッション / 信頼されたローカル CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | 認証済みメッシュサービス ID |

`OmnitronFiles` はマスター専用の管理者 API です: `roots`、`archiveFormats`、`list`、`stat`、`readText`、`readChunk`、`saveText`、`mkdir`、`rename`、`trash`、`trashList`、`restore`、`beginUpload`、`uploadChunk`、`uploadStatus`、`finishUpload`、`acknowledgeUpload`、`abortUpload`、`copy`、`transfers`、`stackNodeTransfers`、`controlTransfer`。各呼び出しは人間の権限を再検証し、変更およびコンテンツ読み取りには監査インテントが必要です。

`OmnitronFileNode.invoke` は各ノード上で実行され、認証済みコントロールプレーンサービスピアに対してのみ v1 型付きファイルプロトコルを受け付けます。これは OS アクセス、プライベートステージング、および耐久性のある書き込みレシートを実装しています。ブラウザーやアプリケーションの RPC プロキシではありません。[ファイルワークスペース](./files.md)を参照してください。


`OmnitronProject` における受信側の停止、再開、ルーティング、およびハンドオフ操作は、認証されたマシン資格情報のみを受け付けます。`stopStack` と `resumeInstalledStack` は、オペレーターに代わってこれらを調整します。ノードは効果を適用する前に所有権とアドミッションを検証します。その耐久性のあるレシートは、トランスポートの中断後にコントローラーから利用可能です。

`OmnitronProject` はまた、6 つのメソッド（`planPreservedMigration`、`preservedMigrationEnrollment`、`reviewPreservedMigration`、`applyPreservedMigration`、`preservedMigrationStatus`、`receivePreservedMigration`）を通じてレビュー済みの追加的 PostgreSQL マイグレーションを調整し、ライターフェンシングと耐久性のある結果の永続化を受信側の独立したローカル Unix ソケット `OmnitronPreservedDataOwner` サービス（`@omnitron-dev/omnitron/recovery-review` の `serveMigrationDataOwner`）に委譲します。`OmnitronFlows` はさらに、`OmnitronAlerts.markNotificationsRead` と並行して `markNotificationsRead`（および `notifications` 上の `inboxFor`）を公開し、Netron 経由でプライベート受信トレイの既読レシートを同期します（`daemon.inbox_changed`）。`OmnitronInfra` 上のコンテナ変更は `ManagedContainerTarget`（`expectedContainerId`）を受け取るため、古いアクションが再作成されたコンテナに対して作用することはありません。[レビュー済みの追加的 PostgreSQL マイグレーション](./migrations.md#reviewed-additive-postgres-migrations)を参照してください。

## 関連項目 {#see-also}

- [デーモン](./daemon.md) — `OmnitronDaemon` サービスと認証モデル
- [アーキテクチャ](./architecture.md) — これらのサービスが存在する場所
- [CLI](./cli.md) — ほとんどのコマンドはここの 1 つのメソッドに直接マッピングされます
- [コンソール](./console.md) — Web アプリは同じサービスを使用します
