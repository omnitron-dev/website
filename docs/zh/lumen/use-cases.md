---
id: "zh/lumen/use-cases"
slug: "/zh/docs/lumen/use-cases"
title: "Lumen 使用场景"
description: "为手册、交互式参考文档或经过身份验证的文档服务选择合适的发布工作流。"
locale: "zh"
canonicalId: "lumen/use-cases"
canonicalSha256: "2cd3fc525198ce39"
---

# Lumen 使用场景 {#lumen-use-cases}

根据内容所需的生命周期来选择 Lumen。已发布的指南、交互式组件参考文档和经过身份验证的编辑服务虽然共享文档结构，但需要不同的部署和验证工作。

## 选择最小的实用边界 {#choose-the-smallest-useful-boundary}

| 场景 | 可用基础能力 | 应用需自行承担的工作 |
| --- | --- | --- |
| 公开产品或 SDK 文档 | 静态页面、语料库检查、Pagefind、镜像和智能体导出 | 导航、示例、源码验证、发布与重定向 |
| 内部工程参考文档 | 受众投影和独立的静态产物 | 托管边界的身份验证、缓存策略与产物隔离 |
| 交互式组件文档 | 已注册的 React 孤岛、Prism `ComponentExample`、源码展示 | 兼容 SSR 的示例、客户端注册、键盘与浏览器检查 |
| 数学或技术出版物 | KaTeX、带编号的数学对象、引用图谱与离线 Typst PDF | 编审校对、受支持的符号集、字体覆盖率与导出检查 |
| Titan 应用内的实时文档 | `LumenModule`、`LumenService`、访问策略、实时编辑服务与 MCP 适配器 | 身份准入、存储、修订版本冲突处理与服务部署 |
| 多语言、多版本产品门户 | 语言区域元数据、翻译过时状态证据与自定义布局 | 语言区域路由、版本快照、选择器、已翻译的界面与检索验证 |

最后一行属于集成项目。如果主要需求是开箱即用的多语言和多版本工作流，请直接将这些能力与 [Docusaurus、Starlight、Rspress 及其他系统](./comparison.md#locales-and-versions) 进行对比。

## 通过可重复检查发布指南 {#publish-a-guide-with-repeatable-checks}

将文档源文件与受信任的站点代码保存在版本控制中。在生成完整发布产物之前运行语料库检查。[概览](./overview.md#build-a-document-site)中展示了一个最小配置。

```bash
lumen check
lumen build
lumen serve --host 127.0.0.1 --port 4173
```

检查代表性页面输出的 HTML、搜索结果、Markdown 镜像以及智能体入口。对于 SDK 指南，应针对读者将要安装的包版本来编译导入示例。`codeExamplesGate` 不会为你执行该编译。对于迁移场景，将输出的路由和片段与之前的发布版本进行对比，包括从站点外部访问的锚点。

构建结果可以作为静态文件提供服务。发布系统仍然需要托管服务、证书、缓存规则以及回滚机制。Lumen 的本地输出替换并非部署服务。

## 用可运行的组件解释 API {#explain-an-api-with-a-working-component}

将示例放在常规的 TypeScript React 模块中。使用 Prism 的控件与主题令牌，向 Lumen 注册该组件，并展示来自同一模块的源码。读者可以查看准确的实现，而非单独维护的近似版本。

初始渲染需要提供有用的静态预览。控件应仅在事件处理器挂载后才变为可用。仅限浏览器运行的依赖项需要显式的加载路径。[示例展示](./showcase.md)演示了导航、编辑和隔离执行，并标明了哪些操作仅影响浏览器内存。

对于仅用于说明结果的代码，请使用代码块。当编译器生成的类型标注有助于解释时，请使用 Twoslash。对于小型的可编辑 JavaScript 计算，请使用隔离的演练场。这些都是不同种类的证据；截图、类型标注和成功执行之间不能互相替代。

## 发表研究或工程论文 {#publish-a-research-or-engineering-paper}

将叙述正文、公式以及声明的数学关系保留在文档树中。图谱可以检测未解析的引用或依赖循环；审稿人仍必须评估论证过程及其证据。

选择 `pdf.paperSections` 并运行 `lumen pdf --outDir papers`。检查生成的页面、字体、公式以及图表的源码回退显示。HTML 和 PDF 转换服务于不同的阅读场景，因此并不意味着两者在视觉上完全一致。请参阅[数学文档编写](./authoring.md#mathematical-documents)。

Lumen 不提供 Jupyter/Knitr 执行流水线。对于围绕 Python/R/Julia 笔记本构建的研究，在决定是否有必要进行自定义集成之前，请先对比 Quarto 或 MyST 及其可复现工作流。

## 按需添加经过身份验证的服务 {#add-authenticated-services-when-needed}

Titan-Lumen 是一个可选的服务端集成。`LumenService` 负责读取和搜索允许访问的文档，通过准入调用暴露可编辑文档，并支持感知修订版本与哈希的编辑操作。`LumenMcpAdapter` 通过现有宿主的 Netron 处理器路由 MCP 读取请求。本地 CLI MCP 服务器仍然是一个匿名的文件语料库接口。

一个可用的编辑产品需要经过身份验证的宿主、配置好的持久化存储、权限控制、连接到服务的编辑器以及冲突与重试体验。Prism 的 `ResearchEditor` 提供了编辑界面，但它不会替你做出这些部署决策。已配置的知识库是一条额外的搜索路径，而不是静态构建会自动启动的服务。

使用调用方的实际角色验证完整的请求路径，包括被拒绝的读取、过时的编辑修订版本以及受限的搜索结果。切勿将基于浏览器内存的编辑器宣传为持久化的协同编辑工具。

## 采用前需要衡量的指标 {#what-to-measure-before-adopting}

使用你自己的语料库和代表性读者进行评估。记录发布耗时、产物大小、每个关键路由的客户端代码体积、搜索传输大小与相关性、控件达到可用状态的时间、键盘行为以及复现构建所需的工作量。在适用的情况下，使用受访问限制的内容测试所选的托管和导出路径。

这些测量结果是决策依据，而非放之四海而皆准的排名。本地索引是用产物生成和客户端下载开销换取免除对外部服务的依赖。自定义孤岛提供了控制力，同时也带来了需要维护的代码。共享编译器减少了重复的转换工作，但每一种导出格式仍需单独验证。

## 另请参阅 {#see-also}

- [架构与验证边界](./architecture.md)
- [工程对比](./comparison.md)
- [运行示例展示](./showcase.md)
- [文档编写](./authoring.md)
- [Titan 应用框架](../titan/overview.md)
