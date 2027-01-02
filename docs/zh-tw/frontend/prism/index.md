---
sidebar_position: 1
id: "zh-tw/frontend/prism/index"
slug: "/zh-tw/docs/frontend/prism"
title: "總覽"
description: "適用於正式環境 React 前端的設計系統 — MUI v9 + Prism。"
locale: "zh-tw"
canonicalId: "frontend/prism/index"
canonicalSha256: "86229af82884b8ea"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> 是專為打造正式環境 React 前端而設的設計系統，提供預先組合、支援佈景主題感知的元件與完整的 UI 區塊 —— 基於 **MUI v9** + **React 19** 建構，整合 **react-hook-form + zod**，並可開箱即用地支援 **Vite / Next / Remix**。

```bash
pnpm add @omnitron-dev/prism
```

在 React Server Components 中，請將 Provider 與互動式 Prism 元件置於用戶端邊界（client boundary）。已發佈的 UI 進入點皆有宣告 `"use client"`。未包含 `"use client"`（且不依賴 React 或 MUI 執行時期）的伺服器中立進入點包括 `@omnitron-dev/prism/http`、`@omnitron-dev/prism/update-monitor` 與 `@omnitron-dev/prism/utils/format-crypto`。

:::tip{title="React 19 + MUI v9 慣用模式"}
Prism 採用了這兩個上游套件的最新模式：

- **不使用 `forwardRef`** —— React 19 直接透過 props 傳遞 `ref`，因此每個元件都將 `ref` 作為一般 prop 接收。
- **`slotProps` API** —— v9 中用來取代舊版 `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` / `BackdropProps={...}` / `componentsProps={...}` 系列屬性的新介面。
- **整合版 `<Grid>` 搭配 `size={{ xs, sm, md }}`** —— v1 的 `<Grid item xs={...}>` 簡寫語法已被移除。
- **群組控制項的位置類別** —— `ToggleButtonGroup` 與 `ButtonGroup` 會以 `firstButton` / `middleButton` / `lastButton` 標記子元件；佈景主題覆寫會改為鎖定這些類別，而不再使用已棄用的 `:not(:first-of-type)` 同層選擇器。

請參閱[元件 → Refs (React 19)](./components.md#refs-react-19)與[元件 → MUI v9 slot props](./components.md#mui-v9-slot-props)，取得使用端的遷移速查表。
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

依您的需求選擇對應的層級：

- [**區塊（Blocks）**](./blocks.md) — 複製一個 `<DashboardBlock>`，填入插槽（slot），即可交付整個畫面。
- [**版面配置（Layouts）**](./layouts.md) — 自行掌握路由；使用 `<DashboardLayout>` 作為外框（shell）。
- [**元件（Components）**](./components.md) — 使用 `<Card>` / `<Table>` / `<Drawer>` 進行組裝。
- [**佈景主題（Theme）**](./theme.md) — 調色盤、排版字體、陰影、密度與深色模式。
- [**表單（Forms）**](./forms.md) — 結合 `<Field>` + `SchemaProvider` 的結構感知（schema-aware）表單。
- [**Hooks 目錄**](./hooks-catalog.md) — 完整收錄 55 個 React hooks。
- [**地圖（Maps）**](./maps.md) — 自託管 MapLibre 地圖、標記、選點器與涵蓋範圍圖層。

## 子路徑匯出 {#subpath-exports}

公開子路徑為套件明確定義的匯出項目，並附帶對應的 JavaScript 與 TypeScript 型別宣告檔。例如 `./components/card`、`./components/table`、`./components/tabs`、`./components/chart` 與 `./components/map` 皆可直接使用。僅有原始碼目錄本身並不會建立公開匯入路徑；本套件亦不提供萬用字元（wildcard）元件匯出。

從根路徑或 `./components` 進行具名匯入（named imports）時，未使用的元件模組會被自動剔除。匯入 `Card` 並不會把編輯器、地圖或圖表引擎一併打包進去。當明確的子路徑能讓路由的延遲載入邊界更清晰時，建議直接選用對應的公開子路徑。編輯器、地圖、研究文件與表情符號選擇器等較大型模組，應隨實際使用它們的路由一併載入。

對於需要 CSS 的元件，請明確匯入文件中記載的 `styles.css` 進入點；這些樣式表保留副作用（side-effectful）設定，能在正式環境最佳化過程中完整保留，而發佈的 `.d.ts` 宣告檔則會移除內部的副作用 CSS 匯入，並保留 Zustand 的 Immer store 型別擴充。行事曆語系註冊會隨其元件一併處理。CI 會從真實的套件封裝檔建置使用端專案，同時驗證未使用的相依套件是否已移除，以及行事曆、地圖與樣式表相依項目是否正確保留。在完成工作區建置後，可執行 `pnpm check:packages`（或執行 `pnpm -F @omnitron-dev/prism run test:dist` 以直接檢查建置後的進入點、靜態匯入與位元組預算）。最終應用程式區塊（chunk）大小仍須個別量測，實際體積取決於選用的元件、peer 相依套件與路由邊界。


| 子路徑 | 匯出內容 |
| ------ | -------- |
| `@omnitron-dev/prism` | 涵蓋完整公開 API 的具名匯入；未使用的模組會被自動剔除 |
| `@omnitron-dev/prism/ui` | 精選 MUI v9 基礎元件（118 個匯出項目，含具備焦點重設機制的 `Select` 與 `TextField` 包裝元件）、`PrismThemeProvider`、`useTheme`、`useMediaQuery`、`PrismIconProvider`、`selectPrismIcons`、`multilineChipSx`、`Scrollbar`，以及 `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`、`createPrismThemeWithLocale()`、調色盤、排版字體、陰影、預設樣式（presets）、色彩工具函式、`iconFocusRingProps` |
| `@omnitron-dev/prism/identity` | 共用的 Omnitron 品牌佈景主題覆寫（`omnitronTheme`）、設計權杖（tokens）以及 `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`、`selectPrismIcons`、`ThemeModeIcon`、`ThemePickerIcon`、`CameraIcon`、`createPrismIcon`、`DuotoneIcon` 以及 45 個以上語意化圖示 |
| `@omnitron-dev/prism/core` | `<PrismProvider>`（支援 `muiLocale`）、`<ProviderStack>`、Provider 組合工具（`composeProviders`、`createProviderStack`、`conditionalProvider`、`filterProviders`、`withProviderProps`）、ARIA 輔助工具（`SkipLink`、`srOnly`、`announceToScreenReader`、`useOverlayFocusReturn`） |
| `@omnitron-dev/prism/core/ltr` | 固定由左至右（Fixed-LTR）的 `<PrismProvider>`、`<PrismThemeScript>`、`createPrismSsrThemeScope` 與 `usePrismContext`，不會打包 `stylis-plugin-rtl` |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`、`<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`、`<LayoutProvider>` |
| `@omnitron-dev/prism/auth` | 與路由無關的路由守衛與權限輔助函式（`AuthGuard`、`GuestGuard`、`RoleBasedGuard`、`hasRole`、`hasPermission`、`createConditionalRender`） |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`、`<DashboardBlock>`、`<DataGridBlock>`、`useDataGridBlockContext`、`EmptyConfig`、`DashboardBlockLabels` |
| `@omnitron-dev/prism/components` | 元件目錄的具名匯入（外加 `/components/*` 底下的 38 個獨立元件子路徑 — 請參閱[元件目錄](./components.md#opt-in-component-imports) — 以及分別對應 `content-renderer`、`knowledge-graph`、`map`、`research`、`research-editor` 的 5 個具備副作用的 `styles.css` 子路徑） |
| `@omnitron-dev/prism/components/field/upload` | `FieldUpload`、`FieldUploadBox`、`FieldUploadAvatar`，不包含日期/時間選擇器或編輯器套件 |
| `@omnitron-dev/prism/components/image` | `Image`、`ImageAction`、`ImageWithDefault` |
| `@omnitron-dev/prism/components/card` | `Card`、`CardSection`、`StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`、`useTable`、`CursorPagination`、`ComparisonScale`、`TableViewport` |
| `@omnitron-dev/prism/components/map` | MapLibre 地圖（掛載時搭配 PMTiles 延遲載入）、標記、圖層（`MapSource`、`MapLayer`、`MapPopup`、`useMap`）以及地點搜尋 |
| `@omnitron-dev/prism/components/editor` | 具備語法突顯程式碼區塊的 `<Editor>`，獨立拆分為單獨的 chunk |
| `@omnitron-dev/prism/components/editor/plain` | 僅提供純文字可編輯程式碼區塊的 `<Editor>` —— 省略 lowlight 語法定義與語言選擇器 |
| `@omnitron-dev/prism/components/tiptap-renderer` | 唯讀的 `<TipTapRenderer>` 與 `registerTipTapNode`，不含編輯器相依套件 |
| `@omnitron-dev/prism/components/markdown-view` | 經過消毒處理（sanitized）的 `<MarkdownView>` Markdown + HTML 轉譯器，不含語法突顯定義 |
| `@omnitron-dev/prism/components/emoji` | `<Emoji>` 字形轉譯器，不含表情符號選擇器搜尋目錄 |
| `@omnitron-dev/prism/components/emoji-picker` | 獨立的 `<EmojiPicker>` —— 資料集大小約 80 kB gz |
| `@omnitron-dev/prism/components/admin-filters/admin-data-table` | 精簡版 `<AdminDataTable>` 進入點（`< 26 KB`，排除 `FilterToolbar`、`TextField`/`Select` 與圖示設定檔驗證） |
| `@omnitron-dev/prism/components/admin-filters/status-chip` | 獨立的 `<StatusChip>` 狀態標籤（status pill） |
| `@omnitron-dev/prism/update-monitor` | 伺服器中立的 `createUpdateMonitor`（不含 `"use client"`，不依賴 React 或 MUI） |
| `@omnitron-dev/prism/utils/format-crypto` | 伺服器中立的十進位數與代幣數量格式化工具（`formatCoinAmount`、`formatDecimalString`、`toScaledInteger`、`fromScaledInteger` 等） |
| `@omnitron-dev/prism/forms` | 結構感知（schema-aware）的表單輔助函式（`schemaUtils`、`testSchema`） |
| `@omnitron-dev/prism/hooks` | 全部 55 個 React hooks |
| `@omnitron-dev/prism/state` | 基於 Zustand 的 store 工廠函式（`createPrismStore`、`createPersistedStore`、`createSelectors`） |
| `@omnitron-dev/prism/accessibility` | 視覺模擬（vision simulation）Provider 與控制元件 |
| `@omnitron-dev/prism/netron` | 統一的 Netron RPC、有界讀取（bounded-read）型別（`QueryCapacityError`、`QueryLimits`）、`useNetronSensitiveQuery` / `SensitiveQueryOptions`、驗證守衛、連線狀態 UI（`ConnectionAware`、`RequireConnection`、`BackendStatus`、`Show`、`Hide`、`AuthGuard`、`RoleGuard`、`PermissionGuard`）、權杖傳輸層（token transports）與 hooks |
| `@omnitron-dev/prism/http` | 伺服器中立的 HTTP 擷取輔助工具（`createHttpClient`、`http`；以及 `HttpClient` 型別） |
| `@omnitron-dev/prism/cli` | CLI 輔助工具（供 `prism` 二進位執行檔使用） |

每個子路徑皆支援 Tree-shaking —— 請依打包工具需求匯入最小範圍的模組。

## 最小化串接設定 {#minimum-wiring}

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

`<PrismProvider>` 會自行建構佈景主題 —— 您無須手動呼叫 `createPrismTheme()` 再將結果傳入，它也沒有提供 `theme` prop 可供接收。它會讀取設定 store（具有持久化機制，因此使用者的個人偏好在重新整理頁面後仍會保留），針對未設定的項目退回使用 `defaultSettings`，根據作業系統偏好解析 `mode: 'system'`，並以最終結果呼叫 `createPrismTheme()`。Omnitron 主控台即是透過此設定介面來提供 `mode`、`preset` 與 `direction`。

`defaultSettings` 支援 `mode`、`preset`、`direction`、`primaryColor`、`contrast`、`fontSize`、`fontFamily` 與 `navLayout`。若需在 MUI 層級進行額外調整，可使用 `themeOverrides`，該設定會合併至產生的佈景主題中；`config` 則用於傳遞非佈景主題相關的組態。匯出 `createPrismTheme()` 的目的是為了在 Provider 之外建立佈景主題（例如獨立的 MUI 樹狀結構或快照測試），而非用來反向傳回給 Provider。

除了佈景主題之外，此 Provider 還會設定 Emotion 的 `CacheProvider`、MUI 的 `ThemeProvider`、`PrismContext`、dayjs 的 `LocalizationProvider`（`dateAdapterLocale`、`dateLocaleText`）、視覺濾鏡全域樣式以及 `CssBaseline`。它**不會**自動掛載 `<SnackbarProvider>` 或 `<PrismIconProvider>` —— 當需要呼叫 `useSnackbar()` 時請明確掛載 `<SnackbarProvider>`，而需要覆寫語意化圖示系列時則請明確掛載 `<PrismIconProvider>`。

對於較複雜的應用程式，可以使用 `<ProviderStack>`（或使用來自 `@omnitron-dev/prism/core` 的 `composeProviders`、`createProviderStack`、`conditionalProvider`、`filterProviders`、`withProviderProps`）來整潔地堆疊多層 Provider：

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

Prism 內建基於 Zustand 的 store 工廠函式（整合 Immer + DevTools + 選用的 localStorage 持久化機制）。一般狀態請使用 `createPrismStore`，需要持久化與版本感知遷移機制的狀態則請使用 `createPersistedStore`：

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

若需為持久化偏好設定加上遷移邏輯，請透過 persist 選項傳入 `version` 與 `migrate` 回呼函式：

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

當您調高 `version` 時，舊版本的持久化狀態在被採用前會先經過 `migrate` 處理。（另請參閱 `@omnitron-dev/prism/state` 中的版本化設定輔助函式。）

## 無障礙設計 {#accessibility}

`@omnitron-dev/prism/accessibility` 透過 `VisionModeProvider`、`useVisionMode`、`VISION_MODE_OPTIONS` 與 `getVisionModeStyles` 匯出視覺模擬功能。請參閱[無障礙設計](./accessibility.md)以了解實際介面與應用程式層級的驗證工作流程。

## Netron 整合 — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

為透過 Netron 與 Titan 後端通訊的應用程式提供預先接線好的驗證與 UI 繫結：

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

多後端設定：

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

`@omnitron-dev/prism/netron` 進入點也重新匯出連線狀態與授權 UI 元件（`ConnectionAware`、`RequireConnection`、`BackendConnectionAware`、`RequireBackendConnection`、`MultiBackendConnectionAware`、`RequireAllBackends`、`RequireAnyBackend`、`BackendStatus`、`AuthProvider`、`AuthGuard`、`RoleGuard`、`PermissionGuard`、`GuestGuard`、`Show`、`Hide`）、用戶端權杖傳輸（`BearerClientTokenTransport`、`CookieClientTokenTransport`、`HybridClientTokenTransport`、`SessionTokenStorage`、`NoopTokenStorage`）、驗證錯誤中介軟體（`createAuthErrorMiddleware`、`createSimpleAuthErrorMiddleware`、`isAuthError`、`errorStatus`、`createCsrfMiddleware`），以及 `useNetron*` React Hooks（`useNetronQuery`、搭配 `SensitiveQueryOptions` 的 `useNetronSensitiveQuery`、`useNetronInfiniteQuery`、`useNetronMutation`、`useNetronSubscription`、`useNetronService`、`createNetronServiceHook` — `useQueries`、`LocalTokenStorage` 與 `MemoryTokenStorage` 請直接從 `@omnitron-dev/netron-react` 或 `@omnitron-dev/netron-browser` 匯入）。完整的 Hook 參考請參閱 [netron/react](../netron/react.md)。

## CLI — `prism` 執行檔 {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

此 CLI 使用 `templates/`（隨套件附帶）中的範本，以及 `registry.json` 中描述可用元件中繼資料的結構描述。

## 最佳實踐 {#best-practices}

- **選擇最小足敷使用的層級。** 使用 [`<DashboardBlock>`](./blocks.md) 比從 12 個元件自行組合更快，但會受限於其 prop API。當您需要彈性時，請改用 [`<DashboardLayout>`](./layouts.md) 搭配元件。
- **每個應用程式只使用一個 `<PrismProvider>`。** 多個 Provider 會造成佈景主題上下文衝突，並產生重複的 `CssBaseline` 規則。
- **使用已宣告的進入點。** 請查閱 [API 索引](../../reference/api-index.mdx)；系統不會發佈任意的個別元件路徑。
- **使用結構描述驅動的表單。** [`<Field>` + `SchemaProvider`](./forms.md) 可提供一致的使用者體驗，且無需撰寫任何個別欄位的樣板程式碼。
- **使用 `<FormAlert>` 在行內顯示表單錯誤**；將吐司通知（`<Snackbar>`）保留給暫時性的背景事件使用。
- **凡是需持久化的狀態，優先使用 `createPrismStore` / `createPersistedStore` 而非原始 Zustand** — 版本化設定輔助函式會自動處理遷移。

### 進階指南 {#further-guides}

- [狀態與持久化](./state.md) — Store、Hydration 與遷移。
- [HTTP 用戶端](./http.md) — REST 請求、取消與攔截器。
- [元件 CLI](./cli.md) — 複製並維護本地元件原始碼。
- [API 索引](../../reference/api-index.mdx) — 所有已宣告的公開匯出項目。

## 另請參閱 {#see-also}

- [元件目錄](./components.md) — 超過 50 個小工具及其 props 與範例
- [區塊](./blocks.md) — `<AuthBlock>`、`<DashboardBlock>`、`<DataGridBlock>`
- [版面配置](./layouts.md) — 三種應用程式外殼
- [佈景主題](./theme.md) — 調色盤、排版與深色模式
- [表單](./forms.md) — 具備結構描述感知能力的表單模式
- [Hooks 目錄](./hooks-catalog.md) — React Hooks
- [netron-browser](../netron/browser.md) — RPC 用戶端
- [netron-react](../netron/react.md) — 用於 RPC 的 React Hooks
- [前端概觀](../overview.md) — 三大套件全貌
