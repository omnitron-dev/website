---
sidebar_position: 3
id: "ja/community/changelog"
slug: "/ja/docs/community/changelog"
title: "リリースノート"
description: "Omnitron の各リリースで提供された機能、対応するソースの参照先、およびアップグレード計画の立て方を説明します。"
locale: "ja"
canonicalId: "community/changelog"
canonicalSha256: "f4e191f7f5b97225"
---

# リリースノート {#release-notes}

[API インデックス](../reference/api-index.mdx)では、[Omnitron 0.4.51](https://github.com/omnitron-dev/omni/tree/v0.4.51) に含まれる 35 のパッケージを網羅しています。
このページでは、セットアップ、アプリケーションコード、および運用に影響する変更点を抜粋して紹介します。
すべてのリリース履歴については、[完全な変更履歴](https://github.com/omnitron-dev/omni/blob/v0.4.51/CHANGELOG.md)をご覧ください。

## 0.4.51 の新機能・変更点 {#where-to-find-release-notes}

| 領域 | 確認事項 |
| --- | --- |
| Console および Xec からのクリーンな Linux ホストのプロビジョニングと検証 | [`OmnitronNodes`](../omnitron/services-reference.md#omnitronnodes--node-managerrpc-servicets)（59 メソッド）に `installInitialNode` と `getInitialNodeInstall`（`InitialNodeInstall`）が追加され、[Console → ノード](../omnitron/console.md#nodes)にピン留めされた root SSH 経由でクリーンな Debian/Ubuntu x86-64 ホストへ導入するための **Install Omnitron**（`InitialInstallDialog`）が追加されました。アカウント、パッケージ、ディスク、systemd を確認し、`/var/lib/omnitron-node` にロックされた `omnitron` アカウントを作成して、Xec 経由で検証済みリリースをインストールします。また、再起動時の自動起動を有効化する前に 3 つのロールすべて（`ownerPid`、`guardianPid`、`backendPid`）とマネージド更新を検証し、元のコントローラーレコードを再オープンします。[`xec publish-initial-runtime`](../omnitron/cluster.md#commission-empty-linux-slave) は、ピン留めされた `@xec-sh/linux-fs` `0.13.10` を含む sealed Linux x64 `v24.10.0` ディストリビューションを適格性確認、ダウンロード/再開、またはインポートして `$OMNITRON_HOME/initial-node-catalog/<artifact>` に配置します。[`DockerHealthIndicator`](../omnitron/observability.md#dockerhealthindicator) は、未構成の空の初期スレーブ上で `source: 'not-required'` を報告します（また、最初のシステム準備処理では検証済みの rootless `DOCKER_HOST` を記録します）。 |
| Lumen における多言語 `llms-full.txt` の分割、タイトル設定、および記事ステータスの修正 | [`@omnitron-dev/lumen`](../lumen/overview.md) に `llmsFull: { mode: 'split', maxBytes }`（`LumenLlmsFullConfigSchema`、`generateLlmsFullFiles`）が追加され、サイズ上限付きの `llms-full/<locale>/NNNN.txt` パートへリンクする言語別カタログとして `llms-full.txt` を出力できるようになりました。また、`titleTemplate`（ページごとの `titleTemplate: false` オプトアウト、および重複・空の明示的な `<title>` 要素を拒否する `@omnitron-dev/lumen-ast` 上の `htmlHeadTitles` を含む）が追加され、可視の投影セクションから推定タイトルを導出し、生成インベントリパスを決定論的にソートします。`@omnitron-dev/lumen-ast` は、明示的な `status` が指定されていない場合に `data-status` / `properties.dataStatus` を出力しないようになりました。 |
| Prism の `CountrySelect` と `FlagIcon` のアクセシビリティ修正 | [Prism `<CountrySelect>`](../frontend/prism/components.md#countryselect) で各国名が一度だけ読み上げられるようになり（ピッカー内の国旗・地球アイコンに `aria-hidden="true"` と `alt=""` を設定）、高ズーム時にも長いラベルがきれいに折り返され（`overflowWrap: 'anywhere'`）、ISO コードキャプションのコントラストが `text.secondary` に引き上げられました。スタンドアロンの `FlagIcon` は、画像の読み込み失敗時や画像不在時にも `role="img"` と `aria-label` を保持しつつ、明示的な `alt=""` は装飾用として維持し、`src` 変更時にはエラー状態をリセットします。 |

## 0.4.50 の新機能・変更点 {#release-0-4-50}

| 領域 | 確認事項 |
| --- | --- |
| 排他的ストレージ復旧セッションのバインドと確定済みコミットレシートの保持 | [`OmnitronInfra`](../omnitron/services-reference.md#omnitroninfra--infrastructurerpc-servicets)（31 メソッド）に `guardStorageRecovery`、`readStorageRecovery`、`acknowledgeStorageCommit`、および `observeStorage().commitReceipts: true` が追加されました。[`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#trusted-storage-jobs) には、`storageRecoveryDigest`、`StorageRecoveryPermit` / `StorageRecoveryReceipt` / `StorageRecoveryGuardRequest`、新しいジャーナルでのオプトイン `retainCommit: true`（256 個のコントローラーコミットスロットを共有）、`TrustedJournal.readCommitted`（`StorageCommitReadOptions`、`StorageCommitReceipt`）、およびフェンス中の同時リーダーや取り下げのパッシブ処理が追加されました。 |
| ローカルの preserve 起動における安定世代の待機と承認済み SDK ハンドオフの検証 | [`omnitron stack start <project> <stack> --working-tree --infrastructure preserve --review <digest> --wait-healthy <1-3600>`](../omnitron/cli.md#stack-management) は、同一プロセス世代に対する 2 回の独立した正常性観測を確認します（`stopOperationId`、`infrastructureReview`）。[`xec update local-auto`](../omnitron/cli.md#local-runtime-updates) は、準備および有効化の前に `omnitron --json sdk status --project-dir <root> --stack <stack>` を通じて個別に承認された `stack-reattest`（`scopedReview`）ハンドオフを検証します。`sdk.js` には構造化された `[<code>]` preserve-review エラーコード（`native-probe-failed` など）とコンシューマー対 `--previous` ロールバックチェックアウトのより明確な診断情報が追加され、[ネイティブアーカイブのダウンロード](../omnitron/release-readiness.md#final-npm-qualification)は、単一ワーカーの後ろへ直列化する前に停滞した `1 MiB` 範囲を再試行し、単一の GET を全体の期限と 5 分間の非アクティブ制限で制約します。 |
| Prism テーブル、DurationPicker ズーム、Console フォーカス、および Titan Database ログの強化 | [Prism `<AdminDataTable>`](../frontend/prism/components.md#admindatatable) は、読み込み中にヘッダーが無効化されたり一括アクションが削除されたりしてもテーブル結果内のキーボードフォーカスを保持し、展開された行をフラットな兄弟 `detail:` 行としてレンダリングすることでソートや展開時にもフォーカス中のコントロールと未保存の編集内容を維持し、フォーカスアウトラインがクリップされないように `scrollMarginBlock` を追加しました。[`<DurationPicker>`](../frontend/prism/components.md#durationpicker) は、高ズーム時に長い翻訳済み単位ラベルや検証メッセージを折り返します。[Console → マネージドバックエンド更新](../omnitron/console.md#nodes)は、狭い画面でステータスチップを折り返し、送信時にセクション見出しへフォーカスを退避します。[`@omnitron-dev/titan-database`](../titan/modules/database.mdx#query-metrics-and-health-probes) は、恒久的な接続障害により自動ヘルスチェックの再試行が停止した際に個別ログを出力します。 |

## 0.4.49 の新機能・変更点 {#release-0-4-49}

| 領域 | 確認事項 |
| --- | --- |
| プライベート Docker サービスグループの分離とバックグラウンド処理前のワーカー確認 | [`IDockerNetworkConfig.internal: true`](../omnitron/infrastructure.md#docker-provider) は、`restart: 'no'`、ピン留めされた rootless ボリューム、制限付きループバック [`publishPorts`](../omnitron/infrastructure.md#idockerserviceconfig)、必須サービス昇格（`IServiceOverride.critical: true`）、および厳格な認証付きプローブ（読み取り専用 `probe-netrc` ボリューム上の `IServiceOverride.internalProbeAuth: 'basic' \| 'digest'`）を備えたスタックローカルの rootless ブリッジを作成します。`networkMode` を切り替える際は、アクティブなプロビジョナーに対して明示的なバリアントの指定が必要になりました。インストールされたワーカーは、[`RUNTIME_CONTEXT.observeInternalGroup`](../omnitron/orchestrator.md)（`workersReady: boolean` を含む `RuntimeInternalGroupObservation`）を通じて自身のグループを検査します。これは `@omnitron-dev/titan-pm` の [`IProcessOptions.observeInternalServices`](../titan/modules/pm.mdx) によって支えられています（子プロセス分離が必要、予約済み IPC フレーム、`10_000` ms の `AbortSignal` 期限）。 |
| ストレージ余裕容量の予測、計画ピークの検証、および承認前却下のフェンス制御 | [`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#trusted-storage-jobs) は `readStorageHeadroom`（ベースライン `StorageHeadroom` およびデータ/WAL/スクラッチを統合した `StoragePeak` → `StoragePeakHeadroom`）、`storageTopology`、および `storageSuccessor` をエクスポートします。`OmnitronInfra`（28 メソッド）は `guardStorageDecline` を追加し、`storageStatus` を `declineId` / `headroom` で拡張します。`TrustedJournal` は `unapprovedKey`、`declineUnapproved`、および `readUnapprovedDecline` を追加し（同じジャーナルスロット内で `approve` とアトミックに競合し、競合で承認が勝った場合は `release: StorageDeclineRelease` が `declineReady` に渡されます）、`submitStorage` はディスパッチ前に正確なチケットと未解決のすべてのホールドを再確認します。 |
| 完了済みデータベースクエリメトリクスとヘルスプローブの分離 | [`@omnitron-dev/titan-database`](../titan/modules/database.mdx) は `DatabaseQueryCounters` と `DatabaseQueryMetrics` をエクスポートし、`DatabaseModuleOptions.slowQueryThresholdMs`（デフォルト `500` ms）、`DatabaseManager.getMetrics(name?)` および `resetQueryMetrics(name?)`（`resetPoolMetrics` とは独立）を追加しました。Postgres/MySQL/SQLite 全体で SQL やパラメータを記録することなく Kysely の `executeQuery`/`streamQuery` を計測し、`AsyncLocalStorage` 経由で `healthQueries` を分離して、`DatabaseHealthIndicator.check().metrics` 上に集約された `available` / SHA-256 `generation` / アプリケーション専用の `averageQueryTime` を報告します。 |
| 空の Linux ホストの初期構成、sealed プランの再検証、および不要なランタイムの回収 | 新しい空ホスト向け Linux systemd スレーブ初期構成コマンド（[`omnitron service initialize-system-slave`](../omnitron/cli.md)、`publish-initial-system-plan`、`service system-pair-initial`）、単発の sealed preserve 再検証（[`fleet rollout system-revalidate`](../omnitron/cluster.md#linux-system-delivery)、`OmnitronNodes.revalidateSystemPreparation` — 57 メソッド、`service system-revalidate`、`xec update revalidate-deploy`）、置き換えられた Linux システム/ユーザーランタイムの自動リタイア（`service system-transition retire --retention`、`service user-pair-retention`、`node.runtime.retention`）、プロモーション確認後の受信側リリースアーカイブ回収（`OmnitronFileNode.confirmArchiveRetirement` — 2 メソッド）、`xec host-usage --tree capacity`、`--native-archive` での ZIP 再利用、および中断されたアーティファクト範囲の完了処理が追加されました。 |
| パイプラインキャンセル、完全な SHA-1/SHA-256 Git OID、Console、および Prism アクセシビリティの強化 | [`OmnitronPipelines`](../omnitron/automation.md) は `PipelineRunStepResult.remoteOutcome`（`'completed' \| 'unconfirmed'`）を追跡し、`cancelRun` を `{ success, status?, unconfirmed? }` に拡張し、レシートを受け入れる前に発行者の標準出力を完全にドレインし、CLI・Fleet・[Console](../omnitron/console.md) 全体で未確認のビルド/デプロイレシートを保留します（`isGitOid` は対応フォーマットに一致する 40 桁 16 進 SHA-1 または 64 桁 16 進 SHA-256 を強制し、Console は `shared/dto/internal-service.ts` を分離します）。[Prism](../frontend/prism/components.md) は `DurationPicker.onValidityChange` + 厳格な `1..9999` 整数バリデーション + `labels`、`Drawer.closeLabel` + 自動 `aria-labelledby` + `useOverlayFocusReturn` の順序付き `fallbackFocusRef` 配列、`AdminDataTable.viewportRef` + クリップされた水平フォーカス表示 + 折り返し可能な一括アクション、`FilterToolbar` の `aria-pressed` と `<fieldset>` 境界、`ConfirmDialog` の失効アクションフォーカスガード、`Tabs` の遅延クローズ安全性、`Field.Upload` のリセット/拒否クリーンアップ、`FormAlert` の視差効果低減（reduced-motion）スクロール、およびテキストサイズ 200% 時の `Button`/`Chip`/`TextField` 向け `pxToRem` スケーリングを追加しました。 |

## 0.4.48 の新機能と変更点 {#release-0-4-48}

| 領域 | 確認事項 |
| --- | --- |
| 信頼されたストレージエグゼキュータ、証跡付きジャーナル、およびプリフライトジョブカバレッジのバインド | 新しい [`@omnitron-dev/omnitron/storage-bootstrap`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations)（`startStorageBootstrap`、`StorageBootstrapOptions`、`StorageExecutor`）は、1つの信頼されたエグゼキュータを専用のインストール済み Titan ワーカーにアタッチし、シャットダウン前にアタッチメントを確定します。[`afterCreate(app, RootModule?)`](../omnitron/configuration.md#lifecycle-hooks) は、ロードされた正確なルートコンストラクタを渡します。[`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#trusted-storage-jobs) は、`StorageApproval.evidence`（`storage-job/2`）、読み取り専用の `TrustedJournal.readObligation` / `readClaim`（`StorageObligation`）、および容量拒否をまたいで `declineReady` まで準備済み予約を保持する機能を追加しました。[`omnitron doctor --storage-job <file>`](../omnitron/cli.md#omnitron-doctor) は領域を予約せずにカバレッジを確認し（`infra.storage-job`）、[`S3Adapter.scanPrefix`](../titan/modules/storage.md#bounded-prefix-inventory) はクォータ確定前に 200 以外または下限指定（`StartAfter`/`Delimiter`）の S3 リストページを拒否します。 |
| オプトイン JSON-RPC ヘルスプローブとネイティブプローブ受け入れの強化 | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#bounded-jsonrpc-probes) にオプトインの `resultProfile: 'strict-v1'`（70% curl / 80% `timeout --signal=KILL` によるプロセスグループ全体のウォッチドッグ、およびストリーミング `jq --stream` によるトップレベルエンベロープフィールドの重複とネスト深度 `> 64` の拒否）を追加しました。また、コールドスタートのインフラストラクチャプレビューで `'probe-pending'` と `'probe-unverified'` を区別し、変更のないライブ割り当てが起動後の監視期限内に確定できるようにしました。 |
| 確定した受け入れ後の古いアーカイブ、重複アップロード、およびローカルキャッシュの廃止 | コントローラのデフォルトプライベートストアにおける確定済みデプロイは、[参照されていない古いアプリケーションアーカイブを自動的に廃止します](../omnitron/releases.md#retain-recoverable-artifacts)（ロールバック、`statics/`、マニフェスト、および準備ログを保持したまま、2回の確定済み置き換え後にのみ消費済みグラントを解放します）。また、繰り返しのリモート準備では余分な UUID ディレクトリを作成せずに検証済みパスを再利用し、[`xec update local-sync` / `local-auto`](../omnitron/cli.md#local-runtime-updates) は受け入れ後のクリーンアップをデタッチされたワーカー（`runtime/accepted-cleanup.json`）に引き継いで途切れないオーナー引き継ぎチェーン全体でローカルロール参照を解放し、Linux の受け入れでは検証済みの重複インボックス/レシーバーアップロードと単独の無効な `.install-*` コピーのみを廃止します。 |
| Linux の system/user-pair 登録、シーリング、ディスク使用量、およびレンジダウンロードの拡充 | `OmnitronNodes`（56 メソッド）に、`inspectUserEnrollment`、`completeSystemReceiver`、および `sealSystemPreparation` を追加し、あわせて [`fleet rollout user-enrollment \| receiver-completion \| system-seal`](../omnitron/cluster.md#linux-system-delivery)、`service user-enrollment \| receiver-completion \| receiver-retention`、`backend select --check --check-return`、`RuntimeCopyRefused`、`xec host-usage`、`xec update seal-deploy`、`xec update supersede-deploy --relocation-evidence`（`releaseTrees` / `acceptedUnits`）、および GitHub リリースダウンロード（`xec release --receive`）向けの[境界付きレンジリカバリ](../omnitron/release-readiness.md#final-npm-qualification)を追加しました。SDK インスペクションでは動的なワーカー借用により最大3つのルートをオーバーラップ処理し、ローカル依存関係の再利用が `pnpm exec` チェックアウト、単一の追加サブパスエクスポート、および APFS ストアの書き込み順序にまで拡張されました。 |
| Prism のテーブル、ダイアログ、フィルタ、およびスクロール可能タブにおけるキーボードフォーカスの保持 | [Prism の `<AdminDataTable>`](../frontend/prism/components.md#admindatatable) は、展開された詳細行（`data-keyed`）内のキー付きフォーカスを保持し、ページ読み込みや空の後続ページをまたいでキーボードページネーションのフォーカスを復元し、割り込み読み取り時に開いているページサイズメニューを閉じ、グループキーにプレフィックス（`group:`）を付与します。[`<ConfirmDialog>`](../frontend/prism/components.md#confirmdialog) はビジー時に `[role="dialog"]` へフォーカスを退避させ、Enter キー長押しによるリピートを無視します。`<TableViewport>` はネストされた `combobox`/`option` コントロールとキー長押しリピートをスキップし、`<FilterToolbar>` はデバウンスされた検索編集を `searchKey` にバインドし、スクロール可能な `<Tabs>` は内側のフォーカスアウトラインがクリップされないように維持します（`outlineOffset: -4`）。 |

## 0.4.47 の新機能と変更点 {#release-0-4-47}

| 領域 | 確認事項 |
| --- | --- |
| 未請求ストレージジョブの取り下げ、証明済みコミットの復旧、および引き継ぎのフェンシング | `@omnitron-dev/omnitron/storage-batch` の [`TrustedJournal`](../omnitron/infrastructure.md#trusted-storage-jobs) に `declineReady`（未請求の `'ready'` ジョブをアトミックに `'withdrawn'` へ遷移させ、`declined-ready` 確定を確認）および `recoverCommitted`（厳密に新しい実行グラントの下で予期せずフェンスされたオーナーが失われた後の単一試行確定）を追加しました。`runStorageBatch` / `bindStorageJob` は実行前に `storageStatus` を通じて永続化された `jobVersion`、`withdrawalDigest`、および `outstandingTopology` を検証し、デーモンは引き継ぎまたは再起動の前に未確定のストレージホールドを排出します（`StorageAdmission.assertDrained()`）。 |
| 境界付き S3 プレフィックススキャン、単一試行のバージョン削除、およびルート検証の追加 | [`@omnitron-dev/titan-storage`](../titan/modules/storage.md) に、[`S3Adapter#scanPrefix`](../titan/modules/storage.md#bounded-prefix-inventory)（不完全なページまたは順序エラーで失敗する、境界付き・非キャッシュの `ListObjectsV2` インベントリ）、[`S3Adapter#deleteVersionOnce`](../titan/modules/storage.md#single-attempt-version-deletion)（未確認の削除で `S3DeleteVersionOutcomeUnknownError` を送出し、キーのみの削除には決してフォールバックしない）、および単一試行の `PUT`、`HEAD`、`GET` における固定宛先のキー/メソッド/パス/ホストチェックの厳格化を追加しました。 |
| 1つの Fleet レビュー下での Linux ユーザーマネージャーサービスのステージングと移行 | [`omnitron service` / `omnitron fleet rollout`](../omnitron/cli.md#fleet-operations) に `user-operator`、`user-pair-prepare`、`user-pair-import`、および `user-pair` 操作（`OmnitronNodes` 管理 RPC および `stack maintenance --user-hold` によって支えられます）を追加し、[`xec host-operator --user-pair` および `xec update deploy`](../omnitron/cluster.md) が1つのデプロイレビュー（`verifyManagedBoot`）の下で `kind: 'user'` バックエンドのステージングと常駐ユーザーマネージャーの引き継ぎを調整します。さらに、独立して受け入れられたインストールを照合するための `fleet rollout system-transition observe-external` と `xec update supersede-deploy` も追加しました。 |
| 検証済みローカルランタイム、インクリメンタルビルド、および共有 SDK アーカイブの再利用 | コントローラのみの変更では無関係な Turbo ビルドキーが維持され（`OMNITRON_DEV_BUILD_ENV` で追加のビルド環境変数を許可リスト登録可能）、`xec update local-auto` は検証済みの `--dry-run` プランを再利用し、`copyRuntimeTree` は独立したパッケージコピーをオーバーラップ実行して Node 22 バイナリを保持します。また、[SDK リカバリイメージ](../omnitron/releases.md#local-sdk-development-and-registry-deployments) は `>= 8 MiB` の `node_modules` をリーダー間で共有アーカイブ検証を行うインデックス付きフォーマット 1 アーカイブとしてストリーミングし、GitHub ネイティブビルドは境界付きレンジでダウンロードされます（`xec update fetch --baseline-catalog`）。 |
| Prism のフォーカス/ページネーション/確認ガードと Console のロールアウト照合の強化 | [Prism](../frontend/prism/components.md) は `Select`/`TextField` および `Field.Select` をラップして再マウントせずに高速再オープン時のメニューフォーカスをリセットし、`AdminDataTable` の更新をまたいでキー付き行のフォーカスを保持し、固定時にはページサイズセレクタを非表示にし（`usePageSizeOptions`）、`ConfirmDialog` の重複送信/閉じ操作を同期的にガードします。[Console](../omnitron/console.md) はタブごとの送信マーカーを記録して重複するデプロイ/ロールアウトをブロックし、開始コマンドを再送信せずに未確認の起動をポーリングし、`preflightSelectionRevision` を報告し、読み込み失敗時にも以前の Pipelines ページへ到達可能な状態を維持します。 |

## 0.4.46 の新機能と変更点 {#release-0-4-46}

| 領域 | 確認事項 |
| --- | --- |
| 境界付きストレージ承認の永続化と中断ジョブの照合 | `@omnitron-dev/omnitron/storage-batch` の [`openStorageJournal` および `bindStorageJob`](../omnitron/infrastructure.md#trusted-storage-jobs) により、信頼されたスケジューラは HMAC シールされた境界付き承認（デフォルト `1024` エントリ、`25.75 MiB` クォータ、`StorageJournalFullError`）を永続化し、`observedSettlement: true` および書き込み後の最新の確定（`settleStorage({ ticket, outcome, snapshot })`）で共有容量を予約し、確定前に現在のオーナーを検証し、最終レシート読み取り時にアクセス期限が切れた場合でも確定適格性を保持し、ビジネス ID によって中断された作業を復旧（`reconcile`）できます。これにはプライベートの `0700` POSIX ディレクトリと `node:sqlite` のディフェンシブモードが必要です（テスト済みベースライン: Node.js `24.13.0`、[互換性](../reference/compatibility.md)）。 |
| メトリクス取り込み時の仮想ホスト予約保護と Prometheus スクレイプの境界設定 | [`ControllerMetricsStorage`](../omnitron/observability.md#virtual-host-reserve-protection) は `vm` および `backing` ストレージルートを確認し、PostgreSQL メトリクス書き込みトランザクションを開始する前に未確定の予約を差し引き（保持処理の実行中も追加の `1/16` 予約を維持）、`3×`/`2×` ヒステリシスでアーカイブ周期を適応させ（負荷時は `60 s`、十分な余裕がある同時 `/metrics` スクレイプでは `5 s`）、[`metricsStorageReading`](../omnitron/observability.md#metric-persistence-and-confirmation) で警告なしに `sampledOut` をクリーンに報告し、`getLatest()` / `getSnapshot()` からエクスポータのスクレイプゲージを除外します。[`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx#buffered-collection-and-diagnostics) には、`IMetricsStorage.archiveObservation?`、`MetricsStorageStatus.sampledOut?`、`flushInterval` までの境界付き自動フラッシュ再試行バックオフ、および `SqlMetricsStorage.liveObservations()` / `acceptsSnapshotMetric()` を追加しました。 |
| `titan-storage` における S3 宛先の固定と明確な書き込み/削除レシートの強制 | [`@omnitron-dev/titan-storage`](../titan/modules/storage.md#pinning-an-s3-destination) に `S3Destination`、`S3Adapter.createVerified`、および `assertDestination` を追加し、すべてのリクエストと再試行の前にバケット、明示的な HTTP/HTTPS オリジン、リージョン、およびアドレッシングモードを固定できるようにしました。また、[`PutOptions.singleAttempt`](../titan/modules/storage.md#single-attempt-s3-uploads)（ディスパッチ後の曖昧な失敗に対する `S3PutOutcomeUnknownError`、ETag の欠落/空白に対する `S3PutAcknowledgementError`）を追加し、[`S3Adapter.deleteMany`](../titan/modules/storage.md#bulk-deletion-receipts) でバッチごとの厳密な 1 対 1 のキーアカウンティングを強制しました。 |
| Prism `AdminDataTable` における初期読み取り、更新、および空ページの分離 | [`<AdminDataTable>`](../frontend/prism/components.md#admindatatable) にオプトインの `refreshing`、`loadingLabel`、`refreshingLabel`、`paginationLabels.emptyPage`、および `paginationLabels.previousPage` を追加しました。これにより、早期の合計表示を抑制して保留中ページをニュートラルに保ち、更新中は `inert` とキャプチャフェーズのポータルブロックによって確定済み行を読み取り専用に維持し（`Tab`/`Escape` は保持）、クエリまたはスコープ変更時には呼び出し元に行のクリアと `loading` への切り替えを要求し、空の後続ページでも後方への `Previous page` ナビゲーションを維持します。 |
| SHA-1/SHA-256 コンシューマコミットの検証と初回移行時 Prism ロールバックパッチの保持 | [SDK 移行と `sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) はフレームワークコミットを SHA-1 に保ったまま、SHA-1（40 桁 16 進数）および SHA-256（64 桁 16 進数）の両方で完全なコンシューマ Git オブジェクト ID を検証します。事前の SDK レシートがない初回のスコープ付きレジストリ移行では、ロールバック用に1つの正確なコミット済み `@omnitron-dev/prism` パッチを保持でき（`plan.before.rollbackPatch` および `@omnitron-dev/omnitron/source-layout` 上の [`previousPrismLayout`](../omnitron/releases.md#validate-linked-source-checkouts)）、整合性情報のみのロックファイルパッケージエントリが明示的にモデル化されます。 |

## 0.4.45 の変更点 {#release-0-4-45}

| 領域 | 確認項目 |
| --- | --- |
| ローカルストレージのアドミッション制御、ネイティブプローブ、Docker リカバリの強化 | [`omnitron storage roots`](../omnitron/cli.md#omnitron-doctor) および [`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) / [`/runtime-space`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) が、永続的なコントローラー予約によって同時実行されるディスクおよび MinIO の容量増加を制御します。[`omnitron doctor --volumes-only` / `--compare-volumes`](../omnitron/cli.md#omnitron-doctor) はマウント済みボリュームをオンデマンドで検査します。ネイティブ Docker プローブ（`probe-unverified`）と Console の **Check space** / **Not ready** は新しいコンテナのヘルスチェックを検証します。ローカル Docker の exit-255 リカバリと [`stack revalidate --checkout-restart`](../omnitron/cli.md#stack-management) はチェックアウトゲートウェイを復旧します。 |
| クラスター容量ポリシー、Fleet 配置ホールド、Console ワークフローの改善 | [`IStackConfig.capacity`](../omnitron/configuration.md#istackconfig) と [`omnitron topology capacity`](../omnitron/topology.md#cli-parity) はレプリカ予算を計算し、予備容量を超える前にローリングアップデートを一時停止します。[`omnitron fleet list \| drain \| resume \| release-offline`](../omnitron/cluster.md#operations) は厳密なエンドポイント配置ホールド（`OmnitronFleet`: 9 メソッド）を管理します。[Console](../omnitron/console.md) では、折りたたみ可能な **By project** ダッシュボードグループ、Settings と Backups におけるブックマーク可能な `?tab=` リンク、共有メトリクス履歴リーダー、**Replica capacity**、**Remove registration**、レビューダイジェスト付きのスコープ指定 **Releases → Prune**、および会話ごとの Studio 下書き分離を追加しました。 |
| 無人デプロイ、直接 Linux アップグレード、SDK 再構成証明の統合 | [`xec update deploy`](../community/contributing.md#managed-controller-updates) と `xec update host-auto` は、直接コールド A→C Linux システム置換（systemd 249 および `service system-preview` と `fleet rollout system-preview` による `observe-prepare`/`observe` リカバリを含む）を調整します。[`omnitron sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) と `sdk status --explain` は、APFS-UUID レシート上で保持起動と `staticCheckoutFiles` の編集を確認します。[`omnitron infra migrate --release --ledger`](../omnitron/migrations.md#preview-and-diagnosis) は準備済みのローカルリリースマイグレーションを検証し、`--add-application` / `--return-expansion` によって可逆的な単一アプリ拡張を可能にします。 |
| Titan のフェイルオーバー、デッドライン、ストリーム、メトリクス、ストレージ、PM の厳格化 | [`MultiBackendClient`](../titan/netron/multi-backend.md#failover) はデフォルトで 1 回のみ試行するようになり、フェイルオーバーには呼び出しごとの `hints.idempotent: true` が必須になりました。また、`setBackendDraining`、`hints.signal`、`getBackendCallFailure` を追加しました。HTTP トランスポートは `AbortSignal` で `min(requestTimeout, hints.timeout)` のデッドラインを強制し、[`@omnitron-dev/titan-auth/preset/service-token`](../titan/modules/auth.mdx#server-to-server-http-reads) はメソッドスコープの ES256 読み取りトークンを追加し、[`PreparedWork`](../titan/application/shutdown.md) は `activation: 'after-ready'` を制御し、[`checkResponseCompatibility`](../titan/validation/contracts.md) はロールアウト順序をチェックします。[`titan-metrics`](../titan/modules/metrics.mdx) は上限付き `maxSeries`（`getSeriesStatus()`）、`METRICS_POSTGRES_SCHEMA_V2`、事前バッファラベル予算、および強化された `MetricsRpcService` 権限を追加しました。[`titan-storage`](../titan/modules/storage.md) は `S3Adapter.exists()` のエラー伝播を修正し、`AbortSignal` と `getReadMetrics()` を追加しました。[`titan-pm`](../titan/modules/pm.mdx) は `heartbeat.maxMissed` と未確認スポーンのハンドオフを実装しました。[`titan-notifications`](../titan/modules/notifications.mdx) は `NotificationWorkerService.onDestroy()` を追加しました。[`titan-discovery`](../titan/modules/discovery.mdx) は破棄時にモジュール所有のスタンドアロン Redis をクローズします。 |
| Netron サブスクリプション、読み取りリビジョンの確認と Prism/Lumen の強化 | [`netron-react`](../frontend/netron/react.md) は `QueryRead`（`lastReadRevision`、`isReadConfirmed`）、`queryFn` なしのパッシブな無効化 `useQuery` オブザーバー、および確認済みネイティブ WebSocket `useSubscription`（`status`、`generation`、`gap`、`onGap`、`backend`）を追加しました。[`netron-browser`](../frontend/netron/transports.md) は名前付きバックエンドのドレイン、`HttpRefusalError`、位置指定 `WebSocketPeer` フレーミング、および強化されたマルチタブリーダー選出（`pagehide`/`freeze` ハンドオフ、ハートビート、`fallback: 'single-tab'`）を追加しました。[`prism`](../frontend/prism/index.md) はデフォルトの HTTP リトライを安全なメソッド（`GET`/`HEAD`/`OPTIONS`）のみに制限し、読み取り不能な JSON レスポンスを拒否します。また、`/blocks` から `EmptyConfig`/`DashboardBlockLabels` を再エクスポートし、`/components/field/upload`、`/components/image`（`ImageAction`）、`PrismProvider.muiLocale`、`createPrismThemeWithLocale`、`Table.rowGroup`、レスポンシブな `Tabs.compactBelow`、`ConfirmDialog.mobileSheet`、`Markdown.math`、`placeMapLabels`、および `SettingsDrawer.labels` を追加しました。[`lumen-ui`](../lumen/this-site.md) は検索アンカーを検証し、未翻訳の章を検出して表示します（`resolveSearchSelection`）。 |

## 0.4.44 の変更点 {#release-0-4-44}

- **0.4.44** では、上限付きローカルストレージバッチ予約（`storage-batch`、`runtime-space`）、`omnitron storage roots`、`omnitron fleet list/drain/resume/release-offline`、`omnitron topology capacity`、`omnitron sdk reattest`、`xec update deploy` / `host-auto` / `local-cleanup --installed`、`activation: 'after-ready'`（`PreparedWork`）、`checkResponseCompatibility`、`@omnitron-dev/titan-auth/preset/service-token`、安全メソッドのみの Prism HTTP リトライ、確認済みネイティブ WebSocket サブスクリプション、および `QueryRead` リビジョンを導入しました。**0.4.45** では、直接 Linux A→C デプロイパス、準備済みローカルリリースマイグレーション（`infra migrate --release --ledger`）、macOS APFS ボリューム UUID の SDK レシート、Console の **By project** グループ化と **Check space** / **Not ready** 診断を完了し、ワークスペースの固定バージョンを pnpm `12.31.0`、Xec `^0.13.11`、Kysera `0.10.8` へアップグレードしました。

## 0.4.43 の変更点 {#release-0-4-43}

| 領域 | 確認項目 |
| --- | --- |
| Docker JSON-RPC ヘルスチェックとプローブ認証情報の強化 | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#health-checks-per-service) はオプトインの `boundedProbe`、`requireResult`、`probeNetrcFile`、および `probeNetrcAuth`（`'basic' \| 'digest'`）を追加し、[`omnitron secret sync-probe-netrc`](../omnitron/cli.md#secrets-encrypted-at-rest) と連携します。[`IStackInfraStatus`](../omnitron/infrastructure.md#container-state) は現在のコンテナインスタンスに絞り込んだ `startedAt` と `healthCheck`（`{ completedAt, exitCode }`）を報告します。 |
| リリースゲートの上限設定、SDK 保持処理の並列化、レジストリベースラインの追跡 | [`omnitron.release.gateTimeoutMinutes`](../omnitron/releases.md#qualify-a-separate-working-copy) は Git に固定され各ゲート前に再確認されるゲートごとのデッドライン（`1..1440` 分、デフォルト `120` 分）を設定します。SDK 保持処理は 2 秒ごとの進捗出力付きでコピーとハッシュ計算を並列実行し、[`sdk status --stack`](../omnitron/cli.md#development-sdk) は承認された `local-sync` 更新のチェーン（`registrySdk`）を検証し、[バックエンドハンドオフ](../omnitron/backend-handoff.md#replace-the-backend) は候補アーティファクトとロールバックアーティファクトの双方、およびガーディアンの `prepareBinding` チェックポイントを検証します。 |
| Lumen MCP ツールの構成と古いハイライト／スキャンのキャンセル | [`registerLumenMcp`](../lumen/overview.md#local-mcp-access) はツールあたり 128 要素の制限とアトミックな競合ロールバックを備えて、Lumen のツールとリソースをアプリケーション所有の `McpServer` にアタッチします。[`highlightCode`](../lumen/authoring.md#programmatic-ast-and-ui) は `{ signal }` を受け付け、`CodeBlock` は置き換えられたハイライトを中断して未スタイル末尾を折りたたみ、`DocumentCode` はインクリメンタルに更新し、[`LiveEditService.getLiveReviewOverview`](../titan/modules/lumen.mdx#durable-live-editing) はキャンセルされた SQL スキャンをページ境界で中断します。 |
| Titan のキャッシュ、ヘルス、データベース、スケジューラー、イベント保証の厳格化 | [`HealthService`](../titan/modules/health.mdx#ttl-caching) は世代ごとに並列のキャッシュ済みチェックを統合し、放棄された DB/Redis ドライバープローブを封じ込めます。[`withTransactionRetry`](../titan/modules/database.mdx#transaction-context) はネストされたトランザクションや外部トランザクションを分離し、PostgreSQL のファイナライズリトライを直接の `40001`/`40P01` のみに制限します。[`titan-scheduler`](../titan/modules/scheduler.mdx#ischedulermoduleoptions) は `context.preventRetry()`、`observerTimeout`、`maxPendingObservers` を追加しました。[`MultiTierCache`](../titan/modules/cache.mdx#multi-tier-api--imultitiercachet-extends-icachet) は `getL2TagStats()`、50,000 タグペア時の L1 のみオーバーフロー書き込み、`IL2CacheAdapter.expiresAt`、絶対デッドライン付き直列化ライトバック、およびデコレーターフェンシングを追加しました。[`titan-events`](../titan/modules/events.mdx#acknowledged-delivery) は `before` インターセプター後に確認済みリスナーのスナップショットを取得し、一致する `@omnitron-dev/eventemitter` バージョンを検証します。 |
| 機密性の高いブラウザー読み取りの分離と Netron トランスポートの強化 | [`useSensitiveQuery`](../frontend/netron/react.md#usesensitivequery)（および `@omnitron-dev/prism/netron` の `useNetronSensitiveQuery`）は、`pagehide`、非表示タブ、またはオプションのウィンドウフォーカス喪失時にプライベートデータを同期的に消去し、SSR デハイドレーションから除外されます。デフォルトの [`RetryManager`](../frontend/netron/errors.md#retry-classification) は HTTP `429` に対して `idempotent: true` を要求するようになり、HTTP 認証リトライは `preRpc401` または `idempotent: true` を要求し、[`parseRetryAfterMs` / `retryDelayFloorMs`](../reference/protocol.md#omnitron-devnetron-protocol) は `Retry-After` 下限を強制し、[`@omnitron-dev/netron-browser/client/{backend,multi-backend}`](../frontend/netron/multi-backend.md#backend-pool-no-react) は構成されたトランスポートのみを遅延ロードします。 |
| Prism ルートバンドルの軽量化とアクセシビリティの向上 | Prism は、固定 LTR の [`@omnitron-dev/prism/core/ltr`](../frontend/prism/theme.md#fixed-ltr-provider)、サーバー中立な [`/update-monitor`](../frontend/prism/components.md#update-notices) および [`/utils/format-crypto`](../frontend/prism/components.md#additional-exported-components)、[`/components/markdown-view`](../frontend/prism/components.md#contentrenderer)、[`/components/tiptap-renderer`](../frontend/prism/components.md#editor--tiptaprenderer)、[`/components/editor/plain`](../frontend/prism/components.md#editor--tiptaprenderer)、[`/components/emoji`](../frontend/prism/components.md#content) を含む 9 つの専用サブパスを追加し、[`ComparisonScale`](../frontend/prism/components.md#table) と [`iconFocusRingProps`](../frontend/prism/theme.md#mixins) を追加し、MapLibre、PMTiles、および `DateRangePicker` フィールドをオンデマンドで遅延ロードします。 |

## 0.4.42 の変更点 {#release-0-4-42}

- Lumen は、共有コンポーネントがキャッシュを初期化する前にサーバーレンダリングされたスタイルを適用します。インタラクティブなサンプルは引き続きオンデマンドで読み込まれます。
- Netron React と Prism は、明示的なアクセススコープ内で並列読み取りを共有できるようになりました。Titan はアドミッションカウンターを報告し、リトライウィンドウを監視します。
- 管理者は CLI または Console でメトリクスと運用ログを個別にリセットできます。[`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- アプリケーションを起動せずに、コールドスタート後のローカルゲートウェイの変更を確認できます。[`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## 0.4.41 の主な変更点 {#release-0-4-41}

| タスク | 確認ポイント |
| --- | --- |
| 独立したデータオーナーを用いて追加型の PostgreSQL マイグレーションをリハーサルする | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) および `OmnitronProject`（`planPreservedMigration`、`preservedMigrationEnrollment`、`reviewPreservedMigration`、`applyPreservedMigration`、`preservedMigrationStatus`、`receivePreservedMigration`）は、ライターフェンシング、月次パーティションチェック、および永続的なリカバリレシートを備え、専用の PostgreSQL データオーナー（`OmnitronPreservedDataOwner`）に対して現行リリース、候補リリース、および互換性のある復帰リリースを検証します。[`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) は同一 SDK ハンドラーの復帰をステージングし、`reviewRegistryCliRelease` は過去のレジストリマイグレーションプログラムを検証します。 |
| コミット済みマイグレーション間でオンライン PostgreSQL 処理を実行する | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) に、1 つのセッションアドバイザリーロック、借用された `MigrationSqlClient`、借用された Kysely `db`、および `advisoryLockKey` を共有する `afterMigration` コールバックと `afterMigrationPrefix` コールバックが追加されました。`HardenedMigrationRunner.upTo(target)` は指定対象を含むプレフィックスを適用します。 |
| ライブドキュメントおよび構造化されたレビューワークフローで共同作業する | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) は 14 のマイグレーション（`lumen_001`–`lumen_014`）にわたって `LumenService` を 38 の RPC メソッドに拡張しました。再開可能なカーソル付きの範囲編集、リビジョン履歴と復元、アンカー付きディスカッションとメンション、提案、条件付きレビュールート／ステージ／クォーラム／リマインダー／エスカレーション／リバランシング、レビュー概要／分析ストリーム、個人受信トレイの既読レシート、マルチインスタンス間の Redis 選択同期（`createRedisLiveEditBus`）に対応しています。[Prism リサーチワークスペース](../frontend/prism/research.md)には、`CollaborativeResearchEditor`、`ResearchArticle`、`ResearchComparison`、`ResearchRouteBuilder`、`ResearchReviewDashboard`、`ResearchReviewInsights`、`ResearchNotificationCenter`、`ResearchInbox`、ビジュアルな TipTap 数式／テーブル、および `useKnowledgeNavigation` が追加されました。 |
| DOM 選択範囲を Markdown ソースにマッピングし、数学的証明の代替案を追跡する | `@omnitron-dev/lumen-ast` に正確な UTF-16 ソースからテキストへの射影を行う `projectTextRange` が追加され（[オーサリング](../lumen/authoring.md#programmatic-ast-and-ui)）、`@omnitron-dev/lumen` に `CorpusGraph` の数学的パブリケーションおよび複数証明サポートの再計算が追加されました（[Lumen 概要](../lumen/overview.md#mathematical-publications)）。 |
| アクセス権取り消し時に古いキャッシュをクリアする | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) は、最終的な 401/403 レスポンス時に通常クエリとインフィニットクエリの両方のエントリおよび `keepPreviousData` をクリアし、`setError` 時に保留中の読み取りをキャンセルします。`@omnitron-dev/netron-browser/middleware`（および `@omnitron-dev/prism/netron`）は、`isAuthError` とともに `errorStatus` をエクスポートします。 |
| [Console](../omnitron/console.md) でアラート、フロー、コンテナ、トレース、ダッシュボードをトリアージする | 統合されたアラートおよびフロー通知受信トレイ（`OmnitronAlerts.markNotificationsRead`、`OmnitronFlows.markNotificationsRead`、`daemon.inbox_changed`、Prism の `NotificationCenter` および `ReviewDialog`）、アラートルールの楽観的リビジョンガード（`expectedRevision`）、コンテナアクションの `expectedContainerId` バインディング、ログからトレースへのナビゲーション、プロジェクトおよびパイプライン検索、古い Readiness の期限切れ処理、およびキーボードによるダッシュボード編集に対応しました。 |

## 0.4.40 の主な変更点 {#release-0-4-40}

| タスク | 確認ポイント |
| --- | --- |
| [Console](../omnitron/console.md#backups) でバックアップとワークスペーススコープを確認する | サイドバーとコマンドパレットで、コントローラーおよびプロジェクトのタスクが 5 つのセクションにグループ化されました。新しい **Backups** ページ（`/backups`）では、カバレッジ、検索可能なアーカイブ記録、および操作レシートを確認できます。ノードの SSH 接続先を編集すると以前の認証情報がクリアされ、明示的な選択が必要になります。 |
| ローカルゲートウェイの Lua モジュールをリロードする | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) は、2 つの Git コミット間の 1 つの `lua/*.lua` 変更をライブマウントされたファイルと照合してレビューし、コンテナを保持したまま置き換え後の OpenResty ワーカーを検証します。 |
| 拒否されたダイレクトゲートウェイのアップロードを復旧する | 受信側は登録済みサービスアカウント（`0600`）として受信アーカイブを書き込み、公開前にファイル ID を検証します。[ゲートウェイのステージング](../omnitron/releases.md#prepare-gateway)では、拒否後にレビュー済みの静的ファイルのみを対象とした単一リトライをサポートします。 |
| 中断されたバックエンドのハンドオフを再開する | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) は、中断されたアクティベーションを読み取り専用で検査します。マネージド macOS ユーザーインストールでは、アンロードされたスーパービジョンを検証し、復元されたソースの終了後に [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement) をサポートします。 |
| [Titan](../titan/application/shutdown.md#appstop-options) でグレースフルシャットダウンのタイムアウトを制御する | 直接の `app.stop({ timeout })` は、ドレイン、フック、シャットダウンタスク、破棄処理、Netron の停止、およびクリーンアップハンドラー全体で 1 つの単調増加デッドラインを共有します。 |
| UI のフォーカスとスクロールの挙動を予測可能に保つ | [Prism `MobileSidenav`](../frontend/prism/layouts.md#behaviour) は、デスクトップ表示に切り替わるとドロワーを閉じ、フォーカストラップとスクロールロックを解除します。[Knowledge graph](../frontend/prism/components.md#knowledgegraph) は展開されたダイアログにタイトルからラベルを設定し、フォーカスを展開ボタンに戻します。[Lumen タブ](../lumen/architecture.md#static-html-and-selective-react-activation)はハイドレーション中もフォーカスされたパネルをアクティブに保ち、ポインター押下中のパネル折りたたみを遅延させます。 |

## 0.4.39 の主な変更点 {#release-0-4-39}

| タスク | 確認ポイント |
| --- | --- |
| [Titan イベントバッチ](../titan/modules/events.mdx#transactions)をコミットする | コミットは各確認応答を待機し、失敗時に停止するようになりました。各バッチは 1 回のみ使用し、先行する副作用を調整してください。 |
| 未保存の作業を開いたまま維持する | [Prism 更新通知](../frontend/prism/components.md#update-notices)は、新しいビルドとリソース読み込み失敗を区別します。[Console](../omnitron/console.md#publishing-console-updates) はエディターを保持したままリロードを提供します。 |
| 再起動を診断する | Readiness を確認する際は[起動世代](../omnitron/console.md#which-launch)を使用してください。ログ履歴は再起動をまたぐことができます。アクセス拒否時には該当するスナップショットがクリアされます。 |
| ファーストペイントを改善する | [Lumen レイアウト](../lumen/this-site.md#client-asset-url)はフィンガープリント付きフォントをプリロードし、同一の CSS URL を共有できます。Prism はアクティベーション前にサイドバー内のアクティブページを位置決めします。 |
| 新しいブランチをレビューする | 単一の更新に対して[両方のソースリビジョンを固定](../omnitron/releases.md#published-source)します。登録済みのチェックアウトはそのまま維持されます。 |
| 以前のインフラストラクチャ証跡を検証する | [マウントチェック](../omnitron/backend-handoff.md#historical-mounts)は、同じ Docker 観測を用いて完全な履歴レシートを検証できます。ネイティブ配信では、アーカイブの検証と展開の両方にバジェットを設けています。 |

## 0.4.38 の主な変更点 {#release-0-4-38}

| タスク | 変更内容 |
| --- | --- |
| パッケージをインストールする | ワークステーションおよび CI から[ログインなしでパッケージをダウンロード](../getting-started/package-registry.md)できるようになりました。公開には引き続きマネージドパブリッシャーが必要です。 |
| ローカルイベントの配信を確認する | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) により、プロデューサーはアウトボックス項目を配信済みとしてマークする前に即時リスナーの完了を待機できます。コンシューマーは引き続き重複を処理する必要があります。 |
| ゲートウェイを更新する | レビュー済みの[ゲートウェイ変更](../omnitron/releases.md#prepare-gateway)により、互換性のあるホスト上で既存の OpenResty Lua モジュールを 1 つステージングできます。レビューは稼働中のワーカー、両方のツリー、および復帰リリースを対象とします。 |
| 失敗した起動を評価する | 保持されたデプロイパスは新しい HTTP プローブ結果を確認します。同じキャッシュされた失敗を複数回検出してもロールバックは承認されません。 |
| 公開を復旧する | GitHub リリースのみが欠落している場合は、修復する前に[元のリリースワークスペースを検証](./contributing.md#browser-approval-for-a-package-batch)してください。 |

## タスク別の最近の変更点 {#recent-changes}

- **0.4.37** では、Xec スタック更新においてインフラストラクチャの保持がデフォルトになりました。既存のダイレクトゲートウェイは、切り替え前に新しい静的アセットをステージングできます。まず[リリース承認](../omnitron/releases.md)を確認してください。
- **0.4.35–0.4.36** では、レビュー済みのレジストリ SDK 移行およびアプリケーションの稼働を継続したままでのロールバックスナップショットの準備が追加されました。
- **0.4.32** では、Lumen にキーボード操作可能なソースコピー機能が追加されました。Netron React には、マウントされたビューに対するクエリ削除およびキャッシュクリア機能が追加されました。

## 0.4.17 の主な変更点 {#release-0-4-17}

| 領域 | 主な変更内容 |
| --- | --- |
| アクセスの復旧 | インストールオーナーはパスキーを登録し、ワンタイムコードをオフラインで保管できます。ペアリングされたアプリケーションはその後、オーナーのパスワードを置き換えて以前のセッションを取り消すことができます。[オーナー復旧](../omnitron/auth-rbac.md#installation-owner-recovery) |
| プロジェクト SDK | リリースでは、アプリケーションとともにコミットされた SDK アーカイブを必須とすることができます。ローカル開発の完了後、`omnitron sdk vendored` でそのディストリビューションを復元し、`omnitron sdk status` でインストールされたファイルを検証してください。[SDK 選択](../omnitron/releases.md) |
| オブジェクトストレージ | S3 コピーにおいて、Unicode、スペース、およびリテラルのパーセントエスケープを含むキーが保持されるようになりました。[ストレージ操作](../titan/modules/storage.md#operations) |

## 0.4.16 の主な変更点 {#release-0-4-16}

| 領域 | 主な変更内容 |
| --- | --- |
| リモートデプロイ | 接続が切断された場合、コントローラーは受信ノードの起動結果およびチェック済みファイルを使用してリトライできます。部分的な起動では、すでにオンラインになっているアプリケーションが報告されます。[デプロイ復旧](../omnitron/releases.md) |
| ドキュメント | Lumen は HTML、Markdown、PDF 全体でテーブルヘッダーと列の配置を保持します。コードコメントは両方のテーマで視認性を維持します。パンくずリストは最初にレンダリングされるページからアクティブなテーマに従います。[Lumen](../lumen/architecture.md) |
| React アプリケーション | Prism はプロバイダーリストが再構築されても子コンポーネントの状態を保持します。Netron はクライアントごとにデフォルトのメモリセッションを分離し、React クライアントおよび認証プロバイダーにおいて明示的なブラウザストレージを尊重します。[React 向け Netron](../frontend/netron/multi-backend.md) |
| 通知 | 起動中に Rotif を閉じると、待機中のパブリッシャーが解放されます。マルチプロセスサブスクリプションは完全なチャネルパターンを保持します。[Titan 通知](../titan/modules/notifications.mdx) |

## 0.4.15 の主な変更点 {#release-0-4-15}

| 目的 | 参照先 |
| --- | --- |
| 1 つのプロジェクトで複数のエージェントと連携する | ルームを作成し、リーダーを選択してローカルアダプターを接続します。メンバーはメモを共有し、タスクを引き受けることができます。[Agent Studio](../omnitron/studio.md#team-room) |
| 運用を自動化する | フローを描画し、サンプルイベントをプレビューして、有効化前に次のリビジョンをレビューします。別の登録済みコントローラーは、独自のレビュー用に非アクティブなドラフトを受信できます。[イベントフロー](../omnitron/flows.md) |
| ノードがストレージアラートを発生させた原因を調査する | 報告元の Linux ノードの RAID および NVMe の観測データを Console で確認します。[ホストストレージの健全性](../omnitron/diagnostics.md#host-storage-health) |
| ドキュメントサイトを構築する | Lumen は並列レンダリング中にページ間で制御を譲り、レンダラーを読み込むことなく公開済み世代を配信できます。[大規模コーパスのレンダリング](../lumen/architecture.md#rendering-a-large-corpus) |

このリリースには、コントローラーの更新、リリースの保持、Netron React、および Prism に関する変更も含まれています。完全な一覧と過去のリリースについては、[リポジトリの changelog](https://github.com/omnitron-dev/omni/blob/v0.4.51/CHANGELOG.md) をご覧ください。

## インストール環境とソースの対応付け {#versioning-policy}

1. `npm ls @omnitron-dev/titan` を実行してインストール済みのパッケージを確認します。アプリケーションで別のパッケージを使用している場合は、そのパッケージ名に置き換えてください。
2. 対応する Git タグを開きます。マニフェストには、サポートされているランタイムおよびピア依存関係（peer dependency）の範囲が宣言されています。
3. **main** として記載されている変更については、依存する前に指定されたコミットを確認してください。**設計提案**（Design proposal）は、実装作業がまだ残っている仕様を示します。

### パッケージバージョンの整合方法 {#per-package-versioning}

Xec のリリースワークフローは、リリースの準備時に作成された **Unreleased** ノートをバージョン付きセクションへ昇格させます。このリポジトリでは、公開されるパッケージ一式に対して単一のリリースバージョンを使用します。Xec や Kysera などの独立したプロジェクトは、それぞれ独自のリリース履歴を持っています。[リリースプロセス](./contributing.md#release-process)

### 1.0 未満の互換性 {#pre-10-exception}

1.0 未満のマイナーリリースでは、パブリックコントラクトが変更される可能性があります。個別にデプロイされたサービスをアップグレードする場合は、クライアントとサーバーを合わせて確認してください。

## アップグレードの計画 {#upgrade-guides}

中間の変更履歴エントリを読み、依存関係グラフを固定したうえで、プロジェクトで使用している処理パスをテストしてください。ランタイムの更新には、互換性のあるアプリケーションビルドとテスト済みの復旧手順も必要です。[互換性](../reference/compatibility.md) · [ランタイムの更新](../omnitron/cli.md#local-runtime-updates)

### 破壊的変更の特定 {#breaking-change-communication}

アプリケーションで使用している処理パスについて、2 つのタグ間の変更履歴、公開宣言、および移行ノートを比較してください。[移行ガイド](../titan/migrations/index.md)では具体的な移行手順を説明し、提案段階の設計を明示しています。

### サポート状況の確認 {#support-windows}

ランタイム要件については、[互換性](../reference/compatibility.md)を参照してください。脆弱性報告の対象となるサポート済みリリースラインは、[セキュリティポリシー](./security.md#supported-versions)で定義されています。

## リリースのフォロー {#subscribe-to-releases}

### 公開日 {#release-cadence}

リリースの日付を確認するには Git タグを使用してください。[パッケージレジストリ](../getting-started/package-registry.md)には、移行されたアーカイブのインポート日時が記録されています。リリースを比較する際は、正確なパッケージバージョンと整合性（integrity）を確認してください。

GitHub では[リリースアーカイブ](https://github.com/omnitron-dev/omni/releases)および [Atom フィード](https://github.com/omnitron-dev/omni/releases.atom)が提供されています。パッケージを個別に確認するには、`npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/` を実行してください。

### 関連リファレンス {#see-also}

[パッケージインデックス](../reference/packages.md)から役割別にパッケージを探すか、[API インデックス](../reference/api-index.mdx)で公開シンボルを確認できます。
