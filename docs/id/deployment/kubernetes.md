---
sidebar_position: 3
id: "id/deployment/kubernetes"
slug: "/id/docs/deployment/kubernetes"
title: "Penerapan Kubernetes"
description: "Pola deployment Kubernetes siap produksi."
locale: "id"
canonicalId: "deployment/kubernetes"
canonicalSha256: "f282d5da2d386d6e"
---

# Penerapan Kubernetes {#kubernetes}

Untuk produksi berskala besar. Polanya: satu Deployment per aplikasi Titan, satu StatefulSet untuk daemon (beserta state persistennya), serta Postgres + Redis terkelola sebagai kluster terpisah.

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
| **K8s-mengawasi-aplikasi** (Omnitron hanya menjadi control plane) | Kluster besar; satu Deployment per aplikasi Titan; daemon Omnitron sebagai StatefulSet terpisah untuk kontrol/inspeksi |

Halaman ini membahas pola ke-2 — default untuk produksi.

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

Contoh di atas menggunakan Netron HTTP `GET /health` untuk ketiga probe. Endpoint ini memeriksa apakah transport sedang online. Jika basis data atau Redis sangat penting untuk melayani trafik, ekspos handler readiness aplikasi melalui `customRoutes` dan arahkan `readinessProbe` ke handler tersebut. Pastikan handler tersebut memeriksa dependensi yang diperlukan dan mengembalikan status HTTP gagal selama dependensi tidak tersedia.

| Probe | Tentukan apa yang diperiksa |
| --- | --- |
| Startup | Beri waktu yang cukup untuk cold start sebelum probe lain mengambil alih |
| Liveness | Periksa apakah proses itu sendiri masih dapat melayani permintaan |
| Readiness | Periksa apakah replika ini dapat menerima trafik normal sekarang |

Sesuaikan ukuran grace period terminasi untuk hook `preStop` sekaligus proses shutdown aplikasi. Ukur rollout yang sebenarnya saat ada permintaan yang sedang berjalan (in-flight requests).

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

Daemon **tidak** melayani Console UI secara langsung — tugas itu dijalankan oleh [`webapp` Deployment](#webapp-deployment) yang terpisah (sebuah kontainer nginx yang melakukan proxy ke port `9801`/`9802` milik daemon). Untuk menjangkau RPC daemon secara langsung, operator dapat menjalankan `kubectl port-forward svc/omnitron 9801`; untuk membuka Console, lakukan port-forward ke service `webapp` sebagai gantinya.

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

Dua host — satu untuk API (aplikasi Titan), satu untuk webapp Console ([`webapp` Deployment](#webapp-deployment) yang dilayani nginx, **bukan** daemon).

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

Opsi produksi:

- **Sealed Secrets** (Bitnami): commit secret terenkripsi ke git.
- **External Secrets Operator**: sinkronisasi dari AWS Secrets Manager / GCP Secret Manager / Vault.
- **Mount pengelola secret tingkat pod** (misalnya, AWS Secrets Store CSI Driver).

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

Autoscaler bawaan `titan-pm` beroperasi pada tingkat worker-pool di dalam satu proses; HPA beroperasi pada tingkat pod. Gunakan keduanya — HPA untuk penskalaan lintas pod, `titan-pm` untuk lintas worker.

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

Izinkan ingress hanya dari pengontrol ingress nginx; batasi egress ke dalam namespace + DNS.

## Pembaruan bergulir (rolling updates) {#rolling-updates}

```yaml
spec:
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge:       1
      maxUnavailable: 0
```

`maxUnavailable: 0` menjaga kapasitas tetap 100% sepanjang proses rollout. `maxSurge: 1` menambahkan satu pod baru, menunggunya hingga ready, lalu menghentikan satu pod lama.

Untuk aplikasi dengan throughput tinggi, atur `maxSurge: 25%` agar rollout berjalan lebih cepat.

## Migrasi basis data {#database-migrations}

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
          command: ['pnpm', 'omnitron', 'infra', 'migrate']
          env:
            - { name: DATABASE_URL, valueFrom: { secretKeyRef: { name: api-secrets, key: database-url } } }
```

Pasang sebagai hook pre-install / pre-upgrade di Helm.

## Deployment webapp {#webapp-deployment}

Aset statis di belakang kontainer nginx:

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

Ini mencerminkan apa yang dilakukan `omnitron webapp` pada host tunggal: sebuah kontainer `nginx:alpine` yang menyajikan SPA Console hasil build dari `/usr/share/nginx/html` dan melakukan proxy `/netron/`, `/ws`, `/api/health`, `/api/metrics` ke daemon. Di k8s, arahkan upstream-nya ke Service `omnitron` (`9801` HTTP, `9802` WS), bukan ke `host.docker.internal`.

## Observabilitas {#observability}

- **Log** → stdout → agregator log kluster (Loki / Datadog / ELK).
- **Metrik** → lakukan scrape pada endpoint Prometheus milik **daemon** di port `9803` (`/metrics`), yang mengagregasi gauge per aplikasi:
  ```yaml
  # On the omnitron StatefulSet pod template:
  annotations:
    prometheus.io/scrape: 'true'
    prometheus.io/port:   '9803'
    prometheus.io/path:   '/metrics'
  ```
  Port transport HTTP per aplikasi (misalnya `3001`) juga memiliki rute `/metrics`, tetapi rute tersebut mengembalikan **statistik transport JSON dan dibatasi oleh bearer-token** — bukan format teks eksposisi Prometheus, jadi jangan arahkan konfigurasi scrape ke sana. Ikat port metrik daemon ke `0.0.0.0` dan atur bearer token jika Prometheus berjalan di luar host.
- **Trace** → kolektor OTel sebagai DaemonSet; aplikasi mengekspor data ke sana (melalui `titan-telemetry-relay`).
- **Peringatan (Alerts)** → `OmnitronAlerts` + PrometheusRules.

## Pemulihan bencana {#disaster-recovery}

Prioritas cadangan (backup):

1. **Postgres** — snapshot terkelola + pengarsipan WAL.
2. **State daemon Omnitron** (PVC `omnitron-data`) — lakukan snapshot secara berkala; keberlangsungan daemon penting untuk riwayat uptime-bar.
3. **Secrets** — dicadangkan melalui pengelola secret itu sendiri.

Data Postgres adalah satu-satunya kehilangan yang bersifat **katastrofik**. Semua komponen lainnya dapat direkonstruksi.

## Tips penghematan biaya {#cost-savings-tips}

- **Spot / preemptible** untuk worker pool; on-demand untuk daemon.
- **Memory requests > limits, CPU limits > requests**: memberi ruang napas saat terjadi lonjakan beban sekaligus melakukan bin-packing secara efisien.
- **Satu daemon per kluster**, bukan per aplikasi.
- **`titan-cache` hanya L1** untuk aplikasi yang padat baca (read-heavy) guna menghindari hop ke Redis.

## Lihat juga {#see-also}

- [Ikhtisar deployment](./index.md)
- [PaaS](./paas.md) — untuk setup yang lebih kecil
- [Kluster + Fleet](./../omnitron/cluster.md) — pola multi-kluster
- [Observabilitas](./../omnitron/observability.md)
