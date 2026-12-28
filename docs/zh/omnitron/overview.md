---
sidebar_position: 1
id: "zh/omnitron/overview"
slug: "/zh/docs/omnitron/overview"
title: "运维概览"
description: "使用监管器在您可控的基础设施上运行项目、管理节点、自动化任务并恢复应用。"
locale: "zh"
canonicalId: "omnitron/overview"
canonicalSha256: "d710821fb1806973"
---

# 使用 Omnitron 进行运维 {#operating-with-omnitron}

Omnitron 的监管器在您可控的机器上管理项目、进程、发布版本与基础设施。其 CLI、Console 与智能体集成均使用同一控制平面。Titan 应用也可以直接在 Node.js 下运行。[运行时与监管器职责](../foundations/titan-vs-omnitron.md)

在常驻模式（resident mode）下，后端、所有者（owner）与守护进程（guardian）各司其职。[图解架构](./architecture.md)追踪了一条命令在它们之间的流转过程，解释了 Console 的执行字段，并展示了节点如何组成私有节点群（fleet）。[所有权指南](../foundations/privacy.md)说明了数据边界。

[软件包仓库允许公开读取](../getting-started/package-registry.md#access)。如需全局安装，请显式传入仓库地址。

```bash
npm install -g @omnitron-dev/omnitron --registry=https://registry.omnitron.dev/
omnitron --help
```

如果您已有正在运行的控制器，建议先从[只读状态检查](./cli.md#check-a-running-node)开始。对于全新安装，请在运行 `omnitron up` 之前检查其配置。启动守护进程时也可以同时启动已配置的栈（stack）。

```bash
omnitron status
omnitron logs --grep error
omnitron webapp status
```

当 [Web 控制台](./console.md)运行时，可使用 `omnitron webapp open` 打开它。如需持续追踪新日志条目，请在 logs 命令中添加 `--follow`。

## 核心能力 {#what-you-get}

| 层级 | 职责 |
| ----- | -------------- |
| **CLI** | 统一的 `omnitron` 入口命令，用于管理应用、栈、部署、基础设施、诊断以及后端更新。 |
| **Daemon** | 基于 Netron 的强类型控制平面，具备持久化本地状态。耦合模式（coupled mode）直接拥有应用；常驻模式（resident mode）则将其交由独立的所有者托管。 |
| **Orchestrator** | 按应用执行的启动流水线：TS 编译 / 模块加载 / 派生进程 / 装配 DI / 启动生命周期 / 开发模式下监听文件变更 |
| **Process tree** | 每个声明的 `IProcessEntry` 对应一个操作系统进程；每个进程支持 ≥ 1 个实例；基于指数退避的自动重启 |
| **Services** | 受角色保护的守护进程 RPC，涵盖认证、部署、节点群清单、密钥、基础设施与诊断。具体可用性取决于守护进程角色。 |
| **Agent Studio** | 将适配器接入项目房间，分配工作并保留共享笔记。[与团队协作](./studio.md#team-room) |
| **Flows** | 预览事件、审阅编排图修订版本并检查其投递情况。[构建磁盘空间监控](./flows.md#disk-space) |
| **Webapp** | 基于 React + Vite 的单页控制台——共享同一套 RPC 接口；源码位于 `apps/omnitron/webapp/` |
| **Infrastructure** | 通过 Docker（开发环境）或裸金属钩子（生产环境）置备 Postgres / Redis / 兼容 S3 的存储 / 自定义容器 |
| **MCP** | 内置 Model Context Protocol 接口——允许智能体（IDE 助手、CI 机器人）读取状态并触发操作 |

## 何时使用 Omnitron {#when-you-reach-for-omnitron}

- **运行项目。** 注册代码仓库、选择其中的应用，并为每个环境声明一个栈。[项目与栈](./projects.md)
- **管理单节点或节点群。** 追踪生命周期命令经过后端与所有者的完整路径，然后检查实际执行该命令的主机。[节点架构](./architecture.md)
- **委派或自动化工作。** 在 [Studio](./studio.md#team-room) 中为项目团队分配边界明确的任务，或将主机事件连接至经过显式审阅的 [flow](./flows.md)。
- **排查故障。** [在 Console 中追踪健康告警](./console.md#read-a-warning)，并将应用与最近的观测记录进行对比。[运维诊断](./diagnostics.md)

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

上图展示了**常驻模式（resident mode）**：在 guardian 替换后端期间，所有者（owner）会继续保留应用运行。在默认的耦合模式（coupled mode）下，后端同时也负责管理应用生命周期。从耦合模式迁移至常驻模式需要先重启一次应用；之后的兼容后端交接（handoff）即可保留这些进程。请参阅[后端替换](./backend-handoff.md)。

常规 CLI 调用属于短生命周期的 RPC 客户端。而诸如 follow 和 watch 之类的命令则会根据运维人员的需要持续保持连接或轮询循环。

## 文件系统布局 {#filesystem-layout}

默认情况下，Omnitron 将控制平面文件存储在 `~/.omnitron/` 中。可通过 `OMNITRON_HOME` 指定其他实例目录。以下为部分核心目录与文件布局：

:::filetree{title="~/.omnitron/"}
- `daemon.sock` — 私有管理套接字
- `daemon.pid` — 后端进程标识
- `data/`
  - `daemon-state.db` — 注册表、加密密钥库（`state_kv`）、执行意图与持久化状态
  - `application-logs.sqlite` — 应用日志投递流水账
  - `backend-logs.sqlite` — 后端日志投递流水账
- `runtime/`
  - `releases/` — 经验证并安装的后端运行时
- `execution/` — 常驻所有者与 guardian 控制文件
- `secrets.enc` — 旧版一次性密钥导入文件（首次加载时迁移至 `daemon-state.db` 并解除链接）
- `logs/`
  - `omnitron.log` — 后端日志
  - `omnitron.error.log` — 后端错误日志
- `projects/` — 项目与栈状态，包括应用日志归档
- `backups/` — 数据库转储与捕获的资源归档
:::

当前的状态存储使用 SQLite；`state.json` 仅作为旧版安装的导入源。备份文件存放在当前所选 `OMNITRON_HOME` 下的 `backups/` 目录中；没有单独的备份目录配置项。项目构建产物、容器卷和原生服务定义各自位于独立路径。[可观测性指南](./observability.md#putting-it-together--what-the-daemon-stores)区分了查询存储、投递流水账与日志归档。

## 默认端点 {#default-endpoints}

| 平面 | 端点 | 用途 |
| ----- | -------- | ------- |
| Management | `unix://~/.omnitron/daemon.sock`（权限模式 `0o600`，仅所有者可访问） | CLI ↔ 守护进程 — `OmnitronDaemon` 服务以及其余内置服务 |
| TCP | 默认 `tcp://127.0.0.1:9700` | 经认证的守护进程 RPC；如需远程访问，请配置绑定地址 |
| Console | 默认 `http://localhost:9800` | 浏览器界面；发布端点与后端端点遵循所配置的网关 |

Unix 套接字构成了**信任边界**——仅限所有者的文件权限使本地 CLI 调用具备隐式认证能力。TCP 与 HTTP 则需要 JWT。

## 最小化 `omnitron.config.ts` 配置 {#a-minimal-omnitronconfigts}

位于仓库根目录的单一配置文件：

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
  D-->>Op: { status: 'running', pid: 1234, ... }
```

在 `defineSystem(...)` 中声明的每个 `IProcessEntry` 都会精准对应一个派生进程（当 `instances > 1` 时为一个进程池）。子进程**仅**导入该模块文件——不会重新加载整个引导文件——从而使依赖保持进程级隔离。

## 多项目 / 多栈 {#multi-project--multi-stack}

一个**项目**拥有一个或多个**栈**。每个栈为特定环境选择应用配置、基础设施以及部署位置：

| 项目 | 栈 | 应用 |
| --- | --- | --- |
| `monorepo-A` | `dev` | `api`, `worker` |
| `monorepo-A` | `staging` | `api`, `worker`, `batch` |
| `monorepo-A` | `prod` | `api`, `worker`, `batch`, `scheduler` |
| `monorepo-B` | `prod` | `gateway`, `events` |

栈感知命令（`omnitron stack status <project> <stack>`）会在对应的栈上执行操作。不同环境可以共享同一个节点，也可以指向不同节点；它们依然隶属于同一项目的配置。有关放置策略与生命周期命令，请参阅[项目与栈](./projects.md)。

## 内置可观测性 {#built-in-observability}

监管器会捕获进程状态与输出。其余信号则取决于应用自身的埋点以及所配置的采集器：

| 信号 | 存储与暴露位置 |
| ------ | ----- |
| 应用输出与结构化日志 | 持久化捕获并按应用轮转的文件；请参阅[日志](./observability.md#logs) |
| 单进程指标 | 由守护进程聚合，并通过 RPC 与 Prometheus 文本格式暴露 |
| 健康探针 | 应用提供的检查项以及声明的就绪探针 |
| 崩溃追踪 | 重启次数、最近一次错误、退避状态 |
| 分布式链路追踪 | 已配置的应用链路追踪与采集器 |

CLI 与 Web 应用均通过守护进程读取这些数据——无需单独部署指标代理。

## Web 应用（Omnitron Console） {#webapp-omnitron-console}

该控制台是一个基于 React + Vite + MUI 的单页应用，位于 `apps/omnitron/webapp/`，并通过 `@omnitron-dev/netron-react` 集成与浏览器客户端同守护进程通信。它为您提供以下能力：

- 按项目与栈展示的视图，附带单应用状态卡片
- 支持过滤的实时日志流
- 指标图表（CPU / RSS / 事件循环延迟 / RPC 延迟）
- 健康探针与重启历史记录
- 基础设施清单（Docker 容器）
- 密钥编辑器（直接对接守护进程的加密存储）
- 跨远程守护进程的节点群视图

已发布的软件包中包含 Console 静态资源。`omnitron webapp start` 用于调谐对外提供服务的网关；`omnitron webapp open` 用于打开已配置的地址。`omnitron webapp build` 适用于源码检出目录。进行开发时，可在 `apps/omnitron/webapp/` 中运行 `pnpm dev` 以启动支持 HMR 的 Vite 开发服务器。

→ 完整 Web 应用参考：[控制台](./console.md)。

## 兼容性 {#compatibility}

| 组件 | 要求 |
| --------- | ----------- |
| Node.js | 请使用[兼容性参考](../reference/compatibility.md)中受支持的运行时版本；原生依赖已针对目标 Node 与操作系统完成验证 |
| 操作系统 | macOS、Linux。Windows 可运行 CLI 与非监管器命令；守护进程依赖 Unix 套接字 |
| Docker | 执行 `infra` 命令（置备 Postgres / Redis 等）时必需 |
| Bun / Deno | 单个应用可在 Bun/Deno 上运行，但守护进程本身依赖 Node |

## 延伸阅读 {#where-to-go-next}

- **架构深入剖析：** [架构](./architecture.md) — 涵盖所有组件、所有平面以及所有数据流。
- **CLI 参考：** [CLI](./cli.md) — 涵盖所有命令与所有参数标志。
- **守护进程内部机制：** [守护进程](./daemon.md) — PID、状态存储、调度器、生命周期。
- **编排器：** [编排器](./orchestrator.md) — 引导流程、文件监听器、依赖解析器。
- **RPC 服务：** [服务参考](./services-reference.md) — 所有内置服务及其方法。
- **控制台界面：** [控制台](./console.md)。
