---
sidebar_position: 1
id: "zh/frontend/prism/index"
slug: "/zh/docs/frontend/prism"
title: "概览"
description: "面向生产级 React 前端的组件设计系统 — MUI v9 + Prism。"
locale: "zh"
canonicalId: "frontend/prism/index"
canonicalSha256: "7fb0161d9c03dbd3"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> 是用于构建生产级 React 前端的组件设计系统，提供预组合、支持主题感知的组件与完整 UI 区块——基于 **MUI v9** + **React 19** 构建，集成了 **react-hook-form + zod**，可开箱即用地接入 **Vite / Next / Remix**。

```bash
pnpm add @omnitron-dev/prism
```

对于 React Server Components，请将 Provider 和交互式 Prism 组件放置在客户端边界（client boundary）。已发布的 UI 入口点均声明了 `"use client"`。若需在服务端发起 HTTP 调用，请直接导入 `@omnitron-dev/prism/http`。

:::tip{title="React 19 + MUI v9 惯用法"}
Prism 采用了两个上游框架的最新模式：

- **不再使用 `forwardRef`** — React 19 直接通过 props 传递 `ref`，因此每个组件都直接将 `ref` 作为普通 prop 接收。
- **`slotProps` API** — 这是 v9 中用于替代旧版 `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` / `BackdropProps={...}` / `componentsProps={...}` 系列属性的方案。
- **统一的 `<Grid>` 与 `size={{ xs, sm, md }}`** — v1 中的 `<Grid item xs={...}>` 简写方式已被移除。
- **分组控件的位置类名** — `ToggleButtonGroup` 和 `ButtonGroup` 会为子元素标记 `firstButton` / `middleButton` / `lastButton` 类名；主题覆盖应针对这些类名，而不再使用已弃用的 `:not(:first-of-type)` 兄弟选择器。

请参阅[组件 → Refs（React 19）](./components.md#refs-react-19)与[组件 → MUI v9 slot props](./components.md#mui-v9-slot-props)，查看使用侧的迁移速查表。
:::

## 三层 API 架构 {#three-layers-of-api}

```mermaid
flowchart LR
  Blocks[Blocks<br/>full-page composites]
  Layouts[Layouts<br/>shell + slots]
  Components[Components<br/>composable widgets]
  Core[Core primitives<br/>theme, providers, types]

  Blocks --> Layouts
  Blocks --> Components
  Layouts --> Components
  Components --> Core
  Layouts --> Core
```

根据你的需求选择合适的层级：

- [**区块（Blocks）**](./blocks.md) — 复制一个 `<DashboardBlock>`，填充插槽即可快速交付页面。
- [**布局（Layouts）**](./layouts.md) — 由你掌控路由，使用 `<DashboardLayout>` 搭建应用外壳。
- [**组件（Components）**](./components.md) — 使用 `<Card>` / `<Table>` / `<Drawer>` 自由组装界面。
- [**主题（Theme）**](./theme.md) — 调色板、字体排版、阴影、密度与深色模式。
- [**表单（Forms）**](./forms.md) — 基于 `<Field>` + `SchemaProvider` 的模式感知表单。
- [**Hooks 目录**](./hooks-catalog.md) — 全部 48 个 React Hook。
- [**地图（Maps）**](./maps.md) — 自托管 MapLibre 地图、标记、选点器与覆盖层。

## 子路径导出 {#subpath-exports}

公开子路径均为显式的包导出，并配有对应的 JavaScript 与 TypeScript 声明文件。例如，`./components/card`、`./components/table`、`./components/tabs`、`./components/chart` 和 `./components/map` 均可用。仅存在源码目录本身并不会自动生成公开导入路径；包内不提供通配符组件导出。

从根路径或 `./components` 进行具名导入时，未使用的组件模块会被剔除。导入 `Card` 不会把编辑器、地图或图表引擎一并打包。当某一子路径能让路由的懒加载边界更清晰时，请优先选择具体的公开子路径。编辑器、地图、研究文档和表情选择器应当随使用它们的路由按需加载。

对于需要 CSS 的组件，请显式导入文档中说明的 `styles.css` 入口；这些样式保留了副作用标记，不会在生产构建优化中被移除。日历本地化语言注册也与其对应组件绑定在一起。CI 会基于真实的包归档构建消费方项目，同时验证未使用依赖的剔除以及日历、地图和样式表依赖的保留情况。在工作区构建完成后，可运行 `pnpm check:packages` 复现该检查。最终应用分包体积需单独测量：实际大小取决于所选组件、对等依赖和路由边界。


| 子路径 | 导出内容 |
| ------ | -------- |
| `@omnitron-dev/prism` | 覆盖公开 API 的具名导出；未使用的模块会被剔除 |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`、调色板、字体排版、阴影与预设 |
| `@omnitron-dev/prism/core` | `<PrismProvider>`、`<ProviderStack>`、上下文原语 |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`、`<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`、`<LayoutProvider>` |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`、`<DashboardBlock>`、`<DataGridBlock>` |
| `@omnitron-dev/prism/components` | 来自组件目录的具名导出 |
| `@omnitron-dev/prism/components/card` | `Card`、`CardSection`、`StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`、`useTable` |
| `@omnitron-dev/prism/components/map` | MapLibre 地图、标记、图层与地点搜索 |
| `@omnitron-dev/prism/components/editor` | 单独导出的 `<Editor>`，作为独立分包 |
| `@omnitron-dev/prism/components/emoji-picker` | 单独导出的 `<EmojiPicker>` — 数据集 gzip 后约 80 kB |
| `@omnitron-dev/prism/forms` | 模式感知表单辅助工具 |
| `@omnitron-dev/prism/hooks` | 48 个 React Hook |
| `@omnitron-dev/prism/state` | 基于 Zustand 的状态仓库工厂 |
| `@omnitron-dev/prism/accessibility` | 视觉模拟 Provider 与控制组件 |
| `@omnitron-dev/prism/netron` | 预连接的 Netron 认证 / UI 绑定 |
| `@omnitron-dev/prism/http` | HTTP 请求辅助工具 |
| `@omnitron-dev/prism/cli` | CLI 辅助工具（供 `prism` 可执行命令使用） |

Tree-shaking 适用于所有子路径 — 请按打包器所需的最小作用域导入。

## 最小接入配置 {#minimum-wiring}

<PrismExample example="tabs" hydrate="visible" locale="zh" />

```tsx
import { PrismProvider } from '@omnitron-dev/prism/core';

function App() {
  return (
    <PrismProvider
      defaultSettings={{ mode: 'dark', preset: 'midnight', primaryColor: '#7c4dff' }}
    >
      <Outlet />
    </PrismProvider>
  );
}
```

`<PrismProvider>` 会自行构建主题——你无需调用 `createPrismTheme()` 后再传入它，它也没有可用于传入的 `theme` prop。它会读取设置仓库（已持久化，因此用户自身的选择在刷新页面后依然保留），对未设置的项回退使用 `defaultSettings`，结合系统偏好解析 `mode: 'system'`，并以最终结果调用 `createPrismTheme()`。Omnitron 控制台通过该设置接口提供 `mode`、`preset` 和 `direction`。

`defaultSettings` 支持 `mode`、`preset`、`direction`、`primaryColor`、`contrast`、`fontSize`、`fontFamily` 和 `navLayout`。若需进行 MUI 级别的底层覆盖，请使用 `themeOverrides`，它会合并进生成的主题中；`config` 用于承载非主题类的配置。导出的 `createPrismTheme()` 仅用于在 Provider 外部构建主题（例如独立的 MUI 组件树或快照测试），而非用于再传回 Provider。

除主题外，该 Provider 还会配置 MUI 的 `ThemeProvider`、`CssBaseline`、Snackbar 宿主、图标注册表以及本地化上下文（`dateAdapterLocale`、`dateLocaleText`）。

对于更复杂的应用，可使用 `<ProviderStack>` 清晰地叠加多个 Provider：

```tsx
<ProviderStack
  providers={[
    [QueryClientProvider, { client: queryClient }],
    [AuthProvider,         { client: authClient }],
    [PrismProvider,        { defaultSettings: { mode: 'dark', preset: 'midnight' } }],
    [RouterProvider,       { router }],
  ]}
>
  <Outlet />
</ProviderStack>
```

## 状态管理 — `createPrismStore` / `createPersistedStore` {#state-management--createprismstore--createpersistedstore}

Prism 内置了基于 Zustand 的状态仓库工厂（已集成 Immer + DevTools + 可选的 localStorage 持久化）。一般状态使用 `createPrismStore`，需要持久化并支持版本感知迁移的状态使用 `createPersistedStore`：

```tsx
import { createPrismStore } from '@omnitron-dev/prism/state';

interface UIState {
  sidebarOpen: boolean;
  toggleSidebar: () => void;
}

// Immer middleware is enabled — mutate `state` directly in `set`.
export const useUIStore = createPrismStore<UIState, Pick<UIState, 'sidebarOpen'>>((set) => ({
  sidebarOpen:   true,
  toggleSidebar: () => set((s) => { s.sidebarOpen = !s.sidebarOpen; }),
}), {
  name:    'ui-store',
  persist: { partialize: (s) => ({ sidebarOpen: s.sidebarOpen }) },
});
```

对于需要迁移的持久化偏好设置，可通过 persist 选项传入 `version` 及 `migrate` 回调：

```tsx
import { createPersistedStore } from '@omnitron-dev/prism/state';

export const useSettings = createPersistedStore<SettingsState>(
  (set) => ({ /* … */ }),
  'settings',                       // store name (positional)
  {
    version: 2,
    migrate: (persisted, version) => {
      // version-aware migration
      return persisted as SettingsState;
    },
  },
);
```

当你提升 `version` 时，来自旧版本的持久化状态会先经过 `migrate` 处理后再被采纳。（另请参阅 `@omnitron-dev/prism/state` 中的版本化设置辅助工具。）

## 无障碍支持 {#accessibility}

`@omnitron-dev/prism/accessibility` 通过 `VisionModeProvider`、`useVisionMode`、`VISION_MODE_OPTIONS` 和 `getVisionModeStyles` 导出视觉模拟能力。请参阅[无障碍支持](./accessibility.md)了解实际接口表面及应用级验证工作流。

## Netron 集成 — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

为通过 Netron 与 Titan 后端通信的应用提供预连接的认证 + UI 绑定：

```tsx
import { NetronProvider, createNetronClient }
  from '@omnitron-dev/prism/netron';

const client = createNetronClient({ transport: 'http', url: '/api' });

function App() {
  return (
    <NetronProvider client={client}>
      <Outlet />
    </NetronProvider>
  );
}
```

针对多后端场景：

```tsx
import { createMultiBackendClient, MultiBackendProvider }
  from '@omnitron-dev/prism/netron';

const client = createMultiBackendClient({
  baseUrl: '',
  backends: {
    main:    { path: '/api/main' },
    storage: { path: '/api/storage' },
    realtime:{ path: '/api/realtime' },
  },
  defaultBackend: 'main',
});

<MultiBackendProvider client={client} autoConnect>
  <Outlet />
</MultiBackendProvider>
```

这些绑定重新导出了 `@omnitron-dev/netron-react` 的 Hook — 完整的 Hook 参考请参阅 [netron/react](../netron/react.md)。

## CLI — `prism` 可执行命令 {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

该 CLI 使用随包分发的 `templates/` 目录下的模板，并结合 `registry.json` 中的模式来提供可用组件的元数据。

## 最佳实践 {#best-practices}

- **选择最小的层级。** 使用 [`<DashboardBlock>`](./blocks.md) 比用 12 个组件拼装更快，但会受限于其 prop API。当需要更大灵活性时，可下沉到 [`<DashboardLayout>`](./layouts.md) + 基础组件。
- **每个应用只保留一个 `<PrismProvider>`。** 多个 Provider 会导致重复的 Snackbar 宿主以及混乱的主题上下文。
- **使用已声明的入口点。** 请查阅 [API 索引](../../reference/api-index.mdx)；包内未发布任意按组件划分的私有路径。
- **使用模式驱动的表单。** [`<Field>` + `SchemaProvider`](./forms.md) 能以零逐字段样板代码提供一致的用户体验。
- **使用 `<FormAlert>` 内联展示表单错误**；将 Toast 提示（`<Snackbar>`）留给后台瞬时事件。
- **凡是需要持久化的状态，优先使用 `createPrismStore` / `createPersistedStore` 而非原生 Zustand** — 版本化设置辅助工具会自动处理状态迁移。

### 进阶指南 {#further-guides}

- [状态与持久化](./state.md) — 状态仓库、水合（hydration）与迁移。
- [HTTP 客户端](./http.md) — REST 请求、取消与拦截器。
- [组件 CLI](./cli.md) — 复制并维护本地组件源码。
- [API 索引](../../reference/api-index.mdx) — 全部已声明的公开导出。

## 另请参阅 {#see-also}

- [组件目录](./components.md) — 50+ 个带属性与示例的小部件
- [区块](./blocks.md) — `<AuthBlock>`、`<DashboardBlock>`、`<DataGridBlock>`
- [布局](./layouts.md) — 三种应用外壳
- [主题](./theme.md) — 调色板、字体排版、深色模式
- [表单](./forms.md) — 模式感知表单模式
- [Hooks 目录](./hooks-catalog.md) — React Hooks
- [netron-browser](../netron/browser.md) — RPC 客户端
- [netron-react](../netron/react.md) — 用于 RPC 的 React Hooks
- [前端概览](../overview.md) — 三个核心包的整体图景
