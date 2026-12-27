---
sidebar_position: 6
id: "ja/omnitron/services-reference"
slug: "/ja/docs/omnitron/services-reference"
title: "サービスリファレンス"
description: "デーモンが公開するすべての RPC サービス — サービス名、メソッド、ロールの一覧です。"
locale: "ja"
canonicalId: "omnitron/services-reference"
canonicalSha256: "b36b1d8b8dd81c21"
---

# サービスリファレンス {#services-reference}

以下の表から、[インデックス済みソース](../reference/api-index.mdx)に対応するサービス ID と公開メソッド数を確認できます。クライアントがどの呼び出しを実行できるかは、ロール、トランスポート制限、および有効化されたモジュールによって決まります。ローカル管理者と登録済みピアは、フロー転送をレビューする際に異なるサービスを使用します。[デーモン認証](./daemon.md#auth-flow)

サンプルパスを別途取得した Omni ソースチェックアウトのパスに置き換えたうえで、Web サイトリポジトリのルートからこのページを再検証してください。

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

このチェックでは、デーモンおよびインポートされた Titan ヘルスサービスから各サービスクラスとそのクラス自身の `@Public` メソッドを読み取り、表の内容と比較します。[ソースチェックアウト手順](../community/contributing.md#work-on-the-documentation)を参照してください。

## クイックインデックス {#quick-index}

| ファイル | サービス ID (Netron) | メソッド数 | ロールゲート（代表例） |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | コントロールプレーン読み取り（ステータス）、ローカル Unix 管理者（制御アドレスおよび Console 公開） |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer（実効権限）+ admin（アカウント） |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + ライブヒューマンセッション / 信頼されたローカル CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 8 | viewer（読み取り）+ operator（変更） |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | 混在（5 件が allowAnonymous、2 件が認証必須） |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer（読み取り）+ admin（変更） |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer（履歴）+ operator（デプロイ / ロールバック） |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer（サブスクライブ、アンサブスクライブ、統計） |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | viewer による読み取りおよび operator によるインベントリ変更 |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 12 | オペレーターはグラフのプレビューとルーム提案の送信を実行し、管理者は有効化と配信を管理します。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | 管理者が準備、招待、失効、配信、および受信側コントローラーの受領確認を行います。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | ピアプローブおよび受領確認のための登録済みサービス ID と転送許可制御。 |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | viewer によるインベントリ参照、operator によるコンテナ制御、制限付きホストおよびゲートウェイ操作 |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | ログクエリと統計は viewer、`readLocalLaunchLogs` は `service_role` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | viewer によるインベントリ参照、operator によるバンドル操作、admin による修復、訓練（ドリル）、およびシステム移行 |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | 各操作で登録済み ID、署名、またはセレモニー固有の証明を検証します。[オーナー復旧](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + ライブヒューマンセッション / 信頼されたローカル CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 82 | viewer による読み取り・レビュー、operator による開始/停止、管理者による登録管理、ローカルゲートウェイの再読み込み、およびマシン認証情報受信プロトコル |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | viewer によるインベントリ参照、operator によるテストプレビュー・ログ・ビルド・アテステーション、admin によるプルーニングとオーバーライド |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | プライベートなローカル Unix ソケット経由のインスタンス管理者。 |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | operator によるルーム操作、ターンスコープツール、およびローカル接続アダプター。 |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | コントロールプレーン読み取り、制限付き修復、およびマシン専用訓練（ドリル）操作 |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 1 | 認証済みリレー統計 |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer（読み取り）、operator/admin（取り込み） |

クラスター参加機能は、コントローラー、ワーカー、およびスタンドアロンデーモンで公開されています。

| ファイル | サービス ID (Netron) | メソッド数 | ロールゲート |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | 認証済み読み取りおよび管理者によるステップダウン |

さらに、コアスーパーバイザーも公開されています。

| ファイル | サービス ID | メソッド数 | ロールゲート |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | 混在 — [デーモン](./daemon.md#rpc-surface--omnitrondaemon-service)を参照してください |

デーモンはロールで保護されたメトリクスファサードを公開し、Titan ヘルスサービスをインポートします。

| ファイル | サービス ID | メソッド数 | ロールゲート |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | viewer/コントロールプレーンによる読み取り（`getStorageStatus` を含む）、operator/コントロールプレーンによる `flush`、admin による `cleanup` および `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | `live` と `ready` は公開、5 つの詳細メソッドはコントロールプレーン読み取りアクセスが必要 |

`OmnitronMetrics` はすべてのメソッドで認可を必要とします。特定のデーモンが未認証の接続に対してどの診断メソッドを公開しているかを確認するには、`omnitron doctor` を使用してください。観測された公開範囲は `auth.anonymous-surface` として報告されます。

## 命名規則 {#naming-convention}

ほとんどのサービス ID は、バージョンサフィックスを持たない `Omnitron<Subsystem>` のパスカルケース形式を使用します。`Health@1.0.0` は例外であり、今後名前が変更されることはありません。この ID は、モジュールをインポートするすべてのアプリケーション向けに `@omnitron-dev/titan-health` が宣言する Netron 独自のバージョン付き形式であるため、Omnitron 側で変更するものではないためです。クエリする際はサフィックスを含めて指定してください。

## `availableServices` に一覧表示される内容 {#what-availableservices-lists}

`query_interface` が失敗すると、デーモンは自身が保持しているサービス ID をログに出力します。そのリストはこのページの**上位集合（スーパーセット）**です。管理対象アプリケーションも自身のサービスを同じ Netron レジストリに登録するため、アプリケーションはデーモン自身のサービスと並んで `TransformWorker` を登録できます。そのリストに名前が含まれていてもデーモンのサービスである証拠にはならず、このページに記載がなくても実装漏れがあるわけではありません。

Netron の標準インターフェース機構を介してサービスをクエリします。

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI および Web アプリは、内部でまさにこの処理を実行しています。型付きクライアントインターフェースは `@omnitron-dev/omnitron/dto/services` サブパスから公開されており（`IDaemonService`、`IProjectRpcService`、`IOmnitronAuthService`、`IOmnitronLogsService`、`IInfraService`）、その他のサービスは `queryInterface(serviceId)` を介して型なしでクエリできます。

## サービス別の概要 {#per-service-summary}

各サブセクションでは、直接呼び出せるメソッドを一覧表示しています。完全なパラメーター型および戻り値型については、`src/services/<name>.rpc-service.ts` と、それがインポートしている `src/shared/dto/` の型定義を参照してください。

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

オペレーターが定義したしきい値（メトリクスが値を超過、アプリが N 回クラッシュなど）に対するアラートルールおよび配信を管理します。

| メソッド | 効果 |
| ------ | ------ |
| `getRules()` | すべてのアラートルールを取得します |
| `createRule(...)` | 新しいルールを定義します |
| `updateRule({id, updates})` | ルールを部分更新します |
| `deleteRule({id})` | ルールを削除します |
| `getEvents({ruleId?, status?, limit?})` | 発火したアラートイベントを取得します |
| `acknowledgeAlert({alertId, acknowledgedBy})` | 確認済みとしてマークします |
| `getActiveAlerts()` | 現在発火中の未解決アラートを取得します |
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

`signIn`、`validateToken`、`validateSession`、`refreshSession`、および `signOut` はすべて `allowAnonymous` です（セッション ID またはトークン自体が認証情報となります）。`getActiveSessions` と `changePassword` は `@Public({ auth: true })` であり、認証済みの任意の呼び出し元が自身の ID に対して操作を実行できます（管理者ゲートはありません）。

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

データベースのバックアップ、リストア、およびスケジューリングを行います。

| メソッド | 効果 |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | 1 つのデータベースのワンショットバックアップを作成します |
| `createArtifactBackup({project, stack, kind, bucket?})` | 1 つのスタックの `storage-objects`（明示的なバケット指定）または `tor-keys` を取得します |
| `createAllBackups(...)` | 登録されているすべてのデータベースをバックアップします |
| `createFullBackup(...)` | データベース以外の状態も含むフルバックアップを作成します |
| `listBackups({database?})` | 利用可能なバックアップを一覧表示します |
| `restoreBackup({backupId, operationId?})` | バックアップからリストアします |
| `deleteBackup({backupId})` | バックアップファイルを削除します |
| `setSchedule({database, cron})` | 定期バックアップを設定します |
| `getSchedule({database})` | 現在のスケジュールを読み取ります |
| `listSchedules()` | 設定済みのすべてのスケジュールを取得します |
| `getBackupStatus()` | 有効なデータベース転送バジェット、スケジュールの結果、次回実行予定、およびスタックのカバレッジを取得します |
| `removeSchedule({database})` | スケジュールを削除します |
| `listOperations()` | レビュー済みの不明なバックアップを含む、保留中のバックアップおよびリストアのレシートを一覧表示します |
| `getOperation({id})` | 保持されている操作レシートを読み取ります（存在しない場合は `null`） |
| `cancelOperation({id, revision})` | レビュー済みの正確な操作リビジョンに対してキャンセルを要求します |
| `reconcileOperation({id, revision})` | バックエンドの所有権が失われた後に保持された実行証跡を検査します。効果の再実行（リプレイ）は決して行いません |
| `acknowledgeUnknownBackup({id, revision, reason})` | 不明な結果とリストア制限を保持したまま新しいバックアップを許可する管理者の決定を記録します（0.4.13 以降で利用可能） |

`omnitron backup` コマンドによって駆動されます。読み取り操作（`listBackups`、`getSchedule`、`listSchedules`、`getBackupStatus`、`listOperations`、`getOperation`）は `viewer` 権限が必要で、すべての変更操作には `admin` 権限が必要です。

操作 ID は 1 回の試行を識別するため、同じ ID を再利用してもバックアップやリストアが再度実行されることはありません。キャンセルやリコンサイルの前には最新のレシートを読み取ってください。リビジョンが変更されている場合は拒否されます。完了が未確認の間はキャンセルによって `cancelling` または `unknown` が返されることがあり、すでにリストアで適用されたデータベースへの書き込みは取り消されません。リコンサイルは記録された実行リソースを観測するものであり、プロセスが存在しないことから成功を推測したり、未確認の操作を再実行したりすることはできません。管理者レビューは認証済みアクターと正確なリビジョンを記録しますが、アーカイブの正当性を保証したりエグゼキューターを停止したりするものではありません。オンライン／オフラインのアドミッションおよび互換ランタイム要件については、[不明なバックアップのレビュー](./cli.md#backup-unknown-review)を参照してください。

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

レガシーなアプリ単位の操作レコードへの互換アクセスを提供します。

| メソッド | 効果 |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | 拒否されます。リリース／スタックのデプロイワークフローを使用してください |
| `rollback({app, deployedBy?})` | 変更を行う前に拒否されます。スタックワークフローから以前のリリースを選択してください |
| `getHistory({app?, limit?})` | 保持されているレガシーな操作レコードです。ラベルはアーティファクトの証跡ではありません |
| `listDeployableApps()` | 空のリストです。アプリ単位のアーティファクト実行基盤はインストールされていません |

過去の戦略ラベルは記録されたリクエストとして保持されているものであり、実装されたロールアウトの証跡ではありません。

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Docker および SSH にわたる Omnitron 管理対象ターゲットのディスカバリーを行います。

| メソッド | 効果 |
| ------ | ------ |
| `discoverContainers()` | ローカル Docker をスキャンします |
| `discoverNodes({hosts})` | 指定されたホストを SSH スキャンします |
| `scanAll()` | 統合スキャンを実行します |

`omnitron discover` によって使用されます。

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Netron 上のプロセス間イベントバスです。Web アプリはライブ UI 更新のためにここをサブスクライブします。

| メソッド | 効果 |
| ------ | ------ |
| `subscribe({channels, ...})` | サブスクライバーを登録し、`subscriberId` を返します |
| `unsubscribe()` | 呼び出し元の接続が所有するサブスクリプションを解除します |
| `getStats()` | サブスクライバー数を返します |

3 つのメソッドはすべて閲覧者を許可します。パブリケーションはデーモン内部で行われます。

型付きチャンネル定数およびイベントペイロードは `@omnitron-dev/omnitron/dto/events` からエクスポートされます（`APP_EVENTS`、`INFRA_EVENTS`、`ALERT_EVENTS`、`METRICS_EVENTS`、`PROJECT_EVENTS`、`STACK_EVENTS`、`NODE_EVENTS`、`DAEMON_EVENTS`、`ALL_EVENT_CHANNELS`、`DAEMON_EVENT_TASK` = `'omnitron:event'`、および `DaemonEvent<T>` と `EventChannel` 型）：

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
| `listNodes()` | 登録済みのすべてのノードを取得します |
| `getNode({nodeId})` | 1 つのノードを検査します |
| `getSummary()` | 集約されたヘルス状態／件数を取得します |
| `registerNode(registration)` | フリートにノードを追加します |
| `removeNode({nodeId})` | ノードを削除します |
| `setRole({nodeId, role})` | ノードを昇格／降格します |
| `drainNode({nodeId})` | ノードからワークロードをドレインします |

読み取り操作（`listNodes`、`getNode`、`getSummary`）は `viewer` 権限を要し、変更操作（`registerNode`、`removeNode`、`setRole`、`drainNode`）は `operator` 権限を要します。スケジューラーは自身の登録情報に対してローカルのライブネス（生存状態）を記録します。

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

アクティブヘルスプローブです。オンデマンドで HTTP / TCP / DB チェックを実行します。

| メソッド | 効果 |
| ------ | ------ |
| `checkApp({appName, port?})` | 1 つのアプリをプローブします |
| `checkApps()` | すべてのアプリをプローブします |
| `checkInfrastructure()` | Postgres / Redis などをプローブします |
| `checkAll()` | プラットフォーム全体のヘルスレポートを取得します |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

プロビジョニング済みインフラストラクチャのインベントリ、コンテナ制御、およびホスト所有のイングレスを管理します。

| メソッド | 効果 |
| ------ | ------ |
| `getState()` | インフラストラクチャ全体の状態（コンテナ、環境変数、ネットワーク）を取得します |
| `listContainers()` | 管理対象のすべてのコンテナを一覧表示します |
| `getConnectionInfo({service})` | 論理サービス向けに解決されたホスト／ポート／認証情報を取得します |
| `getContainerLogs({container, tail?})` | 1 つのコンテナのログ末尾を取得します |
| `startContainer({container})` | 管理対象コンテナを起動します |
| `stopContainer({container})` | 管理対象コンテナを停止します |
| `removeContainer({container})` | 管理対象コンテナを削除します |
| `reviewStack` | 再調整を行わずに、保持のために既存のスタックインフラストラクチャを検査します |
| `provisionStack` / `inspectHostServices` | 実行ホスト上のインフラストラクチャを再調整または検査します |
| `observeHostStartup` | コマンドライン、ログ、または認証情報を読み取ることなく、選択されたホストユニットをポーリングします |
| `selectGatewayModule` | 受信側の停止状態下で、保持されたゲートウェイ上のレビュー済み Lua モジュールを検証して選択します |
| `configureHostIngress` / `getHostIngress` | イングレスの所有権を設定、または設定済み／観測された状態を読み取ります |
| `checkHostIngress` / `validateHostIngress` | 提案された変更を検査し、公開入力を検証します |
| `applyHostIngress` / `removeHostIngress` | 世代チェック付きで所有者のイングレスを公開または削除します |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | 期待される世代番号を使用して、所有者を復元またはテイクオーバーをロールバックします |
| `recoverHostIngress` | 中断されたイングレス公開を復旧します |

閲覧者はインベントリとログを読み取れます。コンテナの起動、停止、および削除にはオペレーターまたは管理者権限が必要です。接続詳細、プロビジョニング、ホスト検査、およびゲートウェイ選択は、オペレーター、管理者、および認証済みマシンを許可します。イングレス設定、テイクオーバーのロールバック、および復旧には `admin` または `service_role` が必要です。サービス認証情報は、その認証情報を許可するメソッドのみを付与します。

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Kubernetes 連携です。

| メソッド | 効果 |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Pod を一覧表示します |
| `getPod({name, namespace?})` | 1 つの Pod を取得します |
| `deletePod({name, namespace?})` | Pod を削除します |
| `getPodLogs({name, namespace?, tail?})` | ログ末尾を取得します |
| `listDeployments({namespace?})` | Deployment を一覧表示します |
| `scaleDeployment({name, replicas, namespace?})` | スケールを変更します |
| `restartDeployment({name, namespace?})` | ローリング再起動を実行します |
| `listServices({namespace?})` | Service を一覧表示します |
| `execInPod({pod, command, namespace?})` | Pod 内でコマンドを実行します |

`omnitron k8s ...` によって駆動されます。すべてのメソッドに `admin` 権限が必要です。

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

ログのクエリおよびストリーミングを提供します。

| メソッド | 効果 |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | ログをフィルタリングします |
| `getLogStats()` | アプリごとのログサイズとローテーション統計を取得します |
| `getIngestionStats()` | 取り込み数／ドロップ数の合計およびバッファ深度を取得します |
| `streamLogs({app?, level?, search?, tail?, since?})` | 末尾 `tail` 件のエントリを古い順で取得します（デフォルト 100） |

`omnitron logs` は `queryLogs` または `streamLogs` を呼び出します。全文検索フィルターは `grep` ではなく `search` である点、および `streamLogs` はポーリング方式であり、現在時刻までの 1 ページを返すだけでサブスクリプションを開いたまま維持するわけではない点にご注意ください。

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

登録済みマシンの確認、ヘルス履歴の検査、またはソフトウェアの管理には `OmnitronNodes` を使用します。操作順序については [Linux 配信と復旧](./cluster.md#linux-system-delivery) を参照してください。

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
| [アラート配信訓練](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| パッシブステージ復旧 | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| システム配信とアクティベーション | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| アップグレード | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| マネージドバックエンドのロールアウト | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Web アプリが緑／黄／赤の稼働率バーを描画するために使用するアップタイムバー機構を含みます。

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Console、CLI、およびローカル MCP で共有される Xec とシェルの自動化機能です。Omnitron 0.4.13 以降、`prepareRun`、`startRun`、`resumeRun`、`reconcileRun`、および呼び出し元が生成する安定した実行 ID は、単一の永続実行コントラクトを共有します。すべてのメソッドに `admin` 権限が必要であり、人間ユーザーのセッションはサービス境界で再検証されます。変更操作は有効になる前に監査インテントを記録する必要があります。

| メソッド | 効果 |
| ------ | ------ |
| `createPipeline(definition)` | パイプラインを定義します |
| `updatePipeline({id, definition, expectedRevision})` | ID と実行履歴を保持したまま、レビュー済みの定義を条件付きで置き換えます |
| `getPipeline({id})` | 1 つのパイプライン、そのリビジョン、および条件付き更新の可否を読み取ります |
| `listPipelines()` | 登録済みのすべての定義を一覧表示します |
| `listWorkspace({project, stack?, limit?})` | 選択されたワークスペースの定義と過去の実行サマリーを返します。定義は現在のターゲットを使用し、実行は受付時に記録されたターゲットを使用します。 |
| `deletePipeline({id})` | パイプラインを削除します |
| `prepareRun({runId, id, expectedRevision, params?})` | 実行せずに安定したリクエストを永続化します |
| `startRun({runId, expectedDigest, params?})` | レビュー済みのリクエストを一度だけクレームするか、既存のレシートを復旧します |
| `resumeRun({runId, expectedDigest, params?})` | 完了済みの作業を保持し、不確実な影響をブロックしながら、レビュー済みのチェックポイントを続行します |
| `reconcileRun({runId})` | ディスパッチを行わずにリモートの起動レシートを検査し、ターゲットの収束状態または不明な結果を保持します |
| `executePipeline({runId, id, expectedRevision, params?})` | 同じ安定した実行 ID コントラクトを通じて準備と開始を行います |
| `cancelRun({runId})` | キャンセルを要求し、所有する実行の完了を待機します |
| `getRunStatus({runId})` | ステップごとの上限付き出力と診断情報を含む 1 件の実行結果を取得します |
| `listRuns({pipelineId?, limit?})` | 上限付きの履歴サマリーを取得します（ステップ出力およびパラメーターは除外されます） |

実行制限、リビジョンレビュー、キャンセル、および障害復旧については [Xec 自動化](./automation.md) を参照してください。`kind: "release"` ステップは `PipelineReleaseTarget`（登録済みプロジェクト、スタック、アプリ、生成元アーティファクト ID、およびパッケージ相対のコンパイル済みエントリ）を保持します。検証済みの常駐オーナーが実行可能ファイルを提供します。試行ごとの `PipelineReleaseExecution` レコードは、観測されたインストールおよびオーナーの証跡を保存された定義とは分離して保持します。[ピン留めされたリリースステップ](./automation.md#execute-a-pinned-release) を参照してください。子プロセスは、信頼できないエージェントコードのためのサンドボックスではありません。

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` は `admin` 専用です。境界付けられた子プロセス内でブートストラップ宣言を取得し、最後に成功したスナップショットを永続化します。`refreshed` とアプリケーションごとの `failures` を返し、失敗時には以前のメタデータを保持します。`viewer` 向けの `getTopology` と `getTopologyWorkspace` は、ブートストラップコードをインポートせずに宣言ソース、取得時刻、およびカバレッジ警告を報告します。[宣言カバレッジ](./topology.md#declaration-coverage)を参照してください。

`inspectInstalledArtifacts({ project, stack })` は明示的な `viewer` 操作です。保持されているアーカイブのハッシュおよびバイト数をリリースカタログと比較し、変更されたインストール済みエントリポイントやフレームワークのビルドメタデータを報告します。起動レシートを作成することはありません。ノード側の対応メソッドである `OmnitronDaemon.inspectInstalledArtifacts({ names })` は、正規の所有者インベントリキーを受け入れ、人間の閲覧者に加えて認証済みクラスターサービスアイデンティティを許可します。いずれも読み取り専用かつ境界付けられており、ステータスポーリングには含まれません。[リリース証跡](./releases.md#understand-what-is-built-and-what-is-running)を参照してください。

`diagnoseStack({ project, stack })` は `viewer` 操作です。アプリケーションのブートストラップをプロビジョニングまたはインポートすることなく、タイムスタンプ付きの前提条件チェック、予定されている変更、および明示的な未検証カバレッジを返します。インポートされた設定名は Start と同じランタイムスコープに解決され、レポートには公開されているプロジェクト名とスタック名が保持されます。同時に読み取りを行うクライアントは実行中の検査を共有します。[起動前の準備状態](./console.md#stacks)を参照してください。

プロジェクトおよびスタックレジストリは、リリースチェック、アカウント操作、インフラストラクチャの所有権、およびノードごとのライフサイクルレシートを公開します。

| メソッドカテゴリ | メソッド |
| ---------------- | -------- |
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
| マイグレーションとリカバリ | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations` |
| デプロイ | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, review? })` は `admin` 専用です。`review` を指定しない場合、マウントされたチェックアウトおよび保持されているコンテナに対して、異なる 2 つの 40 文字の Git コミット間における単一の `lua/*.lua` 変更についてローカル作業ツリーのゲートウェイリロードをプレビューします（`operation: 'reload'` または `'adopt'`）。返された 64 文字の SHA-256 `review` ダイジェストを渡すと、その正確な遷移が適用され、ローカルパス、ファイル内容、またはワーカーの観測結果を記録せずに `project.infrastructure.reload-gateway` を監査記録します。

`reviewGatewayPreparation` と `retryPublishedApplications`（いずれも `admin` 専用）は、ダイレクトゲートウェイのアップロードが拒否された後のレビュー済みリカバリを調整します。`reviewGatewayPreparation` は、ホストリース下でインストール済みの両方のアプリケーションツリー、ダイレクトセレクタ、サービス提供中の世代（serving generation）、および拒否の証跡を検証し、`{ gatewayReview }` を返します。`gatewayReview` を `retryPublishedApplications` に渡すと、アプリケーションの再インストール、セレクタの変更、またはゲートウェイのリロードを行わずに、静的ファイルのみの単一リトライを実行します。

`updateProject({ name, path })` は、プロジェクト名、登録履歴、有効なスタック設定、およびワークスペース名前空間を保持したまま登録済みの場所を変更します。ディレクトリのベースネームは名前変更のリクエストとしては扱われません。プロジェクトを別のリリースディレクトリに移動する前に、実行中または起動中のスタックを停止してください。次回の起動時に新しいパスから設定が再読み込みされます。パスが拒否された場合、登録内容は変更されません。更新にはイミュータブルなリリースディレクトリを使用してください。変更可能な `current` シンボリックリンクを使用すると、プロセス定義とインストール済みパッケージのアイデンティティが一致しなくなるおそれがあります。

ロール：すべての読み取り操作（`listProjects`、`getProject`、`scanRequirements`、`getProjectApps`、`getTopology`、`getTopologyInventory`、`getTopologyWorkspace`、`listStacks`、`getStack`、`getStackStatus`、`diagnoseStack`、`reviewStackStop`）は `viewer` を要求し、`startStack`、`stopStack`、`resumeInstalledStack` は `operator`、プロジェクトの CRUD（`addProject`、`updateProject`、`removeProject`）およびスタックの CRUD（`createStack`、`deleteStack`）は `admin` を要求します。ターゲットの変更操作（`saveTopologyDraft`、`planTopology`、`applyTopologyPlan`）も `admin` が必要です。これらは実行可能なデプロイ設定ではなく、ターゲットの意図（target intent）を永続化します。[ワークスペースコントラクト](./topology.md)を参照してください。

`reviewStackStop({ project, stack, keepInfrastructure? })` と `stopStack({ project, stack, review?, keepInfrastructure? })` は、同じ厳格な真偽値モードを共有します。省略または `false` の場合、アプリケーションの停止後にスタックのコンテナが削除されます。`true` の場合、コンテナとその所有権が保持されます。文字列、数値、および `null` は無効です。このモードはレビューダイジェスト、ノードプラン、および署名済みクラスター許可証の一部であり、切り替えるとレビューは無効になります。確定した保持レシートには `keepInfrastructure: true`、`keptContainers`、および空の `removedContainers` リストが記録されます。公開フィールド `stopOperation.keepInfrastructure` は、ページやバックエンドのリロードをまたいで選択されたモードを引き継ぎます。保持モードはリリース選択を維持しますが、完全停止と同様にアプリケーションの自動起動を無効にします。これにより管理者専用の実行パスが追加されたり、`viewer` に変更権限が付与されたりすることはありません。

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

暗号化されたシークレットの CRUD です。

| メソッド | 効果 |
| -------- | ---- |
| `get({key})` | 復号して 1 件読み取る |
| `set({key, value})` | 暗号化して保存する |
| `delete({key})` | 削除する |
| `list()` | キーを一覧表示する（値は非表示） |

常に `admin` ロールで制限されます。

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

デーモン間の状態同期（サービス間通信、クラスターモードで使用）です。

| メソッド | 効果 |
| -------- | ---- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | 保留中の同期データを取得する |
| `issueAlertDrill()` | 認証済みコントローラー向けに、マーク付きのテストインシデントをワーカー上にキューイングする |
| `inspectAlertDrill(ticket)` | 元のチケットに対するワーカー側の証跡を読み取る。どちらの訓練メソッドも `service_role` が必要です。 |
| `ackDrained({ids})` | 呼び出し元が永続的に取り込んだ内容を承認（ack）する |
| `getSyncStatus()` | 現在の同期状態 |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | 保持されている履歴メトリクスの境界付きページを読み取る（`admin` またはサービスアイデンティティ） |
| `acknowledgeReconciliation({proofs})` | ペイロードにバインドされたデータベース証明に対して保持証跡を精算する（サービスアイデンティティ専用） |

`drainBuffer` と `readUnverifiedMetrics` は管理者および認証済みマシンを受け入れます。ドレインされたバッチの承認や履歴証跡の精算を行えるのは `service_role` のみです。管理者はコントローラー上の `OmnitronNodes.reconcileNodeMetrics` を通じてレコードの検査と修復を行います。デフォルトでは検査のみが行われ、修復するには `restore: true` を渡します。コントローラーは各バッチを認証済みノード接続にバインドします。すべての Console 読み取りロールおよび認証済みマシンは `getSyncStatus` を呼び出すことができます。

本番環境のレプリケーションでは、マスターの認証済みメッシュ接続を使用して各スレーブから `drainBuffer` バッチを取得します。マスターは `ackDrained` を呼び出す前にバッチを取り込みます。保留中のエントリは承認されるまでリトライ可能な状態で残ります。拒否されたエントリは保留のままとなります。恒久的に破棄されたエントリはエラーとしてログに記録され、明示的に承認されます。

レプリケーションを診断する際は、保留中のエントリ、最後の承認、ノードへの到達性、およびメッシュログを確認してください。読み取り不能な状態は、バックログが空であることではなく「不明」を意味します。

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

ホストインベントリです。

| メソッド | 効果 |
| -------- | ---- |
| `getSnapshot({ fresh? }?)` | ホストの CPU、メモリ、マウント、外部インターフェース、コンテナ、および実行中のデーモン。キャッシュされたスナップショットが古くなっている場合、`fresh` 指定の読み取りは共有の収集処理が 1 回完了するまで待機します。 |

Web アプリはこれをホスト情報カードに使用します。

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

`getRelayStats()` は、マスター上の認可された閲覧者およびマシンピアにリレー統計情報を返します。ワーカーはログおよびメトリクスのレプリケーションに認証済みの `OmnitronSync` プロトコルを使用します。コントローラーはコミットされたデータを承認します。[レプリケーション証跡](./cluster.md)を参照してください。

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

コントローラー、ワーカー、およびスタンドアロンデーモンが自身の参加状況を報告します。登録済みのコントローラーはさらに PostgreSQL リースも報告します。

| メソッド | 効果 |
| -------- | ---- |
| `getClusterState()` | 権限（authority）、理由、永続エポック、リースの鮮度、観測されたリーダー、およびピア数 |
| `stepDown()` | ローカルで降格し、このコントローラーのエポックを解放する |
| `isLeader()` | このノードが確定済みの新しいリースを保持しているかどうか |

すべての読み取り操作には `viewer` / `operator` / `admin` またはコントロールプレーンのサービスアイデンティティが必要です。降格（step-down）には管理者権限が必要です。以前の匿名投票およびハートビートメソッドは削除されました。リースの観測はリモートでの副作用に対するフェンスにはなりません。[クラスター協調](./cluster.md)を参照してください。

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

分散トレースの取り込みとクエリです。

| メソッド | 効果 |
| -------- | ---- |
| `ingestSpan(span)` | 単一のスパンを送信する |
| `ingestBatch({spans})` | 複数のスパンを送信する |
| `getTrace({traceId})` | 1 件のトレースを取得する |
| `queryTraces(filter)` | サービス / 所要時間 / ステータス / 時間範囲でフィルタリングする |
| `getServiceMap()` | 導出されたサービス呼び出しトポロジ |

## 認証ロールのまとめ {#auth-role-recap}

| ロール | メンバー | 主な権限 |
| ------ | -------- | -------- |
| `viewer` | `viewer`、`operator`、`admin` | 読み取り専用の検査 |
| `operator` | `operator`、`admin` | ライフサイクルとスケーリング |
| `admin` | `admin` のみ | 任意のコマンド実行、自動化、SSH、シャットダウン、シークレット、ロール変更 |
| anonymous（匿名） | ソケットアクセス権を持つすべてのクライアント | `ping` および公開サインイン／セッションエンドポイント |

同じサービス内のメソッドでも、必要なロールは異なる場合があります：
- `OmnitronAuth.signIn` は匿名で呼び出せます。一方、`OmnitronAuth.getActiveSessions` は認証済みの呼び出し元（`@Public({ auth: true })`）を必要とし、管理者権限で制限されるのではなく、呼び出し元自身のアイデンティティに対して動作します。
- `OmnitronProject.listProjects` は `viewer`、`OmnitronProject.startStack` は `operator`、`OmnitronProject.deleteStack` は `admin` が必要です。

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

URL を切り替えるだけで（`tcp://server:9700`）、同じコードがリモートデーモンに対しても動作します。

### リクエスト専用のブートストラップ宣言 — `defineRequestOnly` {#define-request-only}

シールドされたブートストラップアーティファクトが、明示的な検証まで副作用のあるバックグラウンドタスクを延期しつつ、シフトされたポートオフセット上でリクエストを受け付ける必要がある場合は、`@omnitron-dev/omnitron` の `defineRequestOnly(input, spec)`（`RequestOnlyDefinition`、`RequestOnlySpec`）を使用してその定義をエクスポートします。これにより、リスナーポートや公開されたトポロジを持たないバックグラウンド専用モジュールが除外され、`spec.portOffset` が適用され、さらにメタデータリーダーや通常のプロセス所有者が誤って遅延ワーカーを起動できないようにライフサイクルフックがシールドされます。

## アンチパターン {#anti-patterns}

- **RBAC なしでパブリック TCP プレーン越しに変更メソッドを呼び出すこと。** オペレーターレベルのメソッドはアプリケーションの状態を変更するため、適切な認証の背後にのみ公開してください。
- **RPC で長時間実行される呼び出しを行うこと。** 一部のメソッド（デプロイ、バックアップのリストアなど）は数分間実行されることがあるため、RPC を長時間保持するよりもファイアアンドフォーゲットパターン（実行を開始してステータスをポーリングする）を選択してください。
- **未認証のテレメトリをデーモンへ送信すること。** マネージドワーカーはレプリケーションエントリをアウトボックスに保持します。登録済みノードとその永続化レシートを通じて配信を監視してください。
- **`OmnitronSync` をパブリック API として扱うこと。** これはデーモン間の内部連携用であり、リリース間で予告なく仕様が変更される場合があります。

## リリースおよび監査サービス {#release-and-audit-services}

`OmnitronRelease` は `preflight`、`list`、`get`、`getLog`、`builds`、`getBuild`、`previewTests`、`build`、`stopBuild`、`prune`、`attest`、`attestOnNode`、および `deployments` を提供します。オペレーターは `previewTests` を使用して、ビルドを開始する前にリクエストされたプロジェクトリビジョンでのテスト選択内容を確認できます。ビルドの実行およびアーティファクトの状態は、デプロイ履歴とは分離されています。ワークフローについては [リリースと検証](./releases.md) を参照してください。

`OmnitronAudit` は `available` と `list` を公開しており、いずれも管理者に限定されています。空の結果を「操作が一切行われなかった証拠」と解釈する前に、利用可能かどうかを確認してください。監査証跡には、コントロールプレーンの変更を誰がリクエストしたかとその結果が記録されます。

## コンソール管理と SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`、`listUsers`、`createUser`、`setRole`、`revokeSessions`。トランザクション、監査、および失効については [コンソールアクセス](./access.md) を参照してください。

`OmnitronTerminal`: `capabilities`、`inspectHost`、`trustHost`、`open`、`list`、`read`、`write`、`resize`、`close`。所有権、ホスト検証、および境界付きバイナリ I/O については [SSH ワークスペース](./terminal.md) を参照してください。どちらのサービスもマスターに登録されており、アプリケーションのユーザー管理 API ではありません。


## ファイルワークスペースサービス {#file-workspace-services}

| ファイル | サービス ID | メソッド数 | ロールゲート |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | 管理者 + 有効なヒューマンセッション / 信頼されたローカル CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | 認証済みメッシュサービス ID |

`OmnitronFiles` はマスター専用の管理者 API です: `roots`、`archiveFormats`、`list`、`stat`、`readText`、`readChunk`、`saveText`、`mkdir`、`rename`、`trash`、`trashList`、`restore`、`beginUpload`、`uploadChunk`、`uploadStatus`、`finishUpload`、`acknowledgeUpload`、`abortUpload`、`copy`、`transfers`、`stackNodeTransfers`、`controlTransfer`。各呼び出しでは人間の権限が再検証され、変更操作およびコンテンツの読み取りには監査インテントが必要です。

`OmnitronFileNode.invoke` は各ノード上で実行され、認証されたコントロールプレーンのサービスピアに対してのみ v1 型付きファイルプロトコルを受け付けます。OS アクセス、プライベートステージング、および永続書き込みレシートを実装しており、ブラウザやアプリケーション用の RPC プロキシではありません。[ファイルワークスペース](./files.md) を参照してください。


`OmnitronProject` における受信側の停止、再開、ルーティング、およびハンドオフ操作は、認証済みのマシン認証情報のみを受け付けます。`stopStack` と `resumeInstalledStack` は、オペレーターに代わってこれらを調整します。ノードは効果を適用する前に所有権とアドミッションを検証します。その永続レシートは、トランスポートの中断後でもコントローラーから参照できます。

## 関連項目 {#see-also}

- [デーモン](./daemon.md) — `OmnitronDaemon` サービスおよび認証モデル
- [アーキテクチャ](./architecture.md) — これらのサービスが配置されている場所
- [CLI](./cli.md) — ほとんどのコマンドはここの 1 つのメソッドに直接マッピングされます
- [コンソール](./console.md) — Web アプリも同じサービスを使用します
