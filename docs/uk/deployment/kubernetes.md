---
sidebar_position: 3
id: "uk/deployment/kubernetes"
slug: "/uk/docs/deployment/kubernetes"
title: "Розгортання в Kubernetes"
description: "Промислові шаблони розгортання в Kubernetes."
locale: "uk"
canonicalId: "deployment/kubernetes"
canonicalSha256: "e0d6d218c1c5372d"
---

# Розгортання в Kubernetes {#kubernetes}

Для масштабованого промислового середовища. Шаблон такий: один Deployment на кожен застосунок Titan, один StatefulSet для демона (з його постійним станом), керовані Postgres і Redis як окремі кластери.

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

У Kubernetes є два робочі шаблони:

| Шаблон | Коли застосовувати |
| ------- | ---- |
| **Демон у кожному pod** (Omnitron контролює застосунки всередині pod) | Невеликі кластери; один або два сервіси на pod |
| **K8s контролює застосунки** (Omnitron виконує лише роль площини керування) | Великі кластери; один Deployment на кожен застосунок Titan; демон Omnitron як окремий StatefulSet для керування та інспектування |

На цій сторінці розглянуто шаблон 2 — стандартний варіант для продакшену.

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

### Як працюють перевірки стану {#understand-the-probes}

У прикладі для всіх трьох перевірок використовується Netron HTTP `GET /health`. Вона перевіряє, чи транспорт у мережі. Якщо для обробки трафіку критично потрібні база даних або Redis, надайте обробник готовності застосунку через `customRoutes` і спрямуйте `readinessProbe` на нього. Він має перевіряти потрібні залежності й повертати HTTP-статус із помилкою, доки вони недоступні.

| Перевірка | Що перевіряти |
| --- | --- |
| Startup | Закладіть достатньо часу на холодний старт до того, як почнуть працювати інші перевірки |
| Liveness | Перевіряйте, чи сам процес усе ще здатен обробляти запити |
| Readiness | Перевіряйте, чи ця репліка готова приймати звичайний трафік просто зараз |

Розрахуйте пільговий період завершення роботи (termination grace period) із запасом як на хук `preStop`, так і на зупинку застосунку. Заміряйте реальне послідовне оновлення під навантаженням активних запитів.

## Демон Omnitron як StatefulSet {#omnitron-daemon-as-statefulset}

Демону потрібен постійний стан (`~/.omnitron/`) і стабільна мережева ідентичність:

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

Передавання `--master --no-infra --foreground` разом з `OMNITRON_DATABASE_URL` запобігає інтерактивному завершенню під час першого запуску та локальному розгортанню Docker на новому PVC. Типово демон прив'язує порти `9700`, `9801` та `9802` до `127.0.0.1`; перш ніж міжподовий трафік (наприклад, від `webapp` або підпорядкованих вузлів флоту) зможе досягти `svc/omnitron`, змініть початковий пароль адміністратора та встановіть `"host": "0.0.0.0"` у `$OMNITRON_HOME/config.json`. Сам демон **не** обслуговує інтерфейс Console — за це відповідає окремий [Deployment `webapp`](#webapp-deployment) (контейнер nginx, який проксіює запити на порти `9801`/`9802` демона). Щоб звернутися до RPC демона напряму, оператори можуть виконати `kubectl port-forward svc/omnitron 9801`; щоб відкрити Console, натомість прокиньте порт сервісу `webapp`.

## Вхідний трафік (Ingress) {#ingress}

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

Два хости — один для API (застосунки Titan), другий для вебзастосунку Console ([Deployment `webapp`](#webapp-deployment), який обслуговує nginx, а **не** демон).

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

Варіанти для продакшену:

- **Sealed Secrets** (Bitnami): зберігайте зашифровані секрети безпосередньо в git.
- **External Secrets Operator**: синхронізуйте з AWS Secrets Manager / GCP Secret Manager / Vault.
- **Монтування менеджера секретів на рівні pod** (наприклад, AWS Secrets Store CSI Driver).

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

Власний автомасштабувальник `titan-pm` працює на рівні пулу воркерів усередині процесу; HPA працює на рівні pod. Використовуйте обидва — HPA для масштабування між pod, `titan-pm` для масштабування між воркерами.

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

Утримує щонайменше 2 активні pod під час добровільних переривань (виведення вузлів з експлуатації, оновлення кластера).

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

Дозволяйте вхідний трафік лише від контролера вхідного трафіку nginx; обмежуйте вихідний трафік межами простору імен та DNS.

## Послідовні оновлення {#rolling-updates}

```yaml
spec:
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge:       1
      maxUnavailable: 0
```

`maxUnavailable: 0` зберігає 100% пропускної здатності протягом усього оновлення. `maxSurge: 1` додає один новий pod, очікує на його готовність, а потім завершує старий.

Для застосунків із високим навантаженням задайте `maxSurge: 25%` для швидшого оновлення.

## Міграції бази даних {#database-migrations}

Запускайте як initContainer або переддеплойну Job:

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

Використовуйте автономну команду `omnitron migrate up --config <file>` для контейнеризованих переддеплойних Job без демона (`omnitron infra migrate` орієнтована на запущений стек демона з параметрами `--stack` та `--review`). Підключіть її як хук Helm pre-install / pre-upgrade.

## Розгортання вебзастосунку {#webapp-deployment}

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

Це відтворює поведінку команди `omnitron webapp` на одному хості: контейнер `nginx:alpine`, який роздає зібраний SPA Console з `/usr/share/nginx/html` і проксіює `/netron/`, `/ws`, `/api/health`, `/api/metrics` до демона. У k8s спрямуйте його upstream на сервіс `omnitron` (`9801` HTTP, `9802` WS) замість `host.docker.internal` (після того, як у `$OMNITRON_HOME/config.json` налаштовано `"host": "0.0.0.0"` і змінено початковий пароль адміністратора).

## Спостережуваність {#observability}

- **Логи** → stdout → кластерний агрегатор логів (Loki / Datadog / ELK).
- **Метрики** → Prometheus-ендпоінт **демона** на порту `9803` (`/metrics`) агрегує показники (gauges) по кожному застосунку, але у версії `v0.4.49` він жорстко прив'язаний до loopback (`127.0.0.1`) без опції вибору хоста прив'язки чи автентифікації за bearer-токеном. Щоб збирати їх кластерним Prometheus, запустіть sidecar-контейнер для збирання/проксіювання в тому самому pod (або запитуйте `OmnitronMetrics` через автентифікований Netron RPC). HTTP-порт транспорту кожного застосунку (наприклад, `3001`) також має маршрут `/metrics`, але він повертає **JSON-статистику транспорту й захищений bearer-токеном** — це не текстовий формат експозиції Prometheus, тому не спрямовуйте туди конфігурацію скрейпінгу.
- **Трасування** → колектор OTel як DaemonSet; застосунки експортують спани через OpenTelemetry SDK/експортер (для логів, метрик, подій, перевірок стану та сповіщень використовуйте `titan-telemetry-relay`).
- **Сповіщення** → `OmnitronAlerts` + PrometheusRules.

## Аварійне відновлення {#disaster-recovery}

Пріоритети резервного копіювання:

1. **Postgres** — керовані знімки (snapshots) + архівування WAL.
2. **Стан демона Omnitron** (PVC `omnitron-data`) — регулярно створюйте знімки; збереження стану демона важливе для історії шкали доступності (uptime-bar).
3. **Секрети** — резервуються самим менеджером секретів.

Дані Postgres — єдина **катастрофічна** втрата. Усе інше можна відновити.

## Поради щодо оптимізації витрат {#cost-savings-tips}

- **Spot / preemptible**-вузли для пулів воркерів; on-demand — для демона.
- **Запити пам'яті (requests) дорівнюють лімітам (limits) (ніколи не більше за ліміти), ліміти CPU вищі за запити**: це допомагає уникнути несподіваних OOM-kill, водночас дозволяючи CPU використовувати сплески під час щільного пакування (Kubernetes відхиляє pod, у яких `requests.memory` перевищує `limits.memory`).
- **Один демон на кластер**, а не на кожен застосунок.
- **Лише L1 у `titan-cache`** для застосунків із перевагою читання, щоб уникати зайвих переходів до Redis.

## Дивіться також {#see-also}

- [Огляд розгортання](./index.md)
- [PaaS](./paas.md) — для менших конфігурацій
- [Кластер і флот](./../omnitron/cluster.md) — мультикластерні шаблони
- [Спостережуваність](./../omnitron/observability.md)
