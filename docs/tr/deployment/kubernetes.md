---
sidebar_position: 3
id: "tr/deployment/kubernetes"
slug: "/tr/docs/deployment/kubernetes"
title: "Kubernetes Dağıtımı"
description: "Üretim ortamı düzeyinde Kubernetes dağıtım kalıpları."
locale: "tr"
canonicalId: "deployment/kubernetes"
canonicalSha256: "fa9aae4b9f3dd4b7"
---

# Kubernetes Dağıtımı {#kubernetes}

Ölçekli üretim ortamları için. Temel kalıp: her Titan uygulaması için bir Deployment, daemon için (kalıcı durumuyla birlikte) bir StatefulSet ve ayrı kümeler olarak yönetilen Postgres + Redis.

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

Kubernetes'te iki geçerli kalıp vardır:

| Kalıp | Ne Zaman |
| ------- | ---- |
| **Pod başına daemon** (Omnitron pod içindeki uygulamaları denetler) | Küçük kümeler; pod başına bir veya iki servis |
| **Uygulamaları K8s denetler** (Omnitron yalnızca kontrol düzlemidir) | Büyük kümeler; her Titan uygulaması için bir Deployment; kontrol/inceleme için ayrı bir StatefulSet olarak Omnitron daemon'ı |

Bu sayfa üretim varsayılanı olan 2. kalıbı ele alır.

## Uygulama Başına Deployment {#per-app-deployment}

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

### Probe'ları Anlama {#understand-the-probes}

Bu örnekte her üç probe için de Netron HTTP `GET /health` uç noktası kullanılır. Bu uç nokta aktarım katmanının çevrimiçi olup olmadığını kontrol eder. Trafiğe hizmet verebilmek için bir veritabanı veya Redis gerekiyorsa, `customRoutes` aracılığıyla bir uygulama hazırlık (readiness) işleyicisi sunun ve `readinessProbe` ayarını bu işleyiciye yönlendirin. İşleyicinin gerekli bağımlılıkları kontrol etmesini ve bunlar kullanılamadığında başarısız bir HTTP durum kodu döndürmesini sağlayın.

| Probe | Ne kontrol edileceğine karar verin |
| --- | --- |
| Startup | Diğer probe'lar devralmadan önce soğuk başlangıç (cold start) için yeterli süre tanıyın |
| Liveness | Sürecin kendisinin hâlâ isteklere yanıt verebildiğini kontrol edin |
| Readiness | Bu replikanın şu anda normal trafiği kabul edip edemeyeceğini kontrol edin |

Sonlandırma ek süresini hem `preStop` kancası hem de uygulamanın kapanışı için uygun şekilde boyutlandırın. Devam eden isteklerle gerçek bir güncelleme dağıtımını (rollout) ölçün.

## StatefulSet Olarak Omnitron Daemon'ı {#omnitron-daemon-as-statefulset}

Daemon kalıcı bir duruma (`~/.omnitron/`) ve kararlı bir kimliğe ihtiyaç duyar:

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

`--master --no-infra --foreground` bayraklarını `OMNITRON_DATABASE_URL` ile birlikte geçirmek, yeni bir PVC üzerinde etkileşimli ilk çalıştırma çıkışını ve yerel Docker sağlamasını önler. Varsayılan olarak daemon `9700`, `9801` ve `9802` portlarını `127.0.0.1` adresine bağlar; podlar arası trafiğin (örneğin `webapp` veya filo worker'ları) `svc/omnitron` servisine erişebilmesinden önce, önceden oluşturulmuş yönetici parolasını değiştirin ve `$OMNITRON_HOME/config.json` dosyasında `"host": "0.0.0.0"` ayarını yapın. Daemon, Console arayüzünü doğrudan **sunmaz** — bu görev ayrı [`webapp` Deployment](#webapp-deployment) bileşenine (daemon'ın `9801`/`9802` portlarına vekalet eden bir nginx konteyneri) aittir. Daemon'ın RPC'sine doğrudan erişmek için operatörler `kubectl port-forward svc/omnitron 9801` komutunu kullanabilir; Console'u açmak içinse bunun yerine `webapp` servisini yönlendirin.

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

İki ana bilgisayar adı — biri API (Titan uygulamaları) için, diğeri Console web uygulaması (daemon **değil**, nginx tarafından sunulan [`webapp` Deployment](#webapp-deployment)) için.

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
- **External Secrets Operator**: AWS Secrets Manager /
  GCP Secret Manager / Vault üzerinden eşitleyin.
- **Pod düzeyinde gizli bilgi yöneticisi bağlaması** (ör. AWS Secrets Store CSI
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

`titan-pm`'nin kendi otomatik ölçekleyicisi bir süreç içinde worker havuzu düzeyinde çalışır; HPA ise pod düzeyinde çalışır. Her ikisini de kullanın — podlar arası ölçekleme için HPA, worker'lar arası ölçekleme için `titan-pm`.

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

İsteğe bağlı kesintiler (düğüm boşaltmaları, küme yükseltmeleri) sırasında en az 2 podun ayakta kalmasını sağlar.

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

Yalnızca nginx ingress denetleyicisinden gelen trafiğe izin verin; giden trafiği ad alanı (namespace) içi ve DNS ile sınırlandırın.

## Sıralı Güncellemeler {#rolling-updates}

```yaml
spec:
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge:       1
      maxUnavailable: 0
```

`maxUnavailable: 0` güncelleme dağıtımı boyunca kapasiteyi %100'de tutar. `maxSurge: 1` bir yeni pod ekler, hazır duruma gelmesini bekler ve ardından eski bir podu sonlandırır.

Yüksek aktarım hızlı uygulamalar için daha hızlı dağıtımlar amacıyla `maxSurge: 25%` değerini ayarlayın.

## Veritabanı Migrasyonları {#database-migrations}

Bir initContainer veya dağıtım öncesi Job olarak çalıştırın:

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

Daemon olmayan konteyner tabanlı dağıtım öncesi Job'lar için bağımsız `omnitron migrate up --config <file>` komutunu kullanın (`omnitron infra migrate` ise `--stack` ve `--review` ile çalışan bir daemon yığınını hedefler). Bunu bir Helm pre-install / pre-upgrade kancası olarak bağlayın.

## Webapp Dağıtımı {#webapp-deployment}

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

Bu yapı `omnitron webapp` komutunun tek bir ana makinede yaptığını yansıtır: derlenmiş Console SPA'sını `/usr/share/nginx/html` dizininden sunan ve `/netron/`, `/ws`, `/api/health`, `/api/metrics` yollarını daemon'a vekalet eden bir `nginx:alpine` konteyneri. Kubernetes'te upstream hedefini `host.docker.internal` yerine `omnitron` Service'ine (`9801` HTTP, `9802` WS) yönlendirin (önceden oluşturulmuş yönetici parolasını değiştirdikten sonra `$OMNITRON_HOME/config.json` içinde `"host": "0.0.0.0"` yapılandırıldığında).

## Gözlemlenebilirlik {#observability}

- **Günlükler** → stdout → küme günlük toplayıcısı (Loki / Datadog /
  ELK).
- **Metrikler** → **daemon'ın** `9803` portundaki Prometheus uç noktası (`/metrics`) uygulama bazlı göstergeleri toplar, ancak `v0.4.48` sürümünde bind-host veya bearer-token seçeneği olmaksızın geri döngü adresine (`127.0.0.1`) sabit kodlanmıştır. Bunu küme Prometheus'undan toplamak için aynı pod içinde bir scrape/proxy yan konteyneri çalıştırın (veya kimliği doğrulanmış Netron RPC üzerinden `OmnitronMetrics` sorgulayın). Uygulama başına HTTP aktarım portunda (ör. `3001`) da bir `/metrics` rotası vardır, ancak bu rota **JSON aktarım istatistikleri döndürür ve bearer-token ile korunur** — Prometheus exposition metni değildir, bu nedenle scrape yapılandırmanızı buraya yönlendirmeyin.
- **İzler** → DaemonSet olarak OTel toplayıcısı; uygulamalar bir OpenTelemetry SDK/dışa aktarıcısı aracılığıyla span'leri dışa aktarır (günlükler, metrikler, olaylar, sağlık durumu ve uyarılar için `titan-telemetry-relay` kullanın).
- **Uyarılar** → `OmnitronAlerts` + PrometheusRules.

## Felaket Kurtarma {#disaster-recovery}

Yedekleme öncelikleri:

1. **Postgres** — yönetilen anlık görüntüler + WAL arşivleme.
2. **Omnitron daemon durumu** (`omnitron-data` PVC) — düzenli olarak anlık görüntü alın; çalışma süresi çubuğu (uptime-bar) geçmişi için daemon'ın korunması önemlidir.
3. **Secrets** — gizli bilgi yöneticisinin kendisi aracılığıyla yedeklenir.

Yalnızca Postgres verisi **felaket düzeyinde** bir kayıptır. Diğer her şey yeniden oluşturulabilir.

## Maliyet Tasarrufu İpuçları {#cost-savings-tips}

- Worker havuzları için **Spot / preemptible**; daemon için isteğe bağlı (on-demand) düğümler.
- **Bellek istekleri sınırlara eşit (asla sınırlardan büyük olmamalı), CPU sınırları isteklerin üzerinde**: OOM-kill sürprizlerini önlerken bin-packing sırasında CPU'nun ani artış yapmasına olanak tanır (Kubernetes, `requests.memory` değeri `limits.memory` değerini aşan Pod'ları reddeder).
- Uygulama başına değil, **küme başına bir daemon**.
- Okuma ağırlıklı uygulamalar için Redis atlamalarından kaçınmak amacıyla **yalnızca `titan-cache` L1**.

## Ayrıca Bakınız {#see-also}

- [Dağıtıma genel bakış](./index.md)
- [PaaS](./paas.md) — daha küçük kurulumlar için
- [Küme + Filo](./../omnitron/cluster.md) — çoklu küme kalıpları
- [Gözlemlenebilirlik](./../omnitron/observability.md)
