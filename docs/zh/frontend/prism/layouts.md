---
sidebar_position: 4
id: "zh/frontend/prism/layouts"
slug: "/zh/docs/frontend/prism/layouts"
title: "布局"
description: "DashboardLayout + 三种认证布局 + 核心布局原语。"
locale: "zh"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "e63409b3ca8418f1"
---

# 布局 {#layouts}

布局是页面外壳（page-shell）组件——它们负责管理页面外框（侧边栏、页眉、页脚），并在其中嵌入你的路由内容（通常是 react-router 的 `<Outlet />`）。

所有内容均位于**单一**子路径 `@omnitron-dev/prism/layouts` 下。**不存在** `/layouts/dashboard`、`/layouts/auth` 或 `/layouts/core` 深度导入——该包的 `exports` 映射仅声明了 `./layouts`，因此深度导入无法解析。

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

| 导出 | 说明 |
| ---- | ---- |
| `DashboardLayout` | 完整的应用外壳——侧边导航 / 顶部导航 / 组合导航 + 页眉 + 内容区 |
| `DashboardContent` | 带内边距的内容包装器，用于仪表板 `<main>` 内部 |
| `PanelLayout` / `SidebarToggle` | 具有独立折叠状态与共享边缘控件的嵌套导航 |
| `Sidenav` / `MobileSidenav` | 桌面端 / 移动端侧边栏（由 `DashboardLayout` 渲染） |
| `AuthCenteredLayout` | 居中卡片式认证外壳（登录 / 注册 / 重置密码） |
| `AuthSplitLayout` | 分屏式认证外壳（插图 + 表单） |
| `AuthSimpleLayout` | 极简认证 / 错误 / 维护外壳 |
| `LayoutProvider` | 保存布局配置与导航状态的上下文提供者（Context provider） |
| `LayoutSection` / `MainSection` | 用于构建自定义外壳的结构原语 |
| `HeaderSection` / `HeaderToolbar` | 基于插槽的吸顶页眉 |
| `UserMenu` | 用于页眉 `rightArea` 的头像触发式账号下拉菜单 |
| `LayoutGlobalStyles` | 全局布局 CSS 变量辅助工具（`DRAWER_WIDTHS`、`HEADER_HEIGHTS`、`LAYOUT_CSS_VARS`、`DEFAULT_LAYOUT_CSS_VARS`、`defaultLayoutConfig`、`LayoutContext`、`getBaseLayoutCssVars`、`getNavColorCssVars`、`mergeLayoutCssVars`） |

（`Topnav` 是由 `DashboardLayout` 在 `'topnav'` 和 `'combo'` 模式下渲染的内部组件，未从 `@omnitron-dev/prism/layouts` 导出。）

**不存在**单一的 `<AuthLayout>` 组件（仅存在 `AuthLayoutProps` / `AuthLayoutVariant` _类型_），也**不存在** `<CoreLayout>`——极简外壳由 `LayoutSection` + `HeaderSection` 组合而成，或者你可以直接选用 `AuthSimpleLayout`。

## 使用 `<PanelLayout>` 构建二级导航 {#secondary-navigation-with-panellayout}

在应用中使用单个 `DashboardLayout`，并在其内部放置 `PanelLayout` 来承载语料目录、文档导航、图谱索引或管理工具。每个面板均可独立折叠。当面板折叠或打开其移动端抽屉时，主编辑器会保持挂载状态。将面板渲染为函数，即可在保留同一组件及其状态的前提下提供紧凑型导航；普通的 React 节点在折叠时会保持挂载但处于隐藏状态。移动端抽屉在多次打开之间会保留其内容主体。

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

`PanelLayout` 不依赖路由器。当宿主更改选中项时，`navigationKey` 会关闭移动端抽屉；基于路由的应用可以传入 `useLocation().key`。它不会重置桌面端的偏好设置。请为应用侧边栏和每种嵌套面板使用不同的 `persistKey` 值。

| 属性 | 类型 | 默认值 | 说明 |
| ---- | ---- | ------ | ---- |
| `panel` | `ReactNode \| ({ collapsed }) => ReactNode` | —（必填） | 二级导航内容 |
| `title` | `string` | —（必填） | 面板标题与移动端抽屉标题 |
| `labels` | `{ expand: string; collapse: string; close: string }` | —（必填） | 无障碍控件标签 |
| `children` | `ReactNode` | —（必填） | 主工作区内容 |
| `defaultCollapsed` | `boolean` | `false` | 桌面端初始折叠状态 |
| `persistKey` | `string` | — | 可选的设置存储持久化键 |
| `navigationKey` | `string` | — | 发生变化时关闭移动端抽屉 |
| `width` / `collapsedWidth` | `number` | `264` / `64` | 展开状态与紧凑导轨状态的宽度（px） |
| `height` | `string \| number` | `calc(100dvh - (offset + 24px))` | 用于图谱等嵌入式视图的高度覆盖 |
| `layoutQuery` | `Breakpoint` | `'md'` | 区分持久导轨与移动端抽屉的桌面端断点 |
| `offset` | `number` | `88` | 吸顶顶部偏移量（px） |
| `sx` | `SxProps<Theme>` | — | 外层容器样式 |

`DocSidebar` 支持 `compact` 模式、完整的工具提示与无障碍标签、当前激活目标标识以及可选的项目 `shortLabel` 值。当需要保留搜索输入状态时，应隐藏辅助搜索控件而非将其卸载。仪表板与嵌套面板共享 `SidebarToggle`（`collapsed`、`labels: { expand, collapse }`）以及主题化的 `Scrollbar`；通过 Prism 的 CSS 基线，滚动条样式也会自动应用于嵌套的溢出区域。在精确指针设备（如鼠标）上，滚动条滑块会在区域内悬停或获得键盘焦点时显现，且不会改变布局；触控输入会保持原生控件可见；强制颜色模式（forced-colors mode）会保留原生颜色与尺寸。

它使用原生 MUI 控件和共享的 Prism 设置存储，包括其存储失败时的回退机制。跨越移动端断点时，面板主体可能会重新挂载；请将需要持久保留的草稿与搜索状态提升至所属功能模块中管理。

`DashboardLayout.labels` 用于本地化打开/关闭导航、折叠/展开、主地标（main landmark）及跳转链接（skip link）。`slotProps.main.id` 与 `className` 可与应用的焦点管理及片段导航集成。其移动端抽屉会在实际发生路由导航时关闭；折叠状态下的目标项仍保留无障碍名称和 `aria-current` 值。公开网站与工作区应当各自渲染独立的外壳，而不是将完整应用放入受限的营销页面容器中。

## `<DashboardLayout>` {#dashboardlayout}

管理与运维控制台外壳组件。它会将子组件包裹在
[`LayoutProvider`](#layoutprovider) 中，并根据 `initialConfig.navigationMenuType`
（默认为 `'sidenav'`）渲染页眉以及侧边导航栏（sidenav）、顶部导航栏（topnav）或同时渲染两者。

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

### 有界工作区 {#bounded-workspaces}

对于终端、编辑器和基础设施控制台，请设置 `contentMode="workspace"`。该外壳会使用 `100dvh`，将页眉和页脚保留在可用高度内，并为主内容区域设置 `minHeight: 0` 和隐藏溢出（`overflow: hidden`）。子元素应使用带有 `minHeight: 0` 和 `minWidth: 0` 的 Flex 布局尺寸，并将滚动行为交给实际持有内容的面板处理。如果需要在同一外壳内滚动普通页面，请使用 `slotProps={{ main: { sx: { overflowY: 'auto' } } }}`。默认的 `document` 模式会为其他应用保留正常的页面滚动。

### 属性 {#props}

| 属性 | 类型 | 默认值 | 说明 |
| ---- | ---- | ------ | ---- |
| `children` | `ReactNode` | — | 页面内容（你的 `<Outlet />`） |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | 文档流模式，或由各面板自行控制滚动的视口有界外壳模式 |
| `navData` | `LayoutNavData` | — | 导航树 —— `LayoutNavSection[]`（见下文） |
| `headerSlots` | `HeaderSlots` | — | 各插槽的页眉内容（`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`） |
| `logo` | `ReactNode` | — | 显示在桌面端侧边导航栏和移动端抽屉页眉中的 Logo（若要在顶部页眉栏显示 Logo，请传入 `headerSlots.leftArea`） |
| `compactLogo` | `ReactNode` | — | 显示在折叠/迷你导航栏中的紧凑型 Logo |
| `labels` | `Partial<DashboardLabels>` | — | 外壳导航控件的本地化无障碍标签 |
| `footer` | `ReactNode` | — | 渲染在主列底部的内容 |
| `sidenavFooter` | `ReactNode` | — | 固定在侧边导航栏内部的页脚内容 |
| `layoutQuery` | `Breakpoint` | `'lg'` | 显示桌面端侧边导航栏并隐藏移动端抽屉/菜单按钮的断点（达到或高于该断点时生效） |
| `initialConfig` | `Partial<LayoutConfig>` | — | 初始布局配置（导航类型、侧边导航栏变体、导航颜色等） |
| `persistKey` | `string` | — | 设置后，侧边导航栏的折叠状态会以此键持久化到 `localStorage`。请为每个布局使用唯一键（例如 `'main'`、`'admin'`） |
| `slotProps` | `{ header?, main? }` | — | `header` 会转发给 `HeaderSection`；`main` 接受 `{ id, className, sx, disablePadding, maxWidth }` |

组件**没有** `brand` / `navItems` / `topRight` / `topLeft` /
`sidebarWidth` / `defaultCollapsed` / `persistCollapse` /
`showBreadcrumbs` / `userRoles` 属性。页眉通过 `headerSlots` 组合，Logo 通过
`logo` 传入，导航使用 `navData`。在将 `navData` 传递给 `DashboardLayout` 之前，请先根据角色/权限可见性进行预过滤（默认的 `Sidenav` / `Topnav` 项不会自动评估 `allowedRoles` 或 `allowedPermissions`；请参阅 [`LayoutNavItem`](#layoutnavitem)）。

:::note{title="移动端菜单按钮会自动添加"}
当启用侧边导航栏时，`DashboardLayout` 会在低于 `layoutQuery` 断点时向页眉的 `leftArea` 注入一个汉堡菜单 `<IconButton>`（用于切换移动端抽屉）。你无需手动添加——你在 `headerSlots.leftArea` 中传入的任何内容都会渲染在它**之后**。
:::

### `LayoutNavData` {#layoutnavdata}

导航是一个**分组（sections）**列表，每个分组包含一个可选的子标题（subheader）和一组导航项：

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

侧边栏和顶部导航栏会高亮显示当前路径名对应的分组。从 Prism 0.4.15 开始，内部链接即使带有筛选参数或片段（fragment），依然可以将其所属分组标记为激活状态。例如，指向 `/projects/reports/apps?stack=dev` 的链接在访问 `/projects/reports/apps/dev/api` 时仍会保持高亮。

- **精确匹配**会在去除查询参数、片段和末尾斜杠后比较路径段。
- **`deepMatch`** 默认也会匹配子路径。在工作区概览项上设置 `deepMatch: false`，可使打开子分组时将高亮移动到对应子项。
- **`selectionPrefix`** 为替代 URL 添加字面量前缀。例如位于 `/communities` 的导航项可以使用 `selectionPrefix: '/c/'`，从而在 `/c/opensource` 页面下保持激活状态。末尾的斜杠可将该前缀与 `/calendar` 区分开来。
- **`current`**（`'page' | 'location' | false`）允许由路由解析出的选中状态覆盖内置路径匹配逻辑（并设置 `aria-current`），在 `Sidenav`、`MobileSidenav` 和 `Topnav` 中保持一致。
- **`LayoutNavSection.collapsible: true`** 会在 `Sidenav` 和 `MobileSidenav` 中折叠声明了 `subheader` 的非激活多条目分组（并在 `LayoutContext` 中共享展开状态）；激活分组、单条目分组以及仅显示图标的紧凑型导航栏会保持展开。

在 `v0.4.51` 中，`children`、`allowedRoles`、`allowedPermissions`、`badge` 和 `external` 是 `LayoutNavItem` 上的类型级元数据字段：内置的 `Sidenav`、`MobileSidenav` 和 `Topnav` 条目渲染器只渲染扁平列表，**不会**自动展开 `children`、评估 `allowedRoles`/`allowedPermissions` 或渲染 `badge`/`external` 属性。请在将 `navData` 传入 `DashboardLayout` 前按用户角色/权限进行预过滤；如果需要嵌套可展开分组，请结合 `renderNavItem` 和 `useNavActive(pathname).isNestedActive` 构建自定义的 `Sidenav`。

### 行为 {#behaviour}

- **导航类型** —— `initialConfig.navigationMenuType` 可选 `'sidenav'`（默认）、`'topnav'` 或 `'combo'`（两者同时显示）。`sidenav` 和 `combo` 会渲染 `Sidenav` + `MobileSidenav`；`topnav` 和 `combo` 会渲染 `Topnav` 栏。
- **侧边导航栏变体** —— `initialConfig.sidenavVariant` 可选 `'default'`、`'mini'` 或 `'stacked'`；宽度来自 `DRAWER_WIDTHS`（`full: 280`、`mini: 73`、`stackedExpanded: 300`、`stackedCollapsed: 72`）。在 `v0.4.51` 中，`'stacked'` 仅调整抽屉宽度（不会渲染双列二级导航栏）。
- **响应式行为** —— 在达到或高于 `layoutQuery` 断点时显示桌面端 `Sidenav`，主内容区按抽屉宽度偏移；低于该断点时，侧边栏变为由页眉注入的菜单按钮控制的 `MobileSidenav` 抽屉。`MobileSidenav` 通过 `useTheme()` 解析断点（兼容自定义主题或默认 MUI 主题），当视口放宽到 `layoutQuery` 或启用 `prefers-reduced-motion` 时，会以 `transitionDuration: 0` 关闭（立即释放模态框焦点陷阱和页面滚动锁定），在移动端路由切换时则会正常关闭。
- **折叠状态持久化** —— 切换折叠状态会按 `persistKey` 持久化到设置存储中（并在挂载时恢复）。未设置 `persistKey` 时，折叠状态仅保存在内存中。
- **无障碍支持** —— 会渲染指向 `#main-content` 的 `SkipLink`、`role="main"` 地标区域，以及用于页眉/导航的 ARIA 标签。

### `DashboardContent` {#dashboardcontent}

用于仪表盘 `<main>` 内部渲染内容的可选带内边距包装器（当你未传入 `slotProps.main` 时非常方便）：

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

密度是 Prism 设置存储中的一个配置项，而非布局属性 —— 可使用 `useSettingsStore` 进行读取/写入：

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

`ComponentDensity` 的取值为 `'compact' | 'standard' | 'comfortable'`。表格、列表和表单会通过主题间距 Token 对其做出响应。

## 认证布局 {#auth-layouts}

共有三种认证页面外壳。`AuthSplitLayout` 和 `AuthSimpleLayout` 共用带帮助链接的页眉（`showHelp`、`helpUrl`、`helpText`、`settingsButton`），而 `AuthCenteredLayout` 仅渲染一个可选的角落 Logo 和一个居中卡片。它们都不需要 `LayoutProvider`。

### `<AuthCenteredLayout>` {#authcenteredlayout}

位于柔和渐变背景上的居中卡片表单 —— 适用于登录 / 注册 / 重置密码 / 验证页面的默认布局。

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

配套组件：`AuthCenteredContent` —— 一个独立的卡片包装器（`children`、`maxWidth = 420`、`sx`），用于组合你自己的居中外壳。

### `<AuthSplitLayout>` {#authsplitlayout}

分屏布局：左侧为品牌插画区域（低于 `md` 断点时隐藏），右侧为表单。页眉内置帮助链接。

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

插画区域会在低于 `md` 断点时隐藏，此时表单将占据全部宽度。配套组件 `AuthSplitIllustration`（`title` / `subtitle` / `illustration` / `sx`）和 `AuthSplitContent`（`children` / `maxWidth` / `sx`）可用于组装自定义分屏布局。

### `<AuthSimpleLayout>` {#authsimplelayout}

仅包含带帮助链接页眉的极简外壳 —— 适用于错误页面（404 / 500）、维护页面或紧凑型认证表单。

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

启用 `compact` 后，内容会在一个 `448px` 宽的列中居中显示；否则内容会填充 `<Container maxWidth={maxWidth}>`。配套组件：`SimpleCompactContent`（`children` / `sx`），用于单独使用紧凑型包装器。

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout` 会自动为你挂载 `LayoutProvider`。仅当你使用基础原语构建自定义的仪表盘风格外壳，且需要访问布局配置与导航状态时，才需要直接使用它。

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

`LayoutConfig` 包含：`navigationMenuType`（`'sidenav' \| 'topnav' \| 'combo'`）、`sidenavVariant`（`'default' \| 'mini' \| 'stacked'`）、`sidenavCollapsed`、`topnavVariant`、`navColor`（`'default' \| 'vibrant' \| 'integrate'`）、`drawerOpen`、`drawerWidth` 以及 `compactLayout`。

### Hooks {#hooks}

| Hook | 返回值 |
| ---- | ------ |
| `useLayoutContext()` | 完整上下文：`config`、`isMobile`、`setConfig`、`toggleDrawer`、`toggleSidenavCollapse`、`setNavigationMenuType`、`setSidenavVariant`、`setNavColor`、`openItems` / `toggleItem` / `isItemOpen` / `setOpenItems`、`isNavItemActive`、`isNestedItemActive`。在 `LayoutProvider` 外部调用会抛出异常。 |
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

## 核心原语（自定义外壳） {#core-primitives-custom-shells}

<PrismExample example="doc-layout" hydrate="visible" locale="zh" />

当预设的布局外壳都不适用时，可以使用核心原语自行组合布局。这里并不存在 `<CoreLayout>`——`LayoutSection` 即是根容器（它已经会为其 `children` 渲染 `<Box component="main">`），而 `HeaderSection` 则是基于插槽的页眉。`MainSection` 同样会渲染一个带内边距的 `<Box component="main">`，因此应将其作为 `LayoutSection` 之外独立的 `<main>` 地标元素使用，而不要将 `<MainSection>` 嵌套在 `<LayoutSection>` 内部（否则会导致 `<main>` 地标元素嵌套）。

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

| 属性 | 类型 | 说明 |
| ---- | ---- | ---- |
| `headerSection` | `ReactNode` | 渲染在顶部 |
| `sidebarSection` | `ReactNode` | 存在时渲染为 Flex 侧边栏 + 主区域行 |
| `footerSection` | `ReactNode` | 渲染在主列底部 |
| `children` | `ReactNode` | 主内容 |
| `cssVars` | `Record<string, string \| number>` | 覆盖布局 CSS 变量 |
| `sx` | `SxProps<Theme>` | — |

`MainSection` 仅接收 `children` + `sx`（带内边距的 `<main>` Flex 列容器）。

### `HeaderSection` {#headersection}

一个吸顶的、基于插槽的 `AppBar`，带有滚动模糊/阴影提升效果。该组件在仪表盘布局以及分栏/简洁认证布局内部使用，也可单独使用。

| 属性 | 类型 | 默认值 | 说明 |
| ---- | ---- | ------- | ---- |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | 每个插槽的 `SxProps` + `container` + `toolbar` | — | 为各个插槽、容器或工具栏设置样式 |
| `disableSticky` | `boolean` | `false` | 使用 `position="static"` |
| `disableOffset` | `boolean` | `false` | 禁用滚动模糊背景层 |
| `disableElevation` | `boolean` | `false` | 禁用滚动阴影 |
| `containerized` | `boolean` | `false` | 用最大宽度受限的 `Container` 包裹工具栏 |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | 启用 `containerized` 时的容器宽度 |
| `sx` | `SxProps<Theme>` | — | — |

配套的 `HeaderToolbar`（`children` / `sx`）是不带 `AppBar` 包裹层的纯工具栏。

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
| `user` | `UserMenuUser`（`{ name; email?; avatarUrl?; role? }`） | —（必填） |
| `menuItems` | `UserMenuItem[]` | — |
| `header` / `footer` | `ReactNode` | — |
| `avatarSize` | `'small' \| 'medium' \| 'large'` | `'medium'` |
| `showEmail` | `boolean` | `true` |
| `showRole` | `boolean` | `false` |
| `sx` / `popoverSx` | `SxProps<Theme>` | — |
| `onOpen` / `onClose` | `() => void` | — |

每个 `UserMenuItem` 的格式为 `{ key, label, icon?, onClick?, destructive?, disabled?, dividerAfter? }`。

## 在同一应用中混用布局 {#mixing-layouts-in-one-app}

布局本质上只是路由元素的包装组件——其余部分均由 react-router 7 处理。当使用来自 `@omnitron-dev/prism/auth`（或 `@omnitron-dev/prism/blocks`）的 `AuthGuard` 和 `GuestGuard` 时，需要传入你的 `useAuth` Hook；如果改为从 `@omnitron-dev/netron-react/auth` 导入已接入上下文的守卫组件，则会自动从 `<AuthProvider>` 中读取 `useAuth`：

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

（`ConsoleShell` 即本页顶部展示的 `DashboardLayout` 包装组件；它会为匹配到的子路由渲染 `<Outlet />`。）

## 另请参阅 {#see-also}

- [区块](./blocks.md) — 常置于布局内部的组合组件
- [组件目录](./components.md) — 自定义布局中使用的组件
- [主题](./theme.md) — 密度与间距 Token
