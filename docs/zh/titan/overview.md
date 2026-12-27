---
sidebar_position: 1
id: "zh/titan/overview"
slug: "/zh/docs/titan/overview"
title: "Titan 框架"
description: "一个可组合的 TypeScript 后端框架——涵盖依赖注入、生命周期、数据校验与传输无关的 RPC 平面。"
locale: "zh"
canonicalId: "titan/overview"
canonicalSha256: "cc075064c446fd88"
---

# Titan 框架 {#titan-framework}

Titan 是**后端框架**。它运行在你的 Node.js 应用内部，可以直接通过 `node dist/main.js` 启动。只需安装其运行时依赖，并提供所选模块所需的配置与基础设施即可运行。生产环境部署还需要应用自身的就绪检查、安全防护、数据迁移和恢复流程；参见[生产就绪指南](../deployment/production-readiness.md)。

> **Titan 可独立运行。** [Omnitron](../omnitron/overview.md)
> 是构建在其之上的独立可选层——适用于多应用集群、Web 控制台、声明式基础设施编排以及面向 AI 智能体的 MCP 服务器。对于单个后端服务而言，你并不需要它。精确的边界划分请参见 [Titan 与 Omnitron 对比](../foundations/titan-vs-omnitron.md)。

它刻意保持核心精简、外延丰富——由一个专注的应用内核加上一套完善而深入的可选模块目录组成。

## Titan 是什么 {#what-titan-is}

后端框架为你提供四个原本需要手写的核心能力：

1. **声明结构的方式** —— 存在哪些服务、它们之间如何依赖、何时启动和停止。
2. **暴露服务的方式** —— 通过网络对外提供服务、置于身份认证之后，并内置可观测性。
3. **运维治理的方式** —— 配置、日志、健康检查、指标、链路追踪与定时任务。
4. **故障恢复的方式** —— 类型化错误、优雅停机、重试、熔断器与分布式锁。

Titan 通过一个刻意保持精简的核心（`Application`、`Container`、`Lifecycle`）以及一系列可按需组合的模块库，提供上述全部四项能力，从而构建出你真正需要的运行时。

## Titan 不是什么 {#what-titan-is-not}

- **不是“包揽一切”的运行时。** 模块都是可单独安装的 workspace 包，你甚至可以只使用其中一个模块来运行 Titan 应用。
- **并非毫无约束。** Titan 在显式化方面有明确的设计主张：显式声明的提供者（provider）以及显式的生命周期归属。在传输和认证 API 需要时，请求上下文会使用 AsyncLocalStorage。
- **不是可互换的装饰器 API。** Titan 的依赖注入由 Nexus 提供；Titan 和 Netron 定义了各自独立的模块、生命周期与服务契约。在迁移现有应用时，请仔细核对这些边界。详见 [NestJS 迁移指南](./migrations/from-nestjs.md) 中的 API 映射；形式上的相似并不代表它们拥有相同的设计渊源。运行时支持情况请参见[兼容性说明](../reference/compatibility.md)。

## 心智模型 {#the-mental-model}

```mermaid
flowchart TB
  subgraph App["Application (kernel)"]
    Bootstrap[Bootstrap]
    Container[Nexus DI Container]
    Lifecycle[Lifecycle State Machine]
    Events[Application Event Bus]
  end

  subgraph Modules["Your modules + ecosystem modules"]
    UserMod[User Modules]
    Auth[titan-auth]
    DB[titan-database]
    Cache[titan-cache]
    Etc[…]
  end

  subgraph Netron["Netron RPC Plane"]
    Services[Your @Service classes]
    Transports[HTTP / WS / TCP / Unix]
    Auth2[Authn + Authz]
    Middleware[Middleware Stack]
  end

  Bootstrap --> Container
  Container --> Modules
  Container --> Services
  Lifecycle --> Modules
  Modules --> Container
  Services --> Transports
  Auth2 --> Middleware
  Middleware --> Services
```

Application 内核负责管理容器、生命周期和事件总线。模块向容器中注册提供者。服务本身也是提供者，同时会向 Netron 注册自身。Netron 通过各种传输层将服务暴露出去，中间件则会包裹每一次调用。

仅此而已。其他一切特性——包括可选的生态模块、校验装饰器以及韧性辅助工具——都构建在这四个基础原语之上。

## 本节涵盖内容 {#what-this-section-covers}

本节是 Titan 本身的参考文档。内容紧凑且偏技术向，并假定你已经阅读过[简介](../intro.md)并完成了[快速入门](../getting-started/quickstart.md)。

| 领域                                                          | 适用阅读场景                                            |
| ------------------------------------------------------------- | ------------------------------------------------------- |
| [核心概念](./concepts/design-principles.md)                   | 在设计新的基于 Titan 的系统之前                         |
| [应用](./application/bootstrap.md)                            | 当你需要启动、停止或监管应用时                          |
| [模块系统](./modules-system/defining-modules.md)              | 当你需要将服务组织为可复用单元时                        |
| [依赖注入](./di/overview.md)                                  | 当你需要控制对象的构造方式时                            |
| [装饰器](./decorators/index.md)                               | 框架内置所有装饰器的参考手册                            |
| [数据校验](./validation/overview.md)                          | 当输入数据跨越信任边界时                                |
| [错误处理](./errors/overview.md)                              | 当你需要类型化、可分类的错误体系时                      |
| [Netron RPC](./netron.md)                                     | 当你需要通过网络暴露服务时                              |
| [配置管理](./configuration/overview.md)                       | 当运行时需要读取配置项时                                |
| [日志](./logging/overview.md)                                 | 当你需要结构化、上下文感知的日志时                      |
| [链路追踪](./tracing.md)                                      | 当你需要跨服务关联工作流时                              |
| [系统韧性](./resilience/overview.md)                          | 当你需要防范局部故障时                                  |
| [测试](./testing/overview.md)                                 | 当你需要编写快速、确定性的测试时                        |
| [最佳实践](./best-practices/structuring-services.md)          | 当你希望团队在开发规范上达成一致时                      |
| [模块目录](./modules/index.mdx)                               | 公开模块及其集成说明                                    |

## 版本控制与公共边界 {#versioning-and-public-boundaries}

Titan 目前处于 1.0 之前的版本阶段。请使用包声明的入口点、锁定版本号，并在升级时对照应用所消费的契约进行验证。次版本号（minor）的发布也可能会变更公共契约。参见[兼容性说明](../reference/compatibility.md)。

[API 索引](../reference/api-index.mdx)从包清单（manifest）中推导导入路径，并从 TypeScript 导出中提取符号。无法通过这些入口点访问到的源文件属于内部实现细节。仅靠源码中的注解，并不足以使任意深层路径导入成为受支持的用法。

继续阅读：[设计原则](./concepts/design-principles.md)。
