---
id: "zh/lumen/overview"
slug: "/zh/docs/lumen/overview"
title: "Lumen 概览"
description: "使用 Lumen 构建静态文档站点，并选择发布内容所需的软件包。"
locale: "zh"
canonicalId: "lumen/overview"
canonicalSha256: "2a668bedba040ff5"
---

# Lumen {#lumen}

Lumen 是 Omnitron 的文档编译器与发布系统。它将 Markdown 和 PDX 文档语料库转换为静态 HTML、本地搜索索引、Markdown 镜像以及可供智能体读取的导出产物。类型化的文档树和语料库图将这些输出与路由、标题、引用和访问元数据关联起来。

你可以将它用于产品文档站点、工程知识库，或需要同时兼顾可读页面与结构化复用的技术出版物。React 孤岛（island）会在需要时添加交互式示例。本网站正是通过 Prism 组件采用这一方案；普通文档在交互式控件加载之前依然保持完整可读。

## 从你需要解答的问题开始 {#start-with-the-question-you-need-to-answer}

| 问题 | 延伸阅读 |
| --- | --- |
| 从源文件到浏览器之间发生了什么？ | [架构](./architecture.md)详解解析、校验、投影、渲染与激活流程 |
| 哪些部分已开箱即用，哪些需要应用侧开发？ | [使用场景](./use-cases.md)区分了静态发布与需要身份认证的服务 |
| 与其他文档工具相比如何？ | [工程对比](./comparison.md)从渲染、编写体验、搜索与运维成本进行评估 |
| 实际可以交互的内容有哪些？ | [功能展示](./showcase.md)包含可运行的示例并说明其执行边界 |
| 如何编写页面？ | [编写指南](./authoring.md)涵盖指令、类型化示例、数学公式与交互演练场 |

## 选择边界 {#choose-the-boundary}

| 软件包 | 职责 |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Markdown/PDX 解析、类型化节点、HTML/Markdown/Typst 转换、代码高亮、数学公式及图表支持 |
| `@omnitron-dev/lumen` | 语料库图、校验门禁、静态生成与 CLI |
| `@omnitron-dev/lumen-ui` | 文档布局、本地搜索界面以及用于选择性激活孤岛的共享 React 上下文 |
| `@omnitron-dev/titan-lumen` | Titan 应用中由 Netron 暴露的文档服务、访问投影、感知修订版本的编辑能力以及 HTTP MCP 适配器 |
| `@omnitron-dev/lumen-migrate` | Docusaurus 内容转换及路由/锚点比对 |

Prism 提供 React 组件系统、设计令牌以及研究/文档控件；Lumen 提供文档与发布的生命周期。二者相辅相成。

静态构建不需要 Titan 服务器。仅当应用需要经过身份认证的文档服务时才需引入 Titan-Lumen。公开的静态构建产物对任何获取其文件的人都可读；受限构建则需要相应的托管隔离边界。

## 构建文档站点 {#build-a-document-site}

从一篇文档和一个配置文件开始。源目录决定了文档路由。在默认路由规则下，`docs/intro.md` 会生成 `/docs/intro`。

:::filetree{title="工程手册"}
- `docs/` — 公开文档源文件
  - `intro.md` — 首页
- `lumen.config.ts` — 构建配置
:::

显式设置输入和输出目录：

```typescript
import { defineLumenConfig } from '@omnitron-dev/lumen';

export default defineLumenConfig({
  title: 'Engineering manual',
  srcDir: 'docs',
  outDir: 'build',
  onBrokenLinks: 'throw',
  onBrokenAnchors: 'throw',
});
```

```bash
lumen check
lumen build
lumen serve --host 127.0.0.1 --port 4173
```

`build` 在发布输出前会拒绝无效路由和失效的内部链接。`serve` 仅用于预览现有构建产物，不会启动后端或部署站点。`dev` 会重新构建所监听的内容并刷新本地预览。修改构建配置后请重启它。

## 读取与复用语料库 {#read-and-reuse-the-corpus}

每篇公开文档都有对应的 Markdown 镜像。[本页的 Markdown 版本](/zh/docs/lumen/overview.md)、[智能体索引](https://omnitron.dev/llms.txt)以及[完整公开语料库](https://omnitron.dev/llms-full.txt)均由与站点相同的公开投影生成。

在 HTML 页面旁打开 Markdown 镜像并对比标题结构。智能体索引链接到各个独立文档。完整语料库则将它们合并，方便需要单次下载的客户端使用。

默认的静态受众为匿名用户。受限文档和章节会在生成 HTML、搜索索引或智能体导出产物之前被投影剔除。请勿在公开内容或客户端 props 中放置机密信息。

## 本地 MCP 访问 {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

官方 MCP SDK 提供 `search_corpus`、`get_document` 和 `lumen_inspect_ast` 工具。资源路径相对于语料库，例如 `lumen://corpus/docs/intro.md`。本地端点仅暴露匿名投影：受限文档和章节不会出现在搜索结果、资源及 AST 输出中。它在启动时会拒绝缺失或无效的语料库。

启动进程拥有该本地信任边界。调用方传入的角色不会授予访问权限。如需通过 Netron 进行经过身份认证的实时调用，请使用 Titan-Lumen 的适配器。两个适配器共享隔离的、仅限 Node 环境的 `lumen-ast/mcp` 契约；AST 根入口和浏览器入口均不导入服务端 SDK。诊断信息输出至 stderr，即使在换行符到达之前，传输层也会关闭超过其 1 MiB 缓冲区上限的输入。

## 当前边界 {#current-boundaries}

CLI 已支持静态生成、语料库校验、公开导出、本地 MCP、PDF 导出以及生成标识符类型。更丰富的服务属于独立的集成：Titan-Lumen 必须在应用中配置，编辑器组件本身也不会自动创建持久化服务。

虽然已有区域设置（locale）元数据和译文过期检查，但 Lumen 尚未提供完整的区域设置路由、翻译管理或文档版本控制工作流。当前的 Pagefind 构建器会使用配置的默认区域设置来标记索引输入。请显式验证多语言检索效果。同样，代码块围栏并非经过测试的程序：`codeExamplesGate` 仅检查顶层空示例，而 Twoslash 仅分析显式标记的代码块。请参阅[校验边界](./architecture.md#what-checks-prove)。

## 另请参阅 {#continue}

- [架构与校验](./architecture.md)
- [部署选择与使用场景](./use-cases.md)
- [工程对比](./comparison.md)
- [功能展示](./showcase.md)
- [编写参考](./authoring.md)
- [本站点的构建](./this-site.md)
- [精确的公开软件包导出](../reference/api-index.mdx)
