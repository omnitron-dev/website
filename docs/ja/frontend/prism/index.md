---
sidebar_position: 1
id: "ja/frontend/prism/index"
slug: "/ja/docs/frontend/prism"
title: "概要"
description: "本番Reactフロントエンド向けデザインシステム — MUI v9 + Prism。"
locale: "ja"
canonicalId: "frontend/prism/index"
canonicalSha256: "ad2bc434071c592d"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code>は、本番Reactフロントエンドを構築するためのデザインシステムです。**MUI v9** + **React 19**をベースに構築され、**react-hook-form + zod**と統合されており、**Vite / Next / Remix**ですぐに使える、あらかじめ構成されたテーマ対応コンポーネントおよびUIブロック一式を提供します。

```bash
pnpm add @omnitron-dev/prism
```

React Server Componentsを使用する場合は、プロバイダーおよびインタラクティブなPrismコンポーネントをクライアント境界に配置してください。公開されているUIエントリーポイントでは`"use client"`が宣言されています。`"use client"`を含まないサーバー中立のエントリーポイント（ReactやMUIのランタイム依存関係を持たないもの）には、`@omnitron-dev/prism/http`、`@omnitron-dev/prism/update-monitor`、`@omnitron-dev/prism/utils/format-crypto`があります。

:::tip{title="React 19 + MUI v9のイディオム"}
Prismは、両アップストリームの最新パターンを採用しています。

- **`forwardRef`不使用** — React 19では`ref`がprops経由で直接渡されるため、すべてのコンポーネントが`ref`を通常のpropとして受け取ります。
- **`slotProps` API** — 従来の`InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` / `BackdropProps={...}` / `componentsProps={...}`ファミリに代わるv9のAPIです。
- **`size={{ xs, sm, md }}`を使用する統合`<Grid>`** — v1の`<Grid item xs={...}>`という省略記法は廃止されました。
- **グループ化されたコントロール向けの位置クラス** — `ToggleButtonGroup`および`ButtonGroup`は子要素に`firstButton` / `middleButton` / `lastButton`クラスを付与します。テーマのオーバーライドでは、非推奨の`:not(:first-of-type)`兄弟セレクターではなく、これらのクラスを対象とします。

利用者側の移行チートシートについては、[Components → Refs (React 19)](./components.md#refs-react-19)および[Components → MUI v9 slot props](./components.md#mui-v9-slot-props)を参照してください。
:::

## APIの3つのレイヤー {#three-layers-of-api}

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

用途に合ったレベルを選択してください。

- [**Blocks**](./blocks.md) — `<DashboardBlock>`をコピーし、スロットを埋めるだけで画面を出荷できます。
- [**Layouts**](./layouts.md) — ルーティングを独自に管理し、シェルとして`<DashboardLayout>`を使用します。
- [**Components**](./components.md) — `<Card>` / `<Table>` / `<Drawer>`から組み立てます。
- [**Theme**](./theme.md) — パレット、タイポグラフィ、シャドウ、密度、ダークモード。
- [**Forms**](./forms.md) — `<Field>` + `SchemaProvider`によるスキーマ対応フォーム。
- [**Hooks catalog**](./hooks-catalog.md) — 全55種類のReactフック。
- [**Maps**](./maps.md) — セルフホスト型MapLibreマップ、マーカー、ポイントピッカー、カバレッジレイヤー。

## サブパスエクスポート {#subpath-exports}

公開サブパスは、対応するJavaScriptおよびTypeScript型宣言を備えた明示的なパッケージエクスポートです。たとえば、`./components/card`、`./components/table`、`./components/tabs`、`./components/chart`、`./components/map`などが利用できます。ソースディレクトリが存在するだけでは公開インポートパスは作成されず、ワイルドカードによるコンポーネントエクスポートはありません。

ルートまたは`./components`からの名前付きインポートでは、未使用のコンポーネントモジュールが破棄されます。`Card`をインポートしても、エディター、マップ、チャートエンジンは保持されません。ルートの遅延読み込み境界をより明確にしたい場合は、公開サブパスを選択してください。エディター、マップ、リサーチドキュメント、絵文字ピッカーなどは、それらを使用するルートとともに読み込むべきです。

CSSを必要とするコンポーネントでは、ドキュメント化された`styles.css`エントリーを明示的にインポートしてください。これらのスタイルは副作用あり（side-effectful）として扱われ本番最適化でも保持されますが、公開される`.d.ts`型宣言では内部の副作用付きCSSインポートが取り除かれ、ZustandのImmerストア型拡張（type augmentation）が保持されます。カレンダーのロケール登録はそのコンポーネント側に留まります。CIでは実際のパッケージアーカイブから利用者側ビルドを実行し、未使用の依存関係の削除と、カレンダー・マップ・スタイルシート依存関係の保持の両方を検証します。ワークスペースのビルド後に`pnpm check:packages`を実行してください（または、`pnpm -F @omnitron-dev/prism run test:dist`を実行して、ビルド済みのエントリーポイント、静的インポート、バイトバジェットを直接検査できます）。最終的なアプリケーションチャンクは別途計測してください。サイズは選択したコンポーネント、ピア依存関係、ルート境界によって異なります。


| サブパス | エクスポート内容 |
| -------- | ---------------- |
| `@omnitron-dev/prism` | 公開API全体からの名前付きインポート（未使用モジュールは破棄） |
| `@omnitron-dev/prism/ui` | 厳選されたMUI v9プリミティブ（118エクスポート）、`PrismThemeProvider`、`useTheme`、`useMediaQuery`、`PrismIconProvider`、`selectPrismIcons`、`multilineChipSx`、`Scrollbar`、および`PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`、`createPrismThemeWithLocale()`、パレット、タイポグラフィ、シャドウ、プリセット、カラーユーティリティ、`iconFocusRingProps` |
| `@omnitron-dev/prism/identity` | 共有Omnitronブランドテーマオーバーライド（`omnitronTheme`）、トークン、および`<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`、`selectPrismIcons`、`ThemeModeIcon`、`ThemePickerIcon`、`CameraIcon`、`createPrismIcon`、`DuotoneIcon`、および45以上のセマンティックアイコン |
| `@omnitron-dev/prism/core` | `<PrismProvider>`（`muiLocale`を受け付けます）、`<ProviderStack>`、プロバイダーコンビネーター（`composeProviders`、`createProviderStack`、`conditionalProvider`、`filterProviders`、`withProviderProps`）、ARIAヘルパー（`SkipLink`、`srOnly`、`announceToScreenReader`、`useOverlayFocusReturn`） |
| `@omnitron-dev/prism/core/ltr` | `stylis-plugin-rtl`をバンドルしない固定LTRの`<PrismProvider>`、`<PrismThemeScript>`、`createPrismSsrThemeScope`、および`usePrismContext` |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`、`<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`、`<LayoutProvider>` |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`、`<DashboardBlock>`、`<DataGridBlock>`、`useDataGridBlockContext`、`EmptyConfig`、`DashboardBlockLabels` |
| `@omnitron-dev/prism/components` | コンポーネントカタログからの名前付きインポート（さらに`/components/*`配下の38個のコンポーネント別サブパス（[Components catalog](./components.md#opt-in-component-imports)を参照）および`content-renderer`、`knowledge-graph`、`map`、`research`、`research-editor`向けの5つの副作用付き`styles.css`サブパス） |
| `@omnitron-dev/prism/components/field/upload` | 日付・時刻ピッカーやエディターバンドルを含まない`FieldUpload`、`FieldUploadBox`、`FieldUploadAvatar` |
| `@omnitron-dev/prism/components/image` | `Image`、`ImageAction`、`ImageWithDefault` |
| `@omnitron-dev/prism/components/card` | `Card`、`CardSection`、`StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`、`useTable`、`CursorPagination`、`ComparisonScale`、`TableViewport` |
| `@omnitron-dev/prism/components/map` | MapLibreマップ（マウント時にPMTilesとともに遅延読み込み）、マーカー、レイヤー（`MapSource`、`MapLayer`、`MapPopup`、`useMap`）、および場所検索 |
| `@omnitron-dev/prism/components/editor` | 独立したチャンクとしての、シンタックスハイライト付きコードブロックを備えた`<Editor>` |
| `@omnitron-dev/prism/components/editor/plain` | プレーンな編集可能コードブロックを備えた`<Editor>` — lowlightの文法定義と言語ピッカーを除外 |
| `@omnitron-dev/prism/components/tiptap-renderer` | エディター依存関係を含まない読み取り専用の`<TipTapRenderer>`および`registerTipTapNode` |
| `@omnitron-dev/prism/components/markdown-view` | シンタックスハイライト文法定義を含まないサニタイズ済みMarkdown + HTMLレンダラー`<MarkdownView>` |
| `@omnitron-dev/prism/components/emoji` | 絵文字ピッカーの検索カタログを含まない`<Emoji>`グリフレンダラー |
| `@omnitron-dev/prism/components/emoji-picker` | `<EmojiPicker>`単体 — データセットは約80 kB（gzip圧縮時） |
| `@omnitron-dev/prism/components/admin-filters/admin-data-table` | フィルターツールバー全体やアイコンバレルを含まない`<AdminDataTable>` |
| `@omnitron-dev/prism/components/admin-filters/status-chip` | スタンドアロンのステータスピル`<StatusChip>` |
| `@omnitron-dev/prism/update-monitor` | サーバー中立の`createUpdateMonitor`（`"use client"`なし、ReactおよびMUIなし） |
| `@omnitron-dev/prism/utils/format-crypto` | サーバー中立の10進数およびコイン金額フォーマットユーティリティ（`formatCoinAmount`、`formatDecimalString`、`toScaledInteger`、`fromScaledInteger`、…） |
| `@omnitron-dev/prism/forms` | スキーマ対応フォームヘルパー（`schemaUtils`、`testSchema`） |
| `@omnitron-dev/prism/hooks` | 全55種類のReactフック |
| `@omnitron-dev/prism/state` | Zustandベースのストアファクトリ（`createPrismStore`、`createPersistedStore`、`createSelectors`） |
| `@omnitron-dev/prism/accessibility` | 視覚シミュレーションプロバイダーおよびコントロール |
| `@omnitron-dev/prism/netron` | 統合Netron RPC、境界付き読み取り型（`QueryCapacityError`、`QueryLimits`）、`useNetronSensitiveQuery` / `SensitiveQueryOptions`、認証ガード、接続UI（`ConnectionAware`、`RequireConnection`、`BackendStatus`、`Show`、`Hide`、`AuthGuard`、`RoleGuard`、`PermissionGuard`）、トークントランスポートおよびフック |
| `@omnitron-dev/prism/http` | サーバー中立のHTTPフェッチャーヘルパー（`createHttpClient`、`HttpClient`） |
| `@omnitron-dev/prism/cli` | CLIヘルパー（`prism`バイナリで使用） |

ツリーシェイキングはすべてのサブパスで機能します。バンドラーが必要とする最小限のスコープをインポートしてください。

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

`<PrismProvider>`はテーマを自身で構築します。`createPrismTheme()`を呼び出して渡す必要はなく、渡すための`theme` propも存在しません。このプロバイダーは設定ストア（永続化されているため、ユーザー自身の選択がリロード後も保持されます）を読み取り、未設定の項目には`defaultSettings`にフォールバックし、`mode: 'system'`をOSの設定に基づいて解決し、その結果を用いて`createPrismTheme()`を呼び出します。Omnitronコンソールは、この設定インターフェースを通じて`mode`、`preset`、`direction`を供給します。

`defaultSettings`では、`mode`、`preset`、`direction`、`primaryColor`、`contrast`、`fontSize`、`fontFamily`、`navLayout`を指定できます。MUIレベルでのエスケープには`themeOverrides`を使用してください（生成されたテーマにマージされます）。`config`はテーマ以外の設定を保持します。`createPrismTheme()`は、プロバイダー外でテーマを構築する用途（スタンドアロンのMUIツリーやスナップショットテストなど）向けにエクスポートされており、プロバイダーへ戻し入れるためのものではありません。

テーマ以外にも、このプロバイダーはEmotionの`CacheProvider`、MUIの`ThemeProvider`、`PrismContext`、dayjsの`LocalizationProvider`（`dateAdapterLocale`、`dateLocaleText`）、視覚フィルター用グローバルスタイル、および`CssBaseline`をセットアップします。ただし、`<SnackbarProvider>`や`<PrismIconProvider>`はマウント**しません**。`useSnackbar()`を呼び出す場合は`<SnackbarProvider>`を、セマンティックアイコンファミリをオーバーライドする場合は`<PrismIconProvider>`を明示的にマウントしてください。

より高度なアプリケーションでは、`<ProviderStack>`（または`@omnitron-dev/prism/core`の`composeProviders`、`createProviderStack`、`conditionalProvider`、`filterProviders`、`withProviderProps`）を使用して、複数のプロバイダーをクリーンに階層化してください。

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

Prismには、Zustandベースのストアファクトリ（Immer + DevTools + オプションのlocalStorage永続化機能を内蔵）が同梱されています。一般的な状態には`createPrismStore`を、バージョン対応マイグレーション付きの永続化状態には`createPersistedStore`を使用してください。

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

マイグレーション付きの永続化設定では、persistオプションを通じて`version`と`migrate`コールバックを渡します。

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

`version`をインクリメントすると、古いバージョンの永続化状態は採用される前に`migrate`を通過します（`@omnitron-dev/prism/state`のバージョン付き設定ヘルパーも参照してください）。

## アクセシビリティ {#accessibility}

`@omnitron-dev/prism/accessibility`は、`VisionModeProvider`、`useVisionMode`、`VISION_MODE_OPTIONS`、および`getVisionModeStyles`を通じて視覚シミュレーション機能をエクスポートしています。実際のAPIサーフェスとアプリケーションレベルの検証ワークフローについては、[アクセシビリティ](./accessibility.md)を参照してください。

## Netron 統合 — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Netron 経由で Titan バックエンドと通信するアプリ向けに事前構成された認証および UI バインディングです。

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

`@omnitron-dev/prism/netron` エントリーポイントは、接続状態および認可 UI コンポーネント（`ConnectionAware`、`RequireConnection`、`BackendConnectionAware`、`RequireBackendConnection`、`MultiBackendConnectionAware`、`RequireAllBackends`、`RequireAnyBackend`、`BackendStatus`、`AuthProvider`、`AuthGuard`、`RoleGuard`、`PermissionGuard`、`GuestGuard`、`Show`、`Hide`）、クライアントトークントランスポート（`BearerClientTokenTransport`、`CookieClientTokenTransport`、`HybridClientTokenTransport`、`SessionTokenStorage`、`NoopTokenStorage`）、認証エラーミドルウェア（`createAuthErrorMiddleware`、`createSimpleAuthErrorMiddleware`、`isAuthError`、`errorStatus`、`createCsrfMiddleware`）、`useNetronSensitiveQuery`（`SensitiveQueryOptions` を含む）、およびすべての `@omnitron-dev/netron-react` フックも再エクスポートしています。フックの完全なリファレンスについては [netron/react](../netron/react.md) をご覧ください。

## CLI — `prism` バイナリ {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

この CLI は、パッケージに同梱されている `templates/` のテンプレートと、利用可能なコンポーネントメタデータに関する `registry.json` 内のスキーマを使用します。

## ベストプラクティス {#best-practices}

- **最小限のレイヤーを選択してください。** [`<DashboardBlock>`](./blocks.md) は 12 個のコンポーネントを組み合わせて構築するよりも高速ですが、prop API の制約を受けます。柔軟性が必要な場合は、[`<DashboardLayout>`](./layouts.md) + 個別コンポーネントに落として構成してください。
- **アプリごとに 1 つの `<PrismProvider>` を使用してください。** 複数のプロバイダーを配置すると、テーマコンテキストが競合し、`CssBaseline` ルールが重複します。
- **宣言されたエントリーポイントを使用してください。** [API インデックス](../../reference/api-index.mdx) を参照してください。コンポーネントごとの任意のパスは公開されていません。
- **スキーマ駆動のフォームを使用してください。** [`<Field>` + `SchemaProvider`](./forms.md) を用いることで、フィールドごとのボイラープレートなしに一貫した UX を実現できます。
- **フォームエラーは `<FormAlert>` でインライン表示してください。** トースト（`<Snackbar>`）は、一時的なバックグラウンドイベント向けに使用してください。
- **永続化する状態には素の Zustand ではなく `createPrismStore` / `createPersistedStore` を使用してください。** バージョン付き設定ヘルパーがマイグレーションを処理します。

### さらなるガイド {#further-guides}

- [状態と永続化](./state.md) — ストア、ハイドレーション、およびマイグレーション。
- [HTTP クライアント](./http.md) — REST リクエスト、キャンセル、およびインターセプター。
- [コンポーネント CLI](./cli.md) — ローカルコンポーネントソースのコピーと保守。
- [API インデックス](../../reference/api-index.mdx) — 宣言されたすべてのパブリックエクスポート。

## 関連項目 {#see-also}

- [コンポーネントカタログ](./components.md) — props と使用例を備えた 50 以上のウィジェット
- [ブロック](./blocks.md) — `<AuthBlock>`、`<DashboardBlock>`、`<DataGridBlock>`
- [レイアウト](./layouts.md) — 3 つのアプリシェル
- [テーマ](./theme.md) — パレット、タイポグラフィ、ダークモード
- [フォーム](./forms.md) — スキーマ対応フォームパターン
- [フックカタログ](./hooks-catalog.md) — React フック
- [netron-browser](../netron/browser.md) — RPC クライアント
- [netron-react](../netron/react.md) — RPC 用 React フック
- [フロントエンド概要](../overview.md) — 3 パッケージの全体像
