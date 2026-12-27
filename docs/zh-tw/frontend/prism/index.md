---
sidebar_position: 1
id: "zh-tw/frontend/prism/index"
slug: "/zh-tw/docs/frontend/prism"
title: "概覽"
description: "適用於正式環境 React 前端的設計系統 — MUI v9 + Prism。"
locale: "zh-tw"
canonicalId: "frontend/prism/index"
canonicalSha256: "7fb0161d9c03dbd3"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> 是一套設計系統，提供預先組合、支援主題感知（theme-aware）的元件與完整 UI 區塊，用於建構正式環境的 React 前端應用 — 基於 **MUI v9** + **React 19** 打造，整合 **react-hook-form + zod**，並為 **Vite / Next / Remix** 提供開箱即用的支援。

```bash
pnpm add @omnitron-dev/prism
```

針對 React Server Components，請將 Provider 與互動式 Prism 元件置於用戶端邊界（client boundary）。已發佈的 UI 進入點皆已宣告 `"use client"`。若需進行伺服器端 HTTP 呼叫，請直接匯入 `@omnitron-dev/prism/http`。

:::tip{title="React 19 + MUI v9 慣用模式"}
Prism 採用了這兩個上游套件的最新設計模式：

- **不再使用 `forwardRef`** — React 19 直接透過 props 傳遞 `ref`，因此每個元件都將 `ref` 視為一般 prop 接收。
- **`slotProps` API** — v9 用以取代舊版 `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` / `BackdropProps={...}` / `componentsProps={...}` 系列的 API。
- **統一採用搭配 `size={{ xs, sm, md }}` 的 `<Grid>`** — v1 的 `<Grid item xs={...}>` 簡寫已被移除。
- **群組控制項的位置類別（Position classes）** — `ToggleButtonGroup` 與 `ButtonGroup` 會以 `firstButton` / `middleButton` / `lastButton` 標記子元件；主題覆寫應針對這些類別，而非已棄用的 `:not(:first-of-type)` 兄弟選擇器。

請參閱 [元件 → Refs (React 19)](./components.md#refs-react-19) 與 [元件 → MUI v9 slot props](./components.md#mui-v9-slot-props)，以取得消費端遷移速查表。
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

依您的需求選擇合適的層級：

- [**區塊（Blocks）**](./blocks.md) — 複製 `<DashboardBlock>`、填入插槽（slots），即可交付畫面。
- [**版面配置（Layouts）**](./layouts.md) — 自行掌握路由；使用 `<DashboardLayout>` 作為應用程式外殼。
- [**元件（Components）**](./components.md) — 使用 `<Card>` / `<Table>` / `<Drawer>` 自由組裝。
- [**主題（Theme）**](./theme.md) — 調色盤、字體排版、陰影、密度與深色模式。
- [**表單（Forms）**](./forms.md) — 搭配 `<Field>` + `SchemaProvider` 的結構描述感知（schema-aware）表單。
- [**Hooks 目錄**](./hooks-catalog.md) — 全部 48 個 React hooks。
- [**地圖（Maps）**](./maps.md) — 自託管 MapLibre 地圖、標記、座標選取器與涵蓋範圍圖層。

## 子路徑匯出 {#subpath-exports}

公開子路徑是具有對應 JavaScript 與 TypeScript 宣告的明確套件匯出。例如 `./components/card`、`./components/table`、`./components/tabs`、`./components/chart` 與 `./components/map` 皆可使用。單純的原始碼目錄本身不會建立公開匯入路徑；套件不提供萬用字元元件匯出。

從根路徑或 `./components` 進行具名匯入時，未使用的元件模組會被捨棄。匯入 `Card` 不會保留編輯器、地圖或圖表引擎。當能讓路由的延遲載入邊界更清晰時，請選用公開子路徑。編輯器、地圖、研究文件與表情符號選取器應隨使用它們的路由一併載入。

針對需要 CSS 的元件，請明確匯入文件記載的 `styles.css` 進入點；這些樣式會保留副作用（side-effectful）並在正式環境最佳化後依然存在。行事曆語系註冊則保留於其對應元件中。CI 會從真實的套件封裝檔（package archive）建置消費端應用程式，並同時驗證未使用相依套件的移除，以及行事曆、地圖與樣式表相依性的保留。在工作區建置完成後執行 `pnpm check:packages` 即可重複此項檢查。請個別量測最終的應用程式 chunk 大小：實際大小取決於選用的元件、peer 相依套件與路由邊界。


| 子路徑 | 匯出內容 |
| ------- | --------------- |
| `@omnitron-dev/prism` | 跨公開 API 的具名匯入；未使用的模組會被捨棄 |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`、調色盤、字體排版、陰影、預設主題（presets） |
| `@omnitron-dev/prism/core` | `<PrismProvider>`、`<ProviderStack>`、context 原語 |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`、`<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`、`<LayoutProvider>` |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`、`<DashboardBlock>`、`<DataGridBlock>` |
| `@omnitron-dev/prism/components` | 來自元件目錄的具名匯入 |
| `@omnitron-dev/prism/components/card` | `Card`、`CardSection`、`StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`、`useTable` |
| `@omnitron-dev/prism/components/map` | MapLibre 地圖、標記、圖層與地點搜尋 |
| `@omnitron-dev/prism/components/editor` | 單獨的 `<Editor>`，作為獨立的 chunk |
| `@omnitron-dev/prism/components/emoji-picker` | 單獨的 `<EmojiPicker>` — 資料集約為 ~80 kB gz |
| `@omnitron-dev/prism/forms` | 結構描述感知表單輔助函式 |
| `@omnitron-dev/prism/hooks` | 48 個 React hooks |
| `@omnitron-dev/prism/state` | 基於 Zustand 的 store 工廠函式 |
| `@omnitron-dev/prism/accessibility` | 視覺模擬 Provider 與控制項 |
| `@omnitron-dev/prism/netron` | 預先接線的 Netron 驗證/UI 繫結 |
| `@omnitron-dev/prism/http` | HTTP fetcher 輔助函式 |
| `@omnitron-dev/prism/cli` | CLI 輔助函式（由 `prism` 執行檔使用） |

每個子路徑皆支援 Tree-shaking — 請僅匯入您的打包工具（bundler）所需的最小範圍。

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

`<PrismProvider>` 會自行建構主題 — 您不需要呼叫 `createPrismTheme()` 再將主題傳入，也沒有可供傳入的 `theme` prop。它會讀取設定 store（已持久化，因此使用者的個人選擇在重新載入頁面後仍會保留），針對未設定的項目退回採用 `defaultSettings`，依據作業系統偏好解析 `mode: 'system'`，並以該結果呼叫 `createPrismTheme()`。Omnitron Console 正是透過此設定介面提供 `mode`、`preset` 與 `direction`。

`defaultSettings` 接受 `mode`、`preset`、`direction`、`primaryColor`、`contrast`、`fontSize`、`fontFamily` 與 `navLayout`。若需進行 MUI 層級的逃生口覆寫（escape hatch），請使用 `themeOverrides`，該設定會合併至產生的主題中；`config` 則用於承載非主題相關組態。匯出 `createPrismTheme()` 是為了在 Provider 外部建構主題（例如獨立的 MUI 樹或快照測試），而非用於將主題回傳給 Provider。

除了主題之外，該 Provider 還會設定 MUI 的 `ThemeProvider`、`CssBaseline`、snackbar host、圖示登錄檔（icon registry）以及在地化 context（`dateAdapterLocale`、`dateLocaleText`）。

針對較複雜的應用程式，請使用 `<ProviderStack>` 以簡潔地分層堆疊多個 Provider：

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

Prism 內建基於 Zustand 的 store 工廠函式（已整合 Immer + DevTools + 選用的 localStorage 持久化）。一般狀態請使用 `createPrismStore`，需要具備版本感知遷移能力的持久化狀態則請使用 `createPersistedStore`：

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

若要為持久化偏好設定加上遷移機制，請透過 persist 選項傳入 `version` 與 `migrate` 回呼函式：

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

當您調升 `version` 時，來自較舊版本的持久化狀態會先經過 `migrate` 處理，再被套用。（另請參閱 `@omnitron-dev/prism/state` 中的版本化設定輔助函式。）

## 無障礙設計 {#accessibility}

`@omnitron-dev/prism/accessibility` 透過 `VisionModeProvider`、`useVisionMode`、`VISION_MODE_OPTIONS` 與 `getVisionModeStyles` 匯出視覺模擬功能。請參閱 [無障礙設計](./accessibility.md) 以了解實際 API 介面與應用程式層級的驗證工作流程。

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

針對多後端架構：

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

這些繫結會重新匯出 `@omnitron-dev/netron-react` 的 hooks — 完整的 hook 參考資料請參閱 [netron/react](../netron/react.md)。

## CLI — `prism` 執行檔 {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

此 CLI 會使用 `templates/`（隨套件附帶）中的範本，以及 `registry.json` 中記載可用元件中繼資料的結構描述。

## 最佳實務 {#best-practices}

- **選擇最小層級。** 使用 [`<DashboardBlock>`](./blocks.md) 比從 12 個元件手動組合更快速，但會受限於其 prop API。當您需要更高彈性時，請降階至 [`<DashboardLayout>`](./layouts.md) + 元件。
- **每個應用程式僅使用一個 `<PrismProvider>`。** 多個 Provider 會產生重複的 snackbar host 並導致主題 context 混亂。
- **使用已宣告的進入點。** 請查閱 [API 索引](../../reference/api-index.mdx)；未公開發佈任意的個別元件路徑。
- **使用結構描述驅動表單。** [`<Field>` + `SchemaProvider`](./forms.md) 能以零重複樣板程式碼（boilerplate）產出一致的使用者體驗。
- **使用 `<FormAlert>` 在表單內聯顯示錯誤**；將通知列（`<Snackbar>`）保留給背景發生的暫時性事件。
- **任何需要持久化的狀態，請優先使用 `createPrismStore` / `createPersistedStore` 而非原生 Zustand** — 版本化設定輔助函式會為您處理遷移邏輯。

### 進階指南 {#further-guides}

- [狀態與持久化](./state.md) — store、hydration 與遷移機制。
- [HTTP 用戶端](./http.md) — REST 請求、取消機制與攔截器。
- [元件 CLI](./cli.md) — 複製並維護本地元件原始碼。
- [API 索引](../../reference/api-index.mdx) — 所有已宣告的公開匯出項目。

## 延伸閱讀 {#see-also}

- [元件目錄](./components.md) — 50+ 個附帶 props 與範例的元件
- [區塊（Blocks）](./blocks.md) — `<AuthBlock>`、`<DashboardBlock>`、`<DataGridBlock>`
- [版面配置（Layouts）](./layouts.md) — 三種應用程式外殼
- [主題（Theme）](./theme.md) — 調色盤、字體排版、深色模式
- [表單（Forms）](./forms.md) — 結構描述感知表單模式
- [Hooks 目錄](./hooks-catalog.md) — React hooks
- [netron-browser](../netron/browser.md) — RPC 用戶端
- [netron-react](../netron/react.md) — 用於 RPC 的 React hooks
- [前端概覽](../overview.md) — 三套件全貌圖
