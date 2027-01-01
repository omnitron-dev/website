---
sidebar_position: 1
id: "zh/omnitron/overview"
slug: "/zh/docs/omnitron/overview"
title: "运维概览"
description: "使用监督器在您控制的基础设施上运行项目、管理节点、自动化工作并恢复应用程序。"
locale: "zh"
canonicalId: "omnitron/overview"
canonicalSha256: "d2b15ba8ecd0988a"
---

# 使用 Omnitron 进行运维 {#operating-with-omnitron}

Omnitron 的监督器可在您控制的机器上管理项目、进程、发布版本和基础设施。其 CLI、Console 和智能体集成均使用同一控制平面。Titan 应用程序也可以直接在 Node.js 下运行。[运行时与监督器职责](../foundations/titan-vs-omnitron.md)

在常驻模式下，backend、owner 和 guardian 各司其职。[图解架构](./architecture.md)演示了一条命令如何流经这些组件，解释了 Console 的执行字段，并展示了节点如何组成私有集群。[所有权指南](../foundations/privacy.md)则阐述了数据边界。

[注册表允许公开读取](../getting-started/package-registry.md#access)。对于全局安装，请显式传入注册表地址。

```bash
npm install -g @omnitron-dev/omnitron --registry=https://registry.omnitron.dev/
omnitron --help
```

如果您已有正在运行的控制器，请从[只读状态检查](./cli.md#check-a-running-node)开始。在全新安装环境下，请先检查其配置，再运行 `omnitron up`。启动守护进程时也可以同时启动已配置的栈。

```bash
omnitron status
omnitron logs --grep error
omnitron webapp status
```

当 [Web 控制台](./console.md) 正在运行时，使用 `omnitron webapp open` 打开它。要持续查看新增的日志条目，请向日志命令添加 `--follow` 参数。

## 您将获得什么 {#what-you-get}

| 层级 | 职责 |
| ----- | -------------- |
| **CLI** | 统一的 `omnitron` 入口，用于管理应用程序、栈、部署、基础设施、诊断和 backend 更新。 |
| **Daemon** | 带持久化本地状态的类型化 Netron 控制平面。耦合模式直接持有应用程序；常驻模式则将其保存在独立的 owner 中。 |
| **Orchestrator** | 按应用执行的启动流水线：TS 编译 / 模块加载 / fork 进程 / 装配 DI / 启动生命周期 / 开发模式下监听文件 |
| **Process tree** | 您声明的每个 `IProcessEntry` 对应一个操作系统进程；每个进程包含 ≥ 1 个实例；支持带指数退避的自动重启 |
| **Services** | 受角色保护的守护进程 RPC，用于身份认证、部署、集群清单、密钥、基础设施和诊断。可用性取决于守护进程角色。 |
| **Agent Studio** | 将适配器连接到项目房间、分配工作并保留共享笔记。[团队协作](./studio.md#team-room) |
| **Flows** | 预览事件、审核图修订版本并检查其投递情况。[构建磁盘空间监控器](./flows.md#disk-space) |
| **Webapp** | React + Vite 单页控制台——使用同一套 RPC 接口；位于 `apps/omnitron/webapp/` |
| **Infrastructure** | 通过 Docker（开发）或裸金属钩子（生产）置备 Postgres / Redis / S3 兼容存储 / 自定义容器 |
| **MCP** | 内置 Model Context Protocol 接口——让智能体（IDE 助手、CI 机器人）读取状态并触发操作 |

## 何时使用 Omnitron {#when-you-reach-for-omnitron}

- **运行项目。** 注册仓库、选择其应用程序，并为每个环境声明一个栈。[项目与栈](./projects.md)
- **管理节点或集群。** 追踪生命周期命令经过 backend 和 owner 的过程，然后检查实际执行它的主机。[节点架构](./architecture.md)
- **委派或自动化工作。** 在 [Studio](./studio.md#team-room) 中为项目团队分配有边界的任务，或者将主机事件连接到经过显式审核的 [flow](./flows.md)。
- **排查故障。** [在 Console 中追踪健康告警](./console.md#read-a-warning)，并将应用程序与其最近一次观测结果进行对比。[运维诊断](./diagnostics.md)

## 心智模型 {#the-mental-model}

```mermaid
flowchart TB
  CLI["CLI"] -->|Unix socket| RPC
  Console["Console"] -->|Netron over HTTP / WebSocket| RPC
  Agent["Agent via MCP"] -->|MCP adapter and local RPC| RPC

  subgraph Instance["Omnitron instance (one per node)"]
    RPC["Backend: Netron RPC services"]
    State[("SQLite state and registries")]
    Guardian["Resident backend guardian"]
    Owner["Application owner"]
    RPC --> State
    Guardian -->|Supervise backend| RPC
    RPC -->|Lifecycle commands| Owner
  end

  Owner -->|Supervise| AppA["Application: API"]
  Owner -->|Supervise| AppB["Application: ingestion"]
  RPC -->|Provision declared resources| Infra
  subgraph Infra["Infrastructure (Docker / bare-metal)"]
    PG[("PostgreSQL")]
    Redis[("Redis")]
    S3[("S3-compatible storage")]
  end
  AppA -. Uses .-> PG
  AppA -. Uses .-> Redis
  AppB -. Uses .-> PG
  AppB -. Uses .-> S3
```

上图展示了**常驻模式**：当 guardian 替换 backend 时，owner 会保留应用程序。在默认的耦合模式下，backend 同样持有应用程序生命周期。从耦合模式切换到常驻模式需要一次初始应用重启；后续兼容的 backend 交接则可以保留这些进程。请参阅[backend 替换](./backend-handoff.md)。

普通的 CLI 调用是短生命周期的 RPC 客户端。follow 和 watch 类命令只要运维人员需要，就会持续保持其连接或轮询循环。

## 文件系统布局 {#filesystem-layout}

默认情况下，Omnitron 将其控制平面文件存储在 `~/.omnitron/` 中。`OMNITRON_HOME` 可用于选择另一个实例目录。以下是部分目录布局：

:::filetree{title="~/.omnitron/"}
- `daemon.sock` — 私有管理套接字
- `daemon.pid` — Backend 进程标识
- `data/`
  - `daemon-state.db` — 注册表、加密密钥库（`state_kv`）、执行意图和持久化状态
  - `application-logs.sqlite` — 应用程序日志投递日志（journal）
  - `backend-logs.sqlite` — Backend 日志投递日志（journal）
- `runtime/`
  - `releases/` — 已验证并安装的 backend 运行时
- `execution/` — 常驻 owner 和 guardian 控制文件
- `secrets.enc` — 旧版一次性密钥导入文件（首次加载时迁移到 `daemon-state.db` 并取消链接）
- `logs/`
  - `omnitron.log` — Backend 日志
  - `omnitron.error.log` — Backend 错误日志
- `projects/` — 项目和栈状态，包括应用程序日志归档
- `backups/` — 数据库转储和捕获的资源归档
:::

当前的状态存储为 SQLite；`state.json` 仅作为旧版安装的导入源。备份使用所选 `OMNITRON_HOME` 下的 `backups/`；没有单独的备份目录设置。项目构建产物、容器卷和原生服务定义各自拥有独立的存储位置。[可观测性指南](./observability.md#putting-it-together--what-the-daemon-stores)区分了查询存储、投递日志和日志归档。

## 默认端点 {#default-endpoints}

| 平面 | 端点 | 用途 |
| ----- | -------- | ------- |
| 管理平面 | `unix://~/.omnitron/daemon.sock`（权限 `0o600`，仅所有者可访问） | CLI ↔ 守护进程——`OmnitronDaemon` 服务以及其余内置服务 |
| TCP | 默认为 `tcp://127.0.0.1:9700` | 经认证的守护进程 RPC；配置绑定地址以支持远程访问 |
| 控制台 | 默认为 `http://localhost:9800` | 浏览器界面；发布端点和 backend 端点遵循所配置的网关 |

Unix 套接字是**信任边界**——仅所有者可访问的文件权限使本地 CLI 调用具备隐式认证能力。TCP 和 HTTP 则需要 JWT。

## 最小化的 `omnitron.config.ts` {#a-minimal-omnitronconfigts}

位于仓库根目录的单个配置文件：

```typescript
import { defineEcosystem } from '@omnitron-dev/omnitron';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineEcosystem({
  apps: [
    {
      name:        'api',
      bootstrap:   path.join(__dirname, 'apps/api/dist/bootstrap.js'),
      cwd:         path.join(__dirname, 'apps/api'),
      env:         { NODE_ENV: 'production' },
    },
    {
      name:        'worker',
      bootstrap:   path.join(__dirname, 'apps/worker/dist/bootstrap.js'),
      cwd:         path.join(__dirname, 'apps/worker'),
    },
  ],
  supervision: {
    strategy: 'one_for_one',
    maxRestarts: 5,
    window: 60_000,
    backoff: { type: 'exponential', initial: 1_000, max: 30_000, factor: 2 },
  },
});
```

每个应用的 `bootstrap.ts` 都会导出一个 `defineSystem(...)`，用于声明**进程**（每个 `IProcessEntry` 对应一个操作系统进程）。

## 应用如何启动 {#how-an-app-launches}

```mermaid
sequenceDiagram
  participant Op as Operator (CLI)
  participant D  as Daemon
  participant Orch as Orchestrator
  participant Boot as bootstrap.js
  participant Child as Child process

  Op->>D: start api
  D->>Orch: launch(app: 'api')
  Orch->>Orch: locate bootstrap.js
  Orch->>Boot: import('bootstrap.js')
  Boot-->>Orch: defineSystem({processes: [...]})
  loop per process
    Orch->>Child: fork(module-worker-process.js)
    Child->>Child: Application.create(module)
    Child->>Child: onInit → onStart
    Child-->>Orch: ready handshake
  end
  Orch-->>D: ProcessInfoDto
  D-->>Op: { status: 'online', pid: 1234, ... }
```

在 `defineSystem(...)` 中声明的每个 `IProcessEntry` 都会准确对应一个 fork 进程（当 `instances > 1` 时则对应一个进程池）。子进程**仅**导入该模块的文件——不会重新加载完整的 bootstrap——因此依赖保持进程隔离。

## 多项目 / 多栈 {#multi-project--multi-stack}

一个**项目**拥有一个或多个**栈**。每个栈为一个环境选择应用配置、基础设施和部署位置：

| 项目 | 栈 | 应用程序 |
| --- | --- | --- |
| `monorepo-A` | `dev` | `api`, `worker` |
| `monorepo-A` | `staging` | `api`, `worker`, `batch` |
| `monorepo-A` | `prod` | `api`, `worker`, `batch`, `scheduler` |
| `monorepo-B` | `prod` | `gateway`, `events` |

栈感知命令（`omnitron stack status <project> <stack>`）作用于对应的栈。不同环境可以共享同一个节点，也可以部署到不同节点；它们仍然是同一项目的不同配置。有关部署位置和生命周期命令，请参阅[项目与栈](./projects.md)。

## 内置可观测性 {#built-in-observability}

监督器会捕获进程状态和输出。其他信号取决于应用程序埋点和已配置的采集器：

| 信号 | 位置 |
| ------ | ----- |
| 应用程序输出与结构化日志 | 持久化捕获并按应用轮转的文件；请参阅[日志](./observability.md#logs) |
| 单进程指标 | 由守护进程聚合，通过 RPC + Prometheus 文本格式暴露 |
| 健康探针 | 应用程序提供的检查及声明的就绪探针 |
| 崩溃追踪 | 重启次数、最近一次错误、退避状态 |
| 分布式链路追踪 | 已配置的应用程序链路追踪与采集器 |

CLI 和 webapp 都通过守护进程读取这些数据——无需部署单独的指标代理。

## Webapp（Omnitron Console） {#webapp-omnitron-console}

控制台是一个基于 React + Vite + MUI 构建的单页应用，位于 `apps/omnitron/webapp/`，通过 `@omnitron-dev/prism/netron`（`createMultiBackendClient`）与守护进程通信。它为您提供：

- 带有单应用状态卡片的项目 + 栈视图
- 支持过滤的实时日志流
- 指标图表（CPU / RSS / 事件循环延迟 / RPC 延迟）
- 健康探针与重启历史
- 基础设施清单（Docker 容器）
- 跨远程守护进程的集群视图

（加密密钥库中的密钥通过 CLI 中的 `omnitron secret` 或本地 MCP 进行管理，而不是通过浏览器编辑器。）

已发布的软件包中包含 Console 静态资源。`omnitron webapp start` 会协调提供服务的网关；`omnitron webapp open` 会打开所配置的地址。`omnitron webapp build` 适用于源码检出目录。进行开发时，请在 `apps/omnitron/webapp/` 中运行 `pnpm dev`，以启动支持 HMR 的 Vite 开发服务器。

→ 完整 webapp 参考：[控制台](./console.md)。

## 兼容性 {#compatibility}

| 组件 | 要求 |
| --------- | ----------- |
| Node.js | 使用[兼容性参考](../reference/compatibility.md)中受支持的运行时；原生依赖已针对目标 Node 和操作系统完成验证 |
| 操作系统 | macOS、Linux。Windows 支持 CLI + 非监督器命令；守护进程假定存在 Unix 套接字 |
| Docker | 执行 `infra` 命令（置备 Postgres / Redis / 等）时需要 |
| Bun / Deno | 应用可以单独在 Bun/Deno 上运行，但守护进程需要 Node |

## 下一步 {#where-to-go-next}

- **架构深入解析：** [架构](./architecture.md) — 每个组件、每个平面、每条数据流。
- **CLI 参考：** [CLI](./cli.md) — 每个命令、每个标志。
- **守护进程内部机制：** [守护进程](./daemon.md) — PID、状态存储、调度器、生命周期。
- **编排器：** [编排器](./orchestrator.md) — 引导启动、文件监听器、依赖解析器。
- **RPC 服务：** [服务参考](./services-reference.md) — 所有内置服务及其方法。
- **Console UI：** [控制台](./console.md)。
