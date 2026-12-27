---
sidebar_position: 3
id: "ja/community/changelog"
slug: "/ja/docs/community/changelog"
title: "リリースノート"
description: "Omnitron のリリース内容、対応するソースの確認方法、およびアップグレード計画の立て方を説明します。"
locale: "ja"
canonicalId: "community/changelog"
canonicalSha256: "8b146a36bbecab0d"
---

# リリースノート {#release-notes}

[API インデックス](../reference/api-index.mdx)では、[Omnitron 0.4.40](https://github.com/omnitron-dev/omni/tree/v0.4.40) に含まれる 35 個のパッケージを網羅しています。
このページでは、セットアップ、アプリケーションコード、および運用に影響する変更点を抜粋して紹介します。
すべてのリリース履歴については、[完全な変更履歴](https://github.com/omnitron-dev/omni/blob/v0.4.40/CHANGELOG.md)をご参照ください。

## 0.4.40 のリリース内容 {#where-to-find-release-notes}

| タスク | 確認ポイント |
| --- | --- |
| [Console](../omnitron/console.md#backups) でバックアップとワークスペース範囲を確認する | サイドバーとコマンドパレットでは、コントローラーおよびプロジェクトのタスクが 5 つのセクションにグループ化されました。新しい **Backups** ページ（`/backups`）では、カバレッジ、検索可能なアーカイブ記録、および操作レシートを確認できます。ノードの SSH 接続先を編集すると以前の認証情報がクリアされ、明示的な選択が必要になります。 |
| ローカルゲートウェイの Lua モジュールをリロードする | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) は、2 つの Git コミット間における 1 つの `lua/*.lua` の変更をマウント済みの実ファイルと照合してレビューし、コンテナを保持したまま入れ替え後の OpenResty ワーカーを検証します。 |
| 拒否されたダイレクトゲートウェイアップロードを復旧する | 受信側は、登録済みのサービスアカウント（`0600`）として受信アーカイブを書き込み、公開前にファイルの一貫性を検証します。[ゲートウェイのステージング](../omnitron/releases.md#prepare-gateway)では、拒否後にレビュー済みの静的アセットのみを対象とした単一リトライをサポートします。 |
| 中断されたバックエンドの引き継ぎを再開する | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) は、中断されたアクティベーションを読み取り専用で検査します。マネージド macOS ユーザーインストールでは、スーパービジョンのアンロード状態を確認し、復元されたソースの終了後に [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement) をサポートします。 |
| [Titan](../titan/application/shutdown.md#appstop-options) でグレースフルシャットダウンの期限を制限する | `app.stop({ timeout })` の直接呼び出しでは、ドレイン、フック、シャットダウンタスク、破棄処理、Netron の停止、およびクリーンアップハンドラー全体で 1 つの単調増加タイマーによる期限が共有されます。 |
| UI のフォーカスとスクロールの挙動を予測可能に保つ | [Prism `MobileSidenav`](../frontend/prism/layouts.md#behaviour) は、デスクトップ表示へ切り替わった際にドロワーを閉じ、フォーカストラップとスクロールロックを解除します。[ナレッジグラフ](../frontend/prism/components.md#knowledgegraph)は、展開ダイアログにタイトルからラベルを付与し、閉じた後は Expand ボタンにフォーカスを戻します。[Lumen タブ](../lumen/architecture.md#static-html-and-selective-react-activation)は、ハイドレーション中もフォーカスされたパネルをアクティブに保ち、ポインター押下中のパネル折りたたみを遅延させます。 |

## 0.4.39 のリリース内容 {#release-0-4-39}

| タスク | 確認ポイント |
| --- | --- |
| [Titan イベントバッチ](../titan/modules/events.mdx#transactions)をコミットする | コミットは各確認応答（acknowledgement）を待機し、失敗時に停止するようになりました。各バッチは 1 回のみ使用し、先行する影響を調整してください。 |
| 未保存の作業を開いたまま維持する | [Prism 更新通知](../frontend/prism/components.md#update-notices)は、新しいビルドとリソース読み込みの失敗を区別します。[Console](../omnitron/console.md#publishing-console-updates) では、エディターを保持したままリロードを実行できます。 |
| 再起動を診断する | Readiness を確認する際は[起動世代（launch generation）](../omnitron/console.md#which-launch)を使用してください。ログ履歴は再起動をまたいで保持される場合があります。アクセス拒否時には影響を受けるスナップショットがクリアされます。 |
| 初回描画（First Paint）を改善する | [Lumen レイアウト](../lumen/this-site.md#client-asset-url)では、フィンガープリント付きフォントのプリロードと同一 CSS URL の共有が可能になりました。Prism はアクティベーション前にサイドバー内のアクティブページの位置を調整します。 |
| 新しいブランチをレビューする | 単一の更新に対して[両方のソースリビジョンをピン留め](../omnitron/releases.md#published-source)できます。登録済みのチェックアウトはそのまま維持されます。 |
| 過去のインフラストラクチャ証跡を検証する | [マウントチェック](../omnitron/backend-handoff.md#historical-mounts)では、同じ Docker 観測結果を使用して完全な履歴レシートを検証できるようになりました。ネイティブ配信では、アーカイブの検証と展開の両方に時間予算が設定されます。 |

## 0.4.38 のリリース内容 {#release-0-4-38}

| タスク | 変更内容 |
| --- | --- |
| パッケージをインストールする | ワークステーションや CI から[ログインなしでパッケージをダウンロード](../getting-started/package-registry.md)できるようになりました。公開には引き続きマネージドパブリッシャーが必要です。 |
| ローカルイベント配信を確認する | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) により、プロデューサーはアウトボックス項目を配信済みとしてマークする前に即時リスナーの完了を待機できます。コンシューマー側では引き続き重複処理が必要です。 |
| ゲートウェイを更新する | レビュー済みの[ゲートウェイ変更](../omnitron/releases.md#prepare-gateway)により、互換性のあるホスト上で既存の OpenResty Lua モジュールを 1 つステージングできます。レビューには実行中のワーカー、新旧両方のツリー、およびロールバック先リリースが含まれます。 |
| 起動失敗を評価する | 保持されたデプロイパスでは、最新の HTTP プローブ結果が確認されます。同じキャッシュ済みエラーを複数回観測しても、ロールバックの承認条件にはなりません。 |
| 公開処理を復旧する | GitHub リリースのみが欠落している場合は、修復を行う前に[元のリリースワークスペースを検証](./contributing.md#browser-approval-for-a-package-batch)してください。 |

## タスク別の最近の変更 {#recent-changes}

- **0.4.37** では、Xec スタック更新におけるインフラストラクチャ保持がデフォルトになりました。既存のダイレクトゲートウェイは、切り替え前に新しい静的アセットをステージングできます。まず[リリースアドミッション](../omnitron/releases.md)を確認してください。
- **0.4.35–0.4.36** では、レビュー済みのレジストリ SDK 移行およびアプリケーションを実行し続けながら行うロールバックスナップショットの準備機能が追加されました。
- **0.4.32** では、Lumen にキーボード操作可能なソースコピー機能が追加されました。Netron React には、マウントされたビューに対するクエリ削除とキャッシュクリア機能が追加されました。

## 0.4.17 のリリース内容 {#release-0-4-17}

| 領域 | 主な変更点 |
| --- | --- |
| アクセス復旧 | インストール所有者はパスキーを登録し、使い捨てコードをオフラインで保管できます。その後、ペアリングされたアプリケーションから所有者のパスワードを置き換え、以前のセッションを取り消すことができます。[所有者の復旧](../omnitron/auth-rbac.md#installation-owner-recovery) |
| プロジェクト SDK | リリースでアプリケーションと共にコミットされた SDK アーカイブを要求できるようになりました。ローカル開発後は `omnitron sdk vendored` でそのディストリビューションを復元し、`omnitron sdk status` でインストール済みファイルを検証してください。[SDK の選択](../omnitron/releases.md) |
| オブジェクトストレージ | S3 コピーにおいて、Unicode、スペース、およびリテラルのパーセントエスケープを含むキーが保持されるようになりました。[ストレージ操作](../titan/modules/storage.md#operations) |

## 0.4.16 のリリース内容 {#release-0-4-16}

| 領域 | 主な変更点 |
| --- | --- |
| リモートデプロイ | 接続が切断された際、コントローラーは受信側ノードの起動結果と検証済みファイルを使用してリトライできます。部分的な起動では、すでにオンラインになっているアプリケーションが報告されます。[デプロイの復旧](../omnitron/releases.md) |
| ドキュメント | Lumen は HTML、Markdown、および PDF 全体でテーブルのヘッダーと列の配置を保持します。コードコメントは両方のテーマで読みやすさが維持されます。パンくずリストは最初にレンダリングされるページからアクティブなテーマに追従します。[Lumen](../lumen/architecture.md) |
| React アプリケーション | Prism はプロバイダーリストが再構築された際も子コンポーネントの状態を保持します。Netron はデフォルトのメモリセッションをクライアントごとに分離し、React クライアントおよび認証プロバイダーで明示的なブラウザーストレージを尊重します。[React 向け Netron](../frontend/netron/multi-backend.md) |
| 通知 | 起動中に Rotif を閉じると、待機中のパブリッシャーが解放されます。マルチプロセスサブスクリプションでは完全なチャネルパターンが保持されます。[Titan 通知](../titan/modules/notifications.mdx) |

## 0.4.15 のリリース内容 {#release-0-4-15}

| 目的 | 参照先 |
| --- | --- |
| 1 つのプロジェクトで複数のエージェントと作業する | ルームを作成し、リードを選択してローカルアダプターを接続します。メンバーはメモを共有し、タスクを引き受けることができます。[Agent Studio](../omnitron/studio.md#team-room) |
| 操作を自動化する | フローを描画し、サンプルイベントをプレビューして、有効化前に次のリビジョンをレビューします。登録済みの別コントローラーが独自のレビュー用に非アクティブなドラフトを受信することもできます。[イベントフロー](../omnitron/flows.md) |
| ノードがストレージアラートを発生させた原因を調べる | 報告元の Linux ノードの RAID および NVMe の観測結果を Console で調査します。[ホストストレージの健全性](../omnitron/diagnostics.md#host-storage-health) |
| ドキュメントサイトを構築する | Lumen は並列レンダリング中にページ間で制御を譲り（yield）、レンダラーを読み込むことなく公開済みの世代を配信できます。[大規模コーパスのレンダリング](../lumen/architecture.md#rendering-a-large-corpus) |

このリリースには、コントローラーの更新、リリース保持、Netron React、および Prism の変更も含まれています。完全な一覧および過去のリリースについては、[リポジトリの変更履歴](https://github.com/omnitron-dev/omni/blob/v0.4.40/CHANGELOG.md)をお読みください。

## インストール環境とソースコードを照合する {#versioning-policy}

1. `npm ls @omnitron-dev/titan`（またはアプリケーションで使用しているパッケージ名に置き換えたコマンド）でインストール済みパッケージを確認します。
2. 対応する Git タグを開きます。そのマニフェストに、サポート対象のランタイムとピア依存関係の範囲が宣言されています。
3. **main** として記載されている変更については、依存する前に指定されたコミットを確認してください。**Design proposal** は、実装作業がまだ残っている仕様を示します。

### パッケージバージョンの整合性 {#per-package-versioning}

Xec のリリースワークフローは、リリース準備時に作成された **Unreleased** ノートをバージョン付きセクションに昇格させます。このリポジトリでは、公開パッケージ群に対して 1 つのリリースバージョンを使用します。Xec や Kysera などの独立したプロジェクトには、それぞれ独自のリリース履歴があります。[リリースプロセス](./contributing.md#release-process)

### 1.0 未満のバージョンにおける互換性 {#pre-10-exception}

1.0 未満のマイナーリリースでは、パブリックコントラクトが変更される場合があります。独立してデプロイされるサービスをアップグレードする際は、クライアントとサーバーを合わせて確認してください。

## アップグレード計画を立てる {#upgrade-guides}

間のバージョンの変更履歴エントリを読み、依存関係グラフを固定したうえで、プロジェクトで使用している実行パスを検証してください。ランタイムの更新には、互換性のあるアプリケーションビルドとテスト済みの復旧パスも必要です。[互換性](../reference/compatibility.md) · [ランタイムの更新](../omnitron/cli.md#local-runtime-updates)

### 破壊的変更を特定する {#breaking-change-communication}

アプリケーションが使用しているパスについて、2 つのタグ間の変更履歴、パブリック宣言、および移行ノートを比較してください。[移行ガイド](../titan/migrations/index.md)では、具体的な移行手順と提案中の設計について説明しています。

### サポート状況を確認する {#support-windows}

ランタイム要件については、[互換性](../reference/compatibility.md)を参照してください。脆弱性報告の対象となるサポート中のリリースラインは、[セキュリティポリシー](./security.md#supported-versions)に記載されています。

## リリースを追跡する {#subscribe-to-releases}

### 公開日 {#release-cadence}

リリースの公開時期の特定には Git タグを使用してください。[パッケージレジストリ](../getting-started/package-registry.md)には、移行されたアーカイブのインポート時刻が記録されています。リリースを比較する際は、正確なパッケージバージョンと整合性（integrity）を確認してください。

GitHub では[リリースアーカイブ](https://github.com/omnitron-dev/omni/releases)と [Atom フィード](https://github.com/omnitron-dev/omni/releases.atom)が提供されています。パッケージを個別に確認するには、`npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/` を実行してください。

### 関連リファレンス {#see-also}

役割からパッケージを探すには[パッケージインデックス](../reference/packages.md)を、パブリックシンボルを調べるには [API インデックス](../reference/api-index.mdx)をご参照ください。
