---
sidebar_position: 4
id: "zh/frontend/prism/layouts"
slug: "/zh/docs/frontend/prism/layouts"
title: "布局"
description: "DashboardLayout、三种认证布局以及核心布局原语。"
locale: "zh"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "7caf170d516dcb5d"
---

# 布局 {#layouts}

布局是页面外壳（shell）组件——它们负责管理界面框架（侧边栏、页眉、页脚），并将路由内容（通常是 react-router 的 `<Outlet />`）嵌入其中。

所有内容都位于**单一**子路径 `@omnitron-dev/prism/layouts` 下。**不存在** `/layouts/dashboard`、`/layouts/auth` 或 `/layouts/core` 这类深层导入——包的 `exports` 映射仅声明了 `./layouts`，因此深层导入无法解析。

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
| `DashboardLayout` | 完整的应用程序外壳——侧边栏 / 顶部导航栏 / 组合导航 + 页眉 + 内容区 |
| `DashboardContent` | 用于在仪表盘 `<main>` 内部使用的带内边距内容包装器 |
| `PanelLayout` / `SidebarToggle` | 具有独立折叠状态和共享边缘控件的嵌套导航 |
| `Sidenav` / `MobileSidenav` | 桌面端 / 移动端侧边栏（由 `DashboardLayout` 渲染） |
| `AuthCenteredLayout` | 卡片居中的认证外壳（登录 / 注册 / 重置密码） |
| `AuthSplitLayout` | 分屏认证外壳（插画 + 表单） |
| `AuthSimpleLayout` | 极简认证 / 错误 / 维护页面外壳 |
| `LayoutProvider` | 保存布局配置与导航状态的上下文提供者 |
| `LayoutSection` / `MainSection` | 用于自定义外壳的结构原语 |
| `HeaderSection` / `HeaderToolbar` | 基于插槽的粘性页眉 |
| `UserMenu` | 用于页眉 `rightArea` 的头像触发账户下拉菜单 |

**不存在**单一的 `<AuthLayout>` 组件（只有 `AuthLayoutProps` / `AuthLayoutVariant` _类型_），也**不存在** `<CoreLayout>`——极简外壳通过 `LayoutSection` + `HeaderSection` 组合而成，或者直接使用 `AuthSimpleLayout`。

## 使用 `<PanelLayout>` 实现二级导航 {#secondary-navigation-with-panellayout}

在应用中使用一个 `DashboardLayout`，并在其内部放置 `PanelLayout` 来呈现语料库目录、文档导航、图谱索引或管理工具。每个面板都可以独立折叠。当面板折叠或其移动端抽屉打开时，主编辑器会保持挂载状态。将面板渲染为函数，可以在保留同一组件及其状态的同时提供紧凑导航。普通 React 节点在折叠时会保持挂载但处于隐藏状态。移动端抽屉在多次打开之间会保留其主体内容。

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

`PanelLayout` 不依赖路由器。当宿主更改选择后，`navigationKey` 会关闭移动端抽屉；基于路由的应用可以传入 `useLocation().key`。它不会重置桌面端的偏好设置。请为应用侧边栏和每种嵌套面板使用不同的 `persistKey` 值。默认桌面端断点为 `md`，展开宽度为 264 px，粘性偏移量为 88 px。紧凑导航轨宽度为 64 px。两种模式下的高度相同：默认为 `calc(100dvh - (offset + 24px))`。对于图谱等嵌入式界面，可根据需要覆盖 `height`，以及 `collapsedWidth`、`layoutQuery`、`width`、`offset` 和 `sx`。`DocSidebar` 支持 `compact` 模式、完整的工具提示/无障碍标签、当前激活目标标识以及可选的条目 `shortLabel` 值。当需要保留输入状态时，应隐藏辅助搜索控件而不是卸载它们。仪表盘与嵌套面板共享 `SidebarToggle` 和主题化的 `Scrollbar`；滚动条样式也会通过 Prism 的 CSS 基线应用到嵌套的溢出区域。在精细指针设备上，滑块会在区域内悬停或获得键盘焦点时显现，且不改变布局。触摸输入会保持原生控件可见；强制颜色模式会保留原生颜色和尺寸。

它使用原生 MUI 控件以及共享的 Prism 设置存储（包括其存储失败时的回退机制）。跨越移动端断点时，面板主体可能会重新挂载；请将需要持久保留的草稿和搜索状态提升到所属的功能模块中。

`DashboardLayout.labels` 用于本地化打开/关闭导航、折叠/展开、主地标以及跳转链接。`slotProps.main.id` 和 `className` 可与应用的焦点控制及片段导航集成。其移动端抽屉会在实际发生路由导航时关闭；折叠后的导航目标仍保留无障碍名称和 `aria-current` 值。公共网站和工作区应分别渲染各自的外壳，而不应将完整应用放在受限的营销页面容器中。

## `<DashboardLayout>` {#dashboardlayout}

管理端 / 操作员控制台外壳。它会用 [`LayoutProvider`](#layoutprovider) 包裹其子元素，并渲染一个页眉以及侧边导航栏、顶部导航栏或两者兼有——由 `initialConfig.navigationMenuType` 控制（默认为 `'sidenav'`）。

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

对于终端、编辑器和基础设施控制台，请设置 `contentMode="workspace"`。该外壳使用 `100dvh`，将页眉和页脚保留在可用高度内，并为主要区域设置 `minHeight: 0` 和隐藏溢出。子元素应使用带有 `minHeight: 0` 和 `minWidth: 0` 的弹性布局尺寸，并将滚动行为交给负责滚动的面板本身。若要在同一外壳内滚动普通页面，请使用 `slotProps={{ main: { sx: { overflowY: 'auto' } } }}`。默认的 `document` 模式会为其他应用保留正常的页面滚动。

### 属性 {#props}

| 属性 | 类型 | 默认值 | 说明 |
| ---- | ---- | ------ | ---- |
| `children` | `ReactNode` | — | 页面内容（即你的 `<Outlet />`） |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | 文档流模式，或由各面板自行管理滚动的视口受限外壳 |
| `navData` | `LayoutNavData` | — | 导航树 —— `LayoutNavSection[]`（见下文） |
| `headerSlots` | `HeaderSlots` | — | 按插槽划分的页眉内容（`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`） |
| `logo` | `ReactNode` | — | 显示在侧边导航栏（以及移动端页眉左侧插槽）中的 Logo |
| `compactLogo` | `ReactNode` | — | 显示在折叠 / 迷你导航轨中的紧凑型 Logo |
| `labels` | `Partial<DashboardLabels>` | — | 用于外壳导航控件的本地化无障碍标签 |
| `footer` | `ReactNode` | — | 渲染在主列底部的页脚内容 |
| `sidenavFooter` | `ReactNode` | — | 固定在侧边导航栏内部的页脚内容 |
| `layoutQuery` | `Breakpoint` | `'lg'` | 达到或高于该断点时，桌面端侧边导航栏显示，同时隐藏移动端抽屉 / 菜单按钮 |
| `initialConfig` | `Partial<LayoutConfig>` | — | 初始布局配置（导航类型、侧边栏变体、导航颜色等） |
| `persistKey` | `string` | — | 设置后，侧边导航栏的折叠状态会以此键持久化到 `localStorage`。请为每个布局使用唯一的键（例如 `'main'`、`'admin'`） |
| `slotProps` | `{ header?, main? }` | — | `header` 会透传给 `HeaderSection`；`main` 接受 `{ id, className, sx, disablePadding, maxWidth }` |

**不存在** `brand` / `navItems` / `topRight` / `topLeft` / `sidebarWidth` / `defaultCollapsed` / `persistCollapse` / `showBreadcrumbs` / `userRoles` 属性。页眉通过 `headerSlots` 组合；Logo 通过 `logo` 传入；导航使用 `navData`；导航项的可见性则通过每个条目上的 `allowedRoles` / `allowedPermissions` 表示（参见 [`LayoutNavItem`](#layoutnavitem)）。

:::note{title="移动端菜单按钮会自动注入"}
当启用侧边导航栏时，`DashboardLayout` 会在低于 `layoutQuery` 断点时自动向页眉的 `leftArea` 注入一个汉堡菜单 `<IconButton>`（用于切换移动端抽屉）。你无需手动添加——你在 `headerSlots.leftArea` 中传入的任何内容都会渲染在它**之后**。
:::

### `LayoutNavData` {#layoutnavdata}

导航是由多个**分组（section）**组成的列表，每个分组包含一个可选的子标题和一组导航项：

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

侧边栏和顶部导航栏会高亮显示当前路径所属的分组。自 Prism 0.4.15 起，内部链接可以携带查询参数或片段标识，并依然将其所属分组标记为激活状态。例如，指向 `/projects/reports/apps?stack=dev` 的链接在访问 `/projects/reports/apps/dev/api` 时仍会保持高亮。

- **精确匹配**会在移除查询参数、片段标识和末尾斜杠后比较路径段。
- **`deepMatch`** 默认也会匹配子路径。在工作区概览页上可设置 `deepMatch: false`，以便在打开子分区时将高亮状态移动到该子分区。
- **`selectionPrefix`** 可为备用 URL 添加字面前缀。例如，位于 `/communities` 的条目可以使用 `selectionPrefix: '/c/'`，从而在 `/c/opensource` 上保持激活状态。末尾的斜杠用于将该前缀与 `/calendar` 区分开。

带有 `children` 的条目会渲染为可内联展开的分组；当其任意后代条目处于激活状态时，父级条目会保持高亮。

### 行为特征 {#behaviour}

- **导航类型** — `initialConfig.navigationMenuType` 用于选择 `'sidenav'`（默认）、`'topnav'` 或 `'combo'`（两者兼有）。sidenav 和 combo 模式会渲染 `Sidenav` + `MobileSidenav`；topnav 和 combo 模式会渲染 `Topnav` 栏。
- **侧边栏变体** — `initialConfig.sidenavVariant` 可选 `'default'`、`'mini'` 或 `'stacked'`；宽度来自 `DRAWER_WIDTHS`（`full: 280`、`mini: 73`、`stackedExpanded: 300`、`stackedCollapsed: 72`）。
- **响应式** — 达到或高于 `layoutQuery` 断点时，桌面端 `Sidenav` 显示，主内容区按抽屉宽度产生偏移；低于该断点时，侧边栏变为由自动注入的页眉菜单按钮触发的 `MobileSidenav` 抽屉。`MobileSidenav` 通过 `useTheme()` 解析断点（兼容自定义主题或默认 MUI 主题），并在视口放大至 `layoutQuery` 或路由发生变化时立即关闭已打开的抽屉（`transitionDuration: 0`，释放模态焦点陷阱和页面滚动锁定）。
- **折叠状态持久化** — 切换折叠状态会以 `persistKey` 为键持久化到设置存储中（并在挂载时恢复）。未设置 `persistKey` 时，折叠状态仅保存在内存中。
- **无障碍支持** — 会渲染指向 `#main-content` 的 `SkipLink`、`role="main"` 地标，以及用于页眉和导航的 ARIA 标签。

### `DashboardContent` {#dashboardcontent}

用于包裹渲染在仪表盘 `<main>` 内部内容的可选带内边距包装器（当你未传入 `slotProps.main` 时非常方便）：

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

`ComponentDensity` 的取值为 `'compact' | 'standard' | 'comfortable'`。表格、列表和表单会通过主题间距令牌对其作出响应。

## 认证布局 {#auth-layouts}

共有三种认证布局外壳。它们共享带有帮助链接的页眉模式，但在表单的布局框架上有所不同。它们都不需要 `LayoutProvider`。

### `<AuthCenteredLayout>` {#authcenteredlayout}

在柔和渐变背景上的居中卡片表单——登录 / 注册 / 重置密码 / 验证页面的默认布局。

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
| ---- | ---- | ------- |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `maxWidth` | `number \| string` | `420` |
| `sx` | `SxProps<Theme>` | — |

配套组件：`AuthCenteredContent` —— 一个独立的卡片容器（`children`、`maxWidth = 420`、`sx`），用于自行组合居中布局外壳。

### `<AuthSplitLayout>` {#authsplitlayout}

分栏布局：左侧为品牌插画面板（在 `md` 断点以下隐藏），右侧为表单。页眉中内置了帮助链接。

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

在 `md` 断点以下会隐藏插画面板，此时表单将占满整个宽度。配套组件 `AuthSplitIllustration`（`title` / `subtitle` / `illustration` / `sx`）和 `AuthSplitContent`（`children` / `maxWidth` / `sx`）可让你自行组装自定义分栏布局。

### `<AuthSimpleLayout>` {#authsimplelayout}

仅包含帮助链接页眉的极简布局外壳——适用于错误页面（404 / 500）、维护页面或紧凑型认证表单。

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

启用 `compact` 时，内容会居中显示在 `448px` 宽的列中；否则会填充在 `<Container maxWidth={maxWidth}>` 内。配套组件：`SimpleCompactContent`（`children` / `sx`），可单独用作紧凑容器。

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout` 会自动为你挂载 `LayoutProvider`。仅当你使用基础原语构建自定义仪表盘风格外壳，且需要访问布局配置和导航状态时，才需要直接使用它。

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

`LayoutConfig` 包含以下配置项：`navigationMenuType`（`'sidenav' \| 'topnav' \| 'combo'`）、`sidenavVariant`（`'default' \| 'mini' \| 'stacked'`）、`sidenavCollapsed`、`topnavVariant`、`navColor`（`'default' \| 'vibrant' \| 'integrate'`）、`drawerOpen`、`drawerWidth` 以及 `compactLayout`。

### Hooks {#hooks}

| Hook | 返回值 |
| ---- | ------- |
| `useLayoutContext()` | 完整上下文：`config`、`isMobile`、`setConfig`、`toggleDrawer`、`toggleSidenavCollapse`、`setNavigationMenuType`、`setSidenavVariant`、`setNavColor`、`openItems` / `toggleItem` / `isItemOpen`、`isNavItemActive`、`isNestedItemActive`。在 `LayoutProvider` 外部调用会抛出异常。 |
| `useLayoutConfig()` | 仅返回当前的 `LayoutConfig`。 |
| `useSidenavVisible()` | 当为 `'sidenav'` / `'combo'` 时返回 `true`。 |
| `useTopnavVisible()` | 当为 `'topnav'` / `'combo'` 时返回 `true`。 |
| `useNavActive(pathname)` | 返回给定路径名对应的 `{ isItemActive, isNestedActive }`（请从路由中传入 `useLocation().pathname`）。 |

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

## 核心原语（自定义布局外壳） {#core-primitives-custom-shells}

<PrismExample example="doc-layout" hydrate="visible" locale="zh" />

当所有预设布局外壳都不满足需求时，可以使用核心原语自行组合。这里没有 `<CoreLayout>` 组件——`LayoutSection` 是根容器，`HeaderSection` 是基于插槽的页眉，`MainSection` 则是带有内边距的 `<main>` 容器。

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
| `sidebarSection` | `ReactNode` | 存在时渲染为 Flex 布局的侧边栏 + 主内容行 |
| `footerSection` | `ReactNode` | 渲染在主内容列底部 |
| `children` | `ReactNode` | 主内容 |
| `cssVars` | `Record<string, string \| number>` | 覆盖布局 CSS 变量 |
| `sx` | `SxProps<Theme>` | — |

`MainSection` 仅接收 `children` 和 `sx` 属性（带内边距的 `<main>` Flex 列容器）。

### `HeaderSection` {#headersection}

一个支持吸顶、基于插槽且带有滚动模糊/阴影提升效果的 `AppBar`。仪表盘布局以及分栏/极简认证布局内部均使用该组件，也可单独使用。

| 属性 | 类型 | 默认值 | 说明 |
| ---- | ---- | ------- | ----- |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | 各插槽对应的 `SxProps` + `container` | — | 为每个插槽设置样式 |
| `disableSticky` | `boolean` | `false` | 使用 `position="static"` |
| `disableOffset` | `boolean` | `false` | 禁用滚动模糊背景层 |
| `disableElevation` | `boolean` | `false` | 禁用滚动阴影 |
| `containerized` | `boolean` | `false` | 使用最大宽度限制的 `Container` 包裹工具栏 |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | 启用 `containerized` 时的容器宽度 |
| `sx` | `SxProps<Theme>` | — | — |

配套组件 `HeaderToolbar`（`children` / `sx`）是不带 `AppBar` 包裹层的纯工具栏。

### `UserMenu` {#usermenu}

由头像触发的账户下拉菜单，专为页眉的 `rightArea` 设计。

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
| `user` | `UserMenuUser` (`{ name; email?; avatarUrl?; role? }`) | —（必填） |
| `menuItems` | `UserMenuItem[]` | — |
| `header` / `footer` | `ReactNode` | — |
| `avatarSize` | `'small' \| 'medium' \| 'large'` | `'medium'` |
| `showEmail` | `boolean` | — |
| `showRole` | `boolean` | — |
| `sx` / `popoverSx` | `SxProps<Theme>` | — |
| `onOpen` / `onClose` | `() => void` | — |

每个 `UserMenuItem` 的结构为 `{ key, label, icon?, onClick?, destructive?, disabled?, dividerAfter? }`。

## 在同一应用中混用布局 {#mixing-layouts-in-one-app}

布局本质上只是路由元素的包裹组件——其余部分由 react-router 7 处理：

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

（`ConsoleShell` 是本页顶部展示的 `DashboardLayout` 包裹组件；它会为匹配的子路由渲染 `<Outlet />`。）

## 另请参阅 {#see-also}

- [区块（Blocks）](./blocks.md) — 常置于布局内部的组合组件
- [组件目录](./components.md) — 用于自定义布局的组件
- [主题](./theme.md) — 密度与间距令牌
