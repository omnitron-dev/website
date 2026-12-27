---
sidebar_position: 6
id: "ja/omnitron/services-reference"
slug: "/ja/docs/omnitron/services-reference"
title: "サービスリファレンス"
description: "デーモンが公開するすべての RPC サービス（サービス名、メソッド、ロール）の一覧です。"
locale: "ja"
canonicalId: "omnitron/services-reference"
canonicalSha256: "26d180535d4e0957"
---

# サービスリファレンス {#services-reference}

以下の[インデックス付きソース](../reference/api-index.mdx)について、サービス ID とパブリックメソッド数を確認できます。クライアントが実行できる呼び出しは、ロール、トランスポート制限、および有効化されているモジュールによって決まります。ローカルの管理者と登録済みピアは、フロー転送のレビューに異なるサービスを使用します。[デーモン認証](./daemon.md#auth-flow)

サンプルパスを別途取得した Omni ソースチェックアウトのパスに置き換えて、ウェブサイトリポジトリのルートからこのページを再検証できます。

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

このチェックは、デーモンおよびインポートされた Titan ヘルスサービスから各サービスクラスとその独自の `@Public` メソッドを読み取り、この表と比較します。[ソースチェックアウトの手順](../community/contributing.md#work-on-the-documentation)を参照してください。

## クイックインデックス {#quick-index}

| ファイル | サービス ID (Netron) | メソッド数 | ロールゲート（代表例） |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | コントロールプレーン読み取り（ステータス）、ローカル Unix 管理者（コントロールアドレスおよび Console 公開） |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer（有効な権限）+ admin（アカウント） |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + ライブヒューマンセッション / 信頼されたローカル CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 8 | viewer（読み取り）+ operator（変更） |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | 混在（5 件は allowAnonymous、2 件は認証必須） |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer（読み取り）+ admin（変更） |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer（履歴）+ operator（デプロイ/ロールバック） |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer（subscribe、unsubscribe、stats） |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | viewer による読み取りおよび operator によるインベントリ変更 |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 12 | operator はグラフのプレビューとルーム提案の送信を実行。管理者は有効化と配信を管理。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | 管理者が準備、招待、失効、配信、および受信側コントローラーのレシート確認を実行。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | ピアのプローブとレシートに対する登録済みサービス ID と転送許可。 |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | viewer によるインベントリ確認、operator によるコンテナ制御、制限されたホストおよびゲートウェイ操作 |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | ログクエリと統計は viewer、`readLocalLaunchLogs` は `service_role` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | viewer によるインベントリ確認、operator によるバンドル操作、admin による修復、訓練、およびシステム遷移 |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | 各操作で登録済み ID、署名、またはセレモニー固有の証明を検証。[オーナーリカバリー](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + ライブヒューマンセッション / 信頼されたローカル CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 80 | viewer による読み取りとレビュー、operator による開始/停止、管理者による登録管理、マシン認証情報による受信側プロトコル実行 |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | viewer によるインベントリ確認、operator によるテストプレビュー・ログ・ビルド・アテステーション、admin によるプルーニングとオーバーライド |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | プライベートなローカル Unix ソケット経由のインスタンス管理者。 |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | operator によるルーム操作、ターンスコープのツール、およびローカル接続されたアダプター。 |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | コントロールプレーン読み取り、制限された修復、およびマシン専用の訓練操作 |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 1 | 認証済みのリレー統計 |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer（読み取り）、operator/admin（取り込み） |

クラスター参加は、コントローラー、ワーカー、およびスタンドアロンデーモンで公開されています。

| ファイル | サービス ID (Netron) | メソッド数 | ロールゲート |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | 認証済み読み取りおよび管理者によるステップダウン |

さらに、コアスーパーバイザーがあります。

| ファイル | サービス ID | メソッド数 | ロールゲート |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | 混在 — [デーモン](./daemon.md#rpc-surface--omnitrondaemon-service)を参照 |

デーモンはロールで保護されたメトリクスファサードを公開し、Titan ヘルスサービスをインポートします。

| ファイル | サービス ID | メソッド数 | ロールゲート |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | viewer/コントロールプレーン読み取り（`getStorageStatus` を含む）、operator/コントロールプレーン `flush`、admin `cleanup` および `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | 公開メソッド `live` と `ready`、詳細な 5 メソッドはコントロールプレーン読み取りアクセスが必要 |

`OmnitronMetrics` はすべてのメソッドで認可を必要とします。特定のデーモンが未認証接続に対してどの診断メソッドを公開しているかを確認するには、`omnitron doctor` を使用してください。観測された公開状況は `auth.anonymous-surface` として報告されます。

## 命名規則 {#naming-convention}

ほとんどのサービス ID は、バージョンサフィックスのない `Omnitron<Subsystem>` の PascalCase 形式を使用します。`Health@1.0.0` は例外であり、名前が変更されることはありません。この ID は、モジュールをインポートするすべてのアプリケーションに対して `@omnitron-dev/titan-health` が宣言する Netron 独自のバージョン付き形式であるため、omnitron 側で変更できるものではありません。サフィックスを含めた状態でクエリしてください。

## `availableServices` の一覧内容 {#what-availableservices-lists}

`query_interface` が失敗すると、デーモンは自身が保持している ID をログに出力します。その一覧はこのページの**スーパーセット**です。管理対象アプリケーションは、同じ Netron レジストリに独自のサービスを登録するためです。アプリケーションは、デーモン自身のサービスと並んで `TransformWorker` を登録できます。その一覧に名前が含まれていてもデーモンのサービスである証拠にはならず、このページに記載がなくても欠落の証拠にはなりません。

サービスは Netron の標準インターフェース機構を通じてクエリします。

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI と Web アプリは、内部でまさにこの処理を行っています。型付きクライアントインターフェースは `@omnitron-dev/omnitron/dto/services` サブパスから公開されています（`IDaemonService`、`IProjectRpcService`、`IOmnitronAuthService`、`IOmnitronLogsService`、`IInfraService`）。その他のサービスは `queryInterface(serviceId)` を使って型なしでクエリできます。

## サービス別サマリー {#per-service-summary}

各サブセクションには、直接呼び出せるメソッドの一覧を示します。完全なパラメーター型および戻り値型については、`src/services/<name>.rpc-service.ts` およびそれがインポートする `src/shared/dto/` の型定義を参照してください。

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

オペレーター定義のしきい値（メトリクスが値を超えた、アプリが N 回クラッシュしたなど）に対するアラートルールと配信を管理します。

| メソッド | 効果 |
| ------ | ------ |
| `getRules()` | すべてのアラートルールを取得します |
| `createRule(...)` | 新しいルールを定義します |
| `updateRule({id, updates})` | ルールを部分更新します |
| `deleteRule({id})` | ルールを削除します |
| `getEvents({ruleId?, status?, limit?})` | 発火したアラートイベントを取得します |
| `acknowledgeAlert({alertId, acknowledgedBy})` | 確認済みとしてマークします |
| `getActiveAlerts()` | 現在発火中で未解決のアラートを取得します |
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

`signIn`、`validateToken`、`validateSession`、`refreshSession`、および `signOut` はすべて `allowAnonymous` です（セッション ID またはトークンが認証情報になります）。`getActiveSessions` と `changePassword` は `@Public({ auth: true })` であり、認証済みの呼び出し元であれば自身の ID に対して操作できます（admin 制限ではありません）。

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

データベースのバックアップ、リストア、スケジューリングを行います。

| メソッド | 効果 |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | 単一データベースのワンショットバックアップを作成します |
| `createArtifactBackup({project, stack, kind, bucket?})` | 1 つのスタックの `storage-objects`（明示的バケット指定）または `tor-keys` を取得します |
| `createAllBackups(...)` | 登録されているすべてのデータベースをバックアップします |
| `createFullBackup(...)` | データベース以外の状態を含むフルバックアップを作成します |
| `listBackups({database?})` | 利用可能なバックアップ一覧を取得します |
| `restoreBackup({backupId, operationId?})` | バックアップからリストアします |
| `deleteBackup({backupId})` | バックアップファイルを削除します |
| `setSchedule({database, cron})` | 定期バックアップを設定します |
| `getSchedule({database})` | 現在のスケジュールを読み取ります |
| `listSchedules()` | 設定されているすべてのスケジュールを取得します |
| `getBackupStatus()` | 有効なデータベース転送バジェット、スケジュールの結果、次回実行時刻、およびスタックカバレッジを取得します |
| `removeSchedule({database})` | スケジュールを削除します |
| `listOperations()` | レビュー済みの不明バックアップを含む、保留中のバックアップおよびリストアのレシート一覧を取得します |
| `getOperation({id})` | 保持されている操作レシートを読み取ります（存在しない場合は `null`） |
| `cancelOperation({id, revision})` | レビュー済みの正確な操作リビジョンのキャンセルを要求します |
| `reconcileOperation({id, revision})` | バックエンドの所有権が失われた後に保持されている実行証跡を検査します（効果の再実行は決して行いません） |
| `acknowledgeUnknownBackup({id, revision, reason})` | 不明な結果とリストア制限を保持したまま新しいバックアップを許可するという管理者の判断を記録します（0.4.13 以降で利用可能） |

`omnitron backup` コマンドから駆動されます。読み取り（`listBackups`、`getSchedule`、`listSchedules`、`getBackupStatus`、`listOperations`、`getOperation`）は `viewer` ロールでゲートされ、すべての変更操作には `admin` が必要です。

操作 ID は 1 回の試行を識別するため、再利用してもバックアップやリストアは再実行されません。キャンセルや照合（reconciliation）を行う前に最新のレシートを読み取ってください。リビジョンが変更されている場合は拒否されます。完了が未確認の間、キャンセルは `cancelling` または `unknown` を返す場合があり、リストアによってすでに適用されたデータベース書き込みを取り消すことはありません。照合は記録された実行リソースを観測するものであり、プロセスが存在しないことから成功を推論したり、未確認の操作を再実行したりすることはできません。管理者レビューでは認証済みアクターと正確なリビジョンが記録されますが、アーカイブの証明やエグゼキューターの停止は行いません。オンライン/オフラインのアドミッションおよび互換ランタイム要件については、[不明バックアップのレビュー](./cli.md#backup-unknown-review)を参照してください。

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

レガシーなアプリ単位の操作レコードへの互換性アクセスです。

| メソッド | 効果 |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | 拒否されます: リリース／スタックデプロイワークフローを使用してください |
| `rollback({app, deployedBy?})` | 変更が行われる前に拒否されます。スタックワークフローから以前のリリースを選択してください |
| `getHistory({app?, limit?})` | 保持されているレガシー操作レコード。ラベルはアーティファクトの証跡ではありません |
| `listDeployableApps()` | 空のリスト: アプリ単位のアーティファクトエグゼキューターはインストールされていません |

過去の戦略ラベルは記録されたリクエストとして保持されているものであり、実装されたロールアウトの証跡ではありません。

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Docker および SSH を横断した Omnitron 管理対象ターゲットのディスカバリです。

| メソッド | 効果 |
| ------ | ------ |
| `discoverContainers()` | ローカル Docker をスキャンします |
| `discoverNodes({hosts})` | 指定されたホストを SSH スキャンします |
| `scanAll()` | 統合スキャンを実行します |

`omnitron discover` によって使用されます。

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Netron 上のクロスプロセスイベントバスです。Web アプリはライブ UI 更新のためにここへサブスクライブします。

| メソッド | 効果 |
| ------ | ------ |
| `subscribe({channels, ...})` | サブスクライバーを登録し、`subscriberId` を返します |
| `unsubscribe()` | 呼び出し元の接続が所有するサブスクリプションを解除します |
| `getStats()` | サブスクライバー数を返します |

3 つのメソッドすべてでビューアー（`viewer`）が許可されます。パブリケーションはデーモン内部で行われます。

### `OmnitronFleet` — `fleet.rpc-service.ts` {#omnitronfleet--fleetrpc-servicets}

ノード間のフリート操作（ノードの登録、ドレイン、ロールの設定）を行います。

| メソッド | 効果 |
| ------ | ------ |
| `listNodes()` | 登録済みの全ノードを取得します |
| `getNode({nodeId})` | 1 つのノードを検査します |
| `getSummary()` | 集約されたヘルス状態／件数を取得します |
| `registerNode(registration)` | フリートにノードを追加します |
| `removeNode({nodeId})` | ノードを削除します |
| `setRole({nodeId, role})` | ノードを昇格／降格します |
| `drainNode({nodeId})` | ノードからワークロードをドレインします |

読み取り（`listNodes`、`getNode`、`getSummary`）は `viewer` 権限で制御され、変更操作（`registerNode`、`removeNode`、`setRole`、`drainNode`）は `operator` 権限で制御されます。スケジューラは自身の登録に対してローカルの生存状態（liveness）を記録します。

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

アクティブヘルスプローブです。オンデマンドで HTTP / TCP / DB チェックを実行します。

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
| `listContainers()` | すべての管理対象コンテナを一覧表示します |
| `getConnectionInfo({service})` | 論理サービス向けに解決されたホスト／ポート／認証情報を取得します |
| `getContainerLogs({container, tail?})` | 1 つのコンテナのログ末尾を取得します |
| `startContainer({container})` | 管理対象コンテナを起動します |
| `stopContainer({container})` | 管理対象コンテナを停止します |
| `removeContainer({container})` | 管理対象コンテナを削除します |
| `reviewStack` | 既存のスタックインフラストラクチャについて、リコンサイルせずに保持対象として検査します |
| `provisionStack` / `inspectHostServices` | 実行ホスト上のインフラストラクチャをリコンサイルまたは検査します |
| `observeHostStartup` | コマンドライン、ログ、認証情報を読み取ることなく、選択されたホストユニットをポーリングします |
| `selectGatewayModule` | 受信側の停止下で、保持されているゲートウェイ上のレビュー済み Lua モジュールを検証して選択します |
| `configureHostIngress` / `getHostIngress` | Ingress の所有権を設定、または設定済み／観測された状態を読み取ります |
| `checkHostIngress` / `validateHostIngress` | 提案された変更を検査し、パブリケーション入力を検証します |
| `applyHostIngress` / `removeHostIngress` | ジェネレーションチェックを伴って所有者の Ingress を公開または削除します |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | 期待されるジェネレーションを使用して所有者を復元、またはテイクオーバーを巻き戻します |
| `recoverHostIngress` | 中断された Ingress パブリケーションを復旧します |

ビューアーはインベントリとログを読み取ることができます。コンテナの起動、停止、削除にはオペレーターまたは管理者権限が必要です。接続詳細、プロビジョニング、ホスト検査、ゲートウェイ選択はオペレーター、管理者、および認証済みマシンを許可します。Ingress の設定、テイクオーバーのロールバック、復旧には `admin` または `service_role` が必要です。サービス認証情報は、それを許可するメソッドのみを付与します。

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Kubernetes 連携機能です。

| メソッド | 効果 |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Pod を一覧表示します |
| `getPod({name, namespace?})` | 1 つの Pod を取得します |
| `deletePod({name, namespace?})` | Pod を削除します |
| `getPodLogs({name, namespace?, tail?})` | ログ末尾を取得します |
| `listDeployments({namespace?})` | Deployment を一覧表示します |
| `scaleDeployment({name, replicas, namespace?})` | スケーリングします |
| `restartDeployment({name, namespace?})` | ローリング再起動を実行します |
| `listServices({namespace?})` | Service を一覧表示します |
| `execInPod({pod, command, namespace?})` | Pod 内でコマンドを実行します |

`omnitron k8s ...` によって駆動されます。すべてのメソッドで `admin` が必要です。

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

ログのクエリおよびストリーミングを行います。

| メソッド | 効果 |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | ログをフィルタリングします |
| `getLogStats()` | アプリごとのログサイズおよびローテーション統計を取得します |
| `getIngestionStats()` | 取り込み数／ドロップ数の合計およびバッファ深度を取得します |
| `streamLogs({app?, level?, search?, tail?, since?})` | 最新の `tail` 件を古い順で取得します（デフォルト 100） |

`omnitron logs` は `queryLogs` または `streamLogs` を呼び出します。全文検索フィルターは `grep` ではなく `search` であり、`streamLogs` はポーリングである点にご注意ください。つまり、現在時刻で終わる 1 ページを返すのみで、サブスクリプションを開いたまま維持するわけではありません。

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

登録済みマシンの確認、ヘルス履歴の検査、またはソフトウェアの管理には `OmnitronNodes` を使用します。操作の順序については、[Linux の配信と復旧](./cluster.md#linux-system-delivery)を参照してください。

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
| マネージドバックエンドロールアウト | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Web アプリが緑／黄／赤の可用性バーを描画するために使用する稼働時間バー（uptime-bar）の仕組みも含まれます。

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Console、CLI、およびローカル MCP で共有される Xec およびシェルオートメーションです。Omnitron 0.4.13 以降、`prepareRun`、`startRun`、`resumeRun`、`reconcileRun`、および呼び出し元が生成する安定した実行 ID は、単一の永続的な実行コントラクトを共有します。すべてのメソッドで `admin` が必要であり、人間のセッションはサービス境界で再検証されます。変更操作は、効力を発揮する前に監査インテントを記録する必要があります。

| メソッド | 効果 |
| ------ | ------ |
| `createPipeline(definition)` | パイプラインを定義します |
| `updatePipeline({id, definition, expectedRevision})` | ID と実行履歴を保持したまま、レビュー済みの定義を条件付きで置換します |
| `getPipeline({id})` | 1 つのパイプライン、そのリビジョン、および条件付き更新の可否を読み取ります |
| `listPipelines()` | 登録済みのすべての定義を一覧表示します |
| `listWorkspace({project, stack?, limit?})` | 選択されたワークスペースの定義と過去の実行サマリーを返します。定義は現在のターゲットを使用し、実行はアドミッション時に記録されたターゲットを使用します。 |
| `deletePipeline({id})` | パイプラインを削除します |
| `prepareRun({runId, id, expectedRevision, params?})` | 実行せずに安定したリクエストを永続化します |
| `startRun({runId, expectedDigest, params?})` | レビュー済みのリクエストを一度だけクレームするか、既存のレシートを回収します |
| `resumeRun({runId, expectedDigest, params?})` | 完了済みの作業を保持し、不確かな影響をブロックしながらレビュー済みのチェックポイントから続行します |
| `reconcileRun({runId})` | ディスパッチせずにリモート起動レシートを検査し、ターゲットの収束または不明な結果を保持します |
| `executePipeline({runId, id, expectedRevision, params?})` | 同じ安定した実行 ID コントラクトを通じて準備と開始を行います |
| `cancelRun({runId})` | キャンセルを要求し、所有されている実行の終了を待機します |
| `getRunStatus({runId})` | ステップごとの制限付き出力と診断情報を含む 1 つの実行を取得します |
| `listRuns({pipelineId?, limit?})` | 制限付きの履歴サマリーを取得します（ステップ出力とパラメーターは除外されます） |

実行制限、リビジョンレビュー、キャンセル、障害復旧については、[Xec オートメーション](./automation.md)を参照してください。`kind: "release"` ステップは `PipelineReleaseTarget`（登録済みのプロジェクト、スタック、アプリ、プロデューサーアーティファクト ID、およびパッケージ相対のコンパイル済みエントリー）を保持します。検証済みの常駐オーナーが実行可能ファイルを提供します。試行ごとの `PipelineReleaseExecution` レコードは、観測されたインストールとオーナーの証跡を保存済み定義から分離して保持します。[ピン留めされたリリースステップ](./automation.md#execute-a-pinned-release)を参照してください。子プロセスは信頼できないエージェントコード向けのサンドボックスではありません。

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` は `admin` 専用です。境界付きの子プロセス内でブートストラップ宣言を捕捉し、最後に成功したスナップショットを永続化します。`refreshed` とアプリケーションごとの `failures` を返し、失敗時には以前のメタデータを保持します。`viewer` 向けの `getTopology` および `getTopologyWorkspace` は、ブートストラップコードをインポートせずに宣言ソース、捕捉時刻、カバレッジ警告を報告します。[宣言カバレッジ](./topology.md#declaration-coverage)を参照してください。

`inspectInstalledArtifacts({ project, stack })` は明示的な `viewer` 操作です。保持されているアーカイブのハッシュおよびバイト数をリリースカタログと比較し、変更されたインストール済みエントリーポイントとフレームワークビルドメタデータを報告します。起動レシートは一切作成しません。ノード側の対応メソッドである `OmnitronDaemon.inspectInstalledArtifacts({ names })` は、正規の所有者インベントリキーを受け取り、人間の閲覧者および認証済みクラスターサービス ID を許可します。どちらも読み取り専用かつ境界付きであり、ステータスポーリングには含まれません。[リリース証跡](./releases.md#understand-what-is-built-and-what-is-running)を参照してください。

`diagnoseStack({ project, stack })` は `viewer` 操作です。プロビジョニングやアプリケーションブートストラップのインポートを行わずに、タイムスタンプ付きの前提条件チェック、計画された変更、および明示的な未検証カバレッジを返します。インポートされた構成名は起動時（Start）と同じランタイムスコープに解決され、レポートには公開のプロジェクト名とスタック名が保持されます。同時実行する閲覧者は、実行中の検査を共有します。[起動前の準備状態](./console.md#stacks)を参照してください。

プロジェクトおよびスタックレジストリは、リリースチェック、アカウント操作、インフラストラクチャの所有権、およびノードごとのライフサイクルレシートを公開します。

| メソッドカテゴリ | メソッド |
| --------------- | ------- |
| プロジェクト | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| プロジェクトアプリとトポロジ | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| ターゲットワークスペース | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| スタックインベントリ | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| ライフサイクル | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| インフラストラクチャ所有権 | `refreshInfrastructureOwnership`, `revalidateStack`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| ホスト設定 | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| スタックアカウント | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| 受信側の停止と再開 | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| 受信側のルーティングとハンドオフ | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| 配置 | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| リリース準備 | `prepareRemoteReleaseSource`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| マイグレーションとリカバリ | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations` |
| デプロイ | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`updateProject({ name, path })` は、プロジェクト名、登録履歴、有効化されたスタック設定、およびワークスペース名前空間を保持したまま、登録済みの場所を変更します。ディレクトリのベース名は名前変更のリクエストではありません。プロジェクトを別のリリースディレクトリに移動する前に、実行中または起動中のスタックを停止してください。構成は次回の起動時に新しいパスから再読み込みされます。拒否されたパスの場合、登録は変更されません。更新には不変のリリースディレクトリを使用してください。そうしないと、可変の `current` シンボリックリンクによってプロセス定義とインストール済みパッケージ ID が一致しなくなる可能性があります。

ロール：すべての読み取り操作（`listProjects`、`getProject`、`scanRequirements`、`getProjectApps`、`getTopology`、`getTopologyInventory`、`getTopologyWorkspace`、`listStacks`、`getStack`、`getStackStatus`、`diagnoseStack`、`reviewStackStop`）は `viewer` に制限されます。`startStack`、`stopStack`、`resumeInstalledStack` は `operator`、プロジェクトの CRUD（`addProject`、`updateProject`、`removeProject`）およびスタックの CRUD（`createStack`、`deleteStack`）は `admin` が必要です。ターゲットの変更操作（`saveTopologyDraft`、`planTopology`、`applyTopologyPlan`）も `admin` を必要とします。これらは実行可能なデプロイ設定ではなく、ターゲットの意図を永続化します。[ワークスペース契約](./topology.md)を参照してください。

`reviewStackStop({ project, stack, keepInfrastructure? })` と `stopStack({ project, stack, review?, keepInfrastructure? })` は、同じ厳格なブール値モードを共有します。省略または `false` の場合はアプリケーション停止後にスタックのコンテナを削除し、`true` の場合はコンテナとその所有権を保持します。文字列、数値、`null` は無効です。このモードはレビューダイジェスト、ノードプラン、および署名付きクラスター許可証の一部であり、切り替えるとレビューが無効になります。確定した保持レシートには、`keepInfrastructure: true`、`keptContainers`、および空の `removedContainers` リストが記録されます。公開の `stopOperation.keepInfrastructure` は、ページおよびバックエンドの再読み込みをまたいで選択されたモードを保持します。保持はリリース選択を維持しますが、完全停止と同様に自動アプリケーション起動を無効にします。また、管理者専用の実行パスを追加したり、`viewer` に変更権限を付与したりすることはありません。

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

暗号化シークレットの CRUD です。

| メソッド | 効果 |
| ------ | ------ |
| `get({key})` | 1 件を復号して読み取り |
| `set({key, value})` | 暗号化して保存 |
| `delete({key})` | 削除 |
| `list()` | キーを一覧表示（値は非表示） |

常に `admin` ロールによって制限されます。

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

デーモン間の状態同期（サービス間通信、クラスターモードで使用）。

| メソッド | 効果 |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | 保留中の同期データを取得 |
| `issueAlertDrill()` | 認証済みコントローラー向けにワーカー上でマーク付きテストインシデントをキューに追加 |
| `inspectAlertDrill(ticket)` | 元のチケットに対するワーカー側の証跡を読み取り。どちらのドリルメソッドも `service_role` が必要です。 |
| `ackDrained({ids})` | 呼び出し元が永続的に受信した内容を確認応答 |
| `getSyncStatus()` | 現在の同期状態 |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | 保持された過去のメトリクスを境界付きページで読み取り（管理者またはサービス ID） |
| `acknowledgeReconciliation({proofs})` | ペイロードに紐づくデータベース証明に対して保持された証跡を確定（サービス ID のみ） |

`drainBuffer` と `readUnverifiedMetrics` は管理者および認証済みマシンを受け入れます。ドレインされたバッチの確認応答や過去の証跡の確定を実行できるのは `service_role` のみです。管理者はコントローラー上の `OmnitronNodes.reconcileNodeMetrics` を通じてレコードの検査と修復を行います。デフォルトは検査です。修復するには `restore: true` を渡します。コントローラーは各バッチを認証済みノード接続に紐づけます。すべてのコンソール読み取りロールおよび認証済みマシンが `getSyncStatus` を呼び出せます。

本番環境のレプリケーションでは、マスターの認証済みメッシュ接続を使用して各スレーブから `drainBuffer` バッチを取得します。マスターは `ackDrained` を呼び出す前にバッチを取り込みます。保留中のエントリは確認応答されるまで再試行可能です。拒否されたエントリは保留のままとなります。恒久的に破棄されたエントリはエラーとしてログに記録され、明示的に確認応答されます。

レプリケーションを診断する際は、保留中のエントリ、最後の確認応答、ノードの到達可能性、およびメッシュログを確認してください。読み取り値が取得できない場合は「不明」を意味し、バックログが空であることを意味しません。

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

ホストインベントリです。

| メソッド | 効果 |
| ------ | ------ |
| `getSnapshot({ fresh? }?)` | ホストの CPU、メモリ、マウント、外部インターフェース、コンテナ、および実行中のデーモン。キャッシュされたスナップショットが古くなっている場合、fresh 指定の読み取りは 1 回の共有収集処理の完了を待機します。 |

Web アプリはこれをホスト情報カードに使用します。

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

`getRelayStats()` は、マスター上の認可された閲覧者およびマシンピアにリレー統計を返します。ワーカーはログおよびメトリクスのレプリケーションに認証済み `OmnitronSync` プロトコルを使用します。コントローラーはコミット済みデータを確認応答します。[レプリケーション証跡](./cluster.md)を参照してください。

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

コントローラー、ワーカー、およびスタンドアロンデーモンが参加状況を報告します。登録済みのコントローラーは、さらに PostgreSQL リースも報告します。

| メソッド | 効果 |
| --- | --- |
| `getClusterState()` | 権限、理由、永続エポック、リース鮮度、観測されたリーダー、およびピア数 |
| `stepDown()` | ローカルで降格し、このコントローラーのエポックを解放 |
| `isLeader()` | このノードが確定済みの新しいリースを保持しているかどうか |

すべての読み取りには `viewer`/`operator`/`admin` またはコントロールプレーンのサービス ID が必要です。ステップダウンには管理者権限が必要です。以前の匿名投票メソッドおよびハートビートメソッドは削除されました。リースの観測はリモート作用に対するフェンスではありません。[クラスター協調](./cluster.md)を参照してください。

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

分散トレースの取り込みとクエリです。

| メソッド | 効果 |
| ------ | ------ |
| `ingestSpan(span)` | 単一のスパンを送信 |
| `ingestBatch({spans})` | 複数のスパンを一括送信 |
| `getTrace({traceId})` | 1 件のトレースを取得 |
| `queryTraces(filter)` | サービス / 所要時間 / ステータス / 時間範囲でフィルタリング |
| `getServiceMap()` | 導出されたサービス呼び出しトポロジ |

## 認証ロールのまとめ {#auth-role-recap}

| ロール        | メンバー                            | 主な権限 |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | 読み取り専用の検査 |
| `operator`  | `operator`, `admin`                | ライフサイクルとスケーリング |
| `admin`     | `admin` のみ                       | 任意の実行、自動化、SSH、シャットダウン、シークレット、ロール変更 |
| 匿名   | ソケットアクセス権を持つすべてのユーザー          | `ping` および公開のサインイン / セッションエンドポイント |

同じサービス内のメソッドでもロールが異なる場合があります：
- `OmnitronAuth.signIn` は匿名アクセスです。`OmnitronAuth.getActiveSessions` は認証済みの呼び出し元（`@Public({ auth: true })`）であれば誰でも呼び出せ、呼び出し元自身の ID に対して動作します（管理者限定ではありません）。
- `OmnitronProject.listProjects` は `viewer`、`OmnitronProject.startStack` は `operator`、`OmnitronProject.deleteStack` は `admin` です。

## コードからサービスにクエリを実行する {#querying-a-service-from-your-code}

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

## アンチパターン {#anti-patterns}

- **RBAC なしで公開 TCP プレーン越しに変更メソッドを呼び出すこと。** `operator` レベルのメソッドはアプリの状態を変更するため、必ず適切な認証の背後でのみ公開してください。
- **RPC で長時間実行される呼び出しを行うこと。** 一部のメソッド（デプロイ、バックアップ復元など）は数分間実行される場合があります。長時間 RPC を保持し続けるのではなく、Fire-and-Forget パターン（実行を開始し、ステータスをポーリングする）を使用してください。
- **デーモンに未認証のテレメトリを送信すること。** 管理対象ワーカーは送信ボックス（outbox）にレプリケーションエントリを保持します。登録済みノードとその永続化レシートを通じて配信状況を監視してください。
- **`OmnitronSync` を公開 API として扱うこと。** これはデーモン間通信の内部機構であり、リリース間で予告なく仕様が変更される場合があります。

## リリースおよび監査サービス {#release-and-audit-services}

`OmnitronRelease` は、`preflight`、`list`、`get`、`getLog`、`builds`、`getBuild`、`previewTests`、`build`、`stopBuild`、`prune`、`attest`、`attestOnNode`、および `deployments` を提供します。オペレーターはビルドを開始する前に `previewTests` を使用して、要求されたプロジェクトリビジョンでのテスト選択を確認できます。ビルドの実行とアーティファクトの状態は、デプロイ履歴とは分離されています。ワークフローについては、[リリースと検証](./releases.md)を参照してください。

`OmnitronAudit` は `available` と `list` を公開しており、どちらも管理者に限定されています。空の結果を「操作が一切行われなかった証拠」として解釈する前に、利用可能性を確認してください。監査証跡には、誰がコントロールプレーンの変更を要求したかとその結果が記録されます。

## コンソール管理と SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`、`listUsers`、`createUser`、`setRole`、`revokeSessions`。トランザクション、監査、および失効については、[コンソールアクセス](./access.md)を参照してください。

`OmnitronTerminal`: `capabilities`、`inspectHost`、`trustHost`、`open`、`list`、`read`、`write`、`resize`、`close`。所有権、ホスト検証、および境界付きバイナリ I/O については、[SSH ワークスペース](./terminal.md)を参照してください。どちらのサービスもマスター上に登録されており、アプリケーションのユーザー管理 API ではありません。

## ファイルワークスペースサービス {#file-workspace-services}

| ファイル | サービス ID | メソッド数 | ロールゲート |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | 管理者 + アクティブな人間のセッション / 信頼されたローカル CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | 認証済みメッシュサービス ID |

`OmnitronFiles` はマスター専用の管理者 API です：`roots`、`archiveFormats`、`list`、`stat`、`readText`、`readChunk`、`saveText`、`mkdir`、`rename`、`trash`、`trashList`、`restore`、`beginUpload`、`uploadChunk`、`uploadStatus`、`finishUpload`、`acknowledgeUpload`、`abortUpload`、`copy`、`transfers`、`stackNodeTransfers`、`controlTransfer`。各呼び出しでは人間の権限が再検証され、変更操作およびコンテンツの読み取りには監査インテントが必要です。

`OmnitronFileNode.invoke` は各ノード上で実行され、認証済みのコントロールプレーンサービスピアに対してのみ v1 型付きファイルプロトコルを受け付けます。OS アクセス、プライベートステージング、および永続的な書き込みレシートを実装しています。ブラウザやアプリケーション向けの RPC プロキシではありません。[ファイルワークスペース](./files.md)を参照してください。

`OmnitronProject` における受信側の停止、再開、ルーティング、およびハンドオフ操作は、認証済みのマシン認証情報のみを受け付けます。`stopStack` と `resumeInstalledStack` は、オペレーターに代わってこれらを調整します。ノードは作用を適用する前に所有権とアドミッションを検証します。その永続的なレシートは、トランスポートの中断後でもコントローラーから参照可能です。

## 関連項目 {#see-also}

- [デーモン](./daemon.md) — `OmnitronDaemon` サービスと認証モデル
- [アーキテクチャ](./architecture.md) — これらのサービスが配置される場所
- [CLI](./cli.md) — ほとんどのコマンドがここにある 1 つのメソッドに直接対応します
- [コンソール](./console.md) — Web アプリは同じサービスを使用します
