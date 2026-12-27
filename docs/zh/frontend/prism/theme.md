---
sidebar_position: 7
id: "zh/frontend/prism/theme"
slug: "/zh/docs/frontend/prism/theme"
title: "主题"
description: "调色板、排版、阴影、深色模式与预设主题。"
locale: "zh"
canonicalId: "frontend/prism/theme"
canonicalSha256: "0b0d9e12ae050b04"
---

# 主题 {#theme}

Prism 的主题基于 MUI v9 主题并加以扩展（包括自定义阴影、密度令牌、品牌预设以及运行时主色覆盖）。工厂函数 `createPrismTheme` 可通过少量高层选项构建出一个完整的 MUI 主题。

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

> 大多数应用无需直接调用 `createPrismTheme`——`<PrismProvider>` 会自动根据设置存储为您构建主题。仅当需要在 React 之外的环境（如 SSR、Storybook、测试）中生成主题时，才需要直接调用该工厂函数。

## 调色板 {#palette}

`createPrismTheme` 不接收原生的 MUI `palette` 对象。相反，您只需选择 `preset` 并（可选）指定 `primaryColor`，Prism 就会为您构建完整的调色板——包括浅色/深色配色方案和通道变体。生成的 `theme.palette` 是一个标准的 MUI 调色板：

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

要设置品牌主色，请传入 `primaryColor: '#7c4dff'`——Prism 会自动推导出浅色/深色色阶及对比文本色。如需更深度的定制，可通过 `overrides` 选项透传原生 MUI 配置（`createPrismTheme({ overrides: { palette: { … } } })`）。

### 语义化颜色令牌 {#semantic-colour-tokens}

请避免在应用代码中硬编码十六进制色值——应使用主题令牌：

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

这样可以确保深色模式自动生效，并让您无需修改组件代码即可轻松换肤。

### 高可读性状态表面 {#readable-status-surfaces}

标准和柔和风格的警告框（alert）、柔和风格标签（chip）与柔和风格徽标（label）共用同一套对比度策略。Prism 会将语义色调与其叠加在 `background.paper` 之上的半透明填充色进行合成比对，并优先选择对比度至少达到 4.5:1 的色调。该机制会保留颜色令牌并同时生成两种配色方案规则，因此自定义 CSS 变量前缀和实时浅色/深色模式切换均可继续正常运作。这也涵盖在 `PrismProvider` 或 `createPrismTheme` 下直接使用的 MUI `Alert` 和 `Chip`。

自定义调色板既可以使用常规的 MUI 色调角色，也可以使用 Prism 的反转深色色阶。当所提供的色调均不可读，或某种颜色只能由浏览器解析时，Prism 会采用 `text.primary`。反转标签则使用主题的白色表面和灰色文本作为回退方案。对于浏览器解析的颜色、自定义父级背景以及应用层 `sx` 覆盖样式，仍需在最终 UI 中进行对比度检查；该计算假设半透明填充下方为不透明的 `background.paper`。

警告框的 `color` 会覆盖其外观样式，而 `severity` 仍用于决定其语义和图标。例如，`<Alert severity="warning" color="error">` 会使用错误（error）调色板并搭配警告图标。请同时使用文字和颜色来清晰传达状态。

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

通过 `<Typography>` 或 `sx` 应用排版样式：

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

约定：请使用间距单位（`p: 2`）而非像素值（`p: '16px'`），以保持界面节奏一致且易于调整。

## 形状与阴影 {#shape--shadows}

通过 `borderRadius` 选项（以 px 为单位的数值）设置基础圆角——例如 `createPrismTheme({ borderRadius: 8 })`。该值会作为 `theme.shape.borderRadius` 暴露在生成的 MUI 主题上。阴影会自动为您生成：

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

Prism 会编译两种 MUI 配色方案。组件应使用 CSS 变量表示颜色，并使用 `theme.applyStyles('dark', styles)` 编写特定配色方案的样式规则；不应通过 `theme.palette.mode` 来决定渲染样式。

`PrismProvider` 支持三种明确的所有权模型：

| 所有者 | Provider 配置 | 更新偏好设置 |
| --- | --- | --- |
| 应用设置 | 不传 mode 相关属性 | `usePrismContext().setMode()` 或设置存储 |
| 父组件 | `mode` 和 `onModeChange` | 父组件更新受控属性 |
| 网站偏好 | `modeStorageKey` 与可选的 `defaultMode` | `usePrismContext().setMode()`；原生 MUI 会对其进行持久化与同步 |

切勿将 `mode` 与 `modeStorageKey` 混用。受控模式下的选择永远不会写入全局 Prism 设置存储。偏好设置的可选值为 `light`、`dark` 或 `system`；`theme.palette.mode` 则是解析后的实际调色板模式。`toggleMode()` 会切换到相反的解析后调色板，而 `setMode('system')` 则会恢复对操作系统主题的跟随。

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

Prism 0.4.13 为 `PrismProvider` 新增了 `appearance` 属性。当用户希望在点击 **Save** 之前先预览颜色、对比度、预设或字体大小的更改时，可以使用该属性。将草稿保存在表单中，仅传入正在预览的字段；若同时预览浅色或深色模式，则另行传入 `mode`。点击 **Cancel** 会清除草稿并恢复已保存的外观配置。重新加载页面同样会丢弃草稿。

若要保存远程偏好设置，请等待服务端接受草稿后，再调用 `useSettingsStore.getState().updateSettings(values)` 应用已确认的值。如果保存失败，请保留草稿以便重试。受控 `mode` 和 `appearance` 均已在发布的 Prism 0.4.13 包中提供。[Provider 实现](https://github.com/omnitron-dev/omni/blob/4b113978b5f41a7a4702823cfa313930923439ee/packages/prism/src/core/provider.tsx)

### 防止错误主题闪烁（SSR） {#flash-of-wrong-theme-prevention-ssr}

发布的 Prism 0.4.12 包同时包含 `PrismThemeScript` 与 `modeStorageKey`。

请在服务端布局和客户端组件树中使用相同的 Provider 配置。在可见内容之前渲染 `PrismThemeScript`。它内部使用 MUI 的 `InitColorSchemeScript` 以及 Provider 实际使用的选择器；请勿额外添加独立的站点引导脚本、storage 监听器或 CSS 调色板。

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

两种调色板都会包含在静态 HTML 中。这段精简的初始化脚本会在 React 加载之前选中已保存的偏好设置。显式指定的 `system` 默认值还会输出一段 CSS 媒体查询回退规则，以兼顾无 JavaScript 或无存储访问权限的阅读环境。显式的浅色/深色偏好与强制模式具有更高优先级。该脚本支持传入 CSP `nonce`；若在 Provider 之外渲染，请传入匹配的 `attribute`。

在诸如 Lumen 等样式收集渲染器中，Prism 还会为标准的类选择器或数据属性选择器提供一条低优先级的画布规则。当调色板背景为字面量色值时，浏览器可在外部 CSS 到达前就绘制出已保存的模式。若背景色以 CSS 变量表示，则仍需要其变量定义先就位。请在 script 和 style 的 CSP 策略中同时允许相同的 nonce。站点自身的样式会覆盖该默认规则并优先生效。

如需验证首帧绘制效果，请在系统使用浅色模式时选择深色模式，延迟外部 CSS 加载并刷新页面。在第一个客户端模块运行前检查文档背景。随后反转偏好设置并重复测试，最后再选择 System 进行测试。

对于应用级调色板，可传入 `themeOverrides={({ mode }) => ({ palette: ... })}`。主题工厂会对**两种**具体模式分别求值该回调函数，而不会传入 `system`。请保持通用排版和组件定义与该回调的 `mode` 参数无关。组件样式应使用 `theme.vars` 和 `theme.applyStyles()`，从而保证服务端与客户端初始标记保持一致。

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## 预设 {#presets}

针对常见视觉风格预先调优的调色板。通过 `preset` 选项按名称选用：

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

可用的预设（`PRESET_NAMES`）包括：`default-light`、`default-dark`、`luxury`、`arctic`、`nature`、`ember`、`dracula`、`midnight`、`retro`、`minimal`。每个预设都提供成对的浅色和深色调色板，其视觉风格不会覆盖所选的颜色模式。选定预设后，可在其基础上叠加 `primaryColor`、`borderRadius` 和 `density`。

## 密度 {#density}

三种密度配置可联动调整间距、排版与控件尺寸：

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

表格、列表、表单和对话框会自动响应密度变化，非常适合信息密集型的管理后台界面。

## 混入（Mixins） {#mixins}

可复用的样式辅助工具（多数为返回 `CSSObject` 的函数，可直接展开到 `sx` 中）：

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
| `bgBlur({ blur, color })` | 背景模糊（磨砂玻璃效果） |
| `borderGradient({ color, borderWidth, borderRadius })` | 渐变边框 |
| `maxLine({ lines, lineHeight })` | 多行文本截断并显示省略号 |
| `scrollbarStyles(theme, { autoHide: true })` | 原生主题化滚动条；在精细指针设备上悬停/聚焦时显示 |
| `hideScrollX` / `hideScrollY` | 隐藏滚动条的容器样式（对象形式） |

（此外还按名称导出了独立的滚动条与文本截断辅助工具：`customScrollbarMixin`、`hideScrollbarMixin`、`textEllipsisMixin`、`multiLineEllipsisMixin`、`glassMixin`、`focusRingMixin`。）

## 组件主题覆盖 {#components-theme-overrides}

通过 `overrides` 选项传入原生 MUI 组件样式覆盖配置：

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

适用于强制推行项目级规范（例如“所有按钮均为 contained 样式，且不自动转为全大写”）。

## CSS 变量导出 {#css-variables-export}

对于 Prism Provider 周围的组件与 CSS，请直接使用 MUI 生成的变量，例如 `var(--prism-palette-primary-main)`。它们会自动跟随当前配色方案和配置的前缀，无需额外的主题生成器。

`generateCssVariables(theme, config)` 可将单个已解析的调色板投影为独立的变量字典，供非 MUI 使用方调用：

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

其返回值是一个对象，而非样式表字符串。在浏览器环境中，该 API 还会将投影结果写入文档。它不提供成对的 SSR 配色方案，也不能替代 `PrismThemeScript`；切勿将其作为 Provider 之外的第二个模式所有者运行。

## 反模式 {#anti-patterns}

- **在组件中硬编码十六进制颜色。** 请使用 `theme.palette.X` / `sx={{ color: 'primary.main' }}`，以便深色模式和主题切换正常生效。
- **到处使用 `px`。** 间距请使用间距单位，排版字号请使用相对单位 `rem`。
- **在组件树中放置多个 `<ThemeProvider>`。** 这会导致主题继承混乱以及重复的 snackbar 宿主容器。
- **为一次性颜色使用按组件定义的 `styled()`。** 一次性样式请优先使用 `sx`；复用模式再使用 `styled()`。
- **存在相互竞争的模式所有者。** 请在设置存储、受控父组件或原生网站持久化之间三选一；不要在站点侧额外添加存储或媒体查询监听器。
- **在 `styleOverrides` 中使用 `:not(:first-of-type)` / `:nth-of-type` 兄弟选择器。** MUI v9 已弃用旧的 of-type 选择器模式，转而使用显式的位置类名（如 `ToggleButtonGroup` 上的 `firstButton` / `middleButton` / `lastButton`，以及其他分组组件上的类似标记）。一旦使用方添加了包裹元素或 Fragment，of-type 形式就会静默失效；当不存在位置类名时，应使用基于子元素位置的选择器（`:first-child` / `:last-child` / `:nth-child`）作为通用替代方案。
- **在组件代码中使用 `forwardRef` 包装。** React 19 会自动通过 props 传递 `ref`——只需在 props 接口中声明 `ref?: Ref<HTMLElement>` 并直接使用即可。无需 `forwardRef`，也无需额外补充 `displayName`。

## 应用图标族 {#application-icon-families}

来自 `@omnitron-dev/prism/icons` 的 `PrismIconProvider` 可为布局、编辑器、图表以及包含 Portal 在内的 MUI 插槽提供语义化图标集。其 `icons` 属性接收部分 `PrismIconSet`；缺失的插槽会保留父级或内置图标。使用 `Record<PrismIconName, PrismIconComponent>` 可在编译期检查所有插槽的完整覆盖，使用 `prismIconNames` 可枚举全部图标名称。传入的组件需接收 `SvgIconProps`、转发 SVG 的 ref 并保留 MUI 的无障碍语义。

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

应用层负责提供并授权其图标素材。该 Provider 不会拉取远程图标，也不会替换已渲染的 DOM。组件级的 MUI 插槽和显式图标属性具有最高优先级；嵌套的 Provider 会继承外层的图标集。

## 另请参阅 {#see-also}

- [组件目录](./components.md) — 使用上述令牌定制主题的组件
- [布局](./layouts.md) — `<DashboardLayout>` 会读取密度配置
- [Hooks 目录](./hooks-catalog.md) — `useSettingsStore` 及主题感知 Hooks
- [MUI v9 主题文档](https://mui.com/material-ui/customization/theming/) — 底层基础架构
