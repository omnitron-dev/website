---
sidebar_position: 3
id: "ru/deployment/kubernetes"
slug: "/ru/docs/deployment/kubernetes"
title: "Развёртывание в Kubernetes"
description: "Паттерны развёртывания в Kubernetes для продакшена."
locale: "ru"
canonicalId: "deployment/kubernetes"
canonicalSha256: "f282d5da2d386d6e"
---

# Развёртывание в Kubernetes {#kubernetes}

Для масштабируемой работы в продакшене. Базовый паттерн: один Deployment на
каждое приложение Titan, один StatefulSet для демона (с его постоянным
состоянием) и управляемые Postgres и Redis в виде отдельных кластеров.

## Топология {#topology}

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

В Kubernetes доступны два рабочих паттерна:

| Паттерн | Когда применять |
| ------- | --------------- |
| **Демон в каждом поде** (Omnitron управляет приложениями внутри пода) | Небольшие кластеры; один или два сервиса на под |
| **Приложения под управлением K8s** (Omnitron выступает только как плоскость управления) | Крупные кластеры; один Deployment на приложение Titan; демон Omnitron в виде отдельного StatefulSet для управления и инспекции |

На этой странице рассматривается второй паттерн — вариант по умолчанию для продакшена.

## Deployment для каждого приложения {#per-app-deployment}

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

### Как работают пробы {#understand-the-probes}

В примере для всех трёх проб используется Netron HTTP `GET /health`. Этот маршрут
проверяет, работает ли транспорт. Если для обработки трафика необходимы база данных
или Redis, добавьте обработчик готовности приложения через `customRoutes` и
направьте `readinessProbe` на него. Он должен проверять обязательные зависимости
и возвращать HTTP-статус ошибки, пока они недоступны.

| Проба | Что следует проверять |
| --- | --- |
| Startup | Выделите достаточно времени на холодный старт до того, как вступят в работу остальные пробы |
| Liveness | Проверяйте, что сам процесс по-прежнему способен обрабатывать запросы |
| Readiness | Проверяйте, готова ли эта реплика принимать обычный трафик прямо сейчас |

Закладывайте период ожидания завершения с запасом как на выполнение хука `preStop`,
так и на остановку приложения. Замеряйте реальное обновление (rollout) под нагрузкой с активными запросами.

## Демон Omnitron в виде StatefulSet {#omnitron-daemon-as-statefulset}

Демону требуется постоянное состояние (`~/.omnitron/`) и стабильный
сетевой идентификатор:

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

Сам демон **не** раздаёт интерфейс Console UI — для этого используется
отдельный [Deployment `webapp`](#webapp-deployment) (контейнер nginx,
который проксирует запросы к портам `9801`/`9802` демона). Чтобы обратиться
к RPC демона напрямую, вы можете выполнить
`kubectl port-forward svc/omnitron 9801`; чтобы открыть Console,
выполните port-forward к сервису `webapp`.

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

Два хоста — один для API (приложений Titan), другой для веб-приложения
Console ([Deployment `webapp`](#webapp-deployment) под управлением nginx,
а **не** сам демон).

## Секреты {#secrets}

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

Варианты для продакшена:

- **Sealed Secrets** (Bitnami): хранение зашифрованных секретов в Git.
- **External Secrets Operator**: синхронизация из AWS Secrets Manager,
  GCP Secret Manager или Vault.
- **Монтирование менеджера секретов на уровне пода** (например, AWS Secrets Store CSI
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

Собственный автоскейлер `titan-pm` работает на уровне пула воркеров
внутри процесса; HPA работает на уровне подов. Используйте оба механизма —
HPA для масштабирования между подами, а `titan-pm` — между воркерами.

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

Поддерживает не менее 2 работающих подов при плановых сбоях
(выводе узлов из эксплуатации, обновлении кластера).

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

Разрешайте входящий трафик только от контроллера nginx ingress; ограничивайте
исходящий трафик пределами вашего пространства имён и DNS.

## Постепенные обновления {#rolling-updates}

```yaml
spec:
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge:       1
      maxUnavailable: 0
```

`maxUnavailable: 0` сохраняет 100% пропускной способности на протяжении всего
обновления. `maxSurge: 1` запускает один новый под, дожидается его готовности
и только затем завершает старый.

Для высоконагруженных приложений задайте `maxSurge: 25%`, чтобы ускорить
развёртывание обновлений.

## Миграции базы данных {#database-migrations}

Запускайте в виде initContainer или pre-deploy Job:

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

Подключите как хук Helm pre-install / pre-upgrade.

## Развёртывание webapp {#webapp-deployment}

Статические ресурсы за контейнером nginx:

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

Эта схема повторяет поведение команды `omnitron webapp` на одном хосте: контейнер
`nginx:alpine` раздаёт собранное SPA-приложение Console из
`/usr/share/nginx/html` и проксирует `/netron/`, `/ws`,
`/api/health`, `/api/metrics` к демону. В k8s направьте его
upstream на сервис `omnitron` (`9801` HTTP, `9802` WS)
вместо `host.docker.internal`.

## Наблюдаемость {#observability}

- **Логи** → stdout → агрегатор логов кластера (Loki / Datadog /
  ELK).
- **Метрики** → собирайте данные с Prometheus-эндпоинта **демона** на
  порту `9803` (`/metrics`), который агрегирует показатели (gauge) по каждому приложению:
  ```yaml
  # On the omnitron StatefulSet pod template:
  annotations:
    prometheus.io/scrape: 'true'
    prometheus.io/port:   '9803'
    prometheus.io/path:   '/metrics'
  ```
  На HTTP-порту транспорта каждого приложения (например, `3001`) также есть
  маршрут `/metrics`, но он возвращает **статистику транспорта в формате JSON и
  защищён bearer-токеном** — это не текстовый формат Prometheus, поэтому
  не направляйте на него конфигурацию сбора метрик. Привяжите порт метрик демона
  к `0.0.0.0` и задайте bearer-токен, если Prometheus работает на отдельном хосте.
- **Трейсы** → OTel-коллектор в виде DaemonSet; приложения экспортируют их туда (через
  `titan-telemetry-relay`).
- **Алерты** → `OmnitronAlerts` + PrometheusRules.

## Аварийное восстановление {#disaster-recovery}

Приоритеты резервного копирования:

1. **Postgres** — управляемые снимки (snapshots) + архивация WAL.
2. **Состояние демона Omnitron** (`omnitron-data` PVC) — делайте
   снимки регулярно; сохранность данных демона важна для
   истории индикатора аптайма.
3. **Секреты** — резервное копирование выполняется самим менеджером секретов.

Потеря данных Postgres — единственная **катастрофическая** потеря.
Всё остальное можно восстановить.

## Советы по снижению затрат {#cost-savings-tips}

- **Spot / прерываемые узлы** для пулов воркеров; on-demand для
  демона.
- **Memory requests > limits, CPU limits > requests**: оставляет
  запас под пиковые нагрузки при эффективной упаковке подов на узлы.
- **Один демон на кластер**, а не на каждое приложение.
- **Только L1 в `titan-cache`** в приложениях с преобладанием чтения, чтобы избежать лишних
  обращений к Redis.

## Смотрите также {#see-also}

- [Обзор развёртывания](./index.md)
- [PaaS](./paas.md) — для небольших систем
- [Кластер + Флот](./../omnitron/cluster.md) — паттерны для нескольких кластеров
- [Наблюдаемость](./../omnitron/observability.md)
