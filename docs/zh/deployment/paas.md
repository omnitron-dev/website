---
sidebar_position: 4
id: "zh/deployment/paas"
slug: "/zh/docs/deployment/paas"
title: "PaaS 平台（Fly.io / Railway / Render）"
description: "开箱即用的 PaaS 部署方案，助力快速上线生产环境。"
locale: "zh"
canonicalId: "deployment/paas"
canonicalSha256: "4b05caee3b53e204"
---

# PaaS 平台 {#paas}

适用于希望优先追求交付速度而非运维精细控制的场景。
下文介绍三种主流方案，它们的整体流程一致：

1. 推送你的 Dockerfile。
2. 配置环境变量与密钥。
3. 在同一云服务商处开通托管 Postgres 和 Redis。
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
  # lives on port 9803, bound to loopback by default.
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

# Secrets:
fly secrets set JWT_SECRET=$(openssl rand -hex 48)

# Deploy:
fly deploy
```

Fly 会自动从关联的资源中注入 `DATABASE_URL` 和 `REDIS_URL` 环境变量。持久化卷可在多次部署之间保留 `~/.omnitron/`。

对于多区域部署：

```bash
fly scale count 3 --region fra,ams,lhr     # 3 machines, one per region
```

每个区域的机器都会访问本地的 Postgres/Redis（由 Fly 负责跨区复制）。对于 Omnitron 集群模式，请将 `cluster.peers` 设置为 Fly 内部 DNS 名称。

## Railway {#railway}

`railway.json`：

```json
{
  "$schema": "https://railway.app/railway.schema.json",
  "build":   { "builder": "DOCKERFILE" },
  "deploy": {
    "startCommand":         "pnpm omnitron up --foreground",
    "healthcheckPath":      "/health",
    "healthcheckTimeout":   30,
    "restartPolicyType":    "ON_FAILURE",
    "restartPolicyMaxRetries": 10
  }
}
```

Railway 会探测对外发布端口，因此 `healthcheckPath` 必须指向应用 HTTP 传输层上的路由——即 **`/health`**（返回 JSON `{"status":"online"}`），而不是 `/healthz`。`/healthz` 路由仅存在于守护进程单独的指标端口（`9803`）上。

工作流程：

1. 将代码仓库推送至 GitHub。
2. 执行 `railway up` 或通过控制台连接仓库。
3. 从 Railway 模板添加 Postgres 和 Redis（各自一键创建）。
4. 通过控制台设置 `JWT_SECRET`。
5. Railway 会自动识别 Dockerfile 并完成部署。

环境变量（自动注入）：

- `DATABASE_URL` — 来自关联的 Postgres
- `REDIS_URL` — 来自关联的 Redis
- `PORT` — 由 Railway 分配。Omnitron 不会读取 `PORT`；每个进程都在其 `transports.http.port` 中声明了显式端口（例如 `3001`）。请将对外发布端口固定为该端口，或通过你自己设置的环境变量将该端口模板化注入进程配置。

如需持久化卷（用于保存 Omnitron 状态），请在控制台中添加一个 Volume，将其挂载到 `/var/lib/omnitron`，并将 `OMNITRON_HOME` 设置为同一路径，以便守护进程将其状态直接写入该卷中。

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

其余工作均由 Render 自动处理。`generateValue: true` 会在首次部署时自动生成一个 JWT 密钥。

## 跨 PaaS 平台的通用模式 {#common-patterns-across-paas}

### 启动命令 {#boot-command}

始终使用：

```bash
pnpm omnitron up --foreground
```

`--foreground` 会使 Node 保持在前台运行，从而让 PaaS 进程管理器能够监控到正在运行的进程；信号处理则由守护进程接管。

### 健康检查路径 {#health-check-path}

若要针对**对外发布的应用端口**进行检查，请使用 `/health`——Titan HTTP 传输层会在该路径返回 `200` 及 `{"status":"online"}`。Prometheus 风格的 `/healthz`（纯文本 `200 ok`）仅存在于**守护进程的指标端口**（`9803`）上；如果所用 PaaS 支持端口感知检查（如 Fly 的 `[checks]`），可将其指向该端口。开箱即用的配置中不包含 `/readyz` 或其他 HTTP 就绪检查路由——如需通过 `customRoutes` 添加，请参阅 [k8s 说明](./kubernetes.md#per-app-deployment)。

### 持久化卷 {#persistent-volume}

建议挂载一个持久化卷（例如挂载到 `/var/lib/omnitron`），并将 `OMNITRON_HOME` 设置为同一路径，这样既能持久化守护进程的状态（PID、SQLite 状态、密钥存储），又无需更改登录用户的 `HOME`。如果不挂载持久化卷，每次部署都会启动一个全新的守护进程——这对无状态工作负载没有问题，但重启后会丢失运行时长历史记录和密钥。

### 密钥管理 {#secrets}

始终通过 PaaS 的密钥管理器来配置。切勿将密钥写入 `omnitron.config.ts` 或 `config/default.json`。

### 数据库迁移 {#database-migrations}

大多数 PaaS 都支持“预部署（pre-deploy）”或“发布（release）”命令：

```toml
# Fly.io fly.toml
[deploy]
  release_command = "pnpm omnitron migrate up --config omnitron.migrations.js"

# Railway — separate one-off command
# Render — pre-deploy script in render.yaml
```

对于不启动守护进程的容器化发布命令，请使用独立的 `omnitron migrate up --config <file>`。该命令在每次部署时仅运行一次，且在新镜像承接流量之前执行。

### 扩缩容 {#scaling}

| PaaS | 方式 |
| ---- | ---- |
| Fly | `fly scale count N --region X` |
| Railway | 控制台滑块（副本数） |
| Render | 基于套餐方案；付费方案支持自动扩缩容 |

PaaS 层的扩缩容属于**水平扩缩容**（增加更多 Pod/实例）。Omnitron 层的扩缩容（单个 Pod 内的工作进程池）则是在 `defineSystem` 中**按进程**配置的——为进程设置 `instances` 并提供 `scaling` 配置块（`{ strategy, maxInstances, targetCPU, ... }`）。不存在应用级别的 `scaling` 配置块。

### 日志 {#logs}

各个 PaaS 都会聚合容器的标准输出（stdout）。生产环境建议：

- **Fly** — 使用 `fly logs` 实时查看日志；可转发至 Datadog/Logtail。
- **Railway** — 在控制台实时查看日志；可通过 Webhook 转发至外部日志聚合器。
- **Render** — 在控制台实时查看日志；可将日志流导出至 S3/SIEM。

在生产环境中请将 `logging.level` 设置为 `'info'`；仅在限时排查问题时才使用 `'debug'`。

## 在单个 PaaS 服务上运行多应用 {#multi-app-on-one-paas-service}

单个 Omnitron 守护进程可以在同一容器中管理多个 Titan 应用。在 `omnitron.config.ts` 中配置：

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

单容器部署成本更低，但会牺牲隔离性——所有应用将共享同一容器的资源。

## PaaS 平台的局限性 {#paas-limitations}

- **文件系统易失性** — 若未显式挂载持久化卷，每次部署都会重置 `~/.omnitron/`。生产环境必须使用持久化卷。
- **PostgreSQL 托管** — 各 PaaS 提供的托管 Postgres 足以应对每秒数百次请求的负载。对于 TB 级数据量，请迁移至 AWS RDS / GCP Cloud SQL。
- **计算资源上限** — PaaS 计费档位会限制 CPU / 内存上限。高负载工作负载可能会超出这些限制。
- **集群模式** — Omnitron 的集群（cluster）与舰队（fleet）模式假定守护进程长期运行且具有已知地址，而 PaaS 经常会将容器重新调度到不同宿主机上。建议改为在每个区域使用单节点守护进程搭配托管 Postgres / Redis。

如需更精细的控制，请参阅 [Kubernetes](./kubernetes.md) 或[虚拟机上的 Docker Compose](./docker.md)。

## 成本量级估算 {#cost-rough-order}

小型生产部署的月度大致费用如下：

| PaaS | 计算资源 + 数据库 + Redis | 合计 |
| ---- | ------------------------- | ---- |
| Fly | 共享 CPU、2 GB 内存 + 小型数据库 + 小型 Redis | $30–60 |
| Railway | 入门级套餐 + 数据库 + Redis | $20–50 |
| Render | 标准套餐 + 数据库 + Redis | $50–100 |

具体费用因实际流量而异。PaaS 在 $0–$300/月的区间最具优势；超过这一规模后，Kubernetes 在成本上会逐渐更具竞争力。

## 另请参阅 {#see-also}

- [Docker Compose](./docker.md) — 单机替代方案
- [Kubernetes](./kubernetes.md) — 当 PaaS 无法满足需求时的进阶方案
- [裸金属部署](./bare-metal.md) — 自有服务器方案
- [配置说明](./../omnitron/configuration.md)
