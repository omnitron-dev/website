---
sidebar_position: 7
id: "zh/frontend/prism/theme"
slug: "/zh/docs/frontend/prism/theme"
title: "主题"
description: "调色板、字体排版、阴影、深色模式与预设。"
locale: "zh"
canonicalId: "frontend/prism/theme"
canonicalSha256: "76ed7e63ad37d4d6"
---

# 主题 {#theme}

Prism 的主题基于 MUI v9 主题并加以扩展（自定义阴影、密度令牌、品牌预设以及运行时主色覆盖）。工厂函数为 `createPrismTheme`，它可以通过一组精简的高层选项构建完整的 MUI 主题。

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

> 大多数应用从不直接调用 `createPrismTheme` —— `<PrismProvider>` 会自动根据设置存储为您构建主题。仅当需要在 React 之外（如 SSR、Storybook、测试）获取主题时才需使用该工厂函数。为避免打包所有 `@mui/material/locale` 语言目录，可以通过 `<PrismProvider muiLocale={enUS}>` 传入特定的 MUI `Localization` 对象（`@omnitron-dev/prism/core` 和 `/core/ltr` 均支持，默认为 `enUS`），或从 `@omnitron-dev/prism/theme` 调用 `createPrismThemeWithLocale(locale, options)`（基于字符串的 `createPrismTheme({ locale })` 会保留完整的区域设置注册表）。

## 调色板 {#palette}

`createPrismTheme` 不接受原始的 MUI `palette` 对象。您只需选择一个 `preset` 和（可选的）`primaryColor`，Prism 就会为您构建完整的调色板——包括浅色/深色配色方案及颜色通道变体。生成的 `theme.palette` 是一个标准的 MUI 调色板：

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

要设置品牌色，请传入 `primaryColor: '#7c4dff'`——Prism 会自动派生浅色/深色色阶及对比文本色。如需更深度的自定义，可通过 `overrides` 选项透传原始 MUI 选项（`createPrismTheme({ overrides: { palette: { … } } })`）。

### 语义化颜色令牌 {#semantic-colour-tokens}

避免在应用代码中硬编码十六进制颜色值——请使用主题令牌：

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

这能确保深色模式自动正常工作，并让您无需修改组件代码即可更换主题外观。

### 可读的状态表面 {#readable-status-surfaces}

标准与柔和风格的提示框（Alert）、柔和徽章（Chip）以及柔和标签（Label）共享同一套对比度策略。Prism 会将语义色调与叠加在 `background.paper` 之上的半透明填充色进行合成比对，在条件允许时选择对比度至少为 4.5:1 的色调。该机制会保留颜色令牌并同时生成浅色与深色两套配色规则，因此自定义 CSS 变量前缀和实时浅色/深色切换仍可正常工作。这也同样覆盖在 `PrismProvider` 或 `createPrismTheme` 下直接使用的 MUI `Alert` 和 `Chip`。

自定义调色板既可以使用普通的 MUI 色调角色，也可以使用 Prism 的反转深色色阶。当所提供的色调均不可读，或某个颜色只能由浏览器在运行时解析时，Prism 会使用 `text.primary`。反转标签（inverted label）则会回退使用主题的白色表面和灰色文本。对于浏览器解析的颜色、自定义父级背景以及应用层 `sx` 覆盖样式，仍需在最终 UI 中进行对比度检查；该计算默认半透明填充层下方是不透明的 `background.paper`。

提示框的 `color` 会覆盖其外观样式；`severity` 仍用于决定其语义和图标。例如，`<Alert severity="warning" color="error">` 会使用错误调色板并显示警告图标。请同时使用文字与颜色来清晰传达状态。

## 字体排版 {#typography}

Prism 定义了三种字体族（位于 `@omnitron-dev/prism/theme` 中的 `typography.fontFamily`）。`createPrismTheme` 保持 MUI 默认的 `typography.fontSize`（`14`）不变；运行时的根元素 `rem` 缩放（`12–20` px，默认 `16`）由 `useSettingsStore` 管理，并由 `PrismProvider` 应用到 `<html>` 上：

- **`primary`**（正文与 UI）：`'"Nunito Sans Variable", "Nunito Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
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

可通过 `<Typography>` 或 `sx` 应用：

```tsx
<Typography variant="h3">Section title</Typography>
<Box sx={{ typography: 'body2', color: 'text.secondary' }}>Small print</Box>
```

## 间距 {#spacing}

`spacing: 8` 表示 `theme.spacing(N) === 8 × N` 像素。`sx` 简写属性会将数值解释为间距单位：

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

约定：请使用间距单位（`p: 2`）而非像素值（`p: '16px'`），以保持视觉节奏的一致性与可调性。

## 形状与阴影 {#shape--shadows}

通过 `borderRadius` 选项（以像素为单位的数值）设置基础圆角半径 —— `createPrismTheme({ borderRadius: 8 })`。它会在生成的 MUI 主题上体现为 `theme.shape.borderRadius`。阴影使用由 `createShadows(primaryColor?, opacityMultiplier?)` 生成的标准 25 级 MUI `shadows` 元组（外加用于深色表面的 `darkShadow`；`PrismTheme` **不会**挂载 `customShadows` 对象）：

```typescript
// shadows[0..24] generated by createShadows():
// shadows[0] = 'none'
// shadows[1] = '0px 1px 2px 0px rgba(0, 0, 0, 0.05)'
// shadows[2] = '0px 1px 3px 0px rgba(0, 0, 0, 0.1), 0px 1px 2px -1px rgba(0, 0, 0, 0.1)'
```

使用 `<Paper elevation={N}>` 或 `sx={{ boxShadow: 2 }}` 从 `theme.shadows` 中选取对应层级。`@omnitron-dev/prism/theme` 还导出了颜色与混入（mixin）辅助工具，包括 `generateColorScale`、`invertColorScale`、`getContrastRatio`、`getContrastText`、`lighten`、`darken`、`mix`、`hexToRgbChannel`、`cssVarRgba`、`PRESET_INHERENT_MODE`、`PRESET_DISPLAY_NAMES`、`getPresetDisplayName` 以及 `syntaxHighlightStyles`。

## 深色模式 {#dark-mode}

Prism 会同时编译两套 MUI 配色方案。组件应使用 CSS 变量表示颜色，并使用 `theme.applyStyles('dark', styles)` 编写特定配色方案的样式规则，而不应通过 `theme.palette.mode` 来选择要渲染的样式。

`PrismProvider` 支持三种显式的所有权模型：

| 所有者 | Provider 配置 | 更新偏好设置的方式 |
| --- | --- | --- |
| 应用设置 | 不传 mode 相关属性 | `usePrismContext().setMode()` 或设置存储（settings store） |
| 父组件 | `mode` 和 `onModeChange` | 由父组件更新受控属性 |
| 站点偏好 | `modeStorageKey` 和可选的 `defaultMode` | `usePrismContext().setMode()`；原生 MUI 会对其进行持久化与同步 |

切勿将 `mode` 与 `modeStorageKey` 组合使用。受控模式下的选择永远不会写入全局 Prism 设置存储。偏好值为 `light`、`dark` 或 `system`；`theme.palette.mode` 则是解析后的实际调色板。`toggleMode()` 会切换为相反的已解析调色板，而 `setMode('system')` 则会恢复跟随操作系统的外观设置。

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

`PrismProvider` 接受 `appearance` 属性，适用于希望用户在点击 **保存（Save）** 前先预览颜色、对比度、预设或字体大小更改的表单场景。请将草稿状态保存在表单中，仅传入正在预览的字段；当预览浅色或深色模式时，请单独传入 `mode`。点击 **取消（Cancel）** 会清除草稿并恢复已保存的外观。重新加载页面同样会丢弃草稿。

若要保存远程偏好设置，请等待服务器确认接收草稿后，再通过 `useSettingsStore.getState().updateSettings(values)` 应用已确认的值。如果保存失败，请保留草稿以便重试。[Provider 实现](https://github.com/omnitron-dev/omni/blob/v0.4.51/packages/prism/src/core/provider-root.tsx)

### 不含 RTL 产物的固定 LTR Provider（`@omnitron-dev/prism/core/ltr`） {#fixed-ltr-provider}

不需要运行时 RTL 翻转的从左到右（LTR）应用，可以从 `@omnitron-dev/prism/core/ltr` 而非 `@omnitron-dev/prism/core` 导入 `PrismProvider`、`PrismThemeScript`、`PrismThemeScriptContext`、`createPrismSsrThemeScope`、`PrismContext` 和 `usePrismContext`。LTR 入口共享相同的 Emotion 缓存、调色板、样式基线和本地化配置，且不会引入 `stylis-plugin-rtl`：

- `features.rtl` 会被强制设为 `false`，且 `theme.direction` 保持为 `'ltr'`。
- `defaultSettings.direction` 会被忽略，`setDirection()` 也会变为空操作（no-op），从而保留存储中此前已持久化的任何 RTL 偏好设置而不将其覆盖。
- 请在服务端与客户端入口中保持一致地从 `@omnitron-dev/prism/core/ltr` 导入；如果在同一构建产物（bundle）中的任何位置导入完整的 `@omnitron-dev/prism/core` 入口，将会重新引入 `stylis-plugin-rtl`。

### 防止主题闪烁（SSR） {#flash-of-wrong-theme-prevention-ssr}

请在服务端布局和客户端组件树中使用相同的 `PrismProvider` 配置（`modeStorageKey` 和 `defaultMode`），并在可见内容之前渲染 `PrismThemeScript`。它内部使用 MUI 的 `InitColorSchemeScript` 以及 Provider 实际使用的选择器；请勿额外添加单独的站点初始化引导脚本、存储监听器或 CSS 调色板。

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

两套调色板均存在于静态 HTML 中。这段精简的初始脚本会在 React 加载前选定已保存的偏好设置。显式指定 `system` 作为默认值时，还会为禁用 JavaScript 或无法访问存储的浏览环境生成 CSS 媒体查询回退规则。显式的浅色/深色偏好与强制模式具有更高优先级。该脚本接受 CSP `nonce`；当在 Provider 之外渲染时，请传入匹配的 `attribute`。

在诸如 Lumen 等样式收集渲染器中，Prism 还会为标准的类选择器或 data 属性选择器提供一条低优先级的画布规则。当使用字面量调色板背景色时，浏览器可在外部 CSS 到达前就绘制出已保存的模式。以 CSS 变量表示的背景仍需要其变量定义。请在脚本策略和样式策略中同时允许相同的 nonce。站点自身的样式始终具有更高优先级。

若要验证首屏绘制效果，请在使用浅色模式的系统中选择深色模式，延迟外部 CSS 加载并刷新页面，在首个客户端模块运行前检查文档背景色；随后再以相反的偏好设置以及选择“跟随系统（System）”的情况重复验证。

若需自定义应用调色板，请传入 `themeOverrides={({ mode }) => ({ palette: ... })}`。工厂函数会针对**两种**具体模式分别调用该回调，而绝不会传入 `system`。请保持通用的字体排版与组件定义独立于该回调的 `mode`。组件样式请使用 `theme.vars` 和 `theme.applyStyles()`，以确保服务端与客户端的初始 DOM 标记保持一致。

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## 预设 {#presets}

针对常见视觉风格预先调校的调色板。可通过 `preset` 选项按名称选择：

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

可用预设（`PRESET_NAMES`）：`default-light`、`default-dark`、`luxury`、`arctic`、`nature`、`ember`、`dracula`、`midnight`、`retro`、`minimal`。每个预设均提供成对的浅色和深色调色板，其视觉风格不会替代所选的颜色模式。先选择一个预设，再在其上叠加配置 `primaryColor`、`borderRadius` 和 `density`。

## 密度 {#density}

三种密度模式会联动调整间距、字体排版及控件尺寸：

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

表格、列表、表单与对话框都会自动响应调整，非常适合信息密集型的后台管理界面。

## 混入（Mixins） {#mixins}

可复用的样式辅助工具（大多数为返回 `CSSObject` 的函数，可直接展开到 `sx` 中使用）：

```tsx
import { mixins } from '@omnitron-dev/prism/theme';

<Box sx={mixins.textGradient('to right', '#7c4dff', '#00bcd4')}>Gradient text</Box>
<Box sx={mixins.bgBlur({ blur: 6 })}>Backdrop blur card</Box>
<Box sx={(theme) => mixins.scrollbarStyles(theme)}>Custom scrollbar</Box>
```

内置混入（即 `mixins` 对象上的键）：

| 混入 | 效果 |
| ----- | ------ |
| `textGradient(direction, ...colors)` | 渐变文字填充 |
| `bgGradient({ direction, colors, ... })` | 线性渐变背景 |
| `bgBlur({ blur, color })` | 背景模糊（毛玻璃效果） |
| `borderGradient({ color, borderWidth, borderRadius })` | 渐变边框 |
| `maxLine({ lines, lineHeight })` | 多行文本截断并显示省略号 |
| `scrollbarStyles(theme, { autoHide: true })` | 原生主题化滚动条；在精细指针设备上悬停/聚焦时显示 |
| `hideScrollX` / `hideScrollY` | 隐藏滚动条的容器（样式对象） |

（独立的滚动条与省略号辅助工具也以具名方式导出：`customScrollbarMixin`、`hideScrollbarMixin`、`textEllipsisMixin`、`multiLineEllipsisMixin`、`glassMixin`、`focusRingMixin`。）

对于包含图标的紧凑型控件，如果希望圆形键盘焦点轮廓框住内部图标而非较宽的点击热区，可从 `@omnitron-dev/prism/theme`（或包根路径）导入 `iconFocusRingProps(options?: IconFocusRingOptions)` 并将其展开到可聚焦的按钮或链接上，同时使用 `data-prism-focus-icon`（或自定义的 `iconSelector`）标记方形图标包裹元素：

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

`iconFocusRingProps` 返回 `{ sx, onPointerDownCapture, onKeyDownCapture, onBlurCapture }`。它通过 `&:has(...)` 将 `:focus-visible` / `.Mui-focusVisible` 圆形轮廓转移到匹配的后代图标上，在 `forced-colors: active` 模式下适配 `Highlight` 系统色，当指针设备点击已处于键盘聚焦状态的控件时抑制焦点环显示，并在不支持 `:has()` 或缺少图标选择器时优雅降级。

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

适用于强制推行项目级规范（例如：“所有按钮统一采用 contained 变体，且文本不自动转为全大写”）。

## CSS 变量导出 {#css-variables-export}

对于 Prism provider 周围的组件和 CSS，请使用 MUI 输出的变量，例如 `var(--prism-palette-primary-main)`。它们会自动跟随当前启用的配色方案和已配置的前缀，无需额外的主题生成器。

`generateCssVariables(theme, config)` 会将单个解析后的调色板投影到一个独立的变量字典中，供非 MUI 使用方使用：

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

其返回值是一个对象，而不是样式表字符串。在浏览器中，该 API 还会将该投影安装到文档中。它不会提供成对的 SSR 方案，也不能替代 `PrismThemeScript`；切勿将其作为第二个模式所有者与 provider 并行运行。

## 反模式 {#anti-patterns}

- **在组件中硬编码十六进制颜色。** 请使用 `theme.palette.X` / `sx={{ color: 'primary.main' }}`，以确保深色模式和主题切换正常工作。
- **到处使用 `px`。** 请使用间距单位；排版字号请使用相对单位 `rem`。
- **组件树中存在多个 `<ThemeProvider>`。** 这会导致继承关系混乱并产生重复的 `CssBaseline` 规则。
- **为一次性颜色编写逐组件的 `styled()`。** 一次性样式请优先使用 `sx`；可复用的模式再使用 `styled()`。
- **相互竞争的模式所有者。** 请在设置存储（settings store）、受控父组件或原生网站持久化之间三选一；不要再添加各站点独立的存储或媒体查询监听器。
- **在 `styleOverrides` 中使用 `:not(:first-of-type)` / `:nth-of-type` 兄弟选择器。** MUI v9 已弃用旧版 of-type 模式，转而采用显式位置类（如 `ToggleButtonGroup` 上的 `firstButton` / `middleButton` / `lastButton`，以及其他分组组件上的类似标记）。一旦使用方添加了包裹元素或 Fragment，of-type 形式就会静默失效；在没有位置类可用时，子元素位置选择器（`:first-child` / `:last-child` / `:nth-child`）才是通用的替代方案。
- **在组件代码中使用 `forwardRef` 包装器。** React 19 会自动通过 props 传递 `ref`——只需在 props 接口上声明 `ref?: Ref<HTMLElement>` 并直接使用即可。无需 `forwardRef`，也无需后续补充 `displayName`。

## 共享 Omnitron 品牌标识 — `@omnitron-dev/prism/identity` {#omnitron-identity}

Omnitron Console 和本文档站点均通过 `@omnitron-dev/prism/identity` 共享其调色板令牌、MUI 主题覆盖配置和矢量品牌标识：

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
| `omnitronTheme({ mode })` | `PrismProvider.themeOverrides` 回调，返回成对的浅色/深色 MUI 覆盖配置和 `--omni-*` CSS 变量 |
| `omnitronTokens` / `omnitronCssVariables(mode)` | 原始颜色、字体和圆角令牌，以及 CSS 变量映射表（`OmnitronColorMode`：`'light' \| 'dark'`） |
| `OmnitronMark` / `OmnitronBrand` | 无障碍 SVG 标识，支持 `state: 'idle' \| 'loading' \| 'success' \| 'error'`（在屏幕外或启用 `prefers-reduced-motion` 时暂停动画）以及成对的品牌组合标志 |
| `OmnitronSplash` | 基于 `OmnitronMark` 构建的全屏加载启动画面 |
| `omnitronMarkGeometry` / `omnitronMarkSvg` | 用于网站图标（favicon）或 SSR 外壳的原始 SVG 路径几何数据与静态 SVG 标记 |

## 精选 UI 基础原语 — `@omnitron-dev/prism/ui` {#prism-ui-subpath}

`@omnitron-dev/prism/ui` 是 Prism 的轻量级 MUI v9 入口点（共 118 个导出项），面向希望使用已应用主题的基础原语、同时避免引入庞大组件包的消费者：它导出 `PrismThemeProvider`、`useTheme`、`useMediaQuery`、`PrismIconProvider`、`selectPrismIcons`、`multilineChipSx`（面向无空格长标签文本的可选换行辅助工具，同时保持图标/头像/删除控件不被压缩并支持感知密度的 `minHeight`；需保持父容器 `minWidth: 0`）、`Scrollbar`、核心 MUI 容器与输入组件（`Box`、`Stack`、`Paper`、`Button`、`IconButton`、`Typography`、`Dialog`、`Menu`、`Tooltip`、`Select`、`TextField` 等），以及本地化日期/时间输入组件（`PrismDatePicker`、`PrismTimePicker`、`PrismDateTimePicker`、`datePickerEnUS`、`datePickerRuRU`）。

从 `@omnitron-dev/prism/ui` 导出的 `Select` 和 `TextField`（带 `select` 属性）对 MUI 原语进行了包装，使得在关闭下拉菜单后立即重新打开时，无需重新挂载字段即可将漫游焦点（roving focus）重置到当前选中的选项。这两个包装组件均保留了 `native`、自定义 `slots.select`、`MenuProps.slots.list` 以及主题级别的 `MuiTextField.defaultProps.slots.select` / `MuiMenu.defaultProps.slots.list` 覆盖配置。

`Button`、`Chip` 和 `TextField` 的主题覆盖配置均通过 `pxToRem` / `rem` 单位进行缩放——包括按钮字号、图标尺寸、`circle`/`square` 形状、纸片（Chip）高度（根节点设置 `minHeight: 'calc(1lh + 2px)'`，以及不使用固定 px 的 `.MuiChip-labelSmall`/`Medium` 收缩覆盖项的可缩放 MUI 标签）、输入框行框、内边距、标签外边距，以及收缩状态下描边标签缺口的变换——从而确保在紧凑和标准密度下，即使浏览器文字缩放至 200%，标签和输入值依然清晰可读且不被裁剪。

## 应用图标族 {#application-icon-families}

来自 `@omnitron-dev/prism/icons` 的 `PrismIconProvider` 为布局、编辑器、图形以及 MUI 插槽（包括 Portal）提供了一套语义化图标集（`@omnitron-dev/prism/icons` 还导出了 `createPrismIcon`、`DuotoneIcon`、`selectPrismIcons`、`ThemeModeIcon`、`ThemePickerIcon`［用于外观菜单触发器的 `themePicker` 插槽，区别于模式选项］、`CameraIcon`［`camera` 插槽］，以及超过 45 个具名语义图标，例如 `AddIcon`、`SearchIcon` 和 `PanelCollapseIcon`）。它的 `icons` prop 接收一个部分 `PrismIconSet`，并按渲染的插槽延迟解析覆盖项（校验 React 组件、`forwardRef`、`memo` 和 `lazy` 包装器，且在 SSR 期间不会调用加载器）；缺失的插槽会保留父级或内置图标。可以使用 `selectPrismIcons(profile, names)` 选取经过校验的图标插槽子集以实现按页选择性打包（遇到未知插槽或无效组件时会抛出 `TypeError`），使用 `Record<PrismIconName, PrismIconComponent>` 在编译期覆盖每个插槽，并使用 `prismIconNames` 枚举所有插槽。传入的组件接收 `SvgIconProps`，转发 SVG ref，并保留 MUI 的无障碍语义。

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';
import { PrismThemeProvider } from '@omnitron-dev/prism/ui';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

图标图形资源及其授权由应用自身提供。该 provider 不会拉取图标，也不会替换已渲染的 DOM。组件级 MUI 插槽和显式传入的图标 prop 优先级更高；嵌套的 provider 会继承外层图标集。

## 另请参阅 {#see-also}

- [组件目录](./components.md) — 通过这些令牌应用主题的组件
- [布局](./layouts.md) — `<DashboardLayout>` 会读取密度设置
- [Hooks 目录](./hooks-catalog.md) — `useSettingsStore` 与主题感知 Hooks
- [MUI v9 主题文档](https://mui.com/material-ui/customization/theming/) — 底层基础
