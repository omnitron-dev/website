---
id: "zh/lumen/overview"
slug: "/zh/docs/lumen/overview"
title: "Lumen 概述"
description: "使用 Lumen 构建静态文档站点，并选择发布所需的包。"
locale: "zh"
canonicalId: "lumen/overview"
canonicalSha256: "f783a66df9128c92"
---

# Lumen {#lumen}

Lumen 是 Omnitron 的文档编译器与发布系统。它将 Markdown 和 PDX 文档语料库转换为静态 HTML、本地搜索索引、Markdown 镜像以及面向智能体（agent）的可读导出内容。带类型的文档树和语料库图将这些输出与路由、标题、引用及访问元数据关联起来。

你可以用它来构建产品文档站点、工程知识库，或需要兼顾页面可读性与结构化复用的技术出版物。React 孤岛（island）可在需要处添加交互式示例。本网站正是通过这种方式结合 Prism 组件构建的；在交互式控件加载之前，普通文档依然保持完整可读。

## 从你需要解答的问题开始 {#start-with-the-question-you-need-to-answer}

| 问题 | 下一步阅读 |
| --- | --- |
| 从源文件到浏览器之间发生了什么？ | [架构](./architecture.md) 梳理了解析、校验、投影、渲染与激活流程 |
| 哪些部分已开箱即用，哪些需要应用层开发？ | [使用场景](./use-cases.md) 区分了静态发布与受鉴权服务 |
| 它与其他文档工具相比如何？ | [工程对比](./comparison.md) 分析了渲染、编写体验、搜索与运维成本 |
| 我实际能与哪些内容交互？ | [功能展示](./showcase.md) 包含可运行示例并说明其执行边界 |
| 如何编写页面？ | [编写指南](./authoring.md) 涵盖指令、带类型示例、数学公式与交互演练场 |

## 选择边界 {#choose-the-boundary}

| 包名 | 职责 |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Markdown/PDX 解析、带类型节点、HTML/Markdown/Typst 转换、代码高亮、数学公式与图表支持 |
| `@omnitron-dev/lumen` | 语料库图、校验关卡、静态生成与 CLI |
| `@omnitron-dev/lumen-ui` | 文档布局、本地搜索界面，以及用于按需激活孤岛组件的共享 React 上下文 |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | 在 Titan 应用中通过 Netron 暴露文档服务、访问权限投影、版本感知编辑以及 HTTP MCP 适配器 |
| `@omnitron-dev/lumen-migrate` | Docusaurus 内容转换及路由/锚点比对 |

Prism 提供 React 组件体系、设计令牌（design token）以及研究/文档控件；Lumen 提供文档与发布生命周期管理。两者职责互补。

静态构建不需要 Titan 服务器。仅当应用需要受鉴权的文档服务时才需引入 Titan-Lumen。公开的静态构建产物对任何获取到其文件的用户均可读；包含受限内容的构建则需要相应的托管隔离边界。

## 构建文档站点 {#build-a-document-site}

从一份文档和一个配置文件开始。源目录结构决定了文档路由。在默认路由规则下，`docs/intro.md` 会映射为 `/docs/intro`。

:::filetree{title="工程手册"}
- `docs/` — 公开文档源文件
  - `intro.md` — 首页文档
- `lumen.config.ts` — 构建配置
:::

显式设置输入与输出目录：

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

`build` 会在发布输出前拦截无效路由和失效的内部链接。`serve` 用于预览已有构建产物，不会启动后端服务或部署站点。`dev` 会监听内容变更并重新构建，同时刷新本地预览；修改构建配置后需要重启该命令。

## 读取与复用语料库 {#read-and-reuse-the-corpus}

每份公开文档都配有对应的 Markdown 镜像。[本页面的 Markdown 版本](/zh/docs/lumen/overview.md)、[智能体索引](https://omnitron.dev/llms.txt)以及[完整公开语料库](https://omnitron.dev/llms-full.txt)均与站点本身源自同一份公开投影。

将 Markdown 镜像与 HTML 页面并排打开即可比对各级标题。智能体索引会链接到各篇独立文档，而完整语料库则将它们合并在一起，方便只需单次下载的客户端使用。

静态站点的默认受众为匿名用户。受限文档和章节会在生成 HTML、搜索索引或智能体导出之前被投影过滤掉。请勿将敏感凭据放入公开内容或客户端 props 中。

## 本地 MCP 访问 {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

官方 MCP SDK 提供 `search_corpus`、`get_document` 和 `lumen_inspect_ast` 工具。资源路径相对于语料库，例如 `lumen://corpus/docs/intro.md`。本地端点仅暴露匿名投影：受限文档与章节不会出现在搜索结果、资源或 AST 输出中。如果语料库缺失或无效，服务会在启动时拒绝运行。

派生该进程的宿主拥有这一本地信任边界；调用方传入的角色不会授予额外访问权限。如需通过 Netron 进行受鉴权的实时调用，请使用 Titan-Lumen 的适配器。两个适配器共用隔离的、仅限 Node 环境的 `lumen-ast/mcp` 契约；AST 根入口与浏览器入口均不会导入服务端 SDK。诊断信息输出至 stderr，且当输入超出 1 MiB 缓冲区限制时，传输层甚至会在收到换行符之前直接关闭该输入。

## 当前能力边界 {#current-boundaries}

CLI 已提供可用的静态生成、语料库校验、公开导出、本地 MCP、PDF 导出以及标识符类型生成功能。更丰富的服务属于独立集成项：Titan-Lumen 必须在应用内部进行配置，而编辑器组件本身不会自动创建持久化服务。

语言区域元数据、翻译过期检测以及按语言区域划分的 Pagefind 索引均为内置功能（当存在 ICU 日语分词支持时，还包括按语言区域划分的标题索引与经验证的日语分词表）；而翻译编写工作流、语言切换器界面元素以及文档版本控制仍属于站点级集成。请显式验证多语言检索效果。同样地，代码块并非经过测试的程序：`codeExamplesGate` 仅检查空顶层示例，而 Twoslash 也仅分析显式标记的代码块。请参阅[校验边界](./architecture.md#what-checks-prove)。

## 延伸阅读 {#continue}

- [架构与校验](./architecture.md)
- [部署选择与使用场景](./use-cases.md)
- [工程对比](./comparison.md)
- [功能展示](./showcase.md)
- [编写参考](./authoring.md)
- [本站点的构建配置](./this-site.md)
- [精确的公开包导出](../reference/api-index.mdx)
