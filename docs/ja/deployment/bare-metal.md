---
sidebar_position: 5
id: "ja/deployment/bare-metal"
slug: "/ja/docs/deployment/bare-metal"
title: "systemd を使用した Linux 環境"
description: "Linux ホストまたは VM 上で、サービススコープの特定、監視（スーパービジョン）の準備、およびリリースの検証を行います。"
locale: "ja"
canonicalId: "deployment/bare-metal"
canonicalSha256: "125650e0c4ff128a"
---

# systemd を使用して Linux 上で Omnitron を実行する {#run-omnitron-on-linux-with-systemd}

サービスアカウントとそのインスタンスディレクトリから開始します。既存のホストでは、ユニット、ランタイム、またはアプリケーションの選択を変更する前に、現在のインストール状態を確認してください。復旧用に、現在のロールビルドおよびアプリケーションリリース ID を保持しておきます。

## トポロジー {#topology}

[常駐モード](../omnitron/architecture.md#component-map)では、systemd がオーナーとガーディアンを監視します。ガーディアンはバックエンドを監視します。オーナーはアプリケーションプロセスを実行し、これらのプロセスは互換性のあるバックエンドのハンドオフをまたいで存続できます。

```mermaid
flowchart TB
  OS[systemd] --> Owner
  OS --> Guardian
  Guardian --> Backend
  Backend -->|management requests| Owner
  Owner --> Applications
```

実際のモードは `omnitron status` で確認します。スタンドアロンデーモンには単一のサービスのみが存在する場合があります。ご使用のインストール環境で報告されるロール情報を使用してください。

## 前提条件 {#prerequisites}

- CLI およびアプリケーションの[ランタイム要件](../getting-started/installation.md#prerequisites)を確認します。
- アカウントと永続的なインスタンスディレクトリを選択します。そのインスタンスを調査する際は、同じ `OMNITRON_HOME` を使用してください。
- 新しいランタイム、保持されたリリース、および復旧データに必要なディスク容量を確認します。サービスアカウントがアプリケーション設定を読み取れることを確認してください。

```bash
node --version
omnitron --version
omnitron service status
```

## ビルドの配信 {#ship-the-build}

互換性のあるターゲット上でアプリケーションをビルドして適格性検証を行います。コントローラー上で[リリースの準備](../omnitron/releases.md#deploy-a-qualified-release)を行い、その受け取り先を検証します。アプリケーションリリースと Omnitron ランタイムには、それぞれ異なる識別情報と更新手順があります。

## サービススコープの選択 {#systemd-unit}

| スコープ | ユニットディレクトリ | 運用境界 |
| --- | --- | --- |
| `user` | `~/.config/systemd/user/` | サービスアカウントのユーザーマネージャーによって管理されます |
| `system` | `/etc/systemd/system/` | 管理者レビューを伴うホストレベルのインストールです |

シールドされたランタイムが選択されている既存の常駐インストールでは、目的のスコープ配下に提案されたサービス定義を準備します。この例ではユーザーマネージャーを使用します。準備処理は計画を書き出しますが、実行中のプロセスには影響を与えません。

```bash
omnitron service install --scope user --prepare
```

ランタイムハッシュ、スコープ、およびインスタンスの識別情報を確認します。独立して選択されたオーナーは、バックエンドの要件を満たしている必要があります。専用のアカウントを持つ常駐システムスレーブとして空の Linux ホストをプロビジョニングする場合は、常駐スレーブポリシーのみを初期化し（`omnitron service initialize-system-slave --check`、続いて `<review>`）、`omnitron service install --scope system --prepare` を実行し、最初のプライベート監視レコードを公開し（`omnitron service publish-initial-system-plan --check`、続いて `<review>`）、root 管理者にクリーンな環境で `omnitron service system-pair-initial review|install|observe --publication <base64url>` を使用して停止状態の `/etc/systemd/system` ユニットペアをレビューおよびインストールしてもらいます。Linux 専用アカウントおよび管理者の手順については、[サービスの準備とシステムペア](../omnitron/cli.md#omnitron-service-installuninstallstatus)および[Linux システム配信](../omnitron/cluster.md#linux-system-delivery)を参照してください。

## 有効化と検証 {#enable--start}

上記の user スコープの場合、インストールには `omnitron service install --scope user` を使用します。インストールは、計画を確認し、必要なシャットダウンを完了した後にのみ実行してください。準備時にオーナーハッシュを指定した場合は、インストール時にも同じハッシュを指定します。受け入れが完了するまで、以前の計画とランタイムを利用可能な状態に保ってください。

同じアカウントで結果を確認します。

```bash
omnitron service status
omnitron status
systemctl --user status omnitron-owner.service omnitron-daemon.service
```

system スコープの場合は、`--user` を付けずにシステムマネージャーを検査します。オーナー、ガーディアン、およびバックエンドのコミットが計画と一致していることを確認してください。アプリケーションを変更する前に、オーナーの観測結果の欠落や古い状態がないか調査してください。

## データベースのセットアップ {#database-setup}

各サービスが使用するデータベースとボリュームを特定します。稼働中のスキーマを[マイグレーション履歴](../omnitron/releases.md#inspect-migration-provenance)と比較します。スキーマ変更を受け入れる前に、分離されたコピーに対して復旧テストを実施してください。

## リバースプロキシ {#reverse-proxy-nginx}

パブリックホスト名を目的のアプリケーションゲートウェイにルーティングします。管理リスナーは非公開のままにします。パブリックルート経由の通常のユーザーリクエストと、各依存関係に対する個別のレディネスチェックの両方を検証してください。

## TLS 証明書 {#tls-via-lets-encrypt}

Ingress 用に設定された証明書プロバイダーを使用します。プロキシを変更した後は、ホストの外部からホスト名、証明書チェーン、および更新パスを確認してください。

## 更新 {#updating}

| 変更内容 | 手順 |
| --- | --- |
| アプリケーションコード | [リリースの確認と起動](./index.md#preview-the-change) |
| バックエンドのみ | [ロールの識別情報とハンドオフ](../omnitron/architecture.md#component-map)を確認し、アプリケーションの世代が維持されることを検証します |
| オーナーまたはガーディアン | ロールを置き換える前に、サービス定義、ダウンタイム、保持データ、および切り戻し計画を確認します |

管理接続が切断された場合は、2 回目の変更を発行する前に[既存の試行を調査](../omnitron/releases.md#remote-start-evidence)してください。新しいオーナーは、選択されたアプリケーションアーティファクトの検証または再インストールを必要とする場合があります。受け取り先でデプロイを確認してください。

## バックアップ {#backups}

各データベースを担当するデーモン上で、[スケジュールと実際のバックアップ結果](../omnitron/cli.md#backups)を確認します。外部ボリュームも復旧計画に含めてください。リリースを切り替えるだけではデータベースの内容を復元することはできません。

## マルチサーバーフリート {#multi-server-fleet}

各ホストで[リモートステータスチェック](../omnitron/cli.md#check-a-running-node)を実行し、現在のロールを記録します。登録済みノード全体でのランタイム変更には、[フリートワークフロー](../omnitron/cli.md#fleet-operations)を使用します。

## 監視 {#monitoring}

登録済みのプロジェクトおよびスタックについて、サービスステータスを `omnitron stack status example test` の結果と比較します。アプリケーションログとジャーナルの両方で同じ時間帯を調査してください。ユーザーサービスの場合は、次のコマンドを実行します。

```bash
journalctl --user -u omnitron-owner.service -u omnitron-daemon.service --since "15 minutes ago"
```

## ファイアウォール {#firewall}

このホスト上で実際に待ち受けているリスナーと許可されているクライアントを棚卸しします。意図した Ingress のみが外部に公開され、管理ルートがコントローラーから到達可能であることを検証してください。

## セキュリティ強化チェックリスト {#hardening-checklist}

- サービスの識別情報と、状態ファイルおよび認証情報ファイルのパーミッションを確認します。
- アプリケーションアーカイブやログにシークレットが含まれないようにします。
- 保持されているランタイムと以前のリリースが引き続き利用可能であることを確認します。
- デプロイ後にユーザーが書き込んだはずのデータを使用して復旧テストを実施します。

## Linux ホストを選択するケース {#when-bare-metal-beats-dockerk8s}

チームがホスト、ストレージ、Ingress、および復旧を管理する場合は、このモデルを選択してください。スケジューラーがすでにアプリケーションレプリカを所有している場合は、それらのワークロードに対してはそのスケジューラーのライフサイクル制御およびヘルスチェック機能を使用してください。

## 関連項目 {#see-also}

- [デプロイチェックリスト](./index.md)
- [プロジェクトとスタックの操作](../omnitron/projects.md)
- [バックアップとデータ復旧](../omnitron/cli.md#backups)
