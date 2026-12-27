---
sidebar_position: 7
id: "zh/frontend/prism/theme"
slug: "/zh/docs/frontend/prism/theme"
title: "主题"
description: "调色板、排版、阴影、深色模式与预设。"
locale: "zh"
canonicalId: "frontend/prism/theme"
canonicalSha256: "fe387c90a8acd33d"
---

# 主题 {#theme}

Prism 的主题基于 MUI v9 主题并进行了扩展（包括自定义阴影、密度令牌、品牌预设以及运行时主色覆盖）。其工厂函数为 `createPrismTheme`——它通过一组精简的高层选项构建出完整的 MUI 主题。

```tsx
import { createPrismTheme } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({
  preset:       'luxury',   // brand palette (see Presets below)
  mode:         'dark',     // 'light' | 'dark' | 'system'
  primaryColor: '#7c4dff',  // runtime primary override (hex)
  borderRadius: 8,          // base radius in px (not `shape`)
  density:      'standard', // 'compact' | 'standard' | 'comfortable'
});
```

> 大多数应用从不直接调用 `createPrismTheme`——`<PrismProvider>` 会自动根据设置存储为你构建主题。仅当需要在 React 之外（如 SSR、Storybook 或测试）使用主题时，才需要调用该工厂函数。

## 调色板 {#palette}

`createPrismTheme` 不接受原始的 MUI `palette` 对象。相反，你需要选择一个 `preset` 并（可选地）指定一个 `primaryColor`，Prism 会为你构建完整的调色板——包括浅色/深色配色方案以及通道变体。生成的 `theme.palette` 是一个标准的 MUI 调色板：

```typescript
theme.palette = {
  mode: 'light' | 'dark',
  primary:   { main, light, dark, contrastText },
  secondary: { main, light, dark, contrastText },
  error / warning / info / success: { main, light, dark, contrastText },
  text:       { primary, secondary, disabled },
  background: { default, paper, neutral },   // 'neutral' for subtle section bg
  action:     { active, hover, selected, disabled, disabledBackground, focus },
  divider,
}
```

要设置品牌颜色，请传入 `primaryColor: '#7c4dff'`——Prism 会自动派生浅色/深色色阶及对比度文本颜色。如需更深度的定制，可通过 `overrides` 选项传入原始 MUI 选项（`createPrismTheme({ overrides: { palette: { … } } })`）。

### 语义颜色令牌 {#semantic-colour-tokens}

请避免在应用代码中使用十六进制颜色值——应使用主题令牌：

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

这样可以确保深色模式自动生效，并让你无需修改组件代码即可更换主题外观。

### 可读状态表面 {#readable-status-surfaces}

标准提示框（alert）、柔和提示框（soft alert）、柔和标签（soft chip）和柔和徽标（soft label）共用同一套对比度策略。Prism 会将语义色调与其叠加在 `background.paper` 上的半透明填充色进行比较，在可用时选择对比度至少为 4.5:1 的色调。它会保留颜色令牌并同时生成两套配色方案规则，因此自定义 CSS 变量前缀与实时浅色/深色切换仍可正常工作。这也涵盖在 `PrismProvider` 或 `createPrismTheme` 下直接使用的 MUI `Alert` 和 `Chip`。

自定义调色板既可以使用普通的 MUI 色调角色，也可以使用 Prism 的反转深色色阶。当提供的所有色调都不可读，或某种颜色只能由浏览器解析时，Prism 会使用 `text.primary`。反转标签会使用主题的白色表面和灰色文本作为回退方案。由浏览器解析的颜色、自定义父级背景以及应用层的 `sx` 覆盖仍需在最终界面中进行对比度检查；该计算假设半透明填充下方为不透明的 `background.paper`。

提示框的 `color` 会覆盖其外观样式；`severity` 仍用于决定其语义和图标。例如，`<Alert severity="warning" color="error">` 会使用错误调色板并搭配警告图标。除了颜色之外，还应使用文本来清晰说明状态。

## 排版 {#typography}

```typescript
typography: {
  fontFamily:     '"Inter", "Roboto", sans-serif',
  fontSize:       14,            // base px
  htmlFontSize:   16,            // for rem conversion
  fontWeightLight:     300,
  fontWeightRegular:   400,
  fontWeightMedium:    500,
  fontWeightBold:      700,

  h1: { fontSize: '2.5rem', fontWeight: 700, lineHeight: 1.2 },
  h2: { fontSize: '2rem',   fontWeight: 700, lineHeight: 1.25 },
  // … h3, h4, h5, h6
  subtitle1: { fontSize: '1rem',     fontWeight: 600, lineHeight: 1.5 },
  subtitle2: { fontSize: '0.875rem', fontWeight: 600, lineHeight: 1.5 },
  body1:     { fontSize: '1rem',     fontWeight: 400, lineHeight: 1.5 },
  body2:     { fontSize: '0.875rem', fontWeight: 400, lineHeight: 1.5 },
  caption:   { fontSize: '0.75rem',  fontWeight: 400, lineHeight: 1.4 },
  overline:  { fontSize: '0.625rem', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase' },
  button:    { fontWeight: 600, textTransform: 'none' },     // Prism default: no SHOUTY buttons
}
```

通过 `<Typography>` 或 `sx` 应用：

```tsx
<Typography variant="h3">Section title</Typography>
<Box sx={{ typography: 'body2', color: 'text.secondary' }}>Small print</Box>
```

## 间距 {#spacing}

`spacing: 8` 表示 `theme.spacing(N) === 8 × N` 像素。`sx` 简写属性会将数值按间距单位进行解析：

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

约定：请使用间距单位（`p: 2`）而非像素值（`p: '16px'`）——这样可以保持整体视觉节奏的一致性与可调性。

## 形状与阴影 {#shape--shadows}

通过 `borderRadius` 选项（以 px 为单位的数值）设置基础圆角半径——`createPrismTheme({ borderRadius: 8 })`。它会在生成的 MUI 主题上体现为 `theme.shape.borderRadius`。阴影会为你自动生成：

```typescript
shadows: [
  'none',
  '0 1px 2px rgba(0,0,0,0.05)',
  '0 1px 3px rgba(0,0,0,0.07), 0 1px 2px rgba(0,0,0,0.06)',
  // … 24 steps
]

customShadows: {
  z1:   '...',     // softer cards
  z4:   '...',     // floating panels
  z8:   '...',     // modals
  z16:  '...',     // popovers
  primary:   '...', // primary-tinted shadow
  secondary: '...',
  error: '...',
  warning: '...',
  info: '...',
  success: '...',
}
```

使用 `<Paper elevation={N}>` 应用 `shadows`；通过 `sx` 中的 `boxShadow: 'customShadows.z4'` 应用自定义阴影变体。

## 深色模式 {#dark-mode}

Prism 会同时编译两套 MUI 配色方案。组件使用 CSS 变量表示颜色，并使用 `theme.applyStyles('dark', styles)` 编写特定于配色方案的样式规则；不应通过 `theme.palette.mode` 来选择渲染样式。

`PrismProvider` 支持三种显式的模式所有权模型：

| 所有者 | Provider 配置 | 更新偏好设置 |
| --- | --- | --- |
| 应用设置 | 不传入模式属性 | `usePrismContext().setMode()` 或设置存储 |
| 父组件 | `mode` 和 `onModeChange` | 由父组件更新受控属性 |
| 网站偏好 | `modeStorageKey` 与可选的 `defaultMode` | `usePrismContext().setMode()`；原生 MUI 会持久化并同步该设置 |

请勿将 `mode` 与 `modeStorageKey` 组合使用。受控选择永远不会写入全局 Prism 设置存储。偏好设置可以是 `light`、`dark` 或 `system`；`theme.palette.mode` 则是解析后的调色板模式。`toggleMode()` 会切换到当前解析结果的相反调色板，而 `setMode('system')` 会恢复跟随操作系统设置。

```tsx
import { PrismProvider, usePrismContext } from '@omnitron-dev/prism/core';
import { IconButton } from '@omnitron-dev/prism/ui';
import { ThemeModeIcon } from '@omnitron-dev/prism/icons';

function ModeToggle() {
  const { settings, toggleMode } = usePrismContext();
  return (
    <IconButton aria-label="Switch colour theme" onClick={toggleMode}>
      <ThemeModeIcon mode={settings.mode} />
    </IconButton>
  );
}

export function App() {
  return <PrismProvider><ModeToggle /></PrismProvider>;
}
```

### 保存前预览更改 {#preview-before-saving}

`PrismProvider` 接受一个 `appearance` 属性，适用于用户在点击**保存（Save）**前希望预览颜色、对比度、预设或字号更改的表单场景。请将草稿状态保留在表单中，仅传入正在预览的字段；当预览浅色或深色模式时，请单独传入 `mode`。点击**取消（Cancel）**会清除草稿并恢复已保存的外观。重新加载页面同样会丢弃草稿。

如需保存远程偏好设置，请等待服务器接受草稿后，再使用 `useSettingsStore.getState().updateSettings(values)` 应用已确认的值。若保存失败，请保留草稿以便重试。[Provider 实现](https://github.com/omnitron-dev/omni/blob/v0.4.41/packages/prism/src/core/provider.tsx)

### 防止主题闪烁（SSR） {#flash-of-wrong-theme-prevention-ssr}

在服务端布局和客户端组件树中使用相同的 `PrismProvider` 配置（`modeStorageKey` 和 `defaultMode`），并在可见内容之前渲染 `PrismThemeScript`。它使用 MUI 的 `InitColorSchemeScript` 以及 Provider 实际使用的选择器；请勿额外添加独立的站点引导脚本、存储监听器或 CSS 调色板。

```tsx
import { PrismProvider, PrismThemeScript } from '@omnitron-dev/prism/core';
import type { ReactNode } from 'react';

export function SiteTheme({ children }: { children: ReactNode }) {
  return (
    <PrismProvider modeStorageKey="site-theme" defaultMode="system">
      <PrismThemeScript modeStorageKey="site-theme" defaultMode="system" />
      {children}
    </PrismProvider>
  );
}
```

两套调色板均已包含在静态 HTML 中。精简的初始化脚本会在 React 加载前选择已保存的偏好设置。显式的 `system` 默认值还会生成一段 CSS 媒体查询回退规则，以照顾禁用 JavaScript 或无法访问存储的访问者。显式的浅色/深色偏好以及强制模式具有更高优先级。该脚本接受 CSP `nonce`；在 Provider 外部渲染时，请传入匹配的 `attribute`。

在像 Lumen 这样的收集式渲染器中，Prism 还会为标准的类选择器或数据属性选择器提供一条低优先级的画布规则。配合字面量调色板背景，浏览器可以在外部 CSS 到达之前绘制出已保存的模式。以 CSS 变量形式表示的背景仍需等待其变量定义加载。请在脚本策略和样式策略中同时允许相同的 `nonce`。站点自身的样式具有更高优先级。

要验证首屏绘制效果，请在设置为浅色模式的系统上选择深色模式，延迟外部 CSS 加载并重新刷新页面。在首个客户端模块运行前检查文档背景色。随后反转偏好设置并测试选中“跟随系统（System）”的情况。

对于应用级调色板，请传入 `themeOverrides={({ mode }) => ({ palette: ... })}`。工厂函数会针对**两种**具体模式分别求值该回调函数，永远不会传入 `system`。请保持通用排版和组件定义与该回调的 `mode` 参数无关。组件样式应使用 `theme.vars` 和 `theme.applyStyles()`，以确保初始服务端与客户端标记保持一致。

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## 预设 {#presets}

针对常见视觉风格预先调优的调色板。通过 `preset` 选项按名称选择：

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

可用预设（`PRESET_NAMES`）：`default-light`、`default-dark`、`luxury`、`arctic`、`nature`、`ember`、`dracula`、`midnight`、`retro`、`minimal`。每个预设都提供成对的浅色和深色调色板。其视觉风格不会取代所选的明暗模式。你可以先选定一个预设，再在其上叠加 `primaryColor`、`borderRadius` 和 `density`。

## 密度 {#density}

三种密度会同步调整间距、排版与控件尺寸：

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

表格、列表、表单和对话框会自动响应密度变化，非常适合信息密集型的管理后台界面。

## 混入（Mixins） {#mixins}

可复用的样式辅助工具（大多数是返回 `CSSObject` 的函数，可直接展开到 `sx` 中）：

```tsx
import { mixins } from '@omnitron-dev/prism/theme';

<Box sx={mixins.textGradient('to right', '#7c4dff', '#00bcd4')}>Gradient text</Box>
<Box sx={mixins.bgBlur({ blur: 6 })}>Backdrop blur card</Box>
<Box sx={(theme) => mixins.scrollbarStyles(theme)}>Custom scrollbar</Box>
```

内置混入（`mixins` 对象上的键）：

| 混入 | 效果 |
| --- | --- |
| `textGradient(direction, ...colors)` | 渐变文字填充 |
| `bgGradient({ direction, colors, ... })` | 线性渐变背景 |
| `bgBlur({ blur, color })` | 背景毛玻璃模糊 |
| `borderGradient({ color, borderWidth, borderRadius })` | 渐变边框 |
| `maxLine({ lines, lineHeight })` | 多行文本截断并显示省略号 |
| `scrollbarStyles(theme, { autoHide: true })` | 原生主题化滚动条；在精细指针设备上悬停或聚焦时显示 |
| `hideScrollX` / `hideScrollY` | 隐藏滚动条的容器（样式对象） |

（独立的滚动条/省略号辅助函数也已按名称导出：`customScrollbarMixin`、`hideScrollbarMixin`、`textEllipsisMixin`、`multiLineEllipsisMixin`、`glassMixin`、`focusRingMixin`。）

## 组件主题覆盖 {#components-theme-overrides}

通过 `overrides` 选项传入原始的 MUI 组件覆盖配置：

```typescript
createPrismTheme({
  overrides: {
    components: {
      MuiButton: {
        defaultProps:  { variant: 'contained', size: 'medium' },
        styleOverrides: {
          root: { borderRadius: 8, textTransform: 'none' },
        },
      },
      MuiTextField: {
        defaultProps: { variant: 'outlined', size: 'small' },
      },
    },
  },
});
```

适用于强制推行项目级规范（例如“所有按钮均采用实心填充样式，禁止字母全大写”）。

## CSS 变量导出 {#css-variables-export}

对于 Prism Provider 周围的组件和 CSS，请使用 MUI 生成的变量，例如 `var(--prism-palette-primary-main)`。它们会自动跟随当前配色方案以及配置的前缀，无需额外的主题生成器。

`generateCssVariables(theme, config)` 可将单个已解析的调色板映射为独立的变量字典，供非 MUI 使用方消费：

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

其返回值是一个普通对象，而非样式表字符串。在浏览器环境中，该 API 还会将映射结果注入到文档中。它不提供成对的 SSR 配色方案，也不能替代 `PrismThemeScript`；切勿将其作为 Provider 之外的第二套模式所有者来运行。

## 反模式 {#anti-patterns}

- **在组件中硬编码十六进制颜色。** 请使用 `theme.palette.X` / `sx={{ color: 'primary.main' }}`，以确保深色模式和主题切换正常生效。
- **到处使用 `px`。** 请使用间距单位；排版字号请使用相对单位 `rem`。
- **在组件树中嵌套多个 `<ThemeProvider>`。** 这会导致继承关系混乱，并产生重复的 snackbar 容器。
- **为一次性颜色样式按组件编写 `styled()`。** 一次性样式优先使用 `sx`；复用模式再使用 `styled()`。
- **相互竞争的模式所有者。** 请在设置存储、受控父组件或原生网站持久化之间三选一；不要在站点侧额外添加存储或媒体查询监听器。
- **在 `styleOverrides` 中使用 `:not(:first-of-type)` / `:nth-of-type` 兄弟选择器。** MUI v9 已弃用旧式的 of-type 模式，转而采用显式的位置类名（例如 `ToggleButtonGroup` 上的 `firstButton` / `middleButton` / `lastButton`，以及其他分组组件上的类似标记）。一旦使用方引入包装元素或 Fragment，of-type 形式就会静默失效；当不存在位置类名时，子元素位置选择器（`:first-child` / `:last-child` / `:nth-child`）才是通用的替代方案。
- **在组件代码中包裹 `forwardRef`。** React 19 会自动通过 props 传递 `ref`——只需在 props 接口上声明 `ref?: Ref<HTMLElement>` 并直接使用即可。无需 `forwardRef`，也无需后续补充 `displayName`。

## 共享的 Omnitron 品牌标识 — `@omnitron-dev/prism/identity` {#omnitron-identity}

Omnitron Console 与本文档站点均通过 `@omnitron-dev/prism/identity` 共享同一套调色板令牌、MUI 主题覆盖和矢量品牌标识：

```tsx
import { PrismProvider } from '@omnitron-dev/prism/core';
import {
  omnitronTheme,
  OmnitronBrand,
  OmnitronMark,
  OmnitronSplash,
  omnitronTokens,
  omnitronCssVariables,
} from '@omnitron-dev/prism/identity';
import type { ReactNode } from 'react';

export function BrandedShell({ children }: { children: ReactNode }) {
  return (
    <PrismProvider themeOverrides={omnitronTheme}>
      <OmnitronBrand size={28} />
      <OmnitronMark size={24} state="loading" label="Syncing" />
      {children}
    </PrismProvider>
  );
}
```

| 导出项 | 用途 |
| --- | --- |
| `omnitronTheme({ mode })` | `PrismProvider.themeOverrides` 回调函数，返回成对的浅色/深色 MUI 覆盖配置及 `--omni-*` CSS 变量 |
| `omnitronTokens` / `omnitronCssVariables(mode)` | 原始颜色、字体与圆角令牌以及 CSS 变量映射（`OmnitronColorMode`：`'light' \| 'dark'`） |
| `OmnitronMark` / `OmnitronBrand` | 无障碍 SVG 标识，支持 `state: 'idle' \| 'loading' \| 'success' \| 'error'`（在屏幕外或开启 `prefers-reduced-motion` 时暂停动画）以及成对的品牌组合徽标 |
| `OmnitronSplash` | 基于 `OmnitronMark` 构建的全屏加载启动画面 |
| `omnitronMarkGeometry` / `omnitronMarkSvg` | 原始 SVG 路径几何数据及用于站点图标（favicon）或 SSR 外壳的静态 SVG 标记 |

## 应用图标家族 {#application-icon-families}

来自 `@omnitron-dev/prism/icons` 的 `PrismIconProvider` 为布局、编辑器、图谱以及包括 Portal 在内的 MUI 插槽提供语义化图标集。其 `icons` 属性接受部分 `PrismIconSet`；未指定的插槽会保留父级或内置图标。使用 `Record<PrismIconName, PrismIconComponent>` 可在编译时确保覆盖每个插槽，使用 `prismIconNames` 则可枚举所有插槽名称。传入的组件需接受 `SvgIconProps`、转发 SVG ref，并保留 MUI 的无障碍语义。

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

应用需自行提供图标素材并负责其授权许可。该 Provider 不会远程拉取图标，也不会替换已渲染的 DOM。组件级 MUI 插槽与显式图标属性具有更高优先级；嵌套的 Provider 会继承外层的图标集。

## 另请参阅 {#see-also}

- [组件目录](./components.md) — 基于这些设计令牌进行主题定制的组件
- [布局](./layouts.md) — `<DashboardLayout>` 会读取密度设置
- [Hooks 目录](./hooks-catalog.md) — `useSettingsStore` 与主题感知 Hook
- [MUI v9 主题文档](https://mui.com/material-ui/customization/theming/) — 底层实现基础
