---
sidebar_position: 4
id: "zh/foundations/titan-vs-omnitron"
slug: "/zh/docs/foundations/titan-vs-omnitron"
title: "Titan 与 Omnitron 对比"
description: "Titan 可独立运行。Omnitron 是构建在其之上的可选高层平台。"
locale: "zh"
canonicalId: "foundations/titan-vs-omnitron"
canonicalSha256: "0fb580061f46e289"
---

# Titan 与 Omnitron 对比 {#titan-vs-omnitron}

这是**两个截然不同的层级**。大多数项目只需**单独使用 Titan**——它本身就是一套完整的后端框架。**Omnitron 则是按需启用的**——它是一个更高层级的平台，用于协同监管、部署和运维多个 Titan 应用。

本页将清晰划定两者的边界，帮助你明确需要安装哪些组件、可以跳过哪些组件。

## 一览 {#at-a-glance}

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

**Titan = 运行时。** 构建后端、暴露 RPC 接口并运行服务。

**Omnitron = 运维编排层。** 监管多个后端服务，并提供运维 UI / CLI / 智能体交互面。

## 单独使用 Titan（不含 Omnitron） {#titan-alone-no-omnitron}

`@omnitron-dev/titan` 是**一个自包含的后端框架**。仅凭 Titan 加上你所需的模块，就能构建完整的生产级服务。无需守护进程、无需额外运行时、没有运维平台开销——只是一个纯粹的 Node 进程。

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

使用以下命令运行：

```bash
node dist/main.js
```

你将获得**全部核心能力**：

| 特性 | 来源 |
| ---- | ---- |
| 装饰器依赖注入（DI） | Titan 核心 |
| **服务端 Netron RPC**，支持全部 4 种传输协议（HTTP/WS/TCP/Unix） | Titan 核心（子路径导出：`titan/netron`、`titan/netron/transport/{http,websocket,tcp,unix}`） |
| 服务端认证中间件（JWT、RLS 上下文、限流） | Titan 核心（`titan/netron/auth`、`titan/netron/transport/http/middleware`） |
| 多后端服务端路由 | Titan 核心（`titan/netron/multi-backend`） |
| 模块系统 | Titan 核心 |
| 生命周期钩子（`onInit` / `onStart` / `onStop` / `onDestroy`） | Titan 核心 |
| 优雅停机 | Titan 核心 |
| 数据校验 | Titan 核心 + zod |
| 跨网络传输的类型化错误 | Titan 核心 |
| 结构化日志 | `LoggerModule`（内置） |
| 基于 Schema 校验的配置 | `ConfigModule`（内置） |
| JWT 认证 + JWKS | `titan-auth` |
| 数据库 + RLS + 迁移 | `titan-database` |
| 多级缓存 | `titan-cache` |
| Cron 定时任务 / 间隔任务 / 超时控制 | `titan-scheduler` |
| 面向 k8s 的健康探针 | `titan-health` |
| 分布式锁 | `titan-lock` |
| 速率限制 | `titan-ratelimit` |
| 工作池 / 进程管理 | `titan-pm` |
| 指标注册表、历史记录及可选文本导出 | `titan-metrics` |
| 通知渠道与扩展契约 | `titan-notifications` |
| 服务发现 | `titan-discovery` |
| 进程内事件总线 | `titan-events` |
| 托管 Redis 客户端 | `titan-redis` |
| 本地与 S3 对象存储 | `titan-storage` |
| SMTP 邮件发送器与 SQL 发件箱 | `titan-mailer` |
| 文档服务与 MCP 适配器 | `titan-lumen` |
| 基于 WAL 的遥测中继 | `titan-telemetry-relay` |
| 跨标签页浏览器认证 | `netron-browser` + `AuthenticationClient` |
| 用于 RPC 的 React Hooks | `netron-react` |
| UI 设计系统 | `prism` |

**这已经是一套完整的技术栈。** 你可以将它运行在任何进程监管工具之下：PM2、systemd、Docker、Kubernetes、Fly、Railway、Render——Titan 本质上就是一个 Node 进程。

## Omnitron 带来了什么 {#what-omnitron-adds}

`@omnitron-dev/omnitron` 是**一个可选的高层平台**，它**在内部使用 Titan**（其本身就是一个 Titan 应用），并用于**监管其他 Titan 应用**。

在 Titan 已有能力的基础上，Omnitron **额外提供**：

| 能力 | 作用 |
| ---- | ---- |
| **进程监管** | 在常驻模式下，由 owner 管理应用，由 guardian 监管后端服务。[角色边界](../omnitron/architecture.md#component-map) |
| **多应用生命周期管理** | `omnitron up` 可按声明式依赖顺序（`dependsOn`）启动一整组 Titan 应用 |
| **75+ 个 CLI 子命令** | 针对任意应用的 `omnitron start/stop/restart/reload/logs/metrics/inspect/exec/scale/...` |
| **Web 控制台（Omnitron Console）** | 基于 React + Vite + Prism 构建的界面：仪表盘、日志、指标、链路追踪、集群视图、MCP——访问地址为 `http://localhost:9800` |
| **20+ 个管理 RPC 服务** | `OmnitronDaemon`、`OmnitronAuth`、`OmnitronDeploy`、`OmnitronFleet`、`OmnitronSecrets`、`OmnitronBackups`、`OmnitronPipelines`、`OmnitronKubernetes`、`OmnitronLogs`、`OmnitronTraces`、`OmnitronHealth`、`OmnitronAlerts`、`OmnitronNodes` 等 |
| **声明式基础设施** | 每个应用通过 `omnitronConfig` 声明 Postgres/Redis/S3/自定义守护进程；协调器在开发环境通过 Docker、在生产环境通过裸金属钩子完成资源置备 |
| **项目 + 栈模型** | 多个项目 × 多个环境（dev/staging/prod）并行监管 |
| **集群模式** | 多节点部署，支持基于 PostgreSQL 租约的主节点选举（`leaseTtlMs` 15 s、`heartbeatInterval` 2 s）及状态复制 |
| **机群管理（Fleet）** | 远程守护进程资产清单与跨节点操作 |
| **开发环境热重载** | 文件监听器在保存时自动重新构建并重启应用 |
| **按应用聚合日志** | 日志轮转、保留策略、结构化查询——例如 `omnitron logs api -f -g error -l warn` |
| **状态持久化** | 已选定的发布版本及管理性停止状态在守护进程重启后依然保留。[栈管理](../omnitron/cli.md#stack-management) |
| **加密密钥存储** | `omnitron secret set/get/list/delete`，支持静态加密 |
| **备份服务** | 针对托管数据库的 `omnitron backup create/restore` |
| **部署工作流** | 为已注册的栈[预览并验证发布](../deployment/index.md#preview-the-change) |
| **CI/CD 流水线** | 原生一等公民级别的流水线定义与执行 |
| **Kubernetes 集成** | 通过同一 CLI 执行 `omnitron k8s pods/deploy scale` |
| **节点清单 + 健康监控** | 基于 SSH 的健康检查、90 天在线率状态条 |
| **面向 AI 智能体的 MCP 服务器** | `omnitron kb mcp` 向智能体暴露 60 个强类型工具（49 个守护进程工具 + 11 个知识库工具） |
| **知识库** | 面向代码库的全文检索 + 语义混合搜索 |
| **API 网关** | 可选的 OpenResty 网关，支持基于 Lua 的维护模式 |
| **Tor 隐藏服务** | 可选通过 `.onion` 地址暴露运维操作面 |

它并非“带附加功能的 Titan”——而是一个独立的平台，只是恰好*使用* Titan 作为其运行时基底。

## 何时需要 Omnitron {#when-you-need-omnitron}

当满足以下**任意**条件时，就可以选择 Omnitron：

- 需要同时启动、停止和检查 **≥ 2 个 Titan 应用**。
- **多环境部署**——在同一主机上运行 dev / staging / prod 栈，而无需引入容器编排。
- **多节点机群**——通过统一的运维操作面跨多台机器协调应用。
- **Web 控制台**——除了 CLI 之外，你还需要图形化的运维界面。
- **声明式基础设施**——只需配置 `omnitronConfig: { database: true, redis: true, s3: true }`，无需手动处理资源置备。
- **AI 智能体集成**——通过 `omnitron kb mcp` 让智能体直接驱动平台。
- **运维级别的 RBAC**——在应用自身的用户认证之上，提供三类运维角色（viewer / operator / admin）。

## 何时不需要 Omnitron {#when-you-dont}

在以下场景中，使用 Omnitron 属于**过度设计**：

- 单机运行的**单个 Titan 应用**——直接用 `node dist/main.js` 即可。
- **已经容器化**——如果 Docker Compose / Kubernetes / Fly 已经承担了监管职责，Omnitron 的监管功能就会产生重叠。直接将 Titan 应用运行在容器中即可。
- **边缘计算 / 无服务器（Serverless）**——如 Cloudflare Workers、Deno Deploy、AWS Lambda。Omnitron 守护进程依赖 Node 与 Unix 套接字，不适用于这些运行时。
- **单一职责的微服务**——一个团队、一个服务、一次部署。平台层的开销无法带来对等收益。
- **小型项目（≤ 2 个应用、单一团队）**——Titan 搭配你习惯的进程管理器会更简单。

## 迁移路径 {#migration-paths}

### 从单独使用 Titan 开始 {#start-with-titan-alone}

```bash
pnpm add @omnitron-dev/titan
# ... add modules as needed
node dist/main.js
```

### 后续引入 Omnitron {#add-omnitron-later}

同一个 Titan 应用**无需修改即可**在 Omnitron 下运行。只需添加生态系统配置文件：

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

Titan 应用的业务源码——`@Service`、`@Module`、`@Public`、业务逻辑、各模块——**完全无需改动**。原有的 Netron 端点照常工作；客户端也无需做任何修改即可继续使用。

### 后续移除 Omnitron {#drop-omnitron-later}

反向迁移同样简单：将 `omnitron up` 替换为 `node dist/main.js`（恢复为原本的 `main.ts` 风格启动入口）或交由你的容器编排器托管即可。Titan 会继续照常运行。

## 成本对比 {#cost-comparison}

| 考量维度 | 单独使用 Titan | Titan + Omnitron |
| -------- | -------------- | ---------------- |
| 运行时包体积 | 每个应用常驻约 5–15 MB | 额外增加守护进程约 50 MB |
| 启动耗时 | 数秒（取决于所加载的模块） | 额外增加守护进程约 1–2 秒 |
| 运维学习曲线 | 阅读 Titan 文档 | 阅读 Titan + Omnitron CLI 文档 |
| 运维操作面 | 进程管理器 + 数据库/Redis 托管 | 守护进程 + 运维 UI |
| 开发环境热重载 | `tsx watch` / `nodemon` | `omnitron up` 内置支持 |
| 日志聚合 | stdout → 日志收集器 | 内置环形缓冲区与日志轮转 |
| 多应用监管 | 依赖你的容器编排器 | 内置支持 |
| 配置管理 | 不需要 `omnitron.config.ts` | 通过 `omnitron.config.ts` 声明整个生态系统 |

## 文档对两者的覆盖范围 {#what-the-docs-cover-for-each}

| 章节 | 所属层级 |
| ---- | -------- |
| [Titan 概览](../titan/overview.md) | Titan 核心 |
| [Titan 模块](../titan/modules) | 官方模块包——全部可在不安装 Omnitron 的情况下使用 |
| [前端 / Netron](../frontend/netron) | 浏览器端；无论后端是单独运行的 Titan 还是受 Omnitron 监管均适用 |
| [Omnitron 概览](../omnitron/overview.md) | Omnitron 专属内容 |
| [Omnitron CLI](../omnitron/cli.md) | 75+ 个命令——仅在使用 Omnitron 时相关 |
| [部署指南](../deployment) | 覆盖两个层级——分别介绍单独运行 Titan 与 Omnitron 监管模式的安装路径 |
| [教程](../tutorial) | 基于 Titan 构建；最后一步使用 Docker Compose 部署，并通过 `@omnitron-dev/omnitron/migration` 执行独立迁移（无需 Omnitron 守护进程） |

## 实测数据参考 {#real-numbers}

以下为小型项目的参考基线（单个 Titan 应用、单个 Postgres 实例、两个 HTTP 路由——在实际选型前，请基于你自己的工作负载与硬件进行测量）：

| 方案 | 参考内存占用 | 参考启动耗时 | 配置文件行数 |
| ---- | ------------ | ------------ | ------------ |
| 单独使用 Titan，`node dist/main.js` | 约 80 MB | 约 1.5 s | 约 15 行（`main.ts`） |
| Titan + Omnitron 守护进程 | 约 130 MB（应用 + 守护进程） | 约 2.5 s | 额外约 20 行（`omnitron.config.ts` + `bootstrap.ts`） |

对于单个应用而言，守护进程的额外开销较为明显；但在同一台主机上运行多个应用时，只需一个守护进程即可统一监管所有应用，从而避免为每个服务重复部署监管设施。

## 总结 {#tldr}

**Titan 是基础框架。你大概率需要它。**

**Omnitron 是运维平台。你通常不需要它——直到真正遇到相应规模的需求。**

| 你的场景… | 建议方案 |
| --------- | -------- |
| 单个 Titan 应用 | 单独使用 Titan + 你常用的进程管理器 |
| 同一仓库中有 2–5 个 Titan 应用 | Titan +（PM2、Docker Compose 或 Omnitron） |
| 多环境 / 多节点 | Omnitron |
| 需要运维 UI + CLI + 面向智能体的 MCP | Omnitron |
| 边缘计算 / 无服务器 | 单独使用 Titan（不适用 Omnitron） |
| 尽可能大的扩展规模 | Titan + Kubernetes（k8s 内部是否使用 Omnitron 为可选项） |

## 另请参阅 {#see-also}

- [架构](./architecture.md) —— Titan 的组合方式
- [设计原则](./principles.md) —— 两个层级背后的共同规则
- [对比](../comparison.md) —— 整套技术栈与其他替代方案的对比
- [Omnitron 概览](../omnitron/overview.md) —— 如果你已决定采用 Omnitron
- [部署](../deployment) —— 两种方案的交付与发布方式
