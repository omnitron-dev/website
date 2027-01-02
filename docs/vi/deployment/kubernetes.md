---
sidebar_position: 3
id: "vi/deployment/kubernetes"
slug: "/vi/docs/deployment/kubernetes"
title: "Triển khai trên Kubernetes"
description: "Các mô hình triển khai Kubernetes chuẩn production."
locale: "vi"
canonicalId: "deployment/kubernetes"
canonicalSha256: "fa9aae4b9f3dd4b7"
---

# Triển khai trên Kubernetes {#kubernetes}

Dành cho môi trường production quy mô lớn. Mô hình triển khai: một Deployment cho mỗi
ứng dụng Titan, một StatefulSet cho daemon (kèm trạng thái lưu trữ bền vững),
và managed Postgres + Redis chạy dưới dạng các cụm tách biệt.

## Mô hình kiến trúc (Topology) {#topology}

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
| ------- | --------------- |
| **Daemon-per-pod** (Omnitron giám sát các ứng dụng bên trong pod) | Cụm nhỏ; một hoặc hai service trên mỗi pod |
| **K8s-supervises-apps** (Omnitron chỉ đóng vai trò control plane) | Cụm lớn; một Deployment cho mỗi ứng dụng Titan; Omnitron daemon chạy dưới dạng StatefulSet riêng để điều khiển và kiểm tra |

Trang này trình bày mô hình thứ 2 — lựa chọn mặc định cho môi trường production.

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

Ví dụ sử dụng Netron HTTP `GET /health` cho cả ba probe. Endpoint này kiểm tra
xem tầng transport đã sẵn sàng hoạt động hay chưa. Nếu cơ sở dữ liệu hoặc Redis là thành phần thiết yếu để phục vụ
lưu lượng truy cập, hãy mở một handler kiểm tra readiness của ứng dụng thông qua `customRoutes` và
trỏ `readinessProbe` vào handler đó. Cho handler kiểm tra các dependency bắt buộc
và trả về mã trạng thái HTTP lỗi khi chúng chưa sẵn sàng.

| Probe | Quyết định nội dung kiểm tra |
| --- | --- |
| Startup | Dành đủ thời gian cho quá trình khởi động nguội (cold start) trước khi các probe khác tiếp quản |
| Liveness | Kiểm tra xem bản thân tiến trình còn khả năng xử lý request hay không |
| Readiness | Kiểm tra xem replica này đã sẵn sàng nhận lưu lượng truy cập bình thường ngay lúc này hay chưa |

Cấu hình khoảng thời gian chờ tắt (termination grace period) đủ lớn cho cả hook `preStop` và quá trình
tắt ứng dụng. Hãy đo đạc thực tế một đợt rollout khi đang có request xử lý dở dang.

## Omnitron daemon dưới dạng StatefulSet {#omnitron-daemon-as-statefulset}

Daemon cần lưu trữ trạng thái bền vững (`~/.omnitron/`) và có định danh
ổn định:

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

Việc truyền `--master --no-infra --foreground` cùng với `OMNITRON_DATABASE_URL` giúp tránh
việc thoát do tương tác ở lần chạy đầu tiên và tránh khởi tạo Docker cục bộ trên một PVC mới. Theo
mặc định, daemon bind các cổng `9700`, `9801` và `9802` vào `127.0.0.1`; trước khi
lưu lượng liên pod (như `webapp` hoặc các fleet slave) có thể kết nối tới `svc/omnitron`,
hãy xoay vòng mật khẩu quản trị viên khởi tạo sẵn và đặt `"host": "0.0.0.0"` trong
`$OMNITRON_HOME/config.json`. Bản thân daemon **không** trực tiếp phục vụ giao diện Console UI — phần đó thuộc về
[`webapp` Deployment](#webapp-deployment) tách biệt (một container nginx
làm proxy tới cổng `9801`/`9802` của daemon). Để kết nối trực tiếp tới
RPC của daemon, người vận hành có thể chạy
`kubectl port-forward svc/omnitron 9801`; để mở Console,
hãy port-forward tới service `webapp`.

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

Hai host — một cho API (các ứng dụng Titan), một cho Console
webapp ([`webapp` Deployment](#webapp-deployment) phục vụ qua nginx,
**không** phải daemon).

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
- **External Secrets Operator**: đồng bộ từ AWS Secrets Manager /
  GCP Secret Manager / Vault.
- **Mount secret manager ở cấp độ Pod** (ví dụ: AWS Secrets Store CSI
  Driver).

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

Bộ autoscaler tích hợp của `titan-pm` hoạt động ở cấp độ worker-pool
bên trong một tiến trình; còn HPA hoạt động ở cấp độ pod. Hãy kết hợp cả hai —
HPA để mở rộng giữa các pod, `titan-pm` để mở rộng giữa các worker.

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

Giữ tối thiểu 2 pod luôn hoạt động trong các đợt gián đoạn chủ động (rút node để bảo trì,
nâng cấp cụm).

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

Chỉ cho phép ingress từ nginx ingress controller; giới hạn
egress chỉ đi trong cùng namespace + DNS.

## Cập nhật cuốn chiếu (Rolling updates) {#rolling-updates}

```yaml
spec:
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge:       1
      maxUnavailable: 0
```

`maxUnavailable: 0` giữ năng lực xử lý ở mức 100% trong suốt quá trình
rollout. `maxSurge: 1` thêm một pod mới, đợi pod đó chuyển sang trạng thái
ready, rồi mới tắt một pod cũ.

Với các ứng dụng thông lượng cao, hãy đặt `maxSurge: 25%` để rollout
nhanh hơn.

## Migration cơ sở dữ liệu {#database-migrations}

Chạy dưới dạng initContainer hoặc Job trước khi triển khai (pre-deploy Job):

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

Sử dụng lệnh độc lập `omnitron migrate up --config <file>` cho các Job
pre-deploy chạy trong container không có daemon (`omnitron infra migrate` nhắm tới một stack daemon đang chạy với
`--stack` và `--review`). Gắn vào pipeline dưới dạng hook Helm pre-install / pre-upgrade.

## Triển khai Webapp {#webapp-deployment}

Các tài nguyên tĩnh (static assets) đặt phía sau một container nginx:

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

Cấu hình này mô phỏng lại cách `omnitron webapp` hoạt động trên một host đơn lẻ: một
container `nginx:alpine` phục vụ Console SPA đã build từ
`/usr/share/nginx/html` và proxy các đường dẫn `/netron/`, `/ws`,
`/api/health`, `/api/metrics` tới daemon. Trong k8s, hãy trỏ
upstream của nó tới Service `omnitron` (`9801` HTTP, `9802` WS)
thay vì `host.docker.internal` (sau khi đã cấu hình `"host": "0.0.0.0"`
trong `$OMNITRON_HOME/config.json` và xoay vòng mật khẩu
admin khởi tạo sẵn).

## Giám sát và quan sát hệ thống (Observability) {#observability}

- **Logs** → stdout → trình thu thập log của cụm (Loki / Datadog /
  ELK).
- **Metrics** → endpoint Prometheus của **daemon** trên cổng `9803`
  (`/metrics`) tổng hợp các gauge theo từng ứng dụng, nhưng trong phiên bản `v0.4.48` nó được
  hardcode gắn với loopback (`127.0.0.1`) và không có tùy chọn bind-host hay
  bearer-token. Để scrape từ Prometheus của cụm, hãy chạy một
  sidecar scrape/proxy trong cùng pod (hoặc truy vấn `OmnitronMetrics` qua
  Netron RPC đã xác thực). Cổng HTTP transport của từng ứng dụng (ví dụ
  `3001`) cũng có route `/metrics`, nhưng nó trả về **thống kê transport
  dạng JSON và được bảo vệ bằng bearer-token** — đây không phải định dạng
  Prometheus exposition text, vì vậy đừng trỏ cấu hình scrape vào đó.
- **Traces** → OTel collector chạy dưới dạng DaemonSet; các ứng dụng xuất span thông qua
  OpenTelemetry SDK/exporter (đối với logs, metrics, events, health
  và alerts, hãy dùng `titan-telemetry-relay`).
- **Alerts** → `OmnitronAlerts` + PrometheusRules.

## Khôi phục sau thảm họa {#disaster-recovery}

Thứ tự ưu tiên sao lưu:

1. **Postgres** — managed snapshots + lưu trữ WAL.
2. **Trạng thái Omnitron daemon** (PVC `omnitron-data`) — chụp snapshot
   định kỳ; việc giữ lại được dữ liệu của daemon rất quan trọng cho
   lịch sử thanh trạng thái uptime (uptime-bar).
3. **Secrets** — được sao lưu thông qua chính secret manager.

Dữ liệu Postgres là thành phần duy nhất nếu mất sẽ gây **thảm họa nghiêm trọng**.
Mọi thứ khác đều có thể tái tạo lại được.

## Mẹo tối ưu chi phí {#cost-savings-tips}

- **Spot / preemptible** cho các worker pool; on-demand cho
  daemon.
- **Memory requests bằng với limits (không bao giờ lớn hơn limits), CPU limits cao hơn requests**:
  tránh bị OOM-kill bất ngờ trong khi vẫn cho phép CPU burst khi xếp lịch bin-packing
  (Kubernetes sẽ từ chối các Pod có `requests.memory` vượt quá `limits.memory`).
- **Một daemon cho mỗi cụm**, không tạo cho từng ứng dụng.
- **`titan-cache` chỉ dùng tầng L1** cho các ứng dụng đọc nhiều để tránh tốn thêm hop
  tới Redis.

## Xem thêm {#see-also}

- [Tổng quan về triển khai](./index.md)
- [PaaS](./paas.md) — dành cho các hệ thống quy mô nhỏ hơn
- [Cluster + Fleet](./../omnitron/cluster.md) — các mô hình đa cụm
- [Observability](./../omnitron/observability.md)
