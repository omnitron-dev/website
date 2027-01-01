---
id: "zh/lumen/architecture"
slug: "/zh/docs/lumen/architecture"
title: "Lumen 架构"
description: "追踪文档依次经过解析、访问投影、静态渲染、本地搜索和浏览器激活的完整流程。"
locale: "zh"
canonicalId: "lumen/architecture"
canonicalSha256: "8529106a099775e4"
---

# Lumen 架构 {#lumen-architecture}

Lumen 将文档语义、发布构建与浏览器行为相互分离。编译器生成强类型树；语料库负责分配文档标识并解析引用关系；发布器则输出选定受众的构建产物。随后，受信任的 React 组件使选定区域具备交互能力。这种分离让同一份文档可以同时供给网页、Markdown 客户端、搜索索引或 PDF 使用，而无需把文档源码当作应用模块来处理。

## 探索处理管线 {#explore-the-pipeline}

在这个可运行的 Prism 示例中选择一个阶段。解析、链接解析、验证、投影和发布面板会展示针对一个小型虚构语料库从已安装的 Lumen API 中捕获的结果。**Activate** 阶段包含真实的 React 状态更新。选择阶段本身不会重新构建站点或启动服务。

<PrismExample example="lumen-pipeline" hydrate="visible" locale="zh" />

**Verify** 阶段会对比已通过的链接与缺失的目标；**Project** 展示为什么在发布前移除受限内容不同于在浏览器中隐藏它。**Render** 允许你查看 HTML、Markdown、搜索记录以及智能体索引。源码面板展示了此处使用的示例组件。

## 跟踪文档流程 {#follow-a-document}

| 阶段 | 输入 | 输出 | 运行环境 |
| --- | --- | --- | --- |
| Parse | Markdown/PDX 与 frontmatter | `LumenDocumentAst`、位置信息与诊断信息 | 构建过程；解析 API 也可独立使用 |
| Assemble | 已解析文档与路由配置 | 包含 ID、路由、锚点及声明关系的 `CorpusGraph` | 构建过程 |
| Verify | 图谱、文档树与选定关卡 | 带有错误或警告的命名结果 | CLI 或自定义集成 |
| Project | 语料库及受众角色 | 允许访问的文档与章节，以及派生元数据 | 公开渲染、索引与导出之前 |
| Publish | 投影后的文档、受信任布局与孤岛注册表 | HTML、打包资源、Pagefind 文件、Markdown 镜像与智能体导出 | 构建过程 |
| Activate | 已发布的 HTML、孤岛描述符与客户端注册表 | `LumenShell` 下的交互式组件 | 读者浏览器 |

这些阶段描述的是职责划分，并不意味着每条命令都会运行所有关卡。[验证表](#what-checks-prove)解释了这一区别。浏览器激活既不会重新解析整个源语料库，也不会启动 Titan 服务。

## 文档是数据；组件是受信任的代码 {#a-document-is-data-a-component-is-trusted-code}

公开的 `@omnitron-dev/lumen-ast` 入口导出 `parseDocument`、`parseDocumentSync`、强类型节点与转换函数。解析器接受 Markdown、受支持的指令以及字面量 PDX 微件，不会执行文档文本中的 MDX 导入、任意 JavaScript 表达式或事件处理表达式。

```typescript
import { parseDocument } from '@omnitron-dev/lumen-ast';

const document = await parseDocument(
  '# Installation\n\nRead [configuration](./configuration.md).',
  'docs/installation.md',
);
console.log(document.children.map(node => node.type));
```

微件指定站点受信任注册表中的组件名称，并传入可序列化的数据。构建过程需要该组件来生成有效的初始预览；浏览器需要相应的注册才能附加交互行为。缺失注册属于集成错误，系统不会根据组件名称自动推断生成新组件。

```jsx
<PrismExample example="doc-layout" hydrate="visible" />
```

`PrismExample` 是本站围绕 Prism 的 `ComponentExample` 所做的封装，它并非在所有项目中都可用的内置 Lumen 标签。其源码与预览来自同一示例模块。有关注册和源码展示的详细信息，请参阅[文档编写](./authoring.md)。

## 文档图谱连接各篇文档 {#the-graph-connects-documents}

`CorpusGraph` 存储文档 ID、源路径、输出路由、标题锚点、数学对象及各类关系。链接可以通过图谱解析，而不必仅依赖文件名。显式依赖边会参与依赖排序；普通的导航链接则可以形成循环。

`lumen types --outDir generated` 会发布公开文档 ID、路由及数学对象 ID 的联合类型。应用程序可以在需要编译期标识符检查的位置使用这些类型声明。但这不会自动为应用代码中的每一个 Markdown 链接或任意字符串提供类型检查。

## 各项检查能够证明什么 {#what-checks-prove}

| 检查项 | 已实现的验证依据 | 局限性 |
| --- | --- | --- |
| 解析与路由组装 | 语法诊断；拒绝重复的 ID/路由及无效路由 | 语法合法的文档仍可能包含错误的陈述 |
| `linksGate` 与 `anchorsGate` | 内部目标与片段均可在语料库中解析 | 外部 URL 与已部署的 HTTP 行为需要单独检查 |
| `codeDefaultsGate` | 将选定的文档默认值与受支持的 TypeScript 声明进行比对，包括显式引用的源文件 | 无法推断每一个运行时默认值或配置分支 |
| `undocumentedExportsGate` | 将已声明的符号及选定的源码导出与文档证据进行匹配 | 提到某个符号并不代表覆盖了其行为说明 |
| `codeExamplesGate` | 拒绝空的顶层代码块 | 不会编译或执行示例代码 |
| `mathKernelGate` | 数学依赖/引用完整性、循环检查与过期译文诊断 | 并非证明助手或定理验证器 |
| `typescript twoslash` 代码围栏 | 使用打包的标准库对该围栏进行 TypeScript 语言服务分析 | 不会执行示例或解析本站点的 workspace 依赖 |

`lumen check` 运行内置关卡集及已配置的自定义关卡；`--gates` 用于选择子集。`lumen build` 执行解析/路由检查、已配置的链接/锚点检查和自定义关卡，不会隐式运行完整的 `check` 套件。当发布必须在断链或失效锚点处中止时，请将这些错误配置为 `throw`。

本仓库还额外添加了源码、导入、路由和浏览器检查，以覆盖其自身的服务保证。这些脚本属于站点集成部分，并非新建 Lumen 项目自动继承的能力。任何失败都应指明其具体依据：解析错误、未解析的锚点、无效导入、无障碍控制缺陷或不准确的文本描述。

## 一次公开投影，多种输出产物 {#one-public-projection-several-outputs}

默认受众为匿名用户。`projectDocumentAst`、`projectCorpusDocument` 与 `projectCorpus` 会在派生公开输出前应用访问规则。投影后的树为 HTML、搜索文本、Markdown 镜像和智能体导出提供内容。公开导航与布局数据必须使用同一份投影语料库。

静态构建产物没有请求时的身份校验。任何获得特权构建结果的人都可以读取其中的文件，包括搜索分片和 Markdown 导出。请将公开产物与特权产物保留在彼此隔离的发布边界中，并检查所有输出格式。隐藏导航项并不是访问控制策略。

Pagefind 在构建期间创建本地索引。浏览器从站点主机获取其已发布的模块和分片；普通查询不需要搜索 SaaS 或 Titan 端点。你的托管日志、自定义孤岛、分析工具以及其他搜索提供商仍属于独立的隐私决策。Pagefind 会按照每篇文档的规范区域设置建立索引（仅在未指定时回退到配置的默认区域），生成按区域划分的标题索引（`lumen-titles.<tag>.<hash>.json`），并在日语 ICU 支持检测到无歧义边界时生成一个经过校验的日语分词表（`lumen-segments.ja.<hash>.json`），在按需加载时进行摘要验证。Worker 与内联搜索客户端均使用 `pagefind-entry.json` 的 SHA-256 作为其元数据缓存标签，每次文件传输允许 15 秒空闲超时 / 90 秒总超时，并在遇到瞬态网络错误或 408/429/5xx 错误时执行一次绕过缓存的重试；请将整个 `pagefind/` 目录一并部署，并显式校验生成的语言索引。

对于托管在 `/manual/` 下的手册，请将自定义 `LumenSearchDialog` 指向 `/manual/pagefind/pagefind.js`。Lumen 0.4.13 存储相对于索引的路径，并交由 Pagefind 解析部署前缀。其公开的 `buildSearchIndex` 条目包含完整站点路径并遵循 `trailingSlash`。`LumenSearchDialog` 还接受 `describeResult`（配合 `resolveSearchSelection`），无需额外网络请求即可对照清单校验已发布章节的锚点，并在缺少译文时识别可用章节的 `contentLocale`。

## 静态 HTML 与选择性 React 激活 {#static-html-and-selective-react-activation}

`@omnitron-dev/lumen-ui` 导出 `LumenShell`、孤岛运行时原语、导航及搜索组件。孤岛共享 Shell 的 React provider 上下文。它们的 `load`、`idle`、`visible`、`interaction` 或自定义 `on<event>` 触发器控制激活时机（props 通过严格的 JSON 边界传递，上限为 `MAX_ISLAND_PROPS_BYTES` = `256 KiB` 且嵌套深度不超过 `64` 层）。运行时会保留服务端预览直到替换组件提交完成；在延迟加载代码期间，源码 HTML 始终保持可用。在预览交接期间，`replacePreview` 会检查替换后的焦点目标或其任意祖先元素是否处于 disabled、hidden、inert 或 `aria-hidden="true"` 状态，当替换内容对辅助技术隐藏时，会将焦点保留在预览控件上。

本手册为其页眉、搜索和示例提供了全站级客户端。对于使用默认布局和客户端的项目，Lumen 会在包含文档标签页、图表或微件的页面上加载客户端。如果手册中唯一的控件是 `:::tabs` 分组，它将获得键盘导航支持，而同一构建中的纯 Markdown 页面则无需任何客户端脚本。在激活之前，所有面板都保持可读状态。在标签页水合期间，已经持有键盘焦点的面板优先于 URL 片段，并将其值传播到匹配的 `syncKey` 分组，同时 `LumenShell` 会延迟折叠静态标签面板，直到文档内任何正在进行的指针按压操作完成，从而避免标签组下方的链接在点击瞬间发生位移。

孤岛不是安全沙箱。其受信任的组件代码拥有客户端应用的普通权限。隔离的 QuickJS 演练场则是具有不同边界的独立执行机制。切勿将孤岛的延迟加载用作访问限制手段。

Mermaid 同样属于独立的浏览器工作负载：其实际引擎在激活后才将图表源码转换为 SVG。在禁用 JavaScript 时，读者仍保留源码回退显示。语法高亮、显式请求的 Twoslash 分析以及 KaTeX HTML 排版可以在构建期间完成。这些操作的开销各不相同，不应笼统宣称所有特性都是纯静态的。

### 渲染大型语料库 {#rendering-a-large-corpus}

从 Lumen 0.4.13 开始，渲染器默认每次并行处理四个文档。可在 `lumen.config.ts` 中设置 `renderConcurrency` 来指定不同的正整数。单个页面的 30 秒超时期限从其开始渲染时起算。如果某个页面失败，Lumen 会取消当前活动的渲染任务，并保留上一次已发布的版本代次。即使靠后的页面先完成渲染，路由和清单条目仍按语料库顺序排列。渲染器会在页面之间让出执行权，以便在并行构建期间让挂起的 React 预览完成加载。对于使用单一不可变 Prism 标识的静态构建，`externalSsrStyles: true`、`cacheSsrThemes: true`（由 `@omnitron-dev/prism/core` 中的 `createPrismSsrThemeScope()` 支持）、`singleClientStylesheet: true` 和 `compactCodeLines: true` 会跨页面对公共 CSS 和行包装器去重。当启用 `externalSsrStyles: true` 时，客户端构建会将 SSR 样式交接引导程序及其静态导入保留在初始块（`$initial`）中，以确保在共享客户端缓存初始化之前采纳服务端渲染样式，同时惰性交互示例仍按需拆分。[静态渲染器](https://github.com/omnitron-dev/omni/blob/v0.4.46/packages/lumen/src/ssg/ssg-engine.ts) 通过 `withLumenProject(root, async ({ config, build }) => { ... })` 为编程式调用方封装语料库加载、检查与渲染流程。

## 格式与运行时入口点 {#formats-and-runtime-entry-points}

| 需求 | 公共入口点或命令 | 集成边界 |
| --- | --- | --- |
| 解析或转换文档 | `@omnitron-dev/lumen-ast` | 类型化语法树与输出转换 |
| 浏览器高亮或图表 | `@omnitron-dev/lumen-ast/highlight`、`/diagrams` | 加载特定的浏览器功能；避免宽泛的面向服务端导入 |
| 静态项目 | `@omnitron-dev/lumen`、`lumen check/build/serve` | 构建配置、语料库、布局与部署 |
| 共享 UI 与孤岛组件 | `@omnitron-dev/lumen-ui`、`/runtime`、`/layout`、`/blocks`、`/search` | 显式注册组件与客户端行为 |
| PDF | `lumen pdf`、`@omnitron-dev/lumen-ast/typst` | 仅限 Node 的离线 Typst 工作线程；所选纸张分区与字体 |
| 本地智能体访问 | `lumen mcp --stdio` | 匿名本地语料库投影；仅限 Node 的 MCP 契约 |
| 经过身份验证的实时文档 | `@omnitron-dev/titan-lumen` | 宿主应用、已准入的 Netron 身份、持久化与策略 |

PDF 导出使用真正的 Typst 编译器，搭配内置字体与内存源文件。它不会查询包注册表或宿主字体。不支持的数学公式或缺失字形会导致失败；图表在此输出中保留源码。这是一项文档导出功能，而非站点 React 布局的屏幕截图。

Titan-Lumen 暴露了 `LumenService`、其模块工厂、访问过滤、感知修订版本的实时编辑以及 `LumenMcpAdapter`（参见 [Titan-Lumen 模块指南](../titan/modules/lumen.mdx)）。角色来自已准入的 Netron 调用。HTTP MCP 适配器通过宿主现有的 Netron 处理程序进行委托；它不会另行建立身份验证栈或监听器。本地文件搜索不同于静态 Pagefind 搜索。可选配置的知识库会增加另一项检索依赖。当前的服务端搜索接受 `locale` 选项，但并未将其应用于任一数据源；请勿将该选项用作强制性的语言过滤器。修正这一问题需要一个在应用结果数量限制之前生效的共享过滤契约，包括知识库检索在内。

## 复现演练 {#reproduce-the-walkthrough}

在此网站仓库中，`.xec/tasks/lumen-example.js` 中的 Xec 任务使用公共包导出构建了一个临时的双文档语料库。它运行真实的解析器、关系图、链接/锚点门控、受众投影、序列化器以及 Pagefind 构建器，然后将结果捕获至 `src/data/lumen-pipeline.json`。

在完成冻结依赖安装后，从网站仓库根目录执行：

```bash
pnpm exec xec run check-lumen-example
```

该检查会将捕获的结果与已安装的 SDK 进行比对，其中包括一个有意设置的失效链接，以及从公开输出中省略示例中团队备注的行为。常规的 `pnpm build` 已包含此项检查。使用 `pnpm exec xec run update-lumen-example` 可重新生成用于审查的测试夹具。这是一项网站演示检查，而非额外的 Lumen 内置命令。完整的静态站点仍需要独立执行构建和浏览器验证。

## 审阅实现 {#review-the-implementation}

主要的源码边界位于 `packages/lumen-ast/src/compiler`、`packages/lumen/src/corpus`、`packages/lumen/src/gates`、`packages/lumen/src/ssg`、`packages/lumen/src/search`、`packages/lumen-ui/src/hydration` 以及 `packages/titan-lumen/src`。包清单定义了哪些入口点是公开的。请结合实现代码和测试来确认你所依赖的行为；导出的类型名称和历史审计报告本身并不能保证该行为的存在。

## 另请参阅 {#see-also}

- [使用场景与部署职责](./use-cases.md)
- [工程对比](./comparison.md)
- [可运行演示](./showcase.md)
- [编写与导出命令](./authoring.md)
- [本网站的实现](./this-site.md)
