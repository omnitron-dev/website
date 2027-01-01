---
sidebar_position: 12
id: "zh/frontend/prism/research"
slug: "/zh/docs/frontend/prism/research"
title: "研究工作区"
description: "采用共享 MUI 主题的科研文档、块级编辑与类型化知识图谱。"
locale: "zh"
canonicalId: "frontend/prism/research"
canonicalSha256: "b50b74936782df5c"
---

# 研究工作区 {#research-workspaces}

Prism 为研究型应用提供可独立组合的组件：

| 组件 | 导入路径 | 职责 |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison`, `ResearchDiagram` | `@omnitron-dev/prism/components/research` | 渲染 Markdown、公式、独立 Mermaid 图表（`embeddedMedia="text"` 严格限制纯文本流程图白名单）、带索引的多页文章、分页对比（支持受控/非受控变更导航及 `renderChangeActions`）以及精确源码映射的引用（`createResearchArticle`、`createResearchQuoteMapper`） |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | 编辑科研内容块、表格和可视化 LaTeX 公式，支持基于 Netron 的实时协作（`ResearchCollaboration`、`createNetronResearchTransport`）、持久化离线草稿（`openResearchDraft`、`listResearchDrafts`）、修订历史、锚定讨论及修改建议 |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox` | `@omnitron-dev/prism/components/research-editor` | 设计条件分支多阶段评审路由（`createResearchRoute`、`researchRouteError`）、查看评审分析与趋势（`exportReviewOverview`、`researchReviewMetrics`），以及管理个人收件箱通知 |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | 检查实体、类型化关系及嵌套邻域，提供保持焦点的导航和有界端口 |

为每个组件导入对应的 `styles.css` 子路径，并在应用的 Prism 主题下进行渲染。按钮、搜索栏、插入对话框和块菜单均使用 MUI 构建，因此应用级的组件覆盖配置和本地化设置同样会作用于工作区内部。

`parseResearchMarkdown` 无需加载公式渲染器即可识别行内公式和块级公式。当渲染声明了显式 `{#id}` 标题锚点、带命名空间的 `#fragment` 链接以及 Docusaurus 风格提示框（`:::tip[Title]`、`:::tip "Title"`、`:::tip{title="Title"}`、在外层添加额外冒号实现嵌套提示框、在扁平化之前应用深度限制的未匹配字面量开头标记、代码块/数学块/原始 HTML 内部保持完整的围栏标记，以及紧跟在完整 HTML 注释或简单成对 `<div>` 之后的提示框；复杂 HTML 块则需要空行分隔；默认的 `'research'` 配置文件会按字面处理标题）的文档时，请向 `ResearchDocument` 或 `parseResearchMarkdown` 传入 `sourceProfile="docusaurus"`。阅读器和编辑器通过 Prism 声明的 KaTeX 依赖进行渲染；Markdown 分词器随 Prism 一同发布，使用方无需覆盖第二份渲染器版本。图表会居中显示，最大不超过其固有宽度，并在窄屏上缩小至 75% 后再出现水平滚动条；自定义渲染器可以通过 `@omnitron-dev/prism/components/doc-layout` 中的 `diagramMediaStyle(viewBox, fit)` 和 `useDiagramFontRevision(fontFamily)` 复用相同的尺寸计算逻辑。

## 统一的视觉系统 {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="zh" />

颜色来自 `theme.palette`；编辑器和图谱的圆角来自 `theme.shape.borderRadius`。请通过 [Prism 主题](./theme.md) 覆盖这些值，而不要添加全局 `button` 或 `input` CSS。科研组件还暴露了两个可继承的 CSS 变量：

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

第一个变量控制结构边界，第二个变量控制键盘焦点及编辑器的插入指示器。选中状态仅改变颜色而不会引发布局偏移。React Flow 节点、控件、边以及可搜索索引都会继承同一套调色板，而原生画布控件的作用域仍限定在图谱内部。

`className` 和 `sx` 支持按实例进行样式组合。图谱和编辑器的标签均可配置；传入 `labels` 对象即可本地化其控件文本。图谱的 `renderDetails` 插槽可以承载应用特定的修订与验证信息，而无需将 Prism 与该应用的后端耦合。

## 保持文档语义与知识语义分离 {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="zh" />

`ResearchEditor` 接收 `initialSource`。其 `onChange` 回调会传递一个 `ResearchSnapshot`；调用 `getSource()` 即可获取精确的当前源码。命令式的 `ResearchEditorHandle.getSnapshot()` 读取相同状态，包括最近一次已传递的事务。如果 ProseMirror 过滤器拒绝了文档、块源码或链接编辑事务，编辑器会触发 `source_rejected` 并保持编辑对话框打开且保留用户的输入内容。加载不同版本时请更换 React key，或在替换前显式协调已有草稿。`readOnly` 会在 contenteditable 编辑表面本身禁用编辑。

已注册的科研微件使用显式的类型/版本条目。文档本身无权授权新的可执行微件。不受支持的源码块会被原样保留，更改宿主的微件注册表也不会丢弃草稿。

`KnowledgeGraph` 接收具有稳定实体与关系标识的 `KnowledgeGraphData`。关系具有有序的输入/输出端口，不会被扁平化为任意的成对连线。该组件在投影前会校验引用完整性，并使用 `visibleBudget` 限制所显示的邻域规模，被省略的关系会进行显式计数。拖拽操作会通过 `onLayoutChange` 修改视觉坐标，但不会改变知识关系本身。

边角色会进行统一测量和布局，其标签框互不重叠且避开节点边界。虚线引导线维持了连线与偏移标签之间的关联；重复的角色绝不会被合并。`edgeLabelGap` 和 `edgeLabelMaxWidth` 用于配置间距与换行。适应视图（Fit-to-view）的计算会包含标签所占区域。点击连线可选中对应关系；拖拽则继续仅修改坐标。展开图谱会打开一个全屏对话框，其无障碍名称取自可见的图谱标题（`labels.title`），按下 Escape 或收起按钮会将键盘焦点恢复至行内的展开按钮（`labels.expand` / `labels.collapse`）。

宿主应用负责持久化、权限控制、版本选择与证明检查。视觉选中状态或已渲染的公式并不代表证明证书。请由宿主通过 `renderDetails` 和常规 Prism 组件提供经过验证的状态及诊断信息。

## 就地公式编辑 {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="zh" />

行内公式和独立公式块均可在文档内部直接打开编辑。点击公式，或使用方向键进入相邻的行内公式即可编辑。`Ctrl/Command + Shift + M` 可插入行内公式。按 `Escape` 或 `Enter` 返回文档；`Shift + Enter` 仍保留给 MathLive 使用。边界方向键可从公式中移出。当独立公式块附近没有可达的文本相邻节点时，退出公式会自动创建一个可编辑段落。公式编辑（包括来自 LaTeX 源码输入框的编辑）都会纳入文档的撤销/重做历史。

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

`math.labels` 用于本地化宿主控件；`math.locale` 用于选择 MathLive 的区域设置。MathLive 使用文档级别的区域设置和虚拟键盘，同一页面上的多个编辑器应共享同一套应用区域设置。宿主可以通过 `math.options` 配置宏、行内快捷方式和快捷键绑定。这些属于初始的受信任设置：若要替换它们，请重新挂载输入组件。导入的文档文本绝不会提供可执行的配置。

`MathInput` 也可以独立使用。传入受控的 `value` 和 `onChange`；返回 `false` 将同步拒绝该次编辑。`onExit` 将焦点交还给宿主，而 `onHistory` 则将撤销/重做操作委托给宿主的事务历史。`readOnly`、标签和值保持响应式更新。宿主负责草稿存储和冲突解决。

可视化引擎采用 [MathLive](https://mathlive.io/mathfield/guides/integration/)，在首次编辑时按需加载。字体已在本地打包；该组件不会加载 CDN 资源、音频文件或计算引擎。MUI 控件和虚拟键盘颜色会继承 Prism 主题。净化器（sanitizer）在保留数学排版、可编辑输入槽及本地 SVG 图标的同时，会移除动态脚本标记和外部资源引用。如果可视化引擎加载失败，LaTeX 源码输入框仍可正常使用。

未修改的内容块会保留其精确源码，包括换行符。已修改的内容块会序列化为 Markdown/LaTeX；相邻的未修改块在字节级别上保持完全一致。不受支持的数学元数据会保留在保留源码的块编辑器中。空的视觉占位槽会显式存储为 `\placeholder{}`。语法错误会连同其源码一起保持可见。输入与文档长度限制会原子性地拒绝超出限制的变更，而不会保存被截断的表达式。

这仅是符号记法编辑，并不确立数学等价性、验证证明或授予证书；这些操作属于宿主验证服务的职责。长度限制也不对任意 LaTeX 或受信任的用户自定义宏构成时间复杂度上限。

### 知识图谱中的观察徽章 {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` 和 `KnowledgeRelation` 均接受可选的 `badges: readonly KnowledgeBadge[]`。每个徽章包含一个 `label` 以及可选的 MUI `tone`（`default`、`info`、`success`、`warning`、`error`）。画布与索引会渲染相同的自动换行 MUI Chip 组件；徽章文本也会参与索引搜索。更新观察结果会保留对象标识、选中状态以及关联结构。

徽章是由宿主提供的观察结果。Prism 不会根据颜色、关系或成功的布局结果推断证明有效性或依赖时效性。请将彼此独立的维度分开表示（例如 `Judgment verified` 和 `Review dependencies`），并在检查器中保留精确的观察标识。

在嵌套邻域之间导航（`KnowledgeLocation`、`KnowledgeNeighborhoodRequest`、`KnowledgeViewport`）时，请使用 `@omnitron-dev/prism/components/knowledge-graph` 中的 `useKnowledgeNavigation`，以便在图谱切换过程中使焦点和重复端口边界保持可预测的行为。同一子路径还导出了图谱模型工具函数 `validateKnowledgeGraph`、`projectKnowledgeGraph`、`incidenceGraph` 和 `defaultKnowledgeGraphLabels`，用于在 React 之外校验并投影有界视图。

## 协同编辑、草稿与审阅工作流 {#collaborative-editing-and-reviews}

与 [`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx) 配合使用时，
`@omnitron-dev/prism/components/research-editor` 提供端到端的协同编辑与发布审阅原语：

- **实时协同与离线草稿：** `CollaborativeResearchEditor` 使用 `ResearchCollaboration`
  与 `createNetronResearchTransport` 封装 `ResearchEditor`，支持流式范围编辑、对端选区
  （`ResearchPeerSelection`）、修订历史（`ResearchHistoryTransport`）与区域级冲突解决
  （`ResearchMergePlan`），同时通过 `openResearchDraft` 与 `listResearchDrafts`
  持久化离线草稿（在并发或已吊销会话场景下抛出 `ResearchDraftConflictError` 或
  `ResearchDraftRevokedError`）。
- **大型文章、图表、对比与可视化数学公式：** `createResearchArticle` /
  `createResearchArticleAsync` 将大型科研文稿索引为带源码定位的分页结构（`ResearchArticle`、
  `ResearchComparison`——支持 `initialChangeIndex`、受控的 `changeIndex` /
  `onChangeIndexChange(index, change)` 与 `renderChangeActions(change, index)`；独立的
  `ResearchDiagram` 支持 `embeddedMedia?: 'inline' | 'text'`，可在加载 Mermaid 之前提供严格纯文本流程图，
  同时将非 Mermaid 引擎保留为源码块；还包括 `createResearchQuoteMapper`、`researchArticleLimits`、
  `researchLimits`；向 `createResearchArticleAsync` 传入 `signal` 时，它会在首次同步解析前让出一个微任务，
  使同一轮次中被替代的编辑跳过解析工作，并在中止时立即清除定时器），同时 `ResearchEditor`
  支持跨文章分页编辑、在 TipTap 中重组表格以及在重新索引期间保留公式草稿。
- **讨论、修订建议与工作流：** `ResearchDiscussions`、`ResearchSuggestions`、
  `ResearchWorkflow` 与 `ResearchNotifications` 将锚定段落讨论串、`@` 提及、建议修改
  以及多阶段审批状态连接到 Titan-Lumen RPC 传输层。
- **审阅路由、分析与收件箱：** `ResearchRouteBuilder` 用于编辑带条件的嵌套审批路由与审阅阶段
  （`createResearchRoute`、`researchRouteError`）；`ResearchReviewDashboard` 与
  `ResearchReviewInsights` 支持筛选实时审阅窗口（将每次访问的并发页面加载限制在最多 2 个，
  并合并尾部刷新）、从趋势柱状图跳转至匹配文档以及导出经授权的 CSV/JSON 报告
  （`exportReviewOverview`、`researchReviewMetrics`）；`ResearchNotificationCenter` 与
  `ResearchInbox` 展示个人收件箱条目并通过 Netron 同步已读回执。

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
