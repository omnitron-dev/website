---
sidebar_position: 12
id: "zh/frontend/prism/research"
slug: "/zh/docs/frontend/prism/research"
title: "研究工作区"
description: "基于共享 MUI 主题的科研文档、块级编辑与类型化知识图谱。"
locale: "zh"
canonicalId: "frontend/prism/research"
canonicalSha256: "8b28710f0d77f855"
---

# 研究工作区 {#research-workspaces}

Prism 为科研应用提供可独立组合的组件：

| 组件 | 导入路径 | 职责 |
| --- | --- | --- |
| `ResearchDocument` | `@omnitron-dev/prism/components/research` | 渲染 Markdown、公式、图表、源码元数据以及已注册的交互式块 |
| `ResearchEditor` | `@omnitron-dev/prism/components/research-editor` | 编辑科研文档块并提供精确的源码快照 |
| `MathInput` | `@omnitron-dev/prism/components/research-editor` | 原位可视化编辑 LaTeX，或通过其源码字段进行编辑 |
| `KnowledgeGraph` | `@omnitron-dev/prism/components/knowledge-graph` | 通过图谱或可搜索索引检视实体与类型化关系 |

为每个组件导入对应的 `styles.css` 子路径，并在应用的 Prism 主题下渲染它们。按钮、搜索字段、插入对话框和块菜单均使用 MUI，因此应用的组件覆写和区域设置同样适用于工作区内部。

`parseResearchMarkdown` 可识别行内公式与块级公式，而无需加载公式渲染器。阅读器与编辑器通过 Prism 声明的 KaTeX 依赖进行渲染；Markdown 分词器随 Prism 一同提供，使用方无需覆写第二个渲染器版本。

## 统一的视觉系统 {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="zh" />

颜色来自 `theme.palette`；编辑器与图谱的圆角来自 `theme.shape.borderRadius`。请通过 [Prism 主题](./theme.md) 覆写这些样式，而非添加全局 `button` 或 `input` CSS。科研组件还暴露了两个可继承的 CSS 变量：

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

第一个变量控制结构边界。第二个变量控制键盘焦点以及编辑器的插入指示器。选中状态会改变颜色，但不会引起布局偏移。React Flow 节点、控件、边以及可搜索索引都会继承同一套调色板。原生画布控件则保持作用域限定在图谱内部。

`className` 和 `sx` 支持按实例进行样式组合。图谱与编辑器的标签均可配置；传入 `labels` 对象即可本地化其控件文本。图谱的 `renderDetails` 插槽可用于承载应用专属的修订版本与验证信息，而无需将 Prism 与该应用的后端耦合。

## 保持文档与知识语义分离 {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="zh" />

`ResearchEditor` 接收 `initialSource`。其 `onChange` 回调会传递一个 `ResearchSnapshot`；调用 `getSource()` 即可获取当前精确的源码。命令式句柄 `ResearchEditorHandle.getSnapshot()` 读取的是同一份状态，其中包含最近一次交付的事务。加载不同版本时请替换 React key，或在替换前显式协调现有草稿。`readOnly` 会禁用 contenteditable 编辑面本身的编辑功能。

已注册的科研微件使用显式的类型/版本条目。文档本身无法授权新的可执行微件。不受支持的源码块会被保留，且更改宿主应用的微件注册表不会丢弃当前草稿。

`KnowledgeGraph` 接收带有稳定实体标识与关系标识的 `KnowledgeGraphData`。关系具有有序的输入/输出端口：它们不会被展平为任意的两两成对边。该组件会在投影前校验引用，并通过 `visibleBudget` 限制显示的邻域规模，同时显式统计被省略的关系数量。拖拽操作仅通过 `onLayoutChange` 修改视觉坐标，不会更改知识关系本身。

边角色会被统一测量并放置，其非重叠标签框也会避开节点边界。虚线引导线保留了与错位标签的关联；重复的角色绝不会被合并。`edgeLabelGap` 与 `edgeLabelMaxWidth` 用于配置间距与换行。适应视图（Fit-to-view）包含标签的扩展范围。点击连线可选中对应关系；拖拽则继续仅改变坐标。

宿主应用负责持久化、权限控制、修订版本选择与证明检查。视觉选中状态或已渲染的公式并不构成证明凭证。请由宿主应用通过 `renderDetails` 以及常规 Prism 组件提供已验证状态与诊断信息。

## 原位公式编辑 {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="zh" />

行内公式与独立成行的公式均可在文档内部直接打开编辑。点击公式，或使用方向键进入相邻的行内公式即可开始编辑。`Ctrl/Command + Shift + M` 可插入行内公式。按 `Escape` 或 `Enter` 返回文档；`Shift + Enter` 仍保留给 MathLive 使用。边界方向键可将光标移出公式。当独立公式没有可达的相邻文本时，退出编辑会自动创建一个可编辑段落。公式编辑（包括来自 LaTeX 源码字段的编辑）均会参与文档的撤销/重做历史记录。

```tsx
<ResearchEditor
  initialSource={source}
  onChange={(snapshot) => saveDraft(snapshot.getSource())}
  math={{
    locale: 'en',
    maxLength: 16_384,
    labels: { field: 'Equation', done: 'Return to document' },
    options: { mathVirtualKeyboardPolicy: 'manual' },
  }}
/>
```

`math.labels` 用于本地化宿主控件文本；`math.locale` 用于选择 MathLive 的区域设置。MathLive 使用文档级的区域设置与虚拟键盘，同一页面上的编辑器应共享应用的区域设置。宿主应用可通过 `math.options` 配置宏、行内快捷方式与按键绑定。这些属于初始的受信任设置：如需替换它们，请重新挂载输入组件。导入的文档文本绝不会提供可执行配置。

`MathInput` 也可独立使用。为其提供受控的 `value` 和 `onChange`；返回 `false` 可同步拒绝此次编辑。`onExit` 会将焦点交还给宿主应用，`onHistory` 则将撤销/重做委托给宿主应用的事务历史。`readOnly`、标签与值均保持响应式更新。宿主应用负责草稿存储与冲突解决。

可视化引擎采用 [MathLive](https://mathlive.io/mathfield/guides/integration/)，并在首次编辑时按需加载。字体已本地打包；该组件不会加载 CDN 资源、音频文件或计算引擎。MUI 控件与虚拟键盘的颜色会继承 Prism 主题。净化器（sanitizer）在保留数学排版布局、可编辑输入宿点以及本地 SVG 图标的同时，会移除动态可执行标记与外部资源引用。如果可视化引擎加载失败，LaTeX 源码字段仍可正常使用。

未修改的块会保留其精确源码，包括换行符。已编辑的块会序列化为 Markdown/LaTeX；相邻未修改的块在字节级别保持完全一致。不受支持的数学元数据会保留在源码保留型块编辑器中。空的可视化插槽会显式存储为 `\placeholder{}`。语法错误会连同其源码一并保持可见。输入长度与文档限制会以原子方式拒绝超限更改，而不会保存被截断的表达式。

这仅是符号表示层的编辑，并不用于确立数学等价性、验证证明或授予凭证；这些操作归属于宿主应用的验证服务。长度限制也不对任意 LaTeX 或受信任的用户自定义宏设定执行时间上限。

### 知识图谱中的观测徽章 {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` 和 `KnowledgeRelation` 接收可选的 `badges: readonly KnowledgeBadge[]`。每个徽章包含一个 `label` 以及一个可选的 MUI `tone`（`default`、`info`、`success`、`warning`、`error`）。画布与索引会渲染相同的可换行 MUI 纸片（Chip）；徽章文本也会参与索引搜索。更新观测状态时，对象标识、选中状态以及关联结构均会保持不变。

徽章是由宿主应用提供的观测信息。Prism 不会仅凭颜色、关系或成功的布局来推断证明有效性或依赖时效性。请将彼此独立的维度分开表示（例如 `Judgment verified` 与 `Review dependencies`），并在检视器中保留精确的观测标识。
