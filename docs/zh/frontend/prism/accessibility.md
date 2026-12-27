---
id: "zh/frontend/prism/accessibility"
slug: "/zh/docs/frontend/prism/accessibility"
title: "无障碍"
description: "使用 Prism 进行视觉模拟、键盘交互与无障碍界面构建。"
locale: "zh"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "7ea2510cdfa788ee"
---

# 无障碍 {#accessibility}

Prism 的无障碍子路径导出了**视觉模拟**工具：`VisionModeProvider`、`useVisionMode`、`getVisionModeStyles` 和 `VISION_MODE_OPTIONS`。它并不导出通用的 ARIA 工具库。组件的无障碍性还依赖于应用自身提供的标签、语义和焦点行为。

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

可选模式包括 `normal`、`protanopia`、`deuteranopia`、`tritanopia` 和 `achromatopsia`。该 Hook 还暴露了 `toggle`、`reset` 和 `isFiltered`。Provider 会安装 SVG 滤镜并在全局应用所选模式。请在带有可见重置控件的开发环境或预览界面中使用它。

| Provider 选项 | 含义 |
| --- | --- |
| `defaultMode` | 当没有已保存的偏好设置优先生效时的初始模式 |
| `storageKey` | 持久化存储键名；默认为 `prism-vision-mode` |
| `disablePersistence` | 启动时不读取也不写入已存储的偏好设置 |
| `attributeName` | 用于应用滤镜的属性名；默认为 `data-vision` |

模拟功能有助于发现依赖颜色区分的界面差异。它无法测量对比度、证明合规性，也不能替代键盘及辅助技术测试。

## 构建无障碍界面 {#compose-accessible-screens}

| 界面元素 | 应用职责 |
| --- | --- |
| 纯图标操作 | 提供清晰的无障碍名称，例如 `aria-label` |
| 输入控件 | 关联标签与描述信息；将校验错误提示关联至对应字段 |
| 对话框与抽屉 | 验证初始焦点、Escape 键行为和焦点恢复 |
| 表格 | 保留表头；暴露排序状态并为行操作提供标签 |
| 异步结果 | 提供加载中、空状态和失败状态；播报有意义的变化 |
| 状态颜色 | 除颜色外，还应包含文本或图标形状 |
| 动效 | 遵循减少动态效果（reduced-motion）偏好设置 |

应从底层控件的语义出发，避免用可点击的 `div` 替代按钮。自定义渲染器和插槽可能会移除默认组件提供的语义，因此请对最终组合后的界面进行测试。

## 菜单与弹出层 {#menus-and-popovers}

在 `createPrismTheme` 或 `PrismProvider` 下，当 `open` 变为 `false` 时，菜单、Select 下拉框和弹出层会立即释放指针输入。它们的退出动画可能仍在 DOM 中完成，但紧接着点击相邻控件会立即生效。打开状态的浮层会保留 MUI 的外部点击（click-away）行为、键盘导航以及焦点恢复机制。关闭对话框内的菜单时，父级对话框仍会保持模态状态。

请保持触发器处于挂载状态，并为其提供无障碍名称。使用原生的 Escape 键与焦点恢复行为；为了配合动画而禁用这些行为，可能会导致键盘用户陷入操作困境。如果某项交互需要立即从视觉上移除，从 `@omnitron-dev/prism/ui` 导出的 MUI `Menu` 支持通过其常规公共 API 传入 `transitionDuration={{ exit: 0 }}`。

请测试选择后的首次点击、立即重新打开、按下 Escape 后按 Tab，以及对话框内的菜单。如果测试会在动画结束前重试被阻塞的点击，可能会掩盖首次点击丢失的问题。

## 验证闭环 {#verification-loop}

仅使用 Tab、Shift+Tab、Enter、Space 和 Escape 键浏览一个具有代表性的界面。在两种主题下检查可见焦点，然后测试缩放与窄视口场景。针对测试应用运行仓库中的 `pnpm -F @omnitron-dev/prism test:a11y` 测试套件，并为你自己的界面添加相应检查。有关组件级示例，请参阅[React 测试](../../testing/react.md)。
