---
sidebar_position: 5
id: "ja/deployment/bare-metal"
slug: "/ja/docs/deployment/bare-metal"
title: "systemd を使用した Linux"
description: "Linux ホストまたは VM 上で、サービススコープの特定、監視の準備、およびリリースの検証を行います。"
locale: "ja"
canonicalId: "deployment/bare-metal"
canonicalSha256: "5bc3f717f9eaaa90"
---

# systemd を使用して Linux 上で Omnitron を実行する {#run-omnitron-on-linux-with-systemd}

まず、サービスアカウントとそのインスタンスディレクトリを確認します。既存のホストでは、ユニット、ランタイム、またはアプリケーションの選択を変更する前に、現在のインストール状態を点検してください。リカバリに備えて、現在のロールビルドとアプリケーションリリース ID は保持しておきます。

## トポロジー {#topology}

[レジデントモード](../omnitron/architecture.md#component-map)では、systemd が owner と guardian を監視します。guardian は backend を監視します。owner はアプリケーションプロセスを実行し、互換性のある backend ハンドオフの間もアプリケーションプロセスを継続稼働させることができます。

```mermaid
flowchart TB
  OS[systemd] --> Owner
  OS --> Guardian
  Guardian --> Backend
  Backend -->|management requests| Owner
  Owner --> Applications
```

実際のモードは `omnitron status` で確認してください。スタンドアロンデーモンは単一のサービスを持つ場合があります。インストール環境から報告されるロール情報を使用してください。

## 前提条件 {#prerequisites}

- CLI およびアプリケーションの[ランタイム要件](../getting-started/installation.md#prerequisites)を確認してください。
- アカウントと永続的なインスタンスディレクトリを選択してください。そのインスタンスを点検する際は、同じ `OMNITRON_HOME` を使用します。
- 新しいランタイム、保持されているリリース、およびリカバリデータ用のディスク空き容量を確認してください。サービスアカウントがアプリケーション設定を読み取れることも確認します。

```bash
node --version
omnitron --version
omnitron service status
```

## ビルドの配信 {#ship-the-build}

互換性のあるターゲット上でアプリケーションをビルドし、適格性を検証します。コントローラー上で[リリースを準備](../omnitron/releases.md#deploy-a-qualified-release)し、その受信先を検証してください。アプリケーションリリースと Omnitron ランタイムは、それぞれ個別の識別子と更新手順を持っています。

## サービススコープの選択 {#systemd-unit}

| スコープ | ユニットディレクトリ | 運用境界 |
| --- | --- | --- |
| `user` | `~/.config/systemd/user/` | サービスアカウントのユーザーマネージャーによって管理 |
| `system` | `/etc/systemd/system/` | 管理者によるレビューを伴うホストレベルのインストール |

シールド済みランタイムが選択された既存のレジデントインストールでは、目的のスコープ配下に提案するサービス定義を準備します。この例ではユーザーマネージャーを使用します。準備処理はプランを書き込むだけで、実行中のプロセスには影響を与えません。

```bash
omnitron service install --scope user --prepare
```

ランタイムのハッシュ、スコープ、およびインスタンス識別子を確認してください。個別に選択された owner は backend の要件を満たしている必要があります。クリーンな Debian または Ubuntu x86-64 ホストの場合は、コントローラー上で `pnpm exec xec publish-initial-runtime` を使用して検証済みの Linux x64 `v24.10.0` ディストリビューションを公開し、Console で **Nodes → Install Omnitron** を実行できます（これにより `/var/lib/omnitron-node` にロックされた `omnitron` アカウントが作成され、不足している OS パッケージがインストールされ、systemd linger と両方の `/etc/systemd/system` ユニットが有効化され、3 つのロールすべてが検証され、ターゲット上に Node、npm、またはチェックアウトを必要とせずにマネージド更新が登録されます）。あるいは、空の Linux ホストを手動で専用アカウントのレジデントシステムスレーブとしてセットアップする場合は、レジデントスレーブポリシーのみを初期化し（`omnitron service initialize-system-slave --check` の後に `<review>`）、`omnitron service install --scope system --prepare` を実行して、最初のプライベート監視レコードを公開します（`omnitron service publish-initial-system-plan --check` の後に `<review>`）。その後、root 管理者がクリーンな環境で `omnitron service system-pair-initial review|install|observe --publication <base64url>` を使用して停止状態の `/etc/systemd/system` ユニットペアをレビューおよびインストールします。Docker やワークロードが存在しない未構成の初期システムスレーブでは、Docker またはワークロードが導入されるまで `omnitron health` は Docker を `not-required` として報告します。サービスアカウント用に rootless Docker がすでに実行されている場合、最初のシステム準備時に検証済みの `DOCKER_HOST` ソケットが記録されます。専用の Linux アカウントおよび管理者の手順については、[サービス準備とシステムペア](../omnitron/cli.md#omnitron-service-installuninstallstatus)および [Linux システムデリバリー](../omnitron/cluster.md#linux-system-delivery)を参照してください。

## 有効化と検証 {#enable--start}

上記のユーザースコープでは、インストールに `omnitron service install --scope user` を使用します。プランをレビューし、必要なシャットダウンをすべて完了してからインストールしてください。準備時に owner ハッシュを指定した場合は、インストール時にも同じハッシュを指定します。受け入れが完了するまで、以前のプランとランタイムは利用可能な状態で保持してください。

同じアカウントで結果を読み戻して確認してください。

```bash
omnitron service status
omnitron status
systemctl --user status omnitron-owner.service omnitron-daemon.service
```

システムスコープの場合は、`--user` を付けずにシステムマネージャーを点検します。owner、guardian、および backend のコミットがプランと一致していることを確認してください。アプリケーションを変更する前に、欠落している、または古い owner の観測状態があれば調査してください。

## データベースのセットアップ {#database-setup}

各サービスが使用するデータベースとボリュームを特定します。稼働中のスキーマを[マイグレーション履歴](../omnitron/releases.md#inspect-migration-provenance)と比較してください。スキーマ変更を受け入れる前に、分離されたコピーに対してリカバリをテストします。

## リバースプロキシ {#reverse-proxy-nginx}

パブリックホスト名を目的のアプリケーションゲートウェイにルーティングします。管理リスナーは非公開のままにしてください。パブリックルート経由の通常のユーザーリクエストと、各依存関係に対する個別のレディネスチェックを検証します。

## TLS 証明書 {#tls-via-lets-encrypt}

Ingress 用に設定された証明書プロバイダーを使用します。プロキシの変更後は、ホストの外部からホスト名、証明書チェーン、および更新パスを確認してください。

## 更新 {#updating}

| 変更対象 | 手順 |
| --- | --- |
| アプリケーションコード | [リリースのレビューと起動](./index.md#preview-the-change) |
| backend のみ | [ロールの識別子とハンドオフ](../omnitron/architecture.md#component-map)を確認し、アプリケーションの世代が維持されることを検証する |
| owner または guardian | ロールを置き換える前に、サービス定義、ダウンタイム、保持データ、および切り戻しプランをレビューする |

管理接続が切断された場合は、2 つ目の変更を発行する前に[既存の試行を点検](../omnitron/releases.md#remote-start-evidence)してください。新しい owner では、選択されたアプリケーションアーティファクトの検証または再インストールが必要になる場合があります。受信先でデプロイメントを確認してください。

## バックアップ {#backups}

各データベースを担当するデーモン上で、[スケジュールと実際のバックアップ結果](../omnitron/cli.md#backups)を確認します。リカバリプランには外部ボリュームも含めてください。リリースの切り替えだけではデータベースの内容を復元することはできません。

## マルチサーバーフリート {#multi-server-fleet}

各ホストで[リモートステータスチェック](../omnitron/cli.md#check-a-running-node)を実行し、現在のロールを記録します。登録済みノード全体でのランタイム変更には、[Fleet ワークフロー](../omnitron/cli.md#fleet-operations)を使用してください。

## モニタリング {#monitoring}

登録済みのプロジェクトとスタックについて、サービスの状態を `omnitron stack status example test` と比較します。アプリケーションログとジャーナルで同じ時間帯を確認してください。ユーザーサービスの場合は、次のコマンドを実行します。

```bash
journalctl --user -u omnitron-owner.service -u omnitron-daemon.service --since "15 minutes ago"
```

## ファイアウォール {#firewall}

このホスト上の実際のリスナーと許可されたクライアントを棚卸しします。意図した Ingress のみが公開アクセス可能であり、管理ルートがコントローラーから機能することを検証してください。

## ハードニングチェックリスト {#hardening-checklist}

- サービス識別子と、その状態ファイルおよび認証情報ファイルのパーミッションを確認してください。
- アプリケーションアーカイブやログにシークレットを含めないでください。
- 保持されているランタイムと以前のリリースが引き続き利用可能であることを検証してください。
- デプロイ後にユーザーが書き込んだはずのデータを使用して、リカバリのテストを実施してください。

## Linux ホストを選択すべき場合 {#when-bare-metal-beats-dockerk8s}

チームがホスト、ストレージ、Ingress、およびリカバリを管理している場合は、このモデルを選択してください。スケジューラがすでにアプリケーションレプリカを管理している場合は、それらのワークロードに対してはそのスケジューラのライフサイクル制御およびヘルスチェック機能を使用してください。

## 関連項目 {#see-also}

- [デプロイメントチェックリスト](./index.md)
- [プロジェクトおよびスタック操作](../omnitron/projects.md)
- [バックアップとデータリカバリ](../omnitron/cli.md#backups)
