---
id: "zh/frontend/prism/accessibility"
slug: "/zh/docs/frontend/prism/accessibility"
title: "无障碍"
description: "使用 Prism 实现视觉模拟、键盘交互与无障碍界面组合。"
locale: "zh"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "1aff8a8989a7b0ee"
---

# 无障碍 {#accessibility}

Prism 的无障碍子路径导出了**视觉模拟**工具：`VisionModeProvider`、`useVisionMode`、`getVisionModeStyles` 与 `VISION_MODE_OPTIONS`。通用的 ARIA、跳转链接、焦点及键盘辅助工具位于 `@omnitron-dev/prism/core`（`SkipLink`、`srOnly`、`focusVisibleStyles`、`announceToScreenReader`、`ARIA_LABELS`、`generateAriaId`、`combineAriaDescribedBy`、`getAriaExpanded`、`handleListKeyDown` 和 `useOverlayFocusReturn`）。组件的无障碍性同样取决于应用层提供的标签、语义与焦点行为。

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

可选模式包括 `normal`、`protanopia`、`deuteranopia`、`tritanopia` 和 `achromatopsia`。该 Hook 还暴露了 `toggle`、`reset` 与 `isFiltered`。Provider 会安装 SVG 滤镜并在全局应用所选模式。请在开发或预览界面中使用它，并提供可见的重置控件。

| Provider 选项 | 含义 |
| --- | --- |
| `defaultMode` | 当没有已持久化的偏好设置优先生效时的初始模式 |
| `storageKey` | 持久化键名；默认为 `prism-vision-mode` |
| `disablePersistence` | 启动时不读取也不写入已存储的偏好设置 |
| `attributeName` | 用于滤镜的属性名；默认为 `data-vision` |

模拟功能有助于发现依赖颜色进行区分的问题。它无法测量对比度、确立合规性，也不能替代键盘与辅助技术测试。

## 组合无障碍界面 {#compose-accessible-screens}

| 界面区域 | 应用层职责 |
| --- | --- |
| 纯图标操作 | 提供清晰的无障碍名称，例如 `aria-label` |
| 输入控件 | 关联标签与描述信息；将校验错误关联到对应字段 |
| 对话框与抽屉 | 验证初始焦点、Escape 键行为以及焦点恢复 |
| 表格 | 保留表头；暴露排序状态并为行内操作提供标签 |
| 异步结果 | 提供加载中、空状态与失败状态；播报有意义的状态变更 |
| 状态颜色 | 除颜色外，还需包含文本或图标形状 |
| 动效 | 尊重减少动态效果（reduced-motion）偏好设置 |

从底层控件的原生语义出发。避免用可点击的 `div` 替代按钮。自定义渲染器和插槽可能会移除默认组件所提供的语义，因此请对最终组合结果进行测试。

## 菜单与弹出层 {#menus-and-popovers}

在 `createPrismTheme` 或 `PrismProvider` 下，当 `open` 变为 `false` 时，菜单、Select 下拉框和弹出层会释放指针输入。它们的退出动画可能仍在 DOM 中执行完成，但随后对相邻控件的点击会立即生效。处于打开状态的浮层会保留 MUI 的点击外部关闭行为、键盘导航与焦点恢复机制。关闭对话框内的菜单时，父级对话框仍保持模态状态。

请保持触发元素处于挂载状态，并为其提供无障碍名称。使用原生的 Escape 键与焦点恢复行为；为配合动画而禁用这些行为可能会让键盘用户陷入无法离开的境地。当交互需要立即在视觉上移除元素时，从 `@omnitron-dev/prism/ui` 导出的 MUI `Menu` 可通过其常规公开 API 接收 `transitionDuration={{ exit: 0 }}`。

请测试选择后的首次点击、立即重新打开、按下 Escape 后再按 Tab，以及对话框内的菜单。如果测试代码在点击被阻塞时不断重试直到动画结束，可能会掩盖首次点击丢失的问题。

## 验证闭环 {#verification-loop}

仅使用 Tab、Shift+Tab、Enter、Space 和 Escape 键浏览一个代表性界面。在两种主题下检查可见焦点，然后测试缩放与窄视口。针对其测试应用运行仓库中的 `pnpm -F @omnitron-dev/prism test:a11y` 测试套件，并为你自己的界面补充检查。有关组件级示例，请阅读 [React 测试](../../testing/react.md)。
