---
sidebar_position: 4
id: "zh/frontend/prism/layouts"
slug: "/zh/docs/frontend/prism/layouts"
title: "布局"
description: "DashboardLayout + 三种认证布局 + 核心布局原语。"
locale: "zh"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "038d045f41720dd7"
---

# 布局 {#layouts}

布局是页面外壳（page-shell）组件 —— 它们负责外围框架（侧边栏、页眉、页脚），并将你的路由内容（通常是 react-router 的 `<Outlet />`）嵌入其中。

所有内容均位于**单一**子路径 `@omnitron-dev/prism/layouts` 下。**不存在** `/layouts/dashboard`、`/layouts/auth` 或 `/layouts/core` 等深层导入路径 —— 包的 `exports` 映射仅声明了 `./layouts`，因此深层导入无法解析。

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
| `DashboardLayout` | 完整的应用外壳 —— 侧边导航 / 顶部导航 / 组合导航 + 页眉 + 内容区 |
| `DashboardContent` | 带有内边距的内容包装器，用于仪表盘 `<main>` 内部 |
| `PanelLayout` / `SidebarToggle` | 具有独立折叠状态和共享边缘控件的嵌套导航 |
| `Sidenav` / `MobileSidenav` | 桌面端 / 移动端侧边栏（由 `DashboardLayout` 渲染） |
| `AuthCenteredLayout` | 卡片居中式认证外壳（登录 / 注册 / 重置密码） |
| `AuthSplitLayout` | 分屏式认证外壳（插图 + 表单） |
| `AuthSimpleLayout` | 极简认证 / 错误 / 维护页面外壳 |
| `LayoutProvider` | 保存布局配置与导航状态的上下文提供器 |
| `LayoutSection` / `MainSection` | 用于构建自定义外壳的结构原语 |
| `HeaderSection` / `HeaderToolbar` | 基于插槽的吸顶页眉 |
| `UserMenu` | 用于页眉 `rightArea` 的头像触发式账户下拉菜单 |

这里**没有**单一的 `<AuthLayout>` 组件（仅有 `AuthLayoutProps` / `AuthLayoutVariant` _类型_），也**没有** `<CoreLayout>` —— 极简外壳可通过组合 `LayoutSection` + `HeaderSection` 来构建，或直接使用 `AuthSimpleLayout`。

## 使用 `<PanelLayout>` 实现二级导航 {#secondary-navigation-with-panellayout}

在应用中只使用一个 `DashboardLayout`，并在其内部放置 `PanelLayout` 来承载语料库内容、文档导航、图谱索引或管理工具。每个面板都可以独立折叠。当面板折叠或其移动端抽屉打开时，主编辑器会保持挂载状态。将面板渲染为函数，可以在保留同一组件及其实例状态的同时提供紧凑导航；普通的 React 节点在折叠时则会保持挂载但处于隐藏状态。移动端抽屉在多次打开之间会保留其主体内容。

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

`PanelLayout` 不依赖路由器。当宿主切换选中项后，`navigationKey` 会关闭移动端抽屉；基于路由的应用可以传入 `useLocation().key`，它不会重置桌面端的折叠偏好。请为应用侧边栏和每种嵌套面板使用不同的 `persistKey` 值。默认桌面端断点为 `md`，展开宽度为 264 px，吸顶偏移量（sticky offset）为 88 px。紧凑型导轨（compact rail）宽度为 64 px，且两种模式下的高度相同：默认为 `calc(100dvh - (offset + 24px))`。对于图谱等嵌入式界面，可以覆写 `height`，并按需调整 `collapsedWidth`、`layoutQuery`、`width`、`offset` 和 `sx`。`DocSidebar` 支持 `compact`、完整的工具提示/无障碍标签、当前激活目标标识以及可选的条目 `shortLabel` 值。当需要保留输入状态时，应隐藏辅助搜索控件而非将其卸载。仪表盘与嵌套面板共享 `SidebarToggle` 和主题化的 `Scrollbar`；通过 Prism 的 CSS 基线，滚动条样式也会应用到嵌套的溢出滚动区域。使用精确指针设备时，滑块会在区域内悬停或获得键盘焦点时显示，且不会引发布局变化。触摸输入会保持原生控件可见；强制颜色模式（forced-colors mode）会保留原生颜色与尺寸。

它使用原生 MUI 控件和共享的 Prism 设置存储（包括其存储失败降级方案）。跨越移动端断点时面板主体可能会重新挂载；请将持久化的草稿和搜索状态提升到所属业务功能中管理。

`DashboardLayout.labels` 用于本地化打开/关闭导航、折叠/展开、主地标（main landmark）及跳转链接的文本。`slotProps.main.id` 和 `className` 可与应用的焦点管理及片段导航集成。其移动端抽屉会在实际发生路由导航时关闭；折叠状态下的导航目标仍保留无障碍名称和 `aria-current` 值。公共网站与工作区应分别渲染各自独立的外壳，而不要将完整应用塞入一个受限的营销页面容器中。

## `<DashboardLayout>` {#dashboardlayout}

管理端 / 运维控制台外壳。它使用 [`LayoutProvider`](#layoutprovider) 包裹子元素，并根据 `initialConfig.navigationMenuType`（默认为 `'sidenav'`）渲染页眉以及侧边导航、顶部导航或两者兼有。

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

### 有界工作区 {#bounded-workspaces}

对于终端、编辑器和基础设施控制台，请设置 `contentMode="workspace"`。该外壳会采用 `100dvh` 高度，将页眉和页脚保留在可用高度内，并为主区域设置 `minHeight: 0` 和隐藏溢出（overflow hidden）。子元素应使用带有 `minHeight: 0` 和 `minWidth: 0` 的 Flex 布局尺寸；并将滚动条放在真正需要滚动的面板上。如需在同一外壳内滚动普通页面，请使用 `slotProps={{ main: { sx: { overflowY: 'auto' } } }}`。默认的 `document` 模式会为其他应用保留正常的页面滚动行为。

### 属性 {#props}

| 属性 | 类型 | 默认值 | 说明 |
| ---- | ---- | ------ | ---- |
| `children` | `ReactNode` | — | 页面内容（即你的 `<Outlet />`） |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | 文档流模式，或由各面板自行管理滚动的视口有界外壳 |
| `navData` | `LayoutNavData` | — | 导航树 —— `LayoutNavSection[]`（见下文） |
| `headerSlots` | `HeaderSlots` | — | 按插槽划分的页眉内容（`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`） |
| `logo` | `ReactNode` | — | 显示在侧边导航栏中的徽标（同时也作为移动端页眉左侧插槽内容） |
| `footer` | `ReactNode` | — | 渲染在主列底部的内容 |
| `sidenavFooter` | `ReactNode` | — | 固定在侧边导航栏内部的页脚内容 |
| `layoutQuery` | `Breakpoint` | `'lg'` | 断点阈值：达到或高于该断点时显示桌面端侧边导航栏，并隐藏移动端抽屉/菜单按钮 |
| `initialConfig` | `Partial<LayoutConfig>` | — | 初始布局配置（导航类型、侧边导航栏变体、导航颜色等） |
| `persistKey` | `string` | — | 设置后，侧边导航栏折叠状态会以该键名持久化到 `localStorage`。请为每个布局使用唯一键名（例如 `'main'`、`'admin'`） |
| `slotProps` | `{ header?, main? }` | — | `header` 会透传给 `HeaderSection`；`main` 接收 `{ sx, disablePadding, maxWidth }` |

这里**没有** `brand` / `navItems` / `topRight` / `topLeft` / `sidebarWidth` / `defaultCollapsed` / `persistCollapse` / `showBreadcrumbs` / `userRoles` 这些属性。页眉通过 `headerSlots` 组合；徽标通过 `logo` 传入；导航使用 `navData`；而导航项的可见性则通过每个条目上的 `allowedRoles` / `allowedPermissions` 来声明（参见 [`LayoutNavItem`](#layoutnavitem)）。

:::note{title="移动端菜单按钮自动注入"}
当侧边导航栏处于启用状态时，在低于 `layoutQuery` 的视口下，`DashboardLayout` 会自动向页眉的 `leftArea` 注入一个汉堡菜单 `<IconButton>`（用于切换移动端抽屉）。你无需手动添加 —— 你通过 `headerSlots.leftArea` 传入的任何内容都会渲染在它**之后**。
:::

### `LayoutNavData` {#layoutnavdata}

导航是一组**分区（section）**列表，每个分区包含一个可选的子标题（subheader）和一组导航项列表：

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

侧边栏和顶部导航会根据当前路径名（pathname）高亮对应的分区。从 Prism 0.4.15 起，内部链接可以携带查询过滤参数或片段（fragment），同时仍能将其所属分区标记为激活状态。例如，指向 `/projects/reports/apps?stack=dev` 的链接在访问 `/projects/reports/apps/dev/api` 时依然会保持高亮。

- **精确匹配**会在移除查询参数、片段和末尾斜杠后比较路径段。
- **`deepMatch`** 默认也会匹配子路径。在工作区概览页上可设置 `deepMatch: false`，这样在打开子页面时高亮会切换到对应的子页面。
- **`selectionPrefix`** 可为备用 URL 添加字面量前缀。例如 `/communities` 对应的条目可以使用 `selectionPrefix: '/c/'`，从而在 `/c/opensource` 路径下保持激活。末尾的斜杠可将此前缀与 `/calendar` 区分开来。

带有 `children` 的条目会渲染为可内联展开的分组；当任意后代条目处于激活状态时，父级条目也会保持高亮。

### 行为 {#behaviour}

- **导航类型** —— `initialConfig.navigationMenuType` 可选择 `'sidenav'`（默认）、`'topnav'` 或 `'combo'`（两者兼用）。`sidenav` 和 `combo` 会渲染 `Sidenav` + `MobileSidenav`；`topnav` 和 `combo` 会渲染 `Topnav` 栏。
- **侧边导航栏变体** —— `initialConfig.sidenavVariant` 可选 `'default'`、`'mini'` 或 `'stacked'`；宽度来自 `DRAWER_WIDTHS`（`full: 280`、`mini: 73`、`stackedExpanded: 300`、`stackedCollapsed: 72`）。
- **响应式** —— 在 `layoutQuery` 及以上断点，会显示桌面端 `Sidenav`，主内容区会根据抽屉宽度进行偏移；低于该断点时，侧边栏会变为由自动注入的页眉菜单按钮控制的 `MobileSidenav` 抽屉。
- **折叠状态持久化** —— 切换折叠状态会以 `persistKey` 为键持久化到设置存储中（并在挂载时恢复）。如果未设置 `persistKey`，折叠状态仅保存在内存中。
- **无障碍性** —— 渲染指向 `#main-content` 的 `SkipLink`、`role="main"` 地标区域，以及用于页眉/导航的 ARIA 标签。

### `DashboardContent` {#dashboardcontent}

用于仪表盘 `<main>` 内部内容的可选带内边距包装器（当你未传入 `slotProps.main` 时非常方便）：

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

密度是 Prism 设置存储中的一项配置，而不是布局属性 —— 可通过 `useSettingsStore` 进行读写：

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

`ComponentDensity` 的类型为 `'compact' | 'standard' | 'comfortable'`。表格、列表和表单会通过主题间距令牌（spacing tokens）对其做出响应。

## 认证布局 {#auth-layouts}

系统提供了三种认证外壳。它们共享带有帮助链接的页眉模式，但在表单的框架呈现方式上有所不同。这三种布局均不要求使用 `LayoutProvider`。

### `<AuthCenteredLayout>` {#authcenteredlayout}

位于柔和渐变背景上的卡片居中式表单 —— 登录 / 注册 / 重置密码 / 验证页面的默认选择。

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

配套组件：`AuthCenteredContent` —— 一个独立的卡片包装器（`children`、`maxWidth = 420`、`sx`），用于组合你自己的居中式外壳。

### `<AuthSplitLayout>` {#authsplitlayout}

分屏布局：左侧为品牌插图面板（在 `md` 断点以下隐藏），右侧为表单。页眉内置了帮助链接。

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

插图面板会在 `md` 断点以下隐藏；此时表单将占据全部宽度。配套组件 `AuthSplitIllustration`（`title` / `subtitle` / `illustration` / `sx`）和 `AuthSplitContent`（`children` / `maxWidth` / `sx`）可让你组装自定义的分屏布局。

### `<AuthSimpleLayout>` {#authsimplelayout}

仅包含帮助链接页眉的极简外壳 —— 适用于错误页（404 / 500）、维护页或紧凑型认证表单。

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

启用 `compact` 后，内容会居中显示在 `448px` 宽的列中；否则会填充 `<Container maxWidth={maxWidth}>`。配套组件：`SimpleCompactContent`（`children` / `sx`），用于单独使用紧凑型内容包装器。

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout` 会为你挂载一个 `LayoutProvider`。仅当你基于原语构建自定义的仪表盘风格外壳，且需要访问布局配置和导航状态时，才需要直接使用它。

```tsx
import { LayoutProvider, useLayoutContext } from '@omnitron-dev/prism/layouts';

<LayoutProvider initialConfig={{ navigationMenuType: 'combo' }} persistKey="admin">
  <CustomShell />
</LayoutProvider>
```

| 属性 | 类型 | 默认值 |
| ---- | ---- | ------- |
| `children` | `ReactNode` | — |
| `initialConfig` | `Partial<LayoutConfig>` | — |
| `persistKey` | `string` | — |

`LayoutConfig` 包含：`navigationMenuType`（`'sidenav' \| 'topnav' \| 'combo'`）、`sidenavVariant`（`'default' \| 'mini' \| 'stacked'`）、`sidenavCollapsed`、`topnavVariant`、`navColor`（`'default' \| 'vibrant' \| 'integrate'`）、`drawerOpen`、`drawerWidth` 以及 `compactLayout`。

### Hooks {#hooks}

| Hook | 返回值 |
| ---- | ------- |
| `useLayoutContext()` | 完整上下文：`config`、`isMobile`、`setConfig`、`toggleDrawer`、`toggleSidenavCollapse`、`setNavigationMenuType`、`setSidenavVariant`、`setNavColor`、`openItems` / `toggleItem` / `isItemOpen`、`isNavItemActive`、`isNestedItemActive`。在 `LayoutProvider` 外部调用时会抛出异常。 |
| `useLayoutConfig()` | 仅返回当前的 `LayoutConfig`。 |
| `useSidenavVisible()` | 当为 `'sidenav'` / `'combo'` 时返回 `true`。 |
| `useTopnavVisible()` | 当为 `'topnav'` / `'combo'` 时返回 `true`。 |
| `useNavActive(pathname)` | 返回给定路径名的 `{ isItemActive, isNestedActive }`（请传入路由中的 `useLocation().pathname`）。 |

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

当内置外壳均不符合需求时，可以使用核心原语自行组合。这里没有 `<CoreLayout>`——`LayoutSection` 作为根容器，`HeaderSection` 作为基于插槽的页眉，而 `MainSection` 则是一个带有内边距的 `<main>`。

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
| ---- | ---- | ----- |
| `headerSection` | `ReactNode` | 渲染在顶部 |
| `sidebarSection` | `ReactNode` | 存在时将渲染为 flex 侧边栏+主内容行 |
| `footerSection` | `ReactNode` | 渲染在主列底部 |
| `children` | `ReactNode` | 主内容 |
| `cssVars` | `Record<string, string \| number>` | 覆盖布局 CSS 变量 |
| `sx` | `SxProps<Theme>` | — |

`MainSection` 仅接收 `children` + `sx`（带有内边距的 `<main>` flex 列）。

### `HeaderSection` {#headersection}

一个吸顶的、基于插槽的 `AppBar`，带有滚动模糊/阴影提升效果。在仪表盘布局以及分栏/简洁认证布局内部使用，也可独立使用。

| 属性 | 类型 | 默认值 | 说明 |
| ---- | ---- | ------- | ----- |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | 每个插槽的 `SxProps` + `container` | — | 为每个插槽设置样式 |
| `disableSticky` | `boolean` | `false` | 使用 `position="static"` |
| `disableOffset` | `boolean` | `false` | 禁用滚动模糊背景层 |
| `disableElevation` | `boolean` | `false` | 禁用滚动阴影 |
| `containerized` | `boolean` | `false` | 将工具栏包裹在限制最大宽度的 `Container` 中 |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | 启用 `containerized` 时的容器宽度 |
| `sx` | `SxProps<Theme>` | — | — |

配套的 `HeaderToolbar`（`children` / `sx`）是不带 `AppBar` 外壳的纯工具栏。

### `UserMenu` {#usermenu}

头像触发的账户下拉菜单，专为页眉的 `rightArea` 设计。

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
| ---- | ---- | ------- |
| `user` | `UserMenuUser`（`{ name; email?; avatarUrl?; role? }`） | —（必填） |
| `menuItems` | `UserMenuItem[]` | — |
| `header` / `footer` | `ReactNode` | — |
| `avatarSize` | `'small' \| 'medium' \| 'large'` | `'medium'` |
| `showEmail` | `boolean` | — |
| `showRole` | `boolean` | — |
| `sx` / `popoverSx` | `SxProps<Theme>` | — |
| `onOpen` / `onClose` | `() => void` | — |

每个 `UserMenuItem` 的结构为 `{ key, label, icon?, onClick?, destructive?, disabled?, dividerAfter? }`。

## 在同一应用中混合使用多种布局 {#mixing-layouts-in-one-app}

布局本质上只是路由元素包装器——其余部分由 react-router 7 处理：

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

（`ConsoleShell` 即本页顶部展示的 `DashboardLayout` 包装器；它会为匹配的子路由渲染 `<Outlet />`。）

## 另请参阅 {#see-also}

- [区块](./blocks.md) — 常置于布局内部的组合区块
- [组件目录](./components.md) — 自定义布局中使用的组件
- [主题](./theme.md) — 密度与间距令牌
