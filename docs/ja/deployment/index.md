---
sidebar_position: 1
id: "ja/deployment/index"
slug: "/ja/docs/deployment"
title: "デプロイ"
description: "スタックの変更をプレビューし、各プロセスでリリースを検証して、新しい書き込みを保持したまま戻せる計画を立てます。"
locale: "ja"
canonicalId: "deployment/index"
canonicalSha256: "04c0e47799acb818"
---

# リリースをデプロイする {#deploy-a-release}

既存の Omnitron スタックの場合は、何かを停止する前に、インストール済みのリリースを特定して次のリリースをプレビューしてください。初回インストールの場合は、[ターゲットを選択](#choose-your-path)し、[プロジェクトとスタックを登録](../omnitron/projects.md)してください。

## 既存のスタックを確認する {#inspect-a-stack}

以下の例では、`example` がプロジェクト、`test` がスタックです。コントローラーに登録されている名前に置き換えてください。これらのコマンドは状態の読み取りのみを行います。

```bash
omnitron stack status example test
omnitron release status example
omnitron release list
```

| 証跡 | わかること | 次の確認事項 |
| --- | --- | --- |
| リリースカタログ | 利用可能なビルド | `omnitron release show` とリリース ID でマニフェストを開く |
| 選択済みリリース | コントローラーが実行しようとしているビルド | ノード、マニフェスト、実際のアプリケーションの世代を比較する |
| プロセスの健全性 | 現在応答している依存関係 | 通常のゲートウェイ経由でユーザー向けルートをテストする |

不完全な `release status` は終了コード `2` で終了します。結果を自動化で利用する前に、不足している証跡を解消してください。インストール済みアーカイブの確認については、[CLI リファレンス](../omnitron/cli.md#releases)でも説明しています。

## 変更をプレビューする {#preview-the-change}

[適格なリリース](../omnitron/releases.md#deploy-a-qualified-release)を選択してください。シェルの `RELEASE_ID` に、その正確なカタログ ID を設定します。Git コミットだけでは、ターゲットランタイム、マニフェスト、またはビルドチェックの成功を特定できません。

```bash
omnitron release show "$RELEASE_ID"
omnitron stack check-release example test "$RELEASE_ID"
omnitron stack start example test --release "$RELEASE_ID" --dry-run
```

コントローラーがアーカイブを取得する必要がある場合は、Console の **Fetch and verify** を使用するか、同じプロジェクト、スタック、リリース ID を指定して `omnitron stack prepare-release` を実行してください。準備処理ではカタログへの書き込みが発生する場合があります。完了後に確認を再度実行してください。

受け手、リリース、インフラストラクチャ、マイグレーション履歴、およびロールバック経路を確認してください。デプロイのレビューが必要な場合は、コントローラーから返された正確なアクションを使用します。選択が変更された場合やレビューの有効期限が切れた場合は、適用前に再確認してください。[起動と停止のルール](../omnitron/cli.md#stack-management)を参照してください。

## 起動を追跡する {#follow-the-launch}

Console でプロジェクトの **Deployments** ビューを開き、対象スタックを選択します。再試行の間も同じアクティビティを開いたままにしておきます。ターミナルからは、転送と実行中のアプリケーションを個別に確認してください。

```bash
omnitron stack progress example test
omnitron stack status example test
omnitron release status example
```

接続が切れた場合は、再試行する前に[受信側の証跡を確認](../omnitron/releases.md#remote-start-evidence)してください。意図したすべての世代が実行中になったら、受け手側でリリース ID、マニフェスト、レディネスを検証します。その後、ゲートウェイ経由で実際のリクエストをテストしてください。転送が完了しただけでは、配信が完了したことしか保証されません。

## デプロイ先を選択する {#choose-your-path}

| ターゲット | ここから開始 |
| --- | --- |
| Linux ホストまたは VM | [systemd での実行](./bare-metal.md) |
| 単一ホスト上のコンテナ | [Docker Compose](./docker.md) |
| 外部スケジューラを使用するクラスター | [Kubernetes](./kubernetes.md) |
| マネージドアプリケーションプラットフォーム | [PaaS](./paas.md) |

各プロセスには 1 つのオーナーを選択してください。外部プラットフォームがサービスを直接監視している場合は、そのサービスのロールアウトおよびロールバック制御を使用してください。

## 運用チェックリスト {#cross-cutting-concerns}

### 出荷するもの {#what-you-ship}

適格なアーカイブ、マニフェスト、プロジェクト宣言、静的アセットをまとめて保管してください。ソースコミット、プラットフォーム、ランタイムを記録します。リリースを移動する前に、[ビルドターゲットを検証](../omnitron/releases.md#match-the-execution-target)してください。

### ターゲット側で用意するもの {#what-you-provide-at-the-target}

[Node.js のバージョン](../getting-started/installation.md#prerequisites)、ディスク空き容量、および宣言された各データベース、キャッシュ、オブジェクトストアへのアクセスを確認してください。コンテナを置き換える前に、永続ボリュームの識別子を記録しておいてください。

### 環境変数 {#environment-variables--the-canonical-set}

| 設定 | スコープ |
| --- | --- |
| `OMNITRON_HOME` | インスタンスの状態。サービスとその CLI で同じディレクトリを使用してください。 |
| `OMNITRON_RELEASES_DIR` | 既存の絶対パスによる[リリース保存ディレクトリ](../omnitron/releases.md#choose-build-storage) |
| アプリケーション変数 | 各サービスの設定ソースおよび環境変数プレフィックスで定義されます |

### ログとメトリクス {#logs-and-metrics}

[ノードステータス](../omnitron/cli.md#check-a-running-node)を使用して、ロールのビルド、プロセス、および観測経過時間を照合します。アプリケーションログを、失敗したステージおよび同じ世代と比較してください。管理エンドポイントが正常であるだけでは、アプリケーションのレディネスを確認できません。

### シークレット {#secrets}

認証情報はリリースソース、ログ、デプロイ例に含めないでください。ターゲットのシークレットプロバイダーを設定し、サービスアカウントでのアクセスを検証してください。

### マイグレーション {#migrations}

[マイグレーション履歴](../omnitron/releases.md#inspect-migration-provenance)をライブスキーマと比較してください。中断と、新しい書き込み後の復旧をリハーサルしてください。`--infrastructure preserve` を指定した起動では、セットアップとマイグレーションがスキップされます。リリースがどちらか一方を必要とする場合は、レビュー済みの調整計画を使用してください。

### バックアップ {#backups}

`omnitron backup list` と `omnitron backup schedules` を確認してください。データベース、オーナー、タイムスタンプ、およびテスト済みの復元先を記録します。データベース引数を指定しない場合、`omnitron backup create` はローカルにプロビジョニングされたすべてのスタックデータベースを対象とします。[バックアップのスコープと復元チェック](../omnitron/cli.md#backups)を参照してください。

### リリース中の可用性 {#zero-downtime-deploys}

ワーカーのリロードとスタックのデプロイでは影響が異なります。停止が必要な場合は、`omnitron stack stop example test --dry-run` で停止をプレビューしてください。影響を受けるすべてのアプリケーションとコンテナを確認します。メンテナンスウィンドウを設定する前に、データベースの復旧、キャッシュの読み込み、依存関係プローブにかかる時間を確保してください。

### マルチリージョン {#multi-region}

1 つのターゲットから始めてください。別のリージョンを変更する前に、そのリリースと通常のリクエスト経路を検証します。リージョン間でのデータ共有方法と、どのコピーが書き込みを受け付けるかを文書化してください。

### オブザーバビリティチェックリスト {#observability-checklist}

- 各アプリケーションで選択済みリリースと実行中リリースを比較する。
- 複数のプローブにわたってプロセス世代と再起動回数が安定していることを確認する。
- 通常のイングレス経由で依存関係とユーザーリクエストを検証する。

### セキュリティチェックリスト {#security-checklist-deploy-time}

- 操作に対する受け手の識別子とアクセススコープを確認する。
- 管理インターフェースを意図した管理ネットワーク上に保つ。
- リリースダイジェストと復旧アーティファクトのソースを確認する。

### ロールバック {#rollback}

**現在の**スキーマと新しいレコードを読み取れる最後の適格なリリースを選択してください。そのリリース ID と現在の受け手を使用して[プレビュー](#preview-the-change)をやり直します。書き込みが破棄される場合は、テスト済みの互換復旧リリースを使用するか、処理を停止してデータ復旧計画を見直してください。

レビュー済みのアクションを適用し、[起動の検証](#follow-the-launch)を再度実行してください。従来のアプリケーション単位のコマンドは、デプロイとロールバックを拒否します。[CLI の動作を参照](../omnitron/cli.md#stack-deployment-and-rollback)してください。

## ターゲット別ガイドを手元に置く {#read-the-per-target-guides}

[Linux](./bare-metal.md#updating) ではサービスの更新について説明しています。[Kubernetes](./kubernetes.md#topology) では、どのコントローラーが各プロセスを所有するかを示しています。

## 関連項目 {#see-also}

- [リリースのビルドと確認](../omnitron/releases.md#build-and-inspect)
- [ノードとフリートのアーキテクチャ](../omnitron/architecture.md)
- [プロジェクトとスタックの操作](../omnitron/projects.md)
