---
sidebar_position: 1
id: "ja/frontend/prism/index"
slug: "/ja/docs/frontend/prism"
title: "概要"
description: "本番向け React フロントエンドのためのデザインシステム — MUI v9 + Prism。"
locale: "ja"
canonicalId: "frontend/prism/index"
canonicalSha256: "73d3076780ddbae9"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> はデザインシステムです。**MUI v9** + **React 19** を基盤とし、**react-hook-form + zod** と統合され、**Vite / Next / Remix** ですぐに利用できる、あらかじめ構成されたテーマ対応コンポーネントおよび UI ブロック一式を本番向けの React フロントエンド構築のために提供します。

```bash
pnpm add @omnitron-dev/prism
```

React Server Components では、プロバイダーやインタラクティブな Prism コンポーネントをクライアント境界に配置してください。公開されている UI エントリーポイントには `"use client"` が宣言されています。`"use client"` を含まないサーバー中立なエントリーポイント（React および MUI へのランタイム依存なし）には、`@omnitron-dev/prism/http`、`@omnitron-dev/prism/update-monitor`、および `@omnitron-dev/prism/utils/format-crypto` があります。

:::tip{title="React 19 + MUI v9 のイディオム"}
Prism は両アップストリームの最新パターンを採用しています。

- **`forwardRef` 不使用** — React 19 は `ref` を props 経由で直接ルーティングするため、すべてのコンポーネントが通常の prop として `ref` を受け取ります。
- **`slotProps` API** — 従来の `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` / `BackdropProps={...}` / `componentsProps={...}` 系を置き換える v9 の API です。
- **`size={{ xs, sm, md }}` による統合 `<Grid>`** — v1 の `<Grid item xs={...}>` ショートハンドは廃止されました。
- **グループ化されたコントロール用の位置クラス** — `ToggleButtonGroup` および `ButtonGroup` は子要素に `firstButton` / `middleButton` / `lastButton` を付与します。テーマのオーバーライドでは、非推奨となった `:not(:first-of-type)` 兄弟セレクタではなく、これらのクラスを対象にします。

利用側の移行チートシートについては、[コンポーネント → Refs (React 19)](./components.md#refs-react-19) および [コンポーネント → MUI v9 の slotProps](./components.md#mui-v9-slot-props) を参照してください。
:::

## 3層の API {#three-layers-of-api}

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

- [**ブロック**](./blocks.md) — `<DashboardBlock>` をコピーし、スロットを埋めて画面を出荷します。
- [**レイアウト**](./layouts.md) — ルーティングを自身で管理し、シェルとして `<DashboardLayout>` を使用します。
- [**コンポーネント**](./components.md) — `<Card>` / `<Table>` / `<Drawer>` から組み立てます。
- [**テーマ**](./theme.md) — パレット、タイポグラフィ、シャドウ、密度、ダークモード。
- [**フォーム**](./forms.md) — `<Field>` + `SchemaProvider` によるスキーマ対応フォーム。
- [**Hooks カタログ**](./hooks-catalog.md) — 全 55 個の React hooks。
- [**マップ**](./maps.md) — セルフホスト型 MapLibre マップ、マーカー、ポイントピッカー、およびカバレッジレイヤー。

## サブパスエクスポート {#subpath-exports}

パブリックサブパスは、対応する JavaScript および TypeScript 宣言を伴う明示的なパッケージエクスポートです。たとえば、`./components/card`、`./components/table`、`./components/tabs`、`./components/chart`、`./components/map` などが利用可能です。ソースディレクトリが存在するだけではパブリックインポートパスは作成されず、ワイルドカードによるコンポーネントエクスポートはありません。

ルートまたは `./components` からの名前付きインポートでは、未使用のコンポーネントモジュールが破棄されます。`Card` をインポートしても、エディター、マップ、チャートエンジンはバンドルに残りません。ルートの遅延読み込み境界をより明確にしたい場合は、パブリックサブパスを選択してください。エディター、マップ、リサーチドキュメント、絵文字ピッカーは、それらを使用するルートとともに読み込まれるようにすべきです。

CSS を必要とするコンポーネントについては、ドキュメントに記載されている `styles.css` エントリーを明示的にインポートしてください。これらのスタイルは副作用を保持したまま本番最適化を通過し、一方で公開される `.d.ts` 宣言からは内部の副作用 CSS インポートが除去され、Zustand の Immer ストア型拡張が維持されます。カレンダーのロケール登録は各コンポーネント側に保持されます。CI は実際のパッケージアーカイブからコンシューマーをビルドし、未使用の依存関係の削除と、カレンダー・マップ・スタイルシートの依存関係の保持の両方を検証します。ワークスペースのビルド後に `pnpm check:packages` を実行してください（あるいは `pnpm -F @omnitron-dev/prism run test:dist` を実行して、ビルドされたエントリーポイント、静的インポート、バイトバジェットを直接検査できます）。最終的なアプリケーションチャンクは別途計測してください。サイズは選択したコンポーネント、ピア依存関係、ルート境界によって異なります。


| サブパス | エクスポート内容 |
| ------- | --------------- |
| `@omnitron-dev/prism` | パブリック API 全体の名前付きインポート。未使用のモジュールは破棄されます |
| `@omnitron-dev/prism/ui` | 厳選された MUI v9 プリミティブ、`PrismThemeProvider`、`useTheme`、`useMediaQuery`、`PrismIconProvider`、`Scrollbar`、および `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`、パレット、タイポグラフィ、シャドウ、プリセット、カラーユーティリティ、`iconFocusRingProps` |
| `@omnitron-dev/prism/identity` | 共有の Omnitron ブランドテーマオーバーライド（`omnitronTheme`）、トークン、および `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`、`ThemeModeIcon`、`createPrismIcon`、`DuotoneIcon`、および 45 種類以上のセマンティックアイコン |
| `@omnitron-dev/prism/core` | `<PrismProvider>`、`<ProviderStack>`、プロバイダーコンビネーター（`composeProviders`、`createProviderStack`、`conditionalProvider`、`filterProviders`、`withProviderProps`）、ARIA ヘルパー（`SkipLink`、`srOnly`、`announceToScreenReader`、`useOverlayFocusReturn`） |
| `@omnitron-dev/prism/core/ltr` | `stylis-plugin-rtl` をバンドルしない固定 LTR の `<PrismProvider>`、`<PrismThemeScript>`、`createPrismSsrThemeScope`、および `usePrismContext` |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`、`<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`、`<LayoutProvider>` |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`、`<DashboardBlock>`、`<DataGridBlock>`、`useDataGridBlockContext` |
| `@omnitron-dev/prism/components` | コンポーネントカタログからの名前付きインポート（さらに `/components/*` 配下に 37 個のコンポーネント単位サブパス — [コンポーネントカタログ](./components.md#opt-in-component-imports) を参照 — および `content-renderer`、`knowledge-graph`、`map`、`research`、`research-editor` 用の 5 つの副作用付き `styles.css` サブパス） |
| `@omnitron-dev/prism/components/card` | `Card`、`CardSection`、`StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`、`useTable`、`CursorPagination`、`ComparisonScale`、`TableViewport` |
| `@omnitron-dev/prism/components/map` | MapLibre マップ（マウント時に PMTiles とともに遅延読み込み）、マーカー、レイヤー（`MapSource`、`MapLayer`、`MapPopup`、`useMap`）、および場所検索 |
| `@omnitron-dev/prism/components/editor` | シンタックスハイライト付きコードブロックを備えた独立チャンクとしての `<Editor>` |
| `@omnitron-dev/prism/components/editor/plain` | プレーンな編集可能コードブロックを備えた `<Editor>` — lowlight グラマーと言語ピッカーを省略 |
| `@omnitron-dev/prism/components/tiptap-renderer` | エディター依存関係を含まない読み取り専用の `<TipTapRenderer>` および `registerTipTapNode` |
| `@omnitron-dev/prism/components/markdown-view` | シンタックスハイライト用グラマーを含まない、サニタイズ済み Markdown + HTML レンダラーの `<MarkdownView>` |
| `@omnitron-dev/prism/components/emoji` | 絵文字ピッカーの検索カタログを含まない `<Emoji>` グリフレンダラー |
| `@omnitron-dev/prism/components/emoji-picker` | `<EmojiPicker>` 単体 — データセットは gzip 圧縮後 約 80 kB です |
| `@omnitron-dev/prism/components/admin-filters/admin-data-table` | フルのフィルターツールバーやアイコンバレルを含まない `<AdminDataTable>` |
| `@omnitron-dev/prism/components/admin-filters/status-chip` | スタンドアロンのステータスピル `<StatusChip>` |
| `@omnitron-dev/prism/update-monitor` | サーバー中立な `createUpdateMonitor`（`"use client"` なし、React や MUI への依存なし） |
| `@omnitron-dev/prism/utils/format-crypto` | サーバー中立な小数およびコイン数量フォーマットユーティリティ（`formatCoinAmount`、`formatDecimalString`、`toScaledInteger`、`fromScaledInteger` など） |
| `@omnitron-dev/prism/forms` | スキーマ対応フォームヘルパー（`schemaUtils`、`testSchema`） |
| `@omnitron-dev/prism/hooks` | 全 55 個の React hooks |
| `@omnitron-dev/prism/state` | Zustand ベースのストアファクトリー（`createPrismStore`、`createPersistedStore`、`createSelectors`） |
| `@omnitron-dev/prism/accessibility` | 視覚シミュレーションプロバイダーおよびコントロール |
| `@omnitron-dev/prism/netron` | 統合 Netron RPC、有界読み取り型（`QueryCapacityError`、`QueryLimits`）、`useNetronSensitiveQuery` / `SensitiveQueryOptions`、認証ガード、接続 UI（`ConnectionAware`、`RequireConnection`、`BackendStatus`、`Show`、`Hide`、`AuthGuard`、`RoleGuard`、`PermissionGuard`）、トークントランスポート、および hooks |
| `@omnitron-dev/prism/http` | サーバー中立な HTTP フェッチャーヘルパー（`createHttpClient`、`HttpClient`） |
| `@omnitron-dev/prism/cli` | CLI ヘルパー（`prism` バイナリで使用） |

Tree-shaking はすべてのサブパスで機能します。バンドラーが必要とする最小のスコープをインポートしてください。

## 最小限の構成 {#minimum-wiring}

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

`<PrismProvider>` はテーマを自身で構築します。`createPrismTheme()` を呼び出して渡す必要はなく、それを渡すための `theme` prop も存在しません。このプロバイダーは設定ストア（永続化されているため、ユーザー自身の選択はリロード後も維持されます）を読み取り、未設定の項目については `defaultSettings` にフォールバックし、`mode: 'system'` を OS の設定に基づいて解決した上で、その結果を用いて `createPrismTheme()` を呼び出します。Omnitron コンソールは、この設定インターフェースを通じて `mode`、`preset`、`direction` を供給します。

`defaultSettings` は `mode`、`preset`、`direction`、`primaryColor`、`contrast`、`fontSize`、`fontFamily`、および `navLayout` を受け付けます。MUI レベルでのエスケープハッチには `themeOverrides` を使用してください（生成されたテーマにマージされます）。`config` にはテーマ以外の設定を格納します。`createPrismTheme()` はプロバイダーの外部でテーマを構築する目的（スタンドアロンの MUI ツリーやスナップショットテストなど）でエクスポートされており、プロバイダーへ戻して渡すためのものではありません。

テーマ以外にも、このプロバイダーは Emotion の `CacheProvider`、MUI の `ThemeProvider`、`PrismContext`、dayjs の `LocalizationProvider`（`dateAdapterLocale`、`dateLocaleText`）、視覚フィルターのグローバルスタイル、および `CssBaseline` をセットアップします。ただし、`<SnackbarProvider>` や `<PrismIconProvider>` はマウント**しません**。`useSnackbar()` を呼び出す場合は `<SnackbarProvider>` を、セマンティックアイコンファミリーを上書きする場合は `<PrismIconProvider>` を明示的にマウントしてください。

より高度なアプリケーションでは、`<ProviderStack>`（または `@omnitron-dev/prism/core` の `composeProviders`、`createProviderStack`、`conditionalProvider`、`filterProviders`、`withProviderProps`）を使用して、複数のプロバイダーをクリーンに階層化してください。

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

Prism には Zustand ベースのストアファクトリー（Immer + DevTools + オプションの localStorage 永続化を組み込み済み）が同梱されています。一般的な状態には `createPrismStore` を、バージョン対応マイグレーション付きの永続化状態には `createPersistedStore` を使用してください。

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

`version` を上げると、古いバージョンの永続化状態が採用前に `migrate` を通過して変換されます（`@omnitron-dev/prism/state` のバージョン付き設定ヘルパーも参照してください）。

## アクセシビリティ {#accessibility}

`@omnitron-dev/prism/accessibility` は、`VisionModeProvider`、`useVisionMode`、`VISION_MODE_OPTIONS`、および `getVisionModeStyles` を通じて視覚シミュレーションをエクスポートします。実際のサーフェスとアプリケーションレベルの検証ワークフローについては、[アクセシビリティ](./accessibility.md) を参照してください。

## Netron 統合 — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Netron 経由で Titan バックエンドと通信するアプリ向けに、あらかじめ接続された認証 + UI バインディングを提供します。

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

マルチバックエンド構成の場合：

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

`@omnitron-dev/prism/netron` エントリーポイントは、接続状態および認可 UI コンポーネント（`ConnectionAware`、`RequireConnection`、`BackendConnectionAware`、`RequireBackendConnection`、`MultiBackendConnectionAware`、`RequireAllBackends`、`RequireAnyBackend`、`BackendStatus`、`AuthProvider`、`AuthGuard`、`RoleGuard`、`PermissionGuard`、`GuestGuard`、`Show`、`Hide`）、クライアントトークントランスポート（`BearerClientTokenTransport`、`CookieClientTokenTransport`、`HybridClientTokenTransport`、`SessionTokenStorage`、`NoopTokenStorage`）、認証エラーミドルウェア（`createAuthErrorMiddleware`、`createSimpleAuthErrorMiddleware`、`isAuthError`、`errorStatus`、`createCsrfMiddleware`）、`useNetronSensitiveQuery`（`SensitiveQueryOptions` 付き）、およびすべての `@omnitron-dev/netron-react` hooks も再エクスポートしています。完全な hook リファレンスについては [netron/react](../netron/react.md) を参照してください。

## CLI — `prism` バイナリ {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

CLI は `templates/`（パッケージに同梱）のテンプレートと、利用可能なコンポーネントメタデータのための `registry.json` 内のスキーマを使用します。

## ベストプラクティス {#best-practices}

- **最小のレイヤーを選択する。** [`<DashboardBlock>`](./blocks.md) は 12 個のコンポーネントから組み立てるよりも高速ですが、その prop API に制約されます。柔軟性が必要な場合は [`<DashboardLayout>`](./layouts.md) + コンポーネントに落としてください。
- **1 アプリにつき 1 つの `<PrismProvider>`。** 複数のプロバイダーを配置すると、テーマコンテキストの競合や `CssBaseline` ルールの重複が発生します。
- **宣言されたエントリーポイントを使用する。** [API インデックス](../../reference/api-index.mdx)を参照してください。コンポーネントごとの任意のパスは公開されていません。
- **スキーマ駆動フォームを使用する。** [`<Field>` + `SchemaProvider`](./forms.md) を使うと、フィールドごとのボイラープレートなしで一貫した UX を実現できます。
- **フォームエラーは `<FormAlert>` でインライン表示する。** トースト（`<Snackbar>`）は、一時的なバックグラウンドイベント専用に留めてください。
- **永続化する状態には生の Zustand ではなく `createPrismStore` / `createPersistedStore` を使用する。** バージョン管理された設定ヘルパーがマイグレーションを処理します。

### その他のガイド {#further-guides}

- [状態管理と永続化](./state.md) — ストア、ハイドレーション、マイグレーション。
- [HTTP クライアント](./http.md) — REST リクエスト、キャンセル、インターセプター。
- [コンポーネント CLI](./cli.md) — ローカルのコンポーネントソースのコピーと保守。
- [API インデックス](../../reference/api-index.mdx) — 宣言されたすべての公開エクスポート。

## 関連項目 {#see-also}

- [コンポーネントカタログ](./components.md) — props と使用例付きの 50 以上のウィジェット
- [ブロック](./blocks.md) — `<AuthBlock>`、`<DashboardBlock>`、`<DataGridBlock>`
- [レイアウト](./layouts.md) — 3 つのアプリシェル
- [テーマ](./theme.md) — パレット、タイポグラフィ、ダークモード
- [フォーム](./forms.md) — スキーマ対応フォームパターン
- [フックカタログ](./hooks-catalog.md) — React フック
- [netron-browser](../netron/browser.md) — RPC クライアント
- [netron-react](../netron/react.md) — RPC 用 React フック
- [フロントエンド概要](../overview.md) — 3 つのパッケージの全体像
