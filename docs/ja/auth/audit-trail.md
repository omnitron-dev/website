---
sidebar_position: 5
id: "ja/auth/audit-trail"
slug: "/ja/docs/auth/audit-trail"
title: "監査証跡"
description: "アプリケーションの操作を誰が承認したかを記録し、監査エントリへ追跡する方法に関する設計提案です。"
locale: "ja"
canonicalId: "auth/audit-trail"
canonicalSha256: "cf930197cb3c40dd"
---

# 監査証跡 {#audit-trail}

:::caution{title="設計 RFC"}
ここで説明する構造化された `audit_logs` と JWT からアクターを取得する規律は、計画中の認証スタックの一部です。現在の Omnitron はオペレーターのアクティビティをデーモンログにのみ出力しており、型付き監査テーブルおよび以下のヘルパーはリファレンス設計です。
:::

認可に関わるすべての変更は、プラットフォームの `audit_logs` テーブルに記録されます。この証跡はプラットフォームの説明責任を支える基盤であり、これなしでは閉鎖的で匿名のプラットフォームにおけるインシデント後の再構築は不可能です。

## 構造 {#shape}

```ts
interface NewAuditLog {
  actorId?: string;          // user.id (always from JWT — never from request body)
  actorType: 'user' | 'organization' | 'system' | 'admin';
  action: string;            // dot-separated event name
  targetType?: string;       // 'user' | 'employee' | 'organization' | 'shop' | …
  targetId?: string;
  details?: Record<string, unknown>;
  userAgent?: string;
}
```

プラットフォームが機械的に保護する 2 つの不変条件があります。

1. **`actorId` は常に検証済み JWT から取得されます**（`@yourorg/auth-utils` の `actorId()` ヘルパー）。リクエスト DTO から読み取ることは決してありません。これにより、アクターなりすまし系のバグ（DTO を偽造して自分の操作に他人の名前を付けること）を防ぎます。
2. **`audit_logs` テーブルは STRICT RLS ティアに属します**（`requireContext: true, allowUnfilteredQueries: false`）。認証済みコンテキストのない生の `sql\`SELECT …\`` は行の返却を拒否します。正当な書き込み元は、実際の JWT の下で実行されるサービス層のコードパス、または `'system'` エスケープハッチ（マイグレーション、ワーカー）のみです。

## ログに記録される内容 {#what-gets-logged}

| 対象領域 | アクションプレフィックス |
|-----------------------------------------------|------------------------------------------|
| ユーザーの停止 / BAN / ロール変更 | `admin.user.statusChanged`, `admin.user.roleChanged` |
| ロール CRUD（プラットフォーム） | `admin.role.created`, `admin.role.updated`, `admin.role.deleted` |
| ユーザー単位のプラットフォーム権限オーバーライド | `admin.user.permissionGranted`, `admin.user.permissionRevoked`, `admin.user.permissionsReplaced` |
| 従業員単位の組織権限オーバーライド | `org.employee.permissionGranted`, `org.employee.permissionRevoked`, `org.employee.permissionsReplaced` |
| 組織所有権の強制移譲（管理者リカバリ） | `admin.org.ownership.forceTransferred` |
| 組織のライフサイクル（承認 / 停止 / BAN / 検証） | `org.approved`, `org.suspended`, `org.banned`, `org.verificationUpdated` |
| ショップのモデレーション | `shop.approved`, `shop.suspended`, `shop.banned`, `commerce.shop.*` |
| 紛争 | `dispute.moderatorAssigned`, `dispute.resolved` |
| 認証（ユーザーに対する特権操作） | `auth.password.reset`, `auth.totp.disabled`, `auth.pgp.disabled`, `auth.sessions.revoked` |

特権リソースを変更するすべての管理側 RPC メソッドは、`AuditLogRepository.log()` を通じて直接書き込むか、それを行うサービスに委譲します（[ユーザー単位のオーバーライド](./overrides.md) の権限単位サービスが標準テンプレートです）。

## リカバリ + アクター捕捉の不変条件 {#recovery--actor-capture-invariant}

管理者のリカバリサーフェス（`OrganizationsService.forceTransferOwnership`）では、オペレーターに `reason`（最低 8 文字）の指定を必須とし、リカバリを実行した管理者の ID とともに監査ログへ記録します。

```ts
{
  actorId,                  // recovering admin (from JWT)
  actorType: 'admin',
  action: 'admin.org.ownership.forceTransferred',
  targetType: 'organization',
  targetId: orgId,
  details: { fromUserId, toUserId, reason },
}
```

他のリカバリ系アクションにも同じパターンが適用されます。理由は RPC の zod スキーマレベルで強制されるため、慣例によって省略可能になることはありません。

## 読み取りサーフェス {#read-surface}

管理 UI は `Audit` RPC サービス経由で読み取ります。

- `/admin/audit` — `action`、`targetType`、`targetId`、日付範囲でフィルタリング可能なグローバルフィード。
- ユーザー単位・組織単位の監査タブ — エンティティにスコープを絞った同じクエリ。

読み取りパス自体は `admin.audit.view` でゲートされており、`audit_logs` の STRICT RLS ポリシーによって二重に保護されています。

```ts
audit_logs: {
  policies: [
    allow('read', (ctx) => hasPermission(ctx.auth.permissions ?? [], 'admin.audit.view'), { name: 'adminAuditRead' }),
    deny(['create', 'update', 'delete'], undefined, { name: 'systemOnlyWrite' }),
  ],
  skipFor: ['system'],
  defaultDeny: true,
}
```

`@kysera/rls` の `deny(op, condition)` は条件が真のときにブロックし、条件なしで呼び出された場合は**常に**拒否します。`skipFor: ['system']` と組み合わせることで、`'system'` を除くすべてのロールに対して書き込み操作が拒否されるため、監査エントリは認可されたサービス層のパス経由でのみ書き込むことができ、クライアントが直接発行した生の INSERT 経由では書き込めなくなります。

## 機密情報の除去（Redaction） {#redaction}

自由形式の `details` ブロブはそのまま書き込まれます。ルールは 2 つあります。

1. **パスワード、シークレット、トークンは絶対に含めないでください。** 慣例的な形式は `{ field: 'password', changed: true }` であり、値ではなくフィールドが変更されたことを記録します。
2. **自由形式のテキストフィールド**（例: `reason`）については、オペレーターが入力した値がそのまま保持されます。監査ログはプラットフォーム管理者の内部向けです。

過去エントリに対する機密情報除去のスイープは別のバッチジョブです。手順についてはセキュリティチェックリストを参照してください。

## 関連項目 {#see-also}

- [権限](./permissions.md) — `admin.audit.view` とそれが登録されているレジストリ。
- [RLS ブリッジ](./rls-bridge.md) — `audit_logs` に対する STRICT ティアの保証。
- [メンタルモデル](./mental-model.md) — 監査が 4 つのレイヤーをどのように結びつけるか。
