---
sidebar_position: 1
id: "zh/frontend/prism/index"
slug: "/zh/docs/frontend/prism"
title: "概述"
description: "面向生产级 React 前端的设计系统 —— MUI v9 + Prism。"
locale: "zh"
canonicalId: "frontend/prism/index"
canonicalSha256: "86229af82884b8ea"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> 是面向生产级 React 前端的设计系统，提供预先组合、支持主题感知的组件及完整 UI 区块——基于 **MUI v9** + **React 19** 构建，集成 **react-hook-form + zod**，开箱即可适配 **Vite / Next / Remix**。

```bash
pnpm add @omnitron-dev/prism
```

在 React Server Components 中，请将 Provider 和交互式 Prism 组件放置在客户端边界处。已发布的 UI 入口点均声明了 `"use client"`。不含 `"use client"`（且无 React 或 MUI 运行时依赖）的服务端中性入口点包括 `@omnitron-dev/prism/http`、`@omnitron-dev/prism/update-monitor` 以及 `@omnitron-dev/prism/utils/format-crypto`。

:::tip{title="React 19 + MUI v9 惯用法"}
Prism 采用了两个上游库的最新模式：

- **无 `forwardRef`** — React 19 直接通过 props 传递 `ref`，因此每个组件都将 `ref` 作为普通 prop 接收。
- **`slotProps` API** — v9 中用于替代旧版 `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` / `BackdropProps={...}` / `componentsProps={...}` 系列属性的接口。
- **统一的 `<Grid>` 与 `size={{ xs, sm, md }}`** — v1 中的 `<Grid item xs={...}>` 简写形式已移除。
- **分组控件的位置类名** — `ToggleButtonGroup` 和 `ButtonGroup` 会为子元素标记 `firstButton` / `middleButton` / `lastButton`；主题覆盖将针对这些类名，而不再使用已弃用的 `:not(:first-of-type)` 兄弟选择器。

使用方的迁移速查表请参见[组件 → Refs (React 19)](./components.md#refs-react-19)和[组件 → MUI v9 slot props](./components.md#mui-v9-slot-props)。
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

根据您的需求选择合适的层级：

- [**Blocks（区块）**](./blocks.md) — 复制 `<DashboardBlock>`，填充插槽，即可交付页面。
- [**Layouts（布局）**](./layouts.md) — 自行管理路由，使用 `<DashboardLayout>` 作为应用外壳。
- [**Components（组件）**](./components.md) — 使用 `<Card>` / `<Table>` / `<Drawer>` 进行拼装。
- [**Theme（主题）**](./theme.md) — 调色板、排版、阴影、密度与深色模式。
- [**Forms（表单）**](./forms.md) — 基于 `<Field>` + `SchemaProvider` 的 Schema 感知表单。
- [**Hooks 目录**](./hooks-catalog.md) — 全部 55 个 React Hook。
- [**Maps（地图）**](./maps.md) — 自托管 MapLibre 地图、标记点、选点器与覆盖层。

## 子路径导出 {#subpath-exports}

公共子路径是带有对应 JavaScript 与 TypeScript 声明的显式包导出。例如 `./components/card`、`./components/table`、`./components/tabs`、`./components/chart` 和 `./components/map` 均可用。仅存在源码目录本身并不会创建公共导入路径；本包不提供通配符组件导出。

从根路径或 `./components` 进行具名导入会剔除未使用的组件模块。导入 `Card` 不会保留编辑器、地图或图表引擎。当能使路由的懒加载边界更清晰时，请选择公共子路径。编辑器、地图、研究文档与表情选择器应随使用它们的路由按需加载。

对于需要 CSS 的组件，请显式导入文档中说明的 `styles.css` 入口；这些样式保留了副作用语义，能够在生产环境优化中保留下来，而发布的 `.d.ts` 声明会剥离内部副作用 CSS 导入，并保留 Zustand 的 Immer Store 类型增强。日历区域设置注册仍保留在其对应组件中。CI 会基于真实包归档构建使用方项目，并同时验证未使用依赖的剔除以及日历、地图与样式表依赖的保留情况。工作区构建完成后，请运行 `pnpm check:packages`（或运行 `pnpm -F @omnitron-dev/prism run test:dist` 以直接检查构建后的入口点、静态导入与字节预算）。请单独衡量最终应用产物分块：实际体积取决于所选组件、对等依赖以及路由边界。


| 子路径 | 导出内容 |
| ------- | --------------- |
| `@omnitron-dev/prism` | 跨公共 API 的具名导入；未使用的模块会被剔除 |
| `@omnitron-dev/prism/ui` | 精选 MUI v9 基础组件（118 个导出项，含可重置焦点的 `Select` 与 `TextField` 包装器）、`PrismThemeProvider`、`useTheme`、`useMediaQuery`、`PrismIconProvider`、`selectPrismIcons`、`multilineChipSx`、`Scrollbar` 以及 `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`、`createPrismThemeWithLocale()`、调色板、排版、阴影、预设、颜色工具函数与 `iconFocusRingProps` |
| `@omnitron-dev/prism/identity` | 共享的 Omnitron 品牌主题覆盖（`omnitronTheme`）、设计令牌以及 `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`、`selectPrismIcons`、`ThemeModeIcon`、`ThemePickerIcon`、`CameraIcon`、`createPrismIcon`、`DuotoneIcon` 及 45+ 语义图标 |
| `@omnitron-dev/prism/core` | `<PrismProvider>`（接受 `muiLocale`）、`<ProviderStack>`、Provider 组合器（`composeProviders`、`createProviderStack`、`conditionalProvider`、`filterProviders`、`withProviderProps`）、ARIA 辅助工具（`SkipLink`、`srOnly`、`announceToScreenReader`、`useOverlayFocusReturn`） |
| `@omnitron-dev/prism/core/ltr` | 固定 LTR 的 `<PrismProvider>`、`<PrismThemeScript>`、`createPrismSsrThemeScope` 与 `usePrismContext`，无需打包 `stylis-plugin-rtl` |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`、`<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`、`<LayoutProvider>` |
| `@omnitron-dev/prism/auth` | 与路由无关的路由守卫和权限辅助工具（`AuthGuard`、`GuestGuard`、`RoleBasedGuard`、`hasRole`、`hasPermission`、`createConditionalRender`） |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`、`<DashboardBlock>`、`<DataGridBlock>`、`useDataGridBlockContext`、`EmptyConfig`、`DashboardBlockLabels` |
| `@omnitron-dev/prism/components` | 来自组件目录的具名导入（外加 `/components/*` 下 38 个单组件子路径——参见[组件目录](./components.md#opt-in-component-imports)——以及针对 `content-renderer`、`knowledge-graph`、`map`、`research`、`research-editor` 的 5 个具副作用 `styles.css` 子路径） |
| `@omnitron-dev/prism/components/field/upload` | `FieldUpload`、`FieldUploadBox`、`FieldUploadAvatar`，不包含日期/时间选择器或编辑器打包体积 |
| `@omnitron-dev/prism/components/image` | `Image`、`ImageAction`、`ImageWithDefault` |
| `@omnitron-dev/prism/components/card` | `Card`、`CardSection`、`StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`、`useTable`、`CursorPagination`、`ComparisonScale`、`TableViewport` |
| `@omnitron-dev/prism/components/map` | MapLibre 地图（挂载时懒加载 PMTiles）、标记点、图层（`MapSource`、`MapLayer`、`MapPopup`、`useMap`）以及地点搜索 |
| `@omnitron-dev/prism/components/editor` | 带代码语法高亮块的 `<Editor>`，作为独立分块 |
| `@omnitron-dev/prism/components/editor/plain` | 纯文本可编辑代码块的 `<Editor>` — 省略了 lowlight 语法定义与语言选择器 |
| `@omnitron-dev/prism/components/tiptap-renderer` | 只读的 `<TipTapRenderer>` 与 `registerTipTapNode`，无编辑器依赖 |
| `@omnitron-dev/prism/components/markdown-view` | 经过安全净化的 `<MarkdownView>` Markdown + HTML 渲染器，不含语法高亮定义 |
| `@omnitron-dev/prism/components/emoji` | `<Emoji>` 字形渲染器，不含表情选择器搜索目录 |
| `@omnitron-dev/prism/components/emoji-picker` | 独立的 `<EmojiPicker>` — 数据集约为 ~80 kB（gzip 后） |
| `@omnitron-dev/prism/components/admin-filters/admin-data-table` | `<AdminDataTable>` 精简入口（`< 26 KB`，排除 `FilterToolbar`、`TextField`/`Select` 及图标配置文件校验） |
| `@omnitron-dev/prism/components/admin-filters/status-chip` | `<StatusChip>` 独立状态标签 |
| `@omnitron-dev/prism/update-monitor` | 服务端中性的 `createUpdateMonitor`（无 `"use client"`，无 React 或 MUI 依赖） |
| `@omnitron-dev/prism/utils/format-crypto` | 服务端中性的小数与代币金额格式化工具（`formatCoinAmount`、`formatDecimalString`、`toScaledInteger`、`fromScaledInteger` 等） |
| `@omnitron-dev/prism/forms` | Schema 感知表单辅助工具（`schemaUtils`、`testSchema`） |
| `@omnitron-dev/prism/hooks` | 全部 55 个 React Hook |
| `@omnitron-dev/prism/state` | 基于 Zustand 的 Store 工厂（`createPrismStore`、`createPersistedStore`、`createSelectors`） |
| `@omnitron-dev/prism/accessibility` | 视觉模拟 Provider 与控件 |
| `@omnitron-dev/prism/netron` | 统一的 Netron RPC、有界读取类型（`QueryCapacityError`、`QueryLimits`）、`useNetronSensitiveQuery` / `SensitiveQueryOptions`、认证守卫、连接状态 UI（`ConnectionAware`、`RequireConnection`、`BackendStatus`、`Show`、`Hide`、`AuthGuard`、`RoleGuard`、`PermissionGuard`）、令牌传输层及 Hook |
| `@omnitron-dev/prism/http` | 服务端中性 HTTP 请求器辅助工具（`createHttpClient`、`http`；以及 `HttpClient` 类型） |
| `@omnitron-dev/prism/cli` | CLI 辅助工具（由 `prism` 可执行文件使用） |

Tree-shaking 适用于所有子路径——请仅导入打包工具所需的最小作用域。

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

`<PrismProvider>` 会自行构建主题——您无需调用 `createPrismTheme()` 再将其传入，也不存在接收该对象的 `theme` prop。它会读取设置 Store（已持久化，因此用户的个人选择在刷新后仍会保留），对未设置项回退到 `defaultSettings`，根据操作系统偏好解析 `mode: 'system'`，并用最终结果调用 `createPrismTheme()`。Omnitron 控制台即通过该设置接口提供 `mode`、`preset` 和 `direction`。

`defaultSettings` 接受 `mode`、`preset`、`direction`、`primaryColor`、`contrast`、`fontSize`、`fontFamily` 和 `navLayout`。若需在 MUI 层级进行自定义覆盖，请使用 `themeOverrides`，它会合并到生成的主题中；`config` 用于承载非主题配置。导出 `createPrismTheme()` 是为了在 Provider 之外构建主题（例如独立的 MUI 组件树或快照测试），而非用于再传回 Provider。

除主题外，该 Provider 还会配置 Emotion 的 `CacheProvider`、MUI 的 `ThemeProvider`、`PrismContext`、dayjs 的 `LocalizationProvider`（`dateAdapterLocale`、`dateLocaleText`）、视觉滤镜全局样式以及 `CssBaseline`。它**不会**挂载 `<SnackbarProvider>` 或 `<PrismIconProvider>`——调用 `useSnackbar()` 时请显式挂载 `<SnackbarProvider>`，需要覆盖语义图标族时请显式挂载 `<PrismIconProvider>`。

对于更复杂的应用，可使用 `<ProviderStack>`（或来自 `@omnitron-dev/prism/core` 的 `composeProviders`、`createProviderStack`、`conditionalProvider`、`filterProviders`、`withProviderProps`）来清晰地编排多层 Provider：

```tsx
<ProviderStack
  providers={[
    [QueryClientProvider, { client: queryClient }],
    [AuthProvider,         { client: authClient }],
    [PrismProvider,        { defaultSettings: { mode: 'dark', preset: 'midnight' } }],
  ]}
>
  <RouterProvider router={router} />
</ProviderStack>
```

## 状态管理 — `createPrismStore` / `createPersistedStore` {#state-management--createprismstore--createpersistedstore}

Prism 提供了基于 Zustand 的 Store 工厂（内置 Immer + DevTools + 可选的 localStorage 持久化）。一般状态请使用 `createPrismStore`，需要版本感知迁移的持久化状态请使用 `createPersistedStore`：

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

当您递增 `version` 时，来自旧版本的持久化状态会在被采用前先经过 `migrate` 处理。（另请参阅 `@omnitron-dev/prism/state` 中的版本化设置辅助工具。）

## 无障碍支持 {#accessibility}

`@omnitron-dev/prism/accessibility` 通过 `VisionModeProvider`、`useVisionMode`、`VISION_MODE_OPTIONS` 和 `getVisionModeStyles` 导出视觉模拟功能。有关实际接口及应用级验证工作流，请参阅[无障碍支持](./accessibility.md)。

## Netron 集成 — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

为通过 Netron 与 Titan 后端通信的应用提供预配置的认证与 UI 绑定：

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

`@omnitron-dev/prism/netron` 入口点还重新导出了连接状态与授权 UI 组件（`ConnectionAware`、`RequireConnection`、`BackendConnectionAware`、`RequireBackendConnection`、`MultiBackendConnectionAware`、`RequireAllBackends`、`RequireAnyBackend`、`BackendStatus`、`AuthProvider`、`AuthGuard`、`RoleGuard`、`PermissionGuard`、`GuestGuard`、`Show`、`Hide`）、客户端令牌传输（`BearerClientTokenTransport`、`CookieClientTokenTransport`、`HybridClientTokenTransport`、`SessionTokenStorage`、`NoopTokenStorage`）、认证错误中间件（`createAuthErrorMiddleware`、`createSimpleAuthErrorMiddleware`、`isAuthError`、`errorStatus`、`createCsrfMiddleware`）以及 `useNetron*` React hooks（`useNetronQuery`、带 `SensitiveQueryOptions` 的 `useNetronSensitiveQuery`、`useNetronInfiniteQuery`、`useNetronMutation`、`useNetronSubscription`、`useNetronService`、`createNetronServiceHook` — 请直接从 `@omnitron-dev/netron-react` 或 `@omnitron-dev/netron-browser` 导入 `useQueries`、`LocalTokenStorage` 和 `MemoryTokenStorage`）。完整的 hook 参考请参阅 [netron/react](../netron/react.md)。

## CLI — `prism` 可执行文件 {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

该 CLI 使用来自 `templates/`（随包附带）的模板，并结合 `registry.json` 中的 schema 来获取可用的组件元数据。

## 最佳实践 {#best-practices}

- **选择最小的层级。** [`<DashboardBlock>`](./blocks.md) 比从 12 个组件拼装更快，但会受限于其 prop API。需要更高灵活性时，请降级使用 [`<DashboardLayout>`](./layouts.md) + 独立组件。
- **每个应用只使用一个 `<PrismProvider>`。** 多个 provider 会导致主题上下文冲突，并产生重复的 `CssBaseline` 规则。
- **使用声明的入口点。** 请查阅 [API 索引](../../reference/api-index.mdx)；未公开任意单组件的独立路径。
- **使用基于 schema 驱动的表单。** [`<Field>` + `SchemaProvider`](./forms.md) 无需为每个字段编写样板代码，即可提供一致的用户体验。
- **使用 `<FormAlert>` 内联展示表单错误**；将 Toast 提示（`<Snackbar>`）保留用于后台瞬态事件。
- **任何需要持久化的状态，优先使用 `createPrismStore` / `createPersistedStore` 而非原生 Zustand** —— 版本化设置辅助函数会自动处理状态迁移。

### 进阶指南 {#further-guides}

- [状态与持久化](./state.md) — Store、水合（hydration）与迁移。
- [HTTP 客户端](./http.md) — REST 请求、请求取消与拦截器。
- [组件 CLI](./cli.md) — 复制并维护本地组件源码。
- [API 索引](../../reference/api-index.mdx) — 所有声明的公共导出项。

## 另请参阅 {#see-also}

- [组件目录](./components.md) — 50 多个带 props 和示例的小部件
- [区块（Blocks）](./blocks.md) — `<AuthBlock>`、`<DashboardBlock>`、`<DataGridBlock>`
- [布局](./layouts.md) — 三种应用外壳（app shell）
- [主题](./theme.md) — 调色板、排版与深色模式
- [表单](./forms.md) — 感知 schema 的表单模式
- [Hooks 目录](./hooks-catalog.md) — React hooks
- [netron-browser](../netron/browser.md) — RPC 客户端
- [netron-react](../netron/react.md) — 用于 RPC 的 React hooks
- [前端概览](../overview.md) — 三包协作全景
