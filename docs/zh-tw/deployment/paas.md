---
sidebar_position: 4
id: "zh-tw/deployment/paas"
slug: "/zh-tw/docs/deployment/paas"
title: "PaaS 部署（Fly.io / Railway / Render）"
description: "專為快速上線設計的標準化 PaaS 部署方案。"
locale: "zh-tw"
canonicalId: "deployment/paas"
canonicalSha256: "2fcde1f43b020586"
---

# PaaS {#paas}

當你優先追求上線速度而非維運控制權時，適合採用 PaaS。
以下介紹三種熱門選項。它們的基本架構與流程皆相同：

1. 推送你的 Dockerfile。
2. 設定環境變數／機密（secrets）。
3. 向同一家供應商佈建託管的 Postgres 與 Redis。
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

Fly 會從附加的資源自動注入 `DATABASE_URL` 與 `REDIS_URL` 環境變數。永續磁碟區（persistent volume）會在多次部署之間保留 `~/.omnitron/`。

多區域部署設定：

```bash
fly scale count 3 --region fra,ams,lhr     # 3 machines, one per region
```

每個區域的機器都會連線至本地的 Postgres／Redis（由 Fly 進行複寫）。若要使用 Omnitron 叢集模式，請設定以 PostgreSQL 為權威來源的協調機制（`cluster.discovery: 'postgres'`、`clusterId`、`recipientId`，以及指向可寫入主節點的 `OMNITRON_CLUSTER_DATABASE_URL`——已不支援舊版 `cluster.peers` 投票機制；請參閱[叢集](../omnitron/cluster.md)）。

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

Railway 會探測對外發佈的連接埠，因此 `healthcheckPath` 必須對應應用程式 HTTP 傳輸層上的路由——也就是 **`/health`**（回傳 JSON `{"status":"online"}`），而非 `/healthz`。`/healthz` 路由僅存在於常駐程式（daemon）獨立的指標連接埠（`9803`）上。

工作流程：

1. 將儲存庫推送至 GitHub。
2. 執行 `railway up` 或透過儀表板連線專案。
3. 從 Railway 範本新增 Postgres 與 Redis（各點擊一次即可完成）。
4. 透過儀表板設定 `JWT_SECRET`。
5. Railway 會自動偵測 Dockerfile 並進行部署。

環境變數（自動注入）：

- `DATABASE_URL` — 來自連結的 Postgres
- `REDIS_URL` — 來自連結的 Redis
- `PORT` — 由 Railway 指派。Omnitron 不會讀取 `PORT`；每個程序都在其 `transports.http.port` 中明確宣告連接埠（例如 `3001`）。請將對外發佈的連接埠固定為該值，或透過自行設定的環境變數將連接埠帶入程序組態範本中。

若要使用永續磁碟區（儲存 Omnitron 狀態），請在儀表板中新增 Volume、將其掛載於 `/var/lib/omnitron`，並將 `OMNITRON_HOME` 設為相同路徑，讓常駐程式將狀態直接寫入該磁碟區。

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

其餘部分由 Render 處理。`generateValue: true` 會在首次部署時自動產生一組 JWT 密鑰。

## 各 PaaS 通用模式 {#common-patterns-across-paas}

### 啟動指令 {#boot-command}

務必使用：

```bash
pnpm omnitron up --foreground
```

`--foreground` 會讓 Node 保持前景附加狀態，使 PaaS 監管程式能偵測到正在執行的程序；訊號處理則由常駐程式接管。

### 健康檢查路徑 {#health-check-path}

針對**對外發佈的應用程式連接埠**進行檢查時，請使用 `/health`——Titan HTTP 傳輸層會在此路徑回傳 `200` `{"status":"online"}`。Prometheus 風格的 `/healthz`（純文字 `200 ok`）僅存在於**常駐程式的指標連接埠**（`9803`）上；若你的 PaaS 支援指定連接埠的檢查（例如 Fly 的 `[checks]`），可將目標指向該處。系統預設不提供 `/readyz` 或任何 HTTP 就緒檢查（readiness）路由——如需透過 `customRoutes` 新增，請參閱 [k8s 說明](./kubernetes.md#per-app-deployment)。

### 永續磁碟區 {#persistent-volume}

將磁碟區掛載至例如 `/var/lib/omnitron`，並將 `OMNITRON_HOME` 設為相同路徑，即可在不挪用登入 `HOME` 目錄的情況下保留常駐程式狀態（PID、SQLite 狀態、機密儲存區）。若未設定此項目，每次部署都會產生全新的常駐程式——這對無狀態工作負載沒有問題，但重啟後將會遺失執行時間歷史紀錄與機密資料。

### 機密資訊 {#secrets}

務必透過 PaaS 的機密管理員（secret manager）設定，切勿寫入 `omnitron.config.ts` 或 `config/default.json`。

### 資料庫遷移 {#database-migrations}

多數 PaaS 皆支援「pre-deploy」或「release」指令：

```toml
# Fly.io fly.toml
[deploy]
  release_command = "pnpm omnitron migrate up --config omnitron.migrations.js"

# Railway — separate one-off command
# Render — pre-deploy script in render.yaml
```

對於無需常駐程式的容器化 release 指令，請使用獨立的 `omnitron migrate up --config <file>`。該指令會在每次部署時、新映像檔開始接收流量之前執行一次。

### 擴展 {#scaling}

| PaaS | 擴展方式 |
| ---- | --- |
| Fly | `fly scale count N --region X` |
| Railway | 儀表板滑桿（複本數／replicas） |
| Render | 依方案而定；付費方案支援自動擴展 |

PaaS 的擴展屬於**水平擴展**（增加更多 Pod）。Omnitron 層級的擴展（單一 Pod 內的背景工作執行緒池）則是在 `defineSystem` 中**依各程序**設定——為程序設定 `instances` 並提供 `scaling` 區塊（`{ strategy, maxInstances, targetCPU, ... }`）。系統中不存在應用程式層級的 `scaling` 區塊。

### 日誌 {#logs}

各家 PaaS 都會彙整容器的標準輸出（stdout）。正式環境建議設定：

- **Fly** — 使用 `fly logs` 即時追蹤；可傳送至 Datadog／Logtail。
- **Railway** — 透過儀表板即時追蹤；可使用 Webhook 傳送至外部日誌彙整服務。
- **Render** — 透過儀表板即時追蹤；可將日誌串流至 S3／SIEM。

正式環境中請將 `logging.level` 設為 `'info'`；僅在有時限的異常調查期間才設為 `'debug'`。

## 單一 PaaS 服務執行多個應用程式 {#multi-app-on-one-paas-service}

單一 Omnitron 常駐程式可以在同一個容器中監管多個 Titan 應用程式。請於 `omnitron.config.ts` 中進行設定：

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

接著透過 PaaS 的多連接埠設定（Fly）或多個服務（Railway）為各個應用程式公開連接埠。

單一容器部署成本較低，但會失去隔離性——所有應用程式會共用該容器的資源。

## PaaS 的限制 {#paas-limitations}

- **檔案系統短暫性** — 若未明確掛載磁碟區，每次部署都會重置 `~/.omnitron/`。正式環境必須掛載磁碟區。
- **PostgreSQL 託管** — 各 PaaS 提供的託管 Postgres 足以應付每秒數百次請求的負載。若資料量達到 TB 等級，請遷移至 AWS RDS／GCP Cloud SQL。
- **運算資源上限** — PaaS 計費方案會限制 CPU／RAM 上限。高負載工作很快就會超出這些規格。
- **叢集模式** — Omnitron 的叢集與機群（fleet）模式假設常駐程式具備長期存活且已知的位址，但 PaaS 常會將容器重新排程至不同主機。建議改為在每個區域執行單節點常駐程式，並搭配託管的 Postgres／Redis。

若需要更高的控制權，請參閱 [Kubernetes](./kubernetes.md) 或[在 VM 上使用 Docker Compose](./docker.md)。

## 成本概算 {#cost-rough-order}

小型正式環境的每月概略費用：

| PaaS | 運算 + DB + Redis | 總計 |
| ---- | ---------------------- | ----- |
| Fly | 共用 CPU、2 GB + 小型 DB + 小型 Redis | $30–60 |
| Railway | 入門方案（starter tier）+ DB + Redis | $20–50 |
| Render | 標準方案（standard plan）+ DB + Redis | $50–100 |

實際金額會依流量而有大幅差異。PaaS 在每月 $0–$300 的區間內最具優勢；超過該區間後，Kubernetes 在成本上便會逐漸追上。

## 延伸閱讀 {#see-also}

- [Docker Compose](./docker.md) — 單主機替代方案
- [Kubernetes](./kubernetes.md) — 當 PaaS 不敷使用時的選擇
- [裸機部署](./bare-metal.md) — 自建伺服器選項
- [組態設定](./../omnitron/configuration.md)
