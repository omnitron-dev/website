---
sidebar_position: 3
id: "zh/deployment/kubernetes"
slug: "/zh/docs/deployment/kubernetes"
title: "Kubernetes 部署"
description: "生产级 Kubernetes 部署模式。"
locale: "zh"
canonicalId: "deployment/kubernetes"
canonicalSha256: "fa9aae4b9f3dd4b7"
---

# Kubernetes 部署 {#kubernetes}

适用于大规模生产环境。基本模式为：每个 Titan 应用对应一个 Deployment，守护进程使用一个 StatefulSet（带有持久化状态），托管的 Postgres 和 Redis 作为独立集群运行。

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

在 Kubernetes 中，有两种可行模式：

| 模式 | 适用场景 |
| ------- | ---- |
| **每个 Pod 一个守护进程**（Omnitron 监管 Pod 内的应用） | 小型集群；每个 Pod 运行一两个服务 |
| **K8s 监管应用**（Omnitron 仅作为控制平面） | 大型集群；每个 Titan 应用一个 Deployment；Omnitron 守护进程作为独立的 StatefulSet 用于控制和检视 |

本页重点介绍模式 2 —— 生产环境的默认选择。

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

### 理解探针 {#understand-the-probes}

该示例对全部三种探针都使用 Netron HTTP `GET /health`。它检查传输层是否在线。如果提供流量必须依赖数据库或 Redis，请通过 `customRoutes` 暴露一个应用就绪处理程序，并将 `readinessProbe` 指向该处理程序。让它检查所需的依赖项，并在依赖项不可用时返回失败的 HTTP 状态码。

| 探针 | 确定检查内容 |
| --- | --- |
| Startup（启动探针） | 在其他探针接管之前，为冷启动留出充足时间 |
| Liveness（存活探针） | 检查进程本身是否仍能处理请求 |
| Readiness（就绪探针） | 检查此副本当前是否可以接收正常流量 |

为 `preStop` 钩子和应用的优雅停机预留足够的终止宽限期（termination grace period）。请结合正在处理的请求实际测量一次滚动更新耗时。

## 将 Omnitron 守护进程部署为 StatefulSet {#omnitron-daemon-as-statefulset}

守护进程需要持久化状态（`~/.omnitron/`）和稳定的网络标识：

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

在配合 `OMNITRON_DATABASE_URL` 时传入 `--master --no-infra --foreground`，可避免在全新的 PVC 上因交互式首次运行提示而退出，或触发本地 Docker 供应。默认情况下，守护进程将 `9700`、`9801` 和 `9802` 绑定到 `127.0.0.1`；在跨 Pod 流量（例如 `webapp` 或集群从节点）访问 `svc/omnitron` 之前，请轮换初始管理员密码，并在 `$OMNITRON_HOME/config.json` 中设置 `"host": "0.0.0.0"`。守护进程本身**不**直接提供 Console UI —— 该界面由独立的 [`webapp` Deployment](#webapp-deployment)（一个代理到守护进程 `9801`/`9802` 端口的 nginx 容器）提供。要直接访问守护进程的 RPC，运维人员可以执行 `kubectl port-forward svc/omnitron 9801`；要打开 Console，请改为对 `webapp` 服务执行端口转发。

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

配置两个主机名 —— 一个用于 API（Titan 应用），另一个用于 Console Web 应用（由 nginx 托管的 [`webapp` Deployment](#webapp-deployment)，**而不是**守护进程）。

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

生产环境可选方案：

- **Sealed Secrets**（Bitnami）：将加密后的 Secret 提交到 Git 仓库。
- **External Secrets Operator**：从 AWS Secrets Manager / GCP Secret Manager / Vault 同步密钥。
- **Pod 级密钥管理器挂载**（例如 AWS Secrets Store CSI Driver）。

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

`titan-pm` 自带的自动扩缩容在进程内的工作池（worker-pool）级别运行；HPA 则在 Pod 级别运行。两者结合使用 —— HPA 负责跨 Pod 扩缩，`titan-pm` 负责跨工作进程扩缩。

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

在自愿中断（如节点排空、集群升级）期间，至少保持 2 个 Pod 处于运行状态。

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

仅允许来自 nginx Ingress 控制器的入站流量；将出站流量限制在当前命名空间内及 DNS。

## 滚动更新 {#rolling-updates}

```yaml
spec:
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge:       1
      maxUnavailable: 0
```

`maxUnavailable: 0` 可在整个滚动更新期间保持 100% 的容量。`maxSurge: 1` 会先创建一个新 Pod，等待其就绪后再终止一个旧 Pod。

对于高吞吐量应用，可设置 `maxSurge: 25%` 以加快滚动更新速度。

## 数据库迁移 {#database-migrations}

作为 `initContainer` 或预部署 `Job` 运行：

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

对于没有守护进程的容器化预部署 Job，请使用独立的 `omnitron migrate up --config <file>` 命令（`omnitron infra migrate` 通过 `--stack` 和 `--review` 操作运行中的守护进程栈）。将其配置为 Helm 的 pre-install / pre-upgrade 钩子。

## Webapp 部署 {#webapp-deployment}

通过 nginx 容器托管静态资源：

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

这与 `omnitron webapp` 在单主机上的行为一致：使用一个 `nginx:alpine` 容器从 `/usr/share/nginx/html` 提供构建好的 Console SPA，并将 `/netron/`、`/ws`、`/api/health` 和 `/api/metrics` 代理到守护进程。在 K8s 中，请将其上游（upstream）指向 `omnitron` Service（HTTP 端口 `9801`，WS 端口 `9802`），而不是 `host.docker.internal`（前提是在轮换初始管理员密码后，已在 `$OMNITRON_HOME/config.json` 中配置了 `"host": "0.0.0.0"`）。

## 可观测性 {#observability}

- **日志** → 标准输出（stdout）→ 集群日志聚合器（Loki / Datadog / ELK）。
- **指标** → **守护进程**在 `9803` 端口暴露的 Prometheus 端点（`/metrics`）聚合了各应用的指标（gauges），但在 `v0.4.48` 中它硬编码绑定到回环地址（`127.0.0.1`），且没有提供绑定主机或 Bearer Token 选项。要从集群 Prometheus 抓取该端点，请在同一个 Pod 中运行抓取/代理 Sidecar 容器（或者通过经过身份验证的 Netron RPC 查询 `OmnitronMetrics`）。每个应用的 HTTP 传输端口（例如 `3001`）也提供了一个 `/metrics` 路由，但它返回的是 **JSON 格式的传输层统计信息，且受 Bearer Token 保护** —— 并非 Prometheus 文本格式指标，因此切勿将抓取配置指向该路由。
- **链路追踪** → 以 DaemonSet 运行 OTel Collector；应用通过 OpenTelemetry SDK/Exporter 导出 Span（如需统一采集日志、指标、事件、健康状态和告警，请使用 `titan-telemetry-relay`）。
- **告警** → `OmnitronAlerts` + PrometheusRules。

## 灾难恢复 {#disaster-recovery}

备份优先级：

1. **Postgres** —— 托管快照 + WAL 归档。
2. **Omnitron 守护进程状态**（`omnitron-data` PVC）—— 定期拍摄快照；守护进程数据的留存对于保留运行时间条（uptime-bar）历史记录至关重要。
3. **Secrets** —— 通过密钥管理器自身进行备份。

只有 Postgres 数据丢失属于**灾难性**损失，其余一切均可重建。

## 成本优化建议 {#cost-savings-tips}

- **工作池使用竞价/抢占式实例（Spot / preemptible）**；守护进程使用按需实例（on-demand）。
- **内存 requests 等于 limits（绝不大于 limits），CPU limits 高于 requests**：在允许装箱（bin-packing）期间突发使用 CPU 的同时，避免意外触发 OOM-kill（Kubernetes 会拒绝 `requests.memory` 超过 `limits.memory` 的 Pod）。
- **每个集群部署一个守护进程**，而不是每个应用部署一个。
- 对于读密集型应用，仅启用 **`titan-cache` L1**，以避免跨网络的 Redis 请求开销。

## 另请参阅 {#see-also}

- [部署概览](./index.md)
- [PaaS](./paas.md) — 适用于较小规模的部署
- [集群与舰队](./../omnitron/cluster.md) — 多集群模式
- [可观测性](./../omnitron/observability.md)
