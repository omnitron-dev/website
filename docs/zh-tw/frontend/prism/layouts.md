---
sidebar_position: 4
id: "zh-tw/frontend/prism/layouts"
slug: "/zh-tw/docs/frontend/prism/layouts"
title: "版面配置"
description: "DashboardLayout、三種驗證版面配置，以及核心版面配置基礎元件。"
locale: "zh-tw"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "e72c28bc12391b0b"
---

# 版面配置 {#layouts}

版面配置（Layout）屬於頁面外殼元件，負責管理頁面外框（側邊欄、頁首、頁尾），並將路由內容嵌入插槽中（通常為 react-router 的 `<Outlet />`）。

所有項目皆位於**單一**子路徑 `@omnitron-dev/prism/layouts` 之下。並**沒有** `/layouts/dashboard`、`/layouts/auth` 或 `/layouts/core` 等深層匯入路徑 — 套件的 `exports` 對應表僅宣告了 `./layouts`，因此深層匯入無法解析。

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
| `DashboardLayout` | 完整應用程式外殼 — 側邊導覽列 / 頂部導覽列 / 組合式導覽 + 頁首 + 內容區 |
| `DashboardContent` | 具備內距的內容包裝容器，用於儀表板 `<main>` 內部 |
| `PanelLayout` / `SidebarToggle` | 具備獨立收合狀態與共用邊緣控制項的巢狀導覽 |
| `Sidenav` / `MobileSidenav` | 桌面版 / 行動版側邊欄（由 `DashboardLayout` 渲染） |
| `AuthCenteredLayout` | 卡片置中式驗證外殼（登入 / 註冊 / 重設密碼） |
| `AuthSplitLayout` | 分割畫面式驗證外殼（插圖 + 表單） |
| `AuthSimpleLayout` | 極簡驗證 / 錯誤 / 維護頁面外殼 |
| `LayoutProvider` | 保存版面設定與導覽狀態的 Context 提供者 |
| `LayoutSection` / `MainSection` | 用於自訂外殼的結構基礎元件 |
| `HeaderSection` / `HeaderToolbar` | 支援插槽的黏性頁首 |
| `UserMenu` | 用於頁首 `rightArea`、以頭像觸發的帳號下拉選單 |

並**沒有**單一的 `<AuthLayout>` 元件（僅提供 `AuthLayoutProps` / `AuthLayoutVariant` _型別_），也**沒有** `<CoreLayout>` — 最簡外殼是由 `LayoutSection` 與 `HeaderSection` 組合而成，或者您也可以直接使用 `AuthSimpleLayout`。

## 使用 `<PanelLayout>` 建立次要導覽 {#secondary-navigation-with-panellayout}

在應用程式中使用單一 `DashboardLayout`，並於其中置入 `PanelLayout`，以呈現語料庫內容、文件導覽、圖形索引或管理工具。每個面板皆可獨立收合。當面板收合或行動版抽屜開啟時，主編輯器仍會維持掛載狀態。將面板以函式形式渲染，可在保留相同元件及其狀態的同時提供精簡導覽。一般的 React 節點在收合時會保持掛載但予以隱藏。行動版抽屜在開合之間會保留其主體內容。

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

`PanelLayout` 不需要路由器即可運作。當宿主變更選取項目後，`navigationKey` 會關閉行動版抽屜；以路由為基礎的應用程式可以傳入 `useLocation().key`。這不會重設桌面版的偏好設定。請為應用程式側邊欄與各類巢狀面板指定不同的 `persistKey` 值。預設的桌面版斷點為 `md`，展開寬度為 264 px，黏性偏移量為 88 px。精簡導覽列寬度為 64 px。兩種模式下的高度相同：預設為 `calc(100dvh - (offset + 24px))`。針對圖表等內嵌表面可覆寫 `height`，並可依需求覆寫 `collapsedWidth`、`layoutQuery`、`width`、`offset` 與 `sx`。`DocSidebar` 支援 `compact`、完整的工具提示與無障礙標籤、目前作用中目的地的識別，以及選用的項目 `shortLabel` 值。當需要保留輔助搜尋控制項的輸入狀態時，請將其隱藏而非卸載。儀表板與巢狀面板共用 `SidebarToggle` 與套用主題的 `Scrollbar`；捲軸樣式亦會透過 Prism 的 CSS baseline 套用至巢狀溢出區域。在使用精細指標裝置時，滑動塊會在滑鼠懸停或區域內取得鍵盤焦點時顯示，且不會改變版面配置。觸控輸入會保持原生控制項可見；強制色彩模式（forced-colors mode）則會保留原生色彩與尺寸。

此元件使用原生 MUI 控制項與共用的 Prism 設定存放區（settings store），包含其儲存失敗時的備援機制。跨越行動版斷點時，面板主體可能會重新掛載；請將需要持久保存的草稿與搜尋狀態提升至所屬的功能模組中管理。

`DashboardLayout.labels` 可將開啟／關閉導覽、收合／展開、主要地標（main landmark）與跳轉連結（skip link）進行在地化。`slotProps.main.id` 與 `className` 可與應用程式的焦點管理及片段導覽整合。行動版抽屜會在實際發生路由導覽時關閉；收合狀態下的目的地仍會保留無障礙名稱與 `aria-current` 值。公開網站與工作區應各自渲染獨立的外殼，而非將完整應用程式置於受限的行銷容器內。

## `<DashboardLayout>` {#dashboardlayout}

管理員／操作員主控台外殼。它會將子元件包裝在 [`LayoutProvider`](#layoutprovider) 中，並渲染頁首以及側邊導覽列、頂部導覽列或兩者兼具 — 由 `initialConfig.navigationMenuType` 控制（預設為 `'sidenav'`）。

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

針對終端機、編輯器與基礎設施主控台，請設定 `contentMode="workspace"`。此外殼會使用 `100dvh`，將頁首與頁尾維持在可用高度內，並為主要區域設定 `minHeight: 0` 與隱藏溢出（hidden overflow）。子元件應使用具備 `minHeight: 0` 與 `minWidth: 0` 的彈性尺寸（flex sizing）；並將捲動行為交由負責的面板處理。若要在同一外殼中捲動一般頁面，請使用 `slotProps={{ main: { sx: { overflowY: 'auto' } } }}`。預設的 `document` 模式則為其他應用程式保留正常的頁面捲動行為。

### 屬性（Props） {#props}

| 屬性 | 型別 | 預設值 | 備註 |
| ---- | ---- | ------- | ----- |
| `children` | `ReactNode` | — | 頁面內容（您的 `<Outlet />`） |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | 文件流模式，或由面板各自管理捲動的視埠受限外殼 |
| `navData` | `LayoutNavData` | — | 導覽樹狀結構 — `LayoutNavSection[]`（見下文） |
| `headerSlots` | `HeaderSlots` | — | 各插槽的頁首內容（`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`） |
| `logo` | `ReactNode` | — | 顯示於側邊導覽列（以及行動版頁首左側插槽）的標誌 |
| `footer` | `ReactNode` | — | 渲染於主欄位底部 |
| `sidenavFooter` | `ReactNode` | — | 固定顯示於側邊導覽列內部的頁尾內容 |
| `layoutQuery` | `Breakpoint` | `'lg'` | 達到或高於此斷點時，顯示桌面版側邊導覽列並隱藏行動版抽屜與選單按鈕 |
| `initialConfig` | `Partial<LayoutConfig>` | — | 初始版面設定（導覽類型、側邊導覽列變體、導覽列色彩等） |
| `persistKey` | `string` | — | 設定後，側邊導覽列的收合狀態會以此鍵名持久儲存至 `localStorage`。請為每個版面配置使用唯一的鍵名（例如 `'main'`、`'admin'`） |
| `slotProps` | `{ header?, main? }` | — | `header` 會轉發給 `HeaderSection`；`main` 接受 `{ sx, disablePadding, maxWidth }` |

並**沒有** `brand`、`navItems`、`topRight`、`topLeft`、`sidebarWidth`、`defaultCollapsed`、`persistCollapse`、`showBreadcrumbs` 或 `userRoles` 等屬性。頁首透過 `headerSlots` 組合；標誌透過 `logo` 傳入；導覽使用 `navData`；而導覽項目的可見性則透過每個項目各自的 `allowedRoles` / `allowedPermissions` 來定義（請參閱 [`LayoutNavItem`](#layoutnavitem)）。

:::note{title="行動版選單按鈕會自動產生"}
當啟用側邊導覽列時，`DashboardLayout` 會在低於 `layoutQuery` 斷點的情況下，自動於頁首 `leftArea` 插入一個漢堡選單 `<IconButton>`（用於切換行動版抽屜）。您不需要手動新增 — 任何您傳入 `headerSlots.leftArea` 的內容都會渲染在該按鈕**之後**。
:::

### `LayoutNavData` {#layoutnavdata}

導覽結構由一組**區段（section）**清單組成，每個區段包含一個選用的子標題以及一組項目清單：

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

側邊欄與頂部導覽會將符合目前路徑名稱的區段反白顯示。自 Prism 0.4.15 起，內部連結即使帶有篩選參數或片段（fragment），仍可將其對應區段標記為作用中。例如，指向 `/projects/reports/apps?stack=dev` 的連結在瀏覽 `/projects/reports/apps/dev/api` 時仍會保持反白。

- **精確比對（Exact match）** 會在移除查詢字串、片段與結尾斜線後，比較路徑區段。
- **`deepMatch`** 預設也會比對子路徑。在工作區總覽項目上可設定 `deepMatch: false`，使開啟子區段時將反白狀態移至該子區段。
- **`selectionPrefix`** 為替代網址新增字面比對前綴。位於 `/communities` 的項目可以使用 `selectionPrefix: '/c/'`，使其在 `/c/opensource` 頁面保持作用中狀態。結尾的斜線可將此前綴與 `/calendar` 區分開來。

帶有 `children` 的項目會渲染為行內可展開群組；當其中一個子項目處於作用中狀態時，父項目會維持反白顯示。

### 行為特性 {#behaviour}

- **導覽類型** — `initialConfig.navigationMenuType` 可選擇 `'sidenav'`（預設）、`'topnav'` 或 `'combo'`（兩者兼具）。`sidenav` 與 `combo` 會渲染 `Sidenav` + `MobileSidenav`；`topnav` 與 `combo` 則會渲染 `Topnav` 導覽列。
- **側邊導覽列變體** — `initialConfig.sidenavVariant` 可設為 `'default'`、`'mini'` 或 `'stacked'`；寬度由 `DRAWER_WIDTHS` 決定（`full: 280`、`mini: 73`、`stackedExpanded: 300`、`stackedCollapsed: 72`）。
- **響應式設計** — 在達到或高於 `layoutQuery` 斷點時，會顯示桌面版 `Sidenav`，且主內容區會依據抽屜寬度進行偏移；低於該斷點時，側邊欄會轉換為 `MobileSidenav` 抽屜，由自動注入的頁首選單按鈕切換開合。`MobileSidenav` 會透過 `useTheme()` 解析斷點（同時相容於自訂主題與預設的 MUI 主題），並在視埠放寬至 `layoutQuery` 或路由變更時立即關閉任何開啟中的抽屜（`transitionDuration: 0`，並釋放其強制焦點鎖定與 body 捲動鎖定）。
- **收合狀態持久保存** — 切換收合狀態會以 `persistKey` 持久儲存至設定存放區（並於掛載時還原）。若未設定 `persistKey`，收合狀態僅保留於記憶體中。
- **無障礙支援** — 會渲染指向 `#main-content` 的 `SkipLink`、`role="main"` 地標，以及頁首／導覽的 ARIA 標籤。

### `DashboardContent` {#dashboardcontent}

用於儀表板 `<main>` 內部渲染內容的選用內距包裝容器（當您未傳入 `slotProps.main` 時相當實用）：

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

### 版面配置密度 {#layout-density}

密度（Density）是 Prism 設定存放區中的一項設定，而非版面配置屬性 — 請使用 `useSettingsStore` 讀取／寫入該設定：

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

`ComponentDensity` 的型別為 `'compact' | 'standard' | 'comfortable'`。表格、清單與表單會透過主題間距權杖（theme spacing tokens）對此設定作出回應。

## 驗證版面配置 {#auth-layouts}

驗證外殼共有三種。它們共用帶有說明連結的標頭模式，但表單的外框呈現方式各有不同。這三者皆不需要使用 `LayoutProvider`。

### `<AuthCenteredLayout>` {#authcenteredlayout}

在柔和漸層背景上置中顯示卡片表單——這是登入 / 註冊 / 重設密碼 / 驗證頁面的預設版面配置。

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

搭配元件：`AuthCenteredContent`——獨立的卡片包裝元件（`children`、`maxWidth = 420`、`sx`），可用於組合自訂的置中外殼。

### `<AuthSplitLayout>` {#authsplitlayout}

分割畫面：左側為品牌插圖面板（在 `md` 斷點以下隱藏），右側為表單。標頭中內建說明連結。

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

插圖面板在 `md` 斷點以下會隱藏；此時表單將佔滿整個寬度。搭配元件 `AuthSplitIllustration`（`title` / `subtitle` / `illustration` / `sx`）與 `AuthSplitContent`（`children` / `maxWidth` / `sx`）可讓您自行組裝客製化的分割畫面。

### `<AuthSimpleLayout>` {#authsimplelayout}

僅包含說明連結標頭的極簡外殼——適用於錯誤頁面（404 / 500）、維護頁面或精簡型驗證表單。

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

啟用 `compact` 時，內容會置中顯示於 `448px` 的欄寬中；否則會填滿 `<Container maxWidth={maxWidth}>`。搭配元件：`SimpleCompactContent`（`children` / `sx`），可單獨作為精簡版包裝元件使用。

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout` 會自動為您掛載 `LayoutProvider`。僅在您使用基礎元件建構自訂儀表板風格外殼，且需要存取版面設定與導覽狀態時，才需直接使用此元件。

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

`LayoutConfig` 包含以下欄位：`navigationMenuType`（`'sidenav' \| 'topnav' \| 'combo'`）、`sidenavVariant`（`'default' \| 'mini' \| 'stacked'`）、`sidenavCollapsed`、`topnavVariant`、`navColor`（`'default' \| 'vibrant' \| 'integrate'`）、`drawerOpen`、`drawerWidth` 與 `compactLayout`。

### Hooks {#hooks}

| Hook | 回傳值 |
| ---- | ---- |
| `useLayoutContext()` | 完整 context：`config`、`isMobile`、`setConfig`、`toggleDrawer`、`toggleSidenavCollapse`、`setNavigationMenuType`、`setSidenavVariant`、`setNavColor`、`openItems` / `toggleItem` / `isItemOpen`、`isNavItemActive`、`isNestedItemActive`。在 `LayoutProvider` 之外呼叫會擲出錯誤。 |
| `useLayoutConfig()` | 僅目前的 `LayoutConfig`。 |
| `useSidenavVisible()` | 當為 `'sidenav'` / `'combo'` 時回傳 `true`。 |
| `useTopnavVisible()` | 當為 `'topnav'` / `'combo'` 時回傳 `true`。 |
| `useNavActive(pathname)` | 針對指定路徑名稱回傳 `{ isItemActive, isNestedActive }`（請從路由器傳入 `useLocation().pathname`）。 |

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

當沒有任何預建外殼符合需求時，可使用核心基礎元件自行組合。這裡並沒有 `<CoreLayout>`——`LayoutSection` 是根容器、`HeaderSection` 是支援插槽的標頭，而 `MainSection` 則是帶有內距的 `<main>`。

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

| 屬性 | 型別 | 說明 |
| ---- | ---- | ----- |
| `headerSection` | `ReactNode` | 繪製於頂部 |
| `sidebarSection` | `ReactNode` | 存在時會繪製 flex 排列的側邊欄與主要內容列 |
| `footerSection` | `ReactNode` | 繪製於主要欄位的底部 |
| `children` | `ReactNode` | 主要內容 |
| `cssVars` | `Record<string, string \| number>` | 覆寫版面配置 CSS 變數 |
| `sx` | `SxProps<Theme>` | — |

`MainSection` 僅接受 `children` 與 `sx`（帶有內距的 `<main>` flex 欄）。

### `HeaderSection` {#headersection}

具備捲動模糊與陰影高度效果的黏性插槽式 `AppBar`。由儀表板與分割／精簡驗證版面配置於內部使用，亦可獨立使用。

| 屬性 | 型別 | 預設值 | 說明 |
| ---- | ---- | ------- | ----- |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | 各插槽對應的 `SxProps` 與 `container` | — | 設定各插槽的樣式 |
| `disableSticky` | `boolean` | `false` | 使用 `position="static"` |
| `disableOffset` | `boolean` | `false` | 停用捲動模糊背景圖層 |
| `disableElevation` | `boolean` | `false` | 停用捲動陰影 |
| `containerized` | `boolean` | `false` | 以最大寬度 `Container` 包裝工具列 |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | 啟用 `containerized` 時的容器寬度 |
| `sx` | `SxProps<Theme>` | — | — |

搭配元件 `HeaderToolbar`（`children` / `sx`）是不含 `AppBar` 包裝的純工具列。

### `UserMenu` {#usermenu}

由頭像觸發的帳號下拉選單，專為標頭的 `rightArea` 所設計。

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
| ---- | ---- | ------- |
| `user` | `UserMenuUser` (`{ name; email?; avatarUrl?; role? }`) | —（必填） |
| `menuItems` | `UserMenuItem[]` | — |
| `header` / `footer` | `ReactNode` | — |
| `avatarSize` | `'small' \| 'medium' \| 'large'` | `'medium'` |
| `showEmail` | `boolean` | — |
| `showRole` | `boolean` | — |
| `sx` / `popoverSx` | `SxProps<Theme>` | — |
| `onOpen` / `onClose` | `() => void` | — |

每個 `UserMenuItem` 的結構為 `{ key, label, icon?, onClick?, destructive?, disabled?, dividerAfter? }`。

## 在單一應用程式中混用多種版面配置 {#mixing-layouts-in-one-app}

版面配置本質上只是路由元素的包裝元件——其餘交由 react-router 7 處理即可：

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

（`ConsoleShell` 即本頁頂部所示的 `DashboardLayout` 包裝元件；它會為符合的子路由繪製 `<Outlet />`。）

## 延伸閱讀 {#see-also}

- [區塊](./blocks.md) — 常置於版面配置內的複合元件
- [元件目錄](./components.md) — 用於自訂版面配置的元件
- [佈景主題](./theme.md) — 密度與間距 Token
