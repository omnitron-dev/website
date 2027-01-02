---
sidebar_position: 3
id: "ja/community/changelog"
slug: "/ja/docs/community/changelog"
title: "リリースノート"
description: "Omnitron でリリースされた内容、対応するソースコードの場所、およびアップグレードの計画方法について説明します。"
locale: "ja"
canonicalId: "community/changelog"
canonicalSha256: "62ce4ac855c01b6b"
---

# リリースノート {#release-notes}

[API インデックス](../reference/api-index.mdx)では、[Omnitron 0.4.48](https://github.com/omnitron-dev/omni/tree/v0.4.48) に含まれる 35 個のパッケージを網羅しています。
このページでは、セットアップ、アプリケーションコード、および運用に影響する変更点を取り上げます。
すべてのリリースについては、[完全な変更履歴](https://github.com/omnitron-dev/omni/blob/v0.4.48/CHANGELOG.md)をご参照ください。

## 0.4.48 でのリリース内容 {#where-to-find-release-notes}

| 領域 | 確認事項 |
| --- | --- |
| 信頼済みストレージエグゼキューターのバインド、証跡付きジャーナル、およびプリフライトジョブカバレッジ | 新しい [`@omnitron-dev/omnitron/storage-bootstrap`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations)（`startStorageBootstrap`、`StorageBootstrapOptions`、`StorageExecutor`）は、専用のインストール済み Titan ワーカーに 1 つの信頼済みエグゼキューターをアタッチし、シャットダウン前にアタッチメントを確定します。また、[`afterCreate(app, RootModule?)`](../omnitron/configuration.md#lifecycle-hooks) はロードされた正確なルートコンストラクターを渡します。[`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#trusted-storage-jobs) は、`StorageApproval.evidence`（`storage-job/2`）、読み取り専用の `TrustedJournal.readObligation` / `readClaim`（`StorageObligation`）、および `declineReady` までの容量拒否をまたいだ準備完了予約の保持を追加します。[`omnitron doctor --storage-job <file>`](../omnitron/cli.md#omnitron-doctor) は領域を予約せずにカバレッジを確認し（`infra.storage-job`）、[`S3Adapter.scanPrefix`](../titan/modules/storage.md#bounded-prefix-inventory) はクォータ確定前に 200 以外のステータスまたは下限指定（`StartAfter`/`Delimiter`）のある S3 リストページを拒否します。 |
| オプトインの JSON-RPC ヘルスプローブとネイティブプローブ受け入れの強化 | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#bounded-jsonrpc-probes) にオプトインの `resultProfile: 'strict-v1'`（70% curl / 80% `timeout --signal=KILL` のプロセスグループ全体のウォッチドッグ、および重複するトップレベルエンベロープフィールドと `> 64` のネスト深度を拒否するストリーミング `jq --stream`）が追加されました。また、コールドスタート時のインフラストラクチャプレビューで `'probe-pending'` と `'probe-unverified'` が区別されるようになり、変更のないライブ割り当てが起動後の観測期限内に確定できるようになりました。 |
| 受け入れ確定後の古いアーカイブ、重複アップロード、およびローカルキャッシュの廃止 | コントローラーのデフォルトのプライベートストアにおける確定済みデプロイは、[参照されていない古いアプリケーションアーカイブを自動的に廃止](../omnitron/releases.md#retain-recoverable-artifacts)します（ロールバック、`statics/`、マニフェスト、および準備ログを保持しつつ、2 回の確定済み置き換えの後にのみ消費済みグラントを解放します）。また、繰り返されるリモート準備では余分な UUID ディレクトリを作成せずに検証済みパスを再利用し、[`xec update local-sync` / `local-auto`](../omnitron/cli.md#local-runtime-updates) は受け入れ後のクリーンアップをデタッチされたワーカー（`runtime/accepted-cleanup.json`）に引き渡して途切れのないオーナーハンドオフチェーン全体でローカルロール参照を解放します。さらに、Linux の受け入れでは、検証済みの重複する受信トレイ／レシーバーのアップロードと単一の無効な `.install-*` コピーのみを廃止します。 |
| Linux システム／ユーザーペアの登録、シーリング、ディスク使用量、および範囲ダウンロードの完了 | `OmnitronNodes`（56 メソッド）に、`inspectUserEnrollment`、`completeSystemReceiver`、および `sealSystemPreparation` が追加され、あわせて [`fleet rollout user-enrollment \| receiver-completion \| system-seal`](../omnitron/cluster.md#linux-system-delivery)、`service user-enrollment \| receiver-completion \| receiver-retention`、`backend select --check --check-return`、`RuntimeCopyRefused`、`xec host-usage`、`xec update seal-deploy`、`xec update supersede-deploy --relocation-evidence`（`releaseTrees` / `acceptedUnits`）、および GitHub リリースダウンロード（`xec release --receive`）向けの[境界付き範囲リカバリ](../omnitron/release-readiness.md#final-npm-qualification)が追加されました。SDK インスペクションでは動的なワーカー借用により最大 3 つのルートをオーバーラップ実行でき、ローカル依存関係の再利用は `pnpm exec` チェックアウト、単一の追加サブパスエクスポート、および APFS ストアの書き込み順序にまで拡張されます。 |
| Prism のテーブル、ダイアログ、フィルター、およびスクロール可能なタブ全体でのキーボードフォーカスの維持 | [Prism `<AdminDataTable>`](../frontend/prism/components.md#admindatatable) は展開された詳細行（`data-keyed`）内のキー付きフォーカスを維持し、ページの読み込みや空の後続ページをまたいでキーボードページネーションのフォーカスを復元し、割り込み読み取り時に開いているページサイズメニューを閉じ、グループキーにプレフィックス（`group:`）を付与します。[`<ConfirmDialog>`](../frontend/prism/components.md#confirmdialog) はビジー中にフォーカスを `[role="dialog"]` に退避させて Enter キー長押しのリピートを無視し、`<TableViewport>` はネストされた `combobox`/`option` コントロールとキー長押しのリピートをスキップします。`<FilterToolbar>` はデバウンスされた検索編集を `searchKey` にバインドし、スクロール可能な `<Tabs>` は内側のフォーカスアウトラインが切り取られないように保持します（`outlineOffset: -4`）。 |

## 0.4.47 でのリリース内容 {#release-0-4-47}

| 領域 | 確認事項 |
| --- | --- |
| 未請求ストレージジョブの取り下げ、証明済みコミットの復旧、およびハンドオフのフェンシング | `@omnitron-dev/omnitron/storage-batch` の [`TrustedJournal`](../omnitron/infrastructure.md#trusted-storage-jobs) に、`declineReady`（未請求の `'ready'` ジョブをアトミックに `'withdrawn'` へ遷移させ、`declined-ready` の確定を確認します）と `recoverCommitted`（厳密に新しい実行グラントのもとで予期しないフェンス済みオーナー喪失が発生した後の単一試行確定）が追加されました。`runStorageBatch` / `bindStorageJob` は実行前に `storageStatus` を通じて永続化された `jobVersion`、`withdrawalDigest`、および `outstandingTopology` を検証し、デーモンはハンドオフまたは再起動の前に未確定のストレージ保留をドレイン（`StorageAdmission.assertDrained()`）します。 |
| 境界付き S3 プレフィックススキャン、単一試行バージョン削除、およびルート検証の追加 | [`@omnitron-dev/titan-storage`](../titan/modules/storage.md) に、[`S3Adapter#scanPrefix`](../titan/modules/storage.md#bounded-prefix-inventory)（不完全なページや順序エラーで失敗する、境界付き・非キャッシュの `ListObjectsV2` インベントリ）、[`S3Adapter#deleteVersionOnce`](../titan/modules/storage.md#single-attempt-version-deletion)（未確認の削除で `S3DeleteVersionOutcomeUnknownError` を送出し、キーのみの削除には決してフォールバックしません）、および単一試行の `PUT`、`HEAD`、`GET` における固定済み宛先のキー／メソッド／パス／ホストの厳格なチェックが追加されました。 |
| 1 つの Fleet レビュー下での Linux ユーザーマネージャーサービスのステージングと移管 | [`omnitron service` / `omnitron fleet rollout`](../omnitron/cli.md#fleet-operations) に `user-operator`、`user-pair-prepare`、`user-pair-import`、および `user-pair` 操作が追加されました（`OmnitronNodes` 管理 RPC と `stack maintenance --user-hold` によって支えられています）。また、[`xec host-operator --user-pair` と `xec update deploy`](../omnitron/cluster.md) は 1 つのデプロイレビュー（`verifyManagedBoot`）のもとで `kind: 'user'` バックエンドのステージングと常駐ユーザーマネージャーのハンドオフを調整し、独立して受け入れられたインストールを照合するための `fleet rollout system-transition observe-external` と `xec update supersede-deploy` も追加されました。 |
| 検証済みローカルランタイム、インクリメンタルビルド、および共有 SDK アーカイブの再利用 | コントローラーのみの変更では無関係な Turbo ビルドキーがそのまま維持され（`OMNITRON_DEV_BUILD_ENV` で追加のビルド環境変数を許可リストに登録できます）、`xec update local-auto` は検証済みの `--dry-run` プランを再利用します。`copyRuntimeTree` は独立したパッケージのコピーをオーバーラップ実行して Node 22 バイナリを保持し、[SDK リカバリイメージ](../omnitron/releases.md#local-sdk-development-and-registry-deployments)は `>= 8 MiB` の `node_modules` をリーダー間で共有アーカイブ検証付きのインデックス付き format-1 アーカイブとしてストリーミングし、GitHub ネイティブビルドは境界付きの範囲でダウンロードします（`xec update fetch --baseline-catalog`）。 |
| Prism のフォーカス／ページネーション／確認ガードと Console ロールアウト照合の強化 | [Prism](../frontend/prism/components.md) は `Select`/`TextField` および `Field.Select` をラップして再マウントなしに素早い再オープン時のメニューフォーカスをリセットし、`AdminDataTable` の更新をまたいでキー付き行のフォーカスを維持し、固定時にはページサイズセレクターを非表示にし（`usePageSizeOptions`）、重複する送信／キャンセルに対して `ConfirmDialog` を同期的にガードします。[Console](../omnitron/console.md) は重複するデプロイ／ロールアウトをブロックするためにタブごとの送信マーカーを記録し、開始コマンドを再送信せずに未確認の起動をポーリングし、`preflightSelectionRevision` を報告し、読み込み失敗時にも以前の Pipelines ページに到達可能な状態を保ちます。 |

## 0.4.46 でのリリース内容 {#release-0-4-46}

| 領域 | 確認事項 |
| --- | --- |
| 境界付きストレージ承認の永続化と中断されたジョブの照合 | `@omnitron-dev/omnitron/storage-batch` の [`openStorageJournal` および `bindStorageJob`](../omnitron/infrastructure.md#trusted-storage-jobs) により、信頼済みスケジューラーは HMAC シールされた境界付き承認（デフォルト `1024` エントリ、`25.75 MiB` クォータ、`StorageJournalFullError`）を永続化し、`observedSettlement: true` と書き込み後の新しい確定処理（`settleStorage({ ticket, outcome, snapshot })`）で共有容量を予約し、確定前に現在のオーナーを検証し、最終レシート読み取り時にアクセス権が失効しても確定資格を保持し、ビジネス ID によって中断された作業を復旧（`reconcile`）できます。これにはプライベートの `0700` POSIX ディレクトリと `node:sqlite` 防御モードが必要です（テスト済みベースライン: Node.js `24.13.0`、[互換性](../reference/compatibility.md)）。 |
| メトリクス取り込み時の仮想ホスト予約の保護と Prometheus スクレイプの上限設定 | [`ControllerMetricsStorage`](../omnitron/observability.md#virtual-host-reserve-protection) は `vm` と `backing` のストレージルートを確認して PostgreSQL メトリクス書き込みトランザクションを開始する前に未確定の予約を差し引き（保持処理の実行中も追加で `1/16` の予約を維持します）、`3×`/`2×` ヒステリシスでアーカイブ周期を調整し（高負荷時は `60 s`、十分な余裕がある同時 `/metrics` スクレイプ時は `5 s`）、[`metricsStorageReading`](../omnitron/observability.md#metric-persistence-and-confirmation) で警告なしに `sampledOut` を明確に報告し、`getLatest()` / `getSnapshot()` からエクスポーターのスクレイプゲージを除外します。[`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx#buffered-collection-and-diagnostics) には、`IMetricsStorage.archiveObservation?`、`MetricsStorageStatus.sampledOut?`、`flushInterval` までの境界付き自動フラッシュ再試行バックオフ、および `SqlMetricsStorage.liveObservations()` / `acceptsSnapshotMetric()` が追加されました。 |
| `titan-storage` における S3 宛先の固定と明確な書き込み／削除レシートの強制 | [`@omnitron-dev/titan-storage`](../titan/modules/storage.md#pinning-an-s3-destination) に `S3Destination`、`S3Adapter.createVerified`、および `assertDestination` が追加され、すべてのリクエストおよび再試行の前にバケット、明示的な HTTP/HTTPS オリジン、リージョン、およびアドレッシングモードを固定できるようになりました。また、[`PutOptions.singleAttempt`](../titan/modules/storage.md#single-attempt-s3-uploads)（送信後の曖昧な失敗時に `S3PutOutcomeUnknownError`、ETag の欠落または空白時に `S3PutAcknowledgementError`）が追加され、[`S3Adapter.deleteMany`](../titan/modules/storage.md#bulk-deletion-receipts) でバッチごとの厳格な 1 対 1 キー照合が強制されます。 |
| Prism `AdminDataTable` における初回読み取り、更新、および空ページの分離 | [`<AdminDataTable>`](../frontend/prism/components.md#admindatatable) にオプトインの `refreshing`、`loadingLabel`、`refreshingLabel`、`paginationLabels.emptyPage`、および `paginationLabels.previousPage` が追加されました。早すぎる合計値の表示を抑えて保留中のページを中立に保ち、更新中は `inert` とキャプチャフェーズのポータルブロックによって確定済みの行を読み取り専用に維持し（`Tab`/`Escape` は保持）、クエリやスコープの変更時には呼び出し側で行をクリアして `loading` へ切り替えることを要求し、空の後続ページでも後方への `Previous page` ナビゲーションを維持します。 |
| SHA-1/SHA-256 コンシューマーコミットの検証と初回移行時の Prism ロールバックパッチの保持 | [SDK 移行と `sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) では、フレームワークのコミットを SHA-1 に保ちつつ、SHA-1（40 桁の 16 進数）と SHA-256（64 桁の 16 進数）の両方で完全なコンシューマー Git オブジェクト ID を検証します。事前の SDK レシートがない最初のスコープ付きレジストリ移行では、ロールバック用に 1 つの正確なコミット済み `@omnitron-dev/prism` パッチを保持でき（`@omnitron-dev/omnitron/source-layout` の `plan.before.rollbackPatch` および [`previousPrismLayout`](../omnitron/releases.md#validate-linked-source-checkouts)）、整合性のみのロックファイルパッケージエントリも明示的にモデル化されます。 |

## 0.4.45 の変更内容 {#release-0-4-45}

| 領域 | 確認ポイント |
| --- | --- |
| ローカルストレージのアドミッション制御、ネイティブプローブ、Docker リカバリの強化 | [`omnitron storage roots`](../omnitron/cli.md#omnitron-doctor) および [`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) / [`/runtime-space`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) が永続的なコントローラー予約を用いて並列なディスクおよび MinIO の増加を制御します。[`omnitron doctor --volumes-only` / `--compare-volumes`](../omnitron/cli.md#omnitron-doctor) でマウントされたボリュームをオンデマンドで検査でき、ネイティブ Docker プローブ（`probe-unverified`）と Console の **Check space** / **Not ready** により新規コンテナのヘルスチェックを検証します。また、ローカル Docker の exit-255 リカバリおよび [`stack revalidate --checkout-restart`](../omnitron/cli.md#stack-management) によってチェックアウトゲートウェイを復旧します。 |
| クラスター容量ポリシー、Fleet 配置ホールド、Console ワークフローの強化を追加 | [`IStackConfig.capacity`](../omnitron/configuration.md#istackconfig) および [`omnitron topology capacity`](../omnitron/topology.md#cli-parity) がレプリカ予算を算出し、予備容量を超える前にローリングアップデートを一時停止します。[`omnitron fleet list \| drain \| resume \| release-offline`](../omnitron/cluster.md#operations) により、厳密なエンドポイント単位での配置ホールドを管理できます（`OmnitronFleet`: 9 メソッド）。[Console](../omnitron/console.md) には折りたたみ可能な **By project** ダッシュボードグループ、Settings および Backups でのブックマーク可能な `?tab=` リンク、共有メトリクス履歴リーダー、**Replica capacity**、**Remove registration**、レビューダイジェスト付きのスコープ指定 **Releases → Prune**、および会話ごとの Studio ドラフト分離が追加されました。 |
| 無人デプロイ、直接 Linux アップグレード、SDK 再アテステーションの統合 | [`xec update deploy`](../community/contributing.md#managed-controller-updates) および `xec update host-auto` が、直接的なコールド A→C Linux システム置換（systemd 249 および `service system-preview` と `fleet rollout system-preview` 経由の `observe-prepare`/`observe` リカバリを含む）を調整します。[`omnitron sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) および `sdk status --explain` により、APFS-UUID レシート上で保持起動と `staticCheckoutFiles` の編集を確認できます。[`omnitron infra migrate --release --ledger`](../omnitron/migrations.md#preview-and-diagnosis) が準備済みのローカルリリースマイグレーションを検証し、`--add-application` / `--return-expansion` によって可逆的な単一アプリケーション拡張が可能になります。 |
| Titan のフェイルオーバー、デッドライン、ストリーム、メトリクス、ストレージ、PM の厳格化 | [`MultiBackendClient`](../titan/netron/multi-backend.md#failover) はデフォルトで試行回数を 1 回とし、フェイルオーバーには呼び出しごとの `hints.idempotent: true` を必須とするようになり、`setBackendDraining`、`hints.signal`、`getBackendCallFailure` を追加しました。HTTP トランスポートは `AbortSignal` を用いて `min(requestTimeout, hints.timeout)` のデッドラインを強制し、[`@omnitron-dev/titan-auth/preset/service-token`](../titan/modules/auth.mdx#server-to-server-http-reads) はメソッドスコープの ES256 読み取りトークンを追加します。また、[`PreparedWork`](../titan/application/shutdown.md) が `activation: 'after-ready'` をゲートし、[`checkResponseCompatibility`](../titan/validation/contracts.md) がロールアウト順序を検証します。[`titan-metrics`](../titan/modules/metrics.mdx) は上限付きの `maxSeries`（`getSeriesStatus()`）、`METRICS_POSTGRES_SCHEMA_V2`、プリバッファのラベル予算、および強化された `MetricsRpcService` 権限付与を追加しました。[`titan-storage`](../titan/modules/storage.md) は `S3Adapter.exists()` のエラー伝播を修正し、`AbortSignal` と `getReadMetrics()` を追加しました。[`titan-pm`](../titan/modules/pm.mdx) は `heartbeat.maxMissed` と未確認スポーンのハンドオフを実装し、[`titan-notifications`](../titan/modules/notifications.mdx) は `NotificationWorkerService.onDestroy()` を追加し、[`titan-discovery`](../titan/modules/discovery.mdx) は破棄時にモジュール所有のスタンドアロン Redis をクローズします。 |
| Netron サブスクリプションと読み取りリビジョンの確認機能、および Prism/Lumen の堅牢化 | [`netron-react`](../frontend/netron/react.md) は `QueryRead`（`lastReadRevision`、`isReadConfirmed`）、`queryFn` なしのパッシブな無効化 `useQuery` オブザーバー、および確認済みネイティブ WebSocket `useSubscription`（`status`、`generation`、`gap`、`onGap`、`backend`）を追加しました。[`netron-browser`](../frontend/netron/transports.md) は名前付きバックエンドのドレイン、`HttpRefusalError`、位置ベースの `WebSocketPeer` フレーミング、および堅牢化されたマルチタブリーダー選出（`pagehide`/`freeze` ハンドオフ、ハートビート、`fallback: 'single-tab'`）を追加しました。[`prism`](../frontend/prism/index.md) はデフォルトの HTTP リトライを安全なメソッド（`GET`/`HEAD`/`OPTIONS`）のみに制限し、読み取れない JSON レスポンスを拒否するとともに、`/blocks` から `EmptyConfig`/`DashboardBlockLabels` を再エクスポートし、`/components/field/upload`、`/components/image`（`ImageAction`）、`PrismProvider.muiLocale`、`createPrismThemeWithLocale`、`Table.rowGroup`、レスポンシブな `Tabs.compactBelow`、`ConfirmDialog.mobileSheet`、`Markdown.math`、`placeMapLabels`、および `SettingsDrawer.labels` を追加しました。[`lumen-ui`](../lumen/this-site.md) は検索アンカーを検証し、未翻訳の章を検出して表示します（`resolveSearchSelection`）。 |

## 0.4.44 の変更内容 {#release-0-4-44}

- **0.4.44** では、上限付きローカルストレージバッチ予約（`storage-batch`、`runtime-space`）、`omnitron storage roots`、`omnitron fleet list/drain/resume/release-offline`、`omnitron topology capacity`、`omnitron sdk reattest`、`xec update deploy` / `host-auto` / `local-cleanup --installed`、`activation: 'after-ready'`（`PreparedWork`）、`checkResponseCompatibility`、`@omnitron-dev/titan-auth/preset/service-token`、安全なメソッドのみに限定された Prism HTTP リトライ、確認済みネイティブ WebSocket サブスクリプション、および `QueryRead` リビジョンを導入しました。**0.4.45** では、直接的な Linux A→C デプロイパス、準備済みローカルリリースマイグレーション（`infra migrate --release --ledger`）、macOS APFS ボリューム UUID SDK レシート、Console の **By project** グルーピングおよび **Check space** / **Not ready** 診断を完了し、ワークスペースの固定バージョンを pnpm `12.31.0`、Xec `^0.13.11`、Kysera `0.10.8` へアップグレードしました。

## 0.4.43 の変更内容 {#release-0-4-43}

| 領域 | 確認ポイント |
| --- | --- |
| Docker JSON-RPC ヘルスチェックとプローブ認証情報の堅牢化 | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#health-checks-per-service) にオプトインの `boundedProbe`、`requireResult`、`probeNetrcFile`、`probeNetrcAuth`（`'basic' \| 'digest'`）が追加され、[`omnitron secret sync-probe-netrc`](../omnitron/cli.md#secrets-encrypted-at-rest) と連携します。[`IStackInfraStatus`](../omnitron/infrastructure.md#container-state) は現在のコンテナインスタンスに絞り込まれた `startedAt` および `healthCheck`（`{ completedAt, exitCode }`）を報告します。 |
| リリースゲートの上限設定、SDK リテンションの並列化、レジストリベースラインの追跡 | [`omnitron.release.gateTimeoutMinutes`](../omnitron/releases.md#qualify-a-separate-working-copy) により、Git にピン留めされ各ゲート前に再確認されるゲートごとのデッドライン（`1..1440` 分、デフォルト `120` 分）を設定します。SDK リテンションは 2 秒間隔の進捗出力付きでコピーとハッシュ化を並列実行し、[`sdk status --stack`](../omnitron/cli.md#development-sdk) は承認された `local-sync` 更新（`registrySdk`）のチェーンを検証し、[バックエンドハンドオフ](../omnitron/backend-handoff.md#replace-the-backend)は候補とロールバックの両方のアーティファクトに加えて guardian の `prepareBinding` チェックポイントを検証します。 |
| Lumen MCP ツールの統合および古いハイライト／スキャンのキャンセル | [`registerLumenMcp`](../lumen/overview.md#local-mcp-access) はツールあたり 128 要素の上限とアトミックな競合ロールバックを備えて、Lumen のツールとリソースをアプリケーション所有の `McpServer` に接続します。[`highlightCode`](../lumen/authoring.md#programmatic-ast-and-ui) は `{ signal }` を受け付け、`CodeBlock` は置き換えられたハイライトを中断して未スタイル部分を折りたたみ、`DocumentCode` はインクリメンタルに更新し、[`LiveEditService.getLiveReviewOverview`](../titan/modules/lumen.mdx#durable-live-editing) はキャンセルされた SQL スキャンをページ境界で中断します。 |
| Titan のキャッシュ、ヘルス、データベース、スケジューラ、イベント保証の厳格化 | [`HealthService`](../titan/modules/health.mdx#ttl-caching) は世代ごとに並列なキャッシュ済みチェックを統合し、放棄された DB/Redis ドライバープローブを封じ込めます。[`withTransactionRetry`](../titan/modules/database.mdx#transaction-context) はネストされた／外部のトランザクションをフェンスし、PostgreSQL のファイナライズリトライを直接的な `40001`/`40P01` のみに制限します。[`titan-scheduler`](../titan/modules/scheduler.mdx#ischedulermoduleoptions) は `context.preventRetry()`、`observerTimeout`、および `maxPendingObservers` を追加しました。[`MultiTierCache`](../titan/modules/cache.mdx#multi-tier-api--imultitiercachet-extends-icachet) は `getL2TagStats()`、50,000 タグペアでの L1 のみへのオーバーフロー書き込み、`IL2CacheAdapter.expiresAt`、絶対デッドライン付きの直列化されたライトバック、およびデコレーターフェンシングを追加しました。[`titan-events`](../titan/modules/events.mdx#acknowledged-delivery) は `before` インターセプター後に確認応答済みリスナーをスナップショットし、一致する `@omnitron-dev/eventemitter` バージョンを検証します。 |
| 機密性の高いブラウザ読み取りの分離と Netron トランスポートの堅牢化 | [`useSensitiveQuery`](../frontend/netron/react.md#usesensitivequery)（および `@omnitron-dev/prism/netron` の `useNetronSensitiveQuery`）は、`pagehide`、非表示タブ、またはオプションのウィンドウフォーカス喪失時にプライベートデータを同期的にクリアし、SSR デハイドレーションの対象外とします。デフォルトの [`RetryManager`](../frontend/netron/errors.md#retry-classification) は HTTP `429` に対して `idempotent: true` を必須とするようになり、HTTP 認証リトライには `preRpc401` または `idempotent: true` が必要になりました。また、[`parseRetryAfterMs` / `retryDelayFloorMs`](../reference/protocol.md#omnitron-devnetron-protocol) が `Retry-After` の下限を強制し、[`@omnitron-dev/netron-browser/client/{backend,multi-backend}`](../frontend/netron/multi-backend.md#backend-pool-no-react) は設定されたトランスポートのみを遅延ロードします。 |
| Prism ルートバンドルの軽量化とアクセシビリティの向上 | Prism は固定 LTR の [`@omnitron-dev/prism/core/ltr`](../frontend/prism/theme.md#fixed-ltr-provider)、サーバー非依存の [`/update-monitor`](../frontend/prism/components.md#update-notices) および [`/utils/format-crypto`](../frontend/prism/components.md#additional-exported-components)、[`/components/markdown-view`](../frontend/prism/components.md#contentrenderer)、[`/components/tiptap-renderer`](../frontend/prism/components.md#editor--tiptaprenderer)、[`/components/editor/plain`](../frontend/prism/components.md#editor--tiptaprenderer)、[`/components/emoji`](../frontend/prism/components.md#content) を含む 9 つの対象サブパスを追加し、[`ComparisonScale`](../frontend/prism/components.md#table) と [`iconFocusRingProps`](../frontend/prism/theme.md#mixins) を追加するとともに、MapLibre、PMTiles、`DateRangePicker` フィールドをオンデマンドで遅延ロードします。 |

## 0.4.42 の変更内容 {#release-0-4-42}

- Lumen は共有コンポーネントがキャッシュを初期化する前にサーバーレンダリングされたスタイルを適用します。インタラクティブな例は引き続きオンデマンドで読み込まれます。
- Netron React と Prism は明示的なアクセススコープ内で並列な読み取りを共有できます。Titan はアドミッションカウンターを報告し、リトライウィンドウを監視します。
- 管理者は CLI または Console でメトリクスと運用ログを個別にリセットできます。[`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- アプリケーションを起動せずに、コールドスタート後のローカルゲートウェイの変更を確認できます。[`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## 0.4.41 のリリース内容 {#release-0-4-41}

| タスク | 確認ポイント |
| --- | --- |
| 独立したデータ所有者を用いた追加型 PostgreSQL マイグレーションをリハーサルする | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) と `OmnitronProject`（`planPreservedMigration`、`preservedMigrationEnrollment`、`reviewPreservedMigration`、`applyPreservedMigration`、`preservedMigrationStatus`、`receivePreservedMigration`）により、書き込みフェンシング、月次パーティションチェック、および永続的なリカバリレシートを使用して、専用の PostgreSQL データ所有者（`OmnitronPreservedDataOwner`）に対して現行リリース、候補リリース、および互換性のあるロールバック先リリースを検証します。[`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) は同一 SDK ハンドラーの復帰をステージングし、`reviewRegistryCliRelease` は過去のレジストリマイグレーションプログラムを検証します。 |
| コミット済みマイグレーション間でオンライン PostgreSQL 処理を実行する | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) に、1 つのセッションアドバイザリロック、借用された `MigrationSqlClient`、借用された Kysely `db`、および `advisoryLockKey` を共有する `afterMigration` および `afterMigrationPrefix` コールバックを追加しました。`HardenedMigrationRunner.upTo(target)` は指定ターゲットを含むプレフィックスを適用します。 |
| ライブドキュメントと構造化レビューワークフローで共同作業する | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) は、`LumenService` を 14 のマイグレーション（`lumen_001`–`lumen_014`）にわたる 38 個の RPC メソッドに拡張しました。再開可能なカーソル付きの範囲編集、リビジョン履歴と復元、アンカー付きディスカッションとメンション、提案、条件付きレビュールート／ステージ／クォーラム／リマインダー／エスカレーション／リバランス、レビュー概要／分析ストリーム、個人受信トレイの既読確認、およびマルチインスタンス Redis 選択同期（`createRedisLiveEditBus`）が含まれます。[Prism リサーチワークスペース](../frontend/prism/research.md)には、`CollaborativeResearchEditor`、`ResearchArticle`、`ResearchComparison`、`ResearchRouteBuilder`、`ResearchReviewDashboard`、`ResearchReviewInsights`、`ResearchNotificationCenter`、`ResearchInbox`、ビジュアル TipTap 数式／テーブル、および `useKnowledgeNavigation` を追加しました。 |
| DOM 選択範囲を Markdown ソースにマッピングし、数学的証明の代替案を追跡する | `@omnitron-dev/lumen-ast` に正確な UTF-16 ソースからテキストへの射影を行う `projectTextRange` を追加し（[オーサリング](../lumen/authoring.md#programmatic-ast-and-ui)）、`@omnitron-dev/lumen` に `CorpusGraph` の数学的公開機能と複数証明サポートの再計算を追加しました（[Lumen 概要](../lumen/overview.md#mathematical-publications)）。 |
| アクセス失効時に古いキャッシュをクリアする | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) は、最終的な 401/403 レスポンス時に通常クエリと無限クエリの両方のエントリおよび `keepPreviousData` をクリアし、`setError` 時に保留中の読み取りをキャンセルします。`@omnitron-dev/netron-browser/middleware`（および `@omnitron-dev/prism/netron`）は、`isAuthError` とともに `errorStatus` をエクスポートします。 |
| [Console](../omnitron/console.md) でアラート、フロー、コンテナ、トレース、ダッシュボードをトリアージする | アラートとフローの統合通知受信トレイ（`OmnitronAlerts.markNotificationsRead`、`OmnitronFlows.markNotificationsRead`、`daemon.inbox_changed`、Prism の `NotificationCenter` および `ReviewDialog`）、アラートルールの楽観的リビジョンガード（`expectedRevision`）、コンテナアクション用の `expectedContainerId` バインディング、ログからトレースへのナビゲーション、プロジェクトおよびパイプライン検索、古いレディネス状態の失効、およびキーボードによるダッシュボード編集に対応しました。 |

## 0.4.40 のリリース内容 {#release-0-4-40}

| タスク | 確認ポイント |
| --- | --- |
| [Console](../omnitron/console.md#backups) でバックアップとワークスペーススコープを確認する | サイドバーとコマンドパレットで、コントローラーとプロジェクトのタスクを 5 つのセクションにグループ化しました。新しい **Backups** ページ（`/backups`）では、カバレッジ、検索可能なアーカイブレコード、および操作レシートを表示します。ノードの SSH 送信先を編集すると以前の認証情報がクリアされ、明示的な選択が必要になります。 |
| ローカルゲートウェイの Lua モジュールをリロードする | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) は、2 つの Git コミット間の 1 つの `lua/*.lua` の変更を実際にマウントされているファイルと照合してレビューし、コンテナを保持したまま入れ替え後の OpenResty ワーカーを検証します。 |
| 拒否されたダイレクトゲートウェイアップロードを復旧する | 受信側は、登録済みサービスアカウントとして受信アーカイブを書き込み（`0600`）、公開前にファイル ID を検証します。[ゲートウェイステージング](../omnitron/releases.md#prepare-gateway)は、拒否後のレビュー済み静的ファイルのみの単一リトライをサポートします。 |
| 中断されたバックエンドハンドオフを再開する | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) は、中断されたアクティベーションを読み取り専用で検査します。マネージド macOS ユーザーインストールでは、アンロードされたスーパービジョンを検証し、復元されたソースの終了後に [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement) をサポートします。 |
| [Titan](../titan/application/shutdown.md#appstop-options) でグレースフルシャットダウンに上限を設ける | 直接の `app.stop({ timeout })` 呼び出しにおいて、ドレイン、フック、シャットダウンタスク、破棄処理、Netron 停止、およびクリーンアップハンドラー全体で 1 つの単調増加デッドラインを共有します。 |
| UI のフォーカスとスクロールの挙動を予測可能に保つ | [Prism `MobileSidenav`](../frontend/prism/layouts.md#behaviour) は、デスクトップ表示に切り替わるとドロワーを閉じ、フォーカストラップとスクロールロックを解除します。[ナレッジグラフ](../frontend/prism/components.md#knowledgegraph)は、展開ダイアログにタイトルからラベルを付与し、フォーカスを「Expand」に戻します。[Lumen タブ](../lumen/architecture.md#static-html-and-selective-react-activation)は、ハイドレーション中もフォーカスされたパネルをアクティブに保ち、ポインター押下中のパネル折りたたみを遅延させます。 |

## 0.4.39 のリリース内容 {#release-0-4-39}

| タスク | 確認ポイント |
| --- | --- |
| [Titan イベントバッチ](../titan/modules/events.mdx#transactions)をコミットする | コミットが各確認応答を待機し、失敗時に停止するようになりました。各バッチは 1 回のみ使用し、先行する副作用を調整してください。 |
| 未保存の作業を開いたまま維持する | [Prism 更新通知](../frontend/prism/components.md#update-notices)は、新しいビルドとリソース読み込み失敗を区別します。[Console](../omnitron/console.md#publishing-console-updates) は、エディターを保持したままリロードを提供します。 |
| 再起動を診断する | レディネスを確認する際は[起動世代](../omnitron/console.md#which-launch)を使用してください。ログ履歴は再起動をまたいで保持できます。アクセス拒否が発生すると、影響を受けるスナップショットがクリアされます。 |
| 初期描画を改善する | [Lumen レイアウト](../lumen/this-site.md#client-asset-url)は、フィンガープリント付きフォントをプリロードし、同一の CSS URL を共有できます。Prism はアクティベーション前にサイドバー内のアクティブページを配置します。 |
| より新しいブランチをレビューする | 1 回の更新に対して[両方のソースリビジョンを固定](../omnitron/releases.md#published-source)します。登録済みのチェックアウトはそのまま維持されます。 |
| 過去のインフラストラクチャ証跡を検証する | [マウントチェック](../omnitron/backend-handoff.md#historical-mounts)は、同じ Docker 観測結果を使用して完全な履歴レシートを検証できます。ネイティブ配信では、アーカイブ検証と展開の両方に時間予算を割り当てます。 |

## 0.4.38 のリリース内容 {#release-0-4-38}

| タスク | 変更内容 |
| --- | --- |
| パッケージをインストールする | ワークステーションおよび CI から[ログインなしでパッケージをダウンロード](../getting-started/package-registry.md)できます。公開には引き続きマネージドパブリッシャーが必要です。 |
| ローカルイベント配信を確認する | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) により、プロデューサーはアウトボックス項目を配信済みとしてマークする前に即時リスナーの完了を待機できます。コンシューマーは引き続き重複を処理する必要があります。 |
| ゲートウェイを更新する | レビュー済みの[ゲートウェイ変更](../omnitron/releases.md#prepare-gateway)により、互換性のあるホスト上で既存の 1 つの OpenResty Lua モジュールをステージングできます。レビューには実行中のワーカー、両方のツリー、およびロールバック先リリースが含まれます。 |
| 失敗した起動を評価する | 保持されたデプロイパスは最新の HTTP プローブ結果を確認します。キャッシュされた同じ失敗を複数回観測しても、ロールバックを承認することはできません。 |
| 公開を復旧する | GitHub リリースのみが欠落している場合は、修復する前に[元のリリースワークスペースを検証](./contributing.md#browser-approval-for-a-package-batch)してください。 |

## タスク別の最近の変更 {#recent-changes}

- **0.4.37** では、Xec スタック更新においてインフラストラクチャの保持がデフォルトになりました。既存のダイレクトゲートウェイは、切り替え前に新しい静的アセットをステージングできます。最初に[リリースアドミッション](../omnitron/releases.md)を確認してください。
- **0.4.35–0.4.36** では、レビュー済みのレジストリ SDK 移行と、アプリケーションの実行を継続したままでのロールバックスナップショットの準備を追加しました。
- **0.4.32** では、Lumen にキーボード操作可能なソースコピー機能を追加しました。Netron React には、マウントされたビュー向けのクエリ削除とキャッシュクリアを追加しました。

## 0.4.17 のリリース内容 {#release-0-4-17}

| 領域 | 変更点 |
| --- | --- |
| アクセス復旧 | インストール所有者はパスキーを登録し、使い捨てコードをオフラインで保管できます。ペアリングされたアプリケーションはその後、所有者のパスワードを置き換えて以前のセッションを取り消すことができます。[所有者の復旧](../omnitron/auth-rbac.md#installation-owner-recovery) |
| プロジェクト SDK | リリースで、アプリケーションとともにコミットされた SDK アーカイブを要求できるようになりました。ローカル開発後は、`omnitron sdk vendored` でそのディストリビューションを復元し、`omnitron sdk status` でインストール済みファイルを検証します。[SDK の選択](../omnitron/releases.md) |
| オブジェクトストレージ | S3 コピーで、Unicode、スペース、およびリテラルのパーセントエスケープを含むキーが保持されるようになりました。[ストレージ操作](../titan/modules/storage.md#operations) |

## 0.4.16 のリリース内容 {#release-0-4-16}

| 領域 | 変更点 |
| --- | --- |
| リモートデプロイ | 接続が切断された場合、コントローラーは受信ノードの起動結果とチェック済みファイルを使用してリトライできます。部分的な起動では、すでにオンラインになっているアプリケーションを報告します。[デプロイの復旧](../omnitron/releases.md) |
| ドキュメント | Lumen は HTML、Markdown、PDF 全体でテーブルヘッダーと列の配置を保持します。コードコメントは両方のテーマで読みやすさを保ちます。パンくずリストは最初にレンダリングされるページからアクティブなテーマに従います。[Lumen](../lumen/architecture.md) |
| React アプリケーション | Prism はプロバイダーリストが再構築された際にも子コンポーネントの状態を保持します。Netron はクライアントごとにデフォルトのメモリセッションを分離し、React クライアントおよび認証プロバイダーで明示的なブラウザーストレージを尊重します。[React 向け Netron](../frontend/netron/multi-backend.md) |
| 通知 | 起動中に Rotif を閉じると、待機中のパブリッシャーが解放されます。マルチプロセスサブスクリプションは完全なチャネルパターンを保持します。[Titan 通知](../titan/modules/notifications.mdx) |

## 0.4.15 のリリース内容 {#release-0-4-15}

| やりたいこと | 参照先 |
| --- | --- |
| 1 つのプロジェクトで複数のエージェントと作業する | ルームを作成し、リードを選択してローカルアダプターを接続します。メンバーはメモを共有し、タスクを引き受けることができます。[Agent Studio](../omnitron/studio.md#team-room) |
| 操作を自動化する | フローを描画し、サンプルイベントをプレビューして、有効化前に次のリビジョンをレビューします。別の登録済みコントローラーは、独自のレビュー用に非アクティブなドラフトを受信できます。[イベントフロー](../omnitron/flows.md) |
| ノードがストレージアラートを発生させた理由を調べる | 報告元の Linux ノードの RAID および NVMe 観測結果を Console で検査します。[ホストストレージの健全性](../omnitron/diagnostics.md#host-storage-health) |
| ドキュメントサイトを構築する | Lumen は並列レンダリング中にページ間で制御を譲り（yield）、レンダラーを読み込むことなく公開済み世代を提供できます。[大規模コーパスのレンダリング](../lumen/architecture.md#rendering-a-large-corpus) |

このリリースには、コントローラーの更新、リリース保持、Netron React、および Prism に関する変更も含まれています。完全な一覧および過去のリリースについては、[リポジトリの変更履歴](https://github.com/omnitron-dev/omni/blob/v0.4.48/CHANGELOG.md)をご覧ください。

## インストール環境とソースコードの対応確認 {#versioning-policy}

1. `npm ls @omnitron-dev/titan` を実行してインストール済みのパッケージを確認します（必要に応じてアプリケーションで使用しているパッケージに置き換えてください）。
2. 対応する Git タグを開きます。そのマニフェストには、サポートされているランタイムおよびピア依存関係（peer dependency）の範囲が宣言されています。
3. **main** として記載されている変更については、依存する前に記載されているコミットを確認してください。**Design proposal** は、まだ実装作業が残っている仕様を示します。

### パッケージバージョンの整合性 {#per-package-versioning}

Xec のリリースワークフローは、リリースを準備する際に、作成された **Unreleased** ノートをバージョン付きのセクションへ昇格させます。このリポジトリでは、公開されるパッケージセット全体に対して 1 つのリリースバージョンを使用します。Xec や Kysera などの独立したプロジェクトには、それぞれ独自のリリース履歴があります。[リリースプロセス](./contributing.md#release-process)

### 1.0 未満の互換性 {#pre-10-exception}

1.0 未満のマイナーリリースでは、パブリックコントラクトが変更される場合があります。独立してデプロイされているサービスをアップグレードする際は、クライアントとサーバーを合わせて確認してください。

## アップグレードの計画 {#upgrade-guides}

途中の変更履歴エントリを確認し、依存関係グラフを固定したうえで、プロジェクトで使用しているパスをテストしてください。ランタイムの更新には、互換性のあるアプリケーションビルドと検証済みの復旧手順も必要です。[互換性](../reference/compatibility.md) · [ランタイムの更新](../omnitron/cli.md#local-runtime-updates)

### 破壊的変更の特定 {#breaking-change-communication}

アプリケーションで使用しているパスについて、2 つのタグ間の変更履歴、パブリック宣言、および移行ノートを比較してください。[移行ガイド](../titan/migrations/index.md)では、具体的な移行手順を説明し、提案中の設計を明示しています。

### サポート状況の確認 {#support-windows}

ランタイム要件については、[互換性](../reference/compatibility.md)を参照してください。脆弱性報告の対象となるサポート中のリリースラインは、[セキュリティポリシー](./security.md#supported-versions)に記載されています。

## リリースの追跡 {#subscribe-to-releases}

### 公開日 {#release-cadence}

リリースの日付を確認するには Git タグを使用してください。[パッケージレジストリ](../getting-started/package-registry.md)には、移行されたアーカイブのインポート日時が記録されています。リリースを比較する際は、正確なパッケージバージョンと整合性（integrity）を確認してください。

GitHub では[リリースアーカイブ](https://github.com/omnitron-dev/omni/releases)および [Atom フィード](https://github.com/omnitron-dev/omni/releases.atom)が提供されています。パッケージを個別に確認するには、`npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/` を実行してください。

### 関連リファレンス {#see-also}

役割に応じてパッケージを探す場合は[パッケージインデックス](../reference/packages.md)を、パブリックシンボルを確認する場合は [API インデックス](../reference/api-index.mdx)を参照してください。
