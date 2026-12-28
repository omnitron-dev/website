---
sidebar_position: 3
id: "id/deployment/kubernetes"
slug: "/id/docs/deployment/kubernetes"
title: "Deployment Kubernetes"
description: "Pola deployment Kubernetes berstandar produksi."
locale: "id"
canonicalId: "deployment/kubernetes"
canonicalSha256: "ffee7765b56b37b4"
---

# Kubernetes {#kubernetes}

Untuk skala produksi. Polanya: satu Deployment per aplikasi Titan, satu StatefulSet untuk daemon (beserta state persistennya), serta Postgres + Redis terkelola sebagai kluster terpisah.

## Topologi {#topology}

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

Di Kubernetes, Anda memiliki dua pola yang valid:

| Pola | Kapan digunakan |
| ------- | ---- |
| **Daemon-per-pod** (Omnitron mengawasi aplikasi di dalam pod) | Kluster kecil; satu atau dua layanan per pod |
| **K8s-supervises-apps** (Omnitron hanya bertindak sebagai control plane) | Kluster besar; satu Deployment per aplikasi Titan; daemon Omnitron sebagai StatefulSet terpisah untuk kontrol/inspeksi |

Halaman ini membahas pola 2 — konfigurasi default untuk produksi.

## Deployment per aplikasi {#per-app-deployment}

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

### Memahami probe {#understand-the-probes}

Contoh di atas menggunakan Netron HTTP `GET /health` untuk ketiga probe. Endpoint ini memeriksa apakah transport sedang online. Jika database atau Redis merupakan komponen penting untuk melayani trafik, ekspos handler kesiapan aplikasi melalui `customRoutes` dan arahkan `readinessProbe` ke handler tersebut. Pastikan handler tersebut memeriksa dependensi yang diperlukan dan mengembalikan status HTTP gagal selama dependensi tersebut belum tersedia.

| Probe | Tentukan apa yang diperiksa |
| --- | --- |
| Startup | Berikan waktu yang cukup untuk cold start sebelum probe lain mengambil alih |
| Liveness | Periksa apakah proses itu sendiri masih dapat melayani permintaan |
| Readiness | Periksa apakah replika ini sudah dapat menerima trafik normal sekarang |

Atur ukuran termination grace period agar mencukupi untuk hook `preStop` maupun proses shutdown aplikasi. Ukur proses rollout yang sesungguhnya saat terdapat in-flight requests.

## Daemon Omnitron sebagai StatefulSet {#omnitron-daemon-as-statefulset}

Daemon membutuhkan state persisten (`~/.omnitron/`) dan identitas yang stabil:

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

Daemon **tidak** menyajikan UI Console itu sendiri — tugas tersebut ditangani oleh [`webapp` Deployment](#webapp-deployment) yang terpisah (kontainer nginx yang melakukan proxy ke port `9801`/`9802` milik daemon). Untuk menjangkau RPC daemon secara langsung, operator dapat menjalankan `kubectl port-forward svc/omnitron 9801`; untuk membuka Console, lakukan port-forward ke service `webapp` sebagai gantinya.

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

Dua host — satu untuk API (aplikasi Titan), dan satu untuk webapp Console ([`webapp` Deployment](#webapp-deployment) yang disajikan oleh nginx, **bukan** daemon).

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

Opsi untuk produksi:

- **Sealed Secrets** (Bitnami): commit secret terenkripsi ke git.
- **External Secrets Operator**: sinkronkan dari AWS Secrets Manager / GCP Secret Manager / Vault.
- **Mount secret manager tingkat pod** (misalnya, AWS Secrets Store CSI Driver).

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

Autoscaler bawaan `titan-pm` beroperasi di tingkat worker-pool di dalam sebuah proses; HPA beroperasi di tingkat pod. Gunakan keduanya — HPA untuk penskalaan lintas pod, `titan-pm` untuk penskalaan lintas worker.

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

Menjaga setidaknya 2 pod tetap aktif selama gangguan sukarela (node drain, pembaruan kluster).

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

Izinkan ingress hanya dari nginx ingress controller; batasi egress hanya ke dalam namespace yang sama + DNS.

## Pembaruan bergulir {#rolling-updates}

```yaml
spec:
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge:       1
      maxUnavailable: 0
```

`maxUnavailable: 0` menjaga kapasitas tetap 100% selama proses rollout. `maxSurge: 1` menambahkan satu pod baru, menunggunya hingga siap, lalu menghentikan satu pod lama.

Untuk aplikasi dengan throughput tinggi, atur `maxSurge: 25%` agar rollout berjalan lebih cepat.

## Migrasi database {#database-migrations}

Jalankan sebagai initContainer atau Job pra-deploy:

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

Gunakan `omnitron migrate up --config <file>` secara mandiri untuk Job pra-deploy berbasis kontainer tanpa daemon (`omnitron infra migrate` menargetkan stack daemon yang aktif dengan `--stack` dan `--review`). Pasang sebagai hook pre-install / pre-upgrade Helm.

## Deployment webapp {#webapp-deployment}

Aset statis di balik kontainer nginx:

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

Pola ini mencerminkan cara kerja `omnitron webapp` pada satu host: sebuah kontainer `nginx:alpine` yang menyajikan SPA Console hasil build dari `/usr/share/nginx/html` serta melakukan proxy untuk `/netron/`, `/ws`, `/api/health`, dan `/api/metrics` ke daemon. Di k8s, arahkan upstream-nya ke Service `omnitron` (`9801` HTTP, `9802` WS), bukan `host.docker.internal`.

## Observabilitas {#observability}

- **Log** → stdout → agregator log kluster (Loki / Datadog / ELK).
- **Metrik** → scrape endpoint Prometheus milik **daemon** pada port `9803` (`/metrics`), yang menggabungkan gauge per aplikasi:
  ```yaml
  # On the omnitron StatefulSet pod template:
  annotations:
    prometheus.io/scrape: 'true'
    prometheus.io/port:   '9803'
    prometheus.io/path:   '/metrics'
  ```
  Port transport HTTP per aplikasi (misalnya `3001`) juga memiliki rute `/metrics`, tetapi rute tersebut mengembalikan **statistik transport JSON dan dilindungi oleh bearer token** — rute ini bukan teks eksposisi Prometheus, jadi jangan arahkan konfigurasi scrape ke sana. Bind port metrik daemon ke `0.0.0.0` dan atur bearer token jika Prometheus berjalan di luar host.
- **Trace** → kolektor OTel sebagai DaemonSet; aplikasi mengekspor ke sana (melalui `titan-telemetry-relay`).
- **Peringatan** → `OmnitronAlerts` + PrometheusRules.

## Pemulihan bencana {#disaster-recovery}

Prioritas pencadangan:

1. **Postgres** — snapshot terkelola + pengarsipan WAL.
2. **State daemon Omnitron** (PVC `omnitron-data`) — lakukan snapshot secara berkala; kelangsungan daemon penting untuk riwayat uptime-bar.
3. **Secrets** — dicadangkan melalui secret manager itu sendiri.

Data Postgres adalah satu-satunya kehilangan yang bersifat **katastrofik**. Semua hal lainnya dapat direkonstruksi kembali.

## Tips penghematan biaya {#cost-savings-tips}

- **Spot / preemptible** untuk worker pool; on-demand untuk daemon.
- **Request memori sama dengan limit (jangan pernah lebih besar dari limit), limit CPU di atas request**: menghindari kejutan OOM-kill sambil tetap membiarkan CPU melakukan burst saat bin-packing (Kubernetes menolak Pod yang memiliki `requests.memory` melebihi `limits.memory`).
- **Satu daemon per kluster**, bukan per aplikasi.
- **`titan-cache` L1 saja** untuk aplikasi yang banyak melakukan pembacaan guna menghindari hop ke Redis.

## Lihat juga {#see-also}

- [Ringkasan deployment](./index.md)
- [PaaS](./paas.md) — untuk setup yang lebih kecil
- [Kluster + Armada](./../omnitron/cluster.md) — pola multi-kluster
- [Observabilitas](./../omnitron/observability.md)
