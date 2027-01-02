---
sidebar_position: 3
id: "ja/community/changelog"
slug: "/ja/docs/community/changelog"
title: "リリースノート"
description: "Omnitron に搭載された機能、対応するソースの参照先、およびアップグレード計画の立て方を説明します。"
locale: "ja"
canonicalId: "community/changelog"
canonicalSha256: "258dcb38be25f86c"
---

# リリースノート {#release-notes}

[API インデックス](../reference/api-index.mdx)では、[Omnitron 0.4.49](https://github.com/omnitron-dev/omni/tree/v0.4.49) に含まれる 35 個のパッケージを網羅しています。
このページでは、セットアップ、アプリケーションコード、および運用に影響する変更点を抜粋して紹介します。
すべてのリリース履歴については、[完全な変更履歴](https://github.com/omnitron-dev/omni/blob/v0.4.49/CHANGELOG.md)を参照してください。

## 0.4.49 の新機能 {#where-to-find-release-notes}

| 領域 | 確認事項 |
| --- | --- |
| プライベート Docker サービスグループの分離と、バックグラウンド処理前のワーカー確認 | [`IDockerNetworkConfig.internal: true`](../omnitron/infrastructure.md#docker-provider) は、`restart: 'no'`、固定された rootless ボリューム、制限付きループバック [`publishPorts`](../omnitron/infrastructure.md#idockerserviceconfig)、必須サービスの昇格（`IServiceOverride.critical: true`）、および厳格な認証付きプローブ（読み取り専用 `probe-netrc` ボリューム上の `IServiceOverride.internalProbeAuth: 'basic' \| 'digest'`）を備えたスタックローカルな rootless ブリッジを作成します。`networkMode` を切り替える際は、アクティブなプロビジョナーに対して明示的なバリアントの指定が必要になりました。インストールされたワーカーは、[`RUNTIME_CONTEXT.observeInternalGroup`](../omnitron/orchestrator.md)（`workersReady: boolean` を持つ `RuntimeInternalGroupObservation`）を介して自身のグループを検査します。これは `@omnitron-dev/titan-pm` の [`IProcessOptions.observeInternalServices`](../titan/modules/pm.mdx) によって支えられています（子プロセス分離が必要、予約済み IPC フレーム、`10_000` ms の `AbortSignal` 期限）。 |
| ストレージ余裕容量の予測、計画ピークの確認、および承認前辞退のフェンス処理 | [`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#trusted-storage-jobs) は `readStorageHeadroom`（ベースライン `StorageHeadroom` およびデータ/WAL/スクラッチを合算した `StoragePeak` → `StoragePeakHeadroom`）、`storageTopology`、および `storageSuccessor` をエクスポートします。`OmnitronInfra`（28 メソッド）は `guardStorageDecline` を追加し、`storageStatus` を `declineId` / `headroom` で拡張しました。`TrustedJournal` は `unapprovedKey`、`declineUnapproved`、および `readUnapprovedDecline`（同一ジャーナルスロット内で `approve` とアトミックに競合し、承認が競合に勝った場合は `release: StorageDeclineRelease` が `declineReady` に渡されます）を追加し、`submitStorage` はディスパッチ前に正確なチケットと未解決のすべてのホールドを再確認します。 |
| 完了したデータベースクエリメトリクスとヘルスプローブの分離 | [`@omnitron-dev/titan-database`](../titan/modules/database.mdx) は `DatabaseQueryCounters` と `DatabaseQueryMetrics` をエクスポートし、`DatabaseModuleOptions.slowQueryThresholdMs`（デフォルト `500` ms）、`DatabaseManager.getMetrics(name?)`、および `resetQueryMetrics(name?)`（`resetPoolMetrics` とは独立）を追加しました。また、SQL やパラメータをキャプチャすることなく Postgres/MySQL/SQLite 全体で Kysely の `executeQuery`/`streamQuery` を計測し、`AsyncLocalStorage` 経由で `healthQueries` を分離して、`DatabaseHealthIndicator.check().metrics` 上に集約された `available` / SHA-256 `generation` / アプリケーション専用の `averageQueryTime` を報告します。 |
| 空の Linux ホストのプロビジョニング開始、シール済みプランの再検証、および古いランタイムの回収 | 空のホスト向け Linux systemd スレーブ初期構築コマンド（[`omnitron service initialize-system-slave`](../omnitron/cli.md)、`publish-initial-system-plan`、`service system-pair-initial`）、単一使用のシール済み保持状態再検証（[`fleet rollout system-revalidate`](../omnitron/cluster.md#linux-system-delivery)、`OmnitronNodes.revalidateSystemPreparation` — 57 メソッド、`service system-revalidate`、`xec update revalidate-deploy`）、置き換えられた Linux システム/ユーザーランタイムの自動退役（`service system-transition retire --retention`、`service user-pair-retention`、`node.runtime.retention`）、昇格確認後の受信側リリースアーカイブ回収（`OmnitronFileNode.confirmArchiveRetirement` — 2 メソッド）、`xec host-usage --tree capacity`、`--native-archive` ZIP 再利用、および取り残されたアーティファクトの範囲補完を追加しました。 |
| パイプラインキャンセル処理、完全な SHA-1/SHA-256 Git OID、Console、および Prism アクセシビリティの強化 | [`OmnitronPipelines`](../omnitron/automation.md) は `PipelineRunStepResult.remoteOutcome`（`'completed' \| 'unconfirmed'`）を追跡し、`cancelRun` を `{ success, status?, unconfirmed? }` に拡張して、レシートを受け入れる前に発行元の stdout を完全にドレインし、CLI、Fleet、および [Console](../omnitron/console.md) 全体で未確認のビルド/デプロイレシートを保留します（`isGitOid` は一致する形式で 40 桁 16 進 SHA-1 または 64 桁 16 進 SHA-256 を強制し、Console は `shared/dto/internal-service.ts` を分離します）。[Prism](../frontend/prism/components.md) は `DurationPicker.onValidityChange` + 厳格な `1..9999` 整数バリデーション + `labels`、`Drawer.closeLabel` + 自動 `aria-labelledby` + `useOverlayFocusReturn` の順序付き `fallbackFocusRef` 配列、`AdminDataTable.viewportRef` + クリップされた水平フォーカス表示 + 折り返し可能な一括操作、`FilterToolbar` の `aria-pressed` と `<fieldset>` 境界、`ConfirmDialog` の取り消されたアクションに対するフォーカスガード、`Tabs` の遅延クローズ安全性、`Field.Upload` のリセット/拒否クリーンアップ、`FormAlert` の視差効果軽減スクロール、および 200% テキストサイズでの `Button`/`Chip`/`TextField` の `pxToRem` スケーリングを追加しました。 |

## 0.4.48 の新機能 {#release-0-4-48}

| 領域 | 確認事項 |
| --- | --- |
| 信頼済みストレージエグゼキュータのバインド、証跡付きジャーナル、および事前ジョブカバレッジ確認 | 新しい [`@omnitron-dev/omnitron/storage-bootstrap`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations)（`startStorageBootstrap`、`StorageBootstrapOptions`、`StorageExecutor`）は、1 つの信頼済みエグゼキュータを専用のインストール済み Titan ワーカーにアタッチし、シャットダウン前にアタッチを完了させます。[`afterCreate(app, RootModule?)`](../omnitron/configuration.md#lifecycle-hooks) は、ロードされた正確なルートコンストラクタを渡します。[`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#trusted-storage-jobs) は `StorageApproval.evidence`（`storage-job/2`）、読み取り専用の `TrustedJournal.readObligation` / `readClaim`（`StorageObligation`）、および `declineReady` まで容量拒否を跨いで維持される準備完了予約保持を追加しました。[`omnitron doctor --storage-job <file>`](../omnitron/cli.md#omnitron-doctor) は領域を予約せずにカバレッジを確認し（`infra.storage-job`）、[`S3Adapter.scanPrefix`](../titan/modules/storage.md#bounded-prefix-inventory) はクォータを確定する前に、200 以外または下限付き（`StartAfter`/`Delimiter`）の S3 リストページを拒否します。 |
| オプトイン JSON-RPC ヘルスプローブとネイティブプローブ受け入れの強化 | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#bounded-jsonrpc-probes) はオプトインの `resultProfile: 'strict-v1'`（70% curl / 80% `timeout --signal=KILL` プロセスグループ全体のウォッチドッグ + 重複したトップレベルエンベロープフィールドおよびネスト深度 `> 64` を拒否するストリーミング `jq --stream`）を追加しました。また、コールドスタートのインフラストラクチャプレビューは `'probe-pending'` と `'probe-unverified'` を区別し、変更のない稼働中割り当てが起動後の観測期限内に収束できるようにします。 |
| 受け入れ確認後の古いアーカイブ、重複アップロード、およびローカルキャッシュの退役 | コントローラのデフォルトプライベートストアにおける確認済みデプロイは、[未参照の古いアプリケーションアーカイブを自動的に退役](../omnitron/releases.md#retain-recoverable-artifacts)させ（ロールバック、`statics/`、マニフェスト、準備ログを保持したまま、2 回の確認済み置換後にのみ消費済みグラントを解放）、繰り返されるリモート準備処理では余分な UUID ディレクトリを作らずに検証済みパスを再利用します。[`xec update local-sync` / `local-auto`](../omnitron/cli.md#local-runtime-updates) は受け入れ後のクリーンアップをデタッチされたワーカー（`runtime/accepted-cleanup.json`）に引き継ぎ、途切れないオーナー引き継ぎチェーン全体でローカルロール参照を解放します。また、Linux 受け入れ処理は検証済みの重複受信トレイ/レシーバーアップロードと単一の無効な `.install-*` コピーのみを退役させます。 |
| Linux システム/ユーザーペア登録、シーリング、ディスク使用量、および範囲ダウンロードの拡充 | `OmnitronNodes`（56 メソッド）は `inspectUserEnrollment`、`completeSystemReceiver`、および `sealSystemPreparation` を追加し、あわせて [`fleet rollout user-enrollment \| receiver-completion \| system-seal`](../omnitron/cluster.md#linux-system-delivery)、`service user-enrollment \| receiver-completion \| receiver-retention`、`backend select --check --check-return`、`RuntimeCopyRefused`、`xec host-usage`、`xec update seal-deploy`、`xec update supersede-deploy --relocation-evidence`（`releaseTrees` / `acceptedUnits`）、および GitHub リリースダウンロード（`xec release --receive`）向けの[有界範囲リカバリ](../omnitron/release-readiness.md#final-npm-qualification)を追加しました。SDK 検査は動的なワーカー借用により最大 3 つのルートをオーバーラップさせ、ローカル依存関係の再利用は `pnpm exec` チェックアウト、単一の追加サブパスエクスポート、および APFS ストア書き込み順序にまで拡張されます。 |
| Prism テーブル、ダイアログ、フィルタ、およびスクロール可能タブ間でのキーボードフォーカス保持 | [Prism `<AdminDataTable>`](../frontend/prism/components.md#admindatatable) は展開された詳細行内のキー付きフォーカス（`data-keyed`）を保持し、ページ読み込みおよび空の後続ページを跨いでキーボードページネーションのフォーカスを復元し、割り込み読み取り時に開いているページサイズメニューを閉じ、グループキーにプレフィックス（`group:`）を付与します。[`<ConfirmDialog>`](../frontend/prism/components.md#confirmdialog) はビジー状態の間にフォーカスを `[role="dialog"]` に退避させ、Enter キー長押しによるリピートを無視します。`<TableViewport>` はネストされた `combobox`/`option` コントロールとキー長押しリピートをスキップします。`<FilterToolbar>` はデバウンスされた検索編集を `searchKey` にバインドし、スクロール可能な `<Tabs>` は内側のフォーカスアウトラインがクリップされないように維持します（`outlineOffset: -4`）。 |

## 0.4.47 でのリリース内容 {#release-0-4-47}

| 対象領域 | 確認ポイント |
| --- | --- |
| 未取得のストレージジョブの取り下げ、確定済みコミットの復旧、およびハンドオフのフェンシング | `@omnitron-dev/omnitron/storage-batch` の [`TrustedJournal`](../omnitron/infrastructure.md#trusted-storage-jobs) に、`declineReady`（未取得の `'ready'` ジョブをアトミックに `'withdrawn'` に遷移させ、`declined-ready` 精算を確定します）と `recoverCommitted`（厳密に新しい実行グラントの下で予期しないフェンス済みオーナーの喪失後に単一試行で精算を行います）を追加しました。`runStorageBatch` / `bindStorageJob` は実行前に `storageStatus` 経由で永続化された `jobVersion`、`withdrawalDigest`、および `outstandingTopology` を検証し、デーモンはハンドオフまたは再起動の前に未精算のストレージホールド（`StorageAdmission.assertDrained()`）をドレインします。 |
| 境界付き S3 プレフィックススキャン、単一試行のバージョン削除、およびルート検証の追加 | [`@omnitron-dev/titan-storage`](../titan/modules/storage.md) に、[`S3Adapter#scanPrefix`](../titan/modules/storage.md#bounded-prefix-inventory)（不完全なページや順序エラー時に失敗する、境界付き・キャッシュなしの `ListObjectsV2` インベントリ）、[`S3Adapter#deleteVersionOnce`](../titan/modules/storage.md#single-attempt-version-deletion)（未確認の削除で `S3DeleteVersionOutcomeUnknownError` を送出し、キーのみの削除には決してフォールバックしません）、および単一試行の `PUT`、`HEAD`、`GET` における固定先キー・メソッド・パス・ホストの厳格なチェックを追加しました。 |
| 単一の Fleet レビュー配下での Linux user-manager サービスのステージングおよび移管 | [`omnitron service` / `omnitron fleet rollout`](../omnitron/cli.md#fleet-operations) に `user-operator`、`user-pair-prepare`、`user-pair-import`、および `user-pair` 操作（`OmnitronNodes` 管理 RPC と `stack maintenance --user-hold` に裏付けられています）を追加しました。また、[`xec host-operator --user-pair` と `xec update deploy`](../omnitron/cluster.md) は単一のデプロイメントレビュー（`verifyManagedBoot`）の下で `kind: 'user'` バックエンドのステージングと常駐 user-manager のハンドオフを調整し、さらに個別に受け入れられたインストールを照合するための `fleet rollout system-transition observe-external` および `xec update supersede-deploy` を追加しました。 |
| 検証済みローカルランタイム、インクリメンタルビルド、および共有 SDK アーカイブの再利用 | コントローラーのみの変更では無関係な Turbo ビルドキーがそのまま維持され（`OMNITRON_DEV_BUILD_ENV` で追加のビルド環境変数を許可リスト指定できます）、`xec update local-auto` は検証済みの `--dry-run` プランを再利用します。`copyRuntimeTree` は独立したパッケージコピーをオーバーラップ実行して Node 22 バイナリを保持し、[SDK リカバリイメージ](../omnitron/releases.md#local-sdk-development-and-registry-deployments) は `>= 8 MiB` の `node_modules` をリーダー間で共有アーカイブ検証付きのインデックス付き format-1 アーカイブとしてストリーミングし、GitHub ネイティブビルドは境界付きの範囲でダウンロードされます（`xec update fetch --baseline-catalog`）。 |
| Prism のフォーカス／ページネーション／確認ガードおよび Console ロールアウト照合の強化 | [Prism](../frontend/prism/components.md) は `Select` / `TextField` および `Field.Select` をラップして再マウントなしに素早い再オープン時のメニューフォーカスをリセットし、`AdminDataTable` のリフレッシュ全体でキー付き行のフォーカスを保持し、固定時にはページサイズセレクターを非表示にし（`usePageSizeOptions`）、重複送信・重複却下に対して `ConfirmDialog` を同期的にガードします。[Console](../omnitron/console.md) はタブごとの送信マーカーを記録して重複デプロイ・ロールアウトをブロックし、開始コマンドを再送せずに未確認の起動をポーリングし、`preflightSelectionRevision` を報告し、読み込み失敗時にも以前の Pipelines ページへ到達可能な状態を維持します。 |

## 0.4.46 でのリリース内容 {#release-0-4-46}

| 対象領域 | 確認ポイント |
| --- | --- |
| 境界付きストレージ承認の永続化と中断ジョブの照合 | `@omnitron-dev/omnitron/storage-batch` の [`openStorageJournal` と `bindStorageJob`](../omnitron/infrastructure.md#trusted-storage-jobs) により、信頼されたスケジューラーは HMAC シール済みの境界付き承認（デフォルト `1024` エントリ、`25.75 MiB` クォータ、`StorageJournalFullError`）を永続化し、`observedSettlement: true` と書き込み後の新しい精算（`settleStorage({ ticket, outcome, snapshot })`）で共有容量を予約し、精算前に現在のオーナーを検証し、最終レシート読み取り時にアクセス期限が切れても精算適格性を維持し、ビジネス ID で中断された作業を復旧（`reconcile`）できます。これにはプライベートな `0700` POSIX ディレクトリと `node:sqlite` 防御モードが必要です（テスト済みベースライン: Node.js `24.13.0`、[互換性](../reference/compatibility.md)）。 |
| メトリクス取り込み時の仮想ホスト予約の保護と Prometheus スクレイプの上限設定 | [`ControllerMetricsStorage`](../omnitron/observability.md#virtual-host-reserve-protection) は PostgreSQL メトリクス書き込みトランザクションを開始する前に `vm` および `backing` ストレージルートを確認して未精算の予約分を差し引き（保持処理の実行中も追加の `1/16` 予約分を確保します）、`3×`/`2×` ヒステリシスでアーカイブ周期を調整し（負荷時は `60 s`、十分な余裕がある同時 `/metrics` スクレイプでは `5 s`）、[`metricsStorageReading`](../omnitron/observability.md#metric-persistence-and-confirmation) で警告なしに `sampledOut` を明確に報告し、エクスポーターのスクレイプゲージを `getLatest()` / `getSnapshot()` から除外します。[`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx#buffered-collection-and-diagnostics) は `IMetricsStorage.archiveObservation?`、`MetricsStorageStatus.sampledOut?`、`flushInterval` までの境界付き自動フラッシュ再試行バックオフ、および `SqlMetricsStorage.liveObservations()` / `acceptsSnapshotMetric()` を追加しました。 |
| `titan-storage` での S3 送信先の固定と曖昧さのない書き込み・削除レシートの強制 | [`@omnitron-dev/titan-storage`](../titan/modules/storage.md#pinning-an-s3-destination) は、すべてのリクエストおよびリトライの前にバケット、明示的な HTTP/HTTPS オリジン、リージョン、アドレッシングモードを固定する `S3Destination`、`S3Adapter.createVerified`、`assertDestination` を追加し、[`PutOptions.singleAttempt`](../titan/modules/storage.md#single-attempt-s3-uploads)（ディスパッチ後の曖昧な失敗時は `S3PutOutcomeUnknownError`、ETag の欠落または空白時は `S3PutAcknowledgementError`）を追加し、[`S3Adapter.deleteMany`](../titan/modules/storage.md#bulk-deletion-receipts) においてバッチ単位の厳密な 1 対 1 キー照合を強制します。 |
| Prism `AdminDataTable` における初回読み取り・リフレッシュ・空ページの分離 | [`<AdminDataTable>`](../frontend/prism/components.md#admindatatable) にオプトインの `refreshing`、`loadingLabel`、`refreshingLabel`、`paginationLabels.emptyPage`、`paginationLabels.previousPage` を追加しました。これにより、確定前の合計件数を抑制して保留中ページをニュートラルに保ち、リフレッシュ中は `inert` とキャプチャフェーズのポータルブロックによって確定済み行を読み取り専用に維持し（`Tab`/`Escape` は保持されます）、クエリまたはスコープの変更時には呼び出し側に行をクリアして `loading` へ切り替えることを要求し、空の後続ページでも戻るための `Previous page` ナビゲーションを維持します。 |
| SHA-1/SHA-256 コンシューマーコミットの検証と初回移行用 Prism ロールバックパッチの保持 | [SDK 移行と `sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) は、フレームワークのコミットを SHA-1 のまま維持しつつ、SHA-1（40 桁 16 進数）および SHA-256（64 桁 16 進数）の両方でコンシューマーの完全な Git オブジェクト ID を検証します。事前の SDK レシートがない最初のスコープ付きレジストリ移行では、ロールバック用にコミット済みの厳密な `@omnitron-dev/prism` パッチを 1 つ保持でき（`plan.before.rollbackPatch` および `@omnitron-dev/omnitron/source-layout` の [`previousPrismLayout`](../omnitron/releases.md#validate-linked-source-checkouts)）、整合性情報のみのロックファイルパッケージエントリが明示的にモデル化されます。 |

## 0.4.45 でのリリース内容 {#release-0-4-45}

| 対象領域 | 確認ポイント |
| --- | --- |
| ローカルストレージのアドミッション、ネイティブプローブ、および Docker リカバリの強化 | [`omnitron storage roots`](../omnitron/cli.md#omnitron-doctor) および [`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) / [`/runtime-space`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) は永続的なコントローラー予約によって同時ディスクおよび MinIO の増加を制御し、[`omnitron doctor --volumes-only` / `--compare-volumes`](../omnitron/cli.md#omnitron-doctor) はオンデマンドでマウント済みボリュームを検査します。また、ネイティブ Docker プローブ（`probe-unverified`）と Console の **Check space** / **Not ready** が新しいコンテナのヘルスチェックを検証し、ローカルの Docker exit-255 リカバリおよび [`stack revalidate --checkout-restart`](../omnitron/cli.md#stack-management) がチェックアウトゲートウェイを復旧します。 |
| クラスター容量ポリシー、Fleet 配置ホールド、および Console ワークフローの強化 | [`IStackConfig.capacity`](../omnitron/configuration.md#istackconfig) と [`omnitron topology capacity`](../omnitron/topology.md#cli-parity) はレプリカバジェットを計算し、予備容量を超える前にローリングアップデートを一時停止します。[`omnitron fleet list \| drain \| resume \| release-offline`](../omnitron/cluster.md#operations) は厳密なエンドポイントの配置ホールドを管理します（`OmnitronFleet`: 9 メソッド）。[Console](../omnitron/console.md) には折りたたみ可能な **By project** ダッシュボードグループ、Settings および Backups でのブックマーク可能な `?tab=` リンク、共有メトリクス履歴リーダー、**Replica capacity**、**Remove registration**、レビューダイジェスト付きのスコープ指定 **Releases → Prune**、および会話ごとの Studio ドラフト分離を追加しました。 |
| 無人デプロイメント、直接的な Linux アップグレード、および SDK 再認証の統合 | [`xec update deploy`](../community/contributing.md#managed-controller-updates) と `xec update host-auto` は直接的なコールド A→C Linux システム置換（systemd 249、および `service system-preview` と `fleet rollout system-preview` 経由の `observe-prepare` / `observe` リカバリを含む）を調整します。[`omnitron sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) と `sdk status --explain` は、APFS-UUID レシート上の起動維持および `staticCheckoutFiles` の編集を確認します。[`omnitron infra migrate --release --ledger`](../omnitron/migrations.md#preview-and-diagnosis) は準備済みのローカルリリースマイグレーションを検証し、`--add-application` / `--return-expansion` によって可逆的な単一アプリケーション拡張が可能になります。 |
| Titan のフェイルオーバー、デッドライン、ストリーム、メトリクス、ストレージ、および PM の厳格化 | [`MultiBackendClient`](../titan/netron/multi-backend.md#failover) はデフォルトで 1 回のみ試行するようになり、フェイルオーバーには呼び出しごとの `hints.idempotent: true` が必要になりました。また、`setBackendDraining`、`hints.signal`、`getBackendCallFailure` を追加しました。HTTP トランスポートは `AbortSignal` を用いて `min(requestTimeout, hints.timeout)` デッドラインを強制し、[`@omnitron-dev/titan-auth/preset/service-token`](../titan/modules/auth.mdx#server-to-server-http-reads) はメソッドスコープの ES256 読み取りトークンを追加し、[`PreparedWork`](../titan/application/shutdown.md) は `activation: 'after-ready'` を制御し、[`checkResponseCompatibility`](../titan/validation/contracts.md) はロールアウト順序を検証します。[`titan-metrics`](../titan/modules/metrics.mdx) には上限付き `maxSeries`（`getSeriesStatus()`）、`METRICS_POSTGRES_SCHEMA_V2`、プリバッファのラベルバジェット、および強化された `MetricsRpcService` グラントを追加し、[`titan-storage`](../titan/modules/storage.md) は `S3Adapter.exists()` のエラー伝播を修正して `AbortSignal` と `getReadMetrics()` を追加し、[`titan-pm`](../titan/modules/pm.mdx) は `heartbeat.maxMissed` と未確認スポーンのハンドオフを実装し、[`titan-notifications`](../titan/modules/notifications.mdx) は `NotificationWorkerService.onDestroy()` を追加し、[`titan-discovery`](../titan/modules/discovery.mdx) は破棄時にモジュール所有のスタンドアロン Redis をクローズします。 |
| Netron サブスクリプションと読み取りリビジョンの確定、および Prism/Lumen の強化 | [`netron-react`](../frontend/netron/react.md) に `QueryRead`（`lastReadRevision`、`isReadConfirmed`）、`queryFn` なしのパッシブな無効化 `useQuery` オブザーバー、および確定済みネイティブ WebSocket `useSubscription`（`status`、`generation`、`gap`、`onGap`、`backend`）を追加しました。[`netron-browser`](../frontend/netron/transports.md) には名前付きバックエンドのドレイン、`HttpRefusalError`、位置ベースの `WebSocketPeer` フレーミング、および強化されたマルチタブリーダー選出（`pagehide`/`freeze` ハンドオフ、ハートビート、`fallback: 'single-tab'`）を追加しました。[`prism`](../frontend/prism/index.md) はデフォルトの HTTP リトライを安全なメソッド（`GET`/`HEAD`/`OPTIONS`）に制限して読み取れない JSON レスポンスを拒否し、`/blocks` から `EmptyConfig`/`DashboardBlockLabels` を再エクスポートし、`/components/field/upload`、`/components/image`（`ImageAction`）、`PrismProvider.muiLocale`、`createPrismThemeWithLocale`、`Table.rowGroup`、レスポンシブな `Tabs.compactBelow`、`ConfirmDialog.mobileSheet`、`Markdown.math`、`placeMapLabels`、`SettingsDrawer.labels` を追加しました。[`lumen-ui`](../lumen/this-site.md) は検索アンカーを検証し、未翻訳のチャプターを明示します（`resolveSearchSelection`）。 |

## 0.4.44 の変更内容 {#release-0-4-44}

- **0.4.44** では、上限付きローカルストレージバッチ予約（`storage-batch`、`runtime-space`）、`omnitron storage roots`、`omnitron fleet list/drain/resume/release-offline`、`omnitron topology capacity`、`omnitron sdk reattest`、`xec update deploy` / `host-auto` / `local-cleanup --installed`、`activation: 'after-ready'`（`PreparedWork`）、`checkResponseCompatibility`、`@omnitron-dev/titan-auth/preset/service-token`、安全メソッド（safe-method）限定の Prism HTTP リトライ、確認済みネイティブ WebSocket サブスクリプション、および `QueryRead` リビジョンを導入しました。**0.4.45** では、Linux のダイレクト A→C デプロイパス、事前準備済みローカルリリースマイグレーション（`infra migrate --release --ledger`）、macOS APFS ボリューム UUID の SDK レシート、Console の **By project** グルーピングおよび **Check space** / **Not ready** 診断機能を完成させ、ワークスペースの固定バージョンを pnpm `12.31.0`、Xec `^0.13.11`、Kysera `0.10.8` にアップグレードしました。

## 0.4.43 の変更内容 {#release-0-4-43}

| 分野 | 確認事項 |
| --- | --- |
| Docker JSON-RPC ヘルスチェックとプローブ認証情報の強化 | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#health-checks-per-service) にオプトインの `boundedProbe`、`requireResult`、`probeNetrcFile`、および `probeNetrcAuth`（`'basic' \| 'digest'`）が追加され、[`omnitron secret sync-probe-netrc`](../omnitron/cli.md#secrets-encrypted-at-rest) と連携します。[`IStackInfraStatus`](../omnitron/infrastructure.md#container-state) は、現在のコンテナインスタンスに絞り込んだ `startedAt` と `healthCheck`（`{ completedAt, exitCode }`）を報告します。 |
| リリースゲートへの期限設定、SDK 保持処理の並列化、およびレジストリベースラインの追跡 | [`omnitron.release.gateTimeoutMinutes`](../omnitron/releases.md#qualify-a-separate-working-copy) により、Git に固定され各ゲートの実行前に再検証されるゲートごとの期限（`1..1440` 分、デフォルト `120` 分）を設定できます。SDK 保持処理は 2 秒間隔の進捗出力付きでコピーとハッシュ計算を並列実行し、[`sdk status --stack`](../omnitron/cli.md#development-sdk) は承認済み `local-sync` 更新の連鎖（`registrySdk`）を検証します。また、[バックエンドのハンドオフ](../omnitron/backend-handoff.md#replace-the-backend) では、候補とロールバックの両方のアーティファクト、およびガーディアンの `prepareBinding` チェックポイントを検証します。 |
| Lumen MCP ツールの統合と古いハイライト／スキャンのキャンセル | [`registerLumenMcp`](../lumen/overview.md#local-mcp-access) は、ツールあたり 128 要素の上限とアトミックな競合ロールバックを備え、Lumen のツールとリソースをアプリケーション所有の `McpServer` にアタッチします。[`highlightCode`](../lumen/authoring.md#programmatic-ast-and-ui) は `{ signal }` を受け取り、`CodeBlock` は置き換えられたハイライト処理を中断して未スタイル部分の末尾を折りたたみます。`DocumentCode` は差分更新を行い、[`LiveEditService.getLiveReviewOverview`](../titan/modules/lumen.mdx#durable-live-editing) はキャンセルされた SQL スキャンをページ境界で中断します。 |
| Titan のキャッシュ、ヘルスチェック、データベース、スケジューラ、およびイベント保証の強化 | [`HealthService`](../titan/modules/health.mdx#ttl-caching) は世代ごとに並行キャッシュチェックを集約し、放棄された DB/Redis ドライバープローブを封じ込めます。[`withTransactionRetry`](../titan/modules/database.mdx#transaction-context) はネストされたトランザクションや外部トランザクションをフェンシングし、PostgreSQL のファイナライズリトライを直接的な `40001`/`40P01` に限定します。[`titan-scheduler`](../titan/modules/scheduler.mdx#ischedulermoduleoptions) には `context.preventRetry()`、`observerTimeout`、および `maxPendingObservers` が追加されました。[`MultiTierCache`](../titan/modules/cache.mdx#multi-tier-api--imultitiercachet-extends-icachet) には `getL2TagStats()`、50,000 タグペア超過時の L1 のみのオーバーフロー書き込み、`IL2CacheAdapter.expiresAt`、絶対期限付きの直列化ライトバック、およびデコレーターフェンシングが追加されました。[`titan-events`](../titan/modules/events.mdx#acknowledged-delivery) は `before` インターセプターの後に確認済みリスナーのスナップショットを取得し、`@omnitron-dev/eventemitter` のバージョン一致を検証します。 |
| 機密性の高いブラウザ読み取りの分離と Netron トランスポートの堅牢化 | [`useSensitiveQuery`](../frontend/netron/react.md#usesensitivequery)（および `@omnitron-dev/prism/netron` の `useNetronSensitiveQuery`）は、`pagehide`、タブの非表示、または任意のウィンドウフォーカス喪失時にプライベートデータを同期的に消去し、SSR デハイドレーションの対象外とします。デフォルトの [`RetryManager`](../frontend/netron/errors.md#retry-classification) は HTTP `429` に対して `idempotent: true` を必須とし、HTTP 認証リトライには `preRpc401` または `idempotent: true` が必要になりました。[`parseRetryAfterMs` / `retryDelayFloorMs`](../reference/protocol.md#omnitron-devnetron-protocol) は `Retry-After` の下限時間を強制し、[`@omnitron-dev/netron-browser/client/{backend,multi-backend}`](../frontend/netron/multi-backend.md#backend-pool-no-react) は設定されたトランスポートのみを遅延ロードします。 |
| Prism ルートバンドルの軽量化とアクセシビリティの向上 | Prism に 9 つの特化型サブパスが追加されました。固定 LTR の [`@omnitron-dev/prism/core/ltr`](../frontend/prism/theme.md#fixed-ltr-provider)、サーバー非依存の [`/update-monitor`](../frontend/prism/components.md#update-notices) および [`/utils/format-crypto`](../frontend/prism/components.md#additional-exported-components)、[`/components/markdown-view`](../frontend/prism/components.md#contentrenderer)、[`/components/tiptap-renderer`](../frontend/prism/components.md#editor--tiptaprenderer)、[`/components/editor/plain`](../frontend/prism/components.md#editor--tiptaprenderer)、および [`/components/emoji`](../frontend/prism/components.md#content) が含まれます。さらに [`ComparisonScale`](../frontend/prism/components.md#table) と [`iconFocusRingProps`](../frontend/prism/theme.md#mixins) を追加し、MapLibre、PMTiles、および `DateRangePicker` フィールドをオンデマンドで遅延ロードするようになりました。 |

## 0.4.42 の変更内容 {#release-0-4-42}

- Lumen は、共有コンポーネントがキャッシュを初期化する前にサーバーレンダリングされたスタイルを適用します。インタラクティブなサンプルは引き続きオンデマンドで読み込まれます。
- Netron React と Prism は、明示的なアクセススコープ内で並行読み取りを共有できるようになりました。Titan はアドミッションカウンターを報告し、リトライウィンドウを観測します。
- 管理者は、CLI または Console でメトリクスと運用ログを個別にリセットできるようになりました。[`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- アプリケーションを起動することなく、コールドスタート後のローカルゲートウェイの変更をレビューできます。[`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## 0.4.41 の変更内容 {#release-0-4-41}

| タスク | 確認事項 |
| --- | --- |
| 独立したデータ所有者を用いた追加型（additive）PostgreSQL マイグレーションのリハーサル | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) および `OmnitronProject`（`planPreservedMigration`、`preservedMigrationEnrollment`、`reviewPreservedMigration`、`applyPreservedMigration`、`preservedMigrationStatus`、`receivePreservedMigration`）により、ライターフェンシング、月次パーティションチェック、および永続的なリカバリレシートを備えた専用の PostgreSQL データ所有者（`OmnitronPreservedDataOwner`）に対して、現行リリース、候補リリース、および互換性のある戻り先リリースを検証できます。[`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) は同一 SDK のハンドラー復帰をステージングし、`reviewRegistryCliRelease` は過去のレジストリマイグレーションプログラムを検証します。 |
| コミット済みマイグレーション間でのオンライン PostgreSQL 作業の実行 | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) に、1 つのセッションアドバイザリロック、借用された `MigrationSqlClient`、借用された Kysely `db`、および `advisoryLockKey` を共有する `afterMigration` と `afterMigrationPrefix` コールバックが追加されました。また、`HardenedMigrationRunner.upTo(target)` は指定ターゲットを含むプレフィックスを適用します。 |
| ライブドキュメントおよび構造化レビューワークフローでの共同作業 | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) は、`LumenService` を 14 個のマイグレーション（`lumen_001`–`lumen_014`）にわたる 38 個の RPC メソッドに拡張しました。再開可能なカーソル付きの範囲編集、リビジョン履歴と復元、アンカー付きディスカッションとメンション、提案機能、条件付きレビュールート／ステージ／クォーラム／リマインダー／エスカレーション／リバランス、レビュー概要／分析ストリーム、個人受信トレイの既読レシート、およびマルチインスタンス Redis 選択同期（`createRedisLiveEditBus`）が含まれます。[Prism リサーチワークスペース](../frontend/prism/research.md) には、`CollaborativeResearchEditor`、`ResearchArticle`、`ResearchComparison`、`ResearchRouteBuilder`、`ResearchReviewDashboard`、`ResearchReviewInsights`、`ResearchNotificationCenter`、`ResearchInbox`、ビジュアル TipTap 数式／テーブル、および `useKnowledgeNavigation` が追加されました。 |
| DOM 選択範囲の Markdown ソースへのマッピングと数学的証明の代替案の追跡 | `@omnitron-dev/lumen-ast` に正確な UTF-16 ソース・テキスト間投影のための `projectTextRange` が追加され（[オーサリング](../lumen/authoring.md#programmatic-ast-and-ui)）、`@omnitron-dev/lumen` に `CorpusGraph` の数学的パブリケーションと複数証明サポートの再計算機能が追加されました（[Lumen 概要](../lumen/overview.md#mathematical-publications)）。 |
| アクセス取り消し時の古いキャッシュの消去 | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) は、最終的な 401/403 レスポンス時に通常クエリおよび無限クエリのエントリと `keepPreviousData` の両方を消去し、`setError` 時に保留中の読み取りをキャンセルします。`@omnitron-dev/netron-browser/middleware`（および `@omnitron-dev/prism/netron`）は、`isAuthError` とともに `errorStatus` をエクスポートします。 |
| [Console](../omnitron/console.md) でのアラート、フロー、コンテナ、トレース、およびダッシュボードのトリアージ | 統合されたアラートおよびフロー通知受信トレイ（`OmnitronAlerts.markNotificationsRead`、`OmnitronFlows.markNotificationsRead`、`daemon.inbox_changed`、Prism の `NotificationCenter` および `ReviewDialog`）、アラートルールの楽観的リビジョンガード（`expectedRevision`）、コンテナアクション用の `expectedContainerId` バインディング、Logs-to-Traces ナビゲーション、プロジェクトおよびパイプライン検索、古い readiness の有効期限切れ処理、およびキーボードによるダッシュボード編集機能が追加されました。 |

## 0.4.40 の変更内容 {#release-0-4-40}

| タスク | 確認事項 |
| --- | --- |
| [Console](../omnitron/console.md#backups) でのバックアップとワークスペーススコープの確認 | サイドバーとコマンドパレットが、コントローラーとプロジェクトのタスクを 5 つのセクションにグループ化します。新しい **Backups** ページ（`/backups`）では、カバレッジ、検索可能なアーカイブレコード、および操作レシートを確認できます。ノードの SSH 接続先を編集すると以前の認証情報が消去され、明示的な再選択が必要になります。 |
| ローカルゲートウェイの Lua モジュールのリロード | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) は、2 つの Git コミット間における 1 つの `lua/*.lua` の変更をライブマウントされたファイルと照合してレビューし、コンテナを保持したまま入れ替え後の OpenResty ワーカーを検証します。 |
| 拒否されたダイレクトゲートウェイアップロードのリカバリ | 受信側は登録済みサービスアカウントとして受信アーカイブを書き込み（`0600`）、公開前にファイル ID を検証します。[ゲートウェイのステージング](../omnitron/releases.md#prepare-gateway) は、拒否後のレビュー済み単一静的ファイルのみのリトライをサポートします。 |
| 中断されたバックエンドハンドオフの再開 | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) は、中断されたアクティベーションを読み取り専用で検査します。マネージド macOS ユーザーインストールでは、スーパービジョンがアンロード済みであることを検証し、復元されたソースの終了後に [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement) をサポートします。 |
| [Titan](../titan/application/shutdown.md#appstop-options) におけるグレースフルシャットダウンの期限設定 | 直接呼び出しの `app.stop({ timeout })` は、ドレイン、フック、シャットダウンタスク、破棄処理、Netron の停止、およびクリーンアップハンドラー全体で 1 つの単調増加（monotonic）期限を共有します。 |
| UI におけるフォーカスとスクロールの予測可能性の維持 | [Prism `MobileSidenav`](../frontend/prism/layouts.md#behaviour) は、デスクトップ表示に切り替わった際にドロワーを閉じ、フォーカストラップとスクロールロックを解除します。[Knowledge graph](../frontend/prism/components.md#knowledgegraph) は、展開されたダイアログにタイトルからラベルを付け、フォーカスを Expand に戻します。[Lumen タブ](../lumen/architecture.md#static-html-and-selective-react-activation) は、ハイドレーション中もフォーカスされたパネルをアクティブに保ち、ポインター押下中のパネルの折りたたみを遅延させます。 |

## 0.4.39 のリリース内容 {#release-0-4-39}

| タスク | 確認事項 |
| --- | --- |
| [Titan イベントバッチ](../titan/modules/events.mdx#transactions)のコミット | コミット時に各確認応答（acknowledgement）を待機し、失敗すると停止するようになりました。各バッチは 1 回のみ使用し、先行する影響の整合性を取ってください。 |
| 未保存の作業を開いたまま維持する | [Prism 更新通知](../frontend/prism/components.md#update-notices)は、新しいビルドとリソース読み込み失敗を区別します。[Console](../omnitron/console.md#publishing-console-updates) はエディターを保持したままリロードを提案します。 |
| 再起動を診断する | Readiness を確認する際は[起動世代（launch generation）](../omnitron/console.md#which-launch)を使用してください。ログ履歴は再起動をまたいで保持される場合があります。アクセス拒否により、該当するスナップショットはクリアされます。 |
| 初回描画（First Paint）を改善する | [Lumen レイアウト](../lumen/this-site.md#client-asset-url)では、フィンガープリント付きフォントのプリロードや同一の CSS URL の共有が可能です。Prism はアクティベーション前にサイドバー内のアクティブなページを配置します。 |
| 新しいブランチをレビューする | 単一の更新に対して[両方のソースリビジョンを固定](../omnitron/releases.md#published-source)します。登録済みのチェックアウトはそのまま維持されます。 |
| 以前のインフラストラクチャ証跡を検証する | [マウントチェック](../omnitron/backend-handoff.md#historical-mounts)では、同じ Docker 観測結果を使用して完全な履歴レシートを検証できます。ネイティブ配信では、アーカイブの検証と展開の両方にバジェットが割り当てられます。 |

## 0.4.38 のリリース内容 {#release-0-4-38}

| タスク | 変更内容 |
| --- | --- |
| パッケージのインストール | ワークステーションおよび CI から[ログインなしでパッケージをダウンロード](../getting-started/package-registry.md)できるようになりました。公開（パブリッシュ）には引き続きマネージドパブリッシャーが必要です。 |
| ローカルイベント配信の確認 | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) により、プロデューサーは outbox アイテムを配信済みとしてマークする前に即時リスナーの完了を待機できます。コンシューマー側では引き続き重複への対処が必要です。 |
| ゲートウェイの更新 | レビュー済みの[ゲートウェイ変更](../omnitron/releases.md#prepare-gateway)により、互換性のあるホスト上に既存の OpenResty Lua モジュールを 1 つステージングできます。レビューでは実行中のワーカー、両方のツリー、および戻り先リリースが対象となります。 |
| 起動失敗の評価 | 保持されたデプロイパスは最新の HTTP プローブ結果を確認します。キャッシュされた同じ失敗が複数回検出されても、ロールバックは承認されません。 |
| 公開の復旧 | GitHub リリースのみが欠落している場合は、修復する前に[元のリリースワークスペースを確認](./contributing.md#browser-approval-for-a-package-batch)してください。 |

## タスク別の最近の変更 {#recent-changes}

- **0.4.37** では、Xec スタックの更新においてインフラストラクチャの保持がデフォルトになりました。既存のダイレクトゲートウェイは、切り替え前に新しい静的アセットをステージングできます。まず[リリースアドミッション](../omnitron/releases.md)を確認してください。
- **0.4.35–0.4.36** では、レビュー済みのレジストリ SDK 移行機能と、アプリケーションの実行を継続しながらロールバックスナップショットを準備する機能が追加されました。
- **0.4.32** では、Lumen にキーボード操作可能なソースコピー機能が追加されました。Netron React には、マウントされたビューに対するクエリ削除とキャッシュクリア機能が追加されました。

## 0.4.17 のリリース内容 {#release-0-4-17}

| 領域 | 主な変更点 |
| --- | --- |
| アクセス復旧 | インストールオーナーはパスキーを登録し、使い捨てコードをオフラインで保管できます。ペアリングされたアプリケーションはその後、オーナーのパスワードを置き換えて以前のセッションを取り消すことができます。[オーナー復旧](../omnitron/auth-rbac.md#installation-owner-recovery) |
| プロジェクト SDK | リリースでは、アプリケーションとともにコミットされた SDK アーカイブを必須とすることができます。ローカル開発の後は、`omnitron sdk vendored` でその配布物を復元し、`omnitron sdk status` でインストールされたファイルを検証してください。[SDK の選択](../omnitron/releases.md) |
| オブジェクトストレージ | S3 のコピー処理で、Unicode、スペース、およびリテラルのパーセントエスケープを含むキーが保持されるようになりました。[ストレージ操作](../titan/modules/storage.md#operations) |

## 0.4.16 のリリース内容 {#release-0-4-16}

| 領域 | 主な変更点 |
| --- | --- |
| リモートデプロイ | 接続が切断された場合、コントローラーは受信ノードの起動結果と確認済みファイルを使用して再試行できます。部分的な起動では、すでにオンラインになっているアプリケーションが報告されます。[デプロイ復旧](../omnitron/releases.md) |
| ドキュメント | Lumen は HTML、Markdown、PDF のいずれにおいてもテーブルのヘッダーと列の配置を保持します。コードコメントはどちらのテーマでも読みやすさが維持されます。パンくずリストは、最初にレンダリングされたページからアクティブなテーマに従います。[Lumen](../lumen/architecture.md) |
| React アプリケーション | Prism は、プロバイダーリストが再構築されても子コンポーネントの状態を保持します。Netron はクライアントごとにデフォルトのメモリセッションを分離し、React クライアントおよび認証プロバイダーで明示的なブラウザーストレージを尊重します。[React 向け Netron](../frontend/netron/multi-backend.md) |
| 通知 | 起動中に Rotif を閉じると、待機中のパブリッシャーが解放されます。マルチプロセスサブスクリプションは完全なチャネルパターンを保持します。[Titan 通知](../titan/modules/notifications.mdx) |

## 0.4.15 のリリース内容 {#release-0-4-15}

| やりたいこと | 参照先 |
| --- | --- |
| 1 つのプロジェクトで複数のエージェントと作業する | ルームを作成し、リードを選択してローカルアダプターを接続します。メンバーはメモを共有し、割り当てを引き受けることができます。[Agent Studio](../omnitron/studio.md#team-room) |
| 操作を自動化する | フローを描画し、サンプルイベントをプレビューして、有効化する前に次のリビジョンをレビューします。登録済みの別のコントローラーは、独自のレビュー用に非アクティブなドラフトを受け取ることができます。[イベントフロー](../omnitron/flows.md) |
| ノードがストレージアラートを発生させた理由を調べる | Console で、レポート元の Linux ノードの RAID および NVMe の観測データを確認します。[ホストストレージの健全性](../omnitron/diagnostics.md#host-storage-health) |
| ドキュメントサイトを構築する | Lumen は並列レンダリング中にページ間で制御を譲り、レンダラーを読み込むことなく公開済み世代を提供できます。[大規模コーパスのレンダリング](../lumen/architecture.md#rendering-a-large-corpus) |

このリリースには、コントローラーの更新、リリース保持、Netron React、および Prism に関する変更も含まれています。完全な一覧と以前のリリースについては、[リポジトリの変更履歴](https://github.com/omnitron-dev/omni/blob/v0.4.49/CHANGELOG.md)をご参照ください。

## インストールとソースの対応付け {#versioning-policy}

1. `npm ls @omnitron-dev/titan` を実行してインストール済みのパッケージを確認します（またはアプリケーションで使用しているパッケージ名に置き換えてください）。
2. 対応する Git タグを開きます。そのマニフェストに、サポートされるランタイムとピア依存関係（peer dependency）の範囲が宣言されています。
3. **main** と記載されている変更については、依存する前に対象のコミットを確認してください。**Design proposal** は、実装作業がまだ残っている仕様を示しています。

### パッケージバージョンの整合方法 {#per-package-versioning}

Xec のリリースワークフローは、リリース準備時に作成された **Unreleased** ノートをバージョン付きセクションへ昇格させます。リポジトリでは、公開セット全体に対して単一のリリースバージョンを使用します。Xec や Kysera などの独立したプロジェクトには、それぞれ独自のリリース履歴があります。[リリースプロセス](./contributing.md#release-process)

### 1.0 未満の互換性 {#pre-10-exception}

1.0 未満のマイナーリリースでは、パブリックコントラクトが変更される場合があります。独立してデプロイされたサービスをアップグレードする際は、クライアントとサーバーを併せて確認してください。

## アップグレードの計画 {#upgrade-guides}

該当バージョン間の変更履歴を確認し、依存関係グラフを固定したうえで、プロジェクトで使用するパスを検証してください。ランタイムの更新には、互換性のあるアプリケーションビルドとテスト済みの復旧パスも必要です。[互換性](../reference/compatibility.md) · [ランタイムの更新](../omnitron/cli.md#local-runtime-updates)

### 破壊的変更の特定 {#breaking-change-communication}

アプリケーションが使用するパスについて、2 つのタグ間の変更履歴、パブリック宣言、および移行ノートを比較してください。[移行ガイド](../titan/migrations/index.md)では、具体的な移行手順を説明し、提案中の設計を明示しています。

### サポート状況の確認 {#support-windows}

ランタイム要件については、[互換性](../reference/compatibility.md)をご参照ください。脆弱性報告の対象となるサポート済みリリースラインは、[セキュリティポリシー](./security.md#supported-versions)で定義されています。

## リリースのフォロー {#subscribe-to-releases}

### 公開日 {#release-cadence}

リリースの日付を確認するには Git タグを使用してください。[パッケージレジストリ](../getting-started/package-registry.md)には、移行されたアーカイブのインポート時刻が記録されています。リリースを比較する際は、正確なパッケージバージョンと整合性（integrity）を確認してください。

GitHub では[リリースアーカイブ](https://github.com/omnitron-dev/omni/releases)および [Atom フィード](https://github.com/omnitron-dev/omni/releases.atom)が提供されています。パッケージを個別に確認するには、`npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/` を実行してください。

### 関連リファレンス {#see-also}

[パッケージ索引](../reference/packages.md)から役割別にパッケージを探すか、[API 索引](../reference/api-index.mdx)でパブリックシンボルを確認してください。
