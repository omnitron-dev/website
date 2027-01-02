---
sidebar_position: 4
id: "zh/deployment/paas"
slug: "/zh/docs/deployment/paas"
title: "PaaS 部署（Fly.io / Railway / Render）"
description: "面向快速上线的标准化 PaaS 部署方案。"
locale: "zh"
canonicalId: "deployment/paas"
canonicalSha256: "b33c6d03c1609d54"
---

# PaaS {#paas}

当您更看重交付速度而非运维控制权时，可以选择 PaaS 方案。
下文介绍了三种主流选择。它们的整体流程基本一致：

1. 推送您的 Dockerfile。
2. 配置环境变量 / 密钥。
3. 在同一云服务商处开通托管的 Postgres + Redis 实例。
4. 部署完成。

## Fly.io {#flyio}

`fly.toml`：

```toml
app = "platform"
primary_region = "fra"

[build]
  dockerfile = "Dockerfile"

[env]
  NODE_ENV = "production"
  OMNITRON_HOME = "/var/lib/omnitron"   # persistent controller state

[mounts]
  source      = "omnitron_data"
  destination = "/var/lib/omnitron"

[http_service]
  internal_port = 3001                 # public app (Titan HTTP transport)
  force_https   = true
  auto_stop_machines  = false
  auto_start_machines = true
  min_machines_running = 1
  # The app transport serves /health (JSON {status:"online"}); use that for the
  # HTTP check below. There is no /healthz on this port — the daemon's /healthz
  # lives on port 9803, which is loopback-only (127.0.0.1) in v0.4.48.
  [[http_service.checks]]
    method   = "GET"
    path     = "/health"
    interval = "15s"
    timeout  = "5s"

[[vm]]
  cpu_kind = "shared"
  cpus     = 2
  memory_mb = 2048
```

```bash
# Provision DB:
fly postgres create --name platform-pg --region fra
fly postgres attach platform-pg

# Provision Redis:
fly redis create --name platform-redis --region fra
fly redis attach platform-redis

# Secrets (also set OMNITRON_DATABASE_URL to the attached Postgres URL for master boot):
fly secrets set JWT_SECRET=$(openssl rand -hex 48) OMNITRON_DATABASE_URL="<postgres-url>"

# Deploy:
fly deploy
```

Fly 会自动从关联的资源注入 `DATABASE_URL` 和 `REDIS_URL` 环境变量。持久化卷可在多次部署之间保留 `~/.omnitron/` 目录。

对于多区域部署：

```bash
fly scale count 3 --region fra,ams,lhr     # 3 machines, one per region
```

每个区域的实例都会访问本地的 Postgres/Redis（由 Fly 进行复制）。对于 Omnitron 集群模式，请配置以 PostgreSQL 为权威协调源的模式（即 `cluster.discovery: 'postgres'`、`clusterId`、`recipientId`，并将 `OMNITRON_CLUSTER_DATABASE_URL` 指向可写的主节点——已不再支持旧版 `cluster.peers` 投票机制；请参阅[集群](../omnitron/cluster.md)）。

## Railway {#railway}

`railway.json`：

```json
{
  "$schema": "https://railway.app/railway.schema.json",
  "build":   { "builder": "DOCKERFILE" },
  "deploy": {
    "startCommand":         "pnpm omnitron up --foreground --master --no-infra",
    "healthcheckPath":      "/health",
    "healthcheckTimeout":   30,
    "restartPolicyType":    "ON_FAILURE",
    "restartPolicyMaxRetries": 10
  }
}
```

Railway 会探测对外发布的端口，因此 `healthcheckPath` 必须指向应用 HTTP 传输层上的路由——即 **`/health`**（返回 JSON `{"status":"online"}`），而不是 `/healthz`。`/healthz` 路由仅存在于守护进程独立的指标端口（`9803`）上。

工作流程：

1. 将代码仓库推送到 GitHub。
2. 运行 `railway up` 或通过控制台连接仓库。
3. 通过 Railway 模板一键添加 Postgres + Redis。
4. 在控制台中设置 `JWT_SECRET` 和 `OMNITRON_DATABASE_URL`（使用关联的 Postgres 连接字符串）。
5. Railway 会自动检测 Dockerfile 并完成部署。

环境变量（自动注入）：

- `DATABASE_URL` — 来自关联的 Postgres
- `REDIS_URL` — 来自关联的 Redis
- `PORT` — 由 Railway 分配。Omnitron 不会读取 `PORT`；每个进程都在其 `transports.http.port` 中显式声明端口（例如 `3001`）。请将对外发布的端口固定为该值，或通过您自行设置的环境变量将该端口模板化注入进程配置中。

如需持久化卷（用于保存 Omnitron 状态），请在控制台中添加一个 Volume，将其挂载到 `/var/lib/omnitron`，并将 `OMNITRON_HOME` 设置为相同路径，以便守护进程直接将状态写入该卷中。

## Render {#render}

`render.yaml`：

```yaml
services:
  - type: web
    name: platform
    runtime: docker
    dockerfilePath: ./Dockerfile
    plan: standard
    region: oregon
    autoDeploy: true
    healthCheckPath: /health          # app transport route; /healthz is daemon-only (port 9803)
    envVars:
      - { key: NODE_ENV, value: production }
      - { key: OMNITRON_HOME, value: /var/lib/omnitron }   # persistent controller state directory
      - { key: JWT_SECRET, generateValue: true }
      - { fromDatabase: { name: platform-pg, property: connectionString }, key: DATABASE_URL }
      - { fromDatabase: { name: platform-pg, property: connectionString }, key: OMNITRON_DATABASE_URL }
      - { fromService:  { name: platform-redis, type: redis, property: connectionString }, key: REDIS_URL }
    disk:
      name: omnitron-state
      mountPath: /var/lib/omnitron
      sizeGB: 5

databases:
  - name: platform-pg
    plan: standard
    region: oregon

  - type: redis
    name: platform-redis
    plan: standard
    region: oregon
```

```bash
# Or just connect the repo via the dashboard — render.yaml is auto-detected.
```

其余工作将由 Render 自动处理。`generateValue: true` 会在首次部署时自动生成一个 JWT 密钥。

## 跨 PaaS 通用模式 {#common-patterns-across-paas}

### 启动命令 {#boot-command}

始终使用：

```bash
pnpm omnitron up --foreground --master --no-infra
```

`--foreground` 可保持 Node 在前台运行，从而让 PaaS 监控进程感知到运行中的进程，并由守护进程接管信号处理；`--master` 可避免在全新的 `OMNITRON_HOME` 卷上因非 TTY 环境而导致首次运行退出；在已挂载托管 Postgres（通过 `OMNITRON_DATABASE_URL` 提供）和 Redis 的情况下，`--no-infra` 会跳过本地 Docker 基础设施的拉起。

### 健康检查路径 {#health-check-path}

针对**对外发布的应用端口**执行检查时，请使用 `/health`——Titan HTTP 传输层会在该路径返回 `200` `{"status":"online"}`。Prometheus 风格的 `/healthz`（纯文本 `200 ok`）仅存在于**守护进程的指标端口**（`9803`）上，且该端口在 `v0.4.48` 中硬编码绑定到回环地址（`127.0.0.1`），因此无法被外部 PaaS 端口检查访问——请务必始终以应用的 `/health` 路由作为目标。开箱即用状态下不提供 `/readyz` 或其他 HTTP 就绪检查路由——如需通过 `customRoutes` 添加，请参阅 [Kubernetes 说明](./kubernetes.md#per-app-deployment)。

### 持久化卷 {#persistent-volume}

将卷挂载到例如 `/var/lib/omnitron`，并将 `OMNITRON_HOME` 设置为相同路径，这样守护进程的状态（PID、SQLite 状态、密钥存储）即可在不占用登录用户 `HOME` 目录的情况下实现持久化。如果不配置持久化卷，每次部署都会启动一个全新的守护进程——对于无状态工作负载这没问题，但重启后会丢失运行时长历史记录和密钥。

### 密钥管理 {#secrets}

始终通过 PaaS 的密钥管理器配置密钥。切勿将其写入 `omnitron.config.ts` 或 `config/default.json`。

### 数据库迁移 {#database-migrations}

大多数 PaaS 都支持“预部署（pre-deploy）”或“发布（release）”命令：

```toml
# Fly.io fly.toml
[deploy]
  release_command = "pnpm omnitron migrate up --config omnitron.migrations.js"

# Railway — separate one-off command
# Render — pre-deploy script in render.yaml
```

在没有守护进程的容器化发布命令中，请独立使用 `omnitron migrate up --config <file>`。该命令在每次部署时、新镜像开始承接流量之前运行一次。

### 扩缩容 {#scaling}

| PaaS | 方式 |
| ---- | --- |
| Fly | `fly scale count N --region X` |
| Railway | 控制台滑块（副本数） |
| Render | 按套餐规格；付费套餐支持自动扩缩容 |

PaaS 层面的扩缩容属于**水平扩缩**（增加 Pod/实例数量）。Omnitron 自身的扩缩容（单个 Pod 内的工作进程池）则在 `defineSystem` 中**按进程**配置——为进程设置 `instances` 并为其提供 `scaling` 配置块（`{ strategy, maxInstances, targetCPU, ... }`）。不存在应用级别的 `scaling` 配置块。

### 日志 {#logs}

各 PaaS 都会收集容器的标准输出（stdout）。生产环境建议：

- **Fly** — 使用 `fly logs` 实时跟踪日志；也可将日志转发至 Datadog/Logtail。
- **Railway** — 在控制台实时查看日志；也可通过 Webhook 转发至外部日志聚合系统。
- **Render** — 在控制台实时查看日志；也可将日志流式传输至 S3/SIEM。

生产环境中请将 `logging.level` 设置为 `'info'`；仅在限时排查问题时才使用 `'debug'`。

## 在单个 PaaS 服务中运行多应用 {#multi-app-on-one-paas-service}

单个 Omnitron 守护进程可以在同一个容器中托管多个 Titan 应用。在 `omnitron.config.ts` 中进行如下配置：

```typescript
export default defineEcosystem({
  apps: [
    { name: 'api',    bootstrap: './apps/api/dist/bootstrap.js' },
    { name: 'worker', bootstrap: './apps/worker/dist/bootstrap.js' },
    { name: 'ws',     bootstrap: './apps/ws/dist/bootstrap.js' },
  ],
  // ...
});
```

然后通过 PaaS 的多端口配置（Fly）或多服务配置（Railway）为每个应用暴露端口。

单容器部署成本更低，但会失去隔离性——所有应用会共享同一个容器的资源。

## PaaS 局限性 {#paas-limitations}

- **文件系统临时性** — 若不显式挂载卷，每次部署都会重置 `~/.omnitron/`。生产环境必须使用持久化卷。
- **PostgreSQL 托管** — 各 PaaS 提供的托管 Postgres 足以应对每秒数百次请求的负载。对于 TB 级数据规模，建议迁移至 AWS RDS / GCP Cloud SQL。
- **算力上限** — PaaS 计费档位会对 CPU / 内存设置上限。重负载业务很快会触及这些限制。
- **集群模式** — Omnitron 的集群与机群（fleet）模式假定守护进程长期运行且地址固定。而 PaaS 经常会将容器重新调度到不同宿主机上。建议改为在每个区域运行单节点守护进程，并配合托管的 Postgres / Redis。

如需更细粒度的控制，请参阅 [Kubernetes](./kubernetes.md) 或[虚拟机上的 Docker Compose](./docker.md)。

## 成本量级估算 {#cost-rough-order}

小型生产环境的月度大致费用如下：

| PaaS | 计算 + 数据库 + Redis | 总计 |
| ---- | ---------------------- | ----- |
| Fly | 共享 CPU，2 GB 内存 + 小型数据库 + 小型 Redis | $30–60 |
| Railway | 入门档 + 数据库 + Redis | $20–50 |
| Render | 标准套餐 + 数据库 + Redis | $50–100 |

实际费用会因流量而有较大差异。PaaS 在每月 $0–$300 的预算区间最具性价比；超出这一区间后，Kubernetes 在成本上会逐渐追平甚至更有优势。

## 另请参阅 {#see-also}

- [Docker Compose](./docker.md) — 单机替代方案
- [Kubernetes](./kubernetes.md) — 当 PaaS 无法满足需求时的进阶方案
- [裸金属部署](./bare-metal.md) — 自有服务器方案
- [配置参考](./../omnitron/configuration.md)
