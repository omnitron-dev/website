---
sidebar_position: 4
id: "zh-tw/deployment/paas"
slug: "/zh-tw/docs/deployment/paas"
title: "PaaS 平台部署（Fly.io / Railway / Render）"
description: "採用標準化配置的 PaaS 部署方案，協助您快速上線至正式環境。"
locale: "zh-tw"
canonicalId: "deployment/paas"
canonicalSha256: "256b0bace93c7371"
---

# PaaS 平台部署 {#paas}

當您更重視發布速度而非維運控制權時，適合採用此方案。
以下介紹三種常見的選擇，它們都採用相同的架構模式：

1. 推送您的 Dockerfile。
2. 設定環境變數與機密資訊（secrets）。
3. 從同一供應商佈建託管的 Postgres 與 Redis。
4. 完成。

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
  # lives on port 9803, which is loopback-only (127.0.0.1) in v0.4.51.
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

Fly 會從已連結的資源自動注入 `DATABASE_URL` 與 `REDIS_URL` 環境變數。
持久性磁碟區（Persistent volume）會在多次部署之間保留 `~/.omnitron/`。

多區域部署設定：

```bash
fly scale count 3 --region fra,ams,lhr     # 3 machines, one per region
```

每個區域的機器都會看到本地的 Postgres/Redis（由 Fly 負責複寫）。
針對 Omnitron 叢集模式，請設定以 PostgreSQL 為權威來源的協調機制（`cluster.discovery: 'postgres'`、`clusterId`、`recipientId`，以及指向可寫入主要節點的 `OMNITRON_CLUSTER_DATABASE_URL`——不再支援舊版的 `cluster.peers` 投票機制；請參閱 [叢集](../omnitron/cluster.md)）。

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

Railway 會探測對外公開的連接埠，因此 `healthcheckPath` 必須命中應用程式 HTTP 傳輸層上的路由——即 **`/health`**（回傳 JSON `{"status":"online"}`），而非 `/healthz`。`/healthz` 路由僅存在於常駐程式（daemon）獨立的指標連接埠（`9803`）上。

工作流程：

1. 將儲存庫推送至 GitHub。
2. 執行 `railway up` 或透過儀表板連線。
3. 從 Railway 範本新增 Postgres 與 Redis（各點擊一次即可完成）。
4. 透過儀表板設定 `JWT_SECRET` 與 `OMNITRON_DATABASE_URL`（使用已連結的 Postgres 連線字串）。
5. Railway 會自動偵測 Dockerfile 並進行部署。

環境變數（自動注入）：

- `DATABASE_URL` — 來自已連結的 Postgres
- `REDIS_URL` — 來自已連結的 Redis
- `PORT` — 由 Railway 指派。Omnitron 不會讀取 `PORT`；每個程序都會在其 `transports.http.port` 中宣告明確的連接埠（例如 `3001`）。請將對外公開的連接埠固定為該值，或是透過您自行設定的環境變數將連接埠代入程序組態中。

若需持久性磁碟區（用於保存 Omnitron 狀態），請在儀表板中新增一個 Volume，將其掛載於 `/var/lib/omnitron`，並將 `OMNITRON_HOME` 設為相同路徑，讓常駐程式直接將狀態寫入該磁碟區。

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

Render 會自動處理其餘步驟。`generateValue: true` 會在首次部署時自動產生一組 JWT 機密金鑰。

## PaaS 常見共通模式 {#common-patterns-across-paas}

### 啟動命令 {#boot-command}

請一律使用：

```bash
pnpm omnitron up --foreground --master --no-infra
```

`--foreground` 會讓 Node 保持前景執行，使 PaaS 監控程序能夠偵測到運行中的程序，並由常駐程式掌管訊號處理；`--master` 可防止在全新的 `OMNITRON_HOME` 磁碟區上發生非 TTY 首次執行即退出的問題；當已連結託管 Postgres（透過 `OMNITRON_DATABASE_URL` 提供）與 Redis 時，`--no-infra` 會跳過本機 Docker 基礎設施佈建。

### 健康檢查路徑 {#health-check-path}

針對**對外公開的應用程式連接埠**進行檢查時，請使用 `/health` —— Titan HTTP 傳輸層會在該路徑回傳 `200` `{"status":"online"}`。Prometheus 風格的 `/healthz`（純文字 `200 ok`）僅存在於**常駐程式的指標連接埠**（`9803`），該連接埠在 `v0.4.51` 中寫死為僅繫結回環位址（`127.0.0.1`），因此外部 PaaS 連接埠檢查無法存取——請一律將檢查目標設為應用程式的 `/health` 路由。系統預設並未內建 `/readyz` 或其他 HTTP 就緒檢查路由——如需透過 `customRoutes` 新增，請參閱 [Kubernetes 說明](./kubernetes.md#per-app-deployment)。

### 持久性磁碟區 {#persistent-volume}

請將磁碟區掛載於例如 `/var/lib/omnitron`，並將 `OMNITRON_HOME` 設為相同路徑，這樣即可在不改動登入帳號 `HOME` 目錄的情況下，持久保存常駐程式的狀態（PID、SQLite 狀態、機密資訊儲存庫）。若未掛載磁碟區，每次部署都會產生一個全新的常駐程式——這對無狀態（stateless）工作負載沒有問題，但重新啟動後會遺失運行時間歷史紀錄與機密資訊。

### 機密資訊 {#secrets}

請一律透過 PaaS 的機密資訊管理員設定，切勿寫入 `omnitron.config.ts` 或 `config/default.json` 中。

### 資料庫遷移 {#database-migrations}

大多數 PaaS 都支援「部署前（pre-deploy）」或「發布（release）」命令：

```toml
# Fly.io fly.toml
[deploy]
  release_command = "pnpm omnitron migrate up --config omnitron.migrations.js"

# Railway — separate one-off command
# Render — pre-deploy script in render.yaml
```

針對未啟動常駐程式的容器化發布命令，請使用獨立的 `omnitron migrate up --config <file>`。此命令會在每次部署時、新映像檔開始接收流量之前執行一次。

### 擴展 {#scaling}

| PaaS | 方式 |
| ---- | ---- |
| Fly | `fly scale count N --region X` |
| Railway | 儀表板滑桿（複本數） |
| Render | 依方案而定；付費方案支援自動擴展 |

PaaS 的擴展屬於**水平擴展**（增加更多 Pod）。而 Omnitron 層級的擴展（單一 Pod 內的工作者執行緒池）則是在 `defineSystem` 中**針對個別程序**進行設定——為程序設定 `instances`，並賦予其 `scaling` 區塊（`{ strategy, maxInstances, targetCPU, ... }`）。系統不存在應用程式層級的 `scaling` 區塊。

### 日誌 {#logs}

各 PaaS 平台都會彙整容器的標準輸出（stdout）。正式環境建議如下：

- **Fly** — 使用 `fly logs` 即時追蹤；可將日誌傳送至 Datadog/Logtail。
- **Railway** — 透過儀表板即時追蹤；可透過 Webhook 傳送至外部日誌彙整服務。
- **Render** — 透過儀表板即時追蹤；可將日誌串流至 S3/SIEM。

在正式環境中請將 `logging.level` 設為 `'info'`；僅在有時限的調查除錯期間才設為 `'debug'`。

## 在單一 PaaS 服務上運行多個應用程式 {#multi-app-on-one-paas-service}

單一 Omnitron 常駐程式可以在同一個容器中監管多個 Titan 應用程式。請在 `omnitron.config.ts` 中進行設定：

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

接著透過 PaaS 的多連接埠設定（Fly）或多個服務（Railway）來公開各應用程式的連接埠。

單一容器部署成本較低，但會失去隔離性——所有應用程式會共用該容器的資源。

## PaaS 的限制 {#paas-limitations}

- **檔案系統短暫性** — 若未明確掛載磁碟區，每次部署都會重置 `~/.omnitron/`。正式環境必須設定磁碟區。
- **PostgreSQL 託管** — 各 PaaS 提供的託管 Postgres 足以應付每秒數百次請求的規模。若資料量達到 TB 級別，請遷移至 AWS RDS / GCP Cloud SQL。
- **運算資源限制** — PaaS 計費方案對 CPU 與記憶體設有上限。高負載工作會超出這些限制。
- **叢集模式** — Omnitron 的叢集與機群（fleet）模式假設常駐程式具備長期存活且位址固定的特性。PaaS 經常會在不同的主機上重新排程容器。因此請改用「每個區域部署單一節點常駐程式搭配託管 Postgres / Redis」的架構。

若需要更精細的控制權，請參閱 [Kubernetes](./kubernetes.md) 或 [在 VM 上使用 Docker Compose](./docker.md)。

## 成本概算 {#cost-rough-order}

小型正式環境每月的約略費用如下：

| PaaS | 運算資源 + 資料庫 + Redis | 總計 |
| ---- | ---------------------- | ----- |
| Fly | 共用 CPU、2 GB 記憶體 + 小型資料庫 + 小型 Redis | $30–60 |
| Railway | 入門方案（starter tier）+ 資料庫 + Redis | $20–50 |
| Render | 標準方案（standard plan）+ 資料庫 + Redis | $50–100 |

實際金額會因流量而有大幅差異。PaaS 在每月 $0–$300 的區間內表現最為出色；超過該規模後，Kubernetes 在成本上會更具優勢。

## 延伸閱讀 {#see-also}

- [Docker Compose](./docker.md) — 單一主機的替代方案
- [Kubernetes](./kubernetes.md) — 當 PaaS 不敷使用時的進階選擇
- [裸機部署](./bare-metal.md) — 自建伺服器選項
- [組態設定](./../omnitron/configuration.md)
