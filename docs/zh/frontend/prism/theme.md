---
sidebar_position: 7
id: "zh/frontend/prism/theme"
slug: "/zh/docs/frontend/prism/theme"
title: "主题"
description: "调色板、排版、阴影、深色模式与预设。"
locale: "zh"
canonicalId: "frontend/prism/theme"
canonicalSha256: "39a3d0925456a44a"
---

# 主题 {#theme}

Prism 的主题基于 MUI v9 主题并加以扩展（自定义阴影、密度令牌、品牌预设、运行时主色覆盖）。工厂函数为 `createPrismTheme`——它通过一组简洁的高阶选项构建完整的 MUI 主题。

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

> 大多数应用从不直接调用 `createPrismTheme`——`<PrismProvider>` 会为你根据设置存储（settings store）构建主题。当你在 React 之外需要主题时（如 SSR、Storybook、测试），再使用该工厂函数。为避免打包所有 `@mui/material/locale` 语言目录，请通过 `<PrismProvider muiLocale={enUS}>` 传入特定的 MUI `Localization` 对象（`@omnitron-dev/prism/core` 和 `/core/ltr` 均支持，默认为 `enUS`），或从 `@omnitron-dev/prism/theme` 调用 `createPrismThemeWithLocale(locale, options)`（基于字符串的 `createPrismTheme({ locale })` 会保留完整的区域设置注册表）。

## 调色板 {#palette}

`createPrismTheme` 不接受原始的 MUI `palette` 对象。相反，你需要选择一个 `preset` 并（可选地）指定 `primaryColor`，Prism 会为你构建完整的调色板——包括浅色/深色配色方案以及通道变体。生成的 `theme.palette` 是标准的 MUI 调色板：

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

要设置品牌色，请传入 `primaryColor: '#7c4dff'`——Prism 会自动推导出浅色/深色色阶和对比文本色。如需更深度的定制，可通过 `overrides` 选项传入原始 MUI 选项（`createPrismTheme({ overrides: { palette: { … } } })`）。

### 语义颜色令牌 {#semantic-colour-tokens}

避免在应用代码中硬编码十六进制色值——请使用主题令牌：

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

这能确保深色模式自动生效，并让你无需修改组件代码即可更换主题外观。

### 可读状态表面 {#readable-status-surfaces}

标准和柔和风格的警告框（Alert）、柔和纸片（Chip）以及柔和标签（Label）共用同一套对比度策略。Prism 会将语义色调与叠加在 `background.paper` 之上的半透明填充背景进行比较，在可用时选择对比度至少达到 4.5:1 的色调。它会保留颜色令牌并同时生成两种配色方案的规则，因此自定义 CSS 变量前缀和实时浅色/深色切换仍能正常工作。这也涵盖直接在 `PrismProvider` 或 `createPrismTheme` 下使用的 MUI `Alert` 和 `Chip`。

自定义调色板既可以使用普通的 MUI 色调角色，也可以使用 Prism 的反转深色色阶。当所提供的色调均不可读，或某个颜色只能由浏览器在运行时解析时，Prism 会使用 `text.primary`。反转标签则使用主题的白色表面和灰色文本回退方案。对于浏览器解析的颜色、自定义父级背景以及应用层的 `sx` 覆盖样式，仍需在最终界面中进行对比度检查；该计算默认半透明填充下方是不透明的 `background.paper`。

警告框的 `color` 属性会覆盖其外观；`severity` 仍决定其语义和图标。例如，`<Alert severity="warning" color="error">` 会使用错误调色板并搭配警告图标。请结合文本与颜色共同说明状态。

## 排版 {#typography}

Prism 定义了三种字体族（位于 `@omnitron-dev/prism/theme` 中的 `typography.fontFamily`）。`createPrismTheme` 保持 MUI 默认的 `typography.fontSize`（`14`）不变；运行时的根元素 `rem` 缩放（`12–20` px，默认 `16`）由 `useSettingsStore` 管理，并由 `PrismProvider` 应用到 `<html>` 上：

- **`primary`**（正文与界面）：`'"Nunito Sans Variable", "Nunito Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`secondary`**（标题 `h1`–`h6`）：`'"Exo 2", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`mono`**（代码与表格数据）：`'"JetBrains Mono", "Fira Code", Consolas, Monaco, monospace'`

```typescript
// Key variant defaults from packages/prism/src/theme/typography.ts:
// (MUI's default fontSize: 14 / htmlFontSize: 16 are not overridden here;
//  root 12–20 px scaling is driven by PrismProvider + useSettingsStore.)
// h1: { fontSize: '3rem',    fontWeight: 700, lineHeight: 1.25, letterSpacing: '-0.025em' }
// h2: { fontSize: '2.25rem', fontWeight: 700, lineHeight: 1.25 }
// subtitle1: { fontSize: '1rem',     fontWeight: 500, lineHeight: 1.5 }
// subtitle2: { fontSize: '0.875rem', fontWeight: 500, lineHeight: 1.5 }
// body1:     { fontSize: '1rem',     fontWeight: 400, lineHeight: 1.625 }
// body2:     { fontSize: '0.875rem', fontWeight: 400, lineHeight: 1.625 }
// caption:   { fontSize: '0.75rem',  fontWeight: 400, lineHeight: 1.5 }
// overline:  { fontSize: '0.75rem',  fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase' }
// button:    { fontWeight: 600, textTransform: 'none' }
```

通过 `<Typography>` 或 `sx` 应用：

```tsx
<Typography variant="h3">Section title</Typography>
<Box sx={{ typography: 'body2', color: 'text.secondary' }}>Small print</Box>
```

## 间距 {#spacing}

`spacing: 8` 表示 `theme.spacing(N) === 8 × N` 像素。`sx` 简写属性会将数字解析为间距单位：

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

约定：使用间距单位（`p: 2`）而非像素值（`p: '16px'`）——以保持视觉节奏的一致性和可调性。

## 形状与阴影 {#shape--shadows}

通过 `borderRadius` 选项（以像素为单位的数值）设置基础圆角半径——`createPrismTheme({ borderRadius: 8 })`。它在生成的 MUI 主题上体现为 `theme.shape.borderRadius`。阴影采用由 `createShadows(primaryColor?, opacityMultiplier?)` 生成的标准 25 级 MUI `shadows` 元组（另加用于深色表面的 `darkShadow`；`PrismTheme` **不会**挂载 `customShadows` 对象）：

```typescript
// shadows[0..24] generated by createShadows():
// shadows[0] = 'none'
// shadows[1] = '0px 1px 2px 0px rgba(0, 0, 0, 0.05)'
// shadows[2] = '0px 1px 3px 0px rgba(0, 0, 0, 0.1), 0px 1px 2px -1px rgba(0, 0, 0, 0.1)'
```

使用 `<Paper elevation={N}>` 或 `sx={{ boxShadow: 2 }}` 从 `theme.shadows` 中选取层级。`@omnitron-dev/prism/theme` 还导出了颜色与混入辅助函数，包括 `generateColorScale`、`invertColorScale`、`getContrastRatio`、`getContrastText`、`lighten`、`darken`、`mix`、`hexToRgbChannel`、`cssVarRgba`、`PRESET_INHERENT_MODE`、`PRESET_DISPLAY_NAMES`、`getPresetDisplayName` 以及 `syntaxHighlightStyles`。

## 深色模式 {#dark-mode}

Prism 会同时编译两种 MUI 配色方案。组件应使用 CSS 变量表示颜色，并使用 `theme.applyStyles('dark', styles)` 编写特定配色方案的规则；不应通过 `theme.palette.mode` 来选择渲染样式。

`PrismProvider` 支持三种明确的所有权模型：

| 所有者 | Provider 配置 | 更新偏好设置 |
| --- | --- | --- |
| 应用设置 | 不传 mode 相关属性 | `usePrismContext().setMode()` 或设置存储 |
| 父组件 | `mode` 和 `onModeChange` | 由父组件更新受控属性 |
| 网站偏好 | `modeStorageKey` 和可选的 `defaultMode` | `usePrismContext().setMode()`；原生 MUI 会持久化并同步该设置 |

请勿将 `mode` 与 `modeStorageKey` 混用。受控模式下的选择不会写入全局 Prism 设置存储。偏好值为 `light`、`dark` 或 `system`；`theme.palette.mode` 是解析后的实际调色板。`toggleMode()` 会切换到相反的已解析调色板，而 `setMode('system')` 会恢复跟随操作系统设置。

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

`PrismProvider` 接受一个 `appearance` 属性，适用于用户希望在点击**保存**之前先预览颜色、对比度、预设或字体大小更改的表单场景。将草稿保留在表单中，仅传入正在预览的字段；预览浅色或深色模式时需单独传入 `mode`。点击**取消**会清除草稿并恢复已保存的外观。重新加载页面也会丢弃草稿。

如需保存远程偏好设置，请等待服务端接受草稿后，再通过 `useSettingsStore.getState().updateSettings(values)` 应用已确认的值。如果保存失败，请保留草稿以便重试。[Provider 实现](https://github.com/omnitron-dev/omni/blob/v0.4.48/packages/prism/src/core/provider-root.tsx)

### 不含 RTL 包的固定 LTR 提供者（`@omnitron-dev/prism/core/ltr`） {#fixed-ltr-provider}

不需要运行时 RTL 翻转的从左到右（LTR）应用，可以从 `@omnitron-dev/prism/core/ltr` 而非 `@omnitron-dev/prism/core` 导入 `PrismProvider`、`PrismThemeScript`、`PrismThemeScriptContext`、`createPrismSsrThemeScope`、`PrismContext` 和 `usePrismContext`。LTR 入口共享相同的 Emotion 缓存、调色板、基础样式和本地化配置，且不会引入 `stylis-plugin-rtl`：

- `features.rtl` 被强制设为 `false`，且 `theme.direction` 保持为 `'ltr'`。
- `defaultSettings.direction` 会被忽略，且 `setDirection()` 变为空操作（no-op），从而保留存储中此前已持久化的任何 RTL 偏好而不覆盖它。
- 在服务端和客户端入口中应统一从 `@omnitron-dev/prism/core/ltr` 导入；如果在同一打包产物（bundle）的任何位置导入了完整的 `@omnitron-dev/prism/core` 入口，`stylis-plugin-rtl` 仍会被重新引入。

### 防止主题闪烁（SSR） {#flash-of-wrong-theme-prevention-ssr}

在服务端布局与客户端组件树中使用相同的 `PrismProvider` 配置（`modeStorageKey` 和 `defaultMode`），并在可见内容之前渲染 `PrismThemeScript`。它使用 MUI 的 `InitColorSchemeScript` 以及 Provider 的实际选择器；请勿额外添加单独的站点初始化脚本、存储监听器或 CSS 调色板。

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

两种调色板均存在于静态 HTML 中。精简的初始化脚本会在 React 加载前选择已保存的偏好设置。显式指定的 `system` 默认值还会生成 CSS 媒体查询回退规则，以兼顾禁用 JavaScript 或无法访问存储的读者。显式的浅色/深色偏好与强制模式具有更高优先级。该脚本支持 CSP `nonce`；当在 Provider 外部渲染时，请传入匹配的 `attribute`。

在 Lumen 等收集式渲染器中，Prism 还会为标准的类选择器或数据属性选择器提供一条低优先级的画布背景规则。只要使用字面量调色板背景，浏览器就能在外部 CSS 到达之前绘制已保存的模式。以 CSS 变量表示的背景仍需等待其变量定义。请在脚本策略和样式策略中同时允许相同的 nonce。站点自身的样式具有最高优先级。

要验证首次绘制效果，请在系统使用浅色模式时选择深色模式，延迟加载外部 CSS 并刷新页面，在首个客户端模块运行前检查文档背景色。随后将偏好反转并切换为“跟随系统（System）”重复验证。

如需配置应用调色板，请传入 `themeOverrides={({ mode }) => ({ palette: ... })}`。工厂函数会针对**两种**具体模式分别执行该回调，绝不会传入 `system`。请保持通用的排版和组件定义独立于该回调中的模式。组件样式应使用 `theme.vars` 和 `theme.applyStyles()`，以确保服务端和客户端初始生成的标记保持一致。

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## 预设 {#presets}

针对常见审美风格预先调校的调色板。通过 `preset` 选项按名称选择：

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

可用预设（`PRESET_NAMES`）：`default-light`、`default-dark`、`luxury`、`arctic`、`nature`、`ember`、`dracula`、`midnight`、`retro`、`minimal`。每个预设均提供成对的浅色与深色调色板，其视觉风格不会覆盖当前选定的模式。选定预设后，可在其基础上继续叠加 `primaryColor`、`borderRadius` 和 `density`。

## 密度 {#density}

三种密度配置可统一调整间距、排版与控件尺寸：

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

表格、列表、表单、对话框会自动响应密度变化，非常适合信息密集的管理后台界面。

## 混入（Mixins） {#mixins}

可复用的样式辅助工具（大多数为函数，返回可直接展开到 `sx` 中的 `CSSObject`）：

```tsx
import { mixins } from '@omnitron-dev/prism/theme';

<Box sx={mixins.textGradient('to right', '#7c4dff', '#00bcd4')}>Gradient text</Box>
<Box sx={mixins.bgBlur({ blur: 6 })}>Backdrop blur card</Box>
<Box sx={(theme) => mixins.scrollbarStyles(theme)}>Custom scrollbar</Box>
```

内置混入（`mixins` 对象上的键）：

| 混入 | 效果 |
| ----- | ------ |
| `textGradient(direction, ...colors)` | 渐变文字填充 |
| `bgGradient({ direction, colors, ... })` | 线性渐变背景 |
| `bgBlur({ blur, color })` | 背景模糊（Backdrop blur） |
| `borderGradient({ color, borderWidth, borderRadius })` | 渐变边框 |
| `maxLine({ lines, lineHeight })` | 多行文本截断并显示省略号 |
| `scrollbarStyles(theme, { autoHide: true })` | 原生主题化滚动条；精细指针设备悬停或聚焦时显示 |
| `hideScrollX` / `hideScrollY` | 隐藏滚动条的容器样式（对象） |

（此外还按名称导出了独立的滚动条与省略号辅助工具：`customScrollbarMixin`、`hideScrollbarMixin`、`textEllipsisMixin`、`multiLineEllipsisMixin`、`glassMixin`、`focusRingMixin`。）

对于包含图标的紧凑型控件，如果希望圆形键盘焦点轮廓框住内部图标而非较大的点击热区，请从 `@omnitron-dev/prism/theme`（或包根路径）导入 `iconFocusRingProps(options?: IconFocusRingOptions)`，将其展开到可聚焦的按钮或链接上，并用 `data-prism-focus-icon`（或自定义 `iconSelector`）标记方形图标包裹元素：

```tsx
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import { iconFocusRingProps, type IconFocusRingOptions } from '@omnitron-dev/prism/theme';

const ringOptions: IconFocusRingOptions = { offset: 2 };

export function CompactIconAction({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <ButtonBase aria-label={label} onClick={onClick} {...iconFocusRingProps(ringOptions)}>
      <Box component="span" data-prism-focus-icon sx={{ display: 'inline-flex' }}>
        ★
      </Box>
    </ButtonBase>
  );
}
```

`iconFocusRingProps` 返回 `{ sx, onPointerDownCapture, onKeyDownCapture, onBlurCapture }`。它通过 `&:has(...)` 将 `:focus-visible` / `.Mui-focusVisible` 圆形轮廓转移到匹配的后代图标上，在 `forced-colors: active` 下自动适配 `Highlight` 系统色，在指针点击已获得键盘焦点的控件时抑制焦点环显示，并在不支持 `:has()` 或缺少图标选择器时优雅降级。

## 组件主题覆盖 {#components-theme-overrides}

通过 `overrides` 选项传入原始 MUI 组件覆盖配置：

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

适用于在项目范围内强制执行统一规范（例如“所有按钮均为实心填充样式，且禁用全大写”）。

## CSS 变量导出 {#css-variables-export}

对于 Prism 提供程序内的组件和 CSS，请直接使用 MUI 生成的变量，例如 `var(--prism-palette-primary-main)`。它们会自动跟随当前配色方案和已配置的前缀，无需额外的主题生成器。

`generateCssVariables(theme, config)` 可将单个已解析的调色板投影为独立的变量字典，供非 MUI 使用方使用：

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

该函数返回的是一个对象，而非样式表字符串。在浏览器环境中，此 API 还会将变量投影安装到文档中。它不提供成对的 SSR 配色方案，也不能替代 `PrismThemeScript`；切勿将其与提供程序并行作为第二个模式控制源运行。

## 反模式 {#anti-patterns}

- **在组件中硬编码十六进制颜色值。** 请使用 `theme.palette.X` / `sx={{ color: 'primary.main' }}`，以确保深色模式和主题切换正常工作。
- **到处使用 `px`。** 间距请使用间距单位；排版请使用相对单位 `rem`。
- **在组件树中嵌套多个 `<ThemeProvider>`。** 这会导致继承关系混乱并产生重复的 `CssBaseline` 规则。
- **为一次性颜色编写单组件 `styled()`。** 一次性样式优先使用 `sx`；复用模式再使用 `styled()`。
- **多个模式控制源相互竞争。** 请在设置存储（settings store）、受控父组件或原生站点持久化之间选择其一；切勿按站点额外添加存储或媒体查询监听器。
- **在 `styleOverrides` 中使用 `:not(:first-of-type)` / `:nth-of-type` 兄弟选择器。** MUI v9 已弃用旧版 `of-type` 模式，转而采用显式位置类名（如 `ToggleButtonGroup` 上的 `firstButton` / `middleButton` / `lastButton`，以及其他分组组件上的类似标记）。一旦使用方添加了包装元素或 Fragment，基于 `of-type` 的选择器就会静默失效；在没有位置类名时，基于子元素位置的选择器（`:first-child` / `:last-child` / `:nth-child`）是通用替代方案。
- **在组件代码中使用 `forwardRef` 包装器。** React 19 会自动通过 props 传递 `ref`——只需在 props 接口上声明 `ref?: Ref<HTMLElement>` 并直接使用即可。无需 `forwardRef`，也无需后续补充 `displayName`。

## 共享 Omnitron 品牌识别 — `@omnitron-dev/prism/identity` {#omnitron-identity}

Omnitron Console 与本文档站点均通过 `@omnitron-dev/prism/identity` 共享调色板令牌、MUI 主题覆写和矢量品牌标识：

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

| 导出 | 用途 |
| --- | --- |
| `omnitronTheme({ mode })` | `PrismProvider.themeOverrides` 回调函数，返回成对的浅色/深色 MUI 覆写及 `--omni-*` CSS 变量 |
| `omnitronTokens` / `omnitronCssVariables(mode)` | 原始颜色、字体和圆角令牌以及 CSS 变量映射（`OmnitronColorMode`：`'light' \| 'dark'`） |
| `OmnitronMark` / `OmnitronBrand` | 无障碍 SVG 品牌标识，支持 `state: 'idle' \| 'loading' \| 'success' \| 'error'`（在屏幕外或启用 `prefers-reduced-motion` 时暂停动画）以及成对的品牌组合标识 |
| `OmnitronSplash` | 基于 `OmnitronMark` 构建的全区域加载启动页 |
| `omnitronMarkGeometry` / `omnitronMarkSvg` | 原始 SVG 路径几何数据及用于网站图标或 SSR 外壳的静态 SVG 标记 |

## 精选 UI 原语 — `@omnitron-dev/prism/ui` {#prism-ui-subpath}

`@omnitron-dev/prism/ui` 是 Prism 的轻量级 MUI v9 入口点（共 118 个导出），面向希望获得主题化原语而又不想引入庞大组件包的使用方：它导出了 `PrismThemeProvider`、`useTheme`、`useMediaQuery`、`PrismIconProvider`、`selectPrismIcons`、`multilineChipSx`（可选的换行辅助样式，用于处理无空格的长标签文本，同时保持图标/头像/删除控件不被压缩并维持密度感知的 `minHeight`；需保持父容器 `minWidth: 0`）、`Scrollbar`、核心 MUI 表面/输入组件（`Box`、`Stack`、`Paper`、`Button`、`IconButton`、`Typography`、`Dialog`、`Menu`、`Tooltip`、`Select`、`TextField` 等），以及本地化日期/时间输入组件（`PrismDatePicker`、`PrismTimePicker`、`PrismDateTimePicker`、`datePickerEnUS`、`datePickerRuRU`）。

从 `@omnitron-dev/prism/ui` 导出的 `Select` 和 `TextField`（启用 `select` 时）封装了 MUI 原语，以便在关闭下拉菜单后立即重新打开时，无需重新挂载字段即可将漫游焦点（roving focus）重置到当前选中项。两个包装组件均保留对 `native`、自定义 `slots.select`、`MenuProps.slots.list` 以及主题级 `MuiTextField.defaultProps.slots.select` / `MuiMenu.defaultProps.slots.list` 覆写的支持。

## 应用图标族 {#application-icon-families}

来自 `@omnitron-dev/prism/icons` 的 `PrismIconProvider` 为布局、编辑器、图表和 MUI 插槽（包括 Portal）提供了一套语义化图标集（`@omnitron-dev/prism/icons` 还导出了 `createPrismIcon`、`DuotoneIcon`、`selectPrismIcons`、`ThemeModeIcon`、`ThemePickerIcon`［用于外观菜单触发器的 `themePicker` 插槽，区别于模式选项］、`CameraIcon`［`camera` 插槽］以及 45 个以上的命名语义化图标，如 `AddIcon`、`SearchIcon` 和 `PanelCollapseIcon`）。其 `icons` 属性接受部分 `PrismIconSet`，并按渲染的插槽惰性解析覆写（验证 React 组件、`forwardRef`、`memo` 和 `lazy` 包装器，且在 SSR 期间不调用加载器）；未指定的插槽将保留父级或内置图标。使用 `selectPrismIcons(profile, names)` 可筛选经过校验的图标插槽子集以实现按页面选择性打包（遇到未知插槽或无效组件时抛出 `TypeError`），使用 `Record<PrismIconName, PrismIconComponent>` 可获得对所有插槽的编译时覆盖校验，使用 `prismIconNames` 则可枚举所有插槽名称。传入的组件需接受 `SvgIconProps`、转发 SVG ref 并保留 MUI 无障碍语义。

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';
import { PrismThemeProvider } from '@omnitron-dev/prism/ui';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

图形资源由应用自行提供并负责授权。该提供程序不会远程获取图标，也不会替换已渲染的 DOM。组件级 MUI 插槽和显式图标属性具有更高优先级；嵌套的提供程序会继承外层的图标集。

## 另请参阅 {#see-also}

- [组件目录](./components.md) — 使用这些令牌进行主题化的组件
- [布局](./layouts.md) — 读取密度设置的 `<DashboardLayout>`
- [Hooks 目录](./hooks-catalog.md) — `useSettingsStore` 与主题感知 Hooks
- [MUI v9 主题文档](https://mui.com/material-ui/customization/theming/) — 底层主题基础
