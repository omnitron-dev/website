---
sidebar_position: 4
id: "zh/frontend/prism/layouts"
slug: "/zh/docs/frontend/prism/layouts"
title: "布局"
description: "DashboardLayout、三种认证布局以及核心布局原语。"
locale: "zh"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "e72c28bc12391b0b"
---

# 布局 {#layouts}

布局是页面外壳（page-shell）组件——它们负责页面外框（侧边栏、页眉、页脚），并将路由内容（通常是 react-router 的 `<Outlet />`）嵌入其中。

所有内容都位于**单一**子路径 `@omnitron-dev/prism/layouts` 下。**不存在** `/layouts/dashboard`、`/layouts/auth` 或 `/layouts/core` 等深层导入——包的 `exports` 映射仅声明了 `./layouts`，因此深层导入无法解析。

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

| 导出项 | 说明 |
| ------ | ---- |
| `DashboardLayout` | 完整应用外壳——侧边导航 / 顶部导航 / 组合导航 + 页眉 + 内容区 |
| `DashboardContent` | 用于仪表盘 `<main>` 内部、带内边距的内容包装器 |
| `PanelLayout` / `SidebarToggle` | 具有独立折叠状态和共享边缘控件的嵌套导航 |
| `Sidenav` / `MobileSidenav` | 桌面端 / 移动端侧边栏（由 `DashboardLayout` 渲染） |
| `AuthCenteredLayout` | 卡片居中的认证外壳（登录 / 注册 / 重置） |
| `AuthSplitLayout` | 分屏认证外壳（插图 + 表单） |
| `AuthSimpleLayout` | 极简认证 / 错误 / 维护外壳 |
| `LayoutProvider` | 保存布局配置和导航状态的上下文提供者 |
| `LayoutSection` / `MainSection` | 用于自定义外壳的结构原语 |
| `HeaderSection` / `HeaderToolbar` | 基于插槽的粘性页眉 |
| `UserMenu` | 用于页眉 `rightArea` 的头像触发账户下拉菜单 |

**没有**单一的 `<AuthLayout>` 组件（只有 `AuthLayoutProps` / `AuthLayoutVariant` _类型_），也**没有** `<CoreLayout>`——极简外壳由 `LayoutSection` + `HeaderSection` 组合而成，或者直接使用 `AuthSimpleLayout`。

## 使用 `<PanelLayout>` 实现二级导航 {#secondary-navigation-with-panellayout}

在应用中使用一个 `DashboardLayout`，并在其内部放置 `PanelLayout` 以用于语料目录、文档导航、图谱索引或管理工具。每个面板都可以独立折叠。当面板折叠或移动端抽屉打开时，主编辑器仍保持挂载状态。将面板渲染为函数，可在保留同一组件及其状态的同时提供紧凑导航。普通的 React 节点在折叠时仍保持挂载但处于隐藏状态。移动端抽屉在多次打开之间会保留其主体内容。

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

`PanelLayout` 不依赖路由器。当宿主更改选中项时，`navigationKey` 会关闭移动端抽屉；基于路由的应用可以传入 `useLocation().key`。它不会重置桌面端的偏好设置。请为应用侧边栏和每种嵌套面板使用不同的 `persistKey` 值。默认桌面端断点为 `md`，展开宽度为 264 px，粘性偏移量为 88 px。紧凑导轨宽 64 px。两种模式下的高度相同：默认为 `calc(100dvh - (offset + 24px))`。对于图谱等嵌入式界面可覆盖 `height`，并根据需要覆盖 `collapsedWidth`、`layoutQuery`、`width`、`offset` 和 `sx`。`DocSidebar` 支持 `compact`、完整的工具提示/无障碍标签、当前激活目标标识以及可选的条目 `shortLabel` 值。当需要保留输入状态时，应隐藏辅助搜索控件而不是卸载它们。仪表盘和嵌套面板共享 `SidebarToggle` 以及带主题样式的 `Scrollbar`；通过 Prism 的 CSS baseline，滚动条样式也会应用于嵌套溢出区域。在精确指针设备上，滑块会在区域内悬停或获得键盘焦点时显示，且不会改变布局。触控输入会保持原生控件可见；强制颜色模式（forced-colors mode）会保留原生颜色和尺寸。

它使用原生 MUI 控件以及共享的 Prism 设置存储（包括其存储失败回退机制）。跨越移动端断点时面板主体可能会重新挂载；请将需要持久保存的草稿和搜索状态提升到所属功能模块中。

`DashboardLayout.labels` 用于本地化打开/关闭导航、折叠/展开、主地标（main landmark）以及跳转链接（skip link）。`slotProps.main.id` 和 `className` 可与应用的焦点和锚点导航集成。其移动端抽屉会在实际路由导航时关闭；折叠后的目标项仍保留无障碍名称和 `aria-current` 值。公开网站和工作区应分别渲染独立的外壳，而不是将完整应用置于受限的营销页面容器内。

## `<DashboardLayout>` {#dashboardlayout}

管理 / 运维控制台外壳。它使用 [`LayoutProvider`](#layoutprovider) 包裹子元素，并渲染一个页眉以及侧边导航、顶部导航或两者兼有——由 `initialConfig.navigationMenuType` 驱动（默认为 `'sidenav'`）。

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

### 受限工作区 {#bounded-workspaces}

对于终端、编辑器和基础设施控制台，请设置 `contentMode="workspace"`。该外壳使用 `100dvh`，将页眉和页脚保持在可用高度内，并为主区域设置 `minHeight: 0` 和隐藏溢出。子元素应配合 `minHeight: 0` 和 `minWidth: 0` 使用 flex 尺寸控制；将滚动行为放在拥有滚动内容的面板上。若要在同一外壳内滚动普通页面，请使用 `slotProps={{ main: { sx: { overflowY: 'auto' } } }}`。默认的 `document` 模式会为其他应用保留正常的页面滚动行为。

### 属性 {#props}

| 属性 | 类型 | 默认值 | 说明 |
| ---- | ---- | ------ | ---- |
| `children` | `ReactNode` | — | 页面内容（你的 `<Outlet />`） |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | 文档流模式，或由面板自行控制滚动的视口受限外壳 |
| `navData` | `LayoutNavData` | — | 导航树——`LayoutNavSection[]`（见下文） |
| `headerSlots` | `HeaderSlots` | — | 各插槽的页眉内容（`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`） |
| `logo` | `ReactNode` | — | 显示在侧边导航中的 Logo（同时用作移动端页眉左侧插槽） |
| `footer` | `ReactNode` | — | 渲染在主列底部 |
| `sidenavFooter` | `ReactNode` | — | 固定在侧边导航内部的页脚内容 |
| `layoutQuery` | `Breakpoint` | `'lg'` | 断点：达到或高于该断点时显示桌面端侧边导航，并隐藏移动端抽屉/菜单按钮 |
| `initialConfig` | `Partial<LayoutConfig>` | — | 初始布局配置（导航类型、侧边导航变体、导航颜色……） |
| `persistKey` | `string` | — | 设置后，侧边导航的折叠状态将以此键持久化到 `localStorage`。请为每个布局使用唯一键（例如 `'main'`、`'admin'`） |
| `slotProps` | `{ header?, main? }` | — | `header` 转发至 `HeaderSection`；`main` 接受 `{ sx, disablePadding, maxWidth }` |

**不存在** `brand` / `navItems` / `topRight` / `topLeft` / `sidebarWidth` / `defaultCollapsed` / `persistCollapse` / `showBreadcrumbs` / `userRoles` 属性。页眉通过 `headerSlots` 组合；Logo 通过 `logo` 传入；导航使用 `navData`；导航项的可见性通过每个条目上的 `allowedRoles` / `allowedPermissions` 控制（参见 [`LayoutNavItem`](#layoutnavitem)）。

:::note{title="移动端菜单按钮是自动生成的"}
当侧边导航处于激活状态时，`DashboardLayout` 会在低于 `layoutQuery` 断点时向页眉 `leftArea` 自动注入一个汉堡菜单 `<IconButton>`（用于切换移动端抽屉）。你无需手动添加——你在 `headerSlots.leftArea` 中传入的任何内容都会渲染在它**之后**。
:::

### `LayoutNavData` {#layoutnavdata}

导航是一组**分区（section）**的列表，每个分区包含一个可选的子标题和一组条目：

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

侧边栏和顶部导航会高亮显示当前路径所属的分区。从 Prism 0.4.15 起，内部链接可以携带过滤参数或锚点片段，同时仍将其所属分区标记为激活状态。例如，指向 `/projects/reports/apps?stack=dev` 的链接在访问 `/projects/reports/apps/dev/api` 时仍会保持高亮。

- **精确匹配（Exact match）** 会在移除查询参数、锚点片段和尾部斜杠后比较路径段。
- **`deepMatch`** 默认也会匹配子路径。在工作区概览页上使用 `deepMatch: false`，这样在打开子分区时高亮会随之移动到该子分区。
- **`selectionPrefix`** 为备用 URL 添加字面量前缀。位于 `/communities` 的条目可以使用 `selectionPrefix: '/c/'`，从而在访问 `/c/opensource` 时保持激活状态。末尾的斜杠用于将该前缀与 `/calendar` 区分开来。

包含 `children` 的条目会渲染为可内联展开的分组；当其任一后代条目处于激活状态时，父级条目会保持高亮。

### 行为 {#behaviour}

- **导航类型**——`initialConfig.navigationMenuType` 可选择 `'sidenav'`（默认）、`'topnav'` 或 `'combo'`（两者兼用）。`sidenav` 和 `combo` 会渲染 `Sidenav` + `MobileSidenav`；`topnav` 和 `combo` 会渲染 `Topnav` 栏。
- **侧边导航变体**——`initialConfig.sidenavVariant` 可选 `'default'`、`'mini'` 或 `'stacked'`；宽度取自 `DRAWER_WIDTHS`（`full: 280`、`mini: 73`、`stackedExpanded: 300`、`stackedCollapsed: 72`）。
- **响应式**——在达到或高于 `layoutQuery` 断点时，显示桌面端 `Sidenav` 且主内容区按抽屉宽度进行偏移；低于该断点时，侧边栏变为由自动注入的页眉菜单按钮切换的 `MobileSidenav` 抽屉。`MobileSidenav` 通过 `useTheme()` 解析断点（兼容自定义主题或默认 MUI 主题），并在视口加宽至 `layoutQuery` 或路由变更时立即关闭所有已打开的抽屉（`transitionDuration: 0`，释放其模态焦点陷阱与页面滚动锁定）。
- **折叠状态持久化**——切换折叠状态时会以 `persistKey` 为键持久化到设置存储中（并在挂载时恢复）。若未设置 `persistKey`，折叠状态仅保存在内存中。
- **无障碍支持**——渲染指向 `#main-content` 的 `SkipLink`、`role="main"` 地标以及用于页眉/导航的 ARIA 标签。

### `DashboardContent` {#dashboardcontent}

用于渲染在仪表盘 `<main>` 内部内容的可选带内边距包装器（当未传入 `slotProps.main` 时非常实用）：

```tsx
import { DashboardContent } from '@omnitron-dev/prism/layouts';

<DashboardContent maxWidth="xl">
  <PageHeader title="Apps" />
  <AppsTable />
</DashboardContent>
```

| 属性 | 类型 | 默认值 |
| ---- | ---- | ------ |
| `children` | `ReactNode` | — |
| `disablePadding` | `boolean` | `false` |
| `maxWidth` | `Breakpoint \| false` | — |
| `sx` | `SxProps<Theme>` | — |

### 布局密度 {#layout-density}

密度是 Prism 设置存储中的一项配置，而非布局属性——请使用 `useSettingsStore` 进行读写：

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

`ComponentDensity` 为 `'compact' | 'standard' | 'comfortable'`。表格、列表和表单会通过主题间距令牌（spacing tokens）对其做出响应。

## 认证布局 {#auth-layouts}

共有三种认证外壳布局。它们均采用带有帮助链接的页眉模式，区别在于表单的呈现框架。它们都不依赖 `LayoutProvider`。

### `<AuthCenteredLayout>` {#authcenteredlayout}

淡雅渐变背景上的居中卡片表单——登录 / 注册 / 重置密码 / 验证页面的默认布局。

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

| 属性 | 类型 | 默认值 |
| ---- | ---- | ------ |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `maxWidth` | `number \| string` | `420` |
| `sx` | `SxProps<Theme>` | — |

配套组件：`AuthCenteredContent` —— 一个独立的卡片包装器（`children`、`maxWidth = 420`、`sx`），用于自行组合居中布局外壳。

### `<AuthSplitLayout>` {#authsplitlayout}

分屏布局：左侧为品牌插画区域（在 `md` 断点以下隐藏），右侧为表单区域。页眉内置帮助链接。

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

| 属性 | 类型 | 默认值 |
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

插画区域在 `md` 断点以下会自动隐藏，此时表单将占据全部宽度。配套组件 `AuthSplitIllustration`（`title` / `subtitle` / `illustration` / `sx`）和 `AuthSplitContent`（`children` / `maxWidth` / `sx`）可用于组装自定义分屏布局。

### `<AuthSimpleLayout>` {#authsimplelayout}

仅包含帮助链接页眉的极简布局外壳——适用于错误页（404 / 500）、维护页或紧凑型认证表单。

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

| 属性 | 类型 | 默认值 |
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

启用 `compact` 时，内容会居中放置在宽度为 `448px` 的列中；否则会填充到 `<Container maxWidth={maxWidth}>` 容器内。配套组件：`SimpleCompactContent`（`children` / `sx`）可单独作为紧凑型包装器使用。

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout` 会自动为你挂载一个 `LayoutProvider`。仅当你基于核心原语构建自定义仪表盘风格外壳，且需要访问布局配置与导航状态时，才需要直接使用它。

```tsx
import { LayoutProvider, useLayoutContext } from '@omnitron-dev/prism/layouts';

<LayoutProvider initialConfig={{ navigationMenuType: 'combo' }} persistKey="admin">
  <CustomShell />
</LayoutProvider>
```

| 属性 | 类型 | 默认值 |
| ---- | ---- | ------ |
| `children` | `ReactNode` | — |
| `initialConfig` | `Partial<LayoutConfig>` | — |
| `persistKey` | `string` | — |

`LayoutConfig` 包含以下配置项：`navigationMenuType`（`'sidenav' \| 'topnav' \| 'combo'`）、`sidenavVariant`（`'default' \| 'mini' \| 'stacked'`）、`sidenavCollapsed`、`topnavVariant`、`navColor`（`'default' \| 'vibrant' \| 'integrate'`）、`drawerOpen`、`drawerWidth` 以及 `compactLayout`。

### Hooks {#hooks}

| Hook | 返回值 |
| ---- | ------ |
| `useLayoutContext()` | 完整上下文：`config`、`isMobile`、`setConfig`、`toggleDrawer`、`toggleSidenavCollapse`、`setNavigationMenuType`、`setSidenavVariant`、`setNavColor`、`openItems` / `toggleItem` / `isItemOpen`、`isNavItemActive`、`isNestedItemActive`。在 `LayoutProvider` 外部调用将抛出异常。 |
| `useLayoutConfig()` | 仅返回当前的 `LayoutConfig`。 |
| `useSidenavVisible()` | 当为 `'sidenav'` / `'combo'` 时返回 `true`。 |
| `useTopnavVisible()` | 当为 `'topnav'` / `'combo'` 时返回 `true`。 |
| `useNavActive(pathname)` | 返回给定路径的 `{ isItemActive, isNestedActive }`（请从路由中传入 `useLocation().pathname`）。 |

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

## 核心原语（自定义外壳） {#core-primitives-custom-shells}

<PrismExample example="doc-layout" hydrate="visible" locale="zh" />

当所有预设布局外壳都不满足需求时，你可以使用核心原语自行组合。这里并没有 `<CoreLayout>` 组件——`LayoutSection` 是根容器，`HeaderSection` 是基于插槽的页眉，而 `MainSection` 则是带内边距的 `<main>` 区域。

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

| 属性 | 类型 | 说明 |
| ---- | ---- | ---- |
| `headerSection` | `ReactNode` | 渲染在顶部 |
| `sidebarSection` | `ReactNode` | 传入时渲染为侧边栏 + 主内容区的 Flex 行布局 |
| `footerSection` | `ReactNode` | 渲染在主内容列的底部 |
| `children` | `ReactNode` | 主体内容 |
| `cssVars` | `Record<string, string \| number>` | 覆盖布局 CSS 变量 |
| `sx` | `SxProps<Theme>` | — |

`MainSection` 仅接收 `children` 和 `sx`（带内边距的 `<main>` Flex 列容器）。

### `HeaderSection` {#headersection}

一个支持粘性定位、基于插槽并带有滚动模糊与阴影效果的 `AppBar`。仪表盘布局以及分屏/极简认证布局内部均使用了该组件，也可单独使用。

| 属性 | 类型 | 默认值 | 说明 |
| ---- | ---- | ------ | ---- |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | 各插槽对应的 `SxProps` + `container` | — | 为每个插槽设置样式 |
| `disableSticky` | `boolean` | `false` | 使用 `position="static"` |
| `disableOffset` | `boolean` | `false` | 禁用滚动模糊背景层 |
| `disableElevation` | `boolean` | `false` | 禁用滚动阴影 |
| `containerized` | `boolean` | `false` | 将工具栏包裹在限制最大宽度的 `Container` 中 |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | 启用 `containerized` 时的容器宽度 |
| `sx` | `SxProps<Theme>` | — | — |

配套组件 `HeaderToolbar`（`children` / `sx`）是不带 `AppBar` 包装器的纯工具栏。

### `UserMenu` {#usermenu}

以头像为触发器的账户下拉菜单，专为页眉的 `rightArea` 插槽设计。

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

| 属性 | 类型 | 默认值 |
| ---- | ---- | ------ |
| `user` | `UserMenuUser`（`{ name; email?; avatarUrl?; role? }`） | —（必填） |
| `menuItems` | `UserMenuItem[]` | — |
| `header` / `footer` | `ReactNode` | — |
| `avatarSize` | `'small' \| 'medium' \| 'large'` | `'medium'` |
| `showEmail` | `boolean` | — |
| `showRole` | `boolean` | — |
| `sx` / `popoverSx` | `SxProps<Theme>` | — |
| `onOpen` / `onClose` | `() => void` | — |

每个 `UserMenuItem` 的结构为 `{ key, label, icon?, onClick?, destructive?, disabled?, dividerAfter? }`。

## 在同一应用中混用多种布局 {#mixing-layouts-in-one-app}

布局本质上只是路由元素包装器——其余路由匹配交给 react-router 7 处理即可：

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

（`ConsoleShell` 即本页顶部展示的 `DashboardLayout` 包装组件；它会为匹配到的子路由渲染 `<Outlet />`。）

## 另请参阅 {#see-also}

- [区块](./blocks.md) — 常用于布局内部的高阶组合模块
- [组件目录](./components.md) — 自定义布局中使用的基础组件
- [主题](./theme.md) — 密度与间距 Token
