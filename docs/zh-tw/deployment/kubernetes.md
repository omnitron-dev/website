---
sidebar_position: 3
id: "zh-tw/deployment/kubernetes"
slug: "/zh-tw/docs/deployment/kubernetes"
title: "Kubernetes 部署"
description: "生產環境等級的 Kubernetes 部署模式。"
locale: "zh-tw"
canonicalId: "deployment/kubernetes"
canonicalSha256: "ffee7765b56b37b4"
---

# Kubernetes 部署 {#kubernetes}

適用於大規模生產環境。架構模式為：每個 Titan 應用程式對應一個 Deployment、Daemon 使用一個 StatefulSet（搭配其永續狀態）、並將託管的 Postgres 與 Redis 作為獨立叢集運作。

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

在 Kubernetes 中，你有兩種可行的部署模式：

| 模式 | 適用時機 |
| ------- | ---- |
| **每個 Pod 一個 Daemon**（由 Omnitron 監管 Pod 內的應用程式） | 小型叢集；每個 Pod 一到兩個服務 |
| **K8s 監管應用程式**（Omnitron 僅作為控制平面） | 大型叢集；每個 Titan 應用程式一個 Deployment；Omnitron Daemon 作為獨立的 StatefulSet 用於控制與檢視 |

本頁說明模式 2 —— 生產環境的預設做法。

## 每個應用程式的 Deployment {#per-app-deployment}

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

此範例對所有三種探針皆使用 Netron HTTP `GET /health`，藉以檢查傳輸層是否上線。若服務流量必須依賴資料庫或 Redis，請透過 `customRoutes` 公開應用程式的就緒狀態處理常式，並將 `readinessProbe` 指向該處理常式。讓它檢查必要的相依服務，並在相依服務無法使用時回傳失敗的 HTTP 狀態碼。

| 探針 | 決定要檢查的項目 |
| --- | --- |
| Startup | 在其他探針接手前，預留足夠的冷啟動時間 |
| Liveness | 檢查程序本身是否仍能處理請求 |
| Readiness | 檢查此複本目前是否可接收正常流量 |

請同時考量 `preStop` Hook 與應用程式關閉所需的時間，來設定終止寬限期，並搭配進行中的請求實際量測滾動更新過程。

## 將 Omnitron Daemon 部署為 StatefulSet {#omnitron-daemon-as-statefulset}

Daemon 需要永續狀態（`~/.omnitron/`）與穩定的識別身分：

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
          ports:
            - { name: tcp,     containerPort: 9700 }   # fleet RPC
            - { name: http,    containerPort: 9801 }   # Netron HTTP RPC
            - { name: ws,      containerPort: 9802 }   # Netron WebSocket
            - { name: metrics, containerPort: 9803 }   # /metrics + /healthz
          env:
            # Point OMNITRON_HOME at the PVC rather than repurposing login HOME.
            - { name: OMNITRON_HOME, value: /var/lib/omnitron }
            - { name: NODE_ENV, value: production }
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
    - { name: tcp,     port: 9700, targetPort: tcp }
    - { name: http,    port: 9801, targetPort: http }
    - { name: ws,      port: 9802, targetPort: ws }
    - { name: metrics, port: 9803, targetPort: metrics }
```

Daemon 本身**不會**直接提供 Console UI —— 那是由獨立的 [`webapp` Deployment](#webapp-deployment)（一個將流量代理至 Daemon `9801`/`9802` 連接埠的 nginx 容器）負責。若要直接連線至 Daemon 的 RPC，維運人員可執行 `kubectl port-forward svc/omnitron 9801`；若要開啟 Console，請改為對 `webapp` Service 執行 port-forward。

## Ingress 設定 {#ingress}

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

兩個主機名稱 —— 一個用於 API（Titan 應用程式），另一個用於 Console 網頁應用程式（由 nginx 提供服務的 [`webapp` Deployment](#webapp-deployment)，**而非** Daemon）。

## 機密資訊管理（Secrets） {#secrets}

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
- **External Secrets Operator**：從 AWS Secrets Manager / GCP Secret Manager / Vault 同步機密資訊。
- **Pod 層級機密管理掛載**（例如 AWS Secrets Store CSI Driver）。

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

`titan-pm` 自身的自動擴展器是在單一程序內的 Worker 集區層級運作；而 HPA 則是在 Pod 層級運作。建議同時併用兩者 —— 以 HPA 處理跨 Pod 擴展，以 `titan-pm` 處理跨 Worker 擴展。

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

在自願性中斷（如節點排空、叢集升級）期間，確保至少有 2 個 Pod 維持運作。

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

僅允許來自 nginx Ingress Controller 的傳入流量；並將傳出流量限制在相同 Namespace 內與 DNS。

## 滾動更新 {#rolling-updates}

```yaml
spec:
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge:       1
      maxUnavailable: 0
```

`maxUnavailable: 0` 可在整個滾動更新期間維持 100% 的服務容量。`maxSurge: 1` 會先新增一個新 Pod，待其進入就緒狀態後，再終止一個舊 Pod。

對於高吞吐量的應用程式，可將 `maxSurge: 25%` 設定上去以加快滾動更新速度。

## 資料庫遷移 {#database-migrations}

作為 initContainer 或部署前 Job 執行：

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

在沒有 Daemon 的容器化部署前 Job 中，請使用獨立命令 `omnitron migrate up --config <file>`（`omnitron infra migrate` 則需要搭配 `--stack` 與 `--review` 針對執行中的 Daemon 堆疊執行）。請將其設定為 Helm 的 pre-install / pre-upgrade Hook。

## Webapp 部署 {#webapp-deployment}

置於 nginx 容器後的靜態資產：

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

這與單機環境中 `omnitron webapp` 的運作方式一致：由 `nginx:alpine` 容器從 `/usr/share/nginx/html` 提供建置完成的 Console SPA，並將 `/netron/`、`/ws`、`/api/health`、`/api/metrics` 代理至 Daemon。在 k8s 中，請將其 upstream 指向 `omnitron` Service（HTTP 為 `9801`、WS 為 `9802`），而非 `host.docker.internal`。

## 可觀測性 {#observability}

- **日誌** → stdout → 叢集日誌彙整系統（Loki / Datadog / ELK）。
- **指標** → 擷取 **Daemon** 在 `9803` 連接埠的 Prometheus 端點（`/metrics`），該端點會彙整各應用程式的 Gauge 指標：
  ```yaml
  # On the omnitron StatefulSet pod template:
  annotations:
    prometheus.io/scrape: 'true'
    prometheus.io/port:   '9803'
    prometheus.io/path:   '/metrics'
  ```
  每個應用程式的 HTTP 傳輸連接埠（例如 `3001`）同樣設有 `/metrics` 路由，但它回傳的是 **JSON 格式的傳輸統計資料且受 Bearer Token 保護** —— 並非 Prometheus 公開格式文字，因此請勿將擷取設定指向該路由。若 Prometheus 執行於主機之外，請將 Daemon 指標連接埠繫結至 `0.0.0.0` 並設定 Bearer Token。
- **追蹤** → 將 OTel Collector 部署為 DaemonSet；應用程式會將追蹤資料匯出至該 Collector（透過 `titan-telemetry-relay`）。
- **警示** → `OmnitronAlerts` 搭配 PrometheusRules。

## 災難復原 {#disaster-recovery}

備份優先順序：

1. **Postgres** —— 託管快照搭配 WAL 封存。
2. **Omnitron Daemon 狀態**（`omnitron-data` PVC）—— 定期建立快照；保留 Daemon 狀態對於維持正常運作時間長條圖的歷史紀錄相當重要。
3. **Secrets** —— 透過機密管理服務本身進行備份。

唯有 Postgres 資料遺失會造成**災難性**的損失，其餘項目皆可重建。

## 成本節省建議 {#cost-savings-tips}

- **Spot / 先占執行個體**用於 Worker 集區；隨選執行個體用於 Daemon。
- **記憶體 requests 等於 limits（絕不可大於 limits），CPU limits 高於 requests**：可避免非預期的 OOM-kill，同時仍能在資源裝箱排程時允許 CPU 突發使用（Kubernetes 會拒絕 `requests.memory` 超過 `limits.memory` 的 Pod）。
- **每個叢集部署一個 Daemon**，而非每個應用程式一個。
- 針對讀取密集型應用程式，僅使用 **`titan-cache` L1** 以避免額外的 Redis 網路跳躍。

## 延伸閱讀 {#see-also}

- [部署概觀](./index.md)
- [PaaS](./paas.md) —— 適用於較小規模的環境
- [叢集與艦隊](./../omnitron/cluster.md) —— 多叢集架構模式
- [可觀測性](./../omnitron/observability.md)
