---
sidebar_position: 3
id: "ja/community/changelog"
slug: "/ja/docs/community/changelog"
title: "リリースノート"
description: "Omnitron でリリースされた内容、対応するソースの参照先、およびアップグレード計画の立て方を説明します。"
locale: "ja"
canonicalId: "community/changelog"
canonicalSha256: "986bfe3c474ed634"
---

# リリースノート {#release-notes}

[API インデックス](../reference/api-index.mdx)では、[Omnitron 0.4.46](https://github.com/omnitron-dev/omni/tree/v0.4.46)に含まれる 35 パッケージを網羅しています。
このページでは、セットアップ、アプリケーションコード、および運用に影響する変更点を取り上げます。
すべてのリリースの詳細は、[完全な変更履歴](https://github.com/omnitron-dev/omni/blob/v0.4.46/CHANGELOG.md)をご参照ください。

## 0.4.46 での変更点 {#where-to-find-release-notes}

| 領域 | 確認事項 |
| --- | --- |
| 上限付きストレージ承認の永続化と中断ジョブのリコンサイル | `@omnitron-dev/omnitron/storage-batch` の [`openStorageJournal` と `bindStorageJob`](../omnitron/infrastructure.md#trusted-storage-jobs) により、信頼されたスケジューラーは HMAC で封印された上限付き承認（デフォルト `1024` エントリー、`25.75 MiB` クォータ、`StorageJournalFullError`）を永続化できます。また、`observedSettlement: true` と書き込み後の新しい精算（`settleStorage({ ticket, outcome, snapshot })`）によって共有容量を予約し、精算前に現在のオーナーを検証し、最終的なレシート読み取り時にアクセス期限が切れても精算適格性を維持したうえで、ビジネス ID（`reconcile`）によって中断された作業を復旧します。プライベートな `0700` の POSIX ディレクトリと `node:sqlite` の防御モードが必要です（検証済みベースライン: Node.js `24.13.0`、[互換性](../reference/compatibility.md)）。 |
| メトリクス取り込み時の仮想ホスト予約の保護と Prometheus スクレイプの上限設定 | [`ControllerMetricsStorage`](../omnitron/observability.md#virtual-host-reserve-protection) は `vm` と `backing` のストレージルートを確認し、PostgreSQL のメトリクス書き込みトランザクションを開く前に未精算の予約を差し引きます（リテンションの実行を継続しながら追加で `1/16` の予約分を確保します）。さらに、`3×`/`2×` のヒステリシスでアーカイブ間隔を調整し（逼迫時は `60 s`、十分な余裕がある状態で同時 `/metrics` スクレイプが行われる場合は `5 s`）、[`metricsStorageReading`](../omnitron/observability.md#metric-persistence-and-confirmation) では警告を出さずに `sampledOut` を明瞭に報告し、`getLatest()` / `getSnapshot()` からエクスポーターのスクレイプゲージを除外します。[`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx#buffered-collection-and-diagnostics) には、`IMetricsStorage.archiveObservation?`、`MetricsStorageStatus.sampledOut?`、`flushInterval` までの上限付き自動フラッシュ再試行バックオフ、および `SqlMetricsStorage.liveObservations()` / `acceptsSnapshotMetric()` が追加されました。 |
| `titan-storage` における S3 送信先の固定と曖昧さのない書き込み・削除レシートの強制 | [`@omnitron-dev/titan-storage`](../titan/modules/storage.md#pinning-an-s3-destination) は、`S3Destination`、`S3Adapter.createVerified`、および `assertDestination` を追加し、すべてのリクエストとリトライの前にバケット、明示的な HTTP/HTTPS オリジン、リージョン、およびアドレッシングモードを固定します。また、[`PutOptions.singleAttempt`](../titan/modules/storage.md#single-attempt-s3-uploads)（送信後の曖昧な失敗時は `S3PutOutcomeUnknownError`、ETag の欠落または空白時は `S3PutAcknowledgementError`）を追加し、[`S3Adapter.deleteMany`](../titan/modules/storage.md#bulk-deletion-receipts) でバッチごとの厳密な 1 対 1 のキー集計を強制します。 |
| Prism の `AdminDataTable` における初期読み込み、リフレッシュ、空ページの分離 | [`<AdminDataTable>`](../frontend/prism/components.md#admindatatable) はオプトインの `refreshing`、`loadingLabel`、`refreshingLabel`、`paginationLabels.emptyPage`、および `paginationLabels.previousPage` を追加しました。確定前の合計表示を抑えて保留中ページを中立に保ち、リフレッシュ中は `inert` とキャプチャフェーズでのポータルブロックにより確定済み行を読み取り専用に維持し（`Tab`/`Escape` は維持）、クエリやスコープの変更時には呼び出し元に行をクリアして `loading` へ切り替えることを要求し、後続の空ページでも戻るための `Previous page` ナビゲーションを維持します。 |
| SHA-1/SHA-256 コンシューマーコミットの検証と初回移行用 Prism ロールバックパッチの保持 | [SDK 移行と `sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) は、フレームワークのコミットは SHA-1 のまま維持しつつ、SHA-1（16 進数 40 桁）と SHA-256（16 進数 64 桁）の両方でコンシューマーの完全な Git オブジェクト ID を検証します。また、事前の SDK レシートがない最初のスコープ付きレジストリ移行では、ロールバック用にコミット済みの厳密な `@omnitron-dev/prism` パッチを 1 つ保持でき（`@omnitron-dev/omnitron/source-layout` の `plan.before.rollbackPatch` および [`previousPrismLayout`](../omnitron/releases.md#validate-linked-source-checkouts)）、整合性情報のみのロックファイルパッケージエントリーも明示的にモデル化されます。 |

## 0.4.45 での変更点 {#release-0-4-45}

| 領域 | 確認事項 |
| --- | --- |
| ローカルストレージのアドミッション制御、ネイティブプローブ、Docker リカバリの強化 | [`omnitron storage roots`](../omnitron/cli.md#omnitron-doctor) および [`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) / [`/runtime-space`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) は、永続的なコントローラー予約を用いて並列なディスクおよび MinIO の増加を制御します。[`omnitron doctor --volumes-only` / `--compare-volumes`](../omnitron/cli.md#omnitron-doctor) はマウント済みボリュームをオンデマンドで検査し、ネイティブ Docker プローブ（`probe-unverified`）と Console の **Check space** / **Not ready** は新しいコンテナのヘルスチェックを検証します。また、ローカル Docker の exit-255 リカバリと [`stack revalidate --checkout-restart`](../omnitron/cli.md#stack-management) によりチェックアウトゲートウェイを復旧します。 |
| クラスター容量ポリシー、Fleet 配置ホールド、Console ワークフローの改善 | [`IStackConfig.capacity`](../omnitron/configuration.md#istackconfig) と [`omnitron topology capacity`](../omnitron/topology.md#cli-parity) はレプリカ予算を計算し、予備容量を超える前にローリングアップデートを一時停止します。[`omnitron fleet list \| drain \| resume \| release-offline`](../omnitron/cluster.md#operations) は厳密なエンドポイント単位の配置ホールドを管理します（`OmnitronFleet`: 9 メソッド）。[Console](../omnitron/console.md) には、折りたたみ可能な **By project** ダッシュボードグループ、Settings および Backups でのブックマーク可能な `?tab=` リンク、共有メトリクス履歴リーダー、**Replica capacity**、**Remove registration**、レビューダイジェスト付きのスコープ指定 **Releases → Prune**、および会話ごとの Studio ドラフト分離が追加されました。 |
| 無人デプロイメント、直接 Linux アップグレード、SDK 再証明（reattestation）の統合 | [`xec update deploy`](../community/contributing.md#managed-controller-updates) と `xec update host-auto` は、直接的なコールド A→C Linux システム置換を調整します（systemd 249 および `service system-preview` / `fleet rollout system-preview` 経由の `observe-prepare`/`observe` リカバリを含みます）。[`omnitron sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) と `sdk status --explain` は、APFS-UUID レシート上で保持された起動と `staticCheckoutFiles` の編集を確認します。[`omnitron infra migrate --release --ledger`](../omnitron/migrations.md#preview-and-diagnosis) は準備済みローカルリリースマイグレーションを検証し、`--add-application` / `--return-expansion` により可逆的な単一アプリ拡張が可能になります。 |
| Titan のフェイルオーバー、デッドライン、ストリーム、メトリクス、ストレージ、PM の厳格化 | [`MultiBackendClient`](../titan/netron/multi-backend.md#failover) はデフォルトで試行回数を 1 回とし、フェイルオーバーには呼び出しごとの `hints.idempotent: true` を必須としました。また、`setBackendDraining`、`hints.signal`、および `getBackendCallFailure` を追加しました。HTTP トランスポートは `AbortSignal` で `min(requestTimeout, hints.timeout)` のデッドラインを強制し、[`@omnitron-dev/titan-auth/preset/service-token`](../titan/modules/auth.mdx#server-to-server-http-reads) はメソッドスコープの ES256 読み取りトークンを追加し、[`PreparedWork`](../titan/application/shutdown.md) は `activation: 'after-ready'` を制御し、[`checkResponseCompatibility`](../titan/validation/contracts.md) はロールアウト順序を確認します。[`titan-metrics`](../titan/modules/metrics.mdx) は上限付き `maxSeries`（`getSeriesStatus()`）、`METRICS_POSTGRES_SCHEMA_V2`、事前バッファのラベル予算、および強化された `MetricsRpcService` 権限付与を追加し、[`titan-storage`](../titan/modules/storage.md) は `S3Adapter.exists()` のエラー伝播を修正して `AbortSignal` と `getReadMetrics()` を追加し、[`titan-pm`](../titan/modules/pm.mdx) は `heartbeat.maxMissed` と未確認スポーンのハンドオフを実装し、[`titan-notifications`](../titan/modules/notifications.mdx) は `NotificationWorkerService.onDestroy()` を追加し、[`titan-discovery`](../titan/modules/discovery.mdx) は破棄時にモジュール所有のスタンドアロン Redis をクローズします。 |
| Netron サブスクリプションと読み取りリビジョンの確定、および Prism/Lumen の強化 | [`netron-react`](../frontend/netron/react.md) は `QueryRead`（`lastReadRevision`、`isReadConfirmed`）、`queryFn` なしのパッシブな無効化 `useQuery` オブザーバー、および確定済みネイティブ WebSocket `useSubscription`（`status`、`generation`、`gap`、`onGap`、`backend`）を追加しました。[`netron-browser`](../frontend/netron/transports.md) は名前付きバックエンドのドレイン、`HttpRefusalError`、位置ベースの `WebSocketPeer` フレーミング、および強化されたマルチタブのリーダー選出（`pagehide`/`freeze` ハンドオフ、ハートビート、`fallback: 'single-tab'`）を追加しました。[`prism`](../frontend/prism/index.md) はデフォルトの HTTP リトライを安全なメソッド（`GET`/`HEAD`/`OPTIONS`）に制限し、読み取れない JSON レスポンスを拒否するとともに、`/blocks` から `EmptyConfig`/`DashboardBlockLabels` を再エクスポートし、`/components/field/upload`、`/components/image`（`ImageAction`）、`PrismProvider.muiLocale`、`createPrismThemeWithLocale`、`Table.rowGroup`、レスポンシブな `Tabs.compactBelow`、`ConfirmDialog.mobileSheet`、`Markdown.math`、`placeMapLabels`、および `SettingsDrawer.labels` を追加しました。[`lumen-ui`](../lumen/this-site.md) は検索アンカーを検証し、未翻訳の章を検出して表示します（`resolveSearchSelection`）。 |

## 0.4.44 での変更点 {#release-0-4-44}

- **0.4.44** では、上限付きローカルストレージバッチ予約（`storage-batch`、`runtime-space`）、`omnitron storage roots`、`omnitron fleet list/drain/resume/release-offline`、`omnitron topology capacity`、`omnitron sdk reattest`、`xec update deploy` / `host-auto` / `local-cleanup --installed`、`activation: 'after-ready'`（`PreparedWork`）、`checkResponseCompatibility`、`@omnitron-dev/titan-auth/preset/service-token`、安全なメソッドのみに限定された Prism HTTP リトライ、確定済みネイティブ WebSocket サブスクリプション、および `QueryRead` リビジョンが導入されました。**0.4.45** では、直接的な Linux A→C デプロイメントパス、準備済みローカルリリースマイグレーション（`infra migrate --release --ledger`）、macOS APFS ボリューム UUID の SDK レシート、Console の **By project** グルーピングと **Check space** / **Not ready** 診断が完成し、ワークスペースのピン留めバージョンが pnpm `12.31.0`、Xec `^0.13.11`、および Kysera `0.10.8` にアップグレードされました。

## 0.4.43 のリリース内容 {#release-0-4-43}

| 領域 | 確認事項 |
| --- | --- |
| Docker JSON-RPC ヘルスチェックとプローブ認証情報の強化 | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#health-checks-per-service) に、オプトインの `boundedProbe`、`requireResult`、`probeNetrcFile`、`probeNetrcAuth`（`'basic' \| 'digest'`）が追加され、[`omnitron secret sync-probe-netrc`](../omnitron/cli.md#secrets-encrypted-at-rest) と組み合わせて使用できるようになりました。[`IStackInfraStatus`](../omnitron/infrastructure.md#container-state) は、現在のコンテナ起動世代に絞り込んだ `startedAt` および `healthCheck`（`{ completedAt, exitCode }`）を報告します。 |
| リリースゲートの上限制限、SDK リテンションの並列化、およびレジストリベースラインの追跡 | [`omnitron.release.gateTimeoutMinutes`](../omnitron/releases.md#qualify-a-separate-working-copy) により、Git に固定されたゲートごとの期限（`1..1440` 分、デフォルト `120` 分）を設定でき、各ゲートの前に再確認されます。SDK リテンションは 2 秒間隔の進捗出力とともにコピーとハッシュ計算を並列実行し、[`sdk status --stack`](../omnitron/cli.md#development-sdk) は承認された `local-sync` 更新のチェーン（`registrySdk`）を検証します。また、[バックエンドの引き継ぎ](../omnitron/backend-handoff.md#replace-the-backend)では、候補アーティファクトとロールバックアーティファクトの両方に加えて guardian の `prepareBinding` チェックポイントも検証されます。 |
| Lumen MCP ツールの統合と古いハイライト処理・スキャンのキャンセル | [`registerLumenMcp`](../lumen/overview.md#local-mcp-access) は、ツールあたり 128 要素の上限と競合時のアトミックなロールバックを備えた上で、アプリケーション所有の `McpServer` に Lumen のツールとリソースをアタッチします。[`highlightCode`](../lumen/authoring.md#programmatic-ast-and-ui) は `{ signal }` を受け付けるようになり、`CodeBlock` は置き換えられたハイライト処理を中断して未装飾の末尾を折りたたみます。また、`DocumentCode` はインクリメンタルに更新され、[`LiveEditService.getLiveReviewOverview`](../titan/modules/lumen.mdx#durable-live-editing) はキャンセルされた SQL スキャンをページ境界で中断します。 |
| Titan のキャッシュ、ヘルス、データベース、スケジューラ、イベントの保証強化 | [`HealthService`](../titan/modules/health.mdx#ttl-caching) は世代ごとに並行するキャッシュ済みチェックを統合し、放棄された DB/Redis ドライバープローブを隔離します。[`withTransactionRetry`](../titan/modules/database.mdx#transaction-context) はネストされたトランザクションや外部トランザクションをフェンシングし、PostgreSQL のファイナライズ再試行を直接の `40001`/`40P01` に制限します。[`titan-scheduler`](../titan/modules/scheduler.mdx#ischedulermoduleoptions) には `context.preventRetry()`、`observerTimeout`、`maxPendingObservers` が追加されました。[`MultiTierCache`](../titan/modules/cache.mdx#multi-tier-api--imultitiercachet-extends-icachet) には `getL2TagStats()`、50,000 タグペア時の L1 のみのオーバーフロー書き込み、`IL2CacheAdapter.expiresAt`、絶対期限付きの直列化されたライトバック、およびデコレータフェンシングが追加されました。[`titan-events`](../titan/modules/events.mdx#acknowledged-delivery) は `before` インターセプタの後に確認応答（acknowledged）リスナーをスナップショットし、`@omnitron-dev/eventemitter` のバージョン一致を検証します。 |
| ブラウザ上の機密読み取りの分離と Netron トランスポートの堅牢化 | [`useSensitiveQuery`](../frontend/netron/react.md#usesensitivequery)（および `@omnitron-dev/prism/netron` の `useNetronSensitiveQuery`）は、`pagehide`、タブの非表示、またはオプションのウィンドウフォーカス喪失（blur）時にプライベートデータを同期的に消去し、SSR のデハイドレーション対象外となります。デフォルトの [`RetryManager`](../frontend/netron/errors.md#retry-classification) は HTTP `429` に対して `idempotent: true` を必須とするようになり、HTTP 認証再試行には `preRpc401` または `idempotent: true` が必要になりました。また、[`parseRetryAfterMs` / `retryDelayFloorMs`](../reference/protocol.md#omnitron-devnetron-protocol) は `Retry-After` の下限値を強制し、[`@omnitron-dev/netron-browser/client/{backend,multi-backend}`](../frontend/netron/multi-backend.md#backend-pool-no-react) は設定されたトランスポートのみを遅延ロードします。 |
| Prism ルートバンドルの軽量化とアクセシビリティの向上 | Prism に、固定 LTR の [`@omnitron-dev/prism/core/ltr`](../frontend/prism/theme.md#fixed-ltr-provider)、サーバー非依存の [`/update-monitor`](../frontend/prism/components.md#update-notices) や [`/utils/format-crypto`](../frontend/prism/components.md#additional-exported-components)、[`/components/markdown-view`](../frontend/prism/components.md#contentrenderer)、[`/components/tiptap-renderer`](../frontend/prism/components.md#editor--tiptaprenderer)、[`/components/editor/plain`](../frontend/prism/components.md#editor--tiptaprenderer)、[`/components/emoji`](../frontend/prism/components.md#content) を含む 9 つの用途別サブパスが追加されました。さらに [`ComparisonScale`](../frontend/prism/components.md#table) と [`iconFocusRingProps`](../frontend/prism/theme.md#mixins) が追加され、MapLibre、PMTiles、および `DateRangePicker` フィールドがオンデマンドで遅延ロードされるようになりました。 |

## 0.4.42 のリリース内容 {#release-0-4-42}

- Lumen は、共有コンポーネントがキャッシュを初期化する前にサーバーレンダリング済みのスタイルを適用します。インタラクティブな例は引き続きオンデマンドで読み込まれます。
- Netron React と Prism は、明示的なアクセススコープ内で並行する読み取りを共有できるようになりました。Titan はアドミッションカウンターを報告し、再試行ウィンドウを監視します。
- 管理者は CLI または Console でメトリクスと運用ログを個別にリセットできます。[`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- アプリケーションを起動せずに、コールドスタート後のローカルゲートウェイの変更を確認できます。[`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## 0.4.41 のリリース内容 {#release-0-4-41}

| タスク | 確認事項 |
| --- | --- |
| 独立したデータオーナーを用いた追加型 PostgreSQL マイグレーションのリハーサル | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) と `OmnitronProject`（`planPreservedMigration`、`preservedMigrationEnrollment`、`reviewPreservedMigration`、`applyPreservedMigration`、`preservedMigrationStatus`、`receivePreservedMigration`）は、ライターフェンシング、月次パーティションチェック、および永続的なリカバリレシートを備えた専用の PostgreSQL データオーナー（`OmnitronPreservedDataOwner`）に対して、現行リリース、候補リリース、および互換性のある復帰リリースを検証します。[`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) は同一 SDK ハンドラーの復帰をステージングし、`reviewRegistryCliRelease` は過去のレジストリマイグレーションプログラムを検証します。 |
| コミット済みマイグレーション間でのオンライン PostgreSQL 作業の実行 | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) に、1 つのセッションアドバイザリロック、借用した `MigrationSqlClient`、借用した Kysely `db`、および `advisoryLockKey` を共有する `afterMigration` コールバックと `afterMigrationPrefix` コールバックが追加されました。`HardenedMigrationRunner.upTo(target)` は指定位置まで（target を含む）のプレフィックスを適用します。 |
| ライブドキュメントでの共同編集と構造化されたレビューワークフロー | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) は 14 個のマイグレーション（`lumen_001`–`lumen_014`）にわたって `LumenService` を 38 個の RPC メソッドに拡張しました。再開可能なカーソル付きの範囲編集、リビジョン履歴と復元、アンカー付きディスカッションとメンション、提案、条件付きレビュールート・ステージ・クォーラム・リマインダー・エスカレーション・リバランス、レビュー概要・分析ストリーム、個人受信トレイの既読確認、およびマルチインスタンス Redis 選択同期（`createRedisLiveEditBus`）に対応しています。[Prism リサーチワークスペース](../frontend/prism/research.md)には `CollaborativeResearchEditor`、`ResearchArticle`、`ResearchComparison`、`ResearchRouteBuilder`、`ResearchReviewDashboard`、`ResearchReviewInsights`、`ResearchNotificationCenter`、`ResearchInbox`、TipTap のビジュアル数式・テーブル、および `useKnowledgeNavigation` が追加されました。 |
| DOM 選択範囲の Markdown ソースへのマッピングと数学的証明の代替案の追跡 | `@omnitron-dev/lumen-ast` に正確な UTF-16 ソース・トゥ・テキスト射影のための `projectTextRange` が追加され（[オーサリング](../lumen/authoring.md#programmatic-ast-and-ui)）、`@omnitron-dev/lumen` に `CorpusGraph` 数学出版物およびマルチプルーフサポート再計算が追加されました（[Lumen の概要](../lumen/overview.md#mathematical-publications)）。 |
| アクセス取り消し時の古いキャッシュの消去 | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) は、最終的な 401/403 レスポンス時に通常クエリと無限クエリの両方のエントリおよび `keepPreviousData` を消去し、`setError` 時に保留中の読み取りをキャンセルします。また、`@omnitron-dev/netron-browser/middleware`（および `@omnitron-dev/prism/netron`）は `isAuthError` とともに `errorStatus` をエクスポートします。 |
| [Console](../omnitron/console.md) でのアラート、フロー、コンテナ、トレース、ダッシュボードのトリアージ | 統合されたアラートおよびフロー通知の受信トレイ（`OmnitronAlerts.markNotificationsRead`、`OmnitronFlows.markNotificationsRead`、`daemon.inbox_changed`、Prism の `NotificationCenter` および `ReviewDialog`）、アラートルールの楽観的リビジョンガード（`expectedRevision`）、コンテナアクション用の `expectedContainerId` バインディング、ログからトレースへのナビゲーション、プロジェクトおよびパイプラインの検索、古いレディネス情報の有効期限切れ処理、およびキーボードによるダッシュボード編集に対応しました。 |

## 0.4.40 のリリース内容 {#release-0-4-40}

| タスク | 確認事項 |
| --- | --- |
| [Console](../omnitron/console.md#backups) でのバックアップとワークスペーススコープの確認 | サイドバーとコマンドパレットが、コントローラーとプロジェクトのタスクを 5 つのセクションにグループ化します。新しい **Backups** ページ（`/backups`）では、カバレッジ、検索可能なアーカイブ記録、および操作レシートを確認できます。ノードの SSH 接続先を編集すると以前の認証情報が消去され、明示的な選択が必要になります。 |
| ローカルゲートウェイの Lua モジュールの再読み込み | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) は、2 つの Git コミット間における 1 つの `lua/*.lua` の変更をライブマウントされたファイルと照合し、コンテナを維持したまま置換された OpenResty ワーカーを検証します。 |
| 拒否されたダイレクトゲートウェイアップロードの復旧 | 受信側は、登録済みのサービスアカウントとして受信アーカイブを書き込み（`0600`）、公開前にファイル ID を検証します。[ゲートウェイステージング](../omnitron/releases.md#prepare-gateway)は、拒否後のレビュー済み 1 回限りの静的ファイルのみの再試行をサポートします。 |
| 中断されたバックエンド引き継ぎの再開 | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) は、中断されたアクティベーションを読み取り専用で検査します。管理された macOS ユーザーインストール環境では、アンロードされたスーパービジョンを検証し、復元されたソースの終了後に [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement) をサポートします。 |
| [Titan](../titan/application/shutdown.md#appstop-options) におけるグレースフルシャットダウンの上限制限 | 直接の `app.stop({ timeout })` 呼び出しでは、ドレイン、フック、シャットダウンタスク、破棄処理、Netron 停止、およびクリーンアップハンドラー全体で 1 つの単調増加期限（monotonic deadline）を共有します。 |
| UI におけるフォーカスとスクロールの予測可能性の維持 | [Prism `MobileSidenav`](../frontend/prism/layouts.md#behaviour) は、デスクトップ表示に切り替わるとドロワーを閉じ、フォーカストラップとスクロールロックを解除します。[ナレッジグラフ](../frontend/prism/components.md#knowledgegraph)は、展開されたダイアログにタイトルからラベルを付け、フォーカスを「Expand」ボタンに戻します。[Lumen タブ](../lumen/architecture.md#static-html-and-selective-react-activation)は、ハイドレーション中もフォーカスされたパネルをアクティブに保ち、ポインター押下中のパネルの折りたたみを遅延させます。 |

## 0.4.39 のリリース内容 {#release-0-4-39}

| タスク | 確認事項 |
| --- | --- |
| [Titan イベントバッチ](../titan/modules/events.mdx#transactions)のコミット | コミットは各確認応答を待機し、失敗時に停止するようになりました。各バッチは 1 回のみ使用し、それ以前の影響は調整してください。 |
| 未保存の作業を開いたまま維持 | [Prism 更新通知](../frontend/prism/components.md#update-notices)は、新しいビルドとリソース読み込み失敗を分離します。[Console](../omnitron/console.md#publishing-console-updates) はエディタを保持したまま再読み込みを提供します。 |
| 再起動の診断 | レディネスを確認する際は[起動世代](../omnitron/console.md#which-launch)を使用してください。ログ履歴は再起動をまたぐことができます。アクセス拒否時には影響を受けるスナップショットが消去されます。 |
| ファーストペイントの改善 | [Lumen レイアウト](../lumen/this-site.md#client-asset-url)は、フィンガープリント付きフォントをプリロードし、同一の CSS URL を共有できます。Prism はアクティベーション前にサイドバー内のアクティブページを配置します。 |
| 新しいブランチのレビュー | 単一の更新に対して[両方のソースリビジョンを固定](../omnitron/releases.md#published-source)します。登録済みのチェックアウトはそのまま維持されます。 |
| 過去のインフラストラクチャ証跡の検証 | [マウントチェック](../omnitron/backend-handoff.md#historical-mounts)は、同じ Docker 観測を使用して完全な履歴レシートを検証できます。ネイティブ配信では、アーカイブの検証と展開の両方にバジェットが設定されます。 |

## 0.4.38 のリリース内容 {#release-0-4-38}

| タスク | 変更内容 |
| --- | --- |
| パッケージのインストール | ワークステーションおよび CI から[ログインなしでパッケージをダウンロード](../getting-started/package-registry.md)できるようになりました。公開には引き続きマネージドパブリッシャーが必要です。 |
| ローカルイベント配信の確認 | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) により、プロデューサーはアウトボックス項目を配信済みとしてマークする前に、直接のリスナーの処理完了を待機できるようになりました。コンシューマー側では引き続き重複処理への対応が必要です。 |
| ゲートウェイの更新 | レビュー済みの[ゲートウェイ変更](../omnitron/releases.md#prepare-gateway)により、互換性のあるホスト上に既存の OpenResty Lua モジュールを 1 つステージングできるようになりました。レビューでは実行中のワーカー、両方のツリー、および復帰用リリースが対象となります。 |
| 起動失敗の評価 | 保持されたデプロイパスは最新の HTTP プローブ結果を確認します。同じキャッシュ済みの失敗が複数回発生しても、ロールバックは承認されません。 |
| 公開の復旧 | GitHub リリースのみが欠落している場合は、修復する前に[元のリリースワークスペースを確認](./contributing.md#browser-approval-for-a-package-batch)してください。 |

## タスク別の最近の変更 {#recent-changes}

- **0.4.37** では、Xec スタックの更新においてインフラストラクチャの保持がデフォルトになりました。既存の直接ゲートウェイは、切り替え前に新しい静的アセットをステージングできます。まず[リリースアドミッション](../omnitron/releases.md)を確認してください。
- **0.4.35–0.4.36** では、レビュー済みのレジストリ SDK 移行と、アプリケーションの実行を継続したままでのロールバックスナップショットの準備が追加されました。
- **0.4.32** では、Lumen にキーボード操作可能なソースコピー機能が追加されました。Netron React には、マウント済みビューに対するクエリ削除とキャッシュクリア機能が追加されました。

## 0.4.17 のリリース内容 {#release-0-4-17}

| 領域 | 主な変更点 |
| --- | --- |
| アクセス復旧 | インストール所有者がパスキーを登録し、ワンタイムコードをオフラインで保管できるようになりました。ペアリングされたアプリケーションは、所有者のパスワードを置き換えて以前のセッションを取り消すことができます。[所有者の復旧](../omnitron/auth-rbac.md#installation-owner-recovery) |
| プロジェクト SDK | リリースでアプリケーションと共にコミットされた SDK アーカイブを要求できるようになりました。ローカル開発後は `omnitron sdk vendored` でそのディストリビューションを復元し、`omnitron sdk status` でインストール済みファイルを検証します。[SDK の選択](../omnitron/releases.md) |
| オブジェクトストレージ | S3 コピーで、Unicode、スペース、およびリテラルのパーセントエスケープを含むキーが保持されるようになりました。[ストレージ操作](../titan/modules/storage.md#operations) |

## 0.4.16 のリリース内容 {#release-0-4-16}

| 領域 | 主な変更点 |
| --- | --- |
| リモートデプロイ | 接続が切断された際、コントローラーは受信ノードの起動結果と検証済みファイルを使用して再試行できるようになりました。部分的な起動時には、すでにオンラインになっているアプリケーションが報告されます。[デプロイの復旧](../omnitron/releases.md) |
| ドキュメント | Lumen は HTML、Markdown、PDF のいずれにおいてもテーブルヘッダーと列の配置を保持します。コードコメントは両方のテーマで視認性を保ちます。パンくずリストは最初にレンダリングされたページからアクティブなテーマに追従します。[Lumen](../lumen/architecture.md) |
| React アプリケーション | Prism はプロバイダーリストが再構築された際にも子コンポーネントの状態を維持します。Netron はクライアントごとにデフォルトのメモリセッションを分離し、React クライアントおよび認証プロバイダーで明示的なブラウザーストレージを尊重します。[React 向け Netron](../frontend/netron/multi-backend.md) |
| 通知 | 起動中に Rotif を閉じると、待機中のパブリッシャーが解放されます。マルチプロセスサブスクリプションは完全なチャネルパターンを保持します。[Titan 通知](../titan/modules/notifications.mdx) |

## 0.4.15 のリリース内容 {#release-0-4-15}

| 目的 | 参照先 |
| --- | --- |
| 1 つのプロジェクトで複数のエージェントと作業する | ルームを作成し、リードを選択してローカルアダプターを接続します。メンバーはメモを共有し、タスクを引き受けることができます。[Agent Studio](../omnitron/studio.md#team-room) |
| 操作を自動化する | フローを作成し、サンプルイベントをプレビューして、有効化前に次のリビジョンをレビューします。別の登録済みコントローラーは、独自のレビュー用に非アクティブなドラフトを受信できます。[イベントフロー](../omnitron/flows.md) |
| ノードがストレージアラートを発生させた理由を調べる | Console で報告元の Linux ノードの RAID および NVMe の観測値を確認します。[ホストストレージの健全性](../omnitron/diagnostics.md#host-storage-health) |
| ドキュメントサイトを構築する | Lumen は並列レンダリング中にページ間で処理を一時譲り、レンダラーを読み込むことなく公開済みのジェネレーションを提供できます。[大規模コーパスのレンダリング](../lumen/architecture.md#rendering-a-large-corpus) |

このリリースには、コントローラーの更新、リリースの保持、Netron React、および Prism の変更も含まれています。完全な一覧および過去のリリースについては、[リポジトリの変更履歴](https://github.com/omnitron-dev/omni/blob/v0.4.46/CHANGELOG.md)をご覧ください。

## インストール環境とソースの照合 {#versioning-policy}

1. `npm ls @omnitron-dev/titan` を実行してインストール済みのパッケージを確認します（アプリケーションで使用しているパッケージ名に置き換えてください）。
2. 対応する Git タグを開きます。そのマニフェストに、サポートされているランタイムとピア依存関係の範囲が宣言されています。
3. **main** と記載された変更については、それに依存する前に指定されたコミットを確認してください。**Design proposal** は、まだ実装すべき作業が残っている仕様を示しています。

### パッケージバージョンの整合性 {#per-package-versioning}

Xec のリリースワークフローは、リリース準備時に作成された **Unreleased** ノートをバージョン付きセクションへ昇格させます。このリポジトリでは、公開されるパッケージ一式に対して単一のリリースバージョンを使用します。Xec や Kysera などの独立したプロジェクトには、それぞれ独自のリリース履歴があります。[リリースプロセス](./contributing.md#release-process)

### 1.0 未満での互換性 {#pre-10-exception}

1.0 未満のマイナーリリースでは、パブリックコントラクトが変更される場合があります。個別にデプロイされたサービスをアップグレードする際は、クライアントとサーバーを合わせて確認してください。

## アップグレードの計画 {#upgrade-guides}

間のバージョンの変更履歴を読み、依存関係グラフを固定したうえで、プロジェクトで使用するパスを検証してください。ランタイムの更新には、互換性のあるアプリケーションビルドとテスト済みの復旧パスも必要です。[互換性](../reference/compatibility.md) · [ランタイムの更新](../omnitron/cli.md#local-runtime-updates)

### 破壊的変更の特定 {#breaking-change-communication}

アプリケーションで使用するパスについて、2 つのタグ間の変更履歴、パブリック宣言、および移行ノートを比較してください。[移行ガイド](../titan/migrations/index.md)では具体的な移行手順を説明し、提案中の設計を明示しています。

### サポート状況の確認 {#support-windows}

ランタイム要件については、[互換性](../reference/compatibility.md)を参照してください。脆弱性報告の対象となるサポート済みリリースラインについては、[セキュリティポリシー](./security.md#supported-versions)で説明しています。

## リリースの追跡 {#subscribe-to-releases}

### 公開日 {#release-cadence}

リリースの日付確認には Git タグを使用してください。[パッケージレジストリ](../getting-started/package-registry.md)には、移行されたアーカイブのインポート時刻が記録されています。リリースを比較する際は、正確なパッケージバージョンと整合性を確認してください。

GitHub では[リリースアーカイブ](https://github.com/omnitron-dev/omni/releases)と [Atom フィード](https://github.com/omnitron-dev/omni/releases.atom)を提供しています。パッケージを個別に確認するには、`npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/` を実行してください。

### 関連リファレンス {#see-also}

[パッケージインデックス](../reference/packages.md)から役割別にパッケージを探すか、[API インデックス](../reference/api-index.mdx)でパブリックシンボルを確認してください。
