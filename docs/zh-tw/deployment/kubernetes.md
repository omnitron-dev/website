---
sidebar_position: 3
id: "zh-tw/deployment/kubernetes"
slug: "/zh-tw/docs/deployment/kubernetes"
title: "Kubernetes 部署"
description: "生產環境等級的 Kubernetes 部署模式。"
locale: "zh-tw"
canonicalId: "deployment/kubernetes"
canonicalSha256: "f282d5da2d386d6e"
---

# Kubernetes 部署 {#kubernetes}

適用於大規模生產環境。其架構模式為：每個 Titan 應用程式對應一個 Deployment、daemon 使用一個 StatefulSet（搭配其持久化狀態），並將託管的 Postgres 與 Redis 作為獨立叢集。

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

在 Kubernetes 中有兩種可行模式：

| 模式 | 適用時機 |
| ------- | ---- |
| **每 Pod 一個 Daemon**（由 Omnitron 監督 Pod 內的應用程式） | 小型叢集；每個 Pod 僅執行一或兩個服務 |
| **由 K8s 監督應用程式**（Omnitron 僅作為控制平面） | 大型叢集；每個 Titan 應用程式對應一個 Deployment；Omnitron daemon 作為獨立的 StatefulSet 負責控制與檢視 |

本頁涵蓋模式 2——也就是生產環境的預設模式。

## 個別應用程式 Deployment {#per-app-deployment}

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

### 瞭解探針 {#understand-the-probes}

此範例對這三種探針皆使用 Netron HTTP `GET /health`，藉以檢查傳輸層是否上線。如果必須依賴資料庫或 Redis 才能處理流量，請透過 `customRoutes` 公開應用程式的就緒狀態處理函式，並將 `readinessProbe` 指向該處理函式。讓它檢查必要的相依服務，並在相依服務無法使用時回傳失敗的 HTTP 狀態碼。

| 探針 | 決定要檢查的項目 |
| --- | --- |
| Startup | 在其他探針接手前，預留足夠的冷啟動時間 |
| Liveness | 檢查處理程序本身是否仍能處理請求 |
| Readiness | 檢查此複本目前是否可接收正常流量 |

請同時考量 `preStop` hook 與應用程式關閉所需的時間，來設定適當的終止寬限期，並實際在仍有進行中請求的情況下測量滾動更新的表現。

## 將 Omnitron Daemon 部署為 StatefulSet {#omnitron-daemon-as-statefulset}

Daemon 需要持久化狀態（`~/.omnitron/`）與穩定的身分識別：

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
            # Daemon state lives under $HOME/.omnitron — point HOME at the PVC.
            - { name: HOME,     value: /var/lib/omnitron }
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

Daemon 本身並**不會**直接提供 Console UI——該介面是由獨立的 [`webapp` Deployment](#webapp-deployment) 所提供（一個將流量代理轉發至 daemon `9801`/`9802` 連接埠的 nginx 容器）。若要直接連線至 daemon 的 RPC，維運人員可以執行 `kubectl port-forward svc/omnitron 9801`；若要開啟 Console，則應改為對 `webapp` 服務進行 port-forward。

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

兩個主機名稱——一個用於 API（Titan 應用程式），另一個用於 Console webapp（由 nginx 提供服務的 [`webapp` Deployment](#webapp-deployment)，**而非** daemon）。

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

- **Sealed Secrets**（Bitnami）：將加密後的 secrets 提交至 git。
- **External Secrets Operator**：從 AWS Secrets Manager / GCP Secret Manager / Vault 同步。
- **Pod 層級 secret manager 掛載**（例如 AWS Secrets Store CSI Driver）。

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

`titan-pm` 內建的自動擴展器是在單一處理程序內部的 worker 集區層級運作；HPA 則是在 Pod 層級運作。兩者可搭配使用——以 HPA 負責跨 Pod 擴展，以 `titan-pm` 負責跨 worker 擴展。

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

在自願性中斷（節點排空、叢集升級）期間，確保至少維持 2 個 Pod 正常運作。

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

僅允許來自 nginx ingress controller 的輸入流量；並將輸出流量限制為同一命名空間內與 DNS。

## 滾動更新 {#rolling-updates}

```yaml
spec:
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge:       1
      maxUnavailable: 0
```

`maxUnavailable: 0` 可在整個滾動更新期間維持 100% 的服務容量。`maxSurge: 1` 會先新增一個新的 Pod，等待其進入就緒狀態後，再終止一個舊的 Pod。

對於高吞吐量的應用程式，可設定 `maxSurge: 25%` 以加快滾動更新速度。

## 資料庫遷移 {#database-migrations}

以 initContainer 或部署前 Job 的形式執行：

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
          command: ['pnpm', 'omnitron', 'infra', 'migrate']
          env:
            - { name: DATABASE_URL, valueFrom: { secretKeyRef: { name: api-secrets, key: database-url } } }
```

可將其串接為 Helm 的 pre-install / pre-upgrade hook。

## Webapp 部署 {#webapp-deployment}

置於 nginx 容器背後的靜態資產：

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

這與單機環境中 `omnitron webapp` 的運作方式一致：使用一個 `nginx:alpine` 容器從 `/usr/share/nginx/html` 提供建置完成的 Console SPA，並將 `/netron/`、`/ws`、`/api/health`、`/api/metrics` 代理轉發至 daemon。在 k8s 中，請將其 upstream 指向 `omnitron` Service（HTTP 為 `9801`、WS 為 `9802`），而非 `host.docker.internal`。

## 可觀測性 {#observability}

- **紀錄檔** → stdout → 叢集紀錄檔彙整系統（Loki / Datadog / ELK）。
- **指標** → 透過 `9803` 連接埠（`/metrics`）抓取 **daemon** 的 Prometheus 端點，該端點會彙整個別應用程式的計量指標（gauges）：
  ```yaml
  # On the omnitron StatefulSet pod template:
  annotations:
    prometheus.io/scrape: 'true'
    prometheus.io/port:   '9803'
    prometheus.io/path:   '/metrics'
  ```
  個別應用程式的 HTTP 傳輸連接埠（例如 `3001`）同樣具備 `/metrics` 路由，但該路由回傳的是 **JSON 格式的傳輸統計資料且受 bearer-token 保護**——它並非 Prometheus exposition 文字格式，因此請勿將抓取組態指向該端點。若 Prometheus 執行於主機外部，請將 daemon 的指標連接埠繫結至 `0.0.0.0` 並設定 bearer token。
- **追蹤** → 將 OTel collector 部署為 DaemonSet；應用程式會（透過 `titan-telemetry-relay`）將追蹤資料匯出至該 collector。
- **告警** → `OmnitronAlerts` + PrometheusRules。

## 災難復原 {#disaster-recovery}

備份優先順序：

1. **Postgres** — 託管快照 + WAL 歸檔。
2. **Omnitron daemon 狀態**（`omnitron-data` PVC）— 定期建立快照；daemon 的存續對於保留執行時間長條圖（uptime-bar）的歷史紀錄至關重要。
3. **Secrets** — 透過 secret manager 本身進行備份。

Postgres 資料是唯一會造成**災難性**損失的項目；其餘項目皆可重建。

## 成本節省建議 {#cost-savings-tips}

- Worker 集區可使用 **Spot / 搶占式**執行個體；daemon 則使用隨選執行個體。
- **記憶體 requests > limits、CPU limits > requests**：在流量突增時提供緩衝空間，同時能更有效率地進行資源裝箱配置（bin-packing）。
- **每個叢集僅需一個 daemon**，而非每個應用程式一個。
- 針對讀取密集型應用程式，可僅啟用 **`titan-cache` L1**，以避免額外的 Redis 網路躍點。

## 延伸閱讀 {#see-also}

- [部署總覽](./index.md)
- [PaaS](./paas.md) — 適用於較小規模的架構
- [叢集與機群](./../omnitron/cluster.md) — 多叢集模式
- [可觀測性](./../omnitron/observability.md)
