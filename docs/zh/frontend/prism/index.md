---
sidebar_position: 1
id: "zh/frontend/prism/index"
slug: "/zh/docs/frontend/prism"
title: "概览"
description: "面向生产级 React 前端的组件设计系统 —— MUI v9 + Prism。"
locale: "zh"
canonicalId: "frontend/prism/index"
canonicalSha256: "beaba08a677f4527"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> 是我们的设计系统，提供预先组合、支持主题感知的组件以及完整 UI 区块，用于构建生产级 React 前端应用——基于 **MUI v9** + **React 19** 构建，集成 **react-hook-form + zod**，开箱支持 **Vite / Next / Remix**。

```bash
pnpm add @omnitron-dev/prism
```

对于 React Server Components，请将 Provider 和交互式 Prism 组件置于客户端边界内。已发布的 UI 入口均声明了 `"use client"`。不含 `"use client"`（且无 React 或 MUI 运行时依赖）的服务端中立入口包括 `@omnitron-dev/prism/http`、`@omnitron-dev/prism/update-monitor` 以及 `@omnitron-dev/prism/utils/format-crypto`。

:::tip{title="React 19 + MUI v9 惯用模式"}
Prism 采用了两个上游库最新的编码模式：

- **无需 `forwardRef`** —— React 19 直接通过 props 传递 `ref`，因此每个组件都将 `ref` 作为普通 prop 接收。
- **`slotProps` API** —— v9 中用于替代旧版 `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` / `BackdropProps={...}` / `componentsProps={...}` 系列属性的方案。
- **使用 `size={{ xs, sm, md }}` 的统一 `<Grid>`** —— v1 中的 `<Grid item xs={...}>` 简写已被移除。
- **分组控件的位置类名** —— `ToggleButtonGroup` 和 `ButtonGroup` 会为子元素添加 `firstButton` / `middleButton` / `lastButton` 标记；主题覆盖样式直接针对这些类名，而非已弃用的 `:not(:first-of-type)` 兄弟选择器。

有关调用方的迁移速查表，请参阅[组件 → Refs (React 19)](./components.md#refs-react-19)和[组件 → MUI v9 slot props](./components.md#mui-v9-slot-props)。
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

根据你的实际需求选择对应的抽象层级：

- [**区块（Blocks）**](./blocks.md) —— 复制一个 `<DashboardBlock>`，填充插槽，即可快速交付页面。
- [**布局（Layouts）**](./layouts.md) —— 自行掌控路由逻辑，使用 `<DashboardLayout>` 作为应用外壳。
- [**组件（Components）**](./components.md) —— 基于 `<Card>` / `<Table>` / `<Drawer>` 自由组装界面。
- [**主题（Theme）**](./theme.md) —— 配置调色板、排版、阴影、紧凑度与暗黑模式。
- [**表单（Forms）**](./forms.md) —— 借助 `<Field>` + `SchemaProvider` 构建可感知 Schema 的表单。
- [**Hooks 目录**](./hooks-catalog.md) —— 涵盖全部 55 个 React Hooks。
- [**地图（Maps）**](./maps.md) —— 自托管 MapLibre 地图、标记点、选点器与覆盖图层。

## 子路径导出 {#subpath-exports}

公开子路径是带有对应 JavaScript 和 TypeScript 声明文件的显式包导出。例如，可以使用 `./components/card`、`./components/table`、`./components/tabs`、`./components/chart` 和 `./components/map`。仅存在源码目录本身并不会自动生成公开导入路径；本包不提供通配符组件导出。

从根路径或 `./components` 进行具名导入会自动丢弃未使用的组件模块。导入 `Card` 不会把编辑器、地图或图表引擎打包进来。当需要更清晰地划分路由的懒加载边界时，建议选择显式的公开子路径。编辑器、地图、研究文档和表情选择器等重型组件应随使用它们的路由按需加载。

对于需要 CSS 的组件，请显式导入文档中列出的 `styles.css` 入口；这些样式保留副作用，不会在生产构建优化中被移除，而发布的 `.d.ts` 类型声明则会剔除内部的副作用 CSS 导入，并保留 Zustand 的 Immer store 类型扩展。日历语言环境注册随对应组件一并提供。CI 会基于真实的包归档构建消费端工程，以验证未使用依赖的剔除以及日历、地图和样式表依赖的保留。请在工作区构建完成后运行 `pnpm check:packages`（或运行 `pnpm -F @omnitron-dev/prism run test:dist`，直接检查构建后的入口点、静态导入和字节预算）。最终应用的产物分块大小请单独测量：具体体积取决于所选组件、peer 依赖以及路由边界划分。


| 子路径 | 导出内容 |
| ------- | --------------- |
| `@omnitron-dev/prism` | 覆盖全部公开 API 的具名导入；未使用的模块会被自动丢弃 |
| `@omnitron-dev/prism/ui` | 精选 MUI v9 基础组件（118 项导出）、`PrismThemeProvider`、`useTheme`、`useMediaQuery`、`PrismIconProvider`、`selectPrismIcons`、`multilineChipSx`、`Scrollbar` 以及 `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`、`createPrismThemeWithLocale()`、调色板、排版、阴影、预设、颜色工具函数以及 `iconFocusRingProps` |
| `@omnitron-dev/prism/identity` | 共享的 Omnitron 品牌主题覆盖配置（`omnitronTheme`）、设计令牌以及 `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`、`selectPrismIcons`、`ThemeModeIcon`、`ThemePickerIcon`、`CameraIcon`、`createPrismIcon`、`DuotoneIcon` 以及 45 个以上语义化图标 |
| `@omnitron-dev/prism/core` | `<PrismProvider>`（支持 `muiLocale`）、`<ProviderStack>`、Provider 组合工具（`composeProviders`、`createProviderStack`、`conditionalProvider`、`filterProviders`、`withProviderProps`）以及 ARIA 辅助工具（`SkipLink`、`srOnly`、`announceToScreenReader`、`useOverlayFocusReturn`） |
| `@omnitron-dev/prism/core/ltr` | 固定 LTR 方向的 `<PrismProvider>`、`<PrismThemeScript>`、`createPrismSsrThemeScope` 和 `usePrismContext`，不打包 `stylis-plugin-rtl` |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`、`<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`、`<LayoutProvider>` |
| `@omnitron-dev/prism/auth` | 独立身份认证视图（`AuthView`、`LoginView`、`RegisterView`、`ForgotPasswordView`、`ResetPasswordView`） |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`、`<DashboardBlock>`、`<DataGridBlock>`、`useDataGridBlockContext`、`EmptyConfig`、`DashboardBlockLabels` |
| `@omnitron-dev/prism/components` | 组件目录的具名导入（以及 `/components/*` 下 38 个按组件划分的子路径——参见[组件目录](./components.md#opt-in-component-imports)——还有分别用于 `content-renderer`、`knowledge-graph`、`map`、`research`、`research-editor` 的 5 个带副作用 `styles.css` 子路径） |
| `@omnitron-dev/prism/components/field/upload` | `FieldUpload`、`FieldUploadBox`、`FieldUploadAvatar`，不包含日期/时间选择器或编辑器代码包 |
| `@omnitron-dev/prism/components/image` | `Image`、`ImageAction`、`ImageWithDefault` |
| `@omnitron-dev/prism/components/card` | `Card`、`CardSection`、`StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`、`useTable`、`CursorPagination`、`ComparisonScale`、`TableViewport` |
| `@omnitron-dev/prism/components/map` | MapLibre 地图（挂载时懒加载 PMTiles）、标记点、图层（`MapSource`、`MapLayer`、`MapPopup`、`useMap`）以及地点搜索 |
| `@omnitron-dev/prism/components/editor` | 带代码语法高亮块的 `<Editor>`，作为独立分块输出 |
| `@omnitron-dev/prism/components/editor/plain` | 使用纯文本可编辑代码块的 `<Editor>` —— 省略 lowlight 语法解析器和语言选择器 |
| `@omnitron-dev/prism/components/tiptap-renderer` | 只读 `<TipTapRenderer>` 和 `registerTipTapNode`，不含编辑器依赖 |
| `@omnitron-dev/prism/components/markdown-view` | 经过安全净化的 `<MarkdownView>` Markdown + HTML 渲染器，不含语法高亮解析器 |
| `@omnitron-dev/prism/components/emoji` | `<Emoji>` 字形渲染器，不含表情选择器搜索目录 |
| `@omnitron-dev/prism/components/emoji-picker` | 单独导出的 `<EmojiPicker>` —— 数据集经 gzip 压缩后约 80 kB |
| `@omnitron-dev/prism/components/admin-filters/admin-data-table` | `<AdminDataTable>`，不含完整筛选工具栏或图标桶文件 |
| `@omnitron-dev/prism/components/admin-filters/status-chip` | `<StatusChip>` 独立状态标签 |
| `@omnitron-dev/prism/update-monitor` | 服务端中立的 `createUpdateMonitor`（无 `"use client"`，不依赖 React 或 MUI） |
| `@omnitron-dev/prism/utils/format-crypto` | 服务端中立的小数与代币金额格式化工具（`formatCoinAmount`、`formatDecimalString`、`toScaledInteger`、`fromScaledInteger` 等） |
| `@omnitron-dev/prism/forms` | 感知 Schema 的表单辅助工具（`schemaUtils`、`testSchema`） |
| `@omnitron-dev/prism/hooks` | 全部 55 个 React Hooks |
| `@omnitron-dev/prism/state` | 基于 Zustand 的 store 工厂函数（`createPrismStore`、`createPersistedStore`、`createSelectors`） |
| `@omnitron-dev/prism/accessibility` | 视觉模拟 Provider 与控制组件 |
| `@omnitron-dev/prism/netron` | 统一的 Netron RPC、有界读取类型（`QueryCapacityError`、`QueryLimits`）、`useNetronSensitiveQuery` / `SensitiveQueryOptions`、鉴权守卫、连接状态 UI（`ConnectionAware`、`RequireConnection`、`BackendStatus`、`Show`、`Hide`、`AuthGuard`、`RoleGuard`、`PermissionGuard`）、令牌传输层及 Hooks |
| `@omnitron-dev/prism/http` | 服务端中立的 HTTP 请求辅助工具（`createHttpClient`、`http`；以及 `HttpClient` 类型） |
| `@omnitron-dev/prism/cli` | CLI 辅助工具（供 `prism` 可执行命令使用） |

Tree-shaking 适用于每一个子路径 —— 请根据打包器需求导入最小粒度的范围。

## 最小接入 {#minimum-wiring}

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

`<PrismProvider>` 会自行构建主题 —— 你不需要手动调用 `createPrismTheme()` 再传给它，它也没有提供用于接收外部主题的 `theme` prop。它会读取设置 store（已持久化，因此用户的个性化选择在刷新后依然保留），对于未设置的项回退至 `defaultSettings`，将 `mode: 'system'` 解析为操作系统当前偏好，并以最终结果调用 `createPrismTheme()`。Omnitron 控制台正是通过这一设置接口提供 `mode`、`preset` 和 `direction`。

`defaultSettings` 接受 `mode`、`preset`、`direction`、`primaryColor`、`contrast`、`fontSize`、`fontFamily` 和 `navLayout`。若需进行 MUI 层级的底层定制，请使用 `themeOverrides`，它会合并到生成的主题中；`config` 则承载非主题相关的配置项。导出 `createPrismTheme()` 是为了在 Provider 之外构建主题（如独立的 MUI 组件树或快照测试），而不是用于将其回传给 Provider。

除主题之外，该 Provider 还会配置 Emotion 的 `CacheProvider`、MUI 的 `ThemeProvider`、`PrismContext`、dayjs 的 `LocalizationProvider`（`dateAdapterLocale`、`dateLocaleText`）、视觉滤镜全局样式以及 `CssBaseline`。它**不会**自动挂载 `<SnackbarProvider>` 或 `<PrismIconProvider>` —— 调用 `useSnackbar()` 时请显式挂载 `<SnackbarProvider>`，需要覆盖语义化图标系列时请显式挂载 `<PrismIconProvider>`。

对于更复杂的应用，可以使用 `@omnitron-dev/prism/core` 提供的 `<ProviderStack>`（或 `composeProviders`、`createProviderStack`、`conditionalProvider`、`filterProviders`、`withProviderProps`）来清晰地分层组织多个 Provider：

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

Prism 内置了基于 Zustand 的 store 工厂函数（开箱集成 Immer + DevTools + 可选的 localStorage 持久化）。一般状态请使用 `createPrismStore`，需要支持版本感知迁移的持久化状态请使用 `createPersistedStore`：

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

对于需要迁移逻辑的持久化偏好设置，可通过 persist 选项传入 `version` 及 `migrate` 回调：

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

当你递增 `version` 时，旧版本持久化下来的状态会先经过 `migrate` 处理后再被采纳。（另请参见 `@omnitron-dev/prism/state` 中的版本化设置辅助工具。）

## 无障碍访问 {#accessibility}

`@omnitron-dev/prism/accessibility` 通过 `VisionModeProvider`、`useVisionMode`、`VISION_MODE_OPTIONS` 和 `getVisionModeStyles` 导出视觉模拟功能。有关实际公开接口及应用级验证工作流，请参阅[无障碍访问](./accessibility.md)。

## Netron 集成 — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

为通过 Netron 与 Titan 后端通信的应用提供预先接线的鉴权与 UI 绑定：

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

`@omnitron-dev/prism/netron` 入口还重新导出了连接状态与授权 UI 组件（`ConnectionAware`、`RequireConnection`、`BackendConnectionAware`、`RequireBackendConnection`、`MultiBackendConnectionAware`、`RequireAllBackends`、`RequireAnyBackend`、`BackendStatus`、`AuthProvider`、`AuthGuard`、`RoleGuard`、`PermissionGuard`、`GuestGuard`、`Show`、`Hide`）、客户端令牌传输器（`BearerClientTokenTransport`、`CookieClientTokenTransport`、`HybridClientTokenTransport`、`SessionTokenStorage`、`NoopTokenStorage`）、鉴权错误中间件（`createAuthErrorMiddleware`、`createSimpleAuthErrorMiddleware`、`isAuthError`、`errorStatus`、`createCsrfMiddleware`），以及 `useNetron*` React Hook（`useNetronQuery`、带 `SensitiveQueryOptions` 的 `useNetronSensitiveQuery`、`useNetronInfiniteQuery`、`useNetronMutation`、`useNetronSubscription`、`useNetronService`、`createNetronServiceHook`——请直接从 `@omnitron-dev/netron-react` 或 `@omnitron-dev/netron-browser` 导入 `useQueries`、`LocalTokenStorage` 和 `MemoryTokenStorage`）。完整 Hook 参考请参阅 [netron/react](../netron/react.md)。

## CLI — `prism` 可执行文件 {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

该 CLI 使用 `templates/`（随包附带）中的模板，以及 `registry.json` 中用于描述可用组件元数据的 Schema。

## 最佳实践 {#best-practices}

- **选择粒度最小的层。** 使用 [`<DashboardBlock>`](./blocks.md) 比用 12 个组件拼装更快，但会受限于其 prop API。需要灵活性时，请降级使用 [`<DashboardLayout>`](./layouts.md) 搭配基础组件。
- **每个应用仅使用一个 `<PrismProvider>`。** 多个 Provider 会导致主题上下文冲突，并产生重复的 `CssBaseline` 规则。
- **使用已声明的入口点。** 请查阅 [API 索引](../../reference/api-index.mdx)；包内未发布任意的单组件路径。
- **使用 Schema 驱动的表单。** [`<Field>` + `SchemaProvider`](./forms.md) 可提供一致的用户体验，且无需编写逐字段的样板代码。
- **使用 `<FormAlert>` 内联展示表单错误**；将轻提示（`<Snackbar>`）保留用于后台瞬态事件。
- **任何需要持久化的状态优先使用 `createPrismStore` / `createPersistedStore`，而非原生 Zustand**——版本化设置辅助函数会自动处理迁移。

### 进阶指南 {#further-guides}

- [状态与持久化](./state.md) — Store、水合与迁移。
- [HTTP 客户端](./http.md) — REST 请求、取消与拦截器。
- [组件 CLI](./cli.md) — 复制并维护本地组件源码。
- [API 索引](../../reference/api-index.mdx) — 所有已声明的公共导出。

## 另请参阅 {#see-also}

- [组件目录](./components.md) — 50+ 个带属性与示例的组件
- [区块](./blocks.md) — `<AuthBlock>`、`<DashboardBlock>`、`<DataGridBlock>`
- [布局](./layouts.md) — 三种应用外壳
- [主题](./theme.md) — 调色板、排版与深色模式
- [表单](./forms.md) — 支持 Schema 的表单模式
- [Hook 目录](./hooks-catalog.md) — React Hook
- [netron-browser](../netron/browser.md) — RPC 客户端
- [netron-react](../netron/react.md) — 面向 RPC 的 React Hook
- [前端概览](../overview.md) — 三大核心包全景
