---
id: "ja/auth/access-policy"
slug: "/ja/docs/auth/access-policy"
title: "共有アクセスポリシー"
description: "発行者、サーバー、インターフェース間で共有される軽量でポータブルなロールと権限です。"
locale: "ja"
canonicalId: "auth/access-policy"
canonicalSha256: "d0a2dde153e8d4b2"
---

# 共有アクセスポリシー {#shared-access-policy}

`@omnitron-dev/access` は、依存関係を持たない実装済みのポリシーコアです。ブラウザー、サーバー、ワーカーのいずれでも動作します。独自のロール語彙や権限カタログを使用することも、オプションのプラットフォームプリセットをインポートすることもできます。認証、永続化、リソースの所有権、インフラストラクチャは引き続き個別に選択できます。

[Omnitron パッケージレジストリ](../getting-started/package-registry.md)からインストールします：

```bash
pnpm add @omnitron-dev/access
```

## 必要なものだけを正確に選択する {#choose-exactly-what-you-need}

| エントリーポイント | 内容 |
| --- | --- |
| `@omnitron-dev/access` | ロールファクトリと権限プリミティブ |
| `@omnitron-dev/access/roles` | `createRoleHierarchy`、`RoleDefinition`、`RoleHierarchy` |
| `@omnitron-dev/access/permissions` | マッチング、コンパイル済みチェック、カタログヘルパー、型定義 |
| `@omnitron-dev/access/platform` | オプションの `user` → `superadmin` プリセット |
| `@omnitron-dev/access/session-policy` | `evaluateSessionPolicy`、`SessionPolicy`、`SessionFacts`、`SessionPolicyDecision` |
| `@omnitron-dev/titan-auth/access` | コアおよびプラットフォームプリセット向けの互換ファサード |

このパッケージは ESM と型宣言を提供し、`sideEffects: false` を設定しています。Node 組み込みモジュール、JWT ライブラリ、Titan コンテナ、React、ネットワーククライアントはいずれもインポートしません。サブパス指定のインポートとルートからの名前付きインポートのどちらもツリーシェイキングに対応しています。権限ヘルパーをインポートしても、プラットフォームのロール階層は構築されません。

## ロールポリシーを定義する {#define-a-role-policy}

```ts
import { createRoleHierarchy } from '@omnitron-dev/access/roles';

export const rolePolicy = createRoleHierarchy({
  reader: { level: 0 },
  author: { level: 10, inherits: ['reader'] },
  reviewer: { level: 20, inherits: ['reader'] },
  editor: { level: 30, inherits: ['author', 'reviewer'] },
  owner: { level: 40, inherits: ['editor'], assignable: false },
});

rolePolicy.expandRoles('reviewer'); // ['reader', 'reviewer']
rolePolicy.canSeeRole(['editor'], 'editor'); // true: visible peers
rolePolicy.canModerateRole(['editor'], 'editor'); // false: strictly higher rank required
rolePolicy.assignableRolesFor(['owner'], ['reader', 'editor', 'owner']);
// ['reader', 'editor']; nonassignable roles stay out of selection lists
```

ランクと継承は異なる役割を担います。`level` は可視性、モデレーション、割り当ての順序を定義します。`inherits` はケイパビリティを明示的に追加します。レビュアーは作成者より高いランクを持ちますが、作成権限を継承するわけではありません。同じランクのリサーチロールとカスタマーロールを独立したままに保つこともできます。継承関係は非循環でなければならず、不明な親ロール、無効なランク、空の定義は構築時にエラーとなります。

定義はコピーされ、展開結果は事前計算されます。返される配列によってポリシーが変更されることはありません。独立したアプリケーション同士で、グローバル設定や共有状態なしに同じロール名を再利用できます。

| 操作 | 仕様 |
| --- | --- |
| `rolePriority(role)` | 既知のランク。不明、null、または undefined の場合は `-1` |
| `effectiveLevel(roles)` | 認識された最高のランク。該当がない場合は `-1` |
| `canSeeRole(actorRoles, targetRole)` | アクターのランク以下である既知の対象ロール |
| `canModerateRole(actorRoles, targetRole)` | アクターのランクより厳密に低い既知の対象ロール |
| `visibleRolesFor(actorRoles, candidates)` | 可視性に基づいて候補をフィルタリング |
| `assignableRolesFor(actorRoles, candidates, currentRole?)` | ランク内の既知かつ割り当て可能な候補（指定された現在のロールは除外） |
| `expandRoles(role)` / `expandRoleSet(roles)` | 安定した重複なしの継承展開 |
| `priorities` | SQL 生成などのアダプター向けの凍結済み・プロトタイプなしルックアップ |

不明なロールが可視性、モデレーション、割り当ての対象になることはありません。独立したロールを持つアプリケーションのために展開処理は不明なクレームを保持しますが、文字列を保持すること自体は権限の確立を意味しません。ポリシーを呼び出す前にプリンシパルを認証し、永続化された付与権限はカタログに対して検証してください。

## 権限カタログを共有する {#share-a-permission-catalog}

```ts
import {
  definePermission, isValidPermissionKey, createPermissionChecker, resolvePermissions,
} from '@omnitron-dev/access/permissions';

export const catalog = [
  definePermission('workspace.documents.read', 'workspace', 'documents', 'content',
    'Read documents', 'Read documents in the current workspace'),
  definePermission('workspace.documents.edit', 'workspace', 'documents', 'content',
    'Edit documents', 'Change documents in the current workspace', 'high'),
];

isValidPermissionKey('workspace.documents.*', catalog); // true
const allows = createPermissionChecker(['workspace.documents.*'], 'explicit');
allows('workspace.documents.edit'); // true
resolvePermissions(['workspace.documents.*'], catalog, 'explicit');
// ['workspace.documents.read', 'workspace.documents.edit']
```

`PermissionDefinition<Scope>` はアプリケーションのスコープ語彙を保持します。`domain`、`category`、`label`、`description`、`risk` は管理インターフェースを支援するためのものであり、マッチングの挙動は変えません。新しい付与権限を検証する前に、カタログを該当するスコープに制限してください。`*` はバリデーターによって受け入れられるため、誰がそれを委任できるかは別途制御してください。

## マッチングセマンティクスを明示的に選択する {#select-matching-semantics-explicitly}

| 付与 → 要求 | `explicit` | `hierarchical`（デフォルト） |
| --- | --- | --- |
| `documents.read` → `documents.read` | true | true |
| `documents` → `documents.read` | false | true |
| `documents.*` → `documents.read` | true | true |
| `documents.*` → `documents` | false | false |
| `documents.*` → `documents.` | true（トランスポート互換性） | false |
| `document` → `documents.read` | false | false |
| `research` → `research:read` | false | false |
| `*` → 任意のキー | true | true |

ドット（`.`）が階層を定義し、コロン（`:`）はリテラル文字として扱われます。汎用的な glob や正規表現の仕組みはありません。完全一致の `*` と接尾辞の `.*` のみがワイルドカードとしての意味を持ちます。アプリケーションのカタログでは、検証済みの空でない具体的なキーを使用することをお勧めします。

`permissionGrants` は 1 つの付与権限を比較します。`hasPermission` はリストを走査して必要なキー 1 つを判定します。`createPermissionChecker` は付与権限を一度だけスナップショット化し、Set による厳密なルックアップと要求キーのドット境界の探索を行います。そのため、繰り返しのチェックですべての付与権限を走査することはありません。プリンシパルまたは付与権限を変更した後はチェッカーを再構築し、リクエストをまたいでグローバルなチェッカーを保持しないでください。

`hasAllPermissions` と `hasAnyPermission` は呼び出しごとに 1 回コンパイルを行います。空の要件は all-of（すべて満たす）では成功し、any-of（いずれかを満たす）では失敗します。`resolvePermissions` は認識された有効なキーをカタログ順で返します。`expandWildcards` は互換性ヘルパーであり、ワイルドカードを展開しつつ、未登録のものを含めて具体的な付与権限をそのまま保持します。

## 認証と強制適用を組み合わせる {#compose-authentication-and-enforcement}

- オペークセッションを使用する場合は、セッションアダプターからアカウントと付与権限を読み込み、純粋なポリシーを評価します。JWT や Titan Auth は不要です。
- [shared-session プリセット](../titan/modules/shared-session.md)を使用する場合は、`roleExpander: rolePolicy.expandRoleSet` を渡します。トークンの発行時と検証時で同じ定義を使用してください。発行者、セッション名前空間、失効ポリシーは認証アダプター側に保持します。
- Netron の `@Auth` ゲートでは、権限マッチングは引き続き **explicit** です。既存のヘルパーは、そのトランスポート契約を変更することなくこのコアに処理を委譲するようになりました。
- UI では、同じカタログとマッチャーを使用して表示するアクションを決定します。ただし、すべての変更操作には、現在の権限に基づくサーバー側の判定が引き続き必要です。

ロールを割り当てる前に、アクターが対象の現在のロールをモデレートできることを確認し、要求されたロールが許可された選択肢に含まれるかを検証し、自己編集やテナントのルールを適用してください。ドロップダウンの選択肢だけではアクセス制御になりません。SQL フィルタリングでは、レベルを比較する前に不明な対象ランクを拒否してください。`-1 <= 3` だけでは、不明なロールが誤って公開されてしまいます。ポリシーのルックアップに失敗した場合はアクセスを拒否してください。空の除外リストは制限なしの付与を意味します。

サービスアイデンティティは人間のロールランクとは別個に扱われます。`service_role` という名前のクレーム自体は、マシンを認証したりリソースポリシーをバイパスしたりするものではありません。信頼できる認証境界のみがそのアイデンティティを確立できます。

## セッションポリシー制約を評価する {#evaluate-session-policy}

すでに認証済みのセッションに対してトランスポートやストレージに依存しない制約を強制するには、`@omnitron-dev/access/session-policy` を使用します：

```typescript
import {
  evaluateSessionPolicy,
  type SessionPolicy,
  type SessionFacts,
} from '@omnitron-dev/access/session-policy';

const policy: SessionPolicy = {
  requireMfa: true,
  maxSessionDuration: 480, // absolute age in minutes; token refresh does not reset it
  timeWindows: [
    { days: [1, 2, 3, 4, 5], startHour: 8, endHour: 20, timezone: 'UTC' },
  ],
};

const facts: SessionFacts = {
  hasMfa: true,
  createdAt: Date.now() - 60_000,
};

const decision = evaluateSessionPolicy(policy, facts);
// { allowed: true } or { allowed: false, reason: 'invalid_policy' | 'mfa_required' | 'session_expired' | 'outside_time_window' }
```

`evaluateSessionPolicy` は、不明なキー、無効な期間、不正な形式の時間枠（最大 64 ウィンドウ、有効な IANA タイムゾーン名）、または未来の `createdAt` タイムスタンプに対してフェイルクローズで動作します。日をまたぐ時間枠（`startHour > endHour`）は、その時間枠のタイムゾーンにおいて、指定された各曜日の `startHour` から翌日の `endHour` までを対象とします。`null` を渡すと、追加の制約なしでセッションを明示的に許可します。

## オプションのプラットフォームプリセットと移行 {#optional-platform-preset-and-migration}

このプリセットは `PLATFORM_ROLES`、`PlatformRole`、`ROLE_PRIORITY`、`rolePriority`、`effectiveLevel`、`canSeeUserWithRole`、`canModerateUserWithRole`、`visibleRolesFor`、`assignableRolesFor`、`expandRoles`、`expandRoleSet` をエクスポートします。

ランクは `user: 0`、`moderator: 1`、`security: 2`、`admin: 3`、`superadmin: 4` です。Security は user のみを継承し、admin はモデレーションとセキュリティを組み合わせます。廃止された `boss` クレームは互換性のために `user` へ展開されますが、独立したランクや割り当て可能性は持ちません。不明なクレームは、割り当て可能なプラットフォームロールになることなく展開処理をそのまま通過します。

既存の `titan-auth/access` からのインポートは引き続きサポートされます。新しい共有 UI／サーバーポリシーでは、`access/permissions` と、`access/roles` または `access/platform` のいずれかを直接インポートしてください。重要な厳格化として、不明な対象ロールは拒否されるようになりました。既存の有効なプラットフォームロールと権限パターンは従来の動作を維持します。移行の際は、Netron の explicit モードとアプリケーションの hierarchical モードを意図的に区別して維持してください。

## 検証とビルド予算 {#verification-and-build-budget}

ソースワークスペースで `pnpm --filter @omnitron-dev/access test` と `pnpm --filter @omnitron-dev/access check:bundle` を実行します。バンドルチェックはブラウザー向け ESM をコンパイルし、外部ランタイムモジュールや不要なロールプリセットを拒否して、テスト対象エントリーごとに minified で 8 KiB の予算を強制します。esbuild 0.28.2 を使用した場合、permission-checker フィクスチャは minified 328 バイト / gzip 242 バイト、role-factory フィクスチャは 1,651 バイト / 797 バイトです。これらは独立したフィクスチャの計測値であり、アプリケーション全体のバンドルサイズやレイテンシの測定値ではありません。

リグレッションスイートは、独立した階層、循環参照、プロトタイプ形状の名前、不明なロール、不変スナップショット、および両モードにおけるコンパイル済みマッチングと単一付与マッチングの網羅的な一致を検証します。コンシューマー側のテストでも、テナント所有権、トークン／セッションの失効、データベースでの強制適用をカバーする必要があります。
