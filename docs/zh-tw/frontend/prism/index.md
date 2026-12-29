---
sidebar_position: 1
id: "zh-tw/frontend/prism/index"
slug: "/zh-tw/docs/frontend/prism"
title: "概覽"
description: "適用於正式環境 React 前端的設計系統 — MUI v9 + Prism。"
locale: "zh-tw"
canonicalId: "frontend/prism/index"
canonicalSha256: "73d3076780ddbae9"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> 是設計系統。提供預先組合、支援佈景主題的元件與完整 UI 區塊，用於建構正式環境 React 前端 — 建置於 **MUI v9** + **React 19** 之上，並整合 **react-hook-form + zod**，開箱即可用於 **Vite / Next / Remix**。

```bash
pnpm add @omnitron-dev/prism
```

對於 React Server Components，請將 Provider 與互動式 Prism 元件置於客戶端邊界。發佈的 UI 進入點均宣告了 `"use client"`。未包含 `"use client"`（且無 React 或 MUI 執行時期相依性）的伺服器端中立進入點包括 `@omnitron-dev/prism/http`、`@omnitron-dev/prism/update-monitor` 與 `@omnitron-dev/prism/utils/format-crypto`。

:::tip{title="React 19 + MUI v9 慣例"}
Prism 採用來自兩者上游的最新模式：

- **不使用 `forwardRef`** — React 19 直接透過 props 傳遞 `ref`，因此每個元件都將 `ref` 作為一般 prop 接收。
- **`slotProps` API** — 用於取代舊版 `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` / `BackdropProps={...}` / `componentsProps={...}` 系列的 v9 替代方案。
- **使用 `size={{ xs, sm, md }}` 的統一 `<Grid>`** — v1 的 `<Grid item xs={...}>` 簡寫已被移除。
- **群組控制項的位置類別** — `ToggleButtonGroup` 與 `ButtonGroup` 會為子元件標記 `firstButton` / `middleButton` / `lastButton`；佈景主題覆寫應針對這些類別，而非已棄用的 `:not(:first-of-type)` 相鄰選擇器。

請參閱[元件 → Refs (React 19)](./components.md#refs-react-19)與[元件 → MUI v9 slot props](./components.md#mui-v9-slot-props)，以檢視使用端遷移速查表。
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

挑選符合您需求的層級：

- [**區塊（Blocks）**](./blocks.md) — 複製 `<DashboardBlock>`、填入插槽，即可交付完整畫面。
- [**版面配置（Layouts）**](./layouts.md) — 自行掌握路由；使用 `<DashboardLayout>` 作為外殼。
- [**元件（Components）**](./components.md) — 透過 `<Card>` / `<Table>` / `<Drawer>` 進行組裝。
- [**佈景主題（Theme）**](./theme.md) — 調色盤、字體排版、陰影、密度、深色模式。
- [**表單（Forms）**](./forms.md) — 具備結構描述感知（schema-aware）的表單，搭配 `<Field>` + `SchemaProvider`。
- [**Hooks 目錄（Hooks catalog）**](./hooks-catalog.md) — 全部 55 個 React hooks。
- [**地圖（Maps）**](./maps.md) — 自託管 MapLibre 地圖、標記、座標點選取器與涵蓋圖層。

## 子路徑匯出 {#subpath-exports}

公開子路徑是明確的套件匯出項目，並配有對應的 JavaScript 與 TypeScript 型別宣告。例如，提供 `./components/card`、`./components/table`、`./components/tabs`、`./components/chart` 與 `./components/map`。單純的原始碼目錄本身不會建立公開匯入路徑；套件不提供萬用字元元件匯出。

從根路徑或 `./components` 進行具名匯入時，未使用的元件模組會被捨棄。匯入 `Card` 並不會保留編輯器、地圖或圖表引擎。當需要讓路由的延遲載入（lazy-loading）邊界更清晰時，請選擇公開子路徑。編輯器、地圖、研究文件與表情符號選取器應隨同使用它們的路由一併載入。

對於需要 CSS 的元件，請明確匯入文件記載的 `styles.css` 進入點；這些樣式具有副作用（side-effectful），會在正式環境最佳化中保留下來，而發佈的 `.d.ts` 型別宣告會剝除內部的副作用 CSS 匯入，並保留 Zustand 的 Immer store 型別擴充（augmentation）。行事曆語系註冊則隨其元件保留。CI 會從真實套件封存檔建置使用端專案，並同時驗證未使用相依性的移除，以及行事曆、地圖與樣式表相依性的保留。在工作區建置完成後，請執行 `pnpm check:packages`（或執行 `pnpm -F @omnitron-dev/prism run test:dist` 以直接檢查建置後的進入點、靜態匯入與位元組預算）。最終應用程式區塊（chunk）大小需另行量測：實際大小取決於所選元件、peer 相依套件與路由邊界。


| 子路徑 | 匯出內容 |
| ------- | --------------- |
| `@omnitron-dev/prism` | 跨公開 API 的具名匯入；未使用的模組會被捨棄 |
| `@omnitron-dev/prism/ui` | 精選 MUI v9 基礎元件、`PrismThemeProvider`、`useTheme`、`useMediaQuery`、`PrismIconProvider`、`Scrollbar` 以及 `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`、調色盤、字體排版、陰影、預設集、色彩公用程式、`iconFocusRingProps` |
| `@omnitron-dev/prism/identity` | 共用 Omnitron 品牌佈景主題覆寫（`omnitronTheme`）、Design Tokens 以及 `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`、`ThemeModeIcon`、`createPrismIcon`、`DuotoneIcon` 以及 45 個以上語意化圖示 |
| `@omnitron-dev/prism/core` | `<PrismProvider>`、`<ProviderStack>`、Provider 組合器（`composeProviders`、`createProviderStack`、`conditionalProvider`、`filterProviders`、`withProviderProps`）、ARIA 輔助函式（`SkipLink`、`srOnly`、`announceToScreenReader`、`useOverlayFocusReturn`） |
| `@omnitron-dev/prism/core/ltr` | 固定 LTR 的 `<PrismProvider>`、`<PrismThemeScript>`、`createPrismSsrThemeScope` 與 `usePrismContext`，不會打包 `stylis-plugin-rtl` |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`、`<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`、`<LayoutProvider>` |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`、`<DashboardBlock>`、`<DataGridBlock>`、`useDataGridBlockContext` |
| `@omnitron-dev/prism/components` | 來自元件目錄的具名匯入（另包含 `/components/*` 下的 37 個單一元件子路徑 — 請參閱[元件目錄](./components.md#opt-in-component-imports) — 以及針對 `content-renderer`、`knowledge-graph`、`map`、`research`、`research-editor` 的 5 個具副作用的 `styles.css` 子路徑） |
| `@omnitron-dev/prism/components/card` | `Card`、`CardSection`、`StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`、`useTable`、`CursorPagination`、`ComparisonScale`、`TableViewport` |
| `@omnitron-dev/prism/components/map` | MapLibre 地圖（掛載時與 PMTiles 一併延遲載入）、標記、圖層（`MapSource`、`MapLayer`、`MapPopup`、`useMap`）與地點搜尋 |
| `@omnitron-dev/prism/components/editor` | 具備語法高亮程式碼區塊的 `<Editor>`，作為獨立 chunk 載入 |
| `@omnitron-dev/prism/components/editor/plain` | 具備純文字可編輯程式碼區塊的 `<Editor>` — 省略 lowlight 語法與語言選取器 |
| `@omnitron-dev/prism/components/tiptap-renderer` | 唯讀 `<TipTapRenderer>` 與 `registerTipTapNode`，不含編輯器相依性 |
| `@omnitron-dev/prism/components/markdown-view` | 經過消毒處理的 `<MarkdownView>` Markdown + HTML 轉譯器，不含語法高亮語法 |
| `@omnitron-dev/prism/components/emoji` | `<Emoji>` 字形轉譯器，不含表情符號選取器搜尋目錄 |
| `@omnitron-dev/prism/components/emoji-picker` | 獨立的 `<EmojiPicker>` — 資料集大小約為 ~80 kB gz |
| `@omnitron-dev/prism/components/admin-filters/admin-data-table` | 不含完整篩選器工具列或圖示 barrel 匯出的 `<AdminDataTable>` |
| `@omnitron-dev/prism/components/admin-filters/status-chip` | 獨立的 `<StatusChip>` 狀態膠囊標籤 |
| `@omnitron-dev/prism/update-monitor` | 伺服器端中立的 `createUpdateMonitor`（無 `"use client"`、無 React 或 MUI） |
| `@omnitron-dev/prism/utils/format-crypto` | 伺服器端中立的小數與代幣數量格式化公用程式（`formatCoinAmount`、`formatDecimalString`、`toScaledInteger`、`fromScaledInteger` 等） |
| `@omnitron-dev/prism/forms` | 具備結構描述感知的表單輔助函式（`schemaUtils`、`testSchema`） |
| `@omnitron-dev/prism/hooks` | 全部 55 個 React hooks |
| `@omnitron-dev/prism/state` | 基於 Zustand 的 store 工廠函式（`createPrismStore`、`createPersistedStore`、`createSelectors`） |
| `@omnitron-dev/prism/accessibility` | 視覺模擬 Provider 與控制項 |
| `@omnitron-dev/prism/netron` | 統一的 Netron RPC、有界讀取型別（`QueryCapacityError`、`QueryLimits`）、`useNetronSensitiveQuery` / `SensitiveQueryOptions`、驗證守衛、連線 UI（`ConnectionAware`、`RequireConnection`、`BackendStatus`、`Show`、`Hide`、`AuthGuard`、`RoleGuard`、`PermissionGuard`）、權杖傳輸與 hooks |
| `@omnitron-dev/prism/http` | 伺服器端中立的 HTTP 擷取器輔助函式（`createHttpClient`、`HttpClient`） |
| `@omnitron-dev/prism/cli` | CLI 輔助函式（供 `prism` 執行檔使用） |

每個子路徑皆支援 Tree-shaking — 僅匯入您的打包工具所需的最小範圍即可。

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

`<PrismProvider>` 會自行建構佈景主題 — 您不需要呼叫 `createPrismTheme()` 再將其傳入，也沒有可傳入的 `theme` prop。它會讀取設定 store（已持久化，因此使用者自身的選擇在重新載入後仍會保留）、針對未設定的項目退回使用 `defaultSettings`、依據作業系統偏好設定解析 `mode: 'system'`，並以該結果呼叫 `createPrismTheme()`。Omnitron 主控台即透過此設定介面提供 `mode`、`preset` 與 `direction`。

`defaultSettings` 接受 `mode`、`preset`、`direction`、`primaryColor`、`contrast`、`fontSize`、`fontFamily` 與 `navLayout`。若需 MUI 層級的額外調整，請使用 `themeOverrides`，該設定會合併至產生的佈景主題中；`config` 則承載非佈景主題的組態設定。`createPrismTheme()` 的匯出目的在於 Provider 外部建立佈景主題（例如獨立的 MUI 元件樹或快照測試），而非用來回傳給 Provider。

除了佈景主題之外，此 Provider 還會設定 Emotion 的 `CacheProvider`、MUI 的 `ThemeProvider`、`PrismContext`、dayjs 的 `LocalizationProvider`（`dateAdapterLocale`、`dateLocaleText`）、視覺濾鏡全域樣式以及 `CssBaseline`。它**不會**掛載 `<SnackbarProvider>` 或 `<PrismIconProvider>` — 呼叫 `useSnackbar()` 時請明確掛載 `<SnackbarProvider>`，而在覆寫語意化圖示家族時請明確掛載 `<PrismIconProvider>`。

對於較複雜的應用程式，請使用 `<ProviderStack>`（或來自 `@omnitron-dev/prism/core` 的 `composeProviders`、`createProviderStack`、`conditionalProvider`、`filterProviders`、`withProviderProps`）來整齊地分層管理多個 Provider：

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

Prism 內建基於 Zustand 的 store 工廠函式（整合 Immer + DevTools + 選用的 localStorage 持久化）。一般狀態請使用 `createPrismStore`，需要支援版本感知遷移的持久化狀態請使用 `createPersistedStore`：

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

對於需要遷移的持久化偏好設定，請透過 persist 選項傳入 `version` 與 `migrate` 回呼函式：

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

當您調升 `version` 時，來自較舊版本的持久化狀態會先經過 `migrate` 處理後才會被採用。（另請參閱 `@omnitron-dev/prism/state` 中的版本化設定輔助函式。）

## 無障礙性 {#accessibility}

`@omnitron-dev/prism/accessibility` 透過 `VisionModeProvider`、`useVisionMode`、`VISION_MODE_OPTIONS` 與 `getVisionModeStyles` 匯出視覺模擬功能。請參閱[無障礙性](./accessibility.md)以了解實際 API 介面與應用程式層級的驗證工作流程。

## Netron 整合 — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

專為透過 Netron 與 Titan 後端通訊的應用程式提供的預先接線驗證與 UI 繫結：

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

針對多後端設定：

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

`@omnitron-dev/prism/netron` 進入點亦重新匯出連線狀態與授權 UI 元件（`ConnectionAware`、`RequireConnection`、`BackendConnectionAware`、`RequireBackendConnection`、`MultiBackendConnectionAware`、`RequireAllBackends`、`RequireAnyBackend`、`BackendStatus`、`AuthProvider`、`AuthGuard`、`RoleGuard`、`PermissionGuard`、`GuestGuard`、`Show`、`Hide`）、客戶端權杖傳輸（`BearerClientTokenTransport`、`CookieClientTokenTransport`、`HybridClientTokenTransport`、`SessionTokenStorage`、`NoopTokenStorage`）、驗證錯誤中介軟體（`createAuthErrorMiddleware`、`createSimpleAuthErrorMiddleware`、`isAuthError`、`errorStatus`、`createCsrfMiddleware`）、`useNetronSensitiveQuery`（搭配 `SensitiveQueryOptions`），以及所有 `@omnitron-dev/netron-react` hooks — 完整 hook 參考請參閱 [netron/react](../netron/react.md)。

## CLI — `prism` 執行檔 {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

CLI 會使用來自 `templates/`（隨套件附帶）的範本，並搭配 `registry.json` 中的結構描述來取得可用元件的中繼資料。

## 最佳實踐 {#best-practices}

- **選擇最小層級。** 使用 [`<DashboardBlock>`](./blocks.md) 比從 12 個元件組合起來更快，但會受限於其 prop API。當您需要彈性時，請改用 [`<DashboardLayout>`](./layouts.md) 搭配元件。
- **每個應用程式只使用一個 `<PrismProvider>`。** 多個 provider 會產生相互衝突的主題 context 並重複建立 `CssBaseline` 規則。
- **使用已宣告的進入點。** 請參閱 [API 索引](../../reference/api-index.mdx)；未發佈任意的單一元件路徑。
- **使用以 Schema 驅動的表單。** [`<Field>` + `SchemaProvider`](./forms.md) 無需為每個欄位撰寫樣板程式碼，即可提供一致的使用者體驗。
- **使用 `<FormAlert>` 內嵌顯示表單錯誤**；將提示訊息（`<Snackbar>`）保留給短暫的背景事件使用。
- **對於任何需持久化的狀態，優先使用 `createPrismStore` / `createPersistedStore` 而非原生 Zustand** — 版本化設定輔助函式會處理遷移。

### 進階指南 {#further-guides}

- [狀態與持久化](./state.md) — store、hydration 與遷移。
- [HTTP 用戶端](./http.md) — REST 請求、取消與攔截器。
- [元件 CLI](./cli.md) — 複製並維護本機元件原始碼。
- [API 索引](../../reference/api-index.mdx) — 所有已宣告的公開匯出項目。

## 另請參閱 {#see-also}

- [元件目錄](./components.md) — 超過 50 個附帶 props 與範例的小工具
- [區塊](./blocks.md) — `<AuthBlock>`、`<DashboardBlock>`、`<DataGridBlock>`
- [版面配置](./layouts.md) — 三種應用程式外殼
- [主題](./theme.md) — 調色盤、字體排印與深色模式
- [表單](./forms.md) — 支援 Schema 的表單模式
- [Hooks 目錄](./hooks-catalog.md) — React hooks
- [netron-browser](../netron/browser.md) — RPC 用戶端
- [netron-react](../netron/react.md) — 用於 RPC 的 React hooks
- [前端概觀](../overview.md) — 三套件架構全貌
