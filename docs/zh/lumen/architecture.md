---
id: "zh/lumen/architecture"
slug: "/zh/docs/lumen/architecture"
title: "Lumen 架构"
description: "追踪文档从解析、访问投影、静态渲染、本地搜索到浏览器激活的全过程。"
locale: "zh"
canonicalId: "lumen/architecture"
canonicalSha256: "07df836c21569793"
---

# Lumen 架构 {#lumen-architecture}

Lumen 将文档语义、发布产物与浏览器行为分离。编译器生成带类型的语法树；语料库分配文档标识并解析引用；发布器输出面向选定受众的产物。随后，受信任的 React 组件使选定区域具备交互能力。这种分离让同一份文档无需被视为应用模块，即可同时供给网页、Markdown 客户端、搜索索引或 PDF。

## 探索流水线 {#explore-the-pipeline}

在这个可运行的 Prism 示例中选择一个阶段。解析、链接解析、验证、投影和发布面板展示了从已安装的 Lumen API 中为一个小型虚构语料库捕获的结果。**Activate**（激活）阶段包含真实的 React 状态更新。选择阶段本身不会重建站点或启动服务。

<PrismExample example="lumen-pipeline" hydrate="visible" locale="zh" />

**Verify**（验证）阶段将有效链接与缺失目标进行对比；**Project**（投影）阶段说明为何在发布前移除受限内容与在浏览器中隐藏它截然不同。**Render**（渲染）阶段可让你检查 HTML、Markdown、搜索记录以及代理索引。源码面板展示了此处使用的示例组件。

## 追踪文档流转 {#follow-a-document}

| 阶段 | 输入 | 输出 | 运行环境 |
| --- | --- | --- | --- |
| 解析（Parse） | Markdown/PDX 与 frontmatter | `LumenDocumentAst`、位置信息及诊断信息 | 构建过程；解析 API 也可独立使用 |
| 装配（Assemble） | 已解析的文档与路由配置 | 包含 ID、路由、锚点及声明关系的 `CorpusGraph` | 构建过程 |
| 验证（Verify） | 图谱、文档树与选定门禁 | 带有错误或警告的命名结果 | CLI 或自定义集成 |
| 投影（Project） | 语料库及受众角色 | 允许访问的文档和章节，以及衍生元数据 | 公开渲染、建立索引与导出之前 |
| 发布（Publish） | 投影后的文档、受信任布局与孤岛注册表 | HTML、打包资源、Pagefind 文件、Markdown 镜像及代理导出 | 构建过程 |
| 激活（Activate） | 已发布的 HTML、孤岛描述符与客户端注册表 | `LumenShell` 下的交互式组件 | 读者浏览器 |

这些阶段描述的是职责划分，并不意味着每条命令都会运行全部门禁。[验证能力对照表](#what-checks-prove)解释了这一区别。浏览器激活既不会重新解析整个源语料库，也不会启动 Titan 服务。

## 文档即数据，组件即受信任代码 {#a-document-is-data-a-component-is-trusted-code}

公共入口 `@omnitron-dev/lumen-ast` 导出了 `parseDocument`、`parseDocumentSync`、类型化节点及转换函数。解析器接受 Markdown、受支持的指令以及字面量 PDX 小部件，不会执行文档文本中的 MDX 导入、任意 JavaScript 表达式或事件处理表达式。

```typescript
import { parseDocument } from '@omnitron-dev/lumen-ast';

const document = await parseDocument(
  '# Installation\n\nRead [configuration](./configuration.md).',
  'docs/installation.md',
);
console.log(document.children.map(node => node.type));
```

小部件通过名称引用站点受信任注册表中的组件，并传入可序列化的数据。构建阶段需要该组件来生成有价值的初始预览；浏览器则需要对应的注册项来附加交互行为。缺失注册项属于集成错误，系统不会根据名称推断出新组件。

```jsx
<PrismExample example="doc-layout" hydrate="visible" />
```

`PrismExample` 是本网站对 Prism 中 `ComponentExample` 的封装；它并非每个项目都可用的内置 Lumen 标签。其源码与预览来自同一个示例模块。有关注册和源码展示的详细信息，请参阅[内容编写](./authoring.md)。

## 图谱连接文档 {#the-graph-connects-documents}

`CorpusGraph` 存储文档 ID、源路径、输出路由、标题锚点、数学对象及各类关系。链接可通过图谱进行解析，而不必仅依赖文件名。显式依赖边参与依赖排序；普通导航链接则可以成环。

`lumen types --outDir generated` 会发布公开文档 ID、路由及数学对象 ID 的联合类型。应用程序可在需要编译期标识符检查的位置使用这些声明。但这不会自动为应用代码中的每个 Markdown 链接或任意字符串添加类型。

## 检查能证明什么 {#what-checks-prove}

| 检查项 | 已实现的验证依据 | 局限性 |
| --- | --- | --- |
| 解析与路由装配 | 语法诊断；拒绝重复的 ID/路由以及无效路由 | 语法有效的文档仍可能包含错误的陈述 |
| `linksGate` 与 `anchorsGate` | 内部目标与片段在语料库中可解析 | 外部 URL 与线上 HTTP 行为需要单独检查 |
| `codeDefaultsGate` | 将选定的文档默认值与受支持的 TypeScript 声明（含显式引用的源文件）进行比对 | 无法推断所有运行时默认值或配置分支 |
| `undocumentedExportsGate` | 将声明的符号及选定的源码导出与文档依据进行匹配 | 提及某个符号并不代表覆盖了其行为说明 |
| `codeExamplesGate` | 拒绝空的顶层代码块 | 不会编译或执行示例代码 |
| `mathKernelGate` | 数学依赖/引用完整性、成环检查及过期翻译诊断 | 它不是证明助手或定理验证器 |
| `typescript twoslash` 代码围栏 | 使用打包标准库对该代码围栏执行 TypeScript 语言服务分析 | 不会执行示例，也不会解析本网站的工作区依赖 |

`lumen check` 运行内置门禁集与已配置的自定义门禁；`--gates` 用于选择子集。`lumen build` 执行解析/路由检查、已配置的链接/锚点检查及自定义门禁，但不会隐式运行整个 `check` 套件。当遇到失效链接或锚点必须中止发布时，应将其配置为 `throw`。

本仓库额外添加了源码、导入、路由及浏览器检查，以验证其自身作出的承诺。这些脚本属于网站集成部分，并非新建 Lumen 项目自动继承的能力。任何失败都应明确指出依据：解析错误、未解析的锚点、无效导入、不可访问的控件或不准确的文字描述。

## 单一公开投影，多种输出产物 {#one-public-projection-several-outputs}

默认受众为匿名用户。`projectDocumentAst`、`projectCorpusDocument` 和 `projectCorpus` 会在生成公开输出之前应用访问规则。投影后的树为 HTML、搜索文本、Markdown 镜像和代理导出提供内容。公开导航与布局数据必须使用同一份投影语料库。

静态产物在请求时没有身份校验。任何拿到受限构建产物的人都可以读取其中的文件，包括搜索分片和 Markdown 导出。请将公开产物与受限产物保持在不同的发布边界内，并检查所有输出格式。隐藏导航项并不是访问控制策略。

Pagefind 会在构建期间创建本地索引。浏览器从站点主机获取已发布的模块和分片；普通查询不需要搜索 SaaS 或 Titan 端点。你的托管日志、自定义孤岛、分析工具以及额外的搜索提供商仍属于独立的隐私决策。Pagefind 会按每篇文档的规范区域设置（canonical locale）对其进行索引（仅在省略时回退到配置的默认值），生成按区域设置划分的标题索引（`lumen-titles.<tag>.<hash>.json`），并在日语 ICU 支持检测到无歧义边界时，生成经过校验的日语分词表（`lumen-segments.ja.<hash>.json`），按需加载并进行摘要校验。Worker 搜索客户端和内联搜索客户端均使用 `pagefind-entry.json` 的 SHA-256 作为其元数据缓存标签，每次文件传输允许 15 秒空闲时间与 90 秒总时长，并在遇到瞬时网络错误或 408/429/5xx 错误时执行一次绕过缓存的重试；请将整个 `pagefind/` 目录一并部署，并显式验证生成的语言索引。

对于托管在 `/manual/` 下的手册，请将自定义 `LumenSearchDialog` 指向 `/manual/pagefind/pagefind.js`。Lumen 0.4.13 以相对于索引的路径存储路由，并交由 Pagefind 解析部署前缀。其公开的 `buildSearchIndex` 条目包含完整站点路径，并遵循 `trailingSlash` 配置。

## 静态 HTML 与选择性 React 激活 {#static-html-and-selective-react-activation}

`@omnitron-dev/lumen-ui` 导出了 `LumenShell`、孤岛运行时原语、导航及搜索组件。孤岛共享外壳的 React provider 上下文。其 `load`、`idle`、`visible`、`interaction` 或自定义 `on<event>` 触发器控制激活时机（props 会跨越严格的 JSON 边界，上限为 `MAX_ISLAND_PROPS_BYTES` = `256 KiB` 以及 `64` 层嵌套）。运行时会保留服务端预览，直到其替代内容提交；在延迟代码加载期间，原始 HTML 始终可用。

本手册为其页眉、搜索和示例提供了全站客户端。对于使用默认布局和客户端的项目，Lumen 会在包含文档标签页、图表或小部件的页面上加载客户端。如果手册中唯一的控件是 `:::tabs` 分组，它将获得键盘导航支持，且同一构建中的纯 Markdown 页面无需任何客户端脚本。所有面板在激活前都保持可读。在标签页水合（hydration）期间，已经包含键盘焦点的面板优先于 URL 片段，并将其值传播到匹配的 `syncKey` 分组；同时，`LumenShell` 会延迟折叠静态标签面板，直到文档中任意位置正在进行的指针按压动作结束，从而避免标签组下方的链接在点击时发生位移。

孤岛并非安全沙箱。其受信任的组件代码拥有客户端应用的常规能力。隔离的 QuickJS 演练场是另一套具有不同边界的执行机制。切勿将孤岛的延迟加载用作访问限制。

Mermaid 同样是一种独立的浏览器工作负载：其实际引擎会在激活后将图表源码转换为 SVG。在没有 JavaScript 的情况下，读者仍可看到源码回退内容。语法高亮、显式请求的 Twoslash 分析以及 KaTeX HTML 排版可以在构建期间完成。这些操作的开销各不相同，不应笼统地将所有特性都宣称为完全静态。

### 渲染大型语料库 {#rendering-a-large-corpus}

从 Lumen 0.4.13 起，渲染器默认每次并行处理四篇文档。可在 `lumen.config.ts` 中设置 `renderConcurrency` 来选择其他正整数。单页的 30 秒超时计时自其开始渲染时起算。如果某一页失败，Lumen 会取消当前活跃的渲染任务，并保留上一次已发布的版本。即使靠后的页面先完成渲染，路由和清单条目仍按语料库顺序排列。渲染器会在页面之间让出执行权，以便在并行构建期间让挂起（suspended）的 React 预览完成加载。对于使用单一不可变 Prism 标识的静态构建，`externalSsrStyles: true`、`cacheSsrThemes: true`（由 `@omnitron-dev/prism/core` 中的 `createPrismSsrThemeScope()` 支持）、`singleClientStylesheet: true` 和 `compactCodeLines: true` 可跨页面去重公共 CSS 与行包装元素。编程式调用方可将语料库加载、检查与渲染包裹在 `withLumenProject(root, async ({ config, build }) => { ... })` 中。
[静态渲染器](https://github.com/omnitron-dev/omni/blob/v0.4.42/packages/lumen/src/ssg/ssg-engine.ts)

## 格式与运行时入口点 {#formats-and-runtime-entry-points}

| 需求 | 公共入口点或命令 | 集成边界 |
| --- | --- | --- |
| 解析或转换文档 | `@omnitron-dev/lumen-ast` | 类型化语法树与输出转换 |
| 浏览器代码高亮或图表 | `@omnitron-dev/lumen-ast/highlight`, `/diagrams` | 加载特定的浏览器功能；避免宽泛的面向服务端导入 |
| 静态项目 | `@omnitron-dev/lumen`, `lumen check/build/serve` | 构建配置、语料库、布局与部署 |
| 共享 UI 与孤岛组件 | `@omnitron-dev/lumen-ui`, `/runtime`, `/layout`, `/blocks`, `/search` | 显式注册组件与客户端行为 |
| PDF | `lumen pdf`, `@omnitron-dev/lumen-ast/typst` | 仅限 Node 的离线 Typst Worker；选定的版面章节与字体 |
| 本地智能体访问 | `lumen mcp --stdio` | 匿名本地语料库投影；仅限 Node 的 MCP 契约 |
| 经认证的实时文档 | `@omnitron-dev/titan-lumen` | 宿主应用、已准入的 Netron 身份、持久化与策略 |

PDF 导出使用内置字体和内存源码的真实 Typst 编译器，不进行包注册表或宿主机字体查找。不支持的数学公式或缺失的字形会导致失败；图表在此输出中会保留源码。它是一种文档导出，而不是站点 React 布局的屏幕截图。

Titan-Lumen 暴露了 `LumenService`、其模块工厂、访问过滤、感知修订版本的实时编辑以及 `LumenMcpAdapter`（参见 [Titan-Lumen 模块指南](../titan/modules/lumen.mdx)）。角色来自已准入的 Netron 调用。HTTP MCP 适配器通过宿主现有的 Netron 处理程序进行委托，不会另行建立认证栈或监听器。本地文件搜索与静态 Pagefind 搜索相互独立。可选配置的知识库会增加额外的检索依赖。当前的服务端搜索接受 `locale` 选项，但并未将其应用于任一数据源；请勿将该选项用作强制语言过滤器。修正此问题需要一个在结果数量限制生效前应用的共享过滤契约，其中也包括知识库检索。

## 复现演练流程 {#reproduce-the-walkthrough}

在本网站仓库中，`.xec/tasks/lumen-example.js` 中的 Xec 任务会使用公共包导出构建一个包含两篇文档的临时语料库。它会运行真实的解析器、图谱、链接/锚点门控、受众投影、序列化器和 Pagefind 构建器，然后将其结果捕获到 `src/data/lumen-pipeline.json` 中。

在完成冻结依赖安装后，从网站仓库根目录运行：

```bash
pnpm exec xec run check-lumen-example
```

该检查会将捕获的结果与已安装的 SDK 进行对比，其中包括一个故意设置的失效链接，以及从公开输出中省略示例中团队备注的验证。常规的 `pnpm build` 包含此检查。使用 `pnpm exec xec run update-lumen-example` 可重新生成测试夹具以供审查。这是一项网站演示检查，并非额外的内置 Lumen 命令。完整的静态站点仍然需要各自独立的构建和浏览器验证。

## 审阅实现代码 {#review-the-implementation}

主要的源码边界包括 `packages/lumen-ast/src/compiler`、`packages/lumen/src/corpus`、`packages/lumen/src/gates`、`packages/lumen/src/ssg`、`packages/lumen/src/search`、`packages/lumen-ui/src/hydration` 以及 `packages/titan-lumen/src`。包清单定义了哪些入口点是公开的。请阅读您所依赖行为的实现代码和测试；导出的类型名称和历史审计报告本身并不能确立该行为。

## 另请参阅 {#see-also}

- [用例与部署职责](./use-cases.md)
- [工程对比](./comparison.md)
- [运行示例展示](./showcase.md)
- [编写与导出命令](./authoring.md)
- [本网站的实现](./this-site.md)
