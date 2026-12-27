---
sidebar_position: 3
id: "ja/community/changelog"
slug: "/ja/docs/community/changelog"
title: "リリースノート"
description: "Omnitron でリリースされた変更内容、対応するソースコードの確認方法、およびアップグレード計画の立て方を説明します。"
locale: "ja"
canonicalId: "community/changelog"
canonicalSha256: "75ff28cdcdad8bd1"
---

# リリースノート {#release-notes}

[API インデックス](../reference/api-index.mdx)では、[Omnitron 0.4.39](https://github.com/omnitron-dev/omni/tree/v0.4.39) に含まれる 35 個のパッケージを網羅しています。
このページでは、セットアップ、アプリケーションコード、および運用に影響する主な変更点を紹介します。
すべてのリリースの詳細は、[変更履歴の全文](https://github.com/omnitron-dev/omni/blob/v0.4.39/CHANGELOG.md)をご参照ください。

## 0.4.39 のリリース内容 {#where-to-find-release-notes}

| タスク | 確認ポイント |
| --- | --- |
| [Titan イベントバッチ](../titan/modules/events.mdx#transactions)をコミットする | コミット時に各確認応答（acknowledgement）を待機し、失敗時は停止するようになりました。各バッチは 1 回だけ使用し、それ以前の副作用を調整してください。 |
| 未保存の作業を開いたまま維持する | [Prism の更新通知](../frontend/prism/components.md#update-notices)では、新しいビルドとリソース読み込みの失敗を区別します。[Console](../omnitron/console.md#publishing-console-updates) はエディターを保持したままリロードを提供します。 |
| 再起動を診断する | Readiness の確認時には[起動世代（launch generation）](../omnitron/console.md#which-launch)を使用してください。ログ履歴は再起動をまたいで保持される場合があります。アクセス拒否が発生すると、影響を受けるスナップショットがクリアされます。 |
| 初回描画（First Paint）を改善する | [Lumen レイアウト](../lumen/this-site.md#client-asset-url)はフィンガープリント付きフォントをプリロードし、同一の CSS URL を共有できます。Prism は有効化前にサイドバー内のアクティブページの位置を調整します。 |
| より新しいブランチをレビューする | 1 回の更新に対して[両方のソースリビジョンを固定](../omnitron/releases.md#published-source)できます。登録済みのチェックアウトはそのまま維持されます。 |
| 以前のインフラストラクチャ証跡を検証する | [マウントチェック](../omnitron/backend-handoff.md#historical-mounts)により、同じ Docker 観測結果を使用して完全な履歴レシートを検証できます。ネイティブ配信ではアーカイブ検証と展開の両方にバジェットを設定します。 |

## 0.4.38 のリリース内容 {#release-0-4-38}

| タスク | 変更内容 |
| --- | --- |
| パッケージをインストールする | ワークステーションおよび CI から[ログインなしでパッケージをダウンロード](../getting-started/package-registry.md)できるようになりました。公開には引き続きマネージドパブリッシャーが必要です。 |
| ローカルイベントの配信を確認する | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) により、プロデューサーはアウトボックス項目を配信済みとしてマークする前に即時リスナーの完了を待機できます。コンシューマー側では引き続き重複への対応が必要です。 |
| ゲートウェイを更新する | レビュー済みの[ゲートウェイ変更](../omnitron/releases.md#prepare-gateway)により、互換性のあるホスト上に既存の OpenResty Lua モジュールを 1 つステージングできます。レビューには実行中のワーカー、両方のツリー、およびロールバック先リリースが含まれます。 |
| 失敗した起動を評価する | 保持されたデプロイパスは最新の HTTP プローブ結果を確認します。同じキャッシュ済み失敗が複数回発生しても、それだけではロールバックは承認されません。 |
| 公開を復旧する | GitHub リリースのみが欠落している場合は、修復する前に[元のリリースワークスペースを検証](./contributing.md#browser-approval-for-a-package-batch)してください。 |

## タスク別の最近の変更 {#recent-changes}

- **0.4.37** では、Xec スタック更新においてインフラストラクチャの保持がデフォルトになりました。既存のダイレクトゲートウェイは、切り替え前に新しい静的アセットをステージングできます。まず[リリースアドミッション](../omnitron/releases.md)をご確認ください。
- **0.4.35–0.4.36** では、レビュー済みのレジストリ SDK 移行と、アプリケーションの実行を継続したままロールバックスナップショットを準備する機能が追加されました。
- **0.4.32** では、Lumen にキーボード操作可能なソースコピー機能が追加されました。Netron React には、マウントされたビューに対するクエリ削除およびキャッシュクリア機能が追加されました。

## 0.4.17 のリリース内容 {#release-0-4-17}

| 領域 | ユーザーへの変更点 |
| --- | --- |
| アクセス復旧 | インストール所有者はパスキーを登録し、ワンタイムコードをオフラインで保管できます。これにより、ペアリングされたアプリケーションが所有者のパスワードを置き換え、以前のセッションを取り消せるようになります。[所有者の復旧](../omnitron/auth-rbac.md#installation-owner-recovery) |
| プロジェクト SDK | リリースでは、アプリケーションと一緒にコミットされた SDK アーカイブを必須とすることができます。ローカル開発の後は `omnitron sdk vendored` でそのディストリビューションを復元し、`omnitron sdk status` でインストール済みファイルを検証してください。[SDK の選択](../omnitron/releases.md) |
| オブジェクトストレージ | S3 コピーにおいて、Unicode、スペース、およびリテラルのパーセントエスケープを含むキーが保持されるようになりました。[ストレージ操作](../titan/modules/storage.md#operations) |

## 0.4.16 のリリース内容 {#release-0-4-16}

| 領域 | ユーザーへの変更点 |
| --- | --- |
| リモートデプロイ | 接続が切断された場合、コントローラーは受信ノードの起動結果と検証済みファイルを使用して再試行できます。部分的な起動の場合は、すでにオンラインになっているアプリケーションを報告します。[デプロイの復旧](../omnitron/releases.md) |
| ドキュメント | Lumen は HTML、Markdown、および PDF 全体でテーブルヘッダーと列の配置を保持します。コードコメントは両方のテーマで視認性が保たれます。パンくずリストは、最初にレンダリングされるページからアクティブなテーマに従います。[Lumen](../lumen/architecture.md) |
| React アプリケーション | Prism はプロバイダーリストが再構築されても子コンポーネントの状態を保持します。Netron はクライアントごとにデフォルトのメモリセッションを分離し、React クライアントおよび認証プロバイダーで明示的なブラウザーストレージを尊重します。[React 向け Netron](../frontend/netron/multi-backend.md) |
| 通知 | 起動中に Rotif を閉じると、待機中のパブリッシャーが解放されます。マルチプロセスサブスクリプションでは完全なチャネルパターンが保持されます。[Titan 通知](../titan/modules/notifications.mdx) |

## 0.4.15 のリリース内容 {#release-0-4-15}

| 目的 | 参照先 |
| --- | --- |
| 1 つのプロジェクトで複数のエージェントと連携したい場合 | ルームを作成し、リードを選択してローカルアダプターを接続します。メンバーはメモを共有したりタスクを引き受けたりできます。[Agent Studio](../omnitron/studio.md#team-room) |
| 運用を自動化したい場合 | フローを描画し、サンプルイベントをプレビューして、有効化前に次のリビジョンをレビューできます。登録済みの別のコントローラーは、独自のレビュー用に非アクティブなドラフトを受信できます。[イベントフロー](../omnitron/flows.md) |
| ノードがストレージアラートを発生させた理由を調べたい場合 | 報告元の Linux ノードの RAID および NVMe 観測結果を Console で確認します。[ホストストレージの健全性](../omnitron/diagnostics.md#host-storage-health) |
| ドキュメントサイトを構築したい場合 | Lumen は並列レンダリング中にページ間で制御を譲り、レンダラーを読み込むことなく公開済み世代を提供できます。[大規模コーパスのレンダリング](../lumen/architecture.md#rendering-a-large-corpus) |

このリリースには、コントローラーの更新、リリースの保持、Netron React、および Prism の変更も含まれています。完全な一覧と以前のリリースについては、[リポジトリの変更履歴](https://github.com/omnitron-dev/omni/blob/v0.4.15/CHANGELOG.md)をご覧ください。

## インストールとソースコードの照合 {#versioning-policy}

1. `npm ls @omnitron-dev/titan`（またはアプリケーションで使用しているパッケージ名に置き換えたコマンド）でインストール済みのパッケージを確認します。
2. 対応する Git タグを開きます。そのマニフェストに、サポートされているランタイムおよびピア依存関係の範囲が宣言されています。
3. **main** として記載されている変更については、依存する前に指定されたコミットを確認してください。**Design proposal** は、まだ実装作業が残っている仕様を示します。

### パッケージバージョンの整合方法 {#per-package-versioning}

Xec のリリースワークフローは、リリースを準備する際に記述された **Unreleased** ノートをバージョン付きセクションへ昇格させます。リポジトリでは、公開されるパッケージ群に対して単一のリリースバージョンを使用します。Xec や Kysera などの独立したプロジェクトには、それぞれ独自のリリースの履歴があります。[リリースプロセス](./contributing.md#release-process)

### 1.0 未満の互換性 {#pre-10-exception}

1.0 未満のマイナーリリースでは、パブリックコントラクトが変更される可能性があります。独立してデプロイされるサービスをアップグレードする場合は、クライアントとサーバーを併せて確認してください。

## アップグレードの計画 {#upgrade-guides}

間のバージョンの変更履歴エントリを読み、依存関係グラフを固定したうえで、プロジェクトが使用するパスをテストしてください。ランタイムの更新には、互換性のあるアプリケーションビルドとテスト済みの復旧パスも必要です。[互換性](../reference/compatibility.md) · [ランタイムの更新](../omnitron/cli.md#local-runtime-updates)

### 破壊的変更の特定 {#breaking-change-communication}

アプリケーションが使用するパスについて、2 つのタグ間の変更履歴、パブリック宣言、および移行ノートを比較してください。[移行ガイド](../titan/migrations/index.md)では、具体的な移行手順や提案中の設計について説明しています。

### サポートの確認 {#support-windows}

ランタイム要件については、[互換性](../reference/compatibility.md)を参照してください。脆弱性報告の対象となるサポート中のリリースラインは、[セキュリティポリシー](./security.md#supported-versions)に記載されています。

## リリースのフォロー {#subscribe-to-releases}

### 公開日 {#release-cadence}

リリースの日付を確認するには Git タグを使用してください。[パッケージレジストリ](../getting-started/package-registry.md)には、移行されたアーカイブのインポート日時が記録されています。リリースを比較する際は、正確なパッケージバージョンと整合性を確認してください。

GitHub では[リリースアーカイブ](https://github.com/omnitron-dev/omni/releases)および [Atom フィード](https://github.com/omnitron-dev/omni/releases.atom)を提供しています。パッケージを個別に確認するには、`npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/` を実行してください。

### 関連リファレンス {#see-also}

パッケージを役割別に探すには[パッケージインデックス](../reference/packages.md)を、パブリックシンボルを調べるには [API インデックス](../reference/api-index.mdx)をご参照ください。
