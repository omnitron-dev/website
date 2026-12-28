---
sidebar_position: 6
id: "ja/omnitron/services-reference"
slug: "/ja/docs/omnitron/services-reference"
title: "サービスリファレンス"
description: "デーモンが公開するすべての RPC サービスの一覧（サービス名、メソッド、ロール）。"
locale: "ja"
canonicalId: "omnitron/services-reference"
canonicalSha256: "6779cee7f73337f9"
---

# サービスリファレンス {#services-reference}

以下の表から、[インデックス化されたソース](../reference/api-index.mdx)のサービス ID とパブリックメソッド数を確認できます。クライアントが呼び出せるメソッドは、ロール、トランスポート制限、有効化されているモジュールによって決まります。ローカルの管理者と登録済みのピアは、フロー転送をレビューする際に異なるサービスを使用します。[デーモン認証](./daemon.md#auth-flow)

Web サイトリポジトリのルートからこのページを再検証するには、サンプルパスを別途取得した Omni ソースチェックアウトのパスに置き換えて実行します。

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

このチェックでは、デーモンおよびインポートされた Titan ヘルスサービスから各サービスクラスと固有の `@Public` メソッドを読み取り、この表と比較します。[ソースチェックアウトの手順](../community/contributing.md#work-on-the-documentation)を参照してください。

## クイックインデックス {#quick-index}

| ファイル | サービス ID (Netron) | メソッド数 | ロールゲート（代表例） |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | コントロールプレーンの読み取り（ステータス）、ローカル Unix 管理者（コントロールアドレスおよび Console 公開） |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer（有効な権限）+ admin（アカウント） |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + ライブヒューマンセッション / 信頼済みローカル CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer（読み取り + 自身の既読確認）+ operator（変更） |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | 混在（5 つが allowAnonymous、2 つが認証必須） |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer（読み取り）+ admin（変更） |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer（履歴）+ operator（デプロイ / ロールバック） |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer（サブスクライブ、アンサブスクライブ、統計） |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | viewer による読み取りおよび operator によるインベントリ変更 |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | operator がグラフのプレビューとルーム提案の送信を行い、管理者が有効化・配信・既読確認を管理します。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | 管理者が準備・招待・取り消し・配信および受信側コントローラーの受領確認を行います。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | ピアのプローブおよび受領確認のための登録済みサービス ID と転送アドミッション。 |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | viewer のインベントリ参照、operator のコンテナ制御、制限付きのホストおよびゲートウェイ操作 |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | ログクエリと統計には viewer、`readLocalLaunchLogs` には `service_role` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | viewer のインベントリ参照、operator のバンドル操作、admin の修復・訓練・システム遷移 |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | 各操作は登録済み ID、署名、またはセレモニー固有の証明を検証します。[オーナーリカバリ](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + ライブヒューマンセッション / 信頼済みローカル CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 88 | viewer が読み取りとレビューを行い、operator が起動・停止を実行し、管理者が登録・ローカルゲートウェイの再読み込み・レビュー済み追加型 PostgreSQL マイグレーション・マシン資格情報受信側プロトコルを管理します。 |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | viewer のインベントリ参照、operator のテストプレビュー・ログ・ビルド・アテステーション、admin のプルーニングとオーバーライド |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | プライベートなローカル Unix ソケット経由でのインスタンス管理者。 |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | operator のルーム操作、ターンスコープのツール、およびローカル接続されたアダプター。 |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | コントロールプレーンの読み取り、制限付きの修復、およびマシン専用の訓練操作 |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer（読み取り）、operator/admin（取り込み） |

クラスター参加関連のサービスは、コントローラー、ワーカー、およびスタンドアロンデーモンで公開されます。

| ファイル | サービス ID (Netron) | メソッド数 | ロールゲート |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | 認証済み読み取りおよび管理者によるステップダウン |

さらに、コアスーパーバイザーのサービスがあります。

| ファイル | サービス ID | メソッド数 | ロールゲート |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | 混在 — [デーモン](./daemon.md#rpc-surface--omnitrondaemon-service)を参照 |

デーモンはロール保護されたメトリクスファサードを公開し、Titan ヘルスサービスをインポートします。

| ファイル | サービス ID | メソッド数 | ロールゲート |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | viewer / コントロールプレーンの読み取り（`getStorageStatus` を含む）、operator / コントロールプレーンの `flush`、admin の `cleanup` および `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | `live` と `ready` はパブリック、5 つの詳細メソッドにはコントロールプレーンの読み取りアクセスが必要 |

`OmnitronMetrics` はすべてのメソッドで認可を必要とします。特定のデーモンが未認証の接続に対してどの診断メソッドを公開しているかを確認するには、`omnitron doctor` を使用してください。観測された公開状態は `auth.anonymous-surface` として報告されます。

## 命名規則 {#naming-convention}

ほとんどのサービス ID は、バージョンサフィックスを持たない `Omnitron<Subsystem>` というパスカルケース（PascalCase）の形式を使用しています。`Health@1.0.0` は例外であり、名前が変更されることはありません。この ID は `@omnitron-dev/titan-health` をインポートするすべてのアプリケーション向けに宣言された Netron 独自のバージョン付き形式であるため、Omnitron 側で変更できるものではありません。クエリを実行する際はサフィックスを含めて指定してください。

## `availableServices` に一覧表示される内容 {#what-availableservices-lists}

`query_interface` が失敗すると、デーモンは自身が保持している ID の一覧をログに出力します。この一覧はこのページの**スーパーセット**です。管理対象のアプリケーションが独自のサービスを同じ Netron レジストリに登録するためです。たとえば、アプリケーションはデーモン自身のサービスと並んで `TransformWorker` を登録できます。したがって、その一覧に名前が含まれていてもデーモンのサービスである証拠にはならず、またこのページに記載がなくても欠落しているわけではありません。

Netron の標準インターフェース機構を使用してサービスにクエリを実行します。

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI と Web アプリは内部でまさにこの処理を行っています。型付きクライアントインターフェースは `@omnitron-dev/omnitron/dto/services` サブパスから公開されています（`IDaemonService`、`IProjectRpcService`、`IOmnitronAuthService`、`IOmnitronLogsService`、`IInfraService`）。その他のサービスは `queryInterface(serviceId)` を介して型指定なしでクエリできます。

## サービス別の概要 {#per-service-summary}

各サブセクションには、直接呼び出せるメソッドを記載しています。完全なパラメーターおよび戻り値の型については、`src/services/<name>.rpc-service.ts` およびそこからインポートされている `src/shared/dto/` の型を参照してください。

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

オペレーターが定義したしきい値（メトリクスが値を超えた、アプリが N 回クラッシュしたなど）に対するアラートルールと配信を管理します。

| メソッド | 効果 |
| ------ | ------ |
| `getRules()` | すべてのアラートルールを取得します |
| `createRule(...)` | 新しいルールを定義します |
| `updateRule({id, expectedRevision?, ...})` | ルールを部分更新します（オプションの `expectedRevision` で同時編集をガードします） |
| `deleteRule({id, expectedRevision?})` | ルールを削除します（オプションの `expectedRevision` を持つ `AlertRuleTarget`） |
| `getEvents({ruleId?, status?, limit?})` | 発火したアラートイベントを取得します |
| `acknowledgeAlert({alertId, acknowledgedBy})` | 確認済みとしてマークします |
| `getActiveAlerts({limit?, inboxFor?})` | 現在発火中で未解決のアラートを取得します（ユーザーごとの既読状態を射影するには `inboxFor` を渡します） |
| `markNotificationsRead({inboxFor, ids})` | ユーザーごとのアラート受信トレイの既読確認を永続化します（`viewer` 以上） |
| `getSummary()` | 集計件数（open / acknowledged / resolved）を取得します |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

ユーザー認証、セッション管理、JWT 発行を行います。

| メソッド | 効果 |
| ------ | ------ |
| `signIn(credentials)` | セッションを開始し、JWT とセッション ID を返します |
| `validateToken({token})` | JWT を検証し、クレームを返します |
| `validateSession({sessionId})` | セッション ID を検証します |
| `refreshSession({sessionId})` | セッションの有効期限を更新します |
| `signOut({sessionId})` | セッションを破棄します |
| `getActiveSessions()` | 呼び出し元自身のアクティブなセッションを一覧表示します |
| `changePassword({oldPassword, newPassword})` | セルフサービスのパスワード変更を行います |

`signIn`、`validateToken`、`validateSession`、`refreshSession`、および `signOut` はすべて `allowAnonymous` です（セッション ID またはトークン自体が資格情報となります）。`getActiveSessions` と `changePassword` は `@Public({ auth: true })` であり、認証済みの任意の呼び出し元が自身の ID に対して操作を行います（admin 限定ではありません）。

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

データベースのバックアップ、リストア、スケジューリングを行います。

| メソッド | 効果 |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | 1 つのデータベースに対するワンショットバックアップを作成します |
| `createArtifactBackup({project, stack, kind, bucket?})` | 1 つのスタックの `storage-objects`（バケットを明示指定）または `tor-keys` をキャプチャします |
| `createAllBackups(...)` | 登録されているすべてのデータベースをバックアップします |
| `createFullBackup(...)` | データベース以外の状態を含むフルバックアップを作成します |
| `listBackups({database?})` | 利用可能なバックアップを一覧表示します |
| `restoreBackup({backupId, operationId?})` | バックアップからリストアします |
| `deleteBackup({backupId})` | バックアップファイルを削除します |
| `setSchedule({database, cron})` | 定期バックアップを設定します |
| `getSchedule({database})` | 現在のスケジュールを読み取ります |
| `listSchedules()` | 設定されているすべてのスケジュールを取得します |
| `getBackupStatus()` | 有効なデータベース転送バジェット、スケジュール結果、次回実行予定、およびスタックカバレッジを取得します |
| `removeSchedule({database})` | スケジュールを削除します |
| `listOperations()` | レビュー済みの不明なバックアップを含む、保留中のバックアップおよびリストアのレシートを取得します |
| `getOperation({id})` | 保持されている操作レシートを読み取ります（存在しない場合は `null`） |
| `cancelOperation({id, revision})` | レビュー済みの正確な操作リビジョンのキャンセルをリクエストします |
| `reconcileOperation({id, revision})` | バックエンドの所有権が失われた後に保持されている実行証跡を検査します（効果の再実行は決して行いません） |
| `acknowledgeUnknownBackup({id, revision, reason})` | 不明な結果とリストア制限を保持したまま新しいバックアップを許可する管理者の決定を記録します（0.4.13 以降で利用可能） |

`omnitron backup` コマンドによって駆動されます。読み取り操作（`listBackups`、`getSchedule`、`listSchedules`、`getBackupStatus`、`listOperations`、`getOperation`）は `viewer` 権限が必要であり、すべての変更操作には `admin` 権限が必要です。

操作 ID は 1 回の試行を識別するため、同じ ID を再利用してもバックアップやリストアが再度実行されることはありません。キャンセルや調整（reconciliation）を行う前に最新のレシートを読み取ってください。リビジョンが変更されている場合は拒否されます。キャンセルは完了が未確認の間は `cancelling` または `unknown` を返すことがあり、リストアによってすでに適用されたデータベース書き込みを取り消すことはありません。調整は記録された実行リソースを観測するものであり、プロセスが存在しないことから成功を推測したり、未確認の操作を再実行したりすることはできません。管理者によるレビューは認証済みのアクターと正確なリビジョンを記録しますが、アーカイブを認定したりエグゼキューターを停止したりするものではありません。オンライン／オフラインのアドミッションおよび互換ランタイムの要件については、[不明なバックアップのレビュー](./cli.md#backup-unknown-review)を参照してください。

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

レガシーのアプリ単位の操作レコードへの互換アクセスを提供します。

| メソッド | 効果 |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | 拒否されます: リリース／スタックデプロイワークフローを使用してください |
| `rollback({app, deployedBy?})` | 変更前に拒否されます。スタックワークフローから以前のリリースを選択してください |
| `getHistory({app?, limit?})` | 保持されているレガシーの操作レコードです。ラベルはアーティファクトの証跡ではありません |
| `listDeployableApps()` | 空のリストを返します: アプリ単位のアーティファクト実行エンジンはインストールされていません |

過去の戦略ラベルは記録されたリクエストとして保持されているものであり、実装されたロールアウトの証跡ではありません。

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Docker および SSH を横断した Omnitron 管理対象ターゲットのディスカバリーを行います。

| メソッド | 効果 |
| ------ | ------ |
| `discoverContainers()` | ローカルの Docker をスキャンします |
| `discoverNodes({hosts})` | 指定されたホストを SSH スキャンします |
| `scanAll()` | 統合スキャンを実行します |

`omnitron discover` によって使用されます。

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Netron 上のクロスプロセスイベントバスです。Web アプリはライブ UI 更新のためにここへサブスクライブします。

| メソッド | 効果 |
| ------ | ------ |
| `subscribe({channels, ...})` | サブスクライバーを登録し、`subscriberId` を返します |
| `unsubscribe()` | 呼び出し元の接続が所有するサブスクリプションを解除します |
| `getStats()` | サブスクライバー数を取得します |

3 つのメソッドはいずれもビューアーを許可します。パブリッシュはデーモン内部で行われます。

型付きのチャネル定数およびイベントペイロードは `@omnitron-dev/omnitron/dto/events` からエクスポートされます（`APP_EVENTS`、`INFRA_EVENTS`、`ALERT_EVENTS`、`METRICS_EVENTS`、`PROJECT_EVENTS`、`STACK_EVENTS`、`NODE_EVENTS`、`DAEMON_EVENTS` — `DAEMON_EVENTS.INBOX_CHANGED` = `'daemon.inbox_changed'` を含む — `ALL_EVENT_CHANNELS`、`DAEMON_EVENT_TASK` = `'omnitron:event'`、および `DaemonEvent<T>` と `EventChannel` の各型）：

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
| `listNodes()` | 登録されているすべてのノードを取得します |
| `getNode({nodeId})` | 1 つのノードを検査します |
| `getSummary()` | 集約されたヘルス状態および件数を取得します |
| `registerNode(registration)` | フリートにノードを追加します |
| `removeNode({nodeId})` | ノードを削除します |
| `setRole({nodeId, role})` | ノードを昇格または降格します |
| `drainNode({nodeId})` | ノードからワークロードをドレインします |

読み取り系メソッド（`listNodes`、`getNode`、`getSummary`）は `viewer` 権限を要求し、変更系メソッド（`registerNode`、`removeNode`、`setRole`、`drainNode`）は `operator` 権限を要求します。スケジューラーは自身の登録情報に対してローカルの生存状態（liveness）を記録します。

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

アクティブヘルスプローブです。オンデマンドで HTTP / TCP / DB チェックを実行します。

| メソッド | 効果 |
| ------ | ------ |
| `checkApp({appName, port?})` | 1 つのアプリをプローブします |
| `checkApps()` | すべてのアプリをプローブします |
| `checkInfrastructure()` | Postgres / Redis などをプローブします |
| `checkAll()` | プラットフォーム全体のヘルスレポートを取得します |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

プロビジョニング済みインフラストラクチャのインベントリ管理、コンテナ制御、およびホスト所有のイングレス管理を行います。

| メソッド | 効果 |
| ------ | ------ |
| `getState()` | 完全なインフラストラクチャ状態（コンテナ、環境変数、ネットワーク）を取得します |
| `listContainers()` | 管理対象となっているすべてのコンテナを一覧表示します |
| `getConnectionInfo({service})` | 論理サービスに対する解決済みのホスト / ポート / 認証情報を取得します |
| `getContainerLogs({container, tail?})` | 1 つのコンテナのログ末尾を取得します |
| `startContainer({container, expectedContainerId?})` | 管理対象コンテナ（`ManagedContainerTarget`）を起動します |
| `stopContainer({container, expectedContainerId?})` | 管理対象コンテナ（`ManagedContainerTarget`）を停止します |
| `removeContainer({container, expectedContainerId?})` | 管理対象コンテナ（`ManagedContainerTarget`）を削除します |
| `reviewStack` | 既存のスタックインフラストラクチャをリコンサイルせずに、保持対象として検査します |
| `provisionStack` / `inspectHostServices` | 実行ホスト上のインフラストラクチャをリコンサイルまたは検査します |
| `observeHostStartup` | コマンドライン、ログ、認証情報を読み取らずに、選択されたホストユニットをポーリングします |
| `selectGatewayModule` | 受信側の停止下で保持されたゲートウェイ上のレビュー済み Lua モジュールを検証および選択します |
| `configureHostIngress` / `getHostIngress` | イングレスの所有権を設定するか、設定済み／観測された状態を読み取ります |
| `checkHostIngress` / `validateHostIngress` | 提案された変更を検査し、公開入力を検証します |
| `applyHostIngress` / `removeHostIngress` | ジェネレーションチェック付きで所有者のイングレスを公開または削除します |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | 期待されるジェネレーションを使用して、所有者を復元するかテイクオーバーをロールバックします |
| `recoverHostIngress` | 中断されたイングレス公開を復旧します |

ビューアーはインベントリとログを読み取ることができます。コンテナの起動、停止、削除にはオペレーターまたは管理者権限が必要です。接続詳細、プロビジョニング、ホスト検査、ゲートウェイ選択はオペレーター、管理者、および認証済みマシンを許可します。イングレス設定、テイクオーバーのロールバック、および復旧には `admin` または `service_role` が必要です。サービス認証情報（service credential）は、それが許可されているメソッドのみを付与します。

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Kubernetes 連携機能を提供します。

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

`omnitron k8s ...` によって駆動されます。すべてのメソッドで `admin` が必要です。

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

ログのクエリとストリーミングを提供します。

| メソッド | 効果 |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | ログをフィルタリングします |
| `getLogStats()` | アプリ単位のログサイズおよびローテーション統計を取得します |
| `getIngestionStats()` | 取り込み数／ドロップ数の合計およびバッファ深度を取得します |
| `streamLogs({app?, level?, search?, tail?, since?})` | 末尾 `tail` 件のエントリを古い順に返します（デフォルト 100 件） |
| `readLocalLaunchLogs({app, ...})` | ローカルの stdout/stderr 起動ファイルを読み取ります（`service_role`） |

`omnitron logs` は `queryLogs` または `streamLogs` を呼び出します。全文検索フィルターは `grep` ではなく `search` である点、および `streamLogs` はポーリングであり、現在時刻までを区切りとした 1 ページを返すだけでサブスクリプションを開いたまま維持するわけではない点にご注意ください。

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

登録済みマシンの確認、ヘルス履歴の検査、またはソフトウェアの管理を行うには `OmnitronNodes` を使用します。操作順序については [Linux への配信と復旧](./cluster.md#linux-system-delivery) を参照してください。

| メソッドカテゴリ | メソッド |
| --------------- | ------- |
| インベントリ | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| チェック | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| 履歴 | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| その他 | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| リモートデーモン | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| メッシュおよびテレメトリ | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| 履歴の修復（admin） | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| バンドル操作 | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [アラート配信ドリル](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| パッシブステージ復旧 | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| システムの配信と有効化 | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| アップグレード | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| マネージドバックエンドのロールアウト | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Web アプリが緑・黄・赤の稼働率バー（uptime bar）を描画するために使用する機構も含まれています。

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Console、CLI、およびローカル MCP で共有される Xec およびシェル自動化機能です。Omnitron 0.4.13 以降、`prepareRun`、`startRun`、`resumeRun`、`reconcileRun`、および呼び出し元が生成する安定した実行 ID は、単一の永続的な実行コントラクトを共有します。すべてのメソッドで `admin` が必要であり、人間のセッションはサービス境界で再検証されます。変更操作は、有効化される前に監査インテント（audit intent）を記録する必要があります。

| メソッド | 効果 |
| ------ | ------ |
| `createPipeline(definition)` | パイプラインを定義します |
| `updatePipeline({id, definition, expectedRevision})` | ID と実行履歴を保持したまま、レビュー済みの定義を条件付きで置き換えます |
| `getPipeline({id})` | 1 つのパイプライン、そのリビジョン、および条件付き更新の可否を読み取ります |
| `listPipelines()` | 登録されているすべての定義を一覧表示します |
| `listWorkspace({project, stack?, limit?})` | 選択されたワークスペースの定義および過去の実行サマリーを返します。定義は現在のターゲットを使用し、実行は承認時に記録されたターゲットを使用します。 |
| `deletePipeline({id})` | パイプラインを削除します |
| `prepareRun({runId, id, expectedRevision, params?})` | 実行せずに安定したリクエストを永続化します |
| `startRun({runId, expectedDigest, params?})` | レビュー済みのリクエストを 1 回取得（claim）するか、既存のレシートを復旧します |
| `resumeRun({runId, expectedDigest, params?})` | 完了した作業を保持し、不確実な影響をブロックしながら、レビュー済みのチェックポイントを続行します |
| `reconcileRun({runId})` | ディスパッチを行わずにリモートの起動レシートを検査し、ターゲットの収束または不明な結果を保持します |
| `executePipeline({runId, id, expectedRevision, params?})` | 同じ安定した実行 ID コントラクトを通じて準備（prepare）および開始（start）を行います |
| `cancelRun({runId})` | キャンセルを要求し、所有されている実行の完了を待機します |
| `getRunStatus({runId})` | ステップごとの制限付き出力および診断情報を含む 1 つの実行を取得します |
| `listRuns({pipelineId?, limit?})` | 制限付きの履歴サマリーを取得します。ステップ出力およびパラメーターは除外されます |
| `inspectPhysicalRestore({project, stack, ...})` | PostgreSQL の物理リストアリハーサルおよび記録された証跡を検査します |

実行制限、リビジョンのレビュー、キャンセル、および障害復旧については [Xec 自動化](./automation.md) を参照してください。`kind: "release"` ステップは `PipelineReleaseTarget`（登録済みのプロジェクト、スタック、アプリ、プロデューサーアーティファクト ID、およびパッケージ相対のコンパイル済みエントリー）を保持します。検証済みの常駐オーナーが実行可能ファイルを提供します。試行ごとの `PipelineReleaseExecution` レコードは、観測されたインストールおよびオーナーの証跡を保存済みの定義とは分離して保持します。[ピン留めされたリリースステップ](./automation.md#execute-a-pinned-release) を参照してください。子プロセスは、信頼できないエージェントコードのためのサンドボックスではありません。

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` は管理者（admin）専用です。制約された子プロセス内でブートストラップ宣言を取得し、最後に成功したスナップショットを永続化します。`refreshed` とアプリケーションごとの `failures` を返し、失敗時には以前のメタデータを保持します。閲覧者（viewer）向けの `getTopology` および `getTopologyWorkspace` は、ブートストラップコードをインポートせずに宣言ソース、取得時刻、およびカバレッジ警告を報告します。[宣言カバレッジ](./topology.md#declaration-coverage)を参照してください。

`inspectInstalledArtifacts({ project, stack })` は明示的な閲覧者（viewer）操作です。保持されているアーカイブのハッシュおよびバイト数をリリースカタログと比較し、変更されたインストール済みエントリポイントやフレームワークのビルドメタデータを報告します。起動レシートは作成しません。これに対応するノード側のメソッド `OmnitronDaemon.inspectInstalledArtifacts({ names })` は、正規の所有者インベントリキーを受け付け、人間の閲覧者に加えて認証済みのクラスターサービスアイデンティティを許可します。いずれも読み取り専用かつ有界であり、ステータスポーリングには含まれません。[リリースの証跡](./releases.md#understand-what-is-built-and-what-is-running)を参照してください。

`diagnoseStack({ project, stack })` は閲覧者（viewer）操作です。プロビジョニングやアプリケーションブートストラップのインポートを行うことなく、タイムスタンプ付きの前提条件チェック、計画された変更、および明示的な未検証カバレッジを返します。インポートされた設定名は Start と同じランタイムスコープに解決され、レポートにはパブリックなプロジェクト名とスタック名が保持されます。同時に読み取りを行うリクエストは、実行中の検査を共有します。[起動前の準備状態](./console.md#stacks)を参照してください。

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
| 受信側ノードの停止と再開 | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| 受信側ノードのルーティングとハンドオフ | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| 配置 | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| リリース準備 | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| マイグレーションとリカバリ | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| デプロイ | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, review? })` は管理者（admin）専用です。`review` を指定しない場合、マウントされたチェックアウトと保持されたコンテナに対して、2 つの異なる 40 文字の Git コミット間における単一の `lua/*.lua` 変更について、ローカル作業ツリーのゲートウェイリロードをプレビューします（`operation: 'reload'` または `'adopt'`）。返された 64 文字の SHA-256 `review` ダイジェストを渡すと、その正確な遷移が適用され、ローカルパス、ファイル内容、またはワーカーの観測結果を記録することなく `project.infrastructure.reload-gateway` が監査されます。

`reviewGatewayPreparation` と `retryPublishedApplications`（いずれも管理者専用）は、直接のゲートウェイアップロードが拒否された後のレビュー済みリカバリを調整します。`reviewGatewayPreparation` はホストリース下で、インストール済みの両アプリケーションツリー、直接セレクター、提供中の世代、および拒否証跡を検証し、`{ gatewayReview }` を返します。`gatewayReview` を `retryPublishedApplications` に渡すと、アプリケーションの再インストール、セレクターの変更、ゲートウェイのリロードを行わずに、静的ファイルのみを対象とした単一の再試行を実行します。

`updateProject({ name, path })` は、プロジェクト名、登録履歴、有効化されたスタック設定、およびワークスペース名前空間を保持したまま、登録済みの場所を変更します。ディレクトリのベース名は名前変更のリクエストとはみなされません。プロジェクトを別のリリースディレクトリに移動する前に、実行中または起動中のスタックを停止してください。次回の起動時に新しいパスから設定が再読み込みされます。パスが拒否された場合、登録は変更されません。更新にはイミュータブルなリリースディレクトリを使用してください。ミュータブルな `current` シンボリックリンクを使用すると、プロセス定義とインストール済みパッケージのアイデンティティが一致しなくなる可能性があります。

ロール：すべての読み取り操作（`listProjects`、`getProject`、`scanRequirements`、`getProjectApps`、`getTopology`、`getTopologyInventory`、`getTopologyWorkspace`、`listStacks`、`getStack`、`getStackStatus`、`diagnoseStack`、`reviewStackStop`）は `viewer`、スタック操作（`startStack`、`stopStack`、`resumeInstalledStack`）は `operator`、プロジェクトの CRUD（`addProject`、`updateProject`、`removeProject`）およびスタックの CRUD（`createStack`、`deleteStack`）は `admin` で制御されます。ターゲットの変更操作（`saveTopologyDraft`、`planTopology`、`applyTopologyPlan`）にも `admin` が必要です。これらは実行可能なデプロイ設定ではなく、ターゲットの意図を永続化します。[ワークスペースコントラクト](./topology.md)を参照してください。

`reviewStackStop({ project, stack, keepInfrastructure? })` と `stopStack({ project, stack, review?, keepInfrastructure? })` は、同じ厳格なブール値モードを共有します。省略または `false` の場合、アプリケーションの停止後にスタックのコンテナが削除されます。`true` の場合、コンテナとその所有権が保持されます。文字列、数値、および `null` は無効です。このモードはレビューダイジェスト、ノードプラン、および署名済みクラスター許可証の一部であり、切り替えるとレビューが無効になります。確定された保持レシートには、`keepInfrastructure: true`、`keptContainers`、および空の `removedContainers` リストが記録されます。パブリックな `stopOperation.keepInfrastructure` は、ページやバックエンドのリロードをまたいで選択されたモードを引き継ぎます。保持を行う場合でも、完全停止と同様にリリース選択は維持されますが、アプリケーションの自動起動は無効になります。これにより管理者専用の実行パスが追加されたり、閲覧者に変更権限が付与されたりすることはありません。

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

暗号化されたシークレットの CRUD です。

| メソッド | 効果 |
| ------ | ---- |
| `get({key})` | 1 件を復号して読み取る |
| `set({key, value})` | 暗号化して保存する |
| `delete({key})` | 削除する |
| `list()` | キーの一覧を取得する（値は非表示） |
| `generate({key, bytes?, encoding?})` | ランダムなシークレットを生成して保存する（平文は返さない） |
| `copy({from, to})` | 平文を公開せずに Vault キー間でシークレットをコピーする |

常に `admin` ロールによって制御されます。

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

デーモン間の状態同期です（サービス間通信であり、クラスターモードで使用されます）。

| メソッド | 効果 |
| ------ | ---- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | 保留中の同期データを取得する |
| `issueAlertDrill()` | 認証済みコントローラー向けに、ワーカー上でマーク付きのテストインシデントをキューに入れる |
| `inspectAlertDrill(ticket)` | 元のチケットに対するワーカーの証跡を読み取る。両方のドリルメソッドには `service_role` が必要です。 |
| `ackDrained({ids})` | 呼び出し元が永続的に取得した項目を確認応答する |
| `getSyncStatus()` | 現在の同期状態を取得する |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | 保持された履歴メトリクスの有界ページを読み取る（管理者またはサービスアイデンティティ） |
| `acknowledgeReconciliation({proofs})` | ペイロードにバインドされたデータベース証明と照合して、保持された証跡を確定する（サービスアイデンティティのみ） |

`drainBuffer` と `readUnverifiedMetrics` は管理者および認証済みマシンを受け付けます。ドレインされたバッチの確認応答や履歴証跡の確定を実行できるのは `service_role` のみです。管理者はコントローラー上の `OmnitronNodes.reconcileNodeMetrics` を通じてレコードの検査および修復を行います。デフォルトでは検査のみが行われます。修復を行うには `restore: true` を渡してください。コントローラーは各バッチを認証済みノード接続にバインドします。Console のすべての読み取りロールと認証済みマシンは `getSyncStatus` を呼び出すことができます。

本番環境のレプリケーションでは、マスターの認証済みメッシュ接続を使用して、各スレーブから `drainBuffer` バッチを取得します。マスターは `ackDrained` を呼び出す前にバッチを取り込みます。確認応答されるまで、保留中のエントリは再試行可能な状態で残ります。拒否されたエントリは保留のままとなります。恒久的に破棄されたエントリはエラーとしてログに記録され、明示的に確認応答されます。

レプリケーションを診断する際は、保留中のエントリ、最後の確認応答、ノードの到達可能性、およびメッシュログを確認してください。読み取りが利用不可である場合は、バックログが空なのではなく「不明」であることを意味します。

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

ホストインベントリです。

| メソッド | 効果 |
| ------ | ---- |
| `getSnapshot({ fresh? }?)` | ホストの CPU、メモリ、マウント、外部インターフェース、コンテナ、および実行中のデーモンを取得する。キャッシュされたスナップショットが古くなっている場合、フレッシュ読み取りは 1 回の共有収集処理の完了を待機します。 |

Web アプリはこれを host-info カードに使用します。

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

`getRelayStats()` は、マスター上の認可された閲覧者およびマシンピアに対してリレー統計を返します。ワーカーはログおよびメトリクスのレプリケーションに認証済みの `OmnitronSync` プロトコルを使用します。コントローラーはコミットされたデータに対して確認応答を行います。[レプリケーションの証跡](./cluster.md)を参照してください。

管理者は `previewReset({ scope })` で対象テーブルを確認し、`resetHistory({ scope, review })` で確定します。コントローラーは同じトランザクション内で処理記録を保存します。`resetReceipt({ scope, review })` で取得できます。 [`omnitron telemetry reset`](./cli.md#telemetry-reset)

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

コントローラー、ワーカー、およびスタンドアロンデーモンが自身の参加状況を報告します。登録済みのコントローラーはさらに PostgreSQL リースを報告します。

| メソッド | 効果 |
| --- | --- |
| `getClusterState()` | 権限、理由、永続エポック、リースの鮮度、観測されたリーダー、およびピア数 |
| `stepDown()` | ローカルで降格し、このコントローラーのエポックを解放する |
| `isLeader()` | このノードが確定済みのフレッシュなリースを保持しているかどうか |

すべての読み取り操作には、viewer/operator/admin またはコントロールプレーンのサービスアイデンティティが必要です。ステップダウンには管理者権限が必要です。以前の匿名の投票メソッドおよびハートビートメソッドは削除されました。リースの観測はリモートでの作用に対するフェンスにはなりません。[クラスターコーディネーション](./cluster.md)を参照してください。

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

分散トレースの取り込みとクエリです。

| メソッド | 効果 |
| ------ | ---- |
| `ingestSpan(span)` | 単一のスパンを送信する |
| `ingestBatch({spans})` | 複数のスパンを送信する |
| `getTrace({traceId})` | 1 件のトレースを取得する |
| `queryTraces(filter)` | サービス / 処理時間 / ステータス / 時間範囲でフィルタリングする |
| `getServiceMap()` | 導出されたサービス呼び出しトポロジーを取得する |

## 認証ロールのまとめ {#auth-role-recap}

| ロール | メンバー | 主な権限 |
| ----------- | ---------------------------------- | ------------------ |
| `viewer` | `viewer`、`operator`、`admin` | 読み取り専用の検査 |
| `operator` | `operator`、`admin` | ライフサイクル操作 + スケーリング |
| `admin` | `admin` のみ | 任意の実行、自動化、SSH、シャットダウン、シークレット、ロール変更 |
| 匿名 | ソケットへのアクセス権を持つすべてのユーザー | `ping` および公開サインイン／セッションエンドポイント |

同じサービス内のメソッドでも、必要なロールは異なる場合があります：
- `OmnitronAuth.signIn` は匿名アクセスです。`OmnitronAuth.getActiveSessions` は認証済みの任意の呼び出し元（`@Public({ auth: true })`）を必要とし、呼び出し元自身のアイデンティティに対して動作するため、管理者限定ではありません。
- `OmnitronProject.listProjects` は `viewer`、`OmnitronProject.startStack` は `operator`、`OmnitronProject.deleteStack` は `admin` です。

## コードからサービスを呼び出す {#querying-a-service-from-your-code}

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

URL を変更する（`tcp://server:9700`）だけで、同じコードがリモートデーモンに対しても動作します。

### リクエスト専用のブートストラップ宣言 — `defineRequestOnly` {#define-request-only}

封印されたブートストラップアーティファクトが、明示的な検証まで副作用を伴うバックグラウンドタスクを遅延させつつ、シフトされたポートオフセットでリクエストを受け付ける必要がある場合は、`@omnitron-dev/omnitron` の `defineRequestOnly(input, spec)`（`RequestOnlyDefinition`、`RequestOnlySpec`）を使用してその定義をエクスポートします。これにより、リスナーポートや公開トポロジを持たないバックグラウンド専用モジュールが除外され、`spec.portOffset` が適用され、ライフサイクルフックが封印されるため、メタデータの読み取り側や通常のプロセス所有者が遅延ワーカーを誤って起動してしまうことを防げます。

## アンチパターン {#anti-patterns}

- **RBAC なしでパブリック TCP プレーン越しに変更メソッドを呼び出すこと。** オペレーターレベルのメソッドはアプリケーションの状態を変更するため、必ず適切な認証の背後に公開してください。
- **RPC 上で長時間実行される呼び出しを行うこと。** 一部のメソッド（デプロイやバックアップの復元など）は数分間実行される場合があるため、RPC 接続を長時間維持するよりも、fire-and-forget パターン（実行を開始し、ステータスをポーリングする）を使用してください。
- **認証されていないテレメトリをデーモンに送信すること。** マネージドワーカーはレプリケーションエントリをアウトボックスに保持します。登録済みノードとその永続化レシートを通じて配信を監視してください。
- **`OmnitronSync` をパブリック API として扱うこと。** これはデーモン間の内部連携用（plumbing）であり、リリース間で予告なく仕様が変更される可能性があります。

## リリースおよび監査サービス {#release-and-audit-services}

`OmnitronRelease` は、`preflight`、`list`、`get`、`getLog`、`builds`、`getBuild`、`previewTests`、`build`、`stopBuild`、`prune`、`attest`、`attestOnNode`、および `deployments` を提供します。オペレーターはビルドを開始する前に、`previewTests` を使用して指定したプロジェクトリビジョンにおけるテスト選択を確認できます。ビルドの実行状態およびアーティファクトの状態は、デプロイ履歴とは分離されています。ワークフローについては、[リリースと検証](./releases.md)を参照してください。

`OmnitronAudit` は `available` と `list` を公開しており、どちらも管理者に限定されています。空の結果を「操作が一切行われなかった証拠」と解釈する前に、まず利用可能かどうかを確認してください。監査証跡には、誰がコントロールプレーンの変更を要求したかと、その結果が記録されます。

## コンソール管理と SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`、`listUsers`、`createUser`、`setRole`、`revokeSessions`。トランザクション、監査、および失効については、[コンソールアクセス](./access.md)を参照してください。

`OmnitronTerminal`: `capabilities`、`inspectHost`、`trustHost`、`open`、`list`、`read`、`write`、`resize`、`close`。所有権、ホスト検証、および境界付きバイナリ I/O については、[SSH ワークスペース](./terminal.md)を参照してください。どちらのサービスもマスター上に登録されており、アプリケーションのユーザー管理用 API ではありません。

## その他のデーモンサービスメソッド {#additional-daemon-service-methods}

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
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + 有効な有人セッション / 信頼されたローカル CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | 認証済みメッシュサービスアイデンティティ |

`OmnitronFiles` はマスター専用の管理者 API です：`roots`、`archiveFormats`、`list`、`stat`、`readText`、`readChunk`、`saveText`、`mkdir`、`rename`、`trash`、`trashList`、`restore`、`beginUpload`、`uploadChunk`、`uploadStatus`、`finishUpload`、`acknowledgeUpload`、`abortUpload`、`copy`、`transfers`、`stackNodeTransfers`、`controlTransfer`。各呼び出しでは人間の操作権限が再検証され、変更操作およびコンテンツの読み取りには監査インテントが必要です。

`OmnitronFileNode.invoke` は各ノード上で動作し、認証済みのコントロールプレーンサービスピアに対してのみ v1 型付きファイルプロトコルを受け付けます。OS アクセス、プライベートステージング、および永続書き込みレシートを実装しています。これはブラウザやアプリケーション用の RPC プロキシではありません。[ファイルワークスペース](./files.md)を参照してください。


`OmnitronProject` における受信側での停止、再開、ルーティング、およびハンドオフの各操作は、認証済みのマシン認証情報のみを受け付けます。`stopStack` および `resumeInstalledStack` は、オペレーターに代わってこれらの操作を調整します。ノードは、変更を適用する前に所有権とアドミッションを検証します。それらの永続レシートは、トランスポートの中断後でもコントローラーから取得可能です。

`OmnitronProject` はまた、6 つのメソッド（`planPreservedMigration`、`preservedMigrationEnrollment`、`reviewPreservedMigration`、`applyPreservedMigration`、`preservedMigrationStatus`、`receivePreservedMigration`）を通じてレビュー済みの追加型 PostgreSQL マイグレーションを調整し、ライターフェンシングと結果の永続化を、受信側の独立したローカル Unix ソケットサービスである `OmnitronPreservedDataOwner`（`@omnitron-dev/omnitron/recovery-review` の `serveMigrationDataOwner`）に委譲します。さらに `OmnitronFlows` は、`OmnitronAlerts.markNotificationsRead` と並んで `markNotificationsRead`（および `notifications` 上の `inboxFor`）を公開し、Netron 経由でプライベート受信トレイの既読レシートを同期します（`daemon.inbox_changed`）。`OmnitronInfra` 上のコンテナ変更操作は `ManagedContainerTarget`（`expectedContainerId`）を受け取るため、古いアクションが再作成されたコンテナに対して誤って作用することはありません。[レビュー済みの追加型 PostgreSQL マイグレーション](./migrations.md#reviewed-additive-postgres-migrations)を参照してください。

## 関連項目 {#see-also}

- [デーモン](./daemon.md) — `OmnitronDaemon` サービスと認証モデル
- [アーキテクチャ](./architecture.md) — これらのサービスが配置される場所
- [CLI](./cli.md) — ほとんどのコマンドはここにある 1 つのメソッドに直接対応しています
- [コンソール](./console.md) — Web アプリは同じサービスを使用しています
