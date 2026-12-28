---
sidebar_position: 4
id: "zh-tw/deployment/paas"
slug: "/zh-tw/docs/deployment/paas"
title: "PaaS 平台（Fly.io / Railway / Render）"
description: "針對快速上線最佳化的標準化 PaaS 部署方案。"
locale: "zh-tw"
canonicalId: "deployment/paas"
canonicalSha256: "4b05caee3b53e204"
---

# PaaS {#paas}

適合追求上線速度勝過維運控制權的情境。
以下介紹三種常見選項，它們的操作流程大致相同：

1. 推送你的 Dockerfile。
2. 設定環境變數／機密資訊。
3. 從同一供應商佈建受管 Postgres 與 Redis。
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

Fly 會從連結的資源自動注入 `DATABASE_URL` 與 `REDIS_URL` 環境變數。持久性磁碟區則會在多次部署之間保留 `~/.omnitron/`。

若要進行多區域部署：

```bash
fly scale count 3 --region fra,ams,lhr     # 3 machines, one per region
```

每個區域的機器都會存取本機的 Postgres/Redis（由 Fly 進行複寫）。若使用 Omnitron 叢集模式，請將 `cluster.peers` 設為 Fly 內部 DNS 名稱。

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

Railway 會探測公開連接埠，因此 `healthcheckPath` 必須指向應用程式 HTTP 傳輸層上的路由，也就是 **`/health`**（回傳 JSON `{"status":"online"}`），而非 `/healthz`。`/healthz` 路由僅存在於背景服務獨立的指標連接埠（`9803`）上。

工作流程：

1. 將儲存庫推送到 GitHub。
2. 執行 `railway up` 或透過儀表板連線。
3. 從 Railway 範本新增 Postgres 與 Redis（各自一鍵建立）。
4. 透過儀表板設定 `JWT_SECRET`。
5. Railway 會自動偵測 Dockerfile 並進行部署。

環境變數（自動注入）：

- `DATABASE_URL` — 來自連結的 Postgres
- `REDIS_URL` — 來自連結的 Redis
- `PORT` — 由 Railway 指派。Omnitron 不會讀取 `PORT`；每個行程都會在其 `transports.http.port` 中明確宣告連接埠（例如 `3001`）。請將公開連接埠固定為該值，或從你自行設定的環境變數將連接埠範本化寫入行程設定中。

若要使用持久性磁碟區（保存 Omnitron 狀態），請在儀表板中新增 Volume、將其掛載於 `/var/lib/omnitron`，並將 `OMNITRON_HOME` 設為相同路徑，讓背景服務將其狀態直接寫入該磁碟區。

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

其餘部分由 Render 處理。`generateValue: true` 會在首次部署時自動產生一組 JWT 機密金鑰。

## PaaS 常見模式 {#common-patterns-across-paas}

### 啟動指令 {#boot-command}

務必使用：

```bash
pnpm omnitron up --foreground
```

`--foreground` 會讓 Node 保持附著於前景，使 PaaS 監控程式能看見正在執行的行程；訊號處理則由背景服務接管。

### 健康檢查路徑 {#health-check-path}

若要針對**公開的應用程式連接埠**進行檢查，請使用 `/health`——Titan HTTP 傳輸層會在該處回傳 `200` `{"status":"online"}`。Prometheus 風格的 `/healthz`（純文字 `200 ok`）僅位於**背景服務的指標連接埠**（`9803`）上；如果你的 PaaS 支援指定連接埠的檢查（例如 Fly `[checks]`），可以將目標指向該處。系統預設不提供 `/readyz` 或任何 HTTP 就緒狀態路由——若需透過 `customRoutes` 新增，請參閱 [k8s 說明](./kubernetes.md#per-app-deployment)。

### 持久性磁碟區 {#persistent-volume}

將磁碟區掛載於例如 `/var/lib/omnitron`，並將 `OMNITRON_HOME` 設為相同路徑，即可在不更動登入 `HOME` 的情況下持久化保存背景服務狀態（PID、SQLite 狀態、機密資訊存放區）。若未設定，每次部署都會啟動全新的背景服務——這對無狀態工作負載沒有問題，但重啟後會遺失運行時間歷史紀錄與機密資訊。

### 機密資訊 {#secrets}

務必透過 PaaS 機密資訊管理員設定。切勿將其寫入 `omnitron.config.ts` 或 `config/default.json`。

### 資料庫遷移 {#database-migrations}

多數 PaaS 都支援「部署前（pre-deploy）」或「釋出（release）」指令：

```toml
# Fly.io fly.toml
[deploy]
  release_command = "pnpm omnitron migrate up --config omnitron.migrations.js"

# Railway — separate one-off command
# Render — pre-deploy script in render.yaml
```

在沒有背景服務的容器化釋出指令中，請使用獨立的 `omnitron migrate up --config <file>`。每次部署時會於新映像檔開始接收流量前執行一次。

### 擴展 {#scaling}

| PaaS | 方式 |
| ---- | ---- |
| Fly | `fly scale count N --region X` |
| Railway | 儀表板滑桿（複本數） |
| Render | 依方案而定；付費方案支援自動擴展 |

PaaS 層級的擴展屬於**水平擴展**（增加 Pod 數量）。Omnitron 層級的擴展（單一 Pod 內的工作行程池）則是在 `defineSystem` 中**針對個別行程**進行設定——為行程設定 `instances` 並提供 `scaling` 區塊（`{ strategy, maxInstances, targetCPU, ... }`）。應用程式層級並沒有 `scaling` 區塊。

### 日誌 {#logs}

每個 PaaS 都會彙整容器的 stdout。正式環境建議：

- **Fly** — 使用 `fly logs` 即時追蹤；可傳送至 Datadog／Logtail。
- **Railway** — 儀表板即時追蹤；透過 Webhook 傳送至外部日誌彙整服務。
- **Render** — 儀表板即時追蹤；日誌串流至 S3／SIEM。

正式環境請將 `logging.level` 設為 `'info'`；僅在限時的調查期間才設為 `'debug'`。

## 單一 PaaS 服務上的多應用程式部署 {#multi-app-on-one-paas-service}

單一 Omnitron 背景服務可以在同一個容器中監控多個 Titan 應用程式。請在 `omnitron.config.ts` 中進行設定：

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

接著透過 PaaS 的多連接埠設定（Fly）或多個服務（Railway）為各應用程式公開連接埠。

單一容器部署成本較低，但會失去隔離性——所有應用程式都會共用該容器的資源。

## PaaS 限制 {#paas-limitations}

- **檔案系統暫時性** — 若未明確掛載磁碟區，`~/.omnitron/` 會在每次部署時重設。正式環境必須使用磁碟區。
- **PostgreSQL 託管** — 各 PaaS 上的受管 Postgres 足以應付每秒數百次請求。若資料規模達 TB 級，請移轉至 AWS RDS／GCP Cloud SQL。
- **運算資源上限** — PaaS 計費方案會限制 CPU／RAM 上限，繁重的工作負載很快就會超出這些限制。
- **叢集模式** — Omnitron 的叢集與機群（fleet）模式假設背景服務具有長生命週期與已知位址。PaaS 經常將容器重新排程至不同主機。建議改為每個區域部署單節點背景服務，並搭配受管 Postgres／Redis。

若需要更高的控制權，請參閱 [Kubernetes](./kubernetes.md) 或 [VM 上的 Docker Compose](./docker.md)。

## 粗略成本估算 {#cost-rough-order}

小型正式環境設定的每月大約費用：

| PaaS | 運算 + 資料庫 + Redis | 總計 |
| ---- | ---------------------- | ----- |
| Fly | 共用 CPU、2 GB + 小型資料庫 + 小型 Redis | $30–60 |
| Railway | 入門方案 + 資料庫 + Redis | $20–50 |
| Render | 標準方案 + 資料庫 + Redis | $50–100 |

實際金額會依流量而有很大差異。PaaS 在每月 $0–$300 的區間內極具優勢；超過此範圍後，Kubernetes 在成本上便會更具競爭力。

## 延伸閱讀 {#see-also}

- [Docker Compose](./docker.md) — 單一主機替代方案
- [Kubernetes](./kubernetes.md) — 當業務規模超出 PaaS 負荷時
- [裸機部署](./bare-metal.md) — 自有伺服器選項
- [設定說明](./../omnitron/configuration.md)
