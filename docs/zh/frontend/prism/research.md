---
sidebar_position: 12
id: "zh/frontend/prism/research"
slug: "/zh/docs/frontend/prism/research"
title: "研究工作区"
description: "基于共享 MUI 主题的科学文档、块编辑与类型化知识图谱。"
locale: "zh"
canonicalId: "frontend/prism/research"
canonicalSha256: "c8ee27a7ccd5e363"
---

# 研究工作区 {#research-workspaces}

Prism 为研究类应用提供可独立组合的组件：

| 组件 | 导入路径 | 职责 |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison` | `@omnitron-dev/prism/components/research` | 渲染 Markdown、公式、图表、带索引的多页文章、分页对比以及精确映射到源码的引用（`createResearchArticle`, `createResearchQuoteMapper`） |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | 编辑科学内容块、表格和可视化 LaTeX 公式，支持基于 Netron 的实时协作（`ResearchCollaboration`, `createNetronResearchTransport`）、持久化离线草稿（`openResearchDraft`, `listResearchDrafts`）、修订历史、锚定讨论和修改建议 |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox` | `@omnitron-dev/prism/components/research-editor` | 设计带条件的多阶段审阅路由（`createResearchRoute`, `researchRouteError`）、查看审阅分析与趋势（`exportReviewOverview`, `researchReviewMetrics`），以及管理个人收件箱通知 |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | 查看实体、类型化关系及嵌套邻域，支持保持焦点的导航和有界端口 |

为每个组件导入对应的 `styles.css` 子路径，并在应用的 Prism 主题下进行渲染。按钮、搜索框、插入对话框和块菜单均使用 MUI，因此应用级的组件覆盖和区域设置（locale）同样会在工作区内生效。

`parseResearchMarkdown` 无需加载公式渲染器即可识别行内公式与块级公式。在渲染声明了显式 `{#id}` 标题锚点和带命名空间的 `#fragment` 链接的文档时，请向 `ResearchDocument` 或 `parseResearchMarkdown` 传入 `sourceProfile="docusaurus"`（默认的 `'research'` 配置文件会按字面文本处理标题）。阅读器和编辑器通过 Prism 声明的 KaTeX 依赖进行渲染；Markdown 分词器随 Prism 一同分发，使用方无需覆盖第二个渲染器版本。图表在不超过其自然宽度的前提下居中显示，在窄屏上先缩小至 75%，超出后再出现水平滚动；自定义渲染器可以通过 `@omnitron-dev/prism/components/doc-layout` 中的 `diagramMediaStyle(viewBox, fit)` 和 `useDiagramFontRevision(fontFamily)` 共用同一套尺寸计算逻辑。

## 统一的视觉系统 {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="zh" />

颜色取自 `theme.palette`；编辑器和图谱的圆角半径取自 `theme.shape.borderRadius`。请通过 [Prism 主题](./theme.md) 来覆盖这些值，而不是添加全局的 `button` 或 `input` CSS。这些科学组件还暴露了两个可继承的 CSS 变量：

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

第一个变量控制结构边界，第二个变量控制键盘焦点及编辑器的插入指示线。选中状态仅改变颜色，不会引发布局抖动。React Flow 的节点、控件、边以及可搜索索引会继承同一套调色板；原生画布控件的作用域仍限定在图谱内部。

`className` 和 `sx` 支持按实例进行样式组合。图谱和编辑器的标签文本均可配置；传入一个 `labels` 对象即可对其控件进行本地化。图谱的 `renderDetails` 插槽可以承载特定于应用的修订和验证信息，而无需将 Prism 与该应用的后端耦合。

## 保持文档与知识语义分离 {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="zh" />

`ResearchEditor` 接收 `initialSource`。其 `onChange` 回调会传入一个 `ResearchSnapshot`；调用 `getSource()` 即可获取当前精确的源码。命令式方法 `ResearchEditorHandle.getSnapshot()` 读取的状态与之一致，包括最近一次派发的事务（transaction）。加载不同版本时请更换 React key，或在替换前显式协调现有草稿。`readOnly` 会在可编辑区域本身禁用编辑。

已注册的科学微件使用显式的类型/版本条目。文档本身无法授权新的可执行微件。不受支持的源码块会被原样保留，更改宿主的微件注册表也不会丢弃草稿。

`KnowledgeGraph` 接收具有稳定实体与关系标识的 `KnowledgeGraphData`。关系具有有序的输入/输出端口，不会被扁平化为任意的两两连边。该组件会在投影前校验引用，并使用 `visibleBudget` 限制显示的邻域规模，被省略的关系会被显式计数。拖拽节点仅通过 `onLayoutChange` 更新视觉坐标，不会改变知识关系本身。

边角色标签会被统一测量与布局，生成互不重叠且避开节点边界的标签框。虚线引导线用于保持偏移标签与原连线之间的关联；重复的角色不会被合并。`edgeLabelGap` 和 `edgeLabelMaxWidth` 用于配置间距与换行宽度。自适应视图会将标签范围纳入计算。点击连线会选中该关系；拖拽操作依然仅修改坐标。展开图谱会打开一个全屏对话框，其无障碍名称取自可见的图谱标题（`labels.title`），按下 Escape 键或点击收起按钮会将键盘焦点恢复到行内的展开按钮（`labels.expand` / `labels.collapse`）。

持久化、权限控制、版本选择和证明校验均由宿主应用负责。视觉选中状态或渲染出的公式并不等同于证明凭证。请由宿主通过 `renderDetails` 和常规的 Prism 组件来提供已验证状态和诊断信息。

## 原位公式编辑 {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="zh" />

行内公式和块级公式均可直接在文档内部打开编辑。点击公式，或使用方向键进入相邻的行内公式即可开始编辑。按 `Ctrl/Command + Shift + M` 可插入行内公式。按 `Escape` 或 `Enter` 返回文档；`Shift + Enter` 仍保留给 MathLive 使用。边界方向键可将光标移出公式。当块级公式没有相邻的可达文本节点时，退出编辑会自动创建一个可编辑段落。公式修改（包括在 LaTeX 源码输入框中的修改）都会纳入文档的撤销/重做历史记录。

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

`math.labels` 用于本地化宿主控件；`math.locale` 用于选择 MathLive 的区域设置。MathLive 使用文档级全局的区域设置和虚拟键盘，同一页面上的编辑器应当共享应用的区域设置。宿主可以通过 `math.options` 配置宏、行内快捷输入和快捷键绑定。这些属于初始的受信任设置：如需替换它们，请重新挂载输入组件。导入的文档文本绝不会提供可执行的配置。

`MathInput` 也可以独立使用。通过受控属性传入 `value` 和 `onChange`；若回调返回 `false`，则会同步拒绝本次编辑。`onExit` 将焦点交还给宿主，`onHistory` 将撤销/重做委托给宿主的事务历史记录。`readOnly`、标签文本和 `value` 均保持响应式更新。草稿存储与冲突解决由宿主负责。

可视化公式引擎采用 [MathLive](https://mathlive.io/mathfield/guides/integration/)，并在首次编辑时按需加载。字体随包本地打包；该组件不会加载 CDN 资源、音频文件或计算引擎。MUI 控件和虚拟键盘颜色均继承自 Prism 主题。净化器（sanitizer）在保留数学排版、可编辑输入槽及本地 SVG 图标的同时，会移除活动脚本标记和外部资源引用。如果可视化引擎加载失败，LaTeX 源码输入框仍然可以正常使用。

未修改的块会完整保留其原始源码（包括换行符）。已编辑的块会序列化为 Markdown/LaTeX；相邻的未修改块保持字节级完全一致。不受支持的数学元数据会保留在源码保留型块编辑器中。空的可视化占位槽会显式存储为 `\placeholder{}`。语法错误会连同其源码一起保持可见。当超出输入或文档大小限制时，更改会被原子性地拒绝，而不会保存被截断的表达式。

这仅用于数学记号编辑，并不代表建立数学等价性、验证证明或授予凭证；这些操作属于宿主验证服务的职责。长度限制也不代表为任意 LaTeX 或受信任的自定义宏设定了执行时间上限。

### 知识图谱中的观察徽章 {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` 和 `KnowledgeRelation` 均支持可选的 `badges: readonly KnowledgeBadge[]` 属性。每个徽章包含一个 `label` 和一个可选的 MUI `tone`（`default`、`info`、`success`、`warning`、`error`）。画布和索引列表会渲染相同的自动换行 MUI 纸片（chip）；徽章文本会参与索引搜索。更新观察徽章时，会保留对象标识、选中状态以及关联结构。

徽章是由宿主提供的观察信息。Prism 不会根据颜色、关系或布局是否成功来推断证明的有效性或依赖项的时效性。请将彼此独立的维度分开表示（例如 `Judgment verified` 和 `Review dependencies`），并在检查器中保留准确的观察标识。

在嵌套邻域之间导航（`KnowledgeLocation`、`KnowledgeNeighborhoodRequest`、`KnowledgeViewport`）时，请使用 `@omnitron-dev/prism/components/knowledge-graph` 提供的 `useKnowledgeNavigation`，以确保焦点和重复端口边界在图谱切换过程中保持可预测。同一子路径还导出了图模型工具函数 `validateKnowledgeGraph`、`projectKnowledgeGraph`、`incidenceGraph` 和 `defaultKnowledgeGraphLabels`，用于在 React 之外校验并投影有界视图。

## 协同编辑、草稿与审阅工作流 {#collaborative-editing-and-reviews}

与 [`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx) 配合使用时，`@omnitron-dev/prism/components/research-editor` 提供端到端的协同编辑与发布审阅原语：

- **实时协作与离线草稿：** `CollaborativeResearchEditor` 使用 `ResearchCollaboration` 和 `createNetronResearchTransport` 封装了 `ResearchEditor`，可流式传输选区范围编辑、协作者选区（`ResearchPeerSelection`）、修订历史（`ResearchHistoryTransport`）以及区域级冲突解决（`ResearchMergePlan`），同时通过 `openResearchDraft` 和 `listResearchDrafts` 持久化离线草稿（在发生并发编辑或会话被吊销时抛出 `ResearchDraftConflictError` 或 `ResearchDraftRevokedError`）。
- **大型文章、表格与可视化公式：** `createResearchArticle` / `createResearchArticleAsync` 可将大型科学文稿按源码位置索引分页（`ResearchArticle`、`ResearchComparison`、`createResearchQuoteMapper`、`researchArticleLimits`、`researchLimits`）；同时，`ResearchEditor` 支持跨文章分页进行编辑、在 TipTap 中重组表格，并在重新建索引的过程中保留公式草稿。
- **讨论、建议与工作流：** `ResearchDiscussions`、`ResearchSuggestions`、`ResearchWorkflow` 和 `ResearchNotifications` 将锚定段落的讨论串、`@` 提及、修改建议以及多阶段审批状态接入 Titan-Lumen RPC 传输层。
- **审阅路由、分析与收件箱：** `ResearchRouteBuilder` 用于编辑带条件的嵌套审批路由和审阅阶段（`createResearchRoute`、`researchRouteError`）；`ResearchReviewDashboard` 和 `ResearchReviewInsights` 用于筛选实时审阅窗口、从趋势柱状图跳转至匹配文档，并导出经过授权的 CSV/JSON 报告（`exportReviewOverview`、`researchReviewMetrics`）；`ResearchNotificationCenter` 和 `ResearchInbox` 用于展示个人收件箱条目并通过 Netron 同步已读回执。

```tsx
import {
  createResearchArticle,
  createResearchQuoteMapper,
  type ResearchChange,
  type ResearchRevision,
} from '@omnitron-dev/prism/components/research';
import {
  openResearchDraft,
  ResearchDraftConflictError,
  createResearchRoute,
  type ResearchDraftScope,
  type ResearchRouteDesigner,
} from '@omnitron-dev/prism/components/research-editor';
import { validateKnowledgeGraph, type KnowledgeGraphData } from '@omnitron-dev/prism/components/knowledge-graph';

export function inspectManuscript(
  base: ResearchRevision,
  next: ResearchRevision,
  changes: readonly ResearchChange[],
  designer: ResearchRouteDesigner,
  graph: KnowledgeGraphData,
) {
  const article = createResearchArticle(next.source, { documentId: 'paper-1' });
  const quoteMapper = createResearchQuoteMapper(base, next, changes);
  const route = createResearchRoute(designer);
  validateKnowledgeGraph(graph); // throws on invalid entities or relation references
  return { pages: article.pages.length, quoteMapper, route };
}

export async function loadOfflineDraft(scope: ResearchDraftScope) {
  try {
    return await openResearchDraft(scope);
  } catch (err) {
    if (err instanceof ResearchDraftConflictError) return null;
    throw err;
  }
}
```
