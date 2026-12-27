---
sidebar_position: 0
id: "ja/auth/index"
slug: "/ja/docs/auth"
title: "認証と認可"
description: "実装済みのアクセスおよびトークン API を確認し、提案されているアプリケーション認可モデルについて学びます。"
locale: "ja"
canonicalId: "auth/index"
canonicalSha256: "f7eadce22db5bbb7"
---

# 認証と認可 {#authentication-authorisation}

:::info{title="実装状況"}
[共有アクセスポリシー](./access-policy.md)、Titan JWT/セッションアダプター、および Netron 認可ゲートは実装済みです。「Design RFC」と明記されているページは、追加のアプリケーションアーキテクチャについて説明しています。現在の Omnitron デーモンは、JWT 発行、セッションライフサイクル、および `admin`、`operator`、`viewer` ロールを搭載しています（[services-reference](../omnitron/services-reference.md#omnitronauth--authrpc-servicets) の `OmnitronAuth` を参照）。これらのページでは、より広範なアプリケーション認可設計について説明しています。実装済みのデーモンロールチェックについては、[オペレーター認証](../omnitron/auth-rbac.md)を参照してください。
:::

Titan/Omnitron の認証・認可サーフェスは 4 つのレイヤーに分かれています。各レイヤーは独立して組み合わせることができ、次に読むべきページは目的によって異なります。

| 目的                                                           | 最初に読むページ                          |
|----------------------------------------------------------------|-------------------------------------------|
| サーバーと UI 間でロールとパーミッションを共有する             | [共有アクセスポリシー](./access-policy.md) |
| JWT を検証してユーザーを解決する                               | [`@titan-auth` JWT プリミティブ](../titan/modules/auth.mdx) |
| ロール / パーミッション / ポリシーで RPC メソッドを制限する    | [`@Auth` デコレーターと PolicyEngine](../titan/netron/authentication.md) |
| パーミッション文字列を作成する（文法、ワイルドカード、階層）   | [パーミッション](./permissions.md)        |
| ロールに加えて単一ユーザーにパーミッションを付与する           | [ユーザーごとのオーバーライド](./overrides.md) |
| 属性ベースの条件を適用する（時間帯、MFA、IP）                  | [ABAC 条件](./abac-conditions.md)         |
| 認証コンテキストを `@kysera/rls` ポリシーへ射影する            | [RLS ブリッジ](./rls-bridge.md)           |
| 監査のためにすべての認可判定を記録する                         | [監査証跡](./audit-trail.md)              |
| クライアントにトークンを配信する（Cookie または Bearer、および CSRF） | [トークン発行とトランスポート](./token-issuance.md) |
| 4 つのレイヤーがどのように連携するかを理解する                 | [メンタルモデル](./mental-model.md)       |
| `@RequireRole(...)` からパーミッション文字列へ移行する         | [移行: auth v1 → v2](../titan/migrations/auth-1-to-2.md) |

## 初めて導入する方向けの推奨閲覧順 {#reading-order-for-first-time-integrators}

1. **[メンタルモデル](./mental-model.md)** — 1 ページ、1 つの図で、
   ロール / パーミッション / 条件 / RLS がどのように組み合わさるかを解説します。
2. **[パーミッション](./permissions.md)** — 文法、ワイルドカード、
   階層型プレフィックス付与について解説します。一度読めば、その後はリファレンスとして活用できます。
3. **[`@titan-auth`](../titan/modules/auth.mdx)** — JWT ベリファイアと
   `@Auth` デコレーターを設定します。
4. **[ABAC 条件](./abac-conditions.md)** — ロールやパーミッションを超えたゲート制御
   （時間帯、ステップアップ MFA、リクエスト IP、機能フラグなど）が必要な場合に参照してください。
5. **[RLS ブリッジ](./rls-bridge.md)** — データベース層でもゲート制御を
   適用する必要がある場合に参照してください。
6. **[監査証跡](./audit-trail.md)** — 判定がなぜそのように行われたかを
   事後的に証明する必要がある場合に参照してください。

各ページからは、
[`recipes/api-service`](../titan/recipes/api-service.md) および
[`recipes/multi-tenant-saas`](../titan/recipes/multi-tenant-saas.md) にある実行可能なサンプルへリンクしています。
