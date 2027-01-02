---
sidebar_position: 2
id: "zh-tw/deployment/docker"
slug: "/zh-tw/docs/deployment/docker"
title: "Docker Compose 部署"
description: "透過單一 docker-compose 檔案部署由 Omnitron 監管的堆疊。"
locale: "zh-tw"
canonicalId: "deployment/docker"
canonicalSha256: "e62d957f61d2eab9"
---

# Docker Compose 部署 {#docker-compose}

從 `pnpm dev` 邁向「在伺服器上運行」的最快途徑。適合預備環境（staging）、單一主機正式環境、展示環境，以及與開發環境保持一致的部署情境。

## 最小化 Compose 檔案 {#the-minimal-compose-file}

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

`omnitron up --foreground` 會讓守護行程（daemon）保持在容器前景執行，使 Docker 的重啟原則能正常運作。

> **Console UI（連接埠 9800）是由守護行程透過 Docker API 佈建的獨立
> `omnitron-nginx` 容器所提供服務**，而非由守護行程本身直接提供。守護行程自身的
> 連接埠為：`9700`（TCP 叢集 RPC）、`9801`（Netron HTTP RPC）、
> `9802`（Netron WebSocket）、`9803`（`/metrics` + `/healthz`）。
> Nginx 會透過 `host.docker.internal` 將 `9800 → 9801/9802` 進行反向代理。若您在此
> 容器內執行守護行程，並希望它能管理同層的基礎設施／Console 容器，請掛載 Docker
> socket（`/var/run/docker.sock`）並從主機連線至守護行程。許多單一容器部署則會改以
> `--no-infra` 執行守護行程，並在前端搭配自訂的 nginx（即下方的 `nginx` 服務）。

## Dockerfile {#the-dockerfile}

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

關鍵設計選擇：

- **多階段建置（Multi-stage）**：建置產物留在 builder 階段；執行時期映像檔維持精簡（約 150 MB）。
- **`tini` 作為 PID 1**：回收分叉工作行程產生的殭屍行程；並正確將訊號轉發給守護行程。
- **非 root 使用者**：標準安全性強化措施。
- **執行時期不執行 `npm install`**：確保映像檔行為可預測。

## `.env` 檔案 {#env-file}

請在您的 shell 中產生隨機密鑰，並將實際值寫入 `.env`（Docker Compose **不會**在 `.env` 檔案中執行 `$(...)` shell 指令替換——若將 `$(openssl ...)` 放入 `.env`，會直接把該指令字串當作您的密碼）：

```bash
# Run once in your shell to create a gitignored .env with real random values:
umask 077
printf 'DB_PASS=%s\nJWT_SECRET=%s\n' \
  "$(openssl rand -hex 32)" \
  "$(openssl rand -hex 48)" > .env
```

`docker compose` 會自動從工作目錄載入 `.env`。在實際正式部署中，請從密鑰管理系統（secret manager）取得密鑰，並在容器啟動時以環境變數形式注入。

## 磁碟區 {#volumes}

三個永續性磁碟區：

| 磁碟區 | 掛載路徑 | 用途 |
| ------ | -------- | ---- |
| `pg-data` | `/var/lib/postgresql/data` | Postgres 資料 |
| `redis-data` | `/data` | Redis 快照 |
| `omnitron-data` | `/var/lib/omnitron` | 守護行程狀態（`OMNITRON_HOME`）：位於 `data/daemon-state.db` 的 SQLite 狀態、密鑰、日誌 |

**請定期備份 `pg-data`**——這是唯一遺失後將造成災難性後果的磁碟區。其餘磁碟區皆可重建。

```bash
# Backup
docker compose exec postgres pg_dumpall -U platform > backup.sql

# Or use the built-in:
docker compose exec app pnpm omnitron backup create
```

## 建置與發佈 {#build--ship}

```bash
# Build local:
docker compose build

# Tag + push to a registry:
docker build -t registry.example.com/platform:$(git rev-parse --short HEAD) .
docker push registry.example.com/platform:$(git rev-parse --short HEAD)

# Deploy on the target host:
ssh server "cd /srv/platform && docker compose pull && docker compose up -d"
```

## 健康檢查 {#health-checks}

應用程式容器的 compose `healthcheck` 設定：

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

當守護行程可連線時，`omnitron ping` 會回傳 0。

## 日誌紀錄 {#logging}

應用程式日誌會輸出至 stdout（pino JSON 格式）；compose 會將其轉發至設定的日誌驅動程式（logging driver）：

```yaml
services:
  app:
    logging:
      driver: 'json-file'
      options:
        max-size: '50m'
        max-file: '10'
```

正式環境中，可透過 Docker 日誌驅動程式將日誌傳送至 Loki / Datadog / Cloudwatch：

```yaml
services:
  app:
    logging:
      driver: 'loki'
      options:
        loki-url: 'https://loki.example.com/loki/api/v1/push'
```

## 資源限制 {#resource-limits}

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

`docker compose up` 會將這些設定視為軟性限制（soft limits）；`docker swarm deploy` 則會強制執行這些限制。

## 更新堆疊 {#updating-the-stack}

在單一主機上進行零停機時間滾動更新：

```bash
# Pull the new image:
docker compose pull app

# Recreate just the app container (DB + Redis stay up):
docker compose up -d --no-deps app
```

若要在不重啟容器的情況下進行零停機時間工作行程替換，請使用 `omnitron reload <app>` 指定特定的 bootstrap 模式應用程式：

```bash
docker compose exec app pnpm omnitron reload my-api
```

傳入特定的 `<app>` 會呼叫 `reloadApp`，針對 bootstrap 模式的應用程式執行工作行程滾動重載（在多實例集區中進行零停機時間排空），而在傳統（classic）模式下則會退回為標準重啟。若省略 `<app>`（或傳入 `all`），則會呼叫 `restartAll()`，重啟所有應用程式而非執行滾動重載。

## 開發環境專用 Compose {#compose-for-dev}

獨立的 `docker-compose.dev.yml`：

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

啟動方式：

```bash
docker compose -f docker-compose.dev.yml up -d
pnpm dev                                # app runs on host
```

## 本方案未涵蓋的項目 {#what-this-doesnt-give-you}

- **多主機（Multi-host）**——若有此需求，請改用 `docker swarm deploy` 或遷移至 Kubernetes。
- **依 CPU／記憶體指標進行的個別應用程式自動擴縮**——Omnitron 的自動擴縮器運作於守護行程內部，而非容器層級。
- **託管式 TLS / DNS**——請在前端自行配置 nginx-proxy / Caddy / Traefik，或使用託管式負載平衡器（LB）。
- **多區域（Multi-region）**——請依區域分別部署，並透過 DNS 或 Omnitron 叢集模式進行協調。

針對上述進階需求，請參閱 [Kubernetes](./kubernetes.md) 或[叢集與機群（Cluster + Fleet）](./../omnitron/cluster.md)。

## 延伸閱讀 {#see-also}

- [部署概觀](./index.md)
- [最佳實務](./../omnitron/best-practices.md)
- [組態設定](./../omnitron/configuration.md) — `omnitron.config.ts` 參考手冊
