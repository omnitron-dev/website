---
id: "ja/auth/access-policy"
slug: "/ja/docs/auth/access-policy"
title: "共有アクセスポリシー"
description: "発行者、サーバー、インターフェース間で共有される、軽量でポータブルなロールとパーミッション。"
locale: "ja"
canonicalId: "auth/access-policy"
canonicalSha256: "0fe572dc00beb837"
---

# 共有アクセスポリシー {#shared-access-policy}

`@omnitron-dev/access` は、依存関係のない実装済みのポリシーコアです。ブラウザー、サーバー、ワーカーのいずれでも動作します。独自のロール語彙とパーミッションカタログを使用することも、オプションのプラットフォームプリセットをインポートすることもできます。認証、永続化、リソース所有権、およびインフラストラクチャは、それぞれ別の選択肢として分離されています。

本ガイドは、現在のソースワークスペースに基づいています。このパッケージを含むレジストリリリースを利用する場合は、通常どおりインストールしてください。

```bash
pnpm add @omnitron-dev/access
```

そのリリースより前に利用する場合は、フレームワークワークスペースからビルドおよびパックを行い、生成されたアーカイブをアプリケーションに追加してロックファイルをコミットしてください。

```bash
pnpm --filter @omnitron-dev/access build
pnpm --filter @omnitron-dev/access pack --pack-destination /tmp/access-package
# In the consuming application:
mkdir -p vendor
cp /tmp/access-package/omnitron-dev-access-0.3.1.tgz vendor/
pnpm add ./vendor/omnitron-dev-access-0.3.1.tgz
```

再現可能なチェックアウトを実現するには、アーカイブをアプリケーションの `vendor/` ディレクトリにコピーし、相対パスの `file:vendor/...tgz` 依存関係を使用してください。フレームワークワークスペースとインストールされたレジストリバージョンは異なる場合があるため、新しいエントリーポイントを採用する前に、インストール済みパッケージの `exports` を確認してください。

## 必要なものだけを正確に選択する {#choose-exactly-what-you-need}

| エントリーポイント | 内容 |
| --- | --- |
| `@omnitron-dev/access` | ロールファクトリとパーミッションプリミティブ |
| `@omnitron-dev/access/roles` | `createRoleHierarchy`、`RoleDefinition`、`RoleHierarchy` |
| `@omnitron-dev/access/permissions` | マッチング、コンパイル済みチェック、カタログヘルパーおよび型 |
| `@omnitron-dev/access/platform` | オプションの `user` → `superadmin` プリセット |
| `@omnitron-dev/titan-auth/access` | コアおよびプラットフォームプリセットの互換ファサード |

このパッケージは `sideEffects: false` を指定して ESM と型宣言を提供しています。Node の組み込みモジュール、JWT ライブラリ、Titan コンテナー、React、ネットワーククライアントはいずれもインポートしません。限定されたサブパスインポートとルートからの名前付きインポートの双方がツリーシェイキングに対応しています。パーミッションヘルパーをインポートしても、プラットフォーム階層は構築されません。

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

ランクと継承は異なる問いに答えるものです。`level` は可視性、モデレーション、割り当ての順序を定めます。`inherits` は明示的にケイパビリティを追加します。レビュアーは作成者より高いランクを持ちますが、作成権限を継承するわけではありません。同ランクのリサーチロールとカスタマーロールは独立したままにできます。継承は非巡回でなければならず、未知の親、無効なランク、空の定義は構築時に失敗します。

定義はコピーされ、展開は事前計算されます。返却された配列によってポリシーが変更されることはありません。独立したアプリケーションでも、グローバル設定や共有状態なしにロール名を再利用できます。

| 操作 | 契約 |
| --- | --- |
| `rolePriority(role)` | 既知のランク。未知、null、または undefined の場合は `-1` |
| `effectiveLevel(roles)` | 認識された最高ランク。存在しない場合は `-1` |
| `canSeeRole(actorRoles, targetRole)` | アクターのランク以下である既知のターゲット |
| `canModerateRole(actorRoles, targetRole)` | アクターのランクより厳密に低い既知のターゲット |
| `visibleRolesFor(actorRoles, candidates)` | 可視性に基づいて候補をフィルタリング |
| `assignableRolesFor(actorRoles, candidates, currentRole?)` | ランク内で割り当て可能な既知の候補。指定された現在のロールは除外 |
| `expandRoles(role)` / `expandRoleSet(roles)` | 安定した重複排除済みの継承展開 |
| `priorities` | SQL 生成などのアダプター向けの凍結されたプロトタイプなしのルックアップ |

未知のロールが可視性、モデレーション、または割り当ての対象になることはありません。展開では独立したロールを持つアプリケーションのために未知のクレームを保持しますが、文字列を保持することはその権限を確立するものではありません。ポリシーを呼び出す前にプリンシパルを認証し、永続化されたグラントをカタログに対して検証してください。

## パーミッションカタログを共有する {#share-a-permission-catalog}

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

`PermissionDefinition<Scope>` は、アプリケーションのスコープ語彙を保持します。`domain`、`category`、`label`、`description`、`risk` は管理インターフェースを支援するためのものであり、マッチングには影響しません。新しいグラントを検証する前に、カタログを関連するスコープに制限してください。`*` はバリデーターによって受け入れられるため、誰がそれを委譲できるかは別途強制してください。

## マッチングセマンティクスを明示的に選択する {#select-matching-semantics-explicitly}

| グラント → 必要とされるキー | `explicit` | `hierarchical`（デフォルト） |
| --- | --- | --- |
| `documents.read` → `documents.read` | true | true |
| `documents` → `documents.read` | false | true |
| `documents.*` → `documents.read` | true | true |
| `documents.*` → `documents` | false | false |
| `documents.*` → `documents.` | true（トランスポート互換） | false |
| `document` → `documents.read` | false | false |
| `research` → `research:read` | false | false |
| `*` → 任意のキー | true | true |

ドットは階層を定義し、コロンはリテラル文字として扱われます。汎用的な glob や正規表現言語はありません。ワイルドカードの意味を持つのは完全な `*` と末尾の `.*` のみです。アプリケーションのカタログでは、検証済みの空でない具体的なキーを使用することを推奨します。

`permissionGrants` は 1 つのグラントを比較します。`hasPermission` はリストを走査して 1 つの必要なキーを探します。`createPermissionChecker` はグラントのスナップショットを 1 度だけ作成し、厳密な Set ルックアップを使用して必要なキーのドット境界を探索します。そのため、繰り返しチェックを行ってもすべてのグラントを走査することはありません。プリンシパルまたはグラントを変更した後はチェッカーを再構築してください。リクエストをまたいでグローバルなチェッカーを保持しないでください。

`hasAllPermissions` と `hasAnyPermission` は呼び出しごとに 1 回コンパイルされます。必要なキーが空の場合、all-of（すべて一致）は満たされ、any-of（いずれか一致）は失敗します。`resolvePermissions` は認識された有効なキーをカタログ順に返します。`expandWildcards` は互換用ヘルパーであり、ワイルドカードを展開する一方で、未登録のものを含め具体的なグラントはそのまま保持します。

## 認証と強制を組み合わせる {#compose-authentication-and-enforcement}

- オペークセッションを使用する場合は、セッションアダプターからアカウントとグラントを読み込み、純粋なポリシーを評価します。JWT や Titan Auth は不要です。
- [共有セッションプリセット](../titan/modules/shared-session.md)を使用する場合は、`roleExpander: rolePolicy.expandRoleSet` を渡します。トークンの発行時と検証時で同じ定義を使用してください。発行者、セッション名前空間、および失効ポリシーは認証アダプター側に保持してください。
- Netron の `@Auth` ゲートでは、パーミッションマッチングは **explicit** のまま維持されます。既存のヘルパーは、そのトランスポート契約を変更することなく、このコアに委譲するようになりました。
- UI では、同じカタログとマッチャーを使用して表示するアクションを決定します。それでも、すべてのミューテーションには現在の権限に対するサーバー側の判定が必要です。

ロールを割り当てる前に、アクターがターゲットの現在のロールをモデレートできることを確認し、要求されたロールを許可された選択肢に対して検証し、自己編集ルールおよびテナントルールを強制してください。ドロップダウンの選択肢だけではアクセスゲートになりません。SQL フィルタリングでは、レベルを比較する前に未知のターゲットランクを拒否してください。`-1 <= 3` だけでは、未知のロールを誤って公開してしまいます。ポリシーのルックアップに失敗した場合はアクセスを拒否してください。空の除外リストは無制限のグラントになってしまいます。

サービスアイデンティティは人間のロールランクとは別個です。`service_role` という名前のクレーム自体は、マシンを認証したりリソースポリシーをバイパスしたりするものではありません。信頼された認証境界のみがそのアイデンティティを確立できます。

## オプションのプラットフォームプリセットと移行 {#optional-platform-preset-and-migration}

このプリセットは、`PLATFORM_ROLES`、`PlatformRole`、`ROLE_PRIORITY`、`rolePriority`、`effectiveLevel`、`canSeeUserWithRole`、`canModerateUserWithRole`、`visibleRolesFor`、`assignableRolesFor`、`expandRoles`、および `expandRoleSet` をエクスポートします。

ランクは `user: 0`、`moderator: 1`、`security: 2`、`admin: 3`、`superadmin: 4` です。Security は user のみを継承し、admin は moderation と security を組み合わせます。廃止された `boss` クレームは互換性のために `user` に展開されますが、独立したランクや割り当て可能性は持ちません。未知のクレームは割り当て可能なプラットフォームロールになることなく展開をそのまま通過します。

既存の `titan-auth/access` インポートは引き続きサポートされます。新しい共有 UI/サーバーポリシーでは、`access/permissions` と、`access/roles` または `access/platform` のいずれかを直接インポートしてください。重要な厳格化として、未知のターゲットロールが拒否されるようになります。既存の有効なプラットフォームロールとパーミッションパターンは従来の動作を維持します。移行時には、Netron の explicit モードとアプリケーションの hierarchical モードを意図的に使い分けてください。

## 検証とビルドバジェット {#verification-and-build-budget}

ソースワークスペースで `pnpm --filter @omnitron-dev/access test` および `pnpm --filter @omnitron-dev/access check:bundle` を実行します。バンドルチェックはブラウザー向け ESM をコンパイルし、外部ランタイムモジュールと不要なロールプリセットを拒否し、テスト対象のエントリーごとに 8 KiB（minified）のバジェットを強制します。esbuild 0.28.2 では、permission-checker フィクスチャは minified で 328 バイト / gzip で 242 バイト、role-factory フィクスチャは 1,651 バイト / 797 バイトです。これらは独立したフィクスチャの数値であり、アプリケーションのバンドルサイズやレイテンシの測定値ではありません。

リグレッションスイートでは、独立した階層、循環、プロトタイプ形状の名前、未知のロール、イミュータブルなスナップショット、および両モードにおけるコンパイル済みマッチングと単一グラントマッチングの網羅的な一致を検証します。コンシューマー側のテストでは、テナント所有権、トークン/セッションの失効、およびデータベースによる強制もカバーする必要があります。
