---
id: "zh/foundations/privacy"
slug: "/zh/docs/foundations/privacy"
title: "隐私与所有权"
description: "一个可自托管的全栈平台：说明您的代码、运维数据、凭据和控制平面位于何处，以及您可以自主选择哪些网络连接。"
locale: "zh"
canonicalId: "foundations/privacy"
canonicalSha256: "6e225549c3965cca"
---

# 您的系统，您的边界 {#your-system-your-boundary}

Omnitron 专为希望构建并运维完整系统、同时又不愿将控制平面或运维数据交给软件厂商的用户而设计。由您自主选择机器、存储、网络以及拥有管理权限的人员。控制平面运行在您自己的基础设施上。在安装 SDK 时，您的包管理器会向 [Omnitron 注册表](../getting-started/package-registry.md) 发送软件包请求。下载是公开的；请务必将发布凭据与安装及运行环境隔离。

这正是采用全栈架构的原因。**Titan** 运行应用逻辑，**Netron** 负责连接通信，**Prism** 构建用户界面，**Lumen** 发布知识文档，而 **Omnitron supervisor** 负责运维进程与基础设施。同一套系统既可以运行在开发机上，也可以运行在私有服务器或由您管理的云主机上。托管方式始终由您决定。

## 隐私是一种架构边界 {#privacy-is-an-architectural-boundary}

```mermaid
flowchart TB
  Engineer["Engineer or authorised agent"]
  Visitor["Application user"]
  subgraph Boundary["Infrastructure and access policies you control"]
    Control["Omnitron CLI, Console and backend"]
    Runtime["Titan applications and Netron services"]
    Data[("Application data")]
    Operations[("Operational logs, metrics and history")]
    Artifacts[("Releases and backups")]
    Docs["Lumen documentation and local search"]
    Control -->|Manage| Runtime
    Runtime -->|Read and write| Data
    Runtime -->|Operational signals| Operations
    Control --> Artifacts
  end
  Engineer -->|Authenticated management| Control
  Visitor -->|Your application interface| Runtime
  Visitor -->|Read and search| Docs
```

内置的运维遥测数据服务于**您的运维人员**：包括应用日志、进程度量指标和部署历史记录。本地中继会将数据写入所配置的 Omnitron 日志收集器；集群复制（fleet replication）会将记录发送到您所配置的控制器。这些路径均不依赖任何产品分析账号，也不需要由 Omnitron 运营的数据收集端点。

自托管让这一边界变得可审查，但它并不会自动确保每个应用都处于私密状态。您的应用代码、第三方集成、托管服务商以及网络策略共同决定了其余的数据流向。

## 明确各类数据的去向 {#know-where-each-kind-of-data-goes}

| 数据类型 | 归属方与目标位置 | 您的自主决策项 |
| --- | --- | --- |
| 应用记录与媒体文件 | 您应用的数据库与对象存储 | 访问权限、保留周期、加密方式与备份策略 |
| 应用标准输出（stdout）、标准错误（stderr）及生命周期事件 | 本地投递日志（journal）、配置的日志存储以及可选的集群复制 | 应用输出内容、读取权限及保留时长 |
| 进程指标与控制历史 | 节点存储与配置的控制器数据库 | 集群成员关系、访问权限与保留周期 |
| 源码与发布产物 | 工作树、已安装的运行时目录以及配置的发布存储 | 软件源（Registry）、构建机器、产物访问权限与发布版本选择 |
| 备份数据 | 备份配置中所选定的目标位置 | 备份计划、保留周期、恢复权限与删除策略 |
| 凭据 | 所配置的密钥提供方（secret provider）以及授权进程所需的凭据 | 密钥提供方、密钥本身、轮换策略与进程访问权限 |
| 文档搜索 | 读者浏览器中的静态搜索索引 | 发布哪些内容；私有内容必须在发布前排除 |

运维记录可能包含敏感数据。目标位置私密并不意味着可以安全地将密码写入日志。请从源头限制采集范围，并审慎授予诊断访问权限。另请参阅[可观测性](../omnitron/observability.md)、[密钥管理](../omnitron/cli.md#secrets-encrypted-at-rest)和[备份](../omnitron/cli.md#backups)。

## 网络连接是架构设计的一部分 {#connections-are-part-of-the-design}

运行控制平面不需要与任何 Omnitron 云端服务通信。其他网络连接均具有明确用途：

- **安装与环境配置（provisioning）** 可能会从所配置的软件源和上游分发服务下载软件包、Node.js、源码或容器镜像。自托管运行时并不等同于离线安装包。
- **远程管理** 会连接到您注册的节点。SSH 主机身份验证与 RPC 权限校验是相互独立的检查；仅通过 SSH 登录成功，并不代表自动获得 Console 中所有操作的授权。
- **集群可观测性** 将各节点连接到您配置的控制器和存储。控制器可以是工作站，也可以是管理网络中的服务器；其部署位置不由软件厂商限定。
- **可选集成** 在启用配置后，可能会联系外部邮件、存储、监控或应用服务。请将审查这些外部目标地址纳入您自己的部署检查中。

本手册的字体和搜索索引随站点一同提供，搜索在本地运行。点击外部源码链接将离开本站点，而打开地图示例时可能会向该示例选定的瓦片服务商发起请求。此外，静态托管服务本身也具有其自身的访问日志策略。

## 控制权必须可问责 {#control-must-remain-accountable}

隐私、安全性与可靠性分别解决不同维度的问题：

| 问题 | 保障机制 |
| --- | --- |
| 谁会接收这些数据？ | 由您掌控的明确存储位置与网络目标地址 |
| 谁可以更改系统？ | 经过身份认证的 RPC、运维人员角色、私有本地套接字（socket）以及受信任的节点身份 |
| 一次操作实际变更了什么？ | 限定作用域的执行计划、已记录的修订版本、发布标识以及操作回执 |
| 控制平面中断后什么能够存续？ | 在常驻模式（resident mode）下，独立的应用所有权、持久化日志（journal）以及受监管的后端恢复能力 |
| 更新失败后如何恢复？ | 保留的发布产物、经审核的回滚机制以及可观测的就绪状态；应用数据迁移则需要单独制定恢复方案 |

CLI、Console 和智能体（agent）集成共用同一套后端服务。智能体必须仅获授与其任务相匹配的权限。接入智能体或使用类型化 RPC 并不意味着其指令天然可信或其操作绝无失误。[访问模型](../omnitron/auth-rbac.md)与[操作作用域](../omnitron/projects.md)定义了具体的权限边界。

## 全栈能力，无需强制启用每一层 {#full-stack-without-mandatory-adoption-of-every-layer}

当您需要一条从应用代码到生产运维的连贯路径时，可以使用完整的平台方案；当只需解决更聚焦的问题时，也可以单独使用各个软件包：Titan 服务可以直接在 Node.js 下运行，Lumen 手册也可以作为静态文件直接提供服务。在这些使用场景下，supervisor 都是可选的。

本平台使用了开源依赖与系统基础设施；它并不声称能够消除软件供应链风险，也无法替代主机安全加固。平台自身的职责在于使其边界清晰明确且可审查。[全栈架构图](./architecture.md)展示了各个软件包如何协同工作；[节点内部结构](../omnitron/architecture.md)则说明了控制平面与执行环境各自所在的位置。
