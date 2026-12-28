---
sidebar_position: 1
id: "ja/frontend/prism/index"
slug: "/ja/docs/frontend/prism"
title: "概要"
description: "本番Reactフロントエンド向けデザインシステム — MUI v9 + Prism。"
locale: "ja"
canonicalId: "frontend/prism/index"
canonicalSha256: "8ed96ceaae45e0a8"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> はデザインシステムです。本番Reactフロントエンドを構築するための、事前に構成されたテーマ対応コンポーネントとUIブロック一式を提供し、**MUI v9** + **React 19** を基盤に、**react-hook-form + zod** と統合されており、**Vite / Next / Remix** でそのまま利用できます。

```bash
pnpm add @omnitron-dev/prism
```

React Server Componentsでは、プロバイダーとインタラクティブなPrismコンポーネントをクライアント境界に配置してください。公開されているUIエントリーポイントは `"use client"` を宣言しています。サーバーサイドのHTTP呼び出しには `@omnitron-dev/prism/http` を直接インポートしてください。

:::tip{title="React 19 + MUI v9 のイディオム"}
Prismは両アップストリームの最新パターンを採用しています。

- **`forwardRef` 不要** — React 19 は `ref` をprops経由で直接渡すため、すべてのコンポーネントが `ref` を通常のpropとして受け取ります。
- **`slotProps` API** — 従来の `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` / `BackdropProps={...}` / `componentsProps={...}` ファミリーに代わるv9のAPIです。
- **`size={{ xs, sm, md }}` を備えた統合 `<Grid>`** — v1の `<Grid item xs={...}>` ショートハンドは廃止されました。
- **グループ化されたコントロールの位置クラス** — `ToggleButtonGroup` と `ButtonGroup` は子要素に `firstButton` / `middleButton` / `lastButton` を付与します。テーマオーバーライドでは、非推奨となった `:not(:first-of-type)` 兄弟セレクタではなくこれらのクラスを対象とします。

利用者側の移行チートシートについては、[コンポーネント → Refs (React 19)](./components.md#refs-react-19) および [コンポーネント → MUI v9 slot props](./components.md#mui-v9-slot-props) を参照してください。
:::

## APIの3層構造 {#three-layers-of-api}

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

ニーズに合ったレイヤーを選択してください。

- [**ブロック**](./blocks.md) — `<DashboardBlock>` をコピーし、スロットを埋めて画面をリリースします。
- [**レイアウト**](./layouts.md) — ルーティングを自身で管理し、シェルとして `<DashboardLayout>` を使用します。
- [**コンポーネント**](./components.md) — `<Card>` / `<Table>` / `<Drawer>` から組み立てます。
- [**テーマ**](./theme.md) — パレット、タイポグラフィ、シャドウ、密度、ダークモード。
- [**フォーム**](./forms.md) — `<Field>` + `SchemaProvider` によるスキーマ対応フォーム。
- [**フックカタログ**](./hooks-catalog.md) — 全55種類のReactフック。
- [**マップ**](./maps.md) — セルフホストMapLibreマップ、マーカー、ポイントピッカー、カバレッジレイヤー。

## サブパスエクスポート {#subpath-exports}

パブリックサブパスは、対応するJavaScriptおよびTypeScriptの宣言を備えた明示的なパッケージエクスポートです。たとえば、`./components/card`、`./components/table`、`./components/tabs`、`./components/chart`、`./components/map` などが利用できます。ソースディレクトリがあるだけではパブリックインポートパスは作成されず、ワイルドカードによるコンポーネントエクスポートはありません。

ルートまたは `./components` からの名前付きインポートでは、未使用のコンポーネントモジュールは破棄されます。`Card` をインポートしても、エディター、マップ、チャートエンジンはバンドルに残りません。ルートの遅延読み込み境界をより明確にしたい場合は、パブリックサブパスを選択してください。エディター、マップ、リサーチドキュメント、絵文字ピッカーは、それらを使用するルートとともに読み込まれるようにしてください。

CSSを必要とするコンポーネントについては、ドキュメントに記載された `styles.css` エントリーを明示的にインポートしてください。これらのスタイルは副作用を伴うものとして維持され、本番最適化後も保持されます。一方、公開される `.d.ts` 宣言からは内部の副作用付きCSSインポートが取り除かれ、ZustandのImmerストア型拡張は保持されます。カレンダーのロケール登録は対応するコンポーネントに属します。CIは実際のパッケージアーカイブから利用側をビルドし、未使用の依存関係の削除と、カレンダー、マップ、スタイルシートの依存関係の保持の両方を検証します。ワークスペースのビルド後に `pnpm check:packages` を実行すると、このチェックを再実行できます。最終的なアプリケーションチャンクは個別に計測してください。サイズは選択したコンポーネント、ピア依存関係、およびルート境界によって異なります。


| サブパス | エクスポート内容 |
| ------- | --------------- |
| `@omnitron-dev/prism` | パブリックAPI全体の名前付きインポート。未使用モジュールは破棄されます |
| `@omnitron-dev/prism/ui` | 厳選されたMUI v9プリミティブ、`PrismThemeProvider`、`useTheme`、`useMediaQuery`、`PrismIconProvider`、`Scrollbar`、および `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`、パレット、タイポグラフィ、シャドウ、プリセット、カラーユーティリティ |
| `@omnitron-dev/prism/identity` | 共有のOmnitronブランドテーマオーバーライド（`omnitronTheme`）、トークン、および `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`、`ThemeModeIcon`、`createPrismIcon`、`DuotoneIcon`、および45種類以上のセマンティックアイコン |
| `@omnitron-dev/prism/core` | `<PrismProvider>`、`<ProviderStack>`、プロバイダーコンビネーター（`composeProviders`、`createProviderStack`、`conditionalProvider`、`filterProviders`、`withProviderProps`）、ARIAヘルパー（`SkipLink`、`srOnly`、`announceToScreenReader`、`useOverlayFocusReturn`） |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`、`<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`、`<LayoutProvider>` |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`、`<DashboardBlock>`、`<DataGridBlock>`、`useDataGridBlockContext` |
| `@omnitron-dev/prism/components` | コンポーネントカタログからの名前付きインポート（さらに `/components/*` 配下に30個のコンポーネント別サブパス — [コンポーネントカタログ](./components.md#opt-in-component-imports) を参照 — および `chart`、`content-renderer`、`knowledge-graph`、`map`、`research`、`research-editor` 向けの副作用付き `styles.css` サブパス） |
| `@omnitron-dev/prism/components/card` | `Card`、`CardSection`、`StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`、`useTable`、`CursorPagination` |
| `@omnitron-dev/prism/components/map` | MapLibreマップ、マーカー、レイヤー（`MapSource`、`MapLayer`、`MapPopup`、`useMap`）、および場所検索 |
| `@omnitron-dev/prism/components/editor` | `<Editor>` 単体（独立したチャンクとして提供） |
| `@omnitron-dev/prism/components/emoji-picker` | `<EmojiPicker>` 単体（データセットはgzip圧縮時で約80 kB） |
| `@omnitron-dev/prism/forms` | スキーマ対応フォームヘルパー（`schemaUtils`、`testSchema`） |
| `@omnitron-dev/prism/hooks` | 全55種類のReactフック |
| `@omnitron-dev/prism/state` | Zustandベースのストアファクトリ（`createPrismStore`、`createPersistedStore`、`createSelectors`） |
| `@omnitron-dev/prism/accessibility` | 視覚シミュレーションプロバイダーおよびコントロール |
| `@omnitron-dev/prism/netron` | 統合Netron RPC、制限付き読み取り型（`QueryCapacityError`、`QueryLimits`）、認証ガード、接続UI（`ConnectionAware`、`RequireConnection`、`BackendStatus`、`Show`、`Hide`、`AuthGuard`、`RoleGuard`、`PermissionGuard`）、トークントランスポート、およびフック |
| `@omnitron-dev/prism/http` | HTTPフェッチャーヘルパー（`createHttpClient`、`HttpClient`） |
| `@omnitron-dev/prism/cli` | CLIヘルパー（`prism` バイナリで使用） |

ツリーシェイキングはすべてのサブパスで機能します。バンドラーに必要な最小限のスコープをインポートしてください。

## 最小構成での導入 {#minimum-wiring}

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

`<PrismProvider>` はテーマを自身で構築します。`createPrismTheme()` を呼び出して渡す必要はなく、渡すための `theme` propもありません。設定ストア（永続化されているため、ユーザー自身の選択はリロード後も保持されます）を読み取り、未設定の項目については `defaultSettings` にフォールバックし、`mode: 'system'` をOSの設定に基づいて解決して、その結果を用いて `createPrismTheme()` を呼び出します。Omnitronコンソールは、この設定インターフェースを通じて `mode`、`preset`、および `direction` を供給します。

`defaultSettings` は `mode`、`preset`、`direction`、`primaryColor`、`contrast`、`fontSize`、`fontFamily`、および `navLayout` を受け付けます。MUIレベルの拡張には、生成されたテーマにマージされる `themeOverrides` を使用してください。`config` にはテーマ以外の設定を格納します。`createPrismTheme()` はプロバイダーの外部でテーマを構築する目的（スタンドアロンのMUIツリーやスナップショットテストなど）でエクスポートされており、プロバイダーに渡し戻すためのものではありません。

テーマに加えて、このプロバイダーはEmotionの `CacheProvider`、MUIの `ThemeProvider`、`PrismContext`、dayjsの `LocalizationProvider`（`dateAdapterLocale`、`dateLocaleText`）、視覚フィルターのグローバルスタイル、および `CssBaseline` をセットアップします。`<SnackbarProvider>` や `<PrismIconProvider>` は**マウントしません**。`useSnackbar()` を呼び出す場合は `<SnackbarProvider>` を、セマンティックアイコンファミリーを上書きする場合は `<PrismIconProvider>` を明示的にマウントしてください。

より高度なアプリケーションでは、`<ProviderStack>`（または `@omnitron-dev/prism/core` の `composeProviders`、`createProviderStack`、`conditionalProvider`、`filterProviders`、`withProviderProps`）を使用して、複数のプロバイダーをすっきりと階層化できます。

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

PrismはZustandベースのストアファクトリ（Immer + DevTools + オプションのlocalStorage永続化を組み込み済み）を提供しています。一般的な状態には `createPrismStore` を、バージョン対応のマイグレーションを伴う永続化状態には `createPersistedStore` を使用してください。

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

マイグレーションを伴う永続化された設定には、persistオプションを通じて `version` と `migrate` コールバックを渡します。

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

`version` を上げると、古いバージョンの永続化状態は適用前に `migrate` を通過します。（`@omnitron-dev/prism/state` のバージョン付き設定ヘルパーも参照してください。）

## アクセシビリティ {#accessibility}

`@omnitron-dev/prism/accessibility` は、`VisionModeProvider`、`useVisionMode`、`VISION_MODE_OPTIONS`、および `getVisionModeStyles` を通じて視覚シミュレーションを提供します。実際のAPIサーフェスとアプリケーションレベルの検証ワークフローについては、[アクセシビリティ](./accessibility.md) を参照してください。

## Netron統合 — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Netron経由でTitanバックエンドと通信するアプリ向けに、事前に配線された認証とUIバインディングを提供します。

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

マルチバックエンド構成の場合は次のとおりです。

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

`@omnitron-dev/prism/netron` エントリーポイントは、接続状態および認可UIコンポーネント（`ConnectionAware`、`RequireConnection`、`BackendConnectionAware`、`RequireBackendConnection`、`MultiBackendConnectionAware`、`RequireAllBackends`、`RequireAnyBackend`、`BackendStatus`、`AuthProvider`、`AuthGuard`、`RoleGuard`、`PermissionGuard`、`GuestGuard`、`Show`、`Hide`）、クライアントトークントランスポート（`BearerClientTokenTransport`、`CookieClientTokenTransport`、`HybridClientTokenTransport`、`SessionTokenStorage`、`NoopTokenStorage`）、認証エラーミドルウェア（`createAuthErrorMiddleware`、`createSimpleAuthErrorMiddleware`、`isAuthError`、`errorStatus`、`createCsrfMiddleware`）、およびすべての `@omnitron-dev/netron-react` フックも再エクスポートしています。フックの完全なリファレンスについては [netron/react](../netron/react.md) を参照してください。

## CLI — `prism` バイナリ {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

このCLIは `templates/`（パッケージに同梱）のテンプレートと、利用可能なコンポーネントメタデータのための `registry.json` 内のスキーマを使用します。

## ベストプラクティス {#best-practices}

- **最小のレイヤーを選択する。** [`<DashboardBlock>`](./blocks.md) は12個のコンポーネントから組み立てるよりも高速ですが、prop APIによる制約を受けます。柔軟性が必要な場合は [`<DashboardLayout>`](./layouts.md) + コンポーネントに降りてください。
- **アプリごとに `<PrismProvider>` は1つにする。** 複数のプロバイダーを配置すると、テーマコンテキストの競合や `CssBaseline` ルールの重複が発生します。
- **宣言されたエントリーポイントを使用する。** [APIインデックス](../../reference/api-index.mdx) を参照してください。任意のコンポーネント別パスは公開されていません。
- **スキーマ駆動のフォームを使用する。** [`<Field>` + `SchemaProvider`](./forms.md) により、フィールドごとのボイラープレートなしで一貫したUXを実現できます。
- **フォームエラーは `<FormAlert>` でインライン表示する**。トースト（`<Snackbar>`）はバックグラウンドの一時的なイベント用にとっておきます。
- **永続化する状態には素のZustandではなく `createPrismStore` / `createPersistedStore` を使用する** — バージョン付き設定ヘルパーがマイグレーションを処理します。

### 詳細ガイド {#further-guides}

- [状態と永続化](./state.md) — ストア、ハイドレーション、およびマイグレーション。
- [HTTPクライアント](./http.md) — RESTリクエスト、キャンセル、およびインターセプター。
- [コンポーネントCLI](./cli.md) — ローカルコンポーネントソースのコピーと保守。
- [APIインデックス](../../reference/api-index.mdx) — 宣言されたすべてのパブリックエクスポート。

## 関連項目 {#see-also}

- [コンポーネントカタログ](./components.md) — propsと実例付きの50以上のウィジェット
- [ブロック](./blocks.md) — `<AuthBlock>`、`<DashboardBlock>`、`<DataGridBlock>`
- [レイアウト](./layouts.md) — 3つのアプリシェル
- [テーマ](./theme.md) — パレット、タイポグラフィ、ダークモード
- [フォーム](./forms.md) — スキーマ対応フォームパターン
- [フックカタログ](./hooks-catalog.md) — Reactフック
- [netron-browser](../netron/browser.md) — RPCクライアント
- [netron-react](../netron/react.md) — RPC用Reactフック
- [フロントエンド概要](../overview.md) — 3パッケージの全体像
