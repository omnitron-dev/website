---
sidebar_position: 4
id: "zh-tw/frontend/prism/layouts"
slug: "/zh-tw/docs/frontend/prism/layouts"
title: "版面配置"
description: "DashboardLayout + 三種驗證版面配置 + 核心版面配置基礎元件。"
locale: "zh-tw"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "7caf170d516dcb5d"
---

# 版面配置 {#layouts}

版面配置是頁面外殼元件——它們負責管理外框（側邊欄、頁首、頁尾），並將你的路由內容（通常是 react-router `<Outlet />`）嵌入其中。

所有項目皆位於**單一**子路徑 `@omnitron-dev/prism/layouts` 之下。**沒有** `/layouts/dashboard`、`/layouts/auth` 或 `/layouts/core` 這類深層匯入——套件的 `exports` 映射僅宣告了 `./layouts`，因此深層匯入無法解析。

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
| `DashboardLayout` | 完整應用程式外殼——側邊導覽列 / 頂部導覽列 / 組合模式 + 頁首 + 內容 |
| `DashboardContent` | 帶內距的內容包裝器，用於儀表板 `<main>` 內部 |
| `PanelLayout` / `SidebarToggle` | 具備獨立摺疊狀態與共用邊緣控制項的巢狀導覽 |
| `Sidenav` / `MobileSidenav` | 桌面 / 行動裝置側邊欄（由 `DashboardLayout` 渲染） |
| `AuthCenteredLayout` | 卡片置中的驗證外殼（登入 / 註冊 / 重設） |
| `AuthSplitLayout` | 分割畫面驗證外殼（插圖 + 表單） |
| `AuthSimpleLayout` | 極簡驗證 / 錯誤 / 維護外殼 |
| `LayoutProvider` | 保存版面配置設定與導覽狀態的 Context 提供者 |
| `LayoutSection` / `MainSection` | 用於自訂外殼的結構基礎元件 |
| `HeaderSection` / `HeaderToolbar` | 基於插槽的黏滯頁首 |
| `UserMenu` | 用於頁首 `rightArea` 的頭像觸發帳號下拉選單 |

**沒有**單一的 `<AuthLayout>` 元件（只有 `AuthLayoutProps` / `AuthLayoutVariant` _型別_），也**沒有** `<CoreLayout>`——極簡外殼是由 `LayoutSection` + `HeaderSection` 組合而成，或者你可以直接選用 `AuthSimpleLayout`。

## 使用 `<PanelLayout>` 的次要導覽 {#secondary-navigation-with-panellayout}

使用單一應用程式 `DashboardLayout`，並在其中放置 `PanelLayout` 來呈現語料庫內容、文件導覽、圖形索引或管理工具。每個面板皆可獨立摺疊。當面板摺疊或其行動裝置抽屜開啟時，主編輯器仍會維持掛載狀態。將面板渲染為函式即可提供精簡導覽，同時保留相同的元件與其狀態。純 React 節點在摺疊時會維持掛載但保持隱藏。行動裝置抽屜在多次開啟之間會保留其主體內容。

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

`PanelLayout` 不需要路由器。`navigationKey` 會在宿主變更選取項目後關閉行動裝置抽屜；基於路由的應用程式可以傳入 `useLocation().key`。它不會重設桌面版偏好設定。請為應用程式側邊欄與各種巢狀面板使用不同的 `persistKey` 值。預設桌面斷點為 `md`，展開寬度為 264 px，黏滯偏移量為 88 px。精簡導覽軌寬度為 64 px。兩種模式下的高度相同：預設為 `calc(100dvh - (offset + 24px))`。針對圖表等嵌入式介面可覆寫 `height`，並視需要調整 `collapsedWidth`、`layoutQuery`、`width`、`offset` 與 `sx`。`DocSidebar` 支援 `compact`、完整的工具提示 / 無障礙標籤、作用中目的地識別與選用的項目 `shortLabel` 值。當需要保留輸入狀態時，請隱藏輔助搜尋控制項而非將其卸載。儀表板與巢狀面板共用 `SidebarToggle` 與佈景主題化的 `Scrollbar`；透過 Prism 的 CSS baseline，捲軸樣式也會套用至巢狀溢位區域。在精細指標裝置上，滑鼠懸停或區域內的鍵盤焦點會顯示捲軸滑塊，且不會改變版面配置。觸控輸入會保持原生控制項可見；強制色彩模式則保留原生色彩與尺寸。

它使用原生 MUI 控制項與共用的 Prism 設定存放區，包含其儲存失敗備援機制。跨過行動裝置斷點時，面板主體可能會重新掛載；請將需持久保存的草稿與搜尋狀態提升至所屬功能層級。

`DashboardLayout.labels` 可本地化開啟 / 關閉導覽、摺疊 / 展開、主要地標與跳過連結。`slotProps.main.id` 與 `className` 可與應用程式的焦點與片段導覽整合。其行動裝置抽屜會在實際發生路由導覽時關閉；摺疊的目的地仍保留無障礙名稱與 `aria-current` 值。公開網站與工作區應渲染各自獨立的外殼，而非將整個應用程式置於受限的行銷容器中。

## `<DashboardLayout>` {#dashboardlayout}

管理員 / 操作員主控台外殼。它會將其子元素包裝在 [`LayoutProvider`](#layoutprovider) 中，並渲染頁首加上側邊導覽列、頂部導覽列或兩者兼有——由 `initialConfig.navigationMenuType` 驅動（預設為 `'sidenav'`）。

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

對於終端機、編輯器與基礎架構主控台，請設定 `contentMode="workspace"`。該外殼會使用 `100dvh`，將頁首與頁尾保留在可用高度內，並為主要區域賦予 `minHeight: 0` 與隱藏溢位。子元素應使用具有 `minHeight: 0` 與 `minWidth: 0` 的彈性（flex）尺寸調整；請將捲動設定在擁有該捲動行為的面板上。若要在同一個外殼內捲動一般頁面，請使用 `slotProps={{ main: { sx: { overflowY: 'auto' } } }}`。預設的 `document` 模式會為其他應用程式保留正常的頁面捲動行為。

### 屬性 {#props}

| 屬性 | 型別 | 預設值 | 備註 |
| ---- | ---- | ------- | ----- |
| `children` | `ReactNode` | — | 頁面內容（你的 `<Outlet />`） |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | 文件流模式，或由各自面板自行管理捲動的視埠受限外殼 |
| `navData` | `LayoutNavData` | — | 導覽樹狀結構——`LayoutNavSection[]`（見下文） |
| `headerSlots` | `HeaderSlots` | — | 各插槽的頁首內容（`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`） |
| `logo` | `ReactNode` | — | 顯示於側邊導覽列（以及作為行動裝置頁首左側插槽）的標誌 |
| `compactLogo` | `ReactNode` | — | 顯示於摺疊 / 迷你導覽軌的精簡標誌 |
| `labels` | `Partial<DashboardLabels>` | — | 外殼導覽控制項的本地化無障礙標籤 |
| `footer` | `ReactNode` | — | 渲染於主欄底部 |
| `sidenavFooter` | `ReactNode` | — | 固定於側邊導覽列內部的頁尾內容 |
| `layoutQuery` | `Breakpoint` | `'lg'` | 顯示桌面側邊導覽列並隱藏行動裝置抽屜 / 選單按鈕的斷點（含該斷點以上） |
| `initialConfig` | `Partial<LayoutConfig>` | — | 初始版面配置設定（導覽類型、側邊導覽列變體、導覽色彩等） |
| `persistKey` | `string` | — | 設定後，側邊導覽列的摺疊狀態會以此鍵值持久化至 `localStorage`。請為每個版面配置使用唯一鍵值（例如 `'main'`、`'admin'`） |
| `slotProps` | `{ header?, main? }` | — | `header` 轉發至 `HeaderSection`；`main` 接受 `{ id, className, sx, disablePadding, maxWidth }` |

**沒有** `brand` / `navItems` / `topRight` / `topLeft` /
`sidebarWidth` / `defaultCollapsed` / `persistCollapse` /
`showBreadcrumbs` / `userRoles` 屬性。頁首是透過 `headerSlots` 組合；標誌透過 `logo` 傳入；導覽使用 `navData`；而導覽項目的可見性則是透過每個項目的 `allowedRoles` / `allowedPermissions` 來表達（參閱 [`LayoutNavItem`](#layoutnavitem)）。

:::note{title="行動裝置選單按鈕會自動建立"}
當側邊導覽列處於啟用狀態時，`DashboardLayout` 會在 `layoutQuery` 以下將漢堡選單 `<IconButton>` 注入頁首 `leftArea`（用於切換行動裝置抽屜）。你不需要自行新增該按鈕——你在 `headerSlots.leftArea` 傳入的任何內容都會渲染於其**後方**。
:::

### `LayoutNavData` {#layoutnavdata}

導覽是一組**區段**清單，每個區段包含一個選用的子標題與一組項目清單：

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

側邊欄與頂部導覽列會高亮度顯示對應目前路徑名稱的區段。自 Prism 0.4.15 起，內部連結可以帶有篩選條件或片段識別碼，且仍會將其區段標記為作用中。例如，指向 `/projects/reports/apps?stack=dev` 的連結在 `/projects/reports/apps/dev/api` 頁面上仍會保持高亮度顯示。

- **精確比對**會在移除查詢字串、片段與結尾斜線後，比對路徑區段。
- **`deepMatch`** 預設也會比對子路徑。在工作區總覽頁面使用 `deepMatch: false`，讓開啟子區段時高亮度焦點能隨之移動過去。
- **`selectionPrefix`** 會為替代 URL 新增字面前綴。位於 `/communities` 的項目可以使用 `selectionPrefix: '/c/'`，使其在 `/c/opensource` 保持作用中狀態。結尾的斜線可將此前綴與 `/calendar` 區分開來。

帶有 `children` 的項目會渲染為可內嵌展開的群組；當其中任一後代項目處於作用中狀態時，父項目會維持高亮度顯示。

### 行為 {#behaviour}

- **導覽類型** — `initialConfig.navigationMenuType` 可選擇 `'sidenav'`（預設）、`'topnav'` 或 `'combo'`（兩者並用）。Sidenav 與 combo 模式會渲染 `Sidenav` + `MobileSidenav`；topnav 與 combo 模式會渲染 `Topnav` 列。
- **側邊導覽列變體** — `initialConfig.sidenavVariant` 可為 `'default'`、`'mini'` 或 `'stacked'`；寬度來自 `DRAWER_WIDTHS`（`full: 280`、`mini: 73`、`stackedExpanded: 300`、`stackedCollapsed: 72`）。
- **響應式設計** — 在 `layoutQuery` 斷點及以上時顯示桌面 `Sidenav`，且主要內容會依抽屜寬度產生偏移；低於該斷點時，側邊欄會變成由注入的頁首選單按鈕所切換的 `MobileSidenav` 抽屜。`MobileSidenav` 會透過 `useTheme()` 解析斷點（適用於自訂佈景主題或預設 MUI 佈景主題），且當視埠寬度擴大至 `layoutQuery` 或路由變更時，會立即關閉任何開啟的抽屜（`transitionDuration: 0`，釋放其互動視窗焦點鎖定與 body 捲動鎖定）。
- **摺疊狀態持久化** — 切換摺疊狀態會以 `persistKey` 作為鍵值持久化至設定存放區（並於掛載時還原）。若未設定 `persistKey`，摺疊狀態僅保留於記憶體中。
- **無障礙支援** — 會渲染連往 `#main-content` 的 `SkipLink`、`role="main"` 地標，以及用於頁首 / 導覽列的 ARIA 標籤。

### `DashboardContent` {#dashboardcontent}

用於渲染於儀表板 `<main>` 內部內容的選用帶內距包裝器（當你沒有傳入 `slotProps.main` 時非常實用）：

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

密度是 Prism 設定存放區中的一項設定，而非版面配置屬性——請使用 `useSettingsStore` 來讀取 / 寫入它：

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

`ComponentDensity` 為 `'compact' | 'standard' | 'comfortable'`。表格、清單與表單會透過佈景主題間距權杖對其做出回應。

## 驗證版面配置 {#auth-layouts}

這裡提供三種驗證外殼。它們共用包含說明連結的標頭模式，但表單的外框呈現方式有所不同。三者皆不需要 `LayoutProvider`。

### `<AuthCenteredLayout>` {#authcenteredlayout}

位於柔和漸層背景上的置中卡片表單 —— 登入 / 註冊 / 重設密碼 / 驗證頁面的預設配置。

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

搭配元件：`AuthCenteredContent` —— 獨立的卡片包裝器（`children`、`maxWidth = 420`、`sx`），用於組合您自己的置中外殼。

### `<AuthSplitLayout>` {#authsplitlayout}

分割畫面：左側為品牌插畫窗格（在 `md` 斷點以下隱藏），右側為表單。標頭中內建說明連結。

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

插畫窗格會在 `md` 斷點以下隱藏；此時表單將佔滿全寬。搭配元件 `AuthSplitIllustration`（`title` / `subtitle` / `illustration` / `sx`）與 `AuthSplitContent`（`children` / `maxWidth` / `sx`）可讓您自行組裝自訂的分割配置。

### `<AuthSimpleLayout>` {#authsimplelayout}

僅包含說明連結標頭的極簡外殼 —— 適用於錯誤頁面（404 / 500）、維護頁面或精簡型驗證表單。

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

啟用 `compact` 時，內容會置中顯示於 `448px` 寬的欄中；否則會填滿 `<Container maxWidth={maxWidth}>`。搭配元件：`SimpleCompactContent`（`children` / `sx`）可單獨作為精簡包裝器使用。

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout` 會自動為您掛載 `LayoutProvider`。只有在您從基礎原語建構自訂儀表板風格外殼，且需要存取版面配置設定與導覽狀態時，才需直接使用它。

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
| `useLayoutContext()` | 完整上下文：`config`、`isMobile`、`setConfig`、`toggleDrawer`、`toggleSidenavCollapse`、`setNavigationMenuType`、`setSidenavVariant`、`setNavColor`、`openItems` / `toggleItem` / `isItemOpen`、`isNavItemActive`、`isNestedItemActive`。在 `LayoutProvider` 外部呼叫時會拋出錯誤。 |
| `useLayoutConfig()` | 僅回傳目前的 `LayoutConfig`。 |
| `useSidenavVisible()` | 當為 `'sidenav'` / `'combo'` 時回傳 `true`。 |
| `useTopnavVisible()` | 當為 `'topnav'` / `'combo'` 時回傳 `true`。 |
| `useNavActive(pathname)` | 針對指定路徑名稱回傳 `{ isItemActive, isNestedActive }`（請傳入來自路由器的 `useLocation().pathname`）。 |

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

## 核心原語（自訂外殼） {#core-primitives-custom-shells}

<PrismExample example="doc-layout" hydrate="visible" locale="zh-tw" />

當預設的外殼皆不符合需求時，可以使用核心原語自行組合。這裡沒有 `<CoreLayout>` —— `LayoutSection` 是根容器、`HeaderSection` 是插槽式標頭，而 `MainSection` 則是帶有內距的 `<main>`。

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
| ---- | ---- | ----- |
| `headerSection` | `ReactNode` | 渲染於頂部 |
| `sidebarSection` | `ReactNode` | 存在時會渲染為 Flex 側邊欄＋主內容列 |
| `footerSection` | `ReactNode` | 渲染於主欄底部 |
| `children` | `ReactNode` | 主要內容 |
| `cssVars` | `Record<string, string \| number>` | 覆寫版面配置 CSS 變數 |
| `sx` | `SxProps<Theme>` | — |

`MainSection` 僅接受 `children` 與 `sx`（帶有內距的 `<main>` Flex 欄）。

### `HeaderSection` {#headersection}

具備捲動模糊／陰影浮起效果的黏性插槽式 `AppBar`。由儀表板以及分割／極簡驗證版面配置內部使用；亦可獨立使用。

| 屬性 | 型別 | 預設值 | 備註 |
| ---- | ---- | ------- | ----- |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | 各插槽 `SxProps` + `container` | — | 為每個插槽設定樣式 |
| `disableSticky` | `boolean` | `false` | 使用 `position="static"` |
| `disableOffset` | `boolean` | `false` | 停用捲動模糊背景層 |
| `disableElevation` | `boolean` | `false` | 停用捲動陰影 |
| `containerized` | `boolean` | `false` | 將工具列包裝在具最大寬度的 `Container` 中 |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | 啟用 `containerized` 時的容器寬度 |
| `sx` | `SxProps<Theme>` | — | — |

搭配元件 `HeaderToolbar`（`children` / `sx`）為不含 `AppBar` 包裝器的純工具列。

### `UserMenu` {#usermenu}

以頭像觸發的帳號下拉選單，專為標頭的 `rightArea` 設計。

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

## 在單一應用程式中混用版面配置 {#mixing-layouts-in-one-app}

版面配置本質上只是路由元件包裝器 —— 剩下的交給 react-router 7 處理即可：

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

（`ConsoleShell` 即本頁頂部所示的 `DashboardLayout` 包裝器；它會為相符的子路由渲染 `<Outlet />`。）

## 延伸閱讀 {#see-also}

- [區塊](./blocks.md) —— 經常置於版面配置內的複合元件
- [元件目錄](./components.md) —— 用於自訂版面配置的元件
- [佈景主題](./theme.md) —— 密度 / 間距權杖
