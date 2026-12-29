---
id: "zh/frontend/prism/accessibility"
slug: "/zh/docs/frontend/prism/accessibility"
title: "无障碍访问"
description: "使用 Prism 进行视觉模拟、键盘交互与无障碍界面组合。"
locale: "zh"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "aebb3284f0d9240b"
---

# 无障碍访问 {#accessibility}

Prism 的无障碍子路径导出了**视觉模拟**工具：`VisionModeProvider`、`useVisionMode`、`getVisionModeStyles` 和 `VISION_MODE_OPTIONS`。通用的 ARIA、跳转链接、焦点及键盘辅助工具位于 `@omnitron-dev/prism/core`（包括 `SkipLink`、`srOnly`、`focusVisibleStyles`、`announceToScreenReader`、`ARIA_LABELS`、`generateAriaId`、`combineAriaDescribedBy`、`getAriaExpanded`、`handleListKeyDown` 以及 `useOverlayFocusReturn`）。组件的无障碍表现同样取决于应用程序所提供的标签、语义和焦点行为。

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

支持的模式包括 `normal`、`protanopia`、`deuteranopia`、`tritanopia` 和 `achromatopsia`。该 Hook 还暴露了 `toggle`、`reset` 和 `isFiltered`。Provider 会挂载 SVG 滤镜并全局应用所选模式。请在开发或预览界面中配合可见的重置控件使用。

| Provider 选项 | 含义 |
| --- | --- |
| `defaultMode` | 当没有已保存的偏好设置生效时使用的初始模式 |
| `storageKey` | 持久化存储键名；默认为 `prism-vision-mode` |
| `disablePersistence` | 启动时不读取也不写入已保存的偏好设置 |
| `attributeName` | 用于应用滤镜的属性名；默认为 `data-vision` |

视觉模拟有助于发现依赖颜色传达的区分信息，但它不会测量对比度、判定合规性，也不能替代键盘操作和辅助技术测试。

## 组合无障碍界面 {#compose-accessible-screens}

| 界面区域 | 应用程序职责 |
| --- | --- |
| 仅图标操作 | 提供清晰的无障碍名称（例如 `aria-label`）；使用 [`iconFocusRingProps`](./theme.md#mixins) 实现紧凑的圆形图标焦点环 |
| 输入框 | 关联标签与描述文本；将校验错误信息绑定到对应字段 |
| 对话框与抽屉 | 验证初始焦点位置、Escape 键行为以及焦点恢复 |
| 表格与对比 | 保留表头结构；暴露排序状态，通过 `selectionLabels` 本地化 `AdminDataTable` 复选框文本，并使用 [`ComparisonScale`](./components.md#table) 进行共享量程的数值对比 |
| 交互目标与禁用控件 | 面包屑链接强制保持 `24 × 24` 像素的点击区域；不可用的 `Editor` 工具栏操作会真正处于禁用状态并在 Tab 顺序中被跳过；在装饰性的 [`MapMarker`](./maps.md#mapmarker) 标签上设置 `interactive={false}` 以应用 `inert` |
| 异步结果 | 提供加载中、空状态和失败状态；对有意义的状态变化进行播报 |
| 状态颜色 | 除颜色外，还应配合文本或图标形状共同传达状态 |
| 动效 | 遵循系统减弱动态效果偏好 |

请优先使用底层控件的原生语义，避免用可点击的 `div` 替代按钮。自定义渲染器和插槽可能会移除默认组件提供的语义，因此请务必对最终组合后的界面进行测试。

## 菜单与弹出层 {#menus-and-popovers}

在 `createPrismTheme` 或 `PrismProvider` 下，当 `open` 变为 `false` 时，菜单、Select 下拉框和弹出层会立即释放指针输入。它们的退出动画可能仍在 DOM 中继续完成，但对相邻控件的下一次点击会立即生效。打开状态的浮层保留了 MUI 的外部点击关闭（click-away）行为、键盘导航和焦点恢复机制。关闭对话框内的菜单后，父级对话框仍保持模态状态。

请保持触发元素处于挂载状态并为其提供无障碍名称。保留原生的 Escape 键与焦点恢复行为；若为迁就动画而禁用这些行为，可能会使键盘用户受困。如果某个交互需要立即在视觉上移除浮层，从 `@omnitron-dev/prism/ui` 导出的 MUI `Menu` 可通过其常规公共 API 接收 `transitionDuration={{ exit: 0 }}`。

请测试选择后的首次点击、立即重新打开、按下 Escape 后紧接着按 Tab，以及对话框内的菜单交互。那种在动画结束前不断重试被阻塞点击的测试方式，可能会掩盖首次点击丢失的问题。

## 验证流程 {#verification-loop}

仅使用 Tab、Shift+Tab、Enter、Space 和 Escape 键在典型界面中完成导航。检查两种主题下的可见焦点样式，然后测试页面缩放与窄视口布局。运行仓库中针对测试应用的 `pnpm -F @omnitron-dev/prism test:a11y` 测试套件，并为你自己的页面补充相应检查。有关组件级示例，请参阅 [React 测试](../../testing/react.md)。
