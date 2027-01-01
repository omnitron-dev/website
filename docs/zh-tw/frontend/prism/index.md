---
sidebar_position: 1
id: "zh-tw/frontend/prism/index"
slug: "/zh-tw/docs/frontend/prism"
title: "概覽"
description: "用於正式環境 React 前端的設計系統 — MUI v9 + Prism。"
locale: "zh-tw"
canonicalId: "frontend/prism/index"
canonicalSha256: "beaba08a677f4527"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> 是設計系統，提供預先組合、具備佈景主題感知能力的元件與完整 UI 區塊，用於建置正式環境的 React 前端應用程式 — 基於 **MUI v9** + **React 19** 建構，整合 **react-hook-form + zod**，開箱即可支援 **Vite / Next / Remix**。

```bash
pnpm add @omnitron-dev/prism
```

針對 React Server Components，請將 Provider 與互動式 Prism 元件置於用戶端邊界（client boundary）。已發佈的 UI 進入點均宣告了 `"use client"`。不含 `"use client"`（且無 React 或 MUI 執行時期相依性）的伺服器中立進入點包含 `@omnitron-dev/prism/http`、`@omnitron-dev/prism/update-monitor` 與 `@omnitron-dev/prism/utils/format-crypto`。

:::tip{title="React 19 + MUI v9 慣用模式"}
Prism 採用了兩者上游的最新模式：

- **不再使用 `forwardRef`** — React 19 會直接透過 props 傳遞 `ref`，因此每個元件都將 `ref` 作為一般 prop 接收。
- **`slotProps` API** — v9 用來取代舊版 `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` / `BackdropProps={...}` / `componentsProps={...}` 系列屬性的新介面。
- **統一採用搭配 `size={{ xs, sm, md }}` 的 `<Grid>`** — v1 的 `<Grid item xs={...}>` 簡寫已被移除。
- **群組控制項的位置類別** — `ToggleButtonGroup` 與 `ButtonGroup` 會以 `firstButton` / `middleButton` / `lastButton` 標記子元素；佈景主題覆寫會直接針對這些類別，而非已棄用的 `:not(:first-of-type)` 相鄰選擇器。

如需使用端遷移速查表，請參閱[元件 → Refs (React 19)](./components.md#refs-react-19)與[元件 → MUI v9 slot props](./components.md#mui-v9-slot-props)。
:::

## 三層 API {#three-layers-of-api}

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

請依據需求選擇適合的層級：

- [**區塊**](./blocks.md) — 複製 `<DashboardBlock>`、填入插槽，即可交付頁面。
- [**版面配置**](./layouts.md) — 自主掌控路由；使用 `<DashboardLayout>` 作為外殼。
- [**元件**](./components.md) — 透過 `<Card>` / `<Table>` / `<Drawer>` 進行組裝。
- [**佈景主題**](./theme.md) — 調色盤、字體排版、陰影、密度與深色模式。
- [**表單**](./forms.md) — 透過 `<Field>` + `SchemaProvider` 建置具 Schema 感知能力的表單。
- [**Hooks 目錄**](./hooks-catalog.md) — 全部 55 個 React Hooks。
- [**地圖**](./maps.md) — 自託管 MapLibre 地圖、標記、座標點選取器與覆蓋範圍圖層。

## 子路徑匯出 {#subpath-exports}

公開子路徑是明確的套件匯出項目，並附帶對應的 JavaScript 與 TypeScript 宣告檔。例如 `./components/card`、`./components/table`、`./components/tabs`、`./components/chart` 與 `./components/map` 皆可使用。單純存在原始碼目錄並不會建立公開匯入路徑；套件不提供萬用字元元件匯出。

從根目錄或 `./components` 進行具名匯入（named import）時，未使用的元件模組會被捨棄。匯入 `Card` 不會保留編輯器、地圖或圖表引擎。當這能讓路由的延遲載入邊界更加明確時，請選用公開子路徑。編輯器、地圖、研究文件與表情符號選取器應隨使用它們的路由一同載入。

針對需要 CSS 的元件，請明確匯入文件記載的 `styles.css` 進入點；這些樣式具有副作用，並會在正式環境最佳化過程中保留，而發佈的 `.d.ts` 宣告檔則會移除內部具副作用的 CSS 匯入，並保留 Zustand 的 Immer store 型別擴充。行事曆語系註冊會保留在該元件本身。CI 會從真實套件封存檔建置使用端，並同時驗證未使用相依性的移除以及行事曆、地圖與樣式表相依性的保留。在工作區建置完成後，請執行 `pnpm check:packages`（或執行 `pnpm -F @omnitron-dev/prism run test:dist` 以直接檢視建置後的進入點、靜態匯入與位元組預算）。最終應用程式區塊（chunk）大小需另行量測：實際大小取決於選用的元件、peer 相依套件與路由邊界。


| 子路徑 | 匯出內容 |
| ------- | --------------- |
| `@omnitron-dev/prism` | 跨公開 API 的具名匯入；未使用的模組會被捨棄 |
| `@omnitron-dev/prism/ui` | 精選 MUI v9 基礎元件（118 個匯出）、`PrismThemeProvider`、`useTheme`、`useMediaQuery`、`PrismIconProvider`、`selectPrismIcons`、`multilineChipSx`、`Scrollbar`，以及 `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`、`createPrismThemeWithLocale()`、調色盤、字體排版、陰影、預設集、色彩公用函式與 `iconFocusRingProps` |
| `@omnitron-dev/prism/identity` | 共用 Omnitron 品牌佈景主題覆寫（`omnitronTheme`）、tokens 以及 `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`、`selectPrismIcons`、`ThemeModeIcon`、`ThemePickerIcon`、`CameraIcon`、`createPrismIcon`、`DuotoneIcon` 及超過 45 個語意圖示 |
| `@omnitron-dev/prism/core` | `<PrismProvider>`（接受 `muiLocale`）、`<ProviderStack>`、Provider 組合函式（`composeProviders`、`createProviderStack`、`conditionalProvider`、`filterProviders`、`withProviderProps`）、ARIA 輔助工具（`SkipLink`、`srOnly`、`announceToScreenReader`、`useOverlayFocusReturn`） |
| `@omnitron-dev/prism/core/ltr` | 固定 LTR 的 `<PrismProvider>`、`<PrismThemeScript>`、`createPrismSsrThemeScope` 與 `usePrismContext`，不會打包 `stylis-plugin-rtl` |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`、`<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`、`<LayoutProvider>` |
| `@omnitron-dev/prism/auth` | 獨立驗證檢視元件（`AuthView`、`LoginView`、`RegisterView`、`ForgotPasswordView`、`ResetPasswordView`） |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`、`<DashboardBlock>`、`<DataGridBlock>`、`useDataGridBlockContext`、`EmptyConfig`、`DashboardBlockLabels` |
| `@omnitron-dev/prism/components` | 來自元件目錄的具名匯入（外加 `/components/*` 底下的 38 個個別元件子路徑 — 參閱[元件目錄](./components.md#opt-in-component-imports) — 以及針對 `content-renderer`、`knowledge-graph`、`map`、`research`、`research-editor` 的 5 個具副作用 `styles.css` 子路徑） |
| `@omnitron-dev/prism/components/field/upload` | `FieldUpload`、`FieldUploadBox`、`FieldUploadAvatar`，不含日期/時間選取器或編輯器套件 |
| `@omnitron-dev/prism/components/image` | `Image`、`ImageAction`、`ImageWithDefault` |
| `@omnitron-dev/prism/components/card` | `Card`、`CardSection`、`StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`、`useTable`、`CursorPagination`、`ComparisonScale`、`TableViewport` |
| `@omnitron-dev/prism/components/map` | MapLibre 地圖（於掛載時搭配 PMTiles 延遲載入）、標記、圖層（`MapSource`、`MapLayer`、`MapPopup`、`useMap`）與地點搜尋 |
| `@omnitron-dev/prism/components/editor` | 具備語法醒目提示程式碼區塊的 `<Editor>`，作為獨立 chunk |
| `@omnitron-dev/prism/components/editor/plain` | 具備純文字可編輯程式碼區塊的 `<Editor>` — 省略 lowlight 語法與語言選取器 |
| `@omnitron-dev/prism/components/tiptap-renderer` | 唯讀的 `<TipTapRenderer>` 與 `registerTipTapNode`，不含編輯器相依套件 |
| `@omnitron-dev/prism/components/markdown-view` | 經過淨化處理的 `<MarkdownView>` Markdown + HTML 轉譯器，不含語法醒目提示文法 |
| `@omnitron-dev/prism/components/emoji` | `<Emoji>` 字形轉譯器，不含表情符號選取器搜尋目錄 |
| `@omnitron-dev/prism/components/emoji-picker` | 僅包含 `<EmojiPicker>` — 資料集約 80 kB（gzip 後） |
| `@omnitron-dev/prism/components/admin-filters/admin-data-table` | `<AdminDataTable>`，不含完整篩選工具列或圖示彙整模組 |
| `@omnitron-dev/prism/components/admin-filters/status-chip` | `<StatusChip>` 獨立狀態標籤元件 |
| `@omnitron-dev/prism/update-monitor` | 伺服器中立的 `createUpdateMonitor`（不含 `"use client"`、無 React 或 MUI） |
| `@omnitron-dev/prism/utils/format-crypto` | 伺服器中立的小數與代幣金額格式化公用函式（`formatCoinAmount`、`formatDecimalString`、`toScaledInteger`、`fromScaledInteger` 等） |
| `@omnitron-dev/prism/forms` | 具 Schema 感知能力的表單輔助函式（`schemaUtils`、`testSchema`） |
| `@omnitron-dev/prism/hooks` | 全部 55 個 React Hooks |
| `@omnitron-dev/prism/state` | 基於 Zustand 的 store 工廠函式（`createPrismStore`、`createPersistedStore`、`createSelectors`） |
| `@omnitron-dev/prism/accessibility` | 視覺模擬 Provider 與控制項 |
| `@omnitron-dev/prism/netron` | 統一的 Netron RPC、有限讀取型別（`QueryCapacityError`、`QueryLimits`）、`useNetronSensitiveQuery` / `SensitiveQueryOptions`、驗證守衛、連線 UI（`ConnectionAware`、`RequireConnection`、`BackendStatus`、`Show`、`Hide`、`AuthGuard`、`RoleGuard`、`PermissionGuard`）、權杖傳輸與 Hooks |
| `@omnitron-dev/prism/http` | 伺服器中立的 HTTP 擷取輔助函式（`createHttpClient`、`http`；外加 `HttpClient` 型別） |
| `@omnitron-dev/prism/cli` | CLI 輔助工具（供 `prism` 執行檔使用） |

Tree-shaking 適用於每個子路徑 — 僅匯入您的打包工具所需的最小範圍即可。

## 最小化接線 {#minimum-wiring}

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

`<PrismProvider>` 會自行建構佈景主題 — 您不需要自行呼叫 `createPrismTheme()` 再將結果傳入，也沒有可傳入的 `theme` prop。它會讀取設定 store（具有持久化機制，因此使用者自己的選擇在重新載入後仍會保留），對於未設定的項目則退回使用 `defaultSettings`，將 `mode: 'system'` 解析為作業系統偏好設定，並使用該結果呼叫 `createPrismTheme()`。Omnitron 主控台即透過此設定介面提供 `mode`、`preset` 與 `direction`。

`defaultSettings` 接受 `mode`、`preset`、`direction`、`primaryColor`、`contrast`、`fontSize`、`fontFamily` 與 `navLayout`。若需進行 MUI 層級的額外調整，請使用 `themeOverrides`，它會合併至產生的佈景主題中；`config` 則用於承載非佈景主題的組態設定。`createPrismTheme()` 匯出的目的是為了在 Provider 外部建構佈景主題（例如獨立的 MUI 樹、快照測試），而非用來回傳給 Provider。

除了佈景主題之外，此 Provider 還會設定 Emotion 的 `CacheProvider`、MUI 的 `ThemeProvider`、`PrismContext`、dayjs 的 `LocalizationProvider`（`dateAdapterLocale`、`dateLocaleText`）、視覺濾鏡全域樣式以及 `CssBaseline`。它**不會**掛載 `<SnackbarProvider>` 或 `<PrismIconProvider>` — 呼叫 `useSnackbar()` 時請明確掛載 `<SnackbarProvider>`，而覆寫語意圖示家族時請明確掛載 `<PrismIconProvider>`。

對於更複雜的應用程式，請使用 `<ProviderStack>`（或來自 `@omnitron-dev/prism/core` 的 `composeProviders`、`createProviderStack`、`conditionalProvider`、`filterProviders`、`withProviderProps`）來整齊地分層組合多個 Provider：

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

## 狀態管理 — `createPrismStore` / `createPersistedStore` {#state-management--createprismstore--createpersistedstore}

Prism 內建基於 Zustand 的 store 工廠函式（整合 Immer + DevTools + 選用的 localStorage 持久化）。一般狀態請使用 `createPrismStore`，需要支援版本感知遷移的持久化狀態則請使用 `createPersistedStore`：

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

針對需要遷移的持久化偏好設定，請透過 persist 選項傳入 `version` 與 `migrate` 回呼函式：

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

當您調升 `version` 時，來自舊版本的持久化狀態在採用前會先經過 `migrate` 處理。（另請參閱 `@omnitron-dev/prism/state` 中的版本化設定輔助函式。）

## 無障礙支援 {#accessibility}

`@omnitron-dev/prism/accessibility` 透過 `VisionModeProvider`、`useVisionMode`、`VISION_MODE_OPTIONS` 與 `getVisionModeStyles` 匯出視覺模擬功能。請參閱[無障礙支援](./accessibility.md)以了解實際 API 介面與應用程式層級的驗證工作流程。

## Netron 整合 — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

為透過 Netron 與 Titan 後端通訊的應用程式提供預先配置的驗證與 UI 繫結：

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

`@omnitron-dev/prism/netron` 進入點同時重新匯出連線狀態與授權 UI 元件（`ConnectionAware`、`RequireConnection`、`BackendConnectionAware`、`RequireBackendConnection`、`MultiBackendConnectionAware`、`RequireAllBackends`、`RequireAnyBackend`、`BackendStatus`、`AuthProvider`、`AuthGuard`、`RoleGuard`、`PermissionGuard`、`GuestGuard`、`Show`、`Hide`）、用戶端權杖傳輸器（`BearerClientTokenTransport`、`CookieClientTokenTransport`、`HybridClientTokenTransport`、`SessionTokenStorage`、`NoopTokenStorage`）、驗證錯誤中介軟體（`createAuthErrorMiddleware`、`createSimpleAuthErrorMiddleware`、`isAuthError`、`errorStatus`、`createCsrfMiddleware`），以及 `useNetron*` React Hook（`useNetronQuery`、搭配 `SensitiveQueryOptions` 的 `useNetronSensitiveQuery`、`useNetronInfiniteQuery`、`useNetronMutation`、`useNetronSubscription`、`useNetronService`、`createNetronServiceHook` —— 請直接從 `@omnitron-dev/netron-react` 或 `@omnitron-dev/netron-browser` 匯入 `useQueries`、`LocalTokenStorage` 與 `MemoryTokenStorage`）。完整 Hook 參考請參閱 [netron/react](../netron/react.md)。

## CLI — `prism` 執行檔 {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

此 CLI 使用 `templates/` 中的範本（隨套件一併提供），並搭配 `registry.json` 中的結構描述來取得可用的元件中繼資料。

## 最佳實踐 {#best-practices}

- **選擇最小層級。** 使用 [`<DashboardBlock>`](./blocks.md) 比用 12 個元件組合更快，但會受限於其 prop API。當您需要彈性時，請改用 [`<DashboardLayout>`](./layouts.md) 搭配各元件。
- **每個應用程式僅使用一個 `<PrismProvider>`。** 多個提供者會產生衝突的主題上下文與重複的 `CssBaseline` 規則。
- **使用已宣告的進入點。** 請查閱 [API 索引](../../reference/api-index.mdx)；任意的單一元件路徑並未公開發布。
- **使用結構描述驅動的表單。** [`<Field>` + `SchemaProvider`](./forms.md) 能以零逐欄位樣板程式碼打造一致的使用者體驗。
- **使用 `<FormAlert>` 就地顯示表單錯誤**；將吐司通知（`<Snackbar>`）保留給暫時性的背景事件。
- **對任何需要持久化的狀態，優先選用 `createPrismStore` / `createPersistedStore` 而非原生 Zustand** —— 版本化設定輔助函式會為您處理遷移作業。

### 進階指南 {#further-guides}

- [狀態與持久化](./state.md) —— 存放區、水合與遷移。
- [HTTP 用戶端](./http.md) —— REST 請求、取消與攔截器。
- [元件 CLI](./cli.md) —— 複製與維護本機元件原始碼。
- [API 索引](../../reference/api-index.mdx) —— 所有已宣告的公開匯出項目。

## 延伸閱讀 {#see-also}

- [元件目錄](./components.md) —— 超過 50 個小工具，附帶 props 與範例
- [區塊](./blocks.md) —— `<AuthBlock>`、`<DashboardBlock>`、`<DataGridBlock>`
- [版面配置](./layouts.md) —— 三種應用程式外殼
- [主題](./theme.md) —— 調色盤、字體排版、深色模式
- [表單](./forms.md) —— 具結構描述感知能力的表單模式
- [Hook 目錄](./hooks-catalog.md) —— React Hook
- [netron-browser](../netron/browser.md) —— RPC 用戶端
- [netron-react](../netron/react.md) —— 適用於 RPC 的 React Hook
- [前端概觀](../overview.md) —— 三套件架構全貌
