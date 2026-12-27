---
sidebar_position: 6
id: "ja/auth/mental-model"
slug: "/ja/docs/auth/mental-model"
title: "メンタルモデル"
description: "認証済みアクターから権限およびリソースに至る、提案中のアプリケーションアクセス判定をたどります。"
locale: "ja"
canonicalId: "auth/mental-model"
canonicalSha256: "50b7a311ca757997"
---

# メンタルモデル {#mental-model}

:::caution{title="設計 RFC"}
このページでは、目標とする認可モデルについて説明します。現在の Omnitron が提供しているのは基本的な認証機能のみであり、以下に示すロール／権限／条件／RLS の階層構造は設計リファレンスです。
:::

```mermaid
flowchart TB
  Token["Verified JWT: sub, roles, permissions, pv, sid, cnf.fp"]
  Counter[("Permission version in Redis")]
  Invocation["Netron invocation wrapper"]
  Context["Admitted AuthContext"]
  Token --> Invocation
  Counter -->|Check permission version| Invocation
  Invocation -->|Admit request| Context
  Context --> Gate["Authorization gate"]
  Context --> RLS["Kysera row-level policies"]
  Context --> Policy["Organization policy"]
  Context --> Service["Service permission checks"]
  Gate --> Audit["Privileged-action audit"]
  RLS --> Audit
  Policy --> Audit
  Service --> Audit
```

4 つの層で構成されます。これらは **1 つ** のアイデンティティ（JWT から解決された `AuthContext`）、**1 つ** の権限マッチャー（`netron/auth/utils.ts` の `permissionMatches` / `hasPermission`）、**1 つ** のカウンター（`perm-v:{userId}`）、そして **1 つ** の監査シンク（`audit_logs`）を共有します。

## レイヤー 1 — ロール {#layer-1--roles}

ユーザーには 1 つ以上のロールが割り当てられます。各ロールはデフォルトの権限セットを定義します。ロールは粗粒度であり、プラットフォーム全体で 10 未満、組織ごとに数個程度です。ティア述語（`canModerateUserWithRole`）は `@yourorg/auth-utils/role-hierarchy` に配置されており、ロール優先度数値の唯一のコンシューマーです。特定の機能を制御するゲートでは、ロールではなく **権限** をチェックします。

## レイヤー 2 — 権限 {#layer-2--permissions}

正規レジストリ内の文字列であり、`permissionMatches` によって照合され、発行時に JWT に埋め込まれます。`.*` ワイルドカードは、そのプレフィックス配下のキーセットに展開されます（アスタリスクのない裸のプレフィックスは階層的な付与では *なく*、完全一致するキーのみにマッチします）。このマッチャーは「この付与済みセットが、この必須権限を認可するか？」を判定するための **唯一の信頼できる情報源（Single Source of Truth）** であり、プラットフォームスコープと組織スコープの両方、サーバー側の `@Auth` デコレーター、@kysera/rls のポリシー ctx、そしてフロントエンドの `<PermissionGuard>` / `usePermission()` でそのまま使用されます。

## レイヤー 3 — ABAC 条件 {#layer-3--abac-conditions}

ロールと権限だけでは不十分な場合、`PolicyDefinition` が属性テスト（時間枠、直近のステップアップ MFA、リクエスト IP、機能フラグ、レート制限）を付与します。一般的なパターンは組み込みファクトリーでカバーされており、カスタムポリシーは `PolicyEngine` に登録されるプレーンなオブジェクトです。合成には `{and|or|not}` を使用します。

## レイヤー 4 — RLS {#layer-4--rls}

@kysera/rls ポリシーはすべての DB クエリで発動し、アプリケーション側のゲートが参照するものと同じ `AuthContext` を消費します。STRICT ティア（`audit_logs`、`platform_roles`、`users`、`user_sessions`、`organization_roles`）は認証コンテキストが欠落している場合にフェイルクローズするため、コンテキストなしの生 SQL からデータが漏洩することはありません。その他のテーブルは、匿名読み取りに対してパーミッシブに動作します。

## ライブ伝播 {#live-propagation}

ユーザーの実効権限セットが変更されるたびに、`perm-v:{userId}` がインクリメントされます。呼び出しラッパーは、すべての呼び出し時に JWT の `pv` スナップショットをライブカウンターと比較します。不一致の場合はリフレッシュトークンフローが実行され、更新されたセットを含む新しい JWT が発行されます。伝播ウィンドウは 1 回の RPC ラウンドトリップに制限されており、再サインインは不要です。

## なぜ単一のメンタルモデルなのか？ {#why-one-mental-model}

統合以前は、次のような問題がありました。

- プラットフォームスコープのマッチャー（`shared/permissions.ts`）は `.*` ワイルドカードのみを受け入れていました。
- 組織スコープのマッチャー（`dynamic-policy.service.ts`）はセグメントワイルドカードを走査し、さらに階層的なプレフィックス付与も有効にしていました。
- 2 つのレジストリ（`shared/permissions.ts` と org-roles JSON）の間で不整合が生じる可能性がありました。
- フロントエンドに 3 箇所存在した `ADMIN_ROLES = ['admin','superadmin']` のコピーが乖離していました。
- `audit_logs` にパススルーの RLS ポリシーが設定されていました。
- `/admin` ルートが手書きのロールセットでゲートされており、モデレーターティアやセキュリティティアが暗黙的に除外されていました。

これらはすべて実際に発生したバグでした。上記のアーキテクチャは、各レイヤーが基盤を共有することでこれらの問題を解消します。予期しない形で認可された（または拒否された）場合に確認すべき場所は、ただ 1 箇所だけになります。

## 関連項目 {#see-also}

- [権限](./permissions.md) — 文法、マッチャー、レジストリ。
- [ユーザーごとのオーバーライド](./overrides.md) — 加算的付与とライブ伝播。
- [ABAC 条件](./abac-conditions.md) — 権限以外のゲート。
- [RLS ブリッジ](./rls-bridge.md) — DB レイヤーの強制と permVer の配線。
- [監査証跡](./audit-trail.md) — アカウンタビリティレイヤー。
