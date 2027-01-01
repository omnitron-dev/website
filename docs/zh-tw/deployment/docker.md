---
sidebar_position: 2
id: "zh-tw/deployment/docker"
slug: "/zh-tw/docs/deployment/docker"
title: "Docker Compose 部署"
description: "將由 Omnitron 監管的堆疊部署為單一 docker-compose 檔案。"
locale: "zh-tw"
canonicalId: "deployment/docker"
canonicalSha256: "3a4ff959231b73cc"
---

# Docker Compose 部署 {#docker-compose}

從 `pnpm dev` 到「在伺服器上運行」的最快路徑。適用於預備（staging）環境、單主機正式環境、展示環境，以及維持開發與正式環境的一致性。

## 最小化的 Compose 檔案 {#the-minimal-compose-file}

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

`omnitron up --foreground` 會讓背景服務（daemon）附加到容器的前景執行，使 Docker 的重啟原則得以運作。

> **Console UI（連接埠 9800）是由背景服務透過 Docker API 佈建的獨立 `omnitron-nginx` 容器所提供**，並非由背景服務處理程序本身提供服務。背景服務本身的連接埠為：`9700`（TCP 機群 RPC）、`9801`（Netron HTTP RPC）、`9802`（Netron WebSocket）、`9803`（`/metrics` + `/healthz`）。Nginx 會透過 `host.docker.internal` 將 `9800 → 9801/9802` 進行代理轉發。如果您在此容器內執行背景服務，並希望它管理同層的基礎設施或 Console 容器，請掛載 Docker Socket（`/var/run/docker.sock`）並在主機上連線至該背景服務。許多單容器部署則改為使用 `--no-infra` 執行背景服務，並在前方放置自己的 nginx（即下方的 `nginx` 服務）。

## Dockerfile 設定 {#the-dockerfile}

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
CMD ["pnpm", "omnitron", "up", "--foreground"]
```

關鍵設計選擇：

- **多階段建置（Multi-stage）**：將建置產物留在 builder 階段；執行時期映像檔保持精簡（約 150 MB）。
- **`tini` PID 1**：回收分岔（forked）工作程序產生的殭屍處理程序；正確地將訊號轉發給背景服務。
- **非 root 使用者**：標準的系統強化（hardening）措施。
- **執行時期不執行 `npm install`**：確保映像檔行為可預期。

## `.env` 檔案 {#env-file}

請在您的 Shell 中產生隨機機密值，並將實際值寫入 `.env`（Docker Compose **不會** 在 `.env` 檔案內執行 `$(...)` Shell 命令替換——將 `$(openssl ...)` 放入 `.env` 會把該指令字串本身當作您的密碼）：

```bash
# Run once in your shell to create a gitignored .env with real random values:
umask 077
printf 'DB_PASS=%s\nJWT_SECRET=%s\n' \
  "$(openssl rand -hex 32)" \
  "$(openssl rand -hex 48)" > .env
```

`docker compose` 會自動從工作目錄載入 `.env`。在實際部署時，請從機密管理員（secret manager）取得機密值，並在容器啟動時以環境變數方式注入。

## 磁碟區（Volumes） {#volumes}

三個持續性磁碟區：

| 磁碟區 | 掛載路徑 | 用途 |
| ------ | -------- | ---- |
| `pg-data` | `/var/lib/postgresql/data` | Postgres 資料 |
| `redis-data` | `/data` | Redis 快照 |
| `omnitron-data` | `/var/lib/omnitron` | 背景服務狀態（`OMNITRON_HOME`）：位於 `data/daemon-state.db` 的 SQLite 狀態、機密資料、日誌 |

**請定期備份 `pg-data`**——這是唯一遺失會造成災難性後果的磁碟區。其餘資料皆可重建。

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

應用程式容器的 Compose `healthcheck` 設定：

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

當背景服務可連線時，`omnitron ping` 會回傳 0。

## 日誌記錄 {#logging}

應用程式日誌會輸出至 stdout（pino JSON 格式）；Compose 會將其轉發至設定的日誌驅動程式：

```yaml
services:
  app:
    logging:
      driver: 'json-file'
      options:
        max-size: '50m'
        max-file: '10'
```

在正式環境中，請透過 Docker 日誌驅動程式將日誌傳送至 Loki / Datadog / Cloudwatch：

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

`docker compose up` 會將這些設定視為軟性限制（soft limits）；而 `docker swarm deploy` 則會強制執行這些限制。

## 更新堆疊 {#updating-the-stack}

單主機上的零停機滾動更新：

```bash
# Pull the new image:
docker compose pull app

# Recreate just the app container (DB + Redis stay up):
docker compose up -d --no-deps app
```

若要在不重啟容器的情況下進行零停機的工作程序替換，請使用 `omnitron reload <app>` 指定特定的引導模式（bootstrap-mode）應用程式：

```bash
docker compose exec app omnitron reload my-api
```

傳入特定的 `<app>` 會呼叫 `reloadApp`，針對引導模式應用程式執行滾動工作程序重新載入（跨多執行個體集區進行零停機排空），並在傳統模式（classic mode）下退回為標準重啟。省略 `<app>`（或傳入 `all`）則會呼叫 `restartAll()`，重新啟動所有應用程式，而非執行滾動重新載入。

## 開發環境用的 Compose {#compose-for-dev}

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

## 此方式未提供的功能 {#what-this-doesnt-give-you}

- **多主機支援** — 若需要此功能，請使用 `docker swarm deploy` 或遷移至 Kubernetes。
- **基於 CPU／記憶體指標的個別應用程式自動擴縮** — Omnitron 的自動擴縮器（autoscaler）是在背景服務內部運作，而非在容器層級。
- **託管 TLS / DNS** — 請在前方配置 nginx-proxy / Caddy / Traefik，或使用託管的負載平衡器（LB）。
- **多區域部署** — 請按區域分別部署，並透過 DNS 或 Omnitron 叢集模式進行協調。

如需上述功能，請參閱 [Kubernetes](./kubernetes.md) 或 [叢集與機群](./../omnitron/cluster.md)。

## 延伸閱讀 {#see-also}

- [部署概觀](./index.md)
- [最佳實踐](./../omnitron/best-practices.md)
- [設定](./../omnitron/configuration.md) — `omnitron.config.ts` 參考文件
