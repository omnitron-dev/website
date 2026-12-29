---
sidebar_position: 4
id: "zh/deployment/paas"
slug: "/zh/docs/deployment/paas"
title: "PaaS 部署（Fly.io / Railway / Render）"
description: "面向快速上线的开箱即用 PaaS 部署方案。"
locale: "zh"
canonicalId: "deployment/paas"
canonicalSha256: "2fcde1f43b020586"
---

# PaaS 部署 {#paas}

适用于追求交付速度而非精细运维控制的场景。
下文介绍三种主流方案，它们的流程基本一致：

1. 推送你的 Dockerfile。
2. 配置环境变量与密钥。
3. 在同一云服务商处开通托管 Postgres 和 Redis。
4. 完成部署。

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

Fly 会从关联的资源中自动注入 `DATABASE_URL` 和 `REDIS_URL` 环境变量。持久化卷可在多次部署之间保留 `~/.omnitron/` 目录。

如需多区域部署：

```bash
fly scale count 3 --region fra,ams,lhr     # 3 machines, one per region
```

每个区域的实例都会连接本地的 Postgres/Redis（由 Fly 负责跨区复制）。对于 Omnitron 集群模式，请配置以 PostgreSQL 为权威协调源的机制（设置 `cluster.discovery: 'postgres'`、`clusterId`、`recipientId`，并将 `OMNITRON_CLUSTER_DATABASE_URL` 指向可写主库——不再支持旧版 `cluster.peers` 投票机制；参见[集群](../omnitron/cluster.md)）。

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

Railway 会探测对外暴露的端口，因此 `healthcheckPath` 必须指向应用 HTTP 传输层的路由——即 **`/health`**（返回 JSON `{"status":"online"}`），而不是 `/healthz`。`/healthz` 路由仅存在于守护进程独立的指标端口（`9803`）上。

工作流：

1. 将代码仓库推送至 GitHub。
2. 运行 `railway up` 或通过控制台连接仓库。
3. 从 Railway 模板中一键添加 Postgres 和 Redis。
4. 在控制台中设置 `JWT_SECRET`。
5. Railway 会自动识别 Dockerfile 并完成部署。

环境变量（自动注入）：

- `DATABASE_URL` — 来自关联的 Postgres 实例
- `REDIS_URL` — 来自关联的 Redis 实例
- `PORT` — 由 Railway 分配。Omnitron 不会读取 `PORT`；每个进程都在各自的 `transports.http.port` 中显式声明端口（例如 `3001`）。请将对外发布的端口固定为该端口，或通过自定义的环境变量将端口模板化注入进程配置。

如需使用持久化卷保存 Omnitron 状态，请在控制台中添加一个 Volume，将其挂载到 `/var/lib/omnitron`，并将 `OMNITRON_HOME` 设置为同一路径，这样守护进程就会直接将状态写入该卷。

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

其余步骤由 Render 自动处理。`generateValue: true` 会在首次部署时自动生成 JWT 密钥。

## PaaS 通用模式 {#common-patterns-across-paas}

### 启动命令 {#boot-command}

始终使用：

```bash
pnpm omnitron up --foreground
```

`--foreground` 使 Node 保持在前台运行，以便 PaaS 监控器能够检测到存活的进程；信号处理则由守护进程接管。

### 健康检查路径 {#health-check-path}

针对**对外发布的应用端口**进行健康检查时，请使用 `/health`——Titan HTTP 传输层会在该路径返回 `200` `{"status":"online"}`。Prometheus 风格的 `/healthz`（纯文本 `200 ok`）仅存在于**守护进程的指标端口**（`9803`）上；如果所使用的 PaaS 支持指定端口的检查（例如 Fly 的 `[checks]`），可以将其指向该端口。平台默认不提供 `/readyz` 或 HTTP 就绪检查路由——如需通过 `customRoutes` 添加，请参阅 [Kubernetes 部署说明](./kubernetes.md#per-app-deployment)。

### 持久化卷 {#persistent-volume}

将卷挂载到例如 `/var/lib/omnitron`，并将 `OMNITRON_HOME` 设置为同一路径，这样守护进程的状态（PID、SQLite 状态库、密钥存储）就能在不复用登录用户 `HOME` 目录的情况下持久化保存。如果不配置持久化卷，每次部署都会启动一个全新的守护进程——这对无状态工作负载没有问题，但重启后会丢失运行时长记录和密钥。

### 密钥管理 {#secrets}

始终通过 PaaS 的密钥管理器来配置密钥。切勿将其写入 `omnitron.config.ts` 或 `config/default.json` 中。

### 数据库迁移 {#database-migrations}

大多数 PaaS 都支持“预部署（pre-deploy）”或“发布（release）”命令：

```toml
# Fly.io fly.toml
[deploy]
  release_command = "pnpm omnitron migrate up --config omnitron.migrations.js"

# Railway — separate one-off command
# Render — pre-deploy script in render.yaml
```

对于不启动守护进程的容器化发布命令，请使用独立的 `omnitron migrate up --config <file>`。该命令在每次部署时、新镜像开始接收流量之前执行一次。

### 扩缩容 {#scaling}

| PaaS | 方式 |
| ---- | --- |
| Fly | `fly scale count N --region X` |
| Railway | 控制台滑块（副本数） |
| Render | 按套餐规格；付费套餐支持自动扩缩容 |

PaaS 层面的扩缩容属于**水平扩展**（增加实例/Pod 数量）。而 Omnitron 层面的扩缩容（单个 Pod 内的工作进程池）是在 `defineSystem` 中**按进程**配置的——为进程设置 `instances`，并为其添加 `scaling` 配置块（`{ strategy, maxInstances, targetCPU, ... }`）。不存在应用级别的 `scaling` 配置块。

### 日志 {#logs}

各 PaaS 平台都会聚合容器的标准输出（stdout）。生产环境建议：

- **Fly** — 使用 `fly logs` 实时查看日志；可转发至 Datadog 或 Logtail。
- **Railway** — 在控制台实时查看日志；通过 Webhook 推送至外部日志聚合服务。
- **Render** — 在控制台实时查看日志；将日志流输出至 S3 或 SIEM。

生产环境请将 `logging.level` 设为 `'info'`；仅在限时排查问题时临时使用 `'debug'`。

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

然后通过 PaaS 的多端口配置（Fly）或多服务配置（Railway）为各个应用暴露端口。

单容器部署成本更低，但会牺牲隔离性——所有应用共享同一容器的资源。

## PaaS 的局限性 {#paas-limitations}

- **文件系统临时性** — 如果没有显式挂载卷，每次部署都会重置 `~/.omnitron/`。生产环境必须配置持久化卷。
- **PostgreSQL 托管规模** — 各 PaaS 提供的托管 Postgres 足以支撑每秒数百次请求。当数据达到 TB 级别时，建议迁移至 AWS RDS 或 GCP Cloud SQL。
- **算力上限** — PaaS 计费套餐对 CPU 和内存设有上限，高负载业务会很快触及瓶颈。
- **集群模式限制** — Omnitron 的集群（cluster）与舰队（fleet）模式假设守护进程长期稳定运行且拥有已知地址，而 PaaS 经常会将容器重新调度到不同宿主机上。建议改为在每个区域运行单节点守护进程，并配合托管的 Postgres / Redis 使用。

如果需要更精细的控制，请参阅 [Kubernetes](./kubernetes.md) 或[在虚拟机上使用 Docker Compose](./docker.md)。

## 成本估算参考 {#cost-rough-order}

小型生产环境的月度大致费用：

| PaaS | 计算资源 + 数据库 + Redis | 总计 |
| ---- | ---------------------- | ----- |
| Fly | 共享 CPU、2 GB 内存 + 小型数据库 + 小型 Redis | $30–60 |
| Railway | 入门级套餐 + 数据库 + Redis | $20–50 |
| Render | 标准套餐 + 数据库 + Redis | $50–100 |

实际费用会随流量规模产生较大波动。PaaS 在每月 $0–$300 的区间内最具性价比；超出该范围后，Kubernetes 在成本上会更具优势。

## 另请参阅 {#see-also}

- [Docker Compose](./docker.md) — 单机部署替代方案
- [Kubernetes](./kubernetes.md) — 当业务规模超出 PaaS 承载能力时
- [裸金属部署](./bare-metal.md) — 自建服务器方案
- [配置参考](./../omnitron/configuration.md)
