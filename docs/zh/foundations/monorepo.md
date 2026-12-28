---
sidebar_position: 3
id: "zh/foundations/monorepo"
slug: "/zh/docs/foundations/monorepo"
title: "Monorepo 目录结构"
description: "在 Omnitron 源码仓库中定位监控器（Supervisor）、公共包、构建任务及测试。"
locale: "zh"
canonicalId: "foundations/monorepo"
canonicalSha256: "cc18448e529d02ce"
---

# Monorepo 目录结构 {#monorepo-layout}

Omnitron 源码仓库位于 <https://github.com/omnitron-dev/omni>。

:::filetree{title="omni/"}
- `apps/`
  - `omnitron/` — 监控器（Supervisor）、CLI 与控制平面
    - `webapp/` — 控制台（Console），作为独立工作区注册
- `packages/`
  - `titan/` — 应用生命周期、依赖注入与 Netron 核心
  - `titan-auth/` — 身份认证
  - `titan-cache/` — 缓存
  - `titan-database/` — Kysely 集成与数据库迁移
  - `titan-discovery/` — 服务发现
  - `titan-events/` — 事件总线
  - `titan-health/` — 健康检查指标
  - `titan-lock/` — 分布式锁
  - `titan-lumen/` — 受授权的文档服务与持久化创作
  - `titan-mailer/` — 邮件发送
  - `titan-metrics/` — 指标采集与持久化
  - `titan-notifications/` — 通知渠道
  - `titan-pm/` — 进程管理
  - `titan-ratelimit/` — 限流
  - `titan-redis/` — Redis 集成
  - `titan-scheduler/` — 定时任务
  - `titan-storage/` — 存储契约与适配器
  - `titan-telemetry-relay/` — 持久化遥测投递
  - `prism/` — 共享 React 组件与设计系统
  - `lumen/` — 文档构建、CLI 与静态站点生成
  - `lumen-ast/` — 文档编译器以及 HTML、Markdown 和 Typst 输出
  - `lumen-ui/` — 文档导航与交互式组件
  - `lumen-migrate/` — 文档迁移工具
  - `netron-browser/` — 浏览器端 RPC 客户端
  - `netron-http-core/` — 共享 HTTP 传输契约
  - `netron-protocol/` — 共享线路协议（wire protocol）
  - `netron-react/` — React RPC 集成
  - `access/` — 共享访问控制原语
  - `common/` — 共享工具库
  - `cuid/` — 唯一标识符
  - `eventemitter/` — 同步与异步事件发射器
  - `msgpack/` — MessagePack 序列化
  - `testing/` — 测试辅助工具与运行时适配器
  - `kb/` — 知识库工具
- `tools/` — 仓库内部工具（例如 `tools/lint`）
- `.xec/` — 仓库与发布命令
- `pnpm-workspace.yaml` — 工作区与依赖策略
- `turbo.json` — 任务依赖图与缓存配置
- `package.json` — 仓库入口配置
:::

## 工作区边界 {#workspace-boundaries}

`pnpm-workspace.yaml` 声明了四个工作区通配符路径（glob）：

```yaml
packages:
  - apps/*
  - apps/omnitron/webapp
  - packages/*
  - tools/*
```

Web 控制台被显式注册，因为它虽然位于 `omnitron` 应用的目录树下，但自身是一个独立的工作区。

## 构建编排 {#build-orchestration}

Xec 负责编排仓库的验证与发布流程；Turbo 则提供 `turbo.json` 中声明的包任务依赖图与构建缓存。各包自身的脚本依然可用于聚焦开发：

```bash
pnpm build       # turbo build + turbo build:titan
pnpm test        # turbo test
pnpm lint        # eslint across apps/ + packages/
```

## 包的独立性 {#package-independence}

`packages/` 下的每个包均独立发布。使用方只需按需引入所需模块；`@omnitron-dev/titan` 中不会导入 `@omnitron-dev/prism`，反之亦然。

Titan 模块各自声明其依赖与对等依赖（peer requirements）。请根据应用需求选择集成模块；例如，`titan-cache` 并不依赖 `titan-database`。具体的依赖契约请参阅各个包的清单文件（manifest）。
