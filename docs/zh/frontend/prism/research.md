---
sidebar_position: 12
id: "zh/frontend/prism/research"
slug: "/zh/docs/frontend/prism/research"
title: "研究工作区"
description: "基于共享 MUI 主题的科研文档、块编辑与类型化知识图谱。"
locale: "zh"
canonicalId: "frontend/prism/research"
canonicalSha256: "4ec683dfd0b30f75"
---

# 研究工作区 {#research-workspaces}

Prism 为科研应用提供可独立组合的组件：

| 组件 | 导入路径 | 职责 |
| --- | --- | --- |
| `ResearchDocument` | `@omnitron-dev/prism/components/research` | 渲染 Markdown、公式、图表、源码元数据以及已注册的交互式块 |
| `ResearchEditor` | `@omnitron-dev/prism/components/research-editor` | 编辑科研文档块并提供精确的源码快照 |
| `MathInput` | `@omnitron-dev/prism/components/research-editor` | 就地可视化编辑 LaTeX，或通过其源码输入框进行编辑 |
| `KnowledgeGraph` | `@omnitron-dev/prism/components/knowledge-graph` | 通过图谱或可搜索索引查看实体与类型化关系 |

请为每个组件导入对应的 `styles.css` 子路径，并在应用的 Prism 主题下进行渲染。按钮、搜索框、插入对话框和块菜单均使用 MUI，因此应用级的组件覆写与区域设置同样会在工作区内生效。

`parseResearchMarkdown` 无需加载公式渲染器即可识别行内公式与块级公式。当渲染声明了显式 `{#id}` 标题锚点及带命名空间的 `#fragment` 链接的文档时，请向 `ResearchDocument` 或 `parseResearchMarkdown` 传入 `sourceProfile="docusaurus"`（默认的 `'research'` 配置文件会按字面文本处理标题）。阅读器和编辑器通过 Prism 声明的 KaTeX 依赖进行渲染；Markdown 分词器则随 Prism 一同提供，使用方无需覆写第二个渲染器版本。图表在不超过其原始宽度的情况下居中显示，在窄屏上会先缩放到 75%，超出后再出现水平滚动；自定义渲染器可以通过 `@omnitron-dev/prism/components/doc-layout` 提供的 `diagramMediaStyle(viewBox, fit)` 和 `useDiagramFontRevision(fontFamily)` 复用相同的尺寸控制逻辑。

## 统一的视觉体系 {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="zh" />

颜色取自 `theme.palette`，编辑器与图谱的圆角半径取自 `theme.shape.borderRadius`。请通过 [Prism 主题](./theme.md) 覆写这些样式，而不要添加全局的 `button` 或 `input` CSS 规则。科研组件还暴露了两个可继承的 CSS 变量：

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

第一个变量控制结构边界；第二个变量控制键盘焦点以及编辑器的插入指示器。选中状态仅改变颜色，不会引起布局偏移。React Flow 节点、控件、边以及可搜索索引都继承同一套调色板。原生画布控件的作用域仍限定在图谱内部。

`className` 和 `sx` 支持按实例进行样式组合。图谱与编辑器的文本标签均可配置；传入 `labels` 对象即可对其控件进行本地化。图谱的 `renderDetails` 插槽可以承载特定于应用的修订版本与验证信息，而无需将 Prism 与该应用的后端耦合。

## 分离文档语义与知识语义 {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="zh" />

`ResearchEditor` 接收 `initialSource`。其 `onChange` 回调会传出一个 `ResearchSnapshot`；调用 `getSource()` 即可获取当前精确的源码。命令式句柄 `ResearchEditorHandle.getSnapshot()` 会读取相同的状态（包括最近一次提交的事务）。加载不同版本时请更换 React key，或在替换前显式协调现有草稿。`readOnly` 会在 contenteditable 编辑表面本身禁用编辑。

已注册的科研微件使用显式的类型/版本条目。文档本身无法授权新的可执行微件。不受支持的源码块会被原样保留，更改宿主的微件注册表也不会丢弃当前草稿。

`KnowledgeGraph` 接收带有稳定实体和关系标识的 `KnowledgeGraphData`。关系具备有序的输入/输出端口，不会被扁平化为任意的两两连边。该组件会在投影前校验引用，并使用 `visibleBudget` 限制显示的邻域规模。被省略的关系会被显式计数。拖拽节点仅通过 `onLayoutChange` 更改视觉坐标，不会改变知识关系本身。

边角色标签会一并测量与排布，生成互不重叠的标签框，同时避开节点边界。虚线引导线会将发生偏移的标签与其对应边保持关联；重复的角色标签绝不会被合并。`edgeLabelGap` 和 `edgeLabelMaxWidth` 用于配置间距与换行宽度。自适应视图会将标签范围计算在内。点击连线可选中该关系；拖拽操作依然仅更改坐标。展开图谱时会打开一个全屏对话框，其无障碍名称来自可见的图谱标题（`labels.title`），按下 Escape 或点击“收起”按钮会将键盘焦点恢复到行内的“展开”按钮（`labels.expand` / `labels.collapse`）。

持久化存储、权限控制、版本选择与证明校验均由宿主应用负责。视觉选中状态或渲染后的公式并不等同于证明凭证。请由宿主通过 `renderDetails` 以及常规 Prism 组件提供已验证状态与诊断信息。

## 就地公式编辑 {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="zh" />

行内公式与独立公式均直接在文档内打开编辑。点击公式，或使用方向键进入相邻的行内公式即可开始编辑。按下 `Ctrl/Command + Shift + M` 可插入行内公式。按下 `Escape` 或 `Enter` 返回文档；`Shift + Enter` 仍保留给 MathLive 使用。边界方向键可将光标移出公式。当独立公式没有相邻的可达文本块时，退出编辑会自动创建一个可编辑段落。公式编辑（包括来自 LaTeX 源码输入框的修改）都会纳入文档的撤销/重做历史记录。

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

`math.labels` 用于本地化宿主控件；`math.locale` 用于选择 MathLive 的区域设置。MathLive 使用文档级的全局区域设置和虚拟键盘，同一页面上的编辑器应当共享应用的区域设置。宿主可以通过 `math.options` 配置宏、行内快捷输入和按键绑定。这些均为初始化阶段的受信任配置：如需替换，请重新挂载输入框。导入的文档文本绝不会提供可执行配置。

`MathInput` 也可以独立使用。传入受控的 `value` 和 `onChange`；若返回 `false`，则会同步拒绝本次编辑。`onExit` 将焦点交还给宿主，`onHistory` 将撤销/重做操作委托给宿主的事务历史记录。`readOnly`、标签以及值均保持响应式更新。草稿存储与冲突解决由宿主负责。

可视化公式引擎为 [MathLive](https://mathlive.io/mathfield/guides/integration/)，会在首次编辑时加载。字体文件已随包本地捆绑；该组件不会加载 CDN 资源、音频文件或计算引擎。MUI 控件和虚拟键盘颜色均继承 Prism 主题。净化器在移除动态脚本标记和外部资源引用的同时，会保留数学排版布局、可编辑输入槽以及本地 SVG 图标。如果可视化引擎加载失败，LaTeX 源码输入框依然可用。

未修改的块会原样保留其精确源码，包括换行符。被编辑的块会序列化为 Markdown/LaTeX；相邻未修改的块在字节级别保持完全一致。不受支持的数学元数据会保留在源码保留型块编辑器中。空白的可视化占位槽会显式存储为 `\placeholder{}`。语法错误会连同其源码一并保持可见。当超出输入或文档大小限制时，变更会被原子性地拒绝，而不会保存截断后的表达式。

这仅属于数学符号编辑能力，并不负责确立数学等价性、验证证明或授予凭证；这些操作属于宿主的验证服务。长度限制也并不意味着为任意 LaTeX 或受信任的用户自定义宏设定执行时间上限。

### 知识图谱中的观察徽章 {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` 和 `KnowledgeRelation` 均接收可选的 `badges: readonly KnowledgeBadge[]`。每个徽章包含一个 `label` 和一个可选的 MUI `tone`（`default`、`info`、`success`、`warning`、`error`）。画布和索引会渲染相同的可自动换行 MUI 纸片（chip）；徽章文本会参与索引搜索。更新观察记录时，对象标识、选中状态以及关联结构均保持不变。

徽章是由宿主提供的观察信息。Prism 不会根据颜色、关系或布局成功与否来推断证明有效性或依赖时效性。请将互相独立的维度分开表示（例如 `Judgment verified` 和 `Review dependencies`），并在检查器中保留精确的观察标识。
