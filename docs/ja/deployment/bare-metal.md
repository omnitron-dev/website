---
sidebar_position: 5
id: "ja/deployment/bare-metal"
slug: "/ja/docs/deployment/bare-metal"
title: "systemd を使用した Linux"
description: "Linux ホストまたは VM 上でサービススコープを特定し、監視体制を準備してリリースを検証します。"
locale: "ja"
canonicalId: "deployment/bare-metal"
canonicalSha256: "688a81389c9b9332"
---

# systemd を使用した Linux 上での Omnitron の実行 {#run-omnitron-on-linux-with-systemd}

サービスアカウントとそのインスタンスディレクトリから確認を始めます。既存のホストでは、ユニット、ランタイム、またはアプリケーションの選択を変更する前に、現在のインストール環境を確認してください。リカバリのために、現在のロールビルドとアプリケーションリリース ID を保持しておきます。

## トポロジ {#topology}

[常駐モード](../omnitron/architecture.md#component-map)では、systemd が owner と guardian を監視します。guardian はバックエンドを監視し、owner はアプリケーションプロセスを実行します。アプリケーションプロセスは、互換性のあるバックエンドへのハンドオフ後も稼働を継続できます。

```mermaid
flowchart TB
  OS[systemd] --> Owner
  OS --> Guardian
  Guardian --> Backend
  Backend -->|management requests| Owner
  Owner --> Applications
```

実際のモードは `omnitron status` で確認してください。スタンドアロンデーモンには単一のサービスのみが存在する場合があります。インストール環境から報告されたロール情報を使用してください。

## 前提条件 {#prerequisites}

- CLI およびアプリケーションの[ランタイム要件](../getting-started/installation.md#prerequisites)を確認します。
- アカウントと永続的なインスタンスディレクトリを選択します。そのインスタンスを検査する際は、同じ `OMNITRON_HOME` を使用してください。
- 新しいランタイム、保持されているリリース、およびリカバリデータ用のディスク容量を確認します。サービスアカウントがアプリケーション設定を読み取れることを確認してください。

```bash
node --version
omnitron --version
omnitron service status
```

## ビルドの配布 {#ship-the-build}

互換性のあるターゲット上でアプリケーションをビルドし、適格性を検証します。コントローラー上で[リリースを準備](../omnitron/releases.md#deploy-a-qualified-release)し、その受け取り先（recipient）を検証します。アプリケーションリリースと Omnitron ランタイムは、それぞれ異なる ID と更新手順を持ちます。

## サービススコープの選択 {#systemd-unit}

| スコープ | ユニットディレクトリ | 運用境界 |
| --- | --- | --- |
| `user` | `~/.config/systemd/user/` | サービスアカウントのユーザーマネージャーによって管理 |
| `system` | `/etc/systemd/system/` | 管理者レビューを伴うホストレベルのインストール |

選択済みのシールドランタイムを備えた既存の常駐インストール環境では、意図したスコープ配下に提案されたサービス定義を準備します。この例ではユーザーマネージャーを使用します。準備処理はプランを書き込むだけで、実行中のプロセスには影響を与えません。

```bash
omnitron service install --scope user --prepare
```

ランタイムのハッシュ、スコープ、およびインスタンス ID を確認します。個別に選択された owner は、バックエンドの要件を満たしている必要があります。専用の Linux アカウントおよび管理者向けの手順については、[サービスの準備とシステムペア](../omnitron/cli.md#omnitron-service-installuninstallstatus)を参照してください。

## 有効化と検証 {#enable--start}

上記のユーザースコープの場合、インストールには `omnitron service install --scope user` を使用します。プランを確認し、必要なシャットダウンを完了した後にのみインストールを行ってください。準備時に owner ハッシュを指定した場合は、インストール時にも同じハッシュを指定してください。受け入れが完了するまで、以前のプランとランタイムを引き続き利用可能な状態にしておきます。

同じアカウントで結果を読み取って確認します。

```bash
omnitron service status
omnitron status
systemctl --user status omnitron-owner.service omnitron-daemon.service
```

システムスコープの場合は、`--user` を付けずにシステムマネージャーを検査します。owner、guardian、およびバックエンドのコミットがプランと一致していることを確認してください。アプリケーションを変更する前に、欠落している、または古い owner の観測結果がないか調査してください。

## データベースのセットアップ {#database-setup}

各サービスが使用するデータベースとボリュームを特定します。稼働中のスキーマを[マイグレーション履歴](../omnitron/releases.md#inspect-migration-provenance)と比較してください。スキーマ変更を受け入れる前に、分離されたコピーに対してリカバリをテストしてください。

## リバースプロキシ {#reverse-proxy-nginx}

パブリックホスト名を意図したアプリケーションゲートウェイにルーティングします。管理リスナーは非公開のままにしてください。パブリックルートを通じた通常のユーザーリクエストと、各依存関係に対する個別のレディネスチェックを検証してください。

## TLS 証明書 {#tls-via-lets-encrypt}

Ingress 用に設定された証明書プロバイダーを使用します。プロキシの変更後、ホストの外部からホスト名、証明書チェーン、および更新パスを確認してください。

## 更新 {#updating}

| 変更内容 | 手順 |
| --- | --- |
| アプリケーションコード | [リリースの確認と起動](./index.md#preview-the-change) |
| バックエンドのみ | [ロール ID とハンドオフ](../omnitron/architecture.md#component-map)を確認し、アプリケーションの世代が維持されることを検証する |
| owner または guardian | ロールを置き換える前に、サービス定義、ダウンタイム、保持データ、および切り戻しプランを確認する |

管理接続が切断された場合は、2 回目の変更を発行する前に[既存の試行を検査](../omnitron/releases.md#remote-start-evidence)してください。新しい owner では、選択されたアプリケーションアーティファクトの検証または再インストールが必要になる場合があります。受け取り先（recipient）でデプロイを確認してください。

## バックアップ {#backups}

各データベースを担当するデーモン上で、[スケジュールと実際のバックアップ結果](../omnitron/cli.md#backups)を確認します。外部ボリュームもリカバリプランに含めてください。リリースの切り替えだけでは、データベースの内容を復元することはできません。

## マルチサーバーフリート {#multi-server-fleet}

各ホストで[リモートステータスチェック](../omnitron/cli.md#check-a-running-node)を実行し、現在のロールを記録します。登録済みノード全体にわたるランタイム変更には、[Fleet ワークフロー](../omnitron/cli.md#fleet-operations)を使用してください。

## モニタリング {#monitoring}

登録済みのプロジェクトとスタックについて、`omnitron stack status example test` でサービスステータスを比較します。アプリケーションログとジャーナルの両方で同じ時間帯を確認してください。ユーザーサービスの場合は、次のコマンドを実行します。

```bash
journalctl --user -u omnitron-owner.service -u omnitron-daemon.service --since "15 minutes ago"
```

## ファイアウォール {#firewall}

このホスト上の実際のリスナーと許可されたクライアントを棚卸しします。意図した Ingress のみが公開アクセス可能であり、管理ルートがコントローラーから機能することを確認してください。

## セキュリティ強化チェックリスト {#hardening-checklist}

- サービス ID と、その状態ファイルおよび認証情報ファイルに対する権限を確認します。
- アプリケーションアーカイブやログにシークレットを含めないでください。
- 保持されているランタイムと以前のリリースが引き続き利用可能であることを確認します。
- デプロイ後にユーザーが書き込んだであろうデータを使用してリカバリをテストします。

## Linux ホストを選択するケース {#when-bare-metal-beats-dockerk8s}

チームでホスト、ストレージ、Ingress、およびリカバリを管理する場合は、このモデルを選択してください。スケジューラーがすでにアプリケーションのレプリカを管理している場合は、それらのワークロードに対してはそのスケジューラーのライフサイクル管理およびヘルスチェック機能を使用してください。

## 関連項目 {#see-also}

- [デプロイチェックリスト](./index.md)
- [プロジェクトとスタックの操作](../omnitron/projects.md)
- [バックアップとデータリカバリ](../omnitron/cli.md#backups)
