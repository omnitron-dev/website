---
sidebar_position: 3
id: "ja/getting-started/project-structure"
slug: "/ja/docs/getting-started/project-structure"
title: "プロジェクト構成"
description: "プロジェクトワークスペース内で Titan アプリケーション、サービスコントラクト、クライアント、およびテストを整理します。"
locale: "ja"
canonicalId: "getting-started/project-structure"
canonicalSha256: "67b8b9d66bdf7c27"
---

# プロジェクト構成 {#project-structure}

Titan ベースプロジェクトのリファレンスレイアウトです。Omnitron モノレポ自体もこの構成に従っていますが、コンシューマープロジェクトで同じ規約を使用するためにモノレポである必要はありません。

## シングルアプリ構成 {#single-app-layout}

:::filetree{title="my-app/"}
- `src/`
  - `modules/`
    - `users/`
      - `users.service.ts`
      - `users.module.ts`
      - `users.types.ts`
    - `orders/`
  - `app.module.ts` — 他のモジュールをインポートするルートモジュール
  - `main.ts` — Application.create と起動処理
- `tsconfig.json`
- `package.json`
:::

## モノレポ構成 {#monorepo-layout}

マルチサービスプロジェクトでは、Omnitron モノレポの構成に合わせます。

:::filetree{title="my-monorepo/"}
- `apps/`
  - `api/` — HTTP/WS 経由で公開される Titan サービス
  - `worker/` — TCP のみで公開される Titan サービス
  - `web/` — React フロントエンド（Prism + netron-react）
- `packages/`
  - `shared-types/` — 全アプリで共有されるサービスインターフェース
  - `shared-modules/` — 再利用可能な Titan モジュール
- `pnpm-workspace.yaml`
- `turbo.json`
:::

### `pnpm-workspace.yaml` {#pnpm-workspaceyaml}

```yaml
packages:
  - apps/*
  - packages/*
```

### サービス型の共有 {#sharing-service-types}

サーバー側の実装とクライアント側の `queryInterface<T>()` 呼び出しが同じ型を参照できるように、サービスインターフェースは共有パッケージに配置する必要があります。

:::filetree{title="packages/shared-types/"}
- `src/`
  - `users.contract.ts` — `interface UsersContract { … }`
  - `orders.contract.ts`
- `package.json`
:::

サーバー側のクラスはこのコントラクトを実装し、クライアント側はそのコントラクトで `queryInterface<UsersContract>()` をパラメーター化します。

## 設定 {#configuration}

Titan の `ConfigModule` は、ファイル、環境変数、およびスキーマ検証されたオーバーライドの任意の組み合わせから設定を読み込みます。一般的なプロジェクト構成は次のとおりです。

:::filetree{title="my-app/"}
- `config/`
  - `default.yaml` — すべての環境に適用されるデフォルト設定
  - `development.yaml` — ローカル開発用の上書き設定
  - `production.yaml` — 本番環境用の上書き設定
- `src/`
  - `app.module.ts` — ルートモジュールと設定の登録
:::

設定ソース、検証、および優先順位の詳細については、[ConfigModule](../titan/modules/config.mdx) を参照してください。

## 規約 {#conventions}

- **境界づけられたコンテキストごとにモジュールを分ける。** サービス、リポジトリ、およびスキーマはレイヤー別ではなくドメイン別にグループ化します。
- **コントラクトは共有パッケージに配置する。** ブラウザーバンドルにサーバー側のコードが取り込まれないよう、`*.contract.ts` ファイルにはランタイムインポートを含めないようにします。
- **アプリごとに `main.ts` を 1 つにする。** ルートファイルは `Application.create` を起動します。インポート時に副作用を実行する唯一のエントリポイントにしてください。
