---
sidebar_position: 3
id: "vi/deployment/kubernetes"
slug: "/vi/docs/deployment/kubernetes"
title: "Triển khai Kubernetes"
description: "Các mô hình triển khai Kubernetes đạt chuẩn production."
locale: "vi"
canonicalId: "deployment/kubernetes"
canonicalSha256: "ffee7765b56b37b4"
---

# Triển khai Kubernetes {#kubernetes}

Dành cho môi trường production quy mô lớn. Mô hình chuẩn: một Deployment cho mỗi ứng dụng Titan, một StatefulSet cho daemon (kèm trạng thái lưu trữ bền vững), và Postgres + Redis được quản lý dưới dạng các cluster riêng biệt.

## Cấu trúc triển khai {#topology}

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

Trong Kubernetes, bạn có hai mô hình hợp lệ:

| Mô hình | Khi nào sử dụng |
| ------- | ---- |
| **Daemon trên mỗi pod** (Omnitron giám sát các ứng dụng bên trong pod) | Các cluster nhỏ; một hoặc hai service trên mỗi pod |
| **K8s giám sát ứng dụng** (Omnitron chỉ đóng vai trò control plane) | Các cluster lớn; một Deployment cho mỗi ứng dụng Titan; Omnitron daemon chạy dưới dạng một StatefulSet riêng để điều khiển và kiểm tra |

Trang này trình bày mô hình 2 — cấu hình mặc định cho production.

## Deployment cho từng ứng dụng {#per-app-deployment}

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

### Hiểu rõ các probe {#understand-the-probes}

Ví dụ trên sử dụng endpoint HTTP `GET /health` của Netron cho cả ba probe. Endpoint này kiểm tra xem tầng transport có đang trực tuyến hay không. Nếu cơ sở dữ liệu hoặc Redis là thành phần thiết yếu để phục vụ lưu lượng truy cập, hãy cung cấp một handler kiểm tra mức độ sẵn sàng của ứng dụng thông qua `customRoutes` và trỏ `readinessProbe` vào handler đó. Cho handler kiểm tra các dependency bắt buộc và trả về mã trạng thái HTTP lỗi khi chúng chưa sẵn sàng.

| Probe | Xác định nội dung cần kiểm tra |
| --- | --- |
| Startup | Dành đủ thời gian cho quá trình khởi động nguội (cold start) trước khi các probe khác tiếp quản |
| Liveness | Kiểm tra xem bản thân tiến trình có còn khả năng xử lý request hay không |
| Readiness | Kiểm tra xem replica này hiện có thể tiếp nhận lưu lượng truy cập thông thường hay không |

Hãy tính toán kích thước của khoảng thời gian chờ kết thúc (termination grace period) sao cho đủ cho cả hook `preStop` lẫn quá trình tắt ứng dụng. Đo lường thực tế một đợt rollout khi đang có các request xử lý dở dang.

## Omnitron daemon dưới dạng StatefulSet {#omnitron-daemon-as-statefulset}

Daemon cần trạng thái lưu trữ bền vững (`~/.omnitron/`) và một danh tính ổn định:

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

Bản thân daemon **không** trực tiếp phục vụ giao diện Console UI — phần đó thuộc về [`webapp` Deployment](#webapp-deployment) riêng biệt (một container nginx đóng vai trò proxy tới cổng `9801`/`9802` của daemon). Để kết nối trực tiếp tới RPC của daemon, người vận hành có thể chạy `kubectl port-forward svc/omnitron 9801`; còn để mở Console, hãy port-forward service `webapp`.

## Cấu hình Ingress {#ingress}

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

Sử dụng hai host — một cho API (các ứng dụng Titan), và một cho ứng dụng web Console ([`webapp` Deployment](#webapp-deployment) do nginx phục vụ, **không** phải daemon).

## Quản lý Secrets {#secrets}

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

Các lựa chọn cho môi trường production:

- **Sealed Secrets** (Bitnami): commit các secret đã mã hóa vào git.
- **External Secrets Operator**: đồng bộ từ AWS Secrets Manager / GCP Secret Manager / Vault.
- **Gắn secret manager ở cấp độ Pod** (ví dụ: AWS Secrets Store CSI Driver).

## Mở rộng với HorizontalPodAutoscaler {#horizontalpodautoscaler}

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

Bộ tự động mở rộng riêng của `titan-pm` hoạt động ở cấp độ worker-pool bên trong một tiến trình; HPA hoạt động ở cấp độ pod. Hãy kết hợp cả hai — HPA để mở rộng giữa các pod, và `titan-pm` để mở rộng giữa các worker.

## Đảm bảo tính sẵn sàng với PodDisruptionBudget {#poddisruptionbudget}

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

Giữ tối thiểu 2 pod luôn hoạt động trong các đợt gián đoạn có chủ đích (rút node, nâng cấp cluster).

## Chính sách mạng NetworkPolicy {#networkpolicy}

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

Chỉ cho phép lưu lượng đi vào (ingress) từ nginx ingress controller; giới hạn lưu lượng đi ra (egress) trong phạm vi nội bộ namespace và DNS.

## Cập nhật luân phiên (Rolling updates) {#rolling-updates}

```yaml
spec:
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge:       1
      maxUnavailable: 0
```

`maxUnavailable: 0` giúp duy trì năng lực phục vụ ở mức 100% trong suốt quá trình rollout. `maxSurge: 1` sẽ tạo thêm một pod mới, chờ pod đó sẵn sàng rồi mới tắt một pod cũ.

Đối với các ứng dụng có thông lượng cao, hãy đặt `maxSurge: 25%` để rollout nhanh hơn.

## Migration cơ sở dữ liệu {#database-migrations}

Chạy dưới dạng một initContainer hoặc một Job trước khi triển khai:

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

Sử dụng lệnh độc lập `omnitron migrate up --config <file>` cho các Job chạy trong container trước khi triển khai khi không có daemon (`omnitron infra migrate` nhắm vào một stack đang chạy với daemon thông qua `--stack` và `--review`). Gắn vào quy trình dưới dạng hook pre-install / pre-upgrade của Helm.

## Triển khai Webapp {#webapp-deployment}

Các tài nguyên tĩnh được phục vụ phía sau một container nginx:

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

Cấu hình này mô phỏng lại cách `omnitron webapp` hoạt động trên một máy chủ đơn lẻ: một container `nginx:alpine` phục vụ Console SPA đã build từ `/usr/share/nginx/html` và proxy các đường dẫn `/netron/`, `/ws`, `/api/health`, `/api/metrics` tới daemon. Trong k8s, hãy trỏ upstream của nó tới Service `omnitron` (`9801` HTTP, `9802` WS) thay vì `host.docker.internal`.

## Khả năng quan sát (Observability) {#observability}

- **Logs** → xuất ra stdout → bộ thu thập log của cluster (Loki / Datadog / ELK).
- **Metrics** → thu thập (scrape) từ Prometheus endpoint của **daemon** trên cổng `9803` (`/metrics`), nơi tổng hợp các chỉ số (gauge) theo từng ứng dụng:
  ```yaml
  # On the omnitron StatefulSet pod template:
  annotations:
    prometheus.io/scrape: 'true'
    prometheus.io/port:   '9803'
    prometheus.io/path:   '/metrics'
  ```
  Cổng HTTP transport của từng ứng dụng (ví dụ: `3001`) cũng có route `/metrics`, nhưng route này trả về **thống kê transport dạng JSON và được bảo vệ bằng bearer token** — nó không phải định dạng văn bản Prometheus exposition, vì vậy đừng trỏ cấu hình scrape vào đó. Hãy bind cổng metrics của daemon vào `0.0.0.0` và thiết lập bearer token nếu Prometheus chạy ngoài máy chủ.
- **Traces** → chạy OTel collector dưới dạng DaemonSet; các ứng dụng xuất dữ liệu tới đó (thông qua `titan-telemetry-relay`).
- **Alerts** → `OmnitronAlerts` + PrometheusRules.

## Phục hồi sau thảm họa (Disaster recovery) {#disaster-recovery}

Thứ tự ưu tiên sao lưu:

1. **Postgres** — bản chụp nhanh (snapshot) được quản lý + lưu trữ WAL (WAL archiving).
2. **Trạng thái Omnitron daemon** (PVC `omnitron-data`) — tạo snapshot định kỳ; việc bảo toàn daemon rất quan trọng đối với lịch sử thanh trạng thái uptime.
3. **Secrets** — được sao lưu thông qua chính hệ thống quản lý secret.

Dữ liệu Postgres là mất mát **nghiêm trọng** duy nhất. Mọi thành phần khác đều có thể được dựng lại.

## Mẹo tối ưu chi phí {#cost-savings-tips}

- **Spot / preemptible** cho các worker pool; sử dụng máy chủ on-demand cho daemon.
- **Đặt memory requests bằng với limits (không bao giờ lớn hơn limits), và CPU limits cao hơn requests**: tránh bị OOM-kill bất ngờ đồng thời vẫn cho phép CPU tăng tốc (burst) khi lập lịch tối ưu tài nguyên (Kubernetes sẽ từ chối các Pod có `requests.memory` vượt quá `limits.memory`).
- **Một daemon cho mỗi cluster**, không chạy riêng cho từng ứng dụng.
- **Chỉ dùng `titan-cache` L1** cho các ứng dụng đọc nhiều để tránh các bước gọi mạng tới Redis.

## Xem thêm {#see-also}

- [Tổng quan về triển khai](./index.md)
- [PaaS](./paas.md) — dành cho các hệ thống quy mô nhỏ hơn
- [Cluster + Fleet](./../omnitron/cluster.md) — các mô hình đa cluster
- [Khả năng quan sát (Observability)](./../omnitron/observability.md)
