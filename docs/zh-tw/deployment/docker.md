---
sidebar_position: 2
id: "zh-tw/deployment/docker"
slug: "/zh-tw/docs/deployment/docker"
title: "Docker Compose 部署"
description: "以單一 docker-compose 檔案部署由 Omnitron 監管的堆疊。"
locale: "zh-tw"
canonicalId: "deployment/docker"
canonicalSha256: "7fc589029f0a7928"
---

# Docker Compose 部署 {#docker-compose}

從 `pnpm dev` 到「在伺服器上運行」的最快路徑。
適用於預備環境（staging）、單主機正式環境、展示環境，以及與開發環境保持一致的配置。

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

`omnitron up --foreground` 會將守護程序（daemon）附加到容器的前景執行，讓 Docker 的重新啟動原則（restart policy）得以正常運作。

> **Console UI（連接埠 9800）是由守護程序透過 Docker API 佈建的獨立
> `omnitron-nginx` 容器所提供**，而非由守護程序本身直接提供。守護程序自身的
> 連接埠為：`9700`（TCP 叢集 RPC）、`9801`（Netron HTTP RPC）、
> `9802`（Netron WebSocket）、`9803`（`/metrics` + `/healthz`）。
> Nginx 會透過 `host.docker.internal` 將 `9800 → 9801/9802` 進行代理轉發。如果您
> 在此容器內執行守護程序，並希望它管理同級的基礎設施／Console 容器，請掛載 Docker Socket
> （`/var/run/docker.sock`）並在主機上連線至守護程序。許多單一容器的部署方式
> 反而會以 `--no-infra` 執行守護程序，並在其前端配置自有的 nginx（即下方
> 的 `nginx` 服務）。

## Dockerfile {#the-dockerfile}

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

# Point OMNITRON_HOME at the persistent volume (never repurpose login HOME).
ENV NODE_ENV=production OMNITRON_HOME=/var/lib/omnitron
EXPOSE 3001 9801 9802 9803

ENTRYPOINT ["/sbin/tini", "--"]
CMD ["pnpm", "omnitron", "up", "--foreground"]
```

關鍵設計選擇：

- **多階段建置（Multi-stage）**：建置產物會留在 builder 階段中，使執行時期映像檔保持精簡（約 150 MB）。
- **`tini` 作為 PID 1**：回收分叉（forked）工作程序產生的殭屍程序，並將訊號正確轉發給守護程序。
- **非 root 使用者**：標準的安全性強化措施。
- **執行時期不執行 `npm install`**：確保映像檔行為可預期。

## `.env` 檔案 {#env-file}

請在您的 shell 中產生隨機密鑰，並將實際值寫入 `.env`
（Docker Compose **不會**在 `.env` 檔案內執行 `$(...)` shell 命令替換
—— 若在 `.env` 中填入 `$(openssl ...)`，將會把該命令字串本身
設為您的密碼）：

```bash
# Run once in your shell to create a gitignored .env with real random values:
umask 077
printf 'DB_PASS=%s\nJWT_SECRET=%s\n' \
  "$(openssl rand -hex 32)" \
  "$(openssl rand -hex 48)" > .env
```

`docker compose` 會自動從工作目錄載入 `.env`。
在正式環境部署時，請從密鑰管理服務取得密鑰，並在容器啟動時
以環境變數的方式注入。

## 磁碟區 {#volumes}

三個持久化磁碟區：

| 磁碟區 | 掛載路徑 | 用途 |
| ------ | -------- | ---- |
| `pg-data` | `/var/lib/postgresql/data` | Postgres 資料 |
| `redis-data` | `/data` | Redis 快照 |
| `omnitron-data` | `/var/lib/omnitron` | 守護程序狀態（`OMNITRON_HOME`）：位於 `data/daemon-state.db` 的 SQLite 狀態、密鑰、日誌 |

**請定期備份 `pg-data`** —— 這是唯一一旦遺失就會造成災難性後果的磁碟區。其餘資料皆可重建。

```bash
# Backup
docker compose exec postgres pg_dumpall -U platform > backup.sql

# Or use the built-in:
docker compose exec app omnitron backup create
```

## 建置與發布 {#build--ship}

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

當守護程序可連線時，`omnitron ping` 會回傳 0。

## 日誌記錄 {#logging}

應用程式日誌會輸出至 stdout（pino JSON 格式）；compose 會將其轉發至
設定的日誌驅動程式（logging driver）：

```yaml
services:
  app:
    logging:
      driver: 'json-file'
      options:
        max-size: '50m'
        max-file: '10'
```

在正式環境中，可透過 Docker 日誌驅動程式將日誌傳送至 Loki / Datadog / Cloudwatch：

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

單一主機上的零停機滾動更新：

```bash
# Pull the new image:
docker compose pull app

# Recreate just the app container (DB + Redis stay up):
docker compose up -d --no-deps app
```

若要達成真正的零停機，請在容器內使用 `omnitron reload`
而非重新啟動（restart）：

```bash
docker compose exec app omnitron reload
```

之所以可行，是因為 reload 會在執行中的守護程序內輪替工作程序 —— 不需要重新啟動容器。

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

## 此方式未提供的功能 {#what-this-doesnt-give-you}

- **多主機部署** —— 若有此需求，請使用 `docker swarm deploy` 或遷移至 Kubernetes。
- **依據 CPU／記憶體指標進行個別應用程式的自動擴展（autoscaling）** —— Omnitron 的自動擴展器運作於守護程序內部，而非容器層級。
- **託管式 TLS／DNS** —— 請在前端配置 nginx-proxy／Caddy／Traefik，或使用託管式負載平衡器。
- **跨區域部署** —— 需依區域分別部署，並透過 DNS 或 Omnitron 叢集模式進行協調。

相關細節請參閱 [Kubernetes](./kubernetes.md) 或
[叢集與機群](./../omnitron/cluster.md)。

## 延伸閱讀 {#see-also}

- [部署概觀](./index.md)
- [最佳實務](./../omnitron/best-practices.md)
- [組態設定](./../omnitron/configuration.md) —— `omnitron.config.ts` 參考手冊
