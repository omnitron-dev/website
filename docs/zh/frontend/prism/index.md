---
sidebar_position: 1
id: "zh/frontend/prism/index"
slug: "/zh/docs/frontend/prism"
title: "概览"
description: "用于生产级 React 前端的设计系统 — MUI v9 + Prism。"
locale: "zh"
canonicalId: "frontend/prism/index"
canonicalSha256: "ad2bc434071c592d"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> 是我们的设计系统，提供预组合、支持主题感知的组件与完整 UI 区块，用于构建生产级 React 前端——基于 **MUI v9** + **React 19** 构建，集成 **react-hook-form + zod**，并对 **Vite / Next / Remix** 开箱即用。

```bash
pnpm add @omnitron-dev/prism
```

在 React Server Components 中，请将 Provider 和交互式 Prism 组件放置在客户端边界内。已发布的 UI 入口均声明了 `"use client"`。不带 `"use client"`（且无 React 或 MUI 运行时依赖）的服务端通用入口包括 `@omnitron-dev/prism/http`、`@omnitron-dev/prism/update-monitor` 和 `@omnitron-dev/prism/utils/format-crypto`。

:::tip{title="React 19 + MUI v9 惯用法"}
Prism 采用了两个上游项目的最新模式：

- **不再使用 `forwardRef`** —— React 19 直接通过 props 传递 `ref`，因此每个组件都将 `ref` 作为普通 prop 接收。
- **`slotProps` API** —— v9 中用于替代旧版 `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` / `BackdropProps={...}` / `componentsProps={...}` 系列属性的方案。
- **使用带有 `size={{ xs, sm, md }}` 的统一 `<Grid>`** —— v1 中的 `<Grid item xs={...}>` 简写已被移除。
- **分组控件的位置类名** —— `ToggleButtonGroup` 和 `ButtonGroup` 会为子元素添加 `firstButton` / `middleButton` / `lastButton` 标记；主题覆写应针对这些类名，而不是已弃用的 `:not(:first-of-type)` 兄弟选择器。

有关使用方迁移速查表，请参阅 [组件 → Refs (React 19)](./components.md#refs-react-19) 和 [组件 → MUI v9 slot props](./components.md#mui-v9-slot-props)。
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

- [**区块（Blocks）**](./blocks.md) —— 复制一个 `<DashboardBlock>`，填充插槽，即可交付一个页面。
- [**布局（Layouts）**](./layouts.md) —— 自主掌控路由；使用 `<DashboardLayout>` 作为应用外壳。
- [**组件（Components）**](./components.md) —— 使用 `<Card>` / `<Table>` / `<Drawer>` 自由组装。
- [**主题（Theme）**](./theme.md) —— 调色板、排版、阴影、紧凑度与深色模式。
- [**表单（Forms）**](./forms.md) —— 基于 `<Field>` + `SchemaProvider` 的 Schema 感知表单。
- [**Hooks 目录**](./hooks-catalog.md) —— 全部 55 个 React Hook。
- [**地图（Maps）**](./maps.md) —— 自托管 MapLibre 地图、标记点、选点器及覆盖层。

## 子路径导出 {#subpath-exports}

公共子路径是带有对应 JavaScript 和 TypeScript 声明的显式包导出。例如，`./components/card`、`./components/table`、`./components/tabs`、`./components/chart` 和 `./components/map` 均可用。仅存在源码目录并不会自动生成公共导入路径；本包不提供通配符组件导出。

从根路径或 `./components` 进行具名导入会丢弃未使用的组件模块。导入 `Card` 不会保留编辑器、地图或图表引擎。当子路径能更清晰地划分路由的懒加载边界时，建议显式选用公共子路径。编辑器、地图、研究文档和表情选择器应当随使用它们的路由按需加载。

对于需要 CSS 的组件，请显式导入文档中列出的 `styles.css` 入口；这些样式保留副作用且不会被生产优化移除，而发布的 `.d.ts` 声明文件会剥离内部带有副作用的 CSS 导入，并保留 Zustand 的 Immer Store 类型增强。日历区域设置（locale）的注册保留在其所属组件中。CI 会基于真实的包归档文件构建使用方项目，同时验证未使用依赖的移除以及日历、地图和样式表依赖的保留情况。在工作区构建完成后运行 `pnpm check:packages`（或运行 `pnpm -F @omnitron-dev/prism run test:dist` 直接检查构建后的入口文件、静态导入与字节预算）。请单独测量最终应用的 chunk 体积：实际大小取决于所选组件、peer 依赖以及路由边界划分。


| 子路径 | 导出内容 |
| ------- | --------------- |
| `@omnitron-dev/prism` | 覆盖整个公共 API 的具名导出；未使用的模块会被丢弃 |
| `@omnitron-dev/prism/ui` | 精选 MUI v9 基础原语（118 个导出）、`PrismThemeProvider`、`useTheme`、`useMediaQuery`、`PrismIconProvider`、`selectPrismIcons`、`multilineChipSx`、`Scrollbar` 以及 `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`、`createPrismThemeWithLocale()`、调色板、排版、阴影、预设、颜色工具函数以及 `iconFocusRingProps` |
| `@omnitron-dev/prism/identity` | 共享的 Omnitron 品牌主题覆写（`omnitronTheme`）、设计令牌以及 `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`、`selectPrismIcons`、`ThemeModeIcon`、`ThemePickerIcon`、`CameraIcon`、`createPrismIcon`、`DuotoneIcon` 以及 45+ 个语义图标 |
| `@omnitron-dev/prism/core` | `<PrismProvider>`（接受 `muiLocale`）、`<ProviderStack>`、Provider 组合器（`composeProviders`、`createProviderStack`、`conditionalProvider`、`filterProviders`、`withProviderProps`）、ARIA 辅助工具（`SkipLink`、`srOnly`、`announceToScreenReader`、`useOverlayFocusReturn`） |
| `@omnitron-dev/prism/core/ltr` | 固定 LTR 的 `<PrismProvider>`、`<PrismThemeScript>`、`createPrismSsrThemeScope` 和 `usePrismContext`，无需打包 `stylis-plugin-rtl` |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`、`<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`、`<LayoutProvider>` |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`、`<DashboardBlock>`、`<DataGridBlock>`、`useDataGridBlockContext`、`EmptyConfig`、`DashboardBlockLabels` |
| `@omnitron-dev/prism/components` | 组件目录的具名导出（外加 `/components/*` 下的 38 个独立组件子路径——请参阅 [组件目录](./components.md#opt-in-component-imports)——以及针对 `content-renderer`、`knowledge-graph`、`map`、`research`、`research-editor` 的 5 个带副作用的 `styles.css` 子路径） |
| `@omnitron-dev/prism/components/field/upload` | `FieldUpload`、`FieldUploadBox`、`FieldUploadAvatar`，不包含日期/时间选择器或编辑器包 |
| `@omnitron-dev/prism/components/image` | `Image`、`ImageAction`、`ImageWithDefault` |
| `@omnitron-dev/prism/components/card` | `Card`、`CardSection`、`StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`、`useTable`、`CursorPagination`、`ComparisonScale`、`TableViewport` |
| `@omnitron-dev/prism/components/map` | MapLibre 地图（挂载时配合 PMTiles 懒加载）、标记点、图层（`MapSource`、`MapLayer`、`MapPopup`、`useMap`）以及地点搜索 |
| `@omnitron-dev/prism/components/editor` | 带语法高亮代码块支持的 `<Editor>`，作为独立 chunk 拆包 |
| `@omnitron-dev/prism/components/editor/plain` | 纯文本可编辑代码块的 `<Editor>` —— 省略 lowlight 语法定义与语言选择器 |
| `@omnitron-dev/prism/components/tiptap-renderer` | 只读 `<TipTapRenderer>` 和 `registerTipTapNode`，不含编辑器依赖 |
| `@omnitron-dev/prism/components/markdown-view` | 经过安全消毒处理的 `<MarkdownView>` Markdown + HTML 渲染器，不含语法高亮定义 |
| `@omnitron-dev/prism/components/emoji` | `<Emoji>` 字形渲染器，不含表情选择器搜索目录 |
| `@omnitron-dev/prism/components/emoji-picker` | 单独的 `<EmojiPicker>` —— 数据集 gzip 后约 80 kB |
| `@omnitron-dev/prism/components/admin-filters/admin-data-table` | `<AdminDataTable>`，不含完整的筛选工具栏或图标集合导出 |
| `@omnitron-dev/prism/components/admin-filters/status-chip` | `<StatusChip>` 独立状态标签 |
| `@omnitron-dev/prism/update-monitor` | 服务端通用的 `createUpdateMonitor`（无 `"use client"`，无 React 或 MUI 依赖） |
| `@omnitron-dev/prism/utils/format-crypto` | 服务端通用的小数与代币金额格式化工具（`formatCoinAmount`、`formatDecimalString`、`toScaledInteger`、`fromScaledInteger` 等） |
| `@omnitron-dev/prism/forms` | Schema 感知表单辅助工具（`schemaUtils`、`testSchema`） |
| `@omnitron-dev/prism/hooks` | 全部 55 个 React Hook |
| `@omnitron-dev/prism/state` | 基于 Zustand 的 Store 工厂（`createPrismStore`、`createPersistedStore`、`createSelectors`） |
| `@omnitron-dev/prism/accessibility` | 视觉模拟 Provider 及控制组件 |
| `@omnitron-dev/prism/netron` | 统一的 Netron RPC、有界读取类型（`QueryCapacityError`、`QueryLimits`）、`useNetronSensitiveQuery` / `SensitiveQueryOptions`、鉴权守卫、连接状态 UI（`ConnectionAware`、`RequireConnection`、`BackendStatus`、`Show`、`Hide`、`AuthGuard`、`RoleGuard`、`PermissionGuard`）、令牌传输层及 Hooks |
| `@omnitron-dev/prism/http` | 服务端通用的 HTTP 请求器辅助工具（`createHttpClient`、`HttpClient`） |
| `@omnitron-dev/prism/cli` | CLI 辅助工具（供 `prism` 可执行命令使用） |

Tree-shaking 适用于所有子路径——请按打包器需要导入最小范围。

## 最小化配置 {#minimum-wiring}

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

`<PrismProvider>` 会自行构建主题——你无需调用 `createPrismTheme()` 再将其传入，而且它也没有接收 `theme` 的 prop。它会读取设置 Store（已持久化，因此用户的个人选择在刷新后依然保留），对未设置的项回退到 `defaultSettings`，根据操作系统偏好解析 `mode: 'system'`，并用结果调用 `createPrismTheme()`。Omnitron 控制台正是通过该设置接口提供 `mode`、`preset` 和 `direction`。

`defaultSettings` 接受 `mode`、`preset`、`direction`、`primaryColor`、`contrast`、`fontSize`、`fontFamily` 和 `navLayout`。若需进行 MUI 层级的逃生通道定制，请使用 `themeOverrides`，它会合并到生成的主题中；`config` 则承载非主题相关的配置。导出 `createPrismTheme()` 是为了在 Provider 之外构建主题（例如独立的 MUI 组件树、快照测试），而不是为了将其回传给 Provider。

除主题之外，该 Provider 还会配置 Emotion 的 `CacheProvider`、MUI 的 `ThemeProvider`、`PrismContext`、dayjs 的 `LocalizationProvider`（`dateAdapterLocale`、`dateLocaleText`）、视觉滤镜全局样式以及 `CssBaseline`。它**不会**挂载 `<SnackbarProvider>` 或 `<PrismIconProvider>`——调用 `useSnackbar()` 时请显式挂载 `<SnackbarProvider>`，需要覆盖语义图标族时请显式挂载 `<PrismIconProvider>`。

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

## 状态管理 — `createPrismStore` / `createPersistedStore` {#state-management--createprismstore--createpersistedstore}

Prism 内置了基于 Zustand 的 Store 工厂（默认集成 Immer + DevTools + 可选的 localStorage 持久化）。常规状态使用 `createPrismStore`，需要版本感知迁移的持久化状态使用 `createPersistedStore`：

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

当你递增 `version` 时，旧版本中的持久化状态会先经过 `migrate` 处理后再被采用。（另请参阅 `@omnitron-dev/prism/state` 中的版本化设置辅助工具。）

## 无障碍访问 {#accessibility}

`@omnitron-dev/prism/accessibility` 通过 `VisionModeProvider`、`useVisionMode`、`VISION_MODE_OPTIONS` 和 `getVisionModeStyles` 导出了视觉模拟功能。实际接口表面及应用级验证工作流请参阅 [无障碍访问](./accessibility.md)。

## Netron 集成 — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

为通过 Netron 与 Titan 后端通信的应用提供预配置的鉴权与 UI 绑定：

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

`@omnitron-dev/prism/netron` 入口还重新导出了连接状态与授权 UI 组件（`ConnectionAware`、`RequireConnection`、`BackendConnectionAware`、`RequireBackendConnection`、`MultiBackendConnectionAware`、`RequireAllBackends`、`RequireAnyBackend`、`BackendStatus`、`AuthProvider`、`AuthGuard`、`RoleGuard`、`PermissionGuard`、`GuestGuard`、`Show`、`Hide`）、客户端令牌传输器（`BearerClientTokenTransport`、`CookieClientTokenTransport`、`HybridClientTokenTransport`、`SessionTokenStorage`、`NoopTokenStorage`）、鉴权错误中间件（`createAuthErrorMiddleware`、`createSimpleAuthErrorMiddleware`、`isAuthError`、`errorStatus`、`createCsrfMiddleware`）、`useNetronSensitiveQuery`（及 `SensitiveQueryOptions`）以及所有 `@omnitron-dev/netron-react` Hooks——完整 Hook 参考请参阅 [netron/react](../netron/react.md)。

## CLI — `prism` 二进制文件 {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

该 CLI 使用随包附带的 `templates/` 目录中的模板，并结合 `registry.json` 中的 Schema 获取可用组件的元数据。

## 最佳实践 {#best-practices}

- **选择粒度最小的层。** 使用 [`<DashboardBlock>`](./blocks.md) 比用 12 个组件拼装更快，但会受限于其 prop API。当需要更高灵活性时，可退回到 [`<DashboardLayout>`](./layouts.md) 搭配基础组件。
- **每个应用只保留一个 `<PrismProvider>`。** 多个 Provider 会产生相互冲突的主题上下文，并导致重复的 `CssBaseline` 规则。
- **使用声明的入口点。** 请查阅 [API 索引](../../reference/api-index.mdx)；未发布任意的按组件子路径。
- **使用 Schema 驱动的表单。** [`<Field>` + `SchemaProvider`](./forms.md) 能够以零逐字段样板代码实现一致的用户体验。
- **使用 `<FormAlert>` 内联展示表单错误**；将 Toast 提示（`<Snackbar>`）留给后台瞬态事件。
- **对于任何需要持久化的状态，优先使用 `createPrismStore` / `createPersistedStore` 而非原生 Zustand** —— 版本化设置辅助函数会自动处理数据迁移。

### 进阶指南 {#further-guides}

- [状态与持久化](./state.md) — Store、水合（hydration）与迁移。
- [HTTP 客户端](./http.md) — REST 请求、请求取消与拦截器。
- [组件 CLI](./cli.md) — 复制并维护本地组件源码。
- [API 索引](../../reference/api-index.mdx) — 所有声明的公共导出项。

## 另请参阅 {#see-also}

- [组件目录](./components.md) — 50 多个带属性说明与示例的组件
- [区块](./blocks.md) — `<AuthBlock>`、`<DashboardBlock>`、`<DataGridBlock>`
- [布局](./layouts.md) — 三种应用外壳布局
- [主题](./theme.md) — 调色板、字体排版与暗色模式
- [表单](./forms.md) — Schema 感知的表单模式
- [Hooks 目录](./hooks-catalog.md) — React Hooks
- [netron-browser](../netron/browser.md) — RPC 客户端
- [netron-react](../netron/react.md) — 用于 RPC 的 React Hooks
- [前端概览](../overview.md) — 三包协同架构全景
