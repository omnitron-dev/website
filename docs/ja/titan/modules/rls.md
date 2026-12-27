---
id: "ja/titan/modules/rls"
slug: "/ja/docs/titan/modules/rls"
title: "RLS コンテキストガード"
description: "提供されているコンテキストガードデコレーター、そのバイパスセマンティクス、およびデータベースポリシーとの境界について説明します。"
locale: "ja"
canonicalId: "titan/modules/rls"
canonicalSha256: "b14bb0622e52de14"
---

# RLS コンテキストガード {#rls-context-guards}

`@omnitron-dev/titan/module/rls` は、ガードデコレーター用のパブリックエントリーポイントです。パス名とは異なり、登録用の `RlsModule` はエクスポートしません。デコレーターは現在の `@kysera/rls` コンテキストを直接読み取ります。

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

メソッドを呼び出す前に、信頼されたコンテキストを確立してください。検証されていないリクエストデータから渡されたコンテキストは、認可境界にはなりません。

## ガードと動作 {#guards-and-behaviour}

| エクスポート | チェック内容 |
| --- | --- |
| `RequireRlsContext(options?)` | コンテキストの存在に加え、指定されたユーザー、テナント、ロール、および権限の要件 |
| `RequireUser()` | コンテキストにユーザーが存在すること |
| `RequireTenant()` | コンテキストにテナントが存在すること |
| `RequireRole(role)` | コンテキストにユーザーが存在し、指定されたロールを持つこと |
| `RequirePermission(permission)` | コンテキストにユーザーが存在し、指定された権限を持つこと |
| `RequireAdmin()` | コンテキストが明示的に `auth.isSystem` としてマークされていること（`admin` ロール文字列だけでは不十分です） |
| `RlsProtected(message?)` | 何らかの RLS コンテキストが存在すること |
| `getRlsGuardRequirements(target, key)` | 宣言されたガードメタデータを読み取ります |
| `RlsGuardError` | ガード要件が満たされない場合に発生するエラー |
| `RLS_GUARD_METADATA_KEY` | 宣言された要件を含むメタデータキー |

`RequireRlsContextOptions` は `requireUser`、`requireTenant`、`roles`、`permissions`、および `message` を受け取ります。`roles` と `permissions` の内部では、実装は一致する**いずれか 1 つ**のエントリを許可します。両方のグループを指定した場合は、両方のグループが条件を満たす必要があります。`auth.isSystem` を持つ信頼されたコンテキストは、**これらのチェックをバイパスします**。

ラッパーは非同期です。ガードされたメソッドは await で呼び出し、許可される呼び出しと拒否される呼び出しの両方をテストしてください。

## Netron 認証から RLS コンテキストへのブリッジ {#bridging-netron-auth-to-rls-context}

`@omnitron-dev/titan/netron/auth`（および `@omnitron-dev/titan-database/rls`）は、認証済みの Netron `AuthContext` を `@kysera/rls` 実行スコープにマッピングするランタイムヘルパーをエクスポートします。

```typescript
import {
  mapAuthToRLSContext,
  withAuthRLSContext,
  withSystemRLSContext,
  getCurrentRLSAuthContext,
  RlsGuardError,
  type AuthContext,
} from '@omnitron-dev/titan/netron/auth';

export async function runTenantQuery<T>(
  auth: AuthContext,
  run: () => Promise<T>,
): Promise<T> {
  try {
    return await withAuthRLSContext(auth, async () => {
      const current = getCurrentRLSAuthContext();
      if (!current) throw new Error('Missing RLS context');
      return run();
    });
  } catch (error) {
    if (error instanceof RlsGuardError) {
      throw new Error(`RLS guard denied: ${error.message}`);
    }
    throw error;
  }
}

// Explicit system scope for trusted background maintenance (bypasses RLS guards):
export async function runSystemMaintenance<T>(run: () => Promise<T>, tenantId?: string) {
  return withSystemRLSContext(run, tenantId);
}
```

マッピングされた `RLSContext` オブジェクトが直接必要な場合は `mapAuthToRLSContext(auth, options?)` を使用し、`withSystemRLSContext` の使用は監査済みの内部ジョブに限定してください。

## 3 つの独立した境界 {#three-separate-boundaries}

1. [RPC 認証](../netron/authentication.md)がアイデンティティを確立します。
2. コンテキストガードは、そのコンテキスト内でメソッドを実行できるかどうかを制御します。
3. [データベース RLS](./database.mdx)が読み取りまたは書き込み対象の行を制限します。

デコレーターだけでは、データベースの行ポリシーのインストール、トランザクションの開始、またはリモート呼び出しをまたいだアイデンティティの伝播は行われません。コンテキストの欠落やクロステナントリクエストを含め、リポジトリ境界でテナント分離をテストしてください。

より広範な [RLS ブリッジ](../../auth/rls-bridge.md)は、コンポジションに関する設計プロポーザルです。その権限バージョン管理およびアクティビティ追跡の拡張は、ここで提供されているガードとは独立しています。
