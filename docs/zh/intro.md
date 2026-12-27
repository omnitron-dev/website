---
sidebar_position: 1
id: "zh/intro"
slug: "/zh/docs/intro"
title: "简介"
description: "选择教程、检查运行中的节点、跟踪部署或查找公开 API。"
locale: "zh"
canonicalId: "intro"
canonicalSha256: "d2e2f69bd6d8d16b"
---

# 开始使用 Omnitron {#get-started-with-omnitron}

构建 TypeScript 服务、连接客户端或在自有机器上运行服务。
可以从[快速入门](./getting-started/quickstart.md)开始，了解客户端如何通过 HTTP 调用 `signals.read()`。只需 Node.js 和 npm 即可在本地机器上运行该示例，无需账号、数据库、Docker 或守护进程。

## 选择起点 {#choose-a-starting-point}

| 我想… | 从这里开始 | 检查结果 |
| --- | --- | --- |
| 安装包 | [包仓库](./getting-started/package-registry.md) | 无需登录即可读取特定的 Titan 版本 |
| 通过构建来学习 | [应用教程](./tutorial/index.md) | 从 React 客户端调用服务 |
| 检查运行中的节点 | [CLI 状态](./omnitron/cli.md#check-a-running-node) | 核对所有者、构建版本和子进程 |
| 排查单个技术栈 | [构建只读命令](./omnitron/cli.md#inspect-one-stack) | 对比应用健康状态与基础设施就绪状态 |
| 跟踪发布版本 | [部署检查](./omnitron/cli.md#trace-a-deployment) | 验证所选发布版本及各运行代次 |
| 查找包或符号 | [API 索引](./reference/api-index.mdx) | 将导入路径及源码与你的构建版本进行对比 |
| 决定系统运行位置 | [隐私与所有权](./foundations/privacy.md) | 识别每个数据存储和外部连接 |

## 技术栈 {#the-stack}

[Titan](./titan/overview.md) 用于运行你的服务。[Netron](./titan/netron.md) 通过 HTTP 或 WebSocket 将其连接到浏览器客户端。
[Prism](./frontend/prism/index.md) 提供 React 组件。
[Lumen](./lumen/overview.md) 用于发布文档。

[Omnitron 监督器](./omnitron/overview.md)是可选的。它通过 CLI 和控制台管理进程与基础设施。
[探索节点](./omnitron/architecture.md)以跟踪命令经过后端、所有者和守护者的完整路径。

## 跨网络的契约 {#contracts-across-the-wire}

当通信双方针对同一契约进行编译时，共享 TypeScript 类型可以捕获错误。在运行时，对于独立部署的服务，还需[校验输入](./titan/validation/overview.md)、[认证调用方](./titan/netron/authentication.md)并[管理服务版本](./titan/netron/services.md)。

## 按需逐步添加能力 {#add-capabilities-deliberately}

从[开发者指南地图](./getting-started/developer-map.md)中选择下一步任务，它将每篇指南与具体的验证检查项配对。有关各个包的生命周期要求和配置，请参阅 [Titan 模块地图](./titan/modules/module-map.mdx)。

## 在采用设计方案前了解实现状态 {#read-implementation-status-before-adopting-a-design}

**设计 RFC** 描述的是提案。例如，[授权设计](./auth/index.md)涵盖的范围超出了监督器的[操作员角色](./omnitron/auth-rbac.md)。请查阅你所运行版本的[兼容性](./reference/compatibility.md)和[发布说明](./community/changelog.md)。

## 基于源码开展工作 {#work-from-source}

[平台](https://github.com/omnitron-dev/omni)和[文档](https://github.com/omnitron-dev/website)分别位于独立的仓库中。
[贡献指南](./community/contributing.md)说明了如何同时验证两者。
