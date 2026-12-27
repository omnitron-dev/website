---
id: "ja/titan/modules/rls"
slug: "/ja/docs/titan/modules/rls"
title: "RLS コンテキストガード"
description: "組み込みのコンテキストガードデコレーター、そのバイパス仕様、およびデータベースポリシーとの境界について説明します。"
locale: "ja"
canonicalId: "titan/modules/rls"
canonicalSha256: "6810cb8b32351c96"
---

# RLS コンテキストガード {#rls-context-guards}

`@omnitron-dev/titan/module/rls` は、ガードデコレーター用のパブリックエントリーポイントです。
パス名とは異なり、登録用の `RlsModule` はエクスポートしません。
各デコレーターは、現在の `@kysera/rls` コンテキストを直接読み取ります。

```typescript
import { RequireRlsContext } from '@omnitron-dev/titan/module/rls';

class TenantReports {
  @RequireRlsContext({ requireUser: true, requireTenant: true })
  async list() {
    // Query a repository whose row policies are configured separately.
    return [];
  }
}
```

メソッドを呼び出す前に、信頼されたコンテキストを確立してください。未検証のリクエストデータから渡されたコンテキストは、認可境界として機能しません。

## ガードと動作 {#guards-and-behaviour}

| エクスポート | チェック内容 |
| --- | --- |
| `RequireRlsContext(options?)` | コンテキストの存在に加え、指定されたユーザー、テナント、ロール、およびパーミッション要件 |
| `RequireUser()` | コンテキストにユーザーが存在すること |
| `RequireTenant()` | コンテキストにテナントが存在すること |
| `RequireRole(role)` | コンテキストにユーザーが存在し、指定されたロールを持つこと |
| `RequirePermission(permission)` | コンテキストにユーザーが存在し、指定されたパーミッションを持つこと |
| `RequireAdmin()` | コンテキストに `auth.isSystem` が明示的に設定されていること（`admin` ロール文字列のみでは不十分です） |
| `RlsProtected(message?)` | 何らかの RLS コンテキストが存在すること |
| `getRlsGuardRequirements(target, key)` | 宣言されたガードメタデータを読み取ります |
| `RlsGuardError` | ガードの要件が満たされない場合に送出されるエラー |
| `RLS_GUARD_METADATA_KEY` | 宣言された要件を保持するメタデータキー |

`RequireRlsContextOptions` は `requireUser`、`requireTenant`、
`roles`、`permissions`、および `message` を受け取ります。`roles` と `permissions` の内部では、
一致するエントリーが**いずれか 1 つ**あれば許容されます。両方のグループを指定した場合は、
それぞれのグループが条件を満たす必要があります。`auth.isSystem` が設定された信頼済みコンテキストは、
**これらのチェックをバイパスします**。

ラッパーは非同期で動作します。ガードされたメソッドは非同期で実行を待機し、許可される呼び出しと拒否される呼び出しの両方をテストしてください。

## 3 つの独立した境界 {#three-separate-boundaries}

1. [RPC 認証](../netron/authentication.md)がアイデンティティを確立します。
2. コンテキストガードは、そのコンテキスト内でメソッドを実行できるかどうかを制御します。
3. [データベース RLS](./database.mdx)が、読み取りまたは書き込み対象の行を制約します。

デコレーター単体では、データベースの行ポリシーのインストール、トランザクションの開始、
またはリモート呼び出しをまたいだアイデンティティの伝播は行われません。コンテキストが欠落している場合や
クロステナントリクエストを含め、リポジトリ境界でテナント分離をテストしてください。

より広範な [RLS ブリッジ](../../auth/rls-bridge.md)は、組み合わせ構成のための設計提案です。
そのパーミッションバージョン管理およびアクティビティ追跡の拡張機能は、これらの組み込みガードとは別のものです。
