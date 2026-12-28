---
sidebar_position: 1
id: "zh/frontend/prism/index"
slug: "/zh/docs/frontend/prism"
title: "概览"
description: "面向生产环境 React 前端的设计系统 — MUI v9 + Prism。"
locale: "zh"
canonicalId: "frontend/prism/index"
canonicalSha256: "8ed96ceaae45e0a8"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> 是面向生产环境 React 前端的设计系统，提供预组合、支持主题感知的组件与完整 UI 区块——基于 **MUI v9** + **React 19** 构建，集成 **react-hook-form + zod**，并可开箱即用地接入 **Vite / Next / Remix**。

```bash
pnpm add @omnitron-dev/prism
```

对于 React Server Components（服务端组件），请将 Provider 和交互式 Prism 组件置于客户端边界内。已发布的 UI 入口点均已声明 `"use client"`。若需在服务端发起 HTTP 调用，请直接导入 `@omnitron-dev/prism/http`。

:::tip{title="React 19 + MUI v9 惯用模式"}
Prism 全面采用了这两个上游框架的最新模式：

- **不再使用 `forwardRef`** — React 19 直接通过 props 传递 `ref`，因此所有组件都像普通 prop 一样接收 `ref`。
- **`slotProps` API** — v9 中用于替代旧版 `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` / `BackdropProps={...}` / `componentsProps={...}` 系列属性的新 API。
- **统一的 `<Grid>` 与 `size={{ xs, sm, md }}`** — v1 中的 `<Grid item xs={...}>` 简写已被移除。
- **分组控件的位置类名** — `ToggleButtonGroup` 和 `ButtonGroup` 会为子元素标记 `firstButton` / `middleButton` / `lastButton` 类名；主题覆盖应针对这些类名，而非已弃用的 `:not(:first-of-type)` 兄弟选择器。

请参阅[组件 → Refs (React 19)](./components.md#refs-react-19)和[组件 → MUI v9 slot props](./components.md#mui-v9-slot-props)获取使用侧迁移速查表。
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

根据你的需求选择合适的层级：

- [**Blocks（区块）**](./blocks.md) — 复制一个 `<DashboardBlock>`，填充插槽，即可快速交付页面。
- [**Layouts（布局）**](./layouts.md) — 自行掌控路由；使用 `<DashboardLayout>` 作为应用外壳。
- [**Components（组件）**](./components.md) — 基于 `<Card>` / `<Table>` / `<Drawer>` 自由组装界面。
- [**Theme（主题）**](./theme.md) — 调色板、字体排版、阴影、密度与深色模式。
- [**Forms（表单）**](./forms.md) — 基于 `<Field>` + `SchemaProvider` 的模式感知（schema-aware）表单。
- [**Hooks 目录**](./hooks-catalog.md) — 全部 55 个 React Hook。
- [**Maps（地图）**](./maps.md) — 自托管 MapLibre 地图、标记点、选点器与覆盖图层。

## 子路径导出 {#subpath-exports}

公共子路径是显式的包导出配置，并配有对应的 JavaScript 与 TypeScript 类型声明。例如，`./components/card`、`./components/table`、`./components/tabs`、`./components/chart` 和 `./components/map` 均可用。仅存在源码目录本身并不会自动创建公共导入路径；本包不提供通配符形式的组件导出。

从根路径或 `./components` 进行具名导入时，未使用的组件模块会被自动剔除。导入 `Card` 并不会保留编辑器、地图或图表引擎。当某些子路径能够让路由的懒加载边界更加清晰时，请选择公共子路径。编辑器、地图、研究文档和表情选择器等重型组件应当随使用它们的路由按需加载。

对于需要 CSS 的组件，请显式导入文档中列出的 `styles.css` 入口；这些样式保留副作用（side-effectful）并能在生产环境优化中得以保留，而发布的 `.d.ts` 类型声明会剥离内部的副作用 CSS 导入，同时保留 Zustand 的 Immer Store 类型增强。日历的区域设置（locale）注册与其组件保持在一起。CI 会从真实的包归档文件中构建使用方工程，并同时验证未使用依赖的剔除以及日历、地图和样式表依赖的保留情况。在工作区构建完成后，可运行 `pnpm check:packages` 复现此项检查。最终应用产物的分包体积需单独测量：具体大小取决于所选组件、对等依赖（peers）以及路由边界。


| 子路径 | 导出内容 |
| ------- | --------------- |
| `@omnitron-dev/prism` | 覆盖公共 API 的具名导入；未使用的模块会被剔除 |
| `@omnitron-dev/prism/ui` | 精选的 MUI v9 基础原语、`PrismThemeProvider`、`useTheme`、`useMediaQuery`、`PrismIconProvider`、`Scrollbar` 以及 `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`、调色板、字体排版、阴影、预设方案与色彩工具函数 |
| `@omnitron-dev/prism/identity` | 共享的 Omnitron 品牌主题覆盖（`omnitronTheme`）、设计令牌（tokens）以及 `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`、`ThemeModeIcon`、`createPrismIcon`、`DuotoneIcon` 以及 45 个以上语义化图标 |
| `@omnitron-dev/prism/core` | `<PrismProvider>`、`<ProviderStack>`、Provider 组合器（`composeProviders`、`createProviderStack`、`conditionalProvider`、`filterProviders`、`withProviderProps`）以及 ARIA 辅助工具（`SkipLink`、`srOnly`、`announceToScreenReader`、`useOverlayFocusReturn`） |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`、`<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`、`<LayoutProvider>` |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`、`<DashboardBlock>`、`<DataGridBlock>`、`useDataGridBlockContext` |
| `@omnitron-dev/prism/components` | 组件目录中的具名导入（外加 `/components/*` 下的 30 个单组件子路径——见[组件目录](./components.md#opt-in-component-imports)——以及针对 `chart`、`content-renderer`、`knowledge-graph`、`map`、`research`、`research-editor` 的带副作用 `styles.css` 子路径） |
| `@omnitron-dev/prism/components/card` | `Card`、`CardSection`、`StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`、`useTable`、`CursorPagination` |
| `@omnitron-dev/prism/components/map` | MapLibre 地图、标记点、图层（`MapSource`、`MapLayer`、`MapPopup`、`useMap`）以及地点搜索 |
| `@omnitron-dev/prism/components/editor` | 单独导出的 `<Editor>`，作为独立代码块加载 |
| `@omnitron-dev/prism/components/emoji-picker` | 单独导出的 `<EmojiPicker>`——其数据集约 80 kB（gzip 后） |
| `@omnitron-dev/prism/forms` | 模式感知（schema-aware）表单辅助工具（`schemaUtils`、`testSchema`） |
| `@omnitron-dev/prism/hooks` | 全部 55 个 React Hook |
| `@omnitron-dev/prism/state` | 基于 Zustand 的 Store 工厂函数（`createPrismStore`、`createPersistedStore`、`createSelectors`） |
| `@omnitron-dev/prism/accessibility` | 视觉模拟 Provider 与控制组件 |
| `@omnitron-dev/prism/netron` | 统一的 Netron RPC、有界读取类型（`QueryCapacityError`、`QueryLimits`）、认证守卫、连接状态 UI（`ConnectionAware`、`RequireConnection`、`BackendStatus`、`Show`、`Hide`、`AuthGuard`、`RoleGuard`、`PermissionGuard`）、令牌传输层及 Hooks |
| `@omnitron-dev/prism/http` | HTTP 请求辅助工具（`createHttpClient`、`HttpClient`） |
| `@omnitron-dev/prism/cli` | CLI 辅助工具（供 `prism` 可执行文件使用） |

Tree-shaking 适用于所有子路径——请按打包工具所需的最小范围进行导入。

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

`<PrismProvider>` 会自行构建主题——你无需调用 `createPrismTheme()` 再将其传入，而且它也没有接收外部主题的 `theme` prop。它会读取设置存储（经过持久化，因此用户的个性化选择在刷新页面后依然保留），对未设置的项回退至 `defaultSettings`，结合操作系统偏好解析 `mode: 'system'`，然后使用最终结果调用 `createPrismTheme()`。Omnitron 控制台即通过该设置接口提供 `mode`、`preset` 和 `direction`。

`defaultSettings` 支持配置 `mode`、`preset`、`direction`、`primaryColor`、`contrast`、`fontSize`、`fontFamily` 和 `navLayout`。如需在 MUI 层级进行自定义扩展，请使用 `themeOverrides`，它会合并到生成的主题中；`config` 则用于承载非主题类的配置。导出的 `createPrismTheme()` 旨在用于在 Provider 之外独立构建主题（例如独立的 MUI 组件树或快照测试），而非用于再回传给 Provider。

除主题之外，该 Provider 还会配置 Emotion 的 `CacheProvider`、MUI 的 `ThemeProvider`、`PrismContext`、dayjs 的 `LocalizationProvider`（`dateAdapterLocale`、`dateLocaleText`）、视觉滤镜全局样式以及 `CssBaseline`。它**不会**自动挂载 `<SnackbarProvider>` 或 `<PrismIconProvider>`——调用 `useSnackbar()` 时请显式挂载 `<SnackbarProvider>`，需要覆盖语义化图标家族时请显式挂载 `<PrismIconProvider>`。

对于更复杂的应用，可以使用 `@omnitron-dev/prism/core` 提供的 `<ProviderStack>`（或 `composeProviders`、`createProviderStack`、`conditionalProvider`、`filterProviders`、`withProviderProps`）来整洁地编排多层 Provider：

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

Prism 内置了基于 Zustand 的 Store 工厂函数（开箱集成 Immer + DevTools + 可选的 localStorage 持久化）。一般状态请使用 `createPrismStore`，需要支持版本化迁移的持久化状态请使用 `createPersistedStore`：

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

对于需要迁移逻辑的持久化偏好设置，可通过 persist 选项传入 `version` 及 `migrate` 回调函数：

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

当你递增 `version` 时，来自旧版本的持久化状态会先经过 `migrate` 迁移处理后再被采用。（另请参阅 `@omnitron-dev/prism/state` 中的版本化设置辅助工具。）

## 无障碍支持 {#accessibility}

`@omnitron-dev/prism/accessibility` 通过 `VisionModeProvider`、`useVisionMode`、`VISION_MODE_OPTIONS` 和 `getVisionModeStyles` 导出了视觉模拟能力。请参阅[无障碍支持](./accessibility.md)了解具体导出接口以及应用级验证工作流。

## Netron 集成 — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

为通过 Netron 与 Titan 后端通信的应用提供预置的认证与 UI 绑定：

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

针对多后端架构：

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

`@omnitron-dev/prism/netron` 入口还重新导出了连接状态与授权 UI 组件（`ConnectionAware`、`RequireConnection`、`BackendConnectionAware`、`RequireBackendConnection`、`MultiBackendConnectionAware`、`RequireAllBackends`、`RequireAnyBackend`、`BackendStatus`、`AuthProvider`、`AuthGuard`、`RoleGuard`、`PermissionGuard`、`GuestGuard`、`Show`、`Hide`）、客户端令牌传输层（`BearerClientTokenTransport`、`CookieClientTokenTransport`、`HybridClientTokenTransport`、`SessionTokenStorage`、`NoopTokenStorage`）、认证错误中间件（`createAuthErrorMiddleware`、`createSimpleAuthErrorMiddleware`、`isAuthError`、`errorStatus`、`createCsrfMiddleware`）以及全部 `@omnitron-dev/netron-react` Hooks——完整 Hook 参考请参阅 [netron/react](../netron/react.md)。

## CLI — `prism` 命令行工具 {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

该 CLI 使用随包分发的 `templates/` 目录中的模板，并结合 `registry.json` 中的模式（schema）来获取可用组件的元数据。

## 最佳实践 {#best-practices}

- **选择满足需求的最小层级。** 使用 [`<DashboardBlock>`](./blocks.md) 比用 12 个组件拼装更快捷，但会受限于其 prop API。需要更高灵活性时，可下沉至 [`<DashboardLayout>`](./layouts.md) + 组件组合。
- **每个应用只使用一个 `<PrismProvider>`。** 多个 Provider 会产生冲突的主题上下文和重复的 `CssBaseline` 规则。
- **使用已声明的入口点。** 请查阅 [API 索引](../../reference/api-index.mdx)；未在导出表中声明的任意组件路径均不会对外发布。
- **使用模式驱动（schema-driven）的表单。** [`<Field>` + `SchemaProvider`](./forms.md) 无需为每个字段编写样板代码即可提供一致的交互体验。
- **使用 `<FormAlert>` 内联展示表单错误**；将轻提示（`<Snackbar>`）留给后台瞬态事件。
- **任何需要持久化的状态均应优先使用 `createPrismStore` / `createPersistedStore` 而非原生 Zustand**——内置的版本化设置辅助工具能够妥善处理状态迁移。

### 进阶指南 {#further-guides}

- [状态与持久化](./state.md) — Store、状态恢复（hydration）与迁移。
- [HTTP 客户端](./http.md) — REST 请求、取消控制与拦截器。
- [组件 CLI](./cli.md) — 复制并维护本地组件源码。
- [API 索引](../../reference/api-index.mdx) — 所有已声明的公共导出。

## 另请参阅 {#see-also}

- [组件目录](./components.md) — 50 多个组件的属性说明与示例
- [区块](./blocks.md) — `<AuthBlock>`、`<DashboardBlock>`、`<DataGridBlock>`
- [布局](./layouts.md) — 三种应用外壳布局
- [主题](./theme.md) — 调色板、字体排版、深色模式
- [表单](./forms.md) — 模式感知的表单开发模式
- [Hooks 目录](./hooks-catalog.md) — React Hooks 列表
- [netron-browser](../netron/browser.md) — RPC 客户端
- [netron-react](../netron/react.md) — 面向 RPC 的 React Hooks
- [前端概览](../overview.md) — 三个核心包的整体架构图景
