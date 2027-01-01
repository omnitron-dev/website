---
sidebar_position: 1
id: "ja/frontend/prism/index"
slug: "/ja/docs/frontend/prism"
title: "概要"
description: "本番 React フロントエンド向けデザインシステム — MUI v9 + Prism。"
locale: "ja"
canonicalId: "frontend/prism/index"
canonicalSha256: "beaba08a677f4527"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> はデザインシステムです。本番 React フロントエンドを構築するための、あらかじめ構成されたテーマ対応コンポーネントと完全な UI ブロックを提供します。**MUI v9** + **React 19** を基盤とし、**react-hook-form + zod** と統合されており、**Vite / Next / Remix** ですぐに使用できます。

```bash
pnpm add @omnitron-dev/prism
```

React Server Components を使用する場合は、プロバイダーやインタラクティブな Prism コンポーネントをクライアント境界に配置してください。公開されている UI エントリーポイントには `"use client"` が宣言されています。`"use client"` を持たない（かつ React や MUI のランタイム依存関係を持たない）サーバー中立のエントリーポイントには、`@omnitron-dev/prism/http`、`@omnitron-dev/prism/update-monitor`、`@omnitron-dev/prism/utils/format-crypto` があります。

:::tip{title="React 19 + MUI v9 のイディオム"}
Prism は両アップストリームの最新パターンを採用しています。

- **`forwardRef` 不要** — React 19 では `ref` が props 経由で直接渡されるため、すべてのコンポーネントが通常の prop として `ref` を受け取ります。
- **`slotProps` API** — 従来の `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` / `BackdropProps={...}` / `componentsProps={...}` 系に代わる v9 の API です。
- **`size={{ xs, sm, md }}` を備えた統合 `<Grid>`** — v1 の `<Grid item xs={...}>` 短縮記法は廃止されました。
- **グループ化されたコントロールの位置クラス** — `ToggleButtonGroup` と `ButtonGroup` は子要素に `firstButton` / `middleButton` / `lastButton` クラスを付与します。テーマのオーバーライドでは、非推奨となった `:not(:first-of-type)` 兄弟セレクタではなくこれらのクラスを対象にします。

利用側の移行チートシートについては、[コンポーネント → Refs (React 19)](./components.md#refs-react-19) および [コンポーネント → MUI v9 slot props](./components.md#mui-v9-slot-props) を参照してください。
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

ニーズに合ったレベルを選択してください。

- [**Blocks**](./blocks.md) — `<DashboardBlock>` をコピーし、スロットを埋めて、画面をそのままリリースできます。
- [**Layouts**](./layouts.md) — ルーティングを自身で管理し、シェルとして `<DashboardLayout>` を使用します。
- [**Components**](./components.md) — `<Card>` / `<Table>` / `<Drawer>` を組み合わせて構築します。
- [**Theme**](./theme.md) — パレット、タイポグラフィ、シャドウ、密度、ダークモードを設定します。
- [**Forms**](./forms.md) — `<Field>` + `SchemaProvider` を使ったスキーマ対応フォームです。
- [**Hooks カタログ**](./hooks-catalog.md) — 全 55 種類の React フックです。
- [**Maps**](./maps.md) — セルフホスト型 MapLibre マップ、マーカー、ポイントピッカー、カバレッジレイヤーです。

## サブパスエクスポート {#subpath-exports}

公開サブパスは、対応する JavaScript および TypeScript の型宣言を備えた明示的なパッケージエクスポートです。たとえば、`./components/card`、`./components/table`、`./components/tabs`、`./components/chart`、`./components/map` などが利用できます。ソースディレクトリが存在するだけでは公開インポートパスは生成されず、ワイルドカードによるコンポーネントエクスポートはありません。

ルートまたは `./components` からの名前付きインポートでは、未使用のコンポーネントモジュールが破棄されます。`Card` をインポートしても、エディター、マップ、チャートエンジンはバンドルに残りません。ルートの遅延読み込み境界をより明確にしたい場合は、公開サブパスを選択してください。エディター、マップ、リサーチドキュメント、絵文字ピッカーは、それらを使用するルートと一緒に読み込むべきです。

CSS を必要とするコンポーネントについては、ドキュメントに記載された `styles.css` エントリーを明示的にインポートしてください。これらのスタイルは副作用あり（side-effectful）として扱われて本番最適化でも保持される一方、公開される `.d.ts` 宣言からは内部の副作用 CSS インポートが取り除かれ、Zustand の Immer ストア型拡張が維持されます。カレンダーのロケール登録は対応するコンポーネント側に含まれます。CI は実際のパッケージアーカイブから利用側をビルドし、未使用の依存関係の削除と、カレンダー・マップ・スタイルシートの依存関係の保持の両方を検証します。ワークスペースのビルド後に `pnpm check:packages` を実行してください（ビルド済みエントリーポイント、静的インポート、バイトバジェットを直接検査する場合は `pnpm -F @omnitron-dev/prism run test:dist` を実行します）。最終的なアプリケーションチャンクのサイズは、選択したコンポーネント、ピア依存関係、ルート境界によって異なるため、別途計測してください。

| サブパス | エクスポート内容 |
| ------- | --------------- |
| `@omnitron-dev/prism` | 公開 API 全体からの名前付きインポート。未使用のモジュールは破棄されます |
| `@omnitron-dev/prism/ui` | 厳選された MUI v9 プリミティブ（118 エクスポート）、`PrismThemeProvider`、`useTheme`、`useMediaQuery`、`PrismIconProvider`、`selectPrismIcons`、`multilineChipSx`、`Scrollbar`、および `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`、`createPrismThemeWithLocale()`、パレット、タイポグラフィ、シャドウ、プリセット、カラーユーティリティ、`iconFocusRingProps` |
| `@omnitron-dev/prism/identity` | 共有 Omnitron ブランドテーマオーバーライド（`omnitronTheme`）、トークン、および `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`、`selectPrismIcons`、`ThemeModeIcon`、`ThemePickerIcon`、`CameraIcon`、`createPrismIcon`、`DuotoneIcon`、および 45 種類以上のセマンティックアイコン |
| `@omnitron-dev/prism/core` | `<PrismProvider>`（`muiLocale` を受け取ります）、`<ProviderStack>`、プロバイダーコンビネーター（`composeProviders`、`createProviderStack`、`conditionalProvider`、`filterProviders`、`withProviderProps`）、ARIA ヘルパー（`SkipLink`、`srOnly`、`announceToScreenReader`、`useOverlayFocusReturn`） |
| `@omnitron-dev/prism/core/ltr` | `stylis-plugin-rtl` をバンドルしない、LTR 固定の `<PrismProvider>`、`<PrismThemeScript>`、`createPrismSsrThemeScope`、`usePrismContext` |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`、`<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`、`<LayoutProvider>` |
| `@omnitron-dev/prism/auth` | スタンドアロン認証ビュー（`AuthView`、`LoginView`、`RegisterView`、`ForgotPasswordView`、`ResetPasswordView`） |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`、`<DashboardBlock>`、`<DataGridBlock>`、`useDataGridBlockContext`、`EmptyConfig`、`DashboardBlockLabels` |
| `@omnitron-dev/prism/components` | コンポーネントカタログからの名前付きインポート（さらに `/components/*` 配下に 38 個のコンポーネント別サブパス — [コンポーネントカタログ](./components.md#opt-in-component-imports) を参照 — および `content-renderer`、`knowledge-graph`、`map`、`research`、`research-editor` 用の 5 個の副作用あり `styles.css` サブパス） |
| `@omnitron-dev/prism/components/field/upload` | 日付/時刻ピッカーやエディターバンドルを含まない `FieldUpload`、`FieldUploadBox`、`FieldUploadAvatar` |
| `@omnitron-dev/prism/components/image` | `Image`、`ImageAction`、`ImageWithDefault` |
| `@omnitron-dev/prism/components/card` | `Card`、`CardSection`、`StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`、`useTable`、`CursorPagination`、`ComparisonScale`、`TableViewport` |
| `@omnitron-dev/prism/components/map` | MapLibre マップ（マウント時に PMTiles とともに遅延読み込み）、マーカー、レイヤー（`MapSource`、`MapLayer`、`MapPopup`、`useMap`）、および場所検索 |
| `@omnitron-dev/prism/components/editor` | 独自のチャンクとして分割された、シンタックスハイライト付きコードブロック対応の `<Editor>` |
| `@omnitron-dev/prism/components/editor/plain` | プレーンな編集可能コードブロックを持つ `<Editor>` — lowlight の文法定義と言語ピッカーを省略します |
| `@omnitron-dev/prism/components/tiptap-renderer` | エディターの依存関係を含まない読み取り専用の `<TipTapRenderer>` と `registerTipTapNode` |
| `@omnitron-dev/prism/components/markdown-view` | シンタックスハイライト用文法定義を含まない、サニタイズ済み Markdown + HTML レンダラー `<MarkdownView>` |
| `@omnitron-dev/prism/components/emoji` | 絵文字ピッカーの検索カタログを含まない `<Emoji>` グリフレンダラー |
| `@omnitron-dev/prism/components/emoji-picker` | `<EmojiPicker>` 単体 — データセットは約 80 kB（gzip 圧縮時）です |
| `@omnitron-dev/prism/components/admin-filters/admin-data-table` | 完全なフィルターツールバーやアイコンバレルを含まない `<AdminDataTable>` |
| `@omnitron-dev/prism/components/admin-filters/status-chip` | `<StatusChip>` スタンドアロンステータスピル |
| `@omnitron-dev/prism/update-monitor` | サーバー中立の `createUpdateMonitor`（`"use client"` なし、React や MUI なし） |
| `@omnitron-dev/prism/utils/format-crypto` | サーバー中立の 10 進数およびコイン数量フォーマットユーティリティ（`formatCoinAmount`、`formatDecimalString`、`toScaledInteger`、`fromScaledInteger`、…） |
| `@omnitron-dev/prism/forms` | スキーマ対応フォームヘルパー（`schemaUtils`、`testSchema`） |
| `@omnitron-dev/prism/hooks` | 全 55 種類の React フック |
| `@omnitron-dev/prism/state` | Zustand ベースのストアファクトリ（`createPrismStore`、`createPersistedStore`、`createSelectors`） |
| `@omnitron-dev/prism/accessibility` | 視覚シミュレーションプロバイダーとコントロール |
| `@omnitron-dev/prism/netron` | 統合 Netron RPC、上限付き読み取り型（`QueryCapacityError`、`QueryLimits`）、`useNetronSensitiveQuery` / `SensitiveQueryOptions`、認証ガード、接続 UI（`ConnectionAware`、`RequireConnection`、`BackendStatus`、`Show`、`Hide`、`AuthGuard`、`RoleGuard`、`PermissionGuard`）、トークントランスポート、およびフック |
| `@omnitron-dev/prism/http` | サーバー中立の HTTP フェッチャーヘルパー（`createHttpClient`、`http`、および `HttpClient` 型） |
| `@omnitron-dev/prism/cli` | CLI ヘルパー（`prism` バイナリで使用） |

すべてのサブパスでツリーシェイキングが機能します — バンドラーが必要とする最小限のスコープをインポートしてください。

## 最小限の組み込み {#minimum-wiring}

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

`<PrismProvider>` はテーマを自身で構築します。`createPrismTheme()` を呼び出して渡す必要はなく、そもそも渡すための `theme` prop もありません。設定ストア（永続化されているため、ユーザー自身の選択はリロード後も保持されます）を読み取り、未設定の項目には `defaultSettings` へフォールバックし、`mode: 'system'` を OS の設定に応じて解決したうえで、その結果を用いて `createPrismTheme()` を呼び出します。Omnitron コンソールは、この設定インターフェースを通じて `mode`、`preset`、`direction` を供給します。

`defaultSettings` では、`mode`、`preset`、`direction`、`primaryColor`、`contrast`、`fontSize`、`fontFamily`、`navLayout` を指定できます。MUI レベルのカスタマイズには、生成されたテーマにマージされる `themeOverrides` を使用します。`config` にはテーマ以外の設定を指定します。`createPrismTheme()` はプロバイダーの外部でテーマを構築する用途（スタンドアロンの MUI ツリーやスナップショットテストなど）のためにエクスポートされており、プロバイダーに再投入するためのものではありません。

テーマに加えて、このプロバイダーは Emotion の `CacheProvider`、MUI の `ThemeProvider`、`PrismContext`、dayjs の `LocalizationProvider`（`dateAdapterLocale`、`dateLocaleText`）、視覚フィルターのグローバルスタイル、および `CssBaseline` をセットアップします。ただし、`<SnackbarProvider>` や `<PrismIconProvider>` はマウント**しません** — `useSnackbar()` を呼び出す場合は `<SnackbarProvider>` を、セマンティックアイコンファミリーをオーバーライドする場合は `<PrismIconProvider>` を明示的にマウントしてください。

より高度なアプリケーションでは、`@omnitron-dev/prism/core` の `<ProviderStack>`（または `composeProviders`、`createProviderStack`、`conditionalProvider`、`filterProviders`、`withProviderProps`）を使用して、複数のプロバイダーをすっきりと階層化できます。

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

Prism には Zustand ベースのストアファクトリ（Immer + DevTools + オプションの localStorage 永続化を組み込み済み）が同梱されています。一般的な状態には `createPrismStore` を、バージョン対応マイグレーション付きの永続化状態には `createPersistedStore` を使用してください。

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

マイグレーションを伴う永続化設定では、persist オプションを通じて `version` と `migrate` コールバックを渡します。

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

`version` を上げると、古いバージョンの永続化状態は適用される前に `migrate` を通過します（`@omnitron-dev/prism/state` のバージョン管理された設定ヘルパーも参照してください）。

## アクセシビリティ {#accessibility}

`@omnitron-dev/prism/accessibility` は、`VisionModeProvider`、`useVisionMode`、`VISION_MODE_OPTIONS`、`getVisionModeStyles` を通じて視覚シミュレーションをエクスポートします。実際の公開 API とアプリケーションレベルの検証ワークフローについては、[アクセシビリティ](./accessibility.md) を参照してください。

## Netron 統合 — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Netron 経由で Titan バックエンドと通信するアプリ向けの、事前構成済みの認証および UI バインディングです。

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

`@omnitron-dev/prism/netron` エントリポイントは、接続状態および認可 UI コンポーネント（`ConnectionAware`、`RequireConnection`、`BackendConnectionAware`、`RequireBackendConnection`、`MultiBackendConnectionAware`、`RequireAllBackends`、`RequireAnyBackend`、`BackendStatus`、`AuthProvider`、`AuthGuard`、`RoleGuard`、`PermissionGuard`、`GuestGuard`、`Show`、`Hide`）、クライアントトークントランスポート（`BearerClientTokenTransport`、`CookieClientTokenTransport`、`HybridClientTokenTransport`、`SessionTokenStorage`、`NoopTokenStorage`）、認証エラーミドルウェア（`createAuthErrorMiddleware`、`createSimpleAuthErrorMiddleware`、`isAuthError`、`errorStatus`、`createCsrfMiddleware`）、および `useNetron*` React フック（`useNetronQuery`、`SensitiveQueryOptions` を伴う `useNetronSensitiveQuery`、`useNetronInfiniteQuery`、`useNetronMutation`、`useNetronSubscription`、`useNetronService`、`createNetronServiceHook` — `useQueries`、`LocalTokenStorage`、`MemoryTokenStorage` は `@omnitron-dev/netron-react` または `@omnitron-dev/netron-browser` から直接インポートしてください）も再エクスポートします。フックの完全なリファレンスについては、[netron/react](../netron/react.md) を参照してください。

## CLI — `prism` バイナリ {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

CLI は、`templates/`（パッケージに同梱）のテンプレートと、利用可能なコンポーネントメタデータ用の `registry.json` 内のスキーマを使用します。

## ベストプラクティス {#best-practices}

- **最小のレイヤーを選択する。** [`<DashboardBlock>`](./blocks.md) は 12 個のコンポーネントから組み立てるよりも高速ですが、その prop API に制約されます。柔軟性が必要な場合は [`<DashboardLayout>`](./layouts.md) + コンポーネントに降りてください。
- **アプリごとに `<PrismProvider>` は 1 つにする。** 複数のプロバイダーを配置すると、テーマコンテキストが競合し、`CssBaseline` ルールが重複します。
- **宣言されたエントリポイントを使用する。** [API インデックス](../../reference/api-index.mdx)を参照してください。任意のコンポーネントごとのパスは公開されていません。
- **スキーマ駆動フォームを使用する。** [`<Field>` + `SchemaProvider`](./forms.md) により、フィールドごとの定型コードなしで一貫した UX を構築できます。
- **フォームのエラーは `<FormAlert>` でインライン表示する。** トースト（`<Snackbar>`）は一時的なバックグラウンドイベント用にとっておいてください。
- **永続化される状態には生の Zustand ではなく `createPrismStore` / `createPersistedStore` を使用する。** バージョン付き設定ヘルパーがマイグレーションを処理します。

### その他のガイド {#further-guides}

- [状態と永続化](./state.md) — ストア、ハイドレーション、およびマイグレーション。
- [HTTP クライアント](./http.md) — REST リクエスト、キャンセル、およびインターセプター。
- [コンポーネント CLI](./cli.md) — ローカルコンポーネントソースのコピーと保守。
- [API インデックス](../../reference/api-index.mdx) — 宣言されたすべてのパブリックエクスポート。

## 関連項目 {#see-also}

- [コンポーネントカタログ](./components.md) — props と使用例付きの 50 以上のウィジェット
- [ブロック](./blocks.md) — `<AuthBlock>`、`<DashboardBlock>`、`<DataGridBlock>`
- [レイアウト](./layouts.md) — 3 つのアプリシェル
- [テーマ](./theme.md) — パレット、タイポグラフィ、ダークモード
- [フォーム](./forms.md) — スキーマ対応フォームパターン
- [フックカタログ](./hooks-catalog.md) — React フック
- [netron-browser](../netron/browser.md) — RPC クライアント
- [netron-react](../netron/react.md) — RPC 用の React フック
- [フロントエンド概要](../overview.md) — 3 つのパッケージの全体像
