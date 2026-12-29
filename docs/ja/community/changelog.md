---
sidebar_position: 3
id: "ja/community/changelog"
slug: "/ja/docs/community/changelog"
title: "リリースノート"
description: "Omnitron でリリースされた機能、対応するソースコードの場所、およびアップグレード計画の立て方について説明します。"
locale: "ja"
canonicalId: "community/changelog"
canonicalSha256: "43248f587d4349f1"
---

# リリースノート {#release-notes}

[API インデックス](../reference/api-index.mdx)では、[Omnitron 0.4.43](https://github.com/omnitron-dev/omni/tree/v0.4.43)に含まれる 35 個のパッケージを網羅しています。
このページでは、セットアップ、アプリケーションコード、および運用に影響する変更点を抜粋して紹介します。
すべてのリリースについては、[完全な変更履歴](https://github.com/omnitron-dev/omni/blob/v0.4.43/CHANGELOG.md)をご参照ください。

## 0.4.43 でリリースされた内容 {#where-to-find-release-notes}

| 領域 | 確認事項 |
| --- | --- |
| Docker JSON-RPC ヘルスチェックとプローブ認証情報の強化 | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#health-checks-per-service) にオプトインの `boundedProbe`、`requireResult`、`probeNetrcFile`、および `probeNetrcAuth`（`'basic' \| 'digest'`）が追加され、[`omnitron secret sync-probe-netrc`](../omnitron/cli.md#secrets-encrypted-at-rest) と連携するようになりました。[`IStackInfraStatus`](../omnitron/infrastructure.md#container-state) は、現在のコンテナ生成インスタンスでフィルタリングされた `startedAt` と `healthCheck`（`{ completedAt, exitCode }`）を報告します。 |
| リリースゲートの期限設定、SDK リテンションの並列化、およびレジストリベースラインの追跡 | [`omnitron.release.gateTimeoutMinutes`](../omnitron/releases.md#qualify-a-separate-working-copy) により、Git に固定され各ゲート前に再確認されるゲートごとの期限（`1..1440` 分、デフォルト `120` 分）を設定できるようになりました。SDK リテンションは 2 秒間隔の進捗出力付きで並列にコピーおよびハッシュ化を行い、[`sdk status --stack`](../omnitron/cli.md#development-sdk) は承認された `local-sync` 更新（`registrySdk`）のチェーンを検証し、[バックエンドハンドオフ](../omnitron/backend-handoff.md#replace-the-backend)は候補およびロールバック用アーティファクトとガーディアンの `prepareBinding` チェックポイントの両方を検証します。 |
| Lumen MCP ツールの統合と古いハイライト処理・スキャンのキャンセル | [`registerLumenMcp`](../lumen/overview.md#local-mcp-access) は、ツールあたり 128 要素の上限とアトミックな競合ロールバックを備え、Lumen のツールとリソースをアプリケーション所有の `McpServer` にアタッチします。[`highlightCode`](../lumen/authoring.md#programmatic-ast-and-ui) は `{ signal }` を受け取るようになり、`CodeBlock` は上書きされたハイライトを中止してスタイル未適用の末尾を折りたたみ、`DocumentCode` はインクリメンタルに更新され、[`LiveEditService.getLiveReviewOverview`](../titan/modules/lumen.mdx#durable-live-editing) はキャンセルされた SQL スキャンをページ境界で中止します。 |
| Titan のキャッシュ、ヘルス、データベース、スケジューラ、およびイベント保証の厳格化 | [`HealthService`](../titan/modules/health.mdx#ttl-caching) は世代ごとに並行するキャッシュ済みチェックを統合し、放棄された DB/Redis ドライバプローブを封じ込めます。[`withTransactionRetry`](../titan/modules/database.mdx#transaction-context) はネストされたトランザクションや外部トランザクションをフェンシングし、PostgreSQL のファイナライズリトライを直接の `40001`/`40P01` に制限します。[`titan-scheduler`](../titan/modules/scheduler.mdx#ischedulermoduleoptions) には `context.preventRetry()`、`observerTimeout`、および `maxPendingObservers` が追加されました。[`MultiTierCache`](../titan/modules/cache.mdx#multi-tier-api--imultitiercachet-extends-icachet) には `getL2TagStats()`、50,000 タグペア時の L1 のみへのオーバーフロー書き込み、`IL2CacheAdapter.expiresAt`、絶対期限付きシリアライズドライトバック、およびデコレータフェンシングが追加されました。[`titan-events`](../titan/modules/events.mdx#acknowledged-delivery) は `before` インターセプタの後に確認応答済みリスナーをスナップショットし、`@omnitron-dev/eventemitter` のバージョン一致を検証します。 |
| 機密性の高いブラウザ読み取りの分離と Netron トランスポートの強化 | [`useSensitiveQuery`](../frontend/netron/react.md#usesensitivequery)（および `@omnitron-dev/prism/netron` の `useNetronSensitiveQuery`）は、`pagehide`、タブの非表示、または任意のウィンドウフォーカス喪失時にプライベートデータを同期的に消去し、SSR デハイドレーションの対象外とします。デフォルトの [`RetryManager`](../frontend/netron/errors.md#retry-classification) は HTTP `429` に対して `idempotent: true` を必須とするようになり、HTTP 認証リトライには `preRpc401` または `idempotent: true` が必要となり、[`parseRetryAfterMs` / `retryDelayFloorMs`](../reference/protocol.md#omnitron-devnetron-protocol) が `Retry-After` の下限を強制し、[`@omnitron-dev/netron-browser/client/{backend,multi-backend}`](../frontend/netron/multi-backend.md#backend-pool-no-react) は構成されたトランスポートのみを遅延ロードします。 |
| Prism ルートバンドルの軽量化とアクセシビリティの向上 | Prism に、固定 LTR の [`@omnitron-dev/prism/core/ltr`](../frontend/prism/theme.md#fixed-ltr-provider)、サーバー中立な [`/update-monitor`](../frontend/prism/components.md#update-notices) と [`/utils/format-crypto`](../frontend/prism/components.md#additional-exported-components)、[`/components/markdown-view`](../frontend/prism/components.md#contentrenderer)、[`/components/tiptap-renderer`](../frontend/prism/components.md#editor--tiptaprenderer)、[`/components/editor/plain`](../frontend/prism/components.md#editor--tiptaprenderer)、および [`/components/emoji`](../frontend/prism/components.md#content) を含む 9 つの目的別サブパスが追加されました。また、[`ComparisonScale`](../frontend/prism/components.md#table) と [`iconFocusRingProps`](../frontend/prism/theme.md#mixins) が追加され、MapLibre、PMTiles、および `DateRangePicker` フィールドが必要に応じて遅延ロードされるようになりました。 |

## 0.4.42 でリリースされた内容 {#release-0-4-42}

- Lumen は、共有コンポーネントがキャッシュを初期化する前にサーバーレンダリングされたスタイルを適用するようになりました。インタラクティブな例は引き続きオンデマンドで読み込まれます。
- Netron React と Prism は、明示的なアクセススコープ内で並行読み取りを共有できるようになりました。Titan はアドミッションカウンターを報告し、リトライウィンドウを監視します。
- 管理者は CLI または Console でメトリクスと運用ログを個別にリセットできるようになりました。[`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- アプリケーションを起動せずに、コールドスタート後のローカルゲートウェイ変更をレビューできるようになりました。[`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## 0.4.41 でリリースされた内容 {#release-0-4-41}

| タスク | 確認事項 |
| --- | --- |
| 独立したデータ所有者を用いた追加型 PostgreSQL マイグレーションのリハーサル | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) および `OmnitronProject`（`planPreservedMigration`、`preservedMigrationEnrollment`、`reviewPreservedMigration`、`applyPreservedMigration`、`preservedMigrationStatus`、`receivePreservedMigration`）が、ライターフェンシング、月次パーティションチェック、および永続的なリカバリレシートを備えた専用の PostgreSQL データ所有者（`OmnitronPreservedDataOwner`）に対して、現行リリース、候補リリース、および互換性のある復元リリースを検証します。[`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) は同一 SDK ハンドラの復元をステージングし、`reviewRegistryCliRelease` は過去のレジストリマイグレーションプログラムを検証します。 |
| コミット済みマイグレーション間でのオンライン PostgreSQL 処理の実行 | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) に、1 つのセッションアドバイザリロック、借用された `MigrationSqlClient`、借用された Kysely `db`、および `advisoryLockKey` を共有する `afterMigration` コールバックと `afterMigrationPrefix` コールバックが追加されました。`HardenedMigrationRunner.upTo(target)` は指定ターゲットを含むプレフィックスを適用します。 |
| ライブドキュメントおよび構造化レビューワークフローでの共同作業 | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) は `LumenService` を 14 個のマイグレーション（`lumen_001`–`lumen_014`）にわたる 38 個の RPC メソッドに拡張しました。再開可能なカーソル付きの範囲編集、リビジョン履歴と復元、アンカー付きディスカッションとメンション、提案、条件付きレビュールート/ステージ/クォーラム/リマインダー/エスカレーション/リバランシング、レビュー概要/分析ストリーム、個人受信トレイの既読確認、およびマルチインスタンス Redis 選択同期（`createRedisLiveEditBus`）をサポートします。[Prism リサーチワークスペース](../frontend/prism/research.md)には `CollaborativeResearchEditor`、`ResearchArticle`、`ResearchComparison`、`ResearchRouteBuilder`、`ResearchReviewDashboard`、`ResearchReviewInsights`、`ResearchNotificationCenter`、`ResearchInbox`、TipTap のビジュアル数式・テーブル、および `useKnowledgeNavigation` が追加されました。 |
| DOM 選択範囲の Markdown ソースへのマッピングと数学的証明の代替案の追跡 | `@omnitron-dev/lumen-ast` に正確な UTF-16 ソース・テキスト間投影のための `projectTextRange` が追加され（[オーサリング](../lumen/authoring.md#programmatic-ast-and-ui)）、`@omnitron-dev/lumen` に `CorpusGraph` の数学的パブリケーションおよび複数証明サポートの再計算が追加されました（[Lumen の概要](../lumen/overview.md#mathematical-publications)）。 |
| アクセス権剥奪時の古いキャッシュの消去 | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) は、最終的な 401/403 レスポンス時に通常クエリと無限クエリの両方のエントリおよび `keepPreviousData` を消去し、`setError` 時に保留中の読み取りをキャンセルします。`@omnitron-dev/netron-browser/middleware`（および `@omnitron-dev/prism/netron`）は `isAuthError` とともに `errorStatus` をエクスポートするようになりました。 |
| [Console](../omnitron/console.md) でのアラート、フロー、コンテナ、トレース、およびダッシュボードのトリアージ | 統合されたアラートおよびフロー通知受信トレイ（`OmnitronAlerts.markNotificationsRead`、`OmnitronFlows.markNotificationsRead`、`daemon.inbox_changed`、Prism の `NotificationCenter` および `ReviewDialog`）、アラートルールの楽観的リビジョンガード（`expectedRevision`）、コンテナアクション用の `expectedContainerId` バインディング、ログからトレースへのナビゲーション、プロジェクトおよびパイプライン検索、古いレディネス状態の期限切れ処理、およびキーボードでのダッシュボード編集に対応しました。 |

## 0.4.40 でリリースされた内容 {#release-0-4-40}

| タスク | 確認事項 |
| --- | --- |
| [Console](../omnitron/console.md#backups) でのバックアップとワークスペーススコープの確認 | サイドバーとコマンドパレットで、コントローラおよびプロジェクトタスクが 5 つのセクションにグループ化されました。新しい **Backups** ページ（`/backups`）では、カバレッジ、検索可能なアーカイブ記録、および操作レシートを確認できます。ノードの SSH 宛先を編集すると以前の認証情報が消去され、明示的な選択が必要になります。 |
| ローカルゲートウェイ Lua モジュールのリロード | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) は、2 つの Git コミット間にある 1 つの `lua/*.lua` 変更をマウント済みの実稼働ファイルと照合してレビューし、コンテナを保持したまま置換された OpenResty ワーカーを検証します。 |
| 拒否されたダイレクトゲートウェイアップロードのリカバリ | 受信側は登録済みのサービスアカウント（`0600`）として受信アーカイブを書き込み、公開前にファイル ID を検証します。[ゲートウェイのステージング](../omnitron/releases.md#prepare-gateway)は、拒否後のレビュー済み単一静的専用リトライをサポートします。 |
| 中断されたバックエンドハンドオフの再開 | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) は、中断されたアクティベーションを読み取り専用で検査します。マネージド macOS ユーザーインストールは、アンロードされたスーパービジョンを検証し、復元されたソースの終了後に [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement) をサポートします。 |
| [Titan](../titan/application/shutdown.md#appstop-options) におけるグレースフルシャットダウンの期限設定 | 直接呼び出された `app.stop({ timeout })` は、ドレイン、フック、シャットダウンタスク、破棄、Netron 停止、およびクリーンアップハンドラ全体で 1 つの単調増加期限を共有します。 |
| UI におけるフォーカスとスクロールの予測可能性の維持 | [Prism `MobileSidenav`](../frontend/prism/layouts.md#behaviour) は、デスクトップ表示に切り替わるとドロワーを閉じ、フォーカストラップとスクロールロックを解除します。[ナレッジグラフ](../frontend/prism/components.md#knowledgegraph)は拡張ダイアログにタイトルからラベルを付け、フォーカスを Expand に戻します。[Lumen タブ](../lumen/architecture.md#static-html-and-selective-react-activation)はハイドレーション中にフォーカスされたパネルをアクティブに保ち、ポインター押下中のパネルの折りたたみを遅延させます。 |

## 0.4.39 での変更点 {#release-0-4-39}

| タスク | 確認事項 |
| --- | --- |
| [Titan イベントバッチ](../titan/modules/events.mdx#transactions)のコミット | コミット時に各確認応答を待機し、失敗時に停止するようになりました。各バッチは 1 回のみ使用し、以前の影響を照合・調整してください。 |
| 未保存の作業を開いたまま維持する | [Prism 更新通知](../frontend/prism/components.md#update-notices)により、新しいビルドとリソース読み込みの失敗が区別されます。[Console](../omnitron/console.md#publishing-console-updates) はエディターを保持したままリロードを提案します。 |
| 再起動の診断 | レディネスを確認する際は[起動世代](../omnitron/console.md#which-launch)を参照してください。ログ履歴は再起動をまたいで記録されます。アクセス拒否が発生すると、影響を受けるスナップショットはクリアされます。 |
| 初回描画の改善 | [Lumen レイアウト](../lumen/this-site.md#client-asset-url)はフィンガープリント付きフォントをプリロードし、同一の CSS URL を共有できます。Prism はアクティベーション前にサイドバー内のアクティブなページを配置します。 |
| 新しいブランチのレビュー | 単一の更新に対して[両方のソースリビジョンを固定](../omnitron/releases.md#published-source)できます。登録済みのチェックアウトはそのまま維持されます。 |
| 以前のインフラストラクチャ証跡の検証 | [マウントチェック](../omnitron/backend-handoff.md#historical-mounts)では、同じ Docker 観測結果を使用して完全な履歴レシートを検証できます。ネイティブ配信はアーカイブの検証と展開の双方に予算を割り当てます。 |

## 0.4.38 での変更点 {#release-0-4-38}

| タスク | 変更内容 |
| --- | --- |
| パッケージのインストール | ワークステーションおよび CI から[ログインなしでパッケージをダウンロード](../getting-started/package-registry.md)できるようになりました。公開には引き続きマネージドパブリッシャーが必要です。 |
| ローカルイベント配信の確認 | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) により、プロデューサーはアウトボックス項目を配信済みとしてマークする前に即時リスナーを待機できます。コンシューマー側では引き続き重複処理が必要です。 |
| ゲートウェイの更新 | レビュー済みの[ゲートウェイ変更](../omnitron/releases.md#prepare-gateway)により、互換性のあるホスト上に既存の OpenResty Lua モジュールを 1 つステージングできます。レビューでは実行中のワーカー、両方のツリー、およびリターンリリースが確認されます。 |
| 起動失敗の評価 | 保持されたデプロイパスは最新の HTTP プローブ結果を確認します。キャッシュされた同じ失敗を複数回確認しただけではロールバックは承認されません。 |
| 公開の復旧 | GitHub リリースのみが欠落している場合は、修復する前に[元のリリースワークスペースを検証](./contributing.md#browser-approval-for-a-package-batch)してください。 |

## タスク別の最近の変更 {#recent-changes}

- **0.4.37** では、Xec スタック更新においてインフラストラクチャの保持がデフォルトになりました。既存のダイレクトゲートウェイは、切り替え前に新しい静的アセットをステージングできます。まず[リリースアドミッション](../omnitron/releases.md)を確認してください。
- **0.4.35–0.4.36** では、レビュー済みのレジストリ SDK 移行と、アプリケーションの実行を継続したままロールバックスナップショットを準備する機能が追加されました。
- **0.4.32** では、Lumen にキーボード操作可能なソースコピー機能が追加されました。Netron React には、マウントされたビューに対するクエリ削除とキャッシュクリアが追加されました。

## 0.4.17 での変更点 {#release-0-4-17}

| 領域 | 変更点 |
| --- | --- |
| アクセス復旧 | インストールオーナーはパスキーを登録し、使い捨てコードをオフラインで保管できます。ペアリングされたアプリケーションからオーナーのパスワードを置き換え、以前のセッションを取り消すことができます。[オーナーの復旧](../omnitron/auth-rbac.md#installation-owner-recovery) |
| プロジェクト SDK | リリースでは、アプリケーションとともにコミットされた SDK アーカイブを必須とすることができます。ローカル開発の後は `omnitron sdk vendored` でそのディストリビューションを復元し、`omnitron sdk status` でインストール済みファイルを検証してください。[SDK の選択](../omnitron/releases.md) |
| オブジェクトストレージ | S3 コピーで、Unicode、スペース、およびリテラルのパーセントエスケープを含むキーが保持されるようになりました。[ストレージ操作](../titan/modules/storage.md#operations) |

## 0.4.16 での変更点 {#release-0-4-16}

| 領域 | 変更点 |
| --- | --- |
| リモートデプロイ | 接続が切断された場合、コントローラーは受信側ノードの起動結果と確認済みファイルを使用して再試行できます。部分的な起動では、すでにオンラインになっているアプリケーションが報告されます。[デプロイの復旧](../omnitron/releases.md) |
| ドキュメント | Lumen は HTML、Markdown、PDF の全体でテーブルヘッダーと列の配置を保持します。コードコメントは両方のテーマで読みやすさが維持されます。パンくずリストは最初にレンダリングされるページからアクティブなテーマに従います。[Lumen](../lumen/architecture.md) |
| React アプリケーション | Prism はプロバイダーリストが再構築されても子コンポーネントの状態を保持します。Netron はデフォルトのメモリセッションをクライアントごとに分離し、React クライアントと認証プロバイダーで明示的なブラウザーストレージを尊重します。[React 向け Netron](../frontend/netron/multi-backend.md) |
| 通知 | 起動中に Rotif を閉じると、待機中のパブリッシャーが解放されます。マルチプロセスサブスクリプションは完全なチャネルパターンを保持します。[Titan 通知](../titan/modules/notifications.mdx) |

## 0.4.15 での変更点 {#release-0-4-15}

| やりたいこと | 参照先 |
| --- | --- |
| 1 つのプロジェクトで複数のエージェントと作業する | ルームを作成し、リードを選択してローカルアダプターを接続します。メンバーはメモを共有したり、タスクを引き受けたりできます。[Agent Studio](../omnitron/studio.md#team-room) |
| 操作を自動化する | フローを作成し、サンプルイベントをプレビューして、有効化前に次のリビジョンをレビューします。登録済みの別のコントローラーは、独自のレビュー用に非アクティブなドラフトを受け取ることができます。[イベントフロー](../omnitron/flows.md) |
| ノードがストレージアラートを発生させた理由を調べる | Console で、アラートを報告した Linux ノードの RAID および NVMe の観測結果を確認します。[ホストストレージの正常性](../omnitron/diagnostics.md#host-storage-health) |
| ドキュメントサイトを構築する | Lumen は並列レンダリング中にページ間で制御を譲り（yield）、レンダラーを読み込むことなく公開済みの世代を配信できます。[大規模コーパスのレンダリング](../lumen/architecture.md#rendering-a-large-corpus) |

このリリースには、コントローラーの更新、リリースの保持、Netron React、および Prism の変更も含まれます。完全な一覧と以前のリリースについては、[リポジトリの変更履歴](https://github.com/omnitron-dev/omni/blob/v0.4.43/CHANGELOG.md)をお読みください。

## インストールとソースの照合 {#versioning-policy}

1. `npm ls @omnitron-dev/titan` でインストール済みのパッケージを確認します（アプリケーションで使用しているパッケージに置き換えてください）。
2. 対応する Git タグを開きます。マニフェストにはサポート対象のランタイムとピア依存関係の範囲が宣言されています。
3. **main** と記載されている変更については、依存する前に指定されたコミットを確認してください。**Design proposal** は、まだ実装作業が残っている仕様を示します。

### パッケージバージョンの揃え方 {#per-package-versioning}

Xec リリースワークフローは、リリースを準備する際に作成された **Unreleased** ノートをバージョン付きのセクションに昇格させます。リポジトリは、公開されるセットに対して単一のリリースバージョンを使用します。Xec や Kysera などの独立したプロジェクトには、それぞれ独自のリリース履歴があります。[リリースプロセス](./contributing.md#release-process)

### 1.0 未満の互換性 {#pre-10-exception}

1.0 未満のマイナーリリースでは、パブリックコントラクトが変更される場合があります。独立してデプロイされたサービスをアップグレードする際は、クライアントとサーバーを併せて確認してください。

## アップグレードの計画 {#upgrade-guides}

間のバージョンにおける変更履歴のエントリを読み、依存関係グラフを固定したうえで、プロジェクトで使用しているパスをテストしてください。ランタイムの更新には、互換性のあるアプリケーションビルドとテスト済みの復旧パスも必要です。[互換性](../reference/compatibility.md) · [ランタイムの更新](../omnitron/cli.md#local-runtime-updates)

### 破壊的変更の特定 {#breaking-change-communication}

アプリケーションが使用するパスについて、2 つのタグ間の変更履歴、パブリック宣言、および移行ノートを比較してください。[移行ガイド](../titan/migrations/index.md)では、具体的な移行手順と提案されている設計について説明しています。

### サポート状況の確認 {#support-windows}

ランタイム要件については、[互換性](../reference/compatibility.md)を参照してください。[セキュリティポリシー](./security.md#supported-versions)では、脆弱性報告の対象となるサポート済みリリースラインを定義しています。

## リリースのフォロー {#subscribe-to-releases}

### 公開日 {#release-cadence}

リリースの日付を確認するには Git タグを使用してください。[パッケージレジストリ](../getting-started/package-registry.md)には、移行されたアーカイブのインポート時刻が記録されています。リリースを比較する際は、正確なパッケージバージョンと整合性（integrity）を確認してください。

GitHub では[リリースアーカイブ](https://github.com/omnitron-dev/omni/releases)と [Atom フィード](https://github.com/omnitron-dev/omni/releases.atom)が提供されています。パッケージを個別に確認するには、`npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/` を実行してください。

### 関連リファレンス {#see-also}

[パッケージインデックス](../reference/packages.md)で役割別にパッケージを検索するか、[API インデックス](../reference/api-index.mdx)でパブリックシンボルを確認してください。
