---
sidebar_position: 12
id: "zh/frontend/prism/research"
slug: "/zh/docs/frontend/prism/research"
title: "研究工作区"
description: "基于共享 MUI 主题的科学文档、块编辑与类型化知识图谱。"
locale: "zh"
canonicalId: "frontend/prism/research"
canonicalSha256: "863dc2edd69d375b"
---

# 研究工作区 {#research-workspaces}

Prism 为研究类应用提供可独立组合的组件：

| 组件 | 导入 | 职责 |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison` | `@omnitron-dev/prism/components/research` | 渲染 Markdown、公式、图表、带索引的多页文章、分页对比视图以及精确源码映射的引用（`createResearchArticle`、`createResearchQuoteMapper`） |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | 编辑科学内容块、表格和可视化 LaTeX 公式，支持基于 Netron 的实时协作（`ResearchCollaboration`、`createNetronResearchTransport`）、持久化离线草稿（`openResearchDraft`、`listResearchDrafts`）、修订历史、锚定讨论与修改建议 |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox` | `@omnitron-dev/prism/components/research-editor` | 设计带条件分支的多阶段评审流程（`createResearchRoute`、`researchRouteError`）、查看评审分析与趋势（`exportReviewOverview`、`researchReviewMetrics`），以及管理个人收件箱通知 |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | 检查实体、类型化关系与嵌套邻域，提供保持焦点的导航与有界端口 |

请为每个组件导入对应的 `styles.css` 子路径，并在应用的 Prism 主题下渲染。按钮、搜索框、插入对话框和块菜单均使用 MUI 构建，因此应用的组件覆盖配置与区域设置同样会在工作区内生效。

`parseResearchMarkdown` 无需加载公式渲染器即可识别行内公式和块级公式。当渲染包含显式 `{#id}` 标题锚点、带命名空间的 `#fragment` 链接以及 Docusaurus 风格提示框（`:::tip[Title]`、`:::tip "Title"`、`:::tip{title="Title"}`、通过外层成对额外冒号实现的嵌套提示框、在展平前先应用深度限制的未匹配字面量起始标记、代码/数学/原始 HTML 内部保持原样的围栏，以及紧跟在完整 HTML 注释或简单成对 `<div>` 之后的提示框；复杂 HTML 块则需要在其后保留空行；默认的 `'research'` 配置会按字面处理标题）的文档时，请向 `ResearchDocument` 或 `parseResearchMarkdown` 传入 `sourceProfile="docusaurus"`。阅读器和编辑器通过 Prism 声明的 KaTeX 依赖进行渲染；Markdown 分词器随 Prism 一同提供，使用方无需再覆盖第二个渲染器版本。图表会居中显示至其自然宽度，并在窄屏上缩小至 75% 后再启用水平滚动；自定义渲染器可以通过 `@omnitron-dev/prism/components/doc-layout` 中的 `diagramMediaStyle(viewBox, fit)` 和 `useDiagramFontRevision(fontFamily)` 复用相同的尺寸逻辑。

## 统一的视觉体系 {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="zh" />

颜色取自 `theme.palette`，编辑器与图谱的圆角取自 `theme.shape.borderRadius`。请通过 [Prism 主题](./theme.md) 覆盖这些值，而不是添加全局 `button` 或 `input` CSS。科学组件还暴露了两个可继承的 CSS 变量：

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

第一个变量控制结构边界，第二个变量控制键盘焦点及编辑器的插入指示器。选中状态仅改变颜色而不引起布局移动。React Flow 的节点、控件、连线和可搜索索引均继承同一套调色板，原生画布控件的作用域仍限定在图谱内部。

`className` 和 `sx` 支持按实例进行样式组合。图谱和编辑器的标签均可配置，传入 `labels` 对象即可对其控件进行本地化。图谱的 `renderDetails` 插槽可以承载特定于应用的修订与校验信息，而无需将 Prism 与该应用的后端耦合。

## 保持文档语义与知识语义分离 {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="zh" />

`ResearchEditor` 接收 `initialSource`。其 `onChange` 回调会传出一个 `ResearchSnapshot`，调用 `getSource()` 即可获取当前精确的源码。命令式句柄 `ResearchEditorHandle.getSnapshot()` 读取的状态与此相同，包括最近一次派发的事务。如果 ProseMirror 过滤器拒绝了文档、块源码或链接编辑事务，编辑器会触发 `source_rejected`，并保持编辑对话框开启且完整保留用户输入。加载不同版本时请更换 React key，或在替换前显式协调现有草稿。`readOnly` 会在 contenteditable 表面本身禁用编辑。

已注册的科学小组件使用显式的类型/版本条目。文档本身无法授权新的可执行小组件。不受支持的源码块会被原样保留，更改宿主的小组件注册表也不会丢弃当前草稿。

`KnowledgeGraph` 接收具有稳定实体标识与关系标识的 `KnowledgeGraphData`。关系带有有序的输入/输出端口，不会扁平化为任意的成对连边。组件在投影前会校验引用完整性，并使用 `visibleBudget` 限制展示的邻域范围，被省略的关系会被显式计数。拖拽仅通过 `onLayoutChange` 更新视觉坐标，而不会改变知识关系本身。

边角色会统一测量并放置，其标签框互不重叠且避开节点边界。虚线引导线用于维持与偏移标签之间的关联；重复的角色绝不会被合并。`edgeLabelGap` 和 `edgeLabelMaxWidth` 用于配置间距与换行。自适应视图（Fit-to-view）会将标签范围一并纳入计算。点击连线可选中对应关系；拖拽仍只改变坐标。展开图谱会打开一个全屏对话框，其无障碍名称来自可见的图谱标题（`labels.title`），按下 Escape 或点击收起按钮后，键盘焦点会恢复至内联的展开按钮（`labels.expand` / `labels.collapse`）。

宿主应用负责持久化、权限控制、版本选择和证明检查。视觉选中状态或已渲染的公式并非证明凭证。请由宿主通过 `renderDetails` 和常规 Prism 组件提供已校验状态与诊断信息。

## 原地公式编辑 {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="zh" />

行内公式和块级公式均可直接在文档内部打开编辑。点击公式，或使用方向键进入相邻的行内公式即可编辑。按下 `Ctrl/Command + Shift + M` 可插入行内公式。按下 `Escape` 或 `Enter` 返回文档；`Shift + Enter` 仍保留给 MathLive 使用。边界方向键可导航离开公式。若块级公式没有相邻的可达文本节点，退出时会自动创建一个可编辑段落。公式编辑（包括在 LaTeX 源码字段中的修改）均会纳入文档的撤销/重做历史记录。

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

`math.labels` 用于本地化宿主控件；`math.locale` 用于选择 MathLive 的区域设置。MathLive 使用文档级全局区域设置和虚拟键盘，同一页面上的编辑器应共享应用的区域设置。宿主可以通过 `math.options` 配置宏、行内快捷输入和按键绑定。这些属于初始的受信任设置：如需替换，请重新挂载输入框。导入的文档文本绝不会提供可执行的配置。

`MathInput` 也可以独立使用。请传入受控的 `value` 和 `onChange`；返回 `false` 将同步拒绝本次编辑。`onExit` 将焦点交还给宿主，`onHistory` 将撤销/重做委托给宿主的事务历史。`readOnly`、标签和值均保持响应式更新。草稿存储与冲突解决由宿主负责。

可视化引擎采用 [MathLive](https://mathlive.io/mathfield/guides/integration/)，并在首次编辑时按需加载。字体已本地打包；组件不会加载 CDN 资源、音频文件或计算引擎。MUI 控件和键盘配色均继承自 Prism 主题。净化器（sanitizer）会在保留数学排版、可编辑输入槽及本地 SVG 图标的同时，移除活动脚本标记与外部资源引用。即使可视化引擎加载失败，LaTeX 源码输入框依然可用。

未修改的块会完整保留其原始源码（包括换行符）。已编辑的块会序列化为 Markdown/LaTeX，而相邻未修改的块则保持逐字节完全一致。不受支持的数学元数据会保留在源码保留型块编辑器中。空的可视化占位槽会显式存储为 `\placeholder{}`。语法错误会连同其源码一起保持可见。当超出输入或文档限制时，变更会被原子性拒绝，而不会保存截断后的表达式。

此处仅提供记号编辑功能，并不用于判定数学等价性、校验证明或授予凭证；这些操作属于宿主验证服务的职责。长度限制也不为任意 LaTeX 或受信任的自定义宏设定执行时间上限。

### 知识图谱中的观察徽章 {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` 和 `KnowledgeRelation` 均接收可选的 `badges: readonly KnowledgeBadge[]`。每个徽章包含一个 `label` 和一个可选的 MUI `tone`（`default`、`info`、`success`、`warning`、`error`）。画布与索引会渲染相同的自动换行 MUI 纸片（Chip）；徽章文本也会参与索引搜索。更新观察结果时，会保留对象标识、选中状态以及关联结构。

徽章是由宿主提供的观察结果。Prism 不会根据颜色、关系或成功的布局结果来推断证明有效性或依赖项的时效性。请将彼此独立的维度分开表示，例如 `Judgment verified` 和 `Review dependencies`，并在检查器中保留精确的观察标识。

在导航嵌套邻域（`KnowledgeLocation`、`KnowledgeNeighborhoodRequest`、`KnowledgeViewport`）时，请使用 `@omnitron-dev/prism/components/knowledge-graph` 中的 `useKnowledgeNavigation`，以确保在图谱切换过程中焦点与重复端口边界保持可预测。同一子路径还导出了图模型工具函数 `validateKnowledgeGraph`、`projectKnowledgeGraph`、`incidenceGraph` 和 `defaultKnowledgeGraphLabels`，用于在 React 之外校验与投影有界视图。

## 协同编辑、草稿与审阅工作流 {#collaborative-editing-and-reviews}

与 [`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx) 配合使用时，
`@omnitron-dev/prism/components/research-editor` 提供端到端的协同编辑与出版审阅原语：

- **实时协同与离线草稿：** `CollaborativeResearchEditor` 使用
  `ResearchCollaboration` 和 `createNetronResearchTransport` 对 `ResearchEditor`
  进行封装，支持流式传输范围编辑、协作者选区（`ResearchPeerSelection`）、
  修订历史（`ResearchHistoryTransport`）和区域级冲突解决（`ResearchMergePlan`），
  同时通过 `openResearchDraft` 和 `listResearchDrafts` 持久化保存离线草稿
  （在并发会话或会话被吊销时抛出 `ResearchDraftConflictError` 或
  `ResearchDraftRevokedError`）。
- **大型文章、表格与可视化公式：** `createResearchArticle` /
  `createResearchArticleAsync` 将大型科研手稿索引为保留源码位置信息的分页内容
  （`ResearchArticle`、`ResearchComparison`、`createResearchQuoteMapper`、
  `researchArticleLimits`、`researchLimits`；当向 `createResearchArticleAsync`
  传入 `signal` 时，它会在首次同步解析前让出一个微任务，从而跳过同一轮中已被取代的编辑工作，
  并在中止时立即清除计时器），同时 `ResearchEditor` 支持跨文章分页编辑、
  在 TipTap 中重组表格，以及在重新索引后保留公式草稿。
- **讨论、修订建议与工作流：** `ResearchDiscussions`、`ResearchSuggestions`、
  `ResearchWorkflow` 和 `ResearchNotifications` 将锚定段落讨论串、`@` 提及、
  修改建议以及多阶段审批状态连接到 Titan-Lumen RPC 传输层。
- **审阅路由、分析与收件箱：** `ResearchRouteBuilder` 用于编辑带条件的嵌套审批路由及审阅者阶段
  （`createResearchRoute`、`researchRouteError`）；`ResearchReviewDashboard` 和
  `ResearchReviewInsights` 可筛选实时审阅窗口（将每次访问的并发页面加载限制为最多 2 个并合并尾部刷新）、
  从趋势柱状图跳转至匹配文档，以及导出经授权的 CSV/JSON 报告（`exportReviewOverview`、
  `researchReviewMetrics`）；`ResearchNotificationCenter` 和 `ResearchInbox`
  用于展示个人收件箱条目，并通过 Netron 同步已读回执。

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
