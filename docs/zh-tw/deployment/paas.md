---
sidebar_position: 4
id: "zh-tw/deployment/paas"
slug: "/zh-tw/docs/deployment/paas"
title: "PaaS 平台部署（Fly.io / Railway / Render）"
description: "開箱即用的 PaaS 部署方案，協助您快速將服務上線至生產環境。"
locale: "zh-tw"
canonicalId: "deployment/paas"
canonicalSha256: "0af23db4f55f026d"
---

# PaaS 平台部署 {#paas}

當您更重視快速上線而非維運控制權時，適合採用此部署方式。
以下介紹三種熱門方案，它們的流程都大同小異：

1. 推送您的 Dockerfile。
2. 設定環境變數與密鑰。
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

Fly 會從連結的資源自動注入 `DATABASE_URL` 與 `REDIS_URL` 環境變數。
持久化磁碟區可在多次部署之間保留 `~/.omnitron/` 資料。

若要進行多區域部署：

```bash
fly scale count 3 --region fra,ams,lhr     # 3 machines, one per region
```

每個區域的機器都會看到本地的 Postgres/Redis（由 Fly 負責複寫）。若使用 Omnitron 叢集模式，請將 `cluster.peers` 設定為 Fly 內部 DNS 名稱。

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

Railway 會探測已發佈的連接埠，因此 `healthcheckPath` 必須指向應用程式 HTTP 傳輸層上的路由——也就是 **`/health`**（回傳 JSON `{"status":"online"}`），而不是 `/healthz`。`/healthz` 路由僅存在於守護行程（daemon）獨立的指標連接埠（`9803`）上。

工作流程：

1. 將儲存庫推送至 GitHub。
2. 執行 `railway up` 或透過儀表板連線。
3. 從 Railway 範本新增 Postgres 與 Redis（各一鍵完成）。
4. 透過儀表板設定 `JWT_SECRET`。
5. Railway 會自動偵測 Dockerfile 並進行部署。

環境變數（自動注入）：

- `DATABASE_URL` — 來自連結的 Postgres
- `REDIS_URL` — 來自連結的 Redis
- `PORT` — 由 Railway 指派。Omnitron 不會讀取 `PORT`；每個程序都在其 `transports.http.port` 中宣告明確的連接埠（例如 `3001`）。請將已發佈的連接埠固定為該值，或從您自行設定的環境變數將連接埠範本化至程序組態中。

若需要持久化磁碟區（保存 Omnitron 狀態），請在儀表板中新增 Volume，將其掛載至 `/var/lib/omnitron`，並將 `HOME` 設定為相同路徑，讓守護行程將 `~/.omnitron` 狀態寫入該處。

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
      - { key: HOME, value: /var/lib/omnitron }   # daemon state → $HOME/.omnitron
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

其餘部分由 Render 處理。`generateValue: true` 會在首次部署時自動產生一組 JWT 密鑰。

## 各 PaaS 平台的常見模式 {#common-patterns-across-paas}

### 啟動命令 {#boot-command}

務必使用：

```bash
pnpm omnitron up --foreground
```

`--foreground` 會讓 Node 保持附著於前景，使 PaaS 監控程式能看到正在執行的程序；訊號處理則由守護行程接管。

### 健康檢查路徑 {#health-check-path}

若要針對**已發佈的應用程式連接埠**進行檢查，請使用 `/health`——Titan HTTP 傳輸層會在該路徑回傳 `200` `{"status":"online"}`。Prometheus 風格的 `/healthz`（純文字 `200 ok`）僅位於**守護行程的指標連接埠**（`9803`）上；若您的 PaaS 支援指定連接埠的檢查（例如 Fly `[checks]`），可將其指向該連接埠。系統並未內建 `/readyz` 或 HTTP 就緒檢查路由——如需透過 `customRoutes` 新增，請參閱 [k8s 說明](./kubernetes.md#per-app-deployment)。

### 持久化磁碟區 {#persistent-volume}

將磁碟區掛載至例如 `/var/lib/omnitron`，並將 `HOME` 設定為相同路徑，讓守護行程的 `~/.omnitron`（PID、SQLite 狀態、密鑰存放區）得以持久化保存。若未設定，每次部署都會啟動全新的守護行程——這對無狀態工作負載沒有問題，但在重新啟動時會遺失運行時間歷史紀錄與密鑰。

### 密鑰管理 {#secrets}

務必透過 PaaS 密鑰管理員設定。切勿寫入 `omnitron.config.ts` 或 `config/default.json`。

### 資料庫遷移 {#database-migrations}

多數 PaaS 都支援「部署前（pre-deploy）」或「發佈（release）」命令：

```toml
# Fly.io fly.toml
[deploy]
  release_command = "pnpm omnitron infra migrate"

# Railway — separate one-off command
# Render — pre-deploy script in render.yaml
```

每次部署時執行一次，於新映像檔開始接收流量前執行。

### 擴展 {#scaling}

| PaaS | 方式 |
| ---- | --- |
| Fly | `fly scale count N --region X` |
| Railway | 儀表板滑桿（複本數） |
| Render | 依方案而定；付費方案支援自動擴展 |

PaaS 擴展屬於**水平擴展**（增加更多 Pod）。Omnitron 層級的擴展（單一 Pod 內的工作執行緒池）則是在 `defineSystem` 中**針對個別程序**進行組態——在程序上設定 `instances` 並提供 `scaling` 區塊（`{ strategy, maxInstances, targetCPU, ... }`）。應用程式層級並沒有 `scaling` 區塊。

### 日誌 {#logs}

各家 PaaS 都會彙整容器的標準輸出（stdout）。在生產環境中：

- **Fly** — 使用 `fly logs` 即時追蹤；可傳送至 Datadog/Logtail。
- **Railway** — 儀表板即時追蹤；可透過 Webhook 傳送至外部日誌彙整服務。
- **Render** — 儀表板即時追蹤；日誌串流至 S3/SIEM。

在生產環境中請將 `logging.level` 設為 `'info'`；僅在有時間限制的除錯調查期間才設為 `'debug'`。

## 在單一 PaaS 服務中運行多個應用程式 {#multi-app-on-one-paas-service}

單一 Omnitron 守護行程可以在一個容器中管理多個 Titan 應用程式。請在 `omnitron.config.ts` 中進行組態：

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

接著透過 PaaS 多連接埠組態（Fly）或多個服務（Railway）為每個應用程式公開連接埠。

單一容器部署成本較低，但會失去隔離性——所有應用程式會共用該容器的資源。

## PaaS 的限制 {#paas-limitations}

- **檔案系統的暫時性** — 若未明確掛載磁碟區，`~/.omnitron/` 會在每次部署時被重設。生產環境務必使用持久化磁碟區。
- **PostgreSQL 託管** — 各家 PaaS 的託管 Postgres 足以應付每秒數百次請求。若資料規模達 TB 等級，請遷移至 AWS RDS / GCP Cloud SQL。
- **運算資源上限** — PaaS 計費方案會限制 CPU / RAM 上限。高負載工作會超出其容量。
- **叢集模式** — Omnitron 的叢集與艦隊（fleet）模式假設守護行程長期存在且具有已知位址。PaaS 經常會在不同的主機之間重新排程容器。建議改為在每個區域使用單節點守護行程搭配託管的 Postgres / Redis。

若需要更高控制權，請參閱 [Kubernetes](./kubernetes.md) 或 [VM 上的 Docker Compose](./docker.md)。

## 成本概算 {#cost-rough-order}

小型生產環境設定的每月概略費用：

| PaaS | 運算 + DB + Redis | 總計 |
| ---- | ---------------------- | ----- |
| Fly | 共用 CPU、2 GB 記憶體 + 小型 DB + 小型 Redis | $30–60 |
| Railway | 入門方案 + DB + Redis | $20–50 |
| Render | 標準方案 + DB + Redis | $50–100 |

實際金額會因流量而有大幅差異。PaaS 在每月 $0–$300 的區間內相當具優勢；超過此規模後，Kubernetes 在成本上會更有競爭力。

## 延伸閱讀 {#see-also}

- [Docker Compose](./docker.md) — 單主機替代方案
- [Kubernetes](./kubernetes.md) — 當 PaaS 不敷使用時的選擇
- [實體機](./bare-metal.md) — 自建伺服器選項
- [組態設定](./../omnitron/configuration.md)
