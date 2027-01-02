---
id: "zh/frontend/prism/accessibility"
slug: "/zh/docs/frontend/prism/accessibility"
title: "无障碍"
description: "使用 Prism 进行视觉模拟、键盘交互和无障碍界面构建。"
locale: "zh"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "caa8a2526259d517"
---

# 无障碍 {#accessibility}

Prism 的无障碍子路径导出了**视觉模拟**工具：`VisionModeProvider`、`useVisionMode`、`getVisionModeStyles` 和 `VISION_MODE_OPTIONS`。通用的 ARIA、跳转链接（skip-link）、焦点和键盘辅助工具位于 `@omnitron-dev/prism/core`（包括 `SkipLink`、`srOnly`、`focusVisibleStyles`、`announceToScreenReader`、`ARIA_LABELS`、`generateAriaId`、`combineAriaDescribedBy`、`getAriaExpanded`、`handleListKeyDown` 和 `useOverlayFocusReturn`）。组件的无障碍性还取决于应用所提供的标签、语义和焦点行为。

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

支持的模式包括 `normal`、`protanopia`、`deuteranopia`、`tritanopia` 和 `achromatopsia`。该 Hook 还暴露了 `toggle`、`reset` 和 `isFiltered`。Provider 会安装 SVG 滤镜并在全局应用所选模式。请在开发或预览界面中使用它，并提供可见的重置控件。

| Provider 选项 | 含义 |
| --- | --- |
| `defaultMode` | 当没有优先的持久化偏好设置时的初始模式 |
| `storageKey` | 持久化键名；默认为 `prism-vision-mode` |
| `disablePersistence` | 启动时不读取也不写入已存储的偏好设置 |
| `attributeName` | 用于滤镜的属性名；默认为 `data-vision` |

视觉模拟有助于发现依赖颜色进行区分的问题。但它不会测量对比度、验证标准合规性，也不能替代键盘和辅助技术测试。

## 构建无障碍界面 {#compose-accessible-screens}

| 界面场景 | 应用职责 |
| --- | --- |
| 仅图标操作 | 提供清晰的无障碍名称，例如 `aria-label`；使用 [`iconFocusRingProps`](./theme.md#mixins) 实现紧凑的圆形图标焦点环 |
| 输入框 | 关联标签与描述信息；将校验错误提示关联到对应字段 |
| 对话框与抽屉 | 验证初始焦点、Escape 键行为和焦点恢复；临时 `Drawer` 会根据可见 `title` 自动绑定 `aria-labelledby`，支持本地化的 `closeLabel`，强制设置 `44 × 44` px 的关闭按钮，并通过 `useOverlayFocusReturn` 接收有序的 `fallbackFocusRef` 数组（会检查 `visualViewport`、裁剪滚动容器以及吸顶元素遮挡） |
| 表格与对比视图 | 保留表头结构；暴露排序状态，使用 `selectionLabels` 本地化 `AdminDataTable` 复选框，当行详情抽屉需要在刷新或空状态之间保持持久化焦点回退时传入 `viewportRef`，提供稳定的行键（`rowKey` 或 `row.id`），使 `AdminDataTable` 能在后台 `refreshing` 更新（包括已展开的带键详情行内部）和分页切换（包括变为空白的页面）过程中保留键盘焦点，依托被裁剪 `:focus-visible` 控件的自动水平滚动展示以及在 200% 文本缩放下自动换行的批量操作栏，并使用 [`ComparisonScale`](./components.md#table) 进行共享范围的数值对比 |
| 交互目标与禁用控件 | 面包屑链接强制要求 `24 × 24` px 的点击目标；可滚动的 `Tabs` 使用内嵌焦点轮廓（`outlineOffset: -4`），并在焦点移至他处时取消延迟的关闭焦点恢复；当 `busy` 或 `disabled` 禁用了当前聚焦的操作按钮时，`ConfirmDialog` 会将焦点移至 `[role="dialog"]`，以确保 `Escape` 仍作用于对话框内部；`FilterToolbar` 在布尔筛选标签上暴露 `aria-pressed`，并在数值范围上使用 `<fieldset>`/`<legend>` 边界；`DurationPicker` 通过 `onValidityChange` 和 `role="alert"` 报告无效草稿；不可用的 `Editor` 工具栏操作会真正处于禁用状态并在 Tab 顺序中跳过；在装饰性的 [`MapMarker`](./maps.md#mapmarker) 标签上设置 `interactive={false}` 以应用 `inert` 属性 |
| 异步结果 | 提供加载中、空状态和失败状态；播报有意义的状态变化 |
| 状态颜色 | 除颜色外，还应同时提供文本或图标形状 |
| 动效 | 尊重减弱动态效果的偏好设置（在 `prefers-reduced-motion: reduce` 下，`FormAlert` 的 `autoScroll` 会切换为 `'instant'`，临时 `Drawer` 会使用 `transitionDuration={0}`） |

从底层控件本身的语义出发，避免用可点击的 `div` 替代按钮。自定义渲染器和插槽（slot）可能会移除默认组件提供的语义，因此请务必测试最终组合后的结果。

## 菜单与弹出层 {#menus-and-popovers}

在 `createPrismTheme` 或 `PrismProvider` 下，当 `open` 变为 `false` 时，菜单、Select 下拉列表和弹出层（popover）会立即释放指针输入。它们的退出动画可能仍在 DOM 中继续执行完毕，但随后对相邻控件的点击会立即生效。打开状态的浮层会保留 MUI 的点击外部关闭（click-away）行为、键盘导航和焦点恢复功能。关闭对话框内的菜单后，父级对话框仍保持模态状态。

请保持触发器处于挂载状态，并为其提供无障碍名称。使用原生的 Escape 键和焦点恢复行为；若为了迁就动画而禁用这些行为，可能会让键盘用户陷入无法操作的状态。Prism 的 `Select`、`TextField`（带 `select` 属性）、`Field.Select`、`DurationPicker` 单位选择器以及表格分页菜单，在快速按下 Escape 并重新打开时，无需重新挂载字段即可将菜单内的漫游焦点（roving focus）重置到已选选项。在 `AdminDataTable` 中，如果有读取操作中断了当前交互，任何已打开的 Portal 挂载式每页行数菜单都会立即关闭。如果某种交互需要视觉上立即移除，从 `@omnitron-dev/prism/ui` 导出的 MUI `Menu` 可通过其常规公开 API 接收 `transitionDuration={{ exit: 0 }}`。

请测试选择后的首次点击、立即重新打开、按下 Escape 后再按 Tab，以及对话框内的菜单。在动画结束前不断重试被阻塞点击的测试，可能会掩盖首次点击丢失的问题。

## 验证流程 {#verification-loop}

仅使用 Tab、Shift+Tab、Enter、Space 和 Escape 键遍历一个具有代表性的界面。检查两种主题下的可见焦点样式，然后测试页面缩放和窄视口下的表现。为测试应用运行仓库中的 `pnpm -F @omnitron-dev/prism test:a11y` 测试套件，并为你自己的界面添加相应的检查。有关组件级测试示例，请参阅 [React 测试](../../testing/react.md)。
