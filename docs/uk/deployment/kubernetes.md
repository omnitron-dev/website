---
sidebar_position: 3
id: "uk/deployment/kubernetes"
slug: "/uk/docs/deployment/kubernetes"
title: "Розгортання в Kubernetes"
description: "Шаблони розгортання в Kubernetes рівня production."
locale: "uk"
canonicalId: "deployment/kubernetes"
canonicalSha256: "ffee7765b56b37b4"
---

# Розгортання в Kubernetes {#kubernetes}

Для масштабованого production-середовища. Підхід такий: один Deployment на кожен
застосунок Titan, один StatefulSet для демона (з його постійним
станом), а керовані Postgres і Redis — як окремі кластери.

## Топологія {#topology}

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

У Kubernetes є два коректні шаблони:

| Шаблон | Коли використовувати |
| ------- | ---- |
| **Daemon-per-pod** (Omnitron керує застосунками в поді) | Невеликі кластери; один або два сервіси на под |
| **K8s-supervises-apps** (Omnitron лише як control plane) | Великі кластери; один Deployment на застосунок Titan; демон Omnitron як окремий StatefulSet для керування та інспектування |

На цій сторінці розглянуто шаблон 2 — типовий варіант для production.

## Окремий Deployment для кожного застосунку {#per-app-deployment}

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

### Призначення перевірок стану (probes) {#understand-the-probes}

У прикладі для всіх трьох перевірок використовується Netron HTTP `GET /health`. Вона перевіряє,
чи працює транспортний рівень. Якщо для обробки трафіку критично потрібні база даних або Redis,
додайте обробник готовності застосунку через `customRoutes` і спрямуйте `readinessProbe` на нього.
Нехай він перевіряє необхідні залежності та повертає HTTP-статус помилки, доки вони недоступні.

| Перевірка | Що саме перевіряти |
| --- | --- |
| Startup | Закладіть достатньо часу на холодний старт, перш ніж почнуть працювати інші перевірки |
| Liveness | Переконайтеся, що сам процес усе ще здатен обробляти запити |
| Readiness | Перевірте, чи може ця репліка зараз приймати звичайний трафік |

Розрахуйте період плавного завершення роботи (termination grace period) з урахуванням як хука `preStop`,
так і зупинки застосунку. Заміряйте реальне розгортання за наявності активних запитів.

## Демон Omnitron як StatefulSet {#omnitron-daemon-as-statefulset}

Демону потрібен постійний стан (`~/.omnitron/`) і стабільна
ідентичність:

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

Демон **не** обслуговує інтерфейс Console самостійно — за це відповідає
окремий [`webapp` Deployment](#webapp-deployment) (контейнер nginx,
що проксує запити на порти `9801`/`9802` демона). Щоб звернутися до
RPC демона напряму, оператори можуть виконати
`kubectl port-forward svc/omnitron 9801`; а щоб відкрити Console,
прокиньте порт сервісу `webapp`.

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

Два хости — один для API (застосунки Titan), інший для вебзастосунку
Console ([`webapp` Deployment](#webapp-deployment) на базі nginx,
а **не** демон).

## Секрети {#secrets}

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

Варіанти для production:

- **Sealed Secrets** (Bitnami): збереження зашифрованих секретів у git.
- **External Secrets Operator**: синхронізація з AWS Secrets Manager /
  GCP Secret Manager / Vault.
- **Монтування менеджера секретів на рівні пода** (наприклад, AWS Secrets Store CSI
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

Власний автоскейлер `titan-pm` працює на рівні пулу воркерів
у межах процесу; HPA працює на рівні подів. Використовуйте обидва —
HPA для масштабування між подами, а `titan-pm` — між воркерами.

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

Підтримує щонайменше 2 активні поди під час планових переривань (звільнення
вузлів, оновлення кластера).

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

Дозвольте вхідний трафік лише від контролера nginx ingress; обмежте
вихідний трафік межами namespace та DNS.

## Поступові оновлення (Rolling updates) {#rolling-updates}

```yaml
spec:
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge:       1
      maxUnavailable: 0
```

`maxUnavailable: 0` зберігає 100% пропускної здатності протягом усього
розгортання. `maxSurge: 1` додає один новий под, чекає на його готовність,
а потім завершує один старий под.

Для високонавантажених застосунків задайте `maxSurge: 25%` для швидшого
оновлення.

## Міграції бази даних {#database-migrations}

Запускайте як initContainer або Job перед розгортанням:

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

Використовуйте автономну команду `omnitron migrate up --config <file>` для контейнеризованих
завдань (Jobs) перед розгортанням без демона (`omnitron infra migrate` працює з активним
стеком демона через `--stack` і `--review`). Підключіть її як хук Helm pre-install / pre-upgrade.

## Розгортання webapp {#webapp-deployment}

Статичні ресурси за контейнером nginx:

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

Це відтворює роботу `omnitron webapp` на окремому хості: контейнер
`nginx:alpine` роздає зібраний SPA-застосунок Console із
`/usr/share/nginx/html` і проксує `/netron/`, `/ws`,
`/api/health`, `/api/metrics` до демона. У k8s спрямуйте його
upstream на Service `omnitron` (`9801` HTTP, `9802` WS)
замість `host.docker.internal`.

## Спостережуваність {#observability}

- **Логи** → stdout → кластерний агрегатор логів (Loki / Datadog /
  ELK).
- **Метрики** → збирайте дані з Prometheus-ендпоїнта **демона** на
  порту `9803` (`/metrics`), який агрегує метрики кожного застосунку:
  ```yaml
  # On the omnitron StatefulSet pod template:
  annotations:
    prometheus.io/scrape: 'true'
    prometheus.io/port:   '9803'
    prometheus.io/path:   '/metrics'
  ```
  HTTP-порт транспорту окремого застосунку (наприклад, `3001`) також має
  маршрут `/metrics`, але він повертає **статистику транспорту у форматі JSON
  і захищений bearer-токеном** — це не текстовий формат Prometheus, тому
  не спрямовуйте на нього конфігурацію збору метрик. Прив'яжіть порт метрик
  демона до `0.0.0.0` і задайте bearer-токен, якщо Prometheus працює поза хостом.
- **Трейси** → OTel collector як DaemonSet; застосунки експортують туди дані (через
  `titan-telemetry-relay`).
- **Сповіщення** → `OmnitronAlerts` + PrometheusRules.

## Аварійне відновлення {#disaster-recovery}

Пріоритети резервного копіювання:

1. **Postgres** — керовані знімки (snapshots) + архівування WAL.
2. **Стан демона Omnitron** (PVC `omnitron-data`) — регулярно
   робіть знімки; збереження стану демона важливе для
   історії шкали безперебійної роботи (uptime-bar).
3. **Секрети** — резервне копіювання засобами самого менеджера секретів.

Втрата даних Postgres — єдина **катастрофічна** втрата.
Усе інше можна відновити.

## Поради щодо оптимізації витрат {#cost-savings-tips}

- **Spot / preemptible** інстанси для пулів воркерів; on-demand — для
  демона.
- **Запити пам'яті дорівнюють лімітам (ніколи не перевищують ліміти), ліміти CPU вищі за запити**:
  це запобігає несподіваним OOM-kill і водночас дозволяє сплески CPU під час щільного пакування подів
  (Kubernetes відхиляє поди, у яких `requests.memory` перевищує `limits.memory`).
- **Один демон на кластер**, а не на кожен застосунок.
- **Лише L1-кеш `titan-cache`** для застосунків із переважним читанням, щоб уникнути зайвих звернень до Redis.

## Дивіться також {#see-also}

- [Огляд розгортання](./index.md)
- [PaaS](./paas.md) — для менших інсталяцій
- [Кластер і флот](./../omnitron/cluster.md) — багатокластерні шаблони
- [Спостережуваність](./../omnitron/observability.md)
