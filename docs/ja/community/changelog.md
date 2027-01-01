---
sidebar_position: 3
id: "ja/community/changelog"
slug: "/ja/docs/community/changelog"
title: "リリースノート"
description: "Omnitron でリリースされた内容、対応するソースコードの場所、およびアップグレードの計画方法について説明します。"
locale: "ja"
canonicalId: "community/changelog"
canonicalSha256: "86d8b82d626d596d"
---

# リリースノート {#release-notes}

[API インデックス](../reference/api-index.mdx)では、[Omnitron 0.4.45](https://github.com/omnitron-dev/omni/tree/v0.4.45) に含まれる 35 個のパッケージを網羅しています。
このページでは、セットアップ、アプリケーションコード、および運用に影響する変更点を取り上げます。
すべてのリリースについては、[完全な変更履歴](https://github.com/omnitron-dev/omni/blob/v0.4.45/CHANGELOG.md)をご覧ください。

## 0.4.45 でリリースされた内容 {#where-to-find-release-notes}

| 分野 | 確認項目 |
| --- | --- |
| ローカルストレージのアドミッション、ネイティブプローブ、Docker リカバリの強化 | [`omnitron storage roots`](../omnitron/cli.md#omnitron-doctor) および [`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) / [`/runtime-space`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) が永続的なコントローラー予約を用いて並列なディスクおよび MinIO の増加を制限します。[`omnitron doctor --volumes-only` / `--compare-volumes`](../omnitron/cli.md#omnitron-doctor) でマウントされたボリュームをオンデマンドで検査できます。ネイティブ Docker プローブ（`probe-unverified`）と Console の **Check space** / **Not ready** が新しいコンテナのヘルスチェックを検証します。ローカル Docker の exit-255 リカバリと [`stack revalidate --checkout-restart`](../omnitron/cli.md#stack-management) によりチェックアウトゲートウェイを復旧します。 |
| クラスター容量ポリシー、Fleet 配置ホールド、Console ワークフローのアップグレードを追加 | [`IStackConfig.capacity`](../omnitron/configuration.md#istackconfig) および [`omnitron topology capacity`](../omnitron/topology.md#cli-parity) がレプリカバジェットを計算し、予約容量を超える前にローリングアップデートを一時停止します。[`omnitron fleet list \| drain \| resume \| release-offline`](../omnitron/cluster.md#operations) で正確なエンドポイント配置ホールドを管理できます（`OmnitronFleet`：9 メソッド）。[Console](../omnitron/console.md) には、折りたたみ可能な **By project** ダッシュボードグループ、Settings と Backups のブックマーク可能な `?tab=` リンク、共有メトリクス履歴リーダー、**Replica capacity**、**Remove registration**、レビューダイジェスト付きのスコープ指定 **Releases → Prune**、会話ごとの Studio 下書き分離が追加されました。 |
| 無人デプロイ、直接 Linux アップグレード、SDK 再構成証明の統合 | [`xec update deploy`](../community/contributing.md#managed-controller-updates) および `xec update host-auto` が直接コールド A→C Linux システム置換を調整します（systemd 249 や、`service system-preview` および `fleet rollout system-preview` を介した `observe-prepare`/`observe` リカバリを含みます）。[`omnitron sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) と `sdk status --explain` は APFS-UUID レシート上で保持（preserve）起動と `staticCheckoutFiles` の編集を確認します。[`omnitron infra migrate --release --ledger`](../omnitron/migrations.md#preview-and-diagnosis) は準備済みローカルリリースマイグレーションを検証し、`--add-application` / `--return-expansion` は可逆な単一アプリ拡張を可能にします。 |
| Titan のフェイルオーバー、デッドライン、ストリーム、メトリクス、ストレージ、PM の厳格化 | [`MultiBackendClient`](../titan/netron/multi-backend.md#failover) はデフォルトで 1 回のみ試行するようになり、フェイルオーバーには呼び出しごとの `hints.idempotent: true` が必須になりました。また、`setBackendDraining`、`hints.signal`、`getBackendCallFailure` が追加されました。HTTP トランスポートは `AbortSignal` を用いて `min(requestTimeout, hints.timeout)` のデッドラインを強制し、[`@omnitron-dev/titan-auth/preset/service-token`](../titan/modules/auth.mdx#server-to-server-http-reads) はメソッドスコープの ES256 読み取りトークンを追加し、[`PreparedWork`](../titan/application/shutdown.md) は `activation: 'after-ready'` をゲートし、[`checkResponseCompatibility`](../titan/validation/contracts.md) はロールアウト順序を確認します。[`titan-metrics`](../titan/modules/metrics.mdx) には上限付きの `maxSeries`（`getSeriesStatus()`）、`METRICS_POSTGRES_SCHEMA_V2`、プリバッファのラベルバジェット、および強化された `MetricsRpcService` 権限付与が追加されました。[`titan-storage`](../titan/modules/storage.md) は `S3Adapter.exists()` のエラー伝播を修正し `AbortSignal` と `getReadMetrics()` を追加しました。[`titan-pm`](../titan/modules/pm.mdx) は `heartbeat.maxMissed` と未確認スポーンのハンドオフを実装し、[`titan-notifications`](../titan/modules/notifications.mdx) は `NotificationWorkerService.onDestroy()` を追加し、[`titan-discovery`](../titan/modules/discovery.mdx) は破棄時にモジュール所有のスタンドアロン Redis をクローズします。 |
| Netron サブスクリプションと読み取りリビジョンの確認、および Prism/Lumen の強化 | [`netron-react`](../frontend/netron/react.md) は `QueryRead`（`lastReadRevision`、`isReadConfirmed`）、`queryFn` なしの受動的な無効化 `useQuery` オブザーバー、および確認済みネイティブ WebSocket `useSubscription`（`status`、`generation`、`gap`、`onGap`、`backend`）を追加しました。[`netron-browser`](../frontend/netron/transports.md) は名前付きバックエンドのドレイニング、`HttpRefusalError`、位置ベースの `WebSocketPeer` フレーミング、強化されたマルチタブリーダー選出（`pagehide`/`freeze` ハンドオフ、ハートビート、`fallback: 'single-tab'`）を追加しました。[`prism`](../frontend/prism/index.md) はデフォルトの HTTP リトライを安全なメソッド（`GET`/`HEAD`/`OPTIONS`）に制限し、読み取れない JSON レスポンスを拒否し、`/blocks` から `EmptyConfig`/`DashboardBlockLabels` を再エクスポートし、`/components/field/upload`、`/components/image`（`ImageAction`）、`PrismProvider.muiLocale`、`createPrismThemeWithLocale`、`Table.rowGroup`、レスポンシブな `Tabs.compactBelow`、`ConfirmDialog.mobileSheet`、`Markdown.math`、`placeMapLabels`、`SettingsDrawer.labels` を追加しました。[`lumen-ui`](../lumen/this-site.md) は検索アンカーを検証し、欠落している章の翻訳を通知します（`resolveSearchSelection`）。 |

## 0.4.44 でリリースされた内容 {#release-0-4-44}

- **0.4.44** では、上限付きローカルストレージバッチ予約（`storage-batch`、`runtime-space`）、`omnitron storage roots`、`omnitron fleet list/drain/resume/release-offline`、`omnitron topology capacity`、`omnitron sdk reattest`、`xec update deploy` / `host-auto` / `local-cleanup --installed`、`activation: 'after-ready'`（`PreparedWork`）、`checkResponseCompatibility`、`@omnitron-dev/titan-auth/preset/service-token`、安全メソッドのみの Prism HTTP リトライ、確認済みネイティブ WebSocket サブスクリプション、および `QueryRead` リビジョンが導入されました。**0.4.45** では、直接 Linux A→C デプロイパス、準備済みローカルリリースマイグレーション（`infra migrate --release --ledger`）、macOS APFS ボリューム UUID SDK レシート、Console の **By project** グルーピングおよび **Check space** / **Not ready** 診断が完成し、ワークスペースの固定バージョンが pnpm `12.31.0`、Xec `^0.13.11`、Kysera `0.10.8` にアップグレードされました。

## 0.4.43 でリリースされた内容 {#release-0-4-43}

| 分野 | 確認項目 |
| --- | --- |
| Docker JSON-RPC ヘルスチェックとプローブ認証情報の強化 | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#health-checks-per-service) にオプトインの `boundedProbe`、`requireResult`、`probeNetrcFile`、および `probeNetrcAuth`（`'basic' \| 'digest'`）が追加され、[`omnitron secret sync-probe-netrc`](../omnitron/cli.md#secrets-encrypted-at-rest) と組み合わせて使用します。[`IStackInfraStatus`](../omnitron/infrastructure.md#container-state) は現在のコンテナインスタンスにフィルタリングされた `startedAt` および `healthCheck`（`{ completedAt, exitCode }`）を報告します。 |
| リリースゲートの上限設定、SDK 保持の並列化、レジストリベースラインの追跡 | [`omnitron.release.gateTimeoutMinutes`](../omnitron/releases.md#qualify-a-separate-working-copy) は Git にピン留めされ、各ゲートの前に再確認されるゲートごとのデッドライン（`1..1440` 分、デフォルト `120` 分）を設定します。SDK 保持は 2 秒間隔の進捗出力とともに並列でコピーおよびハッシュ計算を行い、[`sdk status --stack`](../omnitron/cli.md#development-sdk) は承認された `local-sync` 更新のチェーン（`registrySdk`）を検証し、[バックエンドハンドオフ](../omnitron/backend-handoff.md#replace-the-backend) は候補アーティファクトとロールバックアーティファクトの両方、および guardian の `prepareBinding` チェックポイントを検証します。 |
| Lumen MCP ツールの合成と古いハイライト／スキャンのキャンセル | [`registerLumenMcp`](../lumen/overview.md#local-mcp-access) はツールあたり 128 要素の上限とアトミックな競合ロールバックを備えて、Lumen のツールとリソースをアプリケーション所有の `McpServer` にアタッチします。[`highlightCode`](../lumen/authoring.md#programmatic-ast-and-ui) は `{ signal }` を受け付け、`CodeBlock` は置き換えられたハイライトを中断してスタイル未適用の末尾を折りたたみ、`DocumentCode` はインクリメンタルに更新し、[`LiveEditService.getLiveReviewOverview`](../titan/modules/lumen.mdx#durable-live-editing) はキャンセルされた SQL スキャンをページ境界で中断します。 |
| Titan のキャッシュ、ヘルス、データベース、スケジューラ、イベントの保証を厳格化 | [`HealthService`](../titan/modules/health.mdx#ttl-caching) は世代ごとに並列のキャッシュ済みチェックを統合し、放棄された DB/Redis ドライバープローブを封じ込めます。[`withTransactionRetry`](../titan/modules/database.mdx#transaction-context) はネストされた／外部トランザクションをフェンスし、PostgreSQL のファイナライズリトライを直接の `40001`/`40P01` に制限します。[`titan-scheduler`](../titan/modules/scheduler.mdx#ischedulermoduleoptions) は `context.preventRetry()`、`observerTimeout`、および `maxPendingObservers` を追加しました。[`MultiTierCache`](../titan/modules/cache.mdx#multi-tier-api--imultitiercachet-extends-icachet) は `getL2TagStats()`、50,000 タグペアでの L1 のみのオーバーフロー書き込み、`IL2CacheAdapter.expiresAt`、絶対デッドライン付きのシリアライズされたライトバック、およびデコレータフェンシングを追加しました。[`titan-events`](../titan/modules/events.mdx#acknowledged-delivery) は `before` インターセプターの後に確認済みリスナーのスナップショットを取得し、一致する `@omnitron-dev/eventemitter` バージョンを検証します。 |
| 機密ブラウザ読み取りの分離と Netron トランスポートの強化 | [`useSensitiveQuery`](../frontend/netron/react.md#usesensitivequery)（および `@omnitron-dev/prism/netron` の `useNetronSensitiveQuery`）は、`pagehide`、タブの非表示、またはオプションのウィンドウブラー時にプライベートデータを同期的にクリアし、SSR デハイドレーションの対象外に保ちます。デフォルトの [`RetryManager`](../frontend/netron/errors.md#retry-classification) は HTTP `429` に `idempotent: true` を要求するようになり、HTTP 認証リトライには `preRpc401` または `idempotent: true` が必要になり、[`parseRetryAfterMs` / `retryDelayFloorMs`](../reference/protocol.md#omnitron-devnetron-protocol) は `Retry-After` の下限を強制し、[`@omnitron-dev/netron-browser/client/{backend,multi-backend}`](../frontend/netron/multi-backend.md#backend-pool-no-react) は構成されたトランスポートのみを遅延読み込みします。 |
| Prism ルートバンドルの軽量化とアクセシビリティの向上 | Prism は、固定 LTR の [`@omnitron-dev/prism/core/ltr`](../frontend/prism/theme.md#fixed-ltr-provider)、サーバー中立の [`/update-monitor`](../frontend/prism/components.md#update-notices) と [`/utils/format-crypto`](../frontend/prism/components.md#additional-exported-components)、[`/components/markdown-view`](../frontend/prism/components.md#contentrenderer)、[`/components/tiptap-renderer`](../frontend/prism/components.md#editor--tiptaprenderer)、[`/components/editor/plain`](../frontend/prism/components.md#editor--tiptaprenderer)、および [`/components/emoji`](../frontend/prism/components.md#content) を含む 9 つの対象別サブパスを追加し、[`ComparisonScale`](../frontend/prism/components.md#table) と [`iconFocusRingProps`](../frontend/prism/theme.md#mixins) を追加し、MapLibre、PMTiles、および `DateRangePicker` フィールドをオンデマンドで遅延読み込みします。 |

## 0.4.42 でリリースされた内容 {#release-0-4-42}

- Lumen は共有コンポーネントがキャッシュを初期化する前にサーバーレンダリングされたスタイルを適用します。インタラクティブなサンプルは引き続きオンデマンドで読み込まれます。
- Netron React と Prism は明示的なアクセススコープ内で並列読み取りを共有できます。Titan はアドミッションカウンターを報告し、リトライウィンドウを監視します。
- 管理者は CLI または Console でメトリクスと運用ログを個別にリセットできます。[`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- アプリケーションを起動せずに、コールドスタート後のローカルゲートウェイの変更を確認できます。[`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## 0.4.41 のリリース内容 {#release-0-4-41}

| タスク | 確認事項 |
| --- | --- |
| 独立したデータオーナーを使用して追加的 PostgreSQL マイグレーションをリハーサルする | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) および `OmnitronProject`（`planPreservedMigration`、`preservedMigrationEnrollment`、`reviewPreservedMigration`、`applyPreservedMigration`、`preservedMigrationStatus`、`receivePreservedMigration`）は、ライターフェンシング、月次パーティションチェック、および永続的なリカバリレシートを備え、専用の PostgreSQL データオーナー（`OmnitronPreservedDataOwner`）に対して現行リリース、候補リリース、および互換性のある復帰リリースを検証します。[`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) は同一 SDK ハンドラーの復帰をステージングし、`reviewRegistryCliRelease` は過去のレジストリマイグレーションプログラムを検証します。 |
| コミット済みマイグレーション間でオンライン PostgreSQL 処理を実行する | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) に、1 つのセッションアドバイザリロック、借用された `MigrationSqlClient`、借用された Kysely `db`、および `advisoryLockKey` を共有する `afterMigration` コールバックと `afterMigrationPrefix` コールバックを追加しました。`HardenedMigrationRunner.upTo(target)` は指定ターゲットを含むプレフィックスを適用します。 |
| ライブドキュメントおよび構造化レビューワークフローで共同作業する | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) は 14 個のマイグレーション（`lumen_001`–`lumen_014`）にわたって `LumenService` を 38 個の RPC メソッドに拡張しました。再開可能なカーソル付きの範囲編集、リビジョン履歴と復元、アンカー付きディスカッションとメンション、提案、条件付きレビュールート/ステージ/クォーラム/リマインダー/エスカレーション/リバランシング、レビュー概要/分析ストリーム、個人受信トレイの既読確認、およびマルチインスタンス Redis 選択同期（`createRedisLiveEditBus`）が含まれます。[Prism リサーチワークスペース](../frontend/prism/research.md) には、`CollaborativeResearchEditor`、`ResearchArticle`、`ResearchComparison`、`ResearchRouteBuilder`、`ResearchReviewDashboard`、`ResearchReviewInsights`、`ResearchNotificationCenter`、`ResearchInbox`、ビジュアル TipTap 数式/テーブル、および `useKnowledgeNavigation` が追加されました。 |
| DOM 選択範囲を Markdown ソースにマッピングし、数学的証明の代替案を追跡する | `@omnitron-dev/lumen-ast` に正確な UTF-16 ソース・トゥ・テキスト射影のための `projectTextRange` を追加し（[オーサリング](../lumen/authoring.md#programmatic-ast-and-ui)）、`@omnitron-dev/lumen` に `CorpusGraph` の数学的パブリケーションおよびマルチプルーフサポートの再計算を追加しました（[Lumen の概要](../lumen/overview.md#mathematical-publications)）。 |
| アクセス取り消し時に古いキャッシュをクリアする | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) は、最終的な 401/403 レスポンス時に通常クエリと無限クエリのエントリおよび `keepPreviousData` の両方をクリアし、`setError` 時に保留中の読み取りをキャンセルします。`@omnitron-dev/netron-browser/middleware`（および `@omnitron-dev/prism/netron`）は、`isAuthError` とともに `errorStatus` をエクスポートします。 |
| [Console](../omnitron/console.md) でアラート、フロー、コンテナ、トレース、ダッシュボードをトリアージする | 統合されたアラートおよびフロー通知の受信トレイ（`OmnitronAlerts.markNotificationsRead`、`OmnitronFlows.markNotificationsRead`、`daemon.inbox_changed`、Prism `NotificationCenter` および `ReviewDialog`）、アラートルールの楽観的リビジョンガード（`expectedRevision`）、コンテナアクションの `expectedContainerId` バインディング、ログからトレースへのナビゲーション、プロジェクトとパイプラインの検索、古いレディネス情報の有効期限切れ処理、およびキーボードによるダッシュボード編集に対応しました。 |

## 0.4.40 のリリース内容 {#release-0-4-40}

| タスク | 確認事項 |
| --- | --- |
| [Console](../omnitron/console.md#backups) でバックアップとワークスペーススコープを確認する | サイドバーとコマンドパレットで、コントローラーおよびプロジェクトのタスクを 5 つのセクションにグループ化しました。新しい **Backups** ページ（`/backups`）では、カバレッジ、検索可能なアーカイブレコード、および操作レシートを表示できます。ノードの SSH 送信先を編集すると以前の認証情報がクリアされ、明示的な選択が必要になります。 |
| ローカルゲートウェイの Lua モジュールをリロードする | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) は、2 つの Git コミット間の 1 つの `lua/*.lua` の変更をライブマウントされたファイルと照合してレビューし、コンテナを保持したまま入れ替えられた OpenResty ワーカーを検証します。 |
| 拒否されたダイレクトゲートウェイのアップロードを復旧する | 受信側は登録済みのサービスアカウント（`0600`）として受信アーカイブを書き込み、公開前にファイルの同一性を検証します。[ゲートウェイのステージング](../omnitron/releases.md#prepare-gateway) は、拒否後のレビュー済み静的ファイルのみの単一再試行をサポートします。 |
| 中断されたバックエンドハンドオフを再開する | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) は、中断されたアクティベーションを読み取り専用で検査します。マネージド macOS ユーザーインストールでは、アンロードされたスーパービジョンを検証し、復元されたソースの終了後に [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement) をサポートします。 |
| [Titan](../titan/application/shutdown.md#appstop-options) でグレースフルシャットダウンに期限を設定する | 直接の `app.stop({ timeout })` 呼び出しでは、ドレイン、フック、シャットダウンタスク、破棄、Netron 停止、およびクリーンアップハンドラー全体で 1 つの単調増加期限を共有します。 |
| UI のフォーカスとスクロールの挙動を予測可能に保つ | [Prism `MobileSidenav`](../frontend/prism/layouts.md#behaviour) は、デスクトップ表示に切り替わったときにドロワーを閉じ、フォーカストラップとスクロールロックを解除します。[ナレッジグラフ](../frontend/prism/components.md#knowledgegraph) は、展開されたダイアログにタイトルからラベルを付け、フォーカスを展開ボタンに戻します。[Lumen タブ](../lumen/architecture.md#static-html-and-selective-react-activation) は、ハイドレーション中もフォーカスされたパネルをアクティブに保ち、ポインターの押下中はパネルの折りたたみを遅延させます。 |

## 0.4.39 のリリース内容 {#release-0-4-39}

| タスク | 確認事項 |
| --- | --- |
| [Titan イベントバッチ](../titan/modules/events.mdx#transactions) をコミットする | コミットが各確認応答を待機し、失敗時に停止するようになりました。各バッチは 1 回のみ使用し、それ以前の効果を調整してください。 |
| 未保存の作業を開いたまま維持する | [Prism の更新通知](../frontend/prism/components.md#update-notices) は、新しいビルドとリソース読み込み失敗を区別します。[Console](../omnitron/console.md#publishing-console-updates) は、エディターを保持したままリロードを提案します。 |
| 再起動を診断する | レディネスを読み取る際は [起動世代](../omnitron/console.md#which-launch) を使用してください。ログ履歴は再起動をまたぐ場合があります。アクセス拒否により、影響を受けるスナップショットがクリアされます。 |
| 初回描画を改善する | [Lumen レイアウト](../lumen/this-site.md#client-asset-url) は、フィンガープリント付きフォントをプリロードし、同一の CSS URL を共有できるようになりました。Prism はアクティベーション前にサイドバー内のアクティブなページを配置します。 |
| 新しいブランチをレビューする | 単一の更新に対して [両方のソースリビジョンを固定](../omnitron/releases.md#published-source) します。登録済みのチェックアウトはそのまま維持されます。 |
| 以前のインフラストラクチャ証跡を検証する | [マウントチェック](../omnitron/backend-handoff.md#historical-mounts) は、同じ Docker 観測結果を使用して完全な過去のレシートを検証できるようになりました。ネイティブ配信では、アーカイブの検証と展開の両方にタイムバジェットを割り当てます。 |

## 0.4.38 のリリース内容 {#release-0-4-38}

| タスク | 変更内容 |
| --- | --- |
| パッケージをインストールする | ワークステーションや CI は [ログインなしでパッケージをダウンロード](../getting-started/package-registry.md) できます。公開には引き続きマネージドパブリッシャーが必要です。 |
| ローカルイベント配信を確認する | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) により、プロデューサーはアウトボックス項目を配信済みとしてマークする前に即時リスナーを待機できます。コンシューマーは引き続き重複を処理する必要があります。 |
| ゲートウェイを更新する | レビュー済みの [ゲートウェイ変更](../omnitron/releases.md#prepare-gateway) により、互換性のあるホスト上で既存の OpenResty Lua モジュールを 1 つステージングできます。レビューは実行中のワーカー、両方のツリー、および復帰リリースを対象とします。 |
| 失敗した起動を評価する | 保持されたデプロイパスは新しい HTTP プローブ結果を確認します。同じキャッシュされた失敗を複数回確認しても、ロールバックを承認することはできません。 |
| 公開を復旧する | GitHub リリースのみが欠落している場合は、修復する前に [元のリリースワークスペースを検証](./contributing.md#browser-approval-for-a-package-batch) してください。 |

## タスク別の最近の変更点 {#recent-changes}

- **0.4.37** では、Xec スタック更新においてインフラストラクチャの保持がデフォルトになりました。既存のダイレクトゲートウェイは、切り替え前に新しい静的アセットをステージングできます。まず [リリース承認](../omnitron/releases.md) を確認してください。
- **0.4.35–0.4.36** では、レビュー済みのレジストリ SDK 移行およびアプリケーションの実行を継続したままのロールバックスナップショットの準備が追加されました。
- **0.4.32** では、Lumen にキーボードでアクセス可能なソースコピー機能が追加されました。Netron React には、マウントされたビューに対するクエリ削除およびキャッシュクリア機能が追加されました。

## 0.4.17 のリリース内容 {#release-0-4-17}

| 領域 | 変更点 |
| --- | --- |
| アクセス復旧 | インストールオーナーはパスキーを登録し、ワンタイムコードをオフラインで保管できます。その後、ペアリングされたアプリケーションがオーナーのパスワードを置き換え、以前のセッションを取り消すことができます。[オーナー復旧](../omnitron/auth-rbac.md#installation-owner-recovery) |
| プロジェクト SDK | リリースでアプリケーションとともにコミットされた SDK アーカイブを必須とすることができます。ローカル開発後、`omnitron sdk vendored` でそのディストリビューションを復元し、`omnitron sdk status` でインストールされたファイルを検証します。[SDK の選択](../omnitron/releases.md) |
| オブジェクトストレージ | S3 コピーにおいて、Unicode、スペース、およびリテラルのパーセントエスケープを含むキーが保持されるようになりました。[ストレージ操作](../titan/modules/storage.md#operations) |

## 0.4.16 のリリース内容 {#release-0-4-16}

| 領域 | 変更点 |
| --- | --- |
| リモートデプロイ | 接続が切断された場合、コントローラーは受信ノードの起動結果と検証済みファイルを使用して再試行できます。部分的な起動では、すでにオンラインになっているアプリケーションが報告されます。[デプロイ復旧](../omnitron/releases.md) |
| ドキュメント | Lumen は HTML、Markdown、および PDF の間でテーブルヘッダーと列の配置を保持します。コードコメントは両方のテーマで読みやすさが維持されます。パンくずリストは最初にレンダリングされたページからアクティブなテーマに従います。[Lumen](../lumen/architecture.md) |
| React アプリケーション | Prism はプロバイダーリストが再構築された際も子コンポーネントの状態を保持します。Netron はクライアントごとにデフォルトのメモリセッションを分離し、React クライアントおよび認証プロバイダーで明示的なブラウザストレージを尊重します。[React 向け Netron](../frontend/netron/multi-backend.md) |
| 通知 | 起動中に Rotif を閉じると、待機中のパブリッシャーが解放されます。マルチプロセスサブスクリプションは完全なチャネルパターンを保持します。[Titan 通知](../titan/modules/notifications.mdx) |

## 0.4.15 のリリース内容 {#release-0-4-15}

| やりたいこと | ここから開始 |
| --- | --- |
| 1 つのプロジェクトで複数のエージェントと作業する | ルームを作成し、リードを選択してローカルアダプターを接続します。メンバーはメモを共有し、タスクを引き受けることができます。[Agent Studio](../omnitron/studio.md#team-room) |
| 操作を自動化する | フローを作成し、サンプルイベントをプレビューして、有効化前に次のリビジョンをレビューします。別の登録済みコントローラーは、独自のレビュー用に非アクティブなドラフトを受け取ることができます。[イベントフロー](../omnitron/flows.md) |
| ノードがストレージアラートを発生させた原因を調べる | Console で報告元の Linux ノードの RAID および NVMe の観測結果を確認します。[ホストストレージの健全性](../omnitron/diagnostics.md#host-storage-health) |
| ドキュメントサイトを構築する | Lumen は並列レンダリング中にページ間で処理を譲り（yield）、レンダラーを読み込むことなく公開済み世代を提供できます。[大規模コーパスのレンダリング](../lumen/architecture.md#rendering-a-large-corpus) |

このリリースには、コントローラーの更新、リリース保持、Netron React、および Prism も含まれます。完全な一覧と以前のリリースについては、[リポジトリの変更履歴](https://github.com/omnitron-dev/omni/blob/v0.4.45/CHANGELOG.md) をご覧ください。

## インストール環境とソースコードの対応確認 {#versioning-policy}

1. `npm ls @omnitron-dev/titan` を実行してインストール済みパッケージを確認します（アプリケーションで使用しているパッケージに置き換えても構いません）。
2. 対応する Git タグを開きます。そのマニフェストには、サポート対象のランタイムとピア依存関係（peer dependency）の範囲が宣言されています。
3. **main** と記載されている変更については、依存する前に指定されたコミットを確認してください。**設計提案**（Design proposal）は、未実装の作業を含む仕様を示します。

### パッケージバージョンの整合性 {#per-package-versioning}

Xec のリリースワークフローは、リリース準備時に作成済みの **Unreleased** ノートをバージョン付きセクションへ昇格させます。このリポジトリでは、公開パッケージ群に対して単一のリリースバージョンを使用します。Xec や Kysera などの独立したプロジェクトには、それぞれ独自のリリース履歴があります。[リリースプロセス](./contributing.md#release-process)

### 1.0 未満の互換性 {#pre-10-exception}

1.0 未満のマイナーリリースでは、パブリックコントラクトが変更される場合があります。独立してデプロイされたサービスをアップグレードする際は、クライアントとサーバーを合わせて確認してください。

## アップグレードの計画 {#upgrade-guides}

間のバージョンにおける変更履歴（changelog）のエントリを読み、依存関係グラフを固定したうえで、プロジェクトで使用しているパスをテストしてください。ランタイムの更新には、互換性のあるアプリケーションビルドと検証済みのリカバリパスも必要です。[互換性](../reference/compatibility.md) · [ランタイムの更新](../omnitron/cli.md#local-runtime-updates)

### 破壊的変更の特定 {#breaking-change-communication}

アプリケーションで使用しているパスについて、2つのタグ間の変更履歴、パブリック宣言、および移行ノートを比較してください。[移行ガイド](../titan/migrations/index.md)では、具体的な移行手順を説明し、提案中の設計についても明記しています。

### サポート状況の確認 {#support-windows}

ランタイム要件については、[互換性](../reference/compatibility.md)を参照してください。脆弱性報告の対象となるサポート済みリリースラインについては、[セキュリティポリシー](./security.md#supported-versions)に記載されています。

## リリースのフォロー {#subscribe-to-releases}

### 公開日 {#release-cadence}

リリースの日付を確認するには Git タグを使用してください。[パッケージレジストリ](../getting-started/package-registry.md)には、移行されたアーカイブのインポート日時が記録されています。リリースを比較する際は、正確なパッケージバージョンと整合性（integrity）を確認してください。

GitHub では、[リリースアーカイブ](https://github.com/omnitron-dev/omni/releases)と [Atom フィード](https://github.com/omnitron-dev/omni/releases.atom)が提供されています。パッケージを個別に確認するには、`npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/` を実行してください。

### 関連リファレンス {#see-also}

[パッケージインデックス](../reference/packages.md)から役割別にパッケージを探すか、[API インデックス](../reference/api-index.mdx)でパブリックシンボルを確認してください。
