---
sidebar_position: 1
id: "zh/frontend/prism/index"
slug: "/zh/docs/frontend/prism"
title: "概览"
description: "面向生产级 React 前端的设计系统 —— MUI v9 + Prism。"
locale: "zh"
canonicalId: "frontend/prism/index"
canonicalSha256: "73d3076780ddbae9"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> 是我们的设计系统，提供预组合、主题感知的组件及完整 UI 区块，用于构建生产级 React 前端——基于 **MUI v9** + **React 19** 构建，集成 **react-hook-form + zod**，开箱即支持 **Vite / Next / Remix**。

```bash
pnpm add @omnitron-dev/prism
```

对于 React Server Components，请将 Provider 和交互式 Prism 组件置于客户端边界内。已发布的 UI 入口均声明了 `"use client"`。不含 `"use client"`（且无 React 或 MUI 运行时依赖）的服务端无关入口包括 `@omnitron-dev/prism/http`、`@omnitron-dev/prism/update-monitor` 和 `@omnitron-dev/prism/utils/format-crypto`。

:::tip{title="React 19 + MUI v9 惯用模式"}
Prism 采用了两个上游项目的最新模式：

- **不再使用 `forwardRef`** —— React 19 直接通过 props 传递 `ref`，因此每个组件都像接收普通 prop 一样接收 `ref`。
- **`slotProps` API** —— v9 中用于替代旧版 `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` / `BackdropProps={...}` / `componentsProps={...}` 系列属性的方案。
- **支持 `size={{ xs, sm, md }}` 的统一 `<Grid>`** —— 移除了 v1 中的 `<Grid item xs={...}>` 简写。
- **分组控件的位置类名** —— `ToggleButtonGroup` 和 `ButtonGroup` 会为子元素标记 `firstButton` / `middleButton` / `lastButton`；主题覆盖将针对这些类名，而非已弃用的 `:not(:first-of-type)` 兄弟选择器。

请参阅[组件 → Refs (React 19)](./components.md#refs-react-19)和[组件 → MUI v9 slot props](./components.md#mui-v9-slot-props)，获取使用方迁移速查表。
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

根据你的需求选择对应的层级：

- [**区块（Blocks）**](./blocks.md) —— 复制一个 `<DashboardBlock>`，填充插槽，即可交付页面。
- [**布局（Layouts）**](./layouts.md) —— 自行掌控路由，使用 `<DashboardLayout>` 作为应用外壳。
- [**组件（Components）**](./components.md) —— 通过 `<Card>` / `<Table>` / `<Drawer>` 自由组装。
- [**主题（Theme）**](./theme.md) —— 调色板、排版、阴影、密度及深色模式。
- [**表单（Forms）**](./forms.md) —— 基于 `<Field>` + `SchemaProvider` 的 Schema 感知表单。
- [**Hooks 目录（Hooks catalog）**](./hooks-catalog.md) —— 全部 55 个 React Hooks。
- [**地图（Maps）**](./maps.md) —— 自托管 MapLibre 地图、标记、选点器及覆盖层。

## 子路径导出 {#subpath-exports}

所有公开子路径均为显式声明的包导出，并配有对应的 JavaScript 和 TypeScript 声明文件。例如，`./components/card`、`./components/table`、`./components/tabs`、`./components/chart` 和 `./components/map` 均可用。仅存在源码目录并不会自动生成公开导入路径，包内不提供通配符组件导出。

从根路径或 `./components` 进行命名导入时，未使用的组件模块会被丢弃。导入 `Card` 不会保留编辑器、地图或图表引擎。当需要更清晰地划分路由懒加载边界时，可选择具体的公开子路径。编辑器、地图、研究文档和表情选择器等重型组件应随使用它们的路由按需加载。

对于需要 CSS 的组件，请显式导入文档中列出的 `styles.css` 入口；这些样式保留了副作用并会在生产优化中留存，而发布的 `.d.ts` 声明文件会剥离内部的副作用 CSS 导入，同时保留 Zustand 的 Immer Store 类型增强。日历本地化语言注册仍随对应组件保留。CI 会基于真实的包归档文件构建使用方项目，并验证未使用依赖的移除以及日历、地图和样式表依赖的保留情况。在工作区构建完成后可运行 `pnpm check:packages`（或运行 `pnpm -F @omnitron-dev/prism run test:dist` 直接检查构建产物入口、静态导入及字节预算）。最终应用产物的分包体积应单独测量：具体大小取决于所选组件、对等依赖（peers）及路由边界。


| 子路径 | 导出内容 |
| ------- | --------------- |
| `@omnitron-dev/prism` | 覆盖公开 API 的命名导入；未使用的模块会被丢弃 |
| `@omnitron-dev/prism/ui` | 精选的 MUI v9 基础组件、`PrismThemeProvider`、`useTheme`、`useMediaQuery`、`PrismIconProvider`、`Scrollbar`，以及 `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`、调色板、排版、阴影、预设、颜色工具函数、`iconFocusRingProps` |
| `@omnitron-dev/prism/identity` | 共享的 Omnitron 品牌主题覆盖（`omnitronTheme`）、设计令牌及 `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`、`ThemeModeIcon`、`createPrismIcon`、`DuotoneIcon` 及 45+ 个语义化图标 |
| `@omnitron-dev/prism/core` | `<PrismProvider>`、`<ProviderStack>`、Provider 组合器（`composeProviders`、`createProviderStack`、`conditionalProvider`、`filterProviders`、`withProviderProps`）、ARIA 辅助工具（`SkipLink`、`srOnly`、`announceToScreenReader`、`useOverlayFocusReturn`） |
| `@omnitron-dev/prism/core/ltr` | 固定 LTR 方向的 `<PrismProvider>`、`<PrismThemeScript>`、`createPrismSsrThemeScope` 和 `usePrismContext`，不打包 `stylis-plugin-rtl` |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`、`<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`、`<LayoutProvider>` |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`、`<DashboardBlock>`、`<DataGridBlock>`、`useDataGridBlockContext` |
| `@omnitron-dev/prism/components` | 组件目录的命名导入（以及 `/components/*` 下的 37 个单组件子路径——见[组件目录](./components.md#opt-in-component-imports)——以及针对 `content-renderer`、`knowledge-graph`、`map`、`research`、`research-editor` 的 5 个带有副作用的 `styles.css` 子路径） |
| `@omnitron-dev/prism/components/card` | `Card`、`CardSection`、`StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`、`useTable`、`CursorPagination`、`ComparisonScale`、`TableViewport` |
| `@omnitron-dev/prism/components/map` | MapLibre 地图（挂载时配合 PMTiles 懒加载）、标记、图层（`MapSource`、`MapLayer`、`MapPopup`、`useMap`）以及地点搜索 |
| `@omnitron-dev/prism/components/editor` | 带语法高亮代码块的 `<Editor>`，作为独立分包 |
| `@omnitron-dev/prism/components/editor/plain` | 带纯文本可编辑代码块的 `<Editor>` —— 省略了 lowlight 语法解析器和语言选择器 |
| `@omnitron-dev/prism/components/tiptap-renderer` | 只读 `<TipTapRenderer>` 和 `registerTipTapNode`，不含编辑器依赖 |
| `@omnitron-dev/prism/components/markdown-view` | `<MarkdownView>` 经净化处理的 Markdown + HTML 渲染器，不含语法高亮解析规则 |
| `@omnitron-dev/prism/components/emoji` | `<Emoji>` 字形渲染器，不含表情选择器搜索目录 |
| `@omnitron-dev/prism/components/emoji-picker` | 仅包含 `<EmojiPicker>` —— 其数据集 gzip 后约 80 kB |
| `@omnitron-dev/prism/components/admin-filters/admin-data-table` | 不含完整筛选工具栏或图标集合的 `<AdminDataTable>` |
| `@omnitron-dev/prism/components/admin-filters/status-chip` | 独立的 `<StatusChip>` 状态标签 |
| `@omnitron-dev/prism/update-monitor` | 服务端无关的 `createUpdateMonitor`（无 `"use client"`，无 React 或 MUI 依赖） |
| `@omnitron-dev/prism/utils/format-crypto` | 服务端无关的十进制数及代币数量格式化工具（`formatCoinAmount`、`formatDecimalString`、`toScaledInteger`、`fromScaledInteger` 等） |
| `@omnitron-dev/prism/forms` | Schema 感知表单辅助工具（`schemaUtils`、`testSchema`） |
| `@omnitron-dev/prism/hooks` | 全部 55 个 React Hooks |
| `@omnitron-dev/prism/state` | 基于 Zustand 的 Store 工厂（`createPrismStore`、`createPersistedStore`、`createSelectors`） |
| `@omnitron-dev/prism/accessibility` | 视觉模拟 Provider 及控制组件 |
| `@omnitron-dev/prism/netron` | 统一的 Netron RPC、有界读取类型（`QueryCapacityError`、`QueryLimits`）、`useNetronSensitiveQuery` / `SensitiveQueryOptions`、鉴权守卫、连接状态 UI（`ConnectionAware`、`RequireConnection`、`BackendStatus`、`Show`、`Hide`、`AuthGuard`、`RoleGuard`、`PermissionGuard`）、令牌传输层及 Hooks |
| `@omnitron-dev/prism/http` | 服务端无关的 HTTP 请求辅助工具（`createHttpClient`、`HttpClient`） |
| `@omnitron-dev/prism/cli` | CLI 辅助工具（供 `prism` 可执行命令使用） |

每个子路径均支持 Tree-shaking —— 仅导入打包器所需的最小作用域即可。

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

`<PrismProvider>` 会自行构建主题 —— 你不需要调用 `createPrismTheme()` 并传入主题对象，它也没有提供 `theme` prop。它会读取设置 Store（已持久化，因此用户的个人选择在页面刷新后依然保留），对于未设置的项回退到 `defaultSettings`，根据操作系统偏好解析 `mode: 'system'`，并用最终结果调用 `createPrismTheme()`。Omnitron 控制台即通过该设置接口提供 `mode`、`preset` 和 `direction`。

`defaultSettings` 支持 `mode`、`preset`、`direction`、`primaryColor`、`contrast`、`fontSize`、`fontFamily` 和 `navLayout`。如需 MUI 级别的逃生舱口，请使用 `themeOverrides`，它会合并到生成的主题中；`config` 用于承载非主题配置。导出的 `createPrismTheme()` 用于在 Provider 之外构建主题（例如独立的 MUI 组件树或快照测试），而非用于回传给 Provider。

除了主题之外，该 Provider 还会配置 Emotion 的 `CacheProvider`、MUI 的 `ThemeProvider`、`PrismContext`、dayjs 的 `LocalizationProvider`（`dateAdapterLocale`、`dateLocaleText`）、视觉滤镜全局样式以及 `CssBaseline`。它**不会**挂载 `<SnackbarProvider>` 或 `<PrismIconProvider>` —— 调用 `useSnackbar()` 时请显式挂载 `<SnackbarProvider>`，覆盖语义化图标集时请显式挂载 `<PrismIconProvider>`。

对于更复杂的应用，可以使用 `<ProviderStack>`（或来自 `@omnitron-dev/prism/core` 的 `composeProviders`、`createProviderStack`、`conditionalProvider`、`filterProviders`、`withProviderProps`）来清晰地编排多层 Provider：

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

Prism 内置了基于 Zustand 的 Store 工厂（已集成 Immer + DevTools + 可选的 localStorage 持久化）。常规状态请使用 `createPrismStore`，需要带版本迁移的持久化状态请使用 `createPersistedStore`：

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

对于需要迁移的持久化偏好设置，请在 persist 选项中传入 `version` 及 `migrate` 回调：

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

当你递增 `version` 时，旧版本的持久化状态会在被采用前先经过 `migrate` 处理。（另请参阅 `@omnitron-dev/prism/state` 中的版本化设置辅助工具。）

## 无障碍访问 {#accessibility}

`@omnitron-dev/prism/accessibility` 通过 `VisionModeProvider`、`useVisionMode`、`VISION_MODE_OPTIONS` 和 `getVisionModeStyles` 导出了视觉模拟功能。请参阅[无障碍访问](./accessibility.md)，了解实际接口以及应用级的验证工作流。

## Netron 集成 —— `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

为通过 Netron 与 Titan 后端通信的应用提供开箱即用的鉴权与 UI 绑定：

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

针对多后端配置：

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

`@omnitron-dev/prism/netron` 入口还重新导出了连接状态和授权 UI 组件（`ConnectionAware`、`RequireConnection`、`BackendConnectionAware`、`RequireBackendConnection`、`MultiBackendConnectionAware`、`RequireAllBackends`、`RequireAnyBackend`、`BackendStatus`、`AuthProvider`、`AuthGuard`、`RoleGuard`、`PermissionGuard`、`GuestGuard`、`Show`、`Hide`）、客户端令牌传输层（`BearerClientTokenTransport`、`CookieClientTokenTransport`、`HybridClientTokenTransport`、`SessionTokenStorage`、`NoopTokenStorage`）、鉴权错误中间件（`createAuthErrorMiddleware`、`createSimpleAuthErrorMiddleware`、`isAuthError`、`errorStatus`、`createCsrfMiddleware`）、`useNetronSensitiveQuery`（含 `SensitiveQueryOptions`），以及所有 `@omnitron-dev/netron-react` Hooks —— 完整 Hook 参考请参阅 [netron/react](../netron/react.md)。

## CLI —— `prism` 命令行工具 {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

该 CLI 使用随包附带的 `templates/` 目录中的模板，并结合 `registry.json` 中的 Schema 获取可用组件的元数据。

## 最佳实践 {#best-practices}

- **选择最小够用的层级。** 使用 [`<DashboardBlock>`](./blocks.md) 比用 12 个组件自行拼装更快，但会受限于其 prop API。需要更高灵活性时，可回退到 [`<DashboardLayout>`](./layouts.md) + 基础组件的组合。
- **每个应用仅使用一个 `<PrismProvider>`。** 多个 Provider 会产生冲突的主题上下文和重复的 `CssBaseline` 规则。
- **使用已声明的入口点。** 请查阅 [API 索引](../../reference/api-index.mdx)；未公开发布任意的单组件路径。
- **使用基于 Schema 驱动的表单。** [`<Field>` + `SchemaProvider`](./forms.md) 无需为每个字段编写样板代码即可提供一致的用户体验。
- **使用 `<FormAlert>` 内联展示表单错误**；将 Toast（`<Snackbar>`）留给短暂的后台事件提示。
- **对于需要持久化的状态，优先使用 `createPrismStore` / `createPersistedStore` 而非原生 Zustand** — 带版本控制的设置辅助函数会自动处理数据迁移。

### 进阶指南 {#further-guides}

- [状态与持久化](./state.md) — Store、水合（hydration）与迁移。
- [HTTP 客户端](./http.md) — REST 请求、请求取消与拦截器。
- [组件 CLI](./cli.md) — 复制并维护本地组件源码。
- [API 索引](../../reference/api-index.mdx) — 所有已声明的公共导出。

## 另请参阅 {#see-also}

- [组件目录](./components.md) — 50 多个微件及其属性与示例
- [区块](./blocks.md) — `<AuthBlock>`、`<DashboardBlock>`、`<DataGridBlock>`
- [布局](./layouts.md) — 三种应用外壳
- [主题](./theme.md) — 调色板、排版与深色模式
- [表单](./forms.md) — 具备 Schema 感知能力的表单模式
- [Hooks 目录](./hooks-catalog.md) — React Hooks
- [netron-browser](../netron/browser.md) — RPC 客户端
- [netron-react](../netron/react.md) — 用于 RPC 的 React Hooks
- [前端概览](../overview.md) — 三个核心包的全貌
