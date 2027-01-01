---
id: "zh/lumen/use-cases"
slug: "/zh/docs/lumen/use-cases"
title: "Lumen 使用场景"
description: "为手册、交互式参考或需要身份验证的文档服务选择合适的发布工作流。"
locale: "zh"
canonicalId: "lumen/use-cases"
canonicalSha256: "c6da58280ee138b5"
---

# Lumen 使用场景 {#lumen-use-cases}

请根据内容所需的生命周期来选择 Lumen 的使用方式。公开发布的指南、交互式组件参考以及需要身份验证的编辑服务虽然共享相同的文档结构，但各自需要不同的部署与验证工作。

## 选择满足需求的最小边界 {#choose-the-smallest-useful-boundary}

| 场景 | 可用基础能力 | 需由应用承担的工作 |
| --- | --- | --- |
| 公开的产品或 SDK 文档 | 静态页面、语料检查、Pagefind、镜像文件及智能体导出 | 导航结构、示例、源码验证、发布流程与重定向 |
| 内部工程参考文档 | 受众投影与独立静态产物 | 托管边界的身份验证、缓存策略与产物隔离 |
| 交互式组件文档 | 已注册的 React 孤岛、Lumen UI `ComponentExample`（`@omnitron-dev/lumen-ui/blocks`）、源码展示 | 兼容 SSR 的示例、客户端注册、键盘与浏览器检查 |
| 数学或技术出版物 | KaTeX、带编号的数学对象、引用关系图与离线 Typst PDF | 编校审阅、受支持记号、字体覆盖检查与导出检查 |
| Titan 应用内的实时文档 | `LumenModule`、`LumenService`、访问策略、实时编辑服务与 MCP 适配器 | 身份准入、持久化存储、修订版本冲突处理与服务部署 |
| 多语言、多版本产品门户 | 语言区域元数据、译文过期依据与自定义布局 | 语言区域路由、版本快照、选择器、已翻译界面及检索验证 |

最后一行属于集成工程。如果现成的多语言与多版本工作流是核心需求，请直接将这些能力与 [Docusaurus、Starlight、Rspress 及其他系统](./comparison.md#locales-and-versions) 进行对比。

## 通过可重复的检查发布指南 {#publish-a-guide-with-repeatable-checks}

将文档源文件与可信站点代码纳入版本控制。在生成完整发布产物之前，先运行语料检查。[概览](./overview.md#build-a-document-site) 中展示了一个最小化配置。

```bash
lumen check
lumen build
lumen serve --host 127.0.0.1 --port 4173
```

检查代表性页面生成的 HTML、搜索结果、Markdown 镜像以及智能体入口。对于 SDK 指南，请基于读者将要安装的包版本对包含导入语句的示例进行编译；`codeExamplesGate` 不会替你完成这一编译过程。对于迁移场景，请将生成的路由与片段（包括从站点外部引用的锚点）同上一版发布产物进行比对。

构建结果可以作为静态文件提供服务。但发布系统仍需要托管主机、证书、缓存规则以及回滚方案。Lumen 的本地输出替换并非部署服务。

## 使用可运行组件解释 API {#explain-an-api-with-a-working-component}

将示例放入普通的 TypeScript React 模块中。使用 Prism 的控件与主题令牌，向 Lumen 注册该组件，并直接展示同一模块的源码。这样读者就可以查看确切的实现代码，而不是单独维护的近似副本。

初始渲染需要提供有意义的静态预览。控件应仅在事件处理器绑定完成后才变为可交互状态。仅限浏览器环境的依赖需要显式声明加载路径。[功能演示](./showcase.md) 展示了导航、编辑与隔离执行能力，并指明了哪些操作仅影响浏览器内存。

对于仅用于展示结果的代码，请使用代码块。当编译器生成的类型标注有助于理解时，请使用 Twoslash。对于小型的可编辑 JavaScript 计算示例，请使用隔离演练场。它们属于不同类型的佐证：截图、类型标注与成功执行的结果彼此不能相互替代。

## 发布研究或工程论文 {#publish-a-research-or-engineering-paper}

将正文叙述、公式与声明的数学关系保留在文档树中。引用关系图能够检测出未解析的引用或依赖循环；但审稿人仍需自行评估论证过程及其论据。

配置 `pdf.paperSections` 并运行 `lumen pdf --outDir papers`。检查生成的页面、字体、公式以及图表的源码回退展示。HTML 与 PDF 转换分别服务于不同的阅读场景，因此并不保证视觉完全一致。请参阅[数学文档编写](./authoring.md#mathematical-documents)。

Lumen 不提供 Jupyter/Knitr 执行管线。对于围绕 Python/R/Julia Notebook 构建的研究项目，在决定是否值得进行自定义集成之前，请先评估 Quarto 或 MyST 及其可复现工作流。

## 按需添加身份验证服务 {#add-authenticated-services-when-needed}

Titan-Lumen 是一项可选的服务端集成。`LumenService` 可读取并搜索权限范围内的文档，通过经准入的调用公开可编辑文档，并支持感知修订版本/哈希的编辑操作。`LumenMcpAdapter` 则通过现有宿主的 Netron 处理器路由 MCP 读取请求。本地 CLI MCP 服务器仍保持为匿名的文件语料接口。

一个可用的编辑产品需要经过身份验证的宿主、配置好的持久化存储、权限控制、连接到该服务的编辑器，以及冲突与重试交互体验。Prism 的 `ResearchEditor` 仅提供编辑界面，并不负责做出这些部署决策。配置好的知识库是一条额外的搜索路径，而非静态构建会自动启动的组件。

请使用调用方的真实角色验证完整请求路径，包括被拒绝的读取请求、过期的编辑修订版本以及受限的搜索结果。不要将仅在浏览器内存中运行的编辑器当作持久化协同编辑功能来展示。

## 采用前需要衡量的指标 {#what-to-measure-before-adopting}

请使用你自己的语料库和代表性读者进行评估。记录发布耗时、产物体积、各重要路由的客户端代码量、搜索传输体积与相关性、控件达到可用状态的耗时、键盘交互表现以及复现构建所需的工作量。在适用情况下，请使用受访问控制的内容测试所选的托管与导出路径。

这些衡量数据用于支持技术决策，而非普适性的优劣排名。本地索引是用产物生成与客户端下载开销来换取对外部服务的零依赖。自定义孤岛带来了精细控制能力，但也带来了需要维护的代码。共享编译器减少了重复转换，但每一种导出格式仍然需要单独验证。

## 另请参阅 {#see-also}

- [架构与验证边界](./architecture.md)
- [工程对比](./comparison.md)
- [功能演示](./showcase.md)
- [文档编写](./authoring.md)
- [Titan 应用框架](../titan/overview.md)
