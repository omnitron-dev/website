---
sidebar_position: 1
id: "ja/intro"
slug: "/ja/docs/intro"
title: "はじめに"
description: "チュートリアルを選択するか、実行中のノードを検査するか、デプロイメントを追跡するか、パブリック API を検索します。"
locale: "ja"
canonicalId: "intro"
canonicalSha256: "d2e2f69bd6d8d16b"
---

# Omnitron を始める {#get-started-with-omnitron}

TypeScript サービスを構築し、クライアントを接続し、ご自身のマシンでサービスを実行します。まずは[クイックスタート](./getting-started/quickstart.md)から始めて、クライアントが HTTP 経由で `signals.read()` を呼び出す様子を確認してください。Node.js と npm があれば、ご自身のマシン上でこの例を実行できます。アカウント、データベース、Docker、デーモンは不要です。

## 開始点を選ぶ {#choose-a-starting-point}

| やりたいこと… | ここから始める | 結果を確認する |
| --- | --- | --- |
| パッケージをインストールする | [パッケージレジストリ](./getting-started/package-registry.md) | サインインせずに特定の Titan バージョンを読み取る |
| 構築しながら学ぶ | [アプリケーションチュートリアル](./tutorial/index.md) | React クライアントからサービスを呼び出す |
| 実行中のノードを確認する | [CLI ステータス](./omnitron/cli.md#check-a-running-node) | オーナー、ビルド、および子プロセスを照合する |
| 単一のスタックを調査する | [読み取り専用コマンドの構築](./omnitron/cli.md#inspect-one-stack) | アプリケーションの健全性とインフラの準備状態を比較する |
| リリースを追跡する | [デプロイチェック](./omnitron/cli.md#trace-a-deployment) | 選択されたリリースと実行中の各世代を検証する |
| パッケージやシンボルを探す | [API インデックス](./reference/api-index.mdx) | インポートパスとソースを現在のビルドと比較する |
| システムの実行場所を決める | [プライバシーと所有権](./foundations/privacy.md) | 各データストアと外部接続を特定する |

## スタック構成 {#the-stack}

[Titan](./titan/overview.md) はサービスを実行します。[Netron](./titan/netron.md) はサービスを HTTP または WebSocket 経由でブラウザークライアントに接続します。
[Prism](./frontend/prism/index.md) は React コンポーネントを提供します。
[Lumen](./lumen/overview.md) はドキュメントを公開します。

[Omnitron スーパーバイザー](./omnitron/overview.md)はオプションです。CLI および Console を通じてプロセスとインフラストラクチャを管理します。
バックエンド、オーナー、およびガーディアンを通じたコマンドの流れを追跡するには、[ノードの探索](./omnitron/architecture.md)を参照してください。

## ネットワーク越しのコントラクト {#contracts-across-the-wire}

TypeScript の型を共有することで、双方が同じコントラクトに対してコンパイルする際のミスを防げます。実行時には、独立してデプロイされるサービスに対して[入力の検証](./titan/validation/overview.md)、[呼び出し元の認証](./titan/netron/authentication.md)、および[サービスのバージョニング](./titan/netron/services.md)を行ってください。

## 計画的に機能を追加する {#add-capabilities-deliberately}

次のタスクは[開発者マップ](./getting-started/developer-map.md)から選択してください。各ガイドと具体的な確認項目が対になっています。個々のパッケージのライフサイクル要件や設定については、[Titan モジュールマップ](./titan/modules/module-map.mdx)を使用してください。

## 設計を採用する前に実装状況を確認する {#read-implementation-status-before-adopting-a-design}

**Design RFC** は提案内容を記述したものです。たとえば、[認可設計](./auth/index.md)はスーパーバイザーの[オペレーターロール](./omnitron/auth-rbac.md)よりも広範な内容をカバーしています。ご利用中のバージョンについては、[互換性](./reference/compatibility.md)と[リリースノート](./community/changelog.md)を確認してください。

## ソースから作業する {#work-from-source}

[プラットフォーム](https://github.com/omnitron-dev/omni)と[ドキュメント](https://github.com/omnitron-dev/website)は別々のリポジトリに分かれています。両方の検証方法については、[コントリビューションガイド](./community/contributing.md)で説明しています。
