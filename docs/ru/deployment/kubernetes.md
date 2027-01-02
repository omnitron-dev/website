---
sidebar_position: 3
id: "ru/deployment/kubernetes"
slug: "/ru/docs/deployment/kubernetes"
title: "Развёртывание в Kubernetes"
description: "Паттерны развёртывания в Kubernetes для промышленной эксплуатации."
locale: "ru"
canonicalId: "deployment/kubernetes"
canonicalSha256: "e0d6d218c1c5372d"
---

# Развёртывание в Kubernetes {#kubernetes}

Для промышленной эксплуатации под высокой нагрузкой. Базовый паттерн: один Deployment на каждое приложение Titan, один StatefulSet для демона (с его постоянным состоянием), управляемые кластеры Postgres и Redis отдельно.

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

| Паттерн | Когда использовать |
| ------- | ---- |
| **Демон в каждом поде** (Omnitron контролирует приложения внутри пода) | Небольшие кластеры; один или два сервиса на под |
| **Kubernetes контролирует приложения** (Omnitron выступает только как плоскость управления) | Крупные кластеры; один Deployment на приложение Titan; демон Omnitron в отдельном StatefulSet для управления и инспекции |

На этой странице рассматривается второй паттерн — стандартный для продакшена.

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

В примере для всех трёх проб используется HTTP-запрос Netron `GET /health`. Он проверяет, доступен ли транспорт. Если для обработки трафика критически важны база данных или Redis, добавьте обработчик готовности приложения через `customRoutes` и укажите его в `readinessProbe`. В обработчике проверяйте необходимые зависимости и возвращайте ошибочный HTTP-статус, пока они недоступны.

| Проба | Что проверять |
| --- | --- |
| Startup | Выделите достаточно времени на холодный старт, прежде чем начнут работать остальные пробы |
| Liveness | Проверяйте, способен ли сам процесс продолжать обработку запросов |
| Readiness | Проверяйте, готова ли данная реплика принимать обычный трафик прямо сейчас |

Подбирайте период плавного завершения с учётом времени работы хука `preStop` и остановки самого приложения. Замерьте реальное обновление с активными запросами.

## Демон Omnitron в виде StatefulSet {#omnitron-daemon-as-statefulset}

Демону требуются постоянное хранилище (`~/.omnitron/`) и стабильный сетевой идентификатор:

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

Передача флагов `--master --no-infra --foreground` вместе с `OMNITRON_DATABASE_URL` предотвращает выход из интерактивного режима при первом запуске и локальное развёртывание Docker-инфраструктуры на новом PVC. По умолчанию демон привязывает порты `9700`, `9801` и `9802` к `127.0.0.1`; прежде чем межподовый трафик (например, от `webapp` или ведомых узлов флота) сможет обращаться к `svc/omnitron`, смените начальный пароль администратора и задайте `"host": "0.0.0.0"` в `$OMNITRON_HOME/config.json`. Сам демон **не** обслуживает интерфейс Console — за это отвечает отдельный [развёртывание `webapp`](#webapp-deployment) (контейнер nginx, который проксирует запросы к портам `9801` и `9802` демона). Чтобы напрямую обратиться к RPC демона, вы можете выполнить `kubectl port-forward svc/omnitron 9801`; чтобы открыть Console, пробросьте порт к сервису `webapp`.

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

Два хоста — один для API (приложения Titan), другой для веб-приложения Console ([развёртывание `webapp`](#webapp-deployment) на базе nginx, а **не** сам демон).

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

- **Sealed Secrets** (Bitnami): храните зашифрованные секреты в git.
- **External Secrets Operator**: синхронизация из AWS Secrets Manager, GCP Secret Manager или Vault.
- **Монтирование менеджера секретов на уровне пода** (например, AWS Secrets Store CSI Driver).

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

Собственный автомасштабировщик `titan-pm` работает на уровне пула воркеров внутри процесса, а HPA — на уровне подов. Используйте оба механизма: HPA для масштабирования между подами, `titan-pm` — между воркерами.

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

Гарантирует, что при добровольных прерываниях (вывод узлов на обслуживание, обновление кластера) в работе остаётся не менее 2 подов.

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

Разрешайте входящий трафик только от контроллера nginx ingress; ограничивайте исходящий трафик пределами namespace и DNS.

## Поэтапные обновления {#rolling-updates}

```yaml
spec:
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge:       1
      maxUnavailable: 0
```

`maxUnavailable: 0` сохраняет 100% ёмкости на протяжении всего обновления. `maxSurge: 1` добавляет один новый под, дожидается его готовности и только затем завершает старый.

Для высоконагруженных приложений установите `maxSurge: 25%`, чтобы ускорить выкатку обновлений.

## Миграции базы данных {#database-migrations}

Запускайте как initContainer или Job перед развёртыванием:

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

Используйте автономную команду `omnitron migrate up --config <file>` для контейнеризированных Job перед развёртыванием без запущенного демона (`omnitron infra migrate` работает с живым стеком демона через `--stack` и `--review`). Подключайте это как хук Helm pre-install / pre-upgrade.

## Развёртывание веб-приложения {#webapp-deployment}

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

Это повторяет схему работы `omnitron webapp` на одном хосте: контейнер `nginx:alpine` раздаёт собранное SPA-приложение Console из `/usr/share/nginx/html` и проксирует `/netron/`, `/ws`, `/api/health`, `/api/metrics` к демону. В Kubernetes направьте его upstream на сервис `omnitron` (`9801` HTTP, `9802` WS) вместо `host.docker.internal` (после настройки `"host": "0.0.0.0"` в `$OMNITRON_HOME/config.json` и смены начального пароля администратора).

## Наблюдаемость {#observability}

- **Логи** → stdout → агрегатор логов кластера (Loki / Datadog / ELK).
- **Метрики** → эндпоинт Prometheus **демона** на порту `9803` (`/metrics`) агрегирует метрики по приложениям, но в `v0.4.49` он жёстко привязан к loopback (`127.0.0.1`) без возможности задать хост привязки или bearer-токен. Чтобы собирать их кластерным Prometheus, запустите в том же поде sidecar-контейнер для сбора/проксирования (либо запрашивайте `OmnitronMetrics` через аутентифицированный Netron RPC). У HTTP-транспорта каждого приложения (например, на порту `3001`) также есть маршрут `/metrics`, однако он возвращает **JSON-статистику транспорта и защищён bearer-токеном** — это не текстовый формат Prometheus, поэтому не настраивайте сборщик на этот маршрут.
- **Трассировки** → коллектор OTel в виде DaemonSet; приложения экспортируют спаны через OpenTelemetry SDK/экспортёр (для логов, метрик, событий, состояния здоровья и оповещений используйте `titan-telemetry-relay`).
- **Оповещения** → `OmnitronAlerts` + PrometheusRules.

## Аварийное восстановление {#disaster-recovery}

Приоритеты резервного копирования:

1. **Postgres** — управляемые снимки + архивирование WAL.
2. **Состояние демона Omnitron** (PVC `omnitron-data`) — регулярно делайте снимки; сохранность демона важна для истории шкалы доступности (uptime-bar).
3. **Секреты** — резервное копирование средствами самого менеджера секретов.

Данные Postgres — единственная **катастрофическая** потеря. Всё остальное можно восстановить.

## Советы по экономии ресурсов {#cost-savings-tips}

- **Spot / preemptible инстансы** для пулов воркеров; on-demand для демона.
- **Значения memory requests равны limits (и никогда не превышают limits), а CPU limits выше requests**: это позволяет избежать неожиданных OOM-kill и сохраняет возможность всплесков CPU при плотной упаковке подов (Kubernetes отклоняет поды, у которых `requests.memory` превышает `limits.memory`).
- **Один демон на кластер**, а не на каждое приложение.
- **Только L1 в `titan-cache`** для приложений с преобладанием чтения, чтобы избежать лишних сетевых обращений к Redis.

## Смотрите также {#see-also}

- [Обзор развёртывания](./index.md)
- [PaaS](./paas.md) — для небольших инсталляций
- [Кластер и флот](./../omnitron/cluster.md) — мультикластерные паттерны
- [Наблюдаемость](./../omnitron/observability.md)
