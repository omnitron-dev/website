---
sidebar_position: 4
id: "zh/foundations/titan-vs-omnitron"
slug: "/zh/docs/foundations/titan-vs-omnitron"
title: "Titan 与 Omnitron 对比"
description: "Titan 可独立运行。Omnitron 是构建在其之上的可选上层平台。"
locale: "zh"
canonicalId: "foundations/titan-vs-omnitron"
canonicalSha256: "d88e485425a78122"
---

# Titan 与 Omnitron 对比 {#titan-vs-omnitron}

这是**两个不同的层级**。大多数项目只使用 **Titan**——它本身就是一个完整的后端框架。**Omnitron 是可选的**——它是一个上层平台，用于同时监管、部署和运维多个 Titan 应用。

本页清晰地划清了两者之间的界线，帮助你了解应该安装哪些组件、跳过哪些组件。

## 概览 {#at-a-glance}

```mermaid
flowchart TB
  subgraph Titan["Titan — backend framework (always)"]
    direction LR
    App["Application.create(module)"]
    DI[Nexus DI container]
    Net[Netron RPC<br/>HTTP / WS / TCP / Unix]
    Lif[Lifecycle hooks]
    Mods[Modules: auth, cache, db, ...]
  end

  subgraph Omnitron["Omnitron — supervisor + control plane (opt-in)"]
    direction LR
    Daemon[Long-running daemon]
    CLI[75+ CLI commands]
    Console[Web console]
    Infra[Declarative infra provisioning]
    Cluster[Cluster + fleet]
    MCP[MCP server for AI agents]
  end

  Titan -. you can use this alone .-> Run1[node dist/index.js]
  Titan --> Omnitron
  Omnitron --> Run2[omnitron up — supervises N Titan apps]

  classDef titan fill:#e8f5e9,stroke:#43a047,color:#1b5e20
  classDef omni fill:#f3e5f5,stroke:#8e24aa,color:#4a148c
  class Titan titan
  class Omnitron omni
```

**Titan = 运行时。** 构建后端、暴露 RPC 并运行它。

**Omnitron = 运维平台。** 监管多个后端，提供运维 UI / CLI / 智能体接口。

## 仅使用 Titan（不含 Omnitron） {#titan-alone-no-omnitron}

`@omnitron-dev/titan` 是**一个自包含的后端框架**。仅凭 Titan 加上你所需的模块，就能构建完整的生产级服务。无需守护进程、无需额外运行时、无需运维平台开销——只是一个普通的 Node 进程。

```typescript
// my-app/src/main.ts — that's the whole entrypoint
import { Application, Module, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
import { TitanDatabaseModule } from '@omnitron-dev/titan-database';
import { TitanAuthModule }     from '@omnitron-dev/titan-auth';

@Service('users@1.0.0')
class UsersService {
  @Public()
  async findById(id: string) { /* ... */ }
}

@Module({
  imports: [
    TitanDatabaseModule.forRoot({
      connection: { dialect: 'postgres', connection: env.DATABASE_URL },
    }),
    TitanAuthModule.forRoot({ jwtSecret: env.JWT_SECRET }),
  ],
  providers: [UsersService],
})
class AppModule {}

const app = await Application.create(AppModule);
app.netron!.registerTransport('http', () => new HttpTransport());
app.netron!.registerTransportServer('http', {
  name: 'api',
  options: { host: '0.0.0.0', port: 3000 },
});

await app.start();
// Application.create() installs graceful SIGTERM/SIGINT shutdown handlers automatically
// (pass `processHandlers: false` only when a host manages signals itself).
```

运行方式：

```bash
node dist/main.js
```

你将获得**完整能力**：

| 功能特性 | 来源 |
| -------- | ---- |
| 装饰器依赖注入（DI） | Titan 核心 |
| 支持全部 4 种传输协议（HTTP/WS/TCP/Unix）的**服务端 Netron RPC** | Titan 核心（子路径导出：`titan/netron`、`titan/netron/transport/{http,websocket,tcp,unix}`） |
| 服务端鉴权中间件（JWT、RLS 上下文、限流） | Titan 核心（`titan/netron/auth`、`titan/netron/transport/http/middleware`） |
| 多后端服务端路由 | Titan 核心（`titan/netron/multi-backend`） |
| 模块系统 | Titan 核心 |
| 生命周期钩子（`onInit` / `onStart` / `onStop` / `onDestroy`） | Titan 核心 |
| 优雅停机 | Titan 核心 |
| 数据校验 | Titan 核心 + zod |
| 跨网络类型化错误 | Titan 核心 |
| 结构化日志 | `LoggerModule`（内置） |
| 基于 Schema 校验的配置 | `ConfigModule`（内置） |
| JWT 鉴权 + JWKS | `titan-auth` |
| 数据库 + RLS + 迁移 | `titan-database` |
| 多级缓存 | `titan-cache` |
| 定时任务 / 间隔任务 / 超时控制 | `titan-scheduler` |
| 面向 k8s 的健康探针 | `titan-health` |
| 分布式锁 | `titan-lock` |
| 限流 | `titan-ratelimit` |
| 工作进程池 / 进程管理 | `titan-pm` |
| 指标注册表、历史记录及可选文本导出 | `titan-metrics` |
| 通知渠道与扩展契约 | `titan-notifications` |
| 服务发现 | `titan-discovery` |
| 进程内事件总线 | `titan-events` |
| 托管 Redis 客户端 | `titan-redis` |
| 本地及 S3 对象存储 | `titan-storage` |
| SMTP 邮件发送器与 SQL 发件箱 | `titan-mailer` |
| 文档服务与 MCP 适配器 | `titan-lumen` |
| 基于 WAL 的遥测中继 | `titan-telemetry-relay` |
| 跨标签页浏览器鉴权 | `netron-browser` + `AuthenticationClient` |
| 用于 RPC 的 React Hooks | `netron-react` |
| UI 设计系统 | `prism` |

**这就是一套完整的技术栈。** 你可以将它运行在任何进程管理器之下：PM2、systemd、Docker、Kubernetes、Fly、Railway、Render——Titan 本质上只是一个 Node 进程。

## Omnitron 带来了什么 {#what-omnitron-adds}

`@omnitron-dev/omnitron` 是**一个可选的上层平台**，它**在内部使用 Titan**（其本身就是一个 Titan 应用）并用于**监管其他 Titan 应用**。

在 Titan 已有能力的基础上，**额外增加**了以下功能：

| 能力 | 作用 |
| ---- | ---- |
| **进程监管** | 在常驻模式下，由 owner 管理应用，guardian 监管后端进程。[角色边界](../omnitron/architecture.md#component-map) |
| **多应用生命周期** | `omnitron up` 按声明式顺序（`dependsOn`）启动一组 Titan 应用 |
| **75+ 个 CLI 子命令** | 针对任意应用执行 `omnitron start/stop/restart/reload/logs/metrics/inspect/exec/scale/...` |
| **Web 控制台（Omnitron Console）** | React + Vite + Prism UI：仪表盘、日志、指标、链路追踪、集群视图、Agent Studio、工作流、部署、备份——访问地址 `http://localhost:9800` |
| **20+ 个管理 RPC 服务** | `OmnitronDaemon`、`OmnitronAuth`、`OmnitronDeploy`、`OmnitronFleet`、`OmnitronSecrets`、`OmnitronBackups`、`OmnitronPipelines`、`OmnitronKubernetes`、`OmnitronLogs`、`OmnitronTraces`、`OmnitronHealth`、`OmnitronAlerts`、`OmnitronNodes` 等 |
| **声明式基础设施** | 每个应用通过 `omnitronConfig` 声明 Postgres/Redis/S3/自定义守护进程；协调器在开发环境中通过 Docker、在生产环境中通过裸金属钩子完成置备 |
| **项目 + 栈模型** | 多个项目 × 多个环境（dev/staging/prod）并行监管 |
| **集群模式** | 支持多节点，内置基于 PostgreSQL 租约的选主机制（`leaseTtlMs` 15 秒、`heartbeatInterval` 2 秒）及状态复制 |
| **节点集群（Fleet）** | 远程守护进程清单及跨节点操作 |
| **开发环境热重载** | 文件监听器在保存时自动重新构建并重启应用 |
| **单应用日志聚合** | 日志轮转、保留策略与结构化查询——`omnitron logs api -f -g error -l warn` |
| **持久化状态** | 所选发布版本与管理停机状态在守护进程重启后依然保留。[栈管理](../omnitron/cli.md#stack-management) |
| **加密密钥存储** | `omnitron secret set/get/list/delete`，支持静态加密 |
| **备份服务** | 为托管数据库提供 `omnitron backup create/restore` |
| **部署工作流** | 为已注册的栈[预览并验证发布](../deployment/index.md#preview-the-change) |
| **CI/CD 流水线** | 一等公民级别的流水线定义与执行能力 |
| **Kubernetes 集成** | 通过同一 CLI 执行 `omnitron k8s pods/deploy scale` |
| **节点清单 + 健康监控** | 基于 SSH 的健康检查与 90 天可用性柱状图 |
| **面向 AI 智能体的 MCP 服务器** | `omnitron kb mcp` 向智能体暴露 62 个类型化工具（51 个守护进程工具 + 11 个知识库工具） |
| **知识库** | 代码库的全文 + 语义混合搜索 |
| **API 网关** | 可选的 OpenResty 网关，支持 Lua 维护模式 |
| **Tor 隐藏服务** | 可选通过 `.onion` 暴露运维管理界面 |

它并非“带附加功能的 Titan”——而是一个独立的平台，只是恰好*使用* Titan 作为其运行时底座。

## 何时需要 Omnitron {#when-you-need-omnitron}

当满足以下**任意**条件时，建议选用 Omnitron：

- 需要一起启动、停止和检查 **2 个及以上 Titan 应用**。
- **多环境部署**——在没有容器编排的同一主机上运行 dev / staging / prod 栈。
- **多节点集群**——从统一的运维界面跨机器协调应用。
- **Web 控制台**——你需要用于运维的图形界面，而不仅仅是 CLI。
- **声明式基础设施**——只需配置 `omnitronConfig: { database: true, redis: true, s3: true }`，无需手动置备环境。
- **AI 智能体集成**——通过 `omnitron kb mcp` 让智能体驱动平台。
- **运维级 RBAC**——在应用的用户鉴权之上提供三种角色（viewer / operator / admin）。

## 何时不需要 Omnitron {#when-you-dont}

在以下场景中，使用 Omnitron 属于**过度设计**：

- 在单台机器上运行的**单个 Titan 应用**——直接执行 `node dist/main.js` 即可。
- **已经容器化**——如果使用 Docker Compose / Kubernetes / Fly 作为监管层，Omnitron 的进程监管会与之重叠。直接在容器中运行 Titan 应用即可。
- **边缘计算 / Serverless**——如 Cloudflare Workers、Deno Deploy、AWS Lambda。Omnitron 守护进程依赖 Node 与 Unix 套接字，不适用于此类运行时。
- **单一职责微服务**——一个团队、一个服务、一次部署。引入平台框架的开销得不偿失。
- **小型项目（≤ 2 个应用、单个团队）**——采用 Titan 搭配你熟悉的进程管理器会更简单。

## 迁移路径 {#migration-paths}

### 从仅使用 Titan 开始 {#start-with-titan-alone}

```bash
pnpm add @omnitron-dev/titan
# ... add modules as needed
node dist/main.js
```

### 后续引入 Omnitron {#add-omnitron-later}

同一个 Titan 应用**无需修改即可**在 Omnitron 下运行。只需添加生态配置文件：

```typescript
// omnitron.config.ts (new file at repo root)
import { defineEcosystem } from '@omnitron-dev/omnitron';

export default defineEcosystem({
  apps: [
    { name: 'api', bootstrap: './apps/api/dist/bootstrap.js' },
  ],
});
```

将 `main.ts` 转换为 `bootstrap.ts`：

```typescript
// apps/api/src/bootstrap.ts — was main.ts
import { defineSystem } from '@omnitron-dev/omnitron';

export default defineSystem({
  name:    'api',
  version: '1.0.0',
  processes: [
    {
      name:   'http',
      module: './app.module.js',
      transports: { http: { port: 3000 } },
    },
  ],
});
```

运行：

```bash
omnitron up                      # starts daemon + api
```

Titan 应用的源码——`@Service`、`@Module`、`@Public`、业务逻辑以及各个模块——**无需任何改动**。原有的 Netron 端点照常工作，客户端也无需修改即可继续运行。

### 后续移除 Omnitron {#drop-omnitron-later}

反向迁移同样简单：将 `omnitron up` 替换为 `node dist/main.js`（恢复原本 `main.ts` 风格的启动方式）或交由容器编排器启动即可。Titan 会继续照常运行。

## 成本对比 {#cost-comparison}

| 考量维度 | 仅 Titan | Titan + Omnitron |
| -------- | -------- | ---------------- |
| 运行时体积 | 每个应用常驻约 5–15 MB | 额外增加守护进程约 50 MB |
| 启动时间 | 数秒（取决于所加载模块） | 额外增加守护进程约 1–2 秒 |
| 运维学习曲线 | 只需阅读 Titan 文档 | 需阅读 Titan + Omnitron CLI 文档 |
| 运维界面 | 进程管理器 + 数据库/Redis 托管服务 | 守护进程 + 运维 UI |
| 开发环境热重载 | `tsx watch` / `nodemon` | 内置于 `omnitron up` |
| 日志聚合 | stdout → 日志收集器 | 内置环形缓冲区 + 日志轮转 |
| 多应用监管 | 依赖容器编排器 | 内置支持 |
| 配置管理 | 不需要 `omnitron.config.ts` | 通过 `omnitron.config.ts` 声明整个生态 |

## 文档章节划分 {#what-the-docs-cover-for-each}

| 章节 | 所属层级 |
| ---- | -------- |
| [Titan 概览](../titan/overview.md) | Titan 核心 |
| [Titan 模块](../titan/modules) | 官方模块包——均可不依赖 Omnitron 单独使用 |
| [前端 / Netron](../frontend/netron) | 浏览器端；无论后端是独立 Titan 还是 Omnitron 监管均可使用 |
| [Omnitron 概览](../omnitron/overview.md) | Omnitron 专属 |
| [Omnitron CLI](../omnitron/cli.md) | 75+ 个命令——仅在使用 Omnitron 时需要关注 |
| [部署指南](../deployment) | 两个层级均涵盖——包含独立 Titan 与 Omnitron 监管下的安装路径 |
| [教程](../tutorial) | 基于 Titan 构建；最后一步使用 Docker Compose 部署，并通过 `@omnitron-dev/omnitron/migration` 执行独立迁移（无需 Omnitron 守护进程） |

## 实测参考数据 {#real-numbers}

小型项目的参考基准（单个 Titan 应用、单个 Postgres 实例、两条 HTTP 路由——规划资源规格前请结合自身负载与硬件实测）：

| 配置方案 | 参考内存占用 | 参考启动时间 | 配置代码行数 |
| -------- | ------------ | ------------ | ------------ |
| 仅 Titan，`node dist/main.js` | ~80 MB | ~1.5 秒 | ~15 行（`main.ts`） |
| Titan + Omnitron 守护进程 | ~130 MB（应用 + 守护进程） | ~2.5 秒 | 额外 +20 行（`omnitron.config.ts` + `bootstrap.ts`） |

对于单个应用，守护进程的开销较为明显；而在同一台主机上运行多个应用时，一个守护进程即可统一监管所有应用，避免为每个服务重复部署监管设施。

## 简明总结 {#tldr}

**Titan 是开发框架。你大概率需要它。**

**Omnitron 是运维平台。你通常不需要它——直到实际业务需要为止。**

| 你的场景… | 推荐方案 |
| --------- | -------- |
| 单个 Titan 应用 | 仅使用 Titan + 你常用的进程管理器 |
| 单仓库内 2–5 个 Titan 应用 | Titan +（PM2、Docker Compose 或 Omnitron） |
| 多环境 / 多节点 | Omnitron |
| 需要运维 UI + CLI + 面向智能体的 MCP | Omnitron |
| 边缘计算 / Serverless | 仅使用 Titan（不适合 Omnitron） |
| 超大规模部署 | Titan + Kubernetes（k8s 内部可选配合 Omnitron） |

## 延伸阅读 {#see-also}

- [架构设计](./architecture.md)——Titan 如何组合构建
- [设计原则](./principles.md)——两个层级背后的核心规则
- [方案对比](../comparison.md)——整套技术栈与其他替代方案的对比
- [Omnitron 概览](../omnitron/overview.md)——如果你已决定使用 Omnitron
- [部署指南](../deployment)——两种模式下的交付与上线方式
