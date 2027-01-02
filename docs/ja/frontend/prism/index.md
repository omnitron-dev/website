---
sidebar_position: 1
id: "ja/frontend/prism/index"
slug: "/ja/docs/frontend/prism"
title: "概要"
description: "本番向け React フロントエンドのためのデザインシステム — MUI v9 + Prism。"
locale: "ja"
canonicalId: "frontend/prism/index"
canonicalSha256: "86229af82884b8ea"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> はデザインシステムです。**MUI v9** + **React 19** を基盤とし、**react-hook-form + zod** と統合され、**Vite / Next / Remix** ですぐに使える、あらかじめ構成されたテーマ対応コンポーネントおよび UI ブロック一式を提供します。

```bash
pnpm add @omnitron-dev/prism
```

React Server Components で利用する場合は、プロバイダーやインタラクティブな Prism コンポーネントをクライアント境界に配置してください。公開されている UI エントリーポイントには `"use client"` が宣言されています。`"use client"` なしのサーバー中立なエントリーポイント（かつ React や MUI のランタイム依存関係を持たないもの）には、`@omnitron-dev/prism/http`、`@omnitron-dev/prism/update-monitor`、`@omnitron-dev/prism/utils/format-crypto` があります。

:::tip{title="React 19 + MUI v9 のイディオム"}
Prism は両方のアップストリームの最新パターンを採用しています。

- **`forwardRef` は不要** — React 19 は `ref` を props 経由で直接渡すため、すべてのコンポーネントが通常の prop として `ref` を受け取ります。
- **`slotProps` API** — レガシーな `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` / `BackdropProps={...}` / `componentsProps={...}` 系を置き換える v9 の API です。
- **`size={{ xs, sm, md }}` を持つ統合 `<Grid>`** — v1 の `<Grid item xs={...}>` 短縮記法は廃止されました。
- **グループ化されたコントロール用の位置クラス** — `ToggleButtonGroup` と `ButtonGroup` は子要素に `firstButton` / `middleButton` / `lastButton` を付与します。テーマのオーバーライドでは、非推奨の `:not(:first-of-type)` 兄弟セレクタではなくこれらのクラスを対象にします。

コンシューマー側の移行チートシートについては、[Components → Refs (React 19)](./components.md#refs-react-19) および [Components → MUI v9 slot props](./components.md#mui-v9-slot-props) をご覧ください。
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

ニーズに合ったレベルを選択してください：

- [**Blocks**](./blocks.md) — `<DashboardBlock>` をコピーし、スロットを埋めて画面をリリースします。
- [**Layouts**](./layouts.md) — ルーティングを自身で管理し、シェルとして `<DashboardLayout>` を使用します。
- [**Components**](./components.md) — `<Card>` / `<Table>` / `<Drawer>` から組み立てます。
- [**Theme**](./theme.md) — パレット、タイポグラフィ、シャドウ、密度、ダークモード。
- [**Forms**](./forms.md) — `<Field>` + `SchemaProvider` によるスキーマ対応フォーム。
- [**Hooks カタログ**](./hooks-catalog.md) — 全 55 個の React フック。
- [**Maps**](./maps.md) — セルフホストの MapLibre マップ、マーカー、ポイントピッカー、カバレッジレイヤー。

## サブパスエクスポート {#subpath-exports}

パブリックサブパスは、対応する JavaScript および TypeScript の型宣言を持つ明示的なパッケージエクスポートです。たとえば、`./components/card`、`./components/table`、`./components/tabs`、`./components/chart`、`./components/map` が利用できます。ソースディレクトリがあるだけではパブリックなインポートパスは作成されず、ワイルドカードによるコンポーネントエクスポートはありません。

ルートまたは `./components` からの名前付きインポートでは、未使用のコンポーネントモジュールは破棄されます。`Card` をインポートしても、エディター、マップ、チャートエンジンはバンドルに残りません。ルートの遅延読み込み境界を明確にしたい場合は、パブリックサブパスを選択してください。エディター、マップ、リサーチドキュメント、絵文字ピッカーは、それらを使用するルートと一緒に読み込むべきです。

CSS を必要とするコンポーネントについては、ドキュメントに記載された `styles.css` エントリーを明示的にインポートしてください。これらのスタイルは副作用を保持したまま本番最適化後も残りますが、公開される `.d.ts` 宣言からは内部の副作用 CSS インポートが除去され、Zustand の Immer ストア型拡張が保持されます。カレンダーのロケール登録は対応するコンポーネント側に保持されます。CI では実際のパッケージアーカイブからコンシューマーをビルドし、未使用の依存関係の除去と、カレンダー・マップ・スタイルシートの依存関係の保持の両方を検証します。ワークスペースのビルド後に `pnpm check:packages` を実行してください（ビルド済みエントリーポイント、静的インポート、バイト予算を直接検査する場合は `pnpm -F @omnitron-dev/prism run test:dist` を実行します）。最終的なアプリケーションチャンクは別途計測してください。サイズは選択したコンポーネント、ピア依存関係、ルート境界によって異なります。


| サブパス | エクスポート内容 |
| ------- | --------------- |
| `@omnitron-dev/prism` | パブリック API 全体からの名前付きインポート。未使用のモジュールは破棄されます |
| `@omnitron-dev/prism/ui` | 厳選された MUI v9 プリミティブ（フォーカスをリセットする `Select` および `TextField` ラッパーを含む 118 個のエクスポート）、`PrismThemeProvider`、`useTheme`、`useMediaQuery`、`PrismIconProvider`、`selectPrismIcons`、`multilineChipSx`、`Scrollbar`、および `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`、`createPrismThemeWithLocale()`、パレット、タイポグラフィ、シャドウ、プリセット、カラーユーティリティ、`iconFocusRingProps` |
| `@omnitron-dev/prism/identity` | 共有 Omnitron ブランドテーマオーバーライド（`omnitronTheme`）、トークン、および `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`、`selectPrismIcons`、`ThemeModeIcon`、`ThemePickerIcon`、`CameraIcon`、`createPrismIcon`、`DuotoneIcon`、および 45 種類以上のセマンティックアイコン |
| `@omnitron-dev/prism/core` | `<PrismProvider>`（`muiLocale` を受け取ります）、`<ProviderStack>`、プロバイダーコンビネーター（`composeProviders`、`createProviderStack`、`conditionalProvider`、`filterProviders`、`withProviderProps`）、ARIA ヘルパー（`SkipLink`、`srOnly`、`announceToScreenReader`、`useOverlayFocusReturn`） |
| `@omnitron-dev/prism/core/ltr` | `stylis-plugin-rtl` をバンドルしない固定 LTR の `<PrismProvider>`、`<PrismThemeScript>`、`createPrismSsrThemeScope`、`usePrismContext` |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`、`<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`、`<LayoutProvider>` |
| `@omnitron-dev/prism/auth` | ルーター非依存のルートガードと権限ヘルパー（`AuthGuard`、`GuestGuard`、`RoleBasedGuard`、`hasRole`、`hasPermission`、`createConditionalRender`） |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`、`<DashboardBlock>`、`<DataGridBlock>`、`useDataGridBlockContext`、`EmptyConfig`、`DashboardBlockLabels` |
| `@omnitron-dev/prism/components` | コンポーネントカタログからの名前付きインポート（さらに `/components/*` 配下の 38 個のコンポーネント単位サブパス — [コンポーネントカタログ](./components.md#opt-in-component-imports) を参照 — および `content-renderer`、`knowledge-graph`、`map`、`research`、`research-editor` 向けの 5 個の副作用あり `styles.css` サブパス） |
| `@omnitron-dev/prism/components/field/upload` | 日付/時刻ピッカーやエディターバンドルを含まない `FieldUpload`、`FieldUploadBox`、`FieldUploadAvatar` |
| `@omnitron-dev/prism/components/image` | `Image`、`ImageAction`、`ImageWithDefault` |
| `@omnitron-dev/prism/components/card` | `Card`、`CardSection`、`StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`、`useTable`、`CursorPagination`、`ComparisonScale`、`TableViewport` |
| `@omnitron-dev/prism/components/map` | MapLibre マップ（マウント時に PMTiles とともに遅延読み込み）、マーカー、レイヤー（`MapSource`、`MapLayer`、`MapPopup`、`useMap`）、および場所検索 |
| `@omnitron-dev/prism/components/editor` | 独自のチャンクとして分離された、シンタックスハイライト付きコードブロックを備えた `<Editor>` |
| `@omnitron-dev/prism/components/editor/plain` | プレーンな編集可能コードブロックを備えた `<Editor>` — lowlight の文法定義と言語ピッカーを除外 |
| `@omnitron-dev/prism/components/tiptap-renderer` | エディター依存関係を含まない読み取り専用の `<TipTapRenderer>` および `registerTipTapNode` |
| `@omnitron-dev/prism/components/markdown-view` | シンタックスハイライト文法を含まない、サニタイズされた Markdown + HTML レンダラー `<MarkdownView>` |
| `@omnitron-dev/prism/components/emoji` | 絵文字ピッカーの検索カタログを含まない `<Emoji>` グリフレンダラー |
| `@omnitron-dev/prism/components/emoji-picker` | `<EmojiPicker>` 単体 — データセットは約 80 kB gz |
| `@omnitron-dev/prism/components/admin-filters/admin-data-table` | `<AdminDataTable>` 軽量エントリー（`< 26 KB`、`FilterToolbar`、`TextField`/`Select`、アイコンプロファイル検証を除外） |
| `@omnitron-dev/prism/components/admin-filters/status-chip` | `<StatusChip>` スタンドアロンのステータスピル |
| `@omnitron-dev/prism/update-monitor` | サーバー中立な `createUpdateMonitor`（`"use client"` なし、React および MUI なし） |
| `@omnitron-dev/prism/utils/format-crypto` | サーバー中立な10進数およびコイン金額フォーマットユーティリティ（`formatCoinAmount`、`formatDecimalString`、`toScaledInteger`、`fromScaledInteger` …） |
| `@omnitron-dev/prism/forms` | スキーマ対応フォームヘルパー（`schemaUtils`、`testSchema`） |
| `@omnitron-dev/prism/hooks` | 全 55 個の React フック |
| `@omnitron-dev/prism/state` | Zustand ベースのストアファクトリ（`createPrismStore`、`createPersistedStore`、`createSelectors`） |
| `@omnitron-dev/prism/accessibility` | 視覚シミュレーションプロバイダーおよびコントロール |
| `@omnitron-dev/prism/netron` | 統合 Netron RPC、有界読み取り型（`QueryCapacityError`、`QueryLimits`）、`useNetronSensitiveQuery` / `SensitiveQueryOptions`、認証ガード、接続 UI（`ConnectionAware`、`RequireConnection`、`BackendStatus`、`Show`、`Hide`、`AuthGuard`、`RoleGuard`、`PermissionGuard`）、トークントランスポートおよびフック |
| `@omnitron-dev/prism/http` | サーバー中立な HTTP フェッチャーヘルパー（`createHttpClient`、`http`、および `HttpClient` 型） |
| `@omnitron-dev/prism/cli` | CLI ヘルパー（`prism` バイナリで使用） |

すべてのサブパスでツリーシェイキングが機能します — バンドラーが必要とする最小のスコープをインポートしてください。

## 最小構成 {#minimum-wiring}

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

`<PrismProvider>` は自身でテーマを構築します — `createPrismTheme()` を呼び出して渡す必要はなく、受け取るための `theme` prop もありません。設定ストア（永続化されているため、ユーザー自身の選択はリロード後も維持されます）を読み取り、未設定の項目は `defaultSettings` にフォールバックし、`mode: 'system'` を OS の設定に基づいて解決した上で、その結果を用いて `createPrismTheme()` を呼び出します。Omnitron コンソールは、この設定インターフェースを通じて `mode`、`preset`、`direction` を供給します。

`defaultSettings` は `mode`、`preset`、`direction`、`primaryColor`、`contrast`、`fontSize`、`fontFamily`、`navLayout` を受け付けます。MUI レベルのエスケープには `themeOverrides` を使用してください（生成されたテーマにマージされます）。`config` はテーマ以外の設定を保持します。`createPrismTheme()` はプロバイダーに書き戻すためではなく、プロバイダー外でテーマを構築する目的（スタンドアロンの MUI ツリーやスナップショットテストなど）でエクスポートされています。

テーマに加えて、プロバイダーは Emotion の `CacheProvider`、MUI の `ThemeProvider`、`PrismContext`、dayjs の `LocalizationProvider`（`dateAdapterLocale`、`dateLocaleText`）、視覚フィルターのグローバルスタイル、および `CssBaseline` をセットアップします。`<SnackbarProvider>` や `<PrismIconProvider>` はマウント**しません** — `useSnackbar()` を呼び出す場合は `<SnackbarProvider>` を、セマンティックアイコンファミリーを上書きする場合は `<PrismIconProvider>` を明示的にマウントしてください。

より高度なアプリケーションでは、`<ProviderStack>`（または `@omnitron-dev/prism/core` の `composeProviders`、`createProviderStack`、`conditionalProvider`、`filterProviders`、`withProviderProps`）を使用して、複数のプロバイダーをクリーンに階層化してください。

```tsx
<ProviderStack
  providers={[
    [QueryClientProvider, { client: queryClient }],
    [AuthProvider,         { client: authClient }],
    [PrismProvider,        { defaultSettings: { mode: 'dark', preset: 'midnight' } }],
  ]}
>
  <RouterProvider router={router} />
</ProviderStack>
```

## 状態管理 — `createPrismStore` / `createPersistedStore` {#state-management--createprismstore--createpersistedstore}

Prism には Zustand ベースのストアファクトリ（Immer + DevTools + オプションの localStorage 永続化を組み込み済み）が同梱されています。一般的な状態には `createPrismStore` を、バージョン対応マイグレーション付きの永続化された状態には `createPersistedStore` を使用してください。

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

マイグレーション付きの永続化された設定には、persist オプションを通じて `version` と `migrate` コールバックを渡してください。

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

`version` を引き上げると、古いバージョンから永続化された状態は採用される前に `migrate` を通過します（`@omnitron-dev/prism/state` のバージョン管理された設定ヘルパーも参照してください）。

## アクセシビリティ {#accessibility}

`@omnitron-dev/prism/accessibility` は、`VisionModeProvider`、`useVisionMode`、`VISION_MODE_OPTIONS`、`getVisionModeStyles` を通じて視覚シミュレーションをエクスポートします。実際の API サーフェスとアプリケーションレベルの検証ワークフローについては、[アクセシビリティ](./accessibility.md) をご覧ください。

## Netron 統合 — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Netron 経由で Titan バックエンドと通信するアプリケーション向けに、あらかじめ組み合わされた認証 + UI バインディングを提供します。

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

`@omnitron-dev/prism/netron` エントリーポイントは、接続状態および認可の UI コンポーネント（`ConnectionAware`、`RequireConnection`、`BackendConnectionAware`、`RequireBackendConnection`、`MultiBackendConnectionAware`、`RequireAllBackends`、`RequireAnyBackend`、`BackendStatus`、`AuthProvider`、`AuthGuard`、`RoleGuard`、`PermissionGuard`、`GuestGuard`、`Show`、`Hide`）、クライアントトークントランスポート（`BearerClientTokenTransport`、`CookieClientTokenTransport`、`HybridClientTokenTransport`、`SessionTokenStorage`、`NoopTokenStorage`）、認証エラーミドルウェア（`createAuthErrorMiddleware`、`createSimpleAuthErrorMiddleware`、`isAuthError`、`errorStatus`、`createCsrfMiddleware`）、および `useNetron*` React フック（`useNetronQuery`、`SensitiveQueryOptions` を伴う `useNetronSensitiveQuery`、`useNetronInfiniteQuery`、`useNetronMutation`、`useNetronSubscription`、`useNetronService`、`createNetronServiceHook` — `useQueries`、`LocalTokenStorage`、`MemoryTokenStorage` は `@omnitron-dev/netron-react` または `@omnitron-dev/netron-browser` から直接インポートしてください）も再エクスポートします。フックの完全なリファレンスについては [netron/react](../netron/react.md) を参照してください。

## CLI — `prism` バイナリ {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

CLI は、パッケージに同梱されている `templates/` のテンプレートと、利用可能なコンポーネントのメタデータ用として `registry.json` 内のスキーマを使用します。

## ベストプラクティス {#best-practices}

- **最小のレイヤーを選択します。** [`<DashboardBlock>`](./blocks.md) は 12 個のコンポーネントを組み合わせて構築するより高速ですが、その prop API に制約されます。柔軟性が必要な場合は、[`<DashboardLayout>`](./layouts.md) と個別コンポーネントの組み合わせに下げてください。
- **アプリごとに `<PrismProvider>` は 1 つにします。** 複数のプロバイダーを配置すると、テーマコンテキストが競合し、`CssBaseline` ルールが重複します。
- **宣言されたエントリーポイントを使用します。** [API インデックス](../../reference/api-index.mdx) を参照してください。コンポーネントごとの任意のパスは公開されていません。
- **スキーマ駆動フォームを使用します。** [`<Field>` + `SchemaProvider`](./forms.md) により、フィールドごとの定型コードなしで一貫した UX を実現できます。
- **フォームエラーは `<FormAlert>` でインライン表示し**、トースト（`<Snackbar>`）は一時的なバックグラウンドイベント用にとっておきます。
- **永続化する状態には生の Zustand ではなく `createPrismStore` / `createPersistedStore` を使用します。** バージョン管理された設定ヘルパーがマイグレーションを処理します。

### その他のガイド {#further-guides}

- [状態と永続化](./state.md) — ストア、ハイドレーション、マイグレーション。
- [HTTP クライアント](./http.md) — REST リクエスト、キャンセル、インターセプター。
- [コンポーネント CLI](./cli.md) — ローカルコンポーネントソースのコピーと保守。
- [API インデックス](../../reference/api-index.mdx) — 宣言されたすべてのパブリックエクスポート。

## 関連項目 {#see-also}

- [コンポーネントカタログ](./components.md) — prop と使用例付きの 50 以上のウィジェット
- [ブロック](./blocks.md) — `<AuthBlock>`、`<DashboardBlock>`、`<DataGridBlock>`
- [レイアウト](./layouts.md) — 3 つのアプリシェル
- [テーマ](./theme.md) — パレット、タイポグラフィ、ダークモード
- [フォーム](./forms.md) — スキーマ対応フォームパターン
- [フックカタログ](./hooks-catalog.md) — React フック
- [netron-browser](../netron/browser.md) — RPC クライアント
- [netron-react](../netron/react.md) — RPC 用の React フック
- [フロントエンド概要](../overview.md) — 3 つのパッケージの全体像
