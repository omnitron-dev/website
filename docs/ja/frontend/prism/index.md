---
sidebar_position: 1
id: "ja/frontend/prism/index"
slug: "/ja/docs/frontend/prism"
title: "概要"
description: "本番向け React フロントエンドのためのデザインシステム — MUI v9 + Prism。"
locale: "ja"
canonicalId: "frontend/prism/index"
canonicalSha256: "cfd1734b680c39f6"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> はデザインシステムです。**MUI v9** と **React 19** を基盤とし、**react-hook-form + zod** と統合され、**Vite / Next / Remix** ですぐに使える、テーマ対応済みの事前構成コンポーネントおよび UI ブロック一式を提供します。

```bash
pnpm add @omnitron-dev/prism
```

React Server Components では、プロバイダーとインタラクティブな Prism コンポーネントをクライアント境界に配置してください。公開されている UI エントリポイントには `"use client"` が宣言されています。サーバーサイドの HTTP 呼び出しには、`@omnitron-dev/prism/http` を直接インポートしてください。

:::tip{title="React 19 + MUI v9 のイディオム"}
Prism は両方のアップストリームの最新パターンを採用しています:

- **`forwardRef` 不使用** — React 19 は `ref` を props 経由で直接渡すため、すべてのコンポーネントが通常の prop として `ref` を受け取ります。
- **`slotProps` API** — 従来の `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` / `BackdropProps={...}` / `componentsProps={...}` ファミリーに代わる v9 の API です。
- **`size={{ xs, sm, md }}` を備えた統合 `<Grid>`** — v1 の `<Grid item xs={...}>` 短縮記法は廃止されました。
- **グループ化されたコントロール用の位置クラス** — `ToggleButtonGroup` と `ButtonGroup` は子要素に `firstButton` / `middleButton` / `lastButton` を付与します。テーマのオーバーライドでは、非推奨の `:not(:first-of-type)` 兄弟セレクタではなく、これらのクラスをターゲットにします。

コンシューマー側の移行チートシートについては、[コンポーネント → Refs (React 19)](./components.md#refs-react-19) および [コンポーネント → MUI v9 slot props](./components.md#mui-v9-slot-props) を参照してください。
:::

## API の 3 つのレイヤー {#three-layers-of-api}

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

ニーズに合ったレベルを選択してください:

- [**ブロック**](./blocks.md) — `<DashboardBlock>` をコピーし、スロットを埋めるだけで画面を出荷できます。
- [**レイアウト**](./layouts.md) — ルーティングを独自に制御し、シェルには `<DashboardLayout>` を使用します。
- [**コンポーネント**](./components.md) — `<Card>` / `<Table>` / `<Drawer>` から組み立てます。
- [**テーマ**](./theme.md) — パレット、タイポグラフィ、シャドウ、密度、ダークモード。
- [**フォーム**](./forms.md) — `<Field>` + `SchemaProvider` によるスキーマ対応フォーム。
- [**Hooks カタログ**](./hooks-catalog.md) — 全 55 種類の React hooks。
- [**マップ**](./maps.md) — セルフホスト型 MapLibre マップ、マーカー、ポイントピッカー、カバレッジレイヤー。

## サブパスエクスポート {#subpath-exports}

パブリックサブパスは、対応する JavaScript および TypeScript の型宣言を備えた明示的なパッケージエクスポートです。たとえば、`./components/card`、`./components/table`、`./components/tabs`、`./components/chart`、`./components/map` などが利用できます。ソースディレクトリがあるだけではパブリックなインポートパスは作成されません。ワイルドカードによるコンポーネントエクスポートはありません。

ルートまたは `./components` からの名前付きインポートでは、未使用のコンポーネントモジュールは破棄されます。`Card` をインポートしても、エディタ、マップ、チャートエンジンは保持されません。ルートの遅延読み込み境界をより明確にしたい場合は、パブリックサブパスを選択してください。エディタ、マップ、リサーチドキュメント、絵文字ピッカーは、それらを使用するルートと一緒に読み込むべきです。

CSS を必要とするコンポーネントについては、ドキュメント化された `styles.css` エントリを明示的にインポートしてください。これらのスタイルは副作用を保持したままになり、本番最適化後も維持されます。カレンダーのロケール登録は対応するコンポーネントに留まります。CI は実際のパッケージアーカイブからコンシューマーをビルドし、未使用の依存関係の削除と、カレンダー、マップ、スタイルシートの依存関係の保持の両方を検証します。ワークスペースのビルド後に `pnpm check:packages` を実行すると、このチェックを再実行できます。最終的なアプリケーションチャンクは個別に計測してください。サイズは選択されたコンポーネント、ピア依存関係、ルート境界によって異なります。


| サブパス | エクスポート内容 |
| ------- | --------------- |
| `@omnitron-dev/prism` | パブリック API 全体からの名前付きインポート（未使用モジュールは破棄されます） |
| `@omnitron-dev/prism/ui` | 厳選された MUI v9 プリミティブ、`PrismThemeProvider`、`useTheme`、`useMediaQuery`、`PrismIconProvider`、`Scrollbar`、および `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`、パレット、タイポグラフィ、シャドウ、プリセット、カラーユーティリティ |
| `@omnitron-dev/prism/identity` | 共有 Omnitron ブランドのテーマオーバーライド（`omnitronTheme`）、トークン、および `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`、`ThemeModeIcon`、`createPrismIcon`、`DuotoneIcon`、および 45 種類以上のセマンティックアイコン |
| `@omnitron-dev/prism/core` | `<PrismProvider>`、`<ProviderStack>`、プロバイダーコンビネーター（`composeProviders`、`createProviderStack`、`conditionalProvider`、`filterProviders`、`withProviderProps`）、ARIA ヘルパー（`SkipLink`、`srOnly`、`announceToScreenReader`、`useOverlayFocusReturn`） |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`、`<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`、`<LayoutProvider>` |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`、`<DashboardBlock>`、`<DataGridBlock>`、`useDataGridBlockContext` |
| `@omnitron-dev/prism/components` | コンポーネントカタログからの名前付きインポート（さらに `/components/*` 配下の 30 個のコンポーネント別サブパス — [コンポーネントカタログ](./components.md#opt-in-component-imports) を参照 — および `chart`、`content-renderer`、`knowledge-graph`、`map`、`research`、`research-editor` 向けの副作用あり `styles.css` サブパス） |
| `@omnitron-dev/prism/components/card` | `Card`、`CardSection`、`StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`、`useTable`、`CursorPagination` |
| `@omnitron-dev/prism/components/map` | MapLibre マップ、マーカー、レイヤー（`MapSource`、`MapLayer`、`MapPopup`、`useMap`）、および場所検索 |
| `@omnitron-dev/prism/components/editor` | `<Editor>` 単体（独立したチャンクとして提供） |
| `@omnitron-dev/prism/components/emoji-picker` | `<EmojiPicker>` 単体 — データセットは約 80 kB（gz）です |
| `@omnitron-dev/prism/forms` | スキーマ対応フォームヘルパー（`schemaUtils`、`testSchema`） |
| `@omnitron-dev/prism/hooks` | 全 55 種類の React hooks |
| `@omnitron-dev/prism/state` | Zustand ベースのストアファクトリ（`createPrismStore`、`createPersistedStore`、`createSelectors`） |
| `@omnitron-dev/prism/accessibility` | 視覚シミュレーションプロバイダーとコントロール |
| `@omnitron-dev/prism/netron` | 統合 Netron RPC、認証ガード、接続 UI（`ConnectionAware`、`RequireConnection`、`BackendStatus`、`Show`、`Hide`、`AuthGuard`、`RoleGuard`、`PermissionGuard`）、トークントランスポート、および hooks |
| `@omnitron-dev/prism/http` | HTTP フェッチャーヘルパー（`createHttpClient`、`HttpClient`） |
| `@omnitron-dev/prism/cli` | CLI ヘルパー（`prism` バイナリで使用） |

すべてのサブパスでツリーシェイキングが機能するため、バンドラーに必要な最小限のスコープをインポートしてください。

## 最小限の配線 {#minimum-wiring}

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

`<PrismProvider>` はテーマを自身で構築します。`createPrismTheme()` を呼び出して渡す必要はなく、それを渡すための `theme` prop もありません。設定ストア（永続化されているため、ユーザー自身の選択はリロード後も維持されます）を読み取り、未設定の項目には `defaultSettings` にフォールバックし、OS の設定に対して `mode: 'system'` を解決したうえで、その結果を使って `createPrismTheme()` を呼び出します。Omnitron コンソールは、この設定インターフェースを通じて `mode`、`preset`、`direction` を供給します。

`defaultSettings` は `mode`、`preset`、`direction`、`primaryColor`、`contrast`、`fontSize`、`fontFamily`、`navLayout` を受け付けます。MUI レベルの逃げ道には `themeOverrides` を使用します（生成されたテーマにマージされます）。`config` はテーマ以外の設定を保持します。`createPrismTheme()` はプロバイダーの外部でテーマを構築するため（独立した MUI ツリーやスナップショットテストなど）にエクスポートされており、プロバイダーへ戻して渡すためのものではありません。

テーマに加えて、このプロバイダーは Emotion の `CacheProvider`、MUI の `ThemeProvider`、`PrismContext`、dayjs の `LocalizationProvider`（`dateAdapterLocale`、`dateLocaleText`）、視覚フィルターのグローバルスタイル、および `CssBaseline` をセットアップします。`<SnackbarProvider>` や `<PrismIconProvider>` は**マウントしません**。`useSnackbar()` を呼び出す場合は `<SnackbarProvider>` を、セマンティックアイコンファミリーをオーバーライドする場合は `<PrismIconProvider>` を明示的にマウントしてください。

より高度なアプリケーションでは、`<ProviderStack>`（または `@omnitron-dev/prism/core` の `composeProviders`、`createProviderStack`、`conditionalProvider`、`filterProviders`、`withProviderProps`）を使用して、複数のプロバイダーをすっきりと重ねることができます:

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

Prism には Zustand ベースのストアファクトリ（Immer + DevTools + オプションの localStorage 永続化を組み込み済み）が同梱されています。一般的な状態には `createPrismStore` を、バージョン対応マイグレーション付きの永続化状態には `createPersistedStore` を使用してください:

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

マイグレーション付きの永続化設定では、persist オプションを通じて `version` と `migrate` コールバックを渡します:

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

`version` を上げると、古いバージョンから永続化された状態は採用される前に `migrate` を通過します（`@omnitron-dev/prism/state` のバージョン管理された設定ヘルパーも参照してください）。

## アクセシビリティ {#accessibility}

`@omnitron-dev/prism/accessibility` は、`VisionModeProvider`、`useVisionMode`、`VISION_MODE_OPTIONS`、`getVisionModeStyles` を通じて視覚シミュレーションをエクスポートします。実際の API サーフェスとアプリケーションレベルの検証ワークフローについては、[アクセシビリティ](./accessibility.md) を参照してください。

## Netron 統合 — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Netron 経由で Titan バックエンドと通信するアプリ向けに、認証と UI バインディングが事前に配線されています:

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

マルチバックエンド構成の場合:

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

`@omnitron-dev/prism/netron` エントリポイントは、接続状態および認可 UI コンポーネント（`ConnectionAware`、`RequireConnection`、`BackendConnectionAware`、`RequireBackendConnection`、`MultiBackendConnectionAware`、`RequireAllBackends`、`RequireAnyBackend`、`BackendStatus`、`AuthProvider`、`AuthGuard`、`RoleGuard`、`PermissionGuard`、`GuestGuard`、`Show`、`Hide`）、クライアントトークントランスポート（`BearerClientTokenTransport`、`CookieClientTokenTransport`、`HybridClientTokenTransport`、`SessionTokenStorage`、`NoopTokenStorage`）、認証エラーミドルウェア（`createAuthErrorMiddleware`、`createSimpleAuthErrorMiddleware`、`isAuthError`、`errorStatus`、`createCsrfMiddleware`）、およびすべての `@omnitron-dev/netron-react` hooks も再エクスポートしています。完全な hook リファレンスについては、[netron/react](../netron/react.md) を参照してください。

## CLI — `prism` バイナリ {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

この CLI は、`templates/`（パッケージに同梱）のテンプレートと、利用可能なコンポーネントメタデータのための `registry.json` 内のスキーマを使用します。

## ベストプラクティス {#best-practices}

- **最小のレイヤーを選ぶ。** [`<DashboardBlock>`](./blocks.md) は 12 個のコンポーネントから組み立てるよりも高速ですが、その prop API に制約されます。柔軟性が必要な場合は [`<DashboardLayout>`](./layouts.md) + コンポーネントに下げてください。
- **アプリごとに `<PrismProvider>` は 1 つ。** 複数のプロバイダーを配置すると、テーマコンテキストが競合し、重複した `CssBaseline` ルールが生成されます。
- **宣言されたエントリポイントを使用する。** [API インデックス](../../reference/api-index.mdx) を参照してください。任意のコンポーネント別パスは公開されていません。
- **スキーマ駆動フォームを使用する。** [`<Field>` + `SchemaProvider`](./forms.md) は、フィールドごとのボイラープレートなしで一貫した UX を生み出します。
- **フォームエラーは `<FormAlert>` でインライン表示する。** トースト（`<Snackbar>`）は一時的なバックグラウンドイベント用に予約してください。
- **永続化する状態には生の Zustand ではなく `createPrismStore` / `createPersistedStore` を使用する** — バージョン管理された設定ヘルパーがマイグレーションを処理します。

### 詳細ガイド {#further-guides}

- [状態と永続化](./state.md) — ストア、ハイドレーション、マイグレーション。
- [HTTP クライアント](./http.md) — REST リクエスト、キャンセル、インターセプター。
- [コンポーネント CLI](./cli.md) — ローカルコンポーネントソースのコピーと保守。
- [API インデックス](../../reference/api-index.mdx) — 宣言されたすべてのパブリックエクスポート。

## 関連項目 {#see-also}

- [コンポーネントカタログ](./components.md) — props と使用例付きの 50 以上のウィジェット
- [ブロック](./blocks.md) — `<AuthBlock>`、`<DashboardBlock>`、`<DataGridBlock>`
- [レイアウト](./layouts.md) — 3 つのアプリシェル
- [テーマ](./theme.md) — パレット、タイポグラフィ、ダークモード
- [フォーム](./forms.md) — スキーマ対応フォームパターン
- [Hooks カタログ](./hooks-catalog.md) — React hooks
- [netron-browser](../netron/browser.md) — RPC クライアント
- [netron-react](../netron/react.md) — RPC 用 React hooks
- [フロントエンド概要](../overview.md) — 3 パッケージの全体像
