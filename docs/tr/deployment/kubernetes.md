---
sidebar_position: 3
id: "tr/deployment/kubernetes"
slug: "/tr/docs/deployment/kubernetes"
title: "Kubernetes Dağıtımı"
description: "Üretim düzeyinde Kubernetes dağıtım kalıpları."
locale: "tr"
canonicalId: "deployment/kubernetes"
canonicalSha256: "ffee7765b56b37b4"
---

# Kubernetes {#kubernetes}

Ölçeklenebilir üretim ortamları için. Temel kalıp: her Titan uygulaması
için bir Deployment, daemon için (kalıcı durumuyla birlikte) bir
StatefulSet ve ayrı kümeler olarak yönetilen Postgres + Redis.

## Topoloji {#topology}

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

Kubernetes'te geçerli iki kalıp vardır:

| Kalıp | Ne zaman |
| ------- | ---- |
| **Pod başına daemon** (Omnitron, pod içindeki uygulamaları denetler) | Küçük kümeler; pod başına bir veya iki servis |
| **Uygulamaları K8s denetler** (Omnitron yalnızca kontrol düzlemidir) | Büyük kümeler; her Titan uygulaması için bir Deployment; kontrol/inceleme için ayrı bir StatefulSet olarak Omnitron daemon |

Bu sayfa, üretim ortamı varsayılanı olan 2. kalıbı ele alır.

## Uygulama başına Deployment {#per-app-deployment}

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

### Probları anlama {#understand-the-probes}

Örnek, her üç prob için de Netron HTTP `GET /health` uç noktasını kullanır. Bu
uç nokta, aktarım katmanının çevrimiçi olup olmadığını kontrol eder. Trafiğe
hizmet vermek için bir veritabanı veya Redis zorunluysa, `customRoutes`
üzerinden bir uygulama hazırlık (readiness) işleyicisi sunun ve `readinessProbe`
ayarını bu işleyiciye yönlendirin. İşleyicinin gerekli bağımlılıkları kontrol
etmesini ve bunlar erişilemez durumdayken başarısız bir HTTP durum kodu
döndürmesini sağlayın.

| Prob | Ne kontrol edileceğine karar verin |
| --- | --- |
| Startup | Diğer problar devralmadan önce soğuk başlatma (cold start) için yeterli süre tanıyın |
| Liveness | Sürecin kendisinin hâlâ isteklere yanıt verip veremediğini kontrol edin |
| Readiness | Bu replikanın şu anda normal trafiği kabul edip edemeyeceğini kontrol edin |

Sonlandırma ek süresini (termination grace period) hem `preStop` kancası hem
de uygulama kapatma süresi için uygun şekilde boyutlandırın. İşlemdeki
isteklerle (in-flight requests) gerçek bir dağıtımı (rollout) ölçümleyin.

## StatefulSet olarak Omnitron daemon {#omnitron-daemon-as-statefulset}

Daemon'ın kalıcı duruma (`~/.omnitron/`) ve kararlı bir kimliğe ihtiyacı
vardır:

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

Daemon, Console arayüzünü doğrudan **sunmaz** — bunu ayrı
[`webapp` Deployment](#webapp-deployment) bileşeni üstlenir (`9801`/`9802`
portları üzerinden daemon'a proxy yapan bir nginx konteyneri). Operatörler
daemon'ın RPC uç noktasına doğrudan ulaşmak için
`kubectl port-forward svc/omnitron 9801` komutunu kullanabilir; Console'u
açmak için ise bunun yerine `webapp` servisine port yönlendirmesi yapmalıdır.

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

İki alan adı (host) — biri API (Titan uygulamaları), diğeri ise Console
web uygulaması için (daemon'a **değil**, nginx tarafından sunulan
[`webapp` Deployment](#webapp-deployment) bileşenine).

## Gizli Bilgiler (Secrets) {#secrets}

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

Üretim seçenekleri:

- **Sealed Secrets** (Bitnami): şifrelenmiş gizli bilgileri git'e işleyin.
- **External Secrets Operator**: AWS Secrets Manager / GCP Secret Manager /
  Vault üzerinden senkronize edin.
- **Pod düzeyinde secret manager bağlama** (ör. AWS Secrets Store CSI Driver).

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

`titan-pm`'in kendi otomatik ölçekleyicisi bir süreç içindeki worker havuzu
düzeyinde çalışır; HPA ise pod düzeyinde çalışır. İkisini birden kullanın —
podlar arası ölçekleme için HPA, workerlar arası ölçekleme için `titan-pm`.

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

Planlı kesintiler (düğüm boşaltma, küme yükseltmeleri) sırasında en az 2 podun
ayakta kalmasını sağlar.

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

Yalnızca nginx ingress denetleyicisinden gelen trafiğe (ingress) izin verin;
giden trafiği (egress) ad alanı içi (in-namespace) + DNS ile sınırlandırın.

## Sıralı güncellemeler (Rolling updates) {#rolling-updates}

```yaml
spec:
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge:       1
      maxUnavailable: 0
```

`maxUnavailable: 0` değeri, dağıtım (rollout) boyunca kapasiteyi %100'de
tutar. `maxSurge: 1` yeni bir pod ekler, hazır olmasını bekler ve ardından
eski podlardan birini sonlandırır.

Yüksek iş hacmine sahip uygulamalar için daha hızlı dağıtımlar adına
`maxSurge: 25%` değerini ayarlayın.

## Veritabanı geçişleri (migrations) {#database-migrations}

Bir initContainer veya dağıtım öncesi (pre-deploy) Job olarak çalıştırın:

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

Daemon olmadan konteynerleştirilmiş dağıtım öncesi Job'lar için tek başına
çalışan `omnitron migrate up --config <file>` komutunu kullanın
(`omnitron infra migrate`, `--stack` ve `--review` ile canlı bir daemon
yığınını hedefler). Helm pre-install / pre-upgrade kancası olarak bağlayın.

## Webapp dağıtımı {#webapp-deployment}

Bir nginx konteyneri arkasında statik varlıklar:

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

Bu yapı, `omnitron webapp` komutunun tek bir ana makinede yaptığı işi
yansıtır: derlenmiş Console SPA'sını `/usr/share/nginx/html` dizininden sunan
ve `/netron/`, `/ws`, `/api/health`, `/api/metrics` yollarını daemon'a proxy
eden bir `nginx:alpine` konteyneri. Kubernetes'te upstream adresini
`host.docker.internal` yerine `omnitron` Servisine (`9801` HTTP, `9802` WS)
yönlendirin.

## Gözlemlenebilirlik {#observability}

- **Günlükler (Logs)** → stdout → küme günlük toplayıcısı (Loki / Datadog /
  ELK).
- **Metrikler (Metrics)** → uygulama başına göstergeleri (gauges) toplayan
  **daemon'ın** `9803` portundaki Prometheus uç noktasını (`/metrics`)
  kazıyın (scrape):
  ```yaml
  # On the omnitron StatefulSet pod template:
  annotations:
    prometheus.io/scrape: 'true'
    prometheus.io/port:   '9803'
    prometheus.io/path:   '/metrics'
  ```
  Uygulama başına HTTP aktarım portunda da (ör. `3001`) bir `/metrics` rotası
  vardır, ancak bu rota **JSON aktarım istatistikleri döndürür ve bearer-token
  ile korunur** — Prometheus exposition metni değildir, bu nedenle kazıma
  yapılandırmasını buraya yönlendirmeyin. Prometheus farklı bir makinede
  çalışıyorsa daemon metrik portunu `0.0.0.0` adresine bağlayın ve bir bearer
  token belirleyin.
- **İzler (Traces)** → DaemonSet olarak OTel collector; uygulamalar izleri
  (`titan-telemetry-relay` aracılığıyla) buraya dışa aktarır.
- **Uyarılar (Alerts)** → `OmnitronAlerts` + PrometheusRules.

## Felaket kurtarma {#disaster-recovery}

Yedekleme öncelikleri:

1. **Postgres** — yönetilen anlık görüntüler (snapshots) + WAL arşivleme.
2. **Omnitron daemon durumu** (`omnitron-data` PVC) — düzenli olarak anlık
   görüntü alın; çalışma süresi çubuğu (uptime-bar) geçmişi için daemon'ın
   ayakta kalması önemlidir.
3. **Gizli Bilgiler (Secrets)** — secret manager'ın kendisi üzerinden
   yedeklenir.

**Yıkıcı (felaket düzeyinde)** kayba yol açacak tek veri Postgres verisidir.
Diğer her şey yeniden oluşturulabilir.

## Maliyet tasarrufu ipuçları {#cost-savings-tips}

- Worker havuzları için **Spot / preemptible** örnekler; daemon için
  on-demand örnekler kullanın.
- **Bellek isteklerini (requests) limitlere eşit tutun (asla limitlerden
  büyük olmasın), CPU limitlerini ise isteklerin üzerinde belirleyin**: bu,
  bin-packing sırasında CPU patlamalarına (burst) izin verirken OOM-kill
  sürprizlerini önler (Kubernetes, `requests.memory` değeri `limits.memory`
  değerini aşan Podları reddeder).
- Uygulama başına değil, **küme başına bir daemon** çalıştırın.
- Redis atlamalarından (hops) kaçınmak için okuma ağırlıklı uygulamalarda
  **yalnızca `titan-cache` L1** kullanın.

## Ayrıca bakınız {#see-also}

- [Dağıtıma genel bakış](./index.md)
- [PaaS](./paas.md) — daha küçük kurulumlar için
- [Cluster + Fleet](./../omnitron/cluster.md) — çoklu küme kalıpları
- [Gözlemlenebilirlik](./../omnitron/observability.md)
