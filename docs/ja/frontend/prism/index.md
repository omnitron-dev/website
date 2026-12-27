---
sidebar_position: 1
id: "ja/frontend/prism/index"
slug: "/ja/docs/frontend/prism"
title: "概要"
description: "本番環境向け React フロントエンドのためのデザインシステム — MUI v9 + Prism。"
locale: "ja"
canonicalId: "frontend/prism/index"
canonicalSha256: "7fb0161d9c03dbd3"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> はデザインシステムです。**MUI v9** + **React 19** を基盤とし、**react-hook-form + zod** と統合され、**Vite / Next / Remix** ですぐに利用できる、テーマ対応の事前構成済みコンポーネントと UI ブロック一式を提供します。

```bash
pnpm add @omnitron-dev/prism
```

React Server Components で使用する場合は、プロバイダーやインタラクティブな Prism コンポーネントをクライアント境界に配置してください。公開されている UI エントリーポイントには `"use client"` が宣言されています。サーバーサイドの HTTP 呼び出しには、`@omnitron-dev/prism/http` を直接インポートしてください。

:::tip{title="React 19 + MUI v9 のイディオム"}
Prism は両アップストリームの最新パターンを採用しています。

- **`forwardRef` を使わない設計** — React 19 では `ref` が props 経由で直接渡されるため、すべてのコンポーネントが通常の prop として `ref` を受け取ります。
- **`slotProps` API** — 従来の `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` / `BackdropProps={...}` / `componentsProps={...}` 系のプロパティを置き換える v9 の API です。
- **`size={{ xs, sm, md }}` を備えた統合 `<Grid>`** — v1 の `<Grid item xs={...}>` 短縮記法は廃止されました。
- **グループ化されたコントロール用の位置クラス** — `ToggleButtonGroup` と `ButtonGroup` は子要素に `firstButton` / `middleButton` / `lastButton` を付与します。テーマのオーバーライドでは、非推奨となった `:not(:first-of-type)` 兄弟セレクタではなくこれらのクラスを対象にします。

利用側での移行チートシートについては、[コンポーネント → Refs (React 19)](./components.md#refs-react-19) および [コンポーネント → MUI v9 slot props](./components.md#mui-v9-slot-props) を参照してください。
:::

## API の3つのレイヤー {#three-layers-of-api}

```mermaid
flowchart LR
  Blocks[Blocks<br/>full-page composites]
  Layouts[Layouts<br/>shell + slots]
  Components[Components<br/>composable widgets]
  Core[Core primitives<br/>theme, providers, types]

  Blocks --> Layouts
  Blocks --> Components
  Layouts --> Components
  Components --> Core
  Layouts --> Core
```

ニーズに合ったレベルを選択してください。

- [**ブロック**](./blocks.md) — `<DashboardBlock>` をコピーしてスロットを埋め、画面をそのままリリースできます。
- [**レイアウト**](./layouts.md) — ルーティングを独自に管理し、アプリのシェルとして `<DashboardLayout>` を使用します。
- [**コンポーネント**](./components.md) — `<Card>` / `<Table>` / `<Drawer>` などから組み立てます。
- [**テーマ**](./theme.md) — パレット、タイポグラフィ、シャドウ、密度、ダークモードを設定します。
- [**フォーム**](./forms.md) — `<Field>` + `SchemaProvider` によるスキーマ対応フォームを構築します。
- [**フックカタログ**](./hooks-catalog.md) — 全 48 種類の React フックを掲載しています。
- [**マップ**](./maps.md) — セルフホスト型 MapLibre マップ、マーカー、ポイントピッカー、カバレッジレイヤーを提供します。

## サブパスエクスポート {#subpath-exports}

公開サブパスは、対応する JavaScript および TypeScript の型宣言を備えた明示的なパッケージエクスポートです。たとえば、`./components/card`、`./components/table`、`./components/tabs`、`./components/chart`、`./components/map` などが利用できます。ソースディレクトリが存在するだけでは公開インポートパスは生成されず、ワイルドカードによるコンポーネントエクスポートもありません。

ルートまたは `./components` からの名前付きインポートでは、未使用のコンポーネントモジュールは破棄されます。`Card` をインポートしても、エディター、マップ、チャートエンジンはバンドルに残りません。ルートの遅延読み込み境界をより明確にしたい場合は、公開サブパスを選択してください。エディター、マップ、リサーチドキュメント、絵文字ピッカーなどは、それらを使用するルートと一緒に読み込むべきです。

CSS を必要とするコンポーネントについては、ドキュメントに記載された `styles.css` エントリーを明示的にインポートしてください。これらのスタイルは副作用あり（side-effectful）として維持され、本番最適化後も保持されます。カレンダーのロケール登録は対応するコンポーネント側に保持されます。CI は実際のパッケージアーカイブから利用側アプリをビルドし、未使用の依存関係の削除と、カレンダー・マップ・スタイルシートの依存関係の保持の両方を検証します。ワークスペースのビルド後に `pnpm check:packages` を実行すると、このチェックを再実行できます。最終的なアプリケーションチャンクのサイズは、選択したコンポーネント、peer dependencies、およびルート境界によって異なるため、個別に計測してください。


| サブパス | エクスポート内容 |
| ------- | --------------- |
| `@omnitron-dev/prism` | 公開 API 全体の名前付きインポート。未使用モジュールは破棄されます |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`、パレット、タイポグラフィ、シャドウ、プリセット |
| `@omnitron-dev/prism/core` | `<PrismProvider>`、`<ProviderStack>`、コンテキストプリミティブ |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`、`<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`、`<LayoutProvider>` |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`、`<DashboardBlock>`、`<DataGridBlock>` |
| `@omnitron-dev/prism/components` | コンポーネントカタログからの名前付きインポート |
| `@omnitron-dev/prism/components/card` | `Card`、`CardSection`、`StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`、`useTable` |
| `@omnitron-dev/prism/components/map` | MapLibre マップ、マーカー、レイヤー、場所検索 |
| `@omnitron-dev/prism/components/editor` | `<Editor>` 単体（独立したチャンクとして提供） |
| `@omnitron-dev/prism/components/emoji-picker` | `<EmojiPicker>` 単体（データセットは gzip 圧縮で約 80 kB） |
| `@omnitron-dev/prism/forms` | スキーマ対応フォーム用ヘルパー |
| `@omnitron-dev/prism/hooks` | 48 種類の React フック |
| `@omnitron-dev/prism/state` | Zustand ベースのストアファクトリ |
| `@omnitron-dev/prism/accessibility` | 色覚シミュレーション用プロバイダーとコントロール |
| `@omnitron-dev/prism/netron` | 事前接続済みの Netron 認証・UI バインディング |
| `@omnitron-dev/prism/http` | HTTP フェッチャーヘルパー |
| `@omnitron-dev/prism/cli` | CLI ヘルパー（`prism` バイナリで使用） |

ツリーシェイキングはすべてのサブパスで機能します。バンドラーが必要とする最小のスコープをインポートしてください。

## 最小構成のセットアップ {#minimum-wiring}

<PrismExample example="tabs" hydrate="visible" locale="ja" />

```tsx
import { PrismProvider } from '@omnitron-dev/prism/core';

function App() {
  return (
    <PrismProvider
      defaultSettings={{ mode: 'dark', preset: 'midnight', primaryColor: '#7c4dff' }}
    >
      <Outlet />
    </PrismProvider>
  );
}
```

`<PrismProvider>` はテーマを内部で構築します。`createPrismTheme()` を自分で呼び出して渡す必要はなく、受け取るための `theme` prop も存在しません。プロバイダーは設定ストア（永続化されているため、ユーザー自身の選択はリロード後も維持されます）を読み取り、未設定の項目には `defaultSettings` にフォールバックし、`mode: 'system'` を OS の設定に応じて解決したうえで、その結果を使って `createPrismTheme()` を呼び出します。Omnitron コンソールは、この設定インターフェースを通じて `mode`、`preset`、`direction` を供給します。

`defaultSettings` では `mode`、`preset`、`direction`、`primaryColor`、`contrast`、`fontSize`、`fontFamily`、`navLayout` を指定できます。MUI レベルでのエスケープハッチが必要な場合は `themeOverrides` を使用すると、生成されたテーマにマージされます。`config` はテーマ以外の設定を保持します。`createPrismTheme()` がエクスポートされているのは、プロバイダーの外部（独立した MUI ツリーやスナップショットテストなど）でテーマを構築するためであり、プロバイダーにテーマを戻し入れるためではありません。

テーマ以外にも、このプロバイダーは MUI の `ThemeProvider`、`CssBaseline`、スナックバーホスト、アイコンレジストリ、およびローカライゼーションコンテキスト（`dateAdapterLocale`、`dateLocaleText`）をセットアップします。

より高度なアプリケーションでは、`<ProviderStack>` を使用して複数のプロバイダーをすっきりと重ねることができます。

```tsx
<ProviderStack
  providers={[
    [QueryClientProvider, { client: queryClient }],
    [AuthProvider,         { client: authClient }],
    [PrismProvider,        { defaultSettings: { mode: 'dark', preset: 'midnight' } }],
    [RouterProvider,       { router }],
  ]}
>
  <Outlet />
</ProviderStack>
```

## 状態管理 — `createPrismStore` / `createPersistedStore` {#state-management--createprismstore--createpersistedstore}

Prism には Zustand ベースのストアファクトリ（Immer + DevTools + オプションの localStorage 永続化を組み込み済み）が同梱されています。一般的な状態には `createPrismStore` を、バージョンを考慮したマイグレーションを伴う永続化状態には `createPersistedStore` を使用してください。

```tsx
import { createPrismStore } from '@omnitron-dev/prism/state';

interface UIState {
  sidebarOpen: boolean;
  toggleSidebar: () => void;
}

// Immer middleware is enabled — mutate `state` directly in `set`.
export const useUIStore = createPrismStore<UIState, Pick<UIState, 'sidebarOpen'>>((set) => ({
  sidebarOpen:   true,
  toggleSidebar: () => set((s) => { s.sidebarOpen = !s.sidebarOpen; }),
}), {
  name:    'ui-store',
  persist: { partialize: (s) => ({ sidebarOpen: s.sidebarOpen }) },
});
```

マイグレーションを伴う永続化された設定には、persist オプション経由で `version` と `migrate` コールバックを渡します。

```tsx
import { createPersistedStore } from '@omnitron-dev/prism/state';

export const useSettings = createPersistedStore<SettingsState>(
  (set) => ({ /* … */ }),
  'settings',                       // store name (positional)
  {
    version: 2,
    migrate: (persisted, version) => {
      // version-aware migration
      return persisted as SettingsState;
    },
  },
);
```

`version` をインクリメントすると、古いバージョンの永続化状態は採用される前に `migrate` を通過します（`@omnitron-dev/prism/state` のバージョン付き設定ヘルパーも参照してください）。

## アクセシビリティ {#accessibility}

`@omnitron-dev/prism/accessibility` は、`VisionModeProvider`、`useVisionMode`、`VISION_MODE_OPTIONS`、`getVisionModeStyles` を通じて色覚シミュレーション機能を提供します。実際の公開 API とアプリケーションレベルでの検証ワークフローについては、[アクセシビリティ](./accessibility.md)を参照してください。

## Netron 統合 — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Netron 経由で Titan バックエンドと通信するアプリ向けの、事前接続済み認証 + UI バインディングです。

```tsx
import { NetronProvider, createNetronClient }
  from '@omnitron-dev/prism/netron';

const client = createNetronClient({ transport: 'http', url: '/api' });

function App() {
  return (
    <NetronProvider client={client}>
      <Outlet />
    </NetronProvider>
  );
}
```

マルチバックエンド構成の場合は次のようにします。

```tsx
import { createMultiBackendClient, MultiBackendProvider }
  from '@omnitron-dev/prism/netron';

const client = createMultiBackendClient({
  baseUrl: '',
  backends: {
    main:    { path: '/api/main' },
    storage: { path: '/api/storage' },
    realtime:{ path: '/api/realtime' },
  },
  defaultBackend: 'main',
});

<MultiBackendProvider client={client} autoConnect>
  <Outlet />
</MultiBackendProvider>
```

このバインディングは `@omnitron-dev/netron-react` のフックを再エクスポートしています。フックの完全なリファレンスについては [netron/react](../netron/react.md) を参照してください。

## CLI — `prism` バイナリ {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

この CLI は、`templates/`（パッケージに同梱）のテンプレートと、利用可能なコンポーネントメタデータを定義する `registry.json` のスキーマを使用します。

## ベストプラクティス {#best-practices}

- **最小のレイヤーを選ぶ。** [`<DashboardBlock>`](./blocks.md) は 12 個のコンポーネントから組み立てるよりも高速に開発できますが、その prop API の範囲に制約されます。柔軟性が必要な場合は、[`<DashboardLayout>`](./layouts.md) + コンポーネントに降りてください。
- **アプリごとに `<PrismProvider>` は 1 つだけ。** 複数のプロバイダーを配置すると、スナックバーホストが重複し、テーマコンテキストが混乱します。
- **宣言されたエントリーポイントを使用する。** [API インデックス](../../reference/api-index.mdx)を参照してください。コンポーネントごとの任意のパスは公開されていません。
- **スキーマ駆動フォームを使用する。** [`<Field>` + `SchemaProvider`](./forms.md) を使うことで、フィールドごとのボイラープレートなしで一貫した UX を実現できます。
- **フォームエラーは `<FormAlert>` でインライン表示する。** トースト（`<Snackbar>`）は一時的なバックグラウンドイベント専用にしてください。
- **永続化する状態には生の Zustand ではなく `createPrismStore` / `createPersistedStore` を使う。** バージョン付き設定ヘルパーがマイグレーションを処理します。

### 詳細ガイド {#further-guides}

- [状態管理と永続化](./state.md) — ストア、ハイドレーション、マイグレーション。
- [HTTP クライアント](./http.md) — REST リクエスト、キャンセル、インターセプター。
- [コンポーネント CLI](./cli.md) — ローカルのコンポーネントソースのコピーと保守。
- [API インデックス](../../reference/api-index.mdx) — 宣言されたすべての公開エクスポート。

## 関連項目 {#see-also}

- [コンポーネントカタログ](./components.md) — props と使用例付きの 50 以上のウィジェット
- [ブロック](./blocks.md) — `<AuthBlock>`、`<DashboardBlock>`、`<DataGridBlock>`
- [レイアウト](./layouts.md) — 3 種類のアプリシェル
- [テーマ](./theme.md) — パレット、タイポグラフィ、ダークモード
- [フォーム](./forms.md) — スキーマ対応フォームパターン
- [フックカタログ](./hooks-catalog.md) — React フック一覧
- [netron-browser](../netron/browser.md) — RPC クライアント
- [netron-react](../netron/react.md) — RPC 用 React フック
- [フロントエンド概要](../overview.md) — 3 パッケージの全体像
