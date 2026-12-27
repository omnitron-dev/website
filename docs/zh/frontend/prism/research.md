---
sidebar_position: 12
id: "zh/frontend/prism/research"
slug: "/zh/docs/frontend/prism/research"
title: "研究工作区"
description: "基于共享 MUI 主题的科学文档、块级编辑与类型化知识图谱。"
locale: "zh"
canonicalId: "frontend/prism/research"
canonicalSha256: "bc6951a224bede46"
---

# 研究工作区 {#research-workspaces}

Prism 为研究型应用提供可独立组合的组件：

| 组件 | 导入路径 | 职责 |
| --- | --- | --- |
| `ResearchDocument`、`ResearchArticle`、`ResearchComparison` | `@omnitron-dev/prism/components/research` | 渲染 Markdown、公式、图表、带索引的多页文章、分页对比视图以及精确映射到源码的引文（`createResearchArticle`、`createResearchQuoteMapper`） |
| `ResearchEditor`、`CollaborativeResearchEditor`、`MathInput` | `@omnitron-dev/prism/components/research-editor` | 编辑科学内容块、表格及可视化 LaTeX 公式，支持基于 Netron 的实时协作（`ResearchCollaboration`、`createNetronResearchTransport`）、持久化离线草稿（`openResearchDraft`、`listResearchDrafts`）、修订历史、锚定讨论及修改建议 |
| `ResearchRouteBuilder`、`ResearchReviewDashboard`、`ResearchReviewInsights`、`ResearchNotificationCenter`、`ResearchInbox` | `@omnitron-dev/prism/components/research-editor` | 设计条件式多阶段审阅路由（`createResearchRoute`、`researchRouteError`），查看审阅分析与趋势（`exportReviewOverview`、`researchReviewMetrics`），以及管理个人收件箱通知 |
| `KnowledgeGraph`、`useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | 检视实体、类型化关系及嵌套邻域，提供保持焦点的导航和有界端口 |

为每个组件导入相应的 `styles.css` 子路径，并在应用的 Prism 主题下渲染它们。按钮、搜索字段、插入对话框和块菜单均基于 MUI 构建，因此应用的组件覆写和区域设置同样会在工作区内生效。

`parseResearchMarkdown` 无需加载公式渲染器即可识别行内公式和块级公式。渲染声明了显式 `{#id}` 标题锚点与带命名空间 `#fragment` 链接的文档时，请向 `ResearchDocument` 或 `parseResearchMarkdown` 传入 `sourceProfile="docusaurus"`（默认的 `'research'` 配置文件会按字面处理标题）。阅读器和编辑器均通过 Prism 声明的 KaTeX 依赖进行渲染；Markdown 分词器则随 Prism 一同分发。调用方无需额外覆写第二个渲染器版本。图表在达到其固有宽度前保持居中显示，在窄屏幕上会先缩小至 75% 再出现水平滚动；自定义渲染器可以通过 `@omnitron-dev/prism/components/doc-layout` 中的 `diagramMediaStyle(viewBox, fit)` 和 `useDiagramFontRevision(fontFamily)` 共享相同的尺寸计算逻辑。

## 统一的视觉系统 {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="zh" />

颜色来自 `theme.palette`；编辑器和图谱的圆角半径来自 `theme.shape.borderRadius`。请通过 [Prism 主题](./theme.md) 覆写这些配置，而不是添加全局的 `button` 或 `input` CSS。科学组件还暴露了两个可继承的 CSS 变量：

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

第一个变量控制结构边界。第二个变量控制键盘焦点以及编辑器的插入指示器。选中状态仅改变颜色，不会引起布局偏移。React Flow 节点、控件、连线以及可搜索索引都会继承同一套调色板。原生画布控件的作用域仍限定在图谱内部。

`className` 和 `sx` 支持按实例进行样式组合。图谱与编辑器的文本标签均可配置；传入 `labels` 对象即可对其控件进行本地化。图谱的 `renderDetails` 插槽可以承载特定于应用的修订和验证信息，而无需将 Prism 与该应用的后端耦合。

## 分离文档与知识语义 {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="zh" />

`ResearchEditor` 接收 `initialSource`。其 `onChange` 回调会传入一个 `ResearchSnapshot`；调用 `getSource()` 可获取当前精确的源码文本。命令式的 `ResearchEditorHandle.getSnapshot()` 会读取相同状态，包括最近一次派发的事务。加载不同版本时请更换 React `key`，或在替换前显式协调现有草稿。`readOnly` 会在 `contenteditable` 编辑表面本身禁用编辑。

已注册的科学微件使用显式的类型/版本条目。文档本身无法授权新的可执行微件。不受支持的源码块会被原样保留，更改宿主的微件注册表也不会丢弃草稿。

`KnowledgeGraph` 接收具有稳定实体与关系标识的 `KnowledgeGraphData`。关系具有有序的输入/输出端口，不会被扁平化为任意的两两连线。该组件会在投影前校验引用完整性，并使用 `visibleBudget` 限制展示的邻域规模。被省略的关系会予以显式计数。拖拽节点仅通过 `onLayoutChange` 更新视觉坐标，不会改变知识关系本身。

边角色标签会统一进行尺寸测量与排布，确保标签框互不重叠且避开节点边界。虚线引导线用于维持偏移标签与原连线之间的关联；重复的角色绝不会合并。`edgeLabelGap` 和 `edgeLabelMaxWidth` 用于配置标签间距与折行宽度。自适应视图（Fit-to-view）会将标签范围纳入计算。点击连线可选中对应关系；拖拽操作依然仅修改坐标。展开图谱会打开一个全屏对话框，其无障碍名称取自可见的图谱标题（`labels.title`），按下 Escape 或点击收起按钮会将键盘焦点恢复至行内的展开按钮（`labels.expand` / `labels.collapse`）。

持久化存储、权限控制、版本选择和证明检查均由宿主负责。视觉选中状态或已渲染的公式并不构成证明凭证。请由宿主通过 `renderDetails` 及常规 Prism 组件提供验证状态与诊断信息。

## 原位公式编辑 {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="zh" />

行内公式和块级公式直接在文档内部打开编辑。点击公式，或使用方向键进入相邻的行内公式即可开始编辑。`Ctrl/Command + Shift + M` 可插入行内公式。按 `Escape` 或 `Enter` 返回文档；`Shift + Enter` 仍保留给 MathLive 使用。边界方向键可从公式内部导航移出。对于没有可达相邻文本的块级公式，退出编辑时会自动创建一个可编辑段落。公式编辑（包括来自 LaTeX 源码输入框的修改）均会纳入文档的撤销/重做历史记录。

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

`math.labels` 用于本地化宿主控件；`math.locale` 用于选择 MathLive 的区域设置。MathLive 使用文档级的区域设置和虚拟键盘，因此同一页面上的多个编辑器应共享应用的区域设置。宿主可以通过 `math.options` 配置宏、行内快捷方式及按键绑定。这些属于初始的受信任设置：如需替换，请重新挂载输入框。导入的文档文本绝不会提供可执行的配置。

`MathInput` 也可以独立使用。只需传入受控的 `value` 和 `onChange`；在回调中返回 `false` 即可同步拒绝本次编辑。`onExit` 用于将焦点交还给宿主，`onHistory` 则将撤销/重做操作委托给其事务历史记录。`readOnly`、标签和 `value` 均保持响应式更新。草稿存储与冲突解决仍由宿主负责。

可视化公式引擎为 [MathLive](https://mathlive.io/mathfield/guides/integration/)，会在首次编辑时按需加载。字体随包本地捆绑；该组件不会加载 CDN 资源、音频文件或计算引擎。MUI 控件和虚拟键盘颜色会继承 Prism 主题。内置净化器在移除活动标记和外部资源引用的同时，会保留数学排版结构、可编辑输入接收区及本地 SVG 图标。若可视化引擎加载失败，LaTeX 源码输入字段仍可正常使用。

未修改的块会原样保留其精确源码，包括换行符在内。经过编辑的块会序列化为 Markdown/LaTeX；相邻未修改的块则保持逐字节一致。不受支持的数学元数据会保留在源码保真块编辑器中。空的可视化占位槽会显式存储为 `\placeholder{}`。语法错误会连同其源码一并保持可见。达到输入或文档长度上限时，变更会被原子性拒绝，而不会保存截断后的表达式。

该功能仅用于数学记号编辑，并不判定数学等价性、验证证明过程或授予凭证；这些操作属于宿主验证服务的职责范畴。长度限制也不能为任意 LaTeX 或受信任的自定义宏提供执行时间上界保证。

### 知识图谱中的观察徽章 {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` 和 `KnowledgeRelation` 支持传入可选的 `badges: readonly KnowledgeBadge[]`。每个徽章包含一个 `label` 和一个可选的 MUI `tone`（`default`、`info`、`success`、`warning`、`error`）。画布和索引列表会渲染相同的自动换行 MUI 纸片（Chip）；徽章文本也会参与索引搜索。更新观察记录时，会保留对象标识、选中状态及关联结构。

徽章是由宿主提供的观察标记。Prism 不会依据颜色、关系或成功的布局结果来推断证明有效性或依赖时效性。请将相互独立的维度分开表示（例如 `Judgment verified` 与 `Review dependencies`），并在检视器中保留精确的观察标识。

在导航嵌套邻域（`KnowledgeLocation`、`KnowledgeNeighborhoodRequest`、`KnowledgeViewport`）时，请使用来自 `@omnitron-dev/prism/components/knowledge-graph` 的 `useKnowledgeNavigation`，以确保焦点和重复端口边界在图谱切换过程中保持可预测。

## 协同编辑、草稿与审阅工作流 {#collaborative-editing-and-reviews}

与 [`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx) 配合使用时，`@omnitron-dev/prism/components/research-editor` 可提供端到端的协同编辑与出版审阅原语：

- **实时协作与离线草稿：** `CollaborativeResearchEditor` 使用 `ResearchCollaboration` 和 `createNetronResearchTransport` 对 `ResearchEditor` 进行封装，流式同步范围编辑、协作者选区（`ResearchPeerSelection`）、修订历史（`ResearchHistoryTransport`）以及区域级冲突解决（`ResearchMergePlan`），同时通过 `openResearchDraft` 和 `listResearchDrafts` 持久化离线草稿（在并发或已吊销的会话上会抛出 `ResearchDraftConflictError` 或 `ResearchDraftRevokedError`）。
- **大型文章、表格与可视化公式：** `createResearchArticle` / `createResearchArticleAsync` 可将大型科学文稿索引为带源码定位的分页结构（`ResearchArticle`、`ResearchComparison`、`createResearchQuoteMapper`），同时 `ResearchEditor` 支持跨文章分页编辑、在 TipTap 中重组表格，并在重新索引期间保留公式草稿。
- **讨论、修改建议与工作流：** `ResearchDiscussions`、`ResearchSuggestions`、`ResearchWorkflow` 和 `ResearchNotifications` 将锚定段落讨论串、`@` 提及、修改建议以及多阶段审批状态接入 Titan-Lumen RPC 传输层。
- **审阅路由、分析与收件箱：** `ResearchRouteBuilder` 用于编辑条件式嵌套审批路由及审阅阶段；`ResearchReviewDashboard` 和 `ResearchReviewInsights` 支持筛选实时审阅时间窗口、从趋势柱状图跳转至匹配文档并导出经过授权的 CSV/JSON 报告（`exportReviewOverview`）；`ResearchNotificationCenter` 和 `ResearchInbox` 用于展示个人收件箱条目，并通过 Netron 同步已读回执。
