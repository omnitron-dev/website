---
sidebar_position: 4
id: "zh/foundations/titan-vs-omnitron"
slug: "/zh/docs/foundations/titan-vs-omnitron"
title: "Titan 与 Omnitron 对比"
description: "Titan 可独立运行；Omnitron 是构建在其之上的可选高层平台。"
locale: "zh"
canonicalId: "foundations/titan-vs-omnitron"
canonicalSha256: "1447a22a3378a317"
---

# Titan 与 Omnitron 对比 {#titan-vs-omnitron}

这两者属于**两个不同的层级**。大多数项目只需**单独使用 Titan**——它本身就是一个完整的后端框架。而 **Omnitron 是按需引入的**——它是一个更高层级的平台，用于协同监管、部署和运维多个 Titan 应用。

本页将清晰界定两者的边界，帮助你明确需要安装哪些组件、可以跳过哪些部分。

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

**Titan = 运行时层。** 构建后端服务、暴露 RPC 接口并运行它。

**Omnitron = 运维编排层。** 监管多个后端服务，并提供运维界面（UI）、CLI 以及智能体（Agent）操作面。

## 单独使用 Titan（不引入 Omnitron） {#titan-alone-no-omnitron}

`@omnitron-dev/titan` 是**一个自包含的后端框架**。只需使用 Titan 加上你所需的模块，即可构建完整的生产级服务。无需守护进程、无需额外运行时、也没有运维平台开销——仅仅是一个 Node 进程。

```typescript
// my-app/src/main.ts — that's the whole entrypoint
import { Application, Module, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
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

const app = await Application.create(AppModule, {
  netron: { http: { port: 3000 } },
});

await app.start();
process.on('SIGTERM', () => app.stop());
```

使用以下命令运行：

```bash
node dist/main.js
```

你将获得**完整能力**：

| 特性 | 来源 |
| ---- | ---- |
| 装饰器依赖注入（Decorator DI） | Titan 核心 |
| 支持全部 4 种传输协议（HTTP/WS/TCP/Unix）的**服务端 Netron RPC** | Titan 核心（子路径导出：`titan/netron`、`titan/netron/transport/{http,websocket,tcp,unix}`） |
| 服务端鉴权中间件（JWT、RLS 上下文、限流） | Titan 核心（`titan/netron/auth`、`titan/netron/transport/http/middleware`） |
| 多后端服务端路由 | Titan 核心（`titan/netron/multi-backend`） |
| 模块系统 | Titan 核心 |
| 生命周期钩子（`onInit` / `onStart` / `onStop` / `onDestroy`） | Titan 核心 |
| 优雅停机 | Titan 核心 |
| 参数校验 | Titan 核心 + zod |
| 跨网络类型化错误传输 | Titan 核心 |
| 结构化日志 | `LoggerModule`（内置） |
| 基于 Schema 校验的配置 | `ConfigModule`（内置） |
| JWT 认证 + JWKS | `titan-auth` |
| 数据库 + RLS + 数据库迁移 | `titan-database` |
| 多级缓存 | `titan-cache` |
| 定时任务（Cron）/ 轮询间隔 / 超时任务 | `titan-scheduler` |
| 面向 k8s 的健康检查探针 | `titan-health` |
| 分布式锁 | `titan-lock` |
| 请求限流 | `titan-ratelimit` |
| 工作线程池 / 进程管理 | `titan-pm` |
| 指标注册表、历史记录与可选文本导出 | `titan-metrics` |
| 通知渠道与扩展契约 | `titan-notifications` |
| 服务发现 | `titan-discovery` |
| 进程内事件总线 | `titan-events` |
| 跨标签页浏览器鉴权 | `netron-browser` + `AuthenticationClient` |
| 面向 RPC 的 React Hooks | `netron-react` |
| UI 设计系统 | `prism` |

**这是一套完整的技术栈。** 你可以将其运行在任意进程管理器下：PM2、systemd、Docker、Kubernetes、Fly、Railway、Render——Titan 本质上就是一个标准的 Node 进程。

## Omnitron 额外提供的能力 {#what-omnitron-adds}

`@omnitron-dev/omnitron` 是**一个可选的高层平台**，它**内部基于 Titan 构建**（自身就是一个 Titan 应用），并用于**监管其他 Titan 应用**。

在 Titan 已有能力**之上**，Omnitron 额外增加了以下能力：

| 能力 | 作用 |
| ---- | ---- |
| **进程监管** | 在常驻模式下，owner 负责管理应用，guardian 负责监管后端进程。[职责边界](../omnitron/architecture.md#component-map) |
| **多应用生命周期管理** | `omnitron up` 按照声明式依赖顺序（`dependsOn`）启动一组 Titan 应用 |
| **75+ CLI 子命令** | 面向任意应用的 `omnitron start/stop/restart/reload/logs/metrics/inspect/exec/scale/...` |
| **Web 控制台（Omnitron Console）** | React + Vite + Prism UI：仪表盘、日志、指标、链路追踪、集群视图、MCP——访问地址为 `http://localhost:9800` |
| **20+ 管理 RPC 服务** | `OmnitronDaemon`、`OmnitronAuth`、`OmnitronDeploy`、`OmnitronFleet`、`OmnitronSecrets`、`OmnitronBackups`、`OmnitronPipelines`、`OmnitronKubernetes`、`OmnitronLogs`、`OmnitronTraces`、`OmnitronHealth`、`OmnitronAlerts`、`OmnitronNodes` 等 |
| **声明式基础设施** | 每个应用通过 `omnitronConfig` 声明 Postgres/Redis/S3/自定义守护进程；调谐器（reconciler）在开发环境通过 Docker 配置，或在生产环境通过裸金属钩子完成供给 |
| **项目 + 技术栈（Stack）模型** | 多个项目 × 多个环境（dev/staging/prod）并行协同监管 |
| **集群模式** | 多节点部署，内置简化版 Raft 选主与状态复制 |
| **集群舰队（Fleet）** | 远程守护进程资产清单与跨节点操作 |
| **开发环境热重载** | 文件监听器在代码保存后自动重新构建并重启应用 |
| **按应用日志聚合** | 日志轮转、保留策略与结构化查询——`omnitron logs api -f -g error -l warn` |
| **持久化状态** | 已选定的发布版本与管理员触发的停止状态在守护进程重启后依然保留。[技术栈管理](../omnitron/cli.md#stack-management) |
| **加密密钥存储** | `omnitron secret set/get/list/delete`，支持静态加密存储 |
| **备份服务** | 面向托管数据库的 `omnitron backup create/restore` |
| **部署工作流** | 面向已注册技术栈的[发布版本预览与验证](../deployment/index.md#preview-the-change) |
| **CI/CD 流水线** | 原生一等支持的流水线定义与执行 |
| **Kubernetes 集成** | 使用同一套 CLI 执行 `omnitron k8s pods/deploy scale` |
| **节点清单 + 健康监控** | 基于 SSH 的健康检查与 90 天在线率状态条 |
| **面向 AI 智能体的 MCP 服务器** | `omnitron kb mcp` 向智能体暴露约 40 个强类型工具 |
| **知识库** | 支持代码库的全文检索 + 语义混合搜索 |
| **API 网关** | 可选的 OpenResty 网关，支持基于 Lua 的维护模式 |
| **Tor 隐藏服务** | 可选的 `.onion` 地址暴露，用于访问运维管理面 |

它并非“加了附加功能的 Titan”——而是一个独立的平台，只是恰好*使用* Titan 作为其运行时基座。

## 何时需要 Omnitron {#when-you-need-omnitron}

当满足以下**任意**条件时，建议选用 Omnitron：

- 需要协同启动、停止和检查 **≥ 2 个 Titan 应用**。
- **多环境管理**——在同一台主机上同时运行 dev / staging / prod 技术栈，且不想引入容器编排。
- **多节点集群（Fleet）**——希望通过统一的运维操作面跨主机协调应用。
- **Web 控制台**——除了 CLI 之外，还需要可视化的运维 UI。
- **声明式基础设施**——只需配置 `omnitronConfig: { database: true, redis: true, s3: true }`，无需手动维护环境供给。
- **AI 智能体集成**——通过 `omnitron kb mcp` 让智能体直接驱动平台。
- **运维级 RBAC 权限控制**——在应用自身用户鉴权之上，提供三种运维角色（viewer / operator / admin）。

## 何时不需要 Omnitron {#when-you-dont}

在以下场景中，引入 Omnitron 属于**过度设计**：

- **单台主机上的单个 Titan 应用**——直接运行 `node dist/main.js` 即可。
- **已经容器化**——如果已经使用 Docker Compose / Kubernetes / Fly 作为进程监管层，Omnitron 的监管能力会与之重叠。直接在容器中运行 Titan 应用即可。
- **边缘计算 / Serverless 环境**——如 Cloudflare Workers、Deno Deploy、AWS Lambda。Omnitron 守护进程依赖 Node 与 Unix 套接字，不适用于此类运行时。
- **单一职责的微服务**——单个团队、单个服务、独立部署，引入平台框架带来的开销得不偿失。
- **小型项目（≤ 2 个应用，单一团队）**——直接使用 Titan 配合你熟悉的进程管理器会更简单。

## 迁移路径 {#migration-paths}

### 从单独使用 Titan 起步 {#start-with-titan-alone}

```bash
pnpm add @omnitron-dev/titan
# ... add modules as needed
node dist/main.js
```

### 后续接入 Omnitron {#add-omnitron-later}

同一个 Titan 应用**无需修改业务代码**即可在 Omnitron 下运行。只需添加生态配置文件：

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

Titan 应用的源码——`@Service`、`@Module`、`@Public`、业务逻辑以及各模块——**均无需更改**。原有的 Netron 端点保持正常可用，客户端也无需任何修改即可继续工作。

### 后续移除 Omnitron {#drop-omnitron-later}

反向迁移同样简单：将 `omnitron up` 替换为 `node dist/main.js`（恢复原始 `main.ts` 风格的启动方式）或交由容器编排器运行即可，Titan 应用本身可无缝继续运行。

## 成本对比 {#cost-comparison}

| 关注点 | 单独使用 Titan | Titan + Omnitron |
| ------ | -------------- | ---------------- |
| 运行时体积占用 | 每个应用常驻约 5–15 MB | 额外增加守护进程约 50 MB |
| 启动耗时 | 数秒（取决于所加载模块） | 额外增加守护进程约 1–2 秒 |
| 运维学习曲线 | 仅需阅读 Titan 文档 | 需阅读 Titan 文档 + Omnitron CLI |
| 运维操作面 | 进程管理器 + 数据库/Redis 托管 | 守护进程 + 运维 UI |
| 开发环境热重载 | `tsx watch` / `nodemon` | `omnitron up` 内置支持 |
| 日志聚合 | stdout → 日志采集器 | 内置环形缓冲区 + 日志轮转 |
| 多应用监管 | 由你的容器编排器负责 | 平台内置 |
| 配置管理 | 无需 `omnitron.config.ts` | 通过 `omnitron.config.ts` 声明整个生态 |

## 各文档模块覆盖范围 {#what-the-docs-cover-for-each}

| 文档章节 | 所属层级 |
| -------- | -------- |
| [Titan 概览](../titan/overview.md) | Titan 核心 |
| [Titan 模块](../titan/modules) | 官方模块包——均可脱离 Omnitron 独立使用 |
| [前端 / Netron](../frontend/netron) | 浏览器端；无论后端是单独运行 Titan 还是由 Omnitron 监管均可使用 |
| [Omnitron 概览](../omnitron/overview.md) | Omnitron 专属 |
| [Omnitron CLI](../omnitron/cli.md) | 75+ CLI 命令——仅在使用 Omnitron 时相关 |
| [部署指南](../deployment) | 覆盖双层——分别提供单独运行 Titan 与 Omnitron 监管两种部署路径 |
| [教程](../tutorial) | 全程基于 Titan 构建；最后一步引入 Docker（不涉及 Omnitron） |

## 实测数据参考 {#real-numbers}

以一个小型项目为例（1 个 Titan 应用、1 个 Postgres 实例、2 个 HTTP 路由）：

| 部署方案 | 内存占用 | 启动耗时 | 配置代码行数 |
| -------- | -------- | -------- | ------------ |
| 单独运行 Titan，`node dist/main.js` | ~80 MB | 1.5 s | ~15 行（`main.ts`） |
| Titan + Omnitron 守护进程 | ~130 MB（80 + 50 守护进程） | 2.5 s | 额外 +20 行（`omnitron.config.ts` + `bootstrap.ts`） |

当只有 1 个应用时，资源占比并不划算；但当有 5 个应用时，共用同一个守护进程总计仅约 ~150 MB，而如果每个应用都单独配备一套监管进程，则可能需要 5 × 80 = 400 MB。

## 简而言之（TL;DR） {#tldr}

**Titan 是基础框架，大多数情况下你都需要它。**

**Omnitron 是上层平台，通常你并不需要——直到业务规模真正需要它。**

| 当前场景 | 推荐方案 |
| -------- | -------- |
| 单个 Titan 应用 | 单独使用 Titan + 常用进程管理器 |
| 同一仓库中有 2–5 个 Titan 应用 | Titan +（PM2、Docker Compose 或 Omnitron） |
| 多环境 / 多节点 | Omnitron |
| 需要运维 UI + CLI + 面向智能体的 MCP | Omnitron |
| 边缘计算 / Serverless | 单独使用 Titan（Omnitron 不适用） |
| 超大规模部署 | Titan + Kubernetes（可在 k8s 内部按需选配 Omnitron） |

## 延伸阅读 {#see-also}

- [架构设计](./architecture.md) — 了解 Titan 的组合方式
- [设计原则](./principles.md) — 两大层级背后的核心准则
- [横向对比](../comparison.md) — 整个技术栈与其他替代方案的对比
- [Omnitron 概览](../omnitron/overview.md) — 如果你已决定引入 Omnitron
- [部署指南](../deployment) — 两种方案的具体上线交付方式
