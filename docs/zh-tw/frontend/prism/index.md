---
sidebar_position: 1
id: "zh-tw/frontend/prism/index"
slug: "/zh-tw/docs/frontend/prism"
title: "概觀"
description: "適用於正式環境 React 前端的設計系統 — MUI v9 + Prism。"
locale: "zh-tw"
canonicalId: "frontend/prism/index"
canonicalSha256: "8ed96ceaae45e0a8"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> 是專為打造正式環境 React 前端而生的設計系統，提供預先組合、具備主題感知能力的元件與完整 UI 區塊 — 建構於 **MUI v9** + **React 19** 之上，整合 **react-hook-form + zod**，並可開箱即用地支援 **Vite / Next / Remix**。

```bash
pnpm add @omnitron-dev/prism
```

若使用 React Server Components，請將 Provider 與互動式 Prism 元件置於用戶端邊界。發佈的 UI 進入點均已宣告 `"use client"`。針對伺服器端 HTTP 呼叫，請直接匯入 `@omnitron-dev/prism/http`。

:::tip{title="React 19 + MUI v9 慣用模式"}
Prism 採用來自兩者上游的最新設計模式：

- **不再使用 `forwardRef`** — React 19 會直接透過 props 傳遞 `ref`，因此每個元件都將 `ref` 視為一般 prop 接收。
- **`slotProps` API** — v9 用以取代舊版 `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` / `BackdropProps={...}` / `componentsProps={...}` 系列的介面。
- **統一採用具備 `size={{ xs, sm, md }}` 的 `<Grid>`** — v1 的 `<Grid item xs={...}>` 簡寫已被移除。
- **群組控制項的位置類別** — `ToggleButtonGroup` 與 `ButtonGroup` 會為子項目標記 `firstButton` / `middleButton` / `lastButton`；主題覆寫會鎖定這些類別，而非已棄用的 `:not(:first-of-type)` 相鄰兄弟選擇器。

如需使用端遷移速查表，請參閱 [元件 → Refs (React 19)](./components.md#refs-react-19) 與 [元件 → MUI v9 slot props](./components.md#mui-v9-slot-props)。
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

請依照需求選擇對應的層級：

- [**Blocks**](./blocks.md) — 複製一個 `<DashboardBlock>`，填入對應的 slot，即可快速交付畫面。
- [**Layouts**](./layouts.md) — 自行掌控路由；使用 `<DashboardLayout>` 作為應用程式外殼。
- [**Components**](./components.md) — 透過 `<Card>` / `<Table>` / `<Drawer>` 自由組裝介面。
- [**Theme**](./theme.md) — 調色盤、字體排版、陰影、密度與深色模式。
- [**Forms**](./forms.md) — 結合 `<Field>` 與 `SchemaProvider` 的結構感知表單。
- [**Hooks 目錄**](./hooks-catalog.md) — 全部 55 個 React hooks。
- [**Maps**](./maps.md) — 自託管 MapLibre 地圖、標記、座標選取器與涵蓋範圍圖層。

## 子路徑匯出 {#subpath-exports}

公開子路徑為明確的套件匯出項目，並附帶對應的 JavaScript 與 TypeScript 型別宣告。例如，目前已提供 `./components/card`、`./components/table`、`./components/tabs`、`./components/chart` 與 `./components/map`。僅有原始碼目錄本身並不會建立公開匯入路徑；本套件不提供萬用字元元件匯出。

從根路徑或 `./components` 進行具名匯入時，未使用的元件模組會被剔除。匯入 `Card` 不會保留編輯器、地圖或圖表引擎。當使用公開子路徑能讓路由的延遲載入邊界更清晰時，請選用子路徑匯入。編輯器、地圖、研究文件與表情符號選取器應僅在實際使用它們的路由中載入。

針對需要 CSS 的元件，請明確匯入文件所列出的 `styles.css` 進入點；這些樣式具有副作用，會在正式環境最佳化後保留下來，而發佈的 `.d.ts` 宣告檔則會移除內部的副作用 CSS 匯入，同時保留 Zustand 的 Immer store 型別擴充。行事曆語系註冊則會保留在其對應元件中。CI 會從真實的套件封存檔建置使用端，並同時驗證未使用相依性的移除以及行事曆、地圖與樣式表相依性的保留。在工作區建置完成後執行 `pnpm check:packages` 即可重複此項檢查。請另外量測最終的應用程式 chunk 大小：實際體積取決於所選用的元件、peer 相依套件與路由邊界。


| 子路徑 | 匯出內容 |
| ------- | --------------- |
| `@omnitron-dev/prism` | 涵蓋所有公開 API 的具名匯入；未使用的模組會被剔除 |
| `@omnitron-dev/prism/ui` | 精選 MUI v9 基礎元件、`PrismThemeProvider`、`useTheme`、`useMediaQuery`、`PrismIconProvider`、`Scrollbar`，以及 `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`、調色盤、字體排版、陰影、預設主題、色彩工具函式 |
| `@omnitron-dev/prism/identity` | 共用的 Omnitron 品牌主題覆寫（`omnitronTheme`）、設計 token 與 `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`、`ThemeModeIcon`、`createPrismIcon`、`DuotoneIcon` 與超過 45 個語意化圖示 |
| `@omnitron-dev/prism/core` | `<PrismProvider>`、`<ProviderStack>`、Provider 組合器（`composeProviders`、`createProviderStack`、`conditionalProvider`、`filterProviders`、`withProviderProps`）、ARIA 輔助工具（`SkipLink`、`srOnly`、`announceToScreenReader`、`useOverlayFocusReturn`） |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`、`<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`、`<LayoutProvider>` |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`、`<DashboardBlock>`、`<DataGridBlock>`、`useDataGridBlockContext` |
| `@omnitron-dev/prism/components` | 來自元件目錄的具名匯入（外加 `/components/*` 底下的 30 個單一元件子路徑 — 請參閱 [元件目錄](./components.md#opt-in-component-imports) — 以及供 `chart`、`content-renderer`、`knowledge-graph`、`map`、`research`、`research-editor` 使用的副作用 `styles.css` 子路徑） |
| `@omnitron-dev/prism/components/card` | `Card`、`CardSection`、`StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`、`useTable`、`CursorPagination` |
| `@omnitron-dev/prism/components/map` | MapLibre 地圖、標記、圖層（`MapSource`、`MapLayer`、`MapPopup`、`useMap`）與地點搜尋 |
| `@omnitron-dev/prism/components/editor` | 獨立的 `<Editor>` 元件，作為其專屬 chunk |
| `@omnitron-dev/prism/components/emoji-picker` | 獨立的 `<EmojiPicker>` 元件 — 其資料集約為 ~80 kB（gzip 後） |
| `@omnitron-dev/prism/forms` | 結構感知表單輔助工具（`schemaUtils`、`testSchema`） |
| `@omnitron-dev/prism/hooks` | 全部 55 個 React hooks |
| `@omnitron-dev/prism/state` | 基於 Zustand 的 store 工廠函式（`createPrismStore`、`createPersistedStore`、`createSelectors`） |
| `@omnitron-dev/prism/accessibility` | 視覺模擬 Provider 與控制項 |
| `@omnitron-dev/prism/netron` | 統一的 Netron RPC、受限讀取型別（`QueryCapacityError`、`QueryLimits`）、驗證守衛、連線狀態 UI（`ConnectionAware`、`RequireConnection`、`BackendStatus`、`Show`、`Hide`、`AuthGuard`、`RoleGuard`、`PermissionGuard`）、token 傳輸層與 hooks |
| `@omnitron-dev/prism/http` | HTTP 擷取輔助工具（`createHttpClient`、`HttpClient`） |
| `@omnitron-dev/prism/cli` | CLI 輔助工具（供 `prism` 二進位執行檔使用） |

每個子路徑皆支援 Tree-shaking — 請僅匯入您的打包工具所需的最小範圍。

## 最小化設定 {#minimum-wiring}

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

`<PrismProvider>` 會自行建構主題 — 您無需呼叫 `createPrismTheme()` 再將主題傳入，元件本身也沒有提供 `theme` prop。它會讀取設定 store（已持久化，因此使用者自身的選擇在重新載入後依然保留），針對未設定的項目退回使用 `defaultSettings`，根據作業系統偏好解析 `mode: 'system'`，並以最終結果呼叫 `createPrismTheme()`。Omnitron 主控台正是透過此設定介面提供 `mode`、`preset` 與 `direction`。

`defaultSettings` 接受 `mode`、`preset`、`direction`、`primaryColor`、`contrast`、`fontSize`、`fontFamily` 與 `navLayout`。若需 MUI 層級的逃生艙口設定，請使用 `themeOverrides`，它會合併至產生的主題中；`config` 則用於承載非主題相關組態。`createPrismTheme()` 的匯出用途是在 Provider 之外建構主題（例如獨立的 MUI 樹或快照測試），而非將主題回傳給 Provider。

除了主題之外，此 Provider 還會設定 Emotion 的 `CacheProvider`、MUI 的 `ThemeProvider`、`PrismContext`、dayjs 的 `LocalizationProvider`（`dateAdapterLocale`、`dateLocaleText`）、視覺濾鏡全域樣式以及 `CssBaseline`。它**不會**掛載 `<SnackbarProvider>` 或 `<PrismIconProvider>` — 當需要呼叫 `useSnackbar()` 時請明確掛載 `<SnackbarProvider>`，而覆寫語意化圖示系列時則請明確掛載 `<PrismIconProvider>`。

針對較複雜的應用程式，請使用 `<ProviderStack>`（或來自 `@omnitron-dev/prism/core` 的 `composeProviders`、`createProviderStack`、`conditionalProvider`、`filterProviders`、`withProviderProps`）來乾淨地堆疊多個 Provider：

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

Prism 內建基於 Zustand 的 store 工廠函式（已整合 Immer + DevTools + 選用的 localStorage 持久化）。一般狀態請使用 `createPrismStore`，需要具備版本感知遷移的持久化狀態則請使用 `createPersistedStore`：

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

若需具備遷移機制的持久化偏好設定，請透過 persist 選項傳入 `version` 與 `migrate` 回呼函式：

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

當您調升 `version` 時，來自較舊版本的持久化狀態會先經過 `migrate` 處理，再被套用。（另請參閱 `@omnitron-dev/prism/state` 中的版本化設定輔助工具。）

## 無障礙設計 {#accessibility}

`@omnitron-dev/prism/accessibility` 透過 `VisionModeProvider`、`useVisionMode`、`VISION_MODE_OPTIONS` 與 `getVisionModeStyles` 匯出視覺模擬功能。關於實際 API 介面與應用程式層級的驗證工作流程，請參閱 [無障礙設計](./accessibility.md)。

## Netron 整合 — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

為透過 Netron 與 Titan 後端通訊的應用程式提供預先接線的身份驗證 + UI 繫結：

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

`@omnitron-dev/prism/netron` 進入點同時重新匯出了連線狀態與授權 UI 元件（`ConnectionAware`、`RequireConnection`、`BackendConnectionAware`、`RequireBackendConnection`、`MultiBackendConnectionAware`、`RequireAllBackends`、`RequireAnyBackend`、`BackendStatus`、`AuthProvider`、`AuthGuard`、`RoleGuard`、`PermissionGuard`、`GuestGuard`、`Show`、`Hide`）、用戶端 token 傳輸層（`BearerClientTokenTransport`、`CookieClientTokenTransport`、`HybridClientTokenTransport`、`SessionTokenStorage`、`NoopTokenStorage`）、驗證錯誤中介軟體（`createAuthErrorMiddleware`、`createSimpleAuthErrorMiddleware`、`isAuthError`、`errorStatus`、`createCsrfMiddleware`），以及所有 `@omnitron-dev/netron-react` hooks — 完整 hook 參考文件請參閱 [netron/react](../netron/react.md)。

## CLI — `prism` 執行檔 {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

CLI 會使用 `templates/`（隨套件附帶）中的範本，並搭配 `registry.json` 內的結構描述來取得可用元件的中繼資料。

## 最佳實踐 {#best-practices}

- **選擇最小的適用層級。** 直接使用 [`<DashboardBlock>`](./blocks.md) 比從 12 個元件手動組裝來得快，但會受限於其 prop API。當您需要更多彈性時，請降階改用 [`<DashboardLayout>`](./layouts.md) 搭配個別元件。
- **每個應用程式僅使用一個 `<PrismProvider>`。** 多個 Provider 會產生相互衝突的主題 context 與重複的 `CssBaseline` 規則。
- **使用已宣告的進入點。** 請查閱 [API 索引](../../reference/api-index.mdx)；未經宣告的任意單一元件路徑並未對外發佈。
- **使用結構描述驅動的表單。** [`<Field>` + `SchemaProvider`](./forms.md) 能在無需為每個欄位撰寫樣板程式碼的情況下，提供一致的使用者體驗。
- **使用 `<FormAlert>` 在行內顯示表單錯誤**；將吐司通知（`<Snackbar>`）保留給短暫的背景事件使用。
- **任何需要持久化的狀態，皆優先選用 `createPrismStore` / `createPersistedStore` 而非原生 Zustand** — 版本化設定輔助工具會為您處理資料遷移。

### 進階指南 {#further-guides}

- [狀態與持久化](./state.md) — store、hydration 與資料遷移。
- [HTTP 用戶端](./http.md) — REST 請求、取消控制與攔截器。
- [元件 CLI](./cli.md) — 複製與維護本地元件原始碼。
- [API 索引](../../reference/api-index.mdx) — 所有已宣告的公開匯出項目。

## 延伸閱讀 {#see-also}

- [元件目錄](./components.md) — 超過 50 種元件與對應 props 及範例
- [Blocks](./blocks.md) — `<AuthBlock>`、`<DashboardBlock>`、`<DataGridBlock>`
- [Layouts](./layouts.md) — 三種應用程式外殼
- [Theme](./theme.md) — 調色盤、字體排版、深色模式
- [Forms](./forms.md) — 結構感知表單模式
- [Hooks 目錄](./hooks-catalog.md) — React hooks
- [netron-browser](../netron/browser.md) — RPC 用戶端
- [netron-react](../netron/react.md) — 用於 RPC 的 React hooks
- [前端概觀](../overview.md) — 三大套件全貌
