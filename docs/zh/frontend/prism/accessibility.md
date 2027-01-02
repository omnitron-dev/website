---
id: "zh/frontend/prism/accessibility"
slug: "/zh/docs/frontend/prism/accessibility"
title: "无障碍"
description: "使用 Prism 进行视觉模拟、键盘交互与无障碍界面组合。"
locale: "zh"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "360d51da6d1ec533"
---

# 无障碍 {#accessibility}

Prism 的无障碍子路径导出了**视觉模拟**工具：`VisionModeProvider`、`useVisionMode`、`getVisionModeStyles` 和 `VISION_MODE_OPTIONS`。通用的 ARIA、跳转链接、焦点与键盘辅助工具位于 `@omnitron-dev/prism/core`（`SkipLink`、`srOnly`、`focusVisibleStyles`、`announceToScreenReader`、`ARIA_LABELS`、`generateAriaId`、`combineAriaDescribedBy`、`getAriaExpanded`、`handleListKeyDown` 和 `useOverlayFocusReturn`）。组件的无障碍性还取决于应用所提供的标签、语义与焦点行为。

## 模拟色彩感知 {#simulate-colour-perception}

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

支持的模式包括 `normal`、`protanopia`、`deuteranopia`、`tritanopia` 和 `achromatopsia`。该 Hook 还暴露了 `toggle`、`reset` 和 `isFiltered`。Provider 会安装 SVG 滤镜并全局应用所选模式。请在开发或预览界面中使用它，并提供可见的重置控件。

| Provider 选项 | 含义 |
| --- | --- |
| `defaultMode` | 无已持久化偏好优先时的初始模式 |
| `storageKey` | 持久化键名；默认为 `prism-vision-mode` |
| `disablePersistence` | 启动时不读取或写入已存储的偏好设置 |
| `attributeName` | 用于应用滤镜的属性名；默认为 `data-vision` |

视觉模拟有助于发现依赖颜色区分的设计，但它无法测量对比度、确认合规性，也不能替代键盘和辅助技术测试。

## 组合无障碍界面 {#compose-accessible-screens}

| 界面元素 | 应用职责 |
| --- | --- |
| 仅图标操作 | 提供清晰的无障碍名称（例如 `aria-label`）；使用 [`iconFocusRingProps`](./theme.md#mixins) 实现紧凑的圆形图标焦点环 |
| 输入控件 | 关联标签与描述信息；将校验错误提示关联至对应字段 |
| 对话框与抽屉 | 验证初始焦点、Escape 键行为以及焦点恢复 |
| 表格与数值对比 | 保留表头；暴露排序状态，使用 `selectionLabels` 本地化 `AdminDataTable` 复选框，提供稳定的行键（`rowKey` 或 `row.id`）以便 `AdminDataTable` 在后台 `refreshing` 更新期间暂存并恢复键盘焦点，并使用 [`ComparisonScale`](./components.md#table) 进行共享量程的数值对比 |
| 交互目标与禁用控件 | 面包屑链接强制采用 `24 × 24` px 点击目标；不可用的 `Editor` 工具栏操作会真正禁用并在 Tab 键顺序中跳过；对装饰性的 [`MapMarker`](./maps.md#mapmarker) 标签设置 `interactive={false}` 以应用 `inert` |
| 异步结果 | 提供加载中、空状态和失败状态；播报有意义的状态变化 |
| 状态颜色 | 除颜色外，同时提供文字或图标形状加以区分 |
| 动效 | 尊重减少动态效果（reduced-motion）偏好 |

从底层控件的原生语义出发，避免用可点击的 `div` 替代按钮。自定义渲染器和插槽（slot）可能会移除默认组件所提供的语义，因此务必测试最终组合后的结果。

## 菜单与弹出层 {#menus-and-popovers}

在 `createPrismTheme` 或 `PrismProvider` 下，当 `open` 变为 `false` 时，菜单、Select 下拉框和弹出层（popover）会立即释放指针输入。它们的退出动画可能仍在 DOM 中继续完成，但对相邻控件的下一次点击会立即生效。打开的浮层会保留 MUI 的点击外部关闭行为、键盘导航和焦点恢复。在对话框内关闭菜单后，父级对话框仍保持模态状态。

保持触发器处于挂载状态并为其提供无障碍名称。使用原生的 Escape 键和焦点恢复行为；为配合动画而禁用这些行为可能会让键盘用户陷入无法操作的状态。Prism 的 `Select`、`TextField`（配合 `select`）、`Field.Select` 以及表格分页菜单还会在快速按下 Escape 键并重新打开时，将菜单内的移动焦点重置到已选选项，而无需重新挂载字段。如果交互需要立即在视觉上移除浮层，从 `@omnitron-dev/prism/ui` 导出的 MUI `Menu` 可通过其常规公共 API 接收 `transitionDuration={{ exit: 0 }}`。

请测试选择后的首次点击、立即重新打开、按下 Escape 键后再按 Tab 键，以及对话框内的菜单。在动画结束前不断重试被阻塞点击的测试可能会掩盖首次点击丢失的问题。

## 验证流程 {#verification-loop}

仅使用 Tab、Shift+Tab、Enter、Space 和 Escape 键浏览具有代表性的界面。在两种主题下检查可见焦点状态，然后测试页面缩放与窄视口。运行仓库中的 `pnpm -F @omnitron-dev/prism test:a11y` 测试套件以验证其测试应用，并为你自己的界面添加相应检查。有关组件级示例，请参阅 [React 测试](../../testing/react.md)。
