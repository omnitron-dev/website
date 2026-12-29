---
sidebar_position: 2
id: "zh-tw/deployment/docker"
slug: "/zh-tw/docs/deployment/docker"
title: "Docker Compose 部署"
description: "以單一 docker-compose 檔案部署由 Omnitron 監管的堆疊。"
locale: "zh-tw"
canonicalId: "deployment/docker"
canonicalSha256: "eb509357022846fe"
---

# Docker Compose 部署 {#docker-compose}

從 `pnpm dev` 到「在伺服器上運行」的最快途徑。適用於預備環境（staging）、單主機正式環境、展示環境，以及與開發環境保持一致的配置。

## 精簡版 compose 檔案 {#the-minimal-compose-file}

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
      JWT_SECRET:    ${JWT_SECRET}
      OMNITRON_HOME: /var/lib/omnitron   # persistent controller state directory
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

`omnitron up --foreground` 會讓守護行程（daemon）保持在容器的前景執行，使 Docker 的重新啟動原則得以正常運作。

> **Console UI（連接埠 9800）是由守護行程透過 Docker API 佈建的獨立 `omnitron-nginx` 容器提供服務**，而非由守護行程本身提供。守護行程自身的連接埠為：`9700`（TCP 叢集 RPC）、`9801`（Netron HTTP RPC）、`9802`（Netron WebSocket）、`9803`（`/metrics` + `/healthz`）。Nginx 會透過 `host.docker.internal` 將 `9800 → 9801/9802` 進行代理轉發。如果您在此容器內執行守護行程，並希望它管理同級的基礎架構／Console 容器，請掛載 Docker socket（`/var/run/docker.sock`）並於主機上連線至守護行程。許多單容器部署則改以 `--no-infra` 執行守護行程，並在其前端搭配自有的 nginx（即下方的 `nginx` 服務）。

## Dockerfile 檔案 {#the-dockerfile}

```dockerfile
# Dockerfile
# `@omnitron-dev/omnitron` requires Node.js >=22.14.0 (on 22.x) or >=23.6.0.
FROM node:22-alpine AS builder
WORKDIR /app

# Install the pinned workspace pnpm version (or rely on package.json "packageManager")
RUN corepack enable && corepack prepare pnpm@12.16.1 --activate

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

RUN apk add --no-cache tini && corepack enable && corepack prepare pnpm@12.16.1 --activate

# Copy built artefacts only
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
CMD ["pnpm", "omnitron", "up", "--foreground"]
```

關鍵設計選擇：

- **多階段建置（Multi-stage）**：建置產物保留在 builder 階段；執行時期映像檔維持精簡（約 150 MB）。
- **`tini` 作為 PID 1**：回收衍生背景工作行程（forked workers）產生的殭屍行程；並正確將訊號轉發給守護行程。
- **非 root 使用者**：標準的系統強化（hardening）作法。
- **執行時期不執行 `npm install`**：確保映像檔行為可預測。

## `.env` 檔案 {#env-file}

在 shell 中產生隨機密鑰並將字面值寫入 `.env`（Docker Compose **不會**在 `.env` 檔案中執行 `$(...)` shell 命令替換——將 `$(openssl ...)` 放入 `.env` 會把該命令字串字面直接設為您的密碼）：

```bash
# Run once in your shell to create a gitignored .env with real random values:
umask 077
printf 'DB_PASS=%s\nJWT_SECRET=%s\n' \
  "$(openssl rand -hex 32)" \
  "$(openssl rand -hex 48)" > .env
```

`docker compose` 會自動從工作目錄載入 `.env`。在實際部署時，請從密鑰管理員（secret manager）取得設定，並在容器啟動時以環境變數注入。

## 磁碟區 {#volumes}

三個持續性磁碟區：

| 磁碟區 | 掛載路徑 | 用途 |
| ------ | ----- | ------- |
| `pg-data` | `/var/lib/postgresql/data` | Postgres 資料 |
| `redis-data` | `/data` | Redis 快照 |
| `omnitron-data` | `/var/lib/omnitron` | 守護行程狀態（`OMNITRON_HOME`）：位於 `data/daemon-state.db` 的 SQLite 狀態、密鑰、日誌 |

**請定期備份 `pg-data`**——這是唯一遺失後會造成災難性後果的磁碟區。其餘資料皆可重新建立。

```bash
# Backup
docker compose exec postgres pg_dumpall -U platform > backup.sql

# Or use the built-in:
docker compose exec app omnitron backup create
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

## 日誌記錄 {#logging}

應用程式日誌會輸出至 stdout（pino JSON 格式）；compose 會將其轉發至所設定的日誌驅動程式：

```yaml
services:
  app:
    logging:
      driver: 'json-file'
      options:
        max-size: '50m'
        max-file: '10'
```

在正式環境中，可透過 docker 日誌驅動程式將日誌傳送至 Loki / Datadog / Cloudwatch：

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

`docker compose up` 會將這些設定視為軟性限制（soft limits）；`docker swarm deploy` 則會強制執行。

## 更新堆疊 {#updating-the-stack}

在單一主機上進行零停機滾動更新：

```bash
# Pull the new image:
docker compose pull app

# Recreate just the app container (DB + Redis stay up):
docker compose up -d --no-deps app
```

若要在不重新啟動容器的情況下進行零停機的背景工作行程（worker）替換，請針對特定 bootstrap 模式的應用程式執行 `omnitron reload <app>`：

```bash
docker compose exec app omnitron reload my-api
```

傳入特定的 `<app>` 會呼叫 `reloadApp`，針對 bootstrap 模式的應用程式執行滾動式背景工作行程重新載入（在多執行個體集區間進行零停機排空連線），並在傳統模式下退回為標準重新啟動。省略 `<app>`（或傳入 `all`）則會呼叫 `restartAll()`，重新啟動所有應用程式而非執行滾動重新載入。

## 開發用 Compose {#compose-for-dev}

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

啟動：

```bash
docker compose -f docker-compose.dev.yml up -d
pnpm dev                                # app runs on host
```

## 本方案未提供的功能 {#what-this-doesnt-give-you}

- **多主機部署** —— 若有此需求，請使用 `docker swarm deploy` 或遷移至 Kubernetes。
- **依據 CPU／記憶體指標進行的個別應用程式自動擴展（autoscaling）** —— Omnitron 的自動擴展機制運作於守護行程內部，而非容器層級。
- **代管式 TLS／DNS** —— 請在前端自行搭配 nginx-proxy / Caddy / Traefik，或使用代管式負載平衡器（LB）。
- **跨區域部署（Multi-region）** —— 請依區域分別部署；並透過 DNS 或 Omnitron 叢集模式進行協調。

相關說明請參閱 [Kubernetes](./kubernetes.md) 或 [叢集與機群（Cluster + Fleet）](./../omnitron/cluster.md)。

## 延伸閱讀 {#see-also}

- [部署概觀](./index.md)
- [最佳實務](./../omnitron/best-practices.md)
- [組態設定](./../omnitron/configuration.md) —— `omnitron.config.ts` 參考文件
