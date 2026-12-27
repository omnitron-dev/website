---
id: "zh/lumen/overview"
slug: "/zh/docs/lumen/overview"
title: "Lumen 概览"
description: "使用 Lumen 构建静态文档站点，并为你的出版物选择合适的软件包。"
locale: "zh"
canonicalId: "lumen/overview"
canonicalSha256: "ce555813282079a8"
---

# Lumen {#lumen}

Lumen 是 Omnitron 的文档编译器与发布系统。它将 Markdown 和 PDX 文档语料编译为静态 HTML、本地搜索索引、Markdown 镜像以及面向 Agent 的可读导出产物。类型化的文档树与语料图谱（corpus graph）会将这些输出产物与路由、标题、引用及访问元数据关联起来。

你可以将它用于产品文档站点、工程知识库，或任何既需要易读页面又需要结构化复用的技术出版物。React islands 可在需要的地方提供交互式示例；本网站正是借助 Prism 组件采用这一方案，普通文档内容在交互控件加载完成前即可正常阅读。

## 从你需要解答的问题开始 {#start-with-the-question-you-need-to-answer}

| 问题 | 推荐阅读 |
| --- | --- |
| 从源文件到浏览器之间发生了什么？ | [架构](./architecture.md) 梳理了解析、校验、投影、渲染与激活全流程 |
| 哪些部分开箱即用，哪些需要应用层开发？ | [使用场景](./use-cases.md) 区分了静态发布与需要身份验证的服务 |
| 它与其他文档工具有何异同？ | [工程对比](./comparison.md) 从渲染、编写体验、搜索与运维成本进行对比 |
| 我实际可以与哪些内容进行交互？ | [功能展示](./showcase.md) 包含可运行的示例并说明其执行边界 |
| 如何编写页面？ | [内容编写](./authoring.md) 涵盖指令、类型化示例、数学公式与演练场 |

## 选择职责边界 {#choose-the-boundary}

| 包名 | 职责 |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Markdown/PDX 解析、类型化节点、HTML/Markdown/Typst 转换、代码高亮、数学公式与图表支持 |
| `@omnitron-dev/lumen` | 语料图谱、校验门禁、静态站点生成与 CLI |
| `@omnitron-dev/lumen-ui` | 文档布局、本地搜索 UI 以及用于按需激活 islands 的共享 React 上下文 |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Titan 应用中通过 Netron 暴露的文档服务、访问权限投影、修订版本感知编辑以及 HTTP MCP 适配器 |
| `@omnitron-dev/lumen-migrate` | Docusaurus 内容迁移与路由/锚点对比 |

Prism 提供 React 组件体系、设计令牌以及研究/文档控件；Lumen 提供文档与发布生命周期。两者相辅相成。

静态构建无需 Titan 服务器。仅当应用需要经过身份验证的文档服务时，才需引入 Titan-Lumen。公开的静态产物可被任何获取到其文件的人读取；涉及受限权限的构建则需要相应的托管隔离边界。

## 构建文档站点 {#build-a-document-site}

只需一份文档和一个配置文件即可开始。源目录结构决定了文档路由。在默认路由规则下，`docs/intro.md` 会映射为 `/docs/intro`。

:::filetree{title="工程手册"}
- `docs/` — 公开文档源文件
  - `intro.md` — 首页文档
- `lumen.config.ts` — 构建配置
:::

显式指定输入与输出目录：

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

`build` 会在发布输出前拒绝无效路由与损坏的内部链接。`serve` 用于预览已有构建产物，不会启动后端服务或部署站点。`dev` 会重新构建受监听的内容并重新加载本地预览；修改构建配置后需要重启该命令。

## 阅读与复用语料库 {#read-and-reuse-the-corpus}

每份公开文档都配有对应的 Markdown 镜像。[本页的 Markdown 版本](/zh/docs/lumen/overview.md)、[Agent 索引](https://omnitron.dev/llms.txt) 以及[完整公开语料](https://omnitron.dev/llms-full.txt) 均由与站点相同的公开投影生成。

你可以将 Markdown 镜像与 HTML 页面并排打开，对比其中的标题结构。Agent 索引会链接到各个独立文档，而完整公开语料则将它们整合在一起，供只需单次下载的客户端使用。

默认的静态访问受众为匿名用户。在生成 HTML、搜索索引或 Agent 导出产物之前，受限文档与章节会被投影剔除。切勿在公开内容或客户端 props 中放置敏感信息或密钥。

## 本地 MCP 访问 {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

官方 MCP SDK 提供 `search_corpus`、`get_document` 和 `lumen_inspect_ast` 工具。资源路径采用相对于语料库的路径格式，例如 `lumen://corpus/docs/intro.md`。本地端点仅暴露匿名投影：搜索结果、资源列表与 AST 输出中均不包含受限文档和章节。若启动时检测到语料库缺失或无效，服务将拒绝启动。

启动该进程的宿主环境负责维护这一本地信任边界；调用方传入的角色参数不会授予额外访问权限。如需通过 Netron 进行经过身份验证的实时调用，请使用 Titan-Lumen 的适配器。两个适配器共用仅限 Node 环境的隔离入口 `@omnitron-dev/lumen-ast/mcp`（包含 `createLumenMcpServer`、`MCP_RESOURCE_URI_PREFIX`、`LumenMcpCorpus`、`LumenMcpSearchResult`）；AST 根入口与浏览器入口均不会导入服务端 SDK。诊断日志输出至 stderr，且当输入在换行符到达前超出 1 MiB 缓冲区限制时，传输层会主动关闭连接。

## 编程式语料库与构建 API {#programmatic-corpus-and-build-api}

直接集成 Lumen 的站点与工具链可以通过编程方式调用其语料图谱、校验门禁、静态构建器及 CLI 运行器：

| 入口点 | 核心导出 |
| --- | --- |
| `@omnitron-dev/lumen` | `defineLumenConfig`, `withLumenProject`, `buildStaticSite`, `CorpusGraph`, `projectCorpus`, `projectCorpusDocument`, `defineCorpusGate`, `runCorpusGates`, `linksGate`, `anchorsGate`, `codeExamplesGate`, `codeDefaultsGate`, `mathKernelGate`, `undocumentedExportsGate`, `generateLlmsTxt`, `generateLlmsFullTxt`, `generateRouteMirrors`, `buildSearchIndex`, `generateAssetManifest`, `runLumenMcpServer` |
| `@omnitron-dev/lumen/cli` | `runLumenCli`, `loadCorpusFromDirectory` |
| `@omnitron-dev/lumen-ast/mcp` | `createLumenMcpServer`, `MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult` |

```typescript
import {
  CorpusGraph,
  defineCorpusGate,
  runCorpusGates,
  linksGate,
  anchorsGate,
  projectCorpus,
  type LumenConfig,
} from '@omnitron-dev/lumen';

const customGate = defineCorpusGate({
  name: 'require-description',
  run: (ctx) => ({
    name: 'require-description',
    passed: true,
    diagnostics: ctx.documents
      .filter((doc) => !doc.frontmatter?.['description'])
      .map((doc) => ({
        code: 'MISSING_DESCRIPTION',
        severity: 'warning' as const,
        message: 'Add a frontmatter description',
        file: doc.path,
      })),
  }),
});

export async function verifyPublicCorpus(graph: CorpusGraph, config: LumenConfig) {
  const publicGraph = projectCorpus(graph, { roles: ['anonymous'] });
  return runCorpusGates(
    {
      documents: publicGraph.getAllDocuments(),
      graph: publicGraph,
      config,
      reportDiagnostic: () => {},
    },
    [linksGate, anchorsGate, customGate],
  );
}
```

### 数学出版物与证明替代方案 {#mathematical-publications}

`CorpusGraph` 可以跨版本与跨语言区域追踪已发布的数学断言（`CorpusMathClaim`、`CorpusMathProof`、`CorpusMathPublication`、`CorpusMathOccurrence`、`CorpusMathSupport`），并在源文档被替换或移除时重新计算支撑关系：

```typescript
import { CorpusGraph, type CorpusMathClaim, type CorpusDocument } from '@omnitron-dev/lumen';

const graph = new CorpusGraph();
const bounded: CorpusMathClaim = { objectId: 'bounded', scope: 'real', fingerprint: 'closed-interval-v1' };
const continuous: CorpusMathClaim = { objectId: 'continuous', scope: 'real', fingerprint: 'on-interval-v1' };
const estimate: CorpusMathClaim = { objectId: 'estimate', scope: 'real', fingerprint: 'uniform-v1' };

export function indexChapter(source: CorpusDocument) {
  graph.addDocument({
    ...source,
    mathObjects: [{
      id: 'bound',
      type: 'theorem',
      number: '1',
      publication: {
        claim: bounded,
        edition: '2026',
        span: { from: 120, to: 260 },
        proofs: [
          { id: 'compactness', premises: [continuous] },
          { id: 'direct', premises: [estimate] },
        ],
      },
    }],
  });
  return {
    occurrences: graph.getMathOccurrences(bounded),
    dependents: graph.getMathDependents(continuous),
    support: graph.getMathSupport(bounded),
  };
}
```

在针对受限受众检查 `getMathSupport` 之前，应先调用 `projectCorpus(graph, { roles })`，以确保被排除的源文档无法提供证明支撑；当多个版本共享同一锚点时，请使用 `resolveMathRef(anchor, docId)`。

## 当前边界 {#current-boundaries}

CLI 已完整支持静态生成、语料校验、公开产物导出、本地 MCP、PDF 导出以及生成标识符类型。更丰富的服务属于独立集成能力：Titan-Lumen 必须在应用中单独配置，而编辑器组件本身不会自动创建持久化服务。

内置能力已涵盖语言区域元数据、翻译过时检查以及按语言区域划分的 Pagefind 索引（包括按语言划分的标题索引，以及在存在 ICU 日语分词时启用的已验证日语分词表）；而翻译编写工作流、语言切换器界面以及文档版本管理仍属于站点级集成。请显式验证多语言检索效果。同样，代码块本身并非经过测试的程序：`codeExamplesGate` 仅检查顶层空示例，而 Twoslash 仅分析显式标记的代码块。请参阅[校验边界](./architecture.md#what-checks-prove)。

## 延伸阅读 {#continue}

- [架构与校验](./architecture.md)
- [部署选择与使用场景](./use-cases.md)
- [工程对比](./comparison.md)
- [功能展示](./showcase.md)
- [内容编写参考](./authoring.md)
- [本站点的构建方式](./this-site.md)
- [完整公开包导出列表](../reference/api-index.mdx)
