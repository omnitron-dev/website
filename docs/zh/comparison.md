---
sidebar_position: 2
id: "zh/comparison"
slug: "/zh/docs/comparison"
title: "与替代方案对比"
description: "结合现有应用的需求评估 Omnitron 架构。"
locale: "zh"
canonicalId: "comparison"
canonicalSha256: "10ab680a08779cda"
---

# 与替代方案对比 {#vs-alternatives}

请根据应用需求来对比技术栈。下文所述的契约仅用于描述 Omnitron 本身，并不构成对其设计起源的说明，也不代表其与其他项目存在历史渊源。API 相似并不意味着存在衍生关系。

如果您正从以下某个方案迁移过来，[迁移指南](./titan/migrations)涵盖了具体的操作步骤。本页则聚焦于**适用性评估**。

## 整体架构概览 {#the-big-picture}

Omnitron 围绕职责分离的原则组织架构：

```mermaid
flowchart TB
  Nexus["Nexus: dependency injection"] --> Titan["Titan: modules and lifecycle"]
  Titan --> Services["Application services"]
  Netron["Netron: typed RPC and transports"] --> Services
  Omnitron["Omnitron: supervision and control plane"] --> Titan
  Client["Application clients"] --> Netron
```

Titan 负责编排提供者（provider）与应用生命周期钩子。Netron 通过已配置的传输层暴露服务方法。Omnitron 负责管理应用进程并提供运维 API。Titan 应用可以在没有 Omnitron 守护进程的情况下独立运行。有关包边界的详细信息，请参阅[架构说明](./foundations/architecture.md)。

## 与 NestJS 对比 {#vs-nestjs}

在评估使用 NestJS 的应用时，请显式地将其契约映射到 Titan，不要想当然地认为名称相似的装饰器彼此兼容。

| 关注点 | Omnitron 契约 | 迁移检查项 |
| --- | --- | --- |
| 依赖注入 | Nexus 令牌、提供者与作用域 | 提供者可见性与请求上下文 |
| 应用编排 | Titan 模块与动态工厂 | 初始化与关闭顺序 |
| 服务暴露 | Netron 服务与公共方法 | 客户端契约、传输层与认证 |
| 数据校验 | Titan 校验装饰器与 Schema | 输入/输出校验与错误转换 |
| 基础设施 | 按需启用的 [Titan 模块](./titan/modules) | 实际配置选项、适配器与连接所有权 |
| 运维管理 | 可选的 Omnitron 守护进程 | 进程配置与部署要求 |

此处不暗示任何资源占用或吞吐量排名。请使用应用实际采用的依赖、传输层和生产环境配置，在相同工作负载下进行实测。

### 何时选择 NestJS… {#pick-nestjs-when}

如果现有 NestJS 应用的当前行为已经满足需求，保留它可以避免不必要的迁移。在评估替换方案之前，请先盘点其集成组件和运维流程。

### 何时选择 Omnitron… {#pick-omnitron-when}

当应用需要 Titan 的模块/依赖注入契约、Netron 服务模型或 Omnitron 的进程控制能力时，可以考虑评估 Titan。在迁移其余部分之前，请先验证一个代表性端点及其启动/关闭路径。

→ 迁移指南：[从 NestJS 迁移](./titan/migrations/from-nestjs.md)

## 与 tRPC 对比 {#vs-trpc}

对于使用 tRPC 的项目，请重点对比服务契约与客户端需求。Netron 客户端使用共享的 TypeScript 服务接口；传输层配置、认证和序列化仍然是应用中需要显式管理的部分。

| 关注点 | 待评估的 Netron/Titan 方案路径 |
| --- | --- |
| 契约 | 共享服务接口与公共方法 |
| 传输层 | HTTP、WebSocket、TCP 与 Unix 实现；请核实所选传输层是否支持所需特性 |
| 流式传输 | 支持的流式调用与取消行为 |
| 认证鉴权 | 已配置的 Netron 认证及应用层授权 |
| React 客户端 | `netron-react` 提供者、Hooks 与查询缓存 |
| 服务端编排 | 独立运行的 Netron 或由 Titan 托管的服务 |

请参阅 [Netron](./titan/netron.md) 和 [React 集成](./frontend/netron/react.md)。这些属于架构层面的选择，并不表示与 tRPC API 兼容。

### 何时选择 tRPC… {#pick-trpc-when}

对于现有的 tRPC 应用，请评估更换 RPC 边界是否能解决具体需求。请将客户端 Hooks、中间件、错误契约和订阅机制一并纳入迁移成本评估。

### 何时选择 Omnitron… {#pick-omnitron-when-1}

当 Netron 的服务模型或所需的传输层契合应用需求时，可以评估使用 Netron。如需依赖注入和生命周期管理可引入 Titan，然后根据实际实现的行为按需选择基础设施模块。Omnitron 守护进程则是独立的运维选项。

## 与 Fastify / Express / Hono 对比 {#vs-fastify--express--hono}

请将应用所需的 HTTP 契约与 Netron 的服务方法契约进行对比。面向路径的 API 与 RPC 方法接口在客户端、认证和错误处理方面有着不同的要求。

Omnitron 并未声明在吞吐量或产物体积上优于这些项目。在做出任何性能结论之前，请使用相同的路由、校验、序列化和连接配置进行可复现的基准测试。

### 何时选择 HTTP 服务器… {#pick-the-http-server-when}

当现有的路由和中间件已经实现所需契约时，应保留当前的 HTTP 边界。请充分考虑依赖路径、状态码、请求/响应头和报文格式的外部客户端。

### 何时选择 Omnitron… {#pick-omnitron-when-2}

当客户端可以直接调用强类型 RPC 方法时，可以评估采用 Netron 服务边界。Titan 可以管理该服务的提供者与生命周期。对于应用仍需要的自定义 HTTP 行为，请单独进行测试。

## 与 PM2 / systemd / Docker Compose 对比 {#vs-pm2--systemd--docker-compose}

Omnitron 提供进程监管与运维 RPC API。必须结合现有的部署管理器来评估其配置方式、应用生命周期与访问控制；进程管理职责的相似并不意味着二者具有共同的设计渊源。

请在实际部署路径上逐项核实重启策略、关闭超时、环境变量注入、日志处理、资源限制、持久化与故障恢复。类型定义中存在某个选项，并不代表运行时一定会强制执行。

### 何时选择 PM2… {#pick-pm2-when}

如果当前部署正在使用 PM2，在替换之前请先盘点其进程定义与重启行为，并确认 Omnitron 部署能够保留应用所依赖的特定运维保障。

### 何时选择 systemd… {#pick-systemd-when}

对于由 systemd 管理的部署，需要统筹考虑服务启动顺序、凭据、权限和宿主机级策略。应用进程监管与操作系统服务管理属于不同的职责，二者可以并存。

### 何时选择 Docker Compose / k8s… {#pick-docker-compose--k8s-when}

对于容器化部署，请明确容器网络、存储卷及编排需求，并验证 Omnitron 进程所属组件与容器编排器在启动、重启和关闭过程中的交互方式。

### 何时选择 Omnitron… {#pick-omnitron-when-3}

当应用需要 Omnitron 的服务注册、进程控制、状态检查及运维 API 时，可以评估采用 Omnitron。请完整运行常规部署与恢复路径；仅靠一次直接的 RPC 调用成功，并不足以验证进程监管能力。

## 与典型的“现代 TypeScript 技术栈”对比 {#vs-the-typical-modern-typescript-stack}

请独立映射每项应用职责：

| 职责 | 对应的包或应用自研集成 |
| --- | --- |
| 依赖注入与生命周期 | Nexus 与 Titan |
| 服务 RPC | Netron |
| React 客户端状态 | `netron-react` |
| UI 组件 | Prism |
| 数据库集成 | `titan-database`、Kysely 与 Kysera |
| JWT 验证/资源令牌 | `titan-auth`；登录/会话/OAuth 流程仍需应用代码实现 |
| 基础设施 | 所选 Titan 模块及其配置的适配器 |
| 进程运维 | Omnitron 守护进程与客户端 |

将各个包组合在一起并不会自动接通认证、缓存失效、健康检查端点或外部遥测后端。请在[模块地图](./titan/modules/module-map.mdx)中逐一审视每个集成边界。

## 坦诚的权衡 {#honest-tradeoffs}

使用这些包会引入一些必须由应用自身承担的契约：服务接口、依赖注入可见性、传输层行为以及生命周期清理。对于现有的数据库、通知提供方或遥测接收端，可能还需要编写适配器。

请查阅各模块文档页面，了解已实现的行为及已知局限。框架并不提供一概而论的保证——并非每个声明的选项都已生效，并非每个后端都具备持久化能力，也并非每个装饰器都会被自动装配。性能表现、资源占用和部署适用性都需要基于目标应用进行实测验证。

## 延伸阅读 {#see-also}

- [迁移指南 / 从 NestJS 迁移](./titan/migrations/from-nestjs.md)
- [迁移指南 / 从 Express 迁移](./titan/migrations/from-express.md)
- [迁移指南 / 从 prom-client 迁移](./titan/migrations/from-prom-client.md)
- [设计原则](./foundations/principles.md) — 为什么这套技术栈会呈现如此形态
- [架构说明](./foundations/architecture.md) — 各分层之间的组成关系
