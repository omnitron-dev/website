---
sidebar_position: 1
id: "zh-tw/frontend/prism/index"
slug: "/zh-tw/docs/frontend/prism"
title: "概覽"
description: "適用於正式環境 React 前端的設計系統 — MUI v9 + Prism。"
locale: "zh-tw"
canonicalId: "frontend/prism/index"
canonicalSha256: "ad2bc434071c592d"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> 是專為打造正式環境 React 前端而生的設計系統，提供預先組合、支援主題感知的元件與完整 UI 區塊 — 建構於 **MUI v9** + **React 19** 之上，整合 **react-hook-form + zod**，並針對 **Vite / Next / Remix** 開箱即用。

```bash
pnpm add @omnitron-dev/prism
```

若使用 React Server Components，請將 Provider 與互動式 Prism 元件置於用戶端邊界。發佈的 UI 進入點均宣告了 `"use client"`。未包含 `"use client"`（且無 React 或 MUI 執行時期相依性）的伺服器中立進入點包含 `@omnitron-dev/prism/http`、`@omnitron-dev/prism/update-monitor` 與 `@omnitron-dev/prism/utils/format-crypto`。

:::tip{title="React 19 + MUI v9 慣例"}
Prism 採用這兩個上游套件的最新模式：

- **不使用 `forwardRef`** — React 19 會直接透過 props 傳遞 `ref`，因此每個元件皆將 `ref` 視為一般 prop 接收。
- **`slotProps` API** — v9 用以取代舊版 `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` / `BackdropProps={...}` / `componentsProps={...}` 系列屬性的新介面。
- **搭配 `size={{ xs, sm, md }}` 的統一 `<Grid>`** — v1 的 `<Grid item xs={...}>` 簡寫已移除。
- **群組控制項的位置類別** — `ToggleButtonGroup` 與 `ButtonGroup` 會以 `firstButton` / `middleButton` / `lastButton` 標記子元件；主題覆寫會針對這些類別，而非已棄用的 `:not(:first-of-type)` 同層選擇器。

請參閱 [元件 → Refs (React 19)](./components.md#refs-react-19) 與 [元件 → MUI v9 slot props](./components.md#mui-v9-slot-props)，取得使用端遷移速查表。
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

請依需求選擇適合的層級：

- [**區塊**](./blocks.md) — 複製 `<DashboardBlock>`、填入插槽，即可快速交付畫面。
- [**版面配置**](./layouts.md) — 自行掌控路由，並使用 `<DashboardLayout>` 作為版面外殼。
- [**元件**](./components.md) — 透過 `<Card>` / `<Table>` / `<Drawer>` 自由組裝介面。
- [**主題**](./theme.md) — 調色盤、字體排版、陰影、介面密度與深色模式。
- [**表單**](./forms.md) — 透過 `<Field>` + `SchemaProvider` 建構支援結構描述感知的表單。
- [**Hooks 目錄**](./hooks-catalog.md) — 完整 55 個 React Hook。
- [**地圖**](./maps.md) — 自託管 MapLibre 地圖、標記、座標選取器與覆蓋圖層。

## 子路徑匯出 {#subpath-exports}

公開子路徑皆為明確的套件匯出項目，並附帶對應的 JavaScript 與 TypeScript 型別宣告檔。例如 `./components/card`、`./components/table`、`./components/tabs`、`./components/chart` 與 `./components/map` 皆可使用。單純存在原始碼目錄並不會建立公開匯入路徑；套件不提供萬用字元元件匯出。

從根目錄或 `./components` 進行具名匯入時，未使用的元件模組會被剔除。匯入 `Card` 並不會保留編輯器、地圖或圖表引擎。當這能讓路由的延遲載入邊界更清晰時，請選擇對應的公開子路徑。編輯器、地圖、研究文件與表情符號選擇器應隨使用它們的路由一併載入。

對於需要 CSS 的元件，請明確匯入文件記載的 `styles.css` 進入點；這些樣式具有副作用，會在正式環境最佳化後保留，而發佈的 `.d.ts` 型別宣告會移除內部副作用 CSS 匯入，並保留 Zustand 的 Immer store 型別擴充。行事曆語系註冊則會保留於其對應元件中。CI 會從真實的套件封裝壓縮檔建構使用端專案，並驗證未使用相依性的移除以及行事曆、地圖與樣式表相依性的保留。在工作區建構完成後執行 `pnpm check:packages`（或執行 `pnpm -F @omnitron-dev/prism run test:dist` 以直接檢查建構出的進入點、靜態匯入與位元組預算）。請另外測量最終應用程式的 chunk 大小：實際大小取決於選用的元件、peer 相依套件與路由邊界。


| 子路徑 | 匯出內容 |
| ------- | --------------- |
| `@omnitron-dev/prism` | 整個公開 API 的具名匯入；未使用的模組會被剔除 |
| `@omnitron-dev/prism/ui` | 精選 MUI v9 基礎元件（118 個匯出項目）、`PrismThemeProvider`、`useTheme`、`useMediaQuery`、`PrismIconProvider`、`selectPrismIcons`、`multilineChipSx`、`Scrollbar` 與 `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`、`createPrismThemeWithLocale()`、調色盤、字體排版、陰影、預設樣式、色彩工具函式與 `iconFocusRingProps` |
| `@omnitron-dev/prism/identity` | 共用 Omnitron 品牌主題覆寫（`omnitronTheme`）、權杖與 `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`、`selectPrismIcons`、`ThemeModeIcon`、`ThemePickerIcon`、`CameraIcon`、`createPrismIcon`、`DuotoneIcon` 與 45 個以上語意化圖示 |
| `@omnitron-dev/prism/core` | `<PrismProvider>`（接受 `muiLocale`）、`<ProviderStack>`、Provider 組合器（`composeProviders`、`createProviderStack`、`conditionalProvider`、`filterProviders`、`withProviderProps`）、ARIA 輔助工具（`SkipLink`、`srOnly`、`announceToScreenReader`、`useOverlayFocusReturn`） |
| `@omnitron-dev/prism/core/ltr` | 固定 LTR 的 `<PrismProvider>`、`<PrismThemeScript>`、`createPrismSsrThemeScope` 與 `usePrismContext`，不會打包 `stylis-plugin-rtl` |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`、`<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`、`<LayoutProvider>` |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`、`<DashboardBlock>`、`<DataGridBlock>`、`useDataGridBlockContext`、`EmptyConfig`、`DashboardBlockLabels` |
| `@omnitron-dev/prism/components` | 元件目錄的具名匯入（另包含 `/components/*` 底下的 38 個個別元件子路徑 — 請參閱 [元件目錄](./components.md#opt-in-component-imports) — 以及針對 `content-renderer`、`knowledge-graph`、`map`、`research`、`research-editor` 的 5 個具副作用 `styles.css` 子路徑） |
| `@omnitron-dev/prism/components/field/upload` | `FieldUpload`、`FieldUploadBox`、`FieldUploadAvatar`，不包含日期／時間選擇器或編輯器套件 |
| `@omnitron-dev/prism/components/image` | `Image`、`ImageAction`、`ImageWithDefault` |
| `@omnitron-dev/prism/components/card` | `Card`、`CardSection`、`StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`、`useTable`、`CursorPagination`、`ComparisonScale`、`TableViewport` |
| `@omnitron-dev/prism/components/map` | MapLibre 地圖（掛載時搭配 PMTiles 延遲載入）、標記、圖層（`MapSource`、`MapLayer`、`MapPopup`、`useMap`）與地點搜尋 |
| `@omnitron-dev/prism/components/editor` | 具備語法醒目提示程式碼區塊的 `<Editor>`，獨立為專屬 chunk |
| `@omnitron-dev/prism/components/editor/plain` | 具備純文字可編輯程式碼區塊的 `<Editor>` — 省略 lowlight 語法與語言選擇器 |
| `@omnitron-dev/prism/components/tiptap-renderer` | 唯讀 `<TipTapRenderer>` 與 `registerTipTapNode`，無編輯器相依性 |
| `@omnitron-dev/prism/components/markdown-view` | `<MarkdownView>` 經過淨化處理的 Markdown + HTML 轉譯器，不含語法醒目提示語法庫 |
| `@omnitron-dev/prism/components/emoji` | `<Emoji>` 字形轉譯器，不含表情符號選擇器搜尋目錄 |
| `@omnitron-dev/prism/components/emoji-picker` | 僅包含 `<EmojiPicker>` — 資料集大小約 80 kB gz |
| `@omnitron-dev/prism/components/admin-filters/admin-data-table` | `<AdminDataTable>`，不含完整篩選工具列或圖示彙整匯出 |
| `@omnitron-dev/prism/components/admin-filters/status-chip` | `<StatusChip>` 獨立狀態標籤 |
| `@omnitron-dev/prism/update-monitor` | 伺服器中立的 `createUpdateMonitor`（無 `"use client"`、無 React 或 MUI 相依性） |
| `@omnitron-dev/prism/utils/format-crypto` | 伺服器中立的小數與代幣數量格式化工具（`formatCoinAmount`、`formatDecimalString`、`toScaledInteger`、`fromScaledInteger` 等） |
| `@omnitron-dev/prism/forms` | 支援結構描述感知的表單輔助函式（`schemaUtils`、`testSchema`） |
| `@omnitron-dev/prism/hooks` | 全部 55 個 React Hook |
| `@omnitron-dev/prism/state` | 基於 Zustand 的 Store 工廠函式（`createPrismStore`、`createPersistedStore`、`createSelectors`） |
| `@omnitron-dev/prism/accessibility` | 視覺模擬 Provider 與控制項 |
| `@omnitron-dev/prism/netron` | 統一的 Netron RPC、有界讀取型別（`QueryCapacityError`、`QueryLimits`）、`useNetronSensitiveQuery` / `SensitiveQueryOptions`、驗證守衛、連線狀態 UI（`ConnectionAware`、`RequireConnection`、`BackendStatus`、`Show`、`Hide`、`AuthGuard`、`RoleGuard`、`PermissionGuard`）、權杖傳輸機制與 Hook |
| `@omnitron-dev/prism/http` | 伺服器中立的 HTTP 擷取輔助函式（`createHttpClient`、`HttpClient`） |
| `@omnitron-dev/prism/cli` | CLI 輔助函式（供 `prism` 可執行檔使用） |

每個子路徑皆支援 Tree-shaking — 請匯入符合您打包工具需求的最小範圍。

## 最簡接線配置 {#minimum-wiring}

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

`<PrismProvider>` 會自行建構主題 — 您不需要呼叫 `createPrismTheme()` 再將其傳入，也沒有 `theme` prop 可供傳遞。它會讀取設定 Store（已持久化，因此使用者的個人選擇在重新載入後仍會保留），針對未設定的項目回退至 `defaultSettings`，依據作業系統偏好解析 `mode: 'system'`，並以該結果呼叫 `createPrismTheme()`。Omnitron Console 即是透過此設定介面提供 `mode`、`preset` 與 `direction`。

`defaultSettings` 接受 `mode`、`preset`、`direction`、`primaryColor`、`contrast`、`fontSize`、`fontFamily` 與 `navLayout`。若需進行 MUI 層級的覆寫逃生口，請使用 `themeOverrides`，該設定會合併至產生的主題中；`config` 則承載非主題相關組態。匯出 `createPrismTheme()` 的目的是為了在 Provider 之外建構主題（例如獨立的 MUI 樹狀結構或快照測試），而非將主題回傳給 Provider。

除了主題之外，此 Provider 還會設定 Emotion 的 `CacheProvider`、MUI 的 `ThemeProvider`、`PrismContext`、dayjs `LocalizationProvider`（`dateAdapterLocale`、`dateLocaleText`）、視覺濾鏡全域樣式以及 `CssBaseline`。它**不會**掛載 `<SnackbarProvider>` 或 `<PrismIconProvider>` — 當呼叫 `useSnackbar()` 時請明確掛載 `<SnackbarProvider>`，而當需要覆寫語意化圖示家族時請明確掛載 `<PrismIconProvider>`。

對於較複雜的應用程式，請使用 `<ProviderStack>`（或來自 `@omnitron-dev/prism/core` 的 `composeProviders`、`createProviderStack`、`conditionalProvider`、`filterProviders`、`withProviderProps`）來乾淨地堆疊多個 Provider：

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

Prism 內建基於 Zustand 的 Store 工廠函式（整合 Immer + DevTools + 可選的 localStorage 持久化）。一般狀態請使用 `createPrismStore`，需要支援版本感知遷移的持久化狀態請使用 `createPersistedStore`：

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

對於需要遷移機制的持久化偏好設定，請透過 persist 選項傳入 `version` 與 `migrate` 回呼函式：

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

當您調升 `version` 時，來自舊版本的持久化狀態在被採用前會先經過 `migrate` 處理。（另請參閱 `@omnitron-dev/prism/state` 中的版本化設定輔助函式。）

## 無障礙功能 {#accessibility}

`@omnitron-dev/prism/accessibility` 透過 `VisionModeProvider`、`useVisionMode`、`VISION_MODE_OPTIONS` 與 `getVisionModeStyles` 匯出視覺模擬功能。實際介面與應用程式層級的驗證工作流程請參閱 [無障礙功能](./accessibility.md)。

## Netron 整合 — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

為透過 Netron 與 Titan 後端通訊的應用程式提供預先接線的驗證與 UI 繫結：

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

針對多後端配置：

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

`@omnitron-dev/prism/netron` 進入點同時重新匯出連線狀態與授權 UI 元件（`ConnectionAware`、`RequireConnection`、`BackendConnectionAware`、`RequireBackendConnection`、`MultiBackendConnectionAware`、`RequireAllBackends`、`RequireAnyBackend`、`BackendStatus`、`AuthProvider`、`AuthGuard`、`RoleGuard`、`PermissionGuard`、`GuestGuard`、`Show`、`Hide`）、用戶端權杖傳輸層（`BearerClientTokenTransport`、`CookieClientTokenTransport`、`HybridClientTokenTransport`、`SessionTokenStorage`、`NoopTokenStorage`）、驗證錯誤中介軟體（`createAuthErrorMiddleware`、`createSimpleAuthErrorMiddleware`、`isAuthError`、`errorStatus`、`createCsrfMiddleware`）、`useNetronSensitiveQuery`（含 `SensitiveQueryOptions`），以及所有 `@omnitron-dev/netron-react` Hook — 完整 Hook 參考請參閱 [netron/react](../netron/react.md)。

## CLI — `prism` 執行檔 {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

此 CLI 使用來自 `templates/`（隨套件附帶）的範本，以及 `registry.json` 中的架構來取得可用元件的中繼資料。

## 最佳實踐 {#best-practices}

- **選擇最小的層級。** 使用 [`<DashboardBlock>`](./blocks.md) 比從 12 個元件組合起來更快速，但會受限於其 prop API。需要彈性時，可降階使用 [`<DashboardLayout>`](./layouts.md) 搭配元件。
- **每個應用程式僅使用一個 `<PrismProvider>`。** 多個 Provider 會產生衝突的主題上下文（context）並重複 `CssBaseline` 規則。
- **使用已宣告的進入點。** 請查閱 [API 索引](../../reference/api-index.mdx)；未發佈任意的個別元件路徑。
- **使用架構驅動的表單。** [`<Field>` + `SchemaProvider`](./forms.md) 能以零逐欄樣板程式碼產生一致的使用者體驗。
- **使用 `<FormAlert>` 行內呈現表單錯誤**；將吐司通知（`<Snackbar>`）保留給暫時性的背景事件。
- **對任何需要持久化的狀態，優先使用 `createPrismStore` / `createPersistedStore` 而非原始 Zustand** — 版本化設定輔助函式會負責處理遷移。

### 進階指南 {#further-guides}

- [狀態與持久化](./state.md) — Store、水合（hydration）與遷移。
- [HTTP 用戶端](./http.md) — REST 請求、取消機制與攔截器。
- [元件 CLI](./cli.md) — 複製並維護本機元件原始碼。
- [API 索引](../../reference/api-index.mdx) — 所有已宣告的公開匯出項目。

## 延伸閱讀 {#see-also}

- [元件目錄](./components.md) — 50 多個小工具及其屬性與範例
- [區塊](./blocks.md) — `<AuthBlock>`、`<DashboardBlock>`、`<DataGridBlock>`
- [版面配置](./layouts.md) — 三種應用程式外殼
- [主題](./theme.md) — 調色盤、排版樣式、深色模式
- [表單](./forms.md) — 具備架構感知能力的表單模式
- [Hooks 目錄](./hooks-catalog.md) — React Hook
- [netron-browser](../netron/browser.md) — RPC 用戶端
- [netron-react](../netron/react.md) — 用於 RPC 的 React Hook
- [前端概觀](../overview.md) — 三大套件全貌
