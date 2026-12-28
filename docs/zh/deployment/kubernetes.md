---
sidebar_position: 3
id: "zh/deployment/kubernetes"
slug: "/zh/docs/deployment/kubernetes"
title: "Kubernetes 部署"
description: "生产级 Kubernetes 部署模式。"
locale: "zh"
canonicalId: "deployment/kubernetes"
canonicalSha256: "ffee7765b56b37b4"
---

# Kubernetes 部署 {#kubernetes}

适用于大规模生产环境。其架构模式为：每个 Titan 应用对应一个 Deployment，守护进程（连同其持久化状态）使用一个 StatefulSet，托管的 Postgres 和 Redis 作为独立集群运行。

## 拓扑结构 {#topology}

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

在 Kubernetes 中有两种可行模式：

| 模式 | 适用场景 |
| ------- | ---- |
| **每 Pod 一个守护进程**（Omnitron 监管 Pod 内的应用） | 小型集群；每个 Pod 运行一两个服务 |
| **K8s 监管应用**（Omnitron 仅作为控制面） | 大型集群；每个 Titan 应用一个 Deployment；Omnitron 守护进程作为独立的 StatefulSet 负责控制与检查 |

本页介绍模式 2 —— 生产环境的默认方案。

## 单应用 Deployment {#per-app-deployment}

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

### 理解探针配置 {#understand-the-probes}

示例对这三种探针均使用 Netron HTTP 的 `GET /health` 端点。它仅检查传输层是否在线。如果数据库或 Redis 是提供服务流量所必需的依赖，请通过 `customRoutes` 暴露一个应用级就绪检查处理器，并将 `readinessProbe` 指向该处理器。让它检查所需依赖，并在依赖不可用时返回失败的 HTTP 状态码。

| 探针 | 确定检查内容 |
| --- | --- |
| Startup | 在其他探针接管之前，为冷启动留出足够时间 |
| Liveness | 检查进程本身是否仍能处理请求 |
| Readiness | 检查当前副本此刻是否可以接收正常流量 |

根据 `preStop` 钩子和应用关闭过程的总耗时合理设置终止宽限期（termination grace period），并在存在进行中（in-flight）请求的实际滚动发布中进行实测。

## 将 Omnitron 守护进程部署为 StatefulSet {#omnitron-daemon-as-statefulset}

守护进程需要持久化状态（`~/.omnitron/`）以及稳定的网络标识：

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

守护进程本身**并不**直接提供 Console UI 服务——这部分由独立的 [`webapp` Deployment](#webapp-deployment)（一个代理到守护进程 `9801`/`9802` 端口的 nginx 容器）负责。如需直接访问守护进程的 RPC，运维人员可以执行 `kubectl port-forward svc/omnitron 9801`；如需打开 Console，则应改为对 `webapp` 服务执行端口转发。

## Ingress 入口配置 {#ingress}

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

配置两个域名——一个用于 API（Titan 应用），另一个用于 Console Web 应用（由 nginx 提供服务的 [`webapp` Deployment](#webapp-deployment)，而**非**守护进程本身）。

## Secrets 密钥管理 {#secrets}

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

生产环境可选方案：

- **Sealed Secrets**（Bitnami）：将加密后的 Secret 提交至 Git 仓库。
- **External Secrets Operator**：从 AWS Secrets Manager、GCP Secret Manager 或 Vault 同步。
- **Pod 级密钥管理器挂载**（例如 AWS Secrets Store CSI Driver）。

## HorizontalPodAutoscaler 自动扩缩容 {#horizontalpodautoscaler}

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

`titan-pm` 自带的自动扩缩器作用于单进程内的工作池（worker-pool）级别；HPA 则作用于 Pod 级别。建议同时使用两者——用 HPA 实现跨 Pod 扩缩容，用 `titan-pm` 实现跨工作线程（worker）扩缩容。

## PodDisruptionBudget 中断预算 {#poddisruptionbudget}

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

在主动中断操作（如节点排空、集群升级）期间，确保至少有 2 个 Pod 保持运行。

## NetworkPolicy 网络策略 {#networkpolicy}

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

仅允许来自 nginx Ingress Controller 的入站流量；将出站流量限制为同命名空间内访问及 DNS 解析。

## 滚动更新 {#rolling-updates}

```yaml
spec:
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge:       1
      maxUnavailable: 0
```

`maxUnavailable: 0` 可在整个滚动发布期间保持 100% 的可用容量。`maxSurge: 1` 会先新增一个 Pod，等待其就绪后再终止一个旧 Pod。

对于高吞吐量应用，可将 `maxSurge` 设为 `25%` 以加快发布速度。

## 数据库迁移 {#database-migrations}

作为 initContainer 或部署前 Job 运行：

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

对于不包含守护进程的容器化部署前 Job，请使用独立的 `omnitron migrate up --config <file>` 命令（`omnitron infra migrate` 则通过 `--stack` 和 `--review` 作用于运行中的守护进程栈）。可将其配置为 Helm 的 pre-install / pre-upgrade 钩子。

## Webapp 部署 {#webapp-deployment}

将静态资源置于 nginx 容器之后：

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

这与 `omnitron webapp` 在单机上的行为一致：使用 `nginx:alpine` 容器从 `/usr/share/nginx/html` 提供构建后的 Console SPA，并将 `/netron/`、`/ws`、`/api/health` 和 `/api/metrics` 代理至守护进程。在 Kubernetes 中，将其上游地址指向 `omnitron` Service（`9801` 为 HTTP，`9802` 为 WS），而非 `host.docker.internal`。

## 可观测性 {#observability}

- **日志** → 标准输出（stdout） → 集群日志聚合器（Loki / Datadog / ELK）。
- **指标** → 抓取**守护进程**在 `9803` 端口暴露的 Prometheus 端点（`/metrics`），该端点会聚合各应用的仪表盘指标（gauge）：
  ```yaml
  # On the omnitron StatefulSet pod template:
  annotations:
    prometheus.io/scrape: 'true'
    prometheus.io/port:   '9803'
    prometheus.io/path:   '/metrics'
  ```
  每个应用的 HTTP 传输端口（例如 `3001`）也提供 `/metrics` 路由，但它返回的是 **JSON 格式的传输统计信息，且受 Bearer Token 保护**——并非 Prometheus 文本格式，因此切勿将抓取配置指向该路由。如果 Prometheus 运行在宿主机之外，请将守护进程指标端口绑定到 `0.0.0.0` 并设置 Bearer Token。
- **链路追踪** → 将 OTel Collector 部署为 DaemonSet，各应用通过 `titan-telemetry-relay` 向其导出追踪数据。
- **告警** → `OmnitronAlerts` + PrometheusRules。

## 灾难恢复 {#disaster-recovery}

备份优先级：

1. **Postgres** —— 托管快照 + WAL 归档。
2. **Omnitron 守护进程状态**（`omnitron-data` PVC）—— 定期创建快照；保留守护进程状态对于维持运行时间状态栏（uptime-bar）历史记录至关重要。
3. **Secrets** —— 通过密钥管理器自身进行备份。

唯有 Postgres 数据丢失会造成**灾难性**后果，其余一切均可重建。

## 成本优化建议 {#cost-savings-tips}

- **工作节点池使用 Spot / 抢占式实例**；守护进程使用按需实例。
- **内存请求（requests）等于上限（limits）（切勿大于 limits），CPU 上限高于请求**：在避免意外触发 OOM-kill 的同时，仍允许在装箱调度（bin-packing）期间突发使用 CPU（Kubernetes 会拒绝 `requests.memory` 大于 `limits.memory` 的 Pod）。
- **每个集群一个守护进程**，而不是每个应用一个。
- **读密集型应用仅启用 `titan-cache` L1 缓存**，以减少 Redis 网络跳转。

## 另请参阅 {#see-also}

- [部署概览](./index.md)
- [PaaS](./paas.md) — 适用于较小规模的部署
- [集群与舰队](./../omnitron/cluster.md) — 多集群模式
- [可观测性](./../omnitron/observability.md)
