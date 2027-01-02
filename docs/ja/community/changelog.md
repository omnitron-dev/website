---
sidebar_position: 3
id: "ja/community/changelog"
slug: "/ja/docs/community/changelog"
title: "リリースノート"
description: "Omnitronでリリースされた機能、対応するソースコードの参照先、およびアップグレードの計画方法について説明します。"
locale: "ja"
canonicalId: "community/changelog"
canonicalSha256: "35f820b20447d842"
---

# リリースノート {#release-notes}

[APIインデックス](../reference/api-index.mdx)では、[Omnitron 0.4.47](https://github.com/omnitron-dev/omni/tree/v0.4.47)に含まれる35個のパッケージを網羅しています。
このページでは、セットアップ、アプリケーションコード、および運用に影響する変更点を取り上げます。
すべてのリリースについては、[完全な変更履歴](https://github.com/omnitron-dev/omni/blob/v0.4.47/CHANGELOG.md)をご参照ください。

## 0.4.47でのリリース内容 {#where-to-find-release-notes}

| 領域 | 確認事項 |
| --- | --- |
| 未請求のストレージジョブの取り下げ、確定済みコミットのリカバリ、およびハンドオフのフェンシング | `@omnitron-dev/omnitron/storage-batch` の [`TrustedJournal`](../omnitron/infrastructure.md#trusted-storage-jobs) に、`declineReady`（未請求の `'ready'` ジョブをアトミックに `'withdrawn'` へ遷移させ、`declined-ready` の精算を確認）および `recoverCommitted`（厳密により新しい実行グラントの下で、予期せぬフェンシングされたオーナー喪失後に単一試行の精算を実行）が追加されました。`runStorageBatch` / `bindStorageJob` は実行前に `storageStatus` を介して永続化された `jobVersion`、`withdrawalDigest`、および `outstandingTopology` を検証し、デーモンはハンドオフまたは再起動前に未精算のストレージホールドをドレイン（`StorageAdmission.assertDrained()`）します。 |
| 有界S3プレフィックススキャン、単一試行バージョン削除、およびルート検証の追加 | [`@omnitron-dev/titan-storage`](../titan/modules/storage.md) に、[`S3Adapter#scanPrefix`](../titan/modules/storage.md#bounded-prefix-inventory)（不完全なページや順序エラー時に失敗する有界・非キャッシュの `ListObjectsV2` インベントリ）、[`S3Adapter#deleteVersionOnce`](../titan/modules/storage.md#single-attempt-version-deletion)（未確認の削除で `S3DeleteVersionOutcomeUnknownError` を送出し、キーのみの削除には決してフォールバックしない）、および単一試行の `PUT`、`HEAD`、`GET` における固定宛先のキー／メソッド／パス／ホスト検査の厳格化が追加されました。 |
| 単一のFleetレビュー配下でのLinuxユーザーマネージャーサービスのステージングおよび移管 | [`omnitron service` / `omnitron fleet rollout`](../omnitron/cli.md#fleet-operations) に、`user-operator`、`user-pair-prepare`、`user-pair-import`、`user-pair` の各操作（`OmnitronNodes` 管理RPCおよび `stack maintenance --user-hold` に裏付けられた操作）が追加されました。また、[`xec host-operator --user-pair` および `xec update deploy`](../omnitron/cluster.md) は `kind: 'user'` のバックエンドステージングと常駐ユーザーマネージャーのハンドオフを単一のデプロイレビュー（`verifyManagedBoot`）配下で調整し、さらに独立して受け入れられたインストールを調停するための `fleet rollout system-transition observe-external` と `xec update supersede-deploy` が追加されました。 |
| 検証済みローカルランタイム、インクリメンタルビルド、および共有SDKアーカイブの再利用 | コントローラーのみの変更では無関係なTurboビルドキーがそのまま維持され（`OMNITRON_DEV_BUILD_ENV` で追加のビルド環境変数を許可リスト登録可能）、`xec update local-auto` は検証済みの `--dry-run` プランを再利用し、`copyRuntimeTree` は独立したパッケージコピーをオーバーラップさせてNode 22バイナリを保持します。また、[SDKリカバリイメージ](../omnitron/releases.md#local-sdk-development-and-registry-deployments)は `>= 8 MiB` の `node_modules` をリーダー間で共有アーカイブ検証を行うインデックス付きformat-1アーカイブとしてストリーミングし、GitHubネイティブビルドは有界レンジでダウンロードされます（`xec update fetch --baseline-catalog`）。 |
| Prismのフォーカス／ページネーション／確認ガードおよびConsoleロールアウト調停の堅牢化 | [Prism](../frontend/prism/components.md) は `Select`/`TextField` および `Field.Select` をラップして再マウントなしでの高速再オープン時にメニューフォーカスをリセットし、`AdminDataTable` のリフレッシュを跨いでキー付き行のフォーカスを保持し、固定されている場合はページサイズセレクターを非表示にし（`usePageSizeOptions`）、`ConfirmDialog` の重複送信／却下を同期的にガードします。[Console](../omnitron/console.md) はタブごとの送信マーカーを記録して重複したデプロイ／ロールアウトをブロックし、開始コマンドを再送信せずに未確認の起動をポーリングし、`preflightSelectionRevision` を報告し、読み込み失敗時にも以前のPipelinesページへアクセス可能な状態を維持します。 |

## 0.4.46でのリリース内容 {#release-0-4-46}

| 領域 | 確認事項 |
| --- | --- |
| 有界ストレージ承認の永続化と中断ジョブの調停 | `@omnitron-dev/omnitron/storage-batch` の [`openStorageJournal` および `bindStorageJob`](../omnitron/infrastructure.md#trusted-storage-jobs) により、信頼されたスケジューラーはHMACシールされた有界承認（デフォルト `1024` エントリ、`25.75 MiB` クォータ、`StorageJournalFullError`）を永続化し、`observedSettlement: true` と書き込み後の新鮮な精算（`settleStorage({ ticket, outcome, snapshot })`）で共有容量を予約し、精算前に現在のオーナーを検証し、最終レシート読み取り時にアクセス権が失効しても精算適格性を保持し、ビジネスIDによって中断された作業をリカバリ（`reconcile`）できます。プライベートな `0700` POSIXディレクトリと `node:sqlite` のディフェンシブモードが必要です（テスト済みベースライン: Node.js `24.13.0`、[互換性](../reference/compatibility.md)）。 |
| メトリクス取り込み時の仮想ホスト予約の保護とPrometheusスクレイプの有界化 | [`ControllerMetricsStorage`](../omnitron/observability.md#virtual-host-reserve-protection) は、PostgreSQLメトリクス書き込みトランザクションを開く前に `vm` および `backing` ストレージルートを確認して未精算の予約分を差し引き（リテンション実行中も追加の `1/16` の予備を維持）、`3×`/`2×` ヒステリシスでアーカイブ周期を適応させ（負荷時は `60 s`、十分な余裕がある同時 `/metrics` スクレイプ時は `5 s`）、[`metricsStorageReading`](../omnitron/observability.md#metric-persistence-and-confirmation) で警告なしに `sampledOut` をクリーンに報告し、`getLatest()` / `getSnapshot()` からエクスポーターのスクレイプゲージを除外します。[`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx#buffered-collection-and-diagnostics) には `IMetricsStorage.archiveObservation?`、`MetricsStorageStatus.sampledOut?`、`flushInterval` までの有界な自動フラッシュ再試行バックオフ、および `SqlMetricsStorage.liveObservations()` / `acceptsSnapshotMetric()` が追加されました。 |
| `titan-storage` におけるS3宛先の固定と曖昧さのない書き込み／削除レシートの強制 | [`@omnitron-dev/titan-storage`](../titan/modules/storage.md#pinning-an-s3-destination) に、すべてのリクエストおよびリトライ前にバケット、明示的なHTTP/HTTPSオリジン、リージョン、およびアドレッシングモードを固定する `S3Destination`、`S3Adapter.createVerified`、`assertDestination` が追加されました。さらに、[`PutOptions.singleAttempt`](../titan/modules/storage.md#single-attempt-s3-uploads)（ディスパッチ後の曖昧な失敗時に `S3PutOutcomeUnknownError`、ETagの欠落／空白時に `S3PutAcknowledgementError`）が追加され、[`S3Adapter.deleteMany`](../titan/modules/storage.md#bulk-deletion-receipts) でバッチごとの厳密な1対1キー集計が強制されます。 |
| Prism `AdminDataTable` における初回読み込み、リフレッシュ、空ページの分離 | [`<AdminDataTable>`](../frontend/prism/components.md#admindatatable) にオプトインの `refreshing`、`loadingLabel`、`refreshingLabel`、`paginationLabels.emptyPage`、および `paginationLabels.previousPage` が追加されました。早すぎる合計値の表示を抑制して保留中のページを中立に保ち、リフレッシュ中は `inert` とキャプチャフェーズのポータルブロックによって確定済みの行を読み取り専用に維持し（`Tab`/`Escape` は保持）、クエリやスコープの変更時には呼び出し側に行をクリアして `loading` へ切り替えることを要求し、空の後続ページでも後方への `Previous page` ナビゲーションを維持します。 |
| SHA-1/SHA-256コンシューマーコミットの検証と初回遷移用Prismロールバックパッチの保持 | [SDK遷移および `sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) は、フレームワークコミットをSHA-1のまま維持しつつ、SHA-1（40桁16進数）およびSHA-256（64桁16進数）の両方でコンシューマーの完全なGitオブジェクトIDを検証します。事前のSDKレシートがない初回のスコープ付きレジストリ遷移では、ロールバック用にコミット済みの厳密な `@omnitron-dev/prism` パッチを1つ保持でき（`@omnitron-dev/omnitron/source-layout` 上の `plan.before.rollbackPatch` および [`previousPrismLayout`](../omnitron/releases.md#validate-linked-source-checkouts)）、整合性情報のみのロックファイルパッケージエントリも明示的にモデル化されます。 |

## 0.4.45 のリリース内容 {#release-0-4-45}

| 領域 | 確認事項 |
| --- | --- |
| ローカルストレージの受け入れ制御、ネイティブプローブ、および Docker リカバリの強化 | [`omnitron storage roots`](../omnitron/cli.md#omnitron-doctor) および [`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) / [`/runtime-space`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) により、永続的なコントローラー予約を用いて並行するディスクおよび MinIO の増加を制御します。[`omnitron doctor --volumes-only` / `--compare-volumes`](../omnitron/cli.md#omnitron-doctor) により、マウント済みボリュームをオンデマンドで検査できます。ネイティブ Docker プローブ（`probe-unverified`）と Console の **Check space** / **Not ready** により、新規コンテナのヘルスチェックを検証します。ローカル Docker の exit-255 リカバリおよび [`stack revalidate --checkout-restart`](../omnitron/cli.md#stack-management) により、チェックアウトゲートウェイを復旧します。 |
| クラスター容量ポリシー、Fleet 配置ホールド、および Console ワークフローのアップグレードを追加 | [`IStackConfig.capacity`](../omnitron/configuration.md#istackconfig) および [`omnitron topology capacity`](../omnitron/topology.md#cli-parity) により、レプリカバジェットを計算し、予備容量を超える前にローリングアップデートを一時停止します。[`omnitron fleet list \| drain \| resume \| release-offline`](../omnitron/cluster.md#operations) により、完全一致エンドポイントの配置ホールド（`OmnitronFleet`: 9 メソッド）を管理します。[Console](../omnitron/console.md) に、折りたたみ可能な **By project** ダッシュボードグループ、Settings および Backups でのブックマーク可能な `?tab=` リンク、共有メトリクス履歴リーダー、**Replica capacity**、**Remove registration**、レビューダイジェスト付きのスコープ指定 **Releases → Prune**、および会話ごとの Studio 下書き分離を追加しました。 |
| 無人デプロイ、Linux 直接アップグレード、および SDK 再認証（reattestation）の統合 | [`xec update deploy`](../community/contributing.md#managed-controller-updates) および `xec update host-auto` により、コールド A→C の Linux システム直接置換（systemd 249、ならびに `service system-preview` および `fleet rollout system-preview` 経由の `observe-prepare`/`observe` リカバリを含む）を連携実行します。[`omnitron sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) および `sdk status --explain` により、APFS-UUID レシート上の保持（preserve）起動と `staticCheckoutFiles` の編集を確認します。[`omnitron infra migrate --release --ledger`](../omnitron/migrations.md#preview-and-diagnosis) により、準備済みのローカルリリースマイグレーションを検証し、`--add-application` / `--return-expansion` により可逆的な単一アプリケーション拡張を有効化します。 |
| Titan のフェイルオーバー、デッドライン、ストリーム、メトリクス、ストレージ、および PM の厳格化 | [`MultiBackendClient`](../titan/netron/multi-backend.md#failover) はデフォルトで 1 回のみ試行するようになり、フェイルオーバーには呼び出しごとの `hints.idempotent: true` が必要になりました。さらに `setBackendDraining`、`hints.signal`、および `getBackendCallFailure` を追加しています。HTTP トランスポートは `AbortSignal` を用いて `min(requestTimeout, hints.timeout)` のデッドラインを強制し、[`@omnitron-dev/titan-auth/preset/service-token`](../titan/modules/auth.mdx#server-to-server-http-reads) はメソッドスコープの ES256 読み取りトークンを追加し、[`PreparedWork`](../titan/application/shutdown.md) は `activation: 'after-ready'` を制御し、[`checkResponseCompatibility`](../titan/validation/contracts.md) はロールアウト順序を検証します。[`titan-metrics`](../titan/modules/metrics.mdx) は上限付きの `maxSeries`（`getSeriesStatus()`）、`METRICS_POSTGRES_SCHEMA_V2`、事前バッファラベルバジェット、および強化された `MetricsRpcService` 権限付与を追加しました。[`titan-storage`](../titan/modules/storage.md) は `S3Adapter.exists()` のエラー伝播を修正し、`AbortSignal` と `getReadMetrics()` を追加しました。[`titan-pm`](../titan/modules/pm.mdx) は `heartbeat.maxMissed` と未確認スポーンのハンドオフを実装しました。[`titan-notifications`](../titan/modules/notifications.mdx) は `NotificationWorkerService.onDestroy()` を追加し、[`titan-discovery`](../titan/modules/discovery.mdx) は破棄時にモジュール所有のスタンドアロン Redis をクローズします。 |
| Netron サブスクリプションおよび読み取りリビジョンの確認と Prism/Lumen の堅牢化 | [`netron-react`](../frontend/netron/react.md) は `QueryRead`（`lastReadRevision`、`isReadConfirmed`）、`queryFn` なしのパッシブな無効化済み `useQuery` オブザーバー、および確認済みネイティブ WebSocket `useSubscription`（`status`、`generation`、`gap`、`onGap`、`backend`）を追加しました。[`netron-browser`](../frontend/netron/transports.md) は名前付きバックエンドのドレイニング、`HttpRefusalError`、位置ベースの `WebSocketPeer` フレーミング、および堅牢化されたマルチタブリーダー選出（`pagehide`/`freeze` ハンドオフ、ハートビート、`fallback: 'single-tab'`）を追加しました。[`prism`](../frontend/prism/index.md) はデフォルトの HTTP リトライを安全なメソッド（`GET`/`HEAD`/`OPTIONS`）のみに制限し、読み取り不能な JSON レスポンスを拒否します。また、`/blocks` から `EmptyConfig`/`DashboardBlockLabels` を再エクスポートし、`/components/field/upload`、`/components/image`（`ImageAction`）、`PrismProvider.muiLocale`、`createPrismThemeWithLocale`、`Table.rowGroup`、レスポンシブな `Tabs.compactBelow`、`ConfirmDialog.mobileSheet`、`Markdown.math`、`placeMapLabels`、および `SettingsDrawer.labels` を追加しました。[`lumen-ui`](../lumen/this-site.md) は検索アンカーを検証し、未翻訳の章を検出して表示します（`resolveSearchSelection`）。 |

## 0.4.44 のリリース内容 {#release-0-4-44}

- **0.4.44** では、上限付きローカルストレージのバッチ予約（`storage-batch`、`runtime-space`）、`omnitron storage roots`、`omnitron fleet list/drain/resume/release-offline`、`omnitron topology capacity`、`omnitron sdk reattest`、`xec update deploy` / `host-auto` / `local-cleanup --installed`、`activation: 'after-ready'`（`PreparedWork`）、`checkResponseCompatibility`、`@omnitron-dev/titan-auth/preset/service-token`、安全なメソッド限定の Prism HTTP リトライ、確認済みネイティブ WebSocket サブスクリプション、および `QueryRead` リビジョンを導入しました。**0.4.45** では、Linux A→C 直接デプロイパス、準備済みローカルリリースマイグレーション（`infra migrate --release --ledger`）、macOS APFS ボリューム UUID の SDK レシート、Console の **By project** グルーピングおよび **Check space** / **Not ready** 診断を完成させ、ワークスペースの固定バージョンを pnpm `12.31.0`、Xec `^0.13.11`、Kysera `0.10.8` へアップグレードしました。

## 0.4.43 のリリース内容 {#release-0-4-43}

| 領域 | 確認事項 |
| --- | --- |
| Docker JSON-RPC ヘルスチェックおよびプローブ認証情報の堅牢化 | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#health-checks-per-service) にオプトインの `boundedProbe`、`requireResult`、`probeNetrcFile`、および `probeNetrcAuth`（`'basic' \| 'digest'`）を追加し、[`omnitron secret sync-probe-netrc`](../omnitron/cli.md#secrets-encrypted-at-rest) と連携できるようにしました。[`IStackInfraStatus`](../omnitron/infrastructure.md#container-state) は、現在のコンテナインスタンスに絞り込んだ `startedAt` および `healthCheck`（`{ completedAt, exitCode }`）を報告します。 |
| リリースゲートの上限設定、SDK リテンションの並列化、およびレジストリベースラインのトレース | [`omnitron.release.gateTimeoutMinutes`](../omnitron/releases.md#qualify-a-separate-working-copy) により、Git に固定され各ゲートの前に再検証されるゲートごとのデッドライン（`1..1440` 分、デフォルト `120` 分）を設定します。SDK リテンションは 2 秒間隔の進捗出力とともにコピーとハッシュ計算を並列実行し、[`sdk status --stack`](../omnitron/cli.md#development-sdk) は承認済み `local-sync` 更新のチェーン（`registrySdk`）を検証し、[バックエンドハンドオフ](../omnitron/backend-handoff.md#replace-the-backend)は候補およびロールバック両方のアーティファクトと guardian の `prepareBinding` チェックポイントを検証します。 |
| Lumen MCP ツールの合成と古いハイライト／スキャンのキャンセル | [`registerLumenMcp`](../lumen/overview.md#local-mcp-access) は、ツールあたり 128 要素の上限とアトミックな競合ロールバックを備えて、Lumen のツールおよびリソースをアプリケーション所有の `McpServer` にアタッチします。[`highlightCode`](../lumen/authoring.md#programmatic-ast-and-ui) は `{ signal }` を受け付け、`CodeBlock` は置き換えられたハイライト処理を中断してスタイル未適用の末尾を折りたたみ、`DocumentCode` はインクリメンタルに更新し、[`LiveEditService.getLiveReviewOverview`](../titan/modules/lumen.mdx#durable-live-editing) はキャンセルされた SQL スキャンをページ境界で中断します。 |
| Titan のキャッシュ、ヘルス、データベース、スケジューラ、およびイベント保証の厳格化 | [`HealthService`](../titan/modules/health.mdx#ttl-caching) はジェネレーションごとに並行するキャッシュ済みチェックを統合し、放棄された DB/Redis ドライバープローブを隔離します。[`withTransactionRetry`](../titan/modules/database.mdx#transaction-context) はネストされたトランザクションや外部トランザクションをフェンシングし、PostgreSQL のファイナライズリトライを直接の `40001`/`40P01` のみに制限します。[`titan-scheduler`](../titan/modules/scheduler.mdx#ischedulermoduleoptions) は `context.preventRetry()`、`observerTimeout`、および `maxPendingObservers` を追加しました。[`MultiTierCache`](../titan/modules/cache.mdx#multi-tier-api--imultitiercachet-extends-icachet) は `getL2TagStats()`、50,000 タグペア超過時の L1 のみへのオーバーフロー書き込み、`IL2CacheAdapter.expiresAt`、絶対デッドライン付きの直列化ライトバック、およびデコレータフェンシングを追加しました。[`titan-events`](../titan/modules/events.mdx#acknowledged-delivery) は `before` インターセプターの後に確認応答対象リスナーのスナップショットを取得し、一致する `@omnitron-dev/eventemitter` バージョンを検証します。 |
| 機密性の高いブラウザ読み取りの分離と Netron トランスポートの堅牢化 | [`useSensitiveQuery`](../frontend/netron/react.md#usesensitivequery)（および `@omnitron-dev/prism/netron` の `useNetronSensitiveQuery`）は、`pagehide`、タブの非表示、またはオプションのウィンドウフォーカス喪失時にプライベートデータを同期的にクリアし、SSR デハイドレーションの対象外とします。デフォルトの [`RetryManager`](../frontend/netron/errors.md#retry-classification) は HTTP `429` に対して `idempotent: true` を要求するようになり、HTTP 認証リトライには `preRpc401` または `idempotent: true` が必要になりました。また、[`parseRetryAfterMs` / `retryDelayFloorMs`](../reference/protocol.md#omnitron-devnetron-protocol) により `Retry-After` の下限を強制し、[`@omnitron-dev/netron-browser/client/{backend,multi-backend}`](../frontend/netron/multi-backend.md#backend-pool-no-react) は構成されたトランスポートのみを遅延ロードします。 |
| Prism ルートバンドルの軽量化とアクセシビリティの向上 | Prism は、固定 LTR の [`@omnitron-dev/prism/core/ltr`](../frontend/prism/theme.md#fixed-ltr-provider)、サーバー中立の [`/update-monitor`](../frontend/prism/components.md#update-notices) および [`/utils/format-crypto`](../frontend/prism/components.md#additional-exported-components)、[`/components/markdown-view`](../frontend/prism/components.md#contentrenderer)、[`/components/tiptap-renderer`](../frontend/prism/components.md#editor--tiptaprenderer)、[`/components/editor/plain`](../frontend/prism/components.md#editor--tiptaprenderer)、[`/components/emoji`](../frontend/prism/components.md#content) を含む 9 つの対象別サブパスを追加しました。さらに [`ComparisonScale`](../frontend/prism/components.md#table) と [`iconFocusRingProps`](../frontend/prism/theme.md#mixins) を追加し、MapLibre、PMTiles、および `DateRangePicker` フィールドをオンデマンドで遅延ロードします。 |

## 0.4.42 のリリース内容 {#release-0-4-42}

- Lumen は共有コンポーネントがキャッシュを初期化する前にサーバーレンダリングされたスタイルを適用します。インタラクティブな例は引き続きオンデマンドで読み込まれます。
- Netron React および Prism は、明示的なアクセススコープ内で並行読み取りを共有できます。Titan は受け入れカウンターを報告し、リトライウィンドウを監視します。
- 管理者は CLI または Console でメトリクスと運用ログを個別にリセットできます。[`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- アプリケーションを起動せずに、コールドスタート後のローカルゲートウェイ変更を確認できます。[`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## 0.4.41 でリリースされた内容 {#release-0-4-41}

| タスク | 確認内容 |
| --- | --- |
| 独立したデータオーナーを用いて追加型 PostgreSQL マイグレーションを事前検証する | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) および `OmnitronProject`（`planPreservedMigration`、`preservedMigrationEnrollment`、`reviewPreservedMigration`、`applyPreservedMigration`、`preservedMigrationStatus`、`receivePreservedMigration`）は、ライターフェンシング、月次パーティションチェック、および永続的な復旧レシートを備えた専用の PostgreSQL データオーナー（`OmnitronPreservedDataOwner`）に対して、現行リリース、候補リリース、および互換性のある復帰リリースを検証します。[`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) は同一 SDK ハンドラーの復帰をステージングし、`reviewRegistryCliRelease` は過去のレジストリマイグレーションプログラムを検証します。 |
| コミット済みマイグレーション間でオンライン PostgreSQL 処理を実行する | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) に、1 つのセッションアドバイザリーロック、借用された `MigrationSqlClient`、借用された Kysely `db`、および `advisoryLockKey` を共有する `afterMigration` および `afterMigrationPrefix` コールバックを追加しました。`HardenedMigrationRunner.upTo(target)` は境界を含むプレフィックスを適用します。 |
| ライブドキュメントおよび構造化されたレビューワークフローで共同編集する | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) は、14 個のマイグレーション（`lumen_001`〜`lumen_014`）にわたり `LumenService` を 38 個の RPC メソッドに拡張しました。再開可能なカーソル付きの範囲編集、リビジョン履歴と復元、アンカー付きディスカッションとメンション、提案、条件付きレビュールート／ステージ／クオーラム／リマインダー／エスカレーション／リバランシング、レビュー概要／分析ストリーム、個人受信トレイの既読確認、およびマルチインスタンス Redis 選択同期（`createRedisLiveEditBus`）が含まれます。[Prism リサーチワークスペース](../frontend/prism/research.md)には、`CollaborativeResearchEditor`、`ResearchArticle`、`ResearchComparison`、`ResearchRouteBuilder`、`ResearchReviewDashboard`、`ResearchReviewInsights`、`ResearchNotificationCenter`、`ResearchInbox`、ビジュアルな TipTap 数式／テーブル、および `useKnowledgeNavigation` を追加しました。 |
| DOM 選択範囲を Markdown ソースにマッピングし、数学的証明の代替案を追跡する | `@omnitron-dev/lumen-ast` に正確な UTF-16 ソースからテキストへの射影を行う `projectTextRange` を追加し（[オーサリング](../lumen/authoring.md#programmatic-ast-and-ui)）、`@omnitron-dev/lumen` に `CorpusGraph` 数学的パブリケーションおよび複数証明サポートの再計算を追加しました（[Lumen の概要](../lumen/overview.md#mathematical-publications)）。 |
| アクセス取り消し時に古いキャッシュをクリアする | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) は、最終的な 401/403 レスポンス時に通常および無限クエリエントリの両方と `keepPreviousData` をクリアし、`setError` 時に保留中の読み取りをキャンセルします。`@omnitron-dev/netron-browser/middleware`（および `@omnitron-dev/prism/netron`）は、`isAuthError` とともに `errorStatus` をエクスポートします。 |
| [Console](../omnitron/console.md) でアラート、フロー、コンテナ、トレース、ダッシュボードをトリアージする | 統合されたアラートおよびフロー通知受信トレイ（`OmnitronAlerts.markNotificationsRead`、`OmnitronFlows.markNotificationsRead`、`daemon.inbox_changed`、Prism の `NotificationCenter` および `ReviewDialog`）、アラートルールに対する楽観的リビジョンガード（`expectedRevision`）、コンテナアクション用の `expectedContainerId` バインディング、ログからトレースへのナビゲーション、プロジェクトおよびパイプライン検索、古いレディネス情報の期限切れ処理、およびキーボードによるダッシュボード編集に対応しました。 |

## 0.4.40 でリリースされた内容 {#release-0-4-40}

| タスク | 確認内容 |
| --- | --- |
| [Console](../omnitron/console.md#backups) でバックアップとワークスペーススコープを確認する | サイドバーとコマンドパレットで、コントローラーおよびプロジェクトタスクが 5 つのセクションにグループ化されます。新しい **Backups** ページ（`/backups`）では、カバレッジ、検索可能なアーカイブレコード、および操作レシートが表示されます。ノードの SSH 送信先を編集すると以前の認証情報がクリアされ、明示的な選択が必要になります。 |
| ローカルゲートウェイの Lua モジュールをリロードする | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) は、マウントされている稼働中のファイルに対して 2 つの Git コミット間の 1 つの `lua/*.lua` 変更をレビューし、コンテナを保持したまま置き換え後の OpenResty ワーカーを検証します。 |
| 拒否されたダイレクトゲートウェイアップロードを復旧する | 受信側は登録済みサービスアカウント（`0600`）として受信アーカイブを書き込み、公開前にファイル ID を検証します。[ゲートウェイステージング](../omnitron/releases.md#prepare-gateway)は、拒否後にレビュー済みの静的アセットのみの単一リトライをサポートします。 |
| 中断されたバックエンドハンドオフを再開する | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) は、中断されたアクティベーションを読み取り専用で検査します。マネージド macOS ユーザーインストールでは、アンロードされたスーパービジョンを検証し、復元されたソースの終了後に [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement) をサポートします。 |
| [Titan](../titan/application/shutdown.md#appstop-options) でグレースフルシャットダウンに上限を設ける | 直接呼び出しの `app.stop({ timeout })` は、ドレイン、フック、シャットダウンタスク、破棄、Netron の停止、およびクリーンアップハンドラー全体で単一の単調増加期限を共有します。 |
| UI のフォーカスとスクロールの挙動を予測可能に保つ | [Prism の `MobileSidenav`](../frontend/prism/layouts.md#behaviour) は、デスクトップ表示に切り替わるとドロワーを閉じ、フォーカストラップとスクロールロックを解除します。[Knowledge graph](../frontend/prism/components.md#knowledgegraph) は、展開されたダイアログにタイトルからラベルを設定し、閉じた際にフォーカスを展開ボタンへ戻します。[Lumen タブ](../lumen/architecture.md#static-html-and-selective-react-activation)は、ハイドレーション中もフォーカスされたパネルをアクティブに保ち、ポインター押下中のパネル折りたたみを遅延させます。 |

## 0.4.39 でリリースされた内容 {#release-0-4-39}

| タスク | 確認内容 |
| --- | --- |
| [Titan イベントバッチ](../titan/modules/events.mdx#transactions)をコミットする | コミットは各確認応答を待機し、失敗時に停止するようになりました。各バッチは 1 回だけ使用し、それ以前の影響を調整してください。 |
| 未保存の作業を開いたまま維持する | [Prism の更新通知](../frontend/prism/components.md#update-notices)は、新しいビルドとリソースの読み込み失敗を区別します。[Console](../omnitron/console.md#publishing-console-updates) はエディターを保持したままリロードを提供します。 |
| 再起動を診断する | レディネスを確認する際は[起動世代](../omnitron/console.md#which-launch)を使用してください。ログ履歴は再起動をまたぐ場合があります。アクセス拒否により影響を受けるスナップショットがクリアされます。 |
| 初回ペイントを改善する | [Lumen レイアウト](../lumen/this-site.md#client-asset-url)はフィンガープリント付きフォントをプリロードし、同一の CSS URL を共有できます。Prism はアクティベーション前にサイドバー内のアクティブページを配置します。 |
| 新しいブランチをレビューする | 単一の更新に対して[両方のソースリビジョンをピン留め](../omnitron/releases.md#published-source)します。登録済みのチェックアウトはそのまま維持されます。 |
| 以前のインフラストラクチャ証跡を検証する | [マウントチェック](../omnitron/backend-handoff.md#historical-mounts)では、同じ Docker 観測結果を使用して完全な履歴レシートを検証できます。ネイティブ配信はアーカイブの検証と展開の両方に時間予算を割り当てます。 |

## 0.4.38 でリリースされた内容 {#release-0-4-38}

| タスク | 変更点 |
| --- | --- |
| パッケージをインストールする | ワークステーションおよび CI は[ログインなしでパッケージをダウンロード](../getting-started/package-registry.md)できるようになりました。公開には引き続きマネージドパブリッシャーが必要です。 |
| ローカルイベント配信を確認する | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) により、プロデューサーはアウトボックス項目を配信済みとしてマークする前に即時リスナーを待機できます。コンシューマーは引き続き重複を処理する必要があります。 |
| ゲートウェイを更新する | レビュー済みの[ゲートウェイ変更](../omnitron/releases.md#prepare-gateway)により、互換性のあるホスト上に既存の OpenResty Lua モジュールを 1 つステージングできます。レビューには稼働中のワーカー、両方のツリー、および復帰リリースが含まれます。 |
| 失敗した起動を評価する | 保持されたデプロイパスは最新の HTTP プローブ結果をチェックします。同じキャッシュ済み障害を複数回検出しても、ロールバックは承認されません。 |
| 公開を復旧する | GitHub リリースのみが欠落している場合は、修復する前に[元のリリースワークスペースを検証](./contributing.md#browser-approval-for-a-package-batch)してください。 |

## タスク別の最近の変更 {#recent-changes}

- **0.4.37** では、Xec スタック更新においてインフラストラクチャの保持がデフォルトになりました。既存のダイレクトゲートウェイは、切り替え前に新しい静的アセットをステージングできます。まず[リリースアドミッション](../omnitron/releases.md)を確認してください。
- **0.4.35–0.4.36** では、レビュー済みのレジストリ SDK 移行と、アプリケーションを稼働させたままのロールバックスナップショットの準備を追加しました。
- **0.4.32** では、Lumen にキーボード操作可能なソースコピーを追加しました。Netron React には、マウント済みビューに対するクエリ削除とキャッシュクリアを追加しました。

## 0.4.17 でリリースされた内容 {#release-0-4-17}

| 領域 | 変更点 |
| --- | --- |
| アクセス復旧 | インストールオーナーはパスキーを登録し、使い捨てコードをオフラインで保管できます。ペアリングされたアプリケーションはその後、オーナーのパスワードを置き換え、以前のセッションを取り消すことができます。[オーナー復旧](../omnitron/auth-rbac.md#installation-owner-recovery) |
| プロジェクト SDK | リリースでは、アプリケーションとともにコミットされた SDK アーカイブを必須とすることができます。ローカル開発の後は、`omnitron sdk vendored` でそのディストリビューションを復元し、`omnitron sdk status` でインストール済みファイルを検証してください。[SDK の選択](../omnitron/releases.md) |
| オブジェクトストレージ | S3 コピーは、Unicode、スペース、およびリテラルのパーセントエスケープを含むキーを保持します。[ストレージ操作](../titan/modules/storage.md#operations) |

## 0.4.16 でリリースされた内容 {#release-0-4-16}

| 領域 | 変更点 |
| --- | --- |
| リモートデプロイ | 接続が切断された場合、コントローラーは受信側ノードの起動結果とチェック済みファイルを使用してリトライできます。部分的な起動では、すでにオンラインになっているアプリケーションが報告されます。[デプロイの復旧](../omnitron/releases.md) |
| ドキュメント | Lumen は HTML、Markdown、PDF 全体でテーブルヘッダーと列の配置を保持します。コードコメントは両方のテーマで読みやすさが維持されます。パンくずリストは、最初にレンダリングされるページからアクティブなテーマに従います。[Lumen](../lumen/architecture.md) |
| React アプリケーション | Prism は、プロバイダーリストが再構築されても子コンポーネントの状態を保持します。Netron はデフォルトのメモリセッションをクライアントごとに分離し、React クライアントおよび認証プロバイダーで明示的なブラウザーストレージを尊重します。[React 向け Netron](../frontend/netron/multi-backend.md) |
| 通知 | 起動中に Rotif を閉じると、待機中のパブリッシャーが解放されます。マルチプロセスサブスクリプションは完全なチャネルパターンを保持します。[Titan 通知](../titan/modules/notifications.mdx) |

## 0.4.15 でリリースされた内容 {#release-0-4-15}

| 目的 | 開始ガイド |
| --- | --- |
| 1 つのプロジェクトで複数のエージェントと作業する | ルームを作成し、リードを選択してローカルアダプターを接続します。メンバーはメモを共有し、タスクを引き受けることができます。[Agent Studio](../omnitron/studio.md#team-room) |
| 操作を自動化する | フローを描画し、サンプルイベントをプレビューして、有効化前に次のリビジョンをレビューします。別の登録済みコントローラーは、独自のレビュー用に非アクティブな下書きを受信できます。[イベントフロー](../omnitron/flows.md) |
| ノードがストレージアラートを発生させた理由を調べる | Console で報告元の Linux ノードの RAID および NVMe 観測データを確認します。[ホストストレージの健全性](../omnitron/diagnostics.md#host-storage-health) |
| ドキュメントサイトを構築する | Lumen は並列レンダリング中にページ間で処理を譲り、レンダラーを読み込むことなく公開済みの世代を配信できます。[大規模コーパスのレンダリング](../lumen/architecture.md#rendering-a-large-corpus) |

このリリースには、コントローラーの更新、リリース保持、Netron React、および Prism も含まれています。完全な一覧および以前のリリースについては、[リポジトリの changelog](https://github.com/omnitron-dev/omni/blob/v0.4.47/CHANGELOG.md) をご覧ください。

## インストールとソースの対応付け {#versioning-policy}

1. `npm ls @omnitron-dev/titan` を実行してインストール済みパッケージを確認するか、アプリケーションで使用しているパッケージに置き換えて確認します。
2. 対応する Git タグを開きます。マニフェストには、サポートされているランタイムとピア依存関係の範囲が宣言されています。
3. **main** として記載されている変更については、依存する前に記載のコミットを確認してください。**Design proposal** は、まだ実装作業が残っている仕様を示します。

### パッケージバージョンの整合方法 {#per-package-versioning}

Xec のリリースワークフローは、リリースの準備時に作成された **Unreleased** ノートをバージョン付きセクションへ昇格させます。このリポジトリでは、公開されるパッケージセット全体に対して単一のリリースバージョンを使用します。Xec や Kysera などの独立したプロジェクトには、それぞれ独自のリリース履歴があります。[リリースプロセス](./contributing.md#release-process)

### 1.0 未満の互換性 {#pre-10-exception}

1.0 未満のマイナーリリースでは、パブリックコントラクトが変更される場合があります。個別にデプロイされたサービスをアップグレードする際は、クライアントとサーバーを合わせて確認してください。

## アップグレードの計画 {#upgrade-guides}

該当バージョン間の変更履歴エントリを確認し、依存関係グラフを固定したうえで、プロジェクトで使用している処理パスを検証してください。ランタイムの更新には、互換性のあるアプリケーションビルドとテスト済みの復旧手順も必要です。[互換性](../reference/compatibility.md) · [ランタイムの更新](../omnitron/cli.md#local-runtime-updates)

### 破壊的変更の特定 {#breaking-change-communication}

アプリケーションで使用している処理パスについて、2 つのタグ間の変更履歴、公開宣言、および移行ノートを比較してください。[移行ガイド](../titan/migrations/index.md)では具体的な移行手順を説明し、提案中の設計について明示しています。

### サポート状況の確認 {#support-windows}

ランタイム要件については、[互換性](../reference/compatibility.md)を参照してください。脆弱性報告の対象となるサポート済みリリースラインについては、[セキュリティポリシー](./security.md#supported-versions)で定義されています。

## リリースのフォロー {#subscribe-to-releases}

### 公開日 {#release-cadence}

リリースの日付確認には Git タグを使用してください。[パッケージレジストリ](../getting-started/package-registry.md)には、移行されたアーカイブのインポート時刻が記録されています。リリースを比較する際は、正確なパッケージバージョンと整合性を確認してください。

GitHub では[リリースアーカイブ](https://github.com/omnitron-dev/omni/releases)と [Atom フィード](https://github.com/omnitron-dev/omni/releases.atom)が提供されています。パッケージを個別に確認するには、`npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/` を実行してください。

### 関連リファレンス {#see-also}

[パッケージインデックス](../reference/packages.md)から役割別にパッケージを探すか、[API インデックス](../reference/api-index.mdx)で公開シンボルを確認してください。
