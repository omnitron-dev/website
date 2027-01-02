---
sidebar_position: 4
id: "zh-tw/frontend/prism/layouts"
slug: "/zh-tw/docs/frontend/prism/layouts"
title: "版面配置"
description: "DashboardLayout、三種驗證版面配置與核心版面基礎元件。"
locale: "zh-tw"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "6ba4e211322b19dc"
---

# 版面配置 {#layouts}

版面配置（Layout）是頁面外殼元件——它們負責管理頁面外框（側邊欄、頁首、頁尾），並將你的路由內容插入其中（通常是 react-router 的 `<Outlet />`）。

所有元件都位於**單一**子路徑 `@omnitron-dev/prism/layouts` 下。這裡**沒有** `/layouts/dashboard`、`/layouts/auth` 或 `/layouts/core` 等深層匯入路徑——套件的 `exports` 對應表僅宣告了 `./layouts`，因此深層匯入無法解析。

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
| `DashboardLayout` | 完整應用程式外殼——側邊導覽列／頂部導覽列／組合模式 + 頁首 + 內容區 |
| `DashboardContent` | 帶有內距的內容包裝元件，用於儀表板 `<main>` 區域內 |
| `PanelLayout` / `SidebarToggle` | 具有獨立收合狀態與共用邊緣控制項的巢狀導覽 |
| `Sidenav` / `MobileSidenav` | 桌面版／行動版側邊欄（由 `DashboardLayout` 渲染） |
| `AuthCenteredLayout` | 卡片置中的驗證外殼（登入／註冊／重設密碼） |
| `AuthSplitLayout` | 分割畫面的驗證外殼（插圖 + 表單） |
| `AuthSimpleLayout` | 極簡驗證／錯誤／維護頁面外殼 |
| `LayoutProvider` | 保存版面設定與導覽狀態的 Context 提供者（Provider） |
| `LayoutSection` / `MainSection` | 用於自訂外殼的結構基礎元件 |
| `HeaderSection` / `HeaderToolbar` | 基於插槽（slot）的黏性頁首 |
| `UserMenu` | 適用於頁首 `rightArea` 的頭像觸發帳號下拉選單 |
| `LayoutGlobalStyles` | 全域版面配置 CSS 變數輔助工具（`DRAWER_WIDTHS`、`HEADER_HEIGHTS`、`LAYOUT_CSS_VARS`、`DEFAULT_LAYOUT_CSS_VARS`、`defaultLayoutConfig`、`LayoutContext`、`getBaseLayoutCssVars`、`getNavColorCssVars`、`mergeLayoutCssVars`） |

（`Topnav` 是由 `DashboardLayout` 針對 `'topnav'` 與 `'combo'` 模式所渲染的內部元件，並未從 `@omnitron-dev/prism/layouts` 匯出。）

這裡**沒有**單一的 `<AuthLayout>` 元件（僅有 `AuthLayoutProps` / `AuthLayoutVariant` _型別_），也**沒有** `<CoreLayout>`——極簡外殼是由 `LayoutSection` + `HeaderSection` 組合而成，或者你可以直接選用 `AuthSimpleLayout`。

## 使用 `<PanelLayout>` 建立次要導覽 {#secondary-navigation-with-panellayout}

在單一應用程式的 `DashboardLayout` 內部放置 `PanelLayout`，可用於呈現語料庫目錄、文件導覽、圖形索引或管理工具。每個面板都可以獨立收合。當面板收合或其行動版抽屜開啟時，主編輯器仍會保持掛載狀態。將面板渲染為函式，即可在保留同一元件及其狀態的同時提供精簡版導覽；若是傳入一般的 React 節點，在收合時則會保持掛載但隱藏。行動版抽屜在每次開啟之間會保留其主體內容。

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

`PanelLayout` 不需要依賴路由器。`navigationKey` 會在宿主切換選取項目後關閉行動版抽屜；基於路由的應用程式可以傳入 `useLocation().key`，且這不會重設桌面版的偏好設定。請為應用程式側邊欄與每種巢狀面板使用不同的 `persistKey` 值。

| 屬性（Prop） | 型別 | 預設值 | 說明 |
| ---- | ---- | ------- | ----- |
| `panel` | `ReactNode \| ({ collapsed }) => ReactNode` | —（必填） | 次要導覽內容 |
| `title` | `string` | —（必填） | 面板標頭與行動版抽屜標題 |
| `labels` | `{ expand: string; collapse: string; close: string }` | —（必填） | 無障礙控制項標籤 |
| `children` | `ReactNode` | —（必填） | 主工作區內容 |
| `defaultCollapsed` | `boolean` | `false` | 桌面版初始收合狀態 |
| `persistKey` | `string` | — | 選用的設定儲存區（settings-store）持久化鍵值 |
| `navigationKey` | `string` | — | 變更時會關閉行動版抽屜 |
| `width` / `collapsedWidth` | `number` | `264` / `64` | 展開與精簡導軌的寬度（px） |
| `height` | `string \| number` | `calc(100dvh - (offset + 24px))` | 用於嵌入式介面（例如圖表）的高度覆寫值 |
| `layoutQuery` | `Breakpoint` | `'md'` | 決定採用常駐導軌或行動版抽屜的桌面版斷點 |
| `offset` | `number` | `88` | 黏性定位（sticky）頂部偏移量（px） |
| `sx` | `SxProps<Theme>` | — | 外層容器的樣式 |

`DocSidebar` 支援 `compact` 模式、完整的工具提示與無障礙標籤、作用中目標識別，以及選用的項目 `shortLabel` 值。當需要保留輔助搜尋控制項的輸入狀態時，請將其隱藏而非卸載。儀表板與巢狀面板共用 `SidebarToggle`（`collapsed`、`labels: { expand, collapse }`）與套用佈景主題的 `Scrollbar`；捲軸樣式也會透過 Prism 的 CSS 基準線（CSS baseline）套用至巢狀溢出區域。在精細指標裝置上，捲軸滑塊會在滑鼠懸停或區域內取得鍵盤焦點時顯示，且不會改變版面配置；觸控輸入會讓原生控制項保持可見；強制色彩（forced-colors）模式則會保留原生的色彩與尺寸。

它使用原生的 MUI 控制項與共用的 Prism 設定儲存區，包含其儲存失敗時的備援機制。跨越行動版斷點時，面板主體可能會重新掛載；請將需要持久保留的草稿與搜尋狀態提升至所屬的功能模組中管理。

`DashboardLayout.labels` 可將開啟／關閉導覽、收合／展開、主要地標（main landmark）與略過導覽連結在地化。`slotProps.main.id` 與 `className` 可與應用程式的焦點管理及片段導覽（fragment navigation）整合。其行動版抽屜會在實際發生路由導覽時關閉；收合狀態下的目標項目仍會保留無障礙名稱與 `aria-current` 值。公開網站與工作區應該分別渲染各自的外殼，而非將整個應用程式放在受限的行銷頁面容器中。

## `<DashboardLayout>` {#dashboardlayout}

管理員／維運主控台外框。它會將子元件包裹在
[`LayoutProvider`](#layoutprovider) 中，並渲染一個頁首加上側邊導覽列（sidenav）、頂部導覽列（topnav）或兩者兼有——由 `initialConfig.navigationMenuType` 控制（預設為 `'sidenav'`）。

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

### 視窗受限工作區 {#bounded-workspaces}

對於終端機、編輯器與基礎設施主控台，請設定 `contentMode="workspace"`。此外框會使用 `100dvh`，將頁首與頁尾維持在可用高度內，並為主要區域套用 `minHeight: 0` 與隱藏溢位（hidden overflow）。子元件應使用具備 `minHeight: 0` 與 `minWidth: 0` 的 flex 尺寸配置；並將捲動行為交由各自的面板負責。若要在同一外框內捲動一般頁面，請使用 `slotProps={{ main: { sx: { overflowY: 'auto' } } }}`。預設的 `document` 模式則會為其他應用程式保留正常的頁面捲動行為。

### 屬性 (Props) {#props}

| 屬性 | 型別 | 預設值 | 說明 |
| ---- | ---- | ------- | ----- |
| `children` | `ReactNode` | — | 頁面內容（您的 `<Outlet />`） |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | 文件流模式，或由各面板自行處理捲動的視埠受限外框 |
| `navData` | `LayoutNavData` | — | 導覽樹狀結構 — `LayoutNavSection[]`（見下文） |
| `headerSlots` | `HeaderSlots` | — | 各插槽的頁首內容（`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`） |
| `logo` | `ReactNode` | — | 顯示於桌面版側邊導覽列及行動版抽屜頁首的標誌（若要在頂部頁首列顯示標誌，請傳入 `headerSlots.leftArea`） |
| `compactLogo` | `ReactNode` | — | 顯示於收合／迷你導覽軌的精簡標誌 |
| `labels` | `Partial<DashboardLabels>` | — | 外框導覽控制項的在地化無障礙標籤 |
| `footer` | `ReactNode` | — | 渲染於主要欄位底部的內容 |
| `sidenavFooter` | `ReactNode` | — | 固定於側邊導覽列內部的頁尾內容 |
| `layoutQuery` | `Breakpoint` | `'lg'` | 顯示桌面版側邊導覽列並隱藏行動版抽屜／選單按鈕的斷點門檻 |
| `initialConfig` | `Partial<LayoutConfig>` | — | 初始版面設定（導覽類型、側邊導覽列變體、導覽列色彩等） |
| `persistKey` | `string` | — | 設定後，側邊導覽列的收合狀態會以此鍵值保存至 `localStorage`。請為每個版面配置使用唯一的鍵值（例如 `'main'`、`'admin'`） |
| `slotProps` | `{ header?, main? }` | — | `header` 會轉傳至 `HeaderSection`；`main` 接受 `{ id, className, sx, disablePadding, maxWidth }` |

這裡**沒有** `brand` / `navItems` / `topRight` / `topLeft` /
`sidebarWidth` / `defaultCollapsed` / `persistCollapse` /
`showBreadcrumbs` / `userRoles` 等 prop。頁首透過 `headerSlots` 組合，標誌透過 `logo` 傳入，而導覽則使用 `navData`。
在將 `navData` 傳遞給 `DashboardLayout` 之前，請先依據角色／權限預先篩選其可見性（預設的 `Sidenav` / `Topnav` 項目不會自動評估 `allowedRoles` 或 `allowedPermissions`；請參閱 [`LayoutNavItem`](#layoutnavitem)）。

:::note{title="行動版選單按鈕會自動加入"}
當側邊導覽列啟用時，`DashboardLayout` 會在低於 `layoutQuery` 斷點的情況下，自動於頁首的 `leftArea` 插入一個漢堡圖示 `<IconButton>`（用於切換行動版抽屜）。您不需要自行新增——任何透過 `headerSlots.leftArea` 傳入的內容都會渲染在它**之後**。
:::

### `LayoutNavData` {#layoutnavdata}

導覽列是由多個**區段**組成的清單，每個區段包含一個可選的子標題與一組項目清單：

```typescript
type LayoutNavData = LayoutNavSection[];

interface LayoutNavSection {
  id: string;
  subheader?: string;       // group heading
  collapsible?: boolean;    // fold inactive multi-item sections with subheader in Sidenav/MobileSidenav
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
  current?: 'page' | 'location' | false; // explicit router-resolved aria-current override
  badge?: string | number;          // count / "new" indicator
  selectionPrefix?: string | string[]; // keep active across disjoint URL spaces
}
```

側邊欄與頂部導覽列會將目前路徑名稱所屬的區段反白顯示。自 Prism 0.4.15 起，內部連結可帶有篩選條件或片段識別符，且仍能標記其所屬區段為啟用狀態。例如，指向 `/projects/reports/apps?stack=dev` 的連結在 `/projects/reports/apps/dev/api` 頁面上仍會保持反白顯示。

- **精確比對**會在移除查詢字串、片段與結尾斜線後，比較路徑區段。
- **`deepMatch`** 預設亦會比對子路徑。在工作區總覽頁面使用 `deepMatch: false`，即可在開啟子區段時將反白狀態移至該子區段。
- **`selectionPrefix`** 會為替代 URL 新增字面前綴。位於 `/communities` 的項目可使用 `selectionPrefix: '/c/'`，使其在 `/c/opensource` 頁面上保持啟用狀態。結尾的斜線可用來將此前綴與 `/calendar` 區分開來。
- **`current`**（`'page' | 'location' | false`）讓路由器解析出的選取狀態覆寫內建的路徑比對邏輯（並設定 `aria-current`），在 `Sidenav`、`MobileSidenav` 與 `Topnav` 之間保持一致。
- **`LayoutNavSection.collapsible: true`** 會在 `Sidenav` 與 `MobileSidenav` 中摺疊未啟用且宣告了 `subheader` 的多項目區段（在 `LayoutContext` 中共用展開狀態）；目前啟用的區段、單一項目區段以及精簡的純圖示導覽軌則會保持展開。

在 `v0.4.49` 中，`children`、`allowedRoles`、`allowedPermissions`、`badge` 與 `external` 是 `LayoutNavItem` 上的型別層級中繼資料欄位：內建的 `Sidenav`、`MobileSidenav` 與 `Topnav` 項目渲染器僅渲染扁平項目，**不會**自動展開 `children`、評估 `allowedRoles`/`allowedPermissions`，或渲染 `badge`/`external` 屬性。請在將 `navData` 傳遞給 `DashboardLayout` 之前，先依據使用者的角色／權限進行預先篩選；若您需要可展開的巢狀群組，請搭配 `renderNavItem` 與 `useNavActive(pathname).isNestedActive` 建置自訂的 `Sidenav`。

### 行為 {#behaviour}

- **導覽類型** — `initialConfig.navigationMenuType` 可選擇
  `'sidenav'`（預設）、`'topnav'` 或 `'combo'`（兩者並用）。`sidenav` 與
  `combo` 會渲染 `Sidenav` + `MobileSidenav`；`topnav` 與 `combo` 則會渲染
  `Topnav` 列。
- **側邊導覽列變體** — `initialConfig.sidenavVariant` 可設為 `'default'`、
  `'mini'` 或 `'stacked'`；寬度由 `DRAWER_WIDTHS` 決定
  （`full: 280`、`mini: 73`、`stackedExpanded: 300`、
  `stackedCollapsed: 72`）。在 `v0.4.49` 中，`'stacked'` 僅調整抽屜寬度
  （不會渲染雙欄次要導覽軌）。
- **響應式設計** — 在 `layoutQuery` 斷點以上會顯示桌面版 `Sidenav`，
  並依抽屜寬度偏移主要內容；低於該斷點時，側邊欄會變成 `MobileSidenav` 抽屜，
  並由自動插入的頁首選單按鈕控制開關。`MobileSidenav` 透過 `useTheme()` 解析斷點
  （無論使用自訂主題或預設的 MUI 主題皆可運作）；當視埠寬度擴展至
  `layoutQuery` 或啟用 `prefers-reduced-motion` 時，會以 `transitionDuration: 0` 關閉
  （立即釋放其模態焦點陷阱與 body 捲動鎖定），並在行動裝置路由變更時正常關閉。
- **收合狀態持久化** — 切換收合狀態會以 `persistKey` 作為鍵值保存至設定儲存區（settings store）（並在掛載時還原）。若未設定 `persistKey`，收合狀態僅保留於記憶體中。
- **無障礙設計** — 渲染指向 `#main-content` 的 `SkipLink`、`role="main"` 地標，以及頁首／導覽列的 ARIA 標籤。

### `DashboardContent` {#dashboardcontent}

用於包裹渲染在儀表板 `<main>` 內部的內容，可提供選用的內距（當您未傳入 `slotProps.main` 時相當實用）：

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

密度是 Prism 設定儲存區中的一項設定，而非版面配置屬性 —
請使用 `useSettingsStore` 讀寫該設定：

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

`ComponentDensity` 的型別為 `'compact' | 'standard' | 'comfortable'`。表格、清單與表單會透過主題間距權杖對此設定作出回應。

## 身分驗證版面配置 {#auth-layouts}

共有三種身分驗證外框。`AuthSplitLayout` 與 `AuthSimpleLayout` 共用一個包含說明連結的頁首（`showHelp`、`helpUrl`、`helpText`、`settingsButton`），而 `AuthCenteredLayout` 僅渲染可選的角落標誌與置中卡片。三者皆不需要 `LayoutProvider`。

### `<AuthCenteredLayout>` {#authcenteredlayout}

置於微漸層背景上的置中卡片表單 — 適用於登入／註冊／重設／驗證頁面的預設版面配置。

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

搭配元件：`AuthCenteredContent` — 獨立的卡片包裹元件
（`children`、`maxWidth = 420`、`sx`），供您自行組合置中外框。

### `<AuthSplitLayout>` {#authsplitlayout}

分割畫面配置：左側為品牌插畫窗格（在 `md` 斷點以下隱藏），右側為表單。頁首內建說明連結。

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

插畫窗格在 `md` 斷點以下會隱藏；屆時表單將佔滿全寬。搭配元件 `AuthSplitIllustration`
（`title` / `subtitle` / `illustration` / `sx`）與 `AuthSplitContent`
（`children` / `maxWidth` / `sx`）可讓您組裝自訂的分割版面。

### `<AuthSimpleLayout>` {#authsimplelayout}

僅含說明連結頁首的極簡外框 — 適用於錯誤頁面（404 / 500）、維護頁面或精簡的身分驗證表單。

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

啟用 `compact` 時，內容會置中顯示於 `448px` 寬的欄位中；否則會填滿 `<Container maxWidth={maxWidth}>`。搭配元件：`SimpleCompactContent`（`children` / `sx`），用於單獨使用精簡包裹容器。

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout` 會為您掛載一個 `LayoutProvider`。僅當您需要使用基礎元件從頭建置自訂的儀表板風格外框，並需要存取版面設定與導覽狀態時，才需直接使用它。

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

`LayoutConfig` 包含：`navigationMenuType`（`'sidenav' \| 'topnav' \| 'combo'`）、
`sidenavVariant`（`'default' \| 'mini' \| 'stacked'`）、`sidenavCollapsed`、
`topnavVariant`、`navColor`（`'default' \| 'vibrant' \| 'integrate'`）、
`drawerOpen`、`drawerWidth` 與 `compactLayout`。

### Hooks {#hooks}

| Hook | 回傳值 |
| ---- | ------- |
| `useLayoutContext()` | 完整上下文（context）：`config`、`isMobile`、`setConfig`、`toggleDrawer`、`toggleSidenavCollapse`、`setNavigationMenuType`、`setSidenavVariant`、`setNavColor`、`openItems` / `toggleItem` / `isItemOpen` / `setOpenItems`、`isNavItemActive`、`isNestedItemActive`。在 `LayoutProvider` 外部呼叫會拋出錯誤。 |
| `useLayoutConfig()` | 僅目前的 `LayoutConfig`。 |
| `useSidenavVisible()` | 當為 `'sidenav'` / `'combo'` 時回傳 `true`。 |
| `useTopnavVisible()` | 當為 `'topnav'` / `'combo'` 時回傳 `true`。 |
| `useNavActive(pathname)` | 回傳指定路徑名稱的 `{ isItemActive, isNestedActive }`（請從您的路由器傳入 `useLocation().pathname`）。 |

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

## 核心基本元件（自訂外殼） {#core-primitives-custom-shells}

<PrismExample example="doc-layout" hydrate="visible" locale="zh-tw" />

當預建的外殼皆不符需求時，您可以使用核心基本元件自行組合。這裡沒有 `<CoreLayout>`——`LayoutSection` 即為根容器（它已經會為其 `children` 轉譯 `<Box component="main">`），而 `HeaderSection` 則是具插槽的標頭。`MainSection` 同樣會轉譯帶有內距的 `<Box component="main">`，因此請將它作為 `LayoutSection` 外部的替代獨立 `<main>` 地標，而不要將 `<MainSection>` 巢狀置於 `<LayoutSection>` 內部（否則會產生巢狀的 `<main>` 地標）。

```tsx
import {
  LayoutSection,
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
      <Outlet />
    </LayoutSection>
  );
}
```

### `LayoutSection` {#layoutsection}

| 屬性 | 型別 | 備註 |
| ---- | ---- | ----- |
| `headerSection` | `ReactNode` | 轉譯於頂部 |
| `sidebarSection` | `ReactNode` | 存在時轉譯為 flex 側邊欄與主內容列 |
| `footerSection` | `ReactNode` | 轉譯於主欄位的底部 |
| `children` | `ReactNode` | 主內容 |
| `cssVars` | `Record<string, string \| number>` | 覆寫版面配置 CSS 變數 |
| `sx` | `SxProps<Theme>` | — |

`MainSection` 僅接受 `children` 與 `sx`（帶有內距的 `<main>` flex 直欄）。

### `HeaderSection` {#headersection}

具備捲動模糊／陰影高度效果的黏滯式插槽 `AppBar`。此元件由儀表板與分割式／簡易驗證版面配置於內部使用，亦可獨立使用。

| 屬性 | 型別 | 預設值 | 備註 |
| ---- | ---- | ------- | ----- |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | 各插槽的 `SxProps` + `container` + `toolbar` | — | 為各個插槽、`container` 或 `toolbar` 設定樣式 |
| `disableSticky` | `boolean` | `false` | 使用 `position="static"` |
| `disableOffset` | `boolean` | `false` | 停用捲動模糊背景圖層 |
| `disableElevation` | `boolean` | `false` | 停用捲動陰影 |
| `containerized` | `boolean` | `false` | 以最大寬度的 `Container` 包裹工具列 |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | 啟用 `containerized` 時的容器寬度 |
| `sx` | `SxProps<Theme>` | — | — |

搭配使用的 `HeaderToolbar`（`children` / `sx`）是不含 `AppBar` 包裹層的純粹工具列。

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
| `showEmail` | `boolean` | `true` |
| `showRole` | `boolean` | `false` |
| `sx` / `popoverSx` | `SxProps<Theme>` | — |
| `onOpen` / `onClose` | `() => void` | — |

每個 `UserMenuItem` 的結構為 `{ key, label, icon?, onClick?, destructive?, disabled?, dividerAfter? }`。

## 在單一應用程式中混用版面配置 {#mixing-layouts-in-one-app}

版面配置僅是路由元素的包裹元件——其餘交由 react-router 7 處理。使用來自 `@omnitron-dev/prism/auth`（或 `@omnitron-dev/prism/blocks`）的 `AuthGuard` 與 `GuestGuard` 時，請傳入您的 `useAuth` hook；若改為從 `@omnitron-dev/netron-react/auth` 匯入已連結上下文的守衛，則會自動從 `<AuthProvider>` 讀取 `useAuth`：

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

（`ConsoleShell` 即本頁頂部所示的 `DashboardLayout` 包裹元件；它會為相符的子路由轉譯 `<Outlet />`。）

## 延伸閱讀 {#see-also}

- [區塊](./blocks.md) — 經常置於版面配置內的複合元件
- [元件目錄](./components.md) — 用於自訂版面配置的元件
- [佈景主題](./theme.md) — 密度／間距 token
