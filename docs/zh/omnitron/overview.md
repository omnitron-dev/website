---
sidebar_position: 1
id: "zh/omnitron/overview"
slug: "/zh/docs/omnitron/overview"
title: "运维概览"
description: "使用监控管理器在您控制的基础设施上运行项目、管理节点、自动化任务并恢复应用。"
locale: "zh"
canonicalId: "omnitron/overview"
canonicalSha256: "23fc54915ed00f6c"
---

# 使用 Omnitron 进行运维 {#operating-with-omnitron}

Omnitron 的监控管理器在您控制的机器上管理项目、进程、发布版本和基础设施。其 CLI、Console 和智能体（agent）集成共用同一控制平面。Titan 应用也可以直接在 Node.js 下运行。[运行时与监控管理器职责划分](../foundations/titan-vs-omnitron.md)

在常驻（resident）模式下，backend、owner 和 guardian 各司其职。[图解架构](./architecture.md)追踪了一条命令在它们之间的流转过程，解释了 Console 中的执行字段，并展示了节点如何组成私有集群。[所有权指南](../foundations/privacy.md)说明了数据边界。

[包仓库允许公开读取](../getting-started/package-registry.md#access)。如需全局安装，请显式传入仓库地址。

```bash
npm install -g @omnitron-dev/omnitron --registry=https://registry.omnitron.dev/
omnitron --help
```

如果您已有正在运行的控制器，请先从[只读状态检查](./cli.md#check-a-running-node)开始。对于全新安装，请在运行 `omnitron up` 前检查其配置。启动守护进程（daemon）时也可能会一并拉起已配置的栈（stack）。

```bash
omnitron status
omnitron logs --grep error
omnitron webapp status
```

当 [Web 控制台](./console.md)正在运行时，可使用 `omnitron webapp open` 打开它。如需实时追踪新日志条目，请在 logs 命令中添加 `--follow` 参数。

## 核心能力 {#what-you-get}

| 层级 | 职责 |
| ----- | -------------- |
| **CLI** | 统一的 `omnitron` 入口点，用于管理应用、栈、部署、基础设施、诊断以及后端更新。 |
| **守护进程（Daemon）** | 强类型的 Netron 控制平面，具备持久化本地状态。耦合（coupled）模式直接持有应用；常驻（resident）模式则将其保留在独立的 owner 中。 |
| **编排器（Orchestrator）** | 单应用启动流水线：TS 编译 / 模块加载 / fork 进程 / 注入 DI / 启动生命周期 / 开发模式下监听文件变更 |
| **进程树** | 您声明的每个 `IProcessEntry` 对应一个操作系统进程；每个进程至少包含 1 个实例；支持指数退避自动重启 |
| **服务（Services）** | 受角色保护的守护进程 RPC，涵盖身份认证、部署、集群清单、密钥、基础设施和诊断。可用性取决于守护进程角色。 |
| **Agent Studio** | 将适配器连接到项目协作室、分配任务并保留共享笔记。[与团队协作](./studio.md#team-room) |
| **Flows** | 预览事件、审核图谱修订版本并检查其投递情况。[构建磁盘空间监控器](./flows.md#disk-space) |
| **Webapp** | 基于 React + Vite 的单页控制台——共用同一套 RPC 接口；源码位于 `apps/omnitron/webapp/` |
| **基础设施（Infrastructure）** | 通过 Docker（开发环境）或裸机钩子（生产环境）置备 Postgres / Redis / S3 兼容存储 / 自定义容器 |
| **MCP** | 内置 Model Context Protocol 接口——让智能体（IDE 助手、CI 机器人）读取状态并触发操作 |

## 适用场景 {#when-you-reach-for-omnitron}

- **运行项目。** 注册代码仓库、选择其中的应用，并为每个环境声明一个栈。[项目与栈](./projects.md)
- **管理节点或集群。** 追踪生命周期命令经过 backend 与 owner 的流转过程，然后检查实际执行该命令的主机。[节点架构](./architecture.md)
- **委派或自动化工作。** 在 [Studio](./studio.md#team-room) 中为项目团队分配边界清晰的任务，或将主机事件连接到经过显式审核的 [flow](./flows.md)。
- **排查故障。** [在 Console 中追踪健康告警](./console.md#read-a-warning)，并将应用状态与其最近的观测记录进行对比。[运维诊断](./diagnostics.md)

## 核心心智模型 {#the-mental-model}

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

上图展示了**常驻模式（resident mode）**：在 guardian 替换 backend 的过程中，owner 会持续保留应用。在默认的耦合模式（coupled mode）下，backend 同时负责管理应用生命周期。从耦合模式切换至常驻模式需要重启一次应用；此后兼容的 backend 交接即可保留这些运行中的进程。参见[后端替换](./backend-handoff.md)。

常规 CLI 调用是短生命周期的 RPC 客户端。而 follow 和 watch 类命令会在运维人员需要期间持续保持连接或轮询循环。

## 文件系统布局 {#filesystem-layout}

默认情况下，Omnitron 将其控制平面文件存储在 `~/.omnitron/` 中。
可通过 `OMNITRON_HOME` 指定其他实例目录。以下是部分目录结构示例：

:::filetree{title="~/.omnitron/"}
- `daemon.sock` — 私有管理套接字
- `daemon.pid` — 后端进程标识
- `data/`
  - `daemon-state.db` — 注册表、执行意图和持久化状态
  - `application-logs.sqlite` — 应用日志投递日志（journal）
  - `backend-logs.sqlite` — 后端日志投递日志（journal）
- `runtime/`
  - `releases/` — 经验证并已安装的后端运行时
- `execution/` — 常驻模式下的 owner 和 guardian 控制文件
- `secrets.enc` — 加密的文件提供程序密钥
- `logs/`
  - `omnitron.log` — 后端日志
  - `omnitron.error.log` — 后端错误日志
- `projects/` — 项目和栈状态，包括应用日志归档
- `backups/` — 数据库转储和捕获的资源归档
:::

当前状态存储采用 SQLite；`state.json` 仅作为旧版安装的导入源。备份文件统一存放在所选 `OMNITRON_HOME` 下的 `backups/` 目录中；没有单独的备份目录配置项。项目构建产物、容器卷和原生服务定义各自拥有独立位置。[可观测性指南](./observability.md#putting-it-together--what-the-daemon-stores)区分了查询存储、投递日志与日志归档。

## 默认端点 {#default-endpoints}

| 平面 | 端点 | 用途 |
| ----- | -------- | ------- |
| 管理面 | `unix://~/.omnitron/daemon.sock`（权限 `0o600`，仅所有者可访问） | CLI ↔ daemon — `OmnitronDaemon` 服务及其他内置服务 |
| TCP | 默认 `tcp://127.0.0.1:9700` | 经认证的守护进程 RPC；配置绑定地址以启用远程访问 |
| Console | 默认 `http://localhost:9800` | 浏览器界面；发布地址和后端端点遵循所配置的网关设置 |

Unix 套接字是**信任边界**——仅所有者可读写的文件权限使本地 CLI 调用具备隐式认证能力。TCP 和 HTTP 访问则需要 JWT。

## 最小化 `omnitron.config.ts` 配置 {#a-minimal-omnitronconfigts}

位于仓库根目录的唯一配置文件：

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

每个应用的 `bootstrap.ts` 会导出一个 `defineSystem(...)`，用于声明**进程**（每个 `IProcessEntry` 对应一个操作系统进程）。

## 应用启动流程 {#how-an-app-launches}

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

在 `defineSystem(...)` 中声明的每个 `IProcessEntry` 都会成为一个独立的 fork 子进程（当 `instances > 1` 时则构成进程池）。子进程**仅**导入该模块的文件——不会重新加载完整的引导程序——从而使依赖保持进程级隔离。

## 多项目 / 多栈 {#multi-project--multi-stack}

一个**项目（project）**拥有一个或多个**栈（stack）**。每个栈为特定环境选择应用配置、基础设施及部署位置：

| 项目 | 栈 | 应用 |
| --- | --- | --- |
| `monorepo-A` | `dev` | `api`、`worker` |
| `monorepo-A` | `staging` | `api`、`worker`、`batch` |
| `monorepo-A` | `prod` | `api`、`worker`、`batch`、`scheduler` |
| `monorepo-B` | `prod` | `gateway`、`events` |

支持栈感知的命令（`omnitron stack status <project> <stack>`）会针对指定栈执行操作。不同环境可以共享同一个节点，也可以指向不同节点；它们始终属于同一项目的不同配置。有关部署位置和生命周期命令，请参阅[项目与栈](./projects.md)。

## 内置可观测性 {#built-in-observability}

监控管理器会捕获进程状态与输出。其余信号取决于应用埋点以及所配置的采集器：

| 信号 | 来源与去向 |
| ------ | ----- |
| 应用输出与结构化日志 | 持久化采集并按应用轮转存储文件；参见[日志](./observability.md#logs) |
| 单进程指标 | 由守护进程聚合，通过 RPC 和 Prometheus 文本格式暴露 |
| 健康探针 | 应用提供的检查以及声明的就绪探针 |
| 崩溃追踪 | 重启次数、最近一次错误、退避状态 |
| 分布式链路追踪 | 已配置的应用链路追踪与采集器 |

CLI 和 Webapp 均通过守护进程读取这些数据——无需额外部署独立的指标采集代理。

## Webapp（Omnitron Console） {#webapp-omnitron-console}

该控制台是一个基于 React + Vite + MUI 的单页应用（SPA），位于 `apps/omnitron/webapp/`，通过 `@omnitron-dev/netron-react` 集成和浏览器客户端与守护进程通信。它为您提供：

- 按项目 + 栈划分的视图，附带单应用状态卡片
- 支持过滤的实时日志流
- 指标图表（CPU / RSS / 事件循环延迟 / RPC 延迟）
- 健康探针与重启历史
- 基础设施清单（Docker 容器）
- 密钥编辑器（对接守护进程的加密存储）
- 跨远程守护进程的集群视图

已发布的软件包中包含 Console 静态资源。`omnitron webapp start` 用于协调并启动服务网关；`omnitron webapp open` 用于打开已配置的访问地址；`omnitron webapp build` 适用于源码检出环境。开发期间，可在 `apps/omnitron/webapp/` 中运行 `pnpm dev` 启动支持 HMR 的 Vite 开发服务器。

→ 完整 Webapp 参考：[Console](./console.md)。

## 兼容性 {#compatibility}

| 组件 | 要求 |
| --------- | ----------- |
| Node.js | 使用[兼容性参考](../reference/compatibility.md)中受支持的运行时；原生依赖已针对目标 Node 版本和操作系统完成验证 |
| 操作系统 | macOS、Linux。Windows 可用于 CLI 及非监控管理器命令；守护进程依赖 Unix 套接字 |
| Docker | 执行 `infra` 命令（置备 Postgres / Redis 等）时必需 |
| Bun / Deno | 各应用可单独运行在 Bun/Deno 上，但守护进程需要 Node |

## 下一步阅读 {#where-to-go-next}

- **架构深度解析：** [架构](./architecture.md) — 涵盖每个组件、每个平面与每条数据流。
- **CLI 参考：** [CLI](./cli.md) — 涵盖每个命令与每个参数标志。
- **守护进程内部原理：** [守护进程](./daemon.md) — 涵盖 PID、状态存储、调度器与生命周期。
- **编排器：** [编排器](./orchestrator.md) — 涵盖引导加载、文件监听与依赖解析。
- **RPC 服务：** [服务参考](./services-reference.md) — 涵盖所有内置服务及其方法。
- **Console 界面：** [Console](./console.md)。
