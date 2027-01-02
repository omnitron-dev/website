---
id: "zh/frontend/prism/accessibility"
slug: "/zh/docs/frontend/prism/accessibility"
title: "无障碍访问"
description: "使用 Prism 进行视觉模拟、键盘交互与无障碍页面组合。"
locale: "zh"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "5ff5bc6cf3dbbde0"
---

# 无障碍访问 {#accessibility}

Prism 的无障碍子路径导出了**视觉模拟**工具：`VisionModeProvider`、`useVisionMode`、`getVisionModeStyles` 和 `VISION_MODE_OPTIONS`。通用的 ARIA、跳转链接、焦点及键盘辅助工具位于 `@omnitron-dev/prism/core`（包括 `SkipLink`、`srOnly`、`focusVisibleStyles`、`announceToScreenReader`、`ARIA_LABELS`、`generateAriaId`、`combineAriaDescribedBy`、`getAriaExpanded`、`handleListKeyDown` 和 `useOverlayFocusReturn`）。组件的无障碍能力同样取决于应用层提供的标签、语义以及焦点行为。

## 模拟色觉感知 {#simulate-colour-perception}

```tsx
import {
  VisionModeProvider, useVisionMode, VISION_MODE_OPTIONS,
  type VisionMode,
} from '@omnitron-dev/prism/accessibility';

function VisionSelector() {
  const { mode, setMode } = useVisionMode();
  return (
    <label>
      Vision simulation
      <select value={mode} onChange={(event) => setMode(event.target.value as VisionMode)}>
        {VISION_MODE_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
    </label>
  );
}

export function Preview() {
  return (
    <VisionModeProvider defaultMode="normal" disablePersistence>
      <VisionSelector />
      <p>Review your application controls in each mode.</p>
    </VisionModeProvider>
  );
}
```

支持的模式包括 `normal`、`protanopia`、`deuteranopia`、`tritanopia` 和 `achromatopsia`。该 Hook 还暴露了 `toggle`、`reset` 和 `isFiltered`。Provider 会挂载 SVG 滤镜并将所选模式全局应用到页面中。建议将其用于开发或预览界面，并提供可见的重置控件。

| Provider 选项 | 含义 |
| --- | --- |
| `defaultMode` | 无持久化偏好设置覆盖时的初始模式 |
| `storageKey` | 持久化存储键名；默认为 `prism-vision-mode` |
| `disablePersistence` | 启动时不读取也不写入已存储的偏好设置 |
| `attributeName` | 用于应用滤镜的属性名；默认为 `data-vision` |

视觉模拟有助于发现依赖颜色的区分方式，但它无法测量对比度、判定标准符合性，也不能替代键盘与辅助技术测试。

## 组合无障碍页面 {#compose-accessible-screens}

| 界面场景 | 应用层职责 |
| --- | --- |
| 仅图标操作 | 提供清晰的无障碍名称（例如 `aria-label`）；使用 [`iconFocusRingProps`](./theme.md#mixins) 实现紧凑的圆形图标焦点环 |
| 输入控件 | 关联标签与描述信息；将校验错误绑定到对应字段 |
| 对话框与抽屉 | 验证初始焦点、Escape 键行为及焦点恢复；临时 `Drawer` 会根据可见 `title` 自动关联 `aria-labelledby`，支持本地化的 `closeLabel`，强制使用 `44 × 44` px 的关闭按钮，并通过 `useOverlayFocusReturn` 接收有序的 `fallbackFocusRef` 数组（同时检查 `visualViewport`、裁剪滚动容器和粘性定位遮挡） |
| 表格与对比视图 | 保留表头结构；暴露排序状态，通过 `selectionLabels` 本地化 `AdminDataTable` 复选框文本；当行详情抽屉需要在刷新或空状态切换后维持持久化焦点回退时传入 `viewportRef`；提供稳定的行键（`rowKey` 或 `row.id`），使 `AdminDataTable` 在后台 `refreshing` 更新、行展开/排序（扁平同级 `detail:` 行）、表头控件禁用、批量操作消失以及分页切换（包括页面变空的情况）期间保持键盘焦点与未保存的单元格编辑内容；依赖被裁剪 `:focus-visible` 控件的自动水平滚动显现以及在 200% 文本缩放下通过 `scrollMarginBlock` 实现批量操作换行；对于共享范围的数值对比，请使用 [`ComparisonScale`](./components.md#table) |
| 交互目标与禁用控件 | 面包屑链接强制保持 `24 × 24` px 的点击目标；可滚动 `Tabs` 使用内嵌焦点轮廓（`outlineOffset: -4`），并在焦点移至其他位置时取消延迟的关闭焦点恢复；当 `busy` 或 `disabled` 禁用了当前聚焦的操作按钮时，`ConfirmDialog` 会将焦点移至 `[role="dialog"]`，确保 `Escape` 键作用域留在对话框内；`FilterToolbar` 在布尔筛选标签上暴露 `aria-pressed`，并在数值范围控件上使用 `<fieldset>`/`<legend>` 界定边界；`DurationPicker` 在高倍缩放下会对较长的译后单位标签自动换行，并通过 `onValidityChange` 和 `role="alert"` 报告无效草稿；`CountrySelect` 对每个国家/地区仅播报一次，同时将装饰性国旗图标排除在无障碍树之外，而独立的 `FlagIcon` 在图片加载失败的回退状态下仍保留 `role="img"` + `aria-label`；不可用的 `Editor` 工具栏操作会真正处于禁用状态并在 Tab 顺序中跳过；在装饰性 [`MapMarker`](./maps.md#mapmarker) 标签上设置 `interactive={false}` 以应用 `inert` 属性 |
| 异步结果 | 提供加载中、空状态和失败状态；对有意义的状态变化进行无障碍播报 |
| 状态颜色 | 除颜色外，同时包含文本或不同形状的图标 |
| 动效 | 遵循减弱动画偏好设置（在 `prefers-reduced-motion: reduce` 下，`FormAlert` 的 `autoScroll` 会切换为 `'instant'`，临时 `Drawer` 会使用 `transitionDuration={0}`） |

从底层控件本身的语义出发，避免用可点击的 `div` 替代按钮。自定义渲染器和插槽可能会移除默认组件提供的语义信息，因此请务必测试最终组合后的组件。

## 菜单与弹出层 {#menus-and-popovers}

在 `createPrismTheme` 或 `PrismProvider` 下，当 `open` 变为 `false` 时，菜单、Select 下拉框和弹出层会立即释放指针输入。它们的退出动画仍可能在 DOM 中继续完成，但用户紧接着对相邻控件发起的下一次点击会立即生效。处于打开状态的浮层会保留 MUI 的点击外部关闭行为、键盘导航以及焦点恢复机制。关闭对话框内部的菜单时，父级对话框仍保持模态状态。

请保持触发元素处于挂载状态，并为其提供无障碍名称。应保留原生的 Escape 关闭与焦点恢复行为；若为迁就动画而禁用这些行为，可能会导致键盘用户陷入焦点困境。Prism 的 `Select`、`TextField`（带 `select` 属性）、`Field.Select`、`DurationPicker` 单位选择器以及表格分页菜单在快速按下 Escape 后立即重新打开时，无需重新挂载字段即可将菜单内的漫游焦点重置回当前选中项。在 `AdminDataTable` 中，如果有正在打开的门户（portalled）每页行数菜单被数据读取操作打断，该菜单会立即关闭。如果某项交互需要界面元素在视觉上立即消失，从 `@omnitron-dev/prism/ui` 导出的 MUI `Menu` 支持通过其常规公开 API 传入 `transitionDuration={{ exit: 0 }}`。

请重点测试选择后的首次点击、立即重新打开、按下 Escape 后紧接 Tab 键操作，以及对话框内的菜单交互。如果在测试中反复重试被阻塞的点击直到动画结束，可能会掩盖首次点击丢失的问题。

## 验证流程 {#verification-loop}

仅使用 Tab、Shift+Tab、Enter、Space 和 Escape 键遍历具有代表性的页面。在两种主题下检查可见焦点指示器，随后测试页面缩放及窄视口布局。运行仓库中的 `pnpm -F @omnitron-dev/prism test:a11y` 测试套件以验证其测试应用，并为你自己的页面添加相应的无障碍检查。组件级测试示例请参阅 [React 测试](../../testing/react.md)。
