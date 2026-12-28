---
sidebar_position: 6
id: "ja/omnitron/services-reference"
slug: "/ja/docs/omnitron/services-reference"
title: "サービスリファレンス"
description: "デーモンが公開するすべての RPC サービス（サービス名、メソッド、ロール）を一覧にまとめています。"
locale: "ja"
canonicalId: "omnitron/services-reference"
canonicalSha256: "a162dfba300fcc2b"
---

# サービスリファレンス {#services-reference}

以下の[インデックス済みソース](../reference/api-index.mdx)に対応するサービス ID と公開メソッド数を確認できます。クライアントがどの呼び出しを実行できるかは、ロール、トランスポート制限、および有効化されているモジュールによって決まります。ローカルの管理者と登録済みピアは、フロー転送をレビューする際に異なるサービスを使用します。[デーモン認証](./daemon.md#auth-flow)

サンプルパスを別途取得した Omni ソースチェックアウトのパスに置き換えて、Web サイトリポジトリのルートからこのページを再確認できます。

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

このチェックは、デーモンおよびインポートされた Titan ヘルスサービスから各サービスクラスとその独自の `@Public` メソッドを読み取り、この表と比較します。詳しくは[ソースチェックアウトの手順](../community/contributing.md#work-on-the-documentation)を参照してください。

## クイックインデックス {#quick-index}

| ファイル | サービス ID (Netron) | メソッド数 | ロールゲート（代表例） |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | コントロールプレーン読み取り（ステータス）; ローカル Unix 管理者（制御アドレスおよび Console 公開） |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer（有効な権限）+ admin（アカウント） |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + ライブの人間セッション / 信頼されたローカル CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer（読み取り + 自身の既読確認）+ operator（変更） |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | 混在（5 件が allowAnonymous、2 件が認証必須） |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer（読み取り）+ admin（変更） |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer（履歴）+ operator（デプロイ / ロールバック） |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer（購読、購読解除、統計） |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | viewer による読み取りと operator によるインベントリ変更 |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | operator がグラフのプレビューとルーム提案の送信を実行します。管理者が有効化、配信、および既読確認を管理します。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | 管理者が準備、招待、取り消し、配信、および受信側コントローラーの受領確認を行います。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | ピアプローブおよび受領確認のための登録済みサービス ID と転送アドミッション。 |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | viewer によるインベントリ参照、operator によるコンテナ制御、制限されたホストおよびゲートウェイ操作 |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | ログクエリと統計は viewer、`readLocalLaunchLogs` は `service_role` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | viewer によるインベントリ参照、operator によるバンドル操作、admin による修復、訓練、およびシステム遷移 |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | 各操作は登録済み ID、署名、またはセレモニー固有の証明を検証します。[オーナーリカバリ](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + ライブの人間セッション / 信頼されたローカル CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 88 | viewer による読み取りとレビュー、operator による起動/停止、管理者による登録管理、ローカルゲートウェイの再読み込み、レビュー済み追加型 PostgreSQL マイグレーション、およびマシン認証情報受信プロトコル |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | viewer によるインベントリ参照、operator によるテストプレビュー・ログ・ビルド・アテステーション、admin によるプルーニングとオーバーライド |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | プライベートなローカル Unix ソケット経由のインスタンス管理者。 |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | operator によるルーム操作、ターンスコープのツール、およびローカル接続されたアダプター。 |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | コントロールプレーン読み取り、制限された修復、およびマシン専用の訓練操作 |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`。[`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer（読み取り）; operator / admin（取り込み） |

クラスターへの参加機能は、コントローラー、ワーカー、およびスタンドアロンデーモンで公開されています。

| ファイル | サービス ID (Netron) | メソッド数 | ロールゲート |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | 認証済み読み取りと管理者によるステップダウン |

さらに、コアスーパーバイザーがあります。

| ファイル | サービス ID | メソッド数 | ロールゲート |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | 混在 — [デーモン](./daemon.md#rpc-surface--omnitrondaemon-service) を参照 |

デーモンはロールで保護されたメトリクスファサードを公開し、Titan ヘルスサービスをインポートしています。

| ファイル | サービス ID | メソッド数 | ロールゲート |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | viewer / コントロールプレーン読み取り（`getStorageStatus` を含む）; operator / コントロールプレーン `flush`; admin `cleanup` および `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | `live` と `ready` は公開、5 つの詳細メソッドにはコントロールプレーン読み取りアクセスが必要 |

`OmnitronMetrics` はすべてのメソッドで認可を必要とします。特定のデーモンが未認証接続に対してどの診断メソッドを公開しているかを確認するには、`omnitron doctor` を使用してください。観測された公開状況は `auth.anonymous-surface` として報告されます。

## 命名規則 {#naming-convention}

ほとんどのサービス ID は、バージョンサフィックスのない PascalCase 形式 `Omnitron<Subsystem>` を使用します。`Health@1.0.0` は例外であり、名前が変更されることはありません。この ID は Netron 独自のバージョン付き形式であり、このモジュールをインポートするすべてのアプリケーションに対して `@omnitron-dev/titan-health` が宣言しているため、omnitron 側で変更できるものではないためです。クエリを実行する際はサフィックスを含めて指定してください。

## `availableServices` が一覧表示する内容 {#what-availableservices-lists}

`query_interface` が失敗すると、デーモンは自身が保持している ID の一覧をログに出力します。その一覧はこのページの**スーパーセット**です。管理対象のアプリケーションは、同じ Netron レジストリに独自のサービスを登録します。たとえば、アプリケーションはデーモン自身のサービスと並べて `TransformWorker` を登録できます。その一覧に名前が含まれていてもデーモンのサービスである証拠にはならず、このページに記載されていないからといって欠落しているわけでもありません。

Netron の標準インターフェース機構を使用してサービスをクエリします。

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI と Web アプリも内部でまったく同じ処理を行っています。型付きのクライアントインターフェースは `@omnitron-dev/omnitron/dto/services` サブパスから公開されています（`IDaemonService`、`IProjectRpcService`、`IOmnitronAuthService`、`IOmnitronLogsService`、`IInfraService`）。その他のサービスは `queryInterface(serviceId)` を使用して型なしでクエリできます。

## サービス別サマリー {#per-service-summary}

各サブセクションでは、直接呼び出せるメソッドを一覧にしています。パラメーターと戻り値の完全な型については、`src/services/<name>.rpc-service.ts` およびそこからインポートされている `src/shared/dto/` の型を参照してください。

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

オペレーターが定義したしきい値（メトリクスの値超過、アプリの N 回クラッシュなど）に対するアラートルールと配信機能です。

| メソッド | 効果 |
| ------ | ------ |
| `getRules()` | すべてのアラートルールを取得します |
| `createRule(...)` | 新しいルールを定義します |
| `updateRule({id, expectedRevision?, ...})` | ルールを部分更新します（省略可能な `expectedRevision` により同時編集を防止します） |
| `deleteRule({id, expectedRevision?})` | ルールを削除します（省略可能な `expectedRevision` 付きの `AlertRuleTarget`） |
| `getEvents({ruleId?, status?, limit?})` | 発火したアラートイベントを取得します |
| `acknowledgeAlert({alertId, acknowledgedBy})` | 確認済みとしてマークします |
| `getActiveAlerts({limit?, inboxFor?})` | 現在発火中で未解決のアラートを取得します（ユーザーごとの既読状態を投影するには `inboxFor` を渡します） |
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
| `getActiveSessions()` | 呼び出し元自身のアクティブなセッション一覧を取得します |
| `changePassword({oldPassword, newPassword})` | セルフサービスでパスワードを変更します |

`signIn`、`validateToken`、`validateSession`、`refreshSession`、および `signOut` はすべて `allowAnonymous` です（セッション ID またはトークン自体が認証情報となります）。`getActiveSessions` と `changePassword` は `@Public({ auth: true })` であり、認証済みのすべての呼び出し元が自身の ID に対して操作できます（admin による制限はありません）。

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

データベースのバックアップ、リストア、およびスケジューリングを行います。

| メソッド | 効果 |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | 単一データベースのワンショットバックアップを作成します |
| `createArtifactBackup({project, stack, kind, bucket?})` | 1 つのスタックの `storage-objects`（明示的なバケット指定）または `tor-keys` を取得します |
| `createAllBackups(...)` | 登録されているすべてのデータベースをバックアップします |
| `createFullBackup(...)` | データベース以外の状態も含むフルバックアップを作成します |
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
| `cancelOperation({id, revision})` | レビュー済みの正確な操作リビジョンのキャンセルを要求します |
| `reconcileOperation({id, revision})` | バックエンドの所有権が失われた後に保持されている実行証跡を検査します（処理を再実行することはありません） |
| `acknowledgeUnknownBackup({id, revision, reason})` | 不明な結果とリストア制限を保持したまま新しいバックアップを許可する管理者の判断を記録します（0.4.13 以降で利用可能） |

`omnitron backup` コマンドから操作されます。読み取り操作（`listBackups`、`getSchedule`、`listSchedules`、`getBackupStatus`、`listOperations`、`getOperation`）は `viewer` 権限が必要であり、すべての変更操作には `admin` 権限が必要です。

操作 ID は 1 回の試行を識別します。同じ ID を再利用しても、バックアップやリストアが再度実行されることはありません。キャンセルまたは調整（reconciliation）の前に最新のレシートを読み取ってください。リビジョンが変更されている場合は拒否されます。完了が未確認の間、キャンセルは `cancelling` または `unknown` を返す場合があり、リストアによってすでに適用されたデータベース書き込みを取り消すことはありません。調整は記録された実行リソースを観測するものであり、プロセスが存在しないことから成功を推測したり、未確認の操作を再実行したりすることはできません。管理者によるレビューは認証済みのアクターと正確なリビジョンを記録しますが、アーカイブを保証したりエグゼキューターを停止したりするものではありません。オンライン／オフラインのアドミッションおよび互換ランタイム要件については、[不明なバックアップのレビュー](./cli.md#backup-unknown-review)を参照してください。

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

レガシーなアプリ単位の操作レコードへの互換性アクセスです。

| メソッド | 効果 |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | 拒否されます。リリース／スタックのデプロイワークフローを使用してください |
| `rollback({app, deployedBy?})` | 変更を行う前に拒否されます。スタックワークフローから前のリリースを選択してください |
| `getHistory({app?, limit?})` | 保持されているレガシー操作レコードです。ラベルはアーティファクトの証跡ではありません |
| `listDeployableApps()` | 空のリストを返します。アプリ単位のアーティファクトエグゼキュータはインストールされていません |

過去の戦略ラベルは記録されたリクエストとして保持されており、実装されたロールアウトの証跡ではありません。

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Docker および SSH 全体で Omnitron 管理対象ターゲットを検出します。

| メソッド | 効果 |
| ------ | ------ |
| `discoverContainers()` | ローカル Docker をスキャンします |
| `discoverNodes({hosts})` | 指定されたホストを SSH スキャンします |
| `scanAll()` | 統合スキャンを実行します |

`omnitron discover` で使用されます。

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Netron 上のクロスプロセスイベントバスです。Webapp はライブ UI 更新のためにここをサブスクライブします。

| メソッド | 効果 |
| ------ | ------ |
| `subscribe({channels, ...})` | サブスクライバーを登録し、`subscriberId` を返します |
| `unsubscribe()` | 呼び出し元の接続が所有するサブスクリプションを解除します |
| `getStats()` | サブスクライバー数を返します |

3 つのメソッドはいずれも viewer を許可します。パブリケーションはデーモン内部で行われます。

型付きのチャネル定数とイベントペイロードは `@omnitron-dev/omnitron/dto/events` からエクスポートされています（`APP_EVENTS`、`INFRA_EVENTS`、`ALERT_EVENTS`、`METRICS_EVENTS`、`PROJECT_EVENTS`、`STACK_EVENTS`、`NODE_EVENTS`、`DAEMON_EVENTS` — `DAEMON_EVENTS.INBOX_CHANGED` = `'daemon.inbox_changed'` を含む — `ALL_EVENT_CHANNELS`、`DAEMON_EVENT_TASK` = `'omnitron:event'`、および `DaemonEvent<T>` 型と `EventChannel` 型）：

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

クロスノードのフリート操作（ノードの登録、ドレイン、ロール設定）を行います。

| メソッド | 効果 |
| ------ | ------ |
| `listNodes()` | 登録されているすべてのノードを返します |
| `getNode({nodeId})` | 1 つのノードを検査します |
| `getSummary()` | 集約されたヘルス／カウント情報を返します |
| `registerNode(registration)` | フリートにノードを追加します |
| `removeNode({nodeId})` | ノードを削除します |
| `setRole({nodeId, role})` | ノードを昇格／降格します |
| `drainNode({nodeId})` | ノードからワークロードをドレインします |

読み取り操作（`listNodes`、`getNode`、`getSummary`）は `viewer` 権限を要求し、変更操作（`registerNode`、`removeNode`、`setRole`、`drainNode`）は `operator` 権限を要求します。スケジューラは自身の登録に対してローカルの生存状況（liveness）を記録します。

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

アクティブなヘルスプローブです。オンデマンドで HTTP／TCP／DB チェックを実行します。

| メソッド | 効果 |
| ------ | ------ |
| `checkApp({appName, port?})` | 1 つのアプリをプローブします |
| `checkApps()` | すべてのアプリをプローブします |
| `checkInfrastructure()` | Postgres／Redis などをプローブします |
| `checkAll()` | プラットフォーム全体のヘルスレポートを取得します |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

プロビジョニング済みインフラストラクチャのインベントリ、コンテナ制御、およびホスト所有のイングレスを管理します。

| メソッド | 効果 |
| ------ | ------ |
| `getState()` | インフラストラクチャの完全な状態（コンテナ、環境変数、ネットワーク）を取得します |
| `listContainers()` | 管理対象コンテナをすべて一覧表示します |
| `getConnectionInfo({service})` | 論理サービスに対する解決済みのホスト／ポート／認証情報を取得します |
| `getContainerLogs({container, tail?})` | 1 つのコンテナのログ末尾を取得します |
| `startContainer({container, expectedContainerId?})` | 管理対象コンテナ（`ManagedContainerTarget`）を起動します |
| `stopContainer({container, expectedContainerId?})` | 管理対象コンテナ（`ManagedContainerTarget`）を停止します |
| `removeContainer({container, expectedContainerId?})` | 管理対象コンテナ（`ManagedContainerTarget`）を削除します |
| `reviewStack` | 再調整を行わずに、保持のために既存のスタックインフラストラクチャを検査します |
| `provisionStack` / `inspectHostServices` | 実行ホスト上のインフラストラクチャを再調整または検査します |
| `observeHostStartup` | コマンドライン、ログ、認証情報を読み取らずに、選択したホストユニットをポーリングします |
| `selectGatewayModule` | 受信側停止のもとで、保持されているゲートウェイ上のレビュー済み Lua モジュールを検証して選択します |
| `configureHostIngress` / `getHostIngress` | イングレスの所有権を設定するか、設定済み／観測済みの状態を読み取ります |
| `checkHostIngress` / `validateHostIngress` | 提案された変更を検査し、公開入力を検証します |
| `applyHostIngress` / `removeHostIngress` | 世代チェック付きで所有者のイングレスを公開または削除します |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | 期待される世代を使用して所有者を復元するか、テイクオーバーをロールバックします |
| `recoverHostIngress` | 中断されたイングレス公開を復旧します |

viewer はインベントリとログを読み取ることができます。コンテナの起動、停止、削除には operator または administrator 権限が必要です。接続詳細、プロビジョニング、ホスト検査、ゲートウェイ選択は operator、administrator、および認証済みマシンを許可します。イングレス設定、テイクオーバーのロールバック、および復旧には `admin` または `service_role` が必要です。サービス認証情報は、その認証情報が許可するメソッドのみを付与します。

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

`omnitron k8s ...` から利用されます。すべてのメソッドで `admin` 権限が必要です。

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

ログのクエリとストリーミングを行います。

| メソッド | 効果 |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | ログをフィルタリングします |
| `getLogStats()` | アプリごとのログサイズとローテーション統計を取得します |
| `getIngestionStats()` | 取り込み数／ドロップ数の合計とバッファ深度を取得します |
| `streamLogs({app?, level?, search?, tail?, since?})` | 末尾 `tail` 件のエントリを古い順に返します（デフォルト 100 件） |
| `readLocalLaunchLogs({app, ...})` | ローカルの stdout/stderr 起動ログファイルを読み取ります（`service_role`） |

`omnitron logs` は `queryLogs` または `streamLogs` を呼び出します。全文検索フィルターは `grep` ではなく `search` である点、および `streamLogs` はポーリング方式であり、現在時刻までの 1 ページを返すだけでサブスクリプションを開いたままにしない点に注意してください。

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

登録済みマシンの確認、ヘルス履歴の検査、ソフトウェアの管理には `OmnitronNodes` を使用します。操作順序については [Linux 配信と復旧](./cluster.md#linux-system-delivery) を参照してください。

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
| システム配信とアクティベーション | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| アップグレード | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| マネージドバックエンドロールアウト | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Webapp が緑／黄／赤の稼働状況バーを描画するために使用するアップタイムバー機能も含まれています。

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Console、CLI、およびローカル MCP で共有される Xec とシェルの自動化機能です。Omnitron 0.4.13 以降、`prepareRun`、`startRun`、`resumeRun`、`reconcileRun`、および呼び出し元が生成する安定した実行 ID は、単一の永続実行コントラクトを共有します。すべてのメソッドで `admin` 権限が必要であり、人間によるセッションはサービス境界で再検証されます。変更操作は効力を発揮する前に監査インテントを記録する必要があります。

| メソッド | 効果 |
| ------ | ------ |
| `createPipeline(definition)` | パイプラインを定義します |
| `updatePipeline({id, definition, expectedRevision})` | ID と実行履歴を保持したまま、レビュー済みの定義を条件付きで置換します |
| `getPipeline({id})` | 1 つのパイプライン、そのリビジョン、および条件付き更新の可否を読み取ります |
| `listPipelines()` | 登録されているすべての定義を一覧表示します |
| `listWorkspace({project, stack?, limit?})` | 選択したワークスペースの定義と過去の実行サマリーを返します。定義は現在のターゲットを使用し、実行は受付時に記録されたターゲットを使用します。 |
| `deletePipeline({id})` | パイプラインを削除します |
| `prepareRun({runId, id, expectedRevision, params?})` | 実行せずに安定したリクエストを永続化します |
| `startRun({runId, expectedDigest, params?})` | レビュー済みリクエストを 1 回だけクレームするか、既存のレシートを復旧します |
| `resumeRun({runId, expectedDigest, params?})` | 完了済みの作業を保持し、不確実な副作用をブロックしたまま、レビュー済みチェックポイントを続行します |
| `reconcileRun({runId})` | ディスパッチせずにリモート起動レシートを検査し、ターゲットの収束状態または不明な結果を保持します |
| `executePipeline({runId, id, expectedRevision, params?})` | 同じ安定した実行 ID コントラクトを通じて準備および開始を行います |
| `cancelRun({runId})` | キャンセルを要求し、所有中の実行の完了を待機します |
| `getRunStatus({runId})` | ステップごとの制限付き出力と診断情報を含む 1 つの実行を取得します |
| `listRuns({pipelineId?, limit?})` | 制限付きの履歴サマリーを取得します（ステップ出力とパラメーターは除外されます） |
| `inspectPhysicalRestore({project, stack, ...})` | 物理 PostgreSQL リストアのリハーサルと記録された証跡を検査します |

実行制限、リビジョンレビュー、キャンセル、および障害復旧については [Xec 自動化](./automation.md) を参照してください。`kind: "release"` ステップは `PipelineReleaseTarget`（登録済みプロジェクト、スタック、アプリ、プロデューサーのアーティファクト ID、およびパッケージ相対のコンパイル済みエントリー）を保持します。検証済みの常駐オーナーが実行可能ファイルを提供します。試行ごとの `PipelineReleaseExecution` レコードは、観測されたインストールとオーナーの証跡を保存済み定義とは分離して保持します。[ピン留めされたリリースステップ](./automation.md#execute-a-pinned-release) を参照してください。子プロセスは、信頼できないエージェントコードに対するサンドボックスではありません。

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` は `admin` 専用です。制限付きの子プロセス内でブートストラップ宣言を取得し、最後に成功したスナップショットを永続化します。`refreshed` とアプリケーションごとの `failures` を返し、失敗時には以前のメタデータを保持します。`viewer` 向けの `getTopology` と `getTopologyWorkspace` は、ブートストラップコードをインポートせずに宣言元、取得時刻、およびカバレッジ警告を報告します。[宣言カバレッジ](./topology.md#declaration-coverage)を参照してください。

`inspectInstalledArtifacts({ project, stack })` は明示的な `viewer` 操作です。保持されているアーカイブのハッシュおよびバイト数をリリースカタログと比較し、変更されたインストール済みエントリポイントとフレームワークのビルドメタデータを報告します。起動レシートは作成しません。ノード側の対応メソッドである `OmnitronDaemon.inspectInstalledArtifacts({ names })` は、正規のオーナーインベントリキーを受け付け、人間の閲覧者に加えて認証済みクラスターサービスアイデンティティを許可します。どちらも読み取り専用で負荷・範囲が制限されており、ステータスポーリングには含まれません。[リリース証跡](./releases.md#understand-what-is-built-and-what-is-running)を参照してください。

`diagnoseStack({ project, stack })` は `viewer` 操作です。プロビジョニングやアプリケーションのブートストラップのインポートを行わずに、タイムスタンプ付きの前提条件チェック、予定されている変更、および明示的な未検証カバレッジを返します。インポートされた設定名は Start と同じランタイムスコープに解決され、レポートには公開用のプロジェクト名とスタック名が保持されます。同時に実行された複数の読み取り要求は、進行中の検査を共有します。[起動前の準備状態](./console.md#stacks)を参照してください。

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
| 受け入れ側の停止と再開 | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| 受け入れ側のルーティングとハンドオフ | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| 配置 | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| リリース準備 | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| マイグレーションとリカバリ | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| デプロイ | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })` は `admin` 専用です。`review` を省略すると、マウントされたチェックアウトおよび保持されているコンテナに対して、異なる 2 つの 40 文字の Git コミット間における単一の `lua/*.lua` 変更に対するローカル作業ツリーのゲートウェイリロードをプレビューします（`operation: 'reload'` または `'adopt'`）。`retainedStop`（無効化されたローカルスタック上で現在完了している `--keep-infrastructure` 停止の小文字 v4 UUID）を渡すと、アプリケーションを起動せずにコールドチェックアウトゲートウェイをレビューします（`savedStart: null`、`launch: 'separate-review-required'`）。返された 64 文字の SHA-256 `review` ダイジェストを渡すと、その通りの遷移が適用され、ローカルパス、ファイル内容、ワーカーの観測結果を記録することなく `project.infrastructure.reload-gateway`（存在する場合は `retainedStop` を含む）が監査記録されます。

`reviewGatewayPreparation` および `retryPublishedApplications`（いずれも `admin` 専用）は、直接のゲートウェイアップロードが拒否された後のレビュー済みリカバリを調整します。`reviewGatewayPreparation` は、ホストリース下でインストール済みの両アプリケーションツリー、ダイレクトセレクタ、提供中の世代、および拒否証跡を検証し、`{ gatewayReview }` を返します。`retryPublishedApplications` に `gatewayReview` を渡すと、アプリケーションの再インストール、セレクタの変更、またはゲートウェイのリロードを行うことなく、静的ファイルのみを対象とした単一のリトライを実行します。

`updateProject({ name, path })` は、プロジェクト名、登録履歴、有効化されたスタック設定、およびワークスペース名前空間を保持したまま登録場所を変更します。ディレクトリのベース名は名前変更のリクエストとはみなされません。プロジェクトを別のリリースディレクトリへ移動する前に、実行中または起動中のスタックを停止してください。設定は次回の起動時に新しいパスから再読み込みされます。パスが拒否された場合、登録内容は変更されません。更新には不変のリリースディレクトリを使用してください。可変の `current` シンボリックリンクを使用すると、プロセス定義とインストール済みパッケージのアイデンティティが一致しなくなるおそれがあります。

ロール: すべての読み取り操作（`listProjects`、`getProject`、`scanRequirements`、`getProjectApps`、`getTopology`、`getTopologyInventory`、`getTopologyWorkspace`、`listStacks`、`getStack`、`getStackStatus`、`diagnoseStack`、`reviewStackStop`）は `viewer` を必要とし、`startStack`、`stopStack`、`resumeInstalledStack` は `operator` を、プロジェクトの CRUD（`addProject`、`updateProject`、`removeProject`）およびスタックの CRUD（`createStack`、`deleteStack`）は `admin` を必要とします。ターゲットの変更操作（`saveTopologyDraft`、`planTopology`、`applyTopologyPlan`）にも `admin` が必要です。これらは実行可能なデプロイ設定ではなく、ターゲットの意図を永続化します。[ワークスペース契約](./topology.md)を参照してください。

`reviewStackStop({ project, stack, keepInfrastructure? })` と `stopStack({ project, stack, review?, keepInfrastructure? })` は、同じ厳格なブール値モードを共有します。省略または `false` の場合、アプリケーションの停止後にスタックのコンテナを削除します。`true` の場合は、コンテナとその所有権を保持します。文字列、数値、および `null` は無効です。このモードはレビューダイジェスト、ノードプラン、および署名付きクラスター許可証の一部であるため、切り替えるとレビューは無効になります。確定した保持レシートには `keepInfrastructure: true`、`keptContainers`、および空の `removedContainers` リストが記録されます。公開用の `stopOperation.keepInfrastructure` は、ページやバックエンドのリロードをまたいで選択されたモードを引き継ぎます。保持を行う場合でも、リリース選択は維持されますが、完全停止と同様にアプリケーションの自動起動は無効になります。これにより管理者専用の実行パスが追加されたり、`viewer` に変更権限が付与されたりすることはありません。

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

暗号化されたシークレットの CRUD です。

| メソッド | 効果 |
| ------ | ------ |
| `get({key})` | 1 件を復号して読み取ります |
| `set({key, value})` | 暗号化して保存します |
| `delete({key})` | 削除します |
| `list()` | キーを一覧表示します（値は非表示） |
| `generate({key, bytes?, encoding?})` | ランダムなシークレットを生成して保存します（平文は返しません） |
| `copy({from, to})` | 平文を公開せずにボールトキー間でシークレットをコピーします |

常に `admin` ロールによる制限が適用されます。

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

デーモン間の状態同期です（サービス間通信であり、クラスターモードで使用されます）。

| メソッド | 効果 |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | 保留中の同期データを取得します |
| `issueAlertDrill()` | 認証済みコントローラー向けに、マーク付きのテストインシデントをワーカー上でキューに入れます |
| `inspectAlertDrill(ticket)` | 元のチケットに関するワーカーの証跡を読み取ります。両方の訓練メソッドには `service_role` が必要です。 |
| `ackDrained({ids})` | 呼び出し元が永続的に取得したデータを確認応答します |
| `getSyncStatus()` | 現在の同期状態です |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | 保持されている履歴メトリクスの制限付きページを読み取ります。`admin` またはサービスアイデンティティが必要です |
| `acknowledgeReconciliation({proofs})` | ペイロードに紐づけられたデータベース証明と照合して保持証跡を確定処理します（サービスアイデンティティ専用） |

`drainBuffer` および `readUnverifiedMetrics` は、管理者と認証済みマシンを受け入れます。取り出されたバッチを確認応答したり、履歴証跡を確定処理したりできるのは `service_role` のみです。管理者は、コントローラー上の `OmnitronNodes.reconcileNodeMetrics` を通じてレコードの検査および修復を行います。デフォルトは検査です。修復を行う場合は `restore: true` を渡します。コントローラーは各バッチを認証済みノード接続に紐づけます。すべての Console 読み取りロールおよび認証済みマシンが `getSyncStatus` を呼び出せます。

本番環境のレプリケーションでは、マスターの認証済みメッシュ接続を使用して各スレーブから `drainBuffer` バッチを取得します。マスターはバッチを取り込んでから `ackDrained` を呼び出します。保留中のエントリは確認応答されるまでリトライ可能な状態で保持されます。拒否されたエントリは保留のままとなります。恒久的に破棄されたエントリはエラーとしてログに記録され、明示的に確認応答されます。

レプリケーションを診断する際は、保留中のエントリ、最後の確認応答、ノードへの到達性、およびメッシュログを調査してください。読み取り値が取得できない場合はバックログが空なのではなく、状態不明であることを意味します。

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

ホストインベントリです。

| メソッド | 効果 |
| ------ | ------ |
| `getSnapshot({ fresh? }?)` | ホストの CPU、メモリ、マウント、外部インターフェース、コンテナ、および実行中のデーモンを取得します。キャッシュされたスナップショットが古くなっている場合、最新の読み取りは 1 つの共有された収集処理の完了を待機します。 |

Web アプリは、ホスト情報カードの表示にこれを使用します。

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| メソッド | ロール | 効果 |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | マスター上の認可されたリーダーおよびマシンピア向けのリレー統計情報 |
| `previewReset({ scope })` | `admin` | 対象テーブルのサイズをプレビューし（`TelemetryResetPreview`）、2 分間有効な単回使用のレビュー UUID を発行します |
| `resetHistory({ scope, review })` | `admin` | バインドされたレビューを検証し、選択されたテーブルをトランケートして、`telemetry.reset` 監査レシートを 1 つのトランザクションでコミットします（`TelemetryResetResult`） |
| `resetReceipt({ scope, review })` | `admin` | 確認応答が失われた後に、コミット済みの `TelemetryResetResult`（または `null`）を参照します |

ワーカーはログとメトリクスのレプリケーションに認証済みの `OmnitronSync` プロトコルを使用し、コントローラーがコミット済みデータを確認応答します（[レプリケーションの証跡](./cluster.md)を参照してください）。

リセット操作には、監査ストレージが有効になった PostgreSQL コントローラーが必要です（ワーカー／スレーブおよび SQLite のみのデーモンでは拒否されます）。各レビューは呼び出し元の `userId`、`sessionId`、`scope`（`'metrics' | 'logs' | 'both'`）、およびデータベース／テーブルの識別子（`oid` および `pg_relation_filenode`）にバインドされ、120 秒後に期限切れとなり、データベース処理の開始前に消費されます。

共有 DTO とランタイム型ガードは `@omnitron-dev/omnitron/dto/services` からエクスポートされます: `ITelemetryResetService`、`TelemetryResetScope`、`TelemetryResetKind`、`TelemetryResetPreview`、`TelemetryResetResult`、`telemetryResetKinds`、`isTelemetryResetScope`、`isTelemetryReview`、`isTelemetryResetPreview`、および `isTelemetryResetResult`。[`omnitron telemetry reset`](./cli.md#telemetry-reset) および [テレメトリ履歴のリセット](./observability.md#resetting-telemetry-history) を参照してください。

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

コントローラー、ワーカー、およびスタンドアロンデーモンはそれぞれの参加状況を報告します。登録済みのコントローラーは、さらに PostgreSQL リースも報告します。

| メソッド | 効果 |
| --- | --- |
| `getClusterState()` | 権限、理由、永続エポック、リースの鮮度、観測されたリーダー、およびピア数 |
| `stepDown()` | ローカルで降格し、このコントローラーのエポックを解放します |
| `isLeader()` | このノードが確定済みの新しいリースを保持しているかどうか |

すべての読み取り操作には、viewer／operator／admin またはコントロールプレーンサービスのアイデンティティが必要です。ステップダウンには管理者権限が必要です。以前の匿名投票メソッドおよびハートビートメソッドは削除されました。リースの観測はリモートでの副作用に対するフェンスにはなりません。[クラスター協調](./cluster.md)を参照してください。

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

分散トレースの取り込みおよびクエリを行います。

| メソッド | 効果 |
| ------ | ------ |
| `ingestSpan(span)` | 単一のスパンを送信します |
| `ingestBatch({spans})` | 複数のスパンをまとめて送信します |
| `getTrace({traceId})` | 1 つのトレースを取得します |
| `queryTraces(filter)` | サービス／所要時間／ステータス／時間範囲でフィルタリングします |
| `getServiceMap()` | 導出されたサービス間呼び出しトポロジを取得します |

## 認証ロールのまとめ {#auth-role-recap}

| ロール | メンバー | 主な権限 |
| ----------- | ---------------------------------- | ------------------ |
| `viewer` | `viewer`、`operator`、`admin` | 読み取り専用の参照 |
| `operator` | `operator`、`admin` | ライフサイクル管理 + スケール |
| `admin` | `admin` のみ | 任意実行、自動化、SSH、シャットダウン、シークレット、ロール変更 |
| 匿名 | ソケットアクセス権を持つすべてのユーザー | `ping` および公開サインイン／セッションエンドポイント |

同じサービス上のメソッドでも必要なロールは異なります:
- `OmnitronAuth.signIn` は匿名アクセスですが、`OmnitronAuth.getActiveSessions` は認証済みの呼び出し元（`@Public({ auth: true })`）であれば誰でも利用でき、呼び出し元自身のアイデンティティに対して動作するため、admin 権限には限定されません。
- `OmnitronProject.listProjects` は viewer、`OmnitronProject.startStack` は operator、`OmnitronProject.deleteStack` は admin です。

## コードからサービスへクエリを実行する {#querying-a-service-from-your-code}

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

URL（`tcp://server:9700`）を切り替えるだけで、同じコードがリモートデーモンに対しても動作します。

### リクエスト専用ブートストラップ宣言 — `defineRequestOnly` {#define-request-only}

封印されたブートストラップアーティファクトが、明示的な検証まで副作用を伴うバックグラウンドタスクを遅延させつつ、シフトされたポートオフセットでリクエストを受け付ける必要がある場合は、`@omnitron-dev/omnitron` の `defineRequestOnly(input, spec)`（`RequestOnlyDefinition`、`RequestOnlySpec`）を使用してその定義をエクスポートしてください。これにより、リスナーポートや公開トポロジを持たないバックグラウンド専用モジュールが除外され、`spec.portOffset` が適用され、ライフサイクルフックが封印されるため、メタデータの読み取り側や通常のプロセス所有者が遅延されたワーカーを誤って起動してしまうのを防げます。

## アンチパターン {#anti-patterns}

- **RBAC なしで公開 TCP プレーン越しに変更系メソッドを呼び出すこと。** operator レベルのメソッドはアプリケーションの状態を変更するため、必ず適切な認証の背後でのみ公開してください。
- **RPC 上での長時間実行呼び出し。** 一部のメソッド（デプロイ、バックアップ復元など）は数分間実行されることがあります。RPC を長時間保持し続けるのではなく、Fire-and-Forget パターン（実行を開始し、ステータスをポーリングする）を優先してください。
- **デーモンへ未認証のテレメトリを送信すること。** マネージドワーカーはレプリケーションエントリをアウトボックスに保持します。登録済みノードおよびその永続化レシートを通じて配信を監視してください。
- **`OmnitronSync` を公開 API として扱うこと。** これはデーモン間の内部配線です。リリース間で予告なく仕様が変更される可能性があります。

## リリースおよび監査サービス {#release-and-audit-services}

`OmnitronRelease` は `preflight`、`list`、`get`、`getLog`、`builds`、`getBuild`、`previewTests`、`build`、`stopBuild`、`prune`、`attest`、`attestOnNode`、および `deployments` を提供します。オペレーターはビルドを開始する前に、`previewTests` を使用して、指定したプロジェクトリビジョンにおけるテスト選択を確認できます。ビルドの実行およびアーティファクトの状態は、デプロイ履歴とは分離されています。ワークフローについては[リリースと検証](./releases.md)を参照してください。

`OmnitronAudit` は `available` と `list` を公開しており、どちらも管理者に限定されています。空の結果を「操作が行われなかった証拠」と解釈する前に、利用可能かどうかを確認してください。監査証跡には、誰がコントロールプレーンの変更を要求したかとその結果が記録されます。

## Console 管理と SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`、`listUsers`、`createUser`、`setRole`、`revokeSessions`。トランザクション、監査、および失効については [Console アクセス](./access.md)を参照してください。

`OmnitronTerminal`: `capabilities`、`inspectHost`、`trustHost`、`open`、`list`、`read`、`write`、`resize`、`close`。所有権、ホスト検証、および境界付きバイナリ I/O については [SSH ワークスペース](./terminal.md)を参照してください。どちらのサービスもマスター上に登録されており、アプリケーションのユーザー管理 API ではありません。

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
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + ライブの人間セッション／信頼済みローカル CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | 認証済みメッシュサービスアイデンティティ |

`OmnitronFiles` はマスター専用の管理者 API であり、`roots`、`archiveFormats`、`list`、`stat`、`readText`、`readChunk`、`saveText`、`mkdir`、`rename`、`trash`、`trashList`、`restore`、`beginUpload`、`uploadChunk`、`uploadStatus`、`finishUpload`、`acknowledgeUpload`、`abortUpload`、`copy`、`transfers`、`stackNodeTransfers`、`controlTransfer` を提供します。各呼び出しでは人間の権限が再検証され、変更操作およびコンテンツの読み取りには監査インテントが必要です。

`OmnitronFileNode.invoke` は各ノード上で実行され、認証済みのコントロールプレーンサービスピアに対してのみ v1 型付きファイルプロトコルを受け付けます。OS アクセス、プライベートステージング、および永続的な書き込みレシートを実装しており、ブラウザやアプリケーション向けの RPC プロキシではありません。[ファイルワークスペース](./files.md)を参照してください。


`OmnitronProject` における受信側の停止、再開、ルーティング、およびハンドオフ操作は、認証済みのマシン資格情報のみを受け付けます。`stopStack` と `resumeInstalledStack` は、オペレーターに代わってこれらを調整します。ノードは効果を適用する前に所有権とアドミッションを検証します。その永続的なレシートは、トランスポートの中断後でもコントローラーから参照できます。

`OmnitronProject` はまた、6 つのメソッド（`planPreservedMigration`、`preservedMigrationEnrollment`、`reviewPreservedMigration`、`applyPreservedMigration`、`preservedMigrationStatus`、`receivePreservedMigration`）を通じてレビュー済みの追加的 PostgreSQL マイグレーションを調整し、ライターのフェンシングおよび永続的な結果の保存を、受信側の独立したローカル Unix ソケット上の `OmnitronPreservedDataOwner` サービス（`@omnitron-dev/omnitron/recovery-review` の `serveMigrationDataOwner`）に委譲します。さらに `OmnitronFlows` は、Netron 経由でプライベート受信トレイの既読レシートを同期するため（`daemon.inbox_changed`）、`OmnitronAlerts.markNotificationsRead` と並んで `markNotificationsRead`（および `notifications` 上の `inboxFor`）を公開しています。`OmnitronInfra` 上のコンテナ変更操作は `ManagedContainerTarget`（`expectedContainerId`）を受け取るため、古いアクションが再作成されたコンテナに対して実行されることはありません。[レビュー済みの追加的 PostgreSQL マイグレーション](./migrations.md#reviewed-additive-postgres-migrations)を参照してください。

## 関連項目 {#see-also}

- [デーモン](./daemon.md) — `OmnitronDaemon` サービスおよび認証モデル
- [アーキテクチャ](./architecture.md) — これらのサービスが配置されている場所
- [CLI](./cli.md) — ほとんどのコマンドはここの 1 つのメソッドに直接対応しています
- [Console](./console.md) — Web アプリは同じサービスを使用しています
