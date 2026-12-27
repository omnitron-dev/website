---
sidebar_position: 1
id: "zh/titan/recipes/index"
slug: "/zh/docs/titan/recipes"
title: "实践方案"
description: "面向常见后端场景的端到端多模块组合方案。"
locale: "zh"
canonicalId: "titan/recipes/index"
canonicalSha256: "b202da88fce0e083"
---

# 实践方案 {#recipes}

各单模块页面介绍了每个模块各自的功能。本节展示它们如何**组合协作**——面向最常见后端形态的真实技术栈，包含完整的 `forRoot` 配置以及使各模块协同工作的跨模块连线。

每个实践方案都按从上到下的顺序阅读：选择与你的工作负载匹配的方案，复制 `AppModule`，替换环境变量值，即可上线部署。

## 实践方案 {#recipes-1}

| 方案 | 适用场景 |
| --- | --- |
| [API 服务栈](./api-service.md) | 公开 HTTP / WS API：认证、数据库、缓存、限流、健康检查、指标 |
| [Worker 集群](./worker-fleet.md) | 跨 Pod 后台任务：进程管理器、分布式锁、调度器、指标 |
| [可观测性技术栈](./observability-stack.md) | 日志 / 指标 / 链路追踪 / 健康检查，通过中继（relay）发送 |
| [通知流水线](./notifications-pipeline.md) | 生产者 → 队列 → Worker → 通知渠道，带有限流与偏好设置 |
| [多租户 SaaS](./multi-tenant-saas.md) | RLS 隔离数据库、上下文注入、租户级限流 |

## 如何阅读实践方案 {#how-to-read-a-recipe}

每个实践方案都采用相同的结构：

1. **形态说明** —— 这是哪种类型的后端以及何时选用它。
2. **架构图** —— 涉及的模块以及它们之间如何传递数据。
3. **`AppModule`** —— 包含所需全部 `forRoot` 调用的标准根模块。
4. **跨模块连线说明** —— 不易察觉的关键细节：模块 A 的哪个令牌（token）被模块 B 消费、哪些顺序很重要、哪些配置值必须保持一致。
5. **生产检查清单** —— 上线前需要验证的事项。

## 模块依赖关系图 {#module-dependency-map}

```mermaid
flowchart LR
  subgraph Foundation
    Redis[titan-redis]
    Logger[LoggerModule built-in]
    Config[ConfigModule built-in]
  end

  subgraph Storage
    DB[titan-database]
    Cache[titan-cache]
  end

  subgraph Coordination
    Lock[titan-lock]
    Discovery[titan-discovery]
    Scheduler[titan-scheduler]
  end

  subgraph Edge
    Auth[titan-auth]
    RateLimit[titan-ratelimit]
  end

  subgraph Workflows
    Events[titan-events]
    Notify[titan-notifications]
    PM[titan-pm]
  end

  subgraph Observability
    Health[titan-health]
    Metrics[titan-metrics]
    Relay[titan-telemetry-relay]
  end

  Cache -.L2.-> Redis
  Lock --> Redis
  Discovery --> Redis
  RateLimit -.optional.-> Redis
  Notify --> Redis
  Notify --> Events
  Scheduler -.distributed.-> Lock
  Health -.indicator.-> DB
  Health -.indicator.-> Redis
  Metrics -.ships via.-> Relay
```

使用这张图来规划你的技术栈：从工作负载（API / worker / notifications）出发，逐层追踪其依赖关系。
