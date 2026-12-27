---
sidebar_position: 6
id: "ja/omnitron/services-reference"
slug: "/ja/docs/omnitron/services-reference"
title: "サービスリファレンス"
description: "デーモンが公開するすべてのRPCサービス — 名前、メソッド、ロール。"
locale: "ja"
canonicalId: "omnitron/services-reference"
canonicalSha256: "352aa6f39b4a7e18"
---

# サービスリファレンス {#services-reference}

以下の[インデックス化されたソース](../reference/api-index.mdx)のサービスIDおよびパブリックメソッド数を参照できます。クライアントがどの呼び出しを実行できるかは、ロール、トランスポート制限、および有効化されたモジュールによって決まります。ローカル管理者と登録済みピアは、フロー転送をレビューするために異なるサービスを使用します。[デーモン認証](./daemon.md#auth-flow)

Webサイトリポジトリのルートからこのページを再確認してください。サンプルパスは別途取得したOmniソースチェックアウトに置き換えてください。

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

このチェックでは、デーモンおよびインポートされたTitanヘルスサービスから各サービスクラスとそれ自身の `@Public` メソッドを読み取り、表と比較します。[ソースチェックアウト手順](../community/contributing.md#work-on-the-documentation)を参照してください。

## クイックインデックス {#quick-index}

| ファイル | サービスID (Netron) | メソッド数 | ロールゲート（代表例） |
| -------- | ------------------- | ---------- | ---------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | コントロールプレーン読み取り（ステータス）；ローカルUnix管理者（制御アドレスおよびConsole公開） |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer（有効な権限）+ admin（アカウント） |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + ライブヒューマンセッション / 信頼されたローカルCLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 8 | viewer（読み取り）+ operator（変更） |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | 混在（5つがallowAnonymous、2つが認証必須） |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer（読み取り）+ admin（変更） |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer（履歴）+ operator（デプロイ/ロールバック） |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer（サブスクライブ、アンサブスクライブ、統計） |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | viewerによる読み取り、operatorによるインベントリ変更 |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 12 | operatorはグラフのプレビューとルーム提案の送信を実行。管理者は有効化と配信を管理。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | 管理者が準備、招待、失効、配信、および受信側コントローラーのレシート確認を実行。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | ピアプローブおよびレシート用の登録済みサービスIDと転送アドミッション。 |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | viewerのインベントリ参照、operatorのコンテナ制御、制限付きホストおよびゲートウェイアクション |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | ログクエリと統計はviewer、`readLocalLaunchLogs` は `service_role` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | viewerのインベントリ参照、operatorのバンドル操作、adminの修復・訓練・システム遷移 |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | 各操作で登録済みID、署名、またはセレモニー固有の証明を検証。[オーナーリカバリー](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + ライブヒューマンセッション / 信頼されたローカルCLI |
| `project.rpc-service.ts` | `OmnitronProject` | 82 | viewerの読み取りとレビュー、operatorの起動/停止、管理者の登録管理・ローカルゲートウェイリロード・マシン認証情報受信プロトコル |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | viewerのインベントリ参照、operatorのテストプレビュー・ログ・ビルド・アテステーション、adminのプルーニングとオーバーライド |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | プライベートなローカルUnixソケット経由のインスタンス管理者。 |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | operatorのルームアクション、ターンスコープのツール、およびローカル接続されたアダプター。 |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | コントロールプレーン読み取り、制限付き修復、およびマシン専用の訓練操作 |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 1 | 認証済みリレー統計 |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer（読み取り）；operator/admin（取り込み） |

クラスター参加はコントローラー、ワーカー、およびスタンドアロンデーモンで公開されます。

| ファイル | サービスID (Netron) | メソッド数 | ロールゲート |
| -------- | ------------------- | ---------- | ------------ |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | 認証済み読み取りおよび管理者のステップダウン |

さらに、コアスーパーバイザーがあります。

| ファイル | サービスID | メソッド数 | ロールゲート |
| -------- | ---------- | ---------- | ------------ |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | 混在 — [デーモン](./daemon.md#rpc-surface--omnitrondaemon-service)を参照 |

デーモンはロールで保護されたメトリクスファサードを公開し、Titanヘルスサービスをインポートします。

| ファイル | サービスID | メソッド数 | ロールゲート |
| -------- | ---------- | ---------- | ------------ |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | viewer/コントロールプレーン読み取り（`getStorageStatus` を含む）；operator/コントロールプレーン `flush`；admin `cleanup` および `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | パブリックな `live` および `ready`、詳細な5つのメソッドはコントロールプレーン読み取りアクセスが必要 |

`OmnitronMetrics` はすべてのメソッドで認可が必要です。特定のデーモンが未認証接続に対してどの診断メソッドを公開しているかを確認するには、`omnitron doctor` を使用してください。観測された公開状況は `auth.anonymous-surface` として報告されます。

## 命名規則 {#naming-convention}

ほとんどのサービスIDはバージョンサフィックスなしの `Omnitron<Subsystem>` のパスカルケース形式を使用します。`Health@1.0.0` は例外であり、名前が変更されることはありません。このIDはNetron独自のバージョン付き形式であり、モジュールをインポートするすべてのアプリケーション向けに `@omnitron-dev/titan-health` によって宣言されているため、omnitron側で変更できるものではありません。サフィックスを含めてクエリしてください。

## `availableServices` にリストされる内容 {#what-availableservices-lists}

`query_interface` が失敗すると、デーモンは自身が保持しているIDをログに出力します。そのリストはこのページの**スーパーセット**です。管理対象アプリケーションも独自のサービスを同じNetronレジストリに登録します。アプリケーションは、デーモン自身のサービスと並んで `TransformWorker` を登録できます。そのリストに名前があることはデーモンサービスである証拠ではなく、このページに記載がないことは欠落の証拠ではありません。

Netronの標準インターフェース機構を介してサービスをクエリします。

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLIとWebアプリは内部でまさにこれを行っています。型付きクライアントインターフェースは `@omnitron-dev/omnitron/dto/services` サブパス（`IDaemonService`、`IProjectRpcService`、`IOmnitronAuthService`、`IOmnitronLogsService`、`IInfraService`）から公開されています。その他のサービスは `queryInterface(serviceId)` を介して型なしでクエリできます。

## サービス別の概要 {#per-service-summary}

各サブセクションでは直接呼び出せるメソッドを一覧表示しています。完全なパラメーター型および戻り値型については、`src/services/<name>.rpc-service.ts` およびそれがインポートする `src/shared/dto/` の型を参照してください。

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

オペレーター定義のしきい値（メトリクスが値を超過、アプリがN回クラッシュなど）に対するアラートルールおよび配信を管理します。

| メソッド | 効果 |
| -------- | ---- |
| `getRules()` | すべてのアラートルール |
| `createRule(...)` | 新しいルールを定義 |
| `updateRule({id, updates})` | ルールを部分更新 |
| `deleteRule({id})` | ルールを削除 |
| `getEvents({ruleId?, status?, limit?})` | 発火したアラートイベント |
| `acknowledgeAlert({alertId, acknowledgedBy})` | 確認済みとしてマーク |
| `getActiveAlerts()` | 現在発火中の未解決アラート |
| `getSummary()` | 集計カウント（open / acknowledged / resolved） |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

ユーザー認証、セッション管理、JWT発行を行います。

| メソッド | 効果 |
| -------- | ---- |
| `signIn(credentials)` | セッションを開始し、JWTとセッションIDを返却 |
| `validateToken({token})` | JWTを検証し、クレームを返却 |
| `validateSession({sessionId})` | セッションIDを検証 |
| `refreshSession({sessionId})` | セッションの有効期限を更新 |
| `signOut({sessionId})` | セッションを破棄 |
| `getActiveSessions()` | 呼び出し元自身のアクティブなセッションを一覧表示 |
| `changePassword({oldPassword, newPassword})` | セルフサービスのパスワード変更 |

`signIn`、`validateToken`、`validateSession`、`refreshSession`、および `signOut` はすべて `allowAnonymous` です（セッションID / トークンが認証情報となります）。`getActiveSessions` と `changePassword` は `@Public({ auth: true })` であり、任意の認証済み呼び出し元が自身のIDに対して操作を実行します（adminによるゲート制限はありません）。

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

データベースのバックアップ、リストア、スケジューリングを行います。

| メソッド | 効果 |
| -------- | ---- |
| `createBackup({database, compress?, operationId?})` | 1つのデータベースのワンショットバックアップ |
| `createArtifactBackup({project, stack, kind, bucket?})` | 1つのスタックの `storage-objects`（明示的バケット）または `tor-keys` を取得 |
| `createAllBackups(...)` | 登録されているすべてのデータベースをバックアップ |
| `createFullBackup(...)` | データベース以外の状態を含むフルバックアップ |
| `listBackups({database?})` | 利用可能なバックアップを一覧表示 |
| `restoreBackup({backupId, operationId?})` | バックアップからリストア |
| `deleteBackup({backupId})` | バックアップファイルを削除 |
| `setSchedule({database, cron})` | 定期バックアップを設定 |
| `getSchedule({database})` | 現在のスケジュールを読み取り |
| `listSchedules()` | 設定されているすべてのスケジュール |
| `getBackupStatus()` | 有効なデータベース転送バジェット、スケジュール結果、次回実行、およびスタックカバレッジ |
| `removeSchedule({database})` | スケジュールを削除 |
| `listOperations()` | レビュー済みの不明なバックアップを含む、保留中のバックアップおよびリストアのレシート |
| `getOperation({id})` | 保持されている操作レシートを読み取り、存在しない場合は `null` を返却 |
| `cancelOperation({id, revision})` | レビュー済みの正確な操作リビジョンのキャンセルを要求 |
| `reconcileOperation({id, revision})` | バックエンドの所有権が失われた後に保持された実行証跡を検査（効果の再実行は行わない） |
| `acknowledgeUnknownBackup({id, revision, reason})` | 不明な結果とリストア制限を保持したまま新しいバックアップを許可する管理者の決定を記録（0.4.13以降で利用可能） |

`omnitron backup` コマンドによって実行されます。読み取り（`listBackups`、`getSchedule`、`listSchedules`、`getBackupStatus`、`listOperations`、`getOperation`）は `viewer` ロールが必要で、すべての変更操作には `admin` が必要です。

操作IDは1回の試行を識別し、再利用してもバックアップやリストアが再実行されることはありません。キャンセルや調整（reconciliation）を行う前に最新のレシートを読み取ってください。リビジョンが変更されている場合は拒否されます。キャンセルは完了が未確認の間 `cancelling` または `unknown` を返すことがあり、リストアによってすでに適用されたデータベース書き込みを取り消すことはありません。調整では記録された実行リソースを監視しますが、プロセスの不在から成功を推論したり、未確認の操作を再実行したりすることはできません。管理者レビューは認証済みアクターと正確なリビジョンを記録しますが、アーカイブの証明やエグゼキューターの停止は行いません。オンライン/オフラインのアドミッションおよび互換ランタイム要件については、[不明なバックアップのレビュー](./cli.md#backup-unknown-review)を参照してください。

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

レガシーなアプリ単位の操作レコードへの互換アクセスを提供します。

| メソッド | 効果 |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | 拒否されます: リリース／スタックのデプロイワークフローを使用してください |
| `rollback({app, deployedBy?})` | 変更前に拒否されます。スタックワークフローから前のリリースを選択してください |
| `getHistory({app?, limit?})` | 保持されているレガシー操作レコードです。ラベルはアーティファクトの証跡ではありません |
| `listDeployableApps()` | 空のリストです。アプリ単位のアーティファクト実行機能はインストールされていません |

過去のストラテジーラベルは記録されたリクエストとして保持されており、実装されたロールアウトの証跡ではありません。

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Docker および SSH 上の Omnitron 管理対象を検出します。

| メソッド | 効果 |
| ------ | ------ |
| `discoverContainers()` | ローカルの Docker をスキャンします |
| `discoverNodes({hosts})` | 指定されたホストを SSH スキャンします |
| `scanAll()` | 両方を組み合わせてスキャンします |

`omnitron discover` で使用されます。

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Netron 越しのプロセス間イベントバスです。Web アプリはここでサブスクライブして UI をリアルタイム更新します。

| メソッド | 効果 |
| ------ | ------ |
| `subscribe({channels, ...})` | サブスクライバーを登録し、`subscriberId` を返します |
| `unsubscribe()` | 呼び出し元の接続が所有するサブスクリプションを解除します |
| `getStats()` | サブスクライバー数 |

3 つのメソッドすべてで閲覧者（`viewer`）のアクセスが許可されます。パブリッシュ処理はデーモン内部で行われます。

### `OmnitronFleet` — `fleet.rpc-service.ts` {#omnitronfleet--fleetrpc-servicets}

ノード間のフリート操作（ノードの登録、ドレイン、ロール設定）を行います。

| メソッド | 効果 |
| ------ | ------ |
| `listNodes()` | 登録済みの全ノード |
| `getNode({nodeId})` | 1 つのノードの詳細を取得します |
| `getSummary()` | 全体のヘルス状態および件数の集計 |
| `registerNode(registration)` | フリートにノードを追加します |
| `removeNode({nodeId})` | ノードを削除します |
| `setRole({nodeId, role})` | ノードを昇格または降格します |
| `drainNode({nodeId})` | ノードからワークロードをドレインします |

読み取り操作（`listNodes`、`getNode`、`getSummary`）には `viewer` 権限が必要で、変更操作（`registerNode`、`removeNode`、`setRole`、`drainNode`）には `operator` 権限が必要です。スケジューラーは自身の登録情報に対してローカルの死活（liveness）を記録します。

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

アクティブなヘルスプローブです。オンデマンドで HTTP / TCP / DB のチェックを実行します。

| メソッド | 効果 |
| ------ | ------ |
| `checkApp({appName, port?})` | 1 つのアプリをプローブします |
| `checkApps()` | すべてのアプリをプローブします |
| `checkInfrastructure()` | Postgres / Redis などをプローブします |
| `checkAll()` | プラットフォーム全体のヘルスレポートを取得します |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

プロビジョニング済みのインフラストラクチャインベントリ、コンテナ制御、およびホスト所有の Ingress を管理します。

| メソッド | 効果 |
| ------ | ------ |
| `getState()` | インフラストラクチャの完全な状態（コンテナ、環境変数、ネットワーク） |
| `listContainers()` | 管理対象の全コンテナ |
| `getConnectionInfo({service})` | 論理サービスに対する解決済みのホスト／ポート／認証情報 |
| `getContainerLogs({container, tail?})` | 1 つのコンテナのログを末尾から取得します |
| `startContainer({container})` | 管理対象コンテナを起動します |
| `stopContainer({container})` | 管理対象コンテナを停止します |
| `removeContainer({container})` | 管理対象コンテナを削除します |
| `reviewStack` | 既存のスタックインフラストラクチャをリコンサイルせずに、保持対象として検査します |
| `provisionStack` / `inspectHostServices` | 実行ホスト上のインフラストラクチャをリコンサイルまたは検査します |
| `observeHostStartup` | コマンドライン、ログ、認証情報を読み取ることなく、選択したホストユニットをポーリングします |
| `selectGatewayModule` | 受信側の停止下で、保持されたゲートウェイ上のレビュー済み Lua モジュールを検証して選択します |
| `configureHostIngress` / `getHostIngress` | Ingress の所有権を設定、または設定済み／観測された状態を読み取ります |
| `checkHostIngress` / `validateHostIngress` | 提案された変更を検査し、公開入力を検証します |
| `applyHostIngress` / `removeHostIngress` | 世代チェック付きで所有者の Ingress を公開または削除します |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | 期待される世代番号を使用して、所有者を復元またはテイクオーバーをロールバックします |
| `recoverHostIngress` | 中断された Ingress の公開をリカバリします |

閲覧者（`viewer`）はインベントリとログを読み取れます。コンテナの起動、停止、削除にはオペレーターまたは管理者権限が必要です。接続詳細、プロビジョニング、ホスト検査、およびゲートウェイ選択では、オペレーター、管理者、および認証済みマシンが許可されます。Ingress の設定、テイクオーバーのロールバック、およびリカバリには `admin` または `service_role` が必要です。サービス認証情報は、その認証情報を許可するメソッドのみを付与します。

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Kubernetes 連携です。

| メソッド | 効果 |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Pod 一覧を取得します |
| `getPod({name, namespace?})` | 1 つの Pod を取得します |
| `deletePod({name, namespace?})` | Pod を削除します |
| `getPodLogs({name, namespace?, tail?})` | ログを末尾から取得します |
| `listDeployments({namespace?})` | Deployment 一覧を取得します |
| `scaleDeployment({name, replicas, namespace?})` | スケールを変更します |
| `restartDeployment({name, namespace?})` | ローリング再起動を実行します |
| `listServices({namespace?})` | Service 一覧を取得します |
| `execInPod({pod, command, namespace?})` | Pod 内でコマンドを実行します |

`omnitron k8s ...` によって駆動されます。すべてのメソッドで `admin` 権限が必要です。

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

ログのクエリおよびストリーミングを提供します。

| メソッド | 効果 |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | ログをフィルタリングします |
| `getLogStats()` | アプリごとのログサイズとローテーション統計 |
| `getIngestionStats()` | 取り込み数／ドロップ数の合計およびバッファ深度 |
| `streamLogs({app?, level?, search?, tail?, since?})` | 最新の `tail` 件を古い順で取得します（デフォルト 100） |

`omnitron logs` は `queryLogs` または `streamLogs` を呼び出します。全文検索フィルターは `grep` ではなく `search` である点、また `streamLogs` はポーリング方式であり、現在時刻までの 1 ページを返すだけでサブスクリプションを開いたまま保持しない点に注意してください。

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

`OmnitronNodes` を使用すると、登録済みマシンの確認、ヘルス履歴の検査、またはソフトウェアの管理を行えます。操作手順については、[Linux 配信とリカバリ](./cluster.md#linux-system-delivery)を参照してください。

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
| パッシブステージリカバリ | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| システム配信とアクティベーション | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| アップグレード | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| マネージドバックエンドのロールアウト | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Web アプリが緑／黄／赤の稼働率バーを描画するために使用するアップタイムバー機能も含まれています。

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Console、CLI、およびローカル MCP で共有される Xec とシェルの自動化機能です。Omnitron 0.4.13 以降、`prepareRun`、`startRun`、`resumeRun`、`reconcileRun`、および呼び出し元が生成する安定した実行 ID は、単一の永続的な実行コントラクトを共有します。すべてのメソッドで `admin` 権限が必要であり、人間のセッションはサービス境界で再検証されます。変更操作は有効になる前に監査インテントを記録する必要があります。

| メソッド | 効果 |
| ------ | ------ |
| `createPipeline(definition)` | パイプラインを定義します |
| `updatePipeline({id, definition, expectedRevision})` | ID と実行履歴を保持したまま、レビュー済みの定義を条件付きで置き換えます |
| `getPipeline({id})` | 1 つのパイプライン、そのリビジョン、および条件付き更新の可否を読み取ります |
| `listPipelines()` | 登録済みの全定義を一覧表示します |
| `listWorkspace({project, stack?, limit?})` | 選択したワークスペースの定義と過去の実行サマリーを返します。定義には現在のターゲットが使用され、実行には受け入れ時に記録されたターゲットが使用されます。 |
| `deletePipeline({id})` | パイプラインを削除します |
| `prepareRun({runId, id, expectedRevision, params?})` | 実行せずに安定したリクエストを永続化します |
| `startRun({runId, expectedDigest, params?})` | レビュー済みのリクエストを 1 回だけ確保（クレーム）するか、既存のレシートを復元します |
| `resumeRun({runId, expectedDigest, params?})` | 完了した作業を保持し、不確実な副作用をブロックした状態で、レビュー済みのチェックポイントから続行します |
| `reconcileRun({runId})` | ディスパッチを行わずにリモート起動レシートを検査し、ターゲットの収束または不明な結果を保持します |
| `executePipeline({runId, id, expectedRevision, params?})` | 同じ安定した実行 ID コントラクトを通じて準備および開始を行います |
| `cancelRun({runId})` | キャンセルをリクエストし、所有している実行の終了を待機します |
| `getRunStatus({runId})` | ステップごとの制限付き出力と診断情報を含む 1 つの実行情報 |
| `listRuns({pipelineId?, limit?})` | 制限付きの履歴サマリー（ステップ出力とパラメーターは除外されます） |

実行制限、リビジョンレビュー、キャンセル、および障害リカバリについては、[Xec 自動化](./automation.md)を参照してください。`kind: "release"` ステップは `PipelineReleaseTarget`（登録済みプロジェクト、スタック、アプリ、プロデューサーのアーティファクト ID、およびパッケージ相対のコンパイル済みエントリー）を保持します。実行ファイルは検証済みの常駐オーナーから提供されます。試行ごとの `PipelineReleaseExecution` レコードは、観測されたインストール証跡とオーナー証跡を保存済みの定義とは分離して保持します。詳細は[ピン留めされたリリースステップ](./automation.md#execute-a-pinned-release)を参照してください。子プロセスは、信頼できないエージェントコードのためのサンドボックスではありません。

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` は管理者専用です。制限された子プロセス内でブートストラップ宣言を取得し、最後に成功したスナップショットを永続化します。`refreshed` とアプリケーションごとの `failures` を返し、失敗時には以前のメタデータを保持します。閲覧者の `getTopology` および `getTopologyWorkspace` は、ブートストラップコードをインポートせずに宣言元、取得時刻、およびカバレッジ警告を報告します。[宣言カバレッジ](./topology.md#declaration-coverage)を参照してください。

`inspectInstalledArtifacts({ project, stack })` は明示的な閲覧者操作です。保持されているアーカイブのハッシュ値およびバイト数をリリースカタログと比較し、変更されたインストール済みエントリポイントおよびフレームワークのビルドメタデータを報告します。起動レシートは作成しません。ノード側の対応メソッドである `OmnitronDaemon.inspectInstalledArtifacts({ names })` は、正規の所有者インベントリキーを受け取り、人間の閲覧者および認証済みクラスターサービス ID のアクセスを許可します。いずれも読み取り専用かつ制限付きであり、ステータスポーリングには含まれません。[リリース証跡](./releases.md#understand-what-is-built-and-what-is-running)を参照してください。

`diagnoseStack({ project, stack })` は閲覧者操作です。アプリケーションブートストラップのプロビジョニングやインポートを行うことなく、タイムスタンプ付きの前提条件チェック、計画された変更、および明示的な未検証カバレッジを返します。インポートされた構成名は起動時（Start）と同じランタイムスコープに解決され、レポートには公開プロジェクト名およびスタック名が保持されます。同時の閲覧者は実行中の検査を共有します。[起動前の準備状態](./console.md#stacks)を参照してください。

プロジェクトおよびスタックレジストリは、リリースチェック、アカウント操作、インフラストラクチャの所有権、およびノードごとのライフサイクルレシートを公開します。

| メソッドカテゴリ | メソッド |
| --------------- | ------- |
| プロジェクト | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| プロジェクトアプリとトポロジ | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| ターゲットワークスペース | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| スタックインベントリ | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| ライフサイクル | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| インフラストラクチャの所有権 | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| ホスト構成 | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| スタックアカウント | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| 受け入れ側の停止と再開 | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| 受け入れ側のルーティングとハンドオフ | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| 配置 | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| リリースの準備 | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| マイグレーションとリカバリ | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations` |
| デプロイ | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, review? })` は管理者専用です。`review` を指定しない場合、マウントされたチェックアウトおよび保持されたコンテナに対して、2 つの異なる 40 文字の Git コミット間における単一の `lua/*.lua` 変更に対するローカル作業ツリーのゲートウェイリロードをプレビューします（`operation: 'reload'` または `'adopt'`）。返された 64 文字の SHA-256 `review` ダイジェストを渡すと、その正確な遷移が適用され、ローカルパス、ファイル内容、またはワーカーの観測記録を保存することなく `project.infrastructure.reload-gateway` が監査記録されます。

`reviewGatewayPreparation` および `retryPublishedApplications`（いずれも管理者専用）は、拒否された直接ゲートウェイアップロード後のレビュー済みリカバリを調整します。`reviewGatewayPreparation` は、ホストリース下で両方のインストール済みアプリケーションツリー、直接セレクター、配信世代、および拒否証跡を検証し、`{ gatewayReview }` を返します。`gatewayReview` を `retryPublishedApplications` に渡すと、アプリケーションの再インストール、セレクターの変更、ゲートウェイのリロードを行うことなく、静的ファイルのみを対象とした単一の再試行を実行します。

`updateProject({ name, path })` は、プロジェクト名、登録履歴、有効スタック設定、およびワークスペース名前空間を保持したまま、登録場所を変更します。ディレクトリのベース名は名前変更のリクエストとはみなされません。プロジェクトを別のリリースディレクトリに移動する前に、実行中または起動中のスタックを停止してください。構成は次回の起動時に新しいパスから再読み込みされます。パスが拒否された場合、登録は変更されません。更新には不変（イミュータブル）なリリースディレクトリを使用してください。可変な `current` シンボリックリンクを使用すると、プロセス定義とインストール済みパッケージの ID が一致しなくなる可能性があります。

ロール：すべての読み取り操作（`listProjects`、`getProject`、`scanRequirements`、`getProjectApps`、`getTopology`、`getTopologyInventory`、`getTopologyWorkspace`、`listStacks`、`getStack`、`getStackStatus`、`diagnoseStack`、`reviewStackStop`）は `viewer` に制限されます。`startStack`、`stopStack`、`resumeInstalledStack` は `operator` に、プロジェクトの CRUD（`addProject`、`updateProject`、`removeProject`）およびスタックの CRUD（`createStack`、`deleteStack`）は `admin` に制限されます。ターゲットの変更操作（`saveTopologyDraft`、`planTopology`、`applyTopologyPlan`）にも `admin` が必要です。これらは実行可能なデプロイ構成ではなく、ターゲットの意図を永続化します。[ワークスペース契約](./topology.md)を参照してください。

`reviewStackStop({ project, stack, keepInfrastructure? })` および `stopStack({ project, stack, review?, keepInfrastructure? })` は、同じ厳格なブール値モードを共有します。省略または `false` の場合、アプリケーションの停止後にスタックのコンテナが削除されます。`true` の場合、コンテナとその所有権が保持されます。文字列、数値、および `null` は無効です。このモードはレビューダイジェスト、ノード計画、および署名済みクラスター許可証の一部であるため、切り替えるとレビューが無効になります。確認された保持レシートには、`keepInfrastructure: true`、`keptContainers`、および空の `removedContainers` リストが記録されます。公開される `stopOperation.keepInfrastructure` は、ページおよびバックエンドの再読み込みをまたいで選択されたモードを引き継ぎます。保持モードではリリース選択は維持されますが、完全停止と同様にアプリケーションの自動起動は無効になります。これにより管理者専用の実行パスが追加されたり、閲覧者に変更権限が付与されたりすることはありません。

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

暗号化されたシークレットの CRUD です。

| メソッド | 効果 |
| ------ | ------ |
| `get({key})` | 復号して 1 件読み取り |
| `set({key, value})` | 暗号化して保存 |
| `delete({key})` | 削除 |
| `list()` | キーの一覧表示（値は非表示） |

常に `admin` ロールに制限されます。

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

デーモン間の状態同期（クラスターモードで使用されるサービス間通信）です。

| メソッド | 効果 |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | 保留中の同期データを取得 |
| `issueAlertDrill()` | 認証済みコントローラー向けにワーカー上でマーク付きテストインシデントをキュー登録 |
| `inspectAlertDrill(ticket)` | 元のチケットに対するワーカー証跡を読み取り。両方のドリルメソッドには `service_role` が必要です。 |
| `ackDrained({ids})` | 呼び出し元が永続的に取得した内容を肯定応答 |
| `getSyncStatus()` | 現在の同期状態 |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | 保持されている履歴メトリクスの制限付きページを読み取り（管理者またはサービス ID） |
| `acknowledgeReconciliation({proofs})` | ペイロードにバインドされたデータベース証明に対して保持証跡を確定（サービス ID のみ） |

`drainBuffer` および `readUnverifiedMetrics` は管理者および認証済みマシンを受け入れます。ドレインされたバッチへの肯定応答や履歴証跡の確定を行えるのは `service_role` のみです。管理者はコントローラー上の `OmnitronNodes.reconcileNodeMetrics` を通じてレコードを検査および修復します。デフォルトは検査であり、修復を行う場合は `restore: true` を渡します。コントローラーは各バッチを認証済みノード接続にバインドします。Console のすべての読み取りロールおよび認証済みマシンが `getSyncStatus` を呼び出せます。

本番環境のレプリケーションでは、マスターの認証済みメッシュ接続を使用して各スレーブから `drainBuffer` バッチを取得します。マスターは `ackDrained` を呼び出す前にバッチを取り込みます。保留中のエントリは肯定応答されるまで再試行可能です。拒否されたエントリは保留のままとなります。恒久的に破棄されたエントリはエラーとしてログに記録され、明示的に肯定応答されます。

レプリケーションを診断する際は、保留中のエントリ、最後の肯定応答、ノードの到達可能性、およびメッシュログを確認してください。読み取り値が取得できない場合はバックログが空なのではなく「不明」であることを意味します。

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

ホストインベントリです。

| メソッド | 効果 |
| ------ | ------ |
| `getSnapshot({ fresh? }?)` | ホストの CPU、メモリ、マウント、外部インターフェース、コンテナ、および実行中のデーモンを取得します。キャッシュされたスナップショットが古くなっている場合、最新の読み取りは 1 つの共有収集の完了を待機します。 |

Web アプリはこれをホスト情報カードに使用します。

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

`getRelayStats()` は、マスター上の認可された閲覧者およびマシンピアにリレー統計を返します。ワーカーはログおよびメトリクスのレプリケーションに認証済みの `OmnitronSync` プロトコルを使用します。コントローラーはコミット済みデータに対して肯定応答を行います。[レプリケーション証跡](./cluster.md)を参照してください。

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

コントローラー、ワーカー、およびスタンドアロンデーモンが自身の参加状況を報告します。登録済みのコントローラーはさらに PostgreSQL リースを報告します。

| メソッド | 効果 |
| --- | --- |
| `getClusterState()` | 権限、理由、永続エポック、リースの鮮度、観測されたリーダー、およびピア数 |
| `stepDown()` | ローカルで降格し、このコントローラーのエポックを解放 |
| `isLeader()` | このノードが確認済みの新しいリースを保持しているかどうか |

すべての読み取り操作には、viewer / operator / admin またはコントロールプレーンのサービス ID が必要です。降格（step-down）には管理者権限が必要です。以前の匿名投票メソッドおよびハートビートメソッドは削除されました。リースの観測はリモート作用に対するフェンスではありません。[クラスター協調](./cluster.md)を参照してください。

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

分散トレースの取り込みとクエリです。

| メソッド | 効果 |
| ------ | ------ |
| `ingestSpan(span)` | 単一のスパンを送信 |
| `ingestBatch({spans})` | 複数のスパンを送信 |
| `getTrace({traceId})` | 1 件のトレースを取得 |
| `queryTraces(filter)` | サービス / 期間 / ステータス / 時間範囲でフィルタリング |
| `getServiceMap()` | 導出されたサービス呼び出しトポロジ |

## 認証ロールのまとめ {#auth-role-recap}

| ロール | メンバー | 主な権限 |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | 読み取り専用の検査 |
| `operator`  | `operator`, `admin`                | ライフサイクルとスケール操作 |
| `admin`     | `admin` のみ                       | 任意の実行、自動化、SSH、シャットダウン、シークレット、ロール変更 |
| 匿名   | ソケットアクセス権を持つすべてのユーザー | `ping` および公開サインイン / セッションエンドポイント |

同じサービス上のメソッドでも必要なロールは異なる場合があります。
- `OmnitronAuth.signIn` は匿名で呼び出せます。`OmnitronAuth.getActiveSessions` は任意の認証済み呼び出し元（`@Public({ auth: true })`）を必要とし、呼び出し元自身の ID に対して動作します（管理者限定ではありません）。
- `OmnitronProject.listProjects` は `viewer`、`OmnitronProject.startStack` は `operator`、`OmnitronProject.deleteStack` は `admin` です。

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

URL（`tcp://server:9700`）を差し替えるだけで、同じコードがリモートデーモンに対しても動作します。

## アンチパターン {#anti-patterns}

- **RBAC なしでパブリック TCP プレーン越しに変更系メソッドを呼び出すこと。** オペレーターレベルのメソッドはアプリケーションの状態を変更するため、必ず適切な認証の背後にのみ公開してください。
- **RPC で長時間実行される呼び出しを行うこと。** 一部のメソッド（デプロイ、バックアップの復元など）は数分間実行されることがあるため、RPC を長時間保持し続けるのではなく、Fire-and-Forget パターン（実行を開始し、ステータスをポーリングする）を選択してください。
- **認証されていないテレメトリをデーモンに送信すること。** マネージドワーカーはレプリケーションエントリをアウトボックスに保持します。登録済みノードとその永続化レシートを通じて配信を監視してください。
- **`OmnitronSync` をパブリック API として扱うこと。** これはデーモン間通信の内部機構です。リリース間で予告なく仕様が変更される場合があります。

## リリースおよび監査サービス {#release-and-audit-services}

`OmnitronRelease` は `preflight`、`list`、`get`、`getLog`、`builds`、`getBuild`、`previewTests`、`build`、`stopBuild`、`prune`、`attest`、`attestOnNode`、`deployments` を提供します。オペレーターは `previewTests` を使用して、ビルドを開始する前に指定したプロジェクトリビジョンでのテスト選択を確認できます。ビルドの実行およびアーティファクトの状態は、デプロイ履歴とは分離されています。ワークフローについては、[リリースと検証](./releases.md)を参照してください。

`OmnitronAudit` は `available` と `list` を公開しており、どちらも管理者のみに制限されています。空の結果を「操作が一切行われなかった証拠」と解釈する前に、まず利用可能かどうかを確認してください。監査証跡には、コントロールプレーンの変更を誰がリクエストしたか、およびその結果が記録されます。

## Console の管理と SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`、`listUsers`、`createUser`、`setRole`、`revokeSessions`。トランザクション、監査、および失効については、[Console アクセス](./access.md)を参照してください。

`OmnitronTerminal`: `capabilities`、`inspectHost`、`trustHost`、`open`、`list`、`read`、`write`、`resize`、`close`。所有権、ホスト検証、および境界付きバイナリ I/O については、[SSH ワークスペース](./terminal.md)を参照してください。どちらのサービスもマスター上に登録されており、アプリケーションのユーザー管理 API ではありません。


## ファイルワークスペースサービス {#file-workspace-services}

| ファイル | サービス ID | メソッド数 | ロールゲート |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | 管理者 + 有効なヒューマンセッション / 信頼されたローカル CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | 認証済みメッシュサービス ID |

`OmnitronFiles` はマスター専用の管理者 API です: `roots`、`archiveFormats`、`list`、`stat`、`readText`、`readChunk`、`saveText`、`mkdir`、`rename`、`trash`、`trashList`、`restore`、`beginUpload`、`uploadChunk`、`uploadStatus`、`finishUpload`、`acknowledgeUpload`、`abortUpload`、`copy`、`transfers`、`stackNodeTransfers`、`controlTransfer`。各呼び出しでは人間の権限が再検証され、変更操作およびコンテンツ読み取りには監査インテントが必要です。

`OmnitronFileNode.invoke` は各ノード上で実行され、認証済みのコントロールプレーンサービスピアに対してのみ v1 型付きファイルプロトコルを受け付けます。OS アクセス、プライベートステージング、および永続書き込みレシートを実装しています。これはブラウザやアプリケーションの RPC プロキシではありません。[ファイルワークスペース](./files.md)を参照してください。


`OmnitronProject` における受信側の停止、再開、ルーティング、およびハンドオフの各操作は、認証済みのマシン認証情報のみを受け付けます。`stopStack` と `resumeInstalledStack` はオペレーターに代わってこれらを調整します。ノードは効果を適用する前に所有権とアドミッションを検証します。その永続レシートは、トランスポートの中断後にコントローラーから参照できます。

## 関連項目 {#see-also}

- [デーモン](./daemon.md) — `OmnitronDaemon` サービスおよび認証モデル
- [アーキテクチャ](./architecture.md) — これらのサービスが配置される場所
- [CLI](./cli.md) — ほとんどのコマンドはここの 1 つのメソッドに直接マッピングされます
- [Console](./console.md) — Web アプリは同じサービスを使用します
