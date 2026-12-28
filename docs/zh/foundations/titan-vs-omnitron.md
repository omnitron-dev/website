---
sidebar_position: 4
id: "zh/foundations/titan-vs-omnitron"
slug: "/zh/docs/foundations/titan-vs-omnitron"
title: "Titan 与 Omnitron 对比"
description: "Titan 可独立运行；Omnitron 是构建在其之上的可选上层平台。"
locale: "zh"
canonicalId: "foundations/titan-vs-omnitron"
canonicalSha256: "a3a58e575a3462c3"
---

# Titan 与 Omnitron 对比 {#titan-vs-omnitron}

这两者是**两个不同的层级**。大多数项目只需要**单独使用 Titan**——它本身就是一个完整的后端框架。**Omnitron 是可选的**——它是一个更高层级的平台，用于统一监管、部署和运维多个 Titan 应用。

本文清晰划定了两者的边界，帮助你明确需要安装哪些组件、可以跳过哪些部分。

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

**Titan = 运行时。** 构建后端服务、暴露 RPC 接口并运行它。

**Omnitron = 运维平台。** 统一监管多个后端服务，提供运维 UI / CLI / Agent 交互界面。

## 仅使用 Titan（不含 Omnitron） {#titan-alone-no-omnitron}

`@omnitron-dev/titan` 是**一个自包含的后端框架**。仅凭 Titan 加上你所需的模块，就能构建完整的生产级服务。无需守护进程、无需额外运行时、无需运维平台开销——它就是一个纯粹的 Node 进程。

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
process.on('SIGTERM', () => app.stop());
```

使用以下命令运行：

```bash
node dist/main.js
```

你将获得**开箱即用的完整能力**：

| 特性 | 来源 |
| ---- | ---- |
| 装饰器依赖注入（Decorator DI） | Titan 核心 |
| 支持全部 4 种传输协议（HTTP/WS/TCP/Unix）的**服务端 Netron RPC** | Titan 核心（子路径导出：`titan/netron`、`titan/netron/transport/{http,websocket,tcp,unix}`） |
| 服务端认证中间件（JWT、RLS 上下文、限流） | Titan 核心（`titan/netron/auth`、`titan/netron/transport/http/middleware`） |
| 多后端服务端路由 | Titan 核心（`titan/netron/multi-backend`） |
| 模块系统 | Titan 核心 |
| 生命周期钩子（`onInit` / `onStart` / `onStop` / `onDestroy`） | Titan 核心 |
| 优雅停机（Graceful shutdown） | Titan 核心 |
| 参数校验 | Titan 核心 + zod |
| 跨网络类型化错误传递 | Titan 核心 |
| 结构化日志 | `LoggerModule`（内置） |
| 基于 Schema 校验的配置管理 | `ConfigModule`（内置） |
| JWT 认证 + JWKS | `titan-auth` |
| 数据库 + RLS + 数据库迁移 | `titan-database` |
| 多级缓存 | `titan-cache` |
| Cron 定时任务 / 轮询 / 超时控制 | `titan-scheduler` |
| 面向 k8s 的健康检查探针 | `titan-health` |
| 分布式锁 | `titan-lock` |
| 限流（Rate limiting） | `titan-ratelimit` |
| Worker 进程池 / 进程管理 | `titan-pm` |
| 指标注册表、历史记录及可选文本导出 | `titan-metrics` |
| 通知渠道与扩展契约 | `titan-notifications` |
| 服务发现 | `titan-discovery` |
| 进程内事件总线 | `titan-events` |
| 浏览器跨标签页认证 | `netron-browser` + `AuthenticationClient` |
| 用于 RPC 调用的 React Hooks | `netron-react` |
| UI 设计系统 | `prism` |

**这已经是一套完整的技术栈。** 你可以用任意进程管理器来运行它：PM2、systemd、Docker、Kubernetes、Fly、Railway、Render——Titan 本质上就是一个标准的 Node 进程。

## Omnitron 带来了什么 {#what-omnitron-adds}

`@omnitron-dev/omnitron` 是**一个可选的上层平台**，其**内部本身基于 Titan 构建**（它自身也是一个 Titan 应用），并用于**监管其他 Titan 应用**。

在 Titan 已有能力的基础上，Omnitron **额外提供**：

| 能力 | 作用 |
| ---- | ---- |
| **进程监管** | 在常驻模式下，owner 负责管理应用，guardian 负责监管后端进程。[角色边界](../omnitron/architecture.md#component-map) |
| **多应用生命周期管理** | `omnitron up` 可按声明式依赖顺序（`dependsOn`）启动一组 Titan 应用 |
| **75+ CLI 子命令** | 针对任意应用执行 `omnitron start/stop/restart/reload/logs/metrics/inspect/exec/scale/...` |
| **Web 控制台（Omnitron Console）** | 基于 React + Vite + Prism 的界面：仪表盘、日志、指标、链路追踪、舰队视图、MCP——默认访问地址 `http://localhost:9800` |
| **20+ 管理 RPC 服务** | `OmnitronDaemon`、`OmnitronAuth`、`OmnitronDeploy`、`OmnitronFleet`、`OmnitronSecrets`、`OmnitronBackups`、`OmnitronPipelines`、`OmnitronKubernetes`、`OmnitronLogs`、`OmnitronTraces`、`OmnitronHealth`、`OmnitronAlerts`、`OmnitronNodes` 等 |
| **声明式基础设施** | 每个应用通过 `omnitronConfig` 声明 Postgres/Redis/S3/自定义守护进程；调和器在开发环境通过 Docker 配置，在生产环境通过裸机钩子配置 |
| **项目 + 栈（Stack）模型** | 多项目 × 多环境（dev/staging/prod）并行受管运行 |
| **集群模式** | 支持多节点部署，内置简化版 Raft 选主与状态复制 |
| **舰队（Fleet）** | 远程守护进程资产清单与跨节点操作 |
| **开发环境热重载** | 文件监听器在保存代码后自动重新构建并重启应用 |
| **按应用聚合日志** | 日志轮转、保留策略、结构化查询——`omnitron logs api -f -g error -l warn` |
| **持久化状态** | 选定的发布版本与管理层面的停止状态在守护进程重启后依然保留。[栈管理](../omnitron/cli.md#stack-management) |
| **加密密钥存储** | `omnitron secret set/get/list/delete`，支持静态加密存储 |
| **备份服务** | 针对受管数据库执行 `omnitron backup create/restore` |
| **部署工作流** | 为已注册的栈[预览并验证发布](../deployment/index.md#preview-the-change) |
| **CI/CD 流水线** | 一等公民级别的流水线定义与执行 |
| **Kubernetes 集成** | 通过同一 CLI 执行 `omnitron k8s pods/deploy scale` |
| **节点清单 + 健康监控** | 基于 SSH 的健康检查、90 天可用性状态条 |
| **面向 AI Agent 的 MCP 服务器** | `omnitron kb mcp` 向 Agent 暴露 62 个强类型工具（51 个守护进程工具 + 11 个知识库工具） |
| **知识库** | 针对代码库的全文 + 语义混合搜索 |
| **API 网关** | 可选的 OpenResty 网关，支持基于 Lua 的维护模式 |
| **Tor 隐藏服务** | 可选为运维界面开启 `.onion` 暴露 |

它并不是“带附加功能的 Titan”，而是一个独立的平台，只是恰好*选用* Titan 作为其运行时底座。

## 何时需要 Omnitron {#when-you-need-omnitron}

符合以下**任一**场景时，适合引入 Omnitron：

- 需要同时启动、停止和检查 **≥ 2 个 Titan 应用**。
- **多环境共存**——需要在同一台主机上同时运行 dev / staging / prod 栈，而又不想引入容器编排。
- **多节点舰队**——需要从统一的运维入口协调多台机器上的应用。
- **需要 Web 控制台**——希望通过图形界面而非纯 CLI 进行运维。
- **声明式基础设施**——只需配置 `omnitronConfig: { database: true, redis: true, s3: true }`，无需手工搭建与维护基础设施。
- **AI Agent 集成**——通过 `omnitron kb mcp` 让 Agent 直接驱动平台。
- **运维级 RBAC**——需要在应用自身用户权限体系之上叠加三种运维角色（viewer / operator / admin）。

## 何时不需要 {#when-you-dont}

在以下场景中，使用 Omnitron 属于**过度设计**：

- 单台主机上运行**单个 Titan 应用**——直接运行 `node dist/main.js` 即可。
- **已完成容器化**——如果已经使用 Docker Compose / Kubernetes / Fly 进行进程监管，Omnitron 的监管能力会与之重叠。直接将 Titan 应用运行在容器中即可。
- **边缘计算 / Serverless**——如 Cloudflare Workers、Deno Deploy、AWS Lambda。Omnitron 守护进程依赖 Node 与 Unix 套接字，不适用于此类运行时。
- **单一职责微服务**——单个团队、单个服务、独立部署，平台层开销无法带来足够回报。
- **小型项目（≤ 2 个应用、单团队）**——直接使用 Titan 加上你熟悉的进程管理器会更简洁。

## 迁移路径 {#migration-paths}

### 从单独使用 Titan 起步 {#start-with-titan-alone}

```bash
pnpm add @omnitron-dev/titan
# ... add modules as needed
node dist/main.js
```

### 后续引入 Omnitron {#add-omnitron-later}

同一个 Titan 应用**无需修改代码即可**在 Omnitron 下运行。只需添加生态配置文件：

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

执行启动命令：

```bash
omnitron up                      # starts daemon + api
```

Titan 应用的核心代码——`@Service`、`@Module`、`@Public`、业务逻辑和模块——**完全无需改动**。原有的 Netron 端点照常工作，客户端也无需任何修改即可继续访问。

### 后续移除 Omnitron {#drop-omnitron-later}

反向迁移同样简单：将 `omnitron up` 替换为 `node dist/main.js`（采用原始 `main.ts` 风格的引导方式）或交由你的容器编排器托管即可。Titan 会继续照常运行。

## 开销对比 {#cost-comparison}

| 考量维度 | 仅用 Titan | Titan + Omnitron |
| -------- | ---------- | ---------------- |
| 运行时包体积 | 每个应用常驻约 5–15 MB | 额外增加守护进程约 50 MB |
| 启动耗时 | 数秒（取决于启用的模块） | 额外增加守护进程约 1–2 秒 |
| 运维学习曲线 | 仅需阅读 Titan 文档 | 需同时阅读 Titan 与 Omnitron CLI 文档 |
| 运维界面 | 进程管理器 + 数据库/Redis 托管 | 守护进程 + 运维 UI |
| 开发热重载 | `tsx watch` / `nodemon` | `omnitron up` 原生内置 |
| 日志聚合 | stdout → 日志收集器 | 内置环形缓冲区与日志轮转 |
| 多应用监管 | 由容器编排器负责 | 原生内置 |
| 配置管理 | 无需 `omnitron.config.ts` | 通过 `omnitron.config.ts` 声明整套生态 |

## 各部分文档覆盖范围 {#what-the-docs-cover-for-each}

| 章节 | 所属层级 |
| ---- | -------- |
| [Titan 概览](../titan/overview.md) | Titan 核心 |
| [Titan 模块](../titan/modules) | 官方模块包——均可脱离 Omnitron 独立使用 |
| [前端 / Netron](../frontend/netron) | 浏览器端；无论后端是独立 Titan 还是受 Omnitron 监管均可使用 |
| [Omnitron 概览](../omnitron/overview.md) | Omnitron 专属 |
| [Omnitron CLI](../omnitron/cli.md) | 75+ CLI 命令——仅在使用 Omnitron 时相关 |
| [部署指南](../deployment) | 涵盖双层级——包含独立 Titan 与受 Omnitron 监管两种安装部署路径 |
| [教程](../tutorial) | 基于 Titan 构建；最后一步引入 Docker（不含 Omnitron） |

## 实测数据 {#real-numbers}

以一个小型项目（1 个 Titan 应用、1 个 Postgres 实例、2 条 HTTP 路由）为例：

| 部署方式 | 内存占用 | 启动时间 | 配置行数 |
| -------- | -------- | -------- | -------- |
| 仅 Titan，`node dist/main.js` | 约 80 MB | 1.5 s | 约 15 行（`main.ts`） |
| Titan + Omnitron 守护进程 | 约 130 MB（80 + 50 守护进程） | 2.5 s | 额外 +20 行（`omnitron.config.ts` + `bootstrap.ts`） |

对于单应用而言，这个开销比例并不划算；但对于 5 个应用而言：共享同一个守护进程总计仅约 150 MB，而如果每个应用各自重复一套监管设施，则会达到 5 × 80 = 400 MB。

## 总结 {#tldr}

**Titan 是框架，你大概率需要它。**

**Omnitron 是平台，通常你并不需要——直到业务演进到需要它为止。**

| 当前场景… | 推荐方案 |
| --------- | -------- |
| 单个 Titan 应用 | 仅用 Titan + 你常用的进程管理器 |
| 单仓库内 2–5 个 Titan 应用 | Titan +（PM2、Docker Compose 或 Omnitron） |
| 多环境 / 多节点 | Omnitron |
| 需要运维 UI + CLI + 面向 Agent 的 MCP | Omnitron |
| 边缘计算 / Serverless | 仅用 Titan（Omnitron 不适用） |
| 超大规模集群 | Titan + Kubernetes（k8s 内部可按需选配 Omnitron） |

## 延伸阅读 {#see-also}

- [架构](./architecture.md) —— 了解 Titan 的组合方式
- [设计原则](./principles.md) —— 两个层级背后的设计准则
- [方案对比](../comparison.md) —— 整套技术栈与其他替代方案的对比
- [Omnitron 概览](../omnitron/overview.md) —— 如果你已决定选用 Omnitron
- [部署](../deployment) —— 两种模式下的交付与发布方式
