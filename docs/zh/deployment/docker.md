---
sidebar_position: 2
id: "zh/deployment/docker"
slug: "/zh/docs/deployment/docker"
title: "Docker Compose 部署"
description: "通过单个 docker-compose 文件部署由 Omnitron 托管的应用栈。"
locale: "zh"
canonicalId: "deployment/docker"
canonicalSha256: "ee450e1374445fe0"
---

# Docker Compose 部署 {#docker-compose}

这是从 `pnpm dev` 迈向“在服务器上运行”的最快路径。适用于预发布环境、单机生产环境、演示环境以及开发环境对齐。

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
      DATABASE_URL: postgres://platform:${DB_PASS}@postgres:5432/platform
      REDIS_URL:    redis://redis:6379
      JWT_SECRET:   ${JWT_SECRET}
      HOME:         /var/lib/omnitron   # daemon state → $HOME/.omnitron
    volumes:
      - omnitron-data:/var/lib/omnitron
    ports:
      - '3001:3001'      # api HTTP (per-app Netron transport)
      - '9801:9801'      # daemon Netron HTTP RPC
    depends_on:
      postgres: { condition: service_healthy }
      redis:    { condition: service_healthy }
    command: ['omnitron', 'up', '--foreground']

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

`omnitron up --foreground` 会让守护进程保持在前台运行，从而使 Docker 的重启策略能够正常生效。

> **Console UI（9800 端口）由守护进程通过 Docker API 自动创建的独立 `omnitron-nginx` 容器提供服务**，而非由守护进程自身直接提供。守护进程自身的端口分别为：`9700`（TCP 舰队 RPC）、`9801`（Netron HTTP RPC）、`9802`（Netron WebSocket）、`9803`（`/metrics` 与 `/healthz`）。Nginx 通过 `host.docker.internal` 将 `9800` 端口代理转发至 `9801/9802`。如果您在该容器内运行守护进程，并希望它能够管理同级的基础设施或 Console 容器，请挂载 Docker 套接字（`/var/run/docker.sock`）并在宿主机上访问守护进程。许多单容器部署方案则会改用 `--no-infra` 运行守护进程，并在前端自行配置 nginx（即下方的 `nginx` 服务）。

## Dockerfile 配置 {#the-dockerfile}

```dockerfile
# Dockerfile
FROM node:22-alpine AS builder
WORKDIR /app

# Install pnpm
RUN corepack enable && corepack prepare pnpm@latest --activate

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

RUN apk add --no-cache tini && corepack enable && corepack prepare pnpm@latest --activate

# Copy built artefacts only
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages      ./packages
COPY --from=builder /app/apps          ./apps
COPY --from=builder /app/omnitron.config.ts ./

# Non-root user
RUN addgroup -S omni && adduser -S omni -G omni && \
    mkdir -p /var/lib/omnitron && chown -R omni:omni /var/lib/omnitron
USER omni

# Daemon state lives under $HOME/.omnitron — point HOME at the volume.
ENV NODE_ENV=production HOME=/var/lib/omnitron
EXPOSE 3001 9801 9802 9803

ENTRYPOINT ['/sbin/tini', '--']
CMD ['pnpm', 'omnitron', 'up', '--foreground']
```

关键设计选择：

- **多阶段构建**：将构建产物留在 builder 阶段；使运行时镜像保持精简（约 150 MB）。
- **`tini` 作为 PID 1**：回收派生工作进程产生的僵尸进程；并正确地将信号转发给守护进程。
- **非 root 用户**：标准的安全加固实践。
- **运行时不执行 `npm install`**：保证镜像行为的可预测性。

## `.env` 文件 {#env-file}

```bash
# .env (gitignored)
DB_PASS=$(openssl rand -hex 32)
JWT_SECRET=$(openssl rand -hex 48)
```

`docker compose` 会自动从工作目录加载 `.env` 文件。在实际部署中，请从密钥管理器获取敏感信息，并在容器启动时作为环境变量注入。

## 数据卷 {#volumes}

三个持久化数据卷：

| 数据卷 | 挂载路径 | 用途 |
| ------ | -------- | ---- |
| `pg-data` | `/var/lib/postgresql/data` | Postgres 数据 |
| `redis-data` | `/data` | Redis 快照 |
| `omnitron-data` | `/var/lib/omnitron` | 守护进程状态（`$HOME/.omnitron`）：位于 `data/daemon-state.db` 的 SQLite 状态库、密钥与日志 |

**请定期备份 `pg-data`** —— 这是唯一丢失后会导致灾难性后果的数据卷，其余数据卷均可重建。

```bash
# Backup
docker compose exec postgres pg_dumpall -U platform > backup.sql

# Or use the built-in:
docker compose exec app omnitron backup create
```

## 构建与发布 {#build--ship}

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

应用容器的 compose `healthcheck` 配置如下：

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

当守护进程可访问时，`omnitron ping` 会返回 0。

## 日志管理 {#logging}

应用日志输出到 stdout（pino JSON 格式）；compose 会将其转发到配置的日志驱动：

```yaml
services:
  app:
    logging:
      driver: 'json-file'
      options:
        max-size: '50m'
        max-file: '10'
```

在生产环境中，可通过 Docker 日志驱动将日志发送至 Loki / Datadog / Cloudwatch：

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

`docker compose up` 会将其作为软限制处理；`docker swarm deploy` 则会强制执行这些限制。

## 更新应用栈 {#updating-the-stack}

单宿主机上的零停机滚动更新：

```bash
# Pull the new image:
docker compose pull app

# Recreate just the app container (DB + Redis stay up):
docker compose up -d --no-deps app
```

若要实现真正的零停机更新，请在容器内使用 `omnitron reload` 运行守护进程，而不是直接重启容器：

```bash
docker compose exec app omnitron reload
```

该方式之所以有效，是因为重载操作仅在运行中的守护进程内部轮换工作进程，而无需重启容器。

## 开发环境 Compose {#compose-for-dev}

使用独立的 `docker-compose.dev.yml`：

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

启动命令：

```bash
docker compose -f docker-compose.dev.yml up -d
pnpm dev                                # app runs on host
```

## 本方案未涵盖的能力 {#what-this-doesnt-give-you}

- **多宿主机部署** —— 如需此能力，请使用 `docker swarm deploy` 或迁移至 Kubernetes。
- **基于 CPU/内存指标的单应用自动扩缩容** —— Omnitron 的自动扩缩容运行在守护进程内部，而非容器级别。
- **托管 TLS / DNS** —— 请在前端接入 nginx-proxy / Caddy / Traefik，或使用托管负载均衡器。
- **多区域部署** —— 请按区域分别部署，并通过 DNS 或 Omnitron 集群模式进行协调。

有关这些高级特性，请参阅 [Kubernetes](./kubernetes.md) 或 [集群与舰队](./../omnitron/cluster.md)。

## 另请参阅 {#see-also}

- [部署概览](./index.md)
- [最佳实践](./../omnitron/best-practices.md)
- [配置](./../omnitron/configuration.md) — `omnitron.config.ts` 参考文档
