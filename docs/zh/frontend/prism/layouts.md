---
sidebar_position: 4
id: "zh/frontend/prism/layouts"
slug: "/zh/docs/frontend/prism/layouts"
title: "布局"
description: "DashboardLayout、三种认证布局与核心布局原语。"
locale: "zh"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "88c2b81fe0d94375"
---

# 布局 {#layouts}

布局是页面外壳（page-shell）组件——它们负责管理界面外框（侧边栏、页头、页脚），并将路由内容（通常是 react-router 的 `<Outlet />`）嵌入其中。

所有内容都位于**单一**子路径 `@omnitron-dev/prism/layouts` 下。这里**没有** `/layouts/dashboard`、`/layouts/auth` 或 `/layouts/core` 深层导入——包的 `exports` 映射仅声明了 `./layouts`，因此深层导入无法解析。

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
| `DashboardLayout` | 完整的应用外壳——侧边导航 / 顶部导航 / 组合导航 + 页头 + 内容区 |
| `DashboardContent` | 用于仪表盘 `<main>` 内部的内边距内容包装器 |
| `PanelLayout` / `SidebarToggle` | 具有独立折叠状态和共享边缘控件的嵌套导航 |
| `Sidenav` / `MobileSidenav` | 桌面端 / 移动端侧边栏（由 `DashboardLayout` 渲染） |
| `AuthCenteredLayout` | 卡片居中式认证外壳（登录 / 注册 / 重置密码） |
| `AuthSplitLayout` | 分屏式认证外壳（插画 + 表单） |
| `AuthSimpleLayout` | 极简认证 / 错误 / 维护页面外壳 |
| `LayoutProvider` | 保存布局配置与导航状态的上下文提供者 |
| `LayoutSection` / `MainSection` | 用于自定义外壳的结构原语 |
| `HeaderSection` / `HeaderToolbar` | 基于插槽的粘性页头 |
| `UserMenu` | 用于页头 `rightArea` 的头像触发式账户下拉菜单 |
| `LayoutGlobalStyles` | 全局布局 CSS 变量辅助工具（`DRAWER_WIDTHS`、`HEADER_HEIGHTS`、`LAYOUT_CSS_VARS`、`DEFAULT_LAYOUT_CSS_VARS`、`defaultLayoutConfig`、`LayoutContext`、`getBaseLayoutCssVars`、`getNavColorCssVars`、`mergeLayoutCssVars`） |

（`Topnav` 是由 `DashboardLayout` 在 `'topnav'` 和 `'combo'` 模式下渲染的内部组件，不会从 `@omnitron-dev/prism/layouts` 导出。）

这里**没有**单一的 `<AuthLayout>` 组件（仅有 `AuthLayoutProps` / `AuthLayoutVariant` _类型_），也**没有** `<CoreLayout>`——极简外壳由 `LayoutSection` + `HeaderSection` 组合而成，或者直接使用 `AuthSimpleLayout`。

## 使用 `<PanelLayout>` 实现二级导航 {#secondary-navigation-with-panellayout}

在应用中使用单一的 `DashboardLayout`，并在其内部放置 `PanelLayout`，用于展示语料目录、文档导航、图谱索引或管理工具。每个面板都可以独立折叠。当面板折叠或移动端抽屉打开时，主编辑器会保持挂载状态。将面板渲染为函数，可在保留同一组件及其状态的同时提供紧凑导航。普通的 React 节点在折叠时会保持挂载但处于隐藏状态。移动端抽屉在多次打开之间也会保留其主体内容。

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

`PanelLayout` 不依赖路由器。当宿主更改选择后，`navigationKey` 会关闭移动端抽屉；基于路由的应用可以传入 `useLocation().key`。它不会重置桌面端的偏好设置。请为应用侧边栏和每种嵌套面板分别使用不同的 `persistKey` 值。

| 属性 | 类型 | 默认值 | 说明 |
| ---- | ---- | ------ | ---- |
| `panel` | `ReactNode \| ({ collapsed }) => ReactNode` | —（必填） | 二级导航内容 |
| `title` | `string` | —（必填） | 面板标题与移动端抽屉标题 |
| `labels` | `{ expand: string; collapse: string; close: string }` | —（必填） | 无障碍控件标签 |
| `children` | `ReactNode` | —（必填） | 主工作区内容 |
| `defaultCollapsed` | `boolean` | `false` | 桌面端初始折叠状态 |
| `persistKey` | `string` | — | 可选的设置存储持久化键 |
| `navigationKey` | `string \| number` | — | 发生变化时关闭移动端抽屉 |
| `width` / `collapsedWidth` | `number` | `264` / `64` | 展开与紧凑导航栏宽度（px） |
| `height` | `string \| number` | `calc(100dvh - (offset + 24px))` | 针对图谱等嵌入式界面的高度覆盖值 |
| `layoutQuery` | `Breakpoint` | `'md'` | 区分桌面端常驻导航栏与移动端抽屉的断点 |
| `offset` | `number` | `88` | 粘性定位顶部偏移量（px） |
| `sx` | `SxProps<Theme>` | — | 外层容器的样式 |

`DocSidebar` 支持 `compact` 模式、完整的工具提示与无障碍标签、当前激活目标标识以及可选的条目 `shortLabel` 值。当需要保留输入状态时，应隐藏辅助搜索控件而非将其卸载。仪表盘与嵌套面板共享 `SidebarToggle`（`collapsed`、`labels: { expand, collapse }`）以及带主题的 `Scrollbar`；滚动条样式也会通过 Prism 的 CSS 基线应用于嵌套的溢出区域。在精细指针设备上，滑块会在悬停或区域内获得键盘焦点时显现，且不会改变布局。触摸输入会保持原生控件可见；强制配色（forced-colors）模式则会保留原生颜色和尺寸。

它使用原生的 MUI 控件和共享的 Prism 设置存储（包括存储失败时的回退机制）。当跨越移动端断点时，面板主体可能会重新挂载；请将需要持久保留的草稿和搜索状态提升到所属功能模块中。

`DashboardLayout.labels` 用于本地化打开/关闭导航、折叠/展开、主地标（main landmark）和跳转链接。`slotProps.main.id` 和 `className` 可与应用的焦点管理及片段导航集成。其移动端抽屉会在实际路由导航时关闭；折叠后的导航项会保留无障碍名称和 `aria-current` 值。公开网站和工作区应渲染各自独立的外壳，而不是将完整应用置于受限的营销页面容器内。

## `<DashboardLayout>` {#dashboardlayout}

管理与运维控制台外壳组件。它会将子元素包裹在 [`LayoutProvider`](#layoutprovider) 中，并渲染页眉以及侧边导航栏（sidenav）、顶部导航栏（topnav）或两者兼有——具体由 `initialConfig.navigationMenuType`（默认为 `'sidenav'`）决定。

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

对于终端、编辑器和基础设施控制台，请设置 `contentMode="workspace"`。此时外壳使用 `100dvh`，将页眉和页脚保留在可用高度内，并为主要区域设置 `minHeight: 0` 和隐藏溢出（hidden overflow）。子元素应使用带有 `minHeight: 0` 和 `minWidth: 0` 的 Flex 布局尺寸，并将滚动行为交给负责滚动的面板自身。如需在同一外壳内滚动普通页面，请使用 `slotProps={{ main: { sx: { overflowY: 'auto' } } }}`。默认的 `document` 模式会为其他应用保留正常的页面滚动行为。

### 属性 {#props}

| 属性 | 类型 | 默认值 | 说明 |
| ---- | ---- | ------- | ----- |
| `children` | `ReactNode` | — | 页面内容（您的 `<Outlet />`） |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | 文档流模式，或由面板自行控制滚动的视口有界外壳模式 |
| `navData` | `LayoutNavData` | — | 导航树 —— `LayoutNavSection[]`（见下文） |
| `headerSlots` | `HeaderSlots` | — | 按插槽划分的页眉内容（`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`） |
| `logo` | `ReactNode` | — | 显示在桌面端侧边导航栏以及移动端抽屉页眉中的 Logo（如需在顶部页眉栏显示 Logo，请传入 `headerSlots.leftArea`） |
| `compactLogo` | `ReactNode` | — | 在折叠态 / 迷你导航栏中显示的紧凑型 Logo |
| `labels` | `Partial<DashboardLabels>` | — | 外壳导航控件的本地化无障碍标签 |
| `footer` | `ReactNode` | — | 渲染在主列底部的内容 |
| `sidenavFooter` | `ReactNode` | — | 固定在侧边导航栏内部的页脚内容 |
| `layoutQuery` | `Breakpoint` | `'lg'` | 桌面端侧边导航栏显示、移动端抽屉与菜单按钮隐藏的断点阈值（大于等于该断点时生效） |
| `initialConfig` | `Partial<LayoutConfig>` | — | 初始布局配置（导航类型、侧边导航栏变体、导航颜色等） |
| `persistKey` | `string` | — | 设置后，侧边导航栏的折叠状态会以该键名持久化到 `localStorage` 中。请为每个布局使用唯一的键名（例如 `'main'`、`'admin'`） |
| `slotProps` | `{ header?, main? }` | — | `header` 会透传给 `HeaderSection`；`main` 接受 `{ id, className, sx, disablePadding, maxWidth }` |

组件**不提供** `brand`、`navItems`、`topRight`、`topLeft`、`sidebarWidth`、`defaultCollapsed`、`persistCollapse`、`showBreadcrumbs` 或 `userRoles` 属性。页眉通过 `headerSlots` 组合，Logo 通过 `logo` 传入，导航则使用 `navData`。请在将 `navData` 传入 `DashboardLayout` 之前，先按角色/权限完成可见性预过滤（默认的 `Sidenav` / `Topnav` 菜单项不会自动计算 `allowedRoles` 或 `allowedPermissions`；参见 [`LayoutNavItem`](#layoutnavitem)）。

:::note{title="移动端菜单按钮会自动注入"}
当侧边导航栏处于启用状态时，在低于 `layoutQuery` 断点的视口下，`DashboardLayout` 会自动向页眉 `leftArea` 注入一个汉堡菜单 `<IconButton>`（用于切换移动端抽屉）。您无需自行添加——您传入 `headerSlots.leftArea` 的任何内容都会渲染在它**之后**。
:::

### `LayoutNavData` {#layoutnavdata}

导航结构是由多个**分组（section）**组成的列表，每个分组包含一个可选的子标题和一组导航项：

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

侧边导航栏和顶部导航栏会高亮显示当前路径名（pathname）所属的分组。从 Prism 0.4.15 开始，内部链接可以携带过滤参数或锚点片段，并依然能标记其所属分组为激活状态。例如，指向 `/projects/reports/apps?stack=dev` 的链接在访问 `/projects/reports/apps/dev/api` 时仍会保持高亮。

- **精确匹配（Exact match）**会在移除查询参数、锚点片段和末尾斜杠后比较路径段。
- **`deepMatch`** 默认也会匹配子路径。请在工作区概览项上设置 `deepMatch: false`，这样在打开子页面时高亮状态就会切换到对应子项。
- **`selectionPrefix`** 会为备用 URL 添加一个字面量前缀。例如 `/communities` 入口可以使用 `selectionPrefix: '/c/'`，从而在 `/c/opensource` 上保持激活状态。末尾的斜杠用于将该前缀与 `/calendar` 区分开来。

在 `v0.4.43` 中，`children`、`allowedRoles`、`allowedPermissions`、`badge` 和 `external` 属于 `LayoutNavItem` 上的类型级元数据字段：内置的 `Sidenav`、`MobileSidenav` 和 `Topnav` 渲染器仅渲染扁平化的菜单项，**不会**自动展开 `children`、计算 `allowedRoles`/`allowedPermissions`，也不会渲染 `badge`/`external` 属性。如需支持嵌套可展开分组，请在将 `navData` 传入 `DashboardLayout` 前按用户角色/权限预先过滤，或结合 `renderNavItem` 与 `useNavActive(pathname).isNestedActive` 构建自定义的 `Sidenav`。

### 行为说明 {#behaviour}

- **导航类型** —— `initialConfig.navigationMenuType` 可选择 `'sidenav'`（默认）、`'topnav'` 或 `'combo'`（两者兼用）。`sidenav` 和 `combo` 会渲染 `Sidenav` + `MobileSidenav`；`topnav` 和 `combo` 会渲染 `Topnav` 栏。
- **侧边导航栏变体** —— `initialConfig.sidenavVariant` 可选 `'default'`、`'mini'` 或 `'stacked'`；宽度取值来自 `DRAWER_WIDTHS`（`full: 280`、`mini: 73`、`stackedExpanded: 300`、`stackedCollapsed: 72`）。在 `v0.4.43` 中，`'stacked'` 仅调整抽屉宽度（不会渲染双栏式二级导航轨道）。
- **响应式行为** —— 在达到或高于 `layoutQuery` 断点时显示桌面端 `Sidenav`，主内容区会按抽屉宽度自动偏移；低于该断点时，侧边栏变为由页眉注入的菜单按钮控制的 `MobileSidenav` 抽屉。`MobileSidenav` 通过 `useTheme()` 解析断点（兼容自定义主题或默认 MUI 主题），当视口拓宽至 `layoutQuery` 或系统开启了 `prefers-reduced-motion` 时，会以 `transitionDuration: 0` 关闭（立即释放其模态焦点陷阱与 body 滚动锁定），并在移动端路由切换时正常关闭。
- **折叠状态持久化** —— 切换折叠状态会按 `persistKey` 持久化到设置存储（settings store）中（并在挂载时自动恢复）。如果未设置 `persistKey`，折叠状态仅保存在内存中。
- **无障碍支持** —— 渲染跳转到 `#main-content` 的 `SkipLink`、`role="main"` 地标区域，以及用于页眉/导航的 ARIA 标签。

### `DashboardContent` {#dashboardcontent}

用于仪表盘 `<main>` 内部渲染内容的可选内边距包装组件（在未传入 `slotProps.main` 时非常实用）：

```tsx
import { DashboardContent } from '@omnitron-dev/prism/layouts';

<DashboardContent maxWidth="xl">
  <PageHeader title="Apps" />
  <AppsTable />
</DashboardContent>
```

| 属性 | 类型 | 默认值 |
| ---- | ---- | ------- |
| `children` | `ReactNode` | — |
| `disablePadding` | `boolean` | `false` |
| `maxWidth` | `Breakpoint \| false` | — |
| `sx` | `SxProps<Theme>` | — |

### 布局密度 {#layout-density}

密度是 Prism 设置存储中的一项配置，而非布局组件的属性——可通过 `useSettingsStore` 进行读取和写入：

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

`ComponentDensity` 的取值为 `'compact' | 'standard' | 'comfortable'`。表格、列表和表单会通过主题间距令牌（theme spacing tokens）响应此配置。

## 认证布局 {#auth-layouts}

系统提供三种认证外壳。`AuthSplitLayout` 和 `AuthSimpleLayout` 共享一个带帮助链接的页眉（`showHelp`、`helpUrl`、`helpText`、`settingsButton`），而 `AuthCenteredLayout` 仅渲染一个可选的角落 Logo 和居中的卡片。它们均不依赖 `LayoutProvider`。

### `<AuthCenteredLayout>` {#authcenteredlayout}

位于柔和渐变背景上的居中卡片表单——适用于登录 / 注册 / 重置密码 / 验证等默认场景。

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

配套组件：`AuthCenteredContent` —— 一个独立的卡片包装器（`children`、`maxWidth = 420`、`sx`），用于组合自定义的居中外壳。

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

插画区域会在低于 `md` 断点时隐藏；此时表单将占满全部宽度。配套组件 `AuthSplitIllustration`（`title` / `subtitle` / `illustration` / `sx`）和 `AuthSplitContent`（`children` / `maxWidth` / `sx`）可让您自由组装自定义的分屏布局。

### `<AuthSimpleLayout>` {#authsimplelayout}

仅包含带帮助链接页眉的极简外壳——适用于错误页（404 / 500）、维护页或紧凑型认证表单。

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

启用 `compact` 时，内容会在一个 `448px` 宽的列中居中显示；否则内容会填充至 `<Container maxWidth={maxWidth}>`。配套组件：`SimpleCompactContent`（`children` / `sx`），用于单独使用紧凑型包装器。

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout` 会自动为您挂载一个 `LayoutProvider`。仅当您基于基础原语构建自定义仪表盘风格外壳，且需要访问布局配置和导航状态时，才需要直接使用它。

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

`LayoutConfig` 包含：`navigationMenuType`（`'sidenav' \| 'topnav' \| 'combo'`）、`sidenavVariant`（`'default' \| 'mini' \| 'stacked'`）、`sidenavCollapsed`、`topnavVariant`、`navColor`（`'default' \| 'vibrant' \| 'integrate'`）、`drawerOpen`、`drawerWidth` 和 `compactLayout`。

### Hook 函数 {#hooks}

| Hook | 返回值 |
| ---- | ------- |
| `useLayoutContext()` | 完整上下文：`config`、`isMobile`、`setConfig`、`toggleDrawer`、`toggleSidenavCollapse`、`setNavigationMenuType`、`setSidenavVariant`、`setNavColor`、`openItems` / `toggleItem` / `isItemOpen` / `setOpenItems`、`isNavItemActive`、`isNestedItemActive`。在 `LayoutProvider` 外部调用会抛出异常。 |
| `useLayoutConfig()` | 仅返回当前的 `LayoutConfig`。 |
| `useSidenavVisible()` | 当类型为 `'sidenav'` 或 `'combo'` 时返回 `true`。 |
| `useTopnavVisible()` | 当类型为 `'topnav'` 或 `'combo'` 时返回 `true`。 |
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

当所有预设外壳都不适用时，可以使用核心原语自行组合布局。并没有 `<CoreLayout>` —— `LayoutSection` 是根容器，`HeaderSection` 是基于插槽的页眉，而 `MainSection` 是带有内边距的 `<main>`。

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
| `sidebarSection` | `ReactNode` | 存在时渲染一个弹性侧边栏 + 主内容行 |
| `footerSection` | `ReactNode` | 渲染在主列底部 |
| `children` | `ReactNode` | 主体内容 |
| `cssVars` | `Record<string, string \| number>` | 覆盖布局 CSS 变量 |
| `sx` | `SxProps<Theme>` | — |

`MainSection` 仅接收 `children` 和 `sx`（带内边距的 `<main>` 弹性列容器）。

### `HeaderSection` {#headersection}

一个带有滚动模糊与阴影提升效果的粘性插槽式 `AppBar`。该组件在仪表盘布局以及分栏/简洁认证布局内部使用，也可独立使用。

| 属性 | 类型 | 默认值 | 说明 |
| ---- | ---- | ------- | ----- |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | 各插槽的 `SxProps` + `container` + `toolbar` | — | 为各个插槽、容器或工具栏设置样式 |
| `disableSticky` | `boolean` | `false` | 使用 `position="static"` |
| `disableOffset` | `boolean` | `false` | 禁用滚动模糊背景层 |
| `disableElevation` | `boolean` | `false` | 禁用滚动阴影 |
| `containerized` | `boolean` | `false` | 将工具栏包裹在限制最大宽度的 `Container` 中 |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | 启用 `containerized` 时的容器宽度 |
| `sx` | `SxProps<Theme>` | — | — |

配套的 `HeaderToolbar`（接收 `children` / `sx`）是不含 `AppBar` 外层包裹的纯工具栏组件。

### `UserMenu` {#usermenu}

以头像作为触发器的账户下拉菜单，专为页眉的 `rightArea` 插槽设计。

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
| `showEmail` | `boolean` | `true` |
| `showRole` | `boolean` | `false` |
| `sx` / `popoverSx` | `SxProps<Theme>` | — |
| `onOpen` / `onClose` | `() => void` | — |

每个 `UserMenuItem` 的结构为 `{ key, label, icon?, onClick?, destructive?, disabled?, dividerAfter? }`。

## 在同一应用中混用多种布局 {#mixing-layouts-in-one-app}

布局本质上只是路由元素的包裹器——其余部分由 react-router 7 处理。使用来自 `@omnitron-dev/prism/auth`（或 `@omnitron-dev/prism/blocks`）的 `AuthGuard` 和 `GuestGuard` 时，需要传入你的 `useAuth` Hook；如果改用从 `@omnitron-dev/netron-react/auth` 导入的上下文绑定守卫，则会自动从 `<AuthProvider>` 中读取 `useAuth`：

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

（`ConsoleShell` 是本页顶部展示的 `DashboardLayout` 包裹组件；它会为匹配到的子路由渲染 `<Outlet />`。）

## 另请参阅 {#see-also}

- [区块](./blocks.md) — 常用于布局内部的复合组件
- [组件目录](./components.md) — 自定义布局中使用的组件
- [主题](./theme.md) — 密度与间距设计令牌
