---
sidebar_position: 3
id: "zh/foundations/monorepo"
slug: "/zh/docs/foundations/monorepo"
title: "Monorepo 目录结构"
description: "在 Omnitron 源码仓库中定位监管器（supervisor）、公共包、构建任务与测试。"
locale: "zh"
canonicalId: "foundations/monorepo"
canonicalSha256: "465ea11dada4d0c3"
---

# Monorepo 目录结构 {#monorepo-layout}

Omnitron 源码树位于 <https://github.com/omnitron-dev/omni>。

:::filetree{title="omni/"}
- `apps/`
  - `omnitron/` — 监管器、CLI 与控制平面
    - `webapp/` — 控制台，注册为独立工作区
- `packages/`
  - `titan/` — 应用生命周期、依赖注入与 Netron 核心
  - `titan-auth/` — 身份认证
  - `titan-cache/` — 缓存
  - `titan-database/` — Kysely 集成与数据库迁移
  - `titan-discovery/` — 服务发现
  - `titan-events/` — 事件总线
  - `titan-health/` — 健康状态指示器
  - `titan-lock/` — 分布式锁
  - `titan-lumen/` — 授权文档服务与持久化编写
  - `titan-mailer/` — 邮件发送
  - `titan-metrics/` — 指标采集与持久化
  - `titan-notifications/` — 通知渠道
  - `titan-pm/` — 进程管理
  - `titan-ratelimit/` — 速率限制
  - `titan-redis/` — Redis 集成
  - `titan-scheduler/` — 定时任务
  - `titan-storage/` — 存储契约与适配器
  - `titan-telemetry-relay/` — 持久化遥测传输
  - `prism/` — 共享 React 组件与设计系统
  - `lumen/` — 文档构建、CLI 与静态站点生成
  - `lumen-ast/` — 文档编译器及 HTML、Markdown 与 Typst 输出
  - `lumen-ui/` — 文档导航与交互组件
  - `lumen-migrate/` — 文档迁移工具
  - `netron-browser/` — 浏览器端 RPC 客户端
  - `netron-http-core/` — 共享 HTTP 传输契约
  - `netron-protocol/` — 共享线协议
  - `netron-react/` — React RPC 集成
  - `access/` — 共享访问控制原语
  - `common/` — 共享工具集
  - `cuid/` — 唯一标识符
  - `eventemitter/` — 同步与异步事件
  - `msgpack/` — MessagePack 序列化
  - `testing/` — 测试辅助工具与运行时适配器
  - `kb/` — 知识库工具
- `.xec/` — 仓库与发布命令
- `pnpm-workspace.yaml` — 工作区与依赖策略
- `turbo.json` — 任务图与缓存配置
- `package.json` — 仓库入口配置
:::

## 工作区边界 {#workspace-boundaries}

`pnpm-workspace.yaml` 声明了三个工作区匹配模式：

```yaml
packages:
  - apps/*
  - apps/omnitron/webapp
  - packages/*
```

Web 控制台被显式注册，因为它位于 `omnitron` 应用的目录树内，但本身是一个独立的工作区。

## 构建编排 {#build-orchestration}

Xec 负责编排仓库的验证与发布。Turbo 提供在 `turbo.json` 中声明的包任务图与构建缓存。针对特定模块的日常开发，仍可直接使用包级脚本：

```bash
pnpm build       # turbo build + turbo build:titan
pnpm test        # turbo test
pnpm lint        # eslint across apps/ + packages/
```

## 包的独立性 {#package-independence}

`packages/` 中的每个包都独立发布。使用方只需按需引入所需模块；`@omnitron-dev/titan` 不会导入 `@omnitron-dev/prism` 中的任何内容，反之亦然。

Titan 模块各自声明自身的依赖与对等依赖（peer dependencies）要求。只需为应用选择所需的集成模块；例如，`titan-cache` 并不依赖 `titan-database`。请参阅各包的清单文件以了解其确切契约。
