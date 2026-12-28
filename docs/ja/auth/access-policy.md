---
id: "ja/auth/access-policy"
slug: "/ja/docs/auth/access-policy"
title: "共有アクセスポリシー"
description: "発行者、サーバー、インターフェース間で共有される、小型でポータブルなロールと権限です。"
locale: "ja"
canonicalId: "auth/access-policy"
canonicalSha256: "b823d8583659c913"
---

# 共有アクセスポリシー {#shared-access-policy}

`@omnitron-dev/access` は、依存関係のない実装済みのポリシーコアです。ブラウザー、サーバー、ワーカーで動作します。独自のロール語彙や権限カタログを使用することも、オプションのプラットフォームプリセットをインポートすることもできます。認証、永続化、リソース所有権、インフラストラクチャは引き続き個別に選択できます。

[Omnitron パッケージレジストリ](../getting-started/package-registry.md)からインストールしてください。

```bash
pnpm add @omnitron-dev/access
```

## 必要なものだけを選択する {#choose-exactly-what-you-need}

| エントリーポイント | 内容 |
| --- | --- |
| `@omnitron-dev/access` | ロールファクトリと権限プリミティブ |
| `@omnitron-dev/access/roles` | `createRoleHierarchy`、`RoleDefinition`、`RoleHierarchy` |
| `@omnitron-dev/access/permissions` | マッチング、コンパイル済みチェック、カタログヘルパー、および型 |
| `@omnitron-dev/access/platform` | オプションの `user` → `superadmin` プリセット |
| `@omnitron-dev/access/session-policy` | `evaluateSessionPolicy`、`SessionPolicy`、`SessionFacts`、`SessionPolicyDecision` |
| `@omnitron-dev/titan-auth/access` | コアおよびプラットフォームプリセットの互換性ファサード |

このパッケージは `sideEffects: false` を設定した ESM と型定義を提供します。Node 組み込みモジュール、JWT ライブラリ、Titan コンテナー、React、ネットワーククライアントはインポートしません。狭い範囲でのインポートとルートからの名前付きインポートのいずれも Tree Shaking に対応しています。権限ヘルパーをインポートしても、プラットフォーム階層は構築されません。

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

ランクと継承は異なる問いに答えます。`level` は可視性、モデレーション、割り当ての順序を決定します。`inherits` は明示的にケイパビリティを追加します。レビュアーは作成者より高いランクを持ちますが、作成権限は継承しません。同じランクの調査ロールと顧客ロールは独立したまま保つことができます。継承は非巡回（acyclic）でなければならず、不明な親、無効なランク、空の定義は構築時に失敗します。

定義はコピーされ、展開結果は事前計算されます。返された配列からポリシーを変更することはできません。独立したアプリケーションでも、グローバル設定や共有状態なしにロール名を再利用できます。

| 操作 | コントラクト |
| --- | --- |
| `rolePriority(role)` | 既知のランク。不明、`null`、または `undefined` の場合は `-1` |
| `effectiveLevel(roles)` | 認識された最も高いランク。存在しない場合は `-1` |
| `canSeeRole(actorRoles, targetRole)` | アクターのランク以下である既知のターゲット |
| `canModerateRole(actorRoles, targetRole)` | アクターのランクより厳密に下である既知のターゲット |
| `visibleRolesFor(actorRoles, candidates)` | 可視性に基づいて候補をフィルター |
| `assignableRolesFor(actorRoles, candidates, currentRole?)` | ランク内の既知で割り当て可能な候補（指定された現在のロールは除外） |
| `expandRoles(role)` / `expandRoleSet(roles)` | 安定的で重複排除された継承展開 |
| `priorities` | SQL 生成などのアダプター向けの凍結されたプロトタイプフリーのルックアップ |

不明なロールが可視性、モデレーション、または割り当てのターゲットになることはありません。展開処理では、独立したロールを持つアプリケーションのために不明なクレームをそのまま保持しますが、文字列を保持してもその権限が確立されるわけではありません。ポリシーを呼び出す前にプリンシパルを認証し、永続化されたグラントをカタログに対して検証してください。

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

`PermissionDefinition<Scope>` はアプリケーションのスコープ語彙を保持します。`domain`、`category`、`label`、`description`、`risk` は管理インターフェースをサポートするためのものであり、マッチングには影響しません。新しいグラントを検証する前に、カタログを関連するスコープに制限してください。`*` はバリデーターによって受け入れられるため、誰がそれを委任できるかは別途強制してください。

## マッチングセマンティクスを明示的に選択する {#select-matching-semantics-explicitly}

| グラント → 必須権限 | `explicit` | `hierarchical`（デフォルト） |
| --- | --- | --- |
| `documents.read` → `documents.read` | true | true |
| `documents` → `documents.read` | false | true |
| `documents.*` → `documents.read` | true | true |
| `documents.*` → `documents` | false | false |
| `documents.*` → `documents.` | true（トランスポート互換） | false |
| `document` → `documents.read` | false | false |
| `research` → `research:read` | false | false |
| `*` → 任意のキー | true | true |

ドットは階層を定義し、コロンはリテラル文字として扱われます。汎用的な glob や正規表現言語はありません。ワイルドカードの意味を持つのは単独の `*` と末尾の `.*` のみです。アプリケーションのカタログでは、検証済みの空でない具象キーを使用することを推奨します。

`permissionGrants` は 1 つのグラントを比較します。`hasPermission` はリストをスキャンして 1 つの必須キーを確認します。`createPermissionChecker` はグラントを一度スナップショット化し、正確な Set ルックアップを使用して必須キーのドット境界を探索します。したがって、繰り返しチェックを行ってもすべてのグラントをスキャンすることはありません。プリンシパルまたはグラントを変更した後はチェッカーを再構築し、リクエスト間でグローバルなチェッカーを保持しないでください。

`hasAllPermissions` と `hasAnyPermission` は呼び出しごとに 1 回コンパイルされます。必須権限が空の場合、all-of は満たされ、any-of は失敗します。`resolvePermissions` は認識された有効なキーをカタログ順で返します。`expandWildcards` は互換性ヘルパーであり、ワイルドカードを展開しますが、未登録のものを含め具象グラントをそのまま保持します。

## 認証と強制適用を組み合わせる {#compose-authentication-and-enforcement}

- オペークセッションを使用する場合は、セッションアダプターからアカウントとグラントを読み込み、純粋なポリシーを評価します。JWT や Titan Auth は不要です。
- [shared-session プリセット](../titan/modules/shared-session.md)を使用する場合は、`roleExpander: rolePolicy.expandRoleSet` を渡します。トークンの発行時と検証時で同じ定義を使用してください。発行者、セッション名前空間、失効ポリシーは認証アダプターに保持します。
- Netron の `@Auth` ゲートでは、権限マッチングは **explicit** のまま維持されます。既存のヘルパーは、そのトランスポートコントラクトを変更せずにこのコアへ委譲するようになりました。
- UI では、同じカタログとマッチャーを使用して表示するアクションを決定します。すべてのミューテーション（変更操作）には、依然として現在の権限に基づくサーバー側の判断が必要です。

ロールを割り当てる前に、アクターがターゲットの現在のロールをモデレートできることを確認し、要求されたロールを許可された選択肢に対して検証し、自己編集ルールおよびテナントルールを強制してください。ドロップダウンの選択肢だけではアクセスゲートにはなりません。SQL フィルタリングでは、レベルを比較する前に不明なターゲットランクを拒否してください。`-1 <= 3` だけでは誤って不明なロールが公開されてしまいます。ポリシールックアップに失敗した場合はアクセスを拒否してください。空の除外リストは無制限のグラントになってしまいます。

サービスアイデンティティは人間のロールランクとは別個です。`service_role` という名前のクレームだけではマシンを認証したりリソースポリシーをバイパスしたりすることはありません。信頼された認証境界のみがそのアイデンティティを確立できます。

## セッションポリシー制約を評価する {#evaluate-session-policy}

すでに認証されたセッションに対してトランスポートおよびストレージに依存しない制約を強制するには、`@omnitron-dev/access/session-policy` を使用します。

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

`evaluateSessionPolicy` は、不明なキー、無効な期間、不正な時間枠（最大 64 枠、有効な IANA タイムゾーン名）、または未来の `createdAt` タイムスタンプ（`maxSessionDuration` が設定されている場合に常にチェック）に対してフェイルクローズ（拒否）します。夜間をまたぐ時間枠（`startHour > endHour`）は、その時間枠のタイムゾーンにおいて、指定された各曜日の `startHour` から翌日の `endHour` までにわたります。`null` を渡すと、追加の制約なしでセッションを明示的に許可します。

## オプションのプラットフォームプリセットと移行 {#optional-platform-preset-and-migration}

このプリセットは `PLATFORM_ROLES`、`PlatformRole`、`ROLE_PRIORITY`、`rolePriority`、`effectiveLevel`、`canSeeUserWithRole`、`canModerateUserWithRole`、`visibleRolesFor`、`assignableRolesFor`、`expandRoles`、`expandRoleSet` をエクスポートします。

ランクは `user: 0`、`moderator: 1`、`security: 2`、`admin: 3`、`superadmin: 4` です。security は user のみを継承し、admin は moderation と security を組み合わせます。廃止された `boss` クレームは互換性のために `user` に展開されますが、独立したランクや割り当て可能性は持ちません。不明なクレームは展開をそのまま通過しますが、割り当て可能なプラットフォームロールにはなりません。

既存の `titan-auth/access` インポートは引き続きサポートされます。新しい共有 UI／サーバーポリシーでは、`access/permissions` と、`access/roles` または `access/platform` のいずれかを直接インポートしてください。重要な厳格化として、不明なターゲットロールが拒否されるようになりました。既存の有効なプラットフォームロールと権限パターンは従来の動作を保持します。移行時には、Netron の explicit モードとアプリケーションの hierarchical モードを意図的に区別して維持してください。

## 検証とビルド予算 {#verification-and-build-budget}

ソースワークスペースで `pnpm --filter @omnitron-dev/access test` と `pnpm --filter @omnitron-dev/access check:bundle` を実行してください。バンドルチェックはブラウザー ESM をコンパイルし、外部ランタイムモジュールや不要なロールプリセットを拒否し、テスト対象の各エントリーに対して 8 KiB（minified）の予算を強制します。esbuild 0.28.2 では、permission-checker フィクスチャは minified で 328 バイト / gzip で 242 バイト、role-factory フィクスチャは 1,651 バイト / 797 バイトです。これらは独立したフィクスチャの値であり、アプリケーションのバンドルサイズやレイテンシの測定値ではありません。

リグレッションスイートは、独立した階層、循環、プロトタイプ形状の名前、不明なロール、イミュータブルなスナップショット、および両モードにおけるコンパイル済みマッチングと単一グラントマッチングの網羅的な一致をカバーしています。コンシューマー側のテストでは、テナント所有権、トークン／セッション失効、データベースでの強制適用もカバーする必要があります。
