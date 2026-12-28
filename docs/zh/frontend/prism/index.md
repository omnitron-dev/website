---
sidebar_position: 1
id: "zh/frontend/prism/index"
slug: "/zh/docs/frontend/prism"
title: "概述"
description: "面向生产级 React 前端的设计系统 —— MUI v9 + Prism。"
locale: "zh"
canonicalId: "frontend/prism/index"
canonicalSha256: "cfd1734b680c39f6"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> 是设计系统。它提供预组合、支持主题感知的组件以及完整的 UI 区块，用于构建生产级 React 前端 —— 基于 **MUI v9** + **React 19** 构建，集成了 **react-hook-form + zod**，可开箱即用地支持 **Vite / Next / Remix**。

```bash
pnpm add @omnitron-dev/prism
```

对于 React 服务端组件（React Server Components），请将 Provider 和交互式 Prism 组件放置在客户端边界处。已发布的 UI 入口点均声明了 `"use client"`。对于服务端 HTTP 调用，请直接导入 `@omnitron-dev/prism/http`。

:::tip{title="React 19 + MUI v9 惯用法"}
Prism 采用了来自两个上游项目的最新模式：

- **无需 `forwardRef`** —— React 19 直接通过 props 传递 `ref`，因此每个组件都将 `ref` 作为普通 prop 接收。
- **`slotProps` API** —— v9 中用于替代旧版 `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` / `BackdropProps={...}` / `componentsProps={...}` 系列属性的方案。
- **使用带有 `size={{ xs, sm, md }}` 的统一 `<Grid>`** —— v1 中的 `<Grid item xs={...}>` 简写已被移除。
- **分组控件的位置类名** —— `ToggleButtonGroup` 和 `ButtonGroup` 会为子元素标记 `firstButton` / `middleButton` / `lastButton`；主题覆盖样式应针对这些类名，而不是已弃用的 `:not(:first-of-type)` 兄弟选择器。

请参阅[组件 → Refs (React 19)](./components.md#refs-react-19)和[组件 → MUI v9 slot props](./components.md#mui-v9-slot-props)，获取使用侧的迁移速查表。
:::

## 三层 API {#three-layers-of-api}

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

根据你的需求选择对应的层级：

- [**区块（Blocks）**](./blocks.md) —— 复制一个 `<DashboardBlock>`，填充插槽，即可快速交付页面。
- [**布局（Layouts）**](./layouts.md) —— 自行掌控路由；使用 `<DashboardLayout>` 作为应用外壳。
- [**组件（Components）**](./components.md) —— 使用 `<Card>` / `<Table>` / `<Drawer>` 自由组装。
- [**主题（Theme）**](./theme.md) —— 调色板、排版、阴影、密度与深色模式。
- [**表单（Forms）**](./forms.md) —— 基于 `<Field>` + `SchemaProvider` 的 Schema 感知表单。
- [**Hooks 目录**](./hooks-catalog.md) —— 全部 55 个 React hooks。
- [**地图（Maps）**](./maps.md) —— 自托管 MapLibre 地图、标记、点位选择器以及覆盖范围图层。

## 子路径导出 {#subpath-exports}

公共子路径是具有对应 JavaScript 和 TypeScript 声明的显式包导出。例如，可以使用 `./components/card`、`./components/table`、`./components/tabs`、`./components/chart` 和 `./components/map`。源码目录本身不会自动创建公共导入路径；不存在通配符组件导出。

从根路径或 `./components` 进行具名导入时，未使用的组件模块会被丢弃。导入 `Card` 不会保留编辑器、地图或图表引擎。当需要更清晰地划分路由的懒加载边界时，请选择公共子路径。编辑器、地图、研究文档和表情选择器应当随使用它们的路由一起加载。

对于需要 CSS 的组件，请显式导入文档中说明的 `styles.css` 入口；这些样式保留了副作用（side-effectful），并在生产构建优化中得以保留。日历区域设置（locale）的注册随其组件一起保留。CI 会从真实的包归档文件构建使用方，并验证未使用依赖的移除以及日历、地图和样式表依赖的保留情况。在工作区构建完成后，运行 `pnpm check:packages` 即可重复执行此检查。请单独测量最终的应用 chunk 体积：实际大小取决于所选组件、peer 依赖和路由边界。


| 子路径 | 导出内容 |
| ------- | --------------- |
| `@omnitron-dev/prism` | 跨公共 API 的具名导入；未使用的模块会被丢弃 |
| `@omnitron-dev/prism/ui` | 精选的 MUI v9 基础原语、`PrismThemeProvider`、`useTheme`、`useMediaQuery`、`PrismIconProvider`、`Scrollbar`，以及 `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`、调色板、排版、阴影、预设及颜色工具函数 |
| `@omnitron-dev/prism/identity` | 共享的 Omnitron 品牌主题覆盖配置（`omnitronTheme`）、设计令牌以及 `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`、`ThemeModeIcon`、`createPrismIcon`、`DuotoneIcon` 以及 45+ 个语义化图标 |
| `@omnitron-dev/prism/core` | `<PrismProvider>`、`<ProviderStack>`、Provider 组合器（`composeProviders`、`createProviderStack`、`conditionalProvider`、`filterProviders`、`withProviderProps`）、ARIA 辅助工具（`SkipLink`、`srOnly`、`announceToScreenReader`、`useOverlayFocusReturn`） |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`、`<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`、`<LayoutProvider>` |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`、`<DashboardBlock>`、`<DataGridBlock>`、`useDataGridBlockContext` |
| `@omnitron-dev/prism/components` | 组件目录中的具名导入（外加 `/components/*` 下的 30 个单组件子路径 —— 参见[组件目录](./components.md#opt-in-component-imports) —— 以及 `chart`、`content-renderer`、`knowledge-graph`、`map`、`research`、`research-editor` 的副作用 `styles.css` 子路径） |
| `@omnitron-dev/prism/components/card` | `Card`、`CardSection`、`StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`、`useTable`、`CursorPagination` |
| `@omnitron-dev/prism/components/map` | MapLibre 地图、标记、图层（`MapSource`、`MapLayer`、`MapPopup`、`useMap`）以及地点搜索 |
| `@omnitron-dev/prism/components/editor` | 单独导出 `<Editor>`，作为独立 chunk |
| `@omnitron-dev/prism/components/emoji-picker` | 单独导出 `<EmojiPicker>` —— 数据集大小约 80 kB（gz） |
| `@omnitron-dev/prism/forms` | Schema 感知表单辅助工具（`schemaUtils`、`testSchema`） |
| `@omnitron-dev/prism/hooks` | 全部 55 个 React hooks |
| `@omnitron-dev/prism/state` | 基于 Zustand 的 Store 工厂函数（`createPrismStore`、`createPersistedStore`、`createSelectors`） |
| `@omnitron-dev/prism/accessibility` | 视觉模拟 Provider 及控制组件 |
| `@omnitron-dev/prism/netron` | 统一的 Netron RPC、认证守卫、连接状态 UI（`ConnectionAware`、`RequireConnection`、`BackendStatus`、`Show`、`Hide`、`AuthGuard`、`RoleGuard`、`PermissionGuard`）、令牌传输层及 hooks |
| `@omnitron-dev/prism/http` | HTTP 请求辅助工具（`createHttpClient`、`HttpClient`） |
| `@omnitron-dev/prism/cli` | CLI 辅助工具（由 `prism` 可执行命令使用） |

Tree-shaking 适用于每一个子路径 —— 按你的打包器所需导入最小范围即可。

## 最小化接入 {#minimum-wiring}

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

`<PrismProvider>` 会自行构建主题 —— 你不需要先调用 `createPrismTheme()` 再传入，它也没有用于接收主题的 `theme` prop。它会读取设置 store（已持久化，因此用户自己的选择在页面刷新后依然保留），对未设置的项回退到 `defaultSettings`，根据操作系统偏好解析 `mode: 'system'`，然后使用最终结果调用 `createPrismTheme()`。Omnitron 控制台正是通过该设置接口来提供 `mode`、`preset` 和 `direction`。

`defaultSettings` 接受 `mode`、`preset`、`direction`、`primaryColor`、`contrast`、`fontSize`、`fontFamily` 和 `navLayout`。对于 MUI 层级的逃生舱口，请使用 `themeOverrides`，它会合并到生成的主题中；`config` 则承载非主题配置。导出 `createPrismTheme()` 是为了在 Provider 外部构建主题（例如独立的 MUI 组件树或快照测试），而不是为了将主题重新传回给它。

除了主题之外，该 Provider 还会配置 Emotion 的 `CacheProvider`、MUI 的 `ThemeProvider`、`PrismContext`、dayjs 的 `LocalizationProvider`（`dateAdapterLocale`、`dateLocaleText`）、视觉滤镜全局样式以及 `CssBaseline`。它**不会**挂载 `<SnackbarProvider>` 或 `<PrismIconProvider>` —— 调用 `useSnackbar()` 时请显式挂载 `<SnackbarProvider>`，需要覆盖语义化图标族时请显式挂载 `<PrismIconProvider>`。

对于更复杂的应用，可使用 `<ProviderStack>`（或来自 `@omnitron-dev/prism/core` 的 `composeProviders`、`createProviderStack`、`conditionalProvider`、`filterProviders`、`withProviderProps`）来清晰地编排多层 Provider：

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

## 状态管理 —— `createPrismStore` / `createPersistedStore` {#state-management--createprismstore--createpersistedstore}

Prism 内置了基于 Zustand 的 Store 工厂函数（集成 Immer + DevTools + 可选的 localStorage 持久化）。一般状态请使用 `createPrismStore`，需要支持版本化迁移的持久化状态请使用 `createPersistedStore`：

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

对于需要迁移逻辑的持久化偏好设置，请通过 persist 选项传入 `version` 以及 `migrate` 回调：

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

当你递增 `version` 时，来自旧版本的持久化状态会在被采用前先经过 `migrate` 处理。（另请参阅 `@omnitron-dev/prism/state` 中的版本化设置辅助工具。）

## 无障碍支持 {#accessibility}

`@omnitron-dev/prism/accessibility` 通过 `VisionModeProvider`、`useVisionMode`、`VISION_MODE_OPTIONS` 和 `getVisionModeStyles` 导出了视觉模拟能力。请参阅[无障碍支持](./accessibility.md)，了解实际公开接口以及应用级验证工作流。

## Netron 集成 —— `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

为通过 Netron 与 Titan 后端通信的应用提供预配置好的认证与 UI 绑定：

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

对于多后端配置：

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

`@omnitron-dev/prism/netron` 入口还重新导出了连接状态与授权 UI 组件（`ConnectionAware`、`RequireConnection`、`BackendConnectionAware`、`RequireBackendConnection`、`MultiBackendConnectionAware`、`RequireAllBackends`、`RequireAnyBackend`、`BackendStatus`、`AuthProvider`、`AuthGuard`、`RoleGuard`、`PermissionGuard`、`GuestGuard`、`Show`、`Hide`）、客户端令牌传输层（`BearerClientTokenTransport`、`CookieClientTokenTransport`、`HybridClientTokenTransport`、`SessionTokenStorage`、`NoopTokenStorage`）、认证错误中间件（`createAuthErrorMiddleware`、`createSimpleAuthErrorMiddleware`、`isAuthError`、`errorStatus`、`createCsrfMiddleware`），以及全部 `@omnitron-dev/netron-react` hooks —— 完整的 hook 参考请参阅 [netron/react](../netron/react.md)。

## CLI —— `prism` 可执行命令 {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

该 CLI 使用来自 `templates/`（随包分发）的模板，并结合 `registry.json` 中的 schema 来获取可用组件元数据。

## 最佳实践 {#best-practices}

- **选择最小的抽象层级。** [`<DashboardBlock>`](./blocks.md) 比用 12 个组件自行组合更快，但会受限于其 prop API。当需要更高灵活性时，可下沉到 [`<DashboardLayout>`](./layouts.md) + 组件的组合方式。
- **每个应用只使用一个 `<PrismProvider>`。** 多个 Provider 会造成主题上下文冲突并产生重复的 `CssBaseline` 规则。
- **使用已声明的入口点。** 请查阅 [API 索引](../../reference/api-index.mdx)；未公开任意的单组件内部路径。
- **使用 Schema 驱动的表单。** [`<Field>` + `SchemaProvider`](./forms.md) 可以零字段样板代码提供一致的用户体验。
- **使用 `<FormAlert>` 内联展示表单错误**；将轻提示（`<Snackbar>`）留给瞬态的后台事件。
- **对于需要持久化的状态，优先使用 `createPrismStore` / `createPersistedStore` 而非原生 Zustand** —— 版本化设置辅助工具能够妥善处理状态迁移。

### 进阶指南 {#further-guides}

- [状态与持久化](./state.md) —— store、水合（hydration）与迁移。
- [HTTP 客户端](./http.md) —— REST 请求、取消与拦截器。
- [组件 CLI](./cli.md) —— 复制并维护本地组件源码。
- [API 索引](../../reference/api-index.mdx) —— 所有已声明的公共导出。

## 另请参阅 {#see-also}

- [组件目录](./components.md) —— 50+ 个带有 props 和示例的组件
- [区块（Blocks）](./blocks.md) —— `<AuthBlock>`、`<DashboardBlock>`、`<DataGridBlock>`
- [布局（Layouts）](./layouts.md) —— 三种应用外壳布局
- [主题（Theme）](./theme.md) —— 调色板、排版、深色模式
- [表单（Forms）](./forms.md) —— Schema 感知表单模式
- [Hooks 目录](./hooks-catalog.md) —— React hooks
- [netron-browser](../netron/browser.md) —— RPC 客户端
- [netron-react](../netron/react.md) —— 用于 RPC 的 React hooks
- [前端概览](../overview.md) —— 三大前端包全景图
