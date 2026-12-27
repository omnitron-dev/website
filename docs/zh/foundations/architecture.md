---
sidebar_position: 2
id: "zh/foundations/architecture"
slug: "/zh/docs/foundations/architecture"
title: "全栈架构"
description: "Omnitron 如何在你所控制的基础设施中整合后端、通信、界面、文档和运维。"
locale: "zh"
canonicalId: "foundations/architecture"
canonicalSha256: "431b7ae774e42bad"
---

# 从应用到运维的一体化平台 {#one-platform-from-application-to-operation}

Omnitron 是一个具备清晰边界的全栈平台。你可以使用同一平台开发应用、连接客户端、编写契约文档以及运维进程，并由你自主决定运行位置和数据存储位置。[隐私与所有权](./privacy.md)解释了为何这是设计的起点。

## 架构分层 {#the-layers}

```mermaid
flowchart TB
  subgraph Product["The application you create"]
    UI["Prism: React interface"]
    Client["Netron browser client and React bindings"]
    Service["Titan: application lifecycle, modules and services"]
    Data[("Your database and storage")]
    UI --> Client
    Client -->|Typed RPC over HTTP or WebSocket| Service
    Service --> Data
  end
  subgraph Knowledge["The knowledge you publish"]
    Source["Documentation, examples and API references"]
    Lumen["Lumen: static pages, local search and tool-readable sources"]
    Source --> Lumen
  end
  subgraph Operations["The infrastructure you operate"]
    Operator["CLI, Console or authorised agent"]
    Backend["Omnitron backend"]
    Owner["Application owner"]
    Operator --> Backend
    Backend --> Owner
  end
  Owner -->|Supervise execution| Service
  Backend -.->|Provision declared resources| Data
```

**Titan 运行在应用内部。Omnitron 负责监管应用。** Netron 是这两个层级共用的通信核心，但各自拥有不同的服务与权限。用户的应用会话不会授予管理 API 的访问权限。Lumen 独立发布知识内容；阅读静态手册无需运行中的监管器。

运维架构图展示了常驻执行模型。详细的[节点与集群架构](../omnitron/architecture.md)介绍了后端、owner、guardian、操作系统监管以及更新边界。

## 端到端请求流程 {#a-request-end-to-end}

1. Prism 界面直接或通过 React 绑定使用 Netron 浏览器客户端。
2. 客户端向应用配置的 HTTP 或 WebSocket 端点发送服务调用。
3. 服务边界根据已注册的应用契约对调用方进行身份认证、操作授权及输入校验。
4. Titan 解析该服务及其依赖；由应用代码执行具体逻辑。
5. Netron 返回结果或结构化错误。React 绑定随之更新界面。

共享的 TypeScript 服务接口为调用方提供编译期类型检查。运行时的校验和授权仍然需要配置相应的 schema 与策略。仅靠类型本身无法校验任意网络消息。[快速开始](../getting-started/quickstart.md)提供了可运行的注册与传输配置示例。

管理请求遵循另一条独立路径：操作员 → 后端 → owner 或基础设施提供方。将这些路径彼此隔离，使应用权限和基础设施权限能够独立演进。

## 包职责划分 {#where-each-package-lives-in-this-picture}

| 层级 | 包 | 职责 |
| --- | --- | --- |
| 应用运行时 | `@omnitron-dev/titan` | 模块、依赖注入、生命周期与服务端 Netron |
| 浏览器通信 | `@omnitron-dev/netron-browser` | 浏览器 RPC 传输与客户端契约 |
| React 集成 | `@omnitron-dev/netron-react` | 查询（Query）、变更（Mutation）与订阅绑定 |
| 界面层 | `@omnitron-dev/prism` | 共享组件、主题、布局与交互模式 |
| 知识文档 | `@omnitron-dev/lumen` 及配套包 | 文档编译、导航、本地搜索、交互式孤岛（Islands）与导出 |
| 运维层 | `@omnitron-dev/omnitron` | 项目、堆栈、进程、发布、基础设施、CLI、Console 与 MCP |
| 能力扩展 | `@omnitron-dev/titan-*` | 可选的数据库、认证、调度、指标及其他模块 |
| 共享原语 | 公共工具、CUID、事件、MessagePack 与测试包 | 跨平台复用的基础构建模块 |

[Xec](https://xec.sh/) 为 Omnitron 工作流提供执行与自动化基础。Titan 的数据库集成使用 [Kysera](https://kysera.dev/) 作为数据库抽象层。这些关联项目拥有各自的 API 和发布边界；它们不依赖托管的 Omnitron 控制平面。

## 横切契约 {#cross-cutting-concerns}

- **隐私性：** 已配置的目标位置决定了数据的去向；运行控制平面不需要供应商分析服务或云账号。
- **安全性：** 类型化 API、输入校验、身份认证与操作权限协同工作。仅靠私有网络并不等同于授权。
- **可靠性：** 生命周期归属、就绪状态、持久化状态以及观测到的恢复结果各自拥有独立契约。启动进程并不等同于验收健康部署。
- **可复用性：** 客户端界面、服务端模块、运维操作面和文档共享相同的平台组件，而无需各自维护独立的契约实现。

使用 [Monorepo 结构图](./monorepo.md)定位具体实现，并参考 [Titan 与 Omnitron 对比](./titan-vs-omnitron.md)选择监管边界。
