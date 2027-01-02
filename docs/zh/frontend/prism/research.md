---
sidebar_position: 12
id: "zh/frontend/prism/research"
slug: "/zh/docs/frontend/prism/research"
title: "研究工作区"
description: "基于共享 MUI 主题的科学文档、块级编辑与类型化知识图谱。"
locale: "zh"
canonicalId: "frontend/prism/research"
canonicalSha256: "c946942a2327718a"
---

# 研究工作区 {#research-workspaces}

Prism 为研究型应用提供可独立组合的组件：

| 组件 | 导入路径 | 职责 |
| --- | --- | --- |
| `ResearchDocument`、`ResearchArticle`、`ResearchComparison`、`ResearchDiagram` | `@omnitron-dev/prism/components/research` | 渲染 Markdown、公式、独立 Mermaid 图表（`embeddedMedia="text"` 严格的文本流程图白名单）、带索引的多页文章、分页对比视图（支持受控/非受控变更导航及 `renderChangeActions`）以及精确的源码映射引用（`createResearchArticle`、`createResearchQuoteMapper`） |
| `ResearchEditor`、`CollaborativeResearchEditor`、`MathInput` | `@omnitron-dev/prism/components/research-editor` | 编辑科学文档块、表格和可视化 LaTeX 公式，支持基于 Netron 的实时协作（`ResearchCollaboration`、`createNetronResearchTransport`）、持久化离线草稿（`openResearchDraft`、`listResearchDrafts`）、修订历史、锚定讨论及修改建议 |
| `ResearchRouteBuilder`、`ResearchReviewDashboard`、`ResearchReviewInsights`、`ResearchNotificationCenter` | `@omnitron-dev/prism/components/research-editor` | 设计条件分支多阶段审阅路由（`createResearchRoute`、`researchRouteError`），查看审阅分析与趋势（`exportReviewOverview`、`researchReviewMetrics`），并渲染由非 UI 控制器 `ResearchInbox`（`new ResearchInbox(transport)`）驱动的个人收件箱通知 |
| `KnowledgeGraph`、`useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | 检查实体、类型化关系及嵌套邻域，支持保留焦点的导航与有界端口 |

请为每个组件导入对应的 `styles.css` 子路径，并在应用的 Prism 主题下进行渲染。按钮、搜索框、插入对话框和块菜单均使用 MUI 构建，因此应用级的组件覆写与区域设置（locale）同样会在工作区内生效。

`parseResearchMarkdown` 无需加载公式渲染器即可识别行内公式与块级公式。在渲染声明了显式 `{#id}` 标题锚点、带命名空间的 `#fragment` 链接以及 Docusaurus 风格提示框（`:::tip[Title]`、`:::tip "Title"`、`:::tip{title="Title"}`，通过在外层对上增加冒号实现嵌套提示框，在扁平化前应用深度限制的字面未闭合起始标记，代码块/数学公式/原始 HTML 中保持完整的围栏，以及紧跟在完整 HTML 注释或简单成对 `<div>` 之后的提示框；复杂 HTML 块之前需要空行；默认 `'research'` 配置文件则按字面处理标题）的文档时，请向 `ResearchDocument` 或 `parseResearchMarkdown` 传入 `sourceProfile="docusaurus"`。阅读器与编辑器通过 Prism 声明的 KaTeX 依赖进行渲染；Markdown 分词器随 Prism 一同提供。使用方无需再覆写第二个渲染器版本。图表会居中显示至其自然宽度，在窄屏上缩小至 75% 后再出现横向滚动；自定义渲染器可以通过 `@omnitron-dev/prism/components/doc-layout` 中的 `diagramMediaStyle(viewBox, fit)` 和 `useDiagramFontRevision(fontFamily)` 复用相同的尺寸计算逻辑。

## 统一的视觉系统 {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="zh" />

颜色取自 `theme.palette`，编辑器与图谱的圆角半径取自 `theme.shape.borderRadius`。请通过 [Prism 主题](./theme.md) 覆写这些设置，而不要添加全局的 `button` 或 `input` CSS。这些科学组件还暴露了两个可继承的 CSS 变量：

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

第一个变量控制结构边界，第二个变量控制键盘焦点及编辑器的插入指示器。选中状态仅改变颜色而不会引起布局位移。React Flow 节点、控件、边以及可搜索索引都会继承同一套调色板。原生画布控件的作用域仍限定在图谱内部。

`className` 与 `sx` 支持按实例进行样式组合。图谱与编辑器的标签文本均可配置，传入 `labels` 对象即可本地化其控件文本。图谱的 `renderDetails` 插槽可以包含特定于应用的修订与验证信息，而无需将 Prism 与该应用的后端耦合。

## 分离文档语义与知识语义 {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="zh" />

`ResearchEditor` 接收 `initialSource`。其 `onChange` 回调会传递一个 `ResearchSnapshot`；调用 `getSource()` 可获取精确的当前源码。命令式句柄 `ResearchEditorHandle.getSnapshot()` 读取的是同一份状态，包括最后一次提交的事务。如果 ProseMirror 过滤器拒绝了文档、块源码或链接编辑事务，编辑器会触发 `source_rejected`，并保持编辑对话框打开且保留用户的输入内容。加载不同版本时请更换 React key，或在替换前显式协调现有草稿。`readOnly` 会禁用 contenteditable 编辑面自身的编辑能力。

已注册的科学小部件使用显式的类型/版本条目。文档本身无权授权新的可执行小部件。不支持的源码块仍会保留原样，更改宿主的小部件注册表也不会丢弃草稿。

`KnowledgeGraph` 接收具有稳定实体与关系标识的 `KnowledgeGraphData`。关系带有有序的输入/输出端口：它们不会被扁平化为随意的成对边。该组件在投影前会校验引用关系，并使用 `visibleBudget` 限制显示的邻域规模，被省略的关系会被显式计数。拖拽操作会通过 `onLayoutChange` 更新视觉坐标，但不会改变知识关系本身。

边的角色标签会一起测量并放置，使用互不重叠的标签框并避开节点边界。虚线引导线保留了与发生偏移的标签之间的关联；重复的角色绝不会合并。`edgeLabelGap` 和 `edgeLabelMaxWidth` 用于配置间距和换行。“适应视图（Fit-to-view）”会包含标签所占区域。点击连线可选中该关系；拖拽仍只会改变坐标。展开图谱会打开一个全屏对话框，其无障碍名称来自可见的图谱标题（`labels.title`），按下 Escape 或点击收起按钮会将键盘焦点恢复至行内展开按钮（`labels.expand` / `labels.collapse`）。

宿主应用负责持久化、权限控制、版本选择以及证明校验。视觉选中状态或已渲染的公式并不构成证明凭证。请由宿主通过 `renderDetails` 和普通 Prism 组件提供已验证状态与诊断信息。

## 就地公式编辑 {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="zh" />

行内公式与独立公式均可在文档内部直接打开。点击公式，或使用方向键进入相邻的行内公式即可编辑。`Ctrl/Command + Shift + M` 可插入行内公式。按 `Escape` 或 `Enter` 返回文档；`Shift + Enter` 仍保留给 MathLive 使用。边界方向键可移出公式区域。当独立公式没有可达的相邻文本块时，退出编辑会自动在旁创建一个可编辑段落。公式编辑（包括来自 LaTeX 源码输入框的修改）均会纳入文档的撤销/重做历史。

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

`math.labels` 用于本地化宿主控件文本；`math.locale` 用于选择 MathLive 的区域设置。MathLive 使用文档级共享的区域设置和虚拟键盘，同一页面上的编辑器应共享应用的区域设置。宿主可通过 `math.options` 配置宏、行内快捷方式及按键绑定。这些属于初始的受信任设置：如需替换，请重新挂载输入框。导入的文档文本绝不能提供可执行配置。

`MathInput` 也可独立使用。传入受控的 `value` 和 `onChange`；返回 `false` 会同步拒绝本次编辑。`onExit` 将焦点交还给宿主，`onHistory` 则将撤销/重做委托给宿主的事务历史。`readOnly`、标签及值均保持响应式更新。宿主负责草稿存储与冲突解决。

可视化公式引擎为 [MathLive](https://mathlive.io/mathfield/guides/integration/)，会在首次编辑时按需加载。字体已在本地打包；该组件不会加载 CDN 资源、音频文件或计算引擎。MUI 控件与键盘颜色继承自 Prism 主题。净化器（sanitizer）在移除动态脚本标记和外部资源引用的同时，会保留数学排版布局、可编辑输入接收器及本地 SVG 图标。若可视化加载失败，LaTeX 源码输入框仍可正常使用。

未修改的块会保留其精确源码（包括换行符）。已编辑的块会序列化为 Markdown/LaTeX；相邻未修改的块则保持逐字节一致。不支持的数学元数据会保留在源码保留型块编辑器中。空的可视化槽位会显式存储为 `\placeholder{}`。语法错误会连同其源码一起保持可见。超出输入与文档限制时，变更会被原子性拒绝，而不会保存被截断的表达式。

此功能属于记法编辑，并不用于确立数学等价性、验证证明或授予凭证；这些操作属于宿主验证服务的职责。长度限制也不构成对任意 LaTeX 或受信任用户自定义宏的执行时间上限。

### 知识图谱中的观察徽章 {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` 和 `KnowledgeRelation` 支持可选的 `badges: readonly KnowledgeBadge[]` 属性。每个徽章包含一个 `label` 和一个可选的 MUI `tone`（`default`、`info`、`success`、`warning`、`error`）。画布与索引会渲染相同的自动换行 MUI 芯片（chip）；徽章文本也会参与索引搜索。更新观察结果时，会保留对象标识、选中状态及关联结构（incidence structure）。

徽章是由宿主提供的观察信息。Prism 不会根据颜色、关系或成功的布局推断证明有效性或依赖项的时效性。请保持独立维度的分离，例如 `Judgment verified` 与 `Review dependencies`，并在检查器中保留精确的观察标识。

在导航嵌套邻域（`KnowledgeLocation`、`KnowledgeNeighborhoodRequest`、`KnowledgeViewport`）时，请使用 `@omnitron-dev/prism/components/knowledge-graph` 提供的 `useKnowledgeNavigation`，以确保在图谱切换过程中焦点与重复端口边界保持可预测。同一子路径还导出了图谱模型工具 `validateKnowledgeGraph`、`projectKnowledgeGraph`、`incidenceGraph` 和 `defaultKnowledgeGraphLabels`，用于在 React 之外校验与投影有界视图。

## 协同编辑、草稿与审阅工作流 {#collaborative-editing-and-reviews}

与 [`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx) 配合使用时，
`@omnitron-dev/prism/components/research-editor` 提供端到端的协同编辑与发布审阅原语：

- **实时协同与离线草稿：** `CollaborativeResearchEditor` 使用 `ResearchCollaboration` 和
  `createNetronResearchTransport` 封装 `ResearchEditor`，流式传输范围编辑、协作者选区
  （`ResearchPeerSelection`）、修订历史（`ResearchHistoryTransport`）与区域级冲突解决
  （`ResearchMergePlan`），同时通过 `openResearchDraft` 和 `listResearchDrafts`
  持久化可靠的离线草稿（在会话并发冲突或已被吊销时抛出
  `ResearchDraftConflictError` 或 `ResearchDraftRevokedError`）。
- **大型文章、图表、对比与可视化数学公式：** `createResearchArticle` /
  `createResearchArticleAsync` 将大型科研手稿索引为保留源码位置的分页结构
  （`ResearchArticle`、`ResearchComparison`——支持 `initialChangeIndex`、受控的
  `changeIndex` / `onChangeIndexChange(index, change)` 以及
  `renderChangeActions(change, index)`；独立的 `ResearchDiagram` 提供
  `embeddedMedia?: 'inline' | 'text'`，允许在加载 Mermaid 之前使用严格的纯文本流程图，
  同时将非 Mermaid 引擎保留为源码块；以及 `createResearchQuoteMapper`、
  `researchArticleLimits`、`researchLimits`；当向 `createResearchArticleAsync` 传入
  `signal` 时，它会在首次同步解析前让出一个微任务，从而跳过同一事件循环中被后续编辑取代的工作，
  并在中止时立即清除计时器），同时 `ResearchEditor` 支持跨文章页面编辑、
  在 TipTap 中重组表格，并在重新索引期间保留公式草稿。
- **讨论、修订建议与工作流（配置/传输类型）：** TypeScript 接口 `ResearchDiscussions`、
  `ResearchSuggestions`、`ResearchWorkflow` 和 `ResearchNotifications`（作为 props
  传入 `CollaborativeResearchEditor` 的纯类型导出）将锚定段落讨论串、`@` 提及、
  修订建议与多阶段审批状态连接到 Titan-Lumen RPC 传输层。
- **审阅路由、分析与收件箱：** `ResearchRouteBuilder` 用于编辑条件嵌套审批路由与审阅人阶段
  （`createResearchRoute`、`researchRouteError`）；`ResearchReviewDashboard` 和
  `ResearchReviewInsights` 支持筛选实时审阅时间窗口（将每次访问的并发页面加载限制在最多 2 个，
  并合并尾部刷新请求）、从趋势柱状图跳转至匹配的文档，以及导出已授权的 CSV/JSON 报告
  （`exportReviewOverview`、`researchReviewMetrics`）；
  `<ResearchNotificationCenter inbox={...} />` 渲染由非 UI 控制器类 `ResearchInbox`
  （`new ResearchInbox(transport)`）驱动的个人收件箱条目，该类通过 Netron 同步已读回执。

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
  ResearchDraftRevokedError,
  createResearchRoute,
  type ResearchDraft,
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
  const store = await openResearchDraft(scope);
  try {
    return await store.load();
  } catch (err) {
    if (err instanceof ResearchDraftRevokedError) return null;
    throw err;
  } finally {
    store.close();
  }
}

export async function saveOfflineDraft(scope: ResearchDraftScope, draft: ResearchDraft) {
  const store = await openResearchDraft(scope);
  try {
    await store.save(draft);
    return true;
  } catch (err) {
    if (err instanceof ResearchDraftConflictError || err instanceof ResearchDraftRevokedError) {
      return false;
    }
    throw err;
  } finally {
    store.close();
  }
}
```
