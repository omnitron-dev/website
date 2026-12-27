---
sidebar_position: 4
id: "zh-tw/frontend/prism/layouts"
slug: "/zh-tw/docs/frontend/prism/layouts"
title: "版面配置"
description: "DashboardLayout、三種驗證版面配置與核心版面配置基本元件。"
locale: "zh-tw"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "038d045f41720dd7"
---

# 版面配置 {#layouts}

版面配置是頁面外殼（page-shell）元件——它們負責管理頁面外框（側邊欄、頁首、頁尾），並將您的路由內容（通常是 react-router 的 `<Outlet />`）嵌入其中。

所有項目皆位於**單一**子路徑 `@omnitron-dev/prism/layouts` 之下。並**沒有** `/layouts/dashboard`、`/layouts/auth` 或 `/layouts/core` 這類深層匯入路徑——套件的 `exports` 對應表僅宣告了 `./layouts`，因此深層匯入無法被解析。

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
| ------ | ---- |
| `DashboardLayout` | 完整應用程式外殼 — 側邊導覽列 / 頂部導覽列 / 組合模式 + 頁首 + 內容區 |
| `DashboardContent` | 供儀表板 `<main>` 內部使用的內距內容包裝器 |
| `PanelLayout` / `SidebarToggle` | 具備獨立收合狀態與共用邊緣控制項的巢狀導覽 |
| `Sidenav` / `MobileSidenav` | 桌面版 / 行動版側邊欄（由 `DashboardLayout` 渲染） |
| `AuthCenteredLayout` | 置中卡片式驗證外殼（登入 / 註冊 / 重設） |
| `AuthSplitLayout` | 分割畫面式驗證外殼（插圖 + 表單） |
| `AuthSimpleLayout` | 極簡驗證 / 錯誤 / 維護頁面外殼 |
| `LayoutProvider` | 持有版面配置設定與導覽狀態的 Context 提供者 |
| `LayoutSection` / `MainSection` | 用於自訂外殼的結構基本元件 |
| `HeaderSection` / `HeaderToolbar` | 基於插槽的固定式頁首（sticky header） |
| `UserMenu` | 供頁首 `rightArea` 使用的頭像觸發帳戶下拉選單 |

並**沒有**單一的 `<AuthLayout>` 元件（僅有 `AuthLayoutProps` / `AuthLayoutVariant` _型別_），也**沒有** `<CoreLayout>`——極簡外殼是由 `LayoutSection` + `HeaderSection` 組合而成，或者您可以直接使用 `AuthSimpleLayout`。

## 使用 `<PanelLayout>` 建立次要導覽 {#secondary-navigation-with-panellayout}

在單一應用程式的 `DashboardLayout` 內部放置 `PanelLayout`，可用於呈現語料庫內容、文件導覽、圖譜索引或管理工具。每個面板皆可獨立收合。當面板收合或其行動版抽屜（drawer）開啟時，主編輯器仍會保持掛載（mounted）狀態。將面板以函式形式渲染，即可在保留相同元件及其狀態的同時提供精簡導覽（compact navigation）。一般的 React 節點在收合時會維持掛載但隱藏顯示；行動版抽屜在開關之間也會保留其內容主體。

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

`PanelLayout` 不需要搭配路由器（router）。`navigationKey` 會在宿主變更選取項目後關閉行動版抽屜；基於路由的應用程式可傳入 `useLocation().key`。此設定不會重設桌面版的偏好設定。請為應用程式側邊欄與各類巢狀面板分別使用不同的 `persistKey` 值。預設桌面版斷點為 `md`，展開寬度為 264 px，固定偏移量（sticky offset）為 88 px。精簡側邊軌（compact rail）寬度為 64 px，且兩種模式下的高度相同：預設為 `calc(100dvh - (offset + 24px))`。對於圖譜等嵌入式表面，可覆寫 `height`，並視需要調整 `collapsedWidth`、`layoutQuery`、`width`、`offset` 與 `sx`。`DocSidebar` 支援 `compact`、完整的工具提示／無障礙標籤、目前作用中目的地識別，以及選用的項目 `shortLabel` 值。當需要保留輸入狀態時，請將輔助搜尋控制項隱藏而非卸載（unmount）。儀表板與巢狀面板共用 `SidebarToggle` 及具備主題樣式的 `Scrollbar`；捲軸樣式亦會透過 Prism 的 CSS baseline 套用至巢狀溢出區域。在精細指標裝置（如滑鼠）上，捲軸滑塊會在指標懸停或區域內取得鍵盤焦點時顯現，且不會改變版面配置；觸控輸入會持續顯示原生控制項；強制色彩模式（forced-colors mode）則會保留原生色彩與尺寸。

它使用原生的 MUI 控制項與共用的 Prism 設定儲存區（settings store），包含其儲存失敗備援機制。跨越行動版斷點時，面板主體可能會重新掛載；請將需要持久保存的草稿與搜尋狀態提升至所屬功能層級中管理。

`DashboardLayout.labels` 可將開啟／關閉導覽、收合／展開、主要地標（main landmark）及跳至主內容連結（skip link）進行在地化。`slotProps.main.id` 與 `className` 可與應用程式的焦點控制及片段導覽（fragment navigation）整合。其行動版抽屜會在實際發生路由導覽時關閉；收合後的目的地項目仍會保留無障礙名稱與 `aria-current` 值。公開網站與工作區應渲染各自獨立的外殼，而不應將完整應用程式置於受限的行銷頁面容器之中。

## `<DashboardLayout>` {#dashboardlayout}

管理員／維運主控台外殼。它會將子元件包裝在 [`LayoutProvider`](#layoutprovider) 中，並根據 `initialConfig.navigationMenuType`（預設為 `'sidenav'`）渲染頁首以及側邊導覽列（sidenav）、頂部導覽列（topnav）或兩者兼具。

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
      {
        id: 'infrastructure',
        title: 'Infrastructure',
        icon: <GridIcon />,
        children: [
          { id: 'containers', title: 'Containers', path: '/containers' },
          { id: 'nodes', title: 'Nodes', path: '/nodes' },
        ],
      },
      {
        id: 'settings',
        title: 'Settings',
        path: '/settings',
        icon: <CogIcon />,
        allowedRoles: ['admin'],
      },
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

針對終端機、編輯器與基礎設施主控台，請設定 `contentMode="workspace"`。該外殼會使用 `100dvh`，將頁首與頁尾維持在可用高度內，並將主區域設為 `minHeight: 0` 與隱藏溢出內容。子元件應使用 flex 尺寸配置並搭配 `minHeight: 0` 與 `minWidth: 0`，由負責該區域的面板自行處理捲動。若要在同一個外殼中捲動一般頁面，請使用 `slotProps={{ main: { sx: { overflowY: 'auto' } } }}`。預設的 `document` 模式則會為其他應用程式保留正常的整頁捲動行為。

### Props {#props}

| 屬性 | 型別 | 預設值 | 備註 |
| ---- | ---- | ------ | ---- |
| `children` | `ReactNode` | — | 頁面內容（您的 `<Outlet />`） |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | 文件流模式，或由各面板自行管理捲動的視埠受限外殼 |
| `navData` | `LayoutNavData` | — | 導覽樹 — `LayoutNavSection[]`（見下文） |
| `headerSlots` | `HeaderSlots` | — | 各插槽的頁首內容（`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`） |
| `logo` | `ReactNode` | — | 顯示於側邊導覽列（以及行動版頁首左側插槽）的標誌 |
| `footer` | `ReactNode` | — | 渲染於主欄位底部的頁尾 |
| `sidenavFooter` | `ReactNode` | — | 固定顯示於側邊導覽列內部的頁尾內容 |
| `layoutQuery` | `Breakpoint` | `'lg'` | 顯示桌面版側邊導覽列並隱藏行動版抽屜／選單按鈕的斷點（含以上） |
| `initialConfig` | `Partial<LayoutConfig>` | — | 初始版面配置設定（導覽類型、側邊欄變體、導覽色彩等） |
| `persistKey` | `string` | — | 設定後，側邊導覽列的收合狀態會以此鍵值持久化至 `localStorage`。請為每個版面配置使用唯一鍵值（例如 `'main'`、`'admin'`） |
| `slotProps` | `{ header?, main? }` | — | `header` 會轉發至 `HeaderSection`；`main` 接受 `{ sx, disablePadding, maxWidth }` |

這裡**沒有** `brand` / `navItems` / `topRight` / `topLeft` / `sidebarWidth` / `defaultCollapsed` / `persistCollapse` / `showBreadcrumbs` / `userRoles` 這些 prop。頁首是透過 `headerSlots` 組合；標誌透過 `logo` 傳入；導覽使用 `navData`；而導覽項目的可見性則是針對個別項目以 `allowedRoles` / `allowedPermissions` 表達（請參閱 [`LayoutNavItem`](#layoutnavitem)）。

:::note{title="行動版選單按鈕為自動產生"}
當側邊導覽列處於啟用狀態時，`DashboardLayout` 會在低於 `layoutQuery` 斷點時自動於頁首 `leftArea` 插入一個漢堡選單 `<IconButton>`（用於切換行動版抽屜）。您無需自行新增——任何您傳入 `headerSlots.leftArea` 的內容都會渲染在該按鈕**之後**。
:::

### `LayoutNavData` {#layoutnavdata}

導覽資料是一組**區段（sections）**清單，每個區段可包含選用的子標題以及一組項目清單：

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

側邊欄與頂部導覽列會高亮度標示目前路徑所對應的區段。自 Prism 0.4.15 起，內部連結可帶有篩選參數或片段識別碼，且仍能將其所屬區段標記為作用中。例如，指向 `/projects/reports/apps?stack=dev` 的連結在瀏覽 `/projects/reports/apps/dev/api` 時仍會保持高亮度標示。

- **精確比對（Exact match）**會在移除查詢字串、片段與結尾斜線後，比較路徑區段。
- **`deepMatch`** 預設亦會比對子路徑。在工作區總覽頁面可設定 `deepMatch: false`，讓使用者開啟子區段時將高亮度標示移動至該子區段。
- **`selectionPrefix`** 可為替代 URL 新增字面（literal）前綴。位於 `/communities` 的項目可設定 `selectionPrefix: '/c/'`，以便在 `/c/opensource` 時保持作用中狀態。結尾的斜線可將此前綴與 `/calendar` 區分開來。

具有 `children` 的項目會渲染為行內可展開的群組；當其任一後代項目處於作用中狀態時，父項目會維持高亮度標示。

### 行為特性 {#behaviour}

- **導覽類型** — `initialConfig.navigationMenuType` 可選擇 `'sidenav'`（預設）、`'topnav'` 或 `'combo'`（兩者並用）。`sidenav` 與 `combo` 會渲染 `Sidenav` + `MobileSidenav`；`topnav` 與 `combo` 會渲染 `Topnav` 導覽列。
- **側邊導覽列變體** — `initialConfig.sidenavVariant` 可設為 `'default'`、`'mini'` 或 `'stacked'`；寬度來自 `DRAWER_WIDTHS`（`full: 280`、`mini: 73`、`stackedExpanded: 300`、`stackedCollapsed: 72`）。
- **響應式設計** — 在 `layoutQuery` 斷點及以上時會顯示桌面版 `Sidenav`，並將主內容依抽屜寬度進行偏移；低於該斷點時，側邊欄會轉為 `MobileSidenav` 抽屜，由自動插入的頁首選單按鈕切換開關。
- **收合狀態持久化** — 切換收合狀態會依 `persistKey` 持久化至設定儲存區（並於掛載時還原）。若未提供 `persistKey`，收合狀態僅保留於記憶體中。
- **無障礙支援** — 會渲染指向 `#main-content` 的 `SkipLink`、`role="main"` 地標，以及頁首／導覽列的 ARIA 標籤。

### `DashboardContent` {#dashboardcontent}

供渲染於儀表板 `<main>` 內部的內容使用之選用內距包裝器（當您未傳入 `slotProps.main` 時相當實用）：

```tsx
import { DashboardContent } from '@omnitron-dev/prism/layouts';

<DashboardContent maxWidth="xl">
  <PageHeader title="Apps" />
  <AppsTable />
</DashboardContent>
```

| 屬性 | 型別 | 預設值 |
| ---- | ---- | ------ |
| `children` | `ReactNode` | — |
| `disablePadding` | `boolean` | `false` |
| `maxWidth` | `Breakpoint \| false` | — |
| `sx` | `SxProps<Theme>` | — |

### 版面配置密度 {#layout-density}

密度（Density）是 Prism 設定儲存區中的一項設定，而非版面配置 prop——請使用 `useSettingsStore` 讀寫該設定：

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

`ComponentDensity` 為 `'compact' | 'standard' | 'comfortable'`。表格、清單與表單會透過主題間距 Token 自動回應此設定。

## 驗證版面配置 {#auth-layouts}

共有三種驗證頁面外殼。它們共用相同的說明連結頁首模式，但在表單的外框呈現方式上有所不同。這三者皆不需要 `LayoutProvider`。

### `<AuthCenteredLayout>` {#authcenteredlayout}

在柔和漸層背景上呈現置中卡片式表單——為登入 / 註冊 / 重設密碼 / 驗證頁面的預設選擇。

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
| ---- | ---- | ------ |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `maxWidth` | `number \| string` | `420` |
| `sx` | `SxProps<Theme>` | — |

搭配元件：`AuthCenteredContent` — 一個獨立的卡片包裝器（`children`、`maxWidth = 420`、`sx`），可用於組合您自己的置中外殼。

### `<AuthSplitLayout>` {#authsplitlayout}

分割畫面配置：左側為品牌插圖窗格（低於 `md` 斷點時隱藏），右側為表單。頁首內建說明連結。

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
| ---- | ---- | ------ |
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

插圖窗格在低於 `md` 斷點時會隱藏；屆時表單將佔滿完整寬度。搭配元件 `AuthSplitIllustration`（`title` / `subtitle` / `illustration` / `sx`）與 `AuthSplitContent`（`children` / `maxWidth` / `sx`）可讓您組裝自訂的分割版面。

### `<AuthSimpleLayout>` {#authsimplelayout}

僅含說明連結頁首的極簡外殼——適用於錯誤頁面（404 / 500）、維護頁面或精簡型驗證表單。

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
| ---- | ---- | ------ |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `showHelp` | `boolean` | `true` |
| `helpUrl` | `string` | `'/help'` |
| `helpText` | `string` | `'Need help?'` |
| `settingsButton` | `ReactNode` | — |
| `compact` | `boolean` | `false` |
| `maxWidth` | `Breakpoint \| false` | `'lg'` |
| `sx` | `SxProps<Theme>` | — |

啟用 `compact` 時，內容會置中於 `448px` 的欄位內；否則將填滿 `<Container maxWidth={maxWidth}>`。搭配元件：`SimpleCompactContent`（`children` / `sx`），可單獨用作精簡版內容包裝器。

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout` 會為您掛載 `LayoutProvider`。僅當您使用基礎元件建置自訂的儀表板風格外殼，且需要存取版面配置設定與導覽狀態時，才需要直接使用它。

```tsx
import { LayoutProvider, useLayoutContext } from '@omnitron-dev/prism/layouts';

<LayoutProvider initialConfig={{ navigationMenuType: 'combo' }} persistKey="admin">
  <CustomShell />
</LayoutProvider>
```

| 屬性 | 型別 | 預設值 |
| ---- | ---- | ------ |
| `children` | `ReactNode` | — |
| `initialConfig` | `Partial<LayoutConfig>` | — |
| `persistKey` | `string` | — |

`LayoutConfig` 包含：`navigationMenuType`（`'sidenav' \| 'topnav' \| 'combo'`）、`sidenavVariant`（`'default' \| 'mini' \| 'stacked'`）、`sidenavCollapsed`、`topnavVariant`、`navColor`（`'default' \| 'vibrant' \| 'integrate'`）、`drawerOpen`、`drawerWidth` 以及 `compactLayout`。

### Hooks {#hooks}

| Hook | 回傳值 |
| ---- | ------ |
| `useLayoutContext()` | 完整 context：`config`、`isMobile`、`setConfig`、`toggleDrawer`、`toggleSidenavCollapse`、`setNavigationMenuType`、`setSidenavVariant`、`setNavColor`、`openItems` / `toggleItem` / `isItemOpen`、`isNavItemActive`、`isNestedItemActive`。在 `LayoutProvider` 外部呼叫時會拋出錯誤。 |
| `useLayoutConfig()` | 僅包含目前的 `LayoutConfig`。 |
| `useSidenavVisible()` | 當設定為 `'sidenav'` / `'combo'` 時回傳 `true`。 |
| `useTopnavVisible()` | 當設定為 `'topnav'` / `'combo'` 時回傳 `true`。 |
| `useNavActive(pathname)` | 指定路徑名稱的 `{ isItemActive, isNestedActive }`（請從您的路由器傳入 `useLocation().pathname`）。 |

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

當沒有預建外殼符合需求時，可使用核心基礎元件自行組合。這裡沒有 `<CoreLayout>`——`LayoutSection` 是根容器、`HeaderSection` 是插槽式頁首，而 `MainSection` 則是帶有內距的 `<main>`。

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

具有捲動模糊與陰影效果的固定式、插槽式 `AppBar`。由儀表板與分割／簡易驗證版面配置內部使用，也可獨立使用。

| 屬性 | 型別 | 預設值 | 備註 |
| ---- | ---- | ------ | ---- |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | 各插槽的 `SxProps` 與 `container` | — | 設定各插槽的樣式 |
| `disableSticky` | `boolean` | `false` | 使用 `position="static"` |
| `disableOffset` | `boolean` | `false` | 停用捲動模糊背景層 |
| `disableElevation` | `boolean` | `false` | 停用捲動陰影 |
| `containerized` | `boolean` | `false` | 將工具列包在最大寬度的 `Container` 中 |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | 啟用 `containerized` 時的容器寬度 |
| `sx` | `SxProps<Theme>` | — | — |

搭配使用的 `HeaderToolbar`（`children` / `sx`）是不含 `AppBar` 包裝層的純工具列。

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
| `showEmail` | `boolean` | — |
| `showRole` | `boolean` | — |
| `sx` / `popoverSx` | `SxProps<Theme>` | — |
| `onOpen` / `onClose` | `() => void` | — |

每個 `UserMenuItem` 的結構為 `{ key, label, icon?, onClick?, destructive?, disabled?, dividerAfter? }`。

## 在單一應用程式中混用版面配置 {#mixing-layouts-in-one-app}

版面配置只是路由元素的包裝元件——其餘交由 react-router 7 處理即可：

```tsx
<Routes>
  {/* Auth flow */}
  <Route element={<GuestGuard><AuthCenteredLayout logo={<Logo />}><Outlet /></AuthCenteredLayout></GuestGuard>}>
    <Route path="/sign-in" element={<SignInForm />} />
    <Route path="/sign-up" element={<SignUpForm />} />
  </Route>

  {/* Authenticated app */}
  <Route element={<AuthGuard><ConsoleShell /></AuthGuard>}>
    <Route path="/dashboard" element={<DashboardPage />} />
    <Route path="/apps" element={<AppsPage />} />
  </Route>

  {/* Error pages */}
  <Route path="*" element={<AuthSimpleLayout logo={<Logo />} compact><NotFound /></AuthSimpleLayout>} />
</Routes>
```

（`ConsoleShell` 即為本頁頂端所示的 `DashboardLayout` 包裝元件；它會為符合的子路由渲染 `<Outlet />`。）

## 延伸閱讀 {#see-also}

- [區塊](./blocks.md) — 常置於版面配置內的組合元件
- [元件目錄](./components.md) — 用於自訂版面配置的元件
- [佈景主題](./theme.md) — 密度與間距權杖
