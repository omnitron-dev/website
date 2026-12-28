---
id: "ja/frontend/prism/state"
slug: "/ja/docs/frontend/prism/state"
title: "状態と永続化"
description: "ローカル UI ストア、永続化された設定、マイグレーション、およびサーバー状態との境界について解説します。"
locale: "ja"
canonicalId: "frontend/prism/state"
canonicalSha256: "abd74771073f6eff"
---

# 状態と永続化 {#state-and-persistence}

`@omnitron-dev/prism/state` からストアファクトリをインポートします。これらのファクトリは、Zustand を Immer による更新、オプションの永続化、および DevTools 連携でラップしています。これらのストアはローカルのインターフェース状態に使用してください。リモートのクエリ結果は、更新や無効化のルールを管理する [Netron のクエリキャッシュ](../netron/caching.md) に保持してください。

## ストアの選択 {#choose-a-store}

| ファクトリ | 用途 | 永続化 |
| --- | --- | --- |
| `createUIStore(initializer, name)` | パネル、選択状態、および一時的なコントロール | 無効 |
| `createPrismStore(initializer, options)` | ミドルウェアを明示的に選択するストア | `options.persist` によるオプトイン |
| `createPersistedStore(initializer, name, persistOptions?)` | リロード後も保持される設定 | 有効（`persist` API を公開） |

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

コンポーネントでは最小のスライスを読み取ります：

```tsx
function SelectionLabel() {
  const selectedId = useSelection((state) => state.selectedId);
  return <span>{selectedId ?? 'Nothing selected'}</span>;
}
```

React の外部では、返されたストアの `getState()` と `subscribe()` を使用します。コンシューマーが破棄される際には、必ず unsubscribe 関数を呼び出してください。任意のストアを `createSelectors(store)` でラップすると、型付きの `.use.<field>()` セレクターフックが自動的に生成されます。`createPrismStore` は永続化キーに `prism-${name}` というプレフィックスを自動的に付与します。設定のデフォルト値をブートストラップする場合は、`PersistedStore.initializeDefaults(defaults)` と `getDefaultSettings()` を使用してください。

## 組み込みストア {#built-in-stores}

| フック | 責務 |
| --- | --- |
| `useSettingsStore` | テーマ設定、密度、ナビゲーション、およびアプリケーション設定 |
| `useThemeStore` | スタンドアロンのテーマストア（`PrismProvider` ツリーに対して第 2 の信頼できる情報源を作成しないでください） |
| `useUIStore` | 共有のインターフェース状態 |
| `useAuthStore` | ローカルの認証表示状態 |

各フックには、フックではないエイリアスとして `settingsStore`、`themeStore`、`uiStore`、`authStore` もそれぞれエクスポートされています。プロバイダーベースのアプリケーションでは、[テーマガイド](./theme.md) に従って `useSettingsStore` を更新してください。ブラウザーストア内の認証状態はサーバーアクセスを強制するものではありません。RPC セッションには [Netron 認証プロバイダー](../netron/auth.md) を使用してください。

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

永続化ファクトリは、ストレージが利用できない場合のエラーを捕捉します。デフォルトのマイグレーションは、名前と基本的な形状が現在のデフォルト値と一致するフィールドを保持します。ドメインモデルが変更された場合は、明示的なマイグレーションが必要です。プリミティブ型が一致していても、セマンティックな互換性が保証されるわけではありません。

`persist` サーフェスには、`hasHydrated`、`rehydrate`、`clearStorage`、`onHydrate`、`onFinishHydration`、`getOptions`、および `setOptions` が含まれます。設定に依存する画面をレンダリングする前にハイドレーション状態を確認し、アンマウント時にはハイドレーションリスナーを破棄してください。

構造化されたマイグレーション向けに、同じサブパスから `runMigrations`、`createVersionedStorage`、`createVersionedPersistOptions`、`createMigration`、`createRenameMigration`、`createAddFieldMigration`、`createRemoveFieldMigration`、および `createTransformMigration` がエクスポートされています。マイグレーションチェーンの検査には `validateMigrations` と `getMigrationInfo` が役立ちます。設定のインポートとリカバリーは、`exportSettings`、`importSettings`、`checkSettingsVersion`、`clearSettings`、および `createSettingsValidator` でサポートされています。現在の各シグネチャについては、[API インデックス](../../reference/api-index.mdx) を参照してください。

## サーバーレンダリングとテスト {#server-rendering-and-tests}

サーバー上ではリクエスト固有のストアを作成してください。モジュールレベルのミュータブルなストアを使用すると、リクエスト間でユーザー状態が共有されてしまう可能性があります。ブラウザーの永続化はハイドレーション後にのみ利用可能です。サーバーとクライアントの双方で安定した初期状態をレンダリングし、その後で永続化された設定を適用してください。

初期状態、アクション、リロード、バージョンアップグレード、およびストレージ利用不可のケースをテストしてください。テスト間では分離されたストレージキーを使用し、ストアをリセットしてください。パスワード、秘密鍵、または権威ある権限判定を永続化された UI ストアに決して保存しないでください。
