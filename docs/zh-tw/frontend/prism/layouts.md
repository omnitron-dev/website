---
sidebar_position: 4
id: "zh-tw/frontend/prism/layouts"
slug: "/zh-tw/docs/frontend/prism/layouts"
title: "版面配置"
description: "DashboardLayout 與三種驗證版面配置，以及核心版面配置基礎元件。"
locale: "zh-tw"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "88c2b81fe0d94375"
---

# 版面配置 {#layouts}

版面配置（Layout）是頁面外殼（page-shell）元件——它們負責管理頁面外框（側邊欄、頁首、頁尾），並嵌入您的路由內容（通常是 react-router 的 `<Outlet />`）。

所有項目皆位於**單一**子路徑 `@omnitron-dev/prism/layouts` 底下。這裡**沒有** `/layouts/dashboard`、`/layouts/auth` 或 `/layouts/core` 等深層匯入路徑——套件的 `exports` 對應表僅宣告了 `./layouts`，因此深層匯入將無法解析。

```tsx
import {
  // Application shell
  DashboardLayout,
  // Auth shells
  AuthCenteredLayout,
  AuthSplitLayout,
  AuthSimpleLayout,
  // Context / config
  LayoutProvider,
  useLayoutContext,
  useLayoutConfig,
  useNavActive,
  // Core primitives (build-your-own)
  LayoutSection,
  MainSection,
  HeaderSection,
  UserMenu,
} from '@omnitron-dev/prism/layouts';
```

| 匯出項目 | 說明 |
| ------ | ---------- |
| `DashboardLayout` | 完整應用程式外殼——側邊導覽列（sidenav）／頂部導覽列（topnav）／組合模式（combo）+ 頁首 + 內容 |
| `DashboardContent` | 供儀表板 `<main>` 內部使用的內距內容包裝元件 |
| `PanelLayout` / `SidebarToggle` | 具備獨立收合狀態與共用邊緣控制項的巢狀導覽 |
| `Sidenav` / `MobileSidenav` | 桌面版／行動版側邊欄（由 `DashboardLayout` 渲染） |
| `AuthCenteredLayout` | 置中卡片式驗證外殼（登入／註冊／重設密碼） |
| `AuthSplitLayout` | 分割畫面式驗證外殼（插圖 + 表單） |
| `AuthSimpleLayout` | 極簡驗證／錯誤／維護外殼 |
| `LayoutProvider` | 保存版面配置組態與導覽狀態的 Context Provider |
| `LayoutSection` / `MainSection` | 用於自訂外殼的結構基礎元件 |
| `HeaderSection` / `HeaderToolbar` | 基於插槽（slot）的置頂固定頁首 |
| `UserMenu` | 供頁首 `rightArea` 使用的頭像觸發帳號下拉選單 |
| `LayoutGlobalStyles` | 全域版面配置 CSS 變數輔助工具（`DRAWER_WIDTHS`、`HEADER_HEIGHTS`、`LAYOUT_CSS_VARS`、`DEFAULT_LAYOUT_CSS_VARS`、`defaultLayoutConfig`、`LayoutContext`、`getBaseLayoutCssVars`、`getNavColorCssVars`、`mergeLayoutCssVars`） |

（`Topnav` 是由 `DashboardLayout` 針對 `'topnav'` 與 `'combo'` 模式所渲染的內部元件，並未從 `@omnitron-dev/prism/layouts` 匯出。）

這裡**沒有**單一的 `<AuthLayout>` 元件（僅有 `AuthLayoutProps`／`AuthLayoutVariant` _型別_），也**沒有** `<CoreLayout>`——極簡外殼是由 `LayoutSection` + `HeaderSection` 組合而成，或者您也可以直接選用 `AuthSimpleLayout`。

## 使用 `<PanelLayout>` 建立次要導覽 {#secondary-navigation-with-panellayout}

在應用程式中使用單一 `DashboardLayout`，並將 `PanelLayout` 放置於其中，以呈現語料庫目錄、文件導覽、圖表索引或管理工具。每個面板皆可獨立收合。當面板收合或其行動版抽屜（drawer）開啟時，主編輯器仍會維持掛載狀態。將面板渲染為函式，即可在保留相同元件及其狀態的同時提供精簡導覽。一般的 React 節點在收合時會保持掛載但隱藏顯示。行動版抽屜在每次開合之間也會保留其內容主體。

```tsx
import { PanelLayout } from '@omnitron-dev/prism/layouts';

<PanelLayout
  title="Document contents"
  labels={{ expand: 'Expand contents', collapse: 'Collapse contents', close: 'Close contents' }}
  persistKey="research.document-contents"
  navigationKey={selectedDocumentId}
  panel={({ collapsed }) => <DocumentContents compact={collapsed} />}
>
  <DocumentEditor />
</PanelLayout>
```

`PanelLayout` 不需要路由器。`navigationKey` 會在宿主變更選取項目後關閉行動版抽屜；基於路由的應用程式可傳入 `useLocation().key`。它不會重設桌面版的偏好設定。請為應用程式側邊欄與各類巢狀面板使用不同的 `persistKey` 值。

| 屬性 | 型別 | 預設值 | 備註 |
| ---- | ---- | ------- | ----- |
| `panel` | `ReactNode \| ({ collapsed }) => ReactNode` | —（必填） | 次要導覽內容 |
| `title` | `string` | —（必填） | 面板標頭與行動版抽屜標題 |
| `labels` | `{ expand: string; collapse: string; close: string }` | —（必填） | 無障礙控制項標籤 |
| `children` | `ReactNode` | —（必填） | 主工作區內容 |
| `defaultCollapsed` | `boolean` | `false` | 桌面版的初始收合狀態 |
| `persistKey` | `string` | — | 選用的設定儲存區持久化鍵值 |
| `navigationKey` | `string \| number` | — | 變更時會關閉行動版抽屜 |
| `width` / `collapsedWidth` | `number` | `264` / `64` | 展開與精簡導覽條寬度（px） |
| `height` | `string \| number` | `calc(100dvh - (offset + 24px))` | 針對圖表等內嵌介面的高度覆寫值 |
| `layoutQuery` | `Breakpoint` | `'md'` | 切換持續顯示導覽條與行動版抽屜的桌面中斷點 |
| `offset` | `number` | `88` | 置頂固定偏移量（px） |
| `sx` | `SxProps<Theme>` | — | 外層容器的樣式 |

`DocSidebar` 支援 `compact`、完整的工具提示／無障礙標籤、作用中目的地識別以及選用的項目 `shortLabel` 值。當需要保留輸入狀態時，請隱藏輔助搜尋控制項，而非將其卸載。儀表板與巢狀面板共用 `SidebarToggle`（`collapsed`、`labels: { expand, collapse }`）及具備主題樣式的 `Scrollbar`；捲軸樣式亦會透過 Prism 的 CSS 基準線套用至巢狀溢出（overflow）區域。在精確指標裝置（fine pointer）上，滑鼠懸停或區域內的鍵盤聚焦會顯示捲軸滑塊，且不會改變版面配置。觸控輸入則會保持原生控制項可見；強制色彩模式（forced-colors mode）會保留原生色彩與尺寸。

它使用原生 MUI 控制項及共用的 Prism 設定儲存區，包含其儲存失敗時的備援機制。跨越行動版中斷點時，面板主體可能會重新掛載；請將需要持久保存的草稿與搜尋狀態提升至所屬功能層管理。

`DashboardLayout.labels` 用於本地化開啟／關閉導覽、收合／展開、主要地標（main landmark）與跳過導覽連結（skip link）。`slotProps.main.id` 與 `className` 可與應用程式的焦點控制及片段導覽（fragment navigation）整合。其行動版抽屜會在實際發生路由導覽時關閉；收合後的目的地項目仍會保留無障礙名稱與 `aria-current` 值。公開網站與工作區應分別渲染各自的外殼，而非將整個應用程式置於受限的行銷頁面容器之中。

## `<DashboardLayout>` {#dashboardlayout}

管理員／維運人員主控台外殼。它會將子元件包裹在 [`LayoutProvider`](#layoutprovider) 中，並渲染頁首加上側邊導覽列（sidenav）、頂部導覽列（topnav）或兩者兼具——由 `initialConfig.navigationMenuType` 決定（預設為 `'sidenav'`）。

```tsx
import { DashboardLayout, UserMenu } from '@omnitron-dev/prism/layouts';
import type { LayoutNavData } from '@omnitron-dev/prism/layouts';
import { Outlet } from 'react-router-dom';

const navData: LayoutNavData = [
  {
    id: 'main',
    subheader: 'Overview',
    items: [
      { id: 'dashboard', title: 'Dashboard', path: '/', icon: <DashboardIcon /> },
      { id: 'apps', title: 'Apps', path: '/apps', icon: <AppsIcon /> },
    ],
  },
  {
    id: 'infra',
    subheader: 'Infrastructure',
    items: [
      { id: 'containers', title: 'Containers', path: '/containers', icon: <GridIcon /> },
      { id: 'nodes', title: 'Nodes', path: '/nodes', icon: <GridIcon /> },
      // Pre-filter navData by role/permission before passing it to DashboardLayout
      ...(isAdmin ? [{ id: 'settings', title: 'Settings', path: '/settings', icon: <CogIcon /> }] : []),
    ],
  },
];

function ConsoleShell() {
  return (
    <DashboardLayout
      logo={<Logo size={32} />}
      navData={navData}
      headerSlots={{
        centerArea: <CommandPaletteTrigger />,
        rightArea: (
          <>
            <NotificationsBell />
            <UserMenu user={{ name: 'Ada Lovelace', email: 'ada@example.com' }} />
          </>
        ),
      }}
      initialConfig={{ navigationMenuType: 'sidenav', sidenavVariant: 'default' }}
      persistKey="console"
    >
      <Outlet />
    </DashboardLayout>
  );
}
```

### 受限工作區 {#bounded-workspaces}

針對終端機、編輯器與基礎架構主控台，請設定 `contentMode="workspace"`。外殼會使用 `100dvh`，將頁首與頁尾保留在可用高度內，並為主要區域套用 `minHeight: 0` 與隱藏溢位（overflow hidden）。子元件應搭配 `minHeight: 0` 與 `minWidth: 0` 使用 flex 尺寸調整，並將捲動行為放在各自負責的面板上。若要在同一個外殼內捲動一般頁面，請使用 `slotProps={{ main: { sx: { overflowY: 'auto' } } }}`。預設的 `document` 模式則會為其他應用程式保留正常的頁面捲動行為。

### 屬性 {#props}

| 屬性 | 型別 | 預設值 | 備註 |
| ---- | ---- | ------- | ----- |
| `children` | `ReactNode` | — | 頁面內容（您的 `<Outlet />`） |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | 文件流模式，或是由各面板自行控制捲動的視埠受限外殼 |
| `navData` | `LayoutNavData` | — | 導覽樹狀結構 — `LayoutNavSection[]`（見下文） |
| `headerSlots` | `HeaderSlots` | — | 各插槽的頁首內容（`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`） |
| `logo` | `ReactNode` | — | 顯示於桌面版側邊導覽列與行動版抽屜頁首的標誌（若要在頂部頁首列顯示標誌，請傳入 `headerSlots.leftArea`） |
| `compactLogo` | `ReactNode` | — | 顯示於收合／迷你導覽列的精簡版標誌 |
| `labels` | `Partial<DashboardLabels>` | — | 外殼導覽控制項的在地化無障礙標籤 |
| `footer` | `ReactNode` | — | 渲染於主要欄位的底部 |
| `sidenavFooter` | `ReactNode` | — | 固定於側邊導覽列內部的頁尾內容 |
| `layoutQuery` | `Breakpoint` | `'lg'` | 達到或高於此中斷點時會顯示桌面版側邊導覽列，並隱藏行動版抽屜／選單按鈕 |
| `initialConfig` | `Partial<LayoutConfig>` | — | 初始版面設定（導覽類型、側邊導覽列變體、導覽列配色等） |
| `persistKey` | `string` | — | 設定後，側邊導覽列的收合狀態會以此鍵值持久化至 `localStorage`。請為每個版面使用唯一鍵值（例如 `'main'`、`'admin'`） |
| `slotProps` | `{ header?, main? }` | — | `header` 會轉發至 `HeaderSection`；`main` 接受 `{ id, className, sx, disablePadding, maxWidth }` |

**沒有** `brand`、`navItems`、`topRight`、`topLeft`、`sidebarWidth`、`defaultCollapsed`、`persistCollapse`、`showBreadcrumbs` 或 `userRoles` 這些屬性。頁首透過 `headerSlots` 組合、標誌透過 `logo` 傳入，而導覽則使用 `navData`。在將 `navData` 傳入 `DashboardLayout` 之前，請先依據角色／權限預先過濾可見項目（預設的 `Sidenav` / `Topnav` 項目不會自動評估 `allowedRoles` 或 `allowedPermissions`；請參閱 [`LayoutNavItem`](#layoutnavitem)）。

:::note{title="行動版選單按鈕會自動加入"}
當啟用側邊導覽列時，`DashboardLayout` 會在低於 `layoutQuery` 中斷點時，自動將一個漢堡選單 `<IconButton>` 注入頁首的 `leftArea`（用於切換行動版抽屜）。您無須自行新增——任何透過 `headerSlots.leftArea` 傳入的內容都會渲染在該按鈕**之後**。
:::

### `LayoutNavData` {#layoutnavdata}

導覽是由多個**區段（section）**組成的清單，每個區段可包含一個選用的子標題（subheader）與一組項目清單：

```typescript
type LayoutNavData = LayoutNavSection[];

interface LayoutNavSection {
  id: string;
  subheader?: string;       // group heading
  items: LayoutNavItem[];
}
```

### `LayoutNavItem` {#layoutnavitem}

```typescript
interface LayoutNavItem {
  id: string;                       // unique item ID (required)
  title: string;                    // display label
  path?: string;                    // route (leaf items)
  icon?: ReactNode;                 // icon element
  info?: ReactNode;                 // trailing info/label
  caption?: string;                 // secondary description text
  disabled?: boolean;
  external?: boolean;               // external link
  children?: LayoutNavItem[];       // nested menu — expands inline
  allowedRoles?: string[];          // visibility filter (roles)
  allowedPermissions?: string[];    // visibility filter (permissions)
  deepMatch?: boolean;              // active on child routes (default: true)
  badge?: string | number;          // count / "new" indicator
  selectionPrefix?: string | string[]; // keep active across disjoint URL spaces
}
```

側邊欄與頂部導覽列會將目前路徑名稱（pathname）所屬的區段反白標記。自 Prism 0.4.15 起，內部連結即使帶有篩選參數或片段（fragment），仍能將其所屬區段標記為作用中。例如，指向 `/projects/reports/apps?stack=dev` 的連結在 `/projects/reports/apps/dev/api` 頁面上仍會保持反白。

- **精確比對（Exact match）**：在移除查詢字串、片段與結尾斜線後比較路徑區段。
- **`deepMatch`**：預設亦會比對子路徑。在工作區總覽項目上可設定 `deepMatch: false`，讓開啟子區段時反白標記隨之移動到該子區段。
- **`selectionPrefix`**：為替代 URL 新增字面上的前綴。位於 `/communities` 的項目可使用 `selectionPrefix: '/c/'`，使其在 `/c/opensource` 上仍維持作用中狀態。結尾斜線可將此前綴與 `/calendar` 區分開來。

在 `v0.4.43` 中，`children`、`allowedRoles`、`allowedPermissions`、`badge` 與 `external` 是 `LayoutNavItem` 上的型別層級中繼資料欄位：內建的 `Sidenav`、`MobileSidenav` 與 `Topnav` 項目渲染器僅渲染扁平項目，並**不會**自動展開 `children`、評估 `allowedRoles`/`allowedPermissions`，或渲染 `badge`/`external` 屬性。請在將 `navData` 傳入 `DashboardLayout` 前先依據使用者的角色／權限過濾資料，或在需要巢狀可展開群組時，使用 `renderNavItem` 與 `useNavActive(pathname).isNestedActive` 建構自訂的 `Sidenav`。

### 行為 {#behaviour}

- **導覽類型** — `initialConfig.navigationMenuType` 可選擇 `'sidenav'`（預設）、`'topnav'` 或 `'combo'`（兩者皆有）。`sidenav` 與 `combo` 會渲染 `Sidenav` + `MobileSidenav`；`topnav` 與 `combo` 會渲染 `Topnav` 列。
- **側邊導覽列變體** — `initialConfig.sidenavVariant` 可設為 `'default'`、`'mini'` 或 `'stacked'`；寬度來自 `DRAWER_WIDTHS`（`full: 280`、`mini: 73`、`stackedExpanded: 300`、`stackedCollapsed: 72`）。在 `v0.4.43` 中，`'stacked'` 僅會調整抽屜寬度（不會渲染雙欄式次要導覽軌）。
- **響應式設計** — 達到或高於 `layoutQuery` 時會顯示桌面版 `Sidenav`，並依抽屜寬度將主要內容向右推移；低於此中斷點時，側邊欄會轉為 `MobileSidenav` 抽屜，由自動注入的頁首選單按鈕切換開關。`MobileSidenav` 會透過 `useTheme()` 解析中斷點（同時適用於自訂佈景主題或預設的 MUI 佈景主題），當視埠寬度擴大至 `layoutQuery` 或啟用 `prefers-reduced-motion` 時，會以 `transitionDuration: 0` 關閉（立即釋放其互動視窗焦點陷阱與 body 捲動鎖定），而在行動裝置上切換路由時則會正常關閉。
- **收合狀態持久化** — 切換收合狀態會以 `persistKey` 持久化至設定儲存區（並在掛載時還原）。若未設定 `persistKey`，收合狀態僅保留於記憶體中。
- **無障礙支援** — 渲染指向 `#main-content` 的 `SkipLink`、`role="main"` 地標（landmark），以及用於頁首／導覽列的 ARIA 標籤。

### `DashboardContent` {#dashboardcontent}

渲染於儀表板 `<main>` 內部內容的選用內距（padding）包裹元件（在未傳入 `slotProps.main` 時相當實用）：

```tsx
import { DashboardContent } from '@omnitron-dev/prism/layouts';

<DashboardContent maxWidth="xl">
  <PageHeader title="Apps" />
  <AppsTable />
</DashboardContent>
```

| 屬性 | 型別 | 預設值 |
| ---- | ---- | ------- |
| `children` | `ReactNode` | — |
| `disablePadding` | `boolean` | `false` |
| `maxWidth` | `Breakpoint \| false` | — |
| `sx` | `SxProps<Theme>` | — |

### 版面密度 {#layout-density}

密度（density）是 Prism 設定儲存區中的一項設定，而非版面屬性——請使用 `useSettingsStore` 讀寫該設定：

```tsx
import { useSettingsStore } from '@omnitron-dev/prism';

function DensityToggle() {
  const density = useSettingsStore((s) => s.density);
  const setDensity = useSettingsStore((s) => s.setDensity);
  return (
    <select value={density} onChange={(e) => setDensity(e.target.value as any)}>
      <option value="compact">Compact</option>
      <option value="standard">Standard</option>
      <option value="comfortable">Comfortable</option>
    </select>
  );
}
```

`ComponentDensity` 的型別為 `'compact' | 'standard' | 'comfortable'`。表格、清單與表單會透過佈景主題間距權杖（spacing tokens）回應此設定。

## 驗證版面 {#auth-layouts}

Prism 提供三種驗證外殼。`AuthSplitLayout` 與 `AuthSimpleLayout` 共用帶有說明連結的頁首（`showHelp`、`helpUrl`、`helpText`、`settingsButton`），而 `AuthCenteredLayout` 則僅渲染一個選用的角落標誌與置中卡片。這三者皆不需要 `LayoutProvider`。

### `<AuthCenteredLayout>` {#authcenteredlayout}

呈現於柔和漸層背景上的置中卡片表單——為登入／註冊／重設密碼／驗證頁面的預設外殼。

```tsx
import { AuthCenteredLayout } from '@omnitron-dev/prism/layouts';

function SignInPage() {
  return (
    <AuthCenteredLayout logo={<Logo />}>
      <SignInForm />
    </AuthCenteredLayout>
  );
}
```

| 屬性 | 型別 | 預設值 |
| ---- | ---- | ------- |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `maxWidth` | `number \| string` | `420` |
| `sx` | `SxProps<Theme>` | — |

搭配元件：`AuthCenteredContent` —— 獨立的卡片包裹元件（`children`、`maxWidth = 420`、`sx`），可用於組合您自己的置中外殼。

### `<AuthSplitLayout>` {#authsplitlayout}

分割畫面：左側為品牌插圖窗格（於 `md` 以下隱藏），右側為表單。頁首內建說明連結。

```tsx
import { AuthSplitLayout } from '@omnitron-dev/prism/layouts';

function SignInPage() {
  return (
    <AuthSplitLayout
      logo={<Logo />}
      title="Welcome to Platform"
      subtitle="Sign in to continue to your dashboard"
      illustration={<img src="/auth-illustration.svg" alt="" />}
    >
      <SignInForm />
    </AuthSplitLayout>
  );
}
```

| 屬性 | 型別 | 預設值 |
| ---- | ---- | ------- |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `title` | `string` | `'Welcome'` |
| `subtitle` | `string` | — |
| `illustration` | `ReactNode` | — |
| `showHelp` | `boolean` | `true` |
| `helpUrl` | `string` | `'/help'` |
| `helpText` | `string` | `'Need help?'` |
| `settingsButton` | `ReactNode` | — |
| `maxWidth` | `number \| string` | `480` |
| `illustrationSx` | `SxProps<Theme>` | — |
| `sx` | `SxProps<Theme>` | — |

插圖窗格會在 `md` 中斷點以下隱藏；此時表單將佔滿全寬。搭配元件 `AuthSplitIllustration`（`title` / `subtitle` / `illustration` / `sx`）與 `AuthSplitContent`（`children` / `maxWidth` / `sx`）可讓您組裝自訂的分割版面。

### `<AuthSimpleLayout>` {#authsimplelayout}

僅包含說明連結頁首的極簡外殼——適用於錯誤頁面（404 / 500）、維護頁面或精簡型驗證表單。

```tsx
import { AuthSimpleLayout } from '@omnitron-dev/prism/layouts';

function NotFoundPage() {
  return (
    <AuthSimpleLayout logo={<Logo />} compact>
      <NotFoundContent />
    </AuthSimpleLayout>
  );
}
```

| 屬性 | 型別 | 預設值 |
| ---- | ---- | ------- |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `showHelp` | `boolean` | `true` |
| `helpUrl` | `string` | `'/help'` |
| `helpText` | `string` | `'Need help?'` |
| `settingsButton` | `ReactNode` | — |
| `compact` | `boolean` | `false` |
| `maxWidth` | `Breakpoint \| false` | `'lg'` |
| `sx` | `SxProps<Theme>` | — |

啟用 `compact` 時，內容會置中於 `448px` 寬的欄位中；否則會填滿 `<Container maxWidth={maxWidth}>`。搭配元件：`SimpleCompactContent`（`children` / `sx`）可單獨作為精簡包裹元件使用。

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout` 會為您掛載 `LayoutProvider`。只有當您使用基礎元件建構自訂儀表板風格外殼，且需要存取版面設定與導覽狀態時，才需要直接使用它。

```tsx
import { LayoutProvider, useLayoutContext } from '@omnitron-dev/prism/layouts';

<LayoutProvider initialConfig={{ navigationMenuType: 'combo' }} persistKey="admin">
  <CustomShell />
</LayoutProvider>
```

| 屬性 | 型別 | 預設值 |
| ---- | ---- | ------- |
| `children` | `ReactNode` | — |
| `initialConfig` | `Partial<LayoutConfig>` | — |
| `persistKey` | `string` | — |

`LayoutConfig` 包含：`navigationMenuType`（`'sidenav' \| 'topnav' \| 'combo'`）、`sidenavVariant`（`'default' \| 'mini' \| 'stacked'`）、`sidenavCollapsed`、`topnavVariant`、`navColor`（`'default' \| 'vibrant' \| 'integrate'`）、`drawerOpen`、`drawerWidth` 與 `compactLayout`。

### Hooks {#hooks}

| Hook | 回傳值 |
| ---- | ------- |
| `useLayoutContext()` | 完整 context：`config`、`isMobile`、`setConfig`、`toggleDrawer`、`toggleSidenavCollapse`、`setNavigationMenuType`、`setSidenavVariant`、`setNavColor`、`openItems` / `toggleItem` / `isItemOpen` / `setOpenItems`、`isNavItemActive`、`isNestedItemActive`。在 `LayoutProvider` 外部呼叫時會擲出錯誤。 |
| `useLayoutConfig()` | 僅包含目前的 `LayoutConfig`。 |
| `useSidenavVisible()` | 當設定為 `'sidenav'` / `'combo'` 時回傳 `true`。 |
| `useTopnavVisible()` | 當設定為 `'topnav'` / `'combo'` 時回傳 `true`。 |
| `useNavActive(pathname)` | 回傳指定路徑名稱的 `{ isItemActive, isNestedActive }`（請傳入您路由器中的 `useLocation().pathname`）。 |

```tsx
import { useLayoutContext } from '@omnitron-dev/prism/layouts';

function CollapseToggle() {
  const { config, toggleSidenavCollapse } = useLayoutContext();
  return (
    <IconButton onClick={toggleSidenavCollapse}>
      {config.sidenavCollapsed ? <MenuOpenIcon /> : <MenuIcon />}
    </IconButton>
  );
}
```

## 核心基礎元件（自訂外殼） {#core-primitives-custom-shells}

<PrismExample example="doc-layout" hydrate="visible" locale="zh-tw" />

當現有的預設外殼都不適用時，可以使用核心基礎元件自行組合。沒有 `<CoreLayout>` 元件 —— `LayoutSection` 是根容器，`HeaderSection` 是支援插槽的頁首，而 `MainSection` 則是帶有內距的 `<main>`。

```tsx
import {
  LayoutSection,
  MainSection,
  HeaderSection,
  Sidenav,
} from '@omnitron-dev/prism/layouts';

function CustomShell() {
  return (
    <LayoutSection
      headerSection={
        <HeaderSection
          slots={{ leftArea: <Logo />, rightArea: <UserMenu user={user} /> }}
        />
      }
      sidebarSection={<Sidenav navData={navData} />}
      footerSection={<Footer />}
    >
      <MainSection>
        <Outlet />
      </MainSection>
    </LayoutSection>
  );
}
```

### `LayoutSection` {#layoutsection}

| 屬性 | 型別 | 備註 |
| ---- | ---- | ---- |
| `headerSection` | `ReactNode` | 渲染於頂部 |
| `sidebarSection` | `ReactNode` | 存在時會渲染為 flex 側邊欄與主內容列 |
| `footerSection` | `ReactNode` | 渲染於主欄底部 |
| `children` | `ReactNode` | 主要內容 |
| `cssVars` | `Record<string, string \| number>` | 覆寫版面配置 CSS 變數 |
| `sx` | `SxProps<Theme>` | — |

`MainSection` 僅接受 `children` 與 `sx`（帶有內距的 `<main>` flex 欄）。

### `HeaderSection` {#headersection}

具備捲動模糊／陰影立體效果的黏性（sticky）插槽式 `AppBar`。在內部由儀表板與分割／簡易驗證版面配置使用，亦可單獨使用。

| 屬性 | 型別 | 預設值 | 備註 |
| ---- | ---- | ------ | ---- |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | 每個插槽的 `SxProps` + `container` + `toolbar` | — | 為各個插槽、容器或工具列設定樣式 |
| `disableSticky` | `boolean` | `false` | 使用 `position="static"` |
| `disableOffset` | `boolean` | `false` | 停用捲動模糊背景層 |
| `disableElevation` | `boolean` | `false` | 停用捲動陰影 |
| `containerized` | `boolean` | `false` | 使用最大寬度的 `Container` 包覆工具列 |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | 啟用 `containerized` 時的容器寬度 |
| `sx` | `SxProps<Theme>` | — | — |

搭配使用的 `HeaderToolbar`（`children` / `sx`）則是未包含 `AppBar` 外層包裝的純工具列。

### `UserMenu` {#usermenu}

以頭像觸發的帳號下拉選單，專為頁首的 `rightArea` 設計。

```tsx
import { UserMenu } from '@omnitron-dev/prism/layouts';

<UserMenu
  user={{ name: 'Ada Lovelace', email: 'ada@example.com', role: 'Admin' }}
  menuItems={[
    { key: 'profile', label: 'Profile', onClick: goToProfile },
    { key: 'logout', label: 'Sign out', destructive: true, onClick: signOut },
  ]}
  showEmail
/>
```

| 屬性 | 型別 | 預設值 |
| ---- | ---- | ------ |
| `user` | `UserMenuUser` (`{ name; email?; avatarUrl?; role? }`) | —（必填） |
| `menuItems` | `UserMenuItem[]` | — |
| `header` / `footer` | `ReactNode` | — |
| `avatarSize` | `'small' \| 'medium' \| 'large'` | `'medium'` |
| `showEmail` | `boolean` | `true` |
| `showRole` | `boolean` | `false` |
| `sx` / `popoverSx` | `SxProps<Theme>` | — |
| `onOpen` / `onClose` | `() => void` | — |

每個 `UserMenuItem` 的結構為 `{ key, label, icon?, onClick?, destructive?, disabled?, dividerAfter? }`。

## 在單一應用程式中混用版面配置 {#mixing-layouts-in-one-app}

版面配置本質上只是路由元素包裝器——其餘部分交由 react-router 7 處理即可。使用來自 `@omnitron-dev/prism/auth`（或 `@omnitron-dev/prism/blocks`）的 `AuthGuard` 與 `GuestGuard` 時，請傳入您的 `useAuth` hook；若改為從 `@omnitron-dev/netron-react/auth` 匯入已綁定 context 的 guard，則會自動從 `<AuthProvider>` 讀取 `useAuth`：

```tsx
<Routes>
  {/* Auth flow */}
  <Route
    element={
      <GuestGuard useAuth={useAuth}>
        <AuthCenteredLayout logo={<Logo />}>
          <Outlet />
        </AuthCenteredLayout>
      </GuestGuard>
    }
  >
    <Route path="/sign-in" element={<SignInForm />} />
    <Route path="/sign-up" element={<SignUpForm />} />
  </Route>

  {/* Authenticated app */}
  <Route element={<AuthGuard useAuth={useAuth}><ConsoleShell /></AuthGuard>}>
    <Route path="/dashboard" element={<DashboardPage />} />
    <Route path="/apps" element={<AppsPage />} />
  </Route>

  {/* Error pages */}
  <Route path="*" element={<AuthSimpleLayout logo={<Logo />} compact><NotFound /></AuthSimpleLayout>} />
</Routes>
```

（`ConsoleShell` 即為本頁頂端所示的 `DashboardLayout` 包裝器；它會為相符的子路由渲染 `<Outlet />`。）

## 延伸閱讀 {#see-also}

- [區塊 (Blocks)](./blocks.md) — 常置於版面配置內的複合元件
- [元件目錄](./components.md) — 用於自訂版面配置的元件
- [佈景主題](./theme.md) — 密度與間距 token
