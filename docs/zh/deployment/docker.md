---
sidebar_position: 2
id: "zh/deployment/docker"
slug: "/zh/docs/deployment/docker"
title: "Docker Compose 部署"
description: "通过单个 docker-compose 文件部署由 Omnitron 托管的应用栈。"
locale: "zh"
canonicalId: "deployment/docker"
canonicalSha256: "e62d957f61d2eab9"
---

# Docker Compose 部署 {#docker-compose}

这是从 `pnpm dev` 迈向“在服务器上运行”的最快路径。适用于预发布环境、单机生产环境、演示环境以及与开发环境保持一致的场景。

## 最小化 Compose 文件 {#the-minimal-compose-file}

```yaml
# docker-compose.yml
version: '3.9'

services:
  app:
    image: my-platform:latest
    restart: unless-stopped
    environment:
      NODE_ENV: production
      DATABASE_URL:          postgres://platform:${DB_PASS}@postgres:5432/platform
      OMNITRON_DATABASE_URL: postgres://platform:${DB_PASS}@postgres:5432/platform
      REDIS_URL:             redis://redis:6379
      JWT_SECRET:            ${JWT_SECRET}
      OMNITRON_HOME:         /var/lib/omnitron   # persistent controller state directory
    volumes:
      - omnitron-data:/var/lib/omnitron
    ports:
      - '3001:3001'      # api HTTP (per-app Netron transport)
      # Daemon RPC (9801) binds 127.0.0.1 by default; only publish '9801:9801'
      # after rotating the seeded admin password and setting "host": "0.0.0.0"
      # in /var/lib/omnitron/config.json.
    depends_on:
      postgres: { condition: service_healthy }
      redis:    { condition: service_healthy }
    command: ['pnpm', 'omnitron', 'up', '--foreground', '--master', '--no-infra']

  postgres:
    image: postgres:16-alpine
    restart: unless-stopped
    environment:
      POSTGRES_USER:     platform
      POSTGRES_PASSWORD: ${DB_PASS}
      POSTGRES_DB:       platform
    volumes:
      - pg-data:/var/lib/postgresql/data
    healthcheck:
      test:     ['CMD', 'pg_isready', '-U', 'platform']
      interval: 10s
      timeout:  5s
      retries:  5

  redis:
    image: redis:7-alpine
    restart: unless-stopped
    command: redis-server --maxmemory 256mb --maxmemory-policy allkeys-lru
    volumes:
      - redis-data:/data
    healthcheck:
      test:     ['CMD', 'redis-cli', 'ping']
      interval: 10s
      timeout:  5s
      retries:  5

  nginx:
    image: nginx:alpine
    restart: unless-stopped
    ports:
      - '80:80'
      - '443:443'
    volumes:
      - ./infra/nginx/nginx.conf:/etc/nginx/nginx.conf:ro
      - ./infra/nginx/certs:/etc/nginx/certs:ro
    depends_on:
      - app

volumes:
  pg-data:
  redis-data:
  omnitron-data:
```

`omnitron up --foreground` 会让守护进程保持附着在容器前台运行，从而使 Docker 的重启策略生效。

> **控制台 UI（端口 9800）由守护进程通过 Docker API 调度的独立
> `omnitron-nginx` 容器提供服务**，而非由守护进程自身直接提供。守护进程自身开放的
> 端口包括：`9700`（TCP 集群 RPC）、`9801`（Netron HTTP RPC）、
> `9802`（Netron WebSocket）以及 `9803`（`/metrics` + `/healthz`）。
> Nginx 会通过 `host.docker.internal` 将 `9800` 端口代理到 `9801/9802`。如果您
> 在此容器内运行守护进程并希望由它来管理同级的基础设施/控制台容器，请挂载
> Docker 套接字（`/var/run/docker.sock`）并在宿主机上访问守护进程。许多
> 单容器部署方案则会改用 `--no-infra` 参数运行守护进程，并在其前端自行配置
> nginx（即下文中的 `nginx` 服务）。

## Dockerfile 配置 {#the-dockerfile}

```dockerfile
# Dockerfile
# `@omnitron-dev/omnitron` requires Node.js >=22.14.0 (on 22.x) or >=23.6.0.
FROM node:22-alpine AS builder
WORKDIR /app

# Install the pinned workspace pnpm version (or rely on package.json "packageManager")
RUN corepack enable && corepack prepare pnpm@12.31.0 --activate

# Copy manifests for cache efficiency
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY packages packages
COPY apps     apps
COPY omnitron.config.ts ./

# Install + build
RUN pnpm install --frozen-lockfile
RUN pnpm build

# ---- Runtime stage ----
FROM node:22-alpine
WORKDIR /app

RUN apk add --no-cache tini && corepack enable && corepack prepare pnpm@12.31.0 --activate

# Copy built artefacts and workspace manifests (required by `pnpm omnitron`)
COPY --from=builder /app/package.json ./
COPY --from=builder /app/pnpm-workspace.yaml ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages      ./packages
COPY --from=builder /app/apps          ./apps
COPY --from=builder /app/omnitron.config.ts ./

# Non-root user
RUN addgroup -S omni && adduser -S omni -G omni && \
    mkdir -p /var/lib/omnitron && chown -R omni:omni /var/lib/omnitron
USER omni

# Point OMNITRON_HOME at the persistent volume (never repurpose login HOME).
ENV NODE_ENV=production OMNITRON_HOME=/var/lib/omnitron
EXPOSE 3001 9801 9802 9803

ENTRYPOINT ["/sbin/tini", "--"]
CMD ["pnpm", "omnitron", "up", "--foreground", "--master", "--no-infra"]
```

关键设计选择：

- **多阶段构建**：构建产物留在 builder 阶段中，运行时镜像保持小巧（约 150 MB）。
- **`tini` 作为 PID 1**：回收派生工作进程产生的僵尸进程，并将信号正确转发给守护进程。
- **非 root 用户**：标准的容器安全加固做法。
- **运行时不执行 `npm install`**：确保镜像行为可预测。

## `.env` 文件 {#env-file}

在 Shell 中生成随机密钥，并将字面量值写入 `.env` 文件（Docker Compose **不会**在
`.env` 文件中执行 `$(...)` Shell 命令替换——如果将 `$(openssl ...)` 直接写入
`.env`，系统会把该命令字符串本身当作密码）：

```bash
# Run once in your shell to create a gitignored .env with real random values:
umask 077
printf 'DB_PASS=%s\nJWT_SECRET=%s\n' \
  "$(openssl rand -hex 32)" \
  "$(openssl rand -hex 48)" > .env
```

`docker compose` 会自动加载工作目录中的 `.env` 文件。
在实际生产部署中，建议从密钥管理器中读取密钥，并在容器启动时作为环境变量注入。

## 数据卷 {#volumes}

包含三个持久化数据卷：

| 数据卷 | 挂载路径 | 用途 |
| ------ | ----- | ------- |
| `pg-data` | `/var/lib/postgresql/data` | Postgres 数据 |
| `redis-data` | `/data` | Redis 快照 |
| `omnitron-data` | `/var/lib/omnitron` | 守护进程状态（`OMNITRON_HOME`）：位于 `data/daemon-state.db` 的 SQLite 状态库、密钥与日志 |

**请定期备份 `pg-data`**——它是唯一丢失后会造成灾难性后果的数据卷，其余数据卷均可重新构建。

```bash
# Backup
docker compose exec postgres pg_dumpall -U platform > backup.sql

# Or use the built-in:
docker compose exec app pnpm omnitron backup create
```

## 构建与交付 {#build--ship}

```bash
# Build local:
docker compose build

# Tag + push to a registry:
docker build -t registry.example.com/platform:$(git rev-parse --short HEAD) .
docker push registry.example.com/platform:$(git rev-parse --short HEAD)

# Deploy on the target host:
ssh server "cd /srv/platform && docker compose pull && docker compose up -d"
```

## 健康检查 {#health-checks}

应用容器的 Compose `healthcheck` 配置如下：

```yaml
services:
  app:
    healthcheck:
      test:         ['CMD', 'pnpm', 'omnitron', 'ping']
      interval:     30s
      timeout:      10s
      retries:      3
      start_period: 30s     # grace for cold start
```

当守护进程可达时，`omnitron ping` 会返回 0。

## 日志 {#logging}

应用日志会输出到 stdout（pino JSON 格式），由 Compose 转发给其日志驱动：

```yaml
services:
  app:
    logging:
      driver: 'json-file'
      options:
        max-size: '50m'
        max-file: '10'
```

在生产环境中，可通过 Docker 日志驱动将日志发送至 Loki / Datadog / CloudWatch：

```yaml
services:
  app:
    logging:
      driver: 'loki'
      options:
        loki-url: 'https://loki.example.com/loki/api/v1/push'
```

## 资源限制 {#resource-limits}

```yaml
services:
  app:
    deploy:
      resources:
        limits:
          cpus:   '2.0'
          memory: 2G
        reservations:
          cpus:   '0.5'
          memory: 512M
```

`docker compose up` 会将这些配置作为软限制处理；而 `docker swarm deploy`
则会对其进行硬性强制限制。

## 更新应用栈 {#updating-the-stack}

单机环境下的零停机滚动更新：

```bash
# Pull the new image:
docker compose pull app

# Recreate just the app container (DB + Redis stay up):
docker compose up -d --no-deps app
```

若需在不重启容器的情况下实现工作进程的零停机替换，可针对特定的 bootstrap 模式
应用执行 `omnitron reload <app>`：

```bash
docker compose exec app pnpm omnitron reload my-api
```

传入具体的 `<app>` 会调用 `reloadApp`，对于 bootstrap 模式的应用会执行工作进程
滚动重载（在多实例池间实现零停机流量排空），而在 classic 模式下则会回退为标准重启。
如果省略 `<app>`（或传入 `all`），则会调用 `restartAll()`，直接重启所有应用而非执行
滚动重载。

## 开发环境 Compose 配置 {#compose-for-dev}

单独创建一个 `docker-compose.dev.yml`：

```yaml
version: '3.9'

services:
  postgres:
    extends:
      file: docker-compose.yml
      service: postgres
    ports:
      - '5432:5432'      # expose to host for psql

  redis:
    extends:
      file: docker-compose.yml
      service: redis
    ports:
      - '6379:6379'

# No 'app' service — run the app locally via `pnpm dev`
```

启动：

```bash
docker compose -f docker-compose.dev.yml up -d
pnpm dev                                # app runs on host
```

## 该方案未涵盖的能力 {#what-this-doesnt-give-you}

- **多主机编排**——如需此能力，请使用 `docker swarm deploy` 或迁移至
  Kubernetes。
- **基于 CPU/内存指标的单应用自动扩缩容**——Omnitron 的自动扩缩容机制运行在
  守护进程内部，而非容器层级。
- **托管 TLS / DNS**——需在前端自行部署 nginx-proxy / Caddy / Traefik，
  或使用托管负载均衡器。
- **多区域部署**——请按区域分别部署，并通过 DNS 或 Omnitron 集群模式进行协调。

如需了解这些高级特性，请参阅 [Kubernetes](./kubernetes.md) 或
[集群与舰队](./../omnitron/cluster.md)。

## 另请参阅 {#see-also}

- [部署概览](./index.md)
- [最佳实践](./../omnitron/best-practices.md)
- [配置说明](./../omnitron/configuration.md) — `omnitron.config.ts` 参考文档
