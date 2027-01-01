---
sidebar_position: 12
id: "zh/frontend/prism/research"
slug: "/zh/docs/frontend/prism/research"
title: "研究工作区"
description: "共享 MUI 主题的科学文档、块级编辑与类型化知识图谱。"
locale: "zh"
canonicalId: "frontend/prism/research"
canonicalSha256: "e96c775f8eab0097"
---

# 研究工作区 {#research-workspaces}

Prism 为研究型应用提供可独立组合的组件：

| 组件 | 导入路径 | 职责 |
| --- | --- | --- |
| `ResearchDocument`、`ResearchArticle`、`ResearchComparison`、`ResearchDiagram` | `@omnitron-dev/prism/components/research` | 渲染 Markdown、公式、独立 Mermaid 图表（`embeddedMedia="text"` 严格文本流程图允许列表）、带索引的多页文章、分页对比视图（支持受控/非受控变更导航及 `renderChangeActions`）以及精确的源码映射引用（`createResearchArticle`、`createResearchQuoteMapper`） |
| `ResearchEditor`、`CollaborativeResearchEditor`、`MathInput` | `@omnitron-dev/prism/components/research-editor` | 结合实时 Netron 协作（`ResearchCollaboration`、`createNetronResearchTransport`）、持久化离线草稿（`openResearchDraft`、`listResearchDrafts`）、修订历史、锚定讨论与修改建议，编辑科学文档块、表格和可视化 LaTeX 公式 |
| `ResearchRouteBuilder`、`ResearchReviewDashboard`、`ResearchReviewInsights`、`ResearchNotificationCenter`、`ResearchInbox` | `@omnitron-dev/prism/components/research-editor` | 设计条件化的多阶段评审路由（`createResearchRoute`、`researchRouteError`）、查看评审分析与趋势（`exportReviewOverview`、`researchReviewMetrics`），以及管理个人收件箱通知 |
| `KnowledgeGraph`、`useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | 检查实体、类型化关系及嵌套邻域，提供保持焦点的导航与有界端口 |

为每个组件导入对应的 `styles.css` 子路径，并在应用的 Prism 主题下进行渲染。按钮、搜索栏、插入对话框及块菜单均基于 MUI 构建，因此应用级的组件覆盖配置和区域语言设置同样适用于工作区内部。

`parseResearchMarkdown` 无需加载公式渲染器即可识别行内公式和块级公式。当渲染包含显式 `{#id}` 标题锚点、带命名空间的 `#fragment` 链接以及 Docusaurus 风格提示框（`:::tip[Title]`、`:::tip "Title"`、`:::tip{title="Title"}`；外层通过额外冒号实现嵌套提示框；未匹配的字面起始标记在展平前会受深度限制约束；代码、数学公式与原始 HTML 内部的围栏保持完整；提示框可紧接在完整 HTML 注释或简单成对 `<div>` 之后，而复杂 HTML 块后需保留空行；默认的 `'research'` 配置文件则按字面形式处理标题）的文档时，请向 `ResearchDocument` 或 `parseResearchMarkdown` 传入 `sourceProfile="docusaurus"`。阅读器和编辑器均通过 Prism 声明的 KaTeX 依赖进行渲染；Markdown 分词器随 Prism 一同提供，使用方无需覆盖第二套渲染器版本。图表在不超过其固有宽度的前提下居中显示，在窄屏上会先缩放至 75% 再触发水平滚动；自定义渲染器可通过 `@omnitron-dev/prism/components/doc-layout` 中的 `diagramMediaStyle(viewBox, fit)` 和 `useDiagramFontRevision(fontFamily)` 复用相同的尺寸计算逻辑。

## 统一视觉系统 {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="zh" />

颜色源自 `theme.palette`，编辑器与图谱的圆角源自 `theme.shape.borderRadius`。请通过 [Prism 主题](./theme.md)覆盖这些样式，而不要添加全局的 `button` 或 `input` CSS。科学组件还公开了两个可继承的 CSS 变量：

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

第一个变量控制结构边界，第二个变量控制键盘焦点及编辑器的插入指示器。选中状态仅改变颜色，不会引起布局偏移。React Flow 节点、控件、连线以及可搜索索引都会继承同一套调色板，而原生画布控件的作用域仍限定在图谱内部。

`className` 和 `sx` 支持按实例进行样式组合。图谱与编辑器的标签均可配置，传入 `labels` 对象即可对其控件进行本地化。图谱的 `renderDetails` 插槽可用于承载特定应用的修订与验证信息，而无需将 Prism 与该应用的后端耦合。

## 保持文档语义与知识语义分离 {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="zh" />

`ResearchEditor` 接收 `initialSource`。其 `onChange` 回调会传递一个 `ResearchSnapshot`；调用 `getSource()` 即可获取当前精确的源码文本。命令式句柄 `ResearchEditorHandle.getSnapshot()` 读取的是相同的状态，其中包含最近一次已传递的事务。如果 ProseMirror 过滤器拒绝了文档、块源码或链接编辑事务，编辑器会触发 `source_rejected` 事件，并保持编辑对话框处于打开状态且完整保留用户输入。加载不同版本时请更换 React `key`，或在替换前显式协调现有草稿。`readOnly` 会在 contenteditable 编辑表面禁用编辑。

已注册的科学组件小部件使用显式的类型/版本条目。文档本身无法授权新的可执行小部件。不受支持的源码块仍会保留原样，更改宿主的小部件注册表也不会丢弃现有草稿。

`KnowledgeGraph` 接收具有稳定实体与关系标识的 `KnowledgeGraphData`。关系具备有序的输入/输出端口，不会被展平为任意的两两连线。该组件会在投影前校验引用关系，并通过 `visibleBudget` 限制显示的邻域规模，被省略的关系会进行显式计数。拖拽操作通过 `onLayoutChange` 修改视觉坐标，不会改变知识关系本身。

连线角色会一并测量与排布，确保标签框彼此不重叠，同时避开节点边界。虚线引导线用于维持被移位标签与对应连线之间的关联；重复的角色绝不会被合并。`edgeLabelGap` 和 `edgeLabelMaxWidth` 用于配置标签间距与换行宽度。自适应视图（Fit-to-view）会将标签范围纳入计算。点击线条可选中对应关系，拖拽则继续仅调整坐标。展开图谱会打开一个全屏对话框，其无障碍名称取自可见的图谱标题（`labels.title`），按下 Escape 键或点击折叠按钮可将键盘焦点恢复至行内展开按钮（`labels.expand` / `labels.collapse`）。

宿主应用负责持久化、权限控制、修订版本选择以及证明检查。视觉选中状态或已渲染的公式并不等同于证明凭证。请通过 `renderDetails` 和常规 Prism 组件从宿主提供已验证状态与诊断信息。

## 原位公式编辑 {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="zh" />

行内公式与独立公式块均可在文档内部直接打开编辑。点击公式，或使用方向键进入相邻的行内公式即可开始编辑。按 `Ctrl/Command + Shift + M` 可插入行内公式。按 `Escape` 或 `Enter` 返回文档，而 `Shift + Enter` 仍保留给 MathLive 使用。在公式边界处使用方向键可移出公式。对于周围没有可达文本节点的独立公式块，退出时会自动创建一个可编辑段落。公式编辑（包括来自 LaTeX 源码字段的编辑）均纳入文档的撤销/重做历史记录。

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

`math.labels` 用于本地化宿主控件；`math.locale` 用于选择 MathLive 的区域语言。MathLive 使用文档级的全局区域语言和虚拟键盘，同一页面中的多个编辑器应共享应用的区域语言设置。宿主可通过 `math.options` 配置宏定义、行内快捷方式及按键绑定。这些属于初始的受信任设置：如需替换，请重新挂载该输入组件。导入的文档文本绝不会提供可执行配置。

`MathInput` 也可独立使用。传入受控的 `value` 和 `onChange`；返回 `false` 将同步拒绝本次编辑。`onExit` 将焦点交还给宿主，而 `onHistory` 则将撤销/重做委托给宿主的事务历史。`readOnly`、标签和值均保持响应式更新。宿主负责草稿存储与冲突解决。

其视觉编辑引擎为 [MathLive](https://mathlive.io/mathfield/guides/integration/)，并在首次编辑时按需加载。字体随包本地打包；该组件不会加载 CDN 资源、音频文件或计算引擎。MUI 控件与虚拟键盘颜色均继承自 Prism 主题。净化器（Sanitizer）在保留数学排版布局、可编辑输入槽及本地 SVG 图标的同时，会移除主动标记与外部资源引用。如果视觉引擎加载失败，LaTeX 源码字段仍可正常使用。

未触及的块会保留其精确源码，包括换行符在内。已编辑的块将序列化为 Markdown/LaTeX；相邻的未触及块仍保持逐字节一致。不受支持的数学元数据将保留在保真源码的块编辑器中。空的视觉插槽会显式存储为 `\placeholder{}`。语法错误会连同其源码一起保持可见。输入长度与文档限制会以原子方式拒绝变更，而不会保存被截断的表达式。

以上能力仅面向符号表示法编辑，并不用于判定数学等价性、验证证明或授予凭证；这些操作属于宿主验证服务的职责范畴。长度限制亦不构成对任意 LaTeX 源码或受信任用户自定义宏的执行时间上限。

### 知识图谱中的观察徽章 {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` 和 `KnowledgeRelation` 支持可选的 `badges: readonly KnowledgeBadge[]` 属性。每个徽章包含一个 `label` 以及可选的 MUI `tone`（`default`、`info`、`success`、`warning`、`error`）。画布与索引视图会渲染相同的自动换行 MUI 纸片（Chip）；徽章文本同时参与索引搜索。更新观察结果会保留对象标识、选中状态以及关联结构。

徽章属于宿主提供的观察结果。Prism 不会根据颜色、关系或成功的布局推断证明有效性或依赖时效性。请将彼此独立的维度分开展示（例如 `Judgment verified` 与 `Review dependencies`），并在检查器中保留精确的观察标识。

在嵌套邻域之间导航时（`KnowledgeLocation`、`KnowledgeNeighborhoodRequest`、`KnowledgeViewport`），请使用 `@omnitron-dev/prism/components/knowledge-graph` 提供的 `useKnowledgeNavigation`，以确保焦点与重复端口边界在图谱切换过程中保持可预测。同一子路径还导出了图谱模型工具 `validateKnowledgeGraph`、`projectKnowledgeGraph`、`incidenceGraph` 与 `defaultKnowledgeGraphLabels`，用于在 React 之外校验与投影有界视图。

## 协同编辑、草稿与评审工作流 {#collaborative-editing-and-reviews}

与 [`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx) 配合使用时，`@omnitron-dev/prism/components/research-editor` 提供端到端的协同编辑与发布评审原语：

- **实时协作与离线草稿：** `CollaborativeResearchEditor` 使用 `ResearchCollaboration` 和 `createNetronResearchTransport` 封装 `ResearchEditor`，支持流式传输范围编辑、协作者选区（`ResearchPeerSelection`）、修订历史（`ResearchHistoryTransport`）以及区域级冲突解决（`ResearchMergePlan`），同时通过 `openResearchDraft` 和 `listResearchDrafts` 持久化离线草稿（在发生并发会话或会话被撤销时抛出 `ResearchDraftConflictError` 或 `ResearchDraftRevokedError`）。
- **大型文章、图表、对比与可视化数学公式：** `createResearchArticle` / `createResearchArticleAsync` 将大型科研手稿索引为带源码位置的分页（`ResearchArticle`、`ResearchComparison` —— 支持 `initialChangeIndex`、受控属性 `changeIndex` / `onChangeIndexChange(index, change)` 以及 `renderChangeActions(change, index)`；独立的 `ResearchDiagram` 提供 `embeddedMedia?: 'inline' | 'text'`，允许在加载 Mermaid 之前使用严格的纯文本流程图，同时将非 Mermaid 引擎保持为源码块；以及 `createResearchQuoteMapper`、`researchArticleLimits`、`researchLimits`；当向 `createResearchArticleAsync` 传入 `signal` 时，它会在首次同步解析前让出一个微任务，从而跳过同一事件循环中被取代的编辑工作，并在中止时立即清除其定时器），而 `ResearchEditor` 支持跨文章分页编辑、在 TipTap 中重组表格，以及在重新索引期间保留公式草稿。
- **讨论、建议与工作流（配置/传输类型）：** TypeScript 接口 `ResearchDiscussions`、`ResearchSuggestions`、`ResearchWorkflow` 和 `ResearchNotifications`（作为仅类型导出并通过 props 传递给 `CollaborativeResearchEditor`）将带锚点的段落讨论串、`@` 提及、修改建议以及多阶段审批状态连接到 Titan-Lumen RPC 传输层。
- **评审路径、分析与收件箱：** `ResearchRouteBuilder` 用于编辑条件嵌套审批路径与评审人阶段（`createResearchRoute`、`researchRouteError`）；`ResearchReviewDashboard` 和 `ResearchReviewInsights` 用于筛选实时评审时间窗口（将每次访问的并发页面加载限制为最多 2 个，并合并尾随刷新）、从趋势柱状图导航至匹配的文档，以及导出经过授权的 CSV/JSON 报告（`exportReviewOverview`、`researchReviewMetrics`）；`ResearchNotificationCenter` 和 `ResearchInbox` 用于显示个人收件箱条目并通过 Netron 同步已读回执。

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
