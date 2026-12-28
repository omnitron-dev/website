---
sidebar_position: 1
id: "zh-tw/frontend/prism/index"
slug: "/zh-tw/docs/frontend/prism"
title: "概覽"
description: "適用於正式環境 React 前端的設計系統 — MUI v9 + Prism。"
locale: "zh-tw"
canonicalId: "frontend/prism/index"
canonicalSha256: "cfd1734b680c39f6"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> 是專為打造正式環境 React 前端而設計的系統。提供預先組合、具備佈景主題感知能力的元件與完整 UI 區塊，建構於 **MUI v9** + **React 19** 之上，整合 **react-hook-form + zod**，並可開箱即用地支援 **Vite / Next / Remix**。

```bash
pnpm add @omnitron-dev/prism
```

若使用 React Server Components，請將 Provider 與互動式 Prism 元件放置於用戶端邊界（client boundary）。已發佈的 UI 進入點均已宣告 `"use client"`。若需進行伺服器端 HTTP 呼叫，請直接匯入 `@omnitron-dev/prism/http`。

:::tip{title="React 19 + MUI v9 慣用模式"}
Prism 採用來自這兩個上游專案的最新模式：

- **不再使用 `forwardRef`** — React 19 會直接透過 props 傳遞 `ref`，因此每個元件都將 `ref` 視為一般的 prop 接收。
- **`slotProps` API** — MUI v9 中用來取代舊版 `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` / `BackdropProps={...}` / `componentsProps={...}` 系列的設計。
- **採用搭配 `size={{ xs, sm, md }}` 的統一 `<Grid>`** — 先前版本中的 `<Grid item xs={...}>` 簡寫語法已移除。
- **群組控制項的位置類別（Position classes）** — `ToggleButtonGroup` 與 `ButtonGroup` 會為子項目加上 `firstButton` / `middleButton` / `lastButton` 類別；佈景主題覆寫應針對這些類別進行設定，而非使用已棄用的 `:not(:first-of-type)` 同層選擇器。

請參閱[元件 → Refs (React 19)](./components.md#refs-react-19)與[元件 → MUI v9 slot props](./components.md#mui-v9-slot-props)，以取得使用端遷移速查表。
:::

## 三層 API 架構 {#three-layers-of-api}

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

請依實際需求選擇對應層級：

- [**區塊（Blocks）**](./blocks.md) — 複製 `<DashboardBlock>`、填入插槽（slots），即可快速交付完整畫面。
- [**版面配置（Layouts）**](./layouts.md) — 自行掌控路由，並使用 `<DashboardLayout>` 作為應用程式外殼。
- [**元件（Components）**](./components.md) — 透過 `<Card>` / `<Table>` / `<Drawer>` 自由組裝介面。
- [**佈景主題（Theme）**](./theme.md) — 色彩配置、字體排版、陰影、緊湊度與深色模式。
- [**表單（Forms）**](./forms.md) — 結合 `<Field>` + `SchemaProvider` 的結構描述感知（schema-aware）表單。
- [**Hooks 目錄**](./hooks-catalog.md) — 完整收錄所有 55 個 React Hooks。
- [**地圖（Maps）**](./maps.md) — 自架 MapLibre 地圖、標記、座標點選取器與涵蓋範圍圖層。

## 子路徑匯出 {#subpath-exports}

公開子路徑皆為明確定義的套件匯出項目，並附有對應的 JavaScript 與 TypeScript 型別宣告。例如 `./components/card`、`./components/table`、`./components/tabs`、`./components/chart` 與 `./components/map` 皆可使用。單純存在原始碼目錄並不會自動建立公開匯入路徑；套件亦不提供萬用字元（wildcard）元件匯出。

從套件根路徑或 `./components` 使用具名匯入時，未使用的元件模組會被剔除。匯入 `Card` 不會連帶保留編輯器、地圖或圖表引擎。當需要讓路由的延遲載入（lazy-loading）邊界更明確時，請選用公開子路徑。編輯器、地圖、研究文件與表情符號選取器等大型功能應隨實際使用它們的路由一併載入。

對於需要 CSS 的元件，請明確匯入文件中記載的 `styles.css` 進入點；這些樣式保留副作用（side-effectful），不會在正式環境建置最佳化時被移除。行事曆語系註冊則會保留在其所屬元件中。CI 會從實際的套件封存檔建置使用端專案，並驗證未使用相依套件的移除，以及行事曆、地圖與樣式表相依項的保留。在工作區建置完成後執行 `pnpm check:packages` 即可重複此項檢查。最終應用程式的 chunk 大小請另外實測：實際體積取決於所選用的元件、peer dependencies 與路由邊界劃分。

| 子路徑 | 匯出內容 |
| ------- | --------------- |
| `@omnitron-dev/prism` | 涵蓋整個公開 API 的具名匯入；未使用的模組將會被剔除 |
| `@omnitron-dev/prism/ui` | 精選 MUI v9 基礎元件、`PrismThemeProvider`、`useTheme`、`useMediaQuery`、`PrismIconProvider`、`Scrollbar`，以及 `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`、色彩配置、字體排版、陰影、預設集（presets）與色彩工具函式 |
| `@omnitron-dev/prism/identity` | 共用 Omnitron 品牌佈景主題覆寫（`omnitronTheme`）、設計權杖（tokens）以及 `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`、`ThemeModeIcon`、`createPrismIcon`、`DuotoneIcon` 及超過 45 個語意化圖示 |
| `@omnitron-dev/prism/core` | `<PrismProvider>`、`<ProviderStack>`、Provider 組合工具（`composeProviders`、`createProviderStack`、`conditionalProvider`、`filterProviders`、`withProviderProps`）、ARIA 輔助工具（`SkipLink`、`srOnly`、`announceToScreenReader`、`useOverlayFocusReturn`） |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`、`<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`、`<LayoutProvider>` |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`、`<DashboardBlock>`、`<DataGridBlock>`、`useDataGridBlockContext` |
| `@omnitron-dev/prism/components` | 來自元件目錄的具名匯入（另包含 `/components/*` 底下 30 個單一元件子路徑 — 請參閱[元件目錄](./components.md#opt-in-component-imports) — 以及 `chart`、`content-renderer`、`knowledge-graph`、`map`、`research`、`research-editor` 的具副作用 `styles.css` 子路徑） |
| `@omnitron-dev/prism/components/card` | `Card`、`CardSection`、`StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`、`useTable`、`CursorPagination` |
| `@omnitron-dev/prism/components/map` | MapLibre 地圖、標記、圖層（`MapSource`、`MapLayer`、`MapPopup`、`useMap`）與地點搜尋 |
| `@omnitron-dev/prism/components/editor` | 單獨匯出 `<Editor>`，作為獨立的 chunk |
| `@omnitron-dev/prism/components/emoji-picker` | 單獨匯出 `<EmojiPicker>` — 其資料集經 gzip 壓縮後約為 80 kB |
| `@omnitron-dev/prism/forms` | 結構描述感知表單輔助函式（`schemaUtils`、`testSchema`） |
| `@omnitron-dev/prism/hooks` | 所有 55 個 React Hooks |
| `@omnitron-dev/prism/state` | 基於 Zustand 的 Store 工廠函式（`createPrismStore`、`createPersistedStore`、`createSelectors`） |
| `@omnitron-dev/prism/accessibility` | 視覺模擬 Provider 與控制元件 |
| `@omnitron-dev/prism/netron` | 統一的 Netron RPC、驗證守衛、連線狀態 UI（`ConnectionAware`、`RequireConnection`、`BackendStatus`、`Show`、`Hide`、`AuthGuard`、`RoleGuard`、`PermissionGuard`）、權杖傳輸機制（token transports）與 Hooks |
| `@omnitron-dev/prism/http` | HTTP fetcher 輔助工具（`createHttpClient`、`HttpClient`） |
| `@omnitron-dev/prism/cli` | CLI 輔助工具（供 `prism` 執行檔使用） |

每個子路徑皆支援 Tree-shaking — 請僅匯入打包工具所需的最小範圍。

## 最小接線設定 {#minimum-wiring}

<PrismExample example="tabs" hydrate="visible" locale="zh-tw" />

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

`<PrismProvider>` 會自行建構佈景主題 — 您不需要自行呼叫 `createPrismTheme()` 並傳入，該元件也沒有提供 `theme` prop。它會讀取設定 store（具持久化能力，因此使用者自身的選擇在重新載入頁面後依然保留），針對未設定的項目退回採用 `defaultSettings`，根據作業系統偏好解析 `mode: 'system'`，接著再以最終結果呼叫 `createPrismTheme()`。Omnitron Console 即是透過此設定介面提供 `mode`、`preset` 與 `direction`。

`defaultSettings` 接受 `mode`、`preset`、`direction`、`primaryColor`、`contrast`、`fontSize`、`fontFamily` 與 `navLayout`。若需進行 MUI 層級的客製調整，請使用 `themeOverrides`，其內容會合併至產生的佈景主題中；`config` 則用於傳遞非佈景主題相關的組態設定。`createPrismTheme()` 僅匯出供在 Provider 外部建立佈景主題（例如獨立的 MUI 元件樹或快照測試），而非用來傳回給 `<PrismProvider>`。

除了佈景主題外，此 Provider 還會設定 Emotion 的 `CacheProvider`、MUI 的 `ThemeProvider`、`PrismContext`、dayjs `LocalizationProvider`（`dateAdapterLocale`、`dateLocaleText`）、視覺濾鏡全域樣式以及 `CssBaseline`。它**不會**掛載 `<SnackbarProvider>` 或 `<PrismIconProvider>` — 當需要呼叫 `useSnackbar()` 時請明確掛載 `<SnackbarProvider>`，而當需要覆寫語意化圖示家族時則請明確掛載 `<PrismIconProvider>`。

針對較複雜的應用程式，請使用 `@omnitron-dev/prism/core` 提供的 `<ProviderStack>`（或 `composeProviders`、`createProviderStack`、`conditionalProvider`、`filterProviders`、`withProviderProps`）來整齊地堆疊多個 Provider：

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

## 狀態管理 — `createPrismStore` / `createPersistedStore` {#state-management--createprismstore--createpersistedstore}

Prism 內建基於 Zustand 的 Store 工廠函式（已整合 Immer + DevTools + 選用的 localStorage 持久化功能）。一般狀態請使用 `createPrismStore`，需要具備版本感知遷移能力的持久化狀態則請使用 `createPersistedStore`：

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

對於需要進行資料遷移的持久化偏好設定，請透過 persist 選項傳入 `version` 與 `migrate` 回呼函式：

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

當您調高 `version` 時，來自較舊版本的持久化狀態會先經過 `migrate` 處理，再被應用程式採用。（另請參閱 `@omnitron-dev/prism/state` 中的版本化設定輔助工具。）

## 無障礙支援 {#accessibility}

`@omnitron-dev/prism/accessibility` 透過 `VisionModeProvider`、`useVisionMode`、`VISION_MODE_OPTIONS` 與 `getVisionModeStyles` 匯出視覺模擬功能。如需了解實際 API 介面與應用程式層級的驗證工作流程，請參閱[無障礙支援](./accessibility.md)。

## Netron 整合 — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

針對透過 Netron 與 Titan 後端通訊的應用程式，提供預先接線好的驗證與 UI 繫結：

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

針對多後端組態：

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

`@omnitron-dev/prism/netron` 進入點亦會重新匯出連線狀態與授權 UI 元件（`ConnectionAware`、`RequireConnection`、`BackendConnectionAware`、`RequireBackendConnection`、`MultiBackendConnectionAware`、`RequireAllBackends`、`RequireAnyBackend`、`BackendStatus`、`AuthProvider`、`AuthGuard`、`RoleGuard`、`PermissionGuard`、`GuestGuard`、`Show`、`Hide`）、用戶端權杖傳輸機制（`BearerClientTokenTransport`、`CookieClientTokenTransport`、`HybridClientTokenTransport`、`SessionTokenStorage`、`NoopTokenStorage`）、驗證錯誤中介軟體（`createAuthErrorMiddleware`、`createSimpleAuthErrorMiddleware`、`isAuthError`、`errorStatus`、`createCsrfMiddleware`），以及所有 `@omnitron-dev/netron-react` Hooks — 完整 Hook 參考請參閱 [netron/react](../netron/react.md)。

## CLI — `prism` 執行檔 {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

CLI 會使用隨套件一同發佈的 `templates/` 範本，以及 `registry.json` 中定義可用元件中繼資料的結構描述。

## 最佳實務 {#best-practices}

- **選擇最小適用的抽象層。** 直接使用 [`<DashboardBlock>`](./blocks.md) 比從 12 個元件手動組裝更快速，但會受限於其 prop API。當需要更高彈性時，請改用 [`<DashboardLayout>`](./layouts.md) 搭配個別元件。
- **每個應用程式只使用一個 `<PrismProvider>`。** 多個 Provider 會造成佈景主題 context 衝突並產生重複的 `CssBaseline` 規則。
- **使用已宣告的進入點。** 請查閱 [API 索引](../../reference/api-index.mdx)；任意的單一元件路徑並未公開發佈。
- **使用結構描述驅動（schema-driven）的表單。** [`<Field>` + `SchemaProvider`](./forms.md) 能以零樣板程式碼提供一致的使用者體驗。
- **以 `<FormAlert>` 就地呈現表單錯誤**；將吐司通知（`<Snackbar>`）保留給短暫的背景事件使用。
- **需要持久化狀態時，優先選用 `createPrismStore` / `createPersistedStore` 而非原生 Zustand** — 版本化設定輔助工具會為您妥善處理資料遷移。

### 進階指南 {#further-guides}

- [狀態與持久化](./state.md) — Store、水合（hydration）與資料遷移。
- [HTTP 用戶端](./http.md) — REST 請求、請求取消與攔截器。
- [元件 CLI](./cli.md) — 複製並維護本地端元件原始碼。
- [API 索引](../../reference/api-index.mdx) — 所有已宣告的公開匯出項目清單。

## 延伸閱讀 {#see-also}

- [元件目錄](./components.md) — 超過 50 種附帶 props 與範例的 UI 元件
- [區塊](./blocks.md) — `<AuthBlock>`、`<DashboardBlock>`、`<DataGridBlock>`
- [版面配置](./layouts.md) — 三種應用程式外殼
- [佈景主題](./theme.md) — 色彩配置、字體排版與深色模式
- [表單](./forms.md) — 結構描述感知表單模式
- [Hooks 目錄](./hooks-catalog.md) — React Hooks
- [netron-browser](../netron/browser.md) — RPC 用戶端
- [netron-react](../netron/react.md) — 用於 RPC 的 React Hooks
- [前端概覽](../overview.md) — 三大套件全貌
