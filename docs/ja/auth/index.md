---
sidebar_position: 0
id: "ja/auth/index"
slug: "/ja/docs/auth"
title: "認証と認可"
description: "実装済みのアクセスおよびトークンAPIを確認し、提案されているアプリケーション認可モデルについて探ります。"
locale: "ja"
canonicalId: "auth/index"
canonicalSha256: "fbae63ebf0100013"
---

# 認証と認可 {#authentication-authorisation}

:::info{title="実装状況"}
[共有アクセスポリシー](./access-policy.md)、Titan の JWT/セッションアダプター、および Netron の認可ゲートは実装済みです。Design RFC と明記されたページでは、追加のアプリケーションアーキテクチャについて説明しています。現在の Omnitron デーモンは JWT 発行、セッションライフサイクル、および `admin`、`operator`、`viewer` ロールを搭載しています（[サービスリファレンス](../omnitron/services-reference.md#omnitronauth--authrpc-servicets)の `OmnitronAuth` を参照してください）。これらのページでは、より広範なアプリケーション認可設計について説明しています。実装済みのデーモンロールチェックについては、[オペレーター認証](../omnitron/auth-rbac.md)を参照してください。
:::

Titan/Omnitron の認証・認可サーフェスは 4 つのレイヤーに分かれています。各レイヤーは独立して組み合わせ可能であり、次に読むべきページは目的に応じて選択できます。

| 目的 | 最初に読むページ |
|----------------------------------------------------------------|-------------------------------------------|
| サーバーと UI 間でロールと権限を共有したい | [共有アクセスポリシー](./access-policy.md) |
| JWT を検証し、ユーザーを解決したい | [`@titan-auth` JWT プリミティブ](../titan/modules/auth.mdx)（および `./preset/shared-session`、`./preset/session-authority` — `service_role` + `sessions.resolve` でゲートされた `SessionAuthorityService` — ならびにオフラインコード/パスキーリカバリー用の `./owner-recovery`） |
| ロール / 権限 / ポリシーで RPC メソッドをゲートしたい | [`@Auth` デコレーターと PolicyEngine](../titan/netron/authentication.md) |
| 権限文字列を構成したい（文法、ワイルドカード、階層） | [権限](./permissions.md) |
| ロールに加えて特定のユーザーに権限を付与したい | [ユーザーごとのオーバーライド](./overrides.md) |
| 属性ベースの条件（時間帯、MFA、IP）を適用したい | [ABAC 条件](./abac-conditions.md) |
| 認証コンテキストを `@kysera/rls` ポリシーに投影したい | [RLS ブリッジ](./rls-bridge.md) |
| 監査のためにすべての認可決定を記録したい | [監査証跡](./audit-trail.md) |
| トークンをクライアントへ渡したい — Cookie または Bearer、および CSRF | [トークン発行とトランスポート](./token-issuance.md) |
| 4 つのレイヤーがどのように連携するか理解したい | [メンタルモデル](./mental-model.md) |
| `@RequireRole(...)` から権限文字列へ移行したい | [移行ガイド: auth v1 → v2](../titan/migrations/auth-1-to-2.md) |

## 初めて統合する方向けの読む順序 {#reading-order-for-first-time-integrators}

1. **[メンタルモデル](./mental-model.md)** — 1 ページ・1 枚の図で、ロール / 権限 / 条件 / RLS がどのように組み合わさるかを説明します。
2. **[権限](./permissions.md)** — 文法、ワイルドカード、階層型プレフィックス付与について解説します。一度読めば、いつでもリファレンスとして参照できます。
3. **[`@titan-auth`](../titan/modules/auth.mdx)** — JWT 検証機能と `@Auth` デコレーターをセットアップします。
4. **[ABAC 条件](./abac-conditions.md)** — ロールや権限を超えたゲート（時間帯、MFA ステップアップ、リクエスト IP、フィーチャーフラグ）が必要な場合に参照してください。
5. **[RLS ブリッジ](./rls-bridge.md)** — データベースレイヤーでもゲートを適用する必要がある場合に参照してください。
6. **[監査証跡](./audit-trail.md)** — 事後にその決定がなぜ行われたかを証明する必要がある場合に参照してください。

すべてのページは、[`recipes/api-service`](../titan/recipes/api-service.md) および [`recipes/multi-tenant-saas`](../titan/recipes/multi-tenant-saas.md) の実行可能なサンプルにリンクしています。
