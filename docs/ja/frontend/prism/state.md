---
id: "ja/frontend/prism/state"
slug: "/ja/docs/frontend/prism/state"
title: "状態管理と永続化"
description: "ローカル UI ストア、永続化された設定、マイグレーション、およびサーバーステートとの境界。"
locale: "ja"
canonicalId: "frontend/prism/state"
canonicalSha256: "98573e8437ba6b5e"
---

# 状態管理と永続化 {#state-and-persistence}

ストアファクトリは `@omnitron-dev/prism/state` からインポートします。これらは Zustand をラップし、Immer による更新、オプションの永続化、および DevTools 連携を提供します。これらのストアはローカルのインターフェース状態に使用してください。リモートのクエリ結果は、更新と無効化のルールを管理する [Netron のクエリキャッシュ](../netron/caching.md)に保持してください。

## ストアの選択 {#choose-a-store}

| ファクトリ | 用途 | 永続化 |
| --- | --- | --- |
| `createUIStore(initializer, name)` | パネル、選択状態、および一時的なコントロール | 無効 |
| `createPrismStore(initializer, options)` | ミドルウェアを明示的に選択できるストア | `options.persist` によるオプトイン |
| `createPersistedStore(initializer, name, persistOptions?)` | リロードを跨いで保持される設定 | 有効（`persist` API を公開） |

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

React の外部では、返されたストアの `getState()` と `subscribe()` を使用します。コンシューマーが破棄される際は、必ずアンサブスクライブ関数を呼び出してください。

## 組み込みストア {#built-in-stores}

| フック | 責務 |
| --- | --- |
| `useSettingsStore` | テーマ設定、密度、ナビゲーション、およびアプリケーション設定 |
| `useThemeStore` | スタンドアロンのテーマストア。`PrismProvider` ツリーに対して二重の信頼できる情報源を作らないでください |
| `useUIStore` | 共有インターフェース状態 |
| `useAuthStore` | ローカルの認証表示状態 |

それぞれ非フックのエイリアスとして `settingsStore`、`themeStore`、`uiStore`、`authStore` もエクスポートしています。プロバイダーベースのアプリケーションでは、[テーマガイド](./theme.md)に従って `useSettingsStore` を更新してください。ブラウザーストア内の認証状態はサーバーアクセスを強制するものではありません。RPC セッションには [Netron 認証プロバイダー](../netron/auth.md)を使用してください。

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

永続化ファクトリは、ストレージが利用できない場合のエラーを捕捉します。デフォルトのマイグレーションは、名前と基本的な形状が現在のデフォルト値と一致するフィールドを保持します。ドメインモデルが変更された場合は明示的なマイグレーションが必要です。プリミティブ型が一致しているだけでは意味的な互換性は保証されません。

`persist` インターフェースには `hasHydrated`、`rehydrate`、`clearStorage`、`onHydrate`、`onFinishHydration`、`getOptions`、および `setOptions` が含まれます。設定に依存する画面をレンダリングする前にハイドレーションを確認し、アンマウント時にはハイドレーションリスナーを破棄してください。

構造化されたマイグレーション向けに、同じサブパスから `runMigrations`、`createVersionedStorage`、`createVersionedPersistOptions`、`createMigration`、`createRenameMigration`、`createAddFieldMigration`、`createRemoveFieldMigration`、および `createTransformMigration` もエクスポートされています。`validateMigrations` と `getMigrationInfo` はマイグレーションチェーンの検査に役立ちます。`exportSettings`、`importSettings`、`checkSettingsVersion`、`clearSettings`、および `createSettingsValidator` は設定のインポートとリカバリーをサポートします。各機能の最新のシグネチャについては、[API インデックス](../../reference/api-index.mdx)を参照してください。

## サーバーレンダリングとテスト {#server-rendering-and-tests}

サーバー側ではリクエストごとに専用のストアを作成してください。モジュールレベルのミュータブルなストアを使うと、リクエスト間でユーザー状態が共有されてしまう可能性があります。ブラウザーの永続化はハイドレーション後にのみ利用可能です。双方で安定した初期状態をレンダリングしてから、永続化された設定を適用してください。

初期状態、アクション、リロード、バージョンアップグレード、およびストレージ利用不可時の動作をテストしてください。テストごとに分離されたストレージキーを使用し、テスト間でストアをリセットしてください。パスワード、秘密鍵、または権限に関する信頼すべき判断結果を永続化 UI ストアに保存しないでください。
