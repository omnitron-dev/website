---
id: "zh/frontend/prism/accessibility"
slug: "/zh/docs/frontend/prism/accessibility"
title: "无障碍"
description: "使用 Prism 进行视觉模拟、键盘交互与无障碍组合。"
locale: "zh"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "1bebba442f335ccb"
---

# 无障碍 {#accessibility}

Prism 的无障碍子路径导出了**视觉模拟**工具：`VisionModeProvider`、`useVisionMode`、`getVisionModeStyles` 和 `VISION_MODE_OPTIONS`。通用的 ARIA、跳转链接、焦点和键盘辅助工具位于 `@omnitron-dev/prism/core`（包括 `SkipLink`、`srOnly`、`focusVisibleStyles`、`announceToScreenReader`、`ARIA_LABELS`、`generateAriaId`、`combineAriaDescribedBy`、`getAriaExpanded`、`handleListKeyDown` 和 `useOverlayFocusReturn`）。组件的无障碍支持还取决于应用所提供的标签、语义和焦点行为。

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

支持的模式包括 `normal`、`protanopia`、`deuteranopia`、`tritanopia` 和 `achromatopsia`。该 Hook 还暴露了 `toggle`、`reset` 和 `isFiltered`。Provider 会挂载 SVG 滤镜并将所选模式应用于全局。请在带有可见重置控件的开发或预览界面中使用它。

| Provider 选项 | 含义 |
| --- | --- |
| `defaultMode` | 在没有更高优先级的持久化偏好设置时使用的初始模式 |
| `storageKey` | 持久化存储键名；默认为 `prism-vision-mode` |
| `disablePersistence` | 启动时不读取也不写入已存储的偏好设置 |
| `attributeName` | 用于应用滤镜的属性名；默认为 `data-vision` |

视觉模拟有助于发现依赖颜色的视觉区分。它无法测量对比度、验证合规性，也不能替代键盘与辅助技术测试。

## 组合无障碍界面 {#compose-accessible-screens}

| 界面元素 | 应用职责 |
| --- | --- |
| 仅图标操作 | 提供清晰的无障碍名称（例如 `aria-label`）；使用 [`iconFocusRingProps`](./theme.md#mixins) 实现紧凑的圆形图标焦点环 |
| 输入控件 | 关联标签与描述信息；将校验错误关联到对应字段 |
| 对话框与抽屉 | 验证初始焦点、Escape 键行为以及焦点恢复 |
| 表格与数值对比 | 保留标题结构；暴露排序状态，通过 `selectionLabels` 本地化 `AdminDataTable` 复选框，提供稳定的行键（`rowKey` 或 `row.id`），以便 `AdminDataTable` 在后台 `refreshing` 更新期间（包括已展开的带键详情行内部）以及键盘分页切换期间（包括变为空的页面）暂存并恢复键盘焦点，并使用 [`ComparisonScale`](./components.md#table) 进行共享量程的数值对比 |
| 交互目标与禁用控件 | 面包屑链接强制要求 `24 × 24` px 点击目标；可滚动的 `Tabs` 使用内嵌焦点轮廓（`outlineOffset: -4`），确保焦点环在滚动容器两侧边缘不会被裁剪；当忙碌状态禁用操作按钮时，`ConfirmDialog` 会将焦点移至 `[role="dialog"]`，使 `Escape` 键仍作用于对话框内部；不可用的 `Editor` 工具栏操作会真正处于禁用状态并在 Tab 顺序中被跳过；为装饰性的 [`MapMarker`](./maps.md#mapmarker) 标签设置 `interactive={false}` 以应用 `inert` 属性 |
| 异步结果 | 提供加载中、空状态和失败状态；对有意义的状态变化进行播报 |
| 状态颜色 | 除颜色外，还需搭配文本或图标形状加以区分 |
| 动效 | 遵循减少动态效果（reduced-motion）的用户偏好 |

从底层控件的语义出发进行构建，避免用可点击的 `div` 替代按钮。自定义渲染器和插槽可能会移除默认组件提供的语义，因此请务必对最终组合后的界面进行测试。

## 菜单与弹出层 {#menus-and-popovers}

在 `createPrismTheme` 或 `PrismProvider` 下，当 `open` 变为 `false` 时，菜单、Select 下拉框和弹出层会立即释放指针输入。它们的退出动画可能仍在 DOM 中继续完成，但对相邻控件的下一次点击会立即生效。打开的浮层会保留 MUI 的点击外部关闭（click-away）行为、键盘导航以及焦点恢复机制。关闭对话框内的菜单后，父级对话框仍保持模态状态。

保持触发器处于挂载状态，并为其提供无障碍名称。使用原生的 Escape 键与焦点恢复行为；若为了迎合动画而禁用这些行为，可能会导致键盘用户陷入困境。Prism 的 `Select`、`TextField`（启用 `select` 时）、`Field.Select` 以及表格分页菜单在快速按 Escape 关闭后立即重新打开时，还会在不重新挂载字段的情况下将菜单内的漫游焦点重置到当前选中项。在 `AdminDataTable` 中，若数据读取中断了交互，任何已打开的传送（portalled）每页行数菜单都会立即关闭。如果某项交互需要在视觉上立即移除浮层，从 `@omnitron-dev/prism/ui` 导出的 MUI `Menu` 可通过其常规公开 API 接收 `transitionDuration={{ exit: 0 }}`。

请测试选择后的首次点击、立即重新打开、按 Escape 后再按 Tab，以及对话框内的菜单交互。那种在动画结束前不断重试被阻塞点击的测试，可能会掩盖首次点击丢失的问题。

## 验证闭环 {#verification-loop}

仅使用 Tab、Shift+Tab、Enter、Space 和 Escape 键浏览一个代表性页面。在两种主题下检查可见焦点样式，然后测试页面缩放和窄视口下的表现。运行仓库中面向测试应用的 `pnpm -F @omnitron-dev/prism test:a11y` 测试套件，并为你自己的页面补充检查项。有关组件级示例，请参阅[React 测试](../../testing/react.md)。
