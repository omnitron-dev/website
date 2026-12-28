---
sidebar_position: 3
id: "ja/community/changelog"
slug: "/ja/docs/community/changelog"
title: "リリースノート"
description: "Omnitronでリリースされた機能、対応するソースの確認場所、およびアップグレードの計画方法について説明します。"
locale: "ja"
canonicalId: "community/changelog"
canonicalSha256: "2f44954f8293062d"
---

# リリースノート {#release-notes}

[APIインデックス](../reference/api-index.mdx)では、[Omnitron 0.4.42](https://github.com/omnitron-dev/omni/tree/v0.4.42)に含まれる35のパッケージを網羅しています。
このページでは、セットアップ、アプリケーションコード、および運用に影響する主な変更点をまとめています。
すべてのリリース内容については、[完全な変更履歴](https://github.com/omnitron-dev/omni/blob/v0.4.42/CHANGELOG.md)をご覧ください。

## 0.4.42のリリース内容 {#where-to-find-release-notes}

- Lumen は共有コンポーネントがキャッシュを初期化する前にサーバーのスタイルを適用します。対話型のサンプルは必要に応じて読み込まれます。
- Netron React と Prism は、明示したアクセス範囲内で同時に発生した読み取り要求をまとめられます。Titan は要求の受け入れ状況をカウンターで示し、再試行までの待機時間を守ります。
- 管理者は CLI または Console でメトリクスと運用ログを個別に消去できます。 [`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- コールドスタート後にアプリを起動せずにローカルゲートウェイの変更を確認できます。 [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## 0.4.41のリリース内容 {#release-0-4-41}

| タスク | 確認事項 |
| --- | --- |
| 独立したデータオーナーを用いた追加型PostgreSQLマイグレーションのリハーサル | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) および `OmnitronProject`（`planPreservedMigration`、`preservedMigrationEnrollment`、`reviewPreservedMigration`、`applyPreservedMigration`、`preservedMigrationStatus`、`receivePreservedMigration`）は、専用のPostgreSQLデータオーナー（`OmnitronPreservedDataOwner`）に対して、ライターフェンシング、月次パーティションチェック、および永続的なリカバリレシートを伴う現行リリース、候補リリース、および互換性のあるリターンリリースを検証します。[`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) は同一SDKハンドラーへのリターンをステージングし、`reviewRegistryCliRelease` は過去のレジストリマイグレーションプログラムを検証します。 |
| コミット済みマイグレーション間でのオンラインPostgreSQL処理の実行 | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) に、1つのセッションアドバイザリロック、借用された `MigrationSqlClient`、借用されたKysely `db`、および `advisoryLockKey` を共有する `afterMigration` および `afterMigrationPrefix` コールバックが追加されました。`HardenedMigrationRunner.upTo(target)` は、指定したターゲットまで（境界を含む）のプレフィックスを適用します。 |
| ライブドキュメントと構造化レビューワークフローでの共同作業 | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) では、14個のマイグレーション（`lumen_001`–`lumen_014`）にわたって `LumenService` が38のRPCメソッドに拡張されました。再開可能なカーソル付きの範囲編集、リビジョン履歴と復元、アンカー付きディスカッションとメンション、提案、条件付きレビュールート／ステージ／クォーラム／リマインダー／エスカレーション／リバランシング、レビュー概要／分析ストリーム、個人受信トレイの既読レシート、およびマルチインスタンスのRedis選択同期（`createRedisLiveEditBus`）が含まれます。[Prismリサーチワークスペース](../frontend/prism/research.md)には、`CollaborativeResearchEditor`、`ResearchArticle`、`ResearchComparison`、`ResearchRouteBuilder`、`ResearchReviewDashboard`、`ResearchReviewInsights`、`ResearchNotificationCenter`、`ResearchInbox`、ビジュアルTipTap数式／テーブル、および `useKnowledgeNavigation` が追加されました。 |
| DOM選択範囲のMarkdownソースへのマッピングと数学的証明の代替案の追跡 | `@omnitron-dev/lumen-ast` に、正確なUTF-16ソース対テキスト投影を行う `projectTextRange` が追加され（[オーサリング](../lumen/authoring.md#programmatic-ast-and-ui)）、`@omnitron-dev/lumen` に `CorpusGraph` の数学的パブリケーションおよび複数証明サポートの再計算が追加されました（[Lumen概要](../lumen/overview.md#mathematical-publications)）。 |
| アクセス権失効時の古いキャッシュのクリア | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) は、最終的な401／403レスポンス時に通常のクエリエントリ、無限クエリエントリ、および `keepPreviousData` をすべてクリアし、`setError` 時に保留中の読み取りをキャンセルします。`@omnitron-dev/netron-browser/middleware`（および `@omnitron-dev/prism/netron`）は、`isAuthError` とともに `errorStatus` をエクスポートします。 |
| [Console](../omnitron/console.md) でのアラート、フロー、コンテナ、トレース、ダッシュボードのトリアージ | 統合されたアラートおよびフロー通知受信トレイ（`OmnitronAlerts.markNotificationsRead`、`OmnitronFlows.markNotificationsRead`、`daemon.inbox_changed`、Prism `NotificationCenter` および `ReviewDialog`）、アラートルールにおける楽観的リビジョンガード（`expectedRevision`）、コンテナアクション用の `expectedContainerId` バインディング、Logs-to-Tracesナビゲーション、プロジェクトおよびパイプラインの検索、古いReadiness情報の期限切れ処理、およびキーボードによるダッシュボード編集が追加されました。 |

## 0.4.40のリリース内容 {#release-0-4-40}

| タスク | 確認事項 |
| --- | --- |
| [Console](../omnitron/console.md#backups) でのバックアップとワークスペーススコープの確認 | サイドバーとコマンドパレットで、コントローラーとプロジェクトのタスクが5つのセクションにグループ化されました。新しい **Backups** ページ（`/backups`）では、カバレッジ、検索可能なアーカイブレコード、および操作レシートを確認できます。ノードのSSH宛先を編集すると、以前の認証情報がクリアされ、明示的な選択が必要になります。 |
| ローカルゲートウェイのLuaモジュールのリロード | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) は、2つのGitコミット間における1つの `lua/*.lua` の変更をライブマウントされたファイルと照合してレビューし、コンテナを維持したまま置換されたOpenRestyワーカーを検証します。 |
| 拒否されたダイレクトゲートウェイアップロードのリカバリ | 受信側は、登録済みのサービスアカウント（`0600`）として受信アーカイブを書き込み、公開前にファイルの同一性を検証します。[ゲートウェイのステージング](../omnitron/releases.md#prepare-gateway)では、拒否後にレビュー済みの静的ファイルのみの単一リトライがサポートされます。 |
| 中断されたバックエンドハンドオフの再開 | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) は、中断されたアクティベーションを読み取り専用で検査します。マネージドmacOSユーザーインストールでは、アンロードされたスーパービジョンを検証し、復元されたソースの終了後に [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement) をサポートします。 |
| [Titan](../titan/application/shutdown.md#appstop-options) におけるグレースフルシャットダウンのタイムアウト制限 | 直接呼び出される `app.stop({ timeout })` は、ドレイン、フック、シャットダウンタスク、破棄処理、Netronの停止、およびクリーンアップハンドラー全体で単一の単調増加（monotonic）デッドラインを共有します。 |
| UIにおけるフォーカスとスクロールの一貫した制御 | [Prism `MobileSidenav`](../frontend/prism/layouts.md#behaviour) は、デスクトップ表示に切り替わるとドロワーを閉じ、フォーカストラップとスクロールロックを解除します。[ナレッジグラフ](../frontend/prism/components.md#knowledgegraph)は、展開されたダイアログにタイトルからラベルを付け、フォーカスを「Expand」ボタンに戻します。[Lumenタブ](../lumen/architecture.md#static-html-and-selective-react-activation)は、ハイドレーション中もフォーカスされたパネルをアクティブに保ち、ポインター押下中のパネルの折りたたみを遅延させます。 |

## 0.4.39のリリース内容 {#release-0-4-39}

| タスク | 確認事項 |
| --- | --- |
| [Titanイベントバッチ](../titan/modules/events.mdx#transactions)のコミット | コミット時に各確認応答（acknowledgement）を待機し、失敗時に停止するようになりました。各バッチは1回のみ使用し、以前の効果を調整してください。 |
| 未保存の作業を開いたまま維持する | [Prismの更新通知](../frontend/prism/components.md#update-notices)では、新しいビルドとリソース読み込みの失敗が区別されます。[Console](../omnitron/console.md#publishing-console-updates) では、エディターを保持したままリロードを実行できます。 |
| 再起動の診断 | Readinessを確認する際は、[起動世代（launch generation）](../omnitron/console.md#which-launch)を参照してください。ログ履歴は複数の再起動をまたぐ場合があります。アクセスが拒否されると、該当するスナップショットはクリアされます。 |
| 初回描画（First Paint）の改善 | [Lumenレイアウト](../lumen/this-site.md#client-asset-url)は、フィンガープリント付きフォントをプリロードし、同一のCSS URLを共有できるようになりました。Prismは、アクティベーション前にサイドバー内のアクティブなページを適切な位置に配置します。 |
| 新しいブランチのレビュー | 単一の更新に対して[両方のソースリビジョンをピン留め](../omnitron/releases.md#published-source)します。登録済みのチェックアウトはそのまま維持されます。 |
| 以前のインフラストラクチャ証跡の検証 | [マウントチェック](../omnitron/backend-handoff.md#historical-mounts)では、同一のDocker観測情報を使用して完全な履歴レシートを検証できます。ネイティブ配信では、アーカイブの検証と展開の両方にバジェットが割り当てられます。 |

## 0.4.38のリリース内容 {#release-0-4-38}

| タスク | 変更点 |
| --- | --- |
| パッケージのインストール | ワークステーションやCIから[ログインなしでパッケージをダウンロード](../getting-started/package-registry.md)できるようになりました。パブリッシュには引き続きマネージドパブリッシャーが必要です。 |
| ローカルイベント配信の確認 | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) により、プロデューサーはアウトボックス項目を配信済みとしてマークする前に即時リスナーの完了を待機できます。コンシューマー側では引き続き重複処理への対応が必要です。 |
| ゲートウェイの更新 | レビュー済みの[ゲートウェイ変更](../omnitron/releases.md#prepare-gateway)により、互換性のあるホスト上で既存のOpenResty Luaモジュールを1つステージングできます。レビュー対象には、実行中のワーカー、両方のツリー、およびリターンリリースが含まれます。 |
| 失敗した起動の評価 | 保持されたデプロイパスは、最新のHTTPプローブ結果を確認します。キャッシュされた同じ失敗を複数回観測しても、ロールバックは承認されません。 |
| パブリケーションのリカバリ | GitHubリリースのみが欠落している場合は、修復する前に[元のリリースワークスペースを検証](./contributing.md#browser-approval-for-a-package-batch)してください。 |

## タスク別の最近の変更点 {#recent-changes}

- **0.4.37** では、Xecスタックの更新においてインフラストラクチャの保持がデフォルトになりました。既存のダイレクトゲートウェイは、切り替え前に新しい静的アセットをステージングできます。まず[リリース承認（admission）](../omnitron/releases.md)を確認してください。
- **0.4.35–0.4.36** では、レビュー済みのレジストリSDK移行と、アプリケーションの実行を継続しながらのロールバックスナップショットの準備機能が追加されました。
- **0.4.32** では、Lumenにキーボード操作可能なソースコピー機能が追加されました。Netron Reactには、マウントされたビューに対するクエリ削除およびキャッシュクリア機能が追加されました。

## 0.4.17のリリース内容 {#release-0-4-17}

| 領域 | ユーザーへの変更点 |
| --- | --- |
| アクセス復旧 | インストールオーナーはパスキーを登録し、ワンタイムコードをオフラインで保管できます。その後、ペアリングされたアプリケーションからオーナーのパスワードを置換し、以前のセッションを失効させることができます。[オーナーのリカバリ](../omnitron/auth-rbac.md#installation-owner-recovery) |
| プロジェクトSDK | リリースでアプリケーションとともにコミットされたSDKアーカイブを要求できるようになりました。ローカル開発後、`omnitron sdk vendored` でそのディストリビューションを復元し、`omnitron sdk status` でインストール済みファイルを検証できます。[SDKの選択](../omnitron/releases.md) |
| オブジェクトストレージ | S3コピーにおいて、Unicode、スペース、およびリテラルのパーセントエスケープを含むキーが保持されるようになりました。[ストレージ操作](../titan/modules/storage.md#operations) |

## 0.4.16のリリース内容 {#release-0-4-16}

| 領域 | ユーザーへの変更点 |
| --- | --- |
| リモートデプロイ | 接続が切断された場合、コントローラーは受信ノードの起動結果とチェック済みファイルを使用してリトライできます。部分的な起動では、すでにオンラインになっているアプリケーションが報告されます。[デプロイのリカバリ](../omnitron/releases.md) |
| ドキュメント | LumenはHTML、Markdown、PDF全体でテーブルヘッダーと列の配置を保持します。コードコメントは両方のテーマで視認性を保ちます。パンくずリストは最初にレンダリングされたページからアクティブなテーマに従います。[Lumen](../lumen/architecture.md) |
| Reactアプリケーション | Prismは、プロバイダーリストが再構築されても子コンポーネントの状態を保持します。Netronはデフォルトのメモリセッションをクライアントごとに分離し、Reactクライアントおよび認証プロバイダーにおいて明示的なブラウザストレージを尊重します。[React向けNetron](../frontend/netron/multi-backend.md) |
| 通知 | 起動中にRotifを閉じると、待機中のパブリッシャーが解放されます。マルチプロセスサブスクリプションでは、完全なチャネルパターンが保持されます。[Titan通知](../titan/modules/notifications.mdx) |

## 0.4.15のリリース内容 {#release-0-4-15}

| 目的 | 開始ポイント |
| --- | --- |
| 1つのプロジェクトで複数のエージェントと連携する | ルームを作成し、リーダーを選択して、ローカルアダプターを接続します。メンバーはメモを共有し、タスクの割り当てを受け取ることができます。[Agent Studio](../omnitron/studio.md#team-room) |
| 操作を自動化する | フローを描画し、サンプルイベントをプレビューして、アクティベーション前に次のリビジョンをレビューします。登録済みの別のコントローラーは、独自のレビュー用に非アクティブなドラフトを受信できます。[イベントフロー](../omnitron/flows.md) |
| ノードがストレージアラートを発生させた原因を調べる | Consoleで、アラートを報告したLinuxノードのRAIDおよびNVMeの観測情報を確認します。[ホストストレージの健全性](../omnitron/diagnostics.md#host-storage-health) |
| ドキュメントサイトを構築する | Lumenは並列レンダリング中にページ間で処理を一時譲渡し、レンダラーを読み込むことなく公開済みの世代を提供できます。[大規模コーパスのレンダリング](../lumen/architecture.md#rendering-a-large-corpus) |

本リリースには、コントローラーの更新、リリース保持、Netron React、およびPrismに関する変更も含まれます。完全な一覧および過去のリリースについては、[リポジトリのCHANGELOG](https://github.com/omnitron-dev/omni/blob/v0.4.42/CHANGELOG.md)をご覧ください。

## インストール環境とソースの対応を確認する {#versioning-policy}

1. `npm ls @omnitron-dev/titan` でインストール済みのパッケージを確認します（または、アプリケーションで使用しているパッケージ名に置き換えて実行します）。
2. 対応する Git タグを開きます。タグ内のマニフェストには、サポートされているランタイムおよびピア依存関係の範囲が宣言されています。
3. **main** と記載されている変更については、依存する前に記載のコミットを確認してください。**Design proposal** は、実装作業がまだ残っている仕様を示します。

### パッケージバージョンの整合性 {#per-package-versioning}

Xec のリリースワークフローは、リリースの準備時に、記述された **Unreleased** のノートをバージョン付きセクションへ昇格させます。このリポジトリでは、公開されるパッケージ一式に対して単一のリリースバージョンを使用しています。Xec や Kysera などの独立したプロジェクトには、それぞれ独自のリリース履歴があります。[リリースプロセス](./contributing.md#release-process)

### 1.0 未満の互換性 {#pre-10-exception}

1.0 未満のマイナーリリースでは、パブリックコントラクトが変更される場合があります。独立してデプロイされたサービスをアップグレードする際は、クライアントとサーバーを合わせて確認してください。

## アップグレードの計画 {#upgrade-guides}

間のバージョンの変更履歴エントリを読み、依存関係グラフを固定したうえで、プロジェクトで使用しているパスをテストしてください。ランタイムの更新には、互換性のあるアプリケーションビルドとテスト済みの復旧パスも必要です。[互換性](../reference/compatibility.md) · [ランタイムの更新](../omnitron/cli.md#local-runtime-updates)

### 破壊的変更の特定 {#breaking-change-communication}

アプリケーションで使用しているパスについて、2 つのタグ間の変更履歴、パブリック宣言、および移行ノートを比較してください。[移行ガイド](../titan/migrations/index.md)では、具体的な移行手順の説明と提案中の設計の特定を行っています。

### サポート状況の確認 {#support-windows}

ランタイム要件については、[互換性](../reference/compatibility.md)を参照してください。脆弱性報告の対象となるサポート中のリリースラインについては、[セキュリティポリシー](./security.md#supported-versions)で案内しています。

## リリースのフォロー {#subscribe-to-releases}

### 公開日 {#release-cadence}

リリースの日付を確認するには Git タグを使用してください。[パッケージレジストリ](../getting-started/package-registry.md)には、移行されたアーカイブのインポート時刻が記録されています。リリースを比較する際は、正確なパッケージバージョンと整合性を確認してください。

GitHub では、[リリースアーカイブ](https://github.com/omnitron-dev/omni/releases)および [Atom フィード](https://github.com/omnitron-dev/omni/releases.atom)が提供されています。パッケージを個別に確認するには、`npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/` を実行してください。

### 関連リファレンス {#see-also}

[パッケージインデックス](../reference/packages.md)から役割別にパッケージを探すか、[API インデックス](../reference/api-index.mdx)でパブリックシンボルを確認してください。
