---
sidebar_position: 3
id: "zh-tw/deployment/kubernetes"
slug: "/zh-tw/docs/deployment/kubernetes"
title: "Kubernetes 部署"
description: "生產級 Kubernetes 部署模式。"
locale: "zh-tw"
canonicalId: "deployment/kubernetes"
canonicalSha256: "fa9aae4b9f3dd4b7"
---

# Kubernetes 部署 {#kubernetes}

適合大規模生產環境。部署模式為：每個 Titan 應用程式對應一個 Deployment、Omnitron daemon 對應一個 StatefulSet（具備持續性狀態），並將受管的 Postgres 與 Redis 作為獨立叢集運行。

## 拓撲架構 {#topology}

```mermaid
flowchart TB
  Ingress[Ingress / Gateway]
  Ingress --> APIsvc[Service: api]
  Ingress --> WebappSvc[Service: webapp]

  subgraph apps["Apps (one Deployment each)"]
    APIsvc --> ApiDeploy[Deployment: api<br/>replicas: 3]
    WebappSvc --> WebappDeploy[Deployment: webapp]
  end

  subgraph daemon["Omnitron daemon (StatefulSet)"]
    DaemonSts[Daemon Pod<br/>PVC: ~/.omnitron]
  end

  subgraph infra["Managed infrastructure"]
    PG[(Postgres<br/>managed)]
    Redis[(Redis<br/>managed)]
    S3[(S3<br/>managed)]
  end

  ApiDeploy --> PG
  ApiDeploy --> Redis
  ApiDeploy --> S3
  ApiDeploy -. report status .-> DaemonSts
  WebappDeploy --> DaemonSts
```

在 Kubernetes 中，您有兩種有效的部署模式：

| 模式 | 適用時機 |
| ------- | ---- |
| **每個 Pod 一個 Daemon**（Omnitron 監管 Pod 內的應用程式） | 小型叢集；每個 Pod 包含一至兩個服務 |
| **K8s 監管應用程式**（Omnitron 僅作為控制平面） | 大型叢集；每個 Titan 應用程式一個 Deployment；Omnitron daemon 作為獨立的 StatefulSet 用於控制與檢視 |

本頁面說明模式 2 — 生產環境的預設做法。

## 個別應用程式的 Deployment {#per-app-deployment}

```yaml
# k8s/api/deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: api
  namespace: platform
spec:
  replicas: 3
  selector:
    matchLabels: { app: api }
  template:
    metadata:
      labels: { app: api }
    spec:
      containers:
        - name: api
          image: registry.example.com/platform-api:v1.4.2
          ports:
            - { name: http, containerPort: 3001 }
          env:
            - { name: NODE_ENV, value: production }
            - name: DATABASE_URL
              valueFrom: { secretKeyRef: { name: api-secrets, key: database-url } }
            - name: REDIS_URL
              valueFrom: { secretKeyRef: { name: api-secrets, key: redis-url } }
            - name: JWT_SECRET
              valueFrom: { secretKeyRef: { name: api-secrets, key: jwt-secret } }
          resources:
            requests: { cpu: '500m', memory: '512Mi' }
            limits:   { cpu: '2000m', memory: '2Gi' }
          livenessProbe:
            httpGet: { path: /health, port: http }
            initialDelaySeconds: 30
            periodSeconds:       10
            timeoutSeconds:      5
            failureThreshold:    3
          readinessProbe:
            httpGet: { path: /health, port: http }
            initialDelaySeconds: 5
            periodSeconds:       3
            timeoutSeconds:      3
            failureThreshold:    2
          startupProbe:
            httpGet: { path: /health, port: http }
            initialDelaySeconds: 0
            periodSeconds:       2
            timeoutSeconds:      2
            failureThreshold:    60      # 2 min grace for cold start
          lifecycle:
            preStop:
              exec:
                command: ['sh', '-c', 'sleep 10']    # let LB drain
      terminationGracePeriodSeconds: 45
---
apiVersion: v1
kind: Service
metadata:
  name: api
  namespace: platform
spec:
  selector: { app: api }
  ports:
    - { name: http, port: 80, targetPort: http }
```

### 了解探針（Probes） {#understand-the-probes}

此範例對所有三種探針皆使用 Netron HTTP `GET /health`，用於檢查傳輸層是否上線。若應用程式必須依賴資料庫或 Redis 才能提供流量服務，請透過 `customRoutes` 公開應用程式就緒（readiness）處理常式，並將 `readinessProbe` 指向該處理常式。讓它檢查必要的相依服務，並在它們無法使用時回傳失敗的 HTTP 狀態碼。

| 探針 | 決定要檢查的項目 |
| --- | --- |
| Startup | 在其他探針接手前，預留足夠的冷啟動時間 |
| Liveness | 檢查程序本身是否仍能處理請求 |
| Readiness | 檢查此複本（replica）目前是否能接收正常流量 |

請同時考量 `preStop` hook 與應用程式關閉所需的時間，來設定終止寬限期（termination grace period），並透過包含處理中（in-flight）請求的實際滾動更新來量測所需時間。

## 以 StatefulSet 部署 Omnitron daemon {#omnitron-daemon-as-statefulset}

daemon 需要持續性狀態（`~/.omnitron/`）與穩定的身分識別：

```yaml
# k8s/daemon/statefulset.yaml
apiVersion: apps/v1
kind: StatefulSet
metadata:
  name: omnitron
  namespace: platform
spec:
  serviceName: omnitron
  replicas: 1
  selector:
    matchLabels: { app: omnitron }
  template:
    metadata:
      labels: { app: omnitron }
    spec:
      containers:
        - name: omnitron
          image: registry.example.com/platform-omnitron:v1.4.2
          args: ['omnitron', 'up', '--foreground', '--master', '--no-infra']
          ports:
            - { name: tcp,  containerPort: 9700 }      # fleet RPC
            - { name: http, containerPort: 9801 }      # Netron HTTP RPC
            - { name: ws,   containerPort: 9802 }      # Netron WebSocket
          env:
            # Point OMNITRON_HOME at the PVC rather than repurposing login HOME.
            - { name: OMNITRON_HOME, value: /var/lib/omnitron }
            - { name: NODE_ENV, value: production }
            # Master control-plane PostgreSQL (required when not provisioning local Docker pg).
            - name: OMNITRON_DATABASE_URL
              valueFrom:
                secretKeyRef: { name: omnitron-secrets, key: database-url }
          volumeMounts:
            - { name: state, mountPath: /var/lib/omnitron }
          resources:
            requests: { cpu: '200m', memory: '256Mi' }
            limits:   { cpu: '1000m', memory: '1Gi' }
  volumeClaimTemplates:
    - metadata: { name: state }
      spec:
        accessModes: ['ReadWriteOnce']
        resources: { requests: { storage: 5Gi } }
        storageClassName: 'fast-ssd'
---
apiVersion: v1
kind: Service
metadata:
  name: omnitron
  namespace: platform
spec:
  selector: { app: omnitron }
  ports:
    - { name: tcp,  port: 9700, targetPort: tcp }
    - { name: http, port: 9801, targetPort: http }
    - { name: ws,   port: 9802, targetPort: ws }
```

搭配 `OMNITRON_DATABASE_URL` 傳入 `--master --no-infra --foreground`，可避免在全新 PVC 上因互動式首次執行而退出，並避免佈建本機 Docker。預設情況下，daemon 會將 `9700`、`9801` 與 `9802` 繫結至 `127.0.0.1`；在跨 Pod 流量（例如 `webapp` 或叢集中的 slave 節點）能夠連線至 `svc/omnitron` 之前，請先輪替預設產生的管理員密碼，並在 `$OMNITRON_HOME/config.json` 中設定 `"host": "0.0.0.0"`。daemon 本身**不會**直接提供 Console UI — Console UI 是由獨立的 [`webapp` Deployment](#webapp-deployment) 提供（一個反向代理至 daemon 的 `9801`/`9802` 連接埠的 nginx 容器）。若要直接存取 daemon 的 RPC，維運人員可以執行 `kubectl port-forward svc/omnitron 9801`；若要開啟 Console，則應改為 port-forward `webapp` 服務。

## Ingress {#ingress}

```yaml
# k8s/ingress.yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: platform
  namespace: platform
  annotations:
    cert-manager.io/cluster-issuer: letsencrypt
    nginx.ingress.kubernetes.io/proxy-body-size: '50m'
spec:
  ingressClassName: nginx
  tls:
    - hosts: [api.example.com, app.example.com]
      secretName: platform-tls
  rules:
    - host: api.example.com
      http:
        paths:
          - { path: /, pathType: Prefix, backend: { service: { name: api, port: { number: 80 } } } }
    - host: app.example.com
      http:
        paths:
          - { path: /, pathType: Prefix, backend: { service: { name: webapp, port: { number: 80 } } } }
```

設定兩個主機名稱 — 一個用於 API（Titan 應用程式），另一個用於 Console webapp（由 nginx 提供服務的 [`webapp` Deployment](#webapp-deployment)，**而非** daemon）。

## Secrets {#secrets}

```yaml
# k8s/secrets.yaml — do NOT commit. Use sealed-secrets or external-secrets in real life.
apiVersion: v1
kind: Secret
metadata:
  name: api-secrets
  namespace: platform
type: Opaque
stringData:
  database-url: postgres://platform@platform-pg.svc.cluster.local:5432/platform
  redis-url:    redis://platform-redis.svc.cluster.local:6379
  jwt-secret:   '<set via secret manager>'
```

生產環境選項：

- **Sealed Secrets**（Bitnami）：將加密後的 Secrets 提交至 Git。
- **External Secrets Operator**：從 AWS Secrets Manager / GCP Secret Manager / Vault 同步。
- **Pod 層級的 Secret Manager 掛載**（例如 AWS Secrets Store CSI Driver）。

## HorizontalPodAutoscaler {#horizontalpodautoscaler}

```yaml
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: api
  namespace: platform
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind:       Deployment
    name:       api
  minReplicas: 2
  maxReplicas: 10
  metrics:
    - type: Resource
      resource: { name: cpu,    target: { type: Utilization, averageUtilization: 70 } }
    - type: Resource
      resource: { name: memory, target: { type: Utilization, averageUtilization: 80 } }
```

`titan-pm` 本身的自動擴展器是在單一程序內的 worker 集區層級運作；而 HPA 則是在 Pod 層級運作。兩者可搭配使用 — HPA 負責跨 Pod 擴展，`titan-pm` 負責跨 worker 擴展。

## PodDisruptionBudget {#poddisruptionbudget}

```yaml
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata:
  name: api
  namespace: platform
spec:
  minAvailable: 2
  selector:
    matchLabels: { app: api }
```

在自願性中斷（例如節點排空 node drains、叢集升級）期間，確保至少維持 2 個 Pod 運作。

## NetworkPolicy {#networkpolicy}

```yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: api-ingress
  namespace: platform
spec:
  podSelector:
    matchLabels: { app: api }
  policyTypes: [Ingress, Egress]
  ingress:
    - from:
        - namespaceSelector: { matchLabels: { name: ingress-nginx } }
      ports:
        - { protocol: TCP, port: 3001 }
  egress:
    - to:
        - namespaceSelector: { matchLabels: { kubernetes.io/metadata.name: platform } }
    - to:
        - namespaceSelector: { matchLabels: { kubernetes.io/metadata.name: kube-system } }
      ports:
        - { protocol: UDP, port: 53 }
```

僅允許來自 nginx ingress controller 的傳入流量（ingress）；將傳出流量（egress）限制在相同命名空間內及 DNS。

## 滾動更新 {#rolling-updates}

```yaml
spec:
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge:       1
      maxUnavailable: 0
```

`maxUnavailable: 0` 可在整個滾動更新期間維持 100% 的容量。`maxSurge: 1` 會先新增一個新 Pod，待其進入就緒（ready）狀態後，再終止一個舊 Pod。

針對高吞吐量的應用程式，可將 `maxSurge: 25%` 設為較高值以加快滾動更新速度。

## 資料庫遷移 {#database-migrations}

作為 `initContainer` 或部署前（pre-deploy）Job 執行：

```yaml
# Pre-deploy Job, runs to completion before pods rotate
apiVersion: batch/v1
kind: Job
metadata:
  name: migrate-{{ .Values.deployVersion }}
  namespace: platform
spec:
  backoffLimit: 1
  template:
    spec:
      restartPolicy: Never
      containers:
        - name: migrate
          image: registry.example.com/platform-api:v1.4.2
          command: ['pnpm', 'omnitron', 'migrate', 'up', '--config', 'omnitron.migrations.js']
          env:
            - { name: DATABASE_URL, valueFrom: { secretKeyRef: { name: api-secrets, key: database-url } } }
```

在沒有 daemon 的容器化部署前 Job 中，請使用獨立的 `omnitron migrate up --config <file>` 指令（`omnitron infra migrate` 則是透過 `--stack` 與 `--review` 針對執行中的 daemon stack 操作）。建議將其設定為 Helm 的 pre-install / pre-upgrade hook。

## Webapp 部署 {#webapp-deployment}

位於 nginx 容器後的靜態資源：

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: webapp
spec:
  replicas: 2
  template:
    spec:
      containers:
        - name: webapp
          image: registry.example.com/platform-webapp:v1.4.2
          ports: [{ name: http, containerPort: 80 }]
          # Built static; nginx serves it
```

這對應到 `omnitron webapp` 在單一主機上的運作方式：使用 `nginx:alpine` 容器從 `/usr/share/nginx/html` 提供建置完成的 Console SPA，並將 `/netron/`、`/ws`、`/api/health`、`/api/metrics` 反向代理至 daemon。在 k8s 中，請將其 upstream 指向 `omnitron` Service（HTTP 為 `9801`，WS 為 `9802`），而非 `host.docker.internal`（前提是在輪替預設產生的管理員密碼後，已於 `$OMNITRON_HOME/config.json` 設定 `"host": "0.0.0.0"`）。

## 可觀測性 {#observability}

- **日誌（Logs）** → stdout → 叢集日誌彙整器（Loki / Datadog / ELK）。
- **指標（Metrics）** → **daemon** 在連接埠 `9803`（`/metrics`）上的 Prometheus 端點會彙整各應用程式的 gauges，但在 `v0.4.48` 中該端點固定繫結於本機迴環介面（`127.0.0.1`），且不支援 bind-host 或 bearer-token 選項。若要從叢集的 Prometheus 抓取這些指標，請在同一 Pod 中執行抓取／代理 sidecar（或透過經過驗證的 Netron RPC 查詢 `OmnitronMetrics`）。各應用程式的 HTTP 傳輸連接埠（例如 `3001`）也提供 `/metrics` 路由，但它回傳的是**受 bearer-token 保護的 JSON 傳輸統計資料** — 而非 Prometheus exposition 文字格式，因此請勿將抓取設定指向該路由。
- **追蹤（Traces）** → 以 DaemonSet 部署 OTel collector；應用程式透過 OpenTelemetry SDK/exporter 匯出 spans（若為日誌、指標、事件、健康狀態與警示，請使用 `titan-telemetry-relay`）。
- **警示（Alerts）** → `OmnitronAlerts` + PrometheusRules。

## 災難復原 {#disaster-recovery}

備份優先順序：

1. **Postgres** — 受管快照 + WAL 歸檔。
2. **Omnitron daemon 狀態**（`omnitron-data` PVC）— 定期建立快照；daemon 的持續存活對於保留執行時間長條（uptime-bar）歷史紀錄相當重要。
3. **Secrets** — 透過 Secret Manager 本身進行備份。

唯有 Postgres 資料遺失才會造成**災難性**的損失，其餘部分皆可重建。

## 成本節省建議 {#cost-savings-tips}

- **worker 集區使用 Spot / preemptible 執行個體**；daemon 則使用隨需（on-demand）執行個體。
- **記憶體 requests 等於 limits（絕不大於 limits），CPU limits 高於 requests**：可避免非預期的 OOM-kill，同時在進行裝箱調度（bin-packing）時仍允許 CPU 突發（Kubernetes 會拒絕 `requests.memory` 大於 `limits.memory` 的 Pod）。
- **每個叢集僅部署一個 daemon**，而非每個應用程式一個。
- 針對讀取密集型應用程式，**僅使用 `titan-cache` L1** 以避免額外的 Redis 網路跳轉（hops）。

## 延伸閱讀 {#see-also}

- [部署概覽](./index.md)
- [PaaS](./paas.md) — 適用於較小規模的架構
- [叢集與艦隊（Cluster + Fleet）](./../omnitron/cluster.md) — 多叢集部署模式
- [可觀測性](./../omnitron/observability.md)
