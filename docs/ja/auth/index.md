---
sidebar_position: 0
id: "ja/auth/index"
slug: "/ja/docs/auth"
title: "認証と認可"
description: "実装済みのアクセスおよびトークン API を確認し、提案されているアプリケーション認可モデルについて説明します。"
locale: "ja"
canonicalId: "auth/index"
canonicalSha256: "b4ee3486931112a4"
---

# 認証と認可 {#authentication-authorisation}

:::info{title="実装状況"}
[共有アクセスポリシー](./access-policy.md)、Titan JWT/セッションアダプター、および Netron 認可ゲートは実装済みです。Design RFC と明記されているページでは、追加のアプリケーションアーキテクチャについて説明しています。現在の Omnitron デーモンは、JWT の発行、セッションのライフサイクル、および `admin`、`operator`、`viewer` の各ロールを提供します（[サービスリファレンス](../omnitron/services-reference.md#omnitronauth--authrpc-servicets)の `OmnitronAuth` を参照してください）。これらのページでは、より広範なアプリケーション認可の設計を説明します。実装済みのデーモンロールチェックについては、[オペレーター認証](../omnitron/auth-rbac.md)を参照してください。
:::

Titan/Omnitron の認証・認可サーフェスは 4 つのレイヤーに分かれています。各レイヤーは独立して組み合わせ可能であり、次に読むべきページは実現したい目的に応じて選択できます。

| やりたいこと | 最初に読むページ |
|----------------------------------------------------------------|-------------------------------------------|
| サーバーと UI の間でロールとパーミッションを共有する | [共有アクセスポリシー](./access-policy.md) |
| JWT を検証してユーザーを解決する | [`@titan-auth` JWT プリミティブ](../titan/modules/auth.mdx)（加えて、`./preset/shared-session`、`service_role` + `sessions.resolve` でゲートされた `SessionAuthorityService` 用の `./preset/session-authority`、スコープ付き S2S `ServiceTokenPolicy` トークン用の `./preset/service-token`、およびオフラインコード/パスキー復旧用の `./owner-recovery`） |
| ロール / パーミッション / ポリシーで RPC メソッドをゲートする | [`@Auth` デコレーターと PolicyEngine](../titan/netron/authentication.md) |
| パーミッション文字列を構成する（構文、ワイルドカード、階層） | [パーミッション](./permissions.md) |
| 単一ユーザーに対してロールに加えてパーミッションを付与する | [ユーザーごとのオーバーライド](./overrides.md) |
| 属性ベースの条件を適用する（時間帯、MFA、IP） | [ABAC 条件](./abac-conditions.md) |
| 認証コンテキストを `@kysera/rls` ポリシーに射影する | [RLS ブリッジ](./rls-bridge.md) |
| すべての認可判定を監査用に記録する | [監査証跡](./audit-trail.md) |
| トークンをクライアントへ渡す — Cookie または Bearer、および CSRF | [トークン発行とトランスポート](./token-issuance.md) |
| 4 つのレイヤーがどのように連携するかを理解する | [メンタルモデル](./mental-model.md) |
| `@RequireRole(...)` からパーミッション文字列へ移行する | [移行ガイド: auth v1 → v2](../titan/migrations/auth-1-to-2.md) |

## 初めて統合する方向けの読む順序 {#reading-order-for-first-time-integrators}

1. **[メンタルモデル](./mental-model.md)** — 1 ページ、1 つの図で、ロール / パーミッション / 条件 / RLS がどのように組み合わさるかを解説します。
2. **[パーミッション](./permissions.md)** — 構文、ワイルドカード、階層的プレフィックス付与について解説します。一度読めば、あとはいつでもリファレンスとして活用できます。
3. **[`@titan-auth`](../titan/modules/auth.mdx)** — JWT 検証機能と `@Auth` デコレーターをセットアップします。
4. **[ABAC 条件](./abac-conditions.md)** — ロールやパーミッションを超えたゲート（時間帯、MFA ステップアップ、リクエスト IP、フィーチャーフラグ）が必要な場合に参照してください。
5. **[RLS ブリッジ](./rls-bridge.md)** — データベース層でもゲートを適用する必要がある場合に参照してください。
6. **[監査証跡](./audit-trail.md)** — 判定がなぜそのように行われたかを事後に証明する必要がある場合に参照してください。

各ページからは、[`recipes/api-service`](../titan/recipes/api-service.md) および [`recipes/multi-tenant-saas`](../titan/recipes/multi-tenant-saas.md) にある実行可能なサンプルへリンクしています。
