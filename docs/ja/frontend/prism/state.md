---
id: "ja/frontend/prism/state"
slug: "/ja/docs/frontend/prism/state"
title: "状態と永続化"
description: "ローカルUIストア、永続化された設定、マイグレーション、およびサーバー状態との境界。"
locale: "ja"
canonicalId: "frontend/prism/state"
canonicalSha256: "e8c907bb68139eba"
---

# 状態と永続化 {#state-and-persistence}

ストアファクトリは `@omnitron-dev/prism/state` からインポートします。これらは Zustand をラップし、Immer による更新、オプションの永続化、および DevTools 連携を提供します。ローカルのインターフェース状態にはこれらのストアを使用してください。リモートのクエリ結果は、更新や無効化のルールを管理する[Netronのクエリキャッシュ](../netron/caching.md)に保持してください。

## ストアの選択 {#choose-a-store}

| ファクトリ | 用途 | 永続化 |
| --- | --- | --- |
| `createUIStore(initializer, name)` | パネル、選択状態、一時的なコントロール | 無効 |
| `createPrismStore(initializer, options)` | ミドルウェアを明示的に選択するストア | `options.persist` によるオプトイン |
| `createPersistedStore(initializer, name, persistOptions?)` | リロード後も保持される設定 | 有効（`persist` APIを公開） |

```typescript
import { createUIStore } from '@omnitron-dev/prism/state';

interface Selection {
  selectedId: string | null;
  select: (id: string | null) => void;
}

export const useSelection = createUIStore<Selection>((set) => ({
  selectedId: null,
  select: (id) => set((state) => { state.selectedId = id; }),
}), 'selection');
```

コンポーネント内では最小限のスライスを読み取ります：

```tsx
function SelectionLabel() {
  const selectedId = useSelection((state) => state.selectedId);
  return <span>{selectedId ?? 'Nothing selected'}</span>;
}
```

React の外部では、返されたストアの `getState()` および `subscribe()` を使用します。コンシューマーが破棄される際には、サブスクリプション解除関数を呼び出してください。任意のストアを `createSelectors(store)` でラップすると、型付きの `.use.<field>()` セレクターフックが自動的に生成されます。`createPrismStore` は、`persist.name` でキーを上書きしない限り、デフォルトで永続化キーに `prism-${name}` というプレフィックスを付けます。また、`options.devtools` は `typeof window !== 'undefined'` の場合にデフォルトで `true` になる点に注意してください（明示的に `devtools: false` を設定しない限り、本番ビルドも含まれます）。`createPersistedStore` から返される永続化ストアでは、設定のデフォルト値を初期化する際に `getDefaultSettings()` とあわせて `store.initializeDefaults(defaults)`（たとえば `useSettingsStore.initializeDefaults(defaults)`）を呼び出してください。

## 組み込みストア {#built-in-stores}

| フック | 責務 |
| --- | --- |
| `useSettingsStore` | テーマ設定、表示密度、`fontSize`（`12`〜`20` の範囲に制限）、`sidebarCollapsed`（`setSidebarCollapsed` / `getSidebarCollapsed`）、`tableRowsPerPage`（`setTableRowsPerPage` / `getTableRowsPerPage`）、`updateSettings`、`reset`、および `canReset` |
| `useThemeStore` | スタンドアロンのテーマストア（`@deprecated`）。`PrismProvider` ツリーに対して2つ目の信頼できる情報源（Source of Truth）を作成しないでください |
| `useUIStore` | 共有のインターフェース状態 |
| `useAuthStore` | ローカルの認証表示状態（初期値は `status: 'loading'` で、`partialize` により `{ status, sessionId }` のみを永続化） |

各組み込みストアは、`createSelectors(...)` でラップされたフックストア（`settingsStore`、`themeStore`、`uiStore`、および `authStore`）もエクスポートしており、React 向けの生成された `.use.<field>()` セレクターフックと、React 外部向けの `.getState()` および `.subscribe()` を提供します。プロバイダーベースのアプリケーションでは、[テーマガイド](./theme.md)に従って `useSettingsStore` を更新してください。ブラウザーストア内の認証状態はサーバーアクセスを強制するものではありません。RPC セッションには[Netron認証プロバイダー](../netron/auth.md)を使用してください。

## 意図的な設定の永続化 {#persist-preferences-deliberately}

```typescript
import { createPersistedStore } from '@omnitron-dev/prism/state';

interface Preferences {
  compact: boolean;
  setCompact: (compact: boolean) => void;
}

export const usePreferences = createPersistedStore<Preferences>(
  (set) => ({
    compact: false,
    setCompact: (compact) => set((state) => { state.compact = compact; }),
  }),
  'preferences',
  { version: 1 },
);
```

永続化ファクトリは、ストレージが利用できない場合のエラーを捕捉します。デフォルトのマイグレーションでは、名前と基本的な構造が現在のデフォルト値と引き続き一致するフィールドが保持されます。ドメインモデルが変更された場合は明示的なマイグレーションが必要です。プリミティブ型が一致していても、意味的な互換性が保証されるわけではありません。

`persist` インターフェースには、`hasHydrated`、`rehydrate`、`clearStorage`、`onHydrate`、`onFinishHydration`、`getOptions`、および `setOptions` が含まれます。設定に依存する画面をレンダリングする前にハイドレーションを確認し、アンマウント時にはハイドレーションリスナーを破棄してください。

構造化されたマイグレーション向けに、同じサブパスから `runMigrations`、`createVersionedStorage`、`createVersionedPersistOptions`、`createMigration`、`createRenameMigration`、`createAddFieldMigration`、`createRemoveFieldMigration`、および `createTransformMigration` がエクスポートされています。`validateMigrations` と `getMigrationInfo` はマイグレーションチェーンの検証に役立ちます。`exportSettings`、`importSettings`、`checkSettingsVersion`、`clearSettings`、および `createSettingsValidator` は、設定のインポートとリカバリーをサポートします。それぞれの最新のシグネチャについては、[APIインデックス](../../reference/api-index.mdx)を参照してください。

## サーバーレンダリングとテスト {#server-rendering-and-tests}

サーバー上ではリクエスト固有のストアを作成してください。そうしないと、モジュールレベルのミュータブルなストアによってリクエスト間でユーザー状態が共有される可能性があります。ブラウザーの永続化はハイドレーション後にのみ利用可能になります。サーバーとクライアントの両側で安定した初期状態をレンダリングしてから、永続化された設定を適用してください。

初期状態、アクション、リロード、バージョンアップグレード、およびストレージが利用できない場合をテストしてください。テスト間では分離されたストレージキーを使用し、ストアをリセットしてください。パスワード、秘密鍵、または信頼すべき権限判定を永続化された UI ストアに保存しないでください。
